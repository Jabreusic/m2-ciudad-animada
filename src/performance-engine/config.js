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
    const k = act === 'argue' ? 1.32 : 1.0;
    const speechLive = pose.speaking === false ? 0.25 : (Number.isFinite(pose.mouth) ? (0.35 + 0.65 * clamp(pose.mouth * 1.4, 0, 1)) : 1.0);
    // Slow organic phrasing sway instead of mechanical 5-7 rad/s metronome vibration
    const phrase = Math.sin(t * (act === 'argue' ? 2.15 : 1.48)) * 0.65 + Math.sin(t * 0.72 + 0.9) * 0.35;
    const emphasis = Math.tanh(phrase * 1.35) * speechLive;
    d.pelvisX = emphasis * 3.0 * k;
    d.weightBias = emphasis * 0.22;
    d.lumbarBend = (act === 'argue' ? 0.065 : 0.024) + emphasis * 0.022 * k;
    d.chestBend = 0.032 * k + Math.sin(t * 1.25 - 0.5) * 0.018 * speechLive;
    d.headTilt = Math.sin(t * 1.55 - 0.35) * 0.038 * k * speechLive;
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
  } else if (act === 'phone' || act === 'readPhone' || act === 'typePhone') {
    d.weightBias = -0.18;
    d.pelvisX = -3;
    d.lumbarBend = 0.05;
    d.chestBend = 0.08;
    d.neckBend = 0.14;
    d.headTilt = act === 'typePhone' ? -0.04 : -0.06;
    d.handModeR = 'phone';
    d.handModeL = act === 'typePhone' ? 'type' : 'relaxed';
  } else if (act === 'laugh' || act === 'bellyLaugh') {
    const k = act === 'bellyLaugh' ? 1.3 : 1.0;
    // Natural diaphragmatic chuckle bursts with breathing pauses instead of constant 11 rad/s buzz
    const burst = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.65), 1.4);
    const bounce = Math.sin(t * 7.2) * burst;
    d.pelvisY = 2.6 * k + bounce * 2.0 * k;
    d.lumbarBend = -0.06 * k + bounce * 0.024;
    d.chestBend = -0.05 * k + bounce * 0.030;
    d.neckBend = -0.065 * k;
    d.headNod = -0.045 * k + bounce * 0.038;
    d.shoulderLiftL = -3.4 * k - bounce * 2.8;
    d.shoulderLiftR = -3.4 * k - bounce * 2.8;
    d.squashY = 1 + bounce * 0.020;
  } else if (act === 'celebrate') {
    const jump = Math.abs(Math.sin(t * 5.2));
    d.pelvisY = -5 * jump;
    d.lumbarBend = -0.06;
    d.chestBend = -0.07;
    d.neckBend = -0.08;
    d.shoulderLiftL = -8 - jump * 4;
    d.shoulderLiftR = -8 - jump * 4;
    d.squashY = 1 + 0.04 * jump;
    d.handModeL = 'open';
    d.handModeR = 'open';
  } else if (act === 'facepalm') {
    d.weightBias = -0.22;
    d.pelvisX = -4;
    d.pelvisY = 4;
    d.lumbarBend = 0.09;
    d.chestBend = 0.09;
    d.neckBend = 0.12;
    d.headTilt = -0.10;
    d.shoulderLiftL = 3;
    d.shoulderLiftR = -4;
  } else if (act === 'panic') {
    const dart = Math.tanh(Math.sin(t * 4.4) * 1.8) * 0.78 + Math.sin(t * 8.2) * 0.22;
    d.pelvisX = dart * 5.8;
    d.pelvisY = Math.abs(dart) * 2.2;
    d.weightBias = dart * 0.36;
    d.lumbarBend = -0.035;
    d.chestBend = -0.045;
    d.shoulderLiftL = -7.5 + dart * 1.6;
    d.shoulderLiftR = -7.5 - dart * 1.6;
    d.headTilt = dart * 0.095;
    d.squashY = 1.025;
  } else if (act === 'drink' || act === 'eat') {
    // Eased sip/bite cycle with natural brief hold at mouth & rest instead of uniform sine
    const rawS = 0.5 + 0.5 * Math.sin(t * (act === 'drink' ? 1.85 : 2.55));
    const sip = rawS * rawS * (3 - 2 * rawS);
    d.lumbarBend = 0.025;
    d.chestBend = 0.035;
    d.neckBend = act === 'drink' ? -0.085 * sip : 0.065 * sip;
    d.headNod = act === 'drink' ? -0.075 * sip : 0.045 * sip;
  } else if (act === 'hug') {
    d.lumbarBend = 0.10;
    d.chestBend = 0.12;
    d.neckBend = 0.05;
    d.headTilt = 0.14;
    d.shoulderLiftL = -3;
    d.shoulderLiftR = -3;
  } else if (act === 'clap') {
    const beat = 0.5 + 0.5 * Math.sin(t * 11.0);
    d.pelvisY = -2 * beat;
    d.chestBend = 0.02 + 0.02 * beat;
    d.shoulderLiftL = -2 - 2 * beat;
    d.shoulderLiftR = -2 - 2 * beat;
  } else if (act === 'whisper') {
    d.weightBias = 0.35;
    d.pelvisX = 6;
    d.lumbarBend = 0.10;
    d.chestBend = 0.12;
    d.neckBend = 0.06;
    d.headTilt = 0.10;
  } else if (act === 'interrupt') {
    d.weightBias = 0.25;
    d.pelvisX = 5;
    d.lumbarBend = 0.05;
    d.chestBend = 0.06;
    d.neckBend = -0.04;
    d.shoulderLiftR = -6;
  } else if (act === 'serveFood') {
    d.pelvisY = 3;
    d.lumbarBend = 0.08;
    d.chestBend = 0.09;
    d.neckBend = -0.05;
  } else if (act === 'openDrawer') {
    const pull = 0.5 + 0.5 * Math.sin(t * 2.6);
    d.pelvisY = 12 - pull * 4;
    d.lumbarBend = 0.17 - pull * 0.06;
    d.chestBend = 0.11 - pull * 0.04;
    d.neckBend = -0.06;
  } else if (act === 'carry') {
    d.pelvisY = 3;
    d.lumbarBend = -0.06;
    d.chestBend = -0.04;
    d.shoulderLiftL = 2;
    d.shoulderLiftR = 2;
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
    d.lumbarBend = act.startsWith('run') ? 0.10 : act.startsWith('sneak') ? 0.18 : 0.04;
    d.chestBend = act.startsWith('run') ? 0.08 : act.startsWith('sneak') ? 0.14 : 0.02;
    if (act.startsWith('sneak')) d.pelvisY = 24;
  } else if (act === 'limp') {
    const ph = (t * 0.85) % 1;
    const drop = Math.max(0, Math.sin(ph * Math.PI * 2));
    d.footStance = 'walk';
    d.pelvisY = 6 + drop * 11;
    d.pelvisX = drop * 9;
    d.pelvisTilt = drop * 0.12;
    d.lumbarBend = 0.07;
    d.chestBend = 0.05;
    d.shoulderLiftR = drop * 6;
  } else if (act === 'jump') {
    const u = (t * 0.95) % 1;
    if (u < 0.22) { // Anticipation crouch
      const c = Math.sin(Math.PI * (u / 0.22));
      d.pelvisY = 26 * c; d.lumbarBend = 0.18 * c; d.chestBend = 0.12 * c; d.squashY = 1 - 0.06 * c;
    } else if (u < 0.78) { // Airborne arc
      const a = Math.sin(Math.PI * ((u - 0.22) / 0.56));
      d.pelvisY = -58 * a; d.lumbarBend = -0.06 * a; d.chestBend = -0.05 * a; d.squashY = 1 + 0.05 * a;
    } else { // Cushioned landing
      const l = Math.sin(Math.PI * ((u - 0.78) / 0.22));
      d.pelvisY = 20 * l; d.lumbarBend = 0.14 * l; d.squashY = 1 - 0.05 * l;
    }
  } else if (act === 'kneel') {
    d.footStance = 'crouch';
    d.pelvisY = sitDrop * 0.96;
    d.lumbarBend = 0.06;
    d.chestBend = 0.04;
    d.neckBend = -0.04;
  } else if (act === 'dance') {
    const ph = t * 5.4;
    const bounce = Math.abs(Math.sin(ph));
    d.pelvisX = Math.sin(ph * 0.5) * 11;
    d.pelvisY = 8 * (1 - bounce);
    d.pelvisTilt = Math.sin(ph * 0.5) * 0.10;
    d.lumbarBend = 0.04;
    d.chestBend = 0.04 * bounce;
    d.headTilt = Math.sin(ph * 0.5 + 0.5) * 0.10;
    d.shoulderLiftL = Math.sin(ph) * 6;
    d.shoulderLiftR = -Math.sin(ph) * 6;
  } else if (act === 'stretch') {
    const s = 0.5 + 0.5 * Math.sin(t * 2.0);
    d.pelvisY = -4 * s;
    d.lumbarBend = -0.10 * s;
    d.chestBend = -0.09 * s;
    d.neckBend = -0.08 * s;
    d.shoulderLiftL = -10 * s;
    d.shoulderLiftR = -10 * s;
    d.squashY = 1 + 0.05 * s;
  } else if (act === 'salute') {
    d.lumbarBend = -0.03;
    d.chestBend = -0.03;
    d.neckBend = -0.02;
    d.shoulderLiftL = -4;
  } else if (act === 'work') {
    d.lumbarBend = 0.08;
    d.chestBend = 0.10;
    d.neckBend = 0.12;
  } else if (act === 'flex') {
    d.pelvisY = -2;
    d.lumbarBend = -0.06;
    d.chestBend = -0.08;
    d.shoulderLiftL = -6;
    d.shoulderLiftR = -6;
    d.squashY = 1.04;
  } else if (act === 'ride') {
    d.footStance = 'sit';
    d.pelvisY = sitDrop * 0.72;
    d.lumbarBend = 0.14;
    d.chestBend = 0.12;
    d.neckBend = -0.14;
  } else if (act === 'fall' || act === 'faint' || act === 'lie') {
    d.pelvisY = sitDrop;
    d.lumbarBend = -0.04;
    d.chestBend = -0.04;
  } else if (act === 'punch' || act === 'combo' || act === 'uppercut') {
    const ph = (t * (act === 'combo' ? 4.2 : 2.6)) % 1;
    const hit = Math.sin(Math.PI * clamp((ph - 0.18) / 0.42, 0, 1));
    d.pelvisX = hit * 8;
    d.pelvisY = act === 'uppercut' ? (ph < 0.25 ? 18 : -10 * hit) : 6 * (1 - hit);
    d.lumbarBend = act === 'uppercut' ? -0.10 * hit : 0.10 * hit;
    d.chestBend = act === 'uppercut' ? -0.12 * hit : 0.12 * hit;
    d.shoulderLiftL = -5 * hit;
    d.shoulderLiftR = -4 * hit;
    d.squashY = 1 + 0.04 * hit;
  } else if (act === 'kick') {
    const k = Math.sin(Math.PI * clamp(((t * 2.0) % 1) / 0.72, 0, 1));
    d.pelvisX = -12 * k;
    d.pelvisTilt = -0.14 * k;
    d.lumbarBend = -0.14 * k;
    d.chestBend = -0.12 * k;
    d.neckBend = 0.08 * k;
  } else if (act === 'shove' || act === 'grapple' || act === 'clash') {
    const trem = act === 'clash' ? Math.sin(t * 26) * 2.2 : 0;
    d.pelvisY = 10;
    d.pelvisX = trem;
    d.lumbarBend = 0.16;
    d.chestBend = 0.16;
    d.neckBend = -0.10;
    d.shoulderLiftL = -4; d.shoulderLiftR = -4;
  } else if (act === 'dodge') {
    const s = Math.sin(Math.PI * clamp(((t * 2.4) % 1) / 0.65, 0, 1));
    d.pelvisX = -14 * s;
    d.pelvisY = 16 * s;
    d.pelvisTilt = -0.16 * s;
    d.lumbarBend = 0.12 * s;
    d.chestBend = 0.10 * s;
  } else if (act === 'block' || act === 'parry') {
    d.pelvisY = 10;
    d.lumbarBend = 0.08;
    d.chestBend = 0.08;
    d.shoulderLiftL = -7; d.shoulderLiftR = -7;
  } else if (act === 'hitReact' || act === 'knockback') {
    const imp = Math.sin(Math.PI * clamp((elapsed || 0.35) / 0.65, 0, 1));
    d.footStance = 'recoil';
    d.pelvisX = -14 * imp;
    d.lumbarBend = -0.22 * imp;
    d.chestBend = -0.20 * imp;
    d.neckBend = -0.18 * imp;
    d.squashY = 1 - 0.06 * imp;
  } else if (act === 'aim' || act === 'shoot') {
    const rec = act === 'shoot' ? Math.pow(Math.max(0, Math.sin(t * 14)), 4) : 0;
    d.pelvisY = 4;
    d.lumbarBend = 0.06 - rec * 0.08;
    d.chestBend = 0.06 - rec * 0.08;
    d.shoulderLiftL = -4 - rec * 5;
  } else if (act === 'dash') {
    d.footStance = 'walk';
    d.pelvisY = 18;
    d.lumbarBend = 0.24;
    d.chestBend = 0.24;
    d.neckBend = -0.22;
    d.squashY = 0.96;
  } else if (act === 'powerUp') {
    const vib = Math.sin(t * 28) * 1.8;
    d.pelvisX = vib;
    d.pelvisY = 14;
    d.lumbarBend = -0.12;
    d.chestBend = -0.14;
    d.neckBend = -0.16;
    d.shoulderLiftL = -8; d.shoulderLiftR = -8;
    d.squashY = 1.05 + Math.sin(t * 16) * 0.02;
  }

  return d;
}
