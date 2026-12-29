import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import { vehicleTypes, vehicleSeatLayouts, normalizeVehicle, evaluateVehicles, getSeatWorldPose, createVehicleMesh } from '../src/vehicles.js';
import { worldArchetypes, createWorld } from '../src/world-builder.js';
import { getSetAnchors } from '../src/anchors.js';
import { stageSolids, seatSolid } from '../src/stage-solids.js';
import { normalize } from '../src/project.js';
import { validateProject } from '../src/schema.js';

test('carroConcho exterior 3D admite exactamente 7 personas (1 chofer + 2 alante + 4 atrás) y anima sin errores', () => {
  assert.ok(vehicleTypes.carroConcho);
  const layout = vehicleSeatLayouts.carroConcho;
  assert.equal(layout.length, 7, 'Carro concho debe tener 7 plazas exactas');
  assert.equal(layout[0].role, 'driver');
  // Fila delantera: z > 0 -> 3 plazas (chofer + 2 pasajeros delante)
  const front = layout.filter(s => s.z > 0);
  const rear = layout.filter(s => s.z < 0);
  assert.equal(front.length, 3, 'Fila delantera debe tener chofer + 2 pasajeros = 3');
  assert.equal(rear.length, 4, 'Fila trasera debe tener 4 pasajeros');

  // Todas las posiciones X dentro de cada fila son distintas para no solaparse
  assert.equal(new Set(front.map(s => s.x)).size, 3);
  assert.equal(new Set(rear.map(s => s.x)).size, 4);

  const chars = Array.from({ length: 7 }, (_, i) => ({ id: 'p' + i, name: 'P' + i }));
  const proj = normalize({
    title: 'Concho lleno',
    duration: 6,
    demo: false,
    setting: 'paseoBarrio',
    characters: chars,
    vehicles: [{
      id: 'concho_1',
      type: 'carroConcho',
      driver: 'p0',
      passengers: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'],
      x: -4,
      z: 1.5,
      yaw: Math.PI / 2
    }],
    events: [
      { type: 'vehicleMove', vehicleId: 'concho_1', at: 0.5, end: 5.5, x: -6, z: 1.5, endX: 6, endZ: 1.5 }
    ],
    captions: [{ start: 0, end: 6, world: 'paseoBarrio' }]
  });
  assert.equal(validateProject(proj).ok, true);

  const ev = evaluateVehicles(proj, 3.0);
  const v = ev.vehicles.get('concho_1');
  assert.deepEqual(v.seats, [0, 1, 2, 3, 4, 5, 6]);
  for (let s = 0; s < 7; s++) {
    const pose = getSeatWorldPose(v, s);
    assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.z));
  }

  const mesh = createVehicleMesh(v);
  assert.ok(mesh.group.children.length > 0);
  assert.doesNotThrow(() => mesh.update(v, 3.0));
});

test('guagua pública / voladora exterior 3D admite 8 personas (chofer + cobrador en puerta + 6 pasajeros) y anima', () => {
  assert.ok(vehicleTypes.guagua);
  const layout = vehicleSeatLayouts.guagua;
  assert.equal(layout.length, 8);
  assert.equal(layout[0].role, 'driver');
  assert.equal(layout[1].role, 'cobrador');

  const chars = Array.from({ length: 8 }, (_, i) => ({ id: 'g' + i, name: 'G' + i }));
  const v = normalizeVehicle({
    id: 'guagua_m2',
    type: 'guagua',
    driver: 'g0',
    passengers: ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'],
    x: 0,
    z: 1.4,
    yaw: Math.PI / 2
  }, 0, chars);
  assert.deepEqual(v.seats, [0, 1, 2, 3, 4, 5, 6, 7]);

  const mesh = createVehicleMesh(v);
  assert.ok(mesh.group.children.length > 0);
  assert.doesNotThrow(() => mesh.update({ ...v, speed: 3.5, engineOn: true, wheelAngle: 4.2, pitch: 0.02, tilt: 0 }, 2.1));
});

test('carroConchoInt y guaguaInt construyen, animan día/noche y exponen sus anclajes y sólidos completos', () => {
  const cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 200);
  cam.position.set(0, 2.2, 6.2);

  for (const key of ['carroConchoInt', 'guaguaInt', 'carInterior', 'busInterior']) {
    assert.ok(worldArchetypes[key], `Missing archetype ${key}`);
    const w = createWorld(key, { seed: 2026 });
    assert.ok(w.group.children.length > 0);
    for (const light of ['day', 'night', 'neon', 'off']) {
      assert.doesNotThrow(() => w.update(2.4, light === 'off' ? 0 : 1, cam, { light }));
    }
  }

  // Carro concho interior: 7 anclajes exactos (chofer + 2 delante + 4 atrás) con seatSolid resuelto
  const conchoAnchors = getSetAnchors({ world: 'carroConchoInt', inside: true });
  const conchoIds = ['concho_chofer', 'concho_delante_1', 'concho_delante_2', 'concho_atras_1', 'concho_atras_2', 'concho_atras_3', 'concho_atras_4'];
  assert.equal(conchoAnchors.length, 7);
  const conchoSolids = stageSolids({ world: 'carroConchoInt', inside: true }, { objects: new Map() });
  for (const id of conchoIds) {
    const a = conchoAnchors.find(x => x.id === id);
    assert.ok(a, `Missing concho anchor ${id}`);
    assert.ok(seatSolid(conchoSolids, a), `Missing seatSolid for ${id}`);
  }

  // Guagua interior: chofer + 5 asientos + cobrador + 2 pasillo de pie
  const guaguaAnchors = getSetAnchors({ world: 'guaguaInt', inside: true });
  const guaguaSolids = stageSolids({ world: 'guaguaInt', inside: true }, { objects: new Map() });
  for (const id of ['guagua_chofer', 'guagua_asiento_1', 'guagua_asiento_2', 'guagua_asiento_3', 'guagua_asiento_4', 'guagua_asiento_5', 'guagua_cobrador', 'guagua_pasillo_1', 'guagua_pasillo_2']) {
    const a = guaguaAnchors.find(x => x.id === id);
    assert.ok(a, `Missing guagua anchor ${id}`);
    if (a.mode === 'sit') assert.ok(seatSolid(guaguaSolids, a), `Missing seatSolid for ${id}`);
  }
});
