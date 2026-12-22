import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const TRANSLATED_LANGS = ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko'];
const NS_LIST = ['core', 'studios', 'labs', 'atlas', 'guides', 'eval_ui'];

test('v146: dom_shelf.js mapeia protein-structure-dialog para namespace studios', () => {
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/dom_shelf.js'), 'utf8');
  assert.ok(src.includes('protein(?:-structure)?)-dialog'));
});

test('v146: i18n_dom.js separa SKIP_TEXT_PARENT_TAGS, observa attributes e drena takeRecords antes de mutar', () => {
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/i18n_dom.js'), 'utf8');
  assert.match(src, /SKIP_TEXT_PARENT_TAGS\s*=\s*new Set\(\['TEXTAREA',\s*'INPUT'\]\)/);
  assert.match(src, /attributes:\s*true/);
  assert.match(src, /attributeFilter:\s*TRANSLATABLE_ATTRS/);
  assert.match(src, /function enqueueMutations\(/);
  assert.match(src, /enqueueMutations\(observer\.takeRecords\(\)\)/);
});

test('v146: i18n.js tem nsPromises dedup, splitTopLevel e translateText recursivo para patterns e compostos', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/i18n.js'), 'utf8');
  assert.match(src, /const nsPromises = new Map\(\)/);
  assert.match(src, /function splitTopLevel\(/);

  const i18n = await import('../../assets/js/beta/core/i18n.js');
  const enCore = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n/en/core.json'), 'utf8'));
  const enStudios = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n/en/studios.json'), 'utf8'));
  const enLabs = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n/en/labs.json'), 'utf8'));

  i18n.registerDict('en', 'core', enCore);
  i18n.registerDict('en', 'studios', enStudios);
  i18n.registerDict('en', 'labs', enLabs);
  await i18n.setLang('en', { persist: false });

  // Recursive pattern + inner AA translation
  assert.equal(
    i18n.translateText('Clique para ver a fórmula 2D e propriedades de Histidina'),
    'Click to view 2D formula and properties of Histidine'
  );
  // Nested parentheses respected by splitTopLevel
  assert.equal(
    i18n.translateText("Quadro +2 (Fita Molde (3'→5')) · Sem códon de início (AUG)"),
    "Frame +2 (Template Strand (3'→5')) · No start codon (AUG)"
  );
  // Multi-level compound separators
  assert.equal(
    i18n.translateText('Genótipos → AA: 25% | Aa: 50% | aa: 25% · Fenótipos: 75% Dominante | 25% Recessivo'),
    'Genotypes → AA: 25% | Aa: 50% | aa: 25% · Phenotypes: 75% Dominant | 25% Recessive'
  );
  // Green-box biochemical fixes
  assert.equal(i18n.translateText('Imidazol (pKa ≈ 6,0)'), 'Imidazole (pKa ≈ 6.0)');
  assert.equal(i18n.translateText('Obs 70 / Esp 72'), 'Obs 70 / Exp 72');
  assert.equal(i18n.translateText('DNA Girase (Topoisomerase II) (Alívio −)'), 'DNA Gyrase (Topoisomerase II) (Relief −)');

  await i18n.setLang('pt-BR', { persist: false });
});

test('v146: todos os 11 idiomas traduzidos possuem regexes válidas e catálogos biológicos completos', () => {
  for (const lang of TRANSLATED_LANGS) {
    let totalPatterns = 0;
    const mergedExact = Object.create(null);
    for (const ns of NS_LIST) {
      const fp = path.join(ROOT, 'assets/i18n', lang, `${ns}.json`);
      const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
      Object.assign(mergedExact, data.exact || {});
      if (Array.isArray(data.patterns)) {
        for (const [reStr, repl] of data.patterns) {
          assert.equal(typeof reStr, 'string', `${lang}/${ns}: regex deve ser string`);
          assert.equal(typeof repl, 'string', `${lang}/${ns}: repl deve ser string`);
          assert.doesNotThrow(() => new RegExp(reStr), `${lang}/${ns}: regex inválida ${reStr}`);
          totalPatterns++;
        }
      }
    }
    assert.ok(totalPatterns >= 150, `${lang}: esperado >= 150 patterns, obtido ${totalPatterns}`);
    for (const key of ['Histidina', 'Anemia Falciforme (HbS)', 'Grupo R', 'Imidazol (pKa ≈ 6,0)', 'DNA Girase (Topoisomerase II) (Alívio −)']) {
      assert.ok(mergedExact[key], `${lang}: chave obrigatória ausente: ${key}`);
    }
  }
});
