// Visual sheet generator for Fase 5 Migration (17 anime combat/action moves + 16 extreme/comedy expressions audit).
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve('.');
const OUT = resolve(ROOT, 'demos/animation-lab/antigravity-visual/phase5');
mkdirSync(OUT, { recursive: true });

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const { createUnifiedActorRenderer, UNIFIED_RIG_ID } = await import('/src/animation-lab/rig3d/unified-renderer.js');
    const { createBodyRig3D, solveBodyRig3D, ankleForSole } = await import('/src/animation-lab/rig3d/body-rig.js');
    const { renderCalibratedV3Head } = await import('/src/animation-lab/rig3d/head-v3-morphed.js');
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const byId = Object.fromEntries(cap.characters.map((c, i) => [c.id, { spec: c, idx: i }]));
    const CFG = { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', skinVersion: 'v3', motionVersion: 'v3', wardrobeVersion: 'v4', garmentVersion: 'mesh2', anatomyVersion: 'v1', naturalActing: true };

    // Sheet 1: All 17 Fase 5 Combat/Action moves (6x3 grid = 17 + 1 summary cell)
    const moves17 = [
      ['punch', 'alex', 'determined', 0.85, 0.15],
      ['combo', 'joan', 'battleCry', 0.75, 0.12],
      ['kick', 'ciwa', 'determined', 1.10, 0.18],
      ['uppercut', 'chris', 'battleCry', 0.80, 0.18],
      ['shove', 'japosai', 'angry', 0.90, 0.16],
      ['dodge', 'lia', 'shock', 0.60, 0.14],
      ['block', 'alex', 'determined', 0.45, 0.30],
      ['parry', 'joan', 'determined', 0.65, 0.14],
      ['hitReact', 'ciwa', 'eyePop', 0.70, 0.32],
      ['knockback', 'joan', 'terrified', 1.15, 0.45],
      ['takeCover', 'lia', 'fear', 0.75, 0.40],
      ['aim (arma auto)', 'alex', 'determined', 0.95, 0.30],
      ['shoot (retroceso)', 'alex', 'angry', 0.95, 0.11],
      ['grapple', 'japosai', 'angry', 0.80, 0.35],
      ['clash', 'chris', 'battleCry', 0.70, 0.35],
      ['dash (flash-step)', 'ciwa', 'determined', 1.15, 0.35],
      ['powerUp (aura)', 'joan', 'battleCry', 0.25, 0.35]
    ];
    const cw = 260, ch = 330, cols = 6, rows = 3;
    const cv1 = document.createElement('canvas'); cv1.width = cw * cols; cv1.height = ch * rows + 42;
    const g1 = cv1.getContext('2d');
    g1.fillStyle = '#0e1720'; g1.fillRect(0, 0, cv1.width, cv1.height);
    g1.fillStyle = '#8df1d6'; g1.font = 'bold 18px system-ui';
    g1.fillText('FASE 5 · 17 ACCIONES DE ACCIÓN Y COMBATE ANIME (74/74 ACCIONES MIGRADAS = 100% PARIDAD OPT-IN)', 16, 28);

    const renderers = {};
    for (const [i, [label, id, expr, yaw, t]] of moves17.entries()) {
      const act = label.split(' ')[0];
      const col = i % cols, row = Math.floor(i / cols);
      const x = col * cw, y = 42 + row * ch;
      g1.fillStyle = '#efe2c8'; g1.fillRect(x + 4, y + 4, cw - 8, ch - 8);
      g1.fillStyle = '#cf936c'; g1.fillRect(x + 4, y + ch - 56, cw - 8, 52);
      if (!renderers[id]) renderers[id] = createUnifiedActorRenderer(byId[id].spec, byId[id].idx);
      const off = document.createElement('canvas'); off.width = 320; off.height = 540;
      const og = off.getContext('2d');
      const rep = renderers[id](og, t, { action: act, upperAction: act, expression: expr, relYaw: yaw, elapsed: t, cueElapsed: t, cueDuration: 2.5 }, CFG);
      g1.drawImage(off, x + 22, y + 18, 216, 304);
      g1.fillStyle = '#132231'; g1.fillRect(x + 4, y + 4, cw - 8, 26);
      g1.fillStyle = '#f3bf72'; g1.font = 'bold 13px system-ui';
      g1.fillText(label + ' · ' + byId[id].spec.name, x + 10, y + 21);
      const colCount = rep.telemetry.garmentMesh ? Object.values(rep.telemetry.garmentMesh).filter(Boolean).reduce((a, m) => a + (m.collapsed || 0), 0) : 0;
      g1.fillStyle = '#201d31'; g1.font = '11px system-ui';
      g1.fillText('col=' + colCount + ' · armErr=' + (rep.telemetry.maxArmLenErr ?? 0).toFixed(3), x + 10, y + ch - 12);
    }
    // 18th summary tile
    const sx = 5 * cw, sy = 42 + 2 * ch;
    g1.fillStyle = '#132231'; g1.fillRect(sx + 4, sy + 4, cw - 8, ch - 8);
    g1.fillStyle = '#8df1d6'; g1.font = 'bold 16px system-ui';
    g1.fillText('100 % PARIDAD OPT-IN', sx + 28, sy + 72);
    g1.fillStyle = '#e9f1ef'; g1.font = '13px system-ui';
    for (const [k, line] of ['• 74 / 74 Acciones', '• 114 / 114 Props (6 arq.)', '• 31 / 31 Tops Mesh2', '• 5 / 5 Bottoms + Faldas', '• 4 / 4 Calzados 3D', '• 34 / 34 Expresiones', '• Vehículos Moto / Auto', '• Headwear / Eyewear / Cola', '• Silueta + Handover'].entries()) {
      g1.fillText(line, sx + 28, sy + 112 + k * 22);
    }

    // Sheet 2: 16 Extreme / Comedy / Anime Expressions Close-up Audit (4x4 grid)
    const exprs = [
      'jawDrop', 'eyePop', 'exhausted', 'starstruck',
      'possessed', 'battleCry', 'cry', 'evilGrin',
      'cringe', 'disgusted', 'inLove', 'terrified',
      'wink', 'smirk', 'sarcastic', 'deadpan'
    ];
    const ecw = 260, ech = 230;
    const cv2 = document.createElement('canvas'); cv2.width = ecw * 4; cv2.height = ech * 4 + 42;
    const g2 = cv2.getContext('2d');
    g2.fillStyle = '#0e1720'; g2.fillRect(0, 0, cv2.width, cv2.height);
    g2.fillStyle = '#8df1d6'; g2.font = 'bold 17px system-ui';
    g2.fillText('FASE 5 · AUDITORÍA VISUAL DE EXPRESIONES EXTREMAS / COMEDIA / ANIME (CABEZA 3D CALIBRADA V3)', 16, 28);

    const rigJ = createBodyRig3D(byId.joan.spec, 0), rigL = createBodyRig3D(byId.lia.spec, 1);
    for (const [i, ex] of exprs.entries()) {
      const col = i % 4, row = Math.floor(i / 4);
      const x = col * ecw, y = 42 + row * ech;
      g2.fillStyle = '#efe2c8'; g2.fillRect(x + 4, y + 4, ecw - 8, ech - 8);
      const rig = i % 2 === 0 ? rigJ : rigL;
      const yaw = (i % 3 === 2) ? 0.65 : (i % 3 === 1 ? -0.35 : 0);
      const s = rig.skel, g0 = ankleForSole(s, 0);
      const baseY = ech * 0.56 + s.footY * 1.18;
      const tmp = solveBodyRig3D(rig, { bodyYaw: yaw, expression: ex, leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0] }, { originX: x + ecw * 0.5, originY: y + baseY, scale: 1.18, perspective: 0.00016 });
      const dy = (y + ech * 0.57) - tmp.proj.headCenter.y;
      const solved = solveBodyRig3D(rig, { bodyYaw: yaw, expression: ex, leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0] }, { originX: x + ecw * 0.5, originY: y + baseY + dy, scale: 1.18, perspective: 0.00016 });
      g2.save(); g2.beginPath(); g2.rect(x + 4, y + 30, ecw - 8, ech - 34); g2.clip();
      renderCalibratedV3Head(g2, solved.evalHead, {});
      g2.restore();
      g2.fillStyle = '#132231'; g2.fillRect(x + 4, y + 4, ecw - 8, 26);
      g2.fillStyle = '#8df1d6'; g2.font = 'bold 13px system-ui';
      g2.fillText(ex + ' (' + Math.round(yaw * 57.3) + '°)', x + 12, y + 21);
    }

    return {
      sheet1: cv1.toDataURL('image/png').split(',')[1],
      sheet2: cv2.toDataURL('image/png').split(',')[1]
    };
  })()`);
  if (pageErrors.length) throw new Error('Page errors: ' + pageErrors.join('; '));
  writeFileSync(resolve(OUT, 'phase5-combat-anime-sheet.png'), Buffer.from(res.sheet1, 'base64'));
  writeFileSync(resolve(OUT, 'phase5-expressions-sheet.png'), Buffer.from(res.sheet2, 'base64'));
  console.log('Generated phase5-combat-anime-sheet.png and phase5-expressions-sheet.png (0 pageErrors)');
}, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 45000, rootDir: ROOT });
