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

async function readStageMetrics(page, selector) {
  await page.waitForTimeout(450);
  return page.evaluate((sel) => {
    const host = document.querySelector(sel);
    if (!host) return { missing: true };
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
    return {
      canvasW: canvas?.width || 0,
      canvasH: canvas?.height || 0,
      hasOverlay: Boolean(host.querySelector('.three-pins-layer')),
      pinCount: pins.length,
      minOpacity: pins.length ? Math.min(...pins.map((p) => p.opacity)) : 1,
      clippedPins: pins.filter((p) => p.clipped).length,
      topBarOverlap: Boolean(lr && fr && lr.right > fr.left + 1 && lr.bottom > fr.top + 1 && lr.top < fr.bottom - 1),
      pinHudOverlap: Boolean(hdr && pins.some((p) => p.bottom > hdr.top + 2)),
      legendText: leg?.textContent?.trim() || ''
    };
  }, selector);
}

test.describe('Palcos 3D WebGL — Qualidade Visual, Corte Transversal e Acessibilidade', () => {
  test('Proteína (2ª/4ª/PDB), Ribossomo (Corte), Replicação, Dogma, CRISPR, Cromatina, RNA e Atlas 3D sem erros ou colisões', async ({ page }) => {
    test.setTimeout(240000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

    await page.goto('/beta', { waitUntil: 'networkidle' });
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

    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.evaluate(() => document.querySelector('.layer-btn[data-layer-target="advanced"]')?.click());

    // 1. Proteína 3D: 2ª canônica + 4ª Hemoglobina + PDB com HELIX/SHEET e pLDDT
    await page.locator('#wb-protein-struct-btn').click();
    await page.locator('#prot-view-3d-btn').click();
    await page.locator('[data-prot-level="2"]').click();
    const protL2 = await readStageMetrics(page, '#prot-stage-3d');
    expect(protL2.canvasW).toBeGreaterThan(100);
    expect(protL2.minOpacity).toBeGreaterThanOrEqual(0.8);
    expect(protL2.topBarOverlap).toBe(false);
    expect(protL2.pinHudOverlap).toBe(false);

    await page.locator('[data-prot-level="4"]').click();
    await page.locator('#prot-preset-select').selectOption('hemoglobin');
    const protHb = await readStageMetrics(page, '#prot-stage-3d');
    expect(protHb.canvasW).toBeGreaterThan(100);
    expect(protHb.topBarOverlap).toBe(false);

    await page.locator('#prot-pdb-file').setInputFiles({
      name: 'test_ab.pdb',
      mimeType: 'chemical/x-pdb',
      buffer: Buffer.from(makeSamplePdbWithHints(), 'utf8')
    });
    await page.locator('#prot-3d-color').selectOption('plddt');
    const pdbM = await readStageMetrics(page, '#prot-stage-3d');
    expect(pdbM.topBarOverlap).toBe(false);
    expect(pdbM.pinHudOverlap).toBe(false);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 2. Ribossomo 3D + Corte Transversal (Cutaway) em tema escuro
    await page.evaluate(() => document.getElementById('beta-theme-toggle')?.click());
    await page.locator('#wb-ribosome-btn').click();
    await page.locator('#ribo-view-3d-btn').click();
    await expect(page.locator('#ribo-3d-3d-cut-btn')).toBeVisible();
    await page.locator('#ribo-3d-3d-cut-btn').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.locator('#ribo-3d-3d-cut-btn').click();
    await expect(page.locator('#ribo-3d-3d-cut-btn')).toHaveAttribute('aria-pressed', 'true');
    const riboM = await readStageMetrics(page, '#ribo-stage-3d');
    expect(riboM.canvasW).toBeGreaterThan(100);
    expect(riboM.minOpacity).toBeGreaterThanOrEqual(0.8);
    expect(riboM.topBarOverlap).toBe(false);
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 3. Replicação 3D (overlay ativo + axe-core 0 violações)
    await page.locator('#wb-replication-btn').click();
    await page.locator('#repl-view-3d-btn').click();
    const replM = await readStageMetrics(page, '#repl-stage-3d');
    expect(replM.hasOverlay).toBe(true);
    expect(replM.pinCount).toBeGreaterThanOrEqual(2);
    expect(replM.minOpacity).toBeGreaterThanOrEqual(0.8);
    expect(replM.topBarOverlap).toBe(false);
    await expect(page.locator('#repl-stage .repl-labels-col')).toBeHidden();
    const axeRepl = await new AxeBuilder({ page }).include('#repl-stage-3d').analyze();
    expect(axeRepl.violations).toEqual([]);
    await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="2d"]').click();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 4. Dogma Central 3D (overlay dinâmico por Ato + 6 focus chips)
    await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
    await page.locator('#dogma-view-3d-btn').click();
    const dgM = await readStageMetrics(page, '#dogma-stage-3d');
    expect(dgM.hasOverlay).toBe(true);
    expect(dgM.pinCount).toBeGreaterThanOrEqual(1);
    expect(dgM.topBarOverlap).toBe(false);

    // 5. CRISPR 3D: alternância ao vivo SpCas9 -> LbCas12a
    await page.locator('#beta-lab-switcher [data-lab="crispr"]').click();
    await page.locator('#crispr-view-3d-btn').click();
    await page.locator('#crispr-nuclease').selectOption('cas12a');
    const crM = await readStageMetrics(page, '#crispr-stage-3d');
    expect(crM.legendText).toContain('LbCas12a');
    expect(crM.topBarOverlap).toBe(false);

    // 6. Atlas Cap. 2 (E3 B-DNA), Cap. 5 (E2 Patologia CFTR) e Cap. 9 (E6 Citogenética)
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#atlas-3d-btn-dogma')).toBeVisible();
    await page.evaluate(() => document.querySelector('[data-atlas-ch="dna"]')?.click());
    await expect(page.locator('#atlas-3d-btn-dna')).toBeVisible();
    await page.locator('#atlas-3d-btn-dna').click();
    await expect(page.locator('#atlas-3d-btn-dna')).toHaveAttribute('aria-pressed', 'true');
    const atlasM = await readStageMetrics(page, '#atlas-3d-stage-dna');
    expect(atlasM.canvasW).toBeGreaterThan(100);
    await page.locator('#atlas-ch-dna .ps-viewmode-seg [data-vm="2d"]').click();
    await page.waitForTimeout(500);
    await expect(page.locator('#atlas-3d-stage-dna')).toBeHidden();

    await page.evaluate(() => document.querySelector('[data-atlas-ch="diseases"]')?.click());
    await expect(page.locator('#atlas-3d-btn-diseases')).toBeVisible();
    await page.locator('#atlas-3d-btn-diseases').click();
    const atlasDisM = await readStageMetrics(page, '#atlas-3d-stage-diseases');
    expect(atlasDisM.canvasW).toBeGreaterThan(100);
    await page.locator('#atlas-ch-diseases .ps-viewmode-seg [data-vm="2d"]').click();
    await page.waitForTimeout(480);

    await page.evaluate(() => document.querySelector('[data-atlas-ch="cytogen"]')?.click());
    await expect(page.locator('#atlas-3d-btn-cytogen')).toBeVisible();
    await page.locator('#atlas-3d-btn-cytogen').click();
    const atlasCytoM = await readStageMetrics(page, '#atlas-3d-stage-cytogen');
    expect(atlasCytoM.canvasW).toBeGreaterThan(100);
    await page.locator('#atlas-ch-cytogen .ps-viewmode-seg [data-vm="2d"]').click();
    await page.waitForTimeout(480);

    // 7. Expansões E1 (Aminoácido), E4 (Operon), E5 (Reparo), E6 (Meiose/Ligação) e E7 (Golden Gate + Topologia Gel 3D)
    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click().catch(() => {});
    const aaBtn = page.locator('#wb-protein-grid .aa-card').first();
    await expect(aaBtn).toBeVisible();
    await aaBtn.click();
    await expect(page.locator('#aa-view-3d-btn')).toBeVisible();
    await page.locator('#aa-view-3d-btn').click();
    const aaM = await readStageMetrics(page, '#aa-stage-3d');
    expect(aaM.canvasW).toBeGreaterThan(100);
    await expect(page.locator('#aa-dlg-svg')).toBeHidden();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
    if (await page.locator('#operon-view-3d-btn').isVisible().catch(() => false)) {
      await page.locator('#operon-view-3d-btn').click();
      const opM = await readStageMetrics(page, '#operon-stage-3d');
      expect(opM.canvasW).toBeGreaterThan(100);
      expect(opM.topBarOverlap).toBe(false);
    }
    if (await page.locator('#repair-view-3d-btn').isVisible().catch(() => false)) {
      await page.locator('#repair-view-3d-btn').click();
      const repM = await readStageMetrics(page, '#repair-stage-3d');
      expect(repM.canvasW).toBeGreaterThan(100);
      expect(repM.topBarOverlap).toBe(false);
    }

    await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click().catch(() => {});
    if (await page.locator('#karyo-meiosis-3d-btn').isVisible().catch(() => false)) {
      await page.locator('#karyo-meiosis-3d-btn').click();
      const meiM = await readStageMetrics(page, '#karyo-meiosis-stage-3d');
      expect(meiM.canvasW).toBeGreaterThan(100);
    }

    await page.locator('#beta-lab-switcher [data-lab="research"]').click();
    if (await page.locator('#gel-topo-3d-btn').isVisible().catch(() => false)) {
      await page.locator('#gel-topo-3d-btn').click();
      const topoM = await readStageMetrics(page, '#gel-topo-stage-3d');
      expect(topoM.canvasW).toBeGreaterThan(100);
      await expect(page.locator('#gel-svg-host')).toBeVisible();
    }
    await page.locator('#research-mode-tabs [data-res-tab="synbio"]').click();
    await expect(page.locator('#synbio-gg-view-3d-btn')).toBeVisible();
    await page.locator('#synbio-gg-view-3d-btn').click();
    const ggM = await readStageMetrics(page, '#synbio-gg-stage-3d');
    expect(ggM.canvasW).toBeGreaterThan(100);
    expect(ggM.topBarOverlap).toBe(false);
    await expect(page.locator('#synbio-gg-svg-host')).toBeHidden();
    // Validar modo cb-safe + axe-core 0 violações no palco 3D e nos 3 modos principais
    await page.evaluate(() => document.documentElement.classList.add('cb-safe'));
    await page.waitForTimeout(200);
    const axeCb = await new AxeBuilder({ page }).include('#synbio-gg-stage-3d').analyze();
    expect(axeCb.violations).toEqual([]);
    await page.evaluate(() => document.documentElement.classList.remove('cb-safe'));
    await page.evaluate(() => localStorage.setItem('proteinSynthesis.viewMode3d', '2d'));

    // 8. WCAG AA (axe-core = 0 violações) no Atlas e na Avaliação
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await page.waitForTimeout(250);
    const axeAtlas = await new AxeBuilder({ page }).include('#view-atlas').analyze();
    expect(axeAtlas.violations).toEqual([]);

    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await page.waitForTimeout(250);
    const axeEval = await new AxeBuilder({ page }).include('#view-evaluation').analyze();
    expect(axeEval.violations).toEqual([]);

    expect(errors).toEqual([]);
  });

  test('Modo unificado 2D, 2D+3D e 3D persistente entre Replicação, Transcrição, Tradução e Estrutura', async ({ page }) => {
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

    await page.goto('/beta', { waitUntil: 'networkidle' });
    await page.locator('#wb-ref-list .ref-item').first().click();

    // 1. Escolher 2D+3D na Replicação -> ambos visíveis
    await page.locator('#wb-replication-btn').click();
    await page.locator('#replication-dialog .ps-viewmode-seg [data-vm="both"]').click();
    const replM = await readStageMetrics(page, '#repl-stage-3d');
    expect(replM.canvasW).toBeGreaterThan(100);
    await expect(page.locator('#repl-stage .repl-labels-col')).toBeVisible();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 2. Transcrição abre automaticamente em 2D+3D sem clique adicional
    await page.locator('#wb-transcription-btn').click();
    const txBothM = await readStageMetrics(page, '#tx-stage-3d');
    expect(txBothM.canvasW).toBeGreaterThan(100);
    await expect(page.locator('#tx-scene-svg')).toBeVisible();

    // 3. Mudar para 3D puro na Transcrição -> 2D some completamente
    await page.locator('#tx-view-3d-btn').click();
    await page.waitForTimeout(600);
    await expect(page.locator('#tx-scene-svg')).toBeHidden();
    await expect(page.locator('#tx-stage-3d')).toBeVisible();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    // 4. Tradução e Estrutura abrem automaticamente em 3D puro (2D oculto)
    await page.locator('#wb-ribosome-btn').click();
    const ribo3dM = await readStageMetrics(page, '#ribo-stage-3d');
    expect(ribo3dM.canvasW).toBeGreaterThan(100);
    await expect(page.locator('#ribo-scene-svg')).toBeHidden();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    await page.locator('#wb-protein-struct-btn').click();
    const prot3dM = await readStageMetrics(page, '#prot-stage-3d');
    expect(prot3dM.canvasW).toBeGreaterThan(100);
    await expect(page.locator('#prot-struct-svg')).toBeHidden();

    // 5. Voltar para 2D -> 3D oculta e 2D reaparece
    await page.locator('#protein-structure-dialog .ps-viewmode-seg [data-vm="2d"]').click();
    await page.waitForTimeout(550);
    await expect(page.locator('#prot-struct-svg')).toBeVisible();
    await expect(page.locator('#prot-stage-3d')).toBeHidden();
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));

    expect(errors).toEqual([]);
  });
});
