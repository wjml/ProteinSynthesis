import { test, expect, dismissSwal } from '../helpers/setup.js';

test.describe('Simulador Molecular', () => {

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

  test('Inserir base A cria input de DNA', async ({ page }) => {
    const btnA = await page.$('.btn-base.base-A');
    expect(btnA).toBeTruthy();
    await btnA.click();
    await page.waitForTimeout(200);

    const chars = await page.$$('.sequence .sequenceChar');
    expect(chars.length).toBeGreaterThan(0);
    const val = await chars[0].inputValue();
    expect(val.toUpperCase()).toBe('A');
  });

  test('Sequência aleatória gera DNA e aminoácidos', async ({ page }) => {
    const btnRandom = await page.$('#btn-random');
    expect(btnRandom).toBeTruthy();
    await btnRandom.click();
    await page.waitForTimeout(500);

    const dnaChars = await page.$$('#main-sequence-panel .sequenceChar');
    expect(dnaChars.length).toBeGreaterThanOrEqual(12);

    const aminoacids = await page.$$('#main-sequence-panel .aminoacid');
    expect(aminoacids.length).toBeGreaterThan(0);
  });

  test('Inserir A,T,C,G sequencialmente', async ({ page }) => {
    const bases = ['A', 'T', 'C', 'G'];
    for (const base of bases) {
      const btn = await page.$(`.btn-base.base-${base}`);
      await btn.click();
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(300);

    const chars = await page.$$('#main-sequence-panel .textbox-dna .sequenceChar');
    expect(chars.length).toBe(bases.length);

    for (let i = 0; i < bases.length; i++) {
      const val = await chars[i].inputValue();
      expect(val.toUpperCase()).toBe(bases[i]);
    }
  });

  test('Limpar tudo remove sequência', async ({ page }) => {
    const btnRandom = await page.$('#btn-random');
    await btnRandom.click();
    await page.waitForTimeout(300);

    const btnClear = await page.$('#btn-clear');
    await btnClear.click();
    await page.waitForTimeout(300);

    const chars = await page.$$('#main-sequence-panel .sequenceChar');
    expect(chars.length).toBe(0);
  });

  test('Contadores atualizam após inserir sequência', async ({ page }) => {
    const btnRandom = await page.$('#btn-random');
    await btnRandom.click();
    await page.waitForTimeout(500);

    const codonCounter = await page.textContent('#codon-counter');
    const aaCounter = await page.textContent('#aminoacid-counter');

    expect(parseInt(codonCounter)).toBeGreaterThan(0);
    expect(parseInt(aaCounter)).toBeGreaterThan(0);
  });

  test('Fita complementar aparece ao toggle', async ({ page }) => {
    const btnRandom = await page.$('#btn-random');
    await btnRandom.click();
    await page.waitForTimeout(300);

    const toggleBtn = await page.$('#toggle-complementary-strand');
    await toggleBtn.click();
    await page.waitForTimeout(300);

    const complementRows = await page.$$('.complementary-strand-row:not([style*="display: none"])');
    expect(complementRows.length).toBeGreaterThan(0);
  });

  test('Dogma stepper tem 3 etapas', async ({ page }) => {
    const steps = await page.$$('.dogma-step');
    expect(steps.length).toBe(3);

    const labels = ['Replicação', 'Transcrição', 'Tradução'];
    for (let i = 0; i < steps.length; i++) {
      const label = await steps[i].$eval('.dogma-step-label', el => el.textContent);
      expect(label).toBe(labels[i]);
    }
  });

  test('Botão de mutação alterna modo', async ({ page }) => {
    const mutationBtn = await page.$('#mutation-toggle');
    expect(mutationBtn).toBeTruthy();

    await mutationBtn.click();
    await page.waitForTimeout(300);

    const isPressed = await mutationBtn.getAttribute('aria-pressed');
    expect(isPressed).toBe('true');
  });
});
