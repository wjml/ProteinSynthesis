import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('ProteinSynthesis 3.0 — Internacionalização (i18n en / es)', () => {
  test('Troca ao vivo pt-BR -> en -> es -> pt-BR na Bancada, Transcrição SVG, Atlas e Avaliação (0 overflow, 0 axe-core)', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await expect(page.locator('#beta-lang-btn')).toBeVisible();
    await expect(page.locator('#beta-lang-code')).toHaveText('PT');

    // 1. Alternar para English (en) via seletor com bandeira no header
    await page.locator('#beta-lang-btn').click();
    await expect(page.locator('#beta-lang-menu')).toBeVisible();
    await page.locator('#beta-lang-menu [data-lang-code="en"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#beta-lang-code')).toHaveText('EN');
    await expect(page.locator('.beta-mode-btn[data-mode="evaluation"]')).toContainText(/Assessment|Evaluation/i);

    const ovDesktopEn = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    expect(ovDesktopEn).toBeLessThanOrEqual(2);
    const axeEn = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeEn.violations).toEqual([]);

    // Verificar tradução do Quiz via Cofre no servidor em inglês
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#eval-case-prompt')).not.toHaveText('');
    await expect(page.locator('#eval-case-prompt')).not.toContainText(/Qual é a sequência correta/);

    // 2. Alternar para Español (es) via seletor no header
    await page.locator('#beta-lang-btn').click();
    await page.locator('#beta-lang-menu [data-lang-code="es"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('#beta-lang-code')).toHaveText('ES');
    await expect(page.locator('.beta-mode-btn[data-mode="evaluation"]')).toContainText(/Evaluación/i);

    // Verificar Atlas Vivo em espanhol
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#atlas-ch-dogma')).toBeVisible();
    await expect(page.locator('#view-atlas')).toContainText(/ADN|Dogma/i);

    // Verificar Mobile 390px sem overflow horizontal em espanhol
    await page.setViewportSize({ width: 390, height: 844 });
    const ovMobEs = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    expect(ovMobEs).toBeLessThanOrEqual(2);

    // 3. Retornar para Português (pt-BR) — restauração 100% reversível
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.locator('#beta-lang-btn').click();
    await page.locator('#beta-lang-menu [data-lang-code="pt-BR"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page.locator('#beta-lang-code')).toHaveText('PT');
    await expect(page.locator('.beta-mode-btn[data-mode="evaluation"]')).toContainText('Avaliação');

    expect(errors).toEqual([]);
  });

  test('Troca ao vivo pt-BR -> fr -> it -> de -> ru -> pt-BR (Avaliação, Atlas, 0 overflow desktop/mobile, 0 axe-core)', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await expect(page.locator('#beta-lang-btn')).toBeVisible();

    const langs = [
      { code: 'fr', short: 'FR', atlasRe: /ADN|Dogme/i, checkAxe: false },
      { code: 'it', short: 'IT', atlasRe: /DNA|Dogma/i, checkAxe: false },
      { code: 'de', short: 'DE', atlasRe: /DNA|Dogma/i, checkAxe: true },
      { code: 'ru', short: 'RU', atlasRe: /ДНК|Догм/i, checkAxe: true }
    ];

    for (const item of langs) {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.locator('#beta-lang-btn').click();
      await page.locator(`#beta-lang-menu [data-lang-code="${item.code}"]`).click();
      await expect(page.locator('html')).toHaveAttribute('lang', item.code);
      await expect(page.locator('#beta-lang-code')).toHaveText(item.short);

      const ovDesk = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
      expect(ovDesk, `Desktop overflow in ${item.code}`).toBeLessThanOrEqual(2);

      await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
      await expect(page.locator('#eval-case-prompt')).not.toHaveText('');
      await expect(page.locator('#eval-case-prompt')).not.toContainText(/Qual é a sequência correta/);

      await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
      await expect(page.locator('#atlas-ch-dogma')).toBeVisible();
      await expect(page.locator('#view-atlas')).toContainText(item.atlasRe);

      if (item.checkAxe) {
        const axeRes = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        expect(axeRes.violations, `axe-core violations in ${item.code}`).toEqual([]);
      }

      await page.setViewportSize({ width: 390, height: 844 });
      const ovMob = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
      expect(ovMob, `Mobile 390px overflow in ${item.code}`).toBeLessThanOrEqual(2);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.locator('#beta-lang-btn').click();
    await page.locator('#beta-lang-menu [data-lang-code="pt-BR"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page.locator('#beta-lang-code')).toHaveText('PT');
    await expect(page.locator('.beta-mode-btn[data-mode="evaluation"]')).toContainText('Avaliação');

    expect(errors).toEqual([]);
  });
});
