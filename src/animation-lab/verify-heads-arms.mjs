// Generates two high-resolution verification sheets in demos/animation-lab/:
//  1) head-turnaround-7actors.png: All 7 cast presets at 0°, +30°, +60°, +90°, +120°, 180°, -90°, -60°
//     with paired V3 (top) vs Lab head-v3.js (bottom) close-ups at identical scale & expression.
//  2) arm-verification.png: Joan 7.00s, 7.40s, 7.78s, 8.40s (Scene 14) + Guitar, Toast, Walk, Sit.
import { withComparatorPage } from '../performance-engine/verify-browser.mjs';
import { writeFileSync } from 'node:fs';

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const headSheetB64 = await evalJS(`(async () => {
    const { model } = await import('./src/characters.js');
    const { computeSkeleton } = await import('./src/character-v3.js');
    const { evaluatePerformanceActor, renderPerformanceCharacter } = await import('./src/performance-engine/index.js');
    const { drawV3Head } = await import('./src/animation-lab/head-v3.js');
    const cap = await (await fetch('demos/animation-lab/cap03.json')).json();

    const anglesDeg = [0, 30, 60, 90, 120, 180, -90, -60, -30];
    const cellW = 180, cellH = 190;
    const rows = cap.characters.length;
    const cols = anglesDeg.length;
    const cv = document.createElement('canvas');
    cv.width = 110 + cols * cellW;
    cv.height = 44 + rows * cellH * 2;
    const c = cv.getContext('2d');
    c.fillStyle = '#131d28';
    c.fillRect(0, 0, cv.width, cv.height);

    // Header
    c.font = 'bold 16px system-ui';
    c.fillStyle = '#98f2d5';
    c.fillText('ACTOR / MOTOR', 10, 28);
    for (const [ci, deg] of anglesDeg.entries()) {
      c.textAlign = 'center';
      c.fillStyle = '#f5e4be';
      c.fillText((deg > 0 ? '+' : '') + deg + '°', 110 + ci * cellW + cellW / 2, 28);
    }
    c.textAlign = 'left';

    for (const [ri, spec] of cap.characters.entries()) {
      const skel = computeSkeleton(spec, ri);
      const yV3 = 44 + ri * cellH * 2;
      const yLab = yV3 + cellH;
      c.fillStyle = '#1c2b3a';
      c.fillRect(0, yV3, cv.width, cellH - 2);
      c.fillStyle = '#17232f';
      c.fillRect(0, yLab, cv.width, cellH - 2);
      c.font = 'bold 14px system-ui';
      c.fillStyle = '#d4e4f0';
      c.fillText(spec.name, 10, yV3 + 85);
      c.fillStyle = '#9db4c4';
      c.fillText('V3 aprob.', 10, yV3 + 105);
      c.fillStyle = '#98f2d5';
      c.fillText(spec.name, 10, yLab + 85);
      c.fillText('LAB head-v3', 10, yLab + 105);

      for (const [ci, deg] of anglesDeg.entries()) {
        const rad = deg * Math.PI / 180;
        const cx = 110 + ci * cellW + cellW / 2;
        const scale = 0.88;

        // Lab decoupled V3 head anchored to procedural rig bone
        const perf = evaluatePerformanceActor(spec, ri, 0, {
          relYaw: rad, headYaw: rad, chestYaw: rad, pelvisYaw: rad,
          expression: 'happy', holdAmp: 0, blink: 0
        });

        // V3 Reference head close-up at exact same framing & scale as Lab
        c.save();
        c.beginPath(); c.rect(110 + ci * cellW + 2, yV3 + 2, cellW - 4, cellH - 6); c.clip();
        c.fillStyle = '#efe2c8'; c.fillRect(110 + ci * cellW + 2, yV3 + 2, cellW - 4, cellH - 6);
        c.translate(cx, yV3 + 106);
        c.scale(scale, scale);
        c.translate(-160, -perf.rig.bones.head.pos[1]);
        model(c, { ...spec, renderEngine: 'v3' }, ri)(0, 1, false, {
          renderEngine: 'v3', action: 'idle', expression: 'happy', relYaw: rad, elapsed: 0
        });
        c.restore();

        c.save();
        c.beginPath(); c.rect(110 + ci * cellW + 2, yLab + 2, cellW - 4, cellH - 6); c.clip();
        c.fillStyle = '#efe2c8'; c.fillRect(110 + ci * cellW + 2, yLab + 2, cellW - 4, cellH - 6);
        c.translate(cx, yLab + 106);
        c.scale(scale, scale);
        c.translate(-perf.rig.bones.head.pos[0], -perf.rig.bones.head.pos[1]);
        renderPerformanceCharacter(c, spec, ri, perf.rig, perf.soft, {
          ...perf.state, lab: true, drawHead: drawV3Head, blink: 0
        });
        c.restore();
      }
    }
    return cv.toDataURL('image/png').split(',')[1];
  })()`);
  writeFileSync('demos/animation-lab/head-turnaround-7actors.png', Buffer.from(headSheetB64, 'base64'));

  const armSheetB64 = await evalJS(`(() => {
    const out = document.createElement('canvas'); out.width = 1280; out.height = 760;
    const g = out.getContext('2d');
    g.fillStyle = '#111922'; g.fillRect(0, 0, 1280, 760);
    const src = document.getElementById('art');
    const shots = [
      [13, 7.00, 310, 95, 340, 390, 'Ep14 Joan 7.00s (FK->IK)'],
      [13, 7.40, 310, 95, 340, 390, 'Ep14 Joan 7.40s'],
      [13, 7.78, 310, 95, 340, 390, 'Ep14 Joan 7.78s (critico)'],
      [13, 8.40, 310, 95, 340, 390, 'Ep14 Joan 8.40s'],
      [5,  2.40, 310, 95, 340, 390, 'Guitarra · Japosai'],
      [11, 3.60, 80,  95, 340, 390, 'Brindis · Alex'],
      [0,  2.35, 130, 115, 300, 360, 'Caminata · Cris perfil'],
      [7,  4.50, 310, 115, 340, 370, 'Sentado · Ciwa perfil']
    ];
    for (const [i, [n, t, sx, sy, sw, sh, lbl]] of shots.entries()) {
      lab.render(n, t, false);
      const col = i % 4, row = Math.floor(i / 4);
      g.drawImage(src, sx, sy, sw, sh, col * 320, row * 380, 320, 380);
      g.fillStyle = '#0d1520e4'; g.fillRect(col * 320, row * 380, 265, 26);
      g.fillStyle = '#98f2d5'; g.font = 'bold 14px system-ui';
      g.fillText(lbl, col * 320 + 8, row * 380 + 18);
    }
    return out.toDataURL('image/png').split(',')[1];
  })()`);
  writeFileSync('demos/animation-lab/arm-verification.png', Buffer.from(armSheetB64, 'base64'));
  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
  console.log('Generated head-turnaround-7actors.png and arm-verification.png');
}, { lab: true, webgl: true });
