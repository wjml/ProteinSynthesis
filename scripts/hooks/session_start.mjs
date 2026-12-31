#!/usr/bin/env node
/**
 * scripts/hooks/session_start.mjs
 * Antigravity SessionStart hook: injeta resumo compacto de cold-start (~300 tokens)
 * com versao sw.js, drift, git status/commits recentes e docs/HANDOFF.md se ativo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  detectSwVersion,
  parseIndexTopVersion,
  parseProjectStateVersion
} from '../lib/context_utils.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(SCRIPT_DIR, '..', '..');

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function runGit(root, args) {
  try {
    return execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      timeout: 2000,
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
  } catch {
    return '';
  }
}

function main() {
  let input = {};
  try {
    const raw = readStdin();
    if (raw.trim()) input = JSON.parse(raw);
  } catch {}

  const root = (input.cwd && fs.existsSync(path.join(input.cwd, 'sw.js')))
    ? input.cwd
    : DEFAULT_ROOT;

  const lines = ['[ProteinSynthesis 3.0 — Cold-Start Snapshot]'];

  try {
    const swVer = detectSwVersion(root);
    const stateVer = parseProjectStateVersion(root);
    const indexVer = parseIndexTopVersion(root);
    const drift = [];
    if (stateVer !== swVer) drift.push(`PROJECT_STATE=${stateVer || 'missing'}`);
    if (indexVer !== swVer) drift.push(`INDEX=${indexVer || 'missing'}`);
    if (!fs.existsSync(path.join(root, 'docs', 'logs', `${swVer}.md`))) drift.push(`log=${swVer}.md missing`);
    lines.push(`Versao sw.js: ${swVer}${drift.length ? ` | DRIFT: ${drift.join(', ')}` : ' (docs sincronizados)'}`);
  } catch (err) {
    lines.push(`Versao sw.js: erro (${err.message})`);
  }

  const statusRaw = runGit(root, ['status', '--short']);
  if (statusRaw) {
    const statusLines = statusRaw.split(/\r?\n/).filter(Boolean);
    const shown = statusLines.slice(0, 10).join(' | ');
    const more = statusLines.length > 10 ? ` (+${statusLines.length - 10})` : '';
    lines.push(`Git dirty (${statusLines.length}): ${shown}${more}`);
  } else {
    lines.push('Git status: limpo');
  }

  const commitsRaw = runGit(root, ['log', '-n', '5', '--oneline']);
  if (commitsRaw) {
    lines.push('Ultimos commits:');
    for (const c of commitsRaw.split(/\r?\n/).slice(0, 5)) {
      lines.push(`  ${c}`);
    }
  }

  const pointers = [
    'docs/PROJECT_STATE.md',
    fs.existsSync(path.join(root, 'docs', 'CODE_INDEX.md')) ? 'docs/CODE_INDEX.md' : null,
    fs.existsSync(path.join(root, 'docs', 'PITFALLS.md')) ? 'docs/PITFALLS.md' : null
  ].filter(Boolean);
  lines.push(`Contexto progressivo: ${pointers.join(' | ')} | Comandos rapidos: npm run verify:quiet, npm run logs:sync`);

  const handoffPath = path.join(root, 'docs', 'HANDOFF.md');
  if (fs.existsSync(handoffPath)) {
    const handoff = fs.readFileSync(handoffPath, 'utf8').trim();
    if (handoff) {
      const hLines = handoff.split(/\r?\n/).slice(0, 35);
      lines.push('--- HANDOFF ATIVO (docs/HANDOFF.md) ---');
      lines.push(...hLines);
    }
  }

  const message = lines.join('\n').slice(0, 3200);
  process.stdout.write(JSON.stringify({
    injectSteps: [
      {
        systemMessage: {
          systemMessage: message
        }
      }
    ]
  }));
}

try {
  main();
} catch {
  process.stdout.write('{}');
}
