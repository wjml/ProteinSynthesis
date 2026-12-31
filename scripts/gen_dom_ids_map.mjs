#!/usr/bin/env node
/**
 * scripts/gen_dom_ids_map.mjs
 * Gera docs/DOM_IDS_MAP.md (Nivel 1.5 sob demanda) a partir de beta.html (~4.050 linhas),
 * mapeando templates lazy, dialogs, paineis de labs, capitulos do Atlas e palcos 2D/3D
 * para evitar leituras extensas de beta.html.
 *
 * Uso:
 *   node scripts/gen_dom_ids_map.mjs          # gera/atualiza docs/DOM_IDS_MAP.md
 *   node scripts/gen_dom_ids_map.mjs --check  # valida sincronia
 */
import fs from 'node:fs';
import path from 'node:path';
import { detectSwVersion } from './lib/context_utils.mjs';

const ROOT = process.cwd();
const CHECK_ONLY = process.argv.includes('--check');
const OUT_PATH = path.join(ROOT, 'docs', 'DOM_IDS_MAP.md');

function buildDomMap() {
  const swVersion = detectSwVersion(ROOT);
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  const lines = html.split(/\r?\n/);

  const dialogs = [];
  const templates = [];
  const labPanels = [];
  const atlasChapters = [];
  const stages = [];
  const seenStages = new Set();

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lineNum = i + 1;

    const dlg = ln.match(/<dialog\b[^>]*\bid="([^"]+)"/);
    if (dlg) dialogs.push(`\`#${dlg[1]}\` (L${lineNum})`);

    if (/<template\s+data-lazy-tpl\b/.test(ln)) {
      const idAttr = ln.match(/\bid="([^"]+)"/)?.[1];
      const nextChunk = lines.slice(i, Math.min(lines.length, i + 6)).join(' ');
      const innerId = nextChunk.match(/<(?:dialog|section|div|article)\b[^>]*\bid="([^"]+)"/)?.[1];
      const label = idAttr || innerId || `tpl-${templates.length + 1}`;
      templates.push(`\`#${label}\` (L${lineNum})`);
    }

    const lab = ln.match(/<(?:section|div)\b[^>]*\bid="(lab-panel-[^"]+)"/);
    if (lab) labPanels.push(`\`#${lab[1]}\` (L${lineNum})`);

    const ch = ln.match(/<(?:section|div|article)\b[^>]*\bid="(atlas-ch-[^"]+)"/);
    if (ch) atlasChapters.push(`\`#${ch[1]}\` (L${lineNum})`);

    for (const m of ln.matchAll(/\bid="([^"]*(?:-stage(?:-3d)?|-svg(?:-host)?|-3d-stage|-canvas)[^"]*)"/g)) {
      const id = m[1];
      if (!seenStages.has(id)) {
        seenStages.add(id);
        stages.push(`\`#${id}\` (L${lineNum})`);
      }
    }
  }

  const chunkList = (arr, perLine = 4) => {
    const rows = [];
    for (let i = 0; i < arr.length; i += perLine) {
      rows.push(`- ${arr.slice(i, i + perLine).join(' · ')}`);
    }
    return rows;
  };

  const out = [
    `# Mapa de IDs DOM (beta.html) — ProteinSynthesis 3.0 (${swVersion})`,
    '',
    `> **Nivel 1.5 (sob demanda):** gerado por \`npm run context:dom\` a partir de \`beta.html\` (${lines.length} linhas). Use para ir direto a linha/seletor sem ler \`beta.html\` inteiro.`,
    '',
    `## Dialogs / Modais (${dialogs.length})`,
    ...chunkList(dialogs, 3),
    '',
    `## Templates Lazy (\`<template data-lazy-tpl>\`: ${templates.length})`,
    ...chunkList(templates, 3),
    '',
    `## Paineis de Labs (${labPanels.length})`,
    ...chunkList(labPanels, 3),
    '',
    `## Capitulos do Atlas (${atlasChapters.length})`,
    ...chunkList(atlasChapters, 3),
    '',
    `## Palcos 2D SVG & 3D WebGL (${stages.length})`,
    ...chunkList(stages, 3),
    ''
  ];

  return out.join('\n').replace(/\n+$/, '\n');
}

const content = buildDomMap();

if (CHECK_ONLY) {
  const current = fs.existsSync(OUT_PATH) ? fs.readFileSync(OUT_PATH, 'utf8') : '';
  if (current !== content) {
    console.error('[context:dom FAIL] docs/DOM_IDS_MAP.md esta desatualizado. Rode: npm run context:dom');
    process.exit(1);
  }
  console.log('[context:dom OK] docs/DOM_IDS_MAP.md sincronizado.');
} else {
  fs.writeFileSync(OUT_PATH, content, 'utf8');
  const lc = content.replace(/\r?\n$/, '').split(/\r?\n/).length;
  console.log(`[context:dom OK] docs/DOM_IDS_MAP.md gerado (${lc} linhas).`);
}
