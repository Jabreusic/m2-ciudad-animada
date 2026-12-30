import fs from 'node:fs';
import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';

const astraDemo = JSON.parse(fs.readFileSync(new URL('../demos/astra-v4.json', import.meta.url), 'utf8'));
const cap03 = JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json', import.meta.url), 'utf8'));
const cast = ['ciwa', 'japosai', 'lia', 'joan', 'yeya'].map((id) => cap03.characters.find((c) => c.id === id));

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  // 1. Prioridad 1 visual sheet: real astra-v4 sit-down, seated listening, and stand-up continuity
  const p1B64 = await evalJS(`(() => {
    const p = ${JSON.stringify(astraDemo)};
    p.metadata = {
      ...(p.metadata || {}),
      m2UnifiedRig: {
        enabled: true, engine: 'm2-unified-rig-v1',
        baseVersion: 'v2', motionVersion: 'v3', skinVersion: 'v3',
        wardrobeVersion: 'v4', garmentVersion: 'mesh2', anatomyVersion: 'v1',
        visualVersion: 'cartoon9', visualBackend: 'gpu', naturalActing: true
      }
    };
    M2.setProject(p);
    M2.resize(640, 360);
    const times = [12.8, 13.0, 13.25, 13.6, 15.0, 15.6, 16.05, 16.3];
    const labels = ['t=12.8s pie', 't=13.0s inicio sentar', 't=13.25s transf. peso', 't=13.6s Joan sentado', 't=15.0s Alex sentar', 't=15.6s ambos sentados', 't=16.05s Alex levanta', 't=16.3s peso->paso'];
    const c = document.createElement('canvas'); c.width = 1280; c.height = 1440;
    const ctx = c.getContext('2d');
    times.forEach((t, i) => {
      M2.renderAt(t);
      const x = (i % 2) * 640, y = Math.floor(i / 2) * 360;
      ctx.drawImage(M2.engine.canvas, x, y, 640, 360);
      ctx.fillStyle = 'rgba(10,16,28,0.82)'; ctx.fillRect(x + 12, y + 10, 230, 28);
      ctx.fillStyle = '#ffdc86'; ctx.font = 'bold 15px Montserrat, Arial';
      ctx.fillText(labels[i], x + 20, y + 29);
    });
    return c.toDataURL('image/jpeg', 0.92).split(',')[1];
  })()`);
  fs.writeFileSync('demos/victor-sprint02-p1-seat-continuity.jpg', Buffer.from(p1B64, 'base64'));

  // 2. Prioridad 2 visual sheet: Anime V1 + multi-anatomy scapular girdle + semantic head reach + cast-wide elasticity
  const p2B64 = await evalJS(`(async () => {
    const mod = await import('/src/animation-lab/rig3d/unified-renderer.js');
    const chars = ${JSON.stringify(cast)};
    const qBase = { ...mod.DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9', visualBackend: 'gpu' };
    const qAnime = { ...qBase, animeV1: { enabled: true, intensity: 1.0 } };
    const panels = [
      { spec: chars[1], idx: 1, label: 'Japosai · handsOnHead 0° (clavícula)', t: 1.0, cfg: qBase, pose: { action: 'handsOnHead', upperAction: 'handsOnHead', expression: 'shock', relYaw: 0, elapsed: 1 } },
      { spec: chars[0], idx: 0, label: 'Ciwa · facepalm 45° (frente)', t: 1.0, cfg: qBase, pose: { action: 'facepalm', upperAction: 'facepalm', expression: 'sad', relYaw: Math.PI / 4, elapsed: 1 } },
      { spec: chars[2], idx: 2, label: 'Lía · headReach chin 90°', t: 1.0, cfg: qBase, pose: { action: 'think', upperAction: 'think', expression: 'neutral', relYaw: Math.PI / 2, elapsed: 1, headReach: { kind: 'chin', slot: 'right', weight: 1 } } },
      { spec: chars[4], idx: 4, label: 'Yeya · headReach crown 45°', t: 1.0, cfg: qBase, pose: { action: 'idle', upperAction: 'idle', expression: 'happy', relYaw: Math.PI / 4, elapsed: 1, headReach: { kind: 'crown', slot: 'right', weight: 1 } } },
      { spec: chars[1], idx: 1, label: 'Japosai · elasticidad +16% 45°', t: 1.672, cfg: { ...qBase, cartoonElasticity: { cues: [{ actor: 'japosai', start: 1.0, duration: 1.6, strength: 1 }] } }, pose: { action: 'shock', upperAction: 'shock', expression: 'shock', relYaw: Math.PI / 4, elapsed: 0.67 } },
      { spec: chars[3], idx: 3, label: 'Joan · Anime V1 uppercut 45°', t: 0.16, cfg: qAnime, pose: { action: 'uppercut', upperAction: 'uppercut', expression: 'angry', relYaw: Math.PI / 4, elapsed: 0.16 } },
      { spec: chars[0], idx: 0, label: 'Ciwa · Anime V1 powerUp 0°', t: 0.35, cfg: qAnime, pose: { action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: 0, elapsed: 0.35 } },
      { spec: chars[3], idx: 3, label: 'Joan · Anime V1 punch 180°', t: 0.15, cfg: qAnime, pose: { action: 'punch', upperAction: 'punch', expression: 'angry', relYaw: Math.PI, elapsed: 0.15 } }
    ];
    const out = document.createElement('canvas'); out.width = 1280; out.height = 1080;
    const octx = out.getContext('2d');
    octx.fillStyle = '#182230'; octx.fillRect(0, 0, out.width, out.height);
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      const cv = document.createElement('canvas'); cv.width = 320; cv.height = 540;
      const g = cv.getContext('2d');
      g.fillStyle = '#e7dcc5'; g.fillRect(0, 0, 320, 470);
      g.fillStyle = '#b99c7c'; g.fillRect(0, 470, 320, 70);
      const r = mod.createUnifiedActorRenderer(p.spec, p.idx);
      const rep = r(g, p.t, p.pose, p.cfg);
      const col = i % 4, row = Math.floor(i / 4);
      octx.drawImage(cv, col * 320, row * 540);
      octx.fillStyle = 'rgba(10,16,28,0.84)'; octx.fillRect(col * 320 + 6, row * 540 + 6, 308, 28);
      octx.fillStyle = '#8ef0d0'; octx.font = 'bold 13px Montserrat, Arial';
      octx.fillText(p.label, col * 320 + 12, row * 540 + 24);
      octx.fillStyle = 'rgba(10,16,28,0.78)'; octx.fillRect(col * 320 + 6, row * 540 + 506, 308, 26);
      octx.fillStyle = '#ffd98a'; octx.font = '12px monospace';
      const sg = rep.telemetry.scapularGirdle?.right;
      octx.fillText('armErr=' + rep.telemetry.maxArmLenError3D.toExponential(0) + ' el=' + (rep.telemetry.cartoonElasticity || 0).toFixed(2) + ' clav=' + (sg ? sg.elevationDeg + '°' : '-'), col * 320 + 12, row * 540 + 523);
    }
    return out.toDataURL('image/jpeg', 0.92).split(',')[1];
  })()`);
  fs.writeFileSync('demos/victor-sprint02-p2-anime-scapular-elastic.jpg', Buffer.from(p2B64, 'base64'));
  console.log('Saved P1 & P2 visual sheets. pageErrors:', pageErrors.length);
  if (pageErrors.length) { console.error(pageErrors); process.exitCode = 1; }
}, { page: 'index', probe: '!!window.M2?.ready', timeout: 120000, webgl: true });
