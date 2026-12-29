// Visual sheet generator for Fase 1 Migration (18 sitcom/episode actions + 4 footwear styles + 5 episode garments).
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve('.');
const OUT = resolve(ROOT, 'demos/animation-lab/antigravity-visual/phase1');
mkdirSync(OUT, { recursive: true });

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const { createUnifiedActorRenderer, UNIFIED_RIG_ID } = await import('/src/animation-lab/rig3d/unified-renderer.js');
    const { createBodyRig3D, solveBodyRig3D, renderBodyRig3D, ankleForSole } = await import('/src/animation-lab/rig3d/body-rig.js');
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const byId = Object.fromEntries(cap.characters.map((c, i) => [c.id, { spec: c, idx: i }]));
    const CFG = { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', skinVersion: 'v3', motionVersion: 'v3', wardrobeVersion: 'v4', garmentVersion: 'mesh2', anatomyVersion: 'v1', naturalActing: true };

    // Sheet 1: 6x3 grid of ALL 18 Fase 1 actions
    const actions18 = [
      ['typePhone', 'joan', 'neutral', 0.35],
      ['readPhone', 'lia', 'suspicious', -0.30],
      ['phone', 'alex', 'happy', 0.25],
      ['celebrate', 'ciwa', 'happy', 0.20],
      ['facepalm', 'japosai', 'cringe', -0.25],
      ['panic', 'ciwa', 'fear', 0.35],
      ['laugh', 'joan', 'happy', -0.20],
      ['bellyLaugh', 'japosai', 'happy', 0.25],
      ['hug', 'lia', 'inLove', 0.45],
      ['clap', 'chris', 'happy', -0.20],
      ['slowClap', 'yeya', 'sarcastic', 0.30],
      ['drink', 'alex', 'neutral', 0.35],
      ['eat', 'japosai', 'happy', -0.25],
      ['whisper', 'lia', 'suspicious', 0.55],
      ['interrupt', 'yeya', 'angry', -0.35],
      ['dramaticGasp', 'ciwa', 'shock', 0.15],
      ['serveFood', 'alex', 'happy', 0.35],
      ['openDrawer', 'joan', 'neutral', 0.60]
    ];
    const cw = 260, ch = 330, cols = 6, rows = 3;
    const cv1 = document.createElement('canvas'); cv1.width = cw * cols; cv1.height = ch * rows + 42;
    const g1 = cv1.getContext('2d');
    g1.fillStyle = '#0e1720'; g1.fillRect(0, 0, cv1.width, cv1.height);
    g1.fillStyle = '#8df1d6'; g1.font = 'bold 18px system-ui';
    g1.fillText('FASE 1 · 18 ACCIONES SITCOM / EPISODIOS EN RIG 3D UNIFICADO (ANATOMÍA V1 + MESH2 + TENIS)', 16, 28);

    const renderers = {};
    for (const [i, [act, id, expr, yaw]] of actions18.entries()) {
      const col = i % cols, row = Math.floor(i / cols);
      const x = col * cw, y = 42 + row * ch;
      g1.fillStyle = '#efe2c8'; g1.fillRect(x + 4, y + 4, cw - 8, ch - 8);
      g1.fillStyle = '#cf936c'; g1.fillRect(x + 4, y + ch - 56, cw - 8, 52);
      if (!renderers[id]) renderers[id] = createUnifiedActorRenderer(byId[id].spec, byId[id].idx);
      const off = document.createElement('canvas'); off.width = 320; off.height = 540;
      const og = off.getContext('2d');
      const rep = renderers[id](og, 0.72, {
        action: act, upperAction: act, expression: expr, relYaw: yaw,
        elapsed: 0.72, cueElapsed: 0.72, cueDuration: 3.0,
        prop: act === 'drink' ? 'glass' : 'none'
      }, CFG);
      g1.drawImage(off, x + 22, y + 18, 216, 304);
      g1.fillStyle = '#132231'; g1.fillRect(x + 4, y + 4, cw - 8, 26);
      g1.fillStyle = '#8df1d6'; g1.font = 'bold 13px system-ui';
      g1.fillText(act + ' · ' + byId[id].spec.name, x + 12, y + 21);
      g1.fillStyle = '#201d31'; g1.font = '11px system-ui';
      g1.fillText('soleΔ ' + (rep.telemetry.soleGroundError ?? 0).toFixed(2) + 'px', x + 12, y + ch - 12);
    }

    // Sheet 2: Episode Garments (Row 1) + Articulated Footwear Closeups (Row 2)
    const cv2 = document.createElement('canvas'); cv2.width = 1280; cv2.height = 760;
    const g2 = cv2.getContext('2d');
    g2.fillStyle = '#0e1720'; g2.fillRect(0, 0, cv2.width, cv2.height);
    g2.fillStyle = '#8df1d6'; g2.font = 'bold 18px system-ui';
    g2.fillText('FASE 1 · VESTUARIO DE EPISODIOS MESH2 (FILA 1) + CALZADO ARTICULADO 3D (FILA 2)', 16, 28);

    const garments = [
      ['doctor (bata larga · Lía)', { ...byId.lia.spec, outfit: 'doctor', bottom: 'pants', shoes: 'sneakers' }, 0.35],
      ['coat / trench (Joan)', { ...byId.joan.spec, outfit: 'coat', color: '#4c5b6e', bottom: 'pants', shoes: 'boots' }, 0.38],
      ['hoodie (capucha · Ciwa)', { ...byId.ciwa.spec, outfit: 'hoodie', color: '#e2a43b', bottom: 'joggers', shoes: 'boots' }, -0.30],
      ['jacket abierta (Cris)', { ...byId.chris.spec, outfit: 'jacket', color: '#1f7a7a', bottom: 'pants', shoes: 'formal' }, 0.32]
    ];
    for (const [i, [label, spec, yaw]] of garments.entries()) {
      const x = i * 320, y = 42;
      g2.fillStyle = '#efe2c8'; g2.fillRect(x + 6, y + 6, 308, 356);
      g2.fillStyle = '#cf936c'; g2.fillRect(x + 6, y + 306, 308, 56);
      const rig = createBodyRig3D(spec, i), s = rig.skel, g0 = ankleForSole(s, 0);
      const solved = solveBodyRig3D(rig, {
        baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1/24 },
        bodyYaw: yaw, groundedFeet: [true, true], pelvisOffset: [0, 8, 0],
        leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0],
        expression: 'happy'
      }, { originX: x + 160, originY: y + 340, scale: 0.72, perspective: 0.00018 });
      renderBodyRig3D(g2, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
      const gm = solved.telemetry.garmentMesh;
      g2.fillStyle = '#132231'; g2.fillRect(x + 6, y + 6, 308, 26);
      g2.fillStyle = '#8df1d6'; g2.font = 'bold 13px system-ui';
      g2.fillText(label, x + 14, y + 23);
      g2.fillStyle = '#201d31'; g2.font = '11px system-ui';
      g2.fillText('top ' + gm.shirt.vertices + 'v/' + gm.shirt.triangles + 't · col=' + gm.shirt.collapsed + ' · minR=' + gm.shirt.minAreaRatio.toFixed(2), x + 14, y + 354);
    }

    const footwear = [
      ['sneakers (despegue metatarso)', { ...byId.ciwa.spec, shoes: 'sneakers' }],
      ['boots (caña alta articulada)', { ...byId.joan.spec, outfit: 'coat', shoes: 'boots' }],
      ['formal (vestir perfil bajo)', { ...byId.alex.spec, shoes: 'formal' }],
      ['sandals (correas 3D + piel)', { ...byId.yeya.spec, bottom: 'shorts', shoes: 'sandals' }]
    ];
    for (const [i, [label, spec]] of footwear.entries()) {
      const x = i * 320, y = 408;
      g2.save(); g2.beginPath(); g2.rect(x + 6, y + 6, 308, 340); g2.clip();
      g2.fillStyle = '#efe2c8'; g2.fillRect(x + 6, y + 6, 308, 340);
      g2.fillStyle = '#cf936c'; g2.fillRect(x + 6, y + 290, 308, 56);
      const rig = createBodyRig3D(spec, i), s = rig.skel;
      const gFlat = ankleForSole(s, 0), gToe = ankleForSole(s, 0.24);
      const solved = solveBodyRig3D(rig, {
        baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1/24 },
        bodyYaw: 1.25, walkingBase: true, groundedFeet: [true, true], pelvisOffset: [0, 4, 0],
        leftFootRoll: 0, rightFootRoll: 0.24,
        leftFootTarget: [-s.footSpread, gFlat.lift, 20],
        rightFootTarget: [s.footSpread, gToe.lift, -22 + gToe.pivot]
      }, { originX: x + 160, originY: y + 318, scale: 1.75, perspective: 0.00016 });
      renderBodyRig3D(g2, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
      g2.fillStyle = '#132231'; g2.fillRect(x + 6, y + 6, 308, 26);
      g2.fillStyle = '#f3bf72'; g2.font = 'bold 13px system-ui';
      g2.fillText(label, x + 14, y + 23);
      g2.fillStyle = '#201d31'; g2.font = '11px system-ui';
      g2.fillText('soleΔ = ' + (solved.telemetry.soleGroundError ?? 0).toFixed(4) + ' px', x + 14, y + 338);
      g2.restore();
    }

    return {
      sheet1: cv1.toDataURL('image/png').split(',')[1],
      sheet2: cv2.toDataURL('image/png').split(',')[1]
    };
  })()`);
  if (pageErrors.length) throw new Error('Page errors: ' + pageErrors.join('; '));
  writeFileSync(resolve(OUT, 'phase1-actions-sheet.png'), Buffer.from(res.sheet1, 'base64'));
  writeFileSync(resolve(OUT, 'phase1-garments-footwear-sheet.png'), Buffer.from(res.sheet2, 'base64'));
  console.log('Generated phase1-actions-sheet.png and phase1-garments-footwear-sheet.png (0 pageErrors)');
}, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 45000, rootDir: ROOT });
