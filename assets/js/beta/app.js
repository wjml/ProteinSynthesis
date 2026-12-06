/**
 * assets/js/beta/app.js
 * Controlador principal do Modo Beta 2.0 (3 Modos Cognitivos + 3 Camadas de Visualização).
 */

import { analyzeDna, analyzeLocal, fetchDiseases, generateRandomCodingDna, alignNeedlemanWunsch, formatHgvsVariant, convertCodingToTemplate, scanRestrictionSites, computeAdvancedBioMetrics, computeCodonUsageRscu, FALLBACK_DISEASES } from './bio.js';
import { addRecord, listRecords, deleteRecord, getPref, setPref, saveMastery, loadMastery } from './store.js';
import { findPamTargets, simulateCrisprRepair, checkHdrPamPreservation, computePunnett, computeDihybrid, computeEpistasis, computeAbo, computeLinkage, computeThreePointCross, computeHardyWeinberg, computeBreedingResponse, computeDeterministicTrajectory, simulateDriftAndSelection } from './labs.js';
import { PEDIGREE_PATTERNS, computeBayesianCarrierRisk, renderPedigreeSvg, KARYOTYPE_CONDITIONS, DENVER_GROUPS, simulateNondisjunction, CODON_64 } from './labs_extra.js';
import { STATIC_QUIZ_BANK, buildDynamicQuizItem, getQuizHint } from './quiz_bank.js';
import { renderCompositionChart, openAaDialog, initRibosomeController, initReplicationController } from './visuals_mol.js';
import { initTranscriptionController } from './transcription_studio.js';
import { renderDiseaseSvg, renderChargaffVisual, renderSplicingDiagram, renderCodonWheel, renderAtlasCrisprSvg, renderAtlasMendelSvg, renderAtlasPopgenSvg, renderAtlasCytogenSvg, renderAtlasPedigreeSvg, renderCentralDogmaVisual } from './visuals_atlas.js';
import { ATLAS_CHAPTER_ORDER, ATLAS_CHAPTER_META, ATLAS_GLOSSARY, renderChapterGlossary, createQuickCheckController } from './atlas_extras.js';
import { renderChromosomeSvg, renderMeiosisSvg, renderCrisprMap, renderPhenotypeBars, renderDriftSvg, renderCrossingOverSvg } from './visuals_labs.js';
import { initLocalIcons } from './icons.js';
import { initResearchStudio } from './research_studio.js';

const LAYER_GUIDES = {
  basic: 'Camada Básica: exibe o fluxo essencial DNA → RNAm → Proteína, ideal para introdução ao código genético.',
  intermediate: 'Camada Intermediária: adiciona fita complementar antiparalela (5\'→3\'), classes bioquímicas dos aminoácidos e comparação com Wild-Type.',
  advanced: 'Camada Avançada: ativa os 6 quadros de leitura (ORFs), alinhamento nt-a-nt, massa molecular (kDa), pI estimado, carga em pH 7.4 e gráfico de hidropatia Kyte-Doolittle.'
};

const state = {
  diseases: [],
  activeRef: null,
  customTitle: '',
  wildDna: '',
  selectedOrfFrame: null,
  currentAnalysis: null,
  wildAnalysis: null,
  windowStart: 0
};
const MAX_VISUAL_NT = 360;

const $ = (id) => document.getElementById(id);

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function serializeStandaloneSvg(svgEl, { withBg = false } = {}) {
  const clone = svgEl.cloneNode(true);
  const rect = svgEl.getBoundingClientRect();
  const vb = svgEl.viewBox?.baseVal;
  const w = Math.max(300, Math.round(vb?.width || rect.width || 640));
  const h = Math.max(120, Math.round(vb?.height || rect.height || 260));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));

  const cs = getComputedStyle(document.body);
  const fgColor = cs.getPropertyValue('--fg')?.trim() || cs.color || '#18181b';
  const surfaceColor = cs.getPropertyValue('--surface')?.trim() || '#ffffff';

  if (withBg) {
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', String(vb?.x || 0));
    bgRect.setAttribute('y', String(vb?.y || 0));
    bgRect.setAttribute('width', String(vb?.width || w));
    bgRect.setAttribute('height', String(vb?.height || h));
    bgRect.setAttribute('fill', surfaceColor);
    clone.insertBefore(bgRect, clone.firstChild);
  }

  let xml = new XMLSerializer().serializeToString(clone);
  // Resolve todas as CSS custom properties var(--token) e currentColor para renderização fiel fora da página
  xml = xml.replace(/var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^)]+))?\s*\)/g, (_m, name, fb) => {
    const val = cs.getPropertyValue(name)?.trim();
    return val || (fb ? fb.trim() : fgColor);
  });
  xml = xml.replace(/\bcurrentColor\b/g, fgColor);
  return { xml, w, h, surfaceColor };
}

function exportSvgAsPng(svgEl, filename = 'grafico-proteinsynthesis.png') {
  if (!svgEl) return;
  const { xml, w, h, surfaceColor } = serializeStandaloneSvg(svgEl, { withBg: false });
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = surfaceColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) downloadBlob(pngBlob, filename);
      }, 'image/png');
    }
    URL.revokeObjectURL(svgUrl);
  };
  img.onerror = () => URL.revokeObjectURL(svgUrl);
  img.src = svgUrl;
}

function flashButtonFeedback(btn, html, ms = 1400) {
  if (!btn) return;
  if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
  if (btn._flashTimer) clearTimeout(btn._flashTimer);
  btn.innerHTML = html;
  btn._flashTimer = setTimeout(() => {
    btn.innerHTML = btn.dataset.origHtml;
    btn._flashTimer = 0;
  }, ms);
}

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function numInput(id, fallback) {
  const el = $(id);
  if (!el || el.value === '') return fallback;
  const n = Number(el.value);
  return Number.isFinite(n) ? n : fallback;
}

let onLayerChangeCb = null;

function setLayer(layer) {
  document.body.setAttribute('data-layer', layer);
  setPref('proteinSynthesis.betaLayer', layer);
  document.querySelectorAll('.layer-btn').forEach((btn) => {
    const active = btn.dataset.layerTarget === layer;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  const guide = $('wb-layer-guide');
  if (guide) guide.textContent = LAYER_GUIDES[layer] || LAYER_GUIDES.intermediate;
  onLayerChangeCb?.(layer);
}

function setMode(mode) {
  setPref('proteinSynthesis.betaMode', mode);
  document.querySelectorAll('.beta-mode-btn').forEach((btn) => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  ['atlas', 'workbench', 'evaluation'].forEach((m) => {
    const el = $(`view-${m}`);
    if (el) el.hidden = m !== mode;
  });
}

function applyTheme(isDark) {
  document.body.classList.toggle('dark-theme', isDark);
  const btn = $('beta-theme-toggle');
  const icon = $('beta-theme-icon');
  const label = $('beta-theme-label');
  if (btn) btn.setAttribute('aria-pressed', String(isDark));
  if (icon) icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
  if (label) label.textContent = isDark ? 'Claro' : 'Escuro';
  setPref('proteinSynthesis.theme', isDark ? 'dark' : 'light');
}

function applyProjectorMode(enabled) {
  document.body.classList.toggle('projector-mode', enabled);
  const btn = $('beta-projector-btn');
  if (btn) btn.setAttribute('aria-pressed', String(enabled));
  setPref('proteinSynthesis.projectorMode', enabled ? '1' : '0');
}

const missionsDone = new Set(safeJsonParse(getPref('proteinSynthesis.missionsDone', '[]'), []));

function syncMissionsUI() {
  const list = $('wb-missions-list');
  const badge = $('wb-missions-badge');
  if (badge) badge.textContent = `${missionsDone.size} / 4`;
  if (!list) return;
  list.querySelectorAll('li[data-mission]').forEach((li) => {
    const done = missionsDone.has(li.dataset.mission);
    li.classList.toggle('is-done', done);
    const chk = li.querySelector('.m-check');
    if (chk) chk.textContent = done ? '✓' : '○';
  });
}

function markMissionDone(id) {
  if (!id || missionsDone.has(id)) return;
  missionsDone.add(id);
  setPref('proteinSynthesis.missionsDone', JSON.stringify([...missionsDone]));
  syncMissionsUI();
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
  const compareWt = $('wb-compare-wt')?.checked && Boolean(state.wildDna);
  const isCodingInput = Boolean($('wb-coding-mode')?.checked);
  const rawInput = input.value;
  const cleaned = rawInput.toUpperCase().replace(/[^ATCGU]/g, '');
  const raw = isCodingInput ? convertCodingToTemplate(cleaned) : rawInput;

  const welcomeBanner = $('wb-welcome-banner');
  if (welcomeBanner) welcomeBanner.hidden = Boolean(cleaned);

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
    ['ins-length', 'ins-gc', 'ins-mw', 'ins-pi', 'ins-charge', 'ins-gravy', 'ins-eps280', 'ins-gc3', 'ins-tm'].forEach((id) => {
      const el = $(id);
      if (el) el.textContent = '—';
    });
    if ($('ins-restriction-box')) $('ins-restriction-box').textContent = 'Nenhum sítio de corte detectado.';
    if ($('ins-rscu-box')) $('ins-rscu-box').textContent = '—';
    renderCompositionChart($('ins-comp-chart'), []);
    return;
  }

  let cur;
  let wild;
  try {
    [cur, wild] = await Promise.all([
      analyzeDna(raw, { signal }),
      compareWt ? analyzeDna(state.wildDna, { signal }) : Promise.resolve(null)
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
  $('wb-seq-header').textContent = titleText;
  $('wb-seq-stats').textContent = `${cur.lengthNt} nt · ${cur.biochemistry.lengthAa} aa · GC ${cur.gcPercent}%`;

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

  // Proteção DOM para sequências muito longas (>360 nt): exibe janela deslizante mantendo 100% da análise global
  const winBar = $('wb-window-bar');
  const isWindowed = cur.dna.length > MAX_VISUAL_NT && !orfMeta;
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
      info.textContent = `⚡ Modo alta performance: exibindo nt ${winStart + 1}–${winEnd} de ${cur.dna.length} (métricas, ORFs e exportações usam 100% da sequência)`;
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

  renderDuplexDna($('wb-duplex-grid'), visDna, visComp, visCmpDna, orfMeta, winStart);
  renderMrnaTrack($('wb-track-rna'), visDna, visComp, visMrna, orfMeta, undefined, winStart);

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
  if (state.activeRef?.id === 'sickle' && cur.dna === state.activeRef.wildDna) markMissionDone('hbs_cure');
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
      card.append(abbr, name);
      if (changed) {
        const detail = document.createElement('div');
        detail.className = 'aa-mut-detail';
        detail.textContent = `Antes: ${wAa.abbr}`;
        card.appendChild(detail);
      }
      const type = document.createElement('span');
      type.className = 'aa-card-type';
      type.textContent = aa.type;
      card.appendChild(type);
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
      const sType = document.createElement('span');
      sType.className = 'aa-card-type mono';
      sType.textContent = stopCodon.codon || 'Término';
      stopCard.append(sAbbr, sName, sType);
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

  $('ins-length').textContent = `${cur.biochemistry.lengthAa} aa`;
  $('ins-gc').textContent = `${cur.gcPercent}%`;
  $('ins-mw').textContent = `${cur.biochemistry.mwKda} kDa`;
  $('ins-pi').textContent = String(cur.biochemistry.pI);
  $('ins-charge').textContent = `${cur.biochemistry.netCharge74 >= 0 ? '+' : ''}${cur.biochemistry.netCharge74}`;
  $('ins-gravy').textContent = String(cur.biochemistry.gravy);
  $('wb-gravy-badge').textContent = `GRAVY: ${cur.biochemistry.gravy}`;
  const advBio = computeAdvancedBioMetrics(cur);
  if ($('ins-eps280')) $('ins-eps280').textContent = String(advBio.eps280);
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
    rscuBox.textContent = rscu.length
      ? rscu.slice(0, 8).map(r => `${r.codon}(${r.abbr}): ${r.rscu}`).join(' · ')
      : '—';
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

function generateDocenteList() {
  const count = Math.max(1, Math.min(10, Number($('docente-count').value) || 4));
  const axis = $('docente-axis')?.value || 'mixed';
  const version = $('docente-version')?.value || 'professor';
  const isStudent = version === 'student';
  const school = ($('docente-school')?.value || '').trim();
  const teacher = ($('docente-teacher')?.value || '').trim();
  const turma = ($('docente-class')?.value || '').trim();
  if ($('docente-version-badge')) {
    $('docente-version-badge').textContent = isStudent ? 'Versão Aluno' : 'Versão Professor';
  }
  const preview = $('docente-preview');
  preview.textContent = '';

  const examHead = document.createElement('div');
  examHead.className = 'docente-exam-head';
  const headParts = [
    school ? `<strong>Instituição:</strong> ${school}` : '<strong>Instituição:</strong> ____________________________',
    teacher ? `<strong>Professor(a):</strong> ${teacher}` : '<strong>Professor(a):</strong> ______________________',
    turma ? `<strong>Turma:</strong> ${turma}` : '<strong>Turma:</strong> ____________'
  ];
  examHead.innerHTML = `${headParts.join(' &nbsp;·&nbsp; ')}<br><strong>Aluno(a):</strong> ________________________________________ &nbsp;·&nbsp; <strong>Data:</strong> ____/____/______ &nbsp;·&nbsp; <strong>Nota:</strong> ______`;
  preview.appendChild(examHead);

  const title = document.createElement('h3');
  title.textContent = `Lista de Exercícios A4 — Genética & Biologia Molecular (${count} questões · BNCC EM13CNT201 / EM13CNT205)`;
  preview.appendChild(title);

  const pickRand = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const ol = document.createElement('ol');
  const keyOl = document.createElement('ol');
  const axisCycle = axis === 'mixed'
    ? ['molecular', 'mendel', 'popgen', 'pedigree', 'karyotype', 'crispr']
    : [axis];

  for (let i = 0; i < count; i++) {
    const kind = axisCycle[i % axisCycle.length];
    const li = document.createElement('li');
    const kLi = document.createElement('li');
    kLi.className = 'mono';
    if (kind === 'mendel') {
      const pairs = [
        ['Aa', 'Aa', 'dominância completa', '3:1 (75% dom. : 25% rec.) · Genótipos 1 AA : 2 Aa : 1 aa'],
        ['Aa', 'aa', 'dominância completa (cruzamento-teste)', '1:1 (50% dom. : 50% rec.) · Genótipos 1 Aa : 1 aa'],
        ['AaBb', 'AaBb', 'segregação independente', '9:3:3:1 (9 A_B_ : 3 A_bb : 3 aaB_ : 1 aabb)'],
        ['Iᴬi', 'Iᴮi', 'codominância (Sistema ABO)', '25% AB (IᴬIᴮ) : 25% A (Iᴬi) : 25% B (Iᴮi) : 25% O (ii)'],
        ['BbEe', 'BbEe', 'epistasia recessiva (Labrador)', '9 Preto (B_E_) : 3 Chocolate (bbE_) : 4 Dourado (__ee)']
      ];
      const pick = pickRand(pairs);
      li.textContent = `[BNCC EM13CNT205 · Mendel] Determine as proporções genotípicas e fenotípicas esperadas no cruzamento ${pick[0]} × ${pick[1]} (${pick[2]}).`;
      kLi.textContent = `Cruzamento ${pick[0]} × ${pick[1]} → ${pick[3]}`;
    } else if (kind === 'popgen') {
      const q = pickRand([0.1, 0.2, 0.25, 0.3, 0.4]);
      const p = Number((1 - q).toFixed(2));
      const N = pickRand([500, 1000, 2000]);
      li.textContent = `[BNCC EM13CNT205 · Hardy-Weinberg] Em uma população em equilíbrio com q = ${q}, calcule p, p², 2pq (portadores) e q² em ${N.toLocaleString('pt-BR')} indivíduos.`;
      kLi.textContent = `p=${p}, q=${q} → AA=${Math.round(p * p * N)}, Aa=${Math.round(2 * p * q * N)}, aa=${Math.round(q * q * N)}`;
    } else if (kind === 'pedigree') {
      const patKey = pickRand(['AR', 'AD', 'XR', 'MT']);
      const pat = PEDIGREE_PATTERNS[patKey];
      const pTxt = document.createElement('div');
      pTxt.textContent = '[BNCC EM13CNT201 · Heredogramas] Analise o heredograma abaixo, identifique o padrão de herança mais provável e justifique com critérios genealógicos:';
      const svgWrap = document.createElement('div');
      svgWrap.className = 'docente-svg-embed';
      svgWrap.appendChild(renderPedigreeSvg(patKey, { showGenotypes: false, showCarriers: true }));
      li.append(pTxt, svgWrap);
      kLi.textContent = `${pat.name}: ${pat.desc}`;
    } else if (kind === 'karyotype') {
      const kKey = pickRand(['down', 'edwards', 'patau', 'turner', 'klinefelter', 'cri_du_chat', 'philadelphia']);
      const cond = KARYOTYPE_CONDITIONS[kKey];
      const pTxt = document.createElement('div');
      pTxt.textContent = `[BNCC EM13CNT201 · Citogenética] A partir dos cromossomos destacados e da fórmula ISCN "${cond.iscn}", identifique a condição clínica e explique o mecanismo cromossômico envolvido:`;
      const svgWrap = document.createElement('div');
      svgWrap.className = 'docente-svg-embed quiz-karyo-preview';
      [5, 13, 18, 21].forEach((pairNum) => {
        const grp = DENVER_GROUPS.find(g => g.pairs.includes(pairNum));
        const cnt = cond.extra === pairNum ? 3 : 2;
        const isDel = cond.delPair === pairNum;
        const box = document.createElement('div');
        box.className = 'karyo-pair';
        const ch = document.createElement('div');
        ch.className = 'karyo-chroms';
        for (let c = 0; c < cnt; c++) {
          ch.appendChild(renderChromosomeSvg({ h: Math.round(grp.h * 0.78), pRatio: grp.pRatio, isAnomaly: cnt === 3 || (isDel && c === 1), isDeletedP: isDel && c === 1 }));
        }
        const lbl = document.createElement('span');
        lbl.className = 'mono';
        lbl.textContent = `Par ${pairNum}`;
        box.append(ch, lbl);
        svgWrap.appendChild(box);
      });
      li.append(pTxt, svgWrap);
      kLi.textContent = `${cond.name} (${cond.iscn}): ${cond.desc}`;
    } else if (kind === 'crispr') {
      const isCas12a = Math.random() < 0.4;
      li.textContent = isCas12a
        ? '[BNCC EM13CNT304 · CRISPR] Compare as nucleases SpCas9 e LbCas12a quanto ao motivo PAM, extremidades do corte (cego vs. 5\'-overhang) e indique quando escolher NHEJ ou HDR.'
        : '[BNCC EM13CNT304 · CRISPR] Em um protocolo de edição gênica com SpCas9 (PAM 5\'-NGG-3\'), explique a função do sgRNA (região Seed) e por que mutações silenciosas no PAM evitam reclivagem após HDR.';
      kLi.textContent = isCas12a
        ? 'SpCas9: PAM 5\'-NGG-3\', DSB cego (-3 pb); LbCas12a: PAM 5\'-TTTV-3\', corte escalonado 5\'-overhang. NHEJ → knockout (indels); HDR → edição precisa c/ molde.'
        : 'Seed (8–10 nt proximais ao PAM) controla especificidade do R-loop; mutar silenciosamente o PAM no molde HDR impede nova clivagem pela Cas9 sem alterar o aminoácido.';
    } else {
      const dna = generateRandomCodingDna(5);
      const sol = analyzeLocal(dna);
      const aaStr = sol.protein.map(p => p.abbr).join('-') || 'Sem tradução';
      li.textContent = `[BNCC EM13CNT201 · Molecular] Transcreva (5'→3') e traduza (N→C) a fita molde de DNA (3'→5'): ${dna}`;
      kLi.textContent = `DNA 3'-${dna}-5' → RNAm 5'-${sol.mrna}-3' → Proteína: ${aaStr} (${sol.biochemistry.lengthAa} aa · GC ${sol.gcPercent}%)`;
    }
    if (isStudent) {
      const lines = document.createElement('div');
      lines.className = 'docente-answer-lines';
      lines.innerHTML = '<span></span><span></span>';
      li.appendChild(lines);
    }
    ol.appendChild(li);
    keyOl.appendChild(kLi);
  }
  preview.appendChild(ol);

  if (!isStudent) {
    const keyWrap = document.createElement('div');
    keyWrap.className = 'docente-answer-key';
    const keyTitle = document.createElement('h4');
    keyTitle.textContent = 'Gabarito Docente Completo (Página Separada na Impressão A4)';
    keyWrap.append(keyTitle, keyOl);
    preview.appendChild(keyWrap);
  }
}

function exportMarkdownReport() {
  const cur = state.currentAnalysis;
  if (!cur) {
    const preview = $('docente-preview');
    if (preview) {
      const warn = document.createElement('p');
      warn.className = 'muted-text';
      warn.textContent = '⚠ Carregue ou digite uma sequência na Bancada antes de exportar o Relatório Científico (.md).';
      preview.prepend(warn);
    }
    return;
  }
  const mut = classifyMutation(state.wildAnalysis, cur);
  const hgvs = state.wildAnalysis ? formatHgvsVariant(state.wildAnalysis, cur) : '';
  const adv = computeAdvancedBioMetrics(cur);
  const dig = scanRestrictionSites(cur.complementDna || '');
  const orfSummary = (cur.orfs || [])
    .filter(o => o.hasOrf)
    .map(o => `  - Quadro ${o.frame}: início nt ${o.startNt}, ${o.lengthAa} aa${o.hasStop ? ' (com STOP)' : ''}`)
    .join('\n') || '  - Nenhum ORF completo localizado.';
  const md = [
    `# Relatório Científico — ${cur.header}`,
    `- **DNA Molde (3'→5'):** \`${cur.dna}\``,
    `- **DNA Codificante (5'→3'):** \`${cur.complementDna}\``,
    `- **RNAm (5'→3'):** \`${cur.mrna}\``,
    `- **Classificação / HGVS:** ${mut.label}${hgvs ? ` (\`${hgvs}\`)` : ''}`,
    `- **Comprimento:** ${cur.lengthNt} nt | ${cur.biochemistry.lengthAa} aa | **GC:** ${cur.gcPercent}% | **%GC3:** ${adv.gc3Percent}%`,
    `- **Bioquímica:** ${cur.biochemistry.mwKda} kDa | **pI:** ${cur.biochemistry.pI} | **Carga (pH 7.4):** ${cur.biochemistry.netCharge74} | **GRAVY:** ${cur.biochemistry.gravy} | **ε₂₈₀:** ${adv.eps280} M⁻¹cm⁻¹`,
    `- **Tm Primer (5'→3', ${adv.primerSeq.length} nt):** ${adv.primerTm} °C (\`${adv.primerSeq}\`)`,
    `- **Restrição:** ${dig.hits.length ? dig.hits.map(h => `${h.enzyme}@${h.start}`).join(', ') + ` (Fragmentos: ${dig.fragments.join('+')} pb)` : 'Sem sítios clássicos'}`,
    `- **Proteína:** ${cur.protein.map(p => p.abbr).join('-')}`,
    `## Quadros de Leitura (ORFs)\n${orfSummary}`
  ].join('\n');
  downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'relatorio-proteinsynthesis.md');
}

async function init() {
  initLocalIcons();
  applyTheme(getPref('proteinSynthesis.theme', 'light') === 'dark');
  applyProjectorMode(getPref('proteinSynthesis.projectorMode', '0') === '1');
  syncMissionsUI();
  setLayer(getPref('proteinSynthesis.betaLayer', 'intermediate'));
  setMode(getPref('proteinSynthesis.betaMode', 'workbench'));

  document.querySelectorAll('.layer-btn').forEach((btn) => {
    btn.addEventListener('click', () => setLayer(btn.dataset.layerTarget));
  });
  document.querySelectorAll('.beta-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });
  $('beta-theme-toggle').addEventListener('click', () => {
    applyTheme(!document.body.classList.contains('dark-theme'));
  });
  $('beta-projector-btn')?.addEventListener('click', () => {
    applyProjectorMode(!document.body.classList.contains('projector-mode'));
  });
  $('beta-to-classic').addEventListener('click', () => setPref('proteinSynthesis.uiMode', 'classic'));

  state.diseases = await fetchDiseases();
  const refList = $('wb-ref-list');
  state.diseases.forEach((d) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ref-item';
    btn.textContent = `${d.gene} · ${d.title}`;
    btn.addEventListener('click', () => {
      pushUndoSnapshot($('wb-dna-input').value);
      refList.querySelectorAll('.ref-item').forEach(el => el.classList.remove('active'));
      btn.classList.add('active');
      state.activeRef = d;
      state.customTitle = '';
      state.selectedOrfFrame = null;
      state.wildDna = d.wildDna;
      $('wb-dna-input').value = d.mutDna;
      lastObservedDna = d.mutDna;
      if ($('wb-compare-wt')) $('wb-compare-wt').checked = true;
      refreshWorkbench();
    });
    refList.appendChild(btn);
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
  $('crispr-grna-filter')?.addEventListener('input', (e) => enforceUppercaseInput(e.target));
  $('crispr-donor-input')?.addEventListener('input', (e) => enforceUppercaseInput(e.target));
  $('fasta-textarea')?.addEventListener('input', (e) => enforceUppercaseInput(e.target, true));
  $('wb-compare-wt').addEventListener('change', refreshWorkbench);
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
  $('wb-share-btn')?.addEventListener('click', async () => {
    const seq = state.currentAnalysis?.dna || $('wb-dna-input').value.trim();
    const params = new URLSearchParams();
    params.set('mode', 'workbench');
    params.set('lab', $('view-workbench')?.dataset.activeLab || 'molecular');
    params.set('layer', document.body.getAttribute('data-layer') || 'intermediate');
    if (seq) params.set('seq', seq);
    const url = `${location.origin}${location.pathname}?${params.toString()}`;
    try { await navigator.clipboard?.writeText(url); } catch { /* fallback */ }
    flashButtonFeedback($('wb-share-btn'), '<i class="fas fa-check" aria-hidden="true"></i> Copiado!');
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
      rows.push(`${aa.position},${aa.codon},"${aa.name}",${aa.abbr},"${aa.type}",${aa.mw},${aa.kd}`);
    });
    downloadBlob(new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' }), 'proteina-proteinsynthesis.csv');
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
  $('crispr-png-btn')?.addEventListener('click', () => {
    exportSvgAsPng($('crispr-map-svg')?.querySelector('svg'), 'mapa-crispr.png');
  });
  $('pedigree-png-btn')?.addEventListener('click', () => {
    exportSvgAsPng($('pedigree-svg-host')?.querySelector('svg'), 'heredograma-proteinsynthesis.png');
  });
  $('docente-axis')?.addEventListener('change', generateDocenteList);
  $('wb-random-btn').addEventListener('click', () => {
    pushUndoSnapshot($('wb-dna-input').value);
    const dna = generateRandomCodingDna(6);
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

  initRibosomeController({
    getContext: () => {
      const ov = state.ribosomeOverride || null;
      if (ov && ov.matureMrna) {
        return { analysis: state.currentAnalysis, orfMeta: null, overrideMrna: ov.matureMrna, overrideLabel: ov.label };
      }
      const isAdv = document.body.getAttribute('data-layer') === 'advanced';
      const orfMeta = isAdv ? getActiveOrfMeta(state.currentAnalysis, state.selectedOrfFrame) : null;
      return { analysis: state.currentAnalysis, orfMeta };
    },
    onLoadDemo: loadCodingDemo
  });
  $('wb-ribosome-btn')?.addEventListener('click', (e) => { if (e.isTrusted) state.ribosomeOverride = null; }, true);

  initReplicationController({
    getDna: () => state.currentAnalysis?.dna || '',
    getWildDna: () => state.wildDna || '',
    onLoadDemo: loadCodingDemo
  });

  initTranscriptionController({
    getDna: () => state.currentAnalysis?.dna || '',
    onLoadDemo: loadCodingDemo,
    onOpenRibosome: (payload) => {
      state.ribosomeOverride = payload?.matureMrna ? payload : null;
      $('wb-ribosome-btn')?.click();
    }
  });
  $('wb-snapshot-btn').addEventListener('click', async () => {
    await addRecord('snapshots', { label: state.activeRef ? state.activeRef.gene : 'Custom', dna: $('wb-dna-input').value });
    renderSnapshots();
  });

  // FASTA Modal
  const dialog = $('fasta-dialog');
  $('wb-open-fasta').addEventListener('click', () => dialog.showModal());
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
  $('onb-profile-prof')?.addEventListener('click', () => {
    setLayer('intermediate');
    setMode('evaluation');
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
  document.querySelectorAll('[data-jump-atlas]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ch = btn.dataset.jumpAtlas;
      setMode('atlas');
      if (ch) selectAtlasChapter(ch);
    });
  });

  // Caderno do Aluno (IndexedDB: nota contextualizada por capítulo + exportação .md)
  let currentAtlasCh = 'dogma';
  $('notebook-save-btn')?.addEventListener('click', async () => {
    const text = $('notebook-input').value.trim();
    if (!text) return;
    const chTag = ATLAS_CHAPTER_META[currentAtlasCh]?.tag || 'Atlas';
    await addRecord('notebook', { text, chapter: currentAtlasCh, chapterTag: chTag });
    $('notebook-input').value = '';
    renderNotebook();
  });
  $('notebook-export-btn')?.addEventListener('click', async () => {
    const notes = await listRecords('notebook');
    if (!notes.length) return;
    const md = [
      '# Caderno do Aluno — ProteinSynthesis Atlas Vivo',
      '',
      ...notes.map((n, i) => `## ${i + 1}. ${n.chapterTag || 'Nota'}\n${n.text}\n`)
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, 'caderno-atlas-proteinsynthesis.md');
  });

  // Avaliação & Docente (opções dinâmicas renderizadas por renderQuiz)
  $('docente-generate-btn').addEventListener('click', generateDocenteList);
  $('docente-version')?.addEventListener('change', generateDocenteList);
  ['docente-school', 'docente-teacher', 'docente-class'].forEach(id => $(id)?.addEventListener('input', generateDocenteList));
  $('docente-print-btn').addEventListener('click', () => window.print());
  $('docente-export-md').addEventListener('click', exportMarkdownReport);

  const urlSeq = new URLSearchParams(window.location.search).get('seq');
  if (urlSeq) {
    const cleanUrlSeq = urlSeq.toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
    if (cleanUrlSeq) {
      $('wb-dna-input').value = cleanUrlSeq;
      state.wildDna = cleanUrlSeq;
      state.customTitle = 'Sequência via Link (?seq=)';
    }
  }

  await Promise.all([refreshWorkbench(), renderSnapshots(), renderNotebook()]);
  generateDocenteList();

  // Edição in-place de bases diretamente na fita de DNA (#wb-duplex-grid) + Atalho global Ctrl+Z
  const CYCLE_BASE = { A: 'T', T: 'C', C: 'G', G: 'A' };
  const editBaseAt = (idx, isDelete = false) => {
    const inp = $('wb-dna-input');
    const isCoding = Boolean($('wb-coding-mode')?.checked);
    const raw = String(inp?.value || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
    const tpl = isCoding ? convertCodingToTemplate(raw) : raw;
    if (idx < 0 || idx >= tpl.length) return;
    pushUndoSnapshot(inp.value);
    const nextTpl = isDelete
      ? tpl.slice(0, idx) + tpl.slice(idx + 1)
      : tpl.slice(0, idx) + (CYCLE_BASE[tpl[idx]] || 'A') + tpl.slice(idx + 1);
    const nextInput = isCoding ? convertCodingToTemplate(nextTpl) : nextTpl;
    inp.value = nextInput;
    lastObservedDna = nextInput;
    refreshWorkbench();
  };
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      if (e.target.closest('input, textarea')) return;
      const undoBtn = $('wb-undo-btn');
      if (undoBtn && !undoBtn.disabled) {
        e.preventDefault();
        undoBtn.click();
      }
    }
  });
  $('wb-duplex-grid')?.addEventListener('click', (e) => {
    const chip = e.target.closest?.('.nt-editable[data-nt-idx]');
    if (!chip) return;
    editBaseAt(Number(chip.dataset.ntIdx), e.shiftKey);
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

  // Sub-módulos da Bancada (Molecular, CRISPR, Mendel, PopGen, Heredogramas, Cariótipo, Pesquisa & Pós) — Context-Aware
  let researchStudioApi = null;
  document.querySelectorAll('#beta-lab-switcher [data-lab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.lab;
      if ($('view-workbench')) $('view-workbench').dataset.activeLab = target;
      document.querySelectorAll('#beta-lab-switcher [data-lab]').forEach(b => b.classList.toggle('active', b === btn));
      ['molecular', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype', 'research'].forEach((id) => {
        const panel = $(`lab-panel-${id}`);
        if (panel) panel.hidden = id !== target;
      });
      if (target === 'crispr' && $('wb-dna-input')?.value.trim() && !$('crispr-targets-list')?.children.length) {
        $('crispr-scan-btn')?.click();
      }
      if (target === 'research') {
        researchStudioApi?.refreshPcrAndSanger();
      }
    });
  });

  $('wb-coding-mode')?.addEventListener('change', refreshWorkbench);
  // CRISPR-Cas9 & LbCas12a (Dual-Strand na fita codificante 5'->3' + Checagem PAM no HDR + Base Editing)
  let lastCrisprEdited = '';
  let lastCrisprTarget = null;
  const selectCrisprTarget = (codingDna, target) => {
    lastCrisprTarget = target;
    if ($('crispr-base-apply-btn')) $('crispr-base-apply-btn').hidden = true;
    const mode = document.querySelector('input[name="crispr-mode"]:checked')?.value || 'nhej';
    const donor = $('crispr-donor-input')?.value || '';
    const editedCoding = simulateCrisprRepair(codingDna, target.cutPos, mode, donor);
    const isCodingInput = Boolean($('wb-coding-mode')?.checked);
    // Aplica na Bancada respeitando o modo ativo (Codificante 5'->3' ou Molde 3'->5')
    lastCrisprEdited = isCodingInput ? editedCoding : convertCodingToTemplate(editedCoding);
    renderCrisprMap($('crispr-map-svg'), codingDna, target);
    $('crispr-result-box').hidden = false;
    const cutTag = target.cutType === 'staggered' ? "corte escalonado 5'-overhang" : 'corte cego (DSB)';
    const hdrCheck = mode === 'hdr' && donor.trim() ? `\n${checkHdrPamPreservation(editedCoding, target).note}` : '';
    $('crispr-diff-preview').textContent = `# ${target.nuclease === 'cas12a' ? 'LbCas12a' : 'SpCas9'} (${target.strand}) · PAM ${target.pam} · ${cutTag}\n- Original 5'→3' (${codingDna.length} nt): ${codingDna}\n+ Editado  5'→3' (${editedCoding.length} nt): ${editedCoding}${hdrCheck}`;
  };
  const runCrisprScan = () => {
    const rawIn = String($('wb-dna-input').value || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
    const isCodingInput = Boolean($('wb-coding-mode')?.checked);
    const dna = isCodingInput ? rawIn : convertCodingToTemplate(rawIn);
    const includeNag = Boolean($('crispr-include-nag')?.checked);
    const grnaFilter = $('crispr-grna-filter')?.value || '';
    const nuclease = $('crispr-nuclease')?.value || 'cas9';
    if ($('crispr-pam-badge')) {
      $('crispr-pam-badge').textContent = nuclease === 'cas12a' ? "PAM: 5'-TTTV-3' (±)" : "PAM: 5'-NGG-3' (±)";
    }
    const listEl = $('crispr-targets-list');
    if (!listEl) return;
    listEl.textContent = '';
    const targets = findPamTargets(dna, { includeNag, grnaFilter, nuclease, bothStrands: true });
    if (!targets.length) {
      renderCrisprMap($('crispr-map-svg'), dna, null);
      const cleanLen = dna.replace(/[^ATCG]/gi, '').length;
      if (cleanLen < 25) {
        listEl.textContent = '';
        const msg = document.createElement('p');
        msg.className = 'muted-text';
        msg.style.marginBottom = '8px';
        msg.textContent = `A sequência ativa tem ${cleanLen} nt (protospacer + PAM exige ≥23–24 nt contínuos).`;
        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'beta-btn-secondary';
        loadBtn.textContent = 'Carregar HBB Estendido (57 nt) e Buscar PAMs';
        loadBtn.addEventListener('click', () => {
          const catalog = state.diseases.length ? state.diseases : FALLBACK_DISEASES;
          const ext = catalog.find(d => d.id === 'hbb_crispr') || catalog[catalog.length - 1];
          if (ext) {
            state.activeRef = ext;
            state.wildDna = ext.wildDna;
            $('wb-dna-input').value = ext.mutDna;
            lastObservedDna = ext.mutDna;
            refreshWorkbench();
            runCrisprScan();
          }
        });
        listEl.append(msg, loadBtn);
      } else {
        listEl.textContent = `Nenhum sítio PAM (${nuclease === 'cas12a' ? 'TTTV' : 'NGG'}) encontrado nas fitas + e − com os filtros atuais.`;
      }
      return;
    }
    selectCrisprTarget(dna, targets[0]);
    targets.forEach((t, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `orf-item${idx === 0 ? ' active' : ''}`;
      const warn = t.hasPolyT ? ' · ⚠ Poly-T' : '';
      const snippet = t.nuclease === 'cas12a' ? `[${t.pam}]${t.protospacer.slice(0, 8)}` : `${t.protospacer.slice(-8)}[${t.pam}]`;
      b.textContent = `${t.pamType} (${t.strand}) #${idx + 1} (nt ${t.index + 1}) · ${snippet} · GC ${t.gc}% (Seed ${t.seedGc}%)${warn} · Score ${t.score}%`;
      b.addEventListener('click', () => {
        listEl.querySelectorAll('.orf-item').forEach(el => el.classList.remove('active'));
        b.classList.add('active');
        selectCrisprTarget(dna, t);
      });
      listEl.appendChild(b);
    });
  };
  $('crispr-scan-btn')?.addEventListener('click', runCrisprScan);
  $('crispr-nuclease')?.addEventListener('change', runCrisprScan);
  if ($('crispr-apply-btn')) {
    $('crispr-apply-btn').addEventListener('click', () => {
      if (!lastCrisprEdited) return;
      pushUndoSnapshot($('wb-dna-input').value);
      $('wb-dna-input').value = lastCrisprEdited;
      lastObservedDna = lastCrisprEdited;
      markMissionDone('crispr_edit');
      document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
      refreshWorkbench();
    });
  }

  // Genética Mendeliana (Monoíbrido, Diíbrido, ABO, Epistasia, Ligação cM)
  document.querySelectorAll('#mendel-mode-tabs [data-mendel-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.mendelTab;
      document.querySelectorAll('#mendel-mode-tabs [data-mendel-tab]').forEach(b => b.classList.toggle('active', b === btn));
      ['mono', 'di', 'abo', 'epistasis', 'linkage'].forEach(t => {
        const p = $(`mendel-sub-${t}`);
        if (p) p.hidden = t !== tab;
      });
    });
  });

  const renderMendel = () => {
    const p1 = $('mendel-p1')?.value || 'Aa';
    const p2 = $('mendel-p2')?.value || 'Aa';
    const dom = $('mendel-dom')?.value || 'complete';
    const { g1, g2, cells, counts } = computePunnett(p1, p2);
    const grid = $('mendel-punnett-grid');
    if (!grid) return;
    grid.textContent = '';
    ['×', g2[0], g2[1], g1[0], cells[0], cells[1], g1[1], cells[2], cells[3]].forEach((txt, i) => {
      const c = document.createElement('div');
      const isHead = i < 3 || i === 3 || i === 6;
      let cls = '';
      if (!isHead) cls = txt === 'AA' ? ' is-dom' : (txt === 'Aa' ? (dom === 'complete' ? ' is-dom' : ' is-het') : ' is-rec');
      c.className = `punnett-cell${isHead ? ' punnett-head' : cls}`;
      c.textContent = txt;
      grid.appendChild(c);
    });
    const genoStr = Object.entries(counts).map(([k, v]) => `${k}: ${(v / 4) * 100}%`).join(' | ');
    const domCount = (counts.AA || 0) + (counts.Aa || 0);
    const barItems = dom === 'complete'
      ? [
          ...(domCount ? [{ label: 'Dominante (A_)', count: domCount }] : []),
          ...(counts.aa ? [{ label: 'Recessivo (aa)', count: counts.aa }] : [])
        ]
      : Object.entries(counts).map(([k, v]) => ({ label: `Fenótipo ${k}`, count: v }));
    renderPhenotypeBars($('mendel-bars'), barItems);
    const phenoStr = dom === 'complete'
      ? `Fenótipos: ${(domCount / 4) * 100}% Dominante | ${((counts.aa || 0) / 4) * 100}% Recessivo`
      : `Fenótipos (${dom}): ${genoStr}`;
    $('mendel-summary').textContent = `Genótipos → ${genoStr} · ${phenoStr}`;
  };
  ['mendel-p1', 'mendel-p2', 'mendel-dom'].forEach(id => $(id)?.addEventListener('change', renderMendel));
  renderMendel();

  const renderDihybrid = () => {
    const p1 = $('mendel-di-p1')?.value || 'AaBb';
    const p2 = $('mendel-di-p2')?.value || 'AaBb';
    const { g1, g2, cells, phenoCounts } = computeDihybrid(p1, p2);
    const grid = $('mendel-di-grid');
    if (!grid) return;
    grid.textContent = '';
    const hdr = ['×', ...g2];
    hdr.forEach(h => {
      const c = document.createElement('div');
      c.className = 'punnett-cell punnett-head';
      c.textContent = h;
      grid.appendChild(c);
    });
    g1.forEach((gam, r) => {
      const rh = document.createElement('div');
      rh.className = 'punnett-cell punnett-head';
      rh.textContent = gam;
      grid.appendChild(rh);
      for (let col = 0; col < 4; col++) {
        const geno = cells[r * 4 + col];
        const c = document.createElement('div');
        const hasA = geno.includes('A');
        const hasB = geno.includes('B');
        c.className = `punnett-cell ${hasA && hasB ? 'is-dom' : (hasA || hasB ? 'is-het' : 'is-rec')}`;
        c.textContent = geno;
        grid.appendChild(c);
      }
    });
    renderPhenotypeBars($('mendel-di-bars'), Object.entries(phenoCounts).map(([label, count]) => ({ label, count })));
    $('mendel-di-summary').textContent = Object.entries(phenoCounts).map(([k, v]) => `${k}: ${v}/16 (${((v / 16) * 100).toFixed(1)}%)`).join(' | ');
  };
  ['mendel-di-p1', 'mendel-di-p2'].forEach(id => $(id)?.addEventListener('change', renderDihybrid));
  renderDihybrid();

  const renderAbo = () => {
    const p1 = $('abo-p1')?.value || 'IAi';
    const p2 = $('abo-p2')?.value || 'IBi';
    const { g1, g2, cells, phenos } = computeAbo(p1, p2);
    const grid = $('abo-grid');
    if (!grid) return;
    grid.textContent = '';
    ['×', g2[0], g2[1], g1[0], cells[0], cells[1], g1[1], cells[2], cells[3]].forEach((item, i) => {
      const c = document.createElement('div');
      if (typeof item === 'string') {
        c.className = 'punnett-cell punnett-head';
        c.textContent = item;
      } else {
        const cls = item.ph === 'AB' ? 'is-het' : (item.ph === 'O' ? 'is-rec' : 'is-dom');
        c.className = `punnett-cell ${cls}`;
        c.textContent = item.geno;
        const sm = document.createElement('small');
        sm.textContent = `Tipo ${item.ph}`;
        c.appendChild(sm);
      }
      grid.appendChild(c);
    });
    renderPhenotypeBars($('abo-bars'), Object.entries(phenos).map(([k, v]) => ({ label: `Tipo ${k}`, count: v })));
    $('abo-summary').textContent = Object.entries(phenos).map(([k, v]) => `Tipo ${k}: ${(v / 4) * 100}%`).join(' | ');
  };
  ['abo-p1', 'abo-p2'].forEach(id => $(id)?.addEventListener('change', renderAbo));
  renderAbo();

  const renderEpistasis = () => {
    const key = $('epistasis-select')?.value || 'recessive';
    const res = computeEpistasis(key);
    $('epistasis-desc').textContent = res.scenario.desc;
    const grid = $('epistasis-grid');
    if (!grid) return;
    grid.textContent = '';
    ['×', ...res.g2].forEach(h => {
      const c = document.createElement('div');
      c.className = 'punnett-cell punnett-head';
      c.textContent = h;
      grid.appendChild(c);
    });
    const phenoKeys = Object.keys(res.phenos);
    res.g1.forEach((gam, r) => {
      const rh = document.createElement('div');
      rh.className = 'punnett-cell punnett-head';
      rh.textContent = gam;
      grid.appendChild(rh);
      for (let col = 0; col < 4; col++) {
        const cellObj = res.labeledCells[r * 4 + col];
        const pIdx = phenoKeys.indexOf(cellObj.label);
        const cls = pIdx === 0 ? 'is-dom' : (pIdx === 1 ? 'is-het' : 'is-rec');
        const c = document.createElement('div');
        c.className = `punnett-cell ${cls}`;
        c.textContent = cellObj.geno;
        const sm = document.createElement('small');
        sm.textContent = cellObj.label;
        c.appendChild(sm);
        grid.appendChild(c);
      }
    });
    renderPhenotypeBars($('epistasis-bars'), Object.entries(res.phenos).map(([label, count]) => ({ label, count })));
    $('epistasis-summary').textContent = Object.entries(res.phenos).map(([k, v]) => `${k}: ${v}/16`).join(' | ');
  };
  $('epistasis-select')?.addEventListener('change', renderEpistasis);
  renderEpistasis();

  const renderLinkage = () => {
    const r = Number($('link-r')?.value ?? 0.2);
    const phase = $('link-phase')?.value || 'coupling';
    const cross = $('link-cross')?.value || 'testcross';
    const res = computeLinkage(r, phase, cross);
    if ($('link-r-val')) $('link-r-val').textContent = `${res.cm} cM`;
    renderCrossingOverSvg($('link-crossover-svg'), r, phase);
    const grid = $('link-grid');
    if (!grid) return;
    grid.textContent = '';
    if (cross === 'testcross') {
      grid.className = 'punnett-grid-5';
      ['Gameta', ...res.gametes.map(g => `${g.g} (${(g.freq * 100).toFixed(0)}%)`)].forEach((h) => {
        const c = document.createElement('div');
        c.className = 'punnett-cell punnett-head';
        c.textContent = h;
        grid.appendChild(c);
      });
      const rh = document.createElement('div');
      rh.className = 'punnett-cell punnett-head';
      rh.textContent = 'ab (100%)';
      grid.appendChild(rh);
      res.cells.forEach((cell) => {
        const c = document.createElement('div');
        c.className = `punnett-cell ${cell.type === 'Parental' ? 'is-dom' : 'is-het'}`;
        c.textContent = `${cell.geno} · ${cell.pct}%`;
        const sm = document.createElement('small');
        sm.textContent = cell.type;
        c.appendChild(sm);
        grid.appendChild(c);
      });
    } else {
      grid.className = 'punnett-grid-5';
      ['×', ...res.gametes.map(g => g.g)].forEach((h) => {
        const c = document.createElement('div');
        c.className = 'punnett-cell punnett-head';
        c.textContent = h;
        grid.appendChild(c);
      });
      res.gametes.forEach((g1, row) => {
        const rh = document.createElement('div');
        rh.className = 'punnett-cell punnett-head';
        rh.textContent = g1.g;
        grid.appendChild(rh);
        for (let col = 0; col < 4; col++) {
          const cell = res.cells[row * 4 + col];
          const c = document.createElement('div');
          c.className = `punnett-cell ${cell.pk === 'A_B_' ? 'is-dom' : (cell.pk === 'aabb' ? 'is-rec' : 'is-het')}`;
          c.textContent = cell.geno;
          const sm = document.createElement('small');
          sm.textContent = `${cell.pct}%`;
          c.appendChild(sm);
          grid.appendChild(c);
        }
      });
    }
    const barItems = Object.entries(res.phenoFreqs).map(([label, frac]) => ({ label, count: Math.round(frac * 1000) }));
    renderPhenotypeBars($('link-bars'), barItems);
    const indep = r >= 0.49 ? 'Segregação independente (50 cM = 1:1:1:1 ou 9:3:3:1)' : `Genes ligados a ${res.cm} cM`;
    const mapStr = Number.isFinite(res.haldaneCm)
      ? ` · Haldane: ${res.haldaneCm} cM | Kosambi: ${res.kosambiCm} cM`
      : ' · Haldane/Kosambi: ∞ (não ligados)';
    $('link-summary').textContent = `${indep}${mapStr} · Recombinantes: ${(r * 100).toFixed(0)}% | Parentais: ${((1 - r) * 100).toFixed(0)}%`;
  };
  ['link-r', 'link-phase', 'link-cross'].forEach(id => {
    $(id)?.addEventListener('input', renderLinkage);
    $(id)?.addEventListener('change', renderLinkage);
  });
  renderLinkage();

  const renderThreePoint = () => {
    const res = computeThreePointCross({
      nPar: numInput('tp-par', 760),
      nSco1: numInput('tp-sco1', 110),
      nSco2: numInput('tp-sco2', 120),
      nDco: numInput('tp-dco', 10)
    });
    if ($('tp-out')) {
      $('tp-out').textContent = `Total N=${res.total} | d(A–B)=${res.dAB} cM · d(B–C)=${res.dBC} cM | DCO esp.=${res.expDco} | Coincidência c=${res.coc} | Interferência I=${res.interference}`;
    }
  };
  ['tp-par', 'tp-sco1', 'tp-sco2', 'tp-dco'].forEach(id => $(id)?.addEventListener('change', renderThreePoint));
  renderThreePoint();

  // Genética Populacional (Hardy-Weinberg por p ou q², barras Obs vs Esp, Deriva + Seleção + Melhoramento R=h²S)
  const renderHw = () => {
    const mode = $('hw-input-mode')?.value || 'p';
    const isBasic = document.body.getAttribute('data-layer') === 'basic';
    const obsAAInput = numInput('hw-aa-dom', 70);
    const obsAaInput = numInput('hw-aa-het', 95);
    const obsaa = numInput('hw-aa-rec', 35);
    const totalSlider = Math.max(1, numInput('hw-n', 200));
    const n = mode === 'q2'
      ? (isBasic ? Math.max(obsaa + 1, totalSlider) : Math.max(1, obsAAInput + obsAaInput + obsaa))
      : totalSlider;
    const p = mode === 'q2' ? Math.max(0, 1 - Math.sqrt(Math.max(0, obsaa / n))) : numInput('hw-p', 0.6);
    const obsAA = isBasic && mode === 'q2' ? Math.round(p * p * n) : obsAAInput;
    const obsAa = isBasic && mode === 'q2' ? Math.max(0, n - obsAA - obsaa) : obsAaInput;
    if ($('hw-p') && mode === 'q2') $('hw-p').value = p.toFixed(3);
    // Em modo q² (dominância completa): usa p = 1 - sqrt(aa/N) diretamente (useSampleMle: false), sem sobrescrever por contagem codominante!
    const res = computeHardyWeinberg(p, n, obsAA, obsAa, obsaa, { useSampleMle: mode !== 'q2' && !isBasic });
    const box = $('hw-results');
    if (!box) return;
    box.textContent = '';
    const chiLabel = mode === 'q2'
      ? (isBasic ? 'Estimativa q = √(aa/N)' : `Teste χ² (gl=${res.df})`)
      : `Teste χ² (gl=${res.df})`;
    const chiVal = mode === 'q2' && isBasic
      ? 'Dominância completa (requer AA/Aa observados p/ χ²)'
      : `${res.chi2} (${res.inEquilibrium ? 'Em equilíbrio' : 'Desvio sig.'})`;
    [
      ['Alelo p / q (p̂ MLE)', `${res.p} / ${res.q} (${res.pHat})`],
      ['p² / 2pq / q²', `${res.p2} / ${res.pq2} / ${res.q2}`],
      ['Esperado (N)', `${res.expAA} / ${res.expAa} / ${res.expaa}`],
      [chiLabel, chiVal]
    ].forEach(([k, v]) => {
      const tile = document.createElement('div');
      tile.className = 'metric-tile';
      const s = document.createElement('span');
      s.textContent = k;
      const st = document.createElement('strong');
      st.className = 'mono';
      st.textContent = v;
      tile.append(s, st);
      box.appendChild(tile);
    });

    const barsHost = $('hw-bar-chart');
    if (barsHost) {
      barsHost.textContent = '';
      const maxVal = Math.max(obsAA, obsAa, obsaa, res.expAA, res.expAa, res.expaa, 1);
      [['AA', obsAA, res.expAA], ['Aa', obsAa, res.expAa], ['aa', obsaa, res.expaa]].forEach(([lbl, obs, exp]) => {
        const row = document.createElement('div');
        row.className = 'hw-bar-row mono';
        const l = document.createElement('span');
        l.textContent = lbl;
        const bars = document.createElement('div');
        bars.className = 'hw-bars';
        const b1 = document.createElement('div');
        b1.className = 'hw-bar-obs';
        b1.style.width = `${(obs / maxVal) * 100}%`;
        const b2 = document.createElement('div');
        b2.className = 'hw-bar-exp';
        b2.style.width = `${(exp / maxVal) * 100}%`;
        bars.append(b1, b2);
        const vals = document.createElement('span');
        vals.textContent = `Obs ${obs} / Esp ${exp}`;
        row.append(l, bars, vals);
        barsHost.appendChild(row);
      });
    }
  };
  const renderDrift = () => {
    const p0 = numInput('hw-p', 0.6);
    const ne = Math.max(20, numInput('hw-ne', 200));
    const fitness = {
      wAA: numInput('hw-w-aa', 1),
      wAa: numInput('hw-w-ab', 1.15),
      waa: numInput('hw-w-bb', 0.6)
    };
    const migration = Math.max(0, numInput('hw-mig', 0));
    const inbreedingF = Math.max(0, numInput('hw-inbreed', 0));
    const bottleneck = Boolean($('hw-bottleneck')?.checked);
    const opts = { migration, pMigrant: 0.5, inbreedingF, bottleneck };
    const runs = simulateDriftAndSelection(p0, ne, 50, fitness, 5, opts);
    const detSeries = computeDeterministicTrajectory(p0, 50, { fitness, ...opts });
    renderDriftSvg($('hw-drift-chart'), runs, p0, { detSeries, bottleneck });
  };
  const renderBreeding = () => {
    const res = computeBreedingResponse({
      vA: numInput('breed-va', 40),
      vD: numInput('breed-vd', 15),
      vE: numInput('breed-ve', 45),
      selectionDiff: numInput('breed-s', 12)
    });
    if ($('breed-h2-badge')) $('breed-h2-badge').textContent = `h² = ${res.h2.toFixed(2)} · H² = ${res.H2.toFixed(2)}`;
    if ($('breed-out')) {
      $('breed-out').textContent = `Vₚ = ${res.vP} | h² (restrita) = ${res.h2} | R = h²·S = ${res.R >= 0 ? '+' : ''}${res.R} un./geração → Média em 10 gerações: 100 → ${res.finalMean}`;
    }
  };
  ['breed-va', 'breed-vd', 'breed-ve', 'breed-s'].forEach(id => $(id)?.addEventListener('change', renderBreeding));
  renderBreeding();
  $('hw-calc-btn')?.addEventListener('click', () => { renderHw(); renderDrift(); });
  $('hw-drift-btn')?.addEventListener('click', renderDrift);
  ['hw-ne', 'hw-mig', 'hw-inbreed', 'hw-bottleneck'].forEach(id => $(id)?.addEventListener('change', renderDrift));
  $('hw-input-mode')?.addEventListener('change', renderHw);
  renderHw();
  renderDrift();

  // Heredogramas SVG (5 padrões incl. Mitocondrial + Consanguinidade + Bayes + exportação SVG)
  const renderPedigree = () => {
    const sel = $('pedigree-pattern-select');
    const key = sel?.value || 'AR';
    const blind = Boolean($('pedigree-blind-mode')?.checked);
    const consang = Boolean($('pedigree-consang')?.checked);
    const layer = document.body.getAttribute('data-layer') || 'intermediate';
    const host = $('pedigree-svg-host');
    if (!host) return;
    if (sel) {
      sel.disabled = blind;
      sel.hidden = blind;
    }
    host.textContent = '';
    host.appendChild(renderPedigreeSvg(key, {
      showGenotypes: !blind && layer !== 'basic',
      showCarriers: layer !== 'basic',
      consang
    }));
    const pat = PEDIGREE_PATTERNS[key];
    const normalSons = numInput('pedigree-bayes-sons', 0);
    const qFreq = numInput('pedigree-bayes-q', 0.02);
    if ($('pedigree-guess-box')) $('pedigree-guess-box').hidden = !blind;
    if ($('pedigree-guess-fb')) $('pedigree-guess-fb').textContent = '';
    if ($('pedigree-desc')) $('pedigree-desc').textContent = blind ? 'Modo diagnóstico ativo: analise os símbolos e escolha o padrão provável (seletor oculto).' : `${pat.name}: ${pat.desc}`;
    if ($('pedigree-recurrence')) $('pedigree-recurrence').textContent = blind ? 'Faça seu diagnóstico abaixo para revelar a probabilidade condicional.' : `Risco & Probabilidade Condicional (Bayes): ${computeBayesianCarrierRisk(key, { consang, normalSons, qFreq })}`;
  };
  document.querySelectorAll('#pedigree-guess-box [data-guess]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const actual = $('pedigree-pattern-select')?.value || 'AR';
      const ok = btn.dataset.guess === actual;
      const fb = $('pedigree-guess-fb');
      if (fb) {
        fb.textContent = ok ? `✓ Correto (${PEDIGREE_PATTERNS[actual].name})!` : `✗ Tente analisar transmissão pai→filho, linhagem materna e portadores.`;
        fb.style.color = ok ? 'var(--success)' : 'var(--danger)';
      }
      if (ok && $('pedigree-recurrence')) {
        $('pedigree-recurrence').textContent = `Risco & Probabilidade Condicional (Bayes): ${computeBayesianCarrierRisk(actual, { consang: Boolean($('pedigree-consang')?.checked), normalSons: numInput('pedigree-bayes-sons', 0), qFreq: numInput('pedigree-bayes-q', 0.02) })}`;
      }
    });
  });
  $('pedigree-pattern-select')?.addEventListener('change', renderPedigree);
  $('pedigree-consang')?.addEventListener('change', renderPedigree);
  $('pedigree-bayes-sons')?.addEventListener('change', renderPedigree);
  $('pedigree-bayes-q')?.addEventListener('change', renderPedigree);
  $('pedigree-blind-mode')?.addEventListener('change', () => {
    const sel = $('pedigree-pattern-select');
    if ($('pedigree-blind-mode')?.checked && sel) {
      const keys = Object.keys(PEDIGREE_PATTERNS);
      const others = keys.filter(k => k !== sel.value);
      sel.value = others[Math.floor(Math.random() * others.length)] || keys[0];
    }
    renderPedigree();
  });
  $('pedigree-export-btn')?.addEventListener('click', () => {
    const svg = $('pedigree-svg-host')?.querySelector('svg');
    if (!svg) return;
    const { xml } = serializeStandaloneSvg(svg, { withBg: true });
    downloadBlob(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }), 'heredograma-proteinsynthesis.svg');
  });
  renderPedigree();

  // Cariótipo (Classificação de Denver com ideogramas SVG p/q, del(5p) + Meiose SVG)
  const renderKaryo = () => {
    const key = $('karyo-select')?.value || 'normal_m';
    const cond = KARYOTYPE_CONDITIONS[key] || KARYOTYPE_CONDITIONS.normal_m;
    if ($('karyo-iscn')) $('karyo-iscn').textContent = cond.iscn;
    if ($('karyo-desc')) $('karyo-desc').textContent = cond.desc;
    const grid = $('karyo-denver-grid');
    if (!grid) return;
    grid.textContent = '';
    DENVER_GROUPS.forEach((grp) => {
      grp.pairs.forEach((pair) => {
        const isRobHost = Array.isArray(cond.robFusion) && cond.robFusion[0] === pair;
        const isRobDonor = Array.isArray(cond.robFusion) && cond.robFusion[1] === pair;
        // Em rob(14;21): par 14 exibe 1× chr14 + 1× der(14;21), par 21 exibe 1× chr21 livre -> 45 cromossomos reais!
        const count = cond.extra === pair ? 3 : (isRobDonor ? 1 : 2);
        const isDel = cond.delPair === pair;
        const isTransloc = Array.isArray(cond.translocPairs) && cond.translocPairs.includes(pair);
        const isAcro = grp.group === 'D' || grp.group === 'G';
        const pairPRatio = pair === 2 ? 0.38 : (pair === 16 ? 0.45 : grp.pRatio);
        const pairMorph = pair === 2 ? 'Submetacêntrico' : (pair === 16 ? 'Metacêntrico' : grp.morph);
        const box = document.createElement('div');
        box.className = 'karyo-pair';
        const txNote = isTransloc ? ` · ${cond.translocLabel || 'Translocação estrutural'}` : '';
        box.title = `${pairMorph} (Grupo ${grp.group} · p=${Math.round(pairPRatio * 100)}%)${txNote}`;
        const chroms = document.createElement('div');
        chroms.className = 'karyo-chroms';
        for (let i = 0; i < count; i++) {
          const isFusionChrom = isRobHost && i === 1;
          const anomalous = count === 3 || (isDel && i === 1) || (isTransloc && !cond.robFusion && i === 1) || isFusionChrom || isRobDonor;
          const translocMode = (key === 'philadelphia' && i === 1) ? (pair === 9 ? 'longer' : (pair === 22 ? 'shorter' : '')) : '';
          chroms.appendChild(renderChromosomeSvg({
            h: grp.h,
            pRatio: pairPRatio,
            pairNum: pair,
            isAnomaly: anomalous,
            isDeletedP: isDel && i === 1,
            isTranslocated: isTransloc && !cond.robFusion && i === 1,
            translocMode,
            isAcrocentric: isAcro,
            isRobFusion: isFusionChrom
          }));
        }
        const lbl = document.createElement('span');
        lbl.className = 'mono';
        lbl.textContent = isRobHost ? `${pair} + der(14;21)` : (isRobDonor ? `${pair} (1 livre)` : `${pair} (${grp.group})`);
        box.append(chroms, lbl);
        grid.appendChild(box);
      });
    });
    const sexBox = document.createElement('div');
    sexBox.className = 'karyo-pair';
    const sexChroms = document.createElement('div');
    sexChroms.className = 'karyo-chroms';
    cond.sex.forEach((s) => {
      sexChroms.appendChild(renderChromosomeSvg({
        h: s === 'X' ? 42 : 22,
        pRatio: s === 'X' ? 0.36 : 0.22,
        pairNum: s,
        isSex: true,
        isAnomaly: cond.sex.length !== 2
      }));
    });
    const sexLbl = document.createElement('span');
    sexLbl.className = 'mono';
    sexLbl.textContent = cond.sex.join('');
    sexBox.append(sexChroms, sexLbl);
    grid.appendChild(sexBox);
  };
  const renderMeiosis = () => {
    const phase = $('karyo-meiosis-phase')?.value || 'meiosis1';
    const origin = $('karyo-meiosis-origin')?.value || 'maternal';
    const sim = simulateNondisjunction(phase, origin);
    renderMeiosisSvg($('karyo-meiosis-svg'), phase, origin, sim);
    if ($('karyo-meiosis-out')) {
      $('karyo-meiosis-out').textContent = `Gametas: ${sim.gametes.join(' | ')} → Fecundação (n): ${sim.zygotes}`;
    }
  };
  $('karyo-select')?.addEventListener('change', renderKaryo);
  $('karyo-meiosis-phase')?.addEventListener('change', renderMeiosis);
  $('karyo-meiosis-origin')?.addEventListener('change', renderMeiosis);
  renderKaryo();
  renderMeiosis();

  // Atlas Vivo Multi-Capítulo (Capítulos 1 a 8 em ordem crescente + P0/P1/P2)
  const ATLAS_DISEASES = {
    sickle: {
      wtBtn: 'GAG (Normal · HbA)',
      mutBtn: 'GTG (Mutante · HbS)',
      wt: ["3'-CTC-5' → 5'-GAG-3'", 'Ácido Glutâmico (Glu · Polar Ácido)', 'Hemácia bicôncava flexível (Normal)', 'Glu possui índice de hidropatia -3.5 (hidrofílico), mantendo a superfície da β-globina solúvel.'],
      mut: ["3'-CAC-5' → 5'-GUG-3'", 'Valina (Val · Apolar Hidrofóbico)', 'Polimerização em desoxi-Hb (Foice)', 'Val possui índice +4.2 (hidrofóbico), criando ponto de adesão entre tetrâmeros.']
    },
    thalassemia: {
      wtBtn: 'UGG (Normal · Trp6)',
      mutBtn: 'UAG (Mutante · Stop*)',
      wt: ["3'-ACC-5' → 5'-UGG-3'", 'Triptofano (Trp · Apolar)', 'Cadeia β-globina íntegra (146 aa)', 'O códon UGG codifica Trp; a tradução segue normalmente até o códon de parada fisiológico.'],
      mut: ["3'-ATC-5' → 5'-UAG-3'", 'STOP (Parada Prematura Âmbar)', 'Cadeia truncada (Beta-Talassemia)', 'Troca pontual única c.17G>A (p.Trp6* no modelo 24 pb, homóloga à β⁰-talassemia humana HBB c.114G>A / p.Trp38*) gera UAG prematuro e aciona NMD.']
    },
    cftr: {
      wtBtn: 'UUU (Normal · Phe508)',
      mutBtn: 'ΔUUU (Mutante · ΔF508)',
      wt: ["3'-AAA-5' → 5'-UUU-3'", 'Fenilalanina (Phe508 · Apolar)', 'Canal CFTR dobrado na membrana', 'Transporte normal de íons Cl⁻ através do epitélio respiratório.'],
      mut: ["3'-del(AAA)-5' → ΔUUU", 'Deleção ΔF508 (In-frame)', 'Retenção no Retículo Endoplasmático', 'Perda in-frame de 3 nt remove Phe508, impedindo o dobramento correto do canal CFTR.']
    }
  };
  const renderAtlasDisease = () => {
    const dKey = $('atlas-disease-select')?.value || 'sickle';
    const dObj = ATLAS_DISEASES[dKey] || ATLAS_DISEASES.sickle;
    const isMut = document.querySelector('.inline-allele-btn.active')?.dataset.allele === 'mut';
    const info = dObj[isMut ? 'mut' : 'wt'];
    if ($('atlas-allele-wt')) $('atlas-allele-wt').textContent = dObj.wtBtn;
    if ($('atlas-allele-mut')) $('atlas-allele-mut').textContent = dObj.mutBtn;
    $('atlas-inline-codon').textContent = info[0];
    $('atlas-inline-aa').textContent = info[1];
    $('atlas-inline-pheno').textContent = info[2];
    $('atlas-inline-adv').textContent = info[3];
    renderDiseaseSvg($('atlas-disease-svg'), dKey, isMut);
  };
  $('atlas-disease-select')?.addEventListener('change', renderAtlasDisease);
  document.querySelectorAll('.inline-allele-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.inline-allele-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderAtlasDisease();
    });
  });
  $('atlas-send-to-bench')?.addEventListener('click', () => {
    const dKey = $('atlas-disease-select')?.value || 'sickle';
    const isMut = document.querySelector('.inline-allele-btn.active')?.dataset.allele === 'mut';
    const catalog = state.diseases.length ? state.diseases : FALLBACK_DISEASES;
    const found = catalog.find(d => d.id === dKey) || catalog[0];
    if (found) {
      state.activeRef = found;
      state.customTitle = '';
      state.wildDna = found.wildDna;
      $('wb-dna-input').value = isMut ? found.mutDna : found.wildDna;
      if ($('wb-compare-wt')) $('wb-compare-wt').checked = true;
      document.querySelectorAll('#wb-ref-list .ref-item').forEach((el) => {
        el.classList.toggle('active', el.textContent.startsWith(found.gene) && el.textContent.includes(found.title));
      });
    }
    setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
    refreshWorkbench();
  });
  renderAtlasDisease();

  // Progresso, Glossário, Cheque Rápido & Paginação Sequencial do Atlas (Cap. 1 -> 9)
  const visitedSet = new Set(safeJsonParse(getPref('proteinSynthesis.atlasVisited', '["dogma"]'), ['dogma']));
  const solvedQuizSet = new Set(safeJsonParse(getPref('proteinSynthesis.atlasQuizDone', '[]'), []));
  const quickCheck = createQuickCheckController({
    solvedSet: solvedQuizSet,
    onSolved: (chSolved) => {
      solvedQuizSet.add(chSolved);
      setPref('proteinSynthesis.atlasQuizDone', JSON.stringify([...solvedQuizSet]));
    }
  });

  // Cap. 1: Dogma Central da Biologia Molecular (Fluxo Geral + Visão Celular + Atalhos aos 3 Simuladores)
  let dogmaView = 'flow';
  let dogmaStage = 'replication';
  const renderDogmaChapter = () => {
    $('dogma-view-flow')?.classList.toggle('active', dogmaView === 'flow');
    $('dogma-view-flow')?.setAttribute('aria-pressed', String(dogmaView === 'flow'));
    $('dogma-view-cell')?.classList.toggle('active', dogmaView === 'cell');
    $('dogma-view-cell')?.setAttribute('aria-pressed', String(dogmaView === 'cell'));
    renderCentralDogmaVisual($('atlas-dogma-svg'), $('atlas-dogma-detail'), {
      view: dogmaView,
      activeStage: dogmaStage,
      onSelectStage: (st) => {
        dogmaStage = st;
        renderDogmaChapter();
      },
      onOpenSim: async (st) => {
        setMode('workbench');
        document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
        if (!state.currentAnalysis?.dna) await loadCodingDemo();
        if (st === 'transcription') $('wb-transcription-btn')?.click();
        else if (st === 'translation') $('wb-ribosome-btn')?.click();
        else $('wb-replication-btn')?.click();
      }
    });
  };
  $('dogma-view-flow')?.addEventListener('click', () => { dogmaView = 'flow'; renderDogmaChapter(); });
  $('dogma-view-cell')?.addEventListener('click', () => { dogmaView = 'cell'; renderDogmaChapter(); });
  renderDogmaChapter();

  const selectAtlasChapter = (ch) => {
    if (!ATLAS_CHAPTER_ORDER.includes(ch)) return;
    currentAtlasCh = ch;
    visitedSet.add(ch);
    setPref('proteinSynthesis.atlasVisited', JSON.stringify([...visitedSet]));

    let activeTab = null;
    document.querySelectorAll('#atlas-chapter-tabs [data-atlas-ch]').forEach((b) => {
      const isCur = b.dataset.atlasCh === ch;
      if (isCur) activeTab = b;
      b.classList.toggle('active', isCur);
      b.setAttribute('aria-selected', isCur ? 'true' : 'false');
      b.classList.toggle('is-visited', visitedSet.has(b.dataset.atlasCh));
    });
    activeTab?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if ($('atlas-tts-btn')) {
      $('atlas-tts-btn').setAttribute('aria-pressed', 'false');
      $('atlas-tts-btn').innerHTML = '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir Resumo';
    }

    document.querySelectorAll('.atlas-article .atlas-chapter').forEach((el) => {
      el.hidden = el.id !== `atlas-ch-${ch}`;
    });

    const idx = ATLAS_CHAPTER_ORDER.indexOf(ch);
    const total = ATLAS_CHAPTER_ORDER.length;
    const isLast = idx === total - 1;
    const meta = ATLAS_CHAPTER_META[ch] || ATLAS_CHAPTER_META.dna;
    if ($('atlas-progress-label')) $('atlas-progress-label').textContent = `Capítulo ${idx + 1} de ${total} · ${visitedSet.size}/${total} lidos`;
    if ($('atlas-prev-btn')) $('atlas-prev-btn').disabled = idx === 0;
    const nextBtn = $('atlas-next-btn');
    if (nextBtn) {
      nextBtn.disabled = false;
      nextBtn.dataset.action = isLast ? 'evaluation' : 'next';
      nextBtn.innerHTML = isLast
        ? 'Ir para Avaliação Completa <i class="fas fa-graduation-cap" aria-hidden="true"></i>'
        : 'Próximo Capítulo <i class="fas fa-arrow-right" aria-hidden="true"></i>';
    }
    if ($('notebook-ch-tag')) $('notebook-ch-tag').textContent = meta.tag;
    if ($('notebook-prompt-hint')) $('notebook-prompt-hint').textContent = meta.hint;

    renderChapterGlossary(ch);
    quickCheck.renderForChapter(ch);
  };

  document.querySelectorAll('#atlas-chapter-tabs [data-atlas-ch]').forEach((btn, i, list) => {
    btn.addEventListener('click', () => selectAtlasChapter(btn.dataset.atlasCh));
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = e.key === 'ArrowRight' ? list[(i + 1) % list.length] : list[(i - 1 + list.length) % list.length];
      selectAtlasChapter(next.dataset.atlasCh);
      next.focus();
    });
  });

  // DUA: Leitura em Voz Alta (SpeechSynthesis pt-BR) & Atalho de Caderno para Tablet/Mobile
  const ttsBtn = $('atlas-tts-btn');
  if (ttsBtn) {
    if (!('speechSynthesis' in window)) {
      ttsBtn.hidden = true;
    } else {
      ttsBtn.addEventListener('click', () => {
        if (window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          ttsBtn.setAttribute('aria-pressed', 'false');
          ttsBtn.innerHTML = '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir Resumo';
          return;
        }
        const art = document.querySelector(`#atlas-ch-${currentAtlasCh}`);
        if (!art) return;
        const parts = [...art.querySelectorAll('h1, .atlas-lead, .concept-card:not([hidden])')]
          .filter(el => el.offsetParent !== null)
          .map(el => el.textContent.trim());
        const u = new SpeechSynthesisUtterance(parts.join('. '));
        u.lang = 'pt-BR';
        const resetTtsBtn = () => {
          ttsBtn.setAttribute('aria-pressed', 'false');
          ttsBtn.innerHTML = '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir Resumo';
        };
        u.onend = resetTtsBtn;
        u.onerror = resetTtsBtn;
        ttsBtn.setAttribute('aria-pressed', 'true');
        ttsBtn.innerHTML = '<i class="fas fa-stop" aria-hidden="true"></i> Parar Áudio';
        window.speechSynthesis.speak(u);
      });
    }
  }
  $('atlas-jump-notebook-btn')?.addEventListener('click', () => {
    $('atlas-sidebar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => $('notebook-input')?.focus({ preventScroll: true }), 350);
  });

  // Garante aria-hidden="true" em todos os ícones decorativos para leitores de tela
  document.querySelectorAll('i.fas, i.far, i.fab').forEach((ic) => ic.setAttribute('aria-hidden', 'true'));
  $('atlas-prev-btn')?.addEventListener('click', () => {
    const idx = ATLAS_CHAPTER_ORDER.indexOf(currentAtlasCh);
    if (idx > 0) selectAtlasChapter(ATLAS_CHAPTER_ORDER[idx - 1]);
  });
  $('atlas-next-btn')?.addEventListener('click', () => {
    const nextBtn = $('atlas-next-btn');
    if (nextBtn?.dataset.action === 'evaluation') {
      setMode('evaluation');
      return;
    }
    const idx = ATLAS_CHAPTER_ORDER.indexOf(currentAtlasCh);
    if (idx < ATLAS_CHAPTER_ORDER.length - 1) selectAtlasChapter(ATLAS_CHAPTER_ORDER[idx + 1]);
  });
  selectAtlasChapter('dogma');

  // Cap. 1 -> Abrir animação da Replicação do DNA diretamente
  $('atlas-open-repl-btn')?.addEventListener('click', async () => {
    if (!state.currentAnalysis?.dna) {
      const demo = (state.diseases[0] || FALLBACK_DISEASES[0]).wildDna;
      state.wildDna = demo;
      $('wb-dna-input').value = demo;
      await refreshWorkbench();
    }
    $('wb-replication-btn')?.click();
  });

  // Capítulos 5 a 8 do Atlas Vivo (CRISPR, Mendel, PopGen HW, Citogenética + Heredogramas)
  document.querySelectorAll('[data-atlas-crispr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-atlas-crispr]').forEach(b => b.classList.toggle('active', b === btn));
      renderAtlasCrisprSvg($('atlas-crispr-svg'), btn.dataset.atlasCrispr);
    });
  });
  renderAtlasCrisprSvg($('atlas-crispr-svg'), 'nhej');

  const updateAtlasMendel = () => renderAtlasMendelSvg($('atlas-mendel-svg'), $('atlas-mendel-select')?.value || 'complete');
  $('atlas-mendel-select')?.addEventListener('change', updateAtlasMendel);
  updateAtlasMendel();

  const updateAtlasPopgen = () => {
    const pVal = Number($('atlas-hw-p')?.value || 0.5);
    const sVal = Number($('atlas-hw-s')?.value || 0);
    if ($('atlas-hw-p-val')) $('atlas-hw-p-val').textContent = pVal.toFixed(2);
    if ($('atlas-hw-s-val')) $('atlas-hw-s-val').textContent = sVal.toFixed(2);
    renderAtlasPopgenSvg($('atlas-popgen-svg'), pVal, sVal, $('atlas-popgen-summary'));
  };
  $('atlas-hw-p')?.addEventListener('input', updateAtlasPopgen);
  $('atlas-hw-s')?.addEventListener('input', updateAtlasPopgen);
  updateAtlasPopgen();

  document.querySelectorAll('[data-atlas-cyto]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-atlas-cyto]').forEach(b => b.classList.toggle('active', b === btn));
      renderAtlasCytogenSvg($('atlas-cytogen-svg'), btn.dataset.atlasCyto);
    });
  });
  renderAtlasCytogenSvg($('atlas-cytogen-svg'), 'normal');

  const updateAtlasPedigree = () => {
    renderAtlasPedigreeSvg($('atlas-pedigree-svg'), $('atlas-pedigree-desc'), $('atlas-pedigree-select')?.value || 'AR');
  };
  $('atlas-pedigree-select')?.addEventListener('change', updateAtlasPedigree);
  updateAtlasPedigree();

  document.querySelectorAll('[data-open-lab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMode('workbench');
      document.querySelector(`#beta-lab-switcher [data-lab="${btn.dataset.openLab}"]`)?.click();
    });
  });
  const updateChargaff = () => {
    const a = Number($('chargaff-a')?.value || 28);
    if ($('chargaff-a-val')) $('chargaff-a-val').textContent = `${a}%`;
    const t = a;
    const gc = (100 - 2 * a) / 2;
    const out = $('chargaff-output');
    if (out) {
      out.textContent = '';
      [['A', `${a}%`], ['T', `${t}%`], ['C', `${gc}%`], ['G', `${gc}%`]].forEach(([k, v]) => {
        const tile = document.createElement('div');
        tile.className = 'metric-tile';
        tile.innerHTML = `<span>${k}</span><strong class="mono">${v}</strong>`;
        out.appendChild(tile);
      });
    }
    renderChargaffVisual($('chargaff-bar'), $('chargaff-helix-svg'), a);
  };
  $('chargaff-a')?.addEventListener('input', updateChargaff);
  updateChargaff();

  const updateSplicing = () => {
    const spliced = Boolean($('atlas-splicing-toggle')?.checked);
    const skipExon2 = spliced && Boolean($('atlas-splicing-alt')?.checked);
    if ($('atlas-splicing-alt')) $('atlas-splicing-alt').disabled = !spliced;
    renderSplicingDiagram($('atlas-splicing-diagram'), { spliced, skipExon2 });
    const view = $('atlas-splicing-view');
    if (view) {
      if (!spliced) {
        view.textContent = "Pré-RNAm: 5'-[Éxon 1: AUG GUG]--[Íntron 1]--[Éxon 2: CAC CUG]--[Íntron 2]--[Éxon 3: GAG UAA]-3'";
      } else if (skipExon2) {
        view.textContent = "Isoforma Alternativa (ΔÉxon 2): 5'-[Éxon 1: AUG GUG]-[Éxon 3: GAG UAA]-3' (3 aa)";
      } else {
        view.textContent = "RNAm Maduro: 5'-[Éxon 1: AUG GUG]-[Éxon 2: CAC CUG]-[Éxon 3: GAG UAA]-3' (5 aa)";
      }
    }
  };
  $('atlas-splicing-toggle')?.addEventListener('change', updateSplicing);
  $('atlas-splicing-alt')?.addEventListener('change', updateSplicing);
  $('atlas-splicing-send-btn')?.addEventListener('click', () => {
    const spliced = Boolean($('atlas-splicing-toggle')?.checked);
    const skipExon2 = spliced && Boolean($('atlas-splicing-alt')?.checked);
    state.activeRef = null;
    state.selectedOrfFrame = null;
    state.customTitle = skipExon2 ? 'Isoforma Splicing Alternativo (ΔÉxon 2)' : 'RNAm Maduro (Éxons 1–3)';
    // DNA molde 3'->5' correspondente aos éxons AUG GUG (CAC CUG) GAG UAA
    const dna = skipExon2 ? 'TACCACCTCATT' : 'TACCACGTGGACCTCATT';
    state.wildDna = 'TACCACGTGGACCTCATT';
    $('wb-dna-input').value = dna;
    lastObservedDna = dna;
    setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
    refreshWorkbench();
  });
  updateSplicing();

  const sendCodonToBench = (codon) => {
    const rnaToDna = { A: 'T', U: 'A', C: 'G', G: 'C' };
    const dnaTrip = codon.split('').map(x => rnaToDna[x]).join('');
    const dna = codon === 'AUG' ? 'TACAAAGGG' : `TAC${dnaTrip}`;
    state.activeRef = null;
    state.selectedOrfFrame = null;
    state.customTitle = `Códon ${codon} (${CODON_64[codon] || ''})`;
    state.wildDna = dna;
    $('wb-dna-input').value = dna;
    lastObservedDna = dna;
    setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
    refreshWorkbench();
  };

  const syncCodonMatrixHighlight = (selectedCodon, info) => {
    const abbr = String(info?.abbr || '').replace('*', '').toUpperCase();
    document.querySelectorAll('#atlas-codon-quickgrid .codon-64-btn').forEach((btn) => {
      const c = btn.dataset.codon;
      btn.classList.toggle('is-active', c === selectedCodon);
      btn.classList.toggle('is-synonym', Boolean(abbr && c !== selectedCodon && btn.dataset.aa === abbr));
    });
  };

  const wheelCtrl = renderCodonWheel($('atlas-codon-wheel-svg'), $('atlas-codon-detail'), sendCodonToBench, syncCodonMatrixHighlight);

  const codonGrid = $('atlas-codon-quickgrid');
  if (codonGrid) {
    let lockedCodon = 'AUG';
    Object.entries(CODON_64).forEach(([codon, aa]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'codon-64-btn';
      b.dataset.codon = codon;
      b.dataset.aa = aa.replace('*', '').toUpperCase();
      b.textContent = `${codon} · ${aa}`;
      b.addEventListener('mouseenter', () => wheelCtrl?.selectCodon(codon));
      b.addEventListener('focus', () => wheelCtrl?.selectCodon(codon));
      b.addEventListener('click', () => {
        lockedCodon = codon;
        wheelCtrl?.selectCodon(codon);
      });
      codonGrid.appendChild(b);
    });
    codonGrid.addEventListener('mouseleave', () => wheelCtrl?.selectCodon(lockedCodon));
    wheelCtrl?.selectCodon('AUG');
  }

  // Modo Desafio Multi-Categoria (109 questões revisadas + 7 geradores dinâmicos visuais)
  let quizIdx = 0;
  let quizScore = 0;
  let quizTotal = 0;
  let quizLives = 3;
  let quizStreak = 0;
  const axisStats = {};
  let bestScore = Number(getPref('proteinSynthesis.betaQuizBest', '0')) || 0;
  if ($('quiz-best-badge')) $('quiz-best-badge').textContent = `Recorde: ${bestScore}`;

  const updateMasteryBadge = () => {
    const totals = Object.values(axisStats).reduce((acc, v) => ({ ok: acc.ok + (v.ok || 0), tot: acc.tot + (v.tot || 0) }), { ok: 0, tot: 0 });
    const badge = $('quiz-mastery-badge');
    if (badge && totals.tot > 0) {
      badge.hidden = false;
      badge.textContent = `Maestria: ${Math.round((totals.ok / totals.tot) * 100)}% (${totals.ok}/${totals.tot})`;
    }
    if ($('quiz-axis-stats') && totals.tot > 0) {
      $('quiz-axis-stats').textContent = Object.entries(axisStats).map(([k, v]) => `${CAT_LABELS[k] || k}: ${v.ok}/${v.tot}`).join(' | ');
    }
  };
  loadMastery().then((saved) => {
    if (!saved) return;
    if (saved.bestScore && saved.bestScore > bestScore) {
      bestScore = saved.bestScore;
      if ($('quiz-best-badge')) $('quiz-best-badge').textContent = `Recorde: ${bestScore}`;
    }
    if (saved.axisStats && typeof saved.axisStats === 'object') {
      Object.entries(saved.axisStats).forEach(([k, v]) => { axisStats[k] = { ok: v.ok || 0, tot: v.tot || 0 }; });
      updateMasteryBadge();
    }
  });

  const CAT_LABELS = {
    enem: 'Estilo ENEM',
    molecular: 'Genética Molecular',
    crispr: 'CRISPR & Biotecnologia',
    mendel: 'Genética Mendeliana',
    pedigree: 'Heredogramas',
    popgen: 'Genética Populacional',
    karyotype: 'Cariótipo'
  };
  const DIFF_LABELS = { facil: 'Fácil', medio: 'Média', dificil: 'Difícil' };

  const shuffleList = (arr) => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  let mistakesQueue = safeJsonParse(getPref('proteinSynthesis.quizMistakes', '[]'), []);
  let reviewMistakesMode = false;
  let currentQuizItem = null;

  const syncMistakesButton = () => {
    const btn = $('quiz-review-mistakes-btn');
    if (!btn) return;
    btn.hidden = mistakesQueue.length === 0 && !reviewMistakesMode;
    btn.classList.toggle('active', reviewMistakesMode);
    btn.innerHTML = reviewMistakesMode
      ? `<i class="fas fa-times" aria-hidden="true"></i> Sair da Revisão (${mistakesQueue.length})`
      : `<i class="fas fa-redo" aria-hidden="true"></i> Revisar Erros (${mistakesQueue.length})`;
  };
  syncMistakesButton();

  let staticDeck = [];
  const rebuildStaticDeck = () => {
    const cat = $('beta-quiz-cat')?.value || 'all';
    const diff = $('beta-quiz-diff')?.value || 'all';
    const filtered = STATIC_QUIZ_BANK.filter(q =>
      (cat === 'all' || (cat === 'enem' ? Boolean(q.enem) : q.cat === cat)) &&
      (diff === 'all' || q.diff === diff)
    );
    staticDeck = shuffleList(filtered);
  };
  rebuildStaticDeck();

  const renderQuiz = () => {
    const mode = $('beta-quiz-mode')?.value || 'practice';
    const cat = $('beta-quiz-cat')?.value || 'all';
    const diff = $('beta-quiz-diff')?.value || 'all';
    if ($('quiz-lives-badge')) {
      $('quiz-lives-badge').hidden = mode !== 'survival';
      $('quiz-lives-badge').textContent = '♥'.repeat(Math.max(0, quizLives)) || 'Fim de Jogo';
    }

    let item;
    if (reviewMistakesMode && mistakesQueue.length > 0) {
      const saved = mistakesQueue[quizIdx % mistakesQueue.length];
      const opts = shuffleList([saved.correct, ...saved.distractors]);
      item = {
        cat: saved.cat,
        diff: saved.diff,
        isDynamic: false,
        isReview: true,
        q: saved.q,
        opts,
        ans: opts.indexOf(saved.correct),
        hint: saved.hint || '',
        exp: saved.exp || ''
      };
    } else {
      if (reviewMistakesMode && !mistakesQueue.length) {
        reviewMistakesMode = false;
        syncMistakesButton();
      }
      const useDynamic = cat !== 'enem' && (quizIdx % 4 === 3 || !staticDeck.length);
      if (useDynamic) {
        item = buildDynamicQuizItem(cat, diff);
      } else {
        const raw = staticDeck[quizIdx % staticDeck.length];
        const opts = shuffleList([raw.correct, ...raw.distractors]);
        item = {
          cat: raw.cat,
          diff: raw.diff,
          isDynamic: false,
          q: raw.q,
          opts,
          ans: opts.indexOf(raw.correct),
          hint: raw.hint || '',
          exp: raw.exp
        };
      }
    }
    if (!item) return;
    currentQuizItem = item;
    if ($('eval-hint')) {
      $('eval-hint').hidden = true;
      $('eval-hint').textContent = '';
    }

    if ($('quiz-meta-badge')) {
      const poolLen = staticDeck.length || STATIC_QUIZ_BANK.length;
      const srcTag = item.isReview
        ? `Caderno de Erros (${mistakesQueue.length})`
        : (item.isDynamic ? 'Gerada ao vivo' : `Banco (${poolLen})`);
      $('quiz-meta-badge').textContent = `${CAT_LABELS[item.cat] || item.cat} · ${DIFF_LABELS[item.diff] || 'Média'} · ${srcTag}`;
    }

    const visHost = $('eval-visual-host');
    if (visHost) {
      visHost.textContent = '';
      if (typeof item.renderVisual === 'function') {
        item.renderVisual(visHost);
        visHost.hidden = false;
      } else {
        visHost.hidden = true;
      }
    }

    $('eval-case-prompt').textContent = item.q;
    const optsHost = $('eval-options');
    optsHost.textContent = '';
    $('eval-feedback').hidden = true;
    item.opts.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eval-opt-btn';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        if (optsHost.dataset.answered === '1' || (mode === 'survival' && quizLives <= 0)) return;
        optsHost.dataset.answered = '1';
        quizTotal++;
        const ok = i === item.ans;
        axisStats[item.cat] = axisStats[item.cat] || { ok: 0, tot: 0 };
        axisStats[item.cat].tot++;
        if (ok) {
          quizScore++;
          quizStreak++;
          axisStats[item.cat].ok++;
          // Remove do Caderno de Erros se foi acertada!
          const mIdx = mistakesQueue.findIndex(m => m.q === item.q);
          if (mIdx >= 0) {
            mistakesQueue.splice(mIdx, 1);
            setPref('proteinSynthesis.quizMistakes', JSON.stringify(mistakesQueue));
            syncMistakesButton();
          }
          if (quizScore > bestScore) {
            bestScore = quizScore;
            setPref('proteinSynthesis.betaQuizBest', String(bestScore));
            if ($('quiz-best-badge')) $('quiz-best-badge').textContent = `Recorde: ${bestScore}`;
          }
        } else {
          quizStreak = 0;
          if (!mistakesQueue.some(m => m.q === item.q)) {
            mistakesQueue.push({
              cat: item.cat,
              diff: item.diff,
              q: item.q,
              correct: item.opts[item.ans],
              distractors: item.opts.filter((_o, idx2) => idx2 !== item.ans),
              hint: item.hint || '',
              exp: item.exp || ''
            });
            if (mistakesQueue.length > 30) mistakesQueue.shift();
            setPref('proteinSynthesis.quizMistakes', JSON.stringify(mistakesQueue));
            syncMistakesButton();
          }
          if (mode === 'survival') {
            quizLives--;
            if ($('quiz-lives-badge')) $('quiz-lives-badge').textContent = '♥'.repeat(Math.max(0, quizLives)) || 'Fim de Jogo';
          }
        }
        const stBadge = $('quiz-streak-badge');
        if (stBadge) {
          stBadge.hidden = quizStreak < 2;
          stBadge.textContent = `Combo ×${quizStreak}`;
          stBadge.classList.remove('is-pop');
          void stBadge.offsetWidth;
          if (quizStreak >= 2) stBadge.classList.add('is-pop');
        }
        btn.classList.add(ok ? 'is-right' : 'is-wrong');
        if (!ok) {
          optsHost.querySelectorAll('.eval-opt-btn')[item.ans]?.classList.add('is-right');
        }
        $('quiz-score-badge').textContent = `Acertos: ${quizScore} / ${quizTotal}`;
        updateMasteryBadge();
        saveMastery({ bestScore, axisStats, atlasSolved: [...solvedQuizSet] });
        const fbBox = $('eval-feedback');
        fbBox.hidden = false;
        const expSuffix = item.exp ? ` — ${item.exp}` : '';
        const overSuffix = mode === 'survival' && quizLives <= 0 ? ' Vidas esgotadas — altere o modo ou clique em Próxima Questão para reiniciar.' : '';
        fbBox.textContent = ok
          ? `Resposta correta!${expSuffix}`
          : `Incorreto. Gabarito: ${item.opts[item.ans]}.${expSuffix}${overSuffix}`;
        if (!ok) {
          const catToAtlas = {
            molecular: 'dogma', dogma: 'dogma', dna: 'dna', rna: 'rna', codons: 'codons',
            mutacoes: 'diseases', crispr: 'crispr', mendel: 'mendel',
            popgen: 'popgen', pedigree: 'cytogen', karyotype: 'cytogen', citogenetica: 'cytogen'
          };
          const targetCh = catToAtlas[item.cat];
          if (targetCh && ATLAS_CHAPTER_META[targetCh]) {
            const revBtn = document.createElement('button');
            revBtn.type = 'button';
            revBtn.className = 'beta-btn-mini';
            revBtn.style.marginLeft = '10px';
            revBtn.textContent = `📖 Revisar ${ATLAS_CHAPTER_META[targetCh].tag}`;
            revBtn.addEventListener('click', () => {
              setMode('atlas');
              selectAtlasChapter(targetCh);
            });
            fbBox.appendChild(revBtn);
          }
        }
      });
      optsHost.appendChild(btn);
    });
    optsHost.dataset.answered = '0';
  };
  const resetQuizCounters = () => {
    quizLives = 3;
    quizScore = 0;
    quizTotal = 0;
    quizStreak = 0;
    $('quiz-score-badge').textContent = 'Acertos: 0 / 0';
    const sb = $('quiz-streak-badge');
    if (sb) { sb.hidden = true; sb.textContent = 'Sequência: 0'; }
  };
  $('beta-quiz-mode')?.addEventListener('change', () => { resetQuizCounters(); quizIdx = 0; rebuildStaticDeck(); renderQuiz(); });
  $('beta-quiz-cat')?.addEventListener('change', () => { quizIdx = 0; rebuildStaticDeck(); renderQuiz(); });
  $('beta-quiz-diff')?.addEventListener('change', () => { quizIdx = 0; rebuildStaticDeck(); renderQuiz(); });
  const applyQuizPreset = (layer, diff, activeId) => {
    setLayer(layer);
    if ($('beta-quiz-diff')) $('beta-quiz-diff').value = diff;
    ['quiz-preset-em', 'quiz-preset-grad', 'quiz-preset-pos'].forEach(id => $(id)?.classList.toggle('active', id === activeId));
    quizIdx = 0;
    rebuildStaticDeck();
    renderQuiz();
  };
  $('quiz-preset-em')?.addEventListener('click', () => applyQuizPreset('basic', 'facil', 'quiz-preset-em'));
  $('quiz-preset-grad')?.addEventListener('click', () => applyQuizPreset('intermediate', 'medio', 'quiz-preset-grad'));
  $('quiz-preset-pos')?.addEventListener('click', () => applyQuizPreset('advanced', 'dificil', 'quiz-preset-pos'));
  $('beta-quiz-hint-btn')?.addEventListener('click', () => {
    const hBox = $('eval-hint');
    if (!hBox || !currentQuizItem) return;
    hBox.textContent = `💡 ${getQuizHint(currentQuizItem)}`;
    hBox.hidden = false;
  });
  $('quiz-review-mistakes-btn')?.addEventListener('click', () => {
    reviewMistakesMode = !reviewMistakesMode;
    quizIdx = 0;
    syncMistakesButton();
    renderQuiz();
  });
  $('beta-quiz-next')?.addEventListener('click', () => {
    if ($('beta-quiz-mode')?.value === 'survival' && quizLives <= 0) {
      resetQuizCounters();
    }
    quizIdx++;
    if (staticDeck.length && quizIdx % staticDeck.length === 0) rebuildStaticDeck();
    renderQuiz();
  });
  renderQuiz();

  // Paleta de Busca Rápida (Ctrl+K) + Atalhos de Teclado Exploratórios (1–4 no Quiz, Ctrl+Z Undo)
  const searchDialog = $('search-dialog');
  const searchInput = $('search-input');
  const searchResults = $('search-results');
  const buildSearchIndex = () => {
    const items = [];
    ATLAS_CHAPTER_ORDER.forEach((ch) => {
      const m = ATLAS_CHAPTER_META[ch];
      items.push({ kind: 'Capítulo', title: m.tag, sub: m.hint, act: () => { setMode('atlas'); selectAtlasChapter(ch); } });
      (ATLAS_GLOSSARY[ch] || []).forEach((g) => {
        items.push({ kind: `Glossário · ${m.tag}`, title: g.term, sub: g.def, act: () => { setMode('atlas'); selectAtlasChapter(ch); $('atlas-glossary-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
      });
    });
    items.push(
      {
        kind: 'Simulador',
        title: 'Replicação Semiconservativa do DNA',
        sub: 'Forquilha Y, Helicase DnaB/CMG, Girase, Okazaki, Alça Trombone e Telômero',
        act: async () => {
          setMode('workbench');
          document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
          if (!state.currentAnalysis?.dna) await loadCodingDemo();
          $('wb-replication-btn')?.click();
        }
      },
      {
        kind: 'Simulador',
        title: 'Transcrição & Splicing',
        sub: "RNA Pol II / σ⁷⁰, bolha de transcrição, Cap 5', Spliceossomo (Lariat), Exon Skipping e Poli-A",
        act: async () => {
          setMode('workbench');
          document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
          if (!state.currentAnalysis?.dna) await loadCodingDemo();
          $('wb-transcription-btn')?.click();
        }
      },
      {
        kind: 'Simulador',
        title: 'Tradução (Ribossomo 70S/80S)',
        sub: 'Subunidades 70S/80S, ribozima 23S/28S rRNA, Wobble, Polissomo e Checkpoints',
        act: async () => {
          setMode('workbench');
          document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
          if (!state.currentAnalysis?.dna) await loadCodingDemo();
          $('wb-ribosome-btn')?.click();
        }
      }
    );
    [['molecular', 'Bancada: Síntese & ORFs'], ['crispr', 'Lab: CRISPR-Cas9 / Base Editing'], ['mendel', 'Lab: Genética Mendeliana & 3 Pontos'], ['popgen', 'Lab: Populações & Bulmer'], ['pedigree', 'Lab: Heredogramas SVG'], ['karyotype', 'Lab: Cariótipo (Denver)'], ['research', 'Lab: Pesquisa & Pós (PCR · Gel · Sanger · qPCR · ACMG · NSGC)']].forEach(([id, lbl]) => {
      items.push({ kind: 'Laboratório', title: lbl, sub: 'Abrir na Bancada & Estúdio', act: () => { setMode('workbench'); document.querySelector(`#beta-lab-switcher [data-lab="${id}"]`)?.click(); } });
    });
    (state.diseases.length ? state.diseases : FALLBACK_DISEASES).forEach((d) => {
      items.push({ kind: 'Referência DNA', title: `${d.gene} · ${d.title}`, sub: d.variant, act: () => { state.activeRef = d; state.wildDna = d.wildDna; $('wb-dna-input').value = d.mutDna; lastObservedDna = d.mutDna; setMode('workbench'); document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click(); refreshWorkbench(); } });
    });
    return items;
  };
  const renderSearch = (query = '') => {
    if (!searchResults) return;
    const q = query.trim().toLowerCase();
    const list = buildSearchIndex().filter(it => !q || it.title.toLowerCase().includes(q) || it.sub.toLowerCase().includes(q) || it.kind.toLowerCase().includes(q)).slice(0, 12);
    searchResults.textContent = '';
    if (!list.length) {
      const p = document.createElement('p');
      p.className = 'muted-text';
      p.textContent = 'Nenhum termo ou módulo encontrado.';
      searchResults.appendChild(p);
      return;
    }
    list.forEach((it) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'search-result-btn';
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
  };
  const openSearch = () => {
    if (!searchDialog) return;
    renderSearch(searchInput?.value || '');
    if (!searchDialog.open) searchDialog.showModal();
    searchInput?.focus();
    searchInput?.select();
  };
  $('beta-search-btn')?.addEventListener('click', openSearch);
  $('search-close-btn')?.addEventListener('click', () => searchDialog?.close());
  searchInput?.addEventListener('input', () => renderSearch(searchInput.value));

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
      return;
    }
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      applyProjectorMode(!document.body.classList.contains('projector-mode'));
      return;
    }
    if (!$('view-evaluation')?.hidden && ['1', '2', '3', '4'].includes(e.key)) {
      const opt = $('eval-options')?.querySelectorAll('.eval-opt-btn')[Number(e.key) - 1];
      opt?.click();
    }
  });

  researchStudioApi = initResearchStudio({
    getContext: () => {
      const isCodingInput = Boolean($('wb-coding-mode')?.checked);
      const rawIn = String($('wb-dna-input')?.value || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
      const codingDna = state.currentAnalysis?.complementDna || (isCodingInput ? rawIn : convertCodingToTemplate(rawIn));
      return {
        currentAnalysis: state.currentAnalysis,
        wildAnalysis: state.wildAnalysis,
        codingDna,
        isCodingInput
      };
    },
    getActiveCrisprTarget: () => lastCrisprTarget,
    onApplyEditedDna: (newInputDna) => {
      pushUndoSnapshot($('wb-dna-input').value);
      $('wb-dna-input').value = newInputDna;
      lastObservedDna = newInputDna;
      markMissionDone('crispr_edit');
      document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
      refreshWorkbench();
    },
    exportSvgAsPng,
    serializeStandaloneSvg,
    downloadBlob
  });

  // Deep-Links completos (?mode=&lab=&layer=&ch=&blind=1)
  const dl = new URLSearchParams(window.location.search);
  const dlLayer = dl.get('layer');
  if (['basic', 'intermediate', 'advanced'].includes(dlLayer)) setLayer(dlLayer);
  const dlMode = dl.get('mode');
  if (['atlas', 'workbench', 'evaluation'].includes(dlMode)) setMode(dlMode);
  const dlCh = dl.get('ch');
  if (dlCh && ATLAS_CHAPTER_META[dlCh]) {
    if (!dlMode) setMode('atlas');
    selectAtlasChapter(dlCh);
  }
  const dlLab = dl.get('lab');
  if (dlLab && ['molecular', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype', 'research'].includes(dlLab)) {
    if (!dlMode) setMode('workbench');
    document.querySelector(`#beta-lab-switcher [data-lab="${dlLab}"]`)?.click();
  }
  if (dl.get('blind') === '1' && $('pedigree-blind-mode')) {
    $('pedigree-blind-mode').checked = true;
    $('pedigree-blind-mode').dispatchEvent(new Event('change'));
  }

  onLayerChangeCb = () => {
    refreshWorkbench();
    renderPedigree();
  };

  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', init);
