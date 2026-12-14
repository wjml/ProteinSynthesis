import { test, expect } from '@playwright/test';

test.describe('ProteinSynthesis 3.0 — Blindagem Mobile E2E', () => {
  test('Mobile App Shell: zero overflow (ovX<=2), DNA visível e Bottom Tab Bar', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/beta');
    await page.locator('#wb-load-hbs-btn').click();
    await expect(page.locator('#wb-duplex-grid .bp-col').first()).toBeVisible();

    const metrics = await page.evaluate(() => ({
      ovX: Math.round(document.documentElement.scrollWidth - window.innerWidth),
      dnaTop: Math.round(document.getElementById('wb-duplex-grid')?.getBoundingClientRect().top || 9999),
      vh: window.innerHeight,
      tabPos: getComputedStyle(document.querySelector('.beta-modes')).position
    }));
    expect(metrics.ovX).toBeLessThanOrEqual(2);
    expect(metrics.tabPos).toBe('fixed');

    await page.locator('.layer-btn[data-layer-target="advanced"]').click();
    const advOvX = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    expect(advOvX).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
  });

  test('Mobile Configurações 2.0: perfis rápidos, reset e link legado /classic', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/beta');
    await page.locator('#beta-settings-btn').click();
    await expect(page.locator('#settings-dialog')).toBeVisible();
    await page.locator('[data-cfg-preset="a11y"]').click();
    await expect(page.locator('body')).toHaveClass(/cb-safe/);
    await expect(page.locator('body')).toHaveClass(/font-scale-large/);

    await page.locator('#cfg-reset-prefs-btn').click();
    await expect(page.locator('body')).not.toHaveClass(/cb-safe/);
    await expect(page.locator('body')).not.toHaveClass(/font-scale-large/);

    await page.locator('#settings-legacy-details summary').click();
    await expect(page.locator('#beta-to-classic')).toHaveAttribute('href', '/classic');
    await page.locator('#settings-close-btn').click();
    expect(errors).toEqual([]);
  });

  test('Mobile Fluxos Core: Atlas Vivo, Avaliação (Radar) e Estúdio de Transcrição', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/beta');
    await page.locator('#wb-load-hbs-btn').click();

    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#atlas-dogma-svg svg')).toBeVisible();
    const atlasOvX = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    expect(atlasOvX).toBeLessThanOrEqual(2);

    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#eval-hub-tabs')).toBeVisible();
    await page.locator('#eval-hub-tabs [data-eval-tab="progress"]').click();
    await expect(page.locator('#progress-radar-host svg')).toBeVisible();

    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await page.locator('#wb-transcription-btn').click();
    await expect(page.locator('#transcription-dialog')).toBeVisible();
    await expect(page.locator('#tx-scene-svg')).toBeVisible();
    await page.locator('#tx-close-btn').click();

    expect(errors).toEqual([]);
  });
});
