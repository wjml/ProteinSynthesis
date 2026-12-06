import { test, expect, dismissSwal } from '../helpers/setup.js';
import PAGES from '../fixtures/pages.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../screenshots');

test.describe('Regressão Visual', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/classic');
    await page.waitForLoadState('networkidle');
    await dismissSwal(page);
  });

  for (const pageData of PAGES.filter(p => p.id !== 'splash').slice(0, 5)) {
    test(`Screenshot: ${pageData.title}`, async ({ page }) => {
      await page.evaluate((id) => {
        const btn = document.querySelector(`li#${id}`);
        if (btn) btn.click();
      }, pageData.id);
      await page.waitForTimeout(500);
      await dismissSwal(page);
      await page.waitForTimeout(200);

      const screenshotPath = path.join(SCREENSHOTS_DIR, `${pageData.id}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: true });
      expect(fs.existsSync(screenshotPath)).toBe(true);
    });
  }

  test('Screenshot: simulador com sequência', async ({ page }) => {
    await page.evaluate(() => {
      const btn = document.querySelector('li#app');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);
    await dismissSwal(page);
    await page.locator('#btn-random').click();
    await page.waitForTimeout(500);

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'simulator-with-sequence.png');
    await page.screenshot({ path: screenshotPath, fullPage: true });
    expect(fs.existsSync(screenshotPath)).toBe(true);
  });

  test('Screenshots em modo claro e escuro', async ({ page }) => {
    await page.evaluate(() => {
      const btn = document.querySelector('li#dna');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);
    await dismissSwal(page);

    const lightPath = path.join(SCREENSHOTS_DIR, 'dna-light.png');
    await page.screenshot({ path: lightPath });
    expect(fs.existsSync(lightPath)).toBe(true);

    await page.locator('#theme-toggle').click();
    await page.waitForTimeout(300);

    const darkPath = path.join(SCREENSHOTS_DIR, 'dna-dark.png');
    await page.screenshot({ path: darkPath });
    expect(fs.existsSync(darkPath)).toBe(true);
  });

  test('Screenshots em mobile e desktop', async ({ page }) => {
    await page.evaluate(() => {
      const btn = document.querySelector('li#dna');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);
    await dismissSwal(page);

    const desktopPath = path.join(SCREENSHOTS_DIR, 'dna-desktop.png');
    await page.screenshot({ path: desktopPath });
    expect(fs.existsSync(desktopPath)).toBe(true);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(200);

    const mobilePath = path.join(SCREENSHOTS_DIR, 'dna-mobile.png');
    await page.screenshot({ path: mobilePath });
    expect(fs.existsSync(mobilePath)).toBe(true);
  });
});
