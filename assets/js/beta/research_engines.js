/**
 * assets/js/beta/research_engines.js
 * Motores puros de Pós-Graduação & Pesquisa:
 * 1. Designer de Primers PCR (SantaLucia & Hicks 2004 Nearest-Neighbor + [Mg²⁺] + Hairpin/Dimer check)
 * 2. Gel de Agarose/PAGE Virtual (Restrição Linear/Circular + PCR-RFLP incl. DdeI 294 pb p/ HbS)
 * 3. CRISPR Base Editing (CBE C→T / ABE A→G na janela nt 4–8) + Scanner de Off-Targets (Cas9 & Cas12a)
 * 4. Mapeamento de 3 Pontos a partir das 8 Classes Fenotípicas Brutas + LOD Score
 * 5. Efeito Bulmer (fator k exato sob seleção truncada normal)
 * 6. Classificador Clínico ACMG/AMP 2015 (Richards et al., 2015)
 * 7. RT-qPCR (Livak ΔΔCt & Pfaffl 2001 c/ eficiências independentes + validação MIQE) + Sanger
 * 8. Inferência de Compatibilidade NSGC para Heredogramas Editáveis (AD/AR/XR/XD/MT)
 * 9. Pairwise Needleman-Wunsch, Citogenética Molecular e Desequilíbrio de Ligação (2N haplótipos)
 */

import { reverseComplementDna } from '../shared/bioinformatics.js';

/* ═══════════════════════════════════════════════════════════════
 * 1. DESIGNER DE PRIMERS PCR — SANTALUCIA & HICKS (2004) + [Mg²⁺]
 * ═══════════════════════════════════════════════════════════════ */
// Parâmetros unificados de SantaLucia & Hicks (Annu. Rev. Biophys. 2004): [ΔH° (kcal/mol), ΔS° (cal/mol·K)]
const NN_PARAMS = {
  AA: [-7.6, -21.3], TT: [-7.6, -21.3],
  AT: [-7.2, -20.4], TA: [-7.2, -21.3],
  CA: [-8.5, -22.7], TG: [-8.5, -22.7],
  GT: [-8.4, -22.4], AC: [-8.4, -22.4],
  CT: [-7.8, -21.0], AG: [-7.8, -21.0],
  GA: [-8.2, -22.2], TC: [-8.2, -22.2],
  CG: [-10.6, -27.2], GC: [-9.8, -24.4],
  GG: [-8.0, -19.9], CC: [-8.0, -19.9]
};

export function safeNumInput(rawOrEl, fallback, { min = -Infinity, max = Infinity } = {}) {
  const raw = rawOrEl && typeof rawOrEl === 'object' && 'value' in rawOrEl ? rawOrEl.value : rawOrEl;
  if (raw === '' || raw === null || raw === undefined) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

export function computeSantaLuciaTm(rawSeq = '', { naMm = 50, mgMm = 1.5, dntpMm = 0.8, primerNm = 250, oligoNm } = {}) {
  const seq = String(rawSeq || '').toUpperCase().replace(/[^ATCG]/g, '');
  const mgVal = Math.max(0, Number(mgMm) || 0);
  const dntpVal = Math.max(0, Number(dntpMm) || 0);
  if (seq.length < 4) return { seq, len: seq.length, gcPct: 0, tm: 0, dH: 0, dS: 0, mgMm: mgVal, mgFreeMm: 0, gcClamp: false, gc3Run: false, selfDimerRisk: false, hairpinRisk: false };

  // SantaLucia & Hicks (2004): iniciação (+0.2 / -5.7) + penalidade por extremidade A/T (+2.2 / +6.9 por ponta A/T)
  let dH = 0.2;
  let dS = -5.7;
  if (seq[0] === 'A' || seq[0] === 'T') { dH += 2.2; dS += 6.9; }
  if (seq[seq.length - 1] === 'A' || seq[seq.length - 1] === 'T') { dH += 2.2; dS += 6.9; }

  for (let i = 0; i < seq.length - 1; i++) {
    const dinuc = seq.slice(i, i + 2);
    const p = NN_PARAMS[dinuc];
    if (p) { dH += p[0]; dS += p[1]; }
  }

  const R = 1.987; // cal/(mol·K)
  const concNm = Number(oligoNm ?? primerNm) || 250;
  const ct = Math.max(1e-9, concNm * 1e-9);
  const naM = Math.max(0.005, (Number(naMm) || 50) / 1000);
  // Mg²⁺ livre após quelação estequiométrica pelos dNTPs (~0.8 mM)
  const mgFreeMm = mgVal > 0 ? Math.max(0, mgVal - dntpVal) : 0;
  const mgM = mgFreeMm / 1000;
  const monovalentEq = mgM > 0 ? naM + 3.3 * Math.sqrt(mgM) : naM;
  const dSSalt = dS + 0.368 * (seq.length - 1) * Math.log(monovalentEq);
  const tmRaw = (dH * 1000) / (dSSalt + R * Math.log(ct / 4)) - 273.15;

  const gcCount = (seq.match(/[GC]/g) || []).length;
  const gcPct = Number(((gcCount / seq.length) * 100).toFixed(1));
  const tail5 = seq.slice(-5);
  const gc5 = (tail5.match(/[GC]/g) || []).length;
  const gcClamp = /[GC]$/.test(seq) && gc5 >= 1 && gc5 <= 3;
  const gc3Run = /[GC]{4,}$/.test(seq);

  // Checagem de auto-dímero 3' (≥4 pb c/ ≥2 G/C) e hairpin interno (stem ≥4 pb com loop ≥3 nt)
  const tail4 = seq.slice(-4);
  const rc = reverseComplementDna(seq);
  const selfDimerRisk = rc.includes(tail4) && (tail4.match(/[GC]/g) || []).length >= 2;
  let hairpinRisk = false;
  for (let i = 0; i <= seq.length - 11 && !hairpinRisk; i++) {
    const stem = seq.slice(i, i + 4);
    if ((stem.match(/[GC]/g) || []).length < 2) continue;
    if (seq.slice(i + 7).includes(reverseComplementDna(stem))) hairpinRisk = true;
  }

  return {
    seq,
    len: seq.length,
    gcPct,
    tm: Number(Math.max(0, tmRaw).toFixed(1)),
    dH: Number(dH.toFixed(1)),
    dS: Number(dSSalt.toFixed(1)),
    mgMm: mgVal,
    mgFreeMm: Number(mgFreeMm.toFixed(2)),
    gcClamp,
    gc3Run,
    selfDimerRisk,
    hairpinRisk
  };
}

export function designPrimerPair(codingDna = '', { targetLen = 18, naMm = 50, mgMm = 1.5, dntpMm = 0.8, primerNm = 250, taOverride = null, cycles = 30 } = {}) {
  const clean = String(codingDna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (clean.length < 28) {
    return { valid: false, reason: 'Sequência codificante precisa ter pelo menos 28 nt para desenhar um par de primers (use HBB 57 nt ou "HBB Diagnóstico (294 pb)").' };
  }
  const len = Math.max(12, Math.min(26, Math.min(targetLen, Math.floor(clean.length / 2))));
  const fwdSeq = clean.slice(0, len);
  const revSeq = reverseComplementDna(clean.slice(-len));
  const fwd = computeSantaLuciaTm(fwdSeq, { naMm, mgMm, dntpMm, primerNm });
  const rev = computeSantaLuciaTm(revSeq, { naMm, mgMm, dntpMm, primerNm });
  const deltaTm = Number(Math.abs(fwd.tm - rev.tm).toFixed(1));
  const taOpt = Number((Math.min(fwd.tm, rev.tm) - 3).toFixed(1));
  const hasManualTa = taOverride !== null && taOverride !== undefined && taOverride !== '' && Number.isFinite(Number(taOverride)) && Number(taOverride) > 0;
  const taUsed = hasManualTa ? Number(Number(taOverride).toFixed(1)) : taOpt;
  const cyclesUsed = Math.max(15, Math.min(45, Math.round(Number(cycles) || 30)));
  const heteroDimerRisk =
    reverseComplementDna(revSeq).includes(fwdSeq.slice(-4)) ||
    reverseComplementDna(fwdSeq).includes(revSeq.slice(-4));

  const warnings = [];
  if (clean.length < 2 * len) warnings.push(`sequência curta (${clean.length} pb < ${2 * len} pb: primers sobrepostos — use amplicon ≥150 pb)`);
  if (len < 16) warnings.push('primer curto (<16 nt): baixa especificidade');
  if (fwd.tm < 50 || rev.tm < 50) warnings.push('Tm < 50 °C (baixa estringência)');
  if (deltaTm > 3) warnings.push(`ΔTm elevado (${deltaTm} °C)`);
  if (hasManualTa && taUsed > Math.min(fwd.tm, rev.tm) + 3) warnings.push(`Ta manual (${taUsed} °C) > Tm + 3 °C: risco de falha de anelamento`);
  if (hasManualTa && taUsed < Math.min(fwd.tm, rev.tm) - 6) warnings.push(`Ta manual (${taUsed} °C) muito baixa: risco de bandas inespecíficas`);
  if (cyclesUsed > 35) warnings.push(`${cyclesUsed} ciclos: risco de platô e artefatos inespecíficos`);
  if (cyclesUsed < 22) warnings.push(`${cyclesUsed} ciclos: baixo rendimento no gel`);
  if (fwd.gc3Run || rev.gc3Run) warnings.push('corrida 3\' ≥4 G/C');
  if (fwd.selfDimerRisk || rev.selfDimerRisk) warnings.push('risco de auto-dímero 3\'');
  if (heteroDimerRisk) warnings.push('risco de heterodímero Fwd×Rev 3\'');
  if (fwd.hairpinRisk || rev.hairpinRisk) warnings.push('hairpin interno (stem ≥4 pb)');

  return {
    valid: true,
    ampliconBp: clean.length,
    fwd,
    rev,
    deltaTm,
    taOpt,
    taUsed,
    cycles: cyclesUsed,
    dntpMm: Number(dntpMm) || 0.8,
    primerNm: Number(primerNm) || 250,
    heteroDimerRisk,
    qualityNote: warnings.length
      ? `⚠ Atenção: ${warnings.join(' · ')}`
      : 'Par balanceado (ΔTm ≤ 3 °C, Tm ≥ 50 °C, baixo risco de dímeros/hairpin)'
  };
}

// Amplicon diagnóstico realista HBB (294 pb) para PCR-RFLP com DdeI: HbA cliva em 175 + 119 pb; HbS permanece 294 pb intacto.
const HBB_UPSTREAM_159 =
  'GTTGGTATCAAGGTTACAAGACAGGTTTAAGGAGACCAATAGAAACTGGGCATGTGGAGACAGAGAAGACTCTTGGGTTTCTGATAGGCACTGACTCTCTTTGCCTATTGGTCTATTTTCCCACCCTTGGGCAGGCTGCTGGTGGTCTACCCTTGGAC';
const HBB_EXON_WT_135 =
  'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGGCTGCTGGTGGTCTACCCTTGGACCCAGAGGTTCTTTGAGTCCT';
const HBB_EXON_MUT_135 =
  'ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGGCTGCTGGTGGTCTACCCTTGGACCCAGAGGTTCTTTGAGTCCT';

export const HBB_DIAGNOSTIC_RFLP = {
  label: 'HBB Diagnóstico PCR-RFLP (294 pb · DdeI)',
  wt: HBB_UPSTREAM_159 + HBB_EXON_WT_135,
  mut: HBB_UPSTREAM_159 + HBB_EXON_MUT_135
};

// Loci parálogos humanos da família beta-globina para análise comparativa de off-targets CRISPR
export const HBB_PARALOG_LOCI = [
  { label: 'HBD (δ-globina · parálogo)', seq: 'ATGGTGCATCTGACTCCTGAGGAGAAGACTGCTGTCAATGCCCTGTGGGGCAAAGTGAACGTG' },
  { label: 'HBG1 (γ-globina · parálogo)', seq: 'ATGGGTCATTTCACAGAGGAGGACAAGGCTACTATCACAAGCCTGTGGGGCAAGGTGAATGTG' }
];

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

export const GEL_LADDERS = {
  '50bp': { label: 'Ladder 50 pb (50–1000 pb)', frags: [1000, 750, 500, 300, 200, 150, 100, 50] },
  '100bp': { label: 'Ladder 100 pb (100–1500 pb)', frags: [1500, 1000, 700, 500, 300, 200, 100] },
  '1kb': { label: 'Ladder 1 kb (250–10000 pb)', frags: [10000, 6000, 3000, 1500, 1000, 500, 250] },
  '1kbplus': { label: 'Ladder 1 kb Plus (100–5000 pb)', frags: [5000, 3000, 1500, 1000, 500, 300, 200, 100] },
  page_ultralow: { label: 'Ultra-Low PAGE (10–300 pb)', frags: [300, 200, 150, 100, 50, 25, 10] }
};

export function simulateVirtualDigest(codingDna = '', enzymeName = 'DdeI (HbS RFLP)', topology = 'linear', secondEnzymeName = 'none') {
  const seq = String(codingDna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (!seq.length) return { cuts: [], fragments: [], topology, enzyme: enzymeName };
  const enz1 = GEL_ENZYMES.find(e => e.name === enzymeName) || GEL_ENZYMES[0];
  const enz2 = secondEnzymeName && secondEnzymeName !== 'none' && secondEnzymeName !== enz1.name
    ? GEL_ENZYMES.find(e => e.name === secondEnzymeName)
    : null;
  const activeEnzymes = enz2 ? [enz1, enz2] : [enz1];
  const cutSet = new Set();
  for (const enz of activeEnzymes) {
    const re = new RegExp(enz.regex.source, 'g');
    let m;
    while ((m = re.exec(seq)) !== null) {
      cutSet.add(m.index + enz.cutOffset);
      re.lastIndex = m.index + 1;
    }
  }
  const cuts = [...cutSet].sort((a, b) => a - b);
  const enzLabel = enz2 ? `${enz1.name} + ${enz2.name}` : enz1.name;
  const noteLabel = enz2 ? `Digestão dupla (${enz1.site} + ${enz2.site})` : enz1.note;
  if (!cuts.length) return { cuts: [], fragments: [seq.length], topology, enzyme: enzLabel, note: noteLabel };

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
  return { cuts, fragments, topology, enzyme: enzLabel, note: noteLabel };
}

export function computeGelMigration({
  lanes = [],
  matrix = 'agarose',
  gelPct = 2.0,
  runMin = 45,
  ladderKey = '100bp'
} = {}) {
  const mat = matrix === 'page' ? 'page' : 'agarose';
  const pct = mat === 'page'
    ? Math.max(5, Math.min(15, safeNumInput(gelPct, 10)))
    : Math.max(0.7, Math.min(4.0, safeNumInput(gelPct, 2.0)));
  const minutes = Math.max(15, Math.min(90, safeNumInput(runMin, 45)));
  const timeScale = minutes / 45;
  const ladObj = GEL_LADDERS[ladderKey] || (mat === 'page' ? GEL_LADDERS.page_ultralow : GEL_LADDERS['100bp']);

  const bpToRf = (bp) => {
    const logBp = Math.log10(Math.max(5, Number(bp) || 100));
    if (mat === 'page') {
      const topLog = 2.95 + 0.06 * (10 - pct);
      const denom = Math.max(1.35, 1.95 - 0.03 * (pct - 10));
      const rf = ((topLog - logBp) / denom) * timeScale;
      return Number(Math.max(0.03, rf).toFixed(4));
    }
    const topLog = 3.80 + 0.28 * (2.0 - pct);
    const denom = Math.max(1.55, 2.15 + 0.20 * (2.0 - pct));
    const rf = ((topLog - logBp) / denom) * timeScale;
    return Number(Math.max(0.03, rf).toFixed(4));
  };

  const bpbEquivBp = mat === 'page' ? Math.max(18, Math.round(80 - pct * 3.5)) : Math.max(80, Math.round(450 - pct * 120));
  const xcEquivBp = mat === 'page' ? Math.max(70, Math.round(260 - pct * 10)) : Math.max(900, Math.round(5200 - pct * 1100));
  const dyes = {
    bpbBp: bpbEquivBp,
    bpbRf: bpToRf(bpbEquivBp),
    xcBp: xcEquivBp,
    xcRf: bpToRf(xcEquivBp)
  };

  const allLanes = [{ label: 'Ladder', frags: ladObj.frags, isLadder: true }, ...lanes];
  const sampleFrags = lanes.flatMap(l => l.frags || []).filter(v => Number.isFinite(v) && v > 0);
  const runOffList = [];
  const coMigList = [];
  const resAlerts = [];

  const mappedLanes = allLanes.map((lane) => {
    const bands = (lane.frags || []).map((bp) => {
      const rf = bpToRf(bp);
      const runOff = rf > 1.0;
      if (!lane.isLadder && runOff) runOffList.push(`${lane.label}: ${bp} pb`);
      return { bp, rf, runOff };
    });
    if (!lane.isLadder) {
      for (let i = 0; i < bands.length; i++) {
        for (let j = i + 1; j < bands.length; j++) {
          if (bands[i].bp !== bands[j].bp && Math.abs(bands[i].rf - bands[j].rf) < 0.028) {
            coMigList.push(`${lane.label} (${bands[i].bp}/${bands[j].bp} pb)`);
          }
        }
      }
    }
    return { ...lane, bands };
  });

  if (runOffList.length) {
    resAlerts.push(`⚠ Run-off (saiu do gel): ${[...new Set(runOffList)].join(', ')} — aumente % ou reduza tempo`);
  }
  if (coMigList.length) {
    resAlerts.push(`⚠ Baixa resolução (co-migração): ${[...new Set(coMigList)].join(', ')}`);
  }
  if (mat === 'agarose' && pct < 1.5 && sampleFrags.some(b => b < 120)) {
    resAlerts.push('💡 Fragmentos <120 pb difusos em agarose <1,5%: tente ≥2,5% ou PAGE');
  } else if (mat === 'page' && sampleFrags.some(b => b > 1200)) {
    resAlerts.push('💡 Fragmentos >1200 pb retidos no topo em PAGE: tente Agarose 0,8–1,2%');
  }

  return {
    matrix: mat,
    gelPct: pct,
    runMin: minutes,
    ladderKey,
    ladderLabel: ladObj.label,
    dyes,
    lanes: mappedLanes,
    alerts: resAlerts
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CRISPR BASE EDITING (CBE C→T / ABE A→G) & OFF-TARGET SCANNER
 * ═══════════════════════════════════════════════════════════════ */
export function simulateBaseEditing(codingDna = '', target = null, editor = 'CBE') {
  const seq = String(codingDna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (!seq || !target) return { edited: seq, edits: [], summary: 'Selecione um alvo CRISPR primeiro.' };
  if (target.nuclease === 'cas12a' || /^TTT[ACG]/i.test(String(target.pam || ''))) {
    return {
      editor,
      edited: seq,
      edits: [],
      summary: 'Base Editing padrão (BE4/ABE8e) opera na janela nt 4–8 de SpCas9 (PAM NGG); para LbCas12a (PAM TTTV) utilize editores dCas12a dedicados (janela nt 8–13).'
    };
  }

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

export function scanCrisprOffTargets(dnaOrLoci = '', gRna = '', maxMismatches = 4, { nuclease = 'cas9' } = {}) {
  const guide = String(gRna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (guide.length !== 20) return [];

  const loci = Array.isArray(dnaOrLoci)
    ? dnaOrLoci.map((entry, idx) => ({
        label: entry?.label || `Locus ${idx + 1}`,
        seq: String(entry?.seq || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '')
      }))
    : [{
        label: 'Locus ativo',
        seq: String(dnaOrLoci || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '')
      }];

  const isCas12a = nuclease === 'cas12a';
  const hits = [];

  for (const locus of loci) {
    const seq = locus.seq;
    if (seq.length < (isCas12a ? 24 : 23)) continue;

    const evalStrand = (strandSeq, strand) => {
      if (isCas12a) {
        // LbCas12a: PAM 5'-TTTV-3' (4 nt) a montante de 20 nt de protospacer; Seed = primeiros 8 nt proximais ao PAM
        for (let i = 0; i <= strandSeq.length - 24; i++) {
          const pam = strandSeq.slice(i, i + 4);
          if (!/^TTT[ACG]$/.test(pam)) continue;
          const cand = strandSeq.slice(i + 4, i + 24);
          let mm = 0;
          let seedMm = 0;
          const mmPositions = [];
          for (let k = 0; k < 20; k++) {
            if (cand[k] !== guide[k]) {
              mm++;
              mmPositions.push(k + 1);
              if (k < 8) seedMm++;
            }
          }
          if (mm >= 1 && mm <= maxMismatches) {
            let risk = Math.pow(0.55, mm - seedMm) * Math.pow(0.25, seedMm);
            risk = Number((Math.min(1, risk) * 100).toFixed(1));
            hits.push({
              locus: locus.label,
              strand,
              pos1: strand === '+' ? i + 5 : seq.length - (i + 23),
              seq: cand,
              pam,
              mismatches: mm,
              seedMismatches: seedMm,
              mmPositions,
              riskPct: risk
            });
          }
        }
      } else {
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
              locus: locus.label,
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
      }
    };

    evalStrand(seq, '+');
    evalStrand(reverseComplementDna(seq), '-');
  }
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

  const rawTotal = pairs.reduce((acc, p) => acc + p.sum, 0);
  if (rawTotal <= 0) {
    return {
      valid: false,
      total: 0,
      order: '—',
      midGene: '—',
      phase: 'Indeterminada',
      parentalPair: '— (0)',
      dcoPair: '— (0)',
      d1Cm: 0,
      d2Cm: 0,
      haldane1Cm: 0,
      kosambi1Cm: 0,
      haldane2Cm: 0,
      kosambi2Cm: 0,
      c: 0,
      I: 0,
      lod1: 0,
      lod2: 0,
      significant: false,
      reason: 'Informe contagens maiores que zero nas classes fenotípicas para calcular ligação e LOD.'
    };
  }
  const total = rawTotal;
  const parental = pairs[0];
  const sco1 = pairs[1];
  const sco2 = pairs[2];
  const dco = pairs[3];
  const phase = (parental.a.g === 'ABC' || parental.a.g === 'abc')
    ? 'Acoplamento (ABC / abc)'
    : `Repulsão (${parental.a.g} / ${parental.b.g})`;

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
  const mapFn = (r) => {
    const rSafe = Math.min(0.495, Math.max(0, r));
    return {
      haldane: r >= 0.495 ? Infinity : Number((-50 * Math.log(1 - 2 * rSafe)).toFixed(1)),
      kosambi: r >= 0.495 ? Infinity : Number((25 * Math.log((1 + 2 * rSafe) / (1 - 2 * rSafe))).toFixed(1))
    };
  };
  const m1 = mapFn(r1);
  const m2 = mapFn(r2);

  return {
    valid: true,
    total,
    order,
    midGene,
    phase,
    parentalPair: `${parental.a.g}/${parental.b.g} (${parental.sum})`,
    dcoPair: `${dco.a.g}/${dco.b.g} (${dco.sum})`,
    d1Cm: Number((r1 * 100).toFixed(1)),
    d2Cm: Number((r2 * 100).toFixed(1)),
    haldane1Cm: m1.haldane,
    kosambi1Cm: m1.kosambi,
    haldane2Cm: m2.haldane,
    kosambi2Cm: m2.kosambi,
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
function normPdf(x) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

// Aproximação rápida de CDF normal padrão (Abramowitz & Stegun 7.1.26, erro < 1.5e-7)
function normCdf(x) {
  const sign = x < 0 ? -1 : 1;
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-z * z);
  return 0.5 * (1 + sign * erf);
}

// Resolve o ponto de truncamento normal x tal que i = φ(x) / (1 - Φ(x)) e devolve fator exato de Bulmer (1971) k = i(i - x)
function computeExactBulmerParams(intensityI) {
  let lo = -3.0;
  let hi = 3.5;
  for (let iter = 0; iter < 28; iter++) {
    const mid = 0.5 * (lo + hi);
    const pTail = Math.max(1e-9, 1 - normCdf(mid));
    const iMid = normPdf(mid) / pTail;
    if (iMid < intensityI) lo = mid;
    else hi = mid;
  }
  const x = 0.5 * (lo + hi);
  const pSel = Math.max(1e-6, 1 - normCdf(x));
  const k = Math.max(0.05, Math.min(0.99, intensityI * (intensityI - x)));
  return { x, pSel, k };
}

export function simulateBulmerEffect({ vA = 40, vD = 15, vE = 45, intensityI = 1.4, generations = 10 } = {}) {
  const numOr = (val, def) => (val !== '' && val !== null && val !== undefined && Number.isFinite(Number(val)) ? Number(val) : def);
  const iVal = Math.max(0.1, Math.min(2.8, numOr(intensityI, 1.4)));
  const { x, pSel, k } = computeExactBulmerParams(iVal);
  const vA0 = Math.max(0.1, numOr(vA, 40));
  const vNonA = Math.max(0, numOr(vD, 0)) + Math.max(0, numOr(vE, 45));
  const h2Init = vA0 / Math.max(1e-6, vA0 + vNonA);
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
    k: Number(k.toFixed(3)),
    xTrunc: Number(x.toFixed(2)),
    pSelectedPct: Number((pSel * 100).toFixed(1)),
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
  { code: 'PM6', group: 'PM', label: 'De novo presumida sem confirmação de paternidade/maternidade' },
  { code: 'PP1', group: 'PP', label: 'Cossegregação com a doença em múltiplos familiares afetados' },
  { code: 'PP2', group: 'PP', label: 'Missense em gene com baixa taxa de variação benigna' },
  { code: 'PP3', group: 'PP', label: 'Múltiplas linhas computacionais (REVEL/AlphaMissense/SpliceAI) deletérias' },
  { code: 'PP4', group: 'PP', label: 'Fenótipo do paciente altamente específico para o gene' },
  { code: 'BA1', group: 'BA', label: 'Frequência alélica > 5% em gnomAD (stand-alone benigna)' },
  { code: 'BS1', group: 'BS', label: 'Frequência alélica maior que o esperado para a prevalência da doença' },
  { code: 'BS2', group: 'BS', label: 'Observada em adulto saudável para doença de penetrância completa' },
  { code: 'BS3', group: 'BS', label: 'Estudo funcional bem estabelecido sem efeito deletério' },
  { code: 'BS4', group: 'BS', label: 'Falta de cossegregação em membros afetados da família' },
  { code: 'BP1', group: 'BP', label: 'Missense em gene onde apenas variantes truncantes causam doença' },
  { code: 'BP2', group: 'BP', label: 'Observada em trans com variante patogênica em AD ou em cis' },
  { code: 'BP3', group: 'BP', label: 'Indel in-frame em região repetitiva sem função conhecida' },
  { code: 'BP4', group: 'BP', label: 'Predição in silico concorda com efeito benigno / neutro' },
  { code: 'BP5', group: 'BP', label: 'Encontrada em caso com outra causa molecular definitiva' },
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
  const exclusivePairs = [
    ['PM2', 'BA1'], ['PP3', 'BP4'], ['PS3', 'BS3'], ['PP1', 'BS4'], ['PVS1', 'PP3'], ['PS2', 'PM6']
  ].filter(([a, b]) => set.has(a) && set.has(b));
  const conflictNote = exclusivePairs.length
    ? ` ⚠ Atenção: critérios conflitantes/redundantes (${exclusivePairs.map(([a, b]) => `${a}+${b}`).join(', ')}).`
    : '';
  // Sistema bayesiano Tavtigian et al. (2018/2020): Prior P = 0,10, O_PVSt = 350, PVS=+8, PS=+4, PM=+2, PP=+1, BP=-1, BS=-4, BA=-8
  const bayesPoints = pvs * 8 + ps * 4 + pm * 2 + pp - bp - bs * 4 - ba * 8;
  const priorOdds = 0.1 / 0.9;
  const postOdds = priorOdds * Math.pow(350, bayesPoints / 8);
  const posteriorProb = postOdds / (1 + postOdds);
  const posteriorPct = Number((posteriorProb * 100).toFixed(2));
  // Conflito forte real somente quando evidências patogênicas fortes/muito fortes (PVS/PS) colidem com benignas fortes (BA/BS)
  const hasStrongConflict =
    ((pvs >= 1 || ps >= 1) && (ba >= 1 || bs >= 1)) ||
    ((isPathogenic || isLikelyPathogenic) && (bs >= 1 || ba >= 1)) ||
    (ba >= 1 && (pvs >= 1 || ps >= 1 || pm >= 2));

  let tier = 'VUS';
  let label = 'Variante de Significado Incerto (VUS)';
  let tone = 'warn';
  let rule = 'Critérios insuficientes ou conflitantes para classificação definitiva.';

  if (hasStrongConflict) {
    tier = 'VUS';
    label = 'VUS (Evidências Conflitantes)';
    rule = `Evidências patogênicas e benignas fortes conflitantes → classificar como VUS (${bayesPoints} pts Tavtigian).${conflictNote}`;
  } else if (ba >= 1) {
    tier = 'B';
    label = 'Benigna (Classe 1)';
    tone = 'success';
    rule = `Critério BA1 (stand-alone > 5% populacional · ${bayesPoints} pts).${conflictNote}`;
  } else if (isPathogenic) {
    tier = 'P';
    label = 'Patogênica (Classe 5)';
    tone = 'danger';
    rule = `Regra ACMG atingida: ${pvs} PVS · ${ps} PS · ${pm} PM · ${pp} PP (Tavtigian ${bayesPoints} pts).${conflictNote}`;
  } else if (isLikelyPathogenic) {
    tier = 'LP';
    label = 'Provavelmente Patogênica (Classe 4)';
    tone = 'danger';
    rule = `Regra ACMG atingida: ${pvs} PVS · ${ps} PS · ${pm} PM · ${pp} PP (Tavtigian ${bayesPoints} pts).${conflictNote}`;
  } else if (isBenign) {
    tier = 'B';
    label = 'Benigna (Classe 1)';
    tone = 'success';
    rule = `Regra ACMG atingida: ${bs} BS (Tavtigian ${bayesPoints} pts).${conflictNote}`;
  } else if (isLikelyBenign) {
    tier = 'LB';
    label = 'Provavelmente Benigna (Classe 2)';
    tone = 'success';
    rule = `Regra ACMG atingida: ${bs} BS · ${bp} BP (Tavtigian ${bayesPoints} pts).${conflictNote}`;
  } else if (hasPathEv || hasBenEv) {
    rule = `Evidências parciais (${pvs} PVS, ${ps} PS, ${pm} PM, ${pp} PP | ${ba} BA, ${bs} BS, ${bp} BP · ${bayesPoints} pts) abaixo do limiar de classe.${conflictNote}`;
  }

  return {
    tier,
    label,
    tone,
    rule,
    bayesPoints,
    posteriorProb: Number(posteriorProb.toFixed(4)),
    posteriorPct,
    exclusivePairs,
    counts: { pvs, ps, pm, pp, ba, bs, bp }
  };
}

export function computeQpcrStandardCurve(effPct = 100) {
  const eff = Math.max(70, Math.min(125, safeNumInput(effPct, 100)));
  const slope = Number((-1 / Math.log10(1 + eff / 100)).toFixed(2));
  const r2 = eff >= 90 && eff <= 110 ? 0.997 : 0.968;
  const baseCt = 19.0;
  const points = [0, -1, -2, -3, -4].map(logDil => ({
    logDil,
    ct: Number((baseCt - slope * logDil).toFixed(2))
  }));
  return { eff, slope, r2, points };
}

export function computeMeltCurve({ tmAmplicon = 82.5, hasPrimerDimer = false } = {}) {
  const tm = safeNumInput(tmAmplicon, 82.5, { min: 68, max: 94 });
  const curve = [];
  for (let temp = 65; temp <= 95; temp += 0.5) {
    const mainPeak = Math.exp(-0.5 * ((temp - tm) / 1.15) ** 2);
    const dimerPeak = hasPrimerDimer ? 0.34 * Math.exp(-0.5 * ((temp - 73.5) / 1.05) ** 2) : 0;
    curve.push({
      temp: Number(temp.toFixed(1)),
      dFdT: Number((mainPeak + dimerPeak).toFixed(4))
    });
  }
  return { tmAmplicon: tm, hasPrimerDimer: Boolean(hasPrimerDimer), curve };
}

/* ═══════════════════════════════════════════════════════════════
 * 7. RT-qPCR (LIVAK ΔΔCt & PFAFFL 2001 c/ EFICIÊNCIAS INDEPENDENTES)
 * ═══════════════════════════════════════════════════════════════ */
export function computeQpcrDdct({
  ctTargetCtrl = 24.0,
  ctRefCtrl = 18.5,
  ctTargetTreat = 21.0,
  ctRefTreat = 18.6,
  efficiencyPct = 100,
  effTargetPct,
  effRefPct
} = {}) {
  const effT = Math.max(70, Math.min(125, Number(effTargetPct ?? efficiencyPct) || 100));
  const effR = Math.max(70, Math.min(125, Number(effRefPct ?? efficiencyPct) || 100));
  const eT = 1 + effT / 100; // 2.00 para E = 100%
  const eR = 1 + effR / 100;
  const dCtCtrl = Number((ctTargetCtrl - ctRefCtrl).toFixed(2));
  const dCtTreat = Number((ctTargetTreat - ctRefTreat).toFixed(2));
  const ddCt = Number((dCtTreat - dCtCtrl).toFixed(2));
  const dCtTarget = ctTargetCtrl - ctTargetTreat;
  const dCtRef = ctRefCtrl - ctRefTreat;
  const rawRatio = Math.pow(eT, dCtTarget) / Math.pow(eR, dCtRef);
  const foldChange = Number(rawRatio.toFixed(2));
  const log2Fc = Number((Math.log2(Math.max(1e-6, rawRatio))).toFixed(2));
  const miqeOk = effT >= 90 && effT <= 110 && effR >= 90 && effR <= 110;
  const miqeNote = miqeOk
    ? 'MIQE (90–110% ✓)'
    : `⚠ Alerta MIQE: eficiência fora da faixa 90–110% (Alvo=${effT}%, Ref=${effR}%)`;
  const direction = foldChange > 1.2
    ? `Superexpressão (${foldChange}× · +${log2Fc} log₂FC)`
    : (foldChange < 0.83
      ? `Repressão / Knockdown (${foldChange}× · ${log2Fc} log₂FC)`
      : `Expressão Basal Estável (${foldChange}×)`);
  return {
    dCtCtrl,
    dCtTreat,
    ddCt,
    foldChange,
    log2Fc,
    eff: effT,
    effTarget: effT,
    effRef: effR,
    method: (Math.abs(effT - 100) < 1e-6 && Math.abs(effR - 100) < 1e-6) ? 'Livak (2⁻ΔΔCt)' : 'Pfaffl (2001)',
    miqeOk,
    miqeNote,
    direction
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 8. INFERÊNCIA DE PADRÕES COMPATÍVEIS NO CONSTRUTOR NSGC
 * ═══════════════════════════════════════════════════════════════ */
export function inferCustomPedigreePatterns(members = []) {
  // members: [{ id, gen, sex: 'M'|'F', status: 'normal'|'affected'|'carrier', parents: [p1Id, p2Id] }]
  const byId = new Map(members.map(m => [m.id, m]));
  const affected = members.filter(m => m.status === 'affected');
  if (!affected.length) return ['Nenhum indivíduo afetado selecionado — clique nos símbolos para marcar afetados/portadores.'];

  const compat = [];
  let hasUnaffectedParentsOfAffected = false;
  let hasTwoAffectedParentsWithUnaffectedKid = false;
  let hasMaleToMale = false;
  let hasFatherAffectedToAllDaughters = true;
  let hasFatherAffectedWithKids = false;
  let hasMotherAffectedWithUnaffectedKid = false;
  let hasMotherAffectedWithUnaffectedSon = false;
  let hasAffectedDaughterWithUnaffectedFather = false;
  let hasFatherOnlyAffectedKid = false;
  const hasMaleCarrier = members.some(m => m.sex === 'M' && m.status === 'carrier');

  for (const m of members) {
    if (!m.parents || m.parents.length < 2) continue;
    const pA = byId.get(m.parents[0]);
    const pB = byId.get(m.parents[1]);
    if (!pA || !pB) continue;

    // Resolve pai e mãe dinamicamente por sexo (mesmo que usuário tenha invertido os sexos na árvore!)
    const dad = pA.sex === 'M' && pB.sex !== 'M' ? pA : (pB.sex === 'M' && pA.sex !== 'M' ? pB : pA);
    const mom = dad === pA ? pB : pA;

    if (m.status === 'affected' && dad.status !== 'affected' && mom.status !== 'affected') {
      hasUnaffectedParentsOfAffected = true;
    }
    if (dad.status === 'affected' && mom.status === 'affected' && m.status !== 'affected') {
      hasTwoAffectedParentsWithUnaffectedKid = true;
    }
    if (dad.status === 'affected') {
      hasFatherAffectedWithKids = true;
      if (m.status === 'affected' && mom.status !== 'affected') {
        hasFatherOnlyAffectedKid = true;
        if (m.sex === 'M' && mom.status !== 'carrier') hasMaleToMale = true;
      }
      if (m.sex === 'F' && m.status !== 'affected') hasFatherAffectedToAllDaughters = false;
    }
    if (mom.status === 'affected' && m.status !== 'affected') {
      hasMotherAffectedWithUnaffectedKid = true;
      if (m.sex === 'M') hasMotherAffectedWithUnaffectedSon = true;
    }
    if (m.sex === 'F' && m.status === 'affected' && dad.status !== 'affected') {
      hasAffectedDaughterWithUnaffectedFather = true;
    }
  }

  // AD: normalmente não pula geração (salvo penetrância incompleta)
  if (!hasUnaffectedParentsOfAffected) compat.push('Autossômica Dominante (AD)');
  // AR: excluída se dois pais afetados (aa × aa) tiverem filho não afetado
  if (!hasTwoAffectedParentsWithUnaffectedKid) {
    compat.push(hasUnaffectedParentsOfAffected ? 'Autossômica Recessiva (AR · fortemente sugerida)' : 'Autossômica Recessiva (AR · possível c/ casamentos de portadores)');
  }
  // XR: exclui homem portador assintomático (hemizigoto), pai→filho homem (sem mãe portadora/afetada), mãe XaXa com filho normal, filha afetada c/ pai normal, e pais XaY × XaXa c/ filho normal
  if (!hasMaleCarrier && !hasMaleToMale && !hasMotherAffectedWithUnaffectedSon && !hasAffectedDaughterWithUnaffectedFather && !hasTwoAffectedParentsWithUnaffectedKid) {
    compat.push('Ligada ao X Recessiva (XR)');
  }
  // XD: exclui homem portador assintomático, pai → filho homem (c/ mãe normal) e exige todas as filhas de pai afetado afetadas
  if (!hasMaleCarrier && !hasMaleToMale && !hasUnaffectedParentsOfAffected && (!hasFatherAffectedWithKids || hasFatherAffectedToAllDaughters)) {
    compat.push('Ligada ao X Dominante (XD)');
  }
  // MT: pai afetado (sem mãe afetada) nunca transmite; mãe afetada transmite para 100% da prole
  if (!hasFatherOnlyAffectedKid && !hasMotherAffectedWithUnaffectedKid && !hasUnaffectedParentsOfAffected) {
    compat.push('Mitocondrial (MT)');
  }
  if (!compat.length) {
    return ['Padrão atípico (possível penetrância incompleta, mutação de novo, heterogeneidade ou fenocópia)'];
  }
  return compat;
}

/* ═══════════════════════════════════════════════════════════════
 * 9. ALINHAMENTO PAIRWISE LIVRE (GOTOH AFIM + BLOSUM62 + SMITH-WATERMAN)
 * ═══════════════════════════════════════════════════════════════ */
const BLOSUM62_ORDER = 'ARNDCQEGHILKMFPSTWYV*';
const BLOSUM62_ROWS = [
  /* A */ [ 4,-1,-2,-2, 0,-1,-1, 0,-2,-1,-1,-1,-1,-2,-1, 1, 0,-3,-2, 0,-4],
  /* R */ [-1, 5, 0,-2,-3, 1, 0,-2, 0,-3,-2, 2,-1,-3,-2,-1,-1,-3,-2,-3,-4],
  /* N */ [-2, 0, 6, 1,-3, 0, 0, 0, 1,-3,-3, 0,-2,-3,-2, 1, 0,-4,-2,-3,-4],
  /* D */ [-2,-2, 1, 6,-3, 0, 2,-1,-1,-3,-4,-1,-3,-3,-1, 0,-1,-4,-3,-3,-4],
  /* C */ [ 0,-3,-3,-3, 9,-3,-4,-3,-3,-1,-1,-3,-1,-2,-3,-1,-1,-2,-2,-1,-4],
  /* Q */ [-1, 1, 0, 0,-3, 5, 2,-2, 0,-3,-2, 1, 0,-3,-1, 0,-1,-2,-1,-2,-4],
  /* E */ [-1, 0, 0, 2,-4, 2, 5,-2, 0,-3,-3, 1,-2,-3,-1, 0,-1,-3,-2,-2,-4],
  /* G */ [ 0,-2, 0,-1,-3,-2,-2, 6,-2,-4,-4,-2,-3,-3,-2, 0,-2,-2,-3,-3,-4],
  /* H */ [-2, 0, 1,-1,-3, 0, 0,-2, 8,-3,-3,-1,-2,-1,-2,-1,-2,-2, 2,-3,-4],
  /* I */ [-1,-3,-3,-3,-1,-3,-3,-4,-3, 4, 2,-3, 1, 0,-3,-2,-1,-3,-1, 3,-4],
  /* L */ [-1,-2,-3,-4,-1,-2,-3,-4,-3, 2, 4,-2, 2, 0,-3,-2,-1,-2,-1, 1,-4],
  /* K */ [-1, 2, 0,-1,-3, 1, 1,-2,-1,-3,-2, 5,-1,-3,-1, 0,-1,-3,-2,-2,-4],
  /* M */ [-1,-1,-2,-3,-1, 0,-2,-3,-2, 1, 2,-1, 5, 0,-2,-1,-1,-1,-1, 1,-4],
  /* F */ [-2,-3,-3,-3,-2,-3,-3,-3,-1, 0, 0,-3, 0, 6,-4,-2,-2, 1, 3,-1,-4],
  /* P */ [-1,-2,-2,-1,-3,-1,-1,-2,-2,-3,-3,-1,-2,-4, 7,-1,-1,-4,-3,-2,-4],
  /* S */ [ 1,-1, 1, 0,-1, 0, 0, 0,-1,-2,-2, 0,-1,-2,-1, 4, 1,-3,-2,-2,-4],
  /* T */ [ 0,-1, 0,-1,-1,-1,-1,-2,-2,-1,-1,-1,-1,-2,-1, 1, 5,-2,-2, 0,-4],
  /* W */ [-3,-3,-4,-4,-2,-2,-3,-2,-2,-3,-2,-3,-1, 1,-4,-3,-2,11, 2,-3,-4],
  /* Y */ [-2,-2,-2,-3,-2,-1,-2,-3, 2,-1,-1,-2,-1, 3,-3,-2,-2, 2, 7,-1,-4],
  /* V */ [ 0,-3,-3,-3,-1,-2,-2,-3,-3, 3, 1,-2, 1,-1,-2,-2, 0,-3,-1, 4,-4],
  /* * */ [-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4,-4, 1]
];
export const BLOSUM62 = Object.fromEntries(
  [...BLOSUM62_ORDER].map((aa1, i) => [
    aa1,
    Object.fromEntries([...BLOSUM62_ORDER].map((aa2, j) => [aa2, BLOSUM62_ROWS[i][j]]))
  ])
);

export function computePairwiseAlignment(rawA = '', rawB = '', {
  mode = 'dna',
  algorithm = 'global',
  gapOpen,
  gapExtend,
  gap,
  match = 2,
  mismatch = -1
} = {}) {
  const cleanRe = mode === 'protein' ? /[^ACDEFGHIKLMNPQRSTVWY*]/g : /[^ATCGU]/g;
  const prep = (s) => {
    const cleaned = String(s || '').replace(/^>.*$/gm, '').toUpperCase().replace(cleanRe, '');
    return (mode === 'dna' ? cleaned.replace(/U/g, 'T') : cleaned).slice(0, 260);
  };
  const a = prep(rawA);
  const b = prep(rawB);
  const n = a.length;
  const m = b.length;
  if (!n || !m) {
    return { valid: false, reason: 'Informe duas sequências válidas para alinhar.' };
  }

  const isLocal = algorithm === 'local';
  const gOpen = gapOpen !== undefined ? -Math.abs(Number(gapOpen)) : (gap !== undefined ? 0 : (mode === 'protein' ? -10 : -5));
  const gExt = gapExtend !== undefined ? -Math.abs(Number(gapExtend)) : (gap !== undefined ? -Math.abs(Number(gap)) : -1);

  const scorePair = (ca, cb) => {
    if (mode === 'protein') {
      return BLOSUM62[ca]?.[cb] ?? -4;
    }
    return ca === cb ? match : mismatch;
  };

  const NEG_INF = -1e8;
  const M = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  const Ix = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  const Iy = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));

  if (!isLocal) {
    M[0][0] = 0;
    Ix[0][0] = NEG_INF;
    Iy[0][0] = NEG_INF;
    for (let i = 1; i <= n; i++) {
      M[i][0] = NEG_INF;
      Ix[i][0] = gOpen + i * gExt;
      Iy[i][0] = NEG_INF;
    }
    for (let j = 1; j <= m; j++) {
      M[0][j] = NEG_INF;
      Ix[0][j] = NEG_INF;
      Iy[0][j] = gOpen + j * gExt;
    }
  }

  let bestScore = isLocal ? 0 : NEG_INF;
  let bestI = 0;
  let bestJ = 0;
  let bestState = 'M';

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sub = scorePair(a[i - 1], b[j - 1]);
      let mVal = Math.max(M[i - 1][j - 1], Ix[i - 1][j - 1], Iy[i - 1][j - 1]) + sub;
      let ixVal = Math.max(M[i - 1][j] + gOpen + gExt, Ix[i - 1][j] + gExt, Iy[i - 1][j] + gOpen + gExt);
      let iyVal = Math.max(M[i][j - 1] + gOpen + gExt, Iy[i][j - 1] + gExt, Ix[i][j - 1] + gOpen + gExt);
      if (isLocal) {
        mVal = Math.max(0, mVal);
        ixVal = Math.max(0, ixVal);
        iyVal = Math.max(0, iyVal);
        if (mVal > bestScore) { bestScore = mVal; bestI = i; bestJ = j; bestState = 'M'; }
      }
      M[i][j] = mVal;
      Ix[i][j] = ixVal;
      Iy[i][j] = iyVal;
    }
  }

  let i = isLocal ? bestI : n;
  let j = isLocal ? bestJ : m;
  let state = isLocal ? bestState : 'M';
  if (!isLocal) {
    const endVals = [
      ['M', M[n][m]],
      ['Ix', Ix[n][m]],
      ['Iy', Iy[n][m]]
    ].sort((x, y) => y[1] - x[1]);
    state = endVals[0][0];
    bestScore = endVals[0][1];
  }

  const outA = [];
  const outMid = [];
  const outB = [];
  let matches = 0;
  let conservative = 0;
  let mismatches = 0;
  let gaps = 0;

  while (isLocal ? (i > 0 && j > 0) : (i > 0 || j > 0)) {
    if (isLocal && state === 'M' && M[i][j] === 0) break;
    if (isLocal && state === 'Ix' && Ix[i][j] === 0) break;
    if (isLocal && state === 'Iy' && Iy[i][j] === 0) break;

    if (state === 'M' && i > 0 && j > 0) {
      const ca = a[i - 1];
      const cb = b[j - 1];
      const sub = scorePair(ca, cb);
      const prev = M[i][j] - sub;
      outA.push(ca);
      outB.push(cb);
      if (ca === cb) {
        outMid.push('|');
        matches++;
      } else if (mode === 'protein' && sub > 0) {
        outMid.push(':');
        conservative++;
      } else {
        outMid.push('.');
        mismatches++;
      }
      if (prev === M[i - 1][j - 1]) state = 'M';
      else if (prev === Ix[i - 1][j - 1]) state = 'Ix';
      else state = 'Iy';
      i--;
      j--;
      if (isLocal && prev === 0 && M[i][j] === 0) break;
    } else if (state === 'Ix' && i > 0) {
      outA.push(a[i - 1]);
      outMid.push(' ');
      outB.push('-');
      gaps++;
      const cur = Ix[i][j];
      if (cur === Ix[i - 1][j] + gExt) state = 'Ix';
      else if (cur === M[i - 1][j] + gOpen + gExt) state = 'M';
      else state = 'Iy';
      i--;
    } else if (j > 0) {
      outA.push('-');
      outMid.push(' ');
      outB.push(b[j - 1]);
      gaps++;
      const cur = Iy[i][j];
      if (cur === Iy[i][j - 1] + gExt) state = 'Iy';
      else if (cur === M[i][j - 1] + gOpen + gExt) state = 'M';
      else state = 'Ix';
      j--;
    } else {
      break;
    }
  }

  const alignedA = outA.reverse().join('');
  const midline = outMid.reverse().join('');
  const alignedB = outB.reverse().join('');
  const length = Math.max(1, alignedA.length);
  const noLocalHit = isLocal && bestScore <= 0;
  const startA = noLocalHit ? 0 : (i + 1);
  const endA = noLocalHit ? 0 : (isLocal ? bestI : n);
  const startB = noLocalHit ? 0 : (j + 1);
  const endB = noLocalHit ? 0 : (isLocal ? bestJ : m);

  return {
    valid: true,
    mode,
    algorithm: isLocal ? 'local' : 'global',
    matrixLabel: mode === 'protein' ? 'BLOSUM62' : 'DNA +2/−1',
    gapOpen: gOpen,
    gapExtend: gExt,
    startA,
    endA,
    startB,
    endB,
    alignedA,
    midline,
    alignedB,
    score: bestScore,
    length: alignedA.length,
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
  const haplotypesN = 2 * Math.max(1, Number(N) || 500);
  const chi2 = haplotypesN * r2;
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
    haplotypesN,
    chi2: Number(chi2.toFixed(2)),
    significant: chi2 >= 3.84,
    r: rec,
    halfLife,
    trajectory
  };
}
