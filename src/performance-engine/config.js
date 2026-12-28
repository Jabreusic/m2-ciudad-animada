// M2 Cartoon Performance Engine — Explicit Experimental Configuration & Legacy Action Mapper
// Standalone experimental module: does NOT modify V3/V4 production code or legacy projects.

export const PERFORMANCE_ENGINE_ID = 'm2-cartoon-performance';

export const defaultPerformanceConfig = Object.freeze({
  enabled: false,
  engineId: PERFORMANCE_ENGINE_ID,
  rig: Object.freeze({
    spineSegments: 3,
    softIkRatio: 0.94,
    clavicleFollow: 0.44,
    footLock: true,
    weightShift: true,
    volumePreserve: 0.85
  }),
  acting: Object.freeze({
    anticipation: 1.0,
    overshoot: 1.0,
    overlapLag: 1.0,
    movingHold: 1.0
  }),
  softPhysics: Object.freeze({
    enabled: true,
    hairSpring: 1.0,
    clothSpring: 1.0,
    accessorySpring: 1.0,
    bellyFollow: 0.65,
    lookbackSec: 0.52,
    stepHz: 60
  }),
  viewMorph: Object.freeze({
    continuous: true,
    eyeLeadSec: 0.09,
    headLeadSec: 0.045,
    shoulderLagSec: 0.075,
    pelvisLagSec: 0.135
  })
});

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const num = (v, f, a = -Infinity, b = Infinity) => (Number.isFinite(Number(v)) ? clamp(Number(v), a, b) : f);
const bool = (v, f) => (typeof v === 'boolean' ? v : f);

/**
 * Resolve explicit experimental performance engine config without mutating the source project/spec.
 * Legacy projects (V1/V2/V3/V4) without an explicit opt-in flag always resolve to `enabled: false`.
 */
export function resolvePerformanceConfig(projectOrSpec = null, override = null) {
  const srcA = projectOrSpec?.experimental?.cartoonPerformance || projectOrSpec?.performanceEngine || null;
  const srcB = override?.experimental?.cartoonPerformance || override?.performanceEngine || override || null;

  const explicitEngineFlag =
    projectOrSpec?.renderEngine === PERFORMANCE_ENGINE_ID ||
    override?.renderEngine === PERFORMANCE_ENGINE_ID;

  const enabled =
    srcB?.enabled === true ||
    srcA?.enabled === true ||
    explicitEngineFlag;

  const rigSrc = { ...(srcA?.rig || {}), ...(srcB?.rig || {}) };
  const actSrc = { ...(srcA?.acting || {}), ...(srcB?.acting || {}) };
  const softSrc = { ...(srcA?.softPhysics || {}), ...(srcB?.softPhysics || {}) };
  const viewSrc = { ...(srcA?.viewMorph || {}), ...(srcB?.viewMorph || {}) };

  return {
    enabled: Boolean(enabled),
    engineId: PERFORMANCE_ENGINE_ID,
    rig: {
      spineSegments: Math.round(num(rigSrc.spineSegments, defaultPerformanceConfig.rig.spineSegments, 2, 4)),
      softIkRatio: num(rigSrc.softIkRatio, defaultPerformanceConfig.rig.softIkRatio, 0.80, 0.995),
      clavicleFollow: num(rigSrc.clavicleFollow, defaultPerformanceConfig.rig.clavicleFollow, 0, 1),
      footLock: bool(rigSrc.footLock, defaultPerformanceConfig.rig.footLock),
      weightShift: bool(rigSrc.weightShift, defaultPerformanceConfig.rig.weightShift),
      volumePreserve: num(rigSrc.volumePreserve, defaultPerformanceConfig.rig.volumePreserve, 0, 1)
    },
    acting: {
      anticipation: num(actSrc.anticipation, defaultPerformanceConfig.acting.anticipation, 0, 1.6),
      overshoot: num(actSrc.overshoot, defaultPerformanceConfig.acting.overshoot, 0, 1.6),
      overlapLag: num(actSrc.overlapLag, defaultPerformanceConfig.acting.overlapLag, 0, 1.8),
      movingHold: num(actSrc.movingHold, defaultPerformanceConfig.acting.movingHold, 0, 1.5)
    },
    softPhysics: {
      enabled: bool(softSrc.enabled, defaultPerformanceConfig.softPhysics.enabled),
      hairSpring: num(softSrc.hairSpring, defaultPerformanceConfig.softPhysics.hairSpring, 0, 2),
      clothSpring: num(softSrc.clothSpring, defaultPerformanceConfig.softPhysics.clothSpring, 0, 2),
      accessorySpring: num(softSrc.accessorySpring, defaultPerformanceConfig.softPhysics.accessorySpring, 0, 2),
      bellyFollow: num(softSrc.bellyFollow, defaultPerformanceConfig.softPhysics.bellyFollow, 0, 1.5),
      lookbackSec: num(softSrc.lookbackSec, defaultPerformanceConfig.softPhysics.lookbackSec, 0.1, 1.2),
      stepHz: Math.round(num(softSrc.stepHz, defaultPerformanceConfig.softPhysics.stepHz, 24, 120))
    },
    viewMorph: {
      continuous: bool(viewSrc.continuous, defaultPerformanceConfig.viewMorph.continuous),
      eyeLeadSec: num(viewSrc.eyeLeadSec, defaultPerformanceConfig.viewMorph.eyeLeadSec, 0, 0.25),
      headLeadSec: num(viewSrc.headLeadSec, defaultPerformanceConfig.viewMorph.headLeadSec, 0, 0.2),
      shoulderLagSec: num(viewSrc.shoulderLagSec, defaultPerformanceConfig.viewMorph.shoulderLagSec, 0, 0.25),
      pelvisLagSec: num(viewSrc.pelvisLagSec, defaultPerformanceConfig.viewMorph.pelvisLagSec, 0, 0.3)
    }
  };
}

/**
 * Helper to create an explicit experimental configuration block for new demos/tests
 * without mutating any existing project object.
 */
export function withExperimentalPerformance(projectOrSpec, options = {}) {
  const base = projectOrSpec && typeof projectOrSpec === 'object' ? structuredClone(projectOrSpec) : {};
  base.experimental = {
    ...(base.experimental || {}),
    cartoonPerformance: {
      enabled: true,
      engineId: PERFORMANCE_ENGINE_ID,
      ...options
    }
  };
  return base;
}

/**
 * Map existing M2 Ciudad Animada JSON action & expression strings into
 * hierarchical performance directives (pelvis, lumbar, chest, neck, head, weight, arms, feet).
 * Preserves 100% compatibility with existing JSON timelines and action names.
 */
export function resolveActionDirective(action = 'idle', pose = {}, skel = null) {
  const act = String(action || 'idle');
  const elapsed = Number.isFinite(pose.elapsed) ? pose.elapsed : 0;
  const t = Number.isFinite(pose.t) ? pose.t : elapsed;
  const sitDrop = skel ? clamp(skel.legSpan * 0.44, 52, 86) : 64;

  const d = {
    action: act,
    pelvisX: 0,
    pelvisY: 0,
    pelvisTilt: 0,
    lumbarBend: 0,
    chestBend: 0,
    neckBend: 0,
    headTilt: 0,
    headNod: 0,
    squashY: 1,
    weightBias: 0, // -1 left foot, 0 balanced, +1 right foot
    shoulderLiftL: 0,
    shoulderLiftR: 0,
    footStance: 'stand', // 'stand' | 'sit' | 'walk' | 'crouch' | 'recoil'
    breathAmp: 1.0,
    handModeL: 'relaxed',
    handModeR: 'relaxed',
    armTargetL: null,
    armTargetR: null,
    expressionHint: pose.expression && pose.expression !== 'auto' ? pose.expression : null
  };

  if (act === 'sit') {
    d.footStance = 'sit';
    d.pelvisY = sitDrop;
    d.pelvisTilt = -0.05;
    d.lumbarBend = 0.04;
    d.chestBend = 0.04;
    d.neckBend = -0.03;
    d.breathAmp = 0.85;
  } else if (act === 'standUp') {
    // Organic stand-up curve with anticipation dip, forward CoM transfer, and settled upright recovery
    const dur = 1.65;
    const u = clamp(elapsed / dur, 0, 1);
    const ant = Math.sin(Math.PI * clamp(u / 0.24, 0, 1));
    const drive = clamp((u - 0.20) / 0.56, 0, 1);
    const rise = 1 - Math.pow(1 - drive, 3);
    const settle = u > 0.72 ? Math.sin(Math.PI * 2 * clamp((u - 0.72) / 0.28, 0, 1)) * Math.exp(-3.2 * (u - 0.72)) : 0;

    d.footStance = u < 0.26 ? 'sit' : 'stand';
    d.pelvisY = sitDrop * (1 - rise) + ant * 5 - settle * 4.5;
    d.pelvisX = ant * 10 + Math.sin(Math.PI * drive) * 7;
    d.lumbarBend = ant * 0.20 + Math.sin(Math.PI * drive) * 0.14 - settle * 0.03;
    d.chestBend = ant * 0.14 + Math.sin(Math.PI * drive) * 0.10;
    d.neckBend = -ant * 0.16 - Math.sin(Math.PI * drive) * 0.08;
    d.headNod = ant * 0.08;
    d.squashY = 1 - ant * 0.045 + Math.sin(Math.PI * drive) * 0.04 + settle * 0.02;
  } else if (act === 'crouch' || act === 'takeCover') {
    d.footStance = 'crouch';
    d.pelvisY = sitDrop * 0.72;
    d.lumbarBend = 0.16;
    d.chestBend = 0.12;
    d.neckBend = -0.14;
  } else if (act === 'talk' || act === 'argue') {
    const k = act === 'argue' ? 1.45 : 1.0;
    const g = Math.sin(t * (act === 'argue' ? 6.8 : 4.6));
    d.pelvisX = g * 4 * k;
    d.weightBias = g * 0.25;
    d.lumbarBend = (act === 'argue' ? 0.08 : 0.03) + g * 0.03 * k;
    d.chestBend = 0.04 * k + Math.cos(t * 5.2) * 0.035;
    d.headTilt = Math.sin(t * 3.8 - 0.4) * 0.06 * k;
    d.handModeL = 'talk';
    d.handModeR = 'talk';
  } else if (act === 'shock' || act === 'dramaticGasp') {
    const pop = Math.sin(Math.PI * clamp(elapsed / 0.36, 0, 1));
    d.footStance = 'recoil';
    d.pelvisX = -12 * pop - 5;
    d.pelvisY = -6 * pop + 3;
    d.lumbarBend = -0.10 * pop - 0.04;
    d.chestBend = -0.09 * pop - 0.03;
    d.neckBend = -0.06 * pop;
    d.shoulderLiftL = -8 * pop - 3;
    d.shoulderLiftR = -8 * pop - 3;
    d.squashY = 1 + 0.055 * pop;
    d.handModeL = 'open';
    d.handModeR = 'open';
  } else if (act === 'doubleTake') {
    const u = clamp(elapsed / 0.9, 0, 1);
    const snap = Math.sin(Math.PI * clamp((u - 0.15) / 0.38, 0, 1));
    d.footStance = 'recoil';
    d.pelvisX = -14 * snap - 4;
    d.lumbarBend = -0.11 * snap;
    d.chestBend = -0.10 * snap;
    d.headTilt = 0.16 * snap;
    d.shoulderLiftL = -7 * snap;
    d.shoulderLiftR = -7 * snap;
    d.squashY = 1 + 0.05 * snap;
  } else if (act === 'eyebrowRaise' || act === 'slowClap') {
    d.weightBias = -0.35;
    d.pelvisX = -7;
    d.lumbarBend = -0.04;
    d.chestBend = -0.03;
    d.headTilt = -0.11;
    d.shoulderLiftR = -3;
  } else if (act === 'think') {
    d.weightBias = -0.25;
    d.pelvisX = -5;
    d.lumbarBend = 0.03;
    d.chestBend = 0.04;
    d.headTilt = -0.08;
    d.handModeR = 'pinch';
  } else if (act === 'crossed') {
    d.weightBias = 0.30;
    d.pelvisX = 6;
    d.lumbarBend = -0.03;
    d.chestBend = -0.02;
    d.handModeL = 'relaxed';
    d.handModeR = 'relaxed';
  } else if (act === 'shrug') {
    d.shoulderLiftL = -10;
    d.shoulderLiftR = -10;
    d.headTilt = 0.12;
    d.squashY = 0.96;
    d.handModeL = 'open';
    d.handModeR = 'open';
  } else if (act === 'sad') {
    d.pelvisY = 5;
    d.lumbarBend = 0.08;
    d.chestBend = 0.10;
    d.neckBend = 0.10;
    d.headTilt = 0.12;
    d.shoulderLiftL = 4;
    d.shoulderLiftR = 4;
  } else if (act === 'lean') {
    d.pelvisY = 8;
    d.lumbarBend = 0.10;
    d.chestBend = 0.08;
  } else if (act === 'bow') {
    const u = clamp(elapsed / 0.45, 0, 1);
    const e = u * u * (3 - 2 * u);
    d.pelvisY = 16 * e;
    d.lumbarBend = 0.24 * e;
    d.chestBend = 0.22 * e;
    d.neckBend = 0.12 * e;
  } else if (act === 'right' || act === 'left' || act === 'runRight' || act === 'runLeft' || act === 'sneak' || act === 'sneakLeft') {
    d.footStance = 'walk';
    d.lumbarBend = act.startsWith('run') ? 0.10 : act.startsWith('sneak') ? 0.16 : 0.04;
    d.chestBend = act.startsWith('run') ? 0.08 : act.startsWith('sneak') ? 0.10 : 0.02;
  }

  return d;
}
