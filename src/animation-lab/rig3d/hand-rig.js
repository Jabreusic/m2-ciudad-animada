import {wristProjection,neutralPalm} from './anatomy.js';
import {palmPads} from './hand-volume.js';
import {drawDepthHand} from './hand-depth.js';
// M2 Animation Laboratory — Phase 2: Invisible 3D Articulated Hand & Finger Rig -> 2D Cartoon Renderer
//
// Anatomical 3D right-handed hand frame (X, Y, Z) at the wrist:
//   +Y = distal (wrist -> middle knuckle)
//   +Z = palmar (out of the palm; -Z = dorsal / back of hand)
//   +X = Y x Z
// Anatomical handedness (invariant under ANY 3D rotation / camera orbit — NEVER flips thumb!):
//   - Right hand (hand === 'right', side === -1): radial (thumb) side is +X, ulnar (pinky) is -X.
//   - Left  hand (hand === 'left',  side === +1): radial (thumb) side is -X, ulnar (pinky) is +X.
//
// Hierarchy (21 anatomical 3D joints per hand):
//   wrist -> palm frame (bounded pronation, flexion, deviation)
//     -> thumb:  CMC (opposition + swing) -> MCP (flex) -> IP (flex) -> TIP
//     -> index:  MCP (flex + spread) -> PIP (flex) -> DIP (flex) -> TIP
//     -> middle: MCP (flex + spread) -> PIP (flex) -> DIP (flex) -> TIP
//     -> ring:   MCP (flex + spread) -> PIP (flex) -> DIP (flex) -> TIP
//     -> pinky:  MCP (flex + spread) -> PIP (flex) -> DIP (flex) -> TIP
//
// Reuses Three.js Vector3/Quaternion + anchor()/clearance() from contact.js & spatial.js conventions.
// Produces unified organic 2D cartoon palm & finger contours (zero joint rings, zero wrist ring)
// with true per-segment 3D depth sorting and behindProp/inFrontOfProp object masking.

import { Vector3 as V, Quaternion, Euler, Matrix4 } from '../../../vendor/three.module.js';
import { computeSkeleton } from '../../character-v3.js';
import { anchor } from '../contact.js';

const INK = '#201d31';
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
  return 'rgb(' + [0, 1, 2].map((i) => Math.round(ca[i] * (1 - f) + cb[i] * f)).join(',') + ')';
}

export const FINGER_NAMES = ['thumb', 'index', 'middle', 'ring', 'pinky'];

// Anatomical joint angle limits (radians)
export const WRIST_LIMITS = {
  pronation: [-1.55, 1.55],
  flexion: [-1.15, 1.25],
  deviation: [-0.40, 0.55]
};

export const FINGER_LIMITS = {
  thumb:  { opp: [0.0, 1.28], swing: [-0.40, 1.15], mcp: [-0.15, 1.15], ip: [-0.20, 1.35] },
  index:  { mcp: [-0.25, 1.55], spread: [-0.35, 0.42], pip: [0.0, 1.85], dip: [0.0, 1.35] },
  middle: { mcp: [-0.25, 1.55], spread: [-0.24, 0.24], pip: [0.0, 1.85], dip: [0.0, 1.35] },
  ring:   { mcp: [-0.25, 1.55], spread: [-0.30, 0.28], pip: [0.0, 1.85], dip: [0.0, 1.35] },
  pinky:  { mcp: [-0.25, 1.55], spread: [-0.45, 0.32], pip: [0.0, 1.85], dip: [0.0, 1.35] }
};

// 14 Semantic Hand Poses (all blendable continuously via blendHandPoses!)
// Each finger: [mcpFlex, pipFlex, dipFlex, spread] (spread > 0 = radial/outward)
// Thumb:       [opp, swing, mcpFlex, ipFlex]
export const HAND_POSES = {
  neutral: {
    wrist: { pronation: 0, flexion: 0.06, deviation: 0.04 },
    thumb:  [0.34, 0.18, 0.16, 0.14],
    index:  [0.24, 0.30, 0.18, 0.08],
    middle: [0.30, 0.36, 0.22, 0.01],
    ring:   [0.36, 0.42, 0.26, -0.05],
    pinky:  [0.42, 0.46, 0.30, -0.10]
  },
  open: {
    wrist: { pronation: 0, flexion: -0.08, deviation: 0.0 },
    thumb:  [0.14, -0.18, 0.04, 0.04],
    index:  [0.02, 0.04, 0.02, 0.24],
    middle: [0.01, 0.03, 0.02, 0.03],
    ring:   [0.03, 0.05, 0.03, -0.14],
    pinky:  [0.05, 0.06, 0.04, -0.28]
  },
  point: {
    wrist: { pronation: 0, flexion: 0.02, deviation: 0.0 },
    thumb:  [0.72, 0.52, 0.46, 0.42],
    index:  [0.02, 0.04, 0.02, 0.05],
    middle: [1.38, 1.56, 0.92, -0.02],
    ring:   [1.42, 1.62, 0.98, -0.06],
    pinky:  [1.46, 1.64, 1.00, -0.10]
  },
  fist: {
    wrist: { pronation: 0, flexion: 0.04, deviation: 0.0 },
    thumb:  [0.86, 0.72, 0.56, 0.64],
    index:  [1.46, 1.68, 1.06, 0.02],
    middle: [1.50, 1.72, 1.08, 0.0],
    ring:   [1.50, 1.72, 1.08, -0.03],
    pinky:  [1.50, 1.70, 1.08, -0.06]
  },
  pinch: {
    wrist: { pronation: 0, flexion: 0.08, deviation: 0.06 },
    thumb:  [0.98, 0.46, 0.34, 0.44],
    index:  [0.76, 0.88, 0.62, 0.14],
    middle: [0.36, 0.42, 0.24, -0.04],
    ring:   [0.44, 0.52, 0.32, -0.08],
    pinky:  [0.52, 0.58, 0.36, -0.12]
  },
  cylinder: {
    wrist: { pronation: 0, flexion: 0.05, deviation: 0.05 },
    thumb:  [0.88, 0.34, 0.38, 0.36],
    index:  [0.74, 0.88, 0.56, 0.06],
    middle: [0.78, 0.92, 0.58, 0.0],
    ring:   [0.80, 0.94, 0.60, -0.04],
    pinky:  [0.82, 0.96, 0.62, -0.08]
  },
  wave: {
    wrist: { pronation: 0, flexion: -0.14, deviation: 0.08 },
    thumb:  [0.20, -0.08, 0.06, 0.06],
    index:  [0.06, 0.10, 0.06, 0.18],
    middle: [0.05, 0.08, 0.05, 0.02],
    ring:   [0.08, 0.12, 0.08, -0.10],
    pinky:  [0.12, 0.16, 0.10, -0.22]
  },
  thumbsUp: {
    wrist: { pronation: 0, flexion: 0.0, deviation: 0.12 },
    thumb:  [0.12, -0.32, 0.02, 0.02],
    index:  [1.46, 1.66, 1.04, 0.0],
    middle: [1.50, 1.70, 1.06, 0.0],
    ring:   [1.50, 1.70, 1.06, -0.03],
    pinky:  [1.48, 1.68, 1.04, -0.06]
  },
  type: {
    wrist: { pronation: 0, flexion: -0.18, deviation: 0.0 },
    thumb:  [0.44, 0.12, 0.14, 0.22],
    index:  [0.52, 0.72, 0.42, 0.12],
    middle: [0.46, 0.66, 0.38, 0.02],
    ring:   [0.56, 0.76, 0.46, -0.06],
    pinky:  [0.64, 0.82, 0.52, -0.14]
  },
  phone: {
    wrist: { pronation: 0, flexion: 0.08, deviation: 0.04 },
    thumb:  [0.72, 0.24, 0.24, 0.28],
    index:  [0.58, 0.62, 0.44, 0.08],
    middle: [0.64, 0.72, 0.50, 0.0],
    ring:   [0.68, 0.76, 0.54, -0.04],
    pinky:  [0.74, 0.84, 0.58, -0.08]
  },
  glass: {
    wrist: { pronation: 0, flexion: 0.04, deviation: 0.06 },
    thumb:  [0.86, 0.30, 0.34, 0.32],
    index:  [0.66, 0.82, 0.50, 0.08],
    middle: [0.70, 0.86, 0.52, 0.01],
    ring:   [0.74, 0.88, 0.54, -0.04],
    pinky:  [0.78, 0.90, 0.56, -0.09]
  },
  knob: {
    wrist: { pronation: 0, flexion: 0.08, deviation: 0.0 },
    thumb:  [0.92, 0.36, 0.38, 0.44],
    index:  [0.62, 0.84, 0.64, 0.20],
    middle: [0.66, 0.88, 0.68, 0.03],
    ring:   [0.68, 0.90, 0.70, -0.12],
    pinky:  [0.72, 0.92, 0.72, -0.22]
  },
  guitar: {
    wrist: { pronation: 0, flexion: 0.22, deviation: 0.06 },
    thumb:  [0.62, 0.26, 0.22, 0.24],
    index:  [0.66, 0.96, 0.74, 0.16],
    middle: [0.58, 0.88, 0.68, 0.02],
    ring:   [0.72, 1.02, 0.78, -0.08],
    pinky:  [0.68, 0.98, 0.74, -0.16]
  },
  handlebar: {
    wrist: { pronation: 0, flexion: -0.06, deviation: 0.04 },
    thumb:  [0.92, 0.52, 0.48, 0.52],
    index:  [1.08, 1.24, 0.82, 0.04],
    middle: [1.12, 1.28, 0.84, 0.0],
    ring:   [1.14, 1.30, 0.86, -0.03],
    pinky:  [1.16, 1.30, 0.86, -0.06]
  },
  bagHandle: {
    wrist: { pronation: 0, flexion: 0.04, deviation: 0.04 },
    thumb:  [0.64, 0.34, 0.28, 0.32],
    index:  [0.66, 1.26, 0.92, 0.04],
    middle: [0.70, 1.30, 0.94, 0.0],
    ring:   [0.72, 1.32, 0.96, -0.03],
    pinky:  [0.76, 1.34, 0.96, -0.06]
  }
};

// Map legacy gesture strings to semantic hand poses seamlessly
const LEGACY_POSE_MAP = {
  relaxed: 'neutral',
  talk: 'wave',
  interrupt: 'open',
  grip: 'cylinder',
  peace: 'point'
};

export function resolveHandPoseName(name) {
  if (!name) return 'neutral';
  if (HAND_POSES[name]) return name;
  return LEGACY_POSE_MAP[name] || 'neutral';
}

/**
 * Smoothly blend two semantic hand poses (by name or pose object) with factor u in [0, 1].
 */
export function blendHandPoses(poseA, poseB, u = 0) {
  const a = typeof poseA === 'string' ? HAND_POSES[resolveHandPoseName(poseA)] : poseA;
  const b = typeof poseB === 'string' ? HAND_POSES[resolveHandPoseName(poseB)] : poseB;
  const w = smoothstep(u);
  const out = {
    wrist: {
      pronation: lerp(a.wrist?.pronation || 0, b.wrist?.pronation || 0, w),
      flexion: lerp(a.wrist?.flexion || 0, b.wrist?.flexion || 0, w),
      deviation: lerp(a.wrist?.deviation || 0, b.wrist?.deviation || 0, w)
    }
  };
  for (const fn of FINGER_NAMES) {
    out[fn] = [0, 1, 2, 3].map((k) => lerp(a[fn][k], b[fn][k], w));
  }
  return out;
}

/**
 * Parameterize anatomical hand dimensions (in rig px) for any character spec.
 * Preserves cartoon readability while respecting character build, forearm width, gender, and age.
 */
export function createHandRig3D(spec, index = 0, hand = 'right') {
  const skel = computeSkeleton(spec, index);
  const scale = clamp((skel.forearmW || 24) / 23, 0.88, 1.28) * (skel.isKid ? 0.90 : 1.0);
  const chubby = clamp(1 + ((skel.anatomy?.weight || 1) - 1) * 0.26, 0.90, 1.22);
  const slimF = skel.isFemale ? 0.92 : 1.0;

  // Warm M2 cartoon-readable anatomical palm & 3-phalanx finger proportions (in rig px)
  const palmLen = 20.5 * scale;
  const palmWidth = 23.5 * scale * chubby;
  const palmThick = 7.4 * scale * chubby;
  const fingerR = 3.25 * scale * chubby * slimF;

  // radialSign: +1 for anatomical RIGHT hand (+X is thumb), -1 for anatomical LEFT hand (-X is thumb)
  const radialSign = hand === 'right' ? 1 : -1;

  const fingers = {
    thumb: {
      // Anchored inside the meaty thenar heel so thumb NEVER looks detached from the palm!
      base: [radialSign * palmWidth * 0.34, palmLen * 0.28, palmThick * 0.24],
      lengths: [6.0 * scale, 5.6 * scale, 4.6 * scale], // metacarpal/base, proximal, distal (shorter & meatier!)
      radii: [fingerR * 1.28, fingerR * 1.16, fingerR * 1.04, fingerR * 0.92]
    },
    index: {
      base: [radialSign * palmWidth * 0.35, palmLen * 0.92, 0],
      lengths: [7.4 * scale, 5.4 * scale, 4.4 * scale],
      radii: [fingerR * 1.05, fingerR * 0.98, fingerR * 0.90, fingerR * 0.80]
    },
    middle: {
      base: [radialSign * palmWidth * 0.11, palmLen * 0.98, 0],
      lengths: [8.2 * scale, 6.0 * scale, 4.8 * scale],
      radii: [fingerR * 1.08, fingerR * 1.00, fingerR * 0.92, fingerR * 0.82]
    },
    ring: {
      base: [radialSign * -palmWidth * 0.14, palmLen * 0.92, 0],
      lengths: [7.4 * scale, 5.4 * scale, 4.4 * scale],
      radii: [fingerR * 1.02, fingerR * 0.95, fingerR * 0.88, fingerR * 0.78]
    },
    pinky: {
      base: [radialSign * -palmWidth * 0.37, palmLen * 0.82, 0],
      lengths: [6.0 * scale, 4.4 * scale, 3.8 * scale],
      radii: [fingerR * 0.94, fingerR * 0.88, fingerR * 0.82, fingerR * 0.74]
    }
  };

  return {
    spec,
    index,
    skel,
    hand, // 'right' | 'left'
    side: hand === 'right' ? -1 : 1,
    radialSign,
    scale,
    palmLen,
    palmWidth,
    palmThick,
    fingerR,
    fingers
  };
}

/**
 * Clamp a finger's 4 joint parameters to anatomical limits.
 */
function clampFingerAngles(name, raw) {
  const lim = FINGER_LIMITS[name];
  if (name === 'thumb') {
    return [
      clamp(raw[0], lim.opp[0], lim.opp[1]),
      clamp(raw[1], lim.swing[0], lim.swing[1]),
      clamp(raw[2], lim.mcp[0], lim.mcp[1]),
      clamp(raw[3], lim.ip[0], lim.ip[1])
    ];
  }
  return [
    clamp(raw[0], lim.mcp[0], lim.mcp[1]),
    clamp(raw[1], lim.pip[0], lim.pip[1]),
    clamp(raw[2], lim.dip[0], lim.dip[1]),
    clamp(raw[3], lim.spread[0], lim.spread[1])
  ];
}

/**
 * Forward Kinematics for one finger in hand-local anatomical XYZ space.
 * Strictly preserves exact bone lengths (zero stretching!).
 */
function evalFingerFKLocal(handRig, name, angles) {
  const def = handRig.fingers[name];
  const rSign = handRig.radialSign;
  const [L0, L1, L2] = def.lengths;
  const p0 = new V(...def.base);

  if (name === 'thumb') {
    const [opp, swing, mcpF, ipF] = angles;
    // CMC base orientation: starts angled outward radially (~38°) and slightly palmar;
    // opp rotates thumb across palm toward fingers (+Z & -rSign*X), swing adjusts abduction/flexion!
    const qCmc = new Quaternion().setFromEuler(new Euler(
      0.24 + opp * 0.85,
      -rSign * (0.28 + opp * 0.68),
      -rSign * (0.68 - swing * 0.78),
      'YXZ'
    ));
    const d0 = new V(0, 1, 0).applyQuaternion(qCmc);
    const p1 = p0.clone().addScaledVector(d0, L0);

    // MCP bends thumb tip inward toward palm/fingers
    const qMcp = qCmc.clone().multiply(new Quaternion().setFromEuler(new Euler(mcpF, 0, rSign * mcpF * 0.22, 'XYZ')));
    const d1 = new V(0, 1, 0).applyQuaternion(qMcp);
    const p2 = p1.clone().addScaledVector(d1, L1);

    const qIp = qMcp.clone().multiply(new Quaternion().setFromEuler(new Euler(ipF, 0, rSign * ipF * 0.14, 'XYZ')));
    const d2 = new V(0, 1, 0).applyQuaternion(qIp);
    const p3 = p2.clone().addScaledVector(d2, L2);

    return { joints: [p0, p1, p2, p3], lengths: [L0, L1, L2], radii: def.radii, angles };
  }

  // Index / Middle / Ring / Pinky: 3 phalanges (MCP -> PIP -> DIP -> TIP)
  // Positive flexion bends finger forward into +Z (palmar direction): rotation around +X axis!
  // Positive spread abducts finger toward radialSide (rSign * X): rotation around -rSign * Z axis!
  const [mcpF, pipF, dipF, spread] = angles;
  const q0 = new Quaternion().setFromEuler(new Euler(mcpF, 0, -rSign * spread, 'ZXY'));
  const d0 = new V(0, 1, 0).applyQuaternion(q0);
  const p1 = p0.clone().addScaledVector(d0, L0);

  const q1 = q0.clone().multiply(new Quaternion().setFromEuler(new Euler(pipF, 0, 0, 'XYZ')));
  const d1 = new V(0, 1, 0).applyQuaternion(q1);
  const p2 = p1.clone().addScaledVector(d1, L1);

  const q2 = q1.clone().multiply(new Quaternion().setFromEuler(new Euler(dipF, 0, 0, 'XYZ')));
  const d2 = new V(0, 1, 0).applyQuaternion(q2);
  const p3 = p2.clone().addScaledVector(d2, L2);

  return { joints: [p0, p1, p2, p3], lengths: [L0, L1, L2], radii: def.radii, angles };
}

/**
 * Signed distance from a 3D point to a simple prop solid primitive in hand-local space.
 * Supports:
 *   - { kind: 'cylinder', center: V, axis: V (unit), radius: number, halfHeight: number }
 *   - { kind: 'box', center: V, halfExtents: V, quat?: Quaternion }
 *   - { kind: 'sphere', center: V, radius: number }
 */
export function propSignedDistance(pt, propLocal) {
  if (!propLocal) return Infinity;
  const rel = pt.clone().sub(propLocal.center);
  if(propLocal.kind==='torus'){
    rel.applyQuaternion(propLocal.quat.clone().invert()).applyAxisAngle(new V(1,0,0),propLocal.roll);
    const radial=Math.hypot(rel.x,rel.y-propLocal.side*propLocal.major);
    return Math.hypot(radial-propLocal.major,rel.z)-propLocal.radius;
  }
  if (propLocal.kind === 'sphere') {
    return rel.length() - propLocal.radius;
  }
  if (propLocal.kind === 'cylinder') {
    const ax = propLocal.axis;
    const h = rel.dot(ax);
    const radial = rel.clone().addScaledVector(ax, -h).length();
    const dr = radial - propLocal.radius;
    const dh = Math.abs(h) - (propLocal.halfHeight ?? 999);
    return Math.hypot(Math.max(dr,0),Math.max(dh,0))+Math.min(0,Math.max(dr,dh));
  }
  if (propLocal.kind === 'box') {
    const qInv = propLocal.quat ? propLocal.quat.clone().invert() : null;
    const lp = qInv ? rel.applyQuaternion(qInv) : rel;
    const he = propLocal.halfExtents;
    const dx = Math.abs(lp.x) - he.x;
    const dy = Math.abs(lp.y) - he.y;
    const dz = Math.abs(lp.z) - he.z;
    const out = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
    const inside = Math.min(Math.max(dx, dy, dz), 0);
    return out + inside;
  }
  return Infinity;
}

/**
 * Project a point onto the outer surface of a prop solid (plus tip radius) in hand-local space.
 */
function closestSurfacePoint(pt, propLocal, pad = 0) {
  const rel = pt.clone().sub(propLocal.center);
  if (propLocal.kind === 'sphere') {
    const dir = rel.lengthSq() > 1e-6 ? rel.normalize() : new V(0, 0, 1);
    return propLocal.center.clone().addScaledVector(dir, propLocal.radius + pad);
  }
  if (propLocal.kind === 'cylinder') {
    const ax = propLocal.axis;
    const h = clamp(rel.dot(ax), -(propLocal.halfHeight ?? 50), propLocal.halfHeight ?? 50);
    const radVec = rel.clone().addScaledVector(ax, -h);
    const dir = radVec.lengthSq() > 1e-6 ? radVec.normalize() : new V(0, 0, 1);
    return propLocal.center.clone().addScaledVector(ax, h).addScaledVector(dir, propLocal.radius + pad);
  }
  if (propLocal.kind === 'box') {
    const q = propLocal.quat || new Quaternion();
    const qInv = q.clone().invert();
    const lp = rel.clone().applyQuaternion(qInv);
    const he = propLocal.halfExtents;
    const cx = clamp(lp.x, -he.x - pad, he.x + pad);
    const cy = clamp(lp.y, -he.y - pad, he.y + pad);
    const cz = clamp(lp.z, -he.z - pad, he.z + pad);
    // If inside box, push out to nearest face
    if (Math.abs(lp.x) < he.x + pad && Math.abs(lp.y) < he.y + pad && Math.abs(lp.z) < he.z + pad) {
      const dx = (he.x + pad) - Math.abs(lp.x);
      const dy = (he.y + pad) - Math.abs(lp.y);
      const dz = (he.z + pad) - Math.abs(lp.z);
      if (dx <= dy && dx <= dz) lp.x = Math.sign(lp.x || 1) * (he.x + pad);
      else if (dy <= dx && dy <= dz) lp.y = Math.sign(lp.y || 1) * (he.y + pad);
      else lp.z = Math.sign(lp.z || 1) * (he.z + pad);
    } else {
      lp.set(cx, cy, cz);
    }
    return propLocal.center.clone().add(lp.applyQuaternion(q));
  }
  return pt.clone();
}

/**
 * Bounded fingertip IK + surface-clearance solver in hand-local space.
 * Optimizes the finger's joint angles (within anatomical limits, NEVER stretching bones!)
 * so the fingertip lands cleanly on the prop surface (or desired target) without penetrating the prop or palm.
 */
// Minimum signed distance along all three tapered capsules, including interior extrema.
export function segmentGaps(fk,solid,iterations=14){
  const p=new V();
  return fk.radii.slice(0,3).map((r,i)=>{
    const gap=t=>propSignedDistance(p.lerpVectors(fk.joints[i],fk.joints[i+1],t),solid)-lerp(r,fk.radii[i+1],t);
    let a=0,b=1;
    for(let j=0;j<iterations;j++){
      const l=(2*a+b)/3,h=(a+2*b)/3;
      if(gap(l)<gap(h))b=h;else a=l;
    }
    return Math.min(gap(0),gap(1),gap((a+b)/2));
  });
}
export const activeDigits={
  glass:FINGER_NAMES,handlebar:FINGER_NAMES,knob:FINGER_NAMES,
  bagHandle:['index','middle','ring','pinky'],
  guitar:['thumb','index','middle','ring'],phone:['thumb','index','middle','ring'],pinchFlat:['thumb','index'],sheetEdge:['thumb','index']
};
function solveFingerContactIK(rig,name,init,solid,target,active){
  const thumb=name==='thumb';
  function score(angles){
    const fk=evalFingerFKLocal(rig,name,angles),tip=fk.joints[3];
    let cost=target?tip.distanceToSquared(target)*3:0;
    if(solid){
      const gap=propSignedDistance(tip,solid)-fk.radii[3];
      if(active){
        cost+=gap**2*35;
        if(solid.strings && !thumb){
          const y=solid.strings[name];
          cost+=((tip.y-solid.center.y-y)**2+(tip.z-solid.center.z+4+fk.radii[3])**2)*14;
        }
        const opposition=(thumb?-1:1)*(tip.y-solid.center.y);
        if((!solid.strings||thumb)&&solid.propType!=="pinchFlat"&&solid.propType!=="sheetEdge")cost+=Math.max(0,2-opposition)**2*2;
      }
      for(const g of segmentGaps(fk,solid,5))cost+=Math.min(0,g-.015)**2*450;
    }
    for(let k=0;k<4;k++)cost+=.075*(angles[k]-init[k])**2;
    return cost;
  }
  let best=init,min=Infinity;
  const seeds=thumb?[[.35,.8,.75,.6],[.94,1,.3,.15],[.23,.55,1.1,.2]]:[[.2,1.3,1,0],[.55,1.65,.45,0],[.1,.5,1.25,0],[.82,.65,.4,0]];
  if(solid?.strings&&!thumb)seeds.push([0,1.7,1.15,0],[-.2,1.45,.65,0]);
  for(const seed of [init,...seeds]){
    let angles=clampFingerAngles(name,seed),cost=score(angles);
    for(const step of ((solid?.strings||solid?.kind==='torus')?[.42,.24,.14,.1,.08,.06,.04,.03,.02,.01,.005,.002,.001]:[.42,.24,.12,.055,.024,.01,.004,.0015])){
      for(let k=0;k<4;k++)for(const sign of [-1,1]){
        const next=angles.slice();next[k]+=sign*step;
        const trial=clampFingerAngles(name,next),value=score(trial);
        if(value<cost){cost=value;angles=trial}
      }
    }
    if(cost<min){min=cost;best=angles}
  }
  return best;
}

// Object-relative grip frame. The prop stays fixed. Place the palm tangent
// to it, with the thumb on the proximal side and fingers curling distally.
export function gripFrame(rig,solid,anatomical=false){
  const type=solid.propType;
  const q=solid.quat.clone();
  if(type==='bagHandle'){
    // Natural hanging carry frame: distal +Y_hand = -Y_bag (down), palmar +Z_hand = +radialSign * X_bag (inward),
    // X_hand = Y_hand x Z_hand = (0, 0, radialSign) -> thumb (+radialSign*X_hand) points forward (+Z_bag)!
    const m=new Matrix4().makeBasis(new V(0,0,rig.radialSign),new V(0,-1,0),new V(rig.radialSign,0,0));
    q.multiply(new Quaternion().setFromRotationMatrix(m));
    const depth=(solid.radius??4.6)+rig.fingerR*1.12+.35+Math.max(0,solid.gripClearance||0);
    const center=new V(0,rig.palmLen*1.16,depth);
    const pin=solid.center.clone().sub(center.clone().applyQuaternion(q));
    return {pin,q};
  }
  if(type==='sheetEdge'){
    // Wrist and edge are bound in one object frame. The sheet plane is XZ
    // (normal +Y); near lower edge sits between the thumb and index finger.
    const sign=rig.radialSign;
    const contact=new V(-sign*(solid.halfExtents.x-1.1),0,solid.halfExtents.z*.60).applyQuaternion(q).add(solid.center);
    q.multiply(new Quaternion().setFromAxisAngle(new V(1,0,0),-Math.PI/2))
     .multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),-sign*(solid.sheetAngle??Math.PI/2)));
    const angle=solid.sheetAngle??Math.PI/2;
    const fit=angle<.75?[.24,1,1.2]:angle<1.15?[.16,1,.8]:[.08,1.05,.9];
    const pinch=new V(sign*rig.palmWidth*fit[0],rig.palmLen*fit[1],rig.palmThick*fit[2]+(solid.gripClearance||0));
    return {pin:contact.sub(pinch.applyQuaternion(q)),q};
  }
  if(type==="pinchFlat"){const c=new V(rig.radialSign*rig.palmWidth*.22,rig.palmLen*1.38,rig.palmThick*.9);return {pin:solid.center.clone().sub(c.applyQuaternion(q)),q};}
  if(solid.strings){
    const pin=new V(solid.slide,-26,20).applyQuaternion(q).add(solid.center);
    q.multiply(new Quaternion().setFromAxisAngle(new V(0,1,0),Math.PI));
    return {pin,q};
  }
  if(type==='glass')q.multiply(new Quaternion().setFromAxisAngle(new V(0,1,0),rig.radialSign*(solid.wrapAngle??1.12)));
  if(type==='glass'||type==='phone')q.multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),(anatomical?1:-1)*rig.radialSign*Math.PI/2));
  const radius=solid.radius??solid.halfExtents.z;
  const depth=radius+Math.max(rig.palmThick*.5,rig.fingerR*1.28+rig.palmThick*.24)+.18+((type==="phone"||type==="glass")?Math.max(0,solid.gripClearance||0):0);
  const center=new V(0,type==='phone'?solid.halfExtents.x+rig.palmLen*.48:rig.palmLen*(type==='knob'?.87:.82),depth);
  const pin=solid.center.clone().sub(center.clone().applyQuaternion(q));
  return {pin,q};
}
function conformGrip(rig,solid,wrist,elbow){
  const {pin,q}=gripFrame(rig,solid);
  const offset=pin.clone().sub(wrist);
  wrist.copy(pin);elbow.add(offset);
  return q;
}

/**
 * Compute default semantic 3D prop contact specification (in world space) for common props:
 *   - 'glass': vertical cylinder held upright at grip anchor
 *   - 'phone': thin rectangular slab held in palm
 *   - 'guitar': horizontal/tilted neck cylinder
 *   - 'handlebar': horizontal grip cylinder
 *   - 'knob': spherical doorknob
 */
export function buildPropSolid3D(kind, posWorld, quatWorld = new Quaternion(), opts = {}) {
  const a = anchor({
    id: opts.id || kind,
    kind: 'grip',
    position: Array.isArray(posWorld) ? posWorld : [posWorld.x, posWorld.y, posWorld.z],
    orientation: [quatWorld.x, quatWorld.y, quatWorld.z, quatWorld.w]
  });
  const q = a.orientation;
  const center = a.position;
  if (kind === 'glass') {
    return {
      id: a.id, kind: 'cylinder', propType: 'glass', center,wrapAngle:opts.wrapAngle,
      axis: new V(0, 1, 0).applyQuaternion(q).normalize(),
      radius: opts.radius ?? 12.2, halfHeight: opts.halfHeight ?? 23, gripClearance:Math.max(0,opts.gripClearance??0), quat: q, anchor: a
    };
  }
  if (kind === 'phone') {
    return {
      id: a.id, kind: 'box', propType: 'phone', center,
      halfExtents: new V(opts.halfW ?? 10.5, opts.halfH ?? 19.5, opts.halfD ?? 3.2), gripClearance: Math.max(0,opts.gripClearance??0),
      quat: q, anchor: a
    };
  }
  if(kind==='fretboard'){
    return {id:a.id,kind:'box',propType:'guitar',center,quat:q,anchor:a,
      halfExtents:new V(72,10,4),strings:opts.strings,slide:opts.slide??0};
  }
  if (kind === 'guitar') {
    return {
      id: a.id, kind: 'cylinder', propType: 'guitar', center,
      axis: new V(1, 0, 0).applyQuaternion(q).normalize(),
      radius: opts.radius ?? 8.2, halfHeight: opts.halfHeight ?? 34, quat: q, anchor: a
    };
  }
  if(kind==='wheel'){
    return {id:a.id,kind:'torus',propType:'handlebar',center,quat:q,anchor:a,
      major:7.8*.16/.022,radius:7.8,side:opts.side,roll:1.12};
  }
  if (kind === 'handlebar') {
    return {
      id: a.id, kind: 'cylinder', propType: 'handlebar', center,
      axis: new V(1, 0, 0).applyQuaternion(q).normalize(),
      radius: opts.radius ?? 7.8, halfHeight: opts.halfHeight ?? 26, quat: q, anchor: a
    };
  }
  if (kind === 'bagHandle') {
    return {
      id: a.id, kind: 'cylinder', propType: 'bagHandle', center,
      axis: new V(0, 0, 1).applyQuaternion(q).normalize(),
      radius: opts.radius ?? 4.6, halfHeight: opts.halfHeight ?? 13.5,
      gripClearance: Math.max(0, opts.gripClearance ?? 0), quat: q, anchor: a,
      meshData: opts.meshData || null, propScale: opts.propScale ?? 1
    };
  }
  if (kind === 'knob') {
    return {
      id: a.id, kind: 'sphere', propType: 'knob', center,
      radius: opts.radius ?? 13.5, quat: q, anchor: a
    };
  }
  return null;
}

/**
 * Build the anatomical 3D hand orientation quaternion from forearm direction + desired palm normal + wrist DOFs.
 * Guarantees right-handed orthonormal frame (det = +1) and strictly bounded wrist pronation/flexion/deviation.
 */
export function buildHandFrame3D(wristPos, elbowPos, palmHintWorld, wristDofs = {}) {
  const distal = wristPos.clone().sub(elbowPos);
  if (distal.lengthSq() < 1e-6) distal.set(0, -1, 0);
  else distal.normalize();

  // Project palmHint orthogonal to distal forearm axis -> palmar +Z
  const hint = (palmHintWorld ? palmHintWorld.clone() : new V(0, 0, 1));
  const palmar = hint.addScaledVector(distal, -hint.dot(distal));
  if (palmar.lengthSq() < 1e-6) {
    palmar.crossVectors(distal, Math.abs(distal.z) < 0.9 ? new V(0, 0, 1) : new V(1, 0, 0));
  }
  palmar.normalize();

  // Right-handed X = Y x Z (strictly orthonormal!)
  const xAxis = new V().crossVectors(distal, palmar).normalize();
  const baseMat = new Matrix4().makeBasis(xAxis, distal, palmar);
  const baseQuat = new Quaternion().setFromRotationMatrix(baseMat);

  // Apply bounded anatomical wrist DOFs: pronation (around Y), flexion (around X), deviation (around Z)
  const pron = clamp(wristDofs.pronation || 0, WRIST_LIMITS.pronation[0], WRIST_LIMITS.pronation[1]);
  const flex = clamp(wristDofs.flexion || 0, WRIST_LIMITS.flexion[0], WRIST_LIMITS.flexion[1]);
  const dev = clamp(wristDofs.deviation || 0, WRIST_LIMITS.deviation[0], WRIST_LIMITS.deviation[1]);
  const localQuat = new Quaternion().setFromEuler(new Euler(-flex, pron, dev, 'YXZ'));

  return baseQuat.multiply(localQuat).normalize();
}

/**
 * Solve the full 21-joint 3D hand rig (wrist, palm cage, 5 fingers with FK + optional prop contact IK),
 * transform to world 3D space, project to 2D via common camera, and compute telemetry.
 */
export function solveHandRig3D(handRig, opts = {}, camera) {
  const {
    wristPos: inputWrist = new V(0, 220, 0),
    elbowPos: inputElbow = new V(0, 280, 0),
    palmHint = new V(0, 0, 1),
    pose = 'neutral',
    poseTo = null,
    blend = 0,
    wristDofs = {},
    fingerOverrides = null, // optional { thumb: { curl, spread, opp }, index: { curl, spread }, ... }
    propSolid = null,       // optional world-space prop solid from buildPropSolid3D()
    tipTargetsWorld = null  // optional { thumb: V, index: V, ... }
  } = opts;

  const basePose = poseTo ? blendHandPoses(pose, poseTo, blend) : (typeof pose === 'string' ? HAND_POSES[resolveHandPoseName(pose)] : pose);
  const mergedWrist = {
    pronation: (basePose.wrist?.pronation || 0) + (wristDofs.pronation || 0),
    flexion: (basePose.wrist?.flexion || 0) + (wristDofs.flexion || 0),
    deviation: (basePose.wrist?.deviation || 0) + (wristDofs.deviation || 0)
  };
  const wristPos=inputWrist.clone(),elbowPos=inputElbow.clone();
  let joint;
  let handQuat = opts.frameQuat?.clone() ?? (propSolid && opts.fitGrip!==false && !tipTargetsWorld
    ? opts.anatomy?gripFrame(handRig,propSolid,true).q:conformGrip(handRig,propSolid,wristPos,elbowPos)
    : buildHandFrame3D(wristPos, elbowPos, palmHint, mergedWrist));
  if(opts.anatomy){
    const a=opts.anatomy,side=-handRig.radialSign;
    const distal=wristPos.clone().sub(elbowPos).normalize();
    const base=a.base??neutralPalm(new Quaternion().setFromUnitVectors(new V(0,-1,0),distal),side);
    if(!opts.frameQuat&&!(propSolid&&opts.fitGrip!==false&&!tipTargetsWorld)){
      handQuat=base.clone().multiply(new Quaternion().setFromEuler(new Euler(
        mergedWrist.flexion,side*mergedWrist.pronation,side*mergedWrist.deviation,'YXZ')));
    }else if(Number.isFinite(opts.frameBlend)){
      handQuat=base.clone().slerp(handQuat.clone().normalize(),clamp(opts.frameBlend,0,1));
    }
    joint=wristProjection(handQuat,base,side,a.elbow??90,a);
    // A refitted sheet already uses the constrained wrist from the first solve.
    // Projecting that quaternion again can introduce drift between palm and page.
    handQuat=opts.frameSolved&&opts.frameQuat?opts.frameQuat.clone():joint.q;
    if(opts.frameSolved&&opts.frameQuat)joint.q=handQuat;
    if(propSolid)joint.gripError=wristPos.distanceTo(gripFrame(handRig,propSolid,true).pin);
  }
  const active=opts.activeDigits??activeDigits[propSolid?.propType]??[];
  const invQuat = handQuat.clone().invert();

  // Transform prop solid into hand-local frame for view-independent contact solving!
  let propLocal = null;
  if (propSolid) {
    propLocal = {
      ...propSolid,
      center: propSolid.center.clone().sub(wristPos).applyQuaternion(invQuat),
      axis: propSolid.axis ? propSolid.axis.clone().applyQuaternion(invQuat).normalize() : null,
      quat: propSolid.quat ? invQuat.clone().multiply(propSolid.quat) : null
    };
  }

  // Evaluate each of the 5 fingers (FK -> optional overrides -> optional contact/target IK)
  const fingers = {};
  let maxBoneLenError = 0;
  let maxPropPenetration = 0;
  const tipTelemetry = {};

  for (const name of FINGER_NAMES) {
    let ang = [...basePose[name]];
    const ov = fingerOverrides?.[name];
    if (ov) {
      if (name === 'thumb') {
        if (ov.opp !== undefined) ang[0] = ov.opp;
        if (ov.swing !== undefined) ang[1] = ov.swing;
        if (ov.curl !== undefined) { ang[2] = ov.curl * 1.05; ang[3] = ov.curl * 1.25; }
      } else {
        if (ov.curl !== undefined) {
          ang[0] = ov.curl * 1.45;
          ang[1] = ov.curl * 1.68;
          ang[2] = ov.curl * 1.08;
        }
        if (ov.spread !== undefined) ang[3] = ov.spread;
        if (ov.mcp !== undefined) ang[0] = ov.mcp;
        if (ov.pip !== undefined) ang[1] = ov.pip;
        if (ov.dip !== undefined) ang[2] = ov.dip;
        if (ov.curlDelta) {
          ang[0] += ov.curlDelta;
          ang[1] += ov.curlDelta * 1.15;
          ang[2] += ov.curlDelta * 0.72;
        }
        if (ov.spreadDelta) ang[3] += ov.spreadDelta;
      }
    }
    ang = clampFingerAngles(name, ang);

    // Optional per-tip world target OR prop contact surface solving (respecting thumb opposition!)
    let targetLocal = tipTargetsWorld?.[name]
      ? tipTargetsWorld[name].clone().sub(wristPos).applyQuaternion(invQuat)
      : null;

    if(propLocal||targetLocal)ang=solveFingerContactIK(handRig,name,ang,propLocal,targetLocal,active.includes(name));
    if(joint){
      const custom=opts.anatomy.limits?.fingers?.[name];
      if(custom)ang=ang.map((v,i)=>custom[i]?clamp(v,...custom[i]):v);
      ang=clampFingerAngles(name,ang);
    }

    const fkLocal = evalFingerFKLocal(handRig, name, ang);
    const jointsWorld = fkLocal.joints.map((p) => p.clone().applyQuaternion(handQuat).add(wristPos));
    const jointsProj = jointsWorld.map((p) => camera.project(p));

    // Verify exact 3D phalanx lengths (strict zero-stretch check!)
    for (let k = 0; k < 3; k++) {
      const actual = jointsWorld[k].distanceTo(jointsWorld[k + 1]);
      maxBoneLenError = Math.max(maxBoneLenError, Math.abs(actual - fkLocal.lengths[k]));
    }

    // Contact distance & penetration telemetry for this fingertip
    const tipLocal = fkLocal.joints[3];
    const sdTip = propLocal ? propSignedDistance(tipLocal, propLocal) - fkLocal.radii[3] : null;
    if (sdTip !== null && sdTip < 0) maxPropPenetration = Math.max(maxPropPenetration, -sdTip);
    const tipZ = jointsWorld[3].z;
    const avgZ = (jointsWorld[0].z + jointsWorld[1].z + jointsWorld[2].z + jointsWorld[3].z) * 0.25;

    const gaps=propLocal?segmentGaps(fkLocal,propLocal):[];
    maxPropPenetration=Math.max(maxPropPenetration,...gaps.map(g=>-g));
    tipTelemetry[name] = {
      active:active.includes(name),segmentGaps:gaps,
      signedGap: sdTip !== null ? +sdTip.toFixed(3) : null,
      tipWorld: jointsWorld[3],
      tipProj: jointsProj[3],
      angles: ang
    };

    fingers[name] = {
      name,
      jointsLocal: fkLocal.joints,
      jointsWorld,
      jointsProj,
      lengths: fkLocal.lengths,
      radii: fkLocal.radii,
      angles: ang,
      avgZ,
      tipZ
    };
  }

  // Sculpted 3D palm cage vertices in hand-local space (full rounded M2 cartoon palm + meaty thenar webbing!)
  const pw = handRig.palmWidth * 0.5;
  const pl = handRig.palmLen;
  const pt = handRig.palmThick * 0.5;
  const rSign = handRig.radialSign;
  const palmPtsLocal = [
    new V(-rSign * pw * 0.62, -1.5, 0),              // wrist ulnar
    new V(rSign * pw * 0.62, -1.5, 0),               // wrist radial
    new V(rSign * pw * 1.06, pl * 0.30, pt * 0.40),  // meaty thenar muscle (integrates thumb base!)
    new V(rSign * pw * 1.02, pl * 0.84, 0),          // index knuckle outer
    new V(rSign * pw * 0.28, pl * 1.02, 0),          // middle knuckle crest
    new V(-rSign * pw * 0.50, pl * 0.94, 0),         // ring knuckle
    new V(-rSign * pw * 0.98, pl * 0.76, 0),         // pinky knuckle outer
    new V(-rSign * pw * 0.90, pl * 0.34, 0)          // hypothenar heel
  ];
  let palmGap=Infinity;
  if(propLocal)palmPads(handRig,(v,r)=>{palmGap=Math.min(palmGap,propSignedDistance(v,propLocal)-r)});
  maxPropPenetration=Math.max(maxPropPenetration,-palmGap);
  const palmCenterLocal = new V(0, pl * 0.48, 0);
  const palmPtsWorld = palmPtsLocal.map((p) => p.clone().applyQuaternion(handQuat).add(wristPos));
  const palmPtsProj = palmPtsWorld.map((p) => camera.project(p));
  const palmCenterWorld = palmCenterLocal.clone().applyQuaternion(handQuat).add(wristPos);
  const palmCenterProj = camera.project(palmCenterWorld);

  const palmNormalWorld = new V(0, 0, 1).applyQuaternion(handQuat).normalize();
  const radialAxisWorld = new V(rSign, 0, 0).applyQuaternion(handQuat).normalize();
  const distalAxisWorld = new V(0, 1, 0).applyQuaternion(handQuat).normalize();

  return {
    handRig,
    camera,
    wristPos: wristPos.clone(),
    elbowPos: elbowPos.clone(),
    wristProj: camera.project(wristPos),
    elbowProj: camera.project(elbowPos),
    handQuat,
    palmNormalWorld,
    radialAxisWorld,
    distalAxisWorld,
    palmCenterWorld,
    palmCenterProj,
    palmPtsWorld,
    palmPtsProj,
    fingers,
    propSolid,
    telemetry: {
      ...(joint?{joint}:{}),
      hand: handRig.hand,
      radialSign: handRig.radialSign,
      palmFacingZ: +palmNormalWorld.z.toFixed(3),
      palmGap:propLocal?palmGap:null,
      maxBoneLenError: +maxBoneLenError.toFixed(6),
      maxPropPenetration: +maxPropPenetration.toFixed(3),
      tips: tipTelemetry
    }
  };
}

/**
 * Draw ONE unified organic 2D cartoon finger from its 4 projected 3D joints (NO dark joint rings!).
 */
function drawOrganicFinger2D(c, jointsProj, radii, kScale, fill, stroke, lineW, isThumb = false) {
  const pts = jointsProj.map((p) => [p.x, p.y]);
  const r = radii.map((rv) => Math.max(1.5, rv * kScale));

  // Build smooth left/right boundary ribbon along the 3 phalanges
  const leftSide = [];
  const rightSide = [];
  for (let i = 0; i < 4; i++) {
    let dx = 0, dy = 0;
    if (i === 0) { dx = pts[1][0] - pts[0][0]; dy = pts[1][1] - pts[0][1]; }
    else if (i === 3) { dx = pts[3][0] - pts[2][0]; dy = pts[3][1] - pts[2][1]; }
    else { dx = pts[i + 1][0] - pts[i - 1][0]; dy = pts[i + 1][1] - pts[i - 1][1]; }
    const len = Math.hypot(dx, dy);
    const ux = len > 1e-3 ? dx / len : 0;
    const uy = len > 1e-3 ? dy / len : -1;
    const nx = -uy, ny = ux;
    leftSide.push([pts[i][0] + nx * r[i], pts[i][1] + ny * r[i]]);
    rightSide.push([pts[i][0] - nx * r[i], pts[i][1] - ny * r[i]]);
  }

  // Tip direction for clean semicircular fingertip cap
  let tdx = pts[3][0] - pts[2][0], tdy = pts[3][1] - pts[2][1];
  const tLen = Math.hypot(tdx, tdy);
  if (tLen < 0.8) {
    // Heavily foreshortened finger pointing directly at/away from camera: render clean foreshortened knuckle/tip oval!
    const p = new Path2D();
    p.ellipse(pts[3][0], pts[3][1], r[3] * 1.15, r[3] * 1.15, 0, 0, Math.PI * 2);
    c.fillStyle = fill; c.fill(p);
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lineW; c.stroke(p); }
    return;
  }
  tdx /= tLen; tdy /= tLen;
  const tipCap = [pts[3][0] + tdx * r[3] * 1.18, pts[3][1] + tdy * r[3] * 1.18];

  let bdx = pts[1][0] - pts[0][0], bdy = pts[1][1] - pts[0][1];
  const bLen = Math.hypot(bdx, bdy) || 1;
  bdx /= bLen; bdy /= bLen;
  const baseCap = [pts[0][0] - bdx * r[0] * 0.72, pts[0][1] - bdy * r[0] * 0.72];

  const p = new Path2D();
  p.moveTo(leftSide[0][0], leftSide[0][1]);
  p.quadraticCurveTo(leftSide[1][0], leftSide[1][1], (leftSide[1][0] + leftSide[2][0]) * 0.5, (leftSide[1][1] + leftSide[2][1]) * 0.5);
  p.quadraticCurveTo(leftSide[2][0], leftSide[2][1], leftSide[3][0], leftSide[3][1]);
  p.quadraticCurveTo(tipCap[0], tipCap[1], rightSide[3][0], rightSide[3][1]);
  p.quadraticCurveTo(rightSide[2][0], rightSide[2][1], (rightSide[2][0] + rightSide[1][0]) * 0.5, (rightSide[2][1] + rightSide[1][1]) * 0.5);
  p.quadraticCurveTo(rightSide[1][0], rightSide[1][1], rightSide[0][0], rightSide[0][1]);
  p.quadraticCurveTo(baseCap[0], baseCap[1], leftSide[0][0], leftSide[0][1]);
  p.closePath();

  c.fillStyle = fill;
  c.fill(p);
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lineW;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.stroke(p);
  }
}

/**
 * Build a smooth closed 2D cartoon palm silhouette from the projected 3D palm cage vertices.
 */
function buildPalmPath2D(ptsProj) {
  const p = new Path2D();
  const n = ptsProj.length;
  if (n < 3) return p;
  const mid = (a, b) => [(a.x + b.x) * 0.5, (a.y + b.y) * 0.5];
  const m0 = mid(ptsProj[n - 1], ptsProj[0]);
  p.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const cur = ptsProj[i], nxt = ptsProj[(i + 1) % n];
    const m = mid(cur, nxt);
    p.quadraticCurveTo(cur.x, cur.y, m[0], m[1]);
  }
  p.closePath();
  return p;
}

/**
 * Render the 2D cartoon hand from a solved 3D hand rig with true per-segment Z depth sorting,
 * seamless palm+finger blends (no joint rings, no wrist ring), and optional object front/back masking.
 *
 * @param {object} opts - {
 *   skin: string, isFar: boolean,
 *   layer: 'all' | 'behindProp' | 'inFrontOfProp',
 *   propDepthZ: number (required when layer !== 'all'),
 *   weldWrist: boolean (default true)
 * }
 */
export function renderHandRig3D(c, solved, debug = {}, opts = {}) {
  const { handRig, palmCenterWorld, palmCenterProj, palmPtsProj, palmNormalWorld, fingers, wristProj, elbowProj } = solved;
  const skin = opts.skin || handRig.spec.skin || '#cf8e66';
  const fillBase = opts.isFar ? mix(skin, INK, 0.14) : skin;
  const fillFar = mix(fillBase, INK, 0.13);
  const creaseCol = mix(fillBase, '#4a1224', 0.36);
  const kScale = palmCenterProj.k ?? (solved.camera?.scale ?? 1);
  const lineW = clamp(2.8 * kScale, 1.8, 4.2);
  const layer = opts.layer || 'all';
  const propZ = opts.propDepthZ ?? palmCenterWorld.z;

  if(opts.surface!==false){
    drawDepthHand(c,solved,fillBase,debug,opts.includeProp||false,layer,opts.upperDepth||null,opts.weldWrist===true,opts.companion||null);
    if(!debug.rig&&!debug.joints&&!debug.contacts)return;
  }
  // Build depth-sorted draw queue of palm + 5 fingers (each finger uses its true 3D depth!)
  const items = [
    { kind: 'palm', z: palmCenterWorld.z }
  ];
  for (const name of FINGER_NAMES) {
    const f = fingers[name];
    // For wrapped fingers, use tip-weighted depth so tips wrapping in front of a cylinder sort ABOVE it!
    const sortZ = f.avgZ * 0.45 + f.tipZ * 0.55;
    items.push({ kind: 'finger', name, finger: f, z: sortZ });
  }
  items.sort((a, b) => a.z - b.z);

  const inLayer = (z) => {
    if (layer === 'all') return true;
    if (layer === 'behindProp') return z < propZ;
    if (layer === 'inFrontOfProp') return z >= propZ;
    return true;
  };

  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if(opts.surface===false){
  const palmPath = buildPalmPath2D(palmPtsProj);
  let drewPalm = false;

  for (const item of items) {
    if (!inLayer(item.z)) continue;
    if (item.kind === 'palm') {
      drewPalm = true;
      const col = debug.occlusion ? (item.z >= propZ ? '#5ef2b6' : '#5ca8ff') : fillBase;
      c.fillStyle = col;
      c.fill(palmPath);
      c.strokeStyle = INK;
      c.lineWidth = lineW * 1.1;
      c.stroke(palmPath);

      // Subtle cartoon palmar crease when viewing the palm (+Z), or subtle dorsal knuckle tint when viewing back (-Z)
      if (!debug.occlusion && palmNormalWorld.z > 0.28) {
        const pMid = palmPtsProj[2], pOut = palmPtsProj[7];
        c.beginPath();
        c.moveTo(lerp(pMid.x, palmCenterProj.x, 0.35), lerp(pMid.y, palmCenterProj.y, 0.35));
        c.quadraticCurveTo(palmCenterProj.x, palmCenterProj.y - 2 * kScale, lerp(pOut.x, palmCenterProj.x, 0.35), lerp(pOut.y, palmCenterProj.y, 0.35));
        c.strokeStyle = creaseCol;
        c.lineWidth = Math.max(1.2, lineW * 0.48);
        c.stroke();
      }
    } else {
      const f = item.finger;
      const isBackFinger = f.avgZ < palmCenterWorld.z - 2.0;
      const col = debug.occlusion
        ? (item.z >= propZ ? '#7ef7ce' : '#4a88e0')
        : (isBackFinger ? fillFar : fillBase);
      drawOrganicFinger2D(c, f.jointsProj, f.radii, kScale, col, INK, lineW, item.name === 'thumb');
    }
  }

  // Re-fill inner palm interior cleanly (without stroke!) so fingers emerging from the SAME Z side
  // blend seamlessly into the palm with ZERO knuckle seam ring, while keeping front-curled fingers ON TOP!
  if (drewPalm && !debug.occlusion) {
    c.save();
    c.beginPath();
    c.ellipse(palmCenterProj.x, palmCenterProj.y, handRig.palmWidth * 0.34 * kScale, handRig.palmLen * 0.32 * kScale, 0, 0, Math.PI * 2);
    c.fillStyle = fillBase;
    c.fill();
    c.restore();

    // Redraw any fingers that curl strictly IN FRONT of the palm (+Z) so folded fists / grips never get erased!
    for (const item of items) {
      if (item.kind !== 'finger' || !inLayer(item.z)) continue;
      if (item.finger.tipZ > palmCenterWorld.z + 2.2) {
        drawOrganicFinger2D(c, item.finger.jointsProj, item.finger.radii, kScale, fillBase, INK, lineW, item.name === 'thumb');
      }
    }
  }

  // Seamless wrist weld bridging forearm end into palm heel (eliminates black wrist ring!)
  if (opts.weldWrist !== false && drewPalm && !debug.occlusion) {
    const rWeld = Math.max(3.6, handRig.palmWidth * 0.29 * kScale);
    const dx = palmCenterProj.x - wristProj.x, dy = palmCenterProj.y - wristProj.y;
    const len = Math.hypot(dx, dy) || 1;
    c.fillStyle = fillBase;
    c.beginPath();
    c.arc(wristProj.x + (dx / len) * 2.2 * kScale, wristProj.y + (dy / len) * 2.2 * kScale, rWeld, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(wristProj.x, wristProj.y, rWeld * 0.92, 0, Math.PI * 2);
    c.fill();
  }

  }
  // Optional 3D debug overlay (strictly OFF in artistic mode!)
  if (debug.rig || debug.joints || debug.contacts) {
    const drawBone = (a, b, col, w = 2.0) => {
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
      c.strokeStyle = col; c.lineWidth = w; c.stroke();
    };
    const drawDot = (pt, r, col) => {
      c.beginPath(); c.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
    };
    if (debug.rig || debug.joints) {
      drawBone(wristProj, palmCenterProj, '#ffeb3b', 2.4);
      // Palm normal vector indicator (green = palm facing camera, magenta = dorsal/back)
      const nEnd = solved.camera.project(palmCenterWorld.clone().addScaledVector(palmNormalWorld, 16));
      drawBone(palmCenterProj, nEnd, palmNormalWorld.z >= 0 ? '#38ff9c' : '#ff5ea8', 2.2);
      for (const name of FINGER_NAMES) {
        const jp = fingers[name].jointsProj;
        const bCol = name === 'thumb' ? '#ff9f43' : '#26fff0';
        drawBone(wristProj, jp[0], 'rgba(255,235,59,0.5)', 1.4);
        for (let k = 0; k < 3; k++) drawBone(jp[k], jp[k + 1], bCol, 2.0);
        for (let k = 0; k < 4; k++) drawDot(jp[k], k === 3 ? 3.2 : 2.3, k === 3 ? '#ff4081' : '#ffeb3b');
      }
      drawDot(wristProj, 4.0, '#ffffff');
    }
    if (debug.contacts && solved.propSolid) {
      for (const name of FINGER_NAMES) {
        const t = solved.telemetry.tips[name];
        const col = t.signedGap !== null && t.signedGap < -0.5 ? '#ff2a55' : '#38ff9c';
        drawDot(t.tipProj, 4.0, col);
      }
    }
  }

  c.restore();
}
