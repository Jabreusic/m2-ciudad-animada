// M2 Cartoon Performance Engine — Clean Identity-Preserving Cartoon Renderer
// Eliminates puppet look through continuous 2.5D view morphing, weighted spine deformation,
// organic tapered limbs (clean flat cartoon style — NO muddy extra shadows!), grounded feet
// with heel-toe roll, soft hair/cloth/chain deformation, and expressive silent acting.

import { computeSkeleton, resolveHairLayers, sampleTextViseme } from '../character-v3.js';
import { buildHeadMetrics, drawExpandedFacialHair, drawHairBackLayer, drawHairFrontLayer } from '../character-face.js';
import { eyeMotion, mouthMotion } from '../face-motion.js';
import { drawArticulatedHand, handSlotForSide } from '../character-body.js';
import { clamp, lerp, smoothstep } from './curves.js';
import { buildDeformedTorsoGeometry } from './deform.js';

const INK = '#201d31';
const CREAM = '#fff4db';
const GOLD = '#ffca53';

function mix(a, b, f) {
  const ch = [1, 3, 5].map((i) =>
    Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f)
  );
  return 'rgb(' + ch.join(',') + ')';
}

function add(a, b, s = 1) {
  return [a[0] + b[0] * s, a[1] + b[1] * s];
}

function mixPt(a, b, u) {
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
}

function segBasis(a, b, fallback = [0, 1]) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return { u: fallback, n: [-fallback[1], fallback[0]], len: 0 };
  const u = [dx / len, dy / len];
  return { u, n: [-u[1], u[0]], len };
}

function quadCtrlThrough(a, midTarget, b) {
  return [2 * midTarget[0] - 0.5 * (a[0] + b[0]), 2 * midTarget[1] - 0.5 * (a[1] + b[1])];
}

/**
 * Build a single continuous organic 2-segment tapered limb path (zero puppet joint pinches,
 * flat clean cartoon silhouette with subtle inner anatomical crease when bent).
 */
function buildOrganicLimb(p0, p1, p2, radii) {
  const b1 = segBasis(p0, p1, [0, 1]);
  const b2 = segBasis(p1, p2, b1.u);
  const dot = clamp(b1.u[0] * b2.u[0] + b1.u[1] * b2.u[1], -1, 1);
  const cross = b1.u[0] * b2.u[1] - b1.u[1] * b2.u[0];
  const turnAngle = Math.acos(dot);
  const innerSign = Math.abs(cross) < 0.03 ? 0 : (cross > 0 ? 1 : -1);

  let bx = b1.n[0] + b2.n[0];
  let by = b1.n[1] + b2.n[1];
  const bLen = Math.hypot(bx, by);
  const nb = bLen < 0.12
    ? [-b1.u[0] * (innerSign || 1), -b1.u[1] * (innerSign || 1)]
    : [bx / bLen, by / bLen];

  const halfTurn = turnAngle * 0.5;
  const cosHalf = Math.max(0.45, Math.cos(halfTurn));
  const outMiter = clamp(1 / cosHalf, 1.0, 1.38);
  const pinch = lerp(1.0, 0.74, clamp(turnAngle / 1.9, 0, 1));
  const { r0, rMid1, r1, rMid2, r2 } = radii;
  const foldBack = turnAngle > 2.02 || b1.len < 6 || b2.len < 6;

  const sidePts = (s) => {
    const isInner = innerSign !== 0 && s === innerSign && turnAngle > 0.08;
    const a0 = add(p0, b1.n, r0 * s);
    const e2 = add(p2, b2.n, r2 * s);
    const mid1 = add(mixPt(p0, p1, 0.48), b1.n, rMid1 * s);
    const mid2 = add(mixPt(p1, p2, 0.44), b2.n, rMid2 * s);
    if (isInner) {
      const jIn = add(p1, nb, r1 * s * pinch * Math.min(1.05, 1 / Math.max(0.64, cosHalf)));
      return { a0, j1: jIn, jCtrl: null, j2: jIn, e2, mid1, mid2 };
    }
    const j1 = add(p1, b1.n, r1 * s);
    const j2 = add(p1, b2.n, r1 * s);
    const jCtrl = add(p1, nb, r1 * s * outMiter);
    return { a0, j1, jCtrl, j2, e2, mid1, mid2 };
  };

  const pos = sidePts(1);
  const neg = sidePts(-1);
  const creasePt = innerSign > 0 ? pos.j1 : innerSign < 0 ? neg.j1 : add(p1, nb, r1 * 0.7);

  if (foldBack) {
    return { foldBack: true, p0, p1, p2, b1, b2, nb, turnAngle, innerSign, creasePt, radii };
  }

  const c1P = quadCtrlThrough(pos.a0, pos.mid1, pos.j1);
  const c2P = quadCtrlThrough(pos.j2, pos.mid2, pos.e2);
  const c2N = quadCtrlThrough(neg.e2, neg.mid2, neg.j2);
  const c1N = quadCtrlThrough(neg.j1, neg.mid1, neg.a0);
  const rootCap = add(p0, b1.u, -r0 * 0.78);
  const endCap = add(p2, b2.u, r2 * 0.44);

  const path = new Path2D();
  path.moveTo(pos.a0[0], pos.a0[1]);
  path.quadraticCurveTo(c1P[0], c1P[1], pos.j1[0], pos.j1[1]);
  if (pos.jCtrl) path.quadraticCurveTo(pos.jCtrl[0], pos.jCtrl[1], pos.j2[0], pos.j2[1]);
  path.quadraticCurveTo(c2P[0], c2P[1], pos.e2[0], pos.e2[1]);
  path.quadraticCurveTo(endCap[0], endCap[1], neg.e2[0], neg.e2[1]);
  path.quadraticCurveTo(c2N[0], c2N[1], neg.j2[0], neg.j2[1]);
  if (neg.jCtrl) path.quadraticCurveTo(neg.jCtrl[0], neg.jCtrl[1], neg.j1[0], neg.j1[1]);
  path.quadraticCurveTo(c1N[0], c1N[1], neg.a0[0], neg.a0[1]);
  path.quadraticCurveTo(rootCap[0], rootCap[1], pos.a0[0], pos.a0[1]);
  path.closePath();

  return { foldBack: false, path, p0, p1, p2, b1, b2, nb, turnAngle, innerSign, creasePt, radii };
}

function buildSegmentCap(a, b, tStart, tEnd, rStart, rEnd, hemCurve = 4.2) {
  const basis = segBasis(a, b, [0, 1]);
  const { u, n } = basis;
  const pA = mixPt(a, b, tStart);
  const pB = mixPt(a, b, tEnd);
  const aP = add(pA, n, rStart);
  const aN = add(pA, n, -rStart);
  const bP = add(pB, n, rEnd);
  const bN = add(pB, n, -rEnd);
  const topCtrl = add(pA, u, tStart <= 0.02 ? -rStart * 0.72 : -hemCurve * 0.45);
  const botCtrl = add(pB, u, hemCurve);

  const p = new Path2D();
  p.moveTo(aP[0], aP[1]);
  p.lineTo(bP[0], bP[1]);
  p.quadraticCurveTo(botCtrl[0], botCtrl[1], bN[0], bN[1]);
  p.lineTo(aN[0], aN[1]);
  p.quadraticCurveTo(topCtrl[0], topCtrl[1], aP[0], aP[1]);
  p.closePath();
  return p;
}

function drawTaperedCapsule(c, a, b, rA, rMid, rB, fill, inkW = 4.5) {
  const basis = segBasis(a, b, [0, 1]);
  const { u, n } = basis;
  const aP = add(a, n, rA);
  const aN = add(a, n, -rA);
  const bP = add(b, n, rB);
  const bN = add(b, n, -rB);
  const mP = add(mixPt(a, b, 0.48), n, rMid);
  const mN = add(mixPt(a, b, 0.48), n, -rMid);
  const cP = quadCtrlThrough(aP, mP, bP);
  const cN = quadCtrlThrough(bN, mN, aN);
  const capA = add(a, u, -rA * 0.72);
  const capB = add(b, u, rB * 0.52);

  const p = new Path2D();
  p.moveTo(aP[0], aP[1]);
  p.quadraticCurveTo(cP[0], cP[1], bP[0], bP[1]);
  p.quadraticCurveTo(capB[0], capB[1], bN[0], bN[1]);
  p.quadraticCurveTo(cN[0], cN[1], aN[0], aN[1]);
  p.quadraticCurveTo(capA[0], capA[1], aP[0], aP[1]);
  p.closePath();
  c.fillStyle = fill;
  c.fill(p);
  c.strokeStyle = INK;
  c.lineWidth = inkW;
  c.lineJoin = 'round';
  c.stroke(p);
}

/**
 * Draw crisp anatomical inner crease ONLY when elbow/knee bends (clean cartoon line art, no dark mud).
 */
function drawCleanJointCrease(c, limb, inkCol = INK) {
  if (limb.innerSign === 0 || limb.turnAngle < 0.34) return;
  const k = clamp((limb.turnAngle - 0.34) / 1.15, 0, 1);
  const inward = [-limb.nb[0] * limb.innerSign, -limb.nb[1] * limb.innerSign];
  const len = limb.radii.r1 * (0.28 + 0.44 * k);
  const end = add(limb.creasePt, inward, len);
  const ctrl = add(mixPt(limb.creasePt, end, 0.55), limb.b2.u, limb.radii.r1 * 0.12 * k);

  c.save();
  c.strokeStyle = inkCol;
  c.globalAlpha = 0.50 + 0.38 * k;
  c.lineWidth = lerp(2.0, 3.0, k);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(limb.creasePt[0], limb.creasePt[1]);
  c.quadraticCurveTo(ctrl[0], ctrl[1], end[0], end[1]);
  c.stroke();
  c.restore();
}

/**
 * Render a complete M2 character using the hierarchical deformable rig,
 * continuous 2.5D view morphing (zero snap!), grounded feet, organic limbs,
 * and soft secondary hair/cloth/chain deformation.
 */
export function renderPerformanceCharacter(c, spec, index, rig, soft, state = {}) {
  const skel = rig.skel;
  const face = skel.face;
  const headM = buildHeadMetrics(face, skel);
  const {
    skin = '#cf8e66',
    color = '#3e82b5',
    hair = '#231c26',
    pants = '#2f3b52',
    outfit = 'tee',
    bottom = 'pants',
    shoes = 'sneakers',
    style = 'short',
    facialHair = 'none',
    accessory = 'none',
    earrings = false
  } = spec;

  const t = state.t ?? 0;
  const shade = mix(skin, '#580e2a', 0.28);
  const skinFar = mix(skin, INK, 0.14);
  const dark = mix(color, INK, 0.34);
  const colorFar = mix(color, INK, 0.16);
  const light = mix(color, CREAM, 0.40);
  const shine = mix(hair, CREAM, 0.22);
  const pantsFar = mix(pants, INK, 0.22);
  const pantsHi = mix(pants, CREAM, 0.22);

  const shortSleeve = outfit === 'tee' || outfit === 'plainTee' || outfit === 'polo' || outfit === 'jersey';
  const sleeveless = outfit === 'tank';
  const hoodie = outfit === 'hoodie';
  const tee = outfit === 'tee';
  const sleeveCol = shortSleeve || sleeveless ? skin : color;
  const sleeveFar = shortSleeve || sleeveless ? skinFar : colorFar;

  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';

  const paintPath = (d, fill, stroke = INK, w = 4.6) => {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke(p);
    }
  };
  const oval = (x, y, rx, ry, fill, stroke = null, w = 4, rot = 0) => {
    const p = new Path2D();
    p.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2);
    paintPath(p, fill, stroke, w);
  };
  const line = (a, b, w, col) => {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  };
  const drawH = { c, paint: paintPath, path: paintPath, oval, line };

  // --- DRAW ONE LEG + GROUNDED SHOE WITH CONTINUOUS FOOT-ROLL ---
  function drawLeg(leg) {
    const { hip, knee, ankle, foot, isFar } = leg;
    const bareLower = bottom === 'shorts' || bottom === 'skirt';
    const isShorts = bottom === 'shorts';
    const upperCol = isFar ? pantsFar : pants;
    const lowerCol = bareLower ? (isFar ? skinFar : skin) : (isFar ? pantsFar : pants);

    const thighR = skel.thighW * 0.5;
    const calfR = skel.calfW * 0.5;
    const extra = bareLower ? 0 : 1.4;
    const radii = {
      r0: thighR * 1.08 + extra,
      rMid1: thighR * 1.02 + extra,
      r1: calfR * 0.98 + extra * 0.7,
      rMid2: calfR * 0.94 + extra * 0.55,
      r2: Math.max(6.2, calfR * (bareLower ? 0.62 : 0.74))
    };

    const limb = buildOrganicLimb(hip, knee, ankle, radii);
    if (limb.foldBack) {
      drawTaperedCapsule(c, hip, knee, radii.r0, radii.rMid1, radii.r1, upperCol, 4.6);
      drawTaperedCapsule(c, knee, ankle, radii.r1 * 0.96, radii.rMid2, radii.r2, lowerCol, 4.4);
    } else {
      const baseFill = isShorts ? lowerCol : upperCol;
      paintPath(limb.path, baseFill, INK, 4.6);
      if (!bareLower && !isFar && bottom === 'joggers') {
        const sA = add(mixPt(hip, knee, 0.14), limb.b1.n, -radii.rMid1 * 0.4);
        const sB = add(mixPt(hip, knee, 0.86), limb.b1.n, -radii.r1 * 0.36);
        c.save();
        c.clip(limb.path);
        line(sA, sB, 4.0, CREAM);
        c.restore();
      }
      drawCleanJointCrease(c, limb);
      if (isShorts) {
        const shPath = buildSegmentCap(hip, knee, 0, 0.74, radii.r0 + 2.8, lerp(radii.r0, radii.r1, 0.74) + 3.2, 4.6);
        paintPath(shPath, upperCol, INK, 4.4);
      }
    }

    if (bottom === 'joggers' && !bareLower) {
      const cuff = buildSegmentCap(knee, ankle, 0.84, 1.0, lerp(radii.rMid2, radii.r2, 0.62) + 1.5, radii.r2 + 1.2, 3.0);
      paintPath(cuff, isFar ? pantsFar : dark, INK, 3.5);
    }

    // Grounded Sneaker / Shoe with continuous 2.5D morphing (ZERO discrete flip across yaw = 0!)
    const shoeBody = isFar ? mix(CREAM, INK, 0.14) : CREAM;
    const shoeAccent = isFar ? colorFar : color;
    const pelSin = Math.sin(rig.pelvisYaw);
    // Continuous toe direction in [-1 (left) .. 0 (front) .. +1 (right)]
    const toeDir = clamp(pelSin * 1.15 + leg.side * (1 - Math.abs(pelSin)) * 0.25, -1, 1);
    const absDir = Math.abs(toeDir);

    c.save();
    c.translate(ankle[0], ankle[1]);
    c.rotate(foot.footAngle);
    // Smoothly morph left edge & right edge of shoe from front-facing symmetric sneaker to profile toe!
    const leftEdge = lerp(-22, toeDir > 0 ? -20 : -42, absDir);
    const rightEdge = lerp(22, toeDir > 0 ? 42 : 20, absDir);
    const topL = lerp(-17, toeDir > 0 ? -18 : -14, absDir);
    const topR = lerp(17, toeDir > 0 ? 14 : 18, absDir);
    const toeTipX = toeDir > 0 ? rightEdge : leftEdge;
    const midTopX = (topL + topR) * 0.5;

    paintPath(
      `M${topL} -17 H${topR} Q${rightEdge + 2} -4 ${rightEdge} 13 H${leftEdge} Q${leftEdge - 2} -4 ${topL} -17Z`,
      shoeBody, INK, 4.2
    );
    paintPath(
      `M${topL + 1} -13 H${topR - 1} L${lerp(midTopX, rightEdge, 0.55)} 4 H${lerp(midTopX, leftEdge, 0.55)}Z`,
      shoeAccent, null, 0
    );
    paintPath(
      `M${leftEdge} 6 H${rightEdge} V15 Q${(leftEdge + rightEdge) * 0.5} 18 ${leftEdge} 15Z`,
      shoeBody, INK, 3.8
    );
    line([midTopX + toeDir * 10, -5], [midTopX + toeDir * 16, -8], 3.2, INK);
    c.restore();
  }

  // --- DRAW ONE ARM + ARTICULATED HAND + OPTIONAL PROP ---
  function drawArm(armObj, blendSeam = false) {
    const { shoulder, elbow, hand, side, isFar, gesture, prop, propOpts } = armObj;
    const col = isFar ? sleeveFar : sleeveCol;
    const handCol = isFar ? skinFar : skin;
    const heavyTrim = state.lab && (skel.anatomy.weight || 1) > 1.3 ? 0.84 : 1;
    const upR = skel.upperArmW * 0.5 * heavyTrim;
    const foR = skel.forearmW * 0.5 * heavyTrim;
    const radii = {
      r0: upR * 1.04,
      rMid1: upR * 1.00,
      r1: foR * 0.96,
      rMid2: foR * 0.91,
      r2: Math.max(5.6, foR * 0.66)
    };
    const shPt = state.lab && (skel.anatomy.weight || 1) > 1.3
      ? [shoulder[0], shoulder[1] + 8]
      : shoulder;

    const limb = buildOrganicLimb(shPt, elbow, hand, radii);
    if (limb.foldBack) {
      drawTaperedCapsule(c, shPt, elbow, radii.r0, radii.rMid1, radii.r1, col, 4.4);
      if (shortSleeve) {
        const sl = buildSegmentCap(shPt, elbow, 0, 0.48, radii.r0 + 2.2, radii.rMid1 + 2.2, 4.0);
        paintPath(sl, isFar ? colorFar : color, INK, 4.2);
      }
      drawTaperedCapsule(c, elbow, hand, radii.r1 * 0.96, radii.rMid2, radii.r2, col, 4.2);
    } else {
      paintPath(limb.path, col, INK, 4.4);
      drawCleanJointCrease(c, limb);
      if (shortSleeve) {
        const sl = buildSegmentCap(shPt, elbow, 0, 0.46, radii.r0 + 2.2, lerp(radii.r0, radii.r1, 0.46) + 2.2, 4.2);
        paintPath(sl, isFar ? colorFar : color, INK, 4.2);
      }
    }

    // Long sleeve cuff (hoodie / shirt)
    if (!shortSleeve && !sleeveless) {
      const cuff = buildSegmentCap(elbow, hand, 0.80, 1.0, lerp(radii.rMid2, radii.r2, 0.62) + 1.4, radii.r2 + 1.1, 2.8);
      paintPath(cuff, isFar ? colorFar : dark, INK, 3.4);
    }

    // Watch accessory on left wrist
    if (accessory === 'watch' && side < 0) {
      const wr = mixPt(elbow, hand, 0.82);
      oval(wr[0], wr[1], 7.5, 10, GOLD, INK, 2.8);
    }

    // Soft shoulder-seam integration so foreground sleeve emerges organically from torso (no sharp notch!)
    if (blendSeam && !isFar) {
      c.save();
      c.fillStyle = shortSleeve ? color : col;
      c.beginPath();
      c.ellipse(shPt[0] - side * 4, shPt[1] + 2, radii.r0 * 1.06, radii.r0 * 0.98, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // Held prop (drawn cleanly at palm grip with clear visibility!)
    if (state.lab && prop === 'phone') {
      c.save();
      c.translate(...hand);
      c.rotate(-.14);
      paintPath('M-12 -37 H12 Q15 -37 15 -34 V12 H-15 V-34 Q-15 -37 -12 -37Z', '#29435a', INK, 3);
      oval(-7,-29,3,3,'#95eff2',null,0);
      c.restore();
    }
    if (prop === 'glass') {
      const tilt = propOpts.tilt ?? 0;
      const gOffX = propOpts.offsetX ?? 0;
      const gOffY = propOpts.offsetY ?? -10;
      c.save();
      c.translate(hand[0] + gOffX, hand[1] + gOffY);
      c.rotate(tilt);
      // Clear glass with amber juice & subtle rim highlight (clearly visible above wrapped fingers!)
      paintPath('M-13 -24 H13 L10.5 20 H-10.5Z', 'rgba(218,244,255,0.84)', INK, 3.4);
      paintPath('M-11.5 -11 H11.5 L9 18 H-9Z', '#e89b38', null, 0);
      paintPath('M-11 -11 Q0 -7.5 11 -11', null, '#ffd98a', 2.6);
      line([-7, -18], [-6, 13], 2.4, 'rgba(255,255,255,0.80)');
      c.restore();
    }

    // Seamless wrist-to-hand skin bridge so forearm flows organically into palm without a dark cutoff line
    if (state.lab && (shortSleeve || sleeveless)) {
      const wrMid = mixPt(elbow, hand, 0.94);
      oval(wrMid[0], wrMid[1], radii.r2 * 0.96, radii.r2 * 0.92, handCol, null, 0);
    }

    // Articulated hand aligned coherently with forearm radius/ulna & anatomical laterality
    if(state.drawRigHand){state.drawRigHand(c,armObj);return}
    const handScale = clamp(skel.forearmW / 27, 0.82, 1.20);
    if (state.lab) {
      const sinY = Math.sin(rig.chestYaw);
      const isBackTorso = Math.cos(rig.chestYaw) < -0.5;
      const mirrorTorso = !isBackTorso && sinY < -0.45;
      // Anatomical slot: in front view screen-left (-1) is right hand, screen-right (+1) is left hand
      const slot = handSlotForSide(side, isBackTorso, false);
      const forearmDir = Math.sign(hand[0] - elbow[0]) || (Math.abs(sinY) > 0.45 ? Math.sign(sinY) : side);
      const palmSign = Math.abs(sinY) > 0.55 ? Math.sign(sinY) : side;
      drawArticulatedHand(drawH, hand, elbow, palmSign, handCol, INK, gesture || 'relaxed', {
        hand: slot,
        mirror: mirrorTorso,
        pointDir: forearmDir,
        hideThumb: gesture === 'grip'
      }, handScale);
    } else {
      const palmSign = Math.abs(Math.sin(rig.chestYaw)) > 0.2 ? Math.sign(Math.sin(rig.chestYaw)) : side;
      drawArticulatedHand(drawH, hand, elbow, palmSign, handCol, INK, gesture || 'relaxed', {
        hideThumb: gesture === 'grip',
        mirror: false
      }, handScale);
    }
  }

  // --- DRAW DEFORMED SPINE TORSO + CLOTHING DETAILS + SOFT CHAIN / DRAWSTRINGS ---
  function drawDeformedTorso() {
    const geom = buildDeformedTorsoGeometry(rig, soft);
    const clothX = soft?.cloth?.x ?? 0;
    const accX = soft?.accessory?.x ?? 0;
    const accY = soft?.accessory?.y ?? 0;
    const chestSin = Math.sin(rig.chestYaw);
    const chestCos = Math.cos(rig.chestYaw);
    const frontVis = clamp(chestCos, 0, 1);

    // Hoodie back hood volume behind neck/shoulders
    if (hoodie) {
      const colP = rig.bones.collar.pos;
      const topR = geom.centers[4].frame.right;
      const hoodBackOff = -chestSin * 26;
      const hL = add(colP, topR, -skel.shoulderHalf * lerp(0.88, 0.55, Math.abs(chestSin)) + hoodBackOff);
      const hR = add(colP, topR, skel.shoulderHalf * lerp(0.88, 0.55, Math.abs(chestSin)) + hoodBackOff);
      const hTop = add(colP, geom.centers[4].frame.up, 22);
      const hp = new Path2D();
      hp.moveTo(hL[0], hL[1] + 28);
      hp.quadraticCurveTo(hL[0] - 12, hTop[1], hTop[0] + hoodBackOff * 0.7, hTop[1]);
      hp.quadraticCurveTo(hR[0] + 12, hTop[1], hR[0], hR[1] + 28);
      hp.closePath();
      paintPath(hp, dark, INK, 4.6);
    }

    // Main organic sculpted deformed torso silhouette (clean flat fill + crisp ink)
    paintPath(geom.path, color, INK, 4.8);

    // Bottom ribbing/hem band curving with the deformed hem
    const hemL = geom.leftPts[0];
    const hemR = geom.rightPts[0];
    const hemUp = geom.centers[0].frame.up;
    const bandTopL = add(hemL, hemUp, 13);
    const bandTopR = add(hemR, hemUp, 13);
    const bandMidTop = add(geom.botMid, hemUp, 15);
    const hemBand = new Path2D();
    hemBand.moveTo(bandTopL[0], bandTopL[1]);
    hemBand.quadraticCurveTo(bandMidTop[0] + clothX * 0.45, bandMidTop[1], bandTopR[0], bandTopR[1]);
    hemBand.lineTo(hemR[0], hemR[1]);
    hemBand.quadraticCurveTo(geom.botMid[0] + clothX * 0.65, geom.botMid[1], hemL[0], hemL[1]);
    hemBand.closePath();
    paintPath(hemBand, dark, INK, 3.8);

    // Clipped torso graphics, collar, belly drape fold, and physical compression creases
    c.save();
    c.clip(geom.path);
    state.fabric?.(c,rig,soft,geom,spec,state.mesh);

    // Subtle anatomical belly drape contour for Japosai (matches approved V3 design!)
    if (skel.anatomy.belly > 1.18) {
      const c1 = geom.centers[1];
      const w1 = c1.w;
      const bL = add(c1.pos, c1.frame.right, -w1.leftExt * 0.74);
      const bR = add(c1.pos, c1.frame.right, w1.rightExt * 0.74);
      const bM = add(c1.pos, c1.frame.up, -(16 + skel.bellyDrop * 0.25));
      const bp = new Path2D();
      bp.moveTo(bL[0], bL[1]);
      bp.quadraticCurveTo(bM[0], bM[1], bR[0], bR[1]);
      paintPath(bp, null, dark, 4.2);
    }

    // Physical waist fabric compression creases driven strictly by spine curvature (NOT painted static shading!)
    if (Math.abs(geom.spineCurvature) > 0.05) {
      const k = clamp((Math.abs(geom.spineCurvature) - 0.05) / 0.26, 0, 1);
      const bendSide = geom.spineCurvature > 0 ? 1 : -1;
      const st = geom.centers[1];
      const ext = bendSide > 0 ? st.w.rightExt : st.w.leftExt;
      const fStart = add(st.pos, st.frame.right, bendSide * ext * 0.82);
      const fEnd = add(st.pos, st.frame.right, bendSide * ext * 0.24);
      const fCtrl = add(mixPt(fStart, fEnd, 0.5), st.frame.up, -4);
      c.save();
      c.strokeStyle = dark;
      c.globalAlpha = 0.65 * k;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(fStart[0], fStart[1]);
      c.quadraticCurveTo(fCtrl[0], fCtrl[1], fEnd[0], fEnd[1]);
      c.stroke();
      c.restore();
    }

    // Chest emblem / hoodie pocket projected smoothly with continuous chestYaw!
    const chestSt = geom.centers[2];
    const chestShift = chestSin * (chestSt.w.rightExt * 0.58);
    const chestCenter = add(chestSt.pos, chestSt.frame.right, chestShift);
    const emblemScaleX = clamp(0.45 + 0.55 * frontVis, 0.35, 1);

    c.save();
    c.translate(chestCenter[0], chestCenter[1]);
    c.rotate(rig.bones.collar.rot);
    c.scale(emblemScaleX, 1);
    if (tee) {
      // Japosai's iconic cream circle + check mark on his blue tee!
      oval(0, 6, 24, 24, CREAM, INK, 3.6);
      paintPath('M-15 7 L-3 18 15 -6', null, dark, 7.5);
    } else if (hoodie) {
      // Ciwa's iconic yellow hoodie lightning bolt + pouch pocket!
      paintPath('M-34 38 L-23 22 H23 L34 38Z', dark, INK, 3.0);
      paintPath('M2 -20 H17 L5 -4 H16 L-9 18 -3 2 H-15Z', CREAM, INK, 2.8);
    }
    c.restore();

    // Organic collar & hoodie strings curving cleanly with collar bone + cloth inertia
    const colSt = geom.centers[4];
    const colShift = chestSin * 14;
    const colCenter = add(colSt.pos, colSt.frame.right, colShift);
    c.save();
    c.translate(colCenter[0], colCenter[1]);
    c.rotate(rig.bones.collar.rot);
    c.scale(clamp(0.65 + 0.35 * frontVis, 0.55, 1), 1);
    if (tee) {
      paintPath('M-24 2 Q0 32 24 2', null, CREAM, 5.5);
    } else if (hoodie) {
      paintPath('M-36 0 L-7 16 H7 L36 0', null, CREAM, 4.5);
      // Soft-body swaying hoodie drawstrings!
      paintPath(`M-15 14 Q${-17 + clothX * 0.55} 28 ${-16 + clothX * 1.15} 42`, null, CREAM, 4.2);
      paintPath(`M15 14 Q${17 + clothX * 0.55} 26 ${16 + clothX * 1.15} 39`, null, CREAM, 4.2);
    }
    c.restore();

    c.restore(); // end torso clip

    // Re-stroke crisp torso outline on top
    paintPath(geom.path, null, INK, 4.8);

    // Organic swinging gold chain accessory (Japosai!)
    if (accessory === 'chain') {
      const colSt2 = geom.centers[4];
      const chainShift = chestSin * 18;
      const chainAnchor = add(colSt2.pos, colSt2.frame.right, chainShift);
      c.save();
      c.translate(chainAnchor[0], chainAnchor[1] + 4);
      c.rotate(rig.bones.collar.rot);
      const cw = 22 * clamp(0.55 + 0.45 * frontVis, 0.5, 1);
      const dropX = accX * 1.25;
      const dropY = 30 + clamp(accY * 0.4, -4, 6);
      paintPath(`M${-cw} 2 Q${dropX} ${dropY + 12} ${cw} 2`, null, GOLD, 4.8);
      oval(dropX * 0.65, dropY * 0.78 + 6, 5.8, 5.8, GOLD, INK, 2.4);
      c.restore();
    }
  }

  // --- DRAW ARTICULATED DEFORMABLE NECK ---
  function drawNeck() {
    const pCol = rig.bones.collar.pos;
    const pHeadBase = rig.bones.headBase.pos;
    const nw = skel.neckWidth * rig.squashX;
    const basis = rig.bones.headBase.basis;
    const right = [-basis.u[1], basis.u[0]];
    const bL = add(pCol, right, -nw * 0.96);
    const bR = add(pCol, right, nw * 0.96);
    const tL = add(pHeadBase, right, -nw * 0.88);
    const tR = add(pHeadBase, right, nw * 0.88);
    const botDip = add(pCol, basis.u, -12);

    const np = new Path2D();
    np.moveTo(tL[0], tL[1]);
    np.lineTo(tR[0], tR[1]);
    np.lineTo(bR[0], bR[1]);
    np.quadraticCurveTo(botDip[0], botDip[1], bL[0], bL[1]);
    np.closePath();
    paintPath(np, shade, INK, 4.4);
  }

  // --- DRAW CONTINUOUS 2.5D MORPHED HEAD, FACE & SOFT-BODY HAIR (ZERO VIEW JUMPS!) ---
  function drawContinuousHead() {
    const hBone = rig.bones.head;
    const rawYaw = state.lab
      ? Math.atan2(Math.sin(hBone.yaw), Math.cos(hBone.yaw))
      : clamp(hBone.yaw, -Math.PI * 0.62, Math.PI * 0.62);
    const rearAmt = state.lab
      ? clamp(state.rear ?? smoothstep((Math.abs(rawYaw) - Math.PI * 0.50) / (Math.PI * 0.22)), 0, 1)
      : 0;
    const yaw = state.lab ? Math.asin(clamp(Math.sin(rawYaw), -1, 1)) : rawYaw;
    const s = Math.sin(yaw); // Continuous: -1 (left profile) .. 0 (front) .. +1 (right profile)
    const absS = Math.abs(s);
    const cY = Math.cos(yaw);
    const profBlend = smoothstep((absS - 0.52) / 0.46); // Smooth profile contour emergence
    const hairSoftX = soft?.hair?.x ?? 0;
    const hairSoftY = soft?.hair?.y ?? 0;
    const hairSoftRot = soft?.hair?.rot ?? 0;

    const layers = resolveHairLayers(style, spec.hairConfig);
    const vol = layers.volume || 1;
    const rx = headM.rx;
    const topY = headM.topY;
    const botY = headM.botY;
    const faceMidY = (topY + botY) * 0.5;
    const faceRy = (botY - topY) * 0.52;

    c.save();
    c.translate(hBone.pos[0], hBone.pos[1]);
    c.rotate(hBone.rot);
    if (skel.headScale !== 1) c.scale(skel.headScale, skel.headScale);

    // 1. Back Hair Layer (dreadlocks back strands for Ciwa with soft-body pendulum swing!)
    if (layers.back === 'dreads') {
      const count = 7;
      for (let k = 0; k < count; k++) {
        const u = k / (count - 1);
        const bx = lerp(-60, 60, u) - s * 10;
        const swing = hairSoftX * (0.9 + 0.35 * Math.sin(k * 1.7)) + Math.sin(t * 2.5 + k) * 1.4;
        const len = 84 * vol;
        paintPath(
          `M${bx - 7.5} -26 Q${bx - 9 + swing * 0.55} 28 ${bx - 5.5 + swing} ${len} Q${bx + swing} ${len + 8} ${bx + 5.5 + swing} ${len} Q${bx + 9 + swing * 0.55} 28 ${bx + 7.5} -26Z`,
          hair, INK, 3.6
        );
      }
    }

    // 2. Base Skull Volume
    if (state.lab && layers.back === 'ponytail' && rearAmt < 0.85) {
      // Smoothly anchor ponytail behind the skull opposite the gaze direction (never under chin!)
      const pDir = absS > 0.08 ? -Math.sign(s) : -1;
      const pAnchorX = pDir * lerp(rx * 0.84, rx * 0.96, absS);
      const pSway = hairSoftX * 1.15;
      c.save();
      c.globalAlpha *= (1 - smoothstep((rearAmt - 0.35) / 0.5));
      oval(pAnchorX, -14, 9, 12, GOLD, INK, 3.6);
      paintPath(
        `M${pAnchorX - pDir * 6} -16 Q${pAnchorX + pDir * 32 + pSway * 0.6} 18 ${pAnchorX + pDir * 22 + pSway} ${80 * vol} ` +
        `Q${pAnchorX + pDir * 2 + pSway} ${92 * vol} ${pAnchorX - pDir * 12 + pSway * 0.7} ${66 * vol} ` +
        `Q${pAnchorX - pDir * 10} 20 ${pAnchorX - pDir * 6} -16Z`,
        hair, INK, 4.6
      );
      c.restore();
    } else if (state.lab && layers.back === 'bun') {
      c.save();
      const bx = -s * 22;
      oval(bx, topY - 20 * vol, 26 * vol, 22 * vol, hair, INK, 4.8);
      paintPath(`M${bx - 13} ${topY - 29 * vol} Q${bx} ${topY - 37 * vol} ${bx + 13} ${topY - 29 * vol}`, null, shine, 4.5);
      paintPath(`M${bx - 18} ${topY - 3} Q${bx} ${topY + 4} ${bx + 18} ${topY - 3}`, null, GOLD, 5.5);
      c.restore();
    }
    const isBaldTop = style === 'bald' || (state.lab && (style === 'monkBald' || layers.front === 'none'));
    const skullOffX = state.lab ? -s * 3.5 : -s * 6;
    oval(skullOffX, -9, rx + (state.lab ? 5 : 7) - absS * 4, faceRy * 1.02, isBaldTop ? skin : hair, INK, 5.2);
    if (state.lab && style === 'monkBald') {
      // Approved V3 Ciwa monkBald: bald dome on top with clean dark hair fringe on sides/back
      c.save();
      c.beginPath();
      c.ellipse(skullOffX, -9, rx + 5 - absS * 4, faceRy * 1.02, 0, 0, Math.PI * 2);
      c.clip();
      paintPath(
        `M${skullOffX - rx - 14} -14 Q${skullOffX} -28 ${skullOffX + rx + 14} -14 ` +
        `V${botY + 12} H${skullOffX - rx - 14}Z`,
        hair, INK, 3.6
      );
      c.restore();
      oval(skullOffX, -9, rx + 5 - absS * 4, faceRy * 1.02, null, INK, 5.2);
    }

    // 3. Ears (faithful to approved V3 placement: far ear tucks smoothly behind cheek, near ear sits cleanly at outer temple!)
    const drawEar = (ex, ey, sideSign, fill, scX = 1) => {
      const es = face.earSize || 1;
      const sh = face.earShape || 'normal';
      const erx = (sh === 'small' ? 8.5 : sh === 'protruding' ? 16.5 : 13) * es * scX;
      const ery = (sh === 'small' ? 12 : 16) * es;
      if (erx < 1.5) return;
      oval(ex, ey, erx, ery, fill, INK, 4.2);
      oval(ex + sideSign * 0.8, ey + 1, erx * 0.48, ery * 0.5, shade, null, 0);
      if (earrings) oval(ex, ey + ery + 3, 7 * es * scX, 9.5 * es, null, GOLD, 4.0);
    };

    const farSide = s >= 0 ? 1 : -1;
    const nearSide = -farSide;
    const farVis = clamp(1 - absS * 1.12, 0, 1);
    if (farVis > 0.08) {
      const farCh = headM.cheekHalf * lerp(1, 0.90, absS);
      const farEx = s * 6 + farSide * (farCh + 1) - s * 6;
      drawEar(farEx, 16, farSide, skinFar, farVis);
    }

    // 4. Double Chin (Papada) — smoothly tracks yaw for Japosai!
    if ((face.doubleChin || 0) > 0.08) {
      const dc = face.doubleChin;
      const papX = s * 10;
      const papW = clamp(headM.chinHalf * 1.38 + dc * 15, 24, headM.jawHalf * 0.94) * lerp(1, 0.84, profBlend);
      const drop = 8 + dc * 14;
      paintPath(
        `M${papX - papW} ${botY - 10} Q${papX + s * 4} ${botY + drop * 1.35} ${papX + papW} ${botY - 10} Q${papX} ${botY + 2} ${papX - papW} ${botY - 10}Z`,
        skin, INK, 4.0
      );
      paintPath(
        `M${papX - papW * 0.56} ${botY - 1} Q${papX + s * 3} ${botY + drop * 0.55} ${papX + papW * 0.56} ${botY - 1}`,
        null, shade, 3.0
      );
    }

    // 5. Continuous 2.5D Morphed Face Contour (smooth pear/round contour faithful to V3 — ZERO pointed cheek lump!)
    const faceShiftX = state.lab ? s * 3.5 : s * 6;
    const profShrink = state.lab ? lerp(1, 0.85, profBlend) : 1;
    const jawL = headM.jawHalf * lerp(1, 0.90, Math.max(0, s)) * profShrink;
    const jawR = headM.jawHalf * lerp(1, 0.90, Math.max(0, -s)) * profShrink;
    const chL = headM.cheekHalf * lerp(1, 0.90, Math.max(0, s)) * profShrink;
    const chR = headM.cheekHalf * lerp(1, 0.90, Math.max(0, -s)) * profShrink;
    const tL = headM.templeHalf * lerp(1, 0.90, Math.max(0, s)) * profShrink;
    const tR = headM.templeHalf * lerp(1, 0.90, Math.max(0, -s)) * profShrink;
    const midY = topY * 0.32;
    const jawY = botY * 0.58;
    const chinX = state.lab ? s * 6.5 : s * 9;
    const chinH = headM.chinHalf * lerp(1, 0.84, profBlend);

    const faceOutline =
      `M${faceShiftX - tL} ${midY} ` +
      `Q${faceShiftX - tL + 2} ${topY} ${faceShiftX} ${topY} ` +
      `Q${faceShiftX + tR - 2} ${topY} ${faceShiftX + tR} ${midY + 4} ` +
      `C${faceShiftX + chR} 14 ${faceShiftX + chR} ${jawY * 0.66} ${faceShiftX + jawR} ${jawY} ` +
      `Q${faceShiftX + jawR * 0.85} ${botY - 4} ${chinX + chinH} ${botY - 2} ` +
      `Q${chinX} ${botY + 3} ${chinX - chinH} ${botY - 2} ` +
      `Q${faceShiftX - jawL * 0.85} ${botY - 4} ${faceShiftX - jawL} ${jawY} ` +
      `C${faceShiftX - chL} ${jawY * 0.66} ${faceShiftX - chL} 14 ${faceShiftX - tL} ${midY} Z`;

    paintPath(faceOutline, skin, INK, 4.8);

    // Warm cheek blush inside face contour
    c.save();
    c.clip(new Path2D(faceOutline));
    const blushCol = mix(skin, '#ff6250', 0.24 + (face.cheekFullness || 0) * 0.12);
    const featShift = state.lab ? s * 20 : s * 24;
    for (const sideSign of [-1, 1]) {
      const isFarSide = (s > 0 && sideSign > 0) || (s < 0 && sideSign < 0);
      const bx = featShift + sideSign * (headM.cheekHalf * (isFarSide ? 0.52 : 0.64));
      oval(bx, 29, 11.5 * (isFarSide ? lerp(1, 0.72, absS) : 1), 5.8, blushCol);
    }
    if (state.lab && (layers.sides === 'taperFade' || layers.sides === 'highFade')) {
      const fadeLow = mix(skin, hair, 0.34);
      const fadeMid = mix(skin, hair, 0.64);
      const sidesList = absS > 0.45 ? [nearSide] : [-1, 1];
      for (const sd of sidesList) {
        const edgeX = sd < 0 ? (faceShiftX - tL) : (faceShiftX + tR);
        const depthW = lerp(11, 24, absS);
        paintPath(
          `M${edgeX} 12 Q${edgeX - sd * depthW * 0.7} 4 ${edgeX - sd * depthW * 0.55} -22 L${edgeX} -24Z`,
          fadeLow, null, 0
        );
        paintPath(
          `M${edgeX} -8 Q${edgeX - sd * depthW} -18 ${edgeX - sd * depthW * 0.8} ${topY + 12} L${edgeX} ${topY + 8}Z`,
          fadeMid, null, 0
        );
      }
    }
    c.restore();
    paintPath(faceOutline, null, INK, 4.8);

    // 6. Side Hair (taper fade for Japosai, hanging side dreads for Ciwa with soft-body sway)
    if (!state.lab && (layers.sides === 'taperFade' || layers.sides === 'highFade')) {
      const fadeLow = mix(skin, hair, 0.34);
      const fadeMid = mix(skin, hair, 0.64);
      for (const sd of [-1, 1]) {
        const sx = sd * (rx - 2) - s * 5;
        paintPath(
          `M${sx} 8 Q${sx + sd * 3} -12 ${sx - sd * 4} -22 L${sx - sd * 12} -10 Q${sx - sd * 6} -2 ${sx - sd * 4} 8Z`,
          fadeLow, null, 0
        );
        paintPath(
          `M${sx} -10 Q${sx + sd * 3} -26 ${sx - sd * 6} ${topY + 18} L${sx - sd * 14} ${topY + 26} Q${sx - sd * 8} -18 ${sx - sd * 8} -8Z`,
          fadeMid, null, 0
        );
      }
    } else if (layers.sides === 'dreads') {
      for (const sd of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const dx = sd * (rx - 2 + k * 9) - s * 4;
          const sw = hairSoftX * (0.85 + k * 0.25);
          paintPath(
            `M${dx - 7} -22 Q${dx + sd * 6 + sw * 0.5} 26 ${dx + sd * 2 + sw} ${74 * vol} Q${dx - sd * 4 + sw} ${82 * vol} ${dx - sd * 9 + sw} ${72 * vol} Q${dx - sd * 5 + sw * 0.5} 26 ${dx - sd * 8} -22Z`,
            hair, INK, 3.8
          );
        }
      }
    }

    // 7. Front/Crown Hair Layer with Soft-Body Spring Deformation!
    c.save();
    if (state.lab) {
      c.translate(faceShiftX + hairSoftX * 0.4, hairSoftY * 0.35);
      c.rotate(hairSoftRot * 0.4);
      if (layers.front === 'none') {
        // Bald crown shine (Ciwa monkBald / bald)
        paintPath(`M${-rx * 0.45} ${topY + 14} Q0 ${topY + 3} ${rx * 0.45} ${topY + 14}`, null, mix(skin, CREAM, 0.38), 5);
      } else {
        // Scale crown cleanly with profile shrink so hairline never detaches or opens a gap!
        const crownM = { ...headM, rx: rx * profShrink };
        const hairYaw = s * 0.35;
        drawHairFrontLayer(drawH, 'front', crownM, hairYaw, spec, hair, shine, skin, mix, INK, false, false, 'none');
        // In 3/4-to-profile views, wrap the back-temple hair side smoothly behind the ear so skull stays seamless
        if (absS > 0.35) {
          const backDir = -Math.sign(s);
          const backEdge = backDir * (crownM.rx + 2);
          const wrapW = lerp(8, crownM.rx * 0.72, smoothstep((absS - 0.35) / 0.55));
          paintPath(
            `M${backEdge} ${topY + 22} Q${backEdge - backDir * wrapW} ${topY + 26} ${backEdge - backDir * wrapW * 0.55} 14 ` +
            `L${backEdge} 12 Q${backEdge + backDir * 4} -8 ${backEdge} ${topY + 22}Z`,
            hair, null, 0
          );
        }
      }
    } else {
      c.translate(hairSoftX * 0.55 - s * 4, hairSoftY * 0.45);
      c.rotate(hairSoftRot * 0.5);
      const w = rx + 2;
      const hlY = topY + 28 + (layers.hairline === 'straight' ? 4 : 0);
      const hlCurve = layers.hairline === 'straight'
        ? `L${w * 0.78} ${hlY - 6} H${-w * 0.78} L${-w} ${hlY + 12}`
        : `Q${w * 0.52} ${hlY - 16} 0 ${hlY - 18} Q${-w * 0.52} ${hlY - 16} ${-w} ${hlY + 14}`;

      if (layers.front === 'curlyTop') {
        const crownTop = topY - 23 * vol;
        paintPath(`M${-w} ${hlY + 8} Q${-w * 1.08} ${crownTop + 8} 0 ${crownTop} Q${w * 1.08} ${crownTop + 8} ${w} ${hlY + 8} ${hlCurve}Z`, hair, INK, 4.4);
        for (let j = 0; j < 11; j++) {
          const u = j / 10;
          const a = Math.PI * (1.04 + u * 0.92);
          const bx = w * 0.94 * Math.cos(a) + hairSoftX * 0.18 * Math.sin(u * Math.PI);
          const by = (topY + 32) + 50 * vol * Math.sin(a) + hairSoftY * 0.18;
          oval(bx, by, 12.2 * vol, 11.2 * vol, hair, INK, 2.5);
        }
        for (let j = 0; j < 6; j++) {
          oval(lerp(-w * 0.68, w * 0.68, j / 5), crownTop + 16 + Math.sin(j * 1.9) * 4, 12.5 * vol, 9.5 * vol, hair, null, 0);
        }
        paintPath(`M${-w * 0.52} ${crownTop + 10} Q0 ${crownTop - 2} ${w * 0.52} ${crownTop + 10}`, null, shine, 4.2);
      } else if (layers.front === 'dreadsFront') {
        const dTop = topY - 26 * vol;
        paintPath(`M${-w} ${hlY + 6} Q${-w} ${dTop + 10} 0 ${dTop} Q${w} ${dTop + 10} ${w} ${hlY + 6} ${hlCurve}Z`, hair, INK, 4.4);
        const locks = [[-0.95, -0.52, 36], [-0.66, -0.80, 44], [-0.34, -0.94, 40], [0, -0.98, 35], [0.34, -0.94, 41], [0.66, -0.80, 45], [0.95, -0.52, 36]];
        for (let i = 0; i < locks.length; i++) {
          const [lx, ly, len] = locks[i];
          const x0 = lx * w;
          const y0 = topY + 32 + ly * (50 * vol);
          const strandLag = hairSoftX * (0.95 + 0.35 * Math.abs(lx)) + Math.sin(t * 3.1 + i * 1.1) * 1.2;
          const tipX = x0 + lx * 20 * vol + strandLag;
          const tipY = y0 + len * vol + hairSoftY * 0.45;
          paintPath(
            `M${x0 - 8} ${y0 - 6} Q${(x0 + tipX) * 0.5 + lx * 7} ${(y0 + tipY) * 0.5 - 10} ${tipX - 5} ${tipY} Q${tipX} ${tipY + 7} ${tipX + 6} ${tipY - 1} Q${(x0 + tipX) * 0.5 + lx * 9} ${(y0 + tipY) * 0.5 - 3} ${x0 + 8} ${y0 + 4}Z`,
            hair, INK, 3.6
          );
        }
      } else {
        const crownTop = topY - 16 * vol;
        paintPath(`M${-w} ${hlY + 14} Q${-w * 1.12} ${crownTop + 12} 0 ${crownTop} Q${w * 1.12} ${crownTop + 12} ${w} ${hlY + 14} ${hlCurve}Z`, hair, INK, 4.6);
        paintPath(`M${-w * 0.52} ${crownTop + 14} Q0 ${crownTop + 2} ${w * 0.52} ${crownTop + 14}`, null, shine, 5.2);
      }
    }
    c.restore();

    // 8. Near Ear — anchored cleanly to the back-temple jaw hinge (NEVER touching near eye in profile!)
    const nearEdgeX = nearSide < 0 ? (faceShiftX - chL) : (faceShiftX + chR);
    const nearEx = state.lab
      ? lerp(nearEdgeX + nearSide * 1, faceShiftX + nearSide * (rx * 0.44), smoothstep((absS - 0.35) / 0.55))
      : nearEdgeX + nearSide * lerp(1, -12, absS);
    drawEar(nearEx, 16, nearSide, skin, state.lab ? lerp(1, 0.78, profBlend) : 1);
    if (rearAmt > 0.01) {
      // Full back-of-head (nuca) turn with symmetric ears, nape skin, and back hair/ponytail/monkBald!
      c.save();
      c.globalAlpha *= rearAmt;
      if (rearAmt > 0.25) {
        drawEar(-rx - 1, 16, -1, skin, clamp((rearAmt - 0.2) / 0.8, 0.2, 1));
        drawEar(rx + 1, 16, 1, skin, clamp((rearAmt - 0.2) / 0.8, 0.2, 1));
      }
      const rearBaseFill = (style === 'bald' || style === 'monkBald') ? skin : hair;
      oval(0, -4, rx + 2, faceRy * 1.01, rearBaseFill, INK, 5.0);
      if (style === 'monkBald') {
        c.save();
        c.beginPath();
        c.ellipse(0, -4, rx + 2, faceRy * 1.01, 0, 0, Math.PI * 2);
        c.clip();
        paintPath(`M${-rx - 12} -8 Q0 -20 ${rx + 12} -8 V${botY + 10} H${-rx - 12}Z`, hair, INK, 3.6);
        paintPath(`M${-rx * 0.65} ${botY - 12} Q0 ${botY - 22} ${rx * 0.65} ${botY - 12} V${botY + 12} H${-rx * 0.65}Z`, skin, null, 0);
        c.restore();
        oval(0, -4, rx + 2, faceRy * 1.01, null, INK, 5.0);
      } else if (style !== 'bald') {
        // Subtle nape skin edge at lower back of head + full back hair layer (ponytail/bun/short/curls/etc.)
        c.save();
        c.beginPath();
        c.ellipse(0, -4, rx + 2, faceRy * 1.01, 0, 0, Math.PI * 2);
        c.clip();
        paintPath(`M${-rx * 0.68} ${botY - 10} Q0 ${botY - 20} ${rx * 0.68} ${botY - 10} V${botY + 12} H${-rx * 0.68}Z`, skin, null, 0);
        c.restore();
        oval(0, -4, rx + 2, faceRy * 1.01, null, INK, 5.0);
        paintPath(`M${-rx * 0.45} ${topY + 18} Q0 ${topY + 4} ${rx * 0.45} ${topY + 18}`, null, shine, 5.0);
        drawHairBackLayer(drawH, 'back', headM, 0, 0, hairSoftX, spec, hair, shine, INK, GOLD, false);
      }
      c.restore();
    }

    // 9. Continuous 2.5D Facial Features (eyes, brows, nose, facial hair, lips)
    const mood = state.expression && state.expression !== 'auto' ? state.expression : 'auto';
    const prevMood = state.prevExpression && state.prevExpression !== 'auto' ? state.prevExpression : mood;
    const faceBlend = state.faceBlend ?? 1;
    const speaking = !!state.speaking;
    const act = state.action || 'idle';
    const pitchY = clamp((hBone.nod || 0) * 11, -7.5, 8.5);
    const blink = clamp(state.blink ?? 0, 0, 1);

    const fromFace = { mood: prevMood, action: act, speaking };
    const toFace = { mood, action: act, speaking };

    c.save();
    // In lab mode, use true 3D cylindrical projection around head center (prevents Cyclops/blank face & ear-eye overlap!)
    c.translate(state.lab ? 0 : featShift, pitchY);
    if (state.lab) {
      const faceAlpha = 1 - smoothstep(rearAmt * 1.55);
      if (faceAlpha <= 0.01) { c.restore(); c.restore(); return; }
      c.globalAlpha *= faceAlpha;
    }

    // Facial hair (aligned cleanly with face contour across 3/4 and profile!)
    const fhScaleX = clamp(0.72 + 0.28 * cY, 0.65, 1);
    const fhShiftX = state.lab ? faceShiftX + s * (rx * 0.14) : 0;
    if (state.lab && ['chinCurtain','fullBeard'].includes(facialHair)) {
      c.save();
      c.translate(fhShiftX, 0);
      c.scale(profShrink * clamp(0.82 + 0.18 * cY, 0.74, 1), 1);
      drawExpandedFacialHair(drawH,'front',headM,s,0,facialHair,hair,INK,false);
      c.restore();
    } else if (facialHair === 'vanDyke') {
      c.save();
      c.translate(fhShiftX, 0);
      c.scale(fhScaleX, 1);
      // Crisp V3-faithful mustache + lower chin beard contour
      paintPath('M-22 41 Q-10 35 0 38 Q10 35 22 41 Q10 43 0 41 Q-10 43 -22 41Z', hair, INK, 2.0);
      paintPath(`M-20 ${botY - 12} Q0 ${botY - 6} 20 ${botY - 12} Q15 ${botY + 3} 0 ${botY + 4} Q-15 ${botY + 3} -20 ${botY - 12}Z`, hair, INK, 2.4);
      c.restore();
    } else if (facialHair === 'stubble') {
      c.save();
      c.translate(fhShiftX, 0);
      c.scale(fhScaleX, 1);
      paintPath(`M-30 44 Q0 58 30 44 Q24 ${botY - 2} 0 ${botY + 2} Q-24 ${botY - 2} -30 44Z`, 'rgba(26,20,30,0.16)', null, 0);
      c.restore();
    }

    // Eyes with true 3D cylindrical projection in lab mode (near eye moves forward behind nose in profile; ZERO blank half-face or ear collision!)
    const esp = face.eyeSpacing || 1;
    const gazeX = clamp((state.gazeX ?? 0) + s * 3.4, -6.2, 6.2);
    const gazeY = clamp(state.gazeY ?? 0, -5.2, 5.2);
    const cylRad = rx * 0.80 * profShrink;
    const eyeAngHalf = Math.asin(clamp((26 * esp) / Math.max(36, rx * 0.80), 0.25, 0.66));

    for (const sideSign of [-1, 1]) {
      const eye = eyeMotion(fromFace, toFace, faceBlend, false, sideSign, face);
      const isFarEye = (s > 0 && sideSign > 0) || (s < 0 && sideSign < 0);
      let ex, scaleX, eyeVis;
      if (state.lab) {
        const ang = yaw + sideSign * eyeAngHalf;
        const cosA = Math.cos(ang);
        eyeVis = isFarEye ? smoothstep((cosA - 0.14) / 0.26) : 1;
        if (eyeVis < 0.05) continue;
        ex = faceShiftX + Math.sin(ang) * cylRad;
        scaleX = lerp(0.58, 1.0, clamp(cosA, 0, 1)) * eyeVis;
      } else {
        eyeVis = isFarEye ? clamp(1 - smoothstep((absS - 0.86) / 0.14), 0, 1) : 1;
        if (eyeVis < 0.05) continue;
        const baseEx = sideSign * 26 * esp;
        ex = isFarEye ? baseEx - s * 7.5 : baseEx - s * 2.5;
        scaleX = (isFarEye ? lerp(1, 0.70, absS) : lerp(1, 0.94, absS)) * eyeVis;
      }

      c.save();
      c.translate(ex, 13);
      c.scale(scaleX, 1);
      if (face.eyeTilt) c.rotate(-sideSign * face.eyeTilt);

      // Apply smooth acting blink
      eye.height *= (1 - blink);
      eye.closed = Math.max(blink, eye.closed);

      if ((face.eyeBags || 0) > 0.15) {
        paintPath(`M-11 15 Q0 ${18 + face.eyeBags * 4} 11 15`, null, shade, 2.2);
      }

      if (eye.closed > 0.86) {
        paintPath(mood === 'laugh' ? 'M-10 2 Q0 -7 10 2' : 'M-10 1 Q0 6 10 1', null, INK, 4.6);
      } else {
        const eyeS = (face.eyeSize || 1) * (eye.pop ? 1.24 : 1);
        const eyeRx = (face.eyeShape === 'hooded' || face.eyeShape === 'almond' ? 13.0 : 12.0) * eyeS;
        const eyeRy = Math.max(2.2, eye.height * eyeS);
        oval(0, 0, eyeRx, eyeRy, '#fffcf4', INK, 3.0);

        c.save();
        c.beginPath();
        c.ellipse(0, 0, eyeRx, eyeRy, 0, 0, Math.PI * 2);
        c.clip();
        const pr = eye.pupil * eyeS;
        const irisH = Math.min(eye.iris, eye.height * 0.86) * eyeS;
        const irisCol = face.eyeColor || INK;
        oval(gazeX, 1 + gazeY + eye.gaze, pr, irisH, irisCol);
        if (face.eyeColor) oval(gazeX, 1 + gazeY + eye.gaze, pr * 0.52, irisH * 0.58, INK);
        oval(gazeX - 2.2, gazeY + eye.gaze - 3.6, 2.8, 2.8, '#ffffff');
        c.restore();

        // Upper eyelid (hooded / deadpan / suspicious squint)
        const lidAmt = clamp(eye.lid + (state.squint ?? 0), 0, 0.82);
        if (lidAmt > 0.06) {
          const lidY = lerp(-eyeRy * 0.92, -eyeRy * 0.06, lidAmt);
          c.save();
          c.beginPath();
          c.ellipse(0, 0, eyeRx + 1, eyeRy + 1, 0, 0, Math.PI * 2);
          c.clip();
          paintPath(`M${-eyeRx - 2} ${lidY} H${eyeRx + 2} V${-eyeRy - 4} H${-eyeRx - 2}Z`, skin, null, 0);
          line([-eyeRx, lidY], [eyeRx, lidY], 3.1, INK);
          c.restore();
        }
      }

      // Expressive eyebrow (supports independent brow raise for silent skepticism!)
      const browBoost = sideSign > 0 ? (state.browRaiseR ?? 0) : (state.browRaiseL ?? 0);
      const bw = 5.2 * (face.browThickness || 1);
      c.save();
      c.scale(sideSign, 1);
      paintPath(
        `M-11.5 ${eye.inner - browBoost * 6} Q0 ${eye.arc - browBoost * 9} 11.5 ${eye.outer - browBoost * 4}`,
        null, INK, bw
      );
      c.restore();
      c.restore();
    }

    // Continuous 2.5D Nose (cylindrically positioned ahead of near eye in profile!)
    const ns = face.noseShape || 'button';
    const nw = face.noseWidth || 1;
    const nl = face.noseLength || 1;
    const noseX = state.lab ? faceShiftX + s * (rx * 0.84 * profShrink) : s * 10;
    const nW = (ns === 'broad' ? 12 : ns === 'flat' ? 11 : 8) * nw;
    const nH = (ns === 'flat' ? 6 : 9) * nl;
    paintPath(
      `M${noseX - nW * 0.4} ${20 - nH * 0.4} Q${noseX + s * 8} ${28 + nH * 0.25} ${noseX + nW * 0.55} ${26}`,
      null, shade, 3.6
    );
    if (ns === 'broad' || ns === 'flat') {
      oval(noseX - nW * 0.42, 27, 2.8, 1.9, shade);
      oval(noseX + nW * 0.42, 27, 2.8, 1.9, shade);
    }

    // Mouth (strictly closed during silent reaction; real audio envelope + text-viseme shape in lab!)
    let lipOpen = null;
    let visemeShape = null;
    if (speaking && state.cueText) {
      const tv = sampleTextViseme(state.cueText, state.cueElapsed ?? 0, state.cueDuration ?? 3, mood, index);
      if (tv) {
        lipOpen = tv.open;
        visemeShape = tv.viseme;
      }
      if (state.audioLevel != null) {
        if (state.audioLevel < 0.055) {
          lipOpen = 0;
          visemeShape = 'closed';
        } else {
          lipOpen = clamp(state.audioLevel * (0.58 + 0.52 * (lipOpen ?? 0.65)), 0, 1);
        }
      }
    }
    const voice = speaking ? Math.abs(Math.sin(t * 13.2 + index * 1.9) * Math.cos(t * 4.3 + index)) : 0;
    const mv = mouthMotion(fromFace, toFace, faceBlend, voice, face);
    const [mw0, my, curve, open0, asym, teeth] = mv;
    const visWidthMul = visemeShape === 'O' ? 0.62 : visemeShape === 'E' ? 1.18 : visemeShape === 'FV' ? 0.82 : 1;
    const zcrMul = state.audioZcr != null ? lerp(0.92, 1.16, clamp(state.audioZcr * 3, 0, 1)) : 1;
    const mw = mw0 * clamp(0.65 + 0.35 * cY, 0.52, 1) * (speaking ? visWidthMul * zcrMul : 1);
    const open = speaking
      ? (lipOpen !== null ? lipOpen * (visemeShape === 'O' ? 17.5 : visemeShape === 'FV' ? 6.5 : 15.5) : open0)
      : (state.forceClosedMouth ? 0 : open0);
    const mouthX = state.lab ? faceShiftX + s * (rx * 0.56 * profShrink) : s * 6;
    const lipCol = mix(skin, '#9c3c44', 0.34);

    if (open > 1.8) {
      paintPath(
        `M${mouthX - mw} ${my} Q${mouthX} ${my + curve - open * 0.35} ${mouthX + mw} ${my - asym} ` +
        `Q${mouthX} ${my + curve + open * 1.15} ${mouthX - mw} ${my}Z`,
        '#4c1622', INK, 3.4
      );
      if (teeth) {
        paintPath(
          `M${mouthX - mw * 0.72} ${my + 1} Q${mouthX} ${my + curve + 3} ${mouthX + mw * 0.72} ${my + 1 - asym * 0.5} ` +
          `L${mouthX + mw * 0.62} ${my + 6} Q${mouthX} ${my + curve + 7} ${mouthX - mw * 0.62} ${my + 6}Z`,
          '#fffdf6', null, 0
        );
      }
    } else {
      // Crisp closed expressive mouth (subtle full lower lip accent for Japosai/Ciwa)
      paintPath(`M${mouthX - mw} ${my} Q${mouthX} ${my + curve} ${mouthX + mw} ${my - asym}`, null, INK, 4.0);
      if ((face.lipFullness || 0) > 0.7) {
        paintPath(`M${mouthX - mw * 0.55} ${my + 5} Q${mouthX} ${my + curve + 7.5} ${mouthX + mw * 0.55} ${my + 5 - asym * 0.5}`, null, lipCol, 3.0);
      }
    }

    c.restore(); // end face feature group
    c.restore(); // end head group
  }

  // --- DEPTH-SORTED ASSEMBLY (ZERO POPPING, CLEAN OVERLAP!) ---
  if (state.armOnly) {
    drawArm(rig.arms[state.armOnly],true);
    c.restore();
    return;
  }
  const legsArr = [rig.legs.left, rig.legs.right].sort((a, b) => b.zDepth - a.zDepth);
  const armsArr = [rig.arms.left, rig.arms.right].sort((a, b) => b.zDepth - a.zDepth);

  // 1. Far leg
  if (!state.trunkOnly) drawLeg(legsArr[0]);

  // 2. Far arm (behind torso when turned)
  if (!state.trunkOnly && armsArr[0].isFar) {
    drawArm(armsArr[0], false);
  }

  // 3. Near leg + seamless pelvis bridge welded to waist
  if (!state.trunkOnly) drawLeg(legsArr[1]);
  const pelW = lerp(Math.max(skel.waistHalf * 0.94, skel.bellyHalf * 0.80), Math.max(26, (skel.profileBack + skel.profileChest + skel.bellyFront * 0.55) * 0.5), Math.abs(Math.sin(rig.pelvisYaw)));
  oval(rig.bones.pelvis.pos[0], rig.bones.pelvis.pos[1] + 5, pelW * rig.squashX, 17 + (skel.bellyDrop || 0) * 0.2, pants, INK, 4.4);

  // 4. Deformed spine torso + clothing + soft chain/drawstrings
  drawDeformedTorso();

  // 5. Articulated neck + head (lab uses decoupled faithful V3 head renderer when provided!)
  drawNeck();
  if (typeof state.drawHead === 'function') {
    state.drawHead(c, spec, index, rig, soft, state);
  } else {
    drawContinuousHead();
  }
  if (state.trunkOnly) { c.restore(); return; }
  state.beforeArms?.(c,rig);

  // 6. Foreground arm(s)
  if (!armsArr[0].isFar) {
    drawArm(armsArr[0], true);
  }
  drawArm(armsArr[1], true);

  c.restore();
}

/**
 * Convenience entry point matching M2 character draw signature for standalone use or tests.
 */
export function createPerformanceCharacter(spec, index = 0) {
  const skel = computeSkeleton(spec, index);
  return {
    skel,
    render(ctx, rig, soft, state) {
      renderPerformanceCharacter(ctx, spec, index, rig, soft, state);
    }
  };
}
