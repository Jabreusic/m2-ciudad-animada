// M2 Cartoon Performance Engine — Weighted Skinning, Continuous Torso Deformation & Soft Secondary Physics
// Inspired by open-bone (weights.ts) and animeStudio (deform.ts, soft.ts).
// Purely deterministic: secondary spring-damper physics integrate over a short lookback window
// so seeking backward/forward always produces identical frames.

import { clamp, lerp } from './curves.js';

function add(a, b, s = 1) {
  return [a[0] + b[0] * s, a[1] + b[1] * s];
}

function mixPt(a, b, u) {
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
}

/**
 * Compute continuous 2.5D torso cross-section half-extents (leftExtent, rightExtent)
 * at normalized spine height `v` in [0 = waist/hem .. 1 = collar/shoulders]
 * for any signed yaw in [-PI, PI].
 *
 * Notice how there is NO discrete threshold at 0° or 70°:
 * Front symmetric widths smoothly morph into asymmetric chest/belly-forward & back-flat
 * profile extents via cos(yaw) and sin(yaw)!
 */
export function sampleTorsoWidthProfile(skel, v, yaw, squashX = 1, bellySoftX = 0) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const frontW = cosY * cosY; // 1 at front/back, 0 at true profile
  const profW = sinY * sinY;  // 0 at front/back, 1 at true profile
  const faceSign = sinY;      // smoothly -1 (facing left) .. 0 (front) .. +1 (facing right)

  // Symmetric front/back half-widths at spine station v (faithful to approved V3 sculpted torso!)
  const wHem = Math.max(skel.waistHalf * 0.98, skel.bellyHalf * 0.86);
  const wBelly = skel.bellyHalf * 0.98;
  const wChest = skel.chestHalf * 0.96;
  const wShoulder = skel.shoulderHalf * 0.96;

  let symHalf;
  if (v < 0.34) {
    symHalf = lerp(wHem, wBelly, v / 0.34);
  } else if (v < 0.72) {
    symHalf = lerp(wBelly, wChest, (v - 0.34) / 0.38);
  } else {
    symHalf = lerp(wChest, wShoulder, (v - 0.72) / 0.28);
  }

  // Asymmetric profile extents (front = chest + protruding belly, back = spine/back contour)
  const pBack = lerp(skel.profileBack * 0.98, skel.profileBack * 0.92, v);
  const bellyCurve = Math.sin(Math.PI * clamp((v - 0.04) / 0.74, 0, 1));
  const pFront =
    lerp(skel.profileChest * 0.88, skel.profileChest * 1.02, clamp(v / 0.85, 0, 1)) +
    skel.bellyFront * (0.22 + 0.72 * bellyCurve);

  // Blend smoothly into left (-X) and right (+X) extents from spine centerline
  // When faceSign > 0 (facing right): +X side morphs toward pFront, -X side morphs toward pBack.
  // When faceSign < 0 (facing left): -X side morphs toward pFront, +X side morphs toward pBack.
  const facingPos = Math.max(0, faceSign);
  const facingNeg = Math.max(0, -faceSign);

  const rightProf = lerp(pBack, pFront, 0.5 + 0.5 * faceSign);
  const leftProf = lerp(pBack, pFront, 0.5 - 0.5 * faceSign);

  let leftExt = (symHalf * frontW + leftProf * profW) * squashX;
  let rightExt = (symHalf * frontW + rightProf * profW) * squashX;

  // Subtle soft-tissue belly lag shifts belly contour horizontally on quick stops/jolts
  const bellyWeight = bellyCurve * clamp((skel.anatomy.belly - 0.85) / 1.1, 0.15, 1.0);
  rightExt += bellySoftX * bellyWeight * (0.35 + 0.65 * facingPos);
  leftExt -= bellySoftX * bellyWeight * (0.35 + 0.65 * facingNeg);

  return {
    leftExt: Math.max(14, leftExt),
    rightExt: Math.max(14, rightExt),
    bellyWeight,
    centerShift: faceSign * (skel.bellyFront * 0.22 * bellyCurve + 12) * profW
  };
}

/**
 * Evaluate weighted Linear Blend Skinning (LBS) along the 3-segment spine
 * (pelvis -> spineMid -> collar) to produce an organic, curving torso mesh contour
 * with soft cloth hem deformation and dynamic waist compression metrics.
 */
export function buildDeformedTorsoGeometry(rig, soft = null, opts = {}) {
  const { skel, bones, pelvisYaw, chestYaw, squashX, squashY } = rig;
  const clothX = soft?.cloth?.x ?? 0;
  const clothY = soft?.cloth?.y ?? 0;
  const bellyX = soft?.belly?.x ?? 0;
  const bellyY = soft?.belly?.y ?? 0;
  const bDrop = (skel.bellyDrop || 0) * squashY;

  const pPel = bones.pelvis.pos;
  const pMid = bones.spineMid.pos;
  const pCol = bones.collar.pos;

  // Quadratic Bezier spine curve passing smoothly from pelvis through spineMid to collar
  const spinePt = (v) => {
    const iv = 1 - v;
    return [
      iv * iv * pPel[0] + 2 * iv * v * pMid[0] + v * v * pCol[0],
      iv * iv * pPel[1] + 2 * iv * v * pMid[1] + v * v * pCol[1]
    ];
  };

  // Smooth tangent & rightward normal along the curved spine
  const spineFrame = (v) => {
    const eps = 0.02;
    const a = spinePt(clamp(v - eps, 0, 1));
    const b = spinePt(clamp(v + eps, 0, 1));
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const up = [dx / len, dy / len]; // points upward (~ 0, -1)
    const right = [-up[1], up[0]];   // points rightward (~ 1, 0)
    return { pos: spinePt(v), up, right };
  };

  // Sample 5 spine stations from hem (v=0) to shoulder top (v=1)
  // Smoothly interpolate yaw from pelvisYaw (bottom) to chestYaw (top) = genuine torso twist!
  const stations = [0.0, 0.24, 0.50, 0.76, 0.96];
  const leftPts = [];
  const rightPts = [];
  const centers = [];

  for (const v of stations) {
    const frame = spineFrame(v);
    const localYaw = lerp(pelvisYaw, chestYaw, v);
    const w = sampleTorsoWidthProfile(skel, v, localYaw, squashX, bellyX);

    // Cloth hem lags behind motion & drapes lower at v = 0
    const hemWeight = Math.pow(1 - v, 1.8);
    const clothDragX = clothX * hemWeight * 1.15;
    const clothDragY = clothY * hemWeight * 0.55 + bellyY * w.bellyWeight * 0.5;
    const hemExtraDrop = v < 0.05 ? (6 + bDrop * 0.65) : 0;

    const cPt = [
      frame.pos[0] + clothDragX,
      frame.pos[1] + hemExtraDrop + clothDragY
    ];

    const lPt = add(cPt, frame.right, -w.leftExt);
    const rPt = add(cPt, frame.right, w.rightExt);

    centers.push({ v, pos: cPt, frame, localYaw, w });
    leftPts.push(lPt);
    rightPts.push(rPt);
  }

  // Build smooth closed Path2D around the deformed spine contour
  const topFrame = centers[centers.length - 1].frame;
  const botFrame = centers[0].frame;
  const topMid = add(centers[centers.length - 1].pos, topFrame.up, 12 * squashY);
  const botMid = add(centers[0].pos, botFrame.up, -(14 + bDrop * 0.35));

  const path = new Path2D();
  path.moveTo(leftPts[4][0], leftPts[4][1]);
  // Collar arch across top shoulders
  path.quadraticCurveTo(topMid[0], topMid[1], rightPts[4][0], rightPts[4][1]);
  // Right flank descending smoothly through chest -> belly -> hem
  for (let i = 4; i > 0; i--) {
    const cur = rightPts[i];
    const nxt = rightPts[i - 1];
    const mid = mixPt(cur, nxt, 0.5);
    if (i === 4) {
      path.quadraticCurveTo(cur[0], cur[1], mid[0], mid[1]);
    } else {
      path.quadraticCurveTo(cur[0], cur[1], mid[0], mid[1]);
    }
  }
  path.lineTo(rightPts[0][0], rightPts[0][1]);
  // Organic cloth hem curve at bottom
  path.quadraticCurveTo(botMid[0] + clothX * 0.65, botMid[1], leftPts[0][0], leftPts[0][1]);
  // Left flank ascending smoothly back to shoulder
  for (let i = 0; i < 4; i++) {
    const cur = leftPts[i];
    const nxt = leftPts[i + 1];
    const mid = mixPt(cur, nxt, 0.5);
    path.quadraticCurveTo(cur[0], cur[1], mid[0], mid[1]);
  }
  path.lineTo(leftPts[4][0], leftPts[4][1]);
  path.closePath();

  // Compute physical spine curvature so fabric fold creases appear ONLY on the compressed side
  const spineCurvature = (bones.collar.rot - bones.pelvis.rot);

  return {
    path,
    leftPts,
    rightPts,
    centers,
    topMid,
    botMid,
    spineCurvature
  };
}

/**
 * Deterministic lookback spring-damper solver for secondary organic motion
 * (hair strands/crown, clothing hem/drawstrings, gold chain, subtle belly weight).
 *
 * Evaluates a short fixed-step history window `[t - lookbackSec .. t]` using a pure
 * kinematics callback `sampleDriver(tau) -> { headPos, headRot, chestPos, chestRot, pelvisPos }`.
 * Completely stateless & scrub-safe!
 */
export function solveSoftSecondary(sampleDriver, t, cfg = null) {
  const sp = cfg?.softPhysics || {};
  if (sp.enabled === false) {
    const z = { x: 0, y: 0, rot: 0, vx: 0, vy: 0 };
    return { hair: { ...z }, cloth: { ...z }, accessory: { ...z }, belly: { ...z } };
  }

  const lookback = clamp(sp.lookbackSec ?? 0.52, 0.12, 1.0);
  const hz = clamp(sp.stepHz ?? 60, 24, 120);
  const dt = 1 / hz;
  const steps = Math.max(6, Math.round(lookback * hz));
  const tStart = Math.max(0, t - steps * dt);
  const actualSteps = Math.max(1, Math.round((t - tStart) / dt));

  // Spring definitions: stiffness k, damping c, inertia gain, clamp limit
  const springs = {
    hair: {
      x: 0, y: 0, vx: 0, vy: 0,
      k: 58, c: 9.2, gain: 0.42 * (sp.hairSpring ?? 1), max: 18
    },
    cloth: {
      x: 0, y: 0, vx: 0, vy: 0,
      k: 44, c: 8.4, gain: 0.36 * (sp.clothSpring ?? 1), max: 15
    },
    accessory: {
      x: 0, y: 0, vx: 0, vy: 0,
      k: 34, c: 6.2, gain: 0.52 * (sp.accessorySpring ?? 1), max: 20
    },
    belly: {
      x: 0, y: 0, vx: 0, vy: 0,
      k: 70, c: 11.5, gain: 0.24 * (sp.bellyFollow ?? 0.65), max: 9
    }
  };

  let prev = sampleDriver(tStart);
  let prevVel = {
    headX: 0, headY: 0,
    chestX: 0, chestY: 0,
    pelvisX: 0, pelvisY: 0
  };

  for (let i = 1; i <= actualSteps; i++) {
    const tau = tStart + i * dt;
    const cur = sampleDriver(tau);

    const vHeadX = (cur.headPos[0] - prev.headPos[0]) / dt;
    const vHeadY = (cur.headPos[1] - prev.headPos[1]) / dt;
    const vChestX = (cur.chestPos[0] - prev.chestPos[0]) / dt;
    const vChestY = (cur.chestPos[1] - prev.chestPos[1]) / dt;
    const vPelX = (cur.pelvisPos[0] - prev.pelvisPos[0]) / dt;
    const vPelY = (cur.pelvisPos[1] - prev.pelvisPos[1]) / dt;

    // Clamped acceleration impulses prevent numerical spikes on discontinuities
    const aHeadX = clamp((vHeadX - prevVel.headX) / dt, -1400, 1400);
    const aHeadY = clamp((vHeadY - prevVel.headY) / dt, -1400, 1400);
    const aChestX = clamp((vChestX - prevVel.chestX) / dt, -1200, 1200);
    const aChestY = clamp((vChestY - prevVel.chestY) / dt, -1200, 1200);
    const aPelX = clamp((vPelX - prevVel.pelvisX) / dt, -1200, 1200);
    const aPelY = clamp((vPelY - prevVel.pelvisY) / dt, -1200, 1200);

    // Semi-implicit Euler step for each secondary oscillator
    // Force = -gain * acceleration - drag * velocity - k * pos - c * springVel
    const stepSpring = (s, ax, ay, vxDrv, vyDrv) => {
      const fx = -s.gain * (ax * 0.34 + vxDrv * 0.62) - s.k * s.x - s.c * s.vx;
      const fy = -s.gain * (ay * 0.28 + vyDrv * 0.45) - s.k * s.y - s.c * s.vy;
      s.vx += fx * dt;
      s.vy += fy * dt;
      s.x = clamp(s.x + s.vx * dt, -s.max, s.max);
      s.y = clamp(s.y + s.vy * dt, -s.max, s.max);
    };

    stepSpring(springs.hair, aHeadX, aHeadY, vHeadX, vHeadY);
    stepSpring(springs.cloth, aChestX * 0.4 + aPelX * 0.6, aChestY * 0.4 + aPelY * 0.6, vPelX, vPelY);
    stepSpring(springs.accessory, aChestX, aChestY, vChestX, vChestY);
    stepSpring(springs.belly, aPelX, aPelY, vPelX, vPelY);

    prev = cur;
    prevVel = { headX: vHeadX, headY: vHeadY, chestX: vChestX, chestY: vChestY, pelvisX: vPelX, pelvisY: vPelY };
  }

  return {
    hair: { x: springs.hair.x, y: springs.hair.y, rot: clamp(-springs.hair.x * 0.018, -0.35, 0.35), vx: springs.hair.vx, vy: springs.hair.vy },
    cloth: { x: springs.cloth.x, y: springs.cloth.y, rot: clamp(-springs.cloth.x * 0.014, -0.25, 0.25), vx: springs.cloth.vx, vy: springs.cloth.vy },
    accessory: { x: springs.accessory.x, y: springs.accessory.y, rot: clamp(-springs.accessory.x * 0.024, -0.45, 0.45), vx: springs.accessory.vx, vy: springs.accessory.vy },
    belly: { x: springs.belly.x, y: springs.belly.y, rot: 0, vx: springs.belly.vx, vy: springs.belly.vy }
  };
}
