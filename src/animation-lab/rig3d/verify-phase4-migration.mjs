// Visual sheet generator for Fase 4 Migration (Full 31-outfit + skirt/longSkirt/dress/gown/cape mesh2 showcase + generic handover/world events).
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve('.');
const OUT = resolve(ROOT, 'demos/animation-lab/antigravity-visual/phase4');
mkdirSync(OUT, { recursive: true });

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const { createUnifiedActorRenderer, UNIFIED_RIG_ID } = await import('/src/animation-lab/rig3d/unified-renderer.js');
    const { createBodyRig3D, solveBodyRig3D, renderBodyRig3D, ankleForSole } = await import('/src/animation-lab/rig3d/body-rig.js');
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const byId = Object.fromEntries(cap.characters.map((c, i) => [c.id, { spec: c, idx: i }]));
    const CFG = { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', skinVersion: 'v3', motionVersion: 'v3', wardrobeVersion: 'v4', garmentVersion: 'mesh2', anatomyVersion: 'v1', naturalActing: true };

    const panels = [
      ['skirt (Lía pie)', { ...byId.lia.spec, outfit: 'polo', bottom: 'skirt', color: '#e87a90', pants: '#2f3d56' }, 0.35, 'stand'],
      ['longSkirt (Doña Yeya sentada)', { ...byId.yeya.spec, outfit: 'blouse', bottom: 'longSkirt', color: '#f2e8cf', pants: '#6d3c52' }, 0.45, 'sit'],
      ['dress (Lía 35°)', { ...byId.lia.spec, outfit: 'dress', bottom: 'skirt', color: '#3885b8' }, 0.55, 'stand'],
      ['gown (Doña Yeya)', { ...byId.yeya.spec, outfit: 'gown', bottom: 'longSkirt', color: '#8f2644' }, 0.30, 'stand'],
      ['suit + corbata (Alex)', { ...byId.alex.spec, outfit: 'suit', bottom: 'pants', color: '#2b384d', shoes: 'formal' }, 0.30, 'stand'],
      ['tuxedo (Joan)', { ...byId.joan.spec, outfit: 'tuxedo', bottom: 'pants', color: '#1b1f2b', shoes: 'formal' }, -0.25, 'stand'],
      ['superhero + capa 35° (Cris)', { ...byId.chris.spec, outfit: 'superhero', bottom: 'pants', color: '#2466b5', shoes: 'boots' }, 0.55, 'stand'],
      ['superhero · espalda 160°', { ...byId.chris.spec, outfit: 'superhero', bottom: 'pants', color: '#2466b5', shoes: 'boots' }, 2.78, 'stand'],
      ['armor sci-fi (Joan)', { ...byId.joan.spec, outfit: 'armor', bottom: 'pants', color: '#5c728a', shoes: 'boots' }, 0.30, 'stand'],
      ['gi artes marciales (Alex)', { ...byId.alex.spec, outfit: 'gi', bottom: 'pants', color: '#f2f0ea', pants: '#eae7df' }, -0.25, 'stand'],
      ['overalls (Ciwa)', { ...byId.ciwa.spec, outfit: 'overalls', bottom: 'pants', color: '#e6b84c', pants: '#3b6998' }, 0.25, 'stand'],
      ['tank + crop (Ciwa)', { ...byId.ciwa.spec, outfit: 'tank', bottom: 'shorts', color: '#2cb5a0' }, 0.30, 'stand'],
      ['tactical SWAT (Japosai)', { ...byId.japosai.spec, outfit: 'tactical', bottom: 'pants', color: '#36414f', shoes: 'boots' }, 0.25, 'stand'],
      ['gothic + capa (Alex)', { ...byId.alex.spec, outfit: 'gothic', bottom: 'pants', color: '#2c1824', shoes: 'boots' }, 0.35, 'stand'],
      ['evento: give / handover (keys)', byId.joan.spec, 0.55, 'give'],
      ['evento: useDoor / pickup', byId.lia.spec, 0.70, 'pickup']
    ];

    const cw = 320, ch = 340, cols = 4, rows = 4;
    const cv = document.createElement('canvas'); cv.width = cw * cols; cv.height = ch * rows + 42;
    const g = cv.getContext('2d');
    g.fillStyle = '#0e1720'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#8df1d6'; g.font = 'bold 18px system-ui';
    g.fillText('FASE 4 · VESTUARIO COMPLETO MESH2 (31 TOPS + FALDAS + CAPAS 3D) Y EVENTOS DE INTERACCIÓN', 16, 28);

    for (const [i, [label, spec, yaw, mode]] of panels.entries()) {
      const col = i % cols, row = Math.floor(i / cols);
      const x = col * cw, y = 42 + row * ch;
      g.fillStyle = '#efe2c8'; g.fillRect(x + 5, y + 5, cw - 10, ch - 10);
      g.fillStyle = '#cf936c'; g.fillRect(x + 5, y + ch - 56, cw - 10, 51);
      const off = document.createElement('canvas'); off.width = 320; off.height = 540;
      const og = off.getContext('2d');
      let colCount = 0, minR = 1;
      if (mode === 'give' || mode === 'pickup') {
        const ren = createUnifiedActorRenderer(spec, i);
        const rep = ren(og, 0.55, {
          action: 'idle', prop: mode === 'give' ? 'keys' : 'wallet',
          worldInteraction: mode, handover: mode === 'give' ? { phase: 0.75, hand: 'right' } : false,
          relYaw: yaw, expression: 'happy', elapsed: 0.55
        }, CFG);
        if (rep.telemetry.garmentMesh) {
          for (const st of Object.values(rep.telemetry.garmentMesh).filter(Boolean)) { colCount += st.collapsed || 0; minR = Math.min(minR, st.minAreaRatio ?? 1); }
        }
      } else {
        const rig = createBodyRig3D(spec, i), s = rig.skel, g0 = ankleForSole(s, 0);
        const isSit = mode === 'sit';
        const solved = solveBodyRig3D(rig, {
          baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1/24 },
          bodyYaw: yaw, groundedFeet: [true, true], seatWeight: isSit ? 1 : 0,
          pelvisOffset: isSit ? [0, 10 - s.legSpan * 0.46, -11] : [0, 8, 0],
          leftFootTarget: [-s.footSpread, g0.lift, isSit ? 66 : 0],
          rightFootTarget: [s.footSpread, g0.lift, isSit ? 66 : 0],
          expression: 'happy'
        }, { originX: 160, originY: 486, scale: 0.92, perspective: 0.00016 });
        renderBodyRig3D(og, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
        for (const st of Object.values(solved.telemetry.garmentMesh || {}).filter(Boolean)) { colCount += st.collapsed || 0; minR = Math.min(minR, st.minAreaRatio ?? 1); }
      }
      g.drawImage(off, x + 52, y + 18, 216, 304);
      g.fillStyle = '#132231'; g.fillRect(x + 5, y + 5, cw - 10, 26);
      g.fillStyle = (mode === 'give' || mode === 'pickup') ? '#f3bf72' : '#8df1d6'; g.font = 'bold 12px system-ui';
      g.fillText(label, x + 12, y + 22);
      g.fillStyle = '#201d31'; g.font = '11px system-ui';
      g.fillText('col=' + colCount + ' · minR=' + minR.toFixed(2), x + 12, y + ch - 12);
    }

    return cv.toDataURL('image/png').split(',')[1];
  })()`);
  if (pageErrors.length) throw new Error('Page errors: ' + pageErrors.join('; '));
  writeFileSync(resolve(OUT, 'phase4-wardrobe-events-sheet.png'), Buffer.from(res, 'base64'));
  console.log('Generated phase4-wardrobe-events-sheet.png (0 pageErrors)');
}, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 45000, rootDir: ROOT });
