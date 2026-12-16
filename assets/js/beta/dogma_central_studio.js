/**
 * assets/js/beta/dogma_central_studio.js
 * Estúdio Contínuo 3D Esquematizado do Dogma Central (Plano-Sequência + Câmera Virtual viewBox):
 * - B-DNA 3D real com emitHelixRibbon e nucleotídeos chave-fechadura de dna_glyphs.js
 * - Splicing, Exportação física pelo canal 3D do Poro Nuclear (NPC) ou Polissomo 70S acoplado
 * - Cadeia polipeptídica N→C (N-term distal), fMet procariótica, glóbulo 3D & complexo 4ª fiel ao fenótipo
 * - Câmera virtual pan/zoom suave (Visão Geral 1040×430 ↔ Foco Auto 560×232) em camadas <g> persistentes
 */

import {
  BASE_COLORS,
  GROOVE_OFFSET,
  smoothstep,
  emitContouredBase,
  emitHBondDots,
  emitHelixRibbon
} from './dna_glyphs.js';
import {
  build3dDefs,
  classSphereFill,
  catmullRomPath,
  emit3dSphere
} from './svg_3d_defs.js';
import { resolveStructureModel, predictSecondaryStructure } from './protein_structure_engine.js';
import { DOGMA_CHECKPOINTS, getCheckpointsForLayer } from './dogma_engine.js';
import { bindTtsButton, cancelAllTts } from './a11y_tts.js';
import { hydrateIcons } from './icons.js';
import { createStudioTransport } from './studio_transport.js';
import { notifyMissionDone } from './workbench/missions_engine.js';
import { getPref } from './store.js';
import { createSvgScenePool, createMemoCache } from './svg_scene_pool.js';
import { isReducedMotion, shuffleCheckpointOptions } from './core/dom_utils.js';

function chemInk(type = '') {
  if (type.includes('Apolar')) return 'var(--on-chem-apolar)';
  if (type.includes('Polar')) return 'var(--on-chem-polar)';
  if (type.includes('Ácido')) return 'var(--on-chem-acid)';
  if (type.includes('Básico')) return 'var(--on-chem-basic)';
  return 'var(--on-accent)';
}

const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };
const DNA_TO_RNA = { A: 'U', T: 'A', C: 'G', G: 'C' };

const OVERVIEW_BOX = [0, 0, 1040, 430];
const CAM_KEYFRAMES = [
  { p: 12, box: [14, 30, 560, 232] },   // Fase 1: Replicação 3D + conector
  { p: 34, box: [14, 170, 560, 232] },  // Fase 2: Transcrição & Splicing
  { p: 52, box: [252, 126, 560, 232] }, // Fase 3: Poro Nuclear / Acoplamento 70S
  { p: 70, box: [466, 36, 560, 232] },  // Fase 4: Tradução 80S / Polissomo 70S
  { p: 92, box: [466, 178, 560, 232] }  // Fase 5: Dobramento 3D + 4ª Ordem
];

function computeFollowBox(p) {
  if (p <= CAM_KEYFRAMES[0].p) return CAM_KEYFRAMES[0].box.slice();
  const last = CAM_KEYFRAMES[CAM_KEYFRAMES.length - 1];
  if (p >= last.p) return last.box.slice();
  for (let i = 0; i < CAM_KEYFRAMES.length - 1; i++) {
    const a = CAM_KEYFRAMES[i];
    const b = CAM_KEYFRAMES[i + 1];
    if (p >= a.p && p <= b.p) {
      const t = smoothstep(a.p, b.p, p);
      return a.box.map((v, k) => v + (b.box[k] - v) * t);
    }
  }
  return OVERVIEW_BOX.slice();
}

export function initDogmaCentralStudio({ getContext, onOpenModal } = {}) {
  const panel = document.getElementById('lab-panel-dogma');
  if (!panel) return null;

  const kickerEl = document.getElementById('dogma-kicker');
  const orgEukBtn = document.getElementById('dogma-org-euk');
  const orgProkBtn = document.getElementById('dogma-org-prok');
  const rtToggle = document.getElementById('dogma-rt-toggle');
  const camToggleBtn = document.getElementById('dogma-cam-toggle');
  const ttsBtn = document.getElementById('dogma-tts-btn');
  const geneBadgeEl = document.getElementById('dogma-gene-badge');
  const compBadgeEl = document.getElementById('dogma-comp-badge');
  const dirBadgeEl = document.getElementById('dogma-dir-badge');
  const phasePillsRoot = document.getElementById('dogma-phase-pills');
  const svgEl = document.getElementById('dogma-unified-svg');
  const statusEl = document.getElementById('dogma-status');
  const scrubber = document.getElementById('dogma-scrubber');
  const scrubberLabel = document.getElementById('dogma-scrubber-label');
  const playBtn = document.getElementById('dogma-play-btn');
  const prevBtn = document.getElementById('dogma-prev-btn');
  const nextBtn = document.getElementById('dogma-next-btn');
  const resetBtn = document.getElementById('dogma-reset-btn');
  const speedSel = document.getElementById('dogma-speed');
  const challengeBtn = document.getElementById('dogma-challenge-btn');
  const cpCard = document.getElementById('dogma-cp-card');
  const cpCloseBtn = document.getElementById('dogma-cp-close');
  const cpQEl = document.getElementById('dogma-cp-q');
  const cpOptsEl = document.getElementById('dogma-cp-opts');
  const cpFbEl = document.getElementById('dogma-cp-fb');
  const insBodyEl = document.getElementById('wb-ins-dogma-body');

  const phaseStops = [12, 34, 52, 70, 92];

  const st = {
    org: 'euk',
    showRt: false,
    camMode: 'overview', // 'overview' | 'follow'
    zoomedPhase: null,
    curViewBox: OVERVIEW_BOX.slice(),
    camTween: null,
    progress: 12,
    playing: false,
    rafId: 0,
    cpIdx: 0,
    cpHits: 0,
    cpTotal: 0,
    lastNarration: ''
  };

  let dgLayers = null;
  let dgPool = null;
  let lastCamBtnMode = null;
  const modelMemo = createMemoCache();
  const ensureLayers = () => {
    if (!svgEl) return null;
    if (!dgLayers || !svgEl.querySelector('#dg-env')) {
      svgEl.innerHTML = [
        `<defs>`,
        build3dDefs('dg3d'),
        `  <marker id="dogma-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="var(--strand-lead)"/></marker>`,
        `  <marker id="dogma-arrow-fold" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)"/></marker>`,
        `</defs>`,
        `<g id="dg-env" data-layer="env"></g>`,
        `<g id="dg-dna-back" data-layer="dnaBack"></g>`,
        `<g id="dg-dna-rungs-back" data-layer="rungsBack"></g>`,
        `<g id="dg-dna-rungs" data-layer="rungs"></g>`,
        `<g id="dg-dna-halo" data-layer="halo"></g>`,
        `<g id="dg-dna-front" data-layer="dnaFront"></g>`,
        `<g id="dg-rna" data-layer="rna"></g>`,
        `<g id="dg-ribo" data-layer="ribo"></g>`,
        `<g id="dg-npc" data-layer="npc"></g>`,
        `<g id="dg-fold" data-layer="fold"></g>`,
        `<g id="dg-rt" data-layer="rt"></g>`
      ].join('');
      dgPool = createSvgScenePool(svgEl, ['env', 'dnaBack', 'rungsBack', 'rungs', 'halo', 'dnaFront', 'rna', 'npc', 'ribo', 'fold', 'rt']);
      dgLayers = {
        env: dgPool.getLayer('env'),
        dnaBack: dgPool.getLayer('dnaBack'),
        rungsBack: dgPool.getLayer('rungsBack'),
        rungs: dgPool.getLayer('rungs'),
        halo: dgPool.getLayer('halo'),
        dnaFront: dgPool.getLayer('dnaFront'),
        rna: dgPool.getLayer('rna'),
        npc: dgPool.getLayer('npc'),
        ribo: dgPool.getLayer('ribo'),
        fold: dgPool.getLayer('fold'),
        rt: dgPool.getLayer('rt')
      };
    }
    return dgLayers;
  };

  const applyViewBox = (box) => {
    st.curViewBox = box.slice();
    svgEl?.setAttribute('viewBox', box.map(v => v.toFixed(1)).join(' '));
  };

  const syncCamButton = () => {
    const stageWrap = svgEl?.parentElement;
    const isZoomed = st.zoomedPhase !== null;
    const isFollow = st.camMode === 'follow';
    const btnModeKey = isZoomed ? `zoom:${st.zoomedPhase}` : st.camMode;
    if (stageWrap) stageWrap.classList.toggle('is-follow-cam', isFollow || isZoomed);
    if (!camToggleBtn || lastCamBtnMode === btnModeKey) return;
    lastCamBtnMode = btnModeKey;
    camToggleBtn.classList.toggle('active', isFollow || isZoomed);
    camToggleBtn.setAttribute('aria-pressed', String(isFollow || isZoomed));
    const lbl = isZoomed ? 'Sair do Zoom' : (isFollow ? 'Câmera: Foco Auto' : 'Câmera: Geral');
    camToggleBtn.innerHTML = `<i class="fas fa-video" aria-hidden="true"></i> ${lbl}`;
    hydrateIcons(camToggleBtn);
  };

  const getActivePhaseIndex = (p) => {
    if (p < 22) return 0;
    if (p < 46) return 1;
    if (p < 58) return 2;
    if (p < 80) return 3;
    return 4;
  };

  const stopPlay = () => {
    st.playing = false;
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
    st.camTween = null;
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.setAttribute('aria-label', 'Reproduzir fluxo');
      playBtn.title = 'Reproduzir fluxo (Espaço)';
      playBtn.innerHTML = '<i class="fas fa-play" aria-hidden="true"></i>';
      hydrateIcons(playBtn);
    }
  };

  const renderScene = () => {
    const layers = ensureLayers();
    if (!layers) return;

    const ctx = getContext?.() || {};
    const analysis = ctx.analysis || null;
    const wildDna = String(ctx.wildDna || '').toUpperCase();
    const dna = (analysis?.dna || 'TACCACGTGGACTGAGGACTCCTC').slice(0, 24);
    const mrna = (analysis?.mrna || dna.split('').map(b => DNA_TO_RNA[b] || 'A').join('')).slice(0, 24);
    const modelKey = `${dna}|${wildDna}|${ctx.activeRef?.id || ''}|${ctx.title || ctx.customTitle || ''}`;
    const { model, ss } = modelMemo.get(modelKey, () => {
      const m = resolveStructureModel('workbench', analysis, {
        title: ctx.title || ctx.customTitle || '',
        activeRef: ctx.activeRef || null,
        wildAnalysis: ctx.wildAnalysis || null
      });
      return { model: m, ss: predictSecondaryStructure(m.residues) };
    });
    const wildProt = ctx.wildAnalysis?.protein?.filter(r => r && r.aa !== '*') || [];
    const residues = model.residues.slice(0, 10);

    // Localiza mutação ativa para propagar ★ do DNA → RNA → Ribossomo → Glóbulo 3D!
    let mutIdx = -1;
    if (wildDna && wildDna.length === (analysis?.dna || '').length) {
      for (let i = 0; i < dna.length; i++) {
        if (wildDna[i] !== dna[i]) { mutIdx = i; break; }
      }
    }
    let mutAaIdx = -1;
    if (wildProt.length && residues.length) {
      for (let i = 0; i < residues.length; i++) {
        if (wildProt[i]?.aa && wildProt[i].aa !== residues[i].aa) { mutAaIdx = i; break; }
      }
    } else if (mutIdx >= 0) {
      mutAaIdx = Math.floor(mutIdx / 3);
    }

    const isEuk = st.org === 'euk';
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const isBasic = layer === 'basic';
    const p = Math.max(0, Math.min(100, st.progress));
    const phaseIdx = getActivePhaseIndex(p);

    if (orgEukBtn && orgProkBtn) {
      orgEukBtn.classList.toggle('active', isEuk);
      orgEukBtn.setAttribute('aria-pressed', String(isEuk));
      orgProkBtn.classList.toggle('active', !isEuk);
      orgProkBtn.setAttribute('aria-pressed', String(!isEuk));
    }
    if (kickerEl) {
      kickerEl.textContent = isBasic
        ? (isEuk
          ? 'Resumo da Célula: DNA é copiado e transcrito em RNA no Núcleo → sai pelo Poro → vira Proteína no Citoplasma'
          : 'Resumo em Bactéria: DNA vira RNA e Proteína ao mesmo tempo no citoplasma (Polissomo 70S)')
        : (isEuk
          ? 'Eucarioto: Núcleo (Replicação · Transcrição & Splicing) → Poro Nuclear → Citoplasma (80S · Dobramento 1ª–4ª)'
          : 'Procarioto: Nucleoide/Citosol (Replicação θ → Transcrição & Tradução acopladas em Polissomo 70S → Dobramento 1ª–4ª)');
    }

    phasePillsRoot?.querySelectorAll('[data-dogma-phase]').forEach((btn) => {
      const idx = Number(btn.dataset.dogmaPhase);
      btn.classList.toggle('active', idx === phaseIdx);
      if (idx === 2) btn.textContent = isEuk ? '3. Poro Nuclear / Envio' : '3. Acoplamento 70S';
    });

    const compByPhase = isEuk
      ? ['Núcleo (Fase S)', 'Núcleo (Cromatina)', 'Poro Nuclear (NPC)', 'Citoplasma (Ribossomo 80S)', 'Citoplasma / RE (1ª–4ª)']
      : ['Nucleoide (oriC · Fase θ)', 'Nucleoide / Citosol', 'Acoplamento Shine-Dalgarno', 'Polissomo 70S (50S+30S)', 'Citosol (Chaperoninas)'];
    if (geneBadgeEl) {
      const mutSuffix = mutIdx >= 0 ? ` · ★ Mut nt ${mutIdx + 1}` : '';
      geneBadgeEl.textContent = `${model.label}${mutSuffix}`;
    }
    if (compBadgeEl) compBadgeEl.textContent = `Compartimento: ${compByPhase[phaseIdx]}`;
    if (dirBadgeEl) dirBadgeEl.textContent = isBasic ? 'Fluxo: DNA → RNAm → Proteína' : 'Sentido: DNA 3\'→5\' · RNAm 5\'→3\' · Proteína N→C';
    if (scrubber) scrubber.value = String(Math.round(p * 2) / 2);
    if (scrubberLabel) scrubberLabel.textContent = `Fluxo: ${Math.round(p)}% · Fase ${phaseIdx + 1}/5`;

    const narrations = isBasic ? (isEuk ? [
      `Fase 1 (Cópia do DNA): A Helicase abre o zíper da dupla-hélice e gera uma cópia fiel do gene no núcleo.`,
      `Fase 2 (Transcrição): Uma fita mensageira (RNAm) copia a receita do gene; trechos não usados são recortados.`,
      `Fase 3 (Saída pelo Poro): Só o RNAm pronto passa pela portinha do núcleo (Poro) rumo ao citoplasma.`,
      `Fase 4 (Tradução no Ribossomo): O ribossomo lê o RNAm em trincas e encaixa aminoácidos em fila até formar a proteína.`,
      `Fase 5 (Dobramento 3D): A fila de aminoácidos se dobra no formato 3D funcional da proteína.`
    ] : [
      `Fase 1 (Cópia em Bactéria): A Helicase abre o DNA e copia a dupla-hélice direto no citoplasma.`,
      `Fase 2 (Transcrição): A receita em RNAm é copiada continuamente do DNA sem recortes.`,
      `Fase 3 (Trabalho em Equipe 70S): Mal o RNA começa a nascer, ribossomos já se acoplam nele.`,
      `Fase 4 (Fábrica Polissomo 70S): Vários ribossomos leem o mesmo RNA ao mesmo tempo montando proteínas.`,
      `Fase 5 (Dobramento 3D): As proteínas recém-montadas se dobram na forma 3D ativa.`
    ]) : (isEuk ? [
      `Fase 1 (Replicação · Núcleo): Helicase CMG abre o B-DNA 3D semiconservativamente (dNTP→PPi); Topo I/II relaxa torção (+); fita filha segue para expressão gênica.`,
      `Fase 2 (Transcrição & Splicing · Núcleo): RNA Pol II lê DNA molde 3'→5' (rNTP→PPi), adiciona Cap 5' (m⁷G), remove íntron em laço Lariat e inclui Cauda Poli-A.`,
      `Fase 3 (Exportação · Poro Nuclear): Somente o RNAm maduro atravessa fisicamente o canal do Complexo do Poro Nuclear (NPC) rumo ao citoplasma.`,
      `Fase 4 (Tradução · Citoplasma 80S): Subunidades 40S+60S decodificam códons 5'→3' via tRNAs; ribozima 28S rRNA polimeriza aminoácidos N→C.`,
      `Fase 5 (Dobramento 1ª–4ª): Peptídeo emergente assume ${ss.pctAlpha}% α-hélice / ${ss.pctBeta}% folha-β (Chou-Fasman), dobra-se em glóbulo 3D e monta complexo quaternário.`
    ] : [
      `Fase 1 (Replicação θ · Nucleoide): DnaA/DnaB abre oriC no B-DNA 3D; DNA Girase + ATP introduz super-hélices negativas (−); Pol III + Ligase formam duplexes filhos.`,
      `Fase 2 (Transcrição · Citosol): RNA Pol sintetiza RNAm 5'→3' sem íntrons, sem Cap 5' e sem envelope nuclear.`,
      `Fase 3 (Acoplamento Co-transcricional): Sequência Shine-Dalgarno no RNAm nascente recruta 30S + fMet-tRNA antes do término da transcrição.`,
      `Fase 4 (Polissomo 70S · Citosol): Múltiplos ribossomos 70S traduzem simultaneamente o RNAm em cadeias fMet→N→C (ribozima 23S rRNA).`,
      `Fase 5 (Dobramento Co-traducional): Trigger Factor + chaperoninas GroEL/GroES guiam o dobramento 1ª→2ª→3ª→4ª no citosol bacteriano.`
    ]);
    st.lastNarration = narrations[phaseIdx];
    if (statusEl) statusEl.textContent = st.lastNarration;
    if (insBodyEl) {
      const dnaSample = (dna || '').slice(0, 18) + ((dna || '').length > 18 ? '…' : '');
      const mrnaSample = (mrna || '').slice(0, 18) + ((mrna || '').length > 18 ? '…' : '');
      const protSample = (residues || []).slice(0, 8).map(a => a.abbr).join('-');
      const rows = [
        ['Fase Ativa', `${phaseIdx + 1}/5 · ${compByPhase[phaseIdx]}`],
        [`DNA Molde 3'→5' (${(dna || '').length} nt)`, dnaSample || '—'],
        [`RNAm 5'→3' (${(mrna || '').length} nt)`, mrnaSample || '—'],
        [`Proteína N→C (${(residues || []).length} aa)`, protSample || '—']
      ];
      if (model.isSickleMode) rows.push(['Variante Propagada', 'HBB c.20A>T (p.Glu7Val · HbS 4ª)']);
      insBodyEl.textContent = '';
      const ul = document.createElement('ul');
      ul.className = 'dogma-matrix-list';
      rows.forEach(([k, val], rIdx) => {
        const li = document.createElement('li');
        li.className = `dogma-matrix-row${model.isSickleMode && rIdx === rows.length - 1 ? ' is-mut' : ''}`;
        const sp = document.createElement('span');
        sp.textContent = k;
        const stEl = document.createElement('strong');
        stEl.className = 'mono';
        stEl.textContent = val;
        li.append(sp, stEl);
        ul.appendChild(li);
      });
      insBodyEl.appendChild(ul);
    }

    const opPhase = (targetIdx) => (phaseIdx === targetIdx ? 1.0 : (phaseIdx > targetIdx ? 0.78 : 0.48));
    const W = 1040;
    const H = 430;
    const envParts = [`<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="12" fill="var(--bg)" stroke="var(--border)" stroke-width="1"/>`];
    const dnaBackParts = [];
    const rungsBackParts = [];
    const rungsParts = [];
    const haloParts = [];
    const dnaFrontParts = [];
    const rnaParts = [];
    const npcParts = [];
    const riboParts = [];
    const foldParts = [];
    const rtParts = [];

    // ─── COMPARTIMENTOS CELULARES (Euk: Núcleo + Poro 3D Cilíndrico | Prok: Contínuo) ───
    if (isEuk) {
      envParts.push(
        `<rect x="16" y="16" width="466" height="398" rx="18" fill="color-mix(in srgb, var(--enz-topo) 5%, var(--surface))" stroke="var(--enz-topo)" stroke-width="2.2" opacity="0.9"/>`,
        `<text x="32" y="37" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">NÚCLEO CELULAR (DNA 3D &amp; pré-RNAm)</text>`,
        `<rect x="482" y="18" width="24" height="196" rx="8" fill="url(#dg3d-vol-topo)" stroke="var(--enz-topo)" stroke-width="1.6"/>`,
        `<rect x="482" y="294" width="24" height="118" rx="8" fill="url(#dg3d-vol-topo)" stroke="var(--enz-topo)" stroke-width="1.6"/>`,
        `<g class="dogma-svg-hit" data-dogma-hit-phase="2">`,
        `<rect x="485" y="216" width="18" height="76" rx="6" fill="color-mix(in srgb, var(--enz-topo) 14%, var(--bg))" stroke="var(--enz-topo)" stroke-width="1" stroke-dasharray="3 2"/>`,
        `<ellipse cx="494" cy="216" rx="15" ry="7.5" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="1.2" filter="url(#dg3d-shadow)"/>`,
        `<ellipse cx="494" cy="292" rx="15" ry="7.5" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="1.2" filter="url(#dg3d-shadow)"/>`,
        `<text x="494" y="204" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isBasic ? 'Poro' : 'NPC'}</text>`,
        `</g>`,
        `<rect x="514" y="16" width="510" height="398" rx="18" fill="color-mix(in srgb, var(--accent) 4%, var(--bg))" stroke="var(--border)" stroke-width="1.4"/>`,
        `<text x="530" y="37" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">CITOPLASMA (TRADUÇÃO 80S &amp; DOBRAMENTO 1ª–4ª)</text>`
      );
    } else {
      envParts.push(
        `<rect x="16" y="16" width="1008" height="398" rx="18" fill="color-mix(in srgb, var(--accent) 4%, var(--surface))" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="6 4"/>`,
        `<text x="32" y="37" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">NUCLEOIDE &amp; CITOSOL BACTERIANO (SEM MEMBRANA NUCLEAR — POLISSOMO 70S ACOPLADO)</text>`
      );
    }

    // ─── FASE 1: REPLICAÇÃO NO B-DNA 3D (emitHelixRibbon + FORQUILHA SEMICONSERVATIVA) ───
    const rT = smoothstep(0, 22, p);
    const op1 = opPhase(0);
    const repX0 = 56;
    const repX1 = 442;
    const repMidY = 114;
    const forkX = 110 + rT * 255;

    const ptsRep = [];
    const wHelRep = Math.PI / 58;
    for (let x = repX0; x <= repX1; x += 4) {
      const openLerp = 1 - smoothstep(forkX - 30, forkX + 26, x);
      const phi = (x - repX0) * wHelRep + 0.3;
      const amp = 16;
      const yHelTop = repMidY - amp * Math.cos(phi);
      const yHelBot = repMidY - amp * Math.cos(phi + GROOVE_OFFSET);
      const yTop = yHelTop * (1 - openLerp) + 84 * openLerp;
      const yBot = yHelBot * (1 - openLerp) + 144 * openLerp;
      ptsRep.push({
        x,
        yTop,
        yBot,
        dTop: Math.sin(phi) * (1 - openLerp),
        dBot: Math.sin(phi + GROOVE_OFFSET) * (1 - openLerp),
        openEnv: openLerp
      });
    }

    dnaBackParts.push(`<g data-dogma-hit-phase="0" opacity="${op1.toFixed(2)}">`);
    rungsBackParts.push(`<g opacity="${op1.toFixed(2)}">`);
    rungsParts.push(`<g opacity="${op1.toFixed(2)}">`);
    haloParts.push(`<g opacity="${op1.toFixed(2)}">`);
    dnaFrontParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="0" opacity="${op1.toFixed(2)}">`);

    dnaFrontParts.push(`<text x="34" y="59" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">1. REPLICAÇÃO (B-DNA 3D → SEMICONSERVATIVA)</text>`);
    dnaFrontParts.push(`<text x="36" y="87" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5'</text>`);
    dnaFrontParts.push(`<text x="36" y="147" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3'</text>`);
    dnaFrontParts.push(`<text x="${repX1 + 8}" y="106" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">3'</text>`);
    dnaFrontParts.push(`<text x="${repX1 + 8}" y="132" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">5'</text>`);

    emitHelixRibbon(ptsRep, true, 'var(--tpl-top)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'openEnv', widths: [3.2, 3.6, 4.2, 4.6] });
    emitHelixRibbon(ptsRep, false, 'var(--tpl-bot)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'openEnv', widths: [3.2, 3.6, 4.2, 4.6] });

    const repSample = (x) => ptsRep[Math.min(ptsRep.length - 1, Math.max(0, Math.round((x - repX0) / 4)))];
    const repCols = Math.min(10, dna.length);
    const repPitch = 36;
    for (let i = 0; i < repCols; i++) {
      const bx = repX0 + 14 + i * repPitch;
      if (bx > repX1 - 8) break;
      const spL = repSample(bx - 6.5);
      const sp = repSample(bx);
      const spR = repSample(bx + 6.5);
      const botB = dna[i];
      const topB = COMP_DNA[botB] || 'A';
      if (sp.openEnv > 0.45) {
        emitContouredBase(rungsParts, {
          x: bx, span: [spL.yTop, sp.yTop, spR.yTop], yTip: sp.yTop + 12.0, relief: 3.1, hw: 6.4, sgn: 1,
          base: topB, col: BASE_COLORS[topB], opacity: 0.94, fontSize: 6.4
        });
        emitContouredBase(rungsParts, {
          x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - 12.0, relief: 3.1, hw: 6.4, sgn: -1,
          base: botB, col: BASE_COLORS[botB], opacity: 0.96, fontSize: 6.4
        });
        // Fita filha líder pareada ao molde inferior + fragmentos descontínuos de Okazaki na fita tardia superior
        emitContouredBase(rungsParts, {
          x: bx, span: [122, 122, 122], yTip: 132, relief: 2.8, hw: 5.8, sgn: 1,
          base: topB, col: BASE_COLORS[topB], opacity: 0.90 * sp.openEnv, fontSize: 6.0
        });
        // Fragmentos descontínuos de Okazaki na fita superior (espaçamento a cada 4 bases)
        if (i % 4 !== 3) {
          emitContouredBase(rungsParts, {
            x: bx, span: [104, 104, 104], yTip: 94, relief: 2.6, hw: 5.5, sgn: -1,
            base: botB, col: BASE_COLORS[botB], opacity: 0.85 * sp.openEnv, fontSize: 5.8
          });
        }
      } else {
        const gapY = sp.yBot - sp.yTop;
        const absGap = Math.abs(gapY);
        if (absGap >= 11) {
          const sgn = gapY >= 0 ? 1 : -1;
          const arm = Math.min(11.5, Math.max(2, absGap * 0.42));
          emitContouredBase(rungsBackParts, {
            x: bx, span: [spL.yTop, sp.yTop, spR.yTop], yTip: sp.yTop + sgn * arm, relief: 2.6, hw: 6.0, sgn,
            base: topB, col: BASE_COLORS[topB], opacity: sp.dTop < 0 ? 0.72 : 0.92, fontSize: 6.1
          });
          emitContouredBase(rungsBackParts, {
            x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - sgn * arm, relief: 2.6, hw: 6.0, sgn: -sgn,
            base: botB, col: BASE_COLORS[botB], opacity: sp.dBot < 0 ? 0.72 : 0.92, fontSize: 6.1
          });
          if (absGap > 18) {
            emitHBondDots(rungsParts, { x: bx, yCenter: (sp.yTop + sp.yBot) * 0.5, hbCount: (botB === 'A' || botB === 'T') ? 2 : 3, opacity: 0.65, radius: 0.95, spacing: 2.5 });
          }
        }
      }
      if (i === mutIdx) {
        dnaFrontParts.push(`<circle cx="${bx}" cy="${(sp.yTop - 7).toFixed(1)}" r="5.2" fill="var(--danger)" stroke="var(--surface)" stroke-width="1"/><text x="${bx}" y="${(sp.yTop - 4.4).toFixed(1)}" text-anchor="middle" font-size="7.5" fill="var(--on-danger)">★</text>`);
      }
    }

    // Fita fosfodiéster filha líder contínua + Okazaki superior + Helicase 3D + Conector Fase 1 → Fase 2 (livre do título)
    const helX = forkX + 10;
    dnaFrontParts.push(
      `<line x1="${repX0}" y1="122" x2="${Math.max(repX0 + 8, forkX - 10).toFixed(1)}" y2="122" stroke="var(--strand-lead)" stroke-width="3.2" stroke-linecap="round"/>`,
      `<line x1="${repX0}" y1="104" x2="${Math.max(repX0 + 6, forkX - 16).toFixed(1)}" y2="104" stroke="var(--strand-lag)" stroke-width="2.6" stroke-dasharray="14 6" stroke-linecap="round"/>`,
      `<polygon points="${(helX - 12).toFixed(1)},114 ${(helX - 5).toFixed(1)},103 ${(helX + 7).toFixed(1)},103 ${(helX + 14).toFixed(1)},114 ${(helX + 7).toFixed(1)},125 ${(helX - 5).toFixed(1)},125" fill="url(#dg3d-vol-accent)" stroke="var(--enz-hel)" stroke-width="1.8" filter="url(#dg3d-shadow)"/>`,
      `<rect x="${(helX - 22).toFixed(1)}" y="85" width="44" height="14" rx="7" fill="var(--surface)" stroke="var(--enz-hel)" stroke-width="1.1"/>`,
      `<text x="${helX.toFixed(1)}" y="94.5" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-hel)">${isBasic ? 'Helicase' : (isEuk ? 'CMG' : 'DnaB')}</text>`,
      `<path d="M 218 150 C 218 168, 184 174, 184 191" fill="none" stroke="var(--strand-lead)" stroke-width="2.1" stroke-dasharray="4 3" marker-end="url(#dogma-arrow)"/>`,
      `<text x="228" y="176" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--strand-lead)">Duplex Filho (${dna.slice(0, 6)}…)</text>`
    );

    dnaBackParts.push(`</g>`);
    rungsBackParts.push(`</g>`);
    rungsParts.push(`</g>`);
    haloParts.push(`</g>`);
    dnaFrontParts.push(`</g>`);

    // ─── FASE 2: TRANSCRIÇÃO NO B-DNA 3D + SPLICING ───
    const txT = smoothstep(20, 44, p);
    const op2 = opPhase(1);
    const txX0 = 56;
    const txX1 = 442;
    const txMidY = 250;
    const txPolX = 122 + txT * 224;
    const prokPolLabel = txT > 0.25 ? 'RNA Pol (core)' : 'RNA Pol (σ⁷⁰)';

    const ptsTx = [];
    for (let x = txX0; x <= txX1; x += 4) {
      const bubEnv = 1 - smoothstep(34, 58, Math.abs(x - txPolX));
      const phi = (x - txX0) * wHelRep + 0.5;
      const amp = 14.5;
      const yHelTop = txMidY - amp * Math.cos(phi);
      const yHelBot = txMidY - amp * Math.cos(phi + GROOVE_OFFSET);
      ptsTx.push({
        x,
        yTop: yHelTop * (1 - bubEnv) + (txMidY - 22) * bubEnv,
        yBot: yHelBot * (1 - bubEnv) + (txMidY + 22) * bubEnv,
        dTop: Math.sin(phi) * (1 - bubEnv),
        dBot: Math.sin(phi + GROOVE_OFFSET) * (1 - bubEnv),
        bubEnv
      });
    }

    dnaBackParts.push(`<g opacity="${op2.toFixed(2)}">`);
    rungsParts.push(`<g opacity="${op2.toFixed(2)}">`);
    haloParts.push(`<g opacity="${op2.toFixed(2)}">`);
    dnaFrontParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="1" tabindex="0" role="button" aria-label="Ampliar Fase 2: Transcrição e Splicing" opacity="${op2.toFixed(2)}">`);
    rnaParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="1" tabindex="0" role="button" aria-label="Ampliar Fase 2: RNA mensageiro e Splicing" opacity="${op2.toFixed(2)}">`);

    dnaFrontParts.push(`<text x="34" y="206" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">2. TRANSCRIÇÃO (DNA 3'→5' → RNAm 5'→3')${isEuk ? ' &amp; SPLICING' : ' (SEM ÍNTRONS)'}</text>`);
    dnaFrontParts.push(`<text x="34" y="236" font-size="6.6" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5'</text>`);
    dnaFrontParts.push(`<text x="34" y="272" font-size="6.6" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3'</text>`);

    emitHelixRibbon(ptsTx, true, 'var(--tpl-top)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'bubEnv', widths: [3.0, 3.4, 3.9, 4.3] });
    emitHelixRibbon(ptsTx, false, 'var(--tpl-bot)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'bubEnv', widths: [3.0, 3.4, 3.9, 4.3] });

    // Bolha e RNA Polimerase 3D volumétrica
    dnaBackParts.push(`<ellipse cx="${txPolX.toFixed(1)}" cy="${txMidY}" rx="56" ry="30" fill="url(#dg3d-vol-accent)" stroke="var(--accent)" stroke-width="2" filter="url(#dg3d-shadow)"/>`);
    dnaFrontParts.push(`<text x="${txPolX.toFixed(1)}" y="216" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Copiadora RNA' : (isEuk ? 'RNA Pol II' : prokPolLabel)}</text>`);

    const rnaCols = Math.min(9, mrna.length);
    for (let i = 0; i < rnaCols; i++) {
      const bx = 76 + i * 32;
      if (bx <= txPolX + 14) {
        const rb = mrna[i];
        const tb = dna[i] || 'A';
        // Bases do RNAm voltadas para BAIXO (sgn: 1) pareando com a fita molde 3' inferior + pontes H
        emitContouredBase(rungsParts, {
          x: bx, span: [246, 246, 246], yTip: 258, relief: 2.8, hw: 6.0, sgn: 1,
          base: rb, col: BASE_COLORS[rb], opacity: 0.96, fontSize: 6.3
        });
        emitContouredBase(rungsParts, {
          x: bx, span: [272, 272, 272], yTip: 262, relief: 2.4, hw: 5.8, sgn: -1,
          base: tb, col: BASE_COLORS[tb], opacity: 0.86, fontSize: 5.9
        });
        emitHBondDots(rungsParts, { x: bx, yCenter: 260, hbCount: (tb === 'A' || tb === 'T') ? 2 : 3, opacity: 0.65, radius: 0.9, spacing: 2.4 });
        if (i === mutIdx) {
          rnaParts.push(`<circle cx="${bx}" cy="236" r="4.8" fill="var(--danger)" stroke="var(--surface)" stroke-width="0.9"/><text x="${bx}" y="238.5" text-anchor="middle" font-size="7.5" fill="var(--on-danger)">★</text>`);
        }
      }
    }

    const rnaTipX = Math.max(84, txPolX + 12);
    rnaParts.push(`<path d="M 62 246 Q ${(txPolX * 0.5).toFixed(1)} 246, ${rnaTipX.toFixed(1)} 246" fill="none" stroke="var(--base-u)" stroke-width="4.2" stroke-linecap="round"/>`);
    if (isEuk) {
      const spliceT = smoothstep(28, 44, p);
      rnaParts.push(
        `<circle cx="52" cy="246" r="10.5" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="1.4" filter="url(#dg3d-shadow)"/>`,
        `<text x="52" y="248.8" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--on-enz-topo)">${isBasic ? 'Capa' : 'm⁷G'}</text>`,
        `<rect x="74" y="318" width="72" height="22" rx="6" fill="url(#dg3d-vol-accent)" stroke="var(--accent)" stroke-width="1.5"/>`,
        `<text x="110" y="332" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">Éxon 1</text>`,
        `<g transform="translate(0, ${(-10 * spliceT).toFixed(1)})" opacity="${(1 - 0.35 * spliceT).toFixed(2)}">`,
        `<path d="M 148 318 C 160 302, 198 302, 198 314 C 198 320, 168 320, 176 310" fill="none" stroke="var(--base-u)" stroke-width="2.1" stroke-dasharray="3 2"/>`,
        `<text x="176" y="302" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${isBasic ? 'Recorte ✂' : 'Lariat ✂'}</text>`,
        `</g>`,
        `<rect x="${(206 - 52 * spliceT).toFixed(1)}" y="318" width="76" height="22" rx="6" fill="url(#dg3d-vol-accent)" stroke="var(--accent)" stroke-width="1.5"/>`,
        `<text x="${(244 - 52 * spliceT).toFixed(1)}" y="332" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">Éxon 2</text>`,
        `<text x="${(294 - 52 * spliceT).toFixed(1)}" y="332" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">+AAAAA-3'</text>`
      );
    } else {
      rnaParts.push(
        `<rect x="64" y="310" width="114" height="22" rx="7" fill="url(#dg3d-vol-u)" stroke="var(--base-u)" stroke-width="1.4"/>`,
        `<text x="121" y="324" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${isBasic ? 'Sinal de Início' : "5'-AGGAGG (SD)"}</text>`,
        `<text x="256" y="324" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Sem Cap · Sem Íntrons · Acoplado!</text>`
      );
    }
    dnaBackParts.push(`</g>`);
    rungsParts.push(`</g>`);
    haloParts.push(`</g>`);
    dnaFrontParts.push(`</g>`);
    rnaParts.push(`</g>`);

    // ─── FASE 3: EXPORTAÇÃO FÍSICA PELO CANAL DO PORO NUCLEAR (NPC x=494) / ACOPLAMENTO 70S ───
    const npcT = smoothstep(42, 60, p);
    const op3 = opPhase(2);
    // Dois trechos quadráticos contínuos em Euk garantindo passagem EXATA por (494, 254) dentro do NPC!
    let shuttleX;
    let shuttleY;
    let bridgePath;
    if (isEuk) {
      bridgePath = 'M 378 264 Q 446 260, 494 254 Q 532 216, 566 172';
      const u = npcT < 0.5 ? npcT * 2 : (npcT - 0.5) * 2;
      const omt = 1 - u;
      if (npcT < 0.5) {
        shuttleX = omt * omt * 378 + 2 * omt * u * 446 + u * u * 494;
        shuttleY = omt * omt * 264 + 2 * omt * u * 260 + u * u * 254;
      } else {
        shuttleX = omt * omt * 494 + 2 * omt * u * 532 + u * u * 566;
        shuttleY = omt * omt * 254 + 2 * omt * u * 216 + u * u * 172;
      }
    } else {
      bridgePath = 'M 378 264 Q 474 218, 566 172';
      const omt = 1 - npcT;
      shuttleX = omt * omt * 378 + 2 * omt * npcT * 474 + npcT * npcT * 566;
      shuttleY = omt * omt * 264 + 2 * omt * npcT * 218 + npcT * npcT * 172;
    }

    npcParts.push(
      `<g class="dogma-svg-hit" data-dogma-hit-phase="2" tabindex="0" role="button" aria-label="Ampliar Fase 3: Exportação pelo Poro Nuclear" opacity="${op3.toFixed(2)}">`,
      `<path d="${bridgePath}" fill="none" stroke="var(--base-u)" stroke-width="2.6" stroke-dasharray="5 3"/>`,
      `<rect x="${(shuttleX - 38).toFixed(1)}" y="${(shuttleY - 10).toFixed(1)}" width="76" height="20" rx="10" fill="var(--base-u)" stroke="var(--surface)" stroke-width="1.5" filter="url(#dg3d-shadow)"/>`,
      `<text x="${shuttleX.toFixed(1)}" y="${(shuttleY + 2.8).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--on-base-u)">${isEuk ? 'RNAm → NPC' : '30S+fMet'}</text>`,
      `</g>`
    );

    // ─── FASE 4: RIBOSSOMO 3D / POLISSOMO 70S + CADEIA POLIPEPTÍDICA N→C ───
    const trT = smoothstep(56, 80, p);
    const op4 = opPhase(3);
    riboParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="3" tabindex="0" role="button" aria-label="Ampliar Fase 4: Tradução no Ribossomo" opacity="${op4.toFixed(2)}">`);
    riboParts.push(`<text x="534" y="62" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${isBasic ? '4. TRADUÇÃO (RIBOSSOMO)' : (isEuk ? '4. TRADUÇÃO NO RIBOSSOMO 80S (CITOPLASMA)' : '4. POLISSOMO 70S ACOPLADO (50S+30S)')}</text>`);
    riboParts.push(`<line x1="540" y1="186" x2="964" y2="186" stroke="var(--base-u)" stroke-width="4.4" stroke-linecap="round"/>`);
    riboParts.push(`<text x="960" y="176" text-anchor="end" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">5' ${mrna.slice(0, 14)}… 3'</text>`);

    const drawRiboUnit = (rx, aaVisCount, isMini = false) => {
      const sc = isMini ? 0.86 : 1;
      const rw = 42 * sc;
      riboParts.push(
        `<path d="M ${(rx - rw).toFixed(1)} 178 C ${(rx - rw - 2).toFixed(1)} ${(178 - 72 * sc).toFixed(1)}, ${(rx + rw + 2).toFixed(1)} ${(178 - 72 * sc).toFixed(1)}, ${(rx + rw).toFixed(1)} 178 Z" fill="url(#dg3d-vol-accent)" stroke="var(--accent)" stroke-width="2.1" filter="url(#dg3d-shadow)"/>`,
        `<ellipse cx="${rx.toFixed(1)}" cy="194" rx="${(40 * sc).toFixed(1)}" ry="${(15 * sc).toFixed(1)}" fill="url(#dg3d-vol-lead)" stroke="var(--strand-lead)" stroke-width="1.9"/>`,
        `<text x="${rx.toFixed(1)}" y="197" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${isBasic ? 'Ribossomo' : (isEuk ? '40S · 60S' : '30S · 50S')}</text>`,
        `<text x="${(rx - 14 * sc).toFixed(1)}" y="${(172 - 4 * sc).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? 'Montagem' : 'E · P · A'}</text>`
      );
      // Cadeia polipeptídica N→C emergindo à ESQUERDA (coerente com o Estúdio 3 — sem invadir caminho à frente)
      const visSeq = residues.slice(0, Math.max(1, aaVisCount)).map((r, idx) => ({ r, origIdx: idx })).reverse();
      const stepAa = isMini ? 13 : 16;
      const chainPts = visSeq.map(({ r, origIdx }, slotIdx) => ({
        x: Math.max(524, rx - 14 * sc - slotIdx * stepAa),
        y: 124 - Math.sin(slotIdx * 0.85) * (isMini ? 9 : 13),
        r,
        origIdx
      }));
      if (chainPts.length > 1) {
        riboParts.push(`<path d="${catmullRomPath(chainPts, 0.5)}" fill="none" stroke="var(--fg)" stroke-width="2.4" stroke-linecap="round"/>`);
      }
      chainPts.forEach(({ x, y, r, origIdx }) => {
        const lblAa = (!isEuk && origIdx === 0 && r.aa === 'M') ? 'fM' : r.aa;
        const isMutAa = origIdx === mutAaIdx;
        emit3dSphere(riboParts, {
          cx: x,
          cy: y,
          r: isMini ? 7.0 : 8.2,
          fill: classSphereFill(r.type, 'dg3d'),
          label: lblAa,
          ink: chemInk(r.type),
          fontSize: 7.5,
          isMut: isMutAa
        });
      });
      if (chainPts.length) {
        const nTip = chainPts[chainPts.length - 1];
        riboParts.push(`<text x="${(nTip.x - 10).toFixed(1)}" y="${(nTip.y + 2.5).toFixed(1)}" text-anchor="end" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Início' : 'N-term'}</text>`);
      }
    };

    if (isEuk) {
      const riboX = 602 + trT * 136;
      drawRiboUnit(riboX, Math.round(residues.length * Math.max(0.28, trT)), false);
    } else {
      // Polissomo 70S real: 2 ribossomos acoplados com tamanhos crescentes de cadeia fM→N→C
      const leadX = 746 + trT * 96;
      const trailX = leadX - 156;
      drawRiboUnit(trailX, Math.max(2, Math.round(residues.length * 0.35 * Math.max(0.3, trT))), true);
      drawRiboUnit(leadX, Math.max(3, Math.round(residues.length * Math.max(0.45, trT))), true);
    }

    // Seta de transição Fase 4 → Fase 5 (mesma cadeia entrando no enovelamento)
    riboParts.push(`<path d="M 884 156 Q 942 196, 868 238" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="4 3" marker-end="url(#dogma-arrow-fold)" opacity="0.72"/>`);
    riboParts.push(`</g>`);

    // ─── FASE 5: DOBRAMENTO POLIPEPTÍDICO 3D CONTÍNUO & COMPLEXO 4ª FIEL AO FENÓTIPO ───
    const fT = smoothstep(78, 100, p);
    const op5 = opPhase(4);
    foldParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="4" opacity="${op5.toFixed(2)}">`);
    foldParts.push(`<text x="534" y="236" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">5. ENOVELAMENTO PROTEICO CONTÍNUO (1ª → 2ª → 3ª → 4ª)</text>`);
    foldParts.push(`<rect x="534" y="246" width="470" height="142" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2" filter="url(#dg3d-shadow)"/>`);

    const cxFold = 668;
    const cyFold = 316;
    const compact = smoothstep(0.15, 0.75, fT);
    const quatDock = smoothstep(0.65, 1.0, fT);
    const spiralPts = [];
    for (let k = 0; k <= 28; k++) {
      const u = k / 28;
      const rad = 8 + 30 * (0.25 + 0.75 * Math.sin(u * Math.PI));
      const sx = (558 + u * 212) * (1 - compact) + (cxFold + Math.cos(u * Math.PI * 4.5) * rad) * compact;
      const sy = (316 + Math.sin(u * Math.PI * 4) * 18) * (1 - compact) + (cyFold + Math.sin(u * Math.PI * 4.5) * (rad * 0.78)) * compact;
      spiralPts.push({ x: sx, y: sy });
    }
    foldParts.push(`<ellipse cx="${cxFold}" cy="${cyFold}" rx="${(58 - 8 * compact).toFixed(1)}" ry="41" fill="url(#dg3d-vol-globule)" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="${compact > 0.6 ? 'none' : '4 3'}" filter="url(#dg3d-shadow)"/>`);
    foldParts.push(`<path d="${catmullRomPath(spiralPts, 0.55)}" fill="none" stroke="var(--accent)" stroke-width="3.6" stroke-linecap="round"/>`);
    // Propaga alguns resíduos 3D + halo ★ mutação dentro do glóbulo enovelado
    residues.slice(0, 8).forEach((r, idx) => {
      const kIdx = Math.min(spiralPts.length - 1, Math.round((idx / 7) * (spiralPts.length - 1)));
      const pt = spiralPts[kIdx];
      emit3dSphere(foldParts, {
        cx: pt.x,
        cy: pt.y,
        r: idx === mutAaIdx ? 7.6 : 6.8,
        fill: classSphereFill(r.type, 'dg3d'),
        label: r.aa,
        ink: chemInk(r.type),
        fontSize: 7.5,
        isMut: idx === mutAaIdx
      });
    });
    foldParts.push(`<text x="${cxFold}" y="374" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? 'Dobra 3D Funcional' : `2ª/3ª: ${ss.pctAlpha}% α · ${ss.pctBeta}% β`}</text>`);

    const qx = 886;
    const qy = 312;
    const qSpread = (1 - quatDock) * 16;
    if (model.quaternaryKind === 'truncated') {
      foldParts.push(
        `<rect x="814" y="294" width="144" height="36" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="4 3" filter="url(#dg3d-shadow)"/>`,
        `<text x="${qx}" y="315" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">■ STOP · Degradação NMD</text>`,
        `<text x="${qx}" y="374" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">4ª Truncada (Sem complexo)</text>`
      );
    } else if (model.quaternaryKind === 'cftr' || model.quaternaryKind === 'monomer' || !isEuk) {
      const isCftr = model.quaternaryKind === 'cftr';
      foldParts.push(
        `<ellipse cx="${qx}" cy="${qy}" rx="46" ry="27" fill="url(#dg3d-vol-${isCftr ? 'danger' : 'accent'})" stroke="${isCftr ? 'var(--danger)' : 'var(--accent)'}" stroke-width="2" filter="url(#dg3d-shadow)"/>`,
        `<text x="${qx}" y="${qy + 3}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${isCftr ? 'Monômero CFTR' : (isEuk ? 'Monômero 3D' : 'Oligômero / Monômero')}</text>`,
        `<text x="${qx}" y="374" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="${isCftr ? 'var(--danger)' : 'var(--fg)'}">${isCftr ? 'Retenção RE / ERAD' : '4ª Domínio Funcional'}</text>`
      );
    } else {
      const qCol = model.isSickleMode ? 'var(--danger)' : 'var(--base-c)';
      const qVol = model.isSickleMode ? 'url(#dg3d-vol-danger)' : 'url(#dg3d-vol-lead)';
      [
        [-22 - qSpread, -16 - qSpread * 0.5, 'α₁', 'var(--accent)', 'url(#dg3d-vol-accent)'],
        [22 + qSpread, -16 - qSpread * 0.5, 'β₁', qCol, qVol],
        [-22 - qSpread, 16 + qSpread * 0.5, 'β₂', qCol, qVol],
        [22 + qSpread, 16 + qSpread * 0.5, 'α₂', 'var(--accent)', 'url(#dg3d-vol-accent)']
      ].forEach(([dx, dy, lbl, col, vol]) => {
        foldParts.push(
          `<ellipse cx="${(qx + dx).toFixed(1)}" cy="${(qy + dy).toFixed(1)}" rx="23" ry="16" fill="${vol}" stroke="${col}" stroke-width="1.8" opacity="${(0.35 + 0.65 * quatDock).toFixed(2)}" filter="url(#dg3d-shadow)"/>`,
          `<text x="${(qx + dx).toFixed(1)}" y="${(qy + dy + 2.8).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="${col}">${lbl}</text>`
        );
      });
      foldParts.push(`<text x="${qx}" y="374" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="${model.isSickleMode ? 'var(--danger)' : 'var(--fg)'}">${model.isSickleMode ? '4ª HbS (β–β Polímero)' : '4ª Complexo Funcional'}</text>`);
    }
    foldParts.push(`</g>`);

    // ─── RAMIFICAÇÃO OPCIONAL: TRANSCRIÇÃO REVERSA (RNA → cDNA) ───
    if (st.showRt) {
      const rtEnz = isEuk ? 'RT / TERT' : 'RT Retroviral / Retron';
      rtParts.push(
        `<g>`,
        `<path d="M 332 344 C 266 382, 82 380, 62 156" fill="none" stroke="var(--danger)" stroke-width="2.1" stroke-dasharray="5 3"/>`,
        `<polygon points="58,162 62,150 67,162" fill="var(--danger)"/>`,
        `<rect x="100" y="356" width="256" height="20" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.2"/>`,
        `<text x="228" y="369.2" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">Transcrição Reversa (RNA → cDNA · ${rtEnz})</text>`,
        `<rect x="546" y="394" width="446" height="17" rx="8.5" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>`,
        `<text x="769" y="405.2" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Barreira Central (Crick): Proteína ↛ RNA/DNA (sem tradução reversa)</text>`,
        `</g>`
      );
    }

    const envKey = `${isEuk ? 'euk' : 'prok'}|${isBasic ? 'basic' : 'full'}`;
    dgPool.renderStaticLayer('env', envKey, () => envParts.join(''));
    dgPool.patchLayer('dnaBack', () => dnaBackParts.join(''));
    dgPool.patchLayer('rungsBack', () => rungsBackParts.join(''));
    dgPool.patchLayer('rungs', () => rungsParts.join(''));
    dgPool.patchLayer('halo', () => haloParts.join(''));
    dgPool.patchLayer('dnaFront', () => dnaFrontParts.join(''));
    dgPool.patchLayer('rna', () => rnaParts.join(''));
    dgPool.patchLayer('npc', () => npcParts.join(''));
    dgPool.patchLayer('ribo', () => riboParts.join(''));
    dgPool.patchLayer('fold', () => foldParts.join(''));
    dgPool.renderStaticLayer('rt', `${st.showRt ? '1' : '0'}|${isEuk ? 'euk' : 'prok'}`, () => rtParts.join(''));

    if (!st.camTween) {
      const targetBox = st.zoomedPhase !== null
        ? CAM_KEYFRAMES[st.zoomedPhase].box
        : (st.camMode === 'follow' ? computeFollowBox(p) : OVERVIEW_BOX);
      applyViewBox(targetBox);
    }
    syncCamButton();
  };

  const tweenCameraTo = (targetBox, dur = 420) => {
    if (st.camRafId) {
      cancelAnimationFrame(st.camRafId);
      st.camRafId = 0;
    }
    if (isReducedMotion()) {
      st.camTween = null;
      applyViewBox(targetBox);
      return;
    }
    const fromBox = st.curViewBox.slice();
    const startT = performance.now();
    st.camTween = { fromBox, toBox: targetBox.slice() };
    const stepCam = (now) => {
      if (!st.camTween || st.playing) {
        st.camTween = null;
        st.camRafId = 0;
        return;
      }
      const f = Math.min(1, (now - startT) / dur);
      const ease = f * f * (3 - 2 * f);
      applyViewBox(fromBox.map((v, idx) => v + (targetBox[idx] - v) * ease));
      if (f < 1) {
        st.camRafId = requestAnimationFrame(stepCam);
      } else {
        st.camTween = null;
        st.camRafId = 0;
        if (st.zoomedPhase !== null) applyViewBox(CAM_KEYFRAMES[st.zoomedPhase].box);
        else if (st.camMode === 'follow') applyViewBox(computeFollowBox(st.progress));
        else applyViewBox(OVERVIEW_BOX);
      }
    };
    st.camRafId = requestAnimationFrame(stepCam);
  };

  const animatePlay = () => {
    if (st.playing) {
      stopPlay();
      return;
    }
    if (st.progress >= 99) st.progress = 0;
    st.zoomedPhase = null;
    st.playing = true;
    st.camTween = null;
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.setAttribute('aria-label', 'Pausar');
      playBtn.title = 'Pausar (Espaço)';
      playBtn.innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
      hydrateIcons(playBtn);
    }
    const startP = st.progress;
    const startT = performance.now();
    const speedMult = Number(speedSel?.value || 1) || 1;
    const totalMs = 9200 / speedMult;
    const tick = (now) => {
      if (!st.playing) return;
      const frac = (now - startT) / (totalMs * ((100 - startP) / 100 || 1));
      const clampedFrac = Math.max(0, Math.min(1, frac));
      // Progressão temporal contínua uniforme (sem arrastar início/fim nem acelerar o Poro Nuclear)
      st.progress = Math.min(100, startP + (100 - startP) * clampedFrac);
      renderScene();
      if (clampedFrac < 1 && st.progress < 100) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        st.progress = 100;
        renderScene();
        stopPlay();
      }
    };
    st.rafId = requestAnimationFrame(tick);
  };

  const animateToPhase = (targetP) => {
    stopPlay();
    const fromP = st.progress;
    if (isReducedMotion() || Math.abs(targetP - fromP) < 1) {
      st.progress = targetP;
      renderScene();
      return;
    }
    const startT = performance.now();
    const dur = 360;
    const tick = (now) => {
      const f = Math.min(1, (now - startT) / dur);
      const ease = f * f * (3 - 2 * f);
      st.progress = fromP + (targetP - fromP) * ease;
      renderScene();
      if (f < 1) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        st.rafId = 0;
        st.progress = targetP;
        renderScene();
      }
    };
    st.rafId = requestAnimationFrame(tick);
  };

  orgEukBtn?.addEventListener('click', () => { stopPlay(); st.org = 'euk'; renderScene(); });
  orgProkBtn?.addEventListener('click', () => { stopPlay(); st.org = 'prok'; renderScene(); });
  rtToggle?.addEventListener('change', () => { st.showRt = Boolean(rtToggle.checked); renderScene(); });

  camToggleBtn?.addEventListener('click', () => {
    if (st.zoomedPhase !== null) {
      st.zoomedPhase = null;
      st.camMode = 'overview';
      syncCamButton();
      if (!st.playing) tweenCameraTo(OVERVIEW_BOX, 380);
      return;
    }
    st.camMode = st.camMode === 'overview' ? 'follow' : 'overview';
    syncCamButton();
    const targetBox = st.camMode === 'follow' ? computeFollowBox(st.progress) : OVERVIEW_BOX;
    if (!st.playing) tweenCameraTo(targetBox, 420);
  });

  phasePillsRoot?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dogma-phase]');
    if (!btn) return;
    const idx = Number(btn.dataset.dogmaPhase) || 0;
    animateToPhase(phaseStops[idx] ?? 12);
  });

  const handleSvgHitActivate = (target) => {
    const hit = target?.closest?.('[data-dogma-hit-phase]');
    if (!hit) return;
    const idx = Number(hit.dataset.dogmaHitPhase);
    if (!Number.isFinite(idx) || phaseStops[idx] === undefined || !CAM_KEYFRAMES[idx]) return;
    if (st.zoomedPhase === idx) {
      st.zoomedPhase = null;
      syncCamButton();
      tweenCameraTo(st.camMode === 'follow' ? computeFollowBox(st.progress) : OVERVIEW_BOX, 380);
    } else {
      st.zoomedPhase = idx;
      animateToPhase(phaseStops[idx]);
      syncCamButton();
      tweenCameraTo(CAM_KEYFRAMES[idx].box, 380);
    }
  };
  svgEl?.addEventListener('click', (e) => handleSvgHitActivate(e.target));
  svgEl?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const hit = e.target?.closest?.('[data-dogma-hit-phase]');
    if (!hit) return;
    e.preventDefault();
    handleSvgHitActivate(hit);
  });

  scrubber?.addEventListener('input', () => {
    stopPlay();
    st.progress = Number(scrubber.value) || 0;
    renderScene();
  });

  createStudioTransport({
    rootEl: panel,
    isActiveFn: () => Boolean(panel && !panel.hidden && !document.querySelector('dialog[open]')),
    speedSelectEl: speedSel,
    initialSpeedMult: Number(getPref('proteinSynthesis.animSpeedMult', '1')) || 1,
    onTogglePlay: animatePlay,
    onStepPrev: () => {
      const curIdx = getActivePhaseIndex(st.progress);
      animateToPhase(phaseStops[Math.max(0, curIdx - 1)] ?? 0);
    },
    onStepNext: () => {
      const curIdx = getActivePhaseIndex(st.progress);
      const nextIdx = Math.min(phaseStops.length - 1, curIdx + 1);
      if (nextIdx >= phaseStops.length - 1) notifyMissionDone('dogma_flow');
      animateToPhase(phaseStops[nextIdx] ?? 100);
    },
    onReset: () => animateToPhase(0),
    onSettingsChange: (detail) => {
      if (detail?.studioDefaultOrg === 'euk' || detail?.studioDefaultOrg === 'prok') {
        stopPlay();
        st.org = detail.studioDefaultOrg;
        renderScene();
      }
    }
  });
  playBtn?.addEventListener('click', animatePlay);
  prevBtn?.addEventListener('click', () => {
    const idx = Math.max(0, getActivePhaseIndex(st.progress) - 1);
    animateToPhase(phaseStops[idx]);
  });
  nextBtn?.addEventListener('click', () => {
    const idx = Math.min(phaseStops.length - 1, getActivePhaseIndex(st.progress) + 1);
    if (idx >= phaseStops.length - 1) notifyMissionDone('dogma_flow');
    animateToPhase(phaseStops[idx]);
  });
  resetBtn?.addEventListener('click', () => { st.zoomedPhase = null; syncCamButton(); animateToPhase(0); });

  document.getElementById('dogma-open-repl')?.addEventListener('click', () => { stopPlay(); onOpenModal?.('replication'); });
  document.getElementById('dogma-open-tx')?.addEventListener('click', () => { stopPlay(); onOpenModal?.('transcription'); });
  document.getElementById('dogma-open-ribo')?.addEventListener('click', () => { stopPlay(); onOpenModal?.('ribosome'); });
  document.getElementById('dogma-open-struct')?.addEventListener('click', () => { stopPlay(); onOpenModal?.('structure'); });

  const openDogmaCheckpoint = () => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const pool = getCheckpointsForLayer(DOGMA_CHECKPOINTS, layer);
    const q = shuffleCheckpointOptions(pool[st.cpIdx % pool.length]);
    st.cpIdx++;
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
        const hit = i === q.correct;
        st.cpTotal++;
        if (hit) st.cpHits++;
        cpOptsEl.querySelectorAll('button').forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.correct) b.classList.add('is-correct');
          else if (bi === i) b.classList.add('is-wrong');
        });
        cpFbEl.textContent = `${hit ? '✓ Correto!' : '✗ Revise:'} ${q.explain} (Acertos: ${st.cpHits}/${st.cpTotal})`;
        cpFbEl.hidden = false;
      });
      cpOptsEl.appendChild(btn);
    });
    cpCard.hidden = false;
  };
  challengeBtn?.addEventListener('click', openDogmaCheckpoint);
  cpCloseBtn?.addEventListener('click', () => { if (cpCard) cpCard.hidden = true; });

  bindTtsButton(ttsBtn, () => st.lastNarration);
  renderScene();

  return {
    refresh: () => renderScene(),
    pause: () => { stopPlay(); cancelAllTts(); },
    purgeStage: () => {
      stopPlay();
      cancelAllTts();
      dgPool?.clear();
      modelMemo.invalidate();
    }
  };
}
