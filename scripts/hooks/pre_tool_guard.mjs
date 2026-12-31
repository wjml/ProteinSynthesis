#!/usr/bin/env node
/**
 * scripts/hooks/pre_tool_guard.mjs
 * Antigravity PreToolUse hook: guardrails deterministicos de AGENTS.md
 * (protege index.html e /classic, bloqueia git push sem confirmacao,
 * valida formato de commit <type>: v<N> - <resumo> e alerta --reporter=list isolado).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(SCRIPT_DIR, '..', '..');

function readStdin() {
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function emit(obj) {
  process.stdout.write(JSON.stringify(obj));
}

function checkFilePath(filePath, root) {
  if (!filePath || typeof filePath !== 'string') return null;
  const resolved = path.resolve(root, filePath).replace(/\\/g, '/').toLowerCase();
  const normRoot = path.resolve(root).replace(/\\/g, '/').toLowerCase();
  const rel = resolved.startsWith(normRoot + '/') ? resolved.slice(normRoot.length + 1) : resolved;

  if (rel === 'index.html' || rel.startsWith('classic/') || rel.includes('/classic/')) {
    return {
      decision: 'ask',
      reason: 'Regra AGENTS.md: nao alterar index.html nem /classic sem confirmacao explicita.'
    };
  }
  return null;
}

function extractCommitMessage(cmd) {
  const m = cmd.match(/\bgit\s+commit\b[^;&|]*?(?:-m|--message)(?:\s*=|\s+)(?:"([^"]+)"|'([^']+)')/);
  return m ? (m[1] ?? m[2] ?? '') : null;
}

function validateCommitMessage(msg) {
  if (!msg) return null;
  const firstLine = msg.split(/\r?\n/)[0].trim();
  const validFormat = /^(feat|fix|chore|docs|test|refactor|perf|style|build|ci|revert):\s*v\d+\s+-\s+\S/.test(firstLine);
  const hasForbidden = /\(beta\)|[—–]|\b(Serie|Rodada)\s+\d+/i.test(firstLine);
  if (!validFormat || hasForbidden) {
    return {
      decision: 'deny',
      reason: `Commit fora do padrao AGENTS.md ("${firstLine}"). Use '<type>: v<N> - <resumo>' sem (beta), Serie/Rodada ou travessao.`
    };
  }
  return null;
}

function checkCommand(cmd) {
  if (!cmd || typeof cmd !== 'string') return null;

  if (/(?:^|[;&|]\s*)git\s+push\b/i.test(cmd)) {
    return {
      decision: 'ask',
      reason: 'Regra AGENTS.md: nunca executar git push sem solicitacao explicita do usuario.'
    };
  }

  const commitMsg = extractCommitMessage(cmd);
  if (commitMsg !== null) {
    const commitErr = validateCommitMessage(commitMsg);
    if (commitErr) return commitErr;
  }

  if (/\bplaywright\s+test\b/i.test(cmd) && /--reporter(?:=|\s+)list\b/i.test(cmd) && !cmd.includes('playwright_evidence_reporter')) {
    return {
      decision: 'ask',
      reason: 'Passar --reporter=list isolado desativa o arquivamento automatico de prints Playwright. Remova --reporter=list ou use npm run test:desktop/test:3d/test:anim.'
    };
  }

  return null;
}

function main() {
  const raw = readStdin();
  if (!raw.trim()) {
    emit({ decision: 'allow' });
    return;
  }
  const input = JSON.parse(raw);
  const toolName = String(input?.toolCall?.name || '').toLowerCase();
  const args = input?.toolCall?.args || {};
  const root = input?.cwd || DEFAULT_ROOT;

  let verdict = null;
  if (toolName === 'edit_file' || toolName === 'write_file') {
    verdict = checkFilePath(args.Path || args.path || '', root);
  } else if (toolName === 'run_command') {
    verdict = checkCommand(args.CommandLine || args.command || '');
  }

  emit(verdict || { decision: 'allow' });
}

try {
  main();
} catch {
  emit({ decision: 'allow' });
}
