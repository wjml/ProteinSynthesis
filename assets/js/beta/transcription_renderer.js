/**
 * assets/js/beta/transcription_renderer.js
 * Motor SVG 3D contínuo da Transcrição (B-DNA + bolha deslizante) e Processamento do pré-RNAm (Cap 5', Lariat, Poli-A).
 */

import {
  GROOVE_OFFSET,
  BASE_COLORS,
  smoothstep,
  emitContouredBase,
  emitLocalRotatedBase,
  emitHBondDots,
  emitHelixRibbon,
  emitBackbonePhosphates,
  emitNucleotideSubstrate
} from './dna_glyphs.js';
import { build3dDefs, emit3dEnzymeBlob, edgeSlideTransform } from './svg_3d_defs.js';
import { createSvgScenePool } from './svg_scene_pool.js';

export function createTranscriptionRenderer({ svgEl, tx, getOrgMeta }) {
  let txLayers = null;
  let txPool = null;
  const ensureTxLayers = () => {
    if (!svgEl) return null;
    if (!txLayers || !svgEl.querySelector('#tx-layer-enz')) {
      svgEl.innerHTML = [
        '<defs>',
        build3dDefs('tx3d'),
        '  <linearGradient id="tx-grad-tbp" x1="0" y1="0" x2="1" y2="1">',
        '    <stop offset="0%" stop-color="var(--enz-topo)" stop-opacity="0.28"/>',
        '    <stop offset="100%" stop-color="var(--enz-topo)" stop-opacity="0.10"/>',
        '  </linearGradient>',
        '</defs>',
        '<g id="tx-layer-bg" data-layer="bg"></g>',
        '<g id="tx-layer-pol-back" data-layer="polBack"></g>',
        '<g id="tx-layer-back" data-layer="back"></g>',
        '<g id="tx-layer-rungs-back" data-layer="rungsBack"></g>',
        '<g id="tx-layer-halo" data-layer="halo"></g>',
        '<g id="tx-layer-rungs" data-layer="rungs"></g>',
        '<g id="tx-layer-front" data-layer="front"></g>',
        '<g id="tx-layer-rna" data-layer="rna"></g>',
        '<g id="tx-layer-enz" data-layer="enz"></g>',
        '<g id="tx-layer-proc" data-layer="proc"></g>'
      ].join('');
      txPool = createSvgScenePool(svgEl, ['bg', 'polBack', 'back', 'rungsBack', 'halo', 'rungs', 'front', 'rna', 'enz', 'proc']);
      txLayers = {
        bg: txPool.getLayer('bg'),
        polBack: txPool.getLayer('polBack'),
        back: txPool.getLayer('back'),
        rungsBack: txPool.getLayer('rungsBack'),
        halo: txPool.getLayer('halo'),
        rungs: txPool.getLayer('rungs'),
        front: txPool.getLayer('front'),
        rna: txPool.getLayer('rna'),
        enz: txPool.getLayer('enz'),
        proc: txPool.getLayer('proc')
      };
    }
    return txLayers;
  };

  // Cena SVG 3D contínua movida por animStep (rAF 60fps) em camadas <g> estáticas
  const renderTxSvg = (animStep, m) => {
    const layers = ensureTxLayers();
    if (!layers) return;
    const ph = m.phases;
    const isEuk = tx.org === 'euk';
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    const meta = getOrgMeta();
    const elongFrac = animStep <= 0 ? 0 : Math.min(1, animStep / Math.max(1, m.txSteps));
    const openT = smoothstep(0.05, 0.85, animStep) * (1 - smoothstep(ph.elongEnd + 0.15, ph.elongEnd + 0.95, animStep));
    const stepFrac = animStep - Math.floor(animStep);

    const dnaX0 = 132;
    const dnaMidY = 104;
    const dnaLen = Math.max(1, m.templateDna.length);
    const geneCols = dnaLen;
    const basePitch = 29;
    const geneEndX = dnaX0 + 14 + (geneCols - 1) * basePitch;
    const dnaX1 = Math.max(dnaX0 + 44, geneEndX + 18);
    const totalW = Math.max(920, dnaX1 + 74);
    const strandSpan = dnaX1 - dnaX0;
    const bubHalf = Math.min(96, Math.max(38, strandSpan * 0.42));
    const polRx = Math.min(92, Math.max(46, strandSpan * 0.42));
    const polStartX = Math.min(geneEndX, dnaX0 + Math.min(52, strandSpan * 0.28));
    const polEndX = Math.max(polStartX, geneEndX - Math.min(36, strandSpan * 0.16));
    const polX = polStartX + elongFrac * (polEndX - polStartX);

    svgEl.setAttribute('viewBox', `0 0 ${totalW} 396`);
    const wrapEl = svgEl.parentElement;
    if (wrapEl && wrapEl.dataset.viewMode === 'both') {
      svgEl.style.width = '';
      svgEl.style.height = '';
      svgEl.style.margin = '';
    } else if (wrapEl) {
      const availH = wrapEl.clientHeight || 360;
      const availW = wrapEl.clientWidth || 720;
      const pxPerUnit = Math.max(0.68, Math.min(1.0, (availH - 12) / 396));
      const renderW = Math.round(totalW * pxPerUnit);
      const renderH = Math.round(396 * pxPerUnit);
      svgEl.style.width = `${renderW}px`;
      svgEl.style.height = `${renderH}px`;
      svgEl.style.margin = renderW < availW ? '0 auto' : '0';
      if (renderW > availW + 6 && animStep > 0 && animStep <= ph.elongEnd + 0.5) {
        const targetScroll = Math.max(0, polX * pxPerUnit - availW * 0.48);
        if (Math.abs(wrapEl.scrollLeft - targetScroll) > 16) {
          wrapEl.scrollLeft = targetScroll;
        }
      }
    }

    const bgLayer = [];
    const polBackLayer = [];
    const backLayer = [];
    const rungsBackLayer = [];
    const rungLayer = [];
    const haloLayer = [];
    const frontLayer = [];
    const rnaLayer = [];
    const enzLayer = [];

    // ─── FAIXA 1: DUPLA-HÉLICE B-DNA 3D + BOLHA DE TRANSCRIÇÃO DESLIZANTE ───
    bgLayer.push(`<text x="16" y="20" font-size="9.0" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">1. TRANSCRIÇÃO NO B-DNA 3D (MOLDE 3'→5' · SÍNTESE RNA 5'→3' · RE-ENROLAMENTO TRASEIRO)</text>`);
    bgLayer.push(`<line x1="16" y1="206" x2="${totalW - 16}" y2="206" stroke="var(--border-subtle)" stroke-width="1" stroke-dasharray="4 4"/>`);

    // Promotor com TBP/TFIID esculpido em formato de sela (ou complexo σ⁷⁰) abraçando o DNA
    enzLayer.push(
      `<g class="dogma-svg-hit" data-tx-hit="promoter" tabindex="0" role="button" aria-label="Promotor ${meta.promoter}">`,
      `<path d="M 16 76 C 16 63, 39 61, 67 70 C 95 61, 118 63, 118 76 L 118 122 C 118 133, 95 133, 67 124 C 39 133, 16 133, 16 122 Z" fill="url(#tx-grad-tbp)" stroke="var(--enz-topo)" stroke-width="1.8"/>`,
      `<text x="67" y="95" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isBasic ? 'Início do Gene' : (isEuk ? 'TATA Box (-30)' : '-35 / -10 Box')}</text>`,
      `<text x="67" y="109" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? 'Promotor' : (isEuk ? 'Sela TBP / TFIID' : 'Pribnow (σ⁷⁰)')}</text>`,
      `</g>`
    );

    // Amostragem 3D B-DNA (10,4 pb/volta idêntico à Replicação) encerrada exatamente no comprimento real da fita
    const stepPx = 4;
    const wHelix = Math.PI / (5.2 * basePitch);
    const pts = [];
    const pushHelixPt = (x) => {
      const dist = Math.abs(x - polX);
      const bubEnv = openT * (1 - smoothstep(bubHalf - 20, bubHalf + 18, dist));
      const phi = (x - dnaX0) * wHelix + 0.35;
      const ampHel = 26;
      const yHelTop = dnaMidY - ampHel * Math.cos(phi);
      const yHelBot = dnaMidY - ampHel * Math.cos(phi + GROOVE_OFFSET);
      const yBubTop = dnaMidY - 40;
      const yBubBot = dnaMidY + 36;
      const yTop = yHelTop * (1 - bubEnv) + yBubTop * bubEnv;
      const yBot = yHelBot * (1 - bubEnv) + yBubBot * bubEnv;
      const dTop = Math.sin(phi) * (1 - bubEnv);
      const dBot = Math.sin(phi + GROOVE_OFFSET) * (1 - bubEnv);
      pts.push({ x, yTop, yBot, dTop, dBot, bubEnv });
    };
    for (let x = dnaX0; x <= dnaX1; x += stepPx) pushHelixPt(x);
    if (pts.length && pts[pts.length - 1].x < dnaX1 - 0.5) pushHelixPt(dnaX1);

    // Desenho 3D contínuo compartilhado via dna_glyphs.js (haloLayer abaixo de frontLayer)
    emitHelixRibbon(pts, true, 'var(--tpl-top)', backLayer, haloLayer, frontLayer);
    emitHelixRibbon(pts, false, 'var(--tpl-bot)', backLayer, haloLayer, frontLayer);

    // Interpolação linear sub-pixel (zero tremor ou descolamento de raiz nas rampas)
    const sampleAtX = (x) => {
      const f = Math.max(0, Math.min(pts.length - 1, (x - dnaX0) / stepPx));
      const i0 = Math.floor(f);
      const i1 = Math.min(pts.length - 1, i0 + 1);
      const t = f - i0;
      const a = pts[i0];
      const b = pts[i1];
      return {
        x,
        yTop: a.yTop + (b.yTop - a.yTop) * t,
        yBot: a.yBot + (b.yBot - a.yBot) * t,
        dTop: a.dTop + (b.dTop - a.dTop) * t,
        dBot: a.dBot + (b.dBot - a.dBot) * t,
        bubEnv: a.bubEnv + (b.bubEnv - a.bubEnv) * t
      };
    };

    // Nucleotídeos chave-fechadura contínuos em fórmula única (zero salto em bubEnv=0.52 e zero bases fantasma!)
    const totalCols = Math.min(geneCols - 1, Math.floor((dnaX1 - dnaX0 - 14) / basePitch));
    const hybridBases = [];
    const exitedRnaBases = [];
    let conduitSvg = '';
    const activeFrontX = Math.min(geneEndX + 2, polX + 54);
    const hybridLeftX = polX - 80;

    const txHw = Math.min(8.2, Math.max(6.2, basePitch * 0.28));
    for (let c = 0; c <= totalCols; c++) {
      const bx = dnaX0 + 14 + c * basePitch;
      if (bx > dnaX1 - 6 || c >= dnaLen) break;
      const spL = sampleAtX(bx - txHw);
      const sp = sampleAtX(bx);
      const spR = sampleAtX(bx + txHw);
      const px = bx - basePitch * 0.5;
      const botB = m.templateDna[c];
      const topB = m.codingDna[c];
      const rnaB = m.rawRna[c];

      // 1 fosfato unificado por ligação fosfodiéster (mesmo r=2.8 / stroke=1.55 da Replicação)
      if (c > 0 && px >= dnaX0) {
        const pPos = sampleAtX(px);
        emitBackbonePhosphates(backLayer, frontLayer, {
          x: px,
          yTop: pPos.yTop,
          yBot: pPos.yBot,
          frontTop: pPos.bubEnv > 0.42 || pPos.dTop >= 0,
          frontBot: pPos.bubEnv > 0.42 || pPos.dBot >= 0
        });
      }

      const spanTop = [spL.yTop, sp.yTop, spR.yTop];
      const spanBot = [spL.yBot, sp.yBot, spR.yBot];
      const gapY = sp.yBot - sp.yTop;
      const absGap = Math.abs(gapY);
      const sgn = gapY >= 0 ? 1 : -1;
      const splitT = smoothstep(46, 66, absGap);

      if (absGap >= 9.0 || splitT > 0.15) {
        const crossVis = splitT > 0.15 ? 1 : smoothstep(9.0, 16.5, absGap);
        const hbHalf = Math.min(4.2, Math.max(1.8, absGap * 0.14));
        const maxArm = 16.4;
        const pairedArm = Math.min(maxArm, Math.max(0, absGap * 0.5 - hbHalf));
        const hArm = pairedArm * (1 - splitT) + maxArm * splitT;
        const relief = Math.min(4.4, Math.max(1.2, hArm * 0.34));
        const hb = (botB === 'A' || botB === 'T') ? 2 : 3;
        const bubFade = smoothstep(0.15, 0.42, sp.bubEnv);
        const topIsBack = sp.bubEnv < 0.35 && sp.dTop < -0.15;
        const botIsBack = sp.bubEnv < 0.35 && sp.dBot < -0.15;
        const topOp = ((topIsBack ? 0.78 : 0.96) * (1 - bubFade) + 0.96 * bubFade) * crossVis;
        const botOp = ((botIsBack ? 0.78 : 0.98) * (1 - bubFade) + 0.98 * bubFade) * crossVis;
        const openRampT = smoothstep(46, 64, absGap);
        const degTop = Math.max(-52, Math.min(52, (Math.atan2(spR.yTop - spL.yTop, txHw * 2) * 180) / Math.PI)) * openRampT;
        const degBot = Math.max(-52, Math.min(52, (Math.atan2(spR.yBot - spL.yBot, txHw * 2) * 180) / Math.PI)) * openRampT;
        const topDest = topIsBack ? rungsBackLayer : rungLayer;
        const botDest = botIsBack ? rungsBackLayer : rungLayer;
        if (openRampT > 0.05 && Math.abs(degTop) > 1.5) {
          emitLocalRotatedBase(topDest, {
            x: bx, yAttach: sp.yTop, angleDeg: degTop, hLen: hArm, relief, hw: txHw, sgn,
            base: topB, col: BASE_COLORS[topB], opacity: topOp, fontSize: 7.6, maxAngle: 52
          });
        } else {
          emitContouredBase(topDest, {
            x: bx, span: spanTop, yTip: sp.yTop + sgn * hArm, relief, hw: txHw, sgn,
            base: topB, col: BASE_COLORS[topB], opacity: topOp, fontSize: 7.6
          });
        }
        if (openRampT > 0.05 && Math.abs(degBot) > 1.5) {
          emitLocalRotatedBase(botDest, {
            x: bx, yAttach: sp.yBot, angleDeg: degBot, hLen: hArm, relief, hw: txHw, sgn: -sgn,
            base: botB, col: BASE_COLORS[botB], opacity: botOp, fontSize: 7.6, maxAngle: 52
          });
        } else {
          emitContouredBase(botDest, {
            x: bx, span: spanBot, yTip: sp.yBot - sgn * hArm, relief, hw: txHw, sgn: -sgn,
            base: botB, col: BASE_COLORS[botB], opacity: botOp, fontSize: 7.6
          });
        }
        const hbFade = smoothstep(20, 28, absGap) * (1 - smoothstep(50, 68, absGap));
        if (hbFade > 0.04) {
          emitHBondDots(rungLayer, {
            x: bx, yCenter: (sp.yTop + sp.yBot) * 0.5, hbCount: hb,
            opacity: 0.82 * hbFade, radius: 1.25, spacing: 3.3
          });
        }
      }
      if (sp.bubEnv > 0.30 && bx >= hybridLeftX && bx <= activeFrontX) {
        hybridBases.push({ bx, yMolde: sp.yBot, rnaB, botB, c, bubEnv: sp.bubEnv });
      }
      // Registra bases já transcritas que saíram pelo canal de saída da RNA Pol (cauda 5' completa!)
      if (openT > 0.12 && bx < hybridLeftX && bx >= dnaX0 + 12) {
        exitedRnaBases.push({ bx, rnaB, c });
      }
    }

    const endPt = pts[pts.length - 1] || { yTop: dnaMidY - 14, yBot: dnaMidY + 14 };
    let yEndTop = endPt.yTop;
    let yEndBot = endPt.yBot;
    if (Math.abs(yEndBot - yEndTop) < 18) {
      const mid = (yEndTop + yEndBot) * 0.5;
      yEndTop = mid - 11;
      yEndBot = mid + 11;
    }
    const rightLblX = Math.min(856, dnaX1 + 8).toFixed(1);
    frontLayer.push(`<text x="124" y="68" text-anchor="end" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5' Codif.</text>`);
    frontLayer.push(`<text x="124" y="148" text-anchor="end" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3' Molde</text>`);
    frontLayer.push(`<text x="${rightLblX}" y="${(yEndTop + 3).toFixed(1)}" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">3' Codif.</text>`);
    frontLayer.push(`<text x="${rightLblX}" y="${(yEndBot + 3).toFixed(1)}" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">5' Molde</text>`);

    // Silhueta bilobada 3D unificada (emit3dEnzymeBlob) com dissociação fluida rumo à borda superior-direita
    const termLiftT = animStep >= ph.elongEnd + 0.35 ? smoothstep(ph.elongEnd + 0.35, m.totalSteps, animStep) : 0;
    const polTermSlide = edgeSlideTransform({
      enterT: 1,
      exitT: termLiftT,
      toX: 38,
      toY: -32,
      minOp: 0.42
    });
    const polOp = termLiftT > 0 ? Math.min(0.96, polTermSlide.op) : 0.96;
    polBackLayer.push(`<g transform="${polTermSlide.transform}" opacity="${polOp.toFixed(2)}" pointer-events="none">`);
    emit3dEnzymeBlob(polBackLayer, {
      cx: polX, cy: dnaMidY, rx: polRx, ry: 54, bilobed: true,
      fill: 'url(#tx3d-rad-accent)', stroke: 'var(--accent)', strokeWidth: 2.2,
      opacity: 0.96, shadowFilter: 'url(#tx3d-shadow)'
    });
    polBackLayer.push(
      // Luva do canal de saída do ssRNA na parede inferior-esquerda da RNA Pol
      `<path d="M ${(polX - polRx + 4).toFixed(1)} ${dnaMidY + 22} Q ${(polX - polRx + 16).toFixed(1)} ${dnaMidY + 48} ${(polX - polRx + 32).toFixed(1)} ${dnaMidY + 52}" fill="none" stroke="var(--accent)" stroke-width="3.2" stroke-linecap="round" opacity="0.55"/>`,
      !isBasic ? `<circle cx="${(polX + Math.min(70, polRx - 14)).toFixed(1)}" cy="${dnaMidY - 46}" r="8.2" fill="color-mix(in srgb, var(--enz-lig) 20%, var(--surface))" stroke="var(--enz-lig)" stroke-width="1.3"/>` : '',
      !isBasic ? `<text x="${(polX + Math.min(70, polRx - 14)).toFixed(1)}" y="${dnaMidY - 43.2}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">Mg²⁺</text>` : '',
      `</g>`
    );
    const shownPolName = isBasic ? 'Copiadora RNA' : ((!isEuk && animStep >= 1.5) ? 'RNA Pol (core)' : meta.polName);
    enzLayer.push(
      `<g class="dogma-svg-hit" data-tx-hit="rnapol" tabindex="0" role="button" aria-label="${meta.polFull}" transform="${polTermSlide.transform}" opacity="${polOp.toFixed(2)}">`,
      `<rect x="${(polX - 58).toFixed(1)}" y="34" width="116" height="21" rx="10.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.9"/>`,
      `<text x="${polX.toFixed(1)}" y="47.8" text-anchor="middle" font-size="8.8" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${shownPolName}</text>`,
      `</g>`,
      termLiftT > 0.6 ? `<g pointer-events="none"><rect x="${(polX - 48).toFixed(1)}" y="166" width="96" height="18" rx="9" fill="var(--success-soft)" stroke="var(--success)" stroke-width="1.3"/><text x="${polX.toFixed(1)}" y="177.8" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--success)">Terminação ✓</text></g>` : ''
    );

    // Cofator regulatório dinâmico: Código CTD (Ser5P iniciação -> Ser2P elongação/splicing) sem colisão com RNA Pol II
    if (isEuk && !isBasic && animStep > 0.1 && animStep <= ph.elongEnd + 0.5) {
      const ctdGlow = smoothstep(0.1, 0.9, animStep);
      const ctdX = Math.max(158, polX - 102);
      const ctdSer2 = animStep >= ph.elongEnd * 0.45;
      const collidesPol = (ctdX + 34) > (polX - 60);
      const pillY = collidesPol ? 64 : 44;
      const dotY = collidesPol ? 84 : 66;
      enzLayer.push(
        `<g class="dogma-svg-hit" data-tx-hit="ctd" tabindex="0" role="button" aria-label="Código CTD da RNA Pol II (${ctdSer2 ? 'CTD-Ser2P' : 'CTD-Ser5P'})" opacity="${ctdGlow.toFixed(2)}">`,
        `<path d="M ${(polX - 82).toFixed(1)} 72 Q ${(polX - 94).toFixed(1)} ${dotY - 2} ${ctdX.toFixed(1)} ${dotY}" fill="none" stroke="var(--enz-lig)" stroke-width="2.4" stroke-linecap="round"/>`,
        `<circle cx="${ctdX.toFixed(1)}" cy="${dotY}" r="6.5" fill="var(--enz-lig)"/>`,
        `<text x="${ctdX.toFixed(1)}" y="${(dotY + 2.6).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" fill="var(--on-enz-lig)">P</text>`,
        `<rect x="${(ctdX - 32).toFixed(1)}" y="${pillY}" width="64" height="15" rx="7.5" fill="var(--surface)" stroke="var(--enz-lig)" stroke-width="1"/>`,
        `<text x="${ctdX.toFixed(1)}" y="${pillY + 10}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">${ctdSer2 ? 'CTD-Ser2P' : 'CTD-Ser5P'}</text>`,
        `</g>`
      );
    } else if (!isEuk && animStep < 2.2) {
      const sigOff = smoothstep(0.4, 2.0, animStep);
      const sigSlide = edgeSlideTransform({ enterT: 1, exitT: sigOff, toX: -135, toY: 85 });
      const sx = polX - 42 + sigSlide.dx;
      const sy = 152 + sigSlide.dy;
      enzLayer.push(
        `<g opacity="${sigSlide.opacity}">`,
        `<ellipse cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" rx="15" ry="9" fill="color-mix(in srgb, var(--enz-primase) 22%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.5"/>`,
        `<text x="${sx.toFixed(1)}" y="${(sy + 2.8).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-primase)">σ⁷⁰</text>`,
        `</g>`
      );
    }

    // Fita de RNA NASCENTE COMPLETA: híbrido RNA:DNA na bolha + fita simples helicoidal 3D fluida emergente
    const rnaOpenVis = smoothstep(0.22, 0.70, openT);
    if (hybridBases.length > 0 && rnaOpenVis > 0.04) {
      const firstH = hybridBases[0];
      const lastH = hybridBases[hybridBases.length - 1];
      const yRna = dnaMidY - 2;
      const yExitBase = 171;
      const exitAnchorX = Math.max(dnaX0 + 12, hybridLeftX + 6);

      const rnaPathPts = [];
      const tailStartX = exitedRnaBases.length ? Math.max(dnaX0 - 4, exitedRnaBases[0].bx - 12) : Math.max(dnaX0 - 4, firstH.bx - 36);
      const wRna = Math.PI / 52;
      const yRnaAt = (x) => {
        if (x >= exitAnchorX) return yRna;
        const tExit = smoothstep(exitAnchorX - 68, exitAnchorX, x);
        const phase = (x - dnaX0) * wRna - elongFrac * 4.2;
        const wave = 6.5 * Math.sin(phase) * (1 - tExit);
        return (yExitBase + wave) * (1 - tExit) + yRna * tExit;
      };
      const slopeDegAt = (x) => {
        const dy = yRnaAt(x + 3) - yRnaAt(x - 3);
        const deg = (Math.atan2(dy, 6) * 180) / Math.PI;
        return Math.max(-38, Math.min(38, deg));
      };
      for (let x = tailStartX; x <= lastH.bx + 6; x += 3) {
        const tExit = x >= exitAnchorX ? 1 : smoothstep(exitAnchorX - 68, exitAnchorX, x);
        const depth = Math.cos((x - dnaX0) * wRna - elongFrac * 4.2) * (1 - tExit);
        rnaPathPts.push([x, yRnaAt(x), depth]);
      }
      rnaPathPts.push([lastH.bx + 6, yRna, 1]);
      const rnaD = `M ${rnaPathPts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')}`;

      // Renderiza fita 3D modulada por profundidade + reflexo especular (mesma coesão visual do B-DNA)
      rnaLayer.push(
        `<g class="dogma-svg-hit" data-tx-hit="bubble" tabindex="0" role="button" aria-label="Fita de RNA nascente 5'→3' e híbrido RNA:DNA" opacity="${rnaOpenVis.toFixed(2)}">`,
        `<path d="${rnaD}" fill="none" stroke="var(--surface)" stroke-width="8.4" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="${rnaD}" fill="none" stroke="var(--base-u)" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>`
      );
      for (let k = 0; k < rnaPathPts.length - 1; k++) {
        const [x1, y1, d1] = rnaPathPts[k];
        const [x2, y2, d2] = rnaPathPts[k + 1];
        if ((d1 + d2) * 0.5 > 0.15) {
          rnaLayer.push(`<line x1="${x1.toFixed(1)}" y1="${(y1 - 0.8).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${(y2 - 0.8).toFixed(1)}" stroke="#fff" stroke-width="1.35" stroke-linecap="round" opacity="0.34"/>`);
        }
      }

      // Nucleotídeos na cauda 5' emergente rotacionados suavemente conforme saem do híbrido
      exitedRnaBases.forEach(({ bx, rnaB }, idx) => {
        const ry = yRnaAt(bx);
        const tEx = bx >= exitAnchorX ? 1 : smoothstep(exitAnchorX - 68, exitAnchorX, bx);
        const deg = slopeDegAt(bx) * (1 - tEx);
        const py = yRnaAt(bx - basePitch * 0.5);
        if (idx > 0) {
          rnaLayer.push(`<circle cx="${(bx - basePitch * 0.5).toFixed(1)}" cy="${py.toFixed(1)}" r="2.4" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.4"/>`);
        }
        emitLocalRotatedBase(rnaLayer, {
          x: bx, yAttach: ry, angleDeg: deg, hLen: 13.4, relief: 3.8, hw: Math.min(7.4, txHw), sgn: 1,
          base: rnaB, col: BASE_COLORS[rnaB], opacity: 0.96, fontSize: 7.5
        });
      });

      // Nucleotídeos do híbrido RNA:DNA dentro da bolha com fade progressivo (zero colisão 3-vias!)
      hybridBases.forEach(({ bx, yMolde, rnaB, botB, bubEnv }, idx) => {
        const rnaVis = smoothstep(0.30, 0.78, bubEnv);
        if (rnaVis <= 0.04) return;
        const hb = (botB === 'A' || botB === 'T') ? 2 : 3;
        if (idx > 0 || exitedRnaBases.length > 0) {
          const px = bx - basePitch * 0.5;
          rnaLayer.push(`<circle cx="${px.toFixed(1)}" cy="${yRnaAt(px).toFixed(1)}" r="2.6" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.5" opacity="${rnaVis.toFixed(2)}"/>`);
        }
        const availH = Math.max(6, Math.min(14.8, (yMolde - 17) - yRna));
        emitContouredBase(rnaLayer, {
          x: bx, span: [yRna, yRna, yRna], yTip: yRna + availH * rnaVis, relief: Math.min(3.9, availH * 0.28), hw: Math.min(7.6, txHw), sgn: 1,
          base: rnaB, col: BASE_COLORS[rnaB], opacity: 0.98 * rnaVis, fontSize: 7.5
        });
        const dotY = (yRna + availH + 2 + (yMolde - 16.2)) * 0.5;
        emitHBondDots(rnaLayer, { x: bx, yCenter: dotY, hbCount: hb, opacity: 0.85 * rnaVis, radius: 1.25, spacing: 3.3 });
      });

      // Ponta 5' da fita emergente + conduto físico contínuo conectando Faixa 1 → Faixa 2
      const tipY = yRnaAt(tailStartX);
      const conduitX0 = (isEuk && animStep >= ph.cap5 - 0.15) ? (tailStartX - 11) : (tailStartX - 4);
      const conduitX1 = isEuk ? 65 : 54;
      const conduitY1 = 333;
      if (isEuk && animStep >= ph.cap5 - 0.15) {
        rnaLayer.push(
          `<circle cx="${(tailStartX - 11).toFixed(1)}" cy="${tipY.toFixed(1)}" r="11" fill="url(#tx3d-bead-topo)" stroke="var(--surface)" stroke-width="1.5" filter="url(#tx3d-shadow)"/>`,
          `<text x="${(tailStartX - 11).toFixed(1)}" y="${(tipY + 2.8).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--on-enz-topo)">${isBasic ? "Capa" : "m⁷G"}</text>`
        );
      } else {
        rnaLayer.push(`<text x="${(tailStartX - 6).toFixed(1)}" y="${(tipY + 3).toFixed(1)}" text-anchor="end" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">5' RNA</text>`);
      }
      if (animStep >= 0.25) {
        conduitSvg = `<path d="M ${conduitX0.toFixed(1)} ${(tipY + 11).toFixed(1)} C 20 ${(tipY + 26).toFixed(1)}, 20 278, ${conduitX1} ${conduitY1}" fill="none" stroke="var(--base-u)" stroke-width="2.0" stroke-dasharray="5 3" opacity="${(0.72 * openT).toFixed(2)}"/>`;
      }
      rnaLayer.push(`</g>`);

      // Cinética de entrada rNTP 3-partes (unificada com Replicação via dna_glyphs.js) + ejeção de PPi
      const showRntpKinetics = tx.playing || stepFrac > 0.02;
      if (showRntpKinetics && animStep >= 0.4 && animStep <= ph.elongEnd) {
        const nextBase = m.rawRna[(lastH.c + 1) % dnaLen] || 'A';
        emitNucleotideSubstrate(enzLayer, {
          tx: lastH.bx + basePitch * 0.85,
          ty: yRna,
          base: nextBase,
          isRna: true,
          progress: stepFrac,
          dirY: -1,
          fromX: 95,
          fromY: -75,
          toX: 95,
          toY: 55
        });
      }
    }

    // ─── FAIXA 2: PROCESSAMENTO PROGRESSIVO DO PRÉ-RNAm (CAP 5' · U1/U2 · ATAQUE 2'-OH · LARIAT · POLI-A) ───
    const procLayer = [];
    procLayer.push(`<text x="16" y="224" font-size="9.0" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">${isEuk ? "2. PROCESSAMENTO PASSO A PASSO DO PRÉ-RNAm (CAP 5' · U1/U2 → ATAQUE 2'-OH → LARIAT · POLI-A)" : "2. TRANSCRITO PROCARIÓTICO CONTÍNUO & TERMINADOR RHO-INDEPENDENTE"}</text>`);

    const trackY = 348;
    if (animStep < 0.15) {
      procLayer.push(`<text x="460" y="310" text-anchor="middle" font-size="11.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Avance para abrir a bolha de transcrição e acompanhar a síntese e maturação do RNA</text>`);
    } else if (isEuk) {
      const capT = smoothstep(ph.cap5 - 0.85, ph.cap5, animStep);
      const spliceDockT = smoothstep(ph.spliceInit - 0.85, ph.spliceInit, animStep);
      const attackT = smoothstep(ph.spliceAttack - 0.85, ph.spliceAttack, animStep);
      const lariatT = smoothstep(ph.spliceLariat - 0.85, ph.spliceLariat, animStep);
      const polyAT = smoothstep(ph.polyA - 0.85, ph.polyA, animStep);
      const canTriggerSplice = animStep >= ph.spliceInit - 0.35 && animStep < ph.spliceLariat - 0.05;
      const segCount = Math.max(1, m.segments.length);

      let curX = 34;
      if (capT > 0.04) {
        const capSlide = edgeSlideTransform({ enterT: capT, fromY: -95 });
        const capY = trackY + capSlide.dy;
        procLayer.push(
          `<g class="dogma-svg-hit" data-tx-hit="cap5" tabindex="0" role="button" aria-label="Cap 5' 7-metilguanosina" opacity="${capSlide.opacity}">`,
          `<circle cx="${curX + 19}" cy="${capY.toFixed(1)}" r="19" fill="url(#tx3d-vol-topo)" stroke="var(--enz-topo)" stroke-width="2.2" filter="url(#tx3d-shadow)"/>`,
          `<text x="${curX + 19}" y="${(capY - 2).toFixed(1)}" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">m⁷G</text>`,
          `<text x="${curX + 19}" y="${(capY + 9).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">Cap 5'</text>`,
          `</g>`
        );
        curX += 46;
      } else {
        procLayer.push(`<text x="${curX + 6}" y="${trackY + 4}" font-size="9.5" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">5'-</text>`);
        curX += 24;
      }

      const exonW = 138;
      const intronWFull = 118;
      const intronWCur = intronWFull * (1 - lariatT);
      let drawX = curX;
      let prevKeptExonEnd = 0;
      m.segments.forEach((seg, segIdx) => {
        const segWindow = (segIdx / segCount) * 0.72;
        const synthOp = smoothstep(segWindow, Math.min(0.95, segWindow + 0.18), elongFrac);
        if (synthOp <= 0.04 && segIdx > 0) return;
        const segVisOp = Math.max(0.20, synthOp);
        if (seg.kind === 'exon') {
          const skipT = seg.skipped ? lariatT : 0;
          const skipSlide = seg.skipped ? edgeSlideTransform({ enterT: 1, exitT: skipT, toY: -125 }) : { dy: 0, op: 1 };
          const wCur = exonW * (1 - skipT);
          const yLift = seg.skipped ? skipSlide.dy : 0;
          const op = (seg.skipped ? skipSlide.op : 1) * segVisOp;
          if (op > 0.05) {
            procLayer.push(
              `<g opacity="${op.toFixed(2)}">`,
              `<rect x="${drawX.toFixed(1)}" y="${(trackY - 18 + yLift).toFixed(1)}" width="${Math.max(44, wCur).toFixed(1)}" height="36" rx="8" fill="url(#tx3d-vol-lead)" stroke="var(--strand-lead)" stroke-width="2.2" filter="url(#tx3d-shadow)"/>`,
              `<text x="${(drawX + Math.max(44, wCur) / 2).toFixed(1)}" y="${(trackY - 3 + yLift).toFixed(1)}" text-anchor="middle" font-size="9.0" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${seg.label}</text>`,
              `<text x="${(drawX + Math.max(44, wCur) / 2).toFixed(1)}" y="${(trackY + 10.5 + yLift).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">${seg.seq.slice(0, 10)}</text>`,
              `</g>`
            );
            if (!seg.skipped && prevKeptExonEnd > 0 && lariatT > 0.72) {
              const seamOp = smoothstep(0.72, 0.96, lariatT);
              const jx = (prevKeptExonEnd + drawX) * 0.5;
              procLayer.push(
                `<circle cx="${jx.toFixed(1)}" cy="${trackY}" r="7.5" fill="var(--success-soft)" stroke="var(--success)" stroke-width="1.5" opacity="${seamOp.toFixed(2)}"/>`,
                `<text x="${jx.toFixed(1)}" y="${trackY + 2.8}" text-anchor="middle" font-size="7.6" font-weight="800" fill="var(--success)" opacity="${seamOp.toFixed(2)}">✓</text>`
              );
              if (!isBasic) {
                const ejcX = Math.max(70, jx - 18);
                procLayer.push(
                  `<g class="dogma-svg-hit" data-tx-hit="ejc" tabindex="0" role="button" aria-label="Complexo EJC depositado −24 nt antes da junção" opacity="${seamOp.toFixed(2)}">`,
                  `<rect x="${(ejcX - 27).toFixed(1)}" y="${(trackY - 35).toFixed(1)}" width="54" height="14" rx="7" fill="var(--surface)" stroke="var(--enz-topo)" stroke-width="1.2"/>`,
                  `<text x="${ejcX.toFixed(1)}" y="${(trackY - 25.5).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">EJC −24nt</text>`,
                  `</g>`
                );
              }
            }
          }
          if (!seg.skipped) prevKeptExonEnd = drawX + wCur;
          drawX += wCur + (skipT < 0.9 ? 4 : 0);
        } else {
          const midX = drawX + intronWCur * 0.5;
          if (lariatT < 0.92) {
            const archH = 12 + 34 * Math.max(attackT * 0.65, lariatT);
            const iOp = (1 - smoothstep(0.65, 0.95, lariatT)) * segVisOp;
            const triggerAttr = canTriggerSplice ? ' data-tx-action="excise-lariat"' : '';
            const bpY = trackY - archH * 0.58 - 10 * attackT;
            procLayer.push(
              `<g class="dogma-svg-hit" data-tx-hit="spliceosome"${triggerAttr} tabindex="0" role="button" aria-label="${canTriggerSplice ? `Acionar Spliceossomo e excisar ${seg.label} (GU·A·AG)` : `Spliceossomo sobre ${seg.label}`}" opacity="${iOp.toFixed(2)}">`,
              `<path d="M ${drawX.toFixed(1)} ${trackY} Q ${midX.toFixed(1)} ${(trackY - archH * 1.15).toFixed(1)} ${(drawX + intronWCur).toFixed(1)} ${trackY}" fill="none" stroke="var(--base-u)" stroke-width="3.4" stroke-dasharray="5 3"/>`,
              `<text x="${(drawX + 10).toFixed(1)}" y="${(trackY - 8).toFixed(1)}" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${isBasic ? "Corte 5'" : "5'-GU"}</text>`,
              `<text x="${(drawX + intronWCur - 26).toFixed(1)}" y="${(trackY - 8).toFixed(1)}" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${isBasic ? "Corte 3'" : "AG-3'"}</text>`,
              `<circle cx="${midX.toFixed(1)}" cy="${bpY.toFixed(1)}" r="9.5" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.8"/>`,
              `<text x="${midX.toFixed(1)}" y="${(bpY + 3.0).toFixed(1)}" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">A</text>`,
              // Passo spliceInit: snRNPs U1 (doador GU), U2 (ramificação A) e U2AF (aceptor AG) entrando pela borda superior
              (() => {
                if (spliceDockT <= 0.08 || attackT >= 0.7) return '';
                const snSlide = edgeSlideTransform({ enterT: spliceDockT, exitT: attackT, fromY: -85, toY: -95 });
                return `<g transform="${snSlide.transform}" opacity="${snSlide.opacity}"><circle cx="${(drawX + 16).toFixed(1)}" cy="${(trackY - 26).toFixed(1)}" r="11" fill="color-mix(in srgb, var(--enz-primase) 22%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.6"/><text x="${(drawX + 16).toFixed(1)}" y="${(trackY - 23.2).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-primase)">${isBasic ? 'Corte' : 'U1'}</text><ellipse cx="${midX.toFixed(1)}" cy="${(bpY - 20).toFixed(1)}" rx="16" ry="10" fill="color-mix(in srgb, var(--accent) 20%, var(--surface))" stroke="var(--accent)" stroke-width="1.6"/><text x="${midX.toFixed(1)}" y="${(bpY - 17.2).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Laço' : 'U2'}</text>${!isBasic ? `<circle cx="${(drawX + intronWCur - 16).toFixed(1)}" cy="${(trackY - 26).toFixed(1)}" r="12" fill="color-mix(in srgb, var(--enz-lig) 20%, var(--surface))" stroke="var(--enz-lig)" stroke-width="1.5"/><text x="${(drawX + intronWCur - 16).toFixed(1)}" y="${(trackY - 23.2).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">U2AF</text>` : ''}</g>`;
              })(),
              // Passo spliceAttack: ataque nucleofílico 2'-OH -> 5'-GU em curva Bézier contínua + pulso catalítico U2/U6 · U5
              attackT > 0.08 ? `<g opacity="${attackT.toFixed(2)}"><circle cx="${midX.toFixed(1)}" cy="${bpY.toFixed(1)}" r="${(11 + attackT * 6).toFixed(1)}" fill="none" stroke="var(--enz-lig)" stroke-width="1.6" opacity="${(0.75 - attackT * 0.4).toFixed(2)}"/><path d="M ${(midX - 8).toFixed(1)} ${(bpY - 2).toFixed(1)} C ${(midX - 24).toFixed(1)} ${(bpY - 30).toFixed(1)}, ${(drawX + 16).toFixed(1)} ${(bpY - 28).toFixed(1)}, ${(drawX + 10 + attackT * (midX - drawX - 18)).toFixed(1)} ${(trackY - 10 - attackT * (trackY - bpY - 10)).toFixed(1)}" fill="none" stroke="var(--enz-lig)" stroke-width="2.4" stroke-linecap="round"/><rect x="${(midX - 70).toFixed(1)}" y="${(bpY - 36).toFixed(1)}" width="140" height="18" rx="9" fill="color-mix(in srgb, var(--enz-primase) 22%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.6"/><text x="${midX.toFixed(1)}" y="${(bpY - 24.2).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-primase)">${isBasic ? 'Corte do Íntron' : "U2/U6 · U5 (U4 lib.) · 2'-OH"}</text></g>` : '',
              canTriggerSplice && segIdx === 1 && !tx.surgeonMode ? `<rect x="${(midX - 48).toFixed(1)}" y="${(trackY - 96).toFixed(1)}" width="96" height="20" rx="10" fill="var(--base-u)"/><text x="${midX.toFixed(1)}" y="${(trackY - 83).toFixed(1)}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--on-base-u)">Excisar Lariat</text>` : '',
              `</g>`,
              tx.surgeonMode && tx.org === 'euk' && segIdx === 1 ? [
                `<g class="dogma-svg-hit tx-splice-cut-hit" data-splice-cut="shift" tabindex="0" role="button" aria-label="Cortar 1 base dentro do Éxon 1 (−1 nt)">`,
                `<rect x="${Math.max(58, drawX - 58).toFixed(1)}" y="${(trackY - 86).toFixed(1)}" width="84" height="20" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.5"/>`,
                `<text x="${Math.max(100, drawX - 16).toFixed(1)}" y="${(trackY - 73).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">✂ −1 nt Éxon 1</text>`,
                `</g>`,
                `<g class="dogma-svg-hit tx-splice-cut-hit" data-splice-cut="exact" tabindex="0" role="button" aria-label="Cortar fronteira exata 5'-GU ··· AG-3' do Íntron 1">`,
                `<rect x="${(midX - 48).toFixed(1)}" y="${(trackY - 104).toFixed(1)}" width="96" height="20" rx="10" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.4"/>`,
                `<text x="${midX.toFixed(1)}" y="${(trackY - 91).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--on-accent)">✂ 5'-GU · AG-3'</text>`,
                `</g>`,
                `<g class="dogma-svg-hit tx-splice-cut-hit" data-splice-cut="retain" tabindex="0" role="button" aria-label="Reter Íntron 1 no RNAm maduro">`,
                `<rect x="${(midX - 46).toFixed(1)}" y="${(trackY + 14).toFixed(1)}" width="92" height="17" rx="8.5" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.4" stroke-dasharray="3 2"/>`,
                `<text x="${midX.toFixed(1)}" y="${(trackY + 25.2).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">Reter Íntron 1</text>`,
                `</g>`
              ].join('') : ''
            );
          }
          if (lariatT > 0.25 && (!m.altSplice || segIdx === 1)) {
            const lariatSlide = edgeSlideTransform({
              enterT: smoothstep(0.25, 0.85, lariatT),
              exitT: smoothstep(0.35, 1.0, polyAT),
              fromY: 28,
              toY: -125,
              minOp: 0.25
            });
            const ly = trackY - 70 - 14 * lariatT + lariatSlide.dy;
            const lx = m.altSplice ? midX + 6 : midX;
            procLayer.push(
              `<g class="dogma-svg-hit" data-tx-hit="lariat" tabindex="0" role="button" aria-label="Laço Lariat excisado" opacity="${lariatSlide.opacity}">`,
              `<path d="M ${lx.toFixed(1)} ${(ly + 14).toFixed(1)} C ${(lx - 26).toFixed(1)} ${(ly - 18).toFixed(1)}, ${(lx + 26).toFixed(1)} ${(ly - 18).toFixed(1)}, ${(lx + 4).toFixed(1)} ${(ly + 12).toFixed(1)} L ${(lx + 18).toFixed(1)} ${(ly + 18).toFixed(1)}" fill="none" stroke="var(--base-u)" stroke-width="2.4" stroke-dasharray="3 2"/>`,
              `<text x="${lx.toFixed(1)}" y="${(ly - 14).toFixed(1)}" text-anchor="middle" font-size="7.8" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${m.altSplice ? 'Lariat (Íntrons+Éxon 2)' : "Laço Lariat (2'-5')"}</text>`,
              `</g>`
            );
          }
          drawX += intronWCur + (lariatT < 0.9 ? 4 : 0);
        }
      });

      if (polyAT > 0.05) {
        const polySlide = edgeSlideTransform({ enterT: polyAT, fromX: 130 });
        const tailX = drawX + 10 + polySlide.dx;
        const tailW = Math.max(72, Math.round(180 * polyAT));
        const beadCount = Math.max(2, Math.round(7 * polyAT));
        procLayer.push(
          `<g class="dogma-svg-hit" data-tx-hit="polya" tabindex="0" role="button" aria-label="Clivagem AAUAAA e Cauda Poli-A" opacity="${polySlide.opacity}">`,
          `<text x="${(tailX + 26).toFixed(1)}" y="${trackY - 22}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">${isBasic ? 'Sinal de Fim' : 'CPSF ✂ AAUAAA'}</text>`,
          `<rect x="${tailX.toFixed(1)}" y="${trackY - 16}" width="${tailW}" height="32" rx="16" fill="color-mix(in srgb, var(--enz-lig) 24%, var(--surface))" stroke="var(--enz-lig)" stroke-width="2" filter="url(#tx3d-shadow)"/>`,
          Array.from({ length: beadCount }, (_, k) => `<circle cx="${(tailX + 20 + k * 21).toFixed(1)}" cy="${trackY - 4}" r="6.8" fill="url(#tx3d-bead-gold)"/><text x="${(tailX + 20 + k * 21).toFixed(1)}" y="${trackY - 1.2}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--on-supercoil)">A</text>`).join(''),
          `<text x="${(tailX + tailW / 2).toFixed(1)}" y="${trackY + 12}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--text)">Cauda Poli-A (PAP)</text>`,
          `</g>`
        );
      }
      procLayer.push(`<text x="460" y="389" text-anchor="middle" font-size="7.5" font-family="var(--font-mono)" fill="var(--muted)">Arquitetura esquemática: íntrons genômicos evidenciados na maturação co-transcricional (CTD-Ser2P)</text>`);
    } else {
      const termT = smoothstep(ph.terminator - 0.85, ph.terminator, animStep);
      const barW = Math.max(170, Math.round(elongFrac * 580));
      const prokLabel = barW < 230
        ? "5' RNAm 3'"
        : (barW < 330 ? `5' RNAm (${m.matureMrna.length} nt) 3'` : `5' RNAm Procariótico (sem íntrons · ${m.matureMrna.length} nt) 3'`);
      procLayer.push(`<rect x="46" y="${trackY - 18}" width="${barW}" height="36" rx="9" fill="color-mix(in srgb, var(--strand-lead) 22%, var(--surface))" stroke="var(--strand-lead)" stroke-width="2.2"/>`);
      procLayer.push(`<text x="${46 + barW / 2}" y="${trackY + 4}" text-anchor="middle" font-size="8.8" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${prokLabel}</text>`);
      if (termT > 0.05) {
        const hx = 46 + barW + 28;
        const hStem = 42 * termT;
        procLayer.push(
          `<g class="dogma-svg-hit" data-tx-hit="terminator" tabindex="0" role="button" aria-label="Terminador Rho-independente em grampo GC + UUUUU" opacity="${termT.toFixed(2)}">`,
          `<path d="M ${hx - 24} ${trackY} H ${hx - 6} V ${(trackY - hStem).toFixed(1)} A 13 13 0 1 1 ${hx + 20} ${(trackY - hStem).toFixed(1)} V ${trackY} H ${hx + 88}" fill="none" stroke="var(--enz-hel)" stroke-width="3.4" stroke-linecap="round"/>`,
          `<text x="${hx + 7}" y="${(trackY - hStem - 18).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-hel)">Grampo GC</text>`,
          `<text x="${hx + 58}" y="${trackY + 18}" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">UUUUU-3'</text>`,
          `</g>`
        );
      }
    }

    if (conduitSvg) procLayer.push(conduitSvg);

    txPool.renderStaticLayer('bg', `${tx.org}|${m.totalSteps}|${totalW}|${isBasic ? 1 : 0}`, () => bgLayer.join(''));
    txPool.patchLayer('polBack', () => polBackLayer.join(''));
    txPool.patchLayer('back', () => backLayer.join(''));
    txPool.patchLayer('rungsBack', () => rungsBackLayer.join(''));
    txPool.patchLayer('rungs', () => rungLayer.join(''));
    txPool.patchLayer('halo', () => haloLayer.join(''));
    txPool.patchLayer('front', () => frontLayer.join(''));
    txPool.patchLayer('rna', () => rnaLayer.join(''));
    txPool.patchLayer('enz', () => enzLayer.join(''));
    txPool.patchLayer('proc', () => procLayer.join(''));
  };

  return {
    render: renderTxSvg,
    clear: () => txPool?.clear()
  };
}
