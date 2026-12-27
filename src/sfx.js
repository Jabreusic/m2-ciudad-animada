// Lightweight procedural SFX synthesizer (works on both live AudioContext and OfflineAudioContext).
let ctx=null;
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
 src.start(t0);
}
export function scheduleSfx(ac,dest,name,t0){
 if(!name||name==='none'||!ac)return;
 const osc=(type,f0,f1,dur,vol=.22,delay=0)=>{
  const o=ac.createOscillator(), g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f0,t0+delay);
  if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+delay+dur);
  g.gain.setValueAtTime(vol,t0+delay);
  g.gain.exponentialRampToValueAtTime(.001,t0+delay+dur);
  o.connect(g).connect(dest);
  o.start(t0+delay);o.stop(t0+delay+dur+.02);
 };
 if(name==='pop'){osc('sine',320,760,.11,.25);}
 else if(name==='boing'){osc('sine',170,540,.14,.25,0);osc('sine',540,210,.26,.22,.12);}
 else if(name==='whoosh'){noise(ac,dest,.28,.22,1600,t0);osc('sine',420,120,.24,.12);}
 else if(name==='hit'){noise(ac,dest,.18,.35,900,t0);osc('triangle',150,42,.18,.32);}
 else if(name==='thunder'){noise(ac,dest,1.1,.38,320,t0);osc('sawtooth',72,34,.9,.18);}
 else if(name==='horn'){osc('sawtooth',370,370,.32,.14);osc('sawtooth',466,466,.32,.14);}
 else if(name==='bell'){osc('sine',1046,1040,.55,.2);osc('sine',1568,1560,.45,.11);}
 else if(name==='dramatic'){osc('sawtooth',110,104,.85,.16);osc('sawtooth',131,124,.85,.12,.04);osc('sine',55,48,.95,.22);}
 else if(name==='applause'){for(let k=0;k<6;k++)noise(ac,dest,.14,.14,2200,t0+k*.085);}
}
export function playSfx(name){
 if(!name||name==='none')return;
 const ac=audio();if(!ac)return;
 scheduleSfx(ac,ac.destination,name,ac.currentTime);
}
