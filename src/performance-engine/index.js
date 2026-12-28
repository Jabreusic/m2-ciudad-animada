// M2 Cartoon Performance Engine — Public Independent Experimental Module
// Combines explicit opt-in configuration, acting curves, overlapping action,
// hierarchical deformable rig, foot-lock weight support, Soft-IK, continuous 2.5D
// view morphing, and deterministic soft-body secondary motion.
//
// Zero changes to production V3/V4 engine or legacy projects.

import { computeSkeleton } from '../character-v3.js';
import {
  PERFORMANCE_ENGINE_ID,
  defaultPerformanceConfig,
  resolvePerformanceConfig,
  withExperimentalPerformance,
  resolveActionDirective
} from './config.js';
import {
  clamp,
  lerp,
  smoothstep,
  smootherstep,
  easeInOutPower,
  evalActingEnvelope,
  actingProgress,
  evalMonotoneSpline,
  evalMovingHold,
  computeOverlapTimes
} from './curves.js';
import { solveFootLockAndWeight, computeFootSpreadForYaw } from './foot-lock.js';
import { solveTwoBoneIK, evaluateRig } from './skeleton.js';
import {
  sampleTorsoWidthProfile,
  buildDeformedTorsoGeometry,
  solveSoftSecondary
} from './deform.js';
import { renderPerformanceCharacter, createPerformanceCharacter } from './renderer.js';

export {
  PERFORMANCE_ENGINE_ID,
  defaultPerformanceConfig,
  resolvePerformanceConfig,
  withExperimentalPerformance,
  resolveActionDirective,
  clamp,
  lerp,
  smoothstep,
  smootherstep,
  easeInOutPower,
  evalActingEnvelope,
  actingProgress,
  evalMonotoneSpline,
  evalMovingHold,
  computeOverlapTimes,
  solveFootLockAndWeight,
  computeFootSpreadForYaw,
  solveTwoBoneIK,
  evaluateRig,
  sampleTorsoWidthProfile,
  buildDeformedTorsoGeometry,
  solveSoftSecondary,
  renderPerformanceCharacter,
  createPerformanceCharacter
};

/**
 * Evaluate a character at time `t` from a deterministic pose sampler `samplePose(tau)`
 * or a static M2 JSON action pose object.
 *
 * Returns `{ rig, soft, state, config }` ready for `renderPerformanceCharacter()`
 * plus inspectable geometric telemetry (foot pins, CoM, hand IK contact, spine angles).
 */
export function evaluatePerformanceActor(spec, index, t, poseOrSampler, projectConfig = null) {
  const config = resolvePerformanceConfig(projectConfig || spec, poseOrSampler?.performanceConfig || null);
  const skel = computeSkeleton(spec, index);
  const sampler = typeof poseOrSampler === 'function' ? poseOrSampler : () => poseOrSampler || {};

  const buildRigAt = (tau) => {
    const raw = sampler(tau) || {};
    const actDir = resolveActionDirective(raw.action || 'idle', { ...raw, t: tau }, skel);
    const hold = evalMovingHold(tau, index + 1.3, (raw.holdAmp ?? actDir.breathAmp) * config.acting.movingHold);

    // Sample staggered timestamps for authentic hierarchical overlapping action!
    const overlapMode = raw.overlapMode || 'follow';
    const times = computeOverlapTimes(tau, config, overlapMode);
    const sPel = sampler(times.pelvis) || raw;
    const sLum = sampler(times.lumbar) || raw;
    const sChe = sampler(times.chest) || raw;
    const sHed = sampler(times.head) || raw;
    const sEye = sampler(times.eyes) || raw;

    const baseYaw = Number.isFinite(raw.relYaw) ? raw.relYaw : 0;
    const pelvisYaw = Number.isFinite(sPel.pelvisYaw) ? sPel.pelvisYaw : (Number.isFinite(sPel.relYaw) ? sPel.relYaw : baseYaw);
    const chestYaw = Number.isFinite(sChe.chestYaw) ? sChe.chestYaw : (Number.isFinite(sChe.relYaw) ? sChe.relYaw : baseYaw);
    const headYaw = Number.isFinite(sHed.headYaw) ? sHed.headYaw : (Number.isFinite(sHed.relYaw) ? sHed.relYaw : baseYaw);

    // Combine JSON action directive with optional fine performance overrides & living moving-hold
    const rigParams = {
      yaw: baseYaw,
      pelvisYaw,
      chestYaw,
      headYaw,
      pelvisX: (raw.pelvisX ?? actDir.pelvisX) + hold.weightDrift * (raw.holdWeightScale ?? 3.0),
      pelvisY: (raw.pelvisY ?? actDir.pelvisY) + hold.pelvisBob,
      pelvisTilt: raw.pelvisTilt ?? actDir.pelvisTilt,
      weightBias: raw.weightBias ?? actDir.weightBias,
      lumbarBend: (sLum.lumbarBend ?? actDir.lumbarBend),
      chestBend: (sChe.chestBend ?? actDir.chestBend),
      neckBend: (sHed.neckBend ?? actDir.neckBend),
      headTilt: (sHed.headTilt ?? actDir.headTilt) + hold.microHead,
      headNod: sHed.headNod ?? actDir.headNod,
      squashY: (raw.squashY ?? actDir.squashY) * (1 - hold.breath * 0.008),
      breathExpand: hold.chestExpand,
      shoulderLiftL: (sChe.shoulderLiftL ?? actDir.shoulderLiftL) + hold.shoulderBreath,
      shoulderLiftR: (sChe.shoulderLiftR ?? actDir.shoulderLiftR) + hold.shoulderBreath,
      footDirectives: raw.footDirectives || buildDefaultFeetForAction(actDir, skel, pelvisYaw),
      armDirectives: raw.armDirectives || {}
    };

    const rig = evaluateRig(skel, rigParams, config);
    return { rig, raw, eyeSample: sEye, hold };
  };

  const current = buildRigAt(t);

  // Deterministic lookback spring-damper soft physics (scrub-safe!)
  const soft = solveSoftSecondary(
    (tau) => {
      const s = buildRigAt(tau);
      return {
        headPos: s.rig.bones.head.pos,
        headRot: s.rig.bones.head.rot,
        chestPos: s.rig.bones.collar.pos,
        chestRot: s.rig.bones.collar.rot,
        pelvisPos: s.rig.bones.pelvis.pos
      };
    },
    t,
    config
  );

  // Natural blinking + eye-lead gaze
  const raw = current.raw;
  const eyeSample = current.eyeSample;
  const baseGazeX = raw.gazeX ?? clamp(((eyeSample.relYaw ?? raw.relYaw ?? 0) - current.rig.headYaw) * 9.5, -5.5, 5.5);

  const state = {
    t,
    action: raw.action || 'idle',
    expression: raw.expression || 'auto',
    prevExpression: raw.prevExpression || raw.expression || 'auto',
    faceBlend: raw.faceBlend ?? 1,
    speaking: !!raw.speaking,
    forceClosedMouth: !!raw.forceClosedMouth,
    cueText: raw.cueText || '',
    cueElapsed: raw.cueElapsed ?? 0,
    cueDuration: raw.cueDuration ?? 3,
    gazeX: baseGazeX,
    gazeY: raw.gazeY ?? 0,
    blink: raw.blink ?? autoBlink(t, index),
    squint: raw.squint ?? 0,
    browRaiseL: raw.browRaiseL ?? 0,
    browRaiseR: raw.browRaiseR ?? 0
  };

  return { rig: current.rig, soft, state, config };
}

function autoBlink(t, seed = 0) {
  const period = 3.8 + (seed % 3) * 0.45;
  const cyc = (t + seed * 1.15) % period;
  const dist = Math.abs(cyc - (period - 0.24));
  return smoothstep(1 - dist / 0.085);
}

function buildDefaultFeetForAction(actDir, skel, yaw) {
  if (actDir.footStance === 'sit') {
    const fwd = Math.abs(Math.sin(yaw)) > 0.2 ? Math.sign(Math.sin(yaw)) * 22 : 0;
    return {
      left: { lock: 1, strideX: fwd - 4, liftY: 0, roll: 0 },
      right: { lock: 1, strideX: fwd + 4, liftY: 0, roll: 0 }
    };
  }
  if (actDir.footStance === 'recoil') {
    return {
      left: { lock: 1, strideX: -6, liftY: 0, roll: 0 },
      right: { lock: 1, strideX: 8, liftY: 0, roll: -0.14 }
    };
  }
  return {
    left: { lock: 1, strideX: 0, liftY: 0, roll: 0 },
    right: { lock: 1, strideX: 0, liftY: 0, roll: 0 }
  };
}
