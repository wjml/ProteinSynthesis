import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSequence, findSixFrameOrfs, parseFasta, DISEASE_CATALOG } from '../../src/api/bioinformatics.js';
import { analyzeLocal, alignNeedlemanWunsch, formatHgvsVariant, convertCodingToTemplate, scanRestrictionSites, computeAdvancedBioMetrics, computeCodonUsageRscu, FALLBACK_DISEASES } from '../../assets/js/beta/bio.js';
import { findPamTargets, checkHdrPamPreservation, computeLinkage, computeThreePointCross, computeHardyWeinberg, computeBreedingResponse, computeDeterministicTrajectory } from '../../assets/js/beta/labs.js';
import { buildDynamicQuizItem } from '../../assets/js/beta/quiz_bank.js';
import { PEDIGREE_PATTERNS, computeBayesianCarrierRisk, KARYOTYPE_CONDITIONS, simulateNondisjunction } from '../../assets/js/beta/labs_extra.js';
import { computeReplicationStepLimits } from '../../assets/js/beta/visuals_mol.js';
import {
  sampleRibbonAt,
  findMismatchBase,
  buildMolecularPopoverInfo
} from '../../assets/js/beta/replication_engine.js';
import {
  getReleaseFactorFor,
  analyzeWobblePair,
  buildRibosomePopoverInfo,
  buildPreMrnaModel,
  buildTxPopoverInfo
} from '../../assets/js/beta/dogma_engine.js';
import {
  buildContouredBasePath,
  buildLocalBasePath,
  emitContouredBase,
  emitLocalRotatedBase,
  emitHBondDots,
  emitHelixRibbon
} from '../../assets/js/beta/dna_glyphs.js';
import {
  build3dDefs,
  classSphereFill,
  catmullRomPath,
  emit3dSphere
} from '../../assets/js/beta/svg_3d_defs.js';

test('parseFasta e analyzeLocal removem cabeçalho >FASTA e mantêm paridade offline/online', () => {
  const raw = '>HBB_ATGC_HEADER\nTACCACGTGGACTGAGGACTCCTC';
  const parsed = parseFasta(raw);
  assert.equal(parsed.header, 'HBB_ATGC_HEADER');
  assert.equal(parsed.sequence, 'TACCACGTGGACTGAGGACTCCTC');

  const srv = analyzeSequence(raw);
  const loc = analyzeLocal(raw);
  assert.equal(loc.dna, srv.dna);
  assert.equal(loc.lengthNt, 24);
  assert.equal(loc.gcPercent, srv.gcPercent);
  assert.equal(loc.biochemistry.lengthAa, srv.biochemistry.lengthAa);
  assert.ok(Math.abs(loc.biochemistry.pI - srv.biochemistry.pI) <= 0.02);
});

test('findSixFrameOrfs e analyzeLocal localizam o ORF mais longo mesmo após um AUG curto precoce', () => {
  // Frame +1 template: TAC(AUG) ATT(UAA) | TAC(AUG) CAC(GUG) GTG(CAC) GAC(CUG) TGA(ACU) GGA(CCU)
  // 1º AUG: 1 aa + STOP; 2º AUG no mesmo frame: 6 aa (mais longo!)
  const dna = 'TACATTTACCACGTGGACTGAGGA';
  const srvOrfs = findSixFrameOrfs(dna);
  const f1Srv = srvOrfs.find(f => f.frame === '+1');
  assert.equal(f1Srv.hasOrf, true);
  assert.equal(f1Srv.lengthAa, 6);
  assert.equal(f1Srv.startNt, 7);

  const locOrfs = analyzeLocal(dna).orfs;
  const f1Loc = locOrfs.find(f => f.frame === '+1');
  assert.equal(f1Loc.lengthAa, 6);
  assert.equal(f1Loc.startNt, 7);
});

test('pI de proteína vazia é 0 tanto no servidor quanto offline', () => {
  const srv = analyzeSequence('AT');
  const loc = analyzeLocal('AT');
  assert.equal(srv.biochemistry.pI, 0);
  assert.equal(loc.biochemistry.pI, 0);
});

test('computeReplicationStepLimits preserva invariantes para n=1..24 em okLen=3 e okLen=4', () => {
  for (const okLen of [3, 4]) {
    for (let n = 1; n <= 24; n++) {
      const lim = computeReplicationStepLimits(n, okLen);
      assert.ok(lim.lastLen >= 1 && lim.lastLen <= okLen);
      assert.equal(lim.hasPrev, n > okLen);
      assert.equal(lim.stepMat, n + lim.lastLen);
      assert.equal(lim.stepLig, lim.hasPrev ? lim.stepMat + 1 : lim.stepMat);
      assert.equal(lim.completeOpen, lim.stepLig + 1);
      assert.equal(lim.maxPos, lim.completeOpen + 1);
    }
  }
});

test('sampleRibbonAt executa lookup O(1) exato com interpolação linear e clamp nas bordas', () => {
  const samples = [
    { x: 10, yA: 100, yB: 200, depth: 0, amp: 20, yTopA: 40, yTopB: 80 },
    { x: 20, yA: 120, yB: 180, depth: 1, amp: 10, yTopA: 50, yTopB: 70 },
    { x: 30, yA: 140, yB: 160, depth: -1, amp: 0, yTopA: 60, yTopB: 60 }
  ];
  assert.deepEqual(sampleRibbonAt(samples, 5), samples[0]);
  assert.deepEqual(sampleRibbonAt(samples, 50), samples[2]);
  const mid = sampleRibbonAt(samples, 15);
  assert.equal(mid.yA, 110);
  assert.equal(mid.yB, 190);
  assert.equal(mid.depth, 0.5);
  assert.equal(mid.yTopA, 45);
  assert.equal(sampleRibbonAt([], 15).yA, 165);
});

test('findMismatchBase retorna sempre base distinta e buildMolecularPopoverInfo cobre prok/euk', () => {
  for (const b of ['A', 'T', 'C', 'G', 'U']) {
    const wrong = findMismatchBase(b);
    assert.notEqual(wrong, b);
    assert.match(wrong, /^[ATCG]$/);
  }
  const prok = { key: 'prok', helFull: 'Helicase DnaB', topoFull: 'DNA Girase (Topo II)', ligase: 'DNA Ligase' };
  const euk = { key: 'euk', helFull: 'Helicase CMG', topoFull: 'Topoisomerase I/II', ligase: 'DNA Ligase I' };
  for (const kind of ['hel', 'topo', 'tau', 'tert', 'flap', 'exo', 'clamp', 'ligase', 'mut']) {
    const pInfo = buildMolecularPopoverInfo(kind, prok, { pair: 'A·C' });
    const eInfo = buildMolecularPopoverInfo(kind, euk, { pair: 'G·T' });
    assert.ok(pInfo.title.length > 0 && pInfo.body.length > 0);
    assert.ok(eInfo.title.length > 0 && eInfo.body.length > 0);
  }
  assert.match(buildMolecularPopoverInfo('exo', euk, { pair: 'G·T' }).body, /G·T/);
  assert.match(buildMolecularPopoverInfo('tert', euk).body, /TERC: 3'-AAUCCC-5'/);
});

test('dogma_engine: fatores de liberação 70S/80S, Wobble e popovers do Ribossomo 2.0', () => {
  assert.equal(getReleaseFactorFor('UAG', 'prok'), 'RF1 + RF3·GTP');
  assert.equal(getReleaseFactorFor('UGA', 'prok'), 'RF2 + RF3·GTP');
  assert.equal(getReleaseFactorFor('UAA', 'euk'), 'eRF1 + eRF3·GTP');
  assert.equal(analyzeWobblePair('AUG', 'UAC').kind, 'strict');
  assert.equal(analyzeWobblePair('GUC', 'CAG').kind, 'wobble-4');
  assert.match(buildRibosomePopoverInfo('ptc', 'euk').title, /28S rRNA/);
  assert.match(buildRibosomePopoverInfo('ptc', 'prok').title, /23S rRNA/);
});

test('dogma_engine: buildPreMrnaModel gera éxons/íntrons GU-A-AG, Exon Skipping e modo Procarioto', () => {
  const dna = 'TACCACGTGGACTGAGGACTCCTC';
  const eukCan = buildPreMrnaModel(dna, { org: 'euk', altSplice: false });
  assert.equal(eukCan.exons.length, 3);
  assert.equal(eukCan.introns.length, 2);
  assert.equal(eukCan.introns[0].donor, 'GU');
  assert.equal(eukCan.introns[0].acceptor, 'AG');
  assert.equal(eukCan.matureMrna, eukCan.rawRna);
  assert.ok(eukCan.preMrna.length > eukCan.matureMrna.length);

  const eukAlt = buildPreMrnaModel(dna, { org: 'euk', altSplice: true });
  assert.equal(eukAlt.exons[1].skipped, true);
  assert.ok(eukAlt.matureMrna.length < eukCan.matureMrna.length);

  const prok = buildPreMrnaModel(dna, { org: 'prok' });
  assert.equal(prok.introns.length, 0);
  assert.equal(prok.matureMrna, prok.rawRna);
  assert.match(buildTxPopoverInfo('lariat', 'euk').body, /2'–5'/);
  assert.match(buildTxPopoverInfo('terminator', 'prok').title, /Rho-Independente/);
});

test('Fase 4: alignNeedlemanWunsch e formatHgvsVariant alinham indels e formatam HbS e CFTR ΔF508', () => {
  const aln = alignNeedlemanWunsch('TACTAGTAGAAAGAA', 'TACTAGTAGGAA');
  assert.equal(aln.alignedA.length, aln.alignedB.length);
  assert.ok(aln.alignedB.includes('---'));

  const wtHbs = analyzeLocal('TACCACGTGGACTGAGGACTCCTC');
  const mutHbs = analyzeLocal('TACCACGTGGACTGAGGACACCTC');
  assert.equal(formatHgvsVariant(wtHbs, mutHbs), 'c.20A>T (p.Glu7Val)');

  const wtCftr = analyzeLocal('TACTAGTAGAAAGAA');
  const mutCftr = analyzeLocal('TACTAGTAGGAA');
  assert.match(formatHgvsVariant(wtCftr, mutCftr), /^c\.10_12del/);
});

test('Fase 4: Laboratórios (CRISPR dual-strand Cas9/Cas12a, Ligação cM, PopGen determinística, MT Pedigree, Filadélfia)', () => {
  const seq = 'TTTAACGTACGTACGTACGTACGTCCAGGTCGATCGATCGATCGATCGATCGGG';
  const cas9 = findPamTargets(seq, { nuclease: 'cas9', bothStrands: true });
  assert.ok(cas9.some(t => t.strand === '+') && cas9.some(t => t.strand === '-'));
  const cas12a = findPamTargets(seq, { nuclease: 'cas12a', bothStrands: true });
  assert.ok(cas12a.length >= 1 && cas12a[0].pamType === 'TTTV' && cas12a[0].cutType === 'staggered');

  const link = computeLinkage(0.2, 'coupling', 'testcross');
  assert.equal(link.cm, 20);
  assert.equal(link.cells[0].pct, 40);
  assert.equal(link.cells[1].pct, 10);

  const det = computeDeterministicTrajectory(0.5, 20, { fitness: { wAA: 1.2, wAa: 1.0, waa: 0.8 }, migration: 0.05, pMigrant: 0.5, inbreedingF: 0.1 });
  assert.equal(det.length, 21);
  assert.ok(det[20] > det[0]);

  assert.equal(PEDIGREE_PATTERNS.MT.affected.has('I-2'), true);
  assert.match(computeBayesianCarrierRisk('AR', { consang: true }), /F = 1\/16/);
  assert.deepEqual(KARYOTYPE_CONDITIONS.philadelphia.translocPairs, [9, 22]);
});

test('Painel 8 Especialistas: Biotecnologia (Restrição/Tm/ε280), Melhoramento R=h²S, Haldane/Kosambi, Bayes XR e Robertsoniana', () => {
  // Orientação 5'->3' NCBI -> 3'->5' molde + inserção in-frame HGVS
  assert.equal(convertCodingToTemplate('ATGGTGCAC'), 'TACCACGTG');
  const wtIns = analyzeLocal('TACCACGTG');
  const mutIns = analyzeLocal('TACCACGTCGTG');
  assert.match(formatHgvsVariant(wtIns, mutIns), /ins/);

  // Enzimas de restrição EcoRI + BamHI + métricas avançadas ε280 / %GC3 / Tm
  const dig = scanRestrictionSites('ATGGAATTCGCGGGATCCTAA');
  assert.equal(dig.hits.length, 2);
  assert.equal(dig.hits[0].enzyme, 'EcoRI');
  assert.equal(dig.hits[1].enzyme, 'BamHI');
  assert.deepEqual(dig.fragments, [4, 9, 8]);
  const adv = computeAdvancedBioMetrics(analyzeLocal('TACTGGATACAA')); // AUG-ACC-UAU-GUU -> Tyr(1490)
  assert.ok(adv.eps280 >= 1490 && adv.primerTm > 0);

  // Wobble corrigido (5' do anticódon = a[2]) + família 4-box completa (incl. GUA/GUG)
  assert.equal(analyzeWobblePair('GUG', 'CAC').kind, 'wobble-4');
  assert.match(analyzeWobblePair('AUG', 'UAC').badge, /G≡5'C/);

  // Haldane & Kosambi + HW gl=1 (MLE) vs gl=2 (p fixo) + Equação do Melhorista R=h²S
  const link = computeLinkage(0.2, 'coupling', 'testcross');
  assert.ok(link.haldaneCm > link.kosambiCm && link.kosambiCm > link.cm);
  const hwMle = computeHardyWeinberg(0.6, 200, 72, 96, 32, { useSampleMle: true });
  assert.equal(hwMle.df, 1);
  assert.equal(hwMle.chi2Critical, 3.841);
  const breed = computeBreedingResponse({ vA: 40, vD: 15, vE: 45, selectionDiff: 10, mean0: 100, generations: 10 });
  assert.equal(breed.h2, 0.4);
  assert.equal(breed.R, 4);
  assert.equal(breed.finalMean, 140);

  // Aconselhamento Bayesiano paramétrico (XR com 2 filhos normais = 20.0%) + Meiose II paterna + Robertsoniana
  assert.match(computeBayesianCarrierRisk('XR', { normalSons: 2 }), /20\.0%/);
  assert.deepEqual(simulateNondisjunction('meiosis2', 'paternal').gametes, ['X (n)', 'X (n)', 'YY (n+1)', '0 (n-1)']);
  assert.deepEqual(KARYOTYPE_CONDITIONS.robertsonian.translocPairs, [14, 21]);
});

test('Rodada 1: Catálogo corrigido, RSCU, 3 pontos, HDR PAM check, Cap 5 co-transcricional e Quiz diff', () => {
  const srvHbb = DISEASE_CATALOG.find(d => d.id === 'hbb_crispr');
  const locHbb = FALLBACK_DISEASES.find(d => d.id === 'hbb_crispr');
  assert.equal(srvHbb.mutDna, locHbb.mutDna);
  // Verifica transversão real CTC->CAC no códon 7 (p.Glu6Val em sequência estendida)
  assert.equal(srvHbb.wildDna.slice(18, 21), 'CTC');
  assert.equal(srvHbb.mutDna.slice(18, 21), 'CAC');

  const rscu = computeCodonUsageRscu(analyzeLocal('TACCACGTGGACTGAGGACTCCTC'));
  assert.ok(rscu.length >= 4 && rscu.every(r => r.rscu > 0));

  const tp = computeThreePointCross({ nPar: 760, nSco1: 110, nSco2: 120, nDco: 10 });
  assert.equal(tp.dAB, 12);
  assert.equal(tp.dBC, 13);
  assert.ok(tp.interference > 0.3);

  const hdrWarn = checkHdrPamPreservation('AAAGGTTGGCC', { pam: 'TGG', nuclease: 'cas9' });
  assert.equal(hdrWarn.intact, true);

  const txEuk = buildPreMrnaModel('TACCACGTGGACTGAGGACTCCTC', { org: 'euk' });
  assert.ok(txEuk.phases.cap5 <= txEuk.phases.elongEnd);

  const hardQ = buildDynamicQuizItem('molecular', 'dificil');
  assert.equal(hardQ.diff, 'dificil');
});

test('Rodada A: HDR PAM posicional (+/-), Wobble AUA Ile, MT prole paterna, rob(14;21) 45 cromossomos e Bayes XR', () => {
  // PAM posicional não dispara falso positivo por AGG distante fora do locus
  const seqWithDistantAgg = 'A'.repeat(20) + 'TCG' + 'C'.repeat(10) + 'AGG';
  assert.equal(checkHdrPamPreservation(seqWithDistantAgg, { index: 0, pam: 'AGG', strand: '+', nuclease: 'cas9' }).intact, false);
  // PAM na fita reversa (-) corresponde a CCN na fita +
  const seqRevIntact = 'CCT' + 'A'.repeat(20);
  assert.equal(checkHdrPamPreservation(seqRevIntact, { index: 3, pam: 'AGG', strand: '-', nuclease: 'cas9' }).intact, true);

  // Wobble Ile 3-box (AUA nunca classificado como sinônimo purina<->purina com AUG)
  const wIle = analyzeWobblePair('AUA', 'UAU');
  assert.equal(wIle.kind, 'wobble-3');
  assert.match(wIle.note, /AUG/);

  // Pedigree MT inclui prole não-afetada do homem afetado II-2 (III-5, III-6)
  assert.equal(PEDIGREE_PATTERNS.MT.genotypes['III-5'], 'mtWT');
  assert.equal(PEDIGREE_PATTERNS.MT.affected.has('III-5'), false);

  // Bayes XR distingue risco/gestação e feto masculino
  const xrMsg = computeBayesianCarrierRisk('XR', { normalSons: 2 });
  assert.match(xrMsg, /Risco\/gestação = 5\.0%/);
  assert.match(xrMsg, /Feto masculino = 10\.0%/);

  // Cariótipo Robertsoniano define fusão [14, 21]
  assert.deepEqual(KARYOTYPE_CONDITIONS.robertsonian.robFusion, [14, 21]);
});

test('Rodada C: Quiz CRISPR/ENEM, getQuizHint e mapeamento Cap. 6 CRISPR no Atlas', async () => {
  const { STATIC_QUIZ_BANK, buildDynamicQuizItem, getQuizHint } = await import('../../assets/js/beta/quiz_bank.js');
  const { ATLAS_CHAPTER_META } = await import('../../assets/js/beta/atlas_extras.js');

  const crisprQs = STATIC_QUIZ_BANK.filter(q => q.cat === 'crispr');
  const enemQs = STATIC_QUIZ_BANK.filter(q => q.enem === true);
  assert.ok(crisprQs.length >= 6, `Esperava >= 6 questões CRISPR, veio ${crisprQs.length}`);
  assert.ok(enemQs.length >= 6, `Esperava >= 6 questões ENEM, veio ${enemQs.length}`);

  const dynCrispr = buildDynamicQuizItem('crispr', 'medio');
  assert.equal(dynCrispr.cat, 'crispr');
  assert.equal(dynCrispr.opts.length, 4);
  assert.ok(getQuizHint(dynCrispr).length > 10);
  assert.equal(ATLAS_CHAPTER_META.crispr.cat, 'crispr');
});

test('Rodada D1: Núcleo bioinformático isomórfico único (shared === server === browser)', async () => {
  const shared = await import('../../assets/js/shared/bioinformatics.js');
  const srv = await import('../../src/api/bioinformatics.js');
  const cli = await import('../../assets/js/beta/bio.js');
  assert.strictEqual(srv.analyzeSequence, shared.analyzeSequence);
  assert.strictEqual(cli.analyzeLocal, shared.analyzeSequence);
  assert.strictEqual(cli.CODONS, shared.CODON_TABLE);
  assert.strictEqual(cli.FALLBACK_DISEASES, shared.DISEASE_CATALOG);
});

test('Rodada D2: Motores de Pós-Graduação (SantaLucia NN, Gel RFLP DdeI, CBE/ABE, 8 Classes LOD, Bulmer, ACMG 2015, RT-qPCR e NSGC)', async () => {
  const eng = await import('../../assets/js/beta/research_engines.js');

  // 1. SantaLucia 1998 Nearest-Neighbor Primers
  const hbbWt = 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTG';
  const hbbMut = 'ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTG';
  const pair = eng.designPrimerPair(hbbWt, { targetLen: 18, naMm: 50 });
  assert.equal(pair.valid, true);
  assert.ok(pair.fwd.tm > 40 && pair.fwd.tm < 80, `Tm Fwd fora do esperado: ${pair.fwd.tm}`);
  assert.ok(pair.rev.tm > 40 && pair.rev.tm < 80, `Tm Rev fora do esperado: ${pair.rev.tm}`);

  // 2. Gel PCR-RFLP com DdeI (CTNAG): cliva HbA (CTGAG), perde o sítio em HbS (CTGTG)!
  const digWt = eng.simulateVirtualDigest(hbbWt, 'DdeI (HbS RFLP)', 'linear');
  const digMut = eng.simulateVirtualDigest(hbbMut, 'DdeI (HbS RFLP)', 'linear');
  assert.equal(digWt.cuts.length, 1);
  assert.equal(digWt.fragments.length, 2);
  assert.equal(digMut.cuts.length, 0);
  assert.deepEqual(digMut.fragments, [hbbMut.length]);
  const digCirc = eng.simulateVirtualDigest('AAAGAATTCGGGGAATTCAAA', 'EcoRI', 'circular');
  assert.equal(digCirc.fragments.length, 2);

  // 3. Base Editing (CBE C->T / ABE A->G na janela nt 4–8) + Off-Targets
  const targetMock = { index: 0, strand: '+', protospacer: 'ATGGTGCACCTGACTCCTGT', pam: 'GGA' };
  const cbe = eng.simulateBaseEditing('ATGGTGCACCTGACTCCTGTGGAG', targetMock, 'CBE');
  assert.ok(cbe.edits.length >= 1 && cbe.edits.every(e => e.from === 'C' && e.to === 'T'));
  const abe = eng.simulateBaseEditing('ATGGTGCACCTGACTCCTGTGGAG', targetMock, 'ABE');
  assert.ok(abe.edits.length >= 1 && abe.edits.every(e => e.from === 'A' && e.to === 'G'));
  const off = eng.scanCrisprOffTargets('ATGGTGCACCTGACTCCTGTTGGCCCATGGTGCACCTGACACCTGTTGG', targetMock.protospacer, 3);
  assert.ok(off.length >= 1);

  // 4. 3 Pontos (8 Classes Brutas) + LOD >= 3
  const tp8 = eng.analyzeThreePointEightClasses({ ABC: 380, abc: 374, ABc: 58, abC: 62, AbC: 5, aBc: 5, Abc: 56, aBC: 60 });
  assert.equal(tp8.midGene, 'B');
  assert.equal(tp8.significant, true);
  assert.ok(tp8.lod1 > 50 && tp8.lod2 > 50);

  // 5. Efeito Bulmer reduz h2 e ganho acumulado vs modelo ingênuo
  const bul = eng.simulateBulmerEffect({ vA: 40, vD: 15, vE: 45, intensityI: 1.4, generations: 10 });
  assert.ok(bul.h2Final < bul.h2Init);
  assert.ok(bul.meanBulmerFinal < bul.meanNaiveFinal);

  // 6. ACMG / AMP 2015
  assert.equal(eng.classifyAcmg2015(['PVS1', 'PS3']).tier, 'P');
  assert.equal(eng.classifyAcmg2015(['PVS1', 'PM2']).tier, 'LP');
  assert.equal(eng.classifyAcmg2015(['BA1']).tier, 'B');
  assert.equal(eng.classifyAcmg2015(['PVS1', 'PS3', 'BA1']).tier, 'VUS');

  // 7. RT-qPCR ΔΔCt (E=100%, ΔΔCt = -3.1 -> ~8.57x)
  const qpcr = eng.computeQpcrDdct({ ctTargetCtrl: 24.0, ctRefCtrl: 18.5, ctTargetTreat: 21.0, ctRefTreat: 18.6, efficiencyPct: 100 });
  assert.equal(qpcr.ddCt, -3.1);
  assert.ok(qpcr.foldChange > 8 && qpcr.foldChange < 9);

  // 8. Inferência NSGC (pais normais com filho afetado -> AR fortemente sugerida, exclui AD)
  const pats = eng.inferCustomPedigreePatterns([
    { id: 'I-1', sex: 'M', status: 'normal' },
    { id: 'I-2', sex: 'F', status: 'normal' },
    { id: 'II-1', sex: 'M', status: 'affected', parents: ['I-1', 'I-2'] }
  ]);
  assert.ok(pats.some(p => p.includes('AR')));
  assert.ok(!pats.some(p => p.includes('(AD)')));
});

test('Rodada F: Código Mitocondrial (NCBI #2), QR Code SVG, Pairwise DNA/Prot, FISH/aCGH e LD (D, D\', r²)', async () => {
  const shared = await import('../../assets/js/shared/bioinformatics.js');
  const eng = await import('../../assets/js/beta/research_engines.js');
  const qr = await import('../../assets/js/beta/qrcode_svg.js');

  // 5D. Código Genético Mitocondrial (MT-CO1: AUA=Met, UGA=Trp, AGA=Stop)
  const mtSeq = 'TACAAGTATACTGGCCCTTCTATT';
  const nuc = shared.analyzeSequence(mtSeq, { geneticCode: 'standard' });
  const mito = shared.analyzeSequence(mtSeq, { geneticCode: 'mito_vert' });
  assert.equal(nuc.protein.length, 3); // AUG(Met)-UUC(Phe)-AUA(Ile)-UGA(STOP)
  assert.equal(nuc.protein[2].abbr, 'ILE');
  assert.equal(mito.protein.length, 6); // AUG(Met)-UUC(Phe)-AUA(Met)-UGA(Trp)-CCG(Pro)-GGA(Gly)-AGA(STOP)
  assert.equal(mito.protein[2].abbr, 'MET');
  assert.equal(mito.protein[3].abbr, 'TRP');

  // 5B. QR Code ISO/IEC 18004 local (finder patterns e versão válida)
  const mat = qr.encodeQrMatrix('https://proteinsynthesis.app/beta?mode=workbench&seq=TACCACGTGGACTGAGGACACCTC');
  assert.ok(mat.version >= 3 && mat.version <= 8);
  assert.equal(mat.grid.length, mat.size);
  assert.equal(mat.grid[0][0], 1);
  assert.equal(mat.grid[3][3], 1);
  assert.equal(mat.grid[mat.size - 8][8], 1); // Dark module obrigatório

  // 5C. Pairwise DNA (CFTR ΔF508 -> 3 gaps) & Proteína (substituição conservativa V/L)
  const pwDna = eng.computePairwiseAlignment('ATCATCTTTGGTGTT', 'ATCATCGGTGTT', { mode: 'dna' });
  assert.equal(pwDna.valid, true);
  assert.equal(pwDna.gaps, 3);
  const pwProt = eng.computePairwiseAlignment('MVHLTPEE', 'MVHLTPVE', { mode: 'protein' });
  assert.equal(pwProt.matches, 7);
  assert.equal(pwProt.mismatches, 1);

  // 5E. Citogenética Molecular (DiGeorge del vs CMT1A dup)
  const dg = eng.analyzeMolecularCytogenetics('digeorge');
  assert.equal(dg.gBandVisible, false);
  assert.equal(dg.fishProbeCount, 1);
  assert.equal(dg.log2Target, -1.0);
  const cmt = eng.analyzeMolecularCytogenetics('cmt1a');
  assert.equal(cmt.fishProbeCount, 3);
  assert.ok(cmt.log2Target > 0.55 && cmt.log2Target < 0.62);

  // 5F. Desequilíbrio de Ligação (LD forte, equilíbrio D=0, LD máximo r²=1)
  const ldStrong = eng.computeLinkageDisequilibrium({ fAB: 0.4, fAb: 0.1, faB: 0.1, fab: 0.4, r: 0.1, N: 500 });
  assert.equal(ldStrong.D, 0.15);
  assert.equal(ldStrong.dPrime, 0.6);
  assert.equal(ldStrong.r2, 0.36);
  assert.equal(ldStrong.significant, true);
  assert.ok(ldStrong.halfLife > 6 && ldStrong.halfLife < 7);

  const ldEq = eng.computeLinkageDisequilibrium({ fAB: 0.25, fAb: 0.25, faB: 0.25, fab: 0.25, r: 0.1, N: 500 });
  assert.equal(ldEq.D, 0);
  assert.equal(ldEq.r2, 0);
  assert.equal(ldEq.significant, false);

  const ldMax = eng.computeLinkageDisequilibrium({ fAB: 0.5, fAb: 0, faB: 0, fab: 0.5, r: 0.05, N: 500 });
  assert.equal(ldMax.dPrime, 1);
  assert.equal(ldMax.r2, 1);
});

test('Rodada G (P0): 3-Pontos sco1/sco2 sem inversão, ENEM Difícil, Quiz STOP real e chaves de Cariótipo', async () => {
  const eng = await import('../../assets/js/beta/research_engines.js');
  const qb = await import('../../assets/js/beta/quiz_bank.js');
  const le = await import('../../assets/js/beta/labs_extra.js');

  // P0-4: Intervalo 1 (A-B) = 8% < Intervalo 2 (B-C) = 20% -> d1Cm deve ser ~8 e d2Cm ~20 (não invertido!)
  const tp = eng.analyzeThreePointEightClasses({
    ABC: 360, abc: 360,     // parental (720)
    aBC: 35, Abc: 35,       // sco recombinando A (70) -> intervalo A-B
    ABc: 95, abC: 95,       // sco recombinando C (190) -> intervalo B-C
    AbC: 10, aBc: 10        // dco recombinando B (20) -> B central -> ordem A - B - C
  });
  assert.equal(tp.order, 'A — B — C');
  assert.equal(tp.d1Cm, 9);   // (70 + 20) / 1000 = 9.0 cM
  assert.equal(tp.d2Cm, 21);  // (190 + 20) / 1000 = 21.0 cM
  assert.ok(tp.d1Cm < tp.d2Cm);

  // P0-3: ENEM + Difícil existe no STATIC_QUIZ_BANK
  const enemDificil = qb.STATIC_QUIZ_BANK.filter(q => q.enem && q.diff === 'dificil');
  assert.ok(enemDificil.length >= 3);

  // P0-5: Nenhuma mutação com códon de parada prematuro rotulada como Missense
  for (let i = 0; i < 30; i++) {
    const item = qb.buildDynamicQuizItem('molecular', 'dificil');
    if (item && item.opts && item.opts[item.ans]) {
      assert.ok(!(item.exp.includes('parada prematura') && item.opts[item.ans].includes('Missense')));
    }
  }

  // P0-2: Todos os IDs sorteados pelo Gerador Docente existem em KARYOTYPE_CONDITIONS
  ['down', 'edwards', 'patau', 'turner', 'klinefelter', 'criduchat', 'philadelphia', 'robertsonian'].forEach((k) => {
    assert.ok(Boolean(le.KARYOTYPE_CONDITIONS[k]), `Falta KARYOTYPE_CONDITIONS.${k}`);
  });
});

test('Rodada H1 (P1): SantaLucia 2004 + Mg2+, RFLP 294pb, RSCU Mito, ACMG conflitos, qPCR Pfaffl/MIQE, NSGC XR/AR, Bulmer exato, LD 2N, Cas12a e HGVS fsTerN/ext*', async () => {
  const shared = await import('../../assets/js/shared/bioinformatics.js');
  const bio = await import('../../assets/js/beta/bio.js');
  const eng = await import('../../assets/js/beta/research_engines.js');
  const le = await import('../../assets/js/beta/labs_extra.js');

  // H1.1 SantaLucia & Hicks 2004 + [Mg2+] + gcClamp real + HBB Diagnóstico 294 pb
  const tm0Mg = eng.computeSantaLuciaTm('ATGGTGCACCTGACTCCT', { naMm: 50, mgMm: 0 });
  const tm15Mg = eng.computeSantaLuciaTm('ATGGTGCACCTGACTCCT', { naMm: 50, mgMm: 1.5 });
  assert.ok(tm15Mg.tm > tm0Mg.tm, `[Mg2+] deveria elevar Tm (${tm15Mg.tm} vs ${tm0Mg.tm})`);
  assert.equal(eng.computeSantaLuciaTm('ATGGTGCACCTGACAAAA').gcClamp, false);
  assert.equal(eng.computeSantaLuciaTm('ATGGTGCACCTGACCGCG').gcClamp, false); // 4/5 G/C (risco de 3' clamp excessivo)
  assert.equal(eng.computeSantaLuciaTm('ATGGTGCACCTGAAATGG').gcClamp, true);  // 2/5 G/C terminando em G -> ideal!

  assert.equal(eng.HBB_DIAGNOSTIC_RFLP.wt.length, 294);
  const rflpWt = eng.simulateVirtualDigest(eng.HBB_DIAGNOSTIC_RFLP.wt, 'DdeI (HbS RFLP)', 'linear');
  const rflpMut = eng.simulateVirtualDigest(eng.HBB_DIAGNOSTIC_RFLP.mut, 'DdeI (HbS RFLP)', 'linear');
  assert.deepEqual(rflpWt.fragments, [175, 119]);
  assert.deepEqual(rflpMut.fragments, [294]);

  // H1.2 RSCU respeita Tabela Mitocondrial (NCBI #2: AUA=Met, UGA=Trp)
  const mitoAnalysis = shared.analyzeSequence('TACAAGTATACTGGCCCTTCTATT', { geneticCode: 'mito_vert' });
  const mitoRscu = bio.computeCodonUsageRscu(mitoAnalysis);
  assert.ok(mitoRscu.some(r => r.codon === 'UGA' && r.abbr === 'TRP'));
  assert.ok(mitoRscu.some(r => r.codon === 'AUA' && r.abbr === 'MET'));

  // H1.3 ACMG 2015 HbS Classe 5 real (sem PM2) + conflito direto PS3+BS1 -> VUS
  assert.equal(eng.classifyAcmg2015(['PS3', 'PS4', 'PM1', 'PM3', 'PP3', 'PP4']).tier, 'P');
  assert.equal(eng.classifyAcmg2015(['PS3', 'BS1']).tier, 'VUS');

  // H1.4 qPCR Pfaffl (2001) com eficiências diferentes + flag MIQE
  const pf = eng.computeQpcrDdct({ ctTargetCtrl: 24, ctRefCtrl: 18, ctTargetTreat: 21, ctRefTreat: 19, effTargetPct: 95, effRefPct: 105 });
  assert.equal(pf.method, 'Pfaffl (2001)');
  assert.equal(pf.miqeOk, true);
  // (1.95)^(24-21) / (2.05)^(18-19) = 1.95^3 / 2.05^-1 = 7.414875 * 2.05 = 15.20
  assert.ok(Math.abs(pf.foldChange - 15.2) < 0.05, `Pfaffl esperado ~15.20, veio ${pf.foldChange}`);
  assert.equal(eng.computeQpcrDdct({ effTargetPct: 120, effRefPct: 100 }).miqeOk, false);

  // H1.5 NSGC parent-sex dinâmico + regras XR/AR completas
  // Mãe afetada + filho homem normal -> exclui XR! Pais invertidos [mãe, pai]
  const patsXrExcl = eng.inferCustomPedigreePatterns([
    { id: 'I-1', sex: 'F', status: 'affected' },
    { id: 'I-2', sex: 'M', status: 'normal' },
    { id: 'II-1', sex: 'M', status: 'normal', parents: ['I-1', 'I-2'] },
    { id: 'II-2', sex: 'F', status: 'affected', parents: ['I-1', 'I-2'] }
  ]);
  assert.ok(!patsXrExcl.some(p => p.includes('(XR)')), `Não deveria incluir XR: ${patsXrExcl.join(', ')}`);
  // Dois pais afetados com filho normal -> exclui AR!
  const patsArExcl = eng.inferCustomPedigreePatterns([
    { id: 'I-1', sex: 'M', status: 'affected' },
    { id: 'I-2', sex: 'F', status: 'affected' },
    { id: 'II-1', sex: 'F', status: 'normal', parents: ['I-1', 'I-2'] }
  ]);
  assert.ok(!patsArExcl.some(p => p.includes('(AR')));

  // H1.6 Bulmer k exato para i=1.4 (~0.78), LD chi2 = 2*N*r2, Cas12a off-targets
  const bul = eng.simulateBulmerEffect({ vA: 40, vD: 15, vE: 45, intensityI: 1.4, generations: 10 });
  assert.ok(bul.k > 0.75 && bul.k < 0.81, `Bulmer k esperado ~0.78, veio ${bul.k}`);
  const ld = eng.computeLinkageDisequilibrium({ fAB: 0.4, fAb: 0.1, faB: 0.1, fab: 0.4, r: 0.1, N: 500 });
  assert.equal(ld.haplotypesN, 1000);
  assert.equal(ld.chi2, 360);

  const cas12aOff = eng.scanCrisprOffTargets(
    [{ label: 'AlvoTeste', seq: 'TTTCACGTGGACTGAGGACACCTCGG' }],
    'ACGTGGACTGAGGACACCTG',
    2,
    { nuclease: 'cas12a' }
  );
  assert.equal(cas12aOff.length, 1);
  assert.equal(cas12aOff[0].pam, 'TTTC');
  assert.equal(cas12aOff[0].locus, 'AlvoTeste');

  // H1.7 ISCN 2024 sem espaço pós-vírgula + HGVS frameshift fsTerN e stop-loss ext*
  assert.equal(le.KARYOTYPE_CONDITIONS.normal_m.iscn, '46,XY');
  assert.equal(le.KARYOTYPE_CONDITIONS.philadelphia.iscn, '46,XY,t(9;22)(q34;q11)');
  assert.equal(le.KARYOTYPE_CONDITIONS.robertsonian.iscn, '45,XX,rob(14;21)(q10;q10)');

  const wtFs = shared.analyzeSequence('TACCTGGATATT'); // AUG-GAC-CUA-UAA (Met-Asp-Leu-STOP)
  const mutFs = shared.analyzeSequence('TACCTGATATT');  // deleção 1 nt -> AUG-GAC-UAU-AA -> fs
  assert.match(bio.formatHgvsVariant(wtFs, mutFs), /p\.Leu3TyrfsTer\?/);

  const wtStop = shared.analyzeSequence('TACATTAAAGACATC'); // AUG-UAA-UUU... -> STOP na pos 2 (Met1-STOP)
  const mutStop = shared.analyzeSequence('TACATAAAGACATC');  //? espera: UAA = molde ATT -> mut molde ATG -> RNA UAC (Tyr) + UAG(ATC)...
  // Caso exato de stop-loss: molde WT TAC TTT ATT AAA AAA -> mRNA AUG AAA UAA UUU UUU (Met-Lys-STOP); mutante troca ATT(UAA) por AAT(UUA=Leu) -> Met-Lys-Leu-Phe-Phe (sem STOP -> ext*?)
  const wtSl = shared.analyzeSequence('TACTTTATTAAAAAA');
  const mutSl = shared.analyzeSequence('TACTTTAATAAAAAA');
  assert.match(bio.formatHgvsVariant(wtSl, mutSl), /p\.Ter3Leuext\*/);
});

test('Rodada H2 (Pedagogia & UX P1): Leitner SRS, questões Cap.2 DNA/Chargaff e remediação exata de capítulos', async () => {
  const { STATIC_QUIZ_BANK } = await import('../../assets/js/beta/quiz_bank.js');
  const { advanceLeitnerCard } = await import('../../assets/js/beta/atlas_extras.js');
  const { resolveAtlasChapterForQuestion } = await import('../../assets/js/beta/evaluation_studio.js');

  // Cap. 2 DNA & Chargaff presente no banco (>= 127)
  assert.ok(STATIC_QUIZ_BANK.length >= 127, `Banco deveria ter >=127 questões, tem ${STATIC_QUIZ_BANK.length}`);
  const dnaCap2 = STATIC_QUIZ_BANK.filter(q => /Chargaff|antiparalel|pontes.*hidrogênio|ligações.*hidrogênio/i.test(q.q));
  assert.ok(dnaCap2.length >= 2);

  // Remediação pós-erro aponta capítulo exato
  assert.equal(resolveAtlasChapterForQuestion({ cat: 'molecular', q: 'Pela regra de Chargaff no DNA...' }), 'dna');
  assert.equal(resolveAtlasChapterForQuestion({ cat: 'molecular', q: 'Como o spliceossomo remove íntrons via lariat?' }), 'rna');
  assert.equal(resolveAtlasChapterForQuestion({ cat: 'molecular', q: 'Qual é o efeito do códon wobble?' }), 'codons');
  assert.equal(resolveAtlasChapterForQuestion({ cat: 'molecular', q: 'Na anemia falciforme (HbS)...' }), 'diseases');
  assert.equal(resolveAtlasChapterForQuestion({ cat: 'crispr', q: 'PAM NGG Cas9' }), 'crispr');
  assert.equal(resolveAtlasChapterForQuestion({ cat: 'popgen', q: 'Equilíbrio de HW' }), 'popgen');

  // Flashcards SRS Leitner caixas 1 -> 5 e reset em erro
  const t0 = 1_700_000_000_000;
  let card = advanceLeitnerCard(null, true, t0);
  assert.equal(card.box, 2);
  assert.equal(card.nextReviewAt, t0 + 86400000);
  card = advanceLeitnerCard(card, true, t0);
  assert.equal(card.box, 3);
  card = advanceLeitnerCard(card, true, t0);
  assert.equal(card.box, 4);
  card = advanceLeitnerCard(card, true, t0);
  assert.equal(card.box, 5);
  card = advanceLeitnerCard(card, true, t0);
  assert.equal(card.box, 5);
  const reset = advanceLeitnerCard(card, false, t0);
  assert.equal(reset.box, 1);
  assert.equal(reset.nextReviewAt, t0);
});

test('Rodada J1 (Expansão Científica): Operons, Reparo/PARPi, Epigenética, NMD, CPIC, VCF, Trincas e BLOSUM62/SW', async () => {
  const j1 = await import('../../assets/js/beta/advanced_genomics_engines.js');
  const eng = await import('../../assets/js/beta/research_engines.js');

  // 1. Operons lac e trp
  assert.equal(j1.simulateLacOperon({ glucose: false, lactose: true, genotype: 'wt' }).levelPct, 100);
  assert.equal(j1.simulateLacOperon({ glucose: true, lactose: true, genotype: 'wt' }).levelPct, 4);
  assert.equal(j1.simulateLacOperon({ glucose: false, lactose: true, genotype: 'lacIs' }).repressorBound, true);
  assert.equal(j1.simulateLacOperon({ glucose: false, lactose: false, genotype: 'oc' }).levelPct, 100);
  assert.equal(j1.simulateTrpOperon({ tryptophan: 'low' }).antiterminator, true);
  assert.equal(j1.simulateTrpOperon({ tryptophan: 'high' }).trpRBound, true);

  // 2. Reparo & Letalidade Sintética BRCA x PARPi
  assert.equal(j1.evaluateSyntheticLethality({ brcaDeficient: true, parpInhibitor: true }).syntheticLethality, true);
  assert.ok(j1.evaluateSyntheticLethality({ brcaDeficient: true, parpInhibitor: true }).viabilityPct < 15);
  assert.equal(j1.evaluateSyntheticLethality({ brcaDeficient: false, parpInhibitor: true }).syntheticLethality, false);

  // 3. Epigenética & NMD (regra 50–55 nt)
  const euc = j1.simulateChromatinState({ cpgMethylationPct: 5, histoneAcetylationPct: 90 });
  const het = j1.simulateChromatinState({ cpgMethylationPct: 90, histoneAcetylationPct: 10 });
  assert.ok(euc.opennessPct > het.opennessPct);
  assert.equal(j1.evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt: 220 }).outcome, 'nmd');
  assert.equal(j1.evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt: 338 }).outcome, 'borderline');
  assert.equal(j1.evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt: 365 }).outcome, 'escape');
  assert.equal(j1.evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt: 450 }).outcome, 'escape');

  // 4. Farmacogenética CPIC & Mini-NGS VCF
  assert.equal(j1.evaluatePharmacogenetics('CYP2D6', '*1/*1xN').zone, 'Toxicidade Grave');
  assert.equal(j1.evaluatePharmacogenetics('DPYD', '*2A/*2A').score, 0);
  const vcf = j1.parseAndEvaluateVcf(j1.VCF_PRESET_TEXT, { minDp: 20, minGq: 20, minVaf: 0.05 });
  assert.equal(vcf.total, 4);
  assert.equal(vcf.qcPassed, 3);
  assert.equal(vcf.variants[0].callClass, 'Compatível c/ Germinativa Het');
  assert.equal(vcf.variants[1].callClass, 'Sugestiva de Somática ou Mosaicismo');
  assert.equal(vcf.variants[2].callClass, 'Compatível c/ Germinativa Hom');
  assert.equal(vcf.variants[3].callClass, 'Artefato / Baixa Qualidade');

  // 5. Mutações dinâmicas & Antecipação
  assert.equal(j1.classifyRepeatExpansion('HTT', 42).zone, 'full');
  assert.equal(j1.classifyRepeatExpansion('FMR1', 85).zone, 'premutation');
  const pedFmr1 = j1.simulateAnticipationPedigree('FMR1', 85, 'maternal');
  assert.equal(pedFmr1.generations[1].zone, 'full');

  // 6. BLOSUM62 + Gotoh + Smith-Waterman
  assert.equal(eng.BLOSUM62.W.W, 11);
  assert.equal(eng.BLOSUM62.E.V, -2);
  const sw = eng.computePairwiseAlignment('QQQQQMVHLTPEEKSAVZZZZZ', 'RRRRMVHLTPDEKSAVPPPP', { mode: 'protein', algorithm: 'local' });
  assert.equal(sw.valid, true);
  assert.equal(sw.algorithm, 'local');
  assert.equal(sw.matrixLabel, 'BLOSUM62');
  assert.ok(sw.alignedA.includes('MVHLTP'));
  assert.ok(sw.conservative >= 1);
});

test('Rodada J2 (Pedagogia & LMS): Moodle GIFT, Forms CSV, BNCC, Casos 3 Etapas, ENEM Mock e Meu Progresso', async () => {
  const ped = await import('../../assets/js/beta/pedagogy_engines.js');

  // 1. Escaping & Formatação Moodle GIFT (múltipla escolha + dissertativa)
  const gift = ped.formatMoodleGift([
    { cat: 'molecular', q: 'DNA {5\'->3\'}: AT=GC?', opts: ['Sim: 100%', 'Nao ~50%'], ans: 0, exp: 'Regra = Chargaff #1' },
    { kind: 'mendel', text: 'Cruzamento Aa x Aa', keyText: '3:1' }
  ]);
  assert.match(gift, /\$CATEGORY: \$course\$\/ProteinSynthesis\/Genetica/);
  assert.match(gift, /::PS_Q01/);
  assert.match(gift, /\\\{5'->3'\\\}/);
  assert.match(gift, /=Sim\\: 100% #Regra \\= Chargaff \\#1/);
  assert.match(gift, /~Nao \\~50%/);
  assert.match(gift, /\/\/ Gabarito docente: 3\\:1\n::PS_Q02[\s\S]*\{\}/);

  // 2. Google Forms CSV com UTF-8 BOM e RFC 4180 quotes
  const csv = ped.formatGoogleFormsCsv([
    { cat: 'crispr', diff: 'medio', q: 'Qual PAM de "SpCas9"?', opts: ['NGG', 'TTTV', 'AAA', 'CCC'], ans: 0, exp: 'Cas9 usa NGG' }
  ]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /""SpCas9""/);
  assert.match(csv, /"A: NGG"/);

  // 3. Roteiros de Aula BNCC 50 min
  assert.ok(Object.keys(ped.BNCC_LESSON_PLANS).length >= 5);
  const md = ped.formatLessonPlanMarkdown('dogma_hbs');
  assert.match(md, /EM13CNT201/);
  assert.match(md, /50 minutos/);

  // 4. Casos Clínicos Multi-Etapa
  assert.equal(ped.CLINICAL_CASE_TRAILS.case_hbs.steps.length, 3);
  assert.equal(ped.evaluateClinicalCaseStep('case_hbs', 0, 0).ok, true);
  assert.equal(ped.evaluateClinicalCaseStep('case_hbs', 0, 2).ok, false);

  // 5. Simulado ENEM & Meu Progresso
  const { STATIC_QUIZ_BANK } = await import('../../assets/js/beta/quiz_bank.js');
  const exam = ped.buildEnemMockExam(STATIC_QUIZ_BANK, { count: 8 });
  assert.equal(exam.total, 8);
  assert.equal(exam.durationSec, 8 * 180);
  const ansMap = {};
  exam.questions.forEach((q, idx) => { ansMap[idx] = idx < 6 ? q.ans : (q.ans + 1) % q.opts.length; });
  const graded = ped.gradeEnemMockExam(exam, ansMap, 480);
  assert.equal(graded.score, 6);
  assert.equal(graded.pct, 75);
  assert.equal(graded.avgSecPerQ, 60);

  const prog = ped.computeStudentProgressSummary({
    mastery: { bestScore: 10, atlasSolved: ['dogma', 'dna', 'rna'], axisStats: { molecular: { ok: 8, tot: 10 } } },
    mistakes: [{ q: 'x' }],
    missionsDone: 2,
    totalMissions: 5,
    casesCompleted: ['case_hbs', 'case_lynch'],
    totalCases: 4,
    mockHistory: [{ pct: 75 }],
    srsMap: { dogma: { box: 2, nextReviewAt: 100 }, dna: { box: 3, nextReviewAt: 9999999999999 } },
    nowMs: 500
  });
  assert.equal(prog.atlasSolved, 3);
  assert.equal(prog.quizAccuracyPct, 80);
  assert.equal(prog.srsDue, 1);
  assert.equal(prog.mockBestPct, 75);
  assert.ok(prog.overallPct >= 45 && prog.overallPct <= 60);
});

test('Rodada K (Auditoria 11 Personas): Rigor Científico, NMD, PGx, VCF, Tavtigian ACMG, SW, LMS Segurança & Caps 10-11', async () => {
  const j1 = await import('../../assets/js/beta/advanced_genomics_engines.js');
  const res = await import('../../assets/js/beta/research_engines.js');
  const labs = await import('../../assets/js/beta/labs.js');
  const ped = await import('../../assets/js/beta/pedagogy_engines.js');
  const atlas = await import('../../assets/js/beta/atlas_extras.js');
  const bio = await import('../../assets/js/shared/bioinformatics.js');

  // 1. Operons: merodiploides & inducerExclusion & no_translation
  const lacInEx = j1.simulateLacOperon({ glucose: true, lactose: true, genotype: 'wt' });
  assert.equal(lacInEx.inducerExclusion, true);
  assert.equal(j1.simulateLacOperon({ glucose: false, lactose: false, genotype: 'mero_oc_cis' }).levelPct, 2);
  assert.equal(j1.simulateLacOperon({ glucose: false, lactose: true, genotype: 'mero_is_trans' }).levelPct, 2);
  assert.equal(j1.simulateTrpOperon({ tryptophan: 'no_translation' }).antiterminator, false);
  assert.equal(j1.simulateTrpOperon({ tryptophan: 'no_translation' }).levelPct, 1);

  // 2. Reparo LIG4 em NHEJ & BRCA het vs hom
  assert.match(j1.DNA_REPAIR_PATHWAYS.NHEJ.disease, /LIG4/);
  assert.equal(j1.evaluateSyntheticLethality({ brcaStatus: 'het', parpInhibitor: true }).syntheticLethality, false);
  assert.ok(j1.evaluateSyntheticLethality({ brcaStatus: 'het', parpInhibitor: true }).viabilityPct >= 80);

  // 3. NMD start-proximal <=100 nt & íntron na 3'-UTR
  assert.equal(j1.evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt: 45 }).outcome, 'escape');
  assert.equal(j1.evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt: 450, has3UtrIntron: true }).outcome, 'nmd');

  // 4. CPIC AS calibration & VCF multialélico / SB / vaf=null
  assert.equal(j1.evaluatePharmacogenetics('CYP2D6', '*1/*10').score, 1.25);
  assert.equal(j1.evaluatePharmacogenetics('DPYD', '*1/HapB3').score, 1.5);
  const vcfMulti = j1.parseAndEvaluateVcf([
    'chr7\t140753336\trs113488022\tA\tT,G\t99\tPASS\tGENE=BRAF;SB=10,10,8,9\tGT:DP:AD:GQ\t0/1:100:60,30,10:95',
    'chr1\t1000\tno_ad\tC\tT\t90\tPASS\tGENE=BRCA1\tGT:DP:GQ\t0/1:50:90'
  ].join('\n'));
  assert.equal(vcfMulti.total, 3);
  assert.equal(vcfMulti.variants[0].alt, 'T');
  assert.equal(vcfMulti.variants[1].alt, 'G');
  assert.equal(vcfMulti.variants[2].vaf, null);

  // 5. Sherman paradox (FMR1 paterno: G2 filha <=200 estável, G3 neto >200 via transmissão materna obrigatória!) & FXN AR
  const patFmr1 = j1.simulateAnticipationPedigree('FMR1', 85, 'paternal');
  assert.ok(patFmr1.generations[1].repeats <= 200, 'G2 (filha de pai transmissor) não expande para >200');
  assert.ok(patFmr1.generations[2].repeats > 200, 'G3 (neto via transmissão materna da filha II-1) expande para >200 (Paradoxo de Sherman)');
  assert.match(j1.classifyRepeatExpansion('FXN', 120).clinicalNote, /bialélica/i);

  // 6. Research Engines: SantaLucia dNTP chelation, Bulmer vE=0, ACMG Tavtigian, SW U->T & noLocalHit
  const tmLowDntp = res.computeSantaLuciaTm('GCATGCTAGCATCGATCG', { dntpMm: 0 });
  const tmHighDntp = res.computeSantaLuciaTm('GCATGCTAGCATCGATCG', { dntpMm: 2.0 });
  assert.ok(tmLowDntp.tm > tmHighDntp.tm);
  assert.equal(res.simulateBulmerEffect({ vA: 40, vD: 0, vE: 0 }).h2Init, 1);
  assert.equal(res.classifyAcmg2015(['PVS1', 'PS3', 'BP4']).tier, 'P');
  assert.ok(res.classifyAcmg2015(['PVS1', 'PS3']).bayesPoints >= 10);
  const swNoHit = res.computePairwiseAlignment('AAAA', 'CCCC', { mode: 'dna', algorithm: 'local' });
  assert.equal(swNoHit.startA, 0);
  const swU = res.computePairwiseAlignment('AUGGUG', 'ATGGTG', { mode: 'dna', algorithm: 'global' });
  assert.equal(swU.identityPct, 100);

  // 7. HW monomórfico & estimador pI precisão & código mitocondrial
  assert.equal(labs.computeHardyWeinberg(0, 100, 1, 0, 99).chi2, Infinity);
  assert.equal(labs.computeHardyWeinberg(0, 100, 0, 0, 100).df, 0);
  assert.equal(bio.GENETIC_CODES.mito_vert.starts.has('AUU'), true);

  // 8. GIFT {} Essay válido + comentário gabarito, CSV formula guard & Atlas Caps 10-11
  const giftEssay = ped.formatMoodleGift([{ kind: 'regulation', text: 'Explique lac', keyText: 'CAP+LacI' }]);
  assert.match(giftEssay, /\{\}\s*$/m);
  assert.match(giftEssay, /CAP\+LacI/);
  const safeCsv = ped.formatGoogleFormsCsv([{ cat: 'clinical', q: '=HYPERLINK("bad")', opts: ['+1', '-2', '@x', 'Ok'], ans: 3, exp: '=sum' }]);
  assert.match(safeCsv, /"'=HYPERLINK/);
  assert.match(safeCsv, /"'\+1"/);
  assert.equal(atlas.ATLAS_CHAPTER_ORDER.includes('regulation'), true);
  assert.equal(atlas.ATLAS_CHAPTER_ORDER.includes('clinical'), true);
});

test('Rodada L4 & K2: HBB real c.47G>A (p.Trp16*), Gel Ferguson/PAGE/Dupla, qPCR Melt, ACMG Bayes, 3-Pt Zero, Cas12a(-), HDR Indel, NW Trim, Progresso MD e SW v52', async () => {
  const fs = await import('node:fs');
  const shared = await import('../../assets/js/shared/bioinformatics.js');
  const bio = await import('../../assets/js/beta/bio.js');
  const labs = await import('../../assets/js/beta/labs.js');
  const eng = await import('../../assets/js/beta/research_engines.js');
  const ped = await import('../../assets/js/beta/pedagogy_engines.js');
  const dogma = await import('../../assets/js/beta/dogma_engine.js');

  // 1. HBB real Beta-Talassemia c.47G>A (p.Trp16*) e HBB Éxon 1 (57 nt)
  const thal = shared.DISEASE_CATALOG.find(d => d.id === 'thalassemia');
  assert.equal(thal.wildDna.length, 54);
  assert.equal(thal.variant, 'c.47G>A (p.Trp16*)');
  const thalHgvs = bio.formatHgvsVariant(shared.analyzeSequence(thal.wildDna), shared.analyzeSequence(thal.mutDna));
  assert.equal(thalHgvs, 'c.47G>A (p.Trp16Ter)');
  const hbb57 = shared.DISEASE_CATALOG.find(d => d.id === 'hbb_crispr');
  assert.equal(hbb57.wildDna.length, 57);
  assert.equal(hbb57.wildDna.slice(18, 21), 'CTC');
  assert.equal(hbb57.mutDna.slice(18, 21), 'CAC');

  // 2. safeNumInput, PCR ciclos/Ta override, Digestão Dupla & Gel Ferguson/PAGE/run-off
  assert.equal(eng.safeNumInput('', 2.0), 2.0);
  assert.equal(eng.safeNumInput('0', 5, { min: 0, max: 10 }), 0);
  const pcrManual = eng.designPrimerPair(eng.HBB_DIAGNOSTIC_RFLP.wt, { targetLen: 18, taOverride: 75, cycles: 40 });
  assert.equal(pcrManual.taUsed, 75);
  assert.equal(pcrManual.cycles, 40);
  assert.match(pcrManual.qualityNote, /falha de anelamento/);
  assert.match(pcrManual.qualityNote, /40 ciclos/);

  const doubleDig = eng.simulateVirtualDigest(eng.HBB_DIAGNOSTIC_RFLP.wt, 'DdeI (HbS RFLP)', 'linear', 'HaeIII');
  assert.match(doubleDig.enzyme, /DdeI.*HaeIII/);
  assert.ok(doubleDig.fragments.length >= 2);

  const runOffMig = eng.computeGelMigration({
    lanes: [{ label: 'Curto', frags: [50] }],
    matrix: 'agarose',
    gelPct: 0.8,
    runMin: 60,
    ladderKey: '100bp'
  });
  assert.equal(runOffMig.lanes[1].bands[0].runOff, true);
  assert.ok(runOffMig.alerts.some(a => a.includes('Run-off')));

  // 3. qPCR Curva Padrão & Melting + ACMG Bayes posterior
  const std100 = eng.computeQpcrStandardCurve(100);
  assert.equal(std100.slope, -3.32);
  assert.equal(std100.points[0].ct, 19);
  assert.equal(std100.points[1].ct, 22.32);
  assert.ok(std100.points[4].ct > std100.points[0].ct, 'Diluições maiores em qPCR devem elevar o Ct');
  const melt = eng.computeMeltCurve({ tmAmplicon: 83.0, hasPrimerDimer: true });
  assert.ok(melt.curve.length > 40);
  const dimerPt = melt.curve.find(p => p.temp === 73.5);
  assert.ok(dimerPt.dFdT > 0.25);
  const acmgP = eng.classifyAcmg2015(['PVS1', 'PS3']);
  assert.ok(acmgP.posteriorPct >= 99);

  // 4. Mapeamento 3-Pontos zero-input guard + Haldane/Kosambi + Fase
  assert.equal(eng.analyzeThreePointEightClasses({ ABC: 0, abc: 0, ABc: 0, abC: 0, AbC: 0, aBc: 0, Abc: 0, aBC: 0 }).valid, false);
  assert.equal(labs.computeThreePointCross({ nPar: 0, nSco1: 0, nSco2: 0, nDco: 0 }).valid, false);
  const tpValid = eng.analyzeThreePointEightClasses({ ABC: 360, abc: 360, aBC: 35, Abc: 35, ABc: 95, abC: 95, AbC: 10, aBc: 10 });
  assert.equal(tpValid.valid, true);
  assert.ok(tpValid.kosambi2Cm > tpValid.d2Cm);
  assert.match(tpValid.phase, /Acoplamento/);

  // 5. Cas12a fita '-' (cutPos < cutPosBottom), HDR Indel por flancos e NW prefix/suffix trim
  const revCas12Seq = 'TTTCGAAAAAAAAAACCCCCCCCCCAAAA'; // contém TTTV ou reverso GAAA -> TTTV na fita -
  const targetsCas12 = labs.findPamTargets('TTTTTGGGGGGGGGGCCCCCCCCCCAAAGAAATTT', { nuclease: 'cas12a', bothStrands: true });
  const revTargets = targetsCas12.filter(t => t.strand === '-');
  assert.ok(revTargets.length >= 1 && revTargets.every(t => t.cutPos < t.cutPosBottom));

  const origDna = 'ATGCGTACGTACGTTAGCTAGCTAGCTAATCG';
  const hdrDel = labs.simulateCrisprRepair(origDna, 14, 'hdr', 'GTACGCTAGC'); // encurta removendo TACGT com flancos GTACG / CTAGC
  assert.ok(hdrDel.length < origDna.length && hdrDel.includes('GTACGCTAGC'));

  const longPref = 'A'.repeat(280);
  const longSuf = 'G'.repeat(280);
  const nwLong = bio.alignNeedlemanWunsch(`${longPref}TTT${longSuf}`, `${longPref}CCC${longSuf}`);
  assert.equal(nwLong.truncated, false);
  assert.ok(nwLong.identityPct > 99);
  const hgvsComplex = bio.formatHgvsVariant(shared.analyzeSequence('A'.repeat(270)), shared.analyzeSequence('C'.repeat(270)));
  assert.match(hgvsComplex, /complexo >255 nt/);

  // 6. Checkpoints por camada & Markdown "Meu Progresso" & SW v52
  assert.ok(dogma.getCheckpointsForLayer(dogma.RIBO_CHECKPOINTS, 'basic').length >= 2);
  const progMd = ped.formatStudentProgressMarkdown({ overallPct: 68, atlasSolved: 8, atlasTotal: 11, axisBreakdown: [{ axis: 'molecular', pct: 80, ok: 4, tot: 5 }] }, { molecular: 'Genética Molecular' });
  assert.match(progMd, /Avanço Global:\*\* 68%/);
  assert.match(progMd, /Genética Molecular:\*\* 80%/);

  const swSrc = fs.readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');
  const swVer1 = Number(swSrc.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(swVer1 >= 169, `sw.js deve estar em >= v169, obteve v${swVer1}`);
  assert.ok(swSrc.includes('./assets/js/beta/settings_modal.js'));
  assert.ok(swSrc.includes('./assets/js/beta/studio_transport.js'));
  assert.ok(swSrc.includes('./assets/js/beta/dna_glyphs.js'));
  assert.ok(swSrc.includes('./assets/js/beta/svg_3d_defs.js'));
  assert.ok(!swSrc.includes('res.ok'));
  assert.match(swSrc, /res\.status === 200/);
});

test('Gerador aleatório gera comprimento variável (~20 nt) e motor estrutural 1ª–4ª preserva invariante de ligação peptídica', async () => {
  const bio = await import('../../assets/js/beta/bio.js');
  const lengths = [];
  let prev = 0;
  for (let i = 0; i < 24; i++) {
    const seq = bio.generateRandomCodingDna(null, { prevLengthNt: prev });
    assert.ok(seq.length >= 15 && seq.length <= 27 && seq.length % 3 === 0, `tamanho inesperado: ${seq.length}`);
    if (prev) assert.notEqual(seq.length, prev, 'não deve repetir exatamente o comprimento anterior');
    prev = seq.length;
    lengths.push(seq.length);
  }
  const meanNt = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  assert.ok(meanNt >= 16.5 && meanNt <= 23.5, `média fora da faixa esperada (~20 nt): ${meanNt}`);
  assert.ok(new Set(lengths).size >= 3, 'esperado múltiplos tamanhos distintos');

  const protMod = await import('../../assets/js/beta/protein_structure_engine.js');
  const ssCollagen = protMod.predictSecondaryStructure(protMod.PROTEIN_STRUCTURE_PRESETS.collagen.seq);
  assert.ok(ssCollagen.counts.turn + ssCollagen.counts.coil > 0);
  const ssHbA = protMod.predictSecondaryStructure(protMod.PROTEIN_STRUCTURE_PRESETS.hemoglobin.seq);
  assert.ok(ssHbA.pctAlpha >= 0 && ssHbA.meanPa > 0);

  const natIns = protMod.analyzeTertiaryForces(protMod.PROTEIN_STRUCTURE_PRESETS.insulin.seq, { tempC: 37, pH: 7.4, hasDtt: false, hasUrea: false, presetKey: 'insulin' });
  assert.equal(natIns.disulfidePairs.length, 1, 'Insulina A possui exatamente 1 ponte S–S intracadeia (CysA6–CysA11)');
  assert.equal(natIns.interchainCysCount, 2, 'Insulina A possui 2 Cys intercadeia (A7 e A20)');
  assert.ok(natIns.ssIntact === true && natIns.foldedPct === 100);
  const denIns = protMod.analyzeTertiaryForces(protMod.PROTEIN_STRUCTURE_PRESETS.insulin.seq, { tempC: 88, pH: 2.0, hasDtt: true, hasUrea: true, presetKey: 'insulin' });
  assert.equal(denIns.primaryIntact, true, 'desnaturação não rompe ligações peptídicas da 1ª');
  assert.equal(denIns.ssIntact, false);
  assert.ok(denIns.statusSummary.includes('2 Cys–SH'));
  assert.ok(denIns.foldedPct < 20);

  const twoDisulfides = protMod.analyzeTertiaryForces('ACDEFCGHIKCLMNC', { tempC: 37, pH: 7.4, hasDtt: true });
  assert.equal(twoDisulfides.disulfidePairs.length, 2);
  assert.ok(twoDisulfides.statusSummary.includes('4 Cys–SH'), '2 pontes reduzidas geram 4 grupos –SH');

  const truncModel = protMod.resolveStructureModel('workbench', { protein: [{ aa: 'M' }, { aa: 'V' }, { aa: 'H' }], codons: [{ abbr: 'STOP' }] }, { title: 'HBB — Beta-Talassemia (Stop Prematuro)' });
  assert.equal(truncModel.quaternaryKind, 'truncated');
  const cftrModel = protMod.resolveStructureModel('workbench', { protein: [{ aa: 'M' }, { aa: 'Q' }, { aa: 'R' }] }, { title: 'CFTR — Fibrose Cística (ΔF508)' });
  assert.equal(cftrModel.quaternaryKind, 'cftr');
  const monoModel = protMod.resolveStructureModel('workbench', { protein: [{ aa: 'M' }, { aa: 'A' }, { aa: 'L' }] }, { title: 'Peptídeo Sintético' });
  assert.equal(monoModel.quaternaryKind, 'monomer');
  const hbsModel = protMod.resolveStructureModel('hemoglobin', null, { forceSickleVariant: true });
  assert.equal(hbsModel.quaternaryKind, 'hbs');
  assert.match(hbsModel.quaternaryDesc, /p\.Glu7Val/);
});

test('Primitivas compartilhadas dna_glyphs geram geometria chave-fechadura limpa e ancorada (0 NaN, vBase=0)', async () => {
  const out = [];
  for (const base of ['A', 'T', 'C', 'G', 'U']) {
    const contoured = buildContouredBasePath(100, [120, 122, 124], 138, 4.2, 8.0, 1, base);
    assert.ok(contoured.startsWith('M ') && !/NaN|Infinity|undefined/.test(contoured));
    const local = buildLocalBasePath(15, 4.2, 7.2, 1, base);
    assert.ok(local.includes('0.0 ') && !/NaN|Infinity|undefined/.test(local));
    emitContouredBase(out, {
      x: 100, span: [120, 122, 124], yTip: 138, relief: 4.2, hw: 8.0, sgn: 1, base, col: 'var(--base-a)'
    });
    emitLocalRotatedBase(out, {
      x: 100, yAttach: 122, angleDeg: 28, hLen: 15, relief: 4.2, hw: 7.2, sgn: 1, base, col: 'var(--base-t)'
    });
  }
  emitHBondDots(out, { x: 100, yCenter: 150, hbCount: 3, opacity: 0.8 });
  assert.ok(out.length >= 20);

  const { computeSangerPhred } = await import('../../assets/js/beta/research_studio.js');
  const qClean = computeSangerPhred(10, { isMixed: false, isDiff: false, isIndelShift: false });
  const qHet = computeSangerPhred(19, { isMixed: true, isDiff: true, isIndelShift: false });
  const qIndel = computeSangerPhred(15, { isMixed: true, isDiff: true, isIndelShift: true });
  assert.ok(qClean >= 38 && qHet < 20 && qIndel < 20);
});

test('Biblioteca 3D svg_3d_defs e emitHelixRibbon geram gradientes, Catmull-Rom e fitas B-DNA sem NaN', () => {
  const defs = build3dDefs('ut3d');
  assert.ok(defs.includes('ut3d-bead-apolar') && defs.includes('ut3d-bead-topo') && defs.includes('ut3d-vol-globule') && defs.includes('ut3d-shadow'));
  assert.equal(classSphereFill('Apolar', 'ut3d'), 'url(#ut3d-bead-apolar)');
  assert.equal(classSphereFill('Polar Neutro', 'ut3d'), 'url(#ut3d-bead-polar)');
  assert.equal(classSphereFill('Ácido (-)', 'ut3d'), 'url(#ut3d-bead-acid)');
  assert.equal(classSphereFill('Básico (+)', 'ut3d'), 'url(#ut3d-bead-basic)');

  const curve = catmullRomPath([{ x: 10, y: 20 }, { x: 40, y: 10 }, { x: 70, y: 30 }, { x: 100, y: 15 }]);
  assert.ok(curve.startsWith('M 10.0 20.0 C ') && !/NaN|Infinity|undefined/.test(curve));

  const spheres = [];
  emit3dSphere(spheres, { cx: 50, cy: 60, r: 10, fill: 'url(#ut3d-bead-apolar)', label: 'V', ink: 'var(--on-chem-apolar)', isMut: true });
  assert.ok(spheres.join('').includes('V') && !/NaN|Infinity|undefined/.test(spheres.join('')));

  const pts = [
    { x: 0, yTop: 90, yBot: 110, dTop: -0.6, dBot: 0.6, bubEnv: 0 },
    { x: 10, yTop: 95, yBot: 105, dTop: 0.3, dBot: -0.3, bubEnv: 0 },
    { x: 20, yTop: 102, yBot: 98, dTop: 0.8, dBot: -0.8, bubEnv: 0 }
  ];
  const back = [];
  const halo = [];
  const front = [];
  emitHelixRibbon(pts, true, 'var(--tpl-top)', back, halo, front);
  assert.ok(back.length > 0 && front.length > 0 && halo.length > 0);
  assert.ok(!/NaN|Infinity|undefined/.test([...back, ...halo, ...front].join('')));
});

test('Sprint 3: DOGMA_CHECKPOINTS e PROT_CHECKPOINTS filtram por camada (basic/intermediate/advanced)', async () => {
  const dogma = await import('../../assets/js/beta/dogma_engine.js');
  assert.ok(Array.isArray(dogma.DOGMA_CHECKPOINTS) && dogma.DOGMA_CHECKPOINTS.length >= 4);
  assert.ok(Array.isArray(dogma.PROT_CHECKPOINTS) && dogma.PROT_CHECKPOINTS.length >= 4);

  for (const bank of [dogma.DOGMA_CHECKPOINTS, dogma.PROT_CHECKPOINTS]) {
    for (const q of bank) {
      assert.equal(typeof q.question, 'string');
      assert.ok(q.question.length > 10);
      assert.ok(Array.isArray(q.options) && q.options.length >= 3);
      assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length);
      assert.equal(typeof q.explain, 'string');
      assert.ok(q.explain.length > 10);
    }
    for (const layer of ['basic', 'intermediate', 'advanced']) {
      const filtered = dogma.getCheckpointsForLayer(bank, layer);
      assert.ok(filtered.length >= 1, `Deve haver ao menos 1 checkpoint em ${layer}`);
    }
  }
});

test('Rodada 4: Rigor Científico P1/P2 (Wobble I34/G34, CTD-Ser5P/Ser2P, EJC, Pol α-Primase/Topo I vs IIα, Iniciação 70S/80S)', async () => {
  const dogma = await import('../../assets/js/beta/dogma_engine.js');
  const replEng = await import('../../assets/js/beta/replication_engine.js');

  const w4 = dogma.analyzeWobblePair('GUC', 'CAG');
  assert.equal(w4.kind, 'wobble-4');
  assert.match(w4.badge, /I34\/G34/);
  assert.match(w4.note, /Inosina|ADAT/);

  const ctdInfo = dogma.buildTxPopoverInfo('ctd', 'euk');
  assert.match(ctdInfo.body, /CTD-Ser5P/);
  assert.match(ctdInfo.body, /CTD-Ser2P/);

  const ejcInfo = dogma.buildTxPopoverInfo('ejc', 'euk');
  assert.match(ejcInfo.title, /EJC/);
  assert.match(ejcInfo.body, /NMD/);

  const initProk = dogma.buildRibosomePopoverInfo('initSignal', 'prok');
  const initEuk = dogma.buildRibosomePopoverInfo('initSignal', 'euk');
  assert.match(initProk.body, /16S rRNA/);
  assert.match(initEuk.body, /eIF4E/);

  const primEuk = replEng.buildMolecularPopoverInfo('primase', { key: 'euk' });
  const topoEuk = replEng.buildMolecularPopoverInfo('topo', { key: 'euk' });
  assert.match(primEuk.body, /RFC\/PCNA/);
  assert.match(topoEuk.body, /Topo IIα/);
});

test('Rodada 6: Plano BNCC dogma_hbs integra Dogma Central, Estrutura (1ª–4ª) e POE de Anfinsen', async () => {
  const ped = await import('../../assets/js/beta/pedagogy_engines.js');
  const plan = ped.BNCC_LESSON_PLANS.dogma_hbs;
  assert.ok(plan && Array.isArray(plan.objectives) && Array.isArray(plan.timeline));
  const combined = [...plan.objectives, ...plan.timeline.map(t => t.action)].join(' ');
  assert.match(combined, /Dogma Central/i);
  assert.match(combined, /Estrutura.*1ª–4ª/i);
  assert.match(combined, /Anfinsen/i);
  assert.ok(plan.timeline.some(t => t.nav?.lab === 'dogma'));
});

test('Onda 1: Histidina pH<=6.5 em pontes salinas, Leitner SRS sem salto de card, MISSION_TOTAL=5 e HGVS case_hbs', async () => {
  const prot = await import('../../assets/js/beta/protein_structure_engine.js');
  const atlas = await import('../../assets/js/beta/atlas_extras.js');
  const ped = await import('../../assets/js/beta/pedagogy_engines.js');
  const quiz = await import('../../assets/js/beta/quiz_bank.js');

  // 1. Histidina (pKa ~6.0) só forma ponte salina em pH <= 6.5 (neutra a pH 7.4)
  const hisPh74 = prot.analyzeTertiaryForces('ADEH', { tempC: 37, pH: 7.4 });
  const hisPh60 = prot.analyzeTertiaryForces('ADEH', { tempC: 37, pH: 6.0 });
  assert.equal(hisPh74.saltBridges.length, 0, 'His não deve formar ponte salina a pH 7.4');
  assert.equal(hisPh60.saltBridges.length, 1, 'His protonada deve formar ponte salina a pH 6.0');

  // 2. Leitner SRS: acertar card A não pula card B; errar card B avança para card C
  const now = 1_000_000;
  const srs = {
    A: { box: 2, nextReviewAt: now + 86_400_000 }
  };
  const deckAfterHitA = [{ term: 'B' }, { term: 'C' }, { term: 'D' }, { term: 'A' }];
  const idxAfterHitA = atlas.computeNextLeitnerIndex(deckAfterHitA, 'A', 0, srs, now);
  assert.equal(deckAfterHitA[idxAfterHitA].term, 'B', 'Acertar A deve exibir B sem pular');

  const idxAfterMissB = atlas.computeNextLeitnerIndex(deckAfterHitA, 'B', idxAfterHitA, srs, now);
  assert.equal(deckAfterHitA[idxAfterMissB].term, 'C', 'Errar B deve avançar para C');

  // 3. Default totalMissions = 16 (Missões Práticas 2.0) e texto HGVS corrigido em case_hbs
  const mis = await import('../../assets/js/beta/workbench/missions_engine.js');
  assert.equal(mis.MISSION_TOTAL, 16);
  assert.equal(new Set(mis.MISSION_CATALOG.map(m => m.id)).size, 16);
  const defProg = ped.computeStudentProgressSummary({ missionsDone: 16 });
  assert.equal(defProg.totalMissions, 16);
  assert.match(ped.CLINICAL_CASE_TRAILS.case_hbs.steps[0].rationale, /posição 6 da cadeia madura.*posição 7 HGVS/);

  // 4. Quiz sem explicação (pois ...) na resposta correta de ABO e calibrado para facil
  const aboQ = quiz.STATIC_QUIZ_BANK.find(q => q.q.includes('genótipo Iᴬi'));
  assert.ok(aboQ);
  assert.equal(aboQ.diff, 'facil');
  assert.equal(aboQ.correct, 'Tipo A');
  assert.equal(quiz.STATIC_QUIZ_BANK.some(q => /\(pois /i.test(q.correct)), false);
});

test('Onda 2: SantaLucia NN unificado, ε280 ox/red, Base Editing bystanderRisk, TTS rate e planos EM/Graduação', async () => {
  const shared = await import('../../assets/js/shared/bioinformatics.js');
  const research = await import('../../assets/js/beta/research_engines.js');
  const bio = await import('../../assets/js/beta/bio.js');
  const tts = await import('../../assets/js/beta/a11y_tts.js');
  const ped = await import('../../assets/js/beta/pedagogy_engines.js');

  // 1. Paridade SantaLucia 2004 entre shared/bioinformatics.js, research_engines.js e bio.js
  const primer = 'ATGGTGCACCTGACTCCTGT';
  const tmShared = shared.computeSantaLuciaTm(primer);
  const tmRes = research.computeSantaLuciaTm(primer);
  assert.deepEqual(tmShared, tmRes);
  const an = shared.analyzeSequence('TAC' + 'CACGTGGACTGAGGACACA'); // complementDna começa com ATGGTGCACCTGACTCCTGT
  const adv = bio.computeAdvancedBioMetrics(an);
  assert.equal(adv.primerTm, shared.computeSantaLuciaTm(an.complementDna.slice(0, 20)).tm);

  // 2. ε280 oxidado vs reduzido para proteína com >=2 Cys (2 Cys -> 1 cistina -> +125 M^-1 cm^-1)
  const cysProt = {
    dna: 'TACACAACAACC',
    complementDna: 'ATGTGTTGTTGG',
    protein: [{ aa: 'M', abbr: 'MET' }, { aa: 'C', abbr: 'CYS' }, { aa: 'C', abbr: 'CYS' }, { aa: 'W', abbr: 'TRP' }],
    codons: [{ codon: 'AUG', abbr: 'MET' }, { codon: 'UGU', abbr: 'CYS' }, { codon: 'UGU', abbr: 'CYS' }, { codon: 'UGG', abbr: 'TRP' }]
  };
  const epsMetrics = bio.computeAdvancedBioMetrics(cysProt);
  assert.equal(epsMetrics.nCys, 2);
  assert.equal(epsMetrics.eps280Red, 5500);
  assert.equal(epsMetrics.eps280Ox, 5625);

  // 3. Base Editing bystanderRisk quando há >=2 C na janela (pos 4..8)
  const beMulti = research.simulateBaseEditing('AAACCCGGGGTTTTTTTTTTAGG', { index: 0, strand: '+', nuclease: 'cas9' }, 'CBE');
  assert.equal(beMulti.bystanderRisk, true);
  assert.match(beMulti.summary, /bystander/i);

  // 4. TTS rate setter/getter com clamping
  assert.equal(tts.setTtsRate(1.25), 1.25);
  assert.equal(tts.getTtsRate(), 1.25);
  assert.equal(tts.setTtsRate(1.0), 1.0);

  // 5. Separação EM (50 min) vs Graduação (90 min) nos roteiros BNCC
  assert.equal(ped.BNCC_LESSON_PLANS.mendel_epistasia.durationMin, 50);
  assert.doesNotMatch(ped.formatLessonPlanMarkdown('mendel_epistasia'), /3 Pontos|LOD Score/i);
  assert.equal(ped.BNCC_LESSON_PLANS.mapeamento_grad.durationMin, 90);
  assert.match(ped.formatLessonPlanMarkdown('mapeamento_grad'), /90 minutos/);
  assert.equal(ped.BNCC_LESSON_PLANS.genomica_clinica.durationMin, 90);
  assert.match(ped.formatLessonPlanMarkdown('genomica_clinica'), /90 minutos/);
});

test('Onda 3: SVG 3D v2 (emit3dCapsule/EnzymeBlob/Chromatid) sem NaN e transporte unificado studio_transport', async () => {
  const s3d = await import('../../assets/js/beta/svg_3d_defs.js');
  const tr = await import('../../assets/js/beta/studio_transport.js');

  const defs = s3d.build3dDefs('t3d');
  assert.ok(defs.includes('t3d-rad-accent') && defs.includes('t3d-cyl-accent') && defs.includes('t3d-tube'));
  assert.ok(defs.includes('cx="32%" cy="28%"'));
  assert.equal(/NaN|Infinity|undefined/.test(defs), false);

  const out = [];
  s3d.emit3dCapsule(out, { x: 10, y: 20, width: 90, height: 30, label: 'Éxon 1', sublabel: 'AUG GUG' });
  s3d.emit3dEnzymeBlob(out, { cx: 120, cy: 60, rx: 55, ry: 28, bilobed: true, label: 'SpCas9' });
  s3d.emit3dChromatid(out, { x: 3, y: 2, width: 10, height: 42, pRatio: 0.35, bandsP: [[0.3, 0.2, 0.6]], bandsQ: [[0.2, 0.15, 0.7]], clipId: 'u1' });
  const joined = out.join('');
  assert.equal(/NaN|Infinity|undefined/.test(joined), false);
  assert.ok(joined.includes('Éxon 1') && joined.includes('SpCas9') && joined.includes('clipPath'));

  // Transporte unificado: presets, clamping e disparo de atalhos
  assert.equal(tr.SPEED_PRESETS.length, 4);
  assert.equal(tr.clampSpeedMult(0.5), 0.5);
  assert.equal(tr.clampSpeedMult(1.5), 1.5);
  assert.equal(tr.clampSpeedMult(9), 2);
  let played = 0;
  let stepped = 0;
  let reset = 0;
  const ctrl = tr.createStudioTransport({
    isActiveFn: () => true,
    onTogglePlay: () => { played++; },
    onStepNext: () => { stepped++; },
    onReset: () => { reset++; }
  });
  ctrl.handleKeyDown({ key: ' ', code: 'Space', preventDefault: () => {} });
  ctrl.handleKeyDown({ key: 'ArrowRight', preventDefault: () => {} });
  ctrl.handleKeyDown({ key: 'r', preventDefault: () => {} });
  assert.equal(played, 1);
  assert.equal(stepped, 1);
  assert.equal(reset, 1);
  ctrl.destroy();
});

test('Onda 4: svg_scene_pool (camadas retidas + memo), app.js init() < 300 linhas e invariantes do CSS modular', async () => {
  const { createMemoCache, createSvgScenePool } = await import('../../assets/js/beta/svg_scene_pool.js');
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. createMemoCache: evita recálculo com a mesma chave
  let calcCalls = 0;
  const memo = createMemoCache();
  assert.equal(memo.get('k1', () => ++calcCalls), 1);
  assert.equal(memo.get('k1', () => ++calcCalls), 1);
  assert.equal(memo.get('k2', () => ++calcCalls), 2);
  assert.deepEqual(memo.stats(), { hits: 1, misses: 2 });
  memo.invalidate();
  assert.equal(memo.get('k2', () => ++calcCalls), 3);

  // 2. createSvgScenePool: skip estático, patch diferencial, pool de nós e diff de atributos
  const makeMockNode = (tag) => {
    const attrs = new Map();
    const children = [];
    const node = {
      tagName: tag,
      innerHTML: '',
      children,
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
      getAttribute: (k) => attrs.get(k) ?? null,
      appendChild: (c) => { children.push(c); return c; },
      querySelector: (sel) => {
        const m = sel.match(/data-layer="([^"]+)"/);
        if (!m) return null;
        return children.find(c => c.getAttribute('data-layer') === m[1]) || null;
      },
      ownerDocument: { createElementNS: (_ns, t) => makeMockNode(t) }
    };
    return node;
  };
  const mockSvg = makeMockNode('svg');
  const pool = createSvgScenePool(mockSvg, ['env', 'dyn', 'pooled']);

  let staticBuilds = 0;
  assert.equal(pool.renderStaticLayer('env', 'euk|full', () => { staticBuilds++; return '<rect/>'; }), true);
  assert.equal(pool.renderStaticLayer('env', 'euk|full', () => { staticBuilds++; return '<rect/>'; }), false);
  assert.equal(staticBuilds, 1);

  assert.equal(pool.patchLayer('dyn', '<g>1</g>'), true);
  assert.equal(pool.patchLayer('dyn', '<g>1</g>'), false); // skip idêntico
  assert.equal(pool.patchLayer('dyn', '<g>2</g>'), true);

  pool.beginFrame('pooled');
  const n1 = pool.acquireNode('pooled', 'bead-0', 'circle', { cx: 10, cy: 20, r: 5 });
  pool.endFrame('pooled');
  pool.beginFrame('pooled');
  const n1Again = pool.acquireNode('pooled', 'bead-0', 'circle', { cx: 10, cy: 25, r: 5 });
  pool.endFrame('pooled');
  assert.equal(n1, n1Again);
  assert.equal(n1.getAttribute('cy'), '25');
  pool.setTransform('pooled', 'translate(4,2)');
  pool.setTransform('pooled', 'translate(4,2)');
  const st = pool.stats();
  assert.equal(st.staticSkips, 1);
  assert.equal(st.nodeCreates, 1);
  assert.equal(st.nodeReuses, 1);
  assert.ok(st.attrSkips >= 3);
  pool.clear();
  assert.equal(pool.getLayer('env').innerHTML, '');

  // 3. Decomposição de app.js: init() < 300 linhas
  const appSrc = fs.readFileSync(new URL('../../assets/js/beta/app.js', import.meta.url), 'utf8');
  const appLines = appSrc.split('\n');
  const initStart = appLines.findIndex(l => /^async function init\(\)/.test(l));
  assert.ok(initStart > 0);
  const initLen = appLines.length - initStart;
  assert.ok(initLen < 300, `Esperado app.js init() < 300 linhas, encontrado ${initLen}`);

  // 4. Invariantes do CSS modular (100% offline, 0 hex/dark fora de tokens, 3 breakpoints, 0 u-w-54..74)
  const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '../..');
  const entryCss = fs.readFileSync(path.join(rootDir, 'assets/style/beta.css'), 'utf8');
  assert.ok(entryCss.includes('@layer tokens, base, layout, components, responsive, utilities, overrides;'));
  assert.ok(entryCss.includes("@import url('/assets/style/beta/layout.css') layer(layout);"));
  assert.ok(Buffer.byteLength(entryCss, 'utf8') >= 1024, 'beta.css deve ter >= 1 KB para compressão br/gzip');

  const betaCssDir = path.join(rootDir, 'assets/style/beta');
  const cssMods = fs.readdirSync(betaCssDir).filter(f => f.endsWith('.css'));
  assert.ok(cssMods.includes('tokens.css') && cssMods.includes('layout.css') && cssMods.includes('responsive.css'));

  const allowedWidths = new Set(['1200', '900', '640']);
  for (const rel of ['assets/style/beta.css', ...cssMods.map(f => `assets/style/beta/${f}`)]) {
    const txt = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    if (!rel.endsWith('tokens.css')) {
      assert.equal((txt.match(/#[0-9a-fA-F]{3,8}\b/g) || []).length, 0, `${rel} contém hex solto fora de tokens.css`);
      assert.equal((txt.match(/body\.dark-theme/g) || []).length, 0, `${rel} contém body.dark-theme fora de tokens.css`);
    }
    assert.equal((txt.match(/\.u-w-\d+/g) || []).length, 0, `${rel} ainda contém utilitário u-w-* aposentado`);
    for (const m of txt.matchAll(/@media[^{]*?(?:max|min)-width\s*:\s*(\d+)px/g)) {
      assert.ok(allowedWidths.has(m[1]), `${rel} usa breakpoint não canônico: ${m[1]}px`);
    }
  }
  const betaHtml = fs.readFileSync(path.join(rootDir, 'beta.html'), 'utf8');
  assert.equal((betaHtml.match(/\bu-w-(?:54|58|60|62|64|66|68|70|74)\b/g) || []).length, 0);
});

test('Rodadas 5A & 5B: 100% hints + >=20 ENEM no quiz_bank, lac 4%, VCF/FMR1/BA1/CFTR, Casos com evidência e SW v66', async () => {
  const { STATIC_QUIZ_BANK } = await import('../../assets/js/beta/quiz_bank.js');
  const adv = await import('../../assets/js/beta/advanced_genomics_engines.js');
  const res = await import('../../assets/js/beta/research_engines.js');
  const bio = await import('../../assets/js/shared/bioinformatics.js');
  const ped = await import('../../assets/js/beta/pedagogy_engines.js');
  const labs = await import('../../assets/js/beta/labs.js');

  // 1. Curadoria completa do quiz_bank
  const enemItems = STATIC_QUIZ_BANK.filter(q => q.enem === true);
  assert.ok(enemItems.length >= 20, `Esperado >= 20 questões ENEM, encontrado ${enemItems.length}`);
  assert.equal(STATIC_QUIZ_BANK.every(q => typeof q.hint === 'string' && q.hint.trim().length > 10), true);
  assert.equal(STATIC_QUIZ_BANK.every(q => typeof q.exp === 'string' && q.exp.trim().length > 10), true);
  assert.equal(STATIC_QUIZ_BANK.some(q => /\(pois\s/i.test(q.correct || '')), false);

  // 2. Rigor científico fino (5A)
  assert.equal(labs.computeLinkage(0.2, 'coupling', 'testcross').recombPct, 20);
  const lacInEx = adv.simulateLacOperon({ glucose: true, lactose: true, genotype: 'wt' });
  assert.equal(lacInEx.levelPct, 4);
  const lacMero = adv.simulateLacOperon({ glucose: false, lactose: false, genotype: 'mero_oc_cis' });
  assert.match(lacMero.stateLabel, /lacZ⁻Y⁺A⁺/);
  assert.match(adv.REPEAT_DISORDERS.FMR1.inheritance, /lionização/i);
  const cftrRef = bio.DISEASE_CATALOG.find(d => d.id === 'cftr');
  assert.match(cftrRef.summary, /c\.1521_1523delCTT/);
  assert.match(res.classifyAcmg2015(['BA1']).rule, /HBB rs334/);

  // 3. Casos Clínicos com mini-evidências estruturadas (5B)
  for (const c of Object.values(ped.CLINICAL_CASE_TRAILS)) {
    assert.ok(c.evidence && c.evidence.tag && Array.isArray(c.evidence.lines) && c.evidence.lines.length >= 2, `Caso ${c.id} sem evidence`);
  }
});

test('Frente 2 v3: renderAminoAcidSvg gera SVGs vetoriais zwitteriônicos válidos para todos os 20 aminoácidos + STOP', async () => {
  const { renderAminoAcidSvg, SUPPORTED_AA_CODES } = await import('../../assets/js/beta/aa_svg_structures.js');
  assert.equal(SUPPORTED_AA_CODES.length, 20);
  for (const code of SUPPORTED_AA_CODES) {
    const svg = renderAminoAcidSvg(code, 'Apolar');
    assert.match(svg, /<svg[^>]+class="aa-vec-svg"/);
    assert.match(svg, /COO⁻/);
    assert.doesNotMatch(svg, /\b(NaN|Infinity|undefined)\b/);
  }
  const stopSvg = renderAminoAcidSvg('STOP', 'Término');
  assert.match(stopSvg, /STOP/);
});

test('Frente 4 v3: dialogs.css modular sem hex/font-size solto, tokens --z-* e CYP2D6 conciso', async () => {
  const fs = await import('node:fs');
  const { STATIC_QUIZ_BANK } = await import('../../assets/js/beta/quiz_bank.js');
  const dialogsCss = fs.readFileSync('assets/style/beta/dialogs.css', 'utf8');
  const tokensCss = fs.readFileSync('assets/style/beta/tokens.css', 'utf8');
  assert.equal((dialogsCss.match(/#[0-9a-fA-F]{3,8}\b/g) || []).length, 0);
  assert.match(tokensCss, /--z-dialog:\s*2600;/);
  assert.match(tokensCss, /--text-2xs:\s*0\.72rem;/);
  const cypQ = STATIC_QUIZ_BANK.find(q => /CYP2D6 \*10/.test(q.q));
  assert.ok(cypQ);
  assert.equal(cypQ.correct, 'AS = 1,25 → Metabolizador Normal (NM)');
  // Zero z-index numérico solto fora de tokens.css + fatiamento modular (<1050L cada)
  const cssDir = 'assets/style/beta';
  assert.equal(fs.existsSync(`${cssDir}/components.css`), false, 'components.css monolítico deve permanecer removido');
  for (const mod of ['topbar.css', 'workbench.css', 'workbench_tracks.css', 'dialogs.css']) {
    const modLines = fs.readFileSync(`${cssDir}/${mod}`, 'utf8').split(/\r?\n/).length;
    assert.ok(modLines < 1050, `${mod} deve ter < 1.050 linhas (encontrado ${modLines})`);
  }
  for (const f of fs.readdirSync(cssDir).filter(x => x.endsWith('.css') && x !== 'tokens.css')) {
    const rawCss = fs.readFileSync(`${cssDir}/${f}`, 'utf8');
    const numericZ = rawCss.match(/z-index\s*:\s*-?\d+/g) || [];
    assert.equal(numericZ.length, 0, `${f} ainda contém z-index numérico solto: ${numericZ.join(', ')}`);
  }
  // Rodada 6B: Replicação 3D, A4 <details>, ghost link, pKa fallback e Tm full-span
  const replJs = fs.readFileSync('assets/js/beta/replication_studio.js', 'utf8');
  assert.match(replJs, /id="repl-enz-shadow"/);
  assert.match(replJs, /stop-opacity="0\.80"/);
  assert.match(replJs, /stop-opacity="0\.82"/);
  const betaHtmlSrc = fs.readFileSync('beta.html', 'utf8');
  assert.match(betaHtmlSrc, /id="docente-header-details"/);
  assert.match(betaHtmlSrc, /beta-classic-link btn-ghost-subtle/);
  assert.match(betaHtmlSrc, /id="aa-dlg-pka">Cadeia lateral \(R\): Não ionizável</);
  assert.match(betaHtmlSrc, /id="ins-nt">0 nt</);
  assert.match(betaHtmlSrc, /data-layer-target="basic"[^>]*>Básico</);
  const wbCss = fs.readFileSync('assets/style/beta/workbench.css', 'utf8');
  assert.match(wbCss, /\.biochem-metrics \.metric-tile:last-child:nth-child\(odd\)/);
  const labsCss = fs.readFileSync('assets/style/beta/labs.css', 'utf8') + '\n' + fs.readFileSync('assets/style/beta/labs_research.css', 'utf8');
  assert.match(labsCss, /@container lab-stage/);
  assert.match(labsCss, /\.lab-split-grid/);
  // Onda 4 Beta 3.0 + Missões 2.0: Missões acionáveis, Radar SVG, Docente A4 CTA, Zoom Dogma, View Transitions e Projetor 2.0
  const missionsEngineSrc = fs.readFileSync('assets/js/beta/workbench/missions_engine.js', 'utf8');
  assert.match(missionsEngineSrc, /id:\s*'hbs_cure'/);
  assert.match(missionsEngineSrc, /dataset\.missionGo/);
  assert.match(betaHtmlSrc, /id="progress-radar-host"/);
  assert.match(betaHtmlSrc, /class="beta-btn-primary" id="docente-print-btn"/);
  const dogmaJs = fs.readFileSync('assets/js/beta/dogma_central_studio.js', 'utf8');
  assert.match(dogmaJs, /zoomedPhase/);
  const appJs = fs.readFileSync('assets/js/beta/app.js', 'utf8');
  assert.match(appJs, /startViewTransition/);
  const projJs = fs.readFileSync('assets/js/beta/core/projector.js', 'utf8');
  assert.match(projJs, /projector-laser/);
  // Beta 3.5 Integral: P0/P1 dos 5 Comitês (fa-palette, BETA 3.0, Regulação split, zoom-in)
  assert.match(betaHtmlSrc, /class="beta-badge">v3\.0</);
  assert.match(betaHtmlSrc, /fa-palette/);
  assert.match(betaHtmlSrc, /id="reg-sub-operon"[\s\S]*?lab-split-grid/);
  const studiosCss = fs.readFileSync('assets/style/beta/studios_core.css', 'utf8') + '\n' + fs.readFileSync('assets/style/beta/studios.css', 'utf8');
  assert.match(studiosCss, /cursor:\s*zoom-in/);
  // Rodada 1 (Release 3.0): Configurações 2.0, Clássico fora do header, OpenGraph e README.md
  assert.match(betaHtmlSrc, /<title>ProteinSynthesis 3\.0/);
  assert.match(betaHtmlSrc, /property="og:title"/);
  assert.match(betaHtmlSrc, /settings-dialog-v2/);
  assert.match(betaHtmlSrc, /id="settings-legacy-details"/);
  const topbarChunk = betaHtmlSrc.slice(0, betaHtmlSrc.indexOf('</header>'));
  assert.doesNotMatch(topbarChunk, /id="beta-to-classic"/);
  assert.equal(fs.existsSync('README.md'), true);
  // Rodada 2: barras de fenótipo Mendel, presets Pairwise e prosa editorial nos resumos clínicos
  assert.match(labsCss, /\.pheno-bar-track/);
  assert.match(labsCss, /\.pw-presets-row/);
  // Rodada 3: modularização molecular_tracks.js, suíte E2E mobile e CI 3.0
  assert.equal(fs.existsSync('assets/js/beta/workbench/molecular_tracks.js'), true);
  const tracksMod = await import('../../assets/js/beta/workbench/molecular_tracks.js');
  assert.equal(typeof tracksMod.renderDuplexDna, 'function');
  assert.equal(typeof tracksMod.renderHydropathyChart, 'function');
  const molCtrlSrc = fs.readFileSync('assets/js/beta/workbench/molecular_controller.js', 'utf8');
  assert.match(molCtrlSrc, /from '\.\/molecular_tracks\.js'/);
  const ciSrc = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.match(ciSrc, /npm run check/);
  assert.match(ciSrc, /beta_mobile\.spec\.js/);
  // Opcionais + Pares de Temas (Alucard/Dracula & Nordic Lab)
  assert.equal(fs.existsSync('Open-Design'), false, 'Pasta histórica Open-Design deve permanecer removida');
  assert.equal(fs.existsSync('assets/js/beta/visuals_atlas_genetics.js'), true);
  assert.equal(fs.existsSync('assets/js/beta/replication_renderer.js'), true);
  assert.ok(fs.readFileSync('assets/js/beta/visuals_atlas.js', 'utf8').split(/\r?\n/).length < 1600);
  assert.ok(fs.readFileSync('assets/js/beta/visuals_atlas_genetics.js', 'utf8').split(/\r?\n/).length < 1500);
  assert.ok(fs.readFileSync('assets/js/beta/replication_studio.js', 'utf8').split(/\r?\n/).length < 1500);
  assert.ok(fs.readFileSync('assets/js/beta/replication_renderer.js', 'utf8').split(/\r?\n/).length < 1500);
  assert.match(tokensCss, /body\[data-theme-family="dracula"\]/);
  assert.match(tokensCss, /body\.dark-theme\[data-theme-family="dracula"\]/);
  assert.match(tokensCss, /body\[data-theme-family="nordic"\]/);
  assert.match(tokensCss, /body\.dark-theme\[data-theme-family="nordic"\]/);
  const { SETTINGS_DEFAULTS } = await import('../../assets/js/beta/settings_modal.js');
  assert.equal(SETTINGS_DEFAULTS.themeFamily, 'editorial');
  // Menus laterais homogêneos e minimizáveis nos 3 setores
  const layoutCss = fs.readFileSync('assets/style/beta/layout.css', 'utf8');
  assert.match(layoutCss, /--rail-left-w:/);
  assert.match(betaHtmlSrc, /id="wb-left-toggle"/);
  assert.match(betaHtmlSrc, /id="atlas-left-toggle"/);
  assert.match(betaHtmlSrc, /id="atlas-right-toggle"/);
  assert.match(betaHtmlSrc, /id="eval-left-toggle"/);
  // Roda de Códons sem contorno colorido + seções dobráveis verticalmente
  assert.doesNotMatch(dialogsCss, /\.wheel-sector\.is-active\s*\{[^}]*stroke:/);
  assert.doesNotMatch(dialogsCss, /\.wheel-ring-btn\.is-path-active\s*\{[^}]*stroke:/);
  assert.match(betaHtmlSrc, /data-section-fold="wb-modules"/);
  assert.match(betaHtmlSrc, /data-section-fold="wb-refs"/);
  assert.match(betaHtmlSrc, /data-section-fold="atlas-toc"/);
  assert.match(betaHtmlSrc, /data-section-fold="atlas-notes"/);
  assert.match(betaHtmlSrc, /data-section-fold="eval-nav"/);
  // Estúdios 66/34 + barra de status fixa unificada no rodapé + checkpoints em 1 coluna
  assert.match(layoutCss, /minmax\(0,\s*66fr\)/);
  assert.match(studiosCss, /\.studio-side-panel\s+\.repl-cp-opts/);
  assert.match(betaHtmlSrc, /class="ribo-status repl-status-bar"\s+id="repl-status"/);
  assert.match(betaHtmlSrc, /class="ribo-status repl-status-bar"\s+id="tx-status"/);
  assert.match(betaHtmlSrc, /class="ribo-status repl-status-bar"\s+id="ribo-status"/);
  assert.match(betaHtmlSrc, /class="repl-status repl-status-bar"\s+id="prot-status"/);
  // Avaliação com largura total (sem max-width: 980px em .eval-quiz-card)
  const atlasEvalCss = fs.readFileSync('assets/style/beta/atlas_eval.css', 'utf8');
  assert.doesNotMatch(atlasEvalCss, /\.eval-quiz-card\s*\{[^}]*max-width:\s*980px/);
  // Ligação (cM): ponto de troca cromatídico dinâmico (splitX) e barras de frequência proporcionais a r
  const visualsLabsSrc = fs.readFileSync('assets/js/beta/visuals_labs.js', 'utf8');
  const coFn = visualsLabsSrc.slice(visualsLabsSrc.indexOf('export function renderCrossingOverSvg'));
  assert.match(coFn, /splitX/);
  assert.match(coFn, /data-gamete-bar/);
  assert.doesNotMatch(coFn, /#[0-9a-fA-F]{3,6}\b/);
  // Enzimas de Restrição conciso, aviso RSCU dedicado (<50 códons) e cursor ponto vermelho no modo laser
  assert.doesNotMatch(betaHtmlSrc, /Biotecnologia · Enzimas de Restrição/);
  assert.match(betaHtmlSrc, /Enzimas de Restrição/);
  assert.match(tokensCss, /--cursor-laser:/);
  assert.match(molCtrlSrc, /is-rscu-notice/);
  // Rodada 1: warm-cache dos 14 módulos lazy no SW, shelfing das trilhas pesadas e feedback #wb-dna-hint
  const swSrc = fs.readFileSync('sw.js', 'utf8');
  const lazyBlock = swSrc.match(/const\s+BETA_LAZY_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(lazyBlock, 'sw.js deve declarar BETA_LAZY_ASSETS');
  const lazyEntries = [...lazyBlock[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  assert.ok(lazyEntries.length >= 14, 'BETA_LAZY_ASSETS deve cobrir os 14 módulos lazy');
  for (const rel of lazyEntries) {
    assert.ok(fs.existsSync(rel.replace(/^\.\//, '')), `Asset lazy ausente no disco: ${rel}`);
  }
  assert.match(betaHtmlSrc, /id="wb-dna-hint"/);
  const routerSrc = fs.readFileSync('assets/js/beta/core/router.js', 'utf8');
  assert.match(routerSrc, /MOL_HEAVY_TRACK_IDS/);
  // Rodada 3: temas órfãos removidos, badges mtDNA NCBI #2, cópia rápida e indicador laser
  assert.equal(fs.existsSync('assets/style/themes/alt1-biotech-clean.css'), false);
  assert.equal(fs.existsSync('assets/style/themes/alt2-biolab-glass-bento.css'), false);
  assert.equal(fs.existsSync('assets/style/themes/alt3-editorial-academico.css'), false);
  assert.match(betaHtmlSrc, /id="wb-orfs-code-badge"/);
  assert.match(betaHtmlSrc, /id="ribo-hud-code"/);
  assert.match(betaHtmlSrc, /id="wb-copy-protein-btn"/);
  assert.match(betaHtmlSrc, /id="pcr-copy-btn"/);
  const betaEntryCss = fs.readFileSync('assets/style/beta.css', 'utf8');
  assert.match(betaEntryCss, /is-laser-on/);
  // Rodada 4: Inspector sempre manual por padrão, título DNA limpo, atalho ?, Atlas pendentes, filtro erros ENEM e PNGs
  assert.equal(SETTINGS_DEFAULTS.inspectorMode, 'always_open');
  assert.doesNotMatch(betaHtmlSrc, /\(PONTES DE H\)/);
  assert.match(betaHtmlSrc, /data-cfg-sec="shortcuts"/);
  assert.match(betaHtmlSrc, /<kbd class="mono">\?<\/kbd>/);
  assert.match(betaHtmlSrc, /id="atlas-pending-chapters"/);
  assert.match(betaHtmlSrc, /id="hw-drift-png-btn"/);
  assert.match(betaHtmlSrc, /id="karyo-meiosis-png-btn"/);
  assert.match(betaHtmlSrc, /id="progress-radar-png-btn"/);
  const atlasJs = fs.readFileSync('assets/js/beta/atlas_studio.js', 'utf8');
  assert.match(atlasJs, /proteinSynthesis\.atlasLastChapter/);
  const pedJs = fs.readFileSync('assets/js/beta/pedagogy_studio.js', 'utf8') + '\n'
    + fs.readFileSync('assets/js/beta/pedagogy_enem.js', 'utf8') + '\n'
    + fs.readFileSync('assets/js/beta/pedagogy_visuals.js', 'utf8');
  assert.match(pedJs, /enem-review-filter/);
  // Rodada 1 UI/UX: Design System de controles, botão Guias na topbar e ícone compass
  assert.match(tokensCss, /--ctrl-h-sm:\s*28px;/);
  assert.match(tokensCss, /--ctrl-h-md:\s*32px;/);
  assert.match(tokensCss, /--ctrl-radius:\s*8px;/);
  assert.match(betaHtmlSrc, /id="beta-guides-btn"/);
  const iconsJs = fs.readFileSync('assets/js/beta/icons.js', 'utf8');
  assert.match(iconsJs, /compass:/);
  // Rodada 2 UI/UX: selects unificados, grid responsivo nos Split Labs e cabeçalhos padronizados
  assert.doesNotMatch(betaHtmlSrc, /id="dogma-speed"[^>]*class="beta-btn-mini"/);
  assert.doesNotMatch(betaHtmlSrc, /id="crispr-nuclease"[^>]*class="beta-btn-mini"/);
  const labsCssR2 = fs.readFileSync('assets/style/beta/labs.css', 'utf8') + '\n' + fs.readFileSync('assets/style/beta/labs_research.css', 'utf8');
  assert.match(labsCssR2, /\.lab-controls-pane\s+\.popgen-controls[\s\S]*?grid-template-columns:/);
  assert.match(labsCssR2, /\.lab-panel\s+\.wb-section-head:has\(>\s*\.mendel-mode-tabs\)/);
  // Homogeneização dos 4 Estúdios: seletores dentro do studio-side-panel e cabeçalho fixo
  assert.doesNotMatch(betaHtmlSrc, /id="prot-preset-select"[^>]*class="beta-btn-mini"/);
  const headToolBlocks = [...betaHtmlSrc.matchAll(/<div class="repl-head-tools">([\s\S]*?)<\/div>/g)].map(m => m[1]);
  assert.ok(headToolBlocks.length >= 4, 'Os 4 estúdios devem possuir .repl-head-tools homogêneo');
  for (const blk of headToolBlocks) {
    assert.doesNotMatch(blk, /id="tx-org-euk"|id="ribo-org-euk"|id="ribo-frame-badge"|id="prot-preset-select"/);
  }
  // Rodada 3: Central de Guias (Guia Completo + 17 Mini-Guias + Portal da Básica + lazy template)
  const guidesData = await import('../../assets/js/beta/guides_data.js');
  assert.equal(guidesData.APP_COMPLETE_GUIDE.length, 4);
  assert.equal(guidesData.ULTRA_TRACK_CATALOG.length, 4);
  assert.equal(guidesData.MODULE_MINI_GUIDES.length, 17);
  for (const g of guidesData.MODULE_MINI_GUIDES) {
    assert.ok(g.id && g.title && g.purpose.length > 20, `Mini-guia inválido: ${g.id}`);
    assert.ok(Array.isArray(g.controls) && g.controls.length >= 3, `Mini-guia ${g.id} sem controles`);
    assert.ok(Array.isArray(g.observe) && g.observe.length >= 3, `Mini-guia ${g.id} sem observações`);
    assert.ok(g.experiment?.title && g.experiment?.actionId, `Mini-guia ${g.id} sem experimento`);
  }
  assert.match(betaHtmlSrc, /id="guides-dialog"/);
  const onboardingSrc = fs.readFileSync('assets/js/beta/core/onboarding_hints.js', 'utf8');
  assert.match(onboardingSrc, /id="wb-tour-interactive-btn"/);
  assert.equal(fs.existsSync('assets/style/beta/guides.css'), true);
  // Rodada 4: Tour Guiado Interativo (zero "Ultra Guia" visível + 4 roteiros completos)
  assert.doesNotMatch(betaHtmlSrc, /ultra guia/i);
  const guidesDataSrc = fs.readFileSync('assets/js/beta/guides_data.js', 'utf8');
  const guidesHubSrc = fs.readFileSync('assets/js/beta/guides_hub.js', 'utf8');
  assert.doesNotMatch(guidesDataSrc, /ultra guia/i);
  assert.doesNotMatch(guidesHubSrc, /ultra guia/i);
  const { TOUR_STEP_BUILDERS } = await import('../../assets/js/beta/tour_engine.js');
  const dummyCtx = { router: {}, ensureLabMounted: async () => {}, studios: {}, molApi: {}, getPedagogyApi: () => null };
  assert.equal(TOUR_STEP_BUILDERS.complete(dummyCtx).length, 16);
  assert.equal(TOUR_STEP_BUILDERS.essential(dummyCtx).length, 8);
  assert.equal(TOUR_STEP_BUILDERS.research(dummyCtx).length, 8);
  assert.ok(TOUR_STEP_BUILDERS.module(dummyCtx, 'crispr').length >= 3);
  assert.ok(TOUR_STEP_BUILDERS.module(dummyCtx, 'studio_replication').length >= 3);
  // Configurações renomeado, zero "Twilight", 5 pares de temas (incl. Maison Luxe e Acid Prism)
  assert.doesNotMatch(betaHtmlSrc, /Configurações Unificadas/);
  assert.doesNotMatch(betaHtmlSrc, /Twilight/);
  const { THEME_FAMILIES } = await import('../../assets/js/beta/core/projector.js');
  assert.deepEqual(Object.keys(THEME_FAMILIES), ['editorial', 'dracula', 'nordic', 'luxe', 'psychedelic', 'oscillo']);
  assert.equal(THEME_FAMILIES.editorial.name, 'BioAteliê');
  assert.equal(THEME_FAMILIES.dracula.name, 'Tepes Dusk');
  assert.equal(THEME_FAMILIES.luxe.name, 'Maison Luxe');
  assert.equal(THEME_FAMILIES.psychedelic.name, 'Acid Prism');
  assert.equal(THEME_FAMILIES.oscillo.name, 'OsciloLab');
  assert.match(tokensCss, /body\[data-theme-family="luxe"\]/);
  assert.match(tokensCss, /body\.dark-theme\[data-theme-family="luxe"\]/);
  assert.match(tokensCss, /body\[data-theme-family="psychedelic"\]/);
  assert.match(tokensCss, /body\.dark-theme\[data-theme-family="psychedelic"\]/);
  assert.match(tokensCss, /body\[data-theme-family="oscillo"\]/);
  assert.match(tokensCss, /body\.dark-theme\[data-theme-family="oscillo"\]/);
  // Rodada 1 Auditoria: P0s (Docente escuro, POE lac, Casos SVG/RFLP, CRISPR FALLBACK_DISEASES, XD III-4, tokens CSS)
  const { PEDIGREE_PATTERNS } = await import('../../assets/js/beta/labs_extra.js');
  assert.equal(PEDIGREE_PATTERNS.XD.genotypes['III-4'], 'XᵃY');
  const { CLINICAL_CASE_TRAILS } = await import('../../assets/js/beta/pedagogy_engines.js');
  assert.match(CLINICAL_CASE_TRAILS.case_hbs.evidence.lines[0], /175 pb \+ 119 pb/);
  assert.match(CLINICAL_CASE_TRAILS.case_hbs.evidence.lines[1], /294 pb/);
  assert.match(CLINICAL_CASE_TRAILS.case_hbs.steps[1].rationale, /transversão/);
  const basicLabsSrc = fs.readFileSync('assets/js/beta/workbench/basic_labs_controller.js', 'utf8') + '\n'
    + fs.readFileSync('assets/js/beta/workbench/lab_crispr_karyo.js', 'utf8');
  assert.match(basicLabsSrc, /import\s*\{[^}]*FALLBACK_DISEASES[^}]*\}\s*from\s*'\.\.\/bio\.js'/);
  const advGenSrc = fs.readFileSync('assets/js/beta/advanced_genomics_studio.js', 'utf8');
  assert.match(advGenSrc, /lac\.levelPct >= 50 \? 'high' : \(lac\.levelPct >= 6 \? 'low' : 'off'\)/);
  assert.match(pedJs, /caseId === 'case_lynch'/);
  assert.match(pedJs, /caseId === 'case_codeine'/);
  assert.match(tokensCss, /--warn:/);
  assert.match(tokensCss, /--on-warn:/);
  assert.match(tokensCss, /--paper-accent-soft:/);
  assert.match(atlasEvalCss, /\.docente-preview\s*\{[\s\S]*?color:\s*var\(--fg\);/);
  const guidesCssSrc = fs.readFileSync('assets/style/beta/guides.css', 'utf8');
  assert.doesNotMatch(guidesCssSrc, /--shadow-dialog/);
  assert.doesNotMatch(atlasEvalCss, /--radius-xs/);
  // Rodada 2 Auditoria: PWA 100% offline (fontes + icones, sem Logo.svg), quiz_bank desacoplado, Tour/Guias/Worker
  const allFontFiles = fs.readdirSync('assets/fonts').filter(f => f.endsWith('.woff2'));
  for (const ff of allFontFiles) {
    assert.ok(swSrc.includes(`./assets/fonts/${ff}`), `Fonte fora do cache offline em sw.js: ${ff}`);
  }
  assert.match(swSrc, /icon-192\.png/);
  assert.match(swSrc, /icon-512\.png/);
  assert.doesNotMatch(swSrc, /Logo\.svg/);
  const atlasExtrasSrc = fs.readFileSync('assets/js/beta/atlas_extras.js', 'utf8');
  assert.doesNotMatch(atlasExtrasSrc, /import\s*\{[^}]*STATIC_QUIZ_BANK[^}]*\}\s*from\s*'\.\/quiz_bank\.js'/);
  const tourSrc = fs.readFileSync('assets/js/beta/tour_engine.js', 'utf8');
  assert.match(tourSrc, /repl-step-btn/);
  assert.match(tourSrc, /tx-step-btn/);
  assert.match(tourSrc, /ribo-step-btn/);
  assert.match(tourSrc, /hbb_crispr/);
  const bioSrc = fs.readFileSync('assets/js/beta/bio.js', 'utf8');
  assert.match(bioSrc, /workerDisabled/);
  assert.doesNotMatch(guidesDataSrc, /CYP2C19|TPMT/);
  assert.doesNotMatch(guidesDataSrc, /T → A/);
  // Rodada 3 Auditoria: rigor cientifico (circular digest, SpCas9-, ACMG LP+LB, HW q2 df=1, HGVS, lac oc/mero, VCF 0/0+DP0+GQnull, mito_vert, Wobble U34.G3, SantaLucia naMm=0, protein 100%, quiz hints & visualSpec)
  const resEng = await import('../../assets/js/beta/research_engines.js');
  const sharedBio = await import('../../assets/js/shared/bioinformatics.js');
  const betaBio = await import('../../assets/js/beta/bio.js');
  const dogmaEng = await import('../../assets/js/beta/dogma_engine.js');
  const labsMod = await import('../../assets/js/beta/labs.js');
  const protEng = await import('../../assets/js/beta/protein_structure_engine.js');
  const advEng = await import('../../assets/js/beta/advanced_genomics_engines.js');
  const quizMod = await import('../../assets/js/beta/quiz_bank.js');

  // Digestão circular atravessando origem 0 (EcoRI GAATTC dividida: TTC...GAA)
  const circDig = resEng.simulateVirtualDigest('TTCAAAAAAAAAAGAA', 'EcoRI', 'circular');
  assert.equal(circDig.cuts.length, 1);
  assert.deepEqual(circDig.fragments, [16]);
  // ACMG LP + LB conflitante → VUS
  assert.equal(resEng.classifyAcmg2015(['PM1', 'PM2', 'PM3', 'BP4', 'BP7']).tier, 'VUS');
  // Hardy-Weinberg q² estimado da amostra → df = 1
  const hwQ2 = labsMod.computeHardyWeinberg(0.6, 200, 70, 95, 35, { useSampleMle: false, estimatedFromSample: true });
  assert.equal(hwQ2.df, 1);
  assert.equal(hwQ2.chi2Critical, 3.841);
  // HGVS: perda de Met1 → p.Met1?, multi-códon del → intervalo
  const wtMet = sharedBio.analyzeSequence('TACGTGGACCTG');
  const mutMet = sharedBio.analyzeSequence('CACGTGGACCTG');
  assert.match(betaBio.formatHgvsVariant(wtMet, mutMet), /p\.Met1\?/);
  const wtDel2 = sharedBio.analyzeSequence('TACGTGGACCTGCAC');
  const mutDel2 = sharedBio.analyzeSequence('TACCAC');
  assert.match(betaBio.formatHgvsVariant(wtDel2, mutDel2), /p\.His2_Asp4del/);
  // Operon lac: oc constitutivo sem inducerExclusion + mero_oc_cis mRNA consistente
  const lacOcGlu = advEng.simulateLacOperon({ glucose: true, lactose: true, genotype: 'oc' });
  assert.equal(lacOcGlu.inducerExclusion, false);
  assert.equal(lacOcGlu.levelPct, 15);
  const lacMeroOff = advEng.simulateLacOperon({ glucose: false, lactose: false, genotype: 'mero_oc_cis' });
  assert.match(lacMeroOff.mrnaPolycistronic, /lacZ⁻Y⁺A⁺/);
  // VCF: 0/0 não é mosaico, DP=0 preservado, GQ ausente é null
  const vcfEdge = advEng.parseAndEvaluateVcf([
    'chr1\t100\tr1\tA\tG\t99\tPASS\tGENE=HBB\tGT:DP:AD:GQ\t0/0:100:100,0:99',
    'chr1\t200\tr2\tC\tT\t.\tPASS\tGENE=HBB\tGT:DP:AD:GQ\t0/1:0:0,0:.'
  ].join('\n'), { minDp: 20, minGq: 20, minVaf: 0 });
  assert.match(vcfEdge.variants[0].callClass, /Homozigoto Referência/);
  assert.equal(vcfEdge.variants[1].dp, 0);
  assert.equal(vcfEdge.variants[1].gq, null);
  assert.equal(vcfEdge.variants[1].passQc, false);
  // Mito #2 iniciador alternativo AUU → Met + Wobble purínico U34·G3 e mito UGA→Trp
  const mitoOrfs = sharedBio.findSixFrameOrfs('TAAGACATT', 'mito_vert');
  const f1Mito = mitoOrfs.find(f => f.frame === '+1');
  assert.equal(f1Mito.protein[0].abbr, 'MET');
  assert.match(dogmaEng.analyzeWobblePair('CAA', 'GUU').badge, /U34·G3/);
  assert.match(dogmaEng.analyzeWobblePair('UGA', 'ACU', 'mito_vert').badge, /Trp mtDNA/);
  // SantaLucia naMm=0 não vira 50 mM
  const tm0Na = sharedBio.computeSantaLuciaTm('ATGGTGCACCTGACTCCT', { naMm: 0, mgMm: 0 });
  const tm50Na = sharedBio.computeSantaLuciaTm('ATGGTGCACCTGACTCCT', { naMm: 50, mgMm: 0 });
  assert.ok(tm0Na.tm < tm50Na.tm);
  // Proteína: soma 100%, entrada vazia foldedPct=0, pH 1.0 sem pontes salinas
  const sec = protEng.predictSecondaryStructure('MVHLTPEEKSAVTALWGKVNVDEVGGEALGRLLVVYPWTQR');
  assert.equal(sec.pctAlpha + sec.pctBeta + sec.pctTurnCoil, 100);
  assert.equal(protEng.analyzeTertiaryForces('').foldedPct, 0);
  assert.equal(protEng.analyzeTertiaryForces('DEAAKK', { pH: 1.0 }).saltBridges.length, 0);
  // Zero dica genérica copiada no STATIC_QUIZ_BANK + buildVisualRendererFromSpec
  assert.equal(quizMod.STATIC_QUIZ_BANK.some(q => q.hint.includes('Relacione o parâmetro experimental')), false);
  assert.equal(typeof quizMod.buildVisualRendererFromSpec({ kind: 'pedigree', patKey: 'AR' }), 'function');
  // Rodada 4 Auditoria: Curva Padrão qPCR, Pairwise truncated, VCF-ACMG-Bancada, LMS objetivo, mtDNA Cap 4, Radar 8 eixos, server 413/q=0 e elSvg unificado
  const pwLong = resEng.computePairwiseAlignment('A'.repeat(450), 'A'.repeat(450), { mode: 'dna' });
  assert.equal(pwLong.truncated, true);
  assert.equal(pwLong.origLenA, 450);
  assert.equal(pwLong.maxLen, 420);
  assert.match(betaHtmlSrc, /data-qpcr-view="std"/);
  assert.match(betaHtmlSrc, /id="docente-lms-source"/);
  assert.match(betaHtmlSrc, /id="atlas-codon-code"/);
  assert.match(betaHtmlSrc, /id="vcf-send-acmg-btn"/);
  assert.match(betaHtmlSrc, /id="vcf-upload-btn"/);
  assert.match(betaHtmlSrc, /id="acmg-export-md-btn"/);
  assert.match(betaHtmlSrc, /id="pcr-export-csv-btn"/);
  assert.match(betaHtmlSrc, /id="pw-export-fasta-btn"/);
  assert.match(pedJs, /\['pedigree',\s*'Heredogramas'\]/);
  assert.match(pedJs, /\['karyotype',\s*'Cariótipo'\]/);
  const pedEngSrc = fs.readFileSync('assets/js/beta/pedagogy_engines.js', 'utf8');
  assert.doesNotMatch(pedEngSrc, /ProteinSynthesis Beta 2\.0/);
  const serverSrc = fs.readFileSync('server.js', 'utf8') + '\n' + fs.readFileSync('src/server/security.js', 'utf8');
  assert.match(serverSrc, /entity\.too\.large/);
  assert.match(serverSrc, /acceptsEncoding/);
  const svgExpSrc = fs.readFileSync('assets/js/beta/core/svg_export.js', 'utf8');
  assert.match(svgExpSrc, /export function elSvg/);
});

test('Rodada 5: Modularização estrutural (< 1.500 linhas em todo assets/js/beta) e cobertura 100% no sw.js', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const collectJs = (dir, out = []) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) collectJs(full, out);
      else if (entry.name.endsWith('.js')) out.push(full);
    }
    return out;
  };

  const betaJsFiles = collectJs('assets/js/beta');
  assert.ok(betaJsFiles.length >= 45, `Esperava >= 45 arquivos em assets/js/beta, encontrou ${betaJsFiles.length}`);

  const swSrc = fs.readFileSync('sw.js', 'utf8');
  const swVer2 = Number(swSrc.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(swVer2 >= 169, `sw.js deve estar em >= v169, obteve v${swVer2}`);

  const offenders = [];
  const missingFromSw = [];
  for (const full of betaJsFiles) {
    const relPosix = './' + full.replace(/\\/g, '/');
    const lineCount = fs.readFileSync(full, 'utf8').split(/\r?\n/).length;
    if (lineCount >= 1500) offenders.push(`${relPosix} (${lineCount} linhas)`);
    if (!swSrc.includes(`'${relPosix}'`)) missingFromSw.push(relPosix);
  }
  assert.deepEqual(offenders, [], `Arquivos JS acima de 1.500 linhas: ${offenders.join(', ')}`);
  assert.deepEqual(missingFromSw, [], `Arquivos JS fora do cache offline sw.js: ${missingFromSw.join(', ')}`);

  // Re-exports públicos preservados após modularização
  const qb = await import('../../assets/js/beta/quiz_bank.js');
  const re = await import('../../assets/js/beta/research_engines.js');
  const rs = await import('../../assets/js/beta/research_studio.js');
  const va = await import('../../assets/js/beta/visuals_atlas.js');
  const rb = await import('../../assets/js/beta/ribosome_studio.js');
  const rr = await import('../../assets/js/beta/replication_renderer.js');

  assert.ok(Array.isArray(qb.STATIC_QUIZ_BANK) && qb.STATIC_QUIZ_BANK.length >= 127);
  assert.equal(typeof re.designPrimerPair, 'function');
  assert.equal(typeof re.computePairwiseAlignment, 'function');
  assert.equal(typeof re.classifyAcmg2015, 'function');
  assert.equal(typeof rs.computeSangerPhred, 'function');
  assert.equal(typeof rs.renderSangerSvg, 'function');
  assert.equal(typeof va.renderCodonWheel, 'function');
  assert.equal(typeof va.renderCentralDogmaVisual, 'function');
  assert.equal(typeof rb.openAaDialog, 'function');
  assert.equal(typeof rb.anticodonFor, 'function');
  assert.ok(rr.REPL_ORG_MODELS && rr.REPL_ORG_MODELS.euk && rr.REPL_ORG_MODELS.prok);
});

test('Rodada 6A: Boot enxuto (< 1.05 MB core SW), lazy-load basic_labs, preload CSS, cache compressão/healthz e deps limpas', async () => {
  const fs = await import('node:fs');
  const appSrc = fs.readFileSync('assets/js/beta/app.js', 'utf8');
  const molSrc = fs.readFileSync('assets/js/beta/workbench/molecular_controller.js', 'utf8');
  const betaHtml = fs.readFileSync('beta.html', 'utf8');
  const swSrc = fs.readFileSync('sw.js', 'utf8');
  const serverSrc = fs.readFileSync('server.js', 'utf8');
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

  // Zero import estático de visuals_mol.js ou basic_labs_controller.js no boot
  assert.doesNotMatch(appSrc, /^import\s+[^\n]*from\s+['"]\.\/visuals_mol\.js['"]/m);
  assert.doesNotMatch(appSrc, /^import\s+[^\n]*from\s+['"]\.\/workbench\/basic_labs_controller\.js['"]/m);
  assert.match(appSrc, /import\('\.\/workbench\/basic_labs_controller\.js'\)/);
  assert.match(molSrc, /from\s+['"]\.\.\/ribosome_aa_meta\.js['"]/);
  assert.doesNotMatch(molSrc, /from\s+['"]\.\.\/visuals_mol\.js['"]/);

  // Orçamento core SW reduzido abaixo de 1.05 MB
  const coreBlock = swSrc.match(/const\s+BETA_CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(coreBlock);
  const coreEntries = [...coreBlock[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  const coreBytes = coreEntries.reduce((sum, rel) => {
    const file = rel === './' ? 'beta.html' : rel.replace(/^\.\//, '');
    return sum + fs.statSync(file).size;
  }, 0);
  assert.ok(coreBytes < 1_050_000, `Esperava BETA_CORE_ASSETS < 1.05 MB, veio ${(coreBytes / 1024).toFixed(1)} KB`);

  // Preload dos CSS críticos do primeiro fold
  assert.match(betaHtml, /<link\s+rel="preload"\s+as="style"\s+href="\/assets\/style\/beta\/topbar\.css">/);
  assert.match(betaHtml, /<link\s+rel="preload"\s+as="style"\s+href="\/assets\/style\/beta\/workbench\.css">/);
  assert.match(betaHtml, /<link\s+rel="preload"\s+as="style"\s+href="\/assets\/style\/beta\/workbench_tracks\.css">/);

  // Server LRU compression cache + /healthz
  const serverAllSrc = serverSrc + '\n' + fs.readFileSync('src/server/security.js', 'utf8');
  assert.match(serverAllSrc, /compressedCache/);
  assert.match(serverSrc, /app\.get\('\/healthz'/);

  // devDependencies ociosas removidas
  assert.equal(pkg.devDependencies?.pixelmatch, undefined);
  assert.equal(pkg.devDependencies?.pngjs, undefined);
});

test('Rodada 6B: theme-color dinâmico, selo offline, drag-and-drop FASTA/VCF, recentes, @media print Bancada/Atlas e README 3.0', async () => {
  const fs = await import('node:fs');
  const { THEME_FAMILIES } = await import('../../assets/js/beta/core/projector.js');
  const molEd = await import('../../assets/js/beta/workbench/molecular_editor.js');

  // 1. Todos os 6 temas possuem themeColor.light e themeColor.dark válidos
  for (const [key, fam] of Object.entries(THEME_FAMILIES)) {
    assert.match(fam.themeColor?.light || '', /^#[0-9a-f]{6}$/i, `themeColor.light inválido em ${key}`);
    assert.match(fam.themeColor?.dark || '', /^#[0-9a-f]{6}$/i, `themeColor.dark inválido em ${key}`);
  }

  // 2. Selo offline, dropzone FASTA e histórico recente
  const projSrc = fs.readFileSync('assets/js/beta/core/projector.js', 'utf8');
  const betaHtml = fs.readFileSync('beta.html', 'utf8');
  const advSrc = fs.readFileSync('assets/js/beta/advanced_genomics_studio.js', 'utf8');
  const routerSrc = fs.readFileSync('assets/js/beta/core/router.js', 'utf8');
  const betaCss = fs.readFileSync('assets/style/beta.css', 'utf8');
  const readmeSrc = fs.readFileSync('README.md', 'utf8');

  assert.match(projSrc, /syncMetaThemeColor/);
  assert.match(projSrc, /beta-offline-badge/);
  assert.match(betaHtml, /id="beta-offline-badge"/);
  assert.match(betaHtml, /id="wb-dna-dropzone"/);
  assert.match(betaHtml, /id="wb-recent-seqs"/);
  assert.equal(typeof molEd.recordRecentSequence, 'function');
  assert.equal(typeof molEd.renderRecentSequences, 'function');
  assert.equal(typeof molEd.bindFastaDropZone, 'function');
  assert.match(advSrc, /vcfInputEl\.addEventListener\('drop'/);

  // 3. @media print inteligente para Bancada & Atlas + README 3.0
  assert.match(routerSrc, /setAttribute\('data-active-mode'/);
  assert.match(betaCss, /body\[data-active-mode="workbench"\]\s+\.workbench-grid/);
  assert.match(betaCss, /body\[data-active-mode="atlas"\]\s+\.atlas-grid/);
  assert.match(readmeSrc, /16 Missões/);
  assert.match(readmeSrc, /OsciloLab/);
  assert.match(readmeSrc, /\/healthz/);
  assert.match(readmeSrc, /Curva Padrão/);
});

test('Rodada 6C: Todos os CSS modulares (exceto tokens.css) < 1.050 linhas, 100% no sw.js e zero duplicação de $/smoothstep', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { smoothstep } = await import('../../assets/js/beta/core/dom_utils.js');

  assert.equal(smoothstep(0, 10, -2), 0);
  assert.equal(smoothstep(0, 10, 5), 0.5);
  assert.equal(smoothstep(0, 10, 15), 1);

  const swSrc = fs.readFileSync('sw.js', 'utf8');
  const betaCss = fs.readFileSync('assets/style/beta.css', 'utf8');
  const domShelfSrc = fs.readFileSync('assets/js/beta/core/dom_shelf.js', 'utf8');
  const viewModeSrc = fs.readFileSync('assets/js/beta/core/view_mode_3d.js', 'utf8');
  const cssDir = 'assets/style/beta';
  const cssFiles = fs.readdirSync(cssDir).filter(f => f.endsWith('.css'));
  assert.ok(cssFiles.length >= 16, `Esperava >= 16 módulos CSS, encontrou ${cssFiles.length}`);

  const longCss = [];
  const missingSwCss = [];
  const missingImportCss = [];
  for (const f of cssFiles) {
    const rel = `./assets/style/beta/${f}`;
    const lines = fs.readFileSync(path.join(cssDir, f), 'utf8').split(/\r?\n/).length;
    if (f !== 'tokens.css' && lines >= 1050) longCss.push(`${f} (${lines}L)`);
    if (!swSrc.includes(`'${rel}'`)) missingSwCss.push(rel);
    if (!betaCss.includes(`/assets/style/beta/${f}`) && !domShelfSrc.includes(`/assets/style/beta/${f}`) && !viewModeSrc.includes(`/assets/style/beta/${f}`)) missingImportCss.push(f);
  }
  assert.deepEqual(longCss, [], `CSS acima de 1.050 linhas: ${longCss.join(', ')}`);
  assert.deepEqual(missingSwCss, [], `CSS fora do sw.js: ${missingSwCss.join(', ')}`);
  assert.deepEqual(missingImportCss, [], `CSS não importado em beta.css: ${missingImportCss.join(', ')}`);

  // Zero duplicação de $() ou smoothstep() fora de core/dom_utils.js
  const walkJs = (dir, out = []) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walkJs(full, out);
      else if (e.name.endsWith('.js')) out.push(full);
    }
    return out;
  };
  const dupDollar = [];
  const dupSmooth = [];
  for (const full of walkJs('assets/js/beta')) {
    const posix = full.replace(/\\/g, '/');
    if (posix === 'assets/js/beta/core/dom_utils.js') continue;
    const src = fs.readFileSync(full, 'utf8');
    if (/const \$ = \(id\) => document\.getElementById\(id\)/.test(src)) dupDollar.push(posix);
    if (/(?:export\s+)?(?:function|const)\s+smoothstep\s*[=(]/.test(src)) dupSmooth.push(posix);
  }
  assert.deepEqual(dupDollar, [], `Duplicação de $() encontrada em: ${dupDollar.join(', ')}`);
  assert.deepEqual(dupSmooth, [], `Duplicação de smoothstep() encontrada em: ${dupSmooth.join(', ')}`);
});
