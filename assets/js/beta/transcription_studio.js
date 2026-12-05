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

import {
  TX_MODELS,
  TX_CHECKPOINTS,
  buildPreMrnaModel,
  buildTxPopoverInfo
} from './dogma_engine.js';

const BASE_COLORS = {
  A: 'var(--base-a)',
  T: 'var(--base-t)',
  C: 'var(--base-c)',
  G: 'var(--base-g)',
  U: 'var(--base-u)'
};

const GROOVE_OFFSET = 2.38;

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(0.0001, e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Forma chave-fechadura idêntica à Replicação (ancorada em x, yAttach crescendo na direção sgn = +1 ou -1)
function keyBasePath(cx, yAttach, hLen, sgn, b) {
  const hw = 6.2;
  const rel = Math.min(4.0, hLen * 0.34);
  const xL = (cx - hw).toFixed(1);
  const xR = (cx + hw).toFixed(1);
  const xM = cx.toFixed(1);
  const y0 = yAttach.toFixed(1);
  const yTip = (yAttach + sgn * hLen).toFixed(1);
  const ySh = (yAttach + sgn * Math.max(2.5, hLen - rel)).toFixed(1);
  if (b === 'C') return `M ${xL} ${y0} H ${xR} V ${ySh} L ${xM} ${yTip} L ${xL} ${ySh} Z`;
  if (b === 'G') return `M ${xL} ${y0} H ${xR} V ${yTip} L ${xM} ${ySh} L ${xL} ${yTip} Z`;
  if (b === 'A') {
    const yQ = (yAttach + sgn * (hLen + rel * 0.65)).toFixed(1);
    return `M ${xL} ${y0} H ${xR} V ${ySh} Q ${xM} ${yQ} ${xL} ${ySh} Z`;
  }
  const yQ = (yAttach + sgn * Math.max(2.0, hLen - rel * 1.65)).toFixed(1);
  return `M ${xL} ${y0} H ${xR} V ${yTip} Q ${xM} ${yQ} ${xL} ${yTip} Z`;
}

export function initTranscriptionController({ getDna, onLoadDemo, onOpenRibosome }) {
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
  const openRiboBtn = document.getElementById('tx-open-ribo-btn');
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
    step: 0,
    animStep: 0,
    playing: false,
    timer: 0,
    rafId: 0,
    cpIdx: 0,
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
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar'
      : '<i class="fas fa-play" aria-hidden="true"></i> Reproduzir';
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
    if (kickerEl) kickerEl.textContent = meta.kicker;
    if (orgEukBtn) {
      orgEukBtn.classList.toggle('active', tx.org === 'euk');
      orgEukBtn.setAttribute('aria-pressed', String(tx.org === 'euk'));
    }
    if (orgProkBtn) {
      orgProkBtn.classList.toggle('active', tx.org === 'prok');
      orgProkBtn.setAttribute('aria-pressed', String(tx.org === 'prok'));
    }
    if (altWrap) altWrap.hidden = tx.org !== 'euk';
  };

  const describeStep = (step, m) => {
    const ph = m.phases;
    if (step === ph.promoter) {
      return {
        badge: 'Promotor (Complexo Fechado)',
        text: tx.org === 'euk'
          ? 'TFIID/TBP reconhece a TATA Box (-30) e posiciona a RNA Pol II + TFIIH sobre o sítio +1; a dupla-hélice B-DNA ainda está intacta.'
          : 'A subunidade σ⁷⁰ reconhece os boxes -35 (TTGACA) e -10 (TATAAT / Pribnow), ancorando a RNA Polimerase no sítio +1.'
      };
    }
    if (tx.org === 'euk' && step === ph.cap5) {
      return {
        badge: "Elongação + Cap 5' (Co-transcricional)",
        text: "Enquanto a RNA Pol II ainda alonga o transcrito, a enzima capeadora adiciona o Cap 5' (7-metilguanosina em ligação 5'–5') à ponta emergente para protegê-la e recrutar o ribossomo 40S."
      };
    }
    if (step >= ph.elongStart && step <= ph.elongEnd) {
      const pct = Math.round((step / m.txSteps) * 100);
      const ntDone = Math.min(m.rawRna.length, Math.max(1, Math.round((step / m.txSteps) * m.rawRna.length)));
      return {
        badge: `Elongação (${pct}%)`,
        text: tx.org === 'euk'
          ? `TFIIH fosforila a cauda CTD; RNA Pol II desliza 3'→5' no molde abrindo bolha (~12 pb), mantendo híbrido RNA:DNA (~8 pb) com entrada de rNTP→PPi (${ntDone}/${m.rawRna.length} nt) e re-enrolando o DNA atrás.`
          : `Fator σ⁷⁰ dissocia-se após o escape do promotor; RNA Pol polimeriza rNTP→PPi (5'→3': ${ntDone}/${m.rawRna.length} nt) mantendo híbrido RNA:DNA dentro da bolha e re-enrolando o DNA atrás.`
      };
    }
    if (tx.org === 'euk') {
      if (step === ph.spliceInit) {
        return {
          badge: 'Spliceossomo (GU–A–AG)',
          text: tx.altSplice
            ? "Spliceossomo (U1/U2/U4–U6 snRNPs) ancora sobre 5'-GU, ponto de ramificação A e AG-3' — fatores reguladores de Splicing Alternativo marcam o Éxon 2 para Exon Skipping."
            : "Spliceossomo (U1/U2/U4/U5/U6 snRNPs) reconhece os nucleotídeos conservados 5'-GU, ponto de ramificação A e aceptor AG-3' nas fronteiras íntron-éxon."
        };
      }
      if (step === ph.spliceLariat) {
        return {
          badge: 'Excisão em Laço (Lariat)',
          text: tx.altSplice
            ? "Ataque 2'-OH da Adenina (A) sobre 5'-GU fecha o laço Lariat (2'–5'), excisando Íntrons + Éxon 2 (cassete) enquanto Éxons 1 e 3 se ligam diretamente!"
            : "Ataque nucleofílico 2'-OH da Adenina (A) fecha o laço Lariat (ligação 2'–5'), excisando Íntrons 1 e 2 e unindo Éxons 1, 2 e 3 sem erro de quadro."
        };
      }
      if (step === ph.polyA) {
        return {
          badge: 'Clivagem + Cauda Poli-A',
          text: "CPSF cliva o pré-RNAm após 5'-AAUAAA-3' e a Poli-A Polimerase (PAP) adiciona esferas de adenina (+AAA...3') garantindo estabilidade e exportação pelo poro nuclear."
        };
      }
      return {
        badge: 'RNAm Maduro (Pronto p/ Tradução)',
        text: tx.altSplice
          ? `Maturação concluída (Isoforma Alternativa Éxons 1–3, ${m.matureMrna.length} nt): Cap 5' + Éxons 1+3 + Cauda Poli-A prontos para exportação e Tradução 80S.`
          : `Maturação concluída (Isoforma Canônica Éxons 1–2–3, ${m.matureMrna.length} nt): Cap 5' + Éxons 1–2–3 + Cauda Poli-A prontos para o Ribossomo 80S.`
      };
    }
    if (step === ph.terminator) {
      return {
        badge: 'Terminador em Grampo',
        text: "Região rica em GC dobra-se em grampo (hairpin) estável pausando a RNA Polimerase; o pareamento fraco rU:dA libera o RNAm imediatamente."
      };
    }
    return {
      badge: 'RNAm Procariótico Pronto',
      text: `Transcrição concluída (${m.matureMrna.length} nt, sem íntrons/splicing): em bactérias, o ribossomo 70S acopla-se imediatamente para traduzir!`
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
  };

  // Cena SVG 3D contínua movida por animStep (rAF 60fps)
  const renderTxSvg = (animStep, m) => {
    if (!svgEl) return;
    const ph = m.phases;
    const isEuk = tx.org === 'euk';
    const meta = getOrgMeta();
    const elongFrac = animStep <= 0 ? 0 : Math.min(1, animStep / Math.max(1, m.txSteps));
    const openT = smoothstep(0.05, 0.85, animStep) * (1 - smoothstep(ph.elongEnd + 0.15, ph.elongEnd + 0.95, animStep));
    const stepFrac = animStep - Math.floor(animStep);

    const dnaX0 = 132;
    const dnaX1 = 768;
    const dnaMidY = 94;
    const polX = 186 + elongFrac * 498;
    const bubHalf = 74;

    const backLayer = [];
    const rungLayer = [];
    const frontLayer = [];
    const enzLayer = [];

    // ─── FAIXA 1: DUPLA-HÉLICE B-DNA 3D + BOLHA DE TRANSCRIÇÃO DESLIZANTE ───
    backLayer.push(`<rect x="12" y="10" width="796" height="162" rx="12" fill="var(--bg)" stroke="var(--border)" stroke-width="1"/>`);
    backLayer.push(`<text x="26" y="27" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">1. TRANSCRIÇÃO NO B-DNA 3D (MOLDE 3'→5' · SÍNTESE RNA 5'→3' · RE-ENROLAMENTO TRASEIRO)</text>`);

    // Promotor (-30 TATA Box ou -35/-10 Pribnow)
    enzLayer.push(
      `<g class="dogma-svg-hit" data-tx-hit="promoter" tabindex="0" role="button" aria-label="Promotor ${meta.promoter}">`,
      `<rect x="26" y="76" width="98" height="36" rx="8" fill="color-mix(in srgb, var(--enz-topo) 16%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.6"/>`,
      `<text x="75" y="91" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isEuk ? 'TATA Box (-30)' : '-35 / -10 Box'}</text>`,
      `<text x="75" y="104" text-anchor="middle" font-size="6.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${isEuk ? 'TFIID / TBP' : 'Pribnow (σ⁷⁰)'}</text>`,
      `</g>`
    );

    // Amostragem 3D B-DNA com abertura suave na bolha centrada em polX
    const stepPx = 4;
    const wHelix = Math.PI / 68;
    const pts = [];
    for (let x = dnaX0; x <= dnaX1; x += stepPx) {
      const dist = Math.abs(x - polX);
      const bubEnv = openT * (1 - smoothstep(bubHalf - 18, bubHalf + 18, dist));
      const phi = (x - dnaX0) * wHelix + 0.4;
      const ampHel = 20;
      const yHelTop = dnaMidY - ampHel * Math.cos(phi);
      const yHelBot = dnaMidY - ampHel * Math.cos(phi + GROOVE_OFFSET);
      const yBubTop = dnaMidY - 38;
      const yBubBot = dnaMidY + 34;
      const yTop = yHelTop * (1 - bubEnv) + yBubTop * bubEnv;
      const yBot = yHelBot * (1 - bubEnv) + yBubBot * bubEnv;
      const dTop = Math.sin(phi) * (1 - bubEnv);
      const dBot = Math.sin(phi + GROOVE_OFFSET) * (1 - bubEnv);
      pts.push({ x, yTop, yBot, dTop, dBot, bubEnv });
    }

    // Desenho 3D das fitas fosfodiéster por segmentos de profundidade (oclusão real)
    for (let k = 0; k < pts.length - 1; k++) {
      const p0 = pts[k];
      const p1 = pts[k + 1];
      const topFront = (p0.dTop + p1.dTop) >= (p0.dBot + p1.dBot);
      const sTop = `<line x1="${p0.x}" y1="${p0.yTop.toFixed(1)}" x2="${p1.x}" y2="${p1.yTop.toFixed(1)}" stroke="var(--tpl-top)" stroke-width="5.2" stroke-linecap="round"/>`;
      const sBot = `<line x1="${p0.x}" y1="${p0.yBot.toFixed(1)}" x2="${p1.x}" y2="${p1.yBot.toFixed(1)}" stroke="var(--tpl-bot)" stroke-width="5.2" stroke-linecap="round"/>`;
      const haloTop = `<line x1="${p0.x}" y1="${p0.yTop.toFixed(1)}" x2="${p1.x}" y2="${p1.yTop.toFixed(1)}" stroke="var(--surface)" stroke-width="7.8" stroke-linecap="round"/>`;
      const haloBot = `<line x1="${p0.x}" y1="${p0.yBot.toFixed(1)}" x2="${p1.x}" y2="${p1.yBot.toFixed(1)}" stroke="var(--surface)" stroke-width="7.8" stroke-linecap="round"/>`;
      if (topFront) {
        backLayer.push(sBot);
        frontLayer.push(haloTop, sTop);
      } else {
        backLayer.push(sTop);
        frontLayer.push(haloBot, sBot);
      }
    }

    // Bases chave-fechadura reais + contas de fosfato ancoradas ao longo do DNA
    const dnaLen = Math.max(1, m.templateDna.length);
    const basePitch = 18;
    const totalCols = Math.floor((dnaX1 - dnaX0 - 16) / basePitch);
    const hybridBases = [];
    for (let c = 0; c <= totalCols; c++) {
      const bx = dnaX0 + 10 + c * basePitch;
      const sampleIdx = Math.min(pts.length - 1, Math.max(0, Math.round((bx - dnaX0) / stepPx)));
      const sp = pts[sampleIdx];
      const seqIdx = c % dnaLen;
      const botB = m.templateDna[seqIdx];
      const topB = m.codingDna[seqIdx];
      const rnaB = m.rawRna[seqIdx];

      // Contas de fosfato ancoradas exatamente sobre as fitas
      frontLayer.push(
        `<circle cx="${bx}" cy="${sp.yTop.toFixed(1)}" r="2.2" fill="var(--surface)" stroke="var(--tpl-top)" stroke-width="1"/>`,
        `<circle cx="${bx}" cy="${sp.yBot.toFixed(1)}" r="2.2" fill="var(--surface)" stroke="var(--tpl-bot)" stroke-width="1"/>`
      );

      const gapY = sp.yBot - sp.yTop;
      if (sp.bubEnv > 0.55) {
        // Dentro da bolha aberta: bases da fita codificante (em cima, despareadas) e molde (embaixo, pareadas com RNA!)
        rungLayer.push(
          `<path d="${keyBasePath(bx, sp.yTop + 2, 13, 1, topB)}" fill="${BASE_COLORS[topB]}" opacity="0.88"/>`,
          `<text x="${bx}" y="${(sp.yTop + 11.5).toFixed(1)}" text-anchor="middle" font-size="6.4" font-weight="800" font-family="var(--font-mono)" fill="#fff">${topB}</text>`,
          `<path d="${keyBasePath(bx, sp.yBot - 2, 13, -1, botB)}" fill="${BASE_COLORS[botB]}"/>`,
          `<text x="${bx}" y="${(sp.yBot - 6.5).toFixed(1)}" text-anchor="middle" font-size="6.4" font-weight="800" font-family="var(--font-mono)" fill="#fff">${botB}</text>`
        );
        // Híbrido RNA:DNA (~7–8 pb dentro da bolha à esquerda do sítio ativo polX + 26)
        if (bx >= polX - 60 && bx <= polX + 24) {
          hybridBases.push({ bx, yMolde: sp.yBot, rnaB, botB });
        }
      } else if (Math.abs(gapY) > 13) {
        // Trecho helicoidal 3D intacto (antes ou re-enrolado depois da bolha)
        const sgn = gapY > 0 ? 1 : -1;
        const hHalf = Math.min(13, Math.abs(gapY) * 0.41);
        rungLayer.push(
          `<path d="${keyBasePath(bx, sp.yTop + sgn * 2, hHalf, sgn, topB)}" fill="${BASE_COLORS[topB]}" opacity="0.9"/>`,
          `<path d="${keyBasePath(bx, sp.yBot - sgn * 2, hHalf, -sgn, botB)}" fill="${BASE_COLORS[botB]}" opacity="0.9"/>`
        );
        if (hHalf >= 9.5) {
          rungLayer.push(
            `<text x="${bx}" y="${(sp.yTop + sgn * (hHalf * 0.55) + 2.2).toFixed(1)}" text-anchor="middle" font-size="5.8" font-weight="800" font-family="var(--font-mono)" fill="#fff">${topB}</text>`,
            `<text x="${bx}" y="${(sp.yBot - sgn * (hHalf * 0.55) + 2.2).toFixed(1)}" text-anchor="middle" font-size="5.8" font-weight="800" font-family="var(--font-mono)" fill="#fff">${botB}</text>`
          );
        }
      }
    }

    frontLayer.push(`<text x="774" y="83" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">3' Codif.</text>`);
    frontLayer.push(`<text x="774" y="108" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">5' Molde</text>`);

    // Envelope translúcido da RNA Polimerase + rótulo clicável desobstruído no topo
    const polOp = animStep > ph.elongEnd + 0.5 ? 0.52 : 0.96;
    backLayer.push(
      `<ellipse cx="${polX.toFixed(1)}" cy="${dnaMidY + 2}" rx="86" ry="54" fill="color-mix(in srgb, var(--accent) 13%, var(--surface))" stroke="var(--accent)" stroke-width="2" opacity="${polOp}" pointer-events="none"/>`
    );
    enzLayer.push(
      `<g class="dogma-svg-hit" data-tx-hit="rnapol" tabindex="0" role="button" aria-label="${meta.polFull}">`,
      `<rect x="${(polX - 54).toFixed(1)}" y="31" width="108" height="19" rx="9.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.8"/>`,
      `<text x="${polX.toFixed(1)}" y="43.5" text-anchor="middle" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${meta.polName}</text>`,
      `</g>`
    );

    // Cofator regulatório dinâmico: TFIIH fosforila CTD (Eucarioto) ou σ⁷⁰ dissocia-se após escape (Procarioto)
    if (isEuk && animStep > 0.1 && animStep <= ph.elongEnd + 0.5) {
      const ctdGlow = smoothstep(0.1, 0.9, animStep);
      enzLayer.push(
        `<g opacity="${ctdGlow.toFixed(2)}">`,
        `<path d="M ${(polX - 78).toFixed(1)} 72 Q ${(polX - 96).toFixed(1)} 64 ${(polX - 106).toFixed(1)} 74" fill="none" stroke="var(--enz-lig)" stroke-width="2.4" stroke-linecap="round"/>`,
        `<circle cx="${(polX - 106).toFixed(1)}" cy="74" r="6.5" fill="var(--enz-lig)"/>`,
        `<text x="${(polX - 106).toFixed(1)}" y="76.5" text-anchor="middle" font-size="6.4" font-weight="800" fill="var(--on-accent)">P</text>`,
        `<text x="${(polX - 106).toFixed(1)}" y="64" text-anchor="middle" font-size="6.2" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-lig)">CTD-P</text>`,
        `</g>`
      );
    } else if (!isEuk && animStep < 2.2) {
      const sigOff = smoothstep(0.4, 2.0, animStep);
      const sx = polX - 42 - sigOff * 52;
      const sy = 148 + sigOff * 14;
      const sOp = 1 - sigOff * 0.85;
      enzLayer.push(
        `<g opacity="${sOp.toFixed(2)}">`,
        `<ellipse cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" rx="15" ry="9" fill="color-mix(in srgb, var(--enz-primase) 22%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.5"/>`,
        `<text x="${sx.toFixed(1)}" y="${(sy + 2.8).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-primase)">σ⁷⁰</text>`,
        `</g>`
      );
    }

    // Híbrido RNA:DNA base-a-base com pontes de H + cauda 5' emergente + cinética rNTP -> PPi
    if (hybridBases.length > 0 && openT > 0.1) {
      const firstH = hybridBases[0];
      const lastH = hybridBases[hybridBases.length - 1];
      const yRna = dnaMidY - 2;
      const tailX = Math.max(dnaX0 - 4, firstH.bx - 56);
      const tailY = 152;
      enzLayer.push(
        `<g class="dogma-svg-hit" data-tx-hit="bubble" tabindex="0" role="button" aria-label="Bolha de transcrição e híbrido RNA:DNA (~8 pb)" opacity="${openT.toFixed(2)}">`,
        `<path d="M ${tailX.toFixed(1)} ${tailY} C ${(tailX + 26).toFixed(1)} ${tailY}, ${(firstH.bx - 22).toFixed(1)} ${yRna}, ${firstH.bx.toFixed(1)} ${yRna} H ${(lastH.bx + 4).toFixed(1)}" fill="none" stroke="var(--base-u)" stroke-width="4.4" stroke-linecap="round"/>`
      );
      hybridBases.forEach(({ bx, yMolde, rnaB, botB }) => {
        const hb = (botB === 'A' || botB === 'T') ? 2 : 3;
        enzLayer.push(
          `<circle cx="${bx}" cy="${yRna}" r="2" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1"/>`,
          `<path d="${keyBasePath(bx, yRna + 2, 13, 1, rnaB)}" fill="${BASE_COLORS[rnaB]}"/>`,
          `<text x="${bx}" y="${(yRna + 11.2).toFixed(1)}" text-anchor="middle" font-size="6.4" font-weight="800" font-family="var(--font-mono)" fill="#fff">${rnaB}</text>`
        );
        const dotY = (yRna + 16 + (yMolde - 15)) * 0.5;
        for (let d = 0; d < hb; d++) {
          const dx = bx + (d - (hb - 1) / 2) * 3.1;
          enzLayer.push(`<circle cx="${dx.toFixed(1)}" cy="${dotY.toFixed(1)}" r="1.15" fill="var(--muted)"/>`);
        }
      });
      enzLayer.push(
        `<text x="${(tailX - 5).toFixed(1)}" y="${tailY + 3}" text-anchor="end" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">5' RNA</text>`,
        `</g>`
      );

      // Cinética de entrada rNTP + ejeção PPi no sítio 3'-OH ativo
      if (animStep >= 0.4 && animStep <= ph.elongEnd) {
        const subT = stepFrac > 0.01 ? stepFrac : 0.45;
        const rntpX = lastH.bx + 26 + (1 - smoothstep(0.0, 0.55, subT)) * 28;
        const rntpY = yRna - 10 * (1 - smoothstep(0.0, 0.55, subT));
        const rntpOp = subT < 0.68 ? smoothstep(0.0, 0.25, subT) * (1 - smoothstep(0.45, 0.68, subT)) : 0;
        const ppiT = smoothstep(0.42, 0.96, subT);
        const ppiOp = subT > 0.42 ? (1 - smoothstep(0.74, 0.98, subT)) : 0;
        if (rntpOp > 0.05) {
          enzLayer.push(
            `<g opacity="${rntpOp.toFixed(2)}">`,
            `<rect x="${(rntpX - 16).toFixed(1)}" y="${(rntpY - 8).toFixed(1)}" width="32" height="15" rx="7.5" fill="var(--base-u)" stroke="var(--surface)" stroke-width="1.2"/>`,
            `<text x="${rntpX.toFixed(1)}" y="${(rntpY + 2).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="#fff">rNTP</text>`,
            `</g>`
          );
        }
        if (ppiOp > 0.05) {
          const px = lastH.bx + 28 + ppiT * 26;
          const py = yRna + 10 + ppiT * 18;
          enzLayer.push(
            `<g opacity="${ppiOp.toFixed(2)}">`,
            `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="var(--enz-lig)"/>`,
            `<circle cx="${(px + 7).toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="var(--enz-lig)"/>`,
            `<text x="${(px + 15).toFixed(1)}" y="${(py + 2.5).toFixed(1)}" font-size="6.6" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">PPi</text>`,
            `</g>`
          );
        }
      }
    }

    // ─── FAIXA 2: PROCESSAMENTO CO-TRANSCRICIONAL, SPLICEOSSOMO LARIAT & CAUDA POLI-A ───
    const procLayer = [];
    procLayer.push(`<rect x="12" y="182" width="796" height="122" rx="12" fill="var(--bg)" stroke="var(--border)" stroke-width="1"/>`);
    procLayer.push(`<text x="26" y="199" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">${isEuk ? "2. PROCESSAMENTO DO PRÉ-RNAm (CAP 5' · SPLICEOSSOMO GU–A–AG · LAÇO LARIAT · POLI-A)" : "2. TRANSCRITO PROCARIÓTICO CONTÍNUO & TERMINADOR RHO-INDEPENDENTE"}</text>`);

    const trackY = 264;
    if (animStep < 0.15) {
      procLayer.push(`<text x="410" y="254" text-anchor="middle" font-size="10" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Avance para abrir a bolha de transcrição e acompanhar a síntese e maturação do RNA</text>`);
    } else if (isEuk) {
      const capT = smoothstep(ph.cap5 - 0.85, ph.cap5, animStep);
      const spliceDockT = smoothstep(ph.spliceInit - 0.85, ph.spliceInit, animStep);
      const lariatT = smoothstep(ph.spliceLariat - 0.85, ph.spliceLariat, animStep);
      const polyAT = smoothstep(ph.polyA - 0.85, ph.polyA, animStep);

      let curX = 48;
      // Cap 5' descendo e acoplando suavemente na ponta 5'
      if (capT > 0.04) {
        const capY = trackY - (1 - capT) * 28;
        procLayer.push(
          `<g class="dogma-svg-hit" data-tx-hit="cap5" tabindex="0" role="button" aria-label="Cap 5' 7-metilguanosina" opacity="${capT.toFixed(2)}">`,
          `<circle cx="${curX + 18}" cy="${capY.toFixed(1)}" r="17" fill="color-mix(in srgb, var(--enz-topo) 24%, var(--surface))" stroke="var(--enz-topo)" stroke-width="2"/>`,
          `<text x="${curX + 18}" y="${(capY - 2).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">m⁷G</text>`,
          `<text x="${curX + 18}" y="${(capY + 8).toFixed(1)}" text-anchor="middle" font-size="6.2" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">Cap 5'</text>`,
          `</g>`
        );
        curX += 44;
      } else {
        procLayer.push(`<text x="${curX + 6}" y="${trackY + 4}" font-size="8.8" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">5'-</text>`);
        curX += 24;
      }

      // Morphing contínuo dos éxons se aproximando enquanto os íntrons curvam em Laço Lariat (2'–5')!
      const exonW = 122;
      const intronWFull = 104;
      const intronWCur = intronWFull * (1 - lariatT);
      let drawX = curX;
      m.segments.forEach((seg) => {
        if (seg.kind === 'exon') {
          const skipT = seg.skipped ? lariatT : 0;
          const wCur = exonW * (1 - skipT);
          const yLift = seg.skipped ? -38 * skipT : 0;
          const op = seg.skipped ? Math.max(0, 1 - skipT * 1.15) : 1;
          if (op > 0.05) {
            procLayer.push(
              `<g opacity="${op.toFixed(2)}">`,
              `<rect x="${drawX.toFixed(1)}" y="${(trackY - 15 + yLift).toFixed(1)}" width="${Math.max(40, wCur).toFixed(1)}" height="30" rx="7" fill="color-mix(in srgb, var(--strand-lead) 22%, var(--surface))" stroke="var(--strand-lead)" stroke-width="2"/>`,
              `<text x="${(drawX + Math.max(40, wCur) / 2).toFixed(1)}" y="${(trackY - 2 + yLift).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${seg.label}</text>`,
              `<text x="${(drawX + Math.max(40, wCur) / 2).toFixed(1)}" y="${(trackY + 9 + yLift).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">${seg.seq.slice(0, 10)}</text>`,
              `</g>`
            );
          }
          drawX += wCur + (skipT < 0.9 ? 4 : 0);
        } else {
          const midX = drawX + intronWCur * 0.5;
          if (lariatT < 0.92) {
            const archH = 10 + 36 * lariatT;
            const iOp = 1 - smoothstep(0.65, 0.95, lariatT);
            procLayer.push(
              `<g class="dogma-svg-hit" data-tx-hit="spliceosome" tabindex="0" role="button" aria-label="Spliceossomo sobre ${seg.label}" opacity="${iOp.toFixed(2)}">`,
              `<path d="M ${drawX.toFixed(1)} ${trackY} Q ${midX.toFixed(1)} ${(trackY - archH).toFixed(1)} ${(drawX + intronWCur).toFixed(1)} ${trackY}" fill="none" stroke="var(--base-u)" stroke-width="3.2" stroke-dasharray="5 3"/>`,
              `<text x="${(drawX + 11).toFixed(1)}" y="${(trackY - 7).toFixed(1)}" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">GU</text>`,
              `<circle cx="${midX.toFixed(1)}" cy="${(trackY - archH * 0.52).toFixed(1)}" r="7.5" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.6"/>`,
              `<text x="${midX.toFixed(1)}" y="${(trackY - archH * 0.52 + 2.6).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">A</text>`,
              `<text x="${(drawX + intronWCur - 16).toFixed(1)}" y="${(trackY - 7).toFixed(1)}" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">AG</text>`,
              spliceDockT > 0.08 ? `<ellipse cx="${midX.toFixed(1)}" cy="${(trackY - 22 - 12 * lariatT).toFixed(1)}" rx="44" ry="12" fill="color-mix(in srgb, var(--enz-primase) 22%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.6" opacity="${spliceDockT.toFixed(2)}"/>` : '',
              spliceDockT > 0.08 ? `<text x="${midX.toFixed(1)}" y="${(trackY - 19 - 12 * lariatT).toFixed(1)}" text-anchor="middle" font-size="6.6" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-primase)" opacity="${spliceDockT.toFixed(2)}">U1·U2·U4/5/6</text>` : '',
              `</g>`
            );
          }
          if (lariatT > 0.35) {
            const larOp = smoothstep(0.35, 0.85, lariatT);
            const ly = trackY - 22 - 18 * lariatT;
            procLayer.push(
              `<g class="dogma-svg-hit" data-tx-hit="lariat" tabindex="0" role="button" aria-label="Laço Lariat excisado" opacity="${larOp.toFixed(2)}">`,
              `<path d="M ${midX.toFixed(1)} ${(ly + 14).toFixed(1)} C ${(midX - 24).toFixed(1)} ${(ly - 16).toFixed(1)}, ${(midX + 24).toFixed(1)} ${(ly - 16).toFixed(1)}, ${(midX + 4).toFixed(1)} ${(ly + 12).toFixed(1)} L ${(midX + 16).toFixed(1)} ${(ly + 16).toFixed(1)}" fill="none" stroke="var(--base-u)" stroke-width="2.2" stroke-dasharray="3 2"/>`,
              `<text x="${midX.toFixed(1)}" y="${(ly - 12).toFixed(1)}" text-anchor="middle" font-size="6.6" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${m.altSplice ? 'Lariat (Íntrons+Éxon 2)' : "Laço Lariat (2'-5')"}</text>`,
              `</g>`
            );
          }
          drawX += intronWCur + (lariatT < 0.9 ? 4 : 0);
        }
      });

      // Cauda Poli-A (esferas A·A·A·A crescendo dinamicamente após AAUAAA)
      if (polyAT > 0.05) {
        const tailX = drawX + 8;
        const tailW = Math.round(142 * polyAT);
        procLayer.push(
          `<g class="dogma-svg-hit" data-tx-hit="polya" tabindex="0" role="button" aria-label="Clivagem AAUAAA e Cauda Poli-A" opacity="${polyAT.toFixed(2)}">`,
          `<rect x="${tailX.toFixed(1)}" y="${trackY - 14}" width="${Math.max(48, tailW)}" height="28" rx="14" fill="color-mix(in srgb, var(--enz-lig) 24%, var(--surface))" stroke="var(--enz-lig)" stroke-width="2"/>`,
          `<text x="${(tailX + Math.max(48, tailW) / 2).toFixed(1)}" y="${trackY - 1}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--text)">AAUAAA · AAAAAAAA-3'</text>`,
          `<text x="${(tailX + Math.max(48, tailW) / 2).toFixed(1)}" y="${trackY + 9}" text-anchor="middle" font-size="6.2" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Cauda Poli-A (PAP)</text>`,
          `</g>`
        );
      }
    } else {
      // Procarioto: RNAm contínuo crescendo com elongFrac + Grampo GC + UUUUU formando-se suavemente
      const termT = smoothstep(ph.terminator - 0.85, ph.terminator, animStep);
      const barW = Math.max(120, Math.round(elongFrac * 470));
      procLayer.push(`<rect x="46" y="${trackY - 15}" width="${barW}" height="30" rx="8" fill="color-mix(in srgb, var(--strand-lead) 22%, var(--surface))" stroke="var(--strand-lead)" stroke-width="2"/>`);
      procLayer.push(`<text x="${46 + barW / 2}" y="${trackY + 4}" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">5' RNAm Procariótico (sem íntrons · ${m.matureMrna.length} nt) 3'</text>`);
      if (termT > 0.05) {
        const hx = 46 + barW + 26;
        const hStem = 34 * termT;
        procLayer.push(
          `<g class="dogma-svg-hit" data-tx-hit="terminator" tabindex="0" role="button" aria-label="Terminador Rho-independente em grampo GC + UUUUU" opacity="${termT.toFixed(2)}">`,
          `<path d="M ${hx - 24} ${trackY} H ${hx - 6} V ${(trackY - hStem).toFixed(1)} A 12 12 0 1 1 ${hx + 18} ${(trackY - hStem).toFixed(1)} V ${trackY} H ${hx + 84}" fill="none" stroke="var(--enz-hel)" stroke-width="3.2" stroke-linecap="round"/>`,
          `<text x="${hx + 6}" y="${(trackY - hStem - 15).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-hel)">Grampo GC</text>`,
          `<text x="${hx + 54}" y="${trackY + 15}" text-anchor="middle" font-size="7.8" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">UUUUU-3'</text>`,
          `</g>`
        );
      }
    }

    svgEl.innerHTML = [...backLayer, ...rungLayer, ...frontLayer, ...enzLayer, ...procLayer].join('');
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
    renderMatureStrip(step, m);
  };

  const animateToStep = (targetStep, instant = false) => {
    if (!tx.model || !tx.model.totalSteps) return;
    const m = tx.model;
    const clamped = Math.max(0, Math.min(m.totalSteps, targetStep));
    tx.step = clamped;
    syncHudAndMeta(clamped, m);

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (instant || reduce || Math.abs(tx.animStep - clamped) < 0.001) {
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

  const scheduleNext = () => {
    if (!tx.playing || !tx.model) return;
    if (tx.step >= tx.model.totalSteps) {
      setPlayUI(false);
      return;
    }
    const ms = Number(speedSel?.value || 950);
    tx.timer = setTimeout(() => {
      if (!tx.playing) return;
      animateToStep(Math.min(tx.model.totalSteps, tx.step + 1), false);
      if (tx.step >= tx.model.totalSteps) setPlayUI(false);
      else scheduleNext();
    }, ms);
  };

  const openModal = () => {
    clearTimers();
    setPlayUI(false);
    closePopover();
    rebuildModel(true);
    if (!dialog.open) dialog.showModal();
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimers(); setPlayUI(false); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimers(); setPlayUI(false); });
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
  });
  orgProkBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    tx.org = 'prok';
    closePopover();
    rebuildModel(true);
  });
  altToggle?.addEventListener('change', () => {
    clearTimers();
    setPlayUI(false);
    tx.altSplice = Boolean(altToggle.checked);
    rebuildModel(false);
  });

  const openTxCheckpoint = () => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const q = TX_CHECKPOINTS[tx.cpIdx % TX_CHECKPOINTS.length];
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
  challengeBtn?.addEventListener('click', openTxCheckpoint);
  cpCloseBtn?.addEventListener('click', () => { if (cpCard) cpCard.hidden = true; });

  openRiboBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    dialog.close();
    onOpenRibosome?.();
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

  resetBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    closePopover();
    animateToStep(0, true);
  });

  svgWrap?.addEventListener('click', (e) => {
    const hit = e.target.closest?.('.dogma-svg-hit[data-tx-hit]');
    if (hit) {
      openPopover(hit.dataset.txHit);
      return;
    }
    if (!e.target.closest?.('#tx-mol-popover')) closePopover();
  });
  svgWrap?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const hit = e.target.closest?.('.dogma-svg-hit[data-tx-hit]');
    if (hit) {
      e.preventDefault();
      openPopover(hit.dataset.txHit);
    }
  });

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
