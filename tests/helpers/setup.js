import { test as base } from '@playwright/test';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import PAGES from '../fixtures/pages.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

let serverProcess = null;

export async function startServer() {
  return new Promise((resolve, reject) => {
    serverProcess = spawn('node', ['server.js'], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const timeout = setTimeout(() => reject(new Error('Server start timeout')), 10000);
    serverProcess.stdout.on('data', (data) => {
      if (data.toString().includes('running')) {
        clearTimeout(timeout);
        resolve();
      }
    });
    serverProcess.on('error', reject);
  });
}

export async function stopServer() {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
}

export const test = base.extend({
  page: async ({ page }, use) => {
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.error(`[CONSOLE ERROR] ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => {
      console.error(`[PAGE ERROR] ${err.message}`);
    });
    await use(page);
  },
});

export async function dismissSwal(page) {
  const swal = await page.$('.swal2-container:not([hidden])');
  if (swal) {
    await page.evaluate(() => {
      const btn = document.querySelector('.swal2-confirm');
      if (btn) btn.click();
    });
    await page.waitForTimeout(300);
  }
}

export { expect } from '@playwright/test';
export { PAGES };

export async function navigateTo(page, pageId) {
  const p = PAGES.find(p => p.id === pageId);
  if (!p) throw new Error(`Page ${pageId} not found`);
  await page.evaluate((id) => {
    const btn = document.querySelector(`li#${id}`);
    if (btn) btn.click();
  }, pageId);
  await dismissSwal(page);
  await page.waitForTimeout(500);
  return p;
}

export async function takeScreenshot(testInfo, page, name) {
  await page.screenshot({
    path: testInfo.outputPath ? undefined : `tests/screenshots/${name}.png`,
    fullPage: true,
  });
}
