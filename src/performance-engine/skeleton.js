// M2 Cartoon Performance Engine — Hierarchical Deformable Skeleton & Analytical Soft-IK
// Inspired by open-bone (skeleton.ts, ik.ts): full FK bone chain from pelvis through lumbar,
// thorax/chest, clavicles, neck, head, arms and legs, plus Soft-IK preventing joint pop.

import { clamp, lerp } from './curves.js';
import { solveFootLockAndWeight } from './foot-lock.js';

function segBasis(a, b, fallback = [0, 1]) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) {
    return { u: fallback, n: [-fallback[1], fallback[0]], len: 0 };
  }
  const u = [dx / len, dy / len];
  return { u, n: [-u[1], u[0]], len };
}

/**
 * Analytical 2-Bone Soft-IK Solver.
 * Prevents "knee/elbow pop" when approaching full extension by easing target distance
 * smoothly inside `[softRatio * maxLen, maxLen]`.
 *
 * @param {[number, number]} root
 * @param {[number, number]} target
 * @param {number} len1 - Upper segment length
 * @param {number} len2 - Lower segment length
 * @param {number} bendSign - +1 or -1 controlling elbow/knee pole side
 * @param {object} opts - { softRatio, mix, fkJoint, fkEnd }
 */
export function solveTwoBoneIK(root, target, len1, len2, bendSign = 1, opts = {}) {
  const { softRatio = 0.94, mix = 1.0, fkJoint = null, fkEnd = null } = opts;
  const maxLen = Math.max(2, len1 + len2);
  const minLen = Math.max(4, Math.abs(len1 - len2) + 2);

  let dx = target[0] - root[0];
  let dy = target[1] - root[1];
  let rawDist = Math.hypot(dx, dy);

  if (rawDist < 1e-4) {
    dx = 0;
    dy = minLen;
    rawDist = minLen;
  }

  const ux = dx / rawDist;
  const uy = dy / rawDist;

  // Soft-IK distance curve: linear up to softStart, asymptotic easing toward maxLen
  const softStart = maxLen * clamp(softRatio, 0.78, 0.995);
  const softRange = Math.max(1e-3, maxLen - softStart);
  let dist = rawDist;
  if (rawDist > softStart) {
    const excess = rawDist - softStart;
    dist = softStart + softRange * (1 - Math.exp(-excess / softRange));
  }
  dist = clamp(dist, minLen, maxLen * 0.999);

  // Law of cosines for upper bone angle relative to root->target ray.
  // Supports continuous 2.5D bendSign in [-1, 1] (0 = joint projects straight toward camera, zero pop on turns!).
  const cosA = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const pole = clamp(bendSign, -1, 1);

  // Perpendicular to ray
  const px = -uy * pole;
  const py = ux * pole;

  const ikJoint = [
    root[0] + (ux * cosA + px * sinA) * len1,
    root[1] + (uy * cosA + py * sinA) * len1
  ];
  const ikEnd = [
    root[0] + ux * dist,
    root[1] + uy * dist
  ];

  if (mix < 0.999 && fkJoint && fkEnd) {
    const m = clamp(mix, 0, 1);
    return {
      root,
      joint: [lerp(fkJoint[0], ikJoint[0], m), lerp(fkJoint[1], ikJoint[1], m)],
      end: [lerp(fkEnd[0], ikEnd[0], m), lerp(fkEnd[1], ikEnd[1], m)],
      reached: rawDist <= maxLen * 1.02,
      extensionRatio: clamp(rawDist / maxLen, 0, 1.25)
    };
  }

  return {
    root,
    joint: ikJoint,
    end: ikEnd,
    reached: rawDist <= maxLen * 1.02,
    extensionRatio: clamp(rawDist / maxLen, 0, 1.25)
  };
}

/**
 * Evaluate the complete hierarchical 2.5D deformable character rig at a given moment.
 *
 * Hierarchy:
 *   root (floor) -> pelvis -> spineLower (lumbar) -> spineUpper (thorax) -> neck -> head
 *   spineUpper -> clavicleL/R -> upperArmL/R -> forearmL/R -> handL/R
 *   pelvis -> hipL/R -> thighL/R -> shinL/R -> ankleL/R -> footL/R
 */
export function evaluateRig(skel, params = {}, cfg = null) {
  const {
    yaw = 0, // Continuous signed yaw in radians: 0=front, +PI/2=facing right, -PI/2=facing left
    pelvisYaw = yaw,
    chestYaw = yaw,
    headYaw = yaw,
    pelvisX = 0,
    pelvisY = 0,
    pelvisTilt = 0,
    weightBias = 0,
    lumbarBend = 0,
    chestBend = 0,
    neckBend = 0,
    headTilt = 0,
    headNod = 0,
    squashY = 1,
    breathExpand = 0,
    shoulderLiftL = 0,
    shoulderLiftR = 0,
    footDirectives = {},
    armDirectives = {}
  } = params;

  const softIkRatio = cfg?.rig?.softIkRatio ?? 0.94;
  const clavFollow = cfg?.rig?.clavicleFollow ?? 0.44;
  const volPreserve = cfg?.rig?.volumePreserve ?? 0.85;

  // Volume-preserving squash & stretch: sx * sy ≈ 1
  const sy = clamp(squashY, 0.84, 1.18);
  const sx = lerp(1, 1 / Math.sqrt(sy), volPreserve) * (1 + breathExpand);

  // 1. Foot lock & CoM-aware pelvis placement
  const footState = solveFootLockAndWeight(
    skel,
    pelvisYaw,
    { x: pelvisX, y: pelvisY, weightBias },
    footDirectives,
    cfg
  );

  const pelvisPos = footState.pelvisPos;
  const torsoLen = skel.torsoLen * sy;
  const lumbarLen = torsoLen * 0.46;
  const chestLen = torsoLen * 0.54;

  // 2. Forward kinematics up the articulated spine chain (pelvis -> lumbar -> chest -> collar -> neck -> head)
  // Upward direction is angle 0 => (0, -1), positive bend leans to +X (right)
  const lumbarAngle = pelvisTilt + lumbarBend;
  const spineMidPos = [
    pelvisPos[0] + Math.sin(lumbarAngle) * lumbarLen,
    pelvisPos[1] - Math.cos(lumbarAngle) * lumbarLen
  ];

  const chestAngle = lumbarAngle + chestBend;
  const collarPos = [
    spineMidPos[0] + Math.sin(chestAngle) * chestLen,
    spineMidPos[1] - Math.cos(chestAngle) * chestLen
  ];

  // Neck bone rises from collar with independent lag/pitch
  const neckAngle = chestAngle + neckBend;
  const neckLen = skel.neckLength * sy;
  const headBasePos = [
    collarPos[0] + Math.sin(neckAngle) * neckLen,
    collarPos[1] - Math.cos(neckAngle) * neckLen
  ];

  // Head center sits cleanly above neck base preserving V3 headY offset (-57 - neckLength from collar)
  const headAngle = neckAngle * 0.55 + headTilt;
  const headOffsetUp = 57 * skel.headScale * 0.96;
  const headCenter = [
    headBasePos[0] + Math.sin(headAngle) * headOffsetUp + Math.sin(headYaw) * 4,
    headBasePos[1] - Math.cos(headAngle) * headOffsetUp + headNod * 10
  ];

  // Spine orthonormal frame helpers
  const lumbarBasis = segBasis(pelvisPos, spineMidPos, [0, -1]);
  const chestBasis = segBasis(spineMidPos, collarPos, [0, -1]);
  const neckBasis = segBasis(collarPos, headBasePos, [0, -1]);

  // 3. Continuous 2.5D Hip & Shoulder (Clavicle) Projection
  const pelCos = Math.cos(pelvisYaw);
  const pelSin = Math.sin(pelvisYaw);
  const chestCos = Math.cos(chestYaw);
  const chestSin = Math.sin(chestYaw);

  // Hips project smoothly across yaw (side = -1 is character-right in front view / rig-left slot; +1 is rig-right slot)
  // Consistent convention:
  //   yaw = 0 (facing camera): side = -1 is screen-LEFT, side = +1 is screen-RIGHT.
  //   yaw = +PI/2 (facing RIGHT, +X): side = -1 is NEAR side (front of viewer), side = +1 is FAR side (behind torso).
  //   yaw = -PI/2 (facing LEFT, -X): side = +1 is NEAR side (front of viewer), side = -1 is FAR side (behind torso).
  const hipHalfX = skel.hipSpread * Math.abs(pelCos) + 4 * Math.abs(pelSin);
  const hipDepthOffset = 5 * pelSin;
  const hipLPos = [pelvisPos[0] - hipHalfX - hipDepthOffset * 0.25, pelvisPos[1] + 2];
  const hipRPos = [pelvisPos[0] + hipHalfX + hipDepthOffset * 0.25, pelvisPos[1] + 2];

  // Rest shoulder anchor sits ~20px down from collar along chest spine
  const shoulderAnchorCenter = [
    lerp(collarPos[0], spineMidPos[0], 0.28),
    lerp(collarPos[1], spineMidPos[1], 0.28)
  ];
  const shRadius = skel.shoulderHalf * 0.94 * sx;
  const shDepthZ = 14; // 3D front/back shoulder depth for natural profile separation

  function computeClavicleAndArm(side, dir = {}) {
    const isLeft = side < 0;
    // Depth along viewer Z: negative = nearer viewer, positive = farther behind torso
    // When yaw > 0 (facing right): side = -1 is NEAR, side = +1 is FAR
    // When yaw < 0 (facing left): side = +1 is NEAR, side = -1 is FAR
    const zDepth = side * chestSin;
    const isFar = zDepth > 0.14;

    const restXOff = side * shRadius * chestCos - side * shDepthZ * 0.18 * Math.abs(chestSin);
    const lift = isLeft ? shoulderLiftL : shoulderLiftR;
    // Perpendicular to chest spine (rightward vector)
    const rightVec = [-chestBasis.u[1], chestBasis.u[0]]; // Since chestBasis.u points UP (0,-1), rightVec is (1,0)
    let shoulderPos = [
      shoulderAnchorCenter[0] + rightVec[0] * restXOff + chestBasis.u[0] * (-lift),
      shoulderAnchorCenter[1] + rightVec[1] * restXOff + chestBasis.u[1] * (-lift)
    ];

    // Natural resting FK hand/elbow if no IK target is active
    const bellyClear = Math.max(0, (skel.bellyHalf - skel.shoulderHalf) * 0.65) * Math.abs(chestCos);
    const outSign = Math.abs(chestCos) > 0.25 ? side : Math.sign(chestSin || side);
    const fkElbow = dir.fkElbow || [
      shoulderPos[0] + outSign * (lerp(18, 6, Math.abs(chestSin)) + bellyClear * 0.55),
      shoulderPos[1] + skel.upperArmLen * 0.90
    ];
    const fkHand = dir.fkHand || [
      fkElbow[0] + outSign * lerp(6, 12, Math.abs(chestSin)),
      fkElbow[1] + skel.lowerArmLen * 0.88
    ];

    const ikMix = clamp(dir.ikMix ?? (dir.target ? 1 : 0), 0, 1);
    const target = dir.target || fkHand;

    // Clavicle protraction/elevation when hand IK reaches toward a target!
    if (ikMix > 0.01 && clavFollow > 0 && dir.target) {
      const toT = [target[0] - shoulderPos[0], target[1] - shoulderPos[1]];
      const distT = Math.hypot(toT[0], toT[1]);
      const armReach = skel.upperArmLen + skel.lowerArmLen;
      const pull = clamp((distT - armReach * 0.58) / (armReach * 0.52), 0, 1) * ikMix * clavFollow;
      if (pull > 0.001 && distT > 1e-3) {
        const shiftMax = 13 * skel.armReach;
        shoulderPos = [
          shoulderPos[0] + (toT[0] / distT) * shiftMax * pull,
          shoulderPos[1] + (toT[1] / distT) * shiftMax * pull * 0.72
        ];
      }
    }

    // Continuous elbow pole direction:
    // Bend elbow naturally backward/downward relative to facing direction so arms never invert!
    let elbowBendSign = dir.bendSign;
    if (!Number.isFinite(elbowBendSign)) {
      if (Math.abs(chestSin) > 0.2) {
        // When facing right (+1), elbow bends downward/back (positive cross for forward reach)
        elbowBendSign = chestSin > 0 ? 1 : -1;
      } else {
        elbowBendSign = -side;
      }
    }

    const solved = typeof dir.solver === 'function'
      ? dir.solver({
          skel,
          shoulder: shoulderPos,
          target,
          fkJoint: fkElbow,
          fkEnd: fkHand,
          len1: skel.upperArmLen,
          len2: skel.lowerArmLen,
          side,
          chestYaw,
          pelvisPos,
          collarPos,
          chestBasis,
          mix: ikMix,
          softRatio: softIkRatio,
          dir
        })
      : solveTwoBoneIK(
          shoulderPos,
          target,
          skel.upperArmLen,
          skel.lowerArmLen,
          elbowBendSign,
          { softRatio: softIkRatio, mix: ikMix, fkJoint: fkElbow, fkEnd: fkHand }
        );

    return {
      side,
      isFar: dir.forceFront ? false : isFar,
      forceFront: !!dir.forceFront,
      zDepth: dir.forceFront ? -2 : zDepth,
      shoulder: shoulderPos,
      elbow: solved.joint,
      hand: solved.end,
      reached: solved.reached,
      extensionRatio: solved.extensionRatio,
      metrics: solved.metrics || null,
      gesture: dir.gesture || 'relaxed',
      wristAngle: dir.wristAngle ?? null,
      prop: dir.prop || null,
      propOpts: dir.propOpts || {}
    };
  }

  const armL = computeClavicleAndArm(-1, armDirectives.left);
  const armR = computeClavicleAndArm(1, armDirectives.right);

  // 4. Solve Legs with 2-Bone Soft-IK to Locked Floor Ankles
  // Calibrate rest segment lengths to legSpan so standing upright is naturally straight (~2px knee softness),
  // and foreshorten thigh smoothly in front-facing seated poses (real 2.5D perspective toward camera!).
  const sitDropAmt = clamp((pelvisPos[1] - skel.hipY) / Math.max(40, skel.legSpan * 0.45), 0, 1);
  const frontFactor = clamp(1 - Math.abs(pelSin) * 1.8, 0, 1);
  const seatedForeshorten = 1 - sitDropAmt * frontFactor * 0.28;
  const ikUpperLeg = skel.legSpan * 0.501 * seatedForeshorten;
  const ikLowerLeg = skel.legSpan * 0.500;

  function computeLeg(side, hipPos, foot) {
    const zDepth = side * pelSin;
    const isFar = zDepth > 0.14;

    // Continuous 2.5D knee projection (ZERO discrete sign flip across yaw = 0 or 26°!):
    // - Facing left  (pelSin = -1) -> knee bends toward -X (pole = +1)
    // - Facing front (pelSin =  0) -> knee projects forward toward camera (pole ~ 0, gentle outward flare when seated)
    // - Facing right (pelSin = +1) -> knee bends toward +X (pole = -1)
    let kneeBendSign = clamp(-pelSin * 1.25 - side * sitDropAmt * frontFactor * 0.78, -1, 1);

    const legDir = side < 0 ? footDirectives.left : footDirectives.right;
    if (Number.isFinite(legDir?.kneeBendSign)) {
      kneeBendSign = legDir.kneeBendSign;
    }

    const solved = solveTwoBoneIK(
      hipPos,
      foot.ankle,
      ikUpperLeg,
      ikLowerLeg,
      kneeBendSign,
      { softRatio: 0.990, mix: 1 }
    );

    return {
      side,
      isFar,
      zDepth,
      hip: hipPos,
      knee: solved.joint,
      ankle: solved.end,
      foot,
      extensionRatio: solved.extensionRatio
    };
  }

  const legL = computeLeg(-1, hipLPos, footState.left);
  const legR = computeLeg(1, hipRPos, footState.right);

  return {
    skel,
    yaw,
    pelvisYaw,
    chestYaw,
    headYaw,
    squashX: sx,
    squashY: sy,
    breathExpand,
    groundY: footState.groundY,
    supportCenterX: footState.supportCenterX,
    bones: {
      pelvis: { pos: pelvisPos, rot: pelvisTilt, basis: lumbarBasis },
      spineMid: { pos: spineMidPos, rot: lumbarAngle, basis: lumbarBasis },
      collar: { pos: collarPos, rot: chestAngle, basis: chestBasis },
      headBase: { pos: headBasePos, rot: neckAngle, basis: neckBasis },
      head: { pos: headCenter, rot: headAngle, yaw: headYaw, nod: headNod },
      shoulderCenter: shoulderAnchorCenter
    },
    legs: { left: legL, right: legR },
    arms: { left: armL, right: armR }
  };
}
