import {tweenLayer} from './layer-contour.js';
// M2 Animation Laboratory — Calibrated V3 Homologated Vector Head Governed by Invisible 3D Proxy
//
// Core principle (per Jabreu/Jonah review):
//   - The invisible 3D head proxy governs spatial rotation (yaw/pitch/roll), depth, and occlusion.
//   - The visible 2D cartoon art uses the APPROVED V3 vector paths from character-face.js
//     (buildFrontFacePath, buildProfileFacePath, drawEarShape, drawNose, drawStyledLips,
//      drawFaceDetails, drawExpandedFacialHair, drawHair*Layer) — NEVER redrawing the head
//     from the raw triangulated 3D proxy mesh!
//   - At key angles (0°, ±30°, ±60°, ±90°, ±120°, 180°), the drawing matches approved V3
//     proportions, jaw, eyes, ears, nose/lip profile silhouette, and hairstyles pixel-for-pixel.
//   - Between contiguous views (56°↔86° and 94°↔118°), homologated landmark-aligned vector
//     contours and feature anchors interpolate smoothly frame-by-frame with depth clipping
//     and 3D-proxy occlusion (zero alpha face ghosts, zero popping, zero identity loss!).

import { Vector3 as V, Quaternion, Euler } from '../../../vendor/three.module.js';
import { sampleTextViseme, resolveHairLayers } from '../../character-v3.js';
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
} from '../../character-face.js';
import { eyeMotion, mouthMotion } from '../../face-motion.js';
import { homologateClosedContour, morphContours, contourToPath2D } from './vector-morph.js';

const INK = '#201d31';
const CREAM = '#fff4db';
const GOLD = '#ffca53';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smoothstep = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

function parseRgb(col) {
  if (col[0] === '#') return [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16));
  const m = col.match(/\d+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [0, 0, 0];
}
function mix(a, b, f) {
  const ca = parseRgb(a), cb = parseRgb(b);
  const ch = [0, 1, 2].map((i) => Math.round(ca[i] * (1 - f) + cb[i] * f));
  return 'rgb(' + ch.join(',') + ')';
}

/**
 * Clamp an ear X anchor against the actual head/skull contour edge at ear height so ears NEVER
 * float detached on wide-cheek / pear / small-ear presets (e.g., Cara Demo 104/105/42, Japosai 180°)
 * while leaving already-attached V3 ears 100% unchanged!
 */
export function anchorEarToContour(rawX, side, contourEdgeX, face, scaleX = 1) {
  const es = face.earSize || 1;
  const shape = face.earShape || 'normal';
  const erx = (shape === 'small' ? 8.5 : shape === 'protruding' ? 17 : shape === 'round' ? 14.5 : 13) * es * scaleX;
  const tuckX = shape === 'small' ? -side * 5 : shape === 'pointed' ? side * 3 : 0;
  const embed = Math.max(3.5, erx * 0.42);
  if (side > 0) {
    const maxRaw = contourEdgeX - embed + erx - tuckX;
    return Math.min(rawX, maxRaw);
  }
  const minRaw = contourEdgeX + embed - erx - tuckX;
  return Math.max(rawX, minRaw);
}

function ellipseEdgeX(cx, cy, rx, ry, y, side) {
  const dy = (y - cy) / Math.max(1, ry);
  return cx + side * rx * Math.sqrt(Math.max(0.18, 1 - Math.min(0.82, dy * dy)));
}

function frontFaceEdgeX(headM, yaw, face, side) {
  const cb = (face.cheekbones || 0) * 6;
  const rxS = side > 0 ? headM.templeHalf + yaw * 2 : headM.templeHalf - yaw * 5;
  const chS = (side > 0 ? headM.cheekHalf + yaw * 3 : headM.cheekHalf - yaw * 6) + cb * 0.72;
  const jS = side > 0 ? headM.jawHalf + yaw * 5 : headM.jawHalf - yaw * 4;
  return side * (0.125 * rxS + 0.75 * chS + 0.125 * jS);
}

/**
 * Convert a projected 3D ear landmark (screen space) into the mirrored head-local 2D drawing frame
 * WITHOUT double mirroring. Falls back to exact 3D quaternion evaluation of proxy.landmarks when
 * evalHead.landmarks is omitted (e.g., episode-adapter / chapter-acting).
 *
 * Returns { near, far } in head-local coords (+X = nose/cheek side, -X = occiput/back side):
 *   - near: the ear on the camera-facing side of the head (earL for +yaw, earR for -yaw)
 *   - far:  the ear on the opposite side of the head (earR for +yaw, earL for -yaw)
 */
export function resolveProjectedEarsLocal(evalHead, v, drawScale) {
  const { proxy, params, centerProj, landmarks: lm } = evalHead;
  const mirrorSign = v.mirror ? -1 : 1;
  const roll = params.roll || 0;
  const cosR = Math.cos(-roll), sinR = Math.sin(-roll);
  const invScale = 1 / Math.max(1e-4, drawScale);

  const projectOne = (key) => {
    const l = lm?.[key];
    if (l && l.proj && l.normal) {
      const dx = l.proj.x - centerProj.x;
      const dy = l.proj.y - centerProj.y;
      // Undo roll, divide by drawScale, and multiply by mirrorSign ONCE so canvas c.scale(drawScale*mirrorSign, drawScale)
      // places the ear at the EXACT 3D projected screen X without double mirroring!
      const rx = dx * cosR - dy * sinR;
      const ry = dx * sinR + dy * cosR;
      return {
        key,
        localX: rx * invScale * mirrorSign,
        localY: ry * invScale,
        normalZ: l.normal.z,
        occluded: !!l.occluded,
        visible: !!l.visible,
        screenX: l.proj.x
      };
    }
    // Exact 3D quaternion fallback when called without pre-evaluated landmarks
    const def = proxy?.landmarks?.[key];
    if (!def) return null;
    const q = new Quaternion().setFromEuler(new Euler(params.pitch || 0, params.yaw || 0, -roll, 'YXZ'));
    const wp = def.pos.clone().applyQuaternion(q);
    const wn = def.normal.clone().applyQuaternion(q).normalize();
    const dx = wp.x, dy = -wp.y;
    const rx = dx * cosR - dy * sinR;
    const ry = dx * sinR + dy * cosR;
    const occluded = wn.z < -0.18;
    return {
      key,
      localX: rx * mirrorSign,
      localY: ry,
      normalZ: wn.z,
      occluded,
      visible: !occluded && wn.z > -0.05,
      screenX: (centerProj?.x || 0) + wp.x * drawScale
    };
  };

  const eL = projectOne('earL');
  const eR = projectOne('earR');
  // For +yaw (mirror=false, facing right): earL (theta=-100°) is the camera-facing near ear; earR is far.
  // For -yaw (mirror=true, facing left):  earR (theta=+100°) is the camera-facing near ear; earL is far.
  return v.mirror ? { near: eR, far: eL } : { near: eL, far: eR };
}

// Cache homologated V3 reference contours per character spec for fast 24fps evaluation
const contourCache = new WeakMap();
function getHomologatedV3Contours(proxy) {
  let cached = contourCache.get(proxy);
  if (cached) return cached;
  const { headM, face } = proxy;
  // Exact V3 3/4 contour at the end of front/3-4 (yawV3 = 0.86), exact V3 profile, and exact V3 back34(backYaw=1) cheek
  const front34EndD = buildFrontFacePath(headM, 0.86, face);
  const profileD = buildProfileFacePath(headM, face);
  const back34CheekD =
    `M${18 + 6} ${headM.topY + 24} Q${headM.cheekHalf - 4 + 6} ${headM.topY + 22} ${headM.cheekHalf + 6} 2 ` +
    `Q${headM.cheekHalf + 6} 24 ${headM.cheekHalf + 11} 30 Q${headM.cheekHalf - 4 + 6} 36 ${headM.jawHalf + 12} 46 ` +
    `Q${headM.jawHalf + 6} ${headM.botY - 4} ${16 + 6} ${headM.botY - 2} L${-10 + 6} ${headM.botY - 14}Z`;
  cached = {
    front34EndD,
    profileD,
    back34CheekD,
    front34End: homologateClosedContour(front34EndD, 16),
    profile: homologateClosedContour(profileD, 16),
    back34Cheek: homologateClosedContour(back34CheekD, 16)
  };
  contourCache.set(proxy, cached);
  return cached;
}

/**
 * Resolve continuous 3D yaw (radians in [-PI, PI]) into smooth contiguous V3 vector regimes:
 *   - front34:      absYaw in [0° .. 56°]    -> exact V3 front/3-4 path (continuous yawV3 in [0 .. 0.86])
 *   - morphToProf:  absYaw in (56° .. 86°]   -> homologated vector morph 3/4 -> exact V3 profile
 *   - profile:      absYaw in (86° .. 96°]   -> exact V3 profile path (nose & lips form silhouette!)
 *   - morphToBack:  absYaw in (96° .. 118°]  -> smooth transition profile -> exact V3 back34 (face recedes & clips behind skull!)
 *   - back34:       absYaw in (118° .. 156°] -> exact V3 back34 (continuous backYaw 1 -> 0)
 *   - back:         absYaw in (156° .. 180°] -> exact V3 back view (symmetric ears, exact V3 back hair!)
 */
export function resolveCalibratedView(rawYaw, rearStart=116) {
  const signedYaw = Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw));
  const absYaw = Math.abs(signedYaw);
  const deg = (absYaw * 180) / Math.PI;
  const mirror = absYaw < 2.74 && signedYaw < 0;

  if (deg <= 56) {
    return { regime: 'front34', absYaw, deg, mirror, yawV3: clamp((deg / 56) * 0.86, 0, 0.86), morphU: 0 };
  }
  if (deg < 86) {
    return { regime: 'morphToProf', absYaw, deg, mirror, yawV3: 0.86, morphU: smoothstep((deg - 56) / 30) };
  }
  if (deg <= 96) {
    return { regime: 'profile', absYaw, deg, mirror, yawV3: 1, morphU: 1 };
  }
  if (deg < rearStart) {
    return { regime: 'morphToBack', absYaw, deg, mirror, backU: smoothstep((deg - 96) / (rearStart-96)) };
  }
  if (deg < 160) {
    return { regime: 'back34', absYaw, deg, mirror, backYaw: clamp((160 - deg) / (160-rearStart), 0, 1) };
  }
  return { regime: 'back', absYaw, deg, mirror, backYaw: 0 };
}

/**
 * Perspective horizontal foreshortening for hanging hoop earrings across 0°..180°.
 * Exact V3 width (1.0) at front (0°..96°) and back (160°..180°); smoothly foreshortens
 * edge-on as the ear sweeps past the skull tangent rim around ±136°–146° (min ~0.41).
 */
export function computeEarringPerspectiveScale(absDeg) {
  const deg = Math.abs(absDeg);
  if (deg <= 96 || deg >= 160) return 1.0;
  if (deg < 124) {
    return lerp(1.0, 0.70, smoothstep((deg - 96) / 28));
  }
  const p = clamp((deg - 124) / 36, 0, 1);
  return clamp(lerp(0.70, 1.0, smoothstep(p)) - 0.44 * Math.pow(Math.sin(Math.PI * p), 1.35), 0.36, 1.0);
}

function drawEarWithEarring(drawH, x, y, side, face, fill, shade, ink, earrings, gold, earScaleX = 1, hoopScaleX = earScaleX) {
  drawEarShape(drawH, x, y, side, face, fill, shade, ink, false, gold, earScaleX);
  if (!earrings) return;
  const es = face.earSize || 1;
  const shape = face.earShape || 'normal';
  const ry = (shape === 'small' ? 12 : shape === 'pointed' ? 20 : 16.5) * es;
  const tuckX = shape === 'small' ? -side * 5 : shape === 'pointed' ? side * 3 : 0;
  const lobeX = x + tuckX;
  const lobeY = y + (shape === 'small' ? 4 : 0) + ry + 3;
  drawH.oval(lobeX, lobeY, 7.5 * es * hoopScaleX, 10.5 * es, null, gold, 4.5);
}

/**
 * Render the calibrated V3 vector head governed by the evaluated invisible 3D head proxy (`evalHead`).
 * Keeps exact V3 identity, proportions, profile nose/lip contour, jaw, ears, eyes, and hair.
 */
export function renderCalibratedV3Head(c, evalHead, debug = {}) {
  const { proxy, params, centerProj, landmarks: lm, worldVerts, projectedVerts, scale } = evalHead;
  const { spec, index, skel, face, headM } = proxy;
  const contours = getHomologatedV3Contours(proxy);

  const skin = spec.skin || '#cf8e66';
  const hair = spec.hair || '#231c26';
  const style = spec.style || 'short';
  const facialHair = spec.facialHair || 'none';
  const headwear = spec.headwear || 'none';
  const earrings = !!spec.earrings;
  const freckles = !!spec.freckles;
  const isKid = skel.isKid;
  const isElder = skel.isElder;
  const isFemale = skel.isFemale;
  const isMale = !isFemale && !isKid;
  const hasCap = headwear === 'cap' || headwear === 'propeller';
  const hasHijab = headwear === 'hijab';

  const shade = mix(skin, '#580e2a', 0.28);
  const skinFar = mix(skin, INK, 0.14);
  const shine = mix(hair, CREAM, 0.22);
  const headScaleX = headM.rx / 61;

  const v = resolveCalibratedView(params.yaw,124);
  const mirrorSign = v.mirror ? -1 : 1;
  const pitch = clamp(params.pitch || 0, -0.65, 0.75);
  const pitchY = clamp(pitch * 12, -7.5, 8.5);
  const blink = clamp(params.blink || 0, 0, 1);
  const squint = clamp(params.squint || 0, 0, 0.82);
  const mood = params.expression || 'neutral';
  const speaking = !!params.speaking;
  const localGazeX = (params.gazeX || 0) * mirrorSign;
  const localGazeY = params.gazeY || 0;
  const browForLocalSide = (s) => (s * mirrorSign > 0 ? (params.browRaiseR || 0) : (params.browRaiseL || 0));

  const paint = (p, fill, stroke = INK, w = 5) => {
    if (!p) return;
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p); }
  };
  const path = (d, fill, stroke = INK, w = 5) => paint(typeof d === 'string' ? new Path2D(d) : d, fill, stroke, w);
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

  const faceTr = params.track??{
    from: { mood, action: 'idle', speaking },
    to: { mood, action: 'idle', speaking },
    u: 1
  };
  const realMouth = speaking || params.jawOpen > 0.04 ? clamp(params.jawOpen, 0, 1) : null;
  const vis = realMouth !== null ? (params.viseme || 'A') : null;
  const mouthVals = mouthMotion(faceTr.from, faceTr.to, faceTr.u, speaking ? params.jawOpen : 0, face);

  // Transform into the 3D head bone's exact projected center, perspective scale, roll, and mirror!
  const drawScale = scale * (centerProj.k ?? (evalHead.camera?.scale ?? 1));
  const ears3D = resolveProjectedEarsLocal(evalHead, v, drawScale);
  c.save();
  c.translate(centerProj.x, centerProj.y);
  c.rotate(params.roll || 0);
  c.scale(drawScale * mirrorSign, drawScale);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // All weights are driven by the same signed view, even when seeking backwards.
  const layer=(weight,draw)=>{
    if(weight<=0)return;
    c.save();c.globalAlpha*=Math.min(1,weight);draw();c.restore();
  };
  const backHair=(view,yaw=0,back=0)=>drawHairBackLayer(drawH,view,headM,yaw,back,params.hairSway||0,spec,hair,shine,INK,GOLD,hasHijab);
  const crown=(view,yaw,h=drawH)=>{
    drawHairSidesLayer(h,view,headM,yaw,spec,hair,skin,mix,INK,GOLD,hasCap,hasHijab,headwear);
    drawHairFrontLayer(h,view,headM,yaw,spec,hair,shine,skin,mix,INK,hasCap,hasHijab,headwear);
  };
  const curls=spec.id==='japosai';
  const rearSpec=curls?{...spec,hairConfig:{...spec.hairConfig,back:'curls'}}:spec;
  const rearLayer=(view,yaw)=>{
    if(!curls&&['short','taper'].includes(spec.hairConfig?.back)){
      const x=-8*yaw;
      path(`M${x-31} ${headM.topY+9} Q${x} ${headM.topY-2} ${x+31} ${headM.topY+9}`,null,shine,4);
    }else drawHairBackLayer(drawH,view,headM,0,yaw,0,rearSpec,hair,shine,INK,GOLD,hasHijab);
  };
  function profileEye(eye){
    if (face.eyeTilt) c.rotate(face.eyeTilt * 0.6);
    eyelid(eye, blink);
    if (eye.closed > 0.87) {
      path(mood === 'laugh' || mood === 'wink' ? 'M-9 2 Q1 -7 10 2' : 'M-8 1 Q1 5 9 1', null, INK, 5);
    } else {
      const eyeS = (isKid ? 1.22 : 1) * (face.eyeSize || 1) * (eye.pop ? 1.24 : 1);
      const eyeRx = (face.eyeShape === 'almond' || face.eyeShape === 'sharp' ? 10.5 : 9.5) * eyeS;
      const eyeRy = Math.max(2, eye.height * 0.96 * eyeS);
      oval(0, 0, eyeRx, eyeRy, '#fffcf4', INK, 3);
      clipIris(eyeRx, eyeRy);
      const py = eye.gaze * 0.9 + localGazeY;
      const irisCol = face.eyeColor || INK;
      const gx = 3.2 + clamp(localGazeX * 0.35, -2.5, 2.5);
      oval(gx, py, eye.pupil * 0.78 * eyeS, Math.min(eye.iris, eye.height * 0.85) * eyeS, irisCol);
      if (face.eyeColor) oval(gx + 0.4, py, eye.pupil * 0.44 * eyeS, Math.min(eye.iris, eye.height * 0.85) * 0.55 * eyeS, INK);
      oval(1.5, py - 3.5, 2.5, 2.5, 'white');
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
  }
  if (v.regime === 'back') {
    // --- EXACT APPROVED V3 BACK VIEW (156°..180°): exact V3 skull, nape & contour-anchored symmetric ears! ---
    const rx = headM.rx + 6, ry = (headM.botY - headM.topY) * 0.54;
    const earY = 15 + pitchY * 0.45;
    if (!hasHijab) {
      for (const s of [-1, 1]) {
        const edgeX = ellipseEdgeX(0, -4, rx, ry, earY, s);
        const ex = anchorEarToContour(s * (headM.cheekHalf + 2), s, edgeX, face, 1);
        drawEarShape(drawH, ex, earY, s, face, skin, shade, INK, earrings, GOLD);
      }
    }
    oval(0, -4, rx, ry, style === 'bald' ? skin : hair, INK, 6);
    const nw = clamp(skel.neckWidth * 1.45, 26, 56);
    path(
      `M${-nw} ${headM.botY - 20 + pitchY * 0.35} Q0 ${headM.botY - 6 + pitchY * 0.35} ${nw} ${headM.botY - 20 + pitchY * 0.35} ` +
      `L${nw * 0.92} ${headM.botY - 2 + pitchY * 0.35} Q0 ${headM.botY + 10 + pitchY * 0.35} ${-nw * 0.92} ${headM.botY - 2 + pitchY * 0.35}Z`,
      skin, INK, 5
    );
    rearLayer('back',0);
  } else if (v.regime === 'back34') {
    // --- CONTINUOUS V3 BACK-3/4 -> BACK VIEW (124°..160°): 3D landmark-anchored ears (ZERO double mirror!) ---
    const backYaw = v.backYaw; // 1 at 124°, smoothly 0 at 160°
    const deg = v.deg;
    const ear2U = smoothstep((deg - 144) / 16); // 0 at <=144°, smoothly 1 at 160°!
    const cheekX = lerp(-24, 6, backYaw);
    const cheekScaleX = clamp(backYaw / 0.34, 0, 1);
    const skullX = lerp(0, -10, backYaw);
    const skullY = lerp(-4, -8, backYaw);
    const rx = lerp(headM.rx + 6, headM.rx + 3, backYaw);
    const ry = lerp((headM.botY - headM.topY) * 0.54, (headM.botY - headM.topY) * 0.53, backYaw);

    // Near visible ear (e.g., earR at yaw=-136.48° -> screen x=123.6<160 -> localX=+36 on CHEEK side, NOT over hair!)
    const nearLm = ears3D.near;
    const nearY = lerp(15 + pitchY * 0.45, 17 + pitchY * 0.4, backYaw);
    const nearScale = lerp(1.0, 0.90, backYaw);
    const rightEdge = ellipseEdgeX(skullX, skullY, rx, ry, nearY, 1);
    const rawNearX = nearLm ? nearLm.localX : lerp(headM.cheekHalf + 2, headM.cheekHalf * 0.44, backYaw);
    const nearTargetAtBack = anchorEarToContour(headM.cheekHalf + 2, 1, rightEdge, face, 1);
    const nearX = anchorEarToContour(lerp(nearTargetAtBack, rawNearX, smoothstep(backYaw)), 1, rightEdge, face, nearScale);
    // Ear helix faces backward (-1) while on the temple, transitioning to outward (+1) as it wraps around the right skull rim!
    const nearSide = deg > 142 ? 1 : -1;
    const nearBehindSkull = deg > 146;

    // Far ear (e.g., earL at yaw=-136.48° -> occluded nz=-0.54 -> HIDDEN until >144° behind LEFT skull rim!)
    const farLm = ears3D.far;
    const farAllowed = !hasHijab && ear2U > 0.02 && (!farLm || farLm.normalZ > -0.42 || deg > 148);
    const leftEdge = ellipseEdgeX(skullX, skullY, rx, ry, 15 + pitchY * 0.45, -1);

    // Receding cheek smoothly tucks behind skull and disappears cleanly inside skull rim before 156°
    if (cheekScaleX > 0.04) {
      c.save();
      c.translate(cheekX, pitchY * 0.35);
      c.scale(lerp(0.72, 1, cheekScaleX), 1);
      path(
        `M18 ${headM.topY + 24} Q${headM.cheekHalf - 4} ${headM.topY + 22} ${headM.cheekHalf} 2 ` +
        `Q${headM.cheekHalf} 24 ${headM.cheekHalf + 5} 30 Q${headM.cheekHalf - 4} 36 ${headM.jawHalf + 6} 46 ` +
        `Q${headM.jawHalf} ${headM.botY - 4} 16 ${headM.botY - 2} L-10 ${headM.botY - 14}Z`,
        skinFar, INK, 5
      );
      c.restore();
    }

    // Progressive far ear emergence behind LEFT (-X) skull rim between 144° and 160° (ZERO pop, contour-anchored!)
    const nearHoopScale = computeEarringPerspectiveScale(deg);
    if (farAllowed) {
      const farY = 15 + pitchY * 0.45;
      const farScale = lerp(0.55, 1.0, ear2U);
      const farHoopScale = lerp(0.38, 1.0, smoothstep(ear2U));
      const farEnd = anchorEarToContour(-(headM.cheekHalf + 2), -1, leftEdge, face, 1);
      const farX = lerp(leftEdge + 14, farEnd, ear2U);
      drawEarWithEarring(drawH, farX, farY, -1, face, mix(skinFar, skin, ear2U), shade, INK, earrings, GOLD, farScale, farHoopScale);
    }
    // Near visible ear moves behind the right skull rim once deg > 146° to match exact V3 back layering!
    if (!hasHijab && nearBehindSkull && (!nearLm || !nearLm.occluded || deg > 148)) {
      drawEarWithEarring(drawH, nearX, nearY, nearSide, face, skin, shade, INK, earrings, GOLD, nearScale, nearHoopScale);
    }

    const nw = clamp(skel.neckWidth * lerp(1.45, 1.2, backYaw), 24, 56);
    if (ear2U < 0.5) {
      path(
        `M${-nw} ${headM.botY - 20 + pitchY * 0.32} Q0 ${headM.botY - 6 + pitchY * 0.32} ${nw} ${headM.botY - 20 + pitchY * 0.32} ` +
        `L${nw * 0.91} ${headM.botY - 2 + pitchY * 0.32} Q0 ${headM.botY + 9 + pitchY * 0.32} ${-nw * 0.91} ${headM.botY - 2 + pitchY * 0.32}Z`,
        skin, INK, 5
      );
    }
    oval(skullX, skullY, rx, ry, style === 'bald' ? skin : hair, INK, 6);
    if (ear2U >= 0.5) {
      path(
        `M${-nw} ${headM.botY - 20 + pitchY * 0.35} Q0 ${headM.botY - 6 + pitchY * 0.35} ${nw} ${headM.botY - 20 + pitchY * 0.35} ` +
        `L${nw * 0.92} ${headM.botY - 2 + pitchY * 0.35} Q0 ${headM.botY + 10 + pitchY * 0.35} ${-nw * 0.92} ${headM.botY - 2 + pitchY * 0.35}Z`,
        skin, INK, 5
      );
    }

    // Back hair layer smoothly tracks skull center into exact V3 back at 160° (no step for short/taper/ponytail/bun!)
    c.save();
    if (style === 'ponytail') {
      tweenLayer(proxy,'tailBack',drawH,smoothstep((deg-124)/32),
        h=>drawHairBackLayer(h,'back34',headM,0,1,0,spec,hair,shine,INK,GOLD,hasHijab),
        h=>drawHairBackLayer(h,'back',headM,0,0,0,spec,hair,shine,INK,GOLD,hasHijab));
    } else {
      const hairShift = (style === 'bun' || style === 'afro' || style === 'puffs') ? 0 : lerp(8, 0, backYaw);
      c.translate(hairShift, 0);
      rearLayer('back34',backYaw);
    }
    c.restore();

    // Near visible ear drawn IN FRONT of hair/skull while facing camera on temple/jaw side (124°..146°)!
    if (!hasHijab && !nearBehindSkull && (!nearLm || nearLm.visible || nearLm.normalZ > -0.05)) {
      drawEarWithEarring(drawH, nearX, nearY, nearSide, face, skin, shade, INK, earrings, GOLD, nearScale, nearHoopScale);
    }
  } else if (v.regime === 'morphToBack') {
    // --- SMOOTH TRANSITION PROFILE (96°) -> BACK-3/4 (116°): curved skull smoothly overtakes receding cheek! ---
    const linear=(v.deg-96)/28;
    const u=params.acting?linear+.028*Math.sin(2*Math.PI*linear)*Math.sin(Math.PI*linear):.45*v.backU+.55*linear; // 0 = exact V3 profile, 1 = exact V3 back34(backYaw=1)
    const skullX = lerp(-8, -10, u);
    const skullY = lerp(-12, -8, u);
    const skullRx = lerp(headM.rx, headM.rx + 3, u);
    const skullRy = lerp(Math.max(58, (headM.botY - headM.topY) * 0.5), (headM.botY - headM.topY) * 0.53, u);

    // 1. Base rounded cranium behind the profile face (guarantees solid back-of-head silhouette at u=0)
    {
      if(['bun','ponytail'].includes(style))tweenLayer(proxy,'hairBehind',drawH,u,
        h=>drawHairBackLayer(h,'profile',headM,1,0,0,spec,hair,shine,INK,GOLD,hasHijab),
        h=>drawHairBackLayer(h,'back34',headM,0,1,0,spec,hair,shine,INK,GOLD,hasHijab));
      else backHair('profile',1);
      oval(skullX, skullY, skullRx, skullRy, style === 'bald' ? skin : hair, INK, 6);
    }

    // Smooth neck nape transition into back34
    if (u > 0.35) {
      const nw = clamp(skel.neckWidth * 1.2, 24, 48);
      c.save();
      c.translate(0,-22*(1-smoothstep((u-.35)/.45)));
      path(
        `M${-nw} ${headM.botY - 20 + pitchY * 0.3} Q0 ${headM.botY - 6 + pitchY * 0.3} ${nw} ${headM.botY - 20 + pitchY * 0.3} ` +
        `L${nw * 0.9} ${headM.botY - 2 + pitchY * 0.3} Q0 ${headM.botY + 8 + pitchY * 0.3} ${-nw * 0.9} ${headM.botY - 2 + pitchY * 0.3}Z`,
        skin, INK, 5
      );
      c.restore();
    }

    // 2. Homologated morph of receding cheek: exact V3 profile (u=0) -> exact V3 back34 cheek (u=1)
    const cheekPath = contourToPath2D(morphContours(contours.profile, contours.back34Cheek, u));
    c.save();
    c.translate(0, pitchY * 0.35 * u);
    paint(cheekPath, mix(skin, INK, 0.14 * smoothstep(u)), INK, 5);
    c.save();
    c.clip(cheekPath);
    // Facial hair (beard/chinCurtain/stubble) stays anchored on receding jaw until cheek turns away!
    if (u < 0.88 && facialHair === 'stubble') {
      c.save();
      c.globalAlpha *= (1 - smoothstep((u - 0.55) / 0.33));
      c.translate(lerp(0, 6, u), 0);
      drawExpandedFacialHair(drawH, 'profile', headM, 1, 0, facialHair, hair, INK, isKid);
      c.restore();
    }
    // Eye socket hides smoothly behind emerging nose bridge by ~104° (u < 0.44, no thin 1px sliver at 105°!)
    if (u < (params.acting?.59:.52)) {
      const visEye = 1 - (params.acting?smoothstep((u-.26)/.33):smoothstep((u-.24)/.28));
      const eye = eyeMotion(faceTr.from, faceTr.to, faceTr.u, true, 1, face);
      c.save();
      c.translate(lerp(36 * clamp(headScaleX, 0.9, 1.12), 43 * clamp(headScaleX, 0.9, 1.12), u), 12 + pitchY);
      c.translate((params.acting?10:5)*(1-visEye),0);
      c.globalAlpha*=smoothstep(visEye/(params.acting?.28:.14));
      c.scale(Math.max(.001,Math.sqrt(visEye)),.74+.26*Math.sqrt(visEye));
      profileEye(eye);
      c.restore();
    }
    // Protruding profile mouth/lips stay readable along the receding rim through 106° and smoothly exit by ~112° (u < 0.80)!
    if (u < 0.80) {
      const visMouth = 1 - smoothstep((u - 0.22) / 0.58);
      c.save();
      c.globalAlpha *= clamp(visMouth * 1.25, 0, 1);
      c.translate(lerp(0, 10, u), pitchY * 0.6);
      // Pivot horizontal foreshortening around profile mouth center (x=48) so lips stay anchored on the edge!
      c.translate(48, 0);
      c.scale(lerp(1.0, 0.42, u), 1);
      c.translate(-48, 0);
      drawStyledLips(drawH, { profile: true, yaw: 0, face, skin, mix, ink: INK, cream: CREAM, mood, mouthVals, realMouth, viseme: vis });
      c.restore();
    }
    c.restore();
    paint(cheekPath, null, INK, 5);
    c.restore();

    // 4. Advancing curved skull/hairline clipped INSIDE full skull oval (ZERO crown pinch & ZERO ±105° strip!),
    //    keeping cheek & lips visible at 105–106° and matching exact V3 back34(backYaw=1) at 116–124°!
    const hairLayers = resolveHairLayers(style, spec.hairConfig);
    const flushFront = !['afroCrown', 'spiky', 'quiff', 'curlyTop', 'dreadsFront'].includes(hairLayers.front);
    if (hairLayers.front === 'none') {
      // Bald crown highlight (e.g. Ciwa monkBald): clip strictly inside receding forehead skin & fade out cleanly before curtain sweeps past!
      const hlAlpha = 1 - smoothstep((u - 0.04) / 0.36);
      if (hlAlpha > 0.01) {
        c.save();
        c.translate(0, pitchY * 0.35 * u);
        c.clip(cheekPath);
        c.globalAlpha *= hlAlpha;
        c.translate(-u * 6, 0);
        crown('profile', 1);
        c.restore();
      }
    } else if (flushFront) {
      // Flush hair styles (Lía sideSweep/bangs, Joan/Cris/Alex, Yeya): keep solid OPAQUE hair clipped inside cheekPath
      // so the receding forehead NEVER shows a translucent grey hair strip or protruding overhang at ±105°!
      if (u < 0.88) {
        c.save();
        c.translate(0, pitchY * 0.35 * u);
        c.clip(cheekPath);
        c.translate(-u * 6, 0);
        crown('profile', 1);
        c.restore();
      }
    } else {
      // Voluminous crown styles (Japosai curlyTop, afro, spiky, quiff): preserve tall silhouette while receding
      layer(1 - smoothstep((u - 0.16) / 0.66), () => { c.translate(-u * 7, 0); crown('profile', 1); });
    }

    let curtainPath = null;
    if (u > 0.04) {
      const capU = (u - 0.04) / 0.96;
      const edgeX = lerp(skullX - skullRx - 8, skullX + skullRx + 10, capU);
      const bowX = edgeX + 32 * Math.sin(capU * Math.PI);
      const temple = (params.acting ? 19 : 10) * Math.sin(capU * Math.PI);
      const topY = skullY - skullRy - 6;
      const botY = skullY + skullRy + 6;
      const curtain = new Path2D();
      curtain.moveTo(skullX - skullRx - 20, topY);
      curtain.lineTo(edgeX, topY);
      curtain.bezierCurveTo(bowX + temple, skullY - 28, edgeX - temple, skullY + 38, edgeX - 4, botY);
      curtain.lineTo(skullX - skullRx - 20, botY);
      curtain.closePath();
      curtainPath = curtain;

      c.save();
      c.clip(curtain);
      oval(skullX, skullY, skullRx, skullRy, style === 'bald' ? skin : hair, INK, 6);
      c.restore();

      // Stroke the advancing hairline ONLY where it borders receding skin (cheekPath ∩ skullMask),
      // eliminating the dark vertical seam that sliced across Ciwa's & Lía's dark crown hair at ±105°!
      c.save();
      const skullMask = new Path2D();
      skullMask.ellipse(skullX, skullY, skullRx, skullRy, 0, 0, Math.PI * 2);
      c.clip(skullMask);
      c.save();
      c.translate(0, pitchY * 0.35 * u);
      c.clip(cheekPath);
      c.translate(0, -pitchY * 0.35 * u);
      path(`M${edgeX} ${topY} C${bowX + temple} ${skullY - 28} ${edgeX - temple} ${skullY + 38} ${edgeX - 4} ${botY}`, null, INK, 4.4);
      c.restore();
      c.restore();
    }

    if (['bun', 'ponytail'].includes(style)) {
      const rearAlpha = smoothstep((u - 0.34) / 0.44);
      if (rearAlpha > 0.01) {
        c.save();
        if (curtainPath) c.clip(curtainPath);
        c.globalAlpha *= rearAlpha;
        tweenLayer(proxy, 'hairBehind', drawH, u,
          h => drawHairBackLayer(h, 'profile', headM, 1, 0, 0, spec, hair, shine, INK, GOLD, hasHijab),
          h => drawHairBackLayer(h, 'back34', headM, 0, 1, 0, spec, hair, shine, INK, GOLD, hasHijab));
        c.restore();
      }
    } else if (curls) {
      c.save(); c.beginPath(); c.rect(-150, -155, 70 + 160 * u, 290); c.clip(); rearLayer('back34', 1); c.restore();
    } else layer(u, () => rearLayer('back34', 1));
    if (!hasHijab) {
      // Near visible ear tracks its REAL 3D projected path from profile (-22 at 96°) forward toward cheek side (+24 at 124°)!
      const nearLm = ears3D.near;
      const earY = lerp(16, 17 + pitchY * 0.4, u);
      const rightEdge = ellipseEdgeX(skullX, skullY, skullRx, skullRy, earY, 1);
      const endX = nearLm ? nearLm.localX : headM.cheekHalf * 0.44;
      const earX = anchorEarToContour(lerp(-22, endX, smoothstep(u)), 1, rightEdge, face, lerp(1, 0.90, u));
      drawEarWithEarring(drawH, earX, earY, -1, face, skin, shade, INK, earrings, GOLD, lerp(1, 0.90, u), computeEarringPerspectiveScale(v.deg));
    }
  } else if (v.regime === 'profile') {
    // --- EXACT APPROVED V3 PROFILE VIEW (86°..96°): nose, lips & chin ARE the silhouette! ---
    drawHairBackLayer(drawH, 'profile', headM, 1, 0, 0, spec, hair, shine, INK, GOLD, hasHijab);
    oval(-8, -12, headM.rx, Math.max(58, (headM.botY - headM.topY) * 0.5), style === 'bald' ? skin : hair, INK, 6);
    drawDoubleChin(drawH, 'profile', headM, 1, face, skin, shade, INK);
    const faceOutline = contours.profileD;
    path(faceOutline, shade, INK, 5);
    c.save(); c.clip(new Path2D(faceOutline));
    oval(4, -4, headM.rx * 0.96, (headM.botY - headM.topY) * 0.52, skin);
    oval(30, 30, 11, 6, mix(skin, '#ff6250', 0.32 + (face.cheekFullness || 0) * 0.14));
    c.restore();
    path(faceOutline, null, INK, 5);
    drawHairSidesLayer(drawH, 'profile', headM, 1, spec, hair, skin, mix, INK, GOLD, hasCap, hasHijab, headwear);
    drawHairFrontLayer(drawH, 'profile', headM, 1, spec, hair, shine, skin, mix, INK, hasCap, hasHijab, headwear);
    if (!hasHijab) drawEarShape(drawH, -22, 16, -1, face, skin, shade, INK, earrings, GOLD);

    drawExpandedFacialHair(drawH, 'profile', headM, 1, 0, facialHair, hair, INK, isKid);
    drawNose(drawH, 'profile', 1, face, skin, shade, INK);
    drawFaceDetails(drawH, 'profile', headM, 1, face, skin, shade, INK, mix, freckles, isElder);

    const eye = eyeMotion(faceTr.from, faceTr.to, faceTr.u, true, 1, face);
    c.save(); c.translate(36 * clamp(headScaleX, 0.9, 1.12), 12 + pitchY);
    profileEye(eye);
    c.restore();

    c.save(); c.translate(0, pitchY * 0.6);
    drawStyledLips(drawH, { profile: true, yaw: 0, face, skin, mix, ink: INK, cream: CREAM, mood, mouthVals, realMouth, viseme: vis });
    c.restore();
  } else {
    // --- EXACT V3 FRONT/3-4 (0°..56°) + SMOOTH HOMOLOGATED MORPH TO PROFILE (56°..86°) ---
    const u = v.morphU; // 0 in front/3-4, smoothly 0 -> 1 from 56° to 86°!
    const yaw = v.yawV3;
    const shift = yaw * 28;

    // 1. Back hair + skull base smoothly interpolated from front34 to profile
    if(style==='ponytail' && v.mirror && v.deg<56){
      tweenLayer(proxy,'tailFront',drawH,smoothstep(v.deg/56),
        h=>{
          h.c.save();h.c.scale(-1,1);
          drawHairBackLayer(h,'front',headM,0,0,0,spec,hair,shine,INK,GOLD,hasHijab);
          h.c.restore();
        },
        h=>drawHairBackLayer(h,'front',headM,.86,0,0,spec,hair,shine,INK,GOLD,hasHijab));
    }else tweenLayer(proxy,'rear',drawH,u,
      h=>drawHairBackLayer(h,'front',headM,yaw,0,0,spec,hair,shine,INK,GOLD,hasHijab),
      h=>drawHairBackLayer(h,'profile',headM,1,0,0,spec,hair,shine,INK,GOLD,hasHijab));
    const skullX = lerp(-yaw * 4, -8, u);
    const skullY = lerp(-10, -12, u);
    const skullRx = lerp(headM.rx + 8 - yaw * 4, headM.rx, u);
    const skullRy = lerp((headM.botY - headM.topY) * 0.53, Math.max(58, (headM.botY - headM.topY) * 0.5), u);
    oval(skullX, skullY, skullRx, skullRy, style === 'bald' ? skin : hair, INK, 6);

    // 2. Far & near ears anchored strictly to actual face contour (never floating on pear/small-ear heads!)
    if (!hasHijab && yaw < 0.86 && u < 0.25) {
      const er = (1 - smoothstep((yaw - .59) / .27)) * (1 - yaw * 0.38) * (1 - u * 4);
      const farEdge = frontFaceEdgeX(headM, yaw, face, 1);
      const ex = anchorEarToContour(headM.cheekHalf + 2 - yaw * 14, 1, farEdge, face, er);
      if (er > 0.1) drawEarShape(drawH, ex, 16, 1, face, skinFar, shade, INK, earrings, GOLD, er);
    }
    // Near ear behind face outline in front/3-4, or seamlessly anchored at temple hinge in morph->profile
    const nearEdge = frontFaceEdgeX(headM, yaw, face, -1);
    const nearFrontX = anchorEarToContour(-(headM.cheekHalf + 2) + yaw * 18, -1, nearEdge, face, 1);
    const nearEx = lerp(nearFrontX, -22, u);
    if (!hasHijab) {
      drawEarShape(drawH, nearEx, 16, -1, face, skin, shade, INK, earrings, GOLD, 1);
    }

    layer(1-u,()=>drawDoubleChin(drawH,'front',headM,yaw,face,skin,shade,INK));
    layer(u,()=>drawDoubleChin(drawH,'profile',headM,1,face,skin,shade,INK));

    // 3. Face outline: exact V3 buildFrontFacePath in [0..56°], homologated Bézier morph to buildProfileFacePath in (56°..86°)!
    const facePath = u <= 1e-4
      ? new Path2D(buildFrontFacePath(headM, yaw, face))
      : contourToPath2D(morphContours(contours.front34End, contours.profile, u));

    paint(facePath, shade, INK, 5);
    c.save();
    c.clip(facePath);
    oval(lerp(-8 + yaw * 10, 4, u), lerp(-2, -4, u), headM.cheekHalf * 1.04, (headM.botY - headM.topY) * 0.52, skin);
    for (const side of [-1, 1]) {
      if (side > 0 && u > 0.4) continue;
      const bx = side < 0
        ? lerp(-(headM.cheekHalf * 0.68) + shift * 0.85, 30, u)
        : (headM.cheekHalf * 0.68) + shift * 0.55;
      oval(bx, 29.5, (isKid ? 14 : 12) * (side > 0 ? (1 - yaw * 0.22) * (1 - u * 2.5) : 1), isKid ? 7.5 : 6, mix(skin, '#ff6250', 0.26 + (face.cheekFullness || 0) * 0.14));
    }
    c.restore();
    paint(facePath, null, INK, 5);

    // 4. Sides & Front Hair (exact approved V3 layers, aligned seamlessly across 79°–85° without double sideburn stroke!)
    // The temple advances over the cheek along a bowed hairline, never a rectangular cut.
    if(style!=='bald')layer(u,()=>{
      const mask=new Path2D();
      mask.ellipse(skullX,skullY,skullRx-1.5,skullRy-1.5,0,0,Math.PI*2);
      c.clip(mask);
      path(`M-120 -110 H${nearEx+14} Q${nearEx-21} 8 ${nearEx+6} 55 H-120Z`,hair,null);
    });
    const sides=(h,view,k)=>drawHairSidesLayer(h,view,headM,k,spec,hair,skin,mix,INK,GOLD,hasCap,hasHijab,headwear);
    const top=(h,view,k)=>drawHairFrontLayer(h,view,headM,k,spec,hair,shine,skin,mix,INK,hasCap,hasHijab,headwear);
    tweenLayer(proxy,'sides',drawH,u,h=>sides(h,'front',yaw),h=>sides(h,'profile',1));
    tweenLayer(proxy,'crown',drawH,u,h=>top(h,'front',yaw),h=>top(h,'profile',1));
    if(!hasHijab)layer(smoothstep(u/.62),()=>drawEarShape(drawH,nearEx,16,-1,face,skin,shade,INK,earrings,GOLD,1));

    if(facialHair!=='none'){
      c.save();
      if(facialHair==='stubble')c.clip(facePath);
      tweenLayer(proxy,'beard',drawH,u,
        h=>drawExpandedFacialHair(h,'front',headM,yaw,shift,facialHair,hair,INK,isKid),
        h=>drawExpandedFacialHair(h,'profile',headM,1,0,facialHair,hair,INK,isKid));
      c.restore();
    }

    // 6. Facial features (clipped inside morphing facePath during morph so far eye NEVER pokes outside!)
    c.save();
    if (u > 0.02) c.clip(facePath);
    const featShiftX = shift * (1 - u);
    const baseEye = eyeMotion(faceTr.from, faceTr.to, faceTr.u, false, 1, face);
    const lookX = clamp(yaw * 4.2 + localGazeX, -6.5, 6.5);
    const lookY = clamp(baseEye.gaze + localGazeY, -5.5, 5.5);
    const esp = face.eyeSpacing || 1;

    if (u < 0.45) {
      c.save(); c.translate(featShiftX, pitchY);
      drawFaceDetails(drawH, 'front', headM, yaw, face, skin, shade, INK, mix, freckles, isElder);
      c.restore();
    } else {
      drawFaceDetails(drawH, 'profile', headM, 1, face, skin, shade, INK, mix, freckles, isElder);
    }

    for (const side of [-1, 1]) {
      const far = side > 0 && yaw > 0.15;
      // Far eye smoothly occludes as nose bridge emerges (u: 0 -> 0.58)
      const farVis = far ? (1 - smoothstep(u / 0.58)) : 1;
      if (farVis < 0.06) continue;

      const eye = side === 1 ? baseEye : eyeMotion(faceTr.from, faceTr.to, faceTr.u, u > 0.65, side, face);
      const exFront = featShiftX + side * (far ? 26 * esp - yaw * 7 : 26 * esp - yaw * 2);
      const exProf = 36 * clamp(headScaleX, 0.9, 1.12);
      const ex = side < 0 ? lerp(exFront, exProf, u) : lerp(exFront, exProf + 24, u);
      const ey = lerp(13, 12, u) + pitchY;
      const sx = side < 0
        ? lerp(1, 0.88, u)
        : (far ? 1 - yaw * 0.26 : 1) * lerp(1, 0.55, u) * farVis;

      c.save(); c.translate(ex, ey); c.scale(sx, 1);
      if (face.eyeTilt) c.rotate(side < 0 ? lerp(face.eyeTilt, face.eyeTilt * 0.6, u) : -side * face.eyeTilt);
      eyelid(eye, blink);
      if (eye.closed > 0.87) {
        path(mood === 'laugh' || mood === 'wink' ? 'M-10 2 Q0 -7 10 2' : 'M-10 1 Q0 6 10 1', null, INK, 5);
      } else {
        const eyeS = (isKid ? 1.22 : 1) * (face.eyeSize || 1) * (eye.pop ? 1.26 : 1);
        const eyeRx = (face.eyeShape === 'almond' || face.eyeShape === 'sharp' || face.eyeShape === 'hooded' ? 13.2 : 12) * eyeS;
        const eyeRy = Math.max(2, eye.height * eyeS);
        oval(0, 0, eyeRx, eyeRy, '#fffcf4', INK, 3);
        clipIris(eyeRx, eyeRy);
        const pr = eye.pupil * eyeS;
        const irisH = Math.min(eye.iris, eye.height * 0.85) * eyeS;
        const irisCol = face.eyeColor || INK;
        oval(lookX, 1 + lookY, pr, irisH, irisCol);
        if (face.eyeColor) oval(lookX, 1 + lookY, pr * 0.52, irisH * 0.58, INK);
        oval(lookX - 2.2, lookY - 3.8, 2.9, 2.9, 'white');
        c.restore();
        const lidAmt = clamp(eye.lid + squint, 0, 0.85);
        if (lidAmt > 0.06) {
          const lidY = lerp(-eyeRy * 0.92, -eyeRy * 0.12, lidAmt);
          c.save(); c.beginPath(); c.ellipse(0, 0, eyeRx + 1, eyeRy + 1, 0, 0, Math.PI * 2); c.clip();
          path(`M${-eyeRx - 2} ${lidY} H${eyeRx + 2} V${-eyeRy - 4} H${-eyeRx - 2}Z`, skin, null);
          line([-eyeRx, lidY], [eyeRx, lidY], 3.2, INK);
          c.restore();
          if (face.eyeShape === 'hooded') path(`M${-eyeRx * 0.85} ${lidY - 3.2} Q0 ${lidY - 5.5} ${eyeRx * 0.85} ${lidY - 2.8}`, null, shade, 2);
        }
        if (isFemale) { line([side * 10, -7], [side * 16, -11], 4, INK); line([side * 11, -2], [side * 16, -4], 3, INK); }
      }
      c.scale(side, 1);
      browCurve(eye, lerp(11.5, 10, u), browForLocalSide(side));
      c.restore();
    }

    // Nose smoothly fades out as the silhouette's own nose bridge emerges (zero double-nose overlap!)
    if (u < 0.48) {
      c.save();
      c.globalAlpha *= (1 - smoothstep((u - 0.14) / 0.34));
      c.translate(lerp(shift, 44, u), pitchY);
      drawNose(drawH, 'front', yaw, face, skin, shade, INK);
      c.restore();
    } else if (u > 0.72) {
      layer(smoothstep((u-.72)/.28),()=>drawNose(drawH,'profile',1,face,skin,shade,INK));
    }

    // Mouth / exact V3 styled lips smoothly sliding from 3/4 (shift, 46) to profile (48, 47)!
    c.save();
    const lipWeight=smoothstep((u-.35)/.55);
    layer(1-lipWeight,()=>{
      c.translate(lerp(shift,48,u),pitchY);
      drawStyledLips(drawH, { profile: false, yaw: lerp(yaw, 0.92, u), face, skin, mix, ink: INK, cream: CREAM, mood, mouthVals, realMouth, viseme: vis });
    });
    layer(lipWeight,()=>{
      c.translate(lerp(shift-48,0,u),pitchY*.6);
      drawStyledLips(drawH, { profile: true, yaw: 0, face, skin, mix, ink: INK, cream: CREAM, mood, mouthVals, realMouth, viseme: vis });
    });
    c.restore();
    c.restore(); // end facePath clip
    // Re-stroke ONLY the front rim (x > 8) so clipped far-eye edges look crisp WITHOUT drawing a double stroke over the sideburn/ear!
    if (u > 0.02) {
      c.save();
      c.beginPath();
      c.rect(8, headM.topY - 20, 140, (headM.botY - headM.topY) + 45);
      c.clip();
      paint(facePath, null, INK, 5);
      c.restore();
    }
  }

  // The beard follows the visible contour below the temporal bone into the nape.
  if(['chinCurtain','fullBeard'].includes(facialHair)&&v.deg>96&&v.deg<144){
    const d=smoothstep((v.deg-96)/48);
    const jawTurn=params.acting?Math.sin(Math.PI*d):0;
    layer(1-smoothstep((v.deg-122)/22),()=>{
      c.translate(lerp(0,47,d)+jawTurn*3,-d*6-jawTurn*1.5);c.scale(1-.68*d,1-d*.14-.055*jawTurn);
      drawExpandedFacialHair(drawH,'profile',headM,1,0,facialHair,hair,INK,isKid);
    });
  }

  // --- Fase 2: 3D-Anchored Eyewear (all 5) & Headwear (all 20) with 0°..180° foreshortening & occlusion ---
  const eyewear = spec.eyewear || (spec.glasses ? 'glasses' : 'none');
  if (eyewear && eyewear !== 'none' && v.deg < 102) {
    const ewAlpha = v.deg <= 92 ? 1 : 1 - smoothstep((v.deg - 92) / 10);
    const isSun = eyewear === 'sunglasses';
    const isRound = eyewear === 'round';
    const isVisor = eyewear === 'visor';
    const isGoggles = eyewear === 'goggles';
    const lensFill = isSun ? 'rgba(20,24,36,0.88)' : isVisor ? 'rgba(56,232,255,0.72)' : isGoggles ? 'rgba(255,210,115,0.58)' : 'rgba(215,240,255,0.28)';
    const frameCol = isSun ? '#1b1f2b' : isVisor ? '#1e2c3d' : isGoggles ? '#4a3526' : '#262d3d';
    c.save();
    c.globalAlpha *= ewAlpha;
    if (isVisor) {
      // Sleek sci-fi wraparound visor
      const u = v.regime === 'profile' ? 1 : (v.morphU || 0), yaw = v.regime === 'profile' ? 1 : v.yawV3, shift = yaw * 28;
      const ey = 11 + pitchY;
      const earX = lerp(-headM.cheekHalf * 0.96, -22, u);
      if (v.regime === 'profile' || v.deg >= 86) {
        const gx = 37 * clamp(headScaleX, 0.9, 1.12);
        path(`M${earX} ${ey - 9} H${gx + 13} Q${gx + 18} ${ey} ${gx + 11} ${ey + 11} L${earX + 12} ${ey + 9} Z`, lensFill, frameCol, 3.4);
        line([earX + 4, ey - 9], [gx + 13, ey - 9], 4.2, frameCol);
        line([gx - 4, ey - 5], [gx + 7, ey + 6], 2.4, 'rgba(255,255,255,0.72)');
      } else {
        const lX = lerp(shift - headM.cheekHalf * 0.86, 12, u);
        const rX = lerp(shift + headM.cheekHalf * 0.86, 48, u);
        line([lX, ey - 4], [earX, 13], 4.2, frameCol);
        path(`M${lX} ${ey - 12} Q${(lX + rX) * 0.5} ${ey - 16} ${rX} ${ey - 12} Q${rX + 4} ${ey + 2} ${rX - 4} ${ey + 12} Q${(lX + rX) * 0.5} ${ey + 15} ${lX + 4} ${ey + 12} Q${lX - 4} ${ey + 2} ${lX} ${ey - 12} Z`, lensFill, frameCol, 3.4);
        line([lX + 8, ey - 7], [lX + 24, ey + 6], 2.8, 'rgba(255,255,255,0.68)');
        line([rX - 24, ey - 6], [rX - 10, ey + 6], 2.0, 'rgba(255,255,255,0.45)');
      }
    } else if (v.regime === 'profile' || v.deg >= 86) {
      const gx = 37 * clamp(headScaleX, 0.9, 1.12), gy = 12 + pitchY;
      line([gx - 8, gy - 2], [-headM.rx * 0.92, 11], isGoggles ? 7.5 : 3.2, isGoggles ? '#2c2529' : frameCol);
      if (isGoggles) {
        oval(gx, gy, 14, 15, lensFill, frameCol, 5.2);
        oval(gx, gy, 14, 15, null, '#8f7254', 1.8);
        line([gx - 5, gy - 6], [gx + 5, gy + 5], 2.4, 'rgba(255,255,255,0.65)');
      } else if (isRound) {
        oval(gx, gy, 12, 13, lensFill, frameCol, 3.2);
      } else {
        path(`M${gx - 10} ${gy - 11} H${gx + 10} Q${gx + 13} ${gy - 11} ${gx + 12} ${gy + 9} Q${gx} ${gy + 13} ${gx - 10} ${gy + 9} Z`, lensFill, frameCol, 3.2);
      }
      if (isSun) line([gx - 5, gy - 6], [gx + 4, gy + 4], 2.0, 'rgba(255,255,255,0.42)');
    } else {
      const u = v.morphU, yaw = v.yawV3, shift = yaw * 28;
      const eyeSpacing = face.eyeSpacing || 1;
      const ey = 12 + pitchY;
      const rxBase = isGoggles ? 18.5 : isRound ? 15.5 : 17.5, ryBase = isGoggles ? 17.0 : isRound ? 15.5 : 13.5;
      const lX = lerp(shift - 26 * eyeSpacing, 26, u);
      const rX = lerp(shift + 26 * eyeSpacing, 41, u);
      const foreshortL = lerp(1 - Math.max(0, yaw) * 0.28, 0.55, u);
      const foreshortR = lerp(1 - Math.max(0, -yaw) * 0.28, 0.72, u);
      const earX = lerp(-headM.cheekHalf * 0.96, -22, u);
      line([lX - rxBase * foreshortL, ey - 2], [earX, 14], isGoggles ? 6.8 : 3.0, isGoggles ? '#2c2529' : frameCol);
      line([lX + rxBase * foreshortL * 0.85, ey - 1], [rX - rxBase * foreshortR * 0.85, ey - 1], isGoggles ? 5.2 : 3.2, frameCol);
      for (const [cx, fx, vis] of [[rX, foreshortR, 1 - smoothstep((u - 0.65) / 0.35)], [lX, foreshortL, 1]]) {
        if (vis < 0.05) continue;
        c.save(); c.globalAlpha *= vis;
        const rx = rxBase * fx, ry = ryBase;
        if (isGoggles) {
          oval(cx, ey, rx, ry, lensFill, frameCol, 5.0);
          oval(cx, ey, rx, ry, null, '#8f7254', 1.6);
          line([cx - rx * 0.42, ey - ry * 0.48], [cx + rx * 0.35, ey + ry * 0.42], 2.4, 'rgba(255,255,255,0.62)');
        } else if (isRound) {
          oval(cx, ey, rx, ry, lensFill, frameCol, 3.2);
          line([cx - rx * 0.4, ey - ry * 0.45], [cx - rx * 0.1, ey - ry * 0.15], 2.0, 'rgba(255,255,255,0.45)');
        } else {
          path(`M${cx - rx} ${ey - ry} H${cx + rx} Q${cx + rx + 2} ${ey} ${cx + rx * 0.82} ${ey + ry} H${cx - rx * 0.82} Q${cx - rx - 2} ${ey} ${cx - rx} ${ey - ry} Z`, lensFill, frameCol, 3.2);
          if (isSun) line([cx - rx * 0.45, ey - ry * 0.5], [cx + rx * 0.35, ey + ry * 0.45], 2.0, 'rgba(255,255,255,0.40)');
          else line([cx - rx * 0.52, ey - ry * 0.45], [cx - rx * 0.18, ey - ry * 0.1], 1.8, 'rgba(255,255,255,0.45)');
        }
        c.restore();
      }
    }
    c.restore();
  }

  if (headwear && headwear !== 'none') {
    const hwCol = spec.color || '#d94a3d';
    const hwDark = mix(hwCol, INK, 0.28);
    const hwLite = mix(hwCol, CREAM, 0.32);
    const cosY = Math.cos(v.deg * Math.PI / 180);
    const sinY = Math.sin(v.deg * Math.PI / 180);
    const topY = headM.topY;
    const botY = headM.botY;
    const rx = headM.rx;
    c.save();
    if (headwear === 'cap') {
      path(`M${-rx * 0.96} ${topY + 34} Q${-rx * 0.98} ${topY - 16} 0 ${topY - 14} Q${rx * 0.98} ${topY - 16} ${rx * 0.96} ${topY + 34} Q0 ${topY + 24} ${-rx * 0.96} ${topY + 34} Z`, hwCol, INK, 4.4);
      oval(0, topY - 14, 5.5, 3.8, hwDark, INK, 2.2);
      if (v.deg < 145) {
        const vx = sinY * 54, vw = lerp(rx * 0.95, 56, sinY);
        const vy = topY + 32;
        path(`M${vx - vw * 0.86} ${vy} Q${vx + sinY * 22} ${vy + 16 + cosY * 10} ${vx + vw} ${vy + 2} Q${vx} ${vy - 6} ${vx - vw * 0.86} ${vy} Z`, hwDark, INK, 4.0);
      } else {
        path(`M-18 ${topY + 28} Q0 ${topY + 18} 18 ${topY + 28} V${topY + 36} H-18 Z`, '#201d31', INK, 2.2);
      }
    } else if (headwear === 'propeller') {
      path(`M${-rx * 0.94} ${topY + 34} Q${-rx * 0.94} ${topY - 14} 0 ${topY - 12} Q${rx * 0.94} ${topY - 14} ${rx * 0.94} ${topY + 34} Q0 ${topY + 24} ${-rx * 0.94} ${topY + 34} Z`, '#3b7dd8', INK, 4.2);
      path(`M0 ${topY - 12} Q${-rx * 0.34} ${topY + 8} ${-rx * 0.36} ${topY + 30} L${rx * 0.36} ${topY + 30} Q${rx * 0.34} ${topY + 8} 0 ${topY - 12} Z`, '#e04f3e', INK, 2.4);
      line([0, topY - 12], [0, topY - 22], 3.8, INK);
      path(`M-28 ${topY - 22} Q0 ${topY - 29} 28 ${topY - 22} Q0 ${topY - 15} -28 ${topY - 22} Z`, '#f2c249', INK, 2.8);
      oval(0, topY - 22, 4.5, 4.5, '#e04f3e', INK, 1.8);
    } else if (headwear === 'beanie') {
      // Cozy knit beanie with folded ribbed cuff & crown pom-pom
      path(`M${-rx * 0.98} ${topY + 36} Q${-rx * 1.02} ${topY - 18} 0 ${topY - 16} Q${rx * 1.02} ${topY - 18} ${rx * 0.98} ${topY + 36} Z`, hwCol, INK, 4.4);
      path(`M${-rx * 1.02} ${topY + 22} Q0 ${topY + 12} ${rx * 1.02} ${topY + 22} L${rx * 0.98} ${topY + 42} Q0 ${topY + 32} ${-rx * 0.98} ${topY + 42} Z`, hwDark, INK, 4.0);
      for (let kx = -rx * 0.78; kx <= rx * 0.78; kx += 14) line([kx, topY + 21], [kx, topY + 38], 2.0, INK);
      oval(0, topY - 18, 12, 10, hwLite, INK, 3.2);
    } else if (headwear === 'hat') {
      // Classic fedora / sombrero with pinched crown, dark band, and 3D oval brim
      const brimW = rx * 1.42;
      path(`M${-brimW} ${topY + 26} Q0 ${topY + 42 + cosY * 6} ${brimW} ${topY + 26} Q0 ${topY + 12} ${-brimW} ${topY + 26} Z`, hwDark, INK, 4.2);
      path(`M${-rx * 0.88} ${topY + 24} L${-rx * 0.70} ${topY - 14} Q-14 ${topY - 22} 0 ${topY - 14} Q14 ${topY - 22} ${rx * 0.70} ${topY - 14} L${rx * 0.88} ${topY + 24} Q0 ${topY + 32} ${-rx * 0.88} ${topY + 24} Z`, hwCol, INK, 4.2);
      path(`M${-rx * 0.86} ${topY + 12} Q0 ${topY + 20} ${rx * 0.86} ${topY + 12} L${rx * 0.88} ${topY + 24} Q0 ${topY + 32} ${-rx * 0.88} ${topY + 24} Z`, '#23202d', INK, 2.4);
    } else if (headwear === 'ears') {
      // Cute rounded bear/cat ears with pink inner ear & 3D yaw depth sorting
      const sep = Math.max(12, Math.abs(cosY) * (rx * 0.64));
      const yBase = topY + 10;
      const list = [{ x: -sep, s: -1, z: -sinY }, { x: sep, s: 1, z: sinY }].sort((a, b) => a.z - b.z);
      for (const e of list) {
        oval(e.x, yBase - 6, 17, 17, hwCol, INK, 4.0);
        oval(e.x + sinY * 3, yBase - 5, 9.5, 9.5, '#f29cb8', INK, 2.0);
      }
    } else if (headwear === 'hijab') {
      // Graceful draped headscarf wrapping skull crown, sides, and neck/chin with clean even-odd face opening!
      const drapeW = rx * 1.12;
      if (v.deg >= 120) {
        path(`M${-drapeW} ${topY + 16} Q0 ${topY - 20} ${drapeW} ${topY + 16} L${drapeW * 1.06} ${botY + 18} Q0 ${botY + 28} ${-drapeW * 1.06} ${botY + 18} Z`, hwCol, INK, 4.6);
        path(`M${-drapeW * 0.68} ${topY + 28} Q0 ${topY + 48} ${drapeW * 0.68} ${topY + 28}`, null, hwDark, 2.4);
      } else {
        const u = v.regime === 'profile' ? 1 : (v.morphU || 0), shiftX = (v.regime === 'profile' ? 28 : v.yawV3 * 28);
        const cx = lerp(shiftX, 24, u), fw = lerp(headM.cheekHalf * 0.90, headM.cheekHalf * 0.72, u);
        const outerP = `M${-drapeW} ${topY + 18} Q0 ${topY - 20} ${drapeW} ${topY + 18} Q${drapeW * 1.08} ${botY - 6} ${drapeW * 0.90} ${botY + 18} Q0 ${botY + 28} ${-drapeW * 0.90} ${botY + 18} Q${-drapeW * 1.08} ${botY - 6} ${-drapeW} ${topY + 18} Z`;
        const hijabP = new Path2D(outerP);
        hijabP.ellipse(cx, 16 + pitchY * 0.25, fw, (botY - topY) * 0.39, 0, 0, Math.PI * 2);
        c.fillStyle = hwCol; c.fill(hijabP, 'evenodd');
        c.strokeStyle = INK; c.lineWidth = 4.2; c.stroke(new Path2D(outerP));
        c.beginPath(); c.ellipse(cx, 16 + pitchY * 0.25, fw, (botY - topY) * 0.39, 0, 0, Math.PI * 2); c.stroke();
        // Chin/neck draped fold
        path(`M${-rx * 0.92} ${botY - 2} Q0 ${botY + 14} ${rx * 0.92} ${botY - 2} L${rx * 0.84} ${botY + 20} Q0 ${botY + 28} ${-rx * 0.84} ${botY + 20} Z`, hwDark, INK, 3.4);
      }
    } else if (headwear === 'crown') {
      // Royal gold 5-point crown with ruby/sapphire/emerald gems
      const cw = rx * 0.76, cy = topY + 16;
      path(`M${-cw} ${cy} L${-cw * 1.08} ${cy - 30} L${-cw * 0.52} ${cy - 14} L0 ${cy - 36} L${cw * 0.52} ${cy - 14} L${cw * 1.08} ${cy - 30} L${cw} ${cy} Q0 ${cy + 10} ${-cw} ${cy} Z`, '#f5c542', INK, 3.8);
      path(`M${-cw} ${cy - 6} Q0 ${cy + 3} ${cw} ${cy - 6} L${cw} ${cy + 3} Q0 ${cy + 11} ${-cw} ${cy + 3} Z`, '#d99e26', INK, 2.2);
      oval(0, cy - 11, 5.2, 5.2, '#e03131', INK, 1.8);
      oval(-cw * 0.54, cy - 6, 4.0, 4.0, '#228be6', INK, 1.6);
      oval(cw * 0.54, cy - 6, 4.0, 4.0, '#2f9e44', INK, 1.6);
    } else if (headwear === 'helmet') {
      // Rounded motorcycle / safety helmet with tinted flip visor & racing stripe
      path(`M${-rx * 1.08} ${topY + 56} Q${-rx * 1.12} ${topY - 22} 0 ${topY - 20} Q${rx * 1.12} ${topY - 22} ${rx * 1.08} ${topY + 56} Q${rx * 0.96} ${topY + 72} ${rx * 0.72} ${topY + 54} Q0 ${topY + 40} ${-rx * 0.72} ${topY + 54} Q${-rx * 0.96} ${topY + 72} ${-rx * 1.08} ${topY + 56} Z`, hwCol, INK, 4.6);
      path(`M-9 ${topY - 19} H9 L7 ${topY + 38} H-7 Z`, CREAM, INK, 2.0);
      if (v.deg < 120) {
        const vx = sinY * 26, vw = lerp(rx * 0.88, rx * 0.62, Math.abs(sinY));
        path(`M${vx - vw} ${topY + 38} Q${vx} ${topY + 28} ${vx + vw} ${topY + 38} L${vx + vw * 0.92} ${topY + 62} Q${vx} ${topY + 70} ${vx - vw * 0.92} ${topY + 62} Z`, 'rgba(22,30,44,0.82)', INK, 3.6);
        line([vx - vw * 0.45, topY + 43], [vx - vw * 0.1, topY + 56], 2.6, 'rgba(255,255,255,0.55)');
      }
    } else if (headwear === 'hood') {
      // Dramatic dark hood wrapping crown, sides & casting a brow shadow
      const hoodCol = '#252130', hoodShade = '#17141f';
      const hdW = rx * 1.16;
      path(`M${-hdW} ${botY + 8} Q${-hdW * 1.06} ${topY + 12} 0 ${topY - 22} Q${hdW * 1.06} ${topY + 12} ${hdW} ${botY + 8} Q${hdW * 0.86} ${botY + 16} ${hdW * 0.66} ${botY + 2} Q${rx * 0.84} ${topY + 32} 0 ${topY + 20} Q${-rx * 0.84} ${topY + 32} ${-hdW * 0.66} ${botY + 2} Q${-hdW * 0.86} ${botY + 16} ${-hdW} ${botY + 8} Z`, hoodCol, INK, 4.6);
      if (v.deg < 120) {
        path(`M${-rx * 0.84} ${topY + 34} Q0 ${topY + 18} ${rx * 0.84} ${topY + 34} Q0 ${topY + 46} ${-rx * 0.84} ${topY + 34} Z`, hoodShade, null, 0);
      }
    } else if (headwear === 'mask') {
      // Stylized horror / hockey mask over face (visible 0°..105°) + elastic side strap
      const earX = v.regime === 'profile' ? -22 : lerp(-headM.cheekHalf * 0.96, -22, v.morphU || 0);
      line([earX, 12], [v.regime === 'profile' ? 38 : (v.yawV3 * 28), 12], 4.2, '#1e1c24');
      if (v.deg < 105) {
        const u = v.regime === 'profile' ? 1 : (v.morphU || 0);
        const mx = v.regime === 'profile' ? 34 : lerp(v.yawV3 * 28, 34, u);
        const mw = lerp(headM.cheekHalf * 0.92, 24, u);
        c.save(); c.translate(mx, 18 + pitchY * 0.4);
        path(`M${-mw} -42 Q0 -54 ${mw} -42 Q${mw * 1.04} 10 ${mw * 0.62} 44 Q0 56 ${-mw * 0.62} 44 Q${-mw * 1.04} 10 ${-mw} -42 Z`, '#f2efe6', INK, 4.0);
        oval(-mw * 0.42, -6, mw * 0.22, 10, '#14121a', INK, 2.2);
        oval(mw * 0.42, -6, mw * 0.22, 10, '#14121a', INK, 2.2);
        // Red hockey chevrons & breathing holes
        path(`M${-mw * 0.32} -28 L0 -36 L${mw * 0.32} -28 L0 -22 Z`, '#c92a2a', INK, 1.4);
        for (const [hx, hy] of [[-mw * 0.26, 20], [0, 20], [mw * 0.26, 20], [-mw * 0.16, 30], [mw * 0.16, 30]]) oval(hx, hy, 2.4, 2.4, '#1c1a24');
        c.restore();
      }
    } else if (headwear === 'tacticalHelmet') {
      // Matte olive/charcoal FAST tactical helmet with side rail & front NVG bracket
      const tacCol = '#3b4638', tacDark = '#262e24';
      path(`M${-rx * 1.06} ${topY + 46} Q${-rx * 1.08} ${topY - 20} 0 ${topY - 18} Q${rx * 1.08} ${topY - 20} ${rx * 1.06} ${topY + 46} L${rx * 0.94} ${topY + 56} Q0 ${topY + 34} ${-rx * 0.94} ${topY + 56} Z`, tacCol, INK, 4.6);
      // Side rail + front NVG mount
      path(`M${-rx * 0.98} ${topY + 34} H${-rx * 0.56} V${topY + 44} H${-rx * 0.98} Z`, tacDark, INK, 2.2);
      if (v.deg < 115) {
        const nx = sinY * 46;
        path(`M${nx - 11} ${topY + 12} H${nx + 11} V${topY + 30} H${nx - 11} Z`, '#1e2420', INK, 2.2);
        oval(nx, topY + 21, 4.2, 4.2, '#5a685c', INK, 1.4);
      }
    } else if (headwear === 'balaclava') {
      // Dark tactical ski mask covering skull, jaw & neck with oval eye cutout!
      const skiCol = '#22252e';
      const sx = v.regime === 'profile' ? 28 : (v.yawV3 * 28);
      if (v.deg >= 115) {
        oval(0, 2, rx * 1.02, (botY - topY) * 0.54, skiCol, INK, 4.8);
      } else {
        const u = v.regime === 'profile' ? 1 : (v.morphU || 0);
        const cx = lerp(sx, 30, u), cw = lerp(rx * 0.62, 22, u), cy = 12 + pitchY;
        // Full balaclava hood with clean eye-window cutout using even-odd path
        const maskP = new Path2D();
        maskP.ellipse(0, 2, rx * 1.04, (botY - topY) * 0.56, 0, 0, Math.PI * 2);
        maskP.ellipse(cx, cy, cw, 18, 0, 0, Math.PI * 2);
        c.fillStyle = skiCol; c.fill(maskP, 'evenodd');
        c.strokeStyle = INK; c.lineWidth = 4.4;
        c.beginPath(); c.ellipse(0, 2, rx * 1.04, (botY - topY) * 0.56, 0, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.ellipse(cx, cy, cw, 18, 0, 0, Math.PI * 2); c.stroke();
        // Ribbed mouth vent lines
        for (const vy of [42, 49]) line([cx - cw * 0.42, vy], [cx + cw * 0.42, vy], 1.8, '#3a404f');
      }
    } else if (headwear === 'veil') {
      // Delicate translucent white veil framing the sides cleanly (never fogging over eyes/mouth!) + pearl comb
      const vx = -sinY * 18;
      for (const sgn of [-1, 1]) {
        path(`M${sgn * rx * 0.54} ${topY + 8} Q${sgn * rx * 1.24 + vx * 0.5} ${topY + 42} ${sgn * rx * 1.18 + vx} ${botY + 34} L${sgn * rx * 0.82 + vx * 0.8} ${botY + 30} Q${sgn * rx * 0.96 + vx * 0.4} ${topY + 44} ${sgn * rx * 0.42} ${topY + 14} Z`, 'rgba(255,252,248,0.58)', 'rgba(195,205,218,0.90)', 2.2);
      }
      // Pearl comb at crown
      path(`M${-rx * 0.58} ${topY + 12} Q0 ${topY - 4} ${rx * 0.58} ${topY + 12}`, null, '#f2d272', 4.0);
      for (const px of [-24, -12, 0, 12, 24]) oval(px, topY + 6 + Math.abs(px) * 0.14, 3.2, 3.2, '#ffffff', INK, 1.2);
    } else if (headwear === 'tiara') {
      // Elegant silver/gold filigree tiara with sparkling central gem
      const tw = rx * 0.68, ty = topY + 20;
      path(`M${-tw} ${ty} Q${-tw * 0.5} ${ty - 14} 0 ${ty - 24} Q${tw * 0.5} ${ty - 14} ${tw} ${ty} Q0 ${ty - 6} ${-tw} ${ty} Z`, '#e4ecf5', INK, 2.8);
      path(`M${-tw * 0.72} ${ty - 2} L${-tw * 0.36} ${ty - 16} L0 ${ty - 4} L${tw * 0.36} ${ty - 16} L${tw * 0.72} ${ty - 2}`, null, '#f2d272', 2.2);
      oval(0, ty - 14, 5.2, 6.2, '#66e3ff', INK, 1.6);
      oval(-1.5, ty - 16, 1.8, 1.8, '#ffffff');
      oval(-tw * 0.42, ty - 8, 3.2, 3.2, '#ffffff', INK, 1.2);
      oval(tw * 0.42, ty - 8, 3.2, 3.2, '#ffffff', INK, 1.2);
    } else if (headwear === 'horns') {
      // El Diablo 3D curved horns projecting with true yaw separation (fitted cleanly inside top frame)
      const sep = Math.max(8, Math.abs(cosY) * 30);
      const yBase = topY + 14;
      const hornsList = [
        { x: -sep, s: -1, z: -sinY },
        { x: sep, s: 1, z: sinY }
      ].sort((a, b) => a.z - b.z);
      for (const h of hornsList) {
        const bend = h.s * (24 * Math.abs(cosY) + 10) + sinY * 14;
        path(`M${h.x - 9} ${yBase + 6} Q${h.x + bend * 0.6} ${yBase - 18} ${h.x + bend} ${yBase - 36} Q${h.x + bend * 0.25} ${yBase - 14} ${h.x + 9} ${yBase + 6} Z`, '#c92a2a', INK, 3.8);
      }
    } else if (headwear === 'headband') {
      path(`M${-rx * 0.96} ${topY + 28} Q0 ${topY + 18} ${rx * 0.96} ${topY + 28} L${rx * 0.94} ${topY + 42} Q0 ${topY + 32} ${-rx * 0.94} ${topY + 42} Z`, hwCol, INK, 3.6);
      path(`M${-rx * 0.92} ${topY + 35} Q0 ${topY + 25} ${rx * 0.92} ${topY + 35}`, null, CREAM, 2.2);
    } else if (headwear === 'beret') {
      path(`M${-rx * 1.04} ${topY + 22} Q${-rx * 0.6} ${topY - 22} ${rx * 0.35} ${topY - 15} Q${rx * 1.15} ${topY - 4} ${rx * 0.92} ${topY + 24} Q0 ${topY + 14} ${-rx * 1.04} ${topY + 22} Z`, hwCol, INK, 4.2);
      line([4, topY - 15], [10, topY - 25], 3.8, INK);
    } else if (headwear === 'bandana') {
      path(`M${-rx * 0.96} ${topY + 26} Q0 ${topY + 14} ${rx * 0.96} ${topY + 26} L${rx * 0.96} ${topY + 40} Q0 ${topY + 30} ${-rx * 0.96} ${topY + 40} Z`, hwCol, INK, 3.8);
      if (v.deg > 35) {
        const kx = lerp(-rx * 0.95, 0, Math.max(0, (v.deg - 90) / 90));
        path(`M${kx} ${topY + 32} L${kx - 24} ${topY + 52} L${kx - 14} ${topY + 58} L${kx + 4} ${topY + 38} Z`, hwDark, INK, 3.2);
      }
    } else if (headwear === 'headset') {
      path(`M${-rx * 1.04} 14 Q${-rx * 1.08} ${topY - 20} 0 ${topY - 18} Q${rx * 1.08} ${topY - 20} ${rx * 1.04} 14`, null, '#2b3242', 7.0);
      const earX = lerp(-headM.cheekHalf * 0.98, -22, v.morphU || (v.regime === 'profile' ? 1 : 0));
      if (v.deg < 110) {
        oval(earX, 16, 11, 17, hwCol, INK, 3.6);
        // Tactical boom microphone curving toward mouth
        path(`M${earX + 4} 24 Q${earX + 26} 46 ${earX + 44} 46`, null, '#1e2430', 3.0);
        oval(earX + 46, 46, 4.5, 3.5, '#1e2430', INK, 1.4);
      }
      if (v.deg < 65) oval(headM.cheekHalf * 0.98, 16, 11, 17, hwCol, INK, 3.6);
    } else if (headwear === 'bow') {
      const bx = sinY * 12, by = topY + 2;
      path(`M${bx} ${by} L${bx - 24} ${by - 14} Q${bx - 30} ${by} ${bx - 22} ${by + 12} Z M${bx} ${by} L${bx + 24} ${by - 14} Q${bx + 30} ${by} ${bx + 22} ${by + 12} Z`, hwCol, INK, 3.4);
      oval(bx, by, 7, 7, hwDark, INK, 2.8);
    }
    c.restore();
  }
  c.restore();

  // Optional 3D proxy debug overlays (strictly OFF in artistic mode!)
  if (debug.proxy) {
    c.save();
    c.strokeStyle = 'rgba(72, 245, 215, 0.36)';
    c.lineWidth = 1;
    for (const [ia, ib, ic] of proxy.triangles) {
      const va = worldVerts[ia], vb = worldVerts[ib], vc = worldVerts[ic];
      const nz = (vb.x - va.x) * (vc.y - va.y) - (vb.y - va.y) * (vc.x - va.x);
      if (nz <= 0) continue;
      const pa = projectedVerts[ia], pb = projectedVerts[ib], pc = projectedVerts[ic];
      c.beginPath(); c.moveTo(pa.x, pa.y); c.lineTo(pb.x, pb.y); c.lineTo(pc.x, pc.y); c.closePath(); c.stroke();
    }
    c.restore();
  }
  if (debug.bones) {
    c.save();
    c.strokeStyle = '#ffeb3b'; c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(centerProj.x, centerProj.y); c.lineTo(lm.crownTop.proj.x, lm.crownTop.proj.y);
    c.moveTo(centerProj.x, centerProj.y); c.lineTo(lm.noseTip.proj.x, lm.noseTip.proj.y);
    c.moveTo(centerProj.x, centerProj.y); c.lineTo(lm.chin.proj.x, lm.chin.proj.y);
    c.stroke();
    c.restore();
  }
  if (debug.landmarks) {
    c.save();
    for (const l of Object.values(lm)) {
      const col = l.visible ? '#38ff9c' : '#ff3864';
      c.beginPath(); c.arc(l.proj.x, l.proj.y, 3.8, 0, Math.PI * 2);
      c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
      if (debug.normals) {
        c.strokeStyle = col; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(l.proj.x, l.proj.y); c.lineTo(l.proj.x + l.normal.x * 16, l.proj.y - l.normal.y * 16); c.stroke();
      }
    }
    c.restore();
  }
}
