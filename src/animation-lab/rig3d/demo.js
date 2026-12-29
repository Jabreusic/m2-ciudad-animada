import { Vector3 as V, Quaternion as Q } from '../../../vendor/three.module.js';
import { model } from '../../characters.js';
import { computeSkeleton } from '../../character-v3.js';
import { createBodyRig3D, solveBodyRig3D, renderBodyRig3D, ankleForSole } from './body-rig.js';
import { evaluateUnifiedPerformance } from './performance-channels.js';
import { resolvePerformanceConfig } from '../../performance-engine/config.js';
const DEMO_PERF = resolvePerformanceConfig(null, { enabled: true });

const $ = (id) => document.getElementById(id);
const cap = await (await fetch('demos/animation-lab/cap03.json')).json();

const rigs = {};
for (const [idx, spec] of cap.characters.entries()) {
  rigs[spec.id] = { idx, spec, skel: computeSkeleton(spec, idx), rig: createBodyRig3D(spec, idx) };
}

const FLAT_PLATE = { thumb: [0, 1.15, -0.15, -0.2], index: [0, 0, 0, 0], middle: [0, 0, 0, 0], ring: [0, 0, 0, 0], pinky: [0, 0, 0, 0] };

function buildPose(preset, yawRad, hyawRad, pitchRad, rollRad, jawVal, expr, t = 0, extra = {}) {
  const actorId = extra.actorId || ($('actor') ? $('actor').value : 'joan');
  const skel = (rigs[actorId] || rigs.joan).skel;
  const useAnatomy = extra.anatomy ?? ($('optAnatomy') ? $('optAnatomy').checked : true);
  const useUnified = extra.unified ?? ($('optUnified') ? $('optUnified').checked : true);
  const useNatural = extra.natural ?? ($('optNatural') ? $('optNatural').checked : true);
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

  if (preset === 'toast') {
    const bob = Math.sin(t * 2.4) * 12;
    return {
      ...base,
      propGlass: { hand: 'right', localPos: [skel.shoulderHalf + 12, skel.legSpan + skel.torsoLen * 0.54 + bob, 60], tilt: 0.12 * Math.sin(t * 2.4) },
      leftHandTarget: [-(skel.shoulderHalf + 14), skel.legSpan + 16, 18],
      leftGesture: 'relaxed'
    };
  }
  if (preset === 'phone') {
    return {
      ...base,
      headPitch: pitchRad + 0.12,
      gazeY: 2.0,
      propPhone: { hand: 'right', localPos: [skel.shoulderHalf + 8, skel.legSpan + skel.torsoLen * 0.56 + 10 * w, 58] },
      leftHandTarget: [-(skel.shoulderHalf + 12), skel.legSpan + 16, 18]
    };
  }
  if (preset === 'plate') {
    const q = new Q().setFromAxisAngle(new V(0, 1, 0), yawRad + Math.PI + 0.22).multiply(new Q().setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2));
    return {
      ...base,
      propPlate: { hand: 'right', localPos: [skel.shoulderHalf + 22, skel.legSpan + skel.torsoLen * 0.54 + 10 * w, 64], radius: 26 },
      rightHandOpts: { pose: FLAT_PLATE, frameQuat: q }
    };
  }
  if (preset === 'gesture') {
    const wave = Math.sin(t * 4.5);
    return {
      ...base,
      chestLeanZ: 0.05,
      chestTwist: 0.12,
      leftHandTarget: [-(skel.shoulderHalf + 24) + 8 * wave, skel.legSpan + skel.torsoLen * 0.52 + 8 * Math.cos(t * 4.5), 42],
      rightHandTarget: [skel.shoulderHalf + 42 - 6 * wave, skel.legSpan + skel.torsoLen * 0.62 + 10 * wave, 62],
      leftGesture: 'open',
      rightHandOpts: { pose: 'point' }
    };
  }
  if (preset === 'walk' || preset === 'sneaker') {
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
    return {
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
  }
  if (preset === 'sit') {
    const pelY = (useUnified ? 10 : 0) - skel.legSpan * 0.46;
    return {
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
  }
  if (preset === 'crouch') {
    const gC = ankleForSole(skel, 0.14);
    const pelY = (useUnified ? 10 : 0) - skel.legSpan * 0.49;
    return {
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
  }
  if (preset === 'sidestep') {
    const sw = Math.sin(t * 2.6);
    const liftL = Math.max(0, sw) * 16, liftR = Math.max(0, -sw) * 16;
    return {
      ...base,
      groundedFeet: [liftL < 1, liftR < 1],
      pelvisOffset: [-sw * 14, useUnified ? 7 : 0, 0],
      chestLeanX: sw * 0.05,
      leftFootTarget: [-skel.footSpread - Math.max(0, sw) * 24, (useUnified ? g0.lift : 0) + liftL, 4 * sw],
      rightFootTarget: [skel.footSpread + Math.max(0, -sw) * 24, (useUnified ? g0.lift : 0) + liftR, -4 * sw]
    };
  }
  if (['typePhone', 'celebrate', 'facepalm', 'panic', 'hug', 'clap', 'drink'].includes(preset)) {
    const entry = rigs[actorId] || rigs.joan;
    const perf = evaluateUnifiedPerformance(entry.spec, entry.idx, { action: preset, upperAction: preset, expression: expr, elapsed: t % 3, cueElapsed: t % 3, cueDuration: 3 }, t, skel, null, DEMO_PERF);
    const b = perf.body, pY = (useUnified ? 8 : 0) + b.pelvisY;
    const ph = perf.hands(0, pY, { left: 0, right: 0.5 });
    const out = {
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
    if (preset === 'typePhone') {
      out.propPhone = { hand: 'left', localPos: [-skel.shoulderHalf * 0.36, skel.legSpan + pY + skel.torsoLen * 0.48, 50], tilt: 0.18 };
      out.gazeY = 2.4;
    } else if (preset === 'drink') {
      const sip = 0.5 + 0.5 * Math.sin(t * 2.2);
      out.propGlass = { hand: 'right', localPos: [skel.shoulderHalf * 0.65 * (1 - sip) + 12 * sip, skel.legSpan + pY + skel.torsoLen * 0.50 + sip * 40, 50 - sip * 6], tilt: sip * 0.18 };
    }
    return out;
  }
  if (['jump', 'kneel', 'dance', 'lie', 'rideMoto', 'rideCar'].includes(preset)) {
    const entry = rigs[actorId] || rigs.joan;
    const actName = preset.startsWith('ride') ? 'ride' : preset;
    const perf = evaluateUnifiedPerformance(entry.spec, entry.idx, { action: actName, upperAction: actName, expression: expr, elapsed: t % 3, cueElapsed: t % 3, cueDuration: 3 }, t, skel, null, DEMO_PERF);
    const b = perf.body, pY = (useUnified ? 8 : 0) + b.pelvisY;
    const ph = perf.hands(0, pY, { left: 0, right: 0.5 });
    const out = {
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
    return out;
  }
  if (['punch', 'kick', 'block', 'aim', 'dash', 'powerUp'].includes(preset)) {
    const entry = rigs[actorId] || rigs.joan;
    const perf = evaluateUnifiedPerformance(entry.spec, entry.idx, { action: preset, upperAction: preset, expression: expr, elapsed: t % 3, cueElapsed: t % 3, cueDuration: 3 }, t, skel, null, DEMO_PERF);
    const b = perf.body, pY = (useUnified ? 8 : 0) + b.pelvisY;
    const ph = perf.hands(0, pY, { left: 0, right: 0.5 });
    const out = {
      ...base,
      pelvisOffset: [b.pelvisX, pY, 0],
      pelvisTilt: b.pelvisTilt, lumbarPitch: b.lumbar, chestLeanZ: b.chest + (preset === 'dash' ? 0.35 : 0), chestLeanX: b.lateral,
      chestTwist: preset === 'punch' ? 0.24 : preset === 'aim' ? -0.16 : 0,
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
      if (preset === 'powerUp') { out.speaking = true; out.jawOpen = 0.62; out.viseme = 'A'; }
    } else if (preset === 'aim') {
      out.propGeneric = { id: 'gun', hand: 'left', localPos: [-(skel.shoulderHalf * 0.65), skel.legSpan + pY + skel.torsoLen * 0.60, 76], tilt: 0 };
    }
    return out;
  }
  if (preset === 'impossible') {
    return {
      ...base,
      headYaw: hyawRad + 0.30 * w,
      headPitch: pitchRad - 0.14 * w,
      rightHandTarget: [52 - 44 * w, skel.legSpan + 26 + 160 * w, 56 - 240 * w],
      rightHandOpts: { pose: 'open' }
    };
  }
  return base;
}

function drawFrame(t = 0) {
  const actorId = $('actor').value;
  const preset = $('preset').value;
  const expr = $('expr').value;
  const headMode = $('headMode') ? $('headMode').value : 'calibrated';
  const useUnified = $('optUnified') ? $('optUnified').checked : true;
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
  $('refWrap').hidden = !$('cmp').checked;

  const entry = rigs[actorId];
  const isHeadClose = preset === 'head';
  const isSneakerClose = preset === 'sneaker';
  const effYawRad = (isSneakerClose && yawDeg === 0 ? 90 : yawDeg) * Math.PI / 180;
  const pose = buildPose(preset, effYawRad, hyawDeg * Math.PI / 180, pitchDeg * Math.PI / 180, rollDeg * Math.PI / 180, jawVal, expr, t, { blink: blinkVal, gazeX: gazeVal, actorId });
  const debug = {
    proxy: $('dbgProxy').checked,
    bones: $('dbgBones').checked,
    landmarks: $('dbgLandmarks').checked,
    normals: $('dbgNormals').checked,
    depth: $('dbgDepth').checked
  };

  const t0 = performance.now();
  const camOpts = isHeadClose
    ? { originX: 320, originY: 790, scale: 1.55, perspective: 0.00024 }
    : isSneakerClose
      ? { originX: 320, originY: 396, scale: 2.05, perspective: 0.00016 }
      : { originX: 320, originY: 410, scale: 0.80, perspective: 0.00020 };
  const solved = solveBodyRig3D(entry.rig, pose, camOpts);

  const c = $('art').getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#efe2c8'; c.fillRect(0, 0, 640, 440);
  if (!isHeadClose) {
    c.fillStyle = '#cf936c'; c.fillRect(0, isSneakerClose ? 396 : 360, 640, 80);
    if (!isSneakerClose) {
      c.beginPath(); c.ellipse(320, 412, 76, 12, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(40,22,42,.22)'; c.fill();
    }
  }
  renderBodyRig3D(c, solved, debug, {
    headMode,
    handMode: 'rig3d',
    organicSurface: useUnified,
    performanceSurface: useUnified,
    joinedSurface: useUnified
  });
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
    model(r, { ...entry.spec, renderEngine: 'v3' }, entry.idx)(t, 1, false, {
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
  const gmTxt = gm ? ` · Malla: ${gm.vertices}v/${gm.triangles}t (col=${gm.collapsed}, minR=${gm.minAreaRatio.toFixed(2)})` : '';
  $('log').textContent =
    `${dt.toFixed(1)} ms · Suela Δ: ${soleErr.toFixed(4)} px · Brazo err 3D: ${solved.telemetry.maxArmLenError3D.toFixed(4)} px` +
    gmTxt + ` · Landmarks: ${visLm}/${totLm}`;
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
for (const el of document.querySelectorAll('select,input')) el.addEventListener('input', () => { stop(); drawFrame(); });

window.rig3dLab = { drawFrame, rigs, buildPose, solveBodyRig3D, renderBodyRig3D };
drawFrame(0);
