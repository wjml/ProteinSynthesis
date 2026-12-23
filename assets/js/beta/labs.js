/**
 * assets/js/beta/labs.js
 * Motor completo dos laboratórios nativos do Modo Beta 2.0:
 * - CRISPR-Cas9 (PAM NGG/NAG, filtro gRNA, risco Pol III/seed, NHEJ/HDR + Diff)
 * - Genética Mendeliana (Monoíbrido 2x2, Diíbrido 4x4, Sistema ABO, 4 tipos de Epistasia)
 * - Genética Populacional (HW por p ou q², χ² + barras Obs vs Esp, Deriva + Seleção Monte Carlo)
 */

// ─── CRISPR-Cas9 & Cas12a (Dual-Strand) ──────────────────────────────────────

const COMP_BASE = { A: 'T', T: 'A', C: 'G', G: 'C' };

function reverseComplementDna(seq) {
  return seq.split('').reverse().map(b => COMP_BASE[b] || b).join('');
}

export function findPamTargets(dna, options = {}) {
  const { includeNag = false, grnaFilter = '', nuclease = 'cas9', bothStrands = true } = options;
  const clean = String(dna || '').toUpperCase().replace(/[^ATCG]/g, '');
  const filter = String(grnaFilter || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  const targets = [];
  const totalLen = clean.length;

  const scanStrand = (seq, strand) => {
    const isRev = strand === '-';
    if (nuclease === 'cas12a') {
      // LbCas12a / Cpf1: PAM 5'-TTTV-3' (V = A/C/G) a montante de 20 nt de protospacer; corte escalonado (+18 / +23)
      for (let i = 0; i + 23 < seq.length; i++) {
        const pam = seq.slice(i, i + 4);
        if (!(pam[0] === 'T' && pam[1] === 'T' && pam[2] === 'T' && pam[3] !== 'T')) continue;
        const protospacer = seq.slice(i + 4, i + 24);
        if (filter && !protospacer.includes(filter)) continue;

        const gc = ((protospacer.match(/[GC]/g) || []).length / 20) * 100;
        // Em Cas12a a região Seed fica nos 6–8 nt proximais ao PAM (extremidade 5' do protospacer)
        const seedGc = ((protospacer.slice(0, 8).match(/[GC]/g) || []).length / 8) * 100;
        const hasPolyT = protospacer.includes('TTTT');
        let score = 100 - Math.abs(50 - gc) * 0.8;
        if (hasPolyT) score -= 20;
        if (seedGc < 25 || seedGc > 85) score -= 10;

        const fwdProtoStart = isRev ? totalLen - (i + 24) : i + 4;
        // Na fita '-', a fita alvo é a superior (+) e a não-alvo é a inferior (−): manter cutPos < cutPosBottom em ambas as fitas
        const fwdCutTop = isRev ? totalLen - (i + 27) : i + 22;
        const fwdCutBot = isRev ? totalLen - (i + 22) : i + 27;
        const clampedTop = Math.max(1, Math.min(totalLen - 2, fwdCutTop));
        const clampedBot = Math.max(clampedTop + 1, Math.min(totalLen - 1, fwdCutBot));
        targets.push({
          index: Math.max(0, fwdProtoStart),
          cutPos: clampedTop,
          cutPosBottom: clampedBot,
          protospacer,
          pam,
          pamType: 'TTTV',
          nuclease: 'cas12a',
          cutType: 'staggered',
          strand,
          gc: Math.round(gc),
          seedGc: Math.round(seedGc),
          hasPolyT,
          score: Math.max(5, Math.min(99, Math.round(score)))
        });
      }
      return;
    }

    // SpCas9: 20 nt protospacer + PAM 5'-NGG-3' (ou 5'-NAG-3'); corte cego 3 pb antes do PAM
    for (let i = 20; i + 2 < seq.length; i++) {
      const pam = seq.slice(i, i + 3);
      const isNgg = pam[1] === 'G' && pam[2] === 'G';
      const isNag = includeNag && pam[1] === 'A' && pam[2] === 'G';
      if (!isNgg && !isNag) continue;

      const protospacer = seq.slice(i - 20, i);
      if (filter && !protospacer.includes(filter)) continue;

      const gc = ((protospacer.match(/[GC]/g) || []).length / 20) * 100;
      const seedGc = ((protospacer.slice(-8).match(/[GC]/g) || []).length / 8) * 100;
      const hasPolyT = protospacer.includes('TTTT');
      let score = 100 - Math.abs(50 - gc) * 0.8;
      if (!isNgg) score -= 25;
      if (hasPolyT) score -= 20;
      if (seedGc < 25 || seedGc > 85) score -= 10;

      const fwdProtoStart = isRev ? totalLen - i : i - 20;
      const fwdCut = isRev ? totalLen - (i - 3) : i - 3;
      targets.push({
        index: Math.max(0, fwdProtoStart),
        cutPos: Math.max(1, Math.min(totalLen - 1, fwdCut)),
        protospacer,
        pam,
        pamType: isNgg ? 'NGG' : 'NAG',
        nuclease: 'cas9',
        cutType: 'blunt',
        strand,
        gc: Math.round(gc),
        seedGc: Math.round(seedGc),
        hasPolyT,
        score: Math.max(5, Math.min(99, Math.round(score)))
      });
    }
  };

  scanStrand(clean, '+');
  if (bothStrands) scanStrand(reverseComplementDna(clean), '-');
  return targets.sort((a, b) => b.score - a.score);
}

export function simulateCrisprRepair(dna, cutPos, mode, donor = '') {
  const clean = String(dna || '').toUpperCase().replace(/[^ATCG]/g, '');
  if (mode === 'hdr' && donor.trim()) {
    const cleanDonor = donor.toUpperCase().replace(/[^ATCG]/g, '');
    if (!cleanDonor.length) return clean;
    if (cleanDonor.length >= 10) {
      for (let armLen = 6; armLen >= 4; armLen--) {
        const leftArm = cleanDonor.slice(0, armLen);
        const rightArm = cleanDonor.slice(-armLen);
        const winStart = Math.max(0, cutPos - 28);
        const winEnd = Math.min(clean.length, cutPos + 28);
        const leftIdx = clean.indexOf(leftArm, winStart);
        const rightSearchFrom = Math.max(0, cutPos - 2);
        const rightIdx = clean.indexOf(rightArm, rightSearchFrom);
        if (leftIdx !== -1 && leftIdx <= cutPos + 2 && rightIdx !== -1 && rightIdx <= winEnd && leftIdx < rightIdx) {
          return clean.slice(0, leftIdx) + cleanDonor + clean.slice(rightIdx + armLen);
        }
      }
    }
    const start = Math.max(0, cutPos - Math.floor(cleanDonor.length / 2));
    return clean.slice(0, start) + cleanDonor + clean.slice(start + cleanDonor.length);
  }
  const bases = ['A', 'T', 'C', 'G'];
  if (Math.random() < 0.5 && clean.length > cutPos + 2) {
    return clean.slice(0, cutPos) + clean.slice(cutPos + 1);
  }
  const ins = bases[Math.floor(Math.random() * 4)];
  return clean.slice(0, cutPos) + ins + clean.slice(cutPos);
}

/**
 * Avalia se o template doador HDR preserva o sítio PAM (risco de re-clivagem pela Cas9/Cas12a após o reparo).
 */
export function checkHdrPamPreservation(editedDna, target) {
  if (!editedDna || !target || !target.pam) return { intact: false, note: '' };
  const clean = String(editedDna).toUpperCase().replace(/[^ATCG]/g, '');
  const isCas12a = target.nuclease === 'cas12a';
  const isRev = target.strand === '-';
  const pamLen = target.pam.length || (isCas12a ? 4 : 3);
  const expectedOnPlus = isRev ? reverseComplementDna(target.pam) : target.pam;
  let intact = false;
  if (Number.isFinite(target.index)) {
    const protoStart = Math.max(0, target.index);
    const protoEnd = protoStart + 20;
    const pamStart = isCas12a
      ? (isRev ? protoEnd : Math.max(0, protoStart - pamLen))
      : (isRev ? Math.max(0, protoStart - pamLen) : protoEnd);
    const slice = clean.slice(Math.max(0, pamStart - 1), Math.min(clean.length, pamStart + pamLen + 1));
    intact = slice.includes(expectedOnPlus);
  } else {
    intact = clean.includes(expectedOnPlus);
  }
  return {
    intact,
    note: intact
      ? `⚠ Alerta HDR: o motivo PAM (${target.pam}${isRev ? ` / ${expectedOnPlus} na fita +` : ''}) segue intacto no locus editado — recomenda-se introduzir mutação silenciosa no PAM para evitar re-clivagem pela ${isCas12a ? 'Cas12a' : 'SpCas9'}.`
      : `✓ PAM (${target.pam}) interrompido no locus HDR — reduz risco de re-clivagem após o reparo.`
  };
}

// ─── Genética Mendeliana ─────────────────────────────────────────────────────

function sortAlleles(a, b) {
  if (a === a.toUpperCase() && b === b.toLowerCase()) return -1;
  if (a === a.toLowerCase() && b === b.toUpperCase()) return 1;
  return a.localeCompare(b);
}

export function computePunnett(p1, p2) {
  const s1 = typeof p1 === 'string' && p1.length >= 2 ? p1 : 'Aa';
  const s2 = typeof p2 === 'string' && p2.length >= 2 ? p2 : 'Aa';
  const g1 = [s1[0], s1[1]];
  const g2 = [s2[0], s2[1]];
  const cells = [];
  const counts = {};
  for (const a of g1) {
    for (const b of g2) {
      const geno = [a, b].sort(sortAlleles).join('');
      cells.push(geno);
      counts[geno] = (counts[geno] || 0) + 1;
    }
  }
  return { g1, g2, cells, counts };
}

function getDihybridGametes(geno) {
  const s = typeof geno === 'string' && geno.length >= 4 ? geno : 'AaBb';
  const a = [s[0], s[1]];
  const b = [s[2], s[3]];
  const out = [];
  for (const x of a) for (const y of b) out.push(x + y);
  return out;
}

export function computeDihybrid(p1, p2) {
  const g1 = getDihybridGametes(p1);
  const g2 = getDihybridGametes(p2);
  const cells = [];
  const counts = {};
  const phenoCounts = { 'A_B_': 0, 'A_bb': 0, 'aaB_': 0, 'aabb': 0 };

  for (const gam1 of g1) {
    for (const gam2 of g2) {
      const pairA = [gam1[0], gam2[0]].sort(sortAlleles).join('');
      const pairB = [gam1[1], gam2[1]].sort(sortAlleles).join('');
      const full = pairA + pairB;
      cells.push(full);
      counts[full] = (counts[full] || 0) + 1;
      const domA = pairA.includes('A');
      const domB = pairB.includes('B');
      const pk = `${domA ? 'A_' : 'aa'}${domB ? 'B_' : 'bb'}`;
      phenoCounts[pk]++;
    }
  }
  return { g1, g2, cells, counts, phenoCounts };
}

export const EPISTASIS_SCENARIOS = {
  recessive: {
    name: 'Epistasia Recessiva (9:3:4)',
    desc: 'Homozigose recessiva (aa) mascara o locus B — ex.: pelagem de labradores (B=preto, b=marrom, aa=dourado).',
    classify: (domA, domB) => (!domA ? 'Epistático (aa)' : domB ? 'Dominante A_B_' : 'Recessivo B (A_bb)')
  },
  dominant: {
    name: 'Epistasia Dominante (12:3:1)',
    desc: 'Alelo dominante A_ mascara a expressão do locus B — ex.: cor de abóboras.',
    classify: (domA, domB) => (domA ? 'Epistático (A_)' : domB ? 'Recessivo A + Dom B' : 'Duplo Recessivo (aabb)')
  },
  dup_recessive: {
    name: 'Epistasia Dupla Recessiva (9:7)',
    desc: 'Ambos os loci precisam de ao menos um alelo dominante (A_B_) para produzir o fenótipo funcional.',
    classify: (domA, domB) => (domA && domB ? 'Funcional (A_B_)' : 'Sem Produto (aa ou bb)')
  },
  dup_dominant: {
    name: 'Epistasia Dupla Dominante (15:1)',
    desc: 'Basta um alelo dominante em qualquer um dos dois loci (A_ ou B_) para gerar o fenótipo.',
    classify: (domA, domB) => (domA || domB ? 'Dominante (A_ ou B_)' : 'Duplo Recessivo (aabb)')
  }
};

export function computeEpistasis(scenarioKey = 'recessive') {
  const sc = EPISTASIS_SCENARIOS[scenarioKey] || EPISTASIS_SCENARIOS.recessive;
  const base = computeDihybrid('AaBb', 'AaBb');
  const phenos = {};
  const labeledCells = base.cells.map((g) => {
    const domA = g.slice(0, 2).includes('A');
    const domB = g.slice(2, 4).includes('B');
    const label = sc.classify(domA, domB);
    phenos[label] = (phenos[label] || 0) + 1;
    return { geno: g, label };
  });
  return { ...base, scenario: sc, labeledCells, phenos };
}

const ABO_GAMETES = {
  IAIA: ['IA', 'IA'],
  IAi: ['IA', 'i'],
  IBIB: ['IB', 'IB'],
  IBi: ['IB', 'i'],
  IAIB: ['IA', 'IB'],
  ii: ['i', 'i']
};

function aboPhenotype(g) {
  if (g === 'IAIB') return 'AB';
  if (g.includes('IA')) return 'A';
  if (g.includes('IB')) return 'B';
  return 'O';
}

export function computeAbo(p1Key, p2Key) {
  const g1 = ABO_GAMETES[p1Key] || ['IA', 'i'];
  const g2 = ABO_GAMETES[p2Key] || ['IB', 'i'];
  const phenos = { A: 0, B: 0, AB: 0, O: 0 };
  const cells = [];
  for (const a of g1) {
    for (const b of g2) {
      const order = { IA: 1, IB: 2, i: 3 };
      const geno = [a, b].sort((x, y) => order[x] - order[y]).join('');
      const ph = aboPhenotype(geno);
      cells.push({ geno, ph });
      phenos[ph]++;
    }
  }
  return { g1, g2, cells, phenos };
}

/**
 * Ligação Gênica & Crossing-over (fração de recombinação r ∈ [0, 0.5] / centiMorgans cM).
 */
export function computeLinkage(rVal = 0.2, phase = 'coupling', cross = 'testcross') {
  const r = Math.max(0, Math.min(0.5, Number(rVal)));
  const cm = Number((r * 100).toFixed(1));
  const pPar = (1 - r) / 2;
  const pRec = r / 2;
  const gametes = phase === 'repulsion'
    ? [
        { g: 'AB', freq: pRec, type: 'Recombinante' },
        { g: 'Ab', freq: pPar, type: 'Parental' },
        { g: 'aB', freq: pPar, type: 'Parental' },
        { g: 'ab', freq: pRec, type: 'Recombinante' }
      ]
    : [
        { g: 'AB', freq: pPar, type: 'Parental' },
        { g: 'Ab', freq: pRec, type: 'Recombinante' },
        { g: 'aB', freq: pRec, type: 'Recombinante' },
        { g: 'ab', freq: pPar, type: 'Parental' }
      ];

  const phenoFreqs = { 'A_B_': 0, 'A_bb': 0, 'aaB_': 0, 'aabb': 0 };
  const cells = [];

  if (cross === 'testcross') {
    gametes.forEach((gm) => {
      const pairA = [gm.g[0], 'a'].sort(sortAlleles).join('');
      const pairB = [gm.g[1], 'b'].sort(sortAlleles).join('');
      const pk = `${pairA.includes('A') ? 'A_' : 'aa'}${pairB.includes('B') ? 'B_' : 'bb'}`;
      phenoFreqs[pk] += gm.freq;
      cells.push({ geno: pairA + pairB, pct: Number((gm.freq * 100).toFixed(1)), type: gm.type, pk });
    });
  } else {
    gametes.forEach((g1) => {
      gametes.forEach((g2) => {
        const pairA = [g1.g[0], g2.g[0]].sort(sortAlleles).join('');
        const pairB = [g1.g[1], g2.g[1]].sort(sortAlleles).join('');
        const pk = `${pairA.includes('A') ? 'A_' : 'aa'}${pairB.includes('B') ? 'B_' : 'bb'}`;
        const prob = g1.freq * g2.freq;
        phenoFreqs[pk] += prob;
        cells.push({ geno: pairA + pairB, pct: Number((prob * 100).toFixed(1)), pk });
      });
    });
  }

  const rSafe = Math.min(0.495, r);
  const haldaneCm = r >= 0.495 ? Infinity : Number((-50 * Math.log(1 - 2 * rSafe)).toFixed(1));
  const kosambiCm = r >= 0.495 ? Infinity : Number((25 * Math.log((1 + 2 * rSafe) / (1 - 2 * rSafe))).toFixed(1));

  return { r, cm, recombPct: cm, haldaneCm, kosambiCm, phase, cross, gametes, cells, phenoFreqs };
}

/**
 * Mapeamento de 3 Pontos (A–B–C): calcula distâncias d(A–B), d(B–C), Coeficiente de Coincidência (c) e Interferência (I = 1 - c).
 */
export function computeThreePointCross({ nPar = 760, nSco1 = 110, nSco2 = 120, nDco = 10 } = {}) {
  const p = Math.max(0, Number(nPar) || 0);
  const s1 = Math.max(0, Number(nSco1) || 0);
  const s2 = Math.max(0, Number(nSco2) || 0);
  const dco = Math.max(0, Number(nDco) || 0);
  const rawTotal = p + s1 + s2 + dco;
  if (rawTotal <= 0) {
    return {
      valid: false,
      total: 0,
      dAB: 0,
      dBC: 0,
      haldaneAB: 0,
      kosambiAB: 0,
      haldaneBC: 0,
      kosambiBC: 0,
      expDco: 0,
      coc: 0,
      interference: 0
    };
  }
  const rAB = (s1 + dco) / rawTotal;
  const rBC = (s2 + dco) / rawTotal;
  const expDco = rAB * rBC * rawTotal;
  const coc = expDco > 0 ? dco / expDco : 0;
  const interference = 1 - coc;
  const mapFn = (r) => {
    const rSafe = Math.min(0.495, Math.max(0, r));
    return {
      haldane: r >= 0.495 ? Infinity : Number((-50 * Math.log(1 - 2 * rSafe)).toFixed(1)),
      kosambi: r >= 0.495 ? Infinity : Number((25 * Math.log((1 + 2 * rSafe) / (1 - 2 * rSafe))).toFixed(1))
    };
  };
  const mAB = mapFn(rAB);
  const mBC = mapFn(rBC);
  return {
    valid: true,
    total: rawTotal,
    dAB: Number((rAB * 100).toFixed(1)),
    dBC: Number((rBC * 100).toFixed(1)),
    haldaneAB: mAB.haldane,
    kosambiAB: mAB.kosambi,
    haldaneBC: mBC.haldane,
    kosambiBC: mBC.kosambi,
    expDco: Number(expDco.toFixed(1)),
    coc: Number(coc.toFixed(2)),
    interference: Number(interference.toFixed(2))
  };
}

// ─── Genética Populacional ───────────────────────────────────────────────────

function erfcApprox(x) {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * z);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return poly * Math.exp(-z * z);
}

export function computeHweExactP(obsAA, obsAa, obsaa) {
  const nAA = Math.max(0, Math.round(Number(obsAA) || 0));
  const nAa = Math.max(0, Math.round(Number(obsAa) || 0));
  const naa = Math.max(0, Math.round(Number(obsaa) || 0));
  const obsHomRare = Math.min(nAA, naa);
  const obsHomCommon = Math.max(nAA, naa);
  const rareCopies = 2 * obsHomRare + nAa;
  const n = nAA + nAa + naa;
  if (n === 0 || rareCopies === 0 || rareCopies === 2 * n) return 1;
  const probs = new Float64Array(rareCopies + 1);
  let mid = Math.floor((rareCopies * (2 * n - rareCopies)) / (2 * n));
  if ((rareCopies & 1) !== (mid & 1)) mid += 1;
  probs[mid] = 1.0;
  let sum = 1.0;
  let currHomRare = (rareCopies - mid) / 2;
  let currHomCommon = n - mid - currHomRare;
  for (let h = mid; h > 1; h -= 2) {
    probs[h - 2] = probs[h] * h * (h - 1) / (4 * (currHomRare + 1) * (currHomCommon + 1));
    sum += probs[h - 2];
    currHomRare += 1;
    currHomCommon += 1;
  }
  currHomRare = (rareCopies - mid) / 2;
  currHomCommon = n - mid - currHomRare;
  for (let h = mid; h <= rareCopies - 2; h += 2) {
    probs[h + 2] = probs[h] * 4 * currHomRare * currHomCommon / ((h + 2) * (h + 1));
    sum += probs[h + 2];
    currHomRare -= 1;
    currHomCommon -= 1;
  }
  const target = probs[nAa];
  let pExact = 0;
  for (let h = rareCopies & 1; h <= rareCopies; h += 2) {
    if (probs[h] <= target + 1e-12) pExact += probs[h];
  }
  return Number(Math.min(1, pExact / sum).toFixed(4));
}

export function computeHardyWeinberg(pVal, totalN, obsAA, obsAa, obaa, { useSampleMle = false, estimatedFromSample = false, forceTotalN = false } = {}) {
  const obsTotal = Math.max(0, Number(obsAA) + Number(obsAa) + Number(obaa));
  const pHat = obsTotal > 0 ? (2 * Number(obsAA) + Number(obsAa)) / (2 * obsTotal) : Number(pVal);
  const pRaw = Math.max(0, Math.min(1, useSampleMle && obsTotal > 0 ? pHat : Number(pVal)));
  const p = Number(pRaw.toFixed(4));
  const q = Number((1 - p).toFixed(4));
  const nRef = forceTotalN ? Math.max(1, Number(totalN) || 1) : (obsTotal > 0 ? obsTotal : Math.max(1, Number(totalN) || 1));
  const expAA = p * p * nRef;
  const expAa = 2 * p * q * nRef;
  const expaa = q * q * nRef;
  const term = (obs, exp) => (exp > 0 ? Math.pow(obs - exp, 2) / exp : (Number(obs) > 0 ? Infinity : 0));
  const chi2Raw = term(obsAA, expAA) + term(obsAa, expAa) + term(obaa, expaa);
  const monomorphic = p === 0 || p === 1;
  const df = monomorphic ? 0 : ((useSampleMle || estimatedFromSample) ? 1 : 2);
  const chi2Critical = df === 0 ? 0 : (df === 1 ? 3.841 : 5.991);
  const chi2 = Number.isFinite(chi2Raw) ? Number(chi2Raw.toFixed(3)) : Infinity;
  const pValue = !Number.isFinite(chi2)
    ? 0
    : (df === 0 ? (chi2 === 0 ? 1 : 0) : (df === 1 ? Number(erfcApprox(Math.sqrt(chi2 / 2)).toFixed(4)) : Number(Math.exp(-chi2 / 2).toFixed(4))));
  const exactP = computeHweExactP(obsAA, obsAa, obaa);
  const lowExpectedCount = Math.min(expAA, expAa, expaa) < 5;
  const hExp = 2 * p * q;
  const hObs = obsTotal > 0 ? Number(obsAa) / obsTotal : hExp;
  const fIs = hExp > 1e-9 ? Number((1 - hObs / hExp).toFixed(3)) : 0;
  return {
    p: Number(p.toFixed(3)),
    q: Number(q.toFixed(3)),
    pHat: Number(pHat.toFixed(3)),
    p2: Number((p * p).toFixed(3)),
    pq2: Number((2 * p * q).toFixed(3)),
    q2: Number((q * q).toFixed(3)),
    expAA: Number(expAA.toFixed(1)),
    expAa: Number(expAa.toFixed(1)),
    exactP,
    lowExpectedCount,
    expaa: Number(expaa.toFixed(1)),
    chi2,
    df,
    chi2Critical,
    pValue,
    fIs,
    inEquilibrium: Number.isFinite(chi2) && (df === 0 ? chi2 === 0 : chi2 < chi2Critical)
  };
}

/**
 * Melhoramento Genético Quantitativo — Equação do Melhorista (R = h² · S).
 */
export function computeBreedingResponse({ vA = 40, vD = 15, vE = 45, selectionDiff = 12, mean0 = 100, generations = 10 } = {}) {
  const va = Math.max(0, Number(vA));
  const vd = Math.max(0, Number(vD));
  const ve = Math.max(0, Number(vE));
  const vP = Math.max(0.0001, va + vd + ve);
  const h2 = va / vP; // Herdabilidade sentido restrito
  const H2 = (va + vd) / vP; // Herdabilidade sentido amplo
  const S = Number(selectionDiff);
  const R = h2 * S;
  const trajectory = [];
  for (let g = 0; g <= generations; g++) {
    trajectory.push(Number((Number(mean0) + g * R).toFixed(2)));
  }
  return {
    vP: Number(vP.toFixed(2)),
    h2: Number(h2.toFixed(3)),
    H2: Number(H2.toFixed(3)),
    S: Number(S.toFixed(2)),
    R: Number(R.toFixed(2)),
    finalMean: trajectory[trajectory.length - 1],
    trajectory
  };
}

function nextDeterministicP(p, fitness, migration = 0, pMigrant = 0.5, inbreedingF = 0) {
  const q = 1 - p;
  const f = Math.max(0, Math.min(1, Number(inbreedingF || 0)));
  const m = Math.max(0, Math.min(0.5, Number(migration || 0)));
  const fAA = p * p * (1 - f) + p * f;
  const fAa = 2 * p * q * (1 - f);
  const faa = q * q * (1 - f) + q * f;
  const wBar = fAA * fitness.wAA + fAa * fitness.wAa + faa * fitness.waa;
  const pSel = wBar > 0 ? (fAA * fitness.wAA + 0.5 * fAa * fitness.wAa) / wBar : p;
  const pNext = (1 - m) * pSel + m * pMigrant;
  return Math.max(0, Math.min(1, pNext));
}

export function computeDeterministicTrajectory(p0, generations = 50, { fitness = { wAA: 1, wAa: 1, waa: 1 }, migration = 0, pMigrant = 0.5, inbreedingF = 0 } = {}) {
  const series = [Number(p0.toFixed(3))];
  let p = p0;
  for (let g = 1; g <= generations; g++) {
    p = nextDeterministicP(p, fitness, migration, pMigrant, inbreedingF);
    series.push(Number(p.toFixed(3)));
  }
  return series;
}

export function simulateDriftAndSelection(p0, ne, generations = 50, fitness = { wAA: 1, wAa: 1, waa: 1 }, replicates = 5, options = {}) {
  const { migration = 0, pMigrant = 0.5, inbreedingF = 0, bottleneck = false } = options;
  const runs = [];
  for (let r = 0; r < replicates; r++) {
    const series = [p0];
    let p = p0;
    for (let g = 1; g <= generations; g++) {
      const pSel = nextDeterministicP(p, fitness, migration, pMigrant, inbreedingF);
      const effNe = bottleneck && g >= 15 && g <= 22 ? Math.min(ne, 10) : ne;
      const nDip = Math.max(5, Math.round(effNe));
      const f = Math.max(0, Math.min(1, Number(inbreedingF || 0)));
      const qSel = 1 - pSel;
      // Amostragem multinomial diploide reproduz variância de deriva N_e / (1 + F)
      const gAA = pSel * pSel * (1 - f) + pSel * f;
      const gAa = 2 * pSel * qSel * (1 - f);
      let countA = 0;
      for (let i = 0; i < nDip; i++) {
        const rDraw = Math.random();
        if (rDraw < gAA) countA += 2;
        else if (rDraw < gAA + gAa) countA += 1;
      }
      p = countA / (2 * nDip);
      series.push(Number(p.toFixed(3)));
    }
    runs.push(series);
  }
  return runs;
}
