// M2 Cartoon Performance Engine — Weight Support & Foot-Lock Ground Pinning System
// Inspired by animeStudio footLock.ts: planted feet lock firmly to floor coordinates with
// heel/ball/toe roll and CoM-aware pelvis clamping so feet never slide or skate.

import { clamp, lerp, smoothstep } from './curves.js';

/**
 * Compute continuous 2.5D hip & rest-foot X offsets from yaw so legs never pop across views.
 * yaw = 0 (front), +PI/2 (facing right), -PI/2 (facing left), +/-PI (back).
 */
export function computeFootSpreadForYaw(skel, yaw) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const absCos = Math.abs(cosY);
  // Subtle natural front/back stagger in profile so both legs remain legible and grounded
  const profileStagger = sinY * 14;
  return {
    hipHalf: lerp(6, skel.hipSpread, absCos * absCos * 0.75 + absCos * 0.25),
    footHalf: lerp(8, skel.footSpread, absCos * absCos * 0.72 + absCos * 0.28),
    profileStagger,
    cosY,
    sinY
  };
}

/**
 * Evaluate grounded foot contact, heel-toe roll, and locked world ankle positions.
 *
 * All coordinates are in M2 rig space (x around 160, floor at y = skel.footY = 487).
 * Each foot can specify:
 *  - lock (0..1): 1 = firmly pinned on floor at pinX / groundY
 *  - pinX: world rig X where foot is planted (defaults to rest stance X)
 *  - strideX: relative X offset when unlocked/stepping
 *  - liftY: vertical lift above ground plane (px)
 *  - roll: foot roll angle in radians (>0 heel lifts / toe planted, <0 toe lifts / heel planted)
 */
export function solveFootLockAndWeight(skel, yaw, pelvisIntent, footDirectives = {}, cfg = null) {
  const groundY = skel.footY;
  const spread = computeFootSpreadForYaw(skel, yaw);
  const footLockEnabled = cfg?.rig?.footLock !== false;
  const weightShiftEnabled = cfg?.rig?.weightShift !== false;
  const maxLegLen = (skel.upperLegLen + skel.lowerLegLen) * 0.992;

  // Resolve each foot (-1 = rig-left, +1 = rig-right)
  function resolveFoot(side, dir = {}) {
    const isLeft = side < 0;
    const baseRestX = 160 + side * spread.footHalf * Math.sign(spread.cosY || 1) + (isLeft ? -spread.profileStagger * 0.45 : spread.profileStagger * 0.55);
    const lock = footLockEnabled ? clamp(dir.lock ?? 1, 0, 1) : 0;
    const strideX = dir.strideX ?? 0;
    const liftY = Math.max(0, dir.liftY ?? 0);
    const roll = clamp(dir.roll ?? 0, -0.45, 0.55);

    const freeX = baseRestX + strideX;
    const pinnedX = Number.isFinite(dir.pinX) ? dir.pinX : baseRestX;
    const soleX = lerp(freeX, pinnedX, lock);

    // Explicit step lift smoothly lifts foot off floor while preserving continuous pinX interpolation
    const effectiveLift = dir.allowLift ? liftY : liftY * (1 - lock * 0.95);
    const soleY = groundY - effectiveLift;

    // Heel-ball-toe pivot geometry:
    // Heel is ~16px behind ankle, ball/toe is ~22px forward along facing direction
    const facing = Math.abs(spread.sinY) > 0.12 ? Math.sign(spread.sinY) : side;
    const heelDx = -14 * facing;
    const toeDx = 20 * facing;

    // If heel lifts (roll > 0), ankle rises slightly while toe stays pinned at groundY
    // If toe lifts (roll < 0), heel stays pinned at groundY while toe tilts upward
    let ankleX = soleX;
    let ankleY = soleY;
    let heelY = soleY;
    let toeY = soleY;

    if (effectiveLift < 2) {
      if (roll > 0.01) {
        // Peel heel up around ball of foot
        const liftH = Math.sin(roll) * 20;
        ankleY = soleY - liftH * 0.85;
        ankleX = soleX + facing * (1 - Math.cos(roll)) * 10;
        heelY = soleY - liftH * 1.15;
        toeY = groundY;
      } else if (roll < -0.01) {
        // Rock back onto heel (toe lifts up)
        const liftH = Math.sin(-roll) * 20;
        ankleY = soleY - liftH * 0.25;
        heelY = groundY;
        toeY = soleY - liftH;
      }
    }

    const contactState =
      effectiveLift >= 3 ? 'air' :
      roll > 0.04 ? 'heelLift' :
      roll < -0.04 ? 'toeLift' : 'planted';

    const footAngle = effectiveLift >= 3 ? roll * facing : roll * facing;
    const groundWeight = 1 - smoothstep(effectiveLift / 14);

    return {
      side,
      lock,
      soleX,
      soleY,
      ankle: [ankleX, ankleY],
      heel: [soleX + heelDx, heelY],
      toe: [soleX + toeDx, toeY],
      footAngle,
      facing,
      contactState,
      grounded: effectiveLift < 3,
      groundWeight
    };
  }

  const left = resolveFoot(-1, footDirectives.left);
  const right = resolveFoot(1, footDirectives.right);

  // Smooth continuous support polygon & Center-of-Mass (CoM) weight shift (zero step jump on foot lift/land!)
  const wL = 0.05 + (0.45 + 0.5 * left.lock) * left.groundWeight;
  const wR = 0.05 + (0.45 + 0.5 * right.lock) * right.groundWeight;
  const supportCenterX = (left.soleX * wL + right.soleX * wR) / Math.max(0.01, wL + wR);
  const supportMinX = Math.min(left.soleX, right.soleX) - 18;
  const supportMaxX = Math.max(left.soleX, right.soleX) + 18;

  // Apply weight bias smoothly toward left (-1) or right (+1) planted foot
  const weightBias = clamp(pelvisIntent.weightBias ?? 0, -1, 1);
  const weightTargetX = weightBias < 0
    ? lerp(supportCenterX, left.soleX, -weightBias * 0.72)
    : lerp(supportCenterX, right.soleX, weightBias * 0.72);

  let pelvisX = 160 + (pelvisIntent.x ?? 0);
  if (weightShiftEnabled) {
    pelvisX = lerp(pelvisX, weightTargetX + (pelvisIntent.x ?? 0) * 0.55, 0.48);
  }
  // Keep standing CoM physically believable inside extended support polygon unless actively recoiling/falling
  if (footDirectives.clampCoM !== false) {
    pelvisX = clamp(pelvisX, supportMinX - 24, supportMaxX + 24);
  }

  let pelvisY = skel.hipY + (pelvisIntent.y ?? 0);

  // Ensure pelvis never pulls a locked foot off the ground:
  // If distance from hip to a locked ankle exceeds maxLegLen, lower pelvis slightly or nudge inward.
  for (const ft of [left, right]) {
    if (ft.lock < 0.25) continue;
    const hipX = pelvisX + ft.side * spread.hipHalf * Math.sign(spread.cosY || 1);
    const dx = ft.ankle[0] - hipX;
    const dy = ft.ankle[1] - pelvisY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxLegLen && dist > 1e-3) {
      const pull = (dist - maxLegLen) * ft.lock;
      const ux = dx / dist;
      const uy = dy / dist;
      pelvisX += ux * pull * 0.55;
      pelvisY += uy * pull * 0.92;
    }
  }

  return {
    pelvisPos: [pelvisX, pelvisY],
    left,
    right,
    supportCenterX,
    supportSpan: [supportMinX, supportMaxX],
    spread,
    groundY
  };
}
