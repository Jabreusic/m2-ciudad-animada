// M2 Shared Functional 3D Props — Single Source of Truth for Stage (Three.js) & Held (Cartoon9 Rig3D)
// Provides unified procedural 3D triangle meshes, anatomical grip points, physical scale, mass,
// collision bounds, and deterministic deformation/inertia (flexible plastic bag, bottles, glasses).
import * as THREE from '../vendor/three.module.js';

const V = THREE.Vector3;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

export const RIG_PX_PER_M = 512 / 2.79;
export const M_PER_RIG_PX = 2.79 / 512;

export function parseHexRgb(col, fallback = [34, 38, 48]) {
  if (Array.isArray(col) && col.length >= 3) return [col[0], col[1], col[2]];
  if (typeof col === 'string') {
    if (col[0] === '#' && col.length >= 7) {
      return [parseInt(col.slice(1, 3), 16), parseInt(col.slice(3, 5), 16), parseInt(col.slice(5, 7), 16)];
    }
    const m = col.match(/[\d.]+/g);
    if (m && m.length >= 3) return [Number(m[0]), Number(m[1]), Number(m[2])];
  }
  return fallback.slice();
}

export function mixRgb(a, b, t) {
  return [
    Math.round(clamp(lerp(a[0], b[0], t), 0, 255)),
    Math.round(clamp(lerp(a[1], b[1], t), 0, 255)),
    Math.round(clamp(lerp(a[2], b[2], t), 0, 255))
  ];
}

// Deterministic hash in [-1, 1] for repeatable crease/content lumps
function hashSigned(n) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (((x ^ (x >>> 16)) >>> 0) / 2147483648) - 1;
}

// The same sheet is world geometry (flat on XZ) and held geometry.
export const SHEET_DIMENSIONS=Object.freeze({
  paper:{halfW:20,halfH:28,halfD:.38},
  document:{halfW:20,halfH:28,halfD:.75},
  letter:{halfW:19,halfH:12,halfD:.65},
  receipt:{halfW:8,halfH:21,halfD:.32},
  sheetMusic:{halfW:21,halfH:29,halfD:.42},
  map:{halfW:25,halfH:20,halfD:.45},
  photo:{halfW:13,halfH:16,halfD:.52}
});
export const isSheetProp=type=>Object.hasOwn(SHEET_DIMENSIONS,type);
function sheetSpec(type){
 const {halfW,halfH,halfD}=SHEET_DIMENSIONS[type];
 return {id:type,kind:'sheet',defaultColor:type==='map'?'#e8d8ad':'#fffdf5',emptyMass:.006,fullMass:.065,
  gripKind:'sheetEdge',gripPose:'pinch',collider:[2*halfW*M_PER_RIG_PX,2*halfD*M_PER_RIG_PX,2*halfH*M_PER_RIG_PX],
  restOffsetY:halfD*M_PER_RIG_PX,twoHanded:false,flexible:false,roughness:.92,metalness:0};
}
// Registry of functional 3D props (Stage 1: flexible plastic bag, bottles, glasses)
// Physical dimensions in meters; rig coordinates multiply by RIG_PX_PER_M.
export const FUNCTIONAL_PROPS = Object.freeze({
  ...Object.fromEntries(Object.keys(SHEET_DIMENSIONS).map(type=>[type,sheetSpec(type)])),
  shoppingBag: {
    id: 'shoppingBag',
    kind: 'plasticBag',
    defaultColor: '#1d2129',
    defaultFill: 0.64,
    emptyMass: 0.14,
    fullMass: 2.45,
    gripKind: 'bagHandle',
    gripPose: 'bagHandle',
    handOffset: (s, side, pelY) => [
      side * Math.max(s.shoulderHalf + 18, s.waistHalf + 24),
      s.legSpan + pelY + s.torsoLen * 0.04,
      14
    ],
    gripRadiusPx: 4.6,
    gripHalfLenPx: 13.5,
    collider: [0.30, 0.30, 0.22],
    restOffsetY: 0.36,
    twoHanded: false,
    flexible: true,
    roughness: 0.42,
    metalness: 0.06
  },
  bag: {
    id: 'bag',
    kind: 'plasticBag',
    defaultColor: '#1d2129',
    defaultFill: 0.58,
    emptyMass: 0.16,
    fullMass: 2.1,
    gripKind: 'bagHandle',
    gripPose: 'bagHandle',
    handOffset: (s, side, pelY) => [
      side * Math.max(s.shoulderHalf + 18, s.waistHalf + 24),
      s.legSpan + pelY + s.torsoLen * 0.04,
      14
    ],
    gripRadiusPx: 4.6,
    gripHalfLenPx: 13.5,
    collider: [0.29, 0.29, 0.21],
    restOffsetY: 0.35,
    twoHanded: false,
    flexible: true,
    roughness: 0.52,
    metalness: 0.03
  },
  bottle: {
    id: 'bottle',
    kind: 'bottle',
    defaultColor: '#2e8b57',
    emptyMass: 0.32,
    fullMass: 0.78,
    gripKind: 'cylinder',
    gripPose: 'glass',
    gripRadiusPx: 9.0,
    gripHalfHeightPx: 17.0,
    collider: [0.10, 0.265, 0.10],
    restOffsetY: 17.0 * M_PER_RIG_PX,
    twoHanded: false,
    flexible: false,
    roughness: 0.22,
    metalness: 0.05
  },
  waterBottle: {
    id: 'waterBottle',
    kind: 'waterBottle',
    defaultColor: '#3db8e0',
    emptyMass: 0.18,
    fullMass: 0.68,
    gripKind: 'cylinder',
    gripPose: 'glass',
    gripRadiusPx: 9.0,
    gripHalfHeightPx: 17.0,
    collider: [0.10, 0.245, 0.10],
    restOffsetY: 17.0 * M_PER_RIG_PX,
    twoHanded: false,
    flexible: false,
    roughness: 0.28,
    metalness: 0.04
  },
  glass: {
    id: 'glass',
    kind: 'glass',
    defaultColor: '#b8e6ff',
    defaultLiquidColor: '#e89b38',
    emptyMass: 0.22,
    fullMass: 0.42,
    gripKind: 'glass',
    gripPose: 'glass',
    gripRadiusPx: 10.6,
    gripHalfHeightPx: 17.5,
    collider: [0.11, 0.19, 0.11],
    restOffsetY: 17.5 * M_PER_RIG_PX,
    twoHanded: false,
    flexible: false,
    roughness: 0.14,
    metalness: 0.08
  }
});

export function getFunctionalPropSpec(type) {
  return Object.hasOwn(FUNCTIONAL_PROPS, type) ? FUNCTIONAL_PROPS[type] : null;
}

export function isFunctional3DProp(type) {
  return Object.hasOwn(FUNCTIONAL_PROPS, type);
}

export function isFlexibleBagProp(type) {
  const s = getFunctionalPropSpec(type);
  return !!s?.flexible;
}

export function computePropMass(type, opts = {}) {
  const s = getFunctionalPropSpec(type);
  if (!s) return 0.35;
  if (Number.isFinite(opts.mass) && opts.mass > 0) return clamp(opts.mass, 0.05, 40);
  const fill = clamp(
    Number.isFinite(opts.fill) ? opts.fill : (opts.containedCount > 0 ? clamp(0.45 + opts.containedCount * 0.22, 0.45, 1) : (s.defaultFill ?? 0.65)),
    0, 1
  );
  return lerp(s.emptyMass, s.fullMass, fill);
}

/**
 * Deterministic pendulum inertia sway for a carried flexible bag (or hanging prop).
 * Returns { swayX, swayZ, stretch, bounce } in radians / normalized units.
 * Couples walking stride phase, locomotion speed, yaw turning, and mass.
 */
export function evaluateBagInertia(opts = {}) {
  const t = Number.isFinite(opts.t) ? opts.t : 0;
  const walking = !!opts.walking;
  const running = !!opts.running;
  const walkWeight = clamp(Number.isFinite(opts.walkWeight) ? opts.walkWeight : (walking ? 1 : 0), 0, 1);
  const stridePhase = Number.isFinite(opts.stridePhase) ? opts.stridePhase : (t * 4.8);
  const mass = clamp(Number.isFinite(opts.mass) ? opts.mass : 1.4, 0.15, 5.0);
  const side = opts.side || 1; // -1 right hand slot, +1 left hand slot
  const yawVel = clamp(Number.isFinite(opts.yawVel) ? opts.yawVel : 0, -4, 4);
  const restFactor = clamp(Number.isFinite(opts.restFactor) ? opts.restFactor : 0, 0, 1);
  const active = 1 - restFactor;

  // Heavier bags swing slightly slower with slightly more lag and stretch
  const massLag = clamp((mass - 0.3) * 0.18, 0, 0.45);
  const swingAmp = (running ? 0.34 : 0.22) * walkWeight * (1.12 - massLag * 0.35);
  const lagPhase = stridePhase - 0.55 - massLag;
  // Forward/back swing in actor-local Z (coupled to arm swing with pendulum lag!)
  const walkSwayZ = Math.cos(lagPhase) * swingAmp + (running ? -0.10 : -0.045) * walkWeight;
  // Gentle lateral sway in X from step weight transfer + centrifugal turn lag
  const idleMicro = Math.sin(t * 2.1 + side * 0.7) * 0.028 * (1 - walkWeight * 0.5);
  const walkSwayX = Math.sin(lagPhase * 0.5) * 0.055 * walkWeight + side * 0.032 * walkWeight - yawVel * 0.085;
  // Vertical inertia bounce at double stride frequency (bag stretches down at footstep impact)
  const bounce = walking ? (Math.cos(stridePhase * 2 - 0.45) * 0.045 * walkWeight) : Math.sin(t * 1.9) * 0.008;

  return {
    swayX: clamp((walkSwayX + idleMicro) * active, -0.45, 0.45),
    swayZ: clamp(walkSwayZ * active, -0.48, 0.48),
    bounce: bounce * active,
    mass,
    stretch: (0.04 + clamp((mass - 0.2) * 0.055, 0, 0.16) + Math.max(0, bounce)) * active
  };
}

// Compute smooth per-vertex normals for an indexed triangle mesh
function computeMeshNormals(vertices, triangles) {
  const normals = vertices.map(() => new V(0, 0, 0));
  const ab = new V(), ac = new V(), fn = new V();
  for (let i = 0; i < triangles.length; i++) {
    const [i0, i1, i2] = triangles[i];
    const a = vertices[i0], b = vertices[i1], c = vertices[i2];
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    fn.crossVectors(ab, ac);
    normals[i0].add(fn);
    normals[i1].add(fn);
    normals[i2].add(fn);
  }
  for (let i = 0; i < normals.length; i++) {
    if (normals[i].lengthSq() > 1e-12) normals[i].normalize();
    else normals[i].set(0, 1, 0);
  }
  return normals;
}

// Helper: add a swept elliptical tube along a 3D polyline into a shared mesh buffer
function addTube(vertices, triangles, partIds, vertexColors, pathPts, rxFn, rzFn, radialSegs, partId, baseCol, shadeCol) {
  const baseIdx = vertices.length;
  const n = pathPts.length;
  const tang = new V(), side = new V(), binorm = new V(), up = new V(0, 0, 1);
  for (let i = 0; i < n; i++) {
    const p = pathPts[i];
    if (i === 0) tang.subVectors(pathPts[1], p);
    else if (i === n - 1) tang.subVectors(p, pathPts[i - 1]);
    else tang.subVectors(pathPts[i + 1], pathPts[i - 1]);
    if (tang.lengthSq() < 1e-10) tang.set(0, 1, 0);
    else tang.normalize();

    // Stable frame so ribbon strap stays flat against handle arch
    side.crossVectors(tang, up);
    if (side.lengthSq() < 1e-5) side.crossVectors(tang, new V(1, 0, 0));
    side.normalize();
    binorm.crossVectors(side, tang).normalize();

    const u = i / Math.max(1, n - 1);
    const rx = typeof rxFn === 'function' ? rxFn(u) : rxFn;
    const rz = typeof rzFn === 'function' ? rzFn(u) : rzFn;
    for (let j = 0; j < radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Slight pinch crease along plastic strap edge
      const crease = 1 + 0.14 * Math.cos(2 * a);
      const pt = p.clone()
        .addScaledVector(side, ca * rx * crease)
        .addScaledVector(binorm, sa * rz);
      vertices.push(pt);
      const tint = 0.5 + 0.5 * sa;
      vertexColors.push(mixRgb(shadeCol, baseCol, 0.45 + 0.55 * tint));
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      const a = baseIdx + i * radialSegs + j;
      const b = baseIdx + i * radialSegs + jNext;
      const c = baseIdx + (i + 1) * radialSegs + jNext;
      const d = baseIdx + (i + 1) * radialSegs + j;
      triangles.push([a, b, c], [a, c, d]);
      partIds.push(partId, partId);
    }
  }
}

/**
 * Shared Deformable 3D Flexible Plastic Bag Mesh (Funda Plástica Negra / Shopping Bag).
 * Coordinates in meters.
 *   - In 'held' mode (restFactor = 0): origin (0, 0, 0) is the exact finger crook inside the gathered handles!
 *     Handles loop over y = 0, bag hangs downward into -Y (bottom around y ≈ -0.43 m).
 *   - In 'resting' mode (restFactor = 1): bottom flattens cleanly on y = bottomY, belly widens,
 *     upper mouth collapses softly, and the two handles flop/drape organically to the sides.
 *   - Callers aligning to floor/table simply translate by (0, -bounds.minY, 0)!
 */
export function buildPlasticBagMeshData(opts = {}) {
  const fill = clamp(Number.isFinite(opts.fill) ? opts.fill : 0.64, 0.05, 1.0);
  const restFactor = clamp(Number.isFinite(opts.restFactor) ? opts.restFactor : (opts.mode === 'resting' ? 1 : 0), 0, 1);
  const heldFactor = 1 - restFactor;
  const swayX = clamp(Number.isFinite(opts.swayX) ? opts.swayX : 0, -0.5, 0.5) * heldFactor;
  const swayZ = clamp(Number.isFinite(opts.swayZ) ? opts.swayZ : 0, -0.5, 0.5) * heldFactor;
  const stretch = clamp(Number.isFinite(opts.stretch) ? opts.stretch : (0.04 + fill * 0.11), 0, 0.25) * heldFactor;
  const seed = Number.isFinite(opts.seed) ? opts.seed : 7;
  const isOpen = opts.state === 'open';

  const rawRgb = parseHexRgb(opts.color || '#1d2129', [29, 33, 41]);
  // Lift near-pure black slightly to rich charcoal-slate so folds, creases & Cartoon9 ink pop!
  const lum = (rawRgb[0] * 0.299 + rawRgb[1] * 0.587 + rawRgb[2] * 0.114) / 255;
  const baseCol = lum < 0.18
    ? [Math.max(36, rawRgb[0] + 10), Math.max(40, rawRgb[1] + 11), Math.max(50, rawRgb[2] + 14)]
    : rawRgb;
  const creaseDark = mixRgb(baseCol, [12, 14, 22], 0.52);
  const ridgeHi = mixRgb(baseCol, [130, 144, 172], lum < 0.25 ? 0.34 : 0.26);

  const vertices = [];
  const triangles = [];
  const partIds = [];
  const vertexColors = [];

  // Body geometry parameters (meters)
  // Handle arch sits at y = 0 in held mode; bag mouth/shoulders start around y = -0.105 m
  const neckTopY = lerp(-0.105, -0.118, restFactor);
  const heldBodyH = (0.285 + 0.045 * fill) * (1 + stretch);
  const restBodyH = 0.245 + 0.045 * fill;
  const bodyH = lerp(heldBodyH, restBodyH, restFactor);
  const bottomY = neckTopY - bodyH;

  // Width (X) and depth (Z) of the flexible plastic sack (classic T-shirt colmado funda proportions)
  const baseW = lerp(0.116 + 0.036 * fill, 0.132 + 0.036 * fill, restFactor);
  const baseD = lerp(0.068 + 0.040 * fill, 0.092 + 0.038 * fill, restFactor);

  // Asymmetric internal grocery/content lumps (deterministic from seed + fill)
  const lump1Angle = 0.65 + hashSigned(seed * 13 + 3) * 0.55;
  const lump2Angle = -1.95 + hashSigned(seed * 29 + 7) * 0.65;
  const lump3Angle = 2.45 + hashSigned(seed * 41 + 11) * 0.5;
  const lumpAmp = (0.012 + 0.022 * fill);

  const U_SEGS = 22;
  const V_RINGS = 13; // v=0 bottom center-ring -> v=1 upper rim/collar

  // Helper to apply progressive inertia pendulum bend from grip pivot (y=0) downward
  const applySway = (pt) => {
    if (heldFactor <= 1e-4) return pt;
    const drop = Math.max(0, -pt.y);
    const bendFrac = Math.pow(clamp(drop / 0.42, 0, 1), 1.32);
    const ax = swayX * bendFrac;
    const az = swayZ * bendFrac;
    // Rotate displacement around pivot y=0 cleanly (preserves arc length!)
    const sx = Math.sin(ax), cx = Math.cos(ax);
    const sz = Math.sin(az), cz = Math.cos(az);
    let x = pt.x, y = pt.y, z = pt.z;
    // Pitch around X (forward/back Z sway)
    const y1 = y * cz - z * sz;
    const z1 = y * sz + z * cz;
    // Roll around Z (left/right X sway)
    const x2 = x * cx - y1 * sx;
    const y2 = x * sx + y1 * cx;
    pt.set(x2, y2, z1);
    return pt;
  };

  // 1. Build deformable bag body grid
  const bodyStart = vertices.length;
  for (let iv = 0; iv <= V_RINGS; iv++) {
    const v = iv / V_RINGS; // 0 = bottom, 1 = top mouth rim
    // Vertical profile: rounded gravity belly near bottom, narrowing cleanly toward gathered neck!
    let y = lerp(bottomY, neckTopY, v);

    // Flatten bottom flush against floor/table when resting!
    if (restFactor > 0.01 && v < 0.22) {
      const flatU = smooth(1 - v / 0.22);
      y = lerp(y, bottomY + 0.004 * v, flatU * restFactor * 0.92);
    }

    // Radial envelope across height v:
    // - Bottom cap closes at v=0 (slightly squared pouch bottom, not pointy onion)
    // - Heavy gravity-loaded belly peaks around v = 0.26..0.46
    // - Upper collar retains authentic T-shirt bag shoulder width when held, or collapses softly when resting
    const bottomCap = v === 0 ? 0.02 : Math.pow(smooth(v / 0.14), 0.50);
    const bellyCurve = 0.70 + 0.38 * Math.sin(clamp(v, 0, 1) * Math.PI * 0.84 + 0.22);
    const heldNeckPinch = lerp(1.0, 0.68 + (isOpen ? 0.14 : 0), smooth((v - 0.62) / 0.38));
    const restCollarSlump = lerp(1.06, 0.78 + (isOpen ? 0.16 : 0), smooth((v - 0.48) / 0.52));
    const neckEnvelope = lerp(heldNeckPinch, restCollarSlump, restFactor);

    const rxBase = baseW * bottomCap * bellyCurve * neckEnvelope;
    const rzBase = baseD * bottomCap * bellyCurve * neckEnvelope;

    // Slight organic top slump lean when resting on the floor/table
    const slumpLeanX = restFactor * 0.018 * smooth((v - 0.32) / 0.68);
    const slumpLeanZ = restFactor * 0.014 * smooth((v - 0.36) / 0.64);

    for (let iu = 0; iu < U_SEGS; iu++) {
      const theta = (iu / U_SEGS) * Math.PI * 2; // 0 = +X side gusset, PI/2 = +Z front face, PI = -X side gusset
      const ct = Math.cos(theta), st = Math.sin(theta);

      // Authentic T-shirt plastic bag side gussets (sharp inward pleat at theta ≈ 0 and PI)
      const sideGussetMask = Math.pow(Math.abs(ct), 4) * smooth((v - 0.24) / 0.62);
      const gussetIndent = 1 - sideGussetMask * lerp(0.28, 0.20, restFactor);

      // Crisp diagonal tension creases radiating downward from the two handle roots (classic crinkled HDPE)
      const tensionEnv = smooth((v - 0.14) / 0.78) * (1 - 0.32 * restFactor);
      const tensionCrease = (
        Math.sin(theta * 5 + v * 6.4) * 0.064 +
        Math.sin(theta * 8 - v * 5.2 + seed) * 0.038 +
        Math.cos(theta * 3 + v * 3.6) * 0.028
      ) * tensionEnv;

      // Horizontal compression buckle folds when bag slumps onto floor/table
      const slumpEnv = smooth(v / 0.20) * smooth((1 - v) / 0.14) * restFactor;
      const slumpFold = (
        Math.sin(v * Math.PI * 5.2 + ct * 1.6) * 0.082 +
        Math.cos(v * Math.PI * 8.0 - st * 2.0) * 0.038
      ) * slumpEnv;

      // Asymmetric gravity-loaded content bulges in lower belly (v in 0.10..0.60)
      const contentEnv = Math.sin(clamp((v - 0.06) / 0.60, 0, 1) * Math.PI);
      const d1 = Math.cos(theta - lump1Angle);
      const d2 = Math.cos(theta - lump2Angle);
      const d3 = Math.cos(theta - lump3Angle);
      const contentBulge = contentEnv * lumpAmp * (
        Math.pow(Math.max(0, d1), 3) * 1.0 +
        Math.pow(Math.max(0, d2), 3) * 0.75 +
        Math.pow(Math.max(0, d3), 4) * 0.55
      );

      // Subtle rectangular pouch profile so it reads as a plastic sack, not a round balloon
      const sq = 1 + 0.09 * Math.cos(4 * theta) * (1 - 0.35 * v);
      const radialMod = Math.max(0.45, gussetIndent * sq * (1 + tensionCrease + slumpFold));

      // Top rim U-cutout between the two handles: handles rise at side shoulders (theta ≈ 0, PI), U-dip at front/back (±PI/2)
      const topCutout = smooth((v - 0.66) / 0.34) * Math.pow(Math.abs(st), 1.6) * lerp(0.048, 0.032, restFactor);
      const yLocal = y - topCutout + (restFactor * Math.sin(theta * 3 + 0.6) * 0.009 * smooth((v - 0.55) / 0.45));

      const x = ct * (rxBase * radialMod + contentBulge) + slumpLeanX;
      const z = st * (rzBase * radialMod + contentBulge * 0.85) + slumpLeanZ;

      const pt = new V(x, yLocal, z);
      applySway(pt);
      vertices.push(pt);

      // Per-vertex crease shading baked into vertex color (for crisp folds in both Three.js & Cartoon9)
      const foldTone = clamp(0.5 + (tensionCrease + slumpFold) * 5.8 - sideGussetMask * 0.40 + (contentBulge / Math.max(0.001, lumpAmp)) * 0.14, 0, 1);
      const col = foldTone < 0.44
        ? mixRgb(creaseDark, baseCol, foldTone / 0.44)
        : mixRgb(baseCol, ridgeHi, (foldTone - 0.44) / 0.56 * 0.72);
      vertexColors.push(col);
    }
  }

  // Body triangles
  for (let iv = 0; iv < V_RINGS; iv++) {
    for (let iu = 0; iu < U_SEGS; iu++) {
      const iuNext = (iu + 1) % U_SEGS;
      const a = bodyStart + iv * U_SEGS + iu;
      const b = bodyStart + iv * U_SEGS + iuNext;
      const c = bodyStart + (iv + 1) * U_SEGS + iuNext;
      const d = bodyStart + (iv + 1) * U_SEGS + iu;
      triangles.push([a, b, c], [a, c, d]);
      partIds.push(1, 1);
    }
  }

  // Close bottom cap cleanly
  const botCenterIdx = vertices.length;
  const botCenter = applySway(new V(0, bottomY, 0));
  vertices.push(botCenter);
  vertexColors.push(creaseDark);
  for (let iu = 0; iu < U_SEGS; iu++) {
    const iuNext = (iu + 1) % U_SEGS;
    triangles.push([botCenterIdx, bodyStart + iuNext, bodyStart + iu]);
    partIds.push(1);
  }

  // Dark interior cavity cap inside the bag mouth (so top-down angles never look hollow/inverted)
  const topCenterIdx = vertices.length;
  const mouthCenter = applySway(new V(restFactor * 0.018, neckTopY - 0.048, restFactor * 0.012));
  vertices.push(mouthCenter);
  vertexColors.push(mixRgb(creaseDark, [8, 10, 16], 0.65));
  const topRingStart = bodyStart + V_RINGS * U_SEGS;
  for (let iu = 0; iu < U_SEGS; iu++) {
    const iuNext = (iu + 1) % U_SEGS;
    triangles.push([topCenterIdx, topRingStart + iu, topRingStart + iuNext]);
    partIds.push(2);
  }

  // 2. Two Flexible Articulated Handles (Asas plásticas en dedos / caídas en reposo)
  const topRingRx = baseW * lerp(0.68 + (isOpen ? 0.14 : 0), 0.78 + (isOpen ? 0.16 : 0), restFactor) * 0.80;
  const topRingRz = baseD * lerp(0.68 + (isOpen ? 0.14 : 0), 0.78 + (isOpen ? 0.16 : 0), restFactor) * 0.66;

  for (const hSide of [-1, 1]) {
    // Deeply rooted into the upper shoulder collar so handles NEVER detach in held or resting mode!
    const rootX = hSide * topRingRx * 0.88 + restFactor * 0.018;
    const rootZFront = topRingRz * 0.54 + restFactor * 0.014;
    const rootZBack = -topRingRz * 0.54 + restFactor * 0.014;
    const rootY = neckTopY - 0.024;

    const pts = [];
    const N_H = 14;
    for (let k = 0; k <= N_H; k++) {
      const u = k / N_H;
      const arch = Math.sin(u * Math.PI);
      const zLinear = lerp(rootZFront, rootZBack, u);

      // Held handle: rises tautly from the shoulder ears and gathers across the finger crook (y ≈ +0.020 m)
      const heldX = lerp(rootX, hSide * 0.020, Math.pow(arch, 0.78));
      const heldY = lerp(rootY, 0.022, Math.pow(arch, 0.70));
      const heldZ = lerp(zLinear, (u - 0.5) * 0.044, Math.pow(arch, 0.85));

      // Resting handle: loops slightly above the collar then drapes cleanly outward & downward against the bag side!
      const drapeArch = Math.sin(u * Math.PI);
      const restX = rootX + hSide * (0.044 * drapeArch + 0.016 * drapeArch * drapeArch);
      const restY = rootY + 0.036 * Math.pow(drapeArch, 0.65) - 0.056 * Math.pow(drapeArch, 1.5) * (hSide > 0 ? 1.05 : 0.82);
      const restZ = zLinear * (1 + 0.14 * drapeArch) + (hSide > 0 ? 0.018 : -0.014) * drapeArch;

      const pt = new V(
        lerp(heldX, restX, restFactor),
        lerp(heldY, restY, restFactor),
        lerp(heldZ, restZ, restFactor)
      );
      applySway(pt);
      pts.push(pt);
    }

    const rxFn = (u) => {
      const arch = Math.sin(u * Math.PI);
      return lerp(0.021, 0.011, arch);
    };
    const rzFn = (u) => {
      const arch = Math.sin(u * Math.PI);
      return lerp(0.009, 0.0075, arch);
    };
    addTube(vertices, triangles, partIds, vertexColors, pts, rxFn, rzFn, 7, 3, baseCol, creaseDark);
  }

  // Compute bounds and normals
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const v of vertices) {
    if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y;
    if (v.z < minZ) minZ = v.z; if (v.z > maxZ) maxZ = v.z;
  }
  const normals = computeMeshNormals(vertices, triangles);

  return {
    type: opts.type || 'shoppingBag',
    vertices,
    normals,
    triangles,
    partIds: new Uint8Array(partIds),
    vertexColors,
    bounds: { minX, maxX, minY, maxY, minZ, maxZ },
    gripOriginY: 0,
    restOffsetY: -minY,
    material: {
      roughness: 0.42,
      metalness: 0.07,
      specular: 0.34,
      transparent: false
    }
  };
}

// Helper: build a revolved 3D lathe mesh from profile stations: [{ y, r, partId, color }]
function buildRevolvedMesh(stations, radialSegs = 16, capBottom = true, capTop = true) {
  const vertices = [];
  const triangles = [];
  const partIds = [];
  const vertexColors = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    for (let j = 0; j < radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      vertices.push(new V(Math.cos(a) * st.r, st.y, Math.sin(a) * st.r));
      vertexColors.push(st.color);
    }
  }
  for (let i = 0; i < stations.length - 1; i++) {
    const pid = stations[i].partId ?? 1;
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      const a = i * radialSegs + j;
      const b = i * radialSegs + jNext;
      const c = (i + 1) * radialSegs + jNext;
      const d = (i + 1) * radialSegs + j;
      triangles.push([a, c, b], [a, d, c]);
      partIds.push(pid, pid);
    }
  }
  if (capBottom && stations.length > 0) {
    const st0 = stations[0];
    const cIdx = vertices.length;
    vertices.push(new V(0, st0.y, 0));
    vertexColors.push(st0.color);
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      triangles.push([cIdx, j, jNext]);
      partIds.push(st0.partId ?? 1);
    }
  }
  if (capTop && stations.length > 0) {
    const stLast = stations[stations.length - 1];
    const base = (stations.length - 1) * radialSegs;
    const cIdx = vertices.length;
    vertices.push(new V(0, stLast.y, 0));
    vertexColors.push(stLast.color);
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      triangles.push([cIdx, base + jNext, base + j]);
      partIds.push(stLast.partId ?? 1);
    }
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const v of vertices) {
    if (v.x < minX) minX = v.x; if (v.x > maxX) maxX = v.x;
    if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y;
    if (v.z < minZ) minZ = v.z; if (v.z > maxZ) maxZ = v.z;
  }
  const normals = computeMeshNormals(vertices, triangles);
  return {
    vertices,
    normals,
    triangles,
    partIds: new Uint8Array(partIds),
    vertexColors,
    bounds: { minX, maxX, minY, maxY, minZ, maxZ }
  };
}

/**
 * Shared 3D Functional Bottle Mesh (`bottle` and `waterBottle`).
 * Centered at grip origin (y = 0 = mid-body grip center, matching civilianGrips cylinder radius=9px, halfHeight=17px!).
 * In stage/world space, translated by +restOffsetY so bottom sits flush at obj.y!
 */
export function buildBottleMeshData(type = 'bottle', opts = {}) {
  const isWater = type === 'waterBottle';
  const isOpen = opts.state === 'open';
  const R = (opts.radiusPx ?? 9.0) * M_PER_RIG_PX; // ~0.049 m
  const H = (opts.halfHeightPx ?? 17.0) * M_PER_RIG_PX; // ~0.0926 m (body half-height)

  const bodyCol = parseHexRgb(opts.color || (isWater ? '#3db8e0' : '#2e8b57'), isWater ? [61, 184, 224] : [46, 139, 87]);
  const bodyDark = mixRgb(bodyCol, [18, 24, 34], 0.30);
  const bodyLight = mixRgb(bodyCol, [235, 248, 255], 0.36);
  const labelCol = isWater ? [242, 248, 255] : [244, 236, 206];
  const labelStripe = isWater ? mixRgb(bodyCol, [24, 72, 128], 0.45) : [196, 62, 48];
  const capCol = isWater ? [34, 78, 132] : [212, 174, 68];

  let stations;
  if (isWater) {
    // Sport / reusable water bottle with ergonomic waist groove, shoulder taper & screw cap
    stations = [
      { y: -H,          r: R * 0.88, partId: 1, color: bodyDark },
      { y: -H * 0.86,   r: R * 0.99, partId: 1, color: bodyCol },
      { y: -H * 0.38,   r: R * 1.00, partId: 2, color: labelCol },
      { y: -H * 0.14,   r: R * 0.92, partId: 2, color: labelStripe }, // ergonomic grip waist
      { y:  H * 0.14,   r: R * 0.92, partId: 2, color: labelCol },
      { y:  H * 0.38,   r: R * 1.00, partId: 1, color: bodyCol },
      { y:  H * 0.72,   r: R * 0.98, partId: 1, color: bodyLight },
      { y:  H * 0.98,   r: R * 0.74, partId: 1, color: bodyLight },
      { y:  H * 1.15,   r: R * 0.46, partId: 1, color: bodyLight },
      { y:  H * 1.24,   r: R * 0.48, partId: 3, color: isOpen ? bodyLight : capCol }
    ];
    if (!isOpen) {
      stations.push(
        { y: H * 1.26, r: R * 0.56, partId: 3, color: capCol },
        { y: H * 1.54, r: R * 0.54, partId: 3, color: capCol },
        { y: H * 1.62, r: R * 0.40, partId: 3, color: mixRgb(capCol, [240, 246, 255], 0.25) }
      );
    } else {
      stations.push({ y: H * 1.38, r: R * 0.42, partId: 1, color: bodyDark });
    }
  } else {
    // Classic Dominican colmado beverage/glass bottle: punt base, straight body, label, smooth shoulder, long neck, crown cap
    stations = [
      { y: -H,          r: R * 0.88, partId: 1, color: bodyDark },
      { y: -H * 0.88,   r: R * 1.00, partId: 1, color: bodyCol },
      { y: -H * 0.34,   r: R * 1.00, partId: 1, color: bodyCol },
      { y: -H * 0.30,   r: R * 1.01, partId: 2, color: labelCol },
      { y: -H * 0.04,   r: R * 1.01, partId: 2, color: labelStripe },
      { y:  H * 0.28,   r: R * 1.01, partId: 2, color: labelCol },
      { y:  H * 0.32,   r: R * 0.99, partId: 1, color: bodyCol },
      { y:  H * 0.68,   r: R * 0.96, partId: 1, color: bodyCol },
      { y:  H * 0.96,   r: R * 0.72, partId: 1, color: bodyLight },
      { y:  H * 1.22,   r: R * 0.44, partId: 1, color: bodyCol },
      { y:  H * 1.56,   r: R * 0.39, partId: 1, color: bodyCol },
      { y:  H * 1.66,   r: R * 0.44, partId: 1, color: bodyLight }
    ];
    if (!isOpen) {
      stations.push(
        { y: H * 1.68, r: R * 0.47, partId: 3, color: capCol },
        { y: H * 1.82, r: R * 0.45, partId: 3, color: capCol }
      );
    } else {
      stations.push({ y: H * 1.72, r: R * 0.36, partId: 1, color: bodyDark });
    }
  }

  const mesh = buildRevolvedMesh(stations, 16, true, true);
  return {
    type,
    ...mesh,
    gripOriginY: 0,
    restOffsetY: -mesh.bounds.minY,
    material: {
      roughness: isWater ? 0.28 : 0.18,
      metalness: 0.06,
      specular: 0.42,
      transparent: false
    }
  };
}

/**
 * Shared 3D Functional Drinking Glass Mesh (`glass`).
 * Tapered glass tumbler with solid base, subtle wall thickness, inner beverage meniscus, and rounded lip.
 * Centered at grip origin (y = 0 = mid-glass).
 */
export function buildGlassMeshData(opts = {}) {
  const R = (opts.radiusPx ?? 10.6) * M_PER_RIG_PX; // ~0.0578 m
  const H = (opts.halfHeightPx ?? 17.5) * M_PER_RIG_PX; // ~0.0954 m
  const isConsumed = opts.state === 'consumed';

  const rawCol = parseHexRgb(opts.color || '#b8e6ff', [184, 230, 255]);
  // If user specified a warm/vivid color (like juice '#e89b38'), tint the liquid with it; keep glass clear-cool!
  const isDefaultGlassTint = Math.abs(rawCol[0] - 184) + Math.abs(rawCol[1] - 230) + Math.abs(rawCol[2] - 255) < 40;
  const glassWall = [194, 232, 244];
  const glassRim = [232, 248, 255];
  const glassBase = [156, 204, 220];
  const liquidCol = isDefaultGlassTint ? [238, 158, 54] : rawCol;
  const liquidTop = mixRgb(liquidCol, [255, 236, 178], 0.38);

  const stations = [
    { y: -H,          r: R * 0.78, partId: 1, color: glassBase },
    { y: -H * 0.84,   r: R * 0.83, partId: 1, color: glassBase },
    { y: -H * 0.80,   r: R * 0.84, partId: isConsumed ? 1 : 2, color: isConsumed ? glassWall : liquidCol },
    { y:  H * 0.34,   r: R * 0.96, partId: isConsumed ? 1 : 2, color: isConsumed ? glassWall : liquidCol },
    { y:  H * 0.42,   r: R * 0.97, partId: isConsumed ? 1 : 3, color: isConsumed ? glassWall : liquidTop },
    { y:  H * 0.46,   r: R * 0.98, partId: 1, color: glassWall },
    { y:  H * 0.94,   r: R * 1.03, partId: 1, color: glassWall },
    { y:  H * 1.00,   r: R * 1.03, partId: 4, color: glassRim },
    // Inner lip tuck for clean 3D top-down rim look!
    { y:  H * 0.96,   r: R * 0.91, partId: 4, color: glassBase },
    { y:  H * 0.42,   r: R * 0.86, partId: isConsumed ? 1 : 3, color: isConsumed ? glassBase : liquidTop }
  ];

  const mesh = buildRevolvedMesh(stations, 16, true, true);
  return {
    type: 'glass',
    ...mesh,
    gripOriginY: 0,
    restOffsetY: -mesh.bounds.minY,
    material: {
      roughness: 0.14,
      metalness: 0.08,
      specular: 0.50,
      transparent: false
    }
  };
}

// Thin closed slab, front face printed with understated bars / paper details.
// All coordinates match the collision box; print overlays sit just off surface.
// Local +Y is print-facing, +Z is the bottom of the sheet in an upright hold.
export function buildSheetMeshData(type,opts={}){
 const spec=getFunctionalPropSpec(type),d=SHEET_DIMENSIONS[type];if(!d)return null;
 const W=d.halfW*M_PER_RIG_PX,H=d.halfH*M_PER_RIG_PX,T=d.halfD*M_PER_RIG_PX;
 const base=parseHexRgb(opts.color||spec.defaultColor,[254,251,241]),edge=mixRgb(base,[128,123,109],.22);
 const vertices=[],triangles=[],partIds=[],vertexColors=[],normals=[];
 const quad=(a,b,c,e,color,normal,id=1)=>{
  const i=vertices.length;
  for(const p of [a,b,c,e]){vertices.push(new V(...p));vertexColors.push(color);normals.push(new V(...normal));}
  triangles.push([i,i+1,i+2],[i,i+2,i+3]);partIds.push(id,id);
 };
 quad([-W,T,-H],[-W,T,H],[W,T,H],[W,T,-H],base,[0,1,0]);
 quad([-W,-T,-H],[W,-T,-H],[W,-T,H],[-W,-T,H],mixRgb(base,[210,205,190],.08),[0,-1,0]);
 quad([-W,-T,-H],[-W,-T,H],[-W,T,H],[-W,T,-H],edge,[-1,0,0]);
 quad([W,-T,-H],[W,T,-H],[W,T,H],[W,-T,H],edge,[1,0,0]);
 quad([-W,-T,-H],[-W,T,-H],[W,T,-H],[W,-T,-H],edge,[0,0,-1]);
 quad([-W,-T,H],[W,-T,H],[W,T,H],[-W,T,H],edge,[0,0,1]);
 const mark=(x0,x1,z0,z1,col)=>quad([x0,T+.0001,z0],[x0,T+.0001,z1],[x1,T+.0001,z1],[x1,T+.0001,z0],col,[0,1,0],1);
 const ink=[104,113,119],fine=mixRgb(base,ink,.48);
 if(type==='letter'){
  for(let j=0;j<7;j++){const u=j/7,v=(j+1)/7,z=-H+.025;const x0=-W*.92+W*.92*u,x1=-W*.92+W*.92*v;mark(x0,x1,z+H*1.2*u,z+H*1.2*u+.003,fine);mark(-x1,-x0,z+H*1.2*u,z+H*1.2*u+.003,fine);}
 }else if(type==='photo'){mark(-W*.82,W*.82,-H*.82,H*.52,[120,160,173]);mark(-W*.65,W*.65,-H*.40,H*.5,[160,176,146]);}
 else{
  mark(-W*.76,W*.35,-H*.76,-H*.69,ink);
  const n=type==='receipt'?7:5;
  for(let i=0;i<n;i++){const z=-H*.48+i*H*1.02/n;mark(-W*.76,W*(i%3===2?.25:.70),z,z+Math.min(.003,H*.045),fine);}
  if(type==='document')mark(W*.12,W*.74,H*.67,H*.71,[65,102,153]);
 }
 if(type!=='photo'&&type!=='letter'){
    const reverse=mixRgb(base,ink,.26),y=-T-.0001;
    for(let i=0;i<4;i++){const x0=-W*.66,x1=W*(i%2?.45:.68),z0=-H*.58+i*H*.26,z1=z0+Math.min(.0028,H*.04);
      quad([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],reverse,[0,-1,0],1);
    }
 }
 return {type,vertices,triangles,partIds:new Uint8Array(partIds),vertexColors,normals,bounds:{minX:-W,maxX:W,minY:-T-.0001,maxY:T+.0001,minZ:-H,maxZ:H},restOffsetY:T,gripOriginY:0,material:{roughness:.92,metalness:0,specular:.015,transparent:false}};
}
/**
 * Unified dispatcher: build the shared 3D triangle mesh data for any functional prop.
 */
export function buildFunctionalPropMeshData(type, opts = {}) {
  const spec = getFunctionalPropSpec(type);
  if (!spec) return null;
  if (spec.kind === 'plasticBag') return buildPlasticBagMeshData({ ...opts, type });
  if (spec.kind === 'bottle' || spec.kind === 'waterBottle') return buildBottleMeshData(type, opts);
  if (spec.kind === 'glass') return buildGlassMeshData(opts);
  if (spec.kind === 'sheet') return buildSheetMeshData(type,opts);
  return null;
}

/**
 * Convert shared functional prop mesh data into a Three.js Group aligned for stage placement
 * (so resting bottom sits flush at local y = 0).
 */
export function buildFunctionalPropThreeMesh(obj, runtimeOpts = {}) {
  const data = buildFunctionalPropMeshData(obj.type, {
    color: obj.color,
    state: obj.state,
    fill: runtimeOpts.fill ?? obj.fill,
    mode: runtimeOpts.mode ?? 'resting',
    restFactor: runtimeOpts.restFactor ?? 1,
    swayX: runtimeOpts.swayX ?? 0,
    swayZ: runtimeOpts.swayZ ?? 0,
    seed: runtimeOpts.seed ?? hashKey(obj.id || obj.type)
  });
  if (!data) return null;

  const group = new THREE.Group();
  const mesh = new THREE.Mesh(
    createBufferGeometryFromData(data, data.restOffsetY),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: data.material.roughness,
      metalness: data.material.metalness,
      side: isFlexibleBagProp(obj.type) ? THREE.DoubleSide : THREE.FrontSide
    })
  );
  mesh.name = 'functionalProp_' + obj.type;
  group.add(mesh);
  group.userData.functionalPropMesh = mesh;
  group.userData.functionalPropType = obj.type;
  group.userData.functionalPropRestOffsetY = data.restOffsetY;
  return group;
}

/**
 * Update an existing Three.js functional prop mesh in-place (e.g. during flexible bag drop/settle!)
 */
export function updateFunctionalPropThreeMesh(group, obj, runtimeOpts = {}) {
  const mesh = group?.userData?.functionalPropMesh;
  if (!mesh) return false;
  const data = buildFunctionalPropMeshData(obj.type, {
    color: obj.color,
    state: obj.state,
    fill: runtimeOpts.fill ?? obj.fill,
    mode: runtimeOpts.mode ?? 'resting',
    restFactor: runtimeOpts.restFactor ?? 1,
    swayX: runtimeOpts.swayX ?? 0,
    swayZ: runtimeOpts.swayZ ?? 0,
    seed: runtimeOpts.seed ?? hashKey(obj.id || obj.type)
  });
  if (!data) return false;
  const shiftY = runtimeOpts.alignBottom === false ? 0 : data.restOffsetY;
  const oldGeo = mesh.geometry;
  mesh.geometry = createBufferGeometryFromData(data, shiftY);
  oldGeo?.dispose();
  group.userData.functionalPropRestOffsetY = data.restOffsetY;
  return true;
}

function hashKey(str) {
  let h = 17;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i);
  return h;
}

function createBufferGeometryFromData(data, shiftY = 0) {
  const { vertices, normals, triangles, vertexColors } = data;
  const pos = new Float32Array(vertices.length * 3);
  const norm = new Float32Array(vertices.length * 3);
  const col = new Float32Array(vertices.length * 3);
  for (let i = 0; i < vertices.length; i++) {
    pos[i * 3] = vertices[i].x;
    pos[i * 3 + 1] = vertices[i].y + shiftY;
    pos[i * 3 + 2] = vertices[i].z;
    norm[i * 3] = normals[i].x;
    norm[i * 3 + 1] = normals[i].y;
    norm[i * 3 + 2] = normals[i].z;
    const rgb = vertexColors[i];
    // Convert sRGB 0..255 to linear for Three.js vertexColors
    col[i * 3] = Math.pow(rgb[0] / 255, 2.2);
    col[i * 3 + 1] = Math.pow(rgb[1] / 255, 2.2);
    col[i * 3 + 2] = Math.pow(rgb[2] / 255, 2.2);
  }
  const indices = new Uint32Array(triangles.length * 3);
  for (let i = 0; i < triangles.length; i++) {
    indices[i * 3] = triangles[i][0];
    indices[i * 3 + 1] = triangles[i][1];
    indices[i * 3 + 2] = triangles[i][2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}
