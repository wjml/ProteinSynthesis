/**
 * assets/js/beta/workbench/molecular_tracks.js
 * Renderizadores puros das trilhas moleculares da Bancada (DNA Duplex, RNAm,
 * perfil de hidropatia Kyte-Doolittle SVG e classificação de mutações).
 */

import { $ } from '../core/dom_utils.js';
import { alignNeedlemanWunsch, GENETIC_CODES } from '../bio.js';

export const NT_COL_W = 22;
export const NT_BASE_GAP = 3;
export const NT_CODON_GAP = 9;
let lensBusWired = false;

export function makeBaseShape(base, posClass, isMut = false) {
  const wrap = document.createElement('span');
  wrap.className = `nt-wrap${isMut ? ' is-mut' : ''}`;
  const el = document.createElement('span');
  el.className = `nt-shape ${posClass} nt-${base} bg-${base}`;
  el.textContent = base;
  wrap.appendChild(el);
  return wrap;
}

export function getActiveOrfMeta(analysis, frame) {
  if (!analysis || !analysis.orfs || !frame) return null;
  return analysis.orfs.find(o => o.frame === frame) || null;
}

export function resolveEffectiveOrf(analysis, selectedFrame = null, translationMode = 'ribosomal', isAdv = false) {
  if (!analysis) return null;
  if (isAdv && selectedFrame) {
    return getActiveOrfMeta(analysis, selectedFrame);
  }
  if (translationMode === 'fragment') return null;
  const fwdOrfs = (analysis.orfs || []).filter(o => o && !o.isReverse && o.hasOrf);
  if (fwdOrfs.length) {
    const start0 = fwdOrfs.find(o => o.fwdStart === 0);
    if (start0) return start0;
    const earliest = fwdOrfs.reduce((best, cur) => (cur.fwdStart < best.fwdStart ? cur : best), fwdOrfs[0]);
    return { ...earliest, autoDetected: true };
  }
  return {
    frame: '+1',
    offset: 0,
    isReverse: false,
    hasOrf: false,
    protein: [],
    fwdStart: 0,
    fwdEnd: 0,
    autoDetected: true,
    noStartCodon: true
  };
}

export function sliceWindowProtein(activeProtein, orfMeta, winStart, winEnd, isWindowed) {
  if (!isWindowed) return activeProtein;
  if (!orfMeta || !orfMeta.hasOrf) {
    return activeProtein.slice(Math.floor(winStart / 3), Math.ceil(winEnd / 3));
  }
  return activeProtein.filter((aa) => {
    const idx = Math.max(0, (aa.position || 1) - 1);
    if (orfMeta.isReverse) {
      const cEnd = orfMeta.fwdEnd - idx * 3;
      const cStart = cEnd - 3;
      return cEnd > winStart && cStart < winEnd;
    }
    const cStart = orfMeta.fwdStart + idx * 3;
    const cEnd = cStart + 3;
    return cEnd > winStart && cStart < winEnd;
  });
}

export function isCodonBoundary(i, len, orfMeta, baseOffset = 0, fullLen = len) {
  if (i >= len - 1) return false;
  const absIdx = baseOffset + i;
  const totalLen = Math.max(fullLen, baseOffset + len);
  if (!orfMeta) return (absIdx + 1) % 3 === 0;
  const offset = orfMeta.offset || 0;
  if (orfMeta.isReverse) {
    const revIdx = totalLen - 1 - absIdx;
    return revIdx >= offset && (revIdx - offset) % 3 === 0;
  }
  return (offset > 0 && absIdx === offset - 1) || (absIdx >= offset && (absIdx - offset + 1) % 3 === 0);
}

export function getOrfCodonIndex(absIdx, orfMeta = null) {
  if (!orfMeta) return Math.floor(absIdx / 3);
  if (!orfMeta.hasOrf || absIdx < orfMeta.fwdStart || absIdx >= orfMeta.fwdEnd) return -1;
  if (orfMeta.isReverse) {
    return Math.floor((orfMeta.fwdEnd - 1 - absIdx) / 3);
  }
  return Math.floor((absIdx - orfMeta.fwdStart) / 3);
}

export function buildNonCodingSpacerCard({
  ntCount,
  widthPx,
  role = 'trail_incomplete',
  frame = '+1',
  startCodon = 'AUG',
  offset = 0
} = {}) {
  const card = document.createElement('div');
  card.className = 'aa-card aa-incomplete';
  const w = Math.max(NT_COL_W, Math.round(widthPx || NT_COL_W));
  card.style.width = `${w}px`;
  card.style.flex = `0 0 ${w}px`;
  card.dataset.spacerRole = role;

  const isLead = role.startsWith('lead_');
  const main = document.createElement('span');
  main.className = 'mono aa-inc-main';

  let subText = '';
  let tip = '';
  if (role === 'lead_fs') {
    main.textContent = `${ntCount}nt`;
    if (w >= 46) subText = 'FS';
    tip = `Deslocamento de quadro (${frame}): ${ntCount} nt inicial(is) fora da fase de leitura — não forma códon traduzido.`;
  } else if (role === 'lead_utr5') {
    main.textContent = w >= 68 ? "5'-UTR" : `${ntCount}nt`;
    subText = w >= 68 ? (offset > 0 ? `${ntCount}nt · ${frame}` : `${ntCount}nt`) : '';
    tip = `Região 5'-UTR / pré-início (${ntCount} nt antes do códon de iniciação ${startCodon} no quadro ${frame}; sem tradução ribossomal).`;
  } else if (role === 'lead_utr3_rev') {
    main.textContent = (ntCount >= 3 && w >= 68) ? "3'-UTR" : `${ntCount}nt`;
    subText = (ntCount >= 3 && w >= 68) ? `${ntCount}nt` : (w >= 46 ? "3'" : '');
    tip = `Região 3'-UTR / pós-ORF reverso (${ntCount} nt fora do quadro ${frame}).`;
  } else if (role === 'trail_utr5_rev') {
    main.textContent = (ntCount >= 3 && w >= 68) ? "5'-UTR" : `${ntCount}nt`;
    subText = (ntCount >= 3 && w >= 68) ? `${ntCount}nt` : (w >= 46 ? "5'" : '');
    tip = `Região 5'-UTR / deslocamento de quadro reverso (${ntCount} nt antes do início no quadro ${frame}).`;
  } else if (role === 'trail_utr3') {
    main.textContent = (ntCount >= 3 && w >= 68) ? "3'-UTR" : `${ntCount}nt`;
    subText = (ntCount >= 3 && w >= 68) ? `${ntCount}nt` : '';
    tip = `Região 3'-UTR / pós-STOP (${ntCount} nt após o códon de parada no quadro ${frame}; não traduzido).`;
  } else {
    main.textContent = `${ntCount}nt`;
    tip = `Trinca incompleta ao final (${ntCount} nt): faltam ${3 - (ntCount % 3 || 3)} base(s) para completar um códon.`;
  }

  card.title = tip;
  card.setAttribute('aria-label', tip);
  card.appendChild(main);
  if (subText) {
    const sub = document.createElement('span');
    sub.className = 'aa-inc-sub mono';
    sub.textContent = subText;
    card.appendChild(sub);
  }
  if (isLead) card.classList.add('aa-lead-spacer');
  return card;
}

export function buildNoStartCodonNotice({ startLabel = 'AUG', frame = '+1', onSwitchFragment } = {}) {
  const wrap = document.createElement('span');
  wrap.className = 'empty-track-msg wb-no-start-msg';
  const txt = document.createElement('span');
  txt.textContent = `Sem códon de início (${startLabel}) no quadro ${frame} — tradução ribossomal não iniciada. `;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'beta-btn-mini';
  btn.id = 'wb-switch-fragment-btn';
  btn.textContent = 'Ler como fragmento (sem AUG)';
  btn.addEventListener('click', () => onSwitchFragment?.());
  wrap.append(txt, btn);
  return wrap;
}

export function computePrefixPx(startIdx, len, orfMeta, baseOffset = 0, fullLen = len) {
  let px = 0;
  for (let i = 0; i < startIdx; i++) {
    px += isCodonBoundary(i, len, orfMeta, baseOffset, fullLen) ? (NT_COL_W + NT_CODON_GAP) : (NT_COL_W + NT_BASE_GAP);
  }
  return px;
}

function buildIndelDiffSet(compareSeq, dna) {
  if (!compareSeq || compareSeq.length === dna.length) return null;
  const aln = alignNeedlemanWunsch(compareSeq, dna);
  const diffSet = new Set();
  let bIdx = 0;
  for (let k = 0; k < aln.alignedB.length; k++) {
    const aCh = aln.alignedA[k];
    const bCh = aln.alignedB[k];
    if (bCh === '-') {
      // Marca a base imediatamente adjacente à deleção sem pintar toda a fita a jusante
      if (bIdx < dna.length) diffSet.add(bIdx);
      else if (bIdx > 0) diffSet.add(bIdx - 1);
    } else {
      if (aCh !== bCh) diffSet.add(bIdx);
      bIdx++;
    }
  }
  return diffSet;
}

export function renderDuplexDna(container, dna, compDna, compareSeq = '', orfMeta = null, baseOffset = 0, fullLen = dna.length) {
  if (!lensBusWired && typeof document !== 'undefined') {
    lensBusWired = true;
    import('../linked_lens_bus.js').then((m) => m.initLinkedLensBus?.()).catch(() => {});
  }
  container.textContent = '';
  const hasOrf = orfMeta && orfMeta.hasOrf;
  const diffSet = buildIndelDiffSet(compareSeq, dna);
  for (let i = 0; i < dna.length; i++) {
    const absIdx = baseOffset + i;
    const col = document.createElement('div');
    const isCodonEnd = isCodonBoundary(i, dna.length, orfMeta, baseOffset, fullLen);
    const outOfOrf = hasOrf && (absIdx < orfMeta.fwdStart || absIdx >= orfMeta.fwdEnd);
    col.className = `bp-col has-phosphate-top has-phosphate-bottom${isCodonEnd ? ' codon-end' : ''}${outOfOrf ? ' out-of-orf' : ''}`;
    const cIdx = getOrfCodonIndex(absIdx, orfMeta);
    if (cIdx >= 0) col.dataset.codonIdx = String(cIdx);

    const bTop = dna[i];
    const bBot = compDna[i] || '';
    const isDiff = diffSet ? diffSet.has(i) : Boolean(compareSeq && compareSeq[i] && compareSeq[i] !== bTop);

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
    hb.className = 'hbond-dots is-basic-subtle';
    const bondCount = (bTop === 'G' || bTop === 'C') ? 3 : 2;
    for (let d = 0; d < bondCount; d++) {
      hb.appendChild(document.createElement('span'));
    }
    col.appendChild(hb);

    const botShape = makeBaseShape(bBot, 'nt-bottom', isDiff);
    botShape.classList.add('is-basic-subtle');
    col.appendChild(botShape);

    container.appendChild(col);
  }
}

export function renderDiffTrack(diffEl, wildDna, visDna, orfMeta, winStart, fullLen, isWindowed) {
  if (!diffEl) return;
  diffEl.textContent = '';
  if (!wildDna) {
    diffEl.textContent = 'Comparação com Wild-Type desativada.';
    return;
  }
  const aln = alignNeedlemanWunsch(
    isWindowed ? wildDna.slice(winStart, winStart + visDna.length) : wildDna,
    visDna
  );
  const len = aln.alignedA.length;
  let bPos = winStart;
  for (let i = 0; i < len; i++) {
    const aCh = aln.alignedA[i];
    const bCh = aln.alignedB[i];
    const col = document.createElement('div');
    const relPos = bPos - winStart;
    const isCodonEnd = bCh !== '-' && isCodonBoundary(relPos, visDna.length, orfMeta, winStart, fullLen);
    col.className = `bp-col${isCodonEnd ? ' codon-end' : ''}`;
    if (bCh !== '-') {
      const diffCIdx = getOrfCodonIndex(bPos, orfMeta);
      if (diffCIdx >= 0) col.dataset.codonIdx = String(diffCIdx);
    }
    const span = document.createElement('span');
    const same = aCh === bCh && aCh !== '-';
    span.className = `nt-chip ${same ? '' : 'nt-mut'}`;
    span.textContent = same ? '·' : (bCh === '-' ? '−' : bCh);
    span.title = same ? `Pos ${bPos + 1}: idêntico (${aCh})` : `WT ${aCh} → Atual ${bCh}`;
    col.appendChild(span);
    diffEl.appendChild(col);
    if (bCh !== '-') bPos++;
  }
}

export function renderMrnaTrack(container, dna, compDna, mrna, orfMeta = null, stopCodons = new Set(['UAA', 'UAG', 'UGA']), baseOffset = 0, fullLen = dna.length) {
  container.textContent = '';
  const isRev = Boolean(orfMeta && orfMeta.isReverse);
  const compToRna = { A: 'U', T: 'A', C: 'G', G: 'C' };
  const displaySeq = isRev ? compDna.split('').map(b => compToRna[b] || '').join('') : mrna;
  const hasOrf = orfMeta && orfMeta.hasOrf;
  const offset = orfMeta ? (orfMeta.offset || 0) : 0;
  const totalLen = Math.max(fullLen, baseOffset + displaySeq.length);

  for (let i = 0; i < displaySeq.length; i++) {
    const absIdx = baseOffset + i;
    const col = document.createElement('div');
    const isCodonEnd = isCodonBoundary(i, displaySeq.length, orfMeta, baseOffset, totalLen);
    const outOfOrf = hasOrf && (absIdx < orfMeta.fwdStart || absIdx >= orfMeta.fwdEnd);
    const cIdx = getOrfCodonIndex(absIdx, orfMeta);
    if (cIdx >= 0) col.dataset.codonIdx = String(cIdx);

    let isStop = false;
    if (!outOfOrf) {
      if (!isRev) {
        const framePos = absIdx - offset;
        const codonStartAbs = framePos >= 0 ? absIdx - (framePos % 3) : -1;
        const codonStart = codonStartAbs - baseOffset;
        const triplet = codonStart >= 0 && codonStart + 2 < displaySeq.length ? displaySeq.slice(codonStart, codonStart + 3) : '';
        isStop = stopCodons.has(triplet);
      } else {
        const revIdx = totalLen - 1 - absIdx;
        const framePos = revIdx - offset;
        if (framePos >= 0) {
          const revTripletEndAbs = totalLen - 1 - (revIdx - (framePos % 3));
          const revTripletEnd = revTripletEndAbs - baseOffset;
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

export function applyHydroWindow(arr, winSize = 1) {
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

export function renderHydropathyChart(profile, wildProfile = null, options = {}) {
  const { leadPx = 0, isReverse = false, isSameAsWt = false, hasStop = false, minTotalW = 0, codonOffset = 0 } = options;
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

  const labelStride = orderedProfile.length > 26 ? 3 : (orderedProfile.length > 14 ? 2 : 1);
  pts.forEach((p, idx) => {
    const c = document.createElementNS(svgNS, 'circle');
    c.setAttribute('class', 'hydro-pt');
    c.setAttribute('data-codon-idx', String(Math.max(0, (p.pos || 1) - 1)));
    c.setAttribute('cx', p.x.toFixed(1));
    c.setAttribute('cy', p.y.toFixed(1));
    c.setAttribute('r', '4');
    c.setAttribute('fill', p.kd >= 0 ? 'var(--chem-apolar)' : 'var(--chem-polar)');
    const title = document.createElementNS(svgNS, 'title');
    title.textContent = winSize > 1
      ? `${p.pos} · ${p.abbr}: média(w=${winSize}) ${p.kd} (resíduo: ${p.rawKd})`
      : `${p.pos} · ${p.abbr}: ${p.kd}`;
    c.appendChild(title);
    svg.appendChild(c);

    const prevKd = idx > 0 ? pts[idx - 1].kd : p.kd;
    const nextKd = idx < pts.length - 1 ? pts[idx + 1].kd : p.kd;
    const isExtremum = (p.kd >= prevKd && p.kd > nextKd) || (p.kd <= prevKd && p.kd < nextKd);
    const showLabel = p.x >= 28 && (labelStride === 1 || idx % labelStride === 0 || isExtremum || idx === pts.length - 1);
    if (showLabel) {
      const lbl = document.createElementNS(svgNS, 'text');
      const ly = Math.max(13, Math.min(H - 6, p.kd >= 0 ? p.y - 9 : p.y + 15));
      lbl.setAttribute('x', p.x.toFixed(1));
      lbl.setAttribute('y', ly.toFixed(1));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('font-size', '9.5');
      lbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
      lbl.setAttribute('fill', 'currentColor');
      lbl.setAttribute('fill-opacity', '0.82');
      lbl.setAttribute('stroke', 'var(--bg)');
      lbl.setAttribute('stroke-width', '3.5');
      lbl.setAttribute('paint-order', 'stroke');
      lbl.textContent = (p.kd > 0 ? '+' : '') + p.kd.toFixed(1);
      svg.appendChild(lbl);
    }
  });

  if (hasStop) {
    const stopX = isReverse
      ? Math.max(28, leadPx - colW / 2 - gap)
      : (leadPx + orderedProfile.length * (colW + gap) + colW / 2);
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

export function classifyMutation(wild, cur) {
  if (!wild || !cur || wild.dna === cur.dna) {
    return { label: 'Referência (Wild-Type)', isMut: false };
  }
  const wStart = String(wild.mrna || '').slice(0, 3);
  const cStart = String(cur.mrna || '').slice(0, 3);
  const activeStarts = GENETIC_CODES[cur.geneticCode || 'standard']?.starts || GENETIC_CODES.standard.starts;
  if (wStart === 'AUG' && cStart.length === 3 && !activeStarts.has(cStart)) {
    return { label: 'Perda de Início (Start-loss · p.Met1?)', isMut: true };
  }
  const deltaNt = cur.dna.length - wild.dna.length;
  if (deltaNt !== 0) {
    if (Math.abs(deltaNt) % 3 === 0) {
      const aaCount = Math.abs(deltaNt) / 3;
      const kind = deltaNt < 0 ? 'Deleção' : 'Inserção';
      const expectedLen = wild.protein.length + (deltaNt / 3);
      if (cur.protein.length < expectedLen) {
        return { label: `${kind} In-frame (${deltaNt > 0 ? '+' : ''}${deltaNt} nt) · Nonsense / Stop Prematuro`, isMut: true };
      }
      if (cur.protein.length > expectedLen) {
        return { label: `${kind} In-frame (${deltaNt > 0 ? '+' : ''}${deltaNt} nt) · Stoploss`, isMut: true };
      }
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
