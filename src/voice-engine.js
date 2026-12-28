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
// Parse exact duration (seconds) from a RIFF/WAVE binary buffer without external deps.
export function parseWavDuration(bufferLike){
 const bytes=bufferLike instanceof Uint8Array?bufferLike:new Uint8Array(bufferLike);
 if(bytes.byteLength<44)throw Error('Archivo WAV demasiado corto.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const tag=off=>String.fromCharCode(bytes[off],bytes[off+1],bytes[off+2],bytes[off+3]);
 if(tag(0)!=='RIFF'||tag(8)!=='WAVE')throw Error('Encabezado RIFF/WAVE inválido.');
 let byteRate=0, dataSize=0, off=12;
 while(off+8<=bytes.byteLength){
  const id=tag(off);
  const size=view.getUint32(off+4,true);
  const body=off+8;
  if(id==='fmt '&&body+16<=bytes.byteLength){
   const channels=view.getUint16(body+2,true);
   const sampleRate=view.getUint32(body+4,true);
   const hdrByteRate=view.getUint32(body+8,true);
   const bitsPerSample=view.getUint16(body+14,true);
   byteRate=hdrByteRate||(sampleRate*channels*(bitsPerSample/8));
  }else if(id==='data'){
   dataSize=Math.min(size,Math.max(0,bytes.byteLength-body));
  }
  off=body+size+(size%2);
 }
 if(!byteRate||!dataSize)throw Error('WAV sin chunks fmt/data válidos.');
 return dataSize/byteRate;
}

function toDurationMap(input){
 const map=new Map();
 if(!input)return map;
 if(input instanceof Map){
  for(const [k,v] of input){const n=Number(v);if(typeof k==='string'&&Number.isFinite(n)&&n>0)map.set(k,n);}
  return map;
 }
 if(Array.isArray(input)){
  for(const item of input){
   if(!item||typeof item!=='object')continue;
   const id=typeof item.id==='string'?item.id:(typeof item.cueId==='string'?item.cueId:'');
   const n=Number(item.seconds??item.duration);
   if(id&&Number.isFinite(n)&&n>0)map.set(id,n);
  }
  return map;
 }
 if(typeof input==='object'){
  for(const [k,v] of Object.entries(input)){const n=Number(v);if(Number.isFinite(n)&&n>0)map.set(k,n);}
 }
 return map;
}

export function resolveCuePause(project,cue,defaultPause=.18){
 if(Number.isFinite(+cue?.pauseAfter))return +cue.pauseAfter;
 const actor=cue?.speaker>=0?project?.characters?.[cue.speaker]:null;
 if(Number.isFinite(+actor?.voice?.pauseAfter))return +actor.voice.pauseAfter;
 return defaultPause;
}

// Rebuild timeline from real WAV durations with per-character / per-scene pauses.
// mode='pack' shrinks oversized slots and stretches short slots; mode='extend' only stretches.
export function packVoiceTimeline(project,voiceDurations,options={}){
 const p=structuredClone(project);
 const original=p.captions||[];
 const wavMap=toDurationMap(voiceDurations);
 const mode=options.mode==='extend'?'extend':'pack';
 const defaultPause=Number.isFinite(+options.defaultPause)?+options.defaultPause:.18;
 const compactGaps=options.compactGaps!==false&&mode==='pack';
 const preserveSilentScenes=options.preserveSilentScenes!==false;
 const minSceneDuration=Math.max(.15,Number(options.minSceneDuration)||.35);
 const maxDuration=Math.max(30,Number(options.maxDuration)||600);
 const round4=x=>+x.toFixed(4);

 let previous=-Infinity;
 for(const q of original){
  if(q.start<previous-1e-5)throw Error('Corrige escenas superpuestas antes de ajustar voces.');
  previous=q.end;
 }
 if(!original.length)return p;

 // Detect intentional events living inside inter-cue gaps so compacting never crushes them.
 const gapBeats=(gStart,gEnd)=>{
  if(gEnd<=gStart+1e-5||!Array.isArray(p.events))return 0;
  let need=0;
  for(const ev of p.events){
   const s=Number.isFinite(+ev.start)?+ev.start:(Number.isFinite(+ev.at)?+ev.at:-1);
   const e=Number.isFinite(+ev.end)&&+ev.end>s?+ev.end:s;
   if(s>=gStart-1e-5&&s<gEnd-1e-5&&['silence','audio','reaction','cameraCut'].includes(ev.type)){
    need=Math.max(need,Math.min(gEnd,Math.max(e,s+.4))-gStart);
   }
  }
  return need;
 };

 const mapSegments=[];
 let cursor=compactGaps?Math.min(original[0].start,gapBeats(0,original[0].start)):original[0].start;
 const oldEndOfLast=original.at(-1).end;

 for(let i=0;i<original.length;i++){
  const q=original[i];
  const oldStart=q.start, oldEnd=q.end, oldSlot=Math.max(.05,oldEnd-oldStart);
  if(i>0){
   const prevOldEnd=original[i-1].end;
   const origGap=Math.max(0,oldStart-prevOldEnd);
   const keptGap=compactGaps?Math.min(origGap,gapBeats(prevOldEnd,oldStart)):origGap;
   cursor=round4(cursor+keptGap);
  }
  const wav=wavMap.get(q.id);
  const pause=resolveCuePause(p,q,defaultPause);
  let newSlot=oldSlot;
  if(wav){
   const target=Math.max(minSceneDuration,wav+pause);
   newSlot=mode==='extend'?Math.max(oldSlot,target):target;
  }else if(!preserveSilentScenes){
   newSlot=Math.max(minSceneDuration,Math.min(oldSlot,Math.max(minSceneDuration,pause)));
  }
  const newStart=round4(cursor);
  const newEnd=round4(cursor+newSlot);
  mapSegments.push({oldStart,oldEnd,newStart,newEnd,oldSlot,newSlot});
  cursor=newEnd;
 }

 const tailAfterLast=Math.max(0,(p.duration??oldEndOfLast)-oldEndOfLast);
 const keptTail=compactGaps?Math.min(tailAfterLast,gapBeats(oldEndOfLast,p.duration??oldEndOfLast)):tailAfterLast;
 const newDuration=round4(Math.max(5,cursor+keptTail));
 if(newDuration>maxDuration)throw Error(`El ajuste de voces (${newDuration.toFixed(1)} s) excede los ${maxDuration} s del motor. Reduce el guion.`);

 // Piecewise-linear time remap that preserves relative timing inside cues and gaps cleanly.
 const remapTime=t=>{
  if(typeof t!=='number'||!Number.isFinite(t))return t;
  if(t<=mapSegments[0].oldStart){
   const ratio=mapSegments[0].oldStart>1e-6?mapSegments[0].newStart/mapSegments[0].oldStart:1;
   return round4(Math.max(0,t*ratio));
  }
  for(let i=0;i<mapSegments.length;i++){
   const seg=mapSegments[i];
   if(t>=seg.oldStart-1e-7&&t<=seg.oldEnd+1e-7){
    const rel=Math.max(0,t-seg.oldStart);
    if(seg.newSlot>=seg.oldSlot-1e-6)return round4(seg.newStart+rel);
    const u=seg.oldSlot>1e-6?Math.min(1,rel/seg.oldSlot):0;
    return round4(seg.newStart+u*seg.newSlot);
   }
   const next=mapSegments[i+1];
   if(next&&t>seg.oldEnd&&t<next.oldStart){
    const oldGap=Math.max(1e-6,next.oldStart-seg.oldEnd);
    const newGap=Math.max(0,next.newStart-seg.newEnd);
    const u=(t-seg.oldEnd)/oldGap;
    return round4(seg.newEnd+u*newGap);
   }
  }
  const last=mapSegments.at(-1);
  return round4(Math.min(newDuration,last.newEnd+(t-last.oldEnd)));
 };

 const remapRange=o=>{
  if(!o||typeof o!=='object')return;
  if(typeof o.start==='number')o.start=remapTime(o.start);
  if(typeof o.end==='number')o.end=Math.max(typeof o.start==='number'?o.start:0,remapTime(o.end));
  if(typeof o.at==='number')o.at=remapTime(o.at);
 };

 for(let i=0;i<original.length;i++){
  const q=original[i], seg=mapSegments[i];
  q.start=seg.newStart;q.end=seg.newEnd;
  if(seg.newSlot<seg.oldSlot)for(const message of q.screen?.messages??[]){
   message.at=round4(message.at*seg.newSlot/seg.oldSlot);
  }
  for(const k of ['fx','combat','interactions','subDialogue'])for(const o of q[k]||[])remapRange(o);
 }
 const newCueMap=new Map(original.map(q=>[q.id,q]));
 for(const ev of p.events||[]){
  const cueRef=typeof (ev.cue??ev.cueId)==='string'?(ev.cue??ev.cueId).trim():'';
  const afterCueRef=typeof ev.afterCue==='string'?ev.afterCue.trim():'';
  if(cueRef&&newCueMap.has(cueRef)){
   const ac=newCueMap.get(cueRef);
   const pct=Number.isFinite(+ev.atPercent)?Math.max(0,Math.min(1,+ev.atPercent)):0;
   const off=Number.isFinite(+ev.offset)?+ev.offset:0;
   const oldDur=Number.isFinite(+ev.duration)?+ev.duration:(typeof ev.end==='number'&&typeof ev.start==='number'?Math.max(0,ev.end-ev.start):0);
   const ns=round4(Math.max(0,Math.min(newDuration,ac.start+(ac.end-ac.start)*pct+off)));
   if(typeof ev.start==='number')ev.start=ns;
   if(typeof ev.at==='number')ev.at=ns;
   if(typeof ev.end==='number')ev.end=round4(Math.min(newDuration,ns+oldDur));
  }else if(afterCueRef&&newCueMap.has(afterCueRef)){
   const ac=newCueMap.get(afterCueRef);
   const delay=Number.isFinite(+ev.delay)?Math.max(0,+ev.delay):0;
   const off=Number.isFinite(+ev.offset)?+ev.offset:0;
   const oldDur=Number.isFinite(+ev.duration)?+ev.duration:(typeof ev.end==='number'&&typeof ev.start==='number'?Math.max(0,ev.end-ev.start):0);
   const ns=round4(Math.max(0,Math.min(newDuration,ac.end+delay+off)));
   if(typeof ev.start==='number')ev.start=ns;
   if(typeof ev.at==='number')ev.at=ns;
   if(typeof ev.end==='number')ev.end=round4(Math.min(newDuration,ns+oldDur));
  }else{
   remapRange(ev);
  }
 }
 for(const mk of p.audioMarkers||[])if(typeof mk.time==='number')mk.time=remapTime(mk.time);
 if(typeof p.powerCut==='number')p.powerCut=remapTime(p.powerCut);
 if(typeof p.lightReturn==='number')p.lightReturn=Math.max(p.powerCut??0,remapTime(p.lightReturn));
 p.duration=newDuration;
 return p;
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
