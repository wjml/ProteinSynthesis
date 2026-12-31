/**
 * assets/js/beta/protein_structure_engine.js
 * Motor bioquímico puro (zero DOM) para os 4 níveis estruturais das proteínas:
 * - 1ª Primária: sequência N→C, ligação peptídica (ω≈180° trans, ~40% caráter duplo C=N)
 * - 2ª Secundária: propensão Chou-Fasman (α-Hélice i→i+4, Folha-β, Volta-β Pro/Gly)
 * - 3ª Terciária: efeito hidrofóbico (KD), Cys–S–S–Cys, pontes salinas pH-dependentes & desnaturação (Anfinsen)
 * - 4ª Quaternária: subunidades oligoméricas (HbA α₂β₂ solúvel vs HbS polímero, Insulina A+B, Colágeno)
 */

import { CODON_TABLE, computeNetCharge } from '../shared/bioinformatics.js';

export const CHOU_FASMAN = {
  A: { a: 1.42, b: 0.83, t: 0.66 },
  R: { a: 0.98, b: 0.93, t: 0.95 },
  N: { a: 0.67, b: 0.89, t: 1.56 },
  D: { a: 1.01, b: 0.54, t: 1.46 },
  C: { a: 0.70, b: 1.19, t: 1.19 },
  Q: { a: 1.11, b: 1.10, t: 0.98 },
  E: { a: 1.51, b: 0.37, t: 0.74 },
  G: { a: 0.57, b: 0.75, t: 1.56 },
  H: { a: 1.00, b: 0.87, t: 0.95 },
  I: { a: 1.08, b: 1.60, t: 0.47 },
  L: { a: 1.21, b: 1.30, t: 0.59 },
  K: { a: 1.16, b: 0.74, t: 1.01 },
  M: { a: 1.45, b: 1.05, t: 0.60 },
  F: { a: 1.13, b: 1.38, t: 0.60 },
  P: { a: 0.57, b: 0.55, t: 1.52 },
  S: { a: 0.77, b: 0.75, t: 1.43 },
  T: { a: 0.83, b: 1.19, t: 0.96 },
  W: { a: 1.08, b: 1.37, t: 0.96 },
  Y: { a: 0.69, b: 1.47, t: 1.14 },
  V: { a: 1.06, b: 1.70, t: 0.50 }
};

const AA_LOOKUP = (() => {
  const map = {};
  for (const info of Object.values(CODON_TABLE)) {
    if (info.aa && info.aa !== '*' && !map[info.aa]) {
      map[info.aa] = { aa: info.aa, abbr: info.abbr, name: info.name, type: info.type, mw: info.mw, kd: info.kd };
    }
  }
  return map;
})();

export function normalizeResidues(input) {
  if (Array.isArray(input)) {
    return input
      .filter(r => r && r.aa && r.aa !== '*')
      .map((r, i) => ({
        ...(AA_LOOKUP[r.aa] || { aa: r.aa, abbr: r.abbr || r.aa, name: r.name || r.aa, type: r.type || 'Apolar', mw: r.mw || 110, kd: r.kd ?? 0 }),
        ...r,
        position: i + 1
      }));
  }
  const str = String(input || '').toUpperCase().replace(/[^ACDEFGHIKLMNPQRSTVWY]/g, '');
  return str.split('').map((aa, i) => ({
    ...(AA_LOOKUP[aa] || { aa, abbr: aa, name: aa, type: 'Apolar', mw: 110, kd: 0 }),
    position: i + 1
  }));
}

export const PROTEIN_STRUCTURE_PRESETS = {
  hemoglobin: {
    id: 'hemoglobin',
    label: 'Hemoglobina β (Segmento N-terminal HbA)',
    seq: 'MVHLTPEEKSAVTALWGKVNVD',
    mutantSeq: 'MVHLTPVEKSAVTALWGKVNVD',
    quaternaryTitle: 'Tetrâmero α₂β₂ + 4 Grupos Heme (Fe²⁺)',
    quaternaryDesc: 'Quatro subunidades globulares acopladas por interações hidrofóbicas e salinas (ligação cooperativa alostérica de O₂ T↔R).'
  },
  insulin: {
    id: 'insulin',
    label: 'Insulina Humana (Cadeia A · Cisteínas S–S)',
    seq: 'GIVEQCCTSICSLYQLENYCN',
    quaternaryTitle: 'Heterodímero A + B unido por 2 Pontes Dissulfeto Intercadeia',
    quaternaryDesc: 'Cadeia A (21 aa) e Cadeia B (30 aa) ligadas covalentemente por CysA7–CysB7 e CysA20–CysB19 (além de CysA6–CysA11 intracadeia).'
  },
  collagen: {
    id: 'collagen',
    label: 'Colágeno Tipo I (Repetição Gly–X–Y)',
    seq: 'GPPGPPGPAGPPGPRGPPGAS',
    quaternaryTitle: 'Tripla-Hélice Fibrosa Dextrogira (3 cadeias α)',
    quaternaryDesc: 'Três cadeias levogiras superenroladas à direita; Glicina (menor R = –H) ocupa o eixo central e hidroxiprolina estabiliza pontes H (requer Vitamina C).'
  }
};

/**
 * Prediz estrutura secundária local usando propensões médias de Chou-Fasman (1978).
 */
export function predictSecondaryStructure(input) {
  const residues = normalizeResidues(input);
  const n = residues.length;
  if (!n) {
    return { items: [], counts: { alpha: 0, beta: 0, turn: 0, coil: 0 }, pctAlpha: 0, pctBeta: 0, pctTurnCoil: 0, meanPa: 0, meanPb: 0 };
  }

  let sumPa = 0;
  let sumPb = 0;
  const items = [];
  const counts = { alpha: 0, beta: 0, turn: 0, coil: 0 };

  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - 2);
    const end = Math.min(n, i + 3);
    const slice = residues.slice(start, end);
    const len = slice.length || 1;
    const pA = slice.reduce((acc, r) => acc + (CHOU_FASMAN[r.aa]?.a || 1.0), 0) / len;
    const pB = slice.reduce((acc, r) => acc + (CHOU_FASMAN[r.aa]?.b || 1.0), 0) / len;
    const pT = slice.reduce((acc, r) => acc + (CHOU_FASMAN[r.aa]?.t || 1.0), 0) / len;
    const aa = residues[i].aa;
    const own = CHOU_FASMAN[aa] || { a: 1.0, b: 1.0, t: 1.0 };
    sumPa += own.a;
    sumPb += own.b;

    const hasTurnNucleator = slice.some(r => r.aa === 'P' || r.aa === 'G' || r.aa === 'N' || r.aa === 'D' || r.aa === 'S');
    let state = 'coil';
    if (aa === 'P') {
      // Prolina interrompe α-hélice interna e favorece voltas-β
      state = pT >= 1.02 ? 'turn' : 'coil';
    } else if (pT >= 1.18 && hasTurnNucleator) {
      state = 'turn';
    } else if (pA >= 1.03 && pA >= pB) {
      state = 'alpha';
    } else if (pB >= 1.05 && pB > pA) {
      state = 'beta';
    }
    counts[state] += 1;
    items.push({
      ...residues[i],
      ss: state,
      pA: Number(pA.toFixed(2)),
      pB: Number(pB.toFixed(2)),
      pT: Number(pT.toFixed(2))
    });
  }

  // Evita hélices/folhas isoladas de 1 resíduo sem nucleação mínima
  if (n >= 4) {
    for (let i = 0; i < n; i++) {
      const s = items[i].ss;
      if ((s === 'alpha' || s === 'beta') && items[i - 1]?.ss !== s && items[i + 1]?.ss !== s) {
        counts[s] -= 1;
        counts.coil += 1;
        items[i].ss = 'coil';
      }
    }
  }

  const pctAlpha = Math.round((counts.alpha / n) * 100);
  const pctBeta = Math.min(100 - pctAlpha, Math.round((counts.beta / n) * 100));
  const pctTurnCoil = Math.max(0, 100 - pctAlpha - pctBeta);

  return {
    items,
    counts,
    pctAlpha,
    pctBeta,
    pctTurnCoil,
    meanPa: Number((sumPa / n).toFixed(2)),
    meanPb: Number((sumPb / n).toFixed(2))
  };
}

/**
 * Analisa forças estabilizadoras da 3ª ordem e o impacto de agentes desnaturantes (Princípio de Anfinsen).
 */
export function analyzeTertiaryForces(input, { tempC = 37, pH = 7.4, hasDtt = false, hasUrea = false, presetKey = '', irreversibleMisfold = false } = {}) {
  const residues = normalizeResidues(input);
  const n = residues.length;
  if (n === 0) {
    return {
      n: 0, tempC, pH, hasDtt, hasUrea,
      disulfidePairs: [], interchainCysCount: 0, saltBridges: [], potentialSaltCount: 0,
      hydroCoreCount: 0, hBondCount: 0, ssIntact: false,
      secondaryIntactPct: 0, foldedPct: 0, statusLabel: 'Sem resíduos para dobrar'
    };
  }
  const aaStr = residues.map(r => r.aa).join('');
  const isInsulinA = presetKey === 'insulin' || aaStr.startsWith('GIVEQCCTSIC');
  const cysPositions = [];
  const acidPositions = [];
  const basePositions = [];
  const physAcidPositions = [];
  const physBasePositions = [];
  const hydroCorePositions = [];
  const hBondPositions = [];

  residues.forEach((r, idx) => {
    if (r.aa === 'C') cysPositions.push(idx);
    if (r.aa === 'D' || r.aa === 'E') {
      physAcidPositions.push(idx);
      if (pH >= 3.8) acidPositions.push(idx);
    }
    if (r.aa === 'K' || r.aa === 'R' || r.aa === 'H') {
      if (r.aa === 'K' || r.aa === 'R') physBasePositions.push(idx);
      if ((r.aa === 'K' && pH <= 10.6) || (r.aa === 'R' && pH <= 12.5) || (r.aa === 'H' && pH <= 6.5)) basePositions.push(idx);
    }
    if (r.kd >= 1.5) hydroCorePositions.push(idx);
    if (r.aa === 'S' || r.aa === 'T' || r.aa === 'N' || r.aa === 'Q' || r.aa === 'Y' || r.aa === 'W') hBondPositions.push(idx);
  });

  // Pareamento Cys–S–S–Cys: Insulina A possui apenas 1 ponte intracadeia (CysA6–CysA11); A7 e A20 são intercadeia (A+B)
  const disulfidePairs = [];
  let interchainCysCount = 0;
  if (isInsulinA && cysPositions.includes(5) && cysPositions.includes(10)) {
    disulfidePairs.push([5, 10]);
    interchainCysCount = cysPositions.filter(p => p !== 5 && p !== 10).length;
  } else {
    const usedCys = new Set();
    for (let i = 0; i < cysPositions.length; i++) {
      if (usedCys.has(i)) continue;
      for (let j = i + 1; j < cysPositions.length; j++) {
        if (usedCys.has(j)) continue;
        if (cysPositions[j] - cysPositions[i] >= 3) {
          usedCys.add(i);
          usedCys.add(j);
          disulfidePairs.push([cysPositions[i], cysPositions[j]]);
          break;
        }
      }
    }
  }

  // Pareamento iônico (ponte salina) entre Asp⁻/Glu⁻ e Lys⁺/Arg⁺ (exige distância sequencial |i-j| >= 2)
  const saltBridges = [];
  const usedBase = new Set();
  for (const aIdx of acidPositions) {
    const bIdx = basePositions.find(b => !usedBase.has(b) && Math.abs(aIdx - b) >= 2);
    if (bIdx !== undefined) {
      usedBase.add(bIdx);
      saltBridges.push([aIdx, bIdx]);
    }
  }
  let potentialSaltCount = 0;
  const usedPhysBase = new Set();
  for (const aIdx of physAcidPositions) {
    const bIdx = physBasePositions.find(b => !usedPhysBase.has(b) && Math.abs(aIdx - b) >= 2);
    if (bIdx !== undefined) {
      usedPhysBase.add(bIdx);
      potentialSaltCount++;
    }
  }

  // Modulação física da estabilidade nativa sob Calor / pH / β-ME (DTT) / Ureia 8 M
  const tempStress = tempC <= 45 ? 0 : Math.min(1, (tempC - 45) / 42);
  const phDist = Math.abs(pH - 7.4);
  const phStress = phDist <= 2.1 ? 0 : Math.min(1, (phDist - 2.1) / 3.2);
  const ureaStress = hasUrea ? 0.92 : 0;
  const ssIntact = disulfidePairs.length > 0 && !hasDtt;
  // Pontes dissulfeto covalentes resistem parcialmente ao calor/pH moderado até que DTT as reduza
  const covalentAnchor = ssIntact ? Math.min(0.24, disulfidePairs.length * 0.14) : 0;

  const nonCovStress = Math.min(1, Math.max(tempStress, phStress, ureaStress));
  const secondaryIntactPct = Math.max(0, Math.round((1 - Math.min(1, nonCovStress * 1.05)) * 100));
  const tertiaryRaw = Math.max(0, 1 - nonCovStress * (1 - covalentAnchor) - (hasDtt && disulfidePairs.length > 0 ? 0.12 : 0));
  let foldedPct = Math.round(Math.max(0, Math.min(1, tertiaryRaw)) * 100);
  if (irreversibleMisfold) foldedPct = Math.min(foldedPct, 46);
  const chargeAtPh = computeNetCharge(residues, pH);
  const gravy = n ? Number((residues.reduce((s, r) => s + r.kd, 0) / n).toFixed(2)) : 0;

  const reasons = [];
  if (irreversibleMisfold) reasons.push('Enovelamento incompleto pós-DTT (insulina madura sem peptídeo C forma pontes S–S incorretas)');
  if (tempC >= 60) reasons.push(`Calor (${tempC} °C) agita e rompe pontes H e núcleo hidrofóbico`);
  if (phStress > 0.15) reasons.push(`pH ${pH.toFixed(1)} altera ionização (carga ${chargeAtPh >= 0 ? '+' : ''}${chargeAtPh}) e rompe pontes salinas`);
  if (hasDtt) {
    const thiolCount = disulfidePairs.length * 2;
    reasons.push(disulfidePairs.length
      ? `β-ME/DTT reduz Cys–S–S–Cys → ${thiolCount} Cys–SH`
      : 'β-ME/DTT ativo (sem Cys–S–S–Cys intracadeia pareadas)');
  }
  if (hasUrea) reasons.push('Ureia 8 M desfaz a camada de solvatação apolar (caotrópico)');

  return {
    residueCount: n,
    gravy,
    chargeAtPh,
    hydroCorePositions,
    hBondPositions,
    disulfidePairs,
    interchainCysCount,
    freeCysCount: Math.max(0, cysPositions.length - disulfidePairs.length * 2),
    saltBridges,
    potentialSaltCount,
    saltIntact: phStress < 0.4 && tempStress < 0.7 && !hasUrea,
    ssIntact,
    secondaryIntactPct,
    foldedPct,
    primaryIntact: true, // Invariante: ligações peptídicas covalentes N–C(=O) NÃO se rompem por desnaturação física
    statusSummary: reasons.length
      ? `${reasons.join(' · ')} — Estrutura 1ª (ligações peptídicas) permanece 100% INTACTA.`
      : 'Condição fisiológica nativa (37 °C · pH 7,4): núcleo hidrofóbico, pontes salinas, pontes H e eventuais pontes S–S estabilizam o glóbulo.'
  };
}

/**
 * Resolve o modelo polipeptídico ativo para o Estúdio Estrutural e Dogma Central.
 */
export function resolveStructureModel(presetKey, analysis, {
  forceSickleVariant = false,
  title = '',
  activeRef = null,
  wildAnalysis = null
} = {}) {
  if (presetKey !== 'workbench' && PROTEIN_STRUCTURE_PRESETS[presetKey]) {
    const p = PROTEIN_STRUCTURE_PRESETS[presetKey];
    const useMut = presetKey === 'hemoglobin' && forceSickleVariant;
    const seq = useMut ? p.mutantSeq : p.seq;
    return {
      key: presetKey,
      quaternaryKind: presetKey === 'hemoglobin' ? (useMut ? 'hbs' : 'hba') : presetKey,
      label: useMut ? 'Hemoglobina S (HbS · Glu6Val Mutante)' : p.label,
      residues: normalizeResidues(seq),
      isSickleMode: useMut,
      isHemoglobinLike: presetKey === 'hemoglobin',
      quaternaryTitle: useMut ? 'Polimerização Fibrosa da HbS (Desoxi-HbS)' : p.quaternaryTitle,
      quaternaryDesc: useMut
        ? 'Val6 hidrofóbica na cadeia β (Glu6Val madura = p.Glu7Val HGVS c.20A>T) acopla no bolso Phe85/Leu88 da subunidade β vizinha (contato β–β).'
        : `${p.quaternaryDesc}${presetKey === 'hemoglobin' ? ' Nota: Glu6 na β-globina madura equivale à posição 7 (p.Glu7Val) com Met1 inicial.' : ''}`
    };
  }

  const activeProt = analysis?.protein?.filter(r => r && r.aa !== '*') || [];
  const aaStr = activeProt.map(r => r.aa).join('');
  const refTitle = String(title || activeRef?.title || analysis?.header || '').trim();
  const isHbRef = activeRef?.id === 'sickle' || activeRef?.gene === 'HBB' && !/talassemia/i.test(refTitle);
  const isHbS = forceSickleVariant || (/^MVHLTPVE/.test(aaStr) || /^VHLTPVE/.test(aaStr));
  const isHbA = !isHbS && (/^MVHLTPEE/.test(aaStr) || /^VHLTPEE/.test(aaStr) || (isHbRef && aaStr.startsWith('MVH')));

  const wildLen = wildAnalysis?.protein?.filter(r => r && r.aa !== '*')?.length || 0;
  const hasStop = Boolean((analysis?.codons || []).some(c => c.abbr === 'STOP'));
  const isTruncated = activeProt.length >= 2 && (
    activeRef?.id === 'thalassemia' ||
    /talassemia|nonsense/i.test(refTitle) ||
    (wildLen > 0 && activeProt.length < wildLen - 1 && !isHbS) ||
    (hasStop && activeProt.length <= 6 && !isHbA && !isHbS)
  );
  const isCftr = activeRef?.id === 'cftr' || activeRef?.gene === 'CFTR' || /CFTR|Fibrose/i.test(refTitle);

  let quaternaryKind = 'monomer';
  let quaternaryTitle = 'Cadeia Polipeptídica Monomérica / Domínio Funcional';
  let quaternaryDesc = 'Nem toda proteína forma oligômeros: muitas atuam como monômeros dobrados ou integram complexos específicos conforme seus domínios.';

  if (isTruncated) {
    quaternaryKind = 'truncated';
    quaternaryTitle = 'Peptídeo Truncado (STOP Prematuro · Alvo de Degradação NMD)';
    quaternaryDesc = `Códon de parada precoce interrompe a tradução em ${activeProt.length} aa; o transcrito/peptídeo incompleto sofre degradação (NMD/proteassoma) e não monta complexo quaternário.`;
  } else if (isCftr) {
    quaternaryKind = 'cftr';
    quaternaryTitle = 'Canal Monomérico CFTR (Membrana · Dobramento no RE)';
    quaternaryDesc = 'CFTR atua como canal de Cl⁻ monomérico (2 domínios TMD + 2 NBD + R); deleção ΔF508 impede o enovelamento no retículo endoplasmático e leva à degradação via ERAD.';
  } else if (isHbS) {
    quaternaryKind = 'hbs';
    quaternaryTitle = 'Polimerização Fibrosa HbS (Tetrâmeros α₂β₂ · contato β–β)';
    quaternaryDesc = 'Glu6Val na β-globina madura (= p.Glu7Val HGVS c.20A>T após clivagem de Met1): Val6 apolar acopla no bolso Phe85/Leu88 da subunidade β vizinha (contato β–β).';
  } else if (isHbA) {
    quaternaryKind = 'hba';
    quaternaryTitle = 'Tetrâmero α₂β₂ + 4 Grupos Heme (Fe²⁺) Solúvel';
    quaternaryDesc = 'Glu6 polar na posição 6 madura (= posição 7 com Met1) mantém repulsão eletrostática na superfície de β₁/β₂, evitando fibras insolúveis.';
  }

  const fallback = PROTEIN_STRUCTURE_PRESETS.hemoglobin;
  const residues = activeProt.length >= 2
    ? normalizeResidues(activeProt)
    : normalizeResidues(fallback.seq);

  const displayTitle = refTitle && refTitle !== 'Sequência Sem Título'
    ? `${refTitle} (${residues.length} aa)`
    : (activeProt.length >= 2 ? `Peptídeo da Bancada (${residues.length} aa)` : fallback.label);

  return {
    key: 'workbench',
    quaternaryKind,
    label: displayTitle,
    residues,
    isFromWorkbench: activeProt.length >= 2,
    isSickleMode: isHbS,
    isHemoglobinLike: isHbS || isHbA || activeProt.length < 2,
    quaternaryTitle,
    quaternaryDesc
  };
}
