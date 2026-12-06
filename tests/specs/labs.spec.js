import { test, expect, dismissSwal, navigateTo } from '../helpers/setup.js';

test.describe('Laboratórios', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/classic');
    await page.waitForLoadState('networkidle');
    await dismissSwal(page);
  });

  test('Mendel — Cruzamento mono-híbrido', async ({ page }) => {
    await navigateTo(page, 'mendel-lab');
    await page.locator('#mendel-generate-btn').click();
    await page.waitForTimeout(500);
    await expect(page.locator('#mendel-results')).toBeVisible();
  });

  test('Mendel — Aba Epistasia', async ({ page }) => {
    await navigateTo(page, 'mendel-lab');
    await page.locator('#mendel-lab-tab-epistasis').click();
    await page.waitForTimeout(300);
    await page.locator('#epistasis-generate-btn').click();
    await page.waitForTimeout(300);
    await expect(page.locator('#epistasis-results')).toBeVisible();
  });

  test('Mendel — Aba ABO', async ({ page }) => {
    await navigateTo(page, 'mendel-lab');
    await page.locator('#mendel-lab-tab-abo').click();
    await page.waitForTimeout(300);
    await page.locator('#abo-generate-btn').click();
    await page.waitForTimeout(300);
    await expect(page.locator('#abo-results')).toBeVisible();
  });

  test('Heredogramas — Gerar estudo', async ({ page }) => {
    await navigateTo(page, 'pedigree-lab');
    await page.locator('#pedigree-generate-btn').click();
    await page.waitForTimeout(500);
    await expect(page.locator('#pedigree-svg-wrapper svg')).toBeVisible();
  });

  test('Cariótipo — Visualizar Down', async ({ page }) => {
    await navigateTo(page, 'karyotype-lab');
    await page.locator('#karyo-view-btn').click();
    await page.waitForTimeout(500);
    await expect(page.locator('#karyo-grid')).toBeVisible();
    const chromosomes = page.locator('#karyo-grid .karyo-slot');
    const count = await chromosomes.count();
    expect(count).toBeGreaterThan(0);
  });

  test('PopGen — Calcular frequência', async ({ page }) => {
    await navigateTo(page, 'popgen-lab');
    await page.locator('#popgen-calc-qsquared-btn').click();
    await page.waitForTimeout(300);
    await expect(page.locator('#popgen-results')).toBeVisible();
    await expect(page.locator('#popgen-allele-freqs')).toBeVisible();
  });

  test('PopGen — Testar equilíbrio', async ({ page }) => {
    await navigateTo(page, 'popgen-lab');
    await page.locator('#popgen-mode-test').click();
    await page.waitForTimeout(200);
    await page.locator('#popgen-test-btn').click();
    await page.waitForTimeout(300);
    await expect(page.locator('#popgen-results')).toBeVisible();
  });
});
