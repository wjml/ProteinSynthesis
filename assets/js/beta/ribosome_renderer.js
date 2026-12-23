/**
 * assets/js/beta/ribosome_renderer.js
 * Motor SVG 3D contínuo do Ribossomo 70S/80S (tRNA, sítios E/P/A, cadeia polipeptídica e polissomo).
 */

import { createSvgScenePool } from './svg_scene_pool.js';
import {
  BASE_COLORS,
  baseInk,
  buildLocalBasePath,
  emitLocalRotatedBase
} from './dna_glyphs.js';
import {
  build3dDefs,
  classSphereFill,
  catmullRomPath,
  emit3dSphere,
  edgeSlideTransform,
  emitTrnaCloverleaf
} from './svg_3d_defs.js';
import { getReleaseFactorFor, analyzeWobblePair } from './dogma_engine.js';
import {
  smoothstep,
  anticodonFor,
  classColorForType,
  chemInkForType
} from './ribosome_aa_meta.js';

export function createRibosomeSceneRenderer({
  svgEl,
  hudCodeEl,
  siteE,
  siteP,
  siteA,
  ribo,
  getModel,
  hasCanonicalStop,
  aaLabelForStep
}) {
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
        `<text x="0" y="8" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">H₂O → PTC</text>`,
        `<text x="0" y="25" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${anti}</text>`,
        `</g>`
      ].join('');
    }
    const antiBases = String(anti || '').slice(0, 3).split('');
    const out = [];
    emitTrnaCloverleaf(out, {
      cx,
      cy,
      scale,
      clr,
      antiBases,
      basePitch: RIBO_BASE_PITCH,
      toothLen: 14.5,
      toothRelief: 3.6,
      toothHw: 8.0,
      showLabels: true,
      showBaseLetters: true,
      showHBonds: false,
      cargo,
      cargoFill: clr,
      cargoInk: opts.cargoInk || 'var(--on-accent)',
      cargoOpacity: cargoOp,
      cargoMode: 'pill',
      bendDeg: Number.isFinite(opts.bendDeg) ? opts.bendDeg : 0,
      opacity: op,
      shadowFilter: 'url(#rb3d-shadow)',
      hitAttr: `data-ribo-hit="${hit}"`,
      ariaLabel: label
    });
    return out.join('');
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
    const isInit = activeIdx === 0 && activeSt?.kind === 'start';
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

    // Montagem progressiva na iniciação (Euk: 40S varre 5'→3' até AUG | Prok: 30S ancora direto via Shine-Dalgarno ↔ 16S rRNA)
    const isProk = ribo.org === 'prok';
    const initScanT = isInit ? (idle ? 0 : smoothstep(0, 0.42, subPhase)) : 1;
    const dx40S = (isInit && !isProk) ? -58 * (1 - initScanT) : 0;
    const initJoin60T = isInit ? (idle ? 0 : smoothstep(0.66, 1.0, subPhase)) : 1;
    const largeSlide = edgeSlideTransform({
      enterT: isInit ? (idle ? 0.55 : initJoin60T) : 1,
      fromY: -130,
      minOp: 0.72
    });
    const dy60Init = isInit ? largeSlide.dy : 0;
    const op60Init = isInit ? largeSlide.op : 1;

    // Headroom citoplasmático no topo (+22px; +36px extras no Polissomo) para a cadeia nascente curvar sem colidir!
    const yOff = (ribo.polysome ? 36 : 0) + 22;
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
        const adv = (activeIdx + easeTransloc) * 26;
        const span = 520;
        const rawPos = (idx * 175 + adv) % span;
        const chainLen = Math.max(1, Math.min(6, Math.floor((rawPos / span) * 5) + 1));
        const mx = 120 + rawPos;
        const edgeFade = Math.min(1, Math.min(rawPos / 36, (span - rawPos) / 36));
        polyParts.push(`<g opacity="${(0.3 + 0.7 * edgeFade).toFixed(2)}">`);
        polyParts.push(`<ellipse cx="${mx.toFixed(1)}" cy="18" rx="24" ry="9.5" fill="color-mix(in srgb, var(--accent) 22%, var(--surface))" stroke="var(--accent)" stroke-width="1.5"/>`);
        polyParts.push(`<text x="${mx.toFixed(1)}" y="21" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--text)">${m.largeSub}/${m.smallSub} #${idx + 1}</text>`);
        for (let b = 0; b < chainLen; b++) {
          polyParts.push(`<circle cx="${(mx - 6 + b * 6).toFixed(1)}" cy="${6 - (b % 2) * 2}" r="2.4" fill="var(--strand-lead)"/>`);
        }
        polyParts.push(`</g>`);
      });
      polyParts.push(`</g>`);
    }

    // 2. Camada Subunidade Maior (60S/50S) + Hastes L1 / L7-L12 + Túnel + Sítios E/P/A (borda inferior em y=166 acima da alça anticódon!)
    const largeParts = [];
    const canonicalDone = done && hasCanonicalStop();
    const l1SwingDeg = (-6 - 18 * Math.sin(easeTransloc * Math.PI)).toFixed(1);
    const l7FlexDeg = (4 + 8 * Math.sin(Math.min(1, decodeT * 0.6 + translocT * 0.7) * Math.PI)).toFixed(1);
    largeParts.push(`<g transform="translate(0,${yTop.toFixed(1)})" opacity="${canonicalDone ? '0.68' : op60Init.toFixed(2)}">`);
    // Haste L1 articulada (empurra tRNA descarregado no Sítio E durante translocação) + Haste L7/L12 (recruta fatores GTP)
    largeParts.push(
      `<g data-ribo-stalk="L1" transform="translate(204,112) rotate(${l1SwingDeg})" pointer-events="none">`,
      `<path d="M 0 0 C -22 -14, -36 -30, -28 -44 C -20 -52, -6 -42, 4 -20 Z" fill="url(#rb3d-rad-accent)" stroke="var(--accent)" stroke-width="1.6" opacity="0.88"/>`,
      `<text x="-18" y="-26" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">L1</text>`,
      `</g>`,
      `<g data-ribo-stalk="L7L12" transform="translate(556,112) rotate(${l7FlexDeg})" pointer-events="none">`,
      `<path d="M 0 0 C 20 -16, 36 -28, 30 -42 C 22 -50, 8 -38, -2 -18 Z" fill="color-mix(in srgb, var(--enz-topo) 20%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.5" opacity="0.86"/>`,
      `<text x="18" y="-25" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">L7/12</text>`,
      `</g>`
    );
    largeParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="largeSub" tabindex="0" role="button" aria-label="Subunidade Maior ${m.largeSub}">`,
      `<path d="M 196 168 C 186 78, 248 44, 356 44 L 360 76 L 400 76 L 404 44 C 520 44, 574 78, 564 168 Z" fill="url(#rb3d-rad-accent)" stroke="var(--accent)" stroke-width="2.2" filter="url(#rb3d-shadow)"/>`,
      `<rect x="206" y="158" width="348" height="10" rx="5" fill="url(#rb3d-ao-cleft)" opacity="0.55" pointer-events="none"/>`,
      `<path d="M 218 106 C 232 62, 276 52, 344 52" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.34" pointer-events="none"/>`,
      `<text x="${isBasic ? '208' : '226'}" y="60" font-size="${isBasic ? '8.4' : '10.2'}" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Subunidade Maior' : m.largeSub}</text>`,
      `</g>`
    );
    largeParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="tunnel" tabindex="0" role="button" aria-label="Túnel de saída polipeptídica">`,
      `<rect x="358" y="38" width="44" height="40" rx="8" fill="url(#riboTunnelGrad)" stroke="var(--border)" stroke-dasharray="3 2" stroke-width="1.4"/>`,
      `<text x="352" y="54" text-anchor="end" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Túnel</text>`,
      `</g>`
    );
    [
      { id: 'siteE', x: SITE_E_X, label: 'E', basicLabel: 'Saída', clr: 'var(--muted)' },
      { id: 'siteP', x: SITE_P_X, label: 'P', basicLabel: 'Montagem', clr: 'var(--accent)' },
      { id: 'siteA', x: SITE_A_X, label: 'A', basicLabel: 'Entrada', clr: 'var(--base-t)' }
    ].forEach((pk) => {
      const lblX = pk.id === 'siteP' ? (pk.x - 42) : pk.x;
      const lblAnchor = pk.id === 'siteP' ? 'start' : 'middle';
      largeParts.push(
        `<g class="dogma-svg-hit" data-ribo-hit="${pk.id}" tabindex="0" role="button" aria-label="Sítio ${pk.label}">`,
        `<rect x="${pk.x - 45}" y="88" width="90" height="78" rx="12" fill="color-mix(in srgb, ${pk.clr} 8%, var(--surface))" stroke="${pk.clr}" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.94"/>`,
        `<text x="${lblX}" y="83" text-anchor="${lblAnchor}" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="${pk.clr}">${isBasic ? pk.basicLabel : `Sítio ${pk.label}`}</text>`,
        `</g>`
      );
    });
    // PTC posicionado no ombro superior direito da 60S/50S — 18px acima de Sítio A e livre do túnel/cadeia nascente!
    largeParts.push(
      `<g class="dogma-svg-hit" data-ribo-hit="ptc" tabindex="0" role="button" aria-label="Centro Peptidil-Transferase (${m.ptcRna})">`,
      `<rect x="414" y="46" width="${isBasic ? 88 : 68}" height="19" rx="9.5" fill="${ptcActive ? 'color-mix(in srgb, var(--enz-lig) 34%, var(--surface))' : 'var(--surface)'}" stroke="${ptcActive ? 'var(--enz-lig)' : 'var(--enz-fix)'}" stroke-width="${ptcActive ? 2.2 : 1.5}"/>`,
      `<text x="${isBasic ? 458 : 448}" y="58.5" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="${ptcActive ? 'var(--enz-lig)' : 'var(--enz-fix)'}">${isBasic ? 'Montagem (PTC)' : m.ptcRna}</text>`,
      ptcActive ? `<path d="M 392 98 Q 428 84 464 98" fill="none" stroke="var(--enz-lig)" stroke-width="5.5" stroke-linecap="round" opacity="0.28" filter="url(#rb3d-glow)"/><path d="M 392 98 Q 428 84 464 98" fill="none" stroke="var(--enz-lig)" stroke-width="2.2" stroke-dasharray="4 2"/>` : '',
      ptcActive && !isStop ? `<rect x="414" y="25" width="108" height="15" rx="7.5" fill="var(--surface)" stroke="var(--enz-lig)" stroke-width="1.1"/><text x="468" y="35.2" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)">Ligação Peptídica →</text>` : '',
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
    let anchorX = SITE_P_X;
    if (visibleExisting.length > 0) {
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
    }

    // Novo aminoácido no Sítio A inserido ANTES de chainLines para conexão peptídica contínua (sem ramificação cruzada!)
    if (!done && !isInit && !idle && !isStop && activeSt?.aa && easeAdv > 0.04) {
      const aXNow = SITE_A_X + (1 - decodeT) * 44 + slideShiftX;
      const aYNow = 96;
      const dest0 = chainPointAt(0, releaseLift);
      const nx = aXNow * (1 - easeAdv) + dest0.x * easeAdv;
      const ny = aYNow * (1 - easeAdv) + dest0.y * easeAdv;
      nodes.unshift({ x: nx, y: ny, aa: activeSt.aa, label: aaLabelForStep(activeSt, activeIdx), op: 1 });
    }

    if (visibleExisting.length > 0 && !canonicalDone) {
      const tailEnd = nodes[0];
      if (tailEnd) {
        chainLines.push(`<path d="M ${anchorX.toFixed(1)} ${(114 + releaseLift).toFixed(1)} Q ${((anchorX + tailEnd.x) * 0.5).toFixed(1)} ${(88 + releaseLift).toFixed(1)} ${tailEnd.x.toFixed(1)} ${tailEnd.y.toFixed(1)}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round"/>`);
      }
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
          fontSize: 7.5,
          opacity: op,
          shadowFilter: 'url(#rb3d-shadow)'
        });
      });
      const nTip = nodes[nodes.length - 1];
      const nBadgeText = hiddenNCount > 0 ? `N (+${hiddenNCount} aa)` : 'N-term';
      const nBadgeW = hiddenNCount > 0 ? 64 : 44;
      const nBadgeX = Math.max(8, nTip.x - nBadgeW - 16);
      const nBadgeY = Math.max(8, nTip.y - 8);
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

    const activeCode = document.getElementById('wb-genetic-code')?.value || 'standard';
    const emitCodonHBonds = (cx, codonStr, op) => {
      if (op <= 0.05 || !codonStr || codonStr.length < 3) return;
      const wobbleInfo = analyzeWobblePair(codonStr, anticodonFor(codonStr), activeCode);
      const hasWobble = Boolean(wobbleInfo?.isWobble);
      for (let bi = 0; bi < 3; bi++) {
        const b = codonStr[bi];
        const hb = (b === 'G' || b === 'C') ? 3 : 2;
        const bx = cx + (bi - 1) * RIBO_BASE_PITCH;
        const isWobblePos = bi === 2 && hasWobble;
        const dotClr = isWobblePos ? 'var(--enz-lig)' : 'var(--accent)';
        for (let d = 0; d < hb; d++) {
          const dx = bx + (d - (hb - 1) / 2) * 3.4;
          trnaParts.push(`<circle cx="${dx.toFixed(1)}" cy="191" r="${isWobblePos ? 1.55 : 1.35}" fill="${dotClr}" opacity="${op.toFixed(2)}"/>`);
        }
      }
    };

    if (!done && activeSt) {
      // Sítio E: tRNA descarregado saindo suavemente rumo à borda superior-esquerda
      if (!idle && exitSt && exitSt.kind !== 'stop' && easeTransloc < 0.92) {
        const eOutSlide = edgeSlideTransform({
          enterT: 1,
          exitT: easeTransloc,
          toX: -175,
          toY: -115,
          minOp: 0.08
        });
        trnaParts.push(drawTrnaSvg(SITE_E_X + eOutSlide.dx, trnaBaseY + eOutSlide.dy, '', anticodonFor(exitSt.codon), 'var(--muted)', { opacity: 0.78 * eOutSlide.op, hit: 'siteE', ariaLabel: `tRNA saindo no Sítio E (${exitSt.aa.abbr})` }));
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
            const initPillTxt = isProk ? 'Acoplamento SD ↔ 16S' : "Varredura 5'→3' ▶";
            trnaParts.push(`<rect x="${(initInX - 60).toFixed(1)}" y="24" width="120" height="16" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.2"/><text x="${initInX.toFixed(1)}" y="34.5" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${initPillTxt}</text>`);
          }
          if (initDockT > 0.65) emitCodonHBonds(initInX, activeSt.codon, (initDockT - 0.65) / 0.35);
        } else {
          trnaParts.push(
            `<g opacity="0.90">`,
            `<text x="${SITE_P_X}" y="122" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)">` +
            `<tspan x="${SITE_P_X}" dy="0">${isProk ? `SD ↔ 16S (${m.smallSub})` : `Varredura (${m.smallSub})`}</tspan>` +
            `<tspan x="${SITE_P_X}" dy="12">${m.initTrna} → AUG</tspan></text>`,
            `</g>`
          );
        }
      } else if (prevSt && prevSt.kind !== 'stop') {
        const pClr = classColorForType(prevSt.aa.type);
        const pX = SITE_P_X + slideShiftX;
        const pHybridBend = (!idle && !isInit && !isStop) ? -14 * Math.sin(Math.min(1, ptcT * 0.75 + translocT * 0.65) * Math.PI) : 0;
        trnaParts.push(drawTrnaSvg(pX, trnaBaseY, '', anticodonFor(prevSt.codon), pClr, { bendDeg: pHybridBend, hit: 'siteP', ariaLabel: `Peptidil-tRNA no Sítio P (${prevSt.aa.abbr})` }));
        if (idle || easeTransloc < 0.35) emitCodonHBonds(pX, prevSt.codon, idle ? 1 : (1 - easeTransloc / 0.35));
      }

      // Sítio A: em idle exibe silhueta pontilhada de ancoragem aguardando o tRNA cognato; na animação entra e transloca!
      if (!isInit) {
        const rfShort = activeCode === 'mito_vert'
          ? ((activeSt.codon === 'AGA' || activeSt.codon === 'AGG') ? 'mtRF1' : 'mtRF1a')
          : (ribo.org === 'prok'
            ? (activeSt.codon === 'UAA' ? 'RF1/RF2' : (activeSt.codon === 'UGA' ? 'RF2' : 'RF1'))
            : 'eRF1');
        if (idle) {
          const guideClr = isStop ? 'var(--base-u)' : 'var(--base-t)';
          trnaParts.push(
            `<path d="M ${SITE_A_X - 18} 118 H ${SITE_A_X + 18} L ${SITE_A_X + 24} 152 H ${SITE_A_X - 24} Z" fill="none" stroke="${guideClr}" stroke-width="1.3" stroke-dasharray="3 2" opacity="0.65"/>`,
            `<text x="${SITE_A_X}" y="131" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="${guideClr}" opacity="0.92">` +
            `<tspan x="${SITE_A_X}" dy="0">${isStop ? 'Aguardando' : 'Livre · Sítio A'}</tspan>` +
            `<tspan x="${SITE_A_X}" dy="12">${isStop ? rfShort : activeSt.codon}</tspan></text>`
          );
        } else {
          const aInSlide = edgeSlideTransform({ enterT: decodeT, fromX: 195, fromY: -115, minOp: 0.12 });
          const aX = SITE_A_X + aInSlide.dx + slideShiftX;
          const aY = trnaBaseY + aInSlide.dy;
          const aClr = isStop ? 'var(--base-u)' : classColorForType(activeSt.aa.type);
          // Fade suave na transferência de cargo ao PTC (sem pop abrupto) + estado híbrido A/P na translocação
          const cargoFade = isStop ? 1 : (ptcT <= 0.35 ? 1 : Math.max(0, 1 - smoothstep(0.35, 0.62, ptcT)));
          const aHybridBend = isStop ? 0 : -12 * Math.sin(Math.min(1, ptcT * 0.55 + translocT * 0.85) * Math.PI);
          trnaParts.push(drawTrnaSvg(
            aX,
            aY,
            isStop ? rfShort : activeSt.aa.abbr,
            isStop ? 'STOP' : anticodonFor(activeSt.codon),
            aClr,
            {
              isStop,
              bendDeg: aHybridBend,
              opacity: aInSlide.op,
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
              ? getReleaseFactorFor(activeSt.codon, ribo.org, activeCode)
              : (isTranslocPhase ? m.efTransloc : m.efDecode));
          const facSlide = edgeSlideTransform({ enterT: decodeT, fromX: 140, minOp: 0.15 });
          const fx = isTranslocPhase ? (576 - 14 * Math.sin(translocT * Math.PI)) : (578 + facSlide.dx);
          trnaParts.push(
            `<g class="dogma-svg-hit" data-ribo-hit="factor" tabindex="0" role="button" aria-label="Fator ${factorText}" opacity="${isTranslocPhase ? '1' : facSlide.opacity}">`,
            `<rect x="${fx.toFixed(1)}" y="102" width="114" height="22" rx="11" fill="color-mix(in srgb, var(--enz-topo) 18%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.6"/>`,
            `<text x="${(fx + 57).toFixed(1)}" y="116" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${factorText}</text>`,
            `</g>`
          );
          if (!isStop && !isBasic && ((subPhase > 0.30 && subPhase < 0.62) || subPhase > 0.80)) {
            const gdpT = subPhase > 0.80 ? (subPhase - 0.80) / 0.20 : (subPhase - 0.30) / 0.32;
            const gdpSlide = edgeSlideTransform({ enterT: 1, exitT: gdpT, toX: 120, toY: 65 });
            const gx = 636 + gdpSlide.dx;
            const gy = 136 + gdpSlide.dy;
            if (gdpSlide.op > 0.08) {
              trnaParts.push(`<text x="${gx.toFixed(1)}" y="${gy.toFixed(1)}" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-lig)" opacity="${gdpSlide.opacity}">GDP + Pi ↗</text>`);
            }
          }
        }
      }
    }
    // Indicadores sutis de fluxo citoplasmático nas margens laterais (quando fora do Desafio tRNA)
    if (!ribo.gameMode && !done && !isStop && ribo.idx > 0) {
      const flowRightLbl = isBasic ? 'tRNA trazendo aa →' : `aa-tRNA · ${ribo.org === 'prok' ? 'EF-Tu' : 'eEF1A'} →`;
      trnaParts.push(
        `<text x="68" y="92" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)" opacity="0.78">← tRNA livre</text>`,
        `<text x="676" y="92" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)" opacity="0.82">${flowRightLbl}</text>`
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
      trnaParts.push(drawTrnaSvg(rxNow, ryNow, ra.aa, ra.anti, 'var(--danger)', { cargoInk: 'var(--on-danger)', scale: 0.88, opacity: 0.94, hit: 'factor' }));
      trnaParts.push(
        `<rect x="${(rxNow - 44).toFixed(1)}" y="${(ryNow - 62).toFixed(1)}" width="88" height="16" rx="8" fill="var(--danger)" stroke="var(--surface)" stroke-width="1"/>`,
        `<text x="${rxNow.toFixed(1)}" y="${(ryNow - 51).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--on-danger)">✗ Rejeitado!</text>`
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
      `<rect x="26" y="${mrnaY - 10.5}" width="110" height="21" rx="10.5" fill="var(--surface)" stroke="var(--border)" stroke-width="1.3"/>`,
      `<text x="81" y="${mrnaY + 2.5}" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? "Início (5')" : (ribo.org === 'euk' ? "m⁷G·eIF4E/4A → Kozak" : "SD 5'-AGGAGG ↔ 16S")}</text>`,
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
    mrnaParts.push(`</g>`);

    // 6. Camada Subunidade Menor (40S / 30S) com varredura na iniciação e dissociação explícita apenas com STOP canônico
    const smallY = 232 + yOff + (canonicalDone ? 18 : 0);
    const smallParts = [
      `<g class="dogma-svg-hit" data-ribo-hit="smallSub" tabindex="0" role="button" aria-label="Subunidade Menor ${m.smallSub}" opacity="${canonicalDone ? '0.68' : '1'}" transform="translate(${dx40S.toFixed(1)},0) rotate(${ratchetDeg.toFixed(2)} 380 ${smallY + 20})">`,
      `<path d="M 210 ${smallY} H 550 C 550 ${smallY + 40}, 490 ${smallY + 46}, 380 ${smallY + 46} C 270 ${smallY + 46}, 210 ${smallY + 40}, 210 ${smallY} Z" fill="url(#rb3d-rad-lead)" stroke="var(--strand-lead)" stroke-width="2" filter="url(#rb3d-shadow)"/>`,
      `<path d="M 232 ${smallY + 8} H 528" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" opacity="0.32" pointer-events="none"/>`,
      `<text x="380" y="${smallY + 26}" text-anchor="middle" font-size="9.4" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${isBasic ? "Subunidade Menor · Leitura 5' → 3' ▶" : `${m.smallSub} · Centro Decodificador · Leitura 5' → 3' ▶`}</text>`,
      `</g>`,
      translocT > 0.05
        ? `<g pointer-events="none"><rect x="314" y="${smallY + 33}" width="132" height="16" rx="8" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.3"/><text x="380" y="${smallY + 43.5}" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">mRNA desliza ◀ 3 nt</text></g>`
        : ''
    ];

    svgEl.setAttribute('viewBox', `4 4 748 ${ribo.polysome ? 344 : 310}`);
    riboPool.patchLayer('polysome', () => polyParts.join(''));
    riboPool.patchLayer('large', () => largeParts.join(''));
    riboPool.patchLayer('chain', () => `${chainLines.join('')}${chainBeads.join('')}`);
    riboPool.setTransform('chain', `translate(0,${yTop.toFixed(1)})`);
    riboPool.patchLayer('trna', () => trnaParts.join(''));
    riboPool.patchLayer('mrna', () => mrnaParts.join(''));
    riboPool.patchLayer('small', () => smallParts.join(''));
  };


  return {
    render: renderRibosomeSvg,
    clear: () => riboPool?.clear()
  };
}
