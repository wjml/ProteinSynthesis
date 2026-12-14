/**
 * assets/js/beta/workbench/molecular_controller.js
 * Controlador completo da Bancada Molecular (DNA Duplex, RNAm, Wild-Type Diff,
 * Proteína, Hidropatia Kyte-Doolittle, ORFs, Edição in-place, Snapshots, Caderno,
 * FASTA, Relatório Markdown e Missões).
 */

import {
  analyzeDna, fetchDiseases, generateRandomCodingDna, alignNeedlemanWunsch,
  formatHgvsVariant, convertCodingToTemplate, reverseComplementDna,
  scanRestrictionSites, computeAdvancedBioMetrics, computeCodonUsageRscu,
  FALLBACK_DISEASES, GENETIC_CODES
} from '../bio.js';
import { addRecord, listRecords, deleteRecord, getPref, setPref, getJsonPrefArray } from '../store.js';
import { renderCompositionChart, openAaDialog } from '../visuals_mol.js';
import { hydrateIcons } from '../icons.js';
import { downloadBlob, exportSvgAsPng, copyTextSafe, flashButtonFeedback, showBetaToast } from '../core/svg_export.js';

const $ = (id) => document.getElementById(id);
const MAX_VISUAL_NT = 360;

export const MISSION_TITLES = {
  hbs_cure: 'Terapia da HbS (restaurar GLU)',
  silent_mut: 'Mutação Silenciosa (wobble)',
  nonsense_mut: 'Stop Prematuro (Nonsense)',
  crispr_edit: 'Edição CRISPR na Bancada',
  hbs_rbc: 'Salve a Hemácia (4ª Ordem HbA)'
};
export const MISSION_TOTAL = Object.keys(MISSION_TITLES).length;

export function enforceUppercaseInput(el, preserveHeader = false) {
  if (!el) return;
  const raw = el.value;
  const next = preserveHeader
    ? raw.split('\n').map(line => (line.startsWith('>') ? line : line.toUpperCase())).join('\n')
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

  function syncMissionsUI() {
    const list = $('wb-missions-list');
    const card = $('wb-missions-card');
    const badge = $('wb-missions-badge');
    const fill = $('wb-mission-prog-fill');
    const allDone = missionsDone.size >= MISSION_TOTAL;
    if (badge) {
      badge.textContent = `${missionsDone.size} / ${MISSION_TOTAL}`;
      badge.classList.toggle('is-missions-gold', allDone);
    }
    if (card) card.classList.toggle('is-all-done', allDone);
    if (fill) {
      fill.style.width = `${Math.min(100, Math.round((missionsDone.size / MISSION_TOTAL) * 100))}%`;
      fill.classList.toggle('is-complete', allDone);
    }
    if (!list) return;
    list.querySelectorAll('li[data-mission]').forEach((li) => {
      const done = missionsDone.has(li.dataset.mission);
      li.classList.toggle('is-done', done);
      const chk = li.querySelector('.m-check');
      if (chk) chk.textContent = done ? '✓' : '○';
      const goBtn = li.querySelector('.wb-mission-go');
      if (goBtn) goBtn.textContent = done ? 'Rever →' : 'Iniciar →';
    });
  }

  function markMissionDone(id) {
    if (!id || missionsDone.has(id)) return;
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
      showBetaToast('Todas as 5 missões concluídas! Bancada dominada.', 'fa-trophy');
    } else {
      showBetaToast(`Missão concluída (${missionsDone.size}/${MISSION_TOTAL}): ${title}!`, 'fa-trophy');
    }
  }

function makeBaseShape(base, posClass, isMut = false) {
  const wrap = document.createElement('span');
  wrap.className = `nt-wrap${isMut ? ' is-mut' : ''}`;
  const el = document.createElement('span');
  el.className = `nt-shape ${posClass} nt-${base} bg-${base}`;
  el.textContent = base;
  wrap.appendChild(el);
  return wrap;
}

function getActiveOrfMeta(analysis, frame) {
  if (!analysis || !analysis.orfs || !frame) return null;
  return analysis.orfs.find(o => o.frame === frame) || null;
}

const NT_COL_W = 22;
const NT_BASE_GAP = 3;
const NT_CODON_GAP = 9;

function computePrefixPx(startIdx, len, orfMeta) {
  let px = 0;
  for (let i = 0; i < startIdx; i++) {
    px += isCodonBoundary(i, len, orfMeta) ? (NT_COL_W + NT_CODON_GAP) : (NT_COL_W + NT_BASE_GAP);
  }
  return px;
}

function isCodonBoundary(i, len, orfMeta) {
  if (i >= len - 1) return false;
  if (!orfMeta) return (i + 1) % 3 === 0;
  const offset = orfMeta.offset || 0;
  if (orfMeta.isReverse) {
    const revIdx = len - 1 - i;
    return revIdx >= offset && (revIdx - offset) % 3 === 0;
  }
  return i >= offset && (i - offset + 1) % 3 === 0;
}

function renderDuplexDna(container, dna, compDna, compareSeq = '', orfMeta = null, baseOffset = 0) {
  container.textContent = '';
  const hasOrf = orfMeta && orfMeta.hasOrf;
  for (let i = 0; i < dna.length; i++) {
    const absIdx = baseOffset + i;
    const col = document.createElement('div');
    const isCodonEnd = isCodonBoundary(i, dna.length, orfMeta);
    const outOfOrf = hasOrf && (absIdx < orfMeta.fwdStart || absIdx >= orfMeta.fwdEnd);
    col.className = `bp-col has-phosphate-top has-phosphate-bottom${isCodonEnd ? ' codon-end' : ''}${outOfOrf ? ' out-of-orf' : ''}`;
    col.dataset.codonIdx = String(Math.floor(absIdx / 3));

    const bTop = dna[i];
    const bBot = compDna[i] || '';
    const isDiff = Boolean(compareSeq && compareSeq[i] && compareSeq[i] !== bTop);

    const tick = document.createElement('span');
    tick.className = `bp-ruler-tick mono${isDiff ? ' is-diff' : ''}`;
    tick.setAttribute('aria-hidden', 'true');
    const pos1 = absIdx + 1;
    tick.textContent = (pos1 === 1 || pos1 % 5 === 0 || isDiff) ? String(pos1) : '';
    col.appendChild(tick);

    const topEl = makeBaseShape(bTop, 'nt-top', isDiff);
    topEl.classList.add('nt-editable');
    topEl.dataset.ntIdx = String(absIdx);
    topEl.setAttribute('role', 'button');
    topEl.setAttribute('tabindex', '0');
    topEl.title = `Posição ${absIdx + 1} (${bTop}): clique para trocar base (A→T→C→G) · Shift+Clique para deletar`;
    if (orfMeta && orfMeta.isReverse) topEl.style.opacity = '0.55';
    col.appendChild(topEl);

    const hb = document.createElement('div');
    hb.className = 'hbond-dots';
    hb.setAttribute('data-visible-layers', 'intermediate advanced');
    const bondCount = (bTop === 'G' || bTop === 'C') ? 3 : 2;
    for (let d = 0; d < bondCount; d++) {
      hb.appendChild(document.createElement('span'));
    }
    col.appendChild(hb);

    const botShape = makeBaseShape(bBot, 'nt-bottom', isDiff);
    botShape.setAttribute('data-visible-layers', 'intermediate advanced');
    col.appendChild(botShape);

    container.appendChild(col);
  }
}

function renderMrnaTrack(container, dna, compDna, mrna, orfMeta = null, stopCodons = new Set(['UAA', 'UAG', 'UGA']), baseOffset = 0) {
  container.textContent = '';
  const isRev = Boolean(orfMeta && orfMeta.isReverse);
  const compToRna = { A: 'U', T: 'A', C: 'G', G: 'C' };
  const displaySeq = isRev ? compDna.split('').map(b => compToRna[b] || '').join('') : mrna;
  const hasOrf = orfMeta && orfMeta.hasOrf;
  const offset = orfMeta ? (orfMeta.offset || 0) : 0;

  for (let i = 0; i < displaySeq.length; i++) {
    const absIdx = baseOffset + i;
    const col = document.createElement('div');
    const isCodonEnd = isCodonBoundary(i, displaySeq.length, orfMeta);
    const outOfOrf = hasOrf && (absIdx < orfMeta.fwdStart || absIdx >= orfMeta.fwdEnd);
    col.dataset.codonIdx = String(Math.floor(absIdx / 3));

    let isStop = false;
    if (!outOfOrf) {
      if (!isRev) {
        const framePos = i - offset;
        const codonStart = framePos >= 0 ? i - (framePos % 3) : -1;
        const triplet = codonStart >= 0 && codonStart + 2 < displaySeq.length ? displaySeq.slice(codonStart, codonStart + 3) : '';
        isStop = stopCodons.has(triplet);
      } else {
        const revIdx = displaySeq.length - 1 - i;
        const framePos = revIdx - offset;
        if (framePos >= 0) {
          const revTripletEnd = displaySeq.length - 1 - (revIdx - (framePos % 3));
          const start = revTripletEnd - 2;
          if (start >= 0 && revTripletEnd < displaySeq.length) {
            const triplet = displaySeq.slice(start, revTripletEnd + 1).split('').reverse().join('');
            isStop = stopCodons.has(triplet);
          }
        }
      }
    }

    col.className = `bp-col has-phosphate-bottom${isCodonEnd ? ' codon-end' : ''}${outOfOrf ? ' out-of-orf' : ''}${isStop ? ' is-stop-col' : ''}`;
    col.appendChild(makeBaseShape(displaySeq[i], 'nt-bottom', false));
    container.appendChild(col);
  }
}

function applyHydroWindow(arr, winSize = 1) {
  if (!arr || winSize <= 1) return arr || [];
  const half = Math.floor(winSize / 2);
  return arr.map((item, idx) => {
    const start = Math.max(0, idx - half);
    const end = Math.min(arr.length - 1, idx + half);
    let sum = 0;
    for (let j = start; j <= end; j++) sum += arr[j].kd;
    const avg = Number((sum / (end - start + 1)).toFixed(2));
    return { ...item, kd: avg, rawKd: item.kd };
  });
}

function renderHydropathyChart(profile, wildProfile = null, options = {}) {
  const { leadPx = 0, isReverse = false, isSameAsWt = false, hasStop = false, minTotalW = 0 } = options;
  const host = $('wb-hydropathy-chart');
  const wtLegend = $('wb-hydro-legend-wt');
  const winSize = Math.max(1, Number($('wb-hydro-window')?.value) || 1);
  if (wtLegend) {
    wtLegend.hidden = !(wildProfile && wildProfile.length);
    wtLegend.textContent = isSameAsWt
      ? '┄◇┄ Wild-Type (idêntico)'
      : `┄◇┄ Wild-Type (${wildProfile ? wildProfile.length : 0} aa)`;
  }
  if (!host) return;
  host.textContent = '';
  if (!profile || profile.length === 0) {
    host.textContent = 'Insira ao menos 1 códon traduzível para visualizar o perfil.';
    return;
  }
  const windowedCur = applyHydroWindow(profile, winSize);
  const windowedWild = wildProfile ? applyHydroWindow(wildProfile, winSize) : null;
  const orderedProfile = isReverse ? [...windowedCur].reverse() : windowedCur;
  const orderedWild = windowedWild ? (isReverse ? [...windowedWild].reverse() : windowedWild) : null;
  const colW = NT_COL_W * 3 + NT_BASE_GAP * 2;
  const gap = NT_CODON_GAP;
  const stopExtra = hasStop ? 1 : 0;
  const maxLen = Math.max(orderedProfile.length + stopExtra, orderedWild ? orderedWild.length : 0);
  const totalW = Math.max(minTotalW, leadPx + maxLen * colW + Math.max(0, maxLen - 1) * gap);
  const H = 148;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${totalW} ${H}`);
  svg.style.width = `${totalW}px`;
  svg.style.height = `${H}px`;

  const kdToY = (kd) => H / 2 - (kd / 4.5) * (H / 2 - 24);

  const zeroLine = document.createElementNS(svgNS, 'line');
  zeroLine.setAttribute('x1', 0);
  zeroLine.setAttribute('x2', totalW);
  zeroLine.setAttribute('y1', H / 2);
  zeroLine.setAttribute('y2', H / 2);
  zeroLine.setAttribute('stroke', 'currentColor');
  zeroLine.setAttribute('stroke-opacity', '0.25');
  zeroLine.setAttribute('stroke-dasharray', '4 4');
  svg.appendChild(zeroLine);

  // Eixo Y graduado (+4.5, 0.0, -4.5) com linhas de grade sutis
  [
    { kd: 4.5, label: '+4.5', dy: 9 },
    { kd: 0, label: '0.0', dy: -3 },
    { kd: -4.5, label: '-4.5', dy: -3 }
  ].forEach(({ kd, label, dy }) => {
    const y = kdToY(kd);
    if (kd !== 0) {
      const gl = document.createElementNS(svgNS, 'line');
      gl.setAttribute('x1', 0);
      gl.setAttribute('x2', totalW);
      gl.setAttribute('y1', y.toFixed(1));
      gl.setAttribute('y2', y.toFixed(1));
      gl.setAttribute('stroke', 'currentColor');
      gl.setAttribute('stroke-opacity', '0.12');
      gl.setAttribute('stroke-dasharray', '2 4');
      svg.appendChild(gl);
    }
    const yLbl = document.createElementNS(svgNS, 'text');
    yLbl.setAttribute('x', '3');
    yLbl.setAttribute('y', (y + dy).toFixed(1));
    yLbl.setAttribute('font-size', '7.6');
    yLbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
    yLbl.setAttribute('fill', 'currentColor');
    yLbl.setAttribute('fill-opacity', '0.68');
    yLbl.setAttribute('stroke', 'var(--bg)');
    yLbl.setAttribute('stroke-width', '3');
    yLbl.setAttribute('paint-order', 'stroke');
    yLbl.textContent = label;
    svg.appendChild(yLbl);
  });

  // Limiar clássico de hélice transmembrana (+1.6) quando janela deslizante (9 ou 19 aa) está ativa
  if (winSize >= 9) {
    const tmY = kdToY(1.6);
    const tmLine = document.createElementNS(svgNS, 'line');
    tmLine.setAttribute('x1', 0);
    tmLine.setAttribute('x2', totalW);
    tmLine.setAttribute('y1', tmY.toFixed(1));
    tmLine.setAttribute('y2', tmY.toFixed(1));
    tmLine.setAttribute('stroke', 'var(--danger)');
    tmLine.setAttribute('stroke-opacity', '0.45');
    tmLine.setAttribute('stroke-width', '1.2');
    tmLine.setAttribute('stroke-dasharray', '4 3');
    svg.appendChild(tmLine);

    const tmLbl = document.createElementNS(svgNS, 'text');
    tmLbl.setAttribute('x', '3');
    tmLbl.setAttribute('y', (tmY - 3).toFixed(1));
    tmLbl.setAttribute('font-size', '7.8');
    tmLbl.setAttribute('font-weight', '700');
    tmLbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
    tmLbl.setAttribute('fill', 'var(--danger)');
    tmLbl.setAttribute('stroke', 'var(--bg)');
    tmLbl.setAttribute('stroke-width', '3');
    tmLbl.setAttribute('paint-order', 'stroke');
    tmLbl.textContent = '+1.6';
    svg.appendChild(tmLbl);
  }

  const toPts = (arr) => arr.map((p, idx) => ({
    x: leadPx + idx * (colW + gap) + colW / 2,
    y: kdToY(p.kd),
    ...p
  }));

  const pts = toPts(orderedProfile);

  pts.forEach((p) => {
    const guide = document.createElementNS(svgNS, 'line');
    guide.setAttribute('x1', p.x.toFixed(1));
    guide.setAttribute('x2', p.x.toFixed(1));
    guide.setAttribute('y1', 6);
    guide.setAttribute('y2', H - 6);
    guide.setAttribute('stroke', 'currentColor');
    guide.setAttribute('stroke-opacity', '0.1');
    svg.appendChild(guide);
  });

  const poly = document.createElementNS(svgNS, 'polyline');
  poly.setAttribute('fill', 'none');
  poly.setAttribute('stroke', 'var(--accent)');
  poly.setAttribute('stroke-width', '3');
  poly.setAttribute('stroke-opacity', '0.85');
  poly.setAttribute('points', pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
  svg.appendChild(poly);

  if (orderedWild && orderedWild.length) {
    const wPts = toPts(orderedWild).map(p => ({ ...p, y: p.y + 1.8 }));
    const wPoly = document.createElementNS(svgNS, 'polyline');
    wPoly.setAttribute('fill', 'none');
    wPoly.setAttribute('stroke', 'var(--base-t)');
    wPoly.setAttribute('stroke-width', '2');
    wPoly.setAttribute('stroke-dasharray', '5 4');
    wPoly.setAttribute('points', wPts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
    svg.appendChild(wPoly);

    wPts.forEach((p, idx) => {
      const m = document.createElementNS(svgNS, 'polygon');
      const s = 3.5;
      m.setAttribute('points', `${p.x},${p.y - s} ${p.x + s},${p.y} ${p.x},${p.y + s} ${p.x - s},${p.y}`);
      m.setAttribute('fill', 'var(--bg)');
      m.setAttribute('stroke', 'var(--base-t)');
      m.setAttribute('stroke-width', '1.6');
      const title = document.createElementNS(svgNS, 'title');
      title.textContent = `WT ${p.pos} · ${p.abbr}: ${p.kd}`;
      m.appendChild(title);
      svg.appendChild(m);

      if (idx >= orderedProfile.length) {
        const wLbl = document.createElementNS(svgNS, 'text');
        const wy = Math.max(13, Math.min(H - 6, p.kd >= 0 ? p.y - 9 : p.y + 15));
        wLbl.setAttribute('x', p.x.toFixed(1));
        wLbl.setAttribute('y', wy.toFixed(1));
        wLbl.setAttribute('text-anchor', 'middle');
        wLbl.setAttribute('font-size', '9.5');
        wLbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
        wLbl.setAttribute('fill', 'var(--base-t)');
        wLbl.setAttribute('stroke', 'var(--bg)');
        wLbl.setAttribute('stroke-width', '3.5');
        wLbl.setAttribute('paint-order', 'stroke');
        wLbl.textContent = `WT ${(p.kd > 0 ? '+' : '') + p.kd.toFixed(1)}`;
        svg.appendChild(wLbl);
      }
    });
  }

  pts.forEach((p) => {
    const c = document.createElementNS(svgNS, 'circle');
    c.setAttribute('class', 'hydro-pt');
    c.setAttribute('data-codon-idx', String(Math.max(0, (p.pos || 1) - 1)));
    c.setAttribute('cx', p.x.toFixed(1));
    c.setAttribute('cy', p.y.toFixed(1));
    c.setAttribute('r', '4');
    c.setAttribute('fill', p.kd >= 0 ? 'var(--danger)' : 'var(--accent)');
    const title = document.createElementNS(svgNS, 'title');
    title.textContent = winSize > 1
      ? `${p.pos} · ${p.abbr}: média(w=${winSize}) ${p.kd} (resíduo: ${p.rawKd})`
      : `${p.pos} · ${p.abbr}: ${p.kd}`;
    c.appendChild(title);
    svg.appendChild(c);

    const lbl = document.createElementNS(svgNS, 'text');
    const ly = Math.max(13, Math.min(H - 6, p.kd >= 0 ? p.y - 9 : p.y + 15));
    lbl.setAttribute('x', p.x.toFixed(1));
    lbl.setAttribute('y', ly.toFixed(1));
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('font-size', '9.8');
    lbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
    lbl.setAttribute('fill', 'currentColor');
    lbl.setAttribute('fill-opacity', '0.82');
    lbl.setAttribute('stroke', 'var(--bg)');
    lbl.setAttribute('stroke-width', '3.5');
    lbl.setAttribute('paint-order', 'stroke');
    lbl.textContent = (p.kd > 0 ? '+' : '') + p.kd.toFixed(1);
    svg.appendChild(lbl);
  });

  // Marcador vertical STOP quando a tradução termina em códon de parada
  if (hasStop && !isReverse) {
    const stopX = leadPx + orderedProfile.length * (colW + gap) + colW / 2;
    const sLine = document.createElementNS(svgNS, 'line');
    sLine.setAttribute('x1', stopX.toFixed(1));
    sLine.setAttribute('x2', stopX.toFixed(1));
    sLine.setAttribute('y1', 16);
    sLine.setAttribute('y2', H - 10);
    sLine.setAttribute('stroke', 'var(--base-u)');
    sLine.setAttribute('stroke-width', '1.8');
    sLine.setAttribute('stroke-dasharray', '3 3');
    svg.appendChild(sLine);

    const sLbl = document.createElementNS(svgNS, 'text');
    sLbl.setAttribute('x', stopX.toFixed(1));
    sLbl.setAttribute('y', '12');
    sLbl.setAttribute('text-anchor', 'middle');
    sLbl.setAttribute('font-size', '9.5');
    sLbl.setAttribute('font-weight', '700');
    sLbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
    sLbl.setAttribute('fill', 'var(--base-u)');
    sLbl.textContent = 'STOP';
    svg.appendChild(sLbl);
  }

  host.appendChild(svg);
}

function classifyMutation(wild, cur) {
  if (!wild || !cur || wild.dna === cur.dna) {
    return { label: 'Referência (Wild-Type)', isMut: false };
  }
  const deltaNt = cur.dna.length - wild.dna.length;
  if (deltaNt !== 0) {
    if (Math.abs(deltaNt) % 3 === 0) {
      const aaCount = Math.abs(deltaNt) / 3;
      const kind = deltaNt < 0 ? 'Deleção' : 'Inserção';
      return { label: `${kind} In-frame (${deltaNt > 0 ? '+' : ''}${deltaNt} nt / ${aaCount} aa)`, isMut: true };
    }
    return { label: `Frameshift (Deslocamento ${deltaNt > 0 ? '+' : ''}${deltaNt} nt)`, isMut: true };
  }
  const wAa = wild.protein.map(p => p.abbr).join('-');
  const cAa = cur.protein.map(p => p.abbr).join('-');
  if (wAa === cAa) return { label: 'Mutação Silenciosa (Sinônima)', isMut: false };
  if (cur.protein.length < wild.protein.length) return { label: 'Mutação Nonsense (Stop Prematuro)', isMut: true };
  if (cur.protein.length > wild.protein.length) return { label: 'Mutação Stoploss (Leitura Prolongada)', isMut: true };
  return { label: 'Mutação Missense', isMut: true };
}

let wbAbortCtrl = null;
let wbDebounceTimer = null;
let lastObservedDna = '';
const wbUndoStack = [];

function pushUndoSnapshot(prevVal) {
  const cleanPrev = String(prevVal || '');
  if (wbUndoStack[wbUndoStack.length - 1] === cleanPrev) return;
  wbUndoStack.push(cleanPrev);
  if (wbUndoStack.length > 25) wbUndoStack.shift();
  const btn = $('wb-undo-btn');
  if (btn) btn.disabled = wbUndoStack.length === 0;
}

async function refreshWorkbench() {
  const input = $('wb-dna-input');
  if (!input) return;
  const compareWt = $('wb-compare-wt')?.checked && Boolean(state.wildDna);
  const isCodingInput = Boolean($('wb-coding-mode')?.checked);
  const rawInput = input.value;
  const cleaned = rawInput.replace(/^>.*$/gm, '').toUpperCase().replace(/[^ATCGU]/g, '');
  const raw = isCodingInput ? convertCodingToTemplate(cleaned) : rawInput;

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

  const geneticCode = $('wb-genetic-code')?.value === 'mito_vert' ? 'mito_vert' : 'standard';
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
  const codeTag = geneticCode === 'mito_vert' ? ' · mtDNA (NCBI #2)' : '';
  $('wb-seq-stats').textContent = `${cur.lengthNt} nt · ${cur.biochemistry.lengthAa} aa · GC ${cur.gcPercent}%${codeTag}`;

  const cmpDna = compareWt ? state.wildDna : '';
  const isAdv = document.body.getAttribute('data-layer') === 'advanced';
  const orfMeta = isAdv ? getActiveOrfMeta(cur, state.selectedOrfFrame) : null;
  const orfBanner = $('wb-orf-banner');
  if (orfBanner) {
    if (isAdv && orfMeta) {
      orfBanner.hidden = false;
      orfBanner.textContent = orfMeta.isReverse
        ? `Quadro ${orfMeta.frame} · Reverso (5'→3' ←)`
        : `Quadro ${orfMeta.frame} · Direto (5'→3' →)`;
    } else {
      orfBanner.hidden = true;
    }
  }
  const isRev = Boolean(orfMeta && orfMeta.isReverse);
  if ($('wb-rna-title')) {
    $('wb-rna-title').textContent = isRev ? "RNA MENSAGEIRO — TRANSCRIÇÃO REVERSA (3' ← 5')" : "RNA MENSAGEIRO (5' → 3')";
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
  renderDuplexDna($('wb-duplex-grid'), visDna, visComp, visCmpDna, orfMeta, winStart);
  renderMrnaTrack($('wb-track-rna'), visDna, visComp, visMrna, orfMeta, stopCodonsSet, winStart);

  const diffEl = $('wb-track-diff');
  diffEl.textContent = '';
  if (compareWt && wild) {
    const aln = alignNeedlemanWunsch(
      isWindowed ? wild.dna.slice(winStart, winEnd) : wild.dna,
      visDna
    );
    const len = aln.alignedA.length;
    for (let i = 0; i < len; i++) {
      const col = document.createElement('div');
      const isCodonEnd = isCodonBoundary(i, len, orfMeta);
      col.className = `bp-col${isCodonEnd ? ' codon-end' : ''}`;
      col.dataset.codonIdx = String(Math.floor((winStart + i) / 3));
      const span = document.createElement('span');
      const aCh = aln.alignedA[i];
      const bCh = aln.alignedB[i];
      const same = aCh === bCh && aCh !== '-';
      span.className = `nt-chip ${same ? '' : 'nt-mut'}`;
      span.textContent = same ? '·' : (bCh === '-' ? '−' : bCh);
      span.title = same ? `Pos ${winStart + i + 1}: idêntico (${aCh})` : `WT ${aCh} → Atual ${bCh}`;
      col.appendChild(span);
      diffEl.appendChild(col);
    }
  } else {
    diffEl.textContent = 'Comparação com Wild-Type desativada.';
  }

  const mut = classifyMutation(wild, cur);
  const hgvs = compareWt && wild ? formatHgvsVariant(wild, cur) : '';
  const badge = $('wb-mutation-badge');
  badge.textContent = hgvs ? `${mut.label} · ${hgvs}` : mut.label;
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
  pGrid.textContent = '';
  const seqTrackWidth = visDna.length > 0 ? computePrefixPx(visDna.length - 1, visDna.length, orfMeta) + NT_COL_W : 0;
  const diffTrackWidth = compareWt && wild && !isWindowed && wild.dna.length > cur.dna.length
    ? computePrefixPx(wild.dna.length - 1, wild.dna.length, orfMeta) + NT_COL_W
    : seqTrackWidth;
  pGrid.style.minWidth = `${diffTrackWidth}px`;
  const activeProtein = (orfMeta && orfMeta.hasOrf) ? orfMeta.protein : (orfMeta && !orfMeta.hasOrf ? [] : cur.protein);
  const winAaStart = Math.floor(winStart / 3);
  const winAaEnd = Math.ceil(winEnd / 3);
  const visProtein = isWindowed ? activeProtein.slice(winAaStart, winAaEnd) : activeProtein;
  const leadPx = (orfMeta && orfMeta.hasOrf) ? computePrefixPx(orfMeta.fwdStart, cur.dna.length, orfMeta) : 0;
  pGrid.style.paddingLeft = `${leadPx}px`;
  pGrid.style.flexDirection = 'row';
  const orderedProtein = (orfMeta && orfMeta.isReverse) ? [...visProtein].reverse() : visProtein;

  if (orfMeta && !orfMeta.hasOrf) {
    const msg = document.createElement('span');
    msg.className = 'empty-track-msg';
    msg.textContent = `Nenhum códon de iniciação (AUG) encontrado no quadro ${orfMeta.frame}.`;
    pGrid.appendChild(msg);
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
      pGrid.appendChild(stopCard);
    }

    // Espaço reservado para trinca incompleta (1 ou 2 bases ao final sem STOP) mantendo scrollWidth idêntico
    const remBases = (!stopCodon && (!orfMeta || !orfMeta.isReverse))
      ? (cur.dna.length - (orfMeta ? (orfMeta.offset || 0) : 0)) % 3
      : 0;
    if (remBases > 0 && (!orfMeta || orfMeta.hasOrf)) {
      const remCard = document.createElement('div');
      remCard.className = 'aa-card aa-incomplete';
      const remW = remBases === 1 ? NT_COL_W : (NT_COL_W * 2 + NT_BASE_GAP);
      remCard.style.width = `${remW}px`;
      remCard.style.flex = `0 0 ${remW}px`;
      const remTxt = document.createElement('span');
      remTxt.className = 'mono';
      remTxt.style.fontSize = '0.72rem';
      remTxt.textContent = `${remBases}nt`;
      remCard.appendChild(remTxt);
      pGrid.appendChild(remCard);
    }
  }

  if ($('ins-nt')) $('ins-nt').textContent = `${cleaned.length} nt`;
  $('ins-length').textContent = `${cur.biochemistry.lengthAa} aa`;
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
    const rscu = computeCodonUsageRscu(cur);
    if (rscu.length) {
      const shortWarn = cur.protein.length < 50 ? ` · (amostra curta: ${cur.protein.length} códons — RSCU robusto requer ≥50 códons)` : '';
      rscuBox.textContent = rscu.slice(0, 8).map(r => `${r.codon}(${r.abbr}): ${r.rscu}`).join(' · ') + shortWarn;
    } else {
      rscuBox.textContent = '—';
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
    { leadPx, isReverse: Boolean(orfMeta && orfMeta.isReverse), isSameAsWt: Boolean(wild && wild.dna === cur.dna), hasStop: hasStopInActive && !isWindowed, minTotalW: diffTrackWidth }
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
        orfPrev.textContent = `Quadro ${selectedOrfObj.frame}: nenhum códon de iniciação (AUG) encontrado. ${shiftNote}`;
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
    left.textContent = `${orf.frame} · ${orf.strand}`;
    const right = document.createElement('span');
    right.className = 'mono';
    if (orf.hasOrf) {
      const ntCount = orf.fwdEnd - orf.fwdStart;
      right.textContent = `${orf.lengthAa} aa / ${ntCount} nt (${orf.fwdStart + 1}–${orf.fwdEnd})`;
    } else {
      right.textContent = 'Sem AUG';
    }
    row.append(left, right);
    row.addEventListener('click', () => {
      state.selectedOrfFrame = (state.selectedOrfFrame === orf.frame) ? null : orf.frame;
      refreshWorkbench();
    });
    orfList.appendChild(row);
  });
  onStructuralRefreshCb?.();
}

async function renderSnapshots() {
  const list = await listRecords('snapshots');
  const host = $('wb-snapshots-list');
  host.textContent = '';
  if (!list.length) {
    host.textContent = 'Nenhum snapshot salvo ainda.';
    return;
  }
  list.slice(0, 6).forEach((snap) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'snapshot-item';
    const label = document.createElement('span');
    label.textContent = snap.label || 'Snapshot';
    const seq = document.createElement('span');
    seq.className = 'mono';
    seq.textContent = `${snap.dna.slice(0, 9)}…`;
    btn.append(label, seq);
    btn.addEventListener('click', () => {
      pushUndoSnapshot($('wb-dna-input').value);
      state.customTitle = '';
      state.wildDna = snap.dna;
      state.selectedOrfFrame = null;
      $('wb-dna-input').value = snap.dna;
      lastObservedDna = snap.dna;
      refreshWorkbench();
    });
    host.appendChild(btn);
  });
}

async function renderNotebook() {
  const notes = await listRecords('notebook');
  const ul = $('notebook-list');
  if (!ul) return;
  ul.textContent = '';
  if (!notes.length) {
    const empty = document.createElement('li');
    empty.className = 'muted-text';
    empty.textContent = 'Nenhuma nota salva ainda.';
    ul.appendChild(empty);
    return;
  }
  notes.forEach((n) => {
    const li = document.createElement('li');
    li.className = 'notebook-item';
    const body = document.createElement('div');
    body.className = 'notebook-item-body';
    if (n.chapterTag) {
      const tag = document.createElement('span');
      tag.className = 'notebook-item-tag mono';
      tag.textContent = n.chapterTag;
      body.appendChild(tag);
    }
    const txt = document.createElement('span');
    txt.className = 'notebook-item-text';
    txt.textContent = n.text;
    body.appendChild(txt);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'notebook-del-btn';
    del.title = 'Excluir nota';
    del.setAttribute('aria-label', 'Excluir nota');
    del.textContent = '✕';
    del.addEventListener('click', async () => {
      await deleteRecord('notebook', n.id);
      renderNotebook();
    });
    li.append(body, del);
    ul.appendChild(li);
  });
}

function exportMarkdownReport() {
  const cur = state.currentAnalysis;
  if (!cur) {
    showBetaToast('Carregue ou digite uma sequência na Bancada antes de exportar o Relatório (.md).', 'fa-exclamation-triangle');
    const preview = $('docente-preview');
    if (preview) {
      const warn = document.createElement('p');
      warn.className = 'muted-text';
      warn.textContent = 'Carregue ou digite uma sequência na Bancada antes de exportar o Relatório Científico (.md).';
      preview.prepend(warn);
    }
    return;
  }
  const mut = classifyMutation(state.wildAnalysis, cur);
  const hgvs = state.wildAnalysis ? formatHgvsVariant(state.wildAnalysis, cur) : '';
  const adv = computeAdvancedBioMetrics(cur);
  const dig = scanRestrictionSites(cur.complementDna || '');
  const rscuTop = computeCodonUsageRscu(cur).slice(0, 6).map(r => `${r.codon}(${r.abbr})=${r.rscu}`).join(', ') || '—';
  const codeLabel = GENETIC_CODES[cur.geneticCode]?.name || 'Nuclear Padrão (NCBI #1)';
  const prot1Letter = cur.protein.map(p => p.aa).join('') || '—';
  const orfSummary = (cur.orfs || [])
    .filter(o => o.hasOrf)
    .map(o => `  - Quadro ${o.frame}: início nt ${o.startNt}, ${o.lengthAa} aa${o.hasStop ? ' (com STOP)' : ''}`)
    .join('\n') || '  - Nenhum ORF completo localizado.';
  const md = [
    `# Relatório Científico — ${cur.header}`,
    `- **Código Genético:** ${codeLabel}`,
    `- **DNA Molde (3'→5'):** \`${cur.dna}\``,
    `- **DNA Codificante (5'→3'):** \`${cur.complementDna}\``,
    `- **RNAm (5'→3'):** \`${cur.mrna}\``,
    `- **Classificação / HGVS:** ${mut.label}${hgvs ? ` (\`${hgvs}\`)` : ''}`,
    `- **Comprimento:** ${cur.lengthNt} nt | ${cur.biochemistry.lengthAa} aa | **GC:** ${cur.gcPercent}% | **%GC3:** ${adv.gc3Percent}%`,
    `- **Bioquímica:** ${cur.biochemistry.mwKda} kDa | **pI:** ${cur.biochemistry.pI} | **Carga (pH 7.4):** ${cur.biochemistry.netCharge74} | **GRAVY:** ${cur.biochemistry.gravy} | **ε₂₈₀:** ${adv.eps280} M⁻¹cm⁻¹`,
    `- **RSCU (Top códons):** ${rscuTop}`,
    `- **Tm Primer (5'→3', ${adv.primerSeq.length} nt):** ${adv.primerTm} °C (\`${adv.primerSeq}\`)`,
    `- **Restrição:** ${dig.hits.length ? dig.hits.map(h => `${h.enzyme}@${h.start}`).join(', ') + ` (Fragmentos: ${dig.fragments.join('+')} pb)` : 'Sem sítios clássicos'}`,
    `- **Proteína (3 letras):** ${cur.protein.map(p => p.abbr).join('-')}`,
    `- **Proteína (1 letra):** \`${prot1Letter}\``,
    `## Quadros de Leitura (ORFs)\n${orfSummary}`
  ].join('\n');
  downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'relatorio-proteinsynthesis.md');
  showBetaToast('Relatório Científico (.md) exportado com sucesso.');
}

  syncMissionsUI();

  // Compatibilidade interna com callbacks externos
  const openProteinStructureModal = (lv) => onOpenProteinStructure?.(lv);
  const pedagogyApi = { switchEvalTab: (tab) => onOpenEvalTab?.(tab) };

  state.diseases = await fetchDiseases();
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
    $('wb-dna-input').value = d.mutDna;
    lastObservedDna = d.mutDna;
    if ($('wb-compare-wt')) $('wb-compare-wt').checked = true;
    refreshWorkbench();
    if (window.innerWidth <= 1200) {
      const targetEl = $('lab-panel-molecular') || $('wb-dna-input');
      if (targetEl) {
        const reduce = document.body?.classList.contains('reduce-motion');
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

  const enforceUppercaseInput = (el, preserveFastaHeaders = false) => {
    if (!el || typeof el.value !== 'string') return;
    const raw = el.value;
    const next = preserveFastaHeaders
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
  };

  $('wb-dna-input').addEventListener('input', (e) => {
    enforceUppercaseInput(e.target);
    pushUndoSnapshot(lastObservedDna);
    lastObservedDna = $('wb-dna-input').value;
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
    const prev = wbUndoStack.pop();
    $('wb-undo-btn').disabled = wbUndoStack.length === 0;
    $('wb-dna-input').value = prev;
    lastObservedDna = prev;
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
    const csvSafe = (val) => {
      let s = String(val ?? '').replace(/\r?\n/g, ' ');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = ['Pos,Codon,Aminoacido,Sigla,Classe,MW_Da,KyteDoolittle'];
    (cur.protein || []).forEach((aa) => {
      rows.push([aa.position, aa.codon, aa.name, aa.abbr, aa.type, aa.mw, aa.kd].map(csvSafe).join(','));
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
    $('wb-dna-input').value = dna;
    lastObservedDna = dna;
    refreshWorkbench();
  });

  const loadCodingDemo = async () => {
    const dna = state.diseases[0]?.wildDna || generateRandomCodingDna(6);
    state.activeRef = state.diseases[0] || null;
    state.customTitle = '';
    state.selectedOrfFrame = null;
    state.wildDna = dna;
    $('wb-dna-input').value = dna;
    lastObservedDna = dna;
    await refreshWorkbench();
  };

  $('wb-snapshot-btn')?.addEventListener('click', async () => {
    await addRecord('snapshots', { label: state.activeRef ? state.activeRef.gene : 'Custom', dna: $('wb-dna-input').value });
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
  });
  $('onb-profile-grad')?.addEventListener('click', () => {
    setLayer('advanced');
    $('wb-mission-grad-btn')?.click();
  });
  $('onb-profile-prof')?.addEventListener('click', async () => {
    setLayer('intermediate');
    await setMode('evaluation');
    pedagogyApi?.switchEvalTab('bncc');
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
      $('wb-dna-input').value = cftr.mutDna;
      lastObservedDna = cftr.mutDna;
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
      $('wb-dna-input').value = ext.mutDna;
      lastObservedDna = ext.mutDna;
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

  // Edição in-place de bases diretamente na fita de DNA (#wb-duplex-grid) + Popover Touch + Ctrl+Z
  const CYCLE_BASE = { A: 'T', T: 'C', C: 'G', G: 'A' };
  const basePopover = $('wb-base-popover');
  let activePopoverIdx = -1;

  const getTemplateSeq = () => {
    const inp = $('wb-dna-input');
    const isCoding = Boolean($('wb-coding-mode')?.checked);
    const raw = String(inp?.value || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
    return { inp, isCoding, tpl: isCoding ? convertCodingToTemplate(raw) : raw };
  };

  const commitTemplateSeq = (inp, isCoding, nextTpl) => {
    const nextInput = isCoding ? convertCodingToTemplate(nextTpl) : nextTpl;
    inp.value = nextInput;
    lastObservedDna = nextInput;
    refreshWorkbench();
  };

  const closeBasePopover = () => {
    activePopoverIdx = -1;
    if (basePopover) basePopover.hidden = true;
  };

  const setBaseAt = (idx, newBase) => {
    const { inp, isCoding, tpl } = getTemplateSeq();
    if (idx < 0 || idx >= tpl.length || !/^[ATCG]$/.test(newBase)) return;
    if (tpl[idx] === newBase) return;
    pushUndoSnapshot(inp.value);
    const nextTpl = tpl.slice(0, idx) + newBase + tpl.slice(idx + 1);
    commitTemplateSeq(inp, isCoding, nextTpl);
    openBasePopover(idx, newBase);
  };

  const insertBaseAfter = (idx, newBase = 'A') => {
    const { inp, isCoding, tpl } = getTemplateSeq();
    if (idx < 0 || idx >= tpl.length) return;
    pushUndoSnapshot(inp.value);
    const nextTpl = tpl.slice(0, idx + 1) + newBase + tpl.slice(idx + 1);
    commitTemplateSeq(inp, isCoding, nextTpl);
    openBasePopover(idx + 1, newBase);
  };

  const editBaseAt = (idx, isDelete = false) => {
    const { inp, isCoding, tpl } = getTemplateSeq();
    if (idx < 0 || idx >= tpl.length) return;
    pushUndoSnapshot(inp.value);
    const nextBase = CYCLE_BASE[tpl[idx]] || 'A';
    const nextTpl = isDelete
      ? tpl.slice(0, idx) + tpl.slice(idx + 1)
      : tpl.slice(0, idx) + nextBase + tpl.slice(idx + 1);
    commitTemplateSeq(inp, isCoding, nextTpl);
    if (isDelete) closeBasePopover();
    else openBasePopover(idx, nextBase);
  };

  const openBasePopover = (idx, knownBase = null) => {
    if (!basePopover) return;
    const { tpl } = getTemplateSeq();
    if (idx < 0 || idx >= tpl.length) {
      closeBasePopover();
      return;
    }
    activePopoverIdx = idx;
    const curBase = knownBase || tpl[idx];
    basePopover.textContent = '';

    const posTag = document.createElement('span');
    posTag.className = 'wb-pop-pos';
    posTag.textContent = `Base #${idx + 1} (${curBase})`;
    basePopover.appendChild(posTag);

    const group = document.createElement('div');
    group.className = 'wb-pop-group';
    ['A', 'T', 'C', 'G'].forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `wb-pop-base base-${b.toLowerCase()}${b === curBase ? ' is-current' : ''}`;
      btn.textContent = b;
      btn.title = `Definir posição ${idx + 1} como ${b}`;
      btn.addEventListener('click', () => setBaseAt(idx, b));
      group.appendChild(btn);
    });
    basePopover.appendChild(group);

    const actions = document.createElement('div');
    actions.className = 'wb-pop-actions';

    const insBtn = document.createElement('button');
    insBtn.type = 'button';
    insBtn.className = 'beta-btn-mini';
    insBtn.textContent = '+ Inserir';
    insBtn.title = `Inserir uma base logo após a posição ${idx + 1}`;
    insBtn.addEventListener('click', () => insertBaseAfter(idx, curBase));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'beta-btn-mini is-danger';
    delBtn.textContent = '✕ Deletar';
    delBtn.title = `Remover a base na posição ${idx + 1}`;
    delBtn.addEventListener('click', () => editBaseAt(idx, true));

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'beta-btn-mini';
    closeBtn.textContent = 'Fechar';
    closeBtn.addEventListener('click', closeBasePopover);

    actions.append(insBtn, delBtn, closeBtn);
    basePopover.appendChild(actions);
    basePopover.hidden = false;
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (exportMenu?.open) exportMenu.open = false;
      if (basePopover && !basePopover.hidden) closeBasePopover();
    }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      if (e.target.closest('input, textarea')) return;
      const undoBtn = $('wb-undo-btn');
      if (undoBtn && !undoBtn.disabled) {
        e.preventDefault();
        undoBtn.click();
      }
    }
  });
  basePopover?.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', (e) => {
    if (!basePopover || basePopover.hidden) return;
    if (!e.target?.isConnected || basePopover.contains(e.target) || e.target.closest?.('#wb-duplex-grid')) return;
    closeBasePopover();
  });
  let lastDnaPointerType = 'mouse';
  $('wb-duplex-grid')?.addEventListener('pointerdown', (e) => {
    lastDnaPointerType = e.pointerType || 'mouse';
  });
  $('wb-duplex-grid')?.addEventListener('click', (e) => {
    const chip = e.target.closest?.('.nt-editable[data-nt-idx]');
    if (!chip) return;
    const idx = Number(chip.dataset.ntIdx);
    if (lastDnaPointerType === 'touch' && (basePopover?.hidden || activePopoverIdx !== idx)) {
      lastDnaPointerType = 'mouse';
      openBasePopover(idx);
      return;
    }
    lastDnaPointerType = 'mouse';
    editBaseAt(idx, e.shiftKey);
  });
  $('wb-duplex-grid')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const chip = e.target.closest?.('.nt-editable[data-nt-idx]');
    if (!chip) return;
    e.preventDefault();
    editBaseAt(Number(chip.dataset.ntIdx), e.shiftKey);
  });

  // Hover sincronizado DNA ↔ mRNA ↔ Alinhamento ↔ Proteína ↔ Hidropatia
  const molPanel = $('lab-panel-molecular');
  let activeSyncCodon = null;
  const setSyncHover = (cIdx) => {
    if (cIdx === activeSyncCodon) return;
    molPanel?.querySelectorAll('.is-sync-hover').forEach(el => el.classList.remove('is-sync-hover'));
    activeSyncCodon = cIdx;
    if (cIdx !== null && cIdx !== '') {
      molPanel?.querySelectorAll(`[data-codon-idx="${cIdx}"]`).forEach(el => el.classList.add('is-sync-hover'));
    }
  };
  molPanel?.addEventListener('mouseover', (e) => {
    const hit = e.target.closest?.('[data-codon-idx]');
    setSyncHover(hit ? hit.dataset.codonIdx : null);
  });
  molPanel?.addEventListener('mouseleave', () => setSyncHover(null));
  molPanel?.addEventListener('focusin', (e) => {
    const hit = e.target.closest?.('[data-codon-idx]');
    setSyncHover(hit ? hit.dataset.codonIdx : null);
  });
  molPanel?.addEventListener('focusout', (e) => {
    if (!molPanel.contains(e.relatedTarget)) setSyncHover(null);
  });

  $('wb-coding-mode')?.addEventListener('change', refreshWorkbench);

  const loadSequenceInWorkbench = async ({ dna, wildDna, activeRef = null, customTitle = '', compareWt }) => {
    state.activeRef = activeRef;
    state.selectedOrfFrame = null;
    state.customTitle = customTitle;
    if (wildDna !== undefined) state.wildDna = wildDna;
    if ($('wb-dna-input')) $('wb-dna-input').value = dna;
    lastObservedDna = dna;
    if (compareWt !== undefined && $('wb-compare-wt')) $('wb-compare-wt').checked = compareWt;
    await refreshWorkbench();
  };

  const applyEditedDna = (newInputDna) => {
    pushUndoSnapshot($('wb-dna-input').value);
    $('wb-dna-input').value = newInputDna;
    lastObservedDna = newInputDna;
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

  const highlightDuplexCol = (pos1) => {
    const col = document.querySelector(`#wb-duplex-grid .bp-col:nth-child(${pos1})`);
    if (!col) return;
    col.classList.remove('is-guided-target');
    void col.offsetWidth;
    col.classList.add('is-guided-target');
    col.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'center' });
  };

  const startMission = async (missionId) => {
    await setMode?.('workbench');
    if (missionId === 'hbs_cure') {
      switchLab?.('molecular');
      const sickle = (state.diseases || []).find(d => d.id === 'sickle');
      if (sickle) selectReferenceDisease(sickle);
      else document.querySelector('#wb-ref-list .ref-item[data-ref-id="sickle"]')?.click();
      setTimeout(() => highlightDuplexCol(20), 60);
      showBetaToast('Base #20 destacada (T→A): clique para restaurar GLU (HbA)!', 'fa-magic');
    } else if (missionId === 'silent_mut') {
      switchLab?.('molecular');
      if (!state.currentAnalysis?.dna) await loadCodingDemo();
      setTimeout(() => highlightDuplexCol(6), 60);
      showBetaToast('Altere a base #6 destacada (posição wobble) preservando o mesmo aminoácido!', 'fa-magic');
    } else if (missionId === 'nonsense_mut') {
      switchLab?.('molecular');
      if (!state.currentAnalysis?.dna) await loadCodingDemo();
      setTimeout(() => highlightDuplexCol(7), 60);
      showBetaToast('Altere uma base (ex.: pos. #7) para gerar um códon STOP prematuro (UAA/UAG/UGA)!', 'fa-magic');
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
    }
  };

  $('wb-missions-list')?.addEventListener('click', (e) => {
    const go = e.target.closest?.('[data-mission-go]');
    if (!go) return;
    startMission(go.dataset.missionGo);
  });

  return {
    refreshWorkbench,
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
