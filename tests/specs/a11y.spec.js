import { test, expect, dismissSwal } from '../helpers/setup.js';
import PAGES from '../fixtures/pages.js';
import AxeBuilder from '@axe-core/playwright';

test.describe('Acessibilidade', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/classic');
    await page.waitForLoadState('networkidle');
    await dismissSwal(page);
  });

  test('Skip-link aparece ao pressionar Tab', async ({ page }) => {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);
    const skipLink = page.locator('.skip-link:focus');
    await expect(skipLink).toBeVisible({ timeout: 3000 });
  });

  test('Todas as páginas têm aria-label na nav', async ({ page }) => {
    const sidebar = page.locator('#app-sidebar-nav');
    const ariaLabel = await sidebar.getAttribute('aria-label');
    expect(ariaLabel).toBeTruthy();
    expect(ariaLabel.length).toBeGreaterThan(0);
  });

  test('Botões base têm aria-label', async ({ page }) => {
    await page.evaluate(() => {
      const btn = document.querySelector('li#app');
      if (btn) btn.click();
    });
    await page.waitForTimeout(500);
    await dismissSwal(page);

    const baseButtons = await page.locator('.btn-base').all();
    for (const btn of baseButtons) {
      const label = await btn.getAttribute('aria-label');
      const text = await btn.textContent();
      expect(label || text).toBeTruthy();
    }
  });

  test('Rodar axe-core na página inicial (relatório)', async ({ page }) => {
    const results = await new AxeBuilder({ page }).analyze();
    console.log(`\n=== axe-core: Página Inicial ===`);
    console.log(`Violações: ${results.violations.length}`);
    console.log(`Passou: ${results.passes.length}`);
    for (const v of results.violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help}`);
      console.log(`    Elementos: ${v.nodes.length}`);
      console.log(`    Sugestão: ${v.helpUrl}`);
    }
    expect(results.violations.filter(v => v.impact === 'critical').length).toBe(0);
  });

  for (const pageData of PAGES.filter(p => p.id !== 'splash').slice(0, 4)) {
    test(`axe-core: ${pageData.title} (relatório)`, async ({ page }) => {
      await page.evaluate((id) => {
        const btn = document.querySelector(`li#${id}`);
        if (btn) btn.click();
      }, pageData.id);
      await page.waitForTimeout(500);
      await dismissSwal(page);

      const results = await new AxeBuilder({ page }).analyze();
      console.log(`\n=== axe-core: ${pageData.title} ===`);
      console.log(`Violações: ${results.violations.length}`);
      for (const v of results.violations) {
        console.log(`  [${v.impact}] ${v.id}: ${v.help}`);
        console.log(`    Elementos: ${v.nodes.length}`);
      }
      expect(results.violations.filter(v => v.impact === 'critical').length).toBe(0);
    });
  }
});

test.describe('Acessibilidade Beta 2.0 (Light & Dark Mode WCAG)', () => {
  test('Beta 2.0 Dark Mode sem violações críticas em Bancada, Regulação/Clínica e Avaliação', async ({ page }) => {
    await page.goto('/beta');
    await page.locator('#beta-theme-toggle').click();
    await expect(page.locator('body')).toHaveClass(/dark-theme/);

    const rBench = await new AxeBuilder({ page }).analyze();
    expect(rBench.violations.filter(v => v.impact === 'critical').length).toBe(0);

    await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
    await expect(page.locator('#operon-svg-host svg')).toBeVisible();
    const rReg = await new AxeBuilder({ page }).analyze();
    expect(rReg.violations.filter(v => v.impact === 'critical').length).toBe(0);

    await page.locator('#beta-lab-switcher [data-lab="clinical"]').click();
    await expect(page.locator('#pgx-svg-host svg')).toBeVisible();
    const rClin = await new AxeBuilder({ page }).analyze();
    expect(rClin.violations.filter(v => v.impact === 'critical').length).toBe(0);

    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#eval-hub-tabs')).toBeVisible();
    const rEval = await new AxeBuilder({ page }).analyze();
    expect(rEval.violations.filter(v => v.impact === 'critical').length).toBe(0);
  });
});
