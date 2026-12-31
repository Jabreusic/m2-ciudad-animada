// M2 opt-in unified actor rig: one anatomical 3D skeleton, projected to the existing sprite.
// Experimental: validated subset only. E.g. no vehicle, combat, phone typing, guitar or custom images.
import { createBodyRig3D, solveBodyRig3D, ankleForSole, renderBodyRig3D } from './body-rig.js';
import { sampleCartoonElasticity,canUseCartoonElasticity,deformCartoonRig,elasticBoundsForSpec,validateElasticityConfig } from './cartoon-elasticity.js';
import { resolveAnimeV1Config,evaluateAnimeV1 } from './anime-v1.js';
import { createActingDirector } from './acting-director.js';
import { evaluateUnifiedPerformance } from './performance-channels.js';
import { resolvePerformanceConfig,resolveActionDirective } from '../../performance-engine/config.js';
import { solveFootLockAndWeight } from '../../performance-engine/foot-lock.js';
import { sampleTextViseme } from '../../character-v3.js';
import { expressions, props as storyProps, outfits as storyOutfits } from '../../story.js';
import { Vector3 as V, Quaternion, Matrix4 } from '../../../vendor/three.module.js';
import {civilianSolid} from './civilian-grip.js';
import { buildPropSolid3D, gripFrame } from './hand-rig.js';
import { resolvePropArchetype } from './prop-archetypes.js';
import { getFunctionalPropSpec, isFlexibleBagProp, computePropMass, evaluateBagInertia } from '../../functional-props-3d.js';
import {cartoon9ContactPoint,supportsCartoon9Head} from './cartoon9-head.js';
import {animeContactPoint,wantsAnimeVisualHead} from './anime-head.js';

export const UNIFIED_RIG_ID='m2-unified-rig-v1';
export const DEFAULT_UNIFIED_RIG_CONFIG=Object.freeze({
 enabled:true,
 engine:UNIFIED_RIG_ID,
 baseVersion:'v2',
 motionVersion:'v3',
 skinVersion:'v3',
 wardrobeVersion:'v4',
 garmentVersion:'mesh2',
 anatomyVersion:'v1',
 visualVersion:'cartoon9',
 naturalActing:true
});
// Global migration is resolved in memory: never rewrite source JSON, never
// override an explicit classic art flag, disabled rig or foreign engine.
export function resolveEffectiveUnifiedRig(raw){
 if(raw==null)return DEFAULT_UNIFIED_RIG_CONFIG;
 if(typeof raw!=='object'||Array.isArray(raw)||raw.enabled===false||(raw.engine&&raw.engine!==UNIFIED_RIG_ID))return raw;
 return {...DEFAULT_UNIFIED_RIG_CONFIG,...raw,visualVersion:raw.visualVersion??DEFAULT_UNIFIED_RIG_CONFIG.visualVersion};
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
const smoother=x=>{const u=clamp(x,0,1);return u*u*u*(u*(u*6-15)+10)};
const lerp=(a,b,u)=>a+(b-a)*u;
// Deterministic hash in [0, 1) for organic non-metronomic timing (blinks, fixations, nods).
const hash01=n=>{let x=Math.imul((n|0)^0x9e3779b9,0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967296;};
// Organic asymmetric blink: quick close (~62ms), brief hold (~24ms), soft open (~132ms),
// irregular natural intervals + occasional double blink + turn-triggered blink.
function evalOrganicBlink(pt,index,turnImpulse=0){
 const basePeriod=2.95+(index%4)*.38;
 const slot=Math.floor((pt+index*.73)/basePeriod);
 const cycleStart=slot*basePeriod-index*.73;
 const jitter=(hash01(slot*37+index*131+7)-.5)*basePeriod*.36;
 const blinkAt=cycleStart+basePeriod*.58+jitter;
 const pulse=(dt)=>{
  if(dt<-.062||dt>.156)return 0;
  if(dt<0)return smoother((dt+.062)/.062);
  if(dt<.024)return 1;
  return 1-smoother((dt-.024)/.132);
 };
 let b=pulse(pt-blinkAt);
 // Occasional natural double-blink (~18% of cycles)
 if(hash01(slot*91+index*53+19)<.18)b=Math.max(b,pulse(pt-(blinkAt+.23))*.88);
 if(turnImpulse>0)b=Math.max(b,turnImpulse);
 return clamp(b,0,1);
}
// Saccadic eye/head fixation: holds comfortably on a point, then shifts cleanly instead of continuous sine drifting.
function evalOffCameraPoise(pt,index){
 const span=3.4+(index%3)*.55;
 const s0=Math.floor((pt+index*1.37)/span);
 const local=(pt+index*1.37)-s0*span;
 const pick=k=>{
  const r=hash01(k*67+index*193+11);
  const bias=index%2?-.085:.085;
  return clamp(bias+(r-.5)*.20,-.19,.19);
 };
 const prev=pick(s0-1),cur=pick(s0);
 const uHead=smoother(local/.34);
 const uEye=smoother(local/.10);
 return {head:lerp(prev,cur,uHead),eyeLead:(cur-lerp(prev,cur,uHead))*uEye*3.2};
}
// Punctual attentive listening micro-nods at natural intervals (replaces constant sine bobbing).
function evalListenMicroNod(pt,index){
 const span=2.85+(index%3)*.45;
 const s0=Math.floor((pt+index*1.11)/span);
 const local=(pt+index*1.11)-s0*span;
 const at=.42+hash01(s0*41+index*89+5)*(span-.95);
 const dt=local-at;
 if(dt<0||dt>.46)return 0;
 return Math.sin(Math.PI*(dt/.46))**2*(.034+.018*hash01(s0*17+index*29));
}
const legitMood=m=>typeof m==='string'&&m!=='auto'&&Object.hasOwn(expressions,m);
const validMood=m=>legitMood(m)?m:'neutral';
const supportActions=new Set(['auto','idle','right','left','runRight','runLeft','sit','standUp','talk','think','point','shrug','argue','carry','shock','sad','wave','crossed','eyebrowRaise','doubleTake','searchPocket','lean','crouch']);
const supportActionsAnatomy=new Set([
 'readPaper',
 ...supportActions,
 'handsOnHead','phone','readPhone','typePhone','laugh','bellyLaugh','celebrate','facepalm','panic',
 'drink','eat','hug','clap','slowClap','whisper','interrupt','dramaticGasp','serveFood','openDrawer',
 'playGuitar',
 'limp','sneak','sneakLeft','jump','kneel','fall','faint','lie','dance','bow','stretch','salute','work','flex','ride',
 'punch','combo','kick','uppercut','shove','dodge','block','parry','hitReact','knockback','takeCover','aim','shoot','grapple','clash','dash','powerUp'
]);
const supportProps=new Set(['none','glass']);
const supportPropsAnatomy=new Set(['none','glass','phone','plate',...Object.keys(storyProps)]);
const checked=new WeakMap();
const outfitsMesh2=new Set(['blouse',...Object.keys(storyOutfits)]);
export function wantsUnifiedRig(config,spec){return config?.enabled===true&&config?.engine===UNIFIED_RIG_ID&&(!Array.isArray(config.actors)||config.actors.includes(spec.id));}
export function unsupportedUnifiedReason(pose,spec,config=null){
 if(pose.vehicleId&&config?.anatomyVersion!=='v1')return 'vehiculo no validado';
 if(pose.handover&&!pose.interactionManaged&&config?.anatomyVersion!=='v1')return 'transferencia no validada';
 if((pose.silhouetteOnly||spec.silhouetteOnly)&&config?.anatomyVersion!=='v1')return 'silueta no validada';
 const actsOk=config?.anatomyVersion==='v1'?supportActionsAnatomy:supportActions;
 if(!actsOk.has(pose.action||'idle')||pose.upperAction&&!actsOk.has(pose.upperAction))return 'accion no validada';
 const propsOk=config?.anatomyVersion==='v1'?supportPropsAnatomy:supportProps;
 if(!propsOk.has(pose.prop||'none'))return 'objeto no validado';
 if(Object.values(pose.heldHands||{}).some(x=>x&&!propsOk.has(x.type)))return 'objeto no validado';
 if(config?.garmentVersion==='mesh2'){if(!outfitsMesh2.has(spec.outfit||'polo'))return 'vestuario no validado';}
 else if(!['tee','plainTee','polo','jersey'].includes(spec.outfit||'polo'))return 'vestuario no validado';
 return null;
}
// Explicit lanes persist after keyframes. No invalid enum may select the smiling "auto" default.
// When no explicit emotion lane is authored, honor story.js previousFace/faceBlend so facial expressions blend smoothly.
export function resolvePersistentMood(config,id,t,pose){
 const states=(config?.emotions?.[id]||[]).filter(k=>k&&Number.isFinite(k.at)&&legitMood(k.mood)).sort((a,b)=>a.at-b.at);
 let j=-1;for(let i=0;i<states.length;i++)if(states[i].at<=t)j=i;
 const cur=states[j],prior=states[j-1];
 const mood=cur?.mood||validMood(pose.expression);
 const hasFaceBlend=!cur&&pose.previousFace&&Number.isFinite(pose.faceBlend)&&pose.faceBlend<1;
 const from=cur?(prior?.mood||mood):(hasFaceBlend?validMood(pose.previousFace.expression):mood);
 const u=cur?(prior?smooth((t-cur.at)/clamp(cur.blend??.22,.08,.8)):1):(hasFaceBlend?smoother(pose.faceBlend):1);
 const speaker=pose.speaking===true;
 const action=speaker?(pose.upperAction||pose.action||'talk'):'idle';
 const prevSpeaker=hasFaceBlend?pose.previousFace.speaking===true:speaker;
 const prevAction=hasFaceBlend?(prevSpeaker?(pose.previousFace.upperAction||pose.previousFace.action||'talk'):'idle'):action;
 return {mood,track:{from:{mood:from,action:prevAction,speaking:prevSpeaker},to:{mood,action,speaking:speaker},u}};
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
export function sampleUnifiedGait(distance,rootScale,skel,run=false,amount=1,organic=false){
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
  const swingPhase=clamp((u-.5)*2,0,1);
  const lift=grounded?0:(organic?Math.pow(Math.sin(Math.PI*swingPhase),1.4)*(run?32:25):Math.sin(Math.PI*swingPhase)*(run?27:19))*amount;
  const roll=organic?amount*(grounded?(u<.12?-.17*(1-smooth(u/.12)):u>.38?.24*smooth((u-.38)/.12):0):lerp(.24,-.17,smooth(swingPhase))):0;
  return {target:[side*skel.footSpread,lift,z],grounded,phase:u,roll};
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
  const {performance,director}=configState(config);const social=pose.socialBody||null;
  const baseV2=config.baseVersion==='v2';
  const organic=config.surfaceVersion!=='v1';
  const restored=organic&&config.qualityVersion!=='v1';
  const pt=Number.isFinite(pose.performanceTime)?pose.performanceTime:t;
  const action=pose.action||'idle',upper=pose.upperAction||action;
  const d=director?.evaluate(spec.id,pt);
  const motion=resolveActionDirective(action,{...pose,t:pt},s);
  const perf=restored?evaluateUnifiedPerformance(spec,index,pose,pt,s,director,performance):null;
  const expr=resolvePersistentMood(config,spec.id,pt,pose);
  const mount=pose.motorcycleMount&&pose.spriteWorld?pose.motorcycleMount:null;
  const yaw=mount?pose.relYaw:turnYaw(config,spec.id,pt,pose.relYaw||0);
  const walking=pose.worldFeet?!!(pose.walking||pose.running):pose.walking||pose.running||['right','left','runRight','runLeft','limp','sneak','sneakLeft'].includes(action);
  const walkWeight=walking?clamp(Number.isFinite(pose.walkWeight)?pose.walkWeight:1,0,1):0;
  const gait=sampleUnifiedGait(pose.distance||(['limp','sneak','sneakLeft'].includes(action)?pt*.8:0),pose.scale,s,pose.running||action.startsWith('run'),walkWeight,organic);
  const prior=pose.previousPose?.action||pose.prevAction;
  const blend=smooth((pose.elapsed??1)/.45);
  // Actual seat anchor comes from the editor. Drop pelvis smoothly during sit-down / stand-up while soles remain grounded.
  const sit=Number.isFinite(pose.continuitySit)?pose.continuitySit:pose.seatPhase&&Number.isFinite(pose.seatTransition)?pose.seatTransition:action==='standUp'?1-smooth((pose.elapsed??0)/1.2):action==='sit'?(prior==='sit'?1:blend):prior==='sit'?(1-blend):0;
  const leftPhase=baseV2&&pose.worldFeet?pose.worldFeet.left.phase:gait.left.phase,rightPhase=baseV2&&pose.worldFeet?pose.worldFeet.right.phase:gait.right.phase;const stridePhase=leftPhase*Math.PI*2;
  const transfer=organic&&walking?(-Math.sin(stridePhase))*5.5*walkWeight:0;
  const sway=(d?.weight??motion.weightBias??0)*(walking?2.2:5)+transfer;
  const breath=d?.breath??Math.sin(pt*1.9+index*1.2);
  const stepBob=walking?(organic?(-Math.cos(stridePhase*2)*3.4-2.0)*walkWeight:(Math.abs(Math.sin(stridePhase))*3.5-1.0)*walkWeight):0;
  const lock=solveFootLockAndWeight(s,0,{x:sway,y:0,weightBias:d?.weight??0},{
    left:{lock:gait.left.grounded?1:0},right:{lock:gait.right.grounded?1:0}},performance);
  // Ground pose from anatomical root. Seat knees extend forward, both soles stay grounded.
  const footL=[...gait.left.target],footR=[...gait.right.target];
  if(sit>0){footL[1]*=1-sit;footR[1]*=1-sit;footL[2]=lerp(footL[2],67,sit);footR[2]=lerp(footR[2],67,sit);}
  const wf=pose.worldFeet;
  const effectiveYaw=yaw+(pose.cameraYaw??0),cy=Math.cos(effectiveYaw),sy=Math.sin(effectiveYaw);
  function localFoot(f){const dx=(f.x-wf.root.x)/wf.unit,dz=(f.z-wf.root.z)/wf.unit,rot=Math.atan2(Math.sin(f.yaw-effectiveYaw),Math.cos(f.yaw-effectiveYaw));const roll=f.roll||0;if(baseV2){const g=ankleForSole(s,roll);return {v:[dx*cy-dz*sy+Math.sin(rot)*g.pivot,(f.y||0)/wf.unit+g.lift,dx*sy+dz*cy+Math.cos(rot)*g.pivot],yaw:rot,roll,lift:g.lift,pivot:g.pivot};}const lift=f.grounded?(roll>0?Math.sin(roll)*17:Math.sin(-roll)*5):0,pivot=f.grounded&&roll>0?(1-Math.cos(roll))*10:0;return {v:[dx*cy-dz*sy+Math.sin(rot)*pivot,(f.y||0)/wf.unit+lift,dx*sy+dz*cy+Math.cos(rot)*pivot],yaw:rot,roll,lift,pivot};}
  const ground=wf?{left:localFoot(wf.left),right:localFoot(wf.right)}:null;
  if(ground){footL.splice(0,3,...ground.left.v);footR.splice(0,3,...ground.right.v);}
  const drop=s.legSpan*.46*sit;
  const pelvisOffset=[(lock.pelvisPos[0]-160)*.52,(organic&&!walking&&!sit?-.8:-6)-drop+stepBob+breath*.65+(baseV2&&wf?10:0),-11*sit];
  // Seat top is a world-space contact, not a fixed crouch fraction. Preserve
  // the hip center above the cushion while the foot solver plants the soles,
  // and shift COM smoothly forward during sit-down/stand-up weight transfer.
  const activeSeatChair=pose.seatLocked&&pose.chair?pose.chair:(pose.leavingChair&&sit>0?pose.leavingChair:null);
  const seatTransfer=sit>.01&&sit<.99?Math.sin(Math.PI*clamp(sit,0,1)):0;
  if(activeSeatChair&&Number.isFinite(activeSeatChair.seatHeight)&&pose.spriteWorld&&sit>0){
   const unit=2.79/512*(pose.scale||1),seatCenter=activeSeatChair.seatHeight+Math.min(.14,s.thighW*.56*unit),target=clamp((seatCenter-pose.spriteWorld.y)/unit-(s.footY-s.hipY),-s.legSpan*.76,s.legSpan*.18);
   pelvisOffset[0]*=1-sit;pelvisOffset[1]=lerp(pelvisOffset[1],target,sit);pelvisOffset[2]=lerp(pelvisOffset[2],0,sit)+seatTransfer*9;
  }else if(seatTransfer>0){
   pelvisOffset[2]+=seatTransfer*8;
  }
  // Pose gestures from the existing acting director, with legacy action directives as fallback.
  // Skip redundant sine accent when performance-channels is already driving speech prosody.
  const cueAge=pose.cueElapsed??pose.elapsed??0;
  const accent=!perf&&organic&&pose.speaking?smooth(cueAge/.24)*(1-smooth((cueAge-(pose.cueDuration??3)+.25)/.25))*(.5+.5*Math.sin(cueAge*2.6+index*.7)):0;
  const open=clamp((d?.open??(pose.speaking?.40:upper==='point'?.55:upper==='shrug'?.72:upper==='argue'?.76:.08))+(organic&&pose.speaking?accent*.22-.11:0),0,1);
  const gesture=d?.gesture||(['point','shrug','wave'].includes(upper)?upper:pose.speaking?'open':'neutral');
  const shY=s.legSpan+s.torsoLen*.70+pelvisOffset[1],shX=s.shoulderHalf;
  const handPosition=(side,phase)=>{
    const swing=walking?(organic?Math.cos(phase*Math.PI*2-.22)*29:Math.cos(phase*Math.PI*2)*22)*walkWeight:0;
    if(sit>.08)return [side*(shX+8+(organic?open*10:0)),s.legSpan+pelvisOffset[1]+s.torsoLen*.22+(organic?open*29:0),55+(organic?open*9:0)];
    return [side*(shX+10+open*24+(organic&&walking?4:0)),shY-(s.upperArmLen+s.lowerArmLen)*.92+open*(gesture==='point'?84:72)+(organic&&walking?Math.abs(swing)*.26:0),8+open*40-swing];
  };
  if(perf){pelvisOffset[0]+=perf.body.pelvisX*(walking?.45:.8);pelvisOffset[1]+=perf.body.pelvisY*(walking?.35:.8);}
  if(ground&&!baseV2){const wL=wf.left.grounded?1:.04,wR=wf.right.grounded?1:.04,centerX=(footL[0]*wL+footR[0]*wR)/(wL+wR),centerZ=(footL[2]*wL+footR[2]*wR)/(wL+wR);pelvisOffset[0]=clamp(lerp(pelvisOffset[0],centerX,walking?.30:.14),Math.min(footL[0],footR[0])-16,Math.max(footL[0],footR[0])+16);pelvisOffset[2]=lerp(pelvisOffset[2],centerZ,walking?.23:.10);if(sit<.1){let maxY=s.legSpan;for(const [side,ft] of [[-1,footL],[1,footR]]){const dx=ft[0]-pelvisOffset[0]-side*s.hipSpread,dz=ft[2]-pelvisOffset[2];const reach=Math.sqrt(Math.max(0,(s.legSpan*.997)**2-dx*dx-dz*dz))+ft[1];maxY=Math.min(maxY,reach);}pelvisOffset[1]=Math.min(pelvisOffset[1],Math.max(-24,maxY-s.legSpan-1.5));}}
  const perfHands=perf?.hands(sit,pelvisOffset[1],{left:leftPhase,right:rightPhase});
  const handTargets=perfHands?{left:perfHands.left.v,right:perfHands.right.v}:{left:handPosition(-1,leftPhase),right:handPosition(1,rightPhase)};
  const handGestures={left:walking?'neutral':open>.16?'open':'neutral',right:walking?'neutral':open>.16?'open':'neutral'};
  if(perfHands){handGestures.left=perfHands.left.hand;handGestures.right=perfHands.right.hand;}else if(gesture==='point')handGestures.right='point';
  const held=pose.heldHands||{};
  const managedIds=new Set(pose.managedPropIds||[]);
  const useAnatomy=config.anatomyVersion==='v1'||config.anatomy===true;
  const naturalActing=config.naturalActing===true||useAnatomy;
  const propOf=(kind)=>{if(kind==='glass'&&pose.interactionManaged)return null;const hand=held.right?.type===kind?'right':held.left?.type===kind?'left':pose.prop===kind?'right':null;return hand&&(pose.rigContacts||[]).some(q=>q.hand===hand&&q.weight>0)?null:hand;};
  const glassHand=propOf('glass');
  const isReadPaper=useAnatomy&&upper==='readPaper';
  const isPhoneAction=useAnatomy&&(upper==='phone'||upper==='readPhone'||upper==='typePhone');
  const phoneHand=useAnatomy?(propOf('phone')||(isPhoneAction&&!glassHand?'right':null)):null;
  const plateHand=useAnatomy?(propOf('plate')||(upper==='serveFood'&&!glassHand&&!phoneHand?'right':null)):null;
  const slot=glassHand?anatomicalToRigSlot(glassHand):null,side=slot==='left'?-1:1;
  const phoneSlot=phoneHand&&anatomicalToRigSlot(phoneHand)!==slot?anatomicalToRigSlot(phoneHand):null,phoneSide=phoneSlot==='left'?-1:1;
  const plateSlot=plateHand&&anatomicalToRigSlot(plateHand)!==slot&&anatomicalToRigSlot(plateHand)!==phoneSlot?anatomicalToRigSlot(plateHand):null,plateSide=plateSlot==='left'?-1:1;
  const usedSlots=new Set([slot,phoneSlot,plateSlot].filter(Boolean));
  const blockedHand=(h)=>(pose.rigContacts||[]).some(q=>q.hand===h&&q.weight>0);
  // True dual-hand prop resolution: both hands can independently hold functional 3D props!
  const genericEntries=[];
  if(useAnatomy){
   for(const hName of ['right','left']){
    const hObj=held[hName];
    if(!hObj||!hObj.type||managedIds.has(hObj.id)||['none','glass','phone','plate'].includes(hObj.type))continue;
    const hSlot=anatomicalToRigSlot(hName);
    if(usedSlots.has(hSlot)||blockedHand(hName))continue;
    usedSlots.add(hSlot);
    genericEntries.push({id:hObj.type,handName:hName,slot:hSlot,obj:hObj});
   }
   if(!genericEntries.length&&!slot&&!phoneSlot&&!plateSlot){
    const fallbackId=upper==='playGuitar'?'guitar':((upper==='aim'||upper==='shoot')&&(!pose.prop||pose.prop==='none')?'gun':(pose.prop&&!['none','glass','phone','plate'].includes(pose.prop)?pose.prop:null));
    if(fallbackId&&!blockedHand('right')&&!Object.values(held).some(h=>h?.type===fallbackId&&managedIds.has(h.id))){
     const fSlot=anatomicalToRigSlot('right');
     usedSlots.add(fSlot);
     genericEntries.push({id:fallbackId,handName:'right',slot:fSlot,obj:{id:fallbackId,type:fallbackId,color:pose.propColor||null,state:'intact',scale:1}});
    }
   }
  }
  const primaryGen=genericEntries[0]||null,secondaryGen=genericEntries[1]||null;
  const rawGenericProp=primaryGen?.id||null;
  const genericHand=primaryGen?.handName||null;
  const genericSlot=primaryGen?.slot||null;
  const genericArch=rawGenericProp?resolvePropArchetype(rawGenericProp):null;
  const generic2Slot=secondaryGen?.slot||null;
  const blendRetrieve=(handName,slotName,targetPos)=>{
   const hObj=handName?held[handName]:null;
   if(!hObj||!Number.isFinite(hObj.retrievedAt))return targetPos;
   const age=pt-hObj.retrievedAt;
   if(age<0||age>=.38)return targetPos;
   const u=smoother(age/.38);
   const start=handTargets[slotName]||targetPos;
   return [lerp(start[0],targetPos[0],u),lerp(start[1],targetPos[1],u),lerp(start[2],targetPos[2],u)];
  };
  const drinkRaw=useAnatomy&&upper==='drink'?(.5+.5*Math.sin(pt*1.85)):0;
  const drinkSip=drinkRaw*drinkRaw*(3-2*drinkRaw);
  let bagShoulderL=0,bagShoulderR=0,bagLeanX=0;
  const buildGenericDescriptor=(entry)=>{
   if(!entry)return null;
   const arch=resolvePropArchetype(entry.id);
   if(!arch)return null;
   const eSide=entry.slot==='left'?-1:1;
   const hObj=entry.obj||{};
   const isBag=isFlexibleBagProp(entry.id);
   const isBottle=entry.id==='bottle'||entry.id==='waterBottle';
   const isSheet=['paper','document','letter','receipt','sheetMusic','map','photo'].includes(entry.id);
   let basePos=arch.offset(s,eSide,pelvisOffset[1]);
   let tilt=entry.id==='guitar'?Math.sin(pt*5)*.04:0;
   let bagInertia=null;
   if(isSheet){
    const readWeight=isReadPaper?1:0;
    const heavy=s.bellyHalf>s.chestHalf*1.25,small=s.shoulderHalf<49;
    // Center the sheet when reading; otherwise hold to one side with subtle
    // follow-through from breathing and stride, avoiding an independent float.
    const drift=walking?Math.cos((entry.slot==='left'?leftPhase:rightPhase)*Math.PI*2)*3*walkWeight:Math.sin(pt*1.6)*1.3;
    basePos=[eSide*lerp(shX*.52,0,readWeight),s.legSpan+pelvisOffset[1]+s.torsoLen*lerp(.50,(heavy?.62:.55),readWeight)+drift,lerp(49,(heavy?66:50),readWeight)];
    tilt=eSide*(.08+Math.sin(pt*1.3)*.026);
   }else if(isBag){
    const mass=computePropMass(entry.id,hObj);
    const armPhase=entry.slot==='left'?leftPhase:rightPhase;
    bagInertia=evaluateBagInertia({
     t:pt,walking,running:pose.running||action.startsWith('run'),walkWeight,
     stridePhase:armPhase*Math.PI*2,mass,side:eSide,yawVel:pose.turnOverlap?.yawVel||0,restFactor:0
    });
    const armSpan=s.upperArmLen+s.lowerArmLen;
    const extFrac=clamp(.85+clamp((mass-.25)*.035,0,.07),.83,.93);
    const walkSwingZ=walking?-Math.cos(armPhase*Math.PI*2-.18)*22*walkWeight:0;
    const walkLiftY=walking?Math.abs(walkSwingZ)*.16:0;
    const sideOut=Math.max(s.shoulderHalf+12,s.waistHalf+18);
    // Anchor handle crook below relaxed hanging wrist so carrying arm hangs straight and natural (no bent elbow!)
    const handleY=Math.max(92,shY-armSpan*extFrac-18+walkLiftY);
    basePos=[eSide*sideOut,handleY,10+walkSwingZ];
    // Subtle anatomical weight feedback on carrying shoulder and opposite torso counterbalance
    const dropPx=clamp((mass-.25)*2.4,0,5.2);
    if(entry.slot==='left')bagShoulderL-=dropPx;else bagShoulderR-=dropPx;
    bagLeanX+=-eSide*clamp((mass-.35)*.018,0,.04);
   }else if(isBottle&&drinkSip>0.01){
    basePos=[eSide*lerp(shX+14,12,drinkSip),s.legSpan+pelvisOffset[1]+s.torsoLen*.48+drinkSip*34,lerp(48,42,drinkSip)];
    tilt=drinkSip*.26;
   }
   return {
    id:entry.id,
    objectId:hObj.id||entry.id,
    hand:entry.slot,
    localPos:blendRetrieve(entry.handName,entry.slot,basePos),
    tilt,
    reading:isSheet&&isReadPaper,
    ...(isSheet&&isReadPaper?{readingPitch:s.bellyHalf>s.chestHalf*1.25?.5:1,readingAngle:entry.id==='letter'||s.bellyHalf>s.chestHalf*1.25?1.57:s.shoulderHalf<49?.6:.9}:{}),
    color:hObj.color||pose.propColor||null,
    state:hObj.state||'intact',
    scale:(Number.isFinite(hObj.scale)?hObj.scale:1)/(isSheet?(pose.scale||1):1),
    fill:Number.isFinite(hObj.fill)?hObj.fill:(hObj.containedCount>0?clamp(.45+hObj.containedCount*.22,.45,1):undefined),
    containedCount:hObj.containedCount||0,
    ...(bagInertia?{swayX:bagInertia.swayX,swayZ:bagInertia.swayZ,stretch:bagInertia.stretch,mass:bagInertia.mass,restFactor:0}:{}),
    guitarFit:entry.id==='guitar'?pose.guitarFit:null
   };
  };
  const propGeneric=buildGenericDescriptor(primaryGen);
  const propGeneric2=buildGenericDescriptor(secondaryGen);
  // One shared reading sheet, never a duplicate. Reserve a free support hand
  // only for large sheets; both arms keep their normal handedness.
  const readingProp=[propGeneric,propGeneric2].find(p=>p?.reading&&['paper','document','sheetMusic','map'].includes(p.id));
  if(readingProp&&!pose.handover&&!pose.worldInteraction&&s.bellyHalf<=s.chestHalf*1.25){
    const otherSlot=readingProp.hand==='left'?'right':'left';
    if(!usedSlots.has(otherSlot)&&!blockedHand(otherSlot==='left'?'right':'left')){
      readingProp.supportHand=otherSlot;usedSlots.add(otherSlot);
    }
  }
  if(genericSlot&&genericArch){
   handGestures[genericSlot]=genericArch.gripPose;
   if(genericArch.twoHanded){
    const otherSlot=genericSlot==='left'?'right':'left',otherSide=otherSlot==='left'?-1:1;
    const strum=rawGenericProp==='guitar'?Math.sin(pt*10)*7:0;
    handTargets[otherSlot]=[otherSide*(shX+18),s.legSpan+pelvisOffset[1]+s.torsoLen*.40+strum,50];
    handGestures[otherSlot]=rawGenericProp==='guitar'?'guitar':'cylinder';
   }
  }
  if(generic2Slot&&secondaryGen){
   const g2Arch=resolvePropArchetype(secondaryGen.id);
   if(g2Arch)handGestures[generic2Slot]=g2Arch.gripPose;
  }
  const glassObj=glassHand?held[glassHand]:null;
  const glass=slot?{hand:slot,localPos:blendRetrieve(glassHand,slot,[side*lerp(shX+8,12,drinkSip),s.legSpan+pelvisOffset[1]+s.torsoLen*.48+drinkSip*38,lerp(45,42,drinkSip)]),tilt:drinkSip*.22,color:glassObj?.color||pose.propColor||null,state:glassObj?.state||'intact',scale:Number.isFinite(glassObj?.scale)?glassObj.scale:1}:null;
  const phoneReadGoal=[phoneSide*(shX*.44),s.legSpan+pelvisOffset[1]+s.torsoLen*(upper==='typePhone'?.65:.74),62];
  const phoneHoldGoal=[phoneSide*(shX*.52),s.legSpan+pelvisOffset[1]+s.torsoLen*.56,58];
  const priorUpper=pose.previousPose?.upperAction||prior;
  const wasPhoneAction=useAnatomy&&(priorUpper==='phone'||priorUpper==='readPhone'||priorUpper==='typePhone');
  const phoneAimBlend=isPhoneAction?1:(wasPhoneAction&&pose.previousPose&&Number.isFinite(pose.actionBlend)?1-smoother(pose.actionBlend):0);
  const phoneGoal=[lerp(phoneHoldGoal[0],phoneReadGoal[0],phoneAimBlend),lerp(phoneHoldGoal[1],phoneReadGoal[1],phoneAimBlend),lerp(phoneHoldGoal[2],phoneReadGoal[2],phoneAimBlend)];
  const phone=phoneSlot?{hand:phoneSlot,localPos:blendRetrieve(phoneHand,phoneSlot,phoneGoal),tilt:upper==='typePhone'?.18:.08,lookAtScreen:isPhoneAction,screenAim:phoneAimBlend}:null;
  const plate=plateSlot?{hand:plateSlot,localPos:blendRetrieve(plateHand,plateSlot,[plateSide*(shX+16),s.legSpan+pelvisOffset[1]+s.torsoLen*.46,58]),radius:25}:null;
  if(slot)handGestures[slot]='glass';
  if(phoneSlot)handGestures[phoneSlot]='phone';
  if(plateSlot)handGestures[plateSlot]='open';
  // Smoothly return the hand from its prior hold position after a `store` event (prevents 20+ cm 1-frame wrist pop).
  const rs=useAnatomy?pose.recentStore:null;
  if(rs&&Number.isFinite(rs.at)){
   const sAge=pt-rs.at;
   const sSlot=anatomicalToRigSlot(rs.hand||'right');
   const sSide=sSlot==='left'?-1:1;
   const slotFree=sSlot!==slot&&sSlot!==phoneSlot&&sSlot!==plateSlot&&sSlot!==genericSlot&&sSlot!==generic2Slot;
   if(slotFree&&sAge>=0&&sAge<.36&&handTargets[sSlot]){
    const u=smoother(sAge/.36);
    const rsArch=rs.type&&!['glass','phone','plate'].includes(rs.type)?resolvePropArchetype(rs.type):null;
    const prevPos=rs.type==='phone'?[sSide*(shX*.52),s.legSpan+pelvisOffset[1]+s.torsoLen*.56,58]
     :rs.type==='glass'?[sSide*(shX+8),s.legSpan+pelvisOffset[1]+s.torsoLen*.48,45]
     :rs.type==='plate'?[sSide*(shX+16),s.legSpan+pelvisOffset[1]+s.torsoLen*.46,58]
     :rsArch?rsArch.offset(s,sSide,pelvisOffset[1]):[sSide*(shX*.65),s.legSpan+pelvisOffset[1]+s.torsoLen*.42,46];
    handTargets[sSlot]=[lerp(prevPos[0],handTargets[sSlot][0],u),lerp(prevPos[1],handTargets[sSlot][1],u),lerp(prevPos[2],handTargets[sSlot][2],u)];
   }
  }
  const sampled=pose.speaking&&pose.mouth==null&&pose.cueText?sampleTextViseme(pose.cueText,pose.cueElapsed||0,pose.cueDuration||3,expr.mood,index):null;
  const eatChew=!pose.speaking&&upper==='eat'?(.10+.15*Math.abs(Math.sin(pt*6.4))):0;
  const laughBurst=.4+.6*Math.pow(.5+.5*Math.sin(pt*1.65),1.4);
  const laughMouth=!pose.speaking&&(upper==='laugh'||upper==='bellyLaugh')?(.30+.24*Math.abs(Math.sin(pt*7.2))*laughBurst):0;
  const battleShout=!pose.speaking&&(upper==='powerUp'||upper==='uppercut'||upper==='kick'||upper==='clash')?(.52+.18*Math.abs(Math.sin(pt*14))):0;
  const gaspMouth=!pose.speaking&&(upper==="handsOnHead"||upper==='dramaticGasp'||upper==='hitReact'||upper==='knockback')?.52:0;
  const voice=pose.speaking?clamp(Number(pose.mouth??pose.jawOpen??sampled?.open??0),0,1):Math.max(eatChew,laughMouth,battleShout,gaspMouth);
  const panicLook=upper==='panic'?Math.tanh(Math.sin(pt*4.6)*1.8)*.20:upper==='whisper'?.20:0;
  const phoneLookPitch=isPhoneAction?.14:0;
  const browExtraL=upper==='eyebrowRaise'?-.08:0, browExtraR=upper==='eyebrowRaise'?.30:0;
  const attentive=organic&&!pose.speaking&&Number.isFinite(pose.listenerYaw)&&!pose.directedLook;
  const authoredNod=organic&&pose.headAction==='nod'?Math.sin(Math.PI*clamp((pose.headElapsed??pose.elapsed??0)/.7,0,1))*.105:0;
  // Natural acting with hierarchical overlap: eyes saccade first (~0.11s), head follows (~0.28s),
  // chest follows (~0.42s), punctual micro-nods instead of constant sine bobbing, and saccadic off-camera poise.
  const eyeLead=naturalActing&&attentive?smoother((pose.elapsed??1)/.12):0;
  const attention=attentive?smoother((pose.elapsed??1)/.32):0;
  const chestAttention=attentive?smoother((pose.elapsed??1)/.46):0;
  const poiseOff=naturalActing&&!pose.lookCamera&&!attentive&&!pose.directedLook?evalOffCameraPoise(pt,index):{head:0,eyeLead:0};
  const aimed=naturalActing&&Number.isFinite(pose.attentionYaw)&&!pose.lookCamera&&!pose.lookAway;
  const aimedU=aimed&&!pose.attentionSettled?smoother((pose.elapsed??1)/.26):1;
  const aimedEyeU=aimed&&!pose.attentionSettled?smoother((pose.elapsed??1)/.10):1;
  const lookYaw=aimed?clamp(pose.attentionYaw,-.64,.64)*.78*aimedU+(d?.look??0)*.04:attentive?clamp(pose.listenerYaw,-.60,.60)*attention+(d?.look??0)*.10:(d?.look??0)*.19+poiseOff.head;
  const listenNod=naturalActing&&attentive?evalListenMicroNod(pt,index)*attention:0;
  const reaction=attentive?Math.sin(Math.PI*clamp((pose.elapsed??0)-.25,0,1))*.038+listenNod:0;
  // Smooth blend factor for Fase 3 full-body posture switches (prevents 1-frame teleports on shot/action transitions).
  const actionSmooth=pose.previousPose&&Number.isFinite(pose.actionBlend)?smoother(pose.actionBlend):(prior&&prior!==action?smoother((pose.elapsed??1)/.34):1);
  const crouch=action==='crouch'?actionSmooth:0;
  if(crouch>0){pelvisOffset[1]-=s.legSpan*.34*crouch;pelvisOffset[2]-=14*crouch;}
  // Fase 3 full-body kinematics: jump, kneel, lie, fall, faint, dance, bow, sneak, limp, ride/vehicles
  let bodyPitch=0,bodyRoll=0,airborne=false,kneeFlare=.14,vehicleMount=null;
  let seatOverride=Math.max(sit,crouch);
  let groundedOverride=wf?[wf.left.grounded,wf.right.grounded]:null;
  const gFlat=ankleForSole(s,0);
  const blendFoot=(cur,tgt,u)=>{for(let i=0;i<3;i++)cur[i]=lerp(cur[i],tgt[i],u);};
  if(useAnatomy){
   const uA=actionSmooth;
   if(action==='jump'){
    const ju=(pt*.95)%1;
    if(ju>=.22&&ju<.78){
     const arc=Math.sin(Math.PI*((ju-.22)/.56));
     airborne=true;groundedOverride=[false,false];
     pelvisOffset[1]=lerp(pelvisOffset[1],58*arc,uA);
     blendFoot(footL,[footL[0],gFlat.lift+34*arc,16*arc],uA);
     blendFoot(footR,[footR[0],gFlat.lift+28*arc,-14*arc],uA);
    }else{
     const sq=ju<.22?Math.sin(Math.PI*(ju/.22)):Math.sin(Math.PI*((ju-.78)/.22));
     pelvisOffset[1]=lerp(pelvisOffset[1],-24*sq,uA);seatOverride=Math.max(seatOverride,sq*.5*uA);
     footL[1]=lerp(footL[1],gFlat.lift,uA);footR[1]=lerp(footR[1],gFlat.lift,uA);
    }
   }else if(action==='kneel'){
    seatOverride=Math.max(seatOverride,uA);groundedOverride=[true,true];
    pelvisOffset[1]=lerp(pelvisOffset[1],-s.legSpan*.48,uA);pelvisOffset[2]=lerp(pelvisOffset[2],-8,uA);
    const gToe=ankleForSole(s,.24);
    blendFoot(footL,[-s.footSpread,gFlat.lift,48],uA);
    blendFoot(footR,[s.footSpread,gToe.lift,-48+gToe.pivot],uA);
   }else if(action==='lie'){
    bodyPitch=-Math.PI*.48*uA;groundedOverride=uA>.4?[false,false]:groundedOverride;seatOverride=Math.max(seatOverride,uA);
    pelvisOffset[0]=lerp(pelvisOffset[0],0,uA);pelvisOffset[1]=lerp(pelvisOffset[1],-(s.footY-s.hipY-26),uA);pelvisOffset[2]=lerp(pelvisOffset[2],0,uA);
    blendFoot(footL,[-s.footSpread,0,0],uA);blendFoot(footR,[s.footSpread,0,0],uA);
   }else if(action==='fall'){
    const fu=smooth(clamp((pose.elapsed??.65)/.65,0,1));
    bodyPitch=-Math.PI*.44*fu;bodyRoll=.28*fu;groundedOverride=[fu<.2,fu<.2];seatOverride=fu;
    pelvisOffset[1]=lerp(0,-(s.footY-s.hipY-28),fu);pelvisOffset[2]=0;
    footL.splice(0,3,-s.footSpread*1.3,gFlat.lift*(1-fu)+14*fu,22*fu);
    footR.splice(0,3,s.footSpread*1.4,gFlat.lift*(1-fu)+8*fu,-14*fu);
   }else if(action==='faint'){
    const fu=smooth(clamp(((pose.elapsed??1.1)-.30)/.90,0,1));
    bodyPitch=-Math.PI*.46*fu;bodyRoll=-.20*fu;groundedOverride=[fu<.15,fu<.15];seatOverride=fu;
    pelvisOffset[1]=lerp(0,-(s.footY-s.hipY-28),fu);pelvisOffset[2]=0;
    footL.splice(0,3,-s.footSpread*1.15,gFlat.lift*(1-fu),12*fu);
    footR.splice(0,3,s.footSpread*1.2,gFlat.lift*(1-fu),-8*fu);
   }else if(action==='sneak'||action==='sneakLeft'){
    pelvisOffset[1]-=22*uA;seatOverride=Math.max(seatOverride,.4*uA);
   }else if(action==='limp'){
    const lp=Math.max(0,Math.sin(((pt*.85)%1)*Math.PI*2));
    footR[2]*=.52;footR[1]*=.65;pelvisOffset[1]-=lp*9;
   }else if(action==='dance'){
    const dp=pt*5.4,bounce=Math.abs(Math.sin(dp));
    pelvisOffset[1]-=12*(1-bounce)*uA;
    blendFoot(footL,[-s.footSpread*1.18,gFlat.lift+Math.max(0,Math.sin(dp))*8,footL[2]],uA);
    blendFoot(footR,[s.footSpread*1.18,gFlat.lift+Math.max(0,-Math.sin(dp))*8,footR[2]],uA);
   }else if(action==='bow'){
    pelvisOffset[2]-=14*uA;pelvisOffset[1]-=10*uA;
   }else if(action==='kick'){
    const k=Math.sin(Math.PI*clamp(((pt*2.0)%1)/.72,0,1))*uA;
    groundedOverride=[true,k<.1];
    pelvisOffset[0]-=10*k;pelvisOffset[1]-=4*k;
    blendFoot(footL,[-s.footSpread,gFlat.lift,0],uA);
    blendFoot(footR,[s.footSpread+12*k,gFlat.lift+s.legSpan*.64*k,86*k],uA);
   }else if(action==='knockback'){
    const ku=smooth(clamp((pose.elapsed??.45)/.45,0,1));
    airborne=true;groundedOverride=[false,false];seatOverride=ku;
    bodyPitch=-.58*ku;bodyRoll=-.18*ku;
    pelvisOffset[1]=36*ku;pelvisOffset[2]=-22*ku;
    footL.splice(0,3,-s.footSpread*1.2,44*ku,38*ku);
    footR.splice(0,3,s.footSpread*1.3,30*ku,20*ku);
   }else if(action==='takeCover'){
    seatOverride=Math.max(seatOverride,uA);groundedOverride=[true,true];
    pelvisOffset[1]-=s.legSpan*.46*uA;pelvisOffset[2]-=14*uA;
    blendFoot(footL,[-s.footSpread*1.1,gFlat.lift,56],uA);
    blendFoot(footR,[s.footSpread*1.1,gFlat.lift,44],uA);
   }else if(action==='dash'){
    pelvisOffset[1]-=22*uA;seatOverride=Math.max(seatOverride,.4*uA);
    const gToe=ankleForSole(s,.24);
    blendFoot(footL,[-s.footSpread,gFlat.lift,46],uA);
    blendFoot(footR,[s.footSpread,gToe.lift,-48+gToe.pivot],uA);
   }else if(action==='powerUp'||action==='clash'||action==='grapple'||action==='block'){
    pelvisOffset[1]-=16*uA;seatOverride=Math.max(seatOverride,.35*uA);
    blendFoot(footL,[-s.footSpread*1.38,gFlat.lift,14],uA);
    blendFoot(footR,[s.footSpread*1.38,gFlat.lift,-14],uA);
   }else if(action==='punch'||action==='combo'||action==='uppercut'||action==='shove'||action==='dodge'||action==='parry'||action==='aim'||action==='shoot'){
    pelvisOffset[1]-=8*uA;
    blendFoot(footL,[-s.footSpread*1.22,gFlat.lift,22],uA);
    blendFoot(footR,[s.footSpread*1.22,gFlat.lift,-18],uA);
   }else if(action==='ride'||pose.vehicleId){
    const isCar=/car|sedan|suv|truck|van|taxi|auto|concho|bus|guagua/i.test(String(pose.vehicleType||pose.vehicleId||''));
    const isDriver=(pose.seat??0)<=0;
    const isCobrador=(pose.vehicleType==='guagua'||pose.vehicleType==='bus')&&pose.seat===1;
    seatOverride=isCobrador?0:1;groundedOverride=isCobrador?[true,true]:[false,false];
    const steer=Math.sin(pt*2.2)*6;
    if(isCobrador){
     // Cobrador de pie en el escalón de la puerta agarrado del tubo amarillo
     handTargets.right=[shX+18,s.legSpan+s.torsoLen*.84,36];
     handGestures.right='handlebar';
    }else if(isCar){
     kneeFlare=.14;pelvisOffset[1]=-s.legSpan*.44;pelvisOffset[2]=-14;
     footL.splice(0,3,-s.footSpread*.82,18,74);footR.splice(0,3,s.footSpread*.82,18,74);
     if(isDriver){
      handTargets.left=[-(shX+2),s.legSpan+pelvisOffset[1]+s.torsoLen*.54+steer*.6,56-steer*.4];
      handTargets.right=[shX+2,s.legSpan+pelvisOffset[1]+s.torsoLen*.54-steer*.6,56+steer*.4];
      handGestures.left='handlebar';handGestures.right='handlebar';
     }else{
      // Pasajeros sentados en carro concho o guagua con manos descansando en el regazo
      handTargets.left=[-(shX*.78),s.legSpan+pelvisOffset[1]+s.torsoLen*.24,34];
      handTargets.right=[shX*.78,s.legSpan+pelvisOffset[1]+s.torsoLen*.24,34];
     }
     vehicleMount={type:'car',steer:isDriver?steer:0};
    }else{
     // Motorcycle: legs straddling both sides of saddle/tank on footpegs, hands on handlebars!
     kneeFlare=.62;pelvisOffset[1]=-s.legSpan*.34;pelvisOffset[2]=-10;
     footL.splice(0,3,-s.footSpread*1.95,28,16);footR.splice(0,3,s.footSpread*1.95,28,16);
     handTargets.left=[-(shX+16),s.legSpan+pelvisOffset[1]+s.torsoLen*.60+steer*.4,62-steer];
     handTargets.right=[shX+16,s.legSpan+pelvisOffset[1]+s.torsoLen*.60-steer*.4,62+steer];
     if(isDriver){handGestures.left='handlebar';handGestures.right='handlebar';}else{handTargets.left=[-shX,s.legSpan+pelvisOffset[1]+12,35];handTargets.right=[shX,s.legSpan+pelvisOffset[1]+12,35];handGestures.left='neutral';handGestures.right='neutral';}
     vehicleMount={type:'motorcycle',steer:isDriver?steer:0};
    }
   }
  }
  if(social?.drop>0){pelvisOffset[1]-=social.drop;pelvisOffset[2]-=social.drop*.13;seatOverride=Math.max(seatOverride,Math.min(.6,social.drop/s.legSpan));groundedOverride=[true,true];}
  if(pose.chairArrangement?.stoop>0){const w=Math.min(1,pose.chairArrangement.stoop/.15);pelvisOffset[0]*=1-.82*w;pelvisOffset[1]-=pose.chairArrangement.stoop/(2.79/512*(pose.scale||1));pelvisOffset[2]+=5*w;}
  const glassHandSlot=slot;
  const heldPropSlots=new Set([slot,phoneSlot,plateSlot,genericSlot,generic2Slot,readingProp?.supportHand].filter(Boolean));
  const contactTargets={};
  const localToCam=new Quaternion().setFromAxisAngle(new V(0,1,0),yaw),camToLocal=localToCam.clone().invert();
  for(const q of pose.rigContacts||[]){
   const contactSlot=anatomicalToRigSlot(q.hand),hr=contactSlot==='left'?rig.handRigL:rig.handRigR,w=clamp(q.weight,0,1),point=new V(...q.centerRig);let pin,frame,solid=null,kind=q.kind==='glass'?'glass':q.kind==='bagHandle'?'bagHandle':q.kind==='phone'?'phone':q.kind==='chairGrip'?'grip':q.kind==='sheetEdge'?'pinch':'open';
   if(q.kind==='sheetEdge'){
    const orientation=new Quaternion().setFromAxisAngle(new V(0,1,0),(q.yawRad||0)-(pose.cameraYaw||0));
    const prop=civilianSolid(q.sheetType,point,orientation,0,{objectId:q.objectId,scale:(q.objectScale||1)/(pose.scale||1)});
    if(!prop)continue;const gf=gripFrame(hr,prop,useAnatomy);pin=gf.pin;frame=gf.q;if(w>.999&&q.visible)solid=prop;
   }else if(q.kind==='glass'||q.kind==='phone'||q.kind==='bagHandle'){
    const prop=buildPropSolid3D(q.kind,point,localToCam,{id:q.objectId,radius:q.radiusRig,halfHeight:q.halfHeightRig,wrapAngle:1.12});
    const gf=gripFrame(hr,prop,useAnatomy);pin=gf.pin;frame=gf.q;if(w>.999&&q.visible)solid=prop;
   }else{
    const distal=(q.kind==='socialPalm'||q.kind==='chairGrip')?new V(...q.distalRig).normalize():new V(Math.sin(yaw),0,Math.cos(yaw)).normalize(),normal=(q.kind==='socialPalm'||q.kind==='chairGrip')?new V(...q.normalRig).normalize():new V(0,-1,0);normal.addScaledVector(distal,-normal.dot(distal)).normalize();const xAxis=new V().crossVectors(distal,normal).normalize();frame=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(xAxis,distal,normal));pin=point.clone().addScaledVector(distal,-hr.palmLen*.48);
   }
   const target=pin.clone().applyQuaternion(camToLocal).toArray();handTargets[contactSlot]=handTargets[contactSlot].map((v,i)=>lerp(v,target[i],w));handGestures[contactSlot]=kind;
   contactTargets[contactSlot]={...q,pin,point,frame,solid,handPose:q.kind==='socialPalm'?(q.handPose||'open'):kind};
  }
  const flatPlatePose={thumb:[0,1.15,-.15,-.2],index:[0,0,0,0],middle:[0,0,0,0],ring:[0,0,0,0],pinky:[0,0,0,0]};
  const handOpts=(slot)=>{const m=motoGrips[slot];if(m)return {pose:'handlebar',frameQuat:m.frame,frameBlend:1,propSolid:m.solid,positionPriority:true};if(mount)return {pose:'neutral'};const c=contactTargets[slot];if(c){return {pose:c.weight>.999?c.handPose:'neutral',poseTo:c.weight>.999?null:c.handPose,blend:c.weight,frameQuat:c.frame,frameBlend:baseV2?c.weight:undefined,propSolid:c.solid,positionPriority:c.kind==="chairGrip"};}if(slot===plateSlot){const q=new Quaternion().setFromAxisAngle(new V(0,1,0),yaw+Math.PI+.22).multiply(new Quaternion().setFromAxisAngle(new V(1,0,0),-Math.PI/2));return {pose:flatPlatePose,frameQuat:q};}return perfHands&&!heldPropSlots.has(slot)?{pose:perfHands[slot].from,poseTo:perfHands[slot].hand,blend:perfHands[slot].blend,palmHintLocal:perfHands[slot].palmHintLocal||null,wristDofs:perfHands[slot].wristDofs||null,fingerOverrides:perfHands[slot].fingerOverrides||null}:null;};
  const body=perf?.body;
  const restWeight=wf&&!walking&&sit<.1&&!pose.speaking?(perf?.hold?.weightDrift??0):0;
  // Natural listening poise while seated or standing: eyes lead -> head tracks -> gentle upper-chest follow
  // while pelvis stays anchored on the seat, plus punctual micro-nods & subtle asymmetric interest tilt.
  const seatedListen=naturalActing&&sit>.45&&!pose.speaking&&!pose.lookCamera&&!pose.lookAway;
  const listenTargetYaw=Number.isFinite(pose.attentionYaw)?pose.attentionYaw:(Number.isFinite(pose.listenerYaw)?pose.listenerYaw:0);
  const seatedChestFollow=seatedListen&&rawGenericProp!=='guitar'?clamp(listenTargetYaw,-.55,.55)*.20*smoother((pose.elapsed??1)/.44):0;
  const seatedListenNod=seatedListen&&!attentive?evalListenMicroNod(pt,index):0;
  const seatedHeadTilt=seatedListen?clamp(listenTargetYaw,-.45,.45)*.085*smoother((pose.elapsed??1)/.36):0;
  const contrapposto=naturalActing&&!walking&&sit<.1&&!genericArch?.twoHanded?(Math.tanh(Math.sin(pt*.28+index*1.9)*2.4)*.55+(index%2?.32:-.32)):0;
  const naturalChestTwist=rawGenericProp==='guitar'?-.015:naturalActing&&attentive?clamp(pose.listenerYaw,-.45,.45)*.22*chestAttention:seatedChestFollow||(naturalActing&&!walking?contrapposto*.052:0);
  const garmentOpt=config.garmentVersion==='mesh2'?'all':(baseV2&&config.garmentVersion==='mesh1');
  // Natural turn-lead hierarchical overlap: eyes lead -> blink on fast turns -> head leads -> chest follows -> pelvis trails!
  const tov=naturalActing&&!social&&pose.turnOverlap?pose.turnOverlap:null;
  const turnHeadLead=tov?clamp(tov.headLead*.52,-.30,.30):0;
  const turnEyeLead=tov?clamp(tov.headLead*7.2,-3.0,3.0):0;
  const turnChestLead=tov&&rawGenericProp!=='guitar'?clamp(tov.headLead*.18,-.14,.14):0;
  const turnPelvisLag=tov&&rawGenericProp!=='guitar'?clamp(tov.pelvisLag*.24,-.16,.16):0;
  const bigShift=naturalActing&&pose.elapsed!=null&&pose.elapsed<.24&&(pose.dialogueStaged?pose.attentionTurn>.65:(Math.abs(pose.listenerYaw||0)>.42||Math.abs(pose.attentionYaw||0)>.42));
  const velBlink=tov&&Math.abs(tov.yawVel)>1.2?smooth((Math.abs(tov.yawVel)-1.2)/1.4)*.92:0;
  const turnBlink=Math.max(velBlink,bigShift?Math.sin(Math.PI*clamp(pose.elapsed/.18,0,1))*.92:0);
  const organicBlink=naturalActing?evalOrganicBlink(pt,index,turnBlink):Math.max(0,1-Math.abs((pt+index*.47)%3.0-1.86)*16);
  // Fase 4: Generic world interactions & handovers (give, pickup, drop, useDoor, open, close, store, retrieve, switchHand)
  if(useAnatomy&&(pose.handover||pose.worldInteraction)){
   const ho=typeof pose.handover==='object'?pose.handover:null;
   const wiObj=typeof pose.worldInteraction==='object'&&pose.worldInteraction?pose.worldInteraction:null;
   const wi=wiObj?.type||(typeof pose.worldInteraction==='string'?pose.worldInteraction:null)||(pose.handover?'give':null);
   const u=clamp(wiObj?.u??ho?.phase??smooth((pose.elapsed??.45)/.45),0,1);
   const arc=Math.sin(Math.PI*u)*14;
   const hSlot=anatomicalToRigSlot((wiObj?.hand||ho?.hand)==='left'?'left':'right');
   const hSide=hSlot==='left'?-1:1;
   const activePropOnSlot=(propGeneric&&propGeneric.hand===hSlot)?propGeneric:(propGeneric2&&propGeneric2.hand===hSlot)?propGeneric2:(glass&&glass.hand===hSlot)?glass:(phone&&phone.hand===hSlot)?phone:null;
   if(wi==='give'||pose.handover){
    handTargets[hSlot]=[hSide*(shX+20*u),s.legSpan+pelvisOffset[1]+s.torsoLen*.54+arc,lerp(36,72,u)];
    handGestures[hSlot]=genericArch?.gripPose||'open';
    if(activePropOnSlot)activePropOnSlot.localPos=[...handTargets[hSlot]];
   }else if(wi==='pickup'||wi==='drop'){
    const reachDown=wiObj?.weight??(wi==='pickup'?Math.sin(Math.PI*u):u);
    const stoopAmt=wiObj?.low?36:22;
    pelvisOffset[1]-=stoopAmt*reachDown;
    const lowY=wiObj?.low?92:118;
    const targetY=lerp(activePropOnSlot?activePropOnSlot.localPos[1]:(s.legSpan+pelvisOffset[1]+s.torsoLen*.24),lowY,reachDown);
    handTargets[hSlot]=[hSide*(shX+14),targetY,lerp(18,52,reachDown)];
    handGestures[hSlot]=wi==='pickup'?(wiObj?.bagHandle?'bagHandle':'pinch'):'open';
    if(activePropOnSlot)activePropOnSlot.localPos=[...handTargets[hSlot]];
   }else if(wi==='useDoor'||wi==='open'||wi==='close'){
    handTargets[hSlot]=[hSide*(shX+16),s.legSpan+pelvisOffset[1]+s.torsoLen*.46,lerp(38,68,u)];
    handGestures[hSlot]='knob';
   }else if(wi==='store'||wi==='retrieve'){
    handTargets[hSlot]=[hSide*(shX*.75),s.legSpan+pelvisOffset[1]-4,22];
    handGestures[hSlot]='pinch';
   }else if(wi==='switchHand'){
    const sw=wiObj?.weight??Math.sin(Math.PI*u);
    handTargets.left=[lerp(-(shX+10),-10,sw),s.legSpan+pelvisOffset[1]+s.torsoLen*.36+sw*14,lerp(24,52,sw)];
    handTargets.right=[lerp(shX+10,10,sw),s.legSpan+pelvisOffset[1]+s.torsoLen*.36+sw*14,lerp(24,52,sw)];
    if(activePropOnSlot)activePropOnSlot.localPos=[lerp(activePropOnSlot.localPos[0],0,sw),lerp(activePropOnSlot.localPos[1],s.legSpan+pelvisOffset[1]+s.torsoLen*.36+sw*14,sw),lerp(activePropOnSlot.localPos[2],52,sw)];
   }
  }
  // Mounted actors follow the model's saddle, footrests and grip cylinders.
  const motoGrips={};
  if(mount){
   const root=pose.spriteWorld,unit=2.79/512*(pose.scale||1),si=Math.sin(mount.yaw),co=Math.cos(mount.yaw),q=new Quaternion().setFromAxisAngle(new V(0,1,0),yaw);
   const local=p=>{const x=(p[0]-root.x)/unit,z=(p[2]-root.z)/unit;return [x*co-z*si,(p[1]-root.y)/unit,x*si+z*co];};
   const seat=local(mount.seat);seatOverride=1;groundedOverride=[false,false];kneeFlare=.73;
   pelvisOffset.splice(0,3,seat[0],seat[1]+Math.min(.115/unit,s.thighW*.52)-(s.footY-s.hipY),seat[2]);
   for(const [j,slot] of ['left','right'].entries()){
    const f=local(mount.feet[j]);f[1]+=gFlat.lift;f[2]+=gFlat.pivot;const ft=j===0?footL:footR;ft.splice(0,3,...f);
    if(mount.driver){const center=new V(...local(mount.grips[j])).applyQuaternion(q),hr=j===0?rig.handRigL:rig.handRigR;
     const frame=q.clone().multiply(new Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2));
     const solid=buildPropSolid3D('handlebar',center,frame,{radius:mount.radius/unit,halfHeight:.09/unit});const gf=gripFrame(hr,solid,useAnatomy);
     handTargets[slot]=gf.pin.clone().applyQuaternion(q.clone().invert()).toArray();handGestures[slot]='handlebar';motoGrips[slot]={pin:gf.pin,frame:gf.q,solid};
    }else{handTargets[slot]=[(j===0?-1:1)*s.hipSpread*1.55,seat[1]+30,28];handGestures[slot]='neutral';}
   }
  }
  const animeCfg=resolveAnimeV1Config(config);
  const elasticCheck=validateElasticityConfig(config);
  if(elasticCheck.enabled&&!elasticCheck.ok)throw new Error(elasticCheck.errors.join(' '));
  const elasticBlocked=walking||airborne||seatOverride>.05||!!vehicleMount||!!social||!!glass||!!phone||!!plate||!!propGeneric||!!propGeneric2||Object.keys(contactTargets).length>0;
  const animeState=animeCfg?evaluateAnimeV1(spec,pose,pt,s,animeCfg,elasticBlocked):null;
  const elasticCanRun=useAnatomy&&baseV2&&config.visualVersion==='cartoon9'&&config.garmentVersion==='mesh2'&&canUseCartoonElasticity(action,upper,pose,elasticBlocked);
  const authoredElasticD=elasticCanRun?sampleCartoonElasticity(config.cartoonElasticity,spec.id,pt,spec):0;
  const [eMin,eMax]=elasticBoundsForSpec(spec);
  const elasticD=clamp(authoredElasticD+(elasticCanRun&&animeState?animeState.elasticityD:0),eMin,eMax);
  const elasticBlockedReason=elasticCanRun?null:(elasticBlocked?'contact_or_posture_guard':(!useAnatomy||!baseV2||config.visualVersion!=='cartoon9'||config.garmentVersion!=='mesh2'?'incompatible_rig_flags':'action_not_eligible'));
  let headContactWeight=useAnatomy&&upper==='handsOnHead'?smooth((pose.actionElapsed??pose.elapsed??1)/.4):0;
  let faceWeight=useAnatomy&&upper==='facepalm'?actionSmooth:0, blendHeadContacts=false;
  // A semantic hand-to-skull pin is part of the pose, not a disposable cue effect.
  // Release the old pin over the same continuous transition as the arms.
  const oldContactPose=pose.motionTransition?.old??pose.previousPose;
  const oldUpper=oldContactPose?.upperAction||oldContactPose?.action;
  if(pose.dialogueStaged&&useAnatomy&&oldContactPose&&oldUpper!==upper){
   const u=smoother((pose.elapsed??1)/(pose.motionTransition?.length??.30));
   if(oldUpper==='handsOnHead'){headContactWeight=Math.max(headContactWeight,(1-u)*smooth((oldContactPose.actionElapsed??oldContactPose.elapsed??1)/.4));blendHeadContacts=true;}
   if(oldUpper==='facepalm'){faceWeight=Math.max(faceWeight,1-u);blendHeadContacts=true;}
   if(blendHeadContacts&&upper==='handsOnHead')headContactWeight=Math.max(headContactWeight,u);
   if(blendHeadContacts&&upper==='facepalm')faceWeight=u;
  }
  const deformedRig=deformCartoonRig(rig,elasticD,spec),solvePose={
   baseV2:baseV2&&(!!wf||!!mount),wardrobeV4:config.wardrobeVersion==='v4',garmentMesh:garmentOpt,anatomy:useAnatomy?{limits:config.anatomyLimits,dt:pose.anatomyPrevious?pose.anatomyDt??1/24:1/24,previous:pose.anatomyPrevious??null,temporalFreeArms:!!pose.anatomyPrevious}:null,groundedFeet:groundedOverride,walkingBase:walking,seatWeight:seatOverride,bodyYaw:yaw,bodyPitch,bodyRoll,airborne,kneeFlare,vehicleMount:pose.showVehicleMount?vehicleMount:null,pelvisOffset,softElbow:true,pelvisTilt:(body?.pelvisTilt??0)+(naturalActing&&!walking?contrapposto*.035:0),lumbarPitch:(body?.lumbar??0)+crouch*.22+(action==='bow'?.32:0)+seatTransfer*.11+(animeState?.lumbarPitch||0),shoulderLiftL:(body?.shoulderL??0)-restWeight*2.4-(naturalActing?contrapposto*1.6:0)+bagShoulderL,shoulderLiftR:(body?.shoulderR??0)+restWeight*2.4+(naturalActing?contrapposto*1.6:0)+bagShoulderR,clavicleThrustL:animeState?.clavicleThrustL||null,clavicleThrustR:animeState?.clavicleThrustR||null,torsoSquash:body?.squash??1,secondary:perf?.secondary??null,pelvisTwist:(organic&&walking?Math.cos(stridePhase)*.095*walkWeight:(naturalActing?-contrapposto*.04:0))+turnPelvisLag+(animeState?.pelvisTwist||0),chestLeanX:(d?.weight??0)*.028+(organic?transfer*.006:0)+(body?.lateral??0)+bagLeanX,
   chestLeanZ:(social?.lean||0)+(walking?(organic?.065:.035):sit?.02:0)+seatTransfer*.18+(body?.chest??0)+crouch*.16+(mount?(mount.driver ? .48 : .10):action==='bow'?.36:action==='dash'?.42:action==='ride'&&vehicleMount?.type==='motorcycle'?.24:0)+(animeState?.chestLeanZ||0),chestTwist:(walking?(organic?-Math.cos(stridePhase-.18)*.115*walkWeight:Math.sin(stridePhase)*.045):0)+naturalChestTwist+turnChestLead+(action==='punch'||action==='combo'?.24:action==='parry'?-.22:action==='aim'||action==='shoot'?-.16:0)+(animeState?.chestTwist||0),
   leftFootRoll:ground?.left.roll??(organic?gait.left.roll:0),rightFootRoll:ground?.right.roll??(organic?gait.right.roll:0),leftToeYaw:ground?.left.yaw??0,rightToeYaw:ground?.right.yaw??0,
   headYaw:social?social.yawOffset||0:lookYaw+turnHeadLead+panicLook,headPitch:social?social.pitch||0:(d?.down??0)*.20+clamp(pose.pitch||0,-.3,.5)*.2+reaction+seatedListenNod+authoredNod+phoneLookPitch+(aimed&&Number.isFinite(pose.attentionPitch)?pose.attentionPitch*.36:organic?clamp(pose.gazeY||0,-3.5,3.5)*.025:0)+(body?.headPitch??0),
   headRoll:social?social.roll||0:(d?.weight??0)*.045+(d?.lag??0)*.04+(body?.headRoll??0)+(naturalActing&&attentive?clamp(pose.listenerYaw,-.4,.4)*.08*attention:0)+seatedHeadTilt,browRaiseL:(body?.browL??0)+browExtraL,browRaiseR:(body?.browR??0)+browExtraR,blink:social?.blink??(Number.isFinite(pose.blink)?clamp(pose.blink,0,1):null)??d?.blink??organicBlink,
   expression:expr.mood,speaking:social?.kiss?false:pose.speaking===true||voice>.08,jawOpen:social?.kiss?0:voice,viseme:pose.speaking?(pose.viseme||sampled?.viseme||'A'):((upper==='dramaticGasp'||upper==='handsOnHead')?'O':upper==='laugh'||upper==='bellyLaugh'?'A':upper==='eat'?'E':'closed'),
   gazeX:aimed?clamp((pose.attentionYaw*aimedEyeU-lookYaw)*5.1+turnEyeLead+(d?.look??0)*.7,-4.5,4.5):(d?.look??0)*4.4+(organic?clamp((pose.gazeX||0)+(naturalActing&&attentive?pose.listenerYaw*4.5*eyeLead:lookYaw*2.6+poiseOff.eyeLead)+turnEyeLead+panicLook*8,-4.5,4.5):0),gazeY:(d?.down??0)*3.3+(isPhoneAction?2.4:0)+(organic?clamp(pose.gazeY||0,-3.5,3.5):0),
   headContactWeight,blendHeadContacts,facepalmContact:faceWeight>0?{slot:(perf?.profile?.dominantSide??1)<0?'left':'right',weight:faceWeight}:null, headReach:pose.headReach||null, leftFootTarget:footL,rightFootTarget:footR,leftHandTarget:handTargets.left,rightHandTarget:handTargets.right,
   leftGesture:handGestures.left,rightGesture:handGestures.right,leftHandOpts:handOpts('left'),rightHandOpts:handOpts('right'),propGlass:glass,propPhone:phone,propPlate:plate,propGeneric,propGeneric2
  },solveCam={originX:Math.abs(bodyPitch)>.35?160+Math.sin(yaw)*68:160,originY:baseV2&&(wf||mount)?512:s.footY+2,scale:Math.abs(bodyPitch)>.35?.74:1,perspective:.00015,mountProjection:pose.mountProjection};
  let solved=solveBodyRig3D(deformedRig,solvePose,solveCam);
  if(mount?.driver){
   const error=r=>Math.max(...Object.entries(motoGrips).map(([k,m])=>r.arms[k].hand.distanceTo(m.pin)));
   let best=error(solved);
   if(best>2){for(const [lean,lumbar] of [[.65,.10],[.78,.16],[.93,.22],[1.05,.28]]){const trial={...solvePose,chestLeanZ:lean,lumbarPitch:lumbar},candidate=solveBodyRig3D(deformedRig,trial,solveCam),e=error(candidate);if(e<best){solved=candidate;best=e;}if(best<2)break;}}
  }
  const railContacts=Object.entries(contactTargets).filter(([,q])=>q.kind==='chairGrip'&&q.weight>.97);
  if(railContacts.length){
   const score=r=>railContacts.reduce((v,[slot,q])=>v+r.hands[slot].palmCenterWorld.distanceToSquared(q.point),0);
   for(let pass=0;pass<3;pass++){
    const trial={...solvePose};
    for(const [slot,q] of railContacts){
     const key=slot==='left'?'leftHandTarget':'rightHandTarget',old=solvePose[key],delta=q.point.clone().sub(solved.hands[slot].palmCenterWorld).applyQuaternion(camToLocal);
     if(delta.length()>18)delta.setLength(18);
     trial[key]=[old[0]+delta.x,old[1]+delta.y,old[2]+delta.z];
    }
    const candidate=solveBodyRig3D(deformedRig,trial,solveCam);if(score(candidate)>=score(solved)-.01)break;
    solved=candidate;solvePose.leftHandTarget=trial.leftHandTarget;solvePose.rightHandTarget=trial.rightHandTarget;
   }
  }
  if(railContacts.length)solved.telemetry.chairGrip=Object.fromEntries(railContacts.map(([slot,q])=>{const a=solved.arms[slot],h=solved.hands[slot];return [slot,{goal:a.goal.toArray(),wrist:a.hand.toArray(),palm:h.palmCenterWorld.toArray(),point:q.point.toArray(),reachError:a.error3D,gap:a.torsoGap3D,normalDot:h.palmNormalWorld.dot(new V(...q.normalRig)),angles:a.joint?.angles,shoulder:a.shoulder.toArray(),elbow:a.elbow.toArray()}];}));
  solved.telemetry.cartoonElasticity=elasticD;
  if(mount){solved.telemetry.motorcycleMount={driver:mount.driver,pelvis:solved.bones3D.pelvis.toArray(),feet:Object.fromEntries(['left','right'].map(k=>[k,solved.legs[k].ankle.distanceTo(solved.legs[k].goal)])),grips:Object.fromEntries(Object.entries(motoGrips).map(([k,m])=>[k,solved.arms[k].hand.distanceTo(m.pin)]))};}
  solved.telemetry.elasticityStatus={active:Math.abs(elasticD)>1e-6,d:elasticD,volume:Math.abs(elasticD)>1e-6?+((1+elasticD)*(1/Math.sqrt(1+elasticD))**2).toFixed(6):1,bounds:[eMin,eMax],blockedReason:elasticBlockedReason,actorId:spec.id};
  solved.telemetry.animeV1=animeState;
  solved.evalHead.params.track=expr.track;
  solved.sceneLighting=pose.sceneLighting?(config.cartoonFinish==="sitcom"?{...pose.sceneLighting,cartoonFinish:"sitcom"}:pose.sceneLighting):null;solved.evalHead.cartoon9Finish=config.cartoonFinish;solved.evalHead.sceneLighting=solved.sceneLighting;for(const h of Object.values(solved.hands))h.sceneLighting=solved.sceneLighting;
  if(perf)solved.evalHead.params.hairSway=clamp(perf.body.hairSway+perf.secondary.hair.x*.25,-4,4);
  if(!pose.solveOnly)renderBodyRig3D(c,solved,{}, {headMode:'calibrated',handMode:'rig3d',organicSurface:organic,performanceSurface:restored,joinedSurface:baseV2&&config.skinVersion==='v3',visualVersion:config.visualVersion,visualQuality:config.visualQuality,visualBackend:config.visualBackend,animeVisualProfile:animeCfg?.visualProfile||null,silhouetteOnly:!!(pose.silhouetteOnly||spec.silhouetteOnly)});
  const holder=slot?solved.hands[slot]:null;
  let jointWorld=null;if(config.motionVersion&&pose.spriteWorld){const root=pose.spriteWorld,unit=2.79/512*(pose.scale||1),a=pose.cameraYaw??0,co=Math.cos(a),si=Math.sin(a),P=v=>[root.x+(v.x*co+v.z*si)*unit,root.y+v.y*unit,root.z+(-v.x*si+v.z*co)*unit];jointWorld={pelvis:P(solved.bones3D.pelvis),collar:P(solved.bones3D.collar),head:P(solved.bones3D.headCenter)};for(const k of ['left','right']){const arm=solved.arms[k],leg=solved.legs[k];for(const [name,v] of Object.entries({shoulder:arm.shoulder,elbow:arm.elbow,hand:arm.hand,hip:leg.hip,knee:leg.knee,ankle:leg.ankle}))jointWorld[k+name]=P(v);}}
  const socialRig=(social||pose.socialProbe)&&pose.spriteWorld?(()=>{const root=pose.spriteWorld,unit=2.79/512*(pose.scale||1),a=pose.cameraYaw??0,co=Math.cos(a),si=Math.sin(a),P=v=>[root.x+(v.x*co+v.z*si)*unit,root.y+v.y*unit,root.z+(-v.x*si+v.z*co)*unit],N=v=>[v.x*co+v.z*si,v.y,-v.x*si+v.z*co],land={};for(const key of ["mouth","cheekL","cheekR","nose"]){const ev=solved.evalHead,pt=wantsAnimeVisualHead(spec,{animeVisualProfile:animeCfg?.visualProfile||null})?animeContactPoint(ev,key):(config.visualVersion==="cartoon9"&&supportsCartoon9Head(spec)?cartoon9ContactPoint(ev,key):null);land[key]=P(pt||ev.landmarks[key==="mouth"?"mouthCenter":key==="nose"?"noseTip":key].world);}const hands={};for(const [k,h] of Object.entries(solved.hands))hands[h.handRig.hand]={palm:P(h.palmCenterWorld),normal:N(h.palmNormalWorld),thickness:h.handRig.palmThick*unit,shoulder:P(solved.arms[k].shoulder),elbow:P(solved.arms[k].elbow)};return {land,hands,head:P(solved.bones3D.headCenter),pelvis:P(solved.bones3D.pelvis),unit};})():null;
  const contacts=Object.entries(contactTargets).map(([slot,q])=>{const h=solved.hands[slot],arm=solved.arms[slot];const error=q.kind==='glass'?arm.hand.distanceTo(q.pin):h.palmCenterWorld.distanceTo(q.point);return {objectId:q.objectId,kind:q.kind,weight:q.weight,hand:h.handRig.hand,errorRig:error,errorWorld:error*q.unit,penetration:h.telemetry.maxPropPenetration,owner:q.owner};});
  const actualWorld=wf?Object.fromEntries(['left','right'].map(k=>{const a=solved.legs[k].ankle,cam=pose.cameraYaw??0,co=Math.cos(cam),si=Math.sin(cam),g=ground[k],f=wf[k];const wx=wf.root.x+(a.x*co+a.z*si)*wf.unit-Math.sin(f.yaw)*g.pivot*wf.unit,wz=wf.root.z+(-a.x*si+a.z*co)*wf.unit-Math.cos(f.yaw)*g.pivot*wf.unit;return [k,{x:wx,z:wz,y:a.y*wf.unit-g.lift*wf.unit,targetX:f.x,targetZ:f.z,grounded:f.grounded,contactId:f.contactId,error:Math.hypot(wx-f.x,wz-f.z)}];})):pose.spriteWorld?Object.fromEntries(['left','right'].map(k=>{const a=solved.legs[k].ankle,cam=pose.cameraYaw??0,co=Math.cos(cam),si=Math.sin(cam),unit=2.79/512*(pose.scale||1),g=gait[k],cycle=(pose.running?.45:.29)*(pose.scale||1)*2,phase=k==='left'?0:.5;return [k,{x:pose.spriteWorld.x+(a.x*co+a.z*si)*unit,z:pose.spriteWorld.z+(-a.x*si+a.z*co)*unit,y:a.y*unit,grounded:g.grounded,contactId:(walking?'walk:'+k+':'+Math.floor((pose.distance||0)/cycle+phase):'idle:'+k),error:null}];})):null;
  return {enabled:true,used:true,id:spec.id,time:pt,action,yaw,sit,mountDepth:mount?solved._lowerDepth:null,temporalArmState:pose.dialogueStaged&&useAnatomy?{arms:Object.fromEntries(Object.entries(solved.arms).map(([k,a])=>[k,{joint:{angles:a.joint?.angles?.slice(),clavicle:a.joint?.clavicle?.clone(),gap:a.torsoGap3D,error:a.error3D}}])),hands:Object.fromEntries(Object.entries(solved.hands).map(([k,h])=>[k,{telemetry:{joint:{angles:h.telemetry?.joint?.angles?.slice()}}}]))}:null,walking:!!walking,mood:expr.mood,previousMood:expr.track.from.mood,speaking:pose.speaking===true,organicSurface:organic,performanceRestored:restored,continuity:!!wf,worldFeet:actualWorld,root:pose.spriteWorld??null,restWeight,shoulderRest:restWeight*2.4,performanceBody:body??null,motionC1:perf?.motionC1===true,jointWorld,gesture:perf?.gesture??gesture,gestureBlend:perf?.blend??1,listenerIdle:perf?.listenerIdle??null,handTargets,listenerYaw:attentive?pose.listenerYaw:null,headYaw:lookYaw,attentionYaw:aimed?pose.attentionYaw:null,transfer,
    hands:{leftRig:solved.hands.left.handRig.hand,rightRig:solved.hands.right.handRig.hand},holder:holder?.handRig.hand??null,heldProps:{glass:!!slot,phone:!!phoneSlot,plate:!!plateSlot,generic:rawGenericProp,generic2:secondaryGen?.id||null},contacts,
    fingerGaps:holder?Object.values(holder.telemetry.tips).filter(k=>k.active).map(k=>Math.abs(k.signedGap)):[],
    feet:{left:{...gait.left,rigY:solved.legs.left.ankle.y,goalY:solved.legs.left.goal.y,groundError:solved.legs.left.groundError3D},right:{...gait.right,rigY:solved.legs.right.ankle.y,goalY:solved.legs.right.goal.y,groundError:solved.legs.right.groundError3D}},
    pelvis:solved.bones3D.pelvis.toArray(),socialRig,telemetry:solved.telemetry};
 };
}
