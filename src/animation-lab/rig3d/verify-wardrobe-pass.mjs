// Comprehensive visual audit for ALL 31 outfits, 5 bottoms, 5 shoe types,
// 20 headwears, 5 eyewears, and 6 body accessories in the Unified 3D Rig.
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve('.');
const OUT = resolve(ROOT, 'demos/animation-lab/antigravity-visual/wardrobe');
mkdirSync(OUT, { recursive: true });
const tag = process.argv.includes('--before') ? 'before' : 'after';

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const { createUnifiedActorRenderer, DEFAULT_UNIFIED_RIG_CONFIG } = await import('/src/animation-lab/rig3d/unified-renderer.js');
    const { outfits, bottoms, shoeTypes, headwears, eyewears, accessories } = await import('/src/story.js');
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const byId = Object.fromEntries(cap.characters.map((c, i) => [c.id, { spec: c, idx: i }]));
    const CFG = { ...DEFAULT_UNIFIED_RIG_CONFIG };

    const castCycle = [byId.joan.spec, byId.lia.spec, byId.chris.spec, byId.ciwa.spec, byId.alex.spec, byId.japosai.spec, byId.yeya.spec];

    function renderActorCanvas(spec, yaw = 0.22, action = 'idle', t = 0.8) {
      const off = document.createElement('canvas');
      off.width = 320; off.height = 540;
      const og = off.getContext('2d');
      const fn = createUnifiedActorRenderer(spec, 0);
      fn(og, t, { action, upperAction: action, expression: 'happy', relYaw: yaw, elapsed: t, cueElapsed: t, cueDuration: 4 }, CFG);
      return off;
    }

    // SHEET 1: All 31 Outfits (8x4 grid)
    const outfitKeys = Object.keys(outfits);
    const cols1 = 8, rows1 = Math.ceil(outfitKeys.length / cols1);
    const cw1 = 220, ch1 = 310;
    const cv1 = document.createElement('canvas');
    cv1.width = cols1 * cw1; cv1.height = rows1 * ch1 + 42;
    const g1 = cv1.getContext('2d');
    g1.fillStyle = '#0e1620'; g1.fillRect(0, 0, cv1.width, cv1.height);
    g1.fillStyle = '#f2c96b'; g1.font = 'bold 18px system-ui';
    g1.fillText('CATÁLOGO DE ROPAS / TOPS (31 OUTFITS · UNIFIED 3D RIG) [' + '${tag.toUpperCase()}' + ']', 16, 28);
    outfitKeys.forEach((key, i) => {
      const base = castCycle[i % castCycle.length];
      const isFem = ['dress', 'gown', 'crop', 'cardigan'].includes(key);
      const actor = isFem ? byId.lia.spec : base;
      const spec = { ...actor, outfit: key, bottom: ['dress', 'gown'].includes(key) ? 'skirt' : actor.bottom || 'pants', headwear: 'none', eyewear: 'none', accessory: 'none' };
      const off = renderActorCanvas(spec, i % 3 === 1 ? 0.42 : 0.14, 'idle', 0.8);
      const x = (i % cols1) * cw1, y = 42 + Math.floor(i / cols1) * ch1;
      g1.fillStyle = '#efe4cf'; g1.fillRect(x + 3, y + 3, cw1 - 6, ch1 - 6);
      g1.fillStyle = '#cf9e76'; g1.fillRect(x + 3, y + ch1 - 44, cw1 - 6, 41);
      g1.drawImage(off, x + 22, y + 14, 176, 294);
      g1.fillStyle = '#142231'; g1.fillRect(x + 3, y + 3, cw1 - 6, 24);
      g1.fillStyle = '#8df1d6'; g1.font = 'bold 12px system-ui';
      g1.fillText(key + ' · ' + outfits[key].slice(0, 18), x + 8, y + 19);
    });

    // SHEET 2: 5 Bottoms x 5 Shoes + Walking/Seated/Profile close-ups (5x3 grid)
    const bottomKeys = Object.keys(bottoms);
    const shoeKeys = Object.keys(shoeTypes);
    const cols2 = 5, rows2 = 3, cw2 = 270, ch2 = 330;
    const cv2 = document.createElement('canvas');
    cv2.width = cols2 * cw2; cv2.height = rows2 * ch2 + 42;
    const g2 = cv2.getContext('2d');
    g2.fillStyle = '#0e1620'; g2.fillRect(0, 0, cv2.width, cv2.height);
    g2.fillStyle = '#f2c96b'; g2.font = 'bold 18px system-ui';
    g2.fillText('PANTALONES / FALDAS (5) Y CALZADO ARTICULADO (5) · FRENTE, 3/4, PERFIL Y CAMINATA [' + '${tag.toUpperCase()}' + ']', 16, 28);

    // Row 0: 5 bottoms (front/3/4 standing)
    bottomKeys.forEach((bk, i) => {
      const actor = bk.includes('Skirt') || bk === 'skirt' ? byId.lia.spec : byId.joan.spec;
      const spec = { ...actor, outfit: 'tee', bottom: bk, shoes: shoeKeys[i], headwear: 'none', eyewear: 'none', accessory: 'none' };
      const off = renderActorCanvas(spec, 0.25, 'idle', 0.8);
      const x = i * cw2, y = 42;
      g2.fillStyle = '#efe4cf'; g2.fillRect(x + 3, y + 3, cw2 - 6, ch2 - 6);
      g2.fillStyle = '#cf9e76'; g2.fillRect(x + 3, y + ch2 - 48, cw2 - 6, 45);
      g2.drawImage(off, 40, 175, 240, 365, x + 28, y + 28, 214, 296);
      g2.fillStyle = '#142231'; g2.fillRect(x + 3, y + 3, cw2 - 6, 24);
      g2.fillStyle = '#8df1d6'; g2.font = 'bold 12px system-ui';
      g2.fillText('BOTTOM: ' + bk + ' + ' + shoeKeys[i], x + 8, y + 19);
    });
    // Row 1: 5 shoe types close-up in 3/4 & profile stride!
    shoeKeys.forEach((sk, i) => {
      const actor = sk === 'heels' ? byId.lia.spec : byId.chris.spec;
      const spec = { ...actor, outfit: 'polo', bottom: sk === 'heels' ? 'skirt' : 'pants', shoes: sk, headwear: 'none', eyewear: 'none', accessory: 'none' };
      const off = renderActorCanvas(spec, 1.05, 'right', 0.35);
      const x = i * cw2, y = 42 + ch2;
      g2.fillStyle = '#efe4cf'; g2.fillRect(x + 3, y + 3, cw2 - 6, ch2 - 6);
      g2.fillStyle = '#cf9e76'; g2.fillRect(x + 3, y + ch2 - 62, cw2 - 6, 59);
      // Zoom right into shins & shoes!
      g2.drawImage(off, 55, 315, 210, 225, x + 18, y + 30, 234, 286);
      g2.fillStyle = '#142231'; g2.fillRect(x + 3, y + 3, cw2 - 6, 24);
      g2.fillStyle = '#ffd68a'; g2.font = 'bold 12px system-ui';
      g2.fillText('CALZADO PERFIL: ' + sk + ' (' + shoeTypes[sk] + ')', x + 8, y + 19);
    });
    // Row 2: 5 bottoms seated pose audit
    bottomKeys.forEach((bk, i) => {
      const actor = bk.includes('Skirt') || bk === 'skirt' ? byId.yeya.spec : byId.ciwa.spec;
      const spec = { ...actor, outfit: 'hoodie', bottom: bk, shoes: shoeKeys[i], headwear: 'none', eyewear: 'none', accessory: 'none' };
      const off = renderActorCanvas(spec, 0.58, 'sit', 1.1);
      const x = i * cw2, y = 42 + ch2 * 2;
      g2.fillStyle = '#efe4cf'; g2.fillRect(x + 3, y + 3, cw2 - 6, ch2 - 6);
      g2.fillStyle = '#cf9e76'; g2.fillRect(x + 3, y + ch2 - 52, cw2 - 6, 49);
      g2.drawImage(off, 30, 140, 260, 400, x + 32, y + 28, 206, 296);
      g2.fillStyle = '#142231'; g2.fillRect(x + 3, y + 3, cw2 - 6, 24);
      g2.fillStyle = '#8df1d6'; g2.font = 'bold 12px system-ui';
      g2.fillText('SENTADO 3/4: ' + bk + ' + ' + shoeKeys[i], x + 8, y + 19);
    });

    // SHEET 3: All 20 Headwears + 5 Eyewears (5x5 grid = 25 cells, head close-ups)
    const hwKeys = Object.keys(headwears).filter(k => k !== 'none');
    const ewKeys = Object.keys(eyewears).filter(k => k !== 'none');
    const headItems = [
      ...hwKeys.map(k => ({ kind: 'hw', key: k, label: headwears[k] })),
      ...ewKeys.map(k => ({ kind: 'ew', key: k, label: eyewears[k] }))
    ];
    const cols3 = 5, rows3 = Math.ceil(headItems.length / cols3), cw3 = 250, ch3 = 230;
    const cv3 = document.createElement('canvas');
    cv3.width = cols3 * cw3; cv3.height = rows3 * ch3 + 42;
    const g3 = cv3.getContext('2d');
    g3.fillStyle = '#0e1620'; g3.fillRect(0, 0, cv3.width, cv3.height);
    g3.fillStyle = '#f2c96b'; g3.font = 'bold 18px system-ui';
    g3.fillText('SOMBREROS / HEADWEAR (20) Y LENTES / EYEWEAR (5) · FRENTE + 3/4 [' + '${tag.toUpperCase()}' + ']', 16, 28);
    headItems.forEach((item, i) => {
      const actor = ['veil', 'tiara', 'hijab', 'bow', 'ears'].includes(item.key) ? byId.lia.spec : byId.joan.spec;
      const spec = {
        ...actor,
        headwear: item.kind === 'hw' ? item.key : 'none',
        eyewear: item.kind === 'ew' ? item.key : 'none',
        glasses: false, cap: false
      };
      const offF = renderActorCanvas(spec, 0.05, 'idle', 0.6);
      const offQ = renderActorCanvas(spec, 0.68, 'idle', 0.6);
      const x = (i % cols3) * cw3, y = 42 + Math.floor(i / cols3) * ch3;
      g3.fillStyle = '#efe4cf'; g3.fillRect(x + 3, y + 3, cw3 - 6, ch3 - 6);
      g3.drawImage(offF, 65, 25, 190, 225, x + 6, y + 30, 118, 192);
      g3.drawImage(offQ, 65, 25, 190, 225, x + 126, y + 30, 118, 192);
      g3.fillStyle = '#142231'; g3.fillRect(x + 3, y + 3, cw3 - 6, 24);
      g3.fillStyle = item.kind === 'ew' ? '#ffd68a' : '#8df1d6'; g3.font = 'bold 12px system-ui';
      g3.fillText((item.kind === 'ew' ? 'LENTES: ' : 'HEAD: ') + item.key + ' · ' + item.label.slice(0, 16), x + 8, y + 19);
    });

    // SHEET 4: All 6 Body Accessories across 0°, 45°, 90°, 180° (6 rows x 4 angles)
    const accKeys = Object.keys(accessories).filter(k => k !== 'none');
    const yaws4 = [[0, '0° Frente'], [0.65, '37° 3/4'], [1.55, '90° Perfil'], [3.14, '180° Espalda']];
    const cw4 = 240, ch4 = 260;
    const cv4 = document.createElement('canvas');
    cv4.width = 4 * cw4; cv4.height = accKeys.length * ch4 + 42;
    const g4 = cv4.getContext('2d');
    g4.fillStyle = '#0e1620'; g4.fillRect(0, 0, cv4.width, cv4.height);
    g4.fillStyle = '#f2c96b'; g4.font = 'bold 18px system-ui';
    g4.fillText('ACCESORIOS CORPORALES (6) EN 0° / 3/4 / 90° / 180° [' + '${tag.toUpperCase()}' + ']', 16, 28);
    accKeys.forEach((ak, r) => {
      const spec = { ...byId.chris.spec, outfit: ak === 'tie' || ak === 'bowtie' ? 'shirt' : 'tee', accessory: ak, headwear: 'none', eyewear: 'none' };
      yaws4.forEach(([yaw, lbl], col) => {
        const off = renderActorCanvas(spec, yaw, ak === 'watch' ? 'wave' : 'idle', 0.8);
        const x = col * cw4, y = 42 + r * ch4;
        g4.fillStyle = '#efe4cf'; g4.fillRect(x + 3, y + 3, cw4 - 6, ch4 - 6);
        g4.drawImage(off, 45, 115, 230, 275, x + 22, y + 28, 196, 226);
        g4.fillStyle = '#142231'; g4.fillRect(x + 3, y + 3, cw4 - 6, 24);
        g4.fillStyle = '#8df1d6'; g4.font = 'bold 12px system-ui';
        g4.fillText(ak + ' · ' + lbl, x + 8, y + 19);
      });
    });

    return {
      s1: cv1.toDataURL('image/png'),
      s2: cv2.toDataURL('image/png'),
      s3: cv3.toDataURL('image/png'),
      s4: cv4.toDataURL('image/png')
    };
  })()`);

  if (pageErrors.length) console.warn('Page errors:', pageErrors);
  writeFileSync(resolve(OUT, `sheet1-outfits-${tag}.png`), Buffer.from(res.s1.split(',')[1], 'base64'));
  writeFileSync(resolve(OUT, `sheet2-bottoms-shoes-${tag}.png`), Buffer.from(res.s2.split(',')[1], 'base64'));
  writeFileSync(resolve(OUT, `sheet3-headwear-eyewear-${tag}.png`), Buffer.from(res.s3.split(',')[1], 'base64'));
  writeFileSync(resolve(OUT, `sheet4-accessories-${tag}.png`), Buffer.from(res.s4.split(',')[1], 'base64'));
  console.log('Saved wardrobe audit sheets (' + tag + ') to', OUT);
}, { webgl: false });
