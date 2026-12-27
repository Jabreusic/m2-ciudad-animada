// Lightweight procedural SFX synthesizer (works on both live AudioContext and OfflineAudioContext).
import {preloadSoundBank,scheduleBankSfx,scheduleBankAmbience,stopBankSounds} from './sample-bank.js';
let ctx=null,playToken=0;
const fallbackNodes=new Set();
function remember(ac,node){if(ac===ctx){fallbackNodes.add(node);node.onended=()=>fallbackNodes.delete(node);}}
export function stopSceneSounds(){playToken++;if(ctx)stopBankSounds(ctx);for(const n of [...fallbackNodes]){try{n.stop()}catch{}fallbackNodes.delete(n)}}
export async function prepareSoundMix(ac,project){return preloadSoundBank(ac,project.captions.map(c=>c.sfx),project.captions.map(c=>c.ambience))}
export async function prepareLiveSoundMix(project){const ac=audio();return ac?prepareSoundMix(ac,project):{loaded:0,failures:[]}}
function audio(){
 if(!ctx&&typeof AudioContext!=='undefined')ctx=new AudioContext();
 if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
 return ctx;
}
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
export function scheduleSfx(ac,dest,name,t0,{duration=Infinity,gain=1,seed=t0,offset=0}={}){
 if(!name||name==='none'||!ac||duration<=0||gain<=0)return;
 if(scheduleBankSfx(ac,dest,name,t0,{duration,gain,seed,offset}))return;
 if(offset>.18)return;
 const bus=ac.createGain();bus.gain.setValueAtTime(gain,t0);if(Number.isFinite(duration)){bus.gain.setValueAtTime(gain,t0+Math.max(0,duration-.01));bus.gain.linearRampToValueAtTime(0,t0+duration)}bus.connect(dest);dest=bus;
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
 else if(name==='hit'){noise(ac,dest,.18,.35,900,t0);osc('triangle',150,42,.18,.32);}
 else if(name==='gunshot'){noise(ac,dest,.24,.52,4200,t0);noise(ac,dest,.42,.22,680,t0+.02);osc('sawtooth',220,38,.12,.34);}
 else if(name==='burst'){for(let k=0;k<3;k++){const tk=t0+k*.11;noise(ac,dest,.18,.46,4200,tk);noise(ac,dest,.28,.18,680,tk+.02);osc('sawtooth',210,42,.1,.28,k*.11);}}
 else if(name==='ricochet'){osc('sine',1900,480,.28,.2);osc('triangle',2400,720,.22,.11,.03);}
 else if(name==='struggle'){noise(ac,dest,.16,.28,720,t0);noise(ac,dest,.18,.3,580,t0+.22);osc('triangle',125,48,.14,.26,0);osc('triangle',110,44,.16,.28,.24);}
 else if(name==='animeClash'){noise(ac,dest,.28,.45,2800,t0);osc('sawtooth',140,36,.32,.36,0);osc('sine',1280,620,.38,.18,0);}
 else if(name==='flashStep'){noise(ac,dest,.16,.32,3600,t0);osc('sine',880,220,.14,.2,0);}
 else if(name==='powerAura'){osc('sawtooth',82,164,.75,.18,0);osc('sine',164,328,.75,.14,0);noise(ac,dest,.7,.15,900,t0);}
 else if(name==='glass'){for(let k=0;k<5;k++)noise(ac,dest,.12,.22,3800+k*700,t0+k*.03);osc('triangle',2400,900,.14,.12);}
 else if(name==='door'){osc('sawtooth',140,95,.22,.11);noise(ac,dest,.11,.22,600,t0+.18);}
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
 scheduleSfx(ac,ac.destination,name,ac.currentTime,{gain});
}
export async function previewAmbience(name,gain=1){stopSceneSounds();const token=playToken;if(!name||name==='none')return;const ac=audio();if(!ac)return;await preloadSoundBank(ac,[],[name]);if(token!==playToken)return;scheduleAmbience(ac,ac.destination,name,ac.currentTime,ac.currentTime+4,{gain})}
export function playSceneSounds(cue,offset=0,maxDuration=Infinity){
 stopSceneSounds();if(!cue)return;const ac=audio();if(!ac)return;const remaining=Math.min(maxDuration,Math.max(0,cue.end-cue.start-offset));if(!remaining)return;const t=ac.currentTime;
 scheduleSfx(ac,ac.destination,cue.sfx,t,{duration:remaining,seed:cue.start,gain:cue.sfxGain??1,offset});
 scheduleAmbience(ac,ac.destination,cue.ambience,t,t+remaining,{gain:cue.ambienceGain??1,offset});
}
