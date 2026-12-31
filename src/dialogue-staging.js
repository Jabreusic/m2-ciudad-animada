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
export function applyDialogueStaging(project,scene,t,prior=null){
 if(project.metadata?.m2DialogueStaging?.enabled!==true)return scene;
 for(let i=0;i<scene.actors.length;i++){
  const a=scene.actors[i],d=desired(project,scene,i);if(!d)continue;
  const old=prior&&desired(project,prior,i),u=ease((t-scene.cue.start)/.48);
  const yaw=old?old.torso+wrapAngle(d.torso-old.torso)*u:d.torso;
  const gaze=old?old.gaze+wrapAngle(d.gaze-old.gaze)*ease((t-scene.cue.start)/.26):d.gaze;
  a.worldYaw=yaw;a.attentionYaw=wrapAngle(gaze-yaw);a.gazeX=clamp(a.attentionYaw*4.8,-3.5,3.5);
  a.directedLook=true;a.dialogueStaged=true;
 }
 return scene;
}
export function priorDialogueCue(project,scene,t){
 if(project.metadata?.m2DialogueStaging?.enabled!==true||!scene.cue||t-scene.cue.start>.72)return null;
 const prev=project.captions[scene.index-1];
 if(!prev||Math.abs(prev.end-scene.cue.start)>.001||prev.world!==scene.cue.world||prev.space!==scene.cue.space)return null;
 return prev;
}
