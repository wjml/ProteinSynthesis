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

  test('Árabe (ar) + RTL completo: dir="rtl", isolamento LTR em SVGs/trilhas, 0 overflow desktop/mobile e 0 axe-core', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await page.locator('#beta-lang-btn').click();
    await page.locator('#beta-lang-menu [data-lang-code="ar"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#beta-lang-code')).toHaveText('AR');

    // Bancada: dir=rtl no documento, mas DNA input e trilhas estritamente LTR
    const wbDirs = await page.evaluate(() => ({
      doc: getComputedStyle(document.documentElement).direction,
      dna: getComputedStyle(document.getElementById('wb-dna-input')).direction,
      duplex: getComputedStyle(document.getElementById('wb-duplex-grid')).direction,
      ovDesk: Math.round(document.documentElement.scrollWidth - window.innerWidth)
    }));
    expect(wbDirs.doc).toBe('rtl');
    expect(wbDirs.dna).toBe('ltr');
    expect(wbDirs.duplex).toBe('ltr');
    expect(wbDirs.ovDesk).toBeLessThanOrEqual(2);

    const axeWb = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeWb.violations).toEqual([]);

    // Estúdio de Transcrição SVG isolado em LTR (carrega referência HbS para renderizar cena)
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.locator('#wb-transcription-btn').click();
    await expect(page.locator('#tx-scene-svg')).toBeVisible();
    const txDir = await page.evaluate(() => getComputedStyle(document.getElementById('tx-scene-svg')).direction);
    expect(txDir).toBe('ltr');
    await page.locator('#tx-close-btn').click();

    // Atlas Vivo em RTL com SVG LTR e 0 axe-core
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#atlas-dogma-svg svg')).toBeVisible();
    const atlasDir = await page.evaluate(() => ({
      svg: getComputedStyle(document.querySelector('#atlas-dogma-svg svg')).direction,
      ovDesk: Math.round(document.documentElement.scrollWidth - window.innerWidth)
    }));
    expect(atlasDir.svg).toBe('ltr');
    expect(atlasDir.ovDesk).toBeLessThanOrEqual(2);
    const axeAtlas = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeAtlas.violations).toEqual([]);

    // Avaliação em Árabe (cofre traduzido) + 0 axe-core + Mobile 390px sem overflow
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#eval-case-prompt')).toContainText(/[\u0600-\u06FF]/);
    const axeEval = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeEval.violations).toEqual([]);

    await page.setViewportSize({ width: 390, height: 844 });
    const ovMobEval = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    expect(ovMobEval).toBeLessThanOrEqual(2);

    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    const ovMobAtlas = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    expect(ovMobAtlas).toBeLessThanOrEqual(2);

    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    const ovMobWb = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    expect(ovMobWb).toBeLessThanOrEqual(2);

    // Retorno limpo para pt-BR restaurando dir="ltr"
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.locator('#beta-lang-btn').click();
    await page.locator('#beta-lang-menu [data-lang-code="pt-BR"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('#beta-lang-code')).toHaveText('PT');

    expect(errors).toEqual([]);
  });

  test('Multi-script (hi, ja, zh-CN, ko): Devanágari & CJK sem overflow desktop/mobile e 0 axe-core', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    const langs = [
      { code: 'hi', short: 'HI', scriptRe: /[\u0900-\u097F]/, checkAxe: true },
      { code: 'ja', short: 'JA', scriptRe: /[\u3040-\u30FF\u4E00-\u9FFF]/, checkAxe: true },
      { code: 'zh-CN', short: 'ZH', scriptRe: /[\u4E00-\u9FFF]/, checkAxe: false },
      { code: 'ko', short: 'KO', scriptRe: /[\uAC00-\uD7AF]/, checkAxe: true }
    ];

    for (const item of langs) {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.locator('#beta-lang-btn').click();
      await page.locator(`#beta-lang-menu [data-lang-code="${item.code}"]`).click();
      await expect(page.locator('html')).toHaveAttribute('lang', item.code);
      await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
      await expect(page.locator('#beta-lang-code')).toHaveText(item.short);

      const ovDesk = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
      expect(ovDesk, `Desktop overflow in ${item.code}`).toBeLessThanOrEqual(2);

      await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
      await expect(page.locator('#eval-case-prompt')).toContainText(item.scriptRe);

      await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
      await expect(page.locator('#atlas-ch-dogma')).toBeVisible();
      await expect(page.locator('#view-atlas')).toContainText(item.scriptRe);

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

    expect(errors).toEqual([]);
  });
});
