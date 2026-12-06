import { test, expect, dismissSwal, navigateTo } from '../helpers/setup.js';

test.describe('Quiz', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/classic');
    await page.waitForLoadState('networkidle');
    await dismissSwal(page);
    await navigateTo(page, 'quiz');
  });

  test('Tela de setup carrega com todos os elementos', async ({ page }) => {
    await expect(page.locator('#quiz-setup')).toBeVisible();
    await expect(page.locator('#quiz-mode-chips')).toBeVisible();
    await expect(page.locator('#quiz-difficulty-chips')).toBeVisible();
    await expect(page.locator('#quiz-category-chips')).toBeVisible();
    await expect(page.locator('#quiz-start-btn')).toBeVisible();
  });

  test('Selecionar modo Prática', async ({ page }) => {
    const practiceChip = page.locator('.quiz-chip[data-mode="practice"]');
    await practiceChip.click();
    await expect(practiceChip).toHaveClass(/active/);
    const survivalChip = page.locator('.quiz-chip[data-mode="survival"]');
    await expect(survivalChip).not.toHaveClass(/active/);
  });

  test('Iniciar quiz mostra pergunta', async ({ page }) => {
    await page.locator('#quiz-start-btn').click();
    await page.waitForTimeout(500);
    await expect(page.locator('#quiz-question-area')).toBeVisible();
    await expect(page.locator('#quiz-setup')).not.toBeVisible();
    const options = page.locator('.quiz-option');
    const count = await options.count();
    expect(count).toBeGreaterThanOrEqual(2);
  });

  test('Responder pergunta mostra feedback', async ({ page }) => {
    await page.locator('#quiz-start-btn').click();
    await page.waitForTimeout(500);
    const option = page.locator('.quiz-option').first();
    await option.click();
    await page.waitForTimeout(300);
    await expect(page.locator('#quiz-feedback')).toBeVisible();
  });

  test('Placar aparece durante o jogo', async ({ page }) => {
    await page.locator('#quiz-start-btn').click();
    await page.waitForTimeout(500);
    await expect(page.locator('#quiz-score')).toBeVisible();
  });
});
