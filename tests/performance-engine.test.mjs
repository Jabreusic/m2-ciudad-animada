import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSkeleton, v3CastPresets } from '../src/character-v3.js';
import { actions } from '../src/story.js';
import {
  PERFORMANCE_ENGINE_ID,
  resolvePerformanceConfig,
  withExperimentalPerformance,
  resolveActionDirective,
  actingProgress,
  evalMonotoneSpline,
  evalMovingHold,
  computeOverlapTimes,
  solveFootLockAndWeight,
  solveTwoBoneIK,
  evaluateRig,
  solveSoftSecondary,
  evaluatePerformanceActor
} from '../src/performance-engine/index.js';
import {
  SCENE_DURATION,
  STAGE,
  buildComparatorProjectJson,
  samplePerformanceJaposai,
  rigToStage
} from '../src/performance-engine/comparator-scene.js';

test('explicit experimental mode is opt-in and never mutates or activates on legacy projects', () => {
  const legacyV1 = { title: 'Legacy', characters: [{ name: 'Tito', color: '#f4ac41' }] };
  const legacyV4 = { title: 'V4', renderEngine: 'v4', characters: [structuredClone(v3CastPresets.japosai)] };
  const snapV1 = JSON.stringify(legacyV1);

  assert.equal(resolvePerformanceConfig(legacyV1).enabled, false);
  assert.equal(resolvePerformanceConfig(legacyV4).enabled, false);
  assert.equal(JSON.stringify(legacyV1), snapV1, 'Legacy project object must not be mutated');

  const optIn = withExperimentalPerformance(legacyV1);
  assert.equal(resolvePerformanceConfig(optIn).enabled, true);
  assert.equal(resolvePerformanceConfig(optIn).engineId, PERFORMANCE_ENGINE_ID);
  assert.equal(JSON.stringify(legacyV1), snapV1, 'withExperimentalPerformance must clone without mutating source');
});

test('acting curves exhibit anticipation dip, acceleration drive, overshoot, and exact settle', () => {
  const opts = { anticipation: 0.14, antEnd: 0.24, driveEnd: 0.68, overshoot: 0.12 };
  assert.equal(actingProgress(0, opts), 0);
  assert.equal(actingProgress(1, opts), 1);

  // Anticipation dips below 0 before driving forward
  assert.ok(actingProgress(0.18, opts) < -0.05, 'Anticipation phase must dip negative');
  // Drive peaks above 1.0 (overshoot) near driveEnd
  assert.ok(actingProgress(0.68, opts) > 1.08, 'Drive must overshoot slightly before recovery');
  // Settle decays smoothly back toward 1.0
  assert.ok(Math.abs(actingProgress(0.98, opts) - 1.0) < 0.02, 'Recovery must settle cleanly near 1.0');

  // Monotone spline stays monotonic between monotone keys
  const keys = [{ t: 0, v: -0.8 }, { t: 1, v: 0.0 }, { t: 2, v: 1.0 }];
  let prev = -Infinity;
  for (let i = 0; i <= 20; i++) {
    const { value } = evalMonotoneSpline(keys, i * 0.1);
    assert.ok(value >= prev - 1e-9, 'Monotone cubic spline must not oscillate');
    prev = value;
  }

  // Turn-lead overlap: eyes & head lead chest & pelvis
  const ot = computeOverlapTimes(10.0, null, 'turnLead');
  assert.ok(ot.eyes > ot.head && ot.head > ot.chest && ot.chest > ot.pelvis);

  // Moving hold stays alive (non-constant across time)
  const h1 = evalMovingHold(1.0, 0);
  const h2 = evalMovingHold(2.2, 0);
  assert.notEqual(h1.breath, h2.breath);
});

test('analytical 2-bone Soft-IK reaches targets accurately without popping or NaN', () => {
  const root = [100, 200];
  const l1 = 60, l2 = 60;

  // Reachable target inside soft zone
  const r1 = solveTwoBoneIK(root, [160, 260], l1, l2, 1, { softRatio: 0.94 });
  assert.equal(r1.reached, true);
  assert.ok(Math.hypot(r1.end[0] - 160, r1.end[1] - 260) < 0.5);
  assert.ok(Math.abs(Math.hypot(r1.joint[0] - root[0], r1.joint[1] - root[1]) - l1) < 0.5);
  assert.ok(Math.abs(Math.hypot(r1.end[0] - r1.joint[0], r1.end[1] - r1.joint[1]) - l2) < 0.5);

  // Over-extended target softens smoothly below hard maxLen (prevents snap/pop)
  const rOver = solveTwoBoneIK(root, [100, 380], l1, l2, 1, { softRatio: 0.94 });
  const distOver = Math.hypot(rOver.end[0] - root[0], rOver.end[1] - root[1]);
  assert.ok(distOver < l1 + l2 && distOver > (l1 + l2) * 0.94);

  // Degenerate zero-distance target remains finite
  const rZero = solveTwoBoneIK(root, root, l1, l2, 1);
  assert.ok(Number.isFinite(rZero.joint[0]) && Number.isFinite(rZero.end[1]));
});

test('foot-lock pins planted feet to exact groundY and prevents floor detachment', () => {
  const skel = computeSkeleton(v3CastPresets.japosai, 0);
  const locked = solveFootLockAndWeight(skel, 0.2, { x: 18, y: -40, weightBias: -0.6 }, {
    left: { lock: 1, pinX: 128, liftY: 0, roll: 0 },
    right: { lock: 1, pinX: 186, liftY: 0, roll: 0 }
  });
  assert.equal(locked.left.soleX, 128);
  assert.equal(locked.left.soleY, skel.footY);
  assert.equal(locked.right.soleY, skel.footY);
  assert.equal(locked.left.grounded, true);
  // Pelvis clamped so it cannot pull locked legs beyond max reach
  const distL = Math.hypot(locked.pelvisPos[0] - locked.left.ankle[0], locked.pelvisPos[1] - locked.left.ankle[1]);
  assert.ok(distL <= (skel.upperLegLen + skel.lowerLegLen) * 1.02);
});

test('deterministic soft-body secondary physics reacts to acceleration and is 100% scrub-safe', () => {
  const driver = (tau) => {
    const x = 160 + Math.sin(tau * 6) * 28;
    const y = 240 + Math.cos(tau * 4) * 10;
    return { headPos: [x, y - 80], headRot: 0, chestPos: [x, y], chestRot: 0, pelvisPos: [x, y + 80] };
  };
  const a = solveSoftSecondary(driver, 2.4);
  const b = solveSoftSecondary(driver, 2.4);
  assert.deepEqual(a, b, 'Repeated evaluation at identical t must be bit-identical');
  assert.ok(Math.abs(a.hair.x) > 0.2 || Math.abs(a.cloth.x) > 0.2, 'Spring physics must deflect under dynamic motion');
});

test('existing M2 JSON action vocabulary maps cleanly to performance directives', () => {
  const skel = computeSkeleton(v3CastPresets.japosai, 0);
  for (const act of ['idle', 'sit', 'standUp', 'talk', 'argue', 'shock', 'doubleTake', 'eyebrowRaise', 'shrug', 'sad', 'crouch', 'bow', 'right', 'left']) {
    assert.ok(Object.hasOwn(actions, act), `Expected ${act} in M2 actions`);
    const d = resolveActionDirective(act, { elapsed: 0.4, t: 1.2 }, skel);
    assert.ok(Number.isFinite(d.pelvisY) && Number.isFinite(d.lumbarBend));
  }
});

test('20s comparator scene preserves Japosai/Ciwa proportions, exact glass contact, and silent reaction', () => {
  const { v3Project, v4Project, performanceProject } = buildComparatorProjectJson();
  assert.equal(v3Project.duration, SCENE_DURATION);
  assert.equal(v4Project.duration, SCENE_DURATION);
  assert.equal(performanceProject.duration, SCENE_DURATION);
  assert.equal(resolvePerformanceConfig(v3Project).enabled, false);
  assert.equal(resolvePerformanceConfig(v4Project).enabled, false);
  assert.equal(resolvePerformanceConfig(performanceProject).enabled, true);

  const jSpec = performanceProject.characters[0];
  const skelJ = computeSkeleton(jSpec, 0);
  const drawScaleJ = STAGE.baseScale * 1.02;

  // Verify exact glass grasp contact at t = 7.40s
  const atReach = evaluatePerformanceActor(jSpec, 0, 7.40, (tau) => samplePerformanceJaposai(tau, skelJ, drawScaleJ), performanceProject);
  const handStage = rigToStage(atReach.rig.arms.left.hand, STAGE.japosaiX, drawScaleJ, skelJ);
  const dist = Math.hypot(handStage[0] - STAGE.glassRestStage[0], handStage[1] - STAGE.glassRestStage[1]);
  assert.ok(dist < 1.5, `Expected hand-to-glass distance < 1.5px, got ${dist.toFixed(2)}px`);

  // Verify silent reaction (Japosai never speaks across 0..20s)
  for (let t = 0; t <= 20; t += 0.5) {
    const ev = evaluatePerformanceActor(jSpec, 0, t, (tau) => samplePerformanceJaposai(tau, skelJ, drawScaleJ), performanceProject);
    assert.equal(ev.state.speaking, false, `Japosai must not speak at t=${t}s`);
  }
});
