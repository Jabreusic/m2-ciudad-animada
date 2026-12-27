import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize, makeActor} from '../src/project.js';
import {actions, angles, direction} from '../src/story.js';
import {buildCapabilitiesManifest, validateProject} from '../src/schema.js';

const NEW_ACTIONS = ['dance', 'clap', 'kneel', 'facepalm', 'shrug', 'sneak', 'sneakLeft', 'bow', 'stretch', 'salute', 'panic'];
const NEW_ANGLES = ['camera', 'away', 'partner'];

function makeProject(captions) {
 return {
  schemaVersion: '2.1',
  title: 'Test Animaciones y Angulos',
  demo: false,
  duration: Math.max(8, captions[captions.length - 1].end),
  characters: [makeActor(0), makeActor(1)],
  captions
 };
}

test('new actions, angles, and headActions are registered and validate cleanly', () => {
 for (const code of NEW_ACTIONS) assert.ok(Object.hasOwn(actions, code), `missing action ${code}`);
 for (const code of NEW_ANGLES) assert.ok(Object.hasOwn(angles, code), `missing angle ${code}`);

 const manifest = buildCapabilitiesManifest();
 for (const code of NEW_ACTIONS) assert.ok(manifest.actions.includes(code));
 for (const code of NEW_ANGLES) assert.ok(manifest.angles.includes(code));
 assert.ok(manifest.headActions.includes('tiltLeft'));
 assert.ok(manifest.headActions.includes('tiltRight'));

 const raw = makeProject([
  {
   id: 's1', start: 0, end: 4, zone: 0, space: 'outside', camera: 'duo', speaker: 0, text: 'A bailar.',
   actions: ['dance', 'clap'],
   angles: ['camera', 'partner'],
   layers: [{headAction: 'tiltLeft'}, {headAction: 'shake'}]
  },
  {
   id: 's2', start: 4, end: 8, zone: 0, space: 'outside', camera: 'duo', speaker: 1, text: 'Sigilo total.',
   actions: ['sneak', 'facepalm'],
   angles: ['away', 'camera'],
   layers: [{headAction: 'tiltRight'}, null]
  }
 ]);

 const report = validateProject(raw);
 assert.equal(report.ok, true);
 assert.deepEqual(report.warnings, []);
});

test('camera, away, and partner angles resolve orientation flags and 3D yaw accurately', () => {
 const raw = makeProject([
  {
   id: 'ang1', start: 0, end: 6, zone: 0, space: 'outside', camera: 'duo', speaker: -1, text: '',
   actions: ['idle', 'idle'],
   angles: ['camera', 'away']
  },
  {
   id: 'ang2', start: 6, end: 10, zone: 0, space: 'outside', camera: 'duo', speaker: -1, text: '',
   actions: ['idle', 'idle'],
   angles: ['partner', 'partner'],
   blocking: [
    {visible: true, manual: true, x: -2, endX: -2, z: -0.5, endZ: -0.5},
    {visible: true, manual: true, x: 2, endX: 2, z: 1.5, endZ: 1.5}
   ]
  }
 ]);
 const proj = normalize(raw);

 const f1 = direction(proj, 2.0);
 assert.equal(f1.actors[0].lookCamera, true);
 assert.equal(f1.actors[0].lookAway, false);
 assert.equal(f1.actors[1].lookCamera, false);
 assert.equal(f1.actors[1].lookAway, true);

 const f2 = direction(proj, 7.5);
 const expectedYaw0 = Math.atan2(2 - (-2), 1.5 - (-0.5));
 const expectedYaw1 = Math.atan2((-2) - 2, (-0.5) - 1.5);
 assert.ok(Math.abs(f2.actors[0].worldYaw - expectedYaw0) < 1e-4, 'actor 0 should face actor 1 in X/Z');
 assert.ok(Math.abs(f2.actors[1].worldYaw - expectedYaw1) < 1e-4, 'actor 1 should face actor 0 in X/Z');
});

test('sneak and sneakLeft locomote smoothly at stealth speed and scrub deterministically', () => {
 const raw = makeProject([
  {
   id: 'sn1', start: 0, end: 4, zone: 0, space: 'outside', camera: 'wide', speaker: -1, text: '',
   actions: ['sneakLeft', 'sneak'],
   angles: ['auto', 'auto'],
   blocking: [
    {visible: true, manual: false, x: -2, endX: -2, z: 0, endZ: 0},
    {visible: true, manual: false, x: 2, endX: 2, z: 0, endZ: 0}
   ]
  },
  {
   id: 'sn2', start: 4, end: 8, zone: 0, space: 'outside', camera: 'wide', speaker: -1, text: '',
   actions: ['salute', 'panic'],
   angles: ['front', 'front']
  }
 ]);
 const proj = normalize(raw);

 const a0 = direction(proj, 0.2);
 const a1 = direction(proj, 2.2);
 assert.equal(a1.actors[0].walking, true);
 assert.equal(a1.actors[0].running, false);
 assert.ok(a1.actors[0].x < a0.actors[0].x, 'sneakLeft should advance left');
 assert.ok(a0.actors[0].x - a1.actors[0].x < 1.3, 'sneakLeft should be slower than normal walk');

 assert.equal(a1.actors[1].walking, true);
 assert.ok(a1.actors[1].x > a0.actors[1].x, 'sneak should advance right');
 assert.ok(a1.actors[1].x - a0.actors[1].x < 1.3, 'sneak should be slower than normal walk');

 // Blend into salute / panic right after scene cut and verify determinism
 const blendFrame1 = direction(proj, 4.12);
 const blendFrame2 = direction(proj, 4.12);
 assert.equal(blendFrame1.actors[0].action, 'salute');
 assert.equal(blendFrame1.actors[0].previousPose?.action, 'sneakLeft');
 assert.ok(blendFrame1.actors[0].actionBlend > 0 && blendFrame1.actors[0].actionBlend < 1);
 assert.deepEqual(
  {x: blendFrame1.actors[0].x, yaw: blendFrame1.actors[0].worldYaw, blend: blendFrame1.actors[0].actionBlend},
  {x: blendFrame2.actors[0].x, yaw: blendFrame2.actors[0].worldYaw, blend: blendFrame2.actors[0].actionBlend}
 );
});

test('all 11 new actions evaluate finite poses across scrubbing', () => {
 const captions = NEW_ACTIONS.map((act, idx) => ({
  id: 'act_' + act,
  start: idx * 2,
  end: (idx + 1) * 2,
  zone: 0,
  space: 'outside',
  camera: 'duo',
  speaker: -1,
  text: '',
  actions: [act, 'idle'],
  angles: ['front', 'front']
 }));
 const proj = normalize(makeProject(captions));
 for (let t = 0.1; t < captions.length * 2; t += 0.5) {
  const frame = direction(proj, t);
  for (const actor of frame.actors) {
   assert.ok(Number.isFinite(actor.x));
   assert.ok(Number.isFinite(actor.z));
   assert.ok(Number.isFinite(actor.worldYaw));
   assert.ok(Number.isFinite(actor.walkWeight));
  }
 }
});
