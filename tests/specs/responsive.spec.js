import { test, expect, dismissSwal } from '../helpers/setup.js';
import PAGES from '../fixtures/pages.js';

test.describe('Responsividade', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/classic');
    await page.waitForLoadState('networkidle');
    await dismissSwal(page);
  });

  test('Menu mobile abre e fecha', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(500);
    const menuBtn = page.locator('.mobile-menu-btn');
    await expect(menuBtn).toBeVisible({ timeout: 5000 });
    await menuBtn.click();
    await page.waitForTimeout(500);

    const navOpen = await page.evaluate(() => {
      const nav = document.querySelector('nav');
      return nav && nav.classList.contains('nav-open');
    });
    expect(navOpen).toBe(true);

    await page.evaluate(() => {
      const backdrop = document.querySelector('.sidebar-backdrop');
      if (backdrop) backdrop.click();
    });
    await page.waitForTimeout(300);
    const navClosed = await page.evaluate(() => {
      const nav = document.querySelector('nav');
      return nav && !nav.classList.contains('nav-open');
    });
    expect(navClosed).toBe(true);
  });

  test('Fechar menu mobile com Esc', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(200);
    await page.locator('.mobile-menu-btn').click();
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await expect(page.locator('nav')).not.toHaveClass(/nav-open/);
  });

  test('Navegar pelo menu mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(200);
    await page.locator('.mobile-menu-btn').click();
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const btn = document.querySelector('li#dna');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);
    await expect(page.locator('nav')).not.toHaveClass(/nav-open/);
    await expect(page.locator('.content.dna.active')).toBeVisible();
  });

  test('Sidebar visível em desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(200);
    await expect(page.locator('.mobile-menu-btn')).not.toBeVisible();
    await expect(page.locator('nav')).toBeVisible();
  });

  test('Rodapé existe no DOM', async ({ page }) => {
    const footer = page.locator('footer');
    await expect(footer).toBeAttached();
    const text = await footer.textContent();
    expect(text).toContain('Willian');
  });

  for (const pageData of PAGES.slice(0, 4)) {
    test(`${pageData.title} sem overflow em mobile`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.waitForTimeout(200);
      if (pageData.id !== 'splash') {
        await page.evaluate((id) => {
          const btn = document.querySelector(`li#${id}`);
          if (btn) btn.click();
        }, pageData.id);
        await page.waitForTimeout(500);
      }
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      expect(overflow).toBe(false);
    });
  }
});
