import fs from 'node:fs';
import path from 'node:path';

/**
 * Detecta a versao atual do Service Worker em sw.js (ex: "v192").
 * Lanca erro explicito se nao encontrar para evitar fallback silencioso.
 */
export function detectSwVersion(root = process.cwd()) {
  const swPath = path.join(root, 'sw.js');
  if (!fs.existsSync(swPath)) {
    throw new Error(`sw.js nao encontrado em ${swPath}`);
  }
  const sw = fs.readFileSync(swPath, 'utf8');
  const m = sw.match(/protein-synthesis-beta-(v\d+)/);
  if (!m) {
    throw new Error('Nao foi possivel detectar a versao protein-synthesis-beta-v<N> em sw.js');
  }
  return m[1];
}

/**
 * Conta linhas de um arquivo UTF-8 de forma consistente (ignorando quebra final).
 */
export function countLines(filePath) {
  if (!fs.existsSync(filePath)) return 0;
  const text = fs.readFileSync(filePath, 'utf8');
  if (!text) return 0;
  return text.replace(/\r?\n$/, '').split(/\r?\n/).length;
}

/**
 * Extrai a versao atual declarada em docs/PROJECT_STATE.md.
 */
export function parseProjectStateVersion(root = process.cwd()) {
  const p = path.join(root, 'docs', 'PROJECT_STATE.md');
  if (!fs.existsSync(p)) return null;
  const text = fs.readFileSync(p, 'utf8');
  const m = text.match(/Vers[aã]o atual \(`sw\.js`\):\*\*\s*`(v\d+)`/i);
  return m ? m[1] : null;
}

/**
 * Extrai a versao da primeira linha de dados de docs/logs/INDEX.md.
 */
export function parseIndexTopVersion(root = process.cwd()) {
  const p = path.join(root, 'docs', 'logs', 'INDEX.md');
  if (!fs.existsSync(p)) return null;
  const text = fs.readFileSync(p, 'utf8');
  const m = text.match(/^\|\s*`(v\d+)`\s*\|/m);
  return m ? m[1] : null;
}

/**
 * Aplica politica de retencao local em docs/logs/evidence/, mantendo apenas
 * as `keep` versoes mais recentes, e opcionalmente limpa pastas temporarias
 * do Playwright (tests/test-results e tests/report).
 */
export function pruneEvidence(root = process.cwd(), { keep = 2, cleanPlaywrightTmp = false } = {}) {
  const evDir = path.join(root, 'docs', 'logs', 'evidence');
  const kept = [];
  const removed = [];
  const cleanedTmp = [];

  if (fs.existsSync(evDir)) {
    const verDirs = fs.readdirSync(evDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && /^v(\d+)$/.test(e.name))
      .map((e) => ({ name: e.name, num: Number(e.name.slice(1)), full: path.join(evDir, e.name) }))
      .sort((a, b) => b.num - a.num);

    for (let i = 0; i < verDirs.length; i++) {
      const item = verDirs[i];
      if (i < keep) {
        kept.push(item.name);
      } else {
        fs.rmSync(item.full, { recursive: true, force: true });
        removed.push(item.name);
      }
    }
  }

  if (cleanPlaywrightTmp) {
    for (const rel of ['tests/test-results', 'tests/report']) {
      const full = path.join(root, rel);
      if (fs.existsSync(full)) {
        fs.rmSync(full, { recursive: true, force: true });
        cleanedTmp.push(rel);
      }
    }
  }

  return { kept, removed, cleanedTmp };
}
