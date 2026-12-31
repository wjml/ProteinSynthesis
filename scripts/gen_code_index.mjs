#!/usr/bin/env node
/**
 * scripts/gen_code_index.mjs
 * Gera docs/CODE_INDEX.md (Nivel 1.5 sob demanda) com mapa compacto de modulos,
 * contagem de linhas e exports principais para economizar buscas exploratorias.
 *
 * Uso:
 *   node scripts/gen_code_index.mjs          # gera/atualiza docs/CODE_INDEX.md
 *   node scripts/gen_code_index.mjs --check  # valida se esta sincronizado
 */
import fs from 'node:fs';
import path from 'node:path';
import { detectSwVersion } from './lib/context_utils.mjs';

const ROOT = process.cwd();
const CHECK_ONLY = process.argv.includes('--check');
const OUT_PATH = path.join(ROOT, 'docs', 'CODE_INDEX.md');

function collectFiles(dir, extRe, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'vendor' || entry.name === 'node_modules') continue;
      collectFiles(full, extRe, out);
    } else if (extRe.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function extractExports(src) {
  const names = new Set();
  for (const m of src.matchAll(/^\s*export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
    names.add(m[1]);
  }
  for (const m of src.matchAll(/^\s*export\s*\{([^}]+)\}/gm)) {
    for (const part of m[1].split(',')) {
      const cleaned = part.trim().split(/\s+as\s+/i).pop()?.trim();
      if (cleaned && /^[A-Za-z_$][\w$]*$/.test(cleaned)) names.add(cleaned);
    }
  }
  if (/^\s*export\s+default\b/m.test(src) && names.size === 0) {
    names.add('default');
  }
  const arr = [...names];
  if (arr.length <= 5) return arr.join(', ');
  return `${arr.slice(0, 5).join(', ')} (+${arr.length - 5})`;
}

function classify(rel) {
  if (rel.startsWith('assets/js/shared/')) return 'Bioinformatica';
  if (rel.startsWith('assets/js/beta/three/')) return 'Cenas & Engine 3D';
  if (rel.startsWith('assets/js/beta/workbench/')) return 'Workbench & Labs';
  if (rel.startsWith('assets/js/beta/core/')) return 'Core & Estado';
  if (rel.startsWith('assets/js/beta/')) {
    const base = path.basename(rel);
    if (/^(atlas|visuals_atlas|pedagogy|eval|evaluation)/.test(base)) return 'Atlas & Avaliacao';
    if (/(renderer|replication|transcription|ribosome|protein_structure|dogma_central)/.test(base)) return 'Estudios 2D';
    if (/^(bio|bio_worker|genetic_code)/.test(base)) return 'Bioinformatica';
    if (/(lab_|advanced_genomics|workbench)/.test(base)) return 'Workbench & Labs';
    return 'Core & Estado';
  }
  if (rel.startsWith('src/') || rel === 'server.js') return 'Servidor & API';
  if (rel.startsWith('assets/style/beta/')) return 'CSS Beta';
  if (rel.startsWith('scripts/')) return 'Scripts & QA';
  return 'Outros';
}

const GROUPS = [
  'Core & Estado',
  'Bioinformatica',
  'Estudios 2D',
  'Cenas & Engine 3D',
  'Workbench & Labs',
  'Atlas & Avaliacao',
  'Servidor & API',
  'CSS Beta',
  'Scripts & QA'
];

function buildIndex() {
  const swVersion = detectSwVersion(ROOT);
  const files = [
    path.join(ROOT, 'server.js'),
    ...collectFiles(path.join(ROOT, 'assets', 'js', 'beta'), /\.(js|mjs)$/),
    ...collectFiles(path.join(ROOT, 'assets', 'js', 'shared'), /\.(js|mjs)$/),
    ...collectFiles(path.join(ROOT, 'src'), /\.(js|mjs)$/),
    ...collectFiles(path.join(ROOT, 'assets', 'style', 'beta'), /\.css$/),
    ...collectFiles(path.join(ROOT, 'scripts'), /\.(js|mjs)$/)
  ].filter((f) => fs.existsSync(f));

  const byGroup = new Map(GROUPS.map((g) => [g, []]));
  for (const full of files) {
    const rel = path.relative(ROOT, full).replace(/\\/g, '/');
    const src = fs.readFileSync(full, 'utf8');
    const lines = src ? src.replace(/\r?\n$/, '').split(/\r?\n/).length : 0;
    const group = classify(rel);
    if (!byGroup.has(group)) byGroup.set(group, []);
    let meta = '';
    if (rel.endsWith('.css')) {
      meta = /^@layer\s+components\s*\{/m.test(src) ? '@layer components' : 'base/tokens';
    } else {
      const exp = extractExports(src);
      meta = exp ? `exports: ${exp}` : 'side-effect/script';
    }
    byGroup.get(group).push({ rel, lines, meta });
  }

  const out = [
    `# Indice Compacto de Codigo — ProteinSynthesis 3.0 (${swVersion})`,
    '',
    '> **Nivel 1.5 (sob demanda):** gerado por `npm run context:index`. Use para localizar modulos e exports sem varrer o repositorio.',
    ''
  ];

  for (const g of GROUPS) {
    const items = (byGroup.get(g) || []).sort((a, b) => a.rel.localeCompare(b.rel));
    if (!items.length) continue;
    out.push(`## ${g} (${items.length})`);
    for (const it of items) {
      out.push(`- \`${it.rel}\` (${it.lines}L) — ${it.meta}`);
    }
    out.push('');
  }

  return out.join('\n').replace(/\n+$/, '\n');
}

const content = buildIndex();

if (CHECK_ONLY) {
  const current = fs.existsSync(OUT_PATH) ? fs.readFileSync(OUT_PATH, 'utf8') : '';
  if (current !== content) {
    console.error('[context:index FAIL] docs/CODE_INDEX.md esta desatualizado. Rode: npm run context:index');
    process.exit(1);
  }
  console.log('[context:index OK] docs/CODE_INDEX.md sincronizado.');
} else {
  fs.writeFileSync(OUT_PATH, content, 'utf8');
  const lines = content.replace(/\r?\n$/, '').split(/\r?\n/).length;
  console.log(`[context:index OK] docs/CODE_INDEX.md gerado (${lines} linhas).`);
}
