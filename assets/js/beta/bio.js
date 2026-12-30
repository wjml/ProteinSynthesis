/**
 * assets/js/beta/bio.js
 * Cliente da API /api/v1 apoiado no núcleo bioinformático isomórfico (../shared/bioinformatics.js)
 * para paridade matemática 100% idêntica online e offline (PWA).
 */

import {
  CODON_TABLE as CODONS,
  GENETIC_CODES,
  getCodonTable,
  DISEASE_CATALOG as FALLBACK_DISEASES,
  analyzeSequence as analyzeLocal,
  parseFasta,
  complementDna,
  reverseComplementDna,
  transcribeTemplate,
  translateRna,
  findSixFrameOrfs,
  computeNetCharge,
  estimatePI,
  computeSantaLuciaTm
} from '../shared/bioinformatics.js';

export {
  CODONS,
  GENETIC_CODES,
  getCodonTable,
  FALLBACK_DISEASES,
  analyzeLocal,
  parseFasta,
  complementDna,
  reverseComplementDna,
  transcribeTemplate,
  translateRna,
  findSixFrameOrfs,
  computeNetCharge,
  estimatePI
};

export async function fetchDiseases(timeoutMs = 2500) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetch('/api/v1/catalog/diseases', ctrl ? { signal: ctrl.signal } : undefined);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.items)) return data.items;
    }
  } catch {
    // Offline / Lie-Fi fallback
  } finally {
    if (timer) clearTimeout(timer);
  }
  return FALLBACK_DISEASES;
}

const MAX_CLIENT_ANALYZE_LEN = 50_000;
let bioWorker = null;
let workerReqId = 0;
let workerDisabled = false;
let inFlightJob = null;
let queuedJob = null;

function makeAbortError() {
  return Object.assign(new Error('Aborted'), { name: 'AbortError' });
}

function resetBioWorker() {
  if (bioWorker) {
    try { bioWorker.terminate(); } catch { /* noop */ }
    bioWorker = null;
  }
  inFlightJob = null;
  queuedJob = null;
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', resetBioWorker);
}

function dispatchNextWorkerJob() {
  if (inFlightJob || !queuedJob || !bioWorker) return;
  const next = queuedJob;
  queuedJob = null;
  if (next.aborted) return;
  inFlightJob = next;
  bioWorker.postMessage({ id: next.id, sequence: next.rawSequence, geneticCode: next.geneticCode });
}

function ensureBioWorker() {
  if (bioWorker) return bioWorker;
  bioWorker = new Worker(new URL('./bio_worker.js', import.meta.url), { type: 'module' });
  bioWorker.onmessage = (e) => {
    const { id, result, error } = e.data || {};
    const job = inFlightJob && inFlightJob.id === id ? inFlightJob : null;
    if (job) {
      inFlightJob = null;
      if (!job.aborted) {
        if (error) job.reject(new Error(error));
        else job.resolve(result);
      }
    }
    dispatchNextWorkerJob();
  };
  const fallbackAll = () => {
    const active = [inFlightJob, queuedJob].filter(Boolean);
    workerDisabled = true;
    resetBioWorker();
    for (const job of active) {
      if (job.aborted) continue;
      try {
        job.resolve(analyzeLocal(job.rawSequence, { geneticCode: job.geneticCode }));
      } catch (err) {
        job.reject(err);
      }
    }
  };
  bioWorker.onerror = fallbackAll;
  bioWorker.onmessageerror = fallbackAll;
  return bioWorker;
}

function analyzeInWorker(rawSequence, { signal, geneticCode = 'standard' } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(makeAbortError());
      return;
    }
    if (workerDisabled) {
      try { resolve(analyzeLocal(rawSequence, { geneticCode })); }
      catch (err) { reject(err); }
      return;
    }
    try {
      ensureBioWorker();
      const job = {
        id: ++workerReqId,
        rawSequence,
        geneticCode,
        aborted: false,
        resolve: null,
        reject: null
      };
      const onAbort = () => {
        job.aborted = true;
        if (queuedJob === job) queuedJob = null;
        reject(makeAbortError());
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      job.resolve = (val) => { signal?.removeEventListener('abort', onAbort); resolve(val); };
      job.reject = (err) => { signal?.removeEventListener('abort', onAbort); reject(err); };

      if (inFlightJob) {
        if (queuedJob) {
          const stale = queuedJob;
          queuedJob = null;
          stale.aborted = true;
          stale.reject(makeAbortError());
        }
        queuedJob = job;
      } else {
        inFlightJob = job;
        bioWorker.postMessage({ id: job.id, sequence: job.rawSequence, geneticCode: job.geneticCode });
      }
    } catch {
      resetBioWorker();
      resolve(analyzeLocal(rawSequence, { geneticCode }));
    }
  });
}

export async function analyzeDna(rawSequence, { signal, geneticCode = 'standard', preferServer = false } = {}) {
  const fullStr = String(rawSequence || '');
  if (fullStr.length > MAX_CLIENT_ANALYZE_LEN) {
    throw new Error(`Sequência excede o limite de segurança de ${MAX_CLIENT_ANALYZE_LEN.toLocaleString('pt-BR')} caracteres.`);
  }
  const seqStr = fullStr;
  if (!preferServer) {
    if (seqStr.length > 2000 && typeof Worker !== 'undefined') {
      return analyzeInWorker(seqStr, { signal, geneticCode });
    }
    return analyzeLocal(seqStr, { geneticCode });
  }
  try {
    const res = await fetch('/api/v1/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sequence: seqStr, geneticCode }),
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
  return analyzeLocal(seqStr, { geneticCode });
}

export function generateRandomCodingDna(codonCount = null, { geneticCode = 'standard', prevLengthNt = 0 } = {}) {
  const table = getCodonTable(geneticCode);
  const allCodons = Object.keys(table);
  const sense = allCodons.filter(c => table[c].abbr !== 'STOP');
  const stops = allCodons.filter(c => table[c].abbr === 'STOP');
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rnaToDna = { A: 'T', U: 'A', C: 'G', G: 'C' };

  // Distribuição centrada em ~20 nt (5–9 códons -> 15–27 nt, média 20,18 nt), evitando repetir o comprimento anterior
  const weights = [5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 9];
  let nCodons = Number(codonCount);
  if (!Number.isFinite(nCodons) || nCodons < 3) {
    const pool = prevLengthNt ? weights.filter(w => w * 3 !== prevLengthNt) : weights;
    nCodons = pick(pool.length ? pool : weights);
  }
  nCodons = Math.max(3, Math.round(nCodons));
  const internalCount = nCodons - 2;

  const byAa = (set) => sense.filter(c => set.has(table[c].aa));
  const hydro = byAa(new Set(['A', 'V', 'L', 'I', 'F', 'W', 'M']));
  const acidic = byAa(new Set(['D', 'E']));
  const basic = byAa(new Set(['K', 'R', 'H']));
  const turns = byAa(new Set(['P', 'G']));
  const cys = byAa(new Set(['C']));
  const polar = byAa(new Set(['S', 'T', 'N', 'Q', 'Y']));

  const chosen = [];
  if (internalCount >= 1 && hydro.length) chosen.push(pick(hydro));
  if (internalCount >= 4 && acidic.length && basic.length) {
    chosen.push(pick(acidic), pick(basic));
  }
  if (internalCount >= 5 && turns.length && Math.random() < 0.55) {
    chosen.push(pick(turns));
  }
  let forceCysIndices = null;
  if (internalCount >= 5 && cys.length && Math.random() < 0.45 && chosen.length + 2 <= internalCount) {
    // Marca par de Cisteínas separadas para formar ponte dissulfeto viável
    forceCysIndices = [pick(cys), pick(cys)];
  }
  while (chosen.length + (forceCysIndices ? 2 : 0) < internalCount) {
    const pool = Math.random() < 0.35 && polar.length ? polar : sense;
    chosen.push(pick(pool));
  }
  // Embaralhamento Fisher-Yates
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  if (forceCysIndices) {
    // Insere Cisteínas com espaçamento >= 3 resíduos (extremidades internas)
    chosen.splice(0, 0, forceCysIndices[0]);
    const farIdx = Math.min(chosen.length, Math.max(3, chosen.length));
    chosen.splice(farIdx, 0, forceCysIndices[1]);
  }

  const rna = `AUG${chosen.slice(0, internalCount).join('')}${stops.length ? pick(stops) : 'UAA'}`;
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

  // Descasca prefixo e sufixo idênticos antes da matriz DP (permite alinhar sequências longas com indels locais)
  let prefix = 0;
  const minLen = Math.min(n, m);
  while (prefix < minLen && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < minLen - prefix && a[n - 1 - suffix] === b[m - 1 - suffix]) suffix++;

  const aMid = a.slice(prefix, n - suffix);
  const bMid = b.slice(prefix, m - suffix);
  const nMid = aMid.length;
  const mMid = bMid.length;
  const prefStr = a.slice(0, prefix);
  const sufStr = suffix > 0 ? a.slice(n - suffix) : '';

  if (nMid === 0 && mMid === 0) {
    return { alignedA: a, alignedB: b, score: n * match, identityPct: 100, truncated: false };
  }

  if (nMid * mMid > 65000) {
    const maxMid = Math.max(nMid, mMid);
    const alignedA = prefStr + aMid.padEnd(maxMid, '-') + sufStr;
    const alignedB = prefStr + bMid.padEnd(maxMid, '-') + sufStr;
    let matches = prefix + suffix;
    for (let k = 0; k < maxMid; k++) {
      if (aMid[k] && bMid[k] && aMid[k] === bMid[k]) matches++;
    }
    return {
      alignedA,
      alignedB,
      score: matches * match,
      identityPct: alignedA.length ? Number(((matches / alignedA.length) * 100).toFixed(1)) : 100,
      truncated: true
    };
  }

  const dp = Array.from({ length: nMid + 1 }, () => new Int32Array(mMid + 1));
  for (let i = 0; i <= nMid; i++) dp[i][0] = i * gap;
  for (let j = 0; j <= mMid; j++) dp[0][j] = j * gap;

  for (let i = 1; i <= nMid; i++) {
    for (let j = 1; j <= mMid; j++) {
      const diag = dp[i - 1][j - 1] + (aMid[i - 1] === bMid[j - 1] ? match : mismatch);
      const up = dp[i - 1][j] + gap;
      const left = dp[i][j - 1] + gap;
      dp[i][j] = Math.max(diag, up, left);
    }
  }

  let i = nMid;
  let j = mMid;
  const outA = [];
  const outB = [];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (aMid[i - 1] === bMid[j - 1] ? match : mismatch)) {
      outA.push(aMid[i - 1]);
      outB.push(bMid[j - 1]);
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + gap) {
      outA.push(aMid[i - 1]);
      outB.push('-');
      i--;
    } else {
      outA.push('-');
      outB.push(bMid[j - 1]);
      j--;
    }
  }

  const alignedA = prefStr + outA.reverse().join('') + sufStr;
  const alignedB = prefStr + outB.reverse().join('') + sufStr;
  let matches = 0;
  for (let k = 0; k < alignedA.length; k++) {
    if (alignedA[k] === alignedB[k] && alignedA[k] !== '-') matches++;
  }
  const identityPct = alignedA.length ? Number(((matches / alignedA.length) * 100).toFixed(1)) : 100;
  return { alignedA, alignedB, score: (prefix + suffix) * match + dp[nMid][mMid], identityPct, truncated: false };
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
  const { alignedA, alignedB, truncated } = alignNeedlemanWunsch(wild.dna, cur.dna);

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
  let wtPosBeforeFirst = 0;
  let startWt = 1;
  let endWt = 1;
  for (let k = 0; k <= last; k++) {
    if (k === first) wtPosBeforeFirst = wtPosAt;
    if (alignedA[k] !== '-') wtPosAt++;
    if (k === first) startWt = Math.max(1, wtPosAt);
    if (k === last) endWt = Math.max(startWt, wtPosAt);
  }

  if (truncated) {
    return `c.${startWt}_${endWt}delins(complexo >255 nt) (p.?)`;
  }

  const segA = alignedA.slice(first, last + 1).replace(/-/g, '');
  const segB = alignedB.slice(first, last + 1).replace(/-/g, '');
  let cNotation = '';
  if (segA.length === 1 && segB.length === 1) {
    cNotation = `c.${startWt}${toCodingBase(segA)}>${toCodingBase(segB)}`;
  } else if (segA.length > 0 && segB.length === 0) {
    cNotation = startWt === endWt ? `c.${startWt}del` : `c.${startWt}_${endWt}del`;
  } else if (segA.length === 0 && segB.length > 0) {
    const insCod = segB.length > 12 ? `(${segB.length}nt)` : segB.split('').map(toCodingBase).join('');
    cNotation = wtPosBeforeFirst === 0
      ? `c.-1_1ins${insCod}`
      : `c.${startWt}_${startWt + 1}ins${insCod}`;
  } else {
    let multiPoint = null;
    if (wild.dna.length === cur.dna.length) {
      const diffs = [];
      for (let i = 0; i < wild.dna.length; i++) {
        if (wild.dna[i] !== cur.dna[i]) diffs.push({ pos: i + 1, a: wild.dna[i], b: cur.dna[i] });
      }
      const hasIdenticalBetween = diffs.length >= 2 && diffs.length <= 4
        && (diffs[diffs.length - 1].pos - diffs[0].pos + 1) > diffs.length;
      if (hasIdenticalBetween) multiPoint = diffs;
    }
    if (multiPoint) {
      cNotation = `c.[${multiPoint.map(d => `${d.pos}${toCodingBase(d.a)}>${toCodingBase(d.b)}`).join(';')}]`;
    } else {
      const insCod = segB.length > 12 ? `(${segB.length}nt)` : segB.split('').map(toCodingBase).join('');
      cNotation = startWt === endWt ? `c.${startWt}delins${insCod}` : `c.${startWt}_${endWt}delins${insCod}`;
    }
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
    const refAa = titleCaseAa(wP[diffIdx]?.abbr || (wild.codons?.[diffIdx]?.abbr === 'STOP' ? 'Ter' : 'Xaa'));
    const altAa = titleCaseAa(cP[diffIdx]?.abbr || 'Ter');
    const cCodons = cur.codons || [];
    const stopIdx = cCodons.findIndex((c, idx) => idx >= diffIdx && c.abbr === 'STOP');
    if (altAa === 'Ter' || stopIdx === diffIdx) {
      pNotation = `p.${refAa}${diffIdx + 1}Ter`;
    } else {
      const terSuffix = stopIdx > diffIdx ? `Ter${stopIdx - diffIdx + 1}` : 'Ter?';
      pNotation = `p.${refAa}${diffIdx + 1}${altAa}fs${terSuffix}`;
    }
  } else if (deltaNt < 0 && Math.abs(deltaNt) % 3 === 0 && wP[diffIdx]) {
    const delCount = Math.abs(deltaNt) / 3;
    const lastDel = delCount > 1 ? wP[diffIdx + delCount - 1] : null;
    pNotation = lastDel
      ? `p.${titleCaseAa(wP[diffIdx].abbr)}${diffIdx + 1}_${titleCaseAa(lastDel.abbr)}${diffIdx + delCount}del`
      : `p.${titleCaseAa(wP[diffIdx].abbr)}${diffIdx + 1}del`;
  } else if (deltaNt > 0 && deltaNt % 3 === 0 && cP[diffIdx]) {
    const insCount = deltaNt / 3;
    const insSeq = insCount > 4
      ? `(${insCount}aa)`
      : cP.slice(diffIdx, diffIdx + insCount).map(r => titleCaseAa(r.abbr)).join('');
    if (diffIdx === 0) {
      const afterFirst = wP[1] ? `${titleCaseAa(wP[1].abbr)}2` : 'Ter';
      pNotation = `p.Met1_${afterFirst}ins${insSeq}`;
    } else {
      const prevAa = wP[diffIdx - 1] ? `${titleCaseAa(wP[diffIdx - 1].abbr)}${diffIdx}` : 'Met1';
      const nextAa = wP[diffIdx] ? `${titleCaseAa(wP[diffIdx].abbr)}${diffIdx + 1}` : 'Ter';
      pNotation = `p.${prevAa}_${nextAa}ins${insSeq}`;
    }
  } else if (diffIdx === wP.length && wild.codons?.[diffIdx]?.abbr === 'STOP' && cP[diffIdx]) {
    const hasNewStop = (cur.codons || []).some((c, idx) => idx > diffIdx && c.abbr === 'STOP');
    const extLen = cP.length - wP.length;
    pNotation = `p.Ter${diffIdx + 1}${titleCaseAa(cP[diffIdx].abbr)}ext*${hasNewStop ? extLen : '?'}`;
  } else if (cP.length < wP.length && wP[diffIdx]) {
    pNotation = `p.${titleCaseAa(wP[diffIdx].abbr)}${diffIdx + 1}Ter`;
  } else if (wP[diffIdx] && cP[diffIdx]) {
    if (diffIdx === 0 && wP[0].abbr === 'MET' && cP[0].abbr !== 'MET') {
      pNotation = 'p.Met1?';
    } else {
      pNotation = `p.${titleCaseAa(wP[diffIdx].abbr)}${diffIdx + 1}${titleCaseAa(cP[diffIdx].abbr)}`;
    }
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
    return { eps280: 0, eps280Ox: 0, eps280Red: 0, nCys: 0, gc3Percent: 0, primerTm: 0, primerSeq: '' };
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
  const eps280Red = nW * 5500 + nY * 1490;
  const eps280Ox = eps280Red + Math.floor(nC / 2) * 125;

  const codons = analysis.codons || [];
  const gc3Count = codons.filter(c => c.codon && (c.codon[2] === 'G' || c.codon[2] === 'C')).length;
  const gc3Percent = codons.length ? Number(((gc3Count / codons.length) * 100).toFixed(1)) : 0;

  const coding = analysis.complementDna || '';
  const primerSeq = coding.slice(0, Math.min(20, coding.length));
  let primerTm = 0;
  if (primerSeq.length >= 4) {
    primerTm = computeSantaLuciaTm(primerSeq).tm;
  } else if (primerSeq.length > 0) {
    const gc = (primerSeq.match(/[GC]/g) || []).length;
    const at = primerSeq.length - gc;
    primerTm = Number((2 * at + 4 * gc).toFixed(1));
  }
  return { eps280: eps280Ox, eps280Ox, eps280Red, nCys: nC, gc3Percent, primerTm, primerSeq };
}

/**
 * Calcula Uso Relativo de Códons Sinônimos (RSCU) para os códons traduzidos na sequência.
 * RSCU = (observado do códon) / (esperado uniforme entre os k sinônimos do aminoácido).
 */
export function computeCodonUsageRscu(analysis, overrideCodons = null) {
  const src = Array.isArray(overrideCodons) ? overrideCodons : (analysis?.codons || []);
  const codons = src.filter(c => c && c.codon && c.abbr && c.abbr !== 'STOP');
  if (!codons.length) return [];
  const table = getCodonTable(analysis?.geneticCode || 'standard');
  const synCountsByAa = {};
  Object.values(table).forEach((info) => {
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
      const abbr = table[codon]?.abbr || '?';
      const k = synCountsByAa[abbr] || 1;
      const aaTot = obsByAa[abbr] || 1;
      const rscu = Number(((count * k) / aaTot).toFixed(2));
      return { codon, abbr, count, rscu };
    })
    .sort((a, b) => b.rscu - a.rscu || b.count - a.count);
}
