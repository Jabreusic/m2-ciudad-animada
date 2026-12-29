// Live WebGL visual audit for Carro Concho (exterior 7 plazas + interior 7 plazas)
// and Guagua Pública / Voladora RD (exterior 8 plazas + interior chofer/cobrador/pasajeros).
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve('.');
const OUT = resolve(ROOT, 'demos/animation-lab/antigravity-visual/exteriors');
mkdirSync(OUT, { recursive: true });

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const { CityEngine } = await import('/src/engine.js');
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const cast7 = cap.characters.slice(0, 7);
    const cast8 = [
      ...cast7,
      { ...cast7[1], id: 'cobrador', name: 'Cobrador', color: '#e08b36', outfit: 'tee', cap: true, headwear: 'cap' }
    ];

    async function renderShot(projSpec, t = 2.4, w = 640, h = 360) {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const eng = new CityEngine(cv, {
        title: '',
        duration: 8,
        demo: false,
        showHud: false,
        crowd: false,
        traffic: false,
        ...projSpec
      });
      eng.resize(w, h);
      eng.renderAt(t);
      const out = document.createElement('canvas');
      out.width = w; out.height = h;
      out.getContext('2d').drawImage(cv, 0, 0);
      eng.renderer.dispose();
      return out;
    }

    const shots = [
      {
        title: 'CARRO CONCHO · EXTERIOR 3D (CHOFER + 2 ALANTE + 4 ATRÁS = 7 PLAZAS)',
        t: 2.2,
        proj: {
          setting: 'paseoBarrio',
          characters: cast7,
          vehicles: [{
            id: 'concho_m2',
            type: 'carroConcho',
            color: '#a83232',
            driver: cast7[0].id,
            passengers: cast7.slice(1).map(c => c.id),
            x: 0,
            z: 1.45,
            yaw: 1.18,
            lights: true
          }],
          captions: [{
            start: 0, end: 8, world: 'paseoBarrio', light: 'day',
            camera: 'diagRight', zoom: 1.08, camPitch: 4,
            actions: cast7.map(() => 'ride')
          }]
        }
      },
      {
        title: 'CARRO CONCHO · INTERIOR (1 CHOFER + 2 DELANTE + 4 ATRÁS)',
        t: 2.6,
        proj: {
          setting: 'carroConchoInt',
          characters: cast7,
          captions: [{
            start: 0, end: 8, world: 'carroConchoInt', light: 'day',
            camera: 'wide', zoom: 1.04, camPitch: 2,
            actions: ['sit', 'sit', 'sit', 'sit', 'sit', 'sit', 'sit'],
            expressions: ['determined', 'anxious', 'happy', 'confused', 'angry', 'happy', 'shock'],
            anchors: [
              'concho_chofer',
              'concho_delante_1',
              'concho_delante_2',
              'concho_atras_1',
              'concho_atras_2',
              'concho_atras_3',
              'concho_atras_4'
            ]
          }]
        }
      },
      {
        title: 'GUAGUA PÚBLICA / VOLADORA RD · EXTERIOR 3D (CHOFER + COBRADOR + 6)',
        t: 2.2,
        proj: {
          setting: 'paseoBarrio',
          characters: cast8,
          vehicles: [{
            id: 'guagua_m2',
            type: 'guagua',
            color: '#ebe6da',
            driver: cast8[0].id,
            passengers: cast8.slice(1).map(c => c.id),
            x: 0,
            z: 1.55,
            yaw: 1.24,
            lights: true
          }],
          captions: [{
            start: 0, end: 8, world: 'paseoBarrio', light: 'warm',
            camera: 'diagRight', zoom: 0.94, camPitch: 3,
            actions: cast8.map(() => 'ride')
          }]
        }
      },
      {
        title: 'GUAGUA PÚBLICA / VOLADORA RD · INTERIOR (CHOFER + COBRADOR + PASAJEROS)',
        t: 3.1,
        proj: {
          setting: 'guaguaInt',
          characters: cast8,
          captions: [{
            start: 0, end: 8, world: 'guaguaInt', light: 'day',
            camera: 'wide', zoom: 1.12, camPitch: 2,
            actions: ['sit', 'sit', 'sit', 'sit', 'sit', 'sit', 'wave', 'idle'],
            anchors: [
              'guagua_chofer',
              'guagua_asiento_1',
              'guagua_asiento_2',
              'guagua_asiento_3',
              'guagua_asiento_4',
              'guagua_asiento_5',
              'guagua_cobrador',
              'guagua_pasillo_1'
            ]
          }]
        }
      }
    ];

    const sw = 640, sh = 360;
    const sheet = document.createElement('canvas');
    sheet.width = sw * 2; sheet.height = sh * 2 + 44;
    const g = sheet.getContext('2d');
    g.fillStyle = '#0c131c'; g.fillRect(0, 0, sheet.width, sheet.height);
    g.fillStyle = '#f2c96b'; g.font = 'bold 19px system-ui';
    g.fillText('M2 CIUDAD ANIMADA · CARRO CONCHO (7 PLAZAS) Y GUAGUA PÚBLICA RD — EXTERIOR E INTERIOR (WEBGL)', 18, 29);

    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      const img = await renderShot(s.proj, s.t, sw, sh);
      const x = (i % 2) * sw, y = 44 + Math.floor(i / 2) * sh;
      g.drawImage(img, x, y);
      g.fillStyle = 'rgba(10,18,28,0.84)'; g.fillRect(x, y, sw, 28);
      g.fillStyle = '#8df1d6'; g.font = 'bold 12px system-ui';
      g.fillText(s.title, x + 10, y + 18);
    }

    return sheet.toDataURL('image/png');
  })()`);

  if (pageErrors.length) console.warn('Page errors:', pageErrors);
  writeFileSync(resolve(OUT, 'concho-guagua-sheet.png'), Buffer.from(res.split(',')[1], 'base64'));
  console.log('Saved concho-guagua-sheet.png to', OUT);
}, { webgl: true });
