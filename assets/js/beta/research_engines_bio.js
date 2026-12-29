/**
 * assets/js/beta/research_engines_bio.js
 * Motores puros de Biologia Molecular & Bioinformática (Primers SantaLucia, Gel/RFLP, Base Editing/Off-targets e Pairwise BLOSUM62).
 */

import { reverseComplementDna, computeSantaLuciaTm } from '../shared/bioinformatics.js';

export { computeSantaLuciaTm };

/* ═══════════════════════════════════════════════════════════════
 * 1. DESIGNER DE PRIMERS PCR — SANTALUCIA & HICKS (2004) + [Mg²⁺]
 * ═══════════════════════════════════════════════════════════════ */
export function safeNumInput(rawOrEl, fallback, { min = -Infinity, max = Infinity } = {}) {
  const raw = rawOrEl && typeof rawOrEl === 'object' && 'value' in rawOrEl ? rawOrEl.value : rawOrEl;
  if (raw === '' || raw === null || raw === undefined) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function scorePrimerCandidate(fwd, rev, heteroDimerRisk) {
  const deltaTm = Math.abs(fwd.tm - rev.tm);
  const meanTm = (fwd.tm + rev.tm) / 2;
  let score = 100;
  score -= deltaTm * 6;
  score -= Math.abs(meanTm - 60) * 1.6;
  for (const p of [fwd, rev]) {
    if (p.gcPct < 40 || p.gcPct > 60) score -= Math.min(Math.abs(p.gcPct - 40), Math.abs(p.gcPct - 60)) * 0.9;
    const end2 = (p.seq.slice(-2).match(/[GC]/g) || []).length;
    if (end2 === 1 || end2 === 2) score += 3;
    if (p.gc3Run) score -= 10;
    if (p.selfDimerRisk) score -= 12;
    if (p.hairpinRisk) score -= 10;
    if (/([ATCG])\1{3,}/.test(p.seq)) score -= 8;
  }
  if (heteroDimerRisk) score -= 14;
  return Number(Math.max(0, Math.min(100, score)).toFixed(1));
}

export function designPrimerPair(codingDna = '', { targetLen = 18, naMm = 50, mgMm = 1.5, dntpMm = 0.8, primerNm = 250, taOverride = null, cycles = 30, exactEnds = false } = {}) {
  const clean = String(codingDna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (clean.length < 28) {
    return { valid: false, reason: 'Sequência codificante precisa ter pelo menos 28 nt para desenhar um par de primers (use HBB 57 nt ou "HBB Diagnóstico (294 pb)").' };
  }
  const len = Math.max(12, Math.min(26, Math.min(targetLen, Math.floor(clean.length / 2))));
  const tmOpts = { naMm, mgMm, dntpMm, primerNm };

  const evalPair = (fStart, fLen, rEnd, rLen) => {
    const fSeq = clean.slice(fStart, fStart + fLen);
    const rSeq = reverseComplementDna(clean.slice(rEnd - rLen, rEnd));
    const f = computeSantaLuciaTm(fSeq, tmOpts);
    const r = computeSantaLuciaTm(rSeq, tmOpts);
    const hRisk = reverseComplementDna(rSeq).includes(fSeq.slice(-4)) || reverseComplementDna(fSeq).includes(rSeq.slice(-4));
    const score = scorePrimerCandidate(f, r, hRisk);
    return { fwdStart: fStart, revEnd: rEnd, ampliconBp: rEnd - fStart, fwd: f, rev: r, heteroDimerRisk: hRisk, primerScore: score };
  };

  let best = evalPair(0, len, clean.length, len);
  const candidates = [best];
  if (!exactEnds && clean.length >= 60) {
    const maxShift = Math.min(18, Math.floor(clean.length * 0.12));
    const lens = [...new Set([len, Math.max(18, Math.min(24, len + 2)), Math.max(18, Math.min(24, len - 2))])];
    const step = maxShift > 8 ? 3 : 2;
    for (let fs = 0; fs <= maxShift; fs += step) {
      for (let re = clean.length; re >= clean.length - maxShift; re -= step) {
        if (re - fs < Math.max(48, Math.floor(clean.length * 0.72))) continue;
        for (const fl of lens) {
          if (fs + fl >= re - fl) continue;
          const cand = evalPair(fs, fl, re, fl);
          candidates.push(cand);
          if (cand.primerScore > best.primerScore) best = cand;
        }
      }
    }
  }
  candidates.sort((a, b) => b.primerScore - a.primerScore);
  const topCandidates = candidates.slice(0, 3).map((c) => ({
    fwdSeq: c.fwd.seq, revSeq: c.rev.seq, fwdTm: c.fwd.tm, revTm: c.rev.tm, ampliconBp: c.ampliconBp, primerScore: c.primerScore
  }));

  const { fwd, rev, heteroDimerRisk, ampliconBp, fwdStart, revEnd, primerScore } = best;
  const deltaTm = Number(Math.abs(fwd.tm - rev.tm).toFixed(1));
  const taOpt = Number((Math.min(fwd.tm, rev.tm) - 3).toFixed(1));
  const hasManualTa = taOverride !== null && taOverride !== undefined && taOverride !== '' && Number.isFinite(Number(taOverride)) && Number(taOverride) > 0;
  const taUsed = hasManualTa ? Number(Number(taOverride).toFixed(1)) : taOpt;
  const cyclesUsed = Math.max(15, Math.min(45, Math.round(Number(cycles) || 30)));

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
    ampliconBp,
    fwdStart,
    revEnd,
    primerScore,
    candidates: topCandidates,
    fwd,
    rev,
    deltaTm,
    taOpt,
    taUsed,
    cycles: cyclesUsed,
    dntpMm: Number.isFinite(Number(dntpMm)) ? Math.max(0, Number(dntpMm)) : 0.8,
    primerNm: Number.isFinite(Number(primerNm)) && Number(primerNm) > 0 ? Number(primerNm) : 250,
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
    const maxSiteLen = Math.max(4, String(enz.site || '').length || 8);
    const scanSeq = topology === 'circular' && seq.length > 1
      ? seq + seq.slice(0, Math.min(seq.length - 1, maxSiteLen - 1))
      : seq;
    const re = new RegExp(enz.regex.source, 'g');
    let m;
    while ((m = re.exec(scanSeq)) !== null) {
      if (m.index < seq.length) {
        const rawCut = m.index + enz.cutOffset;
        cutSet.add(topology === 'circular' ? ((rawCut % seq.length) + seq.length) % seq.length : rawCut);
      }
      re.lastIndex = m.index + 1;
    }
  }
  const cuts = [...cutSet].sort((a, b) => a - b);
  const enzLabel = enz2 ? `${enz1.name} + ${enz2.name}` : enz1.name;
  const noteLabel = enz2 ? `Digestão dupla (${enz1.site} + ${enz2.site})` : enz1.note;
  if (!cuts.length) {
    return {
      cuts: [],
      fragments: [seq.length],
      topology,
      isSupercoiled: topology === 'circular',
      enzyme: enzLabel,
      note: topology === 'circular' ? `${noteLabel} · cccDNA superenovelado (migração aparente ~0,72×)` : noteLabel
    };
  }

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
  ladderKey = '100bp',
  voltage = 100
} = {}) {
  const mat = matrix === 'page' ? 'page' : 'agarose';
  const pct = mat === 'page'
    ? Math.max(5, Math.min(15, safeNumInput(gelPct, 10)))
    : Math.max(0.7, Math.min(4.0, safeNumInput(gelPct, 2.0)));
  const minutes = Math.max(15, Math.min(90, safeNumInput(runMin, 45)));
  const volts = Math.max(60, Math.min(150, safeNumInput(voltage, 100)));
  const timeScale = (minutes / 45) * (volts / 100);
  const ladObj = GEL_LADDERS[ladderKey] || (mat === 'page' ? GEL_LADDERS.page_ultralow : GEL_LADDERS['100bp']);

  const bpToRf = (bp) => {
    const bpVal = Math.max(5, Number(bp) || 100);
    if (mat === 'page') {
      const logBp = Math.log10(bpVal);
      const topLog = 2.95 + 0.06 * (10 - pct);
      const denom = Math.max(1.35, 1.95 - 0.03 * (pct - 10));
      const rf = ((topLog - logBp) / denom) * timeScale;
      return Number(Math.max(0.03, rf).toFixed(4));
    }
    // Curva Ferguson/Ogston estritamente monotônica e independente do ladderKey
    const bp50 = 420 * Math.pow(2.0 / pct, 1.35);
    const rf = (1.12 * timeScale) / (1 + Math.pow(bpVal / bp50, 0.62));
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
      const effBp = lane.isSupercoiled ? Math.max(10, Math.round(bp * 0.72)) : bp;
      const rf = bpToRf(effBp);
      const runOff = rf > 1.0;
      if (!lane.isLadder && runOff) runOffList.push(`${lane.label}: ${bp} pb`);
      return { bp, rf, runOff, isSupercoiled: Boolean(lane.isSupercoiled) };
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
    voltage: volts,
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
  const bystanderRisk = edits.length > 1;
  const bystanderWarn = bystanderRisk
    ? ` ⚠ Risco de bystander editing (${edits.length} bases na janela nt 4–8).`
    : '';
  const summary = edits.length
    ? `${label}: ${edits.length} edição(ões) sem DSB na janela nt 4–8 → ${edits.map(e => `nt ${e.pos1} (${e.from}→${e.to}, pos. gRNA ${e.winPos})`).join(', ')}.${bystanderWarn}`
    : `${label}: nenhuma base-alvo (${editor === 'ABE' ? 'A' : 'C'}) encontrada na janela ativa nt 4–8 deste protospacer.`;
  return { edited: arr.join(''), edits, bystanderRisk, summary };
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
          if ((mm >= 1 || (!locus.isSelf && mm === 0)) && mm <= maxMismatches) {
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
          if ((mm >= 1 || (!locus.isSelf && mm === 0)) && mm <= maxMismatches) {
            // Score heurístico inspirado em CFD (Doench 2016): penaliza mais mismatches na Seed e PAM NAG
            let risk = Math.pow(0.55, mm - seedMm) * Math.pow(0.25, seedMm) * (pam.endsWith('GG') ? 1 : 0.25);
            risk = Number((Math.min(1, risk) * 100).toFixed(1));
            hits.push({
              locus: locus.label,
              strand,
              pos1: strand === '+' ? i + 1 : seq.length - (i + 19),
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
  const MAX_LEN = 420;
  const prep = (s) => {
    const cleaned = String(s || '').replace(/^>.*$/gm, '').toUpperCase().replace(cleanRe, '');
    return mode === 'dna' ? cleaned.replace(/U/g, 'T') : cleaned;
  };
  const fullA = prep(rawA);
  const fullB = prep(rawB);
  const origLenA = fullA.length;
  const origLenB = fullB.length;
  const truncated = origLenA > MAX_LEN || origLenB > MAX_LEN;
  const a = fullA.slice(0, MAX_LEN);
  const b = fullB.slice(0, MAX_LEN);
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
    truncated,
    origLenA,
    origLenB,
    maxLen: MAX_LEN,
    matches,
    conservative,
    mismatches,
    gaps,
    identityPct: Number(((matches / length) * 100).toFixed(1)),
    similarityPct: Number((((matches + conservative) / length) * 100).toFixed(1)),
    gapsPct: Number(((gaps / length) * 100).toFixed(1))
  };
}
