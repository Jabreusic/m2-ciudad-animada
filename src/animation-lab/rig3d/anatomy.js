// Illustrative M2 presets in degrees. All axes are anatomical, never screen axes.
// Chain coordinates [sagittal flexion, outward abduction, external twist, hinge].
import {Vector3 as V,Quaternion as Q,Matrix4,Euler} from '../../../vendor/three.module.js';
const D=Math.PI/180,X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const down=new V(0,-1,0),clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const rot=(axis,degrees)=>new Q().setFromAxisAngle(axis,degrees*D);
const vrot=(v,q)=>v.clone().applyQuaternion(q);
export const JOINT_PRESET={
 shoulder:[[-48,165],[-32,88],[-85,90],[0,145]],
 hip:[[-28,125],[-23,48],[-40,48],[0,135]],
 ankle:[[-25,48],[-24,24]], // toe pitch and steering relative to shin
 wrist:[[-85,80],[-70,70],[-30,20]], // supination negative, radial positive
 shoulderRate:[260,215,270,300],hipRate:[300,240,245,360],wristRate:[360,300,180],
 margin:5
};
function bounded(x,[lo,hi],margin){
 const w=Math.min(margin,(hi-lo)/3);
 if(!w)return clamp(x,lo,hi);
 if(x<lo+w)return lo+w*Math.exp((x-lo-w)/w);
 if(x>hi-w)return hi-w*Math.exp((hi-w-x)/w);
 return x;
}
function ranges(limits,previous,rate,dt){
 if(!previous)return limits;
 return limits.map(([a,b],i)=>{
   const d=rate[i]*clamp(dt??1/24,0,.1),x=clamp(previous[i],a,b);
   return [Math.max(a,x-d),Math.min(b,x+d)];
 });
}
// +Y runs from elbow to wrist. The thumb points toward anterior in neutral.
// At full extension the hinge axis remains defined by upper arm FK.
export function neutralPalm(forearm,side){
 const distal=vrot(down,forearm),normal=vrot(X,forearm).multiplyScalar(-side);
 return new Q().setFromRotationMatrix(new Matrix4().makeBasis(
   new V().crossVectors(distal,normal),distal,normal)).normalize();
}
export function wristProjection(request,base,side,elbow,options={}){
 const cfg={...JOINT_PRESET,...options.limits};
 const local=base.clone().invert().multiply(request.clone().normalize());
 const e=new Euler().setFromQuaternion(local,'YXZ');
 const raw=[side*e.y/D,e.x/D,side*e.z/D];
 // Reduce forearm excursion near extension/folding. The wrist has no twist DOF.
 const coupled=1-.12*Math.max(0,1-elbow/65)-.08*Math.max(0,(elbow-110)/35);
 const limits=[cfg.wrist[0].map(v=>v*coupled),...cfg.wrist.slice(1)];
 // Continue across the +/-180 seam instead of swapping hard stops.
 if(options.previous)for(const i of [0,2]){
   const delta=raw[i]-options.previous[i];
   if(Math.abs(delta)>180)raw[i]-=360*Math.sign(delta);
 }
 const hard=ranges(limits,options.previous,cfg.wristRate,options.dt);
 const angles=raw.map((v,i)=>clamp(bounded(v,limits[i],cfg.margin),...hard[i]));
 const norm=a=>Math.hypot(...[1,2].map(i=>a[i]/(limits[i][a[i]>0?1:0]||1)));
 // Keep simultaneous radial/ulnar and flexion requests inside the envelope.
 if(norm(angles)>1){
   const origin=options.previous??[0,0,0];
   let lo=0,hi=1;
   const trial=u=>angles.map((a,i)=>i?origin[i]+u*(a-origin[i]):a);
   for(let i=0;i<18;i++){const m=(lo+hi)/2;if(norm(trial(m))>1)hi=m;else lo=m}
   const a=trial(lo);angles[1]=a[1];angles[2]=a[2];
 }
 const [roll,flex,dev]=angles;
 const forearm=base.clone().multiply(rot(Y,side*roll));
 const q=forearm.clone().multiply(rot(X,flex)).multiply(rot(Z,side*dev)).normalize();
 return {raw,angles,limits,q,forearm,error:q.angleTo(request.clone().normalize())/D};
}
// Closest points on finite capsules, including parallel and degenerate segments.
export function capsuleGap([p,q,r],[a,b,s]){
 const u=q.clone().sub(p),v=b.clone().sub(a),w=p.clone().sub(a);
 const A=u.lengthSq(),B=u.dot(v),C=v.lengthSq(),d=u.dot(w),e=v.dot(w);
 let x=clamp((B*e-C*d)/Math.max(1e-10,A*C-B*B),0,1);
 const y=clamp((B*x+e)/Math.max(C,1e-10),0,1);
 x=clamp((B*y-d)/Math.max(A,1e-10),0,1);
 return w.addScaledVector(u,x).addScaledVector(v,-y).length()-r-s;
}
export function limbFK(start,lengths,side,leg,angles){
 const [f,a,t,h]=angles;
 const upper=rot(X,-f).multiply(rot(Z,side*a)).multiply(rot(Y,side*t));
 const lower=upper.clone().multiply(rot(X,leg?h:-h));
 const joint=start.clone().addScaledVector(vrot(down,upper),lengths[0]);
 const end=joint.clone().addScaledVector(vrot(down,lower),lengths[1]);
 return {joint,end,upper,lower};
}
// Local IK. Start with the exact two-link triangle, then minimize the residual
// inside the feasible box. Previous angles are explicit input, never global state.
export function solveLimb({start,goal,lengths,side,leg=false,options={},gap,grip}){
 const cfg={...JOINT_PRESET,...options.limits};
 const limits=leg?cfg.hip:cfg.shoulder,prior=options.previous;
 const box=ranges(limits,prior,leg?cfg.hipRate:cfg.shoulderRate,options.dt);
 const [l,r]=lengths,dir=goal.clone().sub(start),distance=dir.length();
 if(distance<1e-7)dir.copy(down);else dir.divideScalar(distance);
 const bend=Math.acos(clamp((distance*distance-l*l-r*r)/(2*l*r),-1,1))/D;
 const h=clamp(bend,...limits[3]);
 const offset=Math.atan2(r*Math.sin(h*D),l+r*Math.cos(h*D))/D;
 const sagittal=Math.atan2(dir.z,-dir.y)/D;
 const abduction=Math.asin(clamp(side*dir.x,-1,1))/D;
 const seed=[sagittal+(leg?offset:-offset),abduction,0,h];
 function evaluate(input){
   const angles=input.map((v,i)=>clamp(v,...box[i]));
   const fk=limbFK(start,lengths,side,leg,angles);
   const separation=gap?.(fk)??Infinity;
   const error=fk.end.distanceTo(goal);
   // Hard zero-penetration wall below 0, plus a C1-smooth cubic repulsion cushion
   // over [0, 3.0] for free limbs so the redundant elbow swivel steers cleanly around
   // the ribcage BEFORE hitting gap=0 instead of popping between local minima frame-to-frame.
   // When gripping an authored prop (`grip`), keep exact contact priority (minimal cushion).
   const cushion=separation<0?0:(!grip&&separation<3.0?(leg?0.004:0.008)*((3.0-separation)**3):0);
   const pen=separation<0?1e6*separation*separation:cushion;
   let cost=error*error+pen;
   for(let i=0;i<4;i++){
     const [a,b]=limits[i],x=angles[i];
     cost+=.018*Math.max(0,cfg.margin-Math.min(x-a,b-x))**2;
     if(prior)cost+=.005*(x-prior[i])**2;
   }
   // Allow natural internal shoulder rotation (down to -76°) when the elbow is bent in front of chest/face
   // (think, facepalm, shock, crossed), while still preventing awkward twist on hanging arms or external twist >45°.
   const bendEase=clamp((angles[3]-40)/35,0,1);
   const intLimit=45+31*bendEase;
   const extremeTwist=!leg&&!grip?Math.max(0,angles[2]>0?angles[2]-45:-angles[2]-intLimit):0;
   // Natural elbow gravity & anterior preference: keep free elbows below shoulder (no chicken-wing flips on shrug/talk)
   // and prevent behind-the-back flips when reaching forward; also add a gentle gravity tie-breaker on gripped arms
   // (e.g. holding phone during turns/shock) without compromising rigid prop contact accuracy.
   const frontTarget=clamp(dir.z*2.5,0,1);
   const elbowGravity=!leg
    ?(grip
      ?0.0022*Math.max(0,fk.joint.y-start.y+18)**2
      :(0.011*Math.max(0,fk.joint.y-start.y+22)**2+(.0025+.0085*frontTarget)*Math.max(0,-fk.joint.z-(24-7*frontTarget))**2))
    :0;
   cost+=(grip?.0005:.0014)*angles[2]**2+.035*extremeTwist*extremeTwist+elbowGravity;
   if(grip){
     const w=wristProjection(grip,neutralPalm(fk.lower,side),side,angles[3],options.limits?{limits:options.limits}:{});
     cost+=(options.gripWeight??.24)*w.error*w.error;
   }
   return {...fk,angles,cost,gap:separation,error};
 }
 let best=evaluate(prior??seed);
 const offer=a=>{const p=evaluate(a);if(p.cost<best.cost)best=p};
 offer(seed);
 // For fixed twist the target triangle has an analytic inverse. Sample
 // swivel about the upper bone continuously so the solver always lands on the
 // global smooth minimum without frame-to-frame branch flips.
 function exact(t){
   const z=(leg?-1:1)*r*Math.sin(h*D),L=l+r*Math.cos(h*D);
   const x=z*Math.sin(t*D),w=z*Math.cos(t*D);
   const a=Math.asin(clamp(side*dir.x*distance/Math.max(1e-8,Math.hypot(L,x)),-1,1))-Math.atan2(x,L);
   const f=sagittal-Math.atan2(w,L*Math.cos(a)-x*Math.sin(a))/D;
   return [f,a/D,t,h];
 }
 offer(exact(prior?.[2]??0));
 const reachable=distance<(l+r)*.999;
 if(grip||reachable||best.error>.05||best.gap<0){
   const stepT=grip?4:(prior?4:5);
   for(let t=box[2][0];t<=box[2][1];t+=stepT)offer(exact(t));
   // Fine 1D swivel refinement on the analytic manifold prevents grid quantization jitter.
   for(const dt of [2.5,1.0,0.35,0.12]){
     const c=best.angles[2];
     offer(exact(clamp(c-dt,...box[2])));
     offer(exact(clamp(c+dt,...box[2])));
   }
 }
 // Escape seeds around ribcage/hip obstacles AND natural boundary reach for unreachable posterior/overhead goals.
 if(!leg){
   const baseA=prior??seed;
   offer([baseA[0],baseA[1]+14,baseA[2],Math.max(8,baseA[3]-12)]);
   offer([baseA[0],baseA[1]+26,baseA[2]-10,Math.max(8,baseA[3]-24)]);
   offer([seed[0],Math.max(seed[1],28),baseA[2],Math.min(seed[3],45)]);
   if(dir.z<-.15||distance>(l+r)*.98){
     // Natural closest valid boundary reach outward & back/up (prevents arm trapping folded at 137° on chest)
     const outA=clamp(Math.max(32,abduction+36),...box[1]);
     const backF=clamp(sagittal,...box[0]);
     offer([backF,outA,clamp(0,...box[2]),clamp(18,...box[3])]);
     offer([clamp(-45,...box[0]),clamp(55,...box[1]),clamp(-15,...box[2]),clamp(22,...box[3])]);
     // High-posterior targets (dir.y > 0, dir.z < 0): wrap sagittal + 360° toward overhead reach (+165°) instead of clamping down to -48°!
     const overF=sagittal<-90?clamp(sagittal+360,...box[0]):clamp(155,...box[0]);
     offer([overF,clamp(Math.max(24,abduction+18),...box[1]),clamp(0,...box[2]),clamp(14,...box[3])]);
     offer([clamp(165,...box[0]),clamp(38,...box[1]),clamp(-10,...box[2]),clamp(12,...box[3])]);
   }
 }
 if(!prior||best.gap<0){
   offer([0,leg?6:18,0,leg?8:25]);
   if(!leg){offer([65,30,-50,85]);offer([15,65,-65,65]);offer([125,12,0,30])}
 }
 const pairs=[[0,1],[1,3],[0,3],[1,2],[0,2]];
 for(const step of [22,10,5,2,1,.4,.16,.06,.02]){
   for(let j=0;j<4;j++){
     const center=best.angles.slice();
     for(const sign of [-1,1]){
       const a=center.slice();a[j]+=step*sign;offer(a);
     }
   }
   if(step>=1.5){
     const center=best.angles.slice();
     for(const [i,j] of pairs){
       for(const s1 of [-1,1])for(const s2 of [-1,1]){
         const a=center.slice();a[i]+=step*s1;a[j]+=step*s2;offer(a);
       }
     }
   }
 }
 const precise=evaluate(exact(best.angles[2]));
 if(precise.error<1e-6&&precise.gap>=0&&precise.cost<=best.cost+.1)best=precise;
 return {...best,reached:best.error<.05};
}
export function ankleProjection(shin,requested,side,options={}){
 const toe=vrot(Z,shin.clone().invert().multiply(requested));
 const cfg={...JOINT_PRESET,...options.limits};
 const raw=[-Math.asin(clamp(toe.y,-1,1))/D,side*Math.atan2(toe.x,toe.z)/D];
 const angles=raw.map((v,i)=>options.grounded?clamp(v,...cfg.ankle[i]):bounded(v,cfg.ankle[i],cfg.margin));
 const q=shin.clone().multiply(rot(Y,side*angles[1])).multiply(rot(X,angles[0]));
 return {raw,angles,toe:vrot(Z,q)};
}

