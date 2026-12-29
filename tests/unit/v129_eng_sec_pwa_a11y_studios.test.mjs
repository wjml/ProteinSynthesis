/**
 * tests/unit/v129_eng_sec_pwa_a11y_studios.test.mjs
 * Testes de regressão da v129:
 * - Toggles lado a lado em linha única nos 3 estúdios + legenda da Replicação aberta por padrão + limpeza CSS duplicado
 * - csvSafeCell() contra CSV Formula Injection em todos os exportadores CSV
 * - Hardening de importação JSON (2 MB + allowlist + sanitização) + radiogroup de temas com setas/roving tabindex
 * - Hardening de server.js (CSP case-insensitive, worker-src/form-action, COOP/CORP, HSTS condicional, Retry-After, teto de compressão)
 * - PWA sw.js v129 (SKIP_WAITING explícito + warmup em lotes), manifest.json e ícone film em icons.js
 * - Performance (rAF zero-CPU em oculto/pausado, Worker latest-only, SVG color-mix/var aninhado) e A11y Staff
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { csvSafeCell } from '../../assets/js/beta/core/dom_utils.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('v129 — Toggles dos estúdios em linha única, legenda aberta por padrão e CSS sem duplicações', () => {
  const html = read('beta.html');
  assert.match(html, /<details class="repl-legend-details" id="repl-legend-details" open>/, 'Legenda visual da Replicação deve iniciar aberta');
  assert.match(html, /id="repl-checkpoint-toggle">\s*<span>Checkpoint<\/span>/, 'Rótulo do Checkpoint na Replicação deve ser conciso');
  assert.match(html, /id="tx-surgeon-toggle">\s*<span>Modo Cirurgião<\/span>/, 'Rótulo do Modo Cirurgião na Transcrição deve ser conciso');
  assert.match(html, /id="tx-alt-splice-toggle">\s*<span>Splicing Alt\.<\/span>/, 'Rótulo do Splicing Alt. na Transcrição deve ser conciso');
  assert.match(html, /id="ribo-polysome-toggle">\s*<span>Polissomo<\/span>/, 'Rótulo do Polissomo na Tradução deve ser conciso');

  const studiosCss = read('assets/style/beta/studios.css');
  assert.match(studiosCss, /\.studio-side-panel \.repl-side-toggles\s*\{[^}]*flex-direction:\s*row/, '.repl-side-toggles deve dispor os toggles na mesma linha');
  assert.ok(!studiosCss.includes('.repl-legend-summary'), 'studios.css não deve duplicar .repl-legend-summary');
  assert.ok(!studiosCss.includes('.dogma-svg-hit'), 'studios.css não deve duplicar .dogma-svg-hit');

  const labsCss = read('assets/style/beta/labs.css');
  assert.ok(!labsCss.includes('.crispr-donor-row'), 'labs.css não deve duplicar .crispr-donor-row');

  const topbarCss = read('assets/style/beta/topbar.css');
  assert.match(topbarCss, /body\.projector-mode \.beta-toast\s*\{[^}]*bottom:\s*76px/, 'Toast em Modo Projetor deve deslocar para bottom: 76px');
});

test('v129 — csvSafeCell neutraliza fórmulas e é usado em todos os exportadores CSV', () => {
  assert.equal(csvSafeCell('=CMD()'), `"'=CMD()"`);
  assert.equal(csvSafeCell('+1+1'), `"'+1+1"`);
  assert.equal(csvSafeCell('-2'), `"'-2"`);
  assert.equal(csvSafeCell('@SUM(A1)'), `"'@SUM(A1)"`);
  assert.equal(csvSafeCell('\tfoo'), `"'\tfoo"`);
  assert.equal(csvSafeCell('A"B\nC'), '"A""B C"');
  assert.equal(csvSafeCell('BRCA1'), '"BRCA1"');

  for (const rel of [
    'assets/js/beta/advanced_genomics_studio.js',
    'assets/js/beta/workbench/molecular_controller.js',
    'assets/js/beta/research_studio.js',
    'assets/js/beta/pedagogy_engines.js'
  ]) {
    const src = read(rel);
    assert.match(src, /\bcsvSafeCell\b/, `${rel} deve usar csvSafeCell compartilhado`);
  }
});

test('v129 — Hardening de backup JSON, radiogroup de temas e server.js', () => {
  const settings = read('assets/js/beta/settings_modal.js');
  assert.match(settings, /MAX_BACKUP_BYTES\s*=\s*2 \* 1024 \* 1024/, 'Backup JSON deve impor limite de 2 MB');
  assert.match(settings, /ALLOWED_BACKUP_PREF_KEYS/, 'Backup JSON deve validar chaves contra allowlist');
  assert.match(settings, /\.settings-theme-cards'\)\?\.addEventListener\('keydown'/, 'Radiogroup de temas deve suportar navegação por teclado');
  assert.equal((settings.match(/dialog\.addEventListener\('close'/g) || []).length, 1, 'Sem listener close duplicado em settings_modal.js');

  const server = read('server.js') + '\n' + read('src/server/security.js') + '\n' + read('src/server/env.js');
  assert.match(server, /req\.path\.toLowerCase\(\)/, 'Seleção de CSP deve normalizar caminho em lowercase');
  assert.match(server, /worker-src 'self'/, 'BETA_CSP deve declarar worker-src self');
  assert.match(server, /form-action 'self'/, 'CSP deve declarar form-action self');
  assert.match(server, /Cross-Origin-Opener-Policy/, 'server.js deve enviar COOP');
  assert.match(server, /Cross-Origin-Resource-Policy/, 'server.js deve enviar CORP');
  assert.match(server, /Strict-Transport-Security/, 'server.js deve enviar HSTS condicional');
  assert.match(server, /Retry-After/, '429 deve enviar header Retry-After');
  assert.match(server, /MAX_BUFFER_BYTES/, 'Compressão deve impor teto de buffer');
});

test('v129 — PWA sw.js v129, manifest.json, ícones e performance/A11y Staff', () => {
  const sw = read('sw.js');
  const swVer = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(swVer >= 169, `sw.js deve estar em >= v169, obteve v${swVer}`);
  assert.match(sw, /event\.data\.type === 'SKIP_WAITING'/, 'sw.js deve aceitar SKIP_WAITING via postMessage');
  assert.match(sw, /warmupLazyAssets/, 'sw.js deve aquecer lazy assets em lotes throttled');
  const installBlock = sw.match(/addEventListener\('install'[\s\S]*?\}\);/)?.[0] || '';
  assert.ok(!installBlock.includes('skipWaiting'), 'install não deve chamar skipWaiting() automaticamente');

  const manifest = JSON.parse(read('manifest.json'));
  assert.equal(manifest.id, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.lang, 'pt-BR');

  const icons = read('assets/js/beta/icons.js');
  assert.match(icons, /\bfilm:/, 'icons.js deve definir o ícone film');

  assert.match(read('assets/js/beta/visuals_atlas.js'), /visibilitychange/, 'visuals_atlas.js deve pausar rAF em visibilitychange');
  assert.match(read('assets/js/beta/visuals_atlas_genetics.js'), /visibilitychange/, 'visuals_atlas_genetics.js deve pausar rAF em visibilitychange');
  assert.match(read('assets/js/beta/bio.js'), /queuedJob/, 'bio.js deve usar política latest-only no Worker');
  assert.match(read('assets/js/beta/core/svg_export.js'), /resolveColorMixInSvg/, 'svg_export.js deve resolver color-mix em exportação standalone');

  assert.match(read('assets/js/beta/atlas_studio.js'), /bindTtsButton\(/, 'atlas_studio.js deve usar bindTtsButton');
  assert.match(read('assets/js/beta/guides_hub.js'), /bindAccessibleTablist\(/, 'guides_hub.js deve usar bindAccessibleTablist');
  assert.match(read('assets/js/beta/core/projector.js'), /el\.inert = true/, 'Cortina de Gabarito deve aplicar inert');
  assert.match(read('assets/js/beta/tour_engine.js'), /prevFocusEl/, 'Tour Guiado deve salvar e restaurar foco');

  const appJs = read('assets/js/beta/app.js');
  assert.match(appJs, /triggerByDialog/, 'app.js deve manter mapa de triggers por dialog');
  assert.match(appJs, /bootParams\.get\('dna'\)/, 'app.js deve aceitar alias ?dna=');
  assert.match(appJs, /SKIP_WAITING/, 'app.js deve acionar SKIP_WAITING no botão Recarregar');
});
