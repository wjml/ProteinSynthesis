/**
 * assets/js/beta/genomics_nextgen_engines.js
 * Motores genômicos de nova geração (ESM puro, Zero-CDN, offline-first):
 * 1. Splicing Real por PWM (5'SS MAG|GTRAGT, 3'SS (Y)10NCAG|G e Branchpoint YURAY)
 * 2. Prime Editing (design completo de pegRNA = spacer + scaffold + RTT + PBS + risco de recorte PAM)
 * 3. Preditor de Reparo MMEJ por Micro-Homologia (Bae/Lindel-lite + taxa out-of-frame %)
 * 4. Dobramento Secundário de RNA (Nussinov/Zuker-lite com pareamento WC + Wobble G-U e ΔG)
 */

import { reverseComplementDna, computeSantaLuciaTm } from '../shared/bioinformatics.js';

const cleanDna = (s = '') => String(s || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');

/* ═══════════════════════════════════════════════════════════════
 * 1. SPLICING REAL POR MATRIZ DE PESOS POSICIONAIS (PWM 5'SS / 3'SS)
 * ═══════════════════════════════════════════════════════════════ */
// Pesos log-odds calibrados para 9-mer doador [-3,-2,-1 | +1,+2,+3,+4,+5,+6] (consenso MAG|GTRAGT)
const PWM_5SS = [
  { A: 0.35, C: 0.35, G: 0.15, T: 0.15 }, // -3 (M)
  { A: 0.65, C: 0.12, G: 0.13, T: 0.10 }, // -2 (A)
  { A: 0.10, C: 0.05, G: 0.80, T: 0.05 }, // -1 (G)
  { A: 0.01, C: 0.01, G: 0.97, T: 0.01 }, // +1 (G)
  { A: 0.01, C: 0.02, G: 0.01, T: 0.96 }, // +2 (T)
  { A: 0.58, C: 0.04, G: 0.35, T: 0.03 }, // +3 (R)
  { A: 0.72, C: 0.08, G: 0.12, T: 0.08 }, // +4 (A)
  { A: 0.08, C: 0.06, G: 0.78, T: 0.08 }, // +5 (G)
  { A: 0.15, C: 0.15, G: 0.18, T: 0.52 }  // +6 (T)
];

export function scoreSpliceSite5(seq9 = '') {
  const s = cleanDna(seq9);
  if (s.length < 9) return { valid: false, score: 0, canonicalGt: false, seq: s };
  const mer = s.slice(0, 9);
  const canonicalGt = mer[3] === 'G' && mer[4] === 'T';
  let logSum = 0;
  let maxSum = 0;
  let minSum = 0;
  for (let i = 0; i < 9; i++) {
    const w = PWM_5SS[i];
    const p = w[mer[i]] || 0.01;
    logSum += Math.log2(p / 0.25);
    maxSum += Math.log2(Math.max(...Object.values(w)) / 0.25);
    minSum += Math.log2(Math.min(...Object.values(w)) / 0.25);
  }
  const rawNorm = ((logSum - minSum) / (maxSum - minSum)) * 100;
  const norm = Math.max(0, Math.min(100, canonicalGt ? rawNorm : rawNorm - 25));
  return {
    valid: true,
    seq: `${mer.slice(0, 3)}|${mer.slice(3)}`,
    canonicalGt,
    score: Number(norm.toFixed(1)),
    strength: norm >= 78 && canonicalGt ? 'forte' : (norm >= 60 && canonicalGt ? 'moderado' : 'fraco')
  };
}

export function scoreSpliceSite3(seq15 = '') {
  const s = cleanDna(seq15);
  if (s.length < 15) return { valid: false, score: 0, canonicalAg: false, pptPct: 0, seq: s };
  const mer = s.slice(0, 15);
  // Posições 0..10: trato de polipirimidinas (C/T); 11: C/T preferido; 12..13: AG canônico; 14: G/+1 éxon
  const canonicalAg = mer[12] === 'A' && mer[13] === 'G';
  const ppt = mer.slice(0, 11);
  const pyrCount = (ppt.match(/[CT]/g) || []).length;
  const pptPct = Number(((pyrCount / 11) * 100).toFixed(1));
  let score = 0;
  if (canonicalAg) score += 52;
  score += (pyrCount / 11) * 34;
  if (mer[11] === 'C' || mer[11] === 'T') score += 8;
  if (mer[14] === 'G' || mer[14] === 'A') score += 6;
  const clamped = Number(Math.max(0, Math.min(100, score)).toFixed(1));
  return {
    valid: true,
    seq: `${mer.slice(0, 14)}|${mer[14]}`,
    canonicalAg,
    pptPct,
    score: clamped,
    strength: clamped >= 78 && canonicalAg ? 'forte' : (clamped >= 60 && canonicalAg ? 'moderado' : 'fraco')
  };
}

export function analyzeSequenceSplicing(wtDna = '', mutDna = '') {
  const wt = cleanDna(wtDna);
  const mut = cleanDna(mutDna);
  const scan = (seq) => {
    const donors = [];
    const acceptors = [];
    const branchpoints = [];
    for (let i = 3; i <= seq.length - 6; i++) {
      if (seq[i] === 'G' && seq[i + 1] === 'T') {
        const res = scoreSpliceSite5(seq.slice(i - 3, i + 6));
        if (res.score >= 55) donors.push({ pos: i + 1, ...res });
      }
    }
    for (let i = 12; i <= seq.length - 3; i++) {
      if (seq[i] === 'A' && seq[i + 1] === 'G') {
        const res = scoreSpliceSite3(seq.slice(i - 12, i + 3));
        if (res.score >= 55) acceptors.push({ pos: i + 1, ...res });
      }
    }
    for (let i = 0; i <= seq.length - 5; i++) {
      const m = seq.slice(i, i + 5);
      if (/^[CT][AT][AG]A[CT]$/.test(m)) branchpoints.push({ pos: i + 4, motif: m });
    }
    donors.sort((a, b) => b.score - a.score);
    acceptors.sort((a, b) => b.score - a.score);
    return { donors: donors.slice(0, 8), acceptors: acceptors.slice(0, 8), branchpoints: branchpoints.slice(0, 8) };
  };

  const wtScan = scan(wt);
  if (!mut || mut === wt) {
    return {
      ...wtScan,
      compared: false,
      deltaScore: 0,
      classification: 'canonico_intacto',
      impactSummary: wtScan.donors.length || wtScan.acceptors.length
        ? `${wtScan.donors.length} doador(es) 5'SS e ${wtScan.acceptors.length} aceptor(es) 3'SS candidatos detectados.`
        : 'Nenhum sítio de splicing forte detectado nesta janela.'
    };
  }

  const mutScan = scan(mut);
  // Comparação pareada por coordenada `pos` (detecta perda real de GT/AG mesmo quando existe outro GT na janela)
  const pairedEvents = [];
  let maxDelta5 = 0;
  let maxDelta3 = 0;
  for (const d of wtScan.donors) {
    const i = d.pos - 1;
    const mutRes = i >= 3 && i + 6 <= mut.length ? scoreSpliceSite5(mut.slice(i - 3, i + 6)) : { score: 0, canonicalGt: false, seq: '' };
    const delta = Number((mutRes.score - d.score).toFixed(1));
    pairedEvents.push({ kind: '5ss', pos: d.pos, wtScore: d.score, mutScore: mutRes.score, delta, wtSeq: d.seq, mutSeq: mutRes.seq || '' });
    if (Math.abs(delta) > Math.abs(maxDelta5)) maxDelta5 = delta;
  }
  const wtDonorPos = new Set(wtScan.donors.map((d) => d.pos));
  for (const md of mutScan.donors) {
    if (wtDonorPos.has(md.pos)) continue;
    const i = md.pos - 1;
    const wtRes = i >= 3 && i + 6 <= wt.length ? scoreSpliceSite5(wt.slice(i - 3, i + 6)) : { score: 0, seq: '' };
    const delta = Number((md.score - wtRes.score).toFixed(1));
    pairedEvents.push({ kind: '5ss', pos: md.pos, wtScore: wtRes.score, mutScore: md.score, delta, wtSeq: wtRes.seq || '', mutSeq: md.seq, cryptic: true });
    if (Math.abs(delta) > Math.abs(maxDelta5)) maxDelta5 = delta;
  }
  for (const a of wtScan.acceptors) {
    const i = a.pos - 1;
    const mutRes = i >= 12 && i + 3 <= mut.length ? scoreSpliceSite3(mut.slice(i - 12, i + 3)) : { score: 0, canonicalAg: false, seq: '' };
    const delta = Number((mutRes.score - a.score).toFixed(1));
    pairedEvents.push({ kind: '3ss', pos: a.pos, wtScore: a.score, mutScore: mutRes.score, delta, wtSeq: a.seq, mutSeq: mutRes.seq || '' });
    if (Math.abs(delta) > Math.abs(maxDelta3)) maxDelta3 = delta;
  }
  const wtAccPos = new Set(wtScan.acceptors.map((a) => a.pos));
  for (const ma of mutScan.acceptors) {
    if (wtAccPos.has(ma.pos)) continue;
    const i = ma.pos - 1;
    const wtRes = i >= 12 && i + 3 <= wt.length ? scoreSpliceSite3(wt.slice(i - 12, i + 3)) : { score: 0, seq: '' };
    const delta = Number((ma.score - wtRes.score).toFixed(1));
    pairedEvents.push({ kind: '3ss', pos: ma.pos, wtScore: wtRes.score, mutScore: ma.score, delta, wtSeq: wtRes.seq || '', mutSeq: ma.seq, cryptic: true });
    if (Math.abs(delta) > Math.abs(maxDelta3)) maxDelta3 = delta;
  }
  pairedEvents.sort((u, v) => Math.abs(v.delta) - Math.abs(u.delta));
  const delta5 = maxDelta5;
  const delta3 = maxDelta3;
  const deltaScore = Math.abs(delta5) >= Math.abs(delta3) ? delta5 : delta3;

  let classification = 'canonico_intacto';
  let impactSummary = 'Sítios canônicos preservados (ΔScore discreto).';
  if (delta5 <= -15) {
    classification = 'perda_doador_skipping';
    impactSummary = `Perda de doador 5'SS (ΔScore ${delta5}): alto risco de Exon Skipping ou retenção de íntron → NMD.`;
  } else if (delta3 <= -15) {
    classification = 'retencao_intron';
    impactSummary = `Perda de aceptor 3'SS (ΔScore ${delta3}): risco de retenção intrônica ou uso de aceptor críptico.`;
  } else if (delta5 >= 15 || delta3 >= 15) {
    classification = 'sitio_criptico';
    impactSummary = `Ativação de sítio críptico (ΔScore +${Math.max(delta5, delta3)}): pode gerar pseudo-éxon e PTC → NMD.`;
  }

  return {
    ...wtScan,
    mutDonors: mutScan.donors,
    mutAcceptors: mutScan.acceptors,
    pairedEvents: pairedEvents.slice(0, 12),
    compared: true,
    deltaScore,
    classification,
    impactSummary
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 2. PRIME EDITING — DESIGN COMPLETO DE pegRNA (PBS + RTT + PAM)
 * ═══════════════════════════════════════════════════════════════ */
const PE_SCAFFOLD_CORE = 'GUUUUAGAGCUAGAAAUAGCAAGUUAAAAUAAGGCUAGUCCGUUAUCAACUUGAAAAAGUGGCACCGAGUCGGUGC';

export function designPrimeEditingPegRna(dna = '', { cutIdx = null, editSeq = 'T', replaceLen = 1, pbsLen = 13, rtLen = 14, strand = '+' } = {}) {
  const rawSeq = cleanDna(dna);
  const isMinus = strand === '-';
  const seq = isMinus ? reverseComplementDna(rawSeq) : rawSeq;
  if (seq.length < 36) {
    return { valid: false, reason: 'Sequência precisa ter ≥ 36 nt para projetar pegRNA (spacer 20 nt + PBS + RTT).' };
  }
  const safePbs = Math.max(8, Math.min(16, Math.round(Number(pbsLen) || 13)));
  const safeRt = Math.max(10, Math.min(28, Math.round(Number(rtLen) || 14)));
  const safeRep = Math.max(0, Math.min(10, Math.round(Number(replaceLen) || 1)));
  const cleanEdit = cleanDna(editSeq);

  // Localiza nick SpCas9(H840A) (3 nt a montante do PAM NGG) ou usa cutIdx fornecido (adaptado para fita '-')
  let nick = Number.isInteger(cutIdx) ? (isMinus ? (seq.length - cutIdx) : cutIdx) : -1;
  let pamPos = -1;
  if (nick < 17 || nick > seq.length - 12) {
    const m = /[ATCG]GG/.exec(seq.slice(20, seq.length - 10));
    if (m) {
      pamPos = 20 + m.index;
      nick = pamPos - 3;
    } else {
      nick = Math.min(seq.length - 14, Math.max(20, Math.floor(seq.length / 2)));
      pamPos = nick + 3;
    }
  } else {
    pamPos = nick + 3;
  }

  const spacerStart = Math.max(0, nick - 17);
  const spacerDna = seq.slice(spacerStart, Math.min(seq.length, spacerStart + 20));
  const pbsDnaTarget = seq.slice(Math.max(0, nick - safePbs), nick);
  const pbsDna = reverseComplementDna(pbsDnaTarget);
  const tmPbsObj = computeSantaLuciaTm(pbsDna, { naMm: 50, mgMm: 1.5 });

  // RTT sintetiza o trecho a jusante do nick incorporando a edição
  const editOffset = 2; // edição +2 nt após o nick
  const preEdit = seq.slice(nick, Math.min(seq.length, nick + editOffset));
  const postEditStart = Math.min(seq.length, nick + editOffset + safeRep);
  const homArmLen = Math.max(6, safeRt - preEdit.length - cleanEdit.length);
  const postEdit = seq.slice(postEditStart, Math.min(seq.length, postEditStart + homArmLen));
  const editedFlapDna = `${preEdit}${cleanEdit}${postEdit}`;
  const rttDna = reverseComplementDna(editedFlapDna);

  const pamOriginal = seq.slice(pamPos, pamPos + 3);
  const editedLocus = `${seq.slice(0, nick + editOffset)}${cleanEdit}${seq.slice(postEditStart)}`;
  const adjPamPos = pamPos + (cleanEdit.length - safeRep);
  const editedPam = (editedFlapDna.length >= 6 && adjPamPos >= 0) ? editedLocus.slice(adjPamPos, adjPamPos + 3) : '';
  const pamRecutRisk = /^[ATCG]GG$/.test(pamOriginal) && /^[ATCG]GG$/.test(editedPam);

  let peScore = 88;
  if (tmPbsObj.tm < 32 || tmPbsObj.tm > 46) peScore -= 12;
  if (safePbs < 10 || safePbs > 15) peScore -= 6;
  if (pamRecutRisk) peScore -= 14;
  if (rttDna.startsWith('C')) peScore -= 8; // 1ª base C no RTT pode parear com G81 do scaffold (Anzalone 2019)
  peScore = Number(Math.max(20, Math.min(99, peScore)).toFixed(1));

  const toRna = (s) => s.replace(/T/g, 'U');
  const pegRna = `${toRna(spacerDna)}-${PE_SCAFFOLD_CORE.slice(0, 12)}…-${toRna(rttDna)}-${toRna(pbsDna)}`;

  return {
    valid: true,
    nickPos: nick,
    pamPos,
    pamOriginal: pamOriginal || 'NGG',
    spacer: toRna(spacerDna),
    pbs: toRna(pbsDna),
    pbsLen: pbsDna.length,
    tmPbs: tmPbsObj.tm,
    rtt: toRna(rttDna),
    rttLen: rttDna.length,
    editedFlapDna,
    pamRecutRisk,
    peScore,
    pegRna,
    recommendation: pamRecutRisk
      ? 'Atenção: PAM NGG permanece intacto após a edição (risco de recorte PE2). Introduza mutação sinônima no PAM.'
      : 'Design PE2/PE3 favorável: PAM interrompido ou fora de risco de recorte; PBS dentro da janela térmica.'
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 3. PREDITOR MMEJ POR MICRO-HOMOLOGIA (BAE / LINDEL-LITE)
 * ═══════════════════════════════════════════════════════════════ */
export function predictMmejDeletions(dna = '', cutIdx = null, { minMh = 2, maxMh = 8, maxDel = 28 } = {}) {
  const seq = cleanDna(dna);
  if (seq.length < 20) return { valid: false, reason: 'Sequência precisa ter ≥ 20 nt para prever reparo MMEJ.' };
  const cut = Number.isInteger(cutIdx) ? Math.max(4, Math.min(seq.length - 4, cutIdx)) : Math.floor(seq.length / 2);
  const seen = new Map();

  for (let mhLen = maxMh; mhLen >= minMh; mhLen--) {
    for (let leftStart = Math.max(0, cut - maxDel); leftStart <= cut - mhLen; leftStart++) {
      const mh = seq.slice(leftStart, leftStart + mhLen);
      for (let rightStart = cut; rightStart <= Math.min(seq.length - mhLen, leftStart + maxDel); rightStart++) {
        if (seq.slice(rightStart, rightStart + mhLen) !== mh) continue;
        const delLen = rightStart - leftStart;
        if (delLen < mhLen || delLen > maxDel) continue;
        const key = `${leftStart}:${delLen}`;
        if (seen.has(key)) continue;
        const gcCount = (mh.match(/[GC]/g) || []).length;
        const patternScore = Number(((mhLen * 2 + gcCount * 1.5) * Math.exp(-delLen / 20)).toFixed(2));
        seen.set(key, {
          mh,
          mhLen,
          delLen,
          leftStart,
          rightStart,
          inFrame: delLen % 3 === 0,
          patternScore,
          editedSeq: seq.slice(0, leftStart) + seq.slice(rightStart)
        });
      }
    }
  }

  const all = [...seen.values()].sort((a, b) => b.patternScore - a.patternScore);
  const totalScore = all.reduce((acc, it) => acc + it.patternScore, 0);
  const outScore = all.filter((it) => !it.inFrame).reduce((acc, it) => acc + it.patternScore, 0);
  const outOfFramePct = totalScore > 0 ? Number(((outScore / totalScore) * 100).toFixed(1)) : 66.7;

  return {
    valid: true,
    cutPos: cut,
    totalPatterns: all.length,
    outOfFramePct,
    topDeletions: all.slice(0, 5)
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 4. DOBRAMENTO SECUNDÁRIO DE RNA (NUSSINOV / ZUKER-LITE)
 * ═══════════════════════════════════════════════════════════════ */
function pairWeight(a, b) {
  if ((a === 'G' && b === 'C') || (a === 'C' && b === 'G')) return 3;
  if ((a === 'A' && b === 'U') || (a === 'U' && b === 'A')) return 2;
  if ((a === 'G' && b === 'U') || (a === 'U' && b === 'G')) return 1;
  return 0;
}

export function foldRnaNussinov(rawSeq = '', { minLoop = 3, maxLen = 80, filterLonely = true } = {}) {
  const fullRna = String(rawSeq || '').toUpperCase().replace(/T/g, 'U').replace(/[^ACGU]/g, '');
  const originalLen = fullRna.length;
  const truncated = originalLen > maxLen;
  const rna = fullRna.slice(0, maxLen);
  const n = rna.length;
  if (n < 6) return { valid: false, rna, originalLen, truncated, dotBracket: '.'.repeat(n), pairs: [], deltaG: 0, pairedPct: 0, hairpinCount: 0 };

  const dp = Array.from({ length: n }, () => new Int16Array(n));
  for (let span = minLoop + 1; span < n; span++) {
    for (let i = 0; i + span < n; i++) {
      const j = i + span;
      let best = dp[i + 1][j];
      if (dp[i][j - 1] > best) best = dp[i][j - 1];
      const w = pairWeight(rna[i], rna[j]);
      if (w > 0 && dp[i + 1][j - 1] + w > best) best = dp[i + 1][j - 1] + w;
      for (let k = i + 1; k < j; k++) {
        const s = dp[i][k] + dp[k + 1][j];
        if (s > best) best = s;
      }
      dp[i][j] = best;
    }
  }

  const pairs = [];
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    if (i >= j) continue;
    if (dp[i][j] === dp[i + 1][j]) {
      stack.push([i + 1, j]);
    } else if (dp[i][j] === dp[i][j - 1]) {
      stack.push([i, j - 1]);
    } else {
      const w = pairWeight(rna[i], rna[j]);
      if (w > 0 && dp[i][j] === dp[i + 1][j - 1] + w) {
        pairs.push([i, j]);
        stack.push([i + 1, j - 1]);
      } else {
        for (let k = i + 1; k < j; k++) {
          if (dp[i][j] === dp[i][k] + dp[k + 1][j]) {
            stack.push([k + 1, j]);
            stack.push([i, k]);
            break;
          }
        }
      }
    }
  }

  pairs.sort((a, b) => a[0] - b[0]);
  let finalPairs = pairs;
  if (filterLonely && pairs.length > 1) {
    const pairSet = new Set(pairs.map(([i, j]) => `${i}:${j}`));
    const stacked = pairs.filter(([i, j]) => pairSet.has(`${i + 1}:${j - 1}`) || pairSet.has(`${i - 1}:${j + 1}`));
    if (stacked.length > 0) finalPairs = stacked;
  }
  const chars = Array(n).fill('.');
  let gcPairs = 0;
  let auPairs = 0;
  let guPairs = 0;
  for (const [i, j] of finalPairs) {
    chars[i] = '(';
    chars[j] = ')';
    const w = pairWeight(rna[i], rna[j]);
    if (w === 3) gcPairs++;
    else if (w === 2) auPairs++;
    else if (w === 1) guPairs++;
  }
  const dotBracket = chars.join('');
  const hairpinCount = (dotBracket.match(/\(\.{3,}\)/g) || []).length;
  const pairedPct = Number((((finalPairs.length * 2) / n) * 100).toFixed(1));
  const deltaG = Number((-(gcPairs * 2.1 + auPairs * 1.1 + guPairs * 0.6) + hairpinCount * 2.4).toFixed(1));

  return {
    valid: true,
    rna,
    originalLen,
    truncated,
    dotBracket,
    pairs: finalPairs,
    gcPairs,
    auPairs,
    guPairs,
    hairpinCount,
    pairedPct,
    deltaG: finalPairs.length ? Math.min(-0.2, deltaG) : 0
  };
}
