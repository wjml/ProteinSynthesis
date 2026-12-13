/**
 * assets/js/beta/protein_structure_studio.js
 * Estúdio Interativo 3D Esquematizado dos 4 Níveis Estruturais Polipeptídicos:
 * - Morphing geométrico contínuo dos mesmos resíduos (1ª linear → 2ª hélice 3D → 3ª glóbulo 3D → 4ª oligômero)
 * - 1ª Primária (plano amida isométrico 3D trans ω≈180°, φ/ψ e sequência N→C)
 * - 2ª Secundária (α-hélice ribbon 3D z-ordered, folha-β pregueada antiparalela/paralela, Chou-Fasman & Ramachandran)
 * - 3ª Terciária (glóbulo volumétrico 3D, agitação térmica Browniana >42 °C e renaturação animada de Anfinsen)
 * - 4ª Quaternária (Colágeno em trança 3D z-ordered, Insulina A+B e Hemoglobina HbA/HbS β₁→β₂ com Mini-Inset Hemácia)
 */

import { hydrateIcons } from './icons.js';
import { bindTtsButton, cancelAllTts, bindAccessibleTablist } from './a11y_tts.js';
import {
  resolveStructureModel,
  predictSecondaryStructure,
  analyzeTertiaryForces
} from './protein_structure_engine.js';
import { PROT_CHECKPOINTS, getCheckpointsForLayer } from './dogma_engine.js';
import {
  build3dDefs,
  classSphereFill,
  catmullRomPath,
  emit3dSphere
} from './svg_3d_defs.js';
import { createStudioTransport } from './studio_transport.js';
import { getPref } from './store.js';
import { createSvgScenePool, createMemoCache } from './svg_scene_pool.js';

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
}

function classColor(type = '') {
  if (type.includes('Apolar')) return 'var(--base-t)';
  if (type.includes('Polar')) return 'var(--chem-polar)';
  if (type.includes('Ácido')) return 'var(--base-g)';
  if (type.includes('Básico')) return 'var(--base-a)';
  return 'var(--accent)';
}

function chemInk(type = '') {
  if (type.includes('Apolar')) return 'var(--on-chem-apolar)';
  if (type.includes('Polar')) return 'var(--on-chem-polar)';
  if (type.includes('Ácido')) return 'var(--on-chem-acid)';
  if (type.includes('Básico')) return 'var(--on-chem-basic)';
  return 'var(--on-accent)';
}

function upperKeepGreek(str = '') {
  return String(str || '').replace(/[a-zà-ü]/g, ch => ch.toUpperCase());
}

export function initProteinStructureController({ getContext, onCureHbS, onLevelView, onInspectAa } = {}) {
  const dialog = document.getElementById('protein-structure-dialog');
  if (!dialog) return null;

  const kickerEl = document.getElementById('prot-struct-kicker');
  const presetSel = document.getElementById('prot-preset-select');
  const speedSel = document.getElementById('prot-speed');
  const closeBtn = document.getElementById('prot-close-btn');
  const ttsBtn = document.getElementById('prot-tts-btn');
  const tabsRoot = document.getElementById('prot-level-tabs');
  const hudModelEl = document.getElementById('prot-hud-model');
  const hudBondsEl = document.getElementById('prot-hud-bonds');
  const hudFoldEl = document.getElementById('prot-hud-fold');
  const svgEl = document.getElementById('prot-struct-svg');
  const denatBox = document.getElementById('prot-denat-box');
  const tempSlider = document.getElementById('prot-temp-slider');
  const tempValEl = document.getElementById('prot-temp-val');
  const phSlider = document.getElementById('prot-ph-slider');
  const phValEl = document.getElementById('prot-ph-val');
  const dttToggle = document.getElementById('prot-dtt-toggle');
  const ureaToggle = document.getElementById('prot-urea-toggle');
  const renatureBtn = document.getElementById('prot-renature-btn');
  const poeCard = document.getElementById('prot-poe-card');
  const poeFbEl = document.getElementById('prot-poe-fb');
  const hbBox = document.getElementById('prot-hb-box');
  const hbaBtn = document.getElementById('prot-hba-btn');
  const hbsBtn = document.getElementById('prot-hbs-btn');
  const cureHbsBtn = document.getElementById('prot-cure-hbs-btn');
  const hbsPoeCard = document.getElementById('prot-hbs-poe');
  const hbsPoeFb = document.getElementById('prot-hbs-poe-fb');
  const cpCard = document.getElementById('prot-cp-card');
  const cpCloseBtn = document.getElementById('prot-cp-close');
  const cpQEl = document.getElementById('prot-cp-q');
  const cpOptsEl = document.getElementById('prot-cp-opts');
  const cpFbEl = document.getElementById('prot-cp-fb');
  const challengeBtn = document.getElementById('prot-challenge-btn');
  const statusEl = document.getElementById('prot-status');
  const scrubber = document.getElementById('prot-scrubber');
  const scrubberLabel = document.getElementById('prot-scrubber-label');
  const playBtn = document.getElementById('prot-play-btn');
  const prevBtn = document.getElementById('prot-prev-btn');
  const nextBtn = document.getElementById('prot-next-btn');
  const resetBtn = document.getElementById('prot-reset-btn');

  const st = {
    preset: 'workbench',
    level: 1,
    progress: 0, // 0..300 (1ª=0, 2ª=100, 3ª=200, 4ª=300)
    playing: false,
    rafId: 0,
    thermalRaf: 0,
    thermalPhase: 0,
    betaMode: 'anti', // 'anti' | 'para'
    tempC: 37,
    pH: 7.4,
    hasDtt: false,
    hasUrea: false,
    forceHbS: false,
    cpIdx: 0,
    renatureNote: '',
    lastStatusText: '',
    allostericT: 0,
    allostericRaf: 0,
    lastResidues: []
  };

  const levelTargets = { 1: 0, 2: 100, 3: 200, 4: 300 };

  let psLayers = null;
  let psPool = null;
  const dataMemo = createMemoCache();
  const ensurePsLayers = () => {
    if (!svgEl) return null;
    if (!psLayers || !svgEl.querySelector('#ps-bg')) {
      svgEl.setAttribute('viewBox', '0 0 860 340');
      svgEl.innerHTML = [
        `<defs>`,
        build3dDefs('ps3d'),
        `  <linearGradient id="ps3d-amide-plane" x1="0%" y1="0%" x2="100%" y2="100%">`,
        `    <stop offset="0%" stop-color="color-mix(in srgb, var(--accent) 22%, var(--surface))"/>`,
        `    <stop offset="100%" stop-color="color-mix(in srgb, var(--accent) 7%, var(--bg))"/>`,
        `  </linearGradient>`,
        `  <radialGradient id="ps3d-rbc-healthy" cx="38%" cy="34%" r="68%">`,
        `    <stop offset="0%" stop-color="color-mix(in srgb, var(--danger) 35%, #ffffff)"/>`,
        `    <stop offset="48%" stop-color="var(--danger)"/>`,
        `    <stop offset="100%" stop-color="color-mix(in srgb, var(--danger) 75%, #090d16)"/>`,
        `  </radialGradient>`,
        `</defs>`,
        `<g id="ps-bg" data-layer="bg"></g>`,
        `<g id="ps-under" data-layer="under"></g>`,
        `<g id="ps-morph-back" data-layer="morphBack"></g>`,
        `<g id="ps-morph-front" data-layer="morphFront"></g>`,
        `<g id="ps-overlay" data-layer="overlay"></g>`
      ].join('');
      psPool = createSvgScenePool(svgEl, ['bg', 'under', 'morphBack', 'morphFront', 'overlay']);
      psLayers = {
        bg: psPool.getLayer('bg'),
        under: psPool.getLayer('under'),
        morphBack: psPool.getLayer('morphBack'),
        morphFront: psPool.getLayer('morphFront'),
        overlay: psPool.getLayer('overlay')
      };
    }
    return psLayers;
  };

  const resetDenatState = () => {
    st.tempC = 37;
    st.pH = 7.4;
    st.hasDtt = false;
    st.hasUrea = false;
    st.renatureNote = '';
    if (tempSlider) tempSlider.value = '37';
    if (tempValEl) tempValEl.textContent = '37 °C';
    if (phSlider) phSlider.value = '7.4';
    if (phValEl) phValEl.textContent = '7.4';
    if (dttToggle) dttToggle.checked = false;
    if (ureaToggle) ureaToggle.checked = false;
  };

  const stopThermal = () => {
    if (st.thermalRaf) {
      cancelAnimationFrame(st.thermalRaf);
      st.thermalRaf = 0;
    }
    psPool?.setTransform('morphBack', null);
    psPool?.setTransform('morphFront', null);
  };

  const stopAnim = () => {
    st.playing = false;
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
    if (playBtn) {
      playBtn.innerHTML = '<i class="fas fa-play" aria-hidden="true"></i> Animar Dobramento (1ª→4ª)';
      hydrateIcons(playBtn);
    }
  };

  const syncThermalLoop = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || document.body.classList.contains('reduce-motion');
    const shouldRun = dialog.open && st.level === 3 && st.tempC > 42 && !reduce && !st.playing && !st.rafId;
    if (!shouldRun) {
      stopThermal();
      return;
    }
    if (st.thermalRaf) return;
    let lastTs = performance.now();
    const stepThermal = (now) => {
      if (!dialog.open || st.level !== 3 || st.tempC <= 42 || st.playing || st.rafId) {
        stopThermal();
        return;
      }
      const dt = Math.min(64, now - lastTs);
      lastTs = now;
      st.thermalPhase += dt * (0.008 + ((st.tempC - 42) / 55) * 0.014);
      // Agitação térmica retida via transform puro nos grupos <g> — ZERO .innerHTML a 60 fps!
      const amp = Math.min(3.8, ((st.tempC - 42) / 48) * 3.4);
      const jx = (Math.sin(st.thermalPhase * 1.9) * amp).toFixed(2);
      const jy = (Math.cos(st.thermalPhase * 2.3) * amp * 0.85).toFixed(2);
      const tf = `translate(${jx},${jy})`;
      psPool?.setTransform('morphBack', tf);
      psPool?.setTransform('morphFront', tf);
      st.thermalRaf = requestAnimationFrame(stepThermal);
    };
    st.thermalRaf = requestAnimationFrame(stepThermal);
  };

  const computeCurrentData = () => {
    const ctx = getContext?.() || {};
    const analysis = ctx.analysis || null;
    const dnaKey = analysis?.dna || '';
    const wildKey = ctx.wildAnalysis?.dna || '';
    const memoKey = `${st.preset}|${st.forceHbS ? 1 : 0}|${dnaKey}|${wildKey}|${ctx.activeRef?.id || ''}|${st.tempC}|${st.pH}|${st.hasDtt ? 1 : 0}|${st.hasUrea ? 1 : 0}`;
    return dataMemo.get(memoKey, () => {
      const model = resolveStructureModel(st.preset, analysis, {
        forceSickleVariant: st.forceHbS,
        title: ctx.title || ctx.customTitle || '',
        activeRef: ctx.activeRef || null,
        wildAnalysis: ctx.wildAnalysis || null
      });
      const wildRes = model.key === 'workbench' && ctx.wildAnalysis?.protein
        ? ctx.wildAnalysis.protein.filter(r => r && r.aa !== '*')
        : [];
      const ss = predictSecondaryStructure(model.residues);
      const forces = analyzeTertiaryForces(model.residues, {
        tempC: st.tempC,
        pH: st.pH,
        hasDtt: st.hasDtt,
        hasUrea: st.hasUrea,
        presetKey: model.key
      });
      return { model, ss, forces, wildRes };
    });
  };

  const renderSvg = () => {
    const layers = ensurePsLayers();
    if (!layers) return;
    const { model, ss, forces, wildRes } = computeCurrentData();
    const res = model.residues;
    const p = Math.max(0, Math.min(300, st.progress));
    const activeLevel = p < 50 ? 1 : (p < 150 ? 2 : (p < 250 ? 3 : 4));
    st.level = activeLevel;
    if (dialog.open && activeLevel === 4) {
      onLevelView?.(activeLevel, model);
    }
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const isBasic = layer === 'basic';

    if (kickerEl) {
      kickerEl.textContent = isBasic
        ? 'Como os aminoácidos se dobram em 4 passos: Fila (1ª) → Dobras (2ª) → Forma 3D (3ª) → Equipe de Cadeias (4ª)'
        : 'Organização Hierárquica · Ligação Peptídica → α/β (Chou-Fasman) → Enovelamento 3D → Complexos Oligoméricos';
    }

    // Atualiza UI de abas e caixas contextuais
    tabsRoot?.querySelectorAll('[data-prot-level]').forEach((btn) => {
      const lv = Number(btn.dataset.protLevel);
      const isAct = lv === activeLevel;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    if (denatBox) denatBox.hidden = activeLevel !== 3;
    const showHbControls = activeLevel === 4 && (model.key === 'hemoglobin' || model.quaternaryKind === 'hba' || model.quaternaryKind === 'hbs');
    if (hbBox) hbBox.hidden = !showHbControls;
    if (cureHbsBtn) cureHbsBtn.hidden = !(showHbControls && model.isSickleMode);
    if (hbaBtn && hbsBtn) {
      hbaBtn.classList.toggle('active', !model.isSickleMode);
      hbaBtn.setAttribute('aria-pressed', String(!model.isSickleMode));
      hbsBtn.classList.toggle('active', Boolean(model.isSickleMode));
      hbsBtn.setAttribute('aria-pressed', String(Boolean(model.isSickleMode)));
    }

    if (hudModelEl) hudModelEl.textContent = model.label;
    if (hudBondsEl) {
      hudBondsEl.textContent = isBasic
        ? 'Cadeia de aminoácidos (1ª): 100% Intacta'
        : 'Ligações Peptídicas (1ª): 100% Intactas';
    }
    if (hudFoldEl) {
      if (activeLevel === 4) {
        const quatLabels = {
          hbs: isBasic ? 'Equipe 4ª: HbS forma fibras (desoxi)' : 'Estado 4ª: Polimerização desoxi-HbS (37 °C · pH 7,4)',
          hba: isBasic ? 'Equipe 4ª: 4 cadeias solúveis (HbA)' : 'Estado 4ª: Tetrâmero α₂β₂ solúvel (37 °C · pH 7,4)',
          collagen: isBasic ? 'Equipe 4ª: 3 cadeias trançadas (Colágeno)' : 'Estado 4ª: Tripla-hélice [α1(I)]₂α2(I) (Tm ≈ 39–41 °C)',
          insulin: isBasic ? 'Equipe 4ª: Cadeias A + B unidas por S–S' : 'Estado 4ª: Heterodímero A+B (3 pontes S–S)',
          truncated: 'Estado 4ª: Ausente (peptídeo truncado · NMD)',
          cftr: 'Estado 4ª: Canal monomérico (sem oligômero)'
        };
        hudFoldEl.textContent = quatLabels[model.quaternaryKind] || 'Estado 4ª: Monômero funcional (1 cadeia)';
      } else if (activeLevel === 3) {
        hudFoldEl.textContent = isBasic ? `Forma 3D Preservada: ${forces.foldedPct}%` : `Enovelamento Nativo: ${forces.foldedPct}%`;
      } else {
        hudFoldEl.textContent = isBasic
          ? `Espiral ${ss.pctAlpha}% · Folha ${ss.pctBeta}% · Curvas ${ss.pctTurnCoil}%`
          : `α-Hélice ${ss.pctAlpha}% · Folha-β ${ss.pctBeta}% · Volta/Coil ${ss.pctTurnCoil}%`;
      }
    }
    if (scrubber) scrubber.value = String(Math.round(p));
    if (scrubberLabel) scrubberLabel.textContent = `Dobramento: ${activeLevel}ª Ordem (${Math.round((p / 300) * 100)}%)`;

    const levelNotes = isBasic ? {
      1: `1ª Ordem: a ordem exata dos ${res.length} aminoácidos enfileirados em ligação forte (peptídica), do começo ao fim.`,
      2: `2ª Ordem: trechos da fila se enrolam em espiral (${ss.pctAlpha}%) ou zigue-zague (${ss.pctBeta}%) presos por atrações suaves.`,
      3: `3ª Ordem: a cadeia inteira dobra numa forma 3D funcional (${forces.foldedPct}%). Calor ou acidez forte desmancham a forma 3D, sem quebrar a 1ª ordem!`,
      4: `4ª Ordem: várias cadeias se encaixam em equipe. ${model.isSickleMode ? 'Na HbS mutada, uma letra trocada faz as hemoglobinas grudarem em fibras!' : model.quaternaryTitle}.`
    } : {
      1: `1ª Ordem (Primária): sequência covalente N→C (${res.length} aa). A ligação peptídica –C(=O)–NH– tem ~40% caráter de dupla ligação (planar trans, ω≈180°), limitando a rotação às ligações φ e ψ.`,
      2: `2ª Ordem (Secundária): pontes de hidrogênio regulares do backbone (C=O···H–N). Predição Chou-Fasman da sequência: ${ss.pctAlpha}% α-Hélice (i→i+4), ${ss.pctBeta}% Folha-β e ${ss.pctTurnCoil}% Voltas/Alças (Pro quebra hélice).`,
      3: `3ª Ordem (Terciária): ${forces.statusSummary}${st.renatureNote ? ` ${st.renatureNote}` : ''}`,
      4: `4ª Ordem (Quaternária): ${model.quaternaryTitle} — ${model.quaternaryDesc}`
    };
    st.lastStatusText = levelNotes[activeLevel];
    if (statusEl) statusEl.textContent = st.lastStatusText;

    const W = 860;
    const H = 340;
    const bgParts = [
      `<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="12" fill="var(--bg)" stroke="var(--border)" stroke-width="1"/>`
    ];
    const underParts = [];
    const morphBackParts = [];
    const morphFrontParts = [];
    const overlayParts = [];

    const isCollagen = model.key === 'collagen';
    const isHemePath = model.quaternaryKind === 'hba' || model.quaternaryKind === 'hbs';
    const m12 = smoothstep(20, 100, p);
    const m23 = smoothstep(105, 198, p);
    const m34 = smoothstep(218, 295, p);

    // ─── COORDENADAS UNIFICADAS PARA MORPHING GEOMÉTRICO CONTÍNUO (1ª → 2ª → 3ª) ───
    const showRes = res.slice(0, 22);
    const showRes1Count = Math.min(18, showRes.length);
    const nTotal = Math.max(1, showRes.length);
    const alphaLen = Math.min(10, showRes.length);
    const gcx = 280;
    const gcy = 172;
    const foldNative3 = (forces.foldedPct / 100) * (p < 145 ? 1 : smoothstep(140, 200, p));
    const unfold3 = 1 - foldNative3;
    const thermalAmp = st.tempC > 42 ? ((st.tempC - 40) / 55) * 4.2 : 0;

    const helixPts = [];
    const helixTurns = isCollagen ? 4.4 : 5.2;
    for (let k = 0; k <= 48; k++) {
      const u = k / 48;
      const ph = u * Math.PI * helixTurns;
      const hx = 68 + u * 310;
      const signTurn = isCollagen ? -1 : 1;
      const hy = 134 - 34 * signTurn * Math.sin(ph);
      const hz = Math.cos(ph);
      helixPts.push({ x: hx, y: hy, z: hz });
    }

    const resCoords = showRes.map((r, i) => {
      const isMut = wildRes.length > i && wildRes[i]?.aa && wildRes[i].aa !== r.aa;
      // Posição 1 (1ª Ordem linear N→C)
      const u1 = showRes1Count > 1 ? Math.min(i, showRes1Count - 1) / (showRes1Count - 1) : 0.5;
      const x1 = showRes1Count === 1 ? 430 : 68 + u1 * 720;
      const y1 = 88 + Math.sin(i * 0.7) * 6;
      const r1 = 15;

      // Posição 2 (2ª Ordem Hélice 3D no card esquerdo — resíduos além de 10 convergem suavemente ao C-term da hélice)
      const hIdx = Math.min(i, Math.max(0, alphaLen - 1));
      const u2 = (hIdx + 0.5) / Math.max(1, alphaLen);
      const ph2 = u2 * Math.PI * helixTurns;
      const signTurn = isCollagen ? -1 : 1;
      const x2 = 68 + u2 * 310 + Math.max(0, i - alphaLen + 1) * 4;
      const y2 = 134 - 34 * signTurn * Math.sin(ph2);
      const z2 = Math.cos(ph2);
      const r2 = 9.5 + z2 * 1.4;

      // Posição 3 (3ª Ordem Glóbulo 3D + agitação térmica Browniana)
      const u3 = nTotal > 1 ? i / (nTotal - 1) : 0.5;
      const isHydro = r.kd >= 1.2;
      const radNat = isHydro ? 36 + (i % 3) * 10 : 80 + (i % 2) * 12;
      const angNat = i * 1.45 + 0.4;
      const natX = gcx + Math.cos(angNat) * radNat * 1.06;
      const natY = gcy + Math.sin(angNat) * radNat * 0.86;
      const denX = 88 + u3 * 384;
      const denY = gcy + Math.sin(i * 1.65 + st.tempC * 0.05) * 40;
      const jitX = thermalAmp > 0 ? Math.sin(st.thermalPhase + i * 2.17) * thermalAmp : 0;
      const jitY = thermalAmp > 0 ? Math.cos(st.thermalPhase * 1.23 + i * 1.73) * thermalAmp : 0;
      const x3 = natX * foldNative3 + denX * unfold3 + jitX;
      const y3 = natY * foldNative3 + denY * unfold3 + jitY;
      const z3 = Math.sin(angNat * 1.35) * foldNative3;
      const r3 = 10.0 + z3 * 1.5;

      // Interpolação contínua pos1 → pos2 → pos3 (em p=240..270 contrai para o zoom-out da 4ª)
      let x = x1 * (1 - m12) + x2 * m12;
      let y = y1 * (1 - m12) + y2 * m12;
      let z = 0 * (1 - m12) + z2 * m12;
      let rad = r1 * (1 - m12) + r2 * m12;
      if (m23 > 0) {
        x = x * (1 - m23) + x3 * m23;
        y = y * (1 - m23) + y3 * m23;
        z = z * (1 - m23) + z3 * m23;
        rad = rad * (1 - m23) + r3 * m23;
      }

      // Opacidade individual do resíduo nas bordas de cena
      let vis = 1;
      if (i >= 18 && p < 45) {
        vis = smoothstep(22, 58, p);
      }
      // Em repouso exato da 2ª Ordem (p ∈ [75..135]), destaca os 10 resíduos da amostra da hélice
      if (i >= alphaLen && p > 55 && p < 165) {
        const dropAlpha = 1 - smoothstep(55, 88, p);
        const riseGlob = smoothstep(130, 165, p);
        vis = Math.max(dropAlpha, riseGlob);
      }

      return { r, i, isMut, x, y, z, rad, vis, x1, y1, x2, y2, z2, x3, y3, z3 };
    });

    // ─── CENA 1: ESTRUTURA PRIMÁRIA + PLANO AMIDA ISOMÉTRICO 3D ───
    if (p < 75) {
      const op1 = 1 - smoothstep(42, 75, p);
      underParts.push(`<g opacity="${op1.toFixed(2)}">`);
      underParts.push(`<text x="24" y="28" font-size="10.2" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${isBasic ? '1ª ORDEM — SEQUÊNCIA LINEAR DE AMINOÁCIDOS (INÍCIO → FIM)' : '1ª ORDEM — SEQUÊNCIA LINEAR COVALENTE (N-TERMINAL H₃N⁺ → C-TERMINAL COO⁻)'}</text>`);
      underParts.push(`<text x="26" y="92" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Início' : 'H₃N⁺'}</text>`);
      underParts.push(`<text x="802" y="92" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">${isBasic ? 'Fim' : 'COO⁻'}</text>`);
      for (let i = 0; i < showRes1Count - 1; i++) {
        const cx = resCoords[i].x;
        const nx = resCoords[i + 1].x;
        if (m12 < 0.35 && !isBasic) {
          underParts.push(`<text x="${((cx + nx) * 0.5).toFixed(1)}" y="74" text-anchor="middle" font-size="6.8" font-family="var(--font-mono)" fill="var(--muted)" opacity="${(1 - m12 / 0.35).toFixed(2)}">ω</text>`);
        }
      }
      // Caixa ampliada com Plano Amida Isométrico 3D e átomos esféricos sombreados
      underParts.push(
        `<rect x="64" y="146" width="732" height="172" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>`,
        `<text x="84" y="166" font-size="9.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'ZOOM QUÍMICO: LIGAÇÃO PEPTÍDICA (UNE OS AMINOÁCIDOS EM FILA FORTE)' : 'ZOOM QUÍMICO: LIGAÇÃO PEPTÍDICA PLANAR –Cα–C(=O)–NH–Cα– (ω ≈ 180° TRANS)'}</text>`,
        `<text x="417" y="182" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? 'Ligação Peptídica Rígida' : 'Plano Amida Rígido (~40% C=N)'}</text>`,
        // Paralelogramo isométrico 3D do plano amida (zero colisão com o átomo O)
        `<polygon points="338,191 510,191 494,273 322,273" fill="url(#ps3d-amide-plane)" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="4 3" filter="url(#ps3d-shadow)"/>`,
        `<line x1="170" y1="236" x2="265" y2="236" stroke="var(--fg)" stroke-width="2.6" stroke-linecap="round"/>`,
        `<line x1="265" y1="236" x2="365" y2="236" stroke="var(--fg)" stroke-width="3.0" stroke-linecap="round"/>`,
        `<line x1="365" y1="236" x2="465" y2="236" stroke="var(--accent)" stroke-width="4.2" stroke-linecap="round"/>`,
        `<line x1="465" y1="236" x2="565" y2="236" stroke="var(--fg)" stroke-width="3.0" stroke-linecap="round"/>`,
        `<line x1="565" y1="236" x2="660" y2="236" stroke="var(--fg)" stroke-width="2.6" stroke-linecap="round"/>`,
        `<line x1="363" y1="232" x2="363" y2="210" stroke="var(--danger)" stroke-width="2.2"/>`,
        `<line x1="367" y1="232" x2="367" y2="210" stroke="var(--danger)" stroke-width="2.2"/>`,
        `<line x1="465" y1="238" x2="465" y2="256" stroke="var(--base-a)" stroke-width="2.2"/>`
      );
      emit3dSphere(underParts, { cx: 265, cy: 236, r: 14, fill: 'url(#ps3d-bead-apolar)', label: 'Cα₁', ink: 'var(--on-chem-apolar)', fontSize: 9, shadowFilter: 'url(#ps3d-shadow)' });
      emit3dSphere(underParts, { cx: 365, cy: 236, r: 13, fill: 'var(--surface)', stroke: 'var(--fg)', strokeWidth: 1.9, label: 'C', ink: 'var(--fg)', fontSize: 9, shadowFilter: 'url(#ps3d-shadow)' });
      emit3dSphere(underParts, { cx: 365, cy: 202, r: 9.5, fill: 'url(#ps3d-bead-danger)', label: 'O', ink: '#fff', fontSize: 8.2 });
      emit3dSphere(underParts, { cx: 465, cy: 236, r: 13, fill: 'var(--surface)', stroke: 'var(--accent)', strokeWidth: 1.9, label: 'N', ink: 'var(--accent)', fontSize: 9, shadowFilter: 'url(#ps3d-shadow)' });
      emit3dSphere(underParts, { cx: 465, cy: 263, r: 8.5, fill: 'url(#ps3d-bead-basic)', label: 'H', ink: 'var(--on-chem-basic)', fontSize: 7.8 });
      emit3dSphere(underParts, { cx: 565, cy: 236, r: 14, fill: 'url(#ps3d-bead-polar)', label: 'Cα₂', ink: 'var(--on-base-c)', fontSize: 9, shadowFilter: 'url(#ps3d-shadow)' });
      underParts.push(
        `<text x="215" y="226" text-anchor="middle" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? '↻ Gira livre' : '↻ φ (N–Cα)'}</text>`,
        `<text x="615" y="226" text-anchor="middle" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? '↻ Gira livre' : '↻ ψ (Cα–C)'}</text>`,
        `<text x="430" y="302" text-anchor="middle" font-size="8.0" font-family="var(--font-mono)" fill="var(--muted)">${isBasic ? 'Água é liberada ao unir aminoácidos · esta cola forte resiste ao calor' : 'Condensação por desidratação (−H₂O) · Grupos R (R₁, R₂) opostos minimizam impedimento estérico'}</text>`,
        `</g>`
      );
    }

    // ─── CENA 2: ESTRUTURA SECUNDÁRIA 3D (RIBBON Z-ORDERED & FOLHA-β PREGUEADA) ───
    if (p >= 35 && p < 175) {
      const op2 = smoothstep(35, 72, p) * (1 - smoothstep(142, 175, p));
      const fold2 = smoothstep(50, 100, p);
      underParts.push(`<g opacity="${op2.toFixed(2)}">`);
      underParts.push(`<text x="24" y="28" font-size="10.2" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${isBasic ? '2ª ORDEM — DOBRAS LOCAIS: ESPIRAL (α-HÉLICE) &amp; ZIGUE-ZAGUE (FOLHA-β)' : '2ª ORDEM — PONTES H DE BACKBONE (C=O ··· H–N): α-HÉLICE &amp; FOLHA-β'}</text>`);

      // Card Esquerdo: α-Hélice 3D em 2 camadas z-order (atrás/frente + reflexo especular + Ramachandran)
      underParts.push(`<rect x="26" y="42" width="394" height="202" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>`);
      underParts.push(`<text x="42" y="63" font-size="8.6" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isBasic ? (isCollagen ? 'ESPIRAL ESPECIAL DO COLÁGENO' : 'α-HÉLICE (ESPIRAL ESTABILIZADA)') : (isCollagen ? 'HÉLICE POLIPROLINA II LEVOGIRA (φ=-75°, ψ=+145°)' : 'α-HÉLICE DEXTROGIRA (3,6 aa/volta · φ=-57°, ψ=-47°)')}</text>`);

      // Emite meia-voltas traseiras do ribbon 3D
      for (let k = 0; k < helixPts.length - 1; k++) {
        const a = helixPts[k];
        const b = helixPts[k + 1];
        const zMid = (a.z + b.z) * 0.5;
        const ay = 134 + (a.y - 134) * fold2;
        const by = 134 + (b.y - 134) * fold2;
        const target = zMid >= 0 ? morphFrontParts : morphBackParts;
        const w = zMid >= 0 ? 7.4 : 5.4;
        const segOp = op2 * (zMid >= 0 ? 0.96 : 0.45);
        if (segOp > 0.04) {
          if (zMid < 0) {
            target.push(`<line x1="${a.x.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${by.toFixed(1)}" stroke="var(--svg-ink-shadow)" stroke-width="${(w + 1.4).toFixed(1)}" stroke-linecap="round" opacity="${segOp.toFixed(2)}"/>`);
          }
          target.push(`<line x1="${a.x.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${by.toFixed(1)}" stroke="var(--accent)" stroke-width="${w}" stroke-linecap="round" opacity="${segOp.toFixed(2)}"/>`);
          if (zMid >= 0.28) {
            target.push(`<line x1="${a.x.toFixed(1)}" y1="${(ay - 1.2).toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${(by - 1.2).toFixed(1)}" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="${(0.38 * op2).toFixed(2)}"/>`);
          }
        }
      }

      // Pontes H i -> i+4 reais (pulando Prolina)
      if (fold2 > 0.35 && !isCollagen) {
        for (let i = 0; i + 4 < alphaLen; i++) {
          const a = resCoords[i];
          const b = resCoords[i + 4];
          if (a.r.aa === 'P' || b.r.aa === 'P') continue;
          morphBackParts.push(`<line x1="${a.x2.toFixed(1)}" y1="${a.y2.toFixed(1)}" x2="${b.x2.toFixed(1)}" y2="${b.y2.toFixed(1)}" stroke="var(--supercoil)" stroke-width="1.7" stroke-dasharray="3 2.5" opacity="${(0.85 * fold2 * op2).toFixed(2)}"/>`);
        }
      }
      underParts.push(`<text x="223" y="226" text-anchor="middle" font-size="7.4" font-family="var(--font-mono)" fill="var(--muted)">${isCollagen ? 'Prolinas impedem α-hélice; 3 cadeias levogiras formam tripla-hélice' : 'Pontes H C=O(i)···H–N(i+4) · Prolina (anel rígido) bloqueia H-bond'}</text>`);

      // Card Direito: Folha-β Pregueada 3D em Trapézios Acordeão + Toggle Antiparalela/Paralela
      const isPara = st.betaMode === 'para';
      underParts.push(`<rect x="438" y="42" width="396" height="202" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>`);
      underParts.push(`<text x="452" y="63" font-size="8.6" font-weight="800" font-family="var(--font-mono)" fill="var(--base-c)">${isBasic ? (isPara ? 'FOLHA-β PARALELA (MESMA DIREÇÃO)' : 'FOLHA-β ANTIPARALELA (SENTIDOS OPOSTOS)') : (isPara ? 'FOLHA-β PARALELA (φ=-119°, ψ=+113°)' : 'FOLHA-β ANTIPARALELA (φ=-139°, ψ=+135°)')}</text>`);
      underParts.push(
        `<g class="dogma-svg-hit" data-prot-beta-mode="toggle" tabindex="0" role="button" aria-label="Alternar folha-β antiparalela e paralela">`,
        `<rect x="720" y="50" width="102" height="18" rx="9" fill="color-mix(in srgb, var(--base-c) 16%, var(--surface))" stroke="var(--base-c)" stroke-width="1.2"/>`,
        `<text x="771" y="61.8" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--base-c)">⇄ ${isPara ? 'Ver Antiparalela' : 'Ver Paralela'}</text>`,
        `</g>`
      );

      const strandYs = [98, 140, 182];
      const pleats = 6;
      const pleatStartX = 492;
      const pleatW = 264 / pleats;
      strandYs.forEach((sy, sIdx) => {
        const isRight = isPara ? true : (sIdx % 2 === 0);
        // Pregas trapezoidais 3D em acordeão (alternância de facetas claras e sombreadas)
        for (let f = 0; f < pleats; f++) {
          const fx0 = pleatStartX + f * pleatW;
          const fx1 = fx0 + pleatW;
          const up = f % 2 === 0;
          const yA = sy + (up ? -4.5 : 4.5) * fold2;
          const yB = sy + (up ? 4.5 : -4.5) * fold2;
          const facetFill = up ? 'var(--base-c)' : 'color-mix(in srgb, var(--base-c) 68%, #090d16)';
          underParts.push(`<polygon points="${fx0.toFixed(1)},${(yA - 4.5).toFixed(1)} ${fx1.toFixed(1)},${(yB - 4.5).toFixed(1)} ${fx1.toFixed(1)},${(yB + 4.5).toFixed(1)} ${fx0.toFixed(1)},${(yA + 4.5).toFixed(1)}" fill="${facetFill}" stroke="var(--surface)" stroke-width="0.6" opacity="0.92"/>`);
        }
        const x0 = pleatStartX;
        const x1 = pleatStartX + pleats * pleatW;
        const endShift = 4.5 * fold2;
        const tipX = isRight ? x1 + 15 : x0 - 15;
        const baseX = isRight ? x1 - 2 : x0 + 2;
        const arrowY = sy + (isRight ? -endShift : -4.5 * fold2);
        underParts.push(`<polygon points="${baseX},${(arrowY - 8.5).toFixed(1)} ${tipX},${arrowY.toFixed(1)} ${baseX},${(arrowY + 8.5).toFixed(1)}" fill="var(--base-c)" filter="url(#ps3d-shadow)"/>`);
        underParts.push(`<text x="${isRight ? x0 - 16 : x1 + 16}" y="${sy + 3}" text-anchor="middle" font-size="7.8" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">N</text>`);
        underParts.push(`<text x="${isRight ? tipX + 12 : tipX - 12}" y="${arrowY + 3}" text-anchor="middle" font-size="7.8" font-weight="800" font-family="var(--font-mono)" fill="var(--base-c)">C</text>`);
        if (sIdx < 2 && fold2 > 0.35) {
          [526, 584, 642, 700].forEach((hx) => {
            const dxTilt = isPara ? 16 : 0;
            underParts.push(`<line x1="${hx}" y1="${sy + 6}" x2="${hx + dxTilt}" y2="${sy + 36}" stroke="var(--supercoil)" stroke-width="1.8" stroke-dasharray="3 2" opacity="${fold2.toFixed(2)}"/>`);
          });
        }
      });
      underParts.push(`<text x="636" y="226" text-anchor="middle" font-size="7.4" font-family="var(--font-mono)" fill="var(--muted)">${isPara ? 'Pontes H inclinadas em fitas N→C paralelas (menor alinhamento)' : 'Ligações H inter-fitas colineares (mais estáveis que na folha paralela)'}</text>`);

      // Faixa Inferior: Análise Dinâmica da Sequência Ativa
      const showShortCfNote = !isBasic && res.length < 15;
      underParts.push(`<rect x="26" y="256" width="808" height="${showShortCfNote ? 76 : 64}" rx="10" fill="var(--surface)" stroke="var(--border)" stroke-width="1.1"/>`);
      underParts.push(`<text x="42" y="275" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${isBasic ? `COMPOSIÇÃO DE DOBRAS DA SEQUÊNCIA ATIVA (${res.length} aminoácidos)` : `PREDIÇÃO CHOU-FASMAN DA SEQUÊNCIA ATIVA (${res.length} aa · Pα=${ss.meanPa} · Pβ=${ss.meanPb})`}</text>`);
      const barW = 776;
      const wA = Math.max(0, (ss.pctAlpha / 100) * barW);
      const wB = Math.max(0, (ss.pctBeta / 100) * barW);
      const wT = Math.max(0, barW - wA - wB);
      underParts.push(
        `<rect x="42" y="286" width="${wA.toFixed(1)}" height="18" rx="4" fill="var(--accent)"/>`,
        `<rect x="${(42 + wA).toFixed(1)}" y="286" width="${wB.toFixed(1)}" height="18" rx="4" fill="var(--base-c)"/>`,
        `<rect x="${(42 + wA + wB).toFixed(1)}" y="286" width="${wT.toFixed(1)}" height="18" rx="4" fill="var(--muted)" opacity="0.45"/>`,
        `<text x="42" y="315" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)">■ α-Hélice: ${ss.pctAlpha}%</text>`,
        `<text x="210" y="315" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--base-c)">■ Folha-β: ${ss.pctBeta}%</text>`,
        `<text x="370" y="315" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">■ Volta-β / Coil: ${ss.pctTurnCoil}%</text>`,
        showShortCfNote ? `<text x="42" y="327.5" font-size="6.9" font-family="var(--font-mono)" fill="var(--muted)">Nota (&lt;15 aa): Chou-Fasman em trechos curtos superestima folha-β (na β-globina nativa, resíduos 5–18 formam a Hélice A).</text>` : '',
        `</g>`
      );
    }

    // ─── CENA 3: GLÓBULO VOLUMÉTRICO 3D + AGITAÇÃO TÉRMICA BROWNIANA ───
    if (p >= 140 && p < 270) {
      const op3 = smoothstep(140, 174, p) * (1 - smoothstep(238, 270, p));
      underParts.push(`<g opacity="${op3.toFixed(2)}">`);
      underParts.push(`<text x="24" y="28" font-size="10.2" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${isBasic ? '3ª ORDEM — FORMA 3D FUNCIONAL &amp; DESNATURAÇÃO POR CALOR / ACIDEZ' : '3ª ORDEM — ENOVELAMENTO GLOBULAR 3D (NÚCLEO HIDROFÓBICO · PONTES S–S · SALINAS)'}</text>`);

      const rxGlob = 112 + unfold3 * 88;
      const ryGlob = 94 - unfold3 * 30;
      underParts.push(`<ellipse cx="${gcx}" cy="${gcy}" rx="${rxGlob.toFixed(1)}" ry="${ryGlob.toFixed(1)}" fill="url(#ps3d-vol-globule)" stroke="${foldNative3 > 0.45 ? 'var(--accent)' : 'var(--danger)'}" stroke-width="2" stroke-dasharray="${foldNative3 > 0.65 ? 'none' : '6 4'}" filter="url(#ps3d-shadow)"/>`);
      if (foldNative3 > 0.35) {
        underParts.push(`<ellipse cx="${gcx}" cy="${gcy}" rx="${(58 * foldNative3).toFixed(1)}" ry="${(44 * foldNative3).toFixed(1)}" fill="url(#ps3d-vol-core)" stroke="var(--base-t)" stroke-width="1.3" stroke-dasharray="4 3" opacity="${foldNative3.toFixed(2)}"/>`);
        // Camada sutil de solvatação (moléculas H₂O na periferia hidrofílica)
        [
          [gcx - rxGlob - 18, gcy - 44],
          [gcx + rxGlob + 18, gcy - 42],
          [gcx - rxGlob - 16, gcy + 46],
          [gcx + rxGlob + 16, gcy + 46]
        ].forEach(([wx, wy]) => {
          underParts.push(`<text x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--strand-lead)" opacity="${(0.55 * foldNative3).toFixed(2)}">H₂O</text>`);
        });
      } else {
        underParts.push(`<text x="${gcx}" y="286" text-anchor="middle" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)" opacity="0.82">✕ Pontes H &amp; núcleo hidrofóbico rompidos (calor/pH)</text>`);
      }

      // Ondas sutis de agitação térmica quando tempC >= 60 °C
      if (st.tempC >= 60) {
        const heatOp = Math.min(0.65, ((st.tempC - 55) / 40) * 0.55) * op3;
        for (let w = 0; w < 3; w++) {
          const hx = 104 + w * 165;
          const phase = st.thermalPhase * 0.9 + w * 1.4;
          const dy = Math.sin(phase) * 4;
          underParts.push(`<path d="M ${hx} ${(270 + dy).toFixed(1)} Q ${hx + 12} ${(258 - dy).toFixed(1)} ${hx + 24} ${(266 + dy).toFixed(1)}" fill="none" stroke="var(--danger)" stroke-width="1.6" stroke-linecap="round" opacity="${heatOp.toFixed(2)}"/>`);
        }
      }

      underParts.push(
        `<rect x="${gcx - 104}" y="294" width="208" height="20" rx="10" fill="var(--surface)" stroke="${foldNative3 > 0.35 ? 'var(--base-t)' : 'var(--danger)'}" stroke-width="1.1"/>`,
        `<text x="${gcx}" y="307.2" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="${foldNative3 > 0.35 ? 'var(--base-t)' : 'var(--danger)'}">${foldNative3 > 0.35 ? (isBasic ? 'Miolo que foge da água' : `Núcleo Apolar (GRAVY KD ${forces.gravy})`) : (isBasic ? `Forma Desmanchada (${forces.foldedPct}%)` : `Cadeia Desnaturada (${forces.foldedPct}% nativo)`)}</text>`
      );

      // Pontes Dissulfeto douradas Cys-S-S-Cys nos pontos contínuos reais
      forces.disulfidePairs.forEach(([ia, ib]) => {
        if (ia < resCoords.length && ib < resCoords.length && forces.ssIntact) {
          const a = resCoords[ia];
          const b = resCoords[ib];
          morphFrontParts.push(
            `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="url(#ps3d-bead-gold)" stroke-width="4.2" stroke-linecap="round" opacity="${op3.toFixed(2)}"/>`,
            `<rect x="${((a.x + b.x) * 0.5 - 15).toFixed(1)}" y="${((a.y + b.y) * 0.5 - 10).toFixed(1)}" width="30" height="14" rx="7" fill="var(--surface)" stroke="var(--supercoil)" stroke-width="1.2" opacity="${op3.toFixed(2)}"/>`,
            `<text x="${((a.x + b.x) * 0.5).toFixed(1)}" y="${((a.y + b.y) * 0.5).toFixed(1)}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)" opacity="${op3.toFixed(2)}">S–S</text>`
          );
        }
      });

      // Pontes Salinas Asp/Glu (-) <-> Lys/Arg (+)
      forces.saltBridges.forEach(([ia, ib]) => {
        if (ia < resCoords.length && ib < resCoords.length && forces.saltIntact && foldNative3 > 0.3) {
          const a = resCoords[ia];
          const b = resCoords[ib];
          morphBackParts.push(`<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="var(--base-a)" stroke-width="2" stroke-dasharray="3 2.5" opacity="${(foldNative3 * op3).toFixed(2)}"/>`);
        }
      });

      // Painel resumo das forças à direita (x: 520..834)
      underParts.push(`<rect x="520" y="48" width="314" height="258" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2" filter="url(#ps3d-shadow)"/>`);
      underParts.push(`<text x="538" y="72" font-size="9.8" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">BALANÇO DE FORÇAS (3ª ORDEM)</text>`);
      const ssText = forces.disulfidePairs.length
        ? (forces.ssIntact
          ? (isBasic ? `${forces.disulfidePairs.length} trava(s) firme(s) ✓` : `${forces.disulfidePairs.length} intracad.${forces.interchainCysCount ? ` + ${forces.interchainCysCount} Cys p/ 4ª` : ' ✓'}`)
          : `Reduzidas (${forces.disulfidePairs.length * 2} –SH)`)
        : 'Nenhuma (0 pares)';
      const rows = [
        [isBasic ? 'Cadeia de aminoácidos (1ª)' : 'Ligações Peptídicas (1ª)', '100% INTACTAS', 'var(--accent)'],
        [isBasic ? 'Efeito Hidrofóbico (foge da água)' : 'Efeito Hidrofóbico', foldNative3 > 0.5 ? `Ativo (${forces.hydroCorePositions.length} apolares)` : 'Desorganizado', foldNative3 > 0.5 ? 'var(--base-t)' : 'var(--danger)'],
        [isBasic ? 'Travas de Enxofre (S–S)' : 'Pontes S–S (Cys–Cys)', ssText, forces.ssIntact ? 'var(--supercoil)' : 'var(--muted)'],
        [isBasic ? 'Atrações Elétricas (+ ··· −)' : 'Pontes Salinas (− ··· +)', forces.saltBridges.length ? (forces.saltIntact ? `${forces.saltBridges.length} par(es) (pH ${st.pH.toFixed(1)})` : 'Rompidas por pH/Calor') : 'Sem par iônico', forces.saltIntact ? 'var(--base-a)' : 'var(--danger)'],
        [isBasic ? 'Forma 3D Preservada' : 'Enovelamento Nativo', `${forces.foldedPct}%`, forces.foldedPct >= 65 ? 'var(--accent)' : 'var(--danger)']
      ];
      rows.forEach(([k, v, clr], rIdx) => {
        const ry = 104 + rIdx * 38;
        underParts.push(
          `<text x="538" y="${ry}" font-size="8.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${k}</text>`,
          `<text x="538" y="${ry + 16}" font-size="9.4" font-weight="800" font-family="var(--font-mono)" fill="${clr}">${v}</text>`
        );
      });
      underParts.push(`</g>`);
    }

    // ─── MORPHING GEOMÉTRICO CONTÍNUO DOS MESMOS RESÍDUOS (1ª ↔ 2ª ↔ 3ª) ───
    st.lastResidues = showRes;
    if (p < 252) {
      const morphOp = 1 - smoothstep(218, 252, p);
      // Em repouso da 2ª Ordem (p ∈ [75..138]), esconde o backbone linear extra pois o ribbon 3D da hélice já assume a frente/trás
      const showMorphBackbone = !(p >= 74 && p <= 138);
      if (morphOp > 0.04 && showMorphBackbone) {
        const visPts = resCoords.filter(pt => pt.vis > 0.12);
        if (visPts.length > 1) {
          const dChain = catmullRomPath(visPts, 0.55);
          // Tubo 3D especular (sombra externa + corpo tubular + reflexo branco)
          morphBackParts.push(
            `<path d="${dChain}" fill="none" stroke="color-mix(in srgb, var(--fg) 42%, #090d16)" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round" opacity="${(0.32 * morphOp).toFixed(2)}"/>`,
            `<path d="${dChain}" fill="none" stroke="url(#ps3d-tube)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" opacity="${(0.88 * morphOp).toFixed(2)}"/>`,
            `<path d="${dChain}" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="${(0.42 * morphOp).toFixed(2)}" pointer-events="none"/>`
          );
        }
      }
      // Z-sort das esferas 3D para profundidade autêntica durante hélice e glóbulo (clicáveis → openAaDialog)
      const sortedCoords = resCoords
        .filter(pt => pt.vis > 0.06)
        .sort((a, b) => a.z - b.z);
      sortedCoords.forEach((pt) => {
        const totalOp = pt.vis * morphOp;
        if (totalOp <= 0.05) return;
        const isProIn2 = pt.r.aa === 'P' && p >= 50 && p <= 145;
        const target = pt.z >= 0 ? morphFrontParts : morphBackParts;
        target.push(`<g class="prot-res-hit" data-prot-res-idx="${pt.i}" role="button" tabindex="0" aria-label="Inspecionar aminoácido ${pt.i + 1}: ${pt.r.name || pt.r.abbr} (${pt.r.abbr})">`);
        emit3dSphere(target, {
          cx: pt.x,
          cy: pt.y,
          r: pt.rad,
          fill: classSphereFill(pt.r.type, 'ps3d'),
          stroke: isProIn2 ? 'var(--danger)' : 'var(--surface)',
          strokeWidth: isProIn2 ? 2.2 : 1.5,
          label: pt.r.aa,
          ink: chemInk(pt.r.type),
          fontSize: pt.rad > 12 ? 9.8 : 7.8,
          opacity: totalOp * (pt.z < -0.25 ? 0.85 : 1),
          isMut: pt.isMut,
          shadowFilter: pt.z >= 0 ? 'url(#ps3d-shadow)' : ''
        });
        target.push(`</g>`);
        if (p < 62) {
          const lblOp = totalOp * (1 - smoothstep(32, 62, p));
          if (lblOp > 0.08 && pt.i < showRes1Count) {
            morphFrontParts.push(`<text x="${pt.x.toFixed(1)}" y="${(pt.y + 27).toFixed(1)}" text-anchor="middle" font-size="6.9" font-weight="${pt.isMut ? 800 : 600}" font-family="var(--font-mono)" fill="${pt.isMut ? 'var(--danger)' : 'var(--muted)'}" opacity="${lblOp.toFixed(2)}">${pt.i + 1}·${pt.r.abbr}${pt.isMut ? '★' : ''}</text>`);
          }
        }
      });
    }

    // ─── CENA 4: ESTRUTURA QUATERNÁRIA 3D (COLÁGENO TRANÇADO · INSULINA · HbA/HbS + HEMÁCIA) ───
    if (p >= 220) {
      const op4 = smoothstep(220, 260, p);
      const dock = m34;
      overlayParts.push(`<g opacity="${op4.toFixed(2)}">`);
      overlayParts.push(`<text x="24" y="28" font-size="10.2" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">4ª ORDEM — ${upperKeepGreek(model.quaternaryTitle)}</text>`);

      if (model.key === 'collagen') {
        // Trança 3D real: 3 cadeias x 60 micro-segmentos ordenados por profundidade z!
        const colors = ['var(--accent)', 'var(--base-c)', 'var(--base-t)'];
        const segs = [];
        const steps = 60;
        colors.forEach((col, cIdx) => {
          const spread = (1 - dock) * 44;
          const phaseOff = cIdx * ((2 * Math.PI) / 3);
          for (let k = 0; k < steps; k++) {
            const u1 = k / steps;
            const u2 = (k + 1) / steps;
            const x1 = 96 + u1 * 660;
            const x2 = 96 + u2 * 660;
            const ph1 = u1 * Math.PI * 5 + phaseOff;
            const ph2 = u2 * Math.PI * 5 + phaseOff;
            const y1 = 175 + Math.sin(ph1) * 24 + (cIdx - 1) * spread;
            const y2 = 175 + Math.sin(ph2) * 24 + (cIdx - 1) * spread;
            const zMid = Math.cos((ph1 + ph2) * 0.5);
            segs.push({ x1, y1, x2, y2, zMid, col });
          }
        });
        segs.sort((a, b) => a.zMid - b.zMid);
        segs.forEach(({ x1, y1, x2, y2, zMid, col }) => {
          const opSeg = 0.58 + 0.42 * ((zMid + 1) * 0.5);
          overlayParts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--bg)" stroke-width="8.4" stroke-linecap="butt"/>`);
          overlayParts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="5.4" stroke-linecap="round" opacity="${opSeg.toFixed(2)}"/>`);
          if (zMid > 0.25) {
            overlayParts.push(`<line x1="${x1.toFixed(1)}" y1="${(y1 - 1.2).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${(y2 - 1.2).toFixed(1)}" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" opacity="0.38"/>`);
          }
        });
        overlayParts.push(`<text x="430" y="254" text-anchor="middle" font-size="8.6" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">Tripla-hélice dextrogira ([α1(I)]₂α2(I) · Repetição Gly–Pro–Hidroxiprolina)</text>`);
        overlayParts.push(`<text x="430" y="274" text-anchor="middle" font-size="7.8" font-family="var(--font-mono)" fill="var(--muted)">Glicina (cadeia H) encaixa no eixo apertado; deficiência de Vitamina C impede hidroxilação → Escorbuto.</text>`);
        if (!isBasic) {
          overlayParts.push(`<text x="430" y="292" text-anchor="middle" font-size="7.2" font-family="var(--font-mono)" fill="var(--accent)">Prolil 4-hidroxilase (O₂, α-KG, Fe²⁺, Vit. C) gera 4(R)-Hidroxiprolina → efeito gauche estereoeletrônico pré-organiza a hélice.</text>`);
        }
      } else if (model.key === 'insulin') {
        const sep = 26 * (1 - dock);
        overlayParts.push(
          `<rect x="190" y="${(86 - sep).toFixed(1)}" width="480" height="58" rx="28" fill="url(#ps3d-vol-accent)" stroke="var(--accent)" stroke-width="2.4" filter="url(#ps3d-shadow)"/>`,
          `<path d="M 278 ${(86 - sep).toFixed(1)} Q 332 ${(54 - sep).toFixed(1)} 386 ${(86 - sep).toFixed(1)}" fill="none" stroke="var(--supercoil)" stroke-width="3.2" stroke-linecap="round"/>`,
          `<text x="332" y="${(64 - sep).toFixed(1)}" text-anchor="middle" font-size="6.9" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">S–S intra (A6–A11)</text>`,
          `<text x="430" y="${(120 - sep).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">CADEIA A (21 aa · 1 ponte intracadeia CysA6–CysA11)</text>`,
          `<rect x="150" y="${(202 + sep).toFixed(1)}" width="560" height="64" rx="30" fill="url(#ps3d-vol-lead)" stroke="var(--base-c)" stroke-width="2.4" filter="url(#ps3d-shadow)"/>`,
          `<text x="430" y="${(239 + sep).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-c)">CADEIA B (30 aa · clivada da pró-insulina)</text>`,
          `<line x1="286" y1="${(144 - sep).toFixed(1)}" x2="286" y2="${(202 + sep).toFixed(1)}" stroke="var(--supercoil)" stroke-width="3.6" stroke-linecap="round"/>`,
          `<line x1="574" y1="${(144 - sep).toFixed(1)}" x2="574" y2="${(202 + sep).toFixed(1)}" stroke="var(--supercoil)" stroke-width="3.6" stroke-linecap="round"/>`,
          `<circle cx="286" cy="${(144 - sep).toFixed(1)}" r="3.2" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="1"/>`,
          `<circle cx="286" cy="${(202 + sep).toFixed(1)}" r="3.2" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="1"/>`,
          `<circle cx="574" cy="${(144 - sep).toFixed(1)}" r="3.2" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="1"/>`,
          `<circle cx="574" cy="${(202 + sep).toFixed(1)}" r="3.2" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="1"/>`,
          `<rect x="256" y="164" width="60" height="18" rx="9" fill="var(--surface)" stroke="var(--supercoil)" stroke-width="1.3"/>`,
          `<text x="286" y="176" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">S–S A7–B7</text>`,
          `<rect x="540" y="164" width="68" height="18" rx="9" fill="var(--surface)" stroke="var(--supercoil)" stroke-width="1.3"/>`,
          `<text x="574" y="176" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">S–S A20–B19</text>`,
          `<text x="430" y="294" text-anchor="middle" font-size="7.4" font-family="var(--font-mono)" fill="var(--muted)">Nos grânulos das células β pancreáticas, 6 monômeros de insulina armazenam-se como hexâmero coordenado por 2 íons Zn²⁺ (dissocia em monômero ativo no sangue).</text>`
        );
      } else if (model.quaternaryKind === 'truncated') {
        const shown = res.slice(0, 8);
        const startX = 240;
        const step = shown.length > 1 ? 36 : 0;
        overlayParts.push(`<rect x="110" y="76" width="640" height="162" rx="16" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.8" stroke-dasharray="6 4" filter="url(#ps3d-shadow)"/>`);
        if (shown.length > 1) {
          overlayParts.push(`<line x1="${startX}" y1="146" x2="${startX + (shown.length - 1) * step}" y2="146" stroke="var(--fg)" stroke-width="3.2" opacity="0.65"/>`);
        }
        shown.forEach((r, idx) => {
          const rx = startX + idx * step;
          emit3dSphere(overlayParts, {
            cx: rx, cy: 146, r: 14, fill: classSphereFill(r.type, 'ps3d'),
            label: r.aa, ink: chemInk(r.type), fontSize: 9.2, shadowFilter: 'url(#ps3d-shadow)'
          });
        });
        const stopX = startX + shown.length * step + 18;
        overlayParts.push(
          `<rect x="${stopX}" y="130" width="78" height="32" rx="8" fill="var(--danger)" stroke="var(--surface)" stroke-width="1.5" filter="url(#ps3d-shadow)"/>`,
          `<text x="${stopX + 39}" y="150" text-anchor="middle" font-size="9.6" font-weight="800" font-family="var(--font-mono)" fill="#fff">■ STOP</text>`,
          `<text x="430" y="206" text-anchor="middle" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">TRADUÇÃO INTERROMPIDA (${res.length} aa) → SEM MONTAGEM QUATERNÁRIA (DEGRADAÇÃO NMD)</text>`,
          `<text x="430" y="274" text-anchor="middle" font-size="8.0" font-family="var(--font-mono)" fill="var(--muted)">Mutações nonsense eliminam domínios C-terminais essenciais, gerando perda de função (LoF).</text>`
        );
      } else if (model.quaternaryKind === 'cftr' || model.quaternaryKind === 'monomer') {
        const isCftr = model.quaternaryKind === 'cftr';
        overlayParts.push(
          `<rect x="130" y="64" width="600" height="176" rx="18" fill="color-mix(in srgb, ${isCftr ? 'var(--danger)' : 'var(--accent)'} 10%, var(--surface))" stroke="${isCftr ? 'var(--danger)' : 'var(--accent)'}" stroke-width="2" filter="url(#ps3d-shadow)"/>`,
          `<ellipse cx="430" cy="148" rx="150" ry="56" fill="url(#ps3d-vol-${isCftr ? 'danger' : 'accent'})" stroke="${isCftr ? 'var(--danger)' : 'var(--accent)'}" stroke-width="2.4" filter="url(#ps3d-shadow)"/>`,
          `<text x="430" y="142" text-anchor="middle" font-size="11.5" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${isCftr ? 'CFTR MONOMÉRICO (TMD1–NBD1–R–TMD2–NBD2)' : `MONÔMERO FUNCIONAL (${res.length} aa)`}</text>`,
          `<text x="430" y="164" text-anchor="middle" font-size="8.6" font-weight="700" font-family="var(--font-mono)" fill="${isCftr ? 'var(--danger)' : 'var(--muted)'}">${isCftr ? 'ΔF508: misfolding no NBD1 → retenção no RE e degradação (ERAD)' : 'Atua em nível terciário completo (não forma tetrâmero α₂β₂)'}</text>`,
          `<text x="430" y="274" text-anchor="middle" font-size="8.0" font-family="var(--font-mono)" fill="var(--muted)">A estrutura 4ª ocorre apenas em proteínas oligoméricas (≥2 subunidades polipeptídicas associadas).</text>`
        );
      } else if (isHemePath) {
        // Hemoglobina α₂β₂ volumétrica + Anel Porfirínico + HbS β₁→β₂ + Mini-Inset Hemácia
        const isSickle = model.isSickleMode;
        const drawTetramer = (cx, cy, tIdx = 0) => {
          const shift = (1 - dock) * 26;
          const flip = tIdx % 2 === 1;
          const subs = flip
            ? [
                { dx: 42 + shift, dy: -34 - shift * 0.6, lbl: 'α₁', fill: 'var(--accent)', vol: 'url(#ps3d-vol-accent)' },
                { dx: -42 - shift, dy: -34 - shift * 0.6, lbl: 'β₂', fill: isSickle ? 'var(--danger)' : 'var(--base-c)', vol: isSickle ? 'url(#ps3d-vol-danger)' : 'url(#ps3d-vol-lead)', hasPocket: isSickle },
                { dx: 42 + shift, dy: 34 + shift * 0.6, lbl: 'β₁', fill: isSickle ? 'var(--danger)' : 'var(--base-c)', vol: isSickle ? 'url(#ps3d-vol-danger)' : 'url(#ps3d-vol-lead)' },
                { dx: -42 - shift, dy: 34 + shift * 0.6, lbl: 'α₂', fill: 'var(--accent)', vol: 'url(#ps3d-vol-accent)' }
              ]
            : [
                { dx: -42 - shift, dy: -34 - shift * 0.6, lbl: 'α₁', fill: 'var(--accent)', vol: 'url(#ps3d-vol-accent)' },
                { dx: 42 + shift, dy: -34 - shift * 0.6, lbl: 'β₁', fill: isSickle ? 'var(--danger)' : 'var(--base-c)', vol: isSickle ? 'url(#ps3d-vol-danger)' : 'url(#ps3d-vol-lead)', hasVal6: isSickle },
                { dx: -42 - shift, dy: 34 + shift * 0.6, lbl: 'β₂', fill: isSickle ? 'var(--danger)' : 'var(--base-c)', vol: isSickle ? 'url(#ps3d-vol-danger)' : 'url(#ps3d-vol-lead)' },
                { dx: 42 + shift, dy: 34 + shift * 0.6, lbl: 'α₂', fill: 'var(--accent)', vol: 'url(#ps3d-vol-accent)' }
              ];
          subs.forEach((s) => {
            const sx = cx + s.dx;
            const sy = cy + s.dy;
            const hx = sx + 18;
            const hy = sy + 11;
            overlayParts.push(
              `<ellipse cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" rx="42" ry="32" fill="${s.vol}" stroke="${s.fill}" stroke-width="2.2" filter="url(#ps3d-shadow)"/>`,
              `<text x="${(sx - 5).toFixed(1)}" y="${(sy + 3).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" font-family="var(--font-mono)" fill="${s.fill}">${s.lbl}</text>`,
              // Anel porfirínico em losango + átomo Fe²⁺ esférico
              `<polygon points="${hx},${hy - 8} ${hx + 9},${hy} ${hx},${hy + 8} ${hx - 9},${hy}" fill="color-mix(in srgb, var(--base-g) 28%, var(--surface))" stroke="var(--base-g)" stroke-width="1.1"/>`
            );
            emit3dSphere(overlayParts, { cx: hx, cy: hy, r: 4.8, fill: 'url(#ps3d-bead-acid)', label: 'Fe', ink: '#fff', fontSize: 4.8 });
            if (s.hasVal6) {
              emit3dSphere(overlayParts, { cx: sx + 39, cy: sy, r: 8.6, fill: 'url(#ps3d-bead-danger)', label: 'V6', ink: '#fff', fontSize: 6.4 });
            }
            if (s.hasPocket) {
              overlayParts.push(`<path d="M ${(sx - 42).toFixed(1)} ${(sy - 10).toFixed(1)} C ${(sx - 32).toFixed(1)} ${(sy - 8).toFixed(1)}, ${(sx - 32).toFixed(1)} ${(sy + 8).toFixed(1)}, ${(sx - 42).toFixed(1)} ${(sy + 10).toFixed(1)}" fill="var(--bg)" stroke="var(--danger)" stroke-width="2"/>`);
            }
          });
        };

        if (isSickle) {
          drawTetramer(214, 174, 0);
          drawTetramer(514, 174, 1);
          overlayParts.push(`<line x1="306" y1="140" x2="424" y2="140" stroke="var(--danger)" stroke-width="3.2" stroke-dasharray="5 3"/>`);
          overlayParts.push(`<polygon points="418,135 428,140 418,145" fill="var(--danger)"/>`);
          overlayParts.push(`<text x="364" y="130" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">Val6 → bolso β₂</text>`);
          overlayParts.push(`<text x="614" y="144" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">··· fibra 14-fil.</text>`);
          overlayParts.push(`<text x="430" y="272" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">POLIMERIZAÇÃO DE DESOXI-HbS: Val6 (cadeia β₁) encaixa no bolso Phe85/Leu88 (cadeia β₂ vizinha)</text>`);
        } else {
          drawTetramer(208, 174, 0);
          drawTetramer(510, 174, 0);
          overlayParts.push(`<text x="430" y="272" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">TETRÂMEROS HbA SOLÚVEIS (Glu6 polar carregado negativamente repele agregação anômala)</text>`);
        }

        // Mini-Inset Hemácia (RBC): Bicôncava normal vs Foice rígida (canto superior direito sem colisão)
        overlayParts.push(`<rect x="720" y="42" width="122" height="104" rx="10" fill="var(--surface)" stroke="${isSickle ? 'var(--danger)' : 'var(--accent)'}" stroke-width="1.3" filter="url(#ps3d-shadow)"/>`);
        overlayParts.push(`<text x="781" y="57" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="${isSickle ? 'var(--danger)' : 'var(--accent)'}">NÍVEL CELULAR</text>`);
        if (isSickle) {
          overlayParts.push(
            `<path d="M 744 106 C 752 68, 794 64, 818 82 C 792 84, 770 96, 764 114 C 756 116, 746 113, 744 106 Z" fill="url(#ps3d-rbc-healthy)" stroke="var(--danger)" stroke-width="1.5"/>`,
            `<line x1="758" y1="98" x2="798" y2="80" stroke="#ffffff" stroke-width="1.1" opacity="0.45"/>`,
            `<text x="781" y="134" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">Hemácia em foice</text>`
          );
        } else {
          overlayParts.push(
            `<ellipse cx="781" cy="92" rx="30" ry="20" fill="url(#ps3d-rbc-healthy)" stroke="var(--danger)" stroke-width="1.3"/>`,
            `<ellipse cx="781" cy="92" rx="14" ry="8.5" fill="color-mix(in srgb, var(--danger) 58%, #090d16)" opacity="0.52"/>`,
            `<text x="781" y="134" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">Hemácia normal</text>`
          );
        }

        overlayParts.push(`<text x="430" y="294" text-anchor="middle" font-size="7.6" font-family="var(--font-mono)" fill="var(--muted)">Cada tetrâmero α₂β₂ coordena 4 Heme (Fe²⁺) · Nota: Posição 6 madura (Glu6Val) = Posição 7 (p.Glu7Val) com Met1 inicial.</text>`);
        if (isSickle && !isBasic) {
          const rtTag = st.allostericT > 0.05
            ? ` · R→T (${Math.round(st.allostericT * 100)}% desoxi-T)`
            : '';
          overlayParts.push(`<text x="430" y="314" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">ESTADO T (DESOXI-HbS, BAIXA pO₂)${rtTag}: transição alostérica R→T expõe o bolso hidrofóbico Ala70/Phe85/Leu88 na cadeia β₂ vizinha.</text>`);
        }
      }
      overlayParts.push(`</g>`);
    }

    psPool.renderStaticLayer('bg', 'static-v1', () => bgParts.join(''));
    psPool.patchLayer('under', () => underParts.join(''));
    psPool.patchLayer('morphBack', () => morphBackParts.join(''));
    psPool.patchLayer('morphFront', () => morphFrontParts.join(''));
    psPool.patchLayer('overlay', () => overlayParts.join(''));
    syncThermalLoop();
  };

  const animateToProgress = (targetP, { durationMs = null } = {}) => {
    stopAnim();
    stopThermal();
    const fromP = st.progress;
    const clamped = Math.max(0, Math.min(300, targetP));
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce || Math.abs(clamped - fromP) < 1) {
      st.progress = clamped;
      renderSvg();
      return;
    }
    const dur = durationMs ?? Math.min(2600, Math.max(420, Math.abs(clamped - fromP) * 8.5));
    const startT = performance.now();
    const tick = (now) => {
      const f = Math.min(1, (now - startT) / dur);
      const ease = f * f * (3 - 2 * f);
      st.progress = fromP + (clamped - fromP) * ease;
      renderSvg();
      if (f < 1) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        st.rafId = 0;
        st.progress = clamped;
        renderSvg();
      }
    };
    st.rafId = requestAnimationFrame(tick);
  };

  const togglePlay = () => {
    if (st.playing) {
      stopAnim();
      syncThermalLoop();
      return;
    }
    stopThermal();
    if (st.progress >= 298) st.progress = 0;
    st.playing = true;
    if (playBtn) {
      playBtn.innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i> Pausar';
      hydrateIcons(playBtn);
    }
    const startP = st.progress;
    const startT = performance.now();
    const speedMult = Number(speedSel?.value || getPref('proteinSynthesis.animSpeedMult', '1')) || 1;
    const totalMs = 5400 / Math.max(0.5, Math.min(2, speedMult));
    const tick = (now) => {
      if (!st.playing) return;
      const frac = (now - startT) / (totalMs * ((300 - startP) / 300 || 1));
      st.progress = Math.min(300, startP + (300 - startP) * frac);
      renderSvg();
      if (st.progress < 300) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        stopAnim();
        syncThermalLoop();
      }
    };
    st.rafId = requestAnimationFrame(tick);
  };

  tabsRoot?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-prot-level]');
    if (!btn) return;
    const lv = Number(btn.dataset.protLevel) || 1;
    stopAnim();
    stopThermal();
    st.renatureNote = '';
    const targetP = levelTargets[lv] ?? 0;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || document.body.classList.contains('reduce-motion');
    if (reduce) {
      st.progress = targetP;
      renderSvg();
      return;
    }
    // Inicia dentro da janela visual do nível (incl. 4ª Ordem) para controles imediatos + morphing suave
    const settleFrom = Math.max(0, Math.min(300, targetP + (st.progress > targetP ? 14 : -14)));
    st.progress = settleFrom;
    renderSvg();
    animateToProgress(targetP, { durationMs: 280 });
  });
  bindAccessibleTablist(tabsRoot, '[data-prot-level]');

  // Toggle interativo no SVG da Folha-β (Antiparalela ↔ Paralela)
  svgEl?.addEventListener('click', (e) => {
    const hit = e.target.closest?.('[data-prot-beta-mode]');
    if (hit) {
      st.betaMode = st.betaMode === 'anti' ? 'para' : 'anti';
      renderSvg();
    }
  });
  svgEl?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const hit = e.target.closest?.('[data-prot-beta-mode]');
    if (hit) {
      e.preventDefault();
      st.betaMode = st.betaMode === 'anti' ? 'para' : 'anti';
      renderSvg();
    }
  });

  presetSel?.addEventListener('change', () => {
    st.preset = presetSel.value || 'workbench';
    resetDenatState();
    if (st.preset === 'hemoglobin') st.forceHbS = false;
    renderSvg();
  });

  tempSlider?.addEventListener('input', () => {
    st.tempC = Number(tempSlider.value);
    st.renatureNote = '';
    if (tempValEl) tempValEl.textContent = `${st.tempC} °C`;
    renderSvg();
  });
  phSlider?.addEventListener('input', () => {
    st.pH = Number(phSlider.value);
    st.renatureNote = '';
    if (phValEl) phValEl.textContent = st.pH.toFixed(1);
    renderSvg();
  });
  dttToggle?.addEventListener('change', () => {
    st.hasDtt = Boolean(dttToggle.checked);
    st.renatureNote = '';
    renderSvg();
  });
  ureaToggle?.addEventListener('change', () => {
    st.hasUrea = Boolean(ureaToggle.checked);
    st.renatureNote = '';
    renderSvg();
  });

  renatureBtn?.addEventListener('click', () => {
    const hadDtt = st.hasDtt;
    const startTemp = st.tempC;
    const startPh = st.pH;
    st.hasDtt = false;
    st.hasUrea = false;
    if (dttToggle) dttToggle.checked = false;
    if (ureaToggle) ureaToggle.checked = false;
    st.renatureNote = (st.preset === 'insulin' && hadDtt)
      ? '(Nota: insulina madura sem peptídeo C não renatura eficientemente in vitro após DTT, ao contrário da RNase A de Anfinsen.)'
      : '';

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce || (Math.abs(startTemp - 37) < 0.5 && Math.abs(startPh - 7.4) < 0.1)) {
      st.tempC = 37;
      st.pH = 7.4;
      if (tempSlider) tempSlider.value = '37';
      if (tempValEl) tempValEl.textContent = '37 °C';
      if (phSlider) phSlider.value = '7.4';
      if (phValEl) phValEl.textContent = '7.4';
      renderSvg();
      return;
    }

    stopAnim();
    stopThermal();
    const startT = performance.now();
    const dur = 800;
    const tickRefold = (now) => {
      const f = Math.min(1, (now - startT) / dur);
      const ease = f * f * (3 - 2 * f);
      st.tempC = Math.round(startTemp + (37 - startTemp) * ease);
      st.pH = Number((startPh + (7.4 - startPh) * ease).toFixed(1));
      if (tempSlider) tempSlider.value = String(st.tempC);
      if (tempValEl) tempValEl.textContent = `${st.tempC} °C`;
      if (phSlider) phSlider.value = String(st.pH);
      if (phValEl) phValEl.textContent = st.pH.toFixed(1);
      renderSvg();
      if (f < 1) {
        st.rafId = requestAnimationFrame(tickRefold);
      } else {
        st.rafId = 0;
        st.tempC = 37;
        st.pH = 7.4;
        if (tempSlider) tempSlider.value = '37';
        if (tempValEl) tempValEl.textContent = '37 °C';
        if (phSlider) phSlider.value = '7.4';
        if (phValEl) phValEl.textContent = '7.4';
        renderSvg();
      }
    };
    st.rafId = requestAnimationFrame(tickRefold);
  });

  hbaBtn?.addEventListener('click', () => {
    st.forceHbS = false;
    if (st.preset === 'workbench') st.preset = 'hemoglobin';
    if (presetSel) presetSel.value = st.preset;
    renderSvg();
  });
  hbsBtn?.addEventListener('click', () => {
    st.forceHbS = true;
    if (st.preset === 'workbench') st.preset = 'hemoglobin';
    if (presetSel) presetSel.value = st.preset;
    renderSvg();
  });

  cureHbsBtn?.addEventListener('click', () => {
    stopAnim();
    stopThermal();
    cancelAllTts();
    if (dialog.open) dialog.close();
    onCureHbS?.();
  });

  // Micro-predição POE (antes de aquecer a 85 °C)
  poeCard?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-prot-poe]');
    if (!btn) return;
    const ans = btn.dataset.protPoe;
    const ok = ans === 'intact';
    poeCard.querySelectorAll('[data-prot-poe]').forEach((b) => {
      b.disabled = true;
      b.classList.toggle('is-correct', b.dataset.protPoe === 'intact');
      if (!ok && b === btn) b.classList.add('is-wrong');
    });
    if (poeFbEl) {
      poeFbEl.textContent = ok
        ? '✓ Exato! Veja a 85 °C: o glóbulo agita e desdobra, enquanto as ligações peptídicas (1ª) ficam 100% intactas.'
        : '✗ Quase! Observe agora a 85 °C: apenas a forma 3D desdobra; o calor não quebra as ligações peptídicas da 1ª ordem!';
      poeFbEl.hidden = false;
    }
    st.tempC = 85;
    if (tempSlider) tempSlider.value = '85';
    if (tempValEl) tempValEl.textContent = '85 °C';
    renderSvg();
  });

  // Mini-POE 4ª Ordem (Alosteria R→T na HbS com animação R→T ao responder)
  const animateAllostericRT = () => {
    if (st.allostericRaf) cancelAnimationFrame(st.allostericRaf);
    const reduce = document.body?.classList.contains('reduce-motion') || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce) {
      st.allostericT = 1;
      renderSvg();
      return;
    }
    const startT = performance.now();
    const dur = 680;
    const stepRT = (now) => {
      const f = Math.min(1, (now - startT) / dur);
      st.allostericT = f * f * (3 - 2 * f);
      renderSvg();
      if (f < 1) st.allostericRaf = requestAnimationFrame(stepRT);
      else st.allostericRaf = 0;
    };
    st.allostericRaf = requestAnimationFrame(stepRT);
  };
  hbsPoeCard?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-prot-hbs-poe]');
    if (!btn) return;
    const ans = btn.dataset.protHbsPoe;
    const ok = ans === 'rt';
    hbsPoeCard.querySelectorAll('[data-prot-hbs-poe]').forEach((b) => {
      b.disabled = true;
      b.classList.toggle('is-correct', b.dataset.protHbsPoe === 'rt');
      if (!ok && b === btn) b.classList.add('is-wrong');
    });
    if (hbsPoeFb) {
      hbsPoeFb.textContent = ok
        ? '✓ Correto! Sem O₂, a HbS assume o estado T (desoxi), expondo o bolso Ala70/Phe85/Leu88 em β₂ para o encaixe hidrofóbico de Val6.'
        : '✗ Não: ligações peptídicas permanecem intactas. A hipóxia favorece o estado T (desoxi-HbS), expondo o bolso hidrofóbico na subunidade β vizinha!';
      hbsPoeFb.hidden = false;
    }
    animateAllostericRT();
  });

  // Resíduos clicáveis na Estrutura Proteica → abre modal 2D do Aminoácido (openAaDialog)
  const inspectResidueFromEvent = (target) => {
    const hit = target?.closest?.('[data-prot-res-idx]');
    if (!hit || !onInspectAa) return false;
    const idx = Number(hit.dataset.protResIdx);
    const aa = st.lastResidues?.[idx];
    if (!aa) return false;
    onInspectAa({
      aa: aa.aa,
      abbr: aa.abbr,
      name: aa.name || aa.abbr,
      type: aa.type || 'Apolar',
      kd: aa.kd ?? 0,
      mw: aa.mw ?? 110,
      codon: aa.codon || ''
    });
    return true;
  };
  svgEl?.addEventListener('click', (e) => inspectResidueFromEvent(e.target));
  svgEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (inspectResidueFromEvent(e.target)) e.preventDefault();
    }
  });

  const openProtCheckpoint = () => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const pool = getCheckpointsForLayer(PROT_CHECKPOINTS, layer);
    const q = pool[st.cpIdx % pool.length];
    st.cpIdx++;
    cpQEl.textContent = q.question;
    cpOptsEl.textContent = '';
    cpFbEl.hidden = true;
    cpFbEl.textContent = '';
    q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beta-btn-secondary';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        cpOptsEl.querySelectorAll('button').forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.correct) b.classList.add('is-correct');
          else if (bi === i) b.classList.add('is-wrong');
        });
        cpFbEl.textContent = (i === q.correct ? '✓ Correto! ' : '✗ Revise: ') + q.explain;
        cpFbEl.hidden = false;
      });
      cpOptsEl.appendChild(btn);
    });
    cpCard.hidden = false;
  };
  challengeBtn?.addEventListener('click', openProtCheckpoint);
  cpCloseBtn?.addEventListener('click', () => { if (cpCard) cpCard.hidden = true; });

  scrubber?.addEventListener('input', () => {
    stopAnim();
    st.renatureNote = '';
    st.progress = Number(scrubber.value) || 0;
    renderSvg();
  });
  playBtn?.addEventListener('click', togglePlay);
  prevBtn?.addEventListener('click', () => { st.renatureNote = ''; animateToProgress(levelTargets[Math.max(1, st.level - 1)]); });
  nextBtn?.addEventListener('click', () => { st.renatureNote = ''; animateToProgress(levelTargets[Math.min(4, st.level + 1)]); });
  resetBtn?.addEventListener('click', () => { st.renatureNote = ''; animateToProgress(0); });

  createStudioTransport({
    rootEl: dialog,
    speedSelectEl: speedSel,
    initialSpeedMult: Number(getPref('proteinSynthesis.animSpeedMult', '1')) || 1,
    onTogglePlay: togglePlay,
    onStepPrev: () => { st.renatureNote = ''; animateToProgress(levelTargets[Math.max(1, st.level - 1)]); },
    onStepNext: () => { st.renatureNote = ''; animateToProgress(levelTargets[Math.min(4, st.level + 1)]); },
    onReset: () => { st.renatureNote = ''; animateToProgress(0); }
  });

  bindTtsButton(ttsBtn, () => st.lastStatusText);
  closeBtn?.addEventListener('click', () => { stopAnim(); stopThermal(); cancelAllTts(); dialog.close(); });
  dialog.addEventListener('close', () => { stopAnim(); stopThermal(); cancelAllTts(); });

  return {
    openModal: (initialLevel = 1) => {
      stopAnim();
      stopThermal();
      st.preset = 'workbench';
      st.forceHbS = false;
      resetDenatState();
      if (presetSel) presetSel.value = 'workbench';
      st.progress = levelTargets[initialLevel] ?? 0;
      if (poeCard) {
        poeCard.querySelectorAll('[data-prot-poe]').forEach((b) => {
          b.disabled = false;
          b.classList.remove('is-correct', 'is-wrong');
        });
      }
      if (poeFbEl) { poeFbEl.hidden = true; poeFbEl.textContent = ''; }
      if (hbsPoeCard) {
        hbsPoeCard.querySelectorAll('[data-prot-hbs-poe]').forEach((b) => {
          b.disabled = false;
          b.classList.remove('is-correct', 'is-wrong');
        });
      }
      if (hbsPoeFb) { hbsPoeFb.hidden = true; hbsPoeFb.textContent = ''; }
      if (cpCard) cpCard.hidden = true;
      if (!dialog.open) dialog.showModal();
      renderSvg();
    },
    refresh: () => {
      if (dialog.open) renderSvg();
    },
    purgeStage: () => {
      stopAnim();
      stopThermal();
      cancelAllTts();
      psPool?.clear();
      dataMemo.invalidate();
    }
  };
}
