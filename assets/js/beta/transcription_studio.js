/**
 * assets/js/beta/transcription_studio.js
 * Controlador interativo do "Estúdio de Transcrição & Splicing":
 * - RNA Pol II + TFIIH (Eucarioto) vs RNA Pol + σ70 (Procarioto)
 * - Bolha de transcrição contínua (~12 pb) com híbrido RNA:DNA (~8-9 pb) e ejeção de rNTP -> PPi
 * - Capeamento 5' (m7Gppp), Spliceossomo (GU–A–AG) com laço Lariat, Splicing Alternativo (Exon Skipping) e Cauda Poli-A
 * - Ponte direta para traduzir o RNAm maduro no Ribossomo 2.0
 */

import {
  TX_MODELS,
  buildPreMrnaModel,
  buildTxPopoverInfo
} from './dogma_engine.js';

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
  const speedSel = document.getElementById('tx-speed');
  const closeBtn = document.getElementById('tx-close-btn');

  const tx = {
    org: 'euk',
    altSplice: false,
    step: 0,
    playing: false,
    timer: 0,
    model: null
  };

  const getOrgMeta = () => TX_MODELS[tx.org] || TX_MODELS.euk;

  const clearTimer = () => {
    if (tx.timer) {
      clearTimeout(tx.timer);
      tx.timer = 0;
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
          ? 'TFIID/TBP reconhece a TATA Box (-30) e posiciona a RNA Pol II + TFIIH no sítio +1 antes da abertura da bolha.'
          : 'A subunidade σ⁷⁰ reconhece os boxes -35 (TTGACA) e -10 (TATAAT), recrutando a RNA Polimerase ao promotor.'
      };
    }
    if (step >= ph.elongStart && step <= ph.elongEnd) {
      const pct = Math.round((step / m.txSteps) * 100);
      const ntDone = Math.min(m.rawRna.length, Math.max(1, Math.round((step / m.txSteps) * m.rawRna.length)));
      return {
        badge: `Elongação (${pct}%)`,
        text: `${getOrgMeta().polName} desliza no sentido 3'→5' do molde, mantendo bolha aberta (~12 pb) e híbrido RNA:DNA (~8–9 pb) enquanto incorpora rNTPs (5'→3': ${ntDone}/${m.rawRna.length} nt codificantes).`
      };
    }
    if (tx.org === 'euk') {
      if (step === ph.cap5) {
        return {
          badge: "Capeamento 5' (m⁷G)",
          text: "Adição co-transcricional do Cap 5' (7-metilguanosina em ligação 5'–5') protegendo o pré-RNAm contra exonucleases e sinalizando o recrutamento do ribossomo 40S."
        };
      }
      if (step === ph.spliceInit) {
        return {
          badge: 'Spliceossomo (GU–A–AG)',
          text: tx.altSplice
            ? "Spliceossomo (U1/U2/U4–U6 snRNPs) reconhece os sinais 5'-GU, ponto de ramificação A e AG-3' — reguladores de Splicing Alternativo marcam o Éxon 2 para Exon Skipping."
            : "Spliceossomo (U1/U2/U4/U5/U6 snRNPs) acopla sobre as fronteiras éxon-íntron (doador 5'-GU, ponto de ramificação A e aceptor AG-3')."
        };
      }
      if (step === ph.spliceLariat) {
        return {
          badge: 'Excisão em Laço (Lariat)',
          text: tx.altSplice
            ? "Íntrons e o Éxon 2 (cassete) são excisados em intermediário Lariat (ligação 2'–5'); Éxon 1 e Éxon 3 são unidos diretamente (isoforma curta)!"
            : "O grupo 2'-OH da adenina (A) forma o laço Lariat (2'–5'), excisando Íntrons 1 e 2 enquanto Éxons 1, 2 e 3 são ligados com precisão de 1 nt."
        };
      }
      if (step === ph.polyA) {
        return {
          badge: 'Clivagem + Cauda Poli-A',
          text: "CPSF cliva o pré-RNAm após o sinal AAUAAA e a Poli-A Polimerase (PAP) adiciona a cauda poli-A (+AAA...3') independente de molde."
        };
      }
      return {
        badge: 'RNAm Maduro (Pronto p/ Tradução)',
        text: tx.altSplice
          ? `Maturação concluída (Isoforma Alternativa Éxons 1–3, ${m.matureMrna.length} nt codificantes): Cap 5' + Éxons 1+3 + Cauda Poli-A prontos para exportação nuclear e tradução 80S.`
          : `Maturação concluída (Isoforma Canônica Éxons 1–2–3, ${m.matureMrna.length} nt codificantes): Cap 5' + Éxons unidos + Cauda Poli-A prontos para o Ribossomo 80S.`
      };
    }
    if (step === ph.terminator) {
      return {
        badge: 'Terminador em Grampo',
        text: "Região rica em GC forma um grampo (hairpin) estável no RNA nascente que pausa a RNA Polimerase; o trato fraco rU:dA dissocia o transcrito."
      };
    }
    return {
      badge: 'RNAm Procariótico Pronto',
      text: `Transcrição concluída (${m.matureMrna.length} nt, sem íntrons/splicing): em bactérias, o ribossomo 70S pode traduzir o RNAm acoplado imediatamente!`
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

  const renderTxSvg = (step, m) => {
    if (!svgEl) return;
    const ph = m.phases;
    const isEuk = tx.org === 'euk';
    const meta = getOrgMeta();
    const elongFrac = step <= 0 ? 0 : Math.min(1, step / Math.max(1, m.txSteps));
    const polX = 165 + elongFrac * 455;
    const bubbleOpen = step >= 1 && step <= ph.elongEnd;
    const hasCap = isEuk && step >= ph.cap5;
    const showSplice = isEuk && step >= ph.spliceInit;
    const spliced = isEuk && step >= ph.spliceLariat;
    const hasPolyA = isEuk && step >= ph.polyA;
    const hasTerm = !isEuk && step >= ph.terminator;

    const parts = [];
    // Faixa superior: DNA + Promotor + Bolha de Transcrição + RNA Polimerase
    parts.push(`<rect x="14" y="14" width="792" height="148" rx="12" fill="var(--bg)" stroke="var(--border)" stroke-width="1"/>`);
    parts.push(`<text x="28" y="32" font-size="8.5" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">1. TRANSCRIÇÃO NO DNA (MOLDE 3'→5' · SÍNTESE RNA 5'→3')</text>`);

    // Promotor à esquerda
    parts.push(
      `<g class="dogma-svg-hit" data-tx-hit="promoter" tabindex="0" role="button" aria-label="Promotor ${meta.promoter}">`,
      `<rect x="36" y="72" width="102" height="32" rx="7" fill="color-mix(in srgb, var(--enz-topo) 18%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.6"/>`,
      `<text x="87" y="86" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isEuk ? 'TATA Box (-30)' : '-35 / -10 Box'}</text>`,
      `<text x="87" y="98" text-anchor="middle" font-size="6.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${isEuk ? 'TFIID + TFIIH' : 'Fator σ⁷⁰'}</text>`,
      `</g>`
    );

    // Esqueleto de DNA com bolha suave centrada em polX
    const bL = polX - 56;
    const bR = polX + 56;
    const bulge = bubbleOpen ? 24 : 4;
    parts.push(
      `<path d="M 138 78 H ${bL.toFixed(1)} C ${(bL + 18).toFixed(1)} 78, ${(bL + 22).toFixed(1)} ${(78 - bulge).toFixed(1)}, ${polX.toFixed(1)} ${(78 - bulge).toFixed(1)} C ${(bR - 22).toFixed(1)} ${(78 - bulge).toFixed(1)}, ${(bR - 18).toFixed(1)} 78, ${bR.toFixed(1)} 78 H 768" fill="none" stroke="var(--tpl-top)" stroke-width="3.6" stroke-linecap="round"/>`,
      `<path d="M 138 98 H ${bL.toFixed(1)} C ${(bL + 18).toFixed(1)} 98, ${(bL + 22).toFixed(1)} ${(98 + bulge).toFixed(1)}, ${polX.toFixed(1)} ${(98 + bulge).toFixed(1)} C ${(bR - 22).toFixed(1)} ${(98 + bulge).toFixed(1)}, ${(bR - 18).toFixed(1)} 98, ${bR.toFixed(1)} 98 H 768" fill="none" stroke="var(--tpl-bot)" stroke-width="3.6" stroke-linecap="round"/>`
    );
    parts.push(`<text x="774" y="81" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="var(--tpl-top)">3' Codif.</text>`);
    parts.push(`<text x="774" y="102" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="var(--tpl-bot)">5' Molde</text>`);

    // Complexo RNA Polimerase envolvendo a bolha (envelope translúcido + rótulo clicável desobstruído no topo)
    const polOp = step > ph.elongEnd ? 0.55 : 0.96;
    parts.push(
      `<ellipse cx="${polX.toFixed(1)}" cy="92" rx="68" ry="44" fill="color-mix(in srgb, var(--accent) 14%, var(--surface))" stroke="var(--accent)" stroke-width="2" opacity="${polOp}" pointer-events="none"/>`,
      `<g class="dogma-svg-hit" data-tx-hit="rnapol" tabindex="0" role="button" aria-label="${meta.polFull}">`,
      `<rect x="${(polX - 46).toFixed(1)}" y="38" width="92" height="20" rx="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.8"/>`,
      `<text x="${polX.toFixed(1)}" y="51" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${meta.polName}</text>`,
      `</g>`
    );

    // Híbrido RNA:DNA (~8-9 pb) dentro da bolha + cauda 5' emergente + rNTP -> PPi
    if (step >= 1) {
      const hybL = polX - 38;
      const hybR = polX + 26;
      const showSlice = m.rawRna.slice(0, Math.max(3, Math.round(elongFrac * m.rawRna.length)));
      const tailLabel = showSlice.slice(-8);
      parts.push(
        `<g class="dogma-svg-hit" data-tx-hit="bubble" tabindex="0" role="button" aria-label="Bolha de transcrição e híbrido RNA:DNA">`,
        `<path d="M ${(hybL - 44).toFixed(1)} 146 Q ${(hybL - 12).toFixed(1)} 132, ${hybL.toFixed(1)} 104 H ${hybR.toFixed(1)}" fill="none" stroke="var(--base-u)" stroke-width="4" stroke-linecap="round"/>`,
        `<text x="${((hybL + hybR) / 2).toFixed(1)}" y="96" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${tailLabel}</text>`,
        `<text x="${(hybL - 48).toFixed(1)}" y="149" text-anchor="end" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">5' RNA</text>`,
        bubbleOpen ? `<text x="${(hybR + 10).toFixed(1)}" y="109" font-size="6.8" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-lig)">+rNTP → PPi</text>` : '',
        `</g>`
      );
    }

    // Faixa inferior: Processamento do pré-RNAm -> RNAm Maduro
    parts.push(`<rect x="14" y="172" width="792" height="126" rx="12" fill="var(--bg)" stroke="var(--border)" stroke-width="1"/>`);
    parts.push(`<text x="28" y="191" font-size="8.5" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">${isEuk ? "2. PROCESSAMENTO EUCARIÓTICO (CAP 5' · SPLICEOSSOMO · CAUDA POLI-A)" : "2. TRANSCRITO PROCARIÓTICO & TERMINADOR RHO-INDEPENDENTE"}</text>`);

    const trackY = 250;
    if (step === 0) {
      parts.push(`<text x="410" y="246" text-anchor="middle" font-size="10.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Avance para iniciar a síntese do RNA (5' → 3') e acompanhar o processamento</text>`);
    } else if (isEuk) {
      let curX = 48;
      // Cap 5'
      if (hasCap) {
        parts.push(
          `<g class="dogma-svg-hit" data-tx-hit="cap5" tabindex="0" role="button" aria-label="Cap 5' 7-metilguanosina">`,
          `<circle cx="${curX + 18}" cy="${trackY}" r="18" fill="color-mix(in srgb, var(--enz-topo) 24%, var(--surface))" stroke="var(--enz-topo)" stroke-width="2"/>`,
          `<text x="${curX + 18}" y="${trackY - 2}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">m⁷G</text>`,
          `<text x="${curX + 18}" y="${trackY + 8}" text-anchor="middle" font-size="6.2" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">Cap 5'</text>`,
          `</g>`
        );
        curX += 46;
      } else {
        parts.push(`<text x="${curX + 8}" y="${trackY + 4}" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">5'-</text>`);
        curX += 26;
      }

      if (!spliced) {
        // Pré-RNAm com Éxons + Íntrons (GU · A · AG) e Spliceossomo ativo em spliceInit
        m.segments.forEach((seg) => {
          const w = seg.kind === 'exon' ? 112 : 108;
          if (seg.kind === 'exon') {
            const dim = seg.skipped && showSplice ? 0.5 : 1;
            parts.push(
              `<g opacity="${dim}">`,
              `<rect x="${curX}" y="${trackY - 15}" width="${w}" height="30" rx="7" fill="color-mix(in srgb, var(--strand-lead) 20%, var(--surface))" stroke="var(--strand-lead)" stroke-width="2"/>`,
              `<text x="${curX + w / 2}" y="${trackY - 2}" text-anchor="middle" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${seg.label}</text>`,
              `<text x="${curX + w / 2}" y="${trackY + 9}" text-anchor="middle" font-size="6.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${seg.seq.slice(0, 9)}</text>`,
              `</g>`
            );
          } else {
            parts.push(
              `<g class="dogma-svg-hit" data-tx-hit="spliceosome" tabindex="0" role="button" aria-label="Spliceossomo sobre ${seg.label}">`,
              `<line x1="${curX}" y1="${trackY}" x2="${curX + w}" y2="${trackY}" stroke="var(--base-u)" stroke-width="3" stroke-dasharray="5 3"/>`,
              `<text x="${curX + 12}" y="${trackY - 7}" font-size="7" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">GU</text>`,
              `<circle cx="${curX + w / 2}" cy="${trackY}" r="7.5" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.6"/>`,
              `<text x="${curX + w / 2}" y="${trackY + 2.6}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">A</text>`,
              `<text x="${curX + w - 18}" y="${trackY - 7}" font-size="7" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">AG</text>`,
              showSplice ? `<ellipse cx="${curX + w / 2}" cy="${trackY - 22}" rx="42" ry="12" fill="color-mix(in srgb, var(--enz-primase) 20%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.6"/>` : '',
              showSplice ? `<text x="${curX + w / 2}" y="${trackY - 19}" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-primase)">U1·U2·U4/5/6</text>` : '',
              `</g>`
            );
          }
          curX += w + 8;
        });
      } else {
        // Éxons unidos + laços Lariat excisados flutuando acima!
        const keptExons = m.exons.filter(e => !e.skipped);
        keptExons.forEach((ex, idx) => {
          const w = 136;
          parts.push(
            `<rect x="${curX}" y="${trackY - 16}" width="${w}" height="32" rx="7" fill="color-mix(in srgb, var(--strand-lead) 24%, var(--surface))" stroke="var(--strand-lead)" stroke-width="2.2"/>`,
            `<text x="${curX + w / 2}" y="${trackY - 2}" text-anchor="middle" font-size="8.6" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${ex.label}</text>`,
            `<text x="${curX + w / 2}" y="${trackY + 10}" text-anchor="middle" font-size="7" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">${ex.seq.slice(0, 12)}</text>`
          );
          if (idx < keptExons.length - 1) {
            const lx = curX + w + 2;
            parts.push(
              `<g class="dogma-svg-hit" data-tx-hit="lariat" tabindex="0" role="button" aria-label="Íntron excisado em laço Lariat">`,
              `<path d="M ${lx} ${trackY - 24} C ${lx - 24} ${trackY - 56}, ${lx + 24} ${trackY - 56}, ${lx + 4} ${trackY - 26} L ${lx + 16} ${trackY - 22}" fill="none" stroke="var(--base-u)" stroke-width="2.2" stroke-dasharray="3 2"/>`,
              `<text x="${lx}" y="${trackY - 50}" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${m.altSplice ? 'Lariat (Íntrons+Éxon 2)' : 'Laço Lariat (2\'-5\')'}</text>`,
              `</g>`
            );
          }
          curX += w + 4;
        });

        // Cauda Poli-A
        if (hasPolyA) {
          parts.push(
            `<g class="dogma-svg-hit" data-tx-hit="polya" tabindex="0" role="button" aria-label="Clivagem AAUAAA e Cauda Poli-A">`,
            `<rect x="${curX + 6}" y="${trackY - 14}" width="138" height="28" rx="14" fill="color-mix(in srgb, var(--enz-lig) 24%, var(--surface))" stroke="var(--enz-lig)" stroke-width="2"/>`,
            `<text x="${curX + 75}" y="${trackY - 1}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--text)">AAUAAA · AAAAAAAA-3'</text>`,
            `<text x="${curX + 75}" y="${trackY + 9}" text-anchor="middle" font-size="6.2" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Cauda Poli-A (PAP)</text>`,
            `</g>`
          );
        }
      }
    } else {
      // Procarioto: RNAm contínuo sem íntrons + Grampo Terminador GC + UUUUU
      const barW = Math.max(120, Math.round(elongFrac * 470));
      parts.push(`<rect x="52" y="${trackY - 15}" width="${barW}" height="30" rx="8" fill="color-mix(in srgb, var(--strand-lead) 20%, var(--surface))" stroke="var(--strand-lead)" stroke-width="2"/>`);
      parts.push(`<text x="${52 + barW / 2}" y="${trackY + 4}" text-anchor="middle" font-size="8.6" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">5' RNAm Procariótico (sem íntrons · ${m.matureMrna.length} nt) 3'</text>`);
      if (hasTerm) {
        const hx = 52 + barW + 26;
        parts.push(
          `<g class="dogma-svg-hit" data-tx-hit="terminator" tabindex="0" role="button" aria-label="Terminador Rho-independente em grampo GC + UUUUU">`,
          `<path d="M ${hx - 24} ${trackY} H ${hx - 6} V ${trackY - 34} A 12 12 0 1 1 ${hx + 18} ${trackY - 34} V ${trackY} H ${hx + 84}" fill="none" stroke="var(--enz-hel)" stroke-width="3" stroke-linecap="round"/>`,
          `<text x="${hx + 6}" y="${trackY - 50}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-hel)">Grampo GC</text>`,
          `<text x="${hx + 54}" y="${trackY + 15}" text-anchor="middle" font-size="7.8" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">UUUUU-3'</text>`,
          `</g>`
        );
      }
    }

    svgEl.innerHTML = parts.join('');
  };

  const renderState = () => {
    if (!tx.model || !tx.model.totalSteps) return;
    const m = tx.model;
    const clamped = Math.max(0, Math.min(m.totalSteps, tx.step));
    tx.step = clamped;

    const info = describeStep(clamped, m);
    if (hudPhaseEl) hudPhaseEl.textContent = `Etapa: ${info.badge}`;
    if (hudLenEl) hudLenEl.textContent = `RNA Maduro: ${m.matureMrna.length} nt`;
    if (hudIsoEl) {
      hudIsoEl.textContent = tx.org === 'prok'
        ? 'Isoforma: Policistrônico / Sem Splicing'
        : (tx.altSplice ? 'Isoforma: Alternativa (Éxons 1–3)' : 'Isoforma: Canônica (Éxons 1–2–3)');
    }
    if (statusEl) statusEl.textContent = info.text;
    if (scrubber) {
      scrubber.max = String(m.totalSteps);
      scrubber.value = String(clamped);
    }
    if (scrubberLabel) scrubberLabel.textContent = `Etapa ${clamped} / ${m.totalSteps}`;
    if (backBtn) backBtn.disabled = clamped <= 0;

    renderMatureStrip(clamped, m);
    renderTxSvg(clamped, m);
  };

  const rebuildModel = (resetStep = true) => {
    const dna = getDna?.() || '';
    tx.model = buildPreMrnaModel(dna, { org: tx.org, altSplice: tx.altSplice });
    const hasDna = tx.model.totalSteps > 0;
    if (emptyBox) emptyBox.hidden = hasDna;
    if (stage) stage.hidden = !hasDna;
    syncOrgUI();
    if (!hasDna) return;
    if (resetStep) tx.step = 0;
    renderState();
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
      tx.step = Math.min(tx.model.totalSteps, tx.step + 1);
      renderState();
      if (tx.step >= tx.model.totalSteps) setPlayUI(false);
      else scheduleNext();
    }, ms);
  };

  const openModal = () => {
    clearTimer();
    setPlayUI(false);
    closePopover();
    rebuildModel(true);
    if (!dialog.open) dialog.showModal();
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimer(); setPlayUI(false); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimer(); setPlayUI(false); });
  popCloseBtn?.addEventListener('click', closePopover);

  demoBtn?.addEventListener('click', async () => {
    await onLoadDemo?.();
    openModal();
  });

  orgEukBtn?.addEventListener('click', () => {
    clearTimer();
    setPlayUI(false);
    tx.org = 'euk';
    closePopover();
    rebuildModel(true);
  });
  orgProkBtn?.addEventListener('click', () => {
    clearTimer();
    setPlayUI(false);
    tx.org = 'prok';
    closePopover();
    rebuildModel(true);
  });
  altToggle?.addEventListener('change', () => {
    tx.altSplice = Boolean(altToggle.checked);
    rebuildModel(false);
  });

  openRiboBtn?.addEventListener('click', () => {
    clearTimer();
    setPlayUI(false);
    dialog.close();
    onOpenRibosome?.();
  });

  scrubber?.addEventListener('input', () => {
    clearTimer();
    setPlayUI(false);
    tx.step = Number(scrubber.value || 0);
    renderState();
  });

  playBtn?.addEventListener('click', () => {
    if (tx.playing) {
      clearTimer();
      setPlayUI(false);
      return;
    }
    if (!tx.model || !tx.model.totalSteps) return;
    if (tx.step >= tx.model.totalSteps) {
      tx.step = 0;
      renderState();
    }
    setPlayUI(true);
    scheduleNext();
  });

  stepBtn?.addEventListener('click', () => {
    clearTimer();
    setPlayUI(false);
    if (!tx.model) return;
    tx.step = tx.step >= tx.model.totalSteps ? 0 : tx.step + 1;
    renderState();
  });

  backBtn?.addEventListener('click', () => {
    clearTimer();
    setPlayUI(false);
    if (tx.step <= 0) return;
    tx.step--;
    renderState();
  });

  resetBtn?.addEventListener('click', () => {
    clearTimer();
    setPlayUI(false);
    closePopover();
    tx.step = 0;
    renderState();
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
