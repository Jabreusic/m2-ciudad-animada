import {wrapAngle} from './story.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=v=>{const u=clamp(v,0,1);return u*u*u*(10+u*(-15+6*u));};
const free=new Set(['auto','idle','talk','point','crossed','think','shrug','wave','shock','doubleTake','handsOnHead','facepalm','bellyLaugh','laugh','sad','celebrate','searchPocket','present']);
const shots=new Set(['sitcom','sitcomMaster','sitcomTwo','sitcomThree','sitcomSingle','sitcomReaction','sitcomOTS']);
function targetFor(p,s,i){
 const a=s.actors[i],look=s.cue?.layers?.[i]?.lookAt;
 if(look!=null){const j=typeof look==='number'?look:p.characters.findIndex(x=>x.id===look);return j!==i&&s.actors[j]?.visible?s.actors[j]:null;}
 if(s.activeSpeaker>=0&&s.activeSpeaker!==i&&s.actors[s.activeSpeaker]?.visible)return s.actors[s.activeSpeaker];
 return s.actors.filter((b,j)=>j!==i&&b.visible).sort((b,d)=>Math.hypot(b.x-a.x,b.z-a.z)-Math.hypot(d.x-a.x,d.z-a.z))[0]??null;
}
function desired(p,s,i){
 const a=s.actors[i],q=s.cue;
 if(!a?.visible||!q||!s.set?.inside||!shots.has(q.camera)||!['auto','partner'].includes(q.angles?.[i]??'auto')||
 !free.has(a.action)||a.walking||a.running||a.seatLocked||a.anchorId||a.vehicleId||a.interactionFacing||a.worldInteraction||a.handover||a.lookAway||a.lookCamera||a.prop&&a.prop!=='none'||Object.values(a.heldHands??{}).some(Boolean))return null;
 const target=targetFor(p,s,i);if(!target||Math.hypot(target.x-a.x,target.z-a.z)<.05)return null;
 const gaze=Math.atan2(target.x-a.x,target.z-a.z);
 // Don't cheat around backwards targets or damage physical contact.
 if(Math.abs(gaze)>Math.PI*.69)return null;
 const torso=clamp(gaze*.45,-.80,.80);
 return {torso,gaze};
}
// Deterministic action clock: a speech boundary is NOT a new gesture.
// Only free staged actors use it; anchored/contact/locomotion timing stays untouched.
const layerKey=(q,i,which)=>{
 const l=q.layers?.[i]??{};
 return which==='head'?JSON.stringify([q.actions?.[i],l.upperAction,l.headAction]):
  JSON.stringify([q.actions?.[i],l.locomotion,l.upperAction,l.torsoAction,q.props?.[i],l.prop]);
};
export function dialogueActionAge(project,index,i,t,which='body'){
 const cue=project.captions[index];if(!cue)return 0;
 const key=layerKey(cue,i,which);
 let start=cue.start;
 for(let j=index-1;j>=0;j--){
  const prev=project.captions[j],next=project.captions[j+1];
  if(Math.abs(prev.end-next.start)>.001||prev.world!==cue.world||prev.space!==cue.space||
    prev.blocking?.[i]?.visible===false||layerKey(prev,i,which)!==key)break;
  start=prev.start;
 }
 // An explicit action/reaction boundary starts its own clock.
 for(const e of project.events??[]){
  if(e.actor!==i||!['actorLayer','reaction','interrupt'].includes(e.type))continue;
  if(which==='head'?!e.headAction:!(e.locomotion||e.upperAction||e.torsoAction||e.action))continue;
  for(const edge of [e.start,e.end])if(Number.isFinite(edge)&&edge>=start&&edge<=t)start=edge;
 }
 return Math.max(0,t-start);
}
function withActingClocks(project,index,i,t,a){
 if(!a)return a;
 return {...a,actionElapsed:dialogueActionAge(project,index,i,t),headElapsed:dialogueActionAge(project,index,i,t,'head')};
}
export function applyDialogueStaging(project,scene,t,prior=null){
 if(project.metadata?.m2DialogueStaging?.enabled!==true)return scene;
 for(let i=0;i<scene.actors.length;i++){
  const a=scene.actors[i],d=desired(project,scene,i);if(!d)continue;
  const old=prior&&desired(project,prior,i),u=ease((t-scene.cue.start)/.48);
  const yaw=old?old.torso+wrapAngle(d.torso-old.torso)*u:d.torso;
  const gaze=old?old.gaze+wrapAngle(d.gaze-old.gaze)*ease((t-scene.cue.start)/.26):d.gaze;
  a.worldYaw=yaw;a.attentionYaw=wrapAngle(gaze-yaw);a.gazeX=clamp(a.attentionYaw*4.8,-3.5,3.5);
  a.directedLook=true;a.dialogueStaged=true;
  // Staging already blends the desired attention from the prior target; the
  // renderer must not apply a second ramp from neutral at every dialogue line.
  a.attentionSettled=true;
  const gap=old?wrapAngle(d.gaze-old.gaze):0;
  a.attentionTurn=Math.abs(gap)>.65&&t-scene.cue.start<.24?Math.abs(gap):0;
  if(old){
   const priorPose=prior.actors[i],p=Number.isFinite(priorPose.attentionPitch)?priorPose.attentionPitch:0,
    n=Number.isFinite(a.attentionPitch)?a.attentionPitch:0,v=ease((t-scene.cue.start)/.32);
   a.attentionPitch=p+(n-p)*v;
   a.gazeY=(priorPose.gazeY??0)+((a.gazeY??0)-(priorPose.gazeY??0))*v;
   // Use the actual opened-body turn rather than the former full-profile yaw.
   const delta=wrapAngle(d.torso-old.torso),age=t-scene.cue.start;
   a.turnOverlap=age<.48&&Math.abs(delta)>.05?{headLead:delta*(ease((age+.09)/.48)-u),pelvisLag:delta*(ease((age-.07)/.48)-u),yawVel:delta*(ease((age+.09)/.48)-ease((age-.07)/.48))/.16}:null;
  }
  const clocks=withActingClocks(project,scene.index,i,t,a);
  a.actionElapsed=clocks.actionElapsed;a.headElapsed=clocks.headElapsed;
  // The inertial blend samples actual preceding poses. Give those samples
  // their original clocks too, otherwise the transition itself replays a gesture.
  if(a.motionTransition&&scene.index>0){
   const m=a.motionTransition,at=m.at,dt=m.dt;
   a.motionTransition={...m,
    old:withActingClocks(project,scene.index-1,i,at-1e-6,m.old),
    old2:withActingClocks(project,scene.index-1,i,at-dt,m.old2),
    next:withActingClocks(project,scene.index,i,at+1e-6,m.next),
    next2:withActingClocks(project,scene.index,i,at+dt,m.next2)};
  }
 }
 return scene;
}
export function priorDialogueCue(project,scene,t){
 if(project.metadata?.m2DialogueStaging?.enabled!==true||!scene.cue||t-scene.cue.start>.72)return null;
 const prev=project.captions[scene.index-1];
 if(!prev||Math.abs(prev.end-scene.cue.start)>.001||prev.world!==scene.cue.world||prev.space!==scene.cue.space)return null;
 return prev;
}
