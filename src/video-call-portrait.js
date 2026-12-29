// Independent, front-facing simulated selfie feeds for narrative video calls.
// Never accesses a webcam, microphone, network or real call service.
import {model} from './characters.js';
import {computeSkeleton} from './character-v3.js';
import {createUnifiedActorRenderer,resolveEffectiveUnifiedRig,wantsUnifiedRig,unsupportedUnifiedReason} from './animation-lab/rig3d/unified-renderer.js';

const cache=new WeakMap(),DPR=2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function feedFor(base,index,scene,rig){
 const actor=scene?.actors?.[index];
 const outfit=actor?.outfit;
 const spec=outfit?.changed?{...base,...outfit}:base;
 const key=JSON.stringify(spec);
 let entry=cache.get(base);
 // Keep one reusable surface for each actor (not for each output frame).
 if(!entry||entry.key!==key){
  const cv=document.createElement('canvas');cv.width=480*DPR;cv.height=640*DPR;
  const ctx=cv.getContext('2d');
  entry={key,cv,ctx,spec,skel:computeSkeleton(spec,index),legacy:model(ctx,spec,index),unified:null,rigBase:null,rig:null};
  cache.set(base,entry);
 }
 if(!entry.rig||entry.rigBase!==rig){
  entry.rigBase=rig;
  entry.rig={...resolveEffectiveUnifiedRig(rig),visualQuality:'full'};
  // Cinematic world-directed tracks would turn the face away from a selfie camera.
  delete entry.rig.acting;delete entry.rig.emotions;delete entry.rig.yaw;
 }
 return entry;
}

export function renderCallPortrait(g,participant,box,{active=false,context={},elapsed=0}={}){
 const index=participant.index,base=context.characters?.[index];
 if(!base||!Number.isInteger(index)||index<0||typeof document==='undefined')return false;
 try{
  const scene=context.sceneState,e=feedFor(base,index,scene,context.unifiedRig),a=scene?.actors?.[index];
  const time=Math.max(0,Number(context.time??elapsed)||0),cueElapsed=Math.max(0,Number(a?.cueElapsed??elapsed)||0),cueDuration=Math.max(.05,Number(a?.cueDuration??scene?.cue?.end-scene?.cue?.start??3)||3);
  const target=a?.clipId?{id:a.clipId}:(scene?.activeSpeaker===index&&scene?.activeClipId?{id:scene.activeClipId}:null);
  const sample=active&&target&&context.mouthSampler?context.mouthSampler(target,cueElapsed,base.voice,time+(context.lipSyncOffset||0)):null;
  const mouth=typeof sample==='object'&&sample!==null?sample.open:sample;
  const viseme=typeof sample==='object'&&sample!==null?sample.viseme:null;
  const look=active?0:Math.sin(elapsed*1.12+index*.73)*.07;
  const pose={action:active?'talk':'idle',upperAction:active?'talk':'idle',expression:a?.expression&&a.expression!=='auto'?a.expression:'neutral',relYaw:look,pitch:0,scale:1,walking:false,running:false,speaking:active,cueText:active?(scene?.activeText??scene?.cue?.text??''):'',cueElapsed,cueDuration,elapsed:Math.min(3,elapsed),mouth:active&&Number.isFinite(mouth)?mouth:null,viseme:active?viseme:null,gazeX:look*6,gazeY:active?0:.25,performanceTime:Math.max(0,elapsed)};
  const c=e.ctx;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,e.cv.width,e.cv.height);c.setTransform(DPR,0,0,DPR,80*DPR,72*DPR);
  if(wantsUnifiedRig(e.rig,e.spec)&&!unsupportedUnifiedReason(pose,e.spec,e.rig)){
   e.unified??=createUnifiedActorRenderer(e.spec,index);e.unified(c,time,pose,e.rig);
  }else e.legacy(time,1,false,pose);
  c.resetTransform();
  // Fixed anatomical selfie crop per character, not a vibrating per-frame alpha box.
  // Includes hair, chin, shoulders and enough upper torso to retain pose continuity.
  const sk=e.skel,headY=sk.hipY-sk.torsoLen-57-sk.neckLength;
  const aspect=box.w/box.h,srcH=clamp(300*sk.headScale,260,340);
  const srcW=clamp(srcH*aspect,190,460),srcX=clamp(240-srcW/2,0,480-srcW);
  const srcY=clamp(72+headY-110*sk.headScale,0,640-srcH);
  g.drawImage(e.cv,srcX*DPR,srcY*DPR,srcW*DPR,srcH*DPR,box.x,box.y,box.w,box.h);
  return true;
 }catch{return false;}
}
