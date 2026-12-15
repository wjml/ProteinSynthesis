/**
 * assets/js/beta/ribosome_studio.js
 * Estúdio de Tradução (Ribossomo 70S/80S), Composição Química SVG e Modal Estrutural 2D dos Aminoácidos.
 */

import { hydrateIcons } from './icons.js';
import { CODONS } from './bio.js';
import { createStudioTransport } from './studio_transport.js';
import { notifyMissionDone } from './workbench/missions_engine.js';
import { createSvgScenePool } from './svg_scene_pool.js';
import { getPref, setPref } from './store.js';
import {
  BASE_COLORS,
  baseInk,
  buildLocalBasePath,
  emitLocalRotatedBase
} from './dna_glyphs.js';
import { renderAminoAcidSvg } from './aa_svg_structures.js';
import {
  build3dDefs,
  classSphereFill,
  catmullRomPath,
  emit3dSphere
} from './svg_3d_defs.js';
import {
  RIBO_MODELS,
  getReleaseFactorFor,
  analyzeWobblePair,
  buildRibosomePopoverInfo,
  RIBO_CHECKPOINTS,
  getCheckpointsForLayer
} from './dogma_engine.js';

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
  { key: 'apolar', label: 'Apolar', color: 'var(--chem-apolar)', match: (t) => t.includes('Apolar') },
  { key: 'polar', label: 'Polar Neutro', color: 'var(--chem-polar)', match: (t) => t.includes('Polar') },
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

function chemInkForType(type = '') {
  const found = CLASS_META.find(c => c.match(type));
  return found ? `var(--on-chem-${found.key})` : 'var(--on-accent)';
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
  const svgHost = document.getElementById('aa-dlg-svg');
  const img = document.getElementById('aa-dlg-img');
  if (img) {
    img.src = `assets/images/aminoacids/${aa.abbr}.png`;
    img.alt = `Fórmula estrutural 2D de ${aa.name} (${aa.abbr})`;
  }
  if (svgHost) {
    svgHost.innerHTML = renderAminoAcidSvg(aa.abbr, aa.type);
    svgHost.hidden = false;
    if (img) img.hidden = true;
  } else if (img) {
    img.hidden = false;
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
  if (pkaEl) pkaEl.textContent = details.pka === '—' ? 'Cadeia lateral (R): Não ionizável' : `Cadeia lateral (R): pKa ${details.pka}`;
  if (noteEl) noteEl.textContent = details.note;

  if (mutEl) {
    if (wildAa && wildAa.abbr !== aa.abbr) {
      mutEl.hidden = false;
      mutEl.textContent = `Mutação comparada ao Wild-Type: ${wildAa.name} (${wildAa.abbr}, KD ${wildAa.kd}) → ${aa.name} (${aa.abbr}, KD ${aa.kd}).`;
    } else {
      mutEl.hidden = true;
    }
  }

  if (dialog.dataset.closeWired !== '1') {
    dialog.dataset.closeWired = '1';
    document.getElementById('aa-close-btn')?.addEventListener('click', () => dialog.close());
  }

  if (!dialog.open) dialog.showModal();
}

/**
 * Controlador da animação interativa "Ribossomo 2.0 em Ação" (SVG contínuo 70S/80S + Polissomo + Scrubber + Checkpoints).
 */
export function initRibosomeController({ getContext, onLoadDemo, onOpenStructure, bindOpenBtn = true }) {
  const dialog = document.getElementById('ribosome-dialog');
  const openBtn = document.getElementById('wb-ribosome-btn');
  if (!dialog || !openBtn) return;

  const openStructBtn = document.getElementById('ribo-open-struct-btn');
  const codonRefBtn = document.getElementById('ribo-codon-ref-btn');
  const codonRefPanel = document.getElementById('ribo-codon-ref-panel');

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
  const hudCodeEl = document.getElementById('ribo-hud-code');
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
    timers: new Set(),
    raf: 0,
    rejectRaf: 0,
    rejectAnim: null,
    prevAa: null,
    org: 'euk',
    polysome: false,
    gameMode: false,
    gameChoices: [],
    gameRejected: new Set(),
    gameHits: 0,
    gameTotal: 0,
    gameStreak: 0,
    cpIdx: 0,
    subPhase: 0,
    subState: 'idle',
    animTarget: '',
    animStepIdx: -1
  };

  const getModel = () => RIBO_MODELS[ribo.org] || RIBO_MODELS.euk;

  const clearTimers = () => {
    ribo.timers.forEach(clearTimeout);
    ribo.timers.clear();
    if (ribo.raf) {
      cancelAnimationFrame(ribo.raf);
      ribo.raf = 0;
    }
    if (ribo.rejectRaf) {
      cancelAnimationFrame(ribo.rejectRaf);
      ribo.rejectRaf = 0;
    }
    ribo.rejectAnim = null;
    ribo.animTarget = '';
  };

  const addTimer = (fn, ms) => {
    const id = setTimeout(() => {
      ribo.timers.delete(id);
      fn();
    }, ms);
    ribo.timers.add(id);
    return id;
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
    hydrateIcons(playBtn);
  };

  const syncOrgUI = () => {
    const m = getModel();
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    if (kickerEl) {
      kickerEl.textContent = isBasic
        ? 'Ribossomo · Leitura do RNAm em trincas (códons) → Montagem da proteína'
        : m.kicker;
    }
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

  // tRNA com braço aceptor CCA 3' e 3 bases chave-fechadura (dna_glyphs.js) alinhadas ao códon!
  const drawTrnaSvg = (cx, cy, cargo, anti, clr, opts = {}) => {
    const op = opts.opacity ?? 1;
    const scale = opts.scale ?? 1;
    const isStop = Boolean(opts.isStop);
    const cargoOp = opts.cargoOpacity ?? 1;
    const hit = opts.hit || 'siteA';
    const label = opts.ariaLabel || `tRNA ${cargo}`;
    if (isStop) {
      return [
        `<g class="dogma-svg-hit" data-ribo-hit="${hit}" tabindex="0" role="button" aria-label="${label}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) scale(${scale})" opacity="${op.toFixed(2)}">`,
        `<path d="M -18 -26 L 18 -26 L 26 -4 L 12 34 L -12 34 L -26 -4 Z" fill="url(#rb3d-vol-u)" stroke="var(--base-u)" stroke-width="2.2" stroke-linejoin="round" filter="url(#rb3d-shadow)"/>`,
        `<text x="0" y="-8" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${cargo}</text>`,
        `<text x="0" y="8" text-anchor="middle" font-size="6.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">H₂O → PTC</text>`,
        `<text x="0" y="25" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${anti}</text>`,
        `</g>`
      ].join('');
    }
    const antiBases = String(anti || '').slice(0, 3).split('');
    const teethHtml = antiBases.map((ab, bi) => {
      const bx = (bi - 1) * RIBO_BASE_PITCH;
      const bClr = BASE_COLORS[ab] || clr;
      return [
        `<path transform="translate(${bx}, 28)" d="${buildLocalBasePath(13.5, 4.4, 8.0, 1, ab)}" fill="${bClr}" stroke="var(--svg-ink-shadow)" stroke-width="0.6" stroke-linejoin="round"/>`,
        `<text x="${bx}" y="38.2" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(ab)}">${ab}</text>`
      ].join('');
    }).join('');
    return [
      `<g class="dogma-svg-hit" data-ribo-hit="${hit}" tabindex="0" role="button" aria-label="${label}" transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) scale(${scale})" opacity="${op.toFixed(2)}">`,
      `<path d="M -6 -26 H 6 V -11 C 19 -15 30 -8 27 2 C 25 11 14 9 8 4 V 15 Q 8 24 38 24 V 28 H -38 V 24 Q -8 24 -8 15 V 4 C -14 9 -25 11 -27 2 C -30 -8 -19 -15 -6 -11 Z" fill="color-mix(in srgb, ${clr} 26%, var(--surface))" stroke="${clr}" stroke-width="2.1" stroke-linejoin="round" filter="url(#rb3d-shadow)"/>`,
      `<path d="M -3 -24 V -9 C -13 -11 -21 -6 -20 1 C -19 5 -13 5 -9 2 V 16" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.4" stroke-linecap="round"/>`,
      `<circle cx="17" cy="-2" r="4.2" fill="color-mix(in srgb, ${clr} 18%, var(--surface))" stroke="${clr}" stroke-width="1" opacity="0.72"/>`,
      `<circle cx="-17" cy="-2" r="4.2" fill="color-mix(in srgb, ${clr} 18%, var(--surface))" stroke="${clr}" stroke-width="1" opacity="0.72"/>`,
      `<text x="0" y="-16" text-anchor="middle" font-size="5.2" font-weight="800" font-family="var(--font-mono)" fill="${clr}">CCA</text>`,
      `<text x="0" y="22" text-anchor="middle" font-size="6.4" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">3'—5'</text>`,
      teethHtml,
      cargo && cargoOp > 0.05 ? `<g opacity="${cargoOp.toFixed(2)}"><line x1="0" y1="-26" x2="0" y2="-30" stroke="${clr}" stroke-width="1.8"/><rect x="-21" y="-44" width="42" height="16" rx="8" fill="${clr}" stroke="var(--surface)" stroke-width="1.4" filter="url(#rb3d-shadow)"/><text x="0" y="-33.5" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="${opts.cargoInk || 'var(--on-accent)'}">${cargo}</text></g>` : '',
      `</g>`
    ].join('');
  };

  // Camadas <g> estáticas + defs/clipPath criados uma única vez (gerenciadas via svg_scene_pool)
  let riboLayers = null;
  let riboPool = null;
  const ensureRiboLayers = () => {
    if (!svgEl) return null;
    if (!riboLayers || !svgEl.querySelector('#ribo-layer-mrna')) {
      svgEl.innerHTML = [
        '<defs>',
        build3dDefs('rb3d'),
        '  <linearGradient id="riboLargeGrad" x1="0" y1="0" x2="0" y2="1">',
        '    <stop offset="0%" stop-color="color-mix(in srgb, var(--accent) 24%, var(--surface))"/>',
        '    <stop offset="55%" stop-color="color-mix(in srgb, var(--accent) 13%, var(--surface))"/>',
        '    <stop offset="100%" stop-color="color-mix(in srgb, var(--accent) 6%, var(--surface-alt))"/>',
        '  </linearGradient>',
        '  <linearGradient id="riboSmallGrad" x1="0" y1="0" x2="0" y2="1">',
        '    <stop offset="0%" stop-color="color-mix(in srgb, var(--strand-lead) 18%, var(--surface))"/>',
        '    <stop offset="100%" stop-color="color-mix(in srgb, var(--strand-lead) 6%, var(--surface-alt))"/>',
        '  </linearGradient>',
        '  <linearGradient id="riboTunnelGrad" x1="0" y1="0" x2="1" y2="0">',
        '    <stop offset="0%" stop-color="color-mix(in srgb, var(--fg) 10%, var(--bg))"/>',
        '    <stop offset="50%" stop-color="var(--bg)"/>',
        '    <stop offset="100%" stop-color="color-mix(in srgb, var(--fg) 10%, var(--bg))"/>',
        '  </linearGradient>',
        '  <clipPath id="ribo-mrna-clip">',
        '    <rect x="136" y="0" width="576" height="350"/>',
        '  </clipPath>',
        '</defs>',
        '<g id="ribo-layer-polysome" data-layer="polysome"></g>',
        '<g id="ribo-layer-large" data-layer="large"></g>',
        '<g id="ribo-layer-chain" data-layer="chain"></g>',
        '<g id="ribo-layer-trna" data-layer="trna"></g>',
        '<g id="ribo-layer-mrna" data-layer="mrna"></g>',
        '<g id="ribo-layer-small" data-layer="small"></g>'
      ].join('');
      riboPool = createSvgScenePool(svgEl, ['polysome', 'large', 'chain', 'trna', 'mrna', 'small']);
      riboLayers = {
        polysome: riboPool.getLayer('polysome'),
        large: riboPool.getLayer('large'),
        chain: riboPool.getLayer('chain'),
        trna: riboPool.getLayer('trna'),
        mrna: riboPool.getLayer('mrna'),
        small: riboPool.getLayer('small')
      };
    }
    return riboLayers;
  };

  const hasCanonicalStop = () => ribo.steps.some(s => s.kind === 'stop');

  const aaLabelForStep = (step, stepIndex) => {
    if (!step || step.kind === 'stop') return '';
    if (ribo.org === 'prok' && stepIndex === 0 && step.codon === 'AUG') return 'fMet';
    return step.aa?.abbr || '';
  };

  const getCompletionStatusText = () => {
    notifyMissionDone('ribo_translate');
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    if (hasCanonicalStop()) {
      return isBasic
        ? 'Tradução concluída! O códon de parada liberou a cadeia de aminoácidos (proteína) completa.'
        : 'Tradução concluída — códon STOP reconhecido, cadeia polipeptídica liberada e subunidades dissociadas!';
    }
    if (isBasic) {
      return 'Fim do fragmento sem códon STOP: o ribossomo estagna na ponta 3′ (não há liberação canônica sem STOP).';
    }
    return ribo.org === 'prok'
      ? 'Fim do fragmento sem códon STOP (mRNA truncado): ribossomo 70S estagna na ponta 3′ (em bactérias, tmRNA/SmpB resgata via trans-tradução).'
      : 'Fim do fragmento sem códon STOP (Non-Stop Decay · NSD): sem eRF1, o ribossomo 80S estagna na ponta 3′ e Dom34/Hbs1–exossomo recicla o transcrito.';
  };

  const renderRibosomeSvg = (stepIdx, subPhase = 1, { idle = false } = {}) => {
    const layers = ensureRiboLayers();
    if (!layers) return;
    if (hudCodeEl) hudCodeEl.hidden = document.getElementById('wb-genetic-code')?.value !== 'mito_vert';
    const m = getModel();
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    const total = ribo.steps.length;
    const done = stepIdx >= total && total > 0;
    const activeIdx = done ? total - 1 : Math.max(0, stepIdx);
    const activeSt = ribo.steps[activeIdx] || null;
    const prevSt = activeIdx > 0 ? ribo.steps[activeIdx - 1] : null;
    const exitSt = activeIdx > 1 ? ribo.steps[activeIdx - 2] : null;
    const isInit = activeIdx === 0 && activeSt?.codon === 'AUG';
    const isStop = activeSt?.kind === 'stop';

    // Em repouso (idle): Sítio P abriga prevSt e Sítio A aguarda. Em siteA/animação: Sítio A acopla e PTC transfere antes da translocação!
    const decodeT = idle ? 0 : Math.min(1, subPhase / 0.36);
    const ptcT = idle ? 0 : (subPhase > 0.36 ? Math.min(1, (subPhase - 0.36) / 0.28) : 0);
    const translocT = (!idle && !isInit && !isStop && !done && subPhase > 0.64)
      ? Math.min(1, (subPhase - 0.64) / 0.36)
      : 0;
    const easeTransloc = translocT * translocT * (3 - 2 * translocT);
    const ptcActive = !idle && subPhase > 0.36 && subPhase <= 0.74 && !isInit && !done;
    const slideShiftX = -RIBO_CODON_PITCH * easeTransloc;
    const ratchetDeg = translocT > 0 ? Math.sin(translocT * Math.PI) * 2.0 : 0;

    // Montagem progressiva na iniciação (40S varre até AUG -> acopla Met-tRNAi -> 60S une)
    const initScanT = isInit ? (idle ? 0 : smoothstep(0, 0.42, subPhase)) : 1;
    const dx40S = isInit ? -58 * (1 - initScanT) : 0;
    const initJoin60T = isInit ? (idle ? 0 : smoothstep(0.66, 1.0, subPhase)) : 1;
    const dy60Init = isInit ? -18 * (1 - initJoin60T) : 0;
    const op60Init = isInit ? (0.74 + 0.26 * initJoin60T) : 1;

    // Headroom citoplasmático no topo (+22px) para a cadeia nascente curvar sem cortar mesmo no estado dissociado!
    const yOff = (ribo.polysome ? 28 : 0) + 22;
    const dissocDy = done ? -12 : dy60Init;
    const yTop = yOff + dissocDy;

    // 1. Camada Polissomo
    const polyParts = [];
    if (ribo.polysome) {
      const miniRibos = [170, 380, 590];
      polyParts.push(`<g class="dogma-svg-hit" data-ribo-hit="polysome" tabindex="0" role="button" aria-label="Polirribossomo: múltiplos ribossomos no mesmo RNAm">`);
      polyParts.push(`<line x1="70" y1="20" x2="690" y2="20" stroke="var(--base-u)" stroke-width="2.4" stroke-dasharray="5 3"/>`);
      polyParts.push(`<text x="56" y="23" text-anchor="end" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">5'</text>`);
      polyParts.push(`<text x="702" y="23" text-anchor="start" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">3'</text>`);
      miniRibos.forEach((_rx, idx) => {
        const chainLen = idx + 2;
        const adv = (activeIdx + easeTransloc) * 26;
        const span = 520;
        const rawPos = (idx * 175 + adv) % span;
        const mx = 120 + rawPos;
        const edgeFade = Math.min(1, Math.min(rawPos / 36, (span - rawPos) / 36));
        polyParts.push(`<g opacity="${(0.3 + 0.7 * edgeFade).toFixed(2)}">`);
        polyParts.push(`<ellipse cx="${mx.toFixed(1)}" cy="18" rx="24" ry="9.5" fill="color-mix(in srgb, var(--accent) 22%, var(--surface))" stroke="var(--accent)" stroke-width="1.5"/>`);
        polyParts.push(`<text x="${mx.toFixed(1)}" y="21" text-anchor="middle" font-size="6.6" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">${m.largeSub}/${m.smallSub} #${idx + 1}</text>`);
        for (let b = 0; b < chainLen; b++) {
          polyParts.push(`<circle cx="${(mx - 6 + b * 6).toFixed(1)}" cy="${6 - (b % 2) * 2}" r="2.4" fill="var(--strand-lead)"/>`);
        }
        polyParts.push(`</g>`);
      });
      polyParts.push(`</g>`);
    }

    // 2. Camada Subunidade Maior (60S/50S) + Túnel + Sítios E/P/A (borda inferior em y=166 acima da alça anticódon!)
    const largeParts = [];
    const canonicalDone = done && hasCanonicalStop();
    largeParts.push(`<g transform="translate(0,${yTop.toFixed(1)})" opacity="${canonicalDone ? '0.68' : op60Init.toFixed(2)}">`);
    largeParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="largeSub" tabindex="0" role="button" aria-label="Subunidade Maior ${m.largeSub}">`,
      `<path d="M 196 168 C 186 78, 248 44, 356 44 L 360 76 L 400 76 L 404 44 C 520 44, 574 78, 564 168 Z" fill="url(#rb3d-rad-accent)" stroke="var(--accent)" stroke-width="2.2" filter="url(#rb3d-shadow)"/>`,
      `<path d="M 218 106 C 232 62, 276 52, 344 52" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.34" pointer-events="none"/>`,
      `<text x="${isBasic ? '218' : '254'}" y="74" font-size="${isBasic ? '9.0' : '10.5'}" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Subunidade Maior' : m.largeSub}</text>`,
      `</g>`
    );
    largeParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="tunnel" tabindex="0" role="button" aria-label="Túnel de saída polipeptídica">`,
      `<rect x="358" y="38" width="44" height="40" rx="8" fill="url(#riboTunnelGrad)" stroke="var(--border)" stroke-dasharray="3 2" stroke-width="1.4"/>`,
      `<text x="352" y="74" text-anchor="end" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Túnel</text>`,
      `</g>`
    );
    [
      { id: 'siteE', x: SITE_E_X, label: 'E', clr: 'var(--muted)' },
      { id: 'siteP', x: SITE_P_X, label: 'P', clr: 'var(--accent)' },
      { id: 'siteA', x: SITE_A_X, label: 'A', clr: 'var(--base-t)' }
    ].forEach((pk) => {
      largeParts.push(
        `<g class="dogma-svg-hit" data-ribo-hit="${pk.id}" tabindex="0" role="button" aria-label="Sítio ${pk.label}">`,
        `<rect x="${pk.x - 45}" y="80" width="90" height="86" rx="12" fill="color-mix(in srgb, ${pk.clr} 8%, var(--surface))" stroke="${pk.clr}" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.94"/>`,
        `<text x="${pk.id === 'siteP' ? pk.x - 36 : pk.x}" y="92" text-anchor="${pk.id === 'siteP' ? 'start' : 'middle'}" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="${pk.clr}">Sítio ${pk.label}</text>`,
        `</g>`
      );
    });
    // PTC posicionado acima das bordas dos sítios P/A com fundo opaco — zero invasão das caixas!
    largeParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="ptc" tabindex="0" role="button" aria-label="Centro Peptidil-Transferase (${m.ptcRna})">`,
      `<rect x="406" y="54" width="${isBasic ? 82 : 68}" height="21" rx="10.5" fill="${ptcActive ? 'color-mix(in srgb, var(--enz-lig) 34%, var(--surface))' : 'var(--surface)'}" stroke="${ptcActive ? 'var(--enz-lig)' : 'var(--enz-fix)'}" stroke-width="${ptcActive ? 2.2 : 1.5}"/>`,
      `<text x="${isBasic ? 447 : 440}" y="67.5" text-anchor="middle" font-size="${isBasic ? '6.6' : '7.3'}" font-weight="800" font-family="var(--font-mono)" fill="${ptcActive ? 'var(--enz-lig)' : 'var(--enz-fix)'}">${isBasic ? 'Montagem (PTC)' : m.ptcRna}</text>`,
      ptcActive ? `<path d="M 392 98 Q 428 84 464 98" fill="none" stroke="var(--enz-lig)" stroke-width="2.2" stroke-dasharray="4 2"/>` : '',
      ptcActive && !isStop ? `<rect x="400" y="34" width="96" height="14" rx="7" fill="var(--surface)" stroke="var(--enz-lig)" stroke-width="1.1"/><text x="448" y="43.5" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">Ligação Peptídica →</text>` : '',
      `</g>`
    );
    largeParts.push(`</g>`);

    // 3. Camada Cadeia Polipeptídica Nascente (SPLINE PARAMÉTRICA CONTÍNUA + FADE N-TERMINAL, ZERO SOBRESCRITA!)
    const chainLines = [];
    const chainBeads = [];
    const chainPointAt = (s, releaseLift = 0) => {
      if (s <= 0) return { x: 380, y: 66 + releaseLift };
      if (s < 1) {
        const t = s;
        return { x: 380 - 6 * t, y: 66 - 24 * t + releaseLift };
      }
      if (s < 2) {
        const t = s - 1;
        return { x: 374 - 30 * t, y: 42 - 18 * t + releaseLift };
      }
      const k = s - 2;
      return {
        x: 344 - k * 24.5,
        y: 24 + Math.sin(k * 0.92) * 4.5 + releaseLift
      };
    };

    const builtCount = done
      ? ribo.steps.filter(s => s.kind !== 'stop').length
      : (isInit ? 0 : Math.min(stepIdx, ribo.steps.length));
    const existingEntries = ribo.steps.slice(0, builtCount)
      .map((s, si) => ({ step: s, stepIndex: si }))
      .filter(e => e.step.kind !== 'stop');
    const advance = (!done && !isInit && !idle && !isStop && subPhase > 0.44)
      ? Math.min(1, (subPhase - 0.44) / 0.56)
      : 0;
    const easeAdv = advance * advance * (3 - 2 * advance);
    const MAX_SPLINE_BEADS = 12;
    const hiddenNCount = Math.max(0, existingEntries.length - MAX_SPLINE_BEADS);
    const visibleExisting = existingEntries.slice(-(MAX_SPLINE_BEADS + 1));

    const nodes = [];
    const releaseLift = canonicalDone ? -2 : 0;
    if (visibleExisting.length > 0) {
      let anchorX = SITE_P_X;
      if (!done && !idle && !isStop) {
        if (ptcT > 0 && translocT === 0) anchorX = SITE_P_X + (SITE_A_X - SITE_P_X) * smoothstep(0.15, 0.85, ptcT);
        else if (translocT > 0) anchorX = SITE_A_X + slideShiftX;
      }
      visibleExisting.slice().reverse().forEach((entry, ageIdx) => {
        const sPos = ageIdx + easeAdv;
        if (sPos > MAX_SPLINE_BEADS + 0.35) return;
        const pt = chainPointAt(sPos, releaseLift);
        const op = sPos > MAX_SPLINE_BEADS - 0.6 ? Math.max(0.06, 1 - (sPos - (MAX_SPLINE_BEADS - 0.6)) / 0.95) : 1;
        nodes.push({ x: pt.x, y: pt.y, aa: entry.step.aa, label: aaLabelForStep(entry.step, entry.stepIndex), op });
      });

      if (!canonicalDone) {
        const tailEnd = nodes[0];
        if (tailEnd) {
          chainLines.push(`<path d="M ${anchorX.toFixed(1)} ${(114 + releaseLift).toFixed(1)} Q ${((anchorX + tailEnd.x) * 0.5).toFixed(1)} ${(88 + releaseLift).toFixed(1)} ${tailEnd.x.toFixed(1)} ${tailEnd.y.toFixed(1)}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round"/>`);
        }
      }
    }

    // Novo aminoácido no Sítio A desliza continuamente até o pé do túnel (s=0) à medida que easeAdv: 0->1
    if (!done && !isInit && !idle && !isStop && activeSt?.aa && easeAdv > 0.04) {
      const aXNow = SITE_A_X + (1 - decodeT) * 44 + slideShiftX;
      const aYNow = 96;
      const dest0 = chainPointAt(0, releaseLift);
      const nx = aXNow * (1 - easeAdv) + dest0.x * easeAdv;
      const ny = aYNow * (1 - easeAdv) + dest0.y * easeAdv;
      nodes.unshift({ x: nx, y: ny, aa: activeSt.aa, label: aaLabelForStep(activeSt, activeIdx), op: 1 });
    }

    if (nodes.length > 0) {
      if (nodes.length > 1) {
        chainLines.push(`<path d="${catmullRomPath(nodes, 0.5)}" fill="none" stroke="var(--fg)" stroke-width="2.5" stroke-linecap="round" opacity="0.78"/>`);
      }
      nodes.forEach(({ x, y, aa, label, op }) => {
        emit3dSphere(chainBeads, {
          cx: x,
          cy: y,
          r: 10.0,
          fill: classSphereFill(aa.type, 'rb3d'),
          stroke: 'var(--surface)',
          strokeWidth: 1.6,
          label: label || aa.abbr,
          ink: chemInkForType(aa.type),
          fontSize: (label || aa.abbr).length > 3 ? 5.6 : 6.2,
          opacity: op,
          shadowFilter: 'url(#rb3d-shadow)'
        });
      });
      const nTip = nodes[nodes.length - 1];
      const nBadgeText = hiddenNCount > 0 ? `N (+${hiddenNCount} aa)` : 'N-term';
      const nBadgeW = hiddenNCount > 0 ? 64 : 44;
      const badgeAbove = nTip.x > 350;
      const nBadgeX = badgeAbove
        ? Math.max(8, nTip.x - nBadgeW / 2)
        : Math.max(8, nTip.x - nBadgeW - 14);
      const nBadgeY = badgeAbove
        ? Math.max(4, nTip.y - 28)
        : (nTip.y - 8);
      chainBeads.push(
        `<rect x="${nBadgeX.toFixed(1)}" y="${nBadgeY.toFixed(1)}" width="${nBadgeW}" height="16" rx="8" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.3"/>`,
        `<text x="${(nBadgeX + nBadgeW / 2).toFixed(1)}" y="${(nBadgeY + 10.8).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${nBadgeText}</text>`
      );
      if (done) {
        if (canonicalDone) {
          chainBeads.push(
            `<rect x="442" y="18" width="128" height="20" rx="10" fill="var(--success-soft)" stroke="var(--success)" stroke-width="1.5"/>`,
            `<text x="506" y="31" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--success)">Polipeptídeo liberado ✓</text>`
          );
        } else {
          const nsdText = ribo.org === 'prok' ? 'Sem STOP · tmRNA (70S)' : 'Sem STOP · Estagnado (NSD)';
          chainBeads.push(
            `<rect x="424" y="18" width="154" height="20" rx="10" fill="color-mix(in srgb, var(--base-t) 16%, var(--surface))" stroke="var(--chem-apolar)" stroke-width="1.5"/>`,
            `<text x="501" y="31" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--chem-apolar)">${nsdText}</text>`
          );
        }
      }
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
        const exLift = 16 * easeTransloc;
        const exOp = Math.max(0.12, 0.78 * (1 - easeTransloc));
        trnaParts.push(drawTrnaSvg(SITE_E_X + exShift, trnaBaseY - exLift, '', anticodonFor(exitSt.codon), 'var(--muted)', { opacity: exOp, hit: 'siteE', ariaLabel: `tRNA saindo no Sítio E (${exitSt.aa.abbr})` }));
      } else if (idle && exitSt && exitSt.kind !== 'stop') {
        trnaParts.push(drawTrnaSvg(SITE_E_X, trnaBaseY, '', anticodonFor(exitSt.codon), 'var(--muted)', { opacity: 0.72, hit: 'siteE', ariaLabel: `tRNA descarregado no Sítio E (${exitSt.aa.abbr})` }));
      }

      // Sítio P: na iniciação, Met-tRNAi acompanha varredura da subunidade menor até AUG; depois segura peptidil-tRNA
      if (isInit && stepIdx === 0) {
        const initTag = ribo.org === 'prok' ? 'fMet' : 'Met';
        const initClr = classColorForType(activeSt.aa.type);
        if (!idle) {
          const initDockT = smoothstep(0.28, 0.72, subPhase);
          const initInX = SITE_P_X + dx40S;
          const initInY = trnaBaseY - (1 - initDockT) * 20;
          trnaParts.push(drawTrnaSvg(initInX, initInY, initTag, anticodonFor(activeSt.codon), initClr, {
            cargoInk: chemInkForType(activeSt.aa.type),
            hit: 'siteP',
            ariaLabel: `${m.initTrna} no Sítio P`
          }));
          if (initScanT < 0.92) {
            trnaParts.push(`<rect x="${(initInX - 46).toFixed(1)}" y="74" width="92" height="16" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.2"/><text x="${initInX.toFixed(1)}" y="84.5" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">Varredura 5'→3' ▶</text>`);
          }
          if (initDockT > 0.65) emitCodonHBonds(initInX, activeSt.codon, (initDockT - 0.65) / 0.35);
        } else {
          trnaParts.push(
            `<g opacity="0.90">`,
            `<text x="${SITE_P_X}" y="131" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)">` +
            `<tspan x="${SITE_P_X}" dy="0">Varredura (${m.smallSub})</tspan>` +
            `<tspan x="${SITE_P_X}" dy="12">${m.initTrna} → AUG</tspan></text>`,
            `</g>`
          );
        }
      } else if (prevSt && prevSt.kind !== 'stop') {
        const pClr = classColorForType(prevSt.aa.type);
        const pX = SITE_P_X + slideShiftX;
        trnaParts.push(drawTrnaSvg(pX, trnaBaseY, '', anticodonFor(prevSt.codon), pClr, { hit: 'siteP', ariaLabel: `Peptidil-tRNA no Sítio P (${prevSt.aa.abbr})` }));
        if (idle || easeTransloc < 0.35) emitCodonHBonds(pX, prevSt.codon, idle ? 1 : (1 - easeTransloc / 0.35));
      }

      // Sítio A: em idle exibe silhueta pontilhada de ancoragem aguardando o tRNA cognato; na animação entra e transloca!
      if (!isInit) {
        const rfShort = ribo.org === 'prok'
          ? (activeSt.codon === 'UAA' ? 'RF1/RF2' : (activeSt.codon === 'UGA' ? 'RF2' : 'RF1'))
          : 'eRF1';
        if (idle) {
          const guideClr = isStop ? 'var(--base-u)' : 'var(--base-t)';
          trnaParts.push(
            `<path d="M ${SITE_A_X - 18} 118 H ${SITE_A_X + 18} L ${SITE_A_X + 24} 152 H ${SITE_A_X - 24} Z" fill="none" stroke="${guideClr}" stroke-width="1.3" stroke-dasharray="3 2" opacity="0.65"/>`,
            `<text x="${SITE_A_X}" y="131" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="${guideClr}" opacity="0.92">` +
            `<tspan x="${SITE_A_X}" dy="0">${isStop ? 'Aguardando' : 'Livre · Sítio A'}</tspan>` +
            `<tspan x="${SITE_A_X}" dy="12">${isStop ? rfShort : activeSt.codon}</tspan></text>`
          );
        } else {
          const aX = SITE_A_X + (1 - decodeT) * 44 + slideShiftX;
          const aY = trnaBaseY - (1 - decodeT) * 24;
          const aClr = isStop ? 'var(--base-u)' : classColorForType(activeSt.aa.type);
          // Fade suave na transferência de cargo ao PTC (sem pop abrupto)
          const cargoFade = isStop ? 1 : (ptcT <= 0.35 ? 1 : Math.max(0, 1 - smoothstep(0.35, 0.62, ptcT)));
          trnaParts.push(drawTrnaSvg(
            aX,
            aY,
            isStop ? rfShort : activeSt.aa.abbr,
            isStop ? 'STOP' : anticodonFor(activeSt.codon),
            aClr,
            {
              isStop,
              cargoOpacity: cargoFade,
              cargoInk: isStop ? 'var(--on-base-u)' : chemInkForType(activeSt.aa.type),
              hit: isStop ? 'factor' : 'siteA',
              ariaLabel: isStop ? `Fator de liberação ${rfShort}` : `Aminoacil-tRNA ${activeSt.aa.abbr} no Sítio A`
            }
          ));
          if (!isStop && decodeT > 0.65) {
            const hbOp = easeTransloc < 0.35
              ? Math.min(1, (decodeT - 0.65) / 0.35) * (1 - easeTransloc / 0.35)
              : (easeTransloc > 0.72 ? (easeTransloc - 0.72) / 0.28 : 0);
            emitCodonHBonds(aX, activeSt.codon, hbOp);
          }

          const isTranslocPhase = subPhase > 0.68 && !isStop;
          const factorText = isBasic
            ? (isStop ? 'Fator de Parada' : (isTranslocPhase ? 'Avança 1 códon' : 'Entrega tRNA'))
            : (isStop
              ? getReleaseFactorFor(activeSt.codon, ribo.org)
              : (isTranslocPhase ? m.efTransloc : m.efDecode));
          const fx = isTranslocPhase ? (576 - 14 * Math.sin(translocT * Math.PI)) : (578 + (1 - decodeT) * 18);
          trnaParts.push(
            `<g class="dogma-svg-hit" data-ribo-hit="factor" tabindex="0" role="button" aria-label="Fator ${factorText}">`,
            `<rect x="${fx.toFixed(1)}" y="102" width="114" height="22" rx="11" fill="color-mix(in srgb, var(--enz-topo) 18%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.6"/>`,
            `<text x="${(fx + 57).toFixed(1)}" y="116" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${factorText}</text>`,
            `</g>`
          );
          if (!isStop && !isBasic && ((subPhase > 0.30 && subPhase < 0.62) || subPhase > 0.80)) {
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
    // Indicadores sutis de fluxo citoplasmático nas margens laterais (quando fora do Desafio tRNA)
    if (!ribo.gameMode && !done && !isStop && ribo.step > 0) {
      trnaParts.push(
        `<text x="68" y="92" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)" opacity="0.78">← tRNA livre</text>`,
        `<text x="676" y="92" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)" opacity="0.82">aa-tRNA · ${ribo.org === 'prok' ? 'EF-Tu' : 'eEF1A'} →</text>`
      );
    }
    // Indicador discreto do Desafio tRNA 2.0 no citosol (botões ficam apenas na barra #ribo-game-bar para evitar duplicação)
    if (ribo.gameMode && ribo.gameChoices.length && idle && !done && !isStop) {
      trnaParts.push(
        `<rect x="578" y="34" width="166" height="24" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.3"/>`,
        `<text x="661" y="49" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">Escolha o tRNA abaixo ↓</text>`
      );
    }
    if (ribo.rejectAnim) {
      const ra = ribo.rejectAnim;
      const bounce = Math.sin(ra.t * Math.PI);
      const vib = Math.sin(ra.t * Math.PI * 6) * 7 * bounce;
      const rxNow = 640 + (SITE_A_X - 640) * bounce + vib;
      const ryNow = 104 + 26 * bounce;
      trnaParts.push(drawTrnaSvg(rxNow, ryNow, ra.aa, ra.anti, 'var(--danger)', { cargoInk: '#fff', scale: 0.88, opacity: 0.94, hit: 'factor' }));
      trnaParts.push(
        `<rect x="${(rxNow - 42).toFixed(1)}" y="${(ryNow - 62).toFixed(1)}" width="84" height="16" rx="8" fill="var(--danger)" stroke="var(--surface)" stroke-width="1"/>`,
        `<text x="${rxNow.toFixed(1)}" y="${(ryNow - 51).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="#fff">✗ Rejeitado!</text>`
      );
    }
    trnaParts.push(`</g>`);

    // 5. Camada mRNA CONTÍNUA (onda helicoidal sutil nas extremidades 5'/3' + deslize visível ← 3 nt na translocação)
    const mrnaParts = [];
    const mrnaY = 216 + yOff;
    const wavePhaseShift = (activeIdx * RIBO_CODON_PITCH - slideShiftX) * 0.13;
    const yMrnaAt = (x) => {
      let env = 0;
      if (x < 215) env = 1 - smoothstep(160, 215, x);
      else if (x > 545) env = smoothstep(545, 600, x);
      return mrnaY + 5.2 * Math.sin(x * 0.13 + wavePhaseShift) * env;
    };
    const slotBaseIdx = isInit ? 1 : activeIdx;
    const lastIdx = Math.max(0, ribo.steps.length - 1);
    const lastCenterX = SITE_A_X + (lastIdx - slotBaseIdx) * RIBO_CODON_PITCH + slideShiftX;
    const rawEndX = lastCenterX + 46 + (done ? 14 : 22);
    const mrnaEndX = Math.max(152, Math.min(716, rawEndX));
    const showRealEnd = rawEndX <= 716;

    const mrnaPts = [];
    for (let x = 42; x <= mrnaEndX; x += 4) mrnaPts.push([x, yMrnaAt(x)]);
    mrnaPts.push([mrnaEndX, yMrnaAt(mrnaEndX)]);
    const mrnaPathD = `M ${mrnaPts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')}`;
    mrnaParts.push(`<path d="${mrnaPathD}" data-ribo-mrna-end="${mrnaEndX.toFixed(1)}" fill="none" stroke="var(--base-u)" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>`);
    mrnaParts.push(`<text x="24" y="${mrnaY + 4}" text-anchor="end" font-size="9.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">5'</text>`);
    if (showRealEnd) {
      const endY = yMrnaAt(mrnaEndX);
      const endTag = (ribo.org === 'euk' && mrnaEndX <= 650) ? "Poli-A 3'" : "3'";
      mrnaParts.push(`<circle cx="${mrnaEndX.toFixed(1)}" cy="${endY.toFixed(1)}" r="3.8" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.8"/>`);
      mrnaParts.push(`<text x="${(mrnaEndX + 10).toFixed(1)}" y="${(endY + 3.5).toFixed(1)}" text-anchor="start" font-size="8.8" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">${endTag}</text>`);
    } else {
      mrnaParts.push(`<text x="726" y="${mrnaY + 4}" text-anchor="start" font-size="9.5" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">3'</text>`);
    }
    mrnaParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="initSignal" tabindex="0" role="button" aria-label="Sinal de iniciação 5' (${ribo.org === 'euk' ? 'm⁷G·eIF4E/4A → Kozak' : 'Shine-Dalgarno ↔ 16S rRNA'})">`,
      `<rect x="30" y="${mrnaY - 10.5}" width="104" height="21" rx="10.5" fill="var(--surface)" stroke="var(--border)" stroke-width="1.3"/>`,
      `<text x="82" y="${mrnaY + 2.3}" text-anchor="middle" font-size="6.1" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? "Início (5')" : (ribo.org === 'euk' ? "m⁷G·eIF4E/4A → Kozak" : "SD 5'-AGGAGG ↔ 16S")}</text>`,
      `</g>`
    );

    mrnaParts.push(`<g clip-path="url(#ribo-mrna-clip)">`);
    for (let offset = -3; offset <= 3; offset++) {
      const idx = slotBaseIdx + offset;
      const st = ribo.steps[idx];
      if (!st) continue;
      const sx = SITE_A_X + offset * RIBO_CODON_PITCH + slideShiftX;
      if (sx + 44 < 134 || sx - 44 > 714) continue;
      const isCur = idx === activeIdx && !done;
      mrnaParts.push(`<rect x="${(sx - 44).toFixed(1)}" y="${mrnaY - 22}" width="88" height="28" rx="6" fill="none" stroke="${isCur ? (st.kind === 'stop' ? 'var(--base-u)' : 'var(--accent)') : 'var(--border)'}" stroke-width="${isCur ? 1.8 : 1}" stroke-dasharray="${isCur ? '' : '3 2'}" opacity="${isCur ? '0.92' : '0.55'}"/>`);
      for (let bi = 0; bi < 3; bi++) {
        const b = st.codon[bi];
        const bx = sx + (bi - 1) * RIBO_BASE_PITCH;
        if (bx < 134 || bx > 714) continue;
        const by = yMrnaAt(bx);
        const dyM = yMrnaAt(bx + 3) - yMrnaAt(bx - 3);
        const angDeg = (Math.atan2(dyM, 6) * 180) / Math.PI;
        mrnaParts.push(`<circle cx="${(bx - RIBO_BASE_PITCH * 0.5).toFixed(1)}" cy="${yMrnaAt(bx - RIBO_BASE_PITCH * 0.5).toFixed(1)}" r="2.3" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.2"/>`);
        emitLocalRotatedBase(mrnaParts, {
          x: bx,
          yAttach: by - 2.0,
          angleDeg: angDeg,
          hLen: 16.5,
          relief: 4.4,
          hw: 8.0,
          sgn: -1,
          base: b,
          col: BASE_COLORS[b] || 'var(--accent)',
          opacity: 0.98,
          fontSize: 7.4,
          maxAngle: 24
        });
      }
    }
    if (translocT > 0.05) {
      mrnaParts.push(
        `<rect x="314" y="${mrnaY + 18}" width="132" height="16" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.2"/>`,
        `<text x="380" y="${mrnaY + 28.5}" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">mRNA desliza ◀ 3 nt</text>`
      );
    }
    mrnaParts.push(`</g>`);

    // 6. Camada Subunidade Menor (40S / 30S) com varredura na iniciação e dissociação explícita apenas com STOP canônico
    const smallY = 232 + yOff + (canonicalDone ? 18 : 0);
    const smallParts = [
      `<g class="dogma-svg-hit" data-ribo-hit="smallSub" tabindex="0" role="button" aria-label="Subunidade Menor ${m.smallSub}" opacity="${canonicalDone ? '0.68' : '1'}" transform="translate(${dx40S.toFixed(1)},0) rotate(${ratchetDeg.toFixed(2)} 380 ${smallY + 20})">`,
      `<path d="M 210 ${smallY} H 550 C 550 ${smallY + 40}, 490 ${smallY + 46}, 380 ${smallY + 46} C 270 ${smallY + 46}, 210 ${smallY + 40}, 210 ${smallY} Z" fill="url(#rb3d-rad-lead)" stroke="var(--strand-lead)" stroke-width="2" filter="url(#rb3d-shadow)"/>`,
      `<path d="M 232 ${smallY + 8} H 528" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.32" pointer-events="none"/>`,
      `<text x="380" y="${smallY + 26}" text-anchor="middle" font-size="9.4" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${isBasic ? "Subunidade Menor · Leitura 5' → 3' ▶" : `${m.smallSub} · Centro Decodificador · Leitura 5' → 3' ▶`}</text>`,
      `</g>`
    ];

    svgEl.setAttribute('viewBox', `4 6 748 ${ribo.polysome ? 336 : 302}`);
    riboPool.patchLayer('polysome', () => polyParts.join(''));
    riboPool.patchLayer('large', () => largeParts.join(''));
    riboPool.patchLayer('chain', () => `${chainLines.join('')}${chainBeads.join('')}`);
    riboPool.setTransform('chain', `translate(0,${yTop.toFixed(1)})`);
    riboPool.patchLayer('trna', () => trnaParts.join(''));
    riboPool.patchLayer('mrna', () => mrnaParts.join(''));
    riboPool.patchLayer('small', () => smallParts.join(''));
  };

  // Micro-jogo interativo "Desafio tRNA 2.0": cliques no SVG ou barra + rebote físico de rejeição estérica
  const triggerTrnaReject = (ch) => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce) return;
    if (ribo.rejectRaf) cancelAnimationFrame(ribo.rejectRaf);
    const startT = performance.now();
    const dur = 480;
    const stepReject = (now) => {
      const frac = Math.min(1, (now - startT) / dur);
      ribo.rejectAnim = { aa: ch.aa, anti: ch.anti, t: frac };
      renderRibosomeSvg(ribo.idx, 0, { idle: true });
      if (frac < 1) {
        ribo.rejectRaf = requestAnimationFrame(stepReject);
      } else {
        ribo.rejectRaf = 0;
        ribo.rejectAnim = null;
        renderRibosomeSvg(ribo.idx, 0, { idle: true });
      }
    };
    ribo.rejectRaf = requestAnimationFrame(stepReject);
  };

  const handleTrnaChoice = (choiceIdx) => {
    const ch = ribo.gameChoices[choiceIdx];
    const st = ribo.steps[ribo.idx];
    if (!ch || !st || ribo.gameRejected.has(ch.anti)) return;
    const targetCodon = st.codon;
    const btns = gameOptsEl?.querySelectorAll('button') || [];
    const btn = btns[choiceIdx];
    ribo.gameTotal++;
    if (ch.ok) {
      ribo.gameHits++;
      ribo.gameStreak++;
      const prevBest = Number(getPref('proteinSynthesis.trnaBestStreak', '0')) || 0;
      if (ribo.gameStreak > prevBest) {
        setPref('proteinSynthesis.trnaBestStreak', String(ribo.gameStreak));
      }
      btn?.classList.add('is-correct');
      notifyMissionDone('ribo_translate');
      if (gameFbEl) {
        gameFbEl.textContent = `✓ Pareamento Watson-Crick exato! 5'-${targetCodon}-3' ↔ 3'-${ch.anti}-5' (${ch.aa}) acopla no ribossomo.`;
        gameFbEl.hidden = false;
      }
      btns.forEach(b => { b.disabled = true; });
      if (gameScoreEl) gameScoreEl.textContent = `Acertos: ${ribo.gameHits} / ${ribo.gameTotal} · Combo ×${ribo.gameStreak}`;
      executeStep(false);
    } else {
      ribo.gameStreak = 0;
      ribo.gameRejected.add(ch.anti);
      if (btn) {
        btn.classList.add('is-wrong');
        btn.disabled = true;
      }
      if (gameFbEl) {
        gameFbEl.textContent = `✗ Rejeitado pelo Centro Decodificador (eEF1A/EF-Tu): 3'-${ch.anti}-5' não pareia com 5'-${targetCodon}-3'. Tente outro tRNA!`;
        gameFbEl.hidden = false;
      }
      if (gameScoreEl) gameScoreEl.textContent = `Acertos: ${ribo.gameHits} / ${ribo.gameTotal} · Combo ×${ribo.gameStreak}`;
      triggerTrnaReject(ch);
    }
  };

  const renderTrnaGameBar = () => {
    if (!gameBar || !gameOptsEl) return;
    if (!ribo.gameMode || ribo.idx >= ribo.steps.length) {
      ribo.gameChoices = [];
      ribo.gameRejected.clear();
      gameBar.hidden = true;
      return;
    }
    const st = ribo.steps[ribo.idx];
    if (!st || st.kind === 'stop') {
      ribo.gameChoices = [];
      ribo.gameRejected.clear();
      gameBar.hidden = true;
      return;
    }
    const targetCodon = st.codon;
    const correctAnti = anticodonFor(targetCodon);
    const allSenseCodons = Object.keys(CODONS).filter(c => CODONS[c].abbr !== 'STOP' && anticodonFor(c) !== correctAnti);
    const diffCount = (a, b) => (a[0] !== b[0] ? 1 : 0) + (a[1] !== b[1] ? 1 : 0) + (a[2] !== b[2] ? 1 : 0);
    const nearCognates = allSenseCodons.filter(c => diffCount(c, targetCodon) === 1 && c[2] === targetCodon[2] && CODONS[c].abbr !== st.aa.abbr);
    const d1Codon = nearCognates.length
      ? nearCognates[(ribo.idx * 5 + 1) % nearCognates.length]
      : allSenseCodons[(ribo.idx * 7 + 3) % allSenseCodons.length];
    const nonCognates = allSenseCodons.filter(c => diffCount(c, targetCodon) >= 2 && c !== d1Codon);
    const d2Codon = nonCognates.length
      ? nonCognates[(ribo.idx * 11 + 3) % nonCognates.length]
      : allSenseCodons[(ribo.idx * 13 + 11) % allSenseCodons.length];
    const choices = [
      { anti: correctAnti, aa: st.aa.abbr, ok: true, kind: 'cognato' },
      { anti: anticodonFor(d1Codon), aa: CODONS[d1Codon].abbr, ok: false, kind: 'quase-cognato' },
      { anti: anticodonFor(d2Codon), aa: CODONS[d2Codon].abbr, ok: false, kind: 'não-cognato' }
    ];
    const rot = (ribo.idx + targetCodon.charCodeAt(0)) % 3;
    const ordered = choices.slice(rot).concat(choices.slice(0, rot));
    ribo.gameChoices = ordered;
    ribo.gameRejected.clear();

    if (gamePromptEl) {
      gamePromptEl.textContent = ribo.idx === 0
        ? `Iniciação · Códon 5'-${targetCodon}-3' no Sítio P — clique ou arraste o tRNA iniciador cognato (3'→5'):`
        : `Decodificação · Códon 5'-${targetCodon}-3' no Sítio A — clique ou arraste o aminoacil-tRNA cognato (3'→5'):`;
    }
    const bestStreak = Math.max(ribo.gameStreak, Number(getPref('proteinSynthesis.trnaBestStreak', '0')) || 0);
    if (gameScoreEl) gameScoreEl.textContent = `Acertos: ${ribo.gameHits} / ${ribo.gameTotal} · Combo ×${ribo.gameStreak} (Recorde ×${bestStreak})`;
    if (gameFbEl) gameFbEl.hidden = true;
    gameOptsEl.textContent = '';

    ordered.forEach((ch, choiceIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beta-btn-secondary ribo-game-opt mono';
      btn.dataset.trnaChoiceIdx = String(choiceIdx);
      btn.draggable = true;
      const keyBadge = document.createElement('span');
      keyBadge.className = 'eval-opt-key mono';
      keyBadge.setAttribute('aria-hidden', 'true');
      keyBadge.textContent = String(choiceIdx + 1);
      const txtSpan = document.createElement('span');
      txtSpan.textContent = `tRNA-${ch.aa} (3'-${ch.anti}-5')`;
      btn.append(keyBadge, txtSpan);
      btn.addEventListener('click', () => handleTrnaChoice(choiceIdx));
      btn.addEventListener('dragstart', (ev) => {
        ev.dataTransfer?.setData('text/plain', String(choiceIdx));
        svgEl?.classList.add('is-trna-drop-ready');
      });
      btn.addEventListener('dragend', () => svgEl?.classList.remove('is-trna-drop-ready'));
      gameOptsEl.appendChild(btn);
    });
    if (svgEl && svgEl.dataset.trnaDropBound !== '1') {
      svgEl.dataset.trnaDropBound = '1';
      svgEl.addEventListener('dragover', (ev) => {
        if (ribo.gameMode) ev.preventDefault();
      });
      svgEl.addEventListener('drop', (ev) => {
        if (!ribo.gameMode) return;
        ev.preventDefault();
        svgEl.classList.remove('is-trna-drop-ready');
        const idx = Number(ev.dataTransfer?.getData('text/plain'));
        if (Number.isInteger(idx) && idx >= 0) handleTrnaChoice(idx);
      });
    }
    gameBar.hidden = false;
  };

  const syncScrubberAndHud = (currentIdx) => {
    const m = getModel();
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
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
        const activeCode = document.getElementById('wb-genetic-code')?.value || 'standard';
        const w = analyzeWobblePair(st.codon, anticodonFor(st.codon), activeCode);
        hudWobbleEl.textContent = w.badge;
        hudWobbleEl.title = w.note;
      }
    }
    if (hudFactorEl) {
      if (currentIdx === 0) hudFactorEl.textContent = `Iniciação: ${m.initTrna}`;
      else if (st?.kind === 'stop') hudFactorEl.textContent = `Liberação: ${getReleaseFactorFor(st.codon, ribo.org)}`;
      else hudFactorEl.textContent = `Alongamento: ${m.efDecode} / ${m.efTransloc}`;
    }
    if (codonRefPanel && codonRefPanel.dataset.built === '1') {
      const curCodon = st?.codon || '';
      codonRefPanel.querySelectorAll('.codon-cell').forEach((cell) => {
        cell.classList.toggle('is-active-codon', cell.dataset.codon === curCodon);
      });
    }
  };

  const ensureCodonRefTable = () => {
    if (!codonRefPanel || codonRefPanel.dataset.built === '1') return;
    codonRefPanel.textContent = '';
    const bases = ['U', 'C', 'A', 'G'];
    const grid = document.createElement('div');
    grid.className = 'ribo-codon-grid';
    bases.forEach((b1) => {
      const col = document.createElement('div');
      col.className = 'ribo-codon-col';
      const head = document.createElement('div');
      head.className = 'ribo-codon-col-head mono';
      head.textContent = `1ª Base: ${b1}`;
      col.appendChild(head);
      bases.forEach((b2) => {
        bases.forEach((b3) => {
          const cdn = `${b1}${b2}${b3}`;
          const info = CODONS[cdn];
          const cell = document.createElement('span');
          cell.className = `codon-cell mono${cdn === 'AUG' ? ' is-start' : ''}${info?.abbr === 'STOP' ? ' is-stop' : ''}`;
          cell.dataset.codon = cdn;
          cell.title = `${cdn}: ${info?.name || info?.abbr || ''}`;
          cell.textContent = `${cdn} → ${info?.abbr === 'STOP' ? 'STOP' : (info?.abbr || '?')}`;
          col.appendChild(cell);
        });
      });
      grid.appendChild(col);
    });
    codonRefPanel.appendChild(grid);
    codonRefPanel.dataset.built = '1';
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
      bead.textContent = aaLabelForStep(st, k);
      chainHost.appendChild(bead);
      ribo.prevAa = st.aa;
    }
    const inlineEl = document.getElementById('ribo-chain-inline');
    if (inlineEl) {
      const labels = Array.from(chainHost.querySelectorAll('.ribo-chain-aa')).map(el => el.textContent);
      inlineEl.textContent = labels.length ? `· ${labels.slice(0, 6).join(' → ')}${labels.length > 6 ? ' …' : ''}` : '';
    }
  };

  const jumpToStep = (targetIdx, customStatus = '') => {
    clearTimers();
    setPlayUI(false);
    const total = ribo.steps.length;
    const clamped = Math.max(0, Math.min(total, targetIdx));
    ribo.idx = clamped;
    ribo.subState = 'idle';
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
    const prevLabel = prev && prev.kind !== 'stop' ? aaLabelForStep(prev, ribo.idx - 1) : '';
    if (siteE) siteE.textContent = ribo.idx > 1 && ribo.steps[ribo.idx - 2]?.aa ? `E · Sai tRNA (${aaLabelForStep(ribo.steps[ribo.idx - 2], ribo.idx - 2)})` : 'E · Vazio';
    if (siteP) siteP.textContent = isAtInit ? `P · ${cur.codon} (iniciação)` : (prevLabel ? `P · ${prevLabel}-peptidil` : 'P · Vazio');
    if (siteA) siteA.textContent = isAtInit ? 'A · Livre' : (cur ? `A · ${cur.codon}` : 'A · Vazio');

    syncScrubberAndHud(ribo.idx);
    renderTrnaGameBar();
    renderRibosomeSvg(ribo.idx, 0, { idle: true });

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
        statusEl.textContent = getCompletionStatusText();
      } else if (prev) {
        statusEl.textContent = prev.kind === 'stop'
          ? `Passo ${ribo.idx}/${total}: códon de parada ${prev.codon} reconhecido — fim da proteína.`
          : `Passo ${ribo.idx}/${total}: códon ${prev.codon} adicionou ${prev.aa.name} (${prev.aa.abbr}) à cadeia.`;
      }
    }
  };

  const animateRibosomeGlide = ({ stepIdx, fromSub, toSub, durationMs = 230, finalIdx, finalSub = 0, finalIdle = true }) => {
    if (ribo.raf) {
      cancelAnimationFrame(ribo.raf);
      ribo.raf = 0;
    }
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduceMotion || !ribo.steps.length || stepIdx < 0 || stepIdx >= ribo.steps.length) {
      renderRibosomeSvg(finalIdx, finalSub, { idle: finalIdle });
      return;
    }
    const startT = performance.now();
    const tickGlide = (now) => {
      const frac = Math.min(1, (now - startT) / Math.max(80, durationMs));
      const ease = frac * frac * (3 - 2 * frac);
      const sub = fromSub + (toSub - fromSub) * ease;
      renderRibosomeSvg(stepIdx, sub);
      if (frac < 1) {
        ribo.raf = requestAnimationFrame(tickGlide);
      } else {
        ribo.raf = 0;
        renderRibosomeSvg(finalIdx, finalSub, { idle: finalIdle });
      }
    };
    ribo.raf = requestAnimationFrame(tickGlide);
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
    if (ribo.raf) {
      cancelAnimationFrame(ribo.raf);
      ribo.raf = 0;
    }
    if (ribo.idx >= ribo.steps.length) {
      setPlayUI(false);
      if (statusEl) statusEl.textContent = getCompletionStatusText();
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
    const manualSiteAPause = !autoContinue && !ribo.gameMode && !isInitP && ribo.subState === 'idle';
    const resumingFromSiteA = !autoContinue && !ribo.gameMode && !isInitP && ribo.subState === 'siteA';

    if (siteA) {
      if (isInitP) siteA.textContent = 'A · Livre (próx. códon)';
      else if (st.kind === 'stop') siteA.textContent = `A · ${getReleaseFactorFor(st.codon, ribo.org)} (${st.codon})`;
      else if (manualSiteAPause) siteA.textContent = `A · ${st.codon} (${st.aa.abbr} · PTC)`;
      else siteA.textContent = `A · ${st.codon}`;
    }
    const curStepLabel = aaLabelForStep(st, stepIndex);
    if (siteP) siteP.textContent = isInitP ? `P · ${st.codon} (${curStepLabel})` : (ribo.prevAa ? `P · ${ribo.prevAa.abbr}` : 'P · Livre');
    syncScrubberAndHud(stepIndex);

    if (statusEl) {
      const isBasic = document.body?.getAttribute('data-layer') === 'basic';
      if (isInitP) {
        statusEl.textContent = isBasic
          ? `Início: subunidade menor encontra AUG e ${anti} traz ${ribo.org === 'prok' ? 'Formilmetionina (fMet)' : 'Metionina (MET)'} enquanto a maior se acopla.`
          : `Iniciação (${m.label}): ${m.smallSub} varre 5'→3' até AUG, ${m.initTrna} (${anti}) pareia no Sítio P e ${m.largeSub} acopla.`;
      } else if (st.kind === 'stop') {
        statusEl.textContent = isBasic
          ? `Fim da receita! O códon de parada ${st.codon} chama o fator de liberação e solta a proteína pronta.`
          : `Códon de parada ${st.codon} no Sítio A: ${getReleaseFactorFor(st.codon, ribo.org)} recruta H₂O ao PTC e libera o polipeptídeo.`;
      } else if (manualSiteAPause) {
        const w = analyzeWobblePair(st.codon, anti, document.getElementById('wb-genetic-code')?.value || 'standard');
        statusEl.textContent = isBasic
          ? `Sítio A ocupado: tRNA (${anti}) pareia com ${st.codon} entregando ${st.aa.name} (${st.aa.abbr}). Clique Passo +1 para translocar.`
          : `[Sub-etapa Sítio A] ${m.efDecode} ancora tRNA (${anti}) em ${st.codon} (${w.badge}); ribozima ${m.ptcRna} catalisa ligação peptídica para ${st.aa.name}. Pressione Passo +1 para translocar 3 nt.`;
      } else {
        const w = analyzeWobblePair(st.codon, anti, document.getElementById('wb-genetic-code')?.value || 'standard');
        statusEl.textContent = isBasic
          ? `O ribossomo desliza o RNAm em 1 códon e expulsa o tRNA vazio pelo Sítio E (${st.aa.abbr} alongado).`
          : `${m.efTransloc} transloca o RNAm em ◀ 3 nt (${st.codon}, ${w.badge}), movendo peptidil-tRNA para o Sítio P e ejetando tRNA descarregado no Sítio E.`;
      }
    }

    const fromSub = resumingFromSiteA ? 0.64 : 0;
    const toSub = manualSiteAPause ? 0.64 : 1.0;
    const animDur = manualSiteAPause
      ? 320
      : Math.max(220, autoContinue ? speed * 0.78 : (resumingFromSiteA ? 300 : 500));
    ribo.animTarget = manualSiteAPause ? 'siteA' : 'cycle';

    const commitMidStep = () => {
      pills[stepIndex]?.classList.add('is-done');
      if (st.kind !== 'stop' && chainHost) {
        const chip = document.createElement('span');
        chip.className = 'ribo-chain-aa mono is-pop';
        chip.textContent = curStepLabel;
        chip.title = `${st.aa.name} (${st.codon})`;
        chip.style.borderColor = aaClr;
        chip.style.setProperty('--aa-bead', aaClr);
        chainHost.appendChild(chip);
        if (siteE && ribo.prevAa) siteE.textContent = `E · Sai tRNA (${ribo.prevAa.abbr})`;
        ribo.prevAa = { ...st.aa, abbr: curStepLabel };
        if (siteP) siteP.textContent = `P · ${curStepLabel}-peptidil`;
      } else if (st.kind === 'stop') {
        if (siteP) siteP.textContent = 'P · Peptídeo liberado';
      }
    };

    const finishCycleStep = () => {
      ribo.idx = stepIndex + 1;
      ribo.subState = 'idle';
      ribo.animStepIdx = -1;
      ribo.animTarget = '';
      if (backBtn) backBtn.disabled = ribo.idx <= 0;
      syncScrubberAndHud(ribo.idx);
      renderTrnaGameBar();
      if (ribo.idx >= ribo.steps.length) renderRibosomeSvg(ribo.idx, 1, { idle: true });
      else renderRibosomeSvg(ribo.idx, 0, { idle: true });
      if (autoContinue && ribo.playing) {
        if (ribo.idx >= ribo.steps.length) {
          setPlayUI(false);
          if (statusEl) statusEl.textContent = getCompletionStatusText();
        } else {
          addTimer(() => executeStep(true), Math.max(120, speed * 0.22));
        }
      } else if (ribo.idx >= ribo.steps.length && statusEl) {
        statusEl.textContent = getCompletionStatusText();
      }
    };

    if (reduceMotion) {
      if (manualSiteAPause) {
        ribo.subState = 'siteA';
        ribo.animTarget = '';
        ribo.animStepIdx = -1;
        if (backBtn) backBtn.disabled = false;
        if (scrubberLabel) scrubberLabel.textContent = `Passo ${stepIndex} / ${ribo.steps.length} · Sítio A (PTC)`;
        renderRibosomeSvg(stepIndex, 0.64);
      } else {
        renderRibosomeSvg(stepIndex, 0.82);
        commitMidStep();
        finishCycleStep();
      }
      return;
    }

    // Máquina de estados unificada dentro de um único loop rAF (elimina dessincronia rAF x setTimeout!)
    let committedMid = false;
    const startT = performance.now();
    const tickUnified = (now) => {
      const frac = Math.min(1, (now - startT) / animDur);
      const subPhase = fromSub + (toSub - fromSub) * frac;
      renderRibosomeSvg(stepIndex, subPhase);
      if (!manualSiteAPause && !committedMid && subPhase >= 0.54) {
        committedMid = true;
        commitMidStep();
      }
      if (frac < 1) {
        ribo.raf = requestAnimationFrame(tickUnified);
        return;
      }
      ribo.raf = 0;
      if (manualSiteAPause) {
        ribo.subState = 'siteA';
        ribo.animTarget = '';
        ribo.animStepIdx = -1;
        if (backBtn) backBtn.disabled = false;
        if (scrubberLabel) scrubberLabel.textContent = `Passo ${stepIndex} / ${ribo.steps.length} · Sítio A (PTC)`;
        renderRibosomeSvg(stepIndex, 0.64);
      } else {
        if (!committedMid) commitMidStep();
        finishCycleStep();
      }
    };
    ribo.raf = requestAnimationFrame(tickUnified);
  };

  const openCheckpoint = () => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const pool = getCheckpointsForLayer(RIBO_CHECKPOINTS, layer);
    const q = pool[ribo.cpIdx % pool.length];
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
    if (codonRefPanel) codonRefPanel.hidden = true;
    if (codonRefBtn) codonRefBtn.setAttribute('aria-expanded', 'false');

    const hasSteps = ribo.steps.length > 0;
    if (emptyBox) emptyBox.hidden = hasSteps;
    if (stage) stage.hidden = !hasSteps;
    if (hasSteps) resetStage();
    if (dialog.dataset.closeWired !== '1') {
    dialog.dataset.closeWired = '1';
    document.getElementById('aa-close-btn')?.addEventListener('click', () => dialog.close());
  }

  if (!dialog.open) dialog.showModal();
  };

  if (bindOpenBtn) openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimers(); setPlayUI(false); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimers(); setPlayUI(false); });
  popCloseBtn?.addEventListener('click', closePopover);
  cpCloseBtn?.addEventListener('click', () => { if (cpCard) cpCard.hidden = true; });
  challengeBtn?.addEventListener('click', openCheckpoint);
  codonRefBtn?.addEventListener('click', () => {
    if (!codonRefPanel) return;
    ensureCodonRefTable();
    const show = codonRefPanel.hidden;
    codonRefPanel.hidden = !show;
    codonRefBtn.setAttribute('aria-expanded', String(show));
    if (show) syncScrubberAndHud(ribo.idx);
  });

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
    renderRibosomeSvg(ribo.idx, 0, { idle: true });
  });

  svgWrap?.addEventListener('click', (e) => {
    const trnaChoiceEl = e.target.closest?.('[data-ribo-trna-choice]');
    if (trnaChoiceEl) {
      handleTrnaChoice(Number(trnaChoiceEl.dataset.riboTrnaChoice));
      return;
    }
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
    const trnaChoiceEl = e.target.closest?.('[data-ribo-trna-choice]');
    if (trnaChoiceEl) {
      e.preventDefault();
      handleTrnaChoice(Number(trnaChoiceEl.dataset.riboTrnaChoice));
      return;
    }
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
    const prevIdx = ribo.idx;
    const nextIdx = Number(scrubber.value || 0);
    jumpToStep(nextIdx);
    if (prevIdx !== nextIdx) {
      if (nextIdx < prevIdx) {
        animateRibosomeGlide({ stepIdx: nextIdx, fromSub: 0.92, toSub: 0, durationMs: 180, finalIdx: nextIdx, finalSub: 0 });
      } else {
        const glideStep = Math.max(0, nextIdx - 1);
        const isEnd = nextIdx >= ribo.steps.length;
        animateRibosomeGlide({ stepIdx: glideStep, fromSub: 0.12, toSub: 1.0, durationMs: 180, finalIdx: nextIdx, finalSub: isEnd ? 1 : 0 });
      }
    }
  });

  demoBtn?.addEventListener('click', async () => {
    await onLoadDemo?.();
    openModal();
  });

  backBtn?.addEventListener('click', () => {
    if (ribo.subState === 'siteA') {
      const curIdx = ribo.idx;
      jumpToStep(curIdx, `Sub-etapa revertida: Sítio A livre antes de ${ribo.steps[curIdx]?.codon || ''}.`);
      animateRibosomeGlide({ stepIdx: curIdx, fromSub: 0.64, toSub: 0, durationMs: 210, finalIdx: curIdx, finalSub: 0 });
      return;
    }
    if (ribo.idx <= 0) return;
    const target = ribo.idx - 1;
    const prevSt = target > 0 ? ribo.steps[target - 1] : null;
    const msg = prevSt
      ? (prevSt.kind === 'stop'
        ? `Recuado ao passo ${target}/${ribo.steps.length}: códon de parada ${prevSt.codon}.`
        : `Recuado ao passo ${target}/${ribo.steps.length}: ${prevSt.codon} (${prevSt.aa.name}).`)
      : '';
    jumpToStep(target, msg);
    animateRibosomeGlide({ stepIdx: target, fromSub: 1.0, toSub: 0, durationMs: 240, finalIdx: target, finalSub: 0 });
  });

  playBtn?.addEventListener('click', () => {
    if (ribo.playing) {
      clearTimers();
      setPlayUI(false);
      return;
    }
    ribo.subState = 'idle';
    if (ribo.idx >= ribo.steps.length) resetStage();
    setPlayUI(true);
    executeStep(true);
  });

  const stepBtnClick = () => {
    // Se estiver animando para o Sítio A, consolida no Sítio A sem pular a sub-etapa inspecionável!
    if ((ribo.raf || ribo.timers.size > 0) && ribo.animStepIdx >= 0) {
      if (ribo.animTarget === 'siteA') {
        const idx = ribo.animStepIdx;
        clearTimers();
        ribo.subState = 'siteA';
        ribo.animStepIdx = -1;
        if (backBtn) backBtn.disabled = false;
        if (scrubberLabel) scrubberLabel.textContent = `Passo ${idx} / ${ribo.steps.length} · Sítio A (PTC)`;
        renderRibosomeSvg(idx, 0.64);
        return;
      }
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

  openStructBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    if (dialog.open) dialog.close();
    onOpenStructure?.();
  });

  createStudioTransport({
    rootEl: dialog,
    onTogglePlay: () => playBtn?.click(),
    onStepPrev: () => {
      if (backBtn && !backBtn.disabled) backBtn.click();
      else resetBtn?.click();
    },
    onStepNext: () => stepBtn?.click(),
    onReset: () => resetBtn?.click(),
    onSettingsChange: (detail) => {
      if (detail?.studioDefaultOrg === 'euk' || detail?.studioDefaultOrg === 'prok') {
        ribo.org = detail.studioDefaultOrg;
        if (dialog.open) resetStage();
      }
    }
  });

  return {
    openModal,
    purgeStage: () => {
      clearTimers();
      setPlayUI(false);
      riboPool?.clear();
    }
  };
}
