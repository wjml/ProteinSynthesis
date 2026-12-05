/**
 * assets/js/beta/bio.js
 * Cliente da API /api/v1 com fallback local para garantir funcionamento offline (PWA).
 */

export const FALLBACK_DISEASES = [
  {
    id: 'sickle',
    gene: 'HBB',
    title: 'Anemia Falciforme (HbS)',
    variant: 'c.20A>T (p.Glu6Val)',
    wildDna: 'TACCACGTGGACTGAGGACTCCTC',
    mutDna: 'TACCACGTGGACTGAGGACACCTC'
  },
  {
    id: 'thalassemia',
    gene: 'HBB',
    title: 'Beta-Talassemia (Stop Prematuro)',
    variant: 'c.17G>A (p.Trp6*)',
    wildDna: 'TACCACGTGGACTGAACCCTCCTC',
    mutDna: 'TACCACGTGGACTGAATCCTCCTC'
  },
  {
    id: 'cftr',
    gene: 'CFTR',
    title: 'Fibrose Cística (ΔF508)',
    variant: 'c.10_12delTTT (mod. ΔF508 · p.Phe508del)',
    wildDna: 'TACTAGTAGAAACCACAA',
    mutDna: 'TACTAGTAGCCACAA'
  },
  {
    id: 'hbb_crispr',
    gene: 'HBB · Éxon 1 (57 nt)',
    title: 'Segmento Estendido c/ PAMs NGG',
    variant: 'c.20A>T (p.Glu6Val) + PAMs NGG',
    wildDna: 'TACCACGTGGACTGAGGACTCCTCAAATGGCCTGAAACCTTTCGCCCAGGTTCCATT',
    mutDna: 'TACCACGTGGACTGAGGACACCTCAAATGGCCTGAAACCTTTCGCCCAGGTTCCATT'
  }
];

export const CODONS = {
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

// Valores de pKa polipeptídicos (terminais N/C em cadeia peptídica — paridade exata com servidor)
const PKA_RESIDUE = {
  N: 8.0, C: 3.1,
  D: 3.65, E: 4.25, Y: 10.07, CY: 8.18,
  H: 6.00, K: 10.53, R: 12.48
};

function computeProteinCharge(protein, pH) {
  if (!protein.length) return 0;
  const counts = { D: 0, E: 0, C: 0, Y: 0, H: 0, K: 0, R: 0 };
  protein.forEach((r) => {
    if (Object.prototype.hasOwnProperty.call(counts, r.aa)) counts[r.aa]++;
  });
  let q = 1 / (1 + 10 ** (pH - PKA_RESIDUE.N)) - 1 / (1 + 10 ** (PKA_RESIDUE.C - pH));
  [['D', PKA_RESIDUE.D], ['E', PKA_RESIDUE.E], ['C', PKA_RESIDUE.CY], ['Y', PKA_RESIDUE.Y]].forEach(([aa, pka]) => {
    if (counts[aa]) q -= counts[aa] / (1 + 10 ** (pka - pH));
  });
  [['H', PKA_RESIDUE.H], ['K', PKA_RESIDUE.K], ['R', PKA_RESIDUE.R]].forEach(([aa, pka]) => {
    if (counts[aa]) q += counts[aa] / (1 + 10 ** (pH - pka));
  });
  return q;
}

function estimateIsoelectricPoint(protein) {
  if (!protein.length) return 0;
  let lo = 0;
  let hi = 14;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (computeProteinCharge(protein, mid) > 0) lo = mid;
    else hi = mid;
  }
  return Number(((lo + hi) / 2).toFixed(2));
}

export function analyzeLocal(rawInput) {
  const lines = String(rawInput || '').split(/\r?\n/);
  let header = 'Sequência Local';
  const seqLines = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('>')) {
      header = trimmed.slice(1).trim() || header;
    } else {
      seqLines.push(trimmed);
    }
  }
  const dna = seqLines.join('').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  const compMap = { A: 'T', T: 'A', C: 'G', G: 'C' };
  const rnaMap = { A: 'U', T: 'A', C: 'G', G: 'C' };
  const complementDna = dna.split('').map(b => compMap[b] || b).join('');
  const mrna = dna.split('').map(b => rnaMap[b] || '').join('');
  const codons = [];
  const protein = [];
  for (let i = 0; i + 2 < mrna.length; i += 3) {
    const c = mrna.slice(i, i + 3);
    const info = CODONS[c];
    if (!info) continue;
    codons.push({ codon: c, ...info, startNt: i + 1 });
    if (info.abbr === 'STOP') break;
    protein.push({ codon: c, ...info, position: protein.length + 1 });
  }
  const gcCount = (dna.match(/[GC]/g) || []).length;
  const gcPercent = dna.length ? Number(((gcCount / dna.length) * 100).toFixed(1)) : 0;
  const mwDa = Number((protein.reduce((a, r) => a + r.mw, 0) - (protein.length > 1 ? (protein.length - 1) * 18.015 : 0)).toFixed(2));
  const gravy = protein.length ? Number((protein.reduce((a, r) => a + r.kd, 0) / protein.length).toFixed(2)) : 0;

  const revComp = complementDna.split('').reverse().join('');
  const revMrna = revComp.split('').map(b => rnaMap[b] || '').join('');
  const orfs = [];
  const scanOrfs = (seqRna, strandLabel, sign, isReverse) => {
    for (let offset = 0; offset < 3; offset++) {
      let best = null;
      for (let i = offset; i + 2 < seqRna.length; i += 3) {
        if (seqRna.slice(i, i + 3) === 'AUG') {
          const p = [];
          let hasStop = false;
          for (let j = i; j + 2 < seqRna.length; j += 3) {
            const info = CODONS[seqRna.slice(j, j + 3)];
            if (!info) continue;
            if (info.abbr === 'STOP') { hasStop = true; break; }
            p.push({ codon: seqRna.slice(j, j + 3), ...info, position: p.length + 1 });
          }
          const ntLen = p.length * 3 + (hasStop ? 3 : 0);
          if (!best || p.length > best.lengthAa) {
            const fwdStart = isReverse ? Math.max(0, dna.length - (i + ntLen)) : i;
            const fwdEnd = isReverse ? dna.length - i : i + ntLen;
            best = { startNt: i + 1, fwdStart, fwdEnd, lengthAa: p.length, hasStop, mrna: seqRna.slice(i, i + ntLen), protein: p, preview: p.map(x => x.aa).join('') };
          }
        }
      }
      orfs.push({
        frame: `${sign}${offset + 1}`,
        offset,
        isReverse,
        strand: strandLabel,
        hasOrf: Boolean(best),
        ...(best || { startNt: null, fwdStart: 0, fwdEnd: 0, lengthAa: 0, hasStop: false, mrna: '', protein: [], preview: '' })
      });
    }
  };
  scanOrfs(mrna, "Fita Molde (3'→5')", '+', false);
  scanOrfs(revMrna, "Fita Reversa (5'→3' ←)", '-', true);

  const netCharge74 = protein.length ? Number(computeProteinCharge(protein, 7.4).toFixed(2)) : 0;
  const pI = protein.length ? estimateIsoelectricPoint(protein) : 0;

  return {
    header: header || 'Análise Local (Offline)',
    dna,
    complementDna,
    mrna,
    lengthNt: dna.length,
    gcPercent,
    codons,
    protein,
    biochemistry: {
      lengthAa: protein.length,
      mwDa,
      mwKda: Number((mwDa / 1000).toFixed(2)),
      pI,
      netCharge74,
      gravy,
      hydropathyProfile: protein.map(r => ({ pos: r.position, abbr: r.abbr, kd: r.kd }))
    },
    orfs
  };
}

export async function fetchDiseases() {
  try {
    const res = await fetch('/api/v1/catalog/diseases');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.items)) return data.items;
    }
  } catch {
    // Offline fallback
  }
  return FALLBACK_DISEASES;
}

export async function analyzeDna(rawSequence, { signal } = {}) {
  try {
    const res = await fetch('/api/v1/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sequence: rawSequence }),
      signal
    });
    if (res.ok) return await res.json();
    if (res.status >= 400 && res.status < 500) {
      const errData = await res.json().catch(() => ({}));
      if (res.status === 413 || res.status === 429) {
        throw new Error(errData.error || `Erro HTTP ${res.status}`);
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError' || /limite|excede/i.test(err?.message || '')) throw err;
    // Offline fallback
  }
  return analyzeLocal(rawSequence);
}

export function generateRandomCodingDna(codonCount = 6) {
  const sense = Object.keys(CODONS).filter(c => CODONS[c].abbr !== 'STOP');
  const stops = ['UAA', 'UAG', 'UGA'];
  const rnaToDna = { A: 'T', U: 'A', C: 'G', G: 'C' };
  let rna = 'AUG';
  for (let i = 0; i < codonCount - 2; i++) {
    rna += sense[Math.floor(Math.random() * sense.length)];
  }
  rna += stops[Math.floor(Math.random() * stops.length)];
  return rna.split('').map(b => rnaToDna[b]).join('');
}

/**
 * Alinhamento global de Needleman-Wunsch para comparação precisa de indels (WT × Atual).
 */
export function alignNeedlemanWunsch(seqA = '', seqB = '', { match = 2, mismatch = -1, gap = -2 } = {}) {
  const a = String(seqA).toUpperCase();
  const b = String(seqB).toUpperCase();
  const n = a.length;
  const m = b.length;

  if (n * m > 65000) {
    const maxL = Math.max(n, m);
    const alignedA = a.padEnd(maxL, '-');
    const alignedB = b.padEnd(maxL, '-');
    let matches = 0;
    for (let i = 0; i < maxL; i++) if (alignedA[i] === alignedB[i] && alignedA[i] !== '-') matches++;
    return { alignedA, alignedB, score: matches * match, identityPct: maxL ? Number(((matches / maxL) * 100).toFixed(1)) : 100 };
  }

  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = 0; i <= n; i++) dp[i][0] = i * gap;
  for (let j = 0; j <= m; j++) dp[0][j] = j * gap;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const diag = dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch);
      const up = dp[i - 1][j] + gap;
      const left = dp[i][j - 1] + gap;
      dp[i][j] = Math.max(diag, up, left);
    }
  }

  let i = n;
  let j = m;
  const outA = [];
  const outB = [];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? match : mismatch)) {
      outA.push(a[i - 1]);
      outB.push(b[j - 1]);
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + gap) {
      outA.push(a[i - 1]);
      outB.push('-');
      i--;
    } else {
      outA.push('-');
      outB.push(b[j - 1]);
      j--;
    }
  }

  const alignedA = outA.reverse().join('');
  const alignedB = outB.reverse().join('');
  let matches = 0;
  for (let k = 0; k < alignedA.length; k++) {
    if (alignedA[k] === alignedB[k] && alignedA[k] !== '-') matches++;
  }
  const identityPct = alignedA.length ? Number(((matches / alignedA.length) * 100).toFixed(1)) : 100;
  return { alignedA, alignedB, score: dp[n][m], identityPct };
}

const COMP_CODING = { A: 'T', T: 'A', C: 'G', G: 'C' };

function toCodingBase(b) {
  return COMP_CODING[b] || b;
}

function titleCaseAa(abbr = '') {
  if (!abbr || abbr === 'STOP') return 'Ter';
  return abbr[0].toUpperCase() + abbr.slice(1).toLowerCase();
}

/**
 * Gera notação HGVS simplificada (c. em fita codificante + p. proteico) a partir de WT × Atual.
 */
export function formatHgvsVariant(wild, cur) {
  if (!wild || !cur || !wild.dna || !cur.dna || wild.dna === cur.dna) return '';
  const { alignedA, alignedB } = alignNeedlemanWunsch(wild.dna, cur.dna);

  let first = -1;
  let last = -1;
  for (let k = 0; k < alignedA.length; k++) {
    if (alignedA[k] !== alignedB[k]) {
      if (first === -1) first = k;
      last = k;
    }
  }
  if (first === -1) return '';

  let wtPosAt = 0;
  let startWt = 1;
  let endWt = 1;
  for (let k = 0; k <= last; k++) {
    if (alignedA[k] !== '-') wtPosAt++;
    if (k === first) startWt = Math.max(1, wtPosAt);
    if (k === last) endWt = Math.max(startWt, wtPosAt);
  }

  const segA = alignedA.slice(first, last + 1).replace(/-/g, '');
  const segB = alignedB.slice(first, last + 1).replace(/-/g, '');
  let cNotation = '';
  if (segA.length === 1 && segB.length === 1) {
    cNotation = `c.${startWt}${toCodingBase(segA)}>${toCodingBase(segB)}`;
  } else if (segA.length > 0 && segB.length === 0) {
    cNotation = startWt === endWt ? `c.${startWt}del` : `c.${startWt}_${endWt}del`;
  } else if (segA.length === 0 && segB.length > 0) {
    const insCod = segB.split('').map(toCodingBase).join('');
    cNotation = `c.${startWt}_${startWt + 1}ins${insCod}`;
  } else {
    const insCod = segB.split('').map(toCodingBase).join('');
    cNotation = startWt === endWt ? `c.${startWt}delins${insCod}` : `c.${startWt}_${endWt}delins${insCod}`;
  }

  let pNotation = '';
  const wP = wild.protein || [];
  const cP = cur.protein || [];
  const deltaNt = cur.dna.length - wild.dna.length;
  const maxP = Math.max(wP.length, cP.length);
  let diffIdx = -1;
  for (let p = 0; p < maxP; p++) {
    if (wP[p]?.abbr !== cP[p]?.abbr) {
      diffIdx = p;
      break;
    }
  }
  if (diffIdx === -1) {
    pNotation = 'p.(=)';
  } else if (deltaNt !== 0 && Math.abs(deltaNt) % 3 !== 0) {
    const refAa = titleCaseAa(wP[diffIdx]?.abbr || 'Xaa');
    const altAa = titleCaseAa(cP[diffIdx]?.abbr || 'Ter');
    pNotation = `p.${refAa}${diffIdx + 1}${altAa}fs`;
  } else if (deltaNt < 0 && Math.abs(deltaNt) % 3 === 0 && wP[diffIdx]) {
    pNotation = `p.${titleCaseAa(wP[diffIdx].abbr)}${diffIdx + 1}del`;
  } else if (deltaNt > 0 && deltaNt % 3 === 0 && cP[diffIdx]) {
    const prevAa = diffIdx > 0 && wP[diffIdx - 1] ? `${titleCaseAa(wP[diffIdx - 1].abbr)}${diffIdx}` : `Met1`;
    const nextAa = wP[diffIdx] ? `${titleCaseAa(wP[diffIdx].abbr)}${diffIdx + 1}` : 'Ter';
    const insCount = deltaNt / 3;
    const insSeq = cP.slice(diffIdx, diffIdx + insCount).map(r => titleCaseAa(r.abbr)).join('');
    pNotation = `p.${prevAa}_${nextAa}ins${insSeq}`;
  } else if (cP.length < wP.length && wP[diffIdx]) {
    pNotation = `p.${titleCaseAa(wP[diffIdx].abbr)}${diffIdx + 1}Ter`;
  } else if (wP[diffIdx] && cP[diffIdx]) {
    pNotation = `p.${titleCaseAa(wP[diffIdx].abbr)}${diffIdx + 1}${titleCaseAa(cP[diffIdx].abbr)}`;
  }

  return pNotation ? `${cNotation} (${pNotation})` : cNotation;
}

/**
 * Converte sequência codificante 5'→3' (padrão FASTA / NCBI) para fita molde 3'→5' usada pela Bancada.
 */
export function convertCodingToTemplate(codingSeq = '') {
  const clean = String(codingSeq).toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  return clean.split('').map(b => COMP_CODING[b] || b).join('');
}

export const RESTRICTION_ENZYMES = [
  { name: 'EcoRI', site: 'GAATTC', cutOffset: 1, overhang: "5'-AATT" },
  { name: 'BamHI', site: 'GGATCC', cutOffset: 1, overhang: "5'-GATC" },
  { name: 'HindIII', site: 'AAGCTT', cutOffset: 1, overhang: "5'-AGCT" },
  { name: 'PstI', site: 'CTGCAG', cutOffset: 5, overhang: "3'-TGCA" },
  { name: 'XbaI', site: 'TCTAGA', cutOffset: 1, overhang: "5'-CTAG" },
  { name: 'SalI', site: 'GTCGAC', cutOffset: 1, overhang: "5'-TCGA" },
  { name: 'SmaI', site: 'CCCGGG', cutOffset: 3, overhang: 'Cego' },
  { name: 'NotI', site: 'GCGGCCGC', cutOffset: 2, overhang: "5'-GGCC" }
];

/**
 * Varre sítios palindrômicos de enzimas de restrição na fita codificante (5'→3') e calcula fragmentos de digestão (pb).
 */
export function scanRestrictionSites(codingDna = '') {
  const seq = String(codingDna).toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (seq.length < 6) return { hits: [], fragments: seq.length ? [seq.length] : [] };
  const hits = [];
  RESTRICTION_ENZYMES.forEach((enz) => {
    let idx = seq.indexOf(enz.site);
    while (idx !== -1) {
      hits.push({
        enzyme: enz.name,
        site: enz.site,
        overhang: enz.overhang,
        start: idx + 1,
        cutPos: idx + enz.cutOffset
      });
      idx = seq.indexOf(enz.site, idx + 1);
    }
  });
  hits.sort((a, b) => a.cutPos - b.cutPos);
  const cuts = [...new Set(hits.map(h => h.cutPos))];
  const fragments = [];
  let prev = 0;
  cuts.forEach((c) => {
    if (c > prev) fragments.push(c - prev);
    prev = c;
  });
  if (seq.length > prev) fragments.push(seq.length - prev);
  return { hits, fragments };
}

/**
 * Métricas avançadas de bioinformática & biotecnologia (ε280 Pace, %GC3, Tm oligo/primer).
 */
export function computeAdvancedBioMetrics(analysis) {
  if (!analysis || !analysis.dna) {
    return { eps280: 0, gc3Percent: 0, primerTm: 0, primerSeq: '' };
  }
  const protein = analysis.protein || [];
  let nW = 0;
  let nY = 0;
  let nC = 0;
  protein.forEach((r) => {
    if (r.abbr === 'TRP') nW++;
    else if (r.abbr === 'TYR') nY++;
    else if (r.abbr === 'CYS') nC++;
  });
  const eps280 = nW * 5500 + nY * 1490 + Math.floor(nC / 2) * 125;

  const codons = analysis.codons || [];
  const gc3Count = codons.filter(c => c.codon && (c.codon[2] === 'G' || c.codon[2] === 'C')).length;
  const gc3Percent = codons.length ? Number(((gc3Count / codons.length) * 100).toFixed(1)) : 0;

  const coding = analysis.complementDna || '';
  const primerSeq = coding.slice(0, Math.min(20, coding.length));
  let primerTm = 0;
  if (primerSeq.length > 0) {
    const gc = (primerSeq.match(/[GC]/g) || []).length;
    const at = primerSeq.length - gc;
    primerTm = primerSeq.length < 14
      ? Number((2 * at + 4 * gc).toFixed(1))
      : Number((64.9 + (41 * (gc - 16.4)) / primerSeq.length).toFixed(1));
  }
  return { eps280, gc3Percent, primerTm, primerSeq };
}

/**
 * Calcula Uso Relativo de Códons Sinônimos (RSCU) para os códons traduzidos na sequência.
 * RSCU = (observado do códon) / (esperado uniforme entre os k sinônimos do aminoácido).
 */
export function computeCodonUsageRscu(analysis) {
  const codons = (analysis?.codons || []).filter(c => c.abbr && c.abbr !== 'STOP');
  if (!codons.length) return [];
  const synCountsByAa = {};
  Object.values(CODONS).forEach((info) => {
    if (info.abbr !== 'STOP') synCountsByAa[info.abbr] = (synCountsByAa[info.abbr] || 0) + 1;
  });
  const obsByCodon = {};
  const obsByAa = {};
  codons.forEach((c) => {
    obsByCodon[c.codon] = (obsByCodon[c.codon] || 0) + 1;
    obsByAa[c.abbr] = (obsByAa[c.abbr] || 0) + 1;
  });
  return Object.entries(obsByCodon)
    .map(([codon, count]) => {
      const abbr = CODONS[codon]?.abbr || '?';
      const k = synCountsByAa[abbr] || 1;
      const aaTot = obsByAa[abbr] || 1;
      const rscu = Number(((count * k) / aaTot).toFixed(2));
      return { codon, abbr, count, rscu };
    })
    .sort((a, b) => b.rscu - a.rscu || b.count - a.count);
}
