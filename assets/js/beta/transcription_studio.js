/**
 * assets/js/beta/transcription_studio.js
 * Estúdio de Transcrição & Splicing 2.0 (nível cinético e 3D da Replicação):
 * - Animação contínua rAF 60fps entre todas as etapas (com fallback prefers-reduced-motion)
 * - Dupla-hélice B-DNA 3D real (sulco maior/menor, profundidade e contas de fosfato ancoradas)
 * - Bolha de transcrição deslizante (~12 pb) com bases chave-fechadura reais, híbrido RNA:DNA (~8–9 pb) e pontes de H
 * - Cinética de entrada rNTP -> ejeção PPi no sítio ativo da RNA Pol II (+ TFIIH/CTD-P) ou RNA Pol (+ dissociação de σ⁷⁰)
 * - Processamento animado: Cap 5' (m⁷G), Spliceossomo (U1–U6) sobre GU·A·AG, ataque 2'-OH formando laço Lariat,
 *   aproximação física/ligação dos éxons (incl. Splicing Alternativo) e Cauda Poli-A / Grampo Terminador GC+UUUUU.
 */

import { hydrateIcons } from './icons.js';
import {
  TX_MODELS,
  TX_CHECKPOINTS,
  getCheckpointsForLayer,
  buildPreMrnaModel,
  buildTxPopoverInfo
} from './dogma_engine.js';
import { translateRna } from './bio.js';
import { createStudioTransport } from './studio_transport.js';
import { notifyMissionDone } from './workbench/missions_engine.js';
import { getPref } from './store.js';
import { isReducedMotion, shuffleCheckpointOptions } from './core/dom_utils.js';
import { getGlobalViewMode, mountViewModeSwitch } from './core/view_mode_3d.js';
import { exportSvgAsPng, exportSvgAsFile } from './core/svg_export.js';
import { createTranscriptionRenderer } from './transcription_renderer.js';

export function initTranscriptionController({ getDna, onLoadDemo, onOpenRibosome, onOpenNmd, bindOpenBtn = true }) {
  const dialog = document.getElementById('transcription-dialog');
  const openBtn = document.getElementById('wb-transcription-btn');
  if (!dialog || !openBtn) return;

  const emptyBox = document.getElementById('tx-empty-box');
  const demoBtn = document.getElementById('tx-load-demo-btn');
  const stage = document.getElementById('tx-stage');
  const kickerEl = document.getElementById('tx-kicker');
  const orgEukBtn = document.getElementById('tx-org-euk');
  const orgProkBtn = document.getElementById('tx-org-prok');
  const altWrap = document.getElementById('tx-alt-splice-wrap');
  const altToggle = document.getElementById('tx-alt-splice-toggle');
  const surgeonWrap = document.getElementById('tx-surgeon-wrap');
  const surgeonToggle = document.getElementById('tx-surgeon-toggle');
  const surgeonBar = document.getElementById('tx-surgeon-bar');
  const hudPhaseEl = document.getElementById('tx-hud-phase');
  const hudLenEl = document.getElementById('tx-hud-rna-len');
  const hudIsoEl = document.getElementById('tx-hud-isoform');
  const svgWrap = document.getElementById('tx-svg-wrap');
  const svgEl = document.getElementById('tx-scene-svg');
  const popEl = document.getElementById('tx-mol-popover');
  const popTitleEl = document.getElementById('tx-pop-title');
  const popDirEl = document.getElementById('tx-pop-dir');
  const popBodyEl = document.getElementById('tx-pop-body');
  const popCloseBtn = document.getElementById('tx-pop-close');
  const matureStrip = document.getElementById('tx-mature-strip');
  const isoformPreviewEl = document.getElementById('tx-isoform-preview');
  const openRiboBtn = document.getElementById('tx-open-ribo-btn');
  const openNmdBtn = document.getElementById('tx-open-nmd-btn');
  const statusEl = document.getElementById('tx-status');
  const scrubber = document.getElementById('tx-scrubber');
  const scrubberLabel = document.getElementById('tx-scrubber-label');
  const playBtn = document.getElementById('tx-play-btn');
  const backBtn = document.getElementById('tx-back-btn');
  const stepBtn = document.getElementById('tx-step-btn');
  const resetBtn = document.getElementById('tx-reset-btn');
  const challengeBtn = document.getElementById('tx-challenge-btn');
  const cpCard = document.getElementById('tx-cp-card');
  const cpCloseBtn = document.getElementById('tx-cp-close');
  const cpQEl = document.getElementById('tx-cp-q');
  const cpOptsEl = document.getElementById('tx-cp-opts');
  const cpFbEl = document.getElementById('tx-cp-fb');
  const speedSel = document.getElementById('tx-speed');
  const closeBtn = document.getElementById('tx-close-btn');

  const tx = {
    org: 'euk',
    altSplice: false,
    surgeonMode: false,
    step: 0,
    animStep: 0,
    playing: false,
    timer: 0,
    rafId: 0,
    cpIdx: 0,
    cpHits: 0,
    cpTotal: 0,
    model: null
  };

  const getOrgMeta = () => TX_MODELS[tx.org] || TX_MODELS.euk;

  const clearTimers = () => {
    if (tx.timer) {
      clearTimeout(tx.timer);
      tx.timer = 0;
    }
    if (tx.rafId) {
      cancelAnimationFrame(tx.rafId);
      tx.rafId = 0;
    }
  };

  const setPlayUI = (playing) => {
    tx.playing = playing;
    if (!playBtn) return;
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.setAttribute('aria-label', playing ? 'Pausar' : 'Reproduzir');
    playBtn.title = playing ? 'Pausar (Espaço)' : 'Reproduzir (Espaço)';
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i>'
      : '<i class="fas fa-play" aria-hidden="true"></i>';
    hydrateIcons(playBtn);
  };

  const closePopover = () => {
    if (popEl) popEl.hidden = true;
  };

  const openPopover = (kind) => {
    if (!popEl) return;
    const info = buildTxPopoverInfo(kind, tx.org, { altSplice: tx.altSplice });
    if (popTitleEl) popTitleEl.textContent = info.title;
    if (popDirEl) popDirEl.textContent = info.dir;
    if (popBodyEl) popBodyEl.textContent = info.body;
    popEl.hidden = false;
  };

  const syncOrgUI = () => {
    const meta = getOrgMeta();
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    if (kickerEl) {
      kickerEl.textContent = isBasic
        ? 'Transcrição · Cópia do DNA em RNA mensageiro (RNAm) + Splicing'
        : meta.kicker;
    }
    if (orgEukBtn) {
      orgEukBtn.classList.toggle('active', tx.org === 'euk');
      orgEukBtn.setAttribute('aria-pressed', String(tx.org === 'euk'));
    }
    if (orgProkBtn) {
      orgProkBtn.classList.toggle('active', tx.org === 'prok');
      orgProkBtn.setAttribute('aria-pressed', String(tx.org === 'prok'));
    }
    if (altWrap) altWrap.hidden = tx.org !== 'euk';
    if (openNmdBtn) openNmdBtn.hidden = tx.org !== 'euk';
    if (surgeonWrap) surgeonWrap.hidden = tx.org !== 'euk';
  };

  const describeStep = (step, m) => {
    const ph = m.phases;
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    if (step === ph.promoter) {
      return {
        badge: isBasic ? 'Início (Promotor)' : 'Promotor (Complexo Fechado)',
        text: isBasic
          ? 'A enzima RNA Polimerase encaixa no início do gene (promotor), preparando-se para abrir o DNA e copiar a receita.'
          : (tx.org === 'euk'
            ? 'TFIID/TBP reconhece a TATA Box (-30) e posiciona a RNA Pol II + TFIIH sobre o sítio +1; a dupla-hélice B-DNA ainda está intacta.'
            : 'A subunidade σ⁷⁰ reconhece os boxes -35 (TTGACA) e -10 (TATAAT / Pribnow), ancorando a RNA Polimerase no sítio +1.')
      };
    }
    if (tx.org === 'euk' && step === ph.cap5) {
      return {
        badge: isBasic ? "Proteção Cap 5'" : "Elongação + Cap 5' (Co-transcricional)",
        text: isBasic
          ? "Um 'capacete' protetor (Cap 5') é colocado na ponta inicial do RNA para protegê-lo até chegar ao ribossomo."
          : "Enquanto a RNA Pol II ainda alonga o transcrito, a enzima capeadora adiciona o Cap 5' (7-metilguanosina em ligação 5'–5') à ponta emergente para protegê-la e recrutar o ribossomo 40S."
      };
    }
    if (step >= ph.elongStart && step <= ph.elongEnd) {
      const pct = Math.round((step / m.txSteps) * 100);
      const ntDone = Math.min(m.rawRna.length, Math.max(1, Math.round((step / m.txSteps) * m.rawRna.length)));
      return {
        badge: isBasic ? `Copiando RNA (${pct}%)` : `Elongação (${pct}%)`,
        text: isBasic
          ? `A RNA Polimerase lê a fita molde do DNA e monta a fita simples de RNA mensageiro (${ntDone}/${m.rawRna.length} bases, trocando T por U).`
          : (tx.org === 'euk'
            ? `P-TEFb (CDK9) fosforila CTD-Ser2P (após Ser5P por TFIIH na iniciação); RNA Pol II desliza 3'→5' no molde abrindo bolha (~12 pb), mantendo híbrido RNA:DNA (~8 pb) com entrada de rNTP→PPi (${ntDone}/${m.rawRna.length} nt) e re-enrolando o DNA atrás.`
            : `Fator σ⁷⁰ dissocia-se após o escape do promotor; RNA Pol polimeriza rNTP→PPi (5'→3': ${ntDone}/${m.rawRna.length} nt) mantendo híbrido RNA:DNA dentro da bolha e re-enrolando o DNA atrás.`)
      };
    }
    if (tx.org === 'euk') {
      if (step === ph.spliceInit) {
        return {
          badge: isBasic ? 'Preparando Splicing' : 'Reconhecimento U1 · U2 · U2AF',
          text: isBasic
            ? (tx.altSplice
              ? 'O Spliceossomo marca os íntrons e também o Éxon 2 para serem removidos (splicing alternativo — gera outra versão da proteína).'
              : 'As peças do Spliceossomo identificam exatamente onde cada íntron começa e termina para fazer o corte.')
            : (tx.altSplice
              ? "Passo 1/2 do Splicing: snRNP U1 liga-se ao doador 5'-GU e snRNP U2 + U2AF marcam o ponto de ramificação A e AG-3' — reguladores pulam o Éxon 2."
              : "Passo 1/2 do Splicing: snRNP U1 ancora no doador 5'-GU, snRNP U2 expõe a Adenina (A · 2'-OH) de ramificação e U2AF marca o aceptor AG-3'.")
        };
      }
      if (step === ph.spliceAttack) {
        return {
          badge: isBasic ? 'Dobramento do Íntron' : "Ataque 2'-OH + U2/U6 · U5",
          text: isBasic
            ? 'O íntron se dobra aproximando suas pontas para ser cortado fora sem desperdiçar os éxons vizinhos.'
            : "Passo 2/2 do Splicing: após dissociação de U1 e U4, a ribozima catalítica U2/U6 (+ U5) aproxima o íntron e o grupo 2'-OH da Adenina ataca 5'-GU, fechando a ligação 2'–5' do Laço Lariat."
        };
      }
      if (step === ph.spliceLariat) {
        return {
          badge: isBasic ? 'Corte dos Íntrons (Splicing)' : 'Excisão Lariat & Ligação de Éxons',
          text: isBasic
            ? (tx.altSplice
              ? 'Os íntrons e o Éxon 2 são cortados em laço, e os Éxons 1 e 3 são colados juntos formando uma receita alternativa!'
              : 'Os íntrons são cortados em formato de laço e os éxons (partes úteis) são colados em sequência contínua!')
            : (tx.altSplice
              ? "3'-OH do Éxon 1 ataca o aceptor AG-3': Laço Lariat (Íntrons + Éxon 2) é excisado e os Éxons 1 e 3 se ligam em mRNA alternativo contínuo ✓."
              : "3'-OH do Éxon a montante ataca AG-3': os Laços Lariat (2'-5') são excisados e os Éxons 1, 2 e 3 são ligados covalentemente sem erro de quadro ✓.")
        };
      }
      if (step === ph.polyA) {
        return {
          badge: isBasic ? 'Cauda Poli-A (Proteção)' : 'Clivagem + Cauda Poli-A',
          text: isBasic
            ? "Uma longa cauda de Adeninas (Poli-A) é adicionada ao final do RNAm para protegê-lo na viagem do núcleo ao citoplasma."
            : "CPSF cliva o pré-RNAm após 5'-AAUAAA-3' e a Poli-A Polimerase (PAP) adiciona esferas de adenina (+AAA...3') garantindo estabilidade e exportação pelo poro nuclear."
        };
      }
      return {
        badge: isBasic ? 'RNAm Maduro (Pronto!)' : 'RNAm Maduro (Pronto p/ Tradução)',
        text: isBasic
          ? `Pronto! O RNA mensageiro maduro (${m.matureMrna.length} bases) já pode sair do núcleo e ir para o Ribossomo montar a proteína.`
          : (tx.altSplice
            ? `Maturação concluída (Isoforma Alternativa Éxons 1–3, ${m.matureMrna.length} nt): Cap 5' + Éxons 1+3 + Cauda Poli-A prontos para exportação e Tradução 80S.`
            : `Maturação concluída (Isoforma Canônica Éxons 1–2–3, ${m.matureMrna.length} nt): Cap 5' + Éxons 1–2–3 + Cauda Poli-A prontos para o Ribossomo 80S.`)
      };
    }
    if (step === ph.terminator) {
      return {
        badge: isBasic ? 'Fim da Transcrição' : 'Terminador em Grampo',
        text: isBasic
          ? 'O RNA forma um grampo no final do gene, sinalizando para a RNA Polimerase soltar a nova fita.'
          : "Região rica em GC dobra-se em grampo (hairpin) estável pausando a RNA Polimerase; o pareamento fraco rU:dA libera o RNAm imediatamente."
      };
    }
    return {
      badge: 'RNAm Procariótico Pronto',
      text: isBasic
        ? `Transcrição concluída (${m.matureMrna.length} bases): em bactérias não há íntrons, então o ribossomo já começa a traduzir!`
        : `Transcrição concluída (${m.matureMrna.length} nt, sem íntrons/splicing): em bactérias, o ribossomo 70S acopla-se imediatamente para traduzir!`
    };
  };

  const renderMatureStrip = (step, m) => {
    if (!matureStrip) return;
    matureStrip.textContent = '';
    const ph = m.phases;
    const isEuk = tx.org === 'euk';
    const hasCap = isEuk && step >= ph.cap5;
    const spliced = isEuk && step >= ph.spliceLariat;
    const hasPolyA = isEuk && step >= ph.polyA;
    const hasTerm = !isEuk && step >= ph.terminator;

    const addPill = (cls, text) => {
      const sp = document.createElement('span');
      sp.className = `tx-seg-pill ${cls}`;
      sp.textContent = text;
      matureStrip.appendChild(sp);
    };

    if (step === 0) {
      addPill('', 'Aguardando abertura da bolha de transcrição no promotor (+1)...');
      return;
    }
    if (hasCap) addPill('is-cap', "Cap 5' (m⁷G)");
    m.segments.forEach((seg) => {
      if (seg.kind === 'exon') {
        const excised = spliced && seg.skipped;
        addPill(
          `is-exon${excised ? ' is-excised' : ''}`,
          `${seg.label} (${seg.seq.length} nt)${seg.skipped ? (spliced ? ' · pulado' : ' · alvo skipping') : ''}`
        );
      } else {
        addPill(
          `is-intron${spliced ? ' is-excised' : ''}`,
          `${seg.label} [GU·A·AG]${spliced ? ' · Lariat ✕' : ''}`
        );
      }
    });
    if (hasPolyA) addPill('is-polya', "+AAAAAAAAAA-3' (Poli-A)");
    if (hasTerm) addPill('is-term', "Grampo GC + UUUUU-3'");

    const getActiveCode = () => (document.getElementById('wb-genetic-code')?.value === 'mito_vert' ? 'mito_vert' : 'standard');
    const isBasicTx = document.body?.getAttribute('data-layer') === 'basic';
    if (isoformPreviewEl) {
      if (isEuk && m.exons.length >= 2 && !isBasicTx) {
        const activeCode = getActiveCode();
        const canonModel = tx.altSplice ? buildPreMrnaModel(getDna?.() || '', { org: 'euk', altSplice: false }) : m;
        const altModel = !tx.altSplice ? buildPreMrnaModel(getDna?.() || '', { org: 'euk', altSplice: true }) : m;
        const canonProt = translateRna(canonModel.matureMrna, { geneticCode: activeCode }).protein.map(p => p.aa).join('');
        const altProt = translateRna(altModel.matureMrna, { geneticCode: activeCode }).protein.map(p => p.aa).join('');
        const ex2 = canonModel.exons[1];
        const fsRisk = ex2 && (ex2.seq.length % 3 !== 0);
        const lostAa = Math.max(0, canonProt.length - altProt.length);
        const altNote = fsRisk
          ? `⚠ Éxon 2 (${ex2.seq.length} nt ≠ 3k) causa Frameshift / risco NMD`
          : `−${lostAa} aa (preserva quadro)`;
        isoformPreviewEl.textContent = `Proteína Canônica: ${canonProt.length} aa (${canonProt || '—'})  |  Sem Éxon 2: ${altProt.length} aa (${altProt || '—'} · ${altNote})`;
        isoformPreviewEl.classList.toggle('is-alt-active', Boolean(tx.altSplice));
        isoformPreviewEl.hidden = false;
      } else {
        isoformPreviewEl.hidden = true;
      }
    }
  };

  // Camadas <g> estáticas + gradientes 3D criados uma única vez (gerenciadas via svg_scene_pool)
  const txRenderer = createTranscriptionRenderer({ svgEl, tx, getOrgMeta });
  let tx3dCtrl = null;
  let onSurgeonExact = null;
  const getTx3dPayload = (animStep = tx.step, m = tx.model) => ({
    org: tx.org,
    step: animStep,
    txSteps: m?.txSteps || 6,
    totalSteps: m?.totalSteps || 10,
    phases: m?.phases || {},
    segments: m?.segments || [],
    altSplice: Boolean(tx.altSplice),
    dna: getDna?.() || '',
    rawRna: m?.rawRna || '',
    matureMrna: m?.matureMrna || '',
    surgeonMode: Boolean(tx.surgeonMode),
    rnaLen: m?.matureMrna?.length || 18
  });
  const ensureTx3dCtrl = async () => {
    if (tx3dCtrl) return tx3dCtrl;
    const [{ createToggleable3dController }, { createMolMaterialBank }, { buildTranscription3dScene, getTranscription3dTopologyKey, updateTranscription3dState, updateTranscription3dFrame }] = await Promise.all([
      import('./three/mol_stage_3d.js'),
      import('./three/mol_materials_3d.js'),
      import('./three/scene_transcription_3d.js')
    ]);
    tx3dCtrl = createToggleable3dController({
      viewBtn: document.getElementById('tx-view-3d-btn'),
      stage3dEl: document.getElementById('tx-stage-3d'),
      hideEl: svgEl,
      stackBoth: true,
      prefix: 'tx-3d',
      ariaLabel: 'Transcrição e Splicing 3D interativo (arraste para girar, rolagem para zoom)',
      statusEl,
      buildScene: buildTranscription3dScene,
      getTopologyKey: getTranscription3dTopologyKey,
      updateState: updateTranscription3dState,
      onFrame: updateTranscription3dFrame,
      onPick: (meta) => {
        if (meta?.kind === 'lariat' && tx.org === 'euk' && tx.model) {
          if (tx.surgeonMode && typeof onSurgeonExact === 'function') {
            onSurgeonExact();
            return;
          }
          if (tx.step < tx.model.phases.spliceLariat) {
            clearTimers();
            setPlayUI(false);
            animateToStep(tx.model.phases.spliceLariat, false);
            if (statusEl) statusEl.textContent = 'Splicing acionado manualmente! Spliceossomo catalítico excisa o íntron em Lariat e liga os éxons!';
            return;
          }
        }
        if (meta?.kind && typeof openPopover === 'function') openPopover(meta.kind);
        if (statusEl && meta?.label) statusEl.textContent = meta.label;
      },
      createMatBank: createMolMaterialBank
    });
    return tx3dCtrl;
  };
  const txViewSwitch = mountViewModeSwitch(document.getElementById('tx-view-3d-btn'), {
    initialMode: getGlobalViewMode(),
    onSelect: async (m) => {
      const ctrl = await ensureTx3dCtrl();
      ctrl?.setMode(m, getTx3dPayload(), { persist: true, animate: true });
    }
  });
  const renderTxSvg = (animStep, m) => {
    txRenderer.render(animStep, m);
    if (tx3dCtrl?.is3dActive()) tx3dCtrl.render(getTx3dPayload(animStep, m));
  };

  const syncHudAndMeta = (step, m) => {
    const info = describeStep(step, m);
    if (hudPhaseEl) hudPhaseEl.textContent = `Etapa: ${info.badge}`;
    if (hudLenEl) hudLenEl.textContent = `RNA Maduro: ${m.matureMrna.length} nt`;
    if (hudIsoEl) {
      hudIsoEl.textContent = tx.org === 'prok'
        ? 'Isoforma: Policistrônico / Sem Splicing'
        : (m.exons.length <= 1
          ? 'Isoforma: Éxon Único (< 9 nt)'
          : (tx.altSplice ? 'Isoforma: Alternativa (Éxons 1–3)' : 'Isoforma: Canônica (Éxons 1–2–3)'));
    }
    if (statusEl) statusEl.textContent = info.text;
    if (scrubber) {
      scrubber.max = String(m.totalSteps);
      scrubber.value = String(step);
    }
    if (scrubberLabel) scrubberLabel.textContent = `Etapa ${step} / ${m.totalSteps}`;
    if (backBtn) backBtn.disabled = step <= 0;
    if (step >= m.totalSteps && m.totalSteps > 0) notifyMissionDone('tx_splice');
    renderMatureStrip(step, m);
  };

  const animateToStep = (targetStep, instant = false) => {
    if (!tx.model || !tx.model.totalSteps) return;
    const m = tx.model;
    const clamped = Math.max(0, Math.min(m.totalSteps, targetStep));
    tx.step = clamped;
    syncHudAndMeta(clamped, m);

    if (instant || isReducedMotion() || Math.abs(tx.animStep - clamped) < 0.001) {
      if (tx.rafId) {
        cancelAnimationFrame(tx.rafId);
        tx.rafId = 0;
      }
      tx.animStep = clamped;
      renderTxSvg(clamped, m);
      return;
    }

    if (tx.rafId) cancelAnimationFrame(tx.rafId);
    const fromP = tx.animStep;
    const startT = performance.now();
    const dur = Math.min(620, Math.max(280, Number(speedSel?.value || 950) * 0.56));
    const tick = (now) => {
      const f = Math.min(1, (now - startT) / dur);
      const eased = f * f * (3 - 2 * f);
      tx.animStep = fromP + (clamped - fromP) * eased;
      renderTxSvg(tx.animStep, m);
      if (f < 1) {
        tx.rafId = requestAnimationFrame(tick);
      } else {
        tx.rafId = 0;
        tx.animStep = clamped;
        renderTxSvg(clamped, m);
      }
    };
    tx.rafId = requestAnimationFrame(tick);
  };

  const rebuildModel = (resetStep = true) => {
    const dna = getDna?.() || '';
    tx.model = buildPreMrnaModel(dna, { org: tx.org, altSplice: tx.altSplice });
    const hasDna = tx.model.totalSteps > 0;
    if (emptyBox) emptyBox.hidden = hasDna;
    if (stage) stage.hidden = !hasDna;
    syncOrgUI();
    if (!hasDna) return;
    if (resetStep) {
      tx.step = 0;
      tx.animStep = 0;
    }
    animateToStep(tx.step, true);
  };

  // Máquina de estados contínua em um único loop rAF (elimina dessincronia setTimeout × rAF)
  const scheduleNext = () => {
    if (!tx.playing || !tx.model) return;
    if (tx.step >= tx.model.totalSteps) {
      notifyMissionDone('tx_splice');
      setPlayUI(false);
      return;
    }
    if (tx.rafId) cancelAnimationFrame(tx.rafId);
    const reduce = isReducedMotion();
    let lastTs = performance.now();
    let lastSyncedInt = Math.floor(tx.animStep);
    const tickUnified = (now) => {
      if (!tx.playing || !tx.model) {
        tx.rafId = 0;
        return;
      }
      const m = tx.model;
      const msPerStep = Math.max(180, Number(speedSel?.value || 950));
      const dt = Math.min(80, Math.max(0, now - lastTs));
      lastTs = now;
      tx.animStep = Math.min(m.totalSteps, tx.animStep + (dt / msPerStep));
      const curInt = Math.floor(tx.animStep);
      if (curInt !== lastSyncedInt) {
        lastSyncedInt = curInt;
        tx.step = curInt;
        syncHudAndMeta(curInt, m);
      }
      renderTxSvg(reduce ? curInt : tx.animStep, m);
      if (tx.animStep >= m.totalSteps - 0.0001) {
        tx.animStep = m.totalSteps;
        tx.step = m.totalSteps;
        syncHudAndMeta(tx.step, m);
        renderTxSvg(tx.step, m);
        tx.rafId = 0;
        notifyMissionDone('tx_splice');
        setPlayUI(false);
      } else {
        tx.rafId = requestAnimationFrame(tickUnified);
      }
    };
    tx.rafId = requestAnimationFrame(tickUnified);
  };

  const openModal = () => {
    clearTimers();
    setPlayUI(false);
    closePopover();
    rebuildModel(true);
    renderSurgeonBar();
    if (!dialog.open) dialog.showModal();
    const gm = getGlobalViewMode();
    txViewSwitch?.sync(gm);
    if (tx.model && gm !== '2d') {
      ensureTx3dCtrl().then((c) => c?.syncWithGlobal(getTx3dPayload())).catch(() => {});
    }
  };

  if (bindOpenBtn) openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimers(); setPlayUI(false); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimers(); setPlayUI(false); tx3dCtrl?.dispose(); });
  popCloseBtn?.addEventListener('click', closePopover);

  demoBtn?.addEventListener('click', async () => {
    await onLoadDemo?.();
    openModal();
  });

  orgEukBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    tx.org = 'euk';
    closePopover();
    rebuildModel(true);
    renderSurgeonBar();
  });
  orgProkBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    tx.org = 'prok';
    closePopover();
    rebuildModel(true);
    renderSurgeonBar();
  });
  let surgeonFbEl = null;
  let surgeonOptsEl = null;

  const evaluateSurgeonCut = (cutId) => {
    if (!tx.surgeonMode || !tx.model) return;
    const btns = surgeonOptsEl ? [...surgeonOptsEl.querySelectorAll('button')] : [];
    const targetBtn = btns.find(b => b.dataset.spliceCut === cutId);
    if (cutId === 'exact') {
      targetBtn?.classList.add('is-correct');
      btns.forEach(b => { b.disabled = true; });
      if (surgeonFbEl) {
        surgeonFbEl.textContent = '✓ Corte cirúrgico perfeito em 5\'-GU ··· AG-3\'! Quadro de leitura preservado e laço Lariat removido.';
        surgeonFbEl.hidden = false;
      }
      notifyMissionDone('tx_splice');
      if (statusEl) statusEl.textContent = '✓ Cirurgião de Spliceossomo: fronteira GU–A–AG excisada com preservação do quadro de leitura!';
      animateToStep(tx.model.phases.spliceLariat, false);
    } else if (cutId === 'shift') {
      if (targetBtn) {
        targetBtn.classList.add('is-wrong');
        targetBtn.disabled = true;
      }
      const matureBase = tx.model.matureMrna || 'AUGGUGCACCUGACUCCUGAG';
      const ex1Len = Math.max(4, tx.model.segments?.find(s => s.kind === 'exon')?.seq?.length || 6);
      const cutAt = Math.min(matureBase.length - 1, ex1Len - 1);
      const shiftedRna = matureBase.slice(0, cutAt) + matureBase.slice(cutAt + 1);
      const activeCode = document.getElementById('wb-genetic-code')?.value === 'mito_vert' ? 'mito_vert' : 'standard';
      const isBasicTxCut = document.body?.getAttribute('data-layer') === 'basic';
      const trRes = translateRna(shiftedRna, { geneticCode: activeCode });
      const hasStop = (trRes?.codons || []).some(c => c.abbr === 'STOP');
      const fsProt = (trRes?.protein || []).slice(0, 6).map(a => a.abbr).join('–') || 'STOP';
      const stopSuffix = hasStop ? '–STOP prematuro' : ' (quadro alterado)';
      if (surgeonFbEl) {
        surgeonFbEl.textContent = isBasicTxCut
          ? `✗ Erro de corte (−1 nt · Deslocamento de leitura!): os blocos de 3 letras mudam → ${fsProt}${stopSuffix}!`
          : `✗ Erro de corte (−1 nt · Frameshift ao vivo!): leitura deslocada → ${fsProt}${stopSuffix}${hasStop ? ' (truncamento / NMD)' : ''}!`;
        surgeonFbEl.hidden = false;
      }
      const stripEl = document.getElementById('tx-mature-strip');
      if (stripEl) {
        stripEl.textContent = `⚠ FRAMESHIFT (−1 nt): 5'-${shiftedRna.slice(0, 18)}… → ${fsProt}${stopSuffix}!`;
      }
    } else {
      const isBasicTxRet = document.body?.getAttribute('data-layer') === 'basic';
      if (targetBtn) {
        targetBtn.classList.add('is-wrong');
        targetBtn.disabled = true;
      }
      if (surgeonFbEl) {
        surgeonFbEl.textContent = isBasicTxRet
          ? '✗ Retenção de íntron: deixa um trecho não codificante no RNAm maduro e gera uma proteína defeituosa!'
          : '✗ Retenção de íntron: insere sequência intrônica com códon de parada precoce e dispara degradação via NMD!';
        surgeonFbEl.hidden = false;
      }
      const stripEl = document.getElementById('tx-mature-strip');
      if (stripEl) {
        stripEl.textContent = isBasicTxRet
          ? '⚠ RETENÇÃO DE ÍNTRON 1: trecho intrônico mantido no RNAm maduro → leitura interrompida!'
          : '⚠ RETENÇÃO DE ÍNTRON 1: sequência intrônica mantida → STOP prematuro >55 nt antes da EJC (alvo NMD)!';
      }
    }
  };
  onSurgeonExact = () => evaluateSurgeonCut('exact');

  const renderSurgeonBar = () => {
    if (!surgeonBar) return;
    const active = Boolean(tx.surgeonMode && tx.org === 'euk' && tx.model && tx.model.exons.length >= 2);
    surgeonBar.hidden = !active;
    if (surgeonWrap) surgeonWrap.hidden = tx.org !== 'euk';
    if (!active) return;

    surgeonBar.textContent = '';
    const head = document.createElement('div');
    head.className = 'ribo-game-head';
    const prompt = document.createElement('strong');
    prompt.className = 'ribo-game-prompt';
    prompt.textContent = 'Cirurgião de Spliceossomo: clique no alvo de corte no SVG (ou escolha abaixo) para excisar o Íntron 1 sem frameshift:';
    head.appendChild(prompt);

    const opts = document.createElement('div');
    opts.className = 'ribo-game-opts';
    const fb = document.createElement('p');
    fb.className = 'ribo-game-fb';
    fb.hidden = true;
    surgeonOptsEl = opts;
    surgeonFbEl = fb;

    // Ordem embaralhada (evita resposta correta fixa no botão 0)
    const choices = [
      { id: 'shift', label: 'Cortar 1 base dentro do Éxon 1 (−1 nt)', ok: false },
      { id: 'exact', label: "Cortar fronteira exata 5'-GU ··· AG-3' (Íntron 1)", ok: true },
      { id: 'retain', label: 'Deixar Íntron 1 inteiro no RNAm maduro', ok: false }
    ];
    choices.forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beta-btn-secondary ribo-game-opt mono';
      btn.dataset.spliceCut = ch.id;
      btn.textContent = ch.label;
      btn.addEventListener('click', () => evaluateSurgeonCut(ch.id));
      opts.appendChild(btn);
    });
    surgeonBar.append(head, opts, fb);
  };

  altToggle?.addEventListener('change', () => {
    clearTimers();
    setPlayUI(false);
    tx.altSplice = Boolean(altToggle.checked);
    rebuildModel(false);
    renderSurgeonBar();
  });

  surgeonToggle?.addEventListener('change', () => {
    tx.surgeonMode = Boolean(surgeonToggle.checked);
    if (tx.surgeonMode && tx.org === 'euk' && tx.model && tx.step !== tx.model.phases.spliceInit) {
      clearTimers();
      setPlayUI(false);
      animateToStep(tx.model.phases.spliceInit, false);
    }
    renderSurgeonBar();
    if (!tx.surgeonMode && tx.model) renderMatureStrip(tx.step, tx.model);
  });

  const openTxCheckpoint = () => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const pool = getCheckpointsForLayer(TX_CHECKPOINTS, layer);
    const q = shuffleCheckpointOptions(pool[tx.cpIdx % pool.length]);
    tx.cpIdx++;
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
        tx.cpTotal++;
        if (hit) tx.cpHits++;
        cpOptsEl.querySelectorAll('button').forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.correct) b.classList.add('is-correct');
          else if (bi === i) b.classList.add('is-wrong');
        });
        cpFbEl.textContent = `${hit ? '✓ Correto!' : '✗ Revise:'} ${q.explain} (Acertos: ${tx.cpHits}/${tx.cpTotal})`;
        cpFbEl.hidden = false;
      });
      cpOptsEl.appendChild(btn);
    });
    cpCard.hidden = false;
  };
  challengeBtn?.addEventListener('click', openTxCheckpoint);
  cpCloseBtn?.addEventListener('click', () => { if (cpCard) cpCard.hidden = true; });

  openRiboBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    const matureMrna = tx.model?.matureMrna || '';
    const altLabel = tx.org === 'prok'
      ? "RNAm Procariótico (5'→3')"
      : (tx.altSplice ? "Isoforma Alternativa (ΔÉxon 2)" : "Isoforma Canônica (Éxons 1–2–3)");
    Promise.resolve(onOpenRibosome?.({ matureMrna, label: altLabel })).finally(() => {
      if (dialog.open) dialog.close();
    });
  });

  openNmdBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    dialog.close();
    onOpenNmd?.();
  });

  scrubber?.addEventListener('input', () => {
    clearTimers();
    setPlayUI(false);
    animateToStep(Number(scrubber.value || 0), true);
  });

  playBtn?.addEventListener('click', () => {
    if (tx.playing) {
      clearTimers();
      setPlayUI(false);
      return;
    }
    if (!tx.model || !tx.model.totalSteps) return;
    if (tx.step >= tx.model.totalSteps) {
      animateToStep(0, true);
    }
    setPlayUI(true);
    scheduleNext();
  });

  stepBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    if (!tx.model) return;
    animateToStep(tx.step >= tx.model.totalSteps ? 0 : tx.step + 1, false);
  });

  backBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    if (tx.step <= 0) return;
    animateToStep(tx.step - 1, false);
  });

  document.getElementById('tx-export-png-btn')?.addEventListener('click', () => {
    if (tx3dCtrl?.exportPng('transcricao-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Transcrição & Splicing 3D')) return;
    exportSvgAsPng(svgEl, 'transcricao-splicing-proteinsynthesis.png', { scale: 2, withBg: true, caption: 'ProteinSynthesis 3.0 · Transcrição & Splicing' });
  });
  document.getElementById('tx-export-svg-btn')?.addEventListener('click', () => {
    exportSvgAsFile(svgEl, 'transcricao-splicing-proteinsynthesis.svg', { withBg: true, caption: 'ProteinSynthesis 3.0 · Transcrição & Splicing' });
  });
  resetBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    closePopover();
    animateToStep(0, true);
    renderSurgeonBar();
  });

  const handleTxHit = (hit) => {
    if (hit.dataset.txAction === 'excise-lariat' && tx.model && tx.org === 'euk') {
      clearTimers();
      setPlayUI(false);
      animateToStep(tx.model.phases.spliceLariat, false);
      if (statusEl) {
        statusEl.textContent = 'Splicing acionado manualmente! Spliceossomo catalítico (U2/U6 · U5, após saída de U1/U4) catalisa transesterificação em GU·A·AG, libera Laço Lariat e liga os éxons!';
      }
      return;
    }
    openPopover(hit.dataset.txHit);
  };

  svgWrap?.addEventListener('click', (e) => {
    const cutHit = e.target.closest?.('[data-splice-cut]');
    if (cutHit && tx.surgeonMode) {
      evaluateSurgeonCut(cutHit.dataset.spliceCut);
      return;
    }
    const hit = e.target.closest?.('.dogma-svg-hit[data-tx-hit]');
    if (hit) {
      handleTxHit(hit);
      return;
    }
    if (!e.target.closest?.('#tx-mol-popover')) closePopover();
  });
  svgWrap?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const cutHit = e.target.closest?.('[data-splice-cut]');
    if (cutHit && tx.surgeonMode) {
      e.preventDefault();
      evaluateSurgeonCut(cutHit.dataset.spliceCut);
      return;
    }
    const hit = e.target.closest?.('.dogma-svg-hit[data-tx-hit]');
    if (hit) {
      e.preventDefault();
      handleTxHit(hit);
    }
  });

  createStudioTransport({
    rootEl: dialog,
    speedSelectEl: speedSel,
    initialSpeedMult: Number(getPref('proteinSynthesis.animSpeedMult', '1')) || 1,
    onTogglePlay: () => playBtn?.click(),
    onStepPrev: () => {
      if (backBtn && !backBtn.disabled) backBtn.click();
      else resetBtn?.click();
    },
    onStepNext: () => stepBtn?.click(),
    onReset: () => resetBtn?.click(),
    onSettingsChange: (detail) => {
      if (detail?.studioDefaultOrg === 'euk' || detail?.studioDefaultOrg === 'prok') {
        tx.org = detail.studioDefaultOrg;
        if (dialog.open) {
          rebuildModel(true);
          renderSurgeonBar();
        }
      }
    }
  });

  return {
    openModal,
    purgeStage: () => {
      clearTimers();
      setPlayUI(false);
      tx3dCtrl?.dispose();
      txRenderer.clear();
    }
  };
}

