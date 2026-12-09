/**
 * assets/js/beta/app.js
 * Controlador principal do Modo Beta 2.0 (3 Modos Cognitivos + 3 Camadas de Visualização).
 */

import { analyzeDna, fetchDiseases, generateRandomCodingDna, alignNeedlemanWunsch, formatHgvsVariant, convertCodingToTemplate, reverseComplementDna, scanRestrictionSites, computeAdvancedBioMetrics, computeCodonUsageRscu, FALLBACK_DISEASES, GENETIC_CODES } from './bio.js';
import { addRecord, listRecords, deleteRecord, getPref, setPref, getJsonPrefArray, saveMastery, saveFlashcardsSrs } from './store.js';
import { findPamTargets, simulateCrisprRepair, checkHdrPamPreservation, computePunnett, computeDihybrid, computeEpistasis, computeAbo, computeLinkage, computeThreePointCross, computeHardyWeinberg, computeBreedingResponse, computeDeterministicTrajectory, simulateDriftAndSelection } from './labs.js';
import { PEDIGREE_PATTERNS, computeBayesianCarrierRisk, renderPedigreeSvg, KARYOTYPE_CONDITIONS, DENVER_GROUPS, simulateNondisjunction } from './labs_extra.js';
import { renderCompositionChart, openAaDialog, initRibosomeController, initReplicationController } from './visuals_mol.js';
import { ATLAS_CHAPTER_ORDER, ATLAS_CHAPTER_META, ATLAS_GLOSSARY } from './atlas_extras.js';
import { renderChromosomeSvg, renderMeiosisSvg, renderCrisprMap, renderPhenotypeBars, renderDriftSvg, renderCrossingOverSvg } from './visuals_labs.js';
import { initLocalIcons, hydrateIcons, hydrateIconEl } from './icons.js';
import { bindTtsButton, cancelAllTts, bindAccessibleTablist, setTtsRate } from './a11y_tts.js';
import { getAppSettings, applyAnimSpeedToSelects, emitSettingsChanged, initSettingsModal } from './settings_modal.js';

const LAYER_GUIDES = {
  basic: 'Camada Básica: exibe o fluxo essencial DNA → RNAm → Proteína, ideal para introdução ao código genético.',
  intermediate: 'Camada Intermediária: adiciona fita complementar antiparalela (5\'→3\'), classes bioquímicas dos aminoácidos e comparação com Wild-Type.',
  advanced: 'Camada Avançada: ativa os 6 quadros de leitura (ORFs), alinhamento nt-a-nt, massa molecular (kDa), pI estimado, carga em pH 7.4 e gráfico de hidropatia Kyte-Doolittle.'
};

const LAB_CONTEXT_GUIDES = {
  dogma: { title: 'Dogma Central Integrado', body: 'Acompanhe o fluxo contínuo DNA → RNA → Proteína e alterne entre Eucarioto, Procarioto e Transcrição Reversa.' },
  crispr: { title: 'Edição Gênica (CRISPR-Cas)', body: 'Localize alvos PAM (NGG/TTTV), avalie eficiência e compare reparo NHEJ vs HDR aplicado na bancada.' },
  mendel: { title: 'Genética Mendeliana', body: 'Simule cruzamentos mono/diíbridos, sistema ABO, epistasia e mapeamento de distância genética (cM).' },
  popgen: { title: 'Genética de Populações', body: 'Observe equilíbrio de Hardy-Weinberg, deriva genética (Nₑ), seleção natural e resposta à seleção (Bulmer).' },
  pedigree: { title: 'Heredogramas & Bayes', body: 'Analise padrões de herança clássicos, calcule risco bayesiano e desenhe árvores clínicas no padrão NSGC.' },
  karyotype: { title: 'Citogenética (Denver)', body: 'Explore grupos cromossômicos A–G, cariótipos ISCN e eventos de não-disjunção na Meiose I e II.' },
  research: { title: 'Diagnóstico Molecular', body: 'Execute PCR, eletroforese, eletroferograma Sanger (Phred Q), qPCR, ACMG/ClinVar e alinhamento Needleman-Wunsch / Smith-Waterman (BLOSUM62).' },
  regulation: { title: 'Regulação, Epigenética & NMD', body: 'Controle circuitos lac/trp, letalidade sintética BRCA/PARPi, remodelamento cromatínico e regra NMD de 55 nt.' },
  clinical: { title: 'Genômica Clínica & NGS', body: 'Inspecione variantes VCF 4.2, dosagem farmacogenética CPIC e doenças por expansão dinâmica de trincas.' }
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

function hydrateLazyHost(host) {
  if (!host) return false;
  const tpl = host.querySelector(':scope > template[data-lazy-tpl]');
  if (!tpl) return false;
  host.appendChild(tpl.content.cloneNode(true));
  tpl.remove();
  hydrateIcons(host);
  host.querySelectorAll('i.fas, i.far, i.fab').forEach((ic) => ic.setAttribute('aria-hidden', 'true'));
  return true;
}

const lazyHooks = {
  atlas: null,
  evaluation: null
};

function flashButtonFeedback(btn, html, ms = 1400) {
  if (!btn) return;
  if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
  if (btn._flashTimer) clearTimeout(btn._flashTimer);
  btn.innerHTML = html;
  hydrateIcons(btn);
  btn._flashTimer = setTimeout(() => {
    btn.innerHTML = btn.dataset.origHtml;
    hydrateIcons(btn);
    btn._flashTimer = 0;
  }, ms);
}

function numInput(id, fallback) {
  const el = $(id);
  if (!el || el.value === '') return fallback;
  const n = Number(el.value);
  return Number.isFinite(n) ? n : fallback;
}

let onLayerChangeCb = null;

let syncInspectorContextCb = null;
let onStructuralRefreshCb = null;
let tourClosedSession = false;

function syncBasicTourCard(layer) {
  const card = $('wb-basic-tour-card');
  if (!card) return;
  const dismissed = getPref('proteinSynthesis.basicTourDismissed', '0') === '1';
  card.hidden = layer !== 'basic' || tourClosedSession || dismissed;
}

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
  if (layer === 'basic') {
    const mCard = $('wb-missions-card');
    if (mCard) mCard.open = true;
  }
  const labsMore = $('wb-labs-more');
  if (labsMore) {
    const activeLab = $('view-workbench')?.dataset.activeLab || 'molecular';
    const isBasicLab = activeLab === 'molecular' || activeLab === 'dogma' || activeLab === 'mendel';
    labsMore.open = layer !== 'basic' || !isBasicLab;
  }
  syncBasicTourCard(layer);
  syncInspectorContextCb?.();
  onLayerChangeCb?.(layer);
}

let stopMockTimerHook = null;

function setMode(mode) {
  cancelAllTts();
  if (mode !== 'evaluation') stopMockTimerHook?.();
  const pending = mode === 'atlas'
    ? lazyHooks.atlas?.()
    : (mode === 'evaluation' ? lazyHooks.evaluation?.() : null);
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
  return pending;
}

function applyTheme(isDark) {
  document.body.classList.toggle('dark-theme', isDark);
  const btn = $('beta-theme-toggle');
  const icon = $('beta-theme-icon');
  const label = $('beta-theme-label');
  if (btn) btn.setAttribute('aria-pressed', String(isDark));
  if (icon) {
    icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
    hydrateIconEl(icon);
  }
  if (label) label.textContent = isDark ? 'Claro' : 'Escuro';
  setPref('proteinSynthesis.theme', isDark ? 'dark' : 'light');
}

const MISSION_TITLES = {
  hbs_cure: 'Terapia da HbS (restaurar GLU)',
  silent_mut: 'Mutação Silenciosa (wobble)',
  nonsense_mut: 'Stop Prematuro (Nonsense)',
  crispr_edit: 'Edição CRISPR na Bancada',
  hbs_rbc: 'Salve a Hemácia (4ª Ordem HbA)'
};
const MISSION_TOTAL = Object.keys(MISSION_TITLES).length;

let toastTimer = null;
function showBetaToast(msg, iconCls = 'fa-check-circle') {
  const el = $('beta-toast');
  if (!el || !msg) return;
  el.textContent = '';
  const ico = document.createElement('i');
  ico.className = `fas ${iconCls}`;
  ico.setAttribute('aria-hidden', 'true');
  el.append(ico, document.createTextNode(` ${msg}`));
  hydrateIcons(el);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4200);
}

async function copyTextSafe(text, btn) {
  if (!text) return;
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch { /* fallback */ }
  if (!copied) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand('copy');
      ta.remove();
    } catch { /* noop */ }
  }
  if (btn) flashButtonFeedback(btn, '<i class="fas fa-check" aria-hidden="true"></i> Copiado!');
  showBetaToast('Sequência copiada para a área de transferência.', 'fa-copy');
}

function applyAnswerCurtain(enabled) {
  document.body.classList.toggle('projector-curtain', enabled);
  const btn = $('beta-curtain-btn');
  const icon = $('beta-curtain-icon');
  if (btn) btn.setAttribute('aria-pressed', String(enabled));
  if (icon) {
    icon.className = enabled ? 'fas fa-eye-slash' : 'fas fa-eye';
    hydrateIconEl(icon);
  }
  setPref('proteinSynthesis.answerCurtain', enabled ? '1' : '0');
}

function applyProjectorMode(enabled) {
  document.body.classList.toggle('projector-mode', enabled);
  const btn = $('beta-projector-btn');
  if (btn) btn.setAttribute('aria-pressed', String(enabled));
  const curtainBtn = $('beta-curtain-btn');
  if (curtainBtn) curtainBtn.hidden = !enabled;
  if (!enabled) applyAnswerCurtain(false);
  else applyAnswerCurtain(getPref('proteinSynthesis.answerCurtain', '0') === '1');
  setPref('proteinSynthesis.projectorMode', enabled ? '1' : '0');
}

const missionsDone = new Set(getJsonPrefArray('proteinSynthesis.missionsDone', []));

function syncMissionsUI() {
  const list = $('wb-missions-list');
  const badge = $('wb-missions-badge');
  if (badge) badge.textContent = `${missionsDone.size} / ${MISSION_TOTAL}`;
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
  const title = MISSION_TITLES[id] || id;
  showBetaToast(`Missão concluída (${missionsDone.size}/${MISSION_TOTAL}): ${title}!`, 'fa-trophy');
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
  const compareWt = $('wb-compare-wt')?.checked && Boolean(state.wildDna);
  const isCodingInput = Boolean($('wb-coding-mode')?.checked);
  const rawInput = input.value;
  const cleaned = rawInput.replace(/^>.*$/gm, '').toUpperCase().replace(/[^ATCGU]/g, '');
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
      card.append(abbr, name, metaSlot, type);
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

  $('ins-length').textContent = `${cur.biochemistry.lengthAa} aa`;
  $('ins-gc').textContent = `${cur.gcPercent}%`;
  $('ins-mw').textContent = `${cur.biochemistry.mwKda} kDa`;
  $('ins-pi').textContent = String(cur.biochemistry.pI);
  $('ins-charge').textContent = `${cur.biochemistry.netCharge74 >= 0 ? '+' : ''}${cur.biochemistry.netCharge74}`;
  $('ins-gravy').textContent = String(cur.biochemistry.gravy);
  $('wb-gravy-badge').textContent = `GRAVY: ${cur.biochemistry.gravy}`;
  const advBio = computeAdvancedBioMetrics(cur);
  if ($('ins-eps280')) {
    $('ins-eps280').textContent = advBio.nCys >= 2
      ? `${advBio.eps280Ox} (ox) / ${advBio.eps280Red} (red)`
      : String(advBio.eps280Red);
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

async function init() {
  initLocalIcons();
  let researchStudioApi = null;
  const initialCfg = getAppSettings();
  applyTheme(getPref('proteinSynthesis.theme', 'light') === 'dark');
  const applyColorblindMode = (enabled) => {
    document.body.classList.toggle('cb-safe', Boolean(enabled));
    const btn = $('beta-cb-toggle');
    if (btn) btn.setAttribute('aria-pressed', String(Boolean(enabled)));
    setPref('proteinSynthesis.cbSafe', enabled ? '1' : '0');
    researchStudioApi?.refreshPcrAndSanger?.();
    emitSettingsChanged({ cbSafe: Boolean(enabled) });
  };
  const applyReduceMotion = (enabled) => {
    document.body.classList.toggle('reduce-motion', Boolean(enabled));
    setPref('proteinSynthesis.reduceMotion', enabled ? 'reduce' : 'system');
    emitSettingsChanged({ reduceMotion: enabled ? 'reduce' : 'system' });
  };
  applyColorblindMode(initialCfg.cbSafe);
  applyReduceMotion(initialCfg.reduceMotion === 'reduce');
  setTtsRate(initialCfg.ttsRate);
  if ($('wb-coding-mode') && initialCfg.codingMode) $('wb-coding-mode').checked = true;
  if ($('wb-genetic-code') && initialCfg.geneticCode) $('wb-genetic-code').value = initialCfg.geneticCode;
  applyAnimSpeedToSelects(initialCfg.animSpeedMult);
  if ($('repl-checkpoint-toggle') && initialCfg.autoCheckpoint) $('repl-checkpoint-toggle').checked = true;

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
  $('beta-cb-toggle')?.addEventListener('click', () => {
    applyColorblindMode(!document.body.classList.contains('cb-safe'));
  });
  $('beta-projector-btn')?.addEventListener('click', () => {
    applyProjectorMode(!document.body.classList.contains('projector-mode'));
  });
  $('beta-curtain-btn')?.addEventListener('click', () => {
    applyAnswerCurtain(!document.body.classList.contains('projector-curtain'));
  });
  $('beta-to-classic').addEventListener('click', () => setPref('proteinSynthesis.uiMode', 'classic'));

  $('wb-tour-load-hbs-btn')?.addEventListener('click', () => {
    document.querySelector('#wb-ref-list .ref-item')?.click();
  });

  $('wb-tour-dismiss-btn')?.addEventListener('click', () => {
    setPref('proteinSynthesis.basicTourDismissed', '1');
    tourClosedSession = true;
    syncBasicTourCard(document.body.getAttribute('data-layer'));
  });
  $('wb-tour-close-btn')?.addEventListener('click', () => {
    tourClosedSession = true;
    syncBasicTourCard(document.body.getAttribute('data-layer'));
  });
  $('wb-basic-tour-card')?.addEventListener('click', async (e) => {
    const go = e.target.closest?.('[data-tour-go]')?.dataset.tourGo;
    if (!go) return;
    if (go === 'atlas') {
      await setMode('atlas');
    } else if (go === 'missions') {
      const mCard = $('wb-missions-card');
      if (mCard) {
        mCard.open = true;
        mCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else if (go === 'dogma') {
      document.querySelector('#beta-lab-switcher [data-lab="dogma"]')?.click();
    } else if (go === 'structure') {
      await openProteinStructureModal(4);
    }
  });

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

  let structBootPromise = null;
  let proteinStructApi = null;
  const openProteinStructureModal = async (initialLevel = 1) => {
    if (!state.currentAnalysis?.dna) await loadCodingDemo();
    if (!proteinStructApi) {
      if (!structBootPromise) {
        structBootPromise = (async () => {
          hydrateLazyHost($('protein-structure-dialog'));
          const { initProteinStructureController } = await import('./protein_structure_studio.js');
          proteinStructApi = initProteinStructureController({
            getContext: () => ({
              analysis: state.currentAnalysis,
              wildAnalysis: state.wildAnalysis,
              wildDna: state.wildDna,
              activeRef: state.activeRef,
              customTitle: state.customTitle,
              title: state.customTitle || (state.activeRef ? `${state.activeRef.gene} — ${state.activeRef.title}` : (state.currentAnalysis?.header || '')),
              protein: state.currentAnalysis?.protein || []
            }),
            onLevelView: (level, model) => {
              if (level === 4 && missionsDone.has('hbs_cure') && model && !model.isSickleMode
                  && (model.quaternaryKind === 'hba' || state.activeRef?.id === 'sickle')) {
                markMissionDone('hbs_rbc');
              }
            },
            onInspectAa: openAaDialog,
            onCureHbS: async () => {
              await setMode('workbench');
              document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
              if (state.activeRef?.id !== 'sickle') {
                const sickleBtn = document.querySelector('#wb-ref-list .ref-item[data-ref-id="sickle"]')
                  || [...document.querySelectorAll('#wb-ref-list .ref-item')].find(b => b.textContent?.includes('Falciforme'));
                sickleBtn?.click();
              }
              const col20 = document.querySelector('#wb-duplex-grid .bp-col:nth-child(20)');
              if (col20) {
                col20.classList.remove('is-guided-target');
                void col20.offsetWidth;
                col20.classList.add('is-guided-target');
                col20.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'center' });
              }
              showBetaToast('Clique na base #20 destacada (T→A) para corrigir HbS → HbA e despolimerizar as fibras!', 'fa-magic');
            }
          });
        })();
      }
      await structBootPromise;
    }
    proteinStructApi?.openModal(initialLevel);
  };
  $('wb-protein-struct-btn')?.addEventListener('click', () => openProteinStructureModal(1));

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
    onLoadDemo: loadCodingDemo,
    onOpenStructure: (level) => openProteinStructureModal(level || 1)
  });
  $('wb-ribosome-btn')?.addEventListener('click', (e) => { if (e.isTrusted) state.ribosomeOverride = null; }, true);

  // Recolher/Expandir Inspector da Camada Atual (3ª coluna da Bancada)
  const WIDE_INSPECTOR_LABS = new Set(['research', 'clinical', 'karyotype', 'popgen', 'pedigree', 'regulation']);
  const wbGridEl = document.querySelector('#view-workbench .workbench-grid');
  let inspectorMode = getPref('proteinSynthesis.inspectorMode', 'auto') === 'always_open' ? 'always_open' : 'auto';
  const applyInspectorCollapsed = (collapsed, persist = false) => {
    if (wbGridEl) wbGridEl.classList.toggle('is-inspector-collapsed', collapsed);
    const toggleBtn = $('wb-inspector-toggle');
    const expandBtn = $('wb-inspector-expand-btn');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', String(collapsed));
      toggleBtn.title = collapsed ? 'Exibir barra lateral direita' : 'Recolher barra lateral direita';
    }
    if (expandBtn) expandBtn.setAttribute('aria-expanded', String(!collapsed));
    if (persist) setPref('proteinSynthesis.inspectorCollapsed', collapsed ? '1' : '0');
  };
  const applyInspectorForLab = (labId = $('view-workbench')?.dataset.activeLab || 'molecular') => {
    if (inspectorMode === 'always_open') {
      applyInspectorCollapsed(false, false);
      return;
    }
    if (WIDE_INSPECTOR_LABS.has(labId)) {
      applyInspectorCollapsed(true, false);
    } else {
      applyInspectorCollapsed(getPref('proteinSynthesis.inspectorCollapsed', '0') === '1', false);
    }
  };
  applyInspectorForLab('molecular');
  $('wb-inspector-toggle')?.addEventListener('click', () => {
    const next = !wbGridEl?.classList.contains('is-inspector-collapsed');
    const curLab = $('view-workbench')?.dataset.activeLab || 'molecular';
    applyInspectorCollapsed(next, !WIDE_INSPECTOR_LABS.has(curLab));
  });
  $('wb-inspector-expand-btn')?.addEventListener('click', () => applyInspectorCollapsed(false, false));

  initReplicationController({
    getDna: () => state.currentAnalysis?.dna || '',
    getWildDna: () => state.wildDna || '',
    getPreferredOrg: () => {
      const prefOrg = getPref('proteinSynthesis.studioDefaultOrg', 'auto');
      if (prefOrg === 'euk' || prefOrg === 'prok') {
        return { org: prefOrg, refKey: `pref:${prefOrg}` };
      }
      const ref = state.activeRef;
      const dnaLen = state.currentAnalysis?.dna?.length || 0;
      const isHumanRef = Boolean(
        ref
        && dnaLen >= 12
        && (/^(sickle|thalassemia|cftr|hbb_crispr|mito_co1)$/.test(ref.id || '') || /^(HBB|CFTR|MT-CO1)$/i.test(ref.gene || ''))
      );
      return { org: isHumanRef ? 'euk' : null, refKey: isHumanRef ? `${ref.id}:${ref.gene}` : '' };
    },
    onLoadDemo: loadCodingDemo,
    onOpenTranscription: () => {
      $('wb-transcription-btn')?.click();
    }
  });

  let txMounted = false;
  let txBootPromise = null;
  $('wb-transcription-btn')?.addEventListener('click', async (e) => {
    if (txMounted) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (!txBootPromise) {
      txBootPromise = import('./transcription_studio.js').then(({ initTranscriptionController }) => {
        initTranscriptionController({
          getDna: () => state.currentAnalysis?.dna || '',
          onLoadDemo: loadCodingDemo,
          onOpenRibosome: (payload) => {
            state.ribosomeOverride = payload?.matureMrna ? payload : null;
            $('wb-ribosome-btn')?.click();
          },
          onOpenNmd: async () => {
            setMode('workbench');
            document.querySelector('#beta-lab-switcher [data-lab="regulation"]')?.click();
            await ensureLabMounted('regulation');
            document.querySelector('#reg-mode-tabs [data-reg-tab="nmd"]')?.click();
            $('nmd-summary-out')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
        txMounted = true;
      });
    }
    await txBootPromise;
    $('wb-transcription-btn')?.click();
  });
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
  let atlasStudioApi = null;
  let atlasMounted = false;
  const bindJumpAtlasLinks = (root = document) => {
    root.querySelectorAll('[data-jump-atlas]').forEach((btn) => {
      if (btn.dataset.atlasJumpBound === '1') return;
      btn.dataset.atlasJumpBound = '1';
      btn.addEventListener('click', () => {
        const ch = btn.dataset.jumpAtlas;
        setMode('atlas');
        if (ch) selectAtlasChapter(ch);
      });
    });
  };
  let atlasMountPromise = null;
  const ensureAtlasMounted = () => {
    if (atlasMountPromise) return atlasMountPromise;
    atlasMountPromise = (async () => {
      const atlasHost = $('view-atlas');
      hydrateLazyHost(atlasHost);
      if (atlasHost) bindJumpAtlasLinks(atlasHost);
      const { initAtlasStudio } = await import('./atlas_studio.js');
      atlasMounted = true;
      atlasStudioApi = initAtlasStudio({
        getDiseases: () => state.diseases,
        getCurrentDna: () => state.currentAnalysis?.dna || '',
        loadSequenceInWorkbench: async ({ dna, wildDna, activeRef = null, customTitle = '', compareWt }) => {
          state.activeRef = activeRef;
          state.selectedOrfFrame = null;
          state.customTitle = customTitle;
          if (wildDna !== undefined) state.wildDna = wildDna;
          if ($('wb-dna-input')) $('wb-dna-input').value = dna;
          lastObservedDna = dna;
          if (compareWt !== undefined && $('wb-compare-wt')) $('wb-compare-wt').checked = compareWt;
          await refreshWorkbench();
        },
        setMode,
        loadCodingDemo
      });
      // Anotações (IndexedDB: nota contextualizada por capítulo + exportação .md)
      $('notebook-save-btn')?.addEventListener('click', async () => {
        const text = $('notebook-input').value.trim();
        if (!text) return;
        const ch = atlasStudioApi?.getCurrentChapter() || 'dogma';
        const chTag = ATLAS_CHAPTER_META[ch]?.tag || 'Atlas';
        await addRecord('notebook', { text, chapter: ch, chapterTag: chTag });
        $('notebook-input').value = '';
        renderNotebook();
      });
      $('notebook-export-btn')?.addEventListener('click', async () => {
        const notes = await listRecords('notebook');
        if (!notes.length) return;
        const md = [
          '# Anotações — ProteinSynthesis Atlas Vivo',
          '',
          ...notes.map((n, i) => `## ${i + 1}. ${n.chapterTag || 'Nota'}\n${n.text}\n`)
        ].join('\n');
        const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
        downloadBlob(blob, 'anotacoes-atlas-proteinsynthesis.md');
      });
      renderNotebook();
    })();
    return atlasMountPromise;
  };
  lazyHooks.atlas = ensureAtlasMounted;
  const selectAtlasChapter = async (ch) => {
    await ensureAtlasMounted();
    return atlasStudioApi?.selectAtlasChapter(ch);
  };

  bindJumpAtlasLinks(document);

  const urlSeq = new URLSearchParams(window.location.search).get('seq');
  if (urlSeq) {
    const cleanUrlSeq = urlSeq.toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '').slice(0, 15000);
    if (cleanUrlSeq) {
      $('wb-dna-input').value = cleanUrlSeq;
      state.wildDna = cleanUrlSeq;
      state.customTitle = 'Sequência via Link (?seq=)';
    }
  }

  await Promise.all([refreshWorkbench(), renderSnapshots()]);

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

  // Sub-módulos da Bancada (Montagem sob demanda + Guards por aba)
  let advancedGenomicsApi = null;
  let lastCrisprEdited = '';
  let lastCrisprTarget = null;
  let renderPedigreeFn = null;
  const mountedLabs = new Set(['molecular']);

  $('wb-coding-mode')?.addEventListener('change', refreshWorkbench);
  // CRISPR-Cas9 & LbCas12a (Dual-Strand na fita codificante 5'->3' + Checagem PAM no HDR + Base Editing)
  const mountCrisprLab = () => {
    $('crispr-grna-filter')?.addEventListener('input', (e) => enforceUppercaseInput(e.target));
    $('crispr-donor-input')?.addEventListener('input', (e) => enforceUppercaseInput(e.target));
    $('crispr-png-btn')?.addEventListener('click', () => {
      exportSvgAsPng($('crispr-map-svg')?.querySelector('svg'), 'mapa-crispr.png');
    });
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
    renderCrisprMap($('crispr-map-svg'), '', null);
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
  };

  // Genética Mendeliana (Monoíbrido, Diíbrido, ABO, Epistasia, Ligação cM)
  const mountMendelLab = () => {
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
      const isUnlinked = r >= 0.499;
      if ($('link-r-val')) {
        $('link-r-val').textContent = isUnlinked ? '50% recomb. (indep.)' : `${res.cm}% recomb. (${res.cm} u.m.)`;
      }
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
      const indep = isUnlinked
        ? 'Segregação independente (r = 0,50 · d → ∞ · 1:1:1:1 ou 9:3:3:1)'
        : `Genes ligados a ${res.cm}% recomb. (${res.cm} u.m.)`;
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
  };

  // Genética Populacional (Hardy-Weinberg por p ou q², barras Obs vs Esp, Deriva + Seleção + Melhoramento R=h²S)
  const mountPopgenLab = () => {
    const renderHw = () => {
      const mode = $('hw-input-mode')?.value || 'p';
      const isBasic = document.body.getAttribute('data-layer') === 'basic';
      const obsAAInput = numInput('hw-aa-dom', 70);
      const obsAaInput = numInput('hw-aa-het', 95);
      const obsaa = numInput('hw-aa-rec', 35);
      const totalSlider = Math.max(1, numInput('hw-n', 200));
      const n = mode === 'q2'
        ? (isBasic ? Math.max(obsaa + 1, totalSlider) : Math.max(1, obsAAInput + obsAaInput + obsaa))
        : (mode === 'counts' ? Math.max(1, obsAAInput + obsAaInput + obsaa) : totalSlider);
      const p = mode === 'q2' ? Math.max(0, 1 - Math.sqrt(Math.max(0, obsaa / n))) : numInput('hw-p', 0.6);
      const obsAA = isBasic && mode === 'q2' ? Math.round(p * p * n) : obsAAInput;
      const obsAa = isBasic && mode === 'q2' ? Math.max(0, n - obsAA - obsaa) : obsAaInput;
      // Em modo 'p': respeita estritamente p(A) informado pelo usuário; em 'counts': estima p̂ via MLE; em 'q2': usa p = 1 - sqrt(aa/N).
      const useSampleMle = mode === 'counts';
      const res = computeHardyWeinberg(p, n, obsAA, obsAa, obsaa, { useSampleMle });
      if ($('hw-p') && (mode === 'q2' || mode === 'counts')) $('hw-p').value = Number(res.p).toFixed(3);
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
        const legend = document.createElement('div');
        legend.className = 'hw-legend';
        legend.innerHTML = '<span class="hw-legend-item"><span class="hw-swatch is-obs" aria-hidden="true"></span> Observado</span><span class="hw-legend-item"><span class="hw-swatch is-exp" aria-hidden="true"></span> Esperado (HW)</span>';
        barsHost.appendChild(legend);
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
        const axisX = document.createElement('div');
        axisX.className = 'hw-axis-x mono';
        axisX.innerHTML = `<span>0 ind.</span><span>${Math.round(maxVal / 2)} ind.</span><span>${Math.round(maxVal)} ind.</span>`;
        barsHost.appendChild(axisX);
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
  };

  // Heredogramas SVG (5 padrões incl. Mitocondrial + Consanguinidade + Bayes + Sub-aba Construtor Editável NSGC)
  const mountPedigreeLab = () => {
    document.querySelectorAll('#pedigree-mode-tabs [data-ped-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.pedTab;
        document.querySelectorAll('#pedigree-mode-tabs [data-ped-tab]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        if ($('pedigree-sub-models')) $('pedigree-sub-models').hidden = tab !== 'models';
        if ($('pedigree-sub-nsgc')) $('pedigree-sub-nsgc').hidden = tab !== 'nsgc';
      });
    });
    bindAccessibleTablist('#pedigree-mode-tabs', '[data-ped-tab]');
    $('pedigree-png-btn')?.addEventListener('click', () => {
      exportSvgAsPng($('pedigree-svg-host')?.querySelector('svg'), 'heredograma-proteinsynthesis.png');
    });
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
    renderPedigreeFn = renderPedigree;
    renderPedigree();
  };

  // Cariótipo (Classificação de Denver com ideogramas SVG p/q, del(5p) + Meiose SVG)
  const mountKaryotypeLab = () => {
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
  };

  let researchMountPromise = null;
  let advGenMountPromise = null;
  let dogmaMountPromise = null;
  let dogmaCentralApi = null;
  let researchTabsBound = false;
  const syncInspectorContext = (target = $('view-workbench')?.dataset.activeLab || 'molecular') => {
    const bioWrap = $('wb-ins-biochem-wrap');
    const dogmaWrap = $('wb-ins-dogma-wrap');
    const labGuide = $('wb-ins-lab-guide');
    const labTitle = $('wb-ins-lab-title');
    const labBody = $('wb-ins-lab-body');
    const isMol = target === 'molecular';
    const isDogma = target === 'dogma';
    if (bioWrap) bioWrap.hidden = !isMol;
    if (dogmaWrap) dogmaWrap.hidden = !isDogma;
    if (labGuide) labGuide.hidden = isMol || isDogma;
    const meta = LAB_CONTEXT_GUIDES[target];
    if (meta && labTitle && labBody && !isMol && !isDogma) {
      labTitle.textContent = meta.title;
      labBody.textContent = meta.body;
    }
  };
  syncInspectorContextCb = syncInspectorContext;
  onStructuralRefreshCb = () => {
    proteinStructApi?.refresh();
    dogmaCentralApi?.refresh();
  };
  syncInspectorContext('molecular');

  const RESEARCH_STUDIO_LABS = new Set(['research', 'pedigree', 'crispr', 'mendel', 'popgen', 'karyotype']);
  const ensureLabMounted = (target) => {
    if (!target) return Promise.resolve();
    const firstMount = !mountedLabs.has(target);
    if (firstMount) {
      mountedLabs.add(target);
      hydrateLazyHost($(`lab-panel-${target}`));
      if (target === 'crispr') mountCrisprLab();
      else if (target === 'mendel') { mountMendelLab(); bindAccessibleTablist('#mendel-mode-tabs', '[data-mendel-tab]'); }
      else if (target === 'popgen') mountPopgenLab();
      else if (target === 'pedigree') mountPedigreeLab();
      else if (target === 'karyotype') mountKaryotypeLab();
    }
    if (target === 'dogma') {
      if (!dogmaMountPromise) {
        dogmaMountPromise = import('./dogma_central_studio.js').then(({ initDogmaCentralStudio }) => {
          dogmaCentralApi = initDogmaCentralStudio({
            getContext: () => ({
              analysis: state.currentAnalysis,
              wildAnalysis: state.wildAnalysis,
              wildDna: state.wildDna,
              activeRef: state.activeRef,
              customTitle: state.customTitle,
              title: state.customTitle || (state.activeRef ? `${state.activeRef.gene} — ${state.activeRef.title}` : (state.currentAnalysis?.header || ''))
            }),
            onOpenModal: async (which) => {
              if (!state.currentAnalysis?.dna) await loadCodingDemo();
              if (which === 'replication') $('wb-replication-btn')?.click();
              else if (which === 'transcription') $('wb-transcription-btn')?.click();
              else if (which === 'ribosome') $('wb-ribosome-btn')?.click();
              else if (which === 'structure') await openProteinStructureModal(1);
            }
          });
        });
      }
      return dogmaMountPromise.then(() => { dogmaCentralApi?.refresh(); });
    }
    if (RESEARCH_STUDIO_LABS.has(target)) {
      if (!researchMountPromise) {
        researchMountPromise = import('./research_studio.js').then(({ initResearchStudio }) => {
          researchStudioApi = initResearchStudio({
            getContext: () => {
              const isCodingInput = Boolean($('wb-coding-mode')?.checked);
              const rawIn = String($('wb-dna-input')?.value || '').replace(/^>.*$/gm, '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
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
        });
      }
      return researchMountPromise.then(() => {
        if (target === 'research' && !researchTabsBound) {
          researchTabsBound = true;
          bindAccessibleTablist('#research-mode-tabs', '[data-res-tab]');
        }
        researchStudioApi?.mountLab(target);
      });
    }
    if (target === 'regulation' || target === 'clinical') {
      if (!advGenMountPromise) {
        advGenMountPromise = import('./advanced_genomics_studio.js').then(({ initAdvancedGenomicsStudio }) => {
          advancedGenomicsApi = initAdvancedGenomicsStudio({ exportSvgAsPng });
        });
      }
      return advGenMountPromise.then(() => {
        advancedGenomicsApi?.mountLab(target);
        if (target === 'regulation') bindAccessibleTablist('#reg-mode-tabs', '[data-reg-tab]');
        if (target === 'clinical') bindAccessibleTablist('#clin-mode-tabs', '[data-clin-tab]');
      });
    }
    return Promise.resolve();
  };

  bindAccessibleTablist('#beta-lab-switcher', '[data-lab]');
  document.querySelectorAll('#beta-lab-switcher [data-lab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.lab;
      if (target !== 'dogma') dogmaCentralApi?.pause();
      const mountedP = ensureLabMounted(target);
      if ($('view-workbench')) $('view-workbench').dataset.activeLab = target;
      document.querySelectorAll('#beta-lab-switcher [data-lab]').forEach(b => b.classList.toggle('active', b === btn));
      ['molecular', 'dogma', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype', 'research', 'regulation', 'clinical'].forEach((id) => {
        const panel = $(`lab-panel-${id}`);
        if (panel) panel.hidden = id !== target;
      });
      const labsMore = $('wb-labs-more');
      if (labsMore && labsMore.contains(btn)) labsMore.open = true;
      syncInspectorContext(target);
      applyInspectorForLab(target);
      if (target === 'crispr' && $('wb-dna-input')?.value.trim() && !$('crispr-targets-list')?.children.length) {
        $('crispr-scan-btn')?.click();
      }
      if (target === 'research') {
        mountedP?.then(() => researchStudioApi?.refreshPcrAndSanger());
      }
    });
  });

  // Garante aria-hidden="true" em todos os ícones decorativos para leitores de tela
  document.querySelectorAll('i.fas, i.far, i.fab').forEach((ic) => ic.setAttribute('aria-hidden', 'true'));

  // Avaliação, Quiz Multi-Categoria, LMS & Hub Pedagógico (montagem sob demanda via dynamic import)
  let evalMountPromise = null;
  let evalStudioApi = null;
  let pedagogyApi = null;
  lazyHooks.evaluation = () => {
    if (evalMountPromise) return evalMountPromise;
    evalMountPromise = (async () => {
      hydrateLazyHost($('view-evaluation'));
      const [{ initEvaluationStudio }, { initPedagogyHub }] = await Promise.all([
        import('./evaluation_studio.js'),
        import('./pedagogy_studio.js')
      ]);
      const evalApi = initEvaluationStudio({
        setLayer,
        setMode,
        selectAtlasChapter,
        getSolvedQuizSet: () => atlasStudioApi?.getSolvedQuizSet(),
        exportMarkdownReport
      });
      evalStudioApi = evalApi;
      const caseReturnBanner = $('wb-case-return-banner');
      const caseReturnLabel = $('wb-case-return-label');
      $('wb-case-return-btn')?.addEventListener('click', async () => {
        if (caseReturnBanner) caseReturnBanner.hidden = true;
        await setMode('evaluation');
        pedagogyApi?.switchEvalTab('cases');
      });
      $('wb-case-return-close')?.addEventListener('click', () => {
        if (caseReturnBanner) caseReturnBanner.hidden = true;
      });
      pedagogyApi = initPedagogyHub({
        setMode,
        selectAtlasChapter,
        openLab: (labId) => document.querySelector(`#beta-lab-switcher [data-lab="${labId}"]`)?.click(),
        showCaseReturnBanner: (caseObj) => {
          if (!caseReturnBanner) return;
          if (caseReturnLabel && caseObj?.title) {
            caseReturnLabel.textContent = `Investigando: ${caseObj.title}`;
          }
          caseReturnBanner.hidden = false;
        },
        openQuizMistakes: () => {
          pedagogyApi?.switchEvalTab('core');
          evalApi.startMistakesReview?.();
        },
        openAtlasFlashcards: async () => {
          await setMode('atlas');
          const btn = $('atlas-flashcard-toggle');
          if (btn && btn.getAttribute('aria-pressed') !== 'true') btn.click();
        },
        getDocenteItems: evalApi.getDocenteItems,
        getCurrentQuizItem: evalApi.getCurrentQuizItem,
        downloadBlob,
        showToast: showBetaToast
      });
      stopMockTimerHook = pedagogyApi?.stopMockTimer || null;
      bindAccessibleTablist('#eval-hub-tabs', '[data-eval-tab]');
    })();
    return evalMountPromise;
  };

  // Paleta de Busca Rápida (Ctrl+K) + Atalhos de Teclado Exploratórios (1–4 no Quiz, Ctrl+Z Undo)
  const searchDialog = $('search-dialog');
  const searchInput = $('search-input');
  const searchResults = $('search-results');
  let cachedSearchItems = null;
  let cachedSearchRefLen = -1;
  const buildSearchIndex = () => {
    const disList = state.diseases.length ? state.diseases : FALLBACK_DISEASES;
    if (cachedSearchItems && cachedSearchRefLen === disList.length) return cachedSearchItems;
    cachedSearchRefLen = disList.length;
    const items = [];
    ATLAS_CHAPTER_ORDER.forEach((ch) => {
      const m = ATLAS_CHAPTER_META[ch];
      items.push({ kind: 'Capítulo', title: m.tag, sub: m.hint, act: async () => { await setMode('atlas'); await selectAtlasChapter(ch); } });
      (ATLAS_GLOSSARY[ch] || []).forEach((g) => {
        items.push({ kind: `Glossário · ${m.tag}`, title: g.term, sub: g.def, act: async () => { await setMode('atlas'); await selectAtlasChapter(ch); $('atlas-glossary-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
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
      },
      {
        kind: 'Simulador',
        title: 'Estrutura Proteica (1ª, 2ª, 3ª e 4ª)',
        sub: 'Ligação peptídica, α-hélice/folha-β (Chou-Fasman), dobramento 3D, pontes S–S, desnaturação e HbS',
        act: async () => {
          setMode('workbench');
          document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
          await openProteinStructureModal(1);
        }
      }
    );
    [['molecular', 'Bancada: Síntese & ORFs'], ['dogma', 'Dogma Central: Visão Contínua'], ['crispr', 'Lab: CRISPR-Cas9 / Base Editing'], ['mendel', 'Lab: Genética Mendeliana & 3 Pontos'], ['popgen', 'Lab: Populações & Bulmer'], ['pedigree', 'Lab: Heredogramas SVG, Bayes & Construtor NSGC'], ['karyotype', 'Lab: Cariótipo (Denver)'], ['research', 'Lab: Diagnóstico Molecular (PCR · Gel · Sanger · qPCR · ACMG · Smith-Waterman)'], ['regulation', 'Lab: Operons lac/trp, Reparo PARPi, Epigenética & NMD'], ['clinical', 'Lab: Farmacogenética CPIC, Mini-NGS/VCF & Trincas']].forEach(([id, lbl]) => {
      items.push({ kind: 'Laboratório', title: lbl, sub: 'Abrir na Bancada & Estúdio', act: () => { setMode('workbench'); document.querySelector(`#beta-lab-switcher [data-lab="${id}"]`)?.click(); } });
    });
    items.push({ kind: 'Laboratório', title: 'Construtor Interativo de Heredogramas (NSGC)', sub: 'Editor NSGC em Heredogramas & Bayes', act: async () => { setMode('workbench'); document.querySelector('#beta-lab-switcher [data-lab="pedigree"]')?.click(); await ensureLabMounted('pedigree'); document.querySelector('#pedigree-mode-tabs [data-ped-tab="nsgc"]')?.click(); } });
    [['enem', 'Simulado ENEM Cronometrado'], ['cases', 'Casos Clínicos Multi-Etapa'], ['bncc', 'Roteiros de Aula BNCC (50 min)'], ['progress', 'Meu Progresso & Maestria'], ['docente', 'Gerador de Listas A4 & LMS (Docente)']].forEach(([tab, lbl]) => {
      items.push({ kind: 'Pedagogia', title: lbl, sub: 'Central de Avaliação & LMS', act: async () => { await setMode('evaluation'); pedagogyApi?.switchEvalTab(tab); } });
    });
    disList.forEach((d) => {
      items.push({ kind: 'Referência DNA', title: `${d.gene} · ${d.title}`, sub: d.variant, act: () => { state.activeRef = d; state.wildDna = d.wildDna; $('wb-dna-input').value = d.mutDna; lastObservedDna = d.mutDna; setMode('workbench'); document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click(); refreshWorkbench(); } });
    });
    cachedSearchItems = items;
    return cachedSearchItems;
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
  $('wb-mobile-search-btn')?.addEventListener('click', openSearch);
  $('search-close-btn')?.addEventListener('click', () => searchDialog?.close());
  searchInput?.addEventListener('input', () => renderSearch(searchInput.value));

  const settingsModalApi = initSettingsModal({
    hydrateLazyHost,
    applyTheme,
    applyColorblindMode,
    applyReduceMotion,
    applyProjectorMode,
    applyAnswerCurtain,
    setLayer,
    reactivateBasicTour: () => {
      setPref('proteinSynthesis.basicTourDismissed', '0');
      tourClosedSession = false;
      syncBasicTourCard(document.body.getAttribute('data-layer'));
    },
    applyInspectorMode: (mode) => {
      inspectorMode = mode === 'always_open' ? 'always_open' : 'auto';
      setPref('proteinSynthesis.inspectorMode', inspectorMode);
      applyInspectorForLab();
    },
    applyCodingMode: (isCoding) => {
      const cb = $('wb-coding-mode');
      if (cb && cb.checked !== isCoding) {
        cb.checked = isCoding;
        cb.dispatchEvent(new Event('change'));
      }
    },
    applyGeneticCode: (code) => {
      const sel = $('wb-genetic-code');
      if (sel && sel.value !== code) {
        sel.value = code;
        sel.dispatchEvent(new Event('change'));
      }
    },
    downloadBlob,
    showToast: showBetaToast,
    onClearProgress: async () => {
      missionsDone.clear();
      setPref('proteinSynthesis.missionsDone', '[]');
      setPref('proteinSynthesis.quizMistakes', '[]');
      setPref('proteinSynthesis.casesCompleted', '[]');
      setPref('proteinSynthesis.mockHistory', '[]');
      setPref('proteinSynthesis.atlasQuizDone', '[]');
      setPref('proteinSynthesis.betaQuizBest', '0');
      syncMissionsUI();
      await Promise.all([
        saveMastery({ bestScore: 0, axisStats: {}, atlasSolved: [] }),
        saveFlashcardsSrs({})
      ]);
      const [snaps, notes] = await Promise.all([listRecords('snapshots'), listRecords('notebook')]);
      await Promise.all([
        ...(snaps || []).map(s => s?.id !== undefined ? deleteRecord('snapshots', s.id) : Promise.resolve()),
        ...(notes || []).map(n => n?.id !== undefined ? deleteRecord('notebook', n.id) : Promise.resolve())
      ]);
      await Promise.all([renderSnapshots(), renderNotebook()]);
      pedagogyApi?.renderProgressDashboard?.();
    }
  });
  $('wb-mobile-settings-btn')?.addEventListener('click', () => settingsModalApi?.openModal());

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
      return;
    }
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if (document.querySelector('dialog[open]')) return;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      applyProjectorMode(!document.body.classList.contains('projector-mode'));
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'r') {
      if (document.body.classList.contains('projector-mode') || !$('view-evaluation')?.hidden || !$('view-atlas')?.hidden) {
        e.preventDefault();
        applyAnswerCurtain(!document.body.classList.contains('projector-curtain'));
        return;
      }
    }
    if (!$('view-evaluation')?.hidden && !$('eval-tab-core')?.hidden && ['1', '2', '3', '4'].includes(e.key)) {
      const opt = $('eval-options')?.querySelectorAll('.eval-opt-btn')[Number(e.key) - 1];
      opt?.click();
    }
  });

  // Acessibilidade TTS (Web Speech pt-BR) nos 3 simuladores moleculares (usando controller centralizado + normalização pt-BR)
  const ttsPairs = [
    ['ribo-tts-btn', 'ribosome-dialog', () => $('ribo-status')?.textContent || $('ribo-title')?.textContent],
    ['tx-tts-btn', 'transcription-dialog', () => $('tx-status')?.textContent || $('tx-title')?.textContent],
    ['repl-tts-btn', 'replication-dialog', () => $('repl-status')?.textContent || $('repl-title')?.textContent]
  ];
  ttsPairs.forEach(([btnId, dlgId, getFn]) => {
    bindTtsButton($(btnId), getFn, '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir');
    $(dlgId)?.addEventListener('close', cancelAllTts);
  });

  // Deep-Links completos (?mode=&lab=&layer=&ch=&blind=1)
  const dl = new URLSearchParams(window.location.search);
  const dlLayer = dl.get('layer');
  if (['basic', 'intermediate', 'advanced'].includes(dlLayer)) setLayer(dlLayer);
  const dlMode = dl.get('mode');
  if (['atlas', 'workbench', 'evaluation'].includes(dlMode)) await setMode(dlMode);
  const dlCh = dl.get('ch');
  if (dlCh && ATLAS_CHAPTER_META[dlCh]) {
    if (!dlMode) await setMode('atlas');
    await selectAtlasChapter(dlCh);
  }
  const dlLab = dl.get('lab');
  if (dlLab && ['molecular', 'dogma', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype', 'research', 'regulation', 'clinical'].includes(dlLab)) {
    if (!dlMode) setMode('workbench');
    document.querySelector(`#beta-lab-switcher [data-lab="${dlLab}"]`)?.click();
    await ensureLabMounted(dlLab);
    const dlTab = dl.get('tab');
    if (dlLab === 'pedigree' && dlTab === 'nsgc') {
      document.querySelector('#pedigree-mode-tabs [data-ped-tab="nsgc"]')?.click();
    }
  }
  if (dl.get('blind') === '1' && $('pedigree-blind-mode')) {
    $('pedigree-blind-mode').checked = true;
    $('pedigree-blind-mode').dispatchEvent(new Event('change'));
  }

  const initGlossaryTooltips = () => {
    const tip = $('beta-glossary-tip');
    if (!tip) return;
    const BASIC_GLOSSARY = {
      dna_template: { title: 'Fita Molde de DNA (3′→5′)', def: 'Lida pela RNA Polimerase de 3′ para 5′ para fabricar o RNAm complementar (A→U, T→A, C→G, G→C).' },
      mrna: { title: 'RNA Mensageiro (5′→3′)', def: 'Mensageiro que leva a receita do gene do núcleo até os ribossomos no citoplasma, onde cada trinca é um códon.' },
      polypeptide: { title: 'Cadeia Polipeptídica (Proteína)', def: 'Sequência de aminoácidos unidos por ligações peptídicas que se dobra em 3D para executar uma função celular.' },
      polarity: { title: 'Direção das Pontas (5′ e 3′)', def: 'Indica o sentido químico da fita: 5′ começa no fosfato e 3′ termina na hidroxila livre onde novos nucleotídeos entram.' },
      protein_dir: { title: 'Sentido da Proteína (N→C)', def: 'A tradução começa sempre na ponta Amino-terminal (N) com Metionina e termina na ponta Carboxi-terminal (C).' },
      codon: { title: 'Códon (Trinca do RNAm)', def: 'Grupo de 3 bases seguidas do RNAm que especifica 1 aminoácido ou sinal de parada (UAA, UAG, UGA).' },
      orf: { title: 'Quadro Aberto de Leitura (ORF)', def: 'Trecho codificante que vai do códon de início AUG até o primeiro códon STOP sem interrupções no mesmo quadro.' },
      hbs: { title: 'Variante HbS (Anemia Falciforme)', def: 'Troca pontual A→T (p.Glu7Val) na beta-globina que cria placa apolar externa e polimeriza em fibras sob baixo O₂.' },
      exon: { title: 'Éxon (Trecho Mantido)', def: 'Região codificante ou reguladora preservada após o splicing para compor o RNAm maduro.' },
      intron: { title: 'Íntron (Trecho Recortado)', def: 'Segmento não codificante removido do pré-RNAm pelo spliceossomo em forma de laço (lariat).' },
      trna: { title: 'RNA Transportador (tRNA)', def: 'Adaptador molecular em L: traz o anticódon na base para parear ao códon e carrega o aminoácido correspondente no topo 3′.' }
    };
    const atlasLookup = new Map();
    Object.values(ATLAS_GLOSSARY || {}).forEach((arr) => {
      (arr || []).forEach((g) => {
        if (g?.term) atlasLookup.set(g.term.toLowerCase(), { title: g.term, def: g.def });
      });
    });
    let activeEl = null;
    let pinnedEl = null;
    const hideTip = () => {
      pinnedEl = null;
      if (activeEl) {
        if (activeEl.getAttribute('aria-describedby') === 'beta-glossary-tip') {
          activeEl.removeAttribute('aria-describedby');
        }
        activeEl = null;
      }
      tip.hidden = true;
    };
    const showTip = (el) => {
      const key = el?.dataset?.glossary;
      if (!key) return;
      const norm = key.toLowerCase();
      const entry = BASIC_GLOSSARY[norm] || atlasLookup.get(norm);
      if (!entry) return;
      if (activeEl && activeEl !== el && activeEl.getAttribute('aria-describedby') === 'beta-glossary-tip') {
        activeEl.removeAttribute('aria-describedby');
      }
      activeEl = el;
      el.setAttribute('aria-describedby', 'beta-glossary-tip');
      tip.textContent = '';
      const strong = document.createElement('strong');
      strong.textContent = entry.title;
      const body = document.createElement('span');
      body.textContent = entry.def;
      tip.append(strong, body);
      tip.hidden = false;
      const rect = el.getBoundingClientRect();
      const tipRect = tip.getBoundingClientRect();
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const left = Math.max(10, Math.min(vw - tipRect.width - 10, rect.left + (rect.width - tipRect.width) / 2));
      const below = rect.bottom + 8 + tipRect.height <= vh - 10;
      const top = below ? rect.bottom + 8 : Math.max(10, rect.top - tipRect.height - 8);
      tip.style.left = `${Math.round(left)}px`;
      tip.style.top = `${Math.round(top)}px`;
    };
    document.addEventListener('mouseover', (e) => {
      const target = e.target.closest?.('[data-glossary]');
      if (target) showTip(target);
    });
    document.addEventListener('mouseout', (e) => {
      const target = e.target.closest?.('[data-glossary]');
      if (target && target === activeEl && target !== pinnedEl && (!e.relatedTarget || !target.contains(e.relatedTarget))) {
        hideTip();
      }
    });
    document.addEventListener('focusin', (e) => {
      const target = e.target.closest?.('[data-glossary]');
      if (target) showTip(target);
    });
    document.addEventListener('focusout', (e) => {
      const target = e.target.closest?.('[data-glossary]');
      if (target && target === activeEl && target !== pinnedEl) hideTip();
    });
    document.addEventListener('click', (e) => {
      const target = e.target.closest?.('[data-glossary]');
      if (target) {
        if (pinnedEl === target && !tip.hidden) hideTip();
        else {
          pinnedEl = target;
          showTip(target);
        }
      } else if (activeEl) {
        hideTip();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !tip.hidden) hideTip();
    });
  };
  initGlossaryTooltips();

  onLayerChangeCb = (layer) => {
    refreshWorkbench();
    renderPedigreeFn?.();
    proteinStructApi?.refresh();
    dogmaCentralApi?.refresh();
    evalStudioApi?.syncLayer?.(layer);
  };

  const savedInitialMode = getPref('proteinSynthesis.betaMode', 'workbench');
  if (savedInitialMode === 'atlas' && !dlMode && !dlLab) await lazyHooks.atlas?.();
  else if (savedInitialMode === 'evaluation' && !dlMode && !dlLab) await lazyHooks.evaluation?.();

  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('/sw.js').catch(() => { });
  }
}

document.addEventListener('DOMContentLoaded', init);
