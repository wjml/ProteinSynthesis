import { test, expect, dismissSwal } from '../helpers/setup.js';

test.describe('Tema', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/classic');
    await page.waitForLoadState('networkidle');
    await dismissSwal(page);
  });

  test('Alternar para modo escuro', async ({ page }) => {
    await page.locator('#theme-toggle').click();
    await page.waitForTimeout(300);
    const hasDark = await page.evaluate(() => document.body.classList.contains('dark-theme'));
    expect(hasDark).toBe(true);
  });

  test('Alternar de volta para claro', async ({ page }) => {
    await page.locator('#theme-toggle').click();
    await page.waitForTimeout(200);
    await page.locator('#theme-toggle').click();
    await page.waitForTimeout(200);
    const hasDark = await page.evaluate(() => document.body.classList.contains('dark-theme'));
    expect(hasDark).toBe(false);
  });

  test('Persistência após reload', async ({ page }) => {
    await page.locator('#theme-toggle').click();
    await page.waitForTimeout(300);
    await page.reload();
    await page.waitForLoadState('networkidle');
    const hasDark = await page.evaluate(() => document.body.classList.contains('dark-theme'));
    expect(hasDark).toBe(true);
  });

  test('Simulador em modo escuro', async ({ page }) => {
    await page.locator('#theme-toggle').click();
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const btn = document.querySelector('li#app');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);
    await page.locator('#btn-random').click();
    await page.waitForTimeout(500);
    const aminoacids = page.locator('.aminoacid');
    await expect(aminoacids.first()).toBeVisible();
  });
});
