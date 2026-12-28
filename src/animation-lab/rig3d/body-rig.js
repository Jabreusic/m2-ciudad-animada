// M2 Animation Laboratory — Phase B: Invisible Hierarchical 3D XYZ Body & Object Rig
// Solves spine, arms, legs, grounded feet, and 3D object contact in full 3D (X, Y, Z)
// using reach() from spatial.js and anchor()/clearance() from contact.js, then projects
// to 2D and composites every anatomical fragment by its true camera-space 3D depth Z
// (no single boolean isFar for an entire arm!).

import { Vector3 as V, Quaternion, Euler } from '../../../vendor/three.module.js';
import { computeSkeleton } from '../../character-v3.js';
import { drawArticulatedHand, handSlotForSide } from '../../character-body.js';
import { reach } from '../spatial.js';
import { anchor, clearance } from '../contact.js';
import { createCamera2D } from './camera.js';
import { buildHeadProxy3D, evaluateHeadProxy3D, renderHeadFromProxy3D } from './head-proxy.js';
import { renderCalibratedV3Head } from './head-v3-morphed.js';
import { gripFrame, createHandRig3D, solveHandRig3D, renderHandRig3D, buildPropSolid3D } from './hand-rig.js';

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
export function solveBodyRig3D(actorRig, pose = {}, camOpts = {}) {
  const { spec, skel, headProxy } = actorRig;
  const camera = createCamera2D(camOpts);

  const {
    bodyYaw = 0,
    pelvisOffset = [0, 0, 0], // local [x, y, z]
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
    leftHandOpts = null,      // optional semantic hand-rig overrides (poseTo, blend, wristDofs, fingerOverrides, propSolid, palmHintLocal)
    rightHandOpts = null
  } = pose;

  const hipHeight = skel.footY - skel.hipY; // ~170..195 rig px above floor
  const lumbarLen = skel.torsoLen * 0.46;
  const chestLen = skel.torsoLen * 0.54;
  const neckLen = skel.neckLength;
  const headOffUp = 57 * skel.headScale * 0.96;

  // Actor root orientation (full 3D quaternion around Y)
  const rootQuat = new Quaternion().setFromEuler(new Euler(0, bodyYaw, 0, 'YXZ'));
  const toWorld = (localVec) => localVec.clone().applyQuaternion(rootQuat);

  // 1. Hierarchical 3D Spine (pelvis -> lumbar -> thorax/collar -> neck -> headCenter)
  const pelvis = toWorld(new V(pelvisOffset[0], hipHeight + pelvisOffset[1], pelvisOffset[2]));
  const lumbarQuat = rootQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(chestLeanZ * 0.45, chestTwist * 0.35, -(lumbarBend + chestLeanX * 0.45), 'YXZ')));
  const spineMid = pelvis.clone().add(new V(0, lumbarLen, 0).applyQuaternion(lumbarQuat));

  const chestQuat = rootQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(chestLeanZ, chestTwist, -(lumbarBend + chestLeanX), 'YXZ')));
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

  // 2. 3D Arms via spatial.js reach() solved in chest-local 3D space (full XYZ!)
  const shoulderYLocal = chestLen * 0.72;
  const shoulderX = skel.shoulderHalf * 0.94;
  const upperArmLen = skel.upperArmLen;
  const lowerArmLen = skel.lowerArmLen;

  // Optional 3D glass prop anchor (exact contact target in actor space!)
  let glassAnchorWorld = null;
  if (propGlass) {
    const a = anchor({ id: 'glass', kind: 'grip', position: propGlass.localPos });
    glassAnchorWorld = toWorld(a.position);
  }

  const glassSolidWorld = glassAnchorWorld
    ? buildPropSolid3D('glass', glassAnchorWorld, rootQuat.clone().multiply(new Quaternion().setFromEuler(new Euler(0, 0, -(propGlass.tilt || 0)))))
    : null;

  function solveArm3D(side, localTargetArr, gesture) {
    // side = -1 is character's anatomical RIGHT (screen-left in front view); +1 is character's LEFT
    const isGlassHand = propGlass && ((side < 0 && propGlass.hand === 'left') || (side > 0 && propGlass.hand === 'right'));
    const shLocal = new V(side * shoulderX, shoulderYLocal, 0);
    const shWorld = spineMid.clone().add(shLocal.clone().applyQuaternion(chestQuat));

    let goalWorld;
    const solid=(side<0?leftHandOpts:rightHandOpts)?.propSolid||(isGlassHand?glassSolidWorld:null);
    if (solid) {
      goalWorld=gripFrame(side<0?actorRig.handRigL:actorRig.handRigR,solid).pin;
    } else if (localTargetArr) {
      goalWorld = toWorld(new V(...localTargetArr));
    } else {
      // Natural relaxed hanging arm in 3D chest-local coordinates
      const restLocal = new V(side * (shoulderX + 12), shoulderYLocal - (upperArmLen + lowerArmLen) * 0.86, 10);
      goalWorld = spineMid.clone().add(restLocal.applyQuaternion(chestQuat));
    }

    // Solve in chest-local 3D coordinates so elbow pole & torso clearance are 100% view-independent!
    const goalLocal = goalWorld.clone().sub(spineMid).applyQuaternion(invChestQuat);
    const armRadius = skel.upperArmW * 0.38;

    // Candidate anatomical 3D elbow poles (downward-outward-backward in chest-local space)
    let best = null;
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
    const elbowWorld = spineMid.clone().add(best.joint.clone().applyQuaternion(chestQuat));
    const handWorld = spineMid.clone().add(best.end.clone().applyQuaternion(chestQuat));
    const upperLen = shWorld.distanceTo(elbowWorld);
    const lowerLen = elbowWorld.distanceTo(handWorld);

    return {
      side,
      shoulder: shWorld,
      elbow: elbowWorld,
      hand: handWorld,
      goal: goalWorld,
      reached: best.reached,
      error3D: handWorld.distanceTo(goalWorld),
      torsoGap3D: best.gap,
      upperLen,
      lowerLen,
      lenError3D: Math.max(Math.abs(upperLen - upperArmLen), Math.abs(lowerLen - lowerArmLen)),
      gesture: isGlassHand ? 'grip' : gesture,
      hasGlass: !!isGlassHand
    };
  }

  const armL = solveArm3D(-1, leftHandTarget, leftGesture);
  const armR = solveArm3D(1, rightHandTarget, rightGesture);

  // 3. 3D Legs via spatial.js reach() with forward-pointing 3D knee pole & grounded feet
  const upperLegLen = skel.legSpan * 0.502;
  const lowerLegLen = skel.legSpan * 0.500;

  function solveLeg3D(side, localFootArr) {
    const hipLocal = new V(side * skel.hipSpread, 0, 0);
    const hipWorld = pelvis.clone().add(hipLocal.clone().applyQuaternion(rootQuat));
    const footLocal = localFootArr
      ? new V(...localFootArr)
      : new V(side * skel.footSpread, 0, 0);
    const ankleWorld = toWorld(footLocal);
    // Knee ALWAYS bends forward (+Z in actor space) with subtle natural outward tracking
    const kneePoleWorld = toWorld(new V(side * 0.14, 0.08, 1.0));
    const chain = reach(hipWorld, ankleWorld, kneePoleWorld, upperLegLen, lowerLegLen, 2.55);
    const toeDir = toWorld(new V(0, 0, 1)).normalize();
    return {
      side,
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

  // 3b. Phase 2 Invisible 3D Hand & Finger Rigs (21 anatomical joints per hand, zero thumb flip!)
  function solveHandForArm(arm, handRig, customOpts) {
    const poseName = customOpts?.pose || (arm.hasGlass ? 'glass' : arm.gesture);
    const localHint = customOpts?.palmHintLocal
      ? new V(...customOpts.palmHintLocal)
      : (poseName === 'open' || poseName === 'wave' || poseName === 'point'
          ? new V(0, 0.15, 1.0)
          : poseName === 'handlebar'
            ? new V(0, -1.0, 0.25)
            : poseName === 'glass' || poseName === 'cylinder' || poseName === 'phone' || poseName === 'guitar'
              ? new V(-arm.side * 0.92, 0.08, 0.35)
              : new V(-arm.side * 0.85, 0.0, 0.35));
    const palmHintWorld = localHint.clone().applyQuaternion(chestQuat).normalize();
    const activeProp = customOpts?.propSolid || (arm.hasGlass ? glassSolidWorld : null);
    return solveHandRig3D(handRig, {
      wristPos: arm.hand,
      elbowPos: arm.elbow,
      palmHint: palmHintWorld,
      pose: poseName,
      poseTo: customOpts?.poseTo || null,
      blend: customOpts?.blend || 0,
      wristDofs: customOpts?.wristDofs || {},
      fingerOverrides: customOpts?.fingerOverrides || null,
      fitGrip:false,frameQuat:customOpts?.frameQuat??(activeProp?gripFrame(handRig,activeProp).q:null),
      propSolid: activeProp
    }, camera);
  }

  const solvedHandL = solveHandForArm(armL, actorRig.handRigL, leftHandOpts);
  const solvedHandR = solveHandForArm(armR, actorRig.handRigR, rightHandOpts);

  // 4. Phase A Invisible 3D Head Proxy anchored directly to the 3D headCenter bone!
  const totalHeadYaw = bodyYaw + chestTwist + headYaw;
  const evalHead = evaluateHeadProxy3D(headProxy, {
    headWorldPos: headCenter,
    yaw: totalHeadYaw,
    pitch: headPitch + chestLeanZ * 0.4,
    roll: headRoll + chestLeanX * 0.3,
    jawOpen,
    viseme,
    expression,
    smile,
    blink,
    squint,
    gazeX,
    gazeY,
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
    glass: glassAnchorWorld ? P(glassAnchorWorld) : null
  };

  // True per-fragment camera-space Z depths (each arm segment sorted INDEPENDENTLY!)
  const torsoZ = (pelvis.z + spineMid.z + collar.z) / 3;
  const fragments = [
    { id: 'thighL', z: (legL.hip.z + legL.knee.z) * 0.5 },
    { id: 'shinL', z: (legL.knee.z + legL.ankle.z) * 0.5 },
    { id: 'footL', z: legL.ankle.z + legL.toeDir.z * 8 },
    { id: 'thighR', z: (legR.hip.z + legR.knee.z) * 0.5 },
    { id: 'shinR', z: (legR.knee.z + legR.ankle.z) * 0.5 },
    { id: 'footR', z: legR.ankle.z + legR.toeDir.z * 8 },
    { id: 'pelvis', z: pelvis.z - 1 },
    { id: 'torso', z: torsoZ },
    { id: 'neck', z: (collar.z + headBase.z) * 0.5 - 2 },
    { id: 'head', z: headCenter.z + 2 },
    { id: 'upperArmL', z: (armL.shoulder.z + armL.elbow.z) * 0.5 },
    { id: 'forearmL', z: (armL.elbow.z + armL.hand.z) * 0.5 + 1.5 },
    { id: 'upperArmR', z: (armR.shoulder.z + armR.elbow.z) * 0.5 },
    { id: 'forearmR', z: (armR.elbow.z + armR.hand.z) * 0.5 + 1.5 }
  ];
  if (glassAnchorWorld) {
    const gz = glassAnchorWorld.z + 2.2;
    fragments.push({ id: 'propGlass', z: gz });
    if (armL.hasGlass) {
      fragments.push({ id: 'handL_back', z: gz - 0.6 }, { id: 'handL_front', z: gz + 0.6 }, { id: 'handR', z: armR.hand.z + 3.0 });
    } else {
      fragments.push({ id: 'handL', z: armL.hand.z + 3.0 }, { id: 'handR_back', z: gz - 0.6 }, { id: 'handR_front', z: gz + 0.6 });
    }
  } else {
    fragments.push({ id: 'handL', z: armL.hand.z + 3.0 }, { id: 'handR', z: armR.hand.z + 3.0 });
  }
  fragments.sort((a, b) => a.z - b.z);

  return {
    actorRig,
    camera,
    pose,
    bodyYaw,
    chestYaw: bodyYaw + chestTwist,
    bones3D: { pelvis, spineMid, collar, headBase, headCenter, chestQuat, rootQuat },
    arms: { left: armL, right: armR },
    hands: { left: solvedHandL, right: solvedHandR },
    legs: { left: legL, right: legR },
    glassAnchorWorld,
    glassSolidWorld,
    evalHead,
    proj,
    fragments,
    telemetry: {
      maxArmLenError3D: Math.max(armL.lenError3D, armR.lenError3D),
      maxLegLenError3D: Math.max(legL.lenError3D, legR.lenError3D),
      maxFingerLenError3D: Math.max(solvedHandL.telemetry.maxBoneLenError, solvedHandR.telemetry.maxBoneLenError),
      maxFingerPropPenetration3D: Math.max(solvedHandL.telemetry.maxPropPenetration, solvedHandR.telemetry.maxPropPenetration),
      glassContactError3D: propGlass ? (armL.hasGlass ? armL.error3D : armR.error3D) : 0,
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
  const headMode = opts.headMode || 'calibrated';
  const handMode = opts.handMode || 'rig3d';
  const { spec, skel } = actorRig;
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
  const shortSleeve = ['tee', 'plainTee', 'polo', 'jersey'].includes(outfit);

  // Check whether each arm's upperArm and forearm are on the SAME side of the torso in Z order
  // so we can draw a seamless unified cartoon arm without an elbow ring, while STILL splitting across torso when needed!
  const fragIdx = (id) => fragments.findIndex((f) => f.id === id);
  const idxTorso = fragIdx('torso');
  const armUnified = {
    L: !debug.depth && ((fragIdx('upperArmL') < idxTorso) === (fragIdx('forearmL') < idxTorso)),
    R: !debug.depth && ((fragIdx('upperArmR') < idxTorso) === (fragIdx('forearmR') < idxTorso))
  };
  const armDrawn = { L: false, R: false };

  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';

  for (const frag of fragments) {
    const isFarFrag = frag.z < torsoZ - 4;
    const dbgFill = debug.depth ? depthColor(frag.z) : null;

    if (frag.id === 'thighL' || frag.id === 'thighR') {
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
      oval(proj.pelvis.x, proj.pelvis.y + 4, pelW, 17, dbgFill || pants, INK, 4.4);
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
      const tp = new Path2D();
      tp.moveTo(topL[0], topL[1]);
      tp.quadraticCurveTo(topMid[0], topMid[1], topR[0], topR[1]);
      tp.lineTo(botR[0], botR[1]);
      tp.quadraticCurveTo(botMid[0], botMid[1], botL[0], botL[1]);
      tp.closePath();
      paint(tp, dbgFill || color, INK, 4.8);
      // Hem band & front polo collar/buttons projected cleanly by 3D chest orientation
      c.save();
      c.clip(tp);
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
      const nw = skel.neckWidth;
      drawTaperedFragment(c, [proj.collar.x, proj.collar.y + 4], [proj.headBase.x, proj.headBase.y - 4], nw * 0.94, nw * 0.86, dbgFill || shade, INK, 4.2);
    } else if (frag.id === 'head') {
      if (debug.depth) {
        paint(evalHead.silhouettePath, dbgFill, INK, 4.6);
      } else if (headMode === 'proxy') {
        renderHeadFromProxy3D(c, evalHead, debug);
      } else {
        renderCalibratedV3Head(c, evalHead, debug);
      }
    } else if (frag.id === 'upperArmL' || frag.id === 'upperArmR' || frag.id === 'forearmL' || frag.id === 'forearmR') {
      const sideKey = frag.id.endsWith('L') ? 'L' : 'R';
      const ap = sideKey === 'L' ? proj.armL : proj.armR;
      const shPt = [ap.sh.x, ap.sh.y], elPt = [ap.el.x, ap.el.y], haPt = [ap.ha.x, ap.ha.y];
      const baseCol = dbgFill || (shortSleeve ? (isFarFrag ? skinFar : skin) : (isFarFrag ? colorFar : color));

      if (armUnified[sideKey]) {
        if (!armDrawn[sideKey]) {
          armDrawn[sideKey] = true;
          drawUnifiedArm(c, shPt, elPt, haPt, upArmR * 1.04, foArmR * 0.94, Math.max(5.6, foArmR * 0.66), baseCol, INK, 4.3);
          if (shortSleeve && !debug.depth) {
            drawShortSleeve(c, shPt, elPt, upArmR * 1.18, upArmR * 1.14, isFarFrag ? colorFar : color, INK, 4.2);
          }
        }
      } else if (frag.id.startsWith('upperArm')) {
        drawTaperedFragment(c, shPt, elPt, upArmR * 1.04, foArmR * 0.96, baseCol, INK, 4.3);
        if (shortSleeve && !debug.depth) {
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
        const layer = isBackPass ? 'behindProp' : isFrontPass ? 'inFrontOfProp' : 'all';
        const propZ = solved.glassAnchorWorld ? solved.glassAnchorWorld.z : shand.palmCenterWorld.z;
        renderHandRig3D(c, shand, { rig: !!debug.bones, contacts: !!debug.landmarks, occlusion: !!debug.occlusion }, {
          skin: handCol, isFar: isFarFrag, layer, propDepthZ: propZ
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
    }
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
