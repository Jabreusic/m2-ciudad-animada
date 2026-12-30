import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeSkeleton } from '../src/character-v3.js';
import { buildHeadMetrics, buildFrontFacePath, buildProfileFacePath } from '../src/character-face.js';
import { createBodyRig3D, solveBodyRig3D } from '../src/animation-lab/rig3d/body-rig.js';
import { homologateClosedContour, morphContours } from '../src/animation-lab/rig3d/vector-morph.js';
import { resolveCalibratedView } from '../src/animation-lab/rig3d/head-v3-morphed.js';
import { createCamera2D } from '../src/animation-lab/rig3d/camera.js';
import {
  createHandRig3D, solveHandRig3D, blendHandPoses, buildPropSolid3D,
  HAND_POSES, FINGER_NAMES, FINGER_LIMITS
} from '../src/animation-lab/rig3d/hand-rig.js';
import { Vector3 as V, Quaternion, Euler } from '../vendor/three.module.js';

const cap = JSON.parse(readFileSync(new URL('../demos/animation-lab/cap03.json', import.meta.url)));
const ciwaIdx = cap.characters.findIndex((c) => c.id === 'ciwa');
const joanIdx = cap.characters.findIndex((c) => c.id === 'joan');

test('Fase A: proxy de cabeza 3D invisible preserva volumen del cráneo y ocluye ojo/oreja lejanos por normales + raycast', () => {
  for (const [id, idx] of [['ciwa', ciwaIdx], ['joan', joanIdx]]) {
    const actor = createBodyRig3D(cap.characters[idx], idx);
    // Front 0°: both eyes visible, both ears visible
    const front = solveBodyRig3D(actor, { bodyYaw: 0, expression: 'happy' });
    assert.equal(front.evalHead.landmarks.eyeL.visible, true, `${id} front eyeL visible`);
    assert.equal(front.evalHead.landmarks.eyeR.visible, true, `${id} front eyeR visible`);

    // Profile +90° (facing right): far eye occluded by 3D mesh/normal, near eye visible, nose protrudes into silhouette
    const profR = solveBodyRig3D(actor, { bodyYaw: Math.PI / 2, expression: 'happy' });
    assert.equal(profR.evalHead.landmarks.eyeL.visible, true, `${id} +90° near eye visible`);
    assert.equal(profR.evalHead.landmarks.eyeR.visible, false, `${id} +90° far eye occluded`);
    const noseX = profR.evalHead.landmarks.noseTip.proj.x;
    const eyeX = profR.evalHead.landmarks.eyeL.proj.x;
    const earX = profR.evalHead.landmarks.earL.proj.x;
    assert.ok(noseX > eyeX && eyeX > earX + 30, `${id} +90° spatial order nose>eye>ear`);

    // Back 180°: BOTH eyes occluded (zero ghosting!)
    const back = solveBodyRig3D(actor, { bodyYaw: Math.PI, expression: 'happy' });
    assert.equal(back.evalHead.landmarks.eyeL.visible, false, `${id} 180° eyeL occluded`);
    assert.equal(back.evalHead.landmarks.eyeR.visible, false, `${id} 180° eyeR occluded`);

    // Cranium silhouette width never collapses flat across full 360° rotation
    const widths = [];
    for (let deg = 0; deg < 360; deg += 30) {
      const s = solveBodyRig3D(actor, { bodyYaw: deg * Math.PI / 180 });
      const xs = s.evalHead.silhouettePts.map((p) => p[0]);
      widths.push(Math.max(...xs) - Math.min(...xs));
    }
    const ratio = Math.min(...widths) / Math.max(...widths);
    assert.ok(ratio > 0.78, `${id} cranium flattened across 360° (min/max width ratio ${ratio.toFixed(2)})`);
  }
});

test('Fase A v2: contornos V3 homologados conservan igual topología, extremos exactos y regímenes 360° continuos', () => {
  for (const [id, idx] of [['ciwa', ciwaIdx], ['joan', joanIdx]]) {
    const skel = computeSkeleton(cap.characters[idx], idx);
    const headM = buildHeadMetrics(skel.face, skel);
    const c34 = homologateClosedContour(buildFrontFacePath(headM, 0.86, skel.face), 16);
    const cProf = homologateClosedContour(buildProfileFacePath(headM, skel.face), 16);
    assert.equal(c34.length, 64, `${id} 3/4 contour must have 64 homologated vertices`);
    assert.equal(cProf.length, 64, `${id} profile contour must have 64 homologated vertices`);

    // Endpoints u=0 and u=1 match exact V3 contours, and midpoint u=0.5 stays finite & bounded
    assert.deepEqual(morphContours(c34, cProf, 0), c34);
    assert.deepEqual(morphContours(c34, cProf, 1), cProf);
    const mid = morphContours(c34, cProf, 0.5);
    assert.equal(mid.length, 64);
    for (const [x, y] of mid) {
      assert.ok(Number.isFinite(x) && Number.isFinite(y), `${id} morph midpoint must be finite`);
    }
  }

  // Verify contiguous view regimes and exact mirror symmetry across 360°
  assert.equal(resolveCalibratedView(0).regime, 'front34');
  assert.equal(resolveCalibratedView(30 * Math.PI / 180).regime, 'front34');
  assert.equal(resolveCalibratedView(72 * Math.PI / 180).regime, 'morphToProf');
  assert.equal(resolveCalibratedView(90 * Math.PI / 180).regime, 'profile');
  assert.equal(resolveCalibratedView(106 * Math.PI / 180).regime, 'morphToBack');
  assert.equal(resolveCalibratedView(120 * Math.PI / 180).regime, 'back34');
  assert.equal(resolveCalibratedView(Math.PI).regime, 'back');
  assert.equal(resolveCalibratedView(-Math.PI / 2).mirror, true);
  assert.equal(resolveCalibratedView(Math.PI / 2).mirror, false);
});

test('Fase B: cuerpo y objeto 3D de Joan conservan longitudes XYZ, contacto exacto con vaso, división por fragmentos y manos abiertas hacia afuera', () => {
  const joan = createBodyRig3D(cap.characters[joanIdx], joanIdx);
  // 360° orbit holding 3D glass forward
  let sawSplitArm = false;
  for (let deg = -180; deg <= 180; deg += 15) {
    const rad = deg * Math.PI / 180;
    const solved = solveBodyRig3D(joan, {
      bodyYaw: rad,
      propGlass: { hand: 'right', localPos: [56, 234, 68], tilt: 0.1 },
      leftHandTarget: [-54, 165, 16]
    });
    assert.ok(solved.telemetry.maxArmLenError3D < 1e-4, `3D arm length drift at ${deg}°`);
    assert.ok(solved.telemetry.maxLegLenError3D < 1e-4, `3D leg length drift at ${deg}°`);
    assert.ok(solved.telemetry.glassContactError3D < 1e-4, `3D glass contact error at ${deg}°`);
    const ord = solved.telemetry.fragmentOrder;
    const iTorso = ord.indexOf('torso');
    const iUpR = ord.indexOf('upperArmR');
    const iHandR = Math.max(ord.indexOf('handR'), ord.indexOf('handR_front'));
    const iHandRBack = ord.indexOf('handR_back');
    const iGlass = ord.indexOf('propGlass');
    assert.ok(iHandRBack >= 0 && iHandRBack < iGlass && iGlass < iHandR, `Glass must sit between handR_back and handR_front at ${deg}°`);
    if (iUpR < iTorso && iHandR > iTorso) sawSplitArm = true;
  }
  assert.ok(sawSplitArm, 'Per-fragment 3D depth must split upperArm behind torso while forearm/hand reach in front at oblique angles');

  // Open gesture: both arms reach cleanly with exact 3D bone lengths, positive torso clearance,
  // and BOTH hands strictly outward of their respective elbows (never pointing back toward torso!)
  const open = solveBodyRig3D(joan, {
    bodyYaw: 0,
    leftHandTarget: [-104, 242, 44],
    rightHandTarget: [104, 248, 46],
    leftGesture: 'open',
    rightGesture: 'open'
  });
  assert.ok(open.telemetry.maxArmLenError3D < 1e-4);
  assert.ok(open.telemetry.minArmTorsoGap3D > 0, `Expected positive 3D arm-torso clearance, got ${open.telemetry.minArmTorsoGap3D}`);
  assert.ok(open.proj.armL.ha.x < open.proj.armL.el.x, 'Left hand must extend outward (left) of left elbow in open gesture');
  assert.ok(open.proj.armR.ha.x > open.proj.armR.el.x, 'Right hand must extend outward (right) of right elbow in open gesture');
});

test('Fase 1: calibración homologada cubre los 7 actores reales (japosai/ciwa/chris/yeya/lia/joan/alex) y transición continua 144–160°', () => {
  const expectedIds = ['japosai', 'ciwa', 'chris', 'yeya', 'lia', 'joan', 'alex'];
  for (const id of expectedIds) {
    const idx = cap.characters.findIndex((c) => c.id === id);
    assert.ok(idx >= 0, `Cast actor ${id} must exist in cap03.json`);
    const skel = computeSkeleton(cap.characters[idx], idx);
    const headM = buildHeadMetrics(skel.face, skel);
    const c34 = homologateClosedContour(buildFrontFacePath(headM, 0.86, skel.face), 16);
    const cProf = homologateClosedContour(buildProfileFacePath(headM, skel.face), 16);
    assert.equal(c34.length, 64, `${id} 3/4 contour length`);
    assert.equal(cProf.length, 64, `${id} profile contour length`);
  }
  // Verify continuous backYaw ramp across 144°..160° (no step at 156°!)
  const v144 = resolveCalibratedView(144 * Math.PI / 180);
  const v156 = resolveCalibratedView(156 * Math.PI / 180);
  const v160 = resolveCalibratedView(160 * Math.PI / 180);
  assert.equal(v144.regime, 'back34');
  assert.equal(v156.regime, 'back34');
  assert.ok(v156.backYaw < v144.backYaw && v156.backYaw > 0, 'backYaw decreases monotonically past 156°');
  assert.equal(v160.regime, 'back');
});

test('Fase 2: hand-rig.js conserva longitudes exactas de falanges, límites articulares, lateralidad L/R, contacto, determinismo y continuidad', () => {
  const cam = createCamera2D({ originX: 300, originY: 260, scale: 3.0 });
  const joanR = createHandRig3D(cap.characters[joanIdx], joanIdx, 'right');
  const joanL = createHandRig3D(cap.characters[joanIdx], joanIdx, 'left');
  const ciwaR = createHandRig3D(cap.characters[ciwaIdx], ciwaIdx, 'right');

  // 1. All semantic poses (>=14, including bagHandle) preserve exact 3D phalanx lengths (0 stretch) for both Joan & Ciwa
  assert.ok(Object.keys(HAND_POSES).length >= 14);
  for (const rig of [joanR, joanL, ciwaR]) {
    for (const poseName of Object.keys(HAND_POSES)) {
      const s = solveHandRig3D(rig, { wristPos: new V(0, 0, 0), elbowPos: new V(0, -60, 0), palmHint: new V(0, 0, 1), pose: poseName }, cam);
      assert.ok(s.telemetry.maxBoneLenError < 1e-5, `${rig.spec.id} ${rig.hand} ${poseName} bone length drift ${s.telemetry.maxBoneLenError}`);
      for (const fn of FINGER_NAMES) {
        assert.equal(s.fingers[fn].jointsWorld.length, 4, `${fn} must have 4 joints (3 segments)`);
        for (const p of s.fingers[fn].jointsWorld) {
          assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
        }
      }
    }
  }

  // 2. Anatomical handedness invariance (L/R) across 4 canonical poses — thumb NEVER flips!
  // (a) Arms hanging down (distal = -Y), palm forward (+Z): Right thumb points -X (outward), Left thumb points +X (outward)
  const rDown = solveHandRig3D(joanR, { wristPos: new V(0, 0, 0), elbowPos: new V(0, 60, 0), palmHint: new V(0, 0, 1), pose: 'open' }, cam);
  const lDown = solveHandRig3D(joanL, { wristPos: new V(0, 0, 0), elbowPos: new V(0, 60, 0), palmHint: new V(0, 0, 1), pose: 'open' }, cam);
  assert.ok(rDown.fingers.thumb.jointsWorld[3].x < rDown.fingers.pinky.jointsWorld[3].x, 'Right hand hanging down palm forward: thumb must be at -X (radial outward)');
  assert.ok(lDown.fingers.thumb.jointsWorld[3].x > lDown.fingers.pinky.jointsWorld[3].x, 'Left hand hanging down palm forward: thumb must be at +X (radial outward)');

  // (b) Arms extended outward horizontally, palm forward (+Z): BOTH right & left thumbs point UP (+Y)!
  const rOut = solveHandRig3D(joanR, { wristPos: new V(-60, 0, 0), elbowPos: new V(0, 0, 0), palmHint: new V(0, 0, 1), pose: 'open' }, cam);
  const lOut = solveHandRig3D(joanL, { wristPos: new V(60, 0, 0), elbowPos: new V(0, 0, 0), palmHint: new V(0, 0, 1), pose: 'open' }, cam);
  assert.ok(rOut.fingers.thumb.jointsWorld[3].y > rOut.fingers.pinky.jointsWorld[3].y, 'Right hand extended left palm forward: thumb must be UP (+Y)');
  assert.ok(lOut.fingers.thumb.jointsWorld[3].y > lOut.fingers.pinky.jointsWorld[3].y, 'Left hand extended right palm forward: thumb must be UP (+Y)');

  // (c) 180° back rotation: right-handed 3D basis carries thumb to opposite screen X cleanly (no mirror inversion!)
  const rBack = solveHandRig3D(joanR, { wristPos: new V(0, 0, 0), elbowPos: new V(0, 60, 0), palmHint: new V(0, 0, -1), pose: 'open' }, cam);
  assert.ok(rBack.fingers.thumb.jointsWorld[3].x > rBack.fingers.pinky.jointsWorld[3].x, 'Right hand viewed from 180° back: thumb rotates cleanly to +X');

  // 3. Joint limits clamping under extreme out-of-range overrides
  const clamped = solveHandRig3D(joanR, {
    wristPos: new V(0, 0, 0), elbowPos: new V(0, -60, 0), palmHint: new V(0, 0, 1),
    wristDofs: { pronation: 99, flexion: -99, deviation: 99 },
    fingerOverrides: { thumb: { opp: 99, curl: 99 }, index: { curl: 99, spread: -99 } }
  }, cam);
  assert.ok(clamped.fingers.thumb.angles[0] <= FINGER_LIMITS.thumb.opp[1]);
  assert.ok(clamped.fingers.index.angles[0] <= FINGER_LIMITS.index.mcp[1]);
  assert.ok(clamped.fingers.index.angles[3] >= FINGER_LIMITS.index.spread[0]);

  // 4. Prop contact solving + rigid pinning under translation & rotation + bit-identical determinism
  const qRot = new Quaternion().setFromEuler(new Euler(0.2, 0.7, -0.15, 'YXZ'));
  const shift = new V(42, 18, -15);
  const wA = new V(0, 0, 0), eA = new V(-56, -4, -10), pA = new V(14, 2, 11);
  const sA = solveHandRig3D(joanR, {
    wristPos: wA, elbowPos: eA, palmHint: new V(0, 0.15, 1), pose: 'glass',
    propSolid: buildPropSolid3D('glass', pA)
  }, cam);
  const sA2 = solveHandRig3D(joanR, {
    wristPos: wA, elbowPos: eA, palmHint: new V(0, 0.15, 1), pose: 'glass',
    propSolid: buildPropSolid3D('glass', pA)
  }, cam);
  assert.deepEqual(sA.fingers.index.jointsWorld.map((v) => v.toArray()), sA2.fingers.index.jointsWorld.map((v) => v.toArray()), 'Determinism');

  const sMoved = solveHandRig3D(joanR, {
    wristPos: wA.clone().applyQuaternion(qRot).add(shift),
    elbowPos: eA.clone().applyQuaternion(qRot).add(shift),
    palmHint: new V(0, 0.15, 1).applyQuaternion(qRot),
    pose: 'glass',
    propSolid: buildPropSolid3D('glass', pA.clone().applyQuaternion(qRot).add(shift), qRot)
  }, cam);
  // Hand-to-prop distance remains invariant under arbitrary 3D rigid motion!
  for (const fn of FINGER_NAMES) {
    assert.ok(Math.abs(sA.telemetry.tips[fn].signedGap - sMoved.telemetry.tips[fn].signedGap) < 1e-2, `${fn} contact gap must stay pinned under 3D translation+rotation`);
  }

  // 5. Smooth continuity across open -> glass -> open blend (24fps)
  let prev = null, maxStep = 0;
  for (let f = 0; f <= 24; f++) {
    const u = f / 24;
    const s = solveHandRig3D(joanR, {
      wristPos: new V(0, 0, 0), elbowPos: new V(0, -60, 0), palmHint: new V(0, 0, 1),
      pose: blendHandPoses('open', 'glass', u)
    }, cam);
    if (prev) {
      for (const fn of FINGER_NAMES) {
        maxStep = Math.max(maxStep, prev.fingers[fn].jointsWorld[3].distanceTo(s.fingers[fn].jointsWorld[3]));
      }
    }
    prev = s;
  }
  assert.ok(maxStep > 0.1 && maxStep < 3.5, `Expected smooth 24fps finger blend step, got ${maxStep.toFixed(2)} px`);
});
