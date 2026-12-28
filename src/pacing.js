// M2 Sitcom Pacing & Dead-Air Detector (100% deterministic, works in browser & Node).
// Crosses the project timeline with real WAV durations (when provided) to detect
// spans without dialogue, movement, reactions, or intentional beats before rendering.
import {normalize} from './project.js';
import {direction} from './story.js';

const IDLE_ACTIONS=new Set(['auto','idle','sit','lean','lie']);
const BEAT_SOUNDS=new Set(['laugh','applause','crowdGasp','crowdMurmur','dramatic','boing','scratch','question','error']);
const WORLD_EVENT_TYPES=new Set([
 'open','close','useDoor','pickup','drop','give','moveObject','break',
 'turnOn','turnOff','store','consume','lock','unlock',
 'vehicleMove','boardVehicle','exitVehicle','anchor','releaseAnchor','changeOutfit'
]);

const round2=x=>Math.round(x*100)/100;

// Accept Map<cueId, seconds>, plain object {cueId: seconds}, or array [{id, seconds}].
export function normalizeVoiceDurations(input){
 const map=new Map();
 if(!input)return map;
 if(input instanceof Map){
  for(const [k,v] of input){
   const n=Number(v);
   if(typeof k==='string'&&Number.isFinite(n)&&n>0)map.set(k,n);
  }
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
  for(const [k,v] of Object.entries(input)){
   const n=Number(v);
   if(Number.isFinite(n)&&n>0)map.set(k,n);
  }
 }
 return map;
}

function actorIsExpressivelyActive(actor,prevActor){
 if(!actor||!actor.visible)return false;
 if(actor.walking||actor.running||actor.jump>0.015)return true;
 if(actor.handover||actor.combatPhase>=0)return true;
 if(actor.upperAction||actor.headAction||actor.torsoAction)return true;
 if(!IDLE_ACTIONS.has(actor.action))return true;
 if(actor.emote&&actor.emote!=='none')return true;
 if(prevActor&&prevActor.visible){
  const moveDist=Math.hypot((actor.x??0)-(prevActor.x??0),(actor.z??0)-(prevActor.z??0));
  if(moveDist>0.025)return true;
  if(Math.abs((actor.worldYaw??0)-(prevActor.worldYaw??0))>0.22)return true;
  if(actor.expression&&prevActor.expression&&actor.expression!==prevActor.expression)return true;
 }
 return false;
}

function hasActiveWorldOrAudioEvent(events,t,step){
 if(!Array.isArray(events))return {world:false,audioBeat:false,reaction:false,silence:false};
 let world=false,audioBeat=false,reaction=false,silence=false;
 for(const ev of events){
  const s=Number.isFinite(+ev.start)?+ev.start:(Number.isFinite(+ev.at)?+ev.at:0);
  const e=Number.isFinite(+ev.end)&&+ev.end>s?+ev.end:s+Math.max(step,.35);
  if(t<s-step*.5||t>e+step*.25)continue;
  if(ev.type==='silence')silence=true;
  else if(ev.type==='reaction'||ev.type==='actorLayer'||ev.type==='interrupt')reaction=true;
  else if(ev.type==='audio')audioBeat=true;
  else if(WORLD_EVENT_TYPES.has(ev.type))world=true;
 }
 return {world,audioBeat,reaction,silence};
}

export function analyzePacing(rawProject,options={}){
 const project=normalize(rawProject);
 const voiceMap=normalizeVoiceDurations(options.voiceDurations);
 const step=Math.max(.1,Math.min(.5,Number(options.step)||.25));
 const minDeadSpan=Math.max(.3,Number(options.minDeadSpan)||1.2);
 const maxVoiceTail=Math.max(.2,Number(options.maxVoiceTail)||.9);
 const maxStaticCamera=Math.max(2,Number(options.maxStaticCamera)||8);
 const duration=project.duration;

 // Per-cue WAV diagnostics
 const voiceOverruns=[];
 const voiceTails=[];
 let totalRealWavSeconds=0;
 let dialogueCueCount=0;
 let matchedWavCount=0;

 for(let i=0;i<project.captions.length;i++){
  const q=project.captions[i];
  const slot=Math.max(0,q.end-q.start);
  const hasText=Boolean(q.text&&q.text.trim()&&q.textStyle!=='card');
  if(hasText)dialogueCueCount++;
  const wav=voiceMap.get(q.id);
  if(wav){
   matchedWavCount++;
   totalRealWavSeconds+=wav;
   const diff=wav-slot;
   if(diff>0.04){
    voiceOverruns.push({
     cueId:q.id,cueIndex:i,start:round2(q.start),end:round2(q.end),
     slot:round2(slot),wav:round2(wav),overflow:round2(diff)
    });
   }else if(-diff>maxVoiceTail){
    voiceTails.push({
     cueId:q.id,cueIndex:i,start:round2(q.start),end:round2(q.end),
     slot:round2(slot),wav:round2(wav),tail:round2(-diff)
    });
   }
  }
 }

 // Frame-grid sampling across the full duration
 const samples=[];
 let prevActors=null;
 const count=Math.max(1,Math.ceil(duration/step));
 for(let s=0;s<count;s++){
  const t=Math.min(duration-.001,s*step+step*.5);
  const dt=Math.min(step,duration-s*step);
  const scene=direction(project,t);
  const cue=scene.cue;
  const evState=hasActiveWorldOrAudioEvent(project.events,t,step);

  // Determine whether voice is truly active at t
  let voiceActive=false;
  if(scene.narrative?.interrupt){
   voiceActive=true;
  }else if(cue&&!scene.narrative?.silence){
   const wav=voiceMap.get(cue.id);
   if(wav){
    voiceActive=(t-cue.start)<=wav;
   }else if(scene.activeSpeaker>=0&&Boolean(scene.activeText)){
    voiceActive=true;
   }else if(cue.text&&cue.text.trim()&&cue.textStyle!=='card'){
    voiceActive=true;
   }
  }

  // Determine whether visual action/motion/reaction is alive at t
  let motionActive=evState.world||evState.reaction;
  if(!motionActive&&cue){
   if(cue.actionMode&&cue.actionMode!=='off')motionActive=true;
   if(Array.isArray(cue.fx)&&cue.fx.some(f=>t>=(f.start??cue.start)&&t<=(f.end??cue.end)))motionActive=true;
   if(Array.isArray(cue.combat)&&cue.combat.some(cb=>t>=(cb.start??cue.start)&&t<=(cb.end??cue.end)))motionActive=true;
   if(Array.isArray(cue.interactions)&&cue.interactions.some(it=>{
    const at=Number.isFinite(+it.at)?+it.at:cue.start;
    const end=Number.isFinite(+it.end)&&+it.end>at?+it.end:at+.5;
    return t>=at-step*.5&&t<=end+step*.25;
   }))motionActive=true;
   if(cue.textStyle==='card'&&cue.text?.trim())motionActive=true;
  }
  if(!motionActive&&scene.vehicleState?.vehicles?.size){
   for(const v of scene.vehicleState.vehicles.values()){
    if(v.visible!==false&&(v.speed??0)>0.05){motionActive=true;break;}
   }
  }
  if(!motionActive){
   for(let i=0;i<scene.actors.length;i++){
    if(actorIsExpressivelyActive(scene.actors[i],prevActors?.[i])){
     motionActive=true;break;
    }
   }
  }

  const cueSfxBeat=Boolean(cue&&BEAT_SOUNDS.has(cue.sfx)&&(t-cue.start)<=1.8);
  const beatActive=evState.silence||evState.audioBeat||cueSfxBeat;
  const dead=!voiceActive&&!motionActive&&!beatActive;

  // Track effective camera for static-camera detection
  const narCam=scene.narrative?.cameraCut?.camera||scene.narrative?.interrupt?.camera||scene.narrative?.silence?.camera||'';
  const camKey=cue?`${narCam||cue.camera||'auto'}|${cue.move||'none'}|${cue.zone ?? -1}|${cue.world||cue.setting||''}`:'gap';

  samples.push({
   start:s*step,
   end:Math.min(duration,(s+1)*step),
   dt,
   cueId:cue?.id??null,
   cueIndex:scene.index,
   hasWav:Boolean(cue&&voiceMap.has(cue.id)),
   voiceActive,
   motionActive,
   beatActive,
   dead,
   camKey
  });
  prevActors=scene.actors;
 }

 // Aggregate totals & contiguous dead spans
 let voiceSeconds=0, activeOutsideVoiceSeconds=0, beatOutsideVoiceSeconds=0, deadSeconds=0;
 const deadSpans=[];
 let curDead=null;

 const flushDead=()=>{
  if(!curDead)return;
  const spanDur=curDead.end-curDead.start;
  if(spanDur>=minDeadSpan-1e-6){
   let reason='staticBeat';
   let suggestion='Agrega reacción, movimiento en capa o recorta el sobrante de escena.';
   if(curDead.cueId===null){
    reason='gap';
    suggestion='Compacta el hueco entre escenas o coloca una reacción/risa puente.';
   }else if(curDead.hasWav){
    reason='voiceTail';
    suggestion='El WAV terminó antes que la escena: ajusta el fin con el empaquetador o agrega reacción/risa.';
   }
   deadSpans.push({
    start:round2(curDead.start),
    end:round2(curDead.end),
    duration:round2(spanDur),
    cueId:curDead.cueId,
    cueIndex:curDead.cueIndex,
    reason,
    suggestion
   });
  }
  curDead=null;
 };

 for(const smp of samples){
  if(smp.voiceActive)voiceSeconds+=smp.dt;
  else if(smp.motionActive)activeOutsideVoiceSeconds+=smp.dt;
  else if(smp.beatActive)beatOutsideVoiceSeconds+=smp.dt;
  else deadSeconds+=smp.dt;

  if(smp.dead){
   if(!curDead){
    curDead={start:smp.start,end:smp.end,cueId:smp.cueId,cueIndex:smp.cueIndex,hasWav:smp.hasWav};
   }else if(curDead.cueId===smp.cueId){
    curDead.end=smp.end;
   }else{
    flushDead();
    curDead={start:smp.start,end:smp.end,cueId:smp.cueId,cueIndex:smp.cueIndex,hasWav:smp.hasWav};
   }
  }else{
   flushDead();
  }
 }
 flushDead();

 // Detect long static camera spans
 const staticCameraSpans=[];
 let curCam=null;
 const flushCam=()=>{
  if(!curCam)return;
  const d=curCam.end-curCam.start;
  if(curCam.key!=='gap'&&d>=maxStaticCamera-1e-6){
   staticCameraSpans.push({
    start:round2(curCam.start),
    end:round2(curCam.end),
    duration:round2(d),
    camera:curCam.key.split('|')[0]
   });
  }
  curCam=null;
 };
 for(const smp of samples){
  if(!curCam)curCam={key:smp.camKey,start:smp.start,end:smp.end};
  else if(curCam.key===smp.camKey)curCam.end=smp.end;
  else{flushCam();curCam={key:smp.camKey,start:smp.start,end:smp.end};}
 }
 flushCam();

 const outsideVoiceSeconds=Math.max(0,duration-voiceSeconds);
 const deadRatio=duration>0?deadSeconds/duration:0;
 const voiceRatio=duration>0?voiceSeconds/duration:0;
 const overrunPenalty=Math.min(25,voiceOverruns.length*6);
 const staticPenalty=Math.min(15,staticCameraSpans.length*3);
 const deadPenalty=Math.min(60,deadRatio*130);
 const paceScore=Math.max(0,Math.min(100,Math.round(100-deadPenalty-overrunPenalty-staticPenalty)));

 return {
  title:project.title,
  duration:round2(duration),
  usedRealWavs:matchedWavCount>0,
  matchedWavCount,
  dialogueCueCount,
  totalRealWavSeconds:round2(totalRealWavSeconds),
  voiceSeconds:round2(voiceSeconds),
  outsideVoiceSeconds:round2(outsideVoiceSeconds),
  activeOutsideVoiceSeconds:round2(activeOutsideVoiceSeconds),
  beatOutsideVoiceSeconds:round2(beatOutsideVoiceSeconds),
  deadSeconds:round2(deadSeconds),
  voiceRatio:round2(voiceRatio),
  deadRatio:round2(deadRatio),
  paceScore,
  deadSpans,
  voiceOverruns,
  voiceTails,
  staticCameraSpans
 };
}

export function formatPacingReport(report){
 const lines=[];
 lines.push(`Auditoría de ritmo · "${report.title}" (${report.duration} s) · Puntaje: ${report.paceScore}/100`);
 lines.push(
  `Voz: ${report.voiceSeconds} s (${Math.round(report.voiceRatio*100)}%)`+
  ` | Fuera de voz: ${report.outsideVoiceSeconds} s`+
  ` (acción visual: ${report.activeOutsideVoiceSeconds} s, pausas/risas: ${report.beatOutsideVoiceSeconds} s, tramo muerto: ${report.deadSeconds} s / ${Math.round(report.deadRatio*100)}%)`
 );
 if(report.voiceOverruns.length){
  lines.push(`⚠ ${report.voiceOverruns.length} escena(s) más cortas que su WAV (riesgo de voz cortada):`);
  for(const o of report.voiceOverruns.slice(0,8)){
   lines.push(`  - [${o.start}s–${o.end}s] ${o.cueId}: slot ${o.slot}s vs WAV ${o.wav}s (+${o.overflow}s)`);
  }
 }
 if(report.deadSpans.length){
  lines.push(`⚠ ${report.deadSpans.length} tramo(s) sin diálogo ni movimiento:`);
  for(const d of report.deadSpans.slice(0,12)){
   const tag=d.reason==='gap'?'hueco entre escenas':d.reason==='voiceTail'?'cola tras WAV':'escena estática';
   lines.push(`  - [${d.start}s–${d.end}s] (${d.duration}s, ${tag}${d.cueId?' · '+d.cueId:''}): ${d.suggestion}`);
  }
 }else{
  lines.push('✓ Sin tramos muertos detectados por encima del umbral.');
 }
 if(report.staticCameraSpans.length){
  lines.push(`ℹ ${report.staticCameraSpans.length} tramo(s) largos con cámara fija:`);
  for(const c of report.staticCameraSpans.slice(0,6)){
   lines.push(`  - [${c.start}s–${c.end}s] (${c.duration}s en "${c.camera}")`);
  }
 }
 return lines.join('\n');
}
