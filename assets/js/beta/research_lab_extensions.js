/**
 * assets/js/beta/research_lab_extensions.js
 * Extensões avançadas in-place dos 5 laboratórios básicos (CRISPR, Mendel, PopGen, Cariótipo e Heredogramas NSGC).
 */

import {
  safeNumInput,
  HBB_PARALOG_LOCI,
  simulateBaseEditing,
  scanCrisprOffTargets,
  analyzeThreePointEightClasses,
  simulateBulmerEffect,
  analyzeMolecularCytogenetics,
  computeLinkageDisequilibrium
} from './research_engines.js';
import { convertCodingToTemplate } from './bio.js';
import {
  renderBulmerSvg,
  renderLdDecaySvg,
  renderMolecularCytoSvg,
  initNsgcBuilder
} from './research_svg_renderers.js';
import { $ } from './core/dom_utils.js';

export function initResearchLabExtensions({
  getContext,
  getActiveCrisprTarget,
  onApplyEditedDna,
  exportSvgAsPng,
  serializeStandaloneSvg,
  downloadBlob
}) {
  const mounted = new Set();

  const mountCrisprLab = () => {
    if (mounted.has('crispr')) return;
    mounted.add('crispr');

    const runBaseEditor = (editor) => {
      const ctx = getContext();
      const target = getActiveCrisprTarget?.();
      const out = $('crispr-base-edit-out');
      if (!target || !ctx.codingDna) {
        if (out) out.textContent = 'Clique em "Buscar Sítios PAM" e selecione um alvo primeiro.';
        return;
      }
      const res = simulateBaseEditing(ctx.codingDna, target, editor);
      window.dispatchEvent(new CustomEvent('ps:crispr-editor-changed', { detail: { baseEditor: editor } }));
      if (out) out.textContent = res.summary;
      const applyBtn = $('crispr-base-apply-btn');
      if (applyBtn) {
        if (res.edits.length && onApplyEditedDna) {
          applyBtn.hidden = false;
          applyBtn.onclick = () => onApplyEditedDna(ctx.isCodingInput ? res.edited : convertCodingToTemplate(res.edited));
        } else {
          applyBtn.hidden = true;
          applyBtn.onclick = null;
        }
      }
    };
    $('crispr-cbe-btn')?.addEventListener('click', () => runBaseEditor('CBE'));
    $('crispr-abe-btn')?.addEventListener('click', () => runBaseEditor('ABE'));
    $('crispr-offtarget-btn')?.addEventListener('click', () => {
      const ctx = getContext();
      const target = getActiveCrisprTarget?.();
      const out = $('crispr-offtarget-out');
      if (!target || !ctx.codingDna || !out) return;
      const nuclease = target.nuclease || $('crispr-nuclease')?.value || 'cas9';
      const loci = [{ label: 'Locus ativo', seq: ctx.codingDna, isSelf: true }, ...HBB_PARALOG_LOCI];
      const hits = scanCrisprOffTargets(loci, target.protospacer, 4, { nuclease });
      out.textContent = hits.length
        ? hits.map((h, i) => `#${i + 1} [${h.locus}] (${h.strand}, PAM ${h.pam}): ${h.mismatches} mm (${h.seedMismatches} Seed) · CFD≈${h.riskPct}%`).join(' | ')
        : `Nenhum off-target com ≤4 mismatches detectado no locus ativo nem em HBD/HBG1 (${nuclease === 'cas12a' ? 'LbCas12a' : 'SpCas9'} ✓).`;
    });
    $('crispr-pe-btn')?.addEventListener('click', async () => {
      window.dispatchEvent(new CustomEvent('ps:crispr-editor-changed', { detail: { baseEditor: null } }));
      const ctx = getContext();
      const target = getActiveCrisprTarget?.();
      const out = $('crispr-base-edit-out');
      const sub = $('crispr-offtarget-out');
      if (!ctx.codingDna || !out) return;
      const { designPrimeEditingPegRna } = await import('./genomics_nextgen_engines.js');
      const cutPos = Number.isInteger(target?.cutPos) ? target.cutPos : (Number.isInteger(target?.cutIdx) ? target.cutIdx : null);
      const res = designPrimeEditingPegRna(ctx.codingDna, { cutIdx: cutPos, strand: target?.strand || '+' });
      if (!res.valid) { out.textContent = res.reason; return; }
      out.textContent = `Prime Editing PE2/PE3 · Score ${res.peScore}/100 · PBS (${res.pbsLen} nt, Tm ${res.tmPbs} °C): 5'-${res.pbs}-3' | RTT (${res.rttLen} nt): 5'-${res.rtt}-3'`;
      if (sub) sub.textContent = `pegRNA: ${res.pegRna} · ${res.recommendation}`;
    });
    $('crispr-mmej-btn')?.addEventListener('click', async () => {
      window.dispatchEvent(new CustomEvent('ps:crispr-editor-changed', { detail: { baseEditor: null } }));
      const ctx = getContext();
      const target = getActiveCrisprTarget?.();
      const out = $('crispr-base-edit-out');
      const sub = $('crispr-offtarget-out');
      if (!ctx.codingDna || !out) return;
      const { predictMmejDeletions } = await import('./genomics_nextgen_engines.js');
      const cutPos = Number.isInteger(target?.cutPos) ? target.cutPos : (Number.isInteger(target?.cutIdx) ? target.cutIdx : null);
      const res = predictMmejDeletions(ctx.codingDna, cutPos);
      if (!res.valid) { out.textContent = res.reason; return; }
      const top = res.topDeletions[0];
      out.textContent = `MMEJ (corte @${res.cutPos}) · ${res.totalPatterns} micro-homologias · Taxa frameshift (out-of-frame): ${res.outOfFramePct}%`;
      if (sub) sub.textContent = top
        ? `Principal deleção: −${top.delLen} nt via MH "${top.mh}" (${top.mhLen} nt · ${top.inFrame ? 'in-frame' : 'frameshift'} · score ${top.patternScore})`
        : 'Nenhuma micro-homologia flanqueante ≥2 nt encontrada.';
    });
  };

  const mountMendelLab = () => {
    if (mounted.has('mendel')) return;
    mounted.add('mendel');
    const renderEightClass = () => {
      const res = analyzeThreePointEightClasses({
        ABC: safeNumInput($('tp8-ABC'), 0, { min: 0 }), abc: safeNumInput($('tp8-abc'), 0, { min: 0 }),
        ABc: safeNumInput($('tp8-ABc'), 0, { min: 0 }), abC: safeNumInput($('tp8-abC'), 0, { min: 0 }),
        AbC: safeNumInput($('tp8-AbC'), 0, { min: 0 }), aBc: safeNumInput($('tp8-aBc'), 0, { min: 0 }),
        Abc: safeNumInput($('tp8-Abc'), 0, { min: 0 }), aBC: safeNumInput($('tp8-aBC'), 0, { min: 0 })
      });
      if ($('tp8-out')) {
        if (!res.valid) { $('tp8-out').textContent = res.reason; return; }
        const fmtCm = (v) => (Number.isFinite(v) ? String(v) : '∞ (r ≥ 0,5)');
        $('tp8-out').textContent =
          `Ordem deduzida: ${res.order} (gene central: ${res.midGene} · ${res.phase}) | Parentais: ${res.parentalPair} | DCO: ${res.dcoPair}\n` +
          `Distâncias: ${res.d1Cm} cM (Kosambi ${fmtCm(res.kosambi1Cm)} / Haldane ${fmtCm(res.haldane1Cm)}) & ${res.d2Cm} cM (Kosambi ${fmtCm(res.kosambi2Cm)} / Haldane ${fmtCm(res.haldane2Cm)}) | c = ${res.c} · I = ${res.I} | LOD₁ = ${res.lod1}, LOD₂ = ${res.lod2} (${res.significant ? 'Ligação Significativa Z ≥ 3 ✓' : 'Abaixo de Z = 3'})`;
      }
    };
    ['tp8-ABC', 'tp8-abc', 'tp8-ABc', 'tp8-abC', 'tp8-AbC', 'tp8-aBc', 'tp8-Abc', 'tp8-aBC'].forEach((id) => $(id)?.addEventListener('change', renderEightClass));
    renderEightClass();
  };

  const mountPopgenLab = () => {
    if (mounted.has('popgen')) return;
    mounted.add('popgen');
    const renderBulmer = () => {
      const sim = simulateBulmerEffect({
        vA: safeNumInput($('breed-va'), 40, { min: 0 }),
        vD: safeNumInput($('breed-vd'), 15, { min: 0 }),
        vE: safeNumInput($('breed-ve'), 45, { min: 0 }),
        intensityI: safeNumInput($('breed-bulmer-i'), 1.4, { min: 0.1, max: 2.8 }),
        generations: 10
      });
      renderBulmerSvg($('breed-bulmer-svg'), sim);
      if ($('breed-bulmer-out')) {
        $('breed-bulmer-out').textContent = `Efeito Bulmer (k=${sim.k}): h² cai de ${sim.h2Init} → ${sim.h2Final} (Vₐ −${sim.pctReduction}%) | Média G10: ${sim.meanBulmerFinal} vs ${sim.meanNaiveFinal} sem Bulmer.`;
      }
    };
    ['breed-va', 'breed-vd', 'breed-ve', 'breed-bulmer-i'].forEach((id) => $(id)?.addEventListener('change', renderBulmer));
    $('breed-bulmer-png-btn')?.addEventListener('click', () => exportSvgAsPng($('breed-bulmer-svg')?.querySelector('svg'), 'efeito-bulmer-proteinsynthesis.png'));
    renderBulmer();

    const renderLd = () => {
      const ld = computeLinkageDisequilibrium({
        fAB: safeNumInput($('ld-fab-up'), 0.4, { min: 0, max: 1 }),
        fAb: safeNumInput($('ld-fAb'), 0.1, { min: 0, max: 1 }),
        faB: safeNumInput($('ld-faB'), 0.1, { min: 0, max: 1 }),
        fab: safeNumInput($('ld-fab-lo'), 0.4, { min: 0, max: 1 }),
        r: safeNumInput($('ld-r'), 0.1, { min: 0, max: 0.5 }),
        N: safeNumInput($('ld-n'), 500, { min: 10 }),
        generations: 30
      });
      renderLdDecaySvg($('ld-svg-host'), ld);
      if ($('ld-out')) {
        const renormNote = ld.wasRenormalized ? ` · ⚠ Soma informada=${ld.rawSum} (renormalizado p/ 1,00)` : '';
        $('ld-out').textContent =
          `p(A)=${ld.pA} · p(B)=${ld.pB} | D = ${ld.D} (Dmax = ${ld.dMax}) | Lewontin D' = ${ld.dPrime} | r² = ${ld.r2} (GWAS) | χ²(2N=${ld.haplotypesN}) = ${ld.chi2} (${ld.significant ? 'LD Significativo p < 0,05 ✓' : 'Equilíbrio de Ligação NS'}) | t½ = ${Number.isFinite(ld.halfLife) ? `${ld.halfLife} ger.` : '∞'}${renormNote}`;
      }
    };
    $('ld-png-btn')?.addEventListener('click', () => exportSvgAsPng($('ld-svg-host')?.querySelector('svg'), 'desequilibrio-ligacao-ld-proteinsynthesis.png'));
    document.querySelectorAll('[data-ld-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const map = { strong: [0.40, 0.10, 0.10, 0.40, 0.10], eq: [0.25, 0.25, 0.25, 0.25, 0.10], max: [0.50, 0.00, 0.00, 0.50, 0.05] };
        const v = map[btn.dataset.ldPreset];
        if (!v) return;
        if ($('ld-fab-up')) $('ld-fab-up').value = v[0];
        if ($('ld-fAb')) $('ld-fAb').value = v[1];
        if ($('ld-faB')) $('ld-faB').value = v[2];
        if ($('ld-fab-lo')) $('ld-fab-lo').value = v[3];
        if ($('ld-r')) $('ld-r').value = v[4];
        renderLd();
      });
    });
    ['ld-fab-up', 'ld-fAb', 'ld-faB', 'ld-fab-lo', 'ld-r', 'ld-n'].forEach((id) => $(id)?.addEventListener('change', renderLd));
    renderLd();
  };

  const mountKaryoLab = () => {
    if (mounted.has('karyotype')) return;
    mounted.add('karyotype');
    const renderMolCyto = () => {
      const id = $('molcyto-select')?.value || 'digeorge';
      const data = analyzeMolecularCytogenetics(id);
      renderMolecularCytoSvg($('molcyto-svg-host'), data);
      if ($('molcyto-summary')) {
        $('molcyto-summary').textContent =
          `${data.name} (${data.locus} · ${data.sizeMb ? `${data.sizeMb} Mb` : 'Euploide'})\n` +
          `• Bandas G: ${data.gBandNote}\n• FISH: ${data.fishNote}\n• aCGH: ${data.acghNote}`;
      }
    };
    $('molcyto-select')?.addEventListener('change', renderMolCyto);
    $('molcyto-png-btn')?.addEventListener('click', () => exportSvgAsPng($('molcyto-svg-host')?.querySelector('svg'), 'citogenetica-molecular-fish-acgh.png'));
    renderMolCyto();
  };

  const mountPedigreeLab = () => {
    if (mounted.has('pedigree')) return;
    mounted.add('pedigree');
    initNsgcBuilder({ exportSvgAsPng, serializeStandaloneSvg, downloadBlob });
  };

  return {
    mountLab: (labId) => {
      if (labId === 'pedigree') mountPedigreeLab();
      else if (labId === 'crispr') mountCrisprLab();
      else if (labId === 'mendel') mountMendelLab();
      else if (labId === 'popgen') mountPopgenLab();
      else if (labId === 'karyotype') mountKaryoLab();
    }
  };
}
