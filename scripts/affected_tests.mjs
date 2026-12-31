#!/usr/bin/env node
/**
 * scripts/affected_tests.mjs
 * Analisa git status/diff e executa apenas os grupos unitarios impactados,
 * sugerindo tambem o comando cirurgico de qa:visual quando houver impacto visual.
 *
 * Uso:
 *   node scripts/affected_tests.mjs            # executa testes impactados
 *   node scripts/affected_tests.mjs --dry-run  # apenas imprime plano de execucao
 */
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { resolveGroupFiles } from './run_unit_group.mjs';

const ROOT = process.cwd();
const DRY_RUN = process.argv.includes('--dry-run');

function getChangedFiles() {
  try {
    const out = execFileSync('git', ['status', '--porcelain'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
    return out
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => line.slice(3).trim().replace(/^"|"$/g, '').replace(/\\/g, '/'));
  } catch {
    return [];
  }
}

const changed = getChangedFiles();
const groups = new Set();
const qaSuites = new Set();

for (const f of changed) {
  if (/^assets\/js\/beta\/three\//.test(f)) { groups.add('3d'); qaSuites.add('3d'); }
  else if (/^assets\/js\/shared\/|^assets\/js\/beta\/bio/.test(f)) { groups.add('bio'); }
  else if (/^assets\/i18n\/|^src\/i18n\/|i18n/.test(f)) { groups.add('i18n'); }
  else if (/^server\.js$|^src\/|^scripts\/build_prod\.mjs$/.test(f)) { groups.add('server'); }
  else if (/^assets\/js\/beta\/(atlas|visuals_atlas)/.test(f)) { groups.add('ui'); qaSuites.add('atlas'); }
  else if (/^assets\/js\/beta\/(workbench|advanced_genomics|labs)/.test(f)) { groups.add('ui'); qaSuites.add('labs'); }
  else if (/^assets\/js\/beta\/.*renderer|^assets\/style\/beta\//.test(f)) { groups.add('ui'); qaSuites.add('2d'); }
  else if (/^assets\/js\/beta\/|^beta\.html$|^sw\.js$/.test(f)) { groups.add('ui'); }
  else if (/^\.agents\/|^AGENTS\.md$|^docs\/|^scripts\/(hooks|lib|gen_|log_release|prune_evidence|lint_and_check|affected_tests|run_unit_group)/.test(f)) {
    groups.add('context');
  } else if (/^tests\/unit\/.*\.test\.mjs$/.test(f)) {
    groups.add(`file:${f}`);
  }
}

const testFiles = new Set();
for (const g of groups) {
  if (g.startsWith('file:')) {
    testFiles.add(g.slice(5));
  } else {
    for (const tf of resolveGroupFiles(g, ROOT) || []) testFiles.add(tf);
  }
}

const sortedFiles = [...testFiles].sort();
const groupLabels = [...groups].filter((g) => !g.startsWith('file:'));

console.log(`[affected] Arquivos alterados: ${changed.length} | Grupos: ${groupLabels.join(', ') || '(nenhum)'} | Arquivos de teste: ${sortedFiles.length}`);
if (qaSuites.size) {
  console.log(`[affected] Sugestao QA Visual: ${[...qaSuites].map((s) => `npm run qa:visual -- --suite ${s}`).join(' | ')}`);
}

if (DRY_RUN || sortedFiles.length === 0) {
  if (sortedFiles.length === 0) {
    console.log('[affected] Nenhum teste especifico mapeado (rode npm run verify:quiet para validacao geral).');
  }
  process.exit(0);
}

const res = spawnSync(process.execPath, ['--test', '--test-reporter=dot', ...sortedFiles], {
  cwd: ROOT,
  stdio: 'inherit'
});
process.exit(res.status ?? 1);
