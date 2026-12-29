import {exchangePosture} from '../src/animation-lab/rig3d/performance-channels.js';
// Fixture for the existing cafeteria drawing. No changes to the shared rig or player.
import {Vector3 as V,Quaternion as Q} from '../vendor/three.module.js';
import {handCloud,handClearance} from '../src/animation-lab/rig3d/hand-volume.js';
import {lateralApproach,exchangeWindow} from '../src/animation-lab/rig3d/interaction-track.js';
import {solveBodyRig3D,renderBodyRig3D,ankleForSole} from '../src/animation-lab/rig3d/body-rig.js';
import {buildPropSolid3D,gripFrame,renderHandRig3D} from '../src/animation-lab/rig3d/hand-rig.js';
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const yAxis=new V(0,1,0),k=.74;
export function playExchange(ctx,t,cast,director,report,refine=false){
  const window=exchangeWindow(t,2.56,3.45,4.36,.42);
  const hands=[],actors=[],clouds=[];
  const pair=['lia','chris'].map((id,i)=>{
    const {x,rig}=cast[id],s=rig.skel,dir=i?-1:1;
    const shift=dir*153,plan={width:s.footSpread*.74,distance:shift,transfer:refine?.303:.24,start:.31,end:3.03};
    const returning=t>4.18;
    const step=lateralApproach(t,returning?{...plan,start:4.18,end:7.18,distance:-shift}:plan);
    return {id,i,rig,step,dir,x:x+k*(step.x+(returning?shift:0))};
  });
  const u=ease((t-2.78)/1.34);
  const start=pair[0].x+72,end=pair[1].x-72;
  const hold=refine?director.evaluate('chris',t):null;
  const response=hold?ease((t-8)/.7)*(hold.listen*5+hold.lag*3+hold.weight*5):0;
  const cupX=(1-u)*start+u*end+response*.42,cupY=249+response+15*Math.sin(Math.PI*u)+
    24*ease((t-5.12)/.88)*(1-ease((t-6.25)/.78));
  report.cup={x:cupX,y:cupY,dual:window.dual};
  for(const {id,i,rig,step,dir,x} of pair){
    const s=rig.skel,d=director.evaluate(id,t),slot=i?'left':'right',w=i?window.take:window.give;
    const yaw=dir*.27+d.look*.11,inv=new Q().setFromAxisAngle(yAxis,-yaw);
    const prop=buildPropSolid3D('glass',new V((cupX-x)/k,cupY,48),new Q(0,1,0,0),{wrapAngle:Math.PI/2});
    const hr=i?rig.handRigL:rig.handRigR,{pin,q}=gripFrame(hr,prop);
    const action=refine?exchangePosture(d,step,dir,w,s):null;
    const target=new V(...(action?.rest??[dir*64,s.legSpan+5,24])).lerp(pin.clone().applyQuaternion(inv),w);
    if(action)target.add(new V(...action.arc));
    else {target.y+=19*Math.sin(Math.PI*w);target.z+=9*Math.sin(Math.PI*w);}
    const pose={baseV2:true,bodyYaw:yaw,softElbow:true,walkingBase:true,
      groundedFeet:[step.feet.left.grounded,step.feet.right.grounded],
      pelvisOffset:[step.pelvis-step.x+d.weight*3,3-3*Math.abs(step.load),0],
      chestLeanX:.032*step.load+.02*d.lead,chestLeanZ:.028*d.b,
      shoulderLiftL:d.listenSide*2+2*d.lead,shoulderLiftR:-d.listenSide*2+2*d.lag,
      headYaw:d.look*.21,headPitch:d.down*.25,headRoll:.05*d.weight,
      expression:d.emotion,gazeX:d.look*4,gazeY:d.down*3,blink:d.blink,
      speaking:d.energy>.65,jawOpen:d.energy>.65?.36+.26*Math.sin(t*11):0,
      ...action?.pose,
      [slot+'HandTarget']:target.toArray(),
      [slot+'HandOpts']:{pose:w===1?'glass':'neutral',poseTo:'glass',blend:w,
        frameQuat:q,frameBlend:w,propSolid:w===1?prop:null}};
    for(const [side,foot] of Object.entries(step.feet)){
      pose[side+'FootTarget']=new V(foot.x-step.x,ankleForSole(s).lift+foot.lift,0).applyQuaternion(inv).toArray();
    }
    const solved=solveBodyRig3D(rig,pose,{originX:x,originY:428,scale:k,perspective:0});
    const hand=solved.hands[slot];
    const gap=solved.arms[slot].hand.distanceTo(pin);
    hands.push(hand);
    clouds.push(handCloud(hand,new V(x/k,0,0)));
    actors.push({solved,slot,x});
    report.actors[id]={intent:d.intent,fallback:d.fallback,armLenErr:solved.telemetry.maxArmLenError3D,
      legLenErr:solved.telemetry.maxLegLenError3D,fingerLenErr:solved.telemetry.maxFingerLenError3D,
      glassErr:w===1?gap:0,weight:w,
      wrist:hand.wristPos.clone().add(new V(x/k,0,0)).toArray(),
      rootX:x/k,elbow:solved.arms[slot].elbow.toArray(),shoulder:solved.arms[slot].shoulder.toArray(),
      idleElbow:solved.arms[i?'right':'left'].elbow.toArray(),
      outside:solved.telemetry.balance.distance,
      fingers:w===1?Object.values(hand.telemetry.tips).map(f=>f.signedGap):[],
      feet:solved.telemetry.balance.feet.map(f=>[f.grounded,f.min])};
  }
  report.clearance=handClearance(...clouds);
  for(const {solved,slot,x} of actors){
    ctx.fillStyle='#30182844';ctx.beginPath();ctx.ellipse(x,430,54,10,0,0,Math.PI*2);ctx.fill();
    renderBodyRig3D(ctx,solved,{}, {headMode:'calibrated',handMode:'rig3d',skipHand:slot});
  }
  for(const h of hands)if(h.propSolid)renderHandRig3D(ctx,h,{}, {layer:'behindProp'});
  ctx.save();ctx.translate(cupX,428-cupY*k);ctx.scale(k,k);
  ctx.fillStyle='#d5eef5';ctx.strokeStyle='#201d31';ctx.lineWidth=3;ctx.beginPath();
  ctx.roundRect(-12,-23,24,46,3);ctx.fill();ctx.stroke();
  ctx.fillStyle='#de8f40';ctx.fillRect(-10,-7,20,27);ctx.restore();
  for(const h of hands)renderHandRig3D(ctx,h,{}, {layer:'inFrontOfProp'});
}
