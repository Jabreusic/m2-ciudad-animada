// Dubbing & Voice Engine: per-scene mic recording, clip upload, TTS profiles,
// voice FX (phone/echo/robot), real-time RMS lip-sync, and offline stereo mixdown.
import {scheduleSfx,scheduleAmbience,prepareSoundMix} from './sfx.js';

export const voiceEffects={
 none:'Normal',
 phone:'Teléfono / Radio',
 echo:'Eco / Megáfono',
 robot:'Robot / Cómic'
};

const ENV_FPS=30;

function computeEnvelope(buffer){
 const ch=buffer.getChannelData(0), sr=buffer.sampleRate;
 const hop=Math.max(1,Math.floor(sr/ENV_FPS));
 const frames=Math.max(1,Math.ceil(ch.length/hop));
 const env=new Float32Array(frames);
 let peak=0;
 for(let f=0;f<frames;f++){
  let sum=0, start=f*hop, end=Math.min(ch.length,start+hop);
  for(let i=start;i<end;i++)sum+=ch[i]*ch[i];
  const rms=Math.sqrt(sum/Math.max(1,end-start));
  env[f]=rms;if(rms>peak)peak=rms;
 }
 const norm=Math.max(.04,peak);
 for(let f=0;f<frames;f++)env[f]=Math.min(1,Math.pow(env[f]/norm,.72));
 return env;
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
  master={buffer,envelope,peaks,duration:buffer.duration,name:file.name,isViral};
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
 const clipRate=(clip,voice)=>clip?.generated?1:Math.max(.5,Math.min(2,voice?.pitch??1));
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

 function playClip(sceneId,voice={},gainVal=1,offset=0,voiceStyle='normal'){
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
   src.start(ac.currentTime,startAt);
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

 // Trigger dubbed voice (recorded/uploaded clip, or TTS fallback if enabled) when entering a scene
 function triggerScene(project,cue,elapsed=0,useTts=true){
  if(!cue)return;
  const actorVoice=cue.speaker>=0?project.characters[cue.speaker]?.voice:{};
  if(clips.has(cue.id)){
   playClip(cue.id,actorVoice,cue.voiceGain??1,elapsed,cue.voiceStyle||'normal');
  }else if(useTts&&cue.text&&elapsed<.35){
   speakTts(cue.text,actorVoice);
  }
 }

 // Returns 0..1 mouth openness from scene clip OR master viral audio envelope
 function sampleMouth(cue,elapsed,voice={},absTime=null){
  if(!cue)return null;
  if(clips.has(cue.id)){
   const clip=clips.get(cue.id);
   const rate=clipRate(clip,voice);
   const idx=Math.floor(elapsed*rate*ENV_FPS);
   if(idx<0||idx>=clip.envelope.length)return 0;
   return clip.envelope[idx];
  }
  if(master&&master.isViral&&Number.isFinite(absTime)){
   const idx=Math.floor(absTime*ENV_FPS);
   if(idx<0||idx>=master.envelope.length)return 0;
   const v=master.envelope[idx];
   return v<.09?0:v;
  }
  return null;
 }

 // Render full stereo mix (all scene voice clips + voice FX + SFX + ambience + master/background audio)
 async function renderMix(project,duration,bgAudioFile=null){
  const hasSfx=project.captions.some(q=>q.sfx&&q.sfx!=='none');
  const hasAmb=project.captions.some(q=>q.ambience&&q.ambience!=='none');
  const hasVoice=project.captions.some(q=>clips.has(q.id));
  if(!bgAudioFile&&!master&&!hasVoice&&!hasSfx&&!hasAmb)return null;
  const rate=48000, n=Math.max(1,Math.round(duration*rate));
  const off=new OfflineAudioContext(2,n,rate);
  await prepareSoundMix(off,project);

  // 1. Master viral audio or background music (ducks only when per-scene voice clips exist)
  if(bgAudioFile||master){
   const bgBuf=master?master.buffer:await off.decodeAudioData(await bgAudioFile.arrayBuffer());
   const bgSrc=off.createBufferSource();bgSrc.buffer=bgBuf;
   const baseVol=master?.isViral&&!hasVoice?1:.85;
   const bgGain=off.createGain();bgGain.gain.setValueAtTime(baseVol,0);
   if(hasVoice){
    for(const q of project.captions){
     const clip=clips.get(q.id);if(!clip)continue;
     const v=q.speaker>=0?project.characters[q.speaker]?.voice:{};
     const dur=Math.min(q.end-q.start,clip.duration/clipRate(clip,v));
     const t0=Math.max(0,q.start), t1=Math.min(duration,t0+dur);
     bgGain.gain.setValueAtTime(baseVol,Math.max(0,t0-.08));
     bgGain.gain.linearRampToValueAtTime(.28,t0+.04);
     bgGain.gain.setValueAtTime(.28,Math.max(t0+.05,t1-.04));
     bgGain.gain.linearRampToValueAtTime(baseVol,Math.min(duration,t1+.12));
    }
   }
   bgSrc.connect(bgGain).connect(off.destination);
   bgSrc.start(0);
  }

  // 2. Per-scene dubbed voice clips with character pitch & voice FX
  for(const q of project.captions){
   const clip=clips.get(q.id);
   if(clip){
    const voice=q.speaker>=0?project.characters[q.speaker]?.voice:{};
    const src=off.createBufferSource();src.buffer=clip.buffer;
    const pRate=clipRate(clip,voice);
    src.playbackRate.setValueAtTime(pRate,q.start);
    connectWithFx(off,src,off.destination,voice?.fx||'none',q.voiceGain??1,q.start,pRate,null,q.voiceStyle||'normal');
    const maxDur=Math.max(.05,(q.end-q.start)*pRate);
    src.start(q.start,0,Math.min(clip.buffer.duration,maxDur));
   }
   // 3. Per-scene procedural SFX & ambience
   if(q.sfx&&q.sfx!=='none'){
    scheduleSfx(off,off.destination,q.sfx,q.start,{duration:Math.max(0,q.end-q.start),seed:q.start,gain:q.sfxGain??1});
   }
   if(q.ambience&&q.ambience!=='none'){
    scheduleAmbience(off,off.destination,q.ambience,q.start,q.end,{gain:q.ambienceGain??1});
   }
  }

  const mixed=await off.startRendering();
  // Preserve headroom only if summing several sources risks clipping.
  let peak=0;for(let c=0;c<mixed.numberOfChannels;c++)for(const x of mixed.getChannelData(c))peak=Math.max(peak,Math.abs(x));
  if(peak>.97){const scale=.97/peak;for(let c=0;c<mixed.numberOfChannels;c++){const d=mixed.getChannelData(c);for(let i=0;i<d.length;i++)d[i]*=scale}}
  return mixed;
 }

 return {
  loadClip,copyClip,removeClip,clearClips,getClip,hasAnyClips,prepareGeneratedClips,commitGeneratedClips,clearGeneratedClips,pruneGenerated,clipRate,
  loadMaster,clearMaster,getMaster,setMasterViral,detectSegments,
  startRecord,stopRecord,isRecording,
  playClip,stopPlayback,listTtsVoices,speakTts,triggerScene,
  sampleMouth,renderMix,encodeWav
 };
}
