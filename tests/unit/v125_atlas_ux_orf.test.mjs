import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  NT_COL_W,
  NT_BASE_GAP,
  NT_CODON_GAP,
  isCodonBoundary,
  computePrefixPx,
  getOrfCodonIndex
} from '../../assets/js/beta/workbench/molecular_tracks.js';
import { SETTINGS_DEFAULTS } from '../../assets/js/beta/settings_modal.js';
import { analyzeLocal } from '../../assets/js/beta/bio.js';

const ROOT = path.resolve(process.cwd());
const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('v125 — Alinhamento e Hover Sincronizado de ORFs na Bancada', () => {
  it('isCodonBoundary separa prefixo de frameshift (+2/+3) com NT_CODON_GAP garantindo 0 px de erro', () => {
    // Quadro +2 (offset = 1, fwdStart = 1): base 0 deve ter codon-end (9px) para casar com cartão 1nt (22px) + gap 9px = 31px
    const orf2 = { frame: '+2', offset: 1, isReverse: false, hasOrf: true, fwdStart: 1, fwdEnd: 10 };
    assert.equal(isCodonBoundary(0, 12, orf2, 0, 12), true);
    assert.equal(computePrefixPx(1, 12, orf2, 0, 12) - NT_CODON_GAP, NT_COL_W);

    // Quadro +3 (offset = 2, fwdStart = 2): base 1 deve ter codon-end para casar com cartão 2nt (47px) + gap 9px = 56px
    const orf3 = { frame: '+3', offset: 2, isReverse: false, hasOrf: true, fwdStart: 2, fwdEnd: 11 };
    assert.equal(isCodonBoundary(0, 12, orf3, 0, 12), false);
    assert.equal(isCodonBoundary(1, 12, orf3, 0, 12), true);
    assert.equal(computePrefixPx(2, 12, orf3, 0, 12) - NT_CODON_GAP, NT_COL_W * 2 + NT_BASE_GAP);

    // Quadro +1 com 5'-UTR de 6 nt (2 códons antes do AUG): prefixo = 2 * (72 + 9) = 162px -> cartão 153px + gap 9px
    const orfUtr = { frame: '+1', offset: 0, isReverse: false, hasOrf: true, fwdStart: 6, fwdEnd: 15 };
    assert.equal(computePrefixPx(6, 18, orfUtr, 0, 18), 162);
    assert.equal(computePrefixPx(6, 18, orfUtr, 0, 18) - NT_CODON_GAP, 153);
  });

  it('getOrfCodonIndex mapeia 1:1 códons e STOP em quadros forward, frameshift e reversos, retornando -1 fora da ORF', () => {
    // Default (+1 sem ORF selecionada)
    assert.equal(getOrfCodonIndex(0, null), 0);
    assert.equal(getOrfCodonIndex(2, null), 0);
    assert.equal(getOrfCodonIndex(3, null), 1);

    // Frameshift +3 (fwdStart=2, fwdEnd=11 -> 3 códons: [2..4]=0, [5..7]=1, [8..10]=2)
    const orfFwd = { hasOrf: true, isReverse: false, fwdStart: 2, fwdEnd: 11 };
    assert.equal(getOrfCodonIndex(0, orfFwd), -1);
    assert.equal(getOrfCodonIndex(1, orfFwd), -1);
    assert.equal(getOrfCodonIndex(2, orfFwd), 0);
    assert.equal(getOrfCodonIndex(4, orfFwd), 0);
    assert.equal(getOrfCodonIndex(5, orfFwd), 1);
    assert.equal(getOrfCodonIndex(10, orfFwd), 2);
    assert.equal(getOrfCodonIndex(11, orfFwd), -1);

    // Reverso -2 (fwdStart=3, fwdEnd=12 -> aa1=[9..11]->0, aa2=[6..8]->1, STOP=[3..5]->2)
    const orfRev = { hasOrf: true, isReverse: true, fwdStart: 3, fwdEnd: 12 };
    assert.equal(getOrfCodonIndex(2, orfRev), -1);
    assert.equal(getOrfCodonIndex(12, orfRev), -1);
    assert.equal(getOrfCodonIndex(11, orfRev), 0);
    assert.equal(getOrfCodonIndex(9, orfRev), 0);
    assert.equal(getOrfCodonIndex(8, orfRev), 1);
    assert.equal(getOrfCodonIndex(6, orfRev), 1);
    assert.equal(getOrfCodonIndex(5, orfRev), 2);
    assert.equal(getOrfCodonIndex(3, orfRev), 2);
  });
});

describe('v125 — Hotfix Estrutura 48%, Recentes Configurável & Atlas Vivo', () => {
  it('protein_structure_renderer.js remove o salto descontínuo de foldNative3 em p < 145 (~48%)', () => {
    const src = readText('assets/js/beta/protein_structure_renderer.js');
    assert.doesNotMatch(src, /p\s*<\s*145\s*\?\s*1\s*:\s*smoothstep/);
    assert.match(src, /const foldNative3 = forces\.foldedPct \/ 100;/);
  });

  it('histórico Recentes vem oculto por padrão (showRecentSeqs: false) e respeita configuração', () => {
    assert.equal(SETTINGS_DEFAULTS.showRecentSeqs, false);
    const editorSrc = readText('assets/js/beta/workbench/molecular_editor.js');
    assert.match(editorSrc, /proteinSynthesis\.showRecentSeqs/);
    const html = readText('beta.html');
    assert.match(html, /id="cfg-show-recent-seqs"/);
  });

  it('Atlas Cap. 3 usa fita molde autêntica com sítios GU·A·AG e PTC UAA na retenção intrônica', () => {
    const atlasSrc = readText('assets/js/beta/atlas_studio.js');
    assert.match(atlasSrc, /TACCACCATATTCATCGTGGACCTCATT/);
    const res = analyzeLocal('TACCACCATATTCATCGTGGACCTCATT');
    assert.ok(res.mrna.startsWith('AUGGUGGUAUAAGUAG'), `mRNA obtido: ${res.mrna}`);
    assert.ok(res.codons.some((c) => c.abbr === 'STOP' && c.codon === 'UAA'));
  });

  it('Atlas Cap. 1, 4, 6, 8, 10, 11 e CSS vertical do TOC atendem aos contratos científicos e visuais', () => {
    const dogmaSrc = readText('assets/js/beta/visuals_atlas_dogma.js');
    assert.match(dogmaSrc, /pareamento estrito \(sem wobble\)/);
    assert.match(dogmaSrc, /Nucleoide \(oriC\)/);
    assert.match(dogmaSrc, /data-atlas-mrna-base/);

    const genSrc = readText('assets/js/beta/visuals_atlas_genetics.js');
    assert.match(genSrc, /requestAnimationFrame\(tick\)/);
    assert.match(genSrc, /afetados superam portadores em/);

    const clinSrc = readText('assets/js/beta/visuals_atlas_clinical.js');
    assert.match(clinSrc, /isPgx:\s*true/);
    assert.match(clinSrc, /FENÓTIPO CPIC/);
    assert.match(clinSrc, /fmr1:\s*\{/);
    assert.match(clinSrc, /tab === 'imprinting'/);

    const html = readText('beta.html');
    assert.match(html, /AS 1,0–1,5/);
    assert.match(html, /data-clin-case="fmr1"/);
    assert.match(html, /data-atlas-reg="imprinting"/);
    assert.match(html, /data-jump-atlas="clinical"/);

    const css = readText('assets/style/beta/eval_pedagogy.css');
    assert.match(css, /\.atlas-toc-rail #atlas-chapter-tabs[\s\S]*?mask-image:\s*none;/);
  });
});
