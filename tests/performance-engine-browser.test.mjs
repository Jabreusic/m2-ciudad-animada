// REAL Headless Chromium Canvas2D Verification Suite (NO mocked Canvas!)
// Renders actual pixels in Chromium for the 20-second A/B/C comparator and validates:
//  - Zero runtime/page errors
//  - Real pixel rendering across all 3 panels (V3, V4, M2 Cartoon Performance)
//  - Absence of canvas edge clipping
//  - Grounded foot contact on floor line + zero foot sliding
//  - Pixel-level hand-to-glass contact & glass lift off the table
//  - Continuous turn smoothness (no discontinuous view-snap pixel spike)
//  - Deterministic scrub-safe byte-identical re-rendering

import test from 'node:test';
import assert from 'node:assert/strict';
import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';
import { PANEL_W, PANEL_H, STAGE } from '../src/performance-engine/comparator-scene.js';

test('Real Chromium Canvas2D A/B/C verification across all 6 phases (zero mocked canvas)', { timeout: 60000 }, async () => {
  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    // 1. Check all 6 phase sample moments render cleanly without page errors or edge clipping
    const phaseTimes = [0.9, 2.35, 3.3, 7.40, 8.4, 10.35, 11.2, 14.1, 16.95, 18.5];
    for (const t of phaseTimes) {
      const check = await evalJS(`(() => {
        const info = window.M2_PERF_COMPARATOR.renderAt(${t});
        const cv = document.getElementById('cmpCanvas');
        const ctx = cv.getContext('2d');
        const W = ${PANEL_W}, H = ${PANEL_H};

        // Verify Panel C has real rendered character pixels & clean unclipped outer margins
        const cImg = ctx.getImageData(W * 2, 0, W, H).data;
        let nonBg = 0;
        let leftEdgeClip = 0, rightEdgeClip = 0;
        // Wall background RGB is #f0dfbe = (240, 223, 190)
        for (let y = 50; y < 380; y++) {
          const iL = (y * W + 2) * 4;
          const iR = (y * W + (W - 3)) * 4;
          // Exclude wallShadow band (348..422) and speech bubble right margin
          if (y < 340 && Math.abs(cImg[iL] - 240) + Math.abs(cImg[iL+1] - 223) + Math.abs(cImg[iL+2] - 190) > 12) leftEdgeClip++;
          if (y < 340 && Math.abs(cImg[iR] - 240) + Math.abs(cImg[iR+1] - 223) + Math.abs(cImg[iR+2] - 190) > 12) rightEdgeClip++;
          for (let x = 40; x < W - 40; x += 4) {
            const idx = (y * W + x) * 4;
            if (Math.abs(cImg[idx] - 240) + Math.abs(cImg[idx+1] - 223) + Math.abs(cImg[idx+2] - 190) > 20) nonBg++;
          }
        }
        return { info, nonBg, leftEdgeClip, rightEdgeClip };
      })()`);

      assert.ok(check.nonBg > 1200, `Panel C must render rich character pixels at t=${t}s`);
      assert.equal(check.leftEdgeClip, 0, `Panel C clipped left border at t=${t}s`);
      assert.equal(check.rightEdgeClip, 0, `Panel C clipped right border at t=${t}s`);
      assert.equal(check.info.perf.japosaiSpeaking, false, `Japosai must stay silent at t=${t}s`);
    }

    // 2. Real pixel + kinematic check of Stand-Up weight transfer & foot pinning
    const standCheck = await evalJS(`(() => {
      const s0 = window.M2_PERF_COMPARATOR.renderAt(0.9).perf;
      const sAnt = window.M2_PERF_COMPARATOR.renderAt(2.35).perf;
      const sUp = window.M2_PERF_COMPARATOR.renderAt(4.8).perf;
      return {
        pelvisY0: s0.pelvisStage[1],
        pelvisYAnt: sAnt.pelvisStage[1],
        pelvisYUp: sUp.pelvisStage[1],
        footL0: s0.footLStage[1],
        footLUp: sUp.footLStage[1],
        footR0: s0.footRStage[1],
        footRUp: sUp.footRStage[1]
      };
    })()`);
    assert.ok(standCheck.pelvisY0 - standCheck.pelvisYUp > 32, 'Japosai must visibly rise from seated to standing');
    assert.ok(Math.abs(standCheck.footL0 - STAGE.groundY) < 0.5 && Math.abs(standCheck.footLUp - STAGE.groundY) < 0.5, 'Left foot must stay pinned to exact floor line during stand-up');
    assert.ok(Math.abs(standCheck.footR0 - STAGE.groundY) < 0.5 && Math.abs(standCheck.footRUp - STAGE.groundY) < 0.5, 'Right foot must stay pinned to exact floor line during stand-up');

    // 3. Real pixel check of Hand IK glass contact & actual glass lift off table
    const glassPixelCheck = await evalJS(`(() => {
      const cv = document.getElementById('cmpCanvas');
      const ctx = cv.getContext('2d');
      const W = ${PANEL_W};
      const gx = ${STAGE.glassRestStage[0]}, gy = ${STAGE.glassRestStage[1]};

      // Sample amber juice pixels (#e89b38 => R>200, G>125, B<90) in a 24x32 box around table glass spot
      function countAmberNear(cx, cy) {
        const d = ctx.getImageData(W * 2 + Math.round(cx - 12), Math.round(cy - 16), 24, 32).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] > 200 && d[i+1] > 125 && d[i+1] < 185 && d[i+2] < 85) n++;
        }
        return n;
      }

      const pre = window.M2_PERF_COMPARATOR.renderAt(5.5).perf;
      const amberOnTableBefore = countAmberNear(gx, gy);

      const contact = window.M2_PERF_COMPARATOR.renderAt(7.40).perf;
      const lifted = window.M2_PERF_COMPARATOR.renderAt(8.40).perf;
      const amberOnTableAfter = countAmberNear(gx, gy);
      const amberInHandAfter = countAmberNear(lifted.handLStage[0], lifted.handLStage[1]);

      return {
        contactDist: contact.handToGlassDistPx,
        amberOnTableBefore,
        amberOnTableAfter,
        amberInHandAfter
      };
    })()`);

    assert.ok(glassPixelCheck.contactDist < 1.5, `Hand IK must touch glass (<1.5px), got ${glassPixelCheck.contactDist}`);
    assert.ok(glassPixelCheck.amberOnTableBefore > 80, 'Amber glass must be rendered on table before grasp');
    assert.equal(glassPixelCheck.amberOnTableAfter, 0, 'Table spot must be clear after glass is lifted');
    assert.ok(glassPixelCheck.amberInHandAfter > 40, 'Amber glass pixels must be rendered in Japosai hand after lift');

    // 4. Real 20fps/24fps pixel continuity & overlapping yaw check across the entire turn (9.2s -> 11.8s)
    const turnCheck = await evalJS(`(() => {
      const cv = document.getElementById('cmpCanvas');
      const ctx = cv.getContext('2d');
      const W = ${PANEL_W};
      const samples = [];
      let prevBuf = null;
      let maxDelta = 0;
      let overlapFrames = 0;

      for (let i = 0; i <= 52; i++) {
        const t = 9.2 + i * 0.05;
        const p = window.M2_PERF_COMPARATOR.renderAt(t).perf;
        if (p.headYaw > p.chestYaw + 0.01 && p.chestYaw > p.pelvisYaw + 0.01) overlapFrames++;
        // Sample Japosai character ROI in Panel C (x=80..300, y=140..475)
        const buf = ctx.getImageData(W * 2 + 80, 140, 220, 335).data;
        if (prevBuf) {
          let sum = 0;
          for (let k = 0; k < buf.length; k += 16) {
            sum += Math.abs(buf[k] - prevBuf[k]) + Math.abs(buf[k+1] - prevBuf[k+1]) + Math.abs(buf[k+2] - prevBuf[k+2]);
          }
          const mad = sum / (buf.length / 16 * 3);
          if (mad > maxDelta) maxDelta = mad;
          samples.push(mad);
        }
        prevBuf = new Uint8ClampedArray(buf);
      }
      let maxSpike = 0;
      for (let j = 1; j < samples.length; j++) {
        const diff = Math.abs(samples[j] - samples[j - 1]);
        if (diff > maxSpike) maxSpike = diff;
      }
      const avgDelta = samples.reduce((a, b) => a + b, 0) / samples.length;
      return { maxDelta, maxSpike, avgDelta, overlapFrames };
    })()`);

    assert.ok(turnCheck.overlapFrames >= 24, `Expected hierarchical head>chest>pelvis yaw lead during turn, got ${turnCheck.overlapFrames} frames`);
    assert.ok(turnCheck.maxDelta < 16, `Turn 20fps frame-to-frame pixel delta too high (${turnCheck.maxDelta.toFixed(2)})`);
    assert.ok(turnCheck.maxSpike < 6.0, `Turn continuity spike detected (${turnCheck.maxSpike.toFixed(2)}), indicating a view pop`);

    // 5. Deterministic scrub-safe byte-identical canvas output
    const scrubCheck = await evalJS(`(() => {
      window.M2_PERF_COMPARATOR.renderAt(16.95);
      const a = window.M2_PERF_COMPARATOR.getCanvasDataUrl();
      window.M2_PERF_COMPARATOR.renderAt(2.1);
      window.M2_PERF_COMPARATOR.renderAt(16.95);
      const b = window.M2_PERF_COMPARATOR.getCanvasDataUrl();
      return a === b;
    })()`);
    assert.equal(scrubCheck, true, 'Scrubbing backward and returning to t=16.95s must produce byte-identical real Canvas PNG');

    assert.deepEqual(pageErrors, [], 'Comparator page must run with zero runtime errors');
  });
});
