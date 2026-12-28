// M2 opt-in unified actor rig: one anatomical 3D skeleton, projected to the existing sprite.
// Experimental: validated subset only. E.g. no vehicle, combat, phone typing, guitar or custom images.
import { createBodyRig3D, solveBodyRig3D, renderBodyRig3D } from './body-rig.js';
import { createActingDirector } from './acting-director.js';
import { resolvePerformanceConfig,resolveActionDirective } from '../../performance-engine/config.js';
import { solveFootLockAndWeight } from '../../performance-engine/foot-lock.js';
import { sampleTextViseme } from '../../character-v3.js';
import { expressions } from '../../story.js';

export const UNIFIED_RIG_ID='m2-unified-rig-v1';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
const lerp=(a,b,u)=>a+(b-a)*u;
const legitMood=m=>typeof m==='string'&&m!=='auto'&&Object.hasOwn(expressions,m);
const validMood=m=>legitMood(m)?m:'neutral';
const supportActions=new Set(['auto','idle','right','left','runRight','runLeft','sit','talk','think','point','shrug','argue','carry','shock','sad','wave','crossed','eyebrowRaise','doubleTake','searchPocket','lean']);
const supportProps=new Set(['none','glass']);
const checked=new WeakMap();
export function wantsUnifiedRig(config,spec){return config?.enabled===true&&config?.engine===UNIFIED_RIG_ID&&(!Array.isArray(config.actors)||config.actors.includes(spec.id));}
export function unsupportedUnifiedReason(pose,spec){
 if(pose.vehicleId)return 'vehiculo no validado';
 if(pose.handover)return 'transferencia no validada';
 if(pose.silhouetteOnly||spec.silhouetteOnly)return 'silueta no validada';
 if(!supportActions.has(pose.action||'idle')||pose.upperAction&&!supportActions.has(pose.upperAction))return 'accion no validada';
 if(!supportProps.has(pose.prop||'none'))return 'objeto no validado';
 if(Object.values(pose.heldHands||{}).some(x=>x&&!supportProps.has(x.type)))return 'objeto no validado';
 if(!['tee','plainTee','polo','jersey'].includes(spec.outfit||'polo'))return 'vestuario no validado';
 return null;
}
// Explicit lanes persist after keyframes. No invalid enum may select the smiling "auto" default.
export function resolvePersistentMood(config,id,t,pose){
 const states=(config?.emotions?.[id]||[]).filter(k=>k&&Number.isFinite(k.at)&&legitMood(k.mood)).sort((a,b)=>a.at-b.at);
 let j=-1;for(let i=0;i<states.length;i++)if(states[i].at<=t)j=i;
 const cur=states[j],prior=states[j-1];
 const mood=cur?.mood||validMood(pose.expression);
 const from=prior?.mood||mood;
 const u=cur&&prior?smooth((t-cur.at)/clamp(cur.blend??.22,.08,.8)):1;
 const speaker=pose.speaking===true;
 const action=speaker?(pose.upperAction||pose.action||'talk'):'idle';
 return {mood,track:{from:{mood:from,action,speaking:speaker},to:{mood,action,speaking:speaker},u}};
}
function configState(config){
 if(checked.has(config))return checked.get(config);
 const performance=resolvePerformanceConfig(null,{enabled:true,...config.performance});
 let director=null;
 if(config.acting){director=createActingDirector(config.acting);}
 const state={performance,director};checked.set(config,state);return state;
}
// The field names left/right in body-rig are canvas slots: -1 is anatomical right.
// This mapping never mirrors a drawing. Global yaw rotates anatomical XYZ bones.
export function anatomicalToRigSlot(hand){if(hand==='right')return 'left';if(hand==='left')return 'right';throw new Error('Mano anatomica invalida');}
export function slotToAnatomicalHand(slot){return slot==='left'?'right':'left';}

// Gait targets are relative to moving root, deterministic in distance, not wall clock.
// In linear motion a planted foot has d(local z)/d(distance)=-1, locking its world footprint.
export function sampleUnifiedGait(distance,rootScale,skel,run=false,amount=1){
 const scale=Math.max(.35,rootScale||1);
 const pxPerMeter=(512/2.79)/scale;
 const halfStepM=(run?.45:.29)*scale;
 const halfStep=halfStepM*pxPerMeter;
 const cycle=Math.max(.01,2*halfStepM);
 const d=Math.max(0,Number(distance)||0);
 function leg(offset,side){
  const u=((d/cycle+offset)%1+1)%1;
  const grounded=amount===0||u<.5;
  const swing=smooth((u-.5)*2);
  const z=(grounded?lerp(halfStep/2,-halfStep/2,u*2):lerp(-halfStep/2,halfStep/2,swing))*amount;
  const lift=grounded?0:Math.sin(Math.PI*(u-.5)*2)*(run?27:19)*amount;
  return {target:[side*skel.footSpread,lift,z],grounded,phase:u};
 }
 return {left:leg(0,-1),right:leg(.5,1),pxPerMeter,halfStep};
}
function turnYaw(config,id,t,base){
 const lane=(config.turns||[]).find(c=>c.actor===id&&t>=c.start&&t<=c.end);
 if(!lane||!Number.isFinite(lane.from)||!Number.isFinite(lane.to))return base;
 return lerp(lane.from,lane.to,smooth((t-lane.start)/Math.max(.01,lane.end-lane.start)));
}
export function createUnifiedActorRenderer(spec,index){
 const rig=createBodyRig3D(spec,index),s=rig.skel;
 return function render(c,t,pose,config){
  const {performance,director}=configState(config);
  const pt=Number.isFinite(pose.performanceTime)?pose.performanceTime:t;
  const action=pose.action||'idle',upper=pose.upperAction||action;
  const d=director?.evaluate(spec.id,pt);
  const motion=resolveActionDirective(action,{...pose,t:pt},s);
  const expr=resolvePersistentMood(config,spec.id,pt,pose);
  const yaw=turnYaw(config,spec.id,pt,pose.relYaw||0);
  const walking=pose.walking||pose.running||['right','left','runRight','runLeft'].includes(action);
  const walkWeight=walking?clamp(Number.isFinite(pose.walkWeight)?pose.walkWeight:1,0,1):0;
  const gait=sampleUnifiedGait(pose.distance,pose.scale,s,pose.running||action.startsWith('run'),walkWeight);
  const prior=pose.previousPose?.action||pose.prevAction;
  const blend=smooth((pose.elapsed??1)/.45);
  // Actual seat anchor comes from the editor. Drop pelvis while soles remain on ground.
  const sit=action==='sit'?(prior==='sit'?1:blend):prior==='sit'?(1-blend):0;
  const sway=(d?.weight??motion.weightBias??0)*(walking?2.2:5);
  const breath=d?.breath??Math.sin(pt*1.9+index*1.2);
  const stepBob=walking?(Math.abs(Math.sin(Math.PI*2*gait.left.phase))*3.5-1.0)*walkWeight:0;
  const lock=solveFootLockAndWeight(s,0,{x:sway,y:0,weightBias:d?.weight??0},{
    left:{lock:gait.left.grounded?1:0},right:{lock:gait.right.grounded?1:0}},performance);
  // Ground pose from anatomical root. Seat knees extend forward, both soles stay grounded.
  const footL=[...gait.left.target],footR=[...gait.right.target];
  if(sit>0){footL[1]*=1-sit;footR[1]*=1-sit;footL[2]=lerp(footL[2],67,sit);footR[2]=lerp(footR[2],67,sit);}
  const drop=s.legSpan*.46*sit;
  const pelvisOffset=[(lock.pelvisPos[0]-160)*.52,-6-drop+stepBob+breath*.65,-11*sit];
  // Pose gestures from the existing acting director, with legacy action directives as fallback.
  const open=clamp(d?.open??(pose.speaking?.40:upper==='point'?.55:upper==='shrug'?.72:upper==='argue'?.76:.08),0,1);
  const gesture=d?.gesture||(['point','shrug','wave'].includes(upper)?upper:pose.speaking?'open':'neutral');
  const shY=s.legSpan+s.torsoLen*.70+pelvisOffset[1],shX=s.shoulderHalf;
  const handPosition=(side,phase)=>{
    const swing=walking?Math.cos(phase*Math.PI*2)*22*walkWeight:0;
    if(sit>.08)return [side*(shX+8),s.legSpan+pelvisOffset[1]+s.torsoLen*.22,55];
    return [side*(shX+10+open*24),shY-(s.upperArmLen+s.lowerArmLen)*.92+open*(gesture==='point'?84:72),8+open*40-swing];
  };
  const handTargets={left:handPosition(-1,gait.left.phase),right:handPosition(1,gait.right.phase)};
  const handGestures={left:walking?'neutral':open>.16?'open':'neutral',right:walking?'neutral':open>.16?'open':'neutral'};
  if(gesture==='point')handGestures.right='point';
  const held=pose.heldHands||{};
  const glassHand=held.right?.type==='glass'?'right':held.left?.type==='glass'?'left':pose.prop==='glass'?'right':null;
  const slot=glassHand?anatomicalToRigSlot(glassHand):null,side=slot==='left'?-1:1;
  const glass=slot?{hand:slot,localPos:[side*(shX+8),s.legSpan+pelvisOffset[1]+s.torsoLen*.48,45],tilt:0}:null;
  if(slot)handGestures[slot]='glass';
  const sampled=pose.speaking&&pose.mouth==null&&pose.cueText?sampleTextViseme(pose.cueText,pose.cueElapsed||0,pose.cueDuration||3,expr.mood,index):null;
  const voice=pose.speaking?clamp(Number(pose.mouth??sampled?.open??0),0,1):0;
  const solved=solveBodyRig3D(rig,{
   bodyYaw:yaw,pelvisOffset,softElbow:true,chestLeanX:(d?.weight??0)*.028,
   chestLeanZ:walking?.035:sit?.02:0,chestTwist:walking?Math.sin(gait.left.phase*Math.PI*2)*.045:0,
   headYaw:(d?.look??0)*.19,headPitch:(d?.down??0)*.24+clamp(pose.pitch||0,-.3,.5)*.2,
   headRoll:(d?.weight??0)*.045+(d?.lag??0)*.04,blink:d?.blink??Math.max(0,1-Math.abs((pt+index*.47)%3-1.8)*16),
   expression:expr.mood,speaking:pose.speaking===true,jawOpen:voice,viseme:pose.speaking?(pose.viseme||sampled?.viseme||'A'):'closed',
   gazeX:(d?.look??0)*4.4,gazeY:(d?.down??0)*3.3,
   leftFootTarget:footL,rightFootTarget:footR,leftHandTarget:handTargets.left,rightHandTarget:handTargets.right,
   leftGesture:handGestures.left,rightGesture:handGestures.right,propGlass:glass
  },{originX:160,originY:s.footY+2,scale:1,perspective:.00015});
  solved.evalHead.params.track=expr.track;
  renderBodyRig3D(c,solved,{}, {headMode:'calibrated',handMode:'rig3d'});
  const holder=slot?solved.hands[slot]:null;
  return {enabled:true,used:true,id:spec.id,time:pt,action,yaw,sit,walking:!!walking,mood:expr.mood,previousMood:expr.track.from.mood,speaking:pose.speaking===true,
    hands:{leftRig:solved.hands.left.handRig.hand,rightRig:solved.hands.right.handRig.hand},holder:holder?.handRig.hand??null,
    fingerGaps:holder?Object.values(holder.telemetry.tips).filter(k=>k.active).map(k=>Math.abs(k.signedGap)):[],
    feet:{left:{...gait.left,rigY:solved.legs.left.ankle.y,goalY:solved.legs.left.goal.y,groundError:solved.legs.left.groundError3D},right:{...gait.right,rigY:solved.legs.right.ankle.y,goalY:solved.legs.right.goal.y,groundError:solved.legs.right.groundError3D}},
    pelvis:solved.bones3D.pelvis.toArray(),telemetry:solved.telemetry};
 };
}
