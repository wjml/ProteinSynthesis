/**
 * assets/js/beta/replication_renderer.js
 * Modelos de organismos (Procarioto/Eucarioto) e motor SVG contínuo da Forquilha de Replicação 3D.
 */

import { sampleRibbonAt, findMismatchBase } from './replication_engine.js';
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
import {
  REPL_ORG_MODELS,
  computeStrandAngle,
  drawPairCapsules,
  renderCalloutLane,
  drawSubstrateArrive,
  drawHelicalRibbon,
  emitFixedPhosphates
} from './replication_primitives.js';
import { edgeSlideTransform } from './svg_3d_defs.js';

export { REPL_ORG_MODELS };

export function createReplicationSceneRenderer({
  repl,
  getOrg,
  getStepLimits,
  ensureSceneSvg,
  trackFrame,
  tromboneToggle,
  hudPosEl,
  hudFragEl,
  hudEnzEl,
  bidirMiniEl
}) {
  const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };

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
    const totalW = Math.max(240, xEnd + (isTelomereActive ? 116 : 36));
    const yMid = 165;

    svg.setAttribute('viewBox', `0 -10 ${totalW} 352`);
    const scrollEl = svg.parentElement;
    const availH = scrollEl?.clientHeight || trackFrame?.clientHeight || 332;
    const availW = scrollEl?.clientWidth || 640;
    const pxPerUnit = Math.max(0.68, Math.min(1.0, (availH - 10) / 352));
    const renderW = Math.round(totalW * pxPerUnit);
    const renderH = Math.round(352 * pxPerUnit);
    svg.setAttribute('width', String(totalW));
    svg.style.width = `${renderW}px`;
    svg.style.height = `${renderH}px`;
    svg.style.margin = renderW < availW ? '0 auto' : '0';
    svg.dataset.pxPerUnit = pxPerUnit.toFixed(4);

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
    const syncTrackMetrics = () => {
      if (!trackFrame || !svg) return;
      const fr = trackFrame.getBoundingClientRect();
      const sr = svg.getBoundingClientRect();
      if (sr.height > 20 && fr.height > 20) {
        trackFrame.style.setProperty('--repl-svg-top', `${(sr.top - fr.top).toFixed(1)}px`);
        trackFrame.style.setProperty('--repl-svg-h', `${sr.height.toFixed(1)}px`);
      }
    };
    syncTrackMetrics();
    if (trackFrame && !trackFrame._replRo && typeof ResizeObserver !== 'undefined') {
      trackFrame._replRo = new ResizeObserver(syncTrackMetrics);
      trackFrame._replRo.observe(trackFrame);
      trackFrame._replRo.observe(svg);
    }
    const setEndTxt = (sel, txt) => {
      const el = trackFrame?.querySelector(sel);
      if (el) el.textContent = txt;
    };
    setEndTxt('.repl-side-ends-left .is-row-fork', isLeftFork ? '←Y' : 'Ori');
    setEndTxt('.repl-side-ends-right .is-row-fork', isLeftFork ? 'Ori' : 'Y→');
    setEndTxt('.repl-side-ends-left .is-row-tpl-top', isLeftFork ? "5'←" : "5'→");
    setEndTxt('.repl-side-ends-right .is-row-tpl-top', isLeftFork ? "←3'" : "→3'");
    setEndTxt('.repl-side-ends-left .is-row-lag', isLeftFork ? "5'→" : "3'←");
    setEndTxt('.repl-side-ends-right .is-row-lag', isLeftFork ? "→3'" : "←5'");
    setEndTxt('.repl-side-ends-left .is-row-lead', isLeftFork ? "←3'" : "5'→");
    setEndTxt('.repl-side-ends-right .is-row-lead', isLeftFork ? "5'←" : "→3'");
    setEndTxt('.repl-side-ends-left .is-row-tpl-bot', isLeftFork ? "3'→" : "3'→");
    setEndTxt('.repl-side-ends-right .is-row-tpl-bot', isLeftFork ? "→5'" : "→5'");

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

    // Topoisomerase/Girase entra pela borda superior-direita em 0->1, acompanha 6 bases à frente e sai pela direita
    const topoX = Math.min(xEnd - 12, startX + (forkFloat + 6.0) * pitch);
    const topoEnterT = animP < 1 ? smoothstep(0.08, 0.88, animP) : 1;
    const topoExitT = forkFloat <= n - 6.2 ? 0 : smoothstep(n - 6.2, n - 3.2, forkFloat);
    const topoSlide = edgeSlideTransform({
      enterT: animP > 0.04 ? topoEnterT : 0,
      exitT: topoExitT,
      fromX: 130,
      fromY: -95,
      toX: 160,
      toY: -45
    });
    const topoDropY = topoSlide.dy;
    const topoOp = animP > 0.04 && forkFloat < n - 3.2 ? topoSlide.op : 0;
    const topoPhase = (animP * 0.65) % 1;
    let topoStrandPos = null;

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
      const wRelax = Math.PI / (5.2 * pitch);
      // Superenrolamento positivo (+ΔLk) contínuo e estável estritamente entre forquilha e Topoisomerase (zero chicote distal!)
      const wTight = Math.PI / (2.35 * pitch);
      const stressStartX = xJoinHelix - 0.15 * pitch;
      const spanFade = smoothstep(18, 48, topoX - stressStartX);
      const coilStrength = animP > 0.05 ? (topoOp * entryT * spanFade) : 0;
      const hasCoil = coilStrength > 0.03;

      // Integra de trás para frente a partir de xEnd fixo -> B-DNA distal (cx >= topoX) 100% relaxado e estacionário
      const xs = [];
      for (let x = duplexStartX; x < xEnd; x += step) xs.push(x);
      xs.push(xEnd);
      const phis = new Array(xs.length);
      const coils = new Array(xs.length);
      let phi = 0.35;
      const coilEnvAt = (cx) => {
        if (!hasCoil || cx <= stressStartX - 6 || cx >= topoX - 4) return 0;
        const leftIn = smoothstep(stressStartX - 6, stressStartX + 10, cx);
        const rightOut = cx <= topoX - 18 ? 1 : (1 - smoothstep(topoX - 18, topoX - 4, cx));
        return leftIn * rightOut;
      };
      for (let k = xs.length - 1; k >= 0; k--) {
        const cx = xs[k];
        const coilBlend = coilEnvAt(cx);
        phis[k] = phi;
        coils[k] = coilBlend * coilStrength;
        if (k > 0) {
          const dx = xs[k] - xs[k - 1];
          const midX = 0.5 * (xs[k] + xs[k - 1]);
          const midBlend = coilEnvAt(midX) * coilStrength;
          const wLoc = wRelax + (wTight - wRelax) * midBlend;
          phi -= wLoc * dx;
        }
      }

      for (let k = 0; k < xs.length; k++) {
        const cx = xs[k];
        const c = coils[k];
        const amp = 27 - 3.5 * c;
        const writheY = c > 0.02 ? 2.4 * c * Math.sin((cx - stressStartX) * 0.055 - animP * 1.3) : 0;
        const cosA = Math.cos(phis[k]);
        const cosB = Math.cos(phis[k] + GROOVE_OFFSET);
        const yHelA = yMid + writheY - amp * cosA;
        const yHelB = yMid + writheY - amp * cosB;
        let yA = yHelA;
        let yB = yHelB;
        let dA = Math.sin(phis[k]);
        let dB = Math.sin(phis[k] + GROOVE_OFFSET);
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
        topoStrandPos = sampleRibbonAt(pSamples, topoX);
        const stressPts = pSamples.filter(s => s.coil);
        if (stressPts.length > 1) {
          const sx0 = stressPts[0].x;
          const sx1 = stressPts[stressPts.length - 1].x;
          const spanS = sx1 - sx0;
          const dTop = `M ${stressPts.map(s => `${s.x.toFixed(1)} ${s.yA.toFixed(1)}`).join(' L ')}`;
          const dBot = `M ${stressPts.map(s => `${s.x.toFixed(1)} ${s.yB.toFixed(1)}`).join(' L ')}`;
          const haloBaseOp = coilStrength;
          haloLayer.push(
            `<path data-focus="coil" d="${dTop}" fill="none" stroke="var(--supercoil)" stroke-width="10.5" stroke-linecap="round" opacity="${(0.16 * haloBaseOp).toFixed(2)}"/>`,
            `<path data-focus="coil" d="${dBot}" fill="none" stroke="var(--supercoil)" stroke-width="10.5" stroke-linecap="round" opacity="${(0.16 * haloBaseOp).toFixed(2)}"/>`,
            `<path data-focus="coil" d="${dTop}" fill="none" stroke="var(--supercoil)" stroke-width="6.5" stroke-linecap="round" opacity="${(0.22 * haloBaseOp).toFixed(2)}"/>`,
            `<path data-focus="coil" d="${dBot}" fill="none" stroke="var(--supercoil)" stroke-width="6.5" stroke-linecap="round" opacity="${(0.22 * haloBaseOp).toFixed(2)}"/>`
          );

          // Setas torsionais horárias sincronizadas ao topoPhase indicando acúmulo de sobre-torção (+ΔLk)
          if (spanS >= 46) {
            const dxWave = 2.6 * Math.sin(topoPhase * Math.PI * 2);
            [0.34, 0.68].forEach((frac, idx) => {
              const ax = Math.max(sx0 + 14, Math.min(sx1 - 14, sx0 + spanS * frac + dxWave));
              const pulse = (0.54 + 0.38 * (0.5 + 0.5 * Math.sin(topoPhase * Math.PI * 2 - idx * 1.4))) * haloBaseOp;
              enzFrontLayer.push(
                `<g data-focus="coil" opacity="${pulse.toFixed(2)}" pointer-events="none">`,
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
              `<g data-focus="coil" opacity="${haloBaseOp.toFixed(2)}" pointer-events="none">`,
              `<rect x="${(scMidX - 37).toFixed(1)}" y="${yMid - 54}" width="74" height="15" rx="7.5" fill="var(--supercoil-soft)" stroke="var(--supercoil)" stroke-width="0.9"/>`,
              `<text x="${scMidX.toFixed(1)}" y="${yMid - 44.0}" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--supercoil)">Torção (+ΔLk)</text>`,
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
      const wSemi = Math.PI / (5.0 * pitch);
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
        const isMismatchActiveCol = repl.mismatchCol === i && repl.mismatchPhase > 0 && repl.mismatchPhase < 0.88;
        const leadChildOp = isMismatchActiveCol ? 0 : (isLeadActiveTarget ? smoothstep(0.45, 0.72, stepFrac) : 1);
        drawPairCapsules(
          rungsTarget, cx, span.botA, span.botB, leadShowB, botB, isLeadPrimer, false, isMismatchActiveCol, hb,
          leadChildOp, 1, 0, 0, span.sC.depthA ?? 1, span.sC.depthB ?? 1
        );

        // Primase inicial na Fita Líder (i = 0) durante 0.45 -> 1.55 mostrando que ambas as fitas iniciam com RNA 5'
        if (i === 0 && animP >= 0.45 && animP <= 1.55) {
          const lpOp = smoothstep(0.45, 0.75, animP) * (1 - smoothstep(1.15, 1.55, animP));
          if (lpOp > 0.04) {
            enzFrontLayer.push(
              `<g data-focus="hel" opacity="${lpOp.toFixed(2)}">`,
              `<ellipse cx="${cx}" cy="222" rx="12" ry="7.2" fill="color-mix(in srgb, var(--enz-primase) 86%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.7" filter="url(#repl-enz-shadow)"/>`,
              `<text x="${cx}" y="224.2" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--ink-on-dark)">${o.primase}</text>`,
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
                `<text x="${(cx + 19).toFixed(1)}" y="${(70 - lift).toFixed(1)}" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--base-u)">5'-flap ✂</text>`,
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
            `<circle cx="${cx}" cy="34" r="5.0" fill="var(--danger)" stroke="var(--surface)" stroke-width="1"/>`,
            `<text x="${cx}" y="36.8" text-anchor="middle" font-size="7.5" font-weight="700" fill="var(--on-danger)">★</text>`,
            `<circle cx="${cx}" cy="296" r="5.0" fill="var(--danger)" stroke="var(--surface)" stroke-width="1"/>`,
            `<text x="${cx}" y="298.8" text-anchor="middle" font-size="7.5" font-weight="700" fill="var(--on-danger)">★</text>`,
            `</g>`
          );
        }
        if (isTerminalGap) {
          topCallouts.push({ x: cx, text: "3' overhang", bg: 'var(--enz-topo)', fg: 'var(--on-enz-topo)' });
          const extX = cx + 14;
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit" data-enz="tert" data-focus="lag" tabindex="0" role="button" aria-label="Telomerase (TERT + TERC) estende TTAGGG">`,
            `<path d="M ${cx} 44 H ${extX + 68}" fill="none" stroke="var(--tpl-top)" stroke-width="5.2" stroke-dasharray="4 2" stroke-linecap="round"/>`,
            `<text x="${extX + 34}" y="38" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--tpl-top)">5'-TTAGGG-3'</text>`,
            `<rect x="${cx - 10}" y="58" width="106" height="36" rx="9" fill="color-mix(in srgb, var(--enz-topo) 18%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.8"/>`,
            `<text x="${cx + 43}" y="72" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-topo)">TERT (Telomerase)</text>`,
            `<text x="${cx + 43}" y="85" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--base-u)">TERC: 3'-AAUCCC-5'</text>`,
            `</g>`
          );
        }
        if (isNewlyAddedLag) {
          // Enquanto dNTP/rNTP chega, SSB se afasta suavemente sem deixar vazio
          const ssbFade = 1 - smoothstep(0.28, 0.65, stepFrac);
          if (i < st.fragEnd - 1 && ssbFade > 0.05) {
            enzFrontLayer.push(
              `<ellipse cx="${cx}" cy="36" rx="11.5" ry="5.6" fill="var(--surface)" stroke="var(--enz-ssb)" stroke-width="1.5" stroke-dasharray="3 2" opacity="${ssbFade.toFixed(2)}"/>`,
              `<text x="${cx}" y="38.2" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-ssb)" opacity="${ssbFade.toFixed(2)}">${o.ssb}</text>`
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
            `<text x="${cx}" y="38.2" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-ssb)">${o.ssb}</text>`,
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
            const ligSlide = isJustSealed
              ? edgeSlideTransform({
                  enterT: smoothstep(0.04, 0.32, stepFrac),
                  exitT: smoothstep(0.66, 0.96, stepFrac),
                  fromY: -95,
                  toY: -95
                })
              : { op: 0, dy: 0, opacity: '0.00' };
            if (ligSlide.op > 0.04) {
              enzFrontLayer.push(
                `<circle data-focus="lig" cx="${jx.toFixed(1)}" cy="${(yLag + ligSlide.dy).toFixed(1)}" r="8.5" fill="color-mix(in srgb, var(--enz-lig) 62%, var(--surface))" stroke="var(--enz-lig)" stroke-width="1.8" opacity="${ligSlide.opacity}"/>`
              );
              topCallouts.push({ x: jx, text: o.ligase, bg: 'var(--enz-lig)', fg: 'var(--on-accent)' });
            }
            const sealOp = isJustSealed ? smoothstep(0.40, 0.78, stepFrac) : 1;
            const pulseR = isJustSealed ? (4.2 + 1.8 * Math.sin(Math.PI * smoothstep(0.40, 0.85, stepFrac))) : 5.2;
            enzFrontLayer.push(
              `<g data-focus="lig">`,
              `<circle cx="${jx.toFixed(1)}" cy="${yLag.toFixed(1)}" r="${pulseR.toFixed(1)}" fill="var(--enz-lig)" stroke="var(--surface)" stroke-width="1.4" opacity="${sealOp.toFixed(2)}"/>`,
              `<text x="${jx.toFixed(1)}" y="${(yLag + 2.5).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="var(--on-enz-lig)" opacity="${sealOp.toFixed(2)}">L</text>`,
              `</g>`
            );
          } else if (prevBlockReady.isPrimerReplaced) {
            enzFrontLayer.push(
              `<circle data-focus="lag" cx="${jx.toFixed(1)}" cy="${yLag.toFixed(1)}" r="3.6" fill="var(--surface)" stroke="var(--enz-hel)" stroke-width="1.6" stroke-dasharray="2 1.2"/>`
            );
          }
        }

        // Pol I / FEN1 entra pela borda superior no passo ativo e sai para a borda no passo seguinte
        const matStepForCol = (st.fragEnd < n) ? st.matStep : limits.stepLig;
        const isPol1Exit = !isFinalView && isPrimerCol && currStepOpen === matStepForCol + 1 && stepFrac < 0.30;
        if (isPrimerCol && (st.isPol1Active || isPol1Exit)) {
          const pol1Slide = edgeSlideTransform({
            enterT: st.isPol1Active ? smoothstep(0.04, 0.34, stepFrac) : 1,
            exitT: isPol1Exit ? smoothstep(0.0, 0.30, stepFrac) : 0,
            fromY: -95,
            toY: -95
          });
          enzFrontLayer.push(
            `<rect data-focus="lig" x="${cx - 11.5}" y="${(68 + pol1Slide.dy).toFixed(1)}" width="23" height="27" rx="5" fill="color-mix(in srgb, var(--enz-fix) 62%, var(--surface))" stroke="var(--enz-fix)" stroke-width="1.8" opacity="${pol1Slide.opacity}"/>`
          );
          if (st.isPol1Active) topCallouts.push({ x: cx, text: o.primerFix, bg: 'var(--enz-fix)', fg: 'var(--on-accent)' });
        }

        const isBasicReplLbl = document.body?.getAttribute('data-layer') === 'basic';
        // Primase entra da borda superior em t === 0 e sai pela borda superior em t === 1
        const isPrimaseExit = !isFinalView && isPrimerCol && st.t === 1 && stepFrac < 0.30;
        if (isPrimaseActive || isPrimaseExit) {
          const primSlide = edgeSlideTransform({
            enterT: isPrimaseActive ? smoothstep(0.04, 0.34, stepFrac) : 1,
            exitT: isPrimaseExit ? smoothstep(0.0, 0.30, stepFrac) : 0,
            fromY: -85,
            toY: -85
          });
          if (isPrimaseActive) topCallouts.push({ x: cx, text: isBasicReplLbl ? 'Iniciador RNA' : o.primase, bg: 'var(--enz-primase)', fg: 'var(--on-enz-primase)' });
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit" data-enz="primase" data-focus="hel" tabindex="0" role="button" aria-label="${o.primase}" opacity="${primSlide.opacity}">`,
            `<ellipse cx="${cx}" cy="${(108 + primSlide.dy).toFixed(1)}" rx="14" ry="8.4" fill="color-mix(in srgb, var(--enz-primase) 86%, var(--surface))" stroke="var(--enz-primase)" stroke-width="1.8" filter="url(#repl-enz-shadow)"/>`,
            `<text x="${cx}" y="${(110.6 + primSlide.dy).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="var(--on-enz-primase)">${isBasicReplLbl ? 'RNA' : o.primase}</text>`,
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
          if (st.isLagPolActive) topCallouts.push({ x: lagCx, text: isBasicReplLbl ? '◀ Copiadora Tardia' : o.polLag, bg: 'var(--strand-lag)', fg: 'var(--on-strand-lag)' });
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
              `<circle cx="${hubX.toFixed(1)}" cy="165" r="${o.key === 'euk' ? 13.5 : 8.5}" fill="var(--surface)" stroke="var(--pol-lag)" stroke-width="1.8"/>`,
              `<text x="${hubX.toFixed(1)}" y="167.8" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--pol-lag)">${hubLbl}</text>`,
              !isBasicRepl ? `<text x="${hubX.toFixed(1)}" y="183.5" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${o.key === 'euk' ? 'Ctf4 (dinâmico)' : 'τ (acoplado)'}</text>` : '',
              `</g>`
            );
          }
        }

        // Rótulo 5' RNA inicial da Fita Líder e remoção explícita por Pol I / FEN1 (entrada pela borda inferior)
        if (i === 0 && isLeadPrimer) {
          botCallouts.push({ x: cx, text: "5' RNA", bg: 'var(--surface)', stroke: 'var(--base-u)', fg: 'var(--base-u)' });
        } else if (i === 0 && !isFinalView && currStepOpen === leadPrimerFixStep) {
          const pol1LeadSlide = edgeSlideTransform({
            enterT: smoothstep(0.04, 0.34, stepFrac),
            fromY: 95
          });
          enzFrontLayer.push(
            `<rect data-focus="lig" x="${cx - 11.5}" y="${(236 + pol1LeadSlide.dy).toFixed(1)}" width="23" height="27" rx="5" fill="color-mix(in srgb, var(--enz-fix) 62%, var(--surface))" stroke="var(--enz-fix)" stroke-width="1.8" opacity="${pol1LeadSlide.opacity}"/>`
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
          !isBasicRepl ? `<text x="${hubX.toFixed(1)}" y="183.5" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${o.key === 'euk' ? 'Ctf4 (em espera)' : 'τ (em espera)'}</text>` : '',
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
            const isBasicLead = document.body?.getAttribute('data-layer') === 'basic';
            botCallouts.push({ x: leadCx, text: isBasicLead ? 'Copiadora Líder ▶' : o.polLead, bg: 'var(--strand-lead)', fg: 'var(--on-strand-lead)' });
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
            `<circle cx="${mx}" cy="252" r="${pulse.toFixed(1)}" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2.2" stroke-dasharray="3 2"/>`,
            `<circle class="repl-reflex-ring" cx="${mx}" cy="${wy.toFixed(1)}" r="${ringR}" fill="none" stroke="var(--danger)" stroke-width="2.6" stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOff}" transform="rotate(-90 ${mx} ${wy.toFixed(1)})"/>`,
            `<line x1="${badgeX.toFixed(1)}" y1="281" x2="${mx}" y2="${(wy + 10).toFixed(1)}" stroke="var(--danger)" stroke-width="1.4" stroke-dasharray="2.5 2"/>`,
            `<rect x="${(badgeX - badgeW / 2).toFixed(1)}" y="281" width="${badgeW}" height="18" rx="9" fill="var(--danger)" stroke="var(--surface)" stroke-width="1.2"/>`,
            `<text x="${badgeX.toFixed(1)}" y="292.8" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--on-danger)">⚠ Erro! Clique para Excisar (Exo 3'→5')</text>`,
            `<rect x="${mx - 8.5}" y="${(wy - 9).toFixed(1)}" width="17" height="18" rx="3.5" fill="var(--danger)" stroke="var(--surface)" stroke-width="1.5"/>`,
            `<text x="${mx}" y="${(wy + 3.2).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="700" font-family="var(--font-mono)" fill="var(--on-danger)">${wrongB}</text>`,
            `</g>`
          );
          botCallouts.push({ x: mx, text: `1/3 ⚠ Mismatch ${tmplB}·${wrongB}`, bg: 'var(--danger)', fg: 'var(--on-danger)' });
        } else if (mp < 0.70) {
          const tEx = smoothstep(0.36, 0.68, mp);
          const ex = mx - 24 * tEx;
          const ey = 248 - 52 * tEx;
          const fadeEx = 1 - smoothstep(0.60, 0.70, mp);
          enzFrontLayer.push(
            `<g class="repl-svg-enz-hit" data-enz="exo" tabindex="0" role="button" aria-label="Exonuclease 3'→5' (Proofreading)">`,
            `<rect x="${mx - 28}" y="224" width="56" height="16" rx="8" fill="var(--enz-hel)" stroke="var(--surface)" stroke-width="1.2"/>`,
            `<text x="${mx}" y="235" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--on-enz-hel)">Exo 3'→5'</text>`,
            `<path d="M ${(mx + 4).toFixed(1)} 248 Q ${(mx - 8).toFixed(1)} 234 ${(ex + 4).toFixed(1)} ${(ey + 4).toFixed(1)}" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-dasharray="2.5 2" opacity="${fadeEx.toFixed(2)}"/>`,
            `<g opacity="${fadeEx.toFixed(2)}">`,
            `<rect x="${(ex - 8).toFixed(1)}" y="${(ey - 8.5).toFixed(1)}" width="16" height="16" rx="3.2" fill="var(--danger)" stroke="var(--surface)" stroke-width="1.3"/>`,
            `<text x="${ex.toFixed(1)}" y="${(ey + 2.6).toFixed(1)}" text-anchor="middle" font-size="7.6" font-weight="700" font-family="var(--font-mono)" fill="var(--on-danger)">${wrongB}</text>`,
            `<text x="${(ex - 11).toFixed(1)}" y="${(ey + 2.4).toFixed(1)}" text-anchor="end" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">dNMP ✕</text>`,
            `</g></g>`
          );
          botCallouts.push({ x: mx, text: "2/3 Exo 3'→5' excisa dNMP", bg: 'var(--enz-hel)', fg: 'var(--on-enz-hel)' });
        } else {
          const tFix = smoothstep(0.70, 1.0, mp);
          drawSubstrateArrive(enzFrontLayer, mx, 248, okB, false, tFix, false);
          botCallouts.push({ x: mx, text: `3/3 ✓ Corrigido (${tmplB}=${okB})`, bg: 'var(--success)', fg: 'var(--on-success)' });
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
        `<circle cx="48" cy="${(126 - spread).toFixed(1)}" r="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>`,
        `<circle cx="48" cy="${(204 + spread).toFixed(1)}" r="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>`,
        `<text x="48" y="${(128.8 - spread).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="var(--accent)">${o.initLabel}</text>`,
        `<text x="48" y="${(206.8 + spread).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="var(--accent)">${o.initLabel}</text>`,
        `</g>`
      );
    } else {
      originLayer.push(`<g class="repl-origin-dock"></g>`);
    }

    // Motor Helicásico Contínuo 3D (exclusão estérica: posicionado sobre o molde translocado, sai pela borda direita)
    const showHexamer = animP <= n + 1.45;
    if (showHexamer) {
      const helCy = yMid + (o.key === 'prok' ? -14 : 14) * entryT;
      const biasY = o.key === 'prok' ? helCy - 17 : helCy + 17;
      const helExitSlide = edgeSlideTransform({
        enterT: 1,
        exitT: animP > n + 0.35 ? smoothstep(n + 0.35, n + 1.45, animP) : 0,
        toX: 150
      });
      const helOp = helExitSlide.op;
      const helRenderX = forkX + helExitSlide.dx;
      const showNewLblOp = o.key === 'euk' ? smoothstep(0.35, 0.85, animP) : 1;
      const showOldLblOp = o.key === 'euk' ? (1 - smoothstep(0.35, 0.85, animP)) : 0;

      // Subunidades ativadoras Cdc45 / GINS entrando das bordas superior e inferior para transformar MCM em CMG
      const isBasicLayerRepl = document.body?.getAttribute('data-layer') === 'basic';
      if (o.key === 'euk' && animP <= 1.2 && !isBasicLayerRepl) {
        const dockT = smoothstep(0.08, 0.78, Math.min(1, animP));
        const cdcSlide = edgeSlideTransform({
          enterT: dockT,
          exitT: animP > 1 ? smoothstep(1.0, 1.2, animP) : 0,
          fromY: -95
        });
        const ginsSlide = edgeSlideTransform({
          enterT: dockT,
          exitT: animP > 1 ? smoothstep(1.0, 1.2, animP) : 0,
          fromY: 95
        });
        const subOp = smoothstep(0.05, 0.35, animP) * (animP > 1 ? (1 - smoothstep(1.0, 1.2, animP)) : 1);
        const lblOp = subOp * (Math.abs(cdcSlide.dy) > 6 ? 1 : smoothstep(2, 6, Math.abs(cdcSlide.dy)));
        if (subOp > 0.04) {
          const yCdc = helCy - 18 + cdcSlide.dy;
          const yGins = helCy + 18 + ginsSlide.dy;
          enzFrontLayer.push(
            `<circle cx="${(helRenderX + 1).toFixed(1)}" cy="${yCdc.toFixed(1)}" r="5" fill="var(--enz-topo)" stroke="var(--surface)" stroke-width="1.3" opacity="${subOp.toFixed(2)}"/>`,
            `<circle cx="${(helRenderX + 1).toFixed(1)}" cy="${yGins.toFixed(1)}" r="5" fill="var(--enz-primase)" stroke="var(--surface)" stroke-width="1.3" opacity="${subOp.toFixed(2)}"/>`,
            lblOp > 0.05 ? `<text x="${(helRenderX - 6).toFixed(1)}" y="${(yCdc + 2).toFixed(1)}" text-anchor="end" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-topo)" opacity="${lblOp.toFixed(2)}">Cdc45</text>` : '',
            lblOp > 0.05 ? `<text x="${(helRenderX - 6).toFixed(1)}" y="${(yGins + 2).toFixed(1)}" text-anchor="end" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-primase)" opacity="${lblOp.toFixed(2)}">GINS</text>` : ''
          );
        }
      }

      // Metade traseira do anel hexamérico (exclusão estérica 3D atrás da fita translocada)
      enzBackLayer.push(
        `<polygon data-focus="hel" points="${(helRenderX - 18).toFixed(1)},${helCy.toFixed(1)} ${(helRenderX - 8).toFixed(1)},${(helCy - 17).toFixed(1)} ${(helRenderX + 10).toFixed(1)},${(helCy - 17).toFixed(1)} ${(helRenderX + 20).toFixed(1)},${helCy.toFixed(1)} ${(helRenderX + 10).toFixed(1)},${(helCy + 17).toFixed(1)} ${(helRenderX - 8).toFixed(1)},${(helCy + 17).toFixed(1)}" fill="url(#repl-grad-hel)" stroke="var(--enz-hel)" stroke-width="1.8" stroke-dasharray="3 2" opacity="${(0.86 * helOp).toFixed(2)}"/>`
      );
      enzFrontLayer.push(
        `<g class="repl-svg-enz-hit" data-enz="hel" data-focus="hel" tabindex="0" role="button" aria-label="${o.helFull}" opacity="${helOp.toFixed(2)}">`,
        `<path d="M ${(helRenderX - 18).toFixed(1)} ${helCy.toFixed(1)} L ${(helRenderX - 8).toFixed(1)} ${(helCy - 17).toFixed(1)} L ${(helRenderX + 10).toFixed(1)} ${(helCy - 17).toFixed(1)} L ${(helRenderX + 20).toFixed(1)} ${helCy.toFixed(1)} L ${(helRenderX + 10).toFixed(1)} ${(helCy + 17).toFixed(1)} L ${(helRenderX - 8).toFixed(1)} ${(helCy + 17).toFixed(1)} Z" fill="color-mix(in srgb, var(--enz-hel) 78%, var(--surface))" stroke="var(--enz-hel)" stroke-width="2.5" opacity="0.80" filter="url(#repl-enz-shadow)"/>`,
        entryT > 0.25 ? `<line x1="${(helRenderX - 7).toFixed(1)}" y1="${biasY.toFixed(1)}" x2="${(helRenderX + 6).toFixed(1)}" y2="${biasY.toFixed(1)}" stroke="var(--ink-on-dark)" stroke-width="2.2" stroke-linecap="round" opacity="${entryT.toFixed(2)}"/>` : '',
        entryT > 0.25 ? `<polygon points="${(helRenderX + 5).toFixed(1)},${(biasY - 3).toFixed(1)} ${(helRenderX + 11).toFixed(1)},${biasY.toFixed(1)} ${(helRenderX + 5).toFixed(1)},${(biasY + 3).toFixed(1)}" fill="var(--ink-on-dark)" opacity="${entryT.toFixed(2)}"/>` : '',
        showOldLblOp > 0.04 ? `<text x="${(helRenderX + 1).toFixed(1)}" y="${(helCy + 3).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="var(--ink-on-dark)" opacity="${showOldLblOp.toFixed(2)}">${o.initHel || o.hel}</text>` : '',
        showNewLblOp > 0.04 ? `<text x="${(helRenderX + 1).toFixed(1)}" y="${(helCy + 3).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="var(--ink-on-dark)" opacity="${showNewLblOp.toFixed(2)}">${o.hel}</text>` : '',
        `</g>`
      );
    }

    // TOPOISOMERASE / DNA GIRASE 3D MECANÍSTICA (Procarioto: Topo II + ATP ΔLk=−2 | Eucarioto: Nick ssDNA ΔLk→0)
    if (topoOp > 0.04) {
      const txDraw = topoX + topoSlide.dx;
      const ty = yMid + topoDropY;
      const isProk = o.key === 'prok';
      const dashOff = (animP * 22).toFixed(1);
      // Anel orbital anti-horário de alívio torsional
      enzBackLayer.push(
        `<ellipse data-focus="topo" cx="${txDraw.toFixed(1)}" cy="${ty.toFixed(1)}" rx="21" ry="38" fill="none" stroke="var(--enz-topo)" stroke-width="1.35" stroke-dasharray="6 4" stroke-dashoffset="${dashOff}" opacity="${(0.62 * topoOp).toFixed(2)}"/>`,
        isProk
          ? `<ellipse data-focus="topo" cx="${txDraw.toFixed(1)}" cy="${ty.toFixed(1)}" rx="17" ry="44" fill="url(#repl-grad-topo)" stroke="var(--enz-topo)" stroke-width="2.8" opacity="${topoOp.toFixed(2)}"/>`
          : `<path data-focus="topo" d="M ${(txDraw + 14).toFixed(1)} ${(ty + 22).toFixed(1)} C ${(txDraw + 2).toFixed(1)} ${(ty + 46).toFixed(1)}, ${(txDraw - 20).toFixed(1)} ${(ty + 42).toFixed(1)}, ${(txDraw - 18).toFixed(1)} ${ty.toFixed(1)} C ${(txDraw - 20).toFixed(1)} ${(ty - 42).toFixed(1)}, ${(txDraw + 2).toFixed(1)} ${(ty - 46).toFixed(1)}, ${(txDraw + 14).toFixed(1)} ${(ty - 22).toFixed(1)}" fill="url(#repl-grad-topo)" stroke="var(--enz-topo)" stroke-width="2.8" stroke-linecap="round" opacity="${topoOp.toFixed(2)}"/>`
      );
      const reliefLabelPhase = 0.5 - 0.5 * Math.cos(topoPhase * Math.PI * 2);
      const gatePulse = (0.48 + 0.50 * reliefLabelPhase).toFixed(2);
      const pillW = isProk ? 72 : 64;
      const isBasicTopo = document.body?.getAttribute('data-layer') === 'basic';
      const topLabel = isBasicTopo ? 'Destorce' : (isProk ? 'GIR (Topo II)' : 'TOPO I/II');
      const isRelaxingNow = topoOp * entryT > 0.25 && reliefLabelPhase > 0.48;
      const atpLabelTxt = isRelaxingNow ? 'ATP→ADP' : 'ATP';
      const atpW = isRelaxingNow ? 42 : 28;
      const atpFitsRight = txDraw + pillW * 0.5 + 4 + atpW <= totalW - 8;
      const atpX = atpFitsRight ? (txDraw + pillW * 0.5 + 4) : Math.max(8, txDraw - pillW * 0.5 - atpW - 4);
      const botLabel = isBasicTopo
        ? (isRelaxingNow ? 'Aliviando torção' : 'Protege dupla-hélice')
        : (isRelaxingNow
          ? (isProk ? 'Destorcendo ↺ (ΔLk=−2)' : 'Relaxando ↺ (ΔLk=−1)')
          : (isProk ? 'dsDNA · ΔLk = −2' : 'Nick ssDNA · Topo I (sem ATP)'));
      const yRealTop = topoStrandPos ? Math.min(topoStrandPos.yA, topoStrandPos.yB) : (ty - 14);
      const yRealBot = topoStrandPos ? Math.max(topoStrandPos.yA, topoStrandPos.yB) : (ty + 14);
      const coreCue = isProk
        ? [
            `<line x1="${(txDraw - 3).toFixed(1)}" y1="${(yRealTop - 2).toFixed(1)}" x2="${(txDraw - 3).toFixed(1)}" y2="${(yRealBot + 2).toFixed(1)}" stroke="var(--surface)" stroke-width="3.4" stroke-linecap="round" opacity="0.88"/>`,
            `<line x1="${(txDraw - 3).toFixed(1)}" y1="${(yRealTop - 1).toFixed(1)}" x2="${(txDraw - 3).toFixed(1)}" y2="${(yRealBot + 1).toFixed(1)}" stroke="var(--enz-lig)" stroke-width="1.8" stroke-dasharray="2.5 2.5" opacity="${gatePulse}"/>`,
            `<path d="M ${(txDraw + 4).toFixed(1)} ${(yRealTop + 1).toFixed(1)} C ${(txDraw + 15).toFixed(1)} ${ty.toFixed(1)}, ${(txDraw + 15).toFixed(1)} ${(ty + 4).toFixed(1)}, ${(txDraw + 5).toFixed(1)} ${(yRealBot - 1).toFixed(1)}" fill="none" stroke="var(--enz-lig)" stroke-width="1.7" stroke-linecap="round" opacity="${gatePulse}"/>`,
            `<polygon points="${(txDraw + 2.2).toFixed(1)},${(yRealBot - 3.8).toFixed(1)} ${(txDraw + 8.0).toFixed(1)},${(yRealBot - 2.0).toFixed(1)} ${(txDraw + 4.2).toFixed(1)},${(yRealBot + 1.8).toFixed(1)}" fill="var(--enz-lig)" opacity="${gatePulse}"/>`
          ].join('')
        : [
            `<line x1="${(txDraw - 3.0).toFixed(1)}" y1="${yRealTop.toFixed(1)}" x2="${(txDraw + 3.0).toFixed(1)}" y2="${yRealTop.toFixed(1)}" stroke="var(--surface)" stroke-width="4.4" stroke-linecap="round" opacity="0.94"/>`,
            `<circle cx="${txDraw.toFixed(1)}" cy="${yRealTop.toFixed(1)}" r="2.7" fill="var(--enz-topo)" stroke="var(--surface)" stroke-width="1" opacity="${gatePulse}"/>`,
            `<path d="M ${(txDraw - 8).toFixed(1)} ${(yRealTop - 8).toFixed(1)} C ${(txDraw + 6).toFixed(1)} ${(yRealTop - 11).toFixed(1)}, ${(txDraw + 12).toFixed(1)} ${yRealTop.toFixed(1)}, ${(txDraw + 4).toFixed(1)} ${(yRealTop + 10).toFixed(1)}" fill="none" stroke="var(--enz-topo)" stroke-width="1.7" stroke-linecap="round" opacity="${gatePulse}"/>`,
            `<polygon points="${(txDraw + 1.5).toFixed(1)},${(yRealTop + 7.5).toFixed(1)} ${(txDraw + 7.2).toFixed(1)},${(yRealTop + 9.2).toFixed(1)} ${(txDraw + 3.4).toFixed(1)},${(yRealTop + 12.8).toFixed(1)}" fill="var(--enz-topo)" opacity="${gatePulse}"/>`
          ].join('');

      enzFrontLayer.push(
        `<g class="repl-svg-enz-hit" data-enz="topo" data-focus="topo" tabindex="0" role="button" aria-label="${o.topoFull}" opacity="${topoOp.toFixed(2)}">`,
        `<path d="M ${(txDraw - 12).toFixed(1)} ${(ty - 29).toFixed(1)} A 17 44 0 0 1 ${(txDraw + 12).toFixed(1)} ${(ty - 29).toFixed(1)}" fill="none" stroke="var(--enz-topo)" stroke-width="6.2" stroke-linecap="round"/>`,
        `<path d="M ${(txDraw - 12).toFixed(1)} ${(ty + 29).toFixed(1)} A 17 44 0 0 0 ${(txDraw + 12).toFixed(1)} ${(ty + 29).toFixed(1)}" fill="none" stroke="var(--enz-topo)" stroke-width="6.2" stroke-linecap="round"/>`,
        `<path d="M ${(txDraw - 13).toFixed(1)} ${(ty - 26).toFixed(1)} C ${(txDraw - 17).toFixed(1)} ${(ty - 44).toFixed(1)}, ${(txDraw + 17).toFixed(1)} ${(ty - 44).toFixed(1)}, ${(txDraw + 13).toFixed(1)} ${(ty - 26).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="1.9" stroke-linecap="round"/>`,
        `<polygon points="${(txDraw - 22.5).toFixed(1)},${(ty - 4).toFixed(1)} ${(txDraw - 17.5).toFixed(1)},${(ty - 4).toFixed(1)} ${(txDraw - 20.5).toFixed(1)},${(ty + 2.5).toFixed(1)}" fill="var(--enz-topo)" opacity="0.82"/>`,
        `<polygon points="${(txDraw + 17.5).toFixed(1)},${(ty + 4).toFixed(1)} ${(txDraw + 22.5).toFixed(1)},${(ty + 4).toFixed(1)} ${(txDraw + 20.5).toFixed(1)},${(ty - 2.5).toFixed(1)}" fill="var(--enz-topo)" opacity="0.82"/>`,
        coreCue,
        `<line x1="${txDraw.toFixed(1)}" y1="${(ty - 46).toFixed(1)}" x2="${txDraw.toFixed(1)}" y2="${(ty - 64).toFixed(1)}" stroke="var(--enz-topo)" stroke-width="1.5" stroke-dasharray="2.5 2"/>`,
        `<rect x="${(txDraw - pillW / 2).toFixed(1)}" y="${(ty - 81).toFixed(1)}" width="${pillW}" height="17" rx="8.5" fill="var(--enz-topo)"/>`,
        `<text x="${txDraw.toFixed(1)}" y="${(ty - 69.5).toFixed(1)}" text-anchor="middle" font-size="7.6" font-weight="700" font-family="var(--font-mono)" fill="var(--on-enz-topo)">${topLabel}</text>`,
        isProk
          ? `<rect x="${atpX.toFixed(1)}" y="${(ty - 80).toFixed(1)}" width="${atpW}" height="15" rx="7.5" fill="color-mix(in srgb, var(--enz-lig) 18%, var(--surface))" stroke="var(--enz-lig)" stroke-width="1.2"/><text x="${(atpX + atpW * 0.5).toFixed(1)}" y="${(ty - 70.0).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">${atpLabelTxt}</text>`
          : '',
        `<text x="${txDraw.toFixed(1)}" y="${(ty + 59).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--enz-topo)">${botLabel}</text>`,
        `</g>`
      );

      // Pílula discreta confirmando B-DNA relaxado distal à Topoisomerase
      if (xEnd - topoX >= 84 && topoOp > 0.18) {
        const relX = Math.min(totalW - 50, Math.max(topoX + 82, xEnd - 46));
        enzFrontLayer.push(
          `<g opacity="${(0.88 * topoOp * entryT).toFixed(2)}" pointer-events="none">`,
          `<line x1="${(relX - 32).toFixed(1)}" y1="${yMid - 34}" x2="${(relX + 32).toFixed(1)}" y2="${yMid - 34}" stroke="var(--border)" stroke-width="1" stroke-dasharray="3 3"/>`,
          `<rect x="${(relX - 43).toFixed(1)}" y="${yMid - 54}" width="86" height="15" rx="7.5" fill="var(--surface)" stroke="var(--border)" stroke-width="0.9"/>`,
          `<text x="${relX.toFixed(1)}" y="${yMid - 44.0}" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">B-DNA relaxado</text>`,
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

    // Vincula grupos existentes por id sem duplicar 11 <g> órfãos
    Object.entries(repl.layerEls || {}).forEach(([id, el]) => {
      if (el && !el.hasAttribute('data-layer')) el.setAttribute('data-layer', id);
    });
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
    fillLayer('repl-layer-callouts-bot', renderCalloutLane(botCallouts.map(it => ({ ...it, text: flipDirText(it.text) })), 324, -15, totalW));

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
      const isBasicHud = document.body?.getAttribute('data-layer') === 'basic';
      if (isBasicHud) {
        if (pos === 0) hudEnzEl.textContent = 'Enzimas: Helicase pronta para abrir o DNA';
        else if (pos >= limits.maxPos) hudEnzEl.textContent = 'Enzimas: DNA Polimerase + DNA Ligase concluíram ✓';
        else hudEnzEl.textContent = `Enzimas: Helicase · Primase · DNA Polimerase${anyLigase ? ' · DNA Ligase' : ''}`;
      } else if (pos === 0) hudEnzEl.textContent = `${o.label}: ${o.initLabel} · ${o.initHel || o.hel} na origem (pré-abertura)`;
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

  return { renderReplicationScene, computeStrandAngle };
}

