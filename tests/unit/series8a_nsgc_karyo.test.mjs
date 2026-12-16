import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { inferCustomPedigreePatterns } from '../../assets/js/beta/research_engines.js';

const root = process.cwd();

test('Série 8A — NSGC dinâmico, detecção de mesmo sexo, consanguinidade AR e reset completo', () => {
  const rs = fs.readFileSync(path.join(root, 'assets/js/beta/research_svg_renderers.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'beta.html'), 'utf8');

  assert.match(rs, /const INITIAL_MEMBERS = \[/);
  assert.match(rs, /const cloneInitial = \(\)/);
  assert.match(rs, /inferCustomPedigreePatterns\(members, \{ consang \}\)/);
  assert.match(html, /data-nsgc-tool="proband"/);

  // Consanguinidade favorece AR
  const members = [
    { id: 'I-1', gen: 1, sex: 'M', status: 'normal' },
    { id: 'I-2', gen: 1, sex: 'F', status: 'carrier' },
    { id: 'II-3', gen: 2, sex: 'F', status: 'carrier', parents: ['I-1', 'I-2'] },
    { id: 'II-4', gen: 2, sex: 'M', status: 'normal' },
    { id: 'III-1', gen: 3, sex: 'M', status: 'affected', parents: ['II-3', 'II-4'] }
  ];
  const withConsang = inferCustomPedigreePatterns(members, { consang: true });
  assert.ok(withConsang.some(p => /consanguinidade/i.test(p)), 'Consanguinidade deve reforçar AR');

  // Par parental do mesmo sexo emite aviso explícito sem classificar XR/XD/MT falsamente
  const sameSex = members.map(m => (m.id === 'II-4' ? { ...m, sex: 'F' } : m));
  const sameSexRes = inferCustomPedigreePatterns(sameSex, { consang: false });
  assert.ok(sameSexRes.some(p => /mesmo sexo/i.test(p)), 'Par parental do mesmo sexo deve emitir aviso');
  assert.ok(!sameSexRes.some(p => /Ligada ao X|Mitocondrial/.test(p)), 'Não deve inferir XR/XD/MT com pais de mesmo sexo');
});

test('Série 8A — Cariótipo tokens dedicados (--karyo-auto / modo escuro), legenda 1:1 e rob(14;21)', () => {
  const tokens = fs.readFileSync(path.join(root, 'assets/style/beta/tokens.css'), 'utf8');
  const labsRes = fs.readFileSync(path.join(root, 'assets/style/beta/labs_research.css'), 'utf8');
  const vl = fs.readFileSync(path.join(root, 'assets/js/beta/visuals_labs.js'), 'utf8');
  const defs = fs.readFileSync(path.join(root, 'assets/js/beta/svg_3d_defs.js'), 'utf8');

  assert.match(tokens, /--karyo-auto:\s*#0284c7/);
  assert.match(tokens, /--karyo-auto:\s*#38bdf8/);
  assert.match(tokens, /--karyo-band-dark:/);
  assert.match(labsRes, /\.karyo-swatch\.is-auto[\s\S]*var\(--karyo-auto\)/);
  assert.match(vl, /var\(--karyo-auto\)/);
  assert.doesNotMatch(vl, /fill="var\(--warn\)"/);
  assert.match(defs, /const pBandFill = isRobFusion/);
});
