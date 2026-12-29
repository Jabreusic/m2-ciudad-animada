import {Vector3 as V,Quaternion} from '../../../vendor/three.module.js';
import {buildPropSolid3D,gripFrame,renderHandRig3D,solveHandRig3D} from './hand-rig.js';
import {renderBodyRig3D,solveBodyRig3D} from './body-rig.js';
import {transfer,anchor} from '../contact.js';
import {ease,windowAt} from '../score.js';

const mark=(id,x)=>anchor({id,kind:'grip',position:[x,254,58],orientation:[0,1,0,0]});
const source=mark('joan',-46),dest=mark('alex',46);

export function exchange(actors,t,yaw=0){
  const path=transfer(source,dest,1,5,t);
  const u=ease((t-1)/4);
  const lift=18*Math.sin(Math.PI*u)**2;
  path.position.y+=lift-6*windowAt(t,.3,1.3)+3*windowAt(t,4.75,5.6);
  const rotation=new Quaternion().setFromAxisAngle(new V(0,1,0),yaw);
  const center=path.position.clone().applyQuaternion(rotation);
  const orientation=rotation.clone().multiply(path.orientation);
  const pair=actors.map((actor,i)=>{
    const s=i?-1:1,key=i?'left':'right';
    const root=new V(-119*s,0,0).applyQuaternion(rotation);
    const prop=buildPropSolid3D('glass',center.clone().sub(root),orientation,{id:'cup',wrapAngle:Math.PI/2});
    const {pin,q}=gripFrame(i?actor.handRigL:actor.handRigR,prop);
    const target=pin.clone().applyQuaternion(rotation.clone().invert());
    const approach=i?ease((t-1.35)/1.35):1-ease((t-3.3)/1.35);
    const reach=new V(s*64,196,24).lerp(target,approach);
    reach.y+=23*Math.sin(Math.PI*approach);
    reach.z+=9*Math.sin(Math.PI*approach);
    const weight=windowAt(t-i*.2,.65,5.55,.95);
    const spoken=i?windowAt(t,3.3,5.85,.24):windowAt(t,.15,2.5,.21);
    const jaw=spoken*(.33+.28*Math.sin(t*14)+.12*Math.cos(t*6));
    const handRig=i?actor.handRigL:actor.handRigR;
    const grip=solveHandRig3D(handRig,{pose:'glass',propSolid:prop},{project:p=>p});
    const angles=Object.fromEntries(Object.entries(grip.fingers).map(([name,f])=>[name,f.angles]));
    const pose={bodyYaw:yaw,softElbow:true,pelvisOffset:[s*weight*4,-4-3*weight,0],
      chestLeanX:s*(weight*.062-.04*windowAt(t,.18,.95)),chestTwist:s*weight*.1,
      headYaw:s*(.48+.14*windowAt(t,.45,2.9)),headPitch:.12*windowAt(t,1.4,4),
      headRoll:s*.05*Math.sin(t*2.6-.3*i),blink:windowAt(t,1.2+i*2,1.39+i*2,.08),
      gazeX:s*(2+2*weight),gazeY:4*windowAt(t,1,3.8),speaking:spoken>.05,
      jawOpen:Math.max(0,jaw),viseme:jaw>.47?'A':jaw>.22?'O':'closed',
      expression:i?'happy':'neutral',
      [key+'HandTarget']:reach.toArray(),[key+'Gesture']:'glass',
      [key+'HandOpts']:{pose:angles,poseTo:'neutral',blend:1-approach,frameQuat:q,propSolid:approach===1?prop:null}};
    const cam={originX:480+root.x,originY:493,scale:1,perspective:0};
    const solved=solveBodyRig3D(actor,pose,cam);
    return {solved,key,root,approach,prop};
  });
  return {pair,path,center};
}

export function drawExchange(c,actors,t){
  const frame=exchange(actors,t);
  c.fillStyle='#f8e8cf';c.fillRect(0,0,960,540);
  c.fillStyle='#b4cebf';c.fillRect(0,330,960,210);
  for(const {solved,key} of frame.pair)renderBodyRig3D(c,solved,{}, {skipHand:key});
  for(const {solved,key} of frame.pair)if(solved.hands[key].propSolid)renderHandRig3D(c,solved.hands[key],{}, {layer:'behindProp'});
  const {x,y}=frame.center;
  c.save();c.translate(480+x,493-y);c.lineWidth=3;c.strokeStyle='#201d31';
  c.fillStyle='#d6f1f6';c.beginPath();c.roundRect(-12,-23,24,46,3);c.fill();c.stroke();
  c.fillStyle='#eda345';c.fillRect(-10,-8,20,28);c.restore();
  for(const {solved,key} of frame.pair)renderHandRig3D(c,solved.hands[key],{}, {layer:'inFrontOfProp'});
  return frame;
}
