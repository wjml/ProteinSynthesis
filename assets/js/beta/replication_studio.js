/**
 * assets/js/beta/replication_studio.js
 * Estúdio 3D de Replicação Semiconservativa do DNA (Forquilha Y, Helicase, Girase, Pol III/δ/ε, Okazaki e Telômero).
 */

import { hydrateIcons } from './icons.js';
import { createStudioTransport } from './studio_transport.js';
import { createSvgScenePool } from './svg_scene_pool.js';
import {
  computeReplicationStepLimits,
  sampleRibbonAt,
  findMismatchBase,
  buildMolecularPopoverInfo
} from './replication_engine.js';
import {
  GROOVE_OFFSET,
  BASE_COLORS,
  smoothstep,
  baseInk,
  buildLocalBasePath,
  emitContouredBase,
  emitLocalRotatedBase,
  emitHBondDots
} from './dna_glyphs.js';

export { computeReplicationStepLimits };

const SVG_NS = 'http://www.w3.org/2000/svg';
const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };

/**
 * Controlador da animação interativa "Replicação Semiconservativa do DNA".
 */
export function initReplicationController({ getDna, getWildDna, getPreferredOrg, onLoadDemo, onOpenTranscription, bindOpenBtn = true }) {
  const dialog = document.getElementById('replication-dialog');
  const openBtn = document.getElementById('wb-replication-btn');
  if (!dialog || !openBtn) return;

  const openTxBridgeBtn = document.getElementById('repl-open-tx-btn');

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
  const legLigEl = document.getElementById('repl-leg-lig');
  const legMutPill = document.getElementById('repl-leg-mut-pill');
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
      kicker: 'ORC · Topo\u00A0I/II · CMG · RPA · Pol\u00A0α · Pol\u00A0ε/δ · FEN1 · Ligase\u00A0I',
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
      primerFix: 'Pol δ / RNase H2 · FEN1',
      primerFixFull: 'RNase H2 + FEN1 clivam o RNA iniciador/flap e Pol δ preenche com DNA',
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
        lig: 'Maturação: RNase H2 + FEN1 removem o primer RNA, Pol δ preenche DNA e Ligase I sela o nick fosfodiéster.'
      }
    }
  };

  const repl = {
    dna: '', wildDna: '', comp: '', idx: 0, animP: 0, rafId: 0,
    playing: false, timers: new Set(), sceneSvg: null, org: 'prok', eukCtx: 'internal', forkDir: 'right',
    userPickedOrg: false, lastAutoRefKey: '',
    mismatchCol: -1, mismatchPhase: 0, mismatchRaf: 0, mismatchCtx: null,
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
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    if (kickerEl) {
      kickerEl.textContent = isBasic
        ? 'Replicação Semiconservativa · Abertura da dupla-hélice e cópia das duas fitas'
        : o.kicker;
    }
    if (legHelEl) legHelEl.textContent = isBasic ? 'Helicase (abre o zíper)' : `${o.hel} + ${o.primase}`;
    if (legTopoEl) legTopoEl.textContent = o.key === 'prok' ? `${o.topoFull} (Alívio −)` : `${o.topoFull} (Relaxamento)`;
    if (legSsbEl) legSsbEl.textContent = o.ssbLeg;
    if (legLeadEl) legLeadEl.textContent = isBasic ? 'Fita Líder (contínua)' : o.polLeadLeg;
    if (legLagEl) legLagEl.textContent = isBasic ? 'Fita Tardia (em blocos)' : `Okazaki (${o.polLag})`;
    if (legLigEl) legLigEl.textContent = `${o.primerFix} + ${o.ligase} (L)`;
    if (legMutPill) legMutPill.hidden = !(repl.wildDna && repl.wildDna !== repl.dna);
    if (subLagEl) subLagEl.textContent = o.subLag;
    if (subForkEl) subForkEl.textContent = o.subFork;
    if (subLeadEl) subLeadEl.textContent = o.subLead;
  };

  const clearTimers = () => {
    repl.timers.forEach(clearTimeout);
    repl.timers.clear();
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
    repl.mismatchCtx = null;
  };

  const setPlayUI = (playing) => {
    repl.playing = playing;
    if (!playBtn) return;
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar'
      : '<i class="fas fa-play" aria-hidden="true"></i> Reproduzir';
    hydrateIcons(playBtn);
  };

  const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };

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
    return Math.max(-68, Math.min(68, deg));
  };

  // Bases nitrogenadas 3D homogêneas: estritamente verticais (0°) no dúplex e rotação suave só em ssDNA aberto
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
    if (gap < 13.5 || Math.max(opTop, opBot) <= 0.02) return;
    const sgn = yBotC >= yTopC ? 1 : -1;
    const splitT = smoothstep(54, 78, gap);
    const crossVis = splitT > 0.15 ? 1 : smoothstep(13.5, 21.0, gap);
    const hw = 8.2 * (0.82 + 0.18 * smoothstep(16, 44, gap));
    const center = (yTopC + yBotC) / 2;
    const hbHalf = Math.min(4.8, Math.max(2.6, gap * 0.16));
    const maxArm = 16.8;
    const pairedArm = Math.min(maxArm, Math.max(0, gap * 0.5 - hbHalf));
    const hTop = isWaitBot ? Math.min(maxArm, gap * 0.40) : (pairedArm * (1 - splitT) + maxArm * splitT);
    const hBot = pairedArm * (1 - splitT) + maxArm * splitT;
    const yTipTop = yTopC + sgn * hTop;
    const yTipBot = yBotC - sgn * hBot;
    const reliefTop = Math.min(4.5, Math.max(1.2, hTop * 0.34));
    const reliefBot = Math.min(4.5, Math.max(1.2, hBot * 0.34));

    const colTop = BASE_COLORS[isPrimerTop ? 'U' : topB] || 'var(--muted)';
    const colBot = BASE_COLORS[isPrimerBot ? 'U' : botB] || 'var(--muted)';

    const topIsBack = splitT < 0.15 && depthTop < -0.15;
    const botIsBack = splitT < 0.15 && depthBot < -0.15;
    const topDest = topIsBack ? backTarget : frontTarget;
    const botDest = botIsBack ? backTarget : frontTarget;
    const topOpFinal = (topIsBack ? opTop * 0.78 : opTop) * crossVis;
    const botOpFinal = (botIsBack ? opBot * 0.78 : opBot) * crossVis;

    // Regra estrita: zero rotação dentro do B-DNA pareado; rotação perpendicular suave já em gap >= 48px
    const openRampT = smoothstep(48, 66, gap);
    const effAngTop = Math.max(-68, Math.min(68, angleTop)) * openRampT;
    const effAngBot = Math.max(-68, Math.min(68, angleBot)) * openRampT;
    if (openRampT > 0.02 && Math.abs(effAngTop) > 1.0) {
      emitLocalRotatedBase(topDest, {
        x, yAttach: yTopC, angleDeg: effAngTop, hLen: hTop, relief: reliefTop,
        hw, sgn, base: topB, col: colTop, isPrimerHighlight: isPrimerTop, opacity: topOpFinal, fontSize: 7.6, maxAngle: 68
      });
    } else {
      emitContouredBase(topDest, {
        x, span: topArr, yTip: yTipTop, relief: reliefTop,
        hw, sgn, base: topB, col: colTop, isPrimerHighlight: isPrimerTop, opacity: topOpFinal, fontSize: 7.6
      });
    }

    if (!isWaitBot && opBot > 0.02) {
      if (openRampT > 0.02 && Math.abs(effAngBot) > 1.0) {
        emitLocalRotatedBase(botDest, {
          x, yAttach: yBotC, angleDeg: effAngBot, hLen: hBot, relief: reliefBot,
          hw, sgn: -sgn, base: botB, col: colBot, isPrimerHighlight: isPrimerBot, opacity: botOpFinal, fontSize: 7.6, maxAngle: 68
        });
      } else {
        emitContouredBase(botDest, {
          x, span: botArr, yTip: yTipBot, relief: reliefBot,
          hw, sgn: -sgn, base: botB, col: colBot, isPrimerHighlight: isPrimerBot, opacity: botOpFinal, fontSize: 7.6
        });
      }

      // Pontes de H: atenuam suavemente nos cruzamentos da hélice e rompem ao abrir a bolha
      const crossFade = smoothstep(20, 28, gap);
      const hbFade = crossFade * (1 - smoothstep(54, 72, gap));
      emitHBondDots(frontTarget, {
        x, yCenter: center, hbCount, opacity: 0.82 * Math.min(opTop, opBot) * hbFade,
        radius: 1.25, spacing: 3.3
      });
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
      const pad = w * 0.5 + 10;
      let lane = 0;
      if (cx - lastX[0] < pad) {
        lane = (cx - lastX[1] >= pad || lastX[1] <= lastX[0]) ? 1 : 0;
      }
      const y = baseY + lane * altOffset;
      lastX[lane] = cx + w * 0.5;
      out.push(
        `<g transform="translate(${cx.toFixed(1)}, ${y.toFixed(1)})">`,
        `<rect x="${(-w / 2).toFixed(1)}" y="-6.5" width="${w.toFixed(1)}" height="13" rx="6.5" fill="${it.bg}" stroke="${it.stroke || it.bg}" stroke-width="1"/>`,
        `<text x="0" y="2.6" text-anchor="middle" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="${it.fg || '#fff'}">${it.text}</text>`,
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
        '  <stop offset="0%" stop-color="var(--enz-topo)" stop-opacity="0.80"/>',
        '  <stop offset="50%" stop-color="var(--surface)" stop-opacity="0.48"/>',
        '  <stop offset="100%" stop-color="var(--enz-topo)" stop-opacity="0.90"/>',
        '</linearGradient>',
        '<linearGradient id="repl-grad-hel" x1="0" y1="0" x2="1" y2="1">',
        '  <stop offset="0%" stop-color="var(--enz-hel)" stop-opacity="0.82"/>',
        '  <stop offset="100%" stop-color="var(--enz-hel)" stop-opacity="0.54"/>',
        '</linearGradient>',
        '<filter id="repl-enz-shadow" x="-15%" y="-15%" width="130%" height="130%">',
        '  <feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.22"/>',
        '</filter>'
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

  // Bloco construtor 3 partes: Base chave-fechadura + Pentose (2'-H dNTP / 2'-OH rNTP) + Trifosfato (α-β-γ) -> PPi
  const drawSubstrateArrive = (layerArr, tx, ty, base, isRna, progress, isTopDuplex, standby = false) => {
    const col = BASE_COLORS[isRna ? 'U' : base] || 'var(--strand-lead)';
    const dirY = isTopDuplex ? 1 : -1;
    const labelStr = `${isRna ? 'r' : 'd'}${base}TP`;

    if (standby) {
      // Preview nítido em espera (standby) quando pausado para que os blocos construtores fiquem sempre visíveis
      const sx = tx - 2;
      const sy = ty + dirY * 42;
      const sugarFill = isRna ? 'color-mix(in srgb, var(--supercoil) 26%, var(--surface))' : 'var(--surface)';
      const sugarStroke = isRna ? 'var(--base-u)' : col;
      const pentY = sy + dirY * 14;
      const tpY = sy + dirY * 24.5;
      layerArr.push(
        `<g data-focus="${isRna ? 'primer' : (isTopDuplex ? 'lag' : 'lead')}" opacity="0.95" pointer-events="none">`,
        `<path d="M ${sx.toFixed(1)} ${(sy - dirY * 4).toFixed(1)} Q ${(sx + 6).toFixed(1)} ${(sy - dirY * 20).toFixed(1)}, ${tx.toFixed(1)} ${(ty + dirY * 4).toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="3.2 2.4" opacity="0.72"/>`,
        `<path d="${buildLocalBasePath(13.5, 3.8, 7.6, -dirY, base)}" transform="translate(${sx.toFixed(1)}, ${sy.toFixed(1)})" fill="${col}" stroke="var(--surface)" stroke-width="1.5" stroke-linejoin="round"/>`,
        `<text x="${sx.toFixed(1)}" y="${(sy - dirY * 5.2 + 2.6).toFixed(1)}" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(isRna ? 'U' : base)}">${base}</text>`,
        // Anel pentose (pentágono 2'-H / 2'-OH)
        `<polygon points="${(sx - 6.5).toFixed(1)},${(pentY - 3).toFixed(1)} ${sx.toFixed(1)},${(pentY - 6.5).toFixed(1)} ${(sx + 6.5).toFixed(1)},${(pentY - 3).toFixed(1)} ${(sx + 4.5).toFixed(1)},${(pentY + 4.5).toFixed(1)} ${(sx - 4.5).toFixed(1)},${(pentY + 4.5).toFixed(1)}" fill="${sugarFill}" stroke="${sugarStroke}" stroke-width="1.4"/>`,
        // Cadeia 5'-trifosfato α-β-γ
        `<line x1="${(sx - 6).toFixed(1)}" y1="${tpY.toFixed(1)}" x2="${(sx + 6).toFixed(1)}" y2="${tpY.toFixed(1)}" stroke="var(--supercoil)" stroke-width="1.5"/>`,
        `<circle cx="${(sx - 6).toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.7" fill="${col}" stroke="var(--surface)" stroke-width="0.9"/>`,
        `<circle cx="${sx.toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.7" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.9"/>`,
        `<circle cx="${(sx + 6).toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.7" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.9"/>`,
        `<rect x="${(sx + 10).toFixed(1)}" y="${(sy - 6.5).toFixed(1)}" width="34" height="14" rx="7" fill="var(--surface)" stroke="${col}" stroke-width="1.15"/>`,
        `<text x="${(sx + 27).toFixed(1)}" y="${(sy + 3.0).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${labelStr}</text>`,
        `</g>`
      );
      return;
    }

    if (progress <= 0.02) return;

    // Fase 1 & 2: chegada pela trajetória curva Bezier com nucleotídeo completo + trifosfato α-β-γ
    if (progress < 0.72) {
      const t = smoothstep(0.02, 0.56, progress);
      const sx = tx - 30 * (1 - t);
      const sy = ty + dirY * 62 * (1 - t);
      const fade = progress < 0.14
        ? smoothstep(0.02, 0.14, progress)
        : (progress > 0.56 ? (1 - smoothstep(0.56, 0.72, progress)) : 1);
      const scale = 0.88 + 0.14 * t;
      const bw = 18 * scale;
      const bh = 18 * scale;
      const tpY = sy + dirY * (bh / 2 + 6.5);
      layerArr.push(
        `<g opacity="${(0.98 * fade).toFixed(2)}" pointer-events="none">`,
        `<path d="M ${sx.toFixed(1)} ${(sy - dirY * 9).toFixed(1)} Q ${(sx + 8).toFixed(1)} ${((sy + ty) * 0.5).toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}" fill="none" stroke="${col}" stroke-width="2.0" stroke-dasharray="3.5 2.5" opacity="0.72"/>`,
        `<rect x="${(sx - bw / 2 - 2).toFixed(1)}" y="${(sy - bh / 2 - 2).toFixed(1)}" width="${(bw + 4).toFixed(1)}" height="${(bh + 4).toFixed(1)}" rx="5.2" fill="none" stroke="${col}" stroke-width="2.6" opacity="0.28"/>`,
        `<rect x="${(sx - bw / 2).toFixed(1)}" y="${(sy - bh / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4.2" fill="${col}" stroke="var(--surface)" stroke-width="1.6"/>`,
        `<text x="${sx.toFixed(1)}" y="${(sy + 3.0).toFixed(1)}" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(isRna ? 'U' : base)}">${base}</text>`,
        `<line x1="${(sx - 5.5).toFixed(1)}" y1="${tpY.toFixed(1)}" x2="${(sx + 5.5).toFixed(1)}" y2="${tpY.toFixed(1)}" stroke="var(--supercoil)" stroke-width="1.5"/>`,
        `<circle cx="${(sx - 5.5).toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.6" fill="${col}" stroke="var(--surface)" stroke-width="0.9"/>`,
        `<circle cx="${sx.toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.6" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.9"/>`,
        `<circle cx="${(sx + 5.5).toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.6" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.9"/>`,
        `<rect x="${(sx + bw / 2 + 4).toFixed(1)}" y="${(sy - 6.8).toFixed(1)}" width="34" height="14" rx="7" fill="var(--surface)" stroke="${col}" stroke-width="1.15"/>`,
        `<text x="${(sx + bw / 2 + 21).toFixed(1)}" y="${(sy + 2.8).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${labelStr}</text>`,
        `</g>`
      );
    }

    // Flash fosfodiéster 3'-OH -> Pα no acoplamento
    if (progress >= 0.48 && progress <= 0.78) {
      const f = Math.sin(Math.PI * smoothstep(0.48, 0.78, progress));
      layerArr.push(
        `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="${(7 + 10 * (1 - f)).toFixed(1)}" fill="none" stroke="var(--supercoil)" stroke-width="2.1" opacity="${(0.75 * f).toFixed(2)}"/>`
      );
    }

    // Fase 3: liberação destacada do dímero pirofosfato (PPi) — visível inclusive ao pausar no fim do passo
    if (progress >= 0.56) {
      const pT = smoothstep(0.56, 0.99, progress);
      const pFade = progress < 0.70 ? smoothstep(0.56, 0.70, progress) : 0.85;
      const px = tx + 18 * pT;
      const py = ty + dirY * (16 + 24 * pT);
      layerArr.push(
        `<g opacity="${pFade.toFixed(2)}" pointer-events="none">`,
        `<rect x="${(px - 8).toFixed(1)}" y="${(py - 6.5).toFixed(1)}" width="34" height="13" rx="6.5" fill="var(--supercoil-soft)" stroke="var(--supercoil)" stroke-width="1"/>`,
        `<circle cx="${(px - 2.6).toFixed(1)}" cy="${py.toFixed(1)}" r="2.7" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.8"/>`,
        `<circle cx="${(px + 2.6).toFixed(1)}" cy="${py.toFixed(1)}" r="2.7" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.8"/>`,
        `<text x="${(px + 15.5).toFixed(1)}" y="${(py + 2.4).toFixed(1)}" text-anchor="middle" font-size="6.9" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">PPi</text>`,
        `</g>`
      );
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

    // Topoisomerase/Girase entra suavemente em 0->1, acompanha 6 bases à frente e dissolve antes da extremidade livre
    const topoX = Math.min(xEnd - 12, startX + (forkFloat + 6.0) * pitch);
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
          ? startX + 1.15 * pitch
          : (forkFloat <= 0.5
            ? startX + (1.15 + 0.50 * (forkFloat / 0.5)) * pitch
            : xOpenEnd + 1.65 * pitch)
      );
      const pSamples = [];
      const wRelax = Math.PI / (4.4 * pitch);
      // Superenrolamento positivo (+ΔLk) estritamente na dupla-hélice fechada entre forquilha e Topoisomerase
      const wTight = Math.PI / (1.65 * pitch);
      const stressStartX = animP <= 1 ? (startX + 0.85 * pitch) : (xJoinHelix - 0.15 * pitch);
      const hasCoil = animP > 0.05 && topoOp > 0.04 && topoX > stressStartX + 18;

      // Sempre integra de trás para frente a partir de xEnd fixo -> zero deslocamento da hélice distal
      const xs = [];
      for (let x = duplexStartX; x < xEnd; x += step) xs.push(x);
      xs.push(xEnd);
      const phis = new Array(xs.length);
      const coils = new Array(xs.length);
      const flats = new Array(xs.length);
      const topoBusy = hasCoil && topoOp > 0.04;
      const spinWave = topoBusy ? Math.sin(animP * Math.PI * 1.15) * 0.42 * Math.PI * topoOp * entryT : 0;
      const reliefWave = topoBusy
        ? Math.pow(0.5 - 0.5 * Math.cos(animP * Math.PI * 1.15), 1.0) * topoOp * entryT
        : 0;
      const gateZone = (cx) => {
        if (!topoBusy || cx < stressStartX - 6 || cx > topoX + 2.1 * pitch) return 0;
        return smoothstep(stressStartX - 6, topoX - 1.1 * pitch, cx) * (1 - smoothstep(topoX + 0.6 * pitch, topoX + 2.1 * pitch, cx));
      };
      let phi = 0.35;
      const coilEnvAt = (cx) => {
        if (!hasCoil || cx <= stressStartX - 6 || cx >= topoX - 4) return 0;
        const leftIn = smoothstep(stressStartX - 6, stressStartX + 8, cx);
        const rightOut = cx <= topoX - 18 ? 1 : (1 - smoothstep(topoX - 18, topoX - 4, cx));
        return leftIn * rightOut;
      };
      for (let k = xs.length - 1; k >= 0; k--) {
        const cx = xs[k];
        const coilBlend = coilEnvAt(cx);
        const gateK = gateZone(cx);
        phis[k] = phi + spinWave * gateK;
        coils[k] = coilBlend * topoOp * entryT * (1 - 0.85 * reliefWave * gateK);
        flats[k] = 0.88 * reliefWave * gateK;
        if (k > 0) {
          const dx = xs[k] - xs[k - 1];
          const midX = 0.5 * (xs[k] + xs[k - 1]);
          const midBlend = coilEnvAt(midX) * topoOp * entryT;
          const gateMid = gateZone(midX);
          const flatMid = 0.88 * reliefWave * gateMid;
          const wStressed = wRelax + (wTight - wRelax) * midBlend;
          const wLoc = Math.max(0.12 * wRelax, wStressed * (1 - flatMid));
          phi -= wLoc * dx;
        }
      }
      // Referência única de paralelismo na janela catalítica da Topoisomerase para achatamento limpo (~88% linear)
      let kTopo = xs.length - 1;
      for (let k = 0; k < xs.length; k++) {
        if (Math.abs(xs[k] - topoX) < Math.abs(xs[kTopo] - topoX)) kTopo = k;
      }
      const flatRefSign = Math.cos(phis[kTopo]) >= Math.cos(phis[kTopo] + GROOVE_OFFSET) ? 1 : -1;

      for (let k = 0; k < xs.length; k++) {
        const cx = xs[k];
        const c = coils[k];
        const fl = flats[k];
        const amp = (27 - 6.5 * c) * (1 - fl) + 27.5 * fl;
        const writheY = (c > 0.02 ? 3.4 * c * Math.sin((cx - stressStartX) * 0.062 - animP * 1.8) : 0) * (1 - fl);
        const cosA = Math.cos(phis[k]) * (1 - fl) + flatRefSign * fl;
        const cosB = Math.cos(phis[k] + GROOVE_OFFSET) * (1 - fl) - flatRefSign * fl;
        const yHelA = yMid + writheY - amp * cosA;
        const yHelB = yMid + writheY - amp * cosB;
        let yA = yHelA;
        let yB = yHelB;
        let dA = Math.sin(phis[k]) * (1 - fl);
        let dB = Math.sin(phis[k] + GROOVE_OFFSET) * (1 - fl);
        let ampLoc = amp;
        let inClosedDuplex = true;
        if (animP <= 1) {
          const armFactor = entryT * (1 - smoothstep(startX - 10, startX + 1.15 * pitch, cx));
          yA = (yHelA - writheY * armFactor) * (1 - armFactor) + 44 * armFactor;
          yB = (yHelB - writheY * armFactor) * (1 - armFactor) + 286 * armFactor;
          dA *= (1 - armFactor);
          dB *= (1 - armFactor);
          ampLoc = amp * (1 - armFactor) + 121 * armFactor;
          inClosedDuplex = armFactor < 0.25;
        } else {
          const uZip = smoothstep(duplexStartX, xJoinHelix, cx);
          yA = 44 * (1 - uZip) + yHelA * uZip;
          yB = 286 * (1 - uZip) + yHelB * uZip;
          dA *= uZip;
          dB *= uZip;
          ampLoc = amp * uZip + 121 * (1 - uZip);
          inClosedDuplex = uZip >= 0.78;
        }
        pSamples.push({
          x: cx, yA, yB, depthA: dA, depthB: dB, amp: ampLoc,
          coil: hasCoil && c > 0.14 && inClosedDuplex && cx >= stressStartX && cx <= topoX - 6
        });
      }

      if (pSamples.length > 1) {
        const stressPts = pSamples.filter(s => s.coil);
        if (stressPts.length > 1) {
          const sx0 = stressPts[0].x;
          const sx1 = stressPts[stressPts.length - 1].x;
          const spanS = sx1 - sx0;
          const dTop = `M ${stressPts.map(s => `${s.x.toFixed(1)} ${s.yA.toFixed(1)}`).join(' L ')}`;
          const dBot = `M ${stressPts.map(s => `${s.x.toFixed(1)} ${s.yB.toFixed(1)}`).join(' L ')}`;
          const haloBaseOp = topoOp * entryT;
          haloLayer.push(
            `<path data-focus="topo" d="${dTop}" fill="none" stroke="var(--supercoil)" stroke-width="10.5" stroke-linecap="round" opacity="${(0.16 * haloBaseOp).toFixed(2)}"/>`,
            `<path data-focus="topo" d="${dBot}" fill="none" stroke="var(--supercoil)" stroke-width="10.5" stroke-linecap="round" opacity="${(0.16 * haloBaseOp).toFixed(2)}"/>`,
            `<path data-focus="topo" d="${dTop}" fill="none" stroke="var(--supercoil)" stroke-width="6.5" stroke-linecap="round" opacity="${(0.22 * haloBaseOp).toFixed(2)}"/>`,
            `<path data-focus="topo" d="${dBot}" fill="none" stroke="var(--supercoil)" stroke-width="6.5" stroke-linecap="round" opacity="${(0.22 * haloBaseOp).toFixed(2)}"/>`
          );

          // Setas torsionais horárias animadas indicando acúmulo de sobre-torção (+ΔLk) à frente da forquilha
          if (spanS >= 46) {
            const dxWave = 3.2 * Math.sin(animP * 1.4);
            [0.34, 0.68].forEach((frac, idx) => {
              const ax = Math.max(sx0 + 14, Math.min(sx1 - 14, sx0 + spanS * frac + dxWave));
              const pulse = (0.52 + 0.42 * (0.5 + 0.5 * Math.sin(animP * 2.6 - idx * 1.6))) * haloBaseOp;
              enzFrontLayer.push(
                `<g data-focus="topo" opacity="${pulse.toFixed(2)}" pointer-events="none">`,
                `<path d="M ${(ax - 6).toFixed(1)} ${yMid - 25} C ${(ax + 5).toFixed(1)} ${yMid - 18}, ${(ax + 7).toFixed(1)} ${yMid + 6}, ${(ax + 2).toFixed(1)} ${yMid + 21}" fill="none" stroke="var(--supercoil)" stroke-width="1.65" stroke-linecap="round"/>`,
                `<polygon points="${(ax - 1.4).toFixed(1)},${yMid + 18.2} ${(ax + 5.2).toFixed(1)},${yMid + 19.6} ${(ax + 1.2).toFixed(1)},${yMid + 24.4}" fill="var(--supercoil)"/>`,
                `</g>`
              );
            });
          }

          const scMidX = Math.max(sx0 + 30, Math.min(topoX - 58, (sx0 + sx1) / 2));
          const isBasicSvg = document.body?.getAttribute('data-layer') === 'basic';
          if (spanS >= 30 && scMidX <= topoX - 46 && !isBasicSvg) {
            enzFrontLayer.push(
              `<g data-focus="topo" opacity="${haloBaseOp.toFixed(2)}" pointer-events="none">`,
              `<rect x="${(scMidX - 33).toFixed(1)}" y="${yMid - 54}" width="66" height="15" rx="7.5" fill="var(--supercoil-soft)" stroke="var(--supercoil)" stroke-width="0.9"/>`,
              `<text x="${scMidX.toFixed(1)}" y="${yMid - 44.2}" text-anchor="middle" font-size="6.9" font-weight="700" font-family="var(--font-mono)" fill="var(--supercoil)">Torção (+ΔLk)</text>`,
              `</g>`
            );
          }
        }
        drawHelicalRibbon(pSamples, (s) => [s.yA, s.yB], 'var(--tpl-top)', 'var(--tpl-bot)', backLayer, haloLayer, frontLayer, true, true, (s) => [s.depthA, s.depthB], 'tpl', 'tpl');
        emitFixedPhosphates(pSamples, startX, pitch, n, (s) => [s.yA, s.yB], 'var(--tpl-top)', 'var(--tpl-bot)', backLayer, frontLayer, true, true, null, null, (s) => [s.depthA, s.depthB]);
      }

      for (let i = parentStartCol; i < n; i++) {
        const cx = colX(i);
        const ptL = sampleRibbonAt(pSamples, cx - 8.2);
        const ptC = sampleRibbonAt(pSamples, cx);
        const ptR = sampleRibbonAt(pSamples, cx + 8.2);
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
        const sL = sampleRibbonAt(semiSamples, cx - 8.2);
        const sC = sampleRibbonAt(semiSamples, cx);
        const sR = sampleRibbonAt(semiSamples, cx + 8.2);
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
      let drewTrombone = false;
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
              `<ellipse cx="${cx}" cy="222" rx="12" ry="7.2" fill="color-mix(in srgb, var(--enz-primase) 86%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.7" filter="url(#repl-enz-shadow)"/>`,
              `<text x="${cx}" y="224.2" text-anchor="middle" font-size="6.1" font-weight="700" font-family="var(--font-mono)" fill="var(--ink-on-dark)">${o.primase}</text>`,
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
              `<ellipse cx="${cx}" cy="36" rx="11.5" ry="5.6" fill="var(--surface)" stroke="var(--enz-ssb)" stroke-width="1.5" stroke-dasharray="3 2" opacity="${ssbFade.toFixed(2)}"/>`,
              `<text x="${cx}" y="38.2" text-anchor="middle" font-size="6.0" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-ssb)" opacity="${ssbFade.toFixed(2)}">${o.ssb}</text>`
            );
          }
          drawSubstrateArrive(enzFrontLayer, cx, 78, isPrimaseActive ? (dnaLagB === 'T' ? 'U' : dnaLagB) : dnaLagB, isPrimaseActive, stepFrac, true, false);
        }
        // Preview em espera do próximo dNTP na Fita Tardia apenas após o passo de deposição do primer RNA (st.t >= 1)
        if (!isFinalView && (stepFrac >= 0.90 || !repl.playing) && st.t >= 1 && st.t < st.blockLen - 1 && i === st.polTipIdx - 1) {
          const nextLagB = COMP_DNA[topB] || botB;
          drawSubstrateArrive(enzFrontLayer, cx, 78, nextLagB, false, 0, true, true);
        }

        // SSB/RPA estática sobre molde simples exposto antes de ◀ Pol III (posicionada em y=36 abaixo da faixa de callouts e acima do backbone)
        if (!baseReady) {
          const isNewestSsb = animP > 1 && animP <= n + 1 && i === semiEndCol && forkFloat - i < 1.25;
          const ssbOp = isNewestSsb ? smoothstep(0.05, 0.50, stepFrac) : 1;
          enzFrontLayer.push(
            `<g data-focus="ssb" opacity="${ssbOp.toFixed(2)}">`,
            `<ellipse cx="${cx}" cy="36" rx="11.5" ry="5.6" fill="var(--surface)" stroke="var(--enz-ssb)" stroke-width="1.5" stroke-dasharray="3 2"/>`,
            `<text x="${cx}" y="38.2" text-anchor="middle" font-size="6.0" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-ssb)">${o.ssb}</text>`,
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
                `<circle cx="${jx.toFixed(1)}" cy="${(yLag + dyL).toFixed(1)}" r="8.5" fill="color-mix(in srgb, var(--enz-lig) 62%, var(--surface))" stroke="var(--enz-lig)" stroke-width="1.8" opacity="${ringOp.toFixed(2)}"/>`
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
            `<rect data-focus="lag" x="${cx - 11.5}" y="${(68 + dy).toFixed(1)}" width="23" height="27" rx="5" fill="color-mix(in srgb, var(--enz-fix) 62%, var(--surface))" stroke="var(--enz-fix)" stroke-width="1.8" opacity="${pOp.toFixed(2)}"/>`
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
            `<g class="repl-svg-enz-hit" data-enz="primase" data-focus="hel" tabindex="0" role="button" aria-label="${o.primase}" opacity="${primOp.toFixed(2)}">`,
            `<ellipse cx="${cx}" cy="${(108 + dy).toFixed(1)}" rx="12.5" ry="7.8" fill="color-mix(in srgb, var(--enz-primase) 86%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.8" filter="url(#repl-enz-shadow)"/>`,
            `<text x="${cx}" y="${(110.3 + dy).toFixed(1)}" text-anchor="middle" font-size="6.4" font-weight="700" fill="var(--ink-on-dark)">${o.primase}</text>`,
            `</g>`
          );
        } else if (isLagPrimer) {
          topCallouts.push({ x: cx, text: "5' RNA", bg: 'var(--surface)', stroke: 'var(--base-u)', fg: 'var(--base-u)' });
        }

        // Pinça Polimerase (silhueta palma/dedos translúcida) + Grampo Deslizante (β-clamp/PCNA) na Fita Tardia
        const isLagPolExit = !isFinalView && st.t === st.blockLen && stepFrac < 0.28;
        if (i === fragStart && (st.isLagPolActive || isLagPolExit)) {
          const lagCx = st.isLagPolActive ? colX(st.polFloat) : colX(fragStart);
          const lagOp = st.isLagPolActive ? (st.t === 1 ? smoothstep(0.05, 0.32, stepFrac) : 1) : (1 - smoothstep(0.0, 0.28, stepFrac));
          enzFrontLayer.push(
            `<g data-focus="lag" opacity="${lagOp.toFixed(2)}">`,
            `<ellipse cx="${(lagCx + 12).toFixed(1)}" cy="68" rx="4.4" ry="26" fill="color-mix(in srgb, var(--strand-lag) 10%, transparent)" stroke="var(--strand-lag)" stroke-width="2.1" opacity="0.82"/>`,
            `<path d="M ${lagCx - 12} 40 C ${lagCx - 4} 34, ${lagCx + 14} 36, ${lagCx + 15} 52 V 84 C ${lagCx + 14} 100, ${lagCx - 4} 102, ${lagCx - 12} 96 V 88 H ${lagCx + 5} V 48 H ${lagCx - 12} Z" fill="color-mix(in srgb, var(--pol-lag) 14%, transparent)" stroke="var(--pol-lag)" stroke-width="1.7" stroke-linejoin="round"/>`,
            `</g>`
          );
          if (st.isLagPolActive) topCallouts.push({ x: lagCx, text: o.polLag, bg: 'var(--strand-lag)', fg: '#fff' });
          // Alça Trombone opcional (coordena síntese antiparalela da Fita Tardia com o replissoma τ / Ctf4 + dobramento físico do molde)
          if (tromboneToggle?.checked && st.isLagPolActive && animP <= n + 1.2) {
            drewTrombone = true;
            const leadSyncX = Math.min(colX(n - 1), startX + Math.max(0, boundary) * pitch);
            const hubX = (lagCx + leadSyncX) * 0.5;
            const hubLbl = o.key === 'euk' ? 'Ctf4' : 'τ';
            const isBasicRepl = document.body?.getAttribute('data-layer') === 'basic';
            const loopTipX = Math.max(startX, lagCx - 30);
            enzBackLayer.push(
              `<g class="repl-svg-enz-hit" data-enz="tau" data-focus="lag" tabindex="0" role="button" aria-label="Acoplador ${hubLbl} (Alça Trombone)" opacity="${(0.85 * lagOp).toFixed(2)}">`,
              `<path d="M ${loopTipX.toFixed(1)} 48 C ${(loopTipX - 24).toFixed(1)} 22, ${(hubX - 18).toFixed(1)} 28, ${(lagCx + 8).toFixed(1)} 72" fill="none" stroke="var(--tpl-top)" stroke-opacity="0.45" stroke-width="2.0" stroke-dasharray="4 2"/>`,
              `<path d="M ${lagCx.toFixed(1)} 98 C ${(lagCx - 18).toFixed(1)} 136, ${(hubX - 24).toFixed(1)} 150, ${hubX.toFixed(1)} 165 C ${(hubX + 18).toFixed(1)} 180, ${(leadSyncX - 18).toFixed(1)} 212, ${leadSyncX.toFixed(1)} 232" fill="none" stroke="var(--strand-lag)" stroke-width="2.2" stroke-dasharray="5 3"/>`,
              `<circle cx="${hubX.toFixed(1)}" cy="165" r="${o.key === 'euk' ? 11.5 : 8.5}" fill="var(--surface)" stroke="var(--pol-lag)" stroke-width="1.8"/>`,
              `<text x="${hubX.toFixed(1)}" y="167.8" text-anchor="middle" font-size="${o.key === 'euk' ? 6.4 : 7.5}" font-weight="700" font-family="var(--font-mono)" fill="var(--pol-lag)">${hubLbl}</text>`,
              !isBasicRepl ? `<text x="${hubX.toFixed(1)}" y="183.5" text-anchor="middle" font-size="5.9" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${o.key === 'euk' ? 'Ctf4 (dinâmico)' : 'τ (acoplado)'}</text>` : '',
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
            `<rect x="${cx - 11.5}" y="${(236 + 12 * (1 - pol1LeadIn)).toFixed(1)}" width="23" height="27" rx="5" fill="color-mix(in srgb, var(--enz-fix) 62%, var(--surface))" stroke="var(--enz-fix)" stroke-width="1.8" opacity="${pol1LeadIn.toFixed(2)}"/>`
          );
          botCallouts.push({ x: cx, text: o.primerFix, bg: 'var(--enz-fix)', fg: 'var(--on-accent)' });
        }
      }

      // Alça Trombone em modo espera (exibida mesmo durante deposição de primer ou ssDNA protegido)
      if (tromboneToggle?.checked && !drewTrombone && animP > 1.2 && animP <= n + 1.2 && semiEndCol >= 0) {
        const lagAnchorCol = Math.max(0, Math.min(semiEndCol, Math.floor(semiEndCol / okLen) * okLen));
        const lagAnchorX = colX(lagAnchorCol);
        const leadSyncX = Math.min(colX(n - 1), startX + Math.max(0, boundary) * pitch);
        const hubX = (lagAnchorX + leadSyncX) * 0.5;
        const hubLbl = o.key === 'euk' ? 'Ctf4' : 'τ';
        const isBasicRepl = document.body?.getAttribute('data-layer') === 'basic';
        const loopTipX = Math.max(startX, lagAnchorX - 24);
        enzBackLayer.push(
          `<g class="repl-svg-enz-hit" data-enz="tau" data-focus="lag" tabindex="0" role="button" aria-label="Acoplador ${hubLbl} (Alça Trombone em espera)" opacity="0.68">`,
          `<path d="M ${loopTipX.toFixed(1)} 48 C ${(loopTipX - 22).toFixed(1)} 24, ${(hubX - 18).toFixed(1)} 30, ${(lagAnchorX + 8).toFixed(1)} 72" fill="none" stroke="var(--tpl-top)" stroke-opacity="0.40" stroke-width="1.9" stroke-dasharray="4 2"/>`,
          `<path d="M ${lagAnchorX.toFixed(1)} 98 C ${(lagAnchorX - 16).toFixed(1)} 136, ${(hubX - 22).toFixed(1)} 150, ${hubX.toFixed(1)} 165 C ${(hubX + 18).toFixed(1)} 180, ${(leadSyncX - 18).toFixed(1)} 212, ${leadSyncX.toFixed(1)} 232" fill="none" stroke="var(--strand-lag)" stroke-width="2.0" stroke-dasharray="5 3"/>`,
          `<circle cx="${hubX.toFixed(1)}" cy="165" r="${o.key === 'euk' ? 11.5 : 8.5}" fill="var(--surface)" stroke="var(--pol-lag)" stroke-width="1.7"/>`,
          `<text x="${hubX.toFixed(1)}" y="167.8" text-anchor="middle" font-size="${o.key === 'euk' ? 6.4 : 7.5}" font-weight="700" font-family="var(--font-mono)" fill="var(--pol-lag)">${hubLbl}</text>`,
          !isBasicRepl ? `<text x="${hubX.toFixed(1)}" y="183.5" text-anchor="middle" font-size="5.9" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${o.key === 'euk' ? 'Ctf4 (em espera)' : 'τ (em espera)'}</text>` : '',
          `</g>`
        );
      }

      // Chegada do substrato dNTP/rNTP + ejeção PPi e bloco standby na ponta 3' da Fita Líder
      if (animP > 1 && animP <= n + 1 && effOpen >= 1 && effOpen <= n) {
        const targetCol = effOpen - 1;
        const botB = repl.dna[targetCol];
        const dnaLeadB = COMP_DNA[botB] || repl.comp[targetCol];
        const isLeadPrimerTarget = targetCol === 0 && currStepOpen < leadPrimerFixStep && !isFinalView;
        drawSubstrateArrive(enzFrontLayer, colX(targetCol), 248, dnaLeadB, isLeadPrimerTarget, stepFrac, false, false);
        // Quando pausado ao término do passo, mantém o próximo bloco construtor em espera visível no lúmen
        if ((stepFrac >= 0.90 || !repl.playing) && targetCol + 1 < n) {
          const nextBot = repl.dna[targetCol + 1];
          const nextLeadB = COMP_DNA[nextBot] || repl.comp[targetCol + 1];
          drawSubstrateArrive(enzFrontLayer, colX(targetCol + 1), 248, nextLeadB, false, 0, false, true);
        }
      }

      // Pinça Polimerase + Grampo Deslizante (β-clamp/PCNA) na Fita Líder
      // Posicionada exatamente no nucleotídeo 3'-OH ativo (à esquerda de xOpenEnd) para 0 colisão com bases abertas da forquilha!
      const showLeadClamp = animP > 1 && animP <= n + 1.85;
      if (showLeadClamp && semiEndCol >= 0) {
        const leadCx = Math.max(colX(0), Math.min(colX(n - 1), xOpenEnd - 0.52 * pitch));
        const leadExitOp = animP <= n + 1 ? smoothstep(1.05, 1.45, animP) : (1 - smoothstep(n + 1.05, n + 1.85, animP));
        if (leadExitOp > 0.04) {
          const blockClampHit = repl.mismatchCtx?.phase === 'wait' ? ' pointer-events="none"' : '';
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit" data-enz="clamp" data-focus="lead" tabindex="0" role="button" aria-label="Grampo deslizante β-clamp / PCNA" opacity="${leadExitOp.toFixed(2)}"${blockClampHit}>`,
            `<ellipse cx="${(leadCx - 11.5).toFixed(1)}" cy="262" rx="4.4" ry="25" fill="color-mix(in srgb, var(--strand-lead) 10%, transparent)" stroke="var(--strand-lead)" stroke-width="2.1" opacity="0.82"/>`,
            `<path d="M ${leadCx - 14} 248 C ${leadCx - 13} 231, ${leadCx + 3} 229, ${leadCx + 10.5} 233 V 242 H ${leadCx - 4.5} V 282 H ${leadCx + 10.5} V 291 C ${leadCx + 3} 295, ${leadCx - 13} 293, ${leadCx - 14} 276 Z" fill="color-mix(in srgb, var(--pol-lead) 14%, transparent)" stroke="var(--pol-lead)" stroke-width="1.7" stroke-linejoin="round"/>`,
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
          const pulse = 15 + 3.2 * Math.sin(mp * 36);
          const wy = 248 - 32 * (1 - tIn);
          const badgeW = 172;
          const badgeX = Math.max(badgeW / 2 + 8, Math.min(totalW - badgeW / 2 - 8, mx));
          const ringR = 21;
          const ringCirc = 2 * Math.PI * ringR;
          const waitFrac = Math.max(0, Math.min(1, repl.mismatchWaitFrac ?? 1));
          const ringOff = (ringCirc * (1 - waitFrac)).toFixed(1);
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit is-mismatch-reflex" data-enz="exo-fix" tabindex="0" role="button" aria-label="Excisar erro de pareamento com Exonuclease 3'→5'">`,
            `<rect x="${(badgeX - badgeW / 2).toFixed(1)}" y="234" width="${badgeW}" height="68" rx="10" fill="rgba(0,0,0,0.001)"/>`,
            `<path d="M ${(mx - 14).toFixed(1)} 238 Q ${mx.toFixed(1)} 225 ${(mx + 14).toFixed(1)} 238" fill="none" stroke="var(--danger)" stroke-width="2.4" stroke-dasharray="3 2"/>`,
            `<circle cx="${mx}" cy="252" r="${pulse.toFixed(1)}" fill="rgba(220,38,38,0.24)" stroke="var(--danger)" stroke-width="2.2" stroke-dasharray="3 2"/>`,
            `<circle class="repl-reflex-ring" cx="${mx}" cy="${wy.toFixed(1)}" r="${ringR}" fill="none" stroke="var(--danger)" stroke-width="2.6" stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOff}" transform="rotate(-90 ${mx} ${wy.toFixed(1)})"/>`,
            `<line x1="${badgeX.toFixed(1)}" y1="278" x2="${mx}" y2="${(wy + 10).toFixed(1)}" stroke="var(--danger)" stroke-width="1.4" stroke-dasharray="2.5 2"/>`,
            `<rect x="${(badgeX - badgeW / 2).toFixed(1)}" y="278" width="${badgeW}" height="18" rx="9" fill="var(--danger)" stroke="#fff" stroke-width="1.2"/>`,
            `<text x="${badgeX.toFixed(1)}" y="289.8" text-anchor="middle" font-size="7.3" font-weight="800" font-family="var(--font-mono)" fill="#fff">⚠ Erro! Clique para Excisar (Exo 3'→5')</text>`,
            `<rect x="${mx - 8.5}" y="${(wy - 9).toFixed(1)}" width="17" height="18" rx="3.5" fill="var(--danger)" stroke="#fff" stroke-width="1.5"/>`,
            `<text x="${mx}" y="${(wy + 3.2).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="700" font-family="var(--font-mono)" fill="#fff">${wrongB}</text>`,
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

    // Motor Helicásico Contínuo 3D (exclusão estérica: posicionado sobre o molde translocado)
    const showHexamer = animP <= n + 1.45;
    if (showHexamer) {
      const helCy = yMid + (o.key === 'prok' ? -4 : 4) * entryT;
      const biasY = o.key === 'prok' ? helCy - 17 : helCy + 17;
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
          const yCdc = helCy - 18 - subDist;
          const yGins = helCy + 18 + subDist;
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
        `<polygon data-focus="hel" points="${(forkX - 18).toFixed(1)},${helCy.toFixed(1)} ${(forkX - 8).toFixed(1)},${(helCy - 17).toFixed(1)} ${(forkX + 10).toFixed(1)},${(helCy - 17).toFixed(1)} ${(forkX + 20).toFixed(1)},${helCy.toFixed(1)} ${(forkX + 10).toFixed(1)},${(helCy + 17).toFixed(1)} ${(forkX - 8).toFixed(1)},${(helCy + 17).toFixed(1)}" fill="url(#repl-grad-hel)" stroke="var(--enz-hel)" stroke-width="1.5" stroke-dasharray="3 2" opacity="${(0.75 * helOp).toFixed(2)}"/>`
      );
      enzFrontLayer.push(
        `<g class="repl-svg-enz-hit" data-enz="hel" data-focus="hel" tabindex="0" role="button" aria-label="${o.helFull}" opacity="${helOp.toFixed(2)}">`,
        `<polygon points="${(forkX - 18).toFixed(1)},${helCy.toFixed(1)} ${(forkX - 8).toFixed(1)},${(helCy - 17).toFixed(1)} ${(forkX + 10).toFixed(1)},${(helCy - 17).toFixed(1)} ${(forkX + 20).toFixed(1)},${helCy.toFixed(1)} ${(forkX + 10).toFixed(1)},${(helCy + 17).toFixed(1)} ${(forkX - 8).toFixed(1)},${(helCy + 17).toFixed(1)}" fill="color-mix(in srgb, var(--enz-hel) 84%, var(--surface))" stroke="var(--enz-hel)" stroke-width="2.5" opacity="0.96" filter="url(#repl-enz-shadow)"/>`,
        entryT > 0.25 ? `<line x1="${(forkX - 7).toFixed(1)}" y1="${biasY.toFixed(1)}" x2="${(forkX + 6).toFixed(1)}" y2="${biasY.toFixed(1)}" stroke="var(--ink-on-dark)" stroke-width="2.2" stroke-linecap="round" opacity="${entryT.toFixed(2)}"/>` : '',
        entryT > 0.25 ? `<polygon points="${(forkX + 5).toFixed(1)},${(biasY - 3).toFixed(1)} ${(forkX + 11).toFixed(1)},${biasY.toFixed(1)} ${(forkX + 5).toFixed(1)},${(biasY + 3).toFixed(1)}" fill="var(--ink-on-dark)" opacity="${entryT.toFixed(2)}"/>` : '',
        showOldLblOp > 0.04 ? `<text x="${(forkX + 1).toFixed(1)}" y="${(helCy + 3).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="var(--ink-on-dark)" opacity="${showOldLblOp.toFixed(2)}">${o.initHel || o.hel}</text>` : '',
        showNewLblOp > 0.04 ? `<text x="${(forkX + 1).toFixed(1)}" y="${(helCy + 3).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="var(--ink-on-dark)" opacity="${showNewLblOp.toFixed(2)}">${o.hel}</text>` : '',
        `</g>`
      );
    }

    // TOPOISOMERASE / DNA GIRASE 3D MECANÍSTICA (Procarioto: Topo II + ATP ΔLk=−2 | Eucarioto: Nick ssDNA ΔLk→0)
    if (topoOp > 0.04) {
      const ty = yMid + topoDropY;
      const isProk = o.key === 'prok';
      const dashOff = (animP * 22).toFixed(1);
      // Anel orbital anti-horário de alívio torsional
      enzBackLayer.push(
        `<ellipse data-focus="topo" cx="${topoX.toFixed(1)}" cy="${ty.toFixed(1)}" rx="21" ry="38" fill="none" stroke="var(--enz-topo)" stroke-width="1.35" stroke-dasharray="6 4" stroke-dashoffset="${dashOff}" opacity="${(0.62 * topoOp).toFixed(2)}"/>`,
        isProk
          ? `<ellipse data-focus="topo" cx="${topoX.toFixed(1)}" cy="${ty.toFixed(1)}" rx="17" ry="44" fill="url(#repl-grad-topo)" stroke="var(--enz-topo)" stroke-width="2.8" opacity="${topoOp.toFixed(2)}"/>`
          : `<path data-focus="topo" d="M ${(topoX + 14).toFixed(1)} ${(ty + 22).toFixed(1)} C ${(topoX + 2).toFixed(1)} ${(ty + 46).toFixed(1)}, ${(topoX - 20).toFixed(1)} ${(ty + 42).toFixed(1)}, ${(topoX - 18).toFixed(1)} ${ty.toFixed(1)} C ${(topoX - 20).toFixed(1)} ${(ty - 42).toFixed(1)}, ${(topoX + 2).toFixed(1)} ${(ty - 46).toFixed(1)}, ${(topoX + 14).toFixed(1)} ${(ty - 22).toFixed(1)}" fill="url(#repl-grad-topo)" stroke="var(--enz-topo)" stroke-width="2.8" stroke-linecap="round" opacity="${topoOp.toFixed(2)}"/>`
      );
      const gatePulse = (0.45 + 0.50 * (0.5 + 0.5 * Math.sin(animP * 2.2))).toFixed(2);
      const pillW = isProk ? 72 : 64;
      const isBasicTopo = document.body?.getAttribute('data-layer') === 'basic';
      const topLabel = isBasicTopo ? 'Destorce' : (isProk ? 'GIR (Topo II)' : 'TOPO I/II');
      const reliefLabelPhase = 0.5 - 0.5 * Math.cos(animP * Math.PI * 1.15);
      const isRelaxingNow = topoOp * entryT > 0.25 && reliefLabelPhase > 0.52;
      const atpLabelTxt = isRelaxingNow ? 'ATP→ADP' : 'ATP';
      const atpW = isRelaxingNow ? 42 : 28;
      const atpX = Math.min(totalW - atpW - 8, topoX + 39);
      const botLabel = isBasicTopo
        ? (isRelaxingNow ? 'Aliviando torção' : 'Protege dupla-hélice')
        : (isRelaxingNow
          ? (isProk ? 'Destorcendo ↺ (ΔLk=−2)' : 'Relaxando ↺ (+ΔLk→0)')
          : (isProk ? 'dsDNA · ΔLk = −2' : 'Nick ssDNA · ΔLk→0'));
      const coreCue = isProk
        ? [
            // Clivagem dupla transitória (G-segment) + passagem de segmento T
            `<line x1="${(topoX - 3).toFixed(1)}" y1="${(ty - 14).toFixed(1)}" x2="${(topoX - 3).toFixed(1)}" y2="${(ty + 14).toFixed(1)}" stroke="var(--surface)" stroke-width="3.2" stroke-linecap="round" opacity="0.85"/>`,
            `<line x1="${(topoX - 3).toFixed(1)}" y1="${(ty - 13).toFixed(1)}" x2="${(topoX - 3).toFixed(1)}" y2="${(ty + 13).toFixed(1)}" stroke="var(--enz-lig)" stroke-width="1.8" stroke-dasharray="2.5 2.5" opacity="${gatePulse}"/>`,
            `<path d="M ${(topoX + 4).toFixed(1)} ${(ty - 12).toFixed(1)} C ${(topoX + 14).toFixed(1)} ${ty.toFixed(1)}, ${(topoX + 14).toFixed(1)} ${(ty + 4).toFixed(1)}, ${(topoX + 5).toFixed(1)} ${(ty + 14).toFixed(1)}" fill="none" stroke="var(--enz-lig)" stroke-width="1.6" stroke-linecap="round" opacity="${gatePulse}"/>`,
            `<polygon points="${(topoX + 2.2).toFixed(1)},${(ty + 11.2).toFixed(1)} ${(topoX + 8.0).toFixed(1)},${(ty + 13.0).toFixed(1)} ${(topoX + 4.2).toFixed(1)},${(ty + 16.8).toFixed(1)}" fill="var(--enz-lig)" opacity="${gatePulse}"/>`
          ].join('')
        : [
            // Nick simples transitório APENAS na fita superior + anel swivel giratório ao redor da fita intacta
            `<line x1="${(topoX - 2.5).toFixed(1)}" y1="${(ty - 16).toFixed(1)}" x2="${(topoX + 2.5).toFixed(1)}" y2="${(ty - 16).toFixed(1)}" stroke="var(--surface)" stroke-width="4.2" stroke-linecap="round" opacity="0.92"/>`,
            `<circle cx="${topoX.toFixed(1)}" cy="${(ty - 16).toFixed(1)}" r="2.6" fill="var(--enz-topo)" stroke="var(--surface)" stroke-width="1" opacity="${gatePulse}"/>`,
            `<path d="M ${(topoX - 8).toFixed(1)} ${(ty - 24).toFixed(1)} C ${(topoX + 6).toFixed(1)} ${(ty - 27).toFixed(1)}, ${(topoX + 12).toFixed(1)} ${(ty - 16).toFixed(1)}, ${(topoX + 4).toFixed(1)} ${(ty - 6).toFixed(1)}" fill="none" stroke="var(--enz-topo)" stroke-width="1.7" stroke-linecap="round" opacity="${gatePulse}"/>`,
            `<polygon points="${(topoX + 1.5).toFixed(1)},${(ty - 8.5).toFixed(1)} ${(topoX + 7.2).toFixed(1)},${(ty - 6.8).toFixed(1)} ${(topoX + 3.4).toFixed(1)},${(ty - 3.2).toFixed(1)}" fill="var(--enz-topo)" opacity="${gatePulse}"/>`
          ].join('');

      enzFrontLayer.push(
        `<g class="repl-svg-enz-hit" data-enz="topo" data-focus="topo" tabindex="0" role="button" aria-label="${o.topoFull}" opacity="${topoOp.toFixed(2)}">`,
        `<path d="M ${(topoX - 12).toFixed(1)} ${(ty - 29).toFixed(1)} A 17 44 0 0 1 ${(topoX + 12).toFixed(1)} ${(ty - 29).toFixed(1)}" fill="none" stroke="var(--enz-topo)" stroke-width="6.2" stroke-linecap="round"/>`,
        `<path d="M ${(topoX - 12).toFixed(1)} ${(ty + 29).toFixed(1)} A 17 44 0 0 0 ${(topoX + 12).toFixed(1)} ${(ty + 29).toFixed(1)}" fill="none" stroke="var(--enz-topo)" stroke-width="6.2" stroke-linecap="round"/>`,
        `<path d="M ${(topoX - 13).toFixed(1)} ${(ty - 26).toFixed(1)} C ${(topoX - 17).toFixed(1)} ${(ty - 44).toFixed(1)}, ${(topoX + 17).toFixed(1)} ${(ty - 44).toFixed(1)}, ${(topoX + 13).toFixed(1)} ${(ty - 26).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="1.9" stroke-linecap="round"/>`,
        // Setas anti-horárias no anel swivel orbital
        `<polygon points="${(topoX - 22.5).toFixed(1)},${(ty - 4).toFixed(1)} ${(topoX - 17.5).toFixed(1)},${(ty - 4).toFixed(1)} ${(topoX - 20.5).toFixed(1)},${(ty + 2.5).toFixed(1)}" fill="var(--enz-topo)" opacity="0.82"/>`,
        `<polygon points="${(topoX + 17.5).toFixed(1)},${(ty + 4).toFixed(1)} ${(topoX + 22.5).toFixed(1)},${(ty + 4).toFixed(1)} ${(topoX + 20.5).toFixed(1)},${(ty - 2.5).toFixed(1)}" fill="var(--enz-topo)" opacity="0.82"/>`,
        coreCue,
        `<line x1="${topoX.toFixed(1)}" y1="${(ty - 46).toFixed(1)}" x2="${topoX.toFixed(1)}" y2="${(ty - 64).toFixed(1)}" stroke="var(--enz-topo)" stroke-width="1.5" stroke-dasharray="2.5 2"/>`,
        `<rect x="${(topoX - pillW / 2).toFixed(1)}" y="${(ty - 81).toFixed(1)}" width="${pillW}" height="17" rx="8.5" fill="var(--enz-topo)"/>`,
        `<text x="${topoX.toFixed(1)}" y="${(ty - 69.5).toFixed(1)}" text-anchor="middle" font-size="7.6" font-weight="700" font-family="var(--font-mono)" fill="#fff">${topLabel}</text>`,
        isProk
          ? `<rect x="${atpX.toFixed(1)}" y="${(ty - 80).toFixed(1)}" width="${atpW}" height="15" rx="7.5" fill="color-mix(in srgb, var(--enz-lig) 18%, var(--surface))" stroke="var(--enz-lig)" stroke-width="1.2"/><text x="${(atpX + atpW * 0.5).toFixed(1)}" y="${(ty - 70.0).toFixed(1)}" text-anchor="middle" font-size="${isRelaxingNow ? '6.2' : '6.8'}" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">${atpLabelTxt}</text>`
          : '',
        `<text x="${topoX.toFixed(1)}" y="${(ty + 59).toFixed(1)}" text-anchor="middle" font-size="6.9" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-topo)">${botLabel}</text>`,
        `</g>`
      );

      // Pílula discreta confirmando B-DNA relaxado distal à Topoisomerase
      if (xEnd - topoX >= 84 && topoOp > 0.18) {
        const relX = Math.min(totalW - 50, Math.max(topoX + 82, xEnd - 46));
        enzFrontLayer.push(
          `<g opacity="${(0.88 * topoOp * entryT).toFixed(2)}" pointer-events="none">`,
          `<line x1="${(relX - 32).toFixed(1)}" y1="${yMid - 34}" x2="${(relX + 32).toFixed(1)}" y2="${yMid - 34}" stroke="var(--border)" stroke-width="1" stroke-dasharray="3 3"/>`,
          `<rect x="${(relX - 38).toFixed(1)}" y="${yMid - 54}" width="76" height="15" rx="7.5" fill="var(--surface)" stroke="var(--border)" stroke-width="0.9"/>`,
          `<text x="${relX.toFixed(1)}" y="${yMid - 44.2}" text-anchor="middle" font-size="6.6" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">B-DNA relaxado</text>`,
          `</g>`
        );
      }
    }

    // Grupos <g class="repl-col"> síncronos para seleção Playwright & acessibilidade
    for (let i = 0; i < n; i++) {
      const isColOpen = pos >= limits.maxPos || i < syncOpen;
      const isColFork = i === syncFork;
      const cy = isColFork ? yMid : (isColOpen ? 68 : yMid);
      colMarkers.push(`<g class="repl-col${isColFork ? ' is-fork' : ''}${isColOpen ? ' is-open' : ''}" data-i="${i}"><rect x="${colX(i) - 10}" y="${cy - 8}" width="20" height="16" fill="transparent"/></g>`);
    }

    if (!repl.scenePool || repl.scenePoolSvg !== svg) {
      repl.scenePoolSvg = svg;
      repl.scenePool = createSvgScenePool(svg, [
        'repl-layer-origin', 'repl-layer-back', 'repl-layer-enz-back', 'repl-layer-rungs-back',
        'repl-layer-halo', 'repl-layer-rungs', 'repl-layer-front', 'repl-layer-enz-front',
        'repl-layer-cols', 'repl-layer-callouts-top', 'repl-layer-callouts-bot'
      ]);
      // Vincula grupos existentes por id ao pool
      Object.entries(repl.layerEls || {}).forEach(([id, el]) => {
        if (el) el.setAttribute('data-layer', id);
      });
    }
    const fillLayer = (id, html) => {
      const el = repl.layerEls?.[id] || svg.querySelector(`#${id}`);
      if (!el) return;
      if (el._lastPoolHtml === html) return;
      el._lastPoolHtml = html;
      el.innerHTML = html;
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
    fillLayer('repl-layer-callouts-top', renderCalloutLane(topCallouts.map(it => ({ ...it, text: flipDirText(it.text) })), 9, 14, totalW));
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
      else if (pos >= limits.maxPos) hudFragEl.textContent = isTelomereActive
        ? `Okazaki: ${Math.max(0, totalFrags - 1)}/${totalFrags} maduros + 3' Overhang`
        : `Okazaki: ${totalFrags}/${totalFrags} maduros (100% DNA)`;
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
      const miniKey = `${isLeft ? 'L' : 'R'}|${Math.round(halfW * 2)}`;
      if (bidirMiniEl.dataset.miniKey !== miniKey) {
        bidirMiniEl.dataset.miniKey = miniKey;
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
    const dur = Math.min(speed * 0.88, targetPos >= limits.maxPos || targetPos === 1 ? 680 : 620);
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
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || document.body.classList.contains('reduce-motion');
    forkTrack.scrollTo({ left: target, behavior: (instant || reduce) ? 'auto' : 'smooth' });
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
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const all = [
      {
        id: 'hel',
        layers: ['basic', 'intermediate', 'advanced'],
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
        layers: ['basic', 'intermediate', 'advanced'],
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
        layers: ['intermediate', 'advanced'],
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
        layers: ['intermediate', 'advanced'],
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
        layers: ['advanced'],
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
    const filtered = all.filter(item => item.layers.includes(layer));
    return filtered.length ? filtered : all;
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
    const primerRnaChar = (colIdx) => {
      const b = COMP_DNA[repl.comp[colIdx]] || repl.dna[colIdx] || 'A';
      return b === 'T' ? 'rU' : `r${b}`;
    };
    if (pos === limits.completeOpen) {
      const lastStartCol = Math.max(0, Math.floor((n - 1) / okLen) * okLen);
      const pTag = primerRnaChar(lastStartCol);
      statusEl.textContent = limits.hasPrev
        ? `Maturação finalizada (${n}/${n} pb): ${o.ligase} (L) sela a última junção inter-Okazaki e ${o.primerFix} substitui o último primer 5' (${pTag}→DNA); próximo passo conclui dissociação e re-enrolamento.`
        : `Maturação finalizada (${n}/${n} pb): ${o.primerFix} substitui o primer 5' único (${pTag}→DNA); próximo passo conclui dissociação enzimática e re-enrolamento completo.`;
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
      const pCol = Math.max(0, fe - 1);
      const pTag = primerRnaChar(pCol);
      if (hasSucc && openCount === matStep) {
        polStepMsg = `${o.primerFix} substitui o primer 5' (${pTag}→DNA) no Okazaki #${Math.floor(bs / okLen) + 1}`;
      } else if (hasSucc && openCount === matStep + 1) {
        polStepMsg = `${o.ligase} (L) sela o nick fosfodiéster após o Okazaki #${Math.floor(bs / okLen) + 1}`;
      } else if (!hasSucc && openCount === limits.stepLig) {
        polStepMsg = `${o.primerFix} substitui o último primer 5' (${pTag}→DNA) no Okazaki #${Math.floor(bs / okLen) + 1}`;
      } else if (t >= 1 && t <= bl - 1) {
        polStepMsg = `${o.polLag} alonga 5'→3' (base #${t + 1}/${bl} do Okazaki #${Math.floor(bs / okLen) + 1})`;
      }
    }

    if (openCount > n) {
      statusEl.textContent = `Maturação pós-forquilha (${n}/${n} pb abertas): ${polStepMsg || `${o.primerFix} / ${o.ligase} concluem a Fita Tardia`}.`;
    } else if (isPrimaseStep) {
      const pTag = primerRnaChar(Math.max(0, openCount - 1));
      statusEl.textContent = `Abertas ${openCount}/${n} pb: ${o.primase} deposita Primer RNA 5' (${pTag}) no bloco #${fragNum}${polStepMsg ? `; ${polStepMsg}` : '.'}`;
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

  // Máquina de estados contínua em um único loop rAF (elimina movimento aos soluços setTimeout × rAF)
  const tickPlay = () => {
    if (!repl.playing || !repl.dna.length) return;
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (repl.idx >= limits.maxPos) {
      setPlayUI(false);
      return;
    }
    if (repl.rafId) cancelAnimationFrame(repl.rafId);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || document.body.classList.contains('reduce-motion');
    let lastTs = performance.now();
    let lastInt = repl.idx;
    const stepLoop = (now) => {
      if (!repl.playing) {
        repl.rafId = 0;
        return;
      }
      const speed = Math.max(160, Number(speedSel?.value || 650));
      const dt = Math.min(80, Math.max(0, now - lastTs));
      lastTs = now;
      repl.animP = Math.min(limits.maxPos, repl.animP + (dt / speed));
      const curInt = Math.floor(repl.animP);
      if (curInt > lastInt) {
        lastInt = curInt;
        repl.idx = curInt;
        scrollForkToFocus();
        updateStatusForPos(curInt);
        if (maybeAutoCheckpoint()) {
          repl.rafId = 0;
          return;
        }
      }
      renderReplicationScene(reduce ? repl.idx : repl.animP);
      if (repl.animP >= limits.maxPos - 0.0001) {
        repl.animP = limits.maxPos;
        repl.idx = limits.maxPos;
        renderReplicationScene(repl.idx);
        scrollForkToFocus();
        updateStatusForPos(repl.idx);
        repl.rafId = 0;
        setPlayUI(false);
      } else {
        repl.rafId = requestAnimationFrame(stepLoop);
      }
    };
    repl.rafId = requestAnimationFrame(stepLoop);
  };

  const switchOrganism = (orgKey, isManual = true) => {
    if (isManual) repl.userPickedOrg = true;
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

  prokBtn?.addEventListener('click', () => switchOrganism('prok', true));
  eukBtn?.addEventListener('click', () => switchOrganism('euk', true));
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
  const startMismatchFixPhase = (byUser = false) => {
    const ctx = repl.mismatchCtx;
    if (!ctx || ctx.phase !== 'wait') return;
    ctx.phase = 'fix';
    ctx.resolvedByUser = byUser;
    repl.proofTotal = (repl.proofTotal || 0) + 1;
    if (byUser) repl.proofHits = (repl.proofHits || 0) + 1;
    if (repl.mismatchWaitRaf) {
      cancelAnimationFrame(repl.mismatchWaitRaf);
      repl.mismatchWaitRaf = 0;
    }
    if (repl.mismatchRaf) {
      cancelAnimationFrame(repl.mismatchRaf);
      repl.mismatchRaf = 0;
    }
    const { tmplB, okB, wrongB } = ctx;
    const fidelityStr = byUser
      ? `Fidelidade: 10⁻⁷ (Exo 3'→5' ativa · ${repl.proofHits}/${repl.proofTotal} acertos)`
      : `Fidelidade: 10⁻⁴ (revisão tardia · ${repl.proofHits || 0}/${repl.proofTotal} acertos)`;
    if (statusEl) {
      statusEl.textContent = byUser
        ? `✓ Reflexo Exonucleásico! Você acionou Exo 3'→5': clivando dNMP (${wrongB}) e restaurando ${tmplB}=${okB} · ${fidelityStr}`
        : `[Fase 2/3 · Proofreading] DNA Polimerase recua 3'→5': domínio exonucleásico (Exo 3'→5') cliva dNMP (${wrongB}) · ${fidelityStr}`;
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce) {
      repl.mismatchCol = -1;
      repl.mismatchPhase = 0;
      repl.mismatchCtx = null;
      renderReplicationScene(repl.animP);
      if (statusEl) {
        statusEl.textContent = byUser
          ? `✓ Revisão manual Exo 3'→5' concluída: erro ${tmplB}·${wrongB} excisado por você e substituído por ${tmplB}=${okB}!`
          : `Revisão Exo 3'→5' concluída: erro ${tmplB}·${wrongB} excisado e substituído pelo par correto ${tmplB}=${okB} ✓`;
      }
      return;
    }
    const startT = performance.now();
    const fixDur = 1800;
    let enteredStage3 = false;
    const tickFix = (now) => {
      const f = Math.min(1, (now - startT) / fixDur);
      const p = 0.38 + f * 0.62;
      repl.mismatchPhase = p;
      if (p >= 0.70 && !enteredStage3 && statusEl) {
        enteredStage3 = true;
        statusEl.textContent = `[Fase 3/3 · Correção] Sítio ativo recebe dNTP cognato (${okB}), libera PPi e restaura pareamento Watson-Crick ${tmplB}=${okB}.`;
      }
      renderReplicationScene(repl.animP);
      if (f < 1) {
        repl.mismatchRaf = requestAnimationFrame(tickFix);
      } else {
        repl.mismatchRaf = 0;
        repl.mismatchCol = -1;
        repl.mismatchPhase = 0;
        repl.mismatchCtx = null;
        renderReplicationScene(repl.animP);
        if (statusEl) {
          statusEl.textContent = byUser
            ? `✓ Revisão manual Exo 3'→5' concluída: erro ${tmplB}·${wrongB} excisado por você e substituído por ${tmplB}=${okB}!`
            : `Revisão Exo 3'→5' concluída: erro ${tmplB}·${wrongB} excisado e substituído pelo par correto ${tmplB}=${okB} ✓`;
        }
      }
    };
    repl.mismatchRaf = requestAnimationFrame(tickFix);
  };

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
    repl.mismatchCtx = { tmplB, okB, wrongB, resolvedByUser: false, phase: 'wait' };
    closeMolPopover();
    if (statusEl) {
      statusEl.textContent = `[Fase 1/3 · Reflexo Exo 3'→5'] Posição ${repl.mismatchCol + 1}: erro ${tmplB}·${wrongB}! Clique na base vermelha para excisar (ou aguarde revisão automática).`;
    }
    repl.mismatchPhase = 0.24;
    repl.mismatchWaitFrac = 1;
    renderReplicationScene(repl.animP);
    const reduce = document.body?.classList.contains('reduce-motion') || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce) {
      return;
    }
    const waitStart = performance.now();
    const waitDur = 3200;
    const tickWaitRing = (now) => {
      if (repl.mismatchCtx?.phase !== 'wait') {
        repl.mismatchWaitRaf = 0;
        return;
      }
      const remFrac = Math.max(0, 1 - (now - waitStart) / waitDur);
      repl.mismatchWaitFrac = remFrac;
      const ringEl = repl.sceneSvg?.querySelector('.repl-reflex-ring');
      if (ringEl) {
        const circ = 2 * Math.PI * 21;
        ringEl.setAttribute('stroke-dashoffset', (circ * (1 - remFrac)).toFixed(1));
      }
      if (remFrac > 0) {
        repl.mismatchWaitRaf = requestAnimationFrame(tickWaitRing);
      } else {
        repl.mismatchWaitRaf = 0;
      }
    };
    repl.mismatchWaitRaf = requestAnimationFrame(tickWaitRing);
    const waitTimer = setTimeout(() => {
      repl.timers.delete(waitTimer);
      if (repl.mismatchCtx?.phase === 'wait') {
        startMismatchFixPhase(false);
      }
    }, waitDur);
    repl.timers.add(waitTimer);
  });

  forkTrack?.addEventListener('click', (e) => {
    const hit = e.target.closest?.('.repl-svg-enz-hit[data-enz]');
    if (hit) {
      if (hit.dataset.enz === 'exo-fix' && repl.mismatchCtx?.phase === 'wait') {
        startMismatchFixPhase(true);
        return;
      }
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
      if (hit.dataset.enz === 'exo-fix' && repl.mismatchCtx?.phase === 'wait') {
        startMismatchFixPhase(true);
        return;
      }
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
    const pref = getPreferredOrg?.();
    const nextRefKey = pref?.refKey || '';
    if (nextRefKey !== repl.lastAutoRefKey) {
      repl.lastAutoRefKey = nextRefKey;
      repl.userPickedOrg = false;
    }
    if (!repl.userPickedOrg && pref?.org) {
      repl.org = pref.org;
    }
    applyOrganismMeta();
    closeMolPopover();
    const hasDna = dna.length > 0;
    if (emptyBox) emptyBox.hidden = hasDna;
    if (stage) stage.hidden = !hasDna;
    if (hasDna) resetStage();
    if (!dialog.open) dialog.showModal();
  };

  if (bindOpenBtn) openBtn.addEventListener('click', openModal);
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

  openTxBridgeBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    if (dialog.open) dialog.close();
    onOpenTranscription?.();
  });

  createStudioTransport({
    rootEl: dialog,
    onTogglePlay: () => playBtn?.click(),
    onStepPrev: () => {
      if (backBtn && !backBtn.disabled) backBtn.click();
    },
    onStepNext: () => stepBtn?.click(),
    onReset: () => resetBtn?.click(),
    onSettingsChange: (detail) => {
      if (detail?.studioDefaultOrg === 'euk' || detail?.studioDefaultOrg === 'prok') {
        repl.org = detail.studioDefaultOrg;
        if (dialog.open) {
          applyOrganismMeta();
          resetStage();
        }
      }
    }
  });

  return {
    openModal,
    purgeStage: () => {
      clearTimers();
      setPlayUI(false);
      if (repl.layerEls) {
        Object.values(repl.layerEls).forEach((el) => {
          if (el) {
            el.innerHTML = '';
            el._lastPoolHtml = '';
          }
        });
      }
      repl.scenePool?.clear();
    }
  };
}

