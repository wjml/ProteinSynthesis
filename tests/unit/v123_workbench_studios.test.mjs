import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { analyzeLocal, formatHgvsVariant } from '../../assets/js/beta/bio.js';
import { classifyMutation } from '../../assets/js/beta/workbench/molecular_tracks.js';
import { buildPreMrnaModel, getReleaseFactorFor, analyzeWobblePair } from '../../assets/js/beta/dogma_engine.js';
import { analyzeTertiaryForces } from '../../assets/js/beta/protein_structure_engine.js';

test('v123 — Start-loss respeita códons de início mtDNA (#2) e HGVS multi-ponto usa c.[...]', () => {
  const wildMito = analyzeLocal('TACCACGTGGACTGAGGACTCCTC', { geneticCode: 'mito_vert' });
  // TAC (AUG) -> TAT (AUA): em mito_vert AUA ainda é códon de iniciação!
  const auaMito = analyzeLocal('TATCACGTGGACTGAGGACTCCTC', { geneticCode: 'mito_vert' });
  const mutMito = classifyMutation(wildMito, auaMito);
  assert.ok(!mutMito.label.includes('Start-loss'), `AUA não deve ser Start-loss em mito_vert (recebeu: ${mutMito.label})`);

  // Em código padrão, AUA é Start-loss
  const wildStd = analyzeLocal('TACCACGTGGACTGAGGACTCCTC', { geneticCode: 'standard' });
  const auaStd = analyzeLocal('TATCACGTGGACTGAGGACTCCTC', { geneticCode: 'standard' });
  assert.match(classifyMutation(wildStd, auaStd).label, /Start-loss/);

  // 2 substituições pontuais distantes -> c.[...;...]
  const twoPts = analyzeLocal('TACCACGAGGACTGAGGACACCTC', { geneticCode: 'standard' });
  const hgvs = formatHgvsVariant(wildStd, twoPts);
  assert.match(hgvs, /^c\.\[\d+[ACGT]>[ACGT];\d+[ACGT]>[ACGT]\]/);
});

test('v123 — Dogma Engine: éxon único pula splicing, mtRF1/mtRF1a em mito_vert e isWobble explícito', () => {
  const shortEuk = buildPreMrnaModel('TACCAC', { org: 'euk', altSplice: false });
  assert.equal(shortEuk.introns.length, 0);
  assert.equal(shortEuk.phases.polyA, shortEuk.txSteps + 1);
  assert.equal(shortEuk.phases.mature, shortEuk.txSteps + 2);

  assert.match(getReleaseFactorFor('AGA', 'euk', 'mito_vert'), /mtRF1 \+ mtRF3/);
  assert.match(getReleaseFactorFor('UAA', 'euk', 'mito_vert'), /mtRF1a \+ mtRF3/);
  assert.match(getReleaseFactorFor('UGA', 'prok', 'standard'), /RF2/);

  assert.equal(analyzeWobblePair('AUG', 'UAC', 'standard').isWobble, false);
  assert.equal(analyzeWobblePair('UAA', 'AUU', 'standard').isWobble, false);
  assert.equal(analyzeWobblePair('GAA', 'CUU', 'standard').isWobble, true);
  assert.equal(analyzeWobblePair('GCU', 'CGA', 'standard').isWobble, true);
});

test('v123 — Estrutura 3ª: limiares de pKa, potentialSaltCount e enovelamento incompleto pós-DTT na Insulina', () => {
  const seq = 'MVHLTPEEKSAVTALWGKVNVDEVG';
  const phys = analyzeTertiaryForces(seq, { pH: 7.4 });
  assert.ok(phys.potentialSaltCount > 0);
  assert.ok(phys.saltBridges.length > 0);

  const acid = analyzeTertiaryForces(seq, { pH: 2.5 });
  assert.equal(acid.saltBridges.length, 0);
  assert.equal(acid.potentialSaltCount, phys.potentialSaltCount);

  const insMisfold = analyzeTertiaryForces('GIVEQCCTSICSLYQLENYCN', {
    tempC: 37, pH: 7.4, hasDtt: false, hasUrea: false, presetKey: 'insulin', irreversibleMisfold: true
  });
  assert.ok(insMisfold.foldedPct <= 46, `Insulina pós-DTT deve limitar foldedPct <= 46 (recebeu ${insMisfold.foldedPct})`);
});

test('v123 — Contratos de código da Bancada e dos 5 Estúdios (mt_co1, missões, camada básica e polaridade)', () => {
  const appSrc = fs.readFileSync('assets/js/beta/app.js', 'utf8');
  const molCtrl = fs.readFileSync('assets/js/beta/workbench/molecular_controller.js', 'utf8') + '\n'
    + fs.readFileSync('assets/js/beta/workbench/missions_engine.js', 'utf8');
  const replSrc = fs.readFileSync('assets/js/beta/replication_studio.js', 'utf8') + '\n'
    + fs.readFileSync('assets/js/beta/replication_engine.js', 'utf8');
  const txSrc = fs.readFileSync('assets/js/beta/transcription_studio.js', 'utf8');
  const riboSrc = fs.readFileSync('assets/js/beta/ribosome_studio.js', 'utf8');
  const dgStudio = fs.readFileSync('assets/js/beta/dogma_central_studio.js', 'utf8');
  const dgRend = fs.readFileSync('assets/js/beta/dogma_central_renderer.js', 'utf8');

  assert.ok(!appSrc.includes('mito_co1'), 'app.js não deve referenciar id legado mito_co1');
  assert.ok(appSrc.includes('mt_co1'));
  assert.match(molCtrl, /pGrid\.prepend\(stopCard\)/);
  assert.match(molCtrl, /p\.aa \|\| p\.abbr/);
  assert.match(molCtrl, /highlightDuplexCol\(19\)/);
  assert.match(replSrc, /notifyMissionDone\('repl_complete'\)/);
  assert.match(replSrc, /formatReplicationStatus/);
  assert.match(txSrc, /Spliceossomo catalítico \(U2\/U6 · U5/);
  assert.match(riboSrc, /30S acopla-se diretamente via Shine-Dalgarno/);
  assert.match(dgStudio, /if \(p >= 90\) notifyMissionDone\('dogma_flow'\)/);
  assert.match(dgRend, /const isPrimer = i % 4 === 2/);
  assert.match(dgRend, /const hasDisulfide =/);
});
