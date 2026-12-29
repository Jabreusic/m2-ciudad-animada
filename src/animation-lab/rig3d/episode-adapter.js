// Only loaded by the chapter comparison server, never by production.
import {buildHeadProxy3D} from './head-proxy.js';
import {renderCalibratedV3Head} from './head-v3-morphed.js';
import {createCamera2D} from './camera.js';
import {buildPropSolid3D,createHandRig3D,solveHandRig3D,renderHandRig3D} from './hand-rig.js';
import {Quaternion,Vector3 as V} from '../../../vendor/three.module.js';

const actors=new WeakMap();
function rig(spec,index){
  if(!actors.has(spec))actors.set(spec,{
    head:buildHeadProxy3D(spec,index),
    left:createHandRig3D(spec,index,'left'),right:createHandRig3D(spec,index,'right')
  });
  return actors.get(spec);
}
export function head(c,spec,index,pose,yaw,pitch,track,blink,sway){
  const mood=track.u<.5?track.from.mood:track.to.mood;
  const params={yaw,pitch,expression:mood,blink:blink(mood),speaking:pose.speaking,
    gazeX:pose.idleLookX??0,gazeY:pose.idleLookY??0,hairSway:sway,
    jawOpen:pose.mouth??0,viseme:pose.viseme,track};
  renderCalibratedV3Head(c,{proxy:rig(spec,index).head,params,centerProj:{x:0,y:0,k:1},scale:1});
}
export function handB(c,spec,index,hand,elbow,side,skin,opts,before=false){
  if(opts.prop==='phone'){
    if(!before)return;
    // Same 26 x 38 rectangle, pivot and rotation as the production artwork.
    const q=new Quaternion().setFromAxisAngle(new V(0,0,1),.25);
    const center=new V(1,9,0).applyQuaternion(q);
    const solid=buildPropSolid3D('phone',center,q,{halfW:13,halfH:19});
    const h=rig(spec,index)[elbow[0]<hand[0]?'right':'left'];
    const cam=createCamera2D({originX:hand[0],originY:hand[1],scale:1,perspective:0});
    const grip=solveHandRig3D(h,{pose:'phone',propSolid:solid},cam);
    const tips=Object.values(grip.telemetry.tips).filter(d=>d.active);
    window.contactReport?.push({actor:spec.id,action:'hold',
      gap:Math.max(...tips.map(d=>Math.abs(d.signedGap))),penetration:grip.telemetry.maxPropPenetration});
    renderHandRig3D(c,grip,{}, {skin,layer:'all'});
    return;
  }
  if(before!==(opts.prop==='plate'))return;
  const r=rig(spec,index)[side<0?'right':'left'];
  if(opts.tapPhone){
    const [x,y]=opts.tapPhone;
    const dst=new V(x-4-hand[0],hand[1]-y+8,0);
    const pointing={pose:'point',wristPos:new V(),frameQuat:new Quaternion()};
    const cam=createCamera2D({originX:hand[0],originY:hand[1],scale:.86,perspective:0});
    const v=solveHandRig3D(r,pointing,cam).fingers.index.jointsWorld[3];
    dst.multiplyScalar(1/.86);
    dst.z=-Math.sqrt(Math.max(0,v.lengthSq()-dst.lengthSq()));
    pointing.frameQuat.setFromUnitVectors(v.normalize(),dst.normalize());
    const touch=solveHandRig3D(r,pointing,cam);
    const tip=touch.fingers.index.jointsProj[3];
    window.contactReport?.push({actor:spec.id,action:opts.transition<.98?'approach':'tap',blend:opts.transition,gap:Math.hypot(tip.x-x+4,tip.y-y+8)});
    renderHandRig3D(c,touch,{}, {skin});
    return;
  }
  const cam=createCamera2D({originX:hand[0],originY:hand[1],scale:.9,perspective:0});
  const s=solveHandRig3D(r,{wristPos:new V(),elbowPos:new V(elbow[0]-hand[0],hand[1]-elbow[1],0),
    palmHint:new V(0,0,1),pose:opts.prop==='plate'?'fist':opts.gesture||'neutral'},cam);
  renderHandRig3D(c,s,{}, {skin});
}
