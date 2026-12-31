import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalize } from '../src/project.js';
import { direction } from '../src/story.js';
import { validateProject } from '../src/schema.js';
import { sampleContinuity } from '../src/animation-lab/rig3d/continuity.js';
import { createBodyRig3D, solveBodyRig3D, ankleForSole } from '../src/animation-lab/rig3d/body-rig.js';
import { createUnifiedActorRenderer, DEFAULT_UNIFIED_RIG_CONFIG } from '../src/animation-lab/rig3d/unified-renderer.js';
import { sampleCartoonElasticity, deformCartoonRig, elasticBoundsForSpec, validateElasticityConfig } from '../src/animation-lab/rig3d/cartoon-elasticity.js';
import { resolveAnimeV1Config, validateAnimeV1Config, evalAnimeTiming } from '../src/animation-lab/rig3d/anime-v1.js';

const cap = JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json', import.meta.url), 'utf8'));
const castIds = ['ciwa', 'japosai', 'lia', 'joan', 'yeya'];
const castSpecs = castIds.map((id) => cap.characters.find((c) => c.id === id));
const ANGLES_DEG = [0, 45, 90, 180];

test('Prioridad 1: continuidad de asiento a 24fps (sin salto de 18 cm), transferencia de peso y escucha sentado', () => {
  const demo = normalize(JSON.parse(fs.readFileSync(new URL('../demos/astra-v4.json', import.meta.url), 'utf8')));
  const cfg = { ...DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9' };
  const renderers = demo.characters.map((c, i) => createUnifiedActorRenderer(c, i));

  // Boundary continuity: zero 18 cm teleport at sit-down (13s, 15s) and stand-up (16s, 16.8s)
  for (const t of [13, 15, 16, 16.8]) {
    for (const i of [1, 2]) {
      const a = direction(demo, t - 0.001).actors[i];
      const b = direction(demo, t).actors[i];
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(dist < 0.02, `Seat boundary jump at t=${t} actor=${demo.characters[i].id}: ${(dist * 100).toFixed(2)} cm`);
    }
  }

  // 24fps scrub-safe verification across sit-down -> seated -> stand-up (t = 12.5..17.0s)
  let snapAt156 = null;
  let sawWeightTransfer = false;
  for (let f = 0; f <= 108; f++) {
    const t = 12.5 + f / 24;
    const sc = sampleContinuity(demo, direction(demo, t), t, (at) => direction(demo, at, false, false));
    for (const i of [1, 2]) {
      const a = sc.actors[i];
      const rep = renderers[i](null, t, {
        ...a, solveOnly: true, relYaw: a.worldYaw, cameraYaw: 0, scale: 1,
        spriteWorld: { x: a.x, y: 0.15, z: a.z }, performanceTime: t
      }, cfg);
      assert.ok(rep.telemetry.maxArmLenError3D < 1e-5);
      assert.ok(rep.telemetry.maxLegLenError3D < 1e-5);
      if (rep.sit > 0.1 && rep.sit < 0.9) sawWeightTransfer = true;
      if (f === 74 && i === 1) snapAt156 = rep.pelvis;
    }
  }
  assert.ok(sawWeightTransfer, 'Must traverse smooth intermediate sit/stand weight-transfer states');

  // Backward scrub determinism
  const tCheck = 12.5 + 74 / 24;
  const scCheck = sampleContinuity(demo, direction(demo, tCheck), tCheck, (at) => direction(demo, at, false, false));
  const aCheck = scCheck.actors[1];
  const repBack = renderers[1](null, tCheck, {
    ...aCheck, solveOnly: true, relYaw: aCheck.worldYaw, cameraYaw: 0, scale: 1,
    spriteWorld: { x: aCheck.x, y: 0.15, z: aCheck.z }, performanceTime: tCheck
  }, cfg);
  assert.deepEqual(repBack.pelvis, snapAt156);
});

test('Prioridad 2a: cintura escapular (clavícula-hombro) multi-anatomía y alcance semántico a cabeza en 0/45/90/180°', () => {
  const reachKinds = ['temples', 'forehead', 'chin', 'crown'];
  for (const [idx, spec] of castSpecs.entries()) {
    const rig = createBodyRig3D(spec, idx);
    const s = rig.skel;
    const g0 = ankleForSole(s, 0);
    for (const kind of reachKinds) {
      for (const deg of ANGLES_DEG) {
        const yaw = deg * Math.PI / 180;
        const slot = kind === 'temples' ? 'both' : 'right';
        const solved = solveBodyRig3D(rig, {
          baseV2: true, wardrobeV4: true, anatomy: { dt: 1 / 24 },
          groundedFeet: [true, true], bodyYaw: yaw,
          leftFootTarget: [-s.footSpread, g0.lift, 0],
          rightFootTarget: [s.footSpread, g0.lift, 0],
          headReach: { kind, slot, weight: 1 }
        }, {});
        assert.ok(solved.telemetry.maxArmLenError3D < 1e-5, `${spec.id} ${kind} ${deg}° arm length drift`);
        assert.ok(solved.telemetry.maxLegLenError3D < 1e-5, `${spec.id} ${kind} ${deg}° leg length drift`);
        const sg = solved.telemetry.scapularGirdle.right;
        assert.ok(sg && sg.boneLenError < 1e-4, `${spec.id} ${kind} clavicle bone error ${sg?.boneLenError}`);
        assert.ok(sg.elevationDeg > 5, `${spec.id} ${kind} expected scapular elevation > 5°, got ${sg.elevationDeg}`);
        const hc = solved.telemetry.headContacts.right;
        assert.ok(hc && hc.kind === kind, `${spec.id} ${kind} missing semantic headContact`);
        assert.ok(hc.normalDot > 0.75, `${spec.id} ${kind} ${deg}° palm orientation dot=${hc.normalDot}`);
      }
    }
  }
});

test('Prioridad 2b: elasticidad controlada extensible a todo el elenco (volumen=1, longitudes exactas, contacto protegido, sin fallback silencioso)', () => {
  const cfgBase = { ...DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9' };
  for (const [idx, spec] of castSpecs.entries()) {
    const [minS, maxS] = elasticBoundsForSpec(spec);
    const lane = { cues: [{ actor: spec.id, start: 1.0, duration: 1.6, strength: 1.0 }] };
    const cfg = { ...cfgBase, cartoonElasticity: lane };
    const render = createUnifiedActorRenderer(spec, idx);
    const tPeak = 1.0 + 1.6 * 0.42;

    for (const deg of ANGLES_DEG) {
      const rep = render(null, tPeak, {
        action: 'shock', upperAction: 'shock', expression: 'shock',
        relYaw: deg * Math.PI / 180, elapsed: 0.67, solveOnly: true
      }, cfg);
      assert.ok(rep.telemetry.cartoonElasticity > maxS * 0.92 && rep.telemetry.cartoonElasticity <= maxS + 1e-6,
        `${spec.id} ${deg}° expected bounded peak stretch near ${maxS}, got ${rep.telemetry.cartoonElasticity}`);
      assert.equal(rep.telemetry.elasticityStatus.volume, 1, `${spec.id} volume must remain conserved`);
      assert.ok(rep.telemetry.maxArmLenError3D < 1e-5 && rep.telemetry.maxLegLenError3D < 1e-5);
      // Contact guard: holding prop disables elasticity cleanly without error
      const guarded = render(null, tPeak, {
        action: 'shock', upperAction: 'shock', prop: 'phone',
        relYaw: deg * Math.PI / 180, elapsed: 0.67, solveOnly: true
      }, cfg);
      assert.equal(guarded.telemetry.cartoonElasticity, 0);
      assert.equal(guarded.telemetry.elasticityStatus.blockedReason, 'contact_or_posture_guard');
    }

    // Direct rig deform check preserves limb lengths & head/hand identity
    const rig = createBodyRig3D(spec, idx);
    const dRig = deformCartoonRig(rig, maxS, spec);
    assert.equal(dRig.skel.upperArmLen, rig.skel.upperArmLen);
    assert.equal(dRig.skel.lowerArmLen, rig.skel.lowerArmLen);
    assert.equal(dRig.skel.legSpan, rig.skel.legSpan);
    assert.ok(sampleCartoonElasticity(lane, spec.id, 1.0 + 1.6 * 0.28, spec) <= minS * 0.92);
  }

  // No silent fallback: incompatible rig flags must fail validation & throw on render
  const badCfg = { ...cfgBase, visualVersion: 'classic', cartoonElasticity: { cues: [{ actor: 'joan', start: 1, duration: 1.5, strength: 1 }] } };
  assert.equal(validateElasticityConfig(badCfg).ok, false);
  const badProj = { schemaVersion: '3.0', duration: 10, characters: [castSpecs[0]], captions: [{ start: 0, end: 5, text: 'hola' }], metadata: { m2UnifiedRig: badCfg } };
  assert.equal(validateProject(badProj).ok, false);
  const rJoan = createUnifiedActorRenderer(castSpecs[3], 3);
  assert.throws(() => rJoan(null, 1.5, { action: 'shock', solveOnly: true }, badCfg), /cartoonElasticity requiere/);
});

test('Prioridad 2c: prototipo Anime V1 determinista a 24fps en 0/45/90/180° y rechazo estricto sin fallback silencioso', () => {
  // Timing curve sanity: anticipation < 0, attack > 0.9, settle -> 0
  assert.ok(evalAnimeTiming(0.09).value < -0.05);
  assert.ok(evalAnimeTiming(0.38).value > 0.95);
  assert.ok(Math.abs(evalAnimeTiming(1.0).value) < 1e-6);

  const animeCfg = { ...DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9', animeV1: { enabled: true, intensity: 1.0 } };
  assert.ok(resolveAnimeV1Config(animeCfg).enabled);

  for (const [idx, spec] of [castSpecs[0], castSpecs[1], castSpecs[3]].entries()) {
    const render = createUnifiedActorRenderer(spec, idx);
    for (const action of ['punch', 'uppercut', 'powerUp', 'shock']) {
      for (const deg of ANGLES_DEG) {
        let snap12 = null;
        for (let f = 0; f < 24; f++) {
          const t = f / 24;
          const rep = render(null, t, {
            action, upperAction: action, expression: 'angry',
            relYaw: deg * Math.PI / 180, elapsed: t, solveOnly: true
          }, animeCfg);
          assert.equal(rep.telemetry.animeV1?.active, true);
          assert.equal(rep.telemetry.animeV1?.version, 'v1');
          assert.ok(rep.telemetry.maxArmLenError3D < 1e-5);
          assert.ok(rep.telemetry.maxLegLenError3D < 1e-5);
          if (f === 12) snap12 = rep.pelvis;
        }
        // Scrub backward determinism
        const back = render(null, 12 / 24, {
          action, upperAction: action, expression: 'angry',
          relYaw: deg * Math.PI / 180, elapsed: 12 / 24, solveOnly: true
        }, animeCfg);
        assert.deepEqual(back.pelvis, snap12);
      }
    }
  }

  // Strict no-silent-fallback: disabling anatomy or mesh2 or baseVersion must throw & fail schema validation
  const badAnime = { ...DEFAULT_UNIFIED_RIG_CONFIG, anatomyVersion: 'v0', animeV1: true };
  assert.equal(validateAnimeV1Config(badAnime).ok, false);
  assert.throws(() => resolveAnimeV1Config(badAnime), /Anime V1 requiere/);
  const badProj = { schemaVersion: '3.0', duration: 10, characters: [castSpecs[0]], captions: [{ start: 0, end: 5, text: 'hola' }], metadata: { m2UnifiedRig: badAnime } };
  assert.equal(validateProject(badProj).ok, false);

  // Separate anime visualProfile contract: accepts 'anime' / 'cartoon9', rejects invalid values without silent fallback
  const validAnimeCharProj = {
    schemaVersion: '3.0', duration: 10,
    characters: [{ ...castSpecs[0], id: 'kenji_anime', visualProfile: 'anime' }],
    captions: [{ start: 0, end: 5, text: 'hola' }],
    metadata: { m2UnifiedRig: { ...DEFAULT_UNIFIED_RIG_CONFIG, animeV1: { enabled: true, visualProfile: 'anime' } } }
  };
  assert.equal(validateProject(validAnimeCharProj).ok, true);
  const badVisualCharProj = {
    schemaVersion: '3.0', duration: 10,
    characters: [{ ...castSpecs[0], id: 'bad_actor', visualProfile: 'photoreal' }],
    captions: [{ start: 0, end: 5, text: 'hola' }],
    metadata: { m2UnifiedRig: DEFAULT_UNIFIED_RIG_CONFIG }
  };
  assert.equal(validateProject(badVisualCharProj).ok, false);
  const badAnimeProfileCfg = { ...DEFAULT_UNIFIED_RIG_CONFIG, animeV1: { enabled: true, visualProfile: 'invalid_style' } };
  assert.equal(validateAnimeV1Config(badAnimeProfileCfg).ok, false);
  assert.throws(() => resolveAnimeV1Config(badAnimeProfileCfg), /visualProfile inválido/);
});
