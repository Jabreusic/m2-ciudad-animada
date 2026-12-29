// Visual sheet generator for Fase 3 Migration (15 locomotion, floor-posture, expressiveness & moto/car mount actions).
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve('.');
const OUT = resolve(ROOT, 'demos/animation-lab/antigravity-visual/phase3');
mkdirSync(OUT, { recursive: true });

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const { createUnifiedActorRenderer, UNIFIED_RIG_ID } = await import('/src/animation-lab/rig3d/unified-renderer.js');
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const byId = Object.fromEntries(cap.characters.map((c, i) => [c.id, { spec: c, idx: i }]));
    const CFG = { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', skinVersion: 'v3', motionVersion: 'v3', wardrobeVersion: 'v4', garmentVersion: 'mesh2', anatomyVersion: 'v1', naturalActing: true };

    const panels = [
      ['jump (arco aéreo)', 'jump', 'ciwa', 'happy', 0.45, 0.55, {}],
      ['kneel (rodilla en piso)', 'kneel', 'joan', 'neutral', 0.95, 0.6, {}],
      ['sneak (sigilo)', 'sneak', 'alex', 'suspicious', 1.10, 0.45, {}],
      ['limp (cojera)', 'limp', 'japosai', 'tired', 0.85, 0.35, {}],
      ['dance (baile)', 'dance', 'ciwa', 'happy', 0.25, 0.42, {}],
      ['bow (reverencia)', 'bow', 'lia', 'neutral', 1.05, 0.6, {}],
      ['stretch (estirarse)', 'stretch', 'chris', 'happy', 0.30, 0.78, {}],
      ['salute (saludo militar)', 'salute', 'joan', 'determined', 0.20, 0.5, {}],
      ['work (teclear)', 'work', 'lia', 'neutral', 0.45, 0.5, {}],
      ['flex (presumir músculos)', 'flex', 'alex', 'smirk', 0.15, 0.5, {}],
      ['lie (acostado 90°)', 'lie', 'joan', 'tired', 1.55, 0.8, {}],
      ['fall (caída 75°)', 'fall', 'ciwa', 'shock', 1.25, 0.65, {}],
      ['faint (desmayo)', 'faint', 'yeya', 'exhausted', 1.20, 1.15, {}],
      ['ride · MOTO ¾ (manillar+estribos)', 'ride', 'joan', 'determined', 0.75, 0.4, { vehicleId: 'motorcycle_1', showVehicleMount: true }],
      ['ride · MOTO frente (piernas sep.)', 'ride', 'joan', 'determined', 0.08, 0.4, { vehicleId: 'motorcycle_1', showVehicleMount: true }],
      ['ride · AUTO ¾ (volante+pedales)', 'ride', 'alex', 'happy', 0.65, 0.4, { vehicleId: 'car_sedan', showVehicleMount: true }]
    ];

    const cw = 320, ch = 340, cols = 4, rows = 4;
    const cv = document.createElement('canvas'); cv.width = cw * cols; cv.height = ch * rows + 42;
    const g = cv.getContext('2d');
    g.fillStyle = '#0e1720'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#8df1d6'; g.font = 'bold 18px system-ui';
    g.fillText('FASE 3 · LOCOMOCIÓN ESPECIAL, POSTURAS DE PISO Y VEHÍCULOS (MOTO / AUTO) EN RIG 3D UNIFICADO', 16, 28);

    const renderers = {};
    for (const [i, [label, act, id, expr, yaw, t, extra]] of panels.entries()) {
      const col = i % cols, row = Math.floor(i / cols);
      const x = col * cw, y = 42 + row * ch;
      g.fillStyle = '#efe2c8'; g.fillRect(x + 5, y + 5, cw - 10, ch - 10);
      g.fillStyle = '#cf936c'; g.fillRect(x + 5, y + ch - 56, cw - 10, 51);
      if (!renderers[id]) renderers[id] = createUnifiedActorRenderer(byId[id].spec, byId[id].idx);
      const off = document.createElement('canvas'); off.width = 320; off.height = 540;
      const og = off.getContext('2d');
      const rep = renderers[id](og, t, { action: act, upperAction: act, expression: expr, relYaw: yaw, elapsed: t, cueElapsed: t, cueDuration: 3, ...extra }, CFG);
      g.drawImage(off, x + 52, y + 18, 216, 304);
      g.fillStyle = '#132231'; g.fillRect(x + 5, y + 5, cw - 10, 26);
      g.fillStyle = extra.vehicleId ? '#f3bf72' : '#8df1d6'; g.font = 'bold 12px system-ui';
      g.fillText(label, x + 12, y + 22);
      const colCount = rep.telemetry.garmentMesh ? Object.values(rep.telemetry.garmentMesh).filter(Boolean).reduce((a, m) => a + (m.collapsed || 0), 0) : 0;
      g.fillStyle = '#201d31'; g.font = '11px system-ui';
      g.fillText('col=' + colCount + ' · armErr=' + (rep.telemetry.maxArmLenErr ?? 0).toFixed(3), x + 12, y + ch - 12);
    }

    return cv.toDataURL('image/png').split(',')[1];
  })()`);
  if (pageErrors.length) throw new Error('Page errors: ' + pageErrors.join('; '));
  writeFileSync(resolve(OUT, 'phase3-locomotion-vehicles-sheet.png'), Buffer.from(res, 'base64'));
  console.log('Generated phase3-locomotion-vehicles-sheet.png (0 pageErrors)');
}, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 45000, rootDir: ROOT });
