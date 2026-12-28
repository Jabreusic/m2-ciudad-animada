// M2 Cartoon Performance Engine — 20-Second A/B/C Comparator Scene
// Scene: Japosai stands up, reaches for a glass, turns toward Ciwa, listens to a lie,
// and reacts silently (without speaking).
// Identical palette, camera, character designs, props, and phase timings across:
//   Panel A: Production V3 (src/characters.js, renderEngine: 'v3')
//   Panel B: Current V4    (src/characters.js, renderEngine: 'v4')
//   Panel C: New M2 Cartoon Performance Engine (explicit experimental mode)

import { computeSkeleton, v3CastPresets, getActorWorldScale } from '../character-v3.js';
import { model as productionModel } from '../characters.js';
import {
  PERFORMANCE_ENGINE_ID,
  withExperimentalPerformance,
  clamp,
  lerp,
  smoothstep,
  smootherstep,
  actingProgress,
  evalMonotoneSpline,
  evaluatePerformanceActor,
  renderPerformanceCharacter
} from './index.js';

export const SCENE_DURATION = 20.0;

export const SCENE_PHASES = Object.freeze([
  { id: 'seated',  start: 0.0,  end: 1.8,  label: '1. Sentado (Inicio)',          sampleT: 0.9 },
  { id: 'standUp', start: 1.8,  end: 5.2,  label: '2. Se levanta (Peso/Pies)',    sampleT: 3.1 },
  { id: 'reach',   start: 5.2,  end: 9.0,  label: '3. Alcanza vaso (IK Mano)',    sampleT: 7.45 },
  { id: 'turn',    start: 9.0,  end: 12.2, label: '4. Gira hacia Ciwa (Sin salto)', sampleT: 10.45 },
  { id: 'listen',  start: 12.2, end: 16.0, label: '5. Escucha la mentira',        sampleT: 14.1 },
  { id: 'react',   start: 16.0, end: 20.0, label: '6. Reacción muda (Sin hablar)', sampleT: 17.35 }
]);

export const CIWA_LIE_TEXT = '¡Japosai, te juro que ese recibo de luz llegó solo, yo ni prendí el aire!';

// Shared stage constants (identical in A, B, and C panels: 480x540 per panel)
export const PANEL_W = 480;
export const PANEL_H = 540;
export const STAGE = Object.freeze({
  groundY: 468,
  baseScale: 0.68,
  japosaiX: 206,
  ciwaX: 368,
  chairX: 202,
  chairSeatY: 398,
  tableX: 112,
  tableTopY: 368,
  glassRestStage: [122, 349] // Exact glass grasp center on the side table!
});

// Exact JSON-compatible scene specification using existing M2 Ciudad Animada schemas
// plus explicit opt-in `experimental.cartoonPerformance` for Panel C only.
export function buildComparatorProjectJson() {
  const baseProject = {
    schemaVersion: '2.0',
    title: 'Comparador A/B/C — Japosai, el Vaso y la Mentira de Ciwa',
    duration: SCENE_DURATION,
    demo: false,
    palette: {
      wall: '#f0dfbe',
      wallShadow: '#e2cba2',
      baseboard: '#c7a474',
      floor: '#b98b5b',
      floorLine: '#8d643c',
      wood: '#8b5a34',
      woodDark: '#643d20',
      ink: '#201d31'
    },
    characters: [
      structuredClone(v3CastPresets.japosai),
      structuredClone(v3CastPresets.ciwa)
    ],
    captions: [
      { start: 0.0,  end: 1.8,  speaker: -1, text: '', actions: ['sit', 'idle'] },
      { start: 1.8,  end: 5.2,  speaker: -1, text: '', actions: ['standUp', 'idle'] },
      { start: 5.2,  end: 9.0,  speaker: -1, text: '', actions: ['drink', 'idle'] },
      { start: 9.0,  end: 12.2, speaker: -1, text: '', actions: ['idle', 'wave'] },
      { start: 12.2, end: 16.0, speaker: 1,  text: CIWA_LIE_TEXT, actions: ['idle', 'talk'] },
      { start: 16.0, end: 20.0, speaker: -1, text: '', actions: ['eyebrowRaise', 'idle'] }
    ]
  };

  return {
    v3Project: structuredClone(baseProject),
    v4Project: {
      ...structuredClone(baseProject),
      characters: baseProject.characters.map((ch) => ({ ...ch, renderEngine: 'v4' }))
    },
    performanceProject: withExperimentalPerformance(baseProject, {
      enabled: true,
      engineId: PERFORMANCE_ENGINE_ID
    })
  };
}

export function getPhaseAt(t) {
  const clamped = clamp(t, 0, SCENE_DURATION);
  for (const ph of SCENE_PHASES) {
    if (clamped >= ph.start && clamped <= ph.end) return ph;
  }
  return SCENE_PHASES[SCENE_PHASES.length - 1];
}

// Convert stage pixel coordinates -> actor rig coordinates
export function stageToRig(stagePt, actorX, drawScale, skel) {
  return [
    160 + (stagePt[0] - actorX) / drawScale,
    (skel.footY + 15) + (stagePt[1] - STAGE.groundY) / drawScale
  ];
}

// Convert actor rig coordinates -> stage pixel coordinates
export function rigToStage(rigPt, actorX, drawScale, skel) {
  return [
    actorX + (rigPt[0] - 160) * drawScale,
    STAGE.groundY + (rigPt[1] - (skel.footY + 15)) * drawScale
  ];
}

/**
 * Draw the shared room background, floor contact line, chair, and side table.
 * Identical across Panels A (V3), B (V4), and C (M2 Cartoon Performance Engine).
 */
export function drawSharedStageBackdrop(ctx, palette) {
  const W = PANEL_W;
  const H = PANEL_H;
  const ink = palette.ink || '#201d31';

  // Warm interior wall
  ctx.fillStyle = palette.wall;
  ctx.fillRect(0, 0, W, STAGE.groundY - 46);

  // Subtle wall wainscotting / depth band
  ctx.fillStyle = palette.wallShadow;
  ctx.fillRect(0, STAGE.groundY - 120, W, 74);

  // Wall painting frame (gentle background anchor for camera consistency)
  ctx.save();
  ctx.fillStyle = '#fff4db';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(240, 88, 92, 64, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#73b5c4';
  ctx.fillRect(249, 97, 74, 46);
  ctx.fillStyle = '#f0b65c';
  ctx.beginPath();
  ctx.arc(270, 114, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5c9c6b';
  ctx.beginPath();
  ctx.moveTo(249, 143);
  ctx.quadraticCurveTo(278, 120, 323, 143);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Baseboard molding
  ctx.fillStyle = palette.baseboard;
  ctx.fillRect(0, STAGE.groundY - 46, W, 18);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, STAGE.groundY - 46);
  ctx.lineTo(W, STAGE.groundY - 46);
  ctx.moveTo(0, STAGE.groundY - 28);
  ctx.lineTo(W, STAGE.groundY - 28);
  ctx.stroke();

  // Floor plane
  ctx.fillStyle = palette.floor;
  ctx.fillRect(0, STAGE.groundY - 28, W, H - (STAGE.groundY - 28));

  // Explicit contact floor guide line at exact groundY so foot planting is immediately verifiable
  ctx.strokeStyle = palette.floorLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, STAGE.groundY);
  ctx.lineTo(W, STAGE.groundY);
  ctx.stroke();

  // --- WOODEN CHAIR (behind Japosai at x = STAGE.chairX, seat top = STAGE.chairSeatY) ---
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  const cx = STAGE.chairX;
  const sy = STAGE.chairSeatY;
  // Backrest slats
  ctx.fillStyle = palette.woodDark;
  ctx.beginPath();
  ctx.roundRect(cx - 42, sy - 92, 84, 92, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = palette.wood;
  ctx.beginPath();
  ctx.roundRect(cx - 34, sy - 82, 68, 28, 4);
  ctx.fill();
  ctx.stroke();
  // Seat cushion/plank
  ctx.fillStyle = palette.wood;
  ctx.beginPath();
  ctx.roundRect(cx - 48, sy - 6, 96, 16, 5);
  ctx.fill();
  ctx.stroke();
  // Four chair legs touching exact STAGE.groundY
  ctx.fillStyle = palette.woodDark;
  for (const lx of [cx - 40, cx + 30]) {
    ctx.beginPath();
    ctx.rect(lx, sy + 10, 10, STAGE.groundY - (sy + 10));
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // --- SIDE TABLE (left of Japosai at x = STAGE.tableX, top = STAGE.tableTopY) ---
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  const tx = STAGE.tableX;
  const ty = STAGE.tableTopY;
  // Legs touching STAGE.groundY
  ctx.fillStyle = palette.woodDark;
  for (const lx of [tx - 32, tx + 22]) {
    ctx.beginPath();
    ctx.rect(lx, ty + 12, 10, STAGE.groundY - (ty + 12));
    ctx.fill();
    ctx.stroke();
  }
  // Cross shelf
  ctx.fillStyle = palette.woodDark;
  ctx.beginPath();
  ctx.rect(tx - 24, ty + 62, 48, 8);
  ctx.fill();
  ctx.stroke();
  // Tabletop
  ctx.fillStyle = palette.wood;
  ctx.beginPath();
  ctx.roundRect(tx - 40, ty, 80, 13, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw the table glass when it is resting on the table (before Japosai lifts it).
 */
export function drawTableGlass(ctx, stagePos = STAGE.glassRestStage, ink = '#201d31') {
  ctx.save();
  ctx.translate(stagePos[0], stagePos[1]);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Glass body sitting flat on tableTopY (bottom at +19 => 349 + 19 = 368 = tableTopY!)
  ctx.fillStyle = 'rgba(218, 244, 255, 0.80)';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-10, -15);
  ctx.lineTo(10, -15);
  ctx.lineTo(8, 18);
  ctx.lineTo(-8, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Amber drink inside
  ctx.fillStyle = '#e89b38';
  ctx.beginPath();
  ctx.moveTo(-8.5, -4);
  ctx.lineTo(8.5, -4);
  ctx.lineTo(7, 16.5);
  ctx.lineTo(-7, 16.5);
  ctx.closePath();
  ctx.fill();
  // Rim highlight
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -4);
  ctx.quadraticCurveTo(0, -1.5, 8, -4);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw Ciwa's comic speech bubble during Phase 5 (12.2s - 16.0s) in all 3 panels
 * so every panel conveys the exact same comedic lie while Japosai reacts silently.
 */
export function drawLieSpeechBubble(ctx, t) {
  if (t < 12.15 || t > 16.2) return;
  const fadeIn = smoothstep((t - 12.15) / 0.25);
  const fadeOut = 1 - smoothstep((t - 15.85) / 0.35);
  const alpha = fadeIn * fadeOut;
  if (alpha < 0.02) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  const bx = 250;
  const by = 46;
  const bw = 214;
  const bh = 74;
  ctx.fillStyle = '#fffdf6';
  ctx.strokeStyle = '#201d31';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 14);
  ctx.fill();
  ctx.stroke();

  // Speech pointer toward Ciwa
  ctx.beginPath();
  ctx.moveTo(350, by + bh - 1);
  ctx.lineTo(366, by + bh + 18);
  ctx.lineTo(374, by + bh - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Mask seam line inside bubble
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(348, by + bh - 4, 28, 6);

  ctx.fillStyle = '#201d31';
  ctx.font = '700 11.5px Montserrat, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('“¡Te juro que ese recibo de luz', bx + bw / 2, by + 24);
  ctx.fillText('llegó solo… yo ni prendí', bx + bw / 2, by + 42);
  ctx.fillText('el aire acondicionado!”', bx + bw / 2, by + 60);
  ctx.restore();
}

// =========================================================================
// SHARED 20-SECOND CHOREOGRAPHY TRACKS (V3/V4 Legacy Pose + Performance Pose)
// =========================================================================

// Smooth master yaw curve for Japosai across 0..20s:
//   0.0 - 5.2s : seated & rising facing slightly right-front (+0.22 rad)
//   5.2 - 8.6s : turns smoothly toward table/glass on the left (-0.82 rad)
//   9.0 - 12.2s: turns continuously from table (-0.82 rad) through 0° to Ciwa (+1.02 rad)!
//   12.2 - 20s : facing Ciwa (+1.02 rad), subtle slight recoil turn during reaction
const JAPOSAI_YAW_KEYS = [
  { t: 0.0,  v: 0.22 },
  { t: 1.8,  v: 0.22 },
  { t: 4.8,  v: 0.14 },
  { t: 5.5,  v: -0.20 },
  { t: 6.7,  v: -0.82 },
  { t: 8.9,  v: -0.78 },
  { t: 9.45, v: -0.62 },
  { t: 10.45, v: 0.18 },
  { t: 11.55, v: 0.98 },
  { t: 12.2, v: 1.02 },
  { t: 16.5, v: 1.02 },
  { t: 17.2, v: 0.86 },
  { t: 18.6, v: 0.96 },
  { t: 20.0, v: 0.96 }
];

function japosaiYawAt(t) {
  return evalMonotoneSpline(JAPOSAI_YAW_KEYS, clamp(t, 0, SCENE_DURATION)).value;
}

// Glass lifted state: on table for t < 7.45s, held in Japosai's hand for t >= 7.45s
export function isGlassHeldAt(t) {
  return t >= 7.45;
}

/**
 * Sample Japosai's production V3 / V4 pose (using existing M2 actions/poses unchanged).
 */
function sampleLegacyJaposaiPose(t, engine) {
  const yaw = japosaiYawAt(t);
  let action = 'idle';
  let prevAction = 'idle';
  let actionBlend = 1;
  let elapsed = t;
  let expression = 'auto';
  let prop = isGlassHeldAt(t) ? 'glass' : 'none';
  let emote = 'none';

  if (t < 1.8) {
    action = 'sit';
    elapsed = t;
    expression = 'neutral';
  } else if (t < 5.2) {
    action = 'standUp';
    prevAction = 'sit';
    elapsed = t - 1.8;
    // Production standUp in characters.js uses smoothstep(elapsed/.45), scale into phase
    const scaled = clamp((t - 2.3) / 2.2, 0, 1) * 0.45;
    elapsed = scaled;
    actionBlend = smoothstep((t - 1.8) / 0.5);
    expression = 'neutral';
  } else if (t < 9.0) {
    action = isGlassHeldAt(t) ? 'carry' : 'point';
    prevAction = 'idle';
    actionBlend = smoothstep((t - 5.2) / 0.5);
    elapsed = t - 5.2;
    expression = 'neutral';
  } else if (t < 12.2) {
    action = 'idle';
    elapsed = t - 9.0;
    expression = 'neutral';
  } else if (t < 16.0) {
    action = 'idle';
    elapsed = t - 12.2;
    expression = t < 14.0 ? 'neutral' : 'suspicious';
  } else if (t < 17.6) {
    action = 'doubleTake';
    prevAction = 'idle';
    actionBlend = smoothstep((t - 16.0) / 0.25);
    elapsed = t - 16.3;
    expression = 'shock';
  } else {
    action = 'eyebrowRaise';
    prevAction = 'doubleTake';
    actionBlend = smoothstep((t - 17.6) / 0.45);
    elapsed = t - 17.6;
    expression = 'deadpan';
  }

  return {
    walking: false,
    running: false,
    relYaw: yaw,
    action,
    prevAction,
    actionBlend,
    expression,
    speaking: false,
    prop,
    emote,
    distance: 0,
    elapsed,
    jumpPhase: -1,
    renderEngine: engine
  };
}

/**
 * Sample Ciwa's production V3 / V4 pose.
 */
function sampleLegacyCiwaPose(t, engine) {
  const speaking = t >= 12.2 && t <= 16.0;
  let action = 'idle';
  let expression = 'auto';
  if (t >= 9.0 && t < 11.4) {
    action = 'wave';
    expression = 'smirk';
  } else if (speaking) {
    action = 'talk';
    expression = t < 14.6 ? 'happy' : 'smirk';
  } else if (t >= 16.0) {
    action = 'shrug';
    expression = 'nervous';
  } else {
    action = 'idle';
    expression = 'smirk';
  }
  return {
    walking: false,
    running: false,
    relYaw: -1.04,
    action,
    expression,
    speaking,
    cueText: speaking ? CIWA_LIE_TEXT : '',
    cueElapsed: speaking ? t - 12.2 : 0,
    cueDuration: 3.8,
    distance: 0,
    elapsed: t,
    jumpPhase: -1,
    renderEngine: engine
  };
}

/**
 * Sample Japosai's M2 Cartoon Performance Engine rich kinematic/acting pose at any time `tau`.
 * Pure deterministic function of time `tau`:
 *   - Anticipation, acceleration, pauses, overshoot & recovery curves
 *   - Weight transfer & pinned feet with heel/toe roll
 *   - Real 2-bone Soft-IK hand targeting exact glass coordinate on table
 *   - Continuous 2.5D view morphing with eye/head lead & shoulder/pelvis lag
 *   - Expressive silent physical reaction (ZERO speech!)
 */
export function samplePerformanceJaposai(tau, skelJ, drawScaleJ) {
  const t = clamp(tau, 0, SCENE_DURATION);
  const sitDrop = clamp(skelJ.legSpan * 0.43, 56, 70); // Matches chairSeatY = 398
  const yaw = japosaiYawAt(t);

  // Convert exact stage glass coordinate into Japosai's rig space!
  const glassRig = stageToRig(STAGE.glassRestStage, STAGE.japosaiX, drawScaleJ, skelJ);

  let pelvisX = 0;
  let pelvisY = sitDrop;
  let pelvisTilt = -0.04;
  let weightBias = 0;
  let lumbarBend = 0.04;
  let chestBend = 0.03;
  let neckBend = -0.03;
  let headTilt = 0;
  let headNod = 0;
  let squashY = 1;
  let shoulderLiftL = 0;
  let shoulderLiftR = 0;
  let overlapMode = 'follow';

  // Foot locks: keep feet locked firmly on the exact floor plane (y = skelJ.footY)
  // Left foot = screen-left (-1), Right foot = screen-right (+1)
  let footL = { lock: 1, pinX: 132, liftY: 0, roll: 0 };
  let footR = { lock: 1, pinX: 190, liftY: 0, roll: 0 };

  // Hand IK & gestures
  let armL = { ikMix: 0, gesture: 'relaxed', prop: null, propOpts: {} };
  let armR = { ikMix: 0, gesture: 'relaxed', prop: null, propOpts: {} };

  // Face / silent acting state (Japosai NEVER speaks in this scene!)
  let expression = 'neutral';
  let prevExpression = 'neutral';
  let faceBlend = 1;
  let gazeX = 0;
  let gazeY = 0;
  let squint = 0;
  let browRaiseL = 0;
  let browRaiseR = 0;
  let blink = null; // null => autoBlink

  // --- PHASE 1: SEATED REST (0.0 .. 1.8s) ---
  if (t < 1.8) {
    pelvisY = sitDrop;
    pelvisX = 0;
    lumbarBend = 0.02;
    chestBend = 0.02;
    footL = { lock: 1, pinX: 132, liftY: 0, roll: 0 };
    footR = { lock: 1, pinX: 188, liftY: 0, roll: 0 };
    // Hands resting naturally on thighs/lap while seated (both visible in front)
    armL = { ikMix: 0.95, target: [128, 396], bendSign: 1, gesture: 'relaxed', forceFront: true };
    armR = { ikMix: 0.95, target: [192, 396], bendSign: -1, gesture: 'relaxed', forceFront: true };
    // Subtle glance toward the glass at 1.1s anticipating the stand-up
    const lookGlass = smoothstep((t - 1.1) / 0.5);
    gazeX = -3.8 * lookGlass;
    headTilt = -0.04 * lookGlass;
  }

  // --- PHASE 2: ANTICIPATION & STAND UP (1.8 .. 5.2s) ---
  else if (t < 5.2) {
    // 1.8..2.6s: Clear anticipation — feet tuck slightly, pelvis dips, torso leans forward, hands press off lap
    const ant = smoothstep((t - 1.8) / 0.52) * (1 - smoothstep((t - 2.45) / 0.52));
    // 2.25..4.45s: Drive up with actingProgress (fast upward acceleration + subtle overshoot + settle!)
    const standP = actingProgress(clamp((t - 2.15) / 2.45, 0, 1), {
      anticipation: 0.08,
      antEnd: 0.16,
      driveEnd: 0.68,
      overshoot: 0.07,
      settleFreq: 1.1,
      settleDecay: 4.5
    });

    const tuckU = smoothstep((t - 1.8) / 0.50);
    footL = {
      lock: 1,
      pinX: lerp(132, 128, tuckU),
      liftY: 0,
      roll: ant * 0.14
    };
    footR = {
      lock: 1,
      pinX: lerp(188, 186, tuckU),
      liftY: 0,
      roll: ant * 0.14
    };

    pelvisY = sitDrop * (1 - standP);
    pelvisX = ant * 6;
    lumbarBend = 0.02 + ant * 0.18 + Math.sin(Math.PI * clamp((t - 2.35) / 1.5, 0, 1)) * 0.08;
    chestBend = 0.02 + ant * 0.14;
    neckBend = -ant * 0.14;
    headNod = ant * 0.10;
    squashY = 1 - ant * 0.055 + Math.sin(Math.PI * clamp((t - 2.45) / 1.35, 0, 1)) * 0.05;

    // Hands press off thighs during anticipation, then release organically as he stands up
    const pressW = 1 - smoothstep((t - 2.85) / 0.65);
    armL = {
      ikMix: pressW,
      target: [122, 396 - standP * 18],
      bendSign: 1,
      gesture: pressW > 0.35 ? 'open' : 'relaxed',
      forceFront: pressW > 0.25
    };
    armR = {
      ikMix: pressW,
      target: [194, 396 - standP * 18],
      bendSign: -1,
      gesture: pressW > 0.35 ? 'open' : 'relaxed',
      forceFront: pressW > 0.25
    };
    gazeX = lerp(-3.2, -1.5, smoothstep((t - 3.0) / 1.4));
  }

  // --- PHASE 3: REACH & GRASP GLASS (5.2 .. 9.0s) ---
  else if (t < 9.0) {
    overlapMode = 'turnLead';
    const shiftToTable = smoothstep((t - 5.25) / 0.72) * (1 - smoothstep((t - 8.15) / 0.85) * 0.55);
    const reachCurve = actingProgress(clamp((t - 5.55) / 1.90, 0, 1), {
      anticipation: 0.10,
      antEnd: 0.19,
      driveEnd: 0.86,
      overshoot: 0.02,
      settleFreq: 1.0,
      settleDecay: 5.5
    });
    const liftCurve = actingProgress(clamp((t - 7.52) / 1.35, 0, 1), {
      anticipation: 0.07,
      antEnd: 0.18,
      driveEnd: 0.72,
      overshoot: 0.08,
      settleFreq: 1.15,
      settleDecay: 4.8
    });

    footL = { lock: 1, pinX: 128, liftY: 0, roll: 0 };
    footR = { lock: 1, pinX: 186, liftY: 0, roll: shiftToTable * 0.12 };

    pelvisY = shiftToTable * 4;
    pelvisX = -shiftToTable * 16;
    weightBias = -shiftToTable * 0.68;
    lumbarBend = -shiftToTable * 0.12;
    chestBend = -shiftToTable * 0.10;
    neckBend = shiftToTable * 0.09;
    headNod = shiftToTable * 0.12;
    shoulderLiftL = -shiftToTable * 4;

    // Exact 2-bone Hand IK reaching from resting side -> anticipation pullback -> exact glassRig -> lift cleanly in FRONT of torso!
    const restHand = [104, 336];
    const antHand = [122, 326];
    const heldLiftHand = [72, 286]; // Clearly visible in front-left beside torso!
    const held = isGlassHeldAt(t);

    let targetL;
    if (!held) {
      const k = reachCurve;
      if (k < 0) {
        targetL = [lerp(restHand[0], antHand[0], -k / 0.10), lerp(restHand[1], antHand[1], -k / 0.10)];
      } else {
        const arcY = -Math.sin(Math.PI * clamp(k, 0, 1)) * 16;
        targetL = [
          lerp(restHand[0], glassRig[0], clamp(k, 0, 1)),
          lerp(restHand[1], glassRig[1], clamp(k, 0, 1)) + arcY
        ];
      }
    } else {
      const k = liftCurve;
      targetL = [
        lerp(glassRig[0], heldLiftHand[0], k),
        lerp(glassRig[1], heldLiftHand[1], k)
      ];
    }

    const reachMix = smoothstep((t - 5.4) / 0.4);
    armL = {
      ikMix: reachMix,
      target: targetL,
      bendSign: -1,
      gesture: held ? 'grip' : (t > 6.7 ? 'open' : 'relaxed'),
      prop: held ? 'glass' : null,
      propOpts: { tilt: held ? -0.05 * Math.sin(Math.PI * clamp((t - 7.5) / 1.2, 0, 1)) : 0, offsetX: -4, offsetY: -10 },
      forceFront: true // Always visible in front while reaching & lifting the glass!
    };

    // Counterbalance right arm drifts slightly back/outward for physical balance
    armR = {
      ikMix: 0.65 * shiftToTable,
      target: [208 + shiftToTable * 12, 344 - shiftToTable * 6],
      bendSign: 1,
      gesture: 'relaxed'
    };

    gazeX = -4.0;
    gazeY = 1.6 * (1 - clamp((t - 7.6) / 1.0, 0, 1));
  }

  // --- PHASE 4: CONTINUOUS TURN TOWARD CIWA (9.0 .. 12.2s) ---
  else if (t < 12.2) {
    overlapMode = 'turnLead';
    const u = clamp((t - 9.0) / 3.2, 0, 1);

    const stepU = clamp((t - 9.85) / 1.05, 0, 1);
    const stepBell = Math.pow(Math.sin(Math.PI * stepU), 2);
    const stepLift = stepBell * 18;
    const stepEase = smootherstep(stepU);
    const stepActive = stepU > 0.01 && stepU < 0.99;

    footL = { lock: 1, pinX: 128, liftY: 0, roll: 0 };
    footR = {
      lock: 1.0,
      allowLift: true,
      pinX: lerp(186, 194, stepEase),
      liftY: stepLift,
      roll: stepActive ? stepBell * 0.22 : 0
    };

    const pivotShift = stepBell;
    pelvisX = -8 * (1 - u) - pivotShift * 7 + u * 4;
    pelvisY = -Math.sin(Math.PI * stepU) * 3.5;
    weightBias = -0.36 * pivotShift;

    const turnVel = Math.sin(Math.PI * u);
    lumbarBend = 0.03 * turnVel;
    chestBend = 0.04 * turnVel;
    headTilt = -0.05 * Math.sin(Math.PI * clamp((t - 9.2) / 1.8, 0, 1));

    // Glass stays clearly visible in front of Japosai as it glides smoothly across toward Ciwa!
    const handX = lerp(72, 224, smootherstep(clamp((t - 9.25) / 2.45, 0, 1)));
    const handY = 288 - Math.sin(Math.PI * u) * 7;
    // Elbow stays consistently underneath the carrying forearm (bendSign = 1 for left arm carrying forward)
    armL = {
      ikMix: 1,
      target: [handX, handY],
      bendSign: 1,
      gesture: 'grip',
      prop: 'glass',
      propOpts: { tilt: 0.04 * turnVel, offsetX: lerp(-4, 6, smootherstep(u)), offsetY: -10 },
      forceFront: true
    };
    armR = { ikMix: 0, gesture: 'relaxed' };

    const midTurnDist = Math.abs(t - 10.35);
    if (midTurnDist < 0.11) {
      blink = smoothstep(1 - midTurnDist / 0.11);
    }
    gazeX = lerp(4.0, 2.2, smoothstep((t - 10.6) / 1.2));
    gazeY = 1.4;
  }

  // --- PHASE 5: LISTENS TO CIWA'S LIE (12.2 .. 16.0s) ---
  else if (t < 16.0) {
    const doubt = smoothstep((t - 13.6) / 1.8);

    footL = { lock: 1, pinX: 128, liftY: 0, roll: 0 };
    footR = { lock: 1, pinX: 194, liftY: 0, roll: 0 };

    pelvisX = lerp(4, -5, doubt);
    pelvisY = doubt * 2.5;
    weightBias = lerp(0.10, -0.28, doubt);
    lumbarBend = lerp(0.02, -0.04, doubt);
    chestBend = lerp(0.02, -0.03, doubt);
    headTilt = lerp(0.0, -0.06, doubt);

    // Glass held cleanly in front of chest (clear silhouette against room wall!)
    const pauseDip = Math.sin(t * 1.9) * 2.2;
    armL = {
      ikMix: 1,
      target: [224 - doubt * 6, 288 + doubt * 8 + pauseDip],
      bendSign: 1,
      gesture: 'grip',
      prop: 'glass',
      propOpts: { tilt: -0.03 * doubt, offsetX: 6, offsetY: -10 },
      forceFront: true
    };
    armR = { ikMix: 0, gesture: 'relaxed' };

    expression = doubt > 0.35 ? 'suspicious' : 'neutral';
    prevExpression = 'neutral';
    faceBlend = smoothstep((t - 13.6) / 0.9);
    squint = doubt * 0.28;
    browRaiseR = doubt * 0.55;
    gazeX = 2.6;
    gazeY = 1.8;
  }

  // --- PHASE 6: SILENT REACTION WITHOUT SPEAKING (16.0 .. 20.0s) ---
  else {
    const recoil = actingProgress(clamp((t - 16.40) / 1.15, 0, 1), {
      anticipation: 0.13,
      antEnd: 0.18,
      driveEnd: 0.56,
      overshoot: 0.20,
      settleFreq: 1.2,
      settleDecay: 4.2
    });
    const sigh = smoothstep((t - 17.65) / 1.15);
    const recoilPeak = recoil * (1 - sigh * 0.55);

    footL = { lock: 1, pinX: 128, liftY: 0, roll: 0 };
    footR = {
      lock: 1,
      pinX: 194,
      liftY: 0,
      roll: -0.18 * clamp(recoilPeak, 0, 1)
    };

    pelvisX = -5 - 14 * recoilPeak + sigh * 4;
    pelvisY = -4 * clamp(recoilPeak, 0, 1) + sigh * 8;
    weightBias = -0.30 - 0.48 * clamp(recoilPeak, 0, 1);
    lumbarBend = -0.04 - 0.11 * recoilPeak + sigh * 0.07;
    chestBend = -0.03 - 0.09 * recoilPeak + sigh * 0.08;
    neckBend = -0.07 * recoilPeak + sigh * 0.05;
    headTilt = -0.06 + 0.16 * recoilPeak - sigh * 0.20;
    headNod = -0.06 * recoilPeak + sigh * 0.13;
    squashY = 1 + 0.05 * clamp(recoilPeak, 0, 1) - sigh * 0.04;
    shoulderLiftL = -8 * clamp(recoilPeak, 0, 1) + sigh * 6;
    shoulderLiftR = -8 * clamp(recoilPeak, 0, 1) + sigh * 6;

    // Glass lowers cleanly in front silhouette while right hand makes silent "really?!" beat
    const glassDrop = smoothstep((t - 16.6) / 1.4);
    armL = {
      ikMix: 1,
      target: [218 - recoilPeak * 10, lerp(296, 330, glassDrop)],
      bendSign: 1,
      gesture: 'grip',
      prop: 'glass',
      propOpts: { tilt: -0.10 * recoilPeak, offsetX: 6, offsetY: -10 },
      forceFront: true
    };

    const palmBeat = Math.sin(Math.PI * clamp((t - 16.55) / 1.55, 0, 1));
    armR = {
      ikMix: clamp(palmBeat * 1.1, 0, 1),
      target: [236 + palmBeat * 14, 316 - palmBeat * 34],
      bendSign: 1,
      gesture: palmBeat > 0.25 ? 'open' : 'relaxed'
    };

    if (t < 16.5) {
      expression = 'suspicious';
      prevExpression = 'suspicious';
      squint = 0.28;
      browRaiseR = 0.65;
      if (Math.abs(t - 16.22) < 0.09) blink = smoothstep(1 - Math.abs(t - 16.22) / 0.09);
    } else if (t < 17.65) {
      expression = 'suspicious';
      prevExpression = 'shock';
      faceBlend = smoothstep((t - 16.5) / 0.55);
      squint = lerp(0.0, 0.35, faceBlend);
      browRaiseR = 0.95;
      browRaiseL = -0.2;
    } else {
      expression = 'deadpan';
      prevExpression = 'suspicious';
      faceBlend = smoothstep((t - 17.65) / 0.65);
      squint = 0.44;
      browRaiseR = 0.85;
      browRaiseL = -0.25;
      if (Math.abs(t - 18.85) < 0.14) blink = smoothstep(1 - Math.abs(t - 18.85) / 0.14);
    }
    gazeX = 3.0;
    gazeY = 1.8;
  }

  return {
    action: t < 1.8 ? 'sit' : t < 5.2 ? 'standUp' : 'idle',
    relYaw: yaw,
    pelvisX,
    pelvisY,
    pelvisTilt,
    weightBias,
    lumbarBend,
    chestBend,
    neckBend,
    headTilt,
    headNod,
    squashY,
    shoulderLiftL,
    shoulderLiftR,
    overlapMode,
    footDirectives: { left: footL, right: footR },
    armDirectives: { left: armL, right: armR },
    expression,
    prevExpression,
    faceBlend,
    speaking: false,
    forceClosedMouth: true, // Strictly silent reaction!
    gazeX,
    gazeY,
    squint,
    browRaiseL,
    browRaiseR,
    blink
  };
}

/**
 * Sample Ciwa's M2 Cartoon Performance Engine pose (expressive sly lie + nervous shrug).
 */
export function samplePerformanceCiwa(tau, skelC) {
  const t = clamp(tau, 0, SCENE_DURATION);
  const speaking = t >= 12.2 && t <= 16.0;
  let pelvisX = 0;
  let pelvisY = 0;
  let weightBias = 0;
  let lumbarBend = 0;
  let chestBend = 0;
  let headTilt = 0;
  let shoulderLiftL = 0;
  let shoulderLiftR = 0;
  let expression = 'smirk';
  let armL = { ikMix: 0, gesture: 'relaxed' };
  let armR = { ikMix: 0, gesture: 'relaxed' };

  const footL = { lock: 1, pinX: 136, liftY: 0, roll: 0 };
  const footR = { lock: 1, pinX: 184, liftY: 0, roll: 0 };

  if (t >= 9.0 && t < 12.2) {
    // Beckoning wave to get Japosai's attention
    const w = Math.sin(t * 7.8);
    const env = smoothstep((t - 9.0) / 0.4) * (1 - smoothstep((t - 11.4) / 0.6));
    pelvisX = -6 * env;
    lumbarBend = -0.08 * env;
    headTilt = 0.06 * env;
    armR = {
      ikMix: env,
      target: [108 + w * 14, 242 + Math.cos(t * 7.8) * 6],
      bendSign: -1,
      gesture: 'open'
    };
    expression = 'smirk';
  } else if (speaking) {
    // Expressive fast-talking sly lie with bouncy overlapping gestures & dreadlock swing!
    const g1 = Math.sin((t - 12.2) * 5.8);
    const g2 = Math.cos((t - 12.2) * 4.2);
    pelvisX = -10 + g1 * 6;
    pelvisY = Math.abs(g1) * 4;
    weightBias = -0.35 + g1 * 0.25;
    lumbarBend = -0.10 + g1 * 0.05;
    chestBend = -0.07 + g2 * 0.05;
    headTilt = 0.08 * g2;
    shoulderLiftL = -4 * Math.max(0, g1);
    shoulderLiftR = -4 * Math.max(0, -g1);

    armR = {
      ikMix: 1,
      target: [96 + g1 * 16, 296 - Math.abs(g1) * 26],
      bendSign: -1,
      gesture: 'talk'
    };
    armL = {
      ikMix: 0.85,
      target: [122 + g2 * 12, 316 - Math.max(0, g2) * 18],
      bendSign: -1,
      gesture: 'open'
    };
    expression = t < 14.8 ? 'happy' : 'smirk';
  } else if (t >= 16.0) {
    // Guilty nervous shrug as Japosai stares in silence
    const sh = actingProgress(clamp((t - 16.3) / 1.1, 0, 1), {
      anticipation: 0.08,
      antEnd: 0.20,
      driveEnd: 0.68,
      overshoot: 0.14
    });
    pelvisX = 6 * sh;
    lumbarBend = 0.05 * sh;
    headTilt = 0.12 * sh;
    shoulderLiftL = -10 * sh;
    shoulderLiftR = -10 * sh;
    armR = { ikMix: sh, target: [110, 314 - sh * 10], bendSign: -1, gesture: 'open' };
    armL = { ikMix: sh, target: [204, 316 - sh * 8], bendSign: 1, gesture: 'open' };
    expression = 'nervous';
  }

  return {
    action: speaking ? 'talk' : (t >= 16.0 ? 'shrug' : 'idle'),
    relYaw: -1.04,
    pelvisX,
    pelvisY,
    weightBias,
    lumbarBend,
    chestBend,
    headTilt,
    shoulderLiftL,
    shoulderLiftR,
    footDirectives: { left: footL, right: footR },
    armDirectives: { left: armL, right: armR },
    expression,
    speaking,
    cueText: speaking ? CIWA_LIE_TEXT : '',
    cueElapsed: speaking ? t - 12.2 : 0,
    cueDuration: 3.8,
    gazeX: -3.2,
    gazeY: -2.2 // Short Ciwa looks UP at taller Japosai!
  };
}

/**
 * Create a complete reusable A/B/C comparator renderer.
 * Draws all 3 engines side-by-side or individually with identical stage, palette,
 * camera, timing, and optional kinematic debug overlay (for visual verification).
 */
export function createComparatorRenderer() {
  const projects = buildComparatorProjectJson();
  const jSpec = projects.v3Project.characters[0];
  const cSpec = projects.v3Project.characters[1];
  const skelJ = computeSkeleton(jSpec, 0);
  const skelC = computeSkeleton(cSpec, 1);
  const drawScaleJ = STAGE.baseScale * getActorWorldScale(jSpec);
  const drawScaleC = STAGE.baseScale * getActorWorldScale(cSpec);
  const palette = projects.v3Project.palette;

  function renderPanel(ctx, engineKey, t, opts = {}) {
    const { offsetX = 0, offsetY = 0, showDebug = false } = opts;
    const clampedT = clamp(t, 0, SCENE_DURATION);
    let telemetry = null;

    ctx.save();
    ctx.beginPath();
    ctx.rect(offsetX, offsetY, PANEL_W, PANEL_H);
    ctx.clip();
    ctx.translate(offsetX, offsetY);

    // 1. Identical backdrop, floor, chair, and side table
    drawSharedStageBackdrop(ctx, palette);

    // 2. Table glass (visible on table until exact grasp/lift frame t = 7.45s)
    if (!isGlassHeldAt(clampedT)) {
      drawTableGlass(ctx, STAGE.glassRestStage, palette.ink);
    }

    // Ground shadows (subtle contact ellipse identical across A/B/C)
    const drawGroundShadow = (x, w) => {
      ctx.save();
      ctx.fillStyle = 'rgba(32, 29, 49, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x, STAGE.groundY + 1, w, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawGroundShadow(STAGE.japosaiX, 46);
    drawGroundShadow(STAGE.ciwaX, 30);

    // 3. Draw Ciwa (right) & Japosai (left) using the selected engine!
    if (engineKey === 'v3' || engineKey === 'v4') {
      const ciwaDraw = productionModel(ctx, { ...cSpec, renderEngine: engineKey }, 1);
      const japDraw = productionModel(ctx, { ...jSpec, renderEngine: engineKey }, 0);

      // Ciwa
      ctx.save();
      ctx.translate(STAGE.ciwaX, STAGE.groundY);
      ctx.scale(drawScaleC, drawScaleC);
      ctx.translate(-160, -skelC.footY - 15);
      ciwaDraw(clampedT, 1, false, sampleLegacyCiwaPose(clampedT, engineKey));
      ctx.restore();

      // Japosai
      ctx.save();
      ctx.translate(STAGE.japosaiX, STAGE.groundY);
      ctx.scale(drawScaleJ, drawScaleJ);
      ctx.translate(-160, -skelJ.footY - 15);
      japDraw(clampedT, 1, false, sampleLegacyJaposaiPose(clampedT, engineKey));
      ctx.restore();

      telemetry = {
        engine: engineKey,
        t: clampedT,
        japosaiYaw: japosaiYawAt(clampedT),
        glassHeld: isGlassHeldAt(clampedT)
      };
    } else {
      // M2 Cartoon Performance Engine (explicit experimental config!)
      const perfCfg = projects.performanceProject;
      const ciwaEval = evaluatePerformanceActor(
        cSpec, 1, clampedT, (tau) => samplePerformanceCiwa(tau, skelC), perfCfg
      );
      const japEval = evaluatePerformanceActor(
        jSpec, 0, clampedT, (tau) => samplePerformanceJaposai(tau, skelJ, drawScaleJ), perfCfg
      );

      // Ciwa
      ctx.save();
      ctx.translate(STAGE.ciwaX, STAGE.groundY);
      ctx.scale(drawScaleC, drawScaleC);
      ctx.translate(-160, -skelC.footY - 15);
      renderPerformanceCharacter(ctx, cSpec, 1, ciwaEval.rig, ciwaEval.soft, ciwaEval.state);
      ctx.restore();

      // Japosai
      ctx.save();
      ctx.translate(STAGE.japosaiX, STAGE.groundY);
      ctx.scale(drawScaleJ, drawScaleJ);
      ctx.translate(-160, -skelJ.footY - 15);
      renderPerformanceCharacter(ctx, jSpec, 0, japEval.rig, japEval.soft, japEval.state);
      ctx.restore();

      // Compute exact stage-space telemetry for automated tests & optional debug overlay
      const handLStage = rigToStage(japEval.rig.arms.left.hand, STAGE.japosaiX, drawScaleJ, skelJ);
      const footLStage = rigToStage([japEval.rig.legs.left.foot.soleX, japEval.rig.legs.left.foot.soleY + 15], STAGE.japosaiX, drawScaleJ, skelJ);
      const footRStage = rigToStage([japEval.rig.legs.right.foot.soleX, japEval.rig.legs.right.foot.soleY + 15], STAGE.japosaiX, drawScaleJ, skelJ);
      const pelvisStage = rigToStage(japEval.rig.bones.pelvis.pos, STAGE.japosaiX, drawScaleJ, skelJ);
      const glassDist = Math.hypot(handLStage[0] - STAGE.glassRestStage[0], handLStage[1] - STAGE.glassRestStage[1]);

      telemetry = {
        engine: PERFORMANCE_ENGINE_ID,
        t: clampedT,
        japosaiYaw: japEval.rig.yaw,
        pelvisYaw: japEval.rig.pelvisYaw,
        chestYaw: japEval.rig.chestYaw,
        headYaw: japEval.rig.headYaw,
        glassHeld: isGlassHeldAt(clampedT),
        handLStage,
        glassRestStage: STAGE.glassRestStage,
        handToGlassDistPx: glassDist,
        footLStage,
        footRStage,
        pelvisStage,
        footLContact: japEval.rig.legs.left.foot.contactState,
        footRContact: japEval.rig.legs.right.foot.contactState,
        softHair: japEval.soft.hair,
        softCloth: japEval.soft.cloth,
        softChain: japEval.soft.accessory,
        japosaiSpeaking: japEval.state.speaking
      };

      if (showDebug) {
        drawRigDebugOverlay(ctx, japEval.rig, STAGE.japosaiX, drawScaleJ, skelJ);
      }
    }

    // 4. Shared speech bubble during Ciwa's lie (Phase 5)
    drawLieSpeechBubble(ctx, clampedT);

    // 5. Panel Badge & Phase Label
    const badgeMap = {
      v3: { title: 'A · V3 (PRODUCCIÓN)', color: '#f3bf72' },
      v4: { title: 'B · V4 (EXTREMIDADES)', color: '#7cc4ff' },
      perf: { title: 'C · M2 CARTOON PERFORMANCE', color: '#8df1d6' }
    };
    const b = badgeMap[engineKey] || badgeMap.perf;
    ctx.save();
    ctx.fillStyle = 'rgba(12, 23, 33, 0.88)';
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(12, 12, 238, 26, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = b.color;
    ctx.font = '700 11px Montserrat, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.title, 24, 25.5);

    // Bottom phase strip
    const phase = getPhaseAt(clampedT);
    ctx.fillStyle = 'rgba(12, 23, 33, 0.82)';
    ctx.fillRect(0, PANEL_H - 34, PANEL_W, 34);
    ctx.fillStyle = '#f8f4ea';
    ctx.font = '700 11.5px Montserrat, Arial, sans-serif';
    ctx.fillText(phase.label, 12, PANEL_H - 17);
    ctx.fillStyle = '#8df1d6';
    ctx.textAlign = 'right';
    ctx.fillText(`${clampedT.toFixed(2)}s / 20.00s`, PANEL_W - 12, PANEL_H - 17);
    ctx.restore();

    ctx.restore();
    return telemetry;
  }

  function renderABC(ctx, t, opts = {}) {
    ctx.clearRect(0, 0, PANEL_W * 3, PANEL_H);
    const tA = renderPanel(ctx, 'v3', t, { ...opts, offsetX: 0, offsetY: 0 });
    const tB = renderPanel(ctx, 'v4', t, { ...opts, offsetX: PANEL_W, offsetY: 0 });
    const tC = renderPanel(ctx, 'perf', t, { ...opts, offsetX: PANEL_W * 2, offsetY: 0 });

    // Panel dividers
    ctx.save();
    ctx.strokeStyle = '#1b3142';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PANEL_W, 0);
    ctx.lineTo(PANEL_W, PANEL_H);
    ctx.moveTo(PANEL_W * 2, 0);
    ctx.lineTo(PANEL_W * 2, PANEL_H);
    ctx.stroke();
    ctx.restore();

    return { v3: tA, v4: tB, perf: tC };
  }

  return { renderPanel, renderABC, projects, skelJ, skelC, drawScaleJ, drawScaleC };
}

function drawRigDebugOverlay(ctx, rig, actorX, drawScale, skel) {
  const pt = (p) => rigToStage(p, actorX, drawScale, skel);
  const pel = pt(rig.bones.pelvis.pos);
  const mid = pt(rig.bones.spineMid.pos);
  const col = pt(rig.bones.collar.pos);
  const hB = pt(rig.bones.headBase.pos);
  const hC = pt(rig.bones.head.pos);

  ctx.save();
  ctx.strokeStyle = '#00f5c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(...pel);
  ctx.lineTo(...mid);
  ctx.lineTo(...col);
  ctx.lineTo(...hB);
  ctx.lineTo(...hC);
  ctx.stroke();

  // Legs + feet contact pins
  for (const lg of [rig.legs.left, rig.legs.right]) {
    const hp = pt(lg.hip);
    const kn = pt(lg.knee);
    const an = pt(lg.ankle);
    ctx.strokeStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(...hp);
    ctx.lineTo(...kn);
    ctx.lineTo(...an);
    ctx.stroke();
    ctx.fillStyle = lg.foot.grounded ? '#3df29d' : '#ff6b6b';
    ctx.beginPath();
    ctx.arc(an[0], STAGE.groundY, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left arm IK chain + glass target reticle
  const aL = rig.arms.left;
  const sh = pt(aL.shoulder);
  const el = pt(aL.elbow);
  const ha = pt(aL.hand);
  ctx.strokeStyle = '#ff6bc9';
  ctx.beginPath();
  ctx.moveTo(...sh);
  ctx.lineTo(...el);
  ctx.lineTo(...ha);
  ctx.stroke();

  ctx.strokeStyle = '#ff6bc9';
  ctx.beginPath();
  ctx.arc(STAGE.glassRestStage[0], STAGE.glassRestStage[1], 7, 0, Math.PI * 2);
  ctx.stroke();

  for (const p of [pel, mid, col, hB, hC, sh, el, ha]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
