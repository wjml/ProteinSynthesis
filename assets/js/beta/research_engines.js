/**
 * assets/js/beta/research_engines.js
 * Motores puros de Pós-Graduação & Pesquisa (Rodada D2 — Perfis PhD Geneticista & PhD Biomédico):
 * 1. Designer de Primers PCR (SantaLucia 1998 Nearest-Neighbor + Hairpin/Dimer check)
 * 2. Gel de Agarose Virtual (Restrição Linear/Circular + PCR-RFLP incl. DdeI p/ HbS)
 * 3. CRISPR Base Editing (CBE C→T / ABE A→G na janela nt 4–8) + Scanner de Off-Targets
 * 4. Mapeamento de 3 Pontos a partir das 8 Classes Fenotípicas Brutas + LOD Score
 * 5. Efeito Bulmer (desequilíbrio de ligação sob seleção direcional)
 * 6. Classificador Clínico ACMG/AMP 2015 (Richards et al., 2015)
 * 7. RT-qPCR (ΔΔCt, eficiência E e curvas sigmoidais) + Sanger (heterozigoto pico duplo)
 * 8. Inferência de Compatibilidade NSGC para Heredogramas Editáveis
 */

import { reverseComplementDna } from '../shared/bioinformatics.js';

/* ═══════════════════════════════════════════════════════════════
 * 1. DESIGNER DE PRIMERS PCR — SANTALUCIA (1998) NEAREST-NEIGHBOR
 * ═══════════════════════════════════════════════════════════════ */
// Parâmetros unificados de SantaLucia (PNAS 1998): [ΔH° (kcal/mol), ΔS° (cal/mol·K)]
const NN_PARAMS = {
  AA: [-7.9, -22.2], TT: [-7.9, -22.2],
  AT: [-7.2, -20.4], TA: [-7.2, -21.3],
  CA: [-8.5, -22.7], TG: [-8.5, -22.7],
  GT: [-8.4, -22.4], AC: [-8.4, -22.4],
  CT: [-7.8, -21.0], AG: [-7.8, -21.0],
  GA: [-8.2, -22.2], TC: [-8.2, -22.2],
  CG: [-10.6, -27.2], GC: [-9.8, -24.4],
  GG: [-8.0, -19.9], CC: [-8.0, -19.9]
};

export function computeSantaLuciaTm(rawSeq = '', { naMm = 50, primerNm = 250 } = {}) {
  const seq = String(rawSeq || '').toUpperCase().replace(/[^ATCG]/g, '');
  if (seq.length < 4) return { seq, len: seq.length, gcPct: 0, tm: 0, dH: 0, dS: 0, gcClamp: false, selfDimerRisk: false };

  let dH = 0.2;  // iniciação com G/C ou A/T (simplificado unificado)
  let dS = -5.7;
  // Penalidade de extremidade A/T terminal (SantaLucia 1998)
  if (seq[0] === 'A' || seq[0] === 'T') { dH += 2.3; dS += 4.1; }
  if (seq[seq.length - 1] === 'A' || seq[seq.length - 1] === 'T') { dH += 2.3; dS += 4.1; }

  for (let i = 0; i < seq.length - 1; i++) {
    const dinuc = seq.slice(i, i + 2);
    const p = NN_PARAMS[dinuc];
    if (p) { dH += p[0]; dS += p[1]; }
  }

  const R = 1.987; // cal/(mol·K)
  const ct = Math.max(1e-9, primerNm * 1e-9);
  const naM = Math.max(0.001, naMm / 1000);
  // Correção de sal Owczarzy/SantaLucia: + 16.6 * log10([Na+])
  const tmRaw = (dH * 1000) / (dS + R * Math.log(ct / 4)) - 273.15 + 16.6 * Math.log10(naM);
  const gcCount = (seq.match(/[GC]/g) || []).length;
  const gcPct = Number(((gcCount / seq.length) * 100).toFixed(1));
  const last2 = seq.slice(-2);
  const gcClamp = /[GC]/.test(seq[seq.length - 1]) && (last2.match(/[GC]/g) || []).length <= 2;

  // Checagem rápida de auto-complementaridade 3' (4 nt terminais presentes no reverso complementar)
  const tail4 = seq.slice(-4);
  const rc = reverseComplementDna(seq);
  const selfDimerRisk = rc.includes(tail4);

  return {
    seq,
    len: seq.length,
    gcPct,
    tm: Number(Math.max(0, tmRaw).toFixed(1)),
    dH: Number(dH.toFixed(1)),
    dS: Number(dS.toFixed(1)),
    gcClamp,
    selfDimerRisk
  };
}

export function designPrimerPair(codingDna = '', { targetLen = 18, naMm = 50, primerNm = 250 } = {}) {
  const clean = String(codingDna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (clean.length < 18) {
    return { valid: false, reason: 'Sequência codificante precisa ter pelo menos 18 nt para desenhar um par de primers (use HBB 57 nt ou maior).' };
  }
  const len = Math.max(12, Math.min(26, Math.min(targetLen, Math.floor(clean.length / 2))));
  const fwdSeq = clean.slice(0, len);
  const revSeq = reverseComplementDna(clean.slice(-len));
  const fwd = computeSantaLuciaTm(fwdSeq, { naMm, primerNm });
  const rev = computeSantaLuciaTm(revSeq, { naMm, primerNm });
  const deltaTm = Number(Math.abs(fwd.tm - rev.tm).toFixed(1));
  const taOpt = Number((Math.min(fwd.tm, rev.tm) - 3).toFixed(1));

  return {
    valid: true,
    ampliconBp: clean.length,
    fwd,
    rev,
    deltaTm,
    taOpt,
    qualityNote: deltaTm <= 3 && !fwd.selfDimerRisk && !rev.selfDimerRisk
      ? 'Par balanceado (ΔTm ≤ 3 °C, baixo risco de dímero 3\')'
      : `Atenção: ${deltaTm > 3 ? `ΔTm elevado (${deltaTm} °C)` : ''}${deltaTm > 3 && (fwd.selfDimerRisk || rev.selfDimerRisk) ? ' · ' : ''}${(fwd.selfDimerRisk || rev.selfDimerRisk) ? 'risco de auto-dímero 3\'' : ''}`
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 2. GEL DE AGAROSE VIRTUAL (LINEAR / CIRCULAR + PCR-RFLP DdeI)
 * ═══════════════════════════════════════════════════════════════ */
export const GEL_ENZYMES = [
  { name: 'DdeI (HbS RFLP)', site: 'CTNAG', regex: /CT[ATCG]AG/g, cutOffset: 1, note: 'Cliva HbA (CTGAG) mas perde o sítio em HbS (CTGTG)!' },
  { name: 'EcoRI', site: 'GAATTC', regex: /GAATTC/g, cutOffset: 1, note: '5\'-overhang AATT' },
  { name: 'BamHI', site: 'GGATCC', regex: /GGATCC/g, cutOffset: 1, note: '5\'-overhang GATC' },
  { name: 'HindIII', site: 'AAGCTT', regex: /AAGCTT/g, cutOffset: 1, note: '5\'-overhang AGCT' },
  { name: 'PstI', site: 'CTGCAG', regex: /CTGCAG/g, cutOffset: 5, note: '3\'-overhang TGCA' },
  { name: 'SmaI', site: 'CCCGGG', regex: /CCCGGG/g, cutOffset: 3, note: 'Corte cego (blunt)' },
  { name: 'HaeIII', site: 'GGCC', regex: /GGCC/g, cutOffset: 2, note: 'Corte frequente 4-pb (blunt)' }
];

export function simulateVirtualDigest(codingDna = '', enzymeName = 'DdeI (HbS RFLP)', topology = 'linear') {
  const seq = String(codingDna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (!seq.length) return { cuts: [], fragments: [], topology, enzyme: enzymeName };
  const enz = GEL_ENZYMES.find(e => e.name === enzymeName) || GEL_ENZYMES[0];
  const cuts = [];
  const re = new RegExp(enz.regex.source, 'g');
  let m;
  while ((m = re.exec(seq)) !== null) {
    cuts.push(m.index + enz.cutOffset);
    re.lastIndex = m.index + 1;
  }
  if (!cuts.length) return { cuts: [], fragments: [seq.length], topology, enzyme: enz.name, note: enz.note };

  const fragments = [];
  if (topology === 'circular') {
    for (let i = 0; i < cuts.length; i++) {
      const a = cuts[i];
      const b = i + 1 < cuts.length ? cuts[i + 1] : cuts[0] + seq.length;
      fragments.push(b - a);
    }
  } else {
    let prev = 0;
    for (const c of cuts) {
      if (c > prev) fragments.push(c - prev);
      prev = c;
    }
    if (seq.length > prev) fragments.push(seq.length - prev);
  }
  fragments.sort((a, b) => b - a);
  return { cuts, fragments, topology, enzyme: enz.name, note: enz.note };
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CRISPR BASE EDITING (CBE C→T / ABE A→G) & OFF-TARGET SCANNER
 * ═══════════════════════════════════════════════════════════════ */
export function simulateBaseEditing(codingDna = '', target = null, editor = 'CBE') {
  const seq = String(codingDna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (!seq || !target) return { edited: seq, edits: [], summary: 'Selecione um alvo CRISPR primeiro.' };

  const isRev = target.strand === '-';
  const protoStart = Math.max(0, target.index);
  const protoEnd = Math.min(seq.length, protoStart + 20);
  const arr = seq.split('');
  const edits = [];

  // Janela de atividade canônica nt 4–8 (1-based) a partir da extremidade 5' do protospacer
  // Na fita '-', o protospacer corre 3'<-5' na fita '+', então posição 4..8 da ponta 5' do gRNA equivale a protoEnd - 8 .. protoEnd - 4 (com base complementar!)
  const fromBase = editor === 'ABE' ? (isRev ? 'T' : 'A') : (isRev ? 'G' : 'C');
  const toBase = editor === 'ABE' ? (isRev ? 'C' : 'G') : (isRev ? 'A' : 'T');

  for (let winPos = 4; winPos <= 8; winPos++) {
    const idx = isRev ? (protoEnd - winPos) : (protoStart + winPos - 1);
    if (idx < 0 || idx >= arr.length) continue;
    if (arr[idx] === fromBase) {
      arr[idx] = toBase;
      edits.push({ pos1: idx + 1, winPos, from: fromBase, to: toBase });
    }
  }

  const label = editor === 'ABE' ? 'ABE (A·T → G·C · TadA-8e)' : 'CBE (C·G → T·A · APOBEC1)';
  const summary = edits.length
    ? `${label}: ${edits.length} edição(ões) sem DSB na janela nt 4–8 → ${edits.map(e => `nt ${e.pos1} (${e.from}→${e.to}, pos. gRNA ${e.winPos})`).join(', ')}.`
    : `${label}: nenhuma base-alvo (${editor === 'ABE' ? 'A' : 'C'}) encontrada na janela ativa nt 4–8 deste protospacer.`;
  return { edited: arr.join(''), edits, summary };
}

export function scanCrisprOffTargets(codingDna = '', gRna = '', maxMismatches = 4) {
  const seq = String(codingDna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  const guide = String(gRna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (seq.length < 23 || guide.length !== 20) return [];

  const hits = [];
  const evalStrand = (strandSeq, strand) => {
    for (let i = 0; i <= strandSeq.length - 23; i++) {
      const pam = strandSeq.slice(i + 20, i + 23);
      if (!/^[ATCG](GG|AG)$/.test(pam)) continue;
      const cand = strandSeq.slice(i, i + 20);
      let mm = 0;
      let seedMm = 0;
      const mmPositions = [];
      for (let k = 0; k < 20; k++) {
        if (cand[k] !== guide[k]) {
          mm++;
          mmPositions.push(k + 1);
          if (k >= 12) seedMm++; // 8 nt proximais ao PAM
        }
      }
      if (mm >= 1 && mm <= maxMismatches) {
        // Score heurístico inspirado em CFD (Doench 2016): penaliza mais mismatches na Seed e PAM NAG
        let risk = Math.pow(0.55, mm - seedMm) * Math.pow(0.25, seedMm) * (pam.endsWith('GG') ? 1 : 0.25);
        risk = Number((Math.min(1, risk) * 100).toFixed(1));
        hits.push({
          strand,
          pos1: strand === '+' ? i + 1 : seq.length - (i + 22),
          seq: cand,
          pam,
          mismatches: mm,
          seedMismatches: seedMm,
          mmPositions,
          riskPct: risk
        });
      }
    }
  };

  evalStrand(seq, '+');
  evalStrand(reverseComplementDna(seq), '-');
  return hits.sort((a, b) => b.riskPct - a.riskPct).slice(0, 8);
}

/* ═══════════════════════════════════════════════════════════════
 * 4. MAPEAMENTO DE 3 PONTOS (8 CLASSES FENOTÍPICAS BRUTAS + LOD)
 * ═══════════════════════════════════════════════════════════════ */
export function computeLodScore(recombinants, total) {
  if (!total || total <= 0) return 0;
  const r = Math.min(0.5, Math.max(1e-6, recombinants / total));
  if (r >= 0.5) return 0;
  const logLikR = recombinants * Math.log10(r) + (total - recombinants) * Math.log10(1 - r);
  const logLikNull = total * Math.log10(0.5);
  return Number(Math.max(0, logLikR - logLikNull).toFixed(2));
}

export function analyzeThreePointEightClasses(counts = {}) {
  // 8 classes com alelos A/a, B/b, C/c
  const classes = [
    { g: 'ABC', n: Math.max(0, Number(counts.ABC) || 0) },
    { g: 'abc', n: Math.max(0, Number(counts.abc) || 0) },
    { g: 'ABc', n: Math.max(0, Number(counts.ABc) || 0) },
    { g: 'abC', n: Math.max(0, Number(counts.abC) || 0) },
    { g: 'AbC', n: Math.max(0, Number(counts.AbC) || 0) },
    { g: 'aBc', n: Math.max(0, Number(counts.aBc) || 0) },
    { g: 'Abc', n: Math.max(0, Number(counts.Abc) || 0) },
    { g: 'aBC', n: Math.max(0, Number(counts.aBC) || 0) }
  ];
  const pairs = [
    { a: classes[0], b: classes[1], sum: classes[0].n + classes[1].n },
    { a: classes[2], b: classes[3], sum: classes[2].n + classes[3].n },
    { a: classes[4], b: classes[5], sum: classes[4].n + classes[5].n },
    { a: classes[6], b: classes[7], sum: classes[6].n + classes[7].n }
  ].sort((x, y) => y.sum - x.sum);

  const total = pairs.reduce((acc, p) => acc + p.sum, 0) || 1;
  const parental = pairs[0];
  const sco1 = pairs[1];
  const sco2 = pairs[2];
  const dco = pairs[3];

  // Deduz qual gene está no meio comparando o DCO ao Parental (o gene que trocou isoladamente é o central!)
  const pG = parental.a.g;
  const d1 = dco.a.g;
  const d2 = dco.b.g;
  const diffCount = (x, y) => [0, 1, 2].filter(k => x[k] !== y[k]);
  const dMatch = diffCount(pG, d1).length === 1 ? d1 : d2;
  const midIdx = diffCount(pG, dMatch)[0] ?? 1;
  const locusNames = ['A', 'B', 'C'];
  const midGene = locusNames[midIdx];
  const flankIndices = [0, 1, 2].filter(idx => idx !== midIdx);
  const flankers = flankIndices.map(idx => locusNames[idx]);
  const order = `${flankers[0]} — ${midGene} — ${flankers[1]}`;

  // Associa cada par SCO ao intervalo exato da ordem (flankers[0]—midGene vs midGene—flankers[1])
  const pairMatchesFlanker = (pair, flankIdx) => [pair.a.g, pair.b.g].some((g) => {
    const diffs = diffCount(pG, g);
    return diffs.length === 1 && diffs[0] === flankIdx;
  });
  let scoLeft = sco1;
  let scoRight = sco2;
  if (pairMatchesFlanker(sco2, flankIndices[0]) && !pairMatchesFlanker(sco1, flankIndices[0])) {
    scoLeft = sco2;
    scoRight = sco1;
  }

  const rec1 = scoLeft.sum + dco.sum;
  const rec2 = scoRight.sum + dco.sum;
  const r1 = rec1 / total;
  const r2 = rec2 / total;
  const expectedDco = r1 * r2 * total;
  const c = expectedDco > 0 ? dco.sum / expectedDco : 0;
  const I = 1 - c;
  const lod1 = computeLodScore(rec1, total);
  const lod2 = computeLodScore(rec2, total);

  return {
    total,
    order,
    midGene,
    parentalPair: `${parental.a.g}/${parental.b.g} (${parental.sum})`,
    dcoPair: `${dco.a.g}/${dco.b.g} (${dco.sum})`,
    d1Cm: Number((r1 * 100).toFixed(1)),
    d2Cm: Number((r2 * 100).toFixed(1)),
    c: Number(c.toFixed(3)),
    I: Number(I.toFixed(3)),
    lod1,
    lod2,
    significant: lod1 >= 3 && lod2 >= 3
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 5. EFEITO BULMER (MELHORAMENTO GENÉTICO QUANTITATIVO)
 * ═══════════════════════════════════════════════════════════════ */
export function simulateBulmerEffect({ vA = 40, vD = 15, vE = 45, intensityI = 1.4, generations = 10 } = {}) {
  // Fator de redução de variância sob seleção truncada: k ≈ i * (i - x); para p selecionada ~20% (i=1.4), k ≈ 0.78
  const iVal = Math.max(0.1, Math.min(2.8, Number(intensityI) || 1.4));
  const k = Math.min(0.92, Math.max(0.25, 0.52 + 0.19 * iVal));
  const vA0 = Math.max(0.1, Number(vA) || 40);
  const vNonA = Math.max(0, Number(vD) || 0) + Math.max(0.1, Number(vE) || 45);
  const h2Init = vA0 / (vA0 + vNonA);
  const sd0 = Math.sqrt(vA0 + vNonA);

  let curVA = vA0;
  let meanBulmer = 100;
  let meanNaive = 100;
  const series = [{ gen: 0, h2: Number(h2Init.toFixed(3)), vA: Number(vA0.toFixed(1)), meanBulmer: 100, meanNaive: 100 }];

  for (let g = 1; g <= generations; g++) {
    const vP = curVA + vNonA;
    const h2 = curVA / vP;
    const gainBulmer = iVal * h2 * Math.sqrt(vP);
    const gainNaive = iVal * h2Init * sd0;
    meanBulmer += gainBulmer;
    meanNaive += gainNaive;
    // Equação de recorrência do Efeito Bulmer (desequilíbrio de ligação gamético)
    curVA = 0.5 * vA0 + 0.5 * curVA * (1 - k * h2);
    series.push({
      gen: g,
      h2: Number((curVA / (curVA + vNonA)).toFixed(3)),
      vA: Number(curVA.toFixed(1)),
      meanBulmer: Number(meanBulmer.toFixed(1)),
      meanNaive: Number(meanNaive.toFixed(1))
    });
  }

  const last = series[series.length - 1];
  const pctReduction = Number((((vA0 - last.vA) / vA0) * 100).toFixed(1));
  return {
    k: Number(k.toFixed(2)),
    h2Init: Number(h2Init.toFixed(3)),
    h2Final: last.h2,
    vAFinal: last.vA,
    pctReduction,
    meanBulmerFinal: last.meanBulmer,
    meanNaiveFinal: last.meanNaive,
    series
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 6. CLASSIFICADOR CLÍNICO ACMG / AMP 2015 (RICHARDS ET AL., 2015)
 * ═══════════════════════════════════════════════════════════════ */
export const ACMG_CRITERIA = [
  { code: 'PVS1', group: 'PVS', label: 'Nula (nonsense/frameshift/splicing ±1,2) em gene LoF' },
  { code: 'PS1', group: 'PS', label: 'Mesma troca de aminoácido que variante patogênica estabelecida' },
  { code: 'PS2', group: 'PS', label: 'De novo confirmada (paternidade/maternidade comprovadas)' },
  { code: 'PS3', group: 'PS', label: 'Estudos funcionais in vitro/in vivo comprovam efeito deletério' },
  { code: 'PS4', group: 'PS', label: 'Prevalência significativamente maior em afetados vs controles' },
  { code: 'PM1', group: 'PM', label: 'Localizada em hotspot mutacional ou domínio funcional crítico' },
  { code: 'PM2', group: 'PM', label: 'Ausente (ou frequência muito baixa) em gnomAD / controles' },
  { code: 'PM3', group: 'PM', label: 'Detectada em trans com variante patogênica (doença AR)' },
  { code: 'PM4', group: 'PM', label: 'Alteração de comprimento in-frame (ex.: ΔF508) em região não-repetitiva' },
  { code: 'PM5', group: 'PM', label: 'Nova troca missense no mesmo resíduo de outra variante patogênica' },
  { code: 'PP1', group: 'PP', label: 'Cossegregação com a doença em múltiplos familiares afetados' },
  { code: 'PP3', group: 'PP', label: 'Múltiplas linhas computacionais (REVEL/AlphaMissense/SpliceAI) deletérias' },
  { code: 'PP4', group: 'PP', label: 'Fenótipo do paciente altamente específico para o gene' },
  { code: 'BA1', group: 'BA', label: 'Frequência alélica > 5% em gnomAD (stand-alone benigna)' },
  { code: 'BS1', group: 'BS', label: 'Frequência alélica maior que o esperado para a prevalência da doença' },
  { code: 'BS3', group: 'BS', label: 'Estudo funcional bem estabelecido sem efeito deletério' },
  { code: 'BP4', group: 'BP', label: 'Predição in silico concorda com efeito benigno / neutro' },
  { code: 'BP7', group: 'BP', label: 'Variante sinônima sem impacto predito em splicing' }
];

export function classifyAcmg2015(selectedCodes = []) {
  const set = new Set(selectedCodes);
  const count = (grp) => ACMG_CRITERIA.filter(c => c.group === grp && set.has(c.code)).length;
  const pvs = count('PVS');
  const ps = count('PS');
  const pm = count('PM');
  const pp = count('PP');
  const ba = count('BA');
  const bs = count('BS');
  const bp = count('BP');

  const isPathogenic =
    (pvs >= 1 && (ps >= 1 || pm >= 2 || (pm >= 1 && pp >= 1) || pp >= 2)) ||
    ps >= 2 ||
    (ps >= 1 && (pm >= 3 || (pm >= 2 && pp >= 2) || (pm >= 1 && pp >= 4)));

  const isLikelyPathogenic = !isPathogenic && (
    (pvs >= 1 && pm >= 1) ||
    (ps >= 1 && (pm === 1 || pm === 2)) ||
    (ps >= 1 && pp >= 2) ||
    pm >= 3 ||
    (pm >= 2 && pp >= 2) ||
    (pm >= 1 && pp >= 4)
  );

  const isBenign = ba >= 1 || bs >= 2;
  const isLikelyBenign = !isBenign && ((bs >= 1 && bp >= 1) || bp >= 2);

  const hasPathEv = pvs + ps + pm + pp > 0;
  const hasBenEv = ba + bs + bp > 0;

  let tier = 'VUS';
  let label = 'Variante de Significado Incerto (VUS)';
  let tone = 'warn';
  let rule = 'Critérios insuficientes ou conflitantes para classificação definitiva.';

  if ((isPathogenic || isLikelyPathogenic) && (isBenign || isLikelyBenign)) {
    tier = 'VUS';
    label = 'VUS (Evidências Conflitantes)';
    rule = 'Há evidências fortes de patogenicidade e benignidade simultaneamente — requer revisão clínica.';
  } else if (isPathogenic) {
    tier = 'P';
    label = 'Patogênica (Classe 5)';
    tone = 'danger';
    rule = `Regra ACMG atingida: ${pvs} PVS · ${ps} PS · ${pm} PM · ${pp} PP.`;
  } else if (isLikelyPathogenic) {
    tier = 'LP';
    label = 'Provavelmente Patogênica (Classe 4)';
    tone = 'danger';
    rule = `Regra ACMG atingida: ${pvs} PVS · ${ps} PS · ${pm} PM · ${pp} PP.`;
  } else if (isBenign) {
    tier = 'B';
    label = 'Benigna (Classe 1)';
    tone = 'success';
    rule = ba >= 1 ? 'Critério BA1 (stand-alone > 5% populacional).' : `Regra ACMG atingida: ${bs} BS.`;
  } else if (isLikelyBenign) {
    tier = 'LB';
    label = 'Provavelmente Benigna (Classe 2)';
    tone = 'success';
    rule = `Regra ACMG atingida: ${bs} BS · ${bp} BP.`;
  } else if (hasPathEv || hasBenEv) {
    rule = `Evidências parciais (${pvs} PVS, ${ps} PS, ${pm} PM, ${pp} PP | ${ba} BA, ${bs} BS, ${bp} BP) abaixo do limiar de classe.`;
  }

  return { tier, label, tone, rule, counts: { pvs, ps, pm, pp, ba, bs, bp } };
}

/* ═══════════════════════════════════════════════════════════════
 * 7. RT-qPCR (MÉTODO ΔΔCt DE LIVAK & SCHMITTGEN + EFICIÊNCIA E)
 * ═══════════════════════════════════════════════════════════════ */
export function computeQpcrDdct({
  ctTargetCtrl = 24.0,
  ctRefCtrl = 18.5,
  ctTargetTreat = 21.0,
  ctRefTreat = 18.6,
  efficiencyPct = 100
} = {}) {
  const eff = Math.max(70, Math.min(115, Number(efficiencyPct) || 100));
  const base = 1 + eff / 100; // 2.00 para E = 100%
  const dCtCtrl = Number((ctTargetCtrl - ctRefCtrl).toFixed(2));
  const dCtTreat = Number((ctTargetTreat - ctRefTreat).toFixed(2));
  const ddCt = Number((dCtTreat - dCtCtrl).toFixed(2));
  const foldChange = Number(Math.pow(base, -ddCt).toFixed(2));
  const log2Fc = Number((Math.log2(Math.max(1e-6, foldChange))).toFixed(2));
  const direction = foldChange > 1.2
    ? `Superexpressão (${foldChange}× · +${log2Fc} log₂FC)`
    : (foldChange < 0.83
      ? `Repressão / Knockdown (${foldChange}× · ${log2Fc} log₂FC)`
      : `Expressão Basal Estável (${foldChange}×)`);
  return { dCtCtrl, dCtTreat, ddCt, foldChange, log2Fc, eff, direction };
}

/* ═══════════════════════════════════════════════════════════════
 * 8. INFERÊNCIA DE PADRÕES COMPATÍVEIS NO CONSTRUTOR NSGC
 * ═══════════════════════════════════════════════════════════════ */
export function inferCustomPedigreePatterns(members = []) {
  // members: [{ id, gen, sex: 'M'|'F', status: 'normal'|'affected'|'carrier', parents: [fatherId, motherId] }]
  const byId = new Map(members.map(m => [m.id, m]));
  const affected = members.filter(m => m.status === 'affected');
  if (!affected.length) return ['Nenhum indivíduo afetado selecionado — clique nos símbolos para marcar afetados/portadores.'];

  const compat = [];
  let hasUnaffectedParentsOfAffected = false;
  let hasMaleToMale = false;
  let hasFatherAffectedToAllDaughters = true;
  let hasFatherAffectedWithKids = false;
  let hasMotherAffectedWithUnaffectedKid = false;
  let hasFatherAffectedWithAffectedKid = false;

  for (const m of members) {
    if (!m.parents || m.parents.length < 2) continue;
    const dad = byId.get(m.parents[0]);
    const mom = byId.get(m.parents[1]);
    if (!dad || !mom) continue;

    if (m.status === 'affected' && dad.status !== 'affected' && mom.status !== 'affected') {
      hasUnaffectedParentsOfAffected = true;
    }
    if (dad.status === 'affected') {
      hasFatherAffectedWithKids = true;
      if (m.status === 'affected') hasFatherAffectedWithAffectedKid = true;
      if (m.sex === 'M' && m.status === 'affected') hasMaleToMale = true;
      if (m.sex === 'F' && m.status !== 'affected') hasFatherAffectedToAllDaughters = false;
    }
    if (mom.status === 'affected' && m.status !== 'affected') {
      hasMotherAffectedWithUnaffectedKid = true;
    }
  }

  // AD: normalmente não pula geração (salvo penetrância incompleta)
  if (!hasUnaffectedParentsOfAffected) compat.push('Autossômica Dominante (AD)');
  // AR: compatível sempre que não houver restrição contrária forte (especialmente se pula geração)
  compat.push(hasUnaffectedParentsOfAffected ? 'Autossômica Recessiva (AR · fortemente sugerida)' : 'Autossômica Recessiva (AR · possível c/ casamentos de portadores)');
  // XR: exclui transmissão pai → filho homem
  if (!hasMaleToMale) compat.push('Ligada ao X Recessiva (XR)');
  // XD: exclui pai → filho homem e exige todas as filhas de pai afetado afetadas
  if (!hasMaleToMale && !hasUnaffectedParentsOfAffected && (!hasFatherAffectedWithKids || hasFatherAffectedToAllDaughters)) {
    compat.push('Ligada ao X Dominante (XD)');
  }
  // MT: pai afetado nunca transmite; mãe afetada transmite para 100% da prole
  if (!hasFatherAffectedWithAffectedKid && !hasMotherAffectedWithUnaffectedKid && !hasUnaffectedParentsOfAffected) {
    compat.push('Mitocondrial (MT)');
  }
  return compat;
}

/* ═══════════════════════════════════════════════════════════════
 * 9. ALINHAMENTO PAIRWISE LIVRE (NEEDLEMAN-WUNSCH · DNA / PROTEÍNA)
 * ═══════════════════════════════════════════════════════════════ */
const AA_GROUPS = ['AVILMFYW', 'STNQ', 'DE', 'KRH', 'CGP'];
function isConservativeAa(a, b) {
  return AA_GROUPS.some(g => g.includes(a) && g.includes(b));
}

export function computePairwiseAlignment(rawA = '', rawB = '', {
  mode = 'dna',
  match = mode === 'protein' ? 4 : 2,
  mismatch = mode === 'protein' ? -2 : -1,
  gap = mode === 'protein' ? -3 : -2
} = {}) {
  const cleanRe = mode === 'protein' ? /[^ACDEFGHIKLMNPQRSTVWY*]/g : /[^ATCGU]/g;
  const a = String(rawA || '').replace(/^>.*$/gm, '').toUpperCase().replace(cleanRe, '').slice(0, 260);
  const b = String(rawB || '').replace(/^>.*$/gm, '').toUpperCase().replace(cleanRe, '').slice(0, 260);
  const n = a.length;
  const m = b.length;
  if (!n || !m) {
    return { valid: false, reason: 'Informe duas sequências válidas para alinhar.' };
  }

  const scorePair = (ca, cb) => {
    if (ca === cb) return match;
    if (mode === 'protein' && isConservativeAa(ca, cb)) return 1;
    return mismatch;
  };

  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = 0; i <= n; i++) dp[i][0] = i * gap;
  for (let j = 0; j <= m; j++) dp[0][j] = j * gap;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const diag = dp[i - 1][j - 1] + scorePair(a[i - 1], b[j - 1]);
      const up = dp[i - 1][j] + gap;
      const left = dp[i][j - 1] + gap;
      dp[i][j] = Math.max(diag, up, left);
    }
  }

  let i = n;
  let j = m;
  const outA = [];
  const outMid = [];
  const outB = [];
  let matches = 0;
  let conservative = 0;
  let mismatches = 0;
  let gaps = 0;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + scorePair(a[i - 1], b[j - 1])) {
      const ca = a[i - 1];
      const cb = b[j - 1];
      outA.push(ca);
      outB.push(cb);
      if (ca === cb) {
        outMid.push('|');
        matches++;
      } else if (mode === 'protein' && isConservativeAa(ca, cb)) {
        outMid.push(':');
        conservative++;
      } else {
        outMid.push('.');
        mismatches++;
      }
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + gap) {
      outA.push(a[i - 1]);
      outMid.push(' ');
      outB.push('-');
      gaps++;
      i--;
    } else {
      outA.push('-');
      outMid.push(' ');
      outB.push(b[j - 1]);
      gaps++;
      j--;
    }
  }

  const alignedA = outA.reverse().join('');
  const midline = outMid.reverse().join('');
  const alignedB = outB.reverse().join('');
  const length = alignedA.length;

  return {
    valid: true,
    mode,
    alignedA,
    midline,
    alignedB,
    score: dp[n][m],
    length,
    matches,
    conservative,
    mismatches,
    gaps,
    identityPct: Number(((matches / length) * 100).toFixed(1)),
    similarityPct: Number((((matches + conservative) / length) * 100).toFixed(1)),
    gapsPct: Number(((gaps / length) * 100).toFixed(1))
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 10. CITOGENÉTICA MOLECULAR (BANDAS G ~5 Mb vs FISH ~100 kb vs aCGH ~10 kb)
 * ═══════════════════════════════════════════════════════════════ */
export const MOLECULAR_CYTO_CASES = {
  digeorge: {
    id: 'digeorge',
    name: 'Síndrome de DiGeorge / Velocardiofacial',
    locus: '22q11.21',
    coords: 'chr22:18.9–21.8 Mb (GRCh38)',
    sizeMb: 3.0,
    type: 'del',
    log2Target: -1.0,
    fishProbeCount: 1,
    fishControlCount: 2,
    genes: 'TBX1, COMT, HIRA',
    gBandVisible: false,
    gBandNote: 'Normal (46,XX/XY) — deleção de 3,0 Mb abaixo do limite de resolução (~5 Mb).',
    fishNote: '2 sinais verdes (controle 22q13) + apenas 1 sinal vermelho (TUPLE1/TBX1) → Microdeleção confirmada.',
    acghNote: 'Queda abrupta de log₂(Teste/Ref) ≈ −1,00 em 3,0 Mb (perda em heterozigose).'
  },
  williams: {
    id: 'williams',
    name: 'Síndrome de Williams-Beuren',
    locus: '7q11.23',
    coords: 'chr7:73.3–74.8 Mb (GRCh38)',
    sizeMb: 1.5,
    type: 'del',
    log2Target: -1.0,
    fishProbeCount: 1,
    fishControlCount: 2,
    genes: 'ELN (Elastina), LIMK1, GTF2I',
    gBandVisible: false,
    gBandNote: 'Normal (46,XX/XY) — microdeleção de 1,5 Mb totalmente invisível em Bandas G.',
    fishNote: '2 sinais verdes (controle 7q31) + 1 sinal vermelho (sonda ELN) → Hemizigose confirmada.',
    acghNote: 'Queda de log₂ ≈ −1,00 delimitando exatamente 1,5 Mb (26–28 genes).'
  },
  pws_as: {
    id: 'pws_as',
    name: 'Síndrome de Prader-Willi / Angelman',
    locus: '15q11.2–q13.1',
    coords: 'chr15:23.6–28.6 Mb (GRCh38)',
    sizeMb: 5.2,
    type: 'del',
    log2Target: -1.0,
    fishProbeCount: 1,
    fishControlCount: 2,
    genes: 'SNRPN (PWS) / UBE3A (AS)',
    gBandVisible: true,
    gBandNote: 'No limite da alta resolução (~5,2 Mb) — pode sugerir deleção, mas requer confirmação molecular + metilação.',
    fishNote: '2 controles (CEP15) + 1 sinal SNRPN vermelho → Deleção confirmada (não distingue origem parental).',
    acghNote: 'Queda de log₂ ≈ −1,00 de 5,2 Mb entre breakpoints BP1/BP2 e BP3 (SNP-array/MS-MLPA define origem parental).'
  },
  smith_magenis: {
    id: 'smith_magenis',
    name: 'Síndrome de Smith-Magenis',
    locus: '17p11.2',
    coords: 'chr17:16.7–20.4 Mb (GRCh38)',
    sizeMb: 3.7,
    type: 'del',
    log2Target: -1.0,
    fishProbeCount: 1,
    fishControlCount: 2,
    genes: 'RAI1 (gene crítico)',
    gBandVisible: false,
    gBandNote: 'Frequentemente normal (~3,7 Mb abaixo do limiar padrão de 5 Mb).',
    fishNote: '2 sinais verdes (17q) + 1 sinal vermelho (RAI1) → Microdeleção intersticial 17p11.2.',
    acghNote: 'Queda de log₂ ≈ −1,00 em 3,7 Mb flanqueada por LCRs (NAHR).'
  },
  cmt1a: {
    id: 'cmt1a',
    name: 'Charcot-Marie-Tooth Tipo 1A (Duplicação)',
    locus: '17p12',
    coords: 'chr17:14.1–15.5 Mb (GRCh38)',
    sizeMb: 1.4,
    type: 'dup',
    log2Target: 0.585,
    fishProbeCount: 3,
    fishControlCount: 2,
    genes: 'PMP22 (efeito de dosagem 3×)',
    gBandVisible: false,
    gBandNote: 'Normal — microduplicação de 1,4 Mb indetectável por citogenética clássica.',
    fishNote: '2 sinais verdes (controle) + 3 sinais vermelhos em interfase (sonda PMP22) → Duplicação em tandem.',
    acghNote: 'Ganho de log₂(3/2) ≈ +0,58 em 1,4 Mb confirmando triplicação de dose do gene PMP22.'
  },
  normal: {
    id: 'normal',
    name: 'Controle Euploide Normal (Sem CNV)',
    locus: '22q11.21 (Referência)',
    coords: 'chr22:18.9–21.8 Mb (GRCh38)',
    sizeMb: 0,
    type: 'normal',
    log2Target: 0,
    fishProbeCount: 2,
    fishControlCount: 2,
    genes: 'Dosagem diploide normal (2 cópias)',
    gBandVisible: false,
    gBandNote: 'Normal (46,XX/XY) — sem alterações numéricas ou estruturais visíveis.',
    fishNote: '2 sinais verdes (controle) + 2 sinais vermelhos (alvo) → Padrão diploide normal.',
    acghNote: 'Sondas distribuídas em torno de log₂(2/2) = 0,00 sem desvios significativos.'
  }
};

export function analyzeMolecularCytogenetics(caseId = 'digeorge') {
  const c = MOLECULAR_CYTO_CASES[caseId] || MOLECULAR_CYTO_CASES.digeorge;
  // Gera 36 sondas aCGH determinísticas (flancos normais + região crítica central)
  const probes = [];
  for (let i = 0; i < 36; i++) {
    const inCritical = i >= 11 && i <= 24;
    const jitter = (((i * 37) % 11) - 5) * 0.028;
    const base = inCritical ? c.log2Target : 0;
    probes.push({
      idx: i,
      inCritical,
      log2: Number((base + jitter).toFixed(2))
    });
  }
  return { ...c, probes };
}

/* ═══════════════════════════════════════════════════════════════
 * 11. DESEQUILÍBRIO DE LIGAÇÃO (LD: D, D', r², χ² E DECAIMENTO D_t)
 * ═══════════════════════════════════════════════════════════════ */
export function computeLinkageDisequilibrium({
  fAB = 0.40,
  fAb = 0.10,
  faB = 0.10,
  fab = 0.40,
  r = 0.10,
  N = 500,
  generations = 30
} = {}) {
  const raw = [Math.max(0, Number(fAB) || 0), Math.max(0, Number(fAb) || 0), Math.max(0, Number(faB) || 0), Math.max(0, Number(fab) || 0)];
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  const [pAB, pAb, paB, pab] = raw.map(v => v / sum);

  const pA = pAB + pAb;
  const qa = 1 - pA;
  const pB = pAB + paB;
  const qb = 1 - pB;

  const D = pAB * pab - pAb * paB;
  const dMax = D >= 0
    ? Math.min(pA * qb, qa * pB)
    : Math.min(pA * pB, qa * qb);
  const dPrime = dMax > 1e-12 ? Math.min(1, Math.abs(D) / dMax) : 0;
  const denomR2 = pA * qa * pB * qb;
  const r2 = denomR2 > 1e-12 ? Math.min(1, (D * D) / denomR2) : 0;
  const chi2 = Math.max(1, Number(N) || 500) * r2;
  const rec = Math.max(0, Math.min(0.5, Number(r) || 0));
  const halfLife = rec > 1e-9 ? Number((Math.log(0.5) / Math.log(1 - rec)).toFixed(1)) : Infinity;

  const gens = Math.max(5, Math.min(100, Math.round(Number(generations) || 30)));
  const trajectory = [];
  for (let t = 0; t <= gens; t++) {
    const dt = D * Math.pow(1 - rec, t);
    trajectory.push({ gen: t, D: Number(dt.toFixed(4)) });
  }

  return {
    haplotypes: {
      AB: Number(pAB.toFixed(4)),
      Ab: Number(pAb.toFixed(4)),
      aB: Number(paB.toFixed(4)),
      ab: Number(pab.toFixed(4))
    },
    pA: Number(pA.toFixed(4)),
    pB: Number(pB.toFixed(4)),
    D: Number(D.toFixed(4)),
    dMax: Number(dMax.toFixed(4)),
    dPrime: Number(dPrime.toFixed(4)),
    r2: Number(r2.toFixed(4)),
    chi2: Number(chi2.toFixed(2)),
    significant: chi2 >= 3.84,
    r: rec,
    halfLife,
    trajectory
  };
}
