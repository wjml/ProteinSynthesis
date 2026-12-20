import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  isCodonBoundary,
  resolveEffectiveOrf,
  sliceWindowProtein
} from '../../assets/js/beta/workbench/molecular_tracks.js';
import { SETTINGS_DEFAULTS } from '../../assets/js/beta/settings_modal.js';
import { analyzeLocal } from '../../assets/js/beta/bio.js';

const ROOT = path.resolve(process.cwd());
const readText = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('v126 — Modo Ribossomal (AUG) vs. Fragmento Livre & Trincas por Frame', () => {
  it('resolveEffectiveOrf detecta quadro +1 em sequência iniciada por AUG e quadro deslocado (+3) em prefixo pré-início', () => {
    const seq1 = analyzeLocal('TACCACGTGGACCTCATT');
    const orf1 = resolveEffectiveOrf(seq1, null, 'ribosomal', false);
    assert.ok(orf1 && orf1.hasOrf);
    assert.equal(orf1.frame, '+1');
    assert.equal(orf1.fwdStart, 0);

    // Prefixo de 2 nt ('AA') antes de TAC (AUG) -> quadro +3 auto-detectado com fwdStart=2
    const seqShift = analyzeLocal('AATACCACGTGGACCTCATT');
    const orfShift = resolveEffectiveOrf(seqShift, null, 'ribosomal', false);
    assert.ok(orfShift && orfShift.hasOrf && orfShift.autoDetected);
    assert.equal(orfShift.frame, '+3');
    assert.equal(orfShift.offset, 2);
    assert.equal(orfShift.fwdStart, 2);

    // Espaçamento de trincas acompanha o frame deslocado: quebra em 1 (AA | TAC | CAC)
    assert.equal(isCodonBoundary(0, 20, orfShift, 0, 20), false);
    assert.equal(isCodonBoundary(1, 20, orfShift, 0, 20), true);
    assert.equal(isCodonBoundary(4, 20, orfShift, 0, 20), true);
  });

  it('resolveEffectiveOrf retorna noStartCodon (0 aa) no modo ribosomal sem AUG e null no modo fragment', () => {
    const noAug = analyzeLocal('CACGTGGACCTG'); // mRNA: GUGCACCUGGAC (sem AUG)
    const ribo = resolveEffectiveOrf(noAug, null, 'ribosomal', false);
    assert.equal(ribo.hasOrf, false);
    assert.equal(ribo.noStartCodon, true);
    assert.deepEqual(ribo.protein, []);

    const frag = resolveEffectiveOrf(noAug, null, 'fragment', false);
    assert.equal(frag, null);
  });

  it('sliceWindowProtein fatia proteína corretamente em janelas >360 nt para ORF forward com fwdStart e reversa', () => {
    const fakeProt = Array.from({ length: 150 }, (_, i) => ({ position: i + 1, abbr: 'ALA' }));
    const orfFwd = { hasOrf: true, isReverse: false, fwdStart: 12, fwdEnd: 462 };
    const winFwd = sliceWindowProtein(fakeProt, orfFwd, 360, 720, true);
    assert.equal(winFwd[0].position, 117); // 12 + 116*3 = 360

    const orfRev = { hasOrf: true, isReverse: true, fwdStart: 0, fwdEnd: 450 };
    const winRev = sliceWindowProtein(fakeProt, orfRev, 360, 720, true);
    assert.equal(winRev[0].position, 1); // 450 - 0*3 = 450 (dentro de [360, 720])
    assert.equal(winRev[winRev.length - 1].position, 30); // 450 - 29*3 = 363
  });
});

describe('v126 — Configuração & Fechamento de Pendências v122–v125', () => {
  it('SETTINGS_DEFAULTS define translationMode=ribosomal e beta.html expõe controles e pills de DNA ativo', () => {
    assert.equal(SETTINGS_DEFAULTS.translationMode, 'ribosomal');
    const html = readText('beta.html');
    assert.match(html, /id="cfg-translation-mode"/);
    assert.match(html, /id="wb-translation-mode-btn"/);
    assert.match(html, /id="wb-basic-reopen-tour-btn"/);
    assert.match(html, /id="crispr-seq-ctx"/);
    assert.match(html, /id="res-seq-ctx"/);
    ['codon', 'hbs', 'exon', 'intron', 'trna', 'nmd'].forEach((term) => {
      assert.match(html, new RegExp(`data-glossary="${term}"`), `Faltou data-glossary="${term}"`);
    });
  });

  it('atlas_studio.js usa seletores reais #reg-mode-tabs/operon e #clin-mode-tabs/ngs e simplifica Splicing no modo basic', () => {
    const atlasSrc = readText('assets/js/beta/atlas_studio.js');
    assert.match(atlasSrc, /#reg-mode-tabs \[data-reg-tab="\$\{sub\}"\]/);
    assert.match(atlasSrc, /lac:\s*'operon'/);
    assert.match(atlasSrc, /#clin-mode-tabs \[data-clin-tab="\$\{sub\}"\]/);
    assert.match(atlasSrc, /artifact:\s*'ngs'/);
    assert.match(atlasSrc, /Recorte de Íntrons:/);
  });
});
