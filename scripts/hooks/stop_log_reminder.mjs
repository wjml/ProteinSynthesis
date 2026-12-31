#!/usr/bin/env node
/**
 * scripts/hooks/stop_log_reminder.mjs
 * Antigravity Stop hook: apenas quando sw.js foi alterado no working tree E
 * existe drift com docs/PROJECT_STATE.md, docs/logs/INDEX.md ou docs/logs/v<N>.md,
 * solicita atualizacao unica (guardada por continuationActive para nunca entrar em loop).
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

function main() {
  let input = {};
  try {
    const raw = readStdin();
    if (raw.trim()) input = JSON.parse(raw);
  } catch {}

  if (input.continuationActive === true) {
    process.stdout.write('{}');
    return;
  }
  if (input.terminationReason && input.terminationReason !== 'NO_TOOL_CALL') {
    process.stdout.write('{}');
    return;
  }

  const root = (input.cwd && fs.existsSync(path.join(input.cwd, 'sw.js')))
    ? input.cwd
    : DEFAULT_ROOT;

  let dirty = '';
  try {
    dirty = execFileSync('git', ['status', '--porcelain'], {
      cwd: root,
      encoding: 'utf8',
      timeout: 2000,
      stdio: ['ignore', 'pipe', 'ignore']
    });
  } catch {
    process.stdout.write('{}');
    return;
  }

  const swChanged = dirty.split(/\r?\n/).some((line) => /\bsw\.js$/.test(line.trim()));
  if (!swChanged) {
    process.stdout.write('{}');
    return;
  }

  const swVer = detectSwVersion(root);
  const stateVer = parseProjectStateVersion(root);
  const indexVer = parseIndexTopVersion(root);
  const logExists = fs.existsSync(path.join(root, 'docs', 'logs', `${swVer}.md`));

  if (stateVer !== swVer || indexVer !== swVer || !logExists) {
    process.stdout.write(JSON.stringify({
      decision: 'continue',
      reason: `A versao do sw.js foi alterada para ${swVer}, mas docs/PROJECT_STATE.md, docs/logs/INDEX.md ou docs/logs/${swVer}.md ainda estao desatualizados. Atualize-os antes de encerrar.`
    }));
    return;
  }

  process.stdout.write('{}');
}

try {
  main();
} catch {
  process.stdout.write('{}');
}
