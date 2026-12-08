/**
 * assets/js/beta/protein_structure_studio.js
 * Estúdio Interativo dos 4 Níveis Estruturais das Cadeias Polipeptídicas:
 * - 1ª Primária (ligação peptídica planar trans ω≈180°, rotação φ/ψ e sequência N→C)
 * - 2ª Secundária (α-hélice i→i+4, folha-β antiparalela e propensão Chou-Fasman da Bancada)
 * - 3ª Terciária (efeito hidrofóbico, pontes S–S, salinas e simulador de desnaturação/Anfinsen)
 * - 4ª Quaternária (Hemoglobina α₂β₂ HbA solúvel vs HbS fibrosa, Insulina A+B e Colágeno tripla-hélice)
 */

import { hydrateIcons } from './icons.js';
import { bindTtsButton, cancelAllTts, bindAccessibleTablist } from './a11y_tts.js';
import {
  resolveStructureModel,
  predictSecondaryStructure,
  analyzeTertiaryForces
} from './protein_structure_engine.js';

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

export function initProteinStructureController({ getContext } = {}) {
  const dialog = document.getElementById('protein-structure-dialog');
  if (!dialog) return null;

  const presetSel = document.getElementById('prot-preset-select');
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
  const hbBox = document.getElementById('prot-hb-box');
  const hbaBtn = document.getElementById('prot-hba-btn');
  const hbsBtn = document.getElementById('prot-hbs-btn');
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
    tempC: 37,
    pH: 7.4,
    hasDtt: false,
    hasUrea: false,
    forceHbS: false,
    lastStatusText: ''
  };

  const levelTargets = { 1: 0, 2: 100, 3: 200, 4: 300 };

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

  const computeCurrentData = () => {
    const analysis = getContext?.()?.analysis || null;
    const model = resolveStructureModel(st.preset, analysis, { forceSickleVariant: st.forceHbS });
    const ss = predictSecondaryStructure(model.residues);
    const forces = analyzeTertiaryForces(model.residues, {
      tempC: st.tempC,
      pH: st.pH,
      hasDtt: st.hasDtt,
      hasUrea: st.hasUrea
    });
    return { model, ss, forces };
  };

  const renderSvg = () => {
    if (!svgEl) return;
    const { model, ss, forces } = computeCurrentData();
    const res = model.residues;
    const p = Math.max(0, Math.min(300, st.progress));
    const activeLevel = p < 50 ? 1 : (p < 150 ? 2 : (p < 250 ? 3 : 4));
    st.level = activeLevel;

    // Atualiza UI de abas e caixas contextuais
    tabsRoot?.querySelectorAll('[data-prot-level]').forEach((btn) => {
      const lv = Number(btn.dataset.protLevel);
      const isAct = lv === activeLevel;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    if (denatBox) denatBox.hidden = activeLevel !== 3;
    if (hbBox) hbBox.hidden = activeLevel !== 4 || (model.key !== 'hemoglobin' && !model.isHemoglobinLike);

    if (hudModelEl) hudModelEl.textContent = model.label;
    if (hudBondsEl) hudBondsEl.textContent = 'Ligações Peptídicas (1ª): 100% Intactas';
    if (hudFoldEl) {
      hudFoldEl.textContent = activeLevel >= 3
        ? `Enovelamento Nativo: ${forces.foldedPct}%`
        : `α-Hélice ${ss.pctAlpha}% · Folha-β ${ss.pctBeta}% · Volta/Coil ${ss.pctTurnCoil}%`;
    }
    if (scrubber) scrubber.value = String(Math.round(p));
    if (scrubberLabel) scrubberLabel.textContent = `Dobramento: ${activeLevel}ª Ordem (${Math.round((p / 300) * 100)}%)`;

    if (hbaBtn && hbsBtn) {
      hbaBtn.classList.toggle('active', !model.isSickleMode);
      hbaBtn.setAttribute('aria-pressed', String(!model.isSickleMode));
      hbsBtn.classList.toggle('active', model.isSickleMode);
      hbsBtn.setAttribute('aria-pressed', String(model.isSickleMode));
    }

    const levelNotes = {
      1: `1ª Ordem (Primária): sequência covalente N→C (${res.length} aa). A ligação peptídica –C(=O)–NH– tem ~40% caráter de dupla ligação (planar trans, ω≈180°), limitando a rotação às ligações φ e ψ.`,
      2: `2ª Ordem (Secundária): pontes de hidrogênio regulares do backbone (C=O···H–N). Predição Chou-Fasman da sequência: ${ss.pctAlpha}% α-Hélice (i→i+4), ${ss.pctBeta}% Folha-β e ${ss.pctTurnCoil}% Voltas/Alças (Pro quebra hélice).`,
      3: `3ª Ordem (Terciária): ${forces.statusSummary}`,
      4: `4ª Ordem (Quaternária): ${model.quaternaryTitle} — ${model.quaternaryDesc}`
    };
    st.lastStatusText = levelNotes[activeLevel];
    if (statusEl) statusEl.textContent = st.lastStatusText;

    const W = 860;
    const H = 340;
    const parts = [];
    parts.push(`<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="12" fill="var(--bg)" stroke="var(--border)" stroke-width="1"/>`);

    // Fator contínuo de cada etapa
    const t2 = smoothstep(30, 100, p);
    const t3 = smoothstep(130, 200, p);
    const t4 = smoothstep(220, 295, p);

    // ─── CENA 1: ESTRUTURA PRIMÁRIA + LIGAÇÃO PEPTÍDICA PLANAR ───
    if (p < 75) {
      const op1 = 1 - smoothstep(45, 75, p);
      const showRes = res.slice(0, 18);
      const count = Math.max(1, showRes.length);
      const startX = 68;
      const spanW = 720;
      const stepX = count > 1 ? spanW / (count - 1) : 0;
      const yChain = 88;
      parts.push(`<g opacity="${op1.toFixed(2)}">`);
      parts.push(`<text x="24" y="28" font-size="10.2" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">1ª ORDEM — SEQUÊNCIA LINEAR COVALENTE (N-TERMINAL H₃N⁺ → C-TERMINAL COO⁻)</text>`);
      parts.push(`<line x1="${startX}" y1="${yChain}" x2="${startX + spanW}" y2="${yChain}" stroke="var(--fg)" stroke-width="3.2" stroke-linecap="round" opacity="0.72"/>`);
      parts.push(`<text x="26" y="${yChain + 4}" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">H₃N⁺</text>`);
      parts.push(`<text x="802" y="${yChain + 4}" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">COO⁻</text>`);
      showRes.forEach((r, i) => {
        const cx = count === 1 ? 430 : startX + i * stepX;
        const cy = yChain + Math.sin(i * 0.7) * 6 * (1 - t2 * 0.5);
        const col = classColor(r.type);
        if (i < count - 1) {
          const nx = startX + (i + 1) * stepX;
          parts.push(`<text x="${((cx + nx) * 0.5).toFixed(1)}" y="${yChain - 14}" text-anchor="middle" font-size="6.8" font-family="var(--font-mono)" fill="var(--muted)">ω</text>`);
        }
        parts.push(
          `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="15" fill="${col}" stroke="var(--surface)" stroke-width="2"/>`,
          `<text x="${cx.toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="middle" font-size="10.2" font-weight="800" font-family="var(--font-mono)" fill="#fff">${r.aa}</text>`,
          `<text x="${cx.toFixed(1)}" y="${(cy + 27).toFixed(1)}" text-anchor="middle" font-size="6.9" font-family="var(--font-mono)" fill="var(--muted)">${i + 1}·${r.abbr}</text>`
        );
      });
      // Caixa ampliada da Ligação Peptídica Planar (embaixo)
      parts.push(
        `<rect x="64" y="148" width="732" height="168" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>`,
        `<text x="84" y="170" font-size="9.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">ZOOM QUÍMICO: LIGAÇÃO PEPTÍDICA PLANAR –Cα–C(=O)–NH–Cα– (ω ≈ 180° TRANS)</text>`,
        `<rect x="334" y="186" width="166" height="84" rx="10" fill="color-mix(in srgb, var(--accent) 10%, var(--bg))" stroke="var(--accent)" stroke-width="1.4" stroke-dasharray="4 3"/>`,
        `<text x="417" y="201" text-anchor="middle" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)">Plano Amida Rígido (~40% C=N)</text>`,
        `<line x1="170" y1="234" x2="265" y2="234" stroke="var(--fg)" stroke-width="2.4"/>`,
        `<line x1="265" y1="234" x2="365" y2="234" stroke="var(--fg)" stroke-width="2.6"/>`,
        `<line x1="365" y1="234" x2="465" y2="234" stroke="var(--accent)" stroke-width="3.6"/>`,
        `<line x1="465" y1="234" x2="565" y2="234" stroke="var(--fg)" stroke-width="2.6"/>`,
        `<line x1="565" y1="234" x2="660" y2="234" stroke="var(--fg)" stroke-width="2.4"/>`,
        // Dupla ligação C=O para cima e N-H para baixo (geometria trans)
        `<line x1="363" y1="230" x2="363" y2="208" stroke="var(--danger)" stroke-width="2"/>`,
        `<line x1="367" y1="230" x2="367" y2="208" stroke="var(--danger)" stroke-width="2"/>`,
        `<line x1="465" y1="236" x2="465" y2="256" stroke="var(--base-a)" stroke-width="2"/>`,
        `<circle cx="265" cy="234" r="14" fill="var(--base-t)" stroke="var(--surface)" stroke-width="1.5"/>`,
        `<text x="265" y="238" text-anchor="middle" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="#fff">Cα₁</text>`,
        `<circle cx="365" cy="234" r="13" fill="var(--surface)" stroke="var(--fg)" stroke-width="1.8"/>`,
        `<text x="365" y="238" text-anchor="middle" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">C</text>`,
        `<text x="365" y="203" text-anchor="middle" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">O</text>`,
        `<circle cx="465" cy="234" r="13" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.8"/>`,
        `<text x="465" y="238" text-anchor="middle" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">N</text>`,
        `<text x="465" y="266" text-anchor="middle" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="var(--base-a)">H</text>`,
        `<circle cx="565" cy="234" r="14" fill="var(--base-c)" stroke="var(--surface)" stroke-width="1.5"/>`,
        `<text x="565" y="238" text-anchor="middle" font-size="9" font-weight="800" font-family="var(--font-mono)" fill="#fff">Cα₂</text>`,
        `<text x="215" y="224" text-anchor="middle" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">↻ φ (N–Cα)</text>`,
        `<text x="615" y="224" text-anchor="middle" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">↻ ψ (Cα–C)</text>`,
        `<text x="430" y="299" text-anchor="middle" font-size="8.0" font-family="var(--font-mono)" fill="var(--muted)">Condensação por desidratação (−H₂O) · Grupos R (R₁, R₂) opostos minimizam impedimento estérico</text>`,
        `</g>`
      );
    }

    // ─── CENA 2: ESTRUTURA SECUNDÁRIA (α-HÉLICE & FOLHA-β + CHOU-FASMAN) ───
    if (p >= 45 && p < 175) {
      const op2 = smoothstep(45, 78, p) * (1 - smoothstep(145, 175, p));
      const fold2 = smoothstep(55, 105, p);
      parts.push(`<g opacity="${op2.toFixed(2)}">`);
      parts.push(`<text x="24" y="28" font-size="10.2" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">2ª ORDEM — PONTES H DE BACKBONE (C=O ··· H–N): α-HÉLICE &amp; FOLHA-β</text>`);

      // Card Esquerdo: α-Hélice dextrogira (3.6 aa/volta, passo 5.4 Å, i -> i+4)
      parts.push(`<rect x="26" y="42" width="394" height="202" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>`);
      parts.push(`<text x="42" y="63" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">α-HÉLICE DEXTROGIRA (3,6 aa/volta · 5,4 Å)</text>`);
      const hPts = [];
      for (let k = 0; k <= 40; k++) {
        const u = k / 40;
        const hx = 68 + u * 310;
        const hy = 134 - 34 * fold2 * Math.sin(u * Math.PI * 5.2);
        hPts.push([hx, hy, Math.cos(u * Math.PI * 5.2)]);
      }
      const dH = `M ${hPts.map(pt => `${pt[0].toFixed(1)} ${pt[1].toFixed(1)}`).join(' L ')}`;
      // Pontes H i -> i+4 (verticais no eixo da hélice)
      if (fold2 > 0.35) {
        [108, 168, 228, 288, 342].forEach((hx) => {
          parts.push(`<line x1="${hx}" y1="104" x2="${hx + 18}" y2="164" stroke="var(--supercoil)" stroke-width="1.6" stroke-dasharray="3 2.5" opacity="${fold2.toFixed(2)}"/>`);
        });
      }
      parts.push(`<path d="${dH}" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity="0.22"/>`);
      parts.push(`<path d="${dH}" fill="none" stroke="var(--accent)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`);
      // Resíduos da sequência ativa distribuídos na hélice (Pro destacado como quebrador!)
      const alphaSample = ss.items.slice(0, 10);
      alphaSample.forEach((r, idx) => {
        const u = (idx + 0.5) / Math.max(1, alphaSample.length);
        const rx = 68 + u * 310;
        const ry = 134 - 34 * fold2 * Math.sin(u * Math.PI * 5.2);
        const isPro = r.aa === 'P';
        parts.push(
          `<circle cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" r="9.5" fill="${classColor(r.type)}" stroke="${isPro ? 'var(--danger)' : 'var(--surface)'}" stroke-width="${isPro ? 2.2 : 1.3}"/>`,
          `<text x="${rx.toFixed(1)}" y="${(ry + 3.2).toFixed(1)}" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="#fff">${r.aa}</text>`
        );
      });
      parts.push(`<text x="223" y="216" text-anchor="middle" font-size="7.6" font-family="var(--font-mono)" fill="var(--muted)">Pontes H C=O(i)···H–N(i+4) · Pro (anel rígido) quebra a hélice</text>`);

      // Card Direito: Folha-β Antiparalela
      parts.push(`<rect x="438" y="42" width="396" height="202" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>`);
      parts.push(`<text x="454" y="63" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-c)">FOLHA-β PREGUEADA ANTIPARALELA</text>`);
      const strandYs = [96, 140, 184];
      strandYs.forEach((sy, sIdx) => {
        const isRight = sIdx % 2 === 0;
        const x0 = 490;
        const x1 = 766;
        parts.push(`<line x1="${x0}" y1="${sy}" x2="${x1}" y2="${sy}" stroke="var(--base-c)" stroke-width="7.5" stroke-linecap="round" opacity="0.88"/>`);
        const tipX = isRight ? x1 + 14 : x0 - 14;
        const baseX = isRight ? x1 - 4 : x0 + 4;
        parts.push(`<polygon points="${baseX},${sy - 8} ${tipX},${sy} ${baseX},${sy + 8}" fill="var(--base-c)"/>`);
        parts.push(`<text x="${isRight ? x0 - 18 : x1 + 18}" y="${sy + 3}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${isRight ? 'N→' : '←N'}</text>`);
        if (sIdx < 2 && fold2 > 0.35) {
          [530, 588, 648, 708].forEach((hx) => {
            parts.push(`<line x1="${hx}" y1="${sy + 5}" x2="${hx}" y2="${sy + 39}" stroke="var(--supercoil)" stroke-width="1.8" stroke-dasharray="3 2" opacity="${fold2.toFixed(2)}"/>`);
          });
        }
      });
      parts.push(`<text x="636" y="216" text-anchor="middle" font-size="7.6" font-family="var(--font-mono)" fill="var(--muted)">Ligações H inter-fitas colineares · Cadeias R alternam acima/abaixo</text>`);

      // Faixa Inferior: Análise Dinâmica Chou-Fasman da Sequência Ativa
      parts.push(`<rect x="26" y="256" width="808" height="64" rx="10" fill="var(--surface)" stroke="var(--border)" stroke-width="1.1"/>`);
      parts.push(`<text x="42" y="275" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">PREDIÇÃO CHOU-FASMAN DA SEQUÊNCIA ATIVA (${res.length} aa · Pα=${ss.meanPa} · Pβ=${ss.meanPb})</text>`);
      const barW = 776;
      const wA = Math.max(0, (ss.pctAlpha / 100) * barW);
      const wB = Math.max(0, (ss.pctBeta / 100) * barW);
      const wT = Math.max(0, barW - wA - wB);
      parts.push(
        `<rect x="42" y="286" width="${wA.toFixed(1)}" height="18" rx="4" fill="var(--accent)"/>`,
        `<rect x="${(42 + wA).toFixed(1)}" y="286" width="${wB.toFixed(1)}" height="18" rx="4" fill="var(--base-c)"/>`,
        `<rect x="${(42 + wA + wB).toFixed(1)}" y="286" width="${wT.toFixed(1)}" height="18" rx="4" fill="var(--muted)" opacity="0.45"/>`,
        `<text x="42" y="315" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)">■ α-Hélice: ${ss.pctAlpha}%</text>`,
        `<text x="210" y="315" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--base-c)">■ Folha-β: ${ss.pctBeta}%</text>`,
        `<text x="370" y="315" font-size="7.4" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">■ Volta-β / Coil: ${ss.pctTurnCoil}%</text>`
      );
      parts.push(`</g>`);
    }

    // ─── CENA 3: ESTRUTURA TERCIÁRIA 3D + SIMULADOR DE DESNATURAÇÃO ───
    if (p >= 145 && p < 270) {
      const op3 = smoothstep(145, 178, p) * (1 - smoothstep(240, 270, p));
      const foldNative = (forces.foldedPct / 100) * smoothstep(145, 200, p);
      const unfold = 1 - foldNative;
      parts.push(`<g opacity="${op3.toFixed(2)}">`);
      parts.push(`<text x="24" y="28" font-size="10.2" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">3ª ORDEM — ENOVELAMENTO GLOBULAR 3D (NÚCLEO HIDROFÓBICO · PONTES S–S · SALINAS)</text>`);

      // Glóbulo à esquerda (cx=280, cy=178): transita continuamente entre glóbulo compacto e novelo desnaturado!
      const gcx = 280;
      const gcy = 182;
      const rxGlob = 112 + unfold * 90;
      const ryGlob = 98 - unfold * 32;
      parts.push(`<ellipse cx="${gcx}" cy="${gcy}" rx="${rxGlob.toFixed(1)}" ry="${ryGlob.toFixed(1)}" fill="color-mix(in srgb, var(--accent) ${(10 * foldNative + 3).toFixed(0)}%, var(--surface))" stroke="${foldNative > 0.45 ? 'var(--accent)' : 'var(--danger)'}" stroke-width="2" stroke-dasharray="${foldNative > 0.65 ? 'none' : '6 4'}"/>`);
      if (foldNative > 0.35) {
        parts.push(`<ellipse cx="${gcx}" cy="${gcy}" rx="${(58 * foldNative).toFixed(1)}" ry="${(46 * foldNative).toFixed(1)}" fill="color-mix(in srgb, var(--base-t) 22%, var(--surface))" stroke="var(--base-t)" stroke-width="1.3" stroke-dasharray="4 3" opacity="${foldNative.toFixed(2)}"/>`);
        parts.push(`<text x="${gcx}" y="${gcy + 3}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--base-t)" opacity="${foldNative.toFixed(2)}">Núcleo Apolar (KD ${forces.gravy})</text>`);
      }

      // Posições contínuas dos resíduos (dobrado em órbita globular <-> estendido em cadeia desnaturada mantendo ligações peptídicas!)
      const showRes3 = res.slice(0, 16);
      const pts3 = showRes3.map((r, i) => {
        const u = showRes3.length > 1 ? i / (showRes3.length - 1) : 0.5;
        // Posição nativa (espiral/glóbulo onde hidrofóbicos ficam mais centrais)
        const isHydro = r.kd >= 1.2;
        const radNat = isHydro ? 38 + (i % 3) * 10 : 82 + (i % 2) * 14;
        const angNat = i * 1.45 + 0.4;
        const natX = gcx + Math.cos(angNat) * radNat * 1.08;
        const natY = gcy + Math.sin(angNat) * radNat * 0.88;
        // Posição desnaturada (novelo aleatório estendido, ligações peptídicas intactas!)
        const denX = 88 + u * 384;
        const denY = gcy + Math.sin(i * 1.7 + st.tempC * 0.05) * 42;
        return {
          x: natX * foldNative + denX * unfold,
          y: natY * foldNative + denY * unfold,
          r
        };
      });

      // Backbone covalente (SEMPRE 100% contínuo!)
      if (pts3.length > 1) {
        const path3 = `M ${pts3.map(pt => `${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' L ')}`;
        parts.push(`<path d="${path3}" fill="none" stroke="var(--fg)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/>`);
      }

      // Pontes Dissulfeto Cys-S-S-Cys
      forces.disulfidePairs.forEach(([ia, ib]) => {
        if (ia < pts3.length && ib < pts3.length && forces.ssIntact) {
          const a = pts3[ia];
          const b = pts3[ib];
          parts.push(`<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="var(--supercoil)" stroke-width="3.4" stroke-linecap="round"/>`);
          parts.push(`<text x="${((a.x + b.x) * 0.5).toFixed(1)}" y="${((a.y + b.y) * 0.5 - 5).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">S–S</text>`);
        }
      });

      // Pontes Salinas Asp/Glu (-) <-> Lys/Arg (+)
      forces.saltBridges.forEach(([ia, ib]) => {
        if (ia < pts3.length && ib < pts3.length && forces.saltIntact && foldNative > 0.3) {
          const a = pts3[ia];
          const b = pts3[ib];
          parts.push(`<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="var(--base-a)" stroke-width="2" stroke-dasharray="3 2.5" opacity="${foldNative.toFixed(2)}"/>`);
        }
      });

      pts3.forEach(({ x, y, r }) => {
        parts.push(
          `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10.5" fill="${classColor(r.type)}" stroke="var(--surface)" stroke-width="1.6"/>`,
          `<text x="${x.toFixed(1)}" y="${(y + 3.4).toFixed(1)}" text-anchor="middle" font-size="8.2" font-weight="800" font-family="var(--font-mono)" fill="#fff">${r.aa}</text>`
        );
      });

      // Painel resumo das forças à direita (x: 520..836)
      parts.push(`<rect x="520" y="48" width="314" height="258" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>`);
      parts.push(`<text x="538" y="72" font-size="9.0" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">BALANÇO DE FORÇAS (3ª ORDEM)</text>`);
      const rows = [
        ['Ligações Peptídicas (1ª)', '100% INTACTAS', 'var(--accent)'],
        ['Efeito Hidrofóbico', foldNative > 0.5 ? `Ativo (${forces.hydroCorePositions.length} res. apolares)` : 'Desorganizado', foldNative > 0.5 ? 'var(--base-t)' : 'var(--danger)'],
        ['Pontes S–S (Cys–Cys)', forces.disulfidePairs.length ? (forces.ssIntact ? `${forces.disulfidePairs.length} covalente(s) ✓` : 'Reduzidas (2 –SH)') : 'Nenhuma (0 pares)', forces.ssIntact ? 'var(--supercoil)' : 'var(--muted)'],
        ['Pontes Salinas (− ··· +)', forces.saltBridges.length ? (forces.saltIntact ? `${forces.saltBridges.length} par(es) (${st.pH.toFixed(1)})` : 'Rompidas por pH/Calor') : 'Sem par iônico', forces.saltIntact ? 'var(--base-a)' : 'var(--danger)'],
        ['Enovelamento Nativo', `${forces.foldedPct}%`, forces.foldedPct >= 65 ? 'var(--accent)' : 'var(--danger)']
      ];
      rows.forEach(([k, v, clr], rIdx) => {
        const ry = 104 + rIdx * 38;
        parts.push(
          `<text x="538" y="${ry}" font-size="7.6" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${k}</text>`,
          `<text x="538" y="${ry + 15}" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="${clr}">${v}</text>`
        );
      });
      parts.push(`</g>`);
    }

    // ─── CENA 4: ESTRUTURA QUATERNÁRIA (OLIGÔMEROS & PATOLOGIA) ───
    if (p >= 220) {
      const op4 = smoothstep(220, 260, p);
      const dock = t4;
      parts.push(`<g opacity="${op4.toFixed(2)}">`);
      parts.push(`<text x="24" y="28" font-size="10.2" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">4ª ORDEM — ${model.quaternaryTitle.toUpperCase()}</text>`);

      if (model.key === 'collagen') {
        // Tripla-hélice fibrosa de colágeno (3 cadeias Gly-X-Y trançadas)
        ['var(--accent)', 'var(--base-c)', 'var(--base-t)'].forEach((col, cIdx) => {
          const pts = [];
          for (let k = 0; k <= 50; k++) {
            const u = k / 50;
            const x = 96 + u * 660;
            const spread = (1 - dock) * 44;
            const y = 175 + Math.sin(u * Math.PI * 5 + cIdx * ((2 * Math.PI) / 3)) * 24 + (cIdx - 1) * spread;
            pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
          }
          parts.push(`<polyline fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round" opacity="0.22" points="${pts.join(' ')}"/>`);
          parts.push(`<polyline fill="none" stroke="${col}" stroke-width="4.5" stroke-linecap="round" points="${pts.join(' ')}"/>`);
        });
        parts.push(`<text x="430" y="254" text-anchor="middle" font-size="8.6" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">Tripla-hélice dextrogira (3 cadeias α1₂α2 superenroladas · Repetição Gly–Pro–Hidroxiprolina)</text>`);
        parts.push(`<text x="430" y="274" text-anchor="middle" font-size="7.8" font-family="var(--font-mono)" fill="var(--muted)">Glicina (cadeia H) encaixa no eixo apertado; deficiência de Vitamina C (ác. ascórbico) impede hidroxilação → Escorbuto.</text>`);
      } else if (model.key === 'insulin') {
        // Heterodímero A + B ligado por 2 pontes dissulfeto intercadeia
        const sep = 26 * (1 - dock);
        parts.push(
          `<rect x="190" y="${(86 - sep).toFixed(1)}" width="480" height="58" rx="28" fill="color-mix(in srgb, var(--accent) 16%, var(--surface))" stroke="var(--accent)" stroke-width="2.4"/>`,
          `<text x="430" y="${(120 - sep).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">CADEIA A (21 aa · ponte intracadeia CysA6–CysA11)</text>`,
          `<rect x="150" y="${(202 + sep).toFixed(1)}" width="560" height="64" rx="30" fill="color-mix(in srgb, var(--base-c) 16%, var(--surface))" stroke="var(--base-c)" stroke-width="2.4"/>`,
          `<text x="430" y="${(239 + sep).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-c)">CADEIA B (30 aa · clivada da pró-insulina)</text>`,
          // 2 pontes S-S intercadeia
          `<line x1="286" y1="${(144 - sep).toFixed(1)}" x2="286" y2="${(202 + sep).toFixed(1)}" stroke="var(--supercoil)" stroke-width="4"/>`,
          `<line x1="574" y1="${(144 - sep).toFixed(1)}" x2="574" y2="${(202 + sep).toFixed(1)}" stroke="var(--supercoil)" stroke-width="4"/>`,
          `<rect x="256" y="164" width="60" height="18" rx="9" fill="var(--surface)" stroke="var(--supercoil)" stroke-width="1.3"/>`,
          `<text x="286" y="176" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">S–S A7–B7</text>`,
          `<rect x="540" y="164" width="68" height="18" rx="9" fill="var(--surface)" stroke="var(--supercoil)" stroke-width="1.3"/>`,
          `<text x="574" y="176" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">S–S A20–B19</text>`
        );
      } else {
        // Hemoglobina α₂β₂ (HbA solúvel × HbS fibrosa polimerizada)
        const isSickle = model.isSickleMode;
        const drawTetramer = (cx, cy, showHeme = true) => {
          const shift = (1 - dock) * 30;
          const subs = [
            { dx: -44 - shift, dy: -36 - shift * 0.6, lbl: 'α₁', fill: 'var(--accent)' },
            { dx: 44 + shift, dy: -36 - shift * 0.6, lbl: 'β₁', fill: isSickle ? 'var(--danger)' : 'var(--base-c)' },
            { dx: -44 - shift, dy: 36 + shift * 0.6, lbl: 'β₂', fill: isSickle ? 'var(--danger)' : 'var(--base-c)' },
            { dx: 44 + shift, dy: 36 + shift * 0.6, lbl: 'α₂', fill: 'var(--accent)' }
          ];
          subs.forEach((s) => {
            parts.push(
              `<ellipse cx="${(cx + s.dx).toFixed(1)}" cy="${(cy + s.dy).toFixed(1)}" rx="44" ry="34" fill="color-mix(in srgb, ${s.fill} 18%, var(--surface))" stroke="${s.fill}" stroke-width="2.4"/>`,
              `<text x="${(cx + s.dx).toFixed(1)}" y="${(cy + s.dy + 3).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" font-family="var(--font-mono)" fill="${s.fill}">${s.lbl}</text>`,
              showHeme ? `<circle cx="${(cx + s.dx + 18).toFixed(1)}" cy="${(cy + s.dy + 12).toFixed(1)}" r="6" fill="var(--base-g)" stroke="var(--surface)" stroke-width="1.2"/><text x="${(cx + s.dx + 18).toFixed(1)}" y="${(cy + s.dy + 14.5).toFixed(1)}" text-anchor="middle" font-size="5.5" font-weight="800" fill="#fff">Fe</text>` : ''
            );
          });
          if (isSickle) {
            // Sítio hidrofóbico exposto (Val6) nas cadeias beta
            parts.push(`<circle cx="${(cx + 84 + shift).toFixed(1)}" cy="${(cy - 36 - shift * 0.6).toFixed(1)}" r="8" fill="var(--supercoil)" stroke="var(--danger)" stroke-width="1.5"/>`);
            parts.push(`<text x="${(cx + 84 + shift).toFixed(1)}" y="${(cy - 33.5 - shift * 0.6).toFixed(1)}" text-anchor="middle" font-size="6.4" font-weight="800" font-family="var(--font-mono)" fill="#111">V6</text>`);
          }
        };

        if (isSickle) {
          drawTetramer(220, 174, true);
          drawTetramer(435, 174, true);
          drawTetramer(650, 174, true);
          parts.push(`<line x1="312" y1="138" x2="342" y2="138" stroke="var(--danger)" stroke-width="3" stroke-dasharray="4 2"/>`);
          parts.push(`<line x1="527" y1="138" x2="557" y2="138" stroke="var(--danger)" stroke-width="3" stroke-dasharray="4 2"/>`);
          parts.push(`<text x="430" y="276" text-anchor="middle" font-size="8.6" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">POLIMERIZAÇÃO DE DESOXI-HbS (Val6 apolar → bolso hidrofóbico vizinho → fibra rígida)</text>`);
        } else {
          drawTetramer(250, 174, true);
          drawTetramer(610, 174, true);
          parts.push(`<text x="430" y="276" text-anchor="middle" font-size="8.6" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">TETRÂMEROS HbA SOLÚVEIS (Glu6 polar carregado negativamente repele agregação anômala)</text>`);
        }
        parts.push(`<text x="430" y="296" text-anchor="middle" font-size="7.6" font-family="var(--font-mono)" fill="var(--muted)">Cada tetrâmero α₂β₂ coordena 4 grupos prostéticos Heme (Fe²⁺) para transporte alostérico de O₂.</text>`);
      }
      parts.push(`</g>`);
    }

    svgEl.innerHTML = parts.join('');
  };

  const animateToProgress = (targetP) => {
    stopAnim();
    const fromP = st.progress;
    const clamped = Math.max(0, Math.min(300, targetP));
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce || Math.abs(clamped - fromP) < 1) {
      st.progress = clamped;
      renderSvg();
      return;
    }
    const dur = Math.min(2600, Math.max(420, Math.abs(clamped - fromP) * 8.5));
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
      return;
    }
    if (st.progress >= 298) st.progress = 0;
    st.playing = true;
    if (playBtn) {
      playBtn.innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i> Pausar';
      hydrateIcons(playBtn);
    }
    const startP = st.progress;
    const startT = performance.now();
    const totalMs = 5200;
    const tick = (now) => {
      if (!st.playing) return;
      const frac = (now - startT) / (totalMs * ((300 - startP) / 300 || 1));
      st.progress = Math.min(300, startP + (300 - startP) * frac);
      renderSvg();
      if (st.progress < 300) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        stopAnim();
      }
    };
    st.rafId = requestAnimationFrame(tick);
  };

  tabsRoot?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-prot-level]');
    if (!btn) return;
    const lv = Number(btn.dataset.protLevel) || 1;
    stopAnim();
    st.progress = levelTargets[lv] ?? 0;
    renderSvg();
  });
  bindAccessibleTablist(tabsRoot, '[data-prot-level]');

  presetSel?.addEventListener('change', () => {
    st.preset = presetSel.value || 'workbench';
    if (st.preset === 'hemoglobin') st.forceHbS = false;
    renderSvg();
  });

  tempSlider?.addEventListener('input', () => {
    st.tempC = Number(tempSlider.value);
    if (tempValEl) tempValEl.textContent = `${st.tempC} °C`;
    renderSvg();
  });
  phSlider?.addEventListener('input', () => {
    st.pH = Number(phSlider.value);
    if (phValEl) phValEl.textContent = st.pH.toFixed(1);
    renderSvg();
  });
  dttToggle?.addEventListener('change', () => { st.hasDtt = Boolean(dttToggle.checked); renderSvg(); });
  ureaToggle?.addEventListener('change', () => { st.hasUrea = Boolean(ureaToggle.checked); renderSvg(); });
  renatureBtn?.addEventListener('click', () => {
    st.tempC = 37; st.pH = 7.4; st.hasDtt = false; st.hasUrea = false;
    if (tempSlider) tempSlider.value = '37';
    if (tempValEl) tempValEl.textContent = '37 °C';
    if (phSlider) phSlider.value = '7.4';
    if (phValEl) phValEl.textContent = '7.4';
    if (dttToggle) dttToggle.checked = false;
    if (ureaToggle) ureaToggle.checked = false;
    renderSvg();
  });

  hbaBtn?.addEventListener('click', () => { st.forceHbS = false; if (st.preset === 'workbench') st.preset = 'hemoglobin'; if (presetSel) presetSel.value = st.preset; renderSvg(); });
  hbsBtn?.addEventListener('click', () => { st.forceHbS = true; if (st.preset === 'workbench') st.preset = 'hemoglobin'; if (presetSel) presetSel.value = st.preset; renderSvg(); });

  scrubber?.addEventListener('input', () => {
    stopAnim();
    st.progress = Number(scrubber.value) || 0;
    renderSvg();
  });
  playBtn?.addEventListener('click', togglePlay);
  prevBtn?.addEventListener('click', () => animateToProgress(levelTargets[Math.max(1, st.level - 1)]));
  nextBtn?.addEventListener('click', () => animateToProgress(levelTargets[Math.min(4, st.level + 1)]));
  resetBtn?.addEventListener('click', () => animateToProgress(0));

  bindTtsButton(ttsBtn, () => st.lastStatusText);
  closeBtn?.addEventListener('click', () => { stopAnim(); cancelAllTts(); dialog.close(); });
  dialog.addEventListener('close', () => { stopAnim(); cancelAllTts(); });

  return {
    openModal: (initialLevel = 1) => {
      stopAnim();
      st.preset = 'workbench';
      st.forceHbS = false;
      if (presetSel) presetSel.value = 'workbench';
      st.progress = levelTargets[initialLevel] ?? 0;
      renderSvg();
      if (!dialog.open) dialog.showModal();
    },
    refresh: () => {
      if (dialog.open) renderSvg();
    }
  };
}
