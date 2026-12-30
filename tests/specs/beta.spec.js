import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Modo Beta 2.0 & API Bioinformática', () => {
  test('Rota raiz (/) carrega Beta 2.0 por padrão e /classic preserva app clássico', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page.locator('#view-workbench')).toBeVisible();
    await expect(page.locator('.beta-topbar #beta-to-classic')).toHaveCount(0);
    await page.locator('#beta-settings-btn').click();
    await page.locator('#settings-legacy-details summary').click();
    await expect(page.locator('#beta-to-classic')).toHaveAttribute('href', '/classic');
    await page.locator('#settings-close-btn').click();

    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
    await page.goto('/classic', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#beta-mode-btn')).toBeVisible();
    await expect(page.locator('#beta-mode-btn')).toHaveAttribute('href', '/');
    expect(errors).toEqual([]);
  });

  test('API /api/v1/analyze calcula ORFs, kDa, pI e Kyte-Doolittle', async ({ request }) => {
    const health = await request.get('/api/v1/health');
    expect(health.ok()).toBeTruthy();

    const res = await request.post('/api/v1/analyze', {
      data: { sequence: '>HBB_test\nTACCACGTGGACTGAGGACTCCTC' }
    });
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body.lengthNt).toBe(24);
    expect(body.biochemistry.lengthAa).toBe(8);
    expect(body.biochemistry.mwKda).toBeGreaterThan(0);
    expect(body.orfs.length).toBe(6);

    // Validação 400 para FASTA sem nucleotídeos e bloqueio allowlist (case-insensitive)
    const badSeq = await request.post('/api/v1/analyze', { data: { sequence: '>vazio\n12345' } });
    expect(badSeq.status()).toBe(400);
    const leakedUpper = await request.get('/SERVER.JS');
    expect(leakedUpper.status()).toBe(404);
    const leakedPkg = await request.get('/package.json');
    expect(leakedPkg.status()).toBe(404);
    const leakedPw = await request.get('/playwright.config.js');
    expect(leakedPw.status()).toBe(404);
  });

  test('Modo Beta alterna 3 camadas, 3 modos cognitivos e tema escuro sem erros', async ({ page }) => {
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/beta');
    await expect(page.locator('#wb-welcome-banner')).toBeVisible();
    await page.locator('#wb-ref-list .ref-item').first().click();
    await expect(page.locator('#wb-welcome-banner')).toBeHidden();
    await expect(page.locator('#wb-protein-grid .aa-card').first()).toBeVisible();

    // Camada Básica oculta fita complementar e gráfico Kyte-Doolittle
    await page.locator('.layer-btn[data-layer-target="basic"]').click();
    await expect(page.locator('#wb-hydropathy-chart')).toBeHidden();

    // Camada Avançada exibe 6 ORFs e gráfico Kyte-Doolittle
    await page.locator('.layer-btn[data-layer-target="advanced"]').click();
    await expect(page.locator('#wb-hydropathy-chart svg')).toBeVisible();
    await expect(page.locator('#wb-orf-list .orf-item')).toHaveCount(6);

    // Testa ORF reverso (-1) com sequência que possui AUG na fita reversa (CAT no fim)
    await page.locator('#wb-dna-input').fill('TTAGGGCAT');
    await expect(page.locator('#wb-seq-stats')).toContainText('9 nt');
    await page.locator('#wb-orf-list .orf-item').nth(3).click();
    await expect(page.locator('#wb-tx-dir-badge')).toContainText('Fita Complementar');
    await expect(page.locator('#wb-rna-end-left')).toHaveText("3'");
    await expect(page.locator('#wb-protein-dir')).toHaveText('C←N');

    // Busca Rápida (Ctrl+K / botão Buscar) e Desfazer na Bancada
    await page.locator('#beta-search-btn').click();
    await expect(page.locator('#search-dialog')).toBeVisible();
    await page.locator('#search-input').fill('CRISPR');
    await expect(page.locator('#search-results .search-result-btn').first()).toBeVisible();
    await page.locator('#search-close-btn').click();

    // Laboratórios Nativos no Modo Beta (CRISPR dual-strand Cas9/Cas12a, Mendel + Ligação cM, PopGen + Determinística/Gargalo, Heredogramas MT/Consang, Cariótipo t(9;22))
    // Molde 3'->5' cuja fita codificante 5'->3' é TTTAACGTACGTACGTACGTACGTCCAGGTCGATCGATCGATCGATCGATCGGG (contém PAMs NGG e TTTV)
    await page.locator('#wb-dna-input').fill('AAATTGCATGCATGCATGCATGCAGGTCCAGCTAGCTAGCTAGCTAGCTAGCCC');
    await page.locator('#beta-lab-switcher [data-lab="crispr"]').click();
    await expect(page.locator('#lab-panel-crispr')).toBeVisible();
    await page.locator('#crispr-scan-btn').click();
    await page.locator('#crispr-targets-list button').first().click();
    await expect(page.locator('#crispr-map-svg svg')).toBeVisible();
    await page.locator('#crispr-nuclease').selectOption('cas12a');
    await expect(page.locator('#crispr-pam-badge')).toContainText('TTTV');
    await expect(page.locator('#crispr-map-svg svg')).toContainText("5'-overhang");

    await page.locator('#beta-lab-switcher [data-lab="mendel"]').click();
    await expect(page.locator('#mendel-punnett-grid .punnett-cell')).toHaveCount(9);
    await expect(page.locator('#mendel-bars .pheno-bar-row')).toHaveCount(2);
    await page.locator('#mendel-mode-tabs [data-mendel-tab="di"]').click();
    await expect(page.locator('#mendel-di-grid .punnett-cell')).toHaveCount(25);
    await page.locator('#mendel-mode-tabs [data-mendel-tab="epistasis"]').click();
    await expect(page.locator('#epistasis-grid .punnett-cell')).toHaveCount(25);
    await page.locator('#mendel-mode-tabs [data-mendel-tab="linkage"]').click();
    await expect(page.locator('#link-summary')).toContainText('Haldane');
    await expect(page.locator('#tp-out')).toContainText('Interferência I=');

    await page.locator('#beta-lab-switcher [data-lab="popgen"]').click();
    await page.locator('#hw-ne').fill('40');
    await page.locator('#hw-ne').dispatchEvent('change');
    await page.locator('#hw-bottleneck').check();
    await expect(page.locator('#hw-drift-chart svg polyline')).toHaveCount(5);
    await expect(page.locator('#hw-drift-chart svg path.hw-det-curve')).toHaveCount(1);
    await expect(page.locator('#hw-drift-chart svg')).toContainText('Gargalo');
    await expect(page.locator('#breed-out')).toContainText('R = h²·S');

    await page.locator('#beta-lab-switcher [data-lab="pedigree"]').click();
    await expect(page.locator('#pedigree-svg-host svg')).toBeVisible();
    await page.locator('#pedigree-consang').check();
    await expect(page.locator('#pedigree-svg-host svg')).toContainText('F=1/16');
    await page.locator('#pedigree-pattern-select').selectOption('XR');
    await page.locator('#pedigree-bayes-sons').fill('2');
    await page.locator('#pedigree-bayes-sons').dispatchEvent('change');
    await expect(page.locator('#pedigree-recurrence')).toContainText('20.0%');
    await page.locator('#pedigree-pattern-select').selectOption('MT');
    await expect(page.locator('#pedigree-desc')).toContainText('Mitocondrial');
    await page.locator('#pedigree-mode-tabs [data-ped-tab="nsgc"]').click();
    await expect(page.locator('#nsgc-svg-host svg')).toBeVisible();
    await page.locator('#pedigree-mode-tabs [data-ped-tab="models"]').click();

    await page.locator('#beta-lab-switcher [data-lab="karyotype"]').click();
    await expect(page.locator('#karyo-denver-grid .karyo-pair')).toHaveCount(23);
    await expect(page.locator('#karyo-denver-grid svg.chrom-svg').first()).toBeVisible();
    await expect(page.locator('#karyo-meiosis-svg svg')).toBeVisible();
    await page.locator('#karyo-select').selectOption('philadelphia');
    await expect(page.locator('#karyo-iscn')).toContainText('t(9;22)');
    await page.locator('#karyo-select').selectOption('robertsonian');
    await expect(page.locator('#karyo-iscn')).toContainText('rob(14;21)');
    await expect(page.locator('#karyo-denver-grid svg.chrom-svg')).toHaveCount(45);

    // Rodada D2: Estúdio Pesquisa & Pós (PCR SantaLucia + Gel RFLP, Sanger/qPCR, ACMG 2015, Construtor NSGC)
    await page.locator('#beta-lab-switcher [data-lab="research"]').click();
    await expect(page.locator('#lab-panel-research')).toBeVisible();
    await expect(page.locator('#gel-svg-host svg')).toBeVisible();
    await page.locator('#research-mode-tabs [data-res-tab="sanger"]').click();
    await expect(page.locator('#sanger-svg-host svg')).toBeVisible();
    await expect(page.locator('#qpcr-svg-host svg')).toBeVisible();
    await page.locator('#research-mode-tabs [data-res-tab="acmg"]').click();
    await expect(page.locator('#acmg-tier-badge')).toContainText('Patogênica');

    // Modos Cognitivos (Atlas Vivo 9 capítulos em ordem crescente 1->9 + Avaliação Quiz completo)
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('#view-atlas')).toBeVisible();
    await expect(page.locator('#atlas-chapter-tabs')).toHaveAttribute('role', 'tablist');
    await expect(page.locator('#atlas-chapter-tabs [data-atlas-ch="dogma"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#atlas-glossary-def')).toHaveAttribute('aria-live', 'polite');
    const chOrder = await page.locator('#atlas-chapter-tabs [data-atlas-ch]').evaluateAll(els => els.map(e => e.dataset.atlasCh));
    expect(chOrder).toEqual(['dogma', 'dna', 'rna', 'codons', 'diseases', 'crispr', 'mendel', 'popgen', 'cytogen', 'regulation', 'clinical']);
    await expect(page.locator('#atlas-ch-dogma')).toBeVisible();
    await expect(page.locator('#atlas-dogma-svg svg')).toBeVisible();
    await page.locator('#dogma-view-cell').click();
    await expect(page.locator('#atlas-dogma-svg svg')).toContainText('NÚCLEO CELULAR');
    await page.locator('#dogma-view-flow').click();
    await expect(page.locator('#atlas-glossary-chips .glossary-chip')).toHaveCount(4);
    await expect(page.locator('#atlas-qc-opts .eval-opt-btn')).toHaveCount(4);
    await page.locator('#atlas-qc-opts .eval-opt-btn').first().click();
    await expect(page.locator('#atlas-qc-fb')).toBeVisible();

    await page.locator('#atlas-next-btn').click();
    await expect(page.locator('#atlas-ch-dna')).toBeVisible();
    await expect(page.locator('#chargaff-helix-svg svg')).toBeVisible();
    await page.locator('#atlas-next-btn').click();
    await expect(page.locator('#atlas-ch-rna')).toBeVisible();
    await expect(page.locator('#atlas-splicing-diagram svg')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="codons"]').click();
    await expect(page.locator('#atlas-codon-wheel-svg svg')).toBeVisible();
    await expect(page.locator('#atlas-codon-quickgrid .codon-64-btn')).toHaveCount(64);
    await expect(page.locator('#atlas-codon-wheel-svg .wheel-r1.is-path-active')).toHaveCount(1);
    await expect(page.locator('#atlas-codon-wheel-svg .wheel-r2.is-path-active')).toHaveCount(1);
    // Verifica estabilidade de altura da tabela 64 códons ao selecionar STOP (UAA)
    const detailHBefore = await page.locator('#atlas-codon-detail').evaluate(el => Math.round(el.getBoundingClientRect().height));
    await page.locator('#atlas-codon-quickgrid .codon-64-btn[data-codon="UAA"]').click();
    await expect(page.locator('#atlas-codon-detail .wheel-stop-card')).toBeVisible();
    const detailHAfter = await page.locator('#atlas-codon-detail').evaluate(el => Math.round(el.getBoundingClientRect().height));
    expect(Math.abs(detailHAfter - detailHBefore)).toBeLessThanOrEqual(24);
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="diseases"]').click();
    await expect(page.locator('#atlas-disease-svg svg')).toBeVisible();
    await expect(page.locator('#atlas-allele-wt')).toBeVisible();
    await page.locator('#atlas-disease-select').selectOption('thalassemia');
    await expect(page.locator('#atlas-allele-wt')).toContainText('Trp16');
    await expect(page.locator('#atlas-allele-mut')).toContainText('UAG');
    await expect(page.locator('#atlas-send-to-bench')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="crispr"]').click();
    await expect(page.locator('#atlas-crispr-svg svg')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="mendel"]').click();
    await expect(page.locator('#atlas-mendel-svg svg')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="popgen"]').click();
    await expect(page.locator('#atlas-popgen-svg svg')).toBeVisible();
    await expect(page.locator('#atlas-popgen-summary')).toContainText('Em 1.000 indivíduos');
    await page.locator('#atlas-hw-s').fill('0.5');
    await expect(page.locator('#atlas-popgen-summary')).toContainText('Δp =');
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="cytogen"]').click();
    await expect(page.locator('#atlas-cytogen-svg svg')).toBeVisible();
    await expect(page.locator('#atlas-pedigree-svg svg')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="regulation"]').click();
    await expect(page.locator('#atlas-ch-regulation')).toBeVisible();
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="clinical"]').click();
    await expect(page.locator('#atlas-ch-clinical')).toBeVisible();
    await expect(page.locator('#atlas-next-btn')).toContainText('Ir para Avaliação Completa');
    await expect(page.locator('#atlas-qc-diff')).toBeVisible();
    await expect(page.locator('#atlas-qc-progress')).toContainText('/11 check-ups');

    // Enviar doença selecionada do Atlas para a Bancada (CFTR ΔF508 = Deleção In-frame de 3 nt)
    await page.locator('#atlas-chapter-tabs [data-atlas-ch="diseases"]').click();
    await page.locator('#atlas-disease-select').selectOption('cftr');
    await page.locator('#atlas-allele-mut').click();
    await page.locator('#atlas-send-to-bench').click();
    await expect(page.locator('#view-workbench')).toBeVisible();
    await expect(page.locator('#wb-dna-input')).toHaveValue(/TACTAGTAG/);
    await expect(page.locator('#wb-mutation-badge')).toContainText('Deleção In-frame');
    await expect(page.locator('#wb-mutation-badge')).toContainText('del');
    // Edição in-place de base diretamente na fita de DNA + Desfazer
    const beforeClickDna = await page.locator('#wb-dna-input').inputValue();
    await page.locator('#wb-duplex-grid .nt-editable').first().click();
    const afterClickDna = await page.locator('#wb-dna-input').inputValue();
    expect(afterClickDna).not.toBe(beforeClickDna);
    await page.locator('#wb-undo-btn').click();
    await expect(page.locator('#wb-dna-input')).toHaveValue(beforeClickDna);

    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#view-evaluation')).toBeVisible();
    await expect(page.locator('#quiz-meta-badge')).toContainText('Banco (168)');
    await page.locator('#beta-quiz-hint-btn').click();
    await expect(page.locator('#eval-hint')).toBeVisible();
    await expect(page.locator('#docente-school')).toBeHidden();
    await page.locator('#eval-hub-tabs [data-eval-tab="docente"]').click();
    await page.locator('#docente-version').selectOption('student');
    await expect(page.locator('#docente-version-badge')).toContainText('Versão Aluno');
    await expect(page.locator('#docente-preview .docente-answer-key')).toHaveCount(0);
    await page.locator('#docente-version').selectOption('professor');
    await expect(page.locator('#docente-preview .docente-answer-key')).toHaveCount(1);
    await page.locator('#eval-hub-tabs [data-eval-tab="core"]').click();
    await page.locator('#beta-quiz-diff').selectOption('dificil');
    await expect(page.locator('#eval-options .eval-opt-btn')).toHaveCount(4);
    await page.locator('#beta-quiz-diff').selectOption('all');
    await page.locator('#beta-quiz-mode').selectOption('survival');
    await expect(page.locator('#quiz-lives-badge')).toBeVisible();

    // Bloco 1: Rosca de Composição Química, Modal 2D de Aminoácido, Ribossomo e Replicação
    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();
    await page.locator('.layer-btn[data-layer-target="intermediate"]').click();
    await page.locator('#wb-ref-list .ref-item').first().click();
    await expect(page.locator('#ins-comp-chart svg')).toBeVisible();

    await page.locator('#wb-protein-grid .aa-card').first().click();
    await expect(page.locator('#aa-dialog')).toBeVisible();
    await expect(page.locator('#aa-dlg-img')).toHaveAttribute('src', /assets\/images\/aminoacids\/.+\.png/);
    await page.locator('#aa-dialog button[type="submit"]').click();
    await expect(page.locator('#aa-dialog')).toBeHidden();

    await page.locator('#wb-ribosome-btn').click();
    await expect(page.locator('#ribosome-dialog')).toBeVisible();
    await expect(page.locator('#ribo-back-btn')).toBeDisabled();
    await expect(page.locator('#ribo-scene-svg')).toContainText('60S');
    await page.locator('#ribo-org-prok').click();
    await expect(page.locator('#ribo-scene-svg')).toContainText('50S');
    await page.locator('#ribo-org-euk').click();
    await page.locator('#ribo-polysome-toggle').check();
    await expect(page.locator('#ribo-scene-svg')).toContainText('60S/40S #1');
    await page.locator('.dogma-svg-hit[data-ribo-hit="ptc"]').click();
    await expect(page.locator('#ribo-mol-popover')).toBeVisible();
    await expect(page.locator('#ribo-pop-title')).toContainText('28S rRNA');
    await page.locator('#ribo-pop-close').click();
    await page.locator('#ribo-challenge-btn').click();
    await expect(page.locator('#ribo-cp-card')).toBeVisible();
    await page.locator('#ribo-cp-close').click();
    // Micro-jogo interativo Desafio tRNA (3 opções de anticódon)
    await page.locator('#ribo-game-toggle').check();
    await expect(page.locator('#ribo-game-bar')).toBeVisible();
    await expect(page.locator('#ribo-game-opts .ribo-game-opt')).toHaveCount(3);
    await page.locator('#ribo-game-toggle').uncheck();
    await page.locator('#ribo-step-btn').click();
    await expect(page.locator('#ribo-chain .ribo-chain-aa').first()).toBeVisible({ timeout: 2000 });
    await expect(page.locator('#ribo-back-btn')).toBeEnabled();
    await page.locator('#ribo-back-btn').click();
    await expect(page.locator('#ribo-back-btn')).toBeDisabled();
    await page.locator('#ribo-close-btn').click();

    // Estúdio de Transcrição & Splicing (RNA Pol II, Cap 5', Spliceossomo Lariat, Exon Skipping, Poli-A e Procarioto)
    await page.locator('#wb-transcription-btn').click();
    await expect(page.locator('#transcription-dialog')).toBeVisible();
    await expect(page.locator('#tx-scene-svg')).toContainText('TATA Box (-30)');
    const txMax = Number(await page.locator('#tx-scrubber').getAttribute('max'));
    await page.locator('#tx-scrubber').fill(String(txMax));
    await page.locator('#tx-scrubber').dispatchEvent('input');
    await expect(page.locator('#tx-scene-svg')).toContainText("Cap 5'");
    await expect(page.locator('#tx-scene-svg')).toContainText('Laço Lariat');
    await expect(page.locator('#tx-scene-svg')).toContainText('Cauda Poli-A');
    await page.locator('#tx-alt-splice-toggle').check();
    await expect(page.locator('#tx-hud-isoform')).toContainText('Alternativa (Éxons 1–3)');
    await page.locator('.dogma-svg-hit[data-tx-hit="rnapol"]').click();
    await expect(page.locator('#tx-mol-popover')).toBeVisible();
    await page.locator('#tx-pop-close').click();
    await page.locator('#tx-org-prok').click();
    const txProkMax = Number(await page.locator('#tx-scrubber').getAttribute('max'));
    await page.locator('#tx-scrubber').fill(String(txProkMax));
    await page.locator('#tx-scrubber').dispatchEvent('input');
    await expect(page.locator('#tx-scene-svg')).toContainText('Grampo GC');
    await page.locator('#tx-challenge-btn').click();
    await expect(page.locator('#tx-cp-card')).toBeVisible();
    await page.locator('#tx-cp-close').click();
    await page.locator('#tx-open-ribo-btn').click();
    await expect(page.locator('#transcription-dialog')).toBeHidden();
    await expect(page.locator('#ribosome-dialog')).toBeVisible();
    await page.locator('#ribo-close-btn').click();

    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#replication-dialog')).toBeVisible();
    await expect(page.locator('#repl-org-euk')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#repl-org-prok').click();
    await expect(page.locator('#repl-back-btn')).toBeDisabled();
    await expect(page.locator('#repl-fork-scroll .repl-origin-dock.is-active-hel')).toBeVisible();
    await expect(page.locator('#repl-fork-scroll .repl-col.is-open')).toHaveCount(0);
    await page.locator('#repl-step-btn').click();
    await expect(page.locator('#repl-back-btn')).toBeEnabled();
    await expect(page.locator('#repl-fork-scroll .repl-col.is-fork').first()).toBeVisible();
    await page.locator('#repl-step-btn').click();
    await expect(page.locator('#repl-fork-scroll .repl-col.is-open').first()).toBeVisible();
    // Minimap Bidirecional alterna Forquilha Esquerda (←) com simetria rotacional C₂ real
    await page.locator('#repl-bidir-mini').click();
    await expect(page.locator('#repl-track-frame')).toHaveClass(/is-left-fork/);
    await expect(page.locator('#repl-scene-root')).toHaveAttribute('transform', /scale\(-1, -1\)/);
    await page.locator('#repl-bidir-mini').click();
    await expect(page.locator('#repl-track-frame')).not.toHaveClass(/is-left-fork/);
    // Recuar 1 passo e re-avançar
    await page.locator('#repl-back-btn').click();
    await expect(page.locator('#repl-status')).toContainText('Abertura (base 1/');
    await page.locator('#repl-step-btn').click();
    // Salta via scrubber até a maturação final pós-forquilha e avança os 2 passos finais
    const prokMax = Number(await page.locator('#repl-scrubber').getAttribute('max'));
    await page.locator('#repl-scrubber').fill(String(Math.max(2, prokMax - 2)));
    await page.locator('#repl-scrubber').dispatchEvent('input');
    await page.locator('#repl-step-btn').click();
    await page.locator('#repl-step-btn').click();
    await expect(page.locator('#repl-status')).toContainText('Replicação concluída');
    await expect(page.locator('#repl-hud')).toContainText('maduros (100% DNA)');
    await page.locator('#repl-close-btn').click();

    // Tema escuro
    await page.locator('#beta-theme-toggle').click();
    await expect(page.locator('body')).toHaveClass(/dark-theme/);

    expect(errors).toEqual([]);
  });

  test('Replicação valida modo Eucarioto (FEN1/Pol δ/Ligase I) e borda curta n=4 sem falso positivo', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/beta');
    await page.locator('#wb-ref-list .ref-item').first().click();
    await page.locator('#wb-dna-input').fill('TACCACGTGGACTGAGGACACCTC');
    await expect(page.locator('#wb-seq-stats')).toHaveText(/^24 nt\b/);
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#replication-dialog')).toBeVisible();

    // Modo Eucarioto completo (FEN1/Pol δ/Ligase I + Telômero 3' overhang + Bidirecional + Proofreading)
    await page.locator('#repl-org-euk').click();
    await expect(page.locator('#repl-euk-ctx-wrap')).toBeVisible();
    await expect(page.locator('#repl-bidir-mini')).toContainText('Ori → Dir.');
    await expect(page.locator('#repl-back-btn')).toBeDisabled();
    // Alternância interativa da bolha bidirecional (Forquilha Esquerda ↔ Direita)
    await page.locator('#repl-bidir-mini').click();
    await expect(page.locator('#repl-bidir-mini')).toContainText('← Esq. · Ori');
    await expect(page.locator('#repl-bidir-mini')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#repl-fork-dir-note')).toBeVisible();
    await page.locator('#repl-bidir-mini').click();
    await expect(page.locator('#repl-bidir-mini')).toContainText('Ori → Dir.');
    await expect(page.locator('#repl-fork-dir-note')).toBeHidden();
    // Testa Alça Trombone + Scrubber clicável no meio da forquilha (pos = 11 -> ◀ Pol δ ativo)
    await page.locator('#repl-trombone-toggle').check();
    await page.locator('#repl-scrubber').fill('11');
    await page.locator('#repl-scrubber').dispatchEvent('input');
    await expect(page.locator('#repl-scene-svg')).toContainText('Ctf4');
    // Simulação interativa de Erro (Mismatch) + Revisão Exo 3'→5' (sem popover cobrindo a forquilha no reflexo)
    await page.locator('#repl-mismatch-btn').click();
    await expect(page.locator('#repl-mol-popover')).toBeHidden();
    await expect(page.locator('#repl-scene-svg [data-enz="exo-fix"]')).toBeVisible();
    await expect(page.locator('#repl-status')).toContainText("Exo 3'→5'");
    // Alterna para Telômero e salta ao fim via scrubber (TERT + TERC catalítico)
    await page.locator('#repl-euk-telomere').click();
    const maxVal = await page.locator('#repl-scrubber').getAttribute('max');
    await page.locator('#repl-scrubber').fill(String(maxVal));
    await page.locator('#repl-scrubber').dispatchEvent('input');
    await expect(page.locator('#repl-status')).toContainText('Extremidade telomérica');
    await expect(page.locator('#repl-scene-svg')).toContainText("TERC: 3'-AAUCCC-5'");
    await expect(page.locator('#repl-scene-svg')).toContainText("5'-TTAGGG-3'");
    await page.locator('.repl-svg-enz-hit[data-enz="tert"]').click();
    await expect(page.locator('#repl-mol-popover')).toBeVisible();
    await expect(page.locator('#repl-pop-title')).toContainText('Telomerase (TERT + TERC)');
    await page.locator('#repl-pop-close').click();
    await page.locator('#repl-euk-internal').click();
    await expect(page.locator('#repl-status')).toContainText('Replicação e maturação concluídas');
    await expect(page.locator('#repl-hud')).toContainText('maduros (100% DNA)');
    // Retorna ao Procarioto (okLen = 4) antes de testar borda curta n = 4 (hasPrev === false)
    await page.locator('#repl-org-prok').click();
    await page.locator('#repl-close-btn').click();

    // Sequência curta (n = 4, hasPrev === false): não deve mencionar Ligase ou SSB na maturação final
    await page.locator('#wb-dna-input').fill('ATGT');
    await expect(page.locator('#wb-seq-stats')).toHaveText(/^4 nt\b/);
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#replication-dialog')).toBeVisible();
    for (let s = 0; s < 12; s++) {
      const txt = await page.locator('#repl-status').textContent();
      if (txt?.includes('Maturação finalizada')) break;
      await page.locator('#repl-step-btn').click();
    }
    await expect(page.locator('#repl-status')).toContainText("substitui o primer 5' único");
    await expect(page.locator('#repl-status')).not.toContainText('Ligase');
    await expect(page.locator('#repl-hud')).not.toContainText('SSB protege');
    await page.locator('#repl-step-btn').click();
    await expect(page.locator('#repl-status')).toContainText('Replicação concluída (4/4 pb)');
    await page.locator('#repl-close-btn').click();

    // Borda n = 2 sem NaN e botão carregar exemplo dentro do modal vazio
    await page.locator('#wb-dna-input').fill('AT');
    await expect(page.locator('#wb-seq-stats')).toHaveText(/^2 nt\b/);
    await page.locator('#wb-replication-btn').click();
    const max2 = await page.locator('#repl-scrubber').getAttribute('max');
    await page.locator('#repl-scrubber').fill(String(max2));
    await page.locator('#repl-scrubber').dispatchEvent('input');
    const svgHtml2 = await page.locator('#repl-scene-svg').innerHTML();
    expect(svgHtml2).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    await page.locator('#repl-close-btn').click();

    // Modal vazio -> botão Carregar Sequência de Exemplo deve popular sem fechar
    await page.locator('#wb-dna-input').fill('');
    await expect(page.locator('#wb-seq-stats')).toHaveText(/^0 nt\b/);
    await page.locator('#wb-replication-btn').click();
    await expect(page.locator('#repl-empty-box')).toBeVisible();
    await page.locator('#repl-load-demo-btn').click();
    await expect(page.locator('#repl-stage')).toBeVisible({ timeout: 3000 });
    await page.locator('#repl-close-btn').click();
    expect(errors).toEqual([]);
  });

  test('Auditoria de Acessibilidade (axe-core) nos 3 modos (Bancada, Atlas, Avaliação) + FASTA & IndexedDB', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/');
    await expect(page.locator('#wb-dna-input')).toBeVisible();
    await expect(page.locator('#wb-ref-list .ref-item').first()).toBeVisible();

    // Importação FASTA + Persistência de Snapshot no IndexedDB após reload
    await page.locator('#wb-open-fasta').click();
    await expect(page.locator('#fasta-dialog')).toBeVisible();
    await page.locator('#fasta-textarea').fill('>Teste_FASTA\nTACCACGTGGACTGAGGACTCCTC');
    await page.locator('#fasta-confirm-btn').click();
    await expect(page.locator('#wb-seq-stats')).toHaveText(/^24 nt\b/);
    await page.locator('#wb-export-menu > summary').click();
    await page.locator('#wb-snapshot-btn').click();
    await expect(page.locator('#wb-snapshots-list .snapshot-item').first()).toBeVisible();
    await page.reload();
    await expect(page.locator('#wb-snapshots-list .snapshot-item').first()).toBeVisible();

    // Auditoria axe-core na Bancada, Atlas, Avaliação e nos 3 Modais (0 violações críticas ou sérias)
    for (const mode of ['workbench', 'atlas', 'evaluation']) {
      await page.locator(`.beta-mode-btn[data-mode="${mode}"]`).click();
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const severe = results.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
      expect(severe, `[mode=${mode}] ` + JSON.stringify(severe.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 2)).toEqual([]);
    }
    await page.locator('.beta-mode-btn[data-mode="workbench"]').click();
    await page.locator('#beta-lab-switcher [data-lab="dogma"]').click();
    await expect(page.locator('#dogma-unified-svg')).toBeVisible();
    const dogmaAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const dogmaSev = dogmaAxe.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
    expect(dogmaSev, '[lab=dogma] ' + JSON.stringify(dogmaSev.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 2)).toEqual([]);
    await page.locator('#beta-lab-switcher [data-lab="molecular"]').click();

    for (const [openSel, closeSel, label] of [
      ['#wb-transcription-btn', '#tx-close-btn', 'transcription'],
      ['#wb-ribosome-btn', '#ribo-close-btn', 'ribosome'],
      ['#wb-replication-btn', '#repl-close-btn', 'replication'],
      ['#wb-protein-struct-btn', '#prot-close-btn', 'protein-structure']
    ]) {
      await page.locator(openSel).click();
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const sev = res.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
      expect(sev, `[modal=${label}] ` + JSON.stringify(sev.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 2)).toEqual([]);
      await page.locator(closeSel).click();
    }
  });

  test('Atlas TOC é independente da ordem de carregamento CSS (antes vs depois de Avaliação)', async ({ page }) => {
    await page.goto('/beta', { waitUntil: 'networkidle' });
    const isWide = await page.evaluate(() => window.innerWidth >= 1220);
    if (!isWide) return;

    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('.atlas-toc-rail')).toBeVisible();
    await page.waitForTimeout(250);

    const measureToc = () => page.evaluate(() => {
      const tabs = document.getElementById('atlas-chapter-tabs');
      const btns = [...(tabs?.querySelectorAll('button') || [])];
      const pager = document.querySelector('.atlas-toc-pager');
      const prev = document.getElementById('atlas-rail-prev-btn');
      const next = document.getElementById('atlas-rail-next-btn');
      const b0 = btns[0]?.getBoundingClientRect();
      const b1 = btns[1]?.getBoundingClientRect();
      const pr = prev?.getBoundingClientRect();
      const nr = next?.getBoundingClientRect();
      return {
        flexDir: tabs ? getComputedStyle(tabs).flexDirection : '',
        noHorizScroll: tabs ? tabs.scrollWidth <= tabs.clientWidth + 2 : false,
        verticalStack: Boolean(b0 && b1 && b1.top >= b0.bottom - 1),
        pagerDisplay: pager ? getComputedStyle(pager).display : '',
        pagerAligned: Boolean(pr && nr && Math.abs(pr.top - nr.top) <= 2)
      };
    });

    const beforeEval = await measureToc();
    expect(beforeEval.flexDir).toBe('column');
    expect(beforeEval.noHorizScroll).toBe(true);
    expect(beforeEval.verticalStack).toBe(true);
    expect(beforeEval.pagerDisplay).toBe('grid');
    expect(beforeEval.pagerAligned).toBe(true);

    // Visitar Avaliação e retornar ao Atlas: layout deve permanecer 100% idêntico
    await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
    await expect(page.locator('#view-evaluation')).toBeVisible();
    await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
    await expect(page.locator('.atlas-toc-rail')).toBeVisible();
    const afterEval = await measureToc();
    expect(afterEval).toEqual(beforeEval);
  });
});
