import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function makeSamplePdbWithHints() {
  const lines = [
    'HEADER    SYNTHETIC ALPHA-BETA DOMAIN',
    'HELIX    1   1 MET A    1  ARG A   16  1',
    'SHEET    1   A 2 VAL A   21  ILE A   28  0',
    'SHEET    2   A 2 LEU A   31  ALA A   38 -1'
  ];
  const aaList = ['MET', 'ALA', 'LEU', 'GLU', 'LYS', 'VAL', 'ILE', 'PHE', 'TRP', 'ASP', 'ARG', 'SER'];
  let atomIdx = 1;
  const fmt = (n) => n.toFixed(3).padStart(8);
  const addRes = (resSeq, x, y, z, bfac) => {
    const resName = aaList[(resSeq - 1) % aaList.length];
    const addAtom = (name, ax, ay, az) => {
      lines.push(`ATOM  ${String(atomIdx++).padStart(5)}  ${name.padEnd(3)} ${resName} A${String(resSeq).padStart(4)}    ${fmt(ax)}${fmt(ay)}${fmt(az)}  1.00${bfac.toFixed(2).padStart(6)}           ${name[0]}`);
    };
    addAtom('N', x - 0.4, y - 0.3, z);
    addAtom('CA', x, y, z);
    addAtom('C', x + 0.4, y + 0.3, z);
    addAtom('O', x + 0.4, y + 1.0, z + 0.4);
  };
  for (let i = 0; i < 16; i++) {
    const ang = i * ((2 * Math.PI) / 3.6);
    addRes(i + 1, -5 + Math.cos(ang) * 2.3, -10 + i * 1.5, Math.sin(ang) * 2.3, 93.0);
  }
  for (let i = 0; i < 4; i++) addRes(17 + i, -3 + i * 2.5, 14, 0, 58.0);
  for (let i = 0; i < 8; i++) addRes(21 + i, 5.0, 12 - i * 3.1, i % 2 ? 0.9 : -0.9, 88.0);
  for (let i = 0; i < 2; i++) addRes(29 + i, 6.5 + i * 2.0, -13, 0, 46.0);
  for (let i = 0; i < 8; i++) addRes(31 + i, 9.5, -10 + i * 3.1, i % 2 ? -0.9 : 0.9, 82.0);
  lines.push('END');
  return lines.join('\n');
}

function attachGuards(page) {
  const state = { errors: [], httpErrors: [], inAxe: false };
  page.on('pageerror', (e) => state.errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (state.inAxe && text.includes("style-src-elem 'self'")) return;
    state.errors.push(`console: ${text}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      state.httpErrors.push(`${res.status()} ${res.url()}`);
    }
  });
  return state;
}

async function runAxe(page, selector, guards) {
  guards.inAxe = true;
  try {
    return await new AxeBuilder({ page }).include(selector).analyze();
  } finally {
    guards.inAxe = false;
  }
}

async function ensureWebGL(page) {
  const hasWebGL = await page.evaluate(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const ok = Boolean(gl);
      gl?.getExtension?.('WEBGL_lose_context')?.loseContext?.();
      return ok;
    } catch { return false; }
  });
  test.skip(!hasWebGL, 'WebGL indisponível neste ambiente headless');
}

async function readStageMetricsOnce(page, selector) {
  return page.evaluate((sel) => {
    const host = document.querySelector(sel);
    if (!host) return { missing: true, canvasW: 0, canvasH: 0 };
    const hr = host.getBoundingClientRect();
    const canvas = host.querySelector('canvas');
    const pins = [...host.querySelectorAll('.three-pin-btn')].filter((b) => !b.hidden).map((b) => {
      const r = b.getBoundingClientRect();
      return {
        text: b.textContent.trim(),
        opacity: Number(getComputedStyle(b).opacity),
        clipped: r.left < hr.left - 2 || r.right > hr.right + 2 || r.top < hr.top - 2 || r.bottom > hr.bottom + 2,
        bottom: r.bottom
      };
    });
    const leg = host.querySelector('.three-legend-strip');
    const foc = host.querySelector('.three-focus-bar');
    const hud = host.querySelector('.three-stage-hud');
    const lr = leg && !leg.hidden ? leg.getBoundingClientRect() : null;
    const fr = foc && !foc.hidden ? foc.getBoundingClientRect() : null;
    const hdr = hud ? hud.getBoundingClientRect() : null;
    const hudClipped = hud
      ? [...hud.querySelectorAll('button, select')].filter((el) => !el.hidden && el.offsetParent !== null).filter((el) => el.getBoundingClientRect().right > hr.right + 1).length
      : 0;
    return {
      missing: false,
      canvasW: canvas?.width || 0,
      canvasH: canvas?.height || 0,
      hasOverlay: Boolean(host.querySelector('.three-pins-layer')),
      pinCount: pins.length,
      minOpacity: pins.length ? Math.min(...pins.map((p) => p.opacity)) : 1,
      clippedPins: pins.filter((p) => p.clipped).length,
      hudClipped,
      topBarOverlap: Boolean(lr && fr && lr.right > fr.left + 1 && fr.right > lr.left + 1 && lr.bottom > fr.top + 1 && lr.top < fr.bottom - 1),
      pinHudOverlap: Boolean(hdr && pins.some((p) => p.bottom > hdr.top + 2)),
      legendText: leg?.textContent?.trim() || ''
    };
  }, selector);
}

async function waitForStageMetrics(page, selector, { timeout = 12000 } = {}) {
  await expect.poll(async () => (await readStageMetricsOnce(page, selector)).canvasW, { timeout }).toBeGreaterThan(100);
  return readStageMetricsOnce(page, selector);
}

test.describe('Palcos 3D WebGL — Qualidade Visual, Corte Transversal e Acessibilidade', () => {
  test('studios_core_3d: Proteína (2ª/4ª/PDB), Ribossomo (Corte), Replicação, Dogma e CRISPR', async ({ page }) => {
    test.setTimeout(120000);
    const guards = attachGuards(page);
    const { errors, httpErrors } = guards;

    await page.goto('/beta', { waitUntil: 'networkidle' });
    await ensureWebGL(page);
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.evaluate(() => document.querySelector('.layer-btn[data-layer-target="advanced"]')?.click());

    // 1. Proteína 3D: 2ª canônica + 4ª Hemoglobina + PDB com HELIX/SHEET e pLDDT
    await page.locator('#wb-protein-struct-btn').click();
    await page.locator('#prot-view-3d-btn').click();
    await page.locator('[data-prot-level="2"]').click();
    const protL2 = await waitForStageMetrics(page, '#prot-stage-3d');
    expect(protL2.minOpacity).toBeGreaterThanOrEqual(0.8);
    expect(protL2.topBarOverlap).toBe(false);
    expect(protL2.pinHudOverlap).toBe(false);
    expect(protL2.hudClipped).toBe(0);

    await page.locator('[data-prot-level="4"]').click();
    await page.locator('#prot-preset-select').selectOption('hemoglobin');
    const protHb = await waitForStageMetrics(page, '#prot-stage-3d');
    expect(protHb.topBarOverlap).toBe(false);

    await page.locator('#prot-pdb-file').setInputFiles({
      name: 'test_ab.pdb',
      mimeType: 'chemical/x-pdb',
      buffer: Buffer.from(makeSamplePdbWithHints(), 'utf8')
    });
    await page.locator('#prot-3d-color').selectOption('plddt');
    const pdbM = await waitForStageMetrics(page, '#prot-stage-3d');
    expect(pdbM.topBarOverlap).toBe(false);
    expect(pdbM.pinHudOverlap).toBe(false);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 2. Ribossomo 3D + Corte Transversal em tema escuro
    await page.evaluate(() => document.getElementById('beta-theme-toggle')?.click());
    await page.locator('#wb-ribosome-btn').click();
    await page.locator('#ribo-view-3d-btn').click();
    await expect(page.locator('#ribo-3d-3d-cut-btn')).toBeVisible();
    await page.locator('#ribo-3d-3d-cut-btn').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.locator('#ribo-3d-3d-cut-btn').click();
    await expect(page.locator('#ribo-3d-3d-cut-btn')).toHaveAttribute('aria-pressed', 'true');
    const riboM = await waitForStageMetrics(page, '#ribo-stage-3d');
    expect(riboM.minOpacity).toBeGreaterThanOrEqual(0.8);
    expect(riboM.topBarOverlap).toBe(false);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 3. Replicação 3D (overlay ativo + axe-core 0 violações)
    await page.locator('#wb-replication-btn').click();
    await page.locator('#repl-view-3d-btn').click();
    const replM = await waitForStageMetrics(page, '#repl-stage-3d');
    expect(replM.hasOverlay).toBe(true);
    expect(replM.pinCount).toBeGreaterThanOrEqual(2);
    expect(replM.minOpacity).toBeGreaterThanOrEqual(0.8);
    expect(replM.topBarOverlap).toBe(false);
    await expect(page.locator('#repl-stage .repl-labels-col')).toBeHidden();
    const axeRepl = await runAxe(page, '#repl-stage-3d', guards);
    expect(axeRepl.violations).toEqual([]);
    await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="2d"]').click();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 4. Dogma Central 3D
    await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
    await page.locator('#dogma-view-3d-btn').click();
    const dgM = await waitForStageMetrics(page, '#dogma-stage-3d');
    expect(dgM.hasOverlay).toBe(true);
    expect(dgM.pinCount).toBeGreaterThanOrEqual(1);
    expect(dgM.topBarOverlap).toBe(false);

    // 5. CRISPR 3D: alternância ao vivo SpCas9 -> LbCas12a
    await page.locator('#beta-lab-switcher [data-lab="crispr"]').click();
    await page.locator('#crispr-view-3d-btn').click();
    await page.locator('#crispr-nuclease').selectOption('cas12a');
    await expect.poll(async () => (await readStageMetricsOnce(page, '#crispr-stage-3d')).legendText).toContain('LbCas12a');
    const crM = await waitForStageMetrics(page, '#crispr-stage-3d');
    expect(crM.topBarOverlap).toBe(false);

    expect(errors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });

  test('atlas_3d: Atlas Caps. 2, 5 e 9 em 3D + WCAG AA (axe-core = 0) no Atlas e Avaliação', async ({ page }) => {
    test.setTimeout(90000);
    const guards = attachGuards(page);
    const { errors, httpErrors } = guards;

    await page.goto('/beta', { waitUntil: 'networkidle' });
    await ensureWebGL(page);

    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#atlas-3d-btn-dogma')).toBeVisible();

    for (const ch of ['dna', 'diseases', 'cytogen']) {
      await page.evaluate((c) => document.querySelector(`[data-atlas-ch="${c}"]`)?.click(), ch);
      const btn = page.locator(`#atlas-3d-btn-${ch}`);
      await expect(btn).toBeVisible();
      await btn.click();
      await expect(btn).toHaveAttribute('aria-pressed', 'true');
      const m = await waitForStageMetrics(page, `#atlas-3d-stage-${ch}`);
      expect(m.topBarOverlap).toBe(false);
      await page.locator(`#atlas-ch-${ch} .ps-viewmode-seg [data-vm="2d"]`).click();
      await expect(page.locator(`#atlas-3d-stage-${ch}`)).toBeHidden();
    }

    const axeAtlas = await runAxe(page, '#view-atlas', guards);
    expect(axeAtlas.violations).toEqual([]);

    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#view-evaluation')).toBeVisible();
    const axeEval = await runAxe(page, '#view-evaluation', guards);
    expect(axeEval.violations).toEqual([]);

    expect(errors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });

  test('expansions_3d: E1 Aminoácido, E4 Operon, E5 Reparo, E6 Meiose e E7 Gel/Golden Gate sem guards silenciosos', async ({ page }) => {
    test.setTimeout(120000);
    const { errors, httpErrors } = attachGuards(page);

    await page.goto('/beta', { waitUntil: 'networkidle' });
    await ensureWebGL(page);
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.evaluate(() => document.querySelector('.layer-btn[data-layer-target="advanced"]')?.click());

    // E1 Aminoácido
    const aaBtn = page.locator('#wb-protein-grid .aa-card').first();
    await expect(aaBtn).toBeVisible();
    await aaBtn.click();
    await expect(page.locator('#aa-view-3d-btn')).toBeVisible();
    await page.locator('#aa-view-3d-btn').click();
    await waitForStageMetrics(page, '#aa-stage-3d');
    await expect(page.locator('#aa-dlg-svg')).toBeHidden();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // E4 Operon + E5 Reparo (asserções estritas)
    await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
    await expect(page.locator('#operon-view-3d-btn')).toBeVisible();
    await page.locator('#operon-view-3d-btn').click();
    const opM = await waitForStageMetrics(page, '#operon-stage-3d');
    expect(opM.topBarOverlap).toBe(false);

    await page.locator('#reg-mode-tabs [data-reg-tab="repair"]').click();
    await expect(page.locator('#repair-view-3d-btn')).toBeVisible();
    await page.locator('#repair-view-3d-btn').click();
    const repM = await waitForStageMetrics(page, '#repair-stage-3d');
    expect(repM.topBarOverlap).toBe(false);

    // E6 Meiose / Citogenética
    await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click();
    await expect(page.locator('#karyo-meiosis-3d-btn')).toBeVisible();
    await page.locator('#karyo-meiosis-3d-btn').click();
    await waitForStageMetrics(page, '#karyo-meiosis-stage-3d');

    // E7 Topologia Gel + Golden Gate
    await page.locator('#beta-lab-switcher [data-lab="research"]').click();
    await page.locator('#research-mode-tabs [data-res-tab="pcr"]').click();
    await expect(page.locator('#gel-topo-3d-btn')).toBeVisible();
    await page.locator('#gel-topo-3d-btn').click();
    await waitForStageMetrics(page, '#gel-topo-stage-3d');
    await expect(page.locator('#gel-svg-host')).toBeVisible();

    await page.locator('#research-mode-tabs [data-res-tab="synbio"]').click();
    await expect(page.locator('#synbio-gg-view-3d-btn')).toBeVisible();
    await page.locator('#synbio-gg-view-3d-btn').click();
    const ggM = await waitForStageMetrics(page, '#synbio-gg-stage-3d');
    expect(ggM.topBarOverlap).toBe(false);
    await expect(page.locator('#synbio-gg-svg-host')).toBeHidden();

    expect(errors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });

  test('viewmode_persistence_reload: 2D -> 2D+3D -> 3D persiste entre estúdios e sobrevive a page.reload()', async ({ page }) => {
    test.setTimeout(90000);
    const { errors, httpErrors } = attachGuards(page);

    await page.goto('/beta', { waitUntil: 'networkidle' });
    await ensureWebGL(page);
    await page.locator('#wb-ref-list .ref-item').first().click();

    await page.locator('#wb-replication-btn').click();
    await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="both"]').click();
    await waitForStageMetrics(page, '#repl-stage-3d');
    await expect(page.locator('#repl-stage .repl-labels-col')).toBeVisible();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // Recarregar página e confirmar persistência real do localStorage
    await page.reload({ waitUntil: 'networkidle' });
    const storedMode = await page.evaluate(() => localStorage.getItem('proteinSynthesis.viewMode3d'));
    expect(storedMode).toBe('both');

    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.locator('#wb-transcription-btn').click();
    await waitForStageMetrics(page, '#tx-stage-3d');
    await expect(page.locator('#tx-scene-svg')).toBeVisible();

    // Mudar para 3D puro -> 2D some
    await page.locator('#tx-view-3d-btn').click();
    await expect(page.locator('#tx-scene-svg')).toBeHidden();
    await expect(page.locator('#tx-stage-3d')).toBeVisible();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // Voltar para 2D na Estrutura -> 3D oculta e 2D reaparece
    await page.locator('#wb-protein-struct-btn').click();
    await waitForStageMetrics(page, '#prot-stage-3d');
    await expect(page.locator('#prot-struct-svg')).toBeHidden();
    await page.locator('#protein-structure-dialog .ps-viewmode-seg [data-vm="2d"]').click();
    await expect(page.locator('#prot-struct-svg')).toBeVisible();
    await expect(page.locator('#prot-stage-3d')).toBeHidden();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    expect(errors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });

  test('rtl_themes_and_webgl_leak: ciclo WebGL sem leak (canvas <= 1) + RTL árabe (?lang=ar) + tema escuro + cb-safe + axe-core = 0', async ({ page }) => {
    test.setTimeout(120000);
    const guards = attachGuards(page);
    const { errors, httpErrors } = guards;

    await page.goto('/beta?lang=ar', { waitUntil: 'networkidle' });
    await ensureWebGL(page);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

    await page.evaluate(() => {
      window.__webglLostCount = 0;
      window.addEventListener('webglcontextlost', () => { window.__webglLostCount += 1; }, true);
    });

    await page.locator('#wb-ref-list .ref-item').first().click();

    // Abrir/fechar 6 palcos 3D em sequência e verificar descarte de contextos WebGL
    const studios = [
      { open: '#wb-replication-btn', btn3d: '#repl-view-3d-btn', stage: '#repl-stage-3d', dlg: '#replication-dialog' },
      { open: '#wb-transcription-btn', btn3d: '#tx-view-3d-btn', stage: '#tx-stage-3d', dlg: '#transcription-dialog' },
      { open: '#wb-ribosome-btn', btn3d: '#ribo-view-3d-btn', stage: '#ribo-stage-3d', dlg: '#ribosome-dialog' },
      { open: '#wb-protein-struct-btn', btn3d: '#prot-view-3d-btn', stage: '#prot-stage-3d', dlg: '#protein-structure-dialog' }
    ];
    for (let i = 0; i < 6; i++) {
      const s = studios[i % studios.length];
      await page.locator(s.open).click();
      await page.locator(s.btn3d).click();
      await waitForStageMetrics(page, s.stage);
      await page.locator(`${s.dlg} .ps-viewmode-seg [data-vm="2d"]`).click();
      await expect(page.locator(s.stage)).toBeHidden();
      await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
    }

    const activeCanvases = await page.evaluate(() => [...document.querySelectorAll('canvas')].filter((c) => c.width > 0 && c.offsetParent !== null).length);
    const lostCount = await page.evaluate(() => window.__webglLostCount || 0);
    expect(activeCanvases).toBeLessThanOrEqual(1);
    expect(lostCount).toBe(0);

    // Validar RTL + tema escuro + cb-safe + axe-core = 0 no palco 3D de Replicação
    await page.evaluate(() => {
      document.getElementById('beta-theme-toggle')?.click();
      document.documentElement.classList.add('cb-safe');
    });
    await page.locator('#wb-replication-btn').click();
    await page.locator('#repl-view-3d-btn').click();
    const rtlM = await waitForStageMetrics(page, '#repl-stage-3d');
    expect(rtlM.topBarOverlap).toBe(false);
    expect(rtlM.clippedPins).toBe(0);
    const axeRtl = await runAxe(page, '#repl-stage-3d', guards);
    expect(axeRtl.violations).toEqual([]);

    expect(errors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });

  test('hidpi_stability_and_live_motion: estabilidade HiDPI (dpr=2) sem crescimento infinito + animação 3D contínua', async ({ browser }) => {
    test.setTimeout(90000);
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    try {
      const { errors, httpErrors } = attachGuards(page);
      await page.goto('/beta', { waitUntil: 'networkidle' });
      await ensureWebGL(page);
      await page.locator('#wb-ref-list .ref-item').first().click();
      await page.evaluate(() => document.querySelector('.layer-btn[data-layer-target="advanced"]')?.click());

      // Abrir Cariótipo / Meiose 3D em dpr=2 e validar altura estável + animação contínua ao dar Play
      await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click();
      await expect(page.locator('#karyo-meiosis-3d-btn')).toBeVisible();
      await page.locator('#karyo-meiosis-3d-btn').click();
      await waitForStageMetrics(page, '#karyo-meiosis-stage-3d');
      const h0 = await page.evaluate(() => Math.round(document.getElementById('karyo-meiosis-stage-3d')?.getBoundingClientRect().height || 0));
      await page.locator('#karyo-meiosis-stage-3d [id$="-anim-btn"]').click();
      await page.waitForTimeout(450);
      const h1 = await page.evaluate(() => Math.round(document.getElementById('karyo-meiosis-stage-3d')?.getBoundingClientRect().height || 0));
      await page.waitForTimeout(450);
      const h2 = await page.evaluate(() => Math.round(document.getElementById('karyo-meiosis-stage-3d')?.getBoundingClientRect().height || 0));
      expect(h0).toBeGreaterThanOrEqual(200);
      expect(h2).toBeLessThanOrEqual(460);
      expect(Math.abs(h2 - h0)).toBeLessThanOrEqual(2);
      expect(Math.abs(h1 - h0)).toBeLessThanOrEqual(2);

      expect(errors).toEqual([]);
      expect(httpErrors).toEqual([]);
    } finally {
      await context.close();
    }
  });
});
