/**
 * assets/js/beta/dogma_central_studio.js
 * Controlador do Estúdio Contínuo Flagship 3D do Dogma Central (Plano-Sequência + Câmera Virtual viewBox):
 * - Linha do tempo 0–100% com 16 sub-etapas biológicas granulares (30 s a 1×)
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
import { translateElementIfNeeded } from './core/i18n.js';
import { createSvgScenePool, createMemoCache } from './svg_scene_pool.js';
import { isReducedMotion, shuffleCheckpointOptions } from './core/dom_utils.js';
import {
  getGlobalViewMode,
  setGlobalViewMode,
  subscribeGlobalViewMode,
  normalizeViewMode,
  is3dVisible,
  isElementEffectivelyVisible,
  mountViewModeSwitch,
  wrapDualStagePair,
  applyDualStageMode,
  cancelDualStageMorph
} from './core/view_mode_3d.js';
import { exportSvgAsPng, exportSvgAsFile } from './core/svg_export.js';
import { playFoldingChord } from './audio_synth.js';

const DNA_TO_RNA = { A: 'U', T: 'A', C: 'G', G: 'C' };

const OVERVIEW_BOX = [0, 0, 1040, 430];
const CAM_KEYFRAMES = [
  { p: 0,  box: [12, 26, 560, 232] },   // Fase 1: Replicação 3D (0→24)
  { p: 28, box: [12, 174, 560, 232] },  // Fase 2: Transcrição & Splicing 3D (24→52)
  { p: 56, box: [248, 126, 560, 232] }, // Fase 3: Exportação mRNP pelo NPC (52→64)
  { p: 74, box: [468, 32, 560, 232] },  // Fase 4: Tradução 80S / Polissomo 70S (64→84)
  { p: 94, box: [468, 180, 560, 232] }  // Fase 5: Dobramento 3D + 4ª Ordem (84→100)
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

const SUBSTAGE_STOPS = [0, 6, 12, 18, 24, 30, 36, 42, 47, 52, 58, 64, 70, 76, 84, 92, 100];

function findNextSubStop(p, dir) {
  const cur = Math.max(0, Math.min(100, Number(p) || 0));
  if (dir > 0) {
    for (const s of SUBSTAGE_STOPS) {
      if (s > cur + 0.4) return s;
    }
    return 100;
  }
  for (let i = SUBSTAGE_STOPS.length - 1; i >= 0; i--) {
    if (SUBSTAGE_STOPS[i] < cur - 0.4) return SUBSTAGE_STOPS[i];
  }
  return 0;
}

function getSubStageInfo(p, isEuk, isBasic, ss) {
  if (p < 6) {
    return {
      stageIdx: 1,
      phaseIdx: 0,
      short: isBasic ? 'Origem do DNA' : (isEuk ? 'Origem (ORC · B-DNA)' : 'oriC (DnaA · B-DNA)'),
      narration: isBasic
        ? 'Etapa 1/16 (Origem): A dupla-hélice está fechada e marcada no ponto onde a cópia vai começar.'
        : (isEuk
          ? 'Etapa 1/16 (Iniciação · Núcleo): O complexo ORC marca a origem no B-DNA 3D fechado antes da abertura semiconservativa.'
          : 'Etapa 1/16 (Iniciação θ · Nucleoide): Proteínas DnaA reconhecem oriC no B-DNA circular fechado para iniciar a replicação.')
    };
  }
  if (p < 12) {
    return {
      stageIdx: 2,
      phaseIdx: 0,
      short: isBasic ? 'Abertura pela Helicase' : (isEuk ? 'Helicase CMG abre bolha' : 'Helicase DnaB abre oriC'),
      narration: isBasic
        ? 'Etapa 2/16 (Helicase): A Helicase encaixa na origem e começa a abrir o zíper da dupla-hélice.'
        : (isEuk
          ? 'Etapa 2/16 (Abertura · Fase S): A helicase CMG acopla-se à origem e rompe as pontes de hidrogênio formando a forquilha.'
          : 'Etapa 2/16 (Abertura · oriC): A helicase hexamérica DnaB avança rompendo pontes de H e separando as duas fitas moldes.')
    };
  }
  if (p < 18) {
    return {
      stageIdx: 3,
      phaseIdx: 0,
      short: isBasic ? 'Cópia Líder + Tardia' : (isEuk ? 'Pol ε/δ + RPA (Okazaki)' : 'Pol III + SSB (Okazaki)'),
      narration: isBasic
        ? 'Etapa 3/16 (Síntese do DNA): Novas peças complementares montam as duas fitas novas ao mesmo tempo.'
        : (isEuk
          ? 'Etapa 3/16 (Elongação · Fase S): RPA protege o ssDNA enquanto Pol ε sintetiza a fita líder 5\'→3\' e Pol δ monta fragmentos de Okazaki.'
          : 'Etapa 3/16 (Elongação · Nucleoide): SSB estabiliza o ssDNA enquanto Pol III sintetiza a líder contínua e os blocos de Okazaki.')
    };
  }
  if (p < 24) {
    return {
      stageIdx: 4,
      phaseIdx: 0,
      short: isBasic ? 'Alívio & Duplex Filho' : (isEuk ? 'Topo I & Duplex Filho' : 'DNA Girase & Duplex Filho'),
      narration: isBasic
        ? 'Etapa 4/16 (Alívio da Torção): Uma enzima destorce o DNA à frente enquanto a cópia se completa.'
        : (isEuk
          ? 'Etapa 4/16 (Alívio Torsional): Topoisomerase I relaxa a sobre-torção (+ΔLk) adiante da forquilha, consolidando os duplex filhos.'
          : 'Etapa 4/16 (Alívio Torsional): DNA Girase (Topo II · ATP) introduz superenrolamento negativo (−ΔLk) concluindo o duplex filho.')
    };
  }
  if (p < 30) {
    return {
      stageIdx: 5,
      phaseIdx: 1,
      short: isBasic ? 'Início no Promotor' : (isEuk ? 'Promotor TATA & Pol II' : 'Promotor σ⁷⁰ & RNA Pol'),
      narration: isBasic
        ? 'Etapa 5/16 (Promotor): A copiadora de RNA reconhece o sinal de início do gene e pousa no DNA.'
        : (isEuk
          ? 'Etapa 5/16 (Promotor · Núcleo): TFIID/TBP posiciona a RNA Pol II bilobada sobre o sítio +1 do gene antes de abrir a bolha.'
          : 'Etapa 5/16 (Promotor · Citosol): A subunidade σ⁷⁰ guia a RNA Polimerase bacteriana aos boxes −35/−10 do promotor.')
    };
  }
  if (p < 36) {
    return {
      stageIdx: 6,
      phaseIdx: 1,
      short: isBasic ? 'Cópia em RNAm' : (isEuk ? 'Bolha RNA Pol II (Mg²⁺)' : 'Elongação RNA Pol (core)'),
      narration: isBasic
        ? 'Etapa 6/16 (Transcrição): A copiadora abre o DNA e lê o molde criando uma fita de RNA mensageiro.'
        : (isEuk
          ? 'Etapa 6/16 (Elongação · Núcleo): RNA Pol II (Mg²⁺) lê a fita molde 3\'→5\' sintetizando pré-RNAm 5\'→3\' com híbrido RNA:DNA na bolha.'
          : 'Etapa 6/16 (Elongação · Citosol): Após liberar σ⁷⁰, o núcleo catalítico (core) transcreve o RNAm 5\'→3\' sem íntrons.')
    };
  }
  if (p < 47) {
    return {
      stageIdx: 7,
      phaseIdx: 1,
      short: isBasic ? 'Capa & Marcação' : (isEuk ? 'Cap m⁷G & snRNPs U1/U2' : 'Motivo Shine-Dalgarno'),
      narration: isBasic
        ? (isEuk ? 'Etapa 7/16 (Proteção): A ponta do RNA ganha uma capa protetora e marca os trechos que serão recortados.' : 'Etapa 7/16 (Sinal 5\'): O RNA bacteriano já expõe o sinal de início para os ribossomos.')
        : (isEuk
          ? 'Etapa 7/16 (Cap 5\' & Spliceossomo): Após encerrar a transcrição, snRNPs U1 e U2 reconhecem 5\'-GU e a adenina de ramificação.'
          : 'Etapa 7/16 (Shine-Dalgarno): Sem Cap nem íntrons, a sequência 5\'-AGGAGG fica exposta no citosol pronta para o ribossomo.')
    };
  }
  if (p < 52) {
    return {
      stageIdx: 8,
      phaseIdx: 1,
      short: isBasic ? 'Recorte & Cauda A' : (isEuk ? 'Lariat · Éxons · Poli-A' : 'RNAm Pronto no Citosol'),
      narration: isBasic
        ? (isEuk ? 'Etapa 8/16 (Acabamento): O trecho extra sai em laço, as partes úteis se unem e o RNA ganha cauda de A.' : 'Etapa 8/16 (Liberação): O RNAm bacteriano segue direto para os ribossomos sem precisar de edição.')
        : (isEuk
          ? 'Etapa 8/16 (Maturação): O íntron é excisado em laço Lariat (A), Éxons 1–2 se unem com EJC e a PAP adiciona a cauda Poli-A 3\'.'
          : 'Etapa 8/16 (Transcrito Contínuo): O RNAm procariótico íntegro avança diretamente para tradução no citosol.')
    };
  }
  if (p < 58) {
    return {
      stageIdx: 9,
      phaseIdx: 2,
      short: isBasic ? 'Entrada no Poro' : (isEuk ? 'mRNP no Poro (NPC)' : 'Recrutamento 30S + fMet'),
      narration: isBasic
        ? (isEuk ? 'Etapa 9/16 (Poro Nuclear): O mesmo RNAm maduro sai do núcleo e entra na portinha rumo ao citoplasma.' : 'Etapa 9/16 (Encaixe): O RNAm recém-transcrito desliza para o encontro da subunidade menor do ribossomo.')
        : (isEuk
          ? 'Etapa 9/16 (Exportação · NPC): O mesmo mRNP maduro (m⁷G + Éxons + EJC + Poli-A) sai da pista nuclear e atravessa o canal do NPC.'
          : 'Etapa 9/16 (Acoplamento): O transcrito contínuo com Shine-Dalgarno avança diretamente para acoplar a subunidade 30S.')
    };
  }
  if (p < 64) {
    return {
      stageIdx: 10,
      phaseIdx: 2,
      short: isBasic ? 'Chegada ao Citoplasma' : (isEuk ? 'mRNP no Citoplasma' : 'Ponte Co-transcricional'),
      narration: isBasic
        ? (isEuk ? 'Etapa 10/16 (Citoplasma): O RNAm termina de cruzar o poro e se estende pronto para o ribossomo ler.' : 'Etapa 10/16 (Fábrica Rápida): O RNAm se posiciona diretamente na linha de montagem de proteínas.')
        : (isEuk
          ? 'Etapa 10/16 (Trânsito Citoplasmático): O mesmo mRNA maduro emerge do NPC e ocupa a pista de leitura 5\'→3\' do ribossomo 80S.'
          : 'Etapa 10/16 (Ponte 70S): A fita contínua de RNAm estende-se no citosol pronta para o polissomo 70S.')
    };
  }
  if (p < 70) {
    return {
      stageIdx: 11,
      phaseIdx: 3,
      short: isBasic ? 'Montagem do Ribossomo' : (isEuk ? 'Iniciação 40S + 60S' : 'Iniciação Polissomo 70S'),
      narration: isBasic
        ? 'Etapa 11/16 (Iniciação): As duas partes do ribossomo se fecham sobre o códon de início AUG do RNAm.'
        : (isEuk
          ? 'Etapa 11/16 (Montagem 80S): Subunidades 40S e 60S acoplam-se sobre o códon AUG do mRNA que acabou de chegar ao citoplasma.'
          : 'Etapa 11/16 (Polissomo 70S): Subunidades 30S e 50S montam múltiplos ribossomos em fila a partir de fMet sobre o mesmo RNAm.')
    };
  }
  if (p < 76) {
    return {
      stageIdx: 12,
      phaseIdx: 3,
      short: isBasic ? 'Chegada do tRNA' : (isEuk ? 'Decodificação Sítio A' : 'Decodificação 70S (Sítio A)'),
      narration: isBasic
        ? 'Etapa 12/16 (Decodificação): Um tRNA chega trazendo o aminoácido certo e encaixa seu anticódon na trinca.'
        : (isEuk
          ? 'Etapa 12/16 (Decodificação · Sítio A): Aminoacil-tRNAs entram pela direita pareando anticódons 3\'←5\' aos códons 5\'→3\' no sítio A.'
          : 'Etapa 12/16 (Decodificação · 70S): Aminoacil-tRNAs guiados por EF-Tu pareiam anticódons no sítio A em paralelo no polissomo.')
    };
  }
  if (p < 80) {
    return {
      stageIdx: 13,
      phaseIdx: 3,
      short: isBasic ? 'Cadeia Crescendo' : (isEuk ? 'Catálise PTC (28S rRNA)' : 'Catálise PTC (23S rRNA)'),
      narration: isBasic
        ? 'Etapa 13/16 (Ligação Peptídica): Os aminoácidos são unidos em fila e a cadeia cresce pelo túnel do ribossomo.'
        : (isEuk
          ? 'Etapa 13/16 (Catálise Peptídica): A ribozima 28S rRNA no PTC catalisa ligações peptídicas; a cadeia N→C emerge pelo túnel da 60S.'
          : 'Etapa 13/16 (Elongação 70S): A ribozima 23S rRNA alonga simultaneamente múltiplas cadeias fMet→N→C no polissomo.')
    };
  }
  if (p < 84) {
    return {
      stageIdx: 14,
      phaseIdx: 3,
      short: isBasic ? 'Avanço & Saída E' : (isEuk ? 'Translocação & Sítio E' : 'Translocação 70S (EF-G)'),
      narration: isBasic
        ? 'Etapa 14/16 (Avanço): O ribossomo desliza para o próximo códon e libera o tRNA já vazio pelo sítio E.'
        : (isEuk
          ? 'Etapa 14/16 (Translocação): O ribossomo 80S transloca 3 nt e ejeta o tRNA descarregado pelo sítio E rumo ao citosol.'
          : 'Etapa 14/16 (Translocação · EF-G): Os ribossomos 70S translocam em fila, ejetando tRNAs vazios pelo sítio E.')
    };
  }
  if (p < 92) {
    return {
      stageIdx: 15,
      phaseIdx: 4,
      short: isBasic ? 'Dobra 2ª e 3ª' : 'Dobramento 2ª/3ª (Anfinsen)',
      narration: isBasic
        ? 'Etapa 15/16 (Dobramento): A fila de aminoácidos se enrola em espirais e se compacta na forma 3D.'
        : `Etapa 15/16 (Enovelamento 2ª→3ª): Cadeia assume ${ss.pctAlpha}% α-hélice / ${ss.pctBeta}% folha-β, oculta o núcleo hidrofóbico e forma pontes S–S.`
    };
  }
  return {
    stageIdx: 16,
    phaseIdx: 4,
    short: isBasic ? 'Proteína 3D Ativa' : 'Complexo 4ª Funcional',
    narration: isBasic
      ? 'Etapa 16/16 (Proteína Pronta): As subunidades chegam e se encaixam formando a proteína funcional completa.'
      : (isEuk
        ? 'Etapa 16/16 (Estrutura Quaternária): Subunidades 3D acoplam-se no complexo ativo (ex.: HbA α₂β₂ com Heme Fe²⁺ ou fenótipo variante).'
        : 'Etapa 16/16 (Chaperoninas & 4ª): Trigger Factor e GroEL/GroES finalizam o dobramento 3D e a montagem oligomérica no citosol.')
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

  const phaseStops = [0, 28, 56, 74, 94];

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
        `  <clipPath id="dg3d-fold-clip"><rect x="532" y="246" width="480" height="142" rx="12"/></clipPath>`,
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
        `<g id="dg-npc" data-layer="npc"></g>`,
        `<g id="dg-ribo" data-layer="ribo"></g>`,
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
    statusEl?.setAttribute('aria-live', 'polite');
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
    const rawWinStart = fullMutIdx >= 9 ? Math.max(0, Math.min(fullDna.length - 11, fullMutIdx - 5)) : 0;
    const winStart = Math.floor(rawWinStart / 3) * 3;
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
    const codonStart = Math.floor(winStart / 3);
    const residues = model.residues.slice(codonStart, codonStart + 10);

    let fullMutAaIdx = -1;
    if (wildProt.length && model.residues.length) {
      for (let i = 0; i < model.residues.length; i++) {
        if (wildProt[i]?.aa && wildProt[i].aa !== model.residues[i].aa) { fullMutAaIdx = i; break; }
      }
    } else if (fullMutIdx >= 0) {
      fullMutAaIdx = Math.floor(fullMutIdx / 3);
    }
    const mutAaIdx = fullMutAaIdx >= codonStart && fullMutAaIdx < codonStart + residues.length
      ? (fullMutAaIdx - codonStart)
      : (fullMutAaIdx >= 0 && fullMutAaIdx < residues.length ? fullMutAaIdx : -1);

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
    if (scrubberLabel) scrubberLabel.textContent = `Fluxo: ${Math.round(p)}% · Etapa ${sub.stageIdx}/16 · ${sub.short}`;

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

    const nowTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const skipSvgFrame = st.playing && dogmaViewMode === 'both' && (nowTs - lastSvgPlayTs) < 33;
    if (!skipSvgFrame) {
      if (st.playing && dogmaViewMode === 'both') lastSvgPlayTs = nowTs;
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
    }

    if (!st.camTween) {
      applyViewBox(getTargetBox());
    }
    syncCamButton();
    if (is3dVisible(dogmaViewMode)) {
      renderDogma3d({
        dna, mrna, residues, ss, mutIdx, mutAaIdx, progress: p, phaseIdx, isEuk, showRt: st.showRt,
        isSickle: Boolean(model.isSickleMode),
        quaternaryKind: model.quaternaryKind || 'dimer'
      });
    }
  };

  let lastSvgPlayTs = 0;

  const dogmaView3dBtn = document.getElementById('dogma-view-3d-btn');
  const dogmaStage3dEl = document.getElementById('dogma-stage-3d');
  const dogmaDualPair = wrapDualStagePair(svgEl, dogmaStage3dEl);
  let dogmaViewSwitch = null;
  let dogmaViewMode = '2d';
  let dogmaAutoSpin3d = false;
  let dogmaLabelsVisible = true;
  let dogmaLastPhaseIdx = -1;
  let dogmaLastTopoKey = '';
  let dogmaShell3d = null;
  let dogmaStage3d = null;
  let dogmaThreeMods = null;
  let dogmaMatBank = null;

  const disposeDogma3d = () => {
    dogmaMatBank?.dispose?.();
    dogmaMatBank = null;
    dogmaStage3d?.dispose?.();
    dogmaStage3d = null;
    dogmaLastPhaseIdx = -1;
    dogmaLastTopoKey = '';
    if (dogmaShell3d?.tooltipEl) dogmaShell3d.tooltipEl.hidden = true;
  };

  const renderDogma3d = (payload) => {
    if (!is3dVisible(dogmaViewMode) || !dogmaStage3d || !dogmaThreeMods) return;
    const { THREE, createMolMaterialBank, readThemePalette3d, readDetailLevel3d, buildDogma3dScene, getDogma3dTopologyKey, updateDogma3dState, getDogma3dCameraTarget } = dogmaThreeMods;
    if (!dogmaMatBank) {
      dogmaMatBank = createMolMaterialBank(THREE, readThemePalette3d());
      dogmaMatBank.setClipPlane?.(dogmaStage3d.getCutawayPlane?.());
    }
    const detailLevel = readDetailLevel3d();
    const fullPayload = { ...payload, detailLevel };
    const topoKey = getDogma3dTopologyKey ? getDogma3dTopologyKey(fullPayload) : '';
    const curGrp = dogmaStage3d.getSceneGroup?.();
    if (curGrp && updateDogma3dState && topoKey && topoKey === dogmaLastTopoKey) {
      updateDogma3dState(curGrp, fullPayload, THREE, dogmaMatBank);
      dogmaStage3d.refreshAnnotations?.(detailLevel);
    } else {
      dogmaLastTopoKey = topoKey;
      const grp = buildDogma3dScene(THREE, fullPayload, dogmaMatBank);
      dogmaStage3d.setSceneGroup(grp, { fit: 'initial', detailLevel });
      dogmaStage3d.setAutoSpin(dogmaAutoSpin3d);
    }
    if (getDogma3dCameraTarget && Number.isFinite(payload?.phaseIdx)) {
      if (st.camMode === 'follow' && dogmaLastPhaseIdx !== -1 && payload.phaseIdx !== dogmaLastPhaseIdx) {
        const tx = getDogma3dCameraTarget(payload.phaseIdx);
        if (Number.isFinite(tx)) dogmaStage3d.focusOn({ target: [tx, 0.15, 0], radius: 10.6 });
      }
      dogmaLastPhaseIdx = payload.phaseIdx;
    }
  };

  let dogmaEnsureToken = 0;
  const ensureDogmaStageAndRender = async () => {
    if (!dogmaStage3dEl) return;
    const token = ++dogmaEnsureToken;
    try {
      if (!dogmaThreeMods) {
        const [stageMod, matMod, dgMod] = await Promise.all([
          import('./three/mol_stage_3d.js'),
          import('./three/mol_materials_3d.js'),
          import('./three/scene_dogma_3d.js')
        ]);
        if (token !== dogmaEnsureToken || !is3dVisible(dogmaViewMode)) return;
        dogmaThreeMods = {
          THREE: stageMod.THREE,
          createMolStage3d: stageMod.createMolStage3d,
          ensureStage3dShell: stageMod.ensureStage3dShell,
          createMolMaterialBank: matMod.createMolMaterialBank,
          readThemePalette3d: matMod.readThemePalette3d,
          readDetailLevel3d: matMod.readDetailLevel3d,
          buildDogma3dScene: dgMod.buildDogma3dScene,
          getDogma3dTopologyKey: dgMod.getDogma3dTopologyKey,
          updateDogma3dState: dgMod.updateDogma3dState,
          updateDogma3dFrame: dgMod.updateDogma3dFrame,
          getDogma3dCameraTarget: dgMod.getDogma3dCameraTarget
        };
      }
      if (!dogmaShell3d) {
        dogmaShell3d = dogmaThreeMods.ensureStage3dShell(dogmaStage3dEl, {
          prefix: 'dogma',
          ariaLabel: 'Palco 3D interativo do Dogma Central — arraste para girar ou use as setas do teclado'
        });
        dogmaShell3d.labelsBtn?.addEventListener('click', () => {
          dogmaLabelsVisible = !dogmaLabelsVisible;
          dogmaShell3d.labelsBtn.classList.toggle('active', dogmaLabelsVisible);
          dogmaShell3d.labelsBtn.setAttribute('aria-pressed', String(dogmaLabelsVisible));
          dogmaStage3d?.setLabelsVisible(dogmaLabelsVisible);
        });
        dogmaShell3d.cutBtn?.addEventListener('click', () => {
          dogmaStage3d?.setCutaway(!dogmaStage3d.isCutaway());
        });
        dogmaShell3d.spinBtn?.addEventListener('click', () => {
          dogmaAutoSpin3d = !dogmaAutoSpin3d;
          dogmaShell3d.spinBtn.classList.toggle('active', dogmaAutoSpin3d);
          dogmaShell3d.spinBtn.setAttribute('aria-pressed', String(dogmaAutoSpin3d));
          dogmaStage3d?.setAutoSpin(dogmaAutoSpin3d);
        });
        dogmaShell3d.resetBtn?.addEventListener('click', () => dogmaStage3d?.resetCamera());
      }
      if (!dogmaStage3d) {
        dogmaStage3d = dogmaThreeMods.createMolStage3d(dogmaShell3d.canvasEl, {
          overlayHost: dogmaStage3dEl,
          prefix: 'dogma',
          onLabelsChange: (vis) => {
            dogmaLabelsVisible = Boolean(vis);
            dogmaShell3d?.labelsBtn?.classList.toggle('active', dogmaLabelsVisible);
            dogmaShell3d?.labelsBtn?.setAttribute('aria-pressed', String(dogmaLabelsVisible));
          },
          onThemeOrLevelChange: () => {
            dogmaMatBank?.dispose?.();
            dogmaMatBank = null;
            dogmaLastTopoKey = '';
            renderScene();
          },
          onPick: (meta) => {
            if (Number.isInteger(meta?.phase)) {
              const stops = [8, 34, 58, 74, 94];
              animateTransition({ targetP: stops[meta.phase] ?? 0, dur: 320 });
            } else if (meta?.title || meta?.body || meta?.label) {
              dogmaStage3d?.showInspector?.({ title: meta.title || meta.label || '', subtitle: meta.subtitle || '', body: meta.body || '' });
            }
          },
          onFocusPresetCustom: (preset) => {
            if (Number.isFinite(preset?.dogmaProgress)) {
              animateTransition({ targetP: preset.dogmaProgress, dur: 360 });
              dogmaStage3d?.focusOn({ target: preset.target, radius: preset.radius });
              return true;
            }
            return false;
          },
          onHover: (meta, cx, cy) => {
            const tip = dogmaShell3d?.tooltipEl;
            if (!tip) return;
            if (!meta?.label) { tip.hidden = true; return; }
            if (tip.dataset.lastRaw !== meta.label) {
              tip.dataset.lastRaw = meta.label;
              tip.textContent = meta.label;
              translateElementIfNeeded(tip);
            }
            const rect = dogmaStage3dEl.getBoundingClientRect();
            tip.style.left = `${Math.max(8, Math.min(rect.width - 180, cx - rect.left + 12))}px`;
            tip.style.top = `${Math.max(8, cy - rect.top - 28)}px`;
            tip.hidden = false;
          },
          onFallback: () => {
            setDogmaViewMode('2d', { persist: false, animate: false });
            if (statusEl) statusEl.textContent = 'WebGL indisponível neste dispositivo — exibindo modo 2D vetorial.';
          },
          onFrame: (grp, dt, now) => dogmaThreeMods.updateDogma3dFrame(grp, dt, now)
        });
      }
      if (!dogmaStage3d) return;
      dogmaStage3d.resume();
      dogmaStage3d.resize();
      renderScene();
    } catch {
      setDogmaViewMode('2d', { persist: false, animate: false });
      if (statusEl) statusEl.textContent = 'WebGL indisponível neste dispositivo — exibindo modo 2D vetorial.';
    }
  };

  const setDogmaViewMode = async (mode, { persist = false, animate = true } = {}) => {
    const prevMode = dogmaViewMode;
    dogmaViewMode = normalizeViewMode(mode);
    dogmaViewSwitch?.sync(dogmaViewMode);
    if (persist) setGlobalViewMode(dogmaViewMode, { sourceId: 'dogma-studio' });
    if (!dogmaDualPair) return;
    applyDualStageMode(dogmaDualPair, prevMode, dogmaViewMode, {
      animate,
      onBeforeShow3d: ensureDogmaStageAndRender,
      onMorph3dFrom2d: () => dogmaStage3d?.playMorphFrom2d?.(),
      onMorph3dTo2d: () => dogmaStage3d?.playMorphTo2d?.(),
      onAfterHide3d: () => {
        dogmaStage3d?.pause();
        if (dogmaShell3d?.tooltipEl) dogmaShell3d.tooltipEl.hidden = true;
      },
      onResize3d: () => dogmaStage3d?.resize?.()
    });
  };

  dogmaViewSwitch = mountViewModeSwitch(dogmaView3dBtn, {
    initialMode: getGlobalViewMode(),
    onSelect: (m) => { setDogmaViewMode(m, { persist: true, animate: true }); }
  });
  subscribeGlobalViewMode(({ mode: gMode, sourceId }) => {
    if (sourceId === 'dogma-studio') return;
    dogmaViewSwitch?.sync(gMode);
    if (isElementEffectivelyVisible(dogmaDualPair?.wrap || dogmaStage3dEl)) {
      setDogmaViewMode(gMode, { persist: false, animate: true });
    }
  });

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
    statusEl?.setAttribute('aria-live', 'off');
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
    const totalMs = 30000 / speedMult;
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
      if (is3dVisible(dogmaViewMode)) dogmaStage3d?.resetCamera?.(false);
      if (!st.playing) animateTransition({ targetP: st.progress, targetBox: OVERVIEW_BOX, dur: 380 });
      return;
    }
    st.camMode = st.camMode === 'overview' ? 'follow' : 'overview';
    syncCamButton();
    if (is3dVisible(dogmaViewMode)) {
      if (st.camMode === 'overview') dogmaStage3d?.resetCamera?.(false);
      else dogmaStage3d?.focusOn?.({ target: [0, 0.15, 0], radius: 9.8 });
    }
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
      const targetP = findNextSubStop(st.progress, -1);
      animateTransition({ targetP, dur: 320 });
    },
    onStepNext: () => {
      const targetP = findNextSubStop(st.progress, 1);
      if (targetP >= 90) notifyMissionDone('dogma_flow');
      animateTransition({ targetP, dur: 320 });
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
    const targetP = findNextSubStop(st.progress, -1);
    animateTransition({ targetP, dur: 320 });
  });
  nextBtn?.addEventListener('click', () => {
    const targetP = findNextSubStop(st.progress, 1);
    if (targetP >= 90) notifyMissionDone('dogma_flow');
    animateTransition({ targetP, dur: 320 });
  });
  document.getElementById('dogma-export-png-btn')?.addEventListener('click', () => {
    if (is3dVisible(dogmaViewMode) && dogmaStage3d) {
      dogmaStage3d.exportPng('dogma-central-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Dogma Central 3D (WebGL)');
      return;
    }
    exportSvgAsPng(svgEl, 'dogma-central-proteinsynthesis.png', { scale: 2, withBg: true, caption: 'ProteinSynthesis 3.0 · Dogma Central Contínuo' });
  });
  document.getElementById('dogma-export-svg-btn')?.addEventListener('click', () => {
    exportSvgAsFile(svgEl, 'dogma-central-proteinsynthesis.svg', { withBg: true, caption: 'ProteinSynthesis 3.0 · Dogma Central Contínuo' });
  });
  resetBtn?.addEventListener('click', () => {
    st.zoomedPhase = null;
    syncCamButton();
    if (is3dVisible(dogmaViewMode)) dogmaStage3d?.resetCamera?.(false);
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
  if (isElementEffectivelyVisible(dogmaDualPair?.wrap || dogmaStage3dEl) && getGlobalViewMode() !== '2d') {
    setDogmaViewMode(getGlobalViewMode(), { persist: false, animate: false });
  }

  return {
    refresh: () => {
      renderScene();
      if (isElementEffectivelyVisible(dogmaDualPair?.wrap || dogmaStage3dEl)) {
        const gm = getGlobalViewMode();
        if (gm !== dogmaViewMode) setDogmaViewMode(gm, { persist: false, animate: false });
      }
    },
    pause: () => { stopPlay(); dogmaStage3d?.pause(); cancelAllTts(); },
    purgeStage: () => {
      dogmaEnsureToken++;
      cancelDualStageMorph(dogmaDualPair);
      stopPlay();
      disposeDogma3d();
      setDogmaViewMode('2d', { persist: false, animate: false });
      dogmaViewSwitch?.sync(getGlobalViewMode());
      cancelAllTts();
      dgPool?.clear();
      modelMemo.invalidate();
    }
  };
}
