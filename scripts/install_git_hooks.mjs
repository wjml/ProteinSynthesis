#!/usr/bin/env node
/**
 * scripts/install_git_hooks.mjs
 * Instala .git/hooks/commit-msg para validar commits manuais no padrao AGENTS.md:
 *   <type>: v<N> - <resumo conciso em portugues>
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const hooksDir = path.join(ROOT, '.git', 'hooks');
const hookPath = path.join(hooksDir, 'commit-msg');

if (!fs.existsSync(hooksDir)) {
  console.error('[hooks:install FAIL] Diretorio .git/hooks nao encontrado.');
  process.exit(1);
}

const script = `#!/bin/sh
node -e '
const fs = require("fs");
const msgFile = process.argv[1];
const first = fs.readFileSync(msgFile, "utf8").split(/\\r?\\n/)[0].trim();
if (/^Merge\\b|^Revert\\b/i.test(first)) process.exit(0);
const ok = /^(feat|fix|chore|docs|test|refactor|perf|style|build|ci|revert):\\s*v\\d+\\s+-\\s+\\S/.test(first);
const bad = /\\(beta\\)|[—–]|\\b(Serie|Rodada)\\s+\\d+/i.test(first);
if (!ok || bad) {
  console.error("[commit-msg BLOCKED] Mensagem fora do padrao AGENTS.md:");
  console.error("  Recebido: " + first);
  console.error("  Esperado: <type>: v<N> - <resumo> (sem (beta), Serie/Rodada ou travessao)");
  process.exit(1);
}
' "$1"
`;

fs.writeFileSync(hookPath, script, { encoding: 'utf8', mode: 0o755 });
console.log('[hooks:install OK] .git/hooks/commit-msg instalado com sucesso.');
