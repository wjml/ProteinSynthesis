import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('ProteinSynthesis 3.0 — v193 Salto Pedagogico, Mutacao 3D, Aula Pronta QR & RTL', () => {
  test('Modal Aula Pronta (Link & QR) gera URL personalizada e QR Code SVG vetorial', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.addInitScript(() => {
      try {
        localStorage.setItem('proteinSynthesis.onboardSeen.v1', '1');
        localStorage.setItem('proteinSynthesis.welcomeTourSeen', '1');
      } catch {}
    });

    await page.goto('/beta');
    await page.locator('#wb-load-hbs-btn').click();
    await page.locator('#wb-export-menu summary').click();
    await page.locator('#wb-share-btn').click();

    await expect(page.locator('#share-lesson-dialog')).toBeVisible();
    await page.locator('#sl-scene').selectOption('workbench:molecular:structure');
    await page.locator('#sl-mut').selectOption('sickle');
    await page.locator('#sl-layer').selectOption('advanced');
    await page.locator('#sl-lang').selectOption('en');
    await page.locator('#sl-poe').selectOption('on');
    await page.locator('#sl-vm').selectOption('3d');

    const urlVal = await page.locator('#sl-url-input').inputValue();
    expect(urlVal).toContain('studio=structure');
    expect(urlVal).toContain('mut=sickle');
    expect(urlVal).toContain('layer=advanced');
    expect(urlVal).toContain('lang=en');
    expect(urlVal).toContain('poe=on');
    expect(urlVal).toContain('vm=3d');

    await expect(page.locator('#sl-qr-host svg path')).toBeVisible();
    await page.locator('#share-lesson-close').click();
    expect(errors).toEqual([]);
  });

  test('Deep-link Aula Pronta abre direto Estudio Estrutural HbS com cascata WT vs Mutante e mutacao ao vivo', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.addInitScript(() => {
      try {
        localStorage.setItem('proteinSynthesis.onboardSeen.v1', '1');
        localStorage.setItem('proteinSynthesis.welcomeTourSeen', '1');
        localStorage.setItem('proteinSynthesis.viewMode3d', '2d');
      } catch {}
    });

    await page.goto('/beta?mode=workbench&lab=molecular&mut=sickle&studio=structure&poe=on&layer=intermediate');
    await expect(page.locator('#protein-structure-dialog')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#prot-cascade-card')).toBeVisible();
    await expect(page.locator('#prot-cascade-mrna')).toContainText(/GAG.*GUG/);
    await expect(page.locator('#prot-cascade-pheno')).toContainText(/Falciforme/i);

    // Alterna para ΔF508 direto no cartão WT vs. Mutante
    await page.locator('[data-prot-clinical-cmp="cftr"]').click();
    await expect(page.locator('#prot-cascade-site')).toContainText(/ΔF508/);

    // Dispara mutação ao vivo pelo barramento 3D e valida atualização sem erro
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('ps:live-mutation-request', { detail: { ntIdx: 3, newBase: 'A', source: '3d-test' } }));
    });
    await page.waitForTimeout(200);
    expect(errors).toEqual([]);
  });

  test('RTL arabe (?lang=ar) + axe-core WCAG AA com zero violacoes criticas/serias', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.addInitScript(() => {
      try {
        localStorage.setItem('proteinSynthesis.onboardSeen.v1', '1');
        localStorage.setItem('proteinSynthesis.welcomeTourSeen', '1');
      } catch {}
    });

    await page.goto('/beta?lang=ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.locator('#wb-load-hbs-btn').click();
    await page.waitForTimeout(250);

    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const severe = axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(severe).toEqual([]);
    expect(errors).toEqual([]);
  });
});
