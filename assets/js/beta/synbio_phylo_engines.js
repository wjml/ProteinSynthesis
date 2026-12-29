/**
 * assets/js/beta/synbio_phylo_engines.js
 * Motores puros de Biologia Sintética e Filogenética Molecular (v150):
 * - CAI (Sharp & Li 1987) e Otimização de Códons preservando 100% da proteína
 * - Montagem Golden Gate Type IIS (BsaI, BsmBI, BbsI, SapI)
 * - Exportação e Parse de registros GenBank (.gb)
 * - Alinhamento Múltiplo (Star-MSA), Entropia de Shannon, p-distance & Jukes-Cantor
 * - Razão dN/dS (Nei-Gojobori 1986) e Árvore Neighbor-Joining (Saitou & Nei 1987) em Newick
 */

import { CODON_TABLE, translateRna } from '../shared/bioinformatics.js';

const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };
const cleanDna = (s) => String(s || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
const revComp = (seq) => cleanDna(seq).split('').reverse().map((b) => COMP[b] || 'N').join('');

// Pesos relativos de adaptabilidade (w_i em (0, 1]) baseados em tabelas de uso de códons (Sharp & Li / Kazusa)
export const CODON_WEIGHT_TABLES = {
  ecoli: {
    TTT: 0.45, TTC: 1.00, TTA: 0.13, TTG: 0.13, CTT: 0.12, CTC: 0.12, CTA: 0.04, CTG: 1.00,
    ATT: 0.58, ATC: 1.00, ATA: 0.07, ATG: 1.00, GTT: 0.69, GTC: 0.35, GTA: 0.45, GTG: 1.00,
    TCT: 0.85, TCC: 0.86, TCA: 0.45, TCG: 0.55, AGT: 0.52, AGC: 1.00,
    CCT: 0.30, CCC: 0.22, CCA: 0.36, CCG: 1.00, ACT: 0.42, ACC: 1.00, ACA: 0.30, ACG: 0.62,
    GCT: 0.47, GCC: 0.78, GCA: 0.62, GCG: 1.00, TAT: 0.72, TAC: 1.00,
    CAT: 0.68, CAC: 1.00, CAA: 0.52, CAG: 1.00, AAT: 0.55, AAC: 1.00,
    AAA: 1.00, AAG: 0.31, GAT: 1.00, GAC: 0.62, GAA: 1.00, GAG: 0.45,
    TGT: 0.78, TGC: 1.00, TGG: 1.00,
    CGT: 1.00, CGC: 0.96, CGA: 0.16, CGG: 0.24, AGA: 0.10, AGG: 0.06,
    GGT: 0.85, GGC: 1.00, GGA: 0.25, GGG: 0.36
  },
  yeast: {
    TTT: 0.69, TTC: 1.00, TTA: 0.94, TTG: 1.00, CTT: 0.44, CTC: 0.20, CTA: 0.49, CTG: 0.38,
    ATT: 1.00, ATC: 0.57, ATA: 0.59, ATG: 1.00, GTT: 1.00, GTC: 0.53, GTA: 0.53, GTG: 0.49,
    TCT: 1.00, TCC: 0.60, TCA: 0.80, TCG: 0.36, AGT: 0.60, AGC: 0.41,
    CCT: 0.74, CCC: 0.37, CCA: 1.00, CCG: 0.29, ACT: 1.00, ACC: 0.63, ACA: 0.88, ACG: 0.39,
    GCT: 1.00, GCC: 0.60, GCA: 0.76, GCG: 0.29, TAT: 1.00, TAC: 0.78,
    CAT: 1.00, CAC: 0.57, CAA: 1.00, CAG: 0.44, AAT: 1.00, AAC: 0.69,
    AAA: 1.00, AAG: 0.73, GAT: 1.00, GAC: 0.54, GAA: 1.00, GAG: 0.42,
    TGT: 1.00, TGC: 0.59, TGG: 1.00,
    CGT: 0.30, CGC: 0.12, CGA: 0.14, CGG: 0.08, AGA: 1.00, AGG: 0.43,
    GGT: 1.00, GGC: 0.41, GGA: 0.45, GGG: 0.25
  },
  human: {
    TTT: 0.87, TTC: 1.00, TTA: 0.19, TTG: 0.33, CTT: 0.33, CTC: 0.49, CTA: 0.18, CTG: 1.00,
    ATT: 0.77, ATC: 1.00, ATA: 0.36, ATG: 1.00, GTT: 0.39, GTC: 0.52, GTA: 0.25, GTG: 1.00,
    TCT: 0.78, TCC: 0.90, TCA: 0.63, TCG: 0.23, AGT: 0.62, AGC: 1.00,
    CCT: 0.89, CCC: 1.00, CCA: 0.86, CCG: 0.35, ACT: 0.69, ACC: 1.00, ACA: 0.80, ACG: 0.32,
    GCT: 0.66, GCC: 1.00, GCA: 0.57, GCG: 0.27, TAT: 0.79, TAC: 1.00,
    CAT: 0.72, CAC: 1.00, CAA: 0.36, CAG: 1.00, AAT: 0.89, AAC: 1.00,
    AAA: 0.76, AAG: 1.00, GAT: 0.87, GAC: 1.00, GAA: 0.73, GAG: 1.00,
    TGT: 0.84, TGC: 1.00, TGG: 1.00,
    CGT: 0.38, CGC: 0.89, CGA: 0.51, CGG: 0.96, AGA: 1.00, AGG: 0.98,
    GGT: 0.48, GGC: 1.00, GGA: 0.73, GGG: 0.73
  }
};

// Agrupamento de códons sinônimos (DNA) por aminoácido
const SYNONYMOUS_CODONS = {};
for (const [rnaCodon, info] of Object.entries(CODON_TABLE)) {
  const dnaCodon = rnaCodon.replace(/U/g, 'T');
  if (!SYNONYMOUS_CODONS[info.aa]) SYNONYMOUS_CODONS[info.aa] = [];
  SYNONYMOUS_CODONS[info.aa].push(dnaCodon);
}

const STOP_CODONS = new Set(['TAA', 'TAG', 'TGA']);
const MITO_STOP_CODONS = new Set(['TAA', 'TAG', 'AGA', 'AGG']);

export function computeCodonAdaptationIndex(codingDna = '', organism = 'ecoli', { sourceGeneticCode = 'standard' } = {}) {
  const org = CODON_WEIGHT_TABLES[organism] ? organism : 'ecoli';
  const weights = CODON_WEIGHT_TABLES[org];
  const stopSet = sourceGeneticCode === 'mito_vert' ? MITO_STOP_CODONS : STOP_CODONS;
  const dna = cleanDna(codingDna);
  let sumLn = 0;
  let counted = 0;
  let totalCodons = 0;
  const lowCodonPositions = [];

  for (let i = 0; i + 3 <= dna.length; i += 3) {
    const codon = dna.slice(i, i + 3);
    if (stopSet.has(codon)) break;
    totalCodons++;
    const w = weights[codon];
    if (!w) continue;
    // Sharp & Li: Met (ATG) e Trp (TGG) possuem apenas 1 códon (w=1)
    if (codon !== 'ATG' && codon !== 'TGG') {
      sumLn += Math.log(w);
      counted++;
      if (w < 0.25) lowCodonPositions.push({ codonIndex: totalCodons, codon, weight: w });
    }
  }
  const cai = counted > 0 ? Math.exp(sumLn / counted) : (totalCodons > 0 ? 1 : 0);
  const gcCount = (dna.match(/[GC]/g) || []).length;
  const gcPct = dna.length ? Number(((gcCount / dna.length) * 100).toFixed(1)) : 0;
  return {
    organism: org,
    cai: Number(cai.toFixed(4)),
    codonCount: totalCodons,
    gcPct,
    lowCodonPositions
  };
}

export function optimizeCodonUsage(codingDna = '', organism = 'ecoli', { avoidSites = ['GAATTC', 'GGATCC', 'GGTCTC'], sourceGeneticCode = 'standard' } = {}) {
  const org = CODON_WEIGHT_TABLES[organism] ? organism : 'ecoli';
  const weights = CODON_WEIGHT_TABLES[org];
  const isMitoSrc = sourceGeneticCode === 'mito_vert';
  const stopSet = isMitoSrc ? MITO_STOP_CODONS : STOP_CODONS;
  const dna = cleanDna(codingDna);
  const beforeStats = computeCodonAdaptationIndex(dna, org, { sourceGeneticCode });
  const beforeRna = dna.replace(/T/g, 'U');
  const proteinBefore = translateRna(beforeRna, 0, isMitoSrc ? 'mito_vert' : 'standard').protein.map((r) => r.aa).join('');

  // Monta lista ordenada de sinônimos por peso decrescente
  const rankedByAa = {};
  for (const [aa, list] of Object.entries(SYNONYMOUS_CODONS)) {
    rankedByAa[aa] = [...list].sort((a, b) => (weights[b] || 0) - (weights[a] || 0));
  }

  const codons = [];
  let trailingStop = '';
  for (let i = 0; i + 3 <= dna.length; i += 3) {
    const c = dna.slice(i, i + 3);
    if (stopSet.has(c)) {
      trailingStop = isMitoSrc ? 'TAA' : c;
      break;
    }
    let aa = null;
    if (isMitoSrc && c === 'TGA') aa = 'W';
    else if (isMitoSrc && c === 'ATA') aa = 'M';
    else aa = CODON_TABLE[c.replace(/T/g, 'U')]?.aa || null;
    if (!aa) continue;
    const best = rankedByAa[aa]?.[0] || c;
    codons.push({ aa, codon: best, rankIdx: 0 });
  }

  const forbidden = [];
  for (const s of (avoidSites || [])) {
    const clean = cleanDna(s);
    if (clean.length >= 4) {
      forbidden.push(clean);
      const rc = revComp(clean);
      if (rc !== clean) forbidden.push(rc);
    }
  }

  let sitesRemoved = 0;
  for (let iter = 0; iter < 60 && forbidden.length > 0; iter++) {
    const seq = codons.map((x) => x.codon).join('') + trailingStop;
    let fixedInPass = false;
    for (const site of forbidden) {
      const idx = seq.indexOf(site);
      if (idx < 0) continue;
      const startCodon = Math.floor(idx / 3);
      const endCodon = Math.min(codons.length - 1, Math.floor((idx + site.length - 1) / 3));
      let replaced = false;
      for (let ci = startCodon; ci <= endCodon; ci++) {
        const alts = rankedByAa[codons[ci].aa] || [];
        for (let r = codons[ci].rankIdx + 1; r < alts.length; r++) {
          const prev = codons[ci].codon;
          codons[ci].codon = alts[r];
          const testSeq = codons.map((x) => x.codon).join('') + trailingStop;
          if (!testSeq.slice(Math.max(0, idx - 6), idx + site.length + 6).includes(site)) {
            codons[ci].rankIdx = r;
            sitesRemoved++;
            replaced = true;
            fixedInPass = true;
            break;
          }
          codons[ci].codon = prev;
        }
        if (replaced) break;
      }
      if (fixedInPass) break;
    }
    if (!fixedInPass) break;
  }

  const optimizedDna = codons.map((x) => x.codon).join('') + trailingStop;
  const afterStats = computeCodonAdaptationIndex(optimizedDna, org);
  const proteinAfter = translateRna(optimizedDna.replace(/T/g, 'U'), 0, 'standard').protein.map((r) => r.aa).join('');
  const remainingSites = forbidden.filter((site) => optimizedDna.includes(site));

  return {
    organism: org,
    originalDna: dna,
    optimizedDna,
    caiBefore: beforeStats.cai,
    caiAfter: afterStats.cai,
    gcBefore: beforeStats.gcPct,
    gcAfter: afterStats.gcPct,
    gcWarning: afterStats.gcPct < 35 || afterStats.gcPct > 65,
    proteinBefore,
    proteinAfter,
    proteinPreserved: proteinBefore === proteinAfter,
    sitesRemoved,
    remainingSites
  };
}

const TYPE_IIS_ENZYMES = {
  BsaI: { site: 'GGTCTC', overhangLen: 4 },
  BsmBI: { site: 'CGTCTC', overhangLen: 4 },
  BbsI: { site: 'GAAGAC', overhangLen: 4 },
  SapI: { site: 'GCTCTTC', overhangLen: 3 }
};

export const GOLDEN_GATE_PRESETS = Object.freeze({
  moclo_valid: {
    label: 'MoClo Válido (Promotor + RBS + eGFP + Term)',
    enzyme: 'BsaI',
    parts: [
      { name: 'Promotor J23100', sequence: 'GGAGTTGACGGCTAGCTCAGTCCTAGGTACAGTGCTAGCTACT', overhang5: 'GGAG', overhang3: 'TACT' },
      { name: 'RBS B0034', sequence: 'TACTAAAGAGGAGAAATACTAGAATG', overhang5: 'TACT', overhang3: 'AATG' },
      { name: 'CDS eGFP (dom.)', sequence: 'AATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGGCTT', overhang5: 'AATG', overhang3: 'GCTT' },
      { name: 'Terminador B0015', sequence: 'GCTTCCAGGCATCAAATAAAACGAAAGGCTCAGTCGAAAGCGCT', overhang5: 'GCTT', overhang3: 'CGCT' },
      { name: 'Backbone pUC', sequence: 'CGCTGTCAGACCAAGTTTACTCATATATACTTTAGATTGGAG', overhang5: 'CGCT', overhang3: 'GGAG' }
    ]
  },
  moclo_internal_bsai: {
    label: 'Falha: Sítio BsaI Interno na CDS (Não Domesticada)',
    enzyme: 'BsaI',
    parts: [
      { name: 'Promotor J23100', sequence: 'GGAGTTGACGGCTAGCTCAGTCCTAGGTACAGTGCTAGCTACT', overhang5: 'GGAG', overhang3: 'TACT' },
      { name: 'CDS c/ BsaI (GGTCTC)', sequence: 'TACTATGGTGAGCAAGGGTCTCGAGCTGTTCACCGGGGCTT', overhang5: 'TACT', overhang3: 'GCTT' },
      { name: 'Terminador + Vetor', sequence: 'GCTTCCAGGCATCAAATAAAACGAAAGGCTCAGTCGAAGGAG', overhang5: 'GCTT', overhang3: 'GGAG' }
    ]
  }
});

export const PHYLO_PRESETS = Object.freeze({
  hbb_orthologs: {
    label: 'Ortólogos HBB (Seleção Purificadora · ω < 0,3)',
    fasta: [
      '>Humano_HBB', 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAAC',
      '>Chimpanze_HBB', 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAAC',
      '>Camundongo_HBB', 'ATGGTGCACCTGACTGATGCTGAGAAGTCTGCTGTCTCTTGCCTGTGGGGAAAGGTGAAC',
      '>Bovino_HBB', 'ATGCTGACTGCTGAGGAGAAGGCTGCCGTCACCGCCTTTTGGGGCAAGGTGAAAGTGGA',
      '>PeixeZebra_HBB', 'ATGGTTGAGTGGACAGATGCCGAGCGCACCGCCATCCTGGGTCTGTGGGGCAAAGTGAAC'
    ].join('\n'),
    cdsA: 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAAC',
    cdsB: 'ATGGTACATCTTACCCCAGAAGAAAAATCAGCAGTGACAGCATTATGGGGAAAAGTTAAT'
  },
  antigen_positive: {
    label: 'Domínio Antigênico (Seleção Positiva · ω > 1,5)',
    fasta: [
      '>Cepa_Ancestral', 'ATGAACCTGACCAAGGTCTACGAGGACTTCCAGAACCTGATCGGCAAGACCTTC',
      '>Cepa_Alpha', 'ATGAACCTGACCAAGATCTTCGAGGACTTCCGGAACCTGATCCGCAAGACCTTC',
      '>Cepa_Beta', 'ATGAACCAGACCAAGATCTTCAAGGACTTCCAGAACCTGATCCGCAACACCTTC',
      '>Cepa_Delta', 'ATGAACCAGACCAAGATCTTCAAGGACTTCCGGAACCTGATCCGCAGCACCTTC'
    ].join('\n'),
    cdsA: 'ATGAACCTGACCAAGGTCTACGAGGACTTCCAGAACCTGATCGGCAAGACCTTC',
    cdsB: 'ATGAACCAGACCAAGATCTTCAAGGACTTCCGGAACCTGATCCGCAGCACCTTC'
  }
});

export function simulateGoldenGateAssembly(parts = [], { enzyme = 'BsaI' } = {}) {
  const enz = TYPE_IIS_ENZYMES[enzyme] || TYPE_IIS_ENZYMES.BsaI;
  const siteFwd = enz.site;
  const siteRev = revComp(siteFwd);
  const list = Array.isArray(parts) ? parts : [];
  const errors = [];
  const junctions = [];
  const seenOverhangs = new Set();

  if (list.length < 2) {
    return { valid: false, circularValid: false, enzyme, assembledSeq: '', lengthBp: 0, junctions, errors: ['Mínimo de 2 partes necessário para montagem Golden Gate.'] };
  }

  const normParts = list.map((p, idx) => {
    const seq = cleanDna(p.sequence || '');
    const oh5 = cleanDna(p.overhang5 || seq.slice(0, enz.overhangLen));
    const oh3 = cleanDna(p.overhang3 || seq.slice(-enz.overhangLen));
    const name = String(p.name || `Part_${idx + 1}`);
    if (seq.includes(siteFwd) || seq.includes(siteRev)) {
      errors.push(`Sítio interno ${enzyme} (${siteFwd}/${siteRev}) detectado em "${name}".`);
    }
    if (oh5.length !== enz.overhangLen || oh3.length !== enz.overhangLen) {
      errors.push(`Overhang inválido em "${name}" (esperado ${enz.overhangLen} nt).`);
    }
    if (oh5 && oh5 === revComp(oh5)) {
      errors.push(`Overhang 5' palindrômico (${oh5}) em "${name}" favorece auto-ligação.`);
    }
    if (oh3 && oh3 === revComp(oh3)) {
      errors.push(`Overhang 3' palindrômico (${oh3}) em "${name}" favorece auto-ligação.`);
    }
    if (p.overhang5 && seq.length >= oh5.length && !seq.startsWith(oh5)) {
      errors.push(`Sequência de "${name}" não inicia com o overhang 5' declarado (${oh5}).`);
    }
    if (p.overhang3 && seq.length >= oh3.length && !seq.endsWith(oh3)) {
      errors.push(`Sequência de "${name}" não termina com o overhang 3' declarado (${oh3}).`);
    }
    return { name, seq, oh5, oh3 };
  });

  let assembledSeq = '';
  for (let i = 0; i < normParts.length; i++) {
    const cur = normParts[i];
    const next = normParts[(i + 1) % normParts.length];
    const compatible = cur.oh3 === next.oh5;
    if (!compatible) {
      errors.push(`Incompatibilidade de overhang entre "${cur.name}" (${cur.oh3}) e "${next.name}" (${next.oh5}).`);
    }
    if (seenOverhangs.has(cur.oh3)) {
      errors.push(`Overhang duplicado (${cur.oh3}) compromete especificidade da montagem.`);
    }
    const rcOh3 = revComp(cur.oh3);
    if (rcOh3 !== cur.oh3 && seenOverhangs.has(rcOh3)) {
      errors.push(`Colisão de reverso-complemento entre overhangs (${cur.oh3} × ${rcOh3}) favorece inversão.`);
    }
    const rcOh5 = revComp(cur.oh5);
    if (rcOh5 !== cur.oh5 && seenOverhangs.has(rcOh5)) {
      errors.push(`Colisão de reverso-complemento entre overhangs (${cur.oh5} × ${rcOh5}) favorece inversão.`);
    }
    seenOverhangs.add(cur.oh3);
    junctions.push({ from: cur.name, to: next.name, overhang: cur.oh3, compatible });
    // Remove sobreposição do overhang 3' para evitar duplicação na junção cicatriz-livre
    const body = cur.seq.endsWith(cur.oh3) ? cur.seq.slice(0, cur.seq.length - cur.oh3.length) : cur.seq;
    assembledSeq += body;
  }

  const circularValid = junctions.every((j) => j.compatible);
  return {
    valid: errors.length === 0 && circularValid,
    circularValid,
    enzyme,
    partCount: normParts.length,
    assembledSeq,
    lengthBp: assembledSeq.length,
    junctions,
    errors
  };
}

export function formatGenBankRecord({
  locus = 'SYNTH01',
  definition = 'Synthetic construct',
  sequence = '',
  features = [],
  topology = 'linear',
  date = '22-DEC-2026'
} = {}) {
  const seq = cleanDna(sequence).toLowerCase();
  const locusName = String(locus || 'SYNTH01').replace(/\s+/g, '_').slice(0, 16).padEnd(16, ' ');
  const lines = [
    `LOCUS       ${locusName} ${String(seq.length).padStart(7, ' ')} bp    DNA     ${topology.padEnd(8, ' ')} SYN ${date}`,
    `DEFINITION  ${String(definition || 'Synthetic construct').replace(/\r?\n/g, ' ')}`,
    'FEATURES             Location/Qualifiers'
  ];
  for (const f of (features || [])) {
    const type = String(f.type || 'misc_feature').slice(0, 15).padEnd(16, ' ');
    const start = Math.max(1, Number(f.start) || 1);
    const end = Math.max(start, Number(f.end) || seq.length || 1);
    const loc = f.strand === '-' ? `complement(${start}..${end})` : `${start}..${end}`;
    lines.push(`     ${type}${loc}`);
    if (f.label) lines.push(`                     /label="${String(f.label).replace(/"/g, "'")}"`);
    if (f.gene) lines.push(`                     /gene="${String(f.gene).replace(/"/g, "'")}"`);
  }
  lines.push('ORIGIN');
  for (let i = 0; i < seq.length; i += 60) {
    const chunk = seq.slice(i, i + 60);
    const blocks = [];
    for (let j = 0; j < chunk.length; j += 10) blocks.push(chunk.slice(j, j + 10));
    lines.push(`${String(i + 1).padStart(9, ' ')} ${blocks.join(' ')}`);
  }
  lines.push('//');
  return lines.join('\n');
}

export function parseGenBankRecord(text = '') {
  const lines = String(text || '').split(/\r?\n/);
  let locus = '';
  let definition = '';
  let topology = 'linear';
  const features = [];
  let inFeatures = false;
  let inOrigin = false;
  let currentFeature = null;
  let seqBuf = '';

  for (const line of lines) {
    if (line.startsWith('LOCUS')) {
      const parts = line.trim().split(/\s+/);
      locus = parts[1] || '';
      if (/\bcircular\b/i.test(line)) topology = 'circular';
      continue;
    }
    if (line.startsWith('DEFINITION')) {
      definition = line.replace(/^DEFINITION\s+/, '').trim();
      continue;
    }
    if (line.startsWith('FEATURES')) { inFeatures = true; inOrigin = false; continue; }
    if (line.startsWith('ORIGIN')) { inOrigin = true; inFeatures = false; continue; }
    if (line.trim() === '//') break;

    if (inOrigin) {
      seqBuf += line.replace(/[^a-zA-Z]/g, '');
      continue;
    }
    if (inFeatures) {
      const featMatch = line.match(/^     (\S+)\s+(.+)$/);
      if (featMatch && !featMatch[1].startsWith('/')) {
        const locRaw = featMatch[2].trim();
        const isComp = locRaw.startsWith('complement(');
        const coords = locRaw.match(/(\d+)\.\.(\d+)/);
        currentFeature = {
          type: featMatch[1],
          start: coords ? Number(coords[1]) : 1,
          end: coords ? Number(coords[2]) : 1,
          strand: isComp ? '-' : '+',
          label: '',
          gene: ''
        };
        features.push(currentFeature);
      } else if (currentFeature) {
        const qual = line.trim().match(/^\/(\w+)="?([^"]+)"?$/);
        if (qual) {
          if (qual[1] === 'label') currentFeature.label = qual[2];
          if (qual[1] === 'gene') currentFeature.gene = qual[2];
        }
      }
    }
  }
  const sequence = cleanDna(seqBuf);
  return { locus, definition, topology, lengthBp: sequence.length, sequence, features };
}

function alignPairwiseGlobal(a, b, match = 2, mismatch = -1, gap = -2) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = 0; i <= m; i++) dp[i][0] = i * gap;
  for (let j = 0; j <= n; j++) dp[0][j] = j * gap;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const diag = dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch);
      const up = dp[i - 1][j] + gap;
      const left = dp[i][j - 1] + gap;
      dp[i][j] = Math.max(diag, up, left);
    }
  }
  let i = m;
  let j = n;
  const alA = [];
  const alB = [];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch)) {
      alA.push(a[--i]);
      alB.push(b[--j]);
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + gap) {
      alA.push(a[--i]);
      alB.push('-');
    } else {
      alA.push('-');
      alB.push(b[--j]);
    }
  }
  return { alignedA: alA.reverse().join(''), alignedB: alB.reverse().join('') };
}

function parseMultiEntries(input) {
  if (Array.isArray(input)) {
    return input
      .map((e, i) => ({ name: String(e.name || `Seq${i + 1}`), sequence: String(e.sequence || '').toUpperCase().replace(/[^A-Z-]/g, '').slice(0, 500) }))
      .filter((e) => e.sequence.length > 0)
      .slice(0, 12);
  }
  const text = String(input || '').trim();
  const blocks = text.split(/^>/m).filter(Boolean);
  return blocks.map((b, i) => {
    const lines = b.split(/\r?\n/);
    const name = (lines[0] || `Seq${i + 1}`).trim().split(/\s+/)[0];
    const sequence = lines.slice(1).join('').toUpperCase().replace(/[^A-Z-]/g, '').slice(0, 500);
    return { name, sequence };
  }).filter((e) => e.sequence.length > 0).slice(0, 12);
}

export function computeMultipleSequenceAlignment(entries) {
  const seqs = parseMultiEntries(entries);
  if (seqs.length === 0) {
    return { names: [], aligned: [], length: 0, consensus: '', entropy: [], bits: [], meanIdentityPct: 0, pDistance: [], jcDistance: [] };
  }
  const names = seqs.map((s) => s.name);
  const raw = seqs.map((s) => s.sequence.replace(/-/g, ''));

  // Star-MSA: alinha cada sequência contra a referência (seqs[0]) e propaga gaps
  let master = raw[0];
  let rows = [master];
  for (let k = 1; k < raw.length; k++) {
    const { alignedA, alignedB } = alignPairwiseGlobal(master, raw[k]);
    // Propaga novos gaps inseridos em master para todas as linhas anteriores
    const nextRows = rows.map(() => []);
    let ptr = 0;
    for (let c = 0; c < alignedA.length; c++) {
      if (alignedA[c] === '-' && (ptr >= master.length || master[ptr] !== '-')) {
        for (let r = 0; r < rows.length; r++) nextRows[r].push('-');
      } else {
        for (let r = 0; r < rows.length; r++) nextRows[r].push(rows[r][ptr] || '-');
        ptr++;
      }
    }
    master = alignedA;
    rows = nextRows.map((arr) => arr.join(''));
    rows.push(alignedB);
  }

  const length = rows[0].length;
  const isDna = raw.every((s) => /^[ATCGUN]+$/.test(s));
  const maxBits = Math.log2(isDna ? 4 : 20);
  const entropy = [];
  const bits = [];
  let consensus = '';

  for (let col = 0; col < length; col++) {
    const counts = {};
    let nonGap = 0;
    for (let r = 0; r < rows.length; r++) {
      const ch = rows[r][col];
      if (ch && ch !== '-') {
        counts[ch] = (counts[ch] || 0) + 1;
        nonGap++;
      }
    }
    let h = 0;
    let bestCh = '-';
    let bestCnt = 0;
    for (const [ch, cnt] of Object.entries(counts)) {
      if (cnt > bestCnt) { bestCnt = cnt; bestCh = ch; }
      const p = cnt / nonGap;
      if (p > 0) h -= p * Math.log2(p);
    }
    const occupancy = rows.length > 0 ? nonGap / rows.length : 0;
    consensus += bestCh;
    entropy.push(Number(h.toFixed(4)));
    bits.push(Number((Math.max(0, maxBits - h) * occupancy).toFixed(4)));
  }

  const n = rows.length;
  const pDistance = Array.from({ length: n }, () => new Array(n).fill(0));
  const jcDistance = Array.from({ length: n }, () => new Array(n).fill(0));
  let pairSum = 0;
  let pairCount = 0;

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      let valid = 0;
      let diffs = 0;
      for (let col = 0; col < length; col++) {
        const a = rows[i][col];
        const b = rows[j][col];
        if (a === '-' || b === '-') continue;
        valid++;
        if (a !== b) diffs++;
      }
      const p = valid > 0 ? diffs / valid : 0;
      const jc = isDna
        ? (p > 0 ? -0.75 * Math.log(1 - (4 / 3) * Math.min(0.749, p)) : 0)
        : (p > 0 ? -Math.log(1 - Math.min(0.95, p)) : 0);
      pDistance[i][j] = pDistance[j][i] = Number(p.toFixed(4));
      jcDistance[i][j] = jcDistance[j][i] = Number(jc.toFixed(4));
      pairSum += (1 - p) * 100;
      pairCount++;
    }
  }

  return {
    names,
    aligned: rows,
    length,
    consensus,
    entropy,
    bits,
    meanIdentityPct: pairCount > 0 ? Number((pairSum / pairCount).toFixed(1)) : 100,
    pDistance,
    jcDistance
  };
}

const BASES = ['A', 'T', 'C', 'G'];
function codonSynFraction(dnaCodon) {
  const aa0 = CODON_TABLE[dnaCodon.replace(/T/g, 'U')]?.aa;
  if (!aa0 || aa0 === '*') return { s: 0, n: 0 };
  let s = 0;
  for (let pos = 0; pos < 3; pos++) {
    let syn = 0;
    for (const b of BASES) {
      if (b === dnaCodon[pos]) continue;
      const mut = dnaCodon.slice(0, pos) + b + dnaCodon.slice(pos + 1);
      const aaMut = CODON_TABLE[mut.replace(/T/g, 'U')]?.aa;
      if (aaMut === aa0) syn++;
    }
    s += syn / 3;
  }
  return { s, n: 3 - s };
}

function countCodonDiffs(cA, cB) {
  const diffPos = [];
  for (let i = 0; i < 3; i++) if (cA[i] !== cB[i]) diffPos.push(i);
  if (diffPos.length === 0) return { sd: 0, nd: 0 };
  if (diffPos.length === 1) {
    const aaA = CODON_TABLE[cA.replace(/T/g, 'U')]?.aa;
    const aaB = CODON_TABLE[cB.replace(/T/g, 'U')]?.aa;
    return aaA === aaB ? { sd: 1, nd: 0 } : { sd: 0, nd: 1 };
  }
  // 2 ou 3 diferenças: média de todos os caminhos mais curtos (Nei & Gojobori 1986)
  const perms = diffPos.length === 2
    ? [[diffPos[0], diffPos[1]], [diffPos[1], diffPos[0]]]
    : [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  let sdTot = 0;
  let ndTot = 0;
  for (const path of perms) {
    let cur = cA;
    for (const p of path) {
      const next = cur.slice(0, p) + cB[p] + cur.slice(p + 1);
      const aa1 = CODON_TABLE[cur.replace(/T/g, 'U')]?.aa;
      const aa2 = CODON_TABLE[next.replace(/T/g, 'U')]?.aa;
      if (aa1 === aa2) sdTot++; else ndTot++;
      cur = next;
    }
  }
  return { sd: sdTot / perms.length, nd: ndTot / perms.length };
}

export function computeDnDsRatio(cdsA = '', cdsB = '') {
  const keepAligned = (s) => String(s || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG-]/g, '');
  const a = keepAligned(cdsA);
  const b = keepAligned(cdsB);
  const len = Math.min(a.length, b.length);
  let S = 0;
  let N = 0;
  let Sd = 0;
  let Nd = 0;
  let codonsCompared = 0;

  for (let i = 0; i + 3 <= len; i += 3) {
    const cA = a.slice(i, i + 3);
    const cB = b.slice(i, i + 3);
    if (cA.includes('-') || cB.includes('-')) continue;
    if (STOP_CODONS.has(cA) || STOP_CODONS.has(cB)) continue;
    codonsCompared++;
    const fA = codonSynFraction(cA);
    const fB = codonSynFraction(cB);
    S += (fA.s + fB.s) / 2;
    N += (fA.n + fB.n) / 2;
    const d = countCodonDiffs(cA, cB);
    Sd += d.sd;
    Nd += d.nd;
  }

  const pS = S > 0 ? Sd / S : 0;
  const pN = N > 0 ? Nd / N : 0;
  const dSSaturated = pS >= 0.75;
  const dNSaturated = pN >= 0.75;
  const jc = (p) => (p <= 0 ? 0 : -0.75 * Math.log(1 - (4 / 3) * Math.min(0.749, p)));
  const dS = jc(pS);
  const dN = jc(pN);
  const omegaInfinite = dS === 0 && dN > 0;
  const omega = dS > 0 ? dN / dS : (omegaInfinite ? 99 : 1);
  const selectionClass = omega < 0.8 ? 'purificadora' : (omega > 1.2 ? 'positiva' : 'neutra');

  return {
    codonsCompared,
    S: Number(S.toFixed(2)),
    N: Number(N.toFixed(2)),
    Sd: Number(Sd.toFixed(2)),
    Nd: Number(Nd.toFixed(2)),
    pS: Number(pS.toFixed(4)),
    pN: Number(pN.toFixed(4)),
    dS: Number(dS.toFixed(4)),
    dN: Number(dN.toFixed(4)),
    dSSaturated,
    dNSaturated,
    omega: Number(omega.toFixed(4)),
    omegaInfinite,
    selectionClass
  };
}

export function buildNeighborJoiningTree(names = [], distMatrix = []) {
  const n0 = Math.min(names.length, distMatrix.length);
  if (n0 === 0) return { root: null, newick: ';', leavesCount: 0 };
  if (n0 === 1) return { root: { name: names[0], length: 0 }, newick: `${names[0]};`, leavesCount: 1 };

  const fmt = (v) => Math.max(0, Number(v) || 0).toFixed(4);
  let active = Array.from({ length: n0 }, (_, i) => ({
    id: i,
    node: { name: String(names[i]), length: 0 },
    newick: String(names[i])
  }));
  let D = distMatrix.slice(0, n0).map((row) => row.slice(0, n0).map((v) => Math.max(0, Number(v) || 0)));

  while (active.length > 2) {
    const k = active.length;
    const r = D.map((row) => row.reduce((acc, v) => acc + v, 0));
    let minQ = Infinity;
    let bestI = 0;
    let bestJ = 1;
    for (let i = 0; i < k; i++) {
      for (let j = i + 1; j < k; j++) {
        const q = (k - 2) * D[i][j] - r[i] - r[j];
        if (q < minQ) { minQ = q; bestI = i; bestJ = j; }
      }
    }
    const dij = D[bestI][bestJ];
    const li = Math.max(0, 0.5 * dij + (r[bestI] - r[bestJ]) / (2 * (k - 2)));
    const lj = Math.max(0, dij - li);
    const mergedNode = {
      name: '',
      length: 0,
      children: [
        { ...active[bestI].node, length: Number(fmt(li)) },
        { ...active[bestJ].node, length: Number(fmt(lj)) }
      ]
    };
    const mergedNewick = `(${active[bestI].newick}:${fmt(li)},${active[bestJ].newick}:${fmt(lj)})`;

    const remainingIdx = [];
    for (let m = 0; m < k; m++) if (m !== bestI && m !== bestJ) remainingIdx.push(m);
    const newDist = remainingIdx.map((m) => Math.max(0, 0.5 * (D[bestI][m] + D[bestJ][m] - dij)));
    const nextD = remainingIdx.map((m, rIdx) => [
      ...remainingIdx.map((m2) => D[m][m2]),
      newDist[rIdx]
    ]);
    nextD.push([...newDist, 0]);
    active = [...remainingIdx.map((m) => active[m]), { id: active.length, node: mergedNode, newick: mergedNewick }];
    D = nextD;
  }

  const lastDist = Math.max(0, D[0][1] || 0) / 2;
  const root = {
    name: 'root',
    children: [
      { ...active[0].node, length: Number(fmt(lastDist)) },
      { ...active[1].node, length: Number(fmt(lastDist)) }
    ]
  };
  const newick = `(${active[0].newick}:${fmt(lastDist)},${active[1].newick}:${fmt(lastDist)});`;
  return { root, newick, leavesCount: n0 };
}
