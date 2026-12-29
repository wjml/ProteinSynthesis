/**
 * assets/js/beta/core/search_palette.js
 * Paleta de Busca Rápida (Ctrl+K) com navegação por teclado (↑/↓/Enter/Esc)
 * e atalhos globais exploratórios (R para Cortina, 1–4 no Quiz).
 */

import { FALLBACK_DISEASES } from '../bio.js';
import { ATLAS_CHAPTER_ORDER, ATLAS_CHAPTER_META } from '../atlas_meta.js';
import { $, isReducedMotion } from './dom_utils.js';
import { getLang, translateText } from './i18n.js';

let cachedAtlasGlossary = null;
let atlasGlossaryPromise = null;
function loadAtlasGlossaryLazy() {
  if (cachedAtlasGlossary) return Promise.resolve(cachedAtlasGlossary);
  atlasGlossaryPromise ||= import('../atlas_extras.js')
    .then((m) => { cachedAtlasGlossary = m.ATLAS_GLOSSARY || {}; return cachedAtlasGlossary; })
    .catch(() => ({}));
  return atlasGlossaryPromise;
}

export function initSearchPalette({
  getDiseases,
  setMode,
  switchLab,
  selectAtlasChapter,
  ensureLabMounted,
  onSelectDisease,
  onOpenStudio,
  onSwitchEvalTab,
  onToggleCurtain,
  onToggleLaser,
  onToggleProjector
} = {}) {
  const searchDialog = $('search-dialog');
  const searchInput = $('search-input');
  const searchResults = $('search-results');
  let cachedSearchItems = null;
  let cachedSearchRefLen = -1;
  let cachedSearchLang = '';
  let activeIdx = -1;
  if (typeof window !== 'undefined') {
    window.addEventListener('ps:lang-changed', () => { cachedSearchItems = null; });
  }

  const buildSearchIndex = () => {
    const disList = (getDiseases?.() || []).length ? getDiseases() : FALLBACK_DISEASES;
    const langNow = getLang();
    if (cachedSearchItems && cachedSearchRefLen === disList.length && cachedSearchLang === langNow) return cachedSearchItems;
    cachedSearchRefLen = disList.length;
    cachedSearchLang = langNow;
    const items = [];

    ATLAS_CHAPTER_ORDER.forEach((ch) => {
      const m = ATLAS_CHAPTER_META[ch];
      items.push({
        kind: 'Capítulo',
        title: m.tag,
        sub: m.hint,
        act: async () => { await setMode('atlas'); await selectAtlasChapter(ch); }
      });
      ((cachedAtlasGlossary || {})[ch] || []).forEach((g) => {
        items.push({
          kind: `Glossário · ${m.tag}`,
          title: g.term,
          sub: g.def,
          act: async () => {
            await setMode('atlas');
            await selectAtlasChapter(ch);
            $('atlas-glossary-box')?.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', block: 'center' });
          }
        });
      });
    });

    items.push(
      {
        kind: 'Simulador',
        title: 'Replicação Semiconservativa do DNA',
        sub: 'Forquilha Y, Helicase DnaB/CMG, Girase, Okazaki, Alça Trombone e Telômero',
        act: () => onOpenStudio?.('replication')
      },
      {
        kind: 'Simulador',
        title: 'Transcrição & Splicing',
        sub: "RNA Pol II / σ⁷⁰, bolha de transcrição, Cap 5', Spliceossomo (Lariat), Exon Skipping e Poli-A",
        act: () => onOpenStudio?.('transcription')
      },
      {
        kind: 'Simulador',
        title: 'Tradução (Ribossomo 70S/80S)',
        sub: 'Subunidades 70S/80S, ribozima 23S/28S rRNA, Wobble, Polissomo e Checkpoints',
        act: () => onOpenStudio?.('ribosome')
      },
      {
        kind: 'Simulador',
        title: 'Estrutura Proteica (1ª, 2ª, 3ª e 4ª)',
        sub: 'Ligação peptídica, α-hélice/folha-β (Chou-Fasman), dobramento 3D, pontes S–S, desnaturação e HbS',
        act: () => onOpenStudio?.('structure')
      }
    );

    [
      ['molecular', 'Bancada: Síntese & ORFs'],
      ['dogma', 'Dogma Central: Visão Contínua'],
      ['crispr', 'Lab: CRISPR-Cas9 / Base Editing'],
      ['mendel', 'Lab: Genética Mendeliana & 3 Pontos'],
      ['popgen', 'Lab: Populações & Bulmer'],
      ['pedigree', 'Lab: Heredogramas SVG, Bayes & Construtor NSGC'],
      ['karyotype', 'Lab: Cariótipo (Denver)'],
      ['research', 'Lab: Diagnóstico Molecular (PCR · Gel · Sanger · qPCR · ACMG · Smith-Waterman)'],
      ['regulation', 'Lab: Operons lac/trp, Reparo PARPi, Epigenética & NMD'],
      ['clinical', 'Lab: Farmacogenética CPIC, Mini-NGS/VCF & Trincas']
    ].forEach(([id, lbl]) => {
      items.push({
        kind: 'Laboratório',
        title: lbl,
        sub: 'Abrir na Bancada & Estúdio',
        act: async () => { await setMode('workbench'); await switchLab(id); }
      });
    });

    items.push({
      kind: 'Laboratório',
      title: 'Construtor Interativo de Heredogramas (NSGC)',
      sub: 'Editor NSGC em Heredogramas & Bayes',
      act: async () => {
        await setMode('workbench');
        await switchLab('pedigree');
        await ensureLabMounted?.('pedigree');
        document.querySelector('#pedigree-mode-tabs [data-ped-tab="nsgc"]')?.click();
      }
    });

    [
      ['enem', 'Simulado ENEM Cronometrado'],
      ['cases', 'Casos Clínicos Multi-Etapa'],
      ['bncc', 'Roteiros de Aula BNCC (50 min)'],
      ['progress', 'Meu Progresso & Maestria'],
      ['docente', 'Gerador de Listas A4 & LMS (Docente)']
    ].forEach(([tab, lbl]) => {
      items.push({
        kind: 'Pedagogia',
        title: lbl,
        sub: 'Central de Avaliação & LMS',
        act: async () => { await setMode('evaluation'); onSwitchEvalTab?.(tab); }
      });
    });

    disList.forEach((d) => {
      items.push({
        kind: 'Referência DNA',
        title: `${d.gene} · ${d.title}`,
        sub: d.variant,
        act: async () => {
          await setMode('workbench');
          await switchLab('molecular');
          onSelectDisease?.(d);
        }
      });
    });

    items.forEach((it) => {
      it.tKind = translateText(it.kind);
      it.tTitle = translateText(it.title);
      it.tSub = translateText(it.sub);
    });
    cachedSearchItems = items;
    return cachedSearchItems;
  };

  const syncActiveHighlight = () => {
    if (!searchResults) return;
    const btns = [...searchResults.querySelectorAll('.search-result-btn')];
    btns.forEach((b, idx) => {
      const isAct = idx === activeIdx;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-selected', String(isAct));
      if (isAct) {
        if (!b.id) b.id = `search-opt-${idx}`;
        searchInput?.setAttribute('aria-activedescendant', b.id);
        b.scrollIntoView({ block: 'nearest' });
      }
    });
    if (activeIdx < 0 || !btns[activeIdx]) {
      searchInput?.removeAttribute('aria-activedescendant');
    }
  };

  const normSearch = (s = '') => String(s || '').normalize('NFKC').replace(/[\u0300-\u036f\u064B-\u065F]/g, '').toLowerCase();

  const renderSearch = (query = '') => {
    if (!searchResults) return;
    const q = normSearch(query.trim());
    const index = buildSearchIndex();
    let allMatches;
    let list;
    if (!q) {
      const quickTitles = [
        'Replicação Semiconservativa do DNA',
        'Transcrição & Splicing',
        'Tradução (Ribossomo 70S/80S)',
        'Estrutura Proteica (1ª, 2ª, 3ª e 4ª)',
        'Bancada: Síntese & ORFs',
        'Dogma Central: Visão Contínua',
        'Lab: CRISPR-Cas9 / Base Editing',
        'Lab: Diagnóstico Molecular (PCR · Gel · Sanger · qPCR · ACMG · Smith-Waterman)',
        'Lab: Farmacogenética CPIC, Mini-NGS/VCF & Trincas',
        'Construtor Interativo de Heredogramas (NSGC)',
        'Simulado ENEM Cronometrado',
        'Casos Clínicos Multi-Etapa'
      ];
      list = quickTitles.map(t => index.find(it => it.title === t)).filter(Boolean);
      if (list.length < 12) list = index.filter(it => it.kind !== 'Referência DNA' && !it.kind.startsWith('Glossário')).slice(0, 12);
      allMatches = index;
    } else {
      allMatches = index.filter((it) =>
        normSearch(it.tTitle).includes(q) || normSearch(it.tSub).includes(q) || normSearch(it.tKind).includes(q) ||
        normSearch(it.title).includes(q) || normSearch(it.sub).includes(q) || normSearch(it.kind).includes(q)
      );
      list = allMatches.slice(0, 12);
    }
    const countEl = $('search-count');
    if (countEl) {
      countEl.textContent = !q
        ? `${list.length} atalhos rápidos (${index.length} resultados no total)`
        : (allMatches.length === 1
          ? '1 resultado'
          : `${list.length}${allMatches.length > list.length ? ` de ${allMatches.length}` : ''} resultados`);
    }
    searchResults.textContent = '';
    activeIdx = list.length ? 0 : -1;
    if (!list.length) {
      const p = document.createElement('p');
      p.className = 'muted-text';
      p.textContent = 'Nenhum termo ou módulo encontrado.';
      searchResults.appendChild(p);
      searchInput?.removeAttribute('aria-activedescendant');
      return;
    }
    list.forEach((it, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = `search-opt-${idx}`;
      b.className = 'search-result-btn';
      b.setAttribute('role', 'option');
      const tag = document.createElement('span');
      tag.className = 'notebook-item-tag mono';
      tag.textContent = it.kind;
      const strong = document.createElement('strong');
      strong.textContent = it.title;
      const sub = document.createElement('small');
      sub.className = 'muted-text';
      sub.textContent = it.sub;
      b.append(tag, strong, sub);
      b.addEventListener('click', () => {
        searchDialog?.close();
        it.act();
      });
      searchResults.appendChild(b);
    });
    syncActiveHighlight();
  };

  const openSearch = () => {
    if (!searchDialog) return;
    renderSearch(searchInput?.value || '');
    if (!cachedAtlasGlossary) {
      loadAtlasGlossaryLazy().then(() => {
        cachedSearchItems = null;
        if (searchDialog.open) renderSearch(searchInput?.value || '');
      });
    }
    if (!searchDialog.open) searchDialog.showModal();
    searchInput?.focus();
    searchInput?.select();
  };

  if (searchInput) {
    searchInput.setAttribute('role', 'combobox');
    searchInput.setAttribute('aria-expanded', 'true');
    searchInput.setAttribute('aria-controls', 'search-results');
    searchInput.addEventListener('input', () => renderSearch(searchInput.value));
    searchInput.addEventListener('keydown', (e) => {
      const btns = [...(searchResults?.querySelectorAll('.search-result-btn') || [])];
      if (!btns.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % btns.length;
        syncActiveHighlight();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + btns.length) % btns.length;
        syncActiveHighlight();
      } else if (e.key === 'Enter' && activeIdx >= 0 && btns[activeIdx]) {
        e.preventDefault();
        btns[activeIdx].click();
      }
    });
  }
  if (searchResults) searchResults.setAttribute('role', 'listbox');

  $('beta-search-btn')?.addEventListener('click', openSearch);
  $('wb-mobile-search-btn')?.addEventListener('click', openSearch);
  $('search-close-btn')?.addEventListener('click', () => searchDialog?.close());

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
      return;
    }
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable || document.querySelector('dialog[open]')) return;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      onToggleProjector?.();
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'r') {
      if (document.body.classList.contains('projector-mode') || !$('view-evaluation')?.hidden || !$('view-atlas')?.hidden) {
        e.preventDefault();
        onToggleCurtain?.();
        return;
      }
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'l' && document.body.classList.contains('projector-mode')) {
      e.preventDefault();
      onToggleLaser?.();
      return;
    }
    if (!$('view-evaluation')?.hidden && !$('eval-tab-core')?.hidden && ['1', '2', '3', '4'].includes(e.key)) {
      const opt = $('eval-options')?.querySelectorAll('.eval-opt-btn')[Number(e.key) - 1];
      opt?.click();
    }
  });

  return { openSearch };
}
