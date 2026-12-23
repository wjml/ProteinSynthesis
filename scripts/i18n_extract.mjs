/**
 * scripts/i18n_extract.mjs
 * Extrator determinístico completo do catálogo-fonte pt-BR (6 namespaces públicos + Cofre).
 * Promove strings compartilhadas (2+ namespaces) para core e gera delta de chaves novas.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CODON_TABLE, MITO_VERT_OVERRIDES, GENETIC_CODES, DISEASE_CATALOG } from '../assets/js/shared/bioinformatics.js';
import { STATIC_QUIZ_BANK_CORE } from '../assets/js/beta/quiz_bank_static_core.js';
import { STATIC_QUIZ_BANK_CLINICAL } from '../assets/js/beta/quiz_bank_static_clinical.js';
import {
  CLINICAL_CASE_TRAILS,
  BNCC_LESSON_PLANS,
  BNCC_SKILL_DESCRIPTIONS
} from '../assets/js/beta/pedagogy_engines.js';
import { ATLAS_CHAPTER_META, ATLAS_GLOSSARY } from '../assets/js/beta/atlas_extras.js';
import { APP_COMPLETE_GUIDE, MODULE_MINI_GUIDES, TOUR_TRACK_CATALOG } from '../assets/js/beta/guides_data.js';
import { REPL_ORG_MODELS } from '../assets/js/beta/replication_primitives.js';
import { ACMG_CRITERIA, MOLECULAR_CYTO_CASES } from '../assets/js/beta/research_engines.js';
import { AA_DETAILS, CLASS_META } from '../assets/js/beta/ribosome_aa_meta.js';
import { MISSION_CATALOG } from '../assets/js/beta/workbench/missions_engine.js';
import { PEDIGREE_PATTERNS, KARYOTYPE_CONDITIONS, DENVER_GROUPS } from '../assets/js/beta/labs_extra.js';
import { GEL_ENZYMES, GEL_LADDERS } from '../assets/js/beta/research_engines_bio.js';
import {
  LAC_GENOTYPES,
  DNA_REPAIR_PATHWAYS,
  IMPRINTING_SCENARIOS,
  PGX_GENES,
  REPEAT_DISORDERS
} from '../assets/js/beta/advanced_genomics_engines.js';
import { BASIC_GLOSSARY } from '../assets/js/beta/core/glossary_tooltips.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'scratch', 'i18n_catalog');

const NON_TEXT_RE = /^[ACGTUN\s\-–—0-9.,%'+/×:()→←↔≡=|•·✓✗★♥°µαβγδσΔ²³⁵⁷⁰]+$/i;
const SVG_PATH_RE = /^[MmLlHhVvCcSsQqTtAaZz][-\d.,\sMmLlHhVvCcSsQqTtAaZz]+$/;
const CSS_CLASS_LIST_RE = /^[a-z][a-z0-9_-]*(?:\s+[a-z][a-z0-9_-]*)+$/;
const JS_CODE_SNIPPET_RE = /(?:^[\s;{}\]]|[{};]|=>|\(\s*\)|document\.|window\.|addEventListener|querySelector|dispatchEvent|getElementById|dataset\.|classList\.|style\.|textContent|innerHTML|createElement|setAttribute|return\s|const\s|let\s|function\s)/;
const TECH_SKIP_RE = /^(?:https?:|\/|\.{1,2}\/|#|var\(|url\(|rgb|rgba|hsl|data-|fa-|beta-|wb-|cfg-|eval-|atlas-|lab-|repl-|tx-|ribo-|prot-|dogma-|case_|q_\d+|proteinSynthesis\.|[a-z0-9_-]+\.(?:js|css|json|png|svg|woff2|html|md|csv|txt)$|[a-z][a-zA-Z0-9_-]*$)/;

function decodeHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isTranslatable(raw) {
  const s = decodeHtml(raw);
  if (s.length < 2 || s.length > 900) return false;
  if (!/[A-Za-zÀ-ÿ]/.test(s)) return false;
  if (/^,\s*[a-zA-Z_]+:/.test(s)) return false;
  if (/^\s*[\}\)\];,]+$/.test(s)) return false;
  if (/^rgba?\(|^var\(--/.test(s)) return false;
  if (NON_TEXT_RE.test(s)) return false;
  if (SVG_PATH_RE.test(s)) return false;
  if (CSS_CLASS_LIST_RE.test(s)) return false;
  if (JS_CODE_SNIPPET_RE.test(s)) return false;
  if (TECH_SKIP_RE.test(s)) return false;
  if (/^[A-Z0-9_/-]{2,18}$/.test(s)) return false;
  return true;
}

function extractHtmlStrings(chunk) {
  const out = new Set();
  const clean = String(chunk || '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<select\b[^>]*id="cfg-lang"[\s\S]*?<\/select>/gi, '');
  for (const part of clean.split(/<[^>]+>/g)) {
    const s = decodeHtml(part);
    if (isTranslatable(s)) out.add(s);
  }
  for (const m of clean.matchAll(/\b(?:aria-label|title|placeholder|alt|data-tooltip)="([^"]+)"/g)) {
    const s = decodeHtml(m[1]);
    if (isTranslatable(s)) out.add(s);
  }
  return out;
}

function collectObjectStrings(obj, set) {
  if (typeof obj === 'string') {
    const s = decodeHtml(obj);
    if (isTranslatable(s)) set.add(s);
  } else if (Array.isArray(obj)) {
    for (const item of obj) collectObjectStrings(item, set);
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (['id', 'key', 'mode', 'lab', 'ch', 'subTab', 'studio', 'refId', 'icon', 'target', 'selector', 'dna', 'seq', 'wildDna', 'code', 'abbr', 'one', 'cls', 'color', 'iscn', 'gene', 'hgvs'].includes(k)) continue;
      collectObjectStrings(v, set);
    }
  }
}

function extractJsUiStrings(relPath, set) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) return;
  const src = fs.readFileSync(full, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  // Literais simples/duplas
  const re = /(['"])((?:\\.|(?!\1)[^\\\r\n]){2,320})\1/g;
  for (const m of src.matchAll(re)) {
    const s = decodeHtml(m[2].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, ' '));
    if (!isTranslatable(s)) continue;
    if (!/[\sÀ-ÿ]/.test(s) && !/^[A-ZÀ-Ý][a-zà-ÿ]{3,}$/.test(s)) continue;
    if (/[<>{}$\\]|^[.:;|/]|[a-z]\.[a-z]/.test(s)) continue;
    if (s.includes('var(--') || s.includes('fas fa-')) continue;
    set.add(s);
  }
  // Literais template estáticos (sem ${...})
  for (const m of src.matchAll(/`([^`$\r\n]{2,260})`/g)) {
    const s = decodeHtml(m[1]);
    if (!isTranslatable(s)) continue;
    if (!/[\sÀ-ÿ]/.test(s)) continue;
    if (/[<>{}$\\]|var\(--|fas fa-/.test(s)) continue;
    set.add(s);
  }
  // Rótulos <text ...>LITERAL</text> e atributos title/aria-label/placeholder dentro de SVG/HTML
  for (const m of src.matchAll(/<text\b[^>]*>([^<${}]{2,180})<\/text>/g)) {
    const s = decodeHtml(m[1]);
    if (isTranslatable(s)) set.add(s);
  }
  for (const m of src.matchAll(/\b(?:aria-label|title|placeholder|data-tooltip)="([^"${}]{2,240})"/g)) {
    const s = decodeHtml(m[1]);
    if (isTranslatable(s)) set.add(s);
  }
}

const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
const nsSets = {
  core: new Set(),
  studios: new Set(),
  labs: new Set(),
  atlas: new Set(),
  guides: new Set(),
  eval_ui: new Set()
};

function hostIdToNs(hostId) {
  if (hostId === 'view-atlas') return 'atlas';
  if (hostId === 'view-evaluation') return 'eval_ui';
  if (hostId === 'guides-dialog') return 'guides';
  if (hostId === 'lab-panel-dogma' || /^(?:replication|transcription|ribosome|protein(?:-structure)?)-dialog$/.test(hostId)) return 'studios';
  if (hostId.startsWith('lab-panel-')) return 'labs';
  return 'core';
}

let shellHtml = html;
const tplRe = /<(?:section|div|dialog)\b[^>]*\bid="([^"]+)"[^>]*>\s*<template\s+data-lazy-tpl>([\s\S]*?)<\/template>/gi;
for (const m of html.matchAll(tplRe)) {
  const hostId = m[1];
  const inner = m[2];
  const ns = hostIdToNs(hostId);
  for (const s of extractHtmlStrings(inner)) nsSets[ns].add(s);
  shellHtml = shellHtml.replace(inner, '');
}
for (const s of extractHtmlStrings(shellHtml)) nsSets.core.add(s);

// Catálogos JS estruturados
collectObjectStrings(CODON_TABLE, nsSets.core);
collectObjectStrings(MITO_VERT_OVERRIDES, nsSets.core);
collectObjectStrings(GENETIC_CODES, nsSets.core);
collectObjectStrings(DISEASE_CATALOG, nsSets.core);
for (const d of DISEASE_CATALOG) {
  if (d.gene && d.title) nsSets.core.add(`${d.gene} · ${d.title}`);
}
collectObjectStrings(AA_DETAILS, nsSets.core);
collectObjectStrings(CLASS_META, nsSets.core);
collectObjectStrings(MISSION_CATALOG, nsSets.core);
collectObjectStrings(BASIC_GLOSSARY, nsSets.core);
collectObjectStrings(REPL_ORG_MODELS, nsSets.studios);
collectObjectStrings(PEDIGREE_PATTERNS, nsSets.labs);
collectObjectStrings(KARYOTYPE_CONDITIONS, nsSets.labs);
collectObjectStrings(DENVER_GROUPS, nsSets.labs);
collectObjectStrings(ACMG_CRITERIA, nsSets.labs);
collectObjectStrings(MOLECULAR_CYTO_CASES, nsSets.labs);
collectObjectStrings(GEL_ENZYMES, nsSets.labs);
collectObjectStrings(GEL_LADDERS, nsSets.labs);
collectObjectStrings(LAC_GENOTYPES, nsSets.labs);
collectObjectStrings(DNA_REPAIR_PATHWAYS, nsSets.labs);
collectObjectStrings(IMPRINTING_SCENARIOS, nsSets.labs);
collectObjectStrings(PGX_GENES, nsSets.labs);
collectObjectStrings(REPEAT_DISORDERS, nsSets.labs);
collectObjectStrings(ATLAS_CHAPTER_META, nsSets.atlas);
collectObjectStrings(ATLAS_GLOSSARY, nsSets.atlas);
collectObjectStrings(APP_COMPLETE_GUIDE, nsSets.guides);
collectObjectStrings(MODULE_MINI_GUIDES, nsSets.guides);
collectObjectStrings(TOUR_TRACK_CATALOG, nsSets.guides);

// Módulos JS por namespace (incluindo todos os engines e renderers)
const JS_BY_NS = {
  core: [
    'assets/js/shared/bioinformatics.js',
    'assets/js/beta/bio.js',
    'assets/js/beta/a11y_tts.js',
    'assets/js/beta/app.js',
    'assets/js/beta/settings_modal.js',
    'assets/js/beta/core/router.js',
    'assets/js/beta/core/dom_shelf.js',
    'assets/js/beta/core/projector.js',
    'assets/js/beta/core/search_palette.js',
    'assets/js/beta/core/glossary_tooltips.js',
    'assets/js/beta/core/svg_export.js',
    'assets/js/beta/workbench/molecular_controller.js',
    'assets/js/beta/workbench/molecular_tracks.js',
    'assets/js/beta/workbench/molecular_editor.js',
    'assets/js/beta/workbench/missions_engine.js',
    'assets/js/beta/ribosome_aa_meta.js',
    'assets/js/beta/aa_svg_structures.js'
  ],
  studios: [
    'assets/js/beta/dogma_engine.js',
    'assets/js/beta/replication_engine.js',
    'assets/js/beta/replication_primitives.js',
    'assets/js/beta/replication_renderer.js',
    'assets/js/beta/replication_studio.js',
    'assets/js/beta/transcription_renderer.js',
    'assets/js/beta/transcription_studio.js',
    'assets/js/beta/ribosome_renderer.js',
    'assets/js/beta/ribosome_studio.js',
    'assets/js/beta/protein_structure_engine.js',
    'assets/js/beta/protein_structure_renderer.js',
    'assets/js/beta/protein_structure_studio.js',
    'assets/js/beta/dogma_central_renderer.js',
    'assets/js/beta/dogma_central_studio.js',
    'assets/js/beta/studio_transport.js',
    'assets/js/beta/svg_3d_defs.js'
  ],
  labs: [
    'assets/js/beta/labs.js',
    'assets/js/beta/labs_extra.js',
    'assets/js/beta/research_engines.js',
    'assets/js/beta/research_engines_bio.js',
    'assets/js/beta/research_studio.js',
    'assets/js/beta/research_svg_renderers.js',
    'assets/js/beta/advanced_genomics_engines.js',
    'assets/js/beta/advanced_genomics_studio.js',
    'assets/js/beta/advanced_genomics_renderers.js',
    'assets/js/beta/visuals_labs.js',
    'assets/js/beta/visuals_mol.js',
    'assets/js/beta/workbench/basic_labs_controller.js'
  ],
  atlas: [
    'assets/js/beta/atlas_studio.js',
    'assets/js/beta/visuals_atlas.js',
    'assets/js/beta/visuals_atlas_dogma.js',
    'assets/js/beta/visuals_atlas_genetics.js',
    'assets/js/beta/visuals_atlas_clinical.js'
  ],
  guides: [
    'assets/js/beta/guides_hub.js',
    'assets/js/beta/tour_engine.js'
  ],
  eval_ui: [
    'assets/js/beta/evaluation_studio.js',
    'assets/js/beta/pedagogy_studio.js',
    'assets/js/beta/pedagogy_engines.js',
    'assets/js/beta/quiz_bank.js'
  ]
};

for (const [ns, files] of Object.entries(JS_BY_NS)) {
  for (const f of files) extractJsUiStrings(f, nsSets[ns]);
}

// Promover para core qualquer string usada em 2+ namespaces
const nsOrder = ['core', 'studios', 'labs', 'atlas', 'guides', 'eval_ui'];
const freq = new Map();
for (const ns of nsOrder) {
  for (const s of nsSets[ns]) freq.set(s, (freq.get(s) || 0) + 1);
}
const sharedPromotions = [];
for (const [s, count] of freq.entries()) {
  if (count >= 2 && !nsSets.core.has(s)) {
    nsSets.core.add(s);
    sharedPromotions.push(s);
  }
}

// Deduplicar respeitando core primeiro
const seen = new Set();
fs.mkdirSync(OUT_DIR, { recursive: true });
const summary = {};
const byNsOut = {};
for (const ns of nsOrder) {
  const uniqueList = [];
  for (const s of nsSets[ns]) {
    if (!seen.has(s)) {
      seen.add(s);
      uniqueList.push(s);
    }
  }
  byNsOut[ns] = uniqueList;
  fs.writeFileSync(path.join(OUT_DIR, `public_${ns}.json`), JSON.stringify(uniqueList, null, 2), 'utf8');
  summary[ns] = uniqueList.length;
}
fs.writeFileSync(path.join(OUT_DIR, 'shared_promotions.json'), JSON.stringify(sharedPromotions, null, 2), 'utf8');

// Calcular delta de chaves novas ainda ausentes em assets/i18n/en/*.json
const existingEn = new Set();
for (const ns of nsOrder) {
  const p = path.join(ROOT, 'assets', 'i18n', 'en', `${ns}.json`);
  if (fs.existsSync(p)) {
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    for (const k of Object.keys(j.exact || {})) existingEn.add(k);
  }
}
const deltaByNs = {};
let deltaTotal = 0;
for (const ns of nsOrder) {
  const missing = byNsOut[ns].filter((s) => !existingEn.has(s));
  deltaByNs[ns] = missing;
  deltaTotal += missing.length;
}
fs.writeFileSync(path.join(OUT_DIR, 'delta_missing_en.json'), JSON.stringify(deltaByNs, null, 2), 'utf8');

// Cofre do Servidor
const rawQuiz = [...STATIC_QUIZ_BANK_CORE, ...STATIC_QUIZ_BANK_CLINICAL];
const quizMap = {};
rawQuiz.forEach((item, idx) => {
  const id = `q_${String(idx + 1).padStart(3, '0')}`;
  quizMap[id] = {
    q: item.q,
    correct: item.correct,
    distractors: item.distractors,
    hint: item.hint || '',
    exp: item.exp || ''
  };
});
const casesMap = {};
for (const [id, c] of Object.entries(CLINICAL_CASE_TRAILS)) {
  casesMap[id] = {
    title: c.title,
    summary: c.summary,
    evidence: c.evidence || null,
    steps: (c.steps || []).map((s) => ({
      stage: s.stage,
      prompt: s.prompt,
      opts: s.opts,
      rationale: s.rationale
    }))
  };
}
const bnccPlans = {};
for (const [id, p] of Object.entries(BNCC_LESSON_PLANS)) {
  bnccPlans[id] = {
    title: p.title,
    level: p.level,
    objectives: p.objectives,
    timeline: (p.timeline || []).map((st) => ({ stage: st.stage, action: st.action }))
  };
}
fs.writeFileSync(
  path.join(OUT_DIR, 'vault_source.json'),
  JSON.stringify({ quiz: quizMap, cases: casesMap, bnccSkills: BNCC_SKILL_DESCRIPTIONS, bnccPlans }, null, 2),
  'utf8'
);

console.log('[i18n:extract] Public namespaces:', JSON.stringify(summary), '| Total:', seen.size, '| Shared promoted to core:', sharedPromotions.length, '| Delta new vs en:', deltaTotal);
console.log('[i18n:extract] Delta by ns:', JSON.stringify(Object.fromEntries(Object.entries(deltaByNs).map(([k, v]) => [k, v.length]))));
