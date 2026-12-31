import { test, expect } from '@playwright/test';

test.describe('ProteinSynthesis 3.0 — Blindagem Tablet (768x1024) 2D+3D & Atlas 3D', () => {
  test('Tablet 2D+3D em Replicacao + Atlas 3D B-DNA: ergonomia HUD, zero overflow e zero vazamento GPU', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.addInitScript(() => {
      try {
        localStorage.setItem('proteinSynthesis.onboardSeen.v1', '1');
        localStorage.setItem('proteinSynthesis.welcomeTourSeen', '1');
        localStorage.setItem('proteinSynthesis.viewMode3d', '2d');
      } catch {}
    });

    await page.goto('/beta');
    await page.locator('#wb-load-hbs-btn').click();
    await expect(page.locator('#wb-duplex-grid .bp-col').first()).toBeVisible();

    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#replication-dialog')).toBeVisible();
    await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="both"]').click();

    await page.waitForFunction(() => {
      const c = document.querySelector('#repl-stage-3d canvas.three-webgl-canvas');
      return Boolean(c && c.width > 80 && c.height > 80);
    }, { timeout: 12000 });

    const replMetrics = await page.evaluate(() => {
      const hud = document.querySelector('#repl-stage-3d .three-stage-hud');
      const svg = document.querySelector('#repl-scene-svg');
      return {
        ovX: Math.round(document.documentElement.scrollWidth - window.innerWidth),
        svgVisible: Boolean(svg && svg.getBoundingClientRect().height > 60),
        hudHeight: Math.round(hud?.getBoundingClientRect().height || 0)
      };
    });
    expect(replMetrics.ovX).toBeLessThanOrEqual(2);
    expect(replMetrics.svgVisible).toBe(true);
    expect(replMetrics.hudHeight).toBeGreaterThan(0);
    expect(replMetrics.hudHeight).toBeLessThanOrEqual(54);

    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    await page.waitForFunction(() => {
      const t = window.__psWebGLTelemetry?.();
      return Boolean(t && t.activeStages === 0 && t.geometries === 0);
    }, { timeout: 5000 });

    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="dna"]').click();
    await page.locator('#atlas-3d-btn-dna').click();
    await page.waitForFunction(() => {
      const c = document.querySelector('#atlas-3d-stage-dna canvas.three-webgl-canvas');
      return Boolean(c && c.width > 80 && c.height > 80);
    }, { timeout: 12000 });

    const atlasOvX = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    expect(atlasOvX).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
  });
});
