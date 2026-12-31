import { Vector3 as V, Quaternion as Q } from '../../../vendor/three.module.js';
import { model } from '../../characters.js';
import { computeSkeleton } from '../../character-v3.js';
import { createBodyRig3D, solveBodyRig3D, renderBodyRig3D, ankleForSole } from './body-rig.js';
import { evaluateUnifiedPerformance } from './performance-channels.js';
import { resolvePerformanceConfig } from '../../performance-engine/config.js';
import { evaluateAnimeV1 } from './anime-v1.js';
import { deformCartoonRig, elasticBoundsForSpec, sampleCartoonElasticity } from './cartoon-elasticity.js';
import { urbanSpec } from '../../urban.js';
import { decals, prepareArt, withPrints } from '../../art.js';
import { evaluateBagInertia } from '../../functional-props-3d.js';

const DEMO_PERF = resolvePerformanceConfig(null, { enabled: true });
const LAB_SCENE_LIGHTING = Object.freeze({
  lights: [
    { x: 0.48, y: 0.52, z: 0.70, weight: 0.82, color: [1.0, 0.96, 0.88] },
    { x: -0.58, y: 0.18, z: 0.79, weight: 0.34, color: [0.78, 0.88, 1.0] }
  ],
  sky: [0.85, 0.93, 1.0],
  ground: [0.68, 0.52, 0.40],
  ambient: 0.65
});

const KENJI_ANIME_SPEC = Object.freeze({
  id: 'kenji_anime',
  name: 'Kenji',
  gender: 'male',
  build: 'athletic',
  age: 'adult',
  style: 'spiky',
  outfit: 'plainTee',
  bottom: 'pants',
  shoes: 'sneakers',
  headwear: 'none',
  eyewear: 'none',
  accessory: 'none',
  color: '#2e5d9e',
  pants: '#222838',
  hair: '#1b2438',
  skin: '#e8bf9c',
  size: 1.03,
  visualProfile: 'anime',
  face: {
    eyeColor: '#2c7be5',
    eyeSize: 1.08,
    eyeSpacing: 1,
    jawShape: 'sharp',
    chinShape: 'pointed'
  }
});

const $ = (id) => document.getElementById(id);
const cap = await (await fetch('demos/animation-lab/cap03.json')).json();

const rigs = {};
const allSpecs = [...cap.characters, structuredClone(KENJI_ANIME_SPEC)];
for (const [idx, spec] of allSpecs.entries()) {
  rigs[spec.id] = { idx, spec, skel: computeSkeleton(spec, idx), rig: createBodyRig3D(spec, idx) };
}

// Populate shirt decal print selector (camiseta decals first)
if ($('optPrint')) {
  const ordered = [...decals].sort((a, b) => (a.group === 1 ? -1 : 0) - (b.group === 1 ? -1 : 0) || a.group - b.group);
  for (const d of ordered) {
    $('optPrint').add(new Option(`${d.id.replaceAll('-', ' ')} (T${d.group})`, d.id));
  }
}

const urbanRigCache = new Map();
function getActiveRigEntry(actorId, useUrban, room) {
  const baseEntry = rigs[actorId] || rigs.joan;
  if (!useUrban) return baseEntry;
  const key = `${actorId}:${room.toFixed(2)}`;
  let cached = urbanRigCache.get(key);
  if (!cached) {
    const specU = urbanSpec(baseEntry.spec, { cut: 'open', room });
    cached = { idx: baseEntry.idx, spec: specU, skel: baseEntry.skel, rig: createBodyRig3D(specU, baseEntry.idx) };
    urbanRigCache.set(key, cached);
  }
  return cached;
}

const FLAT_PLATE = { thumb: [0, 1.15, -0.15, -0.2], index: [0, 0, 0, 0], middle: [0, 0, 0, 0], ring: [0, 0, 0, 0], pinky: [0, 0, 0, 0] };

function buildPose(preset, yawRad, hyawRad, pitchRad, rollRad, jawVal, expr, t = 0, extra = {}) {
  const actorId = extra.actorId || ($('actor') ? $('actor').value : 'joan');
  const entry = rigs[actorId] || rigs.joan;
  const skel = entry.skel;
  const useAnatomy = extra.anatomy ?? ($('optAnatomy') ? $('optAnatomy').checked : true);
  const useUnified = extra.unified ?? ($('optUnified') ? $('optUnified').checked : true);
  const useNatural = extra.natural ?? ($('optNatural') ? $('optNatural').checked : true);
  const useAnimeV1 = extra.animeV1 ?? ($('optAnimeV1') ? $('optAnimeV1').checked : false);
  const g0 = ankleForSole(skel, 0);
  const w = 0.5 - 0.5 * Math.cos(t * 2.2);
  const contrapposto = useNatural ? Math.sin(t * 0.7) * 0.5 + 0.35 : 0;

  const base = {
    baseV2: useUnified,
    wardrobeV4: useUnified,
    garmentMesh: useUnified ? 'all' : false,
    anatomy: useAnatomy ? { dt: 1 / 24 } : null,
    groundedFeet: [true, true],
    bodyYaw: yawRad,
    pelvisOffset: [useNatural ? contrapposto * 4.5 : 0, useUnified ? 8 : 0, 0],
    pelvisTilt: useNatural ? -contrapposto * 0.032 : 0,
    chestLeanX: useNatural ? contrapposto * 0.022 : 0,
    chestTwist: useNatural ? contrapposto * 0.06 : 0,
    shoulderLiftL: useNatural ? -contrapposto * 1.5 : 0,
    shoulderLiftR: useNatural ? contrapposto * 1.5 : 0,
    headYaw: hyawRad + (useNatural ? Math.sin(t * 0.6) * 0.12 : 0),
    headPitch: pitchRad,
    headRoll: rollRad,
    jawOpen: jawVal,
    viseme: extra.viseme || (jawVal > 0.65 ? 'A' : jawVal > 0.35 ? 'O' : jawVal > 0.1 ? 'E' : 'closed'),
    speaking: jawVal > 0.1,
    expression: expr,
    smile: expr === 'happy' ? 0.35 : 0,
    blink: extra.blink || 0,
    gazeX: (extra.gazeX || 0) + (useNatural ? Math.sin(t * 0.6) * 1.8 : 0),
    gazeY: extra.gazeY || 0,
    leftFootTarget: [-skel.footSpread, useUnified ? g0.lift : 0, 0],
    rightFootTarget: [skel.footSpread, useUnified ? g0.lift : 0, 0]
  };

  let out = base;

  if (preset === 'toast') {
    const bob = Math.sin(t * 2.4) * 12;
    out = {
      ...base,
      propGlass: { hand: 'right', localPos: [skel.shoulderHalf + 12, skel.legSpan + skel.torsoLen * 0.54 + bob, 60], tilt: 0.12 * Math.sin(t * 2.4) },
      leftHandTarget: [-(skel.shoulderHalf + 14), skel.legSpan + 16, 18],
      leftGesture: 'relaxed'
    };
  } else if (preset === 'phone') {
    out = {
      ...base,
      headPitch: pitchRad + 0.12,
      gazeY: 2.0,
      propPhone: { hand: 'right', localPos: [skel.shoulderHalf + 8, skel.legSpan + skel.torsoLen * 0.56 + 10 * w, 58] },
      leftHandTarget: [-(skel.shoulderHalf + 12), skel.legSpan + 16, 18]
    };
  } else if (preset === 'plate') {
    const q = new Q().setFromAxisAngle(new V(0, 1, 0), yawRad + Math.PI + 0.22).multiply(new Q().setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2));
    out = {
      ...base,
      propPlate: { hand: 'right', localPos: [skel.shoulderHalf + 22, skel.legSpan + skel.torsoLen * 0.54 + 10 * w, 64], radius: 26 },
      rightHandOpts: { pose: FLAT_PLATE, frameQuat: q }
    };
  } else if (preset === 'shoppingBag') {
    const cyc = (t * 0.85) % 1, phRad = cyc * Math.PI * 2;
    const bagInertia = evaluateBagInertia({ fill: 0.72, t, walking: true, running: false, walkWeight: 0.8, stridePhase: phRad, yaw: yawRad, resting: false });
    const shY = skel.legSpan + (useUnified ? 8 : 0) + skel.torsoLen * 0.94;
    const armSpan = (skel.upperArmLen || 60) + (skel.lowerArmLen || 56);
    const swingZ = Math.cos(phRad - 0.18) * 18;
    const handleY = Math.max(92, shY - armSpan * 0.88 - 16 + Math.abs(swingZ) * 0.14);
    const sideOut = Math.max(skel.shoulderHalf + 12, skel.waistHalf + 18);
    out = {
      ...base,
      shoulderLiftL: base.shoulderLiftL - 3.6,
      chestLeanX: base.chestLeanX + 0.03,
      propGeneric: {
        id: 'shoppingBag',
        objectId: 'funda_lab',
        hand: 'left',
        localPos: [-sideOut, handleY, 10 + swingZ],
        color: '#1d2129',
        fill: 0.72,
        swayX: bagInertia.swayX,
        swayZ: bagInertia.swayZ,
        stretch: bagInertia.stretch,
        mass: bagInertia.mass,
        restFactor: 0
      },
      leftGesture: 'bagHandle',
      rightHandTarget: [skel.shoulderHalf + 14, skel.legSpan + 18, 12 - swingZ * 0.7]
    };
  } else if (preset === 'bottle') {
    const sip = 0.5 - 0.5 * Math.cos(t * 1.8);
    out = {
      ...base,
      propGeneric: {
        id: 'bottle',
        objectId: 'botella_lab',
        hand: 'right',
        localPos: [skel.shoulderHalf * (1 - sip * 0.6) + 12, skel.legSpan + skel.torsoLen * 0.50 + sip * 36, 48 - sip * 4],
        tilt: sip * 0.24,
        color: '#4ea8de',
        state: 'intact'
      },
      rightGesture: 'glass',
      leftHandTarget: [-(skel.shoulderHalf + 12), skel.legSpan + 16, 16]
    };
  } else if (preset === 'handsOnHead') {
    out = {
      ...base,
      headContactWeight: 1,
      headReach: { kind: 'temples', weight: 1 },
      expression: expr === 'happy' ? 'surprised' : expr,
      speaking: true,
      jawOpen: Math.max(jawVal, 0.45),
      viseme: 'O'
    };
  } else if (preset === 'think') {
    out = {
      ...base,
      headPitch: pitchRad + 0.09,
      headRoll: rollRad + 0.06,
      headReach: { kind: 'chin', slot: 'right', weight: 1 },
      rightHandTarget: [10, skel.legSpan + skel.torsoLen + 14, 34],
      rightHandOpts: { pose: 'pinch' }
    };
  } else if (preset === 'gesture') {
    const wave = Math.sin(t * 4.5);
    out = {
      ...base,
      chestLeanZ: 0.05,
      chestTwist: 0.12,
      leftHandTarget: [-(skel.shoulderHalf + 24) + 8 * wave, skel.legSpan + skel.torsoLen * 0.52 + 8 * Math.cos(t * 4.5), 42],
      rightHandTarget: [skel.shoulderHalf + 42 - 6 * wave, skel.legSpan + skel.torsoLen * 0.62 + 10 * wave, 62],
      leftGesture: 'open',
      rightHandOpts: { pose: 'point' }
    };
  } else if (preset === 'walk' || preset === 'sneaker') {
    const cyc = (t * 0.95) % 1, stanceRatio = 0.62;
    const legEval = (ph) => {
      const gr = ph < stanceRatio;
      const sw = gr ? 0 : (ph - stanceRatio) / (1 - stanceRatio);
      const lift = gr ? 0 : Math.pow(Math.sin(Math.PI * sw), 1.4) * 20;
      const z = gr ? (26 - (ph / stanceRatio) * 52) : (-26 + (0.5 - 0.5 * Math.cos(Math.PI * sw)) * 52);
      const roll = gr
        ? (ph < 0.15 ? -0.19 * (1 - ph / 0.15) : ph > stanceRatio - 0.16 ? 0.26 * ((ph - (stanceRatio - 0.16)) / 0.16) : 0)
        : (0.26 * (1 - sw) - 0.19 * sw);
      const gA = ankleForSole(skel, roll);
      return { gr, roll, target: [0, lift + (useUnified ? gA.lift : 0), z + (useUnified ? gA.pivot : 0)] };
    };
    const lS = legEval(cyc), rS = legEval((cyc + 0.5) % 1), phRad = cyc * Math.PI * 2;
    lS.target[0] = -skel.footSpread; rS.target[0] = skel.footSpread;
    out = {
      ...base,
      walkingBase: true,
      groundedFeet: [lS.gr, rS.gr],
      pelvisOffset: [-Math.sin(phRad) * 5.5, (useUnified ? 4 : 0) - Math.cos(phRad * 2) * 3, 0],
      pelvisTwist: Math.cos(phRad) * 0.09,
      chestTwist: -Math.cos(phRad - 0.18) * 0.12,
      chestLeanZ: 0.07,
      leftFootTarget: lS.target,
      rightFootTarget: rS.target,
      leftFootRoll: lS.roll,
      rightFootRoll: rS.roll,
      leftHandTarget: [-(skel.shoulderHalf + 14), skel.legSpan + 16, 12 + Math.cos(phRad) * 30],
      rightHandTarget: [skel.shoulderHalf + 14, skel.legSpan + 16, 12 - Math.cos(phRad) * 30]
    };
  } else if (preset === 'sit') {
    const pelY = (useUnified ? 10 : 0) - skel.legSpan * 0.46;
    out = {
      ...base,
      seatWeight: 1,
      pelvisOffset: [0, pelY, -11],
      pelvisTilt: 0.13,
      lumbarPitch: 0.15,
      leftFootTarget: [-skel.footSpread, useUnified ? g0.lift : 0, 67],
      rightFootTarget: [skel.footSpread, useUnified ? g0.lift : 0, 67],
      leftHandTarget: [-(skel.shoulderHalf + 10), skel.legSpan + pelY + 24, 52],
      rightHandTarget: [skel.shoulderHalf + 16, skel.legSpan + pelY + 42 + 10 * w, 58],
      rightGesture: 'open'
    };
  } else if (preset === 'crouch') {
    const gC = ankleForSole(skel, 0.14);
    const pelY = (useUnified ? 10 : 0) - skel.legSpan * 0.49;
    out = {
      ...base,
      seatWeight: 1,
      pelvisOffset: [0, pelY, -15],
      pelvisTilt: 0.18,
      lumbarPitch: 0.22,
      chestLeanZ: 0.11,
      leftFootRoll: 0.14,
      rightFootRoll: 0.14,
      leftFootTarget: [-skel.footSpread * 1.04, useUnified ? gC.lift : 0, 62 + (useUnified ? gC.pivot : 0)],
      rightFootTarget: [skel.footSpread * 1.04, useUnified ? gC.lift : 0, 50 + (useUnified ? gC.pivot : 0)],
      leftHandTarget: [-(skel.shoulderHalf + 12), skel.legSpan + pelY + 14, 48],
      rightHandTarget: [skel.shoulderHalf + 14, skel.legSpan + pelY + 10, 54]
    };
  } else if (preset === 'sidestep') {
    const sw = Math.sin(t * 2.6);
    const liftL = Math.max(0, sw) * 16, liftR = Math.max(0, -sw) * 16;
    out = {
      ...base,
      groundedFeet: [liftL < 1, liftR < 1],
      pelvisOffset: [-sw * 14, useUnified ? 7 : 0, 0],
      chestLeanX: sw * 0.05,
      leftFootTarget: [-skel.footSpread - Math.max(0, sw) * 24, (useUnified ? g0.lift : 0) + liftL, 4 * sw],
      rightFootTarget: [skel.footSpread + Math.max(0, -sw) * 24, (useUnified ? g0.lift : 0) + liftR, -4 * sw]
    };
  } else if (['typePhone', 'celebrate', 'facepalm', 'panic', 'hug', 'clap', 'drink'].includes(preset)) {
    const perf = evaluateUnifiedPerformance(entry.spec, entry.idx, { action: preset, upperAction: preset, expression: expr, elapsed: t % 3, cueElapsed: t % 3, cueDuration: 3 }, t, skel, null, DEMO_PERF);
    const b = perf.body, pY = (useUnified ? 8 : 0) + b.pelvisY;
    const ph = perf.hands(0, pY, { left: 0, right: 0.5 });
    out = {
      ...base,
      pelvisOffset: [b.pelvisX, pY, 0],
      pelvisTilt: b.pelvisTilt,
      lumbarPitch: b.lumbar,
      chestLeanZ: b.chest,
      chestLeanX: b.lateral,
      shoulderLiftL: b.shoulderL,
      shoulderLiftR: b.shoulderR,
      torsoSquash: b.squash,
      headYaw: hyawRad + (preset === 'panic' ? Math.sin(t * 8.5) * 0.22 : 0),
      headPitch: pitchRad + b.headPitch + (preset === 'typePhone' ? 0.14 : 0),
      headRoll: rollRad + b.headRoll,
      leftHandTarget: ph.left.v,
      rightHandTarget: ph.right.v,
      leftGesture: ph.left.hand,
      rightGesture: ph.right.hand,
      leftHandOpts: { pose: ph.left.hand },
      rightHandOpts: { pose: ph.right.hand }
    };
    if (preset === 'facepalm') {
      out.facepalmContact = { slot: 'right', weight: 1 };
    } else if (preset === 'typePhone') {
      out.propPhone = { hand: 'left', localPos: [-skel.shoulderHalf * 0.36, skel.legSpan + pY + skel.torsoLen * 0.48, 50], tilt: 0.18 };
      out.gazeY = 2.4;
    } else if (preset === 'drink') {
      const sip = 0.5 + 0.5 * Math.sin(t * 2.2);
      out.propGlass = { hand: 'right', localPos: [skel.shoulderHalf * 0.65 * (1 - sip) + 12 * sip, skel.legSpan + pY + skel.torsoLen * 0.50 + sip * 40, 50 - sip * 6], tilt: sip * 0.18 };
    }
  } else if (['jump', 'kneel', 'dance', 'lie', 'rideMoto', 'rideCar'].includes(preset)) {
    const actName = preset.startsWith('ride') ? 'ride' : preset;
    const perf = evaluateUnifiedPerformance(entry.spec, entry.idx, { action: actName, upperAction: actName, expression: expr, elapsed: t % 3, cueElapsed: t % 3, cueDuration: 3 }, t, skel, null, DEMO_PERF);
    const b = perf.body, pY = (useUnified ? 8 : 0) + b.pelvisY;
    const ph = perf.hands(0, pY, { left: 0, right: 0.5 });
    out = {
      ...base,
      pelvisOffset: [b.pelvisX, pY, 0],
      pelvisTilt: b.pelvisTilt, lumbarPitch: b.lumbar, chestLeanZ: b.chest, chestLeanX: b.lateral,
      shoulderLiftL: b.shoulderL, shoulderLiftR: b.shoulderR, torsoSquash: b.squash,
      headPitch: pitchRad + b.headPitch, headRoll: rollRad + b.headRoll,
      leftHandTarget: ph.left.v, rightHandTarget: ph.right.v,
      leftGesture: ph.left.hand, rightGesture: ph.right.hand,
      leftHandOpts: { pose: ph.left.hand }, rightHandOpts: { pose: ph.right.hand }
    };
    if (preset === 'jump') {
      const ju = (t * 0.95) % 1;
      if (ju >= 0.22 && ju < 0.78) {
        const arc = Math.sin(Math.PI * ((ju - 0.22) / 0.56));
        out.airborne = true; out.groundedFeet = [false, false]; out.pelvisOffset = [0, 58 * arc, 0];
        out.leftFootTarget = [-skel.footSpread, g0.lift + 34 * arc, 16 * arc];
        out.rightFootTarget = [skel.footSpread, g0.lift + 28 * arc, -14 * arc];
      }
    } else if (preset === 'kneel') {
      const gToe = ankleForSole(skel, 0.24);
      out.seatWeight = 1; out.pelvisOffset = [0, 10 - skel.legSpan * 0.48, -8];
      out.leftFootTarget = [-skel.footSpread, g0.lift, 48];
      out.rightFootTarget = [skel.footSpread, gToe.lift, -48 + gToe.pivot];
    } else if (preset === 'lie') {
      out.bodyPitch = -Math.PI * 0.48; out.groundedFeet = [false, false]; out.seatWeight = 1;
      out.pelvisOffset = [0, -(skel.footY - skel.hipY - 26), 0];
      out.leftFootTarget = [-skel.footSpread, 0, 0]; out.rightFootTarget = [skel.footSpread, 0, 0];
    } else if (preset === 'dance') {
      const dp = t * 5.4, bounce = Math.abs(Math.sin(dp));
      out.pelvisOffset = [Math.sin(dp * 0.5) * 10, 8 - 12 * (1 - bounce), 0];
      out.leftFootTarget = [-skel.footSpread * 1.18, g0.lift + Math.max(0, Math.sin(dp)) * 8, 0];
      out.rightFootTarget = [skel.footSpread * 1.18, g0.lift + Math.max(0, -Math.sin(dp)) * 8, 0];
    } else if (preset === 'rideMoto' || preset === 'rideCar') {
      const isCar = preset === 'rideCar', steer = Math.sin(t * 2.2) * 6;
      out.seatWeight = 1; out.groundedFeet = [false, false];
      out.kneeFlare = isCar ? 0.18 : 0.62;
      out.chestLeanZ = isCar ? 0.06 : 0.24;
      out.pelvisOffset = [0, 8 - skel.legSpan * (isCar ? 0.44 : 0.34), isCar ? -14 : -10];
      out.leftFootTarget = isCar ? [-skel.footSpread * 0.85, 18, 74] : [-skel.footSpread * 1.95, 28, 16];
      out.rightFootTarget = isCar ? [skel.footSpread * 0.85, 18, 74] : [skel.footSpread * 1.95, 28, 16];
      out.leftHandTarget = [-(skel.shoulderHalf + (isCar ? 2 : 16)), skel.legSpan + out.pelvisOffset[1] + skel.torsoLen * (isCar ? 0.54 : 0.60) + steer * 0.5, (isCar ? 56 : 62) - steer];
      out.rightHandTarget = [skel.shoulderHalf + (isCar ? 2 : 16), skel.legSpan + out.pelvisOffset[1] + skel.torsoLen * (isCar ? 0.54 : 0.60) - steer * 0.5, (isCar ? 56 : 62) + steer];
      out.leftGesture = 'handlebar'; out.rightGesture = 'handlebar';
      out.leftHandOpts = { pose: 'handlebar' }; out.rightHandOpts = { pose: 'handlebar' };
      out.vehicleMount = { type: isCar ? 'car' : 'motorcycle', steer };
    }
  } else if (['punch', 'uppercut', 'kick', 'block', 'aim', 'dash', 'powerUp'].includes(preset)) {
    const perf = evaluateUnifiedPerformance(entry.spec, entry.idx, { action: preset, upperAction: preset, expression: expr, elapsed: t % 3, cueElapsed: t % 3, cueDuration: 3 }, t, skel, null, DEMO_PERF);
    const b = perf.body, pY = (useUnified ? 8 : 0) + b.pelvisY;
    const ph = perf.hands(0, pY, { left: 0, right: 0.5 });
    out = {
      ...base,
      pelvisOffset: [b.pelvisX, pY, 0],
      pelvisTilt: b.pelvisTilt, lumbarPitch: b.lumbar, chestLeanZ: b.chest + (preset === 'dash' ? 0.35 : 0), chestLeanX: b.lateral,
      chestTwist: preset === 'punch' || preset === 'uppercut' ? 0.24 : preset === 'aim' ? -0.16 : 0,
      shoulderLiftL: b.shoulderL, shoulderLiftR: b.shoulderR, torsoSquash: b.squash,
      headPitch: pitchRad + b.headPitch, headRoll: rollRad + b.headRoll,
      leftHandTarget: ph.left.v, rightHandTarget: ph.right.v,
      leftGesture: ph.left.hand, rightGesture: ph.right.hand,
      leftHandOpts: { pose: ph.left.hand }, rightHandOpts: { pose: ph.right.hand }
    };
    if (preset === 'kick') {
      const k = Math.sin(Math.PI * Math.min(1, Math.max(0, ((t * 2.0) % 1) / 0.72)));
      out.groundedFeet = [true, k < 0.1]; out.pelvisOffset = [-10 * k, 4, 0];
      out.leftFootTarget = [-skel.footSpread, g0.lift, 0];
      out.rightFootTarget = [skel.footSpread + 12 * k, g0.lift + skel.legSpan * 0.64 * k, 86 * k];
    } else if (preset === 'dash') {
      const gToe = ankleForSole(skel, 0.24);
      out.pelvisOffset = [0, -14, 0];
      out.leftFootTarget = [-skel.footSpread, g0.lift, 46];
      out.rightFootTarget = [skel.footSpread, gToe.lift, -48 + gToe.pivot];
    } else if (preset === 'powerUp' || preset === 'block') {
      out.pelvisOffset = [0, -8, 0];
      out.leftFootTarget = [-skel.footSpread * 1.38, g0.lift, 14];
      out.rightFootTarget = [skel.footSpread * 1.38, g0.lift, -14];
      if (preset === 'powerUp') { out.speaking = true; out.jawOpen = Math.max(jawVal, 0.62); out.viseme = 'A'; }
    } else if (preset === 'aim') {
      out.propGeneric = { id: 'gun', hand: 'left', localPos: [-(skel.shoulderHalf * 0.65), skel.legSpan + pY + skel.torsoLen * 0.60, 76], tilt: 0 };
    }
  } else if (preset === 'elastic') {
    out = {
      ...base,
      expression: 'surprised',
      speaking: true,
      jawOpen: Math.max(jawVal, 0.48),
      viseme: 'O'
    };
  } else if (preset === 'impossible') {
    out = {
      ...base,
      headYaw: hyawRad + 0.30 * w,
      headPitch: pitchRad - 0.14 * w,
      rightHandTarget: [52 - 44 * w, skel.legSpan + 26 + 160 * w, 56 - 240 * w],
      rightHandOpts: { pose: 'open' }
    };
  }

  // Optional Anime V1 kinematics (deterministic anticipation -> attack -> hold -> settle + scapular thrust)
  if (useAnimeV1 || ['punch', 'uppercut', 'kick', 'dash', 'powerUp'].includes(preset)) {
    const animeAction = preset === 'elastic' ? 'shock' : preset;
    const animeState = evaluateAnimeV1(entry.spec, { action: animeAction, upperAction: animeAction, elapsed: (t % 1.4) }, t, skel, { enabled: true, intensity: 1.0, elasticity: useAnimeV1, clavicleCoupling: true }, false);
    if (animeState?.active && useAnimeV1) {
      out.chestTwist = (out.chestTwist || 0) + animeState.chestTwist;
      out.chestLeanZ = (out.chestLeanZ || 0) + animeState.chestLeanZ;
      out.pelvisTwist = (out.pelvisTwist || 0) + animeState.pelvisTwist;
      out.lumbarPitch = (out.lumbarPitch || 0) + animeState.lumbarPitch;
      if (animeState.clavicleThrustL) out.clavicleThrustL = animeState.clavicleThrustL;
      if (animeState.clavicleThrustR) out.clavicleThrustR = animeState.clavicleThrustR;
      out._animeState = animeState;
    }
  }

  return out;
}

let activePrintAsset = '';
async function ensurePrintLoaded(assetId) {
  if (!assetId) return;
  try {
    await prepareArt({
      duration: 10,
      characters: [rigs.joan.spec],
      metadata: { m2Art: [{ id: 'lab_print', mode: 'shirt', asset: assetId, actor: 0, width: 0.34, x: 0, y: -0.02, start: 0, end: 10 }] }
    });
    if ($('optPrint')?.value === assetId) drawFrame(playing ? (performance.now() - tStart) / 1000 : 0);
  } catch { /* ignore offline asset error */ }
}

function drawFrame(t = 0) {
  const actorId = $('actor').value;
  const preset = $('preset').value;
  const expr = $('expr').value;
  const headMode = $('headMode') ? $('headMode').value : 'calibrated';
  const visProfile = $('visualProfile') ? $('visualProfile').value : 'cartoon9';
  const useUnified = $('optUnified') ? $('optUnified').checked : true;
  const useGpu = $('optGpu') ? $('optGpu').checked : true;
  const useLight = $('optLight') ? $('optLight').checked : false;
  const useUrban = $('optUrban') ? $('optUrban').checked : false;
  const urbanRoom = $('urbanRoom') ? +$('urbanRoom').value : 1;
  const sliderElastic = $('elasticVal') ? +$('elasticVal').value : 0;
  const printAsset = $('optPrint') ? $('optPrint').value : '';
  const yawDeg = +$('yaw').value, hyawDeg = +$('hyaw').value, pitchDeg = +$('pitch').value, rollDeg = +$('roll').value;
  const jawVal = +$('jaw').value;
  const blinkVal = $('blink') ? +$('blink').value : 0;
  const gazeVal = $('gazeX') ? +$('gazeX').value : 0;
  $('vYaw').textContent = yawDeg + '°';
  $('vHYaw').textContent = hyawDeg + '°';
  $('vPitch').textContent = pitchDeg + '°';
  $('vRoll').textContent = rollDeg + '°';
  $('vJaw').textContent = jawVal.toFixed(2);
  if ($('vBlink')) $('vBlink').textContent = blinkVal.toFixed(2);
  if ($('vGaze')) $('vGaze').textContent = gazeVal.toFixed(1);
  if ($('vUrbanRoom')) $('vUrbanRoom').textContent = urbanRoom.toFixed(2);
  $('refWrap').hidden = !$('cmp').checked;

  const entry = getActiveRigEntry(actorId, useUrban, urbanRoom);
  const [eMin, eMax] = elasticBoundsForSpec(entry.spec);
  const pulseElastic = preset === 'elastic'
    ? sampleCartoonElasticity({ cues: [{ actor: '*', start: 0, duration: 1.6, strength: 1 }] }, entry.spec.id, t % 1.8, entry.spec)
    : 0;
  const isHeadClose = preset === 'head';
  const isSneakerClose = preset === 'sneaker';
  const effYawRad = (isSneakerClose && yawDeg === 0 ? 90 : yawDeg) * Math.PI / 180;
  const pose = buildPose(preset, effYawRad, hyawDeg * Math.PI / 180, pitchDeg * Math.PI / 180, rollDeg * Math.PI / 180, jawVal, expr, t, { blink: blinkVal, gazeX: gazeVal, actorId });
  const animeElastic = pose._animeState?.elasticityD || 0;
  const elasticD = Math.max(eMin, Math.min(eMax, sliderElastic + pulseElastic + animeElastic));
  if ($('vElastic')) $('vElastic').textContent = elasticD.toFixed(2);

  const activeRig = Math.abs(elasticD) > 1e-5 ? deformCartoonRig(entry.rig, elasticD, entry.spec) : entry.rig;
  const debug = {
    proxy: $('dbgProxy').checked,
    bones: $('dbgBones').checked,
    landmarks: $('dbgLandmarks').checked,
    normals: $('dbgNormals').checked,
    depth: $('dbgDepth').checked
  };

  if ($('artCaption')) {
    const modeLabel = visProfile === 'anime' ? 'ANIME 3D + CUELLO CONTINUO' : visProfile === 'classic' ? 'CLÁSICO V3 CALIBRADO' : 'CARTOON9' + (useGpu ? ' · GPU' : ' · CPU');
    $('artCaption').textContent = `B · RIG 3D UNIFICADO → ${modeLabel}${useUrban ? ' + URBANO' : ''}`;
  }

  const t0 = performance.now();
  const camOpts = isHeadClose
    ? { originX: 320, originY: 790, scale: 1.55, perspective: 0.00024 }
    : isSneakerClose
      ? { originX: 320, originY: 396, scale: 2.05, perspective: 0.00016 }
      : { originX: 320, originY: 410, scale: 0.80, perspective: 0.00020 };
  const solved = solveBodyRig3D(activeRig, pose, camOpts);
  if (useLight) {
    solved.sceneLighting = LAB_SCENE_LIGHTING;
    solved.evalHead.sceneLighting = LAB_SCENE_LIGHTING;
    for (const h of Object.values(solved.hands)) h.sceneLighting = LAB_SCENE_LIGHTING;
  }

  const c = $('art').getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#efe2c8'; c.fillRect(0, 0, 640, 440);
  if (!isHeadClose) {
    c.fillStyle = '#cf936c'; c.fillRect(0, isSneakerClose ? 396 : 360, 640, 80);
    if (!isSneakerClose) {
      c.beginPath(); c.ellipse(320, 412, 76, 12, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(40,22,42,.22)'; c.fill();
    }
  }
  const renderOpts = {
    headMode,
    handMode: 'rig3d',
    organicSurface: useUnified,
    performanceSurface: useUnified,
    joinedSurface: useUnified,
    visualVersion: visProfile === 'classic' ? 'classic' : 'cartoon9',
    visualBackend: useGpu ? 'gpu' : 'cpu',
    animeVisualProfile: visProfile === 'anime' ? 'anime' : null
  };
  const printList = printAsset
    ? [{ id: 'lab_print', mode: 'shirt', asset: printAsset, actor: 0, width: useUrban ? 0.31 : 0.44, x: 0, y: -0.03, start: 0, end: 10 }]
    : null;
  withPrints(printList, 1, 0, () => renderBodyRig3D(c, solved, debug, renderOpts));
  const dt = performance.now() - t0;

  if ($('cmp').checked) {
    const r = $('ref').getContext('2d');
    r.setTransform(1, 0, 0, 1, 0, 0);
    r.fillStyle = '#efe2c8'; r.fillRect(0, 0, 640, 440);
    if (!isHeadClose) {
      r.fillStyle = '#cf936c'; r.fillRect(0, isSneakerClose ? 396 : 360, 640, 80);
    }
    const totalYaw = effYawRad + hyawDeg * Math.PI / 180;
    const signedYaw = Math.atan2(Math.sin(totalYaw), Math.cos(totalYaw));
    r.save();
    if (isHeadClose) {
      r.translate(320, 232);
      r.scale(1.55, 1.55);
      r.translate(-160, -(entry.skel.footY - solved.bones3D.headCenter.y));
    } else if (isSneakerClose) {
      r.translate(320, 396);
      r.scale(2.05, 2.05);
      r.translate(-160, -entry.skel.footY);
    } else {
      r.translate(320, 410);
      r.scale(0.80, 0.80);
      r.translate(-160, -entry.skel.footY);
    }
    model(r, { ...rigs[actorId].spec, renderEngine: 'v3' }, entry.idx)(t, 1, false, {
      renderEngine: 'v3',
      relYaw: signedYaw,
      expression: expr,
      speaking: jawVal > 0.1,
      mouth: jawVal > 0.05 ? jawVal : null,
      elapsed: t
    });
    r.restore();
  }

  const visLm = Object.values(solved.evalHead.landmarks).filter((l) => l.visible).length;
  const totLm = Object.keys(solved.evalHead.landmarks).length;
  const soleErr = (solved.telemetry.balance?.feet || []).filter((f) => f.grounded).reduce((m, f) => Math.max(m, Math.abs(f.min)), 0);
  const gm = solved.telemetry.garmentMesh?.lower;
  const gmTxt = gm ? ` · Malla: ${gm.vertices}v/${gm.triangles}t (col=${gm.collapsed})` : '';
  const headInfo = solved.telemetry.animeHead
    ? ` · Anime 3D (locks=${solved.telemetry.animeHead.locks ?? 34}${solved.telemetry.neckJoin ? ', cuello unido' : ''})`
    : solved.telemetry.cartoon9Head
      ? ` · Cartoon9 (${solved.telemetry.cartoon9Head.backend})`
      : '';
  const urbanInfo = solved.telemetry.urban ? ` · Urbano ${solved.telemetry.urban.triangles}t` : '';
  const elInfo = Math.abs(elasticD) > 1e-5 ? ` · Elast=${elasticD.toFixed(2)} (vol=1.000)` : '';
  const shortInfo = solved.telemetry.art4?.shortsCuffTrimmed ? ` · Shorts trim=${solved.telemetry.art4.shortsCuffTrimmed}` : '';
  $('log').textContent =
    `${dt.toFixed(1)} ms · Suela Δ: ${soleErr.toFixed(4)} px · Brazo err 3D: ${solved.telemetry.maxArmLenError3D.toFixed(4)} px` +
    gmTxt + headInfo + urbanInfo + shortInfo + elInfo + ` · Landmarks: ${visLm}/${totLm}`;
  return solved;
}

let playing = false, raf = 0, tStart = 0;
function stop() { playing = false; cancelAnimationFrame(raf); $('play').textContent = 'Reproducir 24 fps'; }
function loop(now) {
  if (!playing) return;
  const t = (now - tStart) / 1000;
  const preset = $('preset').value;
  if (preset === 'head') {
    const deg = ((t * 60) % 360) - 180;
    $('yaw').value = Math.round(deg);
    $('jaw').value = (Math.max(0, Math.sin(t * 7)) * 0.72).toFixed(2);
  }
  drawFrame(t);
  raf = requestAnimationFrame(loop);
}
$('play').onclick = () => {
  if (playing) return stop();
  playing = true; tStart = performance.now(); $('play').textContent = 'Pausa';
  raf = requestAnimationFrame(loop);
};
$('clean').onclick = () => {
  for (const id of ['dbgProxy', 'dbgBones', 'dbgLandmarks', 'dbgNormals', 'dbgDepth', 'cmp']) $(id).checked = false;
  drawFrame();
};
if ($('actor')) {
  $('actor').addEventListener('change', () => {
    if ($('visualProfile')) {
      $('visualProfile').value = $('actor').value === 'kenji_anime' ? 'anime' : 'cartoon9';
    }
  });
}
if ($('optPrint')) {
  $('optPrint').addEventListener('change', () => {
    activePrintAsset = $('optPrint').value;
    ensurePrintLoaded(activePrintAsset);
  });
}
for (const el of document.querySelectorAll('select,input')) el.addEventListener('input', () => { stop(); drawFrame(); });

window.rig3dLab = { drawFrame, rigs, buildPose, solveBodyRig3D, renderBodyRig3D };
drawFrame(0);
