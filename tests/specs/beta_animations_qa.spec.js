import { test, expect } from '@playwright/test';

function attachGuards(page) {
  const state = { errors: [], httpErrors: [] };
  page.on('pageerror', (e) => state.errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') state.errors.push(`console: ${m.text()}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      state.httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });
  return state;
}

async function ensureWebGL(page) {
  const ok = await page.evaluate(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const has = Boolean(gl);
      gl?.getExtension?.('WEBGL_lose_context')?.loseContext?.();
      return has;
    } catch { return false; }
  });
  test.skip(!ok, 'WebGL indisponivel neste ambiente headless');
}

async function setRange(page, sel, val) {
  await page.evaluate(({ s, v }) => {
    const el = document.querySelector(s);
    if (!el) return;
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { s: sel, v: val });
  await page.waitForTimeout(140);
}

async function assertNoSvgNaN(page, scopeSel) {
  const nanCount = await page.evaluate((sel) => {
    const root = document.querySelector(sel) || document.body;
    let n = 0;
    for (const svg of root.querySelectorAll('svg')) {
      if (/\b(NaN|Infinity)\b/.test(svg.innerHTML || '')) n++;
    }
    return n;
  }, scopeSel);
  expect(nanCount).toBe(0);
}

test.describe('QA Automatizado de Animacoes 2D + 3D (Progressao Completa)', () => {
  test('studios_2d_3d_progression: Replicacao, Transcricao, Ribossomo, Proteina e Dogma progridem em 2D e 3D sem NaN', async ({ page }) => {
    test.setTimeout(120000);
    const { errors, httpErrors } = attachGuards(page);

    await page.addInitScript(() => {
      try { localStorage.setItem('proteinSynthesis.onboardSeen.v1', '1'); } catch {}
    });
    await page.goto('/beta', { waitUntil: 'networkidle' });
    await ensureWebGL(page);
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.evaluate(() => document.querySelector('.layer-btn[data-layer-target="advanced"]')?.click());

    // 1. Replicacao 2D + 3D
    await page.locator('#wb-replication-btn').click();
    await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="both"]').click();
    await expect.poll(async () => page.evaluate(() => document.querySelector('#repl-stage-3d canvas')?.width || 0), { timeout: 15000 }).toBeGreaterThan(80);
    const replHtmls = new Set();
    for (const v of [0, 8, 16, 24]) {
      await setRange(page, '#repl-scrubber', v);
      await assertNoSvgNaN(page, '#replication-dialog');
      replHtmls.add(await page.locator('#repl-stage').innerHTML());
    }
    expect(replHtmls.size).toBeGreaterThanOrEqual(3);
    await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="2d"]').click();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 2. Transcricao 2D + 3D
    await page.locator('#wb-transcription-btn').click();
    await page.locator('#transcription-dialog .ps-viewmode-seg [data-vm="both"]').click();
    await expect.poll(async () => page.evaluate(() => document.querySelector('#tx-stage-3d canvas')?.width || 0), { timeout: 15000 }).toBeGreaterThan(80);
    const txMax = await page.evaluate(() => Number(document.getElementById('tx-scrubber')?.max || 15));
    const txHtmls = new Set();
    for (const frac of [0, 0.35, 0.7, 1]) {
      await setRange(page, '#tx-scrubber', Math.round(txMax * frac));
      await assertNoSvgNaN(page, '#transcription-dialog');
      txHtmls.add(await page.locator('#tx-scene-svg').innerHTML());
    }
    expect(txHtmls.size).toBeGreaterThanOrEqual(3);
    await page.locator('#transcription-dialog .ps-viewmode-seg [data-vm="2d"]').click();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 3. Ribossomo 2D + 3D
    await page.locator('#wb-ribosome-btn').click();
    await page.locator('#ribosome-dialog .ps-viewmode-seg [data-vm="both"]').click();
    await expect.poll(async () => page.evaluate(() => document.querySelector('#ribo-stage-3d canvas')?.width || 0), { timeout: 15000 }).toBeGreaterThan(80);
    const riboMax = await page.evaluate(() => Number(document.getElementById('ribo-scrubber')?.max || 6));
    const riboHtmls = new Set();
    for (const frac of [0, 0.5, 1]) {
      await setRange(page, '#ribo-scrubber', Math.round(riboMax * frac));
      await assertNoSvgNaN(page, '#ribosome-dialog');
      riboHtmls.add(await page.locator('#ribo-scene-svg').innerHTML());
    }
    expect(riboHtmls.size).toBeGreaterThanOrEqual(2);
    await page.locator('#ribosome-dialog .ps-viewmode-seg [data-vm="2d"]').click();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 4. Dogma Central 2D + 3D
    await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
    await page.locator('#lab-panel-dogma .ps-viewmode-seg [data-vm="both"]').click();
    await expect.poll(async () => page.evaluate(() => document.querySelector('#dogma-stage-3d canvas')?.width || 0), { timeout: 15000 }).toBeGreaterThan(80);
    const dgHtmls = new Set();
    for (const p of [5, 35, 58, 75, 95]) {
      await setRange(page, '#dogma-scrubber', p);
      await assertNoSvgNaN(page, '#lab-panel-dogma');
      dgHtmls.add(await page.locator('#dogma-unified-svg').innerHTML());
    }
    expect(dgHtmls.size).toBeGreaterThanOrEqual(4);

    expect(errors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });

  test('labs_3d_live_playback: Citogenetica, Operon, Epigenetica, Reparo e CRISPR animam sem erro nem vazamento', async ({ page }) => {
    test.setTimeout(90000);
    const { errors, httpErrors } = attachGuards(page);

    await page.addInitScript(() => {
      try { localStorage.setItem('proteinSynthesis.onboardSeen.v1', '1'); } catch {}
    });
    await page.goto('/beta', { waitUntil: 'networkidle' });
    await ensureWebGL(page);
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.evaluate(() => document.querySelector('.layer-btn[data-layer-target="advanced"]')?.click());

    const checks = [
      { lab: 'karyotype', tab: null, btn: '#karyo-meiosis-3d-btn', stage: '#karyo-meiosis-stage-3d' },
      { lab: 'regulation', tab: '#reg-mode-tabs [data-reg-tab="operon"]', btn: '#operon-view-3d-btn', stage: '#operon-stage-3d' },
      { lab: 'regulation', tab: '#reg-mode-tabs [data-reg-tab="epigenetics"]', btn: '#epi-view-3d-btn', stage: '#epi-stage-3d' },
      { lab: 'regulation', tab: '#reg-mode-tabs [data-reg-tab="repair"]', btn: '#repair-view-3d-btn', stage: '#repair-stage-3d' },
      { lab: 'crispr', tab: null, btn: '#crispr-view-3d-btn', stage: '#crispr-stage-3d' }
    ];

    for (const c of checks) {
      await page.locator(`#beta-lab-switcher [data-lab="${c.lab}"]`).click();
      if (c.tab) await page.locator(c.tab).click();
      await page.locator(c.btn).click();
      await expect.poll(async () => page.evaluate((s) => document.querySelector(`${s} canvas`)?.width || 0, c.stage), { timeout: 15000 }).toBeGreaterThan(80);
      const playBtn = page.locator(`${c.stage} [id$="-anim-btn"]`);
      if (await playBtn.isVisible()) {
        await playBtn.click();
        await page.waitForTimeout(350);
      }
      const h = await page.evaluate((s) => Math.round(document.querySelector(s)?.getBoundingClientRect().height || 0), c.stage);
      expect(h).toBeGreaterThanOrEqual(200);
      expect(h).toBeLessThanOrEqual(520);
    }

    expect(errors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });
});
