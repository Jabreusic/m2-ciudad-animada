// Unified M2 Sound Engine: CC0 sample bank + procedural fallback + automatic Foley + independent sitcom tracks + dynamics limiter.
import {preloadSoundBank,scheduleBankSfx,scheduleBankAmbience,stopBankSounds} from './sample-bank.js';
import {getObjectSpec} from './object-catalog.js';

export const LAUGH_SOUNDS=new Set(['laugh','applause','crowdGasp','crowdMurmur','crowdPanic']);

let ctx=null, masterBus=null, playToken=0;
const fallbackNodes=new Set();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function remember(ac,node){if(ac===ctx){fallbackNodes.add(node);node.onended=()=>fallbackNodes.delete(node);}}
export function stopSceneSounds(){playToken++;if(ctx)stopBankSounds(ctx);for(const n of [...fallbackNodes]){try{n.stop()}catch{}fallbackNodes.delete(n)}}

function audio(){
 if(!ctx&&typeof AudioContext!=='undefined'){
  ctx=new AudioContext();
  if(typeof ctx.createDynamicsCompressor==='function'){
   const comp=ctx.createDynamicsCompressor();
   comp.threshold.value=-8;comp.knee.value=12;comp.ratio.value=6;comp.attack.value=.003;comp.release.value=.14;
   comp.connect(ctx.destination);
   masterBus=comp;
  }else masterBus=ctx.destination;
 }
 if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
 return ctx;
}
function liveDest(){const ac=audio();return masterBus??ac?.destination;}

export function effectiveAmbience(cue){
 if(!cue)return {name:'none',gain:0};
 if(cue.ambience&&cue.ambience!=='none')return {name:cue.ambience,gain:cue.ambienceGain??1};
 if(cue.weather==='rain'&&(cue.ambienceGain??1)>0)return {name:'rain',gain:(cue.ambienceGain??1)*.58};
 return {name:'none',gain:0};
}

// Deterministically collect all contextual Foley cues (directed action, manual combat,
// object interactions, and scene FX) so live preview and MP4 export stay 100% identical.
export function collectSceneAudio(project,cue,automatic=null){
 const out=[];
 if(!cue)return out;
 const push=(at,name,gain=.72,pan=0)=>{
  if(name&&name!=='none'&&Number.isFinite(at)&&at>=cue.start-.05&&at<cue.end){
   out.push({at,name,gain,pan:clamp(pan,-.85,.85)});
  }
 };

 // 1. Directed action choreography (duel, crossfire, ambush, tactical)
 for(const s of automatic?.sounds??[]){
  push(s.at,s.name,s.gain??.68,s.pan??0);
 }

 // 2. Manual combat exchanges (when not already driven by actionMode)
 if(!automatic&&Array.isArray(cue.combat)){
  for(const ex of cue.combat){
   const dur=Math.max(.15,ex.end-ex.start);
   const at=u=>ex.start+dur*u;
   if(ex.move==='dash')push(at(.16),'flashStep',.7,0);
   else if(ex.move==='powerUp')push(at(.1),'powerAura',.65,0);
   else if(ex.move==='clash'){push(at(.1),'whoosh',.5,0);push(at(.22),'animeClash',.85,0);push(at(.22),'metalClash',.55,0);}
   else if(ex.move==='parry'){push(at(.14),'whoosh',.5,0);push(at(.34),'metalClash',.8,0);}
   else if(ex.move==='combo'){
    push(at(.14),'whoosh',.55,0);
    if(ex.defense!=='dodge'){
     push(at(.24),'hit',.72,0);push(at(.5),'hit',.76,0);push(at(.74),'heavyHit',.88,0);
    }
   }else if(ex.move==='kick'||ex.move==='uppercut'){
    push(at(.16),'whoosh',.6,0);
    if(ex.defense!=='dodge'){
     push(at(.38),'heavyHit',.88,0);
     if((ex.knockback??0)>.8)push(at(.85),'bodyFall',.6,0);
    }
   }
  }
 }

 // 3. Scene interactions & timed events inside this cue
 const objById=new Map((project?.objects??[]).map(o=>[o.id,o]));
 const evList=[...(cue.interactions??[]),...(project?.events??[]).filter(e=>e.at>=cue.start&&e.at<cue.end)];
 for(const ev of evList){
  const t=Number.isFinite(+ev.at)?+ev.at:cue.start;
  const obj=ev.objectId?objById.get(ev.objectId):null;
  const mat=obj?getObjectSpec(obj.type).material:null;
  if(ev.type==='open')push(t,mat==='paper'?'paper':mat==='metal'?'metalLatch':'doorOpen',.62,0);
  else if(ev.type==='close')push(t,mat==='paper'?'paper':mat==='metal'?'metalLatch':'door',.62,0);
  else if(ev.type==='break')push(t,mat==='metal'?'metalHit':mat==='wood'?'woodHit':'glass',.75,0);
  else if(ev.type==='drop')push(t,mat==='metal'?'metalHit':mat==='paper'?'paper':mat==='fabric'?'fabric':'woodHit',.58,0);
  else if(ev.type==='turnOn'||ev.type==='turnOff')push(t,mat==='electronic'?'digital':'metalLatch',.45,0);
  else if(ev.type==='give'||ev.type==='pickup'||ev.type==='store'||ev.type==='retrieve'||ev.type==='switchHand')push(t,mat==='paper'?'paper':'fabric',.42,0);
  else if(ev.type==='lock'||ev.type==='unlock')push(t,'metalLatch',.52,0);
  else if(ev.type==='consume')push(t,'pop',.45,0);
 }

 // 4. Visual FX accents
 for(const f of cue.fx??[]){
  const t=Number.isFinite(+f.start)?+f.start:cue.start;
  if(f.type==='explosion')push(t,'explosion',.82,0);
  else if(f.type==='lightning')push(t,'thunder',.78,0);
  else if(f.type==='laser')push(t,'laser',.65,0);
  else if(f.type==='slash')push(t,'slash',.7,0);
  else if(f.type==='confetti')push(t,'pop',.55,0);
 }

 // 5. Independent timeline audio events (laughs, SFX) overlapping this cue
 for(const ev of project?.events??[]){
  if(ev.type!=='audio'||ev.track==='ambience'||!ev.sound||ev.sound==='none')continue;
  if(ev.start>=cue.start-.05&&ev.start<cue.end){
   out.push({
    at:ev.start,
    name:ev.sound,
    gain:ev.gain??1,
    pan:clamp(ev.pan??0,-.85,.85),
    track:ev.track||(LAUGH_SOUNDS.has(ev.sound)?'laughs':'sfx'),
    duration:Math.max(.1,(ev.end??ev.start+1.4)-ev.start),
    duck:ev.duck!==false,
    fromTimeline:true
   });
  }
 }

 out.sort((a,b)=>a.at-b.at);
 return out;
}

export async function prepareSoundMix(ac,project){
 const sfxSet=new Set();
 const ambSet=new Set();
 for(const c of project.captions){
  if(c.sfx&&c.sfx!=='none')sfxSet.add(c.sfx);
  const amb=effectiveAmbience(c);
  if(amb.name&&amb.name!=='none')ambSet.add(amb.name);
  if(c.actionMode==='duel'){
   for(const k of ['whoosh','hit','heavyHit','metalClash','animeClash','flashStep','bodyFall'])sfxSet.add(k);
  }else if(['ambush','crossfire','tactical'].includes(c.actionMode)){
   for(const k of ['gunshot','woodHit','concreteHit','ricochet','reload','footstep'])sfxSet.add(k);
  }
  for(const item of collectSceneAudio(project,c,null))sfxSet.add(item.name);
 }
 for(const ev of project.events??[]){
  if(ev.type!=='audio'||!ev.sound||ev.sound==='none')continue;
  if(ev.track==='ambience')ambSet.add(ev.sound);
  else sfxSet.add(ev.sound);
 }
 return preloadSoundBank(ac,[...sfxSet],[...ambSet]);
}
export async function prepareLiveSoundMix(project){const ac=audio();return ac?prepareSoundMix(ac,project):{loaded:0,failures:[]}}

function noise(ac,dest,dur,gainVal,filterFreq,t0){
 const len=Math.max(1,Math.floor(ac.sampleRate*dur));
 const buf=ac.createBuffer(1,len,ac.sampleRate);
 const data=buf.getChannelData(0);
 // Deterministic pseudo-noise so offline export is reproducible.
 let seed=1234567;
 for(let i=0;i<len;i++){
  seed=(seed*16807)%2147483647;
  data[i]=((seed/1073741823.5)-1)*Math.exp(-i/(len*.45));
 }
 const src=ac.createBufferSource();src.buffer=buf;
 const flt=ac.createBiquadFilter();flt.type='lowpass';flt.frequency.setValueAtTime(filterFreq,t0);
 const g=ac.createGain();g.gain.setValueAtTime(gainVal,t0);g.gain.exponentialRampToValueAtTime(.001,t0+dur);
 src.connect(flt).connect(g).connect(dest);
 remember(ac,src);src.start(t0);
}

export function scheduleSfx(ac,dest,name,t0,{duration=Infinity,gain=1,seed=t0,offset=0,pan=0,rate=1}={}){
 if(!name||name==='none'||!ac||duration<=0||gain<=0)return;
 if(scheduleBankSfx(ac,dest,name,t0,{duration,gain,seed,offset,pan,rate}))return;
 if(offset>.18)return;
 const bus=ac.createGain();
 bus.gain.setValueAtTime(gain,t0);
 if(Number.isFinite(duration)){
  bus.gain.setValueAtTime(gain,t0+Math.max(0,duration-.01));
  bus.gain.linearRampToValueAtTime(0,t0+duration);
 }
 if(Math.abs(pan)>.02&&typeof ac.createStereoPanner==='function'){
  const panner=ac.createStereoPanner();
  panner.pan.setValueAtTime(clamp(pan,-1,1),t0);
  bus.connect(panner).connect(dest);
 }else{
  bus.connect(dest);
 }
 dest=bus;
 const osc=(type,f0,f1,dur,vol=.22,delay=0)=>{
  const o=ac.createOscillator(), g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f0,t0+delay);
  if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+delay+dur);
  g.gain.setValueAtTime(vol,t0+delay);
  g.gain.exponentialRampToValueAtTime(.001,t0+delay+dur);
  o.connect(g).connect(dest);
  remember(ac,o);o.start(t0+delay);o.stop(t0+delay+dur+.02);
 };
 if(name==='pop'){osc('sine',320,760,.11,.25);}
 else if(name==='boing'){osc('sine',170,540,.14,.25,0);osc('sine',540,210,.26,.22,.12);}
 else if(name==='whoosh'){noise(ac,dest,.28,.22,1600,t0);osc('sine',420,120,.24,.12);}
 else if(name==='hit'||name==='heavyHit'){noise(ac,dest,.2,.38,860,t0);osc('triangle',name==='heavyHit'?115:150,36,.2,.36);}
 else if(name==='gunshot'){
  // Punchy crack + low-end thump + tail decay
  noise(ac,dest,.14,.56,5200,t0);
  noise(ac,dest,.42,.26,640,t0+.015);
  osc('sawtooth',240,36,.11,.36);
 }
 else if(name==='burst'){for(let k=0;k<3;k++){const tk=t0+k*.11;noise(ac,dest,.14,.48,4800,tk);noise(ac,dest,.26,.2,640,tk+.015);osc('sawtooth',220,40,.1,.3,k*.11);}}
 else if(name==='ricochet'){osc('sine',2100,460,.26,.2);osc('triangle',2500,720,.2,.12,.025);}
 else if(name==='struggle'){noise(ac,dest,.16,.28,720,t0);noise(ac,dest,.18,.3,580,t0+.22);osc('triangle',125,48,.14,.26,0);osc('triangle',110,44,.16,.28,.24);}
 else if(name==='animeClash'){noise(ac,dest,.28,.45,2800,t0);osc('sawtooth',140,36,.32,.36,0);osc('sine',1280,620,.38,.18,0);}
 else if(name==='flashStep'){noise(ac,dest,.16,.32,3600,t0);osc('sine',880,220,.14,.2,0);}
 else if(name==='powerAura'){osc('sawtooth',82,164,.75,.18,0);osc('sine',164,328,.75,.14,0);noise(ac,dest,.7,.15,900,t0);}
 else if(name==='glass'){for(let k=0;k<5;k++)noise(ac,dest,.12,.22,3800+k*700,t0+k*.03);osc('triangle',2400,900,.14,.12);}
 else if(name==='door'||name==='doorOpen'){osc('sawtooth',140,95,.22,.11);noise(ac,dest,.11,.22,600,t0+.18);}
 else if(name==='footstep'){for(let k=0;k<4;k++)noise(ac,dest,.07,.16,520,t0+k*.28);}
 else if(name==='heartbeat'){osc('sine',68,42,.14,.28,0);osc('sine',64,38,.16,.22,.22);osc('sine',68,42,.14,.26,.78);osc('sine',64,38,.16,.2,.98);}
 else if(name==='siren'){osc('sine',620,940,.45,.14,0);osc('sine',940,620,.45,.14,.45);}
 else if(name==='thunder'){noise(ac,dest,1.1,.38,320,t0);osc('sawtooth',72,34,.9,.18);}
 else if(name==='horn'){osc('sawtooth',370,370,.32,.14);osc('sawtooth',466,466,.32,.14);}
 else if(name==='bell'){osc('sine',1046,1040,.55,.2);osc('sine',1568,1560,.45,.11);}
 else if(name==='dramatic'){osc('sawtooth',110,104,.85,.16);osc('sawtooth',131,124,.85,.12,.04);osc('sine',55,48,.95,.22);}
 else if(name==='applause'){for(let k=0;k<6;k++)noise(ac,dest,.14,.14,2200,t0+k*.085);}
 else if(name==='crowdMurmur'){for(let k=0;k<5;k++){noise(ac,dest,.32,.11,760+k*110,t0+k*.18);osc('triangle',165+(k%3)*35,140+(k%2)*40,.22,.05,k*.19);}}
 else if(name==='crowdGasp'){noise(ac,dest,.28,.24,2400,t0);osc('sine',420,690,.16,.11,0);osc('sine',510,780,.18,.09,.03);}
 else if(name==='crowdPanic'){for(let k=0;k<6;k++){noise(ac,dest,.16,.19,1400+k*220,t0+k*.14);osc('sawtooth',520+(k%3)*120,380+(k%2)*90,.18,.09,k*.15);}}
}

// Deterministic ambient bed for offline mixdown & live playback.
export function scheduleAmbience(ac,dest,name,start,end,{gain=1,offset=0}={}){
 if(!name||name==='none'||!ac||end<=start||gain<=0)return;
 if(scheduleBankAmbience(ac,dest,name,start,end,{gain,offset}))return;
 if(!['rain','wind','city','night','indoor','tension'].includes(name))return;
 const bus=ac.createGain();bus.gain.setValueAtTime(gain,start);bus.connect(dest);dest=bus;
 const dur=Math.max(.1,end-start);
 const len=Math.max(1,Math.floor(ac.sampleRate*Math.min(dur,30)));
 const buf=ac.createBuffer(1,len,ac.sampleRate);
 const data=buf.getChannelData(0);
 let seed=9876543;
 for(let i=0;i<len;i++){
  seed=(seed*16807)%2147483647;
  data[i]=(seed/1073741823.5)-1;
 }
 const src=ac.createBufferSource();src.buffer=buf;src.loop=true;
 const flt=ac.createBiquadFilter();
 const g=ac.createGain();
 if(name==='rain'){flt.type='bandpass';flt.frequency.setValueAtTime(1400,start);g.gain.setValueAtTime(.08,start);}
 else if(name==='wind'){flt.type='bandpass';flt.frequency.setValueAtTime(420,start);g.gain.setValueAtTime(.07,start);}
 else if(name==='city'){flt.type='lowpass';flt.frequency.setValueAtTime(360,start);g.gain.setValueAtTime(.09,start);}
 else if(name==='night'){flt.type='highpass';flt.frequency.setValueAtTime(2800,start);g.gain.setValueAtTime(.025,start);}
 else if(name==='indoor'){flt.type='lowpass';flt.frequency.setValueAtTime(180,start);g.gain.setValueAtTime(.035,start);}
 else if(name==='tension'){
  const o=ac.createOscillator(), og=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(52,start);
  og.gain.setValueAtTime(.08,start);
  o.connect(og).connect(dest);remember(ac,o);o.start(start);o.stop(end);
  flt.type='lowpass';flt.frequency.setValueAtTime(240,start);g.gain.setValueAtTime(.04,start);
 }
 src.connect(flt).connect(g).connect(dest);
 remember(ac,src);src.start(start);src.stop(end);
}

export async function playSfx(name,gain=1){
 stopSceneSounds();const token=playToken;if(!name||name==='none')return;
 const ac=audio();if(!ac)return;await preloadSoundBank(ac,[name],[]);if(token!==playToken)return;
 scheduleSfx(ac,liveDest(),name,ac.currentTime,{gain});
}
export async function previewAmbience(name,gain=1){
 stopSceneSounds();const token=playToken;if(!name||name==='none')return;
 const ac=audio();if(!ac)return;await preloadSoundBank(ac,[],[name]);if(token!==playToken)return;
 scheduleAmbience(ac,liveDest(),name,ac.currentTime,ac.currentTime+4,{gain});
}
export function scheduleAction(ac,dest,cue,sounds,start,offset=0,duration=cue.end-cue.start,options={}){
 const baseGain=cue.sfxGain??1;
 const skipTimeline=!!options.skipTimeline;
 const trackFilter=options.track||null;
 for(const item of sounds??[]){
  if(skipTimeline&&item.fromTimeline)continue;
  const itemTrack=item.track||(LAUGH_SOUNDS.has(item.name)?'laughs':'sfx');
  if(trackFilter&&itemTrack!==trackFilter)continue;
  const {name,at,gain=.64,pan=0}=item;
  const effectiveGain=item.fromTimeline?gain:baseGain*gain;
  if(effectiveGain<=0)continue;
  const delay=at-cue.start-offset;
  if(delay<-.12||delay>=duration)continue;
  const wait=Math.max(0,delay);
  const clipDur=item.duration?Math.min(duration-wait,item.duration):duration-wait;
  scheduleSfx(ac,dest,name,start+wait,{offset:wait-delay,duration:clipDur,seed:at,gain:effectiveGain,pan});
 }
}
export function playSceneSounds(cue,offset=0,maxDuration=Infinity,sounds,project=null,options={}){
 stopSceneSounds();if(!cue)return;const ac=audio();if(!ac)return;
 const remaining=Math.min(maxDuration,Math.max(0,cue.end-cue.start-offset));
 if(!remaining)return;
 const t=ac.currentTime, dest=liveDest();
 const mix=project?.audioMix;
 const hasDialogue=Boolean(options.dialogueActive??(cue.text&&cue.text.trim()&&cue.textStyle!=='card'&&cue.speaker>=0));
 const duckMult=(trackKey,duck=true)=>{
  const cfg=mix?.[trackKey];
  const base=cfg?.gain??1;
  if(!duck||!hasDialogue||mix?.autoDuck===false)return base;
  const duckTo=cfg?.duckTo??(trackKey==='ambience'?.25:trackKey==='laughs'?.35:.55);
  return base*duckTo;
 };
 const foley=collectSceneAudio(project,cue,sounds?{sounds}:null);
 for(const item of foley){
  const tr=item.track||(LAUGH_SOUNDS.has(item.name)?'laughs':'sfx');
  const mult=duckMult(tr,item.duck!==false);
  scheduleAction(ac,dest,cue,[{...item,gain:(item.gain??.64)*mult}],t,offset,remaining);
 }
 if(cue.sfx&&cue.sfx!=='none'){
  const sfxTrack=LAUGH_SOUNDS.has(cue.sfx)?'laughs':'sfx';
  scheduleSfx(ac,dest,cue.sfx,t,{duration:remaining,seed:cue.start,gain:(cue.sfxGain??1)*duckMult(sfxTrack,true),offset});
 }
 const amb=effectiveAmbience(cue);
 if(amb.name!=='none'){
  scheduleAmbience(ac,dest,amb.name,t,t+remaining,{gain:amb.gain*duckMult('ambience',true),offset});
 }
 // Independent timeline ambience events overlapping this cue
 for(const ev of project?.events??[]){
  if(ev.type!=='audio'||ev.track!=='ambience'||!ev.sound||ev.sound==='none')continue;
  const segStart=Math.max(cue.start+offset,ev.start);
  const segEnd=Math.min(cue.start+offset+remaining,ev.end);
  if(segEnd<=segStart)continue;
  const wait=segStart-(cue.start+offset);
  scheduleAmbience(ac,dest,ev.sound,t+wait,t+wait+(segEnd-segStart),{
   gain:(ev.gain??1)*duckMult('ambience',ev.duck!==false),
   offset:Math.max(0,segStart-ev.start)
  });
 }
}
