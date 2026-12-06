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
  const flankers = locusNames.filter((_, idx) => idx !== midIdx);
  const order = `${flankers[0]} — ${midGene} — ${flankers[1]}`;

  const rec1 = sco1.sum + dco.sum;
  const rec2 = sco2.sum + dco.sum;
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
