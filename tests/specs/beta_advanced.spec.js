import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Rodada I — Engenharia, Performance & Fluxos Avançados', () => {
  test('Budget inicial de DOM (<1300 nós), Lazy Mounting e SVG Sprite sem i.fas residual', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await expect(page.locator('#view-workbench')).toBeVisible();

    const bootMetrics = await page.evaluate(() => ({
      domCount: document.querySelectorAll('*').length,
      lazyRemaining: document.querySelectorAll('template[data-lazy-tpl]').length,
      spriteSymbols: document.querySelectorAll('#ui-icon-sprite symbol').length,
      svgUses: document.querySelectorAll('svg.ui-ico use').length,
      unhydratedFa: document.querySelectorAll('i.fas:not(:has(svg.ui-ico)), i.far:not(:has(svg.ui-ico)), i.fab:not(:has(svg.ui-ico))').length,
      atlasSvgBefore: document.querySelectorAll('#atlas-dogma-svg svg').length,
      evalOptsBefore: document.querySelectorAll('#eval-options .eval-opt-btn').length
    }));

    expect(bootMetrics.domCount).toBeLessThan(1300);
    expect(bootMetrics.lazyRemaining).toBe(17);
    expect(bootMetrics.spriteSymbols).toBeGreaterThanOrEqual(25);
    expect(bootMetrics.svgUses).toBeGreaterThanOrEqual(10);
    expect(bootMetrics.unhydratedFa).toBe(0);
    expect(bootMetrics.atlasSvgBefore).toBe(0);
    expect(bootMetrics.evalOptsBefore).toBe(0);

    // Visitar Atlas monta #view-atlas sob demanda
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#atlas-dogma-svg svg')).toBeVisible();
    await expect(page.locator('#view-atlas template[data-lazy-tpl]')).toHaveCount(0);

    // Visitar Avaliação monta #view-evaluation sob demanda
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#eval-options .eval-opt-btn')).toHaveCount(4);
    await expect(page.locator('#view-evaluation template[data-lazy-tpl]')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('Headers HTTP: compressão br/gzip, cache longo em fontes/imagens e CSP estrita', async ({ request }) => {
    const htmlRes = await request.get('/', {
      headers: { 'Accept-Encoding': 'br, gzip' }
    });
    expect(htmlRes.ok()).toBeTruthy();
    expect(htmlRes.headers()['content-encoding']).toMatch(/^(br|gzip)$/);
    expect((htmlRes.headers()['vary'] || '').toLowerCase()).toContain('accept-encoding');
    expect(htmlRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(htmlRes.headers()['x-frame-options']).toBe('DENY');
    expect(htmlRes.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(htmlRes.headers()['content-security-policy']).toContain("object-src 'none'");

    const cssRes = await request.get('/assets/style/beta.css', {
      headers: { 'Accept-Encoding': 'br, gzip' }
    });
    expect(cssRes.ok()).toBeTruthy();
    expect(cssRes.headers()['content-encoding']).toMatch(/^(br|gzip)$/);

    const fontRes = await request.get('/assets/fonts/inter-400-latin.woff2');
    expect(fontRes.ok()).toBeTruthy();
    expect(fontRes.headers()['cache-control']).toContain('max-age=604800');

    const imgRes = await request.get('/assets/images/icon-beta.png');
    expect(imgRes.ok()).toBeTruthy();
    expect(imgRes.headers()['cache-control']).toContain('max-age=604800');
  });

  test('Web Worker para sequência longa (>2000 nt) mantém UI responsiva e sem erros', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    const longSeq = 'ATGGCTAGCTAC'.repeat(210); // 2520 nt (> 2000 nt)
    await page.locator('#wb-dna-input').fill(longSeq);
    await expect(page.locator('#wb-seq-stats')).toContainText('2520 nt', { timeout: 10000 });
    await expect(page.locator('#wb-protein-grid .aa-card').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('Docente A4 anti-XSS, debounce e QR Code com quiet zone 4', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#docente-school')).toBeHidden();
    await page.locator('#eval-hub-tabs [data-eval-tab="docente"]').click();
    await page.locator('#docente-header-details > summary').click();
    await expect(page.locator('#docente-school')).toBeVisible();

    const xssPayload = 'Escola <img src=x onerror="window.__xssFired=true">';
    await page.locator('#docente-school').fill(xssPayload);
    await page.waitForTimeout(320); // > 180 ms debounce

    const previewState = await page.evaluate(() => {
      const preview = document.getElementById('docente-preview');
      const qrSvg = preview?.querySelector('.docente-qr-box svg');
      return {
        text: preview?.textContent || '',
        injectedImgs: preview?.querySelectorAll('img').length || 0,
        xssFired: Boolean(window.__xssFired),
        qrViewBox: qrSvg?.getAttribute('viewBox') || ''
      };
    });

    expect(previewState.injectedImgs).toBe(0);
    expect(previewState.xssFired).toBe(false);
    expect(previewState.text).toContain('<img src=x');
    // Matriz QR v2+ (>=25) + 4*2 quiet zone >= 33
    const vbParts = previewState.qrViewBox.split(/\s+/).map(Number);
    expect(vbParts.length).toBe(4);
    expect(vbParts[2]).toBeGreaterThanOrEqual(33);
    expect(errors).toEqual([]);
  });

  test('Deep-links e Pesquisa & Pós (PCR, Gel RFLP HbS, qPCR, ACMG e NSGC) funcionam sem overflow', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    // Deep-link direto em Heredograma modo cego
    await page.goto('/beta?mode=workbench&lab=pedigree&blind=1');
    await expect(page.locator('#lab-panel-pedigree')).toBeVisible();
    await expect(page.locator('#pedigree-guess-box')).toBeVisible();
    await expect(page.locator('#pedigree-pattern-select')).toBeHidden();

    // Abrir Pesquisa & Pós e validar sub-módulos
    await page.locator('#beta-lab-switcher [data-lab="research"]').click();
    await expect(page.locator('#lab-panel-research')).toBeVisible();
    await page.locator('#pcr-load-hbb294-btn').click();
    await expect(page.locator('#gel-summary-out')).toContainText('HbS');

    await page.locator('#research-mode-tabs [data-res-tab="pairwise"]').click();
    await page.locator('#pw-run-btn').click();
    await expect(page.locator('#pw-stats-badge')).toContainText('Identidade');

    await page.locator('#research-mode-tabs [data-res-tab="acmg"]').click();
    await expect(page.locator('#acmg-tier-badge')).toContainText('Patogênica');

    // Deep-link em Atlas Cap. 6 CRISPR
    await page.goto('/beta?mode=atlas&ch=crispr');
    await expect(page.locator('#atlas-crispr-svg svg')).toBeVisible();

    // Verificar zero overflow horizontal no viewport atual (desktop/tablet/mobile via Playwright projects)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('Rodada J1 — Regulação/NMD/Reparo, Genômica Clínica/VCF/CPIC e Smith-Waterman BLOSUM62', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');

    // Lab Regulação, Epigenética & Reparo
    await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
    await expect(page.locator('#lab-panel-regulation')).toBeVisible();
    await expect(page.locator('#operon-svg-host svg')).toBeVisible();
    await page.locator('#lac-genotype-select').selectOption('lacIs');
    await expect(page.locator('#operon-lac-badge')).toContainText('?%');
    await page.locator('#lac-poe-card [data-lac-poe="off"]').click();
    await expect(page.locator('#operon-lac-badge')).toContainText('2%');

    await page.locator('#reg-mode-tabs [data-reg-tab="repair"]').click();
    await expect(page.locator('#sl-summary-out')).toContainText('Letalidade Sintética');

    await page.locator('#reg-mode-tabs [data-reg-tab="epigenetics"]').click();
    await page.locator('#imp-scenario-select').selectOption('pws_upd_mat');
    await expect(page.locator('#imp-detail-out')).toContainText('MS-MLPA');

    await page.locator('#reg-mode-tabs [data-reg-tab="nmd"]').click();
    await page.locator('[data-nmd-preset="365"]').click();
    await expect(page.locator('#nmd-outcome-badge')).toContainText('Escape');

    // Lab Genômica Clínica & NGS
    await page.locator('#beta-lab-switcher [data-lab="clinical"]').click();
    await expect(page.locator('#lab-panel-clinical')).toBeVisible();
    await page.locator('#pgx-gene-select').selectOption('CYP2D6');
    await page.locator('#pgx-diplotype-select').selectOption('*1/*1xN');
    await expect(page.locator('#pgx-out')).toContainText('CONTRAINDICADO');

    await page.locator('#clin-mode-tabs [data-clin-tab="ngs"]').click();
    await expect(page.locator('#vcf-table-body tr')).toHaveCount(4);
    await expect(page.locator('#vcf-pileup-svg svg')).toBeVisible();

    await page.locator('#clin-mode-tabs [data-clin-tab="repeats"]').click();
    await page.locator('#rep-locus-select').selectOption('FMR1');
    await expect(page.locator('#rep-summary-out')).toContainText('X Frágil');

    // Pesquisa & Pós: Smith-Waterman BLOSUM62
    await page.locator('#beta-lab-switcher [data-lab="research"]').click();
    await page.locator('#research-mode-tabs [data-res-tab="pairwise"]').click();
    await page.locator('[data-pw-preset="sw_motif"]').click();
    await expect(page.locator('#pw-stats-badge')).toContainText('Smith-Waterman (BLOSUM62)');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('Rodada J2 — Simulado ENEM, Casos Clínicos 3 Etapas, Roteiros BNCC, Meu Progresso, LMS e TTS', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#eval-hub-tabs')).toBeVisible();
    await expect(page.locator('#beta-quiz-tts-btn')).toBeAttached();
    await expect(page.locator('#docente-export-gift')).toBeHidden();
    await page.locator('#eval-hub-tabs [data-eval-tab="docente"]').click();
    await expect(page.locator('#docente-export-gift')).toBeVisible();
    await expect(page.locator('#docente-export-csv')).toBeVisible();

    // Simulado ENEM Cronometrado
    await page.locator('#eval-hub-tabs [data-eval-tab="enem"]').click();
    await page.locator('#enem-count-select').selectOption('5');
    await page.locator('#enem-start-btn').click();
    await expect(page.locator('#enem-stage')).toBeVisible();
    await page.locator('#enem-q-options .eval-opt-btn').first().click();
    await page.locator('#enem-finish-btn').click();
    await expect(page.locator('#enem-result-box')).toContainText('Resultado:');

    // Casos Clínicos 3 Etapas
    await page.locator('#eval-hub-tabs [data-eval-tab="cases"]').click();
    await page.locator('#case-select').selectOption('case_lynch');
    await expect(page.locator('#case-stepper-bar button')).toHaveCount(3);
    await page.locator('#case-step-options .eval-opt-btn').first().click();
    await expect(page.locator('#case-step-feedback')).toBeVisible();

    // Roteiros BNCC 50 min
    await page.locator('#eval-hub-tabs [data-eval-tab="bncc"]').click();
    await page.locator('#bncc-plan-select').selectOption('crispr_bioetica');
    await expect(page.locator('#bncc-timeline-host .bncc-step-card')).toHaveCount(4);

    // Meu Progresso
    await page.locator('#eval-hub-tabs [data-eval-tab="progress"]').click();
    await expect(page.locator('#progress-kpi-grid .metric-tile')).toHaveCount(4);
    await expect(page.locator('#progress-footer-meta')).toContainText('Simulados realizados: 1');

    // TTS buttons nos simuladores (presentes nos lazy templates dos 3 diálogos XL desde a Onda 4)
    const ttsTplCheck = await page.evaluate(() => ({
      ribo: Boolean(document.querySelector('#ribosome-dialog template[data-lazy-tpl]')?.content?.querySelector('#ribo-tts-btn') || document.querySelector('#ribo-tts-btn')),
      tx: Boolean(document.querySelector('#transcription-dialog template[data-lazy-tpl]')?.content?.querySelector('#tx-tts-btn') || document.querySelector('#tx-tts-btn')),
      repl: Boolean(document.querySelector('#replication-dialog template[data-lazy-tpl]')?.content?.querySelector('#repl-tts-btn') || document.querySelector('#repl-tts-btn'))
    }));
    expect(ttsTplCheck).toEqual({ ribo: true, tx: true, repl: true });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('Rodada K — J1 controles avançados, Atlas Caps 10–11, Lazy modals & ENEM/Casos aprimorados', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await page.locator('#wb-ref-list .ref-item').first().click();

    // Simulador de Transcrição carrega on-demand no 1º clique sem perder o clique
    await page.locator('#wb-transcription-btn').click();
    await expect(page.locator('#transcription-dialog')).toBeVisible();
    await expect(page.locator('#tx-scene-svg')).toBeVisible();
    await page.locator('#tx-close-btn').click();

    // J1: merodiploide lac, BRCA het, NMD 3'UTR e tabela VCF c/ coluna SB
    await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
    await page.locator('#lac-genotype-select').selectOption('mero_oc_cis');
    await expect(page.locator('#operon-lac-badge')).toContainText('?%');
    await page.locator('#lac-poe-card [data-lac-poe="high"]').click();
    await expect(page.locator('#operon-lac-badge')).toContainText('100%');
    await page.locator('#lac-lactose-select').selectOption('absent');
    await expect(page.locator('#operon-lac-badge')).toContainText('?%');
    await page.locator('#lac-poe-card [data-lac-poe="off"]').click();
    await expect(page.locator('#operon-lac-badge')).toContainText('2%');
    await page.locator('#reg-mode-tabs [data-reg-tab="repair"]').click();
    await page.locator('#sl-brca-zygosity').selectOption('het');
    await expect(page.locator('#sl-summary-out')).toContainText('Janela Terapêutica');
    await page.locator('#reg-mode-tabs [data-reg-tab="nmd"]').click();
    await page.locator('[data-nmd-preset="460"]').click();
    await page.locator('#nmd-3utr-intron-check').check();
    await expect(page.locator('#nmd-outcome-badge')).toContainText('NMD Ativado');

    await page.locator('#beta-lab-switcher [data-lab="clinical"]').click();
    await page.locator('#clin-mode-tabs [data-clin-tab="ngs"]').click();
    await expect(page.locator('.vcf-table thead th')).toHaveCount(8);

    // Atlas Capítulos 10 e 11
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="regulation"]').click();
    await expect(page.locator('#atlas-ch-regulation')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="clinical"]').click();
    await expect(page.locator('#atlas-ch-clinical')).toBeVisible();

    // ENEM AEE (+50%) + Revisão comentada + Casos sequenciais
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await page.locator('#eval-hub-tabs [data-eval-tab="enem"]').click();
    await page.locator('#enem-timer-mode').selectOption('aee');
    await page.locator('#enem-count-select').selectOption('5');
    await page.locator('#enem-start-btn').click();
    await expect(page.locator('#enem-timer-badge')).toContainText('22:');
    await page.locator('#enem-finish-btn').click();
    await expect(page.locator('#enem-result-box details')).toBeVisible();

    await page.locator('#eval-hub-tabs [data-eval-tab="cases"]').click();
    await expect(page.locator('#case-stepper-bar button').nth(1)).toBeDisabled();
    await page.locator('#case-step-options .eval-opt-btn').first().click();
    await expect(page.locator('#case-stepper-bar button').nth(1)).toBeEnabled();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('Rodada L4 & K2 — PCR/Gel Avançado, qPCR Melting, ACMG Bayes, NSGC em Heredogramas, Resiliência localStorage e Exportação Progresso', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    // Simula chaves de localStorage corrompidas antes de carregar o app (resiliência offline K2)
    await page.addInitScript(() => {
      try {
        localStorage.setItem('proteinSynthesis.quizMistakes', '{INVALID_JSON');
        localStorage.setItem('proteinSynthesis.atlasVisited', 'corrompido!!!');
        localStorage.setItem('proteinSynthesis.mockHistory', '{"nao": "array"}');
      } catch { /* ignore */ }
    });

    await page.goto('/beta');
    await expect(page.locator('.beta-topbar')).toBeVisible();

    // Pesquisa & Pós: PCR Parâmetros Avançados recolhíveis + digestão dupla + PAGE + qPCR Melt + ACMG Bayes
    await page.locator('#beta-lab-switcher [data-lab="research"]').click();
    await expect(page.locator('#pcr-gel-advanced-params')).toBeVisible();
    await page.locator('#pcr-gel-advanced-params summary').click();
    await expect(page.locator('#gel-matrix-select')).toBeVisible();
    await page.locator('#pcr-load-hbb294-btn').click();
    await page.locator('#gel-enzyme2-select').selectOption('HaeIII');
    await expect(page.locator('#gel-summary-out')).toContainText('DdeI (HbS RFLP) + HaeIII');
    await page.locator('#gel-matrix-select').selectOption('page');
    await expect(page.locator('#gel-summary-out')).toContainText('PAGE 10%');

    await page.locator('#research-mode-tabs [data-res-tab="sanger"]').click();
    await page.locator('#sanger-zygosity').selectOption('indel_het');
    await expect(page.locator('#sanger-svg-host svg')).toContainText('indel');
    await page.locator('#qpcr-view-tabs [data-qpcr-view="melt"]').click();
    await page.locator('#qpcr-dimer-toggle').check();
    await expect(page.locator('#qpcr-svg-host svg')).toContainText('Dímero');

    await page.locator('#research-mode-tabs [data-res-tab="acmg"]').click();
    await page.locator('#acmg-presets [data-acmg-preset="brca1"]').click();
    await expect(page.locator('#acmg-bayes-bar')).toContainText('99');

    // NSGC Construtor dedicado em Heredogramas & Bayes (L1 + K2)
    await page.locator('#beta-lab-switcher [data-lab="pedigree"]').click();
    await page.locator('#pedigree-mode-tabs [data-ped-tab="nsgc"]').click();
    await expect(page.locator('#nsgc-svg-host svg')).toBeVisible();

    // Avaliação: botão de exportar Meu Progresso (.md) e Quiz sem Gerador Docente misturado
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#eval-tab-core')).toBeVisible();
    await expect(page.locator('#eval-tab-docente')).toBeHidden();
    await page.locator('#eval-hub-tabs [data-eval-tab="progress"]').click();
    await expect(page.locator('#progress-export-md')).toBeVisible();
    await expect(page.locator('#progress-print-btn')).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('Estabilidade geométrica e Inspector lateral direito entre todos os 10 módulos da Bancada', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/beta');

    const isWideDesktop = await page.evaluate(() => window.innerWidth >= 1220);
    const isDesktop = await page.evaluate(() => window.innerWidth > 1080);
    const labs = ['molecular', 'dogma', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype', 'research', 'regulation', 'clinical'];
    const rects = [];

    for (const lab of labs) {
      await page.locator(`#beta-lab-switcher [data-lab="${lab}"]`).click();
      await expect(page.locator(`#lab-panel-${lab}`)).toBeVisible();
      const box = await page.evaluate((id) => {
        const mod = document.getElementById('wb-modules-card')?.getBoundingClientRect();
        const ctr = document.querySelector('.wb-center')?.getBoundingClientRect();
        const pnl = document.getElementById(`lab-panel-${id}`)?.getBoundingClientRect();
        const ins = document.getElementById('wb-inspector-aside')?.getBoundingClientRect();
        const collapsed = Boolean(document.querySelector('#view-workbench .workbench-grid')?.classList.contains('is-inspector-collapsed'));
        return {
          mod: mod ? { x: mod.x, y: mod.y, w: mod.width, h: mod.height } : null,
          ctr: ctr ? { x: ctr.x, y: ctr.y, w: ctr.width, right: ctr.right } : null,
          pnl: pnl ? { w: pnl.width } : null,
          ins: ins ? { x: ins.x, y: ins.y, w: ins.width } : null,
          collapsed
        };
      }, lab);
      rects.push({ lab, ...box });
    }

    const base = rects[0];
    for (const r of rects) {
      if (isDesktop) {
        expect(Math.abs(r.mod.x - base.mod.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(r.mod.y - base.mod.y)).toBeLessThanOrEqual(1);
        expect(Math.abs(r.mod.w - base.mod.w)).toBeLessThanOrEqual(1);
        expect(Math.abs(r.mod.h - base.mod.h)).toBeLessThanOrEqual(1);
        expect(Math.abs(r.ctr.y - base.ctr.y)).toBeLessThanOrEqual(1);
      }
      if (isWideDesktop) {
        expect(r.collapsed, `Inspector não deve auto-colapsar ao trocar para ${r.lab}`).toBe(false);
        expect(r.ins.x, `Inspector deve permanecer na sidebar direita em ${r.lab}`).toBeGreaterThanOrEqual(r.ctr.right - 1);
        expect(Math.abs(r.ins.y - r.ctr.y), `Inspector alinhado ao topo da bancada em ${r.lab}`).toBeLessThanOrEqual(1);
        expect(Math.abs(r.ctr.w - base.ctr.w)).toBeLessThanOrEqual(1);
      }
      expect(Math.abs(r.ctr.x - base.ctr.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(r.pnl.w - r.ctr.w)).toBeLessThanOrEqual(1);
    }

    if (isWideDesktop) {
      // No último lab ('clinical'), Inspector está aberto; recolher manualmente e expandir funcionam
      await expect(page.locator('#wb-inspector-aside')).toBeVisible();
      await page.locator('#wb-inspector-toggle').click();
      await expect(page.locator('#wb-inspector-aside')).toBeHidden();
      await expect(page.locator('#wb-inspector-expand-btn')).toBeVisible();
      await page.locator('#wb-inspector-expand-btn').click();
      await expect(page.locator('#wb-inspector-aside')).toBeVisible();
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('Sequência Aleatória variável (~20 nt), Estrutura Proteica (1ª–4ª) e Dogma Central Integrado', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/beta');

    // 1. Aleatória gera comprimentos variáveis (média ~20 nt, 15–27 nt)
    const ntLens = [];
    for (let i = 0; i < 6; i++) {
      await page.locator('#wb-random-btn').click();
      const txt = await page.locator('#wb-seq-stats').textContent();
      const m = txt?.match(/^(\d+)\s*nt\b/);
      const len = m ? Number(m[1]) : 0;
      expect(len).toBeGreaterThanOrEqual(15);
      expect(len).toBeLessThanOrEqual(27);
      ntLens.push(len);
    }
    expect(new Set(ntLens).size).toBeGreaterThanOrEqual(2);

    // 2. Estrutura das Proteínas (1ª, 2ª, 3ª, Desnaturação com 1ª intacta e 4ª HbA/HbS + Colágeno 3D)
    await page.locator('#wb-protein-struct-btn').click();
    await expect(page.locator('#protein-structure-dialog')).toBeVisible();
    await expect(page.locator('#prot-struct-svg')).toBeVisible();
    await expect(page.locator('#prot-struct-svg')).toContainText('Cα₁');
    expect(await page.locator('#prot-struct-svg').innerHTML()).toContain('ps3d-bead-');
    await page.locator('#protein-structure-dialog [data-prot-level="2"]').click();
    await expect(page.locator('#prot-status')).toContainText('2ª');
    await page.locator('#protein-structure-dialog [data-prot-level="3"]').click();
    await page.locator('#prot-urea-toggle').check();
    await expect(page.locator('#prot-status')).toContainText('INTACTA');
    await page.locator('#protein-structure-dialog [data-prot-level="4"]').click();
    await page.locator('#prot-preset-select').selectOption('collagen');
    expect(await page.locator('#prot-struct-svg line').count()).toBeGreaterThanOrEqual(180);
    await page.locator('#prot-preset-select').selectOption('hemoglobin');
    await page.locator('#prot-hbs-btn').click();
    const protSvgHtml = await page.locator('#prot-struct-svg').innerHTML();
    expect(protSvgHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    expect(protSvgHtml).toContain('β₂');
    expect(protSvgHtml).toContain('p.Glu7Val');
    expect(protSvgHtml).toContain('Hemácia em foice');
    await page.locator('#prot-close-btn').click();

    // 3. Dogma Central integrado + Câmera Virtual + Deep-link ?lab=dogma (cadeia N→C correta com N-term)
    await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
    await expect(page.locator('#dogma-unified-svg')).toBeVisible();
    await expect(page.locator('#wb-ins-dogma-wrap')).toBeVisible();
    expect(await page.locator('#dogma-unified-svg').getAttribute('viewBox')).toMatch(/^0\.0\s+0\.0\s+1040\.0\s+430\.0$/);
    await page.locator('#dogma-phase-pills [data-dogma-phase="3"]').click();
    await expect(page.locator('#dogma-unified-svg')).toContainText('N-term');
    await page.locator('#dogma-cam-toggle').click();
    await expect(page.locator('#dogma-cam-toggle')).toContainText('Foco Auto');
    await expect.poll(async () => await page.locator('#dogma-unified-svg').getAttribute('viewBox')).toMatch(/560\.0\s+232\.0$/);
    await page.locator('#dogma-cam-toggle').click();
    await expect.poll(async () => await page.locator('#dogma-unified-svg').getAttribute('viewBox')).toMatch(/1040\.0\s+430\.0$/);
    await page.locator('#dogma-org-prok').click();
    await expect(page.locator('#dogma-unified-svg')).toContainText('70S');
    await page.locator('#dogma-rt-toggle').check();
    await expect(page.locator('#dogma-unified-svg')).toContainText('Transcrição Reversa');
    const dogmaSvgHtml = await page.locator('#dogma-unified-svg').innerHTML();
    expect(dogmaSvgHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);

    // 4. Ribossomo 3D (rb3d defs + 0 NaN)
    await page.locator('#dogma-open-ribo').click();
    await expect(page.locator('#ribosome-dialog')).toBeVisible();
    const riboHtml = await page.locator('#ribo-scene-svg').innerHTML();
    expect(riboHtml).toContain('rb3d-');
    expect(riboHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    await page.locator('#ribo-close-btn').click();

    await page.goto('/beta?lab=dogma');
    await expect(page.locator('#lab-panel-dogma')).toBeVisible();
    await expect(page.locator('#dogma-unified-svg')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Sanger completo (>24 nt), faixa Phred Q20 separada, scroll/zoom & Topo Prok/Euk na Replicação', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/beta');

    // Carregar referência estendida 57 nt para validar ausência do corte em 24 nt e scroll + zoom no Sanger
    await page.locator('#wb-ref-list .ref-item', { hasText: '57 nt' }).first().click();
    await page.locator('#beta-lab-switcher [data-lab="research"]').click();
    await page.locator('#research-mode-tabs [data-res-tab="sanger"]').click();
    const sangerSvg = page.locator('#sanger-svg-host svg');
    await expect(sangerSvg).toBeVisible();
    await expect(sangerSvg).toContainText('Q20');
    await expect(sangerSvg).toContainText('Q40');
    const initialMetrics = await page.evaluate(() => {
      const host = document.getElementById('sanger-svg-host');
      const svg = host?.querySelector('svg');
      return {
        svgW: svg ? Number(svg.getAttribute('width')) : 0,
        scrollW: host?.scrollWidth || 0,
        clientW: host?.clientWidth || 0,
        readout: document.getElementById('sanger-range-readout')?.textContent || '',
        rectBehindPeaks: svg ? [...svg.querySelectorAll('rect')].filter(r => Number(r.getAttribute('y')) > 50 && Number(r.getAttribute('height')) > 30).length : -1
      };
    });
    expect(initialMetrics.readout).toContain('/ 57 pb');
    expect(initialMetrics.svgW).toBeGreaterThan(1400);
    expect(initialMetrics.scrollW).toBeGreaterThan(initialMetrics.clientW);
    expect(initialMetrics.rectBehindPeaks).toBe(0);

    // Zoom + amplia SVG, Ajustar ajusta à largura disponível
    await page.locator('#sanger-zoom-in').click();
    await expect(page.locator('#sanger-zoom-val')).toContainText('30 px/pb');
    await page.locator('#sanger-zoom-fit').click();
    const fitWidth = await page.evaluate(() => Number(document.querySelector('#sanger-svg-host svg')?.getAttribute('width') || 0));
    expect(fitWidth).toBeLessThan(initialMetrics.svgW);

    // Replicação: retornar à Síntese & ORFs e validar DNA Girase + ATP em Prok vs Topo I/II Relaxamento em Euk (0 NaN)
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#repl-scene-svg')).toBeVisible();
    await expect(page.locator('#repl-org-euk')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#repl-org-prok').click();
    await page.locator('#repl-step-btn').click();
    await page.locator('#repl-step-btn').click();
    await page.locator('#repl-step-btn').click();
    await expect(page.locator('#repl-scene-svg')).toContainText('GIR (Topo II)');
    await expect(page.locator('#repl-scene-svg')).toContainText('ATP');
    await expect(page.locator('#repl-scene-svg')).toContainText('Torção (+ΔLk)');
    // Primer RNA da fita tardia em 57 nt (molde superior 5' G -> primer deve ser rC, não rG!)
    await page.locator('#repl-scrubber').fill('5');
    await page.locator('#repl-scrubber').dispatchEvent('input');
    await expect(page.locator('#repl-status')).toContainText('Primer RNA');
    await expect(page.locator('#repl-status')).not.toContainText('(rG)');
    const prokHtml = await page.locator('#repl-scene-svg').innerHTML();
    expect(prokHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);

    await page.locator('#repl-org-euk').click();
    await page.locator('#repl-step-btn').click();
    await page.locator('#repl-step-btn').click();
    await page.locator('#repl-step-btn').click();
    await expect(page.locator('#repl-scene-svg')).toContainText('TOPO I/II');
    await expect(page.locator('#repl-scene-svg')).toContainText(/Relaxando|Destorcendo|Nick ssDNA/);
    await expect(page.locator('#repl-scene-svg')).toContainText('B-DNA relaxado');
    const eukHtml = await page.locator('#repl-scene-svg').innerHTML();
    expect(eukHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    await page.locator('#repl-close-btn').click();

    expect(errors).toEqual([]);
  });

  test('Sprint 3: scaffolding real na camada Básica, POE, Cure HbS, Jogos tRNA 2.0/Cirurgião e Glossário', async ({ page }) => {
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.goto('/beta');
    await page.locator('#wb-ref-list .ref-item').first().click();

    // 1. Camada Básica: Missões Práticas abre automático + Glossário contextual
    await page.locator('[data-layer-target="basic"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-layer', 'basic');
    const missionsOpen = await page.evaluate(() => Boolean(document.getElementById('wb-missions-card')?.open));
    expect(missionsOpen).toBe(true);

    const mrnaLabel = page.locator('[data-glossary="mrna"]');
    await mrnaLabel.click();
    await expect(page.locator('#beta-glossary-tip')).toBeVisible();
    await expect(page.locator('#beta-glossary-tip')).toContainText('RNA Mensageiro');
    await page.keyboard.press('Escape');
    await expect(page.locator('#beta-glossary-tip')).toBeHidden();

    // 2. Replicação em Básica: apenas 4 pílulas essenciais visíveis e sem jargão ΔLk
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#repl-scene-svg')).toBeVisible();
    const visibleReplPills = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#replication-dialog .repl-legend .repl-leg-pill:not(#repl-leg-mut-pill)'))
        .filter((el) => getComputedStyle(el).display !== 'none').length
    );
    expect(visibleReplPills).toBe(4);
    await page.locator('#repl-step-btn').click();
    await page.locator('#repl-step-btn').click();
    await page.locator('#repl-step-btn').click();
    const replBasicHtml = await page.locator('#repl-scene-svg').innerHTML();
    expect(replBasicHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    expect(replBasicHtml).not.toContain('ΔLk');
    await page.locator('#repl-close-btn').click();

    // 3. Estrutura Proteica em Básica: marcas cotidianas, DTT/Ureia ocultos, POE, Checkpoint e Cure HbS
    await page.locator('#wb-protein-struct-btn').click();
    await expect(page.locator('#prot-struct-svg')).toBeVisible();
    await page.locator('#prot-scrubber').fill('200');
    await page.locator('#prot-scrubber').dispatchEvent('input');
    await expect(page.locator('#prot-denat-box')).toBeVisible();
    await expect(page.locator('.prot-slider-marks')).toBeVisible();
    await expect(page.locator('#prot-dtt-toggle')).not.toBeVisible();
    await expect(page.locator('#prot-urea-toggle')).not.toBeVisible();

    await page.locator('[data-prot-poe="intact"]').click();
    await expect(page.locator('#prot-poe-fb')).toBeVisible();
    await expect(page.locator('#prot-poe-fb')).toContainText('100% intactas');
    await expect(page.locator('#prot-temp-val')).toContainText('85 °C');

    await page.locator('#prot-challenge-btn').click();
    await expect(page.locator('#prot-cp-card')).toBeVisible();
    await page.locator('#prot-cp-opts button').first().click();
    await expect(page.locator('#prot-cp-fb')).toBeVisible();

    await page.locator('#prot-scrubber').fill('300');
    await page.locator('#prot-scrubber').dispatchEvent('input');
    await expect(page.locator('#prot-hb-box')).toBeVisible();
    await page.locator('#prot-hbs-btn').click();
    await expect(page.locator('#prot-cure-hbs-btn')).toBeVisible();
    await page.locator('#prot-cure-hbs-btn').click();
    await expect(page.locator('#protein-structure-dialog')).toBeHidden();
    await expect(page.locator('#wb-duplex-grid .bp-col:nth-child(20)')).toHaveClass(/is-guided-target/);

    // 4. Dogma Central em Básica: labels simplificados + Checkpoint
    await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
    await expect(page.locator('#dogma-unified-svg')).toBeVisible();
    await expect(page.locator('#dogma-unified-svg')).toContainText(/Copiadora RNA|Ribossomo/);
    await page.locator('#dogma-challenge-btn').click();
    await expect(page.locator('#dogma-cp-card')).toBeVisible();
    await page.locator('#dogma-cp-opts button').first().click();
    await expect(page.locator('#dogma-cp-fb')).toBeVisible();

    // 5. Avaliação auto-sincronizada em Básica -> 'facil' (C3-E2-02)
    await page.locator('[data-mode="evaluation"]').click();
    await expect(page.locator('#beta-quiz-diff')).toHaveValue('facil');

    // 6. Voltar para Intermediária & Bancada: Desafio tRNA 2.0 (SVG + rebote) e Modo Cirurgião
    await page.locator('[data-layer-target="intermediate"]').click();
    await page.locator('[data-mode="workbench"]').click();
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();

    await page.locator('#wb-ribosome-btn').click();
    await expect(page.locator('#ribo-scene-svg')).toBeVisible();
    await page.locator('#ribo-game-toggle').check();
    await expect(page.locator('#ribo-game-bar')).toBeVisible();
    // Sem duplicação de botões no SVG: 3 opções apenas na barra acessível #ribo-game-opts
    await expect(page.locator('#ribo-scene-svg [data-ribo-trna-choice]')).toHaveCount(0);
    await expect(page.locator('#ribo-game-opts .ribo-game-opt')).toHaveCount(3);
    // Encontrar uma opção errada para testar rejeição estérica no SVG
    const wrongIdx = await page.evaluate(() => {
      const promptText = document.getElementById('ribo-game-prompt')?.textContent || '';
      const opts = Array.from(document.querySelectorAll('#ribo-game-opts button'));
      const m = promptText.match(/5'-([AUGC]{3})-3'/);
      const codon = m ? m[1] : '';
      const comp = { A: 'U', U: 'A', C: 'G', G: 'C' };
      const expectedAnti = codon ? codon.split('').reverse().map(b => comp[b]).join('') : '';
      return opts.findIndex(b => expectedAnti && !b.textContent.includes(expectedAnti));
    });
    const clickTargetIdx = wrongIdx >= 0 ? wrongIdx : 0;
    await page.locator('#ribo-game-opts .ribo-game-opt').nth(clickTargetIdx).click();
    await expect(page.locator('#ribo-game-fb')).toBeVisible();
    const riboHtml = await page.locator('#ribo-scene-svg').innerHTML();
    expect(riboHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    await page.locator('#ribo-close-btn').click();

    await page.locator('#wb-transcription-btn').click();
    await expect(page.locator('#tx-scene-svg')).toBeVisible();
    await page.locator('#tx-surgeon-toggle').check();
    await expect(page.locator('#tx-surgeon-bar')).toBeVisible();
    await page.locator('#tx-surgeon-bar button', { hasText: '−1 nt' }).click();
    await expect(page.locator('#tx-surgeon-bar .ribo-game-fb')).toContainText('Frameshift');
    await page.locator('#tx-surgeon-bar button', { hasText: "5'-GU" }).click();
    await expect(page.locator('#tx-surgeon-bar .ribo-game-fb')).toContainText('Lariat');
    await page.locator('#tx-close-btn').click();

    expect(errors).toEqual([]);
  });

  test('Rodada 4: Rigor Científico P1/P2 (70S/80S, Tabela Códons, CTD/EJC/Isoforma→NMD, Ctf4, Chou-Fasman/gauche/R→T e ABI)', async ({ page }) => {
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.goto('/beta');
    await page.locator('#wb-ref-list .ref-item').first().click();

    // 1. Ribossomo 80S vs 70S + Tabela de 64 Códons
    await page.locator('#wb-ribosome-btn').click();
    await expect(page.locator('#ribo-scene-svg')).toContainText('eIF4E/4A → Kozak');
    await page.locator('#ribo-org-prok').click();
    await expect(page.locator('#ribo-scene-svg')).toContainText("SD 5'-AGGAGG ↔ 16S");
    await page.locator('#ribo-codon-ref-btn').click();
    await expect(page.locator('#ribo-codon-ref-panel')).toBeVisible();
    await expect(page.locator('#ribo-codon-ref-panel .codon-cell')).toHaveCount(64);
    await expect(page.locator('#ribo-codon-ref-panel .codon-cell.is-active-codon')).toBeVisible();
    await page.locator('#ribo-close-btn').click();

    // 2. Transcrição: CTD-Ser2P, Híbrido RNA:DNA, Isoforma Alternativa + EJC −24nt + Ponte NMD
    await page.locator('#wb-transcription-btn').click();
    await page.locator('#tx-scrubber').fill('3');
    await page.locator('#tx-scrubber').dispatchEvent('input');
    await expect(page.locator('#tx-scene-svg')).toContainText('CTD-Ser2P');
    await page.locator('#tx-alt-splice-toggle').check();
    await expect(page.locator('#tx-isoform-preview')).toBeVisible();
    await expect(page.locator('#tx-isoform-preview')).toContainText('Proteína Canônica:');
    await expect(page.locator('#tx-isoform-preview')).toContainText('Sem Éxon 2:');
    const txMax = await page.locator('#tx-scrubber').getAttribute('max');
    await page.locator('#tx-scrubber').fill(String(Number(txMax || 8) - 1));
    await page.locator('#tx-scrubber').dispatchEvent('input');
    await expect(page.locator('#tx-scene-svg')).toContainText('EJC −24nt');
    const txHtml = await page.locator('#tx-scene-svg').innerHTML();
    expect(txHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    await page.locator('#tx-open-nmd-btn').click();
    await expect(page.locator('#transcription-dialog')).toBeHidden();
    await expect(page.locator('#nmd-summary-out')).toBeVisible();

    // 3. Replicação: Alça Trombone em Eucarioto exibe Ctf4 (dinâmico) sem NaN
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
    await page.locator('#wb-replication-btn').click();
    await page.locator('#repl-org-euk').click();
    await page.locator('#repl-trombone-toggle').check();
    await page.locator('#repl-scrubber').fill('11');
    await page.locator('#repl-scrubber').dispatchEvent('input');
    await expect(page.locator('#repl-scene-svg')).toContainText('Ctf4 (dinâmico)');
    const replHtml = await page.locator('#repl-scene-svg').innerHTML();
    expect(replHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    await page.locator('#repl-close-btn').click();

    // 4. Estrutura Proteica 1ª–4ª: Alerta Chou-Fasman (<15 aa), Efeito gauche (Colágeno) & Alosteria R→T HbS
    await page.locator('#wb-protein-struct-btn').click();
    await page.locator('#prot-scrubber').fill('100');
    await page.locator('#prot-scrubber').dispatchEvent('input');
    await expect(page.locator('#prot-struct-svg')).toContainText('Hélice A');

    await page.locator('#prot-preset-select').selectOption('collagen');
    await page.locator('#prot-scrubber').fill('300');
    await page.locator('#prot-scrubber').dispatchEvent('input');
    await expect(page.locator('#prot-struct-svg')).toContainText('efeito gauche');

    await page.locator('#prot-preset-select').selectOption('hemoglobin');
    await page.locator('#prot-hbs-btn').click();
    await expect(page.locator('#prot-struct-svg')).toContainText('ESTADO T (DESOXI-HbS');
    await page.locator('[data-prot-hbs-poe="rt"]').click();
    await expect(page.locator('#prot-hbs-poe-fb')).toContainText('estado T');
    await page.locator('#prot-close-btn').click();

    // 5. Sanger: nota Padrão ABI 4-cor
    await page.locator('#beta-lab-switcher [data-lab="research"]').click();
    await page.locator('#research-mode-tabs [data-res-tab="sanger"]').click();
    await expect(page.locator('.sanger-abi-note')).toContainText('Padrão ABI 4-cor');

    expect(errors).toEqual([]);
  });

  test('Rodada 5: Correções Topo/Girase, RNAm fim real, Inspector hover, Atlas 3D 4-blocos/bases RNA, Mitose 3D & trpL', async ({ page }) => {
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.goto('/beta');
    await page.locator('#wb-ref-list .ref-item').first().click();

    // 1. Inspector hover-only (#wb-layer-guide oculto por padrão e visível no hover)
    const hiddenOpacity = await page.evaluate(() => getComputedStyle(document.getElementById('wb-layer-guide')).opacity);
    expect(hiddenOpacity).toBe('0');
    await page.locator('.wb-ins-kicker-wrap').hover();
    await expect(page.locator('#wb-layer-guide')).toBeVisible();
    await page.mouse.move(10, 10);

    // 2. Replicação sem embolamento dentro da Topoisomerase/Girase (Δy suave entre vértices das fitas)
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#repl-scene-svg')).toBeVisible();
    for (const stepVal of ['6', '12']) {
      await page.locator('#repl-scrubber').fill(stepVal);
      await page.locator('#repl-scrubber').dispatchEvent('input');
      const maxJump = await page.evaluate(() => {
        const paths = Array.from(document.querySelectorAll('#repl-scene-svg path[data-focus="tpl"]'));
        let worst = 0;
        for (const p of paths) {
          const d = p.getAttribute('d') || '';
          const nums = d.replace(/[MLC]/g, ' ').trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
          for (let i = 3; i < nums.length; i += 2) {
            const dx = Math.abs(nums[i - 1] - nums[i - 3]);
            const dy = Math.abs(nums[i] - nums[i - 2]);
            if (dx > 0.5 && dx < 8) worst = Math.max(worst, dy);
          }
        }
        return worst;
      });
      expect(maxJump).toBeLessThan(26);
    }
    const replR5Html = await page.locator('#repl-scene-svg').innerHTML();
    expect(replR5Html).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    await page.locator('#repl-close-btn').click();

    // 3. Ribossomo com fim real de RNAm após término da leitura dos códons
    await page.locator('#wb-ribosome-btn').click();
    await expect(page.locator('#ribo-scene-svg [data-ribo-mrna-end]')).toBeVisible();
    await expect(page.locator('#ribo-scrubber')).not.toHaveAttribute('max', '0');
    const riboMax = await page.locator('#ribo-scrubber').getAttribute('max');
    await page.locator('#ribo-scrubber').fill(String(riboMax || 8));
    await page.locator('#ribo-scrubber').dispatchEvent('input');
    const mrnaEnd = await page.evaluate(() => Number(document.querySelector('#ribo-scene-svg [data-ribo-mrna-end]')?.getAttribute('data-ribo-mrna-end') || 0));
    expect(mrnaEnd).toBeGreaterThan(200);
    expect(mrnaEnd).toBeLessThan(700);
    await page.locator('#ribo-close-btn').click();

    // 4. Atlas Vivo Cap. 1: 4 blocos 3D + bases do RNAm apontando PARA CIMA + Visão Celular 3D
    await page.locator('[data-mode="atlas"]').click();
    await expect(page.locator('#atlas-dogma-svg svg')).toBeVisible();
    await expect(page.locator('#atlas-dogma-svg [data-dogma-stage="folding"]')).toBeVisible();
    await page.locator('#atlas-dogma-svg [data-dogma-stage="folding"]').click();
    await expect(page.locator('#atlas-dogma-detail')).toContainText('Abrir Estrutura Proteica (1ª–4ª) →');
    const mrnaBasesPointUp = await page.evaluate(() => {
      const tips = Array.from(document.querySelectorAll('#atlas-dogma-svg [data-atlas-mrna-base="1"]'));
      return tips.length >= 3 && tips.every(r => Number(r.getAttribute('y')) < 190);
    });
    expect(mrnaBasesPointUp).toBe(true);
    await page.locator('#dogma-view-cell').click();
    await expect(page.locator('#atlas-dogma-svg svg')).toContainText('NÚCLEO CELULAR');
    await expect(page.locator('#atlas-dogma-svg svg')).toContainText('DOBRAMENTO');
    const atlasDogmaHtml = await page.locator('#atlas-dogma-svg').innerHTML();
    expect(atlasDogmaHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);

    // 5. Atlas Cap. 9 (Mitose/Meiose 3D) e Operon trpL com pareamento visível
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="cytogen"]').click();
    await expect(page.locator('#atlas-cytogen-svg svg')).toBeVisible();
    const cytoHtml = await page.locator('#atlas-cytogen-svg').innerHTML();
    expect(cytoHtml).toContain('mit3d-shadow');
    expect(cytoHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);

    await page.locator('[data-mode="workbench"]').click();
    await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
    await expect(page.locator('#operon-svg-host svg')).toBeVisible();
    const trpRungs = await page.locator('#operon-svg-host svg [data-trpl-rung]').count();
    expect(trpRungs).toBeGreaterThanOrEqual(4);

    expect(errors).toEqual([]);
  });

  test('Rodada 6: Tour Básica, selos de nível, abas docentes secundárias, Missão 5, Reflexo Exo 3\'→5\' e POE Operon lac', async ({ page }) => {
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.goto('/beta');

    // 1. Selos de nível nos 10 módulos + zero "IndexedDB" nos rótulos visíveis do aluno
    const levels = await page.evaluate(() => Array.from(document.querySelectorAll('#beta-lab-switcher .ref-item')).map(el => el.dataset.labLevel));
    expect(levels.length).toBe(10);
    expect(levels.every(lv => ['Básico', 'Interm.', 'Avanç.'].includes(lv))).toBe(true);
    const indexedDbTextCount = await page.evaluate(() => {
      const a = document.getElementById('notebook-input')?.getAttribute('placeholder') || '';
      const b = document.getElementById('notebook-prompt-hint')?.textContent || '';
      const c = document.getElementById('wb-snapshot-btn')?.getAttribute('title') || '';
      return [a, b, c].filter(t => /IndexedDB/i.test(t)).length;
    });
    expect(indexedDbTextCount).toBe(0);

    // 2. Sugestão sutil de primeira visita (#ps-onboarding-hint) + ausência do cartão gigante na camada Básica
    await expect(page.locator('#wb-basic-tour-card')).toHaveCount(0);
    await expect(page.locator('#ps-onboarding-hint')).toBeVisible();
    await page.locator('.layer-btn[data-layer-target="basic"]').click();
    await expect(page.locator('#wb-basic-tour-card')).toHaveCount(0);

    // 3. Abas docentes na Avaliação continuam acessíveis e clicáveis na Básica
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    const teacherTabs = page.locator('#eval-hub-tabs .is-teacher-tab');
    await expect(teacherTabs).toHaveCount(2);
    await teacherTabs.first().click();
    await expect(page.locator('#eval-tab-bncc')).toBeVisible();
    await expect(page.locator('#eval-tab-bncc')).toContainText('Dogma Central');

    // Retorna para Bancada e dispensa a sugestão com persistência
    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await page.locator('#ps-hint-dismiss-btn').click();
    await expect(page.locator('#ps-onboarding-hint')).toBeHidden();
    await page.reload();
    await page.locator('.layer-btn[data-layer-target="basic"]').click();
    await expect(page.locator('#ps-onboarding-hint')).toBeHidden();

    // 4. Missão ("Salve a Hemácia"): curar HbS -> HbA e abrir Estrutura 4ª Ordem
    await expect(page.locator('#wb-missions-badge')).toHaveText('0 / 16');
    const sickleBtn = page.locator('#wb-ref-list .ref-item', { hasText: 'Falciforme' });
    await sickleBtn.click();
    const col20 = page.locator('#wb-duplex-grid .bp-col').nth(19);
    for (let attempt = 0; attempt < 4; attempt++) {
      const done = await page.locator('#wb-missions-list [data-mission="hbs_cure"]').evaluate(el => el.classList.contains('is-done'));
      if (done) break;
      await col20.click();
    }
    await expect(page.locator('#wb-missions-list [data-mission="hbs_cure"]')).toHaveClass(/is-done/);
    await page.locator('#wb-protein-struct-btn').click();
    await expect(page.locator('#protein-structure-dialog')).toBeVisible();
    await page.locator('#prot-level-tabs [data-prot-level="4"]').click();
    await expect(page.locator('#wb-missions-list [data-mission="hbs_rbc"]')).toHaveClass(/is-done/);
    await page.locator('#prot-close-btn').click();
    await expect(page.locator('#wb-missions-badge')).toContainText('/ 16');

    // 5. Proofreading Reflexo Interativo na Replicação + Auto-Eucarioto vindo de HBB
    await page.locator('.layer-btn[data-layer-target="intermediate"]').click();
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#repl-scene-svg')).toBeVisible();
    await expect(page.locator('#repl-org-euk')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#repl-mismatch-btn').click();
    const exoHit = page.locator('#repl-scene-svg [data-enz="exo-fix"]');
    await expect(exoHit).toBeVisible();
    await exoHit.click();
    await expect(page.locator('#repl-status')).toContainText(/Reflexo Exonucleásico|Revisão manual Exo 3'→5'/);
    await page.locator('#repl-close-btn').click();

    // 5b. Ribossomo: interpolação reversa via Passo -1 e scrubber sem NaN
    await page.locator('#wb-ribosome-btn').click();
    await expect(page.locator('#ribo-scene-svg')).toBeVisible();
    await page.locator('#ribo-step-btn').click();
    await page.locator('#ribo-step-btn').click();
    await page.locator('#ribo-back-btn').click();
    await page.locator('#ribo-scrubber').fill('0');
    await page.locator('#ribo-scrubber').dispatchEvent('input');
    const riboRevHtml = await page.locator('#ribo-scene-svg').innerHTML();
    expect(riboRevHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    await page.locator('#ribo-close-btn').click();

    // 6. Modo Predição (POE) no Operon lac
    await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
    await expect(page.locator('#lac-poe-card')).toBeVisible();
    await page.locator('#lac-poe-card [data-lac-poe="high"]').click();
    await expect(page.locator('#lac-poe-fb')).toBeVisible();
    await expect(page.locator('#lac-poe-fb')).toContainText('✓ Predição correta!');
    await page.locator('#lac-lactose-select').selectOption('absent');
    await expect(page.locator('#lac-poe-fb')).toBeHidden();
    await page.locator('#lac-poe-card [data-lac-poe="off"]').click();
    await expect(page.locator('#lac-poe-fb')).toContainText('✓ Predição correta!');

    expect(errors).toEqual([]);
  });

  test('Onda 1: Integridade científica, Modais XL sem overflow, WCAG P0, Cortina, NSD/fMet e POE Operon lac', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/beta');

    // Carregar HBB HbS na camada Intermediária
    await page.locator('.layer-btn[data-layer-target="intermediate"]').click();
    await page.locator('#wb-ref-list .ref-item').first().click();

    // 1. WCAG P0: aria-labelledby + botão ✕ em fasta-dialog, aa-dialog e search-dialog + label FASTA
    await expect(page.locator('#fasta-dialog')).toHaveAttribute('aria-labelledby', 'fasta-dialog-title');
    await expect(page.locator('#aa-dialog')).toHaveAttribute('aria-labelledby', 'aa-dlg-title');
    await expect(page.locator('#search-dialog')).toHaveAttribute('aria-labelledby', 'search-dialog-title');
    await expect(page.locator('#fasta-confirm-btn')).toHaveText('Importar e Analisar Sequência');
    await page.locator('#wb-open-fasta').click();
    await expect(page.locator('#fasta-close-btn')).toBeVisible();
    await page.locator('#fasta-close-btn').click();
    await expect(page.locator('#fasta-dialog')).toBeHidden();

    await page.locator('#wb-protein-grid .aa-card').first().click();
    await expect(page.locator('#aa-close-btn')).toBeVisible();
    await page.locator('#aa-close-btn').click();
    await expect(page.locator('#aa-dialog')).toBeHidden();

    // 2. Modais XL com dialogOverflowY === 0 + correções de Proteína, Ribossomo, Transcrição e Replicação
    const checkZeroDialogOverflow = async (dialogId) => {
      const ov = await page.evaluate((id) => {
        const d = document.getElementById(id);
        return d ? (d.scrollHeight - d.clientHeight) : -1;
      }, dialogId);
      expect(ov, `Overflow em #${dialogId}`).toBeLessThanOrEqual(1);
    };

    // Proteína: 85 °C não vaza para 4ª Ordem + Insulina tem 2 linhas S–S verticais visíveis
    await page.locator('#wb-protein-struct-btn').click();
    await expect(page.locator('#protein-structure-dialog')).toBeVisible();
    await checkZeroDialogOverflow('protein-structure-dialog');
    await page.locator('#prot-level-tabs [data-prot-level="3"]').click();
    await page.locator('#prot-temp-slider').fill('85');
    await page.locator('#prot-temp-slider').dispatchEvent('input');
    await expect(page.locator('#prot-hud-fold')).toContainText('%');
    await page.locator('#prot-level-tabs [data-prot-level="4"]').click();
    await expect(page.locator('#prot-hud-fold')).toContainText('Estado 4ª');
    await expect(page.locator('#prot-hud-fold')).not.toContainText('Enovelamento Nativo');
    await page.locator('#prot-preset-select').selectOption('insulin');
    await page.locator('#prot-level-tabs [data-prot-level="4"]').click();
    const insulinLines = await page.locator('#prot-struct-svg line[x1="286"][x2="286"][stroke="var(--supercoil)"], #prot-struct-svg line[x1="574"][x2="574"][stroke="var(--supercoil)"]').count();
    expect(insulinLines).toBe(2);
    await page.locator('#prot-close-btn').click();

    // Ribossomo: NSD sem STOP + fMet em 70S + dialogOverflowY === 0
    await page.locator('#wb-ribosome-btn').click();
    await expect(page.locator('#ribosome-dialog')).toBeVisible();
    await checkZeroDialogOverflow('ribosome-dialog');
    const maxRibo = await page.locator('#ribo-scrubber').getAttribute('max');
    await page.locator('#ribo-scrubber').fill(String(maxRibo));
    await page.locator('#ribo-scrubber').dispatchEvent('input');
    await expect(page.locator('#ribo-status')).toContainText('Non-Stop Decay');
    await expect(page.locator('#ribo-scene-svg')).toContainText('Sem STOP');
    await page.locator('#ribo-org-prok').click();
    await expect(page.locator('#ribo-chain')).toContainText('fMet');
    await page.locator('#ribo-close-btn').click();

    // Transcrição: dialogOverflowY === 0, P-TEFb em elongação e oculta NMD em Procarioto
    await page.locator('#wb-transcription-btn').click();
    await expect(page.locator('#transcription-dialog')).toBeVisible();
    await checkZeroDialogOverflow('transcription-dialog');
    await page.locator('#tx-scrubber').fill('2');
    await page.locator('#tx-scrubber').dispatchEvent('input');
    await expect(page.locator('#tx-status')).toContainText('P-TEFb');
    await page.locator('#tx-org-prok').click();
    await expect(page.locator('#tx-open-nmd-btn')).toBeHidden();
    await page.locator('#tx-close-btn').click();

    // Replicação: dialogOverflowY === 0, Telômero 7/8 + 3' Overhang, Exo sem popover na janela de reflexo
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#replication-dialog')).toBeVisible();
    await checkZeroDialogOverflow('replication-dialog');
    await page.locator('#repl-euk-telomere').click();
    const maxRepl = await page.locator('#repl-scrubber').getAttribute('max');
    await page.locator('#repl-scrubber').fill(String(maxRepl));
    await page.locator('#repl-scrubber').dispatchEvent('input');
    await expect(page.locator('#repl-hud-frag')).toContainText("7/8 maduros + 3' Overhang");
    await page.locator('#repl-mismatch-btn').click();
    await expect(page.locator('#repl-mol-popover')).toBeHidden();
    await page.locator('#repl-close-btn').click();

    // 3. Nucleossomos H2A–H4 no Lab Regulação -> Epigenética
    await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
    await page.locator('#reg-mode-tabs [data-reg-tab="epigenetics"]').click();
    await expect(page.locator('#epi-svg-host svg')).toContainText('H2A–H4');

    // 4. Atlas Cap. 5 (GUG) e Cap. 11 (VAF 99% HbSS + ACMG válido)
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="diseases"]').click();
    await expect(page.locator('#atlas-allele-mut')).toHaveText('GUG (Mutante · HbS)');
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="clinical"]').click();
    await expect(page.locator('#atlas-clin-svg')).toContainText('99% (Hom. 1/1 · HbSS)');
    await expect(page.locator('#atlas-clin-svg')).toContainText('PS3·PS4·PM1·PM3·PP3·PP4');

    // 5. Avaliação: Meu Progresso mostra /5 missões e Cortina não vaza ✓ no DOM do Quiz
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await page.locator('#eval-options .eval-opt-btn').first().click();
    const firstOptText = await page.locator('#eval-options .eval-opt-btn').first().textContent();
    expect(firstOptText).not.toMatch(/^[✓✗]/);
    await page.locator('#eval-hub-tabs [data-eval-tab="progress"]').click();
    await expect(page.locator('#progress-kpi-grid')).toContainText('/16 missões');

    expect(errors).toEqual([]);
  });

  test('Onda 2: Menu de Configurações, Okabe-Ito WCAG AA, Básica, DataViz Científico, A4 64 códons e Progresso acionável', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/beta');

    // 1. Menu de Configurações Unificado (#settings-dialog) + Okabe-Ito + Reduce Motion + POE off + Inspector always_open
    await page.locator('#beta-settings-btn').click();
    await expect(page.locator('#settings-dialog')).toBeVisible();
    await expect(page.locator('#settings-dialog')).toHaveAttribute('aria-labelledby', 'settings-dialog-title');
    await page.locator('#cfg-cb-safe').selectOption('okabe-ito');
    await expect(page.locator('body')).toHaveClass(/cb-safe/);
    await page.locator('#cfg-reduce-motion').selectOption('reduce');
    await expect(page.locator('body')).toHaveClass(/reduce-motion/);
    await page.locator('#cfg-poe-mode').selectOption('off');
    await page.locator('#cfg-inspector-mode').selectOption('always_open');
    await page.locator('#settings-done-btn').click();
    await expect(page.locator('#settings-dialog')).toBeHidden();

    // axe-core com Okabe-Ito ativo (claro e escuro)
    const axeLight = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeLight.violations).toEqual([]);
    await page.locator('#beta-theme-toggle').click();
    const axeDark = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeDark.violations).toEqual([]);
    await page.locator('#beta-theme-toggle').click();

    // 2. POE desativado revela Operon lac diretamente e Inspector fica aberto com always_open
    await page.locator('#beta-lab-switcher [data-lab="regulation"]').click();
    await expect(page.locator('#lac-poe-card')).toBeHidden();
    await expect(page.locator('#operon-lac-badge')).not.toContainText('preveja');
    await expect(page.locator('#wb-inspector-aside')).toBeVisible();

    // Restaurar preferências padrão pelo Menu de Configurações
    await page.locator('#beta-settings-btn').click();
    await page.locator('#cfg-reset-prefs-btn').click();
    await expect(page.locator('body')).not.toHaveClass(/cb-safe/);
    await expect(page.locator('body')).not.toHaveClass(/reduce-motion/);
    await page.locator('#settings-close-btn').click();

    // 3. Camada Básica: sem cartão gigante desalinhando + acordeão recolhido
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
    await page.locator('.layer-btn[data-layer-target="basic"]').click();
    await expect(page.locator('#wb-basic-tour-card')).toHaveCount(0);
    await expect(page.locator('#wb-welcome-banner')).toBeHidden();
    const moreOpenOnBasic = await page.locator('#wb-labs-more').evaluate(el => el.open);
    expect(moreOpenOnBasic).toBe(false);

    // 4. DataViz Científico (régua DNA, eixo Y Hidropatia, HW legenda, Gel PAGE auto, qPCR Log10 + KPIs, Cariótipo legenda, VCF régua)
    await page.locator('.layer-btn[data-layer-target="advanced"]').click();
    await page.locator('#wb-ref-list .ref-item').first().click();
    await expect(page.locator('#wb-duplex-grid .bp-ruler-tick').first()).toHaveText('1');
    await expect(page.locator('#wb-hydropathy-chart svg')).toContainText('+4.5');
    await expect(page.locator('#wb-hydropathy-chart svg')).toContainText('-4.5');

    await page.locator('#beta-lab-switcher [data-lab="popgen"]').click();
    await expect(page.locator('#hw-bar-chart .hw-legend')).toBeVisible();
    await expect(page.locator('#hw-bar-chart .hw-axis-x')).toBeVisible();
    await expect(page.locator('#hw-drift-chart svg')).toContainText('Frequência alélica (p)');

    await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click();
    await expect(page.locator('#lab-panel-karyotype .karyo-legend')).toBeVisible();

    await page.locator('#beta-lab-switcher [data-lab="research"]').click();
    await expect(page.locator('#gel-summary-out')).toContainText('PAGE 12%');
    await page.locator('#research-mode-tabs [data-res-tab="sanger"]').click();
    await expect(page.locator('#sanger-svg-host svg')).toContainText('Posição (pb)');
    await expect(page.locator('#qpcr-kpi-bar .qpcr-kpi-chip')).toHaveCount(4);
    await page.locator('#qpcr-scale-tabs [data-qpcr-scale="log"]').click();
    await expect(page.locator('#qpcr-svg-host svg')).toContainText('log₁₀(ΔRn)');

    await page.locator('#beta-lab-switcher [data-lab="clinical"]').click();
    await page.locator('#clin-mode-tabs [data-clin-tab="ngs"]').click();
    await expect(page.locator('#vcf-pileup-svg svg')).toContainText('0×');

    // 5. Docência A4 com tabela compacta de 64 códons + Meu Progresso acionável
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await page.locator('#eval-hub-tabs [data-eval-tab="docente"]').click();
    await page.locator('#docente-axis').selectOption('molecular');
    await expect(page.locator('#docente-preview .docente-codon-ref').first()).toBeVisible();
    await expect(page.locator('#docente-preview .docente-codon-cell')).toHaveCount(16);

    await page.locator('#eval-hub-tabs [data-eval-tab="progress"]').click();
    await expect(page.locator('#progress-action-bar')).toBeVisible();
    await page.locator('#progress-practice-srs-btn').click();
    await expect(page.locator('#view-atlas')).toBeVisible();
    await expect(page.locator('#atlas-flashcard-stage')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Onda 3: SVG 3D v2 (Atlas/Labs/Estúdios), Transporte Unificado, Cirurgião SVG, Proofreading anel, tRNA 2.0 e Casos Clínicos', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/beta');

    // 1. Lab CRISPR exibe ilustração inicial 3D mesmo antes de buscar PAMs
    await page.locator('#beta-lab-switcher [data-lab="crispr"]').click();
    await expect(page.locator('#crispr-map-svg svg')).toBeVisible();
    const crisprHtml = await page.locator('#crispr-map-svg svg').innerHTML();
    expect(crisprHtml).toContain('cr3d-rad-accent');
    expect(crisprHtml).not.toMatch(/\b(NaN|Infinity|undefined)\b/);

    // 2. Dogma Central: modo Câmera Foco Auto aplica vinheta .is-follow-cam
    await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
    await page.locator('#dogma-cam-toggle').click();
    const hasVignette = await page.locator('#dogma-unified-svg').evaluate(el => el.parentElement.classList.contains('is-follow-cam'));
    expect(hasVignette).toBe(true);

    // 3. Carregar HBB HbS e testar ponte Replicação -> Transcrição + Proofreading anel + placar 10^-7
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#replication-dialog')).toBeVisible();
    await page.locator('#repl-mismatch-btn').click();
    await expect(page.locator('#repl-scene-svg .repl-reflex-ring')).toBeVisible();
    await page.locator('#repl-scene-svg [data-enz="exo-fix"]').click();
    await expect(page.locator('#repl-status')).toContainText('10⁻⁷');
    await page.locator('#repl-open-tx-btn').click();
    await expect(page.locator('#transcription-dialog')).toBeVisible();

    // 4. Transcrição: Cirurgião de Spliceossomo com alvos clicáveis no SVG + frameshift ao vivo
    await page.locator('#tx-surgeon-toggle').check();
    await expect(page.locator('#tx-scene-svg [data-splice-cut="shift"]')).toBeVisible();
    await page.locator('#tx-scene-svg [data-splice-cut="shift"]').click();
    await expect(page.locator('#tx-mature-strip')).toContainText('FRAMESHIFT');
    await page.locator('#tx-scene-svg [data-splice-cut="exact"]').click();
    await expect(page.locator('#tx-surgeon-bar .ribo-game-fb')).toContainText('Corte cirúrgico perfeito');
    await expect(page.locator('#tx-status')).toContainText('Laços Lariat');
    await page.locator('#tx-close-btn').click();

    // 5. Ribossomo 3D + Desafio tRNA 2.0 (quase-cognatos + drag/click + recorde)
    await page.locator('#wb-ribosome-btn').click();
    await expect(page.locator('#ribosome-dialog')).toBeVisible();
    const riboHtml = await page.locator('#ribo-scene-svg').innerHTML();
    expect(riboHtml).toContain('rb3d-rad-accent');
    await page.locator('#ribo-game-toggle').check();
    await expect(page.locator('#ribo-game-opts button')).toHaveCount(3);
    await page.locator('#ribo-close-btn').click();

    // 6. Estrutura Proteica: tubo 3D + seletor #prot-speed + clique em resíduo abrindo #aa-dialog
    await page.locator('#wb-protein-struct-btn').click();
    await expect(page.locator('#protein-structure-dialog')).toBeVisible();
    await page.locator('#prot-speed').selectOption('2');
    await expect(page.locator('#prot-speed')).toHaveValue('2');
    await page.locator('#prot-struct-svg [data-prot-res-idx="0"]').click();
    await expect(page.locator('#aa-dialog')).toBeVisible();
    await page.locator('#aa-close-btn').click();
    await page.locator('#prot-close-btn').click();

    // 7. Atlas Caps. 5, 6 e 10 com SVGs 3D sem NaN
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="diseases"]').click();
    await expect(page.locator('#atlas-disease-svg svg')).toBeVisible();
    expect(await page.locator('#atlas-disease-svg svg').innerHTML()).toContain('a5d-bead-accent');
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="crispr"]').click();
    expect(await page.locator('#atlas-crispr-svg svg').innerHTML()).toContain('a6c-rad-accent');
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="regulation"]').click();
    expect(await page.locator('#atlas-reg-svg svg').innerHTML()).toContain('a10r-rad-topo');

    // 8. Casos Clínicos: Abrir no Lab exibe #wb-case-return-banner + Voltar + Refazer Caso
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await page.locator('#eval-hub-tabs [data-eval-tab="cases"]').click();
    await page.locator('#case-open-lab-btn').click();
    await expect(page.locator('#wb-case-return-banner')).toBeVisible();
    await page.locator('#wb-case-return-btn').click();
    await expect(page.locator('#eval-tab-cases')).toBeVisible();
    await page.locator('#case-reset-btn').click();
    await expect(page.locator('#case-step-title')).toContainText('Etapa 1/3');

    expect(errors).toEqual([]);
  });

  test('Onda 4: Orçamento de DOM ativo (<2500 nós após sessão longa), 16 lazy templates, svg_scene_pool e WCAG AA', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await expect(page.locator('#view-workbench')).toBeVisible();

    const checkDomAndNan = async (stageLabel) => {
      const m = await page.evaluate(() => {
        const svgs = [...document.querySelectorAll('svg')];
        let badSvg = 0;
        for (const s of svgs) {
          if (/\b(?:NaN|Infinity|undefined)\b/.test(s.innerHTML)) badSvg++;
        }
        return { domCount: document.querySelectorAll('*').length, badSvg };
      });
      expect(m.badSvg, `SVG com NaN/Infinity/undefined em ${stageLabel}`).toBe(0);
      expect(m.domCount, `DOM ativo excedeu 2500 nós em ${stageLabel}: ${m.domCount}`).toBeLessThan(2500);
      return m.domCount;
    };

    // 1. Visitar todos os 9 Labs na Bancada (testa shelveHost/unshelveHost)
    await page.locator('.layer-btn[data-layer-target="advanced"]').click();
    await page.locator('#wb-ref-list .ref-item').first().click();
    for (const lab of ['dogma', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype', 'research', 'regulation', 'clinical', 'molecular']) {
      await page.locator(`#beta-lab-switcher [data-lab="${lab}"]`).click();
      await expect(page.locator(`#lab-panel-${lab}`)).toBeVisible();
      await checkDomAndNan(`lab:${lab}`);
    }

    // 2. Abrir e fechar todos os 4 Estúdios XL (incl. os 3 novos lazy templates + térmico > 42 °C)
    await page.locator('#wb-ribosome-btn').click();
    await expect(page.locator('#ribosome-dialog')).toBeVisible();
    await checkDomAndNan('dialog:ribosome');
    await page.locator('#ribo-close-btn').click();

    await page.locator('#wb-transcription-btn').click();
    await expect(page.locator('#transcription-dialog')).toBeVisible();
    await checkDomAndNan('dialog:transcription');
    await page.locator('#tx-close-btn').click();

    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#replication-dialog')).toBeVisible();
    await checkDomAndNan('dialog:replication');
    await page.locator('#repl-close-btn').click();

    await page.locator('#wb-protein-struct-btn').click();
    await expect(page.locator('#protein-structure-dialog')).toBeVisible();
    await page.locator('#prot-level-tabs [data-prot-level="3"]').click();
    await page.locator('#prot-temp-slider').fill('75');
    await page.locator('#prot-temp-slider').dispatchEvent('input');
    await page.waitForTimeout(180);
    await checkDomAndNan('dialog:protein-thermal');
    await page.locator('#prot-close-btn').click();

    // 3. Visitar Atlas Vivo (3 capítulos) e Avaliação (Quiz + Casos + Docente) e voltar à Bancada
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#atlas-dogma-svg svg')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="diseases"]').click();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="crispr"]').click();
    await checkDomAndNan('mode:atlas');

    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#eval-options .eval-opt-btn')).toHaveCount(4);
    await page.locator('#eval-hub-tabs [data-eval-tab="cases"]').click();
    await page.locator('#eval-hub-tabs [data-eval-tab="docente"]').click();
    await checkDomAndNan('mode:evaluation');

    // Retorno pós-shelf à Bancada e reabertura de Estúdio
    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await expect(page.locator('#wb-protein-grid .aa-card').first()).toBeVisible();
    await checkDomAndNan('return:workbench');

    // 4. axe-core WCAG AA em tema Claro e Escuro após modularização do CSS
    const axeLight = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeLight.violations, `axe light: ${JSON.stringify(axeLight.violations.map(v => v.id))}`).toEqual([]);

    await page.locator('#beta-theme-toggle').click();
    await expect(page.locator('body')).toHaveClass(/dark-theme/);
    const axeDark = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeDark.violations, `axe dark: ${JSON.stringify(axeDark.violations.map(v => v.id))}`).toEqual([]);

    expect(errors).toEqual([]);
  });

  test('Rodadas 5A & 5B: Ctrl+K rodapé, barra Projetor, Atlas Caps 10-11, Casos com evidência e refs primárias nos Estúdios', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await expect(page.locator('#view-workbench')).toBeVisible();

    // 1. Ctrl+K rodapé com contador e atalhos
    await page.locator('#beta-search-btn').click();
    await expect(page.locator('#search-dialog')).toBeVisible();
    await expect(page.locator('#search-count')).toContainText(/resultado/);
    await expect(page.locator('#search-footer')).toContainText('↑↓ navegar');
    await page.locator('#search-close-btn').click();

    // 2. Modo Projetor exibe #wb-projector-nav e permite trocar de módulo
    await page.locator('#beta-projector-btn').click();
    await expect(page.locator('#wb-projector-nav')).toBeVisible();
    await page.locator('#wb-projector-lab-select').selectOption('mendel');
    await expect(page.locator('#lab-panel-mendel')).toBeVisible();
    await page.locator('#wb-projector-exit-btn').click();
    await expect(page.locator('#wb-projector-nav')).toBeHidden();

    // 3. Atlas Caps 10-11 sem rótulo "Básica:" enganoso
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#view-atlas')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="regulation"]').click();
    await expect(page.locator('#atlas-ch-regulation')).toContainText('Fundamento Molecular: Operon lac');
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="clinical"]').click();
    await expect(page.locator('#atlas-ch-clinical')).toContainText('Fundamento Clínico: Farmacogenética CPIC');

    // 4. Casos Clínicos com #case-evidence-box
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#view-evaluation')).toBeVisible();
    await page.locator('#eval-hub-tabs [data-eval-tab="cases"]').click();
    await expect(page.locator('#case-evidence-box')).toBeVisible();
    await expect(page.locator('#case-evidence-box')).toContainText('PCR-RFLP DdeI');

    // 5. Estúdio modal exibe acordeão de Referências Primárias
    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.locator('#wb-protein-struct-btn').click();
    await expect(page.locator('#protein-structure-dialog .studio-refs-box')).toBeVisible();
    await page.locator('#prot-close-btn').click();

    const domCount = await page.evaluate(() => document.querySelectorAll('*').length);
    expect(domCount).toBeLessThan(2500);
    expect(errors).toEqual([]);
  });

  test('Frente 1 v3: DataViz HW/Cariótipo, #prot-level-tabs fixo, switches Configurações, Quiz A–D e Atlas sidebar', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await expect(page.locator('#view-workbench')).toBeVisible();

    // 1. HW swatch = barra Esperado (mesma cor computada)
    await page.locator('.layer-btn[data-layer-target="advanced"]').click();
    await page.locator('#beta-lab-switcher [data-lab="popgen"]').click();
    await expect(page.locator('#hw-bar-chart .hw-bar-exp').first()).toBeVisible();
    const hwColors = await page.evaluate(() => ({
      swatch: getComputedStyle(document.querySelector('#hw-bar-chart .hw-swatch.is-exp')).backgroundColor,
      bar: getComputedStyle(document.querySelector('#hw-bar-chart .hw-bar-exp')).backgroundColor
    }));
    expect(hwColors.swatch).toBe(hwColors.bar);

    // 2. Cariótipo: 4 swatches com cor visível (não transparent)
    await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click();
    const karyoSwatches = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.karyo-legend .karyo-swatch')).map(el => getComputedStyle(el).backgroundColor)
    );
    expect(karyoSwatches.length).toBe(4);
    expect(karyoSwatches.every(c => c && c !== 'rgba(0, 0, 0, 0)')).toBe(true);

    // 3. #prot-level-tabs fora de .dlg-body (fixo sob cabeçalho)
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.locator('#wb-protein-struct-btn').click();
    await expect(page.locator('#prot-level-tabs')).toBeVisible();
    const tabsOutsideBody = await page.evaluate(() => !document.querySelector('#protein-structure-dialog .dlg-body #prot-level-tabs'));
    expect(tabsOutsideBody).toBe(true);
    await page.locator('#prot-close-btn').click();

    // 4. Atlas sidebar com Progresso e rótulo curto Cap. 11
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#view-atlas')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="clinical"]').click();
    await expect(page.locator('#notebook-ch-tag')).toHaveText('Cap. 11');
    await expect(page.locator('#atlas-side-progress')).toContainText('/ 11 caps');

    // 5. Quiz com badges A/B/C/D e atalho de teclado
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#view-evaluation')).toBeVisible();
    const keys = await page.locator('#eval-options .eval-opt-key').allTextContents();
    expect(keys.slice(0, 4)).toEqual(['A', 'B', 'C', 'D']);

    expect(errors).toEqual([]);
  });

  test('Frente 2 v3: 0 colisões SVG (Roda/Dogma/Proofreading), AA vetorial zwitteriônico, mini-SVG Casos e Cap. 9 fusos', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await page.locator('#wb-ref-list .ref-item', { hasText: 'Falciforme' }).click();

    // 1. Modal 2D Aminoácido com SVG vetorial zwitteriônico pH 7.4
    await page.locator('#wb-protein-grid .aa-card').nth(6).click();
    await expect(page.locator('#aa-dlg-svg svg.aa-vec-svg')).toBeVisible();
    await expect(page.locator('#aa-dlg-svg')).toContainText('COO⁻');
    await page.locator('#aa-dialog button[type="submit"]').click();

    // Helper de colisão geométrica de textos SVG
    const countSvgCollisions = (selector) => page.evaluate((sel) => {
      const s = document.querySelector(sel);
      if (!s) return -1;
      const texts = Array.from(s.querySelectorAll('text')).map(el => {
        const st = getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return null;
        const r = el.getBoundingClientRect();
        return r.width > 2 && r.height > 2 ? r : null;
      }).filter(Boolean);
      let hits = 0;
      for (let i = 0; i < texts.length; i++) {
        for (let j = i + 1; j < texts.length; j++) {
          const a = texts[i];
          const b = texts[j];
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox > 3 && oy > 3 && ox * oy > 16) hits++;
        }
      }
      return hits;
    }, selector);

    // 2. Dogma Central NPC: 0 colisões de texto
    await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
    await expect(page.locator('#dogma-unified-svg')).toBeVisible();
    await page.locator('#dogma-scrubber').fill('54');
    await page.locator('#dogma-scrubber').dispatchEvent('input');
    expect(await countSvgCollisions('#dogma-unified-svg')).toBe(0);

    // 3. Atlas Roda de Códons (arcos fundidos): 0 colisões + SVG vetorial no painel
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#view-atlas')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="codons"]').click();
    await expect(page.locator('#atlas-codon-wheel-svg svg')).toBeVisible();
    expect(await countSvgCollisions('#atlas-codon-wheel-svg svg')).toBe(0);
    await expect(page.locator('#atlas-codon-detail svg.aa-vec-svg')).toBeVisible();

    // 4. Casos Clínicos com mini-SVG de evidência
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#view-evaluation')).toBeVisible();
    await page.locator('#eval-hub-tabs [data-eval-tab="cases"]').click();
    await expect(page.locator('#case-evidence-box svg.case-ev-svg')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Frente 3 v3: alvos >=40px mobile/tablet, empty state A=T/C≡G, Dashboard Progresso SVG, Cirurgião auto-step e tRNA [1][2][3]', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await expect(page.locator('#view-workbench')).toBeVisible();

    // 1. Alvos de toque >= 40px em Tablet/Mobile
    const vw = await page.evaluate(() => window.innerWidth);
    if (vw <= 900) {
      const modeBtnH = await page.locator('.beta-mode-btn').first().evaluate(el => Math.round(el.getBoundingClientRect().height));
      expect(modeBtnH).toBeGreaterThanOrEqual(40);
    }

    // 2. Empty state ilustrado A=T / C≡G visível com 0 nt e oculto após carregar HbS
    await expect(page.locator('#wb-ins-empty-guide svg')).toBeVisible();
    await page.locator('#wb-ref-list .ref-item', { hasText: 'Falciforme' }).click();
    await expect(page.locator('#wb-ins-empty-guide')).toBeHidden();
    await expect(page.locator('#wb-mission-prog-fill')).toBeAttached();

    // 3. Desafio tRNA 2.0 com badges [1][2][3]
    await page.locator('#wb-ribosome-btn').click();
    await page.locator('#ribo-scrubber').fill('2');
    await page.locator('#ribo-scrubber').dispatchEvent('input');
    await page.locator('#ribo-game-toggle').check();
    const trnaKeys = await page.locator('#ribo-game-opts .eval-opt-key').allTextContents();
    expect(trnaKeys).toEqual(['1', '2', '3']);
    await page.locator('#ribo-game-toggle').uncheck();
    await page.locator('#ribo-close-btn').click();

    // 4. Modo Cirurgião auto-reposiciona scrubber mesmo a partir do último passo
    await page.locator('#wb-transcription-btn').click();
    const txMax = await page.locator('#tx-scrubber').getAttribute('max');
    await page.locator('#tx-scrubber').fill(String(txMax || 15));
    await page.locator('#tx-scrubber').dispatchEvent('input');
    await page.locator('#tx-surgeon-toggle').check();
    await expect(page.locator('#tx-surgeon-bar')).toBeVisible();
    await page.locator('#tx-surgeon-toggle').uncheck();
    await page.locator('#tx-close-btn').click();

    // 5. Meu Progresso com Anel SVG, 16 medalhas e barras por eixo
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#view-evaluation')).toBeVisible();
    await page.locator('#eval-hub-tabs [data-eval-tab="progress"]').click();
    await expect(page.locator('#progress-ring-svg')).toBeVisible();
    await expect(page.locator('#progress-mission-badges .prog-mission-chip')).toHaveCount(16);
    await expect(page.locator('#progress-axis-bars .hw-bar-row')).toHaveCount(8);

    expect(errors).toEqual([]);
  });

  test('Frente 4 v3: matriz Dogma Central no Inspector, ε280 explicativo, badges VCF e destinos BNCC', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await page.locator('.layer-btn[data-layer-target="advanced"]').click();
    await page.locator('#wb-ref-list .ref-item', { hasText: 'Falciforme' }).click();

    // 1. ε280 explicativo para sequência sem W/Y/C
    await expect(page.locator('#ins-eps280')).toContainText('0 (sem W/Y/C)');

    // 2. Matriz viva DNA/RNAm/Proteína no Inspector do Dogma Central
    await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
    await expect(page.locator('#wb-ins-dogma-body .dogma-matrix-row')).toHaveCount(5);

    // 3. Badges semânticos na tabela VCF
    await page.locator('#beta-lab-switcher [data-lab="clinical"]').click();
    await page.locator('#clin-mode-tabs [data-clin-tab="ngs"]').click();
    await expect(page.locator('#vcf-table-body .vcf-class-badge.is-germ').first()).toBeVisible();
    await expect(page.locator('#vcf-table-body .vcf-class-badge.is-som').first()).toBeVisible();
    await expect(page.locator('#vcf-table-body .vcf-class-badge.is-art').first()).toBeVisible();

    // 4. Botões BNCC com destino explícito
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#view-evaluation')).toBeVisible();
    await page.locator('#eval-hub-tabs [data-eval-tab="bncc"]').click();
    await expect(page.locator('#bncc-timeline-host')).toContainText('Abrir no Atlas →');
    await expect(page.locator('#bncc-timeline-host')).toContainText('Abrir Estrutura 1ª–4ª →');

    // 5. Beta 3.5 Guards (D4): switch QR Code íntegro (>=28px), ícones Daltonismo≠Cortina no Projetor e ovX<=2 no Mobile 390px
    await page.locator('#eval-hub-tabs [data-eval-tab="docente"]').click();
    const qrW = await page.evaluate(() => document.getElementById('docente-qr-toggle')?.getBoundingClientRect().width || 0);
    expect(qrW).toBeGreaterThanOrEqual(28);

    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
    await page.locator('#beta-projector-btn').click();
    const iconsDistinct = await page.evaluate(() => {
      const cbGone = !document.getElementById('beta-cb-toggle');
      const headerCurtainGone = !document.getElementById('beta-curtain-btn');
      const projIco = document.querySelector('#beta-projector-btn i')?.getAttribute('data-svg-icon') || '';
      const remoteCurtain = document.getElementById('projector-remote-curtain');
      return Boolean(cbGone && headerCurtainGone && projIco && remoteCurtain);
    });
    expect(iconsDistinct).toBe(true);
    await page.locator('#wb-projector-exit-btn').click();

    await page.setViewportSize({ width: 390, height: 844 });
    const mobOvX = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
    expect(mobOvX).toBeLessThanOrEqual(2);

    expect(errors).toEqual([]);
  });

  test('Pares de Temas (Alucard/Dracula e Nordic Polar/Aurora): troca ao vivo, persistência, Okabe-Ito e WCAG AA (axe-core)', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await page.locator('#wb-load-hbs-btn').click();
    await expect(page.locator('#wb-duplex-grid .bp-col').first()).toBeVisible();

    // 1. Selecionar Alucard / Dracula pelo card em Configurações 2.0
    await page.locator('#beta-settings-btn').click();
    await expect(page.locator('#settings-dialog')).toBeVisible();
    await page.locator('[data-theme-family-pick="dracula"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-theme-family', 'dracula');
    await expect(page.locator('#cfg-theme-family')).toHaveValue('dracula');
    await expect(page.locator('#cfg-theme option[value="light"]')).toContainText('Claro (Alucard)');
    await expect(page.locator('#cfg-theme option[value="dark"]')).toContainText('Dracula');
    await page.locator('#settings-close-btn').click();

    // Verificar CSS var Alucard Claro + axe-core WCAG AA
    const alucardAccent = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--accent').trim().toLowerCase());
    expect(alucardAccent).toBe('#6d28d9');
    const axeAlucard = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeAlucard.violations).toEqual([]);

    // Alternar para Dracula Escuro via botão da topbar + axe-core WCAG AA
    await page.locator('#beta-theme-toggle').click();
    await expect(page.locator('body')).toHaveClass(/dark-theme/);
    const draculaBg = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--surface').trim().toLowerCase());
    expect(draculaBg).toBe('#282a36');
    const axeDracula = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeDracula.violations).toEqual([]);

    // Verificar precedência Okabe-Ito sobre Dracula Escuro via Configurações (botão removido do header em v140)
    await page.locator('#beta-settings-btn').click();
    await page.locator('#cfg-cb-safe').selectOption('okabe-ito');
    const okabeBaseA = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--base-a').trim().toLowerCase());
    expect(okabeBaseA).toBe('#56b4e9');
    await page.locator('#cfg-cb-safe').selectOption('default');
    await page.locator('#settings-close-btn').click();

    // Persistência após reload
    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-theme-family', 'dracula');
    await expect(page.locator('body')).toHaveClass(/dark-theme/);

    // 2. Selecionar Nordic Lab (Nordic Aurora Escuro + Nordic Polar Claro) + axe-core WCAG AA
    await page.locator('#wb-load-hbs-btn').click();
    await page.locator('#beta-settings-btn').click();
    await page.locator('[data-theme-family-pick="nordic"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-theme-family', 'nordic');
    await expect(page.locator('#cfg-theme option[value="light"]')).toContainText('Claro (Polar)');
    await expect(page.locator('#cfg-theme option[value="dark"]')).toContainText('Escuro (Aurora)');
    await page.locator('#settings-close-btn').click();

    const auroraBg = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--surface').trim().toLowerCase());
    expect(auroraBg).toBe('#262e3d');
    const axeAurora = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axeAurora.violations).toEqual([]);

    await page.locator('#beta-theme-toggle').click();
    await expect(page.locator('body')).not.toHaveClass(/dark-theme/);
    const polarAccent = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--accent').trim().toLowerCase());
    expect(polarAccent).toBe('#2b5b84');
    const axePolar = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axePolar.violations).toEqual([]);

    // 3. Selecionar Maison Luxe e Acid Prism em Configurações + Reset restaura BioAteliê Claro
    await page.locator('#beta-settings-btn').click();
    await page.locator('[data-theme-family-pick="luxe"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-theme-family', 'luxe');
    await expect(page.locator('#cfg-theme option[value="light"]')).toContainText('Claro (Alabastro)');
    await expect(page.locator('#cfg-theme option[value="dark"]')).toContainText('Escuro (Veludo)');

    await page.locator('[data-theme-family-pick="psychedelic"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-theme-family', 'psychedelic');
    await expect(page.locator('#cfg-theme option[value="light"]')).toContainText('Claro (Pop Solar)');
    await expect(page.locator('#cfg-theme option[value="dark"]')).toContainText('Escuro (Neon Rave)');

    await page.locator('[data-theme-family-pick="oscillo"]').click();
    await expect(page.locator('body')).toHaveAttribute('data-theme-family', 'oscillo');
    await expect(page.locator('#cfg-theme option[value="light"]')).toContainText('Claro (Milimetrado)');
    await expect(page.locator('#cfg-theme option[value="dark"]')).toContainText('Escuro (Fósforo)');

    await page.locator('#cfg-reset-prefs-btn').click();
    await expect(page.locator('body')).toHaveAttribute('data-theme-family', 'editorial');
    await expect(page.locator('body')).not.toHaveClass(/dark-theme/);
    await page.locator('#settings-close-btn').click();

    expect(errors).toEqual([]);
  });

  test('Menus laterais homogêneos nos 3 setores e todos os 5 painéis minimizáveis com expansão horizontal', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await expect(page.locator('#wb-modules-card')).toBeVisible();

    const wbMetrics = await page.evaluate(() => ({
      leftW: Math.round(document.querySelector('.wb-rail')?.getBoundingClientRect().width || 0),
      centerW: Math.round(document.querySelector('.wb-center')?.getBoundingClientRect().width || 0)
    }));

    // Bancada: minimizar menu esquerdo e direito (100% tela útil)
    await page.locator('#wb-left-toggle').click();
    await expect(page.locator('.wb-rail')).toBeHidden();
    await expect(page.locator('#wb-left-expand-btn')).toBeVisible();
    await page.locator('#wb-inspector-toggle').click();
    await expect(page.locator('#wb-inspector-aside')).toBeHidden();
    const wbFullW = await page.evaluate(() => Math.round(document.querySelector('.wb-center')?.getBoundingClientRect().width || 0));
    expect(wbFullW).toBeGreaterThan(wbMetrics.centerW + 300);
    await page.locator('#wb-left-expand-btn').click();
    await page.locator('#wb-inspector-expand-btn').click();
    await expect(page.locator('.wb-rail')).toBeVisible();
    await expect(page.locator('#wb-inspector-aside')).toBeVisible();

    // Atlas Vivo: mesma largura da rail esquerda + minimizar esquerda e direita
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('.atlas-toc-rail')).toBeVisible();
    const atlasMetrics = await page.evaluate(() => ({
      leftW: Math.round(document.querySelector('.atlas-toc-rail')?.getBoundingClientRect().width || 0),
      centerW: Math.round(document.querySelector('.atlas-article')?.getBoundingClientRect().width || 0)
    }));
    expect(Math.abs(atlasMetrics.leftW - wbMetrics.leftW)).toBeLessThanOrEqual(2);

    await page.locator('#atlas-left-toggle').click();
    await page.locator('#atlas-right-toggle').click();
    await expect(page.locator('.atlas-toc-rail')).toBeHidden();
    await expect(page.locator('#atlas-sidebar')).toBeHidden();
    const atlasFullW = await page.evaluate(() => Math.round(document.querySelector('.atlas-article')?.getBoundingClientRect().width || 0));
    expect(atlasFullW).toBeGreaterThan(atlasMetrics.centerW + 300);
    await page.locator('#atlas-left-expand-btn').click();
    await page.locator('#atlas-right-expand-btn').click();
    await expect(page.locator('.atlas-toc-rail')).toBeVisible();
    await expect(page.locator('#atlas-sidebar')).toBeVisible();

    // Avaliação: mesma largura da rail esquerda + minimizar esquerda
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('.eval-nav-rail')).toBeVisible();
    const evalMetrics = await page.evaluate(() => ({
      leftW: Math.round(document.querySelector('.eval-nav-rail')?.getBoundingClientRect().width || 0),
      centerW: Math.round(document.querySelector('.eval-main-stage')?.getBoundingClientRect().width || 0)
    }));
    expect(Math.abs(evalMetrics.leftW - wbMetrics.leftW)).toBeLessThanOrEqual(2);

    await page.locator('#eval-left-toggle').click();
    await expect(page.locator('.eval-nav-rail')).toBeHidden();
    await expect(page.locator('#eval-left-expand-btn')).toBeVisible();
    const evalFullW = await page.evaluate(() => Math.round(document.querySelector('.eval-main-stage')?.getBoundingClientRect().width || 0));
    expect(evalFullW).toBeGreaterThan(evalMetrics.centerW + 150);
    await page.locator('#eval-left-expand-btn').click();
    await expect(page.locator('.eval-nav-rail')).toBeVisible();

    // Minimização vertical individual dentro das sidebars (mantendo a sidebar visível)
    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    const refHBefore = await page.evaluate(() => Math.round(document.getElementById('wb-ref-card')?.getBoundingClientRect().height || 0));
    await page.locator('[data-section-fold="wb-refs"]').click();
    await expect(page.locator('#wb-ref-card')).toHaveClass(/is-section-folded/);
    const refHAfter = await page.evaluate(() => Math.round(document.getElementById('wb-ref-card')?.getBoundingClientRect().height || 0));
    expect(refHAfter).toBeLessThan(refHBefore * 0.5);
    await expect(page.locator('.wb-rail')).toBeVisible();
    await page.locator('[data-section-fold="wb-refs"]').click();
    await expect(page.locator('#wb-ref-card')).not.toHaveClass(/is-section-folded/);

    // Roda de Códons (Cap. 4 do Atlas): sem contorno colorido (stroke permanece cor da superfície)
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="codons"]').click();
    await expect(page.locator('#atlas-codon-wheel-svg .wheel-sector.is-active')).toBeVisible();
    const wheelStrokes = await page.evaluate(() => {
      const sec = document.querySelector('#atlas-codon-wheel-svg .wheel-sector.is-active');
      const r1 = document.querySelector('#atlas-codon-wheel-svg .wheel-ring-btn.is-path-active');
      const surf = getComputedStyle(document.body).getPropertyValue('--surface').trim();
      const sStroke = sec ? getComputedStyle(sec).stroke : '';
      const rStroke = r1 ? getComputedStyle(r1).stroke : '';
      const acc = getComputedStyle(document.body).getPropertyValue('--accent').trim();
      return { sStroke, rStroke, surf, acc, secHasAttr: sec?.getAttribute('stroke') };
    });
    expect(wheelStrokes.secHasAttr).toBe('var(--surface)');
    expect(wheelStrokes.sStroke).not.toBe(wheelStrokes.acc);
    expect(wheelStrokes.rStroke).not.toBe(wheelStrokes.acc);

    // Duplo clique em etapa do Dogma Central no Atlas abre diretamente o simulador correspondente
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="dogma"]').click();
    await expect(page.locator('#atlas-dogma-svg [data-dogma-stage="transcription"]')).toBeVisible();
    await page.locator('#atlas-dogma-svg [data-dogma-stage="transcription"]').dblclick();
    await expect(page.locator('#transcription-dialog')).toBeVisible();
    await page.locator('#tx-close-btn').click();

    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#atlas-dogma-svg [data-dogma-stage="folding"]')).toBeVisible();
    await page.locator('#atlas-dogma-svg [data-dogma-stage="folding"]').dblclick();
    await expect(page.locator('#protein-structure-dialog')).toBeVisible();
    await page.locator('#prot-close-btn').click();

    const ovX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(ovX).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('Regressão: Ctrl+K/Lupa após reload no Atlas, Epistasia sem vazamento e Checkpoints 1-col nos Estúdios', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));

    await page.goto('/beta');
    await page.evaluate(() => localStorage.setItem('proteinSynthesis.betaMode', 'atlas'));
    await page.reload();
    await expect(page.locator('#view-atlas')).toBeVisible();

    // 1. Lupa e Ctrl+K funcionam mesmo após reload direto no Atlas Vivo
    await page.locator('#beta-search-btn').click();
    await expect(page.locator('#search-dialog')).toBeVisible();
    await page.locator('#search-close-btn').click();
    await page.keyboard.press('Control+k');
    await expect(page.locator('#search-dialog')).toBeVisible();
    await page.locator('#search-close-btn').click();

    // 2. Cap. 7 Epistasia: textos 100% dentro da caixa ROTA EPISTÁTICA
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="mendel"]').click();
    await page.locator('#atlas-mendel-select').selectOption('epistasis');
    const epiBoxCheck = await page.evaluate(() => {
      const svg = document.querySelector('#atlas-mendel-svg svg');
      if (!svg) return { ok: false };
      const rects = svg.querySelectorAll('rect');
      const box = rects[rects.length - 1]?.getBoundingClientRect();
      const bad = Array.from(svg.querySelectorAll('text')).filter((t) => {
        const r = t.getBoundingClientRect();
        return r.left > box.left - 25 && (r.left < box.left - 2 || r.right > box.right + 2);
      });
      return { ok: Boolean(box) && bad.length === 0, bad: bad.map(b => b.textContent) };
    });
    expect(epiBoxCheck.ok, `Textos vazando na Rota Epistática: ${JSON.stringify(epiBoxCheck.bad)}`).toBe(true);

    // 3. Checkpoint da Replicação: 1 coluna no painel lateral sem vazamento horizontal
    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await page.locator('#wb-load-hbs-btn').click();
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#replication-dialog')).toBeVisible();
    await page.locator('#repl-challenge-btn').click();
    await expect(page.locator('#repl-checkpoint-card')).toBeVisible();
    const cpFit = await page.evaluate(() => {
      const panel = document.querySelector('#replication-dialog .studio-side-panel')?.getBoundingClientRect();
      const opts = Array.from(document.querySelectorAll('#repl-cp-opts .repl-cp-opt'));
      return opts.length >= 2 && opts.every((o) => {
        const r = o.getBoundingClientRect();
        return r.right <= panel.right + 2 && o.scrollWidth <= o.clientWidth + 2;
      });
    });
    expect(cpFit).toBe(true);
    await page.locator('#repl-close-btn').click();

    expect(errors).toEqual([]);
  });

  test('Alinhamento geométrico de rails, área útil e títulos entre setores e módulos', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/beta');
    await page.evaluate(() => localStorage.setItem('ps_beta_layer', 'advanced'));
    await page.reload();
    const isWideDesktop = await page.evaluate(() => window.innerWidth >= 1220);
    if (!isWideDesktop) return;

    // 1. Coordenadas base da Bancada + todos os 10 módulos (título x, y, fontSize idênticos)
    const wbBase = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s)?.getBoundingClientRect(); return e ? { x: e.x, y: e.y, w: e.width } : null; };
      return { left: r('.wb-rail'), main: r('.wb-center'), right: r('.wb-inspector') };
    });
    const labs = ['molecular', 'dogma', 'mendel', 'crispr', 'popgen', 'pedigree', 'karyotype', 'research', 'regulation', 'clinical'];
    const headingRects = [];
    for (const lab of labs) {
      await page.locator(`#beta-lab-switcher [data-lab="${lab}"]`).click();
      await expect(page.locator(`#lab-panel-${lab}`)).toBeVisible();
      const h = await page.evaluate((id) => {
        const card = document.querySelector(`#lab-panel-${id} > .beta-card:not([hidden])`);
        const el = card?.querySelector('h1, h2');
        const b = el?.getBoundingClientRect();
        return b ? { x: b.x, y: b.y, fs: parseFloat(getComputedStyle(el).fontSize) } : null;
      }, lab);
      headingRects.push({ lab, ...h });
    }
    const h0 = headingRects[0];
    for (const h of headingRects) {
      expect(Math.abs(h.x - h0.x), `Heading X desalinhado em ${h.lab}`).toBeLessThanOrEqual(1);
      expect(Math.abs(h.y - h0.y), `Heading Y desalinhado em ${h.lab}`).toBeLessThanOrEqual(1);
      expect(Math.abs(h.fs - h0.fs), `Heading font-size diferente em ${h.lab}`).toBeLessThanOrEqual(0.5);
    }

    // 2. Atlas Vivo: rail esquerdo e direito no mesmo x, y, w da Bancada
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#view-atlas')).toBeVisible();
    const atlasRects = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s)?.getBoundingClientRect(); return e ? { x: e.x, y: e.y, w: e.width } : null; };
      return { left: r('.atlas-toc-rail'), main: r('.atlas-article'), right: r('.atlas-sidebar') };
    });
    expect(Math.abs(atlasRects.left.x - wbBase.left.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(atlasRects.left.y - wbBase.left.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(atlasRects.left.w - wbBase.left.w)).toBeLessThanOrEqual(1);
    expect(Math.abs(atlasRects.right.x - wbBase.right.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(atlasRects.right.y - wbBase.right.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(atlasRects.right.w - wbBase.right.w)).toBeLessThanOrEqual(1);

    // 3. Avaliação: rail esquerdo alinhado + todas as 6 abas com área útil e título idênticos
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#view-evaluation')).toBeVisible();
    const evalRail = await page.evaluate(() => {
      const e = document.querySelector('.eval-nav-rail')?.getBoundingClientRect();
      return e ? { x: e.x, y: e.y, w: e.width } : null;
    });
    expect(Math.abs(evalRail.x - wbBase.left.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(evalRail.y - wbBase.left.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(evalRail.w - wbBase.left.w)).toBeLessThanOrEqual(1);

    const evalTabs = ['core', 'enem', 'cases', 'bncc', 'progress', 'docente'];
    let evalCardW = null;
    for (const tab of evalTabs) {
      await page.locator(`#eval-hub-tabs [data-eval-tab="${tab}"]`).click();
      await expect(page.locator(`#eval-tab-${tab}`)).toBeVisible();
      const m = await page.evaluate((t) => {
        const card = document.querySelector(`#eval-tab-${t} > .beta-card`);
        const h2 = card?.querySelector('h2');
        const cb = card?.getBoundingClientRect();
        const hb = h2?.getBoundingClientRect();
        return {
          cx: cb.x, cy: cb.y, cw: cb.width,
          hx: hb.x, hy: hb.y, hfs: parseFloat(getComputedStyle(h2).fontSize)
        };
      }, tab);
      if (evalCardW === null) evalCardW = m.cw;
      expect(Math.abs(m.cx - wbBase.main.x), `Eval ${tab} card X desalinhado`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.cy - wbBase.main.y), `Eval ${tab} card Y desalinhado`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.cw - evalCardW), `Eval ${tab} card width diferente`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.hx - h0.x), `Eval ${tab} h2 X desalinhado`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.hy - h0.y), `Eval ${tab} h2 Y desalinhado`).toBeLessThanOrEqual(1);
      expect(Math.abs(m.hfs - h0.fs), `Eval ${tab} h2 fontSize diferente`).toBeLessThanOrEqual(0.5);
    }

    // 4. Missões Práticas 2.0: filtro contextual por módulo, Todas (16) e conclusão automática em Ligação (cM)
    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await page.locator('.layer-btn[data-layer-target="advanced"]').click();
    await page.locator('#beta-lab-switcher [data-lab="mendel"]').click();
    await page.locator('#wb-missions-card summary').click();
    await expect(page.locator('#wb-missions-list li')).toHaveCount(2);
    await expect(page.locator('#wb-missions-list [data-mission="mendel_linkage"]')).toBeVisible();
    await page.locator('#wb-missions-filter-all').click();
    await expect(page.locator('#wb-missions-list li')).toHaveCount(16);
    await page.locator('#wb-missions-filter-ctx').click();
    await page.locator('#mendel-mode-tabs [data-mendel-tab="linkage"]').click();
    await page.locator('#link-r').evaluate((el) => { el.value = '0.36'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await expect(page.locator('#wb-missions-list [data-mission="mendel_linkage"]')).toHaveClass(/is-done/);
    await expect(page.locator('#wb-missions-badge')).toHaveText('1 / 16');

    expect(errors).toEqual([]);
  });

  test('Central de Guias (17 Mini-Guias) & Tour Guiado Interativo (piloto automático, top-layer e Esc)', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/beta');

    // 1. Abre Central de Guias pela Topbar (inicia em Tour Interativo), checa 17 mini-guias e zero "Ultra Guia"
    await page.locator('#beta-guides-btn').click();
    await expect(page.locator('#guides-dialog')).toBeVisible();
    await page.locator('#guides-dialog [data-guide-tab="mini"]').click();
    await expect(page.locator('#guides-mini-list .guides-mini-item')).toHaveCount(17);
    const dlgText = await page.locator('#guides-dialog').innerText();
    expect(dlgText).not.toMatch(/ultra guia/i);

    // 2. Inicia Roteiro Essencial diretamente pela Central de Guias
    await page.locator('#guides-dialog [data-guide-tab="tour"]').click();
    await page.locator('#guides-pane-tour [data-tour-launch="essential"]').click();
    await expect(page.locator('#guides-dialog')).toBeHidden();
    await expect(page.locator('#ps-tour-root .ps-tour-card')).toBeVisible();
    await expect(page.locator('#ps-tour-root .ps-tour-counter')).toHaveText('Passo 1 / 8');

    // 3. Pausa piloto automático e avança até o Estúdio de Replicação (Passo 5 / 8)
    await page.locator('#ps-tour-root [data-tour-act="play"]').click();
    for (let s = 2; s <= 5; s++) {
      await page.locator('#ps-tour-root [data-tour-act="next"]').click();
      await expect(page.locator('#ps-tour-root .ps-tour-counter')).toHaveText(`Passo ${s} / 8`);
    }
    await expect(page.locator('#replication-dialog')).toBeVisible();
    // Confirma que #ps-tour-root foi re-parentado para dentro do <dialog> aberto (Top Layer!)
    await expect.poll(() => page.evaluate(() => Boolean(document.getElementById('replication-dialog')?.contains(document.getElementById('ps-tour-root'))))).toBe(true);

    // 4. Encerra com Esc e confirma limpeza do overlay
    await page.keyboard.press('Escape');
    await expect(page.locator('#ps-tour-root')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
