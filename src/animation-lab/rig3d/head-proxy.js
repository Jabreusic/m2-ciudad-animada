// M2 Animation Laboratory — Phase A: Invisible 3D Parametric Head Proxy Driving 2D Cartoon Art
// Continuous analytic 3D surface + low-res raycast proxy mesh + persistent 3D landmarks
// calibrated to approved V3 metrics (Ciwa & Joan).
//
// Key guarantee:
//   - Smooth 2D cartoon silhouette extracted directly from the continuous 3D horizon rim
//     (zero discrete triangle sawtooth!), seamlessly incorporating the true 3D nose, lips,
//     and chin profile ridge at oblique/profile angles.
//   - Hairlines & fades projected as smooth 3D surface curves clipped inside the 2D silhouette.
//   - Real 3D surface-normal + proxy-mesh raycast occlusion for far eye & far ear (zero ghosting).
//   - Debug mode shows the invisible 3D proxy mesh, bones, landmarks, and normals; artistic mode
//     shows ONLY clean 2D cartoon line art faithful to V3.

import { Vector3 as V, Quaternion, Euler } from '../../../vendor/three.module.js';
import { computeSkeleton } from '../../character-v3.js';
import { buildHeadMetrics } from '../../character-face.js';
import { eyeMotion, mouthMotion } from '../../face-motion.js';
import { isOccludedByProxy, traceClosedSmoothPath } from './camera.js';

const INK = '#201d31';
const CREAM = '#fff4db';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smoothstep = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

function mix(a, b, f) {
  const ch = [1, 3, 5].map((i) =>
    Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f)
  );
  return 'rgb(' + ch.join(',') + ')';
}

/**
 * Evaluate a continuous point on the sculpted 3D parametric head surface for any (theta, phi).
 *   theta in [-PI, PI]: 0 = face front (+Z), +PI/2 = +X, +-PI = back (-Z)
 *   phi   in [-PI/2, PI/2]: -PI/2 = chin bottom, 0 = mid-cheek, +PI/2 = crown top
 * Matches approved V3 headM proportions (front width, jaw/chin taper, full rounded cranium depth,
 * and sculpted profile nose/lips/chin silhouette on the +Z meridian).
 */
function sampleHeadSurfaceLocal(m, face, theta, phi, jawDropY = 0) {
  const topH = -m.topY;
  const botH = m.botY;
  const rx = m.rx;
  const rz = rx * 0.94; // Full 3D cranium depth (never flattens across 360°)

  const sinP = Math.sin(phi);
  const cosP = Math.cos(phi);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const v = phi / Math.PI + 0.5; // 0 = chin .. 1 = crown

  // Smooth V3 vertical width profile (chin -> jaw -> cheek -> temple -> crown)
  let widthAtY;
  if (v < 0.24) widthAtY = lerp(m.chinHalf * 1.18, m.jawHalf * 1.02, smoothstep(v / 0.24));
  else if (v < 0.54) widthAtY = lerp(m.jawHalf * 1.02, m.cheekHalf * 1.02, smoothstep((v - 0.24) / 0.30));
  else widthAtY = lerp(m.cheekHalf * 1.02, m.templeHalf * 0.99, smoothstep((v - 0.54) / 0.46));

  let yLocal = sinP >= 0 ? sinP * topH : sinP * botH;
  const radX = cosP * widthAtY;
  let radZ = cosP * rz;

  // Sculpted 3D facial relief along the front meridian (+Z) so true profile silhouette
  // naturally shows V3 nose bridge/tip, lips, and chin!
  if (cosT > 0.55) {
    const ns = face.noseShape || 'button';
    const nLen = face.noseLength || 1;
    const noseOut = (ns === 'flat' ? 7.5 : ns === 'broad' ? 12.0 : ns === 'long' ? 16.5 : 11.0) * nLen;
    const lipOut = 2.8 + (face.lipFullness || 0.4) * 3.6;
    const chinOut = face.chinShape === 'square' ? 3.5 : face.chinShape === 'receded' ? -4.5 : 1.0;

    const focus = smoothstep((cosT - 0.55) / 0.45);
    const fPow = focus * focus;
    const noseBump = Math.exp(-Math.pow((yLocal - (-22)) / 8.5, 2)) * noseOut * fPow;
    const lipBump = Math.exp(-Math.pow((yLocal - (-46)) / 6.5, 2)) * lipOut * fPow;
    const chinBump = Math.exp(-Math.pow((yLocal - (-botH + 10)) / 9.5, 2)) * chinOut * fPow;
    radZ += noseBump + lipBump + chinBump;
  }

  // Subtle lower-jaw opening deformation on mouth/chin front zone
  if (jawDropY > 0.01 && yLocal < -44 && cosT > 0.1) {
    yLocal -= jawDropY * 0.42 * smoothstep((-44 - yLocal) / 24) * smoothstep((cosT - 0.1) / 0.6);
  }

  return new V(sinT * radX, yLocal, cosT * radZ);
}

/**
 * Build the invisible low-res 3D head proxy mesh + persistent 3D landmarks calibrated
 * directly to approved V3 metrics (Ciwa & Joan).
 */
export function buildHeadProxy3D(spec, index = 0) {
  const skel = computeSkeleton(spec, index);
  const face = skel.face;
  const m = buildHeadMetrics(face, skel);
  const rx = m.rx;
  const rz = rx * 0.94;
  const topH = -m.topY;
  const botH = m.botY;

  // Low-res raycast & debug proxy mesh (10 lat x 18 lon = 180 verts)
  const latSteps = 10, lonSteps = 18;
  const localVerts = [];
  const localNormals = [];
  const triangles = [];
  for (let i = 0; i <= latSteps; i++) {
    const phi = (i / latSteps - 0.5) * Math.PI;
    for (let j = 0; j < lonSteps; j++) {
      const theta = (j / lonSteps) * Math.PI * 2;
      const p = sampleHeadSurfaceLocal(m, face, theta, phi, 0);
      localVerts.push(p);
      localNormals.push(new V(Math.sin(theta) * Math.cos(phi), Math.sin(phi), Math.cos(theta) * Math.cos(phi)).normalize());
    }
  }
  for (let i = 0; i < latSteps; i++) {
    for (let j = 0; j < lonSteps; j++) {
      const jn = (j + 1) % lonSteps;
      const a = i * lonSteps + j, b = i * lonSteps + jn, c = (i + 1) * lonSteps + jn, d = (i + 1) * lonSteps + j;
      triangles.push([a, b, c], [a, c, d]);
    }
  }

  // Persistent 3D surface landmarks matching exact V3 front & profile proportions
  const esp = face.eyeSpacing || 1;
  const eyeTheta = Math.asin(clamp((25 * esp) / rx, 0.25, 0.56));
  const eyePhi = Math.asin(clamp(-13 / botH, -0.5, 0.5));
  const browPhi = Math.asin(clamp(3 / topH, -0.5, 0.5));
  const nosePhi = Math.asin(clamp(-23 / botH, -0.6, 0.2));
  const mouthPhi = Math.asin(clamp(-46 / botH, -0.85, 0.0));
  const cheekPhi = Math.asin(clamp(-29 / botH, -0.6, 0.0));
  const earPhi = Math.asin(clamp(-16 / botH, -0.5, 0.5));

  const onSurf = (theta, phi, zPad = 1.5, jawWeight = 0) => {
    const p = sampleHeadSurfaceLocal(m, face, theta, phi, 0);
    const n = new V(Math.sin(theta) * Math.cos(phi), Math.sin(phi), Math.cos(theta) * Math.cos(phi)).normalize();
    return { pos: p.clone().addScaledVector(n, zPad), normal: n, jawWeight };
  };

  const landmarks = {
    eyeL: onSurf(-eyeTheta, eyePhi, 1.5),
    eyeR: onSurf(eyeTheta, eyePhi, 1.5),
    browL: onSurf(-eyeTheta, browPhi, 2.0),
    browR: onSurf(eyeTheta, browPhi, 2.0),
    noseBridge: onSurf(0, Math.asin(-10 / botH), 1.5),
    noseTip: onSurf(0, nosePhi, 1.2),
    nostrilL: onSurf(-0.14 * (face.noseWidth || 1), Math.asin(-26 / botH), 1.2),
    nostrilR: onSurf(0.14 * (face.noseWidth || 1), Math.asin(-26 / botH), 1.2),
    cheekL: onSurf(-0.68, cheekPhi, 1.0),
    cheekR: onSurf(0.68, cheekPhi, 1.0),
    mouthCenter: onSurf(0, mouthPhi, 1.2, 0.35),
    mouthL: onSurf(-0.34 * (face.mouthWidth || 1), mouthPhi, 1.0, 0.25),
    mouthR: onSurf(0.34 * (face.mouthWidth || 1), mouthPhi, 1.0, 0.25),
    lipTop: onSurf(0, Math.asin(-43 / botH), 1.2, 0.0),
    lipBot: onSurf(0, Math.asin(-49 / botH), 1.2, 1.0),
    chin: onSurf(0, Math.asin((-botH + 4) / botH), 1.0, 1.0),
    // Ears anchored cleanly at jaw/temple hinge slightly behind midline (theta = ±1.74 rad ≈ ±100° -> matching V3 profile x=-22!)
    earL: onSurf(-1.74, earPhi, 0.5),
    earR: onSurf(1.74, earPhi, 0.5),
    crownTop: { pos: new V(0, topH, 0), normal: new V(0, 1, 0), jawWeight: 0 },
    occiput: onSurf(Math.PI, 0.1, 1.0),
    nape: onSurf(Math.PI, -0.55, 1.0)
  };

  // Smooth 3D curly top dome landmarks for Joan (curlyFade)
  const hairCrownPoints = [];
  if (spec.style === 'curlyFade') {
    const vol = spec.hairConfig?.volume || 0.65;
    for (let ring = 0; ring < 3; ring++) {
      const phi = lerp(1.22, 0.52, ring / 2);
      const count = 7 + ring * 5;
      for (let k = 0; k < count; k++) {
        const theta = (k / count) * Math.PI * 2;
        // Keep curls neatly above Joan's clean straight forehead hairline!
        if (Math.cos(theta) > 0.35 && phi < 0.78) continue;
        const p = sampleHeadSurfaceLocal(m, face, theta, phi, 0);
        const n = new V(Math.sin(theta) * Math.cos(phi), Math.sin(phi), Math.cos(theta) * Math.cos(phi)).normalize();
        hairCrownPoints.push({
          pos: p.clone().addScaledVector(n, 3.5 * vol),
          normal: n,
          r: (11.5 - ring * 0.8) * vol
        });
      }
    }
  }

  return {
    spec, index, skel, face, headM: m, rx, rz, topH, botH,
    localVerts, localNormals, triangles, landmarks, hairCrownPoints
  };
}

/**
 * Evaluate the continuous 3D head horizon silhouette (smooth, zero sawtooth!)
 * by sampling 56 angles around the head center and marching each ray onto the exact
 * tangent horizon of the continuous sculpted 3D surface!
 */
function computeSmoothSilhouette3D(proxy, q, headWorldPos, scale, jawDropY, camera) {
  const { headM: m, face } = proxy;
  const invQ = q.clone().invert();
  // Camera view direction (+Z in world) expressed in head-local coordinates
  const viewLocal = new V(0, 0, 1).applyQuaternion(invQ).normalize();
  // Build an orthonormal basis (uAxis, vAxis) perpendicular to viewLocal!
  const upHint = Math.abs(viewLocal.y) < 0.92 ? new V(0, 1, 0) : new V(1, 0, 0);
  const uAxis = new V().crossVectors(upHint, viewLocal).normalize();
  const vAxis = new V().crossVectors(viewLocal, uAxis).normalize();

  const steps = 64;
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    // Direction in the silhouette plane perpendicular to camera view
    const rimDir = uAxis.clone().multiplyScalar(Math.cos(a)).addScaledVector(vAxis, Math.sin(a)).normalize();
    // Search smoothly along viewLocal (coarse sweep + local refinement) to capture the true
    // outermost tangent without discrete bucket popping during slow head turns.
    let bestProj = null, bestR = -1, bestShift = 0;
    const centerP = camera.project(headWorldPos);
    const probe = (shift) => {
      const dir = rimDir.clone().addScaledVector(viewLocal, shift).normalize();
      const phi = Math.asin(clamp(dir.y, -0.995, 0.995));
      const theta = Math.atan2(dir.x, dir.z);
      const lp = sampleHeadSurfaceLocal(m, face, theta, phi, jawDropY);
      const wp = lp.multiplyScalar(scale).applyQuaternion(q).add(headWorldPos);
      const pr = camera.project(wp);
      const r = Math.hypot(pr.x - centerP.x, pr.y - centerP.y);
      if (r > bestR) { bestR = r; bestProj = [pr.x, pr.y]; bestShift = shift; }
    };
    for (const shift of [-0.18, -0.09, 0, 0.09, 0.18, 0.27]) probe(shift);
    for (const step of [0.04, 0.015]) {
      const c0 = bestShift;
      probe(c0 - step);
      probe(c0 + step);
    }
    pts.push(bestProj);
  }
  return pts;
}

/**
 * Evaluate the 3D head proxy at (yaw, pitch, roll, jawOpen, expression, viseme, gaze, blink).
 */
export function evaluateHeadProxy3D(proxy, params, camera) {
  const {
    headWorldPos = new V(0, 360, 0),
    yaw = 0,
    pitch = 0,
    roll = 0,
    jawOpen = 0,
    viseme = 'closed',
    expression = 'neutral',
    smile = 0,
    blink = 0,
    squint = 0,
    gazeX = 0,
    gazeY = 0,
    browRaiseL = 0,
    browRaiseR = 0,
    speaking = false
  } = params;

  const q = new Quaternion().setFromEuler(new Euler(pitch, yaw, -roll, 'YXZ'));
  const scale = proxy.skel.headScale || 1;
  const jawDropY = clamp(jawOpen, 0, 1) * 14;

  // Transform low-res proxy vertices for real 3D raycast occlusion & debug wireframe
  const worldVerts = proxy.localVerts.map((lv) =>
    lv.clone().multiplyScalar(scale).applyQuaternion(q).add(headWorldPos)
  );
  const projectedVerts = worldVerts.map((v) => camera.project(v));
  const centerProj = camera.project(headWorldPos);

  // Transform & raycast-test every persistent 3D landmark
  const lm = {};
  for (const [key, def] of Object.entries(proxy.landmarks)) {
    const lp = def.pos.clone();
    if (def.jawWeight > 0) lp.y -= jawDropY * def.jawWeight;
    const wp = lp.multiplyScalar(scale).applyQuaternion(q).add(headWorldPos);
    const wn = def.normal.clone().applyQuaternion(q).normalize();
    const proj = camera.project(wp);
    const occluded = isOccludedByProxy(wp, worldVerts, proxy.triangles, 4.0);
    const frontFacing = wn.z;
    lm[key] = { world: wp, normal: wn, proj, occluded, frontFacing, visible: !occluded && frontFacing > -0.05 };
  }

  // Transform 3D curly crown points (Joan)
  const hairCurls = proxy.hairCrownPoints.map((cp) => {
    const wp = cp.pos.clone().multiplyScalar(scale).applyQuaternion(q).add(headWorldPos);
    const wn = cp.normal.clone().applyQuaternion(q).normalize();
    return { world: wp, normal: wn, proj: camera.project(wp), r: cp.r * scale };
  });

  // Smooth continuous 3D horizon silhouette (zero sawtooth!)
  const silhouettePts = computeSmoothSilhouette3D(proxy, q, headWorldPos, scale, jawDropY, camera);
  const silhouettePath = traceClosedSmoothPath(silhouettePts);

  return {
    proxy,
    params: { yaw, pitch, roll, jawOpen, viseme, expression, smile, blink, squint, gazeX, gazeY, browRaiseL, browRaiseR, speaking },
    headWorldPos,
    quaternion: q,
    scale,
    camera,
    worldVerts,
    projectedVerts,
    centerProj,
    landmarks: lm,
    hairCurls,
    silhouettePts,
    silhouettePath
  };
}

/**
 * Project a smooth 3D latitude/hairline ribbon on the parametric head surface into a 2D Path2D
 * clipped inside the smooth cartoon head silhouette (ZERO low-res triangle zigzags!).
 */
function projectHairBandPath(evalHead, phiFn, fillAbove = true) {
  const { proxy, quaternion: q, headWorldPos, scale, camera, centerProj } = evalHead;
  const { headM: m, face } = proxy;
  // Sample visible (+Z facing) curve points along theta in [-PI, PI]
  const pts = [];
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const theta = -Math.PI + (i / N) * Math.PI * 2;
    const phi = phiFn(theta);
    const lp = sampleHeadSurfaceLocal(m, face, theta, phi, 0);
    const wn = new V(Math.sin(theta) * Math.cos(phi), Math.sin(phi), Math.cos(theta) * Math.cos(phi)).applyQuaternion(q);
    const wp = lp.multiplyScalar(scale).applyQuaternion(q).add(headWorldPos);
    const pr = camera.project(wp);
    pts.push({ x: pr.x, y: pr.y, z: wn.z });
  }
  // Keep front-facing segment sorted by X for a razor-smooth clipped cartoon hairline curve!
  const front = pts.filter((p) => p.z >= -0.05).sort((a, b) => a.x - b.x);
  if (front.length < 2) return null;
  const p = new Path2D();
  p.moveTo(front[0].x - 60, front[0].y);
  p.lineTo(front[0].x, front[0].y);
  for (let i = 1; i < front.length; i++) p.lineTo(front[i].x, front[i].y);
  const last = front[front.length - 1];
  p.lineTo(last.x + 60, last.y);
  const capY = fillAbove ? centerProj.y - 160 * scale : centerProj.y + 160 * scale;
  p.lineTo(last.x + 60, capY);
  p.lineTo(front[0].x - 60, capY);
  p.closePath();
  return p;
}

/**
 * Render crisp 2D cartoon head art driven purely by the evaluated invisible 3D head proxy.
 */
export function renderHeadFromProxy3D(c, evalHead, debug = {}) {
  const { proxy, params, worldVerts, projectedVerts, centerProj, landmarks: lm, hairCurls, silhouettePath, scale } = evalHead;
  const { spec, face, rx, topH, botH } = proxy;
  const skin = spec.skin || '#cf8e66';
  const hair = spec.hair || '#231c26';
  const style = spec.style || 'short';
  const shade = mix(skin, '#580e2a', 0.28);
  const skinFar = mix(skin, INK, 0.14);
  const blushCol = mix(skin, '#ff6250', 0.25 + (face.cheekFullness || 0) * 0.12);

  const paint = (p, fill, stroke = INK, w = 4.6) => {
    if (!p) return;
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p); }
  };
  const oval = (x, y, orx, ory, fill, stroke = null, w = 4, rot = 0) => {
    const p = new Path2D();
    p.ellipse(x, y, Math.max(0.5, orx), Math.max(0.5, ory), rot, 0, Math.PI * 2);
    paint(p, fill, stroke, w);
  };

  const drawEar3D = (earLm, sideSign, fill) => {
    const es = (face.earSize || 1) * scale;
    const sh = face.earShape || 'normal';
    const baseRx = (sh === 'small' ? 8.5 : sh === 'protruding' ? 16.0 : 12.5) * es;
    const baseRy = (sh === 'small' ? 12 : 16.0) * es;
    const flatF = clamp(0.68 + 0.32 * Math.abs(earLm.normal.x), 0.60, 1);
    const erx = baseRx * flatF;
    c.save();
    c.translate(earLm.proj.x, earLm.proj.y);
    c.rotate(params.roll);
    oval(0, 0, erx, baseRy, fill, INK, 4.2);
    oval(sideSign * 0.8, 1, erx * 0.48, baseRy * 0.52, shade, null, 0);
    c.restore();
  };

  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // 1. Far ear(s) drawn BEHIND the head silhouette (true 3D Z depth!)
  const ears = [{ lm: lm.earL, side: -1 }, { lm: lm.earR, side: 1 }].sort((a, b) => a.lm.world.z - b.lm.world.z);
  for (const e of ears) {
    if (e.lm.world.z < evalHead.headWorldPos.z - 2) {
      const distFromCenter = Math.hypot(e.lm.proj.x - centerProj.x, e.lm.proj.y - centerProj.y);
      if (distFromCenter > rx * 0.48 * scale) drawEar3D(e.lm, e.side, skinFar);
    }
  }

  // 2. Smooth V3-faithful outer cartoon silhouette (nose, lips, chin & jaw are the edge in profile!)
  paint(silhouettePath, skin, INK, 5.0);

  // 3. Smooth clipped hair, fade, blush, and stubble layers driven by 3D surface curves!
  c.save();
  c.clip(silhouettePath);

  const hairFadeLow = mix(skin, hair, 0.34);
  const hairFadeMid = mix(skin, hair, 0.65);

  if (style === 'monkBald') {
    // Ciwa approved monkBald: bald dome on top, smooth dark wraparound hair on back/sides!
    const rearVis = smoothstep((-lm.noseBridge.normal.z + 0.35) / 0.85);
    // Lower fringe curve around sides and nape (dips behind ears, rises over nape, opens on forehead)
    const fringeTop = projectHairBandPath(evalHead, (th) => {
      const backness = smoothstep((-Math.cos(th) + 0.15) / 0.9);
      return lerp(-0.55, 0.42, backness);
    }, false);
    const napeSkin = projectHairBandPath(evalHead, () => -0.78, false);
    if (fringeTop) {
      // Mask out front face below eyes so hair only wraps sides & back!
      paint(fringeTop, hair, null, 0);
    }
    if (napeSkin) paint(napeSkin, skin, null, 0);
    // Keep front face skin clean over forehead & cheeks when facing camera
    if (lm.noseBridge.normal.z > 0.1) {
      const f = lm.noseBridge.proj;
      oval(f.x, f.y + 8 * scale, rx * 0.82 * scale * clamp(lm.noseBridge.normal.z, 0.5, 1), botH * 0.96 * scale, skin);
    }
    // Glossy bald-top crown highlight matching V3!
    if (lm.crownTop.normal.y > 0.25) {
      c.save();
      c.translate(lm.crownTop.proj.x, lm.crownTop.proj.y + 16 * scale);
      c.rotate(params.roll);
      c.strokeStyle = mix(skin, CREAM, 0.42);
      c.lineWidth = 5.2 * scale;
      c.beginPath();
      c.moveTo(-22 * scale, 4); c.quadraticCurveTo(0, -6, 22 * scale, 4);
      c.stroke();
      c.restore();
    }
  } else if (style === 'curlyFade') {
    // Joan approved curlyFade: smooth 2-step taper fade + crisp straight hairline!
    const lowBand = projectHairBandPath(evalHead, (th) => {
      const isFront = smoothstep((Math.cos(th) - 0.18) / 0.42);
      return lerp(-0.34, 0.62, isFront);
    }, true);
    const midBand = projectHairBandPath(evalHead, (th) => {
      const isFront = smoothstep((Math.cos(th) - 0.18) / 0.42);
      return lerp(-0.08, 0.62, isFront);
    }, true);
    const topBand = projectHairBandPath(evalHead, (th) => {
      const isFront = smoothstep((Math.cos(th) - 0.20) / 0.38);
      return lerp(0.32, 0.62, isFront);
    }, true);
    paint(lowBand, hairFadeLow, null, 0);
    paint(midBand, hairFadeMid, null, 0);
    paint(topBand, hair, null, 0);
  } else {
    const cap = projectHairBandPath(evalHead, (th) => lerp(-0.28, 0.56, smoothstep((Math.cos(th) - 0.2) / 0.4)), true);
    paint(cap, hair, null, 0);
  }

  // Cheek blush from persistent 3D landmarks
  for (const ck of [lm.cheekL, lm.cheekR]) {
    if (ck.frontFacing > 0.20 && !ck.occluded) {
      oval(ck.proj.x, ck.proj.y, 11.0 * scale * clamp(ck.frontFacing, 0.35, 1), 5.6 * scale, blushCol);
    }
  }

  // Ciwa subtle stubble along 3D chin/jaw
  if (spec.facialHair === 'stubble' && lm.mouthCenter.frontFacing > 0.16) {
    c.save();
    c.translate(lm.mouthCenter.proj.x, lm.mouthCenter.proj.y);
    c.rotate(params.roll);
    c.scale(clamp(lm.mouthCenter.frontFacing, 0.45, 1) * scale, scale);
    paint(new Path2D('M-30 -2 Q0 12 30 -2 Q24 22 0 26 Q-24 22 -30 -2Z'), 'rgba(26,20,30,0.16)', null, 0);
    c.restore();
  }

  c.restore(); // end silhouette clip

  // Re-stroke razor-sharp outer cartoon ink silhouette!
  paint(silhouettePath, null, INK, 5.0);

  // 4. Joan's 3D curly crown puffs projected cleanly in depth order
  if (style === 'curlyFade' && hairCurls.length) {
    const sorted = [...hairCurls].sort((a, b) => a.world.z - b.world.z);
    for (const p of sorted) {
      if (p.normal.z < -0.55) continue;
      oval(p.proj.x, p.proj.y, p.r * 1.06, p.r * 0.90, hair, INK, 2.6);
    }
    for (const p of sorted) {
      if (p.normal.z < -0.55) continue;
      oval(p.proj.x, p.proj.y, p.r * 0.90, p.r * 0.76, hair, null, 0);
    }
  }

  // 5. Eyes & Brows from persistent 3D orbit landmarks (real normal + raycast occlusion — ZERO ghosting!)
  const mood = params.expression || 'neutral';
  const fromF = { mood, action: 'idle', speaking: params.speaking };
  const eyePairs = [
    { side: -1, lm: lm.eyeL, boost: params.browRaiseL },
    { side: 1, lm: lm.eyeR, boost: params.browRaiseR }
  ].sort((a, b) => a.lm.world.z - b.lm.world.z);

  for (const ep of eyePairs) {
    if (ep.lm.occluded || ep.lm.frontFacing < 0.24) continue;
    const visFade = smoothstep((ep.lm.frontFacing - 0.24) / 0.22);
    const sx = clamp(lerp(0.56, 1.0, ep.lm.frontFacing), 0.54, 1.0) * visFade;
    if (sx < 0.15) continue;

    const eye = eyeMotion(fromF, fromF, 1, ep.lm.frontFacing < 0.58, ep.side, face);
    eye.height *= (1 - clamp(params.blink, 0, 1));
    eye.closed = Math.max(clamp(params.blink, 0, 1), eye.closed);

    c.save();
    c.translate(ep.lm.proj.x, ep.lm.proj.y);
    c.rotate(params.roll);
    c.scale(sx * scale, scale);
    if (face.eyeTilt) c.rotate(-ep.side * face.eyeTilt);

    if ((face.eyeBags || 0) > 0.15) {
      paint(new Path2D(`M-11 15 Q0 ${18 + face.eyeBags * 4} 11 15`), null, shade, 2.2);
    }
    if (eye.closed > 0.86) {
      paint(new Path2D(mood === 'laugh' ? 'M-10 2 Q0 -7 10 2' : 'M-10 1 Q0 6 10 1'), null, INK, 4.6);
    } else {
      const eyeS = (face.eyeSize || 1) * (eye.pop ? 1.24 : 1);
      const eyeRx = (face.eyeShape === 'almond' || face.eyeShape === 'hooded' ? 12.6 : 11.8) * eyeS;
      const eyeRy = Math.max(2.2, eye.height * eyeS);
      oval(0, 0, eyeRx, eyeRy, '#fffcf4', INK, 3.0);
      c.save();
      c.beginPath(); c.ellipse(0, 0, eyeRx, eyeRy, 0, 0, Math.PI * 2); c.clip();
      const gx = clamp(params.gazeX + Math.sin(params.yaw) * 2.5, -5.2, 5.2);
      const gy = clamp(params.gazeY + eye.gaze, -4.8, 4.8);
      const pr = eye.pupil * eyeS;
      const irisH = Math.min(eye.iris, eye.height * 0.85) * eyeS;
      oval(gx, 1 + gy, pr, irisH, face.eyeColor || INK);
      if (face.eyeColor) oval(gx, 1 + gy, pr * 0.52, irisH * 0.58, INK);
      oval(gx - 2.2, gy - 3.6, 2.8, 2.8, '#ffffff');
      c.restore();

      const lidAmt = clamp(eye.lid + params.squint, 0, 0.82);
      if (lidAmt > 0.06) {
        const lidY = lerp(-eyeRy * 0.92, -eyeRy * 0.08, lidAmt);
        c.save();
        c.beginPath(); c.ellipse(0, 0, eyeRx + 1, eyeRy + 1, 0, 0, Math.PI * 2); c.clip();
        paint(new Path2D(`M${-eyeRx - 2} ${lidY} H${eyeRx + 2} V${-eyeRy - 4} H${-eyeRx - 2}Z`), skin, null, 0);
        c.beginPath(); c.moveTo(-eyeRx, lidY); c.lineTo(eyeRx, lidY);
        c.strokeStyle = INK; c.lineWidth = 3.1; c.stroke();
        c.restore();
      }
    }
    const bw = 5.0 * (face.browThickness || 1);
    c.save();
    c.scale(ep.side, 1);
    paint(
      new Path2D(`M-11 ${eye.inner - ep.boost * 6} Q0 ${eye.arc - ep.boost * 9} 11 ${eye.outer - ep.boost * 4}`),
      null, INK, bw
    );
    c.restore();
    c.restore();
  }

  // 6. Nose detail from 3D landmarks (cleanly fades into silhouette profile at ±90°)
  if (lm.noseTip.frontFacing > 0.22 && !lm.noseTip.occluded) {
    const nAlpha = smoothstep((lm.noseTip.frontFacing - 0.22) / 0.26);
    c.save();
    c.globalAlpha *= nAlpha;
    const tip = lm.noseTip.proj;
    const nL = lm.nostrilL.proj, nR = lm.nostrilR.proj;
    const nw = (face.noseWidth || 1) * scale;
    c.strokeStyle = shade; c.lineWidth = 3.4 * scale;
    c.beginPath();
    c.moveTo(nL.x, tip.y - 2 * scale);
    c.quadraticCurveTo(tip.x, tip.y + 4 * scale, nR.x, tip.y - 2 * scale);
    c.stroke();
    if (lm.nostrilL.frontFacing > 0.32) oval(nL.x, tip.y + 2 * scale, 2.5 * nw, 1.7 * scale, INK);
    if (lm.nostrilR.frontFacing > 0.32) oval(nR.x, tip.y + 2 * scale, 2.5 * nw, 1.7 * scale, INK);
    c.restore();
  }

  // 7. Mouth / Styled Lips clipped cleanly inside head contour so lips never float outside profile!
  if (lm.mouthCenter.frontFacing > 0.14 && !lm.mouthCenter.occluded) {
    const mVis = smoothstep((lm.mouthCenter.frontFacing - 0.14) / 0.22);
    const mv = mouthMotion(fromF, fromF, 1, params.speaking ? params.jawOpen : 0, face);
    const [, , curve0, open0, asym, teeth] = mv;
    const vis = params.viseme || 'closed';
    const baseOpen = params.jawOpen > 0.05 ? params.jawOpen * 14.5 : open0;
    const open = vis === 'O' ? Math.max(7.5, baseOpen * 1.1) : vis === 'E' ? baseOpen * 0.72 : vis === 'FV' ? Math.min(4, baseOpen * 0.45) : baseOpen;
    const widthScale = vis === 'O' ? 0.62 : vis === 'E' ? 1.16 : 1;
    const curve = curve0 + params.smile * 9;

    const pL = lm.mouthL.proj, pR = lm.mouthR.proj, pC = lm.mouthCenter.proj;
    const halfSpan = Math.max(6, Math.hypot(pR.x - pL.x, pR.y - pL.y) * 0.5) * widthScale;
    const lipCol = mix(skin, '#a64452', 0.36);

    c.save();
    c.clip(silhouettePath);
    c.globalAlpha *= mVis;
    // Tuck mouth center slightly inward toward head center in profile so it sits snugly inside lip silhouette
    const profIn = (1 - clamp(lm.mouthCenter.frontFacing, 0, 1)) * 5 * scale;
    const mx = pC.x - Math.sign(pC.x - centerProj.x || 1) * profIn;
    c.translate(mx, pC.y);
    c.rotate(params.roll);
    if (open > 1.8) {
      paint(
        new Path2D(`M${-halfSpan} 0 Q0 ${curve - open * 0.35} ${halfSpan} ${-asym} Q0 ${curve + open * 1.15} ${-halfSpan} 0Z`),
        '#4c1622', INK, 3.2
      );
      if (teeth) {
        paint(
          new Path2D(`M${-halfSpan * 0.7} 1 Q0 ${curve + 3} ${halfSpan * 0.7} 1 L${halfSpan * 0.6} 5.5 Q0 ${curve + 6.5} ${-halfSpan * 0.6} 5.5Z`),
          '#fffdf6', null, 0
        );
      }
    } else {
      paint(new Path2D(`M${-halfSpan} 0 Q0 ${curve} ${halfSpan} ${-asym}`), null, INK, 4.0);
      if ((face.lipFullness || 0) > 0.7) {
        paint(new Path2D(`M${-halfSpan * 0.55} 4.5 Q0 ${curve + 7} ${halfSpan * 0.55} 4.5`), null, lipCol, 2.8);
      }
    }
    c.restore();
    // Keep outer ink silhouette crisp where mouth meets profile edge
    paint(silhouettePath, null, INK, 4.8);
  }

  // 8. Near ear drawn ON TOP at true 3D jaw/temple landmark
  for (const e of ears) {
    if (e.lm.world.z >= evalHead.headWorldPos.z - 2 && !e.lm.occluded) {
      drawEar3D(e.lm, e.side, skin);
    }
  }

  // 9. Optional DEBUG visualization (strictly OFF in artistic mode!)
  if (debug.proxy) {
    c.save();
    c.strokeStyle = 'rgba(72, 245, 215, 0.36)';
    c.lineWidth = 1;
    for (const [ia, ib, ic] of proxy.triangles) {
      const va = worldVerts[ia], vb = worldVerts[ib], vc = worldVerts[ic];
      const nz = (vb.x - va.x) * (vc.y - va.y) - (vb.y - va.y) * (vc.x - va.x);
      if (nz <= 0) continue;
      const pa = projectedVerts[ia], pb = projectedVerts[ib], pc = projectedVerts[ic];
      c.beginPath();
      c.moveTo(pa.x, pa.y); c.lineTo(pb.x, pb.y); c.lineTo(pc.x, pc.y);
      c.closePath();
      c.stroke();
    }
    c.restore();
  }
  if (debug.bones) {
    c.save();
    c.strokeStyle = '#ffeb3b'; c.lineWidth = 3;
    c.beginPath();
    c.moveTo(centerProj.x, centerProj.y); c.lineTo(lm.crownTop.proj.x, lm.crownTop.proj.y);
    c.moveTo(centerProj.x, centerProj.y); c.lineTo(lm.noseTip.proj.x, lm.noseTip.proj.y);
    c.moveTo(centerProj.x, centerProj.y); c.lineTo(lm.chin.proj.x, lm.chin.proj.y);
    c.stroke();
    oval(centerProj.x, centerProj.y, 5, 5, '#ffeb3b', INK, 1.5);
    c.restore();
  }
  if (debug.landmarks) {
    c.save();
    for (const l of Object.values(lm)) {
      const col = l.visible ? '#38ff9c' : '#ff3864';
      oval(l.proj.x, l.proj.y, 4, 4, col, INK, 1.2);
      if (debug.normals) {
        c.strokeStyle = col; c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(l.proj.x, l.proj.y);
        c.lineTo(l.proj.x + l.normal.x * 16, l.proj.y - l.normal.y * 16);
        c.stroke();
      }
    }
    c.restore();
  }

  c.restore();
}
