/**
 * assets/js/beta/research_studio.js
 * Controladores e ilustrações SVG científicas da Rodada D2 (Pós-Graduação & Pesquisa):
 * - Designer de Primers (SantaLucia NN) + Gel de Agarose Virtual (Linear/Circular + PCR-RFLP)
 * - Eletroferograma Sanger 4-canais (WT / Heterozigoto pico duplo / Mut) + RT-qPCR (ΔΔCt)
 * - Classificador Clínico ACMG/AMP 2015
 * - Construtor Editável de Heredogramas NSGC
 * - Extensões in-place: Base Editing CBE/ABE + Off-Targets (CRISPR), 8 Classes + LOD (Ligação) e Efeito Bulmer (Melhoramento)
 */

import {
  safeNumInput,
  designPrimerPair,
  HBB_DIAGNOSTIC_RFLP,
  HBB_PARALOG_LOCI,
  GEL_ENZYMES,
  GEL_LADDERS,
  simulateVirtualDigest,
  computeGelMigration,
  simulateBaseEditing,
  scanCrisprOffTargets,
  analyzeThreePointEightClasses,
  simulateBulmerEffect,
  ACMG_CRITERIA,
  classifyAcmg2015,
  computeQpcrDdct,
  computeQpcrStandardCurve,
  computeMeltCurve,
  inferCustomPedigreePatterns,
  computePairwiseAlignment,
  analyzeMolecularCytogenetics,
  computeLinkageDisequilibrium
} from './research_engines.js';
import { convertCodingToTemplate } from './bio.js';
import { elSvg } from './core/svg_export.js';
import { hydrateIcons } from './icons.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

import {
  renderQpcrStandardCurveSvg,
  renderAgaroseGelSvg,
  computeSangerPhred,
  renderSangerSvg,
  renderQpcrMeltSvg,
  renderQpcrSvg,
  renderBulmerSvg,
  initNsgcBuilder
} from './research_svg_renderers.js';
import { $, csvSafeCell } from './core/dom_utils.js';

export {
  renderAgaroseGelSvg,
  computeSangerPhred,
  renderSangerSvg,
  renderQpcrMeltSvg,
  renderQpcrSvg,
  renderBulmerSvg
};

/* ═══════════════════════════════════════════════════════════════
 * 6. INICIALIZADOR MASTER DA RODADA D2
 * ═══════════════════════════════════════════════════════════════ */
export function initResearchStudio({
  getContext,
  getActiveCrisprTarget,
  onApplyEditedDna,
  exportSvgAsPng,
  serializeStandaloneSvg,
  downloadBlob
}) {
  const mounted = new Set();
  let renderPcrAndGelFn = null;
  let renderSangerFn = null;
  let applyAcmgExternalFn = null;

  const mountResearchLab = () => {
    if (mounted.has('research')) return;
    mounted.add('research');

    // Sub-abas do Laboratório Pesquisa & Pós
    let gelTopo3dCtrl = null;
    document.querySelectorAll('#research-mode-tabs [data-res-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.resTab;
        document.querySelectorAll('#research-mode-tabs [data-res-tab]').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        ['pcr', 'sanger', 'pairwise', 'acmg', 'synbio'].forEach((id) => {
          const p = $(`research-sub-${id}`);
          if (p) p.hidden = id !== tab;
        });
        if (tab !== 'pcr') gelTopo3dCtrl?.pause();
        if (tab !== 'synbio') window.dispatchEvent(new CustomEvent('ps:pause-res-gg-3d'));
      });
    });

    // 1. Designer de Primers (SantaLucia NN) + Gel de Agarose / PAGE Virtual (PCR-RFLP)
    const enzSel = $('gel-enzyme-select');
    const enz2Sel = $('gel-enzyme2-select');
    if (enzSel && !enzSel.options.length) {
      GEL_ENZYMES.forEach((e) => {
        const opt = document.createElement('option');
        opt.value = e.name;
        opt.textContent = `${e.name} (${e.site})`;
        enzSel.appendChild(opt);
        if (enz2Sel) {
          const opt2 = document.createElement('option');
          opt2.value = e.name;
          opt2.textContent = `${e.name} (${e.site})`;
          enz2Sel.appendChild(opt2);
        }
      });
    }

    let useHbbDiagnostic = false;
    $('gel-matrix-select')?.addEventListener('change', () => {
      const mat = $('gel-matrix-select')?.value;
      const pctEl = $('gel-pct-input');
      const ladEl = $('gel-ladder-select');
      if (mat === 'page') {
        if (pctEl && safeNumInput(pctEl, 2) < 5) pctEl.value = '10';
        if (ladEl && ladEl.value === '100bp') ladEl.value = 'page_ultralow';
      } else {
        if (pctEl && safeNumInput(pctEl, 10) > 4.5) pctEl.value = '2.0';
        if (ladEl && ladEl.value === 'page_ultralow') ladEl.value = '100bp';
      }
      userPickedGelMatrix = true;
      renderPcrAndGel();
    });

    let userPickedGelMatrix = false;
    let lastPrimerPair = null;
    let gelElapsedFrac = 1;
    let gelRulerRf = null;
    let gelLoop = null;
    let unbindGelRuler = null;
    const renderPcrAndGel = () => {
      const ctx = getContext();
      const curCoding = useHbbDiagnostic
        ? HBB_DIAGNOSTIC_RFLP.mut
        : (ctx.currentAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTG');
      const wtCoding = useHbbDiagnostic
        ? HBB_DIAGNOSTIC_RFLP.wt
        : (ctx.wildAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTG');
      const pLen = safeNumInput($('pcr-primer-len'), 18, { min: 12, max: 26 });
      const naMm = safeNumInput($('pcr-na-mm'), 50, { min: 5, max: 500 });
      const mgMm = safeNumInput($('pcr-mg-mm'), 1.5, { min: 0, max: 10 });
      const dntpMm = safeNumInput($('pcr-dntp-mm'), 0.8, { min: 0, max: 4 });
      const primerNm = safeNumInput($('pcr-primer-nm'), 250, { min: 25, max: 2000 });
      const taRaw = $('pcr-ta-override')?.value ?? '';
      const taOverride = taRaw !== '' ? safeNumInput(taRaw, null, { min: 30, max: 80 }) : null;
      const cycles = safeNumInput($('pcr-cycles'), 30, { min: 15, max: 45 });

      const pair = designPrimerPair(curCoding, { targetLen: pLen, naMm, mgMm, dntpMm, primerNm, taOverride, cycles });
      lastPrimerPair = pair;
      const out = $('pcr-primers-out');
      if (out) {
        if (!pair.valid) {
          out.textContent = '';
          const msgSpan = document.createElement('div');
          msgSpan.textContent = pair.reason;
          const actBtn = document.createElement('button');
          actBtn.type = 'button';
          actBtn.className = 'beta-btn-primary pcr-inline-action';
          actBtn.textContent = 'Carregar HBB Diagnóstico (294 pb) →';
          actBtn.addEventListener('click', () => $('pcr-load-hbb294-btn')?.click());
          out.append(msgSpan, actBtn);
        } else {
          const srcTag = useHbbDiagnostic ? `[${HBB_DIAGNOSTIC_RFLP.label}] ` : '';
          const taInfo = taOverride !== null ? `${pair.taUsed} °C manual (ótimo ${pair.taOpt} °C)` : `${pair.taOpt} °C`;
          out.textContent =
            `${srcTag}Amplicon: ${pair.ampliconBp} pb | Ta: ${taInfo} | ${pair.cycles} ciclos | ΔTm = ${pair.deltaTm} °C ([Na⁺]=${naMm} mM, [Mg²⁺]=${mgMm} mM, dNTP=${pair.dntpMm} mM, Primer=${pair.primerNm} nM)\n` +
            `${pair.qualityNote}\n` +
            `Fwd (5'→3', ${pair.fwd.len} nt): ${pair.fwd.seq} · Tm ${pair.fwd.tm} °C · GC ${pair.fwd.gcPct}% · Clamp ${pair.fwd.gcClamp ? '✓' : '—'}\n` +
            `Rev (5'→3', ${pair.rev.len} nt): ${pair.rev.seq} · Tm ${pair.rev.tm} °C · GC ${pair.rev.gcPct}% · Clamp ${pair.rev.gcClamp ? '✓' : '—'}`;
        }
      }

      const enzName = $('gel-enzyme-select')?.value || GEL_ENZYMES[0].name;
      const enz2Name = $('gel-enzyme2-select')?.value || 'none';
      const topo = $('gel-topology-select')?.value || 'linear';
      const digWt = simulateVirtualDigest(wtCoding, enzName, topo, enz2Name);
      const digCur = simulateVirtualDigest(curCoding, enzName, topo, enz2Name);
      const maxSampleBp = Math.max(...digWt.fragments, ...digCur.fragments, curCoding.length || 0);
      let matrix = $('gel-matrix-select')?.value || 'agarose';
      let gelPct = safeNumInput($('gel-pct-input'), matrix === 'page' ? 10 : 2.0, { min: 0.7, max: 15 });
      let ladderKey = $('gel-ladder-select')?.value || (matrix === 'page' ? 'page_ultralow' : '100bp');
      if (!userPickedGelMatrix) {
        if (maxSampleBp > 0 && maxSampleBp < 50) {
          matrix = 'page';
          gelPct = 12;
          ladderKey = 'page_ultralow';
          if ($('gel-matrix-select')) $('gel-matrix-select').value = 'page';
          if ($('gel-pct-input')) $('gel-pct-input').value = '12';
          if ($('gel-ladder-select')) $('gel-ladder-select').value = 'page_ultralow';
        } else if (useHbbDiagnostic && matrix === 'page') {
          matrix = 'agarose';
          gelPct = 2.0;
          ladderKey = '100bp';
          if ($('gel-matrix-select')) $('gel-matrix-select').value = 'agarose';
          if ($('gel-pct-input')) $('gel-pct-input').value = '2.0';
          if ($('gel-ladder-select')) $('gel-ladder-select').value = '100bp';
        }
      }
      const runMin = safeNumInput($('gel-runtime-min'), 45, { min: 15, max: 90 });
      const voltage = safeNumInput($('gel-voltage-range'), 100, { min: 60, max: 150 });
      if ($('gel-voltage-val')) $('gel-voltage-val').textContent = `${voltage} V`;
      const showHet = $('gel-het-lane') ? Boolean($('gel-het-lane').checked) : true;
      const hetFrags = [...new Set([...digWt.fragments, ...digCur.fragments])].sort((a, b) => b - a);
      const lanes = [
        { label: useHbbDiagnostic ? 'HbAA (WT)' : 'WT Dig.', frags: digWt.fragments, isSupercoiled: Boolean(digWt.isSupercoiled) },
        ...(showHet ? [{ label: useHbbDiagnostic ? 'HbAS (Het)' : 'Het WT/Mut', frags: hetFrags }] : []),
        { label: useHbbDiagnostic ? 'HbSS (Mut)' : 'Atual Dig.', frags: digCur.fragments, isSupercoiled: Boolean(digCur.isSupercoiled) },
        { label: topo === 'circular' ? 'Sem Corte (ccc)' : 'Sem Corte', frags: [curCoding.length], isSupercoiled: topo === 'circular' }
      ];
      const mig = renderAgaroseGelSvg($('gel-svg-host'), { lanes, matrix, gelPct, runMin, ladderKey, voltage, elapsedFrac: gelElapsedFrac, rulerRf: gelRulerRf });
      unbindGelRuler?.();
      unbindGelRuler = null;
      if (gelRulerRf !== null) {
        const svgEl = $('gel-svg-host')?.querySelector('svg');
        import('./core/explorable_runtime.js').then(({ makeSvgDraggable }) => {
          if (!svgEl || !svgEl.isConnected) return;
          unbindGelRuler = makeSvgDraggable(svgEl, '[data-gel-ruler]', {
            axis: 'y',
            min: 56,
            max: 208,
            step: 4,
            getCurrent: () => 48 + (gelRulerRf ?? 0.45) * 164,
            onDrag: (yPos) => {
              gelRulerRf = Math.max(0.05, Math.min(0.98, (yPos - 48) / 164));
              renderPcrAndGel();
            }
          });
        }).catch(() => {});
      }
      if ($('gel-summary-out')) {
        const alertTxt = mig?.alerts?.length ? `\n${mig.alerts.join(' · ')}` : '';
        const vTxt = voltage !== 100 ? ` · ${voltage} V` : '';
        $('gel-summary-out').textContent =
          `${digCur.enzyme} (${topo}) · ${mig?.ladderLabel || ''} · ${matrix === 'page' ? `PAGE ${gelPct}%` : `Agarose ${gelPct}%`} (${runMin} min${vTxt}): ` +
          `${useHbbDiagnostic ? 'HbAA' : 'WT'} → [${digWt.fragments.join(' + ')} pb] | ${useHbbDiagnostic ? 'HbSS' : 'Atual'} → [${digCur.fragments.join(' + ')} pb] · ${digCur.note || ''}${alertTxt}`;
      }
    };
    $('gel-voltage-range')?.addEventListener('input', renderPcrAndGel);
    $('gel-ruler-toggle')?.addEventListener('change', (e) => {
      gelRulerRf = e.target.checked ? 0.45 : null;
      renderPcrAndGel();
    });
    $('gel-play-btn')?.addEventListener('click', () => {
      import('./core/explorable_runtime.js').then(({ createSimLoop, prefersReducedMotion }) => {
        if (gelLoop?.isPlaying()) { gelLoop.pause(); return; }
        import('./audio_synth.js').then(({ playGelPulse }) => playGelPulse?.(safeNumInput($('gel-voltage-range'), 100))).catch(() => {});
        if (prefersReducedMotion()) { gelElapsedFrac = 1; renderPcrAndGel(); return; }
        gelElapsedFrac = 0.05;
        gelLoop?.destroy();
        gelLoop = createSimLoop({
          onStep: (dt) => {
            const v = safeNumInput($('gel-voltage-range'), 100, { min: 60, max: 150 });
            gelElapsedFrac = Math.min(1, gelElapsedFrac + dt * 0.42 * (v / 100));
            renderPcrAndGel();
            return gelElapsedFrac < 1;
          }
        });
        gelLoop.play();
      }).catch(() => {});
    });
    renderPcrAndGelFn = () => {
      useHbbDiagnostic = false;
      $('pcr-load-hbb294-btn')?.classList.remove('active');
      renderPcrAndGel();
    };
    [
      'pcr-primer-len', 'pcr-na-mm', 'pcr-mg-mm', 'pcr-dntp-mm', 'pcr-primer-nm', 'pcr-ta-override', 'pcr-cycles',
      'gel-enzyme-select', 'gel-enzyme2-select', 'gel-topology-select', 'gel-pct-input', 'gel-ladder-select', 'gel-runtime-min', 'gel-het-lane'
    ].forEach(id => $(id)?.addEventListener('change', renderPcrAndGel));
    // Preview 3D opcional da topologia de plasmídeo (cccDNA / Nicked / Linear) preservando o Gel 2D + régua Rf (E7)
    const getGelTopoPayload = (overrideTopo = null) => {
      const raw = overrideTopo || $('gel-topology-select')?.value || 'linear';
      return { mode: 'topology', topology: raw === 'circular' ? 'supercoiled' : raw };
    };
    const gelTopoSel = $('gel-topology-select');
    if (gelTopoSel && !$('gel-topo-3d-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'gel-topo-3d-btn';
      btn.className = 'beta-btn-mini prot-view-3d-btn';
      btn.setAttribute('aria-pressed', 'false');
      btn.title = 'Visualizar topologia do plasmídeo (cccDNA / relaxado / linear) em 3D';
      btn.innerHTML = '<i class="fas fa-cubes" aria-hidden="true"></i> <span>Topologia 3D</span>';
      hydrateIcons(btn);
      gelTopoSel.insertAdjacentElement('afterend', btn);
      const stg = document.createElement('div');
      stg.id = 'gel-topo-stage-3d';
      stg.className = 'three-stage-host is-compact u-mt-8 u-mb-8';
      stg.hidden = true;
      $('gel-svg-host')?.insertAdjacentElement('afterend', stg);
      btn.addEventListener('click', async () => {
        if (!gelTopo3dCtrl) {
          const [{ createToggleable3dController }, { createMolMaterialBank }, { buildPlasmid3dScene, getPlasmid3dTopologyKey, updatePlasmid3dFrame }] = await Promise.all([
            import('./three/mol_stage_3d.js'),
            import('./three/mol_materials_3d.js'),
            import('./three/scene_plasmid_3d.js')
          ]);
          gelTopo3dCtrl = createToggleable3dController({
            viewBtn: btn,
            stage3dEl: stg,
            hideEl: null,
            syncGlobal: false,
            singleToggle: true,
            preserveBtnText: true,
            btnText3d: 'Topologia 3D',
            btnText2d: 'Ocultar 3D',
            prefix: 'gel-topo-3d',
            ariaLabel: 'Topologia de Plasmídeo 3D interativa (cccDNA / Nicked / Linear)',
            buildScene: buildPlasmid3dScene,
            getTopologyKey: getPlasmid3dTopologyKey,
            onFrame: updatePlasmid3dFrame,
            onFocusPresetCustom: (preset) => {
              if (preset?.plasmidTopo) {
                gelTopo3dCtrl?.render(getGelTopoPayload(preset.plasmidTopo), { fit: 'always' });
                return true;
              }
              return false;
            },
            createMatBank: createMolMaterialBank
          });
        }
        gelTopo3dCtrl.toggle(getGelTopoPayload());
      });
      gelTopoSel.addEventListener('change', () => {
        if (gelTopo3dCtrl?.getMode() === '3d') gelTopo3dCtrl.render(getGelTopoPayload());
      });
    }
    $('pcr-load-hbb294-btn')?.addEventListener('click', () => {
      useHbbDiagnostic = !useHbbDiagnostic;
      $('pcr-load-hbb294-btn')?.classList.toggle('active', useHbbDiagnostic);
      if (useHbbDiagnostic && $('gel-enzyme-select')) $('gel-enzyme-select').value = 'DdeI (HbS RFLP)';
      renderPcrAndGel();
    });
    $('pcr-run-btn')?.addEventListener('click', () => { renderPcrAndGel(); document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'research_diag' } })); });
    $('gel-png-btn')?.addEventListener('click', () => exportSvgAsPng($('gel-svg-host')?.querySelector('svg'), 'gel-agarose-rflp.png'));
    $('pcr-copy-btn')?.addEventListener('click', async () => {
      const txt = [$('pcr-primers-out')?.textContent?.trim(), $('gel-summary-out')?.textContent?.trim()].filter(Boolean).join('\n\n');
      if (!txt) return;
      try {
        await navigator.clipboard.writeText(txt);
        const b = $('pcr-copy-btn');
        if (b) { const prev = b.textContent; b.textContent = '✓ Copiado'; setTimeout(() => { b.textContent = prev; }, 1400); }
      } catch { /* noop */ }
    });
    $('pcr-export-csv-btn')?.addEventListener('click', () => {
      if (!lastPrimerPair?.valid) return;
      const rows = [
        ['Primer', 'Sequencia_5_3', 'Comprimento_nt', 'GC_pct', 'Tm_C', 'GC_Clamp', 'Amplicon_pb', 'Ta_C'],
        ['Forward', lastPrimerPair.fwd.seq, lastPrimerPair.fwd.len, lastPrimerPair.fwd.gcPct, lastPrimerPair.fwd.tm, lastPrimerPair.fwd.gcClamp ? 'Sim' : 'Nao', lastPrimerPair.ampliconBp, lastPrimerPair.taUsed],
        ['Reverse', lastPrimerPair.rev.seq, lastPrimerPair.rev.len, lastPrimerPair.rev.gcPct, lastPrimerPair.rev.tm, lastPrimerPair.rev.gcClamp ? 'Sim' : 'Nao', lastPrimerPair.ampliconBp, lastPrimerPair.taUsed]
      ];
      const csv = '\uFEFF' + rows.map(r => r.map(csvSafeCell).join(',')).join('\r\n') + '\r\n';
      downloadBlob?.(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'primers-pcr-proteinsynthesis.csv');
    });
    renderPcrAndGel();

    // 2. Sanger 4-canais (Phred Q-score separado · Scroll horizontal · Zoom px/pb) + RT-qPCR
    let sangerZoom = safeNumInput($('sanger-zoom-slider'), 26, { min: 12, max: 48 });
    let sangerMeta = { n: 24, pxPerBase: 26, padL: 36, variantPos: -1, indelPos: -1 };
    const updateSangerRangeReadout = () => {
      const host = $('sanger-svg-host');
      const readoutEl = $('sanger-range-readout');
      const zoomValEl = $('sanger-zoom-val');
      const sliderEl = $('sanger-zoom-slider');
      if (zoomValEl) zoomValEl.textContent = `${sangerZoom} px/pb`;
      if (sliderEl && Number(sliderEl.value) !== sangerZoom) sliderEl.value = String(sangerZoom);
      if (!readoutEl) return;
      const { n, pxPerBase, padL, variantPos, indelPos, truncated, syntheticIndel } = sangerMeta;
      if (!host || n <= 0) {
        readoutEl.textContent = '0 / 0 pb';
        return;
      }
      const viewW = host.clientWidth || (n * pxPerBase);
      const firstBase = Math.max(1, Math.min(n, Math.floor((host.scrollLeft - padL) / pxPerBase) + 1));
      const lastBase = Math.max(firstBase, Math.min(n, Math.ceil((host.scrollLeft + viewW - padL) / pxPerBase)));
      const varTag = indelPos >= 0
        ? ` · Indel @${indelPos + 1}${syntheticIndel ? ' (simulado −1 pb)' : ''}`
        : (variantPos >= 0 ? ` · Het @${variantPos + 1}` : '');
      const truncTag = truncated ? ' · ⚠ truncado em 300 pb' : '';
      readoutEl.textContent = `${firstBase}–${lastBase} / ${n} pb${varTag}${truncTag}`;
    };

    const renderSanger = ({ preserveCenter = false, prevZoom = sangerZoom } = {}) => {
      const ctx = getContext();
      const curCoding = ctx.currentAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGTGGAG';
      const wtCoding = ctx.wildAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGAGGAG';
      const zyg = $('sanger-zygosity')?.value || 'het';
      const showPhred = $('sanger-phred-toggle') ? Boolean($('sanger-phred-toggle').checked) : true;
      const host = $('sanger-svg-host');
      const centerBase = (preserveCenter && host && prevZoom > 0)
        ? (host.scrollLeft + host.clientWidth * 0.5 - (sangerMeta.padL || 36)) / prevZoom
        : null;
      sangerMeta = renderSangerSvg(host, wtCoding, curCoding, zyg, { showPhred, pxPerBase: sangerZoom });
      if (centerBase !== null && host) {
        const nextLeft = (sangerMeta.padL || 36) + centerBase * sangerZoom - host.clientWidth * 0.5;
        host.scrollLeft = Math.max(0, nextLeft);
      }
      updateSangerRangeReadout();
    };
    const setSangerZoom = (nextPx) => {
      const prev = sangerZoom;
      const clamped = Math.max(12, Math.min(48, Math.round(nextPx / 2) * 2));
      if (clamped === prev) {
        updateSangerRangeReadout();
        return;
      }
      sangerZoom = clamped;
      renderSanger({ preserveCenter: true, prevZoom: prev });
    };
    renderSangerFn = () => renderSanger({ preserveCenter: false });
    $('sanger-zygosity')?.addEventListener('change', () => { renderSanger({ preserveCenter: false }); document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'research_diag' } })); });
    $('sanger-phred-toggle')?.addEventListener('change', () => renderSanger({ preserveCenter: true }));
    $('sanger-zoom-slider')?.addEventListener('input', (e) => setSangerZoom(Number(e.target.value)));
    $('sanger-zoom-in')?.addEventListener('click', () => setSangerZoom(sangerZoom + 4));
    $('sanger-zoom-out')?.addEventListener('click', () => setSangerZoom(sangerZoom - 4));
    $('sanger-zoom-fit')?.addEventListener('click', () => {
      const host = $('sanger-svg-host');
      const n = Math.max(1, sangerMeta.n || 24);
      const fitPx = host && host.clientWidth > 80
        ? Math.max(12, Math.min(48, Math.floor((host.clientWidth - 68) / n)))
        : 24;
      sangerZoom = fitPx;
      renderSanger({ preserveCenter: false });
      if (host) host.scrollLeft = 0;
      updateSangerRangeReadout();
    });
    $('sanger-svg-host')?.addEventListener('scroll', updateSangerRangeReadout, { passive: true });
    document.querySelector('#research-mode-tabs [data-res-tab="sanger"]')?.addEventListener('click', () => {
      requestAnimationFrame(updateSangerRangeReadout);
    });
    window.addEventListener('resize', updateSangerRangeReadout);
    $('sanger-svg-host')?.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setSangerZoom(sangerZoom + (e.deltaY < 0 ? 4 : -4));
      }
    }, { passive: false });
    $('sanger-png-btn')?.addEventListener('click', () => exportSvgAsPng($('sanger-svg-host')?.querySelector('svg'), 'eletroferograma-sanger.png'));
    renderSanger();

    let qpcrView = 'amp';
    let qpcrScale = 'linear';
    let qpcrThresholdFrac = 0.15;
    const syncQpcrKpisAndOut = (effParams) => {
      const res = computeQpcrDdct(effParams);
      const noiseSd = $('qpcr-noise-toggle')?.checked ? 0.35 : 0;
      const stdT = computeQpcrStandardCurve(res.effTarget, { noiseSd });
      const stdR = computeQpcrStandardCurve(res.effRef, { noiseSd });
      const kpiBar = $('qpcr-kpi-bar');
      if (kpiBar) {
        kpiBar.textContent = '';
        const fcVal = res.foldChange !== undefined ? `${res.foldChange}×` : `${Math.pow(2, -Number(res.ddCt || 0)).toFixed(2)}×`;
        const miqeOk = res.effTarget >= 90 && res.effTarget <= 110 && res.effRef >= 90 && res.effRef <= 110;
        [
          ['ΔΔCt', String(res.ddCt)],
          ['Fold Change', fcVal],
          ['Regulação', res.direction || '—'],
          ['MIQE (90–110%)', miqeOk ? '✓ Aprovado' : '⚠ Ajustar E%']
        ].forEach(([k, v]) => {
          const chip = document.createElement('div');
          chip.className = 'qpcr-kpi-chip';
          const sp = document.createElement('span');
          sp.textContent = k;
          const st = document.createElement('strong');
          st.className = 'mono';
          st.textContent = v;
          chip.append(sp, st);
          kpiBar.appendChild(chip);
        });
      }
      if ($('qpcr-out')) {
        const thNote = Math.abs(qpcrThresholdFrac - 0.15) > 0.01 ? ` · Threshold=${Math.round(qpcrThresholdFrac * 100)}%` : '';
        $('qpcr-out').textContent =
          `${res.method} · ΔCt(Ctrl)=${res.dCtCtrl} | ΔCt(Trat)=${res.dCtTreat} | ΔΔCt=${res.ddCt} | E_alvo=${res.effTarget}% (Slope=${stdT.slope}, R²=${stdT.r2}) · E_ref=${res.effRef}% (Slope=${stdR.slope})${thNote} → ${res.direction} · ${res.miqeNote}`;
      }
      return { res, stdT };
    };
    const renderQpcr = () => {
      const params = {
        ctTargetCtrl: safeNumInput($('qpcr-t-ctrl'), 24.0, { min: 1, max: 45 }),
        ctRefCtrl: safeNumInput($('qpcr-r-ctrl'), 18.5, { min: 1, max: 45 }),
        ctTargetTreat: safeNumInput($('qpcr-t-treat'), 21.0, { min: 1, max: 45 }),
        ctRefTreat: safeNumInput($('qpcr-r-treat'), 18.6, { min: 1, max: 45 }),
        effTargetPct: safeNumInput($('qpcr-eff'), 100, { min: 70, max: 125 }),
        effRefPct: safeNumInput($('qpcr-eff-ref'), 100, { min: 70, max: 125 })
      };
      const { res, stdT } = syncQpcrKpisAndOut(params);
      if (qpcrView === 'melt') {
        const hasDimer = Boolean($('qpcr-dimer-toggle')?.checked);
        const ampSeq = (getContext()?.codingDna || '').replace(/[^ATCG]/gi, '');
        const gcFrac = ampSeq.length >= 15 ? (ampSeq.match(/[GC]/gi)?.length || 0) / ampSeq.length : null;
        const derivedTm = gcFrac !== null
          ? Number(Math.max(72, Math.min(92, 64.9 + 41 * gcFrac - 500 / Math.max(20, ampSeq.length))).toFixed(1))
          : 82.5;
        renderQpcrMeltSvg($('qpcr-svg-host'), computeMeltCurve({ tmAmplicon: derivedTm, hasPrimerDimer: hasDimer }));
      } else if (qpcrView === 'std') {
        renderQpcrStandardCurveSvg($('qpcr-svg-host'), stdT);
      } else {
        renderQpcrSvg($('qpcr-svg-host'), {
          ...params,
          effTarget: res.effTarget,
          effRef: res.effRef,
          scaleMode: qpcrScale,
          threshold: qpcrThresholdFrac,
          onThresholdChange: (nextFrac, shiftedCts) => {
            qpcrThresholdFrac = nextFrac;
            syncQpcrKpisAndOut({ ...params, ...shiftedCts });
          }
        });
      }
    };
    $('qpcr-png-btn')?.addEventListener('click', () => exportSvgAsPng($('qpcr-svg-host')?.querySelector('svg'), `rt-qpcr-${qpcrView}-proteinsynthesis.png`));
    document.querySelectorAll('#qpcr-view-tabs [data-qpcr-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        qpcrView = btn.dataset.qpcrView || 'amp';
        document.querySelectorAll('#qpcr-view-tabs [data-qpcr-view]').forEach(b => b.classList.toggle('active', b === btn));
        renderQpcr();
      });
    });
    document.querySelectorAll('#qpcr-scale-tabs [data-qpcr-scale]').forEach((btn) => {
      btn.addEventListener('click', () => {
        qpcrScale = btn.dataset.qpcrScale === 'log' ? 'log' : 'linear';
        document.querySelectorAll('#qpcr-scale-tabs [data-qpcr-scale]').forEach(b => {
          const on = b === btn;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        renderQpcr();
      });
    });
    ['qpcr-t-ctrl', 'qpcr-r-ctrl', 'qpcr-t-treat', 'qpcr-r-treat', 'qpcr-eff', 'qpcr-eff-ref', 'qpcr-dimer-toggle', 'qpcr-noise-toggle'].forEach(id => $(id)?.addEventListener('change', () => {
      renderQpcr();
      document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'research_diag' } }));
    }));
    renderQpcr();

    // 3. Classificador Clínico ACMG / AMP 2015 + Barra Bayesiana Tavtigian + Presets
    const acmgGrid = $('acmg-criteria-grid');
    const ACMG_PRESETS = {
      hbs: ['PS3', 'PS4', 'PM1', 'PM3', 'PP3', 'PP4'],
      brca1: ['PVS1', 'PM2', 'PP1', 'PP4'],
      tp53: ['PM1', 'PM2', 'PP3'],
      benign: ['BA1', 'BS2', 'BP4']
    };
    const acmgSelected = new Set(ACMG_PRESETS.hbs);
    const syncAcmgCheckboxes = () => {
      acmgGrid?.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.checked = acmgSelected.has(cb.value);
      });
    };
    const renderAcmgResult = () => {
      const res = classifyAcmg2015([...acmgSelected]);
      const badge = $('acmg-tier-badge');
      if (badge) {
        badge.textContent = `${res.tier} · ${res.label}`;
        badge.className = `mutation-badge${res.tone === 'danger' ? ' is-mut' : ''}`;
      }
      if ($('acmg-rule-out')) $('acmg-rule-out').textContent = res.rule;
      const bar = $('acmg-bayes-bar');
      if (bar) {
        bar.textContent = '';
        const top = document.createElement('div');
        top.className = 'acmg-bayes-meta';
        const lbl = document.createElement('strong');
        lbl.className = 'mono';
        lbl.textContent = `Probabilidade Posterior Bayesiana (Tavtigian): ${res.posteriorPct}% (${res.bayesPoints} pts)`;
        const tierTxt = document.createElement('span');
        tierTxt.className = 'mono';
        const bayesTier = res.posteriorPct >= 99 ? 'P' : (res.posteriorPct >= 90 ? 'LP' : (res.posteriorPct > 10 ? 'VUS' : (res.posteriorPct >= 0.1 ? 'LB' : 'B')));
        const divNote = bayesTier !== res.tier ? ` (Richards 2015: ${res.tier})` : '';
        tierTxt.textContent = (res.posteriorPct >= 99 ? 'Classe 5 (≥99%)' : (res.posteriorPct >= 90 ? 'Classe 4 (90–98,9%)' : (res.posteriorPct > 10 ? 'VUS (10–89,9%)' : (res.posteriorPct >= 0.1 ? 'Classe 2 · LB (0,1–10%)' : 'Classe 1 · Benigna (<0,1%)')))) + divNote;
        top.append(lbl, tierTxt);

        const track = document.createElement('div');
        track.className = 'acmg-bayes-track';
        const marker = document.createElement('div');
        marker.className = 'acmg-bayes-marker';
        marker.style.left = `${Math.max(1, Math.min(99, res.posteriorPct))}%`;
        track.appendChild(marker);

        const ticks = document.createElement('div');
        ticks.className = 'acmg-bayes-meta mono';
        ['0% Benigna', '10% VUS', '90% LP', '99–100% Patogênica'].forEach((t) => {
          const sp = document.createElement('span');
          sp.textContent = t;
          ticks.appendChild(sp);
        });
        bar.append(top, track, ticks);
      }
    };
    if (acmgGrid) {
      acmgGrid.textContent = '';
      ACMG_CRITERIA.forEach((c) => {
        const lbl = document.createElement('label');
        lbl.className = 'acmg-chip';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = c.code;
        cb.checked = acmgSelected.has(c.code);
        cb.addEventListener('change', () => {
          if (cb.checked) acmgSelected.add(c.code);
          else acmgSelected.delete(c.code);
          document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach(b => b.classList.remove('active'));
          renderAcmgResult();
          document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'research_diag' } }));
        });
        const codeEl = document.createElement('strong');
        codeEl.className = 'mono';
        codeEl.textContent = c.code;
        const txt = document.createElement('span');
        txt.textContent = c.label;
        lbl.append(cb, codeEl, txt);
        acmgGrid.appendChild(lbl);
      });
      renderAcmgResult();
    }
    document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const list = ACMG_PRESETS[btn.dataset.acmgPreset];
        if (!list) return;
        document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'research_diag' } }));
        acmgSelected.clear();
        list.forEach(c => acmgSelected.add(c));
        document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach(b => b.classList.toggle('active', b === btn));
        syncAcmgCheckboxes();
        renderAcmgResult();
      });
    });
    $('acmg-clear-btn')?.addEventListener('click', () => {
      acmgSelected.clear();
      document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach(b => b.classList.remove('active'));
      syncAcmgCheckboxes();
      renderAcmgResult();
    });
    $('acmg-export-md-btn')?.addEventListener('click', () => {
      const codes = [...acmgSelected];
      const res = classifyAcmg2015(codes);
      const md = [
        '# Relatório de Classificação ACMG/AMP 2015 — ProteinSynthesis 3.0',
        '',
        `- **Classificação:** ${res.tier} — ${res.label}`,
        `- **Critérios selecionados (${codes.length}):** ${codes.length ? codes.join(', ') : 'Nenhum'}`,
        `- **Probabilidade Posterior Bayesiana (Tavtigian):** ${res.posteriorPct}% (${res.bayesPoints} pts)`,
        `- **Justificativa / Regra:** ${res.rule}`,
        ''
      ].join('\n');
      downloadBlob?.(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'relatorio-acmg2015-proteinsynthesis.md');
    });
    applyAcmgExternalFn = (presetOrCodes) => {
      acmgSelected.clear();
      if (typeof presetOrCodes === 'string' && ACMG_PRESETS[presetOrCodes]) {
        ACMG_PRESETS[presetOrCodes].forEach(c => acmgSelected.add(c));
        document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach(b => b.classList.toggle('active', b.dataset.acmgPreset === presetOrCodes));
      } else if (Array.isArray(presetOrCodes)) {
        presetOrCodes.forEach(c => acmgSelected.add(c));
        document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach(b => b.classList.remove('active'));
      }
      syncAcmgCheckboxes();
      renderAcmgResult();
    };

    // Sub-aba Pairwise (aba NSGC agora vive em Heredogramas & Bayes)

    // 8. Rodada F (5C): Alinhamento Pairwise Livre (DNA / Proteína)
    const PW_PRESETS = {
      hbs: {
        mode: 'dna',
        a: 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCC',
        b: 'ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCC'
      },
      cftr: {
        mode: 'dna',
        a: 'ATCATCTTTGGTGTTTCCTATGATGAATATAGA',
        b: 'ATCATCGGTGTTTCCTATGATGAATATAGA'
      },
      prot: {
        mode: 'protein',
        algorithm: 'global',
        a: 'MVHLTPEEKSAVTALWGKVNVDEVGGEALGR',
        b: 'MVHLTPVEKSAVTALWGKVNVDELGGEALGR'
      },
      sw_motif: {
        mode: 'protein',
        algorithm: 'local',
        a: 'WWWWWDDDDDMVHLTPEEKSAVTALWGKVNVDWWWWW',
        b: 'PPPPPMVHLTPDEKSAVTALWGKVNVEPPPPP'
      }
    };
    let lastPairwiseRes = null;
    const renderPairwise = () => {
      const mode = $('pw-mode-select')?.value || 'dna';
      const algorithm = $('pw-algo-select')?.value || 'global';
      if ($('pw-run-btn')) $('pw-run-btn').textContent = algorithm === 'local' ? 'Executar Alinhamento Local (SW)' : 'Executar Alinhamento Global';
      const gapOpen = safeNumInput($('pw-gap-open'), mode === 'protein' ? 10 : 5, { min: 1, max: 30 });
      const gapExtend = safeNumInput($('pw-gap-extend'), 1, { min: 0, max: 10 });
      const seqA = $('pw-seq-a')?.value || '';
      const seqB = $('pw-seq-b')?.value || '';
      const res = computePairwiseAlignment(seqA, seqB, { mode, algorithm, gapOpen, gapExtend });
      lastPairwiseRes = res.valid ? res : null;
      const badge = $('pw-stats-badge');
      const view = $('pw-aln-view');
      if (!view) return;
      if (!res.valid) {
        if (badge) badge.textContent = 'Aguardando sequências';
        view.textContent = res.reason;
        return;
      }
      if (badge) {
        const simExtra = mode === 'protein' ? ` · Positivos ${res.similarityPct}%` : '';
        const locExtra = res.algorithm === 'local' ? ` · SW A[${res.startA}..${res.endA}]×B[${res.startB}..${res.endB}]` : '';
        const truncExtra = res.truncated ? ` · ⚠ Truncado em ${res.maxLen} chars (orig A:${res.origLenA}/B:${res.origLenB})` : '';
        badge.textContent = `${res.algorithm === 'local' ? 'Smith-Waterman' : 'NW-Gotoh'} (${res.matrixLabel}) · Score ${res.score} · Identidade ${res.identityPct}%${simExtra}${locExtra} · Gaps ${res.gaps}${truncExtra}`;
      }
      view.textContent = '';
      if (res.length === 0) {
        view.textContent = 'Nenhum alinhamento local positivo (Score = 0) encontrado entre as sequências com esta matriz/penalidades.';
        return;
      }
      const chunk = 52;
      let curA = res.algorithm === 'local' ? Math.max(1, res.startA || 1) : 1;
      let curB = res.algorithm === 'local' ? Math.max(1, res.startB || 1) : 1;
      for (let s = 0; s < res.length; s += chunk) {
        const block = document.createElement('div');
        block.className = 'pw-block';
        const subA = res.alignedA.slice(s, s + chunk);
        const subM = res.midline.slice(s, s + chunk);
        const subB = res.alignedB.slice(s, s + chunk);
        const advA = subA.replace(/-/g, '').length;
        const advB = subB.replace(/-/g, '').length;
        const lblA = advA > 0 ? curA : Math.max(1, curA - 1);
        const lblB = advB > 0 ? curB : Math.max(1, curB - 1);

        const makeRow = (lbl, str, refMid) => {
          const row = document.createElement('div');
          row.className = 'pw-row';
          const tag = document.createElement('span');
          tag.className = 'pw-lbl';
          tag.textContent = lbl;
          row.appendChild(tag);
          for (let i = 0; i < str.length; i++) {
            const ch = document.createElement('span');
            const mCh = refMid[i];
            ch.className = mCh === '|' ? 'pw-ch is-match' : (mCh === ':' ? 'pw-ch is-cons' : (str[i] === '-' ? 'pw-ch is-gap' : 'pw-ch is-diff'));
            ch.textContent = str[i];
            row.appendChild(ch);
          }
          return row;
        };
        const midRow = document.createElement('div');
        midRow.className = 'pw-row pw-mid';
        midRow.textContent = `      ${subM}`;
        block.append(
          makeRow(`A ${String(lblA).padStart(3, ' ')} `, subA, subM),
          midRow,
          makeRow(`B ${String(lblB).padStart(3, ' ')} `, subB, subM)
        );
        view.appendChild(block);
        curA += advA;
        curB += advB;
      }
    };
    document.querySelectorAll('[data-pw-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PW_PRESETS[btn.dataset.pwPreset];
        if (!p) return;
        if ($('pw-mode-select')) $('pw-mode-select').value = p.mode;
        if ($('pw-gap-open')) $('pw-gap-open').value = p.mode === 'protein' ? '10' : '5';
        if ($('pw-algo-select') && p.algorithm) $('pw-algo-select').value = p.algorithm;
        if ($('pw-seq-a')) $('pw-seq-a').value = p.a;
        if ($('pw-seq-b')) $('pw-seq-b').value = p.b;
        renderPairwise();
      });
    });
    $('pw-load-bench-btn')?.addEventListener('click', () => {
      const ctx = getContext();
      const mode = $('pw-mode-select')?.value || 'dna';
      if (mode === 'protein') {
        const protCur = (ctx.currentAnalysis?.protein || []).map(p => p.aa).join('');
        const protWt = (ctx.wildAnalysis?.protein || []).map(p => p.aa).join('');
        if (protWt && $('pw-seq-a')) $('pw-seq-a').value = protWt;
        if (protCur && $('pw-seq-b')) $('pw-seq-b').value = protCur;
      } else {
        const wt = ctx.wildAnalysis?.complementDna || ctx.codingDna;
        const cur = ctx.currentAnalysis?.complementDna || ctx.codingDna;
        if (wt && $('pw-seq-a')) $('pw-seq-a').value = wt;
        if (cur && $('pw-seq-b')) $('pw-seq-b').value = cur;
      }
      renderPairwise();
    });
    $('pw-export-fasta-btn')?.addEventListener('click', () => {
      if (!lastPairwiseRes?.valid) return;
      const fasta = `>Seq_A_${lastPairwiseRes.mode}\n${lastPairwiseRes.alignedA}\n>Seq_B_${lastPairwiseRes.mode}\n${lastPairwiseRes.alignedB}\n`;
      downloadBlob?.(new Blob([fasta], { type: 'text/plain;charset=utf-8' }), 'alinhamento-pairwise-proteinsynthesis.fasta');
    });
    $('pw-run-btn')?.addEventListener('click', () => { renderPairwise(); document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'research_diag' } })); });
    $('pw-mode-select')?.addEventListener('change', () => {
      const m = $('pw-mode-select')?.value;
      if ($('pw-gap-open')) $('pw-gap-open').value = m === 'protein' ? '10' : '5';
      renderPairwise();
    });
    ['pw-algo-select', 'pw-gap-open', 'pw-gap-extend'].forEach(id => $(id)?.addEventListener('change', renderPairwise));
    renderPairwise();
  };

  return {
    mountLab: (labId) => { if (labId === 'research') mountResearchLab(); },
    refreshPcrAndSanger: () => {
      if (!mounted.has('research')) return;
      renderPcrAndGelFn?.();
      renderSangerFn?.();
    },
    openAcmgWithPreset: (presetOrCodes) => {
      if (!mounted.has('research')) mountResearchLab();
      document.querySelector('#research-mode-tabs [data-res-tab="acmg"]')?.click();
      applyAcmgExternalFn?.(presetOrCodes);
    }
  };
}
