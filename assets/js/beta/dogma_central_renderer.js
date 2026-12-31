/**
 * assets/js/beta/dogma_central_renderer.js
 * Renderizador SVG Flagship 3D puro (zero dependência de DOM) para o
 * Estúdio Contínuo do Dogma Central na Bancada Molecular:
 * - Cronologia estritamente sequencial (ZERO sobreposição entre fases):
 *   Fase 1 (0→24): Replicação B-DNA 3D completa (10,4 pb/volta, letras 100% legíveis)
 *   Fase 2A (24→42): Transcrição completa (RNA Pol II/σ⁷⁰ percorre 100% do duplex)
 *   Fase 2B (42→52): Splicing (Lariat U1/U2, Éxon 1+2, EJC) & Poli-A sobre o pré-RNAm recém-transcrito
 *   Fase 3 (52→64): UMA ÚNICA molécula contínua de mRNA (m⁷G + Éxons + bases + Poli-A) sai do núcleo,
 *                   atravessa o Poro Nuclear (NPC) e se estende diretamente na pista do Ribossomo (y=186)
 *   Fase 4 (64→84): Ribossomo 3D compartilhado (emitRibosomeSubunits) + tRNAs compartilhados
 *                   (emitTrnaCloverleaf) leem exatamente essa fita no citoplasma
 *   Fase 5 (84→100): Enovelamento 1ª→2ª→3ª→4ª após o término da tradução
 */

import {
  BASE_COLORS,
  GROOVE_OFFSET,
  smoothstep,
  emitContouredBase,
  emitLocalRotatedBase,
  emitHBondDots,
  emitHelixRibbon,
  emitBackbonePhosphates
} from './dna_glyphs.js';
import {
  classSphereFill,
  catmullRomPath,
  emit3dSphere,
  emit3dCapsule,
  emit3dEnzymeBlob,
  edgeSlideTransform,
  emitTrnaCloverleaf,
  emitRibosomeSubunits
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

/**
 * Constrói a trajetória única contínua parametrizada por comprimento de arco:
 * Pista nuclear de splicing (68,334 → 356,334) → Canal do NPC (494,252) → Pista do Ribossomo (556,186 → 984,186).
 */
function buildContinuousMrnaPath(isEuk) {
  const raw = [];
  const push = (x, y) => {
    const prev = raw[raw.length - 1];
    if (prev && Math.hypot(x - prev.x, y - prev.y) < 0.5) return;
    raw.push({ x, y });
  };
  // 1. Pista nuclear de processamento (y = 334)
  for (let i = 0; i <= 24; i++) {
    push(68 + (356 - 68) * (i / 24), 334);
  }
  // 2. Ponte pelo canal do NPC (Euk) ou citosol acoplado (Prok)
  if (isEuk) {
    for (let i = 1; i <= 16; i++) {
      const pt = evalQuad([356, 334], [444, 322], [494, 252], i / 16);
      push(pt.x, pt.y);
    }
    for (let i = 1; i <= 14; i++) {
      const pt = evalQuad([494, 252], [520, 202], [556, 186], i / 14);
      push(pt.x, pt.y);
    }
  } else {
    for (let i = 1; i <= 24; i++) {
      const pt = evalQuad([356, 334], [456, 260], [556, 186], i / 24);
      push(pt.x, pt.y);
    }
  }
  const cytoStartIdx = raw.length - 1;
  // 3. Pista horizontal do Ribossomo no citoplasma (y = 186)
  for (let i = 1; i <= 32; i++) {
    push(556 + (984 - 556) * (i / 32), 186);
  }

  let acc = 0;
  const pts = raw.map((pt, i) => {
    if (i > 0) acc += Math.hypot(pt.x - raw[i - 1].x, pt.y - raw[i - 1].y);
    const prev = raw[Math.max(0, i - 1)];
    const next = raw[Math.min(raw.length - 1, i + 1)];
    const angleDeg = (Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI;
    return { x: pt.x, y: pt.y, s: acc, angleDeg };
  });
  const totalLen = pts[pts.length - 1].s;
  const cytoStartS = pts[cytoStartIdx].s;

  const sampleAtS = (sQuery) => {
    const sq = Math.max(0, Math.min(totalLen, sQuery));
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s <= sq) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[hi];
    const span = Math.max(1e-6, b.s - a.s);
    const t = Math.max(0, Math.min(1, (sq - a.s) / span));
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angleDeg: a.angleDeg + (b.angleDeg - a.angleDeg) * t
    };
  };

  return { totalLen, cytoStartS, cytoLen: totalLen - cytoStartS, sampleAtS };
}

const EUK_MRNA_PATH = buildContinuousMrnaPath(true);
const PROK_MRNA_PATH = buildContinuousMrnaPath(false);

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
  const opPhase = (targetIdx) => (phaseIdx === targetIdx ? 1.0 : (phaseIdx > targetIdx ? 0.84 : 0.56));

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

  // ─── 0. COMPARTIMENTOS CELULARES FLAGSHIP 3D ───
  const npcGateT = smoothstep(50, 58, p) * (1 - smoothstep(62, 68, p));
  const npcRx = (16 + npcGateT * 3.2).toFixed(1);
  if (isEuk) {
    envParts.push(
      `<path d="M 16 16 H 458 C 484 16, 492 52, 492 104 V 212 H 484 V 292 H 492 V 326 C 492 378, 484 414, 458 414 H 16 Q 10 414, 10 404 V 26 Q 10 16, 16 16 Z" fill="color-mix(in srgb, var(--enz-topo) 5%, var(--surface))" stroke="none"/>`,
      `<path d="M 14 14 H 460 C 490 14, 502 52, 502 104 V 210 H 486 V 104 C 486 60, 476 28, 454 28 H 18 V 402 H 454 C 476 402, 486 370, 486 326 V 294 H 502 V 326 C 502 378, 490 416, 460 416 H 14 Q 8 416, 8 408 V 22 Q 8 14, 14 14 Z" fill="url(#dg3d-vol-topo)" stroke="var(--enz-topo)" stroke-width="1.8"/>`,
      `<text x="28" y="42" font-size="9.0" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">NÚCLEO CELULAR (DNA 3D &amp; pré-RNAm)</text>`,
      `<g class="dogma-svg-hit" data-dogma-hit-phase="2" tabindex="0" role="button" aria-label="Ampliar Fase 3: Exportação pelo Poro Nuclear">`,
      `<rect x="484" y="212" width="20" height="80" rx="6" fill="color-mix(in srgb, var(--enz-topo) 14%, var(--surface))" stroke="var(--enz-topo)" stroke-width="1.1" stroke-dasharray="3 2"/>`,
      // Cesta nuclear (lado esquerdo) + malha FG-Nup no canal + filamentos citoplasmáticos (lado direito)
      `<path d="M 484 218 L 466 232 L 466 272 L 484 286 M 474 226 L 474 278" fill="none" stroke="var(--enz-topo)" stroke-width="1.1" opacity="0.48"/>`,
      `<path d="M 488 226 Q 494 234 500 226 M 488 252 Q 494 260 500 252 M 488 276 Q 494 268 500 276" fill="none" stroke="var(--enz-topo)" stroke-width="0.95" stroke-dasharray="2 2" opacity="${(0.55 - npcGateT * 0.25).toFixed(2)}"/>`,
      `<path d="M 504 216 Q 516 212 522 222 M 504 288 Q 516 292 522 282" fill="none" stroke="var(--enz-topo)" stroke-width="1.2" stroke-linecap="round" opacity="0.58"/>`,
      `<ellipse cx="494" cy="210" rx="${npcRx}" ry="7.2" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="1.2" filter="url(#dg3d-shadow)"/>`,
      `<ellipse cx="494" cy="294" rx="${npcRx}" ry="7.2" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="1.2" filter="url(#dg3d-shadow)"/>`,
      `<circle cx="484" cy="210" r="3.4" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<circle cx="504" cy="210" r="3.4" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<circle cx="484" cy="294" r="3.4" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<circle cx="504" cy="294" r="3.4" fill="url(#dg3d-bead-topo)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<text x="494" y="198" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isBasic ? 'Poro' : 'NPC'}</text>`,
      `</g>`,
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

  // ─── 1. FASE 1: REPLICAÇÃO NO B-DNA 3D (p = 0 → 24, TERMINA ANTES DA FASE 2!) ───
  const rT = smoothstep(0, 22, p);
  const forkVis = smoothstep(0.005, 0.14, rT);
  const op1 = opPhase(0);
  const repX0 = 56;
  const repPitch = 24;
  const repCols = Math.min(16, Math.max(dna.length, 1));
  const repX1 = Math.min(442, Math.max(repX0 + 44, repX0 + 14 + (repCols - 1) * repPitch + 16));
  const repMidY = 114;
  const wHelRep = Math.PI / (5.2 * repPitch); // ~10,4 pb/volta (B-DNA real, espaçamento regular!)
  const forkX = repX0 + 14 + rT * Math.max(20, repX1 - repX0 - 20);

  const ptsRep = [];
  const pushRepPt = (x) => {
    const openLerp = (1 - smoothstep(forkX - 28, forkX + 22, x)) * forkVis;
    const phi = (x - repX0) * wHelRep + 0.35;
    const amp = 21.5;
    const yHelTop = repMidY - amp * Math.cos(phi);
    const yHelBot = repMidY - amp * Math.cos(phi + GROOVE_OFFSET);
    ptsRep.push({
      x,
      yTop: yHelTop * (1 - openLerp) + 80 * openLerp,
      yBot: yHelBot * (1 - openLerp) + 148 * openLerp,
      dTop: Math.sin(phi) * (1 - openLerp),
      dBot: Math.sin(phi + GROOVE_OFFSET) * (1 - openLerp),
      openEnv: openLerp
    });
  };
  for (let x = repX0; x <= repX1; x += 4) pushRepPt(x);
  if (ptsRep.length && ptsRep[ptsRep.length - 1].x < repX1 - 0.5) pushRepPt(repX1);

  dnaBackParts.push(`<g data-dogma-hit-phase="0" opacity="${op1.toFixed(2)}">`);
  rungsBackParts.push(`<g opacity="${op1.toFixed(2)}">`);
  rungsParts.push(`<g opacity="${op1.toFixed(2)}">`);
  haloParts.push(`<g opacity="${op1.toFixed(2)}">`);
  dnaFrontParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="0" tabindex="0" role="button" aria-label="Ampliar Fase 1: Replicação Semiconservativa" opacity="${op1.toFixed(2)}">`);

  dnaFrontParts.push(
    `<text x="30" y="60" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">1. REPLICAÇÃO (B-DNA 3D → SEMICONSERVATIVA)</text>`,
    `<text x="34" y="86" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5'</text>`,
    `<text x="34" y="150" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3'</text>`,
    `<text x="${repX1 + 8}" y="104" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">3'</text>`,
    `<text x="${repX1 + 8}" y="134" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">5'</text>`
  );

  emitHelixRibbon(ptsRep, true, 'var(--tpl-top)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'openEnv', widths: [3.6, 4.2, 4.9, 5.5] });
  emitHelixRibbon(ptsRep, false, 'var(--tpl-bot)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'openEnv', widths: [3.6, 4.2, 4.9, 5.5] });

  const leadEndX = Math.min(repX1, Math.max(repX0 + 8, forkX - 8));
  const lagEndX = Math.min(repX1, Math.max(repX0 + 8, forkX - 14));

  for (let i = 0; i < repCols; i++) {
    const bx = repX0 + 14 + i * repPitch;
    if (bx > repX1 - 8) break;
    const spL = sampleLinear(ptsRep, repX0, 4, bx - 6.6);
    const sp = sampleLinear(ptsRep, repX0, 4, bx);
    const spR = sampleLinear(ptsRep, repX0, 4, bx + 6.6);
    const botB = dna[i % dna.length] || 'A';
    const topB = COMP_DNA[botB] || 'T';
    // 1 fosfato unificado entre bases (ligação fosfodiéster real, como nos Estúdios 1 e 2)
    if (i > 0) {
      const px = bx - repPitch * 0.5;
      const pPos = sampleLinear(ptsRep, repX0, 4, px);
      emitBackbonePhosphates(dnaBackParts, dnaFrontParts, {
        x: px,
        yTop: pPos.yTop,
        yBot: pPos.yBot,
        frontTop: pPos.openEnv > 0.42 || pPos.dTop >= 0,
        frontBot: pPos.openEnv > 0.42 || pPos.dBot >= 0,
        r: 2.3,
        strokeWidth: 1.25
      });
      if (sp.openEnv > 0.45 && forkVis > 0.04) {
        const dPhOp = (0.94 * sp.openEnv * forkVis).toFixed(2);
        if (px <= leadEndX) {
          dnaFrontParts.push(`<circle cx="${px.toFixed(1)}" cy="122" r="2.2" fill="var(--surface)" stroke="var(--strand-lead)" stroke-width="1.25" opacity="${dPhOp}"/>`);
        }
        if (px <= lagEndX && (i % 4 !== 0 || rT > 0.95)) {
          dnaFrontParts.push(`<circle cx="${px.toFixed(1)}" cy="106" r="2.2" fill="var(--surface)" stroke="var(--strand-lag)" stroke-width="1.25" opacity="${dPhOp}"/>`);
        }
      }
    }
    if (sp.openEnv > 0.45) {
      emitContouredBase(rungsParts, {
        x: bx, span: [spL.yTop, sp.yTop, spR.yTop], yTip: sp.yTop + 12.8, relief: 3.1, hw: 6.4, sgn: 1,
        base: topB, col: BASE_COLORS[topB], opacity: 0.96, fontSize: 7.5
      });
      emitContouredBase(rungsParts, {
        x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - 12.8, relief: 3.1, hw: 6.4, sgn: -1,
        base: botB, col: BASE_COLORS[botB], opacity: 0.98, fontSize: 7.5
      });
      if (bx <= leadEndX + 2) {
        emitContouredBase(rungsParts, {
          x: bx, span: [122, 122, 122], yTip: 133.5, relief: 2.8, hw: 6.2, sgn: 1,
          base: topB, col: BASE_COLORS[topB], opacity: 0.94 * sp.openEnv, fontSize: 7.5
        });
      }
      if (bx <= lagEndX + 2 && (i % 4 !== 3 || rT > 0.95)) {
        const isPrimer = i % 4 === 2 && rT < 0.95;
        const lagB = isPrimer && botB === 'T' ? 'U' : botB;
        emitContouredBase(rungsParts, {
          x: bx, span: [106, 106, 106], yTip: 94.5, relief: 2.8, hw: 6.2, sgn: -1,
          base: lagB, col: BASE_COLORS[lagB], isPrimerHighlight: isPrimer, opacity: 0.90 * sp.openEnv, fontSize: 7.5
        });
      }
    } else {
      const gapY = sp.yBot - sp.yTop;
      const absGap = Math.abs(gapY);
      if (absGap >= 9.0) {
        const sgn = gapY >= 0 ? 1 : -1;
        const hbHalf = Math.min(3.8, Math.max(1.6, absGap * 0.13));
        const arm = Math.min(14.0, Math.max(3.2, absGap * 0.5 - hbHalf));
        const crossVis = smoothstep(9.0, 15.5, absGap);
        emitContouredBase(sp.dTop < -0.15 ? rungsBackParts : rungsParts, {
          x: bx, span: [spL.yTop, sp.yTop, spR.yTop], yTip: sp.yTop + sgn * arm, relief: Math.min(3.2, arm * 0.30), hw: 6.4, sgn,
          base: topB, col: BASE_COLORS[topB], opacity: (sp.dTop < 0 ? 0.78 : 0.96) * crossVis, fontSize: 7.5
        });
        emitContouredBase(sp.dBot < -0.15 ? rungsBackParts : rungsParts, {
          x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - sgn * arm, relief: Math.min(3.2, arm * 0.30), hw: 6.4, sgn: -sgn,
          base: botB, col: BASE_COLORS[botB], opacity: (sp.dBot < 0 ? 0.78 : 0.96) * crossVis, fontSize: 7.5
        });
        if (absGap > 17) {
          emitHBondDots(rungsParts, { x: bx, yCenter: (sp.yTop + sp.yBot) * 0.5, hbCount: (botB === 'A' || botB === 'T') ? 2 : 3, opacity: 0.72 * crossVis, radius: 1.0, spacing: 2.5 });
        }
      }
    }
    if (i === mutIdx) {
      dnaFrontParts.push(
        `<circle cx="${bx}" cy="${(sp.yTop - 8).toFixed(1)}" r="5.0" fill="var(--danger)" stroke="var(--surface)" stroke-width="1"/>`,
        `<text x="${bx}" y="${(sp.yTop - 5.4).toFixed(1)}" text-anchor="middle" font-size="7.5" fill="var(--on-danger)">★</text>`
      );
    }
  }

  if (forkVis < 0.85) {
    const oriOp = (1 - forkVis).toFixed(2);
    dnaFrontParts.push(
      `<g opacity="${oriOp}">`,
      `<rect x="58" y="144" width="68" height="16" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.2"/>`,
      `<text x="92" y="155" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Início' : (isEuk ? 'ori · ORC' : 'oriC · DnaA')}</text>`,
      `</g>`
    );
  }
  if (forkVis > 0.04) {
    const helX = Math.min(repX1 - 6, forkX + 6);
    const helSlide = edgeSlideTransform({ enterT: forkVis, exitT: smoothstep(20.5, 24, p), fromX: -72, toX: 86 });
    const polSlide = edgeSlideTransform({ enterT: smoothstep(0.10, 0.30, rT), exitT: smoothstep(21, 24, p), fromY: 48, toX: 52, toY: 36 });
    const topoSlide = edgeSlideTransform({ enterT: forkVis, exitT: smoothstep(repX1 - 86, repX1 - 44, forkX), fromX: 80, fromY: -55, toX: 110, toY: -25 });
    dnaFrontParts.push(
      `<g opacity="${forkVis.toFixed(2)}">`,
      `<line x1="${repX0}" y1="122" x2="${leadEndX.toFixed(1)}" y2="122" stroke="var(--strand-lead)" stroke-width="4.9" opacity="0.94" stroke-linecap="round"/>`,
      `<line x1="${repX0}" y1="106" x2="${lagEndX.toFixed(1)}" y2="106" stroke="var(--strand-lag)" stroke-width="4.9" opacity="0.94" stroke-dasharray="${rT > 0.95 ? 'none' : '14 9'}" stroke-linecap="round"/>`
    );
    if (leadEndX > repX0 + 36 && polSlide.op > 0.05) {
      dnaFrontParts.push(`<g transform="${polSlide.transform}" opacity="${polSlide.opacity}">`);
      emit3dEnzymeBlob(dnaFrontParts, {
        cx: Math.min(leadEndX - 14, forkX - 24), cy: 114, rx: 16, ry: 7.4,
        fill: 'url(#dg3d-rad-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.4,
        label: isBasic ? 'Pol' : (isEuk ? 'Pol ε' : 'Pol III'),
        ink: 'var(--strand-lead)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
      });
      dnaFrontParts.push(`</g>`);
    }
    if (forkX > repX0 + 48 && helSlide.op > 0.15) {
      emit3dSphere(dnaFrontParts, { cx: forkX - 20, cy: 80, r: 3.4, fill: 'url(#dg3d-bead-gold)', strokeWidth: 0.8, opacity: helSlide.op });
      emit3dSphere(dnaFrontParts, { cx: forkX - 10, cy: 80, r: 3.4, fill: 'url(#dg3d-bead-gold)', strokeWidth: 0.8, opacity: helSlide.op });
    }
    if (helSlide.op > 0.05) {
      dnaFrontParts.push(
        `<g transform="${helSlide.transform}" opacity="${helSlide.opacity}">`,
        `<polygon points="${(helX - 13).toFixed(1)},114 ${(helX - 6).toFixed(1)},102 ${(helX + 7).toFixed(1)},102 ${(helX + 14).toFixed(1)},114 ${(helX + 7).toFixed(1)},126 ${(helX - 6).toFixed(1)},126" fill="color-mix(in srgb, var(--enz-hel) 36%, var(--surface))" stroke="var(--enz-hel)" stroke-width="2.0" filter="url(#dg3d-shadow)"/>`,
        `<line x1="${(helX - 4).toFixed(1)}" y1="105.5" x2="${(helX + 5).toFixed(1)}" y2="105.5" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.45"/>`,
        `<rect x="${(helX - 24).toFixed(1)}" y="68" width="48" height="14" rx="7" fill="var(--surface)" stroke="var(--enz-hel)" stroke-width="1.1"/>`,
        `<text x="${helX.toFixed(1)}" y="77.6" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-hel)">${isBasic ? 'Helicase' : (isEuk ? 'CMG' : 'DnaB')}</text>`,
        `</g>`
      );
    }
    const topoX = Math.min(repX1 - 18, forkX + 58);
    if (topoSlide.op > 0.08 && topoX - helX >= 36) {
      dnaFrontParts.push(
        `<g transform="${topoSlide.transform}" opacity="${topoSlide.opacity}">`,
        `<ellipse cx="${topoX.toFixed(1)}" cy="${repMidY}" rx="10" ry="25" fill="url(#dg3d-vol-topo)" stroke="var(--enz-topo)" stroke-width="1.8"/>`,
        `<rect x="${(topoX - 24).toFixed(1)}" y="144" width="48" height="14" rx="7" fill="var(--surface)" stroke="var(--enz-topo)" stroke-width="1.0"/>`,
        `<text x="${topoX.toFixed(1)}" y="153.6" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isEuk ? 'Topo I' : 'Girase'}</text>`,
        `</g>`
      );
    }
    dnaFrontParts.push(`</g>`);
  }

  const conn12Op = (0.35 + 0.65 * smoothstep(20, 24, p)).toFixed(2);
  dnaFrontParts.push(
    `<path d="M 210 158 C 210 174, 180 178, 180 190" fill="none" stroke="var(--strand-lead)" stroke-width="2.0" stroke-dasharray="4 3" marker-end="url(#dogma-arrow)" opacity="${conn12Op}"/>`,
    `<text x="220" y="179" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--strand-lead)" opacity="${conn12Op}">Duplex Filho (${dna.slice(0, 6)}…)</text>`
  );

  dnaBackParts.push(`</g>`);
  rungsBackParts.push(`</g>`);
  rungsParts.push(`</g>`);
  haloParts.push(`</g>`);
  dnaFrontParts.push(`</g>`);

  // ─── 2. FASE 2A: TRANSCRIÇÃO NO B-DNA 3D (SÓ COMEÇA EM p = 24, TERMINA EM p = 42!) ───
  const txPolSlide = edgeSlideTransform({
    enterT: smoothstep(24, 27, p),
    exitT: smoothstep(40, 42, p),
    fromX: -95,
    toX: 72,
    toY: -36
  });
  const bubOpen = smoothstep(25, 28, p) * (1 - smoothstep(40, 42, p));
  const txT = smoothstep(27, 40, p);
  const op2 = opPhase(1);
  const txX0 = 56;
  const txCols = Math.min(16, Math.max(dna.length, 1));
  const txX1 = Math.min(442, Math.max(txX0 + 44, txX0 + 14 + (txCols - 1) * repPitch + 16));
  const txMidY = 250;
  const txPolStartX = Math.min(txX1 - 14, txX0 + Math.min(48, (txX1 - txX0) * 0.25));
  const txPolEndX = Math.max(txPolStartX, txX1 - Math.min(40, (txX1 - txX0) * 0.20));
  const txPolX = txPolStartX + txT * (txPolEndX - txPolStartX);
  const prokPolLabel = txT > 0.25 ? 'RNA Pol (core)' : 'RNA Pol (σ⁷⁰)';

  const ptsTx = [];
  const pushTxPt = (x) => {
    const bubEnv = bubOpen * (1 - smoothstep(32, 54, Math.abs(x - txPolX)));
    const phi = (x - txX0) * wHelRep + 0.55;
    const amp = 20.0;
    const yHelTop = txMidY - amp * Math.cos(phi);
    const yHelBot = txMidY - amp * Math.cos(phi + GROOVE_OFFSET);
    ptsTx.push({
      x,
      yTop: yHelTop * (1 - bubEnv) + (txMidY - 26) * bubEnv,
      yBot: yHelBot * (1 - bubEnv) + (txMidY + 26) * bubEnv,
      dTop: Math.sin(phi) * (1 - bubEnv),
      dBot: Math.sin(phi + GROOVE_OFFSET) * (1 - bubEnv),
      bubEnv
    });
  };
  for (let x = txX0; x <= txX1; x += 4) pushTxPt(x);
  if (ptsTx.length && ptsTx[ptsTx.length - 1].x < txX1 - 0.5) pushTxPt(txX1);

  dnaBackParts.push(`<g opacity="${op2.toFixed(2)}">`);
  rungsBackParts.push(`<g opacity="${op2.toFixed(2)}">`);
  rungsParts.push(`<g opacity="${op2.toFixed(2)}">`);
  haloParts.push(`<g opacity="${op2.toFixed(2)}">`);
  dnaFrontParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="1" tabindex="0" role="button" aria-label="Ampliar Fase 2: Transcrição e Splicing" opacity="${op2.toFixed(2)}">`);
  rnaParts.push(`<g class="dogma-svg-hit" data-dogma-hit-phase="1" tabindex="0" role="button" aria-label="Ampliar Fase 2: RNA mensageiro e Splicing" opacity="${op2.toFixed(2)}">`);

  dnaFrontParts.push(
    `<text x="30" y="205" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">2. TRANSCRIÇÃO (DNA 3'→5' → RNAm 5'→3')${isEuk ? ' &amp; SPLICING' : ' (SEM ÍNTRONS)'}</text>`,
    `<text x="34" y="236" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5'</text>`,
    `<text x="34" y="272" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3'</text>`,
    `<text x="${txX1 + 8}" y="238" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">3'</text>`,
    `<text x="${txX1 + 8}" y="268" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">5'</text>`
  );

  if (txPolSlide.op > 0.05) {
    dnaBackParts.push(`<g transform="${txPolSlide.transform}" opacity="${txPolSlide.opacity}">`);
    emit3dEnzymeBlob(dnaBackParts, {
      cx: txPolX, cy: txMidY, rx: 52, ry: 29, bilobed: true,
      fill: 'url(#dg3d-rad-accent)', stroke: 'var(--accent)', strokeWidth: 1.9,
      opacity: 0.34 + 0.66 * Math.max(0.25, bubOpen), shadowFilter: 'url(#dg3d-shadow)'
    });
    dnaBackParts.push(`</g>`);
    if (bubOpen > 0.15) {
      dnaFrontParts.push(
        `<circle cx="${(txPolX + 16).toFixed(1)}" cy="${(txMidY + 6).toFixed(1)}" r="2.8" fill="url(#dg3d-bead-gold)" stroke="var(--surface)" stroke-width="0.7" opacity="${(bubOpen * txPolSlide.op).toFixed(2)}" transform="${txPolSlide.transform}"/>`
      );
    }
    dnaFrontParts.push(
      `<text x="${txPolX.toFixed(1)}" y="216" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)" transform="${txPolSlide.transform}" opacity="${txPolSlide.opacity}">${isBasic ? 'Copiadora RNA' : (isEuk ? 'RNA Pol II' : prokPolLabel)}</text>`
    );
  }

  emitHelixRibbon(ptsTx, true, 'var(--tpl-top)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'bubEnv', widths: [3.4, 4.0, 4.7, 5.2] });
  emitHelixRibbon(ptsTx, false, 'var(--tpl-bot)', dnaBackParts, haloParts, dnaFrontParts, { flatKey: 'bubEnv', widths: [3.4, 4.0, 4.7, 5.2] });

  const geneFirstX = txX0 + 14;
  const geneLastX = txX0 + 14 + (txCols - 1) * repPitch;
  const rnaSynthT = smoothstep(25.6, 40.2, p);
  const rnaHeadX = geneFirstX + rnaSynthT * Math.max(0, geneLastX - geneFirstX);
  const exitAnchorX = txPolX - 22;
  const yRna = txMidY + 1;
  const yExitBase = 294;
  const yRnaAt = (x) => {
    if (x >= exitAnchorX) return yRna;
    const tExit = smoothstep(exitAnchorX - 52, exitAnchorX, x);
    const wave = 3.0 * Math.sin((x - txX0) * 0.085) * (1 - tExit);
    return (yExitBase + wave) * (1 - tExit) + yRna * tExit;
  };
  const exitedRnaBases = [];

  for (let i = 0; i < txCols; i++) {
    const bx = txX0 + 14 + i * repPitch;
    if (bx > txX1 - 8) break;
    const spL = sampleLinear(ptsTx, txX0, 4, bx - 6.4);
    const sp = sampleLinear(ptsTx, txX0, 4, bx);
    const spR = sampleLinear(ptsTx, txX0, 4, bx + 6.4);
    const tb = dna[i % dna.length] || 'A';
    const cb = COMP_DNA[tb] || 'T';
    const rb = mrna[i % mrna.length] || 'A';
    if (i > 0) {
      const pPos = sampleLinear(ptsTx, txX0, 4, bx - repPitch * 0.5);
      emitBackbonePhosphates(dnaBackParts, dnaFrontParts, {
        x: bx - repPitch * 0.5,
        yTop: pPos.yTop,
        yBot: pPos.yBot,
        frontTop: pPos.bubEnv > 0.42 || pPos.dTop >= 0,
        frontBot: pPos.bubEnv > 0.42 || pPos.dBot >= 0,
        r: 2.3,
        strokeWidth: 1.25
      });
    }
    if (sp.bubEnv > 0.42) {
      emitContouredBase(rungsParts, {
        x: bx, span: [spL.yTop, sp.yTop, spR.yTop], yTip: sp.yTop + 11.2, relief: 2.7, hw: 6.0, sgn: 1,
        base: cb, col: BASE_COLORS[cb], opacity: 0.92, fontSize: 7.5
      });
      if (bx <= rnaHeadX + 4 && bx >= exitAnchorX - 4) {
        const rnaIn = smoothstep(bx - 12, bx + 2, rnaHeadX);
        if (rnaIn > 0.04) {
          emitContouredBase(rungsParts, {
            x: bx, span: [yRna, yRna, yRna], yTip: yRna + 11.5, relief: 2.7, hw: 6.0, sgn: 1,
            base: rb, col: BASE_COLORS[rb], opacity: 0.98 * rnaIn, fontSize: 7.5
          });
          emitHBondDots(rungsParts, { x: bx, yCenter: (yRna + sp.yBot) * 0.5, hbCount: (tb === 'A' || tb === 'T') ? 2 : 3, opacity: 0.72 * rnaIn, radius: 0.95, spacing: 2.3 });
          if (i === mutIdx) {
            rnaParts.push(
              `<circle cx="${bx}" cy="${(yRna - 8).toFixed(1)}" r="4.6" fill="var(--danger)" stroke="var(--surface)" stroke-width="0.9" opacity="${rnaIn.toFixed(2)}"/>`,
              `<text x="${bx}" y="${(yRna - 5.5).toFixed(1)}" text-anchor="middle" font-size="7.5" fill="var(--on-danger)" opacity="${rnaIn.toFixed(2)}">★</text>`
            );
          }
        }
      }
      emitContouredBase(rungsParts, {
        x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - 11.5, relief: 2.7, hw: 6.0, sgn: -1,
        base: tb, col: BASE_COLORS[tb], opacity: 0.94, fontSize: 7.5
      });
    } else {
      const gapY = sp.yBot - sp.yTop;
      const absGap = Math.abs(gapY);
      if (absGap >= 9.0) {
        const sgn = gapY >= 0 ? 1 : -1;
        const hbHalf = Math.min(3.6, Math.max(1.6, absGap * 0.13));
        const arm = Math.min(13.2, Math.max(3.0, absGap * 0.5 - hbHalf));
        const crossVis = smoothstep(9.0, 15.5, absGap);
        emitContouredBase(sp.dTop < -0.15 ? rungsBackParts : rungsParts, {
          x: bx, span: [spL.yTop, sp.yTop, spR.yTop], yTip: sp.yTop + sgn * arm, relief: Math.min(3.0, arm * 0.30), hw: 6.2, sgn,
          base: cb, col: BASE_COLORS[cb], opacity: (sp.dTop < 0 ? 0.74 : 0.94) * crossVis, fontSize: 7.5
        });
        emitContouredBase(sp.dBot < -0.15 ? rungsBackParts : rungsParts, {
          x: bx, span: [spL.yBot, sp.yBot, spR.yBot], yTip: sp.yBot - sgn * arm, relief: Math.min(3.0, arm * 0.30), hw: 6.2, sgn: -sgn,
          base: tb, col: BASE_COLORS[tb], opacity: (sp.dBot < 0 ? 0.74 : 0.94) * crossVis, fontSize: 7.5
        });
        if (absGap > 16.5) {
          emitHBondDots(rungsParts, { x: bx, yCenter: (sp.yTop + sp.yBot) * 0.5, hbCount: (tb === 'A' || tb === 'T') ? 2 : 3, opacity: 0.65 * crossVis, radius: 0.95, spacing: 2.3 });
        }
      }
    }
    if (bubOpen > 0.08 && bx < exitAnchorX - 4 && bx <= rnaHeadX + 2) {
      exitedRnaBases.push({ bx, rb, i });
    }
  }

  // Cauda ssRNA crescendo progressivamente 5'→3' (ponta 5' fixa à esquerda, zero arraste elástico!)
  if (bubOpen > 0.08) {
    const tailStartX = geneFirstX - 6;
    const rnaTipRight = Math.max(tailStartX + 4, rnaHeadX + 4);
    const rnaPathPts = [];
    for (let x = tailStartX; x <= rnaTipRight; x += 4) {
      rnaPathPts.push([x, yRnaAt(x)]);
    }
    const lastX = rnaPathPts[rnaPathPts.length - 1]?.[0] ?? tailStartX;
    if (lastX < rnaTipRight - 0.5) {
      rnaPathPts.push([rnaTipRight, yRnaAt(rnaTipRight)]);
    }
    const rnaD = `M ${rnaPathPts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')}`;
    rnaParts.push(
      `<g opacity="${bubOpen.toFixed(2)}">`,
      `<path d="${rnaD}" fill="none" stroke="var(--surface)" stroke-width="6.8" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<path d="${rnaD}" fill="none" stroke="var(--base-u)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`
    );
    exitedRnaBases.forEach(({ bx, rb, i }, idx) => {
      const ry = yRnaAt(bx);
      const deg = Math.max(-42, Math.min(42, (Math.atan2(yRnaAt(bx + 3) - yRnaAt(bx - 3), 6) * 180) / Math.PI));
      if (idx > 0) {
        const px = bx - repPitch * 0.5;
        rnaParts.push(`<circle cx="${px.toFixed(1)}" cy="${yRnaAt(px).toFixed(1)}" r="2.1" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.25"/>`);
      }
      emitLocalRotatedBase(rnaParts, {
        x: bx, yAttach: ry, angleDeg: deg,
        hLen: 9.8, relief: 2.5, hw: 5.4, sgn: 1,
        base: rb, col: BASE_COLORS[rb], opacity: 0.96, fontSize: 7.5, maxAngle: 42
      });
      if (i === mutIdx) {
        rnaParts.push(
          `<circle cx="${bx}" cy="${(ry - 8).toFixed(1)}" r="4.6" fill="var(--danger)" stroke="var(--surface)" stroke-width="0.9"/>`,
          `<text x="${bx}" y="${(ry - 5.5).toFixed(1)}" text-anchor="middle" font-size="7.5" fill="var(--on-danger)">★</text>`
        );
      }
    });
    if (isEuk) {
      const capSlide = edgeSlideTransform({ enterT: smoothstep(28, 33, p), fromY: -42 });
      if (capSlide.op > 0.05) {
        rnaParts.push(`<g transform="${capSlide.transform}" opacity="${capSlide.opacity}">`);
        emit3dSphere(rnaParts, {
          cx: tailStartX - 8, cy: yRnaAt(tailStartX), r: 8.6,
          fill: 'url(#dg3d-bead-topo)', label: isBasic ? 'Cap' : 'm⁷G',
          ink: 'var(--on-enz-topo)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
        });
        rnaParts.push(`</g>`);
      }
    }
    rnaParts.push(`</g>`);
  }

  // ─── 2B. FASE 2B: SPLICING & POLI-A (SÓ COMEÇA EM p = 42, APÓS FIM DA TRANSCRIÇÃO!) ───
  // Desaparece em p >= 52 quando a MESMA molécula contínua parte pela Fase 3 (zero duplicação!)
  if (p >= 40.5 && p < 52.0) {
    const procEnter = smoothstep(40.5, 42.5, p);
    const procDy = (1 - procEnter) * -28;
    rnaParts.push(`<g transform="translate(0,${procDy.toFixed(1)})" opacity="${procEnter.toFixed(2)}">`);
    if (isEuk) {
      const spliceT = smoothstep(42.5, 48.5, p);
      const polyT = smoothstep(48.0, 51.8, p);
      const ex2X = 216 - 64 * spliceT;
      // Fita-mãe contínua sob os éxons + bases reais já visíveis (mesma identidade que sai em p=52!)
      rnaParts.push(
        `<line x1="68" y1="334" x2="${(ex2X + 74 + 44 * polyT).toFixed(1)}" y2="334" stroke="var(--base-u)" stroke-width="3.6" stroke-linecap="round"/>`
      );
      emit3dSphere(rnaParts, {
        cx: 68, cy: 334, r: 8.4,
        fill: 'url(#dg3d-bead-topo)', label: isBasic ? 'Cap' : 'm⁷G',
        ink: 'var(--on-enz-topo)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
      });
      emit3dCapsule(rnaParts, {
        x: 78, y: 324, width: 72, height: 20, rx: 6,
        fill: 'url(#dg3d-cap-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.3,
        label: 'Éxon 1', ink: 'var(--on-strand-lead, #fff)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
      });
      // Laço Lariat + snRNPs U1/U2 (entram em 42.5, saem até 48.5)
      const lariatSlide = edgeSlideTransform({ enterT: smoothstep(42.2, 43.8, p), exitT: smoothstep(46.5, 49.0, p), fromY: 10, toY: -24 });
      if (lariatSlide.op > 0.05) {
        rnaParts.push(
          `<g transform="${lariatSlide.transform}" opacity="${lariatSlide.opacity}">`,
          `<path d="M 152 334 C 160 310, 202 310, 204 323 C 205 331, 174 332, 180 318" fill="none" stroke="var(--base-u)" stroke-width="2.1" stroke-dasharray="3 2"/>`,
          `<circle cx="180" cy="318" r="3.4" fill="var(--base-a)" stroke="var(--surface)" stroke-width="0.8"/>`,
          `<text x="182" y="308" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">${isBasic ? 'Recorte ✂' : 'Lariat (A) ✂'}</text>`,
          `</g>`
        );
      }
      if (!isBasic) {
        const snSlide = edgeSlideTransform({ enterT: smoothstep(42.2, 44.0, p), exitT: smoothstep(46.0, 48.5, p), fromY: -36, toY: -54 });
        if (snSlide.op > 0.04) {
          rnaParts.push(`<g transform="${snSlide.transform}" opacity="${snSlide.opacity}">`);
          emit3dSphere(rnaParts, { cx: 154, cy: 332, r: 5.2, fill: 'url(#dg3d-bead-u)', label: 'U1', ink: 'var(--on-base-u)', fontSize: 7.5 });
          emit3dSphere(rnaParts, { cx: 180, cy: 317, r: 5.2, fill: 'url(#dg3d-bead-accent)', label: 'U2', ink: 'var(--on-accent)', fontSize: 7.5 });
          rnaParts.push(`</g>`);
        }
      }
      emit3dCapsule(rnaParts, {
        x: ex2X, y: 324, width: 72, height: 20, rx: 6,
        fill: 'url(#dg3d-cap-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.3,
        label: 'Éxon 2', ink: 'var(--on-strand-lead, #fff)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
      });
      if (spliceT > 0.65 && !isBasic) {
        emit3dSphere(rnaParts, { cx: 151, cy: 321, r: 5.0, fill: 'url(#dg3d-bead-accent)', label: 'E', ink: 'var(--on-accent)', fontSize: 7.5, opacity: smoothstep(0.65, 0.95, spliceT) });
      }
      // Cauda Poli-A acoplando em 48 → 52
      if (polyT > 0.04) {
        const polyStart = ex2X + 80;
        const polySlide = edgeSlideTransform({ enterT: polyT, fromX: 70 });
        rnaParts.push(`<g transform="${polySlide.transform}" opacity="${polySlide.opacity}">`);
        for (let a = 0; a < 4; a++) {
          emit3dSphere(rnaParts, {
            cx: polyStart + a * 11, cy: 334, r: 4.5,
            fill: 'url(#dg3d-bead-gold)', label: 'A', ink: 'var(--on-base-t)', fontSize: 7.5
          });
        }
        rnaParts.push(`<text x="${(polyStart + 44).toFixed(1)}" y="337" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">Poli-A 3'</text></g>`);
      }
    } else {
      rnaParts.push(`<line x1="68" y1="334" x2="280" y2="334" stroke="var(--base-u)" stroke-width="3.6" stroke-linecap="round"/>`);
      emit3dCapsule(rnaParts, {
        x: 68, y: 324, width: 112, height: 20, rx: 6,
        fill: 'url(#dg3d-cap-u)', stroke: 'var(--base-u)', strokeWidth: 1.3,
        label: isBasic ? 'Sinal de Início' : "5'-AGGAGG (SD)", ink: 'var(--on-base-u)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
      });
      rnaParts.push(`<text x="190" y="337" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Sem Cap · Sem Íntrons · Pronto 70S</text>`);
    }
    rnaParts.push(`</g>`);
  }

  dnaBackParts.push(`</g>`);
  rungsBackParts.push(`</g>`);
  rungsParts.push(`</g>`);
  haloParts.push(`</g>`);
  dnaFrontParts.push(`</g>`);
  rnaParts.push(`</g>`);

  // ─── 3. FASE 3: UMA ÚNICA MOLÉCULA CONTÍNUA DE mRNA (NÚCLEO → NPC → CANAL DO RIBOSSOMO) ───
  const pathSpec = isEuk ? EUK_MRNA_PATH : PROK_MRNA_PATH;
  const exportT = smoothstep(52, 64, p);
  const op3 = opPhase(2);
  const bridgeGuide = isEuk
    ? 'M 356 334 Q 444 322, 494 252 Q 520 202, 556 186'
    : 'M 356 334 Q 456 260, 556 186';
  // Guia pontilhado sutil do trajeto de exportação
  npcParts.push(
    `<g class="dogma-svg-hit" data-dogma-hit-phase="2" tabindex="0" role="button" aria-label="Ampliar Fase 3: Exportação de mRNP pelo Poro Nuclear" opacity="${Math.max(op3, p >= 64 ? opPhase(3) : op3).toFixed(2)}">`,
    `<path d="${bridgeGuide}" fill="none" stroke="var(--base-u)" stroke-width="1.6" stroke-dasharray="4 4" opacity="0.34"/>`
  );
  if (isEuk) {
    npcParts.push(`<text x="494" y="314" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">${isBasic ? 'Saída mRNA' : 'Exportação mRNP'}</text>`);
  } else {
    npcParts.push(`<text x="456" y="256" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">Acoplamento 70S</text>`);
  }

  // A MESMA molécula de mRNA que acabou de concluir Splicing (p=52) desliza pelo NPC e se torna a fita do Ribossomo!
  if (p >= 52) {
    const molLen = 212 + (pathSpec.cytoLen - 212) * exportT;
    const s5 = exportT * pathSpec.cytoStartS;
    const s3 = Math.min(pathSpec.totalLen, s5 + molLen);
    const segN = 36;
    const strandPts = [];
    for (let k = 0; k <= segN; k++) {
      const s = s5 + (s3 - s5) * (k / segN);
      strandPts.push(pathSpec.sampleAtS(s));
    }
    const ex1End = Math.floor(segN * 0.44);
    const ex2End = Math.floor(segN * 0.86);
    const ex1Path = catmullRomPath(strandPts.slice(0, ex1End + 1), 0.45);
    const ex2Path = catmullRomPath(strandPts.slice(ex1End, ex2End + 1), 0.45);
    const polyPath = catmullRomPath(strandPts.slice(ex2End), 0.45);

    // Backbone contínuo preservando identidade visual Éxon 1 + Éxon 2 + Poli-A
    npcParts.push(
      `<path d="${catmullRomPath(strandPts, 0.45)}" fill="none" stroke="var(--base-u)" stroke-width="4.2" stroke-linecap="round"/>`,
      isEuk ? `<path d="${ex1Path}" fill="none" stroke="var(--strand-lead)" stroke-width="2.2" stroke-linecap="round" opacity="0.65"/>` : '',
      isEuk ? `<path d="${ex2Path}" fill="none" stroke="var(--strand-lead)" stroke-width="2.2" stroke-linecap="round" opacity="0.45"/>` : '',
      isEuk ? `<path d="${polyPath}" fill="none" stroke="var(--supercoil)" stroke-width="2.4" stroke-linecap="round" opacity="0.72"/>` : ''
    );

    // Bases chave-fechadura reais e legíveis ao longo da região codificante do mRNA (5' → 3')
    const baseCount = Math.round(8 + 8 * exportT); // 8 bases compactas no núcleo → 16 bases completas no canal do ribossomo!
    const sCodStart = s5 + (isEuk ? 18 : 26);
    const sCodEnd = s3 - (isEuk ? 56 : 16);
    const codSpan = Math.max(24, sCodEnd - sCodStart);
    for (let bi = 0; bi < baseCount; bi++) {
      const frac = baseCount > 1 ? bi / (baseCount - 1) : 0.5;
      const pt = pathSpec.sampleAtS(sCodStart + frac * codSpan);
      const rb = mrna[bi % mrna.length] || 'A';
      emitLocalRotatedBase(npcParts, {
        x: pt.x, yAttach: pt.y, angleDeg: pt.angleDeg,
        hLen: 10.2, relief: 2.5, hw: 5.2, sgn: -1,
        base: rb, col: BASE_COLORS[rb], opacity: 0.96, fontSize: 7.5, maxAngle: 52
      });
    }

    // Extremidade 5' (Cap m⁷G em Euk ou 5' SD em Prok)
    const pt5 = strandPts[0];
    const ptEji = pathSpec.sampleAtS(s5 + (s3 - s5) * 0.44);
    const pt3 = strandPts[strandPts.length - 1];
    if (isEuk) {
      emit3dSphere(npcParts, {
        cx: pt5.x, cy: pt5.y, r: 8.0,
        fill: 'url(#dg3d-bead-topo)', label: isBasic ? 'Cap' : 'm⁷G',
        ink: 'var(--on-enz-topo)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
      });
      // Selo EJC permanece na junção Éxon 1–2 até o ribossomo passar por ele na tradução!
      const ejcFade = 1 - smoothstep(70, 76, p);
      if (!isBasic && ejcFade > 0.08) {
        emit3dSphere(npcParts, {
          cx: ptEji.x, cy: ptEji.y - 12, r: 4.5,
          fill: 'url(#dg3d-bead-accent)', label: 'E', ink: 'var(--on-accent)', fontSize: 7.5, opacity: ejcFade
        });
      }
      // Cauda Poli-A 3' em 4 contas douradas acompanhando a ponta 3' da mesma molécula!
      for (let a = 0; a < 4; a++) {
        const pA = pathSpec.sampleAtS(Math.max(s5 + 24, s3 - (3 - a) * 11));
        emit3dSphere(npcParts, {
          cx: pA.x, cy: pA.y, r: 4.4,
          fill: 'url(#dg3d-bead-gold)', label: 'A', ink: 'var(--on-base-t)', fontSize: 7.5
        });
      }
      if (exportT > 0.92) {
        npcParts.push(
          `<text x="${(pt5.x - 12).toFixed(1)}" y="${(pt5.y + 3).toFixed(1)}" text-anchor="end" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">5'</text>`,
          `<text x="${(pt3.x + 10).toFixed(1)}" y="${(pt3.y + 3).toFixed(1)}" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">3'</text>`
        );
      }
    } else {
      emit3dCapsule(npcParts, {
        x: pt5.x - 10, y: pt5.y - 8, width: 26, height: 16, rx: 6,
        fill: 'url(#dg3d-cap-u)', stroke: 'var(--base-u)', strokeWidth: 1.2,
        label: 'SD', ink: 'var(--on-base-u)', fontSize: 7.5
      });
      if (exportT > 0.92) {
        npcParts.push(`<text x="${(pt3.x + 8).toFixed(1)}" y="${(pt3.y + 3).toFixed(1)}" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">3'</text>`);
      }
    }
  }
  npcParts.push(`</g>`);

  // ─── 4. FASE 4: RIBOSSOMO 3D COMPARTILHADO + tRNAs COMPARTILHADOS (SÓ INICIA EM p = 64!) ───
  const op4 = opPhase(3);
  const mrnaY = 186;
  riboParts.push(
    `<g class="dogma-svg-hit" data-dogma-hit-phase="3" tabindex="0" role="button" aria-label="Ampliar Fase 4: Tradução no Ribossomo" opacity="${op4.toFixed(2)}">`,
    `<text x="532" y="56" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${isBasic ? '4. TRADUÇÃO (RIBOSSOMO)' : (isEuk ? '4. TRADUÇÃO NO RIBOSSOMO 80S (CITOPLASMA)' : '4. POLISSOMO 70S ACOPLADO (50S+30S)')}</text>`
  );

  if (p < 63.5) {
    // Enquanto o mRNA ainda não chegou ao citoplasma, exibe pista receptora limpa (zero mRNA duplicado!)
    riboParts.push(
      `<line x1="556" y1="${mrnaY}" x2="984" y2="${mrnaY}" stroke="var(--border)" stroke-width="1.8" stroke-dasharray="5 5" opacity="0.55"/>`,
      `<text x="770" y="138" text-anchor="middle" font-size="7.6" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? 'Ribossomo aguardando chegada do RNAm maduro…' : (isEuk ? 'Aguardando mRNP maduro cruzar o NPC…' : 'Aguardando RNAm recém-transcrito…')}</text>`
    );
  } else {
    const riboDockT = smoothstep(63.5, 68, p);
    const trT = smoothstep(68, 83, p);
    const largeSlide = edgeSlideTransform({ enterT: riboDockT, fromY: -36, minOp: 0.15 });
    const smallSlide = edgeSlideTransform({ enterT: riboDockT, fromY: 26, minOp: 0.15 });
    const anticodonForIdx = (cIdx) => {
      const start = (cIdx * 3) % Math.max(3, mrna.length);
      return [0, 1, 2].map((k) => COMP_RNA[mrna[(start + k) % mrna.length] || 'A'] || 'U');
    };

    const drawRiboUnit = (rx, aaVisCount, isMini = false) => {
      const sc = isMini ? 0.80 : 0.96;
      const domeTop = mrnaY - 76 * sc;
      emitRibosomeSubunits(riboParts, {
        cx: rx,
        mrnaY,
        scale: sc,
        gradPrefix: 'dg3d',
        largeLabel: isMini ? '' : (isBasic ? '' : (isEuk ? '60S' : '50S')),
        smallLabel: isBasic ? 'Ribossomo' : (isEuk ? '40S · 60S' : '30S · 50S'),
        showPockets: true,
        largeTransform: largeSlide.transform,
        largeOpacity: largeSlide.opacity,
        smallTransform: smallSlide.transform,
        smallOpacity: smallSlide.opacity
      });

      // tRNAs compartilhados (emitTrnaCloverleaf — mesma silhueta do Estúdio 3!)
      const trnaSc = 0.44 * sc;
      const trnaCy = mrnaY - 31 * sc;
      const activeRes = residues[Math.max(0, Math.min(residues.length - 1, aaVisCount - 1))] || { aa: 'M', type: 'Apolar' };
      if (riboDockT > 0.35) {
        emitTrnaCloverleaf(riboParts, {
          cx: rx, cy: trnaCy, scale: trnaSc, clr: 'var(--base-t)',
          antiBases: anticodonForIdx(Math.max(0, aaVisCount - 1)),
          basePitch: 22, toothLen: 13.5, toothRelief: 3.3, toothHw: 7.8,
          showLabels: false, showBaseLetters: false, showHBonds: true,
          opacity: riboDockT, shadowFilter: 'url(#dg3d-shadow)'
        });
      }
      if (!isMini && trT > 0.02) {
        const nextRes = residues[Math.min(residues.length - 1, aaVisCount)] || activeRes;
        const aCycle = trT >= 0.96 ? 1 : smoothstep(0, 0.55, (trT * 3) % 1);
        const aSlide = edgeSlideTransform({ enterT: aCycle, fromX: 115, fromY: -36 });
        if (aSlide.op > 0.05) {
          riboParts.push(`<g transform="${aSlide.transform}" opacity="${aSlide.opacity}">`);
          emitTrnaCloverleaf(riboParts, {
            cx: rx + 33 * sc, cy: trnaCy, scale: trnaSc * 0.92, clr: 'var(--base-t)',
            antiBases: anticodonForIdx(aaVisCount),
            basePitch: 22, toothLen: 13.0, toothRelief: 3.2, toothHw: 7.6,
            showLabels: false, showBaseLetters: false, showHBonds: aCycle > 0.72,
            cargo: nextRes.aa, cargoFill: classSphereFill(nextRes.type, 'dg3d'), cargoInk: chemInk(nextRes.type),
            cargoMode: 'sphere', shadowFilter: 'url(#dg3d-shadow)'
          });
          riboParts.push(`</g>`);
        }
        if (trT > 0.22) {
          const eCycle = smoothstep(0.15, 0.95, (trT * 3) % 1);
          const eSlide = edgeSlideTransform({ enterT: 1, exitT: eCycle, toX: -95, toY: -50 });
          if (eSlide.op > 0.06) {
            riboParts.push(`<g transform="${eSlide.transform}" opacity="${eSlide.opacity}">`);
            emitTrnaCloverleaf(riboParts, {
              cx: rx - 33 * sc, cy: trnaCy, scale: trnaSc * 0.88, clr: 'var(--muted)',
              antiBases: anticodonForIdx(Math.max(0, aaVisCount - 2)),
              basePitch: 22, toothLen: 12.5, toothRelief: 3.0, toothHw: 7.2,
              showLabels: false, showBaseLetters: false, showHBonds: false, opacity: 0.78
            });
            riboParts.push(`</g>`);
          }
        }
      }

      // Cadeia polipeptídica N→C emergindo do túnel central superior em arco suave
      const visSeq = residues.slice(0, Math.max(1, aaVisCount)).map((r, idx) => ({ r, origIdx: idx })).reverse();
      const tunnelX = rx;
      const tunnelY = domeTop + 2;
      const stepX = isMini ? 14.5 : 17.5;
      const chainPts = visSeq.map(({ r, origIdx }, slotIdx) => {
        const rawX = tunnelX - 10 - slotIdx * stepX;
        const minX = isMini ? 548 : 566;
        let px = rawX;
        let py = tunnelY - 10 - Math.sin(slotIdx * 0.72) * (isMini ? 8 : 11) - slotIdx * 2.0;
        if (rawX < minX) {
          const overflow = minX - rawX;
          px = minX + overflow * 0.65;
          py = Math.max(70, 88 - overflow * 0.22);
        }
        py = Math.max(70, Math.min(116, py));
        return { x: px, y: py, r, origIdx };
      });

      if (chainPts.length > 0 && riboDockT > 0.4) {
        const pathPts = [{ x: rx, y: mrnaY - 46 * sc }, { x: tunnelX, y: tunnelY }, ...chainPts];
        riboParts.push(`<path d="${catmullRomPath(pathPts, 0.5)}" fill="none" stroke="var(--fg)" stroke-width="2.3" stroke-linecap="round" opacity="${riboDockT.toFixed(2)}"/>`);
        chainPts.forEach(({ x, y, r, origIdx }) => {
          const lblAa = (!isEuk && origIdx === 0 && r.aa === 'M') ? 'fM' : r.aa;
          emit3dSphere(riboParts, {
            cx: x, cy: y, r: isMini ? 6.6 : 7.8,
            fill: classSphereFill(r.type, 'dg3d'),
            label: lblAa, ink: chemInk(r.type), fontSize: 7.5,
            isMut: origIdx === mutAaIdx, opacity: riboDockT, shadowFilter: 'url(#dg3d-shadow)'
          });
        });
        const nTip = chainPts[chainPts.length - 1];
        const lblOnRight = nTip.x < 582;
        const lblX = lblOnRight ? nTip.x + 12 : nTip.x - 11;
        const anchor = lblOnRight ? 'start' : 'end';
        riboParts.push(
          `<text x="${lblX.toFixed(1)}" y="${(nTip.y + 2.5).toFixed(1)}" text-anchor="${anchor}" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)" opacity="${riboDockT.toFixed(2)}">${isBasic ? 'Início' : 'N-term'}</text>`
        );
      }
    };

    if (isEuk) {
      const riboX = 656 + trT * 190;
      drawRiboUnit(riboX, Math.max(1, Math.round(residues.length * Math.max(0.18, trT))), false);
    } else {
      const leadX = 796 + trT * 102;
      const trailX = leadX - 164;
      drawRiboUnit(trailX, Math.max(1, Math.round(residues.length * 0.36 * Math.max(0.28, trT))), true);
      drawRiboUnit(leadX, Math.max(2, Math.round(residues.length * Math.max(0.45, trT))), true);
    }
  }

  riboParts.push(
    `<path d="M 962 162 Q 1002 198, 954 234" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="4 3" marker-end="url(#dogma-arrow-fold)" opacity="${(0.32 + 0.62 * smoothstep(81, 85, p)).toFixed(2)}"/>`,
    `</g>`
  );

  // ─── 5. FASE 5: ENOVELAMENTO CONTÍNUO 1ª→2ª→3ª→4ª (SÓ INICIA EM p = 84!) ───
  const fT = smoothstep(84, 100, p);
  const op5 = opPhase(4);
  foldParts.push(
    `<g class="dogma-svg-hit" data-dogma-hit-phase="4" tabindex="0" role="button" aria-label="Ampliar Fase 5: Dobramento Proteico 1ª a 4ª Ordem" opacity="${op5.toFixed(2)}">`,
    `<text x="532" y="236" font-size="9.0" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)" stroke="var(--surface)" stroke-width="2.4" paint-order="stroke">5. ENOVELAMENTO PROTEICO CONTÍNUO (1ª → 2ª → 3ª → 4ª)</text>`,
    `<rect x="532" y="246" width="480" height="142" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2" filter="url(#dg3d-shadow)"/>`
  );

  const cxFold = 666;
  const cyFold = 314;
  const compact = smoothstep(0.08, 0.56, fT);
  const quatDock = smoothstep(0.54, 0.96, fT);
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
      fontSize: 7.5, isMut: idx === mutAaIdx
    });
  });
  foldParts.push(
    `<text x="${cxFold}" y="376" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? 'Dobra 3D Funcional' : `2ª/3ª: ${ss.pctAlpha}% α · ${ss.pctBeta}% β${hasDisulfide ? ' · S–S' : ''}`}</text>`
  );

  const qx = 890;
  const qy = 312;
  const qSlide = edgeSlideTransform({ enterT: quatDock, fromX: 110, fromY: 60 });
  const qSpreadX = Math.abs(qSlide.dx);
  const qSpreadY = Math.abs(qSlide.dy);
  if (model.quaternaryKind === 'truncated') {
    foldParts.push(
      `<rect x="816" y="294" width="148" height="36" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="4 3" filter="url(#dg3d-shadow)"/>`,
      `<text x="${qx}" y="315" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">${isBasic ? '■ STOP · Proteína Incompleta' : '■ STOP · Degradação NMD'}</text>`,
      `<text x="${qx}" y="376" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">${isBasic ? 'Parada precoce (sem função)' : '4ª Truncada (Sem complexo)'}</text>`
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
        ink: 'var(--fg)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
      });
      foldParts.push(`</g></g>`);
    }
    foldParts.push(
      `<text x="${qx}" y="376" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="${isCftr ? 'var(--danger)' : 'var(--fg)'}">${isCftr ? (isBasic ? 'Retida na célula (defeito)' : 'Retenção RE / ERAD') : '4ª Domínio Funcional'}</text>`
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
      `<text x="${qx}" y="376" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="${model.isSickleMode ? 'var(--danger)' : 'var(--fg)'}">${model.isSickleMode ? '4ª HbS (β–β Polímero)' : '4ª HbA α₂β₂ (Heme Fe²⁺)'}</text>`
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
      label: 'RT', ink: 'var(--danger)', fontSize: 7.5, shadowFilter: 'url(#dg3d-shadow)'
    });
    rtParts.push(
      `<rect x="116" y="364" width="252" height="20" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.2"/>`,
      `<text x="242" y="377.2" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">Transcrição Reversa (RNA → cDNA · ${rtEnz})</text>`,
      `<rect x="546" y="394" width="452" height="17" rx="8.5" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>`,
      `<text x="772" y="405.2" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Barreira Central (Crick): Proteína ↛ RNA/DNA (sem tradução reversa)</text>`,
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
