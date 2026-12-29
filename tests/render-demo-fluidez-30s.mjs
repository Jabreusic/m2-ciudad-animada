import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';
import fs from 'node:fs';

const project = JSON.parse(fs.readFileSync(new URL('../demos/demo-fluidez-30s.json', import.meta.url), 'utf8'));
const sheetOnly = process.argv.includes('--sheet-only');
const times = sheetOnly ? [9.2, 10.6, 12.2, 13.0, 15.0, 17.2, 24.8, 28.4] : [1.4, 5.4, 9.2, 13.0, 17.2, 21.4, 24.8, 28.4];

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  // 1. Render 8-frame 4x2 contact sheet (each 640x360 -> 1280x1440)
  const sheetB64 = await evalJS(`(() => {
    M2.setProject(${JSON.stringify(project)});
    M2.resize(640, 360);
    const c = document.createElement('canvas');
    c.width = 1280; c.height = 1440;
    const ctx = c.getContext('2d');
    const times = ${JSON.stringify(times)};
    times.forEach((t, i) => {
      M2.renderAt(t);
      const x = (i % 2) * 640, y = Math.floor(i / 2) * 360;
      ctx.drawImage(M2.engine.canvas, x, y, 640, 360);
      ctx.fillStyle = 'rgba(10,16,28,0.76)';
      ctx.fillRect(x + 532, y + 10, 96, 28);
      ctx.fillStyle = '#ffdc86';
      ctx.font = 'bold 16px Montserrat, Arial';
      ctx.fillText('t = ' + t.toFixed(1) + 's', x + 540, y + 29);
    });
    return c.toDataURL('image/jpeg', 0.93).split(',')[1];
  })()`);
  fs.writeFileSync('demos/demo-fluidez-30s.jpg', Buffer.from(sheetB64, 'base64'));
  console.log('Saved demos/demo-fluidez-30s.jpg');
  if (sheetOnly) {
    if (pageErrors.length) { console.error('Page errors:', pageErrors); process.exitCode = 1; }
    return;
  }

  // 2. Render full deterministic 30s 24fps MP4 (960x540 16:9)
  const t0 = Date.now();
  const mp4B64 = await evalJS(`(async () => {
    const { exportDeterministic } = await import('./src/export.js');
    M2.resize(960, 540);
    const clip = await exportDeterministic(M2.engine, ${project.duration});
    const reader = new FileReader();
    return new Promise((resolve) => {
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob([clip]));
    });
  })()`);
  fs.writeFileSync('demos/demo-fluidez-30s.mp4', Buffer.from(mp4B64, 'base64'));
  console.log(`Saved demos/demo-fluidez-30s.mp4 (${((Date.now() - t0) / 1000).toFixed(1)}s, ${(Buffer.from(mp4B64, 'base64').length / 1048576).toFixed(2)} MB)`);
  if (pageErrors.length) {
    console.error('Page errors:', pageErrors);
    process.exitCode = 1;
  }
}, { page: 'index', probe: '!!window.M2?.ready', timeout: 240000, webgl: true });
