/**
 * tests/unit/v122_hotfix_p0.test.mjs
 * Testes de regressão da v122 (Hotfix P0 Transversal):
 * - shuffleCheckpointOptions preserva question/explain
 * - Drag-and-drop FASTA usa parsed.sequence e limite 50000
 * - router.js sincroniza .beta-view.active, emite beta:settings-changed { layer } e protege Mendel
 * - Boot não-bloqueante em Lie-Fi (timeout em fetchDiseases + FALLBACK_DISEASES síncrono)
 * - #cfg-hydro-window alinhado (1/9/19) e reset sincronizado
 * - Tour Interativo salva e restaura sequência do usuário
 * - Blindagem #wb-coding-mode / #wb-genetic-code em basic + limpeza de ribosomeOverride
 * - Contraste WCAG AA (>= 4.5:1) em tokens.css + --base-*-ink em .cb-safe + 5 ícones em icons.js
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { shuffleCheckpointOptions } from '../../assets/js/beta/core/dom_utils.js';

const read = (p) => fs.readFileSync(p, 'utf8');

function contrastRatio(hexA, hexB) {
  const lum = (h) => {
    const s = h.replace('#', '');
    const [r, g, b] = [0, 2, 4].map((i) => {
      const c = parseInt(s.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const la = lum(hexA);
  const lb = lum(hexB);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

test('v122 - shuffleCheckpointOptions preserva question, explain e metadados originais', () => {
  const orig = {
    question: 'Qual enzima remove superenrolamento positivo?',
    options: ['Topoisomerase', 'Ligase', 'Primase', 'Telomerase'],
    correct: 0,
    explain: 'Topoisomerase I/II relaxa a torção à frente da forquilha.',
    layer: 'intermediate'
  };
  const res = shuffleCheckpointOptions(orig);
  assert.equal(res.question, orig.question);
  assert.equal(res.explain, orig.explain);
  assert.equal(res.layer, orig.layer);
  assert.equal(res.options[res.correct], 'Topoisomerase');
  assert.equal(res.options.length, 4);
});

test('v122 - Drop FASTA, router (.active + {layer} + Mendel), Lie-Fi, Hidropatia, Tour e Coding Mode', () => {
  const editor = read('assets/js/beta/workbench/molecular_editor.js');
  assert.ok(editor.includes('parsed.sequence'), 'Drop FASTA deve ler parsed.sequence');
  assert.ok(!editor.includes('parsed.dna'), 'Drop FASTA não deve ler parsed.dna inexistente');
  assert.ok(editor.includes('.slice(0, 50000)'), 'Drop FASTA deve respeitar teto de 50000 nt');

  const router = read('assets/js/beta/core/router.js');
  assert.ok(router.includes("el.classList.remove('active')"), 'cleanupInactiveViews deve remover .active');
  assert.ok(router.includes("targetEl.classList.add('active')"), 'setMode deve adicionar .active');
  assert.ok(router.includes("new CustomEvent('beta:settings-changed', { detail: { layer } })"), 'setLayer deve emitir beta:settings-changed');
  assert.ok(router.includes('#mendel-mode-tabs'), 'setLayer deve proteger sub-abas órfãs de Mendel');

  const bio = read('assets/js/beta/bio.js');
  assert.ok(bio.includes('AbortController') && bio.includes('clearTimeout'), 'fetchDiseases deve ter timeout contra Lie-Fi');

  const mol = read('assets/js/beta/workbench/molecular_controller.js');
  assert.ok(!mol.includes('state.diseases = await fetchDiseases()'), 'Boot não deve bloquear em await fetchDiseases()');
  assert.ok(mol.includes('writeTemplateToInput'), 'Carregadores molde 3\'->5\' devem passar por writeTemplateToInput');
  assert.ok(mol.includes("const isBasicLayer = document.body?.getAttribute('data-layer') === 'basic'"), 'refreshWorkbench deve isolar codingMode/geneticCode na camada básica');

  const html = read('beta.html');
  const cfgHydro = html.slice(html.indexOf('id="cfg-hydro-window"'), html.indexOf('id="cfg-hydro-window"') + 320);
  assert.ok(cfgHydro.includes('value="1"') && cfgHydro.includes('value="9"') && cfgHydro.includes('value="19"'), '#cfg-hydro-window deve oferecer 1, 9 e 19');
  assert.ok(!cfgHydro.includes('value="3"') && !cfgHydro.includes('value="7"'), '#cfg-hydro-window não deve ter opções incompatíveis 3/5/7');

  const settings = read('assets/js/beta/settings_modal.js') + '\n' + read('assets/js/beta/core/app_prefs.js');
  assert.ok(settings.includes('[1, 9, 19].includes(hwNum)'), 'getAppSettings deve validar [1, 9, 19]');

  const tour = read('assets/js/beta/tour_engine.js');
  assert.ok(tour.includes('savedWorkbench') && tour.includes('restore = true'), 'Tour deve salvar e restaurar a sequência do usuário');

  const app = read('assets/js/beta/app.js');
  assert.ok(!app.includes('if (e.isTrusted) state.ribosomeOverride = null'), 'Clique em #wb-ribosome-btn deve sempre limpar ribosomeOverride');
});

test('v122 - Contraste WCAG AA (>= 4.5:1) em tokens.css, .cb-safe completo e 5 ícones em icons.js', () => {
  const tokens = read('assets/style/beta/tokens.css');
  const darkBlock = tokens.slice(tokens.indexOf('body.dark-theme {'), tokens.indexOf('body[data-theme-family="dracula"]'));
  for (const tok of ['--on-base-a: #0d1117', '--on-base-c: #0d1117', '--on-base-g: #0d1117', '--on-base-u: #0d1117']) {
    assert.ok(darkBlock.includes(tok), `body.dark-theme deve declarar ${tok}`);
  }
  const cbLight = tokens.slice(tokens.indexOf('body.cb-safe,'), tokens.indexOf('body.dark-theme.cb-safe,'));
  const cbDark = tokens.slice(tokens.indexOf('body.dark-theme.cb-safe,'));
  for (const k of ['--base-a-ink:', '--base-t-ink:', '--base-c-ink:', '--base-g-ink:', '--badge-apolar-fg:']) {
    assert.ok(cbLight.includes(k), `.cb-safe claro deve definir ${k}`);
    assert.ok(cbDark.includes(k), `.cb-safe escuro deve definir ${k}`);
  }
  assert.ok(cbDark.includes('--on-base-g: #0d1117'), 'dark.cb-safe deve usar #0d1117 sobre --base-g (#d55e00)');

  // Verificação matemática WCAG 2.1 (>= 4.5:1)
  const checks = [
    ['dark base-a', '#3b82f6', '#0d1117'],
    ['dark base-c', '#2ea043', '#0d1117'],
    ['dark base-g', '#ef5350', '#0d1117'],
    ['dark base-u', '#a371f7', '#0d1117'],
    ['dark.cb-safe base-g', '#d55e00', '#0d1117'],
    ['dracula light strand-lead', '#0369a1', '#ffffff']
  ];
  for (const [name, fg, bg] of checks) {
    const cr = contrastRatio(fg, bg);
    assert.ok(cr >= 4.5, `${name} deve atingir WCAG AA >= 4.5:1 (obtido ${cr.toFixed(2)}:1)`);
  }

  const icons = read('assets/js/beta/icons.js');
  for (const name of ["'balance-scale':", "'file-csv':", "'info-circle':", 'upload:', 'video:']) {
    assert.ok(icons.includes(name), `icons.js deve declarar o ícone ${name}`);
  }
});
