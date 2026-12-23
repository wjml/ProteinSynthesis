/**
 * scripts/i18n_dom_audit.mjs
 * Auditor automatizado de tradução em runtime (Playwright):
 * Percorre Bancada, 4 Estúdios, 10 Labs + todas as sub-abas, 11 Capítulos do Atlas,
 * 6 Abas da Avaliação, Modal AA, Configurações e Guias, detectando vazamentos de pt-BR.
 *
 * Uso:
 *   node scripts/i18n_dom_audit.mjs --lang=en
 *   node scripts/i18n_dom_audit.mjs --langs=en,de,ru,ar,ja
 *   node scripts/i18n_dom_audit.mjs --lang=en --dump
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { startServer } from '../server.js';
import { loadEnvConfig } from '../src/server/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PT_ACCENTS_RE = /[ãõçêôáéíóúâàÃÕÇÊÔÁÉÍÓÚÂÀ]/;
const PT_WORDS_RE = /\b(?:clique|arraste|para|pelo|pela|entre|sem|com|sobre|apenas|ainda|nenhum|nenhuma|etapa|passo|tipo|modo|fita|molde|prote[ií]na|códon|anticódon|s[ií]tio|quadro|ordem|dobramento|fluxo|origem|gen[oó]tipos?|fen[oó]tipos?|dominante|recessivo|recombinante|observado|esperado|equil[ií]brio|gametas|fecunda[cç][aã]o|trissomia|monossomia|normais|diss[oô]mico|nuliss[oô]mico|cari[oó]tipo|heredograma|autoss[oô]mica|portadores|regra|atingida|probabilidade|patog[eê]nica|benigna|variante|sequ[eê]ncia|abertas|blocos|procarioto|eucarioto|destorcendo|al[ií]vio|girase|res[ií]duo|cadeia|lateral|anel|grupo|parada|in[ií]cio|apolar|histidina|tirosina|triptofano|glut[aâ]mico|alanina|valina|leucina|prolina|serina|treonina|ciste[ií]na|glicina|lisina|arginina|aspartato|asparagina|glutamina|fenilalanina|metionina|isoleucina|falciforme|talassemia|fibrose|c[ií]stica|citocromo|mitocondrial|estendido|trecho|cont[ií]nuo|inspecionar|trocar|deletar|fórmula|propriedades|maduro|can[oô]nica|preserva|processamento|reconhece|posiciona|intacta|subunidade|maior|menor|centro|decodificador|leitura|transloca|movendo|ejetando|descarregado|acertos|recorde|alongamento|caixa|pept[ií]deo|bancada|hélice|folha|volta|plano|amida|r[ií]gido|pontes|desnaturada|nativo|interrompida|montagem|quatern[aá]ria|prim[aá]ria|secund[aá]ria|terci[aá]ria|truncado|degrada[cç][aã]o|filho|enquanto|orienta|bivalente|pr[oó]fase|quiasma|ligados|brutas|carregue|buscar|filtrar|doador|atual|corte|polo|cliva|perde|desenhar|diagn[oó]stico|ovog[eê]nese|espermatog[eê]nese|mesma|comprovada|ausente|detectada|altera[cç][aã]o|m[uú]ltiplas|frequ[eê]ncia|observada|enovelamento|ver|paralela|antiparalela|dextrogira|predi[cç][aã]o|ativa|calor|agita|rompe|ioniza[cç][aã]o|desfaz|camada|solvata[cç][aã]o|permanece|teste|risco|condicional|irm[aã]o|popula[cç][aã]o|geral|homozigose|mascara|pelagem|labradores|dourado|marrom|preto|esquema|recolher|armazenamento|reproduzir|f[aá]rmaco|mecanismo|conduta|compartimento|ribossomo|deduzida|endogamia|lidos|ativo|dif[ií]cil|cap[ií]tulo|c[eé]lula|destacar|diagrama|amostra|curta|requer|salvo|salva|estacionado|avan[cç]a|exp[oõ]e|bula|conforme|codifica)\b/i;
const NON_LATIN_LANGS = new Set(['ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']);

// Falsos positivos legítimos (autores científicos, nomes próprios de temas/idiomas, termos científicos válidos em inglês/outros)
const FALSE_POSITIVE_RE = /^(?:Português|Español|Français|Deutsch|Italiano|Русский|العربية|हिन्दी|日本語|中文|한국어)|BioAteliê|Ångström|^[A-Z][a-z]+,\s+[A-Z]\.|Sanger,\s*F\.|Watson,\s*J\.|Crick,\s*F\.|Pauling,\s*L\.|Chou,\s*P\.|Anfinsen,\s*C\.|Ingram,\s*V\.|Richards,\s*S\.|Tavtigian|Kyte,\s*J\.|SantaLucia|Pfaffl|Kosambi|Haldane|HUGO|ClinGen|gnomAD|CPIC|ACMG|ISCN|MIQE|Okabe-Ito|Alucard|Dracula|Nordic|Tepes|OsciloLab|Paper Lab|Acid Prism|Coral Reef|Cobalt Blueprint|Forest Moss|Amber Parchment|Slate Graphite|Crimson Velvet/i;

function parseArgs() {
  const args = process.argv.slice(2);
  let langs = ['en'];
  let dump = false;
  for (const a of args) {
    if (a.startsWith('--lang=')) langs = [a.slice(7).trim()];
    else if (a.startsWith('--langs=')) langs = a.slice(8).split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--dump') dump = true;
  }
  return { langs, dump };
}

function isPtLeak(s, lang) {
  if (!s || s.length < 2) return false;
  if (FALSE_POSITIVE_RE.test(s) && !PT_WORDS_RE.test(s)) return false;
  if (lang === 'en') {
    if (/^(?:start codon \(AUG\)|How many nucleotides|Frameshift deletion|Cellular surveillance|Load HBB)/i.test(s)) return false;
    return PT_ACCENTS_RE.test(s) || PT_WORDS_RE.test(s);
  }
  if (NON_LATIN_LANGS.has(lang)) {
    if (PT_ACCENTS_RE.test(s)) return true;
    if (PT_WORDS_RE.test(s)) return true;
    if (/\b\d+\s*pb\b/.test(s)) return true;
    if (/Normal\s*×\s*Normal/i.test(s)) return true;
    return false;
  }
  // Idiomas latinos (es, fr, it, de): palavras e diacríticos inequivocamente portugueses
  const STRICT_PT_RE = /[ãõ]|ç[aã]o|(?<![a-zA-ZÀ-ÿ])(?:clique|arraste|nenhum|nenhuma|dobramento|heredograma|fecunda[cç][aã]o|destorcendo|enovelamento|desnaturada|interrompida|ovog[eê]nese|recolher|armazenamento|reproduzir|predi[cç][aã]o|degrada[cç][aã]o|atingida|carregue|doador|desenhar|ribossomo|fita|códon|íntron|éxon|cliva|perde|deduzida|lidos|pontes|estacionado|avan[cç]a|exp[oõ]e|bula)\b/i;
  return STRICT_PT_RE.test(s);
}

async function auditLanguage(browser, base, lang) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const found = new Map();

  async function scan(ctx) {
    await page.waitForTimeout(150);
    const items = await page.evaluate(() => {
      const out = [];
      const vis = (el) => {
        if (!el || el.nodeType !== 1) return false;
        const st = getComputedStyle(el);
        return st.display !== 'none' && st.visibility !== 'hidden';
      };
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let n = walker.nextNode();
      while (n) {
        if (n.nodeType === 3) {
          const p = n.parentElement;
          if (p && !['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT'].includes(p.tagName)
              && !p.closest('#beta-lang-menu') && !p.closest('#cfg-lang')
              && (p.tagName === 'OPTION' || vis(p))) {
            const s = (n.nodeValue || '').replace(/\s+/g, ' ').trim();
            if (s.length >= 2) out.push({ kind: p.tagName === 'OPTION' ? 'option' : 'text', s });
          }
        } else if (n.nodeType === 1 && !n.closest('#beta-lang-menu') && vis(n)) {
          for (const attr of ['placeholder', 'title', 'aria-label', 'data-tooltip']) {
            const v = (n.getAttribute(attr) || '').replace(/\s+/g, ' ').trim();
            if (v.length >= 2) out.push({ kind: attr, s: v });
          }
        }
        n = walker.nextNode();
      }
      return out;
    });
    for (const { kind, s } of items) {
      if (isPtLeak(s, lang)) {
        const k = `${kind}::${s}`;
        if (!found.has(k)) found.set(k, new Set());
        found.get(k).add(ctx);
      }
    }
  }

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#beta-lang-btn').click();
  await page.locator(`#beta-lang-menu [data-lang-code="${lang}"]`).click();
  await page.waitForTimeout(350);
  await page.locator('.layer-btn[data-layer-target="advanced"]').click();
  await page.locator('#wb-dna-input').fill('');
  await page.waitForTimeout(220);
  await scan('workbench:empty');
  await page.locator('#wb-ref-list .ref-item').first().click();
  await scan('workbench:molecular');

  // Modal AA
  await page.locator('#wb-protein-grid .aa-card').nth(1).click();
  await scan('dialog:aa');
  await page.locator('#aa-close-btn').click();

  // 4 Estúdios
  for (const [btnSel, closeSel, name] of [
    ['#wb-replication-btn', '#repl-close-btn', 'studio:replication'],
    ['#wb-transcription-btn', '#tx-close-btn', 'studio:transcription'],
    ['#wb-ribosome-btn', '#ribo-close-btn', 'studio:ribosome'],
    ['#wb-protein-struct-btn', '#prot-close-btn', 'studio:structure']
  ]) {
    await page.locator(btnSel).click();
    await page.waitForTimeout(280);
    await scan(name);
    if (name === 'studio:structure') {
      for (const lv of ['2', '3', '4']) {
        await page.locator(`#prot-level-tabs [data-prot-level="${lv}"]`).click();
        await scan(`${name}:lv${lv}`);
      }
    }
    await page.locator(closeSel).click();
  }

  // Todos os Labs + sub-abas
  const more = page.locator('#wb-labs-more');
  if (await more.count()) await more.evaluate((d) => { d.open = true; });
  for (const lab of ['dogma', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype', 'research', 'regulation', 'clinical']) {
    await page.locator(`#beta-lab-switcher [data-lab="${lab}"]`).click();
    await page.waitForTimeout(240);
    await scan(`lab:${lab}`);
    const subBtns = await page.locator(`#lab-panel-${lab} [role="tab"]`).all();
    for (const sb of subBtns) {
      if (await sb.isVisible()) {
        await sb.click().catch(() => {});
        await scan(`lab:${lab}:tab`);
      }
    }
  }

  // Atlas (11 capítulos)
  await page.locator('.beta-mode-btn[data-mode="atlas"]').click();
  await page.waitForTimeout(300);
  for (const btn of await page.locator('#atlas-chapter-tabs [data-atlas-ch]').all()) {
    const ch = await btn.getAttribute('data-atlas-ch');
    await btn.click();
    await scan(`atlas:${ch}`);
  }

  // Avaliação (6 abas)
  await page.locator('.beta-mode-btn[data-mode="evaluation"]').click();
  await page.waitForTimeout(300);
  for (const btn of await page.locator('#eval-hub-tabs [data-eval-tab]').all()) {
    const t = await btn.getAttribute('data-eval-tab');
    await btn.click();
    await page.waitForTimeout(200);
    await scan(`eval:${t}`);
  }

  // Configurações & Guias
  await page.locator('#beta-settings-btn').click();
  await scan('dialog:settings');
  await page.keyboard.press('Escape');
  await page.locator('#beta-guides-btn').click();
  await page.waitForTimeout(260);
  await scan('dialog:guides');
  await page.keyboard.press('Escape');

  await page.close();
  return [...found.entries()].map(([k, ctxs]) => {
    const [kind, ...rest] = k.split('::');
    return { kind, text: rest.join('::'), contexts: [...ctxs] };
  });
}

async function main() {
  const { langs, dump } = parseArgs();
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    SERVE_DIST: 'false',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'i18n-dom-audit'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  const base = `http://127.0.0.1:${srv.server.address().port}`;
  const browser = await chromium.launch();

  let totalLeaks = 0;
  const report = {};
  try {
    for (const lang of langs) {
      const leaks = await auditLanguage(browser, base, lang);
      report[lang] = leaks;
      totalLeaks += leaks.length;
      console.log(`[i18n:dom-audit] lang=${lang} | leaks=${leaks.length}`);
      if (leaks.length > 0) {
        const byCtx = {};
        for (const it of leaks) {
          const c = it.contexts[0] || 'unknown';
          byCtx[c] ||= [];
          byCtx[c].push(it);
        }
        for (const [ctx, list] of Object.entries(byCtx).sort((a, b) => b[1].length - a[1].length)) {
          console.log(`  [${ctx}] (${list.length}):`);
          for (const it of list.slice(0, 8)) console.log(`    (${it.kind}) ${it.text.slice(0, 110)}`);
          if (list.length > 8) console.log(`    ... (+${list.length - 8})`);
        }
      }
    }
    if (dump) {
      fs.mkdirSync(path.join(ROOT, 'scratch'), { recursive: true });
      fs.writeFileSync(path.join(ROOT, 'scratch', 'i18n_live_leaks.json'), JSON.stringify(report, null, 2), 'utf8');
      console.log('[i18n:dom-audit] Saved scratch/i18n_live_leaks.json');
    }
  } finally {
    await browser.close();
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }

  if (totalLeaks > 0 && !dump) {
    process.exit(1);
  }
}

main();
