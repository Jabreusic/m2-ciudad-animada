// Local voice bridge; only the dedicated same-origin editor can call the service.
export const VOICE_PROFILES=[
 {id:'studio-neutral',label:'Estudio neutro (sintético)',kind:'synthetic'},
 {id:'studio-grave',label:'Estudio grave (sintético)',kind:'synthetic'},
 {id:'studio-aguda',label:'Estudio aguda (sintético)',kind:'synthetic'},
 {id:'studio-calma',label:'Estudio suave (sintético)',kind:'synthetic'},
 {id:'studio-clara',label:'Estudio clara (sintético)',kind:'synthetic'}
];
let availableProfiles=[...VOICE_PROFILES];
export function getVoiceProfiles(){return availableProfiles.slice();}
export function updateVoiceProfiles(list){if(Array.isArray(list))availableProfiles=list.filter(x=>typeof x?.id==='string'&&typeof x?.label==='string');}
export function localVoiceOrigin(locationObject=globalThis.location){
 return locationObject?.protocol==='http:'&&['127.0.0.1','localhost'].includes(locationObject.hostname);
}
export function resolveVoiceProfile(project,q){
 const actor=q.speaker>=0?project.characters[q.speaker]:null;
 if(actor?.voice?.profile&&actor.voice.profile!=='auto')return actor.voice.profile;
 if(!actor)return 'studio-neutral';
 if(actor.gender==='female')return q.speaker%2?'studio-aguda':'studio-clara';
 if(actor.gender==='male')return q.speaker%2?'studio-calma':'studio-grave';
 return 'studio-neutral';
}
export function voiceLine(project,q){
 if(!q?.text?.trim()||q.textStyle==='card')return null;
 const actor=q.speaker>=0?project.characters[q.speaker]:null;
 return {text:q.text.trim(),profile:resolveVoiceProfile(project,q),style:q.voiceStyle||'normal',rate:actor?.voice?.rate??1};
}
export function voiceSignature(project,q){const line=voiceLine(project,q);return line?JSON.stringify(line):null;}
async function request(path,init={}){
 if(!localVoiceOrigin())throw Error('Voces IA requieren Abrir-Editor-Con-Voces.cmd en tu PC.');
 const r=await fetch('/api/voice/'+path,{...init,cache:'no-store'});
 if(!r.ok){let error;try{error=(await r.json()).error}catch{}throw Error(error||'Servicio de voz local no disponible.');}
 return r;
}
export async function voiceStatus(){
 const c=new AbortController();const timer=setTimeout(()=>c.abort(),2200);
 try{const r=await request('status',{signal:c.signal});const data=await r.json();if(data.local!==true||!Array.isArray(data.profiles))throw Error('Servicio incompatible.');updateVoiceProfiles(data.profiles);return data;}finally{clearTimeout(timer);}
}
export async function generateVoice(line,signal){
 const r=await request('generate',{method:'POST',headers:{'Content-Type':'application/json','X-M2-Voice':'1'},body:JSON.stringify(line),signal});
 const blob=await r.blob();
 if(!blob.size||!blob.type.includes('audio/wav'))throw Error('El servicio no devolvió audio WAV.');
 return {file:new File([blob],line.profile+'.wav',{type:'audio/wav'}),cached:r.headers.get('X-M2-Cache')==='hit'};
}
export async function releaseVoiceModel(){
 const r=await request('release',{method:'POST',headers:{'Content-Type':'application/json','X-M2-Voice':'1'},body:'{}'});
 return r.json();
}
export async function registerVoice(file,label,consent){
 if(!consent)throw Error('Confirma que tienes autorización para usar la voz.');
 if(!file||file.size>6000000)throw Error('Selecciona un WAV PCM16 de hasta 6 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
 const r=await request('register',{method:'POST',headers:{'Content-Type':'application/json','X-M2-Voice':'1'},body:JSON.stringify({label,consent:true,wav:btoa(str)})});
 return r.json();
}
// Extend only scenes whose real audio exceeds their slots. Keep gaps and shift later
// absolute events without compressing old action timing.
export function fitVoiceTimeline(project,voiceDurations,gap=.16){
 const p=structuredClone(project),original=p.captions;
 let shift=0, previous=-Infinity;
 const changes=[];
 for(const q of original){
  if(q.start<previous-1e-5)throw Error('Corrige escenas superpuestas antes de ajustar voces.');
  previous=q.end;
  const dur=Number(voiceDurations.get(q.id));
  const extra=Number.isFinite(dur)&&dur>0?Math.max(0,dur+gap-(q.end-q.start)):0;
  if(extra>1e-6){changes.push({at:q.end,extra});shift+=extra;}
 }
 if(p.duration+shift>300)throw Error('El ajuste de voces excede los 300 s del motor. Reduce el guion.');
 if(!changes.length)return p;
 const time=t=>typeof t==='number'&&Number.isFinite(t)?+(t+changes.reduce((s,c)=>s+(t>=c.at-1e-7?c.extra:0),0)).toFixed(4):t;
 const adjust=o=>{if(o&&typeof o==='object')for(const k of ['start','end','at'])if(typeof o[k]==='number')o[k]=time(o[k]);};
 for(const q of p.captions){
  q.start=time(q.start);q.end=time(q.end);
  for(const k of ['fx','combat','interactions'])for(const o of q[k]||[])adjust(o);
 }
 for(const ev of p.events||[])adjust(ev);
 p.powerCut=time(p.powerCut);p.lightReturn=time(p.lightReturn);
 p.duration=+(p.duration+shift).toFixed(4);
 return p;
}
