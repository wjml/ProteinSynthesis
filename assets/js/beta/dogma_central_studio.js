/**
 * assets/js/beta/dogma_central_studio.js
 * Controlador do Estúdio Contínuo Flagship 3D do Dogma Central (Plano-Sequência + Câmera Virtual viewBox):
 * - Linha do tempo 0–100% com 10 sub-etapas biológicas granulares (18 s a 1×)
 * - Câmera virtual pan/zoom suave (Visão Geral 1040×430 ↔ Foco Auto 560×232) em rAF unificado
 * - Renderização SVG 3D delegada a dogma_central_renderer.js
 */

import { smoothstep } from './dna_glyphs.js';
import { build3dDefs } from './svg_3d_defs.js';
import { buildDogmaSceneLayers } from './dogma_central_renderer.js';
import { resolveStructureModel, predictSecondaryStructure } from './protein_structure_engine.js';
import { DOGMA_CHECKPOINTS, getCheckpointsForLayer } from './dogma_engine.js';
import { bindTtsButton, cancelAllTts } from './a11y_tts.js';
import { hydrateIcons } from './icons.js';
import { createStudioTransport } from './studio_transport.js';
import { notifyMissionDone } from './workbench/missions_engine.js';
import { getPref } from './store.js';
import { createSvgScenePool, createMemoCache } from './svg_scene_pool.js';
import { isReducedMotion, shuffleCheckpointOptions } from './core/dom_utils.js';

const DNA_TO_RNA = { A: 'U', T: 'A', C: 'G', G: 'C' };

const OVERVIEW_BOX = [0, 0, 1040, 430];
const CAM_KEYFRAMES = [
  { p: 0,  box: [12, 26, 560, 232] },   // Fase 1: Replicação 3D + conector
  { p: 26, box: [12, 174, 560, 232] },  // Fase 2: Transcrição & Splicing 3D
  { p: 52, box: [248, 126, 560, 232] }, // Fase 3: Exportação mRNP pelo NPC
  { p: 72, box: [468, 32, 560, 232] },  // Fase 4: Tradução 80S / Polissomo 70S
  { p: 92, box: [468, 180, 560, 232] }  // Fase 5: Dobramento 3D + 4ª Ordem
];
const PROK_PHASE3_BOX = [278, 106, 560, 232];

function getKeyframes(isEuk) {
  if (isEuk) return CAM_KEYFRAMES;
  return CAM_KEYFRAMES.map((kf, idx) => (idx === 2 ? { p: kf.p, box: PROK_PHASE3_BOX } : kf));
}

function computeFollowBox(p, isEuk) {
  const frames = getKeyframes(isEuk);
  if (p <= frames[0].p) return frames[0].box.slice();
  const last = frames[frames.length - 1];
  if (p >= last.p) return last.box.slice();
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i];
    const b = frames[i + 1];
    if (p >= a.p && p <= b.p) {
      const t = smoothstep(a.p, b.p, p);
      return a.box.map((v, k) => v + (b.box[k] - v) * t);
    }
  }
  return OVERVIEW_BOX.slice();
}

function getSubStageInfo(p, isEuk, isBasic, ss) {
  if (p < 11) {
    return {
      phaseIdx: 0,
      short: isBasic ? 'Origem do DNA' : (isEuk ? 'Origem (ORC) & CMG' : 'oriC (DnaA) & DnaB'),
      narration: isBasic
        ? 'Fase 1a (Origem): A dupla-hélice está fechada e pronta para a Helicase abrir o zíper do gene.'
        : (isEuk
          ? 'Fase 1a (Iniciação · Núcleo): ORC marca a origem no B-DNA 3D fechado; Helicase CMG acopla para iniciar a abertura semiconservativa.'
          : 'Fase 1a (Iniciação θ · Nucleoide): DnaA abre oriC no B-DNA circular e recruta a helicase hexamérica DnaB.')
    };
  }
  if (p < 24) {
    return {
      phaseIdx: 0,
      short: isBasic ? 'Cópia Líder + Tardia' : (isEuk ? 'Pol ε/δ + Topo I' : 'Pol III + Girase'),
      narration: isBasic
        ? 'Fase 1b (Cópia do DNA): A Helicase abre as fitas e novas cópias complementares são montadas.'
        : (isEuk
          ? 'Fase 1b (Elongação · Fase S): CMG avança com Topo I relaxando torção (+ΔLk), RPA protegendo ssDNA, Pol ε (líder) e Okazaki na tardia.'
          : 'Fase 1b (Elongação · Nucleoide): DnaB + DNA Girase (−ΔLk) sustentam a forquilha enquanto Pol III sintetiza fitas líder e Okazaki.')
    };
  }
  if (p < 36) {
    return {
      phaseIdx: 1,
      short: isBasic ? 'Cópia em RNAm' : (isEuk ? 'Bolha RNA Pol II' : 'RNA Pol (σ⁷⁰ → core)'),
      narration: isBasic
        ? 'Fase 2a (Transcrição): A copiadora abre o DNA e lê a receita criando uma fita de RNA mensageiro.'
        : (isEuk
          ? 'Fase 2a (Transcrição · Núcleo): RNA Pol II bilobada (Mg²⁺) lê a fita molde 3\'→5\' sintetizando pré-RNAm 5\'→3\' com híbrido RNA:DNA na bolha.'
          : 'Fase 2a (Transcrição · Citosol): RNA Pol (σ⁷⁰ → core) abre a bolha e transcreve o RNAm bacteriano 5\'→3\' sem íntrons.')
    };
  }
  if (p < 48) {
    return {
      phaseIdx: 1,
      short: isBasic ? 'Recorte & Capa' : (isEuk ? 'Cap m⁷G · Lariat · Poli-A' : 'Shine-Dalgarno (SD)'),
      narration: isBasic
        ? (isEuk ? 'Fase 2b (Acabamento): O RNA ganha capa protetora, recorta trechos extras e recebe cauda de A.' : 'Fase 2b (Sinal 5\'): O RNA bacteriano já nasce pronto com sinal de início para os ribossomos.')
        : (isEuk
          ? 'Fase 2b (Processamento): Cap 5\' (m⁷G) protege a ponta emergente; U1/U2 excisam o íntron em laço Lariat (A), ligam Éxons 1–2 (EJC) e adicionam Poli-A 3\'.'
          : 'Fase 2b (Motivo Shine-Dalgarno): Sem Cap nem Splicing, a sequência 5\'-AGGAGG fica imediatamente exposta no citosol.')
    };
  }
  if (p < 55) {
    return {
      phaseIdx: 2,
      short: isBasic ? 'Passagem no Poro' : (isEuk ? 'Exportação mRNP (NPC)' : 'Recrutamento 30S+fMet'),
      narration: isBasic
        ? (isEuk ? 'Fase 3a (Poro Nuclear): A fita de RNAm maduro atravessa a portinha do núcleo rumo ao citoplasma.' : 'Fase 3a (Acoplamento): O ribossomo já se encaixa no RNA enquanto ele ainda está nascendo.')
        : (isEuk
          ? 'Fase 3a (Exportação · NPC): Somente o complexo mRNP maduro (m⁷G + Éxons + EJC + Poli-A) atravessa fisicamente o canal octamérico do Poro Nuclear.'
          : 'Fase 3a (Acoplamento Co-transcricional): Subunidade 30S + fMet-tRNA acoplam-se ao Shine-Dalgarno antes do fim da transcrição.')
    };
  }
  if (p < 60) {
    return {
      phaseIdx: 2,
      short: isBasic ? 'Chegada ao Citoplasma' : (isEuk ? 'mRNP no Citoplasma' : 'Fio Nascente → 70S'),
      narration: isBasic
        ? (isEuk ? 'Fase 3b (Destino): O RNAm chega ao citoplasma pronto para ser lido pelo ribossomo.' : 'Fase 3b (Fábrica Rápida): O RNA recém-copiado entra direto na linha de montagem de proteínas.')
        : (isEuk
          ? 'Fase 3b (Trânsito Citoplasmático): O RNAm maduro emerge do canal do NPC com a extremidade 5\' (m⁷G) direcionada ao ribossomo 80S.'
          : 'Fase 3b (Ponte Co-transcricional): A fita contínua de RNAm acopla diretamente a RNA Pol ao primeiro ribossomo 70S.')
    };
  }
  if (p < 72) {
    return {
      phaseIdx: 3,
      short: isBasic ? 'Leitura em Trincas' : (isEuk ? 'Iniciação 80S & tRNA' : 'Iniciação Polissomo 70S'),
      narration: isBasic
        ? 'Fase 4a (Tradução): O ribossomo lê os códons do RNAm e traz aminoácidos pelos tRNAs.'
        : (isEuk
          ? 'Fase 4a (Decodificação · 80S): Subunidades 40S+60S acomodam aminoacil-tRNAs nos sítios A/P pareando anticódons 3\'←5\' aos códons 5\'→3\'.'
          : 'Fase 4a (Polissomo 70S): Múltiplos ribossomos 50S+30S iniciam a leitura em fila a partir de fMet sobre o mesmo RNAm.')
    };
  }
  if (p < 82) {
    return {
      phaseIdx: 3,
      short: isBasic ? 'Cadeia Crescendo' : (isEuk ? 'Elongação N→C (PTC)' : 'Polissomo 70S (23S rRNA)'),
      narration: isBasic
        ? 'Fase 4b (Montagem): Os aminoácidos saem ligados em fila pelo túnel do ribossomo formando a proteína.'
        : (isEuk
          ? 'Fase 4b (Catálise Peptídica): Ribozima 28S rRNA no PTC catalisa ligações peptídicas; a cadeia N→C emerge pelo túnel da 60S.'
          : 'Fase 4b (Elongação em Polissomo): Ribozima 23S rRNA alonga simultaneamente múltiplas cadeias fMet→N→C em paralelo.')
    };
  }
  if (p < 92) {
    return {
      phaseIdx: 4,
      short: isBasic ? 'Dobra 2ª e 3ª' : 'Dobramento 2ª/3ª (Anfinsen)',
      narration: isBasic
        ? 'Fase 5a (Dobramento): A fila de aminoácidos se enrola em espirais e se compacta na forma 3D.'
        : `Fase 5a (Enovelamento 2ª→3ª): Cadeia assume ${ss.pctAlpha}% α-hélice / ${ss.pctBeta}% folha-β, oculta o núcleo hidrofóbico e forma pontes S–S.`
    };
  }
  return {
    phaseIdx: 4,
    short: isBasic ? 'Proteína 3D Ativa' : 'Complexo 4ª Funcional',
    narration: isBasic
      ? 'Fase 5b (Proteína Pronta): As partes se encaixam formando a proteína funcional completa na célula.'
      : (isEuk
        ? 'Fase 5b (Estrutura Quaternária): Subunidades 3D se acoplam no complexo ativo (ex.: HbA α₂β₂ com Heme Fe²⁺ ou fenótipo variante).'
        : 'Fase 5b (Chaperoninas & 4ª): Trigger Factor e GroEL/GroES finalizam o dobramento 3D e a montagem oligomérica no citosol.')
  };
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

  const phaseStops = [0, 26, 52, 72, 92];

  const st = {
    org: 'euk',
    showRt: false,
    camMode: 'overview',
    zoomedPhase: null,
    curViewBox: OVERVIEW_BOX.slice(),
    camTween: null,
    progress: 0,
    playing: false,
    rafId: 0,
    camRafId: 0,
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
      dgLayers = Object.fromEntries(
        ['env', 'dnaBack', 'rungsBack', 'rungs', 'halo', 'dnaFront', 'rna', 'npc', 'ribo', 'fold', 'rt'].map(k => [k, dgPool.getLayer(k)])
      );
    }
    return dgLayers;
  };

  const applyViewBox = (box) => {
    st.curViewBox = box.slice();
    svgEl?.setAttribute('viewBox', box.map(v => v.toFixed(1)).join(' '));
  };

  const getTargetBox = () => {
    const isEuk = st.org === 'euk';
    const frames = getKeyframes(isEuk);
    if (st.zoomedPhase !== null && frames[st.zoomedPhase]) return frames[st.zoomedPhase].box;
    return st.camMode === 'follow' ? computeFollowBox(st.progress, isEuk) : OVERVIEW_BOX;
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
    if (p < 24) return 0;
    if (p < 48) return 1;
    if (p < 60) return 2;
    if (p < 82) return 3;
    return 4;
  };

  const stopPlay = () => {
    st.playing = false;
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
    if (st.camRafId) {
      cancelAnimationFrame(st.camRafId);
      st.camRafId = 0;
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
    const fullDna = String(analysis?.dna || 'TACCACGTGGACTGAGGACTCCTC').toUpperCase();
    const fullMrna = String(analysis?.mrna || fullDna.split('').map(b => DNA_TO_RNA[b] || 'A').join('')).toUpperCase();
    let fullMutIdx = -1;
    if (wildDna && wildDna.length === fullDna.length) {
      for (let i = 0; i < fullDna.length; i++) {
        if (wildDna[i] !== fullDna[i]) { fullMutIdx = i; break; }
      }
    }
    const winStart = fullMutIdx >= 9 ? Math.max(0, Math.min(fullDna.length - 11, fullMutIdx - 5)) : 0;
    const dna = fullDna.slice(winStart, winStart + 24);
    const mrna = fullMrna.slice(winStart, winStart + 24);
    const mutIdx = fullMutIdx >= 0 ? (fullMutIdx - winStart) : -1;
    const modelKey = `${dna}|${wildDna}|${ctx.activeRef?.id || ''}|${ctx.title || ctx.customTitle || ''}|${analysis?.geneticCode || 'standard'}|${fullDna.length}`;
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

    let mutAaIdx = -1;
    if (wildProt.length && residues.length) {
      for (let i = 0; i < residues.length; i++) {
        if (wildProt[i]?.aa && wildProt[i].aa !== residues[i].aa) { mutAaIdx = i; break; }
      }
    } else if (fullMutIdx >= 0) {
      mutAaIdx = Math.floor(fullMutIdx / 3);
    }

    const isEuk = st.org === 'euk';
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const isBasic = layer === 'basic';
    const p = Math.max(0, Math.min(100, st.progress));
    if (p >= 90) notifyMissionDone('dogma_flow');
    const sub = getSubStageInfo(p, isEuk, isBasic, ss);
    const phaseIdx = sub.phaseIdx;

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

    const compByPhase = isBasic
      ? (isEuk
        ? ['Núcleo (Duplicação)', 'Núcleo (Cópia em RNA)', 'Poro Nuclear', 'Citoplasma (Ribossomo)', 'Citoplasma (Forma 3D)']
        : ['Célula Bacteriana (Duplicação)', 'Célula Bacteriana (RNA)', 'Encaixe no Ribossomo', 'Ribossomos em Fila', 'Forma 3D da Proteína'])
      : (isEuk
        ? ['Núcleo (Fase S)', 'Núcleo (Cromatina)', 'Poro Nuclear (NPC)', 'Citoplasma (Ribossomo 80S)', 'Citoplasma / RE (1ª–4ª)']
        : ['Nucleoide (oriC · Fase θ)', 'Nucleoide / Citosol', 'Acoplamento Shine-Dalgarno', 'Polissomo 70S (50S+30S)', 'Citosol (Chaperoninas)']);
    if (geneBadgeEl) {
      const mutSuffix = fullMutIdx >= 0 ? ` · ★ Mut nt ${fullMutIdx + 1}` : '';
      geneBadgeEl.textContent = `${model.label}${mutSuffix}`;
    }
    if (compBadgeEl) compBadgeEl.textContent = `Compartimento: ${compByPhase[phaseIdx]}`;
    if (dirBadgeEl) dirBadgeEl.textContent = isBasic ? 'Fluxo: DNA → RNAm → Proteína' : 'Sentido: DNA 3\'→5\' · RNAm 5\'→3\' · Proteína N→C';
    if (scrubber) scrubber.value = String(Math.round(p * 2) / 2);
    if (scrubberLabel) scrubberLabel.textContent = `Fluxo: ${Math.round(p)}% · Fase ${phaseIdx + 1}/5 · ${sub.short}`;

    st.lastNarration = sub.narration;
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

    const built = buildDogmaSceneLayers({
      dna, mrna, model, ss, residues, mutIdx, mutAaIdx,
      isEuk, isBasic, showRt: st.showRt, progress: p, phaseIdx
    });

    const envKey = `${isEuk ? 'euk' : 'prok'}|${isBasic ? 'basic' : 'full'}`;
    dgPool.renderStaticLayer('env', envKey, () => built.env);
    dgPool.patchLayer('dnaBack', () => built.dnaBack);
    dgPool.patchLayer('rungsBack', () => built.rungsBack);
    dgPool.patchLayer('rungs', () => built.rungs);
    dgPool.patchLayer('halo', () => built.halo);
    dgPool.patchLayer('dnaFront', () => built.dnaFront);
    dgPool.patchLayer('rna', () => built.rna);
    dgPool.patchLayer('npc', () => built.npc);
    dgPool.patchLayer('ribo', () => built.ribo);
    dgPool.patchLayer('fold', () => built.fold);
    dgPool.renderStaticLayer('rt', `${st.showRt ? '1' : '0'}|${isEuk ? 'euk' : 'prok'}`, () => built.rt);

    if (!st.camTween) {
      applyViewBox(getTargetBox());
    }
    syncCamButton();
  };

  // Transição unificada de progresso + câmera em um único rAF (zero competição de loops!)
  const animateTransition = ({ targetP = st.progress, targetBox = null, dur = 380 } = {}) => {
    stopPlay();
    const fromP = st.progress;
    const fromBox = st.curViewBox.slice();
    const finalBox = targetBox ? targetBox.slice() : null;
    if (isReducedMotion() || (Math.abs(targetP - fromP) < 0.5 && !finalBox)) {
      st.progress = targetP;
      if (finalBox) applyViewBox(finalBox);
      renderScene();
      return;
    }
    const startT = performance.now();
    if (finalBox) st.camTween = { fromBox, toBox: finalBox };
    const tick = (now) => {
      const f = Math.min(1, (now - startT) / dur);
      const ease = f * f * (3 - 2 * f);
      st.progress = fromP + (targetP - fromP) * ease;
      if (finalBox) {
        applyViewBox(fromBox.map((v, idx) => v + (finalBox[idx] - v) * ease));
      }
      renderScene();
      if (f < 1) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        st.rafId = 0;
        st.camTween = null;
        st.progress = targetP;
        applyViewBox(finalBox || getTargetBox());
        renderScene();
      }
    };
    st.rafId = requestAnimationFrame(tick);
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
    const totalMs = 18000 / speedMult;
    const tick = (now) => {
      if (!st.playing) return;
      const frac = (now - startT) / (totalMs * ((100 - startP) / 100 || 1));
      const clampedFrac = Math.max(0, Math.min(1, frac));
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

  orgEukBtn?.addEventListener('click', () => { stopPlay(); st.org = 'euk'; renderScene(); });
  orgProkBtn?.addEventListener('click', () => { stopPlay(); st.org = 'prok'; renderScene(); });
  rtToggle?.addEventListener('change', () => { st.showRt = Boolean(rtToggle.checked); renderScene(); });

  camToggleBtn?.addEventListener('click', () => {
    if (st.zoomedPhase !== null) {
      st.zoomedPhase = null;
      st.camMode = 'overview';
      syncCamButton();
      if (!st.playing) animateTransition({ targetP: st.progress, targetBox: OVERVIEW_BOX, dur: 380 });
      return;
    }
    st.camMode = st.camMode === 'overview' ? 'follow' : 'overview';
    syncCamButton();
    const targetBox = getTargetBox();
    if (!st.playing) animateTransition({ targetP: st.progress, targetBox, dur: 400 });
  });

  phasePillsRoot?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dogma-phase]');
    if (!btn) return;
    const idx = Number(btn.dataset.dogmaPhase) || 0;
    st.zoomedPhase = null;
    syncCamButton();
    animateTransition({ targetP: phaseStops[idx] ?? 0, targetBox: st.camMode === 'follow' ? computeFollowBox(phaseStops[idx] ?? 0, st.org === 'euk') : OVERVIEW_BOX, dur: 360 });
  });

  const handleSvgHitActivate = (target) => {
    const hit = target?.closest?.('[data-dogma-hit-phase]');
    if (!hit) return;
    const idx = Number(hit.dataset.dogmaHitPhase);
    const frames = getKeyframes(st.org === 'euk');
    if (!Number.isFinite(idx) || phaseStops[idx] === undefined || !frames[idx]) return;
    if (st.zoomedPhase === idx) {
      st.zoomedPhase = null;
      syncCamButton();
      animateTransition({ targetP: st.progress, targetBox: getTargetBox(), dur: 360 });
    } else {
      st.zoomedPhase = idx;
      syncCamButton();
      animateTransition({ targetP: phaseStops[idx], targetBox: frames[idx].box, dur: 380 });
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
      animateTransition({ targetP: phaseStops[Math.max(0, curIdx - 1)] ?? 0, dur: 340 });
    },
    onStepNext: () => {
      const curIdx = getActivePhaseIndex(st.progress);
      const nextIdx = Math.min(phaseStops.length - 1, curIdx + 1);
      if (nextIdx >= phaseStops.length - 1) notifyMissionDone('dogma_flow');
      animateTransition({ targetP: phaseStops[nextIdx] ?? 100, dur: 340 });
    },
    onReset: () => { st.zoomedPhase = null; syncCamButton(); animateTransition({ targetP: 0, targetBox: OVERVIEW_BOX, dur: 340 }); },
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
    animateTransition({ targetP: phaseStops[idx], dur: 340 });
  });
  nextBtn?.addEventListener('click', () => {
    const idx = Math.min(phaseStops.length - 1, getActivePhaseIndex(st.progress) + 1);
    if (idx >= phaseStops.length - 1) notifyMissionDone('dogma_flow');
    animateTransition({ targetP: phaseStops[idx], dur: 340 });
  });
  resetBtn?.addEventListener('click', () => {
    st.zoomedPhase = null;
    syncCamButton();
    animateTransition({ targetP: 0, targetBox: OVERVIEW_BOX, dur: 340 });
  });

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
