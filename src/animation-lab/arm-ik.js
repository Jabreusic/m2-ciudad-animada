// M2 Animation Laboratory — Anatomical Torso-Local 2-Bone Arm IK & Posture Solver
// Solves both 2-bone elbow branches in anatomical torso-local coordinates, evaluates
// ribcage penetration, outward/downward ergonomics, profile backward bend, and joint
// limits, and blends FK->IK by re-solving along a length-preserving target arc
// (guaranteeing constant bone lengths at EVERY mix in [0, 1]).

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;

function solveBranch(root, target, len1, len2, pole, softRatio = 0.96, maxFlexAngle = 2.78) {
  const maxLen = Math.max(2, len1 + len2);
  // Enforce anatomical elbow flexion limit: minimum root-to-hand span
  const flexMin = Math.sqrt(Math.max(16, len1 * len1 + len2 * len2 + 2 * len1 * len2 * Math.cos(maxFlexAngle)));
  const minLen = Math.max(Math.abs(len1 - len2) + 2, flexMin);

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

  const softStart = maxLen * clamp(softRatio, 0.80, 0.995);
  const softRange = Math.max(1e-3, maxLen - softStart);
  let dist = rawDist;
  if (rawDist > softStart) {
    const excess = rawDist - softStart;
    dist = softStart + softRange * (1 - Math.exp(-excess / softRange));
  }
  dist = clamp(dist, minLen, maxLen * 0.999);

  const cosA = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const px = -uy * pole;
  const py = ux * pole;

  const joint = [
    root[0] + (ux * cosA + px * sinA) * len1,
    root[1] + (uy * cosA + py * sinA) * len1
  ];
  const end = [root[0] + ux * dist, root[1] + uy * dist];
  return {
    root,
    joint,
    end,
    pole,
    reached: rawDist <= maxLen * 1.02 && rawDist >= minLen * 0.98,
    extensionRatio: clamp(rawDist / maxLen, 0, 1.25)
  };
}

/**
 * Evaluate how deeply a 2-bone arm candidate (shoulder -> elbow -> hand) penetrates
 * the torso ribcage box in local torso coordinates.
 */
function torsoOverlapScore(shoulder, elbow, hand, torso) {
  const { center, right, down, halfW, halfH } = torso;
  const checkPt = (pt) => {
    const rx = pt[0] - center[0];
    const ry = pt[1] - center[1];
    const lx = rx * right[0] + ry * right[1];
    const ly = rx * down[0] + ry * down[1];
    if (Math.abs(ly) > halfH * 0.92) return 0;
    const penX = halfW * 0.82 - Math.abs(lx);
    return penX > 0 ? penX / Math.max(10, halfW) : 0;
  };
  let pen = 0;
  // Weight elbow strongly (inward-pointing elbows stabbing the chest are the #1 defect!)
  pen += checkPt(elbow) * 2.4;
  for (const u of [0.55, 0.82]) {
    pen += checkPt([lerp(shoulder[0], elbow[0], u), lerp(shoulder[1], elbow[1], u)]) * 0.8;
  }
  for (const u of [0.25, 0.55]) {
    pen += checkPt([lerp(elbow[0], hand[0], u), lerp(elbow[1], hand[1], u)]) * 0.7;
  }
  return pen;
}

/**
 * Score a candidate elbow branch in anatomical torso-local space.
 * Higher score = more anatomically natural and visually readable pose.
 */
function scoreElbowBranch(cand, shoulder, side, chestYaw, torso, posture) {
  const { right, down } = torso;
  const dx = cand.joint[0] - shoulder[0];
  const dy = cand.joint[1] - shoulder[1];
  const outward = (dx * right[0] + dy * right[1]) * side; // >0: elbow away from sternum
  const downward = dx * down[0] + dy * down[1];           // >0: elbow hangs downward under gravity

  const sinY = Math.sin(chestYaw);
  const absSin = Math.abs(sinY);
  // In profile, a human elbow bends BACKWARD relative to facing direction (never hyperextended forward!)
  const backward = -(dx * right[0] + dy * right[1]) * sinY;
  const frontW = 1 - absSin * absSin;
  const profW = absSin * absSin;

  const pen = torsoOverlapScore(shoulder, cand.joint, cand.end, torso);

  if (posture === 'profileSwing' || profW > 0.55) {
    // Profile / 3-4 walk, sit, punch, motorcycle: backward + downward elbow
    return backward * 2.2 * (0.4 + 0.6 * profW) + downward * 1.4 + outward * 0.4 * frontW - pen * 18;
  }
  if (posture === 'reachAcross') {
    // Deliberate reach across chest (e.g. emotion hand-on-chest, hug): keep elbow naturally downward, avoid lifting above shoulder
    return downward * 2.2 + outward * 0.9 - pen * 14;
  }
  if (posture === 'upward') {
    // Overhead wave / cheer: elbow outward + slightly lower than hand
    return outward * 1.8 + downward * 1.1 - pen * 28;
  }
  // Default 'open' / talk / point / toast / guitar:
  // Gravity dominates (elbows hang naturally DOWNWARD below the shoulder-hand line) while
  // preventing deep inward chest crossing without snapping into an unnatural above-shoulder chicken-wing.
  const inwardPenalty = outward < -10 ? Math.abs(outward + 10) * 3.0 : 0;
  const chickenWingPenalty = downward < 20 ? Math.abs(20 - downward) * 3.2 : 0;
  return downward * 2.5 + outward * 0.75 + backward * 0.45 * profW - inwardPenalty - chickenWingPenalty - Math.max(0, pen - 0.65) * 60;
}

/**
 * Length-preserving polar target interpolation between FK rest end and IK target.
 * Re-solving 2-bone IK at the interpolated target guarantees exact bone lengths
 * (|elbow - shoulder| === len1, |hand - elbow| === len2) at EVERY mix in [0, 1].
 */
function interpolateTargetPreservingReach(root, fkEnd, ikTarget, mix, len1, len2) {
  const m = clamp(mix, 0, 1);
  if (m <= 1e-4) return fkEnd;
  if (m >= 1 - 1e-4) return ikTarget;
  const fdx = fkEnd[0] - root[0], fdy = fkEnd[1] - root[1];
  const tdx = ikTarget[0] - root[0], tdy = ikTarget[1] - root[1];
  const r0 = Math.max(1, Math.hypot(fdx, fdy));
  const r1 = Math.max(1, Math.hypot(tdx, tdy));
  const a0 = Math.atan2(fdy, fdx);
  const a1 = Math.atan2(tdy, tdx);
  let da = a1 - a0;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da < -Math.PI) da += 2 * Math.PI;
  const a = a0 + da * m;
  const r = clamp(lerp(r0, r1, m), Math.abs(len1 - len2) + 8, (len1 + len2) * 0.985);
  return [root[0] + Math.cos(a) * r, root[1] + Math.sin(a) * r];
}

/**
 * Anatomical 2-Bone Arm Solver for M2 Animation Laboratory.
 * Deterministic, stateless, length-preserving across all mix values, and torso-aware.
 */
export function solveAnatomicalArm({
  shoulder,
  target,
  fkEnd,
  len1,
  len2,
  side,
  chestYaw,
  torso,
  mix = 1,
  posture = 'open',
  softRatio = 0.96,
  maxFlexAngle = 2.78
}) {
  const effTarget = interpolateTargetPreservingReach(shoulder, fkEnd, target, mix, len1, len2);
  const cPos = solveBranch(shoulder, effTarget, len1, len2, 1, softRatio, maxFlexAngle);
  const cNeg = solveBranch(shoulder, effTarget, len1, len2, -1, softRatio, maxFlexAngle);

  const sPos = scoreElbowBranch(cPos, shoulder, side, chestYaw, torso, posture);
  const sNeg = scoreElbowBranch(cNeg, shoulder, side, chestYaw, torso, posture);
  const chosen = sPos >= sNeg ? cPos : cNeg;

  const dx = chosen.joint[0] - shoulder[0];
  const dy = chosen.joint[1] - shoulder[1];
  const elbowOutward = (dx * torso.right[0] + dy * torso.right[1]) * side;
  const elbowDownward = dx * torso.down[0] + dy * torso.down[1];
  const torsoPenetration = torsoOverlapScore(shoulder, chosen.joint, chosen.end, torso);
  const upperLen = Math.hypot(chosen.joint[0] - shoulder[0], chosen.joint[1] - shoulder[1]);
  const lowerLen = Math.hypot(chosen.end[0] - chosen.joint[0], chosen.end[1] - chosen.joint[1]);

  return {
    ...chosen,
    metrics: {
      elbowOutward,
      elbowDownward,
      torsoPenetration,
      upperLen,
      lowerLen,
      lenError: Math.max(Math.abs(upperLen - len1), Math.abs(lowerLen - len2))
    }
  };
}

/**
 * Build anatomical torso frame from rig spine bones and skeleton widths.
 */
export function buildTorsoFrame(skel, pelvisPos, collarPos, chestBasis, chestYaw) {
  const up = chestBasis.u;
  const down = [-up[0], -up[1]];
  const right = [-up[1], up[0]];
  const center = [(pelvisPos[0] + collarPos[0]) * 0.5, (pelvisPos[1] + collarPos[1]) * 0.5];
  const cosY = Math.abs(Math.cos(chestYaw));
  const halfW = lerp((skel.profileChest + skel.profileBack) * 0.45, Math.max(skel.chestHalf, skel.waistHalf), cosY);
  const halfH = Math.hypot(collarPos[0] - pelvisPos[0], collarPos[1] - pelvisPos[1]) * 0.5;
  return { center, up, down, right, halfW, halfH };
}
