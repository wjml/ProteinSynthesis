/**
 * scripts/i18n_extract.mjs
 * Extrator determinístico do catálogo-fonte pt-BR para tradução integral (6 namespaces públicos + Cofre).
 * Gera arquivos temporários em scratch/i18n_catalog/ (nunca versionado).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'scratch', 'i18n_catalog');

const NON_TEXT_RE = /^[ACGTUN\s\-–—0-9.,%'+/×:()→←↔≡=|•·✓✗★♥°µαβγδσΔ²³⁵⁷⁰]+$/i;
const SVG_PATH_RE = /^[MmLlHhVvCcSsQqTtAaZz][-\d.,\sMmLlHhVvCcSsQqTtAaZz]+$/;
const CSS_CLASS_LIST_RE = /^[a-z][a-z0-9_-]*(?:\s+[a-z][a-z0-9_-]*)+$/;
const JS_CODE_SNIPPET_RE = /(?:^[\s;,)}\]]|[{};]|=>|\(\s*\)|document\.|window\.|addEventListener|querySelector|dispatchEvent|getElementById|dataset\.|classList\.|style\.|textContent|innerHTML|createElement|setAttribute|return\s|const\s|let\s|function\s)/;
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
      if (['id', 'key', 'mode', 'lab', 'ch', 'subTab', 'studio', 'refId', 'icon', 'target', 'selector'].includes(k)) continue;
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
  // Captura literais de string com texto natural português (ignora fragmentos de código JS/SVG/CSS)
  const re = /(['"])((?:\\.|(?!\1)[^\\\r\n]){3,280})\1/g;
  for (const m of src.matchAll(re)) {
    const s = m[2].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (!isTranslatable(s)) continue;
    if (!/[\sÀ-ÿ]/.test(s) && !/^[A-ZÀ-Ý][a-zà-ÿ]{3,}$/.test(s)) continue;
    if (/[<>={}$\\]|^[,.:;|/]|[a-z]\.[a-z]|[a-zA-Z_]\([a-zA-Z0-9_.]+\)/.test(s)) continue;
    if (s.includes('var(--') || s.includes('fas fa-')) continue;
    set.add(s);
  }
  // Captura rótulos <text ...>LITERAL</text> dentro de template strings SVG
  for (const m of src.matchAll(/<text\b[^>]*>([^<${}]{2,140})<\/text>/g)) {
    const s = decodeHtml(m[1]);
    if (isTranslatable(s)) set.add(s);
  }
}

// 1. Particionar beta.html nos 6 namespaces públicos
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
  if (hostId === 'lab-panel-dogma' || /^(?:replication|transcription|ribosome|protein)-dialog$/.test(hostId)) return 'studios';
  if (hostId.startsWith('lab-panel-')) return 'labs';
  return 'core';
}

// Extrai cada <template data-lazy-tpl> associando ao id do elemento pai imediato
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

// 2. Adicionar catálogos JS estruturados nos namespaces correspondentes
collectObjectStrings(ATLAS_CHAPTER_META, nsSets.atlas);
collectObjectStrings(ATLAS_GLOSSARY, nsSets.atlas);
collectObjectStrings(APP_COMPLETE_GUIDE, nsSets.guides);
collectObjectStrings(MODULE_MINI_GUIDES, nsSets.guides);
collectObjectStrings(TOUR_TRACK_CATALOG, nsSets.guides);
collectObjectStrings(REPL_ORG_MODELS, nsSets.studios);

// 3. Extrair strings literais de UI & SVG dos módulos JS por namespace
const JS_BY_NS = {
  core: [
    'assets/js/beta/app.js',
    'assets/js/beta/settings_modal.js',
    'assets/js/beta/core/projector.js',
    'assets/js/beta/core/search_palette.js',
    'assets/js/beta/core/glossary_tooltips.js',
    'assets/js/beta/workbench/molecular_controller.js',
    'assets/js/beta/workbench/molecular_tracks.js',
    'assets/js/beta/workbench/missions_engine.js',
    'assets/js/beta/ribosome_aa_meta.js'
  ],
  studios: [
    'assets/js/beta/replication_renderer.js',
    'assets/js/beta/replication_studio.js',
    'assets/js/beta/transcription_renderer.js',
    'assets/js/beta/transcription_studio.js',
    'assets/js/beta/ribosome_renderer.js',
    'assets/js/beta/ribosome_studio.js',
    'assets/js/beta/protein_structure_renderer.js',
    'assets/js/beta/protein_structure_studio.js',
    'assets/js/beta/dogma_central_renderer.js',
    'assets/js/beta/dogma_central_studio.js',
    'assets/js/beta/studio_transport.js'
  ],
  labs: [
    'assets/js/beta/labs.js',
    'assets/js/beta/labs_extra.js',
    'assets/js/beta/research_studio.js',
    'assets/js/beta/research_svg_renderers.js',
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
    'assets/js/beta/quiz_bank.js'
  ]
};

for (const [ns, files] of Object.entries(JS_BY_NS)) {
  for (const f of files) extractJsUiStrings(f, nsSets[ns]);
}

// 4. Deduplicar entre namespaces (core tem precedência)
const seen = new Set();
const nsOrder = ['core', 'studios', 'labs', 'atlas', 'guides', 'eval_ui'];
fs.mkdirSync(OUT_DIR, { recursive: true });
const summary = {};
for (const ns of nsOrder) {
  const uniqueList = [];
  for (const s of nsSets[ns]) {
    if (!seen.has(s)) {
      seen.add(s);
      uniqueList.push(s);
    }
  }
  fs.writeFileSync(path.join(OUT_DIR, `public_${ns}.json`), JSON.stringify(uniqueList, null, 2), 'utf8');
  summary[ns] = uniqueList.length;
}

// 5. Extrair catálogo completo do Cofre do Servidor (168 questões + 6 casos + 7 BNCC)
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

console.log('[i18n:extract] Public namespaces:', JSON.stringify(summary), '| Total public:', seen.size);
console.log('[i18n:extract] Vault:', { quiz: Object.keys(quizMap).length, cases: Object.keys(casesMap).length, bnccPlans: Object.keys(bnccPlans).length, bnccSkills: Object.keys(BNCC_SKILL_DESCRIPTIONS).length });
