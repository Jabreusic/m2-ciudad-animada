import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize } from '../src/project.js';
import { direction } from '../src/story.js';
import { computeSkeleton, sampleTextViseme, v3CastPresets } from '../src/character-v3.js';
import { createDubbing } from '../src/dubbing.js';
import { createBodyRig3D, solveBodyRig3D, ankleForSole } from '../src/animation-lab/rig3d/body-rig.js';
import { createUnifiedActorRenderer, resolvePersistentMood, UNIFIED_RIG_ID } from '../src/animation-lab/rig3d/unified-renderer.js';
import { evaluateUnifiedPerformance } from '../src/animation-lab/rig3d/performance-channels.js';
import { resolvePerformanceConfig } from '../src/performance-engine/config.js';
import { sampleContinuity } from '../src/animation-lab/rig3d/continuity.js';
import { resolveActorProfile } from '../src/animation-lab/rig3d/acting-director.js';

const cap = JSON.parse(readFileSync(new URL('../demos/animation-lab/cap03.json', import.meta.url)));
const joanSpec = cap.characters.find((c) => c.id === 'joan');
const ciwaSpec = { ...v3CastPresets.ciwa, id: 'ciwa' };

test('IK anatómico sin memoria previa evita saltos bruscos (tembelekes) al rozar el torso', () => {
  const rig = createBodyRig3D(joanSpec, 0);
  const s = rig.skel;
  const g0 = ankleForSole(s, 0);
  let prevElbow = null;
  let maxElbowStep = 0;

  // Sweep right hand smoothly across the ribcage boundary and down past 60% drop (60 frames at 24fps) with NO anatomy.previous!
  for (let i = 0; i < 60; i++) {
    const u = i / 59;
    const x = s.shoulderHalf * (0.95 + 0.55 * Math.sin(Math.PI * u));
    const y = s.legSpan + s.torsoLen * (0.12 + 0.68 * Math.sin(Math.PI * u));
    const z = 14 + 48 * Math.sin(Math.PI * u);
    const solved = solveBodyRig3D(rig, {
      baseV2: true, wardrobeV4: true, anatomy: { dt: 1 / 24 },
      groundedFeet: [true, true],
      leftFootTarget: [-s.footSpread, g0.lift, 0],
      rightFootTarget: [s.footSpread, g0.lift, 0],
      rightHandTarget: [x, y, z]
    }, {});
    assert.ok(solved.telemetry.maxArmLenError3D < 1e-6);
    assert.ok(solved.arms.right.torsoGap3D >= -0.05);
    if (prevElbow) {
      maxElbowStep = Math.max(maxElbowStep, solved.arms.right.elbow.distanceTo(prevElbow));
    }
    prevElbow = solved.arms.right.elbow.clone();
  }
  assert.ok(maxElbowStep < 14, `Expected smooth elbow trajectory without branch-pop, got max step ${maxElbowStep.toFixed(2)}px`);
});

test('balancePass suaviza la transición de seatWeight sin salto al cruzar 0.15', () => {
  const rig = createBodyRig3D(joanSpec, 0);
  const s = rig.skel;
  const g0 = ankleForSole(s, 0);
  let prevPelvis = null;
  let maxStep = 0;
  for (let i = 0; i <= 30; i++) {
    const seatWeight = i / 30 * 0.4;
    const solved = solveBodyRig3D(rig, {
      baseV2: true, wardrobeV4: true, anatomy: { dt: 1 / 24 },
      groundedFeet: [true, true], seatWeight,
      pelvisOffset: [16, -s.legSpan * 0.46 * seatWeight, -11 * seatWeight],
      leftFootTarget: [-s.footSpread, g0.lift, 67 * seatWeight],
      rightFootTarget: [s.footSpread, g0.lift, 67 * seatWeight]
    }, {});
    if (prevPelvis) {
      maxStep = Math.max(maxStep, solved.bones3D.pelvis.distanceTo(prevPelvis));
    }
    prevPelvis = solved.bones3D.pelvis.clone();
  }
  assert.ok(maxStep < 4.0, `Expected smooth pelvis transition across seatWeight=0.15, got max step ${maxStep.toFixed(2)}px`);

  // Smooth 2-foot -> 1-foot weight transfer: micro-lifting one foot by 0.03..18px must never slam pelvis 20-48px
  let prevLiftPelvis = null;
  let maxLiftStep = 0;
  for (let i = 0; i <= 24; i++) {
    const lift = i === 0 ? 0 : 0.03 + (i / 24) * 18;
    const solved = solveBodyRig3D(rig, {
      baseV2: true, wardrobeV4: true, anatomy: { dt: 1 / 24 },
      groundedFeet: [i === 0, true],
      leftFootTarget: [-s.footSpread, g0.lift + lift, 0],
      rightFootTarget: [s.footSpread, g0.lift, 0]
    }, {});
    if (prevLiftPelvis) {
      maxLiftStep = Math.max(maxLiftStep, solved.bones3D.pelvis.distanceTo(prevLiftPelvis));
    }
    prevLiftPelvis = solved.bones3D.pelvis.clone();
  }
  assert.ok(maxLiftStep < 4.0, `Expected smooth pelvis weight transfer on foot lift without slam, got max step ${maxLiftStep.toFixed(2)}px`);
});

test('autoReact en modo sitcom mezcla suavemente cuerpo y rostro al cruzar u=0.58 sin golpe seco', () => {
  const proj = normalize({
    schemaVersion: '3.0',
    title: 'Smooth AutoReact',
    duration: 5,
    demo: false,
    characters: [{ id: 'ana', name: 'Ana' }, { id: 'beto', name: 'Beto' }],
    captions: [{ id: 'c1', start: 0, end: 5, camera: 'sitcom', speaker: 0, text: '¿En serio dejaste la puerta abierta?' }]
  });
  // Trigger occurs at 0.58 * 5 = 2.90s
  const before = direction(proj, 2.88).actors[1];
  const blending = direction(proj, 2.98).actors[1];
  const settled = direction(proj, 3.50).actors[1];

  assert.equal(before.upperAction, null);
  assert.equal(blending.upperAction, 'eyebrowRaise');
  assert.equal(blending.expression, 'suspicious');
  assert.ok(blending.previousPose, 'autoReact must populate previousPose for smooth body transition');
  assert.ok(blending.previousFace, 'autoReact must populate previousFace for smooth facial transition');
  assert.ok(blending.actionBlend > 0 && blending.actionBlend < 1, `Expected partial actionBlend, got ${blending.actionBlend}`);
  assert.ok(blending.faceBlend > 0 && blending.faceBlend < 1, `Expected partial faceBlend, got ${blending.faceBlend}`);
  assert.equal(settled.previousPose, undefined);
  assert.equal(settled.upperAction, 'eyebrowRaise');
});

test('resolvePersistentMood respeta previousFace/faceBlend cuando no hay carril emotions explícito', () => {
  const res = resolvePersistentMood({}, 'joan', 1.2, {
    expression: 'angry',
    speaking: false,
    previousFace: { expression: 'happy', speaking: false, action: 'idle' },
    faceBlend: 0.45
  });
  assert.equal(res.mood, 'angry');
  assert.equal(res.track.from.mood, 'happy');
  assert.equal(res.track.to.mood, 'angry');
  assert.ok(res.track.u > 0.1 && res.track.u < 0.9, `Expected interpolated facial u, got ${res.track.u}`);
});

test('arcos curvos en muñecas, asimetría de brazos y prosodia en actuación automática', () => {
  const skel = computeSkeleton(ciwaSpec, 1);
  const cfg = resolvePerformanceConfig(null, { enabled: true });

  // Mid-transition from neutral idle to open/point should follow a curved 3D arc off the straight chord
  const startPose = { action: 'idle', speaking: false, elapsed: 0.0, cueElapsed: 0.0, cueDuration: 3, expression: 'neutral' };
  const endPose = { action: 'point', speaking: true, elapsed: 1.0, cueElapsed: 1.0, cueDuration: 3, expression: 'happy', cueText: '¿Viste eso allá?' };
  const midPose = { ...endPose, previousPose: startPose, prevAction: 'idle', actionBlend: 0.5 };

  const h0 = evaluateUnifiedPerformance(ciwaSpec, 1, startPose, 1.0, skel, null, cfg).hands(0, 0, { left: 0, right: 0.5 });
  const h1 = evaluateUnifiedPerformance(ciwaSpec, 1, endPose, 1.0, skel, null, cfg).hands(0, 0, { left: 0, right: 0.5 });
  const hMid = evaluateUnifiedPerformance(ciwaSpec, 1, midPose, 1.0, skel, null, cfg).hands(0, 0, { left: 0, right: 0.5 });

  // Measure deviation of right (dominant for ciwa) midpoint from straight-line chord
  const chordMid = h0.right.v.map((v, i) => (v + h1.right.v[i]) * 0.5);
  const arcOffset = Math.hypot(hMid.right.v[0] - chordMid[0], hMid.right.v[1] - chordMid[1], hMid.right.v[2] - chordMid[2]);
  assert.ok(arcOffset > 3.0, `Expected curved wrist arc off straight chord (>3px), got ${arcOffset.toFixed(2)}px`);

  // Question vs exclamation prosody produce distinct natural acting responses (head roll / brow / openness)
  const qPerf = evaluateUnifiedPerformance(ciwaSpec, 1, { action: 'talk', speaking: true, elapsed: 0.8, cueElapsed: 0.8, cueDuration: 2.4, expression: 'neutral', cueText: '¿De verdad pensabas eso?' }, 0.8, skel, null, cfg);
  const exPerf = evaluateUnifiedPerformance(ciwaSpec, 1, { action: 'talk', speaking: true, elapsed: 0.8, cueElapsed: 0.8, cueDuration: 2.4, expression: 'angry', cueText: '¡No puede ser verdad!' }, 0.8, skel, null, cfg);
  assert.notEqual(qPerf.body.headRoll, exPerf.body.headRoll);
  assert.ok(qPerf.body.browR > 0);

  // Relaxed idle pose has soft natural asymmetry (arms are not identical mirror copies)
  const idlePerf = evaluateUnifiedPerformance(ciwaSpec, 1, { action: 'idle', speaking: false, elapsed: 1.2, expression: 'neutral' }, 1.2, skel, null, cfg);
  const idleHands = idlePerf.hands(0, 0, { left: 0, right: 0.5 });
  assert.notEqual(idleHands.left.v[2], idleHands.right.v[2], 'Relaxed idle hands should have subtle natural asymmetry');

  // Custom character IDs get distinct deterministic acting profiles
  const pA = resolveActorProfile('personaje_alpha');
  const pB = resolveActorProfile('personaje_beta');
  assert.notDeepEqual(pA, pB);
  assert.deepEqual(pA, resolveActorProfile('personaje_alpha'));
});

test('transición fluida en poses Fase 3 (kneel) y caminata con heel-strike/toe-off sin deslizamiento', () => {
  const unifiedCfg = { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', motionVersion: 'v3', skinVersion: 'v3', wardrobeVersion: 'v4', garmentVersion: 'mesh2', anatomyVersion: 'v1', naturalActing: true };
  const renderJoan = createUnifiedActorRenderer(joanSpec, 0);

  const stand = renderJoan(null, 1.0, { solveOnly: true, action: 'idle', relYaw: 0, elapsed: 1.0 }, unifiedCfg);
  const midKneel = renderJoan(null, 1.15, { solveOnly: true, action: 'kneel', prevAction: 'idle', previousPose: { action: 'idle' }, actionBlend: 0.5, relYaw: 0, elapsed: 0.15 }, unifiedCfg);
  const fullKneel = renderJoan(null, 1.5, { solveOnly: true, action: 'kneel', prevAction: 'idle', previousPose: { action: 'idle' }, actionBlend: 1.0, relYaw: 0, elapsed: 0.5 }, unifiedCfg);

  assert.ok(midKneel.pelvis[1] < stand.pelvis[1] - 5 && midKneel.pelvis[1] > fullKneel.pelvis[1] + 5,
    `Expected smooth intermediate pelvis drop into kneel: stand=${stand.pelvis[1].toFixed(1)}, mid=${midKneel.pelvis[1].toFixed(1)}, full=${fullKneel.pelvis[1].toFixed(1)}`);

  // Continuity v3 walk should exhibit heel-strike (<0) and toe-off (>0) grounded foot rolls while keeping world pin locked
  const proj = {
    characters: [{ id: 'walker', name: 'Walker', outfit: 'plainTee', size: 1 }],
    metadata: { m2UnifiedRig: { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', motionVersion: 'v3', actors: ['walker'] } },
    captions: [{ id: 'walk', start: 0, end: 3, angles: ['auto'] }]
  };
  const sampler = (t) => ({
    index: 0,
    cue: proj.captions[0],
    set: { world: 'room', inside: true, place: 0 },
    actors: [{ visible: true, x: -1 + (t / 3) * 2, z: 0, y: 0, worldYaw: Math.PI / 2, walking: true, walkWeight: 1, action: 'right' }]
  });
  let sawHeel = false, sawToe = false;
  let prevFeet = null;
  for (let i = 0; i <= 72; i++) {
    const t = i / 24;
    const a = sampleContinuity(proj, sampler(t), t, sampler).actors[0];
    for (const k of ['left', 'right']) {
      const f = a.worldFeet[k];
      if (f.grounded) {
        if (f.roll < -0.02) sawHeel = true;
        if (f.roll > 0.02) sawToe = true;
        if (prevFeet?.[k]?.grounded && prevFeet[k].contactId === f.contactId) {
          assert.ok(Math.hypot(f.x - prevFeet[k].x, f.z - prevFeet[k].z) < 1e-8, 'Grounded world pin must not slip during heel-toe roll');
        }
      }
    }
    prevFeet = a.worldFeet;
  }
  assert.ok(sawHeel && sawToe, `Expected both heel-strike and toe-off rolls during grounded walk (heel=${sawHeel}, toe=${sawToe})`);
});

test('solapamiento jerárquico en giros (ojos -> cabeza -> pecho -> pelvis) y parpadeo natural determinista', () => {
  const proj = {
    characters: [{ id: 'joan', name: 'Joan', outfit: 'polo', size: 1 }],
    metadata: { m2UnifiedRig: { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', motionVersion: 'v3', actors: ['joan'] } },
    captions: [
      { id: 'c0', start: 0, end: 2, angles: ['left'] },
      { id: 'c1', start: 2, end: 5, angles: ['right'] }
    ]
  };
  const sampler = (t) => ({
    index: t < 2 ? 0 : 1,
    cue: proj.captions[t < 2 ? 0 : 1],
    set: { world: 'room', inside: true, place: 0 },
    actors: [{ visible: true, x: 0, z: 0, y: 0, worldYaw: t < 2 ? -0.9 : 0.9, walking: false, walkWeight: 0, action: 'idle' }]
  });
  const mid = sampleContinuity(proj, sampler(2.25), 2.25, sampler).actors[0];
  assert.ok(mid.turnOverlap, 'Continuity turn must expose turnOverlap');
  assert.ok(mid.turnOverlap.headLead > 0.02, `Head should lead positive yaw turn, got ${mid.turnOverlap.headLead}`);
  assert.ok(mid.turnOverlap.pelvisLag < -0.02, `Pelvis should lag behind positive yaw turn, got ${mid.turnOverlap.pelvisLag}`);
  // Scrub determinism
  sampleContinuity(proj, sampler(4.5), 4.5, sampler);
  assert.deepEqual(sampleContinuity(proj, sampler(2.25), 2.25, sampler).actors[0].turnOverlap, mid.turnOverlap);
});

test('lip-sync coarticulado sin tembeleke de mandíbula en texto y sobres de audio 30Hz->24fps', () => {
  // Text viseme coarticulation: smooth transitions across 24fps frames without 20Hz slamming
  let prevOpen = null, maxDelta = 0, sawOpen = false, sawClosed = false;
  for (let i = 0; i <= 72; i++) {
    const res = sampleTextViseme('Hola equipo, vamos a hablar bien', i / 24, 3.0, 'happy', 0);
    assert.ok(res && Number.isFinite(res.open));
    if (res.open > 0.45) sawOpen = true;
    if (res.viseme === 'closed') sawClosed = true;
    if (prevOpen !== null) maxDelta = Math.max(maxDelta, Math.abs(res.open - prevOpen));
    prevOpen = res.open;
  }
  assert.ok(sawOpen && sawClosed, 'Coarticulated visemes must open on vowels and close on pauses/bilabials');
  assert.ok(maxDelta < 0.45, `Expected smooth jaw coarticulation without sharp chatter, got maxDelta=${maxDelta.toFixed(3)}`);

  // Audio dubbing 30Hz envelope interpolated cleanly at 24fps
  const dub = createDubbing();
  dub.loadClipEnvelope('line1', [0.0, 0.9, 0.1, 0.85, 0.0], 0.2, [0.05, 0.04, 0.18, 0.05, 0.05]);
  const a = dub.sampleMouth('line1', 0.015);
  const b = dub.sampleMouth('line1', 0.025);
  assert.ok(a.open > 0 && b.open > a.open, `Expected fractional smooth interpolation between 30Hz taps: a=${a.open}, b=${b.open}`);
});

test('dedos vivos en cascada y follow-through de muñeca en manos libres + 8 poses de transiciones.json sin saltos', () => {
  const skel = computeSkeleton(ciwaSpec, 1);
  const cfg = resolvePerformanceConfig(null, { enabled: true });
  const hA = evaluateUnifiedPerformance(ciwaSpec, 1, { action: 'talk', speaking: true, elapsed: 0.4, cueElapsed: 0.4, cueDuration: 3, expression: 'happy', cueText: '¿Todo bien por aquí?' }, 0.4, skel, null, cfg).hands(0, 0, { left: 0, right: 0.5 });
  const hB = evaluateUnifiedPerformance(ciwaSpec, 1, { action: 'talk', speaking: true, elapsed: 1.4, cueElapsed: 1.4, cueDuration: 3, expression: 'happy', cueText: '¿Todo bien por aquí?' }, 1.4, skel, null, cfg).hands(0, 0, { left: 0, right: 0.5 });
  assert.ok(hA.right.fingerOverrides && hA.right.wristDofs, 'Free expressive hands must carry cascading finger life & wrist follow-through');
  assert.notEqual(hA.right.fingerOverrides.index.curlDelta, hA.right.fingerOverrides.pinky.curlDelta);
  assert.notEqual(hA.right.fingerOverrides.index.curlDelta, hB.right.fingerOverrides.index.curlDelta);

  // Real project smoke test across demos/transiciones.json at 24fps (zero NaN, exact bone lengths, scrub-safe)
  const transProj = normalize(JSON.parse(readFileSync(new URL('../demos/transiciones.json', import.meta.url))));
  const unifiedCfg = { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', motionVersion: 'v3', skinVersion: 'v3', wardrobeVersion: 'v4', garmentVersion: 'mesh2', anatomyVersion: 'v1', naturalActing: true };
  const renderer = createUnifiedActorRenderer(transProj.characters[0], 0);
  let snapMid = null;
  const totalFrames = Math.min(96, Math.floor(transProj.duration * 24));
  for (let i = 0; i <= totalFrames; i++) {
    const t = i / 24;
    const sc = sampleContinuity(transProj, direction(transProj, t), t, (at) => direction(transProj, at, false, false));
    const a = sc.actors[0];
    const rep = renderer(null, t, { ...a, solveOnly: true, relYaw: a.worldYaw, cameraYaw: 0, scale: 1, spriteWorld: { x: a.x, y: 0.15, z: a.z }, performanceTime: t }, unifiedCfg);
    assert.ok(rep.pelvis.every(Number.isFinite));
    assert.ok(rep.telemetry.maxArmLenError3D < 1e-5);
    assert.ok(rep.telemetry.maxLegLenError3D < 1e-5);
    if (i === 36) snapMid = rep.pelvis;
  }
  // Backward seek to frame 36 must match identically
  const t36 = 36 / 24;
  const sc36 = sampleContinuity(transProj, direction(transProj, t36), t36, (at) => direction(transProj, at, false, false));
  const a36 = sc36.actors[0];
  const rep36 = renderer(null, t36, { ...a36, solveOnly: true, relYaw: a36.worldYaw, cameraYaw: 0, scale: 1, spriteWorld: { x: a36.x, y: 0.15, z: a36.z }, performanceTime: t36 }, unifiedCfg);
  assert.deepEqual(rep36.pelvis, snapMid);
});

test('agarre de teléfono estable sin refit-jitter, cabeza con colisión 3D / facepalm en frente, y manos traseras ocultas tras ropa', () => {
  const rigJ = createBodyRig3D(joanSpec, 1);
  const sJ = rigJ.skel;
  const gJ = ankleForSole(sJ, 0);

  // 1) Phone grip stays continuous and penetration-free when transitioning from readPhone (lookAtScreen=true) to shock (lookAtScreen=false)
  let prevQ = null, maxDq = 0;
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const solved = solveBodyRig3D(rigJ, {
      baseV2: true, wardrobeV4: true, anatomy: { dt: 1 / 24 },
      groundedFeet: [true, true],
      leftFootTarget: [-sJ.footSpread, gJ.lift, 0], rightFootTarget: [sJ.footSpread, gJ.lift, 0],
      bodyYaw: -1.55 * u,
      propPhone: { hand: 'left', localPos: [-sJ.shoulderHalf * 0.48, sJ.legSpan + sJ.torsoLen * (0.74 - 0.18 * u), 62 - 4 * u], tilt: 0.08, lookAtScreen: i < 10, screenAim: Math.max(0, 1 - u * 1.4) }
    }, {});
    assert.ok(solved.telemetry.maxFingerPropPenetration3D < 0.25, `Phone penetration spike at step ${i}: ${solved.telemetry.maxFingerPropPenetration3D}`);
    const q = solved.phoneSolidWorld.quat;
    if (prevQ) {
      const dq = 2 * Math.acos(Math.min(1, Math.abs(q.dot(prevQ)))) * 180 / Math.PI;
      maxDq = Math.max(maxDq, dq);
    }
    prevQ = q.clone();
  }
  assert.ok(maxDq < 18, `Expected smooth phone orientation without snap/stutter, got maxDq=${maxDq.toFixed(1)}deg`);

  // 2) Free hand targeting inside skull is pushed outside 3D head volume; facepalm rests cleanly in front of forehead
  const rigC = createBodyRig3D(ciwaSpec, 0);
  const sC = rigC.skel;
  const gC = ankleForSole(sC, 0);
  const headCenterApproxY = sC.legSpan + sC.torsoLen + sC.neckLength + 57 * sC.headScale * 0.96;
  const freeNearHead = solveBodyRig3D(rigC, {
    baseV2: true, wardrobeV4: true, anatomy: { dt: 1 / 24 },
    groundedFeet: [true, true],
    leftFootTarget: [-sC.footSpread, gC.lift, 0], rightFootTarget: [sC.footSpread, gC.lift, 0],
    rightHandTarget: [4, headCenterApproxY, 6]
  }, {});
  const minSafeDist = rigC.headProxy.headM.rx * sC.headScale * 0.85;
  assert.ok(freeNearHead.arms.right.hand.distanceTo(freeNearHead.bones3D.headCenter) >= minSafeDist,
    `Free hand must not penetrate skull: dist=${freeNearHead.arms.right.hand.distanceTo(freeNearHead.bones3D.headCenter).toFixed(1)} < ${minSafeDist.toFixed(1)}`);

  const fp = solveBodyRig3D(rigC, {
    baseV2: true, wardrobeV4: true, anatomy: { dt: 1 / 24 },
    groundedFeet: [true, true],
    leftFootTarget: [-sC.footSpread, gC.lift, 0], rightFootTarget: [sC.footSpread, gC.lift, 0],
    facepalmContact: { slot: 'right', weight: 1 }
  }, {});
  assert.ok(fp.hands.right.palmCenterWorld.z > fp.bones3D.headCenter.z + rigC.headProxy.headM.rx * sC.headScale * 0.9,
    'Facepalm palm must rest cleanly in front of forehead surface, not inside skull');
  assert.ok(fp.telemetry.fragmentOrder.indexOf('handR') > fp.telemetry.fragmentOrder.indexOf('head'),
    'Facepalm hand must sort in front of head');

  // 3) Back-side hanging arm/hand stays strictly behind torso & pelvis (never bleeds through shirt/pants)
  const backHand = solveBodyRig3D(rigJ, {
    baseV2: true, wardrobeV4: true, anatomy: { dt: 1 / 24 },
    groundedFeet: [true, true],
    leftFootTarget: [-sJ.footSpread, gJ.lift, 0], rightFootTarget: [sJ.footSpread, gJ.lift, 0],
    rightHandTarget: [sJ.shoulderHalf + 8, sJ.legSpan + sJ.torsoLen * 0.2, 16]
  }, {});
  const ord = backHand.telemetry.fragmentOrder;
  const ti = ord.indexOf('torso'), uR = ord.indexOf('upperArmR'), fR = ord.indexOf('forearmR'), hR = ord.indexOf('handR');
  assert.ok(!(uR < ti && fR < ti && hR > ti), `Back-side hand must not detach and draw in front of torso: ${JSON.stringify({ uR, fR, hR, ti })}`);
});
