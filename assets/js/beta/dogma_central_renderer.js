/**
 * assets/js/beta/dogma_central_renderer.js
 * Renderizador SVG Flagship 3D puro (zero dependência de DOM) para o
 * Estúdio Contínuo do Dogma Central na Bancada Molecular:
 * - Envelope nuclear curvo (--enz-topo) + NPC octamérico 3D
 * - Fase 1: B-DNA 3D fechado em 0% abrindo com CMG/DnaB, Topo/Girase, SSB e Pols 3D
 * - Fase 2: RNA Pol II/σ⁷⁰ bilobada 3D, híbrido restrito à bolha, ssRNA com bases reais, Cap m⁷G, Lariat & Poli-A 3D
 * - Fase 3: Fita física contínua de mRNP atravessando o NPC (ou acoplamento 70S) — zero pílula flutuante
 * - Fase 4: Ribossomo 80S / Polissomo 70S com túnel de saída, bolsos E/P/A, tRNA em trevo e cadeia N→C sem empilhamento
 * - Fase 5: Morph 1ª→2ª→3ª (núcleo hidrofóbico + S–S) → 4ª (subunidades 3D + Heme Fe²⁺ / HbS / CFTR / NMD)
 */

import {
  BASE_COLORS,
  GROOVE_OFFSET,
  smoothstep,
  emitContouredBase,
  emitLocalRotatedBase,
  emitHBondDots,
  emitHelixRibbon
} from './dna_glyphs.js';
import {
  classSphereFill,
  catmullRomPath,
  emit3dSphere,
  emit3dCapsule,
  emit3dEnzymeBlob,
  edgeSlideTransform
} from './svg_3d_defs.js';

const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };
const COMP_RNA = { A: 'U', U: 'A', C: 'G', G: 'C' };

function chemInk(type = '') {
  if (type.includes('Apolar')) return 'var(--on-chem-apolar)';
  if (type.includes('Polar')) return 'var(--on-chem-polar)';
  if (type.includes('Ácido')) return 'var(--on-chem-acid)';
  if (type.includes('Básico')) return 'var(--on-chem-basic)';
  return 'var(--on-accent)';
}

function evalQuad(p0, p1, p2, t) {
  const omt = 1 - t;
  const x = omt * omt * p0[0] + 2 * omt * t * p1[0] + t * t * p2[0];
  const y = omt * omt * p0[1] + 2 * omt * t * p1[1] + t * t * p2[1];
  const dx = 2 * omt * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const dy = 2 * omt * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  return { x, y, angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

function evalEukBridge(u) {
  const clamped = Math.max(0, Math.min(1, u));
  if (clamped <= 0.52) {
    return evalQuad([366, 332], [438, 320], [494, 252], clamped / 0.52);
  }
  return evalQuad([494, 252], [520, 206], [552, 186], (clamped - 0.52) / 0.48);
}

function evalProkBridge(u) {
  return evalQuad([364, 276], [460, 224], [552, 186], Math.max(0, Math.min(1, u)));
}

function sampleLinear(pts, x0, step, x) {
  const f = (x - x0) / step;
  const i0 = Math.max(0, Math.min(pts.length - 1, Math.floor(f)));
  const i1 = Math.max(0, Math.min(pts.length - 1, i0 + 1));
  const t = Math.max(0, Math.min(1, f - i0));
  const a = pts[i0];
  const b = pts[i1];
  return {
    x,
    yTop: a.yTop + (b.yTop - a.yTop) * t,
    yBot: a.yBot + (b.yBot - a.yBot) * t,
    dTop: a.dTop + (b.dTop - a.dTop) * t,
    dBot: a.dBot + (b.dBot - a.dBot) * t,
    openEnv: (a.openEnv || 0) + ((b.openEnv || 0) - (a.openEnv || 0)) * t,
    bubEnv: (a.bubEnv || 0) + ((b.bubEnv || 0) - (a.bubEnv || 0)) * t
  };
}

function emitCloverTrna(targetArr, cx, footY, sc, aaLabel, aaFill, aaInk, opacity = 1, antiBases = ['U', 'A', 'C'], showHBonds = true) {
  const armY = footY - 19 * sc;
  const topY = footY - 33 * sc;
  const opVal = Math.max(0, Math.min(1, opacity));
  const opStr = opVal.toFixed(2);
  targetArr.push(
    `<g opacity="${opStr}">`,
    `<path d="M ${(cx - 2.6 * sc).toFixed(1)} ${(topY + 4 * sc).toFixed(1)} L ${(cx - 2.6 * sc).toFixed(1)} ${(armY - 3 * sc).toFixed(1)} C ${(cx - 10 * sc).toFixed(1)} ${(armY - 6 * sc).toFixed(1)}, ${(cx - 11 * sc).toFixed(1)} ${(armY + 5 * sc).toFixed(1)}, ${(cx - 3.6 * sc).toFixed(1)} ${(armY + 2.6 * sc).toFixed(1)} L ${(cx - 3.6 * sc).toFixed(1)} ${(footY - 2.4 * sc).toFixed(1)} C ${(cx - 6 * sc).toFixed(1)} ${(footY + 1.8 * sc).toFixed(1)}, ${(cx + 6 * sc).toFixed(1)} ${(footY + 1.8 * sc).toFixed(1)}, ${(cx + 3.6 * sc).toFixed(1)} ${(footY - 2.4 * sc).toFixed(1)} L ${(cx + 3.6 * sc).toFixed(1)} ${(armY + 2.6 * sc).toFixed(1)} C ${(cx + 11 * sc).toFixed(1)} ${(armY + 5 * sc).toFixed(1)}, ${(cx + 10 * sc).toFixed(1)} ${(armY - 6 * sc).toFixed(1)}, ${(cx + 2.6 * sc).toFixed(1)} ${(armY - 3 * sc).toFixed(1)} L ${(cx + 2.6 * sc).toFixed(1)} ${(topY + 4 * sc).toFixed(1)} Z" fill="color-mix(in srgb, var(--base-t) 24%, var(--surface))" stroke="var(--base-t)" stroke-width="1.35" stroke-linejoin="round"/>`
  );
  const bases = Array.isArray(antiBases) && antiBases.length >= 3 ? antiBases : ['U', 'A', 'C'];
  [-5.2 * sc, 0, 5.2 * sc].forEach((dx, idx) => {
    const ab = bases[idx] || 'A';
    const bx = cx + dx;
    emitContouredBase(targetArr, {
      x: bx,
      span: [footY - 0.6 * sc, footY - 0.6 * sc, footY - 0.6 * sc],
      yTip: footY + 5.6 * sc,
      relief: 1.5 * sc,
      hw: 2.3 * sc,
      sgn: 1,
      base: '',
      col: BASE_COLORS[ab] || 'var(--base-t)',
      opacity: 0.96,
      fontSize: 4.4
    });
    if (showHBonds && opVal > 0.45) {
      emitHBondDots(targetArr, {
        x: bx,
        yCenter: footY + 7.2 * sc,
        hbCount: (ab === 'G' || ab === 'C') ? 3 : 2,
        opacity: 0.58 * opVal,
        radius: 0.75,
        spacing: 1.8
      });
    }
  });
  if (aaLabel) {
    emit3dSphere(targetArr, {
      cx,
      cy: topY,
      r: 5.4 * sc,
      fill: aaFill || 'url(#dg3d-bead-polar)',
      label: aaLabel,
      ink: aaInk || 'var(--on-chem-polar)',
      fontSize: 6.4,
      shadowFilter: 'url(#dg3d-shadow)'
    });
  }
  targetArr.push(`</g>`);
}

/**
 * Constrói todas as camadas SVG (env, dnaBack, rungsBack, rungs, halo, dnaFront, rna, npc, ribo, fold, rt).
 */
export function buildDogmaSceneLayers({
  dna,
  mrna,
  model,
  ss,
  residues,
  mutIdx,
  mutAaIdx,
  isEuk,
  isBasic,
  showRt,
  progress,
  phaseIdx
}) {
  const p = Math.max(0, Math.min(100, Number(progress) || 0));
  const opPhase = (targetIdx) => (phaseIdx === targetIdx ? 1.0 : (phaseIdx > targetIdx ? 0.80 : 0.50));

  const envParts = [];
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

  // ─── 0. COMPARTIMENTOS CELULARES FLAGSHIP 3D (palco transparente sobre var(--surface)) ───
  if (isEuk) {
    envParts.push(
      // Interior translúcido do Núcleo
      `<path d="M 16 16 H 458 C 484 16, 492 52, 492 104 V 212 H 484 V 292 H 492 V 326 C 492 378, 484 414, 458 414 H 16 Q 10 414, 10 404 V 26 Q 10 16, 16 16 Z" fill="color-mix(in srgb, var(--enz-topo) 5%, var(--surface))" stroke="none"/>`,
      // Envelope Nuclear superior (dupla bicamada curva --enz-topo)
      `<path d="M 14 14 H 460 C 490 14, 502 52, 502 104 V 210 H 486 V 104 C 486 60, 476 28, 454 28 H 18 V 402 H 454 C 476 402, 486 370, 486 326 V 294 H 502 V 326 C 502 378, 490 416, 460 416 H 14 Q 8 416, 8 408 V 22 Q 8 14, 14 14 Z" fill="url(#dg3d-vol-topo)" stroke="var(--enz-topo)" stroke-width="1.8"/>`,
      `<text x="28" y="42" font-size="9.0" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">NÚCLEO CELULAR (DNA 3D &amp; pré-RNAm)</text>`,
      // Complexo do Poro Nuclear (NPC) octamérico 3D em x=494, y=210..294
      `<g class="dogma-svg-hit" data-dogma-hit-phase="2" tabindex="0" role="button" aria-label="Ampliar Fase 3: Exportação pelo Poro Nuclear">`,
      `<rect x="484" y="212" width="20" height="80" rx="6" fill="color-mix(in srgb, var(--enz-topo) 14%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.1" stroke-dasharray="3 2"/>`,
      `<ellipse cx="494" cy="210" rx="16" ry="7.2" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="1.2" filter="url(#dg3d-shadow)"/>`,
      `<ellipse cx="494" cy="294" rx="16" ry="7.2" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="1.2" filter="url(#dg3d-shadow)"/>`,
      `<circle cx="484" cy="210" r="3.4" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<circle cx="504" cy="210" r="3.4" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<circle cx="484" cy="294" r="3.4" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<circle cx="504" cy="294" r="3.4" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<text x="494" y="198" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isBasic ? 'Poro' : 'NPC'}</text>`,
      `</g>`,
      // Citoplasma
      `<rect x="514" y="14" width="514" height="402" rx="18" fill="color-mix(in srgb, var(--accent) 4%, var(--surface))" stroke="var(--border)" stroke-width="1.4"/>`,
      `<text x="530" y="34" font-size="9.0" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">CITOPLASMA (TRADUÇÃO 80S &amp; DOBRAMENTO 1ª–4ª)</text>`
    );
  } else {
    envParts.push(
      `<rect x="12" y="14" width="1016" height="402" rx="18" fill="color-mix(in srgb, var(--accent) 4%, var(--surface))" stroke="var(--accent)" stroke-width="1.7" stroke-dasharray="6 4"/>`,
      `<ellipse cx="250" cy="218" rx="224" ry="176" fill="color-mix(in srgb, var(--strand-lead) 5%, transparent)" stroke="none"/>`,
      `<text x="28" y="34" font-size="9.0" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">NUCLEOIDE &amp; CITOSOL BACTERIANO (SEM ENVELOPE NUCLEAR — POLISSOMO 70S ACOPLADO)</text>`
    );
  }

  // ─── 1. FASE 1: REPLICAÇÃO NO B-DNA 3D (FECHADO EM 0%, ABRE COM CMG/DnaB + TOPO + POLS) ───
  const rT = smoothstep(1.5, 24, p);
  const forkVis = smoothstep(0.02, 0.14, rT);
  const op1 = opPhase(0);
  const repX0 = 56;
  const repX1 = 442;
  const repMidY = 114;
  const forkX = repX0 + 18 + rT * 286;
  const wHelRep = Math.PI / 56;

  const ptsRep = [];
  for (let x = repX0; x <= repX1; x += 4) {
    const openLerp = (1 - smoothstep(forkX - 28, forkX + 24, x)) * forkVis;
    const phi = (x - repX0) * wHelRep + 0.3;
    const amp = 15.5;
    const yHelTop = repMidY - amp * Math.cos(phi);
    const yHelBot = repMidY - amp * Math.cos(phi + GROOVE_OFFSET);
    ptsRep.push({
      x,
      yTop: yHelTop * (1 - openLerp) + 84 * openLerp,
      yBot: yHelBot * (1 - openLerp) + 144 * openLerp,
      dTop: Math.sin(phi) * (1 - openLerp),
      dBot: Math.sin(phi + GROOVE_OFFSET) * (1 - openLerp),
      openEnv: openLerp
    });
  }

  dnaBackParts.push(`<g data-dogma-hit-phase="0" opacity="${op1.toFixed(2)}">`);
  rungsBackParts.push(`<g opacity="${op1.toFixed(2)}">`);
  rungsParts.push(`<g opacity="${op1.toFixed(2)}">`);
  haloParts.push(`<g opacity="${op1.toFixed(2)}">`);
  dnaFrontParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="0" tabindex="0" role="button" aria-label="Ampliar Fase 1: Replicação Semiconservativa" opacity="${op1.toFixed(2)}">`);

  dnaFrontParts.push(
    `<text x="30" y="60" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">1. REPLICAÇÃO (B-DNA 3D → SEMICONSERVATIVA)</text>`,
    `<text x="34" y="88" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5'</text>`,
    `<text x="34" y="146" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3'</text>`,
    `<text x="${repX1 + 8}" y="106" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">3'</text>`,
    `<text x="${repX1 + 8}" y="132" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">5'</text>`
  );

  emitHelixRibbon(ptsRep, true, 'var(--tpl-top)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'openEnv', widths: [3.2, 3.6, 4.2, 4.6] });
  emitHelixRibbon(ptsRep, false, 'var(--tpl-bot)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'openEnv', widths: [3.2, 3.6, 4.2, 4.6] });

  const repCols = Math.min(11, dna.length);
  const repPitch = 34;
  for (let i = 0; i < repCols; i++) {
    const bx = repX0 + 14 + i * repPitch;
    if (bx > repX1 - 8) break;
    const spL = sampleLinear(ptsRep, repX0, 4, bx - 6.2);
    const sp = sampleLinear(ptsRep, repX0, 4, bx);
    const spR = sampleLinear(ptsRep, repX0, 4, bx + 6.2);
    const botB = dna[i];
    const topB = COMP_DNA[botB] || 'A';
    // Fosfatos discretos na espinha
    dnaFrontParts.push(
      `<circle cx="${bx.toFixed(1)}" cy="${sp.yTop.toFixed(1)}" r="1.9" fill="var(--surface)" stroke="var(--tpl-top)" stroke-width="0.9"/>`,
      `<circle cx="${bx.toFixed(1)}" cy="${sp.yBot.toFixed(1)}" r="1.9" fill="var(--surface)" stroke="var(--tpl-bot)" stroke-width="0.9"/>`
    );
    if (sp.openEnv > 0.45) {
      emitContouredBase(rungsParts, {
        x: bx, span: [spL.yTop, sp.yTop, spR.yTop], yTip: sp.yTop + 11.5, relief: 2.9, hw: 6.0, sgn: 1,
        base: topB, col: BASE_COLORS[topB], opacity: 0.94, fontSize: 6.2
      });
      emitContouredBase(rungsParts, {
        x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - 11.5, relief: 2.9, hw: 6.0, sgn: -1,
        base: botB, col: BASE_COLORS[botB], opacity: 0.96, fontSize: 6.2
      });
      emitContouredBase(rungsParts, {
        x: bx, span: [122, 122, 122], yTip: 132, relief: 2.6, hw: 5.5, sgn: 1,
        base: topB, col: BASE_COLORS[topB], opacity: 0.92 * sp.openEnv, fontSize: 5.9
      });
      if (i % 4 !== 3) {
        const isPrimer = i % 4 === 2;
        const lagB = isPrimer && botB === 'T' ? 'U' : botB;
        emitContouredBase(rungsParts, {
          x: bx, span: [104, 104, 104], yTip: 94.5, relief: 2.5, hw: 5.3, sgn: -1,
          base: lagB, col: BASE_COLORS[lagB], isPrimerHighlight: isPrimer, opacity: 0.88 * sp.openEnv, fontSize: 5.7
        });
      }
    } else {
      const gapY = sp.yBot - sp.yTop;
      const absGap = Math.abs(gapY);
      if (absGap >= 10.5) {
        const sgn = gapY >= 0 ? 1 : -1;
        const arm = Math.min(11.2, Math.max(2.5, absGap * 0.42));
        emitContouredBase(rungsBackParts, {
          x: bx, span: [spL.yTop, sp.yTop, spR.yTop], yTip: sp.yTop + sgn * arm, relief: 2.5, hw: 5.8, sgn,
          base: topB, col: BASE_COLORS[topB], opacity: sp.dTop < 0 ? 0.72 : 0.94, fontSize: 6.0
        });
        emitContouredBase(rungsBackParts, {
          x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - sgn * arm, relief: 2.5, hw: 5.8, sgn: -sgn,
          base: botB, col: BASE_COLORS[botB], opacity: sp.dBot < 0 ? 0.72 : 0.94, fontSize: 6.0
        });
        if (absGap > 17) {
          emitHBondDots(rungsParts, { x: bx, yCenter: (sp.yTop + sp.yBot) * 0.5, hbCount: (botB === 'A' || botB === 'T') ? 2 : 3, opacity: 0.65, radius: 0.95, spacing: 2.4 });
        }
      }
    }
    if (i === mutIdx) {
      dnaFrontParts.push(
        `<circle cx="${bx}" cy="${(sp.yTop - 8).toFixed(1)}" r="5.0" fill="var(--danger)" stroke="var(--surface)" stroke-width="1"/>`,
        `<text x="${bx}" y="${(sp.yTop - 5.4).toFixed(1)}" text-anchor="middle" font-size="7.2" fill="var(--on-danger)">★</text>`
      );
    }
  }

  // Origem (em 0%) vs Forquilha ativa (CMG/DnaB + Pol 3D + Topo/Girase + SSB)
  if (forkVis < 0.85) {
    const oriOp = (1 - forkVis).toFixed(2);
    dnaFrontParts.push(
      `<g opacity="${oriOp}">`,
      `<rect x="58" y="142" width="68" height="16" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.2"/>`,
      `<text x="92" y="153" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Início' : (isEuk ? 'ori · ORC' : 'oriC · DnaA')}</text>`,
      `</g>`
    );
  }
  if (forkVis > 0.04) {
    const helX = forkX + 8;
    const leadEndX = Math.max(repX0 + 8, forkX - 12);
    const lagEndX = Math.max(repX0 + 8, forkX - 18);
    const helSlide = edgeSlideTransform({ enterT: forkVis, exitT: smoothstep(22, 26, p), fromX: -72, toX: 90 });
    const polSlide = edgeSlideTransform({ enterT: smoothstep(0.12, 0.32, rT), exitT: smoothstep(22.5, 26, p), fromY: 48, toX: 55, toY: 36 });
    const topoSlide = edgeSlideTransform({ enterT: forkVis, exitT: smoothstep(repX1 - 92, repX1 - 54, forkX), fromX: 80, fromY: -55, toX: 110, toY: -25 });
    dnaFrontParts.push(
      `<g opacity="${forkVis.toFixed(2)}">`,
      `<line x1="${repX0}" y1="122" x2="${leadEndX.toFixed(1)}" y2="122" stroke="var(--strand-lead)" stroke-width="3.2" stroke-linecap="round"/>`,
      `<line x1="${repX0}" y1="104" x2="${lagEndX.toFixed(1)}" y2="104" stroke="var(--strand-lag)" stroke-width="2.6" stroke-dasharray="14 6" stroke-linecap="round"/>`
    );
    // DNA Pol 3D no canal central da forquilha (entra pela borda inferior e sai ao fim da Fase 1)
    if (leadEndX > repX0 + 36 && polSlide.op > 0.05) {
      dnaFrontParts.push(`<g transform="${polSlide.transform}" opacity="${polSlide.opacity}">`);
      emit3dEnzymeBlob(dnaFrontParts, {
        cx: Math.min(leadEndX - 14, forkX - 26), cy: 113, rx: 16, ry: 7.4,
        fill: 'url(#dg3d-rad-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.4,
        label: isBasic ? 'Pol' : (isEuk ? 'Pol ε' : 'Pol III'),
        ink: 'var(--strand-lead)', fontSize: 6.4, shadowFilter: 'url(#dg3d-shadow)'
      });
      dnaFrontParts.push(`</g>`);
    }
    // Mini-SSBs no molde exposto superior
    if (forkX > repX0 + 48) {
      emit3dSphere(dnaFrontParts, { cx: forkX - 20, cy: 84, r: 3.4, fill: 'url(#dg3d-bead-gold)', strokeWidth: 0.8 });
      emit3dSphere(dnaFrontParts, { cx: forkX - 10, cy: 84, r: 3.4, fill: 'url(#dg3d-bead-gold)', strokeWidth: 0.8 });
    }
    // Helicase hexamérica 3D em --enz-hel com física de entrada/saída de bordas
    if (helSlide.op > 0.05) {
      dnaFrontParts.push(
        `<g transform="${helSlide.transform}" opacity="${helSlide.opacity}">`,
        `<polygon points="${(helX - 13).toFixed(1)},114 ${(helX - 6).toFixed(1)},102 ${(helX + 7).toFixed(1)},102 ${(helX + 14).toFixed(1)},114 ${(helX + 7).toFixed(1)},126 ${(helX - 6).toFixed(1)},126" fill="color-mix(in srgb, var(--enz-hel) 36%, var(--surface))" stroke="var(--enz-hel)" stroke-width="2.0" filter="url(#dg3d-shadow)"/>`,
        `<line x1="${(helX - 4).toFixed(1)}" y1="105.5" x2="${(helX + 5).toFixed(1)}" y2="105.5" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.45"/>`,
        `<rect x="${(helX - 24).toFixed(1)}" y="74" width="48" height="14" rx="7" fill="var(--surface)" stroke="var(--enz-hel)" stroke-width="1.1"/>`,
        `<text x="${helX.toFixed(1)}" y="83.6" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-hel)">${isBasic ? 'Helicase' : (isEuk ? 'CMG' : 'DnaB')}</text>`,
        `</g>`
      );
    }
    // Topoisomerase / Girase 3D à frente da forquilha (entra pela borda superior-direita, sai pela direita)
    const topoX = Math.min(repX1 - 18, forkX + 58);
    if (topoSlide.op > 0.08 && topoX - helX >= 36) {
      dnaFrontParts.push(
        `<g transform="${topoSlide.transform}" opacity="${topoSlide.opacity}">`,
        `<ellipse cx="${topoX.toFixed(1)}" cy="${repMidY}" rx="10" ry="23" fill="url(#dg3d-vol-topo)" stroke="var(--enz-topo)" stroke-width="1.8"/>`,
        `<rect x="${(topoX - 24).toFixed(1)}" y="142" width="48" height="14" rx="7" fill="var(--surface)" stroke="var(--enz-topo)" stroke-width="1.0"/>`,
        `<text x="${topoX.toFixed(1)}" y="151.6" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isEuk ? 'Topo I' : 'Girase'}</text>`,
        `</g>`
      );
    }
    dnaFrontParts.push(`</g>`);
  }

  // Conector Fase 1 → Fase 2
  dnaFrontParts.push(
    `<path d="M 210 154 C 210 172, 180 176, 180 190" fill="none" stroke="var(--strand-lead)" stroke-width="2.0" stroke-dasharray="4 3" marker-end="url(#dogma-arrow)"/>`,
    `<text x="220" y="177" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--strand-lead)">Duplex Filho (${dna.slice(0, 6)}…)</text>`
  );

  dnaBackParts.push(`</g>`);
  rungsBackParts.push(`</g>`);
  rungsParts.push(`</g>`);
  haloParts.push(`</g>`);
  dnaFrontParts.push(`</g>`);

  // ─── 2. FASE 2: TRANSCRIÇÃO NO B-DNA 3D + SPLICING 3D ───
  const bubOpen = smoothstep(18, 25, p);
  const txT = smoothstep(22, 46, p);
  const op2 = opPhase(1);
  const txX0 = 56;
  const txX1 = 442;
  const txMidY = 252;
  const txPolX = 114 + txT * 234;
  const prokPolLabel = txT > 0.25 ? 'RNA Pol (core)' : 'RNA Pol (σ⁷⁰)';

  const ptsTx = [];
  for (let x = txX0; x <= txX1; x += 4) {
    const bubEnv = bubOpen * (1 - smoothstep(32, 54, Math.abs(x - txPolX)));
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
  rungsBackParts.push(`<g opacity="${op2.toFixed(2)}">`);
  rungsParts.push(`<g opacity="${op2.toFixed(2)}">`);
  haloParts.push(`<g opacity="${op2.toFixed(2)}">`);
  dnaFrontParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="1" tabindex="0" role="button" aria-label="Ampliar Fase 2: Transcrição e Splicing" opacity="${op2.toFixed(2)}">`);
  rnaParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="1" tabindex="0" role="button" aria-label="Ampliar Fase 2: RNA mensageiro e Splicing" opacity="${op2.toFixed(2)}">`);

  dnaFrontParts.push(
    `<text x="30" y="205" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">2. TRANSCRIÇÃO (DNA 3'→5' → RNAm 5'→3')${isEuk ? ' &amp; SPLICING' : ' (SEM ÍNTRONS)'}</text>`,
    `<text x="34" y="238" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5'</text>`,
    `<text x="34" y="272" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3'</text>`
  );

  // RNA Polimerase 3D bilobada atrás das fitas + íon Mg²⁺ catalítico (entra pela borda esquerda, sai pela direita-topo)
  const txPolSlide = edgeSlideTransform({
    enterT: smoothstep(14, 22, p),
    exitT: smoothstep(46, 52, p),
    fromX: -95,
    toX: 65,
    toY: -40
  });
  if (txPolSlide.op > 0.05) {
    dnaBackParts.push(`<g transform="${txPolSlide.transform}" opacity="${txPolSlide.opacity}">`);
    emit3dEnzymeBlob(dnaBackParts, {
      cx: txPolX, cy: txMidY, rx: 52, ry: 27, bilobed: true,
      fill: 'url(#dg3d-rad-accent)', stroke: 'var(--accent)', strokeWidth: 1.9,
      opacity: 0.34 + 0.66 * bubOpen, shadowFilter: 'url(#dg3d-shadow)'
    });
    dnaBackParts.push(`</g>`);
    if (bubOpen > 0.2) {
      dnaFrontParts.push(
        `<circle cx="${(txPolX + 16).toFixed(1)}" cy="${(txMidY + 6).toFixed(1)}" r="2.8" fill="url(#dg3d-bead-gold)" stroke="var(--surface)" stroke-width="0.7" opacity="${(bubOpen * txPolSlide.op).toFixed(2)}" transform="${txPolSlide.transform}"/>`
      );
    }
    dnaFrontParts.push(
      `<text x="${txPolX.toFixed(1)}" y="219" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)" transform="${txPolSlide.transform}" opacity="${txPolSlide.opacity}">${isBasic ? 'Copiadora RNA' : (isEuk ? 'RNA Pol II' : prokPolLabel)}</text>`
    );
  }

  emitHelixRibbon(ptsTx, true, 'var(--tpl-top)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'bubEnv', widths: [3.0, 3.4, 3.9, 4.3] });
  emitHelixRibbon(ptsTx, false, 'var(--tpl-bot)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'bubEnv', widths: [3.0, 3.4, 3.9, 4.3] });

  // Bases no B-DNA fechado fora da bolha + híbrido RNA:DNA estritamente dentro da bolha!
  const txCols = Math.min(11, dna.length);
  for (let i = 0; i < txCols; i++) {
    const bx = txX0 + 14 + i * repPitch;
    if (bx > txX1 - 8) break;
    const spL = sampleLinear(ptsTx, txX0, 4, bx - 6.0);
    const sp = sampleLinear(ptsTx, txX0, 4, bx);
    const spR = sampleLinear(ptsTx, txX0, 4, bx + 6.0);
    const tb = dna[i] || 'A';
    const cb = COMP_DNA[tb] || 'T';
    const rb = mrna[i] || 'A';
    if (sp.bubEnv > 0.42) {
      // Híbrido RNA:DNA dentro da bolha aberta
      const yRna = txMidY + 1;
      emitContouredBase(rungsParts, {
        x: bx, span: [yRna, yRna, yRna], yTip: yRna + 10.5, relief: 2.5, hw: 5.6, sgn: 1,
        base: rb, col: BASE_COLORS[rb], opacity: 0.96, fontSize: 6.0
      });
      emitContouredBase(rungsParts, {
        x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - 10.5, relief: 2.5, hw: 5.6, sgn: -1,
        base: tb, col: BASE_COLORS[tb], opacity: 0.92, fontSize: 6.0
      });
      emitHBondDots(rungsParts, { x: bx, yCenter: (yRna + sp.yBot) * 0.5, hbCount: (tb === 'A' || tb === 'T') ? 2 : 3, opacity: 0.68, radius: 0.9, spacing: 2.3 });
      if (i === mutIdx) {
        rnaParts.push(
          `<circle cx="${bx}" cy="${(yRna - 8).toFixed(1)}" r="4.6" fill="var(--danger)" stroke="var(--surface)" stroke-width="0.9"/>`,
          `<text x="${bx}" y="${(yRna - 5.5).toFixed(1)}" text-anchor="middle" font-size="7.0" fill="var(--on-danger)">★</text>`
        );
      }
    } else {
      const gapY = sp.yBot - sp.yTop;
      const absGap = Math.abs(gapY);
      if (absGap >= 10.5) {
        const sgn = gapY >= 0 ? 1 : -1;
        const arm = Math.min(10.5, Math.max(2.4, absGap * 0.41));
        emitContouredBase(rungsBackParts, {
          x: bx, span: [spL.yTop, sp.yTop, spR.yTop], yTip: sp.yTop + sgn * arm, relief: 2.4, hw: 5.5, sgn,
          base: cb, col: BASE_COLORS[cb], opacity: sp.dTop < 0 ? 0.68 : 0.90, fontSize: 5.8
        });
        emitContouredBase(rungsBackParts, {
          x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - sgn * arm, relief: 2.4, hw: 5.5, sgn: -sgn,
          base: tb, col: BASE_COLORS[tb], opacity: sp.dBot < 0 ? 0.68 : 0.90, fontSize: 5.8
        });
        if (absGap > 16.5) {
          emitHBondDots(rungsParts, { x: bx, yCenter: (sp.yTop + sp.yBot) * 0.5, hbCount: (tb === 'A' || tb === 'T') ? 2 : 3, opacity: 0.58, radius: 0.9, spacing: 2.2 });
        }
      }
    }
  }

  // Cauda ssRNA emergente curva com bases reais (emitLocalRotatedBase) + Cap 5' m⁷G progressivo
  if (bubOpen > 0.12) {
    const rnaHeadX = txPolX + 16;
    const rnaExitX = Math.max(76, txPolX - 24);
    const tailTipX = Math.max(60, rnaExitX - 36 - txT * 116);
    const tailP0 = [rnaExitX, txMidY + 1];
    const tailP1 = [(rnaExitX + tailTipX) * 0.5, txMidY + 19];
    const tailP2 = [tailTipX, 279];
    rnaParts.push(
      `<g opacity="${bubOpen.toFixed(2)}">`,
      `<path d="M ${rnaHeadX.toFixed(1)} ${(txMidY + 1).toFixed(1)} H ${rnaExitX.toFixed(1)} Q ${tailP1[0].toFixed(1)} ${tailP1[1].toFixed(1)}, ${tailP2[0].toFixed(1)} ${tailP2[1].toFixed(1)}" fill="none" stroke="var(--base-u)" stroke-width="3.6" stroke-linecap="round"/>`
    );
    const tailBaseCount = Math.max(2, Math.min(5, Math.round(2 + txT * 3)));
    for (let k = 1; k <= tailBaseCount; k++) {
      const u = k / (tailBaseCount + 0.6);
      const pt = evalQuad(tailP0, tailP1, tailP2, u);
      const rb = mrna[(k - 1) % mrna.length] || 'A';
      emitLocalRotatedBase(rnaParts, {
        x: pt.x, yAttach: pt.y, angleDeg: pt.angleDeg + 180,
        hLen: 8.2, relief: 2.2, hw: 4.5, sgn: -1,
        base: rb, col: BASE_COLORS[rb], opacity: 0.94, fontSize: 5.8
      });
    }
    if (isEuk) {
      const capSlide = edgeSlideTransform({ enterT: smoothstep(23, 29, p), fromY: -55 });
      if (capSlide.op > 0.05) {
        rnaParts.push(`<g transform="${capSlide.transform}" opacity="${capSlide.opacity}">`);
        emit3dSphere(rnaParts, {
          cx: tailP2[0] - 8, cy: tailP2[1], r: 9.2,
          fill: 'url(#dg3d-bead-topo)', label: isBasic ? 'Cap' : 'm⁷G',
          ink: 'var(--on-enz-topo)', fontSize: 6.8, shadowFilter: 'url(#dg3d-shadow)'
        });
        rnaParts.push(`</g>`);
      }
    }
    rnaParts.push(`</g>`);
  }

  // Splicing 3D (Euk) vs Shine-Dalgarno (Prok)
  if (isEuk) {
    const spliceT = smoothstep(32, 46, p);
    const ex2X = 210 - 66 * spliceT;
    emit3dCapsule(rnaParts, {
      x: 68, y: 322, width: 74, height: 22, rx: 7,
      fill: 'url(#dg3d-cap-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.3,
      label: 'Éxon 1', ink: 'var(--on-strand-lead, #fff)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
    });
    // Laço Lariat real + snRNPs U1/U2 com entrada/saída vertical suave (sem invadir B-DNA acima)
    const lariatSlide = edgeSlideTransform({ enterT: 1, exitT: smoothstep(0.60, 1.0, spliceT), toY: -22 });
    if (lariatSlide.op > 0.05) {
      rnaParts.push(
        `<g transform="${lariatSlide.transform}" opacity="${lariatSlide.opacity}">`,
        `<path d="M 144 334 C 154 312, 196 312, 198 324 C 199 332, 168 333, 174 320" fill="none" stroke="var(--base-u)" stroke-width="2.1" stroke-dasharray="3 2"/>`,
        `<circle cx="174" cy="320" r="3.4" fill="var(--base-a)" stroke="var(--surface)" stroke-width="0.8"/>`,
        `<text x="176" y="311" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${isBasic ? 'Recorte ✂' : 'Lariat (A) ✂'}</text>`,
        `</g>`
      );
    }
    if (spliceT < 0.78 && !isBasic) {
      const snSlide = edgeSlideTransform({
        enterT: smoothstep(0.05, 0.25, spliceT),
        exitT: smoothstep(0.45, 0.78, spliceT),
        fromY: -45,
        toY: -65
      });
      if (snSlide.op > 0.04) {
        rnaParts.push(`<g transform="${snSlide.transform}" opacity="${snSlide.opacity}">`);
        emit3dSphere(rnaParts, { cx: 147, cy: 333, r: 5.2, fill: 'url(#dg3d-bead-u)', label: 'U1', ink: 'var(--on-base-u)', fontSize: 5.5 });
        emit3dSphere(rnaParts, { cx: 174, cy: 318, r: 5.2, fill: 'url(#dg3d-bead-accent)', label: 'U2', ink: 'var(--on-accent)', fontSize: 5.5 });
        rnaParts.push(`</g>`);
      }
    }
    emit3dCapsule(rnaParts, {
      x: ex2X, y: 322, width: 74, height: 22, rx: 7,
      fill: 'url(#dg3d-cap-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.3,
      label: 'Éxon 2', ink: 'var(--on-strand-lead, #fff)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
    });
    if (spliceT > 0.62 && !isBasic) {
      const ejcOp = smoothstep(0.62, 0.92, spliceT);
      emit3dSphere(rnaParts, { cx: 143, cy: 319, r: 5.0, fill: 'url(#dg3d-bead-accent)', label: 'E', ink: 'var(--on-accent)', fontSize: 5.8, opacity: ejcOp });
    }
    // Cauda Poli-A em beads 3D dourados deslizando da borda direita
    const polySlide = edgeSlideTransform({ enterT: smoothstep(38, 46, p), fromX: 85, minOp: 0.25 });
    const polyStart = ex2X + 82;
    rnaParts.push(`<g transform="${polySlide.transform}" opacity="${polySlide.opacity}">`);
    for (let a = 0; a < 4; a++) {
      emit3dSphere(rnaParts, {
        cx: polyStart + a * 11, cy: 333, r: 4.5,
        fill: 'url(#dg3d-bead-gold)', label: 'A', ink: 'var(--on-base-t)', fontSize: 5.8
      });
    }
    rnaParts.push(
      `<text x="${(polyStart + 44).toFixed(1)}" y="336" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">Poli-A 3'</text>`,
      `</g>`
    );
  } else {
    emit3dCapsule(rnaParts, {
      x: 64, y: 318, width: 118, height: 22, rx: 7,
      fill: 'url(#dg3d-cap-u)', stroke: 'var(--base-u)', strokeWidth: 1.3,
      label: isBasic ? 'Sinal de Início' : "5'-AGGAGG (SD)", ink: 'var(--on-base-u)', fontSize: 7.4, shadowFilter: 'url(#dg3d-shadow)'
    });
    rnaParts.push(
      `<text x="194" y="332" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Sem Cap · Sem Íntrons · Acoplado 70S</text>`
    );
  }

  dnaBackParts.push(`</g>`);
  rungsBackParts.push(`</g>`);
  rungsParts.push(`</g>`);
  haloParts.push(`</g>`);
  dnaFrontParts.push(`</g>`);
  rnaParts.push(`</g>`);

  // ─── 3. FASE 3: EXPORTAÇÃO FÍSICA DE mRNP PELO CANAL DO NPC / ACOPLAMENTO 70S (ZERO PÍLULA!) ───
  const npcT = smoothstep(42, 62, p);
  const op3 = opPhase(2);
  const bridgeGuide = isEuk
    ? 'M 366 332 Q 438 320, 494 252 Q 520 206, 552 186'
    : 'M 364 276 Q 460 224, 552 186';
  const evalFn = isEuk ? evalEukBridge : evalProkBridge;
  const uHead = Math.min(1, 0.16 + npcT * 0.84);
  const uTail = Math.max(0, uHead - 0.36);

  const strandPts = [];
  const segSamples = 16;
  for (let s = 0; s <= segSamples; s++) {
    const u = uTail + (uHead - uTail) * (s / segSamples);
    const pt = evalFn(u);
    const rad = (pt.angleDeg * Math.PI) / 180;
    const wave = Math.sin((s / segSamples) * Math.PI * 3.5 + npcT * 6) * 2.6;
    strandPts.push({
      x: pt.x - Math.sin(rad) * wave,
      y: pt.y + Math.cos(rad) * wave,
      angleDeg: pt.angleDeg
    });
  }

  npcParts.push(
    `<g class="dogma-svg-hit" data-dogma-hit-phase="2" tabindex="0" role="button" aria-label="Ampliar Fase 3: Exportação de mRNP pelo Poro Nuclear" opacity="${op3.toFixed(2)}">`,
    `<path d="${bridgeGuide}" fill="none" stroke="var(--base-u)" stroke-width="1.8" stroke-dasharray="4 4" opacity="0.38"/>`,
    `<path d="${catmullRomPath(strandPts, 0.5)}" fill="none" stroke="var(--base-u)" stroke-width="3.6" stroke-linecap="round"/>`
  );
  // Bases reais ao longo da fita física de mRNP em trânsito (amostragem sequencial 0, 1, 2…)
  let npcBaseSeq = 0;
  for (let bIdx = 2; bIdx < segSamples - 1; bIdx += 2) {
    const pt = strandPts[bIdx];
    const rb = mrna[npcBaseSeq++ % mrna.length] || 'G';
    emitLocalRotatedBase(npcParts, {
      x: pt.x, yAttach: pt.y, angleDeg: pt.angleDeg,
      hLen: 7.4, relief: 2.0, hw: 3.8, sgn: -1,
      base: rb, col: BASE_COLORS[rb], opacity: 0.92, fontSize: 5.2
    });
  }
  const headPt = strandPts[strandPts.length - 1];
  const midPt = strandPts[Math.floor(strandPts.length * 0.5)];
  const tailPt = strandPts[0];
  if (isEuk) {
    emit3dSphere(npcParts, {
      cx: headPt.x, cy: headPt.y, r: 7.6,
      fill: 'url(#dg3d-bead-topo)', label: isBasic ? 'Cap' : 'm⁷G',
      ink: 'var(--on-enz-topo)', fontSize: 6.0, shadowFilter: 'url(#dg3d-shadow)'
    });
    emit3dSphere(npcParts, { cx: midPt.x, cy: midPt.y - 7, r: 4.0, fill: 'url(#dg3d-bead-accent)', strokeWidth: 0.8 });
    emit3dSphere(npcParts, { cx: tailPt.x, cy: tailPt.y, r: 3.5, fill: 'url(#dg3d-bead-gold)', strokeWidth: 0.8 });
    npcParts.push(
      `<text x="494" y="314" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isBasic ? 'Saída mRNA' : 'Exportação mRNP'}</text>`
    );
  } else {
    emit3dEnzymeBlob(npcParts, {
      cx: headPt.x, cy: headPt.y + 8, rx: 16, ry: 7.5,
      fill: 'url(#dg3d-vol-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.3,
      label: '30S', ink: 'var(--strand-lead)', fontSize: 6.4, shadowFilter: 'url(#dg3d-shadow)'
    });
    emit3dSphere(npcParts, {
      cx: headPt.x, cy: headPt.y - 8, r: 5.5,
      fill: 'url(#dg3d-bead-polar)', label: 'fM', ink: 'var(--on-chem-polar)', fontSize: 5.8
    });
    npcParts.push(
      `<text x="456" y="256" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">Acoplamento 70S</text>`
    );
  }
  npcParts.push(`</g>`);

  // ─── 4. FASE 4: RIBOSSOMO FLAGSHIP 3D (80S / POLISSOMO 70S) + BASES mRNA + tRNA TREVO + CADEIA N→C ───
  const trT = smoothstep(56, 82, p);
  const op4 = opPhase(3);
  const mrnaY = 186;
  riboParts.push(
    `<g class="dogma-svg-hit" data-dogma-hit-phase="3" tabindex="0" role="button" aria-label="Ampliar Fase 4: Tradução no Ribossomo" opacity="${op4.toFixed(2)}">`,
    `<text x="532" y="56" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${isBasic ? '4. TRADUÇÃO (RIBOSSOMO)' : (isEuk ? '4. TRADUÇÃO NO RIBOSSOMO 80S (CITOPLASMA)' : '4. POLISSOMO 70S ACOPLADO (50S+30S)')}</text>`,
    `<line x1="548" y1="${mrnaY}" x2="994" y2="${mrnaY}" stroke="var(--base-u)" stroke-width="4.0" stroke-linecap="round"/>`,
    `<text x="542" y="${mrnaY + 3}" text-anchor="end" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">5'</text>`,
    `<text x="1002" y="${mrnaY + 3}" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">3'</text>`
  );
  // Bases chave-fechadura reais apontando PARA CIMA ao longo de toda a fita de mRNA
  for (let m = 0; m < 18; m++) {
    const mx = 562 + m * 24;
    if (mx > 984) break;
    const rb = mrna[m % mrna.length] || 'A';
    emitContouredBase(riboParts, {
      x: mx, span: [mrnaY, mrnaY, mrnaY], yTip: mrnaY - 10.2, relief: 2.3, hw: 5.0, sgn: -1,
      base: rb, col: BASE_COLORS[rb], opacity: 0.90, fontSize: 5.7
    });
  }

  const riboDockT = smoothstep(48, 56, p);
  const largeSlide = edgeSlideTransform({ enterT: riboDockT, fromY: -22, minOp: 0.45 });
  const smallSlide = edgeSlideTransform({ enterT: riboDockT, fromY: 16, minOp: 0.45 });
  const anticodonForIdx = (cIdx) => {
    const start = (cIdx * 3) % Math.max(3, mrna.length);
    return [0, 1, 2].map((k) => COMP_RNA[mrna[(start + k) % mrna.length] || 'A'] || 'U');
  };

  const drawRiboUnit = (rx, aaVisCount, isMini = false) => {
    const sc = isMini ? 0.84 : 1.0;
    const rw = 48 * sc;
    const domeTop = mrnaY - 76 * sc;
    // Subunidade maior 60S/50S esculpida entrando pela borda superior + túnel de saída + bolsos E/P/A
    riboParts.push(
      `<g transform="${largeSlide.transform}" opacity="${largeSlide.opacity}">`,
      `<path d="M ${(rx - rw).toFixed(1)} ${(mrnaY - 10).toFixed(1)} C ${(rx - rw - 4).toFixed(1)} ${(mrnaY - 58 * sc).toFixed(1)}, ${(rx - 22 * sc).toFixed(1)} ${domeTop.toFixed(1)}, ${rx.toFixed(1)} ${domeTop.toFixed(1)} C ${(rx + 22 * sc).toFixed(1)} ${domeTop.toFixed(1)}, ${(rx + rw + 4).toFixed(1)} ${(mrnaY - 58 * sc).toFixed(1)}, ${(rx + rw).toFixed(1)} ${(mrnaY - 10).toFixed(1)} Z" fill="url(#dg3d-rad-accent)" stroke="var(--accent)" stroke-width="2.0" filter="url(#dg3d-shadow)"/>`,
      // Túnel de saída polipeptídico translúcido
      `<path d="M ${(rx - 10 * sc).toFixed(1)} ${(mrnaY - 48 * sc).toFixed(1)} Q ${(rx - 14 * sc).toFixed(1)} ${(mrnaY - 62 * sc).toFixed(1)}, ${(rx - 18 * sc).toFixed(1)} ${(domeTop + 2).toFixed(1)} L ${(rx - 8 * sc).toFixed(1)} ${(domeTop + 2).toFixed(1)} Q ${(rx - 5 * sc).toFixed(1)} ${(mrnaY - 60 * sc).toFixed(1)}, ${(rx - 2 * sc).toFixed(1)} ${(mrnaY - 48 * sc).toFixed(1)} Z" fill="var(--surface)" opacity="0.58"/>`,
      // Reflexo especular superior
      `<path d="M ${(rx - 24 * sc).toFixed(1)} ${(domeTop + 9 * sc).toFixed(1)} Q ${rx.toFixed(1)} ${(domeTop + 2 * sc).toFixed(1)}, ${(rx + 24 * sc).toFixed(1)} ${(domeTop + 10 * sc).toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="2.0" stroke-linecap="round" opacity="0.40"/>`,
      // Divisórias E · P · A e rótulos limpos
      `<line x1="${(rx - 16 * sc).toFixed(1)}" y1="${(mrnaY - 46 * sc).toFixed(1)}" x2="${(rx - 16 * sc).toFixed(1)}" y2="${(mrnaY - 13).toFixed(1)}" stroke="var(--border)" stroke-width="0.9" stroke-dasharray="2 2"/>`,
      `<line x1="${(rx + 14 * sc).toFixed(1)}" y1="${(mrnaY - 46 * sc).toFixed(1)}" x2="${(rx + 14 * sc).toFixed(1)}" y2="${(mrnaY - 13).toFixed(1)}" stroke="var(--border)" stroke-width="0.9" stroke-dasharray="2 2"/>`,
      `<text x="${(rx - 30 * sc).toFixed(1)}" y="${(mrnaY - 22 * sc).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">E</text>`,
      `<text x="${(rx + 29 * sc).toFixed(1)}" y="${(mrnaY - 22 * sc).toFixed(1)}" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-t)">A</text>`,
      `</g>`,
      // Subunidade menor 40S/30S 3D entrando pela borda inferior
      `<g transform="${smallSlide.transform}" opacity="${smallSlide.opacity}">`,
      `<rect x="${(rx - 44 * sc).toFixed(1)}" y="${mrnaY + 5}" width="${(88 * sc).toFixed(1)}" height="${(21 * sc).toFixed(1)}" rx="${(10.5 * sc).toFixed(1)}" fill="url(#dg3d-vol-lead)" stroke="var(--strand-lead)" stroke-width="1.8" filter="url(#dg3d-shadow)"/>`,
      `<line x1="${(rx - 28 * sc).toFixed(1)}" y1="${(mrnaY + 8.5).toFixed(1)}" x2="${(rx + 18 * sc).toFixed(1)}" y2="${(mrnaY + 8.5).toFixed(1)}" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.34"/>`,
      `<text x="${rx.toFixed(1)}" y="${(mrnaY + 18.5 * sc).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${isBasic ? 'Ribossomo' : (isEuk ? '40S · 60S' : '30S · 50S')}</text>`,
      `</g>`
    );

    // tRNA em folha-de-trevo no Sítio P + Sítio A (entrando da borda direita) + Sítio E (saindo para topo-esquerda)
    const activeRes = residues[Math.max(0, Math.min(residues.length - 1, aaVisCount - 1))] || { aa: 'M', type: 'Apolar' };
    emitCloverTrna(riboParts, rx - 1 * sc, mrnaY - 12, sc, '', '', '', 0.96, anticodonForIdx(Math.max(0, aaVisCount - 1)), true);
    if (!isMini) {
      const nextRes = residues[Math.min(residues.length - 1, aaVisCount)] || activeRes;
      const aCycle = trT >= 0.96 ? 1 : smoothstep(0, 0.55, (trT * 3) % 1);
      const aSlide = edgeSlideTransform({ enterT: aCycle, fromX: 135, fromY: -42 });
      if (trT > 0.02 && aSlide.op > 0.05) {
        riboParts.push(`<g transform="${aSlide.transform}" opacity="${aSlide.opacity}">`);
        emitCloverTrna(
          riboParts, rx + 26 * sc, mrnaY - 14, sc * 0.86,
          nextRes.aa, classSphereFill(nextRes.type, 'dg3d'), chemInk(nextRes.type), 0.96,
          anticodonForIdx(aaVisCount), aCycle > 0.75
        );
        riboParts.push(`</g>`);
      }
      if (trT > 0.22) {
        const eCycle = smoothstep(0.15, 0.95, (trT * 3) % 1);
        const eSlide = edgeSlideTransform({ enterT: 1, exitT: eCycle, toX: -110, toY: -58 });
        if (eSlide.op > 0.06) {
          riboParts.push(`<g transform="${eSlide.transform}" opacity="${eSlide.opacity}">`);
          emitCloverTrna(
            riboParts, rx - 28 * sc, mrnaY - 14, sc * 0.82,
            '', '', '', 0.80,
            anticodonForIdx(Math.max(0, aaVisCount - 2)), false
          );
          riboParts.push(`</g>`);
        }
      }
    }

    // Cadeia polipeptídica N→C emergindo do túnel de saída em arco suave (zero empilhamento!)
    const visSeq = residues.slice(0, Math.max(1, aaVisCount)).map((r, idx) => ({ r, origIdx: idx })).reverse();
    const tunnelX = rx - 13 * sc;
    const tunnelY = domeTop + 3;
    const stepX = isMini ? 14.5 : 17.5;
    const chainPts = visSeq.map(({ r, origIdx }, slotIdx) => {
      const rawX = tunnelX - slotIdx * stepX;
      // Se aproximar da borda esquerda do citoplasma, dobra suavemente para cima-direita formando arco natural
      const minX = isMini ? 548 : 566;
      let px = rawX;
      let py = tunnelY - 10 - Math.sin(slotIdx * 0.72) * (isMini ? 9 : 13) - slotIdx * 2.2;
      if (rawX < minX) {
        const overflow = minX - rawX;
        px = minX + overflow * 0.65;
        py = Math.max(70, 88 - overflow * 0.22);
      }
      py = Math.max(70, Math.min(118, py));
      return { x: px, y: py, r, origIdx };
    });

    if (chainPts.length > 0) {
      const pathPts = [{ x: rx - 2 * sc, y: mrnaY - 44 * sc }, { x: tunnelX, y: tunnelY }, ...chainPts];
      riboParts.push(`<path d="${catmullRomPath(pathPts, 0.5)}" fill="none" stroke="var(--fg)" stroke-width="2.3" stroke-linecap="round"/>`);
    }
    chainPts.forEach(({ x, y, r, origIdx }) => {
      const lblAa = (!isEuk && origIdx === 0 && r.aa === 'M') ? 'fM' : r.aa;
      emit3dSphere(riboParts, {
        cx: x, cy: y, r: isMini ? 6.6 : 7.8,
        fill: classSphereFill(r.type, 'dg3d'),
        label: lblAa, ink: chemInk(r.type), fontSize: 7.2,
        isMut: origIdx === mutAaIdx, shadowFilter: 'url(#dg3d-shadow)'
      });
    });
    if (chainPts.length) {
      const nTip = chainPts[chainPts.length - 1];
      const lblOnRight = nTip.x < 582;
      const lblX = lblOnRight ? nTip.x + 12 : nTip.x - 11;
      const anchor = lblOnRight ? 'start' : 'end';
      riboParts.push(
        `<text x="${lblX.toFixed(1)}" y="${(nTip.y + 2.5).toFixed(1)}" text-anchor="${anchor}" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Início' : 'N-term'}</text>`
      );
    }
  };

  if (isEuk) {
    const riboX = 674 + trT * 158;
    drawRiboUnit(riboX, Math.max(2, Math.round(residues.length * Math.max(0.28, trT))), false);
  } else {
    const leadX = 804 + trT * 96;
    const trailX = leadX - 166;
    drawRiboUnit(trailX, Math.max(2, Math.round(residues.length * 0.36 * Math.max(0.35, trT))), true);
    drawRiboUnit(leadX, Math.max(3, Math.round(residues.length * Math.max(0.50, trT))), true);
  }

  riboParts.push(
    `<path d="M 962 162 Q 1002 198, 954 234" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="4 3" marker-end="url(#dogma-arrow-fold)" opacity="0.72"/>`,
    `</g>`
  );

  // ─── 5. FASE 5: ENOVELAMENTO CONTÍNUO 1ª→2ª→3ª (NÚCLEO HIDROFÓBICO + S–S) → 4ª (HEME Fe²⁺) ───
  const fT = smoothstep(76, 100, p);
  const op5 = opPhase(4);
  foldParts.push(
    `<g class="dogma-svg-hit" data-dogma-hit-phase="4" tabindex="0" role="button" aria-label="Ampliar Fase 5: Dobramento Proteico 1ª a 4ª Ordem" opacity="${op5.toFixed(2)}">`,
    `<text x="532" y="236" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">5. ENOVELAMENTO PROTEICO CONTÍNUO (1ª → 2ª → 3ª → 4ª)</text>`,
    `<rect x="532" y="246" width="480" height="142" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2" filter="url(#dg3d-shadow)"/>`
  );

  const cxFold = 666;
  const cyFold = 314;
  const compact = smoothstep(0.14, 0.72, fT);
  const quatDock = smoothstep(0.60, 1.0, fT);
  const spiralPts = [];
  for (let k = 0; k <= 28; k++) {
    const u = k / 28;
    const rad = 9 + 29 * (0.25 + 0.75 * Math.sin(u * Math.PI));
    const sx = (558 + u * 212) * (1 - compact) + (cxFold + Math.cos(u * Math.PI * 4.5) * rad) * compact;
    const sy = (314 + Math.sin(u * Math.PI * 4) * 16) * (1 - compact) + (cyFold + Math.sin(u * Math.PI * 4.5) * (rad * 0.76)) * compact;
    spiralPts.push({ x: sx, y: sy });
  }
  foldParts.push(
    `<ellipse cx="${cxFold}" cy="${cyFold}" rx="${(58 - 7 * compact).toFixed(1)}" ry="40" fill="url(#dg3d-vol-globule)" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="${compact > 0.58 ? 'none' : '4 3'}" filter="url(#dg3d-shadow)"/>`
  );
  // Núcleo hidrofóbico âmbar + ponte S–S dourada ao compactar (apenas quando há ≥2 Cys)
  const hasDisulfide = (residues || []).filter(r => r.aa === 'C').length >= 2;
  if (compact > 0.25) {
    const cOp = smoothstep(0.25, 0.75, compact).toFixed(2);
    foldParts.push(
      `<ellipse cx="${cxFold}" cy="${cyFold}" rx="22" ry="15" fill="url(#dg3d-vol-core)" opacity="${cOp}"/>`,
      hasDisulfide ? `<line x1="${cxFold - 14}" y1="${cyFold - 12}" x2="${cxFold + 14}" y2="${cyFold + 12}" stroke="url(#dg3d-bead-gold)" stroke-width="3.0" stroke-linecap="round" opacity="${cOp}"/>` : ''
    );
  }
  foldParts.push(`<path d="${catmullRomPath(spiralPts, 0.55)}" fill="none" stroke="var(--accent)" stroke-width="3.4" stroke-linecap="round"/>`);
  residues.slice(0, 8).forEach((r, idx) => {
    const kIdx = Math.min(spiralPts.length - 1, Math.round((idx / 7) * (spiralPts.length - 1)));
    const pt = spiralPts[kIdx];
    emit3dSphere(foldParts, {
      cx: pt.x, cy: pt.y, r: idx === mutAaIdx ? 7.4 : 6.4,
      fill: classSphereFill(r.type, 'dg3d'), label: r.aa, ink: chemInk(r.type),
      fontSize: 7.0, isMut: idx === mutAaIdx
    });
  });
  foldParts.push(
    `<text x="${cxFold}" y="376" text-anchor="middle" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? 'Dobra 3D Funcional' : `2ª/3ª: ${ss.pctAlpha}% α · ${ss.pctBeta}% β${hasDisulfide ? ' · S–S' : ''}`}</text>`
  );

  // 4ª Ordem fiel ao fenótipo (HbA com Heme Fe²⁺ / HbS polímero / CFTR / NMD) com clip interno e entrada pelas bordas
  const qx = 890;
  const qy = 312;
  const qSlide = edgeSlideTransform({ enterT: quatDock, fromX: 110, fromY: 60 });
  const qSpreadX = Math.abs(qSlide.dx);
  const qSpreadY = Math.abs(qSlide.dy);
  foldParts.push(`<defs><clipPath id="dg3d-fold-clip"><rect x="532" y="246" width="480" height="142" rx="12"/></clipPath></defs>`);
  if (model.quaternaryKind === 'truncated') {
    foldParts.push(
      `<rect x="816" y="294" width="148" height="36" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="4 3" filter="url(#dg3d-shadow)"/>`,
      `<text x="${qx}" y="315" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">${isBasic ? '■ STOP · Proteína Incompleta' : '■ STOP · Degradação NMD'}</text>`,
      `<text x="${qx}" y="376" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">${isBasic ? 'Parada precoce (sem função)' : '4ª Truncada (Sem complexo)'}</text>`
    );
  } else if (model.quaternaryKind === 'cftr' || model.quaternaryKind === 'monomer' || !isEuk) {
    const isCftr = model.quaternaryKind === 'cftr';
    if (qSlide.op > 0.04) {
      foldParts.push(`<g clip-path="url(#dg3d-fold-clip)"><g transform="translate(${qSpreadX.toFixed(1)}, 0)" opacity="${qSlide.opacity}">`);
      emit3dEnzymeBlob(foldParts, {
        cx: qx, cy: qy, rx: 46, ry: 27, bilobed: true,
        fill: `url(#dg3d-rad-${isCftr ? 'danger' : 'accent'})`,
        stroke: isCftr ? 'var(--danger)' : 'var(--accent)', strokeWidth: 1.9,
        label: isCftr ? 'Monômero CFTR' : (isEuk ? 'Monômero 3D' : 'Oligômero 3D'),
        ink: 'var(--fg)', fontSize: 7.4, shadowFilter: 'url(#dg3d-shadow)'
      });
      foldParts.push(`</g></g>`);
    }
    foldParts.push(
      `<text x="${qx}" y="376" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="${isCftr ? 'var(--danger)' : 'var(--fg)'}">${isCftr ? (isBasic ? 'Retida na célula (defeito)' : 'Retenção RE / ERAD') : '4ª Domínio Funcional'}</text>`
    );
  } else {
    const qOp = qSlide.op;
    if (qOp > 0.04) {
      const betaFill = model.isSickleMode ? 'url(#dg3d-bead-danger)' : 'url(#dg3d-bead-acid)';
      const betaInk = model.isSickleMode ? 'var(--on-danger)' : 'var(--on-chem-acid)';
      const subs = [
        [-19 - qSpreadX, -16 - qSpreadY, 'α₁', 'url(#dg3d-bead-polar)', 'var(--on-chem-polar)'],
        [19 + qSpreadX, -16 - qSpreadY, 'β₁', betaFill, betaInk],
        [-19 - qSpreadX, 16 + qSpreadY, 'β₂', betaFill, betaInk],
        [19 + qSpreadX, 16 + qSpreadY, 'α₂', 'url(#dg3d-bead-polar)', 'var(--on-chem-polar)']
      ];
      foldParts.push(`<g clip-path="url(#dg3d-fold-clip)">`);
      subs.forEach(([dx, dy, lbl, fill, ink]) => {
        const sx = qx + dx;
        const sy = qy + dy;
        emit3dSphere(foldParts, {
          cx: sx, cy: sy, r: 16.5, fill, label: lbl, ink, fontSize: 7.6, opacity: qOp, shadowFilter: 'url(#dg3d-shadow)'
        });
        // Anel Heme (Fe²⁺) dourado em cada subunidade
        foldParts.push(
          `<circle cx="${(sx + 8.5).toFixed(1)}" cy="${(sy - 8.0).toFixed(1)}" r="3.4" fill="url(#dg3d-bead-gold)" stroke="var(--surface)" stroke-width="0.9" opacity="${qOp.toFixed(2)}"/>`
        );
      });
      if (model.isSickleMode) {
        foldParts.push(
          `<line x1="${(qx + 8).toFixed(1)}" y1="${(qy - 8).toFixed(1)}" x2="${(qx - 8).toFixed(1)}" y2="${(qy + 8).toFixed(1)}" stroke="var(--danger)" stroke-width="2.4" stroke-dasharray="3 2" opacity="${qOp.toFixed(2)}"/>`
        );
      }
      foldParts.push(`</g>`);
    }
    foldParts.push(
      `<text x="${qx}" y="376" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="${model.isSickleMode ? 'var(--danger)' : 'var(--fg)'}">${model.isSickleMode ? '4ª HbS (β–β Polímero)' : '4ª HbA α₂β₂ (Heme Fe²⁺)'}</text>`
    );
  }
  foldParts.push(`</g>`);

  // ─── 6. OVERLAY OPCIONAL: TRANSCRIÇÃO REVERSA (RNA → cDNA) ───
  if (showRt) {
    const rtEnz = isEuk ? 'RT / TERT' : 'RT Retroviral / Retron';
    rtParts.push(
      `<g>`,
      `<path d="M 338 352 C 266 392, 72 390, 58 156" fill="none" stroke="var(--danger)" stroke-width="2.1" stroke-dasharray="5 3"/>`,
      `<polygon points="54,162 58,150 63,162" fill="var(--danger)"/>`
    );
    emit3dEnzymeBlob(rtParts, {
      cx: 86, cy: 374, rx: 22, ry: 11,
      fill: 'url(#dg3d-rad-danger)', stroke: 'var(--danger)', strokeWidth: 1.4,
      label: 'RT', ink: 'var(--danger)', fontSize: 7.4, shadowFilter: 'url(#dg3d-shadow)'
    });
    rtParts.push(
      `<rect x="116" y="364" width="252" height="20" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.2"/>`,
      `<text x="242" y="377.2" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">Transcrição Reversa (RNA → cDNA · ${rtEnz})</text>`,
      `<rect x="546" y="394" width="452" height="17" rx="8.5" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>`,
      `<text x="772" y="405.2" text-anchor="middle" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Barreira Central (Crick): Proteína ↛ RNA/DNA (sem tradução reversa)</text>`,
      `</g>`
    );
  }

  return {
    env: envParts.join(''),
    dnaBack: dnaBackParts.join(''),
    rungsBack: rungsBackParts.join(''),
    rungs: rungsParts.join(''),
    halo: haloParts.join(''),
    dnaFront: dnaFrontParts.join(''),
    rna: rnaParts.join(''),
    npc: npcParts.join(''),
    ribo: riboParts.join(''),
    fold: foldParts.join(''),
    rt: rtParts.join('')
  };
}
