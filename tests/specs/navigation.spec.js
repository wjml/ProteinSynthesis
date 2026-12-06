import { test, expect, dismissSwal } from '../helpers/setup.js';
import PAGES from '../fixtures/pages.js';

test.describe('Navegação', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/classic');
    await page.waitForLoadState('networkidle');
    await dismissSwal(page);
  });

  for (const pageData of PAGES) {
    test(`${pageData.title} carrega sem erros`, async ({ page }) => {
      if (pageData.id === 'splash') return;

      await page.evaluate((id) => {
        const btn = document.querySelector(`li#${id}`);
        if (btn) btn.click();
      }, pageData.id);
      await page.waitForTimeout(500);

      const active = await page.$(`.content.${pageData.id}.active`);
      expect(active).toBeTruthy();

      const title = await page.title();
      expect(title).toContain(pageData.title.split(' (')[0]);
    });
  }

  test('Menu colapsável abre e fecha', async ({ page }) => {
    // Primeiro navega para uma página para garantir sidebar visível
    await page.evaluate(() => {
      const btn = document.querySelector('div#dna');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);

    const toggle = await page.$('#classical-genetics-toggle');
    expect(toggle).toBeTruthy();

    await toggle.click();
    await page.waitForTimeout(500);
    const submenu = await page.$('#classical-genetics-collapsible.active');
    expect(submenu).toBeTruthy();

    await toggle.click();
    await page.waitForTimeout(500);
    const submenuHidden = await page.$('#classical-genetics-collapsible.active');
    expect(submenuHidden).toBeFalsy();
  });

  test('Título da página reflete a seção atual', async ({ page }) => {
    await page.evaluate(() => {
      const btn = document.querySelector('li#dna');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);
    const title = await page.title();
    expect(title).toBe('DNA | Protein Synthesis');
  });
});
