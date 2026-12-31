import test from 'node:test';
import assert from 'node:assert/strict';
import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';

test('Rig 3D Unified Lab (spatial-2d-rig-lab): Cartoon9, Anime 3D, Urban, Decal, Elasticity and 3D Props', { timeout: 120000 }, async () => {
  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    const res = await evalJS(`(async () => {
      const $ = (id) => document.getElementById(id);
      const out = {};

      // 1. Default Cartoon9 (Joan)
      let s = window.rig3dLab.drawFrame(0.4);
      out.defaultCartoon9 = {
        artVersion: s.telemetry.cartoon9Head?.artVersion,
        backend: s.telemetry.cartoon9Head?.backend,
        log: $('log').textContent
      };

      // 2. Kenji Anime 3D + neck join + Urban jacket + shirt print
      $('actor').value = 'kenji_anime';
      $('actor').dispatchEvent(new Event('change'));
      $('preset').value = 'handsOnHead';
      $('optUrban').checked = true;
      $('optPrint').value = 'estrella-con-audifonos';
      $('optPrint').dispatchEvent(new Event('change'));
      await new Promise((r) => setTimeout(r, 150));
      s = window.rig3dLab.drawFrame(0.5);
      out.kenjiAnimeUrban = {
        profile: $('visualProfile').value,
        hasAnimeHead: !!s.telemetry.animeHead,
        neckJoin: !!s.telemetry.neckJoin,
        urbanTris: s.telemetry.urban?.triangles || 0,
        headContacts: Object.keys(s.telemetry.headContacts || {})
      };

      // 3. Ciwa powerUp shorts trim + Anime V1 + Elasticity
      $('actor').value = 'ciwa';
      $('actor').dispatchEvent(new Event('change'));
      $('optUrban').checked = false;
      $('optAnimeV1').checked = true;
      $('elasticVal').value = '0.14';
      $('preset').value = 'powerUp';
      s = window.rig3dLab.drawFrame(0.6);
      out.ciwaPowerUp = {
        shortsTrim: s.telemetry.art4?.shortsCuffTrimmed || 0,
        collapsed: s.telemetry.garmentMesh?.lower?.collapsed ?? -1,
        log: $('log').textContent
      };

      // 4. Functional 3D Props: shoppingBag & bottle
      $('optAnimeV1').checked = false;
      $('elasticVal').value = '0';
      $('preset').value = 'shoppingBag';
      s = window.rig3dLab.drawFrame(0.8);
      out.bag = {
        hasMesh: !!s.genericSolidWorld?.meshData,
        tris: s.genericSolidWorld?.meshData?.triangles?.length || 0
      };
      $('preset').value = 'bottle';
      s = window.rig3dLab.drawFrame(0.8);
      out.bottle = {
        hasMesh: !!s.genericSolidWorld?.meshData,
        tris: s.genericSolidWorld?.meshData?.triangles?.length || 0
      };

      // Verify canvas rendered non-empty pixels
      const ctx = $('art').getContext('2d');
      const d = ctx.getImageData(0, 0, 640, 440).data;
      let nonBg = 0;
      for (let i = 0; i < d.length; i += 16) {
        if (Math.abs(d[i] - 239) + Math.abs(d[i + 1] - 226) + Math.abs(d[i + 2] - 200) > 18) nonBg++;
      }
      out.nonBg = nonBg;
      return out;
    })()`);

    assert.equal(res.defaultCartoon9.artVersion, 'cartoon9');
    assert.equal(res.kenjiAnimeUrban.profile, 'anime');
    assert.equal(res.kenjiAnimeUrban.hasAnimeHead, true);
    assert.equal(res.kenjiAnimeUrban.neckJoin, true);
    assert.equal(res.kenjiAnimeUrban.urbanTris, 480);
    assert.equal(res.ciwaPowerUp.shortsTrim, 2);
    assert.equal(res.ciwaPowerUp.collapsed, 0);
    assert.ok(res.bag.hasMesh && res.bag.tris > 50, 'shoppingBag 3D mesh must render');
    assert.ok(res.bottle.hasMesh && res.bottle.tris > 50, 'bottle 3D mesh must render');
    assert.ok(res.nonBg > 500, 'Canvas must have rich rendered pixels');
    assert.deepEqual(pageErrors, []);
  }, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 120000, webgl: true });
});

test('Character Lab (character-lab): Cartoon9/Anime 3D face & body, cartoon9Look, Urban & JSON export', { timeout: 120000 }, async () => {
  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    const res = await evalJS(`(async () => {
      const $ = (id) => document.getElementById(id);
      await new Promise((r) => setTimeout(r, 250));
      const facePx = () => {
        const d = $('faceCanvas').getContext('2d').getImageData(0, 0, 380, 380).data;
        let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 20) n++;
        return n;
      };
      const defaultFace = facePx();

      // Switch to Kenji Anime 3D preset
      document.querySelector('[data-preset="kenji_anime"]').click();
      await new Promise((r) => setTimeout(r, 220));
      const kenjiJson = JSON.parse($('jsonOut').textContent);
      const kenjiFace = facePx();

      // Enable cartoon9Look customization & urban preview
      $('fVisualProfile').value = 'cartoon9';
      $('fVisualProfile').dispatchEvent(new Event('input'));
      $('fHeadwear').value = 'cap';
      $('fHeadwear').dispatchEvent(new Event('input'));
      $('c9Enable').checked = true;
      $('c9CapStyle').value = 'backward';
      $('c9ChainLayers').value = '3';
      $('c9NoseStud').checked = true;
      $('c9Enable').dispatchEvent(new Event('input'));
      $('pUrban').checked = true;
      $('pElastic').value = '0.10';
      await new Promise((r) => setTimeout(r, 220));
      const lookJson = JSON.parse($('jsonOut').textContent);

      return { defaultFace, kenjiProfile: kenjiJson.visualProfile, kenjiFace, look: lookJson.cartoon9Look };
    })()`);

    assert.ok(res.defaultFace > 400, 'Default Cartoon9 face portrait must render pixels');
    assert.equal(res.kenjiProfile, 'anime');
    assert.ok(res.kenjiFace > 400, 'Kenji Anime 3D face portrait must render pixels');
    assert.equal(res.look?.capStyle, 'backward');
    assert.equal(res.look?.chainLayers, 3);
    assert.deepEqual(res.look?.piercings, ['noseStud']);
    assert.deepEqual(pageErrors, []);
  }, { page: 'character-lab', probe: 'Boolean(document.getElementById("jsonOut")?.textContent?.includes("{"))', timeout: 120000, webgl: true });
});

test('Scene Lab (lab): schema v3.0, validation, Anime+Cartoon9 cast, Urban, Art, Compositor & Chair', { timeout: 120000 }, async () => {
  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    const res = await evalJS(`(async () => {
      const $ = (id) => document.getElementById(id);
      $('labCast').value = 'kenji_ciwa';
      $('labUrban').checked = true;
      $('labAnimeV1').checked = true;
      $('labElastic').checked = true;
      $('labChair').checked = true;
      $('labPrint').value = 'estrella-con-audifonos';
      $('labCompositor').value = 'title';
      await window.sceneLab.update();
      window.sceneLab.engine.renderAt(2.0);
      const sample = JSON.parse($('labJson').textContent);
      return {
        schemaVersion: sample.schemaVersion,
        visualVersion: sample.metadata?.m2UnifiedRig?.visualVersion,
        visualBackend: sample.metadata?.m2UnifiedRig?.visualBackend,
        hasAnimeV1: !!sample.metadata?.m2UnifiedRig?.animeV1?.enabled,
        hasElastic: (sample.metadata?.m2UnifiedRig?.cartoonElasticity?.cues?.length || 0) > 0,
        hasUrban: sample.metadata?.m2Urban?.['0']?.cut === 'open',
        hasArt: (sample.metadata?.m2Art?.length || 0) === 1,
        hasComp: (sample.metadata?.m2Compositor?.texts?.length || 0) === 1,
        hasChair: sample.objects?.[0]?.type === 'plasticChair',
        validText: $('labValid').textContent
      };
    })()`);

    assert.equal(res.schemaVersion, '3.0');
    assert.equal(res.visualVersion, 'cartoon9');
    assert.equal(res.visualBackend, 'gpu');
    assert.equal(res.hasAnimeV1, true);
    assert.equal(res.hasElastic, true);
    assert.equal(res.hasUrban, true);
    assert.equal(res.hasArt, true);
    assert.equal(res.hasComp, true);
    assert.equal(res.hasChair, true);
    assert.match(res.validText, /JSON 3\.0 válido/);
    assert.deepEqual(pageErrors, []);
  }, { page: 'lab', probe: 'Boolean(window.sceneLab)', timeout: 120000, webgl: true });
});

test('Hand Rig Lab (hand-rig-lab), Animation Lab (animation-lab) and Acting Review (acting-review)', { timeout: 120000 }, async () => {
  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    const res = await evalJS(`(() => {
      const $ = (id) => document.getElementById(id);
      $('actor').value = 'kenji_anime';
      $('prop').value = 'shoppingBag';
      $('prop').dispatchEvent(new Event('change'));
      const bagOut = window.handRigLab.drawFrame();
      $('prop').value = 'bottle';
      $('prop').dispatchEvent(new Event('change'));
      const botOut = window.handRigLab.drawFrame();
      return {
        bagPose: $('pose').value,
        bagTris: bagOut.propSolid?.meshData?.triangles?.length || 0,
        botTris: botOut.propSolid?.meshData?.triangles?.length || 0,
        log: $('log').textContent
      };
    })()`);
    assert.ok(res.bagTris > 50, 'Hand lab shoppingBag must build 3D triangles');
    assert.ok(res.botTris > 50, 'Hand lab bottle must build 3D triangles');
    assert.deepEqual(pageErrors, []);
  }, { page: 'hand-rig-lab', probe: 'Boolean(window.handRigLab)', timeout: 120000, webgl: true });

  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    const res = await evalJS(`(() => {
      const r1 = window.lab.render(0, 1.2, true, '');
      window.lab.flags.anime = true;
      const r2 = window.lab.render(0, 1.2, false, '');
      return {
        cartoon9Default: window.lab.flags.cartoon9 === true,
        gpuDefault: window.lab.flags.gpu === true,
        heads1: r1.heads.length,
        heads2: r2.heads.length
      };
    })()`);
    assert.equal(res.cartoon9Default, true);
    assert.equal(res.gpuDefault, true);
    assert.ok(res.heads1 > 0 && res.heads2 > 0);
    assert.deepEqual(pageErrors, []);
  }, { page: 'animation-lab', probe: 'Boolean(window.lab)', timeout: 120000, webgl: true });

  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    const res = await evalJS(`(() => {
      const sel = document.getElementById('reel');
      const keys = [...sel.options].map((o) => o.value);
      for (const k of keys) {
        sel.value = k;
        sel.dispatchEvent(new Event('change'));
      }
      return { keys, marks: document.querySelectorAll('#marks button').length };
    })()`);
    assert.ok(res.keys.includes('interaccion') && res.keys.includes('integracion') && res.keys.includes('urban') && res.keys.includes('animeTurn'));
    assert.ok(res.marks >= 4);
    assert.deepEqual(pageErrors, []);
  }, { page: 'acting-review', probe: 'Boolean(document.getElementById("reel"))', timeout: 120000 });
});
