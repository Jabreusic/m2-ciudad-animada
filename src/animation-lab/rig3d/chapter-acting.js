// M2 Animation Laboratory — Acting Rig Integration Layer (Powered by Reusable acting-director.js)
// Preserves full compatibility with Cap 3 hooks/tests (`direction`, `acting`) while delegating
// all beat direction, profiles, anticipation, weight shift, and stable-pose fallback to acting-director.js!

import {Vector3 as V,Quaternion as Q,Matrix4} from '../../../vendor/three.module.js';
import {createBodyRig3D} from './body-rig.js';
import {reach} from '../spatial.js';
import {createCamera2D} from './camera.js';
import {solveHandRig3D,buildPropSolid3D,propSignedDistance as solidDistance} from './hand-rig.js';
import {handCloud,handClearance} from './hand-volume.js';
import {renderCalibratedV3Head} from './head-v3-morphed.js';
import {cap03Director,createActingDirector,sampleCurve} from './acting-director.js';

const cache=new WeakMap(), directorCache=new WeakMap(), Z=new V(0,0,1), X=new V(1,0,0);
const camera=createCamera2D({originX:0,originY:0,perspective:0});
const rad=(axis,a)=>new Q().setFromAxisAngle(axis,a);
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const between=(t,a,b)=>ease((t-a)/(b-a));

export function direction(id,t,script=null){
  if(!script)return cap03Director.evaluate(id,t);
  if(!directorCache.has(script))directorCache.set(script,createActingDirector(script));
  return directorCache.get(script).evaluate(id,t);
}

const servingPose={thumb:[0,1.15,-.15,-.2],index:[0,0,0,0],middle:[0,0,0,0],ring:[0,0,0,0],pinky:[0,0,0,0]};
function servingFrame(side,lean,rig){
  const basis=new Q().setFromRotationMatrix(new Matrix4().makeBasis(new V(0,0,side),new V(side,0,0),new V(0,1,0)));
  return rad(Z,-lean).multiply(basis).multiply(rad(new V(0,1,0),rig.radialSign*.17));
}
function lengths(chain,a,b){
  return [Math.abs(chain.base.distanceTo(chain.joint)-a),Math.abs(chain.joint.distanceTo(chain.end)-b)];
}
const xy=v=>[v.x,v.y];

export function acting(spec,index,pose,context,yaw,mirror){
  const {time:t,report,script=null}=context,id=spec.id;
  const dir=script?(directorCache.get(script)||directorCache.set(script,createActingDirector(script)).get(script)):cap03Director;
  if(!script&&!dir.script.actors.includes(id))return null;
  if(!cache.has(spec))cache.set(spec,createBodyRig3D(spec,index));
  const actor=cache.get(spec),s=actor.skel;
  const d=dir.evaluate(id,t);
  const {b,lead,lag,look,down,blink,weight,breath,profile,gesture,propConstraint}=d;
  // Clavicle leads the free wrist. Sample on the script clock so scrubbing
  // backwards or across a cut never resets a spring or a previous-frame pose.
  const advance=dir.evaluate(id,t+.10),trail=dir.evaluate(id,t-.095);
  const open=d.open||0,voice=pose.mouth||0;
  const m={id,mirror,blink,voice,viseme:pose.viseme,intent:d.intent,fallback:d.fallback,weight,legs:[],arms:[],contacts:[]};
  report.push(m);

  // Expressive organic torso & athletic knee-softening stance (feet remain 0.00 px locked to floor!)
  const listen=Math.max(d.listen??0,d.attention??0);
  const orient=(d.listenSide??0)+(d.attention??0)*look;
  const prepare=d.prepare??0;
  const lean=-.045*weight-.055*lead+.019*lag+.024*orient-.016*prepare;
  const shift=weight*(profile.weightScale??7.2)+1.8*b;
  const stanceDrop=(profile.stanceDrop??4.0)+2.6*b+1.3*breath+1.4*Math.abs(weight);
  const body={
    lean,
    bob:stanceDrop,
    shiftX:shift/.72,
    squashX:1+.006*b,
    squashY:1-.009*b-.005*breath,
    tuck:0,
    bodyRot:0,
    headTilt:.032*weight+.068*lag-.024*lead-.031*orient-.022*breath
  };
  m.hip=[shift,body.bob];m.lean=lean;

  function leg(hip,foot,side){
    const a=s.upperLegLen,l=s.lowerLegLen;
    const target=new V(...foot,0);
    // Natural forward-outward knee plane responsive to stance weight shift (eliminates rigid straight legs!)
    const pole=new V(.115*side+.23*Math.sin(yaw)+.10*weight,0,1);
    const chain=reach(new V(...hip,0),target,pole,a,l);
    m.legs.push({side,foot:xy(chain.end),knee:xy(chain.joint),error:chain.error,bones:lengths(chain,a,l)});
    return {mid:xy(chain.joint),end:xy(chain.end)};
  }

  function head(c,track){
    // Preserve exact approved V3 eye size & brow likeness in close-ups (zero artificial squint, subtle balanced brows & yaw!)
    const frontalClamp=Math.max(0,1-Math.min(1,yaw*1.4));
    const headYawDelta=(.15*frontalClamp+.28*(1-frontalClamp))*look*(1-Math.min(1,yaw));
    const params={
      acting:true,
      yaw:yaw*(1-.14*Math.abs(look)-.04*b)+headYawDelta,
      pitch:.34*down+.09*lag+.038*listen,
      gazeX:look*4.4,
      gazeY:down*4.2,
      blink,
      squint:0,
      browRaiseR:b*.28,
      browRaiseL:b*.18,
      expression:track.to.mood,
      track,
      jawOpen:voice,
      speaking:pose.speaking,
      viseme:pose.viseme,
      hairSway:1.8*(lag-lead)
    };
    m.head=[params.yaw,params.pitch,body.headTilt];
    renderCalibratedV3Head(c,{proxy:actor.headProxy,params,centerProj:{x:0,y:0,k:1},scale:1});
  }

  function arms(left,right){
    const pair=[left,right],hands=[];
    const phone=pair.find(a=>a.opts.prop==='phone');
    const face=Math.min(1,yaw/1.25);
    const pSide=phone===left?-1:1;
    const isTapActor=propConstraint?.action==='tap'||(id==='ciwa'&&!!phone);
    const pivot=new V(pSide*12+face*50+3*lag,-(isTapActor?46:50)+6*b+2*breath,55);
    const phoneQ=rad(Z,.25);
    const phoneCenter=new V(1,9,0).applyQuaternion(phoneQ).add(pivot);
    const relAt=propConstraint?.action==='release'?propConstraint.releaseAt:(id==='alex'?15.3256:null);

    for(const [i,arm] of pair.entries()){
      const side=i?1:-1,r=side<0?actor.handRigR:actor.handRigL;
      const sh=new V(arm.sh[0],s.shoulderY-2.4*open-1.2*advance.open-2*side*lag-1.4*breath+1.7*listen+side*orient*2.3-1.8*prepare,0);
      const o=arm.opts,plate=o.prop==='plate',tap=isTapActor&&phone&&arm!==phone;
      const prop=arm===phone||plate;
      const release=relAt!=null&&side===1&&t>=relAt?1-between(t,relAt,relAt+.5944):0;
      let hand,wrist,depth=30,anchor=null;

      function servingSupport(place){
        const q=servingFrame(side,lean,r);
        const flat=solveHandRig3D(r,{pose:servingPose,frameQuat:q,wristPos:new V()},camera);
        const up=new V(0,1,0).applyQuaternion(rad(Z,-lean));
        const high=Math.max(...handCloud(flat).map(p=>p.v.dot(up)+p.r));
        const center=new V(side*(51+face*11+place*11),-56-2*breath+3*lag-place*29,57);
        const pin=new V(-18*side,-high-7,0).applyQuaternion(rad(Z,-lean)).add(center);
        return {q,up,center,pin};
      }

      if(arm===phone){
        const solid=buildPropSolid3D('phone',phoneCenter,phoneQ,{halfW:13,halfH:19});
        hand=solveHandRig3D(r,{pose:'phone',propSolid:solid},camera);
        wrist=hand.wristPos;anchor=pivot;depth=wrist.z;
        const gaps=Object.values(hand.telemetry.tips).filter(x=>x.active).map(x=>Math.abs(x.signedGap));
        m.contacts.push({kind:'phone',gap:Math.max(...gaps),penetration:hand.telemetry.maxPropPenetration});
      }else if(tap){
        const phase=(t<10?t-3.78:t-16.32);
        const lift=sampleCurve(phase,[[0,6],[.34,0],[.54,0],[.71,4],[.91,0],[1.28,0],[1.53,5],[1.84,0],[2.42,0],[2.93,5]]);
        const q=rad(Z,side*(Math.PI/2-.13));
        q.multiply(rad(new V(0,1,0),Math.PI)).multiply(rad(X,.52));
        const params={pose:'point',frameQuat:q,wristPos:new V()};
        const f=solveHandRig3D(r,params,camera).fingers.index;
        const goal=new V(side*3,-3+2*b,3.2+lift+f.radii[3]).applyQuaternion(phoneQ).add(phoneCenter);
        wrist=goal.clone().sub(f.jointsWorld[3]);depth=wrist.z;
        hand=solveHandRig3D(r,{...params,wristPos:wrist},camera);
        const tip=hand.fingers.index.jointsWorld[3];
        const solid=buildPropSolid3D('phone',phoneCenter,phoneQ,{halfW:13,halfH:19});
        const cloud=handCloud(hand);
        const penetration=Math.max(0,...cloud.map(({v,r})=>r-solidDistance(v,solid)));
        m.contacts.push({kind:'tap',lift,gap:tip.distanceTo(goal),z:tip.z-phoneCenter.z-3.2-f.radii[3],penetration});
      }else if(plate){
        const place=between(t,14.26,15.3256);
        const {q,up,center,pin}=servingSupport(place);
        anchor=center;wrist=pin;
        hand=solveHandRig3D(r,{pose:servingPose,frameQuat:q,wristPos:wrist},camera);depth=57;
        const bottom=anchor.dot(up)-7;
        const padsBelow=handCloud(hand).filter(p=>Math.hypot(p.v.x-anchor.x,p.v.z-anchor.z)<19);
        const gap=Math.min(...padsBelow.map(p=>bottom-p.v.dot(up)-p.r));
        m.contacts.push({kind:'plate',gap,penetration:Math.max(0,-gap)});
      }else{
        // Reusable intent/gesture-driven free arm (gives Ciwa lively shrugs/defensive gestures in wide shots too!)
        const dom=profile.dominantSide??-1;
        const strong=side===dom?1:.76;
        const isPoint=gesture==='point'&&side>0;
        const isShrug=gesture==='shrug'||gesture==='calm';
        const swing=phone?sampleCurve(t,[[0,0],[2,.12],[2.61,.81],[3.2,.42],[3.74,0]]):0;
        const armOpen=.52*open+.30*trail.open+.18*advance.open;
        const amount=phone?swing:armOpen*strong*(isPoint?1.05:1.0);
        const reachOut=isPoint?46:isShrug?26:34;
        const liftH=isShrug?78:98;
        let x=sh.x+side*(10+amount*reachOut+8*Math.sin(amount*Math.PI)+3*weight)+face*11;
        let y=sh.y+96-amount*liftH-4.5*lag-2.8*breath;
        const follow=release;
        if(follow){
          // Continue from the palm tangent under the dish, then withdraw
          // down and in. The authored prop track still owns visibility.
          const {pin}=servingSupport(1);
          x+=(pin.x-x)*follow;
          y+=(-pin.y-y)*follow+2*Math.sin(Math.PI*follow);
        }
        wrist=new V(x,-y,0);depth=33+amount*22+24*follow;
        const q=rad(Z,-side*(Math.PI-amount*2.05+.08*breath));
        const targetHandPose=isPoint?'point':(isShrug?'wave':'open');
        hand=solveHandRig3D(r,{wristPos:wrist,frameQuat:q,pose:'neutral',poseTo:targetHandPose,blend:Math.min(1,.08+amount)},camera);
      }

      // Anatomical outward-downward elbow pole (prevents inward elbow collapse in open gestures!)
      const goal=new V(wrist.x,-wrist.y,depth);
      const poleOut=prop||tap?0.60:(0.36+0.12*open);
      const chain=reach(sh,goal,new V(side*(poleOut+.10*lag+(.60-poleOut)*release),1,-.28),s.upperArmLen,s.lowerArmLen);
      const elbow=xy(chain.joint);
      if(!prop&&!tap){
        const fore=chain.end.clone().sub(chain.joint);
        const tilt=Math.atan2(-fore.x,-fore.y);
        // In a foreshortened forearm the 2-D tangent becomes ill-conditioned.
        // Rely more on the authored hand frame as the projected lever shrinks.
        const confidence=between(Math.hypot(fore.x,fore.y),4,36);
        const follow=rad(Z,tilt).slerp(hand.handQuat,1-.70*confidence);
        if(release)follow.slerp(servingFrame(side,lean,r),release);
        hand=solveHandRig3D(r,{wristPos:new V(chain.end.x,-chain.end.y,0),frameQuat:follow,
          pose:Object.fromEntries(Object.entries(hand.fingers).map(([name,f])=>[name,f.angles])),poseTo:servingPose,blend:release},camera);
      }
      arm.sh=xy(sh);arm.el=elbow;arm.ha=xy(chain.end);
      o.directed={hand,anchor,plate,lean,prop,tap};
      m.arms.push({palm:xy(hand.palmCenterWorld),side,wrist:arm.ha,elbow,shoulder:arm.sh,bones:lengths(chain,s.upperArmLen,s.lowerArmLen),error:chain.error,prop:o.prop});
      hands.push(hand);
    }
    if(phone&&isTapActor)m.between=handClearance(...hands.map(h=>handCloud(h)));
  }
  return {body,arms,leg,head};
}
