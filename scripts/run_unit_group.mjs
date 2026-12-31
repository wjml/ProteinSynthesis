#!/usr/bin/env node
/**
 * scripts/run_unit_group.mjs
 * Executa subconjuntos tematicos de tests/unit/*.test.mjs em modo compacto (dot),
 * 100% cross-platform (sem depender de expansao de glob do shell no Windows).
 *
 * Uso: node scripts/run_unit_group.mjs <bio|3d|server|i18n|ui|context>
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const UNIT_DIR = path.join(ROOT, 'tests', 'unit');

export const GROUP_PATTERNS = {
  bio: /(bio_and_replication|bioinformatics_properties|scientific_engines_properties|v126_translation|v149_nextgen|v150_wave3|v152_synbio|v153_splicing)/i,
  '3d': /(three|v190_3d|v191_animation|v192_all_scenes|v180_view_mode)/i,
  server: /(security_hardening|server_contract_security|v131_|v132_|v133_|v134_|v135_|v136_|v137_|v138_|v139_|v143_perf)/i,
  i18n: /(i18n)/i,
  ui: /(series7|series8|v122_|v123_|v124_|v125_|v127_|v128_|v129_|v130_|v140_|v148_|v154_|v155_|v156_|v157_|v158_|v159_|v175_|v176_|v177_|v178_|v179_)/i,
  context: /(context_and_hooks)/i
};

export function resolveGroupFiles(group, root = ROOT) {
  const re = GROUP_PATTERNS[group];
  if (!re) return null;
  const dir = path.join(root, 'tests', 'unit');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.test.mjs') && re.test(f))
    .sort()
    .map((f) => path.join('tests', 'unit', f));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const group = process.argv[2];
  if (!group || !GROUP_PATTERNS[group]) {
    console.error(`Grupo invalido. Use um de: ${Object.keys(GROUP_PATTERNS).join(', ')}`);
    process.exit(1);
  }
  const files = resolveGroupFiles(group);
  if (!files.length) {
    console.error(`Nenhum teste encontrado para o grupo "${group}".`);
    process.exit(1);
  }
  console.log(`[unit:${group}] Executando ${files.length} arquivo(s) de teste...`);
  const res = spawnSync(process.execPath, ['--test', '--test-reporter=dot', ...files], {
    cwd: ROOT,
    stdio: 'inherit'
  });
  process.exit(res.status ?? 1);
}
