// Anime V1 core kinematics & timing module for the unified M2 3D rig.
// Pure deterministic time-indexed evaluation (scrub-safe at 24fps).
// Strict opt-in contract: never silently falls back if prerequisites are missing.
import { elasticBoundsForSpec } from './cartoon-elasticity.js';

export const ANIME_V1_VERSION = 'v1';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, u) => a + (b - a) * u;

export const ANIME_V1_ACTIONS = new Set([
  'punch', 'combo', 'uppercut', 'kick', 'shove', 'dodge', 'block', 'parry',
  'hitReact', 'knockback', 'takeCover', 'aim', 'shoot', 'grapple', 'clash',
  'dash', 'powerUp', 'shock', 'dramaticGasp', 'handsOnHead', 'facepalm', 'celebrate', 'jump'
]);

export function wantsAnimeV1(config) {
  if (!config || typeof config !== 'object') return false;
  if (config.styleProfile === 'anime-v1') return true;
  if (config.animeV1 === true) return true;
  if (config.animeV1 && typeof config.animeV1 === 'object' && config.animeV1.enabled !== false) return true;
  return false;
}

export function validateAnimeV1Config(config) {
  const errors = [];
  if (!wantsAnimeV1(config)) return { enabled: false, ok: true, errors };
  if (config.enabled === false) errors.push('Anime V1 requiere metadata.m2UnifiedRig.enabled !== false (sin fallback silencioso).');
  if (config.engine && config.engine !== 'm2-unified-rig-v1') errors.push(`Anime V1 requiere engine="m2-unified-rig-v1", recibido "${config.engine}".`);
  if (config.baseVersion !== 'v2') errors.push('Anime V1 requiere baseVersion="v2" para soporte y transferencia de peso.');
  if (config.anatomyVersion !== 'v1') errors.push('Anime V1 requiere anatomyVersion="v1" para IK anatómico y cintura escapular.');
  if (config.garmentVersion !== 'mesh2') errors.push('Anime V1 requiere garmentVersion="mesh2" para mallas de ropa sin colapsos.');
  const raw = typeof config.animeV1 === 'object' && config.animeV1 ? config.animeV1 : {};
  if (raw.visualProfile !== undefined && !['cartoon9', 'anime'].includes(raw.visualProfile)) {
    errors.push(`Anime V1 visualProfile inválido "${raw.visualProfile}" (permitido: "cartoon9" o "anime", sin fallback silencioso).`);
  }
  return { enabled: true, ok: errors.length === 0, errors };
}

export function resolveAnimeV1Config(config) {
  const check = validateAnimeV1Config(config);
  if (!check.enabled) return null;
  if (!check.ok) {
    throw new Error(check.errors.join(' '));
  }
  const raw = typeof config.animeV1 === 'object' && config.animeV1 ? config.animeV1 : {};
  return {
    enabled: true,
    version: ANIME_V1_VERSION,
    intensity: Number.isFinite(raw.intensity) ? clamp(raw.intensity, 0.2, 1.4) : 1.0,
    elasticity: raw.elasticity !== false,
    clavicleCoupling: raw.clavicleCoupling !== false,
    visualProfile: raw.visualProfile || null
  };
}

// Deterministic Anime V1 snappy curve: anticipation dip -> explosive attack -> impact hold -> crisp settle.
export function evalAnimeTiming(phase) {
  const u = clamp(phase, 0, 1);
  if (u < 0.18) {
    const k = smooth(u / 0.18);
    return { value: -0.14 * Math.sin(Math.PI * k), anticipation: Math.sin(Math.PI * k), impact: 0, phase: 'anticipation' };
  }
  if (u < 0.40) {
    const k = (u - 0.18) / 0.22;
    const snap = 1 - Math.pow(1 - k, 3.2);
    return { value: lerp(-0.04, 1.06, snap), anticipation: 0, impact: smooth((k - 0.65) / 0.35), phase: 'attack' };
  }
  if (u < 0.66) {
    const k = (u - 0.40) / 0.26;
    return { value: lerp(1.06, 0.98, smooth(k)), anticipation: 0, impact: 1 - k * 0.25, phase: 'hold' };
  }
  const k = smooth((u - 0.66) / 0.34);
  return { value: lerp(0.98, 0, k), anticipation: 0, impact: 0, phase: 'settle' };
}

export function evaluateAnimeV1(spec, pose, pt, skel, animeCfg, elasticBlocked = false) {
  if (!animeCfg?.enabled) return null;
  const action = pose.action || 'idle';
  const upper = pose.upperAction || action;
  const activeAction = ANIME_V1_ACTIONS.has(upper) ? upper : (ANIME_V1_ACTIONS.has(action) ? action : null);
  const scaleI = animeCfg.intensity ?? 1.0;

  // Baseline Anime V1 poise even in neutral/talk beats: slightly crispier line-of-action without breaking contacts.
  if (!activeAction) {
    return {
      active: true,
      version: ANIME_V1_VERSION,
      action,
      phase: 'poise',
      anticipation: 0,
      impact: 0,
      lineOfAction: 0,
      chestTwist: 0,
      chestLeanZ: 0,
      pelvisTwist: 0,
      lumbarPitch: 0,
      clavicleThrustL: null,
      clavicleThrustR: null,
      elasticityD: 0
    };
  }

  const cycleHz = ({
    punch: 2.6, combo: 2.1, uppercut: 2.4, kick: 2.0, shove: 2.2,
    parry: 2.6, dodge: 2.0, powerUp: 1.4, clash: 2.2, jump: 0.95
  })[activeAction] || 0;
  const rawPhase = cycleHz > 0
    ? ((pt * cycleHz) % 1 + 1) % 1
    : clamp((pose.elapsed ?? 0.5) / 0.65, 0, 1);
  const timing = evalAnimeTiming(rawPhase);
  const v = timing.value * scaleI;
  const ant = timing.anticipation * scaleI;
  const imp = timing.impact * scaleI;

  let chestTwist = 0, chestLeanZ = 0, pelvisTwist = 0, lumbarPitch = 0;
  let clavicleThrustL = { elevDeg: 0, protractDeg: 0 };
  let clavicleThrustR = { elevDeg: 0, protractDeg: 0 };
  let elasticImpulse = 0;

  switch (activeAction) {
    case 'punch':
    case 'combo':
      chestTwist = v * 0.22 - ant * 0.16;
      pelvisTwist = -v * 0.10 + ant * 0.08;
      chestLeanZ = v * 0.11 - ant * 0.06;
      clavicleThrustL = { elevDeg: v * 5.5, protractDeg: v * 15 - ant * 8 };
      clavicleThrustR = { elevDeg: 2.5, protractDeg: -v * 9 + ant * 6 };
      elasticImpulse = -ant * 0.08 + imp * 0.09;
      break;
    case 'uppercut':
      chestTwist = v * 0.26 - ant * 0.18;
      pelvisTwist = -v * 0.12;
      chestLeanZ = -v * 0.10 + ant * 0.14;
      lumbarPitch = ant * 0.09 - v * 0.06;
      clavicleThrustL = { elevDeg: v * 14 - ant * 5, protractDeg: v * 10 };
      clavicleThrustR = { elevDeg: 2, protractDeg: -v * 8 };
      elasticImpulse = -ant * 0.12 + imp * 0.14;
      break;
    case 'kick':
      chestTwist = -v * 0.18;
      chestLeanZ = -v * 0.12;
      pelvisTwist = v * 0.16;
      clavicleThrustL = { elevDeg: v * 4, protractDeg: -v * 7 };
      clavicleThrustR = { elevDeg: v * 6, protractDeg: v * 8 };
      elasticImpulse = -ant * 0.06 + imp * 0.08;
      break;
    case 'dash':
      chestLeanZ = 0.20 * scaleI;
      lumbarPitch = 0.10 * scaleI;
      clavicleThrustL = { elevDeg: 3, protractDeg: -10 * scaleI };
      clavicleThrustR = { elevDeg: 4, protractDeg: 10 * scaleI };
      elasticImpulse = 0.09 * scaleI;
      break;
    case 'powerUp': {
      const surge = 0.5 + 0.5 * Math.sin(pt * 4.2);
      chestLeanZ = -0.10 * scaleI - surge * 0.05;
      lumbarPitch = -0.06 * scaleI;
      clavicleThrustL = { elevDeg: (8 + surge * 5) * scaleI, protractDeg: -8 * scaleI };
      clavicleThrustR = { elevDeg: (8 + surge * 5) * scaleI, protractDeg: -8 * scaleI };
      elasticImpulse = (-0.09 + surge * 0.18) * scaleI;
      break;
    }
    case 'block':
    case 'parry':
    case 'clash':
      chestLeanZ = 0.09 * scaleI;
      chestTwist = (activeAction === 'parry' ? -0.18 : 0.08) * v;
      clavicleThrustL = { elevDeg: 7 * scaleI, protractDeg: 11 * scaleI };
      clavicleThrustR = { elevDeg: 7 * scaleI, protractDeg: 11 * scaleI };
      elasticImpulse = -0.06 * imp;
      break;
    case 'hitReact':
    case 'knockback':
      chestLeanZ = -0.18 * v;
      lumbarPitch = -0.08 * v;
      clavicleThrustL = { elevDeg: 9 * v, protractDeg: -10 * v };
      clavicleThrustR = { elevDeg: 9 * v, protractDeg: -10 * v };
      elasticImpulse = -0.11 * v;
      break;
    case 'shock':
    case 'dramaticGasp':
    case 'handsOnHead':
    case 'celebrate':
      chestLeanZ = -0.08 * v + 0.07 * ant;
      clavicleThrustL = { elevDeg: 11 * Math.max(0.3, v), protractDeg: 3 };
      clavicleThrustR = { elevDeg: 11 * Math.max(0.3, v), protractDeg: 3 };
      elasticImpulse = -ant * 0.11 + imp * 0.13;
      break;
    case 'facepalm':
      chestLeanZ = 0.08 * scaleI;
      clavicleThrustR = { elevDeg: 6 * scaleI, protractDeg: 8 * scaleI };
      break;
    case 'jump':
      elasticImpulse = -ant * 0.12 + imp * 0.14;
      clavicleThrustL = { elevDeg: 8 * imp, protractDeg: 2 };
      clavicleThrustR = { elevDeg: 8 * imp, protractDeg: 2 };
      break;
    default:
      chestLeanZ = 0.05 * v;
      break;
  }

  let elasticityD = 0;
  if (animeCfg.elasticity && !elasticBlocked && Math.abs(elasticImpulse) > 1e-4) {
    const [minS, maxS] = elasticBoundsForSpec(spec);
    elasticityD = clamp(elasticImpulse, minS * 0.85, maxS * 0.85);
  }

  return {
    active: true,
    version: ANIME_V1_VERSION,
    action: activeAction,
    phase: timing.phase,
    anticipation: +ant.toFixed(4),
    impact: +imp.toFixed(4),
    lineOfAction: +(Math.hypot(chestTwist, chestLeanZ) + Math.abs(pelvisTwist)).toFixed(4),
    chestTwist,
    chestLeanZ,
    pelvisTwist,
    lumbarPitch,
    clavicleThrustL: animeCfg.clavicleCoupling ? clavicleThrustL : null,
    clavicleThrustR: animeCfg.clavicleCoupling ? clavicleThrustR : null,
    elasticityD
  };
}
