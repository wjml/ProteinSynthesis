#!/usr/bin/env node
/**
 * scripts/log_release.mjs
 * Consolida metricas reais (sw.js, git log, manifest.json de QA Visual e
 * run_manifest.json do Playwright) para eliminar transcricao manual em docs/logs/v<N>.md.
 *
 * Uso:
 *   node scripts/log_release.mjs         # relatorio compacto e checagem de divergencias
 *   node scripts/log_release.mjs --init  # cria docs/logs/v<N>.md pre-preenchido se nao existir
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  countLines,
  detectSwVersion,
  parseIndexTopVersion,
  parseProjectStateVersion
} from './lib/context_utils.mjs';

const ROOT = process.cwd();
const INIT_MODE = process.argv.includes('--init');

function readJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function getVersionCommits(ver) {
  try {
    const out = execFileSync(
      'git',
      ['log', `--grep=: ${ver} -`, '--pretty=format:%h %s', '-n', '30'],
      { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    return out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

const ver = detectSwVersion(ROOT);
const stateVer = parseProjectStateVersion(ROOT);
const indexVer = parseIndexTopVersion(ROOT);
const logPath = path.join(ROOT, 'docs', 'logs', `${ver}.md`);
const qaManifest = readJson(path.join(ROOT, 'docs', 'logs', 'evidence', ver, 'manifest.json'));
const pwManifest = readJson(path.join(ROOT, 'docs', 'logs', 'evidence', ver, 'playwright', 'run_manifest.json'));
const commits = getVersionCommits(ver);

const agentsLines = countLines(path.join(ROOT, 'AGENTS.md'));
const stateLines = countLines(path.join(ROOT, 'docs', 'PROJECT_STATE.md'));
const logLines = countLines(logPath);

if (INIT_MODE) {
  if (fs.existsSync(logPath)) {
    console.log(`[logs:sync] ${path.relative(ROOT, logPath)} ja existe (${logLines} linhas). Nenhuma sobrescrita feita.`);
  } else {
    const today = new Date().toISOString().slice(0, 10);
    const hashes = commits.map((c) => `\`${c.split(' ')[0]}\``).join(', ') || '`<hash>`';
    const pwSummary = pwManifest?.summary
      ? `**${pwManifest.summary.totalTests} testes executados** (\`${pwManifest.summary.passed}\` aprovados, \`${pwManifest.summary.failed}\` falhos) | **${pwManifest.summary.totalScreenshots} screenshots arquivados automaticamente**.`
      : 'Execucao Playwright ainda nao arquivada para esta versao.';
    const qaHeader = qaManifest?.summary
      ? `Manifesto consolidado: [manifest.json](evidence/${ver}/manifest.json) (**${qaManifest.summary.modules} modulos · ${qaManifest.summary.totalSheets} folhas · ${qaManifest.summary.totalCapturedFrames} quadros · ${qaManifest.summary.runtimeErrors} erros · ${qaManifest.summary.totalSvgNaN} NaN · ${qaManifest.summary.totalHudClipped} hudClip · ${qaManifest.summary.totalFrozen} frozen**).`
      : `> Preencher quando houver alteracao visual, de animacao, estudio, lab ou Atlas (manifesto em [manifest.json](evidence/${ver}/manifest.json)).`;

    const qaRows = (qaManifest?.modules || []).map((m, i) => {
      const num = String(i + 1).padStart(2, '0');
      const f56 = m.files?.['5x6'] ? `[5x6](evidence/${ver}/${m.files['5x6']})` : '—';
      const f33 = m.files?.['3x3'] ? `[3x3](evidence/${ver}/${m.files['3x3']})` : '—';
      const f22 = m.files?.['2x2'] ? `[2x2](evidence/${ver}/${m.files['2x2']})` : '—';
      const d = (m.minDiffPct !== null && m.maxDiffPct !== null)
        ? `${Number(m.minDiffPct).toFixed(1)}-${Number(m.maxDiffPct).toFixed(1)}%`
        : '—';
      return `| ${num} | ${m.title.replace(/^\d+\s+/, '')} | ${f56} | ${f33} | ${f22} | ${d} | Pendente | |`;
    });

    const body = [
      `# Log de Versao — ${ver}`,
      '',
      '> **Orcamento:** `<= 140` linhas. Aplicavel a **qualquer tipo de mudanca** (`feat`, `fix`, `ui`, `backend`, `perf`, `i18n`, `security`, `refactor`, `test`, `chore`, `docs`).',
      '',
      '## 1. Metadados',
      '',
      `- **Versao \`sw.js\`:** \`${ver}\` | **Data:** \`${today}\``,
      '- **Categorias:** `<feat | fix | ui | backend | perf | i18n | security | refactor | test | chore | docs>`',
      '- **Modulos/Tags:** `<tag1, tag2>`',
      `- **Commits:** ${hashes}`,
      '- **Portoes:** `build:fast` OK | `verify:quiet` OK | `i18n:audit` OK',
      '',
      '## 2. Alteracoes e Decisoes Tecnicas',
      '',
      '- **[categoria] Area:** resumo objetivo (`caminho/do/arquivo`).',
      '',
      '## 3. Causas-Raiz Resolvidas',
      '',
      '- **Sintoma:** descricao curta -> **Causa:** motivo raiz -> **Correcao:** mudanca -> **Blindagem:** teste/invariante.',
      '',
      `## 4. Prints Automaticos da Suite Playwright (\`evidence/${ver}/playwright/\`)`,
      '',
      `- Manifesto: [run_manifest.json](evidence/${ver}/playwright/run_manifest.json)`,
      `- Resumo: ${pwSummary}`,
      '',
      `## 5. Matriz de QA Visual 3 Camadas (\`2x2\` + \`3x3\` + \`5x6\` — \`evidence/${ver}/\`)`,
      '',
      qaHeader,
      '',
      '| # | Modulo | `5x6` (30f) | `3x3` (9f) | `2x2` (4f HD) | `Δ%` | Veredito IA | Notas |',
      '| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |',
      ...(qaRows.length ? qaRows : ['| 01 | *(nenhum modulo capturado)* | — | — | — | — | N/A | |']),
      '',
      '## 6. Evolucao de Skills, Regras e Otimizacao de Tokens',
      '',
      '- Sem alteracoes nesta rodada.',
      '',
      '## 7. Pendencias / Proximos Passos',
      '',
      '- Nenhum item critico pendente.',
      ''
    ].join('\n');

    fs.writeFileSync(logPath, body, 'utf8');
    console.log(`[logs:sync] Criado ${path.relative(ROOT, logPath)} (${countLines(logPath)} linhas).`);
  }
}

console.log(`[logs:sync] sw.js=${ver} | PROJECT_STATE=${stateVer || 'missing'} (${stateLines}/95L) | INDEX=${indexVer || 'missing'} | AGENTS=${agentsLines}/45L | log=${fs.existsSync(logPath) ? `${logLines}/140L` : 'MISSING'}`);
console.log(`[logs:sync] Commits em ${ver}: ${commits.length} (${commits.slice(0, 6).map((c) => c.split(' ')[0]).join(', ') || 'nenhum'})`);

if (pwManifest?.summary) {
  const s = pwManifest.summary;
  console.log(`[logs:sync] Playwright: ${s.passed}/${s.totalTests} aprovados (${s.failed} falhos) | ${s.totalScreenshots} prints`);
} else {
  console.log('[logs:sync] Playwright: sem run_manifest.json para esta versao.');
}

if (qaManifest?.summary) {
  const s = qaManifest.summary;
  console.log(`[logs:sync] QA Visual: ${s.modules} modulos | ${s.totalSheets} folhas | ${s.totalCapturedFrames} quadros | err=${s.runtimeErrors}/${s.httpErrors} | NaN=${s.totalSvgNaN} | hudClip=${s.totalHudClipped} | blank=${s.totalBlank} | frozen=${s.totalFrozen}`);
  if (s.modules < 20) {
    console.log(`[logs:sync WARN] manifest.json possui ${s.modules}/20 modulos (execucao parcial ou modulo faltando).`);
  }
  if (s.totalFrozen > 0) {
    const frozenIds = (qaManifest.modules || []).filter((m) => m.frozenFrames > 0).map((m) => `${m.id}(${m.frozenFrames})`);
    console.log(`[logs:sync WARN] Quadros congelados detectados em: ${frozenIds.join(', ')}`);
  }
} else {
  console.log('[logs:sync] QA Visual: sem manifest.json para esta versao.');
}

if (stateVer !== ver || indexVer !== ver) {
  console.log(`[logs:sync WARN] Drift de versao detectado: sw=${ver}, PROJECT_STATE=${stateVer}, INDEX=${indexVer}`);
}
