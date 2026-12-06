/**
 * assets/js/beta/visuals_mol.js
 * Visualizações gráficas e animações didáticas da Bancada Molecular (Bloco 1):
 * - Modal Estrutural 2D dos Aminoácidos (PNGs + propriedades bioquímicas)
 * - Gráfico SVG de Composição Química da Proteína (Inspector Direito)
 * - Ribossomo em Ação (sítios E/P/A, tRNA + anticódon, cadeia nascente)
 * - Replicação Semiconservativa (Helicase, fita líder, fragmentos de Okazaki e DNA Ligase)
 */

import { CODONS } from './bio.js';

import {
  computeReplicationStepLimits,
  sampleRibbonAt,
  findMismatchBase,
  buildMolecularPopoverInfo
} from './replication_engine.js';

import {
  RIBO_MODELS,
  getReleaseFactorFor,
  analyzeWobblePair,
  buildRibosomePopoverInfo,
  RIBO_CHECKPOINTS
} from './dogma_engine.js';

export { computeReplicationStepLimits };

const SVG_NS = 'http://www.w3.org/2000/svg';

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
};

export const AA_DETAILS = {
  ALA: { pka: '—', note: 'Cadeia lateral metil compacta; comum em α-hélices e núcleos hidrofóbicos.' },
  ARG: { pka: '12.48', note: 'Grupo guanidínio positivamente carregado em pH fisiológico; forma pontes salinas.' },
  ASN: { pka: '—', note: 'Amida polar neutra; sítio frequente de N-glicosilação em proteínas secretadas.' },
  ASP: { pka: '3.65', note: 'Ácido carboxílico desprotonado (-1 em pH 7.4); atua em sítios catalíticos e ligação a Ca²⁺/Mg²⁺.' },
  CYS: { pka: '8.18', note: 'Grupo tiol (-SH) capaz de formar pontes dissulfeto (-S–S-) covalentes estabilizadoras.' },
  GLN: { pka: '—', note: 'Amida polar neutra; doadora e aceptora de ligações de hidrogênio na superfície proteica.' },
  GLU: { pka: '4.25', note: 'Ácido carboxílico negativo em pH 7.4; na HbA mantém solubilidade (trocado por Val na HbS).' },
  GLY: { pka: '—', note: 'Único aminoácido aquiral (cadeia H); confere alta flexibilidade a dobras β (loops).' },
  HIS: { pka: '6.00', note: 'Anel imidazol com pKa próximo ao pH fisiológico; atua como tampão e coordenador de heme.' },
  ILE: { pka: '—', note: 'Cadeia alifática ramificada altamente hidrofóbica (KD +4.5); estabiliza o núcleo proteico.' },
  LEU: { pka: '—', note: 'Resíduo hidrofóbico abundante em zíperes de leucina e domínios transmembrana.' },
  LYS: { pka: '10.53', note: 'Amina primária positiva (+1 em pH 7.4); alvo de acetilação/metilação em histonas.' },
  MET: { pka: '—', note: 'Resíduo iniciador universal (códon AUG) com tioéter apolar.' },
  PHE: { pka: '—', note: 'Anel benzênico aromático hidrofóbico; absorve UV próximo a 257 nm.' },
  PRO: { pka: '—', note: 'Cadeia cíclica rígida (iminoácido); interrompe α-hélices e favorece voltas β.' },
  SER: { pka: '—', note: 'Hidroxila polar nucleofílica; principal sítio de fosforilação por quinases e serina proteases.' },
  THR: { pka: '—', note: 'Hidroxila secundária polar; participa de O-glicosilação e sinalização celular.' },
  TRP: { pka: '—', note: 'Maior aminoácido (anel indol aromático); principal responsável pela absorbância a 280 nm.' },
  TYR: { pka: '10.07', note: 'Fenol aromático polar; regulado por tirosina quinases e precursor de catecolaminas.' },
  VAL: { pka: '—', note: 'Cadeia isopropil hidrofóbica ramificada; favorece folhas β e interações apolares.' }
};

const CLASS_META = [
  { key: 'apolar', label: 'Apolar', color: 'var(--base-t)', match: (t) => t.includes('Apolar') },
  { key: 'polar', label: 'Polar Neutro', color: 'var(--accent)', match: (t) => t.includes('Polar') },
  { key: 'acid', label: 'Ácido (-)', color: 'var(--base-g)', match: (t) => t.includes('Ácido') },
  { key: 'basic', label: 'Básico (+)', color: 'var(--base-a)', match: (t) => t.includes('Básico') }
];

const COMP_RNA = { A: 'U', U: 'A', C: 'G', G: 'C' };
const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function anticodonFor(codon = '') {
  return String(codon).split('').map(b => COMP_RNA[b] || '?').join('');
}

export function classColorForType(type = '') {
  const found = CLASS_META.find(c => c.match(type));
  return found ? found.color : 'var(--accent)';
}

/**
 * Renderiza gráfico SVG de rosca + legenda de composição química no Inspector Direito.
 */
export function renderCompositionChart(host, protein = []) {
  if (!host) return;
  host.textContent = '';

  if (!protein || !protein.length) {
    const empty = document.createElement('span');
    empty.className = 'empty-track-msg';
    empty.textContent = 'Sem resíduos traduzidos.';
    host.appendChild(empty);
    return;
  }

  const counts = CLASS_META.map(meta => ({
    ...meta,
    count: protein.filter(aa => meta.match(aa.type || '')).length
  }));
  const total = protein.length;

  const wrap = document.createElement('div');
  wrap.className = 'comp-donut-wrap';

  const size = 92;
  const cx = size / 2;
  const cy = size / 2;
  const r = 34;
  const circ = 2 * Math.PI * r;

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-label', 'Distribuição por classe química dos aminoácidos');

  const bgRing = document.createElementNS(SVG_NS, 'circle');
  bgRing.setAttribute('cx', cx);
  bgRing.setAttribute('cy', cy);
  bgRing.setAttribute('r', r);
  bgRing.setAttribute('fill', 'none');
  bgRing.setAttribute('stroke', 'var(--border)');
  bgRing.setAttribute('stroke-width', '12');
  svg.appendChild(bgRing);

  let offset = 0;
  counts.forEach((seg) => {
    if (!seg.count) return;
    const len = (seg.count / total) * circ;
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', cx);
    circle.setAttribute('cy', cy);
    circle.setAttribute('r', r);
    circle.setAttribute('fill', 'none');
    circle.setAttribute('stroke', seg.color);
    circle.setAttribute('stroke-width', '12');
    circle.setAttribute('stroke-dasharray', `${len.toFixed(2)} ${(circ - len).toFixed(2)}`);
    circle.setAttribute('stroke-dashoffset', (-offset).toFixed(2));
    circle.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);
    const title = document.createElementNS(SVG_NS, 'title');
    title.textContent = `${seg.label}: ${seg.count} aa (${((seg.count / total) * 100).toFixed(0)}%)`;
    circle.appendChild(title);
    svg.appendChild(circle);
    offset += len;
  });

  const centerVal = document.createElementNS(SVG_NS, 'text');
  centerVal.setAttribute('x', cx);
  centerVal.setAttribute('y', cy - 1);
  centerVal.setAttribute('text-anchor', 'middle');
  centerVal.setAttribute('font-size', '14');
  centerVal.setAttribute('font-weight', '700');
  centerVal.setAttribute('font-family', 'IBM Plex Mono, monospace');
  centerVal.setAttribute('fill', 'currentColor');
  centerVal.textContent = String(total);

  const centerSub = document.createElementNS(SVG_NS, 'text');
  centerSub.setAttribute('x', cx);
  centerSub.setAttribute('y', cy + 12);
  centerSub.setAttribute('text-anchor', 'middle');
  centerSub.setAttribute('font-size', '8.5');
  centerSub.setAttribute('font-family', 'IBM Plex Mono, monospace');
  centerSub.setAttribute('fill', 'var(--muted)');
  centerSub.textContent = 'aa';
  svg.append(centerVal, centerSub);

  const legend = document.createElement('div');
  legend.className = 'comp-legend';
  counts.forEach((seg) => {
    const pct = Math.round((seg.count / total) * 100);
    const row = document.createElement('div');
    row.className = 'comp-legend-row';
    const dot = document.createElement('span');
    dot.className = 'comp-dot';
    dot.style.background = seg.color;
    const lbl = document.createElement('span');
    lbl.className = 'comp-lbl';
    lbl.textContent = seg.label;
    const val = document.createElement('strong');
    val.className = 'mono comp-val';
    val.textContent = `${seg.count} (${pct}%)`;
    row.append(dot, lbl, val);
    legend.appendChild(row);
  });

  wrap.append(svg, legend);
  host.appendChild(wrap);
}

/**
 * Abre o modal estrutural 2D de um aminoácido clicado na cadeia polipeptídica.
 */
export function openAaDialog(aa, wildAa = null) {
  const dialog = document.getElementById('aa-dialog');
  if (!dialog || !aa) return;

  const details = AA_DETAILS[aa.abbr] || { pka: '—', note: '' };
  const img = document.getElementById('aa-dlg-img');
  if (img) {
    img.src = `assets/images/aminoacids/${aa.abbr}.png`;
    img.alt = `Fórmula estrutural 2D de ${aa.name} (${aa.abbr})`;
  }

  const posEl = document.getElementById('aa-dlg-pos');
  const titleEl = document.getElementById('aa-dlg-title');
  const badgeEl = document.getElementById('aa-dlg-class');
  const codonEl = document.getElementById('aa-dlg-codon');
  const antiEl = document.getElementById('aa-dlg-anticodon');
  const mwEl = document.getElementById('aa-dlg-mw');
  const kdEl = document.getElementById('aa-dlg-kd');
  const pkaEl = document.getElementById('aa-dlg-pka');
  const noteEl = document.getElementById('aa-dlg-note');
  const mutEl = document.getElementById('aa-dlg-mut');

  if (posEl) posEl.textContent = `Resíduo #${aa.position} · ${aa.abbr} (${aa.aa})`;
  if (titleEl) titleEl.textContent = aa.name;
  if (badgeEl) {
    badgeEl.textContent = aa.type;
    badgeEl.style.borderColor = classColorForType(aa.type);
    badgeEl.style.color = classColorForType(aa.type);
  }
  if (codonEl) codonEl.textContent = `5'-${aa.codon}-3'`;
  if (antiEl) antiEl.textContent = `3'-${anticodonFor(aa.codon)}-5'`;
  if (mwEl) mwEl.textContent = `${aa.mw} Da`;
  if (kdEl) kdEl.textContent = `${aa.kd > 0 ? '+' : ''}${aa.kd}`;
  if (pkaEl) pkaEl.textContent = details.pka === '—' ? 'Não ionizável' : `pKa ${details.pka}`;
  if (noteEl) noteEl.textContent = details.note;

  if (mutEl) {
    if (wildAa && wildAa.abbr !== aa.abbr) {
      mutEl.hidden = false;
      mutEl.textContent = `Mutação comparada ao Wild-Type: ${wildAa.name} (${wildAa.abbr}, KD ${wildAa.kd}) → ${aa.name} (${aa.abbr}, KD ${aa.kd}).`;
    } else {
      mutEl.hidden = true;
    }
  }

  if (!dialog.open) dialog.showModal();
}

/**
 * Controlador da animação interativa "Ribossomo 2.0 em Ação" (SVG contínuo 70S/80S + Polissomo + Scrubber + Checkpoints).
 */
export function initRibosomeController({ getContext, onLoadDemo }) {
  const dialog = document.getElementById('ribosome-dialog');
  const openBtn = document.getElementById('wb-ribosome-btn');
  if (!dialog || !openBtn) return;

  const emptyBox = document.getElementById('ribo-empty-box');
  const demoBtn = document.getElementById('ribo-load-demo-btn');
  const stage = document.getElementById('ribo-stage');
  const kickerEl = document.getElementById('ribo-kicker');
  const orgEukBtn = document.getElementById('ribo-org-euk');
  const orgProkBtn = document.getElementById('ribo-org-prok');
  const gameToggle = document.getElementById('ribo-game-toggle');
  const gameBar = document.getElementById('ribo-game-bar');
  const gamePromptEl = document.getElementById('ribo-game-prompt');
  const gameScoreEl = document.getElementById('ribo-game-score');
  const gameOptsEl = document.getElementById('ribo-game-opts');
  const gameFbEl = document.getElementById('ribo-game-fb');
  const polysomeToggle = document.getElementById('ribo-polysome-toggle');
  const hudStepEl = document.getElementById('ribo-hud-step');
  const hudWobbleEl = document.getElementById('ribo-hud-wobble');
  const hudFactorEl = document.getElementById('ribo-hud-factor');
  const svgEl = document.getElementById('ribo-scene-svg');
  const svgWrap = document.getElementById('ribo-svg-wrap');
  const popEl = document.getElementById('ribo-mol-popover');
  const popTitleEl = document.getElementById('ribo-pop-title');
  const popDirEl = document.getElementById('ribo-pop-dir');
  const popBodyEl = document.getElementById('ribo-pop-body');
  const popCloseBtn = document.getElementById('ribo-pop-close');
  const codonsTrack = document.getElementById('ribo-codons');
  const chainHost = document.getElementById('ribo-chain');
  const siteE = document.getElementById('ribo-site-e');
  const siteP = document.getElementById('ribo-site-p');
  const siteA = document.getElementById('ribo-site-a');
  const frameBadge = document.getElementById('ribo-frame-badge');
  const statusEl = document.getElementById('ribo-status');
  const scrubber = document.getElementById('ribo-scrubber');
  const scrubberLabel = document.getElementById('ribo-scrubber-label');
  const playBtn = document.getElementById('ribo-play-btn');
  const backBtn = document.getElementById('ribo-back-btn');
  const stepBtn = document.getElementById('ribo-step-btn');
  const resetBtn = document.getElementById('ribo-reset-btn');
  const challengeBtn = document.getElementById('ribo-challenge-btn');
  const cpCard = document.getElementById('ribo-cp-card');
  const cpCloseBtn = document.getElementById('ribo-cp-close');
  const cpQEl = document.getElementById('ribo-cp-q');
  const cpOptsEl = document.getElementById('ribo-cp-opts');
  const cpFbEl = document.getElementById('ribo-cp-fb');
  const speedSel = document.getElementById('ribo-speed');
  const closeBtn = document.getElementById('ribo-close-btn');

  const ribo = {
    steps: [],
    idx: 0,
    playing: false,
    timers: [],
    raf: 0,
    prevAa: null,
    org: 'euk',
    polysome: false,
    gameMode: false,
    gameHits: 0,
    gameTotal: 0,
    gameStreak: 0,
    cpIdx: 0,
    subPhase: 0,
    animStepIdx: -1
  };

  const getModel = () => RIBO_MODELS[ribo.org] || RIBO_MODELS.euk;

  const clearTimers = () => {
    ribo.timers.forEach(clearTimeout);
    ribo.timers = [];
    if (ribo.raf) {
      cancelAnimationFrame(ribo.raf);
      ribo.raf = 0;
    }
  };

  const closePopover = () => {
    if (popEl) popEl.hidden = true;
  };

  const openPopover = (kind, ctx = {}) => {
    if (!popEl) return;
    const info = buildRibosomePopoverInfo(kind, ribo.org, ctx);
    if (popTitleEl) popTitleEl.textContent = info.title;
    if (popDirEl) popDirEl.textContent = info.dir;
    if (popBodyEl) popBodyEl.textContent = info.body;
    popEl.hidden = false;
  };

  const setPlayUI = (playing) => {
    ribo.playing = playing;
    if (!playBtn) return;
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar'
      : '<i class="fas fa-play" aria-hidden="true"></i> Reproduzir';
  };

  const syncOrgUI = () => {
    const m = getModel();
    if (kickerEl) kickerEl.textContent = m.kicker;
    if (orgEukBtn) {
      orgEukBtn.classList.toggle('active', ribo.org === 'euk');
      orgEukBtn.setAttribute('aria-pressed', String(ribo.org === 'euk'));
    }
    if (orgProkBtn) {
      orgProkBtn.classList.toggle('active', ribo.org === 'prok');
      orgProkBtn.setAttribute('aria-pressed', String(ribo.org === 'prok'));
    }
  };

  const buildStepsFromContext = () => {
    const { analysis, orfMeta, overrideMrna, overrideLabel } = getContext();
    if (overrideMrna) {
      const augIdx = overrideMrna.indexOf('AUG');
      if (augIdx === -1) return { label: overrideLabel || "Isoforma (5'→3')", steps: [] };
      const steps = [];
      for (let i = augIdx; i + 2 < overrideMrna.length; i += 3) {
        const codon = overrideMrna.slice(i, i + 3);
        const info = CODONS[codon];
        if (!info) continue;
        if (info.abbr === 'STOP') {
          steps.push({ kind: 'stop', codon, aa: null });
          break;
        }
        steps.push({ kind: steps.length === 0 ? 'start' : 'sense', codon, aa: { codon, ...info, position: steps.length + 1 } });
      }
      return { label: overrideLabel || "Isoforma Splicing (5'→3')", steps };
    }
    if (!analysis || !analysis.mrna) return { label: '', steps: [] };

    if (orfMeta && orfMeta.hasOrf) {
      const steps = orfMeta.protein.map(aa => ({
        kind: aa.abbr === 'MET' && aa.position === 1 ? 'start' : 'sense',
        codon: aa.codon,
        aa
      }));
      if (orfMeta.hasStop && orfMeta.mrna.length >= 3) {
        steps.push({ kind: 'stop', codon: orfMeta.mrna.slice(-3), aa: null });
      }
      return { label: `Quadro ${orfMeta.frame} (${orfMeta.isReverse ? 'Reverso' : 'Direto'})`, steps };
    }

    const mrna = analysis.mrna;
    const augIdx = mrna.indexOf('AUG');
    if (augIdx === -1) return { label: "Tradução (5'→3')", steps: [] };

    const steps = [];
    for (let i = augIdx; i + 2 < mrna.length; i += 3) {
      const codon = mrna.slice(i, i + 3);
      const info = CODONS[codon];
      if (!info) continue;
      if (info.abbr === 'STOP') {
        steps.push({ kind: 'stop', codon, aa: null });
        break;
      }
      steps.push({ kind: steps.length === 0 ? 'start' : 'sense', codon, aa: { codon, ...info, position: steps.length + 1 } });
    }
    const frameNum = (augIdx % 3) + 1;
    return { label: `Quadro +${frameNum} (5'→3')`, steps };
  };

  const RIBO_BASE_PITCH = 32; // 1 códon (3 nt) = 96 px contínuos sem lacunas!
  const RIBO_CODON_PITCH = RIBO_BASE_PITCH * 3;
  const SITE_E_X = 284;
  const SITE_P_X = 380;
  const SITE_A_X = 476;

  const RIBO_BASE_COLORS = {
    A: 'var(--base-a)',
    U: 'var(--base-u)',
    C: 'var(--base-c)',
    G: 'var(--base-g)'
  };

  const riboKeyBasePath = (cx, yAttach, hLen, sgn, b) => {
    const hw = 8.0;
    const rel = Math.min(4.4, hLen * 0.34);
    const xL = (cx - hw).toFixed(1);
    const xR = (cx + hw).toFixed(1);
    const xM = cx.toFixed(1);
    const y0 = yAttach.toFixed(1);
    const yTip = (yAttach + sgn * hLen).toFixed(1);
    const ySh = (yAttach + sgn * Math.max(2.5, hLen - rel)).toFixed(1);
    if (b === 'C') return `M ${xL} ${y0} H ${xR} V ${ySh} L ${xM} ${yTip} L ${xL} ${ySh} Z`;
    if (b === 'G') return `M ${xL} ${y0} H ${xR} V ${yTip} L ${xM} ${ySh} L ${xL} ${yTip} Z`;
    if (b === 'A') {
      const yQ = (yAttach + sgn * (hLen + rel * 0.62)).toFixed(1);
      return `M ${xL} ${y0} H ${xR} V ${ySh} Q ${xM} ${yQ} ${xL} ${ySh} Z`;
    }
    const yQ = (yAttach + sgn * Math.max(2.0, hLen - rel * 1.65)).toFixed(1);
    return `M ${xL} ${y0} H ${xR} V ${yTip} Q ${xM} ${yQ} ${xL} ${yTip} Z`;
  };

  // tRNA com braço aceptor CCA 3' e 3 bases chave-fechadura no loop do anticódon alinhadas 1:1 (-32, 0, +32) ao códon do mRNA!
  const drawTrnaSvg = (cx, cy, cargo, anti, clr, opts = {}) => {
    const op = opts.opacity ?? 1;
    const scale = opts.scale ?? 1;
    const isStop = Boolean(opts.isStop);
    const hit = opts.hit || 'siteA';
    const label = opts.ariaLabel || `tRNA ${cargo}`;
    if (isStop) {
      return [
        `<g class="dogma-svg-hit" data-ribo-hit="${hit}" tabindex="0" role="button" aria-label="${label}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) scale(${scale})" opacity="${op.toFixed(2)}">`,
        `<path d="M -18 -26 L 18 -26 L 26 -4 L 12 34 L -12 34 L -26 -4 Z" fill="color-mix(in srgb, var(--base-u) 20%, var(--surface))" stroke="var(--base-u)" stroke-width="2.2" stroke-linejoin="round"/>`,
        `<text x="0" y="-8" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${cargo}</text>`,
        `<text x="0" y="8" text-anchor="middle" font-size="6.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">H₂O → PTC</text>`,
        `<text x="0" y="25" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${anti}</text>`,
        `</g>`
      ].join('');
    }
    const antiBases = String(anti || '').slice(0, 3).split('');
    const teethHtml = antiBases.map((ab, bi) => {
      const bx = (bi - 1) * RIBO_BASE_PITCH;
      const bClr = RIBO_BASE_COLORS[ab] || clr;
      return [
        `<path d="${riboKeyBasePath(bx, 31, 14.5, 1, ab)}" fill="${bClr}"/>`,
        `<text x="${bx}" y="41.2" text-anchor="middle" font-size="6.9" font-weight="800" font-family="var(--font-mono)" fill="#fff">${ab}</text>`
      ].join('');
    }).join('');
    return [
      `<g class="dogma-svg-hit" data-ribo-hit="${hit}" tabindex="0" role="button" aria-label="${label}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) scale(${scale})" opacity="${op.toFixed(2)}">`,
      // Folha de trevo (braço aceptor + alças D e TΨC + alça larga do anticódon 3'→5')
      `<path d="M -7 -26 H 7 V -10 C 20 -13 28 -7 26 2 C 24 10 14 8 8 4 V 18 Q 8 28 38 28 V 33 H -38 V 28 Q -8 28 -8 18 V 4 C -14 8 -24 10 -26 2 C -28 -7 -20 -13 -7 -10 Z" fill="color-mix(in srgb, ${clr} 18%, var(--surface))" stroke="${clr}" stroke-width="2" stroke-linejoin="round"/>`,
      `<text x="0" y="25.5" text-anchor="middle" font-size="5.4" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">3'—5'</text>`,
      teethHtml,
      cargo ? `<rect x="-20" y="-44" width="40" height="15" rx="7.5" fill="${clr}" stroke="var(--surface)" stroke-width="1.3"/>` : '',
      cargo ? `<text x="0" y="-34" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="#fff">${cargo}</text>` : '',
      `</g>`
    ].join('');
  };

  // Camadas <g> estáticas + defs/clipPath criados uma única vez (preserva DOM/foco no rAF)
  let riboLayers = null;
  const ensureRiboLayers = () => {
    if (!svgEl) return null;
    if (!riboLayers || !svgEl.querySelector('#ribo-layer-mrna')) {
      svgEl.innerHTML = [
        '<defs>',
        '  <linearGradient id="riboLargeGrad" x1="0" y1="0" x2="0" y2="1">',
        '    <stop offset="0%" stop-color="color-mix(in srgb, var(--accent) 18%, var(--surface))"/>',
        '    <stop offset="100%" stop-color="color-mix(in srgb, var(--accent) 7%, var(--surface-alt))"/>',
        '  </linearGradient>',
        '  <linearGradient id="riboSmallGrad" x1="0" y1="0" x2="0" y2="1">',
        '    <stop offset="0%" stop-color="color-mix(in srgb, var(--strand-lead) 14%, var(--surface))"/>',
        '    <stop offset="100%" stop-color="color-mix(in srgb, var(--strand-lead) 6%, var(--surface-alt))"/>',
        '  </linearGradient>',
        '  <clipPath id="ribo-mrna-clip">',
        '    <rect x="136" y="0" width="576" height="350"/>',
        '  </clipPath>',
        '</defs>',
        '<g id="ribo-layer-polysome"></g>',
        '<g id="ribo-layer-large"></g>',
        '<g id="ribo-layer-chain"></g>',
        '<g id="ribo-layer-trna"></g>',
        '<g id="ribo-layer-mrna"></g>',
        '<g id="ribo-layer-small"></g>'
      ].join('');
      riboLayers = {
        polysome: svgEl.querySelector('#ribo-layer-polysome'),
        large: svgEl.querySelector('#ribo-layer-large'),
        chain: svgEl.querySelector('#ribo-layer-chain'),
        trna: svgEl.querySelector('#ribo-layer-trna'),
        mrna: svgEl.querySelector('#ribo-layer-mrna'),
        small: svgEl.querySelector('#ribo-layer-small')
      };
    }
    return riboLayers;
  };

  const renderRibosomeSvg = (stepIdx, subPhase = 1, { idle = false } = {}) => {
    const layers = ensureRiboLayers();
    if (!layers) return;
    const m = getModel();
    const total = ribo.steps.length;
    const done = stepIdx >= total && total > 0;
    const activeIdx = done ? total - 1 : Math.max(0, stepIdx);
    const activeSt = ribo.steps[activeIdx] || null;
    const prevSt = activeIdx > 0 ? ribo.steps[activeIdx - 1] : null;
    const exitSt = activeIdx > 1 ? ribo.steps[activeIdx - 2] : null;
    const isInit = activeIdx === 0 && activeSt?.codon === 'AUG';
    const isStop = activeSt?.kind === 'stop';

    // Em modo idle (repouso antes de executar stepIdx): Sítio P abriga o passo anterior (stepIdx-1) e Sítio A aguarda livre o códon stepIdx!
    const decodeT = idle ? 0 : Math.min(1, subPhase / 0.38);
    const ptcT = idle ? 0 : (subPhase > 0.38 ? Math.min(1, (subPhase - 0.38) / 0.30) : 0);
    const translocT = (!idle && !isInit && !isStop && !done && subPhase > 0.68)
      ? Math.min(1, (subPhase - 0.68) / 0.32)
      : 0;
    const easeTransloc = translocT * translocT * (3 - 2 * translocT);
    const ptcActive = !idle && subPhase > 0.38 && subPhase < 0.76 && !isInit && !done;
    const slideShiftX = -RIBO_CODON_PITCH * easeTransloc;
    const ratchetDeg = translocT > 0 ? Math.sin(translocT * Math.PI) * 2.0 : 0;

    // Headroom citoplasmático no topo (+18px) para a cadeia nascente curvar sem cortar!
    const yOff = (ribo.polysome ? 28 : 0) + 18;
    const dissocDy = done ? -12 : 0;
    const yTop = yOff + dissocDy;

    // 1. Camada Polissomo
    const polyParts = [];
    if (ribo.polysome) {
      const miniRibos = [170, 380, 590];
      polyParts.push(`<g class="dogma-svg-hit" data-ribo-hit="polysome" tabindex="0" role="button" aria-label="Polirribossomo: múltiplos ribossomos no mesmo RNAm">`);
      polyParts.push(`<line x1="70" y1="20" x2="690" y2="20" stroke="var(--base-u)" stroke-width="2.4" stroke-dasharray="5 3"/>`);
      polyParts.push(`<text x="56" y="23" text-anchor="end" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">5'</text>`);
      polyParts.push(`<text x="702" y="23" text-anchor="start" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">3'</text>`);
      miniRibos.forEach((rx, idx) => {
        const chainLen = idx + 2;
        const shift = ((activeIdx % 3) * 8) + easeTransloc * 6;
        const mx = rx + shift;
        polyParts.push(`<ellipse cx="${mx.toFixed(1)}" cy="18" rx="24" ry="9.5" fill="color-mix(in srgb, var(--accent) 22%, var(--surface))" stroke="var(--accent)" stroke-width="1.5"/>`);
        polyParts.push(`<text x="${mx.toFixed(1)}" y="21" text-anchor="middle" font-size="6.6" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">${m.largeSub}/${m.smallSub} #${idx + 1}</text>`);
        for (let b = 0; b < chainLen; b++) {
          polyParts.push(`<circle cx="${(mx - 6 + b * 6).toFixed(1)}" cy="${6 - (b % 2) * 2}" r="2.4" fill="var(--strand-lead)"/>`);
        }
      });
      polyParts.push(`</g>`);
    }

    // 2. Camada Subunidade Maior (60S/50S) + Túnel + Sítios E/P/A (96 px centro-a-centro) + PTC (sem colisões!)
    const largeParts = [];
    largeParts.push(`<g transform="translate(0,${yTop.toFixed(1)})">`);
    largeParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="largeSub" tabindex="0" role="button" aria-label="Subunidade Maior ${m.largeSub}">`,
      `<path d="M 196 176 C 186 82, 248 44, 356 44 L 360 80 L 400 80 L 404 44 C 520 44, 574 82, 564 176 Z" fill="url(#riboLargeGrad)" stroke="var(--accent)" stroke-width="2.2"/>`,
      `<text x="248" y="72" font-size="10.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${m.largeSub}</text>`,
      `</g>`
    );
    largeParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="tunnel" tabindex="0" role="button" aria-label="Túnel de saída polipeptídica">`,
      `<rect x="358" y="38" width="44" height="44" rx="8" fill="var(--bg)" stroke="var(--border)" stroke-dasharray="3 2" stroke-width="1.4"/>`,
      `<text x="352" y="57" text-anchor="end" font-size="6.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Túnel</text>`,
      `</g>`
    );
    [
      { id: 'siteE', x: SITE_E_X, label: 'E', clr: 'var(--muted)' },
      { id: 'siteP', x: SITE_P_X, label: 'P', clr: 'var(--accent)' },
      { id: 'siteA', x: SITE_A_X, label: 'A', clr: 'var(--base-t)' }
    ].forEach((pk) => {
      largeParts.push(
        `<g class="dogma-svg-hit" data-ribo-hit="${pk.id}" tabindex="0" role="button" aria-label="Sítio ${pk.label}">`,
        `<rect x="${pk.x - 45}" y="86" width="90" height="88" rx="13" fill="var(--surface)" stroke="${pk.clr}" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.92"/>`,
        `<text x="${pk.id === 'siteP' ? pk.x - 36 : pk.x}" y="99" text-anchor="${pk.id === 'siteP' ? 'start' : 'middle'}" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="${pk.clr}">Sítio ${pk.label}</text>`,
        `</g>`
      );
    });
    // PTC posicionado acima das bordas dos sítios P/A (y=68) com fundo opaco — zero invasão das caixas!
    largeParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="ptc" tabindex="0" role="button" aria-label="Centro Peptidil-Transferase (${m.ptcRna})">`,
      `<rect x="406" y="56" width="66" height="22" rx="11" fill="${ptcActive ? 'color-mix(in srgb, var(--enz-lig) 34%, var(--surface))' : 'var(--surface)'}" stroke="${ptcActive ? 'var(--enz-lig)' : 'var(--enz-fix)'}" stroke-width="${ptcActive ? 2.2 : 1.5}"/>`,
      `<text x="439" y="70" text-anchor="middle" font-size="7.1" font-weight="800" font-family="var(--font-mono)" fill="${ptcActive ? 'var(--enz-lig)' : 'var(--enz-fix)'}">${m.ptcRna}</text>`,
      ptcActive ? `<path d="M 392 106 Q 428 84 464 106" fill="none" stroke="var(--enz-lig)" stroke-width="2.2" stroke-dasharray="4 2"/>` : '',
      ptcActive && !isStop ? `<text x="428" y="92" text-anchor="middle" font-size="6.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">Ligação Peptídica →</text>` : '',
      `</g>`
    );
    largeParts.push(`</g>`);

    // 3. Camada Cadeia Polipeptídica Nascente (BIOLOGICAMENTE EXATA + Z-ORDER ATRÁS DOS CÍRCULOS + CURVA CITOPLASMÁTICA)
    const chainLines = [];
    const chainBeads = [];
    const chainCount = done
      ? ribo.steps.filter(s => s.kind !== 'stop').length
      : (isInit ? 0 : (!idle && ptcT >= 0.55 && !isStop ? Math.min(stepIdx + 1, ribo.steps.length) : Math.min(stepIdx, ribo.steps.length)));
    const allBuiltAas = ribo.steps.slice(0, chainCount).filter(s => s.kind !== 'stop').map(s => s.aa);
    const MAX_VISIBLE_BEADS = 10;
    const hiddenNCount = Math.max(0, allBuiltAas.length - MAX_VISIBLE_BEADS);
    const visibleAas = allBuiltAas.slice(-MAX_VISIBLE_BEADS);

    if (visibleAas.length > 0) {
      let anchorX = SITE_P_X;
      if (!done && !idle && !isStop) {
        if (ptcT > 0 && translocT === 0) {
          anchorX = SITE_P_X + (SITE_A_X - SITE_P_X) * smoothstep(0.15, 0.85, ptcT);
        } else if (translocT > 0) {
          anchorX = SITE_A_X + slideShiftX;
        }
      }
      const releaseLift = done ? -14 : 0;
      const nodes = [];
      visibleAas.slice().reverse().forEach((aa, bi) => {
        let nx;
        let ny;
        if (bi === 0) {
          nx = 380;
          ny = 66 + releaseLift;
        } else if (bi === 1) {
          nx = 374;
          ny = 41 + releaseLift;
        } else {
          const k = bi - 2;
          nx = 348 - k * 25;
          ny = 20 + Math.sin(k * 1.05) * 6 + releaseLift;
        }
        nodes.push({ x: nx, y: ny, aa });
      });

      if (!done) {
        chainLines.push(`<path d="M ${anchorX.toFixed(1)} ${(116 + releaseLift).toFixed(1)} Q ${((anchorX + nodes[0].x) * 0.5).toFixed(1)} ${(88 + releaseLift).toFixed(1)} ${nodes[0].x.toFixed(1)} ${nodes[0].y.toFixed(1)}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round"/>`);
      }
      for (let i = 0; i < nodes.length - 1; i++) {
        chainLines.push(`<line x1="${nodes[i].x.toFixed(1)}" y1="${nodes[i].y.toFixed(1)}" x2="${nodes[i + 1].x.toFixed(1)}" y2="${nodes[i + 1].y.toFixed(1)}" stroke="var(--fg)" stroke-width="2.4" stroke-linecap="round" opacity="0.78"/>`);
      }
      nodes.forEach(({ x, y, aa }) => {
        const clr = classColorForType(aa.type);
        chainBeads.push(
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10.2" fill="${clr}" stroke="var(--surface)" stroke-width="1.7"/>`,
          `<text x="${x.toFixed(1)}" y="${(y + 2.7).toFixed(1)}" text-anchor="middle" font-size="6.2" font-weight="800" font-family="var(--font-mono)" fill="#fff">${aa.abbr}</text>`
        );
      });
      const nTip = nodes[nodes.length - 1];
      const nBadgeText = hiddenNCount > 0 ? `N (+${hiddenNCount} aa)` : 'N-term';
      const nBadgeW = hiddenNCount > 0 ? 54 : 38;
      chainBeads.push(
        `<rect x="${(nTip.x - nBadgeW - 14).toFixed(1)}" y="${(nTip.y - 8).toFixed(1)}" width="${nBadgeW}" height="16" rx="8" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.3"/>`,
        `<text x="${(nTip.x - nBadgeW / 2 - 14).toFixed(1)}" y="${(nTip.y + 2.6).toFixed(1)}" text-anchor="middle" font-size="6.1" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${nBadgeText}</text>`
      );
    }

    // 4. Camada tRNAs + Encaixe Chave-Fechadura (Pontes de H 2/3) + Fatores GTP
    const trnaParts = [];
    trnaParts.push(`<g transform="translate(0,${yTop.toFixed(1)})">`);
    const trnaBaseY = 142;

    const emitCodonHBonds = (cx, codonStr, op) => {
      if (op <= 0.05 || !codonStr || codonStr.length < 3) return;
      for (let bi = 0; bi < 3; bi++) {
        const b = codonStr[bi];
        const hb = (b === 'G' || b === 'C') ? 3 : 2;
        const bx = cx + (bi - 1) * RIBO_BASE_PITCH;
        const dotClr = bi === 2 ? 'var(--enz-lig)' : 'var(--accent)';
        for (let d = 0; d < hb; d++) {
          const dx = bx + (d - (hb - 1) / 2) * 3.4;
          trnaParts.push(`<circle cx="${dx.toFixed(1)}" cy="191" r="${bi === 2 ? 1.55 : 1.35}" fill="${dotClr}" opacity="${op.toFixed(2)}"/>`);
        }
      }
    };

    if (!done && activeSt) {
      // Sítio E: tRNA descarregado saindo suavemente para cima dentro do limite da 60S (nunca cruza a parede!)
      if (!idle && exitSt && exitSt.kind !== 'stop' && easeTransloc < 0.85) {
        const exShift = -14 * Math.max(decodeT * 0.4, easeTransloc);
        const exLift = 18 * easeTransloc;
        const exOp = Math.max(0.06, 0.72 * (1 - easeTransloc));
        trnaParts.push(drawTrnaSvg(SITE_E_X + exShift, trnaBaseY - exLift, '', anticodonFor(exitSt.codon), 'var(--muted)', { opacity: exOp, hit: 'siteE', ariaLabel: `tRNA saindo no Sítio E (${exitSt.aa.abbr})` }));
      } else if (idle && exitSt && exitSt.kind !== 'stop') {
        trnaParts.push(drawTrnaSvg(SITE_E_X, trnaBaseY, '', anticodonFor(exitSt.codon), 'var(--muted)', { opacity: 0.42, hit: 'siteE', ariaLabel: `tRNA descarregado no Sítio E (${exitSt.aa.abbr})` }));
      }

      // Sítio P: em idle no passo 0 aguarda Met-tRNAi; nos demais passos segura o peptidil-tRNA (prevSt) com pontes H!
      if (isInit && stepIdx === 0) {
        if (!idle) {
          const initInY = trnaBaseY - (1 - decodeT) * 26;
          const initClr = classColorForType(activeSt.aa.type);
          const initTag = ribo.org === 'prok' ? 'fMet' : 'Met';
          trnaParts.push(drawTrnaSvg(SITE_P_X, initInY, initTag, anticodonFor(activeSt.codon), initClr, { hit: 'siteP', ariaLabel: `${m.initTrna} no Sítio P` }));
          if (decodeT > 0.65) emitCodonHBonds(SITE_P_X, activeSt.codon, (decodeT - 0.65) / 0.35);
        } else {
          trnaParts.push(`<text x="${SITE_P_X}" y="142" text-anchor="middle" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)" opacity="0.85">Aguardando ${m.initTrna}</text>`);
        }
      } else if (prevSt && prevSt.kind !== 'stop') {
        const pClr = classColorForType(prevSt.aa.type);
        const pX = SITE_P_X + slideShiftX;
        trnaParts.push(drawTrnaSvg(pX, trnaBaseY, '', anticodonFor(prevSt.codon), pClr, { hit: 'siteP', ariaLabel: `Peptidil-tRNA no Sítio P (${prevSt.aa.abbr})` }));
        if (idle || easeTransloc < 0.35) emitCodonHBonds(pX, prevSt.codon, idle ? 1 : (1 - easeTransloc / 0.35));
      }

      // Sítio A: em idle permanece LIVRE aguardando o tRNA cognato (sincronia 100% com Desafio tRNA!); na animação entra e transloca!
      if (!isInit) {
        if (idle) {
          trnaParts.push(`<text x="${SITE_A_X}" y="142" text-anchor="middle" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="${isStop ? 'var(--base-u)' : 'var(--base-t)'}" opacity="0.88">${isStop ? `Aguardando ${getReleaseFactorFor(activeSt.codon, ribo.org).split(' ')[0]}` : `Livre (${activeSt.codon})`}</text>`);
        } else {
          const aX = SITE_A_X + (1 - decodeT) * 44 + slideShiftX;
          const aY = trnaBaseY - (1 - decodeT) * 24;
          const aClr = isStop ? 'var(--base-u)' : classColorForType(activeSt.aa.type);
          const rfShort = ribo.org === 'prok' ? (activeSt.codon === 'UGA' ? 'RF2' : 'RF1') : 'eRF1';
          const showCargoA = isStop || ptcT < 0.55;
          trnaParts.push(drawTrnaSvg(
            aX,
            aY,
            showCargoA ? (isStop ? rfShort : activeSt.aa.abbr) : '',
            isStop ? 'STOP' : anticodonFor(activeSt.codon),
            aClr,
            { isStop, hit: isStop ? 'factor' : 'siteA', ariaLabel: isStop ? `Fator de liberação ${rfShort}` : `Aminoacil-tRNA ${activeSt.aa.abbr} no Sítio A` }
          ));
          if (!isStop && decodeT > 0.65) {
            const hbOp = easeTransloc < 0.35
              ? Math.min(1, (decodeT - 0.65) / 0.35) * (1 - easeTransloc / 0.35)
              : (easeTransloc > 0.72 ? (easeTransloc - 0.72) / 0.28 : 0);
            emitCodonHBonds(aX, activeSt.codon, hbOp);
          }

          const isTranslocPhase = subPhase > 0.68 && !isStop;
          const factorText = isStop
            ? getReleaseFactorFor(activeSt.codon, ribo.org)
            : (isTranslocPhase ? m.efTransloc : m.efDecode);
          const fx = isTranslocPhase ? (576 - 14 * Math.sin(translocT * Math.PI)) : (578 + (1 - decodeT) * 18);
          trnaParts.push(
            `<g class="dogma-svg-hit" data-ribo-hit="factor" tabindex="0" role="button" aria-label="Fator ${factorText}">`,
            `<rect x="${fx.toFixed(1)}" y="102" width="114" height="22" rx="11" fill="color-mix(in srgb, var(--enz-topo) 18%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.6"/>`,
            `<text x="${(fx + 57).toFixed(1)}" y="116" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${factorText}</text>`,
            `</g>`
          );
          if (!isStop && ((subPhase > 0.30 && subPhase < 0.62) || subPhase > 0.80)) {
            const gdpT = subPhase > 0.80 ? (subPhase - 0.80) / 0.20 : (subPhase - 0.30) / 0.32;
            const gx = 636 + gdpT * 34;
            const gy = 136 + gdpT * 20;
            const gOp = 1 - Math.abs(gdpT - 0.45) * 1.4;
            if (gOp > 0.08) {
              trnaParts.push(`<text x="${gx.toFixed(1)}" y="${gy.toFixed(1)}" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)" opacity="${gOp.toFixed(2)}">GDP + Pi ↗</text>`);
            }
          }
        }
      }
    }
    trnaParts.push(`</g>`);

    // 5. Camada mRNA CONTÍNUA (100% sem lacunas entre códons, recorte SVG limpo, 1 fosfato/nt!)
    const mrnaParts = [];
    const mrnaY = 216 + yOff;
    mrnaParts.push(`<line x1="42" y1="${mrnaY}" x2="716" y2="${mrnaY}" stroke="var(--base-u)" stroke-width="5.2" stroke-linecap="round"/>`);
    mrnaParts.push(`<text x="32" y="${mrnaY + 4}" text-anchor="end" font-size="9.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">5'</text>`);
    mrnaParts.push(`<text x="726" y="${mrnaY + 4}" text-anchor="start" font-size="9.5" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">3'</text>`);
    mrnaParts.push(`<rect x="44" y="${mrnaY - 10.5}" width="88" height="21" rx="10.5" fill="var(--surface)" stroke="var(--border)" stroke-width="1.3"/>`);
    mrnaParts.push(`<text x="88" y="${mrnaY + 2.5}" text-anchor="middle" font-size="6.6" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${ribo.org === 'euk' ? "m⁷G Cap · Kozak" : "Shine-Dalgarno"}</text>`);

    const slotBaseIdx = isInit ? 1 : activeIdx;
    mrnaParts.push(`<g clip-path="url(#ribo-mrna-clip)">`);
    for (let offset = -3; offset <= 3; offset++) {
      const idx = slotBaseIdx + offset;
      const st = ribo.steps[idx];
      if (!st) continue;
      const sx = SITE_A_X + offset * RIBO_CODON_PITCH + slideShiftX;
      if (sx + 64 < 120 || sx - 64 > 730) continue;
      const isCur = idx === activeIdx && !done;
      mrnaParts.push(`<rect x="${(sx - 44).toFixed(1)}" y="${mrnaY - 22}" width="88" height="28" rx="6" fill="none" stroke="${isCur ? (st.kind === 'stop' ? 'var(--base-u)' : 'var(--accent)') : 'var(--border)'}" stroke-width="${isCur ? 1.8 : 1}" stroke-dasharray="${isCur ? '' : '3 2'}" opacity="${isCur ? '0.92' : '0.55'}"/>`);
      for (let bi = 0; bi < 3; bi++) {
        const b = st.codon[bi];
        const bx = sx + (bi - 1) * RIBO_BASE_PITCH;
        const bClr = RIBO_BASE_COLORS[b] || 'var(--accent)';
        mrnaParts.push(`<circle cx="${(bx - RIBO_BASE_PITCH * 0.5).toFixed(1)}" cy="${mrnaY}" r="2.2" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.2"/>`);
        mrnaParts.push(`<path d="${riboKeyBasePath(bx, mrnaY - 2.2, 16.5, -1, b)}" fill="${bClr}"/>`);
        mrnaParts.push(`<text x="${bx.toFixed(1)}" y="${mrnaY - 7.8}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="#fff">${b}</text>`);
      }
    }
    mrnaParts.push(`</g>`);

    // 6. Camada Subunidade Menor (40S / 30S)
    const smallY = 232 + yOff + (done ? 10 : 0);
    const smallParts = [
      `<g class="dogma-svg-hit" data-ribo-hit="smallSub" tabindex="0" role="button" aria-label="Subunidade Menor ${m.smallSub}" transform="rotate(${ratchetDeg.toFixed(2)} 380 ${smallY + 20})">`,
      `<path d="M 210 ${smallY} H 550 C 550 ${smallY + 40}, 490 ${smallY + 46}, 380 ${smallY + 46} C 270 ${smallY + 46}, 210 ${smallY + 40}, 210 ${smallY} Z" fill="url(#riboSmallGrad)" stroke="var(--strand-lead)" stroke-width="2"/>`,
      `<text x="380" y="${smallY + 26}" text-anchor="middle" font-size="9.6" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">Subunidade Menor ${m.smallSub} · Centro Decodificador (5' → 3')</text>`,
      `</g>`
    ];

    svgEl.setAttribute('viewBox', `0 0 760 ${ribo.polysome ? 334 : 306}`);
    layers.polysome.innerHTML = polyParts.join('');
    layers.large.innerHTML = largeParts.join('');
    layers.chain.innerHTML = `<g transform="translate(0,${yTop.toFixed(1)})">${chainLines.join('')}${chainBeads.join('')}</g>`;
    layers.trna.innerHTML = trnaParts.join('');
    layers.mrna.innerHTML = mrnaParts.join('');
    layers.small.innerHTML = smallParts.join('');
  };

  // Micro-jogo interativo "Desafio tRNA": escolher o anticódon cognato (3'→5') para acoplar no Sítio A
  const renderTrnaGameBar = () => {
    if (!gameBar || !gameOptsEl) return;
    if (!ribo.gameMode || ribo.idx >= ribo.steps.length) {
      gameBar.hidden = true;
      return;
    }
    const st = ribo.steps[ribo.idx];
    if (!st || st.kind === 'stop') {
      gameBar.hidden = true;
      return;
    }
    const targetCodon = st.codon;
    const correctAnti = anticodonFor(targetCodon);
    const allSenseCodons = Object.keys(CODONS).filter(c => CODONS[c].abbr !== 'STOP' && anticodonFor(c) !== correctAnti);
    const d1Codon = allSenseCodons[(ribo.idx * 7 + 3) % allSenseCodons.length];
    const d2Codon = allSenseCodons[(ribo.idx * 13 + 11) % allSenseCodons.length];
    const choices = [
      { anti: correctAnti, aa: st.aa.abbr, ok: true },
      { anti: anticodonFor(d1Codon), aa: CODONS[d1Codon].abbr, ok: false },
      { anti: anticodonFor(d2Codon), aa: CODONS[d2Codon].abbr, ok: false }
    ];
    const rot = (ribo.idx + targetCodon.charCodeAt(0)) % 3;
    const ordered = choices.slice(rot).concat(choices.slice(0, rot));

    if (gamePromptEl) {
      gamePromptEl.textContent = ribo.idx === 0
        ? `Iniciação · Códon 5'-${targetCodon}-3' no Sítio P — escolha o tRNA iniciador cognato (3'→5'):`
        : `Decodificação · Códon 5'-${targetCodon}-3' no Sítio A — escolha o aminoacil-tRNA cognato (3'→5'):`;
    }
    if (gameScoreEl) gameScoreEl.textContent = `Acertos: ${ribo.gameHits} / ${ribo.gameTotal} · Combo ×${ribo.gameStreak}`;
    if (gameFbEl) gameFbEl.hidden = true;
    gameOptsEl.textContent = '';

    ordered.forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beta-btn-secondary ribo-game-opt mono';
      btn.textContent = `tRNA-${ch.aa} (3'-${ch.anti}-5')`;
      btn.addEventListener('click', () => {
        ribo.gameTotal++;
        if (ch.ok) {
          ribo.gameHits++;
          ribo.gameStreak++;
          btn.classList.add('is-correct');
          if (gameFbEl) {
            gameFbEl.textContent = `✓ Pareamento Watson-Crick exato! 5'-${targetCodon}-3' ↔ 3'-${ch.anti}-5' (${ch.aa}) acopla no ribossomo.`;
            gameFbEl.hidden = false;
          }
          gameOptsEl.querySelectorAll('button').forEach(b => { b.disabled = true; });
          if (gameScoreEl) gameScoreEl.textContent = `Acertos: ${ribo.gameHits} / ${ribo.gameTotal} · Combo ×${ribo.gameStreak}`;
          executeStep(false);
        } else {
          ribo.gameStreak = 0;
          btn.classList.add('is-wrong');
          btn.disabled = true;
          if (gameFbEl) {
            gameFbEl.textContent = `✗ Rejeitado pelo Centro Decodificador (eEF1A/EF-Tu): 3'-${ch.anti}-5' não pareia com 5'-${targetCodon}-3'. Tente outro tRNA!`;
            gameFbEl.hidden = false;
          }
          if (gameScoreEl) gameScoreEl.textContent = `Acertos: ${ribo.gameHits} / ${ribo.gameTotal} · Combo ×${ribo.gameStreak}`;
        }
      });
      gameOptsEl.appendChild(btn);
    });
    gameBar.hidden = false;
  };

  const syncScrubberAndHud = (currentIdx) => {
    const m = getModel();
    const total = ribo.steps.length;
    if (scrubber) {
      scrubber.max = String(total);
      scrubber.value = String(Math.min(total, Math.max(0, currentIdx)));
    }
    if (scrubberLabel) scrubberLabel.textContent = `Passo ${Math.min(total, currentIdx)} / ${total}`;
    if (hudStepEl) hudStepEl.textContent = `Códon: ${Math.min(total, currentIdx)} / ${total}`;
    const st = ribo.steps[Math.min(Math.max(0, currentIdx), Math.max(0, total - 1))];
    if (hudWobbleEl) {
      if (!st || st.kind === 'stop') {
        hudWobbleEl.textContent = st?.kind === 'stop' ? 'Wobble: STOP (sem tRNA)' : 'Wobble: —';
      } else {
        const w = analyzeWobblePair(st.codon, anticodonFor(st.codon));
        hudWobbleEl.textContent = w.badge;
        hudWobbleEl.title = w.note;
      }
    }
    if (hudFactorEl) {
      if (currentIdx === 0) hudFactorEl.textContent = `Iniciação: ${m.initTrna}`;
      else if (st?.kind === 'stop') hudFactorEl.textContent = `Liberação: ${getReleaseFactorFor(st.codon, ribo.org)}`;
      else hudFactorEl.textContent = `Alongamento: ${m.efDecode} / ${m.efTransloc}`;
    }
  };

  const rebuildChainUpTo = (count) => {
    if (!chainHost) return;
    chainHost.textContent = '';
    ribo.prevAa = null;
    for (let k = 0; k < count; k++) {
      const st = ribo.steps[k];
      if (!st || st.kind === 'stop') continue;
      const aaClr = classColorForType(st.aa.type);
      const bead = document.createElement('span');
      bead.className = 'ribo-chain-aa mono';
      bead.style.borderColor = aaClr;
      bead.style.setProperty('--aa-bead', aaClr);
      bead.title = `${st.aa.name} (${st.codon})`;
      bead.textContent = st.aa.abbr;
      chainHost.appendChild(bead);
      ribo.prevAa = st.aa;
    }
  };

  const jumpToStep = (targetIdx, customStatus = '') => {
    clearTimers();
    setPlayUI(false);
    const total = ribo.steps.length;
    const clamped = Math.max(0, Math.min(total, targetIdx));
    ribo.idx = clamped;
    rebuildChainUpTo(clamped);
    if (backBtn) backBtn.disabled = ribo.idx <= 0;

    const pills = codonsTrack?.querySelectorAll('.ribo-codon-pill') || [];
    pills.forEach((p, idx) => {
      p.classList.toggle('is-done', idx < ribo.idx);
      p.classList.toggle('is-current', idx === ribo.idx);
      p.classList.toggle('is-next', idx === ribo.idx + 1);
    });

    const cur = ribo.steps[ribo.idx];
    const prev = ribo.idx > 0 ? ribo.steps[ribo.idx - 1] : null;
    const isAtInit = ribo.idx === 0 && cur?.codon === 'AUG';
    if (siteE) siteE.textContent = ribo.idx > 1 && ribo.steps[ribo.idx - 2]?.aa ? `E · Sai tRNA (${ribo.steps[ribo.idx - 2].aa.abbr})` : 'E · Vazio';
    if (siteP) siteP.textContent = isAtInit ? `P · ${cur.codon} (iniciação)` : (ribo.prevAa ? `P · ${ribo.prevAa.abbr}-peptidil` : 'P · Vazio');
    if (siteA) siteA.textContent = isAtInit ? 'A · Livre' : (cur ? `A · ${cur.codon}` : 'A · Vazio');

    syncScrubberAndHud(ribo.idx);
    renderRibosomeSvg(ribo.idx, 0, { idle: true });
    renderTrnaGameBar();

    if (statusEl) {
      const isBasic = document.body?.getAttribute('data-layer') === 'basic';
      if (customStatus) {
        statusEl.textContent = customStatus;
      } else if (ribo.idx === 0) {
        const m = getModel();
        statusEl.textContent = isBasic
          ? 'Ribossomo pronto no início do RNAm! Ele vai ler 3 letras (códon) por vez para montar a proteína. Clique em Reproduzir ou Passo +1.'
          : `Ribossomo ${m.label} montado no códon de início (${m.startSignal}). Pressione Reproduzir ou Passo +1 (Espaço / →).`;
      } else if (ribo.idx >= total) {
        statusEl.textContent = isBasic
          ? 'Tradução concluída! A cadeia de aminoácidos (proteína) está completa e foi liberada.'
          : 'Tradução concluída — cadeia polipeptídica liberada e subunidades dissociadas!';
      } else if (prev) {
        statusEl.textContent = prev.kind === 'stop'
          ? `Passo ${ribo.idx}/${total}: códon de parada ${prev.codon} reconhecido — fim da proteína.`
          : `Passo ${ribo.idx}/${total}: códon ${prev.codon} adicionou ${prev.aa.name} (${prev.aa.abbr}) à cadeia.`;
      }
    }
  };

  const resetStage = () => {
    clearTimers();
    setPlayUI(false);
    closePopover();
    if (codonsTrack) {
      codonsTrack.textContent = '';
      ribo.steps.forEach((st, i) => {
        const pill = document.createElement('div');
        pill.className = `ribo-codon-pill mono${st.kind === 'stop' ? ' is-stop' : ''}${i === 0 ? ' is-next' : ''}`;
        pill.textContent = st.codon;
        codonsTrack.appendChild(pill);
      });
    }
    jumpToStep(0);
  };

  const executeStep = (autoContinue = false) => {
    if (ribo.idx >= ribo.steps.length) {
      setPlayUI(false);
      if (statusEl) statusEl.textContent = 'Tradução concluída — complexo ribossomal dissociado.';
      return;
    }

    const m = getModel();
    const stepIndex = ribo.idx;
    ribo.animStepIdx = stepIndex;
    const st = ribo.steps[stepIndex];
    const speed = Number(speedSel?.value || 950);
    const pills = codonsTrack?.querySelectorAll('.ribo-codon-pill') || [];
    pills.forEach((p, idx) => {
      p.classList.remove('is-current', 'is-next');
      if (idx === stepIndex) p.classList.add('is-current');
      if (idx === stepIndex + 1) p.classList.add('is-next');
    });
    pills[stepIndex]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

    const anti = anticodonFor(st.codon);
    const aaClr = st.kind === 'stop' ? 'var(--base-u)' : classColorForType(st.aa.type);
    const isInitP = stepIndex === 0 && st.codon === 'AUG';
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    if (siteA) siteA.textContent = isInitP ? 'A · Livre (próx. códon)' : `A · ${st.codon}`;
    if (siteP) siteP.textContent = isInitP ? `P · ${st.codon} (${st.aa.abbr})` : (ribo.prevAa ? `P · ${ribo.prevAa.abbr}` : 'P · Livre');
    syncScrubberAndHud(stepIndex);

    if (statusEl) {
      const isBasic = document.body?.getAttribute('data-layer') === 'basic';
      if (isInitP) {
        statusEl.textContent = isBasic
          ? `Início: o primeiro tRNA (${anti}) encaixa no códon AUG trazendo Metionina (MET) para começar a proteína.`
          : `Iniciação (${m.label}): ${m.initTrna} (${anti}) acopla diretamente ao códon AUG no Sítio P, deixando o Sítio A livre para o 2º códon.`;
      } else if (st.kind === 'stop') {
        statusEl.textContent = isBasic
          ? `Fim da receita! O códon de parada ${st.codon} não chama nenhum aminoácido e libera a proteína pronta.`
          : `Códon de parada ${st.codon} no Sítio A: ${getReleaseFactorFor(st.codon, ribo.org)} recruta H₂O ao PTC e libera o polipeptídeo.`;
      } else {
        const w = analyzeWobblePair(st.codon, anti);
        statusEl.textContent = isBasic
          ? `O tRNA (anticódon ${anti}) reconhece o códon ${st.codon} e entrega ${st.aa.name} (${st.aa.abbr}), ligando-o à proteína enquanto o ribossomo avança 1 trinca.`
          : `${m.efDecode} posiciona tRNA (${anti}) em ${st.codon} (${w.badge}); ribozima ${m.ptcRna} catalisa ligação peptídica para ${st.aa.name} (${st.aa.abbr}) e ${m.efTransloc} transloca 3 nt.`;
      }
    }

    const phaseDelay = autoContinue ? speed * 0.45 : 260;
    const leaveDelay = autoContinue ? speed * 0.78 : 500;

    if (reduceMotion) {
      renderRibosomeSvg(stepIndex, 0.75);
    } else {
      const startT = performance.now();
      const animDur = Math.max(240, leaveDelay);
      const tickRibo = (now) => {
        const frac = Math.min(1, (now - startT) / animDur);
        renderRibosomeSvg(stepIndex, frac);
        if (frac < 1) ribo.raf = requestAnimationFrame(tickRibo);
        else ribo.raf = 0;
      };
      ribo.raf = requestAnimationFrame(tickRibo);
    }

    ribo.timers.push(setTimeout(() => {
      pills[stepIndex]?.classList.add('is-done');
      if (st.kind !== 'stop' && chainHost) {
        const chip = document.createElement('span');
        chip.className = 'ribo-chain-aa mono is-pop';
        chip.textContent = st.aa.abbr;
        chip.title = `${st.aa.name} (${st.codon})`;
        chip.style.borderColor = aaClr;
        chip.style.setProperty('--aa-bead', aaClr);
        chainHost.appendChild(chip);
        if (siteE && ribo.prevAa) siteE.textContent = `E · Sai tRNA (${ribo.prevAa.abbr})`;
        ribo.prevAa = st.aa;
        if (siteP) siteP.textContent = `P · ${st.aa.abbr}-peptidil`;
      } else if (st.kind === 'stop') {
        if (siteP) siteP.textContent = 'P · Peptídeo liberado';
      }
    }, phaseDelay));

    ribo.timers.push(setTimeout(() => {
      ribo.idx = stepIndex + 1;
      ribo.animStepIdx = -1;
      if (backBtn) backBtn.disabled = ribo.idx <= 0;
      syncScrubberAndHud(ribo.idx);
      if (ribo.idx >= ribo.steps.length) renderRibosomeSvg(ribo.idx, 1, { idle: true });
      else renderRibosomeSvg(ribo.idx, 0, { idle: true });
      renderTrnaGameBar();
      if (autoContinue && ribo.playing) {
        if (ribo.idx >= ribo.steps.length) {
          setPlayUI(false);
          if (statusEl) statusEl.textContent = 'Tradução concluída — cadeia polipeptídica liberada!';
        } else {
          ribo.timers.push(setTimeout(() => executeStep(true), Math.max(120, speed * 0.22)));
        }
      } else if (ribo.idx >= ribo.steps.length && statusEl) {
        statusEl.textContent = 'Tradução concluída — cadeia polipeptídica liberada!';
      }
    }, leaveDelay));
  };

  const openCheckpoint = () => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const q = RIBO_CHECKPOINTS[ribo.cpIdx % RIBO_CHECKPOINTS.length];
    ribo.cpIdx++;
    cpQEl.textContent = q.question;
    cpOptsEl.textContent = '';
    cpFbEl.hidden = true;
    cpFbEl.textContent = '';
    q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beta-btn-secondary';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        cpOptsEl.querySelectorAll('button').forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.correct) b.classList.add('is-correct');
          else if (bi === i) b.classList.add('is-wrong');
        });
        cpFbEl.textContent = (i === q.correct ? '✓ Correto! ' : '✗ Revise: ') + q.explain;
        cpFbEl.hidden = false;
      });
      cpOptsEl.appendChild(btn);
    });
    cpCard.hidden = false;
  };

  const openModal = () => {
    const built = buildStepsFromContext();
    ribo.steps = built.steps;
    syncOrgUI();
    if (frameBadge) frameBadge.textContent = built.label || "Tradução 5'→3'";
    if (cpCard) cpCard.hidden = true;

    const hasSteps = ribo.steps.length > 0;
    if (emptyBox) emptyBox.hidden = hasSteps;
    if (stage) stage.hidden = !hasSteps;
    if (hasSteps) resetStage();
    if (!dialog.open) dialog.showModal();
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimers(); setPlayUI(false); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimers(); setPlayUI(false); });
  popCloseBtn?.addEventListener('click', closePopover);
  cpCloseBtn?.addEventListener('click', () => { if (cpCard) cpCard.hidden = true; });
  challengeBtn?.addEventListener('click', openCheckpoint);

  orgEukBtn?.addEventListener('click', () => {
    ribo.org = 'euk';
    syncOrgUI();
    closePopover();
    jumpToStep(ribo.idx);
  });
  orgProkBtn?.addEventListener('click', () => {
    ribo.org = 'prok';
    syncOrgUI();
    closePopover();
    jumpToStep(ribo.idx);
  });
  polysomeToggle?.addEventListener('change', () => {
    ribo.polysome = Boolean(polysomeToggle.checked);
    renderRibosomeSvg(ribo.idx, 0, { idle: true });
  });
  gameToggle?.addEventListener('change', () => {
    ribo.gameMode = Boolean(gameToggle.checked);
    if (ribo.gameMode) {
      clearTimers();
      setPlayUI(false);
    }
    renderTrnaGameBar();
  });

  svgWrap?.addEventListener('click', (e) => {
    const hit = e.target.closest?.('.dogma-svg-hit[data-ribo-hit]');
    if (hit) {
      const cur = ribo.steps[Math.min(ribo.idx, Math.max(0, ribo.steps.length - 1))];
      openPopover(hit.dataset.riboHit, {
        isStop: cur?.kind === 'stop',
        rf: cur?.kind === 'stop' ? getReleaseFactorFor(cur.codon, ribo.org) : ''
      });
      return;
    }
    if (!e.target.closest?.('#ribo-mol-popover')) closePopover();
  });
  svgWrap?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const hit = e.target.closest?.('.dogma-svg-hit[data-ribo-hit]');
    if (hit) {
      e.preventDefault();
      const cur = ribo.steps[Math.min(ribo.idx, Math.max(0, ribo.steps.length - 1))];
      openPopover(hit.dataset.riboHit, {
        isStop: cur?.kind === 'stop',
        rf: cur?.kind === 'stop' ? getReleaseFactorFor(cur.codon, ribo.org) : ''
      });
    }
  });

  scrubber?.addEventListener('input', () => {
    jumpToStep(Number(scrubber.value || 0));
  });

  demoBtn?.addEventListener('click', async () => {
    await onLoadDemo?.();
    openModal();
  });

  backBtn?.addEventListener('click', () => {
    if (ribo.idx <= 0) return;
    const target = ribo.idx - 1;
    const prevSt = target > 0 ? ribo.steps[target - 1] : null;
    const msg = prevSt
      ? (prevSt.kind === 'stop'
        ? `Recuado ao passo ${target}/${ribo.steps.length}: códon de parada ${prevSt.codon}.`
        : `Recuado ao passo ${target}/${ribo.steps.length}: ${prevSt.codon} (${prevSt.aa.name}).`)
      : '';
    jumpToStep(target, msg);
  });

  playBtn?.addEventListener('click', () => {
    if (ribo.playing) {
      clearTimers();
      setPlayUI(false);
      return;
    }
    if (ribo.idx >= ribo.steps.length) resetStage();
    setPlayUI(true);
    executeStep(true);
  });

  const stepBtnClick = () => {
    // Se um passo ainda estiver no meio do timeout, consolida o estado antes de avançar (evita duplicar AA na cadeia!)
    if (ribo.timers.length > 0 && ribo.animStepIdx >= 0) {
      jumpToStep(Math.min(ribo.steps.length, ribo.animStepIdx + 1));
      ribo.animStepIdx = -1;
      return;
    }
    clearTimers();
    setPlayUI(false);
    if (ribo.idx >= ribo.steps.length) resetStage();
    else executeStep(false);
  };
  stepBtn?.addEventListener('click', stepBtnClick);

  resetBtn?.addEventListener('click', resetStage);

  dialog.addEventListener('keydown', (e) => {
    if (e.target.closest('button, select, input, a, summary, [role="button"]')) return;
    if (e.key === ' ') {
      e.preventDefault();
      playBtn?.click();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepBtn?.click();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (backBtn && !backBtn.disabled) backBtn.click();
      else resetBtn?.click();
    }
  });
}

/**
 * Controlador da animação interativa "Replicação Semiconservativa do DNA".
 */
export function initReplicationController({ getDna, getWildDna, onLoadDemo }) {
  const dialog = document.getElementById('replication-dialog');
  const openBtn = document.getElementById('wb-replication-btn');
  if (!dialog || !openBtn) return;

  const emptyBox = document.getElementById('repl-empty-box');
  const demoBtn = document.getElementById('repl-load-demo-btn');
  const stage = document.getElementById('repl-stage');
  const trackFrame = document.getElementById('repl-track-frame');
  const forkTrack = document.getElementById('repl-fork-scroll');
  const statusEl = document.getElementById('repl-status');
  const hudPosEl = document.getElementById('repl-hud-pos');
  const hudFragEl = document.getElementById('repl-hud-frag');
  const hudEnzEl = document.getElementById('repl-hud-enzymes');
  const bidirMiniEl = document.getElementById('repl-bidir-mini');
  const forkDirNoteEl = document.getElementById('repl-fork-dir-note');
  const molPopoverEl = document.getElementById('repl-mol-popover');
  const popTitleEl = document.getElementById('repl-pop-title');
  const popDirEl = document.getElementById('repl-pop-dir');
  const popBodyEl = document.getElementById('repl-pop-body');
  const popCloseBtn = document.getElementById('repl-pop-close');
  const scrubberEl = document.getElementById('repl-scrubber');
  const tromboneToggle = document.getElementById('repl-trombone-toggle');
  const eukCtxWrap = document.getElementById('repl-euk-ctx-wrap');
  const eukInternalBtn = document.getElementById('repl-euk-internal');
  const eukTelomereBtn = document.getElementById('repl-euk-telomere');
  const playBtn = document.getElementById('repl-play-btn');
  const backBtn = document.getElementById('repl-back-btn');
  const stepBtn = document.getElementById('repl-step-btn');
  const resetBtn = document.getElementById('repl-reset-btn');
  const mismatchBtn = document.getElementById('repl-mismatch-btn');
  const speedSel = document.getElementById('repl-speed');
  const closeBtn = document.getElementById('repl-close-btn');
  const prokBtn = document.getElementById('repl-org-prok');
  const eukBtn = document.getElementById('repl-org-euk');
  const kickerEl = document.getElementById('repl-kicker');
  const legHelEl = document.getElementById('repl-leg-hel');
  const legTopoEl = document.getElementById('repl-leg-topo');
  const legSsbEl = document.getElementById('repl-leg-ssb');
  const legLeadEl = document.getElementById('repl-leg-lead');
  const legLagEl = document.getElementById('repl-leg-lag');
  const subLagEl = document.getElementById('repl-sub-lag');
  const subForkEl = document.getElementById('repl-sub-fork');
  const subLeadEl = document.getElementById('repl-sub-lead');
  const cpCard = document.getElementById('repl-checkpoint-card');
  const cpScoreEl = document.getElementById('repl-cp-score');
  const cpQEl = document.getElementById('repl-cp-q');
  const cpOptsEl = document.getElementById('repl-cp-opts');
  const cpFbEl = document.getElementById('repl-cp-fb');
  const cpNextBtn = document.getElementById('repl-cp-next');
  const cpToggle = document.getElementById('repl-checkpoint-toggle');
  const challengeBtn = document.getElementById('repl-challenge-btn');

  const ORG_MODELS = {
    prok: {
      key: 'prok',
      label: 'Procarioto (E. coli)',
      okazakiLen: 4,
      kicker: 'DnaA · DNA Girase (Topo II) · DnaB Helicase · SSB · DnaG Primase · Pol III & I · Ligase',
      initLabel: 'DnaA',
      initDesc: 'Proteínas iniciadoras DnaA reconhecem oriC e recrutam DnaB',
      hel: 'DnaB',
      helFull: 'Helicase DnaB (transloca 5\'→3\' no molde tardio)',
      helLeg: 'Helicase DnaB',
      topo: 'GIR',
      topoFull: 'DNA Girase (Topoisomerase II)',
      topoLeg: 'DNA Girase (Topo II)',
      ssb: 'SSB',
      ssbFull: 'Tetrâmero SSB (estabiliza ssDNA parental)',
      ssbLeg: 'SSB (ssDNA)',
      primase: 'DnaG',
      primaseLeg: 'Primer RNA (DnaG)',
      polLead: 'Pol III ▶',
      polLeadLeg: 'Fita Líder (Pol III ▶)',
      polLag: '◀ Pol III',
      polLagLeg: 'Okazaki (◀ Pol III)',
      primerFix: 'Pol I',
      primerFixFull: 'DNA Pol I (remove RNA 5\'→3\' e preenche DNA)',
      ligase: 'Ligase',
      ligLeg: 'Pol I + Ligase',
      subLag: 'Okazaki 4 nt · DnaG · Pol I/III',
      subFork: 'DnaB (sup.) · Girase · SSB',
      subLead: 'Pol III Contínua',
      focusNotes: {
        tpl: 'Moldes parentais: ligações fosfodiéster contínuas em dupla-hélice (nunca clivadas pela Helicase).',
        hel: 'Helicase DnaB (anel hexamérico): transloca 5\'→3\' no molde superior rompendo pontes H.',
        coil: 'Superenrolamento positivo (+): a abertura gera torção e cruzamentos apertados das próprias fitas parentais antes da Girase.',
        topo: 'DNA Girase (Topo II): braçadeira dupla que cliva e relaxa a torção positiva à frente da forquilha.',
        ssb: 'Proteínas SSB: ligam-se diretamente à fita molde simples superior exposta, impedindo reanelamento.',
        lead: 'Fita Líder: inicia com primer RNA 5\' e segue contínua no sentido 5\'→3\' pela DNA Pol III.',
        primer: 'Primer RNA (DnaG): fornece extremidade 3\'-OH livre para início das DNA polimerases.',
        lag: 'Fragmentos de Okazaki: blocos descontínuos sintetizados em 5\'→3\' (sentido oposto ao avanço da forquilha).',
        lig: 'Maturação: DNA Pol I troca o primer RNA por DNA e DNA Ligase sela covalentemente o fosfodiéster.'
      }
    },
    euk: {
      key: 'euk',
      label: 'Eucarioto (Homo sapiens)',
      okazakiLen: 3,
      kicker: 'ORC · Topo I/II · Helicase CMG · RPA · Pol α-Primase · Pol ε & δ · FEN1 · Ligase I',
      initLabel: 'ORC',
      initHel: 'MCM',
      initDesc: 'Complexo ORC/Cdc6/Cdt1 recruta duplo-hexâmero MCM para origem eucariótica',
      hel: 'CMG',
      helFull: 'Helicase CMG (Cdc45-MCM-GINS, transloca 3\'→5\' no molde líder)',
      helLeg: 'Helicase CMG',
      topo: 'TOPO',
      topoFull: 'Topoisomerase I/II',
      topoLeg: 'Topoisomerase I/II',
      ssb: 'RPA',
      ssbFull: 'Heterotrímero RPA (estabiliza ssDNA parental)',
      ssbLeg: 'RPA (ssDNA)',
      primase: 'Pol α',
      primaseLeg: 'Primer RNA (Pol α)',
      polLead: 'Pol ε ▶',
      polLeadLeg: 'Fita Líder (Pol ε ▶)',
      polLag: '◀ Pol δ',
      polLagLeg: 'Okazaki (◀ Pol δ)',
      primerFix: 'Pol δ/FEN1',
      primerFixFull: 'FEN1 cliva o RNA flap e Pol δ preenche com DNA',
      ligase: 'Ligase I',
      ligLeg: 'Pol δ/FEN1 + Ligase I',
      subLag: 'Okazaki 3 nt · Pol α · δ/FEN1',
      subFork: 'CMG (inf.) · Topo I/II · RPA',
      subLead: 'Pol ε Contínua',
      focusNotes: {
        tpl: 'Moldes parentais: esqueletos fosfodiéster contínuos preservados enquanto pontes H são separadas.',
        hel: 'Helicase CMG: acopla-se ao molde líder (3\'→5\') abrindo a dupla-hélice eucariótica.',
        coil: 'Superenrolamento positivo (+): cruzamentos helicoidais apertados das fitas parentais antes da Topoisomerase.',
        topo: 'Topoisomerase I/II: alivia a torção positiva e pré-catenanos durante o avanço da forquilha.',
        ssb: 'Complexo RPA: protege a fita molde simples (ssDNA) superior até a entrada da Pol α-Primase.',
        lead: 'Fita Líder: inicia com primer RNA 5\' (Pol α) e estende continuamente pela DNA Pol ε.',
        primer: 'Primer RNA (Pol α-Primase): oligo de RNA inicial exigido por todas as DNA polimerases.',
        lag: 'Fragmentos de Okazaki: blocos curtos (~100–200 nt in vivo; escala 3 nt aqui) sintetizados pela Pol δ.',
        lig: 'Maturação: FEN1/RNase H1 remove o RNA, Pol δ preenche DNA e Ligase I sela o nick fosfodiéster.'
      }
    }
  };

  const repl = {
    dna: '', wildDna: '', comp: '', idx: 0, animP: 0, rafId: 0,
    playing: false, timers: [], sceneSvg: null, org: 'prok', eukCtx: 'internal', forkDir: 'right',
    mismatchCol: -1, mismatchPhase: 0, mismatchRaf: 0,
    cpHits: 0, cpTotal: 0, askedSteps: new Set(), resumeAfterCp: false, manualIdx: 0
  };
  const getOrg = () => ORG_MODELS[repl.org] || ORG_MODELS.prok;

  const openMolPopover = (kind, meta = {}) => {
    const info = buildMolecularPopoverInfo(kind, getOrg(), meta);
    if (!info) return;
    if (statusEl) statusEl.textContent = `${info.title} (${info.dir}): ${info.body}`;
    if (!molPopoverEl) return;
    if (popTitleEl) popTitleEl.textContent = info.title;
    if (popDirEl) popDirEl.textContent = info.dir;
    if (popBodyEl) popBodyEl.textContent = info.body;
    molPopoverEl.hidden = false;
  };
  const closeMolPopover = () => {
    if (molPopoverEl) molPopoverEl.hidden = true;
  };

  const applyOrganismMeta = () => {
    const o = getOrg();
    if (prokBtn) {
      prokBtn.classList.toggle('active', o.key === 'prok');
      prokBtn.setAttribute('aria-pressed', String(o.key === 'prok'));
    }
    if (eukBtn) {
      eukBtn.classList.toggle('active', o.key === 'euk');
      eukBtn.setAttribute('aria-pressed', String(o.key === 'euk'));
    }
    if (eukCtxWrap) eukCtxWrap.hidden = o.key !== 'euk';
    if (eukInternalBtn) {
      const isInt = repl.eukCtx === 'internal';
      eukInternalBtn.classList.toggle('active', isInt);
      eukInternalBtn.setAttribute('aria-pressed', String(isInt));
    }
    if (eukTelomereBtn) {
      const isTel = repl.eukCtx === 'telomere';
      eukTelomereBtn.classList.toggle('active', isTel);
      eukTelomereBtn.setAttribute('aria-pressed', String(isTel));
    }
    if (kickerEl) kickerEl.textContent = o.kicker;
    if (legHelEl) legHelEl.textContent = `${o.hel} + ${o.primase}`;
    if (legTopoEl) legTopoEl.textContent = `Torção+ · ${o.topoFull}`;
    if (legSsbEl) legSsbEl.textContent = o.ssbLeg;
    if (legLeadEl) legLeadEl.textContent = o.polLeadLeg;
    if (legLagEl) legLagEl.textContent = `Okazaki (${o.polLag}) · ${o.primerFix} + ${o.ligase}`;
    if (subLagEl) subLagEl.textContent = o.subLag;
    if (subForkEl) subForkEl.textContent = o.subFork;
    if (subLeadEl) subLeadEl.textContent = o.subLead;
  };

  const clearTimers = () => {
    repl.timers.forEach(clearTimeout);
    repl.timers = [];
    if (repl.rafId) {
      cancelAnimationFrame(repl.rafId);
      repl.rafId = 0;
    }
    if (repl.mismatchRaf) {
      cancelAnimationFrame(repl.mismatchRaf);
      repl.mismatchRaf = 0;
    }
    repl.mismatchCol = -1;
    repl.mismatchPhase = 0;
  };

  const setPlayUI = (playing) => {
    repl.playing = playing;
    if (!playBtn) return;
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar'
      : '<i class="fas fa-play" aria-hidden="true"></i> Reproduzir';
  };

  const BASE_COLORS = { A: 'var(--base-a)', T: 'var(--base-t)', C: 'var(--base-c)', G: 'var(--base-g)', U: 'var(--base-u)' };

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / Math.max(0.0001, e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  // Constrói o contorno complementar chave-fechadura ancorado diretamente na curva da fita fosfodiéster [yL, yC, yR]
  const buildBaseShapePath = (x, span, yTip, relief, hw, sgn, b) => {
    const xL = (x - hw).toFixed(1);
    const xR = (x + hw).toFixed(1);
    const xM = x.toFixed(1);
    const clampSide = (ySide, yBound) => (sgn > 0 ? Math.min(ySide, yBound) : Math.max(ySide, yBound));
    const yTipM = yTip;
    const yShoulder = clampSide(yTip - sgn * relief, yTipM);
    const rL = clampSide(span[0], b === 'G' || b === 'T' || b === 'U' ? yTipM : yShoulder).toFixed(1);
    const rC = clampSide(span[1], yTipM - sgn * 1.5).toFixed(1);
    const rR = clampSide(span[2], b === 'G' || b === 'T' || b === 'U' ? yTipM : yShoulder).toFixed(1);
    const tipStr = yTipM.toFixed(1);
    const shStr = yShoulder.toFixed(1);

    if (b === 'C') {
      return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${shStr} L ${xM} ${tipStr} L ${xL} ${shStr} Z`;
    }
    if (b === 'G') {
      const yV = (yTipM - sgn * relief).toFixed(1);
      return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${tipStr} L ${xM} ${yV} L ${xL} ${tipStr} Z`;
    }
    if (b === 'A') {
      const yQ = (yTipM + sgn * relief * 0.72).toFixed(1);
      return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${shStr} Q ${xM} ${yQ} ${xL} ${shStr} Z`;
    }
    const yQ = (yTipM - sgn * relief * 1.85).toFixed(1);
    return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${tipStr} Q ${xM} ${yQ} ${xL} ${tipStr} Z`;
  };

  // Contorno simétrico local (ancorado em (0,0) -> +sgn*hLen) para rotação perpendicular rígida na forquilha aberta
  const buildLocalBasePath = (hLen, relief, hw, sgn, b) => {
    const xL = (-hw).toFixed(1);
    const xR = hw.toFixed(1);
    const vBase = (sgn * 2.4).toFixed(1);
    const vTip = (sgn * hLen).toFixed(1);
    const vSh = (sgn * Math.max(3.5, hLen - relief)).toFixed(1);
    if (b === 'C') {
      return `M ${xL} ${vBase} L ${xR} ${vBase} L ${xR} ${vSh} L 0 ${vTip} L ${xL} ${vSh} Z`;
    }
    if (b === 'G') {
      const vV = (sgn * Math.max(3.5, hLen - relief)).toFixed(1);
      return `M ${xL} ${vBase} L ${xR} ${vBase} L ${xR} ${vTip} L 0 ${vV} L ${xL} ${vTip} Z`;
    }
    if (b === 'A') {
      const vQ = (sgn * (hLen + relief * 0.72)).toFixed(1);
      return `M ${xL} ${vBase} L ${xR} ${vBase} L ${xR} ${vSh} Q 0 ${vQ} ${xL} ${vSh} Z`;
    }
    const vQ = (sgn * Math.max(3.0, hLen - relief * 1.85)).toFixed(1);
    return `M ${xL} ${vBase} L ${xR} ${vBase} L ${xR} ${vTip} Q 0 ${vQ} ${xL} ${vTip} Z`;
  };

  const drawSingleBaseShape = (targetArr, x, span, yTip, relief, hw, sgn, base, col, isPrimerHighlight, opacity) => {
    const hCenter = (yTip - span[1]) * sgn;
    if (hCenter < 3.0 || opacity <= 0.02) return;
    const stroke = isPrimerHighlight
      ? ' stroke="var(--surface)" stroke-width="1.4"'
      : ' stroke="rgba(15,23,42,0.12)" stroke-width="0.65"';
    targetArr.push(`<path d="${buildBaseShapePath(x, span, yTip, relief, hw, sgn, base)}" fill="${col}"${stroke} opacity="${opacity.toFixed(2)}"/>`);
    const fontFade = Math.min(1, Math.max(0, (hCenter - 10.0) / 5.5)) * opacity;
    if (fontFade > 0.08) {
      const textFrac = (base === 'G' || base === 'T' || base === 'U') ? 0.42 : 0.50;
      const textY = span[1] + (yTip - span[1]) * textFrac + 2.7;
      targetArr.push(`<text x="${x.toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="#fff" opacity="${fontFade.toFixed(2)}">${base}</text>`);
    }
  };

  // Desenha base rígida rotacionada perpendicularmente à fita aberta, mantendo a letra horizontal a 0°
  const drawRotatedBaseShape = (targetArr, x, yAttach, angleDeg, hLen, relief, hw, sgn, base, col, isPrimerHighlight, opacity) => {
    if (hLen < 3.0 || opacity <= 0.02) return;
    const stroke = isPrimerHighlight
      ? ' stroke="var(--surface)" stroke-width="1.4"'
      : ' stroke="rgba(15,23,42,0.12)" stroke-width="0.65"';
    targetArr.push(
      `<path transform="translate(${x.toFixed(1)}, ${yAttach.toFixed(1)}) rotate(${angleDeg.toFixed(1)})" d="${buildLocalBasePath(hLen, relief, hw, sgn, base)}" fill="${col}"${stroke} opacity="${opacity.toFixed(2)}"/>`
    );
    const fontFade = Math.min(1, Math.max(0, (hLen - 10.0) / 5.5)) * opacity;
    if (fontFade > 0.08) {
      const textFrac = (base === 'G' || base === 'T' || base === 'U') ? 0.42 : 0.50;
      const rad = (angleDeg * Math.PI) / 180;
      const nx = -sgn * Math.sin(rad);
      const ny = sgn * Math.cos(rad);
      const tx = x + nx * (hLen * textFrac);
      const ty = yAttach + ny * (hLen * textFrac) + 2.7;
      targetArr.push(`<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="#fff" opacity="${fontFade.toFixed(2)}">${base}</text>`);
    }
  };

  // Calcula ângulo tangente local da fita com guarda contra divisão por zero e clamp seguro
  const computeStrandAngle = (samples, x, key) => {
    if (!samples || samples.length < 2) return 0;
    const xMin = samples[0].x;
    const xMax = samples[samples.length - 1].x;
    const xL = Math.max(xMin, x - 6);
    const xR = Math.min(xMax, x + 6);
    const dx = xR - xL;
    if (dx < 0.05) return 0;
    const sL = sampleRibbonAt(samples, xL);
    const sR = sampleRibbonAt(samples, xR);
    const dy = (sR[key] ?? 0) - (sL[key] ?? 0);
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) return 0;
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    return Math.max(-46, Math.min(46, deg));
  };

  // Bases nitrogenadas 3D com ordenação frente/trás no dúplex e rotação perpendicular rígida na fita aberta
  const drawPairCapsules = (
    target, x, spanTop, spanBot, topB, botB, isPrimerTop, isPrimerBot, isWaitBot,
    hbCount, opacity = 1, opacityBot = null, angleTop = 0, angleBot = 0, depthTop = 1, depthBot = 1
  ) => {
    const backTarget = target.back || target;
    const frontTarget = target.front || target;
    const opTop = opacity;
    const opBot = opacityBot ?? opacity;
    const topArr = Array.isArray(spanTop) ? spanTop : [spanTop, spanTop, spanTop];
    const botArr = Array.isArray(spanBot) ? spanBot : [spanBot, spanBot, spanBot];
    const yTopC = topArr[1];
    const yBotC = botArr[1];
    const gap = Math.abs(yBotC - yTopC);
    if (gap < 11 || Math.max(opTop, opBot) <= 0.02) return;
    const sgn = yBotC >= yTopC ? 1 : -1;
    const hw = 9.5 * (0.76 + 0.24 * Math.min(1, gap / 46));
    const center = (yTopC + yBotC) / 2;
    const hbHalf = Math.min(5.2, Math.max(2.6, gap * 0.16));
    // Em abertura de forquilha (gap > 64), base mantém comprimento anatômico fixo e gira perpendicular à fita
    const splitT = smoothstep(64, 86, gap);
    const maxArm = 18.5;
    const pairedTipTop = isWaitBot ? (yTopC + sgn * Math.min(maxArm, gap * 0.40)) : (center - sgn * hbHalf);
    const pairedTipBot = center + sgn * hbHalf;
    const splitTipTop = yTopC + sgn * maxArm;
    const splitTipBot = yBotC - sgn * maxArm;
    const yTipTop = pairedTipTop * (1 - splitT) + splitTipTop * splitT;
    const yTipBot = pairedTipBot * (1 - splitT) + splitTipBot * splitT;
    const hAvail = Math.abs(yTipTop - yTopC);
    const relief = Math.min(5.0, Math.max(1.2, hAvail * 0.36));

    const colTop = BASE_COLORS[isPrimerTop ? 'U' : topB] || 'var(--muted)';
    const colBot = BASE_COLORS[isPrimerBot ? 'U' : botB] || 'var(--muted)';

    const topIsBack = splitT < 0.15 && depthTop < -0.15;
    const botIsBack = splitT < 0.15 && depthBot < -0.15;
    const topDest = topIsBack ? backTarget : frontTarget;
    const botDest = botIsBack ? backTarget : frontTarget;
    const topOpFinal = topIsBack ? opTop * 0.78 : opTop;
    const botOpFinal = botIsBack ? opBot * 0.78 : opBot;

    const effAngTop = angleTop * splitT;
    const effAngBot = angleBot * splitT;
    if (Math.abs(effAngTop) > 1.2 || splitT > 0.25) {
      drawRotatedBaseShape(topDest, x, yTopC, effAngTop, hAvail, relief, hw, sgn, topB, colTop, isPrimerTop, topOpFinal);
    } else {
      drawSingleBaseShape(topDest, x, topArr, yTipTop, relief, hw, sgn, topB, colTop, isPrimerTop, topOpFinal);
    }

    if (!isWaitBot && opBot > 0.02) {
      const hAvailBot = Math.abs(yTipBot - yBotC);
      if (Math.abs(effAngBot) > 1.2 || splitT > 0.25) {
        drawRotatedBaseShape(botDest, x, yBotC, effAngBot, hAvailBot, relief, hw, -sgn, botB, colBot, isPrimerBot, botOpFinal);
      } else {
        drawSingleBaseShape(botDest, x, botArr, yTipBot, relief, hw, -sgn, botB, colBot, isPrimerBot, botOpFinal);
      }

      // Pontes de H: atenuam suavemente nos cruzamentos da hélice e rompem ao abrir a bolha
      const crossFade = smoothstep(18, 26, gap);
      const hbFade = crossFade * (1 - smoothstep(56, 76, gap));
      if (hbFade > 0.04) {
        for (let d = 0; d < hbCount; d++) {
          const dxDot = (d - (hbCount - 1) / 2) * 3.4;
          frontTarget.push(`<circle cx="${(x + dxDot).toFixed(1)}" cy="${center.toFixed(1)}" r="1.3" fill="var(--muted)" opacity="${(0.85 * Math.min(opTop, opBot) * hbFade).toFixed(2)}"/>`);
        }
      }
    }
  };

  // Distribuidor anti-colisão horizontal em 2 subfaixas independentes (sem sobreposição vertical)
  const renderCalloutLane = (items, baseY, altOffset, maxWidth = 9999) => {
    const sorted = [...items].sort((a, b) => a.x - b.x);
    const lastX = [-999, -999];
    const out = [];
    for (const it of sorted) {
      const w = Math.max(34, it.text.length * 5.8 + 12);
      const cx = Math.max(w / 2 + 6, Math.min(maxWidth - w / 2 - 6, it.x));
      const pad = w * 0.5 + 8;
      let lane = 0;
      if (cx - lastX[0] < pad) {
        lane = (cx - lastX[1] >= pad || lastX[1] <= lastX[0]) ? 1 : 0;
      }
      const y = baseY + lane * altOffset;
      lastX[lane] = cx + w * 0.5;
      out.push(
        `<g transform="translate(${cx.toFixed(1)}, ${y.toFixed(1)})">`,
        `<rect x="${(-w / 2).toFixed(1)}" y="-7" width="${w.toFixed(1)}" height="14" rx="7" fill="${it.bg}" stroke="${it.stroke || it.bg}" stroke-width="1"/>`,
        `<text x="0" y="2.7" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="${it.fg || '#fff'}">${it.text}</text>`,
        `</g>`
      );
    }
    return out.join('');
  };

  const ensureSceneSvg = () => {
    if (!forkTrack) return null;
    if (!repl.sceneSvg || !forkTrack.contains(repl.sceneSvg)) {
      forkTrack.textContent = '';
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.id = 'repl-scene-svg';
      svg.setAttribute('class', 'repl-scene-svg');
      svg.setAttribute('height', '330');
      svg.setAttribute('role', 'region');
      svg.setAttribute('aria-label', 'Forquilha de replicação semiconservativa do DNA');

      // Gradientes 3D estáticos declarados uma única vez (usam variáveis CSS para reagir ao tema escuro)
      const defs = document.createElementNS(SVG_NS, 'defs');
      defs.innerHTML = [
        '<linearGradient id="repl-grad-topo" x1="0" y1="0" x2="0" y2="1">',
        '  <stop offset="0%" stop-color="var(--enz-topo)" stop-opacity="0.34"/>',
        '  <stop offset="50%" stop-color="var(--surface)" stop-opacity="0.16"/>',
        '  <stop offset="100%" stop-color="var(--enz-topo)" stop-opacity="0.42"/>',
        '</linearGradient>',
        '<linearGradient id="repl-grad-hel" x1="0" y1="0" x2="1" y2="1">',
        '  <stop offset="0%" stop-color="var(--enz-hel)" stop-opacity="0.24"/>',
        '  <stop offset="100%" stop-color="var(--enz-hel)" stop-opacity="0.08"/>',
        '</linearGradient>'
      ].join('');
      svg.appendChild(defs);

      const rootG = document.createElementNS(SVG_NS, 'g');
      rootG.id = 'repl-scene-root';
      const layers = [
        'origin', 'back', 'enz-back', 'rungs-back', 'halo', 'rungs',
        'front', 'enz-front', 'cols', 'callouts-top', 'callouts-bot'
      ];
      repl.layerEls = {};
      layers.forEach((name) => {
        const g = document.createElementNS(SVG_NS, 'g');
        g.id = `repl-layer-${name}`;
        rootG.appendChild(g);
        repl.layerEls[`repl-layer-${name}`] = g;
      });
      svg.appendChild(rootG);
      repl.sceneRoot = rootG;
      forkTrack.appendChild(svg);
      repl.sceneSvg = svg;
    }
    return repl.sceneSvg;
  };

  // Ciclo completo 3 fases: aproximação dNTP/rNTP (3P) -> acoplamento no sítio -> liberação de pirofosfato PPi
  const drawSubstrateArrive = (layerArr, tx, ty, base, isRna, progress, isTopDuplex) => {
    if (progress <= 0.02 || progress >= 0.99) return;
    const dirY = isTopDuplex ? 1 : -1; // entra e libera PPi pelo lúmen interno aberto da forquilha
    const col = BASE_COLORS[isRna ? 'U' : base] || 'var(--strand-lead)';

    // Fase 1 & 2: chegada do dNTP/rNTP com 3 fosfatos (α, β, γ) em 0.02 -> 0.58
    if (progress < 0.64) {
      const t = smoothstep(0.02, 0.52, progress);
      const sx = tx - 16 * (1 - t);
      const sy = ty + dirY * 44 * (1 - t);
      const fade = progress < 0.14
        ? smoothstep(0.02, 0.14, progress)
        : (progress > 0.50 ? (1 - smoothstep(0.50, 0.64, progress)) : 1);
      const scale = 0.85 + 0.15 * t;
      const w = 13.5 * scale;
      const h = 15.5 * scale;
      const tpY = sy + dirY * (h / 2 + 3.2);
      layerArr.push(
        `<g opacity="${(0.96 * fade).toFixed(2)}">`,
        `<line x1="${sx.toFixed(1)}" y1="${(sy - dirY * 8).toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${col}" stroke-width="1.2" stroke-dasharray="2.4 2" opacity="0.5"/>`,
        `<rect x="${(sx - w / 2).toFixed(1)}" y="${(sy - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3.4" fill="${col}" stroke="var(--surface)" stroke-width="1.25"/>`,
        `<text x="${sx.toFixed(1)}" y="${(sy + 2.8).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="#fff">${base}</text>`,
        `<circle cx="${(sx - 3.8).toFixed(1)}" cy="${tpY.toFixed(1)}" r="1.55" fill="var(--supercoil)"/>`,
        `<circle cx="${sx.toFixed(1)}" cy="${tpY.toFixed(1)}" r="1.55" fill="var(--supercoil)"/>`,
        `<circle cx="${(sx + 3.8).toFixed(1)}" cy="${tpY.toFixed(1)}" r="1.55" fill="var(--supercoil)"/>`,
        `</g>`
      );
    }

    // Fase 3: clivagem fosfodiéster 5'→3' & liberação do dímero pirofosfato (PPi) em 0.56 -> 0.99
    if (progress >= 0.56) {
      const pT = smoothstep(0.56, 0.98, progress);
      const pFade = (progress < 0.66 ? smoothstep(0.56, 0.66, progress) : 1) * (1 - smoothstep(0.82, 0.99, progress));
      if (pFade > 0.04) {
        const px = tx + 11 * pT;
        const py = ty + dirY * (14 + 26 * pT);
        layerArr.push(
          `<g opacity="${pFade.toFixed(2)}">`,
          `<circle cx="${(px - 2.3).toFixed(1)}" cy="${py.toFixed(1)}" r="1.75" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.6"/>`,
          `<circle cx="${(px + 2.3).toFixed(1)}" cy="${py.toFixed(1)}" r="1.75" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.6"/>`,
          `<line x1="${(px - 1.5).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + 1.5).toFixed(1)}" y2="${py.toFixed(1)}" stroke="var(--supercoil)" stroke-width="1.2"/>`,
          `<text x="${(px + 6).toFixed(1)}" y="${(py + 2.1).toFixed(1)}" font-size="6.1" font-weight="700" font-family="var(--font-mono)" fill="var(--supercoil)">PPi</text>`,
          `</g>`
        );
      }
    }
  };

  // Limites exatos da máquina de estados para qualquer n e okLen (delegado ao motor puro)
  const getStepLimits = (n, okLen) => computeReplicationStepLimits(n, okLen);

  // Fita fosfodiéster 3D (+20% espessura) em 4 faixas de profundidade, sombra traseira e brilho especular frontal
  const drawHelicalRibbon = (samples, getYs, colorA, colorB, backArr, haloArr, frontArr, drawA = true, drawB = true, getDepths = null, focusA = null, focusB = null) => {
    if (samples.length < 2) return;
    const emitStrand = (idx, colorSpec, focusTag) => {
      const fAttr = focusTag ? ` data-focus="${focusTag}"` : '';
      let runKey = '';
      let runFront = false;
      let runFlat = true;
      let runBand = 2;
      let runCol = '';
      let pts = [];
      const widths = [4.0, 4.7, 5.4, 6.1];
      const opacities = [0.48, 0.70, 0.94, 1.0];
      const flush = () => {
        if (pts.length < 2) return;
        const d = `M ${pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')}`;
        if (!runFront) {
          backArr.push(`<path${fAttr} d="${d}" fill="none" stroke="rgba(15,23,42,0.16)" stroke-width="${(widths[runBand] + 1.2).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacities[runBand]}"/>`);
          backArr.push(`<path${fAttr} d="${d}" fill="none" stroke="${runCol}" stroke-width="${widths[runBand]}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacities[runBand]}"/>`);
        } else {
          if (!runFlat) {
            haloArr.push(`<path d="${d}" fill="none" stroke="var(--bg)" stroke-width="10.4" stroke-linecap="round" stroke-linejoin="round"/>`);
          }
          frontArr.push(`<path${fAttr} d="${d}" fill="none" stroke="${runCol}" stroke-width="${widths[runBand]}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacities[runBand]}"/>`);
          if (runBand === 3 && !runFlat) {
            frontArr.push(`<path${fAttr} d="${d}" fill="none" stroke="rgba(255,255,255,0.40)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`);
          }
        }
      };
      for (let k = 0; k < samples.length - 1; k++) {
        const a = samples[k];
        const b = samples[k + 1];
        const y1 = getYs(a)[idx];
        const y2 = getYs(b)[idx];
        const isFlat = Math.abs(a.amp) < 0.5 && Math.abs(b.amp) < 0.5;
        const signedD = getDepths
          ? (getDepths(a)[idx] + getDepths(b)[idx]) * 0.5
          : ((idx === 0 ? 1 : -1) * (a.depth + b.depth) * 0.5);
        const isFront = isFlat || signedD >= 0;
        const band = isFlat ? 2 : (signedD < -0.45 ? 0 : (signedD < 0 ? 1 : (signedD < 0.48 ? 2 : 3)));
        const col = typeof colorSpec === 'function' ? colorSpec(a, b) : colorSpec;
        const key = `${isFront ? 1 : 0}|${isFlat ? 1 : 0}|${band}|${col}`;
        if (pts.length === 0) {
          runKey = key;
          runFront = isFront;
          runFlat = isFlat;
          runBand = band;
          runCol = col;
          pts = [[a.x, y1], [b.x, y2]];
        } else if (key === runKey) {
          pts.push([b.x, y2]);
        } else {
          flush();
          runKey = key;
          runFront = isFront;
          runFlat = isFlat;
          runBand = band;
          runCol = col;
          pts = [[a.x, y1], [b.x, y2]];
        }
      }
      flush();
    };
    if (drawA) emitStrand(0, colorA, focusA);
    if (drawB) emitStrand(1, colorB, focusB);
  };

  // Desenha grupos fosfato ancorados nas coordenadas fixas das ligações fosfodiéster (r proporcional à fita +20%)
  const emitFixedPhosphates = (samples, startX, pitch, n, getYs, colorA, colorB, backArr, frontArr, drawA, drawB, skipFnA, skipFnB, getDepths = null) => {
    if (!samples.length) return;
    const xMin = samples[0].x;
    const xMax = samples[samples.length - 1].x;
    for (let i = -1; i < n - 1; i++) {
      const bx = startX + i * pitch + pitch / 2;
      if (bx < xMin - 0.5 || bx > xMax + 0.5) continue;
      const s = sampleRibbonAt(samples, bx);
      const [ya, yb] = getYs(s);
      const isFlat = Math.abs(s.amp) < 0.5;
      const dA = getDepths ? getDepths(s)[0] : s.depth;
      const dB = getDepths ? getDepths(s)[1] : -s.depth;
      const frontA = isFlat || dA >= 0;
      const frontB = isFlat || dB >= 0;
      if (drawA && !(skipFnA && skipFnA(i))) {
        (frontA ? frontArr : backArr).push(`<circle cx="${bx.toFixed(1)}" cy="${ya.toFixed(1)}" r="2.8" fill="var(--surface)" stroke="${colorA}" stroke-width="1.55" opacity="${frontA ? '1' : '0.68'}"/>`);
      }
      if (drawB && !(skipFnB && skipFnB(i))) {
        (frontB ? frontArr : backArr).push(`<circle cx="${bx.toFixed(1)}" cy="${yb.toFixed(1)}" r="2.8" fill="var(--surface)" stroke="${colorB}" stroke-width="1.55" opacity="${frontB ? '1' : '0.68'}"/>`);
      }
    }
  };

  // Cena SVG 100% homogênea orientada continuamente por animP (zero saltos ou piscadas)
  const renderReplicationScene = (animP) => {
    const svg = ensureSceneSvg();
    const n = repl.dna.length;
    if (!svg || n <= 0) return;

    const o = getOrg();
    const okLen = o.okazakiLen;
    const limits = getStepLimits(n, okLen);
    const pos = repl.idx;
    const isAtComplete = animP >= limits.completeOpen + 0.001;
    const mode = animP < 0.001 ? 'init' : (isAtComplete ? 'complete' : 'forking');

    const pitch = 29;
    const startX = 48;
    const colX = (i) => startX + i * pitch;
    const xEnd = colX(n - 1) + 18;
    const isTelomereActive = o.key === 'euk' && repl.eukCtx === 'telomere';
    const totalW = Math.max(820, xEnd + (isTelomereActive ? 116 : 24));
    const yMid = 165;

    svg.setAttribute('width', String(totalW));
    svg.setAttribute('viewBox', `0 0 ${totalW} 330`);

    // Classes síncronas no DOM preservando contrato dos controles & Playwright
    const syncOpen = pos === 0 ? 0 : Math.min(n, pos - 1);
    const syncFork = pos >= 1 && pos <= n ? pos - 1 : -1;
    const isLeftFork = repl.forkDir === 'left';
    trackFrame?.classList.toggle('is-pre-fork', pos === 0);
    trackFrame?.classList.toggle('is-pre-synth', pos <= 1);
    trackFrame?.classList.toggle('is-right-closed', pos < limits.maxPos);
    trackFrame?.classList.toggle('is-complete', pos >= limits.maxPos);
    trackFrame?.classList.toggle('is-left-fork', isLeftFork);
    if (repl.sceneRoot) {
      repl.sceneRoot.setAttribute('transform', isLeftFork ? `translate(${totalW}, 330) scale(-1, -1)` : '');
    }
    const setEndTxt = (sel, txt) => {
      const el = trackFrame?.querySelector(sel);
      if (el) el.textContent = txt;
    };
    setEndTxt('.repl-side-ends-left .is-row-fork', isLeftFork ? '←Y' : 'Ori');
    setEndTxt('.repl-side-ends-right .is-row-fork', isLeftFork ? 'Ori' : 'Y→');
    setEndTxt('.repl-side-ends-left .is-row-tpl-top', isLeftFork ? "←3'" : "5'→");
    setEndTxt('.repl-side-ends-right .is-row-tpl-top', isLeftFork ? "5'←" : "→3'");
    setEndTxt('.repl-side-ends-left .is-row-lag', isLeftFork ? "5'→" : "3'←");
    setEndTxt('.repl-side-ends-right .is-row-lag', isLeftFork ? "→3'" : "←5'");
    setEndTxt('.repl-side-ends-left .is-row-lead', isLeftFork ? "←3'" : "5'→");
    setEndTxt('.repl-side-ends-right .is-row-lead', isLeftFork ? "5'←" : "→3'");
    setEndTxt('.repl-side-ends-left .is-row-tpl-bot', isLeftFork ? "←5'" : "3'→");
    setEndTxt('.repl-side-ends-right .is-row-tpl-bot', isLeftFork ? "3'←" : "→5'");

    // Variáveis 100% contínuas derivadas de animP
    const entryT = smoothstep(0, 1, Math.min(1, animP));
    const opCont = Math.max(0, animP - 1);
    const forkFloat = Math.min(n + 0.65, Math.max(0, opCont));
    const closeT = animP > limits.completeOpen ? Math.max(0, Math.min(1, animP - limits.completeOpen)) : 0;

    // Separação passo-a-passo contínua sem descontinuidade no contorno prevOpen -> currAnimOpen
    const prevOpen = animP <= 1 ? 0 : Math.floor(Math.max(0, opCont - 1e-6));
    const stepFrac = animP <= 1 ? entryT : Math.max(0, Math.min(1, opCont - prevOpen));
    const currStepOpen = animP <= 1 ? 0 : Math.min(limits.completeOpen, prevOpen + 1);
    const effOpen = Math.min(n, currStepOpen);

    // Posição contínua do motor helicásico (da Origem 24 até colX(0)=48 em 0->1, depois deslizando até sair em xEnd)
    const forkX = animP <= 1
      ? 24 + (startX - 24) * entryT
      : startX + forkFloat * pitch;
    const boundary = animP <= 1 ? 0 : Math.min(n, Math.max(0, forkFloat - 0.5));
    const xOpenEnd = animP <= 1
      ? (startX - 12)
      : (forkFloat <= 0.5
        ? (startX - 12) + (forkFloat / 0.5) * 12
        : Math.min(xEnd, startX + boundary * pitch));

    // Topoisomerase entra suavemente em 0->1, acompanha 5 bases à frente e dissolve antes da extremidade livre
    const topoX = Math.min(xEnd - 6, startX + (forkFloat + 5) * pitch);
    const topoDropY = animP < 1 ? -34 * (1 - smoothstep(0.12, 0.90, animP)) : 0;
    let topoOp = 0;
    if (animP > 0.04 && forkFloat < n - 1.1) {
      const enterOp = animP < 1 ? smoothstep(0.12, 0.88, animP) : 1;
      const exitOp = forkFloat <= n - 5 ? 1 : (1 - smoothstep(n - 5, n - 1.1, forkFloat));
      topoOp = enterOp * exitOp;
    }

    const originLayer = [];
    const backLayer = [];
    const enzBackLayer = [];
    const rungsBackLayer = [];
    const haloLayer = [];
    const rungsLayer = [];
    const rungsTarget = { back: rungsBackLayer, front: rungsLayer };
    const frontLayer = [];
    const enzFrontLayer = [];
    const colMarkers = [];
    const topCallouts = [];
    const botCallouts = [];
    const GROOVE_OFFSET = 2.38; // ~136° (assimetria sulco maior / sulco menor do B-DNA real)

    // =========================================================================
    // 1. DUPLA-HÉLICE PARENTAL ORIGINAL (sempre ancorada em xEnd para 0 saltos em 0->1)
    // =========================================================================
    const parentStartCol = Math.ceil(boundary - 1e-6);
    if (parentStartCol < n && xOpenEnd < xEnd - 1) {
      const step = 4;
      const duplexStartX = animP <= 1 ? (startX - 12) : xOpenEnd;
      const xJoinHelix = Math.min(
        xEnd,
        animP <= 1
          ? startX + 0.65 * pitch
          : (forkFloat <= 0.5
            ? startX + (0.65 + 0.80 * (forkFloat / 0.5)) * pitch
            : xOpenEnd + 1.45 * pitch)
      );
      const pSamples = [];
      const wRelax = Math.PI / (3.8 * pitch);
      // Frequência fisiológica de superenrolamento (+) limitada — invariante ao comprimento n da sequência
      const wTight = Math.PI / (2.05 * pitch);
      const hasCoil = animP > 0.05 && topoOp > 0.04 && topoX > forkX + 16;

      // Sempre integra de trás para frente a partir de xEnd fixo -> zero deslocamento da hélice distal em init -> step 1!
      const xs = [];
      for (let x = duplexStartX; x < xEnd; x += step) xs.push(x);
      xs.push(xEnd);
      const phis = new Array(xs.length);
      const coils = new Array(xs.length);
      let phi = 0.35;
      const boundedPulse = 0.24 * Math.sin(animP * 0.78);
      for (let k = xs.length - 1; k >= 0; k--) {
        const cx = xs[k];
        let coilBlend = 0;
        if (hasCoil && cx < topoX - 2) {
          coilBlend = cx <= topoX - 18 ? 1 : (1 - smoothstep(topoX - 18, topoX - 2, cx));
        }
        const spinEnv = hasCoil && cx < topoX - 2 ? (1 - smoothstep(forkX - 10, topoX - 2, cx)) : 0;
        phis[k] = phi + boundedPulse * spinEnv * topoOp;
        coils[k] = coilBlend * topoOp * entryT;
        if (k > 0) {
          const dx = xs[k] - xs[k - 1];
          const midX = 0.5 * (xs[k] + xs[k - 1]);
          const midBlend = hasCoil && midX < topoX - 2
            ? (midX <= topoX - 18 ? 1 : (1 - smoothstep(topoX - 18, topoX - 2, midX))) * topoOp * entryT
            : 0;
          phi -= (wRelax + (wTight - wRelax) * midBlend) * dx;
        }
      }
      for (let k = 0; k < xs.length; k++) {
        const cx = xs[k];
        const c = coils[k];
        const amp = 33 - 6 * c;
        const yHelA = yMid - amp * Math.cos(phis[k]);
        const yHelB = yMid - amp * Math.cos(phis[k] + GROOVE_OFFSET);
        let yA = yHelA;
        let yB = yHelB;
        let dA = Math.sin(phis[k]);
        let dB = Math.sin(phis[k] + GROOVE_OFFSET);
        let ampLoc = amp;
        if (animP <= 1) {
          // Bolha cresce gradualmente de yHelA/yHelB na esquerda até (44, 286) conforme entryT 0 -> 1
          const armFactor = entryT * (1 - smoothstep(startX - 10, startX + 0.65 * pitch, cx));
          yA = yHelA * (1 - armFactor) + 44 * armFactor;
          yB = yHelB * (1 - armFactor) + 286 * armFactor;
          dA *= (1 - armFactor);
          dB *= (1 - armFactor);
          ampLoc = amp * (1 - armFactor) + 121 * armFactor;
        } else {
          const uZip = smoothstep(duplexStartX, xJoinHelix, cx);
          yA = 44 * (1 - uZip) + yHelA * uZip;
          yB = 286 * (1 - uZip) + yHelB * uZip;
          dA *= uZip;
          dB *= uZip;
          ampLoc = amp * uZip + 121 * (1 - uZip);
        }
        pSamples.push({
          x: cx, yA, yB, depthA: dA, depthB: dB, amp: ampLoc,
          coil: c > 0.15 && cx >= Math.max(forkX + 10, startX + 0.35 * pitch)
        });
      }

      if (pSamples.length > 1) {
        const stressPts = pSamples.filter(s => s.coil);
        if (stressPts.length > 1) {
          const dTop = `M ${stressPts.map(s => `${s.x.toFixed(1)} ${s.yA.toFixed(1)}`).join(' L ')}`;
          const dBot = `M ${stressPts.map(s => `${s.x.toFixed(1)} ${s.yB.toFixed(1)}`).join(' L ')}`;
          haloLayer.push(
            `<path data-focus="topo" d="${dTop}" fill="none" stroke="var(--supercoil)" stroke-width="11.5" stroke-linecap="round" opacity="${(0.24 * topoOp * entryT).toFixed(2)}"/>`,
            `<path data-focus="topo" d="${dBot}" fill="none" stroke="var(--supercoil)" stroke-width="11.5" stroke-linecap="round" opacity="${(0.24 * topoOp * entryT).toFixed(2)}"/>`
          );
          const scMidX = (stressPts[0].x + stressPts[stressPts.length - 1].x) / 2;
          if (stressPts[stressPts.length - 1].x - stressPts[0].x >= 26) {
            enzFrontLayer.push(
              `<text data-focus="topo" x="${scMidX.toFixed(1)}" y="${yMid - 36}" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--supercoil)" opacity="${(topoOp * entryT).toFixed(2)}">Torção (+)</text>`
            );
          }
        }
        drawHelicalRibbon(pSamples, (s) => [s.yA, s.yB], 'var(--tpl-top)', 'var(--tpl-bot)', backLayer, haloLayer, frontLayer, true, true, (s) => [s.depthA, s.depthB], 'tpl', 'tpl');
        emitFixedPhosphates(pSamples, startX, pitch, n, (s) => [s.yA, s.yB], 'var(--tpl-top)', 'var(--tpl-bot)', backLayer, frontLayer, true, true, null, null, (s) => [s.depthA, s.depthB]);
      }

      for (let i = parentStartCol; i < n; i++) {
        const cx = colX(i);
        const ptL = sampleRibbonAt(pSamples, cx - 9.5);
        const ptC = sampleRibbonAt(pSamples, cx);
        const ptR = sampleRibbonAt(pSamples, cx + 9.5);
        const botB = repl.dna[i];
        const topB = repl.comp[i];
        const hb = (botB === 'A' || botB === 'T') ? 2 : 3;
        const angA = computeStrandAngle(pSamples, cx, 'yA');
        const angB = computeStrandAngle(pSamples, cx, 'yB');
        drawPairCapsules(
          rungsTarget, cx,
          [ptL.yA, ptC.yA, ptR.yA],
          [ptL.yB, ptC.yB, ptR.yB],
          topB, botB, false, false, false, hb, 0.98, 0.98, angA, angB, ptC.depthA ?? 1, ptC.depthB ?? 1
        );
      }
    }

    // =========================================================================
    // 2. DUPLAS-HÉLICES SEMICONSERVADAS + MATURAÇÃO COMPLETA DE OKAZAKI
    // =========================================================================
    const semiEndCol = animP <= 1 ? -1 : Math.min(n - 1, Math.floor(boundary - 1e-6));

    // Estado bioquímico por bloco sincronizado estritamente com currStepOpen (sem pular último bloco!)
    const blockState = (fragStart) => {
      const fragEnd = Math.min(n, fragStart + okLen);
      const nextEnd = Math.min(n, fragEnd + okLen);
      const t = currStepOpen - fragEnd;
      const blockLen = fragEnd - fragStart;
      const hasSucc = fragEnd < n;
      const nextLen = hasSucc ? nextEnd - fragEnd : 0;
      const matStep = hasSucc ? nextEnd + nextLen : limits.stepMat;
      const isFinalStep = animP >= limits.completeOpen + 0.001;
      const fullySynth = isFinalStep || t >= blockLen - 1;
      const polTipIdx = isFinalStep
        ? fragStart
        : (t < 0 ? fragEnd : Math.max(fragStart, (fragEnd - 1) - t));
      const polFloat = isFinalStep
        ? fragStart
        : (t <= 0 ? (fragEnd - 1) : (t < blockLen ? (fragEnd - 1) - (t - 1 + smoothstep(0, 1, stepFrac)) : fragStart));
      const isLagPolActive = !isFinalStep && currStepOpen <= limits.stepLig && t >= 1 && t <= blockLen - 1;
      const isPrimerReplaced = isFinalStep || currStepOpen >= (hasSucc ? matStep : limits.stepLig);
      const isPol1Active = !isFinalStep && currStepOpen === (hasSucc ? matStep : limits.stepLig);
      const nickReadyNext = isFinalStep || !hasSucc || currStepOpen >= matStep + 1;
      return { fragEnd, nextEnd, t, blockLen, matStep, fullySynth, polTipIdx, polFloat, isLagPolActive, isPrimerReplaced, isPol1Active, nickReadyNext };
    };

    if (semiEndCol >= 0) {
      const xFirstLeft = startX - 12;
      const xRightArm = xOpenEnd;
      const activeBuffer = okLen + 5;
      const penultTwistEnd = Math.max(xFirstLeft, colX(Math.max(0, (n - 1) - activeBuffer)));
      // Enrola suavemente até além da última base (+44px) para manter helFactor=1.0 até o 3' terminal sem abrir as pontas
      const finalTwistEnd = n <= 2
        ? xFirstLeft
        : (isTelomereActive ? Math.max(xFirstLeft, colX(n - 2)) : xRightArm + 44);
      const matStartP = n + 1;
      const postForkT = animP > matStartP
        ? smoothstep(matStartP, limits.maxPos, animP)
        : 0;
      const leftTwistEndX = animP > matStartP
        ? penultTwistEnd + (finalTwistEnd - penultTwistEnd) * postForkT
        : (boundary >= okLen + 5.5 ? colX(Math.max(0, boundary - activeBuffer)) : -1);

      const step = 4;
      const semiSamples = [];
      const wSemi = Math.PI / (3.8 * pitch);
      let sPhi = 0.25;
      for (let x = xFirstLeft; x <= xRightArm + 0.5; x += step) {
        const cx = Math.min(x, xRightArm);
        const amp = 24;
        let helFactor = 0;
        let cosPA = 1;
        let cosPB = -1;
        let sinPA = 0;
        let sinPB = 0;
        if (leftTwistEndX > xFirstLeft && cx <= leftTwistEndX) {
          helFactor = 1 - smoothstep(leftTwistEndX - 36, leftTwistEndX, cx);
          cosPA = (1 - helFactor) + Math.cos(sPhi) * helFactor;
          cosPB = -(1 - helFactor) + Math.cos(sPhi + GROOVE_OFFSET) * helFactor;
          sinPA = Math.sin(sPhi) * helFactor;
          sinPB = Math.sin(sPhi + GROOVE_OFFSET) * helFactor;
          if (x < xRightArm) sPhi += wSemi * step;
        }
        const depthA = helFactor > 0.05 ? sinPA : 0;
        const depthB = helFactor > 0.05 ? sinPB : 0;
        const dyA = amp * cosPA;
        const dyB = amp * cosPB;
        semiSamples.push({
          x: cx,
          yTopA: 68 - dyA, yTopB: 68 - dyB,
          yBotA: 262 - dyA, yBotB: 262 - dyB,
          depthA, depthB, amp: helFactor * amp
        });
        if (x >= xRightArm) break;
      }

      if (semiSamples.length > 1) {
        // 2A. Fita Líder Inferior completa (cor exclusiva --strand-lead) + contas fosfato fixas
        drawHelicalRibbon(semiSamples, (s) => [s.yBotA, s.yBotB], 'var(--strand-lead)', 'var(--tpl-bot)', backLayer, haloLayer, frontLayer, true, true, (s) => [s.depthA, s.depthB], 'lead', 'tpl');
        emitFixedPhosphates(semiSamples, startX, pitch, n, (s) => [s.yBotA, s.yBotB], 'var(--strand-lead)', 'var(--tpl-bot)', backLayer, frontLayer, true, true, null, null, (s) => [s.depthA, s.depthB]);

        // 2B. Molde Superior parental contínuo + contas fosfato fixas
        drawHelicalRibbon(semiSamples, (s) => [s.yTopA, s.yTopB], 'var(--tpl-top)', 'var(--strand-lag)', backLayer, haloLayer, frontLayer, true, false, (s) => [s.depthA, s.depthB], 'tpl', 'lag');
        emitFixedPhosphates(semiSamples, startX, pitch, n, (s) => [s.yTopA, s.yTopB], 'var(--tpl-top)', 'var(--strand-lag)', backLayer, frontLayer, true, false, null, null, (s) => [s.depthA, s.depthB]);

        // 2C. Segmentos da Fita Tardia (Okazaki — cor exclusiva --strand-lag)
        const lagRanges = [];
        let curRange = null;
        for (let bs = 0; bs < n; bs += okLen) {
          const st = blockState(bs);
          if (st.t < 0 && mode !== 'complete') continue;
          const xL = (bs === 0 && st.fullySynth) ? xFirstLeft : (colX(st.polFloat) - 10);
          const xR = Math.min(xRightArm, colX(st.fragEnd - 1) + 12);
          if (xR <= xL + 2) continue;
          const prevSt = bs >= okLen ? blockState(bs - okLen) : null;
          if (curRange && prevSt && prevSt.nickReadyNext) {
            curRange.xR = xR;
          } else {
            if (curRange) lagRanges.push(curRange);
            curRange = { xL, xR };
          }
        }
        if (curRange) lagRanges.push(curRange);

        const unsealedNicks = new Set();
        for (let bs = okLen; bs < n; bs += okLen) {
          if (!blockState(bs - okLen).nickReadyNext) unsealedNicks.add(bs - 1);
        }
        lagRanges.forEach((rg) => {
          const segSamples = semiSamples.filter(s => s.x >= rg.xL - 2 && s.x <= rg.xR + 2);
          if (segSamples.length > 1) {
            drawHelicalRibbon(segSamples, (s) => [s.yTopA, s.yTopB], 'var(--tpl-top)', 'var(--strand-lag)', backLayer, haloLayer, frontLayer, false, true, (s) => [s.depthA, s.depthB], 'tpl', 'lag');
            emitFixedPhosphates(segSamples, startX, pitch, n, (s) => [s.yTopA, s.yTopB], 'var(--tpl-top)', 'var(--strand-lag)', backLayer, frontLayer, false, true, null, (idx) => unsealedNicks.has(idx), (s) => [s.depthA, s.depthB]);
          }
        });
      }

      const findSemiSpan = (cx) => {
        const sL = sampleRibbonAt(semiSamples, cx - 9.5);
        const sC = sampleRibbonAt(semiSamples, cx);
        const sR = sampleRibbonAt(semiSamples, cx + 9.5);
        return {
          sC,
          topA: [sL.yTopA ?? 44, sC.yTopA ?? 44, sR.yTopA ?? 44],
          topB: [sL.yTopB ?? 92, sC.yTopB ?? 92, sR.yTopB ?? 92],
          botA: [sL.yBotA ?? 238, sC.yBotA ?? 238, sR.yBotA ?? 238],
          botB: [sL.yBotB ?? 286, sC.yBotB ?? 286, sR.yBotB ?? 286]
        };
      };

      const leadPrimerFixStep = Math.min(okLen, limits.stepMat);
      const isFinalView = animP >= limits.completeOpen + 0.001;
      const isTelomereMode = o.key === 'euk' && repl.eukCtx === 'telomere';
      for (let i = 0; i <= semiEndCol; i++) {
        const cx = colX(i);
        const span = findSemiSpan(cx);
        const topB = repl.comp[i];
        const botB = repl.dna[i];
        const hb = (botB === 'A' || botB === 'T') ? 2 : 3;

        const fragStart = Math.floor(i / okLen) * okLen;
        const st = blockState(fragStart);
        const baseReady = isFinalView || (st.t >= 0 && i >= st.polTipIdx);
        const isPrimerCol = i === st.fragEnd - 1;
        const isTerminalGap = isTelomereMode && isFinalView && i === n - 1;
        const isLagPrimer = baseReady && isPrimerCol && !st.isPrimerReplaced && !isTerminalGap;
        const isPrimaseActive = !isFinalView && isPrimerCol && st.t === 0;
        const prevBlockReady = fragStart >= okLen && blockState(fragStart - okLen);

        // Fita Líder Inferior: fita molde sempre 100% opaca; dNTP encaixa suavemente após aproximação
        const dnaLeadB = COMP_DNA[botB] || topB;
        const isLeadPrimer = i === 0 && currStepOpen < leadPrimerFixStep && !isFinalView;
        const leadShowB = isLeadPrimer && dnaLeadB === 'T' ? 'U' : dnaLeadB;
        const isLeadActiveTarget = animP > 1 && animP <= n + 1 && i === effOpen - 1;
        const leadChildOp = isLeadActiveTarget ? smoothstep(0.45, 0.72, stepFrac) : 1;
        drawPairCapsules(
          rungsTarget, cx, span.botA, span.botB, leadShowB, botB, isLeadPrimer, false, false, hb,
          leadChildOp, 1, 0, 0, span.sC.depthA ?? 1, span.sC.depthB ?? 1
        );

        // Primase inicial na Fita Líder (i = 0) durante 0.45 -> 1.55 mostrando que ambas as fitas iniciam com RNA 5'
        if (i === 0 && animP >= 0.45 && animP <= 1.55) {
          const lpOp = smoothstep(0.45, 0.75, animP) * (1 - smoothstep(1.15, 1.55, animP));
          if (lpOp > 0.04) {
            enzFrontLayer.push(
              `<g data-focus="hel" opacity="${lpOp.toFixed(2)}">`,
              `<ellipse cx="${cx}" cy="222" rx="12" ry="7.2" fill="color-mix(in srgb, var(--enz-primase) 22%, transparent)" stroke="var(--enz-primase)" stroke-width="1.7"/>`,
              `<text x="${cx}" y="224.2" text-anchor="middle" font-size="6.1" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-primase)">${o.primase}</text>`,
              `</g>`
            );
          }
        }

        // Fita Tardia Superior: molde superior sempre 100% visível; novo nucleotídeo encaixa após chegada do substrato
        const dnaLagB = COMP_DNA[topB] || botB;
        const lagShowB = isLagPrimer && dnaLagB === 'T' ? 'U' : dnaLagB;
        const isNewlyAddedLag = !isFinalView && (
          (st.t === 0 && isPrimerCol) ||
          (st.isLagPolActive && i === st.polTipIdx)
        );
        const waitLagChild = isTerminalGap || !baseReady || (isNewlyAddedLag && stepFrac < 0.48);
        const lagChildOp = isNewlyAddedLag ? smoothstep(0.46, 0.74, stepFrac) : 1;
        // Crossfade orgânico U -> DNA quando Pol I / FEN1 atua sobre o primer 5' (com 5'-flap em Eucariotos)
        if (isPrimerCol && st.isPol1Active && !isFinalView && !(isTelomereMode && i === n - 1)) {
          const repT = smoothstep(0.35, 0.82, stepFrac);
          drawPairCapsules(rungsTarget, cx, span.topA, span.topB, topB, dnaLagB === 'T' ? 'U' : dnaLagB, false, true, false, hb, 1, 1 - repT, 0, 0, span.sC.depthA ?? 1, span.sC.depthB ?? 1);
          drawPairCapsules(rungsTarget, cx, span.topA, span.topB, topB, dnaLagB, false, false, false, hb, 1, repT, 0, 0, span.sC.depthA ?? 1, span.sC.depthB ?? 1);
          if (o.key === 'euk') {
            const flapOut = 1 - smoothstep(0.55, 0.96, stepFrac);
            const lift = 14 * smoothstep(0.08, 0.65, stepFrac);
            if (flapOut > 0.05) {
              enzFrontLayer.push(
                `<g class="repl-svg-enz-hit" data-enz="flap" data-focus="lag" tabindex="0" role="button" aria-label="FEN1 cliva 5'-flap de RNA" opacity="${flapOut.toFixed(2)}">`,
                `<path d="M ${(cx - 2).toFixed(1)} 90 Q ${(cx + 10).toFixed(1)} ${(82 - lift).toFixed(1)}, ${(cx + 18).toFixed(1)} ${(72 - lift).toFixed(1)}" fill="none" stroke="var(--base-u)" stroke-width="3.2" stroke-linecap="round"/>`,
                `<text x="${(cx + 19).toFixed(1)}" y="${(70 - lift).toFixed(1)}" font-size="6.2" font-weight="700" font-family="var(--font-mono)" fill="var(--base-u)">5'-flap ✂</text>`,
                `</g>`
              );
            }
          }
        } else {
          drawPairCapsules(rungsTarget, cx, span.topA, span.topB, topB, lagShowB, false, isLagPrimer, waitLagChild, hb, 1, lagChildOp, 0, 0, span.sC.depthA ?? 1, span.sC.depthB ?? 1);
        }
        // Marcador discreto de variante clínica da Bancada (ex.: HbS c.20A>T) copiada semiconservativamente
        if (repl.wildDna && repl.wildDna.length === n && repl.wildDna[i] !== repl.dna[i]) {
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit" data-enz="mut" data-focus="tpl" tabindex="0" role="button" aria-label="Posição variante clínica (${repl.wildDna[i]}→${repl.dna[i]})">`,
            `<circle cx="${cx}" cy="34" r="4.2" fill="var(--danger)" stroke="var(--surface)" stroke-width="1"/>`,
            `<text x="${cx}" y="36.2" text-anchor="middle" font-size="5.6" font-weight="700" fill="#fff">★</text>`,
            `<circle cx="${cx}" cy="296" r="4.2" fill="var(--danger)" stroke="var(--surface)" stroke-width="1"/>`,
            `<text x="${cx}" y="298.2" text-anchor="middle" font-size="5.6" font-weight="700" fill="#fff">★</text>`,
            `</g>`
          );
        }
        if (isTerminalGap) {
          topCallouts.push({ x: cx, text: "3' overhang", bg: 'var(--enz-topo)', fg: '#fff' });
          const extX = cx + 14;
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit" data-enz="tert" data-focus="lag" tabindex="0" role="button" aria-label="Telomerase (TERT + TERC) estende TTAGGG">`,
            `<path d="M ${cx} 44 H ${extX + 68}" fill="none" stroke="var(--tpl-top)" stroke-width="5.2" stroke-dasharray="4 2" stroke-linecap="round"/>`,
            `<text x="${extX + 34}" y="38" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--tpl-top)">5'-TTAGGG-3'</text>`,
            `<rect x="${cx - 10}" y="58" width="90" height="36" rx="9" fill="color-mix(in srgb, var(--enz-topo) 18%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.8"/>`,
            `<text x="${cx + 35}" y="72" text-anchor="middle" font-size="6.8" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-topo)">TERT (Telomerase)</text>`,
            `<text x="${cx + 35}" y="84" text-anchor="middle" font-size="6.3" font-weight="700" font-family="var(--font-mono)" fill="var(--base-u)">TERC: 3'-AAUCCC-5'</text>`,
            `</g>`
          );
        }
        if (isNewlyAddedLag) {
          // Enquanto dNTP/rNTP chega, SSB se afasta suavemente sem deixar vazio
          const ssbFade = 1 - smoothstep(0.28, 0.65, stepFrac);
          if (i < st.fragEnd - 1 && ssbFade > 0.05) {
            enzFrontLayer.push(
              `<ellipse cx="${cx}" cy="44" rx="11.5" ry="6" fill="var(--surface)" stroke="var(--enz-ssb)" stroke-width="1.5" stroke-dasharray="3 2" opacity="${ssbFade.toFixed(2)}"/>`,
              `<text x="${cx}" y="46.2" text-anchor="middle" font-size="5.8" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-ssb)" opacity="${ssbFade.toFixed(2)}">${o.ssb}</text>`
            );
          }
          drawSubstrateArrive(enzFrontLayer, cx, 78, isPrimaseActive ? (dnaLagB === 'T' ? 'U' : dnaLagB) : dnaLagB, isPrimaseActive, stepFrac, true);
        }

        // SSB/RPA estática sobre molde simples exposto antes de ◀ Pol III
        if (!baseReady) {
          const isNewestSsb = animP > 1 && animP <= n + 1 && i === semiEndCol && forkFloat - i < 1.25;
          const ssbOp = isNewestSsb ? smoothstep(0.05, 0.50, stepFrac) : 1;
          enzFrontLayer.push(
            `<g data-focus="ssb" opacity="${ssbOp.toFixed(2)}">`,
            `<ellipse cx="${cx}" cy="44" rx="11.5" ry="6" fill="var(--surface)" stroke="var(--enz-ssb)" stroke-width="1.5" stroke-dasharray="3 2"/>`,
            `<text x="${cx}" y="46.2" text-anchor="middle" font-size="5.8" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-ssb)">${o.ssb}</text>`,
            `</g>`
          );
        }

        // Nick aberto após Pol I -> anel dourado Ligase abraça o nick, sela (L) e se dissocia
        if (i > 0 && i % okLen === 0 && st.fullySynth && prevBlockReady) {
          const jx = cx - pitch / 2;
          const sLag = sampleRibbonAt(semiSamples, jx);
          const yLag = sLag.yTopB ?? 92;
          if (prevBlockReady.nickReadyNext) {
            const isJustSealed = !isFinalView && currStepOpen === prevBlockReady.matStep + 1;
            const ringOp = isJustSealed ? (smoothstep(0.05, 0.30, stepFrac) * (1 - smoothstep(0.68, 0.96, stepFrac))) : 0;
            if (ringOp > 0.04) {
              const dyL = -10 * (1 - smoothstep(0.05, 0.35, stepFrac));
              enzFrontLayer.push(
                `<circle cx="${jx.toFixed(1)}" cy="${(yLag + dyL).toFixed(1)}" r="8.5" fill="color-mix(in srgb, var(--enz-lig) 22%, transparent)" stroke="var(--enz-lig)" stroke-width="1.8" opacity="${ringOp.toFixed(2)}"/>`
              );
              topCallouts.push({ x: jx, text: o.ligase, bg: 'var(--enz-lig)', fg: 'var(--on-accent)' });
            }
            const sealOp = isJustSealed ? smoothstep(0.40, 0.78, stepFrac) : 1;
            const pulseR = isJustSealed ? (4.2 + 1.8 * Math.sin(Math.PI * smoothstep(0.40, 0.85, stepFrac))) : 5.2;
            enzFrontLayer.push(
              `<g data-focus="lag">`,
              `<circle cx="${jx.toFixed(1)}" cy="${yLag.toFixed(1)}" r="${pulseR.toFixed(1)}" fill="var(--enz-lig)" stroke="var(--surface)" stroke-width="1.4" opacity="${sealOp.toFixed(2)}"/>`,
              `<text x="${jx.toFixed(1)}" y="${(yLag + 2.2).toFixed(1)}" text-anchor="middle" font-size="6.6" font-weight="700" fill="var(--on-accent)" opacity="${sealOp.toFixed(2)}">L</text>`,
              `</g>`
            );
          } else if (prevBlockReady.isPrimerReplaced) {
            enzFrontLayer.push(
              `<circle data-focus="lag" cx="${jx.toFixed(1)}" cy="${yLag.toFixed(1)}" r="3.6" fill="var(--surface)" stroke="var(--enz-hel)" stroke-width="1.6" stroke-dasharray="2 1.2"/>`
            );
          }
        }

        // Pol I / FEN1 entra suavemente no passo ativo e recua no início do passo seguinte
        const matStepForCol = (st.fragEnd < n) ? st.matStep : limits.stepLig;
        const isPol1Exit = !isFinalView && isPrimerCol && currStepOpen === matStepForCol + 1 && stepFrac < 0.30;
        if (isPrimerCol && (st.isPol1Active || isPol1Exit)) {
          const pOp = st.isPol1Active ? smoothstep(0.04, 0.34, stepFrac) : (1 - smoothstep(0.0, 0.30, stepFrac));
          const dy = st.isPol1Active ? (-14 * (1 - pOp)) : (-14 * (1 - pOp));
          enzFrontLayer.push(
            `<rect data-focus="lag" x="${cx - 11.5}" y="${(68 + dy).toFixed(1)}" width="23" height="27" rx="5" fill="color-mix(in srgb, var(--enz-fix) 22%, transparent)" stroke="var(--enz-fix)" stroke-width="1.8" opacity="${pOp.toFixed(2)}"/>`
          );
          if (st.isPol1Active) topCallouts.push({ x: cx, text: o.primerFix, bg: 'var(--enz-fix)', fg: 'var(--on-accent)' });
        }

        // Primase entra no início do bloco (t === 0) e recua suavemente em t === 1 enquanto Pol III assume
        const isPrimaseExit = !isFinalView && isPrimerCol && st.t === 1 && stepFrac < 0.30;
        if (isPrimaseActive || isPrimaseExit) {
          const primOp = isPrimaseActive ? smoothstep(0.04, 0.34, stepFrac) : (1 - smoothstep(0.0, 0.30, stepFrac));
          const dy = 14 * (1 - primOp);
          if (isPrimaseActive) topCallouts.push({ x: cx, text: o.primase, bg: 'var(--enz-primase)', fg: '#fff' });
          enzFrontLayer.push(
            `<g data-focus="hel" opacity="${primOp.toFixed(2)}">`,
            `<ellipse cx="${cx}" cy="${(108 + dy).toFixed(1)}" rx="12.5" ry="7.8" fill="color-mix(in srgb, var(--enz-primase) 22%, transparent)" stroke="var(--enz-primase)" stroke-width="1.8"/>`,
            `<text x="${cx}" y="${(110.3 + dy).toFixed(1)}" text-anchor="middle" font-size="6.4" font-weight="700" fill="var(--enz-primase)">${o.primase}</text>`,
            `</g>`
          );
        } else if (isLagPrimer) {
          topCallouts.push({ x: cx, text: "5' RNA", bg: 'var(--surface)', stroke: 'var(--base-u)', fg: 'var(--base-u)' });
        }

        // Pinça Polimerase + Grampo Deslizante (β-clamp/PCNA) na Fita Tardia com saída suave
        const isLagPolExit = !isFinalView && st.t === st.blockLen && stepFrac < 0.28;
        if (i === fragStart && (st.isLagPolActive || isLagPolExit)) {
          const lagCx = st.isLagPolActive ? colX(st.polFloat) : colX(fragStart);
          const lagOp = st.isLagPolActive ? (st.t === 1 ? smoothstep(0.05, 0.32, stepFrac) : 1) : (1 - smoothstep(0.0, 0.28, stepFrac));
          enzFrontLayer.push(
            `<g data-focus="lag" opacity="${lagOp.toFixed(2)}">`,
            `<ellipse cx="${(lagCx + 12).toFixed(1)}" cy="68" rx="4.2" ry="26" fill="none" stroke="var(--strand-lag)" stroke-width="2.2" opacity="0.72"/>`,
            `<path d="M ${lagCx - 12} 38 H ${lagCx + 10} A 9 9 0 0 1 ${lagCx + 10} 98 H ${lagCx - 12} V 89 H ${lagCx + 5} V 47 H ${lagCx - 12} Z" fill="color-mix(in srgb, var(--pol-lag) 18%, transparent)" stroke="var(--pol-lag)" stroke-width="1.9" stroke-linejoin="round"/>`,
            `</g>`
          );
          if (st.isLagPolActive) topCallouts.push({ x: lagCx, text: o.polLag, bg: 'var(--strand-lag)', fg: '#fff' });
          // Alça Trombone opcional (coordena síntese antiparalela da Fita Tardia com o replissoma τ)
          if (tromboneToggle?.checked && st.isLagPolActive && animP <= n + 1.2) {
            const leadSyncX = Math.min(colX(n - 1), startX + Math.max(0, boundary) * pitch);
            const hubX = (lagCx + leadSyncX) * 0.5;
            const hubLbl = o.key === 'euk' ? 'Ctf4' : 'τ';
            enzBackLayer.push(
              `<g class="repl-svg-enz-hit" data-enz="tau" data-focus="lag" tabindex="0" role="button" aria-label="Acoplador ${hubLbl} (Alça Trombone)" opacity="${(0.85 * lagOp).toFixed(2)}">`,
              `<path d="M ${lagCx.toFixed(1)} 98 C ${(lagCx - 18).toFixed(1)} 136, ${(hubX - 24).toFixed(1)} 150, ${hubX.toFixed(1)} 165 C ${(hubX + 18).toFixed(1)} 180, ${(leadSyncX - 18).toFixed(1)} 212, ${leadSyncX.toFixed(1)} 232" fill="none" stroke="var(--strand-lag)" stroke-width="2.2" stroke-dasharray="5 3"/>`,
              `<circle cx="${hubX.toFixed(1)}" cy="165" r="${o.key === 'euk' ? 11 : 8.5}" fill="var(--surface)" stroke="var(--pol-lag)" stroke-width="1.8"/>`,
              `<text x="${hubX.toFixed(1)}" y="167.8" text-anchor="middle" font-size="${o.key === 'euk' ? 6.4 : 7.5}" font-weight="700" font-family="var(--font-mono)" fill="var(--pol-lag)">${hubLbl}</text>`,
              `</g>`
            );
          }
        }

        // Rótulo 5' RNA inicial da Fita Líder e remoção explícita por Pol I / FEN1
        if (i === 0 && isLeadPrimer) {
          botCallouts.push({ x: cx, text: "5' RNA", bg: 'var(--surface)', stroke: 'var(--base-u)', fg: 'var(--base-u)' });
        } else if (i === 0 && !isFinalView && currStepOpen === leadPrimerFixStep) {
          const pol1LeadIn = smoothstep(0.04, 0.34, stepFrac);
          enzFrontLayer.push(
            `<rect x="${cx - 11.5}" y="${(236 + 12 * (1 - pol1LeadIn)).toFixed(1)}" width="23" height="27" rx="5" fill="color-mix(in srgb, var(--enz-fix) 22%, transparent)" stroke="var(--enz-fix)" stroke-width="1.8" opacity="${pol1LeadIn.toFixed(2)}"/>`
          );
          botCallouts.push({ x: cx, text: o.primerFix, bg: 'var(--enz-fix)', fg: 'var(--on-accent)' });
        }
      }

      // Chegada do substrato dNTP/rNTP + ejeção PPi na ponta 3' da Fita Líder (0..0.99)
      if (animP > 1 && animP <= n + 1 && effOpen >= 1 && effOpen <= n) {
        const targetCol = effOpen - 1;
        const botB = repl.dna[targetCol];
        const dnaLeadB = COMP_DNA[botB] || repl.comp[targetCol];
        const isLeadPrimerTarget = targetCol === 0 && currStepOpen < leadPrimerFixStep && !isFinalView;
        drawSubstrateArrive(enzFrontLayer, colX(targetCol), 248, dnaLeadB, isLeadPrimerTarget, stepFrac, false);
      }

      // Pinça Polimerase + Grampo Deslizante (β-clamp/PCNA) na Fita Líder
      // Posicionada exatamente no nucleotídeo 3'-OH ativo (à esquerda de xOpenEnd) para 0 colisão com bases abertas da forquilha!
      const showLeadClamp = animP > 1 && animP <= n + 1.85;
      if (showLeadClamp && semiEndCol >= 0) {
        const leadCx = Math.max(colX(0), Math.min(colX(n - 1), xOpenEnd - 0.52 * pitch));
        const leadExitOp = animP <= n + 1 ? smoothstep(1.05, 1.45, animP) : (1 - smoothstep(n + 1.05, n + 1.85, animP));
        if (leadExitOp > 0.04) {
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit" data-enz="clamp" data-focus="lead" tabindex="0" role="button" aria-label="Grampo deslizante β-clamp / PCNA" opacity="${leadExitOp.toFixed(2)}">`,
            `<ellipse cx="${(leadCx - 11.5).toFixed(1)}" cy="262" rx="4.2" ry="25" fill="none" stroke="var(--strand-lead)" stroke-width="2.2" opacity="0.72"/>`,
            `<path d="M ${leadCx - 9.5} 232 H ${leadCx + 10.5} V 241 H ${leadCx - 4.5} V 283 H ${leadCx + 10.5} V 292 H ${leadCx - 9.5} A 9 9 0 0 1 ${leadCx - 9.5} 232 Z" fill="color-mix(in srgb, var(--pol-lead) 18%, transparent)" stroke="var(--pol-lead)" stroke-width="1.9" stroke-linejoin="round"/>`,
            `</g>`
          );
          if (animP <= n + 1.2) {
            botCallouts.push({ x: leadCx, text: o.polLead, bg: 'var(--strand-lead)', fg: '#fff' });
          }
        }
      }

      // Simulação interativa de Erro (Mismatch) + Revisão Exonucleásica 3'→5' (Proofreading — cadência didática 3 fases)
      if (repl.mismatchCol >= 0 && repl.mismatchCol <= semiEndCol && repl.mismatchPhase > 0 && repl.mismatchPhase < 1) {
        const mc = repl.mismatchCol;
        const mx = colX(mc);
        const mp = repl.mismatchPhase;
        const tmplB = repl.dna[mc];
        const okB = COMP_DNA[tmplB] || repl.comp[mc];
        const wrongB = findMismatchBase(okB);
        if (mp < 0.36) {
          const tIn = smoothstep(0.0, 0.20, mp);
          const pulse = 15 + 3 * Math.sin(mp * 36);
          const wy = 248 - 32 * (1 - tIn);
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit" data-enz="exo" tabindex="0" role="button" aria-label="Erro de pareamento (Mismatch)">`,
            `<path d="M ${(mx - 14).toFixed(1)} 238 Q ${mx.toFixed(1)} 225 ${(mx + 14).toFixed(1)} 238" fill="none" stroke="var(--danger)" stroke-width="2.4" stroke-dasharray="3 2"/>`,
            `<circle cx="${mx}" cy="252" r="${pulse.toFixed(1)}" fill="rgba(220,38,38,0.24)" stroke="var(--danger)" stroke-width="2.2" stroke-dasharray="3 2"/>`,
            `<rect x="${mx - 8.5}" y="${(wy - 9).toFixed(1)}" width="17" height="18" rx="3.5" fill="var(--danger)" stroke="#fff" stroke-width="1.5"/>`,
            `<text x="${mx}" y="${(wy + 3.2).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="700" font-family="var(--font-mono)" fill="#fff">${wrongB}</text>`,
            `<text x="${mx}" y="264" text-anchor="middle" font-size="7.2" font-weight="700" fill="var(--danger)">✕</text>`,
            `</g>`
          );
          botCallouts.push({ x: mx, text: `1/3 ⚠ Mismatch ${tmplB}·${wrongB}`, bg: 'var(--danger)', fg: '#fff' });
        } else if (mp < 0.70) {
          const tEx = smoothstep(0.36, 0.68, mp);
          const ex = mx - 24 * tEx;
          const ey = 248 - 52 * tEx;
          const fadeEx = 1 - smoothstep(0.60, 0.70, mp);
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit" data-enz="exo" tabindex="0" role="button" aria-label="Exonuclease 3'→5' (Proofreading)">`,
            `<rect x="${mx - 26}" y="224" width="52" height="16" rx="8" fill="var(--enz-hel)" stroke="var(--surface)" stroke-width="1.2"/>`,
            `<text x="${mx}" y="235" text-anchor="middle" font-size="7" font-weight="700" font-family="var(--font-mono)" fill="#fff">Exo 3'→5'</text>`,
            `<path d="M ${(mx + 4).toFixed(1)} 248 Q ${(mx - 8).toFixed(1)} 234 ${(ex + 4).toFixed(1)} ${(ey + 4).toFixed(1)}" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-dasharray="2.5 2" opacity="${fadeEx.toFixed(2)}"/>`,
            `<g opacity="${fadeEx.toFixed(2)}">`,
            `<rect x="${(ex - 8).toFixed(1)}" y="${(ey - 8.5).toFixed(1)}" width="16" height="16" rx="3.2" fill="var(--danger)" stroke="var(--surface)" stroke-width="1.3"/>`,
            `<text x="${ex.toFixed(1)}" y="${(ey + 2.6).toFixed(1)}" text-anchor="middle" font-size="7.6" font-weight="700" font-family="var(--font-mono)" fill="#fff">${wrongB}</text>`,
            `<text x="${(ex - 11).toFixed(1)}" y="${(ey + 2.4).toFixed(1)}" text-anchor="end" font-size="6.4" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">dNMP ✕</text>`,
            `</g></g>`
          );
          botCallouts.push({ x: mx, text: "2/3 Exo 3'→5' excisa dNMP", bg: 'var(--enz-hel)', fg: '#fff' });
        } else {
          const tFix = smoothstep(0.70, 1.0, mp);
          drawSubstrateArrive(enzFrontLayer, mx, 248, okB, false, tFix, false);
          botCallouts.push({ x: mx, text: `3/3 ✓ Corrigido (${tmplB}=${okB})`, bg: 'var(--success)', fg: '#fff' });
        }
      }
    }

    // =========================================================================
    // 3. ENZIMAS NA ORIGEM (MCM->CMG / DnaA->DnaB), FORQUILHA E TOPOISOMERASE
    // =========================================================================
    // Marcador SVG de origem com transição contínua das proteínas iniciadoras DnaA/ORC
    if (animP <= 0.95) {
      const oriOp = 1 - smoothstep(0.15, 0.90, animP);
      const spread = 16 * entryT;
      const oriClass = animP < 0.01 ? 'repl-origin-dock is-active-hel' : 'repl-origin-dock';
      originLayer.push(
        `<g class="${oriClass}" aria-label="Origem de replicação" opacity="${oriOp.toFixed(2)}">`,
        `<circle cx="48" cy="${(126 - spread).toFixed(1)}" r="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>`,
        `<circle cx="48" cy="${(204 + spread).toFixed(1)}" r="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>`,
        `<text x="48" y="${(128.5 - spread).toFixed(1)}" text-anchor="middle" font-size="6" font-weight="700" fill="var(--accent)">${o.initLabel}</text>`,
        `<text x="48" y="${(206.5 + spread).toFixed(1)}" text-anchor="middle" font-size="6" font-weight="700" fill="var(--accent)">${o.initLabel}</text>`,
        `</g>`
      );
    } else {
      originLayer.push(`<g class="repl-origin-dock"></g>`);
    }

    // Motor Helicásico Contínuo 3D (exclusão estérica: anel traseiro + frontal abraçando a fita ativa)
    const showHexamer = animP <= n + 1.45;
    if (showHexamer) {
      const biasY = o.key === 'prok' ? 148 : 182;
      const helOp = animP > n + 0.35 ? (1 - smoothstep(n + 0.35, n + 1.45, animP)) : 1;
      const showNewLblOp = o.key === 'euk' ? smoothstep(0.35, 0.85, animP) : 1;
      const showOldLblOp = o.key === 'euk' ? (1 - smoothstep(0.35, 0.85, animP)) : 0;

      // Subunidades ativadoras Cdc45 / GINS convergindo para transformar MCM em CMG em 0->1
      if (o.key === 'euk' && animP <= 1.2) {
        const dockT = smoothstep(0.10, 0.78, Math.min(1, animP));
        const subDist = 26 * (1 - dockT);
        const subOp = smoothstep(0.05, 0.35, animP) * (animP > 1 ? (1 - smoothstep(1.0, 1.2, animP)) : 1);
        const lblOp = subOp * (subDist > 6 ? 1 : smoothstep(2, 6, subDist));
        if (subOp > 0.04) {
          const yCdc = yMid - 18 - subDist;
          const yGins = yMid + 18 + subDist;
          enzFrontLayer.push(
            `<circle cx="${(forkX + 1).toFixed(1)}" cy="${yCdc.toFixed(1)}" r="5" fill="var(--enz-topo)" stroke="var(--surface)" stroke-width="1.3" opacity="${subOp.toFixed(2)}"/>`,
            `<circle cx="${(forkX + 1).toFixed(1)}" cy="${yGins.toFixed(1)}" r="5" fill="var(--enz-primase)" stroke="var(--surface)" stroke-width="1.3" opacity="${subOp.toFixed(2)}"/>`,
            lblOp > 0.05 ? `<text x="${(forkX - 6).toFixed(1)}" y="${(yCdc + 2).toFixed(1)}" text-anchor="end" font-size="5.8" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-topo)" opacity="${lblOp.toFixed(2)}">Cdc45</text>` : '',
            lblOp > 0.05 ? `<text x="${(forkX - 6).toFixed(1)}" y="${(yGins + 2).toFixed(1)}" text-anchor="end" font-size="5.8" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-primase)" opacity="${lblOp.toFixed(2)}">GINS</text>` : ''
          );
        }
      }

      // Metade traseira do anel hexamérico (exclusão estérica 3D atrás da fita não-translocada)
      enzBackLayer.push(
        `<polygon data-focus="hel" points="${(forkX - 18).toFixed(1)},${yMid} ${(forkX - 8).toFixed(1)},${yMid - 17} ${(forkX + 10).toFixed(1)},${yMid - 17} ${(forkX + 20).toFixed(1)},${yMid} ${(forkX + 10).toFixed(1)},${yMid + 17} ${(forkX - 8).toFixed(1)},${yMid + 17}" fill="url(#repl-grad-hel)" stroke="var(--enz-hel)" stroke-width="1.5" stroke-dasharray="3 2" opacity="${(0.75 * helOp).toFixed(2)}"/>`
      );
      enzFrontLayer.push(
        `<g class="repl-svg-enz-hit" data-enz="hel" data-focus="hel" tabindex="0" role="button" aria-label="${o.helFull}" opacity="${helOp.toFixed(2)}">`,
        `<polygon points="${(forkX - 18).toFixed(1)},${yMid} ${(forkX - 8).toFixed(1)},${yMid - 17} ${(forkX + 10).toFixed(1)},${yMid - 17} ${(forkX + 20).toFixed(1)},${yMid} ${(forkX + 10).toFixed(1)},${yMid + 17} ${(forkX - 8).toFixed(1)},${yMid + 17}" fill="var(--enz-hel-soft)" stroke="var(--enz-hel)" stroke-width="2.3" opacity="0.88"/>`,
        entryT > 0.25 ? `<line x1="${(forkX - 7).toFixed(1)}" y1="${biasY}" x2="${(forkX + 6).toFixed(1)}" y2="${biasY}" stroke="var(--enz-hel)" stroke-width="2.2" stroke-linecap="round" opacity="${entryT.toFixed(2)}"/>` : '',
        entryT > 0.25 ? `<polygon points="${(forkX + 5).toFixed(1)},${biasY - 3} ${(forkX + 11).toFixed(1)},${biasY} ${(forkX + 5).toFixed(1)},${biasY + 3}" fill="var(--enz-hel)" opacity="${entryT.toFixed(2)}"/>` : '',
        showOldLblOp > 0.04 ? `<text x="${(forkX + 1).toFixed(1)}" y="${yMid + 3}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-hel)" opacity="${showOldLblOp.toFixed(2)}">${o.initHel || o.hel}</text>` : '',
        showNewLblOp > 0.04 ? `<text x="${(forkX + 1).toFixed(1)}" y="${yMid + 3}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-hel)" opacity="${showNewLblOp.toFixed(2)}">${o.hel}</text>` : '',
        `</g>`
      );
    }

    // TOPOISOMERASE 3D PROEMINENTE (gradiente cilíndrico --enz-topo, desce suavemente em 0->1)
    if (topoOp > 0.04) {
      const ty = yMid + topoDropY;
      enzBackLayer.push(
        `<ellipse data-focus="topo" cx="${topoX.toFixed(1)}" cy="${ty.toFixed(1)}" rx="17" ry="48" fill="url(#repl-grad-topo)" stroke="var(--enz-topo)" stroke-width="3.2" opacity="${topoOp.toFixed(2)}"/>`
      );
      enzFrontLayer.push(
        `<g class="repl-svg-enz-hit" data-enz="topo" data-focus="topo" tabindex="0" role="button" aria-label="${o.topoFull}" opacity="${topoOp.toFixed(2)}">`,
        `<path d="M ${(topoX - 12).toFixed(1)} ${(ty - 31).toFixed(1)} A 17 48 0 0 1 ${(topoX + 12).toFixed(1)} ${(ty - 31).toFixed(1)}" fill="none" stroke="var(--enz-topo)" stroke-width="6.8" stroke-linecap="round"/>`,
        `<path d="M ${(topoX - 12).toFixed(1)} ${(ty + 31).toFixed(1)} A 17 48 0 0 0 ${(topoX + 12).toFixed(1)} ${(ty + 31).toFixed(1)}" fill="none" stroke="var(--enz-topo)" stroke-width="6.8" stroke-linecap="round"/>`,
        `<path d="M ${(topoX - 14).toFixed(1)} ${(ty - 28).toFixed(1)} C ${(topoX - 18).toFixed(1)} ${(ty - 48).toFixed(1)}, ${(topoX + 18).toFixed(1)} ${(ty - 48).toFixed(1)}, ${(topoX + 14).toFixed(1)} ${(ty - 28).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-linecap="round"/>`,
        `<line x1="${topoX.toFixed(1)}" y1="${(ty - 50).toFixed(1)}" x2="${topoX.toFixed(1)}" y2="${(ty - 64).toFixed(1)}" stroke="var(--enz-topo)" stroke-width="1.5" stroke-dasharray="2.5 2"/>`,
        `<rect x="${(topoX - 30).toFixed(1)}" y="${(ty - 81).toFixed(1)}" width="60" height="17" rx="8.5" fill="var(--enz-topo)"/>`,
        `<text x="${topoX.toFixed(1)}" y="${(ty - 69.5).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="700" font-family="var(--font-mono)" fill="#fff">${o.topo}</text>`,
        `<text x="${topoX.toFixed(1)}" y="${(ty + 60).toFixed(1)}" text-anchor="middle" font-size="7.1" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-topo)">−↻ alívio</text>`,
        `</g>`
      );
    }

    // Grupos <g class="repl-col"> síncronos para seleção Playwright & acessibilidade
    for (let i = 0; i < n; i++) {
      const isColOpen = pos >= limits.maxPos || i < syncOpen;
      const isColFork = i === syncFork;
      const cy = isColFork ? yMid : (isColOpen ? 68 : yMid);
      colMarkers.push(`<g class="repl-col${isColFork ? ' is-fork' : ''}${isColOpen ? ' is-open' : ''}" data-i="${i}"><rect x="${colX(i) - 10}" y="${cy - 8}" width="20" height="16" fill="transparent"/></g>`);
    }

    const fillLayer = (id, html) => {
      const el = repl.layerEls?.[id] || svg.querySelector(`#${id}`);
      if (el) el.innerHTML = html;
    };
    fillLayer('repl-layer-origin', originLayer.join(''));
    fillLayer('repl-layer-back', backLayer.join(''));
    fillLayer('repl-layer-enz-back', enzBackLayer.join(''));
    fillLayer('repl-layer-rungs-back', rungsBackLayer.join(''));
    fillLayer('repl-layer-halo', haloLayer.join(''));
    fillLayer('repl-layer-rungs', rungsLayer.join(''));
    fillLayer('repl-layer-front', frontLayer.join(''));
    fillLayer('repl-layer-enz-front', enzFrontLayer.join(''));
    fillLayer('repl-layer-cols', colMarkers.join(''));
    const flipDirText = (txt) => (isLeftFork ? String(txt).replace(/▶/g, 'TMP_L').replace(/◀/g, '▶').replace(/TMP_L/g, '◀') : txt);
    fillLayer('repl-layer-callouts-top', renderCalloutLane(topCallouts.map(it => ({ ...it, text: flipDirText(it.text) })), 12, 16, totalW));
    fillLayer('repl-layer-callouts-bot', renderCalloutLane(botCallouts.map(it => ({ ...it, text: flipDirText(it.text) })), 319, -16, totalW));

    // Atualiza HUD fixo respeitando limits.maxPos e totalFrags
    const shownOpen = pos === 0 ? 0 : Math.min(n, pos - 1);
    const totalFrags = Math.ceil(n / okLen);
    const fragNum = shownOpen === 0 ? 0 : Math.min(totalFrags, Math.ceil(shownOpen / okLen));
    let anyPrimase = false;
    let anyLagPol = false;
    let anyPol1 = false;
    let anyLigase = false;
    for (let bs = 0; bs < n; bs += okLen) {
      const st = blockState(bs);
      if (animP < limits.maxPos - 0.001) {
        if (st.t === 0) anyPrimase = true;
        if (st.isLagPolActive) anyLagPol = true;
        if (st.isPol1Active) anyPol1 = true;
        if (st.fragEnd < n && currStepOpen === st.matStep + 1) anyLigase = true;
      }
    }
    if (hudPosEl) hudPosEl.textContent = `Abertas: ${shownOpen} / ${n} pb`;
    if (hudFragEl) {
      if (pos === 0) hudFragEl.textContent = `Okazaki (${okLen} nt): 0/${totalFrags} blocos`;
      else if (pos === 1) hudFragEl.textContent = `Okazaki (${okLen} nt): 0/${totalFrags} (iniciando clivagem)`;
      else if (pos >= limits.maxPos) hudFragEl.textContent = `Okazaki: ${totalFrags}/${totalFrags} maduros (100% DNA)`;
      else if (anyPrimase) hudFragEl.textContent = `Okazaki #${fragNum}/${totalFrags}: ${o.primase} deposita Primer 5'`;
      else if (anyLagPol) hudFragEl.textContent = `Okazaki: ${o.polLag} sintetiza 5'→3'`;
      else if (anyPol1) hudFragEl.textContent = `Okazaki: ${o.primerFix} remove RNA 5'`;
      else if (anyLigase) hudFragEl.textContent = `Okazaki: ${o.ligase} sela fosfodiéster (L)`;
      else hudFragEl.textContent = `Okazaki #${fragNum}/${totalFrags}: ${o.ssb} protege ssDNA…`;
    }
    if (hudEnzEl) {
      if (pos === 0) hudEnzEl.textContent = `${o.label}: ${o.initLabel} · ${o.initHel || o.hel} na origem (pré-abertura)`;
      else if (pos === 1) hudEnzEl.textContent = `Enzimas: ${o.hel} acoplada · ${o.topo} alivia torção+`;
      else if (pos >= limits.maxPos) hudEnzEl.textContent = `Enzimas: ${o.primerFix} + ${o.ligase} concluíram ✓`;
      else {
        const active = [];
        if (pos <= n && topoOp > 0.1) active.push(o.topo);
        if (pos <= n + 1) active.push(o.hel);
        if (anyPrimase) active.push(o.primase);
        if (anyLagPol) active.push(o.polLag);
        if (anyPol1) active.push(o.primerFix);
        if (anyLigase) active.push(`${o.ligase} (L)`);
        if (!anyPrimase && !anyLagPol && !anyPol1 && !anyLigase) active.push(o.ssb);
        if (pos <= n + 1) active.push(o.polLead);
        hudEnzEl.textContent = `Enzimas: ${active.join(' · ')}`;
      }
    }
    if (bidirMiniEl) {
      const openFrac = Math.min(1, Math.max(0, (animP - 0.1) / Math.max(1, n)));
      const halfW = 4 + 26 * openFrac;
      const xOri = 54;
      const isLeft = repl.forkDir === 'left';
      const boxX = isLeft ? (xOri - halfW - 8) : (xOri + halfW - 4);
      bidirMiniEl.setAttribute('aria-pressed', String(isLeft));
      bidirMiniEl.innerHTML = [
        `<svg width="110" height="18" viewBox="0 0 110 18" aria-hidden="true">`,
        `<line x1="6" y1="9" x2="104" y2="9" stroke="var(--tpl-bot)" stroke-width="1.6"/>`,
        `<ellipse cx="${xOri}" cy="9" rx="${halfW.toFixed(1)}" ry="5.5" fill="var(--bg)" stroke="var(--strand-lead)" stroke-width="1.6"/>`,
        `<circle cx="${xOri}" cy="9" r="2" fill="var(--enz-hel)"/>`,
        `<rect x="${boxX.toFixed(1)}" y="1.5" width="12" height="15" rx="2" fill="none" stroke="var(--enz-hel)" stroke-width="1.2" stroke-dasharray="2 1"/>`,
        `</svg>`,
        `<span>${isLeft ? '← Esq. · Ori' : 'Ori → Dir.'}</span>`
      ].join('');
    }
  };

  const animateToTarget = (targetPos) => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const fromP = repl.animP;
    if (repl.rafId) {
      cancelAnimationFrame(repl.rafId);
      repl.rafId = 0;
    }
    if (reduce || Math.abs(targetPos - fromP) < 0.01) {
      repl.animP = targetPos;
      renderReplicationScene(repl.animP);
      return;
    }
    const speed = Number(speedSel?.value || 650);
    const n = repl.dna.length;
    const limits = getStepLimits(n, getOrg().okazakiLen);
    const dur = Math.min(speed * 0.78, targetPos >= limits.maxPos || targetPos === 1 ? 620 : 500);
    const startT = performance.now();
    const tickAnim = (now) => {
      const raw = Math.min(1, (now - startT) / dur);
      const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - ((-2 * raw + 2) ** 3) / 2;
      repl.animP = fromP + (targetPos - fromP) * eased;
      renderReplicationScene(repl.animP);
      if (raw < 1) {
        repl.rafId = requestAnimationFrame(tickAnim);
      } else {
        repl.animP = targetPos;
        repl.rafId = 0;
        renderReplicationScene(repl.animP);
      }
    };
    renderReplicationScene(fromP);
    repl.rafId = requestAnimationFrame(tickAnim);
  };

  const scrollForkToFocus = (instant = false) => {
    if (!forkTrack) return;
    const n = repl.dna.length;
    const focusCol = Math.min(Math.max(0, n - 1), Math.max(0, repl.idx - 1));
    const totalW = Number(repl.sceneSvg?.getAttribute('width') || 820);
    const rawX = repl.idx === 0 ? 0 : (48 + focusCol * 29);
    const visualX = repl.forkDir === 'left' ? Math.max(0, totalW - rawX) : rawX;
    const target = Math.max(0, visualX - forkTrack.clientWidth * 0.42);
    forkTrack.scrollTo({ left: target, behavior: instant ? 'auto' : 'smooth' });
  };

  const hideCheckpoint = () => {
    if (!cpCard) return;
    cpCard.hidden = true;
    const shouldResume = repl.resumeAfterCp;
    repl.resumeAfterCp = false;
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (shouldResume && repl.idx < limits.maxPos) {
      setPlayUI(true);
      tickPlay();
    }
  };

  const buildCheckpointPool = () => {
    const o = getOrg();
    return [
      {
        id: 'hel',
        q: `No vértice da forquilha em ${o.label}, quais ligações químicas a helicase ${o.hel} rompe diretamente para separar as duas fitas moldes?`,
        opts: [
          'Pontes de hidrogênio entre pares complementares (A=T 2 · G≡C 3)',
          'Ligações fosfodiéster covalentes entre açúcares e fosfatos',
          'Ligações peptídicas entre aminoácidos da histona'
        ],
        ok: 0,
        why: `Correto! A helicase ${o.hel} usa energia do ATP para desfazer apenas pontes de hidrogênio — os esqueletos fosfodiéster permanecem intactos.`
      },
      {
        id: 'pol',
        q: `Por que a Fita Tardia (molde 5'→3') é sintetizada em blocos descontínuos de Okazaki (${o.okazakiLen} nt neste modelo) no sentido oposto à abertura?`,
        opts: [
          `Porque ${o.polLag.replace('◀ ', '')} adiciona nucleotídeos exclusivamente na direção química 5'→3' (sobre o 3'-OH livre)`,
          'Porque as proteínas SSB bloqueiam a DNA polimerase na fita contínua',
          'Porque a DNA Ligase só funciona na extremidade 5\' da fita líder'
        ],
        ok: 0,
        why: `Exato! Como todas as DNA polimerases adicionam dNTPs apenas no 3'-OH (sentido 5'→3'), a fita molde antiparalela precisa aguardar a exposição do DNA para recuar em fragmentos.`
      },
      {
        id: 'fix',
        q: `Antes que a ${o.ligase} sele o fosfodiéster entre dois fragmentos de Okazaki, qual enzima remove os ribonucleotídeos do primer RNA (U)?`,
        opts: [
          o.primerFixFull,
          `${o.helFull} (abertura da hélice)`,
          `${o.ssbFull} (estabilização ssDNA)`
        ],
        ok: 0,
        why: `Perfeito! Em ${o.label}, ${o.primerFixFull} remove o RNA iniciador e prepara o nick de DNA puro para a ação covalente da ${o.ligase}.`
      },
      {
        id: 'topo',
        q: `Para que serve a onda de torção positiva aliviada logo à frente da helicase pela ${o.topoFull}?`,
        opts: [
          'Evitar que o superenrolamento positivo acumulado trave o avanço da forquilha Y',
          'Adicionar grupos fosfato 5\' aos primers sintetizados pela primase',
          'Converter timina em uracila nos fragmentos de Okazaki maduros'
        ],
        ok: 0,
        why: `Isso mesmo! Ao desenrolar a dupla-hélice, acumula-se tensão torsional positiva à frente; a ${o.topoFull} cliva transitoriamente e relaxa a tensão.`
      },
      {
        id: 'proofread',
        q: `Por que os primers de RNA (U) precisam ser removidos e substituídos por DNA durante a maturação?`,
        opts: [
          `Porque a Primase (${o.primase}) não possui revisão exonucleásica 3'→5' (proofreading), enquanto ${o.primerFix} e as polimerases replicativas corrigem erros`,
          `Porque a Uracila forma 4 pontes de hidrogênio com a Guanina, travando a helicase`,
          `Porque a DNA Ligase só consegue selar ligações peptídicas entre aminoácidos`
        ],
        ok: 0,
        why: `Correto! A Primase inicia sem revisão 3'→5'; por isso ${o.primerFix} remove o RNA inicial e preenche com DNA de alta fidelidade antes da Ligase selar o nick.`
      }
    ];
  };

  const openCheckpoint = (idxOrId, fromAuto = false) => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const pool = buildCheckpointPool();
    const item = typeof idxOrId === 'string'
      ? (pool.find(p => p.id === idxOrId) || pool[0])
      : pool[idxOrId % pool.length];
    if (fromAuto) {
      clearTimers();
      setPlayUI(false);
      repl.resumeAfterCp = true;
    } else {
      repl.resumeAfterCp = false;
    }
    cpQEl.textContent = item.q;
    cpFbEl.textContent = 'Selecione uma alternativa para validar seu raciocínio.';
    if (cpNextBtn) cpNextBtn.textContent = fromAuto ? 'Continuar Reprodução' : 'Fechar Desafio';
    cpOptsEl.textContent = '';

    // Embaralha ordem de apresentação mantendo rastreamento exato da resposta correta
    const indexed = item.opts.map((txt, idx) => ({ txt, isRight: idx === item.ok }));
    const shift = (repl.idx + item.id.length) % indexed.length;
    const rotated = indexed.slice(shift).concat(indexed.slice(0, shift));

    let answered = false;
    rotated.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'repl-cp-opt';
      btn.textContent = opt.txt;
      btn.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        repl.cpTotal++;
        if (opt.isRight) {
          repl.cpHits++;
          btn.classList.add('is-correct');
          cpFbEl.textContent = item.why;
        } else {
          btn.classList.add('is-wrong');
          cpFbEl.textContent = `Revise: ${item.why}`;
          cpOptsEl.querySelectorAll('.repl-cp-opt').forEach((b, k) => {
            if (rotated[k].isRight) b.classList.add('is-correct');
          });
        }
        cpOptsEl.querySelectorAll('.repl-cp-opt').forEach((b) => { b.disabled = true; });
        if (cpScoreEl) cpScoreEl.textContent = `Acertos: ${repl.cpHits} / ${repl.cpTotal}`;
      });
      cpOptsEl.appendChild(btn);
    });
    if (cpScoreEl) cpScoreEl.textContent = `Acertos: ${repl.cpHits} / ${repl.cpTotal}`;
    cpCard.hidden = false;
  };

  const updateStatusForPos = (pos) => {
    const n = repl.dna.length;
    const o = getOrg();
    const okLen = o.okazakiLen;
    const limits = getStepLimits(n, okLen);
    if (backBtn) backBtn.disabled = pos <= 0;
    if (scrubberEl) {
      scrubberEl.max = String(limits.maxPos);
      scrubberEl.value = String(pos);
      const openShown = pos <= 0 ? 0 : Math.min(n, pos - 1);
      const phaseTxt = pos <= 0 ? 'Origem' : (pos >= limits.maxPos ? 'Concluído' : (openShown >= n ? 'Maturação pós-forquilha' : 'Forquilha ativa'));
      scrubberEl.setAttribute('aria-valuetext', `Passo ${pos} de ${limits.maxPos} (${phaseTxt}, ${openShown}/${n} pb)`);
    }
    if (!statusEl) return;

    const isBasicRepl = document.body?.getAttribute('data-layer') === 'basic';
    if (isBasicRepl) {
      const openCountB = Math.max(0, Math.min(n, pos - 1));
      const fragNumB = Math.max(1, Math.ceil(Math.min(openCountB, n) / okLen));
      if (pos <= 0) {
        statusEl.textContent = `DNA pronto para duplicar (0/${n} pares abertos): clique em Reproduzir ou Passo +1 para ver a Helicase abrir a dupla-hélice!`;
      } else if (pos === 1) {
        statusEl.textContent = `Início da abertura (base 1/${n}): a Helicase começa a abrir o "zíper" do DNA separando as duas fitas originais.`;
      } else if (pos >= limits.maxPos) {
        statusEl.textContent = `Pronto! A duplicação terminou (${n}/${n} pares): agora existem 2 moléculas idênticas de DNA, cada uma com 1 fita antiga e 1 fita nova (semiconservativa) ✓`;
      } else if (pos >= limits.completeOpen || (pos - 1) > n) {
        statusEl.textContent = `Acabamento final (${n}/${n} pares abertos): a DNA Ligase cola os pedaços da fita tardia para fechar a nova dupla-hélice.`;
      } else if (openCountB > 0 && (openCountB % okLen === 0 || openCountB === n)) {
        statusEl.textContent = `Abertas ${openCountB}/${n} bases: a Primase coloca um marcador inicial (primer) para a DNA Polimerase construir o bloco #${fragNumB} da fita em pedaços.`;
      } else {
        statusEl.textContent = `Abertas ${openCountB}/${n} bases: a Helicase abre o "zíper" do DNA e a DNA Polimerase monta as fitas novas pareando A com T e C com G.`;
      }
      return;
    }

    if (pos <= 0) {
      statusEl.textContent = `${o.label} — Iniciação pré-abertura (0/${n} pb): ${o.initDesc} na origem (ao iniciar a abertura, ${o.topoFull} alivia a torção positiva — Espaço / →).`;
      return;
    }
    if (pos === 1) {
      statusEl.textContent = `Abertura (base 1/${n}): ${o.helFull} rompe pontes de H (${o.key === 'euk' ? 'Cdc45 + GINS acoplam ao MCM formando CMG' : 'DnaA recruta DnaB'}); ${o.primase} inicia o primer 5' na Líder e ${o.topoFull} relaxa torção (+).`;
      return;
    }
    if (pos >= limits.maxPos) {
      if (o.key === 'euk' && repl.eukCtx === 'telomere') {
        statusEl.textContent = `Extremidade telomérica (${n}/${n} pb): remoção do último primer 5' deixou 3' overhang terminal; Telomerase (TERT+TERC) estende o molde 3' para evitar encurtamento ✓`;
      } else {
        statusEl.textContent = o.key === 'euk'
          ? `Replicação e maturação concluídas (${n}/${n} pb): ${o.primerFixFull} + ${o.ligase} selaram todos os fragmentos de Okazaki e as hélices re-enrolam ✓ (em telômeros lineares, Telomerase repõe a ponta 5')`
          : `Replicação concluída (${n}/${n} pb): último Okazaki maturado (${o.primerFix} + ${o.ligase}) e 2 duplas-hélices semiconservativas re-enroladas ✓`;
      }
      return;
    }
    if (pos === limits.completeOpen) {
      statusEl.textContent = limits.hasPrev
        ? `Maturação finalizada (${n}/${n} pb): ${o.ligase} (L) sela a última junção inter-Okazaki e ${o.primerFix} substitui o último primer 5' (U→DNA); próximo passo conclui dissociação e re-enrolamento.`
        : `Maturação finalizada (${n}/${n} pb): ${o.primerFix} substitui o primer 5' único (U→DNA); próximo passo conclui dissociação enzimática e re-enrolamento completo.`;
      return;
    }

    const openCount = pos - 1;
    const isPrimaseStep = openCount > 0 && (openCount % okLen === 0 || openCount === n) && openCount <= n;
    const fragNum = Math.max(1, Math.ceil(Math.min(openCount, n) / okLen));
    let polStepMsg = '';
    for (let bs = 0; bs < n; bs += okLen) {
      const fe = Math.min(n, bs + okLen);
      const ne = Math.min(n, fe + okLen);
      const t = openCount - fe;
      const bl = fe - bs;
      const hasSucc = fe < n;
      const matStep = hasSucc ? (ne + (ne - fe)) : limits.stepMat;
      if (hasSucc && openCount === matStep) {
        polStepMsg = `${o.primerFix} substitui o primer 5' (U→DNA) no Okazaki #${Math.floor(bs / okLen) + 1}`;
      } else if (hasSucc && openCount === matStep + 1) {
        polStepMsg = `${o.ligase} (L) sela o nick fosfodiéster após o Okazaki #${Math.floor(bs / okLen) + 1}`;
      } else if (!hasSucc && openCount === limits.stepLig) {
        polStepMsg = `${o.primerFix} substitui o último primer 5' (U→DNA) no Okazaki #${Math.floor(bs / okLen) + 1}`;
      } else if (t >= 1 && t <= bl - 1) {
        polStepMsg = `${o.polLag} alonga 5'→3' (base #${t + 1}/${bl} do Okazaki #${Math.floor(bs / okLen) + 1})`;
      }
    }

    if (openCount > n) {
      statusEl.textContent = `Maturação pós-forquilha (${n}/${n} pb abertas): ${polStepMsg || `${o.primerFix} / ${o.ligase} concluem a Fita Tardia`}.`;
    } else if (isPrimaseStep) {
      statusEl.textContent = `Abertas ${openCount}/${n} pb: ${o.primase} deposita Primer RNA 5' (U) no bloco #${fragNum}${polStepMsg ? `; ${polStepMsg}` : '.'}`;
    } else if (polStepMsg) {
      statusEl.textContent = `Abertas ${openCount}/${n} pb: ${polStepMsg}; ${o.polLead} estende a Fita Líder e ${o.topo} alivia torção (+).`;
    } else {
      statusEl.textContent = `Abertas ${openCount}/${n} pb (${o.hel} no par ${pos}): ${o.topo} relaxa o superenrolamento à frente; ${o.polLead} avança na Líder e ${o.ssb} protege ssDNA.`;
    }
  };

  const resetStage = () => {
    clearTimers();
    setPlayUI(false);
    repl.idx = 0;
    repl.animP = 0;
    repl.askedSteps.clear();
    repl.resumeAfterCp = false;
    if (cpCard) cpCard.hidden = true;
    applyOrganismMeta();
    renderReplicationScene(0);
    scrollForkToFocus();
    updateStatusForPos(0);
  };

  const advanceOne = () => {
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (repl.idx >= limits.maxPos) {
      setPlayUI(false);
      return false;
    }
    repl.idx++;
    animateToTarget(repl.idx);
    scrollForkToFocus();
    updateStatusForPos(repl.idx);
    return repl.idx < limits.maxPos;
  };

  const stepBackOne = () => {
    if (repl.idx <= 0) return false;
    repl.idx--;
    animateToTarget(repl.idx);
    scrollForkToFocus();
    updateStatusForPos(repl.idx);
    return true;
  };

  const maybeAutoCheckpoint = () => {
    if (!cpToggle?.checked) return false;
    const o = getOrg();
    const openCount = repl.idx - 1;
    let kind = null;
    if (repl.idx === 1) kind = 'hel';
    else if (openCount === o.okazakiLen) kind = 'pol';
    else if (repl.idx === o.okazakiLen + 3) kind = 'topo';
    else if (openCount === o.okazakiLen * 2) kind = 'fix';
    if (!kind || repl.askedSteps.has(kind)) return false;
    repl.askedSteps.add(kind);
    openCheckpoint(kind, true);
    return true;
  };

  const tickPlay = () => {
    if (!repl.playing) return;
    const more = advanceOne();
    if (!more) {
      setPlayUI(false);
      return;
    }
    if (maybeAutoCheckpoint()) return;
    const speed = Number(speedSel?.value || 650);
    repl.timers.push(setTimeout(tickPlay, speed));
  };

  const switchOrganism = (orgKey) => {
    if (repl.org === orgKey) return;
    repl.org = orgKey;
    resetStage();
  };

  const jumpToPos = (targetPos) => {
    if (!repl.dna.length) return;
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    const clamped = Math.max(0, Math.min(limits.maxPos, Math.round(targetPos)));
    clearTimers();
    setPlayUI(false);
    if (cpCard) cpCard.hidden = true;
    repl.idx = clamped;
    repl.animP = clamped;
    renderReplicationScene(clamped);
    scrollForkToFocus(true);
    updateStatusForPos(clamped);
  };

  prokBtn?.addEventListener('click', () => switchOrganism('prok'));
  eukBtn?.addEventListener('click', () => switchOrganism('euk'));
  eukInternalBtn?.addEventListener('click', () => {
    repl.eukCtx = 'internal';
    applyOrganismMeta();
    renderReplicationScene(repl.animP);
    updateStatusForPos(repl.idx);
  });
  eukTelomereBtn?.addEventListener('click', () => {
    repl.eukCtx = 'telomere';
    applyOrganismMeta();
    renderReplicationScene(repl.animP);
    updateStatusForPos(repl.idx);
  });
  tromboneToggle?.addEventListener('change', () => renderReplicationScene(repl.animP));
  scrubberEl?.addEventListener('input', () => jumpToPos(Number(scrubberEl.value)));

  dialog.querySelectorAll('.repl-leg-pill[data-focus]').forEach((pill) => {
    const f = pill.dataset.focus;
    pill.addEventListener('click', () => {
      const note = getOrg().focusNotes?.[f];
      if (note && statusEl) statusEl.textContent = note;
    });
    const setHover = (on) => {
      if (!repl.sceneSvg) return;
      if (on && f) repl.sceneSvg.dataset.focusHover = f;
      else delete repl.sceneSvg.dataset.focusHover;
    };
    pill.addEventListener('mouseenter', () => setHover(true));
    pill.addEventListener('mouseleave', () => setHover(false));
    pill.addEventListener('focus', () => setHover(true));
    pill.addEventListener('blur', () => setHover(false));
  });
  bidirMiniEl?.addEventListener('click', () => {
    repl.forkDir = repl.forkDir === 'right' ? 'left' : 'right';
    if (forkDirNoteEl) forkDirNoteEl.hidden = repl.forkDir !== 'left';
    renderReplicationScene(repl.animP);
    scrollForkToFocus(true);
  });
  popCloseBtn?.addEventListener('click', closeMolPopover);
  mismatchBtn?.addEventListener('click', () => {
    if (!repl.dna.length) return;
    clearTimers();
    setPlayUI(false);
    const n = repl.dna.length;
    if (repl.idx < 3 || repl.idx > n) {
      const target = Math.min(n, Math.max(2, 4));
      repl.idx = target;
      repl.animP = target;
      updateStatusForPos(target);
      scrollForkToFocus(true);
    }
    repl.mismatchCol = Math.min(n - 1, Math.max(0, repl.idx - 2));
    const tmplB = repl.dna[repl.mismatchCol];
    const okB = COMP_DNA[tmplB] || repl.comp[repl.mismatchCol];
    const wrongB = findMismatchBase(okB);
    openMolPopover('exo', { pair: `${tmplB}·${wrongB}` });
    if (statusEl) {
      statusEl.textContent = `[Fase 1/3 · Mismatch] Posição ${repl.mismatchCol + 1}: erro ${tmplB}·${wrongB} gera distorção estérica na hélice (sem pontes H estáveis).`;
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce) {
      repl.mismatchPhase = 0.5;
      renderReplicationScene(repl.animP);
      return;
    }
    const startT = performance.now();
    const dur = 4400;
    let lastStage = 1;
    const tickErr = (now) => {
      const p = Math.min(1, (now - startT) / dur);
      repl.mismatchPhase = p;
      const stage = p < 0.36 ? 1 : (p < 0.70 ? 2 : 3);
      if (stage !== lastStage && statusEl) {
        lastStage = stage;
        if (stage === 2) {
          statusEl.textContent = `[Fase 2/3 · Proofreading] DNA Polimerase recua 3'→5': domínio exonucleásico (Exo 3'→5') cliva a ligação fosfodiéster e ejeta dNMP (${wrongB}).`;
        } else if (stage === 3) {
          statusEl.textContent = `[Fase 3/3 · Correção] Sítio ativo recebe dNTP cognato (${okB}), libera PPi e restaura pareamento Watson-Crick ${tmplB}=${okB}.`;
        }
      }
      renderReplicationScene(repl.animP);
      if (p < 1) {
        repl.mismatchRaf = requestAnimationFrame(tickErr);
      } else {
        repl.mismatchRaf = 0;
        repl.mismatchCol = -1;
        repl.mismatchPhase = 0;
        renderReplicationScene(repl.animP);
        if (statusEl) statusEl.textContent = `Revisão Exo 3'→5' concluída: erro ${tmplB}·${wrongB} excisado e substituído pelo par correto ${tmplB}=${okB} ✓`;
      }
    };
    repl.mismatchRaf = requestAnimationFrame(tickErr);
  });

  forkTrack?.addEventListener('click', (e) => {
    const hit = e.target.closest?.('.repl-svg-enz-hit[data-enz]');
    if (hit) {
      openMolPopover(hit.dataset.enz);
      return;
    }
    closeMolPopover();
  });
  forkTrack?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const hit = e.target.closest?.('.repl-svg-enz-hit[data-enz]');
    if (hit) {
      e.preventDefault();
      openMolPopover(hit.dataset.enz);
    }
  });
  challengeBtn?.addEventListener('click', () => {
    const wasResume = repl.resumeAfterCp || repl.playing;
    clearTimers();
    setPlayUI(false);
    const o = getOrg();
    const openCount = Math.max(0, repl.idx - 1);
    const kind = repl.idx === 0 || repl.idx === 1
      ? 'hel'
      : (openCount >= o.okazakiLen * 2 ? 'fix' : (openCount >= o.okazakiLen ? 'pol' : 'topo'));
    const chosen = cpCard && !cpCard.hidden ? repl.manualIdx++ : kind;
    openCheckpoint(chosen, false);
    if (wasResume) repl.resumeAfterCp = true;
  });
  cpNextBtn?.addEventListener('click', hideCheckpoint);

  const openModal = () => {
    const dna = getDna();
    repl.dna = dna;
    repl.wildDna = getWildDna?.() || '';
    repl.comp = dna.split('').map(b => COMP_DNA[b] || b).join('');
    closeMolPopover();
    const hasDna = dna.length > 0;
    if (emptyBox) emptyBox.hidden = hasDna;
    if (stage) stage.hidden = !hasDna;
    if (hasDna) resetStage();
    if (!dialog.open) dialog.showModal();
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimers(); setPlayUI(false); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimers(); setPlayUI(false); });

  demoBtn?.addEventListener('click', async () => {
    await onLoadDemo?.();
    openModal();
  });

  playBtn?.addEventListener('click', () => {
    if (repl.playing) {
      clearTimers();
      setPlayUI(false);
      return;
    }
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (repl.idx >= limits.maxPos) resetStage();
    setPlayUI(true);
    tickPlay();
  });

  backBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    stepBackOne();
  });

  stepBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (repl.idx >= limits.maxPos) resetStage();
    else advanceOne();
  });

  resetBtn?.addEventListener('click', resetStage);

  dialog.addEventListener('keydown', (e) => {
    if (e.target.closest('button, select, input, a, summary, [role="button"]')) return;
    if (e.key === ' ') {
      e.preventDefault();
      playBtn?.click();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepBtn?.click();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (backBtn && !backBtn.disabled) backBtn.click();
    }
  });
}
