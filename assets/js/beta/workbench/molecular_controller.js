/**
 * assets/js/beta/workbench/molecular_controller.js
 * Controlador completo da Bancada Molecular (DNA Duplex, RNAm, Wild-Type Diff,
 * Proteína, Hidropatia Kyte-Doolittle, ORFs, Edição in-place, Snapshots, Caderno,
 * FASTA, Relatório Markdown e Missões).
 */

import {
  analyzeDna, fetchDiseases, generateRandomCodingDna, alignNeedlemanWunsch,
  formatHgvsVariant, convertCodingToTemplate, complementDna, reverseComplementDna,
  scanRestrictionSites, computeAdvancedBioMetrics, computeCodonUsageRscu,
  FALLBACK_DISEASES, GENETIC_CODES
} from '../bio.js';
import { addRecord, listRecords, deleteRecord, getPref, setPref, getJsonPrefArray } from '../store.js';
import { renderCompositionChart, openAaDialog } from '../ribosome_aa_meta.js';
import { hydrateIcons } from '../icons.js';
import { isHostShelved, unshelveHost } from '../core/dom_shelf.js';
import { downloadBlob, exportSvgAsPng, copyTextSafe, flashButtonFeedback, showBetaToast } from '../core/svg_export.js';
import {
  NT_COL_W, NT_BASE_GAP, NT_CODON_GAP,
  getActiveOrfMeta, resolveEffectiveOrf, sliceWindowProtein, computePrefixPx,
  buildNonCodingSpacerCard, buildNoStartCodonNotice,
  renderDuplexDna, renderMrnaTrack, renderDiffTrack, renderHydropathyChart, classifyMutation
} from './molecular_tracks.js';
import {
  MISSION_CATALOG, MISSION_TITLES, MISSION_TOTAL,
  renderMissionsList
} from './missions_engine.js';

import {
  renderSnapshotsList,
  renderNotebookList,
  exportWorkbenchMarkdownReport,
  initMolecularDuplexEditor,
  highlightDuplexCol,
  recordRecentSequence,
  renderRecentSequences,
  bindFastaDropZone
} from './molecular_editor.js';
import { $, isReducedMotion, csvSafeCell } from '../core/dom_utils.js';

export { MISSION_CATALOG, MISSION_TITLES, MISSION_TOTAL };
const MAX_VISUAL_NT = 360;

export function enforceUppercaseInput(el, preserveHeader = false) {
  if (!el || typeof el.value !== 'string') return;
  const raw = el.value;
  const next = preserveHeader
    ? raw.split('\n').map(line => (line.trimStart().startsWith('>') ? line : line.toUpperCase())).join('\n')
    : raw.toUpperCase();
  if (next !== raw) {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    el.value = next;
    if (typeof start === 'number' && typeof end === 'number') {
      try { el.setSelectionRange(start, end); } catch { /* noop */ }
    }
  }
}

export async function initMolecularWorkbench({
  state,
  setMode,
  setLayer,
  switchLab,
  onStructuralRefresh,
  onOpenProteinStructure,
  onOpenEvalTab,
  onOpenStudio
} = {}) {
  const missionsDone = new Set(getJsonPrefArray('proteinSynthesis.missionsDone', []));
  let onStructuralRefreshCb = onStructuralRefresh || null;
  let autoOpenedBasicMissions = false;
  let tracksNeedRefresh = false;
  let activeMissionLab = 'molecular';
  let missionsShowAll = false;

  function syncMissionsUI() {
    const list = $('wb-missions-list');
    const card = $('wb-missions-card');
    const badge = $('wb-missions-badge');
    const fill = $('wb-mission-prog-fill');
    const cta = $('wb-missions-complete-cta');
    const allDone = missionsDone.size >= MISSION_TOTAL;
    if (badge) {
      badge.textContent = `${missionsDone.size} / ${MISSION_TOTAL}`;
      badge.classList.toggle('is-missions-gold', allDone);
    }
    if (card) card.classList.toggle('is-all-done', allDone);
    if (cta) cta.hidden = !allDone;
    if (fill) {
      fill.style.width = `${Math.min(100, Math.round((missionsDone.size / MISSION_TOTAL) * 100))}%`;
      fill.classList.toggle('is-complete', allDone);
    }
    const ctxBtn = $('wb-missions-filter-ctx');
    const allBtn = $('wb-missions-filter-all');
    if (ctxBtn) {
      ctxBtn.classList.toggle('active', !missionsShowAll);
      ctxBtn.setAttribute('aria-pressed', String(!missionsShowAll));
    }
    if (allBtn) {
      allBtn.classList.toggle('active', missionsShowAll);
      allBtn.setAttribute('aria-pressed', String(missionsShowAll));
    }
    renderMissionsList(list, { doneSet: missionsDone, activeLab: activeMissionLab, showAll: missionsShowAll });
  }

  function setMissionsContextLab(labId) {
    if (!labId || labId === activeMissionLab) return;
    activeMissionLab = labId;
    if (!missionsShowAll) syncMissionsUI();
  }

  function markMissionDone(id) {
    if (!id || !MISSION_TITLES[id] || missionsDone.has(id)) return;
    missionsDone.add(id);
    setPref('proteinSynthesis.missionsDone', JSON.stringify([...missionsDone]));
    syncMissionsUI();
    const badge = $('wb-missions-badge');
    if (badge) {
      badge.classList.remove('is-mission-spark');
      void badge.offsetWidth;
      badge.classList.add('is-mission-spark');
    }
    const title = MISSION_TITLES[id] || id;
    if (missionsDone.size >= MISSION_TOTAL) {
      showBetaToast(`Todas as ${MISSION_TOTAL} missões concluídas! Bancada dominada.`, 'fa-trophy');
    } else {
      showBetaToast(`Missão concluída (${missionsDone.size}/${MISSION_TOTAL}): ${title}!`, 'fa-trophy');
    }
  }

  document.addEventListener('ps:mission', (e) => {
    if (e?.detail?.id) markMissionDone(e.detail.id);
  });

let wbAbortCtrl = null;
let wbDebounceTimer = null;
let lastObservedDna = '';
const wbUndoStack = [];
const wbRedoStack = [];

function pushUndoSnapshot(prevVal) {
  const cleanPrev = String(prevVal || '');
  if (wbUndoStack[wbUndoStack.length - 1] === cleanPrev) return;
  wbUndoStack.push(cleanPrev);
  if (wbUndoStack.length > 25) wbUndoStack.shift();
  wbRedoStack.length = 0;
  const btn = $('wb-undo-btn');
  if (btn) btn.disabled = wbUndoStack.length === 0;
}

async function refreshWorkbench() {
  const input = $('wb-dna-input');
  if (!input) return;
  const compareWt = $('wb-compare-wt')?.checked && Boolean(state.wildDna);
  const isBasicLayer = document.body?.getAttribute('data-layer') === 'basic';
  const isCodingInput = !isBasicLayer && Boolean($('wb-coding-mode')?.checked);
  const rawInput = input.value;
  const bodyRaw = rawInput.replace(/^>.*$/gm, '').replace(/\s+/g, '').toUpperCase();
  const hasU = /U/.test(bodyRaw);
  const invalidCount = bodyRaw.replace(/[ATCGU]/g, '').length;
  const cleaned = bodyRaw.replace(/[^ATCGU]/g, '');
  const raw = isCodingInput ? convertCodingToTemplate(cleaned) : rawInput;

  const dnaHint = $('wb-dna-hint');
  if (dnaHint) {
    if (bodyRaw.length > 0 && cleaned.length === 0) {
      dnaHint.hidden = false;
      dnaHint.className = 'wb-dna-hint is-warn';
      dnaHint.textContent = 'Nenhuma base válida (A, T, C, G) reconhecida — caracteres inválidos ignorados.';
    } else if (hasU) {
      dnaHint.hidden = false;
      dnaHint.className = 'wb-dna-hint is-info';
      dnaHint.textContent = 'RNA detectado (U convertido em T automaticamente). Ative "Entrada 5\'→3\' (NCBI)" se colou RNAm codificante.';
    } else if (invalidCount > 0) {
      dnaHint.hidden = false;
      dnaHint.className = 'wb-dna-hint is-warn';
      dnaHint.textContent = `${invalidCount} caractere(s) não nucleotídico(s) ignorado(s) — apenas A, T, C, G são analisados.`;
    } else {
      dnaHint.hidden = true;
      dnaHint.className = 'wb-dna-hint';
      dnaHint.textContent = '';
    }
  }

  // Se as trilhas moleculares estiverem arquivadas (usuário em outro lab), restaura antes de redesenhar se estiver visível
  const molHidden = Boolean($('lab-panel-molecular')?.hidden);
  if (!molHidden && isHostShelved($('wb-duplex-grid'))) {
    ['wb-duplex-grid', 'wb-track-rna', 'wb-track-diff', 'wb-protein-grid', 'wb-hydropathy-chart'].forEach((tid) => unshelveHost($(tid)));
  }
  if (molHidden && isHostShelved($('wb-duplex-grid'))) {
    tracksNeedRefresh = true;
  } else {
    tracksNeedRefresh = false;
  }

  const welcomeBanner = $('wb-welcome-banner');
  if (welcomeBanner) welcomeBanner.hidden = Boolean(cleaned);
  const emptyGuide = $('wb-ins-empty-guide');
  if (emptyGuide) emptyGuide.hidden = Boolean(cleaned);
  document.querySelector('.wb-visual-tools')?.classList.toggle('is-empty-seq', !cleaned);
  if (cleaned && !autoOpenedBasicMissions && document.body.getAttribute('data-layer') === 'basic') {
    const mCard = $('wb-missions-card');
    if (mCard && !mCard.open) mCard.open = true;
    autoOpenedBasicMissions = true;
  }

  if (wbAbortCtrl) wbAbortCtrl.abort();
  wbAbortCtrl = new AbortController();
  const { signal } = wbAbortCtrl;

  if (!cleaned) {
    state.currentAnalysis = null;
    state.wildAnalysis = null;
    $('wb-seq-header').textContent = 'Nenhuma sequência inserida';
    $('wb-seq-stats').textContent = '0 nt · 0 aa · GC 0%';
    $('wb-duplex-grid').innerHTML = '<span class="empty-track-msg">Digite bases A, T, C, G acima ou escolha uma sequência de referência ao lado.</span>';
    $('wb-track-rna').innerHTML = '<span class="empty-track-msg">Aguardando sequência de DNA molde…</span>';
    $('wb-track-diff').innerHTML = '<span class="empty-track-msg">—</span>';
    $('wb-protein-grid').innerHTML = '<span class="empty-track-msg">Nenhum aminoácido traduzido.</span>';
    $('wb-hydropathy-chart').textContent = 'Insira ao menos 1 códon traduzível para visualizar o perfil.';
    $('wb-orf-list').textContent = '';
    const orfPrev = $('wb-orf-preview');
    if (orfPrev) orfPrev.hidden = true;
    const badge = $('wb-mutation-badge');
    badge.textContent = 'Aguardando sequência';
    badge.classList.remove('is-mut');
    ['ins-nt', 'ins-length', 'ins-gc', 'ins-mw', 'ins-pi', 'ins-charge', 'ins-gravy', 'ins-eps280', 'ins-gc3', 'ins-tm'].forEach((id) => {
      const el = $(id);
      if (el) el.textContent = '—';
    });
    if ($('ins-restriction-box')) $('ins-restriction-box').textContent = 'Nenhum sítio de corte detectado.';
    if ($('ins-rscu-box')) $('ins-rscu-box').textContent = '—';
    renderCompositionChart($('ins-comp-chart'), []);
    return;
  }

  const geneticCode = !isBasicLayer && $('wb-genetic-code')?.value === 'mito_vert' ? 'mito_vert' : 'standard';
  let cur;
  let wild;
  try {
    [cur, wild] = await Promise.all([
      analyzeDna(raw, { signal, geneticCode }),
      compareWt ? analyzeDna(state.wildDna, { signal, geneticCode }) : Promise.resolve(null)
    ]);
  } catch (err) {
    if (err?.name === 'AbortError') return;
    if ($('wb-seq-stats')) {
      $('wb-seq-stats').textContent = `⚠ ${err?.message || 'Limite de requisição ou tamanho excedido'}`;
    }
    return;
  }
  if (!cur) return;
  if (!state.wildDna && cur.dna) state.wildDna = cur.dna;

  state.currentAnalysis = cur;
  state.wildAnalysis = wild;

  const titleText = state.customTitle || (state.activeRef ? `${state.activeRef.gene} — ${state.activeRef.title}` : cur.header);
  const seqHeader = $('wb-seq-header');
  if (seqHeader) {
    seqHeader.textContent = titleText;
    seqHeader.title = `${titleText} (clique duas vezes para renomear)`;
  }
  const trMode = getPref('proteinSynthesis.translationMode', 'ribosomal') === 'fragment' ? 'fragment' : 'ribosomal';
  const trBtn = $('wb-translation-mode-btn');
  if (trBtn) {
    const isFrag = trMode === 'fragment';
    trBtn.textContent = isFrag ? 'Modo: Fragmento' : 'Início: AUG';
    trBtn.setAttribute('aria-pressed', String(isFrag));
    trBtn.classList.toggle('active', isFrag);
  }
  const cmpDna = compareWt ? state.wildDna : '';
  const isAdv = document.body.getAttribute('data-layer') === 'advanced';
  const orfMeta = resolveEffectiveOrf(cur, state.selectedOrfFrame, trMode, isAdv);
  const effectiveAaCount = (orfMeta && orfMeta.hasOrf) ? orfMeta.protein.length : (orfMeta && !orfMeta.hasOrf ? 0 : cur.biochemistry.lengthAa);
  const codeTag = geneticCode === 'mito_vert' ? ' · mtDNA (NCBI #2)' : '';
  const startHint = (orfMeta && orfMeta.hasOrf && orfMeta.fwdStart > 0)
    ? ` · Início ${orfMeta.frame} (+${orfMeta.fwdStart}nt pré-início)`
    : (orfMeta && !orfMeta.hasOrf ? ' · Sem AUG (0 aa)' : '');
  $('wb-seq-stats').textContent = `${cur.lengthNt} nt · ${effectiveAaCount} aa · GC ${cur.gcPercent}%${codeTag}${startHint}`;
  const ctxLabel = `DNA: ${titleText.slice(0, 20)} (${cur.lengthNt} nt)`;
  if ($('crispr-seq-ctx')) $('crispr-seq-ctx').textContent = ctxLabel;
  if ($('res-seq-ctx')) $('res-seq-ctx').textContent = ctxLabel;
  const orfCodeBadge = $('wb-orfs-code-badge');
  if (orfCodeBadge) orfCodeBadge.hidden = geneticCode !== 'mito_vert';

  const orfBanner = $('wb-orf-banner');
  if (orfBanner) {
    if (orfMeta && ((isAdv && state.selectedOrfFrame) || (orfMeta.hasOrf && orfMeta.fwdStart > 0))) {
      orfBanner.hidden = false;
      orfBanner.textContent = orfMeta.isReverse
        ? `Quadro ${orfMeta.frame} · Reverso (5'→3' ←)`
        : (orfMeta.fwdStart > 0
          ? `Quadro ${orfMeta.frame} · Início em +${orfMeta.fwdStart + 1} nt (${orfMeta.fwdStart} nt pré-início)`
          : `Quadro ${orfMeta.frame} · Direto (5'→3' →)`);
    } else {
      orfBanner.hidden = true;
    }
  }
  const isRev = Boolean(orfMeta && orfMeta.isReverse);
  if ($('wb-rna-title')) {
    $('wb-rna-title').textContent = isRev ? "RNA MENSAGEIRO — FITA REVERSA (3' ← 5')" : "RNA MENSAGEIRO (5' → 3')";
  }
  if ($('wb-tx-dir-badge')) {
    $('wb-tx-dir-badge').textContent = isRev ? "Transcrição: ← 5' → 3' (Fita Complementar)" : "Transcrição: 5' → 3' → (Fita Molde)";
  }
  if ($('wb-rna-end-left')) $('wb-rna-end-left').textContent = isRev ? "3'" : "5'";
  if ($('wb-rna-end-right')) $('wb-rna-end-right').textContent = isRev ? "5'" : "3'";
  if ($('wb-protein-dir')) $('wb-protein-dir').textContent = isRev ? 'C←N' : 'N→C';

  // Proteção DOM para sequências muito longas (>360 nt): exibe janela deslizante inclusive com ORF selecionado
  const winBar = $('wb-window-bar');
  const isWindowed = cur.dna.length > MAX_VISUAL_NT;
  if (!isWindowed) state.windowStart = 0;
  else state.windowStart = Math.min(state.windowStart, Math.max(0, Math.floor((cur.dna.length - 1) / MAX_VISUAL_NT) * MAX_VISUAL_NT));
  const winStart = isWindowed ? state.windowStart : 0;
  const winEnd = isWindowed ? Math.min(cur.dna.length, winStart + MAX_VISUAL_NT) : cur.dna.length;
  const visDna = isWindowed ? cur.dna.slice(winStart, winEnd) : cur.dna;
  const visComp = isWindowed ? cur.complementDna.slice(winStart, winEnd) : cur.complementDna;
  const visMrna = isWindowed ? cur.mrna.slice(winStart, winEnd) : cur.mrna;
  const visCmpDna = isWindowed ? cmpDna.slice(winStart, winEnd) : cmpDna;
  if (winBar) {
    winBar.hidden = !isWindowed;
    if (isWindowed) {
      winBar.textContent = '';
      const info = document.createElement('span');
      info.textContent = `Alta performance: exibindo nt ${winStart + 1}–${winEnd} de ${cur.dna.length} (métricas, ORFs e exportações usam 100% da sequência)`;
      const nav = document.createElement('div');
      nav.className = 'wb-compare-group';
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'beta-btn-mini';
      prevBtn.textContent = '◀ Anterior';
      prevBtn.disabled = winStart <= 0;
      prevBtn.addEventListener('click', () => { state.windowStart = Math.max(0, state.windowStart - MAX_VISUAL_NT); refreshWorkbench(); });
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'beta-btn-mini';
      nextBtn.textContent = 'Próxima ▶';
      nextBtn.disabled = winEnd >= cur.dna.length;
      nextBtn.addEventListener('click', () => { state.windowStart = Math.min(cur.dna.length - 1, state.windowStart + MAX_VISUAL_NT); refreshWorkbench(); });
      nav.append(prevBtn, nextBtn);
      winBar.append(info, nav);
    }
  }

  const stopCodonsSet = (GENETIC_CODES[geneticCode] || GENETIC_CODES.standard).stops;
  renderDuplexDna($('wb-duplex-grid'), visDna, visComp, visCmpDna, orfMeta, winStart, cur.dna.length);
  renderMrnaTrack($('wb-track-rna'), visDna, visComp, visMrna, orfMeta, stopCodonsSet, winStart, cur.dna.length);

  renderDiffTrack($('wb-track-diff'), compareWt && wild ? wild.dna : '', visDna, orfMeta, winStart, cur.dna.length, isWindowed);

  const mut = classifyMutation(wild, cur);
  const hgvs = compareWt && wild ? formatHgvsVariant(wild, cur) : '';
  const badge = $('wb-mutation-badge');
  badge.textContent = (!isBasicLayer && hgvs) ? `${mut.label} · ${hgvs}` : mut.label;
  badge.classList.toggle('is-mut', mut.isMut);

  // Verificação automática das Missões Práticas da Bancada
  if (state.activeRef?.id === 'sickle' && cur.dna === state.activeRef.wildDna) {
    const firstCure = !missionsDone.has('hbs_cure');
    markMissionDone('hbs_cure');
    if (firstCure) {
      ['wb-duplex-grid', 'wb-track-rna', 'wb-protein-grid'].forEach((tid) => {
        const el = $(tid);
        if (el) {
          el.classList.remove('is-cured-pulse');
          void el.offsetWidth;
          el.classList.add('is-cured-pulse');
        }
      });
      showBetaToast('HbS → HbA curada! Abra 4ª Ordem para ver a hemácia voltar ao formato normal.', 'fa-trophy');
    }
  }
  if (mut.label.includes('Silenciosa')) markMissionDone('silent_mut');
  if (mut.label.includes('Nonsense')) markMissionDone('nonsense_mut');

  const pGrid = $('wb-protein-grid');
  const prevAaRects = new Map([...pGrid.querySelectorAll('.aa-card[data-codon-idx]')].map((el) => [el.dataset.codonIdx, el.getBoundingClientRect()]));
  pGrid.textContent = '';
  const seqTrackWidth = visDna.length > 0 ? computePrefixPx(visDna.length - 1, visDna.length, orfMeta, winStart, cur.dna.length) + NT_COL_W : 0;
  const diffTrackWidth = compareWt && wild && !isWindowed && wild.dna.length > cur.dna.length
    ? computePrefixPx(wild.dna.length - 1, wild.dna.length, orfMeta, winStart, wild.dna.length) + NT_COL_W
    : seqTrackWidth;
  pGrid.style.minWidth = `${diffTrackWidth}px`;
  const activeProtein = (orfMeta && orfMeta.hasOrf) ? orfMeta.protein : (orfMeta && !orfMeta.hasOrf ? [] : cur.protein);
  const visProtein = sliceWindowProtein(activeProtein, orfMeta, winStart, winEnd, isWindowed);
  const visLeadNt = (orfMeta && orfMeta.hasOrf && orfMeta.fwdStart > winStart && orfMeta.fwdStart < winEnd)
    ? (orfMeta.fwdStart - winStart)
    : 0;
  const leadPx = visLeadNt > 0 ? computePrefixPx(visLeadNt, visDna.length, orfMeta, winStart, cur.dna.length) : 0;
  pGrid.style.paddingLeft = '0px';
  pGrid.style.flexDirection = 'row';
  const orderedProtein = (orfMeta && orfMeta.isReverse) ? [...visProtein].reverse() : visProtein;

  const startLabel = geneticCode === 'mito_vert' ? 'AUG/AUA/AUU/AUC/GUG' : 'AUG';
  if (orfMeta && !orfMeta.hasOrf) {
    pGrid.appendChild(buildNoStartCodonNotice({
      startLabel,
      frame: orfMeta.frame,
      onSwitchFragment: () => {
        setPref('proteinSynthesis.translationMode', 'fragment');
        state.selectedOrfFrame = null;
        window.dispatchEvent(new CustomEvent('beta:settings-changed', { detail: { translationMode: 'fragment' } }));
      }
    }));
  } else {
    const aaClassCss = (t = '') => {
      if (t.includes('Ácido')) return 'aa-cls-acid';
      if (t.includes('Básico')) return 'aa-cls-basic';
      if (t.includes('Polar')) return 'aa-cls-polar';
      return 'aa-cls-apolar';
    };
    const hasAnyMeta = orderedProtein.some((aa) => {
      const idx = aa.position - 1;
      const wAa = wild && wild.protein[idx];
      const isPrimaryFrame = !orfMeta || orfMeta.frame === '+1';
      return (compareWt && isPrimaryFrame && wAa && wAa.abbr !== aa.abbr) || Boolean(aa.mitoReassigned);
    });
    pGrid.classList.toggle('has-aa-meta', hasAnyMeta);
    orderedProtein.forEach((aa) => {
      const idx = aa.position - 1;
      const wAa = wild && wild.protein[idx];
      const isPrimaryFrame = !orfMeta || orfMeta.frame === '+1';
      const changed = compareWt && isPrimaryFrame && wAa && wAa.abbr !== aa.abbr;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `aa-card ${aaClassCss(aa.type)}${changed ? ' aa-mut' : ''}`;
      card.dataset.codonIdx = String(idx);
      card.title = `Clique para ver a fórmula 2D e propriedades de ${aa.name}`;
      const abbr = document.createElement('div');
      abbr.className = 'aa-card-abbr mono';
      abbr.textContent = `${aa.position} · ${aa.abbr}`;
      const name = document.createElement('div');
      name.className = 'aa-card-name';
      name.textContent = aa.name;
      const metaSlot = document.createElement('div');
      metaSlot.className = 'aa-card-meta';
      if (changed) {
        const detail = document.createElement('span');
        detail.className = 'aa-mut-detail';
        detail.textContent = `Antes: ${wAa.abbr}`;
        metaSlot.appendChild(detail);
      } else if (aa.mitoReassigned) {
        const detail = document.createElement('span');
        detail.className = 'aa-mut-detail is-mito';
        detail.textContent = `mtDNA (${aa.codon})`;
        metaSlot.appendChild(detail);
      }
      const type = document.createElement('span');
      type.className = 'aa-card-type';
      type.textContent = aa.type;
      const kdVal = Number(aa.kd ?? 0);
      const spark = document.createElement('span');
      spark.className = 'aa-kd-spark';
      spark.setAttribute('data-visible-layers', 'advanced');
      spark.title = `Hidropatia Kyte-Doolittle: ${kdVal >= 0 ? '+' : ''}${kdVal.toFixed(1)}`;
      const sparkBar = document.createElement('span');
      sparkBar.className = `aa-kd-spark-bar${kdVal > 0 ? ' is-hydrophobic' : ''}`;
      sparkBar.style.width = `${Math.max(12, Math.min(100, Math.round((Math.abs(kdVal) / 4.5) * 100)))}%`;
      spark.appendChild(sparkBar);
      card.append(abbr, name, metaSlot, type, spark);
      card.addEventListener('click', () => openAaDialog(aa, changed ? wAa : null));
      pGrid.appendChild(card);
    });

    // Cartão explícito de Códon de Parada (STOP)
    const stopCodon = (!orfMeta || orfMeta.frame === '+1')
      ? (cur.codons || []).find(c => c.abbr === 'STOP')
      : (orfMeta && orfMeta.hasStop ? { name: 'Parada (STOP)', codon: 'STOP' } : null);
    if (stopCodon) {
      const stopCard = document.createElement('div');
      stopCard.className = 'aa-card aa-stop';
      stopCard.dataset.codonIdx = String(activeProtein.length);
      const sAbbr = document.createElement('div');
      sAbbr.className = 'aa-card-abbr mono';
      sAbbr.textContent = '■ STOP';
      const sName = document.createElement('div');
      sName.className = 'aa-card-name';
      sName.textContent = stopCodon.name || 'Códon de Parada';
      const sMeta = document.createElement('div');
      sMeta.className = 'aa-card-meta';
      const sType = document.createElement('span');
      sType.className = 'aa-card-type mono';
      sType.textContent = stopCodon.codon || 'Término';
      stopCard.append(sAbbr, sName, sMeta, sType);
      if (orfMeta?.isReverse) pGrid.prepend(stopCard);
      else pGrid.appendChild(stopCard);
    }

    // Cartão tracejado inicial (frameshift 1nt/2nt ou 5'-UTR/3'-UTR) mantendo alinhamento exato códon ↔ AA
    if (leadPx > 0 && orfMeta?.hasOrf) {
      const leadRole = orfMeta.isReverse ? 'lead_utr3_rev' : (visLeadNt <= 2 ? 'lead_fs' : 'lead_utr5');
      pGrid.prepend(buildNonCodingSpacerCard({
        ntCount: visLeadNt,
        widthPx: Math.max(NT_COL_W, leadPx - NT_CODON_GAP),
        role: leadRole,
        frame: orfMeta.frame,
        startCodon: startLabel,
        offset: orfMeta.offset || 0
      }));
    }

    // Espaço reservado final (trinca incompleta 1–2 nt ou região pós-ORF/5'-UTR reversa)
    if (!isWindowed && orfMeta?.hasOrf && orfMeta.fwdEnd < cur.dna.length) {
      const trailNt = cur.dna.length - orfMeta.fwdEnd;
      const trailStartPx = computePrefixPx(orfMeta.fwdEnd, cur.dna.length, orfMeta, 0, cur.dna.length);
      const trailW = Math.max(NT_COL_W, seqTrackWidth - trailStartPx);
      const trailRole = orfMeta.isReverse ? 'trail_utr5_rev' : (stopCodon ? 'trail_utr3' : 'trail_incomplete');
      pGrid.appendChild(buildNonCodingSpacerCard({
        ntCount: trailNt,
        widthPx: trailW,
        role: trailRole,
        frame: orfMeta.frame,
        startCodon: startLabel,
        offset: orfMeta.offset || 0
      }));
    } else {
      const remBases = (!stopCodon && !orfMeta) ? (cur.dna.length % 3) : 0;
      if (remBases > 0) {
        const remW = remBases === 1 ? NT_COL_W : (NT_COL_W * 2 + NT_BASE_GAP);
        pGrid.appendChild(buildNonCodingSpacerCard({ ntCount: remBases, widthPx: remW, role: 'trail_incomplete', frame: '+1' }));
      }
    }
    if (prevAaRects.size > 0) {
      import('../linked_lens_bus.js').then((m) => m.runFrameshiftFlip?.(pGrid, prevAaRects)).catch(() => {});
    }
  }

  if ($('ins-nt')) $('ins-nt').textContent = `${cleaned.length} nt`;
  $('ins-length').textContent = `${effectiveAaCount} aa`;
  $('ins-gc').textContent = `${cur.gcPercent}%`;
  $('ins-mw').textContent = `${cur.biochemistry.mwKda} kDa`;
  $('ins-pi').textContent = String(cur.biochemistry.pI);
  $('ins-charge').textContent = `${cur.biochemistry.netCharge74 >= 0 ? '+' : ''}${cur.biochemistry.netCharge74}`;
  $('ins-gravy').textContent = String(cur.biochemistry.gravy);
  $('wb-gravy-badge').textContent = `GRAVY: ${cur.biochemistry.gravy}`;
  const advBio = computeAdvancedBioMetrics(cur);
  if ($('ins-eps280')) {
    if (advBio.nCys >= 2) {
      $('ins-eps280').textContent = `${advBio.eps280Ox} (ox) / ${advBio.eps280Red} (red)`;
    } else if (advBio.eps280Red === 0 && cur.biochemistry.lengthAa > 0) {
      $('ins-eps280').textContent = '0 (sem W/Y/C)';
    } else {
      $('ins-eps280').textContent = String(advBio.eps280Red);
    }
  }
  if ($('ins-gc3')) $('ins-gc3').textContent = `${advBio.gc3Percent}%`;
  if ($('ins-tm')) $('ins-tm').textContent = advBio.primerTm ? `${advBio.primerTm} °C` : '—';
  const restBox = $('ins-restriction-box');
  if (restBox) {
    const dig = scanRestrictionSites(cur.complementDna || '');
    if (dig.hits.length) {
      const hitList = dig.hits.map(h => `${h.enzyme} (${h.site} @ nt ${h.start}, ${h.overhang})`).join(' · ');
      restBox.textContent = `${hitList} | Fragmentos (gel): ${dig.fragments.join(' + ')} pb`;
    } else {
      restBox.textContent = 'Nenhum sítio palindrômico clássico (EcoRI/BamHI/HindIII/PstI/XbaI/SalI/SmaI/NotI) detectado.';
    }
  }
  const rscuBox = $('ins-rscu-box');
  if (rscuBox) {
    const codonCount = cur.protein.length;
    if (codonCount === 0) {
      rscuBox.classList.remove('is-rscu-notice');
      rscuBox.textContent = '—';
    } else if (codonCount < 50) {
      rscuBox.classList.add('is-rscu-notice');
      rscuBox.textContent = `Amostra curta (${codonCount} códons) — RSCU robusto requer ≥50 códons.`;
    } else {
      const rscu = computeCodonUsageRscu(cur);
      rscuBox.classList.remove('is-rscu-notice');
      rscuBox.textContent = rscu.length
        ? rscu.slice(0, 8).map(r => `${r.codon}(${r.abbr}): ${r.rscu}`).join(' · ')
        : '—';
    }
  }
  renderCompositionChart($('ins-comp-chart'), activeProtein);

  const activeHydro = (orfMeta && orfMeta.hasOrf)
    ? activeProtein.map(p => ({ pos: p.position, abbr: p.abbr, kd: p.kd }))
    : (isWindowed ? cur.biochemistry.hydropathyProfile.slice(winAaStart, winAaEnd) : cur.biochemistry.hydropathyProfile);
  const hasStopInActive = (!orfMeta || orfMeta.frame === '+1')
    ? Boolean((cur.codons || []).some(c => c.abbr === 'STOP'))
    : Boolean(orfMeta && orfMeta.hasStop);
  renderHydropathyChart(
    activeHydro,
    compareWt && (!orfMeta || orfMeta.frame === '+1') && wild
      ? (isWindowed ? wild.biochemistry.hydropathyProfile.slice(winAaStart, winAaEnd) : wild.biochemistry.hydropathyProfile)
      : null,
    {
      leadPx,
      isReverse: Boolean(orfMeta && orfMeta.isReverse),
      isSameAsWt: Boolean(wild && wild.dna === cur.dna),
      hasStop: hasStopInActive && !isWindowed,
      minTotalW: diffTrackWidth,
      codonOffset: (orfMeta && orfMeta.hasOrf) ? Math.floor(orfMeta.fwdStart / 3) : 0
    }
  );

  const orfList = $('wb-orf-list');
  const orfPrev = $('wb-orf-preview');
  orfList.textContent = '';
  const selectedOrfObj = (cur.orfs || []).find(o => o.frame === state.selectedOrfFrame);
  if (orfPrev) {
    if (selectedOrfObj) {
      orfPrev.hidden = false;
      const shiftNote = selectedOrfObj.offset > 0
        ? `Deslocamento de quadro (+${selectedOrfObj.offset} nt): altera o agrupamento das trincas (frameshift de leitura).`
        : 'Quadro alinhado ao início da fita (sem deslocamento).';
      if (selectedOrfObj.hasOrf) {
        const ntCount = selectedOrfObj.fwdEnd - selectedOrfObj.fwdStart;
        orfPrev.textContent = `Quadro ${selectedOrfObj.frame} (${selectedOrfObj.isReverse ? 'Reverso ← 5\'→3\'' : 'Direto → 5\'→3\''}) · Início–Fim: nt ${selectedOrfObj.fwdStart + 1}–${selectedOrfObj.fwdEnd} · ${selectedOrfObj.lengthAa} aa (${ntCount} nt) · ${shiftNote} · Peptídeo: ${selectedOrfObj.preview}`;
      } else {
        orfPrev.textContent = `Quadro ${selectedOrfObj.frame}: nenhum códon de iniciação (${startLabel}) encontrado. ${shiftNote}`;
      }
    } else {
      orfPrev.hidden = true;
    }
  }
  (cur.orfs || []).forEach((orf) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `orf-item${state.selectedOrfFrame === orf.frame ? ' active' : ''}`;
    const left = document.createElement('span');
    left.className = 'orf-frame-col mono';
    left.textContent = `${orf.frame} · ${orf.isReverse ? "5'→3'" : "3'→5'"}`;
    const right = document.createElement('span');
    right.className = 'orf-len-col mono';
    if (orf.hasOrf) {
      const ntCount = orf.fwdEnd - orf.fwdStart;
      right.textContent = `${orf.lengthAa} aa · ${ntCount} nt`;
      row.title = `Quadro ${orf.frame} (${orf.strand}) · nt ${orf.fwdStart + 1}–${orf.fwdEnd} · ${orf.lengthAa} aa / ${ntCount} nt`;
    } else {
      right.textContent = geneticCode === 'mito_vert' ? 'Sem Início' : 'Sem AUG';
      row.title = `Quadro ${orf.frame} (${orf.strand}) · Sem códon de início (${startLabel})`;
    }
    row.append(left, right);
    row.addEventListener('click', () => {
      state.selectedOrfFrame = (state.selectedOrfFrame === orf.frame) ? null : orf.frame;
      refreshWorkbench();
    });
    orfList.appendChild(row);
  });
  if (cur.dna && cur.dna.length >= 9) {
    recordRecentSequence(cur.dna, state.customTitle || state.activeRef?.gene || '');
    renderRecentSequences({
      $,
      onSelect: (item) => {
        pushUndoSnapshot($('wb-dna-input')?.value || '');
        loadSequenceInWorkbench({ dna: item.dna, wildDna: item.dna, activeRef: null, customTitle: item.label || 'Sequência Recente' });
      }
    });
  }
  onStructuralRefreshCb?.();
}

const writeTemplateToInput = (templateDna) => {
  const seq = String(templateDna || '');
  const isBasic = document.body?.getAttribute('data-layer') === 'basic';
  const isCoding = !isBasic && Boolean($('wb-coding-mode')?.checked);
  const val = isCoding ? complementDna(seq) : seq;
  if ($('wb-dna-input')) $('wb-dna-input').value = val;
  lastObservedDna = val;
  state.ribosomeOverride = null;
  return val;
};

const renderSnapshots = () => renderSnapshotsList({ $, listRecords, pushUndoSnapshot, state, setLastObservedDna: (v) => { lastObservedDna = v; }, writeTemplateToInput, refreshWorkbench });
const renderNotebook = () => renderNotebookList({ $, listRecords, deleteRecord });
const exportMarkdownReport = () => exportWorkbenchMarkdownReport({ $, state, showBetaToast, downloadBlob, classifyMutation, formatHgvsVariant, computeAdvancedBioMetrics, scanRestrictionSites, computeCodonUsageRscu, GENETIC_CODES });

  syncMissionsUI();

  // Compatibilidade interna com callbacks externos
  const openProteinStructureModal = (lv) => onOpenProteinStructure?.(lv);
  const pedagogyApi = { switchEvalTab: (tab) => onOpenEvalTab?.(tab) };

  state.diseases = FALLBACK_DISEASES.slice();
  fetchDiseases().then((items) => {
    if (Array.isArray(items) && items.length) state.diseases = items;
  }).catch(() => {});
  const refList = $('wb-ref-list');
  const mobileRefSel = $('wb-mobile-ref-select');
  const selectReferenceDisease = (d, activeBtn = null) => {
    if (!d) return;
    pushUndoSnapshot($('wb-dna-input').value);
    refList.querySelectorAll('.ref-item').forEach(el => el.classList.toggle('active', el === activeBtn || el.dataset.refId === d.id));
    if (mobileRefSel) mobileRefSel.value = d.id;
    state.activeRef = d;
    state.customTitle = '';
    state.selectedOrfFrame = null;
    state.wildDna = d.wildDna;
    writeTemplateToInput(d.mutDna);
    if ($('wb-compare-wt')) $('wb-compare-wt').checked = true;
    refreshWorkbench();
    if (window.innerWidth <= 1200) {
      const targetEl = $('lab-panel-molecular') || $('wb-dna-input');
      if (targetEl) {
        const reduce = isReducedMotion();
        targetEl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        targetEl.classList.remove('is-flash-focus');
        void targetEl.offsetWidth;
        targetEl.classList.add('is-flash-focus');
        setTimeout(() => targetEl.classList.remove('is-flash-focus'), 650);
      }
      showBetaToast(`${d.gene} carregada na Bancada.`, 'fa-dna');
    }
  };
  state.diseases.forEach((d) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ref-item';
    btn.dataset.refId = d.id || '';
    btn.textContent = `${d.gene} · ${d.title}`;
    btn.addEventListener('click', () => selectReferenceDisease(d, btn));
    refList.appendChild(btn);
    if (mobileRefSel) {
      const opt = document.createElement('option');
      opt.value = d.id || '';
      opt.textContent = `${d.gene} · ${d.title}`;
      mobileRefSel.appendChild(opt);
    }
  });
  mobileRefSel?.addEventListener('change', (e) => {
    const found = state.diseases.find(d => d.id === e.target.value);
    if (found) selectReferenceDisease(found);
  });

  // Renomear título da sequência com duplo clique
  const seqHeaderEl = $('wb-seq-header');
  if (seqHeaderEl) {
    seqHeaderEl.addEventListener('dblclick', () => {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'wb-title-input';
      inp.value = seqHeaderEl.textContent;
      const commitTitle = () => {
        const val = inp.value.trim();
        if (val) state.customTitle = val;
        inp.replaceWith(seqHeaderEl);
        seqHeaderEl.textContent = state.customTitle || (state.activeRef ? `${state.activeRef.gene} — ${state.activeRef.title}` : 'Sequência Sem Título');
      };
      inp.addEventListener('blur', commitTitle);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') inp.blur();
        if (e.key === 'Escape') { inp.value = seqHeaderEl.textContent; inp.blur(); }
      });
      seqHeaderEl.replaceWith(inp);
      inp.focus();
      inp.select();
    });
  }

  $('wb-dna-input').addEventListener('input', (e) => {
    enforceUppercaseInput(e.target);
    pushUndoSnapshot(lastObservedDna);
    lastObservedDna = $('wb-dna-input').value;
    state.ribosomeOverride = null;
    clearTimeout(wbDebounceTimer);
    wbDebounceTimer = setTimeout(refreshWorkbench, 110);
  });
  $('fasta-textarea')?.addEventListener('input', (e) => enforceUppercaseInput(e.target, true));
  $('wb-compare-wt').addEventListener('change', refreshWorkbench);
  $('wb-genetic-code')?.addEventListener('change', refreshWorkbench);
  if ($('wb-set-wt-btn')) {
    $('wb-set-wt-btn').addEventListener('click', () => {
      const raw = $('wb-dna-input').value.toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
      if (!raw) return;
      state.wildDna = $('wb-coding-mode')?.checked ? convertCodingToTemplate(raw) : raw;
      if ($('wb-compare-wt')) $('wb-compare-wt').checked = true;
      refreshWorkbench();
    });
  }

  // Scroll horizontal sincronizado com barra visível apenas no último campo rolado/em foco
  const scrollEls = [$('wb-scroll-dna'), $('wb-scroll-rna'), $('wb-scroll-diff'), $('wb-scroll-protein'), $('wb-scroll-hydro')].filter(Boolean);
  let syncingScroll = false;
  const setActiveScroller = (activeEl) => {
    scrollEls.forEach(el => el.classList.toggle('scroll-active', el === activeEl));
  };
  scrollEls.forEach((src) => {
    src.addEventListener('mouseenter', () => setActiveScroller(src));
    src.addEventListener('scroll', () => {
      setActiveScroller(src);
      if (syncingScroll) return;
      syncingScroll = true;
      const left = src.scrollLeft;
      scrollEls.forEach((dst) => {
        if (dst !== src) dst.scrollLeft = left;
      });
      syncingScroll = false;
    });
  });
  document.querySelectorAll('.base-insert-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      pushUndoSnapshot($('wb-dna-input').value);
      $('wb-dna-input').value += btn.dataset.base;
      lastObservedDna = $('wb-dna-input').value;
      refreshWorkbench();
    });
  });
  $('wb-undo-btn')?.addEventListener('click', () => {
    if (!wbUndoStack.length) return;
    const cur = $('wb-dna-input').value;
    wbRedoStack.push(cur);
    if (wbRedoStack.length > 25) wbRedoStack.shift();
    const prev = wbUndoStack.pop();
    $('wb-undo-btn').disabled = wbUndoStack.length === 0;
    $('wb-dna-input').value = prev;
    lastObservedDna = prev;
    refreshWorkbench();
  });
  document.addEventListener('keydown', (e) => {
    if (!e || !(e.ctrlKey || e.metaKey) || document.body?.getAttribute('data-active-mode') !== 'workbench') return;
    const isRedo = (e.key.toLowerCase() === 'y' && !e.shiftKey) || (e.key.toLowerCase() === 'z' && e.shiftKey);
    if (!isRedo || !wbRedoStack.length) return;
    e.preventDefault();
    const next = wbRedoStack.pop();
    wbUndoStack.push($('wb-dna-input').value);
    if ($('wb-undo-btn')) $('wb-undo-btn').disabled = false;
    $('wb-dna-input').value = next;
    lastObservedDna = next;
    refreshWorkbench();
  });
  $('wb-copy-coding-btn')?.addEventListener('click', () => {
    const seq = state.currentAnalysis?.complementDna || '';
    if (!seq) return showBetaToast('Insira uma sequência na Bancada primeiro.', 'fa-exclamation-triangle');
    copyTextSafe(seq, $('wb-copy-coding-btn'));
  });
  $('wb-copy-revcomp-btn')?.addEventListener('click', () => {
    const comp = state.currentAnalysis?.complementDna || '';
    const revComp = comp ? reverseComplementDna(comp) : '';
    if (!revComp) return showBetaToast('Insira uma sequência na Bancada primeiro.', 'fa-exclamation-triangle');
    copyTextSafe(revComp, $('wb-copy-revcomp-btn'));
  });
  $('wb-copy-prot1-btn')?.addEventListener('click', () => {
    const aa1 = (state.currentAnalysis?.protein || []).map(p => p.aa).join('');
    if (!aa1) return showBetaToast('Nenhum aminoácido traduzido para copiar.', 'fa-exclamation-triangle');
    copyTextSafe(aa1, $('wb-copy-prot1-btn'));
  });
  $('wb-share-btn')?.addEventListener('click', async () => {
    const seq = (state.currentAnalysis?.dna || $('wb-dna-input').value || '').trim().toUpperCase().replace(/[^ATCG]/g, '').slice(0, 600);
    const params = new URLSearchParams();
    params.set('mode', 'workbench');
    params.set('lab', $('view-workbench')?.dataset.activeLab || 'molecular');
    params.set('layer', document.body.getAttribute('data-layer') || 'intermediate');
    const shareCode = $('wb-genetic-code')?.value || 'standard';
    if (shareCode === 'mito_vert') params.set('code', 'mito_vert');
    if ($('wb-coding-mode')?.checked) params.set('coding', '1');
    const langNow = document.documentElement?.lang || 'pt-BR';
    if (langNow && langNow !== 'pt-BR') params.set('lang', langNow);
    const curTurma = new URLSearchParams(location.search).get('turma');
    if (curTurma) params.set('turma', curTurma);
    if (seq) params.set('seq', seq);
    const url = `${location.origin}${location.pathname}?${params.toString()}`;
    try { await navigator.clipboard?.writeText(url); } catch { /* fallback */ }
    flashButtonFeedback($('wb-share-btn'), '<i class="fas fa-check" aria-hidden="true"></i> Copiado!');
    showBetaToast('Link da atividade copiado! Cole no Classroom, Moodle ou WhatsApp.', 'fa-link');
  });
  $('wb-export-fasta-btn')?.addEventListener('click', () => {
    const cur = state.currentAnalysis;
    if (!cur) return;
    const baseName = (cur.header || 'ProteinSynthesis').replace(/\s+/g, '_');
    // Convenção universal IUPAC/NCBI FASTA: sempre 5'→3' (DNA codificante + RNAm)
    const fasta = `>${baseName}_DNA_coding_5to3\n${cur.complementDna}\n>${baseName}_mRNA_5to3\n${cur.mrna}\n`;
    downloadBlob(new Blob([fasta], { type: 'text/plain;charset=utf-8' }), 'sequencia-proteinsynthesis.fasta');
  });
  $('wb-export-csv-btn')?.addEventListener('click', () => {
    const cur = state.currentAnalysis;
    if (!cur) return;
    const rows = ['Pos,Codon,Aminoacido,Sigla,Classe,MW_Da,KyteDoolittle'];
    (cur.protein || []).forEach((aa) => {
      rows.push([aa.position, aa.codon, aa.name, aa.abbr, aa.type, aa.mw, aa.kd].map(csvSafeCell).join(','));
    });
    downloadBlob(new Blob(['\uFEFF' + rows.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }), 'proteina-proteinsynthesis.csv');
  });
  $('wb-export-json-btn')?.addEventListener('click', () => {
    if (!state.currentAnalysis) return;
    downloadBlob(new Blob([JSON.stringify(state.currentAnalysis, null, 2)], { type: 'application/json;charset=utf-8' }), 'analise-proteinsynthesis.json');
  });
  $('wb-export-md-btn')?.addEventListener('click', exportMarkdownReport);
  $('wb-hydro-window')?.addEventListener('change', refreshWorkbench);
  $('wb-save-note-btn')?.addEventListener('click', async () => {
    const cur = state.currentAnalysis;
    if (!cur) return;
    const mut = classifyMutation(state.wildAnalysis, cur);
    const hgvs = state.wildAnalysis ? formatHgvsVariant(state.wildAnalysis, cur) : '';
    const txt = `[Bancada] ${cur.header} (${cur.lengthNt} nt, ${cur.biochemistry.lengthAa} aa) · ${mut.label}${hgvs ? ` · ${hgvs}` : ''} · DNA: ${cur.dna.slice(0, 36)}`;
    await addRecord('notebook', { text: txt, chapter: 'workbench', chapterTag: 'Bancada' });
    await renderNotebook();
    flashButtonFeedback($('wb-save-note-btn'), '<i class="fas fa-check" aria-hidden="true"></i> Salvo!');
  });
  $('wb-hydro-png-btn')?.addEventListener('click', () => {
    exportSvgAsPng($('wb-hydropathy-chart')?.querySelector('svg'), 'hidropatia-kyte-doolittle.png');
  });
  let lastRandomNtLen = 0;
  $('wb-random-btn').addEventListener('click', () => {
    pushUndoSnapshot($('wb-dna-input').value);
    const geneticCode = $('wb-genetic-code')?.value || 'standard';
    const dna = generateRandomCodingDna(null, { geneticCode, prevLengthNt: lastRandomNtLen });
    lastRandomNtLen = dna.length;
    state.activeRef = null;
    state.customTitle = '';
    state.selectedOrfFrame = null;
    state.wildDna = dna;
    writeTemplateToInput(dna);
    refreshWorkbench();
  });

  const loadCodingDemo = async () => {
    const dna = state.diseases[0]?.wildDna || generateRandomCodingDna(6);
    state.activeRef = state.diseases[0] || null;
    state.customTitle = '';
    state.selectedOrfFrame = null;
    state.wildDna = dna;
    writeTemplateToInput(dna);
    await refreshWorkbench();
  };

  $('wb-snapshot-btn')?.addEventListener('click', async () => {
    const canonicalDna = state.currentAnalysis?.dna || $('wb-dna-input').value;
    await addRecord('snapshots', { label: state.activeRef ? state.activeRef.gene : 'Custom', dna: canonicalDna });
    await renderSnapshots();
    flashButtonFeedback($('wb-snapshot-btn'), '<i class="fas fa-check" aria-hidden="true"></i> Salvo!');
    showBetaToast('Snapshot salvo offline em Sequências Salvas.', 'fa-camera');
  });

  // FASTA Modal
  const dialog = $('fasta-dialog');
  $('wb-open-fasta').addEventListener('click', () => dialog.showModal());
  $('fasta-close-btn')?.addEventListener('click', () => dialog.close());
  $('fasta-confirm-btn').addEventListener('click', async () => {
    pushUndoSnapshot($('wb-dna-input').value);
    const rawFasta = $('fasta-textarea').value;
    const isCoding = Boolean($('wb-coding-mode')?.checked);
    const stripped = rawFasta.replace(/^>.*$/gm, '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
    if (!stripped) { dialog.close(); return; }
    try {
      const res = await analyzeDna(isCoding ? convertCodingToTemplate(stripped) : rawFasta);
      state.activeRef = null;
      state.customTitle = '';
      state.selectedOrfFrame = null;
      state.wildDna = res.dna;
      // Evita dupla conversão: quando modo NCBI 5'→3' está ativo, grava a fita codificante 5'→3' no input!
      const inputVal = isCoding ? (res.complementDna || stripped) : res.dna;
      $('wb-dna-input').value = inputVal;
      lastObservedDna = inputVal;
      dialog.close();
      await refreshWorkbench();
    } catch (err) {
      dialog.close();
      if ($('wb-seq-stats')) $('wb-seq-stats').textContent = `⚠ ${err?.message || 'Erro ao analisar FASTA'}`;
    }
  });

  $('onb-profile-em')?.addEventListener('click', () => {
    setLayer('basic');
    document.querySelector('#wb-ref-list .ref-item')?.click();
    showBetaToast('Perfil Escola / ENEM (Camada Básica) aplicado com caso HbS.', 'fa-user-graduate');
  });
  $('onb-profile-grad')?.addEventListener('click', () => {
    setLayer('intermediate');
    const catalog = state.diseases.length ? state.diseases : FALLBACK_DISEASES;
    const cftr = catalog.find(d => d.id === 'cftr');
    if (cftr) {
      pushUndoSnapshot($('wb-dna-input').value);
      state.activeRef = cftr;
      state.wildDna = cftr.wildDna;
      writeTemplateToInput(cftr.mutDna);
      refreshWorkbench();
    }
    showBetaToast('Perfil Graduação (Camada Intermediária) aplicado com caso CFTR.', 'fa-flask');
  });
  $('onb-profile-prof')?.addEventListener('click', async () => {
    setLayer('intermediate');
    await setMode('evaluation');
    pedagogyApi?.switchEvalTab('bncc');
    showBetaToast('Modo Docente ativo! Use P para Projetor e R para Cortina de Resposta.', 'fa-chalkboard-teacher');
  });
  $('wb-go-atlas-btn')?.addEventListener('click', () => setMode('atlas'));
  $('wb-load-hbs-btn')?.addEventListener('click', () => {
    document.querySelector('#wb-ref-list .ref-item')?.click();
  });
  $('wb-mission-grad-btn')?.addEventListener('click', () => {
    setLayer('advanced');
    const catalog = state.diseases.length ? state.diseases : FALLBACK_DISEASES;
    const cftr = catalog.find(d => d.id === 'cftr');
    if (cftr) {
      pushUndoSnapshot($('wb-dna-input').value);
      state.activeRef = cftr;
      state.wildDna = cftr.wildDna;
      writeTemplateToInput(cftr.mutDna);
      refreshWorkbench();
    }
  });
  $('wb-mission-pos-btn')?.addEventListener('click', () => {
    setLayer('advanced');
    const catalog = state.diseases.length ? state.diseases : FALLBACK_DISEASES;
    const ext = catalog.find(d => d.id === 'hbb_crispr') || catalog[catalog.length - 1];
    if (ext) {
      pushUndoSnapshot($('wb-dna-input').value);
      state.activeRef = ext;
      state.wildDna = ext.wildDna;
      writeTemplateToInput(ext.mutDna);
      refreshWorkbench();
      document.querySelector('#beta-lab-switcher [data-lab="crispr"]')?.click();
      $('crispr-scan-btn')?.click();
    }
  });
  $('wb-welcome-repl-btn')?.addEventListener('click', async () => {
    if (!state.currentAnalysis?.dna) await loadCodingDemo();
    $('wb-replication-btn')?.click();
  });
  document.querySelectorAll('[data-open-ribo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!state.currentAnalysis?.dna) await loadCodingDemo();
      setMode('workbench');
      document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
      $('wb-ribosome-btn')?.click();
    });
  });

  // Fechar menu Exportar / Salvar ao clicar fora, pressionar Esc ou clicar em uma ação
  const exportMenu = $('wb-export-menu');
  if (exportMenu) {
    exportMenu.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delay = (btn.id === 'wb-share-btn' || btn.id === 'wb-save-note-btn' || btn.id === 'wb-snapshot-btn') ? 550 : 60;
        setTimeout(() => { exportMenu.open = false; }, delay);
      });
    });
    document.addEventListener('click', (e) => {
      if (exportMenu.open && !exportMenu.contains(e.target)) exportMenu.open = false;
    });
  }

  initMolecularDuplexEditor({ $, pushUndoSnapshot, refreshWorkbench, setLastObservedDna: (v) => { lastObservedDna = v; }, exportMenu });
  const refreshRecentBar = () => renderRecentSequences({
    $,
    onSelect: (item) => {
      pushUndoSnapshot($('wb-dna-input')?.value || '');
      loadSequenceInWorkbench({ dna: item.dna, wildDna: item.dna, activeRef: null, customTitle: item.label || 'Sequência Recente' });
    }
  });
  refreshRecentBar();
  $('wb-translation-mode-btn')?.addEventListener('click', () => {
    const curMode = getPref('proteinSynthesis.translationMode', 'ribosomal') === 'fragment' ? 'fragment' : 'ribosomal';
    const next = curMode === 'fragment' ? 'ribosomal' : 'fragment';
    setPref('proteinSynthesis.translationMode', next);
    if (next === 'fragment') state.selectedOrfFrame = null;
    window.dispatchEvent(new CustomEvent('beta:settings-changed', { detail: { translationMode: next } }));
  });
  $('wb-basic-reopen-tour-btn')?.addEventListener('click', () => {
    setPref('proteinSynthesis.basicTourDismissed', '0');
    const card = $('wb-basic-tour-card');
    if (card) card.hidden = false;
    $('wb-basic-reopen-tour-btn').hidden = true;
  });
  window.addEventListener('beta:settings-changed', (ev) => {
    const d = ev?.detail || {};
    if ('showRecentSeqs' in d || d.reset || d.restored) refreshRecentBar();
    if ('translationMode' in d || d.reset || d.restored) refreshWorkbench();
  });
  bindFastaDropZone({
    dropEl: $('wb-dna-dropzone'),
    showBetaToast,
    onLoadFasta: ({ header, dna, fileName }) => {
      pushUndoSnapshot($('wb-dna-input')?.value || '');
      const isBasic = document.body?.getAttribute('data-layer') === 'basic';
      const isCoding = !isBasic && Boolean($('wb-coding-mode')?.checked);
      const wildDna = isCoding ? convertCodingToTemplate(dna) : dna;
      loadSequenceInWorkbench({ dna, wildDna, activeRef: null, customTitle: header || fileName || 'FASTA', isRawInput: isCoding });
    }
  });

  $('wb-coding-mode')?.addEventListener('change', refreshWorkbench);

  const loadSequenceInWorkbench = async ({ dna, wildDna, activeRef = null, customTitle = '', compareWt, isRawInput = false, geneticCode }) => {
    state.activeRef = activeRef;
    state.selectedOrfFrame = null;
    state.customTitle = customTitle;
    if (geneticCode && $('wb-genetic-code')) $('wb-genetic-code').value = geneticCode;
    if (wildDna !== undefined) state.wildDna = wildDna;
    if (isRawInput) {
      if ($('wb-dna-input')) $('wb-dna-input').value = dna;
      lastObservedDna = dna;
      state.ribosomeOverride = null;
    } else {
      writeTemplateToInput(dna);
    }
    if (compareWt !== undefined && $('wb-compare-wt')) $('wb-compare-wt').checked = compareWt;
    await refreshWorkbench();
  };

  const applyEditedDna = (newInputDna) => {
    pushUndoSnapshot($('wb-dna-input').value);
    $('wb-dna-input').value = newInputDna;
    lastObservedDna = newInputDna;
    state.ribosomeOverride = null;
    markMissionDone('crispr_edit');
    switchLab?.('molecular');
    refreshWorkbench();
  };

  const selectDiseaseByObj = (d) => {
    if (!d) return;
    selectReferenceDisease(d);
  };

  const clearMissions = () => {
    missionsDone.clear();
    setPref('proteinSynthesis.missionsDone', '[]');
    syncMissionsUI();
  };

  const startMission = async (missionId) => {
    await setMode?.('workbench');
    if (missionId === 'hbs_cure') {
      switchLab?.('molecular');
      const sickle = (state.diseases || []).find(d => d.id === 'sickle');
      if (sickle) selectReferenceDisease(sickle);
      else document.querySelector('#wb-ref-list .ref-item[data-ref-id="sickle"]')?.click();
      setTimeout(() => highlightDuplexCol(20), 60);
      showBetaToast('Base #20 destacada (A→T): clique para restaurar GLU (HbA)!', 'fa-magic');
    } else if (missionId === 'silent_mut') {
      switchLab?.('molecular');
      if (!state.currentAnalysis?.dna) await loadCodingDemo();
      setTimeout(() => highlightDuplexCol(6), 60);
      showBetaToast('Altere a base #6 destacada (posição wobble) preservando o mesmo aminoácido!', 'fa-magic');
    } else if (missionId === 'nonsense_mut') {
      switchLab?.('molecular');
      if (!state.currentAnalysis?.dna) await loadCodingDemo();
      setTimeout(() => highlightDuplexCol(19), 60);
      showBetaToast('Altere a base #19 destacada (CTC→ATC gera UAG STOP em 1 clique)!', 'fa-magic');
    } else if (missionId === 'crispr_edit') {
      if (!state.currentAnalysis?.dna) await loadCodingDemo();
      switchLab?.('crispr');
      showBetaToast('Selecione um sítio PAM e clique em "Aplicar Edição na Bancada"!', 'fa-dna');
    } else if (missionId === 'hbs_rbc') {
      if (missionsDone.has('hbs_cure')) {
        onOpenProteinStructure?.(4);
      } else {
        await startMission('hbs_cure');
        showBetaToast('Restaure HbA (base #20) na Missão 1 primeiro e depois abra Estrutura 4ª Ordem!', 'fa-flag-checkered');
      }
    } else {
      const meta = MISSION_CATALOG.find((m) => m.id === missionId);
      if (!meta) return;
      if (meta.studio) {
        await switchLab?.('molecular');
        if (!state.currentAnalysis?.dna) await loadCodingDemo();
        await onOpenStudio?.(meta.studio);
        showBetaToast(`${meta.title}: ${meta.desc}`, 'fa-flag-checkered');
      } else {
        if (meta.level === 'advanced' && document.body.getAttribute('data-layer') !== 'advanced') {
          setLayer?.('advanced');
        } else if (meta.level === 'intermediate' && document.body.getAttribute('data-layer') === 'basic') {
          setLayer?.('intermediate');
        }
        await switchLab?.(meta.lab);
        if (meta.subTab) {
          setTimeout(() => {
            const tabBtn = document.querySelector(`#lab-panel-${meta.lab} [data-mendel-tab="${meta.subTab}"], #lab-panel-${meta.lab} [data-ped-tab="${meta.subTab}"], #lab-panel-${meta.lab} [data-res-tab="${meta.subTab}"], #lab-panel-${meta.lab} [data-reg-tab="${meta.subTab}"], #lab-panel-${meta.lab} [data-clin-tab="${meta.subTab}"]`);
            tabBtn?.click();
          }, 50);
        }
        showBetaToast(`${meta.title}: ${meta.desc}`, 'fa-flag-checkered');
      }
    }
  };

  $('wb-copy-protein-btn')?.addEventListener('click', async () => {
    const cur = state.currentAnalysis;
    if (!cur?.protein?.length) {
      showBetaToast('Insira uma sequência traduzível antes de copiar a proteína.', 'fa-info-circle');
      return;
    }
    const seq1 = cur.protein.map(p => p.aa || p.abbr).join('');
    const seq3 = cur.protein.map(p => p.abbr).join('-');
    const mutTxt = $('wb-mutation-badge')?.textContent?.trim() || '';
    const out = `Proteína (${cur.protein.length} aa): ${seq1}\n3-letras: ${seq3}${mutTxt ? `\nStatus: ${mutTxt}` : ''}`;
    const ok = await copyTextSafe(out);
    if (ok) flashButtonFeedback($('wb-copy-protein-btn'), '✓ Copiado');
  });

  $('wb-missions-list')?.addEventListener('click', (e) => {
    const go = e.target.closest?.('[data-mission-go]');
    if (!go) return;
    startMission(go.dataset.missionGo);
  });
  $('wb-missions-filter-ctx')?.addEventListener('click', () => {
    missionsShowAll = false;
    syncMissionsUI();
  });
  $('wb-missions-filter-all')?.addEventListener('click', () => {
    missionsShowAll = true;
    syncMissionsUI();
  });
  $('wb-missions-go-enem')?.addEventListener('click', async () => {
    await setMode?.('evaluation');
    onOpenEvalTab?.('enem');
  });
  $('wb-missions-go-cases')?.addEventListener('click', async () => {
    await setMode?.('evaluation');
    onOpenEvalTab?.('cases');
  });

  return {
    refreshWorkbench,
    refreshIfTracksDirty: () => {
      if (tracksNeedRefresh) {
        tracksNeedRefresh = false;
        return refreshWorkbench();
      }
    },
    setMissionsContextLab,
    renderSnapshots,
    renderNotebook,
    exportMarkdownReport,
    loadCodingDemo,
    loadSequenceInWorkbench,
    applyEditedDna,
    selectDiseaseByObj,
    syncMissionsUI,
    markMissionDone,
    startMission,
    hasMissionDone: (id) => missionsDone.has(id),
    clearMissions,
    getActiveOrfMeta: () => getActiveOrfMeta(state.currentAnalysis, state.selectedOrfFrame),
    setStructuralRefreshCb: (cb) => { onStructuralRefreshCb = cb; },
    pushUndoSnapshot
  };
}

