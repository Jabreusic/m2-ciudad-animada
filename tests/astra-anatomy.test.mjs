import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3 as V,Quaternion as Q,Euler} from '../vendor/three.module.js';
import {JOINT_PRESET as limits,neutralPalm,wristProjection,solveLimb,capsuleGap} from '../src/animation-lab/rig3d/anatomy.js';
import {createBodyRig3D,solveBodyRig3D} from '../src/animation-lab/rig3d/body-rig.js';
import {buildPropSolid3D,solveHandRig3D,gripFrame} from '../src/animation-lab/rig3d/hand-rig.js';
import {createCamera2D} from '../src/animation-lab/rig3d/camera.js';
const chars=JSON.parse(readFileSync('demos/animation-lab/cap03.json')).characters;
const rig=id=>createBodyRig3D(chars.find(a=>a.id===id),chars.findIndex(a=>a.id===id));
const actor=rig('joan'),D=Math.PI/180;
const solve=(p={},a=actor)=>solveBodyRig3D(a,{baseV2:true,anatomy:{},...p});
const inside=(angles,box)=>angles.forEach((x,i)=>assert.ok(x>=box[i][0]-1e-6&&x<=box[i][1]+1e-6,angles+' at '+i));
const check=s=>{
 for(const key of ['left','right']){
  const arm=s.arms[key],leg=s.legs[key],hand=s.hands[key].telemetry.joint;
  for(const [limb,root,mid,end,box] of [[arm,'shoulder','elbow','hand',limits.shoulder],[leg,'hip','knee','ankle',limits.hip]]){
    const u=limb[mid].clone().sub(limb[root]),v=limb[end].clone().sub(limb[mid]);
    inside(limb.joint.angles,box);
    assert.ok(Math.abs(u.angleTo(v)/D-limb.joint.angles[3])<.0001);
    assert.ok(limb.lenError3D<1e-7);
  }
  inside(leg.ankleState.angles,limits.ankle);
  inside(hand.angles,hand.limits);
  assert.ok(Math.hypot(hand.angles[1]/70,hand.angles[2]/(hand.angles[2]>0?20:30))<1.00001);
 }
};
test('Opt-in — el modo anterior sigue disponible',()=>{
 const a=solveBodyRig3D(actor,{});
 assert.equal(a.arms.left.joint,undefined);assert.equal(a.hands.right.telemetry.joint,undefined);
});
test('Hombro, codo, cadera y rodilla — extremos y blancos posteriores',()=>{
 for(const v of [[0,0,0],[0,6000,1],[15,250,-900],[-20,220,15],[0,240,0],[22,300,0]]){
  const s=solve({leftHandTarget:v,rightHandTarget:v,rightFootTarget:v});
  check(s);
  if(v[1]>500||v[2]<-500)assert.ok(s.arms.left.error3D>300&&!s.arms.left.reached);
 }
});
test('Ejes ligados al actor en cinco vistas y ambos lados',()=>{
 let ref;
 for(const yaw of [0,45,90,135,180]){
  const s=solve({bodyYaw:yaw*D,leftHandTarget:[-52,246,68],rightHandTarget:[52,246,68]});
  check(s);
  ref??=s;
  for(const k of ['left','right']){
    const a=s.arms[k];
    assert.ok(a.error3D<.05);
    assert.ok(a.hand.clone().applyQuaternion(s.bones3D.rootQuat.clone().invert()).distanceTo(ref.arms[k].hand)<1e-5);
    assert.ok(Math.max(...a.joint.angles.map((x,i)=>Math.abs(x-ref.arms[k].joint.angles[i])))<.01);
  }
 }
});
test('Pronosupinación independiente y envolvente de muñeca, L/R',()=>{
 for(const side of [-1,1]){
  const base=neutralPalm(new Q(),side);
  const q=base.clone().multiply(new Q().setFromEuler(new Euler(1.3,side*2.2,side*1.1,'YXZ')));
  const p=wristProjection(q,base,side,90),fold=wristProjection(q,base,side,145);
  assert.ok(p.angles[0]<=80&&p.angles[0]>79&&p.error>30);
  assert.ok(fold.angles[0]<p.angles[0]);
  const [r,f,d]=p.angles;
  const relative=p.forearm.clone().invert().multiply(p.q);
  assert.ok(relative.angleTo(new Q().setFromEuler(new Euler(f*D,0,side*d*D,'YXZ')))<1e-6);
  assert.ok(Math.hypot(f/70,d/20)<=1.00001);
  const sup=wristProjection(base.clone().multiply(new Q().setFromAxisAngle(new V(0,1,0),-side*2)),base,side,90);
  assert.ok(sup.angles[0]>=-85&&sup.angles[0]<-84);
 }
});
test('Quaternion, mezcla, IK y agarre no desplazan una muñeca aislada',()=>{
 const w=new V(0,36,2),elbow=new V(0,98,2);
 for(const hand of [actor.handRigL,actor.handRigR])for(const blend of [0,.5,1]){
  const p=buildPropSolid3D('phone',new V(200,50,60));
  const s=solveHandRig3D(hand,{wristPos:w,elbowPos:elbow,propSolid:p,frameBlend:blend,
   frameQuat:blend===1?undefined:new Q().setFromEuler(new Euler(2,2,2)),anatomy:{limits:{fingers:{index:[[0,.7]]}}},
   fingerOverrides:{index:{curl:50,spread:-4}}},createCamera2D());
  const j=s.telemetry.joint;inside(j.angles,j.limits);assert.ok(j.gripError>100);
  assert.ok(s.wristPos.equals(w)&&s.elbowPos.equals(elbow)&&s.fingers.index.angles[0]<=.7);
 }
});
test('Vaso y móvil — pin y orientación posibles, cinco cámaras',()=>{
 for(const side of [-1,1])for(const kind of ['glass','phone'])for(const yaw of [0,45,90,135,180]){
  const slot=side===1?'right':'left',rot=new Q().setFromAxisAngle(new V(0,1,0),yaw*D);
  const p=buildPropSolid3D(kind,new V(60*side,239,70).applyQuaternion(rot),
   rot.clone().multiply(new Q().setFromAxisAngle(new V(0,1,0),side*(kind==='glass'?-.45:-1.1))));
  const s=solve({bodyYaw:yaw*D,[slot+'HandOpts']:{propSolid:p,pose:kind}});
  check(s);
  const h=s.hands[slot],g=gripFrame(h.handRig,p,true);
  assert.ok(h.wristPos.distanceTo(g.pin)<.05&&h.handQuat.angleTo(g.q)<.01,kind+' '+side+' '+yaw);
  assert.ok(h.telemetry.maxPropPenetration<.05);
 }
});
test('Arco al apuntar y apoyo de plato, luego inversión abrupta sin salto de rama',()=>{
 let prev;
 for(let i=0;i<72;i++){
  const s=solve({anatomy:{previous:prev,dt:1/24},rightHandTarget:i>40?[0,0,-800]:[60,240+15*Math.sin(i*.1),75],
   rightHandOpts:{pose:'point',frameQuat:new Q().setFromEuler(new Euler(i*.09,2.8+i*.02,1)),frameBlend:i/71},
   leftHandTarget:[-54,234,60],leftHandOpts:{pose:'open',frameQuat:new Q().setFromAxisAngle(new V(1,0,0),-Math.PI/2)}});
  check(s);
  if(prev){
    const delta=(a,b,max)=>a.forEach((x,j)=>assert.ok(Math.abs(x-b[j])<=max[j]/24+.001));
    delta(s.arms.right.joint.angles,prev.arms.right.joint.angles,limits.shoulderRate);
    delta(s.hands.right.telemetry.joint.angles,prev.hands.right.telemetry.joint.angles,limits.wristRate);
    assert.ok(s.hands.right.handQuat.angleTo(prev.hands.right.handQuat)<1);
  }
  prev=s;
 }
});
test('Paso y suela plantada con transferencia de pelvis',()=>{
 let prev;
 for(let i=0;i<=48;i++){
  const u=i/48,t=Math.PI*u;
  const s=solve({anatomy:{previous:prev},leftFootTarget:[-28,10,0],rightFootTarget:[28,10+9*Math.sin(t)**2,-12*Math.cos(t)],
    groundedFeet:[true,i===0||i===48],walkingBase:true,pelvisOffset:[-18*Math.sin(t),0,0]});
  check(s);assert.ok(s.legs.left.error3D<.01&&Math.abs(s.telemetry.balance.feet[0].min)<.02,'f'+i);
  prev=s;
 }
});
test('Cápsulas cruzadas, torso y calibración de bisagra',()=>{
 const at=(x,y)=>new V(x,y,0);
 assert.equal(capsuleGap([at(-4,0),at(4,0),1],[at(0,-4),at(0,4),1]),-2);
 const s=solve({leftHandTarget:[0,255,0],rightHandTarget:[0,255,0]});
 for(const a of Object.values(s.arms))assert.ok(a.joint.gap>=0&&a.error3D>5);
 const r=solveLimb({start:new V(),goal:new V(),lengths:[60,60],side:1,options:{limits:{shoulder:[...limits.shoulder.slice(0,3),[0,90]]}}});
 assert.ok(r.angles[3]<=90&&r.error>84);
});
