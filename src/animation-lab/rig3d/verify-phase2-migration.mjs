// Visual sheet generator for Fase 2 Migration (6 prop archetypes + 3D headwear/eyewear/tail/accessories + silhouetteOnly).
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve('.');
const OUT = resolve(ROOT, 'demos/animation-lab/antigravity-visual/phase2');
mkdirSync(OUT, { recursive: true });

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const { createUnifiedActorRenderer, UNIFIED_RIG_ID } = await import('/src/animation-lab/rig3d/unified-renderer.js');
    const { createBodyRig3D, solveBodyRig3D, renderBodyRig3D, ankleForSole } = await import('/src/animation-lab/rig3d/body-rig.js');
    const { v3CastPresets } = await import('/src/character-v3.js');
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const byId = Object.fromEntries(cap.characters.map((c, i) => [c.id, { spec: c, idx: i }]));
    const CFG = { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', skinVersion: 'v3', motionVersion: 'v3', wardrobeVersion: 'v4', garmentVersion: 'mesh2', anatomyVersion: 'v1', naturalActing: true };

    // Sheet 1: 12 Props across all 6 archetypes (4x3 grid)
    const propPanels = [
      ['cup (cylinder)', 'cup', 'lia', 'idle', 0.30],
      ['torch (cylinder)', 'torch', 'joan', 'idle', 0.35],
      ['umbrella (cylinder)', 'umbrella', 'yeya', 'idle', -0.25],
      ['mic (cylinder)', 'mic', 'chris', 'talk', 0.20],
      ['wallet (flat)', 'wallet', 'japosai', 'idle', 0.25],
      ['book (flat)', 'book', 'lia', 'idle', -0.30],
      ['gun (handle)', 'gun', 'alex', 'idle', 0.45],
      ['wrench (handle)', 'wrench', 'joan', 'idle', 0.35],
      ['keys (pinch)', 'keys', 'ciwa', 'idle', -0.25],
      ['rose (pinch)', 'rose', 'alex', 'idle', 0.25],
      ['guitar (twoHand)', 'guitar', 'japosai', 'playGuitar', 0.20],
      ['briefcase (carry)', 'briefcase', 'chris', 'idle', 0.30]
    ];
    const cw = 300, ch = 340, cols = 4, rows = 3;
    const cv1 = document.createElement('canvas'); cv1.width = cw * cols; cv1.height = ch * rows + 42;
    const g1 = cv1.getContext('2d');
    g1.fillStyle = '#0e1720'; g1.fillRect(0, 0, cv1.width, cv1.height);
    g1.fillStyle = '#8df1d6'; g1.font = 'bold 18px system-ui';
    g1.fillText('FASE 2 · 6 ARQUETIPOS 3D (114 PROPS DE PRODUCCIÓN CON ANCLAJE DE MANO Y PROFUNDIDAD REAL)', 16, 28);

    const renderers = {};
    for (const [i, [label, propId, actorId, act, yaw]] of propPanels.entries()) {
      const col = i % cols, row = Math.floor(i / cols);
      const x = col * cw, y = 42 + row * ch;
      g1.fillStyle = '#efe2c8'; g1.fillRect(x + 5, y + 5, cw - 10, ch - 10);
      g1.fillStyle = '#cf936c'; g1.fillRect(x + 5, y + ch - 56, cw - 10, 51);
      if (!renderers[actorId]) renderers[actorId] = createUnifiedActorRenderer(byId[actorId].spec, byId[actorId].idx);
      const off = document.createElement('canvas'); off.width = 320; off.height = 540;
      const og = off.getContext('2d');
      const rep = renderers[actorId](og, 0.55, { action: act, upperAction: act, prop: propId, relYaw: yaw, expression: 'happy', elapsed: 0.55, cueElapsed: 0.55, cueDuration: 3 }, CFG);
      g1.drawImage(off, x + 42, y + 20, 216, 304);
      g1.fillStyle = '#132231'; g1.fillRect(x + 5, y + 5, cw - 10, 26);
      g1.fillStyle = '#8df1d6'; g1.font = 'bold 13px system-ui';
      g1.fillText(label + ' · ' + byId[actorId].spec.name, x + 12, y + 22);
      g1.fillStyle = '#201d31'; g1.font = '11px system-ui';
      g1.fillText('soleΔ ' + (rep.telemetry.soleGroundError ?? 0).toFixed(2) + 'px', x + 12, y + ch - 12);
    }

    // Sheet 2: Headwear, Eyewear, Tail, Body Accessories & SilhouetteOnly (4x2 grid)
    const cv2 = document.createElement('canvas'); cv2.width = 1280; cv2.height = 760;
    const g2 = cv2.getContext('2d');
    g2.fillStyle = '#0e1720'; g2.fillRect(0, 0, cv2.width, cv2.height);
    g2.fillStyle = '#8df1d6'; g2.font = 'bold 18px system-ui';
    g2.fillText('FASE 2 · HEADWEAR / EYEWEAR 3D + COLA + ACCESORIOS + SILHOUETTE ONLY (0° / 90° / 180°)', 16, 28);

    const accPanels = [
      ['El Diablo · cuernos+cola 35°', { ...v3CastPresets.diablo, outfit: 'coat', headwear: 'horns', color: '#451a24', anatomy: { ...v3CastPresets.diablo.anatomy, tail: 'devil' } }, 0.60, false],
      ['El Diablo · espalda 160°', { ...v3CastPresets.diablo, outfit: 'coat', headwear: 'horns', color: '#451a24', anatomy: { ...v3CastPresets.diablo.anatomy, tail: 'devil' } }, 2.78, false],
      ['Joan · gorra+lentes+mochila 35°', { ...byId.joan.spec, headwear: 'cap', eyewear: 'sunglasses', accessory: 'backpack' }, 0.60, false],
      ['Joan · mochila espalda 165°', { ...byId.joan.spec, headwear: 'cap', eyewear: 'sunglasses', accessory: 'backpack' }, 2.88, false],
      ['Lía · lentes+bufanda+headset 25°', { ...byId.lia.spec, eyewear: 'glasses', headwear: 'headset', accessory: 'scarf' }, 0.44, false],
      ['Alex · boina+lentes+corbata 88°', { ...byId.alex.spec, eyewear: 'round', headwear: 'beret', accessory: 'tie', outfit: 'shirt' }, 1.54, false],
      ['Ciwa · bandana+reloj+cadena 30°', { ...byId.ciwa.spec, headwear: 'bandana', accessory: 'watch' }, 0.52, false],
      ['El Diablo · SILHOUETTE ONLY 35°', { ...v3CastPresets.diablo, outfit: 'coat', headwear: 'horns', anatomy: { ...v3CastPresets.diablo.anatomy, tail: 'devil' } }, 0.60, true]
    ];
    for (const [i, [label, spec, yaw, sil]] of accPanels.entries()) {
      const col = i % 4, row = Math.floor(i / 4);
      const x = col * 320, y = 42 + row * 356;
      g2.fillStyle = sil ? '#e8eff6' : '#efe2c8'; g2.fillRect(x + 6, y + 6, 308, 344);
      if (!sil) { g2.fillStyle = '#cf936c'; g2.fillRect(x + 6, y + 294, 308, 56); }
      const off = document.createElement('canvas'); off.width = 308; off.height = 344;
      const og = off.getContext('2d');
      const rig = createBodyRig3D(spec, i), s = rig.skel, g0 = ankleForSole(s, 0);
      const solved = solveBodyRig3D(rig, {
        baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1/24 },
        bodyYaw: yaw, groundedFeet: [true, true], pelvisOffset: [0, 8, 0],
        leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0],
        expression: spec.id === 'diablo' ? 'evilGrin' : 'happy'
      }, { originX: 154, originY: 326, scale: spec.id === 'diablo' ? 0.50 : 0.58, perspective: 0.00018 });
      renderBodyRig3D(og, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true, silhouetteOnly: sil });
      g2.drawImage(off, x + 6, y + 6);
      g2.fillStyle = '#132231'; g2.fillRect(x + 6, y + 6, 308, 26);
      g2.fillStyle = sil ? '#f3bf72' : '#8df1d6'; g2.font = 'bold 12px system-ui';
      g2.fillText(label, x + 12, y + 23);
    }

    return {
      sheet1: cv1.toDataURL('image/png').split(',')[1],
      sheet2: cv2.toDataURL('image/png').split(',')[1]
    };
  })()`);
  if (pageErrors.length) throw new Error('Page errors: ' + pageErrors.join('; '));
  writeFileSync(resolve(OUT, 'phase2-props-archetypes-sheet.png'), Buffer.from(res.sheet1, 'base64'));
  writeFileSync(resolve(OUT, 'phase2-headwear-eyewear-accessories-sheet.png'), Buffer.from(res.sheet2, 'base64'));
  console.log('Generated Fase 2 visual sheets (0 pageErrors)');
}, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 45000, rootDir: ROOT });
