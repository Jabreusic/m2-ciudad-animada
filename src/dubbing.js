// Dubbing & Voice Engine: per-scene mic recording, clip upload, TTS profiles,
// voice FX (phone/echo/robot), real-time RMS lip-sync, independent sitcom track buses
// with automatic dialogue ducking, and offline stereo mixdown.
import {direction} from './story.js';
import {getAudioMix} from './project.js';
import {LAUGH_SOUNDS,scheduleAction,scheduleSfx,scheduleAmbience,prepareSoundMix,collectSceneAudio,effectiveAmbience} from './sfx.js';

export const voiceEffects={
 none:'Normal',
 phone:'Teléfono / Radio',
 echo:'Eco / Megáfono',
 robot:'Robot / Cómic'
};

// Collect merged dialogue intervals [start, end] for smooth auto-ducking without pumping.
export function collectDialogueWindows(project,clips,duration,rateFn=(clip,voice)=>clip?.generated?1:Math.max(.5,Math.min(2,voice?.pitch??1)),options={}){
 const raw=[];
 const mergeGap=Number.isFinite(+options.mergeGap)?Math.max(0,+options.mergeGap):.08;
 const fallbackToCaptions=!!options.fallbackToCaptions;
 for(const q of project?.captions??[]){
  const clip=clips?.get?.(q.id);
  if(clip){
   const v=q.speaker>=0?project.characters?.[q.speaker]?.voice:{};
   const dur=Math.min(Math.max(0,q.end-q.start),clip.duration/rateFn(clip,v));
   const t0=Math.max(0,q.start), t1=Math.min(duration,t0+dur);
   if(t1>t0+.01)raw.push({start:t0,end:t1});
  }else if(fallbackToCaptions&&q.text&&q.text.trim()&&q.textStyle!=='card'&&q.speaker>=0){
   const t0=Math.max(0,q.start), t1=Math.min(duration,q.end);
   if(t1>t0+.01)raw.push({start:t0,end:t1});
  }
 }
 for(const ev of project?.events??[]){
  if(ev.type!=='interrupt')continue;
  const clip=clips?.get?.(ev.id);
  if(clip){
   const v=ev.actor>=0?project.characters?.[ev.actor]?.voice:{};
   const dur=Math.min(Math.max(0,ev.end-ev.start),clip.duration/rateFn(clip,v));
   const t0=Math.max(0,ev.start), t1=Math.min(duration,t0+dur);
   if(t1>t0+.01)raw.push({start:t0,end:t1});
  }else if(fallbackToCaptions&&ev.text?.trim()){
   const t0=Math.max(0,ev.start), t1=Math.min(duration,ev.end);
   if(t1>t0+.01)raw.push({start:t0,end:t1});
  }
 }
 if(!raw.length)return [];
 raw.sort((a,b)=>a.start-b.start);
 const merged=[{...raw[0]}];
 for(let i=1;i<raw.length;i++){
  const prev=merged[merged.length-1], cur=raw[i];
  if(cur.start<=prev.end+mergeGap)prev.end=Math.max(prev.end,cur.end);
  else merged.push({...cur});
 }
 return merged;
}

// Schedule smooth automatic ducking automation on any Web Audio GainNode.gain AudioParam.
export function applyAutoDucking(gainParam,baseGain,windows,{duckTo=.3,duckAttack=.05,duckRelease=.18,duration=Infinity}={}){
 gainParam.setValueAtTime(baseGain,0);
 if(!windows?.length||duckTo>=.999||baseGain<=0)return;
 const ducked=baseGain*Math.max(.05,Math.min(1,duckTo));
 for(const w of windows){
  const t0=Math.max(0,w.start), t1=Math.min(duration,w.end);
  if(t1<=t0)continue;
  const pre=Math.max(0,t0-duckAttack);
  const holdIn=Math.min(t1,t0+Math.min(.03,duckAttack));
  const releaseEnd=Math.min(duration,t1+duckRelease);
  gainParam.setValueAtTime(baseGain,pre);
  gainParam.linearRampToValueAtTime(ducked,holdIn);
  gainParam.setValueAtTime(ducked,Math.max(holdIn,t1));
  gainParam.linearRampToValueAtTime(baseGain,releaseEnd);
 }
}

// Deterministic scalar gain lookup at time t for a track bus (matches applyAutoDucking).
export function computeTrackGainAt(project,track,t,windows){
 const mix=getAudioMix(project);
 const cfg=mix[track]??{gain:1};
 if(track==='dialogue'||!mix.autoDuck||!windows?.length||(cfg.duckTo??1)>=.999)return cfg.gain;
 const base=cfg.gain, ducked=base*(cfg.duckTo??.3);
 const atk=cfg.duckAttack??.05, rel=cfg.duckRelease??.18;
 for(const w of windows){
  const pre=Math.max(0,w.start-atk), holdIn=Math.min(w.end,w.start+Math.min(.03,atk)), relEnd=w.end+rel;
  if(t>=holdIn&&t<=w.end)return ducked;
  if(t>=pre&&t<holdIn){
   const u=(t-pre)/Math.max(1e-6,holdIn-pre);
   return base+(ducked-base)*u;
  }
  if(t>w.end&&t<=relEnd){
   const u=(t-w.end)/Math.max(1e-6,relEnd-w.end);
   return ducked+(base-ducked)*u;
  }
 }
 return base;
}

const ENV_FPS=30;

function computeEnvelope(buffer){
 const ch=buffer.getChannelData(0), sr=buffer.sampleRate;
 const hop=Math.max(1,Math.floor(sr/ENV_FPS));
 const frames=Math.max(1,Math.ceil(ch.length/hop));
 const env=new Float32Array(frames);
 const zcr=new Float32Array(frames);
 let peak=0;
 for(let f=0;f<frames;f++){
  let sum=0, crossings=0, start=f*hop, end=Math.min(ch.length,start+hop);
  for(let i=start;i<end;i++){
   sum+=ch[i]*ch[i];
   if(i>start&&((ch[i]>=0)!==(ch[i-1]>=0)))crossings++;
  }
  const len=Math.max(1,end-start);
  const rms=Math.sqrt(sum/len);
  env[f]=rms;if(rms>peak)peak=rms;
  zcr[f]=crossings/len;
 }
 const norm=Math.max(.04,peak);
 for(let f=0;f<frames;f++)env[f]=Math.min(1,Math.pow(env[f]/norm,.72));
 env.zcr=zcr;
 return env;
}

function classifyViseme(open,z){
 if(open<.08)return 'closed';
 if(z>.18)return 'FV';
 if(open>.58&&z<.075)return 'O';
 if(open>.42)return 'A';
 return 'E';
}

// Estimate BPM and beat timestamps from onset energy peaks in the audio envelope.
export function detectBeats(envelope,duration){
 if(!envelope||!envelope.length||duration<2)return {bpm:0,beats:[]};
 const onsets=[];
 for(let i=2;i<envelope.length-1;i++){
  const diff=envelope[i]-envelope[i-1];
  if(diff>.14&&envelope[i]>.28&&envelope[i]>=envelope[i+1]){
   const t=+(i/ENV_FPS).toFixed(2);
   if(!onsets.length||t-onsets.at(-1)>=.28)onsets.push(t);
  }
 }
 if(onsets.length<3)return {bpm:0,beats:onsets};
 const intervals=[];
 for(let i=1;i<onsets.length;i++){
  const dt=onsets[i]-onsets[i-1];
  if(dt>=.28&&dt<=1.2)intervals.push(dt);
 }
 if(!intervals.length)return {bpm:0,beats:onsets};
 intervals.sort((a,b)=>a-b);
 const med=intervals[Math.floor(intervals.length/2)];
 let bpm=Math.round(60/med);
 while(bpm<65)bpm*=2;
 while(bpm>175)bpm=Math.round(bpm/2);
 const step=60/bpm;
 const beats=[];
 const phase=onsets[0]%step;
 for(let t=phase;t<duration;t+=step)beats.push(+t.toFixed(2));
 return {bpm,beats};
}

function connectWithFx(ac,source,dest,fx,gainVal,t0,rate=1,trackNodes=null,voiceStyle='normal'){
 const styleGain=voiceStyle==='whisper'?.55:voiceStyle==='shout'?1.35:voiceStyle==='offscreen'?.78:1;
 const effectiveFx=voiceStyle==='phone'?'phone':voiceStyle==='inner'?'echo':fx;
 const g=ac.createGain();g.gain.setValueAtTime(gainVal*styleGain,t0);
 if(effectiveFx==='phone'){
  const hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.setValueAtTime(420,t0);
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(2800,t0);
  source.connect(hp).connect(lp).connect(g).connect(dest);
 }else if(effectiveFx==='echo'){
  const dry=ac.createGain();dry.gain.setValueAtTime(voiceStyle==='inner'?.65:.85,t0);
  const delay=ac.createDelay(.6);delay.delayTime.setValueAtTime(voiceStyle==='inner'?.22:.16,t0);
  const fb=ac.createGain();fb.gain.setValueAtTime(voiceStyle==='inner'?.45:.34,t0);
  const wet=ac.createGain();wet.gain.setValueAtTime(voiceStyle==='inner'?.52:.42,t0);
  source.connect(dry).connect(g);
  source.connect(delay);delay.connect(fb).connect(delay);delay.connect(wet).connect(g);
  g.connect(dest);
 }else if(effectiveFx==='robot'){
  const ring=ac.createOscillator();ring.type='sine';ring.frequency.setValueAtTime(65,t0);
  const mod=ac.createGain();mod.gain.setValueAtTime(.55,t0);
  const amp=ac.createGain();amp.gain.setValueAtTime(.65,t0);
  ring.connect(mod).connect(amp.gain);
  source.connect(amp).connect(g).connect(dest);
  ring.start(t0);
  trackNodes?.push(ring);
  try{ring.stop(t0+((source.buffer?.duration||4)/Math.max(.5,rate))+.5);}catch{}
 }else if(voiceStyle==='whisper'){
  const hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.setValueAtTime(650,t0);
  source.connect(hp).connect(g).connect(dest);
 }else{
  source.connect(g).connect(dest);
 }
}

export function encodeWav(buffer){
 const nCh=buffer.numberOfChannels, sr=buffer.sampleRate, len=buffer.length;
 const bytesPerSample=2, blockAlign=nCh*bytesPerSample, dataSize=len*blockAlign;
 const ab=new ArrayBuffer(44+dataSize), view=new DataView(ab);
 const str=(off,s)=>{for(let i=0;i<s.length;i++)view.setUint8(off+i,s.charCodeAt(i))};
 str(0,'RIFF');view.setUint32(4,36+dataSize,true);str(8,'WAVE');
 str(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);
 view.setUint16(22,nCh,true);view.setUint32(24,sr,true);
 view.setUint32(28,sr*blockAlign,true);view.setUint16(32,blockAlign,true);view.setUint16(34,16,true);
 str(36,'data');view.setUint32(40,dataSize,true);
 const chans=Array.from({length:nCh},(_,c)=>buffer.getChannelData(c));
 let off=44;
 for(let i=0;i<len;i++){
  for(let c=0;c<nCh;c++){
   const s=Math.max(-1,Math.min(1,chans[c][i]));
   view.setInt16(off,s<0?s*0x8000:s*0x7fff,true);off+=2;
  }
 }
 return new Blob([ab],{type:'audio/wav'});
}

export function createDubbing(){
 const clips=new Map(); // sceneId -> {buffer, envelope, duration, name}
 let master=null; // {buffer, envelope, peaks, duration, name, isViral}
 let liveCtx=null, activeNodes=[], recorder=null, recChunks=[], recStream=null, recSceneId=null;

 function getCtx(){
  if(!liveCtx&&typeof AudioContext!=='undefined')liveCtx=new AudioContext();
  if(liveCtx?.state==='suspended')liveCtx.resume().catch(()=>{});
  return liveCtx;
 }

 function computePeaks(buffer,bars=220){
  const ch=buffer.getChannelData(0);
  const step=Math.max(1,Math.floor(ch.length/bars));
  const out=new Float32Array(bars);
  let max=0;
  for(let b=0;b<bars;b++){
   let p=0, s=b*step, e=Math.min(ch.length,s+step);
   for(let i=s;i<e;i++){const v=Math.abs(ch[i]);if(v>p)p=v;}
   out[b]=p;if(p>max)max=p;
  }
  const norm=Math.max(.02,max);
  for(let b=0;b<bars;b++)out[b]=out[b]/norm;
  return out;
 }

 async function loadMaster(file,isViral=true){
  if(!file){master=null;return null;}
  const ac=getCtx();
  if(!ac)throw Error('Web Audio no disponible en este navegador.');
  const buffer=await ac.decodeAudioData(await file.arrayBuffer());
  const envelope=computeEnvelope(buffer);
  const peaks=computePeaks(buffer,220);
  const rhythm=detectBeats(envelope,buffer.duration);
  master={buffer,envelope,peaks,duration:buffer.duration,name:file.name,isViral,bpm:rhythm.bpm,beats:rhythm.beats};
  return master;
 }
 function clearMaster(){master=null;}
 function getMaster(){return master;}
 function setMasterViral(flag){if(master)master.isViral=!!flag;}

 // Detect phrase boundaries from pauses in the master viral audio envelope.
 function detectSegments(minSilence=.26,minSeg=.85){
  if(!master)return [];
  const env=master.envelope, dur=Math.min(300,master.duration), n=env.length;
  const silFrames=Math.max(2,Math.round(minSilence*ENV_FPS));
  const cuts=[0];
  let quietRun=0, lastCut=0;
  for(let i=0;i<n;i++){
   const t=i/ENV_FPS;
   if(t>=dur)break;
   if(env[i]<.11){
    quietRun++;
   }else{
    if(quietRun>=silFrames){
     const mid=(i-quietRun*.5)/ENV_FPS;
     if(mid-lastCut>=minSeg&&dur-mid>=.45){
      cuts.push(+mid.toFixed(2));
      lastCut=mid;
     }
    }
    quietRun=0;
   }
  }
  cuts.push(+dur.toFixed(2));
  // If audio has no pauses (e.g. continuous music/talk), split cleanly every ~2.6s.
  if(cuts.length<=2&&dur>3.5){
   cuts.length=0;
   const step=Math.max(1.8,dur/Math.ceil(dur/2.6));
   for(let t=0;t<dur-.35;t+=step)cuts.push(+t.toFixed(2));
   cuts.push(+dur.toFixed(2));
  }
  const segs=[];
  for(let i=0;i<cuts.length-1;i++){
   if(cuts[i+1]>cuts[i]+.05)segs.push({start:cuts[i],end:cuts[i+1]});
  }
  return segs;
 }

 function storeBuffer(sceneId,buffer,name){
  const envelope=computeEnvelope(buffer);
  const entry={buffer,envelope,duration:buffer.duration,name};
  clips.set(sceneId,entry);
  return entry;
 }

 // Load precomputed RMS/ZCR lip-sync envelope directly (used by headless render.py --wav-dir).
 function loadClipEnvelope(clipId,envelopeArray,duration,zcrArray=null){
  const env=Float32Array.from(envelopeArray||[]);
  if(zcrArray&&zcrArray.length)env.zcr=Float32Array.from(zcrArray);
  const entry={buffer:null,envelope:env,duration:Number(duration)||env.length/ENV_FPS,name:clipId+'.wav',generated:true,envelopeOnly:true};
  clips.set(clipId,entry);
  return entry;
 }

 async function loadClip(sceneId,file){
  const ac=getCtx();
  if(!ac)throw Error('Web Audio no disponible en este navegador.');
  const buf=await ac.decodeAudioData(await file.arrayBuffer());
  return storeBuffer(sceneId,buf,file.name);
 }

 // Decode all generated dialogue first; commit only when every clip is valid.
 async function prepareGeneratedClips(records){
  const ac=getCtx();if(!ac)throw Error('Web Audio no disponible.');
  const pending=new Map();
  for(const rec of records){
   const buffer=await ac.decodeAudioData(await rec.file.arrayBuffer());
   if(!Number.isFinite(buffer.duration)||buffer.duration<=0)throw Error('Clip de voz invalido.');
   pending.set(rec.id,{buffer,envelope:computeEnvelope(buffer),duration:buffer.duration,name:rec.file.name,generated:true,signature:rec.signature});
  }
  return pending;
 }
 function commitGeneratedClips(pending){for(const [id,entry] of pending)clips.set(id,entry);}
 function clearGeneratedClips(){for(const [id,entry] of clips)if(entry.generated)clips.delete(id);}
 function pruneGenerated(project,signature){
  const map=new Map(project.captions.map(q=>[q.id,q]));
  for(const [id,entry] of clips)if(entry.generated&&(!map.has(id)||entry.signature!==signature(project,map.get(id))))clips.delete(id);
 }
 const clipRate=(clip,voice)=>clip?.generated||clip?.originalSpeed?1:Math.max(.5,Math.min(2,voice?.pitch??1));
 function copyClip(fromId,toId){
  const c=clips.get(fromId);
  if(c)clips.set(toId,{...c});
 }

 function removeClip(sceneId){clips.delete(sceneId);}
 function clearClips(){clips.clear();}
 function getClip(sceneId){return clips.get(sceneId)??null;}
 function hasAnyClips(){return clips.size>0;}

 async function startRecord(sceneId){
  if(recorder&&recorder.state==='recording')throw Error('Ya hay una grabación en curso.');
  if(!navigator.mediaDevices?.getUserMedia)throw Error('El navegador no permite acceso al micrófono.');
  recStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
  recChunks=[];recSceneId=sceneId;
  recorder=new MediaRecorder(recStream);
  recorder.ondataavailable=e=>{if(e.data.size)recChunks.push(e.data);};
  recorder.start();
 }

 function stopRecord(){
  return new Promise((resolve,reject)=>{
   if(!recorder||recorder.state!=='recording'){resolve(null);return;}
   const targetId=recSceneId;
   recorder.onstop=async()=>{
    try{
     const blob=new Blob(recChunks,{type:recorder.mimeType||'audio/webm'});
     recStream?.getTracks().forEach(t=>t.stop());recStream=null;recorder=null;
     const ac=getCtx();
     const buf=await ac.decodeAudioData(await blob.arrayBuffer());
     resolve(storeBuffer(targetId,buf,'Grabación'));
    }catch(e){reject(e);}
   };
   recorder.stop();
  });
 }

 function isRecording(){return recorder?.state==='recording';}

 function stopPlayback(){
  for(const n of activeNodes){try{n.stop();}catch{}}
  activeNodes=[];
  if(typeof speechSynthesis!=='undefined')speechSynthesis.cancel();
 }

 function playClip(sceneId,voice={},gainVal=1,offset=0,voiceStyle='normal',delay=0){
  const clip=clips.get(sceneId);
  if(!clip)return false;
  const ac=getCtx();if(!ac)return false;
  const rate=clipRate(clip,voice);
  const src=ac.createBufferSource();
  src.buffer=clip.buffer;
  src.playbackRate.setValueAtTime(rate,ac.currentTime);
  connectWithFx(ac,src,ac.destination,voice.fx||'none',gainVal,ac.currentTime,rate,activeNodes,voiceStyle);
  const startAt=Math.max(0,offset*rate);
  if(startAt<clip.buffer.duration){
   src.start(ac.currentTime+delay,startAt);
   activeNodes.push(src);
   return true;
  }
  return false;
 }

 function listTtsVoices(){
  if(typeof speechSynthesis==='undefined')return [];
  const all=speechSynthesis.getVoices();
  return [...all].sort((a,b)=>{
   const aEs=a.lang.toLowerCase().startsWith('es')?0:1;
   const bEs=b.lang.toLowerCase().startsWith('es')?0:1;
   return aEs-bEs||a.name.localeCompare(b.name);
  });
 }

 function speakTts(text,voice={}){
  if(!text||typeof speechSynthesis==='undefined')return;
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);
  u.lang='es-ES';
  u.pitch=Math.max(.5,Math.min(2,voice.pitch??1));
  u.rate=Math.max(.6,Math.min(1.6,voice.rate??1));
  if(voice.uri){
   const found=speechSynthesis.getVoices().find(v=>v.voiceURI===voice.uri);
   if(found){u.voice=found;u.lang=found.lang;}
  }
  speechSynthesis.speak(u);
 }

 // Trigger dubbed voice (recorded/uploaded clip, or TTS fallback ONLY when no viral master is active)
 function triggerScene(project,cue,elapsed=0,useTts=true){
  if(!cue)return;
  for(const ev of project.events??[]){
   if(ev.type!=='interrupt'||!clips.has(ev.id)||ev.start<cue.start||ev.start>=cue.end)continue;
   const dt=ev.start-cue.start-elapsed;
   if(ev.end>cue.start+elapsed)playClip(ev.id,project.characters[ev.actor]?.voice,1,Math.max(0,-dt),'normal',Math.max(0,dt));
  }
  const actorVoice=cue.speaker>=0?project.characters[cue.speaker]?.voice:{};
  if(clips.has(cue.id)){
   playClip(cue.id,actorVoice,cue.voiceGain??1,elapsed,cue.voiceStyle||'normal');
  }else if(useTts&&!master?.isViral&&cue.text&&elapsed<.35){
   speakTts(cue.text,actorVoice);
  }
 }

 // Smooth fractional sampling + gentle 3-tap low-pass prevents 30Hz-vs-24fps aliasing and jaw chatter.
 function sampleEnvSmooth(envelope,fPos,floorGate=0){
  const n=envelope.length;
  if(!n||fPos<0||fPos>=n)return null;
  const tap=(arr,i,def=0)=>{
   if(!arr||!arr.length)return def;
   const c=Math.max(0,Math.min(arr.length-1,i));
   const l=Math.max(0,c-1),r=Math.min(arr.length-1,c+1);
   return arr[l]*.18+arr[c]*.64+arr[r]*.18;
  };
  const i0=Math.floor(fPos),i1=Math.min(n-1,i0+1),u=fPos-i0;
  const s=u*u*(3-2*u);
  const rawOpen=tap(envelope,i0,0)*(1-s)+tap(envelope,i1,0)*s;
  const open=floorGate>0&&rawOpen<floorGate?0:rawOpen;
  const z=envelope.zcr?(tap(envelope.zcr,i0,.08)*(1-s)+tap(envelope.zcr,i1,.08)*s):.08;
  return {open,viseme:classifyViseme(open,z)};
 }

 // Returns {open, viseme} from scene/interrupt clip OR master viral audio envelope
 function sampleMouth(cueOrId,elapsed,voice={},absTime=null){
  const clipId=typeof cueOrId==='string'?cueOrId:cueOrId?.id;
  if(!clipId&&!master)return null;
  if(clipId&&clips.has(clipId)){
   const clip=clips.get(clipId);
   const rate=clipRate(clip,voice);
   const res=sampleEnvSmooth(clip.envelope,elapsed*rate*ENV_FPS,0);
   return res||{open:0,viseme:'closed'};
  }
  if(master&&master.isViral&&Number.isFinite(absTime)){
   const res=sampleEnvSmooth(master.envelope,absTime*ENV_FPS,.09);
   return res||{open:0,viseme:'closed'};
  }
  return null;
 }

 // Render full stereo mix with independent sitcom track buses (dialogue, laughs, sfx,
 // ambience, music) and automatic dialogue ducking.
 async function renderMix(project,duration,bgAudioFile=null){
  const hasEventAudio=(project.events??[]).some(ev=>ev.type==='audio'&&ev.sound&&ev.sound!=='none');
  const hasSfx=hasEventAudio||project.captions.some(q=>(q.sfx&&q.sfx!=='none')||(q.actionMode&&q.actionMode!=='off')||collectSceneAudio(project,q,null).length>0);
  const hasAmb=project.captions.some(q=>effectiveAmbience(q).name!=='none')||(project.events??[]).some(ev=>ev.type==='audio'&&ev.track==='ambience');
  const hasVoice=project.captions.some(q=>clips.get(q.id)?.buffer)||(project.events??[]).some(ev=>ev.type==='interrupt'&&clips.get(ev.id)?.buffer);
  if(!bgAudioFile&&!master&&!hasVoice&&!hasSfx&&!hasAmb)return null;
  const rate=48000, n=Math.max(1,Math.round(duration*rate));
  const off=new OfflineAudioContext(2,n,rate);
  let dest=off.destination;
  if(typeof off.createDynamicsCompressor==='function'){
   const comp=off.createDynamicsCompressor();
   comp.threshold.value=-6;comp.knee.value=10;comp.ratio.value=6;comp.attack.value=.003;comp.release.value=.14;
   comp.connect(off.destination);
   dest=comp;
  }
  await prepareSoundMix(off,project);

  const mix=getAudioMix(project);
  const dialogueWindows=hasVoice?collectDialogueWindows(project,clips,duration,clipRate):[];
  const makeBus=(trackKey,applyDuck=true)=>{
   const g=off.createGain();
   const cfg=mix[trackKey]??{gain:1};
   if(applyDuck&&mix.autoDuck&&dialogueWindows.length&&trackKey!=='dialogue'){
    applyAutoDucking(g.gain,cfg.gain,dialogueWindows,{
     duckTo:cfg.duckTo,duckAttack:cfg.duckAttack,duckRelease:cfg.duckRelease,duration
    });
   }else{
    g.gain.setValueAtTime(cfg.gain,0);
   }
   g.connect(dest);
   return g;
  };

  const dialogueBus=makeBus('dialogue',false);
  const laughsBus=makeBus('laughs',true);
  const laughsDirectBus=makeBus('laughs',false);
  const sfxBus=makeBus('sfx',true);
  const sfxDirectBus=makeBus('sfx',false);
  const ambienceBus=makeBus('ambience',true);
  const ambienceDirectBus=makeBus('ambience',false);
  const musicBus=makeBus('music',!(master?.isViral&&!hasVoice));
  if(master?.isViral&&!hasVoice)musicBus.gain.setValueAtTime(1,0);

  // 1. Master viral audio or background music
  if(bgAudioFile||master){
   const bgBuf=master?master.buffer:await off.decodeAudioData(await bgAudioFile.arrayBuffer());
   const bgSrc=off.createBufferSource();bgSrc.buffer=bgBuf;
   bgSrc.connect(musicBus);
   bgSrc.start(0);
  }

  // 2. Per-scene dubbed voice clips, Foley, SFX & ambience routed to independent buses
  for(const q of project.captions){
   const clip=clips.get(q.id);
   if(clip?.buffer){
    const voice=q.speaker>=0?project.characters[q.speaker]?.voice:{};
    const src=off.createBufferSource();src.buffer=clip.buffer;
    const pRate=clipRate(clip,voice);
    src.playbackRate.setValueAtTime(pRate,q.start);
    connectWithFx(off,src,dialogueBus,voice?.fx||'none',q.voiceGain??1,q.start,pRate,null,q.voiceStyle||'normal');
    const maxDur=Math.max(.05,(q.end-q.start)*pRate);
    src.start(q.start,0,Math.min(clip.buffer.duration,maxDur));
   }
   const auto=q.actionMode&&q.actionMode!=='off'?direction(project,q.start).automatic:null;
   const foley=collectSceneAudio(project,q,auto);
   if(foley.length){
    scheduleAction(off,sfxBus,q,foley,q.start,0,q.end-q.start,{skipTimeline:true,track:'sfx'});
    scheduleAction(off,laughsBus,q,foley,q.start,0,q.end-q.start,{skipTimeline:true,track:'laughs'});
   }
   if(q.sfx&&q.sfx!=='none'){
    const targetBus=LAUGH_SOUNDS.has(q.sfx)?laughsBus:sfxBus;
    scheduleSfx(off,targetBus,q.sfx,q.start,{duration:Math.max(0,q.end-q.start),seed:q.start,gain:q.sfxGain??1});
   }
   const amb=effectiveAmbience(q);
   if(amb.name!=='none'){
    scheduleAmbience(off,ambienceBus,amb.name,q.start,q.end,{gain:amb.gain});
   }
  }

  // 3. Independent timeline audio events (laughs, SFX, ambience, music) & interrupt voice clips
  for(const ev of project.events??[]){
   if(ev.type==='interrupt'){
    const iclip=clips.get(ev.id);
    if(iclip?.buffer){
     const voice=ev.actor>=0?project.characters[ev.actor]?.voice:{};
     const src=off.createBufferSource();src.buffer=iclip.buffer;
     const pRate=clipRate(iclip,voice);
     src.playbackRate.setValueAtTime(pRate,ev.start);
     connectWithFx(off,src,dialogueBus,voice?.fx||'none',1,ev.start,pRate,null,'normal');
     const maxDur=Math.max(.05,(ev.end-ev.start)*pRate);
     src.start(ev.start,0,Math.min(iclip.buffer.duration,maxDur));
    }
    continue;
   }
   if(ev.type!=='audio'||!ev.sound||ev.sound==='none')continue;
   const dur=Math.max(.1,ev.end-ev.start);
   const duck=ev.duck!==false;
   if(ev.track==='ambience'){
    scheduleAmbience(off,duck?ambienceBus:ambienceDirectBus,ev.sound,ev.start,ev.end,{gain:ev.gain??1});
   }else{
    const target=ev.track==='laughs'?(duck?laughsBus:laughsDirectBus):(duck?sfxBus:sfxDirectBus);
    scheduleSfx(off,target,ev.sound,ev.start,{duration:dur,seed:ev.start,gain:ev.gain??1,pan:ev.pan??0});
   }
  }

  const mixed=await off.startRendering();
  // Preserve headroom only if summing several sources risks clipping.
  let peak=0;for(let c=0;c<mixed.numberOfChannels;c++)for(const x of mixed.getChannelData(c))peak=Math.max(peak,Math.abs(x));
  if(peak>.97){const scale=.97/peak;for(let c=0;c<mixed.numberOfChannels;c++){const d=mixed.getChannelData(c);for(let i=0;i<d.length;i++)d[i]*=scale}}
  return mixed;
 }

 return {
  loadClip,loadClipEnvelope,copyClip,removeClip,clearClips,getClip,hasAnyClips,prepareGeneratedClips,commitGeneratedClips,clearGeneratedClips,pruneGenerated,clipRate,
  loadMaster,clearMaster,getMaster,setMasterViral,detectSegments,
  startRecord,stopRecord,isRecording,
  playClip,stopPlayback,listTtsVoices,speakTts,triggerScene,
  sampleMouth,renderMix,encodeWav
 };
}
