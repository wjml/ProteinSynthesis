/**
 * assets/js/shared/bioinformatics.js
 * Núcleo bioinformático isomórfico (Node.js /api/v1 + Browser PWA Offline).
 * Fonte única de verdade para tabela genética, catálogo clínico, tradução, 6 ORFs, pI e hidropatia.
 */

export const CODON_TABLE = {
  UUU: { aa: 'F', abbr: 'PHE', name: 'Fenilalanina', type: 'Apolar', mw: 165.19, kd: 2.8 },
  UUC: { aa: 'F', abbr: 'PHE', name: 'Fenilalanina', type: 'Apolar', mw: 165.19, kd: 2.8 },
  UUA: { aa: 'L', abbr: 'LEU', name: 'Leucina', type: 'Apolar', mw: 131.17, kd: 3.8 },
  UUG: { aa: 'L', abbr: 'LEU', name: 'Leucina', type: 'Apolar', mw: 131.17, kd: 3.8 },
  CUU: { aa: 'L', abbr: 'LEU', name: 'Leucina', type: 'Apolar', mw: 131.17, kd: 3.8 },
  CUC: { aa: 'L', abbr: 'LEU', name: 'Leucina', type: 'Apolar', mw: 131.17, kd: 3.8 },
  CUA: { aa: 'L', abbr: 'LEU', name: 'Leucina', type: 'Apolar', mw: 131.17, kd: 3.8 },
  CUG: { aa: 'L', abbr: 'LEU', name: 'Leucina', type: 'Apolar', mw: 131.17, kd: 3.8 },
  AUU: { aa: 'I', abbr: 'ILE', name: 'Isoleucina', type: 'Apolar', mw: 131.17, kd: 4.5 },
  AUC: { aa: 'I', abbr: 'ILE', name: 'Isoleucina', type: 'Apolar', mw: 131.17, kd: 4.5 },
  AUA: { aa: 'I', abbr: 'ILE', name: 'Isoleucina', type: 'Apolar', mw: 131.17, kd: 4.5 },
  AUG: { aa: 'M', abbr: 'MET', name: 'Metionina', type: 'Início / Apolar', mw: 149.21, kd: 1.9 },
  GUU: { aa: 'V', abbr: 'VAL', name: 'Valina', type: 'Apolar', mw: 117.15, kd: 4.2 },
  GUC: { aa: 'V', abbr: 'VAL', name: 'Valina', type: 'Apolar', mw: 117.15, kd: 4.2 },
  GUA: { aa: 'V', abbr: 'VAL', name: 'Valina', type: 'Apolar', mw: 117.15, kd: 4.2 },
  GUG: { aa: 'V', abbr: 'VAL', name: 'Valina', type: 'Apolar', mw: 117.15, kd: 4.2 },
  UCU: { aa: 'S', abbr: 'SER', name: 'Serina', type: 'Polar Neutro', mw: 105.09, kd: -0.8 },
  UCC: { aa: 'S', abbr: 'SER', name: 'Serina', type: 'Polar Neutro', mw: 105.09, kd: -0.8 },
  UCA: { aa: 'S', abbr: 'SER', name: 'Serina', type: 'Polar Neutro', mw: 105.09, kd: -0.8 },
  UCG: { aa: 'S', abbr: 'SER', name: 'Serina', type: 'Polar Neutro', mw: 105.09, kd: -0.8 },
  CCU: { aa: 'P', abbr: 'PRO', name: 'Prolina', type: 'Apolar', mw: 115.13, kd: -1.6 },
  CCC: { aa: 'P', abbr: 'PRO', name: 'Prolina', type: 'Apolar', mw: 115.13, kd: -1.6 },
  CCA: { aa: 'P', abbr: 'PRO', name: 'Prolina', type: 'Apolar', mw: 115.13, kd: -1.6 },
  CCG: { aa: 'P', abbr: 'PRO', name: 'Prolina', type: 'Apolar', mw: 115.13, kd: -1.6 },
  ACU: { aa: 'T', abbr: 'THR', name: 'Treonina', type: 'Polar Neutro', mw: 119.12, kd: -0.7 },
  ACC: { aa: 'T', abbr: 'THR', name: 'Treonina', type: 'Polar Neutro', mw: 119.12, kd: -0.7 },
  ACA: { aa: 'T', abbr: 'THR', name: 'Treonina', type: 'Polar Neutro', mw: 119.12, kd: -0.7 },
  ACG: { aa: 'T', abbr: 'THR', name: 'Treonina', type: 'Polar Neutro', mw: 119.12, kd: -0.7 },
  GCU: { aa: 'A', abbr: 'ALA', name: 'Alanina', type: 'Apolar', mw: 89.09, kd: 1.8 },
  GCC: { aa: 'A', abbr: 'ALA', name: 'Alanina', type: 'Apolar', mw: 89.09, kd: 1.8 },
  GCA: { aa: 'A', abbr: 'ALA', name: 'Alanina', type: 'Apolar', mw: 89.09, kd: 1.8 },
  GCG: { aa: 'A', abbr: 'ALA', name: 'Alanina', type: 'Apolar', mw: 89.09, kd: 1.8 },
  UAU: { aa: 'Y', abbr: 'TYR', name: 'Tirosina', type: 'Polar Neutro', mw: 181.19, kd: -1.3 },
  UAC: { aa: 'Y', abbr: 'TYR', name: 'Tirosina', type: 'Polar Neutro', mw: 181.19, kd: -1.3 },
  UAA: { aa: '*', abbr: 'STOP', name: 'Parada (Ocre)', type: 'Códon de Parada', mw: 0, kd: 0 },
  UAG: { aa: '*', abbr: 'STOP', name: 'Parada (Âmbar)', type: 'Códon de Parada', mw: 0, kd: 0 },
  CAU: { aa: 'H', abbr: 'HIS', name: 'Histidina', type: 'Básico', mw: 155.16, kd: -3.2 },
  CAC: { aa: 'H', abbr: 'HIS', name: 'Histidina', type: 'Básico', mw: 155.16, kd: -3.2 },
  CAA: { aa: 'Q', abbr: 'GLN', name: 'Glutamina', type: 'Polar Neutro', mw: 146.15, kd: -3.5 },
  CAG: { aa: 'Q', abbr: 'GLN', name: 'Glutamina', type: 'Polar Neutro', mw: 146.15, kd: -3.5 },
  AAU: { aa: 'N', abbr: 'ASN', name: 'Asparagina', type: 'Polar Neutro', mw: 132.12, kd: -3.5 },
  AAC: { aa: 'N', abbr: 'ASN', name: 'Asparagina', type: 'Polar Neutro', mw: 132.12, kd: -3.5 },
  AAA: { aa: 'K', abbr: 'LYS', name: 'Lisina', type: 'Básico', mw: 146.19, kd: -3.9 },
  AAG: { aa: 'K', abbr: 'LYS', name: 'Lisina', type: 'Básico', mw: 146.19, kd: -3.9 },
  GAU: { aa: 'D', abbr: 'ASP', name: 'Ác. Aspártico', type: 'Ácido', mw: 133.10, kd: -3.5 },
  GAC: { aa: 'D', abbr: 'ASP', name: 'Ác. Aspártico', type: 'Ácido', mw: 133.10, kd: -3.5 },
  GAA: { aa: 'E', abbr: 'GLU', name: 'Ác. Glutâmico', type: 'Ácido', mw: 147.13, kd: -3.5 },
  GAG: { aa: 'E', abbr: 'GLU', name: 'Ác. Glutâmico', type: 'Ácido', mw: 147.13, kd: -3.5 },
  UGU: { aa: 'C', abbr: 'CYS', name: 'Cisteína', type: 'Polar Neutro', mw: 121.16, kd: 2.5 },
  UGC: { aa: 'C', abbr: 'CYS', name: 'Cisteína', type: 'Polar Neutro', mw: 121.16, kd: 2.5 },
  UGA: { aa: '*', abbr: 'STOP', name: 'Parada (Opala)', type: 'Códon de Parada', mw: 0, kd: 0 },
  UGG: { aa: 'W', abbr: 'TRP', name: 'Triptofano', type: 'Apolar', mw: 204.23, kd: -0.9 },
  CGU: { aa: 'R', abbr: 'ARG', name: 'Arginina', type: 'Básico', mw: 174.20, kd: -4.5 },
  CGC: { aa: 'R', abbr: 'ARG', name: 'Arginina', type: 'Básico', mw: 174.20, kd: -4.5 },
  CGA: { aa: 'R', abbr: 'ARG', name: 'Arginina', type: 'Básico', mw: 174.20, kd: -4.5 },
  CGG: { aa: 'R', abbr: 'ARG', name: 'Arginina', type: 'Básico', mw: 174.20, kd: -4.5 },
  AGU: { aa: 'S', abbr: 'SER', name: 'Serina', type: 'Polar Neutro', mw: 105.09, kd: -0.8 },
  AGC: { aa: 'S', abbr: 'SER', name: 'Serina', type: 'Polar Neutro', mw: 105.09, kd: -0.8 },
  AGA: { aa: 'R', abbr: 'ARG', name: 'Arginina', type: 'Básico', mw: 174.20, kd: -4.5 },
  AGG: { aa: 'R', abbr: 'ARG', name: 'Arginina', type: 'Básico', mw: 174.20, kd: -4.5 },
  GGU: { aa: 'G', abbr: 'GLY', name: 'Glicina', type: 'Apolar', mw: 75.07, kd: -0.4 },
  GGC: { aa: 'G', abbr: 'GLY', name: 'Glicina', type: 'Apolar', mw: 75.07, kd: -0.4 },
  GGA: { aa: 'G', abbr: 'GLY', name: 'Glicina', type: 'Apolar', mw: 75.07, kd: -0.4 },
  GGG: { aa: 'G', abbr: 'GLY', name: 'Glicina', type: 'Apolar', mw: 75.07, kd: -0.4 }
};

// Código Genético Mitocondrial de Vertebrados (NCBI Translation Table 2):
// UGA -> Trp (em vez de Stop), AUA -> Met (em vez de Ile), AGA/AGG -> Stop (em vez de Arg)
export const MITO_VERT_OVERRIDES = {
  UGA: { aa: 'W', abbr: 'TRP', name: 'Triptofano (mtDNA)', type: 'Apolar', mw: 204.23, kd: -0.9, mitoReassigned: true },
  AUA: { aa: 'M', abbr: 'MET', name: 'Metionina (mtDNA)', type: 'Início / Apolar', mw: 149.21, kd: 1.9, mitoReassigned: true },
  AGA: { aa: '*', abbr: 'STOP', name: 'Parada (mtDNA)', type: 'Códon de Parada', mw: 0, kd: 0, mitoReassigned: true },
  AGG: { aa: '*', abbr: 'STOP', name: 'Parada (mtDNA)', type: 'Códon de Parada', mw: 0, kd: 0, mitoReassigned: true }
};

export const GENETIC_CODES = {
  standard: { id: 'standard', ncbiId: 1, name: 'Nuclear Padrão (NCBI #1)', starts: new Set(['AUG']), stops: new Set(['UAA', 'UAG', 'UGA']) },
  mito_vert: { id: 'mito_vert', ncbiId: 2, name: 'Mitocondrial Vertebrados (NCBI #2)', starts: new Set(['AUG', 'AUA', 'AUU', 'AUC', 'GUG']), stops: new Set(['UAA', 'UAG', 'AGA', 'AGG']) }
};

export function getCodonTable(geneticCode = 'standard') {
  if (geneticCode === 'mito_vert') {
    return { ...CODON_TABLE, ...MITO_VERT_OVERRIDES };
  }
  return CODON_TABLE;
}

export const DISEASE_CATALOG = [
  {
    id: 'sickle',
    gene: 'HBB',
    title: 'Anemia Falciforme (HbS)',
    variant: 'c.20A>T (p.Glu7Val HGVS / Glu6Val proteína madura)',
    inheritance: 'Autossômica Recessiva',
    wildDna: 'TACCACGTGGACTGAGGACTCCTC',
    mutDna: 'TACCACGTGGACTGAGGACACCTC',
    summary: 'Transversão pontual no códon 6 do gene HBB substitui Ácido Glutâmico (polar ácido) por Valina (apolar), expondo um sítio hidrofóbico que promove polimerização da desoxi-hemoglobina.'
  },
  {
    id: 'thalassemia',
    gene: 'HBB',
    title: 'Beta-Talassemia (Stop Prematuro)',
    variant: 'c.47G>A (p.Trp16*)',
    inheritance: 'Autossômica Recessiva',
    wildDna: 'TACCACGTGGACTGAGGACTCCTCTTCAGACGGCAATGACGGGACACCCCGTTC',
    mutDna: 'TACCACGTGGACTGAGGACTCCTCTTCAGACGGCAATGACGGGACATCCCGTTC',
    summary: 'Variante clínica real de β⁰-talassemia no éxon 1 de HBB (c.47G>A · códon 16 UGG→UAG, p.Trp16* / Trp15* na cadeia madura): gera parada prematura Âmbar e aciona degradação via NMD.'
  },
  {
    id: 'cftr',
    gene: 'CFTR',
    title: 'Fibrose Cística (ΔF508)',
    variant: 'c.10_12delTTT (mod. ΔF508 · p.Phe508del)',
    inheritance: 'Autossômica Recessiva',
    wildDna: 'TACTAGTAGAAACCACAA',
    mutDna: 'TACTAGTAGCCACAA',
    summary: 'Deleção in-frame de 3 nt (no gene humano real, deleção out-of-boundary c.1521_1523delCTT entre os códons 507–508 que preserva Ile507 e elimina Phe508 · p.Phe508del) no canal de cloreto CFTR.'
  },
  {
    id: 'hbb_crispr',
    gene: 'HBB · Éxon 1 (57 nt)',
    title: 'Segmento Estendido c/ PAMs NGG',
    variant: 'c.20A>T (p.Glu7Val / Glu6Val) + PAMs NGG',
    inheritance: 'Autossômica Recessiva',
    wildDna: 'TACCACGTGGACTGAGGACTCCTCTTCAGACGGCAATGACGGGACACCCCGTTCCAC',
    mutDna: 'TACCACGTGGACTGAGGACACCTCTTCAGACGGCAATGACGGGACACCCCGTTCCAC',
    summary: 'Éxon 1 autêntico de HBB (57 nt, códons 1–19) com a transversão CTC→CAC (p.Glu7Val) e múltiplos motivos PAM 5\'-NGG-3\' reais para testes no Editor CRISPR e 6 ORFs.'
  },
  {
    id: 'mt_co1',
    gene: 'MT-CO1',
    title: 'Citocromo c Oxidase I (Código Mitocondrial)',
    variant: 'NCBI Tabela 2 (AUA=Met · UGA=Trp · AGA=Stop)',
    inheritance: 'Mitocondrial (Materna)',
    wildDna: 'TACAAGTATACTGGCCCTTCTATT',
    mutDna: 'TACAAGTATACTGGCCCTTCTATT',
    summary: 'Segmento didático de mtDNA com códons AUA, UGA e AGA: no código nuclear interrompe no códon 4 (UGA=Stop), mas na Tabela 2 Mitocondrial traduz 6 aa até o sinal AGA=Stop.'
  }
];

const DNA_COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };
const DNA_TO_RNA = { A: 'U', T: 'A', C: 'G', G: 'C' };

export function parseFasta(rawInput = '') {
  const lines = String(rawInput || '').split(/\r?\n/);
  let header = 'Sequência Sem Título';
  const seqParts = [];
  let entryCount = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('>')) {
      entryCount++;
      if (entryCount === 1) {
        header = trimmed.slice(1).trim() || header;
      } else {
        break;
      }
    } else {
      seqParts.push(trimmed.toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, ''));
    }
  }
  return { header, sequence: seqParts.join(''), entryCount: Math.max(1, entryCount) };
}

export function complementDna(dna) {
  return dna.split('').map(b => DNA_COMP[b] || b).join('');
}

export function reverseComplementDna(dna) {
  return complementDna(dna).split('').reverse().join('');
}

export function transcribeTemplate(dna) {
  return dna.split('').map(b => DNA_TO_RNA[b] || '').join('');
}

export function translateRna(rna, offset = 0, geneticCode = 'standard', { forceInitMet = false } = {}) {
  const table = getCodonTable(geneticCode);
  const codons = [];
  const protein = [];
  for (let i = offset; i + 2 < rna.length; i += 3) {
    const codon = rna.slice(i, i + 3);
    let info = table[codon];
    if (!info) continue;
    if (forceInitMet && codons.length === 0 && geneticCode === 'mito_vert' && (codon === 'AUU' || codon === 'AUC' || codon === 'GUG' || codon === 'AUA')) {
      info = table.AUG || info;
    }
    codons.push({ codon, ...info, startNt: i + 1 });
    if (info.abbr === 'STOP') break;
    protein.push({ codon, ...info, position: protein.length + 1 });
  }
  return { codons, protein };
}

export function findSixFrameOrfs(dna, geneticCode = 'standard') {
  const fwdRna = transcribeTemplate(dna);
  const revDna = reverseComplementDna(dna);
  const revRna = transcribeTemplate(revDna);
  const starts = (GENETIC_CODES[geneticCode] || GENETIC_CODES.standard).starts;
  const frames = [];

  const scan = (rna, strandLabel, sign, isReverse) => {
    for (let offset = 0; offset < 3; offset++) {
      let bestOrf = null;
      for (let i = offset; i + 2 < rna.length; i += 3) {
        if (starts.has(rna.slice(i, i + 3))) {
          const { protein, codons } = translateRna(rna, i, geneticCode, { forceInitMet: true });
          const hasStop = codons.some(c => c.abbr === 'STOP');
          const lengthAa = protein.length;
          const ntLen = lengthAa * 3 + (hasStop ? 3 : 0);
          if (!bestOrf || lengthAa > bestOrf.lengthAa) {
            const fwdStart = isReverse ? Math.max(0, dna.length - (i + ntLen)) : i;
            const fwdEnd = isReverse ? dna.length - i : i + ntLen;
            bestOrf = {
              startNt: i + 1,
              fwdStart,
              fwdEnd,
              lengthAa,
              hasStop,
              mrna: rna.slice(i, i + ntLen),
              protein,
              preview: protein.map(p => p.aa).join('')
            };
          }
          // O(N): nenhum códon de início interno antes deste STOP pode gerar um ORF maior
          i += Math.max(0, ntLen - 3);
        }
      }
      frames.push({
        frame: `${sign}${offset + 1}`,
        offset,
        isReverse,
        strand: strandLabel,
        hasOrf: Boolean(bestOrf),
        ...(bestOrf || { startNt: null, fwdStart: 0, fwdEnd: 0, lengthAa: 0, hasStop: false, mrna: '', protein: [], preview: '' })
      });
    }
  };

  scan(fwdRna, "Fita Molde (3'→5')", '+', false);
  scan(revRna, "Fita Reversa (5'→3' ←)", '-', true);
  return frames;
}

// Valores de pKa polipeptídicos (terminais N/C e cadeias laterais — Lehninger / Stryer)
const PKA = {
  N_TERM: 8.0,
  C_TERM: 3.1,
  D: 3.65,
  E: 4.25,
  C: 8.18,
  Y: 10.07,
  H: 6.0,
  K: 10.53,
  R: 12.48
};

function rawNetCharge(protein, pH = 7.4) {
  let charge = 1 / (1 + Math.pow(10, pH - PKA.N_TERM)) - 1 / (1 + Math.pow(10, PKA.C_TERM - pH));
  for (const res of protein) {
    if (res.aa === 'D' || res.aa === 'E' || res.aa === 'C' || res.aa === 'Y') {
      charge -= 1 / (1 + Math.pow(10, PKA[res.aa] - pH));
    } else if (res.aa === 'H' || res.aa === 'K' || res.aa === 'R') {
      charge += 1 / (1 + Math.pow(10, pH - PKA[res.aa]));
    }
  }
  return charge;
}

export function computeNetCharge(protein, pH = 7.4) {
  if (!protein.length) return 0;
  return Number(rawNetCharge(protein, pH).toFixed(2));
}

export function estimatePI(protein) {
  if (!protein.length) return 0;
  let low = 0;
  let high = 14;
  for (let i = 0; i < 28; i++) {
    const mid = (low + high) / 2;
    const c = rawNetCharge(protein, mid);
    if (c > 0) low = mid;
    else high = mid;
  }
  return Number(((low + high) / 2).toFixed(2));
}

export function analyzeSequence(rawInput, { geneticCode = 'standard' } = {}) {
  const codeKey = geneticCode === 'mito_vert' ? 'mito_vert' : 'standard';
  const { header, sequence: dna } = parseFasta(rawInput);
  const compDna = complementDna(dna);
  const mrna = transcribeTemplate(dna);
  const { codons, protein } = translateRna(mrna, 0, codeKey, {
    forceInitMet: codeKey === 'mito_vert' && GENETIC_CODES.mito_vert.starts.has(mrna.slice(0, 3))
  });
  const gcCount = (dna.match(/[GC]/g) || []).length;
  const gcPercent = dna.length ? Number(((gcCount / dna.length) * 100).toFixed(1)) : 0;

  // Massa molecular do peptídeo descontando H2O das ligações peptídicas
  const waterLoss = protein.length > 1 ? (protein.length - 1) * 18.015 : 0;
  const mwDa = Number((protein.reduce((acc, r) => acc + r.mw, 0) - waterLoss).toFixed(2));
  const gravy = protein.length
    ? Number((protein.reduce((acc, r) => acc + r.kd, 0) / protein.length).toFixed(2))
    : 0;

  return {
    header,
    geneticCode: codeKey,
    dna,
    complementDna: compDna,
    mrna,
    lengthNt: dna.length,
    gcPercent,
    codons,
    protein,
    biochemistry: {
      lengthAa: protein.length,
      mwDa,
      mwKda: Number((mwDa / 1000).toFixed(2)),
      pI: estimatePI(protein),
      netCharge74: computeNetCharge(protein, 7.4),
      gravy,
      hydropathyProfile: protein.map(r => ({ pos: r.position, abbr: r.abbr, kd: r.kd }))
    },
    orfs: findSixFrameOrfs(dna, codeKey)
  };
}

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

export function computeSantaLuciaTm(rawSeq = '', { naMm = 50, mgMm = 1.5, dntpMm = 0.8, primerNm = 250, oligoNm } = {}) {
  const seq = String(rawSeq || '').toUpperCase().replace(/[^ATCG]/g, '');
  const mgVal = Math.max(0, Number(mgMm) || 0);
  const dntpVal = Math.max(0, Number(dntpMm) || 0);
  if (seq.length < 4) return { seq, len: seq.length, gcPct: 0, tm: 0, dH: 0, dS: 0, mgMm: mgVal, mgFreeMm: 0, gcClamp: false, gc3Run: false, selfDimerRisk: false, hairpinRisk: false };

  let dH = 0.2;
  let dS = -5.7;
  if (seq[0] === 'A' || seq[0] === 'T') { dH += 2.2; dS += 6.9; }
  if (seq[seq.length - 1] === 'A' || seq[seq.length - 1] === 'T') { dH += 2.2; dS += 6.9; }

  for (let i = 0; i < seq.length - 1; i++) {
    const dinuc = seq.slice(i, i + 2);
    const p = NN_PARAMS[dinuc];
    if (p) { dH += p[0]; dS += p[1]; }
  }

  const R = 1.987;
  const concNm = Number(oligoNm ?? primerNm) || 250;
  const ct = Math.max(1e-9, concNm * 1e-9);
  const naRaw = Number(naMm);
  const naM = Math.max(0.005, (Number.isFinite(naRaw) ? naRaw : 50) / 1000);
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
