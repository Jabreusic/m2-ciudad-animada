import {solveLimb,neutralPalm,capsuleGap,ankleProjection} from './anatomy.js';
// M2 Animation Laboratory — Phase B: Invisible Hierarchical 3D XYZ Body & Object Rig
// Solves spine, arms, legs, grounded feet, and 3D object contact in full 3D (X, Y, Z)
// using reach() from spatial.js and anchor()/clearance() from contact.js, then projects
// to 2D and composites every anatomical fragment by its true camera-space 3D depth Z
// (no single boolean isFar for an entire arm!).

import { Vector3 as V, Quaternion, Euler, Matrix4 } from '../../../vendor/three.module.js';
import { computeSkeleton } from '../../character-v3.js';
import { drawArticulatedHand, handSlotForSide } from '../../character-body.js';
import { reach } from '../spatial.js';
import { anchor, clearance } from '../contact.js';
import { createCamera2D } from './camera.js';
import { buildHeadProxy3D, evaluateHeadProxy3D, renderHeadFromProxy3D } from './head-proxy.js';
import { renderCalibratedV3Head } from './head-v3-morphed.js';
import {buildSkinnedGarments,renderSkinnedGarment} from './garment-skin.js';
import {supportsCartoon9Head,renderCartoon9Head} from './cartoon9-head.js';
import {wantsAnimeVisualHead,renderAnimeHead} from './anime-head.js';
import {renderCartoon9Lower,renderCartoon9Upper,correctCartoon9Cloth} from './cartoon9-garment.js';
import { buildDeformedTorsoGeometry } from '../../performance-engine/deform.js';
import { drawOrganicLegV4, drawOrganicArmV4, drawJoinedLowerGarment } from '../../character-limbs-v4.js';
import { buildHandFrame3D, gripFrame, createHandRig3D, solveHandRig3D, renderHandRig3D, buildPropSolid3D } from './hand-rig.js';
import { resolvePropArchetype, drawArchetypeProp } from './prop-archetypes.js';
import {civilianGrips,civilianSolid,bindCivilianSolid} from './civilian-grip.js';
import {buildFunctionalPropMeshData} from '../../functional-props-3d.js';

const INK = '#201d31';
const CREAM = '#fff4db';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;

function mix(a, b, f) {
  const ch = [1, 3, 5].map((i) =>
    Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f)
  );
  return 'rgb(' + ch.join(',') + ')';
}

// Geometrical fabric shading, follows the deformed torso's actual width stations.
function paintClothVolume(c,d,skel,pose,solved,color,dark,high){
 const l=d.leftPts,r=d.rightPts,mid=(a,b,u)=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u)],path=(pts)=>{const p=new Path2D();p.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)p.lineTo(...pts[i]);p.closePath();return p;};
 const h=Math.hypot(solved.proj.collar.x-solved.proj.pelvis.x,solved.proj.collar.y-solved.proj.pelvis.y),compression=clamp(1-h/Math.max(1,skel.torsoLen),0,.45),twist=Math.abs(pose.chestTwist||0);
 // Broad shadow ribbon on the far side, highlight broad rather than a stripe.
 c.save();c.fillStyle=dark;c.globalAlpha=.34;c.fill(path([...r.slice().reverse(),...r.map((p,i)=>mid(p,l[i],.24+(1-i/4)*.10))]));
 c.fillStyle=high;c.globalAlpha=.105;c.fill(path([...l.map((p,i)=>mid(p,r[i],.12)).reverse(),...l.map((p,i)=>mid(p,r[i],.41))]));
 // Fold wedges originate at compressed waist and sleeve connection; vanish when straight.
 const bend=clamp(compression*1.8+Math.abs(pose.chestLeanX||0)*1.7+twist*.55,0,1);
 if(bend>.08){c.fillStyle=dark;c.globalAlpha=.18+bend*.28;for(let i=0;i<2;i++){const a=mid(l[0],r[0],.18+i*.48),b=mid(l[1],r[1],.30+i*.23),e=[b[0]+(i?1:-1)*bend*7,b[1]+4*bend];const p=new Path2D();p.moveTo(...a);p.quadraticCurveTo(...[b[0]-5,b[1]+4],...b);p.quadraticCurveTo(...e,...a);p.closePath();c.fill(p);}}
 const sh=pose.shoulderLiftL||pose.shoulderLiftR||0;
 if(Math.abs(sh)>2){c.fillStyle=dark;c.globalAlpha=clamp(Math.abs(sh)/24,.10,.28);const side=sh<0?l:r,a=side[3],b=mid(l[2],r[2],sh<0?.30:.70);c.fill(path([a,b,[b[0]+sh*.22,b[1]+5],side[2]]));}
 c.restore();
}
function segBasis2D(a, b, fallback = [0, 1]) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  if (len < 1e-3) return { u: fallback, n: [-fallback[1], fallback[0]], len: 0 };
  const u = [dx / len, dy / len];
  return { u, n: [-u[1], u[0]], len };
}

function drawTaperedFragment(c, a, b, rA, rB, fill, stroke = INK, w = 4.4) {
  const { u, n } = segBasis2D(a, b, [0, 1]);
  const aP = [a[0] + n[0] * rA, a[1] + n[1] * rA];
  const aN = [a[0] - n[0] * rA, a[1] - n[1] * rA];
  const bP = [b[0] + n[0] * rB, b[1] + n[1] * rB];
  const bN = [b[0] - n[0] * rB, b[1] - n[1] * rB];
  const capA = [a[0] - u[0] * rA * 0.72, a[1] - u[1] * rA * 0.72];
  const capB = [b[0] + u[0] * rB * 0.62, b[1] + u[1] * rB * 0.62];
  const p = new Path2D();
  p.moveTo(aP[0], aP[1]);
  p.lineTo(bP[0], bP[1]);
  p.quadraticCurveTo(capB[0], capB[1], bN[0], bN[1]);
  p.lineTo(aN[0], aN[1]);
  p.quadraticCurveTo(capA[0], capA[1], aP[0], aP[1]);
  p.closePath();
  c.fillStyle = fill;
  c.fill(p);
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.lineJoin = 'round';
    c.stroke(p);
  }
}

/**
 * Draw a crisp V3-style short sleeve with a clean slightly-curved cuff hem (no bulbous round cap!).
 */
function drawShortSleeve(c, sh, el, rSh, rCuff, fill, stroke = INK, w = 4.2) {
  const { u, n, len } = segBasis2D(sh, el, [0, 1]);
  const cuffPos = [sh[0] + u[0] * len * 0.52, sh[1] + u[1] * len * 0.52];
  const shP = [sh[0] + n[0] * rSh, sh[1] + n[1] * rSh];
  const shN = [sh[0] - n[0] * rSh, sh[1] - n[1] * rSh];
  const cfP = [cuffPos[0] + n[0] * rCuff, cuffPos[1] + n[1] * rCuff];
  const cfN = [cuffPos[0] - n[0] * rCuff, cuffPos[1] - n[1] * rCuff];
  const capSh = [sh[0] - u[0] * rSh * 0.65, sh[1] - u[1] * rSh * 0.65];
  const cfMid = [cuffPos[0] + u[0] * 2.5, cuffPos[1] + u[1] * 2.5];
  const p = new Path2D();
  p.moveTo(shP[0], shP[1]);
  p.lineTo(cfP[0], cfP[1]);
  p.quadraticCurveTo(cfMid[0], cfMid[1], cfN[0], cfN[1]);
  p.lineTo(shN[0], shN[1]);
  p.quadraticCurveTo(capSh[0], capSh[1], shP[0], shP[1]);
  p.closePath();
  c.fillStyle = fill;
  c.fill(p);
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.lineJoin = 'round';
    c.stroke(p);
  }
}

/**
 * Draw a seamless 2-segment organic cartoon arm (shoulder -> elbow -> wrist) with NO black seam ring
 * cutting across the elbow joint. Used whenever upperArm and forearm are not split by the torso in Z.
 */
function drawUnifiedArm(c, sh, el, ha, rSh, rEl, rHa, fill, stroke = INK, w = 4.3) {
  const b1 = segBasis2D(sh, el, [0, 1]);
  const b2 = segBasis2D(el, ha, b1.u);
  const dot = b1.u[0] * b2.u[0] + b1.u[1] * b2.u[1];
  // When forearm folds back tightly in front of upper arm in 2D projection, paint layered capsules
  // (upperArm -> forearm) so the outline never creates an inner bow-tie self-intersection!
  if (dot < -0.25) {
    drawTaperedFragment(c, sh, el, rSh, rEl, fill, stroke, w);
    drawTaperedFragment(c, el, ha, rEl * 0.96, rHa, fill, stroke, w);
    return;
  }
  const shP = [sh[0] + b1.n[0] * rSh, sh[1] + b1.n[1] * rSh];
  const shN = [sh[0] - b1.n[0] * rSh, sh[1] - b1.n[1] * rSh];
  const el1P = [el[0] + b1.n[0] * rEl, el[1] + b1.n[1] * rEl];
  const el1N = [el[0] - b1.n[0] * rEl, el[1] - b1.n[1] * rEl];
  const el2P = [el[0] + b2.n[0] * rEl, el[1] + b2.n[1] * rEl];
  const el2N = [el[0] - b2.n[0] * rEl, el[1] - b2.n[1] * rEl];
  const haP = [ha[0] + b2.n[0] * rHa, ha[1] + b2.n[1] * rHa];
  const haN = [ha[0] - b2.n[0] * rHa, ha[1] - b2.n[1] * rHa];
  const capSh = [sh[0] - b1.u[0] * rSh * 0.72, sh[1] - b1.u[1] * rSh * 0.72];
  const capHa = [ha[0] + b2.u[0] * rHa * 0.45, ha[1] + b2.u[1] * rHa * 0.45];

  // Smooth elbow midpoint normals for outer bend (avoids self-intersection on tight flexion)
  const cross = b1.u[0] * b2.u[1] - b1.u[1] * b2.u[0];
  const avgP = [(el1P[0] + el2P[0]) * 0.5, (el1P[1] + el2P[1]) * 0.5];
  const avgN = [(el1N[0] + el2N[0]) * 0.5, (el1N[1] + el2N[1]) * 0.5];

  const p = new Path2D();
  p.moveTo(shP[0], shP[1]);
  if (cross < -0.15) {
    // +n side is the outer elbow bend
    p.lineTo(el1P[0], el1P[1]);
    p.quadraticCurveTo(el[0] + (b1.n[0] + b2.n[0]) * 0.65 * rEl, el[1] + (b1.n[1] + b2.n[1]) * 0.65 * rEl, el2P[0], el2P[1]);
  } else {
    p.quadraticCurveTo(avgP[0], avgP[1], el2P[0], el2P[1]);
  }
  p.lineTo(haP[0], haP[1]);
  p.quadraticCurveTo(capHa[0], capHa[1], haN[0], haN[1]);
  p.lineTo(el2N[0], el2N[1]);
  if (cross > 0.15) {
    // -n side is the outer elbow bend
    p.quadraticCurveTo(el[0] - (b1.n[0] + b2.n[0]) * 0.65 * rEl, el[1] - (b1.n[1] + b2.n[1]) * 0.65 * rEl, el1N[0], el1N[1]);
  } else {
    p.quadraticCurveTo(avgN[0], avgN[1], el1N[0], el1N[1]);
  }
  p.lineTo(shN[0], shN[1]);
  p.quadraticCurveTo(capSh[0], capSh[1], shP[0], shP[1]);
  p.closePath();

  c.fillStyle = fill;
  c.fill(p);
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.lineJoin = 'round';
    c.stroke(p);
  }
}

/**
 * Create a reusable 3D->2D character rig instance (body hierarchy + Phase A head proxy).
 */
export function createBodyRig3D(spec, index = 0) {
  const skel = computeSkeleton(spec, index);
  const headProxy = buildHeadProxy3D(spec, index);
  // side = -1 is anatomical RIGHT hand (screen-left in front view); side = +1 is anatomical LEFT hand
  const handRigL = createHandRig3D(spec, index, 'right');
  const handRigR = createHandRig3D(spec, index, 'left');
  return { spec, index, skel, headProxy, handRigL, handRigR };
}

/**
 * Solve the full hierarchical 3D XYZ skeleton, anatomical 3D arm/leg IK, grounded feet,
 * 3D object grip anchor, and Phase A 3D head proxy, then project all joints to 2D.
 *
 * Coordinate convention (in rig px, Y up from floor y=0, +Z toward camera):
 *   bodyYaw = 0 faces +Z (camera); +PI/2 faces +X (screen right); PI faces -Z (away).
 */
// Actual shoe geometry shared with the renderer and constraints, in rig units.
// Foot support is the lower face; ankle is not a surrogate for contact.
export function shoeGeometry(skel,ankle,toe,roll=0){
 const half=clamp(skel.calfW*.45,7,14),heel=-13,tip=23,sole=-10;
 const right=new V(toe.z,0,-toe.x),cs=Math.cos(roll),sn=Math.sin(roll);
 const at=(x,y,z)=>ankle.clone().addScaledVector(right,x).addScaledVector(toe,z*cs+y*sn).add(new V(0,y*cs-z*sn,0));
 const soleVertices=[at(-half,sole,heel),at(half,sole,heel),at(half,sole,tip),at(-half,sole,tip)];
 const top=[at(-half*.79,8,heel+3),at(half*.79,8,heel+3),at(half*.95,-1,tip-2),at(-half*.95,-1,tip-2)];
 return {soleVertices,top,heel,tip,half,roll};
}
// Rounded sneaker profile, shared by drawing and support measurement. No third-party marks.
// Articulated heel-strike -> flat stance -> metatarsal roll / toe-off + shin-aligned ankle collar.
export function sneakerGeometry(skel,ankle,toe,roll=0,shinDir=null){
 const half=clamp(skel.calfW*.45,7,14),heel=-13,tip=23,sole=-10,cs=Math.cos(roll),sn=Math.sin(roll),right=new V(toe.z,0,-toe.x);
 const plan=[[-.54,-13],[.54,-13],[.88,-10],[1,-3],[.99,7],[.88,15],[.65,21],[.32,23],[-.32,23],[-.65,21],[-.88,15],[-.99,7],[-1,-3],[-.88,-10]];
 const sm=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
 const at=(x,y,z)=>{
  // Metatarsal roll on toe-off (roll>0): smoothly flexes forefoot across z in [8.5, 23] while keeping heel/toe reference exact.
  const flex=roll>0?sn*Math.max(0,tip-z)*sm((z-8.5)/14.5)*.94:0;
  // Subtle upper toe-spring rocker during heel strike (roll<0) without altering the ground heel contact.
  const rocker=roll<0&&y>sole+.5?Math.abs(sn)*1.4*sm((z-6)/17):0;
  return ankle.clone().addScaledVector(right,x).addScaledVector(toe,z*cs+y*sn).add(new V(0,y*cs-z*sn-flex+rocker,0));
 };
 const height=z=>z<-4?9.2:z<4?lerp(9.2,11.2,(z+4)/8):z<15?lerp(11.2,2.2,(z-4)/11):lerp(2.2,-1,(z-15)/8);
 const ring=(sx,y,zIn=0)=>plan.map(([x,z])=>at(x*half*sx,typeof y==='function'?y(z):y,z+zIn*(z<0?1:-1)));
 const soleVertices=ring(1,sole),mid=ring(1,-6.4),upper=ring(.96,-4.4,.5),top=ring(.73,height,2);
 const bands=[soleVertices,mid,upper,top];
 const surfaces=[];for(let j=0;j<bands.length-1;j++){const a=bands[j],q=bands[j+1];for(let i=0;i<plan.length;i++){const k=(i+1)%plan.length;surfaces.push({points:[a[i],a[k],q[k],q[i]],layer:j});}}
 // Articulated ankle-to-collar (tobillo-caña) ring follows shinDir so shin/trouser cuff never leaves a gap!
 const shinAxis=(shinDir&&shinDir.lengthSq()>1e-6)?shinDir.clone().normalize():new V(0,1,0);
 const collarCenter=ankle.clone().addScaledVector(shinAxis,6.6);
 const collarRight=right.clone().addScaledVector(shinAxis,-right.dot(shinAxis));
 if(collarRight.lengthSq()<1e-6)collarRight.set(1,0,0);else collarRight.normalize();
 const collarFwd=new V().crossVectors(shinAxis,collarRight).normalize();
 const collarR=clamp(skel.calfW*.33,4.8,9.6);
 const makeCollar=(lift,rMul=1)=>{
  const cc=ankle.clone().addScaledVector(shinAxis,lift),ring=[];
  for(let i=0;i<8;i++){const a=i*Math.PI/4;ring.push(cc.clone().addScaledVector(collarRight,Math.cos(a)*collarR*rMul).addScaledVector(collarFwd,Math.sin(a)*collarR*rMul*.92));}
  return ring;
 };
 const collarRing=makeCollar(6.6,1);
 const bootShaftRings=[collarRing,makeCollar(14.0,1.06),makeCollar(21.0,1.12)];
 const bootShaftSurfaces=[];
 for(let b=0;b<bootShaftRings.length-1;b++){
  const r0=bootShaftRings[b],r1=bootShaftRings[b+1];
  for(let i=0;i<8;i++){const k=(i+1)%8;bootShaftSurfaces.push({points:[r0[i],r0[k],r1[k],r1[i]],layer:4});}
 }
 const center=at(0,9.2,-1);for(let i=0;i<top.length;i++)surfaces.push({points:[top[i],top[(i+1)%top.length],center],layer:3});
 const detail={laces:[-1,3,7,11].map(z=>[at(-half*.42,height(z)+1.0,z),at(half*.42,height(z)+1.0,z+1)]),
  tongue:[at(-half*.36,11.2,-5),at(half*.36,11.2,-5),at(half*.40,height(8)+.8,8),at(-half*.40,height(8)+.8,8)],
  toeCap:[at(-half*.67,height(14)+.3,14),at(0,height(17)+1,17),at(half*.67,height(14)+.3,14)],
  metatarsalCrease:[at(-half*.82,height(11)+.4,11),at(0,height(12)+.8,12),at(half*.82,height(11)+.4,11)],
  sockRim:collarRing,
  bootShaft:bootShaftSurfaces,
  bootCuff:bootShaftRings[2],
  sandalStraps:[
   [at(-half*.94,-4.2,9),at(half*.94,-4.2,9),at(half*.86,height(13)+.5,14),at(-half*.86,height(13)+.5,14)],
   [at(-half*.88,-2.5,-2),at(half*.88,-2.5,-2),at(half*.80,height(3)+.4,4),at(-half*.80,height(3)+.4,4)]
  ],
  side:[],
  heel:[at(-half*.40,8.2,-11),at(half*.40,8.2,-11),at(half*.55,-4,-12),at(-half*.55,-4,-12)]};
 for(const side of [-1,1]){const sx=side*half;detail.side.push({side,points:[at(sx*.91,-3,-10),at(sx*.77,5,-5),at(sx*.77,3,7),at(sx*.94,-3,12),at(sx*.95,-3,1)]});}
 const contactPhase=roll<-.04?'heelStrike':roll>.04?'toeOff':'flatStance';
 return {soleVertices,mid,upper,top,collarRing,surfaces,detail,heel,tip,half,roll,right,contactPhase,heelY:soleVertices[0].y,metatarsalY:soleVertices[5].y,toeY:soleVertices[7].y};
}
export function ankleForSole(skel,roll=0){
 const z=roll>=0?23:-13,sole=-10,cs=Math.cos(roll),sn=Math.sin(roll);
 return {lift:z*sn-sole*cs,pivot:z-(z*cs+sole*sn)};
}
function hullXZ(points){
 const sorted=points.map(v=>[v.x,v.z]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 const h=[];for(const q of sorted){while(h.length>1&&cross(h.at(-2),h.at(-1),q)<=0)h.pop();h.push(q);}
 const k=h.length;for(let j=sorted.length-2;j>=0;j--){const q=sorted[j];while(h.length>k&&cross(h.at(-2),h.at(-1),q)<=0)h.pop();h.push(q);}if(h.length>1)h.pop();return h;
}
function nearestSupport(p,h){
 if(!h.length)return {point:[p.x,p.z],distance:0};
 let inside=h.length>2,best=h[0],dist=Infinity;
 for(let i=0;i<h.length;i++){const a=h[i],b=h[(i+1)%h.length],dx=b[0]-a[0],dz=b[1]-a[1];if(dx*(p.z-a[1])-dz*(p.x-a[0])<-.0001)inside=false;const u=clamp(((p.x-a[0])*dx+(p.z-a[1])*dz)/Math.max(1e-8,dx*dx+dz*dz),0,1),q=[a[0]+dx*u,a[1]+dz*u],d=Math.hypot(q[0]-p.x,q[1]-p.z);if(d<dist){dist=d;best=q;}}
 return inside?{point:[p.x,p.z],distance:0}:{point:best,distance:dist};
}
function supportAndMass(pelvis,spineMid,collar,headCenter,arms,legs,skel,pose){
 // Approximate normalized cartoon segment masses, not anthropometric measurements.
 const entries=[[pelvis,.14],[spineMid.clone().lerp(collar,.25),.33],[headCenter,.16]];
 for(const a of arms){entries.push([a.shoulder.clone().lerp(a.elbow,.45),.028],[a.elbow.clone().lerp(a.hand,.43),.018],[a.hand,.009]);}
 for(const a of legs){entries.push([a.hip.clone().lerp(a.knee,.43),.095],[a.knee.clone().lerp(a.ankle,.43),.043],[a.ankle,.012]);}
 const mass=entries.reduce((n,e)=>n+e[1],0),com=new V();for(const [v,m] of entries)com.addScaledVector(v,m/mass);
 const pts=[],feet=legs.map((a,i)=>{const grounded=pose.groundedFeet?.[i]===true;const mesh=(pose.wardrobeV4?sneakerGeometry:shoeGeometry)(skel,a.ankle,a.toeDir,i===0?pose.leftFootRoll||0:pose.rightFootRoll||0),min=Math.min(...mesh.soleVertices.map(v=>v.y));
 if(grounded)pts.push(...mesh.soleVertices.filter(v=>v.y<=min+.9));
 return {grounded,min,vertices:mesh.soleVertices.map(v=>v.toArray())};});
 const hull=hullXZ(pts),near=nearestSupport(com,hull),center=new V();for(const p of pts)center.add(p);if(pts.length)center.divideScalar(pts.length);
 return {com:com.toArray(),support:hull,distance:near.distance,nearest:near.point,center:center.toArray(),feet};
}
export function solveBodyRig3D(actorRig, pose = {}, camOpts = {}) {
  const { spec, skel, headProxy } = actorRig;
  const originalPose=pose,anatomy=pose.anatomy;
  const obstacles=[];
  const jointOptions=(side,leg)=>({
    limits:anatomy.limits,dt:anatomy.dt,
    previous:anatomy.previous?.[leg?'legs':'arms']?.[side<0?'left':'right']?.joint?.angles
  });
  if(anatomy){
    // Reach assistance is expressed in ribcage space, not in screen pixels.
    const invYaw=new Quaternion().setFromAxisAngle(new V(0,1,0),-(pose.bodyYaw||0));
    const support=new V();let twistAssist=0;
    for(const [slot,side] of [['left',-1],['right',1]]){
      const prop=pose[slot+'HandOpts']?.propSolid;
      const target=prop?gripFrame(side<0?actorRig.handRigL:actorRig.handRigR,prop,true).pin.applyQuaternion(invYaw):
        pose[slot+'HandTarget']?new V(...pose[slot+'HandTarget']):null;
      if(!target)continue;
      const delta=target.sub(new V(side*skel.shoulderHalf,skel.legSpan+.85*skel.torsoLen,0));
      const excess=delta.length()/(skel.upperArmLen+skel.lowerArmLen)-.92;
      const dirN=delta.lengthSq()>1e-6?delta.clone().normalize():new V(0,-1,0);
      support.addScaledVector(dirN,clamp(excess,0,.5));
      // Natural torso counter-twist when reaching far across or behind the body!
      if(excess>0.05)twistAssist+=clamp(-side*dirN.z*excess*.35,-.20,.20);
    }
    const prior=anatomy.previous?.pose;
    const adjust=(key,n,max)=>{
      const v=clamp((pose[key]||0)+n,-max,max),step=1.2*clamp(anatomy.dt??1/24,0,.1);
      return prior?clamp(v,prior[key]-step,prior[key]+step):v;
    };
    pose={...pose,chestLeanX:adjust('chestLeanX',support.x*.19,.28),
      chestLeanZ:adjust('chestLeanZ',support.z*.24,.4),
      lumbarPitch:adjust('lumbarPitch',support.z*.06,.23),
      chestTwist:adjust('chestTwist',twistAssist,.52),lumbarBend:adjust('lumbarBend',0,.22),
      shoulderLiftL:clamp(pose.shoulderLiftL||0,-9,13),shoulderLiftR:clamp(pose.shoulderLiftR||0,-9,13)};
  }
  const camera = createCamera2D(camOpts);

  const {
    bodyYaw = 0,
    bodyPitch = 0,            // optional full-body pitch (lie / fall / faint)
    bodyRoll = 0,             // optional full-body lateral roll (fall / faint)
    airborne = false,         // jump airborne phase: skip standing floor balance clamp
    kneeFlare = 0.14,         // outward knee pole flare (0.58 for motorcycle straddle)
    vehicleMount = null,      // optional visual mount: { type: 'motorcycle'|'car', steer: number }
    pelvisOffset = [0, 0, 0], // local [x, y, z]
    pelvisTwist = 0,
    leftToeYaw = 0,
    rightToeYaw = 0,
    pelvisTilt = 0,
    lumbarPitch = 0,
    shoulderLiftL = 0,
    shoulderLiftR = 0,
    lumbarBend = 0,           // forward/lateral bend
    chestTwist = 0,           // additional yaw of chest relative to pelvis
    chestLeanX = 0,           // lateral torso lean
    chestLeanZ = 0,           // forward/back torso pitch
    headYaw = 0,              // relative to chest
    headPitch = 0,
    headRoll = 0,
    jawOpen = 0,
    viseme = 'closed',
    expression = 'neutral',
    smile = 0,
    blink = 0,
    squint = 0,
    gazeX = 0,
    gazeY = 0,
    browRaiseL = 0,
    browRaiseR = 0,
    speaking = false,
    leftHandTarget = null,    // actor-local [x, y, z] relative to pelvis-centered floor frame, or null for rest
    rightHandTarget = null,
    leftGesture = 'relaxed',
    rightGesture = 'relaxed',
    leftFootTarget = null,    // actor-local [x, y, z] (y=0 grounded)
    rightFootTarget = null,
    propGlass = null,         // { hand: 'left'|'right', localPos: [x,y,z], tilt: number }
    propPhone = null,         // { hand: 'left'|'right', localPos: [x,y,z], tilt?: number, yaw?: number }
    propPlate = null,         // { hand: 'left'|'right', localPos: [x,y,z], radius?: number }
    propGeneric = null,       // { id: string, hand: 'left'|'right', localPos: [x,y,z], tilt?: number }
    propGeneric2 = null,      // optional second hand prop for true simultaneous dual-hand holding
    leftHandOpts = null,      // optional semantic hand-rig overrides (poseTo, blend, wristDofs, fingerOverrides, propSolid, palmHintLocal)
    rightHandOpts = null
  } = pose;

  const hipHeight = skel.footY - skel.hipY; // ~170..195 rig px above floor
  const lumbarLen = skel.torsoLen * 0.46;
  const chestLen = skel.torsoLen * 0.54;
  const neckLen = skel.neckLength;
  const headOffUp = 57 * skel.headScale * 0.96;

  // Actor root orientation (full 3D quaternion; pitch/roll pivot cleanly at floor cushion height when reclining)
  const reclining = Math.abs(bodyPitch) > 1e-4 || Math.abs(bodyRoll) > 1e-4;
  const pivotY = reclining ? 26 : 0;
  const rootQuat = new Quaternion().setFromEuler(new Euler(0, bodyYaw, 0, 'YXZ'))
    .multiply(new Quaternion().setFromEuler(new Euler(bodyPitch, 0, bodyRoll, 'YXZ')));
  const toWorld = (localVec) => {
    if (!reclining) return localVec.clone().applyQuaternion(rootQuat);
    const v = localVec.clone();
    v.y -= pivotY;
    v.applyQuaternion(rootQuat);
    v.y += pivotY;
    return v;
  };

  // 1. Hierarchical 3D Spine (pelvis -> lumbar -> thorax/collar -> neck -> headCenter)
  const pelvis = toWorld(new V(pelvisOffset[0], hipHeight + pelvisOffset[1], pelvisOffset[2]));
  const base=pose.baseV2===true;
  const pelvisQuat=rootQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(0,pelvisTwist,pelvisTilt,'YXZ')));
  const lumbarQuat = (base?pelvisQuat:rootQuat).clone().multiply(new Quaternion().setFromEuler(new Euler(chestLeanZ * 0.45 + lumbarPitch, chestTwist * 0.35, -(lumbarBend + chestLeanX * 0.45), 'YXZ')));
  const spineMid = pelvis.clone().add(new V(0, lumbarLen, 0).applyQuaternion(lumbarQuat));

  const chestQuat = (base?lumbarQuat:rootQuat).clone().multiply(new Quaternion().setFromEuler(new Euler(base?chestLeanZ*.55:chestLeanZ,base?chestTwist*.65:chestTwist,base?-chestLeanX*.55:-(lumbarBend + chestLeanX),'YXZ')));
  const collar = spineMid.clone().add(new V(0, chestLen, 0).applyQuaternion(chestQuat));

  const neckQuat = chestQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(headPitch * 0.35, headYaw * 0.3, -headRoll * 0.3, 'YXZ')));
  const headBase = collar.clone().add(new V(0, neckLen, 0).applyQuaternion(neckQuat));
  const headCenter = headBase.clone().add(new V(0, headOffUp, 0).applyQuaternion(neckQuat));

  // Inner ribcage solid bounding box in chest-local space for real 3D elbow/forearm collision avoidance
  // (excludes the shoulder socket joint ball itself so we measure real ribcage penetration!)
  const torsoHalfW = Math.max(skel.chestHalf, skel.waistHalf) * 0.72;
  const torsoHalfD = (skel.profileChest + skel.profileBack) * 0.38;
  const torsoSolidLocal = {
    id: 'torso',
    min: [-torsoHalfW, -lumbarLen * 0.85, -torsoHalfD],
    max: [torsoHalfW, chestLen * 0.78, torsoHalfD]
  };
  const invChestQuat = chestQuat.clone().invert();

  // Semantic head contact: actual stylized head width, not a human-sized target.
  // Supports multi-anatomy semantic head reach: temples (handsOnHead), forehead (facepalm),
  // chin (think), and crown (scratch/exasperation) with palm-size offsets so hands never clip the skull.
  const headContacts={};
  const hqHead=new Quaternion().setFromEuler(new Euler(headPitch,bodyYaw+chestTwist+headYaw,-headRoll,'YXZ'));
  const addHeadContact=(slot,kind,weight)=>{
    const w=clamp(weight,0,1); if(w<=0)return;
    const m=headProxy.headM, scale=skel.headScale||1, side=slot==='left'?-1:1;
    const hr=slot==='left'?actorRig.handRigL:actorRig.handRigR;
    let normal,up,anchorLocal,pad=hr.palmThick*.62,handPose='open';
    if(kind==='forehead'){
      normal=new V(-side*.12,-.06,-1).normalize().applyQuaternion(hqHead);
      up=new V(-side*.14,.99,-.06).normalize().applyQuaternion(hqHead);
      anchorLocal=new V(side*m.rx*.12,18,m.rx*.96+3);
      pad=hr.palmThick*.82+2.5;
    }else if(kind==='chin'){
      normal=new V(-side*.24,.32,-.92).normalize().applyQuaternion(hqHead);
      up=new V(-side*.18,.94,.28).normalize().applyQuaternion(hqHead);
      anchorLocal=new V(side*m.rx*.18,-(m.hBot||46)*.78,m.rx*.84+4);
      pad=hr.palmThick*.78+2.0;handPose='pinch';
    }else if(kind==='crown'){
      normal=new V(-side*.45,-.84,-.28).normalize().applyQuaternion(hqHead);
      up=new V(-side*.62,.54,-.56).normalize().applyQuaternion(hqHead);
      anchorLocal=new V(side*m.rx*.54,(m.hTop||56)*.84,m.rx*.26);
      pad=hr.palmThick*.74+2.0;
    }else{
      normal=new V(-side*.94,0,-.22).normalize().applyQuaternion(hqHead);
      up=new V(-side*.13,.99,-.05).normalize().applyQuaternion(hqHead);
      anchorLocal=new V(side*(m.rx+8)*.99,14,10);
      pad=hr.palmThick*.62;
    }
    up.addScaledVector(normal,-up.dot(normal)).normalize();
    const q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(normal).normalize(),up,normal));
    const surface=anchorLocal.multiplyScalar(scale).applyQuaternion(hqHead).add(headCenter);
    const palm=surface.clone().addScaledVector(normal,-pad);
    const pin=palm.clone().addScaledVector(up,-hr.palmLen*.48);
    const prior=headContacts[slot];
    if(pose.blendHeadContacts&&prior){
      const total=prior.w+w,mix=w/total;
      headContacts[slot]={w:clamp(total,0,1),q:prior.q.clone().slerp(q,mix),pin:prior.pin.clone().lerp(pin,mix),palm:prior.palm.clone().lerp(palm,mix),normal:prior.normal.clone().lerp(normal,mix).normalize(),temple:prior.temple.clone().lerp(surface,mix),kind:mix<.5?prior.kind:kind,handPose};
    }else headContacts[slot]={w,q,pin,palm,normal,temple:surface,kind,handPose};
  };
  if(anatomy&&pose.headContactWeight>0){
    addHeadContact('left','temples',pose.headContactWeight);
    addHeadContact('right','temples',pose.headContactWeight);
  }
  if(anatomy&&pose.facepalmContact&&pose.facepalmContact.weight>0){
    addHeadContact(pose.facepalmContact.slot==='left'?'left':'right','forehead',pose.facepalmContact.weight);
  }
  if(anatomy&&pose.headReach&&pose.headReach.weight>0){
    const rk=pose.headReach.kind||'temples', rs=pose.headReach.slot||'both';
    if(rs==='both'||rs==='left')addHeadContact('left',rk,pose.headReach.weight);
    if(rs==='both'||rs==='right')addHeadContact('right',rk,pose.headReach.weight);
  }
  // 3D Head solid in chest-local space so non-contact free hands/forearms never clip through the skull.
  const headCenterLocal=headCenter.clone().sub(spineMid).applyQuaternion(invChestQuat);
  const headSafeR=(headProxy.headM?.rx||52)*(skel.headScale||1)*.90;
  const headCapsuleLocal=[
    headCenterLocal.clone().add(new V(0,-headSafeR*.22,0)),
    headCenterLocal.clone().add(new V(0,headSafeR*.28,0)),
    headSafeR*.86
  ];
  // 2. 3D Arms via spatial.js reach() solved in chest-local 3D space (full XYZ!)
  const shoulderYLocal = chestLen * 0.72;
  const shoulderX = skel.shoulderHalf * 0.94;
  const upperArmLen = skel.upperArmLen;
  const lowerArmLen = skel.lowerArmLen;

  // Optional 3D prop anchors (glass / phone / plate) in actor space!
  let glassAnchorWorld = null;
  if (propGlass) {
    const a = anchor({ id: 'glass', kind: 'grip', position: propGlass.localPos });
    glassAnchorWorld = toWorld(a.position);
  }
  const glassScale = Number.isFinite(propGlass?.scale) ? clamp(propGlass.scale, 0.3, 2.5) : 1;
  const glassRadPx = propGlass?.radius ?? 10.6;
  const glassHalfHPx = propGlass?.halfHeight ?? 17.5;
  let glassSolidWorld = glassAnchorWorld
    ? buildPropSolid3D('glass', glassAnchorWorld, rootQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(0, 0, -(propGlass.tilt || 0)))), {
        radius: glassRadPx * glassScale,
        halfHeight: glassHalfHPx * glassScale
      })
    : null;
  if (glassSolidWorld) {
    glassSolidWorld.meshData = buildFunctionalPropMeshData('glass', {
      color: propGlass?.color,
      state: propGlass?.state,
      radiusPx: glassRadPx,
      halfHeightPx: glassHalfHPx
    });
    glassSolidWorld.propScale = glassScale;
  }

  let phoneAnchorWorld = null, phoneSolidWorld = null;
  if (propPhone) {
    const a = anchor({ id: 'phone', kind: 'grip', position: propPhone.localPos });
    phoneAnchorWorld = toWorld(a.position);
    const sideSign = propPhone.hand === 'left' ? -1 : 1;
    let pq = rootQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(0, propPhone.yaw ?? (-sideSign * 1.05), -(propPhone.tilt || 0), 'YXZ')));
    if(anatomy){
      // Always aim the held phone naturally toward the actor's face/upper-chest within comfortable anatomical
      // wrist limits (prevents 103° snaps and +/-26° phoneRefit stuttering when lookAtScreen toggles off!).
      const aimMix=propPhone.lookAtScreen?1:clamp(propPhone.screenAim??0,0,1);
      const aimPoint=collar.clone().lerp(headCenter,.55+.45*aimMix);
      const n=aimPoint.sub(phoneAnchorWorld).normalize();
      const up=new V(0,1,0).applyQuaternion(rootQuat),right=up.clone().cross(n);
      if(right.lengthSq()<1e-5)right.set(1,0,0).applyQuaternion(rootQuat);right.normalize();
      const y=n.clone().cross(right).normalize();
      pq=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right,y,n));
    }
    phoneSolidWorld = buildPropSolid3D('phone', phoneAnchorWorld, pq);
  }

  let plateAnchorWorld = null;
  if (propPlate) {
    const a = anchor({ id: 'plate', kind: 'grip', position: propPlate.localPos });
    plateAnchorWorld = toWorld(a.position);
  }

  function buildGenericPropState(pg) {
    if (!pg || !pg.id || pg.id === 'none') return { anchorWorld: null, solidWorld: null, info: null };
    const info = resolvePropArchetype(pg.id);
    if (!info) return { anchorWorld: null, solidWorld: null, info: null };
    const a = anchor({ id: pg.id, kind: 'grip', position: pg.localPos });
    const anchorWorld = toWorld(a.position);
    const sideSign = pg.hand === 'left' ? -1 : 1;
    const isBag = !!civilianGrips[pg.id]?.bagHandle;
    const yawOff = isBag ? (pg.yaw ?? 0) : (pg.yaw ?? (-sideSign * 0.45));
    const gq = civilianGrips[pg.id]?.sheetEdge
      ?rootQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(pg.reading?(pg.readingPitch??.4):1.40,0,-(pg.tilt||0),'YXZ')))
      :rootQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(0, yawOff, -(pg.tilt || 0), 'YXZ')));
    const solidWorld = anatomy && civilianGrips[pg.id]
      ? civilianSolid(pg.id, anchorWorld, gq, 0, pg)
      : buildPropSolid3D(info.solidKind, anchorWorld, gq, { radius: info.radius, halfHeight: info.halfHeight });
    return { anchorWorld, solidWorld, info };
  }
  const gen1 = buildGenericPropState(propGeneric);
  let genericAnchorWorld = gen1.anchorWorld, genericSolidWorld = gen1.solidWorld, genericInfo = gen1.info;
  const gen2 = buildGenericPropState(propGeneric2);
  let generic2AnchorWorld = gen2.anchorWorld, generic2SolidWorld = gen2.solidWorld, generic2Info = gen2.info;

  // Guitar is a single rigid instrument with distinct string and fret anchors.
  // The right hand strums; the left hand grips the fretboard. No stretching the model.
  let guitarBinding=null;
  if(anatomy&&propGeneric?.id==='guitar'){
    const q=rootQuat.clone().multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),.18));
    const fit=propGeneric.guitarFit||({japosai:{x:-12,y:12,z:10,fret:55},ciwa:{x:-12,y:12,z:0,fret:55},chris:{x:12,y:12,z:0,fret:55}}[spec.id]||{}),y=skel.legSpan+pelvisOffset[1]+skel.torsoLen*.42+(fit.y||0);
    const origin=toWorld(new V(-6+(fit.x||0),y,Math.max(38,skel.profileChest+23+(fit.z||0))));
    const P=(x,y,z=0)=>new V(x,y,z).applyQuaternion(q).add(origin);
    const fret=P(fit.fret??45,0,2),sound=P(-16,4+5*Math.sin((propGeneric.tilt||0)*25),4);
    const neckSolid=buildPropSolid3D('guitar',fret,q,{radius:4.6,halfHeight:14});
    const forward=new V(0,0,-1).applyQuaternion(q),down=new V(.12,-.99,0).normalize().applyQuaternion(q);
    const pickQ=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(down.clone().cross(forward).normalize(),down,forward));
    const pick=solveHandRig3D(actorRig.handRigL,{pose:'pinch',wristPos:new V(),frameQuat:pickQ},camera);
    const pickPin=sound.clone().sub(pick.fingers.index.jointsWorld[3]);
    guitarBinding={q,origin,P,fret,sound,neckSolid,pickQ,pickPin};
    genericAnchorWorld=origin;
  }
  let disableSheetSupport=false;
  function solveArm3D(side, localTargetArr, gesture) {
    // side = -1 is character's anatomical RIGHT (screen-left in front view); +1 is character's LEFT
    const slotKey = side < 0 ? 'left' : 'right';
    const isGlassHand = propGlass && propGlass.hand === slotKey;
    const isPhoneHand = propPhone && propPhone.hand === slotKey;
    const isPlateHand = propPlate && propPlate.hand === slotKey;
    const isGenericHand = !guitarBinding&&propGeneric && genericAnchorWorld && propGeneric.hand === slotKey;
    const isGeneric2Hand = !guitarBinding&&propGeneric2 && generic2AnchorWorld && propGeneric2.hand === slotKey;
    const sheetSupport=!disableSheetSupport&&((propGeneric?.supportHand===slotKey&&genericSolidWorld?.propType==='sheetEdge')?genericSolidWorld:(propGeneric2?.supportHand===slotKey&&generic2SolidWorld?.propType==='sheetEdge')?generic2SolidWorld:null);
    const shLocal = new V(side * shoulderX, shoulderYLocal+(side<0?shoulderLiftL:shoulderLiftR), 0);
    let shWorld = spineMid.clone().add(shLocal.clone().applyQuaternion(chestQuat));

    let goalWorld;
    const solid=(guitarBinding&&side>0?guitarBinding.neckSolid:null)||(side<0?leftHandOpts:rightHandOpts)?.propSolid||(isGlassHand?glassSolidWorld:isPhoneHand?phoneSolidWorld:isGenericHand?genericSolidWorld:isGeneric2Hand?generic2SolidWorld:sheetSupport);
    if (solid) {
      goalWorld=gripFrame(side<0?actorRig.handRigL:actorRig.handRigR,solid,!!anatomy).pin;
    } else if(guitarBinding&&side<0){goalWorld=guitarBinding.pickPin.clone();
    } else if (isPlateHand && plateAnchorWorld) {
      goalWorld = plateAnchorWorld.clone().add(new V(0, -10, -10).applyQuaternion(rootQuat));
    } else if (localTargetArr) {
      goalWorld = toWorld(new V(...localTargetArr));
    } else {
      // Natural relaxed hanging arm in 3D chest-local coordinates (clears ribcage/belly on stocky builds too)
      const restX = Math.max(shoulderX + 12, torsoHalfW + skel.upperArmW * 0.38 + 4);
      const restLocal = new V(side * restX, shoulderYLocal - (upperArmLen + lowerArmLen) * 0.86, 10);
      goalWorld = spineMid.clone().add(restLocal.applyQuaternion(chestQuat));
    }

    const headContact=headContacts[slotKey]; if(headContact&&!solid)goalWorld.lerp(headContact.pin,headContact.w);
    // Solve in chest-local 3D coordinates so elbow pole & torso clearance are 100% view-independent!
    const goalLocal = goalWorld.clone().sub(spineMid).applyQuaternion(invChestQuat);
    // Keep non-contact free hand targets outside the 3D head volume so hands never pass through the head.
    if(anatomy&&!solid&&!headContact){
      const relH=goalLocal.clone().sub(headCenterLocal);
      const minHeadDist=headSafeR+skel.upperArmW*.38+6;
      const distH=relH.length();
      if(distH<minHeadDist){
        if(distH<1e-3)relH.set(side*.6,0,1);
        else{relH.z=Math.max(relH.z,headSafeR*.35);relH.x+=side*4;}
        goalLocal.copy(headCenterLocal).addScaledVector(relH.normalize(),minHeadDist);
      }
    }
    // Clavicle glide when a target exceeds the comfortable reach radius.
    if(base&&!anatomy){const delta=goalLocal.clone().sub(shLocal),lag=Math.max(0,delta.length()-(upperArmLen+lowerArmLen)*.88),amount=Math.min((upperArmLen+lowerArmLen)*.085,lag*.64);if(amount>0){const offset=delta.normalize().multiplyScalar(amount);offset.x=clamp(offset.x,-10,10);offset.y=clamp(offset.y,-6,13);offset.z=clamp(offset.z,-7,13);shLocal.add(offset);shWorld=spineMid.clone().add(shLocal.clone().applyQuaternion(chestQuat));}}
    const armRadius = skel.upperArmW * 0.38;

    // Candidate anatomical 3D elbow poles (downward-outward-backward in chest-local space)
    let best = null;
    if(anatomy){
      const slot=side<0?'left':'right',opts=side<0?leftHandOpts:rightHandOpts;
      // Anatomical 3D Scapular Girdle (sternoclavicular elevation + protraction/retraction) calibrated per anatomy:
      // couples scapulohumeral rhythm, reach extension, semantic head reach, and Anime V1 shoulder thrust
      // while preserving clavicle bone geometry and preventing mesh2 sleeve collapse on stocky builds.
      const isKid=spec.age==='kid'||spec.id==='ciwa';
      const isElder=spec.age==='elder'||spec.id==='yeya';
      const isHeavy=skel.bellyHalf>skel.chestHalf*1.04||spec.build==='heavy'||spec.build==='obese'||spec.id==='japosai';
      const anatomyClass=isKid?'kid':isElder?'elder':isHeavy?'heavy':'standard';
      const maxElevDeg=isKid?28:isElder?19:isHeavy?21:25;
      const maxProtractDeg=isHeavy?18:24;
      const maxRetractDeg=isHeavy?11:15;
      const clavRootX=side*skel.neckWidth*.28;
      const clavRoot=new V(clavRootX,shoulderYLocal+(side<0?shoulderLiftL:shoulderLiftR)*.35,0);
      const clavLen=Math.max(14,Math.abs(shLocal.x-clavRootX));
      const dRaw=goalLocal.clone().sub(shLocal),armSpan=upperArmLen+lowerArmLen;
      const extension=dRaw.length()/armSpan;
      const dDir=dRaw.lengthSq()>1e-6?dRaw.clone().normalize():new V(0,-1,0);
      const humeralUp=clamp((dRaw.y+armSpan*.12)/armSpan,0,1);
      const reachFactor=clamp((extension-.78)/.28,0,1);
      const crossForward=clamp(dDir.z*reachFactor*1.2+(side*dDir.x<0?Math.abs(dDir.x)*reachFactor*.7:0),-.6,1);
      const thrust=side<0?pose.clavicleThrustL:pose.clavicleThrustR;
      const liftDeg=clamp((side<0?shoulderLiftL:shoulderLiftR)*1.1,-8,14);
      let elevDeg=humeralUp*12+reachFactor*Math.max(0,dDir.y)*9+liftDeg*.6+(thrust?.elevDeg||0);
      let protractDeg=crossForward*14+(thrust?.protractDeg||0);
      if(headContact){
        const hcElev=headContact.kind==='crown'?22:headContact.kind==='forehead'?15:headContact.kind==='chin'?9:18;
        const hcPro=headContact.kind==='forehead'||headContact.kind==='chin'?14:6;
        elevDeg=Math.max(elevDeg,headContact.w*hcElev);
        protractDeg+=headContact.w*hcPro;
      }
      elevDeg=clamp(elevDeg,-8,maxElevDeg);
      protractDeg=clamp(protractDeg,-maxRetractDeg,maxProtractDeg);
      const eRad=elevDeg*Math.PI/180, pRad=protractDeg*Math.PI/180;
      const shSolved=new V(
        clavRoot.x+side*clavLen*Math.cos(eRad)*Math.cos(pRad),
        clavRoot.y+clavLen*Math.sin(eRad),
        clavRoot.z+clavLen*Math.cos(eRad)*Math.sin(pRad)
      );
      // Bounded acromial glide for semantic head reach (preserves exact clavicle telemetry & cartoon9 head contact reach)
      const acromial=new V();
      if(headContact){
        acromial.set(side*headContact.w*(isHeavy?4.5:3.5),headContact.w*(headContact.kind==='chin'?3:5.5),headContact.w*(headContact.kind==='forehead'?3:1.5));
      }else if(extension>.80){
        acromial.copy(dDir).multiplyScalar(clamp((extension-.80)*26,0,7.5));
      }
      const clavicle=shSolved.clone().add(acromial).sub(shLocal);
      const old=anatomy.previous?.arms?.[slot]?.joint?.clavicle;
      const stride=90*clamp(anatomy.dt??1/24,0,.1);
      if(old)for(const k of ['x','y','z'])clavicle[k]=clamp(clavicle[k],old[k]-stride,old[k]+stride);
      shLocal.add(clavicle);
      shLocal.y=clamp(shLocal.y,shoulderYLocal-10,shoulderYLocal+22);
      shWorld=spineMid.clone().add(shLocal.clone().applyQuaternion(chestQuat));
      const scapularInfo={anatomyClass,clavicleLen:+clavLen.toFixed(3),boneLen:+shSolved.distanceTo(clavRoot).toFixed(3),boneLenError:+Math.abs(shSolved.distanceTo(clavRoot)-clavLen).toFixed(6),elevationDeg:+elevDeg.toFixed(2),protractionDeg:+protractDeg.toFixed(2)};
      const local=x=>x.clone().sub(spineMid).applyQuaternion(invChestQuat);
      const others=obstacles.map(([a,b,r])=>[local(a),local(b),r]);
      const gap=({joint,end})=>{
        const upper=shLocal.clone().lerp(joint,.30);
        let min=Math.min(clearance({position:upper,end:joint},armRadius,torsoSolidLocal),
          clearance({position:joint,end},armRadius,torsoSolidLocal));
        if(!solid&&!headContact){
          min=Math.min(min,capsuleGap([upper,joint,armRadius],headCapsuleLocal),
            capsuleGap([joint,end,armRadius],headCapsuleLocal));
        }
        for(const obstacle of others)min=Math.min(min,capsuleGap([upper,joint,armRadius],obstacle),
          capsuleGap([joint,end,armRadius],obstacle));
        return min;
      };
      // Smooth resting-hand weight (0..1) instead of a hard boolean cliff at 0.60*armLen.
      // Never feed a synthetic relaxedFrame as a shoulder-wrenching IK `grip` constraint —
      // that caused 40px+ elbow branch-snaps whenever a hand lowered past 60% of arm length!
      const dropRatio=(shLocal.y-goalLocal.y)/(upperArmLen+lowerArmLen);
      const restingWeight=(!solid&&!isPlateHand&&!opts?.frameQuat)?clamp((dropRatio-.52)/.20,0,1):0;
      const restingFree=restingWeight>.5;
      const requested=(guitarBinding&&side<0?guitarBinding.pickQ:null)??(headContact&&!solid?headContact.q:null)??opts?.frameQuat??(solid?gripFrame(side<0?actorRig.handRigL:actorRig.handRigR,solid,!!anatomy).q:null);
      best=solveLimb({start:shLocal,goal:goalLocal,lengths:[upperArmLen,lowerArmLen],side,gap,
        grip:requested?invChestQuat.clone().multiply(requested):null,options:{...jointOptions(side,false),...(opts?.positionPriority?{gripWeight:.012}:{})}});
      best.clavicle=clavicle;best.scapular=scapularInfo;best.restingFree=restingFree;best.restingWeight=restingWeight;
      best.base=chestQuat.clone().multiply(neutralPalm(best.lower,side));
    }else{
    const poleCandidates = [
      new V(side * 0.62, -1.15, -0.45),
      new V(side * 0.90, -0.95, -0.55),
      new V(side * 0.45, -1.25, -0.35),
      new V(side * 1.15, -0.60, -0.75)
    ];
    const ranked=[];
    for (const pole of poleCandidates) {
      const chain = reach(shLocal, goalLocal, pole, upperArmLen, lowerArmLen, 2.68);
      // Measure ribcage clearance starting past the shoulder socket ball (u>=0.25 on upperArm, full forearm)
      const upperOutside = {
        position: shLocal.clone().lerp(chain.joint, 0.25),
        end: chain.joint
      };
      const gap = Math.min(
        clearance(upperOutside, armRadius, torsoSolidLocal),
        clearance(chain.bones[1], armRadius, torsoSolidLocal)
      );
      // Prefer highest clearance from torso ribcage, natural downward elbow, and elbow not wider than outward hand
      const elbowDropBonus = clamp((shLocal.y - chain.joint.y) * 0.12, -10, 6);
      const inwardPenalty = Math.max(0, side * (shLocal.x - chain.joint.x)) * 0.9;
      const score = Math.min(gap, 12) * 3.0 + elbowDropBonus - Math.max(0, chain.joint.y - shLocal.y) * 1.8 - inwardPenalty;
      ranked.push({pole,score});
      if (!best || score > best.score) best = { ...chain, gap, score };
    }

    if(pose.softElbow){
      const pole=new V();
      for(const candidate of ranked)pole.addScaledVector(candidate.pole,Math.exp((candidate.score-best.score)/4));
      const chain=reach(shLocal,goalLocal,pole.normalize(),upperArmLen,lowerArmLen,2.68);
      const gap=Math.min(clearance({position:shLocal.clone().lerp(chain.joint,.25),end:chain.joint},armRadius,torsoSolidLocal),
        clearance(chain.bones[1],armRadius,torsoSolidLocal));
      if(gap>=0||gap>=best.gap-.15)best={...chain,gap};
    }
    }
    const elbowWorld = spineMid.clone().add(best.joint.clone().applyQuaternion(chestQuat));
    const handWorld = spineMid.clone().add(best.end.clone().applyQuaternion(chestQuat));
    if(anatomy)obstacles.push([shWorld,elbowWorld,armRadius],[elbowWorld,handWorld,armRadius]);
    const upperLen = shWorld.distanceTo(elbowWorld);
    const lowerLen = elbowWorld.distanceTo(handWorld);

    return {
      side,
      ...(anatomy?{joint:best}:{}),
      shoulder: shWorld, clavicleRoot: spineMid.clone().add(new V(side*skel.neckWidth*.28,shoulderYLocal,0).applyQuaternion(chestQuat)),
      elbow: elbowWorld,
      hand: handWorld,
      goal: goalWorld,
      reached: best.reached,
      error3D: handWorld.distanceTo(goalWorld),
      torsoGap3D: best.gap,
      upperLen,
      lowerLen,
      lenError3D: Math.max(Math.abs(upperLen - upperArmLen), Math.abs(lowerLen - lowerArmLen)),
      gesture: isGlassHand ? 'grip' : isPhoneHand ? 'phone' : isPlateHand ? 'open' : isGenericHand ? (civilianGrips[propGeneric?.id]?.bagHandle ? 'bagHandle' : (genericInfo?.gripPose || 'cylinder')) : isGeneric2Hand ? (civilianGrips[propGeneric2?.id]?.bagHandle ? 'bagHandle' : (generic2Info?.gripPose || 'cylinder')) : gesture,
      hasGlass: !!isGlassHand,
      hasPhone: !!isPhoneHand,
      hasPlate: !!isPlateHand,
      hasGeneric: !!isGenericHand,
      hasGeneric2: !!isGeneric2Hand, sheetSupport:!!sheetSupport
    };
  }

  

  // 3. 3D Legs via spatial.js reach() with forward-pointing 3D knee pole & grounded feet
  const upperLegLen = skel.legSpan * 0.502;
  const lowerLegLen = skel.legSpan * 0.500;

  function solveLeg3D(side, localFootArr) {
    const hipLocal = new V(side * skel.hipSpread, 0, 0);
    const hipWorld = pelvis.clone().add(hipLocal.clone().applyQuaternion(rootQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(0,pelvisTwist,pelvisTilt,'YXZ')))));
    const footLocal = localFootArr
      ? new V(...localFootArr)
      : new V(side * skel.footSpread, 0, 0);
    const ankleWorld = toWorld(footLocal);
    // Knee ALWAYS bends forward (+Z in actor space) with configurable outward flare (e.g. motorcycle straddle)
    const kneePoleWorld = toWorld(new V(side * kneeFlare, 0.08, 1.0));
    let chain,localLeg,ankle;
    if(anatomy){
      const inv=pelvisQuat.clone().invert(),radius=skel.calfW*.41;
      const local=x=>x.clone().sub(pelvis).applyQuaternion(inv);
      const others=obstacles.map(([a,b,r])=>[local(a),local(b),r]);
      const legOpts=jointOptions(side,true);
      if(kneeFlare>.30)legOpts.splay=kneeFlare*.42;
      localLeg=solveLimb({start:hipLocal,goal:local(ankleWorld),side,leg:true,
        lengths:[upperLegLen,lowerLegLen],options:legOpts,
        gap:({joint,end})=>{
          let min=Infinity;
          for(const other of others)min=Math.min(min,capsuleGap([hipLocal,joint,radius],other),
            capsuleGap([joint,end,radius],other));
          return min;
        }});
      const world=x=>x.clone().applyQuaternion(pelvisQuat).add(pelvis);
      chain={joint:world(localLeg.joint),end:world(localLeg.end)};
      obstacles.push([hipWorld,chain.joint,radius],[chain.joint,chain.end,radius]);
    }else chain=reach(hipWorld, ankleWorld, kneePoleWorld, upperLegLen, lowerLegLen, 2.55);
    const toeAngle=side<0?leftToeYaw:rightToeYaw;
    const toeDir=toWorld(new V(Math.sin(toeAngle),0,Math.cos(toeAngle))).normalize();
    if(anatomy){
      const key=side<0?'leftFootRoll':'rightFootRoll';
      const isGrounded=pose.groundedFeet?.[side<0?0:1]===true;
      const desired=rootQuat.clone().multiply(new Quaternion().setFromAxisAngle(new V(0,1,0),toeAngle))
        .multiply(new Quaternion().setFromAxisAngle(new V(1,0,0),pose[key]||0));
      ankle=ankleProjection(pelvisQuat.clone().multiply(localLeg.lower),desired,side,{...anatomy,grounded:isGrounded});
      toeDir.set(ankle.toe.x,0,ankle.toe.z).normalize();
      pose[key]=-Math.asin(clamp(ankle.toe.y,-1,1));
    }
    return {
      side,
      ...(anatomy?{joint:localLeg,ankleState:ankle,error3D:chain.end.distanceTo(ankleWorld)}:{}),
      hip: hipWorld,
      knee: chain.joint,
      ankle: chain.end,
      goal: ankleWorld,
      toeDir,
      grounded: ankleWorld.y <= 1.5,
      groundError3D: Math.abs(chain.end.y - ankleWorld.y),
      lenError3D: Math.max(
        Math.abs(hipWorld.distanceTo(chain.joint) - upperLegLen),
        Math.abs(chain.joint.distanceTo(chain.end) - lowerLegLen)
      )
    };
  }

  const legL = solveLeg3D(-1, leftFootTarget);
  const legR = solveLeg3D(1, rightFootTarget);
  let armL = solveArm3D(-1, leftHandTarget, leftGesture);
  let armR = solveArm3D(1, rightHandTarget, rightGesture);
  const balance=base?supportAndMass(pelvis,spineMid,collar,headCenter,[armL,armR],[legL,legR],skel,pose):null;
  // Correct at the same hierarchy, then solve legs/arms again. Smoothly fade out across seat/crouch transitions
  // and blend continuously between 2-foot and 1-foot support as a foot lifts/lands (prevents 20-48px pelvis slams
  // when continuity flips groundedFeet on a 0.03px micro-lift).
  const seatFade=1-clamp(((pose.seatWeight||0)-.05)/.20,0,1);
  const balW=seatFade*seatFade*(3-2*seatFade);
  if(balance&&balance.support.length&&balW>.001&&!airborne&&!reclining&&(pose.balancePass||0)<4){
    const com=new V(...balance.com);
    let nearX=balance.nearest[0],nearZ=balance.nearest[1],cenX=balance.center[0],cenZ=balance.center[2];
    const gFeet=balance.feet.filter(f=>f.grounded);
    if(gFeet.length===1&&balance.feet.length===2){
      const lifted=balance.feet.find(f=>!f.grounded);
      const uLift=clamp(Math.max(0,lifted.min)/16,0,1);
      const singleW=uLift*uLift*(3-2*uLift);
      if(singleW<.999){
        const allPts=[];
        for(const f of balance.feet){
          for(const p of f.vertices)if(p[1]<=f.min+.9)allPts.push(new V(p[0],p[1],p[2]));
        }
        const bothHull=hullXZ(allPts);
        if(bothHull.length){
          const bothNear=nearestSupport(com,bothHull);
          let bx=0,bz=0;for(const p of allPts){bx+=p.x;bz+=p.z;}
          if(allPts.length){bx/=allPts.length;bz/=allPts.length;}
          nearX=lerp(bothNear.point[0],nearX,singleW);
          nearZ=lerp(bothNear.point[1],nearZ,singleW);
          cenX=lerp(bx,cenX,singleW);
          cenZ=lerp(bz,cenZ,singleW);
        }
      }
    }
    const nearest=new V(nearX,com.y,nearZ);
    const correction=nearest.sub(com);const dynamic=pose.walkingBase===true;
    if(!dynamic){const center=new V(cenX,com.y,cenZ);correction.addScaledVector(center.sub(com),.08);}
    correction.applyQuaternion(rootQuat.clone().invert());
    const off=[...pelvisOffset];off[0]+=clamp(correction.x*.72*balW,-12,12);off[2]+=clamp(correction.z*.72*balW,-12,12);
    // Reduce pelvis height if either ankle is outside the true two-bone reach.
    const maxReach=upperLegLen+lowerLegLen;
    let lower=0;for(const leg of [legL,legR]){const d=leg.goal.clone().sub(leg.hip);const horizontal=Math.hypot(d.x,d.z);const maxY=Math.sqrt(Math.max(0,(maxReach*.995)**2-horizontal**2));lower=Math.max(lower,-d.y-maxY);}
    off[1]-=clamp(lower*balW,0,10);
    if(Math.abs(off[0]-pelvisOffset[0])+Math.abs(off[2]-pelvisOffset[2])+Math.abs(off[1]-pelvisOffset[1])>.04)return solveBodyRig3D(actorRig,{...originalPose,pelvisOffset:off,balancePass:(pose.balancePass||0)+1},camOpts);
  }

  // Keep the held phone at the achievable grip if anatomical IK clamped the wrist.
  let phoneGripCorrection=0;
  if(anatomy&&phoneSolidWorld){
    const holder=propPhone.hand==='left'?armL:armR,hr=propPhone.hand==='left'?actorRig.handRigL:actorRig.handRigR;
    const frame=gripFrame(hr,phoneSolidWorld,true),delta=holder.hand.clone().sub(frame.pin);
    phoneGripCorrection=delta.length();
    if(phoneGripCorrection>.001){
      phoneAnchorWorld=phoneAnchorWorld.clone().add(delta);
      phoneSolidWorld=buildPropSolid3D('phone',phoneAnchorWorld,phoneSolidWorld.quat,{halfW:phoneSolidWorld.halfExtents.x,halfH:phoneSolidWorld.halfExtents.y,halfD:phoneSolidWorld.halfExtents.z});
    }
  }
  // 3b. Phase 2 Invisible 3D Hand & Finger Rigs (21 anatomical joints per hand, zero thumb flip!)
  function solveHandForArm(arm, handRig, customOpts) {
    if(guitarBinding){customOpts=arm.side>0?{pose:"guitar",propSolid:guitarBinding.neckSolid,frameQuat:gripFrame(handRig,guitarBinding.neckSolid,true).q}:{pose:"pinch",frameQuat:guitarBinding.pickQ,tipTargetsWorld:{index:guitarBinding.sound}};}
    const hc=headContacts[arm.side<0?"left":"right"]; if(hc&&!arm.hasPhone&&!arm.hasGlass&&!arm.hasGeneric&&!arm.hasGeneric2&&!arm.hasPlate){customOpts={...customOpts,pose:hc.handPose||"open",poseTo:null,frameQuat:hc.q,frameBlend:hc.w};}
    const poseName = customOpts?.pose || (arm.hasGlass ? 'glass' : arm.hasPhone ? 'phone' : arm.hasPlate ? 'open' : arm.hasGeneric ? (civilianGrips[propGeneric?.id]?.bagHandle ? 'bagHandle' : (genericInfo?.gripPose || 'cylinder')) : arm.hasGeneric2 ? (civilianGrips[propGeneric2?.id]?.bagHandle ? 'bagHandle' : (generic2Info?.gripPose || 'cylinder')) : arm.gesture);
    const localHint = customOpts?.palmHintLocal
      ? new V(...customOpts.palmHintLocal)
      : (poseName === 'open' || poseName === 'wave' || poseName === 'point'
          ? (arm.hasPlate ? new V(0, 1.0, 0.25) : new V(0, 0.15, 1.0))
          : poseName === 'handlebar'
            ? new V(0, -1.0, 0.25)
            : poseName === 'bagHandle'
              ? new V(-arm.side * 0.98, 0.0, 0.12)
              : poseName === 'glass' || poseName === 'cylinder' || poseName === 'phone' || poseName === 'guitar'
                ? new V(-arm.side * 0.92, 0.08, 0.35)
                : new V(-arm.side * 0.85, 0.0, 0.35));
    const palmHintWorld = localHint.clone().applyQuaternion(chestQuat).normalize();
    const activeProp = customOpts?.propSolid || (arm.hasGlass ? glassSolidWorld : arm.hasPhone ? phoneSolidWorld : arm.hasGeneric ? genericSolidWorld : arm.hasGeneric2 ? generic2SolidWorld : null);
    return solveHandRig3D(handRig, {
      anatomy:anatomy?{base:arm.joint.base,elbow:arm.joint.angles[3],limits:anatomy.limits,dt:anatomy.dt,
        previous:anatomy.previous?.hands?.[arm.side<0?'left':'right']?.telemetry?.joint?.angles}:null,
      wristPos: arm.hand,
      elbowPos: arm.elbow,
      palmHint: palmHintWorld,
      pose: poseName,
      poseTo: customOpts?.poseTo || null,
      blend: customOpts?.blend || 0,
      wristDofs: customOpts?.wristDofs || {},
      fingerOverrides: customOpts?.fingerOverrides || null,
      tipTargetsWorld:customOpts?.tipTargetsWorld||null,
      frameBlend:anatomy?customOpts?.frameBlend:undefined,frameSolved:customOpts?.frameSolved===true,
      fitGrip:false,frameQuat:!anatomy&&base&&customOpts?.frameQuat&&Number.isFinite(customOpts.frameBlend)?buildHandFrame3D(arm.hand,arm.elbow,palmHintWorld).slerp(customOpts.frameQuat,customOpts.frameBlend):customOpts?.frameQuat??(activeProp?gripFrame(handRig,activeProp,!!anatomy).q:anatomy&&(arm.joint.restingWeight||0)>.01?buildHandFrame3D(arm.hand,arm.elbow,palmHintWorld).slerp(buildHandFrame3D(arm.hand,arm.elbow,new V(-arm.side,0,.05).applyQuaternion(chestQuat),{flexion:.04,deviation:0}),arm.joint.restingWeight*arm.joint.restingWeight*(3-2*arm.joint.restingWeight)):null),
      propSolid: activeProp
    }, camera);
  }

  let solvedHandL = solveHandForArm(armL, actorRig.handRigL, leftHandOpts);
  let solvedHandR = solveHandForArm(armR, actorRig.handRigR, rightHandOpts);

  // Rigid grasp: first solve the reachable arm and anatomical wrist, then bind
  // the glass to that wrist with the inverse of its authored grip transform.
  // The object cannot continue along an independent impossible target.
  let glassGripRefit=null;
  if(anatomy&&glassSolidWorld){
    const left=propGlass.hand==='left',arm=left?armL:armR,hand=left?solvedHandL:solvedHandR,hr=hand.handRig;
    const before=glassSolidWorld,frame=gripFrame(hr,before,true),requestedError=arm.hand.distanceTo(frame.pin);
    const relative=before.quat.clone().invert().multiply(frame.q),quat=hand.handQuat.clone().multiply(relative.invert()).normalize();
    const dimensions={radius:before.radius,halfHeight:before.halfHeight,wrapAngle:before.wrapAngle};
    const savedMeshData=before.meshData||null,savedPropScale=before.propScale??1;
    const bind=(clearance)=>{
      const opts={...dimensions,gripClearance:clearance};
      const zero=buildPropSolid3D('glass',new V(),quat,opts);
      const offset=gripFrame(hr,zero,true).pin;
      glassAnchorWorld=arm.hand.clone().sub(offset);
      glassSolidWorld=buildPropSolid3D('glass',glassAnchorWorld,quat,opts);
      glassSolidWorld.meshData=savedMeshData;glassSolidWorld.propScale=savedPropScale;
      return solveHandForArm(arm,hr,{...(left?leftHandOpts:rightHandOpts),pose:'glass',poseTo:null,blend:0,frameQuat:hand.handQuat});
    };
    let next=bind(0);
    if(next.telemetry.palmGap<-.12)next=bind(Math.min(8,-next.telemetry.palmGap+.15));
    glassGripRefit={requestedError,gripError:arm.hand.distanceTo(gripFrame(hr,glassSolidWorld,true).pin),palmGap:next.telemetry.palmGap,upDot:glassSolidWorld.axis.y,center:glassAnchorWorld.toArray(),quat:glassSolidWorld.quat.toArray()};
    if(left)solvedHandL=next;else solvedHandR=next;
  }
  function refitCivilianProp(pg, solidWorld, setSolid) {
    if (!anatomy || !solidWorld?.civilianId) return null;
    const l = pg.hand === 'left', arm = l ? armL : armR, hand = l ? solvedHandL : solvedHandR, hr = hand.handRig;
    const id = solidWorld.civilianId, old = solidWorld, specG = civilianGrips[id];
    const gripPoseName = specG.bagHandle ? 'bagHandle' : (specG.cylinder ? 'glass' : 'pinch');
    const bind = (clearance) => {
      const nextSolid = bindCivilianSolid(id, old, hand, arm, clearance);
      setSolid(nextSolid);
      return solveHandForArm(arm, hr, { ...(l ? leftHandOpts : rightHandOpts), pose: gripPoseName, poseTo: null, blend: 0, frameQuat: hand.handQuat, frameSolved:specG.sheetEdge===true, propSolid: nextSolid });
    };
    let next = bind(0);
    if ((specG.cylinder || specG.bagHandle || specG.sheetEdge) && next.telemetry.palmGap < -0.12) {
      next = bind(Math.min(8, -next.telemetry.palmGap + 0.15));
    }
    const finalSolid = next.propSolid;
    const activeTips = Object.values(next.telemetry.tips).filter((t) => t.active);
    const refit = {
      id,
      hand: hr.hand,
      gripError: arm.hand.distanceTo(gripFrame(hr, finalSolid, true).pin),
      palmGap: next.telemetry.palmGap,
      center: finalSolid.center.toArray(),
      quat: finalSolid.quat.toArray(),
      maxTipGap: activeTips.length ? Math.max(...activeTips.map((t) => Math.abs(t.signedGap))) : 0,
      penetration: next.telemetry.maxPropPenetration
    };
    if (l) solvedHandL = next; else solvedHandR = next;
    return refit;
  }
  let genericGripRefit = refitCivilianProp(propGeneric, genericSolidWorld, (s) => { genericSolidWorld = s; genericAnchorWorld = s.center; });
  let generic2GripRefit = refitCivilianProp(propGeneric2, generic2SolidWorld, (s) => { generic2SolidWorld = s; generic2AnchorWorld = s.center; });
  // Re-solve the free support limb against the final sheet pose (after the
  // holder's anatomical wrist refit), using the owner arm as a collision obstacle.
  // Do not move the sheet again to satisfy the secondary hand.
  let sheetSupport=null;
  const supportProp=[propGeneric,propGeneric2].find(p=>p?.supportHand);
  if(anatomy&&supportProp){
    const solid=supportProp===propGeneric?genericSolidWorld:generic2SolidWorld;
    const l=supportProp.supportHand==='left',holder=l?armR:armL;
    obstacles.length=0;
    const radius=skel.upperArmW*.38;
    obstacles.push([holder.shoulder,holder.elbow,radius],[holder.elbow,holder.hand,radius]);
    let arm=solveArm3D(l?-1:1,l?leftHandTarget:rightHandTarget,'pinch');
    const hr=l?actorRig.handRigL:actorRig.handRigR;
    const frame=gripFrame(hr,solid,true);
    let support=solveHandForArm(arm,hr,{pose:'pinch',frameQuat:frame.q,propSolid:solid});
    const gaps=Object.values(support.telemetry.tips).filter(t=>t.active);
    sheetSupport={hand:hr.hand,slot:supportProp.supportHand,gripError:arm.hand.distanceTo(frame.pin),
      maxTipGap:gaps.length?Math.max(...gaps.map(t=>Math.abs(t.signedGap))):0,penetration:support.telemetry.maxPropPenetration};
    // Never imply that an unreachable second hand is gripping the page.
    // A tiny wrist-goal residual is okay when actual pads physically contact
    // the sheet; invalid fingertip contact gets a genuine single-hand hold.
    if(sheetSupport.maxTipGap>.8||sheetSupport.penetration>.15){
      disableSheetSupport=true;sheetSupport=null;obstacles.splice(2);
      arm=solveArm3D(l?-1:1,l?leftHandTarget:rightHandTarget,l?leftGesture:rightGesture);
      support=solveHandForArm(arm,hr,l?leftHandOpts:rightHandOpts);
    }
    if(l){armL=arm;solvedHandL=support;}else{armR=arm;solvedHandR=support;}
  }
  // If a constrained wrist cannot hold the authored orientation, fit the phone toward
  // the solved anatomical wrist (keep proven 0.48 fit for lookAtScreen; smooth blend otherwise).
  let phoneRefit=false;
  if(anatomy&&phoneSolidWorld){
    const left=propPhone.hand==='left',current=left?solvedHandL:solvedHandR,arm=left?armL:armR,hr=current.handRig,priorSolid=phoneSolidWorld,priorAnchor=phoneAnchorWorld;
    const penLimit=propPhone.lookAtScreen?.25:.12;
    if(current.telemetry.maxPropPenetration>penLimit){
      const ideal=current.handQuat.clone().multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),-hr.radialSign*Math.PI/2));
      const mixU=propPhone.lookAtScreen?.48:clamp((current.telemetry.maxPropPenetration-.12)/.55,0,.85);
      const quat=priorSolid.quat.clone().slerp(ideal,mixU);
      const dims={halfW:priorSolid.halfExtents.x,halfH:priorSolid.halfExtents.y,halfD:priorSolid.halfExtents.z},zero=buildPropSolid3D('phone',new V(),quat,dims),offset=gripFrame(hr,zero,true).pin;
      const center=arm.hand.clone().sub(offset);const dot=new V(0,0,1).applyQuaternion(quat).dot(headCenter.clone().sub(center).normalize());
      if(!propPhone.lookAtScreen||dot>.80){
        phoneSolidWorld=buildPropSolid3D('phone',center,quat,dims);phoneAnchorWorld=center;
        let candidate=solveHandForArm(arm,hr,left?leftHandOpts:rightHandOpts);
        if(candidate.telemetry.palmGap<-.18){
          const previousCandidate=candidate,previousSolid=phoneSolidWorld,previousCenter=phoneAnchorWorld,clearance=Math.min(3.5,-candidate.telemetry.palmGap+.2),nextDims={...dims,gripClearance:clearance};
          const off=gripFrame(hr,buildPropSolid3D('phone',new V(),quat,nextDims),true).pin,nextCenter=arm.hand.clone().sub(off);
          phoneSolidWorld=buildPropSolid3D('phone',nextCenter,quat,nextDims);phoneAnchorWorld=nextCenter;
          const second=solveHandForArm(arm,hr,left?leftHandOpts:rightHandOpts);
          if(second.telemetry.maxPropPenetration<candidate.telemetry.maxPropPenetration)candidate=second;
          else{candidate=previousCandidate;phoneSolidWorld=previousSolid;phoneAnchorWorld=previousCenter;}
        }
        if(candidate.telemetry.maxPropPenetration<current.telemetry.maxPropPenetration){if(left)solvedHandL=candidate;else solvedHandR=candidate;phoneRefit=true;}
        else {phoneSolidWorld=priorSolid;phoneAnchorWorld=priorAnchor;}
      }
    }
  }
  // 4. Phase A Invisible 3D Head Proxy anchored directly to the 3D headCenter bone!
  let totalHeadYaw = bodyYaw + chestTwist + headYaw;let effectivePitch=headPitch,effectiveGX=gazeX,effectiveGY=gazeY;let phoneAttention=null;
  const readingSheet=propGeneric?.reading&&genericSolidWorld?.propType==='sheetEdge'?genericSolidWorld:propGeneric2?.reading&&generic2SolidWorld?.propType==='sheetEdge'?generic2SolidWorld:null;
  if(anatomy&&readingSheet){
    const delta=readingSheet.center.clone().sub(headCenter),yawTarget=Math.atan2(delta.x,delta.z),rel=Math.atan2(Math.sin(yawTarget-(bodyYaw+chestTwist)),Math.cos(yawTarget-(bodyYaw+chestTwist))),p=Math.atan2(-delta.y,Math.hypot(delta.x,delta.z)),turn=clamp(rel,-.58,.58)*.82;
    totalHeadYaw=bodyYaw+chestTwist+turn;effectivePitch=clamp(p*.72,.08,.62);
    effectiveGX=clamp((rel-turn)*5.4,-5.2,5.2);effectiveGY=clamp((p-effectivePitch)*9.2,1.2,5.2);
  }
  if(anatomy&&propPhone?.lookAtScreen&&phoneAnchorWorld){
    const delta=phoneAnchorWorld.clone().sub(headCenter),yawTarget=Math.atan2(delta.x,delta.z),rel=Math.atan2(Math.sin(yawTarget-(bodyYaw+chestTwist)),Math.cos(yawTarget-(bodyYaw+chestTwist))),p=Math.atan2(-delta.y,Math.hypot(delta.x,delta.z)),turn=clamp(rel,-.58,.58)*.82;
    totalHeadYaw=bodyYaw+chestTwist+turn;effectivePitch=clamp(p*.72,.08,.62);
    effectiveGX=clamp((rel-turn)*5.4,-5.2,5.2);effectiveGY=clamp((p-effectivePitch)*9.2,1.2,5.2);
    phoneAttention={targetYaw:yawTarget,headYaw:totalHeadYaw,targetPitch:p,headPitch:effectivePitch,gazeX:effectiveGX,gazeY:effectiveGY,screenDot:new V(0,0,1).applyQuaternion(phoneSolidWorld.quat).dot(delta.clone().negate().normalize())};
  }
  const reclineRoll = reclining ? (bodyRoll + Math.sin(bodyYaw) * bodyPitch) : 0;
  const evalHead = evaluateHeadProxy3D(headProxy, {
    headWorldPos: headCenter,
    yaw: totalHeadYaw,
    pitch: effectivePitch + chestLeanZ * 0.4 + (reclining ? Math.cos(bodyYaw) * bodyPitch * 0.35 : 0),
    roll: headRoll + chestLeanX * 0.3 + reclineRoll,
    jawOpen,
    viseme,
    expression,
    smile,
    blink,
    squint,
    gazeX: effectiveGX,
    gazeY: effectiveGY,
    browRaiseL,
    browRaiseR,
    speaking
  }, camera);

  // 5. Project all 3D body joints & build depth-sorted fragment list
  const P = (v) => camera.project(v);
  const proj = {
    pelvis: P(pelvis),
    spineMid: P(spineMid),
    collar: P(collar),
    headBase: P(headBase),
    headCenter: P(headCenter),
    armL: { sh: P(armL.shoulder), el: P(armL.elbow), ha: P(armL.hand) },
    armR: { sh: P(armR.shoulder), el: P(armR.elbow), ha: P(armR.hand) },
    legL: { hip: P(legL.hip), knee: P(legL.knee), ankle: P(legL.ankle) },
    legR: { hip: P(legR.hip), knee: P(legR.knee), ankle: P(legR.ankle) },
    glass: glassAnchorWorld ? P(glassAnchorWorld) : null,
    phone: phoneAnchorWorld ? P(phoneAnchorWorld) : null,
    plate: plateAnchorWorld ? P(plateAnchorWorld) : null,
    generic: genericAnchorWorld ? P(genericAnchorWorld) : null,
    generic2: generic2AnchorWorld ? P(generic2AnchorWorld) : null
  };

  // True per-fragment camera-space Z depths (each arm segment sorted INDEPENDENTLY,
  // with coherent torso/clothing occlusion so back-side hands/wrists never bleed through shirt/pants!).
  const torsoZ = (pelvis.z + spineMid.z + collar.z) / 3;
  const behindClothZ = Math.min(torsoZ, pelvis.z - 1) - 1.25;
  const torsoCenterX = (pelvis.x + collar.x) * 0.5;
  const torsoScreenHalfW = Math.max(skel.chestHalf, skel.waistHalf) * 0.85 * Math.abs(Math.cos(bodyYaw)) + (skel.profileChest + skel.profileBack) * 0.48 * Math.abs(Math.sin(bodyYaw));
  const armFragmentZ = (arm, hasHeld) => {
    const uZ = (arm.shoulder.z + arm.elbow.z) * 0.5;
    let fZ = (arm.elbow.z + arm.hand.z) * 0.5 + 0.4;
    let hZ = arm.hand.z + 0.6;
    if (!hasHeld) {
      const overlapsTorso = Math.abs(arm.hand.x - torsoCenterX) < torsoScreenHalfW + 10 && arm.hand.y >= pelvis.y - 48 && arm.hand.y <= collar.y + 18;
      // If arm is behind the torso and the hand has NOT clearly passed the front surface of the clothing,
      // keep forearm & hand cleanly behind both torso AND lowerJoined pants so wrists never poke through from behind.
      if ((uZ < torsoZ && fZ < torsoZ && arm.hand.z < torsoZ + torsoHalfD * 0.95) ||
          (arm.shoulder.z < torsoZ - 4 && arm.elbow.z < torsoZ + 2 && overlapsTorso && arm.hand.z < torsoZ + torsoHalfD * 0.85)) {
        fZ = Math.min(fZ, behindClothZ);
        hZ = Math.min(hZ, behindClothZ + 0.15);
      } else if (fZ < torsoZ && arm.hand.z < torsoZ + 6) {
        hZ = Math.min(hZ, behindClothZ + 0.15);
      }
    }
    return { uZ, fZ, hZ };
  };
  const hasHeldL = !!(armL.hasGlass || armL.hasPhone || armL.hasPlate || armL.hasGeneric || armL.hasGeneric2 || armL.sheetSupport);
  const hasHeldR = !!(armR.hasGlass || armR.hasPhone || armR.hasPlate || armR.hasGeneric || armR.hasGeneric2 || armR.sheetSupport);
  const zArmL = armFragmentZ(armL, hasHeldL);
  const zArmR = armFragmentZ(armR, hasHeldR);
  const fragments = [
    { id: 'thighL', z: (legL.hip.z + legL.knee.z) * 0.5 },
    { id: 'shinL', z: (legL.knee.z + legL.ankle.z) * 0.5 },
    { id: 'footL', z: legL.ankle.z + legL.toeDir.z * 8 },
    { id: 'thighR', z: (legR.hip.z + legR.knee.z) * 0.5 },
    { id: 'shinR', z: (legR.knee.z + legR.ankle.z) * 0.5 },
    { id: 'footR', z: legR.ankle.z + legR.toeDir.z * 8 },
    { id: 'pelvis', z: pelvis.z - 1 },
    { id: 'torso', z: torsoZ },
    // The skull occludes its own neck even when bent backward or turned away.
    { id: 'neck', z: Math.min((collar.z + headBase.z) * 0.5 - 2, headCenter.z + 2 - 0.01) },
    { id: 'head', z: headCenter.z + 2 },
    { id: 'upperArmL', z: zArmL.uZ },
    { id: 'forearmL', z: zArmL.fZ },
    { id: 'upperArmR', z: zArmR.uZ },
    { id: 'forearmR', z: zArmR.fZ }
  ];
  if(guitarBinding)fragments.push({id:"propGeneric",z:guitarBinding.origin.z});
  const propDepth = (anchorZ, bias) => anchorZ < torsoZ - 2 ? Math.min(anchorZ + bias, behindClothZ - 0.65) : anchorZ + bias;
  const heldPropL = armL.hasGlass ? { id: 'propGlass', z: propDepth(glassAnchorWorld.z, 1.0) } : armL.hasPhone ? { id: 'propPhone', z: propDepth(phoneAnchorWorld.z, 1.0) } : armL.hasPlate ? { id: 'propPlate', z: propDepth(plateAnchorWorld.z, 1.4) } : armL.hasGeneric ? { id: 'propGeneric', z: Math.max(genericAnchorWorld.z, armL.hand.z, armL.elbow.z) + 2.0 } : armL.hasGeneric2 ? { id: 'propGeneric2', z: Math.max(generic2AnchorWorld.z, armL.hand.z, armL.elbow.z) + 2.0 } : null;
  const heldPropR = armR.hasGlass ? { id: 'propGlass', z: propDepth(glassAnchorWorld.z, 1.0) } : armR.hasPhone ? { id: 'propPhone', z: propDepth(phoneAnchorWorld.z, 1.0) } : armR.hasPlate ? { id: 'propPlate', z: propDepth(plateAnchorWorld.z, 1.4) } : armR.hasGeneric ? { id: 'propGeneric', z: Math.max(genericAnchorWorld.z, armR.hand.z, armR.elbow.z) + 2.0 } : armR.hasGeneric2 ? { id: 'propGeneric2', z: Math.max(generic2AnchorWorld.z, armR.hand.z, armR.elbow.z) + 2.0 } : null;
  const tailKind = actorRig.spec?.anatomy?.tail || 'none';
  if (tailKind && tailKind !== 'none') {
    const tailDir = new V(0, 0, -1).applyQuaternion(pelvisQuat);
    fragments.push({ id: 'tail', z: pelvis.z + tailDir.z * 26 });
  }
  if (actorRig.spec?.accessory === 'backpack') {
    const backDir = new V(0, 0, -1).applyQuaternion(chestQuat);
    fragments.push({ id: 'backpack', z: torsoZ + backDir.z * 24 });
  }
  if (['superhero', 'cloak', 'gothic'].includes(actorRig.spec?.outfit)) {
    const backDir = new V(0, 0, -1).applyQuaternion(chestQuat);
    fragments.push({ id: 'cape', z: torsoZ + backDir.z * 22 });
  }
  if (vehicleMount) {
    const barZ = (armL.hand.z + armR.hand.z) * 0.5 + 1.8;
    fragments.push({ id: 'vehicleMount', z: barZ });
    if (vehicleMount.type === 'motorcycle') {
      // Saddle/tank sits cleanly between straddled left and right legs!
      fragments.push({ id: 'motoBody', z: (legL.knee.z + legR.knee.z) * 0.5 - 1.5 });
    }
  }
  if (heldPropL) {
    fragments.push(heldPropL);
    if (heldPropL.id === 'propPlate') fragments.push({ id: 'handL', z: heldPropL.z - 0.6 });
    else fragments.push({ id: 'handL_back', z: heldPropL.z - 0.6 }, { id: 'handL_front', z: heldPropL.z + 0.6 });
  } else {
    fragments.push({ id: 'handL', z: zArmL.hZ });
  }
  if (heldPropR) {
    fragments.push(heldPropR);
    if (heldPropR.id === 'propPlate') fragments.push({ id: 'handR', z: heldPropR.z - 0.6 });
    else fragments.push({ id: 'handR_back', z: heldPropR.z - 0.6 }, { id: 'handR_front', z: heldPropR.z + 0.6 });
  } else {
    fragments.push({ id: 'handR', z: zArmR.hZ });
  }
  if((actorRig.spec?.accessory==='watch'||actorRig.spec?.cartoon9Look?.watch)&&anatomy){const axis=armR.elbow.clone().sub(armR.hand).normalize(),center=armR.hand.clone().addScaledVector(axis,3.1);const d=solvedHandR.palmNormalWorld.clone().negate();d.addScaledVector(axis,-d.dot(axis));if(d.lengthSq()<1e-5)d.set(0,0,1);d.normalize();const hr=solvedHandR.handRig,wide=hr.palmWidth*.32,thin=hr.palmThick*.54+.25,z=center.z+d.z*thin;fragments.push({id:'watch',z,center,axis,d,wide,thin});}
  fragments.sort((a, b) => a.z - b.z);

  return {
    actorRig,
    camera,
    pose:anatomy?{...pose,anatomy:{limits:anatomy.limits,dt:anatomy.dt}}:pose,
    bodyYaw,
    chestYaw: base?new Euler().setFromQuaternion(chestQuat,'YXZ').y:bodyYaw+chestTwist,
    bones3D: { pelvis, spineMid, collar, headBase, headCenter, chestQuat, rootQuat, pelvisQuat, lumbarQuat },
    arms: { left: armL, right: armR },
    hands: { left: solvedHandL, right: solvedHandR },
    legs: { left: legL, right: legR },
    glassAnchorWorld,
    glassSolidWorld,
    genericAnchorWorld,
    genericSolidWorld,
    generic2AnchorWorld,
    generic2SolidWorld,
    genericInfo, generic2Info, guitarBinding,sheetSupport,
    phoneAnchorWorld,
    phoneSolidWorld,
    plateAnchorWorld,
    evalHead,
    proj,
    fragments,
    telemetry: {
      balance, headContacts:Object.fromEntries(Object.entries(headContacts).map(([slot,h])=>{const a=slot==="left"?armL:armR,hand=slot==="left"?solvedHandL:solvedHandR;return [slot,{kind:h.kind||'temples',weight:h.w,target:h.palm.toArray(),palm:hand.palmCenterWorld.toArray(),error:hand.palmCenterWorld.distanceTo(h.palm),normalDot:hand.palmNormalWorld.dot(h.normal),clavicle:a.joint?.clavicle?.toArray(),shoulder:a.shoulder.toArray(),elbow:a.elbow.toArray()}]})),
      scapularGirdle:anatomy?{left:armL.joint?.scapular||null,right:armR.joint?.scapular||null}:null,
      maxArmLenError3D: Math.max(armL.lenError3D, armR.lenError3D),
      maxLegLenError3D: Math.max(legL.lenError3D, legR.lenError3D),
      maxFingerLenError3D: Math.max(solvedHandL.telemetry.maxBoneLenError, solvedHandR.telemetry.maxBoneLenError),
      maxFingerPropPenetration3D: Math.max(solvedHandL.telemetry.maxPropPenetration, solvedHandR.telemetry.maxPropPenetration),
      sheetSupport,phoneAttention,phoneGripCorrection,phoneRefit,phoneHandDiagnostics:phoneSolidWorld?{palmGap:(propPhone.hand==='left'?solvedHandL:solvedHandR).telemetry.palmGap,tipGaps:Object.fromEntries(Object.entries((propPhone.hand==='left'?solvedHandL:solvedHandR).telemetry.tips).map(([k,v])=>[k,v.signedGap]))}:null,phoneGripError3D:phoneSolidWorld&&anatomy? (propPhone.hand==='left'?armL:armR).hand.distanceTo(gripFrame(propPhone.hand==='left'?actorRig.handRigL:actorRig.handRigR,phoneSolidWorld,true).pin):null,
      phoneReleasePose:phoneSolidWorld?{center:phoneSolidWorld.center.toArray(),quat:phoneSolidWorld.quat.toArray()}:null, guitarContact:guitarBinding?{center:guitarBinding.origin.toArray(),quat:guitarBinding.q.toArray(),strumError:solvedHandL.fingers.index.jointsWorld[3].distanceTo(guitarBinding.sound),fretGripError:armR.hand.distanceTo(gripFrame(actorRig.handRigR,guitarBinding.neckSolid,true).pin),fretGap:Math.max(...Object.values(solvedHandR.telemetry.tips).filter(q=>q.active).map(q=>Math.abs(q.signedGap)))}:null, genericGripRefit, generic2GripRefit, glassGripRefit, glassContactError3D: propGlass ? (glassGripRefit?.gripError??(armL.hasGlass ? armL.error3D : armR.error3D)) : 0,
      minArmTorsoGap3D: Math.min(armL.torsoGap3D, armR.torsoGap3D),
      fragmentOrder: fragments.map((f) => f.id)
    }
  };
}

/**
 * Render the 2D cartoon character by compositing each solved 3D fragment in true back-to-front Z order.
 * @param {object} opts - { headMode: 'calibrated' (default V3 homologated + 3D proxy) | 'proxy' (v1 prototype comparison) }
 */
export function renderBodyRig3D(c, solved, debug = {}, opts = {}) {
  const { actorRig, proj, bones3D, arms, hands, legs, evalHead, fragments, chestYaw, pose } = solved;
  const { spec, skel } = actorRig;
  if ((opts.silhouetteOnly || spec.silhouetteOnly) && !opts._silPass && typeof document !== 'undefined' && c.canvas) {
    const sw = c.canvas.width || 320, sh = c.canvas.height || 540;
    const off = document.createElement('canvas'); off.width = sw; off.height = sh;
    const og = off.getContext('2d');
    if (og) {
      if (c.getTransform && og.setTransform) og.setTransform(c.getTransform());
      renderBodyRig3D(og, solved, {}, { ...opts, silhouetteOnly: false, _silPass: true });
      og.setTransform(1, 0, 0, 1, 0, 0);
      og.globalCompositeOperation = 'source-in';
      og.fillStyle = '#141e2e';
      og.fillRect(0, 0, sw, sh);
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(off, 0, 0); c.restore();
      return;
    }
  }
  const headMode = opts.headMode || 'calibrated';
  const handMode = opts.handMode || 'rig3d';
  const skin = spec.skin || '#cf8e66';
  const color = spec.color || '#3e82b5';
  const pants = spec.pants || '#2f3b52';
  const outfit = spec.outfit || 'polo';
  const bottom = spec.bottom || 'pants';
  const dark = mix(color, INK, 0.34);
  const skinFar = mix(skin, INK, 0.14);
  const colorFar = mix(color, INK, 0.16);
  const pantsFar = mix(pants, INK, 0.22);
  const shade = mix(skin, '#580e2a', 0.28);

  const depthColor = (z) => {
    const u = clamp((z + 80) / 160, 0, 1);
    return `rgb(${Math.round(lerp(50, 255, u))},${Math.round(lerp(130, 110, u))},${Math.round(lerp(255, 65, u))})`;
  };

  const paint = (d, fill, stroke = INK, w = 4.4) => {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p); }
  };
  const oval = (x, y, rx, ry, fill, stroke = null, w = 4) => {
    const p = new Path2D();
    p.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
    paint(p, fill, stroke, w);
  };
  const line = (a, b, w, col) => {
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
    c.lineWidth = w; c.strokeStyle = col; c.stroke();
  };
  const drawH = { c, paint, path: paint, oval, line };

  const torsoZ = (bones3D.pelvis.z + bones3D.collar.z) * 0.5;
  const thighR = skel.thighW * 0.5;
  const calfR = skel.calfW * 0.5;
  const upArmR = skel.upperArmW * 0.5;
  const foArmR = skel.forearmW * 0.5;
  const shortSleeve = ['tee', 'plainTee', 'polo', 'jersey', 'crop', 'tattered', 'tank', 'vest'].includes(outfit);

  // Check whether each arm's upperArm and forearm truly straddle the torso in Z with a clear margin (>4px)
  // so near-planar arm swings never flicker between unified and split drawing modes frame-to-frame.
  const straddlesTorso = (arm) => {
    const uZ = (arm.shoulder.z + arm.elbow.z) * 0.5 - torsoZ;
    const fZ = (arm.elbow.z + arm.hand.z) * 0.5 + 0.4 - torsoZ;
    return (uZ < -4 && fZ > 4) || (uZ > 4 && fZ < -4);
  };
  const armUnified = {
    L: !debug.depth && !straddlesTorso(arms.left),
    R: !debug.depth && !straddlesTorso(arms.right)
  };
  const armDrawn = { L: false, R: false };

  const cartoon9=opts.visualVersion==='cartoon9'&&!debug.depth&&typeof document!=='undefined';
  if(cartoon9){solved.cartoon9Quality=opts.visualQuality==='preview'?'preview':'full';evalHead.cartoon9Quality=solved.cartoon9Quality;evalHead.cartoon9Backend=opts.visualBackend==="gpu"?"gpu":"cpu";solved.cartoon9Backend=evalHead.cartoon9Backend;solved.telemetry.cartoon9Quality=solved.cartoon9Quality;}
  const organic=opts.organicSurface===true&&!debug.depth;const joined=organic&&opts.joinedSurface===true;const meshGarment=joined&&(pose.garmentMesh==='all'||(pose.garmentMesh===true&&spec.id==='ciwa'&&bottom==='shorts'))?buildSkinnedGarments(solved,{cartoon9}):null;if(meshGarment)solved.telemetry.garmentMesh=meshGarment.stats;
  const artLower=cartoon9&&meshGarment&&!meshGarment.isSkirt&&['shorts','pants','joggers'].includes(bottom)&&['sneakers','boots','formal','sandals','heels'].includes(spec.shoes||'sneakers');
  const artUpper=cartoon9&&meshGarment&&['plainTee','tee','polo','shirt','doctor','jersey','blouse','jacket','hoodie','sweater'].includes(outfit);
  if(artLower){meshGarment.lower=correctCartoon9Cloth(meshGarment.lower,solved);solved.telemetry.garmentMesh.lower=meshGarment.lower.stats;}
  if(artUpper){meshGarment.shirt=correctCartoon9Cloth(meshGarment.shirt,solved);solved.telemetry.garmentMesh.shirt=meshGarment.shirt.stats;for(const [k,h] of Object.entries(hands)){h.wristJoinInUpper={side:k==='left'?1:2,exposed:meshGarment.longSleeve?Math.min(8,arms[k].elbow.distanceTo(arms[k].hand)*.13):0,heel:h.handRig.palmLen*.26,fused:opts.skipHand!==k&&!h.propSolid&&!arms[k].hasGlass&&!arms[k].hasPhone&&!arms[k].hasGeneric&&!arms[k].hasGeneric2&&!arms[k].hasPlate&&!arms[k].sheetSupport};}}else for(const h of Object.values(hands))delete h.wristJoinInUpper;
  // Group a trouser leg into a single contour with its shoe, while preserving inter-leg Z order.
  // This avoids drawing black rings at anatomical knee joints. The old fragment renderer remains available.
  let drawOrder=organic ? fragments.filter(f=>!(/^(thigh|shin|foot)[LR]$/.test(f.id))).concat(['L','R'].map(k=>{const leg=k==='L'?legs.left:legs.right;return {id:'leg'+k,z:(leg.hip.z+2*leg.knee.z+leg.ankle.z)*.25};})).sort((a,b)=>a.z-b.z) : fragments;
  if(joined)drawOrder=drawOrder.filter(f=>!['legL','legR','pelvis'].includes(f.id)).concat([{id:'lowerJoined',z:Math.min(proj.pelvis.z,torsoZ)-.9}]).sort((a,b)=>a.z-b.z);
  const animeJoin=wantsAnimeVisualHead(spec,opts);
  solved.joinAnimeNeck=!!(artUpper&&(animeJoin||supportsCartoon9Head(spec))&&headMode==='calibrated'&&!debug.proxy&&!debug.landmarks&&!debug.bones);
  solved.neckJoinStyle=animeJoin?'anime':'cartoon9';
  const handOverHead=artUpper&&Object.values(hands).some(h=>h.wristJoinInUpper?.fused&&h.palmCenterWorld.distanceTo(bones3D.headCenter)<skel.headScale*105);
  if(solved.joinAnimeNeck){
    const torso=drawOrder.findIndex(f=>f.id==='torso'),head=drawOrder.findIndex(f=>f.id==='head');
    if(head>=0&&head<torso)drawOrder.splice(torso,0,drawOrder.splice(head,1)[0]);
  }
  function shoe(lp,leg,isFarFrag,dbgFill,roll=0){
    if(pose.wardrobeV4||pose.baseV2){
       const shoeKind=spec.shoes||'sneakers';
       const shinDir=leg.knee.clone().sub(leg.ankle).normalize();
       const g=sneakerGeometry(skel,leg.ankle,leg.toeDir,roll,shinDir),P=v=>solved.camera.project(v),colorS=isFarFrag?colorFar:color;
       const path=pts=>{const p=new Path2D();p.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)p.lineTo(pts[i].x,pts[i].y);p.closePath();return p;};
       const face=(q)=>({layer:q.layer,pts:q.points.map(P),z:q.points.reduce((a,v)=>a+v.z,0)/q.points.length,normal:q.points[1].clone().sub(q.points[0]).cross(q.points[2].clone().sub(q.points[0])).normalize()});
       const baseSurfaces=shoeKind==='boots'?g.surfaces.concat(g.detail.bootShaft):g.surfaces;
       const all=baseSurfaces.map(face).sort((a,b)=>a.z-b.z);
       c.save();c.lineJoin='round';c.lineCap='round';
       const detail=(pts,col,stroke=null,width=1)=>paint(path(pts.map(P)),col,stroke,width);
       if(shoeKind==='boots'){
         const leather=isFarFrag?mix(pants,'#1e1714',.58):mix(pants,'#3b2b23',.48);
         const lugSole=isFarFrag?'#191722':'#262230';
         c.strokeStyle=INK;c.lineWidth=2.3;for(const q of all)c.stroke(path(q.pts));
         for(const q of all){
           c.fillStyle=q.layer<=1?lugSole:leather;
           c.fill(path(q.pts));
           if(q.layer>=2){c.save();c.globalAlpha=clamp(.14+Math.abs(q.normal.x)*.07,0,.28);c.fillStyle=q.z<leg.ankle.z?'#14101a':'#ffefd6';c.fill(path(q.pts));c.restore();}
         }
         paint(path(g.detail.bootCuff.map(P)),mix(leather,INK,.22),INK,1.6);
         // Boot laces & ankle buckle strap
         if(leg.toeDir.z>.05){for(const pair of g.detail.laces.slice(0,3)){const [a,b]=pair.map(P);line([a.x,a.y],[b.x,b.y],1.3,'#8a6a4c');}}
         const buckleP=P(leg.ankle.clone().addScaledVector(shinDir,12).addScaledVector(g.right,g.right.z>=0?g.half*.58:-g.half*.58));
         oval(buckleP.x,buckleP.y,2.4,2.4,'#d9b56b',INK,1.0);
         if(roll>.05){const mc=g.detail.metatarsalCrease.map(P);c.save();c.globalAlpha=clamp(roll*2.2,0,.55);c.beginPath();c.moveTo(mc[0].x,mc[0].y);c.quadraticCurveTo(mc[1].x,mc[1].y,mc[2].x,mc[2].y);c.strokeStyle=INK;c.lineWidth=1.1;c.stroke();c.restore();}
         c.restore();return;
       }
       if(shoeKind==='formal'){
         const leather=isFarFrag?'#1a1824':'#282433';
         const dressSole=isFarFrag?'#12101a':'#1a1724';
         paint(path(g.detail.sockRim.map(P)),isFarFrag?mix(pants,INK,.35):mix(pants,INK,.18),INK,1.3);
         c.strokeStyle=INK;c.lineWidth=2.1;for(const q of all)c.stroke(path(q.pts));
         for(const q of all){
           c.fillStyle=q.layer===0?dressSole:leather;
           c.fill(path(q.pts));
           if(q.layer>=2){c.save();c.globalAlpha=clamp(.12+Math.abs(q.normal.x)*.08,0,.28);c.fillStyle=q.z<leg.ankle.z?'#100e18':'#e8eef8';c.fill(path(q.pts));c.restore();}
         }
         if(leg.toeDir.z>.05){const p=g.detail.toeCap.map(P);c.beginPath();c.moveTo(p[0].x,p[0].y);c.quadraticCurveTo(p[1].x,p[1].y,p[2].x,p[2].y);c.strokeStyle='rgba(255,255,255,.38)';c.lineWidth=1.6;c.stroke();}
         c.restore();return;
       }
       if(shoeKind==='heels'){
         // Genuine articulated 3D high heels: arched sole, stiletto/block heel post, low-cut vamp showing skin instep!
         const heelCol=isFarFrag?mix(color,'#261422',.48):mix(color,'#4a1428',.32);
         const heelDark=mix(heelCol,INK,.36);
         const footSkin=isFarFrag?skinFar:skin;
         const cs=Math.cos(roll),sn=Math.sin(roll),rt=g.right,toe=leg.toeDir,hf=g.half*.88;
         const atH=(x,y,z)=>leg.ankle.clone().addScaledVector(rt,x).addScaledVector(toe,z*cs+y*sn).add(new V(0,y*cs-z*sn,0));
         // Skin ankle & instep visible above the low-cut pump opening
         const skinAnkle=[atH(-hf*.52,9,-5),atH(hf*.52,9,-5),atH(hf*.64,0,10),atH(-hf*.64,0,10)];
         detail(skinAnkle,footSkin,INK,1.4);
         // Sculpted heel post (stiletto/block) anchored cleanly at ground sole y=-10!
         const heelPost=[atH(-hf*.42,-10,-12.5),atH(hf*.42,-10,-12.5),atH(hf*.48,2,-11.5),atH(-hf*.48,2,-11.5)];
         const heelSide=[atH(0,-10,-12.5),atH(0,-10,-8.5),atH(0,-1,-7.5),atH(0,2,-12.0)];
         detail(heelSide,heelDark,INK,1.8);
         detail(heelPost,heelDark,INK,1.8);
         // Arched outsole connecting forefoot contact (z=8..23, y=-10) up into heel counter (z=-12, y=1)
         const archSole=[atH(-hf*.72,-10,22),atH(hf*.72,-10,22),atH(hf*.88,-10,8),atH(hf*.66,-4,-3),atH(hf*.56,1,-12),atH(-hf*.56,1,-12),atH(-hf*.66,-4,-3),atH(-hf*.88,-10,8)];
         detail(archSole,heelDark,INK,2.0);
         // Low-cut pump toe vamp + heel cup
         const vamp=[atH(-hf*.88,-8,7),atH(hf*.88,-8,7),atH(hf*.66,-7,22),atH(0,-5,23.5),atH(-hf*.66,-7,22)];
         const vampTop=[atH(-hf*.82,-6,6),atH(0,-2,15),atH(hf*.82,-6,6),atH(hf*.62,-6,21),atH(0,-4,23),atH(-hf*.62,-6,21)];
         const cup=[atH(-hf*.64,7,-12),atH(hf*.64,7,-12),atH(hf*.74,-2,-6),atH(-hf*.74,-2,-6)];
         detail(cup,heelCol,INK,1.8);
         detail(vamp,heelCol,INK,2.0);
         detail(vampTop,mix(heelCol,CREAM,.16),INK,1.6);
         // Subtle glossy highlight on toe vamp
         const sh1=P(atH(-hf*.22,-3.5,14)),sh2=P(atH(hf*.18,-3.5,18));
         line([sh1.x,sh1.y],[sh2.x,sh2.y],1.6,'rgba(255,255,255,.45)');
         c.restore();return;
       }
       if(shoeKind==='sandals'){
         const footSkin=isFarFrag?skinFar:skin;
         const strapCol=isFarFrag?'#543d2a':'#8a5d3b';
         const soleCol=isFarFrag?'#453428':'#6e5038';
         c.strokeStyle=INK;c.lineWidth=2.0;for(const q of all)c.stroke(path(q.pts));
         for(const q of all){
           c.fillStyle=q.layer===0?'#2b2528':q.layer===1?soleCol:footSkin;
           c.fill(path(q.pts));
         }
         for(const st of g.detail.sandalStraps)detail(st,strapCol,INK,1.5);
         // Small metallic buckle on upper strap
         const bk=P(g.detail.sandalStraps[1][1]);
         oval(bk.x,bk.y,2.0,2.0,'#e8c670',INK,.9);
         c.restore();return;
       }
       // Default: articulated sneakers with sock/collar cuff bridging shin into sneaker mouth with zero gap!
       const sockCol=isFarFrag?'#cfc9bc':'#e6e0d4';
       const colPts=g.detail.sockRim.map(P);
       paint(path(colPts),sockCol,INK,1.4);
       // Outline from the exterior only; no ink on individual mesh edges.
       c.strokeStyle=INK;c.lineWidth=2.2;for(const q of all)c.stroke(path(q.pts));
       for(const q of all){c.fillStyle=q.layer===0?(isFarFrag?'#c6c2b4':'#e7e2d0'):q.layer===1?(isFarFrag?'#9e9a91':'#c9c6b8'):colorS;c.fill(path(q.pts));if(q.layer>=2){c.save();c.globalAlpha=clamp(.13+Math.abs(q.normal.x)*.06,0,.27);c.fillStyle=q.z<leg.ankle.z?'#201d31':'#fff4db';c.fill(path(q.pts));c.restore();}}
       const near=g.detail.side.find(x=>x.side*g.right.z>.10);
       if(near){c.save();c.globalAlpha=.62;detail(near.points,isFarFrag?colorFar:color,INK,.8);c.restore();}
       if(leg.toeDir.z>.12){detail(g.detail.tongue,colorS,INK,.8);for(const pair of g.detail.laces){const [a,b]=pair.map(P);line([a.x,a.y],[b.x,b.y],1.5,CREAM);}const p=g.detail.toeCap.map(P);c.beginPath();c.moveTo(p[0].x,p[0].y);c.quadraticCurveTo(p[1].x,p[1].y,p[2].x,p[2].y);c.strokeStyle=INK;c.lineWidth=1;c.stroke();}
       else if(leg.toeDir.z<-.35)detail(g.detail.heel,colorS,INK,.6);
       if(roll>.05){const mc=g.detail.metatarsalCrease.map(P);c.save();c.globalAlpha=clamp(roll*2.2,0,.55);c.beginPath();c.moveTo(mc[0].x,mc[0].y);c.quadraticCurveTo(mc[1].x,mc[1].y,mc[2].x,mc[2].y);c.strokeStyle=INK;c.lineWidth=1.1;c.stroke();c.restore();}
       if(Math.abs(leg.toeDir.z)<.70){const side=g.right.z>=0?1:-1;for(let j=0;j<3;j++){const q=g.detail.laces[j][side>0?1:0].clone().add(new V(0,-1.4,0)),v=P(q),w=P(q.clone().addScaledVector(g.right,side*1.5).add(new V(0,-1.6,0)));line([v.x,v.y],[w.x,w.y],1.1,CREAM);}}
       c.restore();return;
     }
     if(pose.baseV2){
       const geom=shoeGeometry(skel,leg.ankle,leg.toeDir,roll),P=v=>solved.camera.project(v),a=geom.soleVertices.map(P),b=geom.top.map(P);
       const path=(points)=>'M'+points.map((v,i)=> (i?'L':'')+v.x+' '+v.y).join(' ')+'Z';
       // Visible mesh faces share exact 3D sole points used by the support solver.
       const faces=[[a[0],a[1],b[1],b[0]],[a[1],a[2],b[2],b[1]],[a[2],a[3],b[3],b[2]],[a[3],a[0],b[0],b[3]]].sort((x,y)=>x.reduce((n,v)=>n+(v.z||0),0)-y.reduce((n,v)=>n+(v.z||0),0));
       for(const face of faces){paint(path(face),dbgFill||(isFarFrag?colorFar:color),INK,2.3);const band=[face[0],face[1],{x:lerp(face[1].x,face[2].x,.22),y:lerp(face[1].y,face[2].y,.22)},{x:lerp(face[0].x,face[3].x,.22),y:lerp(face[0].y,face[3].y,.22)}];paint(path(band),dbgFill||CREAM,INK,1.4);}
       paint(path(b),dbgFill||(isFarFrag?colorFar:color),INK,2.3);return;
     }
     const toeDir=clamp(leg.toeDir.x*1.15,-1,1),absD=Math.abs(toeDir);
    const shoeHalf=Math.max(13,Math.min(21,skel.calfW*.69));
    const leftEdge=lerp(-shoeHalf,toeDir>0?-shoeHalf*.90:-shoeHalf*1.8,absD);
    const rightEdge=lerp(shoeHalf,toeDir>0?shoeHalf*1.8:shoeHalf*.90,absD);
    const shoeBody=dbgFill||(isFarFrag?mix(CREAM,INK,.14):CREAM),shoeAccent=dbgFill||(isFarFrag?colorFar:color);
    const angle=roll*toeDir;
    c.save();c.translate(lp.ankle.x,lp.ankle.y);c.rotate(angle);
    paint(`M${leftEdge*.48} -11 Q${leftEdge*.83} -10 ${leftEdge*.85} 0 Q${leftEdge} 3 ${leftEdge} 10 Q${leftEdge} 14 ${leftEdge*.7} 14 H${rightEdge*.78} Q${rightEdge} 13 ${rightEdge} 9 Q${rightEdge} 2 ${rightEdge*.7} 0 L${rightEdge*.44} -11Z`,shoeBody,INK,3.8);
    paint(`M${leftEdge*.48} -8 Q0 -11 ${rightEdge*.44} -8 L${rightEdge*.63} 4 H${leftEdge*.54}Z`,shoeAccent,null,0);
    line([leftEdge+3,8],[rightEdge-3,8],2.1,INK);
    c.restore();
  }
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';

  let pendingPhone=null,pendingGlass=null,pendingGeneric=null,pendingGeneric2=null,upperDrawn=false;
  function drawPhoneShared(h,col){
    renderHandRig3D(c,h,{}, {skin:col,includeProp:'compact',layer:'all',upperDepth:solved._upperDepth||null});
    solved.telemetry.phoneDepthComposite=h.telemetry.upperDepthComposite||null;
  }
  function drawGenericShared(h,col){const companion=solved.sheetSupport&&h.propSolid?.propType==='sheetEdge'?hands[solved.sheetSupport.slot]:null;renderHandRig3D(c,h,{}, {skin:col,includeProp:"compact",layer:"all",upperDepth:solved._upperDepth||null,companion});solved.telemetry.genericDepthComposite=h.telemetry.upperDepthComposite||null;}
  function drawGlassShared(h,col){renderHandRig3D(c,h,{}, {skin:col,includeProp:"compact",layer:"all",upperDepth:solved._upperDepth||null});solved.telemetry.glassDepthComposite=h.telemetry.upperDepthComposite||null;}
  for (const frag of drawOrder) {
    const isFarFrag = frag.z < torsoZ - 4;
    const dbgFill = debug.depth ? depthColor(frag.z) : null;

    if(frag.id==='lowerJoined'&&meshGarment){
      if(artLower&&renderCartoon9Lower(c,meshGarment.lower,solved,pants,skin,INK,sneakerGeometry,color)){}else if(meshGarment.isShorts||meshGarment.isSkirt||outfit==='dress'||outfit==='gown'){
        for(const k of ['left','right'].sort((a,b)=>legs[a].ankle.z-legs[b].ankle.z)){const leg=legs[k],lp=k==='left'?proj.legL:proj.legR,far=leg.knee.z<torsoZ-4;drawOrganicLegV4(c,{hip:[lp.hip.x,lp.hip.y],knee:[lp.knee.x,lp.knee.y],foot:[lp.ankle.x,lp.ankle.y+2.5],side:k==='left'?-1:1,isFar:far,isProfile:Math.abs(Math.sin(solved.bodyYaw))>.7,yaw:solved.bodyYaw,skel,upperCol:far?skinFar:skin,lowerCol:far?skinFar:skin,pantsCol:pants,pantsHi:CREAM,pantsDark:pantsFar,skinShadowCol:shade,pantsShadowCol:pantsFar,ink:INK,silMode:false,bareUpper:true,bareLower:true,bottom:'bare'});}
        if(meshGarment.isShorts)renderSkinnedGarment(c,meshGarment.shorts,solved.camera,pants,INK,pantsFar);
        else if(meshGarment.isSkirt)renderSkinnedGarment(c,meshGarment.skirt,solved.camera,pants,INK,pantsFar);
        else if(outfit!=='dress'&&outfit!=='gown')renderSkinnedGarment(c,meshGarment.lower,solved.camera,pants,INK,pantsFar);
      }else{
        renderSkinnedGarment(c,meshGarment.lower,solved.camera,pants,INK,pantsFar);
      }
      // Crisp illustrated details on pants, joggers, shorts & skirts (waistband, pockets, drawstrings, side stripes, pleats)
      if(!debug.depth&&!artLower&&outfit!=='dress'&&outfit!=='gown'){
        const frontP=Math.max(0,Math.cos(solved.bodyYaw)),sinP=Math.sin(solved.bodyYaw);
        const pw=Math.max(skel.waistHalf*.88,skel.hipSpread+skel.thighW*.32);
        const seamCol=mix(pants,INK,.44), hiStripe=mix(pants,CREAM,.74);
        c.save();
        if(bottom==='joggers'){
          // Sporty vertical side stripes along each leg + ribbed elastic ankle cuffs
          for(const k of ['left','right']){
            const side=k==='left'?-1:1, lp=k==='left'?proj.legL:proj.legR, leg=legs[k];
            const outX=side*Math.cos(solved.bodyYaw)*(skel.thighW*.40);
            const outK=side*Math.cos(solved.bodyYaw)*(skel.calfW*.38);
            const outA=side*Math.cos(solved.bodyYaw)*(skel.calfW*.30);
            if(Math.abs(Math.cos(solved.bodyYaw))>.22||side*sinP<0){
              c.beginPath();c.moveTo(lp.hip.x+outX,lp.hip.y+6);c.quadraticCurveTo(lp.knee.x+outK,lp.knee.y,lp.ankle.x+outA,lp.ankle.y-6);
              c.strokeStyle=hiStripe;c.lineWidth=2.6;c.stroke();
            }
            // Ribbed jogger ankle cuff
            const cw=Math.max(6.5,skel.calfW*.38);
            paint(`M${lp.ankle.x-cw} ${lp.ankle.y-9} Q${lp.ankle.x} ${lp.ankle.y-6} ${lp.ankle.x+cw} ${lp.ankle.y-9} V${lp.ankle.y-2} Q${lp.ankle.x} ${lp.ankle.y+1} ${lp.ankle.x-cw} ${lp.ankle.y-2}Z`,mix(pants,INK,.24),INK,1.6);
          }
          // Cream waist drawstring cords in front view
          if(frontP>.20){
            c.globalAlpha*=frontP;
            const px=proj.pelvis.x+sinP*pw*.35, py=proj.pelvis.y-2;
            line([px-3,py],[px-6,py+19],2.0,CREAM);line([px+3,py],[px+6,py+18],2.0,CREAM);
            oval(px,py,3.2,2.4,CREAM,INK,1.0);
          }
        }else if(bottom==='skirt'||bottom==='longSkirt'){
          // Waistband + soft vertical drape pleats clamped strictly to projected skirt mesh hem (never pokes out when seated!)
          const px=proj.pelvis.x, py=proj.pelvis.y-4;
          const hemRim=meshGarment.lower?.rims?.find(r=>r.name==='hem');
          let maxHemY=py+(bottom==='longSkirt'?skel.legSpan*.70:skel.legSpan*.36);
          if(hemRim?.ids?.length){
            const hemYs=hemRim.ids.map(id=>solved.camera.project(meshGarment.lower.points[id]).y);
            const avgHemY=hemYs.reduce((a,b)=>a+b,0)/hemYs.length;
            maxHemY=Math.min(maxHemY,avgHemY-4);
          }
          const drop=Math.max(12,maxHemY-(py+7));
          const bw=lerp(skel.profileChest*.8,pw,Math.abs(Math.cos(solved.bodyYaw)));
          paint(`M${px-bw} ${py-3} Q${px} ${py+2} ${px+bw} ${py-3} V${py+6} Q${px} ${py+10} ${px-bw} ${py+6}Z`,mix(pants,INK,.24),INK,1.6);
          c.strokeStyle=seamCol;c.lineWidth=1.5;c.globalAlpha*=.62;
          for(const u of [-.52,-.18,.18,.52]){
            c.beginPath();c.moveTo(px+u*bw*.88,py+7);c.quadraticCurveTo(px+u*bw*1.04,py+7+drop*.55,px+u*bw*1.12,py+7+drop);c.stroke();
          }
        }else if(frontP>.18){
          // Pants & shorts: subtle waist seam, fly stitch, and curved front pocket arcs
          c.globalAlpha*=frontP*.75;
          const px=proj.pelvis.x+sinP*pw*.35, py=proj.pelvis.y-3;
          const sw=pw*Math.max(.45,frontP);
          // Fly stitch
          c.beginPath();c.moveTo(px,py+2);c.lineTo(px,py+18);c.quadraticCurveTo(px+4,py+22,px,py+24);c.strokeStyle=seamCol;c.lineWidth=1.5;c.stroke();
          // Curved side pockets
          for(const sgn of [-1,1]){
            c.beginPath();c.moveTo(px+sgn*sw*.88,py+4);c.quadraticCurveTo(px+sgn*sw*.64,py+16,px+sgn*sw*.44,py+18);c.strokeStyle=seamCol;c.lineWidth=1.5;c.stroke();
          }
          // Subtle trouser belt on formal/pants
          if(bottom==='pants'&&['suit','tuxedo','shirt','polo','uniform','school','doctor'].includes(outfit)){
            paint(`M${px-sw*.96} ${py-4} H${px+sw*.96} V${py+3} H${px-sw*.96}Z`,'#221e28',INK,1.3);
            paint(`M${px-5} ${py-5} H${px+5} V${py+4} H${px-5}Z`,'#d9b56b',INK,1.1);
          }
        }
        c.restore();
      }
      if(!(artLower&&solved.telemetry.art4?.shoesIntegrated===2))for(const k of ['left','right'].sort((a,b)=>legs[a].ankle.z-legs[b].ankle.z)){const leg=legs[k],lp=k==='left'?proj.legL:proj.legR;shoe(lp,leg,leg.knee.z<torsoZ-4,null,k==='left'?pose.leftFootRoll||0:pose.rightFootRoll||0);}
    }else if(frag.id==='lowerJoined'){
      const pos=p=>[p.x,p.y],dp=buildDeformedTorsoGeometry({skel,bones:{pelvis:{pos:pos(proj.pelvis)},spineMid:{pos:pos(proj.spineMid)},collar:{pos:pos(proj.collar)}},pelvisYaw:solved.bodyYaw+(pose.pelvisTwist||0),chestYaw,squashX:pose.torsoSquash||1,squashY:1},pose.secondary||null);
      const waist=[dp.leftPts[0],dp.rightPts[0]].map(p=>[p[0],p[1]-3]);
      const items=['left','right'].map((k,i)=>{const l=legs[k],v=i?proj.legR:proj.legL,z=(l.hip.z+2*l.knee.z+l.ankle.z)*.25;return {hip:pos(v.hip),knee:pos(v.knee),foot:[v.ankle.x,v.ankle.y+2.5],z,isFar:z<torsoZ-4,slot:k};});
      const m=drawJoinedLowerGarment(c,{legs:items,waist,skel,bottom,pants,pantsFar,skin,skinFar,ink:INK,shade,hiCol:CREAM,wardrobe:pose.wardrobeV4===true});solved.telemetry.joinedSurface=m;
      for(const a of [...items].sort((x,y)=>x.z-y.z)){const k=a.slot,leg=legs[k],lp=k==='left'?proj.legL:proj.legR;shoe(lp,leg,a.isFar,null,k==='left'?pose.leftFootRoll||0:pose.rightFootRoll||0);}
    }else if (frag.id === 'legL' || frag.id === 'legR') {
      const isL=frag.id==='legL',lp=isL?proj.legL:proj.legR,leg=isL?legs.left:legs.right;
      const col=isFarFrag?pantsFar:pants,bare=bottom==='shorts';
      drawOrganicLegV4(c,{hip:[lp.hip.x,lp.hip.y],knee:[lp.knee.x,lp.knee.y],foot:[lp.ankle.x,lp.ankle.y-2],side:isL?-1:1,isFar:isFarFrag,isProfile:Math.abs(Math.sin(solved.bodyYaw))>.7,yaw:solved.bodyYaw,skel,upperCol:col,lowerCol:bare?(isFarFrag?skinFar:skin):col,pantsCol:col,pantsHi:CREAM,pantsDark:pantsFar,skinShadowCol:shade,pantsShadowCol:pantsFar,ink:INK,silMode:false,bareUpper:false,bareLower:bare,bottom});
      shoe(lp,leg,isFarFrag,null,isL?(pose.leftFootRoll||0):(pose.rightFootRoll||0));
    } else if (frag.id === 'thighL' || frag.id === 'thighR') {
      const lp = frag.id === 'thighL' ? proj.legL : proj.legR;
      const col = dbgFill || (isFarFrag ? pantsFar : pants);
      drawTaperedFragment(c, [lp.hip.x, lp.hip.y], [lp.knee.x, lp.knee.y], thighR * 1.06, calfR * 1.0, col, INK, 4.4);
    } else if (frag.id === 'shinL' || frag.id === 'shinR') {
      const lp = frag.id === 'shinL' ? proj.legL : proj.legR;
      const bare = bottom === 'shorts';
      const col = dbgFill || (bare ? (isFarFrag ? skinFar : skin) : (isFarFrag ? pantsFar : pants));
      drawTaperedFragment(c, [lp.knee.x, lp.knee.y], [lp.ankle.x, lp.ankle.y], calfR * 0.96, Math.max(6.2, calfR * 0.72), col, INK, 4.4);
    } else if (frag.id === 'footL' || frag.id === 'footR') {
      const isL = frag.id === 'footL';
      const lp = isL ? proj.legL : proj.legR;
      const leg = isL ? legs.left : legs.right;
      const toeDir = clamp(leg.toeDir.x * 1.15, -1, 1);
      const absD = Math.abs(toeDir);
      const leftEdge = lerp(-21, toeDir > 0 ? -19 : -40, absD);
      const rightEdge = lerp(21, toeDir > 0 ? 40 : 19, absD);
      const shoeBody = dbgFill || (isFarFrag ? mix(CREAM, INK, 0.14) : CREAM);
      const shoeAccent = dbgFill || (isFarFrag ? colorFar : color);
      c.save();
      c.translate(lp.ankle.x, lp.ankle.y);
      paint(`M${leftEdge * 0.78} -16 H${rightEdge * 0.78} Q${rightEdge + 2} -4 ${rightEdge} 12 H${leftEdge} Q${leftEdge - 2} -4 ${leftEdge * 0.78} -16Z`, shoeBody, INK, 4.0);
      paint(`M${leftEdge * 0.72} -12 H${rightEdge * 0.72} L${rightEdge * 0.56} 4 H${leftEdge * 0.56}Z`, shoeAccent, null, 0);
      paint(`M${leftEdge} 6 H${rightEdge} V14 Q${(leftEdge + rightEdge) * 0.5} 17 ${leftEdge} 14Z`, shoeBody, INK, 3.6);
      c.restore();
    } else if (frag.id === 'pelvis') {
      const cosY = Math.abs(Math.cos(solved.bodyYaw));
      const pelW = lerp((skel.profileChest + skel.profileBack) * 0.5, Math.max(skel.waistHalf * 0.94, skel.bellyHalf * 0.8), cosY);
      if(organic){
        // Waist fabric joins the two upper leg contours; no transverse black ball-joint ring.
        const x=proj.pelvis.x,y=proj.pelvis.y;
        paint(`M${x-pelW} ${y-8} Q${x} ${y-16} ${x+pelW} ${y-8} L${x+pelW*.87} ${y+12} Q${x} ${y+3} ${x-pelW*.87} ${y+12}Z`,pants,null,0);
      }else oval(proj.pelvis.x, proj.pelvis.y + 4, pelW, 17, dbgFill || pants, INK, 4.4);
    } else if (frag.id === 'torso'&&meshGarment){
      // Bare midriff skin behind crop tops so waist never shows a hollow background gap!
      if(outfit==='crop'&&!debug.depth){
        const mw=lerp((skel.profileChest+skel.profileBack)*.42,skel.waistHalf*.90,Math.abs(Math.cos(chestYaw)));
        const px=proj.pelvis.x, py=proj.pelvis.y, my=lerp(proj.pelvis.y,proj.spineMid.y,.92);
        paint(`M${px-mw} ${my} H${px+mw} L${px+mw*.96} ${py+4} Q${px} ${py+9} ${px-mw*.96} ${py+4}Z`,skin,INK,3.2);
      }
      const garmentCol=outfit==='doctor'?mix(color,'#f6f8fc',.72):color;
      if(!(artUpper&&renderCartoon9Upper(c,meshGarment.shirt,solved,garmentCol,skin,INK,meshGarment.longSleeve)))renderSkinnedGarment(c,meshGarment.shirt,solved.camera,garmentCol,INK,colorFar);
      const frontVis=Math.max(0,Math.cos(chestYaw)),sinY=Math.sin(chestYaw),waW=Math.max(skel.waistHalf,skel.bellyHalf*.9);
      const torsoH=Math.max(40,Math.hypot(proj.pelvis.x-proj.collar.x,proj.pelvis.y-proj.collar.y));
      const sc=clamp(skel.chestHalf/44,.82,1.38);
      if(!debug.depth&&frontVis>.12){
        c.save();c.globalAlpha*=frontVis;
        const shiftX=sinY*waW*.42;
        c.translate(proj.collar.x+shiftX,proj.collar.y+4);c.scale(Math.max(.4,frontVis)*sc,1);
        if((outfit==='polo'||outfit==='shirt'||outfit==='blouse')&&!(solved.joinAnimeNeck&&solved.neckJoinStyle==='cartoon9')){
          const colFill=outfit==='shirt'||outfit==='blouse'?CREAM:color;
          paint('M-22 -2 Q-11 10 0 15 L-8 24 L-26 6Z M22 -2 Q11 10 0 15 L8 24 L26 6Z',colFill,INK,2.6);
          const btns=outfit==='polo'?[26,41]:[26,42,58];
          for(const by of btns)oval(0,by,2.6,2.6,CREAM,INK,1.6);
        }else if(outfit==='tee'&&!(solved.joinAnimeNeck&&solved.neckJoinStyle==='cartoon9')){
          // Crisp ribbed crewneck collar + stitched chest pocket
          paint('M-20 -1 Q0 14 20 -1 Q18 9 0 19 Q-18 9 -20 -1Z',mix(color,INK,.18),INK,2.0);
          paint('M10 30 H24 V44 Q17 48 10 44Z',mix(color,INK,.10),INK,1.6);
        }else if(outfit==='sweater'&&!artUpper){
          // Cozy ribbed crewneck + knit chest stripe band + ribbed bottom hem
          const rib=mix(color,INK,.22), band=mix(color,CREAM,.58);
          paint('M-22 -2 Q0 14 22 -2 Q20 11 0 21 Q-20 11 -22 -2Z',rib,INK,2.2);
          paint(`M${-waW/sc*.84} 34 H${waW/sc*.84} V50 H${-waW/sc*.84}Z`,band,INK,1.7);
          paint(`M${-waW/sc*.84} 40 H${waW/sc*.84} V44 H${-waW/sc*.84}Z`,rib,null,0);
          const hy=torsoH-8;
          paint(`M${-waW/sc*.82} ${hy} H${waW/sc*.82} V${hy+10} H${-waW/sc*.82}Z`,rib,INK,1.6);
        }else if(outfit==='jersey'){
          // Athletic contrast V-neck + chest sport number + side trim
          const trim=CREAM;
          if(!(solved.joinAnimeNeck&&solved.neckJoinStyle==='cartoon9'))paint('M-20 -1 L0 20 L20 -1 L14 -1 L0 12 L-14 -1Z',trim,INK,1.8);
          c.save();c.fillStyle=trim;c.strokeStyle=INK;c.lineWidth=3.0;c.font='900 28px Montserrat,Arial';c.textAlign='center';c.textBaseline='middle';
          const num=String(((actorRig.index||0)*7+10)%89+10);
          c.strokeText(num,0,48);c.fillText(num,0,48);c.restore();
        }else if(outfit==='dress'||outfit==='gown'){
          // Sculpted sweetheart/V neckline + cinched waist ribbon/sash + soft skirt pleats
          const sash=outfit==='gown'?'#f2d272':mix(color,INK,.28);
          paint('M-18 -2 Q0 22 18 -2 Q0 8 -18 -2Z',skin,INK,2.0);
          const wy=torsoH*.78;
          paint(`M${-waW/sc*.78} ${wy} H${waW/sc*.78} V${wy+10} H${-waW/sc*.78}Z`,sash,INK,1.8);
          oval(0,wy+5,5.5,5.0,outfit==='gown'?CREAM:mix(sash,CREAM,.35),INK,1.5);
          const skDrop=outfit==='gown'?skel.legSpan*.88:skel.legSpan*.46;
          c.save();c.strokeStyle=mix(color,INK,.34);c.lineWidth=1.6;c.globalAlpha*=.62;
          for(const u of [-.48,-.16,.16,.48]){c.beginPath();c.moveTo(u*waW/sc*.7,wy+11);c.quadraticCurveTo(u*waW/sc*.95,wy+skDrop*.55,u*waW/sc*1.12,wy+skDrop);c.stroke();}
          c.restore();
        }else if(outfit==='tank'){
          // Deep scoop neckline showing skin + ribbed athletic straps
          paint('M-18 -3 Q0 28 18 -3Z',skin,INK,2.2);
          line([-22,0],[-20,26],2.0,mix(color,INK,.26));
          line([22,0],[20,26],2.0,mix(color,INK,.26));
        }else if(outfit==='crop'){
          paint('M-18 -1 Q0 13 18 -1 Q16 8 0 17 Q-16 8 -18 -1Z',mix(color,INK,.18),INK,1.8);
          const cy=torsoH*.74;
          paint(`M${-waW/sc*.82} ${cy} H${waW/sc*.82} V${cy+7} H${-waW/sc*.82}Z`,mix(color,INK,.22),INK,1.6);
        }else if(outfit==='cloak'){
          // Dramatic draped shoulder mantle + twin gold clasp chain
          const mantle=mix(color,INK,.28);
          paint('M-34 2 Q0 28 34 2 L28 36 Q0 52 -28 36Z',mantle,INK,2.2);
          paint('M-16 14 Q0 26 16 14',null,'#f2c94c',2.6);
          oval(-16,14,5,5,'#f2c94c',INK,1.6);oval(16,14,5,5,'#f2c94c',INK,1.6);
        }else if(outfit==='doctor'&&!(solved.joinAnimeNeck&&solved.neckJoinStyle==='cartoon9')){
          // Lab coat inner shirt V, crisp lapels, front split down into coat skirt, chest pocket
          paint('M-15 0 L0 36 L15 0Z',color,INK,2.0);
          paint('M-24 -2 L-14 0 L0 36 L-12 42 L-27 12Z M24 -2 L14 0 L0 36 L12 42 L27 12Z','#fafcff',INK,2.2);
          line([0,36],[0,torsoH+42],2.0,INK);
          for(const by of [44,64,84])oval(5,by,2.4,2.4,'#dbe6f2',INK,1.4);
          paint(`M12 42 H26 V56 Q19 59 12 56Z`,'#eef3f9',INK,1.6);
        }else if(outfit==='coat'||outfit==='trench'){
          // Wide notched coat/trench lapels + double-breasted buttons + waist belt + lower vent
          const lapelCol=mix(color,INK,.18), beltCol=mix(color,INK,.42);
          paint('M-14 0 L0 32 L14 0Z',mix(pants,CREAM,.45),INK,1.8);
          paint('M-26 -2 L-13 0 L0 32 L-16 40 L-29 14Z M26 -2 L13 0 L0 32 L16 40 L29 14Z',lapelCol,INK,2.2);
          line([0,32],[0,torsoH+44],2.0,INK);
          for(const by of [42,60])for(const bx of [-7,7])oval(bx,by,2.3,2.3,INK,INK,1.2);
          const byBelt=torsoH*.74;
          paint(`M${-waW/sc*.84} ${byBelt} H${waW/sc*.84} V${byBelt+9} H${-waW/sc*.84}Z`,beltCol,INK,1.8);
          paint(`M-6 ${byBelt-1} H6 V${byBelt+10} H-6Z`,'#d9b56b',INK,1.5);
        }else if(outfit==='jacket'&&!artUpper){
          // Open jacket center tee strip + collar lapels + vertical edge trim
          const innerTee=mix(color,CREAM,.82);
          paint(`M-11 2 H11 V${torsoH+4} H-11Z`,innerTee,INK,2.0);
          paint('M-23 -2 L-11 2 L-11 32 L-25 14Z M23 -2 L11 2 L11 32 L25 14Z',mix(color,INK,.15),INK,2.0);
        }else if(outfit==='hoodie'&&!artUpper){
          // Draped hoodie collar fold + cream drawstrings + front kangaroo pocket
          const hoodCol=mix(color,INK,.16);
          paint('M-24 -2 Q0 16 24 -2 Q22 14 0 21 Q-22 14 -24 -2Z',hoodCol,INK,2.2);
          line([-7,16],[-8,40],2.2,CREAM);line([7,16],[8,40],2.2,CREAM);
          const pkY=torsoH*.64;
          paint(`M-22 ${pkY} H22 L28 ${pkY+24} H-28Z`,mix(color,INK,.12),INK,1.8);
        }else if(outfit==='suit'||outfit==='tuxedo'||outfit==='school'){
          const lapCol=outfit==='tuxedo'?'#171924':mix(color,INK,.20);
          paint('M-15 0 L0 38 L15 0Z',CREAM,INK,1.8);
          paint('M-26 -2 L-14 0 L0 38 L-15 44 L-28 14Z M26 -2 L14 0 L0 38 L15 44 L28 14Z',lapCol,INK,2.2);
          if(outfit==='tuxedo'){paint('M-11 6 L0 12 L-11 18 Z M11 6 L0 12 L11 18 Z','#1c1f2b',INK,1.6);oval(0,12,3.4,3.4,'#2d3345',INK,1.4);}
          else{paint('M-4 10 H4 L6 34 L0 40 L-6 34 Z',outfit==='school'?'#9e2a35':'#b83240',INK,1.6);}
          line([0,38],[0,torsoH+2],1.8,INK);
          if(outfit==='school')oval(15,36,5.5,6.5,'#f0c040',INK,1.4);
          else paint('M11 32 H23 V37 H11 Z',CREAM,INK,1.4);
        }else if(outfit==='uniform'||outfit==='tactical'){
          const badgeCol=outfit==='tactical'?'#3b4452':'#f0c040';
          paint('M-22 -2 L0 14 L22 -2 L14 20 L0 14 L-14 20 Z',mix(color,INK,.18),INK,2.0);
          if(outfit==='tactical'){
            paint(`M-24 18 H24 V${torsoH*.72} H-24 Z`,'#2c3440',INK,2.2);
            paint('M-18 26 H-4 V42 H-18 Z M4 26 H18 V42 H4 Z','#3f4a59',INK,1.6);
          }else{
            oval(14,26,5.5,6.5,badgeCol,INK,1.5);
            paint('M-22 24 H-8 V36 H-22 Z',mix(color,INK,.15),INK,1.5);
          }
          const byB=torsoH*.84;paint(`M${-waW/sc*.84} ${byB} H${waW/sc*.84} V${byB+8} H${-waW/sc*.84} Z`,'#1f2430',INK,1.8);
          paint(`M-6 ${byB-1} H6 V${byB+9} H-6 Z`,'#d9b56b',INK,1.4);
        }else if(outfit==='armor'){
          paint('M-26 4 L0 18 L26 4 L22 46 L0 56 L-22 46 Z',mix(color,'#cbd6e2',.35),INK,2.2);
          oval(0,30,8.5,8.5,'#5cf0ff',INK,1.8);
          line([-22,56],[22,56],2.4,INK);line([-18,70],[18,70],2.2,INK);
        }else if(outfit==='gi'){
          paint('M-20 0 L12 52 L22 48 L-8 -2 Z M20 0 L-12 52 L-22 48 L8 -2 Z',mix(color,INK,.12),INK,2.2);
          const byB=torsoH*.74;paint(`M${-waW/sc*.86} ${byB} H${waW/sc*.86} V${byB+10} H${-waW/sc*.86} Z`,'#1e1c24',INK,2.0);
          paint(`M-6 ${byB+6} L-14 ${byB+30} H-6 L0 ${byB+12} L6 ${byB+30} H14 L6 ${byB+6} Z`,'#1e1c24',INK,1.8);
        }else if(outfit==='overalls'){
          const denim=mix(pants,'#3b6998',.45);
          paint(`M-22 24 H22 V${torsoH+4} H-22 Z`,denim,INK,2.2);
          paint('M-20 -2 H-12 V26 H-20 Z M12 -2 H20 V26 H12 Z',denim,INK,2.0);
          oval(-16,24,2.8,2.8,'#f0c040',INK,1.4);oval(16,24,2.8,2.8,'#f0c040',INK,1.4);
          paint('M-11 34 H11 V50 H-11 Z',mix(denim,INK,.14),INK,1.6);
        }else if(outfit==='pajamas'){
          paint('M-20 -2 Q-10 12 0 14 Q10 12 20 -2',null,INK,2.2);
          for(const [sx,sy] of [[-14,32],[14,28],[-10,60],[12,56],[0,44]])oval(sx,sy,3.2,3.2,'#f7d959',INK,1.1);
        }else if(outfit==='leather'){
          paint('M-14 0 L0 30 L14 0 Z','#f2eee6',INK,1.8);
          paint('M-26 -2 L-12 0 L2 32 L-16 38 L-28 14 Z M24 -2 L12 0 L4 24 L26 12 Z','#262834',INK,2.2);
          line([4,24],[-8,torsoH],2.2,'#cfd6df');
        }else if(outfit==='cardigan'||outfit==='vest'){
          paint(`M-13 0 L0 38 L13 0 Z`,CREAM,INK,1.8);
          line([0,38],[0,torsoH+2],2.0,INK);
          for(const by of [44,58,72])oval(5,by,2.2,2.2,CREAM,INK,1.4);
        }else if(outfit==='gothic'){
          paint('M-26 -16 L-12 2 L-22 14 Z M26 -16 L12 2 L22 14 Z','#261424',INK,2.2);
          paint('M-10 4 H10 L13 28 Q0 38 -13 28 Z','#a81d32',INK,2.0);
        }else if(outfit==='superhero'){
          paint('M0 16 L16 30 L0 48 L-16 30 Z','#f2c249',INK,2.2);
          const byB=torsoH*.82;paint(`M${-waW/sc*.84} ${byB} H${waW/sc*.84} V${byB+9} H${-waW/sc*.84} Z`,'#f2c249',INK,1.8);
        }else if(outfit==='tattered'){
          line([-18,32],[-6,40],2.2,INK);line([8,48],[20,56],2.2,INK);line([-12,68],[4,62],2.0,INK);
        }
        // Body accessories anchored to collar/torso (tie, bowtie, chain, backpack straps)
        const acc=spec.accessory||'none';
        if(acc==='tie'){
          paint('M-5 10 H5 L7 22 L0 30 L-7 22 Z','#9e2a35',INK,1.8);
          paint('M-4 24 H4 L8 68 L0 78 L-8 68 Z','#b83240',INK,2.0);
          line([-3,36],[4,42],1.8,'#f0c040');line([-5,52],[5,58],1.8,'#f0c040');
        }else if(acc==='bowtie'){
          paint('M-17 7 L0 15 L-17 23 Q-20 15 -17 7 Z M17 7 L0 15 L17 23 Q20 15 17 7 Z','#b83240',INK,1.9);
          oval(0,15,4.6,4.6,'#8f222d',INK,1.7);
        }else if(acc==='chain'){
          if(spec.cartoon9Look){const lk=spec.cartoon9Look,cc=lk.chainColor||'#f0c040',n=Math.max(1,Math.min(3,lk.chainLayers||1));for(let k=0;k<n;k++){const a=18+k*5,h=34+k*10,p=`M-${a} 4 Q0 ${h} ${a} 4`;paint(p,null,INK,6.8);paint(p,null,cc,4.0);}
          const py=23+(n-1)*5;if(lk.pendant==='square')paint(`M-6 ${py-6} H6 V${py+6} H-6 Z`,cc,INK,2);else if(lk.pendant==='diamond')paint(`M0 ${py-8} L7 ${py} L0 ${py+8} L-7 ${py} Z`,cc,INK,2);else if(lk.pendant!=='none')oval(0,py,6.8,6.8,cc,INK,2);
          }else{paint('M-18 4 Q0 40 18 4',null,INK,6.6);paint('M-18 4 Q0 40 18 4',null,'#f0c040',3.6);oval(0,26,6.8,6.8,'#f7d35c',INK,2.0);oval(-2,24,2.0,2.0,'#fff8d6',null,0);}
        }else if(acc==='backpack'){
          const strapW=Math.max(18,skel.shoulderHalf/sc*.62);
          for(const sgn of [-1,1]){
            paint(`M${sgn*(strapW-4)} 1 H${sgn*(strapW+4)} L${sgn*(strapW+1)} ${torsoH*.78} H${sgn*(strapW-7)} Z`,'#2f4769',INK,2.0);
          }
          paint(`M${-strapW+2} ${torsoH*.34} H${strapW-2} V${torsoH*.34+6} H${-strapW+2} Z`,'#22354f',INK,1.4);
          paint(`M-5 ${torsoH*.34-1} H5 V${torsoH*.34+7} H-5 Z`,'#96a8bd',INK,1.2);
        }
        c.restore();
      }
      // Back-side details (hoodie back hood & chain neck arc at 180°)
      if(!debug.depth&&Math.cos(chestYaw)<-.15){
        const bVis=Math.max(0,-Math.cos(chestYaw));
        c.save();c.globalAlpha*=bVis;c.translate(proj.collar.x,proj.collar.y+4);
        if(outfit==='hoodie'&&!artUpper){
          const hw=skel.shoulderHalf*.62;
          paint(`M${-hw} 0 Q0 -8 ${hw} 0 Q${hw*1.04} 28 0 38 Q${-hw*1.04} 28 ${-hw} 0 Z`,mix(color,INK,.18),INK,2.2);
        }
        if(spec.accessory==='chain'){
          paint('M-16 2 Q0 12 16 2',null,INK,5.6);
          paint('M-16 2 Q0 12 16 2',null,'#f0c040',2.8);
        }
        c.restore();
      }
      if(!debug.depth&&(spec.accessory==='scarf')){
        const frontS=Math.max(0,Math.cos(chestYaw)),shiftS=sinY*waW*.36;
        c.save();c.translate(proj.collar.x+shiftS,proj.collar.y+5);
        paint(`M${-waW*.66} -4 Q0 11 ${waW*.66} -4 Q${waW*.70} 14 0 20 Q${-waW*.70} 14 ${-waW*.66} -4 Z`,'#c9404a',INK,2.4);
        paint(`M${-waW*.52} 4 Q0 14 ${waW*.52} 4`,null,'#f5d278',2.0);
        if(frontS>.12){
          c.globalAlpha*=frontS;
          paint('M6 12 H22 L25 56 H9 Z','#b5333d',INK,2.2);
          line([8,28],[23,28],2.4,'#f5d278');line([9,42],[24,42],2.4,'#f5d278');
          for(let fx=11;fx<=23;fx+=4)line([fx,56],[fx,63],1.8,INK);
        }
        c.restore();
      }
      upperDrawn=true;
      if(pendingPhone){drawPhoneShared(pendingPhone.hand,pendingPhone.col);pendingPhone=null;} if(pendingGlass){drawGlassShared(pendingGlass.hand,pendingGlass.col);pendingGlass=null;} if(pendingGeneric){drawGenericShared(pendingGeneric.hand,pendingGeneric.col);pendingGeneric=null;} if(pendingGeneric2){drawGenericShared(pendingGeneric2.hand,pendingGeneric2.col);pendingGeneric2=null;}
    } else if (frag.id === 'torso') {
      const cosY = Math.abs(Math.cos(chestYaw));
      const sinY = Math.sin(chestYaw);
      const frontW = cosY * cosY, profW = 1 - frontW;
      const shW = lerp((skel.profileChest + skel.profileBack) * 0.52, skel.shoulderHalf * 0.98, frontW);
      const waW = lerp((skel.profileChest + skel.profileBack) * 0.48, Math.max(skel.waistHalf, skel.bellyHalf * 0.9), frontW);
      const pPel = [proj.pelvis.x, proj.pelvis.y + 4];
      const pCol = [proj.collar.x, proj.collar.y];
      const { u: up, n: right } = segBasis2D(pPel, pCol, [0, -1]);
      // Note right from pPel->pCol (up ≈ (0,-1)) is (-(-1), 0) = (+1, 0)
      const rVec = [-up[1], up[0]];
      const topL = [pCol[0] - rVec[0] * shW, pCol[1] - rVec[1] * shW];
      const topR = [pCol[0] + rVec[0] * shW, pCol[1] + rVec[1] * shW];
      const botL = [pPel[0] - rVec[0] * waW, pPel[1] - rVec[1] * waW];
      const botR = [pPel[0] + rVec[0] * waW, pPel[1] + rVec[1] * waW];
      const topMid = [pCol[0] + up[0] * 10, pCol[1] + up[1] * 10];
      const botMid = [pPel[0] - up[0] * 12, pPel[1] - up[1] * 12];
      let tp = new Path2D();
      tp.moveTo(topL[0], topL[1]);
      tp.quadraticCurveTo(topMid[0], topMid[1], topR[0], topR[1]);
      tp.lineTo(botR[0], botR[1]);
      tp.quadraticCurveTo(botMid[0], botMid[1], botL[0], botL[1]);
      tp.closePath();
      let deform=null;
      if(opts.performanceSurface===true&&!debug.depth){
        const pos=p=>[p.x,p.y];
        deform=buildDeformedTorsoGeometry({skel,bones:{pelvis:{pos:pos(proj.pelvis),rot:pose.pelvisTilt||0},spineMid:{pos:pos(proj.spineMid)},collar:{pos:pos(proj.collar),rot:pose.chestLeanX||0}},pelvisYaw:solved.bodyYaw+(pose.pelvisTwist||0),chestYaw,squashX:pose.torsoSquash||1,squashY:1},pose.secondary||null);
        tp=deform.path;
      }
      paint(tp, dbgFill || color, INK, 4.8);
      // Hem band & front polo collar/buttons projected cleanly by 3D chest orientation
      c.save();
      c.clip(tp);
      if(deform&&pose.wardrobeV4){paintClothVolume(c,deform,skel,pose,solved,color,dark,CREAM);}
      if(deform&&!pose.wardrobeV4){const ls=deform.leftPts,rs=deform.rightPts;c.save();c.globalAlpha=.20;paint(`M${rs[4][0]} ${rs[4][1]} Q${rs[2][0]-16} ${rs[2][1]} ${rs[0][0]-9} ${rs[0][1]} L${rs[0][0]+20} ${rs[0][1]+14} H${rs[4][0]+20}Z`,dark,null,0);c.restore();}
      paint(`M${botL[0]} ${botL[1] - 12} Q${botMid[0]} ${botMid[1] - 10} ${botR[0]} ${botR[1] - 12} L${botR[0]} ${botR[1] + 6} H${botL[0]}Z`, dbgFill || dark, INK, 3.6);
      const frontVis = Math.max(0, Math.cos(chestYaw));
      if (!debug.depth && outfit === 'polo' && frontVis > 0.08) {
        c.save();
        c.globalAlpha *= frontVis;
        const shiftX = sinY * waW * 0.45;
        c.translate(pCol[0] + shiftX, pCol[1] + 4);
        c.scale(Math.max(0.4, frontVis), 1);
        paint('M-24 -2 Q-12 11 0 17 L-9 27 L-28 7Z M24 -2 Q12 11 0 17 L9 27 L28 7Z', color, INK, 3.0);
        for (const by of [28, 44]) oval(0, by, 2.8, 2.8, CREAM, INK, 1.8);
        c.restore();
      }
      c.restore();
      paint(tp, null, INK, 4.8);
    } else if (frag.id === 'neck') {
      if(solved.joinAnimeNeck)continue;
      const nw = skel.neckWidth;
      drawTaperedFragment(c, [proj.collar.x, proj.collar.y + 4], [proj.headBase.x, proj.headBase.y - 4], nw * 0.94, nw * 0.86, dbgFill || shade, INK, 4.2);
    } else if (frag.id === 'head') {
      if (debug.depth) {
        paint(evalHead.silhouettePath, dbgFill, INK, 4.6);
      } else if (headMode === 'proxy') {
        renderHeadFromProxy3D(c, evalHead, debug);
      } else {
        if(wantsAnimeVisualHead(spec,opts)&&!debug.proxy&&!debug.landmarks&&!debug.bones){
          evalHead.captureDepth=handOverHead||pose.headContactWeight>0||(pose.facepalmContact?.weight>0)||(pose.headReach?.weight>0);
          evalHead.neckSurface=solved.joinAnimeNeck?solved._upperDepth:null;
          solved.telemetry.animeHead=renderAnimeHead(c,evalHead);
          const hd=evalHead.depthSurface,up=solved._upperDepth;
          if(hd&&up?.canvas){
            const cv=document.createElement('canvas');cv.width=up.w;cv.height=up.h;
            const g=cv.getContext('2d');g.drawImage(up.canvas,0,0);const im=g.getImageData(0,0,up.w,up.h);
            const cs=Math.cos(hd.roll),sn=Math.sin(hd.roll);let shown=0;
            for(let y=0;y<up.h;y++)for(let x=0;x<up.w;x++){
              const i=y*up.w+x,p=i*4,dx=up.x0+(x+.5)/up.S-hd.centerX,dy=up.y0+(y+.5)/up.S-hd.centerY;
              const X=Math.floor(((cs*dx+sn*dy)/hd.scale-hd.x0)*hd.S),Y=Math.floor(((-sn*dx+cs*dy)/hd.scale-hd.y0)*hd.S);
              const k=Y*hd.w+X,inside=X>=0&&X<hd.w&&Y>=0&&Y<hd.h&&hd.id[k]!==0;
              if(!inside||!up.ids[i]||(solved.joinAnimeNeck&&up.ids[i]===11)||up.zbuf[i]<=hd.centerZ+hd.zbuf[k]*hd.worldScale+.4)im.data[p+3]=0;
              else if(im.data[p+3])shown++;
            }
            g.putImageData(im,0,0);c.drawImage(cv,up.x0,up.y0,up.w/up.S,up.h/up.S);
            solved.telemetry.headContactSleevePixels=shown;
          }
        }
        else if(cartoon9&&supportsCartoon9Head(spec)&&!debug.proxy&&!debug.landmarks&&!debug.bones){
          evalHead.captureDepth=handOverHead||pose.headContactWeight>0||(pose.facepalmContact?.weight>0)||(pose.headReach?.weight>0);
          evalHead.neckSurface=solved.joinAnimeNeck?solved._upperDepth:null;
          solved.telemetry.cartoon9Head=renderCartoon9Head(c,evalHead);
          // Recompose only cloth that is physically in front of the skull. The
          // original far sleeve stays behind; a profile arm must not vanish.
          const hd=evalHead.depthSurface,up=solved._upperDepth;
          if(hd&&up?.canvas){
            const cv=document.createElement('canvas');cv.width=up.w;cv.height=up.h;
            const g=cv.getContext('2d');g.drawImage(up.canvas,0,0);const im=g.getImageData(0,0,up.w,up.h);
            const cs=Math.cos(hd.roll),sn=Math.sin(hd.roll);let shown=0;
            for(let y=0;y<up.h;y++)for(let x=0;x<up.w;x++){
              const i=y*up.w+x,p=i*4,dx=up.x0+(x+.5)/up.S-hd.centerX,dy=up.y0+(y+.5)/up.S-hd.centerY;
              const X=Math.floor(((cs*dx+sn*dy)/hd.scale-hd.x0)*hd.S),Y=Math.floor(((-sn*dx+cs*dy)/hd.scale-hd.y0)*hd.S);
              const k=Y*hd.w+X,inside=X>=0&&X<hd.w&&Y>=0&&Y<hd.h&&hd.id[k]!==0;
              if(!inside||!up.ids[i]||(solved.joinAnimeNeck&&up.ids[i]===11)||up.zbuf[i]<=hd.centerZ+hd.zbuf[k]*hd.worldScale+.4)im.data[p+3]=0;
              else if(im.data[p+3])shown++;
            }
            g.putImageData(im,0,0);c.drawImage(cv,up.x0,up.y0,up.w/up.S,up.h/up.S);
            solved.telemetry.headContactSleevePixels=shown;
          }
        }
        else renderCalibratedV3Head(c, evalHead, debug);
      }
    } else if (frag.id === 'upperArmL' || frag.id === 'upperArmR' || frag.id === 'forearmL' || frag.id === 'forearmR') {
      if (artUpper || (meshGarment && meshGarment.longSleeve && !debug.depth)) continue;
      const sideKey = frag.id.endsWith('L') ? 'L' : 'R';
      const ap = sideKey === 'L' ? proj.armL : proj.armR;
      const shPt=meshGarment&&!meshGarment.isSleeveless?[lerp(ap.sh.x,ap.el.x,.16),lerp(ap.sh.y,ap.el.y,.16)]:[ap.sh.x, ap.sh.y], elPt = [ap.el.x, ap.el.y], haPt = [ap.ha.x, ap.ha.y];
      const baseCol = dbgFill || (shortSleeve ? (isFarFrag ? skinFar : skin) : (isFarFrag ? colorFar : color));

      if (armUnified[sideKey]) {
        if (!armDrawn[sideKey]) {
          armDrawn[sideKey] = true;
          const armSkel=meshGarment?{...skel,upperArmW:Math.min(skel.upperArmW,skel.forearmW*1.04),anatomy:{...skel.anatomy,muscle:0}}:skel;
          if(organic)drawOrganicArmV4(c,{shoulder:shPt,elbow:elPt,hand:haPt,side:sideKey==='L'?-1:1,isFar:isFarFrag,skel:armSkel,col:baseCol,shoulderSleeveCol:isFarFrag?colorFar:color,cuffCol:dark,shadowCol:shortSleeve?shade:dark,hiCol:CREAM,sleeveShadowCol:dark,ink:INK,silMode:false,shortSleeve:shortSleeve&&!meshGarment,sleeveless:!!meshGarment,jointRoot:joined&&!meshGarment?[lerp(proj.spineMid.x,proj.collar.x,.77),lerp(proj.spineMid.y,proj.collar.y,.77)]:null});
          else drawUnifiedArm(c, shPt, elPt, haPt, upArmR * 1.04, foArmR * 0.94, Math.max(5.6, foArmR * 0.66), baseCol, INK, 4.3);
          if (!organic && shortSleeve && !debug.depth) {
            drawShortSleeve(c, shPt, elPt, upArmR * 1.18, upArmR * 1.14, isFarFrag ? colorFar : color, INK, 4.2);
          }
        }
      } else if (frag.id.startsWith('upperArm')) {
        drawTaperedFragment(c, shPt, elPt, upArmR * 1.04, foArmR * 0.96, baseCol, INK, 4.3);
        if (shortSleeve && !meshGarment && !debug.depth) {
          drawShortSleeve(c, shPt, elPt, upArmR * 1.18, upArmR * 1.14, isFarFrag ? colorFar : color, INK, 4.2);
        }
      } else {
        drawTaperedFragment(c, elPt, haPt, foArmR * 0.94, Math.max(5.6, foArmR * 0.66), baseCol, INK, 4.2);
      }
    } else if (frag.id === 'handL' || frag.id === 'handR' || frag.id === 'handL_back' || frag.id === 'handL_front' || frag.id === 'handR_back' || frag.id === 'handR_front') {
      const isL = frag.id.startsWith('handL');
      const isBackPass = frag.id.endsWith('_back');
      const isFrontPass = frag.id.endsWith('_front');
      const ap = isL ? proj.armL : proj.armR;
      const arm = isL ? arms.left : arms.right;
      const shand = isL ? hands?.left : hands?.right;
      const handCol = dbgFill || (isFarFrag ? skinFar : skin);
      if (handMode === 'rig3d' && shand && !debug.depth) {
        if(opts.skipHand===(isL?'left':'right'))continue;
        if(artUpper&&shand.wristJoinInUpper?.fused&&!debug.bones&&!debug.landmarks&&!debug.occlusion)continue;
        if(arm.sheetSupport&&pose.anatomy&&!debug.bones&&!debug.landmarks&&!debug.occlusion)continue;
        if((arm.hasPhone&&solved.phoneSolidWorld||arm.hasGlass&&solved.glassSolidWorld||arm.hasGeneric&&solved.genericSolidWorld?.civilianId||arm.hasGeneric2&&solved.generic2SolidWorld?.civilianId)&&pose.anatomy&&!debug.bones&&!debug.landmarks&&!debug.occlusion)continue;
        const layer = isBackPass ? 'behindProp' : isFrontPass ? 'inFrontOfProp' : 'all';
        const propZ = (arm.hasGlass && solved.glassAnchorWorld) ? solved.glassAnchorWorld.z : (arm.hasPhone && solved.phoneAnchorWorld) ? solved.phoneAnchorWorld.z : shand.palmCenterWorld.z;
        renderHandRig3D(c, shand, { rig: !!debug.bones, contacts: !!debug.landmarks, occlusion: !!debug.occlusion }, {
          skin: handCol, isFar: artUpper?false:isFarFrag, layer, propDepthZ: propZ, upperDepth:artUpper?solved._upperDepth:null,weldWrist:!!artUpper
        });
      } else if (!isBackPass) {
        const isBack = Math.cos(chestYaw) < -0.5;
        const sinY = Math.sin(chestYaw);
        const mirrorTorso = !isBack && sinY < -0.45;
        const slot = handSlotForSide(arm.side, isBack, false);
        const forearmDir = Math.sign(ap.ha.x - ap.el.x) || arm.side;
        const { u: faU } = segBasis2D([ap.el.x, ap.el.y], [ap.ha.x, ap.ha.y], [arm.side, 0]);
        const hScale = clamp(skel.forearmW / 27, 0.84, 1.18);
        const palmPos = [ap.ha.x + faU[0] * 4.5 * hScale, ap.ha.y + faU[1] * 4.5 * hScale];
        drawArticulatedHand(drawH, palmPos, [ap.el.x, ap.el.y], Math.abs(sinY) > 0.55 ? Math.sign(sinY) : arm.side, handCol, INK, arm.gesture, {
          hand: slot,
          mirror: mirrorTorso,
          pointDir: forearmDir,
          hideThumb: arm.gesture === 'grip'
        }, hScale);
        const weldR = Math.max(4.6, foArmR * 0.58);
        oval(ap.ha.x, ap.ha.y, weldR, weldR, handCol, null, 0);
        oval(ap.ha.x + faU[0] * 3.0, ap.ha.y + faU[1] * 3.0, weldR * 0.92, weldR * 0.92, handCol, null, 0);
      }
    } else if (frag.id === 'propGlass' && proj.glass) {
      if(solved.glassSolidWorld&&pose.anatomy&&!debug.depth&&!debug.bones&&!debug.landmarks&&!debug.occlusion){const hand=pose.propGlass.hand==="left"?hands.left:hands.right,col=isFarFrag?skinFar:skin;if(artUpper&&!upperDrawn)pendingGlass={hand,col};else drawGlassShared(hand,col);continue;}
      c.save();
      c.translate(proj.glass.x, proj.glass.y - 10);
      c.rotate(pose.propGlass?.tilt || 0);
      paint('M-13 -24 H13 L10.5 20 H-10.5Z', dbgFill || 'rgba(218,244,255,0.86)', INK, 3.4);
      if (!debug.depth) {
        paint('M-11.5 -11 H11.5 L9 18 H-9Z', '#e89b38', null, 0);
        paint('M-11 -11 Q0 -7.5 11 -11', null, '#ffd98a', 2.6);
        line([-7, -18], [-6, 13], 2.4, 'rgba(255,255,255,0.82)');
      }
      c.restore();
    } else if (frag.id === 'propPhone' && proj.phone) {
      if(solved.phoneSolidWorld&&pose.anatomy&&!debug.depth&&!debug.bones&&!debug.landmarks&&!debug.occlusion){const left=pose.propPhone?.hand==='left',hand=left?hands.left:hands.right,col=isFarFrag?skinFar:skin;if(artUpper&&!upperDrawn)pendingPhone={hand,col};else drawPhoneShared(hand,col);continue;}
      c.save();
      c.translate(proj.phone.x, proj.phone.y);
      c.rotate(pose.propPhone?.tilt || 0);
      paint('M-11 -21 Q-11 -24 -8 -24 H8 Q11 -24 11 -21 V21 Q11 24 8 24 H-8 Q-11 24 -11 21 Z', dbgFill || '#242b3c', INK, 3.0);
      if (!debug.depth) {
        paint('M-8.5 -18.5 H8.5 V16 H-8.5 Z', '#9bd9e9', null, 0);
        line([-5, -13], [3, -13], 1.8, 'rgba(255,255,255,0.75)');
        oval(0, 19.5, 1.8, 1.8, '#dce8f2', null, 0);
      }
      c.restore();
    } else if(frag.id==='watch'&&!debug.depth){
      // Wrap band around forearm, dorsal face visible only from the appropriate direction.
      const center=frag.center,axis=frag.axis,normal=frag.d,u=axis.clone().cross(normal).normalize(),rad=frag.thin||Math.max(3.9,skel.forearmW*.31),wide=frag.wide||rad,N=14,faces=[];
      const project=v=>solved.camera.project(v),ring=(t,h)=>center.clone().addScaledVector(axis,h).addScaledVector(normal,Math.cos(t)*rad).addScaledVector(u,Math.sin(t)*wide);
      for(let j=0;j<N;j++){const a=j*2*Math.PI/N,b=(j+1)*2*Math.PI/N,pts=[ring(a,-2.1),ring(b,-2.1),ring(b,2.1),ring(a,2.1)];faces.push({pts,z:pts.reduce((a,v)=>a+v.z,0)/4,col:'#302939'});}
      for(const q of faces.sort((a,b)=>a.z-b.z)){const p=q.pts.map(project);paint('M'+p.map(v=>v.x+' '+v.y).join(' L')+' Z',q.col,null,0);}
      if(normal.z>.08){const p=center.clone().addScaledVector(normal,rad+1.2),verts=[p.clone().addScaledVector(axis,-3.7).addScaledVector(u,-3.7),p.clone().addScaledVector(axis,3.7).addScaledVector(u,-3.7),p.clone().addScaledVector(axis,3.7).addScaledVector(u,3.7),p.clone().addScaledVector(axis,-3.7).addScaledVector(u,3.7)].map(project);paint('M'+verts.map(v=>v.x+' '+v.y).join(' L')+' Z','#edce80',INK,1.1);}
    } else if (frag.id === 'tail') {
      const tailKind = spec.anatomy?.tail || 'devil';
      const backDir = new V(0, 0, -1).applyQuaternion(bones3D.pelvisQuat);
      const sideDir = new V(1, 0, 0).applyQuaternion(bones3D.pelvisQuat);
      const baseW = bones3D.pelvis.clone().addScaledVector(backDir, 10);
      const midW = baseW.clone().addScaledVector(backDir, 30).addScaledVector(sideDir, 24).add(new V(0, 8, 0));
      const tipW = baseW.clone().addScaledVector(backDir, 54).addScaledVector(sideDir, 44).add(new V(0, 26, 0));
      const p0 = solved.camera.project(baseW), p1 = solved.camera.project(midW), p2 = solved.camera.project(tipW);
      const tCol = dbgFill || (tailKind === 'devil' ? '#c92a2a' : mix(skin, INK, 0.25));
      c.save();
      c.beginPath(); c.moveTo(p0.x, p0.y); c.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
      c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 10.5; c.stroke();
      c.strokeStyle = tCol; c.lineWidth = 5.5; c.stroke();
      if (tailKind === 'devil') {
        const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        c.translate(p2.x, p2.y); c.rotate(ang);
        paint('M-4 -8 L14 0 L-4 8 L0 0 Z', tCol, INK, 2.2);
      }
      c.restore();
    } else if (frag.id === 'cape') {
      const pCol = proj.collar, pPel = proj.pelvis;
      const sinY = Math.sin(solved.bodyYaw), cosY = Math.cos(solved.bodyYaw);
      const capeCol = dbgFill || (outfit === 'superhero' ? '#c92a2a' : outfit === 'gothic' ? '#3d1522' : mix(color, INK, 0.35));
      const topW = lerp(18, skel.shoulderHalf * 1.05, Math.abs(cosY));
      const botW = lerp(34, skel.shoulderHalf * 1.48, Math.abs(cosY));
      const capeLen = skel.torsoLen + skel.legSpan * 0.62;
      const drift = -sinY * 26;
      c.save();
      paint(`M${pCol.x - topW} ${pCol.y + 4} Q${pCol.x} ${pCol.y - 2} ${pCol.x + topW} ${pCol.y + 4} Q${pPel.x + botW * 0.9 + drift} ${pPel.y + 30} ${pCol.x + botW + drift} ${pCol.y + capeLen} Q${pCol.x + drift} ${pCol.y + capeLen + 14} ${pCol.x - botW + drift} ${pCol.y + capeLen} Q${pPel.x - botW * 0.9 + drift} ${pPel.y + 30} ${pCol.x - topW} ${pCol.y + 4} Z`, capeCol, INK, 3.6);
      c.restore();
    } else if (frag.id === 'backpack') {
      const backDir = new V(0, 0, -1).applyQuaternion(bones3D.chestQuat);
      const centerW = bones3D.spineMid.clone().lerp(bones3D.collar, 0.45).addScaledVector(backDir, 18);
      const bp = solved.camera.project(centerW);
      const backVis = Math.abs(Math.cos(chestYaw));
      const bw = lerp(16, Math.max(24, skel.chestHalf * 0.88), backVis), bh = Math.max(36, skel.torsoLen * 0.56);
      c.save(); c.translate(bp.x, bp.y);
      // Top carry handle
      paint(`M-10 ${-bh * 0.58} Q0 ${-bh * 0.86} 10 ${-bh * 0.58}`, null, '#22354f', 4.0);
      paint(`M${-bw} ${-bh * 0.55} Q0 ${-bh * 0.72} ${bw} ${-bh * 0.55} L${bw * 1.06} ${bh * 0.52} Q0 ${bh * 0.64} ${-bw * 1.06} ${bh * 0.52} Z`, dbgFill || '#3b5b8a', INK, 3.2);
      if (!debug.depth && Math.cos(chestYaw) < 0.25) {
        paint(`M${-bw * 0.72} ${bh * 0.04} H${bw * 0.72} V${bh * 0.42} H${-bw * 0.72} Z`, '#2b4469', INK, 2.0);
        line([-bw * 0.62, bh * 0.08], [bw * 0.62, bh * 0.08], 2.0, '#d8e2ec');
        paint(`M${-bw * 0.84} ${-bh * 0.24} Q0 ${-bh * 0.08} ${bw * 0.84} ${-bh * 0.24}`, null, INK, 2.2);
      }
      c.restore();
    } else if (frag.id === 'propPlate' && proj.plate) {
      const r = pose.propPlate?.radius || 26;
      c.save();
      c.translate(proj.plate.x, proj.plate.y - 4);
      oval(0, 0, r, 7, dbgFill || '#f7f5ef', INK, 2.8);
      if (!debug.depth) oval(0, -0.5, r * 0.65, 3.5, null, '#cfd6df', 1.6);
      c.restore();
    } else if (frag.id === 'motoBody') {
      const pPel = proj.pelvis, pMid = { x: (proj.legL.knee.x + proj.legR.knee.x) * 0.5, y: (proj.legL.knee.y + proj.legR.knee.y) * 0.5 };
      const sinY = Math.sin(solved.bodyYaw), wTank = lerp(24, 46, Math.abs(sinY));
      c.save();
      paint(`M${pPel.x - wTank * 0.9} ${pPel.y + 8} Q${pMid.x} ${pMid.y - 26} ${pMid.x + sinY * 36} ${pMid.y - 6} L${pMid.x + sinY * 26} ${pPel.y + 44} H${pPel.x - wTank * 0.7} Z`, dbgFill || '#c93a32', INK, 3.6);
      paint(`M${pPel.x - wTank * 0.85} ${pPel.y + 4} Q${pPel.x} ${pPel.y - 6} ${pPel.x + wTank * 0.55} ${pPel.y + 6} L${pPel.x + wTank * 0.3} ${pPel.y + 20} H${pPel.x - wTank * 0.75} Z`, '#232833', INK, 2.8);
      c.restore();
    } else if (frag.id === 'vehicleMount') {
      const lH = proj.armL.ha, rH = proj.armR.ha;
      const mx = (lH.x + rH.x) * 0.5, my = (lH.y + rH.y) * 0.5;
      c.save();
      if (pose.vehicleMount?.type === 'car') {
        const rad = Math.max(22, Math.hypot(rH.x - lH.x, rH.y - lH.y) * 0.52);
        const rx = rad * Math.max(0.45, Math.abs(Math.cos(solved.bodyYaw)));
        oval(mx, my, rx, rad * 0.88, null, '#222834', 6.5);
        oval(mx, my, rx, rad * 0.88, null, '#485466', 2.4);
        line([lH.x, lH.y], [mx, my], 4.2, '#2a3140');
        line([rH.x, rH.y], [mx, my], 4.2, '#2a3140');
        oval(mx, my, 8, 8, '#363f52', INK, 2.2);
      } else {
        // Motorcycle handlebar spanning exact left/right grip hands + fork stem
        line([lH.x, lH.y], [rH.x, rH.y], 7.5, '#2b3240');
        line([lH.x, lH.y], [rH.x, rH.y], 3.2, '#9aa8b8');
        line([mx, my], [mx + Math.sin(solved.bodyYaw) * 12, my + 48], 6.5, '#3b4454');
      }
      c.restore();
    } else if (frag.id === 'propGeneric' && proj.generic && pose.propGeneric) {
      if(solved.guitarBinding){const b=solved.guitarBinding,A=solved.camera.project(b.origin),X=solved.camera.project(b.P(1,0)),Y=solved.camera.project(b.P(0,-1));c.save();c.transform(X.x-A.x,X.y-A.y,Y.x-A.x,Y.y-A.y,A.x,A.y);drawArchetypeProp(c,"guitar",0,0,{planeAligned:true});c.restore();continue;}
      if(solved.genericSolidWorld?.civilianId&&pose.anatomy&&!debug.depth&&!debug.bones&&!debug.landmarks&&!debug.occlusion){const hand=pose.propGeneric.hand==="left"?hands.left:hands.right,col=isFarFrag?skinFar:skin;if(artUpper&&!upperDrawn)pendingGeneric={hand,col};else drawGenericShared(hand,col);continue;}
      const isFirearm = pose.propGeneric.id === 'gun' || pose.propGeneric.id === 'rifle';
      drawArchetypeProp(c, pose.propGeneric.id, proj.generic.x, proj.generic.y, {
        dbgFill,
        tilt: pose.propGeneric.tilt || 0,
        scale: solved.camera.scale || 1,
        dir: isFirearm ? (Math.sin(solved.bodyYaw) >= -0.15 ? 1 : -1) : (pose.propGeneric.hand === 'left' ? -1 : 1)
      });
    } else if (frag.id === 'propGeneric2' && proj.generic2 && pose.propGeneric2) {
      if(solved.generic2SolidWorld?.civilianId&&pose.anatomy&&!debug.depth&&!debug.bones&&!debug.landmarks&&!debug.occlusion){const hand=pose.propGeneric2.hand==="left"?hands.left:hands.right,col=isFarFrag?skinFar:skin;if(artUpper&&!upperDrawn)pendingGeneric2={hand,col};else drawGenericShared(hand,col);continue;}
      const isFirearm = pose.propGeneric2.id === 'gun' || pose.propGeneric2.id === 'rifle';
      drawArchetypeProp(c, pose.propGeneric2.id, proj.generic2.x, proj.generic2.y, {
        dbgFill,
        tilt: pose.propGeneric2.tilt || 0,
        scale: solved.camera.scale || 1,
        dir: isFirearm ? (Math.sin(solved.bodyYaw) >= -0.15 ? 1 : -1) : (pose.propGeneric2.hand === 'left' ? -1 : 1)
      });
    }
  }
  if(pendingPhone){drawPhoneShared(pendingPhone.hand,pendingPhone.col);pendingPhone=null;} if(pendingGlass){drawGlassShared(pendingGlass.hand,pendingGlass.col);pendingGlass=null;} if(pendingGeneric){drawGenericShared(pendingGeneric.hand,pendingGeneric.col);pendingGeneric=null;} if(pendingGeneric2){drawGenericShared(pendingGeneric2.hand,pendingGeneric2.col);pendingGeneric2=null;}
  if(cartoon9)solved.telemetry.wristWeld={left:hands.left?.wristJoinInUpper?.fused?hands.left.wristJoinInUpper.exposed+hands.left.wristJoinInUpper.heel:hands.left?.telemetry?.weldWristLength||0,right:hands.right?.wristJoinInUpper?.fused?hands.right.wristJoinInUpper.exposed+hands.right.wristJoinInUpper.heel:hands.right?.telemetry?.weldWristLength||0};
  // Wristwatch accessory anchored cleanly to anatomical left wrist (proj.armR)
  if (!debug.depth && spec.accessory === 'watch'&&!pose.anatomy) {
    const wPos = proj.armR.ha, ePos = proj.armR.el;
    const ang = Math.atan2(wPos.y - ePos.y, wPos.x - ePos.x);
    c.save(); c.translate(wPos.x, wPos.y); c.rotate(ang);
    paint('M-4 -7 H4 V7 H-4 Z', '#2b2833', INK, 1.6);
    oval(0, 0, 4.5, 4.5, '#f2d272', INK, 1.5);
    c.restore();
  }

  // Optional 3D skeleton debug overlay (STRICTLY OFF in artistic mode!)
  if (debug.bones) {
    c.save();
    const seg = (a, b, col = '#26fff0') => line([a.x, a.y], [b.x, b.y], 3, col);
    seg(proj.pelvis, proj.spineMid); seg(proj.spineMid, proj.collar); seg(proj.collar, proj.headBase); seg(proj.headBase, proj.headCenter);
    seg(proj.collar, proj.armL.sh); seg(proj.armL.sh, proj.armL.el); seg(proj.armL.el, proj.armL.ha);
    seg(proj.collar, proj.armR.sh); seg(proj.armR.sh, proj.armR.el); seg(proj.armR.el, proj.armR.ha);
    seg(proj.pelvis, proj.legL.hip); seg(proj.legL.hip, proj.legL.knee); seg(proj.legL.knee, proj.legL.ankle);
    seg(proj.pelvis, proj.legR.hip); seg(proj.legR.hip, proj.legR.knee); seg(proj.legR.knee, proj.legR.ankle);
    for (const pt of [proj.pelvis, proj.collar, proj.armL.el, proj.armL.ha, proj.armR.el, proj.armR.ha, proj.legL.knee, proj.legL.ankle, proj.legR.knee, proj.legR.ankle]) {
      oval(pt.x, pt.y, 4.5, 4.5, '#ffeb3b', INK, 1.5);
    }
    if (proj.glass) oval(proj.glass.x, proj.glass.y, 6, 6, '#ff4081', INK, 1.5);
    c.restore();
  }

  c.restore();
}
