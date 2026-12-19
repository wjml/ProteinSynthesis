import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseFasta } from '../../assets/js/shared/bioinformatics.js';
import { computeHardyWeinberg } from '../../assets/js/beta/labs.js';
import { simulateNondisjunction } from '../../assets/js/beta/labs_extra.js';
import {
  classifyAcmg2015,
  computeQpcrStandardCurve,
  computeQpcrDdct,
  inferCustomPedigreePatterns,
  computeLinkageDisequilibrium
} from '../../assets/js/beta/research_engines.js';
import {
  designPrimerPair,
  simulateVirtualDigest,
  computeGelMigration,
  scanCrisprOffTargets,
  computePairwiseAlignment
} from '../../assets/js/beta/research_engines_bio.js';
import {
  evaluateNmdRule,
  parseAndEvaluateVcf,
  classifyRepeatExpansion,
  simulateAnticipationPedigree
} from '../../assets/js/beta/advanced_genomics_engines.js';

test('v124 — P0 Regulação & Clínica: NMD 3\'-UTR no penúltimo éxon, Sherman FMR1 G3, VCF INFO fallback e sem BA1 em QC FAIL', () => {
  // NMD: PTC no final do penúltimo éxon (nt 365, 25 nt antes da última junção codificante) com íntron na 3'-UTR -> NMD!
  const nmdPenult = evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt: 365, has3UtrIntron: true });
  assert.equal(nmdPenult.outcome, 'nmd');
  // Start-proximal continua escapando mesmo com íntron na 3'-UTR
  assert.equal(evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt: 45, has3UtrIntron: true }).outcome, 'escape');

  // FMR1 Sherman Paradox: pai 85x -> filha <=200x -> neto >200x
  const sherman = simulateAnticipationPedigree('FMR1', 85, 'paternal');
  assert.ok(sherman.generations[1].repeats <= 200);
  assert.ok(sherman.generations[2].repeats > 200);
  // Clamp até 1200x para FXN/DMPK
  assert.equal(classifyRepeatExpansion('FXN', 900).repeats, 900);

  // VCF 8 colunas com INFO/DP e INFO/AF fallback
  const vcf8 = parseAndEvaluateVcf('chr11\t5227002\trs334\tT\tA\t99\tPASS\tGENE=HBB;DP=80;AF=0.45', { minDp: 20, minGq: 20, minVaf: 0.05 });
  assert.equal(vcf8.variants[0].dp, 80);
  assert.equal(vcf8.variants[0].vaf, 0.45);

  const agStudio = fs.readFileSync('assets/js/beta/advanced_genomics_studio.js', 'utf8');
  const agRend = fs.readFileSync('assets/js/beta/advanced_genomics_renderers.js', 'utf8');
  assert.ok(!agStudio.includes("['BA1']"), 'Artefato QC FAIL nunca deve ser enviado como BA1 ao ACMG');
  assert.match(agStudio, /lac\.levelPct >= 50 \? 'high' : \(lac\.levelPct >= 6 \? 'low' : 'off'\)/);
  assert.match(agRend, /cls\.locus\.id === 'FMR1'/);
  assert.match(agRend, /Cromossomo \(I⁺ Oᶜ Z⁻ · cis-constitutivo\)/);
  assert.match(agRend, /BRCA⁺\/⁻ \/ Sem PARPi/);
  assert.match(agRend, /const isNormal = \/Normal\/i\.test/);
});

test('v124 — P1 Estatística, ACMG, qPCR, Meiose M-II, CRISPR 0mm e LD eixo duplo', () => {
  // HW pValue, F_IS e forceTotalN
  const hw = computeHardyWeinberg(0.6, 500, 70, 95, 35, { forceTotalN: true });
  assert.equal(hw.expAA, 180);
  assert.equal(typeof hw.pValue, 'number');
  assert.equal(typeof hw.fIs, 'number');

  // ACMG: PVS1+PS1+PM1+PM2 (+16) + BP4+BP7 (-2) permanece P (Classe 5), não VUS!
  const strongP = classifyAcmg2015(['PVS1', 'PS1', 'PM1', 'PM2', 'BP4', 'BP7']);
  assert.equal(strongP.tier, 'P');
  // LP limítrofe (3 PM) + LB (2 BP) continua VUS
  assert.equal(classifyAcmg2015(['PM1', 'PM2', 'PM3', 'BP4', 'BP7']).tier, 'VUS');

  // qPCR: R² desacoplado de E% e sem clamp artificial 1e-6 em log2Fc
  const std75 = computeQpcrStandardCurve(75);
  assert.equal(std75.r2, 1);
  const ddExtreme = computeQpcrDdct({ ctTargetCtrl: 10, ctRefCtrl: 18, ctTargetTreat: 38, ctRefTreat: 18, efficiencyPct: 100 });
  assert.ok(ddExtreme.log2Fc < -20, `log2Fc não deve sofrer clamp em -19.93 (recebeu ${ddExtreme.log2Fc})`);

  // Meiose M-II materna explica 0% normais no ovócito II viável
  assert.match(simulateNondisjunction('meiosis2', 'maternal').zygotes, /0% Normais/);

  // CRISPR off-target 0 mm em parálogo (isSelf: false) é detectado com 100%
  const guide = 'ATGGTGCACCTGACTCCTGT';
  const off0 = scanCrisprOffTargets([{ label: 'Parálogo', seq: `${guide}TGG`, isSelf: false }], guide, 3, { nuclease: 'cas9' });
  assert.ok(off0.some(h => h.mismatches === 0 && h.riskPct === 100));

  // LD renormalização sinalizada
  const ldNorm = computeLinkageDisequilibrium({ fAB: 0.6, fAb: 0.2, faB: 0.2, fab: 0.6 });
  assert.equal(ldNorm.wasRenormalized, true);
  assert.equal(ldNorm.rawSum, 1.6);
});

test('v124 — P2 Bioinformática, PCR dNTP=0, Gel cccDNA/1kb, NSGC mesmo sexo, Pairwise 420 e Exportação PNG', () => {
  // Multi-FASTA usa apenas a 1ª entrada (sem concatenar silenciosamente)
  const mf = parseFasta('>Seq1\nATGGTGCAC\n>Seq2\nCCCCCCCCCC');
  assert.equal(mf.header, 'Seq1');
  assert.equal(mf.sequence, 'ATGGTGCAC');
  assert.equal(mf.entryCount, 2);

  // PCR dNTP = 0 mM preservado
  const pcr0 = designPrimerPair('ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAAC', { dntpMm: 0 });
  assert.equal(pcr0.dntpMm, 0);

  // Gel: plasmídeo circular sem corte é superenovelado e Ladder 1kb separa 10kb de 6kb
  const digCirc = simulateVirtualDigest('ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCC', 'EcoRI', 'circular');
  assert.equal(digCirc.isSupercoiled, true);
  const mig1kb = computeGelMigration({ lanes: [{ label: 'P', frags: [1000], isSupercoiled: true }], matrix: 'agarose', gelPct: 2.0, ladderKey: '1kb' });
  const ladBands = mig1kb.lanes[0].bands;
  assert.ok(ladBands[0].rf < ladBands[1].rf, `10kb (${ladBands[0].rf}) deve migrar menos que 6kb (${ladBands[1].rf})`);

  // NSGC mesmo sexo não emite AD/AR falso
  const sameSex = inferCustomPedigreePatterns([
    { id: 'I-1', sex: 'M', status: 'affected', parents: [] },
    { id: 'I-2', sex: 'M', status: 'unaffected', parents: [] },
    { id: 'II-1', sex: 'F', status: 'affected', parents: ['I-1', 'I-2'] }
  ]);
  assert.equal(sameSex.length, 1);
  assert.match(sameSex[0], /mesmo sexo/i);

  // Pairwise aceita TP53 (393 aa) sem truncar
  const p393 = 'M'.repeat(393);
  const pw = computePairwiseAlignment(p393, p393, { mode: 'protein', algorithm: 'global' });
  assert.equal(pw.truncated, false);
  assert.equal(pw.identityPct, 100);

  // Paridade de botões PNG em beta.html
  const html = fs.readFileSync('beta.html', 'utf8');
  ['mendel-link-png-btn', 'tp-map-png-btn', 'breed-bulmer-png-btn', 'ld-png-btn', 'qpcr-png-btn', 'repair-png-btn', 'epi-png-btn', 'nmd-png-btn', 'pgx-png-btn', 'vcf-pileup-png-btn', 'rep-png-btn'].forEach((id) => {
    assert.ok(html.includes(`id="${id}"`), `Botão PNG ausente em beta.html: ${id}`);
  });
});
