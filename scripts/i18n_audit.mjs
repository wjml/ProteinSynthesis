/**
 * scripts/i18n_audit.mjs
 * Auditor e extrator de internacionalização para ProteinSynthesis 3.0 (12 idiomas).
 * Uso:
 *   node scripts/i18n_audit.mjs --check
 *   node scripts/i18n_audit.mjs --extract
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PUBLIC_I18N_DIR = path.join(ROOT, 'assets', 'i18n');
const VAULT_I18N_DIR = path.join(ROOT, 'src', 'i18n');
const PLACEHOLDER_RE = /\{(\w+)\}/g;
const CRITICAL_TOKENS = ['5\'', '3\'', 'AUG', 'UAA', 'UAG', 'UGA'];
const REQUIRED_3D_HUD_KEYS = [
  'Rótulos', 'Corte', 'Auto-girar', 'Resetar câmera', 'Explorar em 3D', 'Voltar ao 2D', 'Visão Geral',
  'Modo de visualização 2D / 3D', 'Visualização 2D', 'Visualização dividida 2D + 3D', 'Visualização 3D',
  'Pausar Hélice', 'Animar Hélice', 'Roteiros BNCC / DCN',
  'WebGL indisponível neste dispositivo — exibindo modo 2D vetorial.'
];

function extractPlaceholders(str) {
  return [...String(str || '').matchAll(PLACEHOLDER_RE)].map((m) => m[1]).sort().join(',');
}

function validateDictPairs(fileLabel, obj, errors) {
  const entries = obj.exact && typeof obj.exact === 'object' ? Object.entries(obj.exact) : Object.entries(obj);
  let count = 0;
  for (const [src, dst] of entries) {
    if (src === 'exact' || src === 'hashes' || src === 'patterns') continue;
    if (typeof dst !== 'string' || !dst.trim()) {
      errors.push(`${fileLabel}: valor vazio para chave "${src.slice(0, 60)}"`);
      continue;
    }
    if (!src.startsWith('[') && dst.startsWith('["')) {
      errors.push(`${fileLabel}: valor JSON serializado indevido em "${src.slice(0, 60)}"`);
      continue;
    }
    if (src.includes('.slice(') || src.includes('? "')) {
      errors.push(`${fileLabel}: chave-lixo JS residual detectada "${src.slice(0, 60)}"`);
      continue;
    }
    const pSrc = extractPlaceholders(src);
    const pDst = extractPlaceholders(dst);
    if (pSrc !== pDst) {
      errors.push(`${fileLabel}: placeholders divergentes em "${src.slice(0, 50)}" (src=[${pSrc}] vs dst=[${pDst}])`);
    }
    for (const tok of CRITICAL_TOKENS) {
      if (src.includes(tok) && !dst.includes(tok)) {
        errors.push(`${fileLabel}: token científico "${tok}" removido em "${src.slice(0, 50)}"`);
      }
    }
    count += 1;
  }
  if (Array.isArray(obj.patterns)) {
    for (const p of obj.patterns) {
      if (!Array.isArray(p) || typeof p[0] !== 'string' || typeof p[1] !== 'string') {
        errors.push(`${fileLabel}: entrada inválida em patterns[]`);
        continue;
      }
      try { new RegExp(p[0]); } catch { errors.push(`${fileLabel}: regex inválido em patterns: ${p[0]}`); }
      count += 1;
    }
  }
  return count;
}

function walkJsonFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJsonFiles(full, out);
    else if (entry.name.endsWith('.json') && !entry.name.startsWith('_')) out.push(full);
  }
  return out;
}

function runCheck() {
  const errors = [];
  const publicFiles = walkJsonFiles(PUBLIC_I18N_DIR);
  const vaultFiles = walkJsonFiles(VAULT_I18N_DIR);
  let totalPairs = 0;

  for (const full of [...publicFiles, ...vaultFiles]) {
    const rel = path.relative(ROOT, full);
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
    } catch (err) {
      errors.push(`${rel}: JSON inválido (${err.message})`);
      continue;
    }
    if (full.startsWith(VAULT_I18N_DIR)) {
      if (parsed.quiz && typeof parsed.quiz === 'object') {
        for (const [id, q] of Object.entries(parsed.quiz)) {
          if (!q || typeof q.q !== 'string' || !q.q.trim() || typeof q.correct !== 'string' || !q.correct.trim()) {
            errors.push(`${rel}: questão ${id} incompleta (q/correct obrigatório)`);
          }
          totalPairs += 1;
        }
      }
    } else {
      totalPairs += validateDictPairs(rel, parsed, errors);
      if (path.basename(full) === 'studios.json' && parsed.exact && typeof parsed.exact === 'object') {
        for (const rk of REQUIRED_3D_HUD_KEYS) {
          if (!parsed.exact[rk]) errors.push(`${rel}: chave 3D obrigatória ausente "${rk}"`);
        }
      }
    }
  }

  console.log(`[i18n:audit] Arquivos públicos: ${publicFiles.length} | Cofre: ${vaultFiles.length} | Entradas validadas: ${totalPairs}`);
  if (errors.length) {
    for (const e of errors.slice(0, 30)) console.error(`[i18n:audit FAIL] ${e}`);
    process.exit(1);
  }
  console.log('[i18n:audit OK] Todos os pacotes i18n válidos.');
}

function runExtract() {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  const stripped = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const textChunks = stripped.split(/<[^>]+>/g).map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length >= 2 && /[A-Za-zÀ-ÿ]/.test(s));
  const uniqueHtml = new Set(textChunks);
  console.log(`[i18n:extract] beta.html (incl. 17 templates): ${uniqueHtml.size} textos únicos`);
}

if (process.argv.includes('--extract')) runExtract();
else runCheck();
