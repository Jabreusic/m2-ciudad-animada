import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';
import {
  buildFunctionalPropMeshData,
  buildFunctionalPropThreeMesh,
  computePropMass,
  evaluateBagInertia,
  isFunctional3DProp
} from '../src/functional-props-3d.js';
import { inspectProject, acceptsProject } from '../src/project-preflight.js';
import { compilePickupApproach } from '../src/animation-lab/rig3d/reach-compiler.js';
import { normalize } from '../src/project.js';
import { direction } from '../src/story.js';

const alexDemo = JSON.parse(fs.readFileSync(new URL('../demos/alex-funda-negra.json', import.meta.url), 'utf8'));
const cap03 = JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json', import.meta.url), 'utf8'));
const cast = cap03.characters.filter((c) => ['alex', 'ciwa', 'joan'].includes(c.id));

test('Shared 3D prop meshes: geometry reuse, mass, contents deformation, folds, inertia sway, and resting collapse', () => {
  for (const type of ['shoppingBag', 'bag', 'bottle', 'waterBottle', 'glass']) {
    assert.equal(isFunctional3DProp(type), true);
    const md = buildFunctionalPropMeshData(type, { color: type === 'shoppingBag' ? '#1d2129' : undefined });
    assert.ok(md && md.vertices.length >= 60 && md.triangles.length >= 80, `${type} mesh too sparse`);
    assert.ok(md.vertices.every((v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)));
    assert.ok(md.normals.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y) && Number.isFinite(n.z)));
    assert.ok(md.restOffsetY > 0.05 && Number.isFinite(md.restOffsetY));

    // Three.js stage mesh reuses the exact same vertex/triangle counts!
    const threeGroup = buildFunctionalPropThreeMesh({ id: 'test_' + type, type, color: '#1d2129' });
    const geo = threeGroup.userData.functionalPropMesh.geometry;
    assert.equal(geo.attributes.position.count, md.vertices.length, `${type} vertex count mismatch`);
    assert.equal(geo.index.count, md.triangles.length * 3, `${type} triangle count mismatch`);
  }

  // Flexible plastic bag deformation: contents/fill increases mass & belly volume
  const mEmpty = computePropMass('shoppingBag', { fill: 0.1 });
  const mFull = computePropMass('shoppingBag', { fill: 0.95 });
  assert.ok(mFull > mEmpty * 2.5, `expected full mass (${mFull}) >> empty mass (${mEmpty})`);

  const emptyBag = buildFunctionalPropMeshData('shoppingBag', { fill: 0.1, restFactor: 0 });
  const fullBag = buildFunctionalPropMeshData('shoppingBag', { fill: 0.95, restFactor: 0 });
  assert.ok((fullBag.bounds.maxX - fullBag.bounds.minX) > (emptyBag.bounds.maxX - emptyBag.bounds.minX));
  assert.ok(fullBag.bounds.minY < emptyBag.bounds.minY, 'gravity stretch should lengthen heavier bag');

  // Resting collapse compresses height & widens belly relative to taut held state
  const heldBag = buildFunctionalPropMeshData('shoppingBag', { fill: 0.65, restFactor: 0 });
  const restBag = buildFunctionalPropMeshData('shoppingBag', { fill: 0.65, restFactor: 1 });
  const heldH = heldBag.bounds.maxY - heldBag.bounds.minY;
  const restH = restBag.bounds.maxY - restBag.bounds.minY;
  assert.ok(restH < heldH, `resting height (${restH}) should slump below held height (${heldH})`);
  assert.ok((restBag.bounds.maxX - restBag.bounds.minX) > (heldBag.bounds.maxX - heldBag.bounds.minX), 'resting bag should widen');

  // Inertia sway bends the bag body deterministically during walking
  const swayIdle = evaluateBagInertia({ t: 1.0, walking: false, mass: 1.6, side: -1 });
  const swayWalk = evaluateBagInertia({ t: 1.0, walking: true, walkWeight: 1, stridePhase: 0.6, mass: 1.6, side: -1 });
  assert.ok(Math.abs(swayWalk.swayZ) > Math.abs(swayIdle.swayZ) + 0.05);
  const bagStill = buildFunctionalPropMeshData('shoppingBag', { fill: 0.65, restFactor: 0, swayX: 0, swayZ: 0 });
  const bagSway = buildFunctionalPropMeshData('shoppingBag', { fill: 0.65, restFactor: 0, swayX: swayWalk.swayX, swayZ: swayWalk.swayZ });
  assert.ok(Math.abs(bagSway.bounds.maxZ - bagStill.bounds.maxZ) > 0.015, 'inertia sway must displace lower bag vertices');

  // Determinism check
  const again = buildFunctionalPropMeshData('shoppingBag', { fill: 0.65, restFactor: 0, swayX: swayWalk.swayX, swayZ: swayWalk.swayZ });
  assert.deepEqual(bagSway.bounds, again.bounds);
});

test('Alex plastic bag demo passes strict JSON preflight and compilePickupApproach supports bags and bottles', () => {
  const report = inspectProject(alexDemo);
  assert.equal(acceptsProject(report, true), true, JSON.stringify(report));

  // Verify reach-compiler works for shoppingBag & bottle in addition to glass
  for (const type of ['shoppingBag', 'bottle', 'glass']) {
    const src = {
      schemaVersion: '3.0', title: 'Reach ' + type, duration: 8, setting: 'laia', crowd: 0, traffic: false,
      characters: [{ id: 'alex', name: 'Alex', outfit: 'polo' }],
      objects: [{ id: 'obj1', type, world: 'restauranteComedor', x: 0.8, z: 0.8, y: type === 'shoppingBag' ? 0.15 : 0.88, state: 'intact' }],
      captions: [{ id: 'c1', start: 0, end: 8, world: 'restauranteComedor', camera: 'medium', speaker: -1, text: '', actions: ['idle'], angles: ['auto'], blocking: [{ manual: true, visible: true, x: -1.4, z: 0.8, endX: -1.4, endZ: 0.8 }] }]
    };
    const res = compilePickupApproach(src, { actor: 'alex', objectId: 'obj1', contact: 5.5, hand: 'right' });
    assert.equal(res.ok, true, `${type} compilePickupApproach failed: ${JSON.stringify(res)}`);
    assert.equal(direction(res.project, 5.2, false, false).worldState.objects.get('obj1').owner, -1);
    assert.equal(direction(res.project, 5.7, false, false).worldState.objects.get('obj1').owner, 0);
  }

  // Exchange (give) & switchHand continuity for shoppingBag and bottle
  const exProj = normalize({
    schemaVersion: '3.0', duration: 10, demo: false,
    characters: [{ id: 'alex', name: 'Alex' }, { id: 'joan', name: 'Joan' }],
    objects: [
      { id: 'funda', type: 'shoppingBag', owner: 'alex', hand: 'right' },
      { id: 'botella', type: 'bottle', owner: 'alex', hand: 'left' }
    ],
    events: [
      { id: 'sw', type: 'switchHand', objectId: 'funda', actor: 'alex', hand: 'left', at: 2 },
      { id: 'gv', type: 'give', objectId: 'funda', actor: 'alex', to: 'joan', hand: 'right', at: 5 }
    ],
    captions: [{ id: 'c1', start: 0, end: 10, speaker: -1, text: '' }]
  });
  assert.equal(direction(exProj, 1).actors[0].rightProp, 'shoppingBag');
  assert.equal(direction(exProj, 1).actors[0].leftProp, 'bottle');
  assert.equal(direction(exProj, 3).actors[0].leftProp, 'shoppingBag');
  assert.equal(direction(exProj, 6).actors[1].rightProp, 'shoppingBag');
});

test('Multi-angle both-hand grips (bag, bottle, waterBottle, glass), dual-hand hold, CPU/GPU parity, and Alex bag demo E2E', { timeout: 120000 }, async () => {
  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    const res = await evalJS(`(async () => {
      const cast = ${JSON.stringify(cast)};
      const alexDemo = ${JSON.stringify(alexDemo)};
      const m = await import('/src/animation-lab/rig3d/unified-renderer.js');
      const cfg = { ...m.DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9' };

      // 1. Multi-angle both-hand grips for shoppingBag, bottle, waterBottle, glass
      const grips = [];
      const items = ['shoppingBag', 'bottle', 'waterBottle', 'glass'];
      for (const [ci, ch] of cast.entries()) {
        const render = m.createUnifiedActorRenderer(ch, ci);
        for (const item of items) {
          for (const hand of ['right', 'left']) {
            for (const yaw of [0, 0.78, -0.78, 1.45, -1.45]) {
              const action = item === 'shoppingBag' ? 'right' : (item === 'glass' ? 'drink' : 'idle');
              const r = render(null, 1.2, {
                solveOnly: true, action, upperAction: action === 'right' ? 'idle' : action,
                prop: item, heldHands: { [hand]: { id: item + '_' + hand, type: item, color: item === 'shoppingBag' ? '#1d2129' : '#2e8b57', scale: 1 } },
                expression: 'neutral', relYaw: yaw, elapsed: 1.2, distance: 0.65, walking: action === 'right', walkWeight: action === 'right' ? 1 : 0, scale: 1
              }, cfg);
              const lock = item === 'glass' ? r.telemetry.glassGripRefit : r.telemetry.genericGripRefit;
              grips.push({ actor: ch.id, item, hand, yaw, error: lock?.gripError ?? 99, pen: r.telemetry.maxFingerPropPenetration3D });
            }
          }
        }
      }

      // 2. Simultaneous dual-hand holds (bottle + glass, bag + bottle, bag + bag)
      const alexRender = m.createUnifiedActorRenderer(cast.find((c) => c.id === 'alex'), 0);
      const dualPairs = [
        { left: { id: 'b1', type: 'bottle', color: '#2e8b57' }, right: { id: 'g1', type: 'glass', color: '#e89b38' } },
        { left: { id: 'bag1', type: 'shoppingBag', color: '#1d2129' }, right: { id: 'b2', type: 'waterBottle', color: '#3db8e0' } },
        { left: { id: 'bagL', type: 'shoppingBag', color: '#1d2129' }, right: { id: 'bagR', type: 'shoppingBag', color: '#1d2129' } }
      ];
      const duals = [];
      for (const pair of dualPairs) {
        const r = alexRender(null, 1.1, {
          solveOnly: true, action: 'idle', upperAction: 'idle', prop: pair.right.type,
          heldHands: pair, expression: 'neutral', relYaw: 0.4, elapsed: 1.1, scale: 1
        }, cfg);
        duals.push({
          heldProps: r.heldProps,
          glassOk: !pair.right || pair.right.type !== 'glass' || (r.telemetry.glassGripRefit?.gripError < 1e-6),
          g1Ok: !r.heldProps.generic || (r.telemetry.genericGripRefit?.gripError < 1e-6),
          g2Ok: !r.heldProps.generic2 || (r.telemetry.generic2GripRefit?.gripError < 1e-6),
          pen: r.telemetry.maxFingerPropPenetration3D
        });
      }

      // 3. Deterministic CPU vs GPU Cartoon9 parity while holding black plastic bag + bottle
      const cv = document.createElement('canvas'); cv.width = 320; cv.height = 540;
      const g = cv.getContext('2d');
      const poseParity = {
        action: 'right', upperAction: 'idle', prop: 'shoppingBag',
        heldHands: { left: { id: 'funda', type: 'shoppingBag', color: '#1d2129' }, right: { id: 'bot', type: 'bottle', color: '#2e8b57' } },
        expression: 'neutral', relYaw: 0.55, elapsed: 1.3, distance: 0.8, walking: true, walkWeight: 1, scale: 1
      };
      const drawBackend = (backend) => {
        g.clearRect(0, 0, 320, 540);
        const rep = alexRender(g, 1.3, poseParity, { ...cfg, visualBackend: backend });
        return { rep, data: new Uint8ClampedArray(g.getImageData(0, 0, 320, 540).data) };
      };
      const cpu = drawBackend('cpu'), gpu1 = drawBackend('gpu'), gpu2 = drawBackend('gpu');
      let active = 0, big = 0;
      for (let k = 0; k < cpu.data.length; k += 4) {
        if (!cpu.data[k + 3] && !gpu1.data[k + 3]) continue;
        active++;
        if (Math.max(Math.abs(cpu.data[k] - gpu1.data[k]), Math.abs(cpu.data[k + 1] - gpu1.data[k + 1]), Math.abs(cpu.data[k + 2] - gpu1.data[k + 2]), Math.abs(cpu.data[k + 3] - gpu1.data[k + 3])) > 14) big++;
      }
      const parity = {
        active,
        bigRatio: big / Math.max(1, active),
        deterministicGpu: gpu1.data.every((v, k) => v === gpu2.data[k]),
        sameJoints: JSON.stringify(cpu.rep.jointWorld) === JSON.stringify(gpu1.rep.jointWorld)
      };

      // 4. Alex Plastic Bag Demo E2E playback + reverse scrub
      M2.setProject(alexDemo);
      M2.resize(640, 360);
      const sample = (t) => {
        M2.renderAt(t);
        const entry = M2.engine.propMeshes.get('funda_negra');
        const rep = M2.engine.actors[0].unifiedReport;
        const vis = M2.engine.sceneState.unifiedInteractions.visuals.get('funda_negra');
        return {
          t,
          held: rep?.heldProps?.generic || null,
          stageVisible: entry?.mesh?.visible ?? false,
          pos: entry?.mesh?.position?.toArray() ?? null,
          restFactor: vis?.restFactor ?? entry?.mesh?.userData?.lastRestFactor ?? null,
          gripErr: rep?.telemetry?.genericGripRefit?.gripError ?? null
        };
      };
      const seq = [1.2, 3.6, 6.5, 9.55, 10.6, 13.5, 9.55].map(sample);

      return { grips, duals, parity, seq };
    })()`);

    assert.equal(res.grips.length, 3 * 4 * 2 * 5);
    for (const row of res.grips) {
      assert.ok(row.error < 1e-6 && row.pen < 0.015, JSON.stringify(row));
    }
    for (const d of res.duals) {
      assert.ok(d.glassOk && d.g1Ok && d.g2Ok && d.pen < 0.015, JSON.stringify(d));
    }
    assert.ok(res.duals[0].heldProps.glass && res.duals[0].heldProps.generic === 'bottle');
    assert.ok(res.duals[1].heldProps.generic === 'waterBottle' && res.duals[1].heldProps.generic2 === 'shoppingBag');
    assert.ok(res.duals[2].heldProps.generic === 'shoppingBag' && res.duals[2].heldProps.generic2 === 'shoppingBag');

    assert.ok(res.parity.deterministicGpu && res.parity.sameJoints && res.parity.bigRatio < 0.025, JSON.stringify(res.parity));

    // Verify Alex demo lifecycle: floor -> picked up R -> walking -> falling -> floor rest -> picked up L -> reverse scrub match
    const [sFloor, sPickR, sWalk, sDropMid, sRest, sPickL, sDropAgain] = res.seq;
    assert.ok(!sFloor.held && sFloor.stageVisible && Math.abs(sFloor.pos[1] - 0.15) < 1e-4, JSON.stringify(sFloor));
    assert.ok(sPickR.held === 'shoppingBag' && !sPickR.stageVisible && sPickR.gripErr < 1e-6, JSON.stringify(sPickR));
    assert.ok(sWalk.held === 'shoppingBag' && !sWalk.stageVisible && sWalk.gripErr < 1e-6, JSON.stringify(sWalk));
    assert.ok(!sDropMid.held && sDropMid.stageVisible && sDropMid.pos[1] > 0.15, JSON.stringify(sDropMid));
    assert.ok(!sRest.held && sRest.stageVisible && Math.abs(sRest.pos[1] - 0.15) < 1e-4 && sRest.restFactor >= 0.99, JSON.stringify(sRest));
    assert.ok(sPickL.held === 'shoppingBag' && !sPickL.stageVisible && sPickL.gripErr < 1e-6, JSON.stringify(sPickL));
    assert.deepEqual(sDropMid.pos, sDropAgain.pos, 'drop trajectory must be 100% deterministic on reverse scrub');

    assert.deepEqual(pageErrors, []);
  }, { page: 'index', probe: '!!window.M2?.ready', webgl: true, timeout: 120000 });
});
