import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeQpcrStandardCurve } from '../../assets/js/beta/research_engines.js';

const root = process.cwd();

test('Série 7E — SW v115, split modular advanced_genomics_renderers.js e CSS Cariótipo/Radar', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const agStudio = fs.readFileSync(path.join(root, 'assets/js/beta/advanced_genomics_studio.js'), 'utf8');
  const agRend = fs.readFileSync(path.join(root, 'assets/js/beta/advanced_genomics_renderers.js'), 'utf8');
  const labsCss = fs.readFileSync(path.join(root, 'assets/style/beta/labs_research.css'), 'utf8');
  const evalCss = fs.readFileSync(path.join(root, 'assets/style/beta/eval_pedagogy.css'), 'utf8');

  const swVer = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(swVer >= 169, `sw.js deve estar em >= v169, obteve v${swVer}`);
  assert.match(sw, /advanced_genomics_renderers\.js/);
  assert.ok(agStudio.split('\n').length < 600, 'advanced_genomics_studio.js deve ficar enxuto após split');
  assert.ok(agRend.split('\n').length < 1500, 'advanced_genomics_renderers.js deve ficar < 1500 linhas');
  assert.match(labsCss, /\.karyo-swatch\.is-sex[\s\S]*var\(--base-u\)/);
  assert.match(evalCss, /minmax\(0, 1fr\)\s+88px/);
});

test('Série 7E — Laboratórios Core & Pesquisa: 24 G-bands, Meiose M-II, CRISPR inset, 3-Pontos, qPCR R²/ln2 e FISH acessível', () => {
  const vl = fs.readFileSync(path.join(root, 'assets/js/beta/visuals_labs.js'), 'utf8');
  const le = fs.readFileSync(path.join(root, 'assets/js/beta/labs_extra.js'), 'utf8');
  const rs = fs.readFileSync(path.join(root, 'assets/js/beta/research_svg_renderers.js'), 'utf8');
  const rSt = fs.readFileSync(path.join(root, 'assets/js/beta/research_studio.js'), 'utf8') + '\n' + rs;

  // Cariótipo 24 pares + inline defs + Meiose M-II + CRISPR inset + 3-Pontos
  assert.match(vl, /20:\s*\{/);
  assert.match(vl, /export function renderThreePointMapSvg/);
  assert.match(vl, /INSET R-LOOP BASE-A-BASE/);
  assert.doesNotMatch(vl, /rgba\(37,99,235|rgba\(15,118,110|rgba\(220,38,38/);

  // Pedigree numerais romanos + consanguinidade desabilitada em MT
  assert.match(le, /if \(consang && !isMt\)/);
  assert.match(le, /\['I', 44\], \['II', 136\], \['III', 234\]/);

  // qPCR R² real calculado dos pontos (desacoplado de E%) + inclinação ln(1+E/100) + Threshold arrastável + Melt eixos
  const stdOk = computeQpcrStandardCurve(100);
  const stdLowEffClean = computeQpcrStandardCurve(75);
  const stdNoisy = computeQpcrStandardCurve(100, { noiseSd: 0.35 });
  assert.ok(stdOk.r2 > 0.995, 'Pipetagem limpa E=100% deve ter R² > 0.995');
  assert.ok(stdLowEffClean.r2 > 0.995, 'Eficiência baixa (75%) com pipetagem limpa mantém linearidade R² > 0.995');
  assert.ok(stdNoisy.r2 < 0.995 && stdNoisy.r2 > 0.94, 'Ruído de pipetagem (noiseSd=0.35) reduz R² realista dos pontos');
  assert.match(rs, /Math\.log\(1 \+ Math\.max/);
  assert.match(rs, /−dF\/dT/);
  assert.match(rs, /Temperatura \(°C\)/);
  assert.match(rs, /gel-band-anim/);
  assert.match(rs, /IUPAC_PAIR/);

  // LD r²_t + FISH com formas ■/● + aCGH CBS
  assert.match(rSt, /r²ₜ \(GWAS\)/);
  assert.match(rSt, /■ Ctrl \/ ● Alvo/);
  assert.match(rSt, /CBS: CN=/);
});

test('Série 7E — Regulação, Genômica Clínica & Avaliação: 5 vias Reparo, UPD 2×, Bateman PK, VCF Indel/SB, Trincas & Radar 310×246', () => {
  const agRend = fs.readFileSync(path.join(root, 'assets/js/beta/advanced_genomics_renderers.js'), 'utf8');
  const pedSt = fs.readFileSync(path.join(root, 'assets/js/beta/pedagogy_studio.js'), 'utf8') + '\n'
    + fs.readFileSync(path.join(root, 'assets/js/beta/pedagogy_visuals.js'), 'utf8');

  assert.doesNotMatch(agRend, /fill="#fff"/i);
  assert.match(agRend, /Epissomo F'/);
  assert.match(agRend, /pId === 'NER'/);
  assert.match(agRend, /pId === 'HR'/);
  assert.match(agRend, /Mãe 2 \(UPD\)/);
  assert.match(agRend, /Dosagem CN:/);
  assert.match(agRend, /3'-UTR/);
  assert.match(agRend, /\[0, 6, 12, 18, 24\]/);
  assert.match(agRend, /buildBateman/);
  assert.match(agRend, /Limiar PD reduzido/);
  assert.match(agRend, /isAlt && hasSb/);
  assert.match(agRend, /PARADOXO DE SHERMAN/);
  assert.match(agRend, /HERANÇA AUTOSSÔMICA RECESSIVA/);

  // Casos Clínicos 220x92 + Radar 310x246 sem corte
  assert.match(pedSt, /viewBox="0 0 220 92"/);
  assert.match(pedSt, /viewBox="0 0 310 246"/);
  assert.match(pedSt, /'pedigree', 'karyotype', 'regulation', 'clinical'/);
});

test('Polimento Estúdios (v116) — transporte inline, botões-ícone, fundos homogêneos, Ribossomo sem colisão e troca open-before-close', () => {
  const topbarCss = fs.readFileSync(path.join(root, 'assets/style/beta/topbar.css'), 'utf8') + '\n'
    + fs.readFileSync(path.join(root, 'assets/style/beta/studios_core.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(root, 'assets/js/beta/app.js'), 'utf8');
  const txRend = fs.readFileSync(path.join(root, 'assets/js/beta/transcription_renderer.js'), 'utf8');
  const psRend = fs.readFileSync(path.join(root, 'assets/js/beta/protein_structure_renderer.js'), 'utf8');
  const rbRend = fs.readFileSync(path.join(root, 'assets/js/beta/ribosome_renderer.js'), 'utf8');

  assert.match(topbarCss, /\.sim-transport-bar\s*\{[\s\S]*flex-direction:\s*row/);
  assert.match(topbarCss, /\.sim-icon-btn\s*\{/);
  assert.match(appJs, /const prevDialogs = \[\.\.\.document\.querySelectorAll\('dialog\.beta-dialog-xl\[open\]'\)\]/);
  assert.match(txRend, /viewBox',\s*`0 0 \$\{totalW\} 396`/);
  assert.doesNotMatch(txRend, /<rect x="12" y="10" width="796"/);
  assert.doesNotMatch(psRend, /<rect x="4" y="4" width="\$\{W - 8\}" height="\$\{H - 8\}" rx="12" fill="var\(--bg\)"/);
  assert.match(rbRend, /const lblX = pk\.id === 'siteP' \? \(pk\.x - 42\) : pk\.x;/);
  assert.match(rbRend, /<rect x="414" y="46"/);
  const psSt = fs.readFileSync(path.join(root, 'assets/js/beta/protein_structure_studio.js'), 'utf8');
  assert.match(psSt, /allostericT:\s*1/);
  assert.match(psRend, /data-prot-sickle-rbc="1"/);
});
