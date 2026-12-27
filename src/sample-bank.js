// M2 sample bank: CC0 assets; no remote requests, no music.
// Supports deterministic pitch variation, stereo panning, and categorized browsing.
import {exactSamples} from './sample-catalog.js';
const ROOT = new URL('../assets/sfx-library/', import.meta.url);
const variants=(pack,stem,n,start=0)=>Array.from({length:n},(_,i)=>pack+'/'+stem+'_'+String(i+start).padStart(3,'0')+'.ogg');
const field=id=>'field/'+id+'.wav';
const rpg=(...files)=>files.map(f=>'rpg-audio/'+f+'.ogg');
const impact=(stem,n=5)=>variants('impact-sounds',stem,n);
const sci=(stem,n=5)=>variants('sci-fi-sounds',stem,n);
const ui=(stem,n=4,start=1)=>variants('interface-sounds',stem,n,start);

export const sfxSamples=Object.freeze({
 // Acción y combate
 hit:{label:'Impacto / puñetazo',cat:'action',files:impact('impactPunch_medium'),gain:.34},
 heavyHit:{label:'Golpe pesado / remate',cat:'action',files:impact('impactPunch_heavy'),gain:.38},
 slash:{label:'Corte / cuchilla',cat:'action',files:rpg('knifeSlice','knifeSlice2'),gain:.3},
 drawWeapon:{label:'Desenfundar arma',cat:'action',files:rpg('drawKnife1','drawKnife2','drawKnife3'),gain:.28},
 reload:{label:'Recarga / seguro metálico',cat:'action',files:rpg('metalLatch','metalClick'),gain:.27},
 ricochet:{label:'Rebote de bala (ricochet)',cat:'action',files:impact('impactMetal_light'),gain:.26,rate:1.45},
 metalClash:{label:'Choque metálico / bloqueo',cat:'action',files:impact('impactMetal_heavy'),gain:.34},
 bodyFall:{label:'Caída de cuerpo',cat:'action',files:[...rpg('dropLeather'),...impact('impactSoft_heavy')],gain:.32},
 explosion:{label:'Explosión estilizada',cat:'action',files:sci('explosionCrunch'),gain:.3},
 bigExplosion:{label:'Explosión grave',cat:'action',files:sci('lowFrequency_explosion',2),gain:.34},
 whoosh:{label:'Transición / barrido',cat:'action',files:ui('minimize',4),gain:.24},

 // Impactos, materiales y pasos
 concreteHit:{label:'Impacto en concreto / cobertura',cat:'impacts',files:[...impact('impactMining'),...impact('impactPlate_medium')],gain:.32},
 woodHit:{label:'Golpe de madera',cat:'impacts',files:impact('impactWood_medium'),gain:.3},
 woodBreak:{label:'Madera rota / impacto fuerte',cat:'impacts',files:impact('impactWood_heavy'),gain:.34},
 metalHit:{label:'Golpe metálico',cat:'impacts',files:impact('impactMetal_medium'),gain:.3},
 glass:{label:'Cristal roto',cat:'impacts',files:[field('glass'),...impact('impactGlass_heavy')],gain:.3},
 footstep:{label:'Pasos en cemento',cat:'impacts',files:impact('footstep_concrete'),gain:.23,repeat:4,interval:.29},
 footstepWood:{label:'Pasos en madera',cat:'impacts',files:impact('footstep_wood'),gain:.21,repeat:4,interval:.29},
 footstepGrass:{label:'Pasos en hierba',cat:'impacts',files:impact('footstep_grass'),gain:.21,repeat:4,interval:.29},
 footstepCarpet:{label:'Pasos en interior / alfombra',cat:'impacts',files:impact('footstep_carpet'),gain:.22,repeat:4,interval:.29},

 // Puertas, hogar y objetos
 door:{label:'Puerta (cerrar)',cat:'doors',files:rpg('doorClose_1','doorClose_2','doorClose_3','doorClose_4'),gain:.3},
 doorOpen:{label:'Puerta (abrir)',cat:'doors',files:rpg('doorOpen_1','doorOpen_2'),gain:.3},
 knock:{label:'Golpes en puerta',cat:'doors',files:[field('knock')],gain:.27},
 creak:{label:'Crujido de puerta',cat:'doors',files:[field('creak')],gain:.23},
 metalLatch:{label:'Pestillo metálico',cat:'doors',files:rpg('metalLatch','metalClick'),gain:.25},
 coin:{label:'Monedas',cat:'doors',files:rpg('handleCoins','handleCoins2'),gain:.25},
 paper:{label:'Páginas / papel',cat:'doors',files:rpg('bookFlip1','bookFlip2','bookFlip3'),gain:.22},
 fabric:{label:'Movimiento de ropa',cat:'doors',files:rpg('cloth1','cloth2','cloth3','cloth4'),gain:.2},
 typing:{label:'Teclear',cat:'doors',files:[field('typing')],gain:.23},
 alarm:{label:'Alarma / despertador',cat:'doors',files:[field('alarm')],gain:.25},

 // Calle, clima y vehículos
 siren:{label:'Sirena policial',cat:'street',files:[field('siren')],gain:.22},
 thunder:{label:'Trueno',cat:'street',files:[field('thunder')],gain:.32},
 horn:{label:'Bocina real de carro',cat:'street',files:[field('horn')],gain:.3},
 bell:{label:'Campana de iglesia',cat:'street',files:[field('bell')],gain:.24},
 dog:{label:'Ladrido',cat:'street',files:[field('dog')],gain:.24},
 birds:{label:'Pájaros',cat:'street',files:[field('birds')],gain:.2},
 motorbike:{label:'Motor de motocicleta',cat:'street',files:[field('motorbike')],gain:.22},
 truck:{label:'Motor de camión',cat:'street',files:[field('truck')],gain:.22},
 train:{label:'Tren',cat:'street',files:[field('train')],gain:.22},

 // Comedia, público y UI
 pop:{label:'Pop / animación',cat:'comedy',files:ui('select',4),gain:.24},
 boing:{label:'Rebote cómico',cat:'comedy',files:['interface-sounds/bong_001.ogg'],gain:.24},
 laugh:{label:'Risa',cat:'comedy',files:[field('laugh')],gain:.24},
 applause:{label:'Aplausos',cat:'comedy',files:[field('applause')],gain:.28},
 scratch:{label:'Corte / scratch cómico',cat:'comedy',files:ui('scratch',5),gain:.26},
 question:{label:'Sonido de pregunta (?)',cat:'comedy',files:ui('question',4),gain:.24},
 error:{label:'Error / fallo cómico',cat:'comedy',files:ui('error',4),gain:.24},
 notification:{label:'Notificación',cat:'comedy',files:ui('confirmation',4),gain:.22},

 // Sci-Fi y energía
 powerAura:{label:'Aura de energía anime',cat:'scifi',files:sci('forceField'),gain:.26},
 laser:{label:'Láser de ciencia ficción',cat:'scifi',files:sci('laserSmall'),gain:.24},
 laserHeavy:{label:'Láser pesado',cat:'scifi',files:sci('laserLarge'),gain:.28},
 digital:{label:'Fallo digital / glitch',cat:'scifi',files:ui('glitch',4),gain:.22},
 computer:{label:'Computadora / consola',cat:'scifi',files:sci('computerNoise',4),gain:.22}
});

export const soundCategories=Object.freeze({
 all:'Todas las categorías',
 curated:'Destacados (sin catálogo bruto)',
 action:'Acción y pelea',
 impacts:'Impactos y pasos',
 doors:'Puertas, hogar y objetos',
 street:'Calle, clima y vehículos',
 comedy:'Comedia, público y UI',
 scifi:'Sci-Fi y energía',
 catalog:'Catálogo completo (424 CC0)'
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
export function sfxCategoryOf(key){
 if(key.startsWith('sample:'))return 'catalog';
 if(sfxSamples[key]?.cat)return sfxSamples[key].cat;
 if(['gunshot','burst','struggle','animeClash','flashStep'].includes(key))return 'action';
 if(['heartbeat','dramatic'].includes(key))return 'scifi';
 if(['crowdMurmur','crowdGasp','crowdPanic'].includes(key))return 'comedy';
 return 'action';
}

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
function one(ac,dest,buffer,time,gain,duration=buffer.duration,offset=0,fade=.008,rate=1,pan=0){
 if(duration<=0||offset>=buffer.duration)return null;
 const src=ac.createBufferSource(), g=ac.createGain();
 src.buffer=buffer;
 const safeRate=Math.max(.5,Math.min(2,rate));
 src.playbackRate.setValueAtTime(safeRate,time);
 const playLen=Math.min(duration,(buffer.duration-offset)/safeRate);
 const f=Math.min(fade,playLen*.4);
 g.gain.setValueAtTime(0,time);g.gain.linearRampToValueAtTime(gain,time+f);
 g.gain.setValueAtTime(gain,Math.max(time+f,time+playLen-f));g.gain.linearRampToValueAtTime(0,time+playLen);
 if(Math.abs(pan)>.02&&typeof ac.createStereoPanner==='function'){
  const panner=ac.createStereoPanner();
  panner.pan.setValueAtTime(Math.max(-1,Math.min(1,pan)),time);
  src.connect(g).connect(panner).connect(dest);
 }else{
  src.connect(g).connect(dest);
 }
 src.start(time,offset,Math.min(buffer.duration-offset,playLen*safeRate+.01));
 track(ac,src);return src;
}
export function scheduleBankSfx(ac,dest,name,start,{duration=Infinity,gain=1,seed=start,offset=0,pan=0,rate=1}={}){
 const cfg=sfxConfig(name);if(!cfg||!choose(ac,cfg,seed))return false;
 const repeats=cfg.repeat??1;
 for(let i=0;i<repeats;i++){
  const event=i*(cfg.interval??0)-offset;
  const b=choose(ac,cfg,seed,i), skip=Math.max(0,-event), delay=Math.max(0,event);
  if(b&&delay<duration&&skip<b.duration){
   // Subtle deterministic ±5% pitch variation prevents robotic repetition.
   const jitter=1+(((Math.abs(Math.round(seed*137)+i*31)%11)-5)*.01);
   const finalRate=(cfg.rate??1)*rate*jitter;
   one(ac,dest,b,start+delay,cfg.gain*gain,Math.min(duration-delay,b.duration-skip),skip,.008,finalRate,pan);
  }
 }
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
