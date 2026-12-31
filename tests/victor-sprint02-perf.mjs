import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { normalize } from '../src/project.js';
import { direction } from '../src/story.js';
import { sampleContinuity } from '../src/animation-lab/rig3d/continuity.js';
import { createUnifiedActorRenderer, DEFAULT_UNIFIED_RIG_CONFIG } from '../src/animation-lab/rig3d/unified-renderer.js';
import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';

const label = process.argv[2] || 'measure';
const demoRaw = JSON.parse(fs.readFileSync(new URL('../demos/astra-v4.json', import.meta.url), 'utf8'));
const demo = normalize(demoRaw);
const renderers = demo.characters.map((c, i) => createUnifiedActorRenderer(c, i));
const cfg = { ...DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9' };

// 1. CPU headless rig-solve benchmark (120 frames, t=12.0..17.0s covering sit-down, seated dialogue, stand-up)
const cpuFrames = 120;
const tCpu0 = performance.now();
for (let f = 0; f < cpuFrames; f++) {
  const t = 12 + f / 24;
  const sc = sampleContinuity(demo, direction(demo, t), t, (at) => direction(demo, at, false, false));
  for (let i = 0; i < sc.actors.length; i++) {
    const a = sc.actors[i];
    if (!a.visible) continue;
    renderers[i](null, t, {
      ...a,
      solveOnly: true,
      relYaw: a.worldYaw,
      cameraYaw: 0,
      scale: 1,
      spriteWorld: { x: a.x, y: 0.15, z: a.z },
      performanceTime: t
    }, cfg);
  }
}
const cpuMs = performance.now() - tCpu0;

// 2. Real Chromium GPU/CPU render benchmark on identical 48 frames (t=12.0..14.0s, 640x360)
const projForBrowser = {
  ...demoRaw,
  metadata: {
    ...(demoRaw.metadata || {}),
    m2UnifiedRig: {
      ...DEFAULT_UNIFIED_RIG_CONFIG,
      visualVersion: 'cartoon9',
      visualBackend: 'gpu'
    }
  }
};
let browserStats = null;
await withComparatorPage(async ({ evalJS, pageErrors }) => {
  browserStats = await evalJS(`(() => {
    const p = ${JSON.stringify(projForBrowser)};
    M2.setProject(p);
    M2.resize(640, 360);
    M2.renderAt(12.0);
    const N = 48;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) M2.renderAt(12.0 + i / 24);
    const totalMs = performance.now() - t0;
    const backends = M2.engine.actors.map((a) => ({
      id: a.id,
      head: a.unifiedReport?.telemetry?.cartoon9Head?.backend || null,
      shirt: a.unifiedReport?.telemetry?.shirt5?.backend || null
    }));
    return { frames: N, totalMs: +totalMs.toFixed(1), msPerFrame: +(totalMs / N).toFixed(2), backends };
  })()`);
  if (pageErrors.length) browserStats.pageErrors = pageErrors;
}, { page: 'index', probe: '!!window.M2?.ready', timeout: 90000, webgl: true });

console.log(JSON.stringify({
  label,
  cpuSolve: { frames: cpuFrames, totalMs: +cpuMs.toFixed(1), msPerFrame: +(cpuMs / cpuFrames).toFixed(2) },
  browserGpuRender: browserStats
}, null, 2));
