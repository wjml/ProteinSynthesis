import { test, expect } from '@playwright/test';

test.describe('Performance & WebGL Memory Hygiene', () => {
  test('boot /beta rapido e alternancia 3D entre 3 estudios mantem canvas <= 1 sem pageerror', async ({ page }) => {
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
    for (const btn of studioButtons) {
      await page.locator(btn).click();
      await page.waitForTimeout(350);
      const activeCanvases = await page.evaluate(() =>
        [...document.querySelectorAll('canvas')].filter((c) => c.offsetParent !== null && c.width > 0).length
      );
      expect(activeCanvases).toBeLessThanOrEqual(1);
      await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
      await page.waitForTimeout(150);
    }

    expect(errors).toEqual([]);
  });
});
