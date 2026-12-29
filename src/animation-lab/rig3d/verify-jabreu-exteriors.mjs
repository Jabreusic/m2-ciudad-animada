// Live WebGL visual audit for Casa de Jabreu, Estudio Casero de Jabreu,
// Parque y Cancha, Avenida de Desplazamiento, and refined exteriors (street, alley, patio, highway).
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve('.');
const OUT = resolve(ROOT, 'demos/animation-lab/antigravity-visual/exteriors');
mkdirSync(OUT, { recursive: true });

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const { CityEngine } = await import('/src/engine.js');
    const { applyUniverseLocationToProject } = await import('/src/universe-locations.js');
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const byId = Object.fromEntries(cap.characters.map(c => [c.id, c]));

    const cast = [byId.joan, byId.ciwa, byId.chris].filter(Boolean);

    async function renderShot(spec, w = 640, h = 360) {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      let proj = {
        title: '',
        duration: 8,
        demo: false,
        showHud: false,
        crowd: false,
        traffic: false,
        setting: spec.world,
        characters: spec.chars || cast.slice(0, 2),
        captions: [spec.cue]
      };
      if (spec.universeLoc) {
        applyUniverseLocationToProject(proj, spec.universeLoc);
      }
      const eng = new CityEngine(cv, proj);
      eng.resize(w, h);
      eng.renderAt(spec.t ?? 2.4);
      const out = document.createElement('canvas');
      out.width = w; out.height = h;
      out.getContext('2d').drawImage(cv, 0, 0);
      eng.renderer.dispose();
      return out;
    }

    // SHEET 1: Casa de Jabreu Exterior & Estudio Casero (2x2 high-res 1280x780)
    const jabreuShots = [
      {
        title: 'CASA DE JABREU · EXTERIOR (DÍA)',
        world: 'casaJabreuExt',
        universeLoc: 'estudio_jabreu',
        t: 2.2,
        cue: {
          start: 0, end: 8, world: 'casaJabreuExt', light: 'day', camera: 'establishing', zoom: 0.92,
          actions: ['wave', 'sit'],
          anchors: ['jabreu_porch', 'casaJabreuExt_banco']
        }
      },
      {
        title: 'CASA DE JABREU · EXTERIOR (NOCHE · VENTANA ESTUDIO)',
        world: 'casaJabreuExt',
        universeLoc: 'estudio_jabreu',
        t: 3.1,
        cue: {
          start: 0, end: 8, world: 'casaJabreuExt', light: 'night', camera: 'establishing', zoom: 0.92,
          actions: ['talk', 'idle'],
          anchors: ['jabreu_intercom', 'jabreu_porch']
        }
      },
      {
        title: 'ESTUDIO CASERO DE JABREU · INTERIOR (DÍA · DAW + CABINA + SOFÁ)',
        world: 'estudioJabreuInt',
        universeLoc: 'estudio_jabreu',
        chars: cast,
        t: 2.5,
        cue: {
          start: 0, end: 8, world: 'estudioJabreuInt', light: 'day', camera: 'establishing', zoom: 0.84,
          actions: ['work', 'talk', 'sit'],
          props: ['none', 'mic', 'none'],
          anchors: ['jabreu_desk_seat', 'jabreu_vocal_booth', 'jabreu_sofa_left']
        }
      },
      {
        title: 'ESTUDIO CASERO DE JABREU · INTERIOR (NEÓN NOCTURNO · ON AIR)',
        world: 'estudioJabreuInt',
        universeLoc: 'estudio_jabreu',
        chars: cast,
        t: 3.8,
        cue: {
          start: 0, end: 8, world: 'estudioJabreuInt', light: 'neon', camera: 'establishing', zoom: 0.84,
          actions: ['work', 'talk', 'sit'],
          props: ['headphones', 'mic', 'none'],
          anchors: ['jabreu_desk_seat', 'jabreu_vocal_booth', 'jabreu_sofa_right']
        }
      }
    ];

    const sw = 640, sh = 360;
    const sheet1 = document.createElement('canvas');
    sheet1.width = sw * 2; sheet1.height = sh * 2 + 44;
    const g1 = sheet1.getContext('2d');
    g1.fillStyle = '#0c131c'; g1.fillRect(0, 0, sheet1.width, sheet1.height);
    g1.fillStyle = '#f2c96b'; g1.font = 'bold 19px system-ui';
    g1.fillText('M2 CIUDAD ANIMADA · CASA DE JABREU (EXTERIOR) Y ESTUDIO CASERO (WEBGL EN VIVO)', 18, 29);

    for (let i = 0; i < jabreuShots.length; i++) {
      const s = jabreuShots[i];
      const img = await renderShot(s, sw, sh);
      const x = (i % 2) * sw, y = 44 + Math.floor(i / 2) * sh;
      g1.drawImage(img, x, y);
      g1.fillStyle = 'rgba(10,18,28,0.82)'; g1.fillRect(x, y, sw, 28);
      g1.fillStyle = '#8df1d6'; g1.font = 'bold 13px system-ui';
      g1.fillText(s.title, x + 12, y + 19);
    }

    // SHEET 2: Parque/Cancha, Avenida de Desplazamiento y Exteriores Refinados (4x2 grid = 1920x604)
    const extShots = [
      {
        title: 'PARQUE Y CANCHA · DÍA (GLORIETA + CANCHA + PASEO)',
        world: 'parqueCancha', universeLoc: 'parque_cancha', chars: cast, t: 2.2,
        cue: {
          start: 0, end: 8, world: 'parqueCancha', light: 'day', camera: 'establishing', zoom: 0.78,
          actions: ['right', 'sit', 'celebrate'],
          blocking: [
            { manual: true, x: -7.5, z: 0.55, endX: 4.5, endZ: 0.55 },
            { manual: false },
            { manual: true, x: 5.2, z: -3.2, endX: 5.2, endZ: -3.2 }
          ],
          anchors: [null, 'parque_banca_centro', null]
        }
      },
      {
        title: 'PARQUE Y CANCHA · NOCHE (REFLECTOR + FAROLES)',
        world: 'parqueCancha', universeLoc: 'parque_cancha', chars: cast.slice(0, 2), t: 3.1,
        cue: {
          start: 0, end: 8, world: 'parqueCancha', light: 'night', camera: 'establishing', zoom: 0.78,
          actions: ['sit', 'talk'],
          anchors: ['parque_banca_izq', 'parque_banca_der']
        }
      },
      {
        title: 'AVENIDA DEL BARRIO · DESPLAZAMIENTO (DÍA · 23m)',
        world: 'paseoBarrio', chars: cast.slice(0, 2), t: 3.4,
        cue: {
          start: 0, end: 8, world: 'paseoBarrio', light: 'day', camera: 'wide', zoom: 0.76,
          actions: ['right', 'right'],
          blocking: [
            { manual: true, x: -9.5, z: -1.15, endX: 9.5, endZ: -1.15 },
            { manual: true, x: -10.8, z: -0.65, endX: 8.2, endZ: -0.65 }
          ]
        }
      },
      {
        title: 'AVENIDA DEL BARRIO · DESPLAZAMIENTO (NOCHE)',
        world: 'paseoBarrio', chars: cast.slice(0, 2), t: 3.6,
        cue: {
          start: 0, end: 8, world: 'paseoBarrio', light: 'night', camera: 'wide', zoom: 0.76,
          actions: ['sit', 'left'],
          anchors: ['paseo_parada_banca', null],
          blocking: [{ manual: false }, { manual: true, x: 7.5, z: -1.1, endX: -4.5, endZ: -1.1 }]
        }
      },
      {
        title: 'CALLE URBANA (street) · REFINADA',
        world: 'street', chars: cast.slice(0, 2), t: 2.8,
        cue: {
          start: 0, end: 8, world: 'street', light: 'day', camera: 'establishing', zoom: 0.78,
          actions: ['right', 'sit'],
          anchors: [null, 'street_banca_der'],
          blocking: [{ manual: true, x: -8.0, z: -1.8, endX: 4.0, endZ: -1.8 }, { manual: false }]
        }
      },
      {
        title: 'CALLEJÓN NOCTURNO (alley) · REFINADO',
        world: 'alley', chars: cast.slice(0, 2), t: 2.6,
        cue: {
          start: 0, end: 8, world: 'alley', light: 'night', camera: 'establishing', zoom: 0.88,
          actions: ['sneak', 'think'],
          blocking: [
            { manual: true, x: -2.4, z: -0.6, endX: 1.4, endZ: -0.6 },
            { manual: true, x: 1.9, z: -1.2, endX: 1.9, endZ: -1.2 }
          ]
        }
      },
      {
        title: 'PATIO / JARDÍN (patio) · PÉRGOLA + LUCES + BBQ',
        world: 'patio', chars: cast.slice(0, 2), t: 2.6,
        cue: {
          start: 0, end: 8, world: 'patio', light: 'warm', camera: 'establishing', zoom: 0.86,
          actions: ['sit', 'talk'],
          anchors: ['patio_bench', 'patio_grill']
        }
      },
      {
        title: 'CARRETERA / AUTOPISTA (highway) · REFINADA',
        world: 'highway', chars: cast.slice(0, 2), t: 2.4,
        cue: {
          start: 0, end: 8, world: 'highway', light: 'warm', camera: 'establishing', zoom: 0.78,
          actions: ['runRight', 'wave'],
          blocking: [
            { manual: true, x: -8.0, z: -1.5, endX: 8.0, endZ: -1.5 },
            { manual: true, x: 3.0, z: -2.1, endX: 3.0, endZ: -2.1 }
          ]
        }
      }
    ];

    const ew = 480, eh = 280;
    const sheet2 = document.createElement('canvas');
    sheet2.width = ew * 4; sheet2.height = eh * 2 + 44;
    const g2 = sheet2.getContext('2d');
    g2.fillStyle = '#0c131c'; g2.fillRect(0, 0, sheet2.width, sheet2.height);
    g2.fillStyle = '#f2c96b'; g2.font = 'bold 19px system-ui';
    g2.fillText('M2 CIUDAD ANIMADA · PARQUE/CANCHA, AVENIDA DE DESPLAZAMIENTO Y EXTERIORES REFINADOS (WEBGL)', 18, 29);

    for (let i = 0; i < extShots.length; i++) {
      const s = extShots[i];
      const img = await renderShot(s, ew, eh);
      const x = (i % 4) * ew, y = 44 + Math.floor(i / 4) * eh;
      g2.drawImage(img, x, y);
      g2.fillStyle = 'rgba(10,18,28,0.84)'; g2.fillRect(x, y, ew, 26);
      g2.fillStyle = '#8df1d6'; g2.font = 'bold 12px system-ui';
      g2.fillText(s.title, x + 10, y + 17);
    }

    return {
      s1: sheet1.toDataURL('image/png'),
      s2: sheet2.toDataURL('image/png')
    };
  })()`);

  if (pageErrors.length) console.warn('Page errors:', pageErrors);
  writeFileSync(resolve(OUT, 'jabreu-casa-estudio-sheet.png'), Buffer.from(res.s1.split(',')[1], 'base64'));
  writeFileSync(resolve(OUT, 'exteriors-streets-parks-sheet.png'), Buffer.from(res.s2.split(',')[1], 'base64'));
  console.log('Saved visual audit sheets to', OUT);
}, { webgl: true });
