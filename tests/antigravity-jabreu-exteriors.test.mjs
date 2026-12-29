import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { worldArchetypes, createWorld } from '../src/world-builder.js';
import { streets, streetHeight, frontDoor } from '../src/exteriores.js';
import { getSetAnchors } from '../src/anchors.js';
import { stageSolids, seatSolid, walkRoute } from '../src/stage-solids.js';
import { roomBounds } from '../src/zones.js';
import { getUniverseLocation, applyUniverseLocationToProject } from '../src/universe-locations.js';
import { normalize } from '../src/project.js';
import { direction } from '../src/story.js';
import { validateProject } from '../src/schema.js';

const NEW_AND_REFINED = [
  'casaJabreuExt',
  'estudioJabreuInt',
  'parqueCancha',
  'paseoBarrio',
  'street',
  'alley',
  'patio',
  'highway'
];

test('Casa de Jabreu, Estudio Casero, Parque/Cancha, Avenida y exteriores refinados construyen y animan día/noche/neón sin errores', () => {
  const cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 200);
  cam.position.set(0, 2.2, 6.2);
  for (const key of NEW_AND_REFINED) {
    assert.ok(worldArchetypes[key], `Missing archetype ${key}`);
    const w = createWorld(key, { seed: 2026 });
    assert.ok(w.group.children.length > 0, `${key} should build geometry`);
    assert.equal(typeof w.update, 'function');
    // Test day, night, neon, off lighting transitions deterministically
    for (const [t, power, light] of [[0.5, 1, 'day'], [2.0, 1, 'night'], [3.5, 1, 'neon'], [4.2, 0, 'off']]) {
      assert.doesNotThrow(() => w.update(t, power, cam, { light }), `${key} failed update at light=${light}`);
    }
  }
});

test('casaJabreuExt integra el sistema compartido de frentes (curb/porche, puerta frontal, sólidos y anclas)', () => {
  assert.ok(streets.casaJabreuExt, 'casaJabreuExt must be registered in exteriores.js');
  assert.ok(streetHeight('casaJabreuExt', 0, -2.6) > streetHeight('casaJabreuExt', 0, 1.5), 'porch should be higher than road');
  assert.equal(frontDoor({ type: 'door', world: 'casaJabreuExt', z: -3.6 }), true);
  const anchors = getSetAnchors({ world: 'casaJabreuExt', inside: false });
  const ids = new Set(anchors.map(a => a.id));
  for (const id of ['casaJabreuExt_banco', 'jabreu_porch', 'jabreu_intercom', 'jabreu_sidewalk']) {
    assert.ok(ids.has(id), `Missing anchor ${id}`);
  }
  const solids = stageSolids({ world: 'casaJabreuExt', inside: false }, { objects: new Map() });
  assert.ok(solids.some(s => s.id === 'casaJabreuExt_banco' && s.seatHeight > 0.5));
  assert.ok(solids.some(s => s.id === 'jabreu_intercom'));
});

test('estudioJabreuInt expone anclas físicas de productor/cabina/sofá y sólidos navegables sin solapamiento', () => {
  assert.deepEqual(roomBounds('estudioJabreuInt'), { width: 6.2, back: -3.6 });
  const anchors = getSetAnchors({ world: 'estudioJabreuInt', inside: true });
  const byId = Object.fromEntries(anchors.map(a => [a.id, a]));
  for (const id of ['jabreu_desk_seat', 'jabreu_vocal_booth', 'jabreu_sofa_left', 'jabreu_sofa_right', 'jabreu_sofa_lie', 'jabreu_guitar_corner']) {
    assert.ok(byId[id], `Missing studio anchor ${id}`);
  }
  const solids = stageSolids({ world: 'estudioJabreuInt', inside: true }, { objects: new Map() });
  assert.ok(seatSolid(solids, byId.jabreu_sofa_left), 'sofa left should resolve to jabreu_sofa solid');
  assert.ok(seatSolid(solids, byId.jabreu_sofa_right), 'sofa right should resolve to jabreu_sofa solid');
  assert.ok(seatSolid(solids, byId.jabreu_desk_seat), 'desk seat should resolve to jabreu_desk_seat solid');

  // Actor can walk cleanly from sofa to vocal booth entrance around coffee table and desk
  const mid = walkRoute({ x: -3.45, z: -0.2 }, { x: 3.3, z: -2.6 }, 0.5, solids, 0.33, anchors);
  assert.ok(Number.isFinite(mid.x) && Number.isFinite(mid.z) && mid.total > 5.0);
});

test('parqueCancha, paseoBarrio, street y highway habilitan zonas amplias de desplazamiento (> 18 m) y pathfinding limpio', () => {
  assert.ok(roomBounds('parqueCancha').width >= 9.5);
  assert.ok(roomBounds('paseoBarrio').width >= 11.5);
  assert.ok(roomBounds('street').width >= 10.5);
  assert.ok(roomBounds('highway').width >= 12);

  for (const world of ['parqueCancha', 'paseoBarrio', 'street']) {
    const anchors = getSetAnchors({ world, inside: false });
    assert.ok(anchors.length >= 3, `${world} should expose at least 3 anchors`);
    const solids = stageSolids({ world, inside: false }, { objects: new Map() });
    // Exterior traversal sets must NOT place an interior backWall at z=-4.34 blocking the basketball court
    if (world === 'parqueCancha') {
      assert.equal(solids.some(s => s.id === 'pared_fondo'), false, 'parqueCancha must not have interior pared_fondo');
    }
    const route = walkRoute({ x: -8.5, z: 0.5 }, { x: 8.5, z: 0.5 }, 0.5, solids, 0.33, anchors);
    assert.ok(route.total >= 16.5, `${world} traversal route should span > 16.5m (got ${route.total})`);
  }

  // Verify a full 18m walk-and-talk scene on paseoBarrio stays valid and produces smooth blocking without clamping at ±5m
  const proj = normalize({
    title: 'Recorrido Avenida M2',
    duration: 8,
    demo: false,
    setting: 'paseoBarrio',
    characters: [{ id: 'joan', name: 'Joan' }, { id: 'ciwa', name: 'Ciwa' }],
    captions: [{
      start: 0, end: 8, world: 'paseoBarrio', camera: 'tracking', light: 'day',
      actions: ['right', 'right'],
      blocking: [
        { manual: true, x: -9.5, z: -1.1, endX: 9.5, endZ: -1.1 },
        { manual: true, x: -10.4, z: -0.6, endX: 8.6, endZ: -0.6 }
      ]
    }]
  });
  assert.equal(validateProject(proj).ok, true);
  const startPose = direction(proj, 0.1).actors[0];
  const endPose = direction(proj, 7.9).actors[0];
  assert.ok(startPose.x < -8.0 && endPose.x > 8.0, `Expected full traversal across paseoBarrio, got x: ${startPose.x} -> ${endPose.x}`);
});

test('estudio_jabreu y parque_cancha pasan a ready en universe-locations e instalan puertas/props sin duplicados', () => {
  const estudio = getUniverseLocation('estudio_jabreu');
  const parque = getUniverseLocation('parque_cancha');
  assert.equal(estudio.status, 'ready');
  assert.equal(parque.status, 'ready');
  assert.deepEqual(estudio.spaces.map(s => s.world), ['casaJabreuExt', 'estudioJabreuInt']);
  assert.deepEqual(parque.spaces.map(s => s.world), ['parqueCancha', 'paseoBarrio']);

  const base = normalize({ title: 'Test Jabreu & Parque', duration: 10, demo: false, characters: [{ id: 'joan', name: 'Joan' }] });
  const r1 = applyUniverseLocationToProject(base, 'estudio_jabreu');
  assert.ok(r1.added >= 7, `Expected >= 7 studio doors+props added, got ${r1.added}`);
  assert.equal(base.objects.filter(o => o.type === 'door').length, 2);
  const r2 = applyUniverseLocationToProject(base, 'estudio_jabreu');
  assert.equal(r2.added, 0);
  assert.equal(r2.skipped, r1.added);
  const r3 = applyUniverseLocationToProject(base, 'parque_cancha');
  assert.ok(r3.added >= 4, `Expected >= 4 park props added, got ${r3.added}`);
  assert.equal(validateProject(base).ok, true);
});
