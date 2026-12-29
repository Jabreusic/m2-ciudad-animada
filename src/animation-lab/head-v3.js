// M2 Animation Laboratory — Faithful Decoupled V3 Head Renderer
// Reuses the exact approved V3 face, profile silhouette, 3-layer hair, ears, facial hair,
// eye shapes, styled lips, and 360° view geometry from character-face.js / character-v3.js,
// anchored directly to the procedural rig's head bone without altering production files.

import { sampleTextViseme } from '../character-v3.js';
import {
  buildHeadMetrics,
  buildFrontFacePath,
  buildProfileFacePath,
  drawEarShape,
  drawDoubleChin,
  drawNose,
  drawFaceDetails,
  drawExpandedFacialHair,
  drawStyledLips,
  drawHairBackLayer,
  drawHairSidesLayer,
  drawHairFrontLayer
} from '../character-face.js';
import { eyeMotion, mouthMotion } from '../face-motion.js';
import { anchorEarToContour } from './rig3d/head-v3-morphed.js';

const INK = '#201d31';
const CREAM = '#fff4db';
const GOLD = '#ffca53';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;

function mix(a, b, f) {
  const ch = [1, 3, 5].map((i) =>
    Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f)
  );
  return 'rgb(' + ch.join(',') + ')';
}

function resolveMood(expression, action) {
  if (expression && expression !== 'auto') return expression;
  if (action === 'panic') return 'terrified';
  if (action === 'dramaticGasp') return 'jawDrop';
  if (action === 'doubleTake') return 'shock';
  if (action === 'faint') return 'exhausted';
  if (action === 'eyebrowRaise') return 'suspicious';
  if (action === 'slowClap') return 'sarcastic';
  if (action === 'flex') return 'smirk';
  if (action === 'interrupt') return 'determined';
  if (action === 'laugh' || action === 'bellyLaugh') return 'laugh';
  if (['celebrate', 'dance', 'clap'].includes(action)) return 'happy';
  if (action === 'sad') return 'sad';
  if (action === 'facepalm') return 'tired';
  if (action === 'shrug') return 'confused';
  if (action === 'punch') return 'angry';
  return 'auto';
}

/**
 * Resolve signed 360° head yaw in radians into the exact approved V3 view parameters.
 * 0 = front, +PI/2 = facing right, -PI/2 = facing left, +/-PI = back.
 */
export function resolveV3HeadView(rawYaw) {
  const signedYaw = Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw));
  const absYaw = Math.abs(signedYaw);
  const isBack = absYaw > 2.72;
  const isBack34 = !isBack && absYaw > 1.92;
  const isProfile = !isBack && !isBack34 && absYaw > 1.22;
  const backYaw = isBack34 ? clamp((2.72 - absYaw) / (2.72 - 1.92), 0, 1) : 0;
  const yaw = isBack ? 0 : isBack34 ? lerp(0.25, 0.9, backYaw) : isProfile ? 1 : clamp(absYaw / 1.22, 0, 0.92);
  const mirror = !isBack && signedYaw < 0;
  const view = isBack ? 'back' : isBack34 ? 'back34' : isProfile ? 'profile' : 'front';
  return { signedYaw, absYaw, isBack, isBack34, isProfile, backYaw, yaw, mirror, view };
}

/**
 * Draw the approved V3 head anchored to `rig.bones.head` with exact V3 silhouettes,
 * 3-layer hair, facial hair, eye shapes, styled lips, soft hair sway, expressive brows,
 * and optional real audio-envelope/ZCR visemes.
 */
export function drawV3Head(c, spec, index, rig, soft, state = {}) {
  const skel = rig.skel;
  const face = skel.face;
  const headM = buildHeadMetrics(face, skel);
  const headScaleX = headM.rx / 61;

  const {
    skin = '#cf8e66',
    hair = '#231c26',
    style = 'short',
    facialHair = 'none',
    headwear = 'none',
    eyewear = 'none',
    earrings = false,
    freckles = false
  } = spec;

  const isKid = skel.isKid;
  const isElder = skel.isElder;
  const isFemale = skel.isFemale;
  const isMale = !isFemale && !isKid;
  const hasCap = headwear === 'cap' || headwear === 'propeller';
  const hasHijab = headwear === 'hijab';

  const shade = mix(skin, '#580e2a', 0.28);
  const skinFar = mix(skin, INK, 0.14);
  const shine = mix(hair, CREAM, 0.22);

  const t = state.t ?? 0;
  const hBone = rig.bones.head;
  const v = resolveV3HeadView(state.headYawOverride ?? hBone.yaw);
  const mirrorSign = v.mirror ? -1 : 1;

  const hairSway = clamp((soft?.hair?.x ?? 0) * 0.55 * mirrorSign, -10, 10);
  const pitch = clamp(hBone.nod || 0, -0.75, 0.95);
  const pitchY = clamp(pitch * 11, -7.5, 8.5);
  const blink = clamp(state.blink ?? 0, 0, 1);

  const act = state.action || 'idle';
  const speaking = !!state.speaking;
  const toMood = resolveMood(state.expression, act);
  const fromMood = resolveMood(state.prevExpression || state.expression, act);
  const faceTr = {
    from: { mood: fromMood, action: act, speaking },
    to: { mood: toMood, action: act, speaking },
    u: clamp(state.faceBlend ?? 1, 0, 1)
  };
  const mood = faceTr.u < 0.5 ? faceTr.from.mood : faceTr.to.mood;

  const paint = (p, fill, stroke = INK, w = 5) => {
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p); }
  };
  const path = (d, fill, stroke = INK, w = 5) => paint(new Path2D(d), fill, stroke, w);
  const oval = (x, y, rx, ry, fill, stroke = null, w = 4.5, rot = 0) => {
    const p = new Path2D();
    p.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2);
    paint(p, fill, stroke, w);
  };
  const line = (a, b, w, col) => {
    c.beginPath(); c.moveTo(...a); c.lineTo(...b);
    c.lineWidth = w; c.strokeStyle = col; c.stroke();
  };
  const drawH = { c, paint, path, oval, line };

  const eyelid = (eye, bl) => {
    eye.height *= 1 - bl;
    eye.closed = Math.max(bl, eye.closed);
  };
  const clipIris = (rx, ry) => {
    c.save(); c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.clip();
  };
  const browCurve = (eye, w, boost = 0) => {
    const bs = face.browShape || 'natural';
    const baseW = (isMale || isElder ? 5.6 : 4.3) * (face.browThickness || 1);
    const bw = bs === 'thin' ? baseW * 0.65 : bs === 'thick' || bs === 'bushy' ? baseW * 1.32 : baseW;
    const col = bs === 'bushy' || isElder ? hair : INK;
    path(`M${-w} ${eye.inner - boost * 6} Q0 ${eye.arc - boost * 9} ${w} ${eye.outer - boost * 4}`, null, col, bw);
    if (bs === 'bushy') {
      path(`M${-w * 0.85} ${eye.inner - 2 - boost * 6} Q0 ${eye.arc - 2.5 - boost * 9} ${w * 0.85} ${eye.outer - 2 - boost * 4}`, null, INK, 2);
    }
  };

  const drawMouth = (profile, yaw) => {
    let realMouth = null;
    let vis = null;
    if (speaking && state.cueText) {
      const tv = sampleTextViseme(state.cueText, state.cueElapsed ?? 0, state.cueDuration ?? 3, mood, index);
      if (tv) {
        realMouth = tv.open;
        vis = tv.viseme;
      }
      if (state.audioLevel != null) {
        if (state.audioLevel < 0.055) {
          realMouth = 0;
          vis = 'closed';
        } else {
          realMouth = clamp(state.audioLevel * (0.58 + 0.52 * (realMouth ?? 0.65)), 0, 1);
          if ((state.audioZcr ?? 0) > 0.16 && vis === 'A') vis = 'E';
        }
      }
    } else if (state.forceClosedMouth) {
      realMouth = 0;
      vis = 'closed';
    }
    const voice = speaking ? Math.abs(Math.sin(t * 12.4 + index * 1.9) * Math.cos(t * 4.1 + index)) : 0;
    const mouthVals = mouthMotion(faceTr.from, faceTr.to, faceTr.u, voice, face);
    drawStyledLips(drawH, {
      profile, yaw, face, skin, mix, ink: INK, cream: CREAM, mood, mouthVals, realMouth, viseme: vis
    });
  };

  c.save();
  c.translate(hBone.pos[0], hBone.pos[1]);
  c.rotate(hBone.rot);
  if (skel.headScale !== 1) c.scale(skel.headScale, skel.headScale);
  if (v.mirror) c.scale(-1, 1);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  const localGazeX = (state.gazeX ?? 0) * mirrorSign;
  const localGazeY = state.gazeY ?? 0;
  const squint = state.squint ?? 0;
  // Map screen-left/right brow boosts into mirrored local coordinates
  const browForLocalSide = (s) => (s * mirrorSign > 0 ? (state.browRaiseR ?? 0) : (state.browRaiseL ?? 0));

  if (v.isBack) {
    // --- EXACT V3 BACK VIEW (with contour-anchored ears so small/pear heads never detach!) ---
    const rx = headM.rx + 6, ry = (headM.botY - headM.topY) * 0.54;
    const earY = 15 + pitchY * 0.45;
    if (!hasHijab) {
      for (const s of [-1, 1]) {
        const dy = (earY - (-4)) / Math.max(1, ry);
        const edgeX = s * rx * Math.sqrt(Math.max(0.18, 1 - Math.min(0.82, dy * dy)));
        const ex = anchorEarToContour(s * (headM.cheekHalf + 2), s, edgeX, face, 1);
        drawEarShape(drawH, ex, earY, s, face, skin, shade, INK, earrings, GOLD);
      }
    }
    oval(0, -4, rx, ry, style === 'bald' ? skin : hair, INK, 6);
    if (style === 'monkBald') {
      // Exact monkBald rear crown dome with hair wrapping lower back/sides
      c.save();
      c.beginPath(); c.ellipse(0, -4, rx, ry, 0, 0, Math.PI * 2); c.clip();
      oval(0, headM.topY + 12, rx * 0.82, ry * 0.66, skin);
      c.restore();
      oval(0, -4, rx, ry, null, INK, 6);
    }
    const nw = clamp(skel.neckWidth * 1.45, 26, 56);
    path(
      `M${-nw} ${headM.botY - 20 + pitchY * 0.35} Q0 ${headM.botY - 6 + pitchY * 0.35} ${nw} ${headM.botY - 20 + pitchY * 0.35} ` +
      `L${nw * 0.92} ${headM.botY - 2 + pitchY * 0.35} Q0 ${headM.botY + 10 + pitchY * 0.35} ${-nw * 0.92} ${headM.botY - 2 + pitchY * 0.35}Z`,
      skin, INK, 5
    );
    if (style !== 'monkBald') {
      drawHairBackLayer(drawH, 'back', headM, 0, 0, hairSway, spec, hair, shine, INK, GOLD, hasHijab);
    }
  } else if (v.isBack34) {
    // --- EXACT V3 BACK 3/4 VIEW ---
    const backYaw = v.backYaw;
    const cheekX = lerp(-16, 6, backYaw);
    const skullX = lerp(-2, -10, backYaw);
    const earX = lerp(-headM.cheekHalf, -headM.cheekHalf * 0.68, backYaw);
    const rx = headM.rx + 3, ry = (headM.botY - headM.topY) * 0.53;
    c.save(); c.translate(cheekX, pitchY * 0.35);
    path(
      `M18 ${headM.topY + 24} Q${headM.cheekHalf - 4} ${headM.topY + 22} ${headM.cheekHalf} 2 ` +
      `Q${headM.cheekHalf} 24 ${headM.cheekHalf + 5} 30 Q${headM.cheekHalf - 4} 36 ${headM.jawHalf + 6} 46 ` +
      `Q${headM.jawHalf} ${headM.botY - 4} 16 ${headM.botY - 2} L-10 ${headM.botY - 14}Z`,
      skinFar, INK, 5
    );
    c.restore();
    const nw = clamp(skel.neckWidth * 1.2, 24, 48);
    path(
      `M${-nw} ${headM.botY - 20 + pitchY * 0.3} Q0 ${headM.botY - 6 + pitchY * 0.3} ${nw} ${headM.botY - 20 + pitchY * 0.3} ` +
      `L${nw * 0.9} ${headM.botY - 2 + pitchY * 0.3} Q0 ${headM.botY + 8 + pitchY * 0.3} ${-nw * 0.9} ${headM.botY - 2 + pitchY * 0.3}Z`,
      skin, INK, 5
    );
    oval(skullX, -8, rx, ry, style === 'bald' ? skin : hair, INK, 6);
    if (style === 'monkBald') {
      c.save();
      c.beginPath(); c.ellipse(skullX, -8, rx, ry, 0, 0, Math.PI * 2); c.clip();
      oval(skullX + 6, headM.topY + 12, rx * 0.80, ry * 0.62, skin);
      c.restore();
      oval(skullX, -8, rx, ry, null, INK, 6);
    } else {
      drawHairBackLayer(drawH, 'back34', headM, 0, backYaw, hairSway, spec, hair, shine, INK, GOLD, hasHijab);
    }
    if (!hasHijab) {
      drawEarShape(drawH, earX, 18 + pitchY * 0.4, -1, face, skin, shade, INK, earrings, GOLD, 0.88);
    }
  } else if (v.isProfile) {
    // --- EXACT V3 TRUE SIDE PROFILE (nose, lips, chin & jaw ARE the silhouette!) ---
    drawHairBackLayer(drawH, 'profile', headM, 1, 0, hairSway, spec, hair, shine, INK, GOLD, hasHijab);
    oval(-8, -12, headM.rx, Math.max(58, (headM.botY - headM.topY) * 0.5), style === 'bald' ? skin : hair, INK, 6);
    drawDoubleChin(drawH, 'profile', headM, 1, face, skin, shade, INK);
    const faceOutline = buildProfileFacePath(headM, face);
    path(faceOutline, shade, INK, 5);
    c.save(); c.clip(new Path2D(faceOutline));
    oval(4, -4, headM.rx * 0.96, (headM.botY - headM.topY) * 0.52, skin);
    oval(30, 30, 11, 6, mix(skin, '#ff6250', 0.32 + (face.cheekFullness || 0) * 0.14));
    c.restore();
    path(faceOutline, null, INK, 5);
    drawHairSidesLayer(drawH, 'profile', headM, 1, spec, hair, skin, mix, INK, GOLD, hasCap, hasHijab, headwear);
    drawHairFrontLayer(drawH, 'profile', headM, 1, spec, hair, shine, skin, mix, INK, hasCap, hasHijab, headwear);
    if (!hasHijab) {
      drawEarShape(drawH, -22, 16, -1, face, skin, shade, INK, earrings, GOLD);
    }
    drawExpandedFacialHair(drawH, 'profile', headM, 1, 0, facialHair, hair, INK, isKid);
    drawNose(drawH, 'profile', 1, face, skin, shade, INK);
    drawFaceDetails(drawH, 'profile', headM, 1, face, skin, shade, INK, mix, freckles, isElder);

    const isTerrified = mood === 'terrified', isPossessed = mood === 'possessed', isCreepy = mood === 'creepy';
    const isLaugh = mood === 'laugh', isWink = mood === 'wink', isStarstruck = mood === 'starstruck';
    if (pitch < -0.16) path('M6 60 Q28 73 48 60', null, shade, 4);
    const eye = eyeMotion(faceTr.from, faceTr.to, faceTr.u, true, 1, face);
    if (eye.blush) oval(30, 30 + pitchY * 0.5, 14, 8, mix(skin, '#ff4d5a', 0.52 * eye.blush));
    c.save(); c.translate(36 * clamp(headScaleX, 0.9, 1.12), 12 + pitchY);
    if (face.eyeTilt) c.rotate(face.eyeTilt * 0.6);
    if (!isPossessed && !isTerrified) eyelid(eye, blink);
    if (eye.closed > 0.87) {
      path(isLaugh || isWink ? 'M-9 2 Q1 -7 10 2' : 'M-8 1 Q1 5 9 1', null, INK, 5);
    } else {
      const eyeS = (isKid ? 1.22 : 1) * (face.eyeSize || 1) * (eye.pop ? 1.24 : 1);
      const eyeRx = (face.eyeShape === 'almond' || face.eyeShape === 'sharp' ? 10.5 : 9.5) * eyeS;
      const eyeRy = Math.max(2, eye.height * 0.96 * eyeS);
      oval(0, 0, eyeRx, eyeRy, '#fffcf4', INK, 3);
      clipIris(eyeRx, eyeRy);
      const py = eye.gaze * 0.9 + localGazeY;
      const jit = isTerrified || eye.pop ? Math.sin(t * 38) * 1.5 : 0;
      const irisCol = face.eyeColor || INK;
      oval(3.2 + jit + clamp(localGazeX * 0.35, -2.5, 2.5), py, eye.pupil * 0.78 * eyeS, Math.min(eye.iris, eye.height * 0.85) * eyeS, irisCol);
      if (face.eyeColor) oval(3.6 + jit + clamp(localGazeX * 0.35, -2.5, 2.5), py, eye.pupil * 0.44 * eyeS, Math.min(eye.iris, eye.height * 0.85) * 0.55 * eyeS, INK);
      if (isStarstruck) path('M3 -6 L5 -1 10 -1 6 2 8 7 3 4 -2 7 0 2 -4 -1 1 -1Z', '#ffe45e', INK, 1.4);
      else if (!isTerrified && !isCreepy) oval(1.5, py - 3.5, 2.5, 2.5, 'white');
      c.restore();
      const lidAmt = clamp(eye.lid + squint, 0, 0.85);
      if (lidAmt > 0.06) {
        const lidY = lerp(-eyeRy * 0.9, -eyeRy * 0.12, lidAmt);
        c.save(); c.beginPath(); c.ellipse(0, 0, eyeRx + 1, eyeRy + 1, 0, 0, Math.PI * 2); c.clip();
        path(`M${-eyeRx - 2} ${lidY} H${eyeRx + 2} V${-eyeRy - 4} H${-eyeRx - 2}Z`, skin, null);
        line([-eyeRx, lidY], [eyeRx, lidY], 3.2, INK);
        c.restore();
      }
      if (isFemale) { line([-8, -8], [-14, -12], 4, INK); line([-9, -3], [-14, -5], 3, INK); }
    }
    browCurve(eye, 10, browForLocalSide(-1));
    c.restore();

    c.save(); c.translate(0, pitchY * 0.6);
    drawMouth(true, 0);
    c.restore();
  } else {
    // --- EXACT V3 FRONT TO 3/4 VIEW (yaw in [0, 0.92]) ---
    const yaw = v.yaw;
    const shift = yaw * 28;
    const celebrate = act === 'celebrate';
    drawHairBackLayer(drawH, 'front', headM, yaw, 0, hairSway, spec, hair, shine, INK, GOLD, hasHijab);
    oval(-yaw * 4, -10, headM.rx + 8 - yaw * 4, (headM.botY - headM.topY) * 0.53, style === 'bald' ? skin : hair, INK, 6);
    if (!hasHijab) {
      if (yaw < 0.72) {
        const ex = headM.cheekHalf + 2 - yaw * 14, er = 1 - yaw * 0.38;
        drawEarShape(drawH, ex, 16, 1, face, skinFar, shade, INK, earrings, GOLD, er);
      }
      const nearEx = -(headM.cheekHalf + 2) + yaw * 18;
      drawEarShape(drawH, nearEx, 16, -1, face, skin, shade, INK, earrings, GOLD, 1);
    }
    drawDoubleChin(drawH, 'front', headM, yaw, face, skin, shade, INK);

    const faceOutline = buildFrontFacePath(headM, yaw, face);
    path(faceOutline, shade);
    c.save(); c.clip(new Path2D(faceOutline));
    oval(-8 + yaw * 10, -2, headM.cheekHalf * 1.04, (headM.botY - headM.topY) * 0.52, skin);
    for (const side of [-1, 1]) {
      const bx = side * (headM.cheekHalf * 0.68) + shift * (side > 0 ? 0.55 : 0.85);
      oval(bx, 29, (isKid ? 14 : 12) * (side > 0 ? 1 - yaw * 0.22 : 1), isKid ? 7.5 : 6, mix(skin, '#ff6250', isKid ? 0.48 : 0.26 + (face.cheekFullness || 0) * 0.14));
    }
    c.restore();
    path(faceOutline, null);

    drawHairSidesLayer(drawH, 'front', headM, yaw, spec, hair, skin, mix, INK, GOLD, hasCap, hasHijab, headwear);
    drawHairFrontLayer(drawH, 'front', headM, yaw, spec, hair, shine, skin, mix, INK, hasCap, hasHijab, headwear);
    drawExpandedFacialHair(drawH, 'front', headM, yaw, shift, facialHair, hair, INK, isKid);

    const isTerrified = mood === 'terrified', isPossessed = mood === 'possessed', isCreepy = mood === 'creepy';
    const isLaugh = mood === 'laugh', isWink = mood === 'wink', isInLove = mood === 'inLove', isStarstruck = mood === 'starstruck';
    if (pitch < -0.16) {
      path(`M${-24 + shift * 0.5} ${headM.botY - 8} Q${shift * 0.5} ${headM.botY + 4} ${24 + shift * 0.5} ${headM.botY - 8}`, null, shade, 4);
    }
    c.save(); c.translate(shift, pitchY);
    const baseEye = eyeMotion(faceTr.from, faceTr.to, faceTr.u, false, 1, face);
    if (baseEye.blush) {
      for (const side of [-1, 1]) oval(side * 36, 28, 15, 8, mix(skin, '#ff4d5a', 0.52 * baseEye.blush));
    }
    drawFaceDetails(drawH, 'front', headM, yaw, face, skin, shade, INK, mix, freckles, isElder);
    const lookX = clamp(yaw * 4.2 + localGazeX, -6.5, 6.5);
    const lookY = clamp(baseEye.gaze + localGazeY, -5.5, 5.5);
    const esp = face.eyeSpacing || 1;
    for (const side of [-1, 1]) {
      const eye = side === 1 ? baseEye : eyeMotion(faceTr.from, faceTr.to, faceTr.u, false, side, face);
      const far = side > 0 && yaw > 0.15;
      const ex = side * (far ? 26 * esp - yaw * 7 : 26 * esp - yaw * 2);
      const scaleX = far ? 1 - yaw * 0.26 : 1;
      c.save(); c.translate(ex, 13); c.scale(scaleX, 1);
      if (face.eyeTilt) c.rotate(-side * face.eyeTilt);
      if (!isPossessed && !isTerrified) eyelid(eye, blink);
      if (eye.closed > 0.87) {
        path(isLaugh || celebrate || isWink ? 'M-10 2 Q0 -7 10 2' : 'M-10 1 Q0 6 10 1', null, INK, 5);
      } else if (isInLove) {
        oval(0, 0, 12, 14, '#fffcf4', INK, 3);
        path('M0 8 C-11 -2 -11 -11 0 -5 C11 -11 11 -2 0 8Z', '#ff4d84', INK, 2);
        oval(-3, -3, 2.2, 2.2, '#ffffff');
      } else {
        const eyeS = (isKid ? 1.22 : 1) * (face.eyeSize || 1) * (eye.pop ? 1.26 : 1);
        const eyeRx = (face.eyeShape === 'almond' || face.eyeShape === 'sharp' || face.eyeShape === 'hooded' ? 13.2 : 12) * eyeS;
        const eyeRy = Math.max(2, eye.height * eyeS);
        if (face.eyeShape === 'sharp') {
          path(`M${-eyeRx} 2 Q0 ${-eyeRy * 1.15} ${eyeRx} ${-eyeRy * 0.3} Q${eyeRx * 0.4} ${eyeRy * 1.05} ${-eyeRx} 2Z`, '#fffcf4', INK, 3);
          c.save(); c.clip(new Path2D(`M${-eyeRx} 2 Q0 ${-eyeRy * 1.15} ${eyeRx} ${-eyeRy * 0.3} Q${eyeRx * 0.4} ${eyeRy * 1.05} ${-eyeRx} 2Z`));
        } else {
          oval(0, 0, eyeRx, eyeRy, '#fffcf4', INK, 3);
          clipIris(eyeRx, eyeRy);
        }
        const jit = isTerrified || eye.pop ? Math.sin(t * 38 + side) * 1.6 : 0;
        const pr = eye.pupil * eyeS;
        const irisCol = face.eyeColor || INK;
        const irisH = Math.min(eye.iris, eye.height * 0.85) * eyeS;
        oval(lookX + jit, 1 + lookY, pr, irisH, irisCol);
        if (face.eyeColor) oval(lookX + jit, 1 + lookY, pr * 0.52, irisH * 0.58, INK);
        if (isStarstruck) {
          path(`M${lookX} ${lookY - 7} L${lookX + 2.4} ${lookY - 1.5} ${lookX + 8} ${lookY - 1.5} ${lookX + 3.5} ${lookY + 2} ${lookX + 5.5} ${lookY + 7.5} ${lookX} ${lookY + 4} ${lookX - 5.5} ${lookY + 7.5} ${lookX - 3.5} ${lookY + 2} ${lookX - 8} ${lookY - 1.5} ${lookX - 2.4} ${lookY - 1.5}Z`, '#ffe45e', INK, 1.4);
        } else if (!isTerrified && !isCreepy) {
          oval(lookX - 2.2, lookY - 3.8, 2.9, 2.9, 'white');
          if (isKid) oval(lookX + 3.4, lookY + 3.2, 1.8, 1.8, 'white');
        }
        c.restore();
        const lidAmt = clamp(eye.lid + squint, 0, 0.85);
        if (lidAmt > 0.06) {
          const lidY = lerp(-eyeRy * 0.92, -eyeRy * 0.12, lidAmt);
          c.save(); c.beginPath(); c.ellipse(0, 0, eyeRx + 1, eyeRy + 1, 0, 0, Math.PI * 2); c.clip();
          path(`M${-eyeRx - 2} ${lidY} H${eyeRx + 2} V${-eyeRy - 4} H${-eyeRx - 2}Z`, skin, null);
          line([-eyeRx, lidY], [eyeRx, lidY], 3.2, INK);
          c.restore();
          if (face.eyeShape === 'hooded') {
            path(`M${-eyeRx * 0.85} ${lidY - 3.2} Q0 ${lidY - 5.5} ${eyeRx * 0.85} ${lidY - 2.8}`, null, shade, 2);
          }
        }
        if (isFemale) { line([side * 10, -7], [side * 16, -11], 4, INK); line([side * 11, -2], [side * 16, -4], 3, INK); }
      }
      c.scale(side, 1);
      browCurve(eye, 11.5, browForLocalSide(side));
      c.restore();
    }
    if (face.browShape === 'unibrow') {
      path(`M${-16 * esp} ${13 + baseEye.inner} Q0 ${13 + baseEye.inner + 2} ${16 * esp} ${13 + baseEye.inner}`, null, INK, 5.2 * (face.browThickness || 1));
    }
    drawNose(drawH, 'front', yaw, face, skin, shade, INK);
    drawMouth(false, yaw);
    c.restore();
  }

  c.restore();
}
