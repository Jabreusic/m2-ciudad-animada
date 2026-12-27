// M2 sample bank: CC0 assets; no remote requests, no music.
// This module is independent of the currently evolving engine.
import {exactSamples} from './sample-catalog.js';
const ROOT = new URL('../assets/sfx-library/', import.meta.url);
const variants=(pack,stem,n,start=0)=>Array.from({length:n},(_,i)=>pack+'/'+stem+'_'+String(i+start).padStart(3,'0')+'.ogg');
const field=id=>'field/'+id+'.wav';
const rpg=(...files)=>files.map(f=>'rpg-audio/'+f+'.ogg');
const impact=(stem,n=5)=>variants('impact-sounds',stem,n);
const sci=(stem,n=5)=>variants('sci-fi-sounds',stem,n);
const ui=(stem,n=4,start=1)=>variants('interface-sounds',stem,n,start);
export const sfxSamples=Object.freeze({
 pop:{label:'Pop / animación',files:ui('select',4),gain:.24},
 boing:{label:'Rebote cómico',files:['interface-sounds/bong_001.ogg'],gain:.24},
 whoosh:{label:'Transición / barrido',files:ui('minimize',4),gain:.24},
 hit:{label:'Impacto / puñetazo',files:impact('impactPunch_medium'),gain:.32},
 glass:{label:'Cristal roto',files:[field('glass'),...impact('impactGlass_heavy')],gain:.3},
 door:{label:'Puerta (cerrar)',files:rpg('doorClose_1','doorClose_2','doorClose_3','doorClose_4'),gain:.3},
 doorOpen:{label:'Puerta (abrir)',files:rpg('doorOpen_1','doorOpen_2'),gain:.3},
 knock:{label:'Golpes en puerta',files:[field('knock')],gain:.27},
 creak:{label:'Crujido de puerta',files:[field('creak')],gain:.23},
 footstep:{label:'Pasos en cemento',files:impact('footstep_concrete'),gain:.23,repeat:4,interval:.29},
 footstepWood:{label:'Pasos en madera',files:impact('footstep_wood'),gain:.2,repeat:4,interval:.29},
 footstepGrass:{label:'Pasos en hierba',files:impact('footstep_grass'),gain:.2,repeat:4,interval:.29},
 siren:{label:'Sirena policial',files:[field('siren')],gain:.22},
 thunder:{label:'Trueno',files:[field('thunder')],gain:.3},
 horn:{label:'Bocina real de carro',files:[field('horn')],gain:.3},
 bell:{label:'Campana de iglesia',files:[field('bell')],gain:.24},
 applause:{label:'Aplausos',files:[field('applause')],gain:.28},
 laugh:{label:'Risa',files:[field('laugh')],gain:.23},
 dog:{label:'Ladrido',files:[field('dog')],gain:.24},
 alarm:{label:'Alarma / despertador',files:[field('alarm')],gain:.25},
 typing:{label:'Teclear',files:[field('typing')],gain:.23},
 coin:{label:'Monedas',files:rpg('handleCoins','handleCoins2'),gain:.25},
 paper:{label:'Páginas',files:rpg('bookFlip1','bookFlip2','bookFlip3'),gain:.22},
 fabric:{label:'Movimiento de ropa',files:rpg('cloth1','cloth2','cloth3','cloth4'),gain:.2},
 woodHit:{label:'Golpe de madera',files:impact('impactWood_medium'),gain:.3},
 metalHit:{label:'Golpe metálico',files:impact('impactMetal_medium'),gain:.3},
 metalLatch:{label:'Pestillo metálico',files:rpg('metalLatch','metalClick'),gain:.25},
 explosion:{label:'Explosión estilizada',files:sci('explosionCrunch'),gain:.26},
 laser:{label:'Láser de ciencia ficción',files:sci('laserSmall'),gain:.24},
 digital:{label:'Fallo digital',files:ui('glitch',4),gain:.2},
 notification:{label:'Notificación',files:ui('confirmation',4),gain:.22},
 motorbike:{label:'Motor de motocicleta',files:[field('motorbike')],gain:.22},
 truck:{label:'Motor de camión',files:[field('truck')],gain:.22},
 train:{label:'Tren',files:[field('train')],gain:.22},
 birds:{label:'Pájaros',files:[field('birds')],gain:.2}
});
export const ambienceSamples=Object.freeze({
 rain:{label:'Lluvia grabada',files:[field('rain')],gain:.10},
 wind:{label:'Viento grabado',files:[field('wind')],gain:.07},
 night:{label:'Grillos de noche',files:[field('night')],gain:.06},
 park:{label:'Pájaros / parque',files:[field('birds')],gain:.065},
 motorbike:{label:'Motor de motocicleta',files:[field('motorbike')],gain:.06},
 truck:{label:'Motor de camión',files:[field('truck')],gain:.065},
 train:{label:'Tren',files:[field('train')],gain:.065}
});
const sfxConfig=name=>sfxSamples[name]??exactSamples[name];
export const sampleSfxLabels=Object.fromEntries(Object.entries({...sfxSamples,...exactSamples}).map(([k,v])=>[k,v.label]));
export const sampleAmbienceLabels=Object.fromEntries(Object.entries(ambienceSamples).map(([k,v])=>[k,v.label]));
const decoded=new Map(),pending=new Map();
const key=(ac,file)=>ac.sampleRate+':'+file;
async function decode(ac,file){
 const k=key(ac,file);
 if(decoded.has(k))return decoded.get(k);
 if(!pending.has(k))pending.set(k,(async()=>{
  const resp=await fetch(new URL(file,ROOT));
  if(!resp.ok)throw Error('No se pudo cargar '+file+' ('+resp.status+')');
  const buffer=await ac.decodeAudioData(await resp.arrayBuffer());
  if(!buffer.length||!buffer.duration)throw Error('Audio vacío: '+file);
  decoded.set(k,buffer);
  return buffer;
 })().finally(()=>pending.delete(k)));
 return pending.get(k);
}
export async function preloadSoundBank(ac,sfx=[],ambience=[]){
 const files=new Set([...sfx.flatMap(n=>sfxConfig(n)?.files??[]),...ambience.flatMap(n=>ambienceSamples[n]?.files??[])]);
 const failures=[];
 // Bound concurrency to avoid memory/network spikes on mobile.
 const queue=[...files];let cursor=0;
 await Promise.all(Array.from({length:Math.min(4,queue.length)},async()=>{while(cursor<queue.length){const file=queue[cursor++];try{await decode(ac,file)}catch(e){failures.push({file,error:String(e.message??e)})}}}));
 return {loaded:queue.length-failures.length,failures};
}
function choose(ac,cfg,t,index=0){
 const loaded=cfg.files.map(f=>decoded.get(key(ac,f))).filter(Boolean);
 return loaded.length?loaded[(Math.abs(Math.round(t*1000))+index)%loaded.length]:null;
}
const liveSources=new WeakMap();
function track(ac,src){
 if(typeof ac.startRendering==='function')return;
 const set=liveSources.get(ac)??new Set();liveSources.set(ac,set);
 set.add(src);src.onended=()=>set.delete(src);
}
export function stopBankSounds(ac){
 const set=liveSources.get(ac);
 if(set)for(const src of [...set]){try{src.stop()}catch{}set.delete(src)}
}
function one(ac,dest,buffer,time,gain,duration=buffer.duration,offset=0,fade=.008){
 if(duration<=0||offset>=buffer.duration)return null;
 const src=ac.createBufferSource(), g=ac.createGain();src.buffer=buffer;
 const len=Math.min(duration,buffer.duration-offset), f=Math.min(fade,len*.4);
 g.gain.setValueAtTime(0,time);g.gain.linearRampToValueAtTime(gain,time+f);
 g.gain.setValueAtTime(gain,Math.max(time+f,time+len-f));g.gain.linearRampToValueAtTime(0,time+len);
 src.connect(g).connect(dest);src.start(time,offset,len);track(ac,src);return src;
}
export function scheduleBankSfx(ac,dest,name,start,{duration=Infinity,gain=1,seed=start,offset=0}={}){
 const cfg=sfxConfig(name);if(!cfg||!choose(ac,cfg,seed))return false;
 for(let i=0;i<(cfg.repeat??1);i++){const event=i*(cfg.interval??0)-offset;const b=choose(ac,cfg,seed,i),skip=Math.max(0,-event),delay=Math.max(0,event);if(b&&delay<duration&&skip<b.duration)one(ac,dest,b,start+delay,cfg.gain*gain,Math.min(duration-delay,b.duration-skip),skip)}
 return true;
}
export function scheduleBankAmbience(ac,dest,name,start,end,{gain=1,offset=0}={}){
 const cfg=ambienceSamples[name],b=cfg&&choose(ac,cfg,0);if(!b||end<=start||b.duration<.1)return false;
 const fade=Math.min(.12,b.duration*.08),step=b.duration-fade;
 // Timed overlapping clips with fades, no abrupt loop boundary.
 let t=start-(Math.max(0,offset)%step);
 while(t<end){const real=Math.max(t,start),skip=real-t,len=Math.min(b.duration-skip,end-real);if(len>0)one(ac,dest,b,real,cfg.gain*gain,len,skip,fade);t+=step;}
 return true;
}
export async function previewBankSfx(ac,dest,name,options={}){
 await preloadSoundBank(ac,[name],[]);
 return scheduleBankSfx(ac,dest,name,ac.currentTime,options);
}
export async function fetchSoundManifest(){const r=await fetch(new URL('manifest.json',ROOT));if(!r.ok)throw Error('No se pudo abrir catálogo');return r.json();}
export function soundAssetUrl(file){return new URL(file,ROOT).href;}
