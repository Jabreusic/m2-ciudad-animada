import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';

const cap03 = JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json', import.meta.url), 'utf8'));
const cast = ['ciwa', 'joan', 'japosai', 'lia', 'yeya'].map((id) => cap03.characters.find((c) => c.id === id));

test('Anime visual profile 3D (0/45/90/135/180°, expressions, 24fps turn) + Ciwa powerUp shorts fix + Cartoon9 preservation', async () => {
  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    const res = await evalJS(`(async () => {
      const mod = await import('/src/animation-lab/rig3d/unified-renderer.js');
      const cast = ${JSON.stringify(cast)};
      const cfg = { ...mod.DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9', visualBackend: 'gpu', animeV1: { enabled: true, intensity: 1.0 } };

      const animeSpec = {
        id: 'kenji_anime', name: 'Kenji', gender: 'male', build: 'athletic', age: 'adult',
        style: 'spiky', outfit: 'jacket', bottom: 'pants', shoes: 'sneakers',
        headwear: 'none', eyewear: 'none', accessory: 'none',
        color: '#2e5d9e', pants: '#222838', hair: '#1b2438', skin: '#e8bf9c', size: 1.03,
        visualProfile: 'anime', face: { eyeColor: '#2c7be5', eyeSize: 1.08, jawShape: 'sharp' }
      };

      const cv = document.createElement('canvas'); cv.width = 320; cv.height = 540;
      const g = cv.getContext('2d');

      // 1. Anime head across 0/45/90/135/180°
      const rAnime = mod.createUnifiedActorRenderer(animeSpec, 0);
      const animeAngles = [];
      for (const deg of [0, 45, 90, 135, 180]) {
        g.clearRect(0, 0, 320, 540);
        const rep = rAnime(g, 0.5, { action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: deg * Math.PI / 180, blink: 0, elapsed: 1, lookCamera: true }, cfg);
        animeAngles.push({ deg, head: rep.telemetry.animeHead, cartoon9: rep.telemetry.cartoon9Head });
      }

      // 2. Expressions + mouth interior (0° & 45° & 90° profile)
      const exprChecks = [];
      for (const ep of [
        { name: 'talkA_0', yaw: 0, expr: 'happy', speaking: true, jaw: 0.78, viseme: 'A', blink: 0 },
        { name: 'angryE_0', yaw: 0, expr: 'angry', speaking: true, jaw: 0.70, viseme: 'E', blink: 0 },
        { name: 'shockO_90', yaw: Math.PI / 2, expr: 'shock', speaking: true, jaw: 0.92, viseme: 'O', blink: 0 },
        { name: 'blink_0', yaw: 0, expr: 'neutral', speaking: false, jaw: 0, viseme: 'closed', blink: 1.0 }
      ]) {
        g.clearRect(0, 0, 320, 540);
        const rep = rAnime(g, 0.5, { action: 'idle', upperAction: 'idle', expression: ep.expr, relYaw: ep.yaw, speaking: ep.speaking, jawOpen: ep.jaw, viseme: ep.viseme, blink: ep.blink, elapsed: 1, lookCamera: true }, cfg);
        exprChecks.push({ name: ep.name, head: rep.telemetry.animeHead });
      }

      // 3. 24fps turnaround sweep (0° -> 180° in 24 frames): zero duplicated eyes & valid hair locks on every frame
      let maxDupEye24 = 0, minLocks24 = Infinity;
      for (let f = 0; f <= 24; f++) {
        g.clearRect(0, 0, 320, 540);
        const yaw = (f / 24) * Math.PI;
        const rep = rAnime(g, f / 24, { action: 'idle', upperAction: 'idle', expression: 'happy', relYaw: yaw, speaking: true, jawOpen: 0.65, viseme: 'A', blink: f === 6 ? 1 : 0, elapsed: f / 24, lookCamera: true }, cfg);
        maxDupEye24 = Math.max(maxDupEye24, rep.telemetry.animeHead.duplicatedEyePixels);
        minLocks24 = Math.min(minLocks24, rep.telemetry.animeHead.hairLockCount);
      }

      // 4. Ciwa powerUp shorts check across 0/45/90/135/180° (cuff trimmed & zero bare thigh above upper shorts cloth)
      const ciwaSpec = cast[0];
      const rCiwa = mod.createUnifiedActorRenderer(ciwaSpec, 0);
      const ciwaChecks = [];
      for (const deg of [0, 45, 90, 135, 180]) {
        g.clearRect(0, 0, 320, 540);
        const rep = rCiwa(g, 0.35, { action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: deg * Math.PI / 180, elapsed: 0.35, lookCamera: true }, cfg);
        ciwaChecks.push({
          deg,
          shortsCuffTrimmed: rep.telemetry.art4?.shortsCuffTrimmed,
          minAreaRatio: rep.telemetry.garmentMesh?.lower?.minAreaRatio,
          collapsed: rep.telemetry.garmentMesh?.lower?.collapsed,
          headArt: rep.telemetry.cartoon9Head?.artVersion,
          hasAnimeHead: !!rep.telemetry.animeHead
        });
      }

      // 5. Cartoon9 cast identity preservation (ciwa, joan, japosai, lia, yeya)
      const cartoon9CastCheck = cast.map((sp, i) => {
        g.clearRect(0, 0, 320, 540);
        const r = mod.createUnifiedActorRenderer(sp, i);
        const rep = r(g, 0.5, { action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: 0, elapsed: 1, lookCamera: true }, cfg);
        return { id: sp.id, artVersion: rep.telemetry.cartoon9Head?.artVersion, hasAnimeHead: !!rep.telemetry.animeHead };
      });

      return { animeAngles, exprChecks, maxDupEye24, minLocks24, ciwaChecks, cartoon9CastCheck };
    })()`);

    assert.equal(pageErrors.length, 0, 'No browser page errors');

    // Anime head checks
    for (const a of res.animeAngles) {
      assert.equal(a.head?.artVersion, 'anime-v1', `deg ${a.deg} uses anime-v1 head`);
      assert.equal(a.cartoon9, undefined, `deg ${a.deg} does not invoke cartoon9 head`);
      assert.equal(a.head.skullAnchoredHair, true);
      assert.ok(a.head.hairLockCount >= 30, `deg ${a.deg} sculpted locks >= 30`);
      assert.ok(a.head.hairPixels > 2000, `deg ${a.deg} has substantial 3D hair coverage`);
      assert.equal(a.head.duplicatedEyePixels, 0, `deg ${a.deg} zero duplicated eyes`);
      assert.equal(a.head.farEyeOccluded, true, `deg ${a.deg} far eye properly occluded`);
      if (a.deg <= 90) assert.ok(a.head.eyePixels >= 800, `deg ${a.deg} eye clearly visible (${a.head.eyePixels})`);
      else assert.equal(a.head.eyePixels, 0, `deg ${a.deg} back view has 0 eye pixels`);
    }

    // Expressions + mouth interior checks
    const shock90 = res.exprChecks.find((e) => e.name === 'shockO_90');
    assert.equal(shock90.head.oralCavity, true);
    assert.ok(shock90.head.mouthPixels > 40, '90° profile mouth interior rendered');
    assert.ok(shock90.head.teethPixels > 0, '90° profile upper teeth visible');
    assert.ok(shock90.head.tonguePixels > 0, '90° profile tongue visible');
    for (const e of res.exprChecks) {
      assert.equal(e.head.duplicatedEyePixels, 0, `${e.name} zero duplicated eyes`);
    }

    // 24fps turnaround sweep
    assert.equal(res.maxDupEye24, 0, 'Zero duplicated eyes across entire 24fps turnaround');
    assert.ok(res.minLocks24 >= 30);

    // Ciwa powerUp shorts fix
    for (const c of res.ciwaChecks) {
      assert.equal(c.shortsCuffTrimmed, 2, `Ciwa powerUp deg ${c.deg} both shorts cuffs trimmed`);
      assert.ok(c.minAreaRatio >= 0.12, `Ciwa powerUp deg ${c.deg} shorts minAreaRatio healthy (${c.minAreaRatio})`);
      assert.equal(c.headArt, 'cartoon9', `Ciwa deg ${c.deg} preserves cartoon9 head`);
      assert.equal(c.hasAnimeHead, false);
    }

    // Cartoon9 cast identity preservation
    for (const actor of res.cartoon9CastCheck) {
      assert.equal(actor.artVersion, 'cartoon9', `${actor.id} preserves Cartoon9 identity`);
      assert.equal(actor.hasAnimeHead, false, `${actor.id} does not opt into anime head`);
    }
  }, { page: 'index', probe: '!!window.M2?.ready', timeout: 120000, webgl: true });
});
