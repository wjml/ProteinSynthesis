import { test, expect } from '@playwright/test';

test.describe('Performance & WebGL Memory Hygiene', () => {
  test('boot /beta rapido e 2 ciclos completos de 3 estudios 3D com zero vazamento GPU', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.addInitScript(() => {
      try {
        localStorage.setItem('proteinSynthesis.onboardSeen.v1', '1');
        localStorage.setItem('proteinSynthesis.welcomeTourSeen', '1');
        localStorage.setItem('proteinSynthesis.viewMode3d', '3d');
      } catch {}
    });

    const t0 = Date.now();
    await page.goto('/beta', { waitUntil: 'domcontentloaded' });
    const dclMs = Date.now() - t0;
    expect(dclMs).toBeLessThan(8000);

    await page.waitForSelector('#wb-ref-list .ref-item');
    await page.locator('#wb-ref-list .ref-item').first().click();

    const studioButtons = ['#wb-replication-btn', '#wb-transcription-btn', '#wb-protein-struct-btn'];
    const replPeaks = [];

    for (let cycle = 0; cycle < 2; cycle++) {
      for (const btn of studioButtons) {
        await page.locator(btn).click();
        await page.waitForFunction(() => {
          const t = window.__psWebGLTelemetry?.();
          return Boolean(t && t.activeCanvases === 1 && t.activeStages === 1 && t.geometries > 0);
        }, { timeout: 12000 });

        const openStats = await page.evaluate(() => window.__psWebGLTelemetry?.());
        expect(openStats.activeCanvases).toBe(1);
        expect(openStats.activeStages).toBe(1);
        expect(openStats.geometries).toBeGreaterThan(0);
        expect(openStats.textures).toBeGreaterThanOrEqual(0);
        expect(openStats.programs).toBeGreaterThan(0);
        if (btn === '#wb-replication-btn') replPeaks.push(openStats);

        await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
        await page.waitForFunction(() => {
          const t = window.__psWebGLTelemetry?.();
          return Boolean(t && t.activeStages === 0 && t.activeCanvases === 0);
        }, { timeout: 5000 });

        const closedStats = await page.evaluate(() => window.__psWebGLTelemetry?.());
        expect(closedStats.activeStages).toBe(0);
        expect(closedStats.activeCanvases).toBe(0);
        expect(closedStats.geometries).toBe(0);
        expect(closedStats.textures).toBe(0);
        expect(closedStats.programs).toBe(0);
      }
    }

    expect(replPeaks.length).toBe(2);
    expect(replPeaks[1].geometries).toBeLessThanOrEqual(replPeaks[0].geometries + 2);
    expect(replPeaks[1].textures).toBeLessThanOrEqual(replPeaks[0].textures + 2);
    expect(errors).toEqual([]);
  });
});
