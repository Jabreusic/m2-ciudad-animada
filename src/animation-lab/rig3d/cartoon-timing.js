// Opt-in 24fps exposure sheet. Only artistic pose time is sampled; the scene,
// root, camera, prop ownership, contacts, audio and lip samples remain live.
const reaction=new Set(['shock','panic','dramaticGasp','doubleTake','handsOnHead','facepalm']);
const rapid=new Set(['celebrate','argue','interrupt','bellyLaugh','clap']);
const ordinary=new Set(['idle','auto','think','talk','crossed','point','shrug','wave','sad','laugh','eyebrowRaise','whisper','salute','flex','stretch','slowClap']);
const held=pose=>Object.values(pose?.heldHands||{}).some(Boolean);
export function validateCartoonTiming(config){
 const value=config?.cartoonTiming;
 if(value==null||value==='continuous'||value==='expressive')return [];
 return ['cartoonTiming debe ser "continuous" o "expressive".'];
}
export function cartoonTimingSafe(pose,context={}){
 if(!pose?.visible||pose.walking||pose.running||pose.anchorId||pose.seatLocked||pose.seatPhase||pose.chairArrangement||pose.vehicleId||pose.vehicleMount||pose.handover||pose.socialBody||pose.socialProbe||pose.worldInteraction||pose.actionStage||pose.combat||pose.rigContacts?.length||pose.socialContactsWorld?.length||context.contact||context.hitstop||context.combat||held(pose)||(pose.prop&&pose.prop!=='none')||Math.abs(pose.jump||0)>.001)return false;
 if(pose.worldFeet&&[pose.worldFeet.left,pose.worldFeet.right].some(f=>f&&f.grounded===false))return false;
 const a=pose.action||'idle',b=pose.upperAction||a;
 return [a,b].every(x=>ordinary.has(x)||reaction.has(x)||rapid.has(x));
}
export function selectCartoonExposure(config,pose,cue,t,context={}){
 const current={time:t,exposure:1,fps:24,reason:'continuous'};
 if(config?.enabled===false||config?.visualVersion!=='cartoon9'||config?.cartoonTiming!=='expressive'||!cue||!Number.isFinite(t)||!Number.isFinite(cue.start))return current;
 if(!cartoonTimingSafe(pose,context))return {...current,reason:'protected'};
 const a=pose.upperAction||pose.action||'idle',start=cue.start,f=Math.max(0,Math.floor((t-start)*24+1e-6));
 let exposure=2,phase=0,reason='on-twos';
 if(reaction.has(a)){
  if(f<4){exposure=3;reason='anticipation';}
  else if(f<12){return {...current,reason:'reaction-burst'};}
  else if(f<24){exposure=3;phase=12;reason='reaction-settle';}
  else{exposure=4;phase=24;reason='reaction-hold';}
 }else if(rapid.has(a))return {...current,reason:'rapid'};
 else if(!pose.speaking&&['idle','auto','think','crossed'].includes(a)&&f>=16){exposure=a==='think'?3:4;phase=16;reason='hold';}
 const sample=phase+Math.floor((f-phase)/exposure)*exposure;
 const time=Math.min(t,Math.max(start,start+sample/24));
 return {time,exposure,fps:24/exposure,reason};
}
export function compatibleCartoonPose(live,sample,context={}){
 return cartoonTimingSafe(live,context)&&cartoonTimingSafe(sample)&&live.action===sample.action&&live.upperAction===sample.upperAction&&live.speaking===sample.speaking&&live.clipId===sample.clipId&&Math.hypot((live.x||0)-(sample.x||0),(live.z||0)-(sample.z||0))<.012&&Math.abs((live.y||0)-(sample.y||0))<.012;
}
