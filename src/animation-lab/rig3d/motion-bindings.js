import {Quaternion,Vector3 as V} from '../../../vendor/three.module.js';
import {buildHeadProxy3D} from './head-proxy.js';
import {renderCalibratedV3Head} from './head-v3-morphed.js';
import {renderCartoon9Head,supportsCartoon9Head} from './cartoon9-head.js';
import {renderAnimeHead} from './anime-head.js';
import {createHandRig3D,buildPropSolid3D,solveHandRig3D,renderHandRig3D} from './hand-rig.js';
import {createCamera2D} from './camera.js';
import {reach} from '../spatial.js';

const heads=new WeakMap();
export function calibratedHead(c,spec,index,rig,soft,state){
  if(!heads.has(spec))heads.set(spec,buildHeadProxy3D(spec,index));
  const h=rig.bones.head;
  const params={...state,yaw:state.headYawOverride??h.yaw,roll:h.rot,pitch:h.nod??0,
    hairSway:soft?.hair?.x||0,jawOpen:state.audioLevel??0};
  const ev={proxy:heads.get(spec),params,centerProj:{x:h.pos[0],y:h.pos[1],k:1},scale:rig.skel.headScale,
    cartoon9Backend:state.gpu?'gpu':'cpu',cartoon9Quality:'full'};
  if(state.animeHead){renderAnimeHead(c,ev);return;}
  if(state.cartoon9Head&&supportsCartoon9Head(spec)){renderCartoon9Head(c,ev);return;}
  renderCalibratedV3Head(c,ev);
}
const barPoses=new WeakMap();
export function mountHand(spec,limb,wheel){
  const side=limb.s<0?'right':'left';
  if(!barPoses.has(spec))barPoses.set(spec,{});
  const cache=barPoses.get(spec),key=side+!!wheel;
  if(!cache[key]){
    const solid=buildPropSolid3D(wheel?'wheel':'handlebar',new V(),undefined,{side:limb.s});
    cache[key]=solveHandRig3D(createHandRig3D(spec,0,side),{pose:'handlebar',propSolid:solid},createCamera2D());
  }
  const solved=cache[key],scale=(wheel?.022:.034)/7.8;
  const rot=new Quaternion().setFromAxisAngle(new V(1,0,0),1.12);
  let origin=limb.goal;
  if(wheel){
    origin=new V(.16*limb.s,0,0).applyQuaternion(wheel.quaternion).add(wheel.position);
    rot.premultiply(new Quaternion().setFromAxisAngle(new V(0,0,1),Math.PI/2)).premultiply(wheel.quaternion);
  }
  const world=p=>p.clone().multiplyScalar(scale).applyQuaternion(rot).add(origin);
  const target=world(solved.wristPos);
  const chain=reach(limb.base,target,new V(.65*limb.s,-1,-.2),...limb.bones.map(b=>b.position.distanceTo(b.end)));
  const delta=chain.end.clone().sub(target);
  const map=p=>world(p).add(delta);
  return {...limb,...chain,palm:map(solved.palmCenterWorld),rot,scale,
    fingers:Object.values(solved.fingers).map(f=>({path:f.jointsWorld.map(map),r:f.radii.map(x=>x*scale)})),
    penetration:solved.telemetry.maxPropPenetration*scale+chain.error,
    maxGap:Math.max(...Object.values(solved.telemetry.tips).map(t=>Math.abs(t.signedGap)))*scale+chain.error};
}
export function guitarHands(spec,index,rig,t,report){
  const [px,py]=rig.bones.pelvis.pos,angle=.16-rig.bones.collar.rot*.55;
  const q=new Quaternion().setFromAxisAngle(new V(0,0,1),angle);
  const center=new V(124,0,0).applyQuaternion(q).add(new V(px-32,16-py,0));
  const cam=createCamera2D({originX:0,originY:0,perspective:0});
  const strings={index:3,middle:6,ring:0};
  const solid=buildPropSolid3D('fretboard',center,q,{strings,slide:-6+14*Math.sin(t*2.4)});
  const fret=solveHandRig3D(createHandRig3D(spec,index,'left'),{pose:'guitar',propSolid:solid},cam);
  const a=rig.arms.right;
  const drift=Math.hypot(fret.wristProj.x-a.hand[0],fret.wristProj.y-a.hand[1]);
  report.fretAdjustment=drift;
  const sh=new V(...a.shoulder,0),pin=new V(fret.wristProj.x,fret.wristProj.y,0);
  const chain=reach(sh,pin,new V(1,1,.6),rig.skel.upperArmLen,rig.skel.lowerArmLen);
  a.elbow=chain.joint.toArray().slice(0,2);a.hand=chain.end.toArray().slice(0,2);
  report.fretError=chain.error;
  report.fretGaps=Object.values(fret.telemetry.tips).filter(v=>v.active).map(v=>v.signedGap);
  const inv=q.clone().invert();
  const local=p=>p.clone().sub(center).applyQuaternion(inv);
  report.fretPenetration=fret.telemetry.maxPropPenetration;
  report.strings=Object.entries(strings).map(([name,y])=>{
    const f=fret.fingers[name],p=local(f.jointsWorld[3]);
    return Math.hypot(p.y-y,p.z-4)-f.radii[3];
  });
  // The original sound hole is at x=19. Sweep the index pad over all five lines.
  const phase=13.5*t,pickArm=rig.arms.left;
  const hand=createHandRig3D(spec,index,'right');
  const frameQuat=q.clone().multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),-1.88))
    .multiply(new Quaternion().setFromAxisAngle(new V(0,1,0),Math.PI));
  const pose={pose:'pinch',fingerOverrides:{thumb:{opp:1.1}},frameQuat,wristPos:new V()};
  const f=solveHandRig3D(hand,pose,cam).fingers.index;
  const target=new V(-105+4*Math.cos(phase),-11*Math.sin(phase),4+f.radii[3]).applyQuaternion(q).add(center);
  const wrist=target.sub(f.jointsWorld[3]);
  const pickChain=reach(new V(...pickArm.shoulder,0),new V(wrist.x,-wrist.y,0),
    new V(-1,1,.6),rig.skel.upperArmLen,rig.skel.lowerArmLen);
  pickArm.elbow=pickChain.joint.toArray().slice(0,2);pickArm.hand=pickChain.end.toArray().slice(0,2);
  pose.wristPos.set(pickArm.hand[0],-pickArm.hand[1],wrist.z);
  pose.elbowPos=new V(pickArm.elbow[0],-pickArm.elbow[1],wrist.z);
  const pick=solveHandRig3D(hand,pose,cam);
  const p=local(pick.fingers.index.jointsWorld[3]);
  // A linearly tapered capsule reaches its minimum plane gap at an endpoint.
  report.pickClearance=Math.min(...Object.values(pick.fingers).flatMap(f=>
    f.jointsWorld.map((v,i)=>local(v).z-f.radii[i]-4)));
  report.pickError=pickChain.error;
  report.pickGaps=[-6,-3,0,3,6].map(y=>Math.hypot(p.y-y,p.z-4)-f.radii[3]);
  return (c,arm)=>{
    if(arm===a){
      renderHandRig3D(c,fret,{}, {layer:'inFrontOfProp'});
    }else{
      renderHandRig3D(c,pick);
    }
  };
}
