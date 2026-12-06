import { test, expect, dismissSwal } from '../helpers/setup.js';

test.describe('Ferramentas', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/classic');
    await page.waitForLoadState('networkidle');
    await dismissSwal(page);
    await page.evaluate(() => {
      const btn = document.querySelector('li#app');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);
    await dismissSwal(page);
  });

  test('Sequência aleatória e export', async ({ page }) => {
    await page.locator('#btn-random').click();
    await page.waitForTimeout(500);
    const seqChars = await page.locator('#main-sequence-panel .sequenceChar').count();
    expect(seqChars).toBeGreaterThanOrEqual(12);
  });

  test('Exportar sequência', async ({ page }) => {
    await page.locator('#btn-random').click();
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const btn = document.querySelector('#btn-export');
      if (btn) btn.click();
    });
    await page.waitForTimeout(300);
    await expect(page.locator('#export-modal')).toBeVisible({ timeout: 5000 });
  });

  test('Fechar modal com Esc', async ({ page }) => {
    await page.locator('#btn-random').click();
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const btn = document.querySelector('#btn-export');
      if (btn) btn.click();
    });
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await expect(page.locator('#export-modal')).not.toBeVisible({ timeout: 5000 });
  });
});
