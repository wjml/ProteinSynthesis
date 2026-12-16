import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { renderAminoAcidSvg, SUPPORTED_AA_CODES } from '../../assets/js/beta/aa_svg_structures.js';
import { AA_DETAILS } from '../../assets/js/beta/ribosome_aa_meta.js';

describe('Rodada 7A — Rigor Bioquímico nos 20 Aminoácidos & 5 Estúdios', () => {
  it('renderAminoAcidSvg corrige ponte Cβ em 6 AAs, 3 N em ARG e remove iminoácido de PRO', () => {
    assert.equal(SUPPORTED_AA_CODES.length, 20);
    for (const code of ['PHE', 'TYR', 'TRP', 'HIS', 'ASP', 'ASN']) {
      const svg = renderAminoAcidSvg(code, 'Apolar');
      assert.match(svg, /CH₂/, `${code} deve exibir ponte Cβ (CH₂)`);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    }
    const argSvg = renderAminoAcidSvg('ARG', 'Básico');
    assert.doesNotMatch(argSvg, /H₂N–C\(=NH₂⁺\)/, 'ARG não deve duplicar nitrogênios');
    assert.match(argSvg, />NH</);
    assert.match(argSvg, />H₂N⁺</);
    assert.match(argSvg, />NH₂</);

    const proSvg = renderAminoAcidSvg('PRO', 'Apolar');
    assert.doesNotMatch(proSvg, /iminoácido/i);
    assert.doesNotMatch(AA_DETAILS.PRO.note, /iminoácido/i);
  });

  it('nenhum arquivo JS sob assets/js/beta/ excede 1.250 linhas', () => {
    const root = path.join(process.cwd(), 'assets/js/beta');
    const walk = (dir) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walk(full);
        else if (ent.name.endsWith('.js')) {
          const lines = fs.readFileSync(full, 'utf8').split('\n').length;
          assert.ok(lines < 1250, `${full} tem ${lines} linhas (>= 1250)`);
        }
      }
    };
    walk(root);
  });
});
