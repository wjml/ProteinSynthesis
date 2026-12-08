/**
 * assets/js/beta/dogma_central_studio.js
 * Estúdio Contínuo do Dogma Central (Módulo dedicado da Bancada):
 * - Reaproveita primitivas B-DNA 3D de dna_glyphs.js e análise estrutural de protein_structure_engine.js
 * - Fluxo contínuo sincronizado à sequência real da Bancada (e variante clínica ativa):
 *   1. Replicação (DNA → DNA)
 *   2. Transcrição & Processamento (DNA → pré-RNAm → Cap/Lariat/Poli-A)
 *   3. Poro Nuclear (Euk) / Acoplamento Co-transcricional 70S (Prok)
 *   4. Tradução (RNAm → Polipeptídeo N→C)
 *   5. Dobramento Estrutural (1ª → 2ª → 3ª → 4ª)
 *   + Ramificação opcional: Transcrição Reversa (RNA → cDNA)
 */

import { BASE_COLORS, smoothstep, emitContouredBase, emitHBondDots } from './dna_glyphs.js';
import { resolveStructureModel, predictSecondaryStructure } from './protein_structure_engine.js';
import { bindTtsButton, cancelAllTts } from './a11y_tts.js';
import { hydrateIcons } from './icons.js';

function aaColor(type = '') {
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
const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };
const DNA_TO_RNA = { A: 'U', T: 'A', C: 'G', G: 'C' };

export function initDogmaCentralStudio({ getContext, onOpenModal } = {}) {
  const panel = document.getElementById('lab-panel-dogma');
  if (!panel) return null;

  const kickerEl = document.getElementById('dogma-kicker');
  const orgEukBtn = document.getElementById('dogma-org-euk');
  const orgProkBtn = document.getElementById('dogma-org-prok');
  const rtToggle = document.getElementById('dogma-rt-toggle');
  const ttsBtn = document.getElementById('dogma-tts-btn');
  const geneBadgeEl = document.getElementById('dogma-gene-badge');
  const compBadgeEl = document.getElementById('dogma-comp-badge');
  const dirBadgeEl = document.getElementById('dogma-dir-badge');
  const phasePillsRoot = document.getElementById('dogma-phase-pills');
  const svgEl = document.getElementById('dogma-unified-svg');
  const statusEl = document.getElementById('dogma-status');
  const scrubber = document.getElementById('dogma-scrubber');
  const scrubberLabel = document.getElementById('dogma-scrubber-label');
  const playBtn = document.getElementById('dogma-play-btn');
  const prevBtn = document.getElementById('dogma-prev-btn');
  const nextBtn = document.getElementById('dogma-next-btn');
  const resetBtn = document.getElementById('dogma-reset-btn');
  const speedSel = document.getElementById('dogma-speed');
  const insBodyEl = document.getElementById('wb-ins-dogma-body');

  const phaseStops = [12, 34, 52, 70, 92];

  const st = {
    org: 'euk',
    showRt: false,
    progress: 12, // Inicia mostrando fase 1 em destaque (0..100)
    playing: false,
    rafId: 0,
    lastNarration: ''
  };

  const getActivePhaseIndex = (p) => {
    if (p < 22) return 0;
    if (p < 46) return 1;
    if (p < 58) return 2;
    if (p < 80) return 3;
    return 4;
  };

  const stopPlay = () => {
    st.playing = false;
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
    if (playBtn) {
      playBtn.innerHTML = '<i class="fas fa-play" aria-hidden="true"></i> Reproduzir Fluxo';
      hydrateIcons(playBtn);
    }
  };

  const renderScene = () => {
    if (!svgEl) return;
    const ctx = getContext?.() || {};
    const analysis = ctx.analysis || null;
    const wildDna = String(ctx.wildDna || '').toUpperCase();
    const dna = (analysis?.dna || 'TACCACGTGGACTGAGGACTCCTC').slice(0, 24);
    const seqLen = dna.length || 1;
    const mrna = (analysis?.mrna || dna.split('').map(b => DNA_TO_RNA[b] || 'A').join('')).slice(0, 24);
    const model = resolveStructureModel('workbench', analysis, {
      title: ctx.title || ctx.customTitle || '',
      activeRef: ctx.activeRef || null,
      wildAnalysis: ctx.wildAnalysis || null
    });
    const wildProt = ctx.wildAnalysis?.protein?.filter(r => r && r.aa !== '*') || [];
    const ss = predictSecondaryStructure(model.residues);
    const residues = model.residues.slice(0, 10);

    // Localiza mutação ativa comparada ao Wild-Type para destacar continuidade da variante em todo o Dogma
    let mutIdx = -1;
    if (wildDna && wildDna.length === (analysis?.dna || '').length) {
      for (let i = 0; i < dna.length; i++) {
        if (wildDna[i] !== dna[i]) { mutIdx = i; break; }
      }
    }
    let mutAaIdx = -1;
    if (wildProt.length && residues.length) {
      for (let i = 0; i < residues.length; i++) {
        if (wildProt[i]?.aa && wildProt[i].aa !== residues[i].aa) { mutAaIdx = i; break; }
      }
    } else if (mutIdx >= 0) {
      mutAaIdx = Math.floor(mutIdx / 3);
    }

    const isEuk = st.org === 'euk';
    const p = Math.max(0, Math.min(100, st.progress));
    const phaseIdx = getActivePhaseIndex(p);

    if (orgEukBtn && orgProkBtn) {
      orgEukBtn.classList.toggle('active', isEuk);
      orgEukBtn.setAttribute('aria-pressed', String(isEuk));
      orgProkBtn.classList.toggle('active', !isEuk);
      orgProkBtn.setAttribute('aria-pressed', String(!isEuk));
    }
    if (kickerEl) {
      kickerEl.textContent = isEuk
        ? 'Eucarioto: Núcleo (Replicação · Transcrição & Splicing) → Poro Nuclear → Citoplasma (80S · Dobramento 1ª–4ª)'
        : 'Procarioto: Nucleoide/Citosol (Replicação θ → Transcrição & Tradução acopladas em Polissomo 70S → Dobramento 1ª–4ª)';
    }

    phasePillsRoot?.querySelectorAll('[data-dogma-phase]').forEach((btn) => {
      const idx = Number(btn.dataset.dogmaPhase);
      btn.classList.toggle('active', idx === phaseIdx);
      if (idx === 2) btn.textContent = isEuk ? '3. Poro Nuclear / Envio' : '3. Acoplamento 70S';
    });

    const compByPhase = isEuk
      ? ['Núcleo (Fase S)', 'Núcleo (Cromatina)', 'Poro Nuclear (NPC)', 'Citoplasma (Ribossomo 80S)', 'Citoplasma / RE (1ª–4ª)']
      : ['Nucleoide (oriC · Fase θ)', 'Nucleoide / Citosol', 'Acoplamento Shine-Dalgarno', 'Polissomo 70S (50S+30S)', 'Citosol (Chaperoninas)'];
    if (geneBadgeEl) {
      const mutSuffix = mutIdx >= 0 ? ` · ★ Mut nt ${mutIdx + 1}` : '';
      geneBadgeEl.textContent = `${model.label}${mutSuffix}`;
    }
    if (compBadgeEl) compBadgeEl.textContent = `Compartimento: ${compByPhase[phaseIdx]}`;
    if (dirBadgeEl) dirBadgeEl.textContent = 'Sentido: DNA 3\'→5\' · RNAm 5\'→3\' · Proteína N→C';
    if (scrubber) scrubber.value = String(Math.round(p * 2) / 2);
    if (scrubberLabel) scrubberLabel.textContent = `Fluxo: ${Math.round(p)}% · Fase ${phaseIdx + 1}/5`;

    const narrations = isEuk ? [
      `Fase 1 (Replicação · Núcleo): Helicase CMG abre o duplex semiconservativamente (dNTP→PPi); Topo I/II alivia torção (+); fita filha segue para expressão gênica.`,
      `Fase 2 (Transcrição & Splicing · Núcleo): RNA Pol II lê DNA molde 3'→5' (rNTP→PPi), adiciona Cap 5' (m⁷G), remove íntron em laço Lariat e inclui Cauda Poli-A.`,
      `Fase 3 (Exportação · Poro Nuclear): Somente o RNAm maduro atravessa o Complexo do Poro Nuclear (NPC) rumo aos ribossomos citoplasmáticos.`,
      `Fase 4 (Tradução · Citoplasma 80S): Subunidades 40S+60S decodificam códons 5'→3' via tRNAs; peptidil-transferase (28S rRNA) liga aminoácidos N→C.`,
      `Fase 5 (Dobramento 1ª–4ª): Peptídeo emergente assume ${ss.pctAlpha}% α-hélice / ${ss.pctBeta}% folha-β (Chou-Fasman), dobra-se em glóbulo 3D e forma complexo quaternário.`
    ] : [
      `Fase 1 (Replicação θ · Nucleoide): DnaA/DnaB abre oriC; DNA Girase + ATP introduz super-hélices negativas (−); Pol III + Ligase formam duplexes filhos.`,
      `Fase 2 (Transcrição · Citosol): RNA Pol (σ⁷⁰) sintetiza RNAm 5'→3' sem íntrons, sem Cap 5' e sem envelope nuclear.`,
      `Fase 3 (Acoplamento Co-transcricional): Sequência Shine-Dalgarno no RNAm nascente recruta imediatamente a subunidade 30S + fMet-tRNA antes mesmo do fim da transcrição.`,
      `Fase 4 (Polissomo 70S · Citosol): Múltiplos ribossomos 70S traduzem simultaneamente o RNAm em cadeia N→C (ribozima 23S rRNA).`,
      `Fase 5 (Dobramento Co-traducional): Trigger Factor + chaperoninas GroEL/GroES guiam o dobramento 1ª→2ª→3ª→4ª no citosol bacteriano.`
    ];
    st.lastNarration = narrations[phaseIdx];
    if (statusEl) statusEl.textContent = st.lastNarration;
    if (insBodyEl) {
      insBodyEl.textContent = `${compByPhase[phaseIdx]} · ${st.lastNarration}${model.isSickleMode ? ' [Variante HbS Glu6Val propagada até polimerização 4ª!]' : ''}`;
    }

    const opPhase = (targetIdx) => (phaseIdx === targetIdx ? 1.0 : (phaseIdx > targetIdx ? 0.72 : 0.42));
    const W = 920;
    const H = 420;
    const parts = [];
    parts.push(`<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="12" fill="var(--bg)" stroke="var(--border)" stroke-width="1"/>`);

    // ─── COMPARTIMENTOS CELULARES (Eucarioto: Núcleo + NPC | Procarioto: Nucleoide Contínuo) ───
    if (isEuk) {
      parts.push(
        `<rect x="16" y="16" width="424" height="388" rx="18" fill="color-mix(in srgb, var(--enz-topo) 5%, var(--surface))" stroke="var(--enz-topo)" stroke-width="2.2" opacity="0.88"/>`,
        `<text x="32" y="37" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">NÚCLEO CELULAR (DNA &amp; pré-RNAm)</text>`,
        // Poro Nuclear (NPC) na divisa x = 440
        `<rect x="432" y="18" width="16" height="202" rx="6" fill="var(--surface)" stroke="var(--enz-topo)" stroke-width="1.6"/>`,
        `<rect x="432" y="294" width="16" height="108" rx="6" fill="var(--surface)" stroke="var(--enz-topo)" stroke-width="1.6"/>`,
        `<ellipse cx="440" cy="222" rx="13" ry="7" fill="var(--enz-topo)" opacity="0.88"/>`,
        `<ellipse cx="440" cy="292" rx="13" ry="7" fill="var(--enz-topo)" opacity="0.88"/>`,
        `<text x="440" y="211" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-topo)">NPC</text>`,
        `<rect x="456" y="16" width="448" height="388" rx="18" fill="color-mix(in srgb, var(--accent) 4%, var(--bg))" stroke="var(--border)" stroke-width="1.4"/>`,
        `<text x="472" y="37" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">CITOPLASMA (TRADUÇÃO 80S &amp; DOBRAMENTO 1ª–4ª)</text>`
      );
    } else {
      parts.push(
        `<rect x="16" y="16" width="888" height="388" rx="18" fill="color-mix(in srgb, var(--accent) 4%, var(--surface))" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="6 4"/>`,
        `<text x="32" y="37" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">NUCLEOIDE &amp; CITOSOL BACTERIANO (SEM MEMBRANA NUCLEAR — TRANSCRIÇÃO/TRADUÇÃO ACOPLADAS)</text>`
      );
    }

    // ─── FASE 1: REPLICAÇÃO (B-DNA 3D COM BASES DE dna_glyphs.js + FORQUILHA) ───
    const rT = smoothstep(0, 22, p);
    parts.push(`<g opacity="${opPhase(0).toFixed(2)}">`);
    parts.push(`<text x="34" y="62" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">1. REPLICAÇÃO (DNA → DNA · SEMICONSERVATIVA)</text>`);
    const repCols = Math.min(8, dna.length);
    const rx0 = 56;
    const rPitch = 36;
    const forkCut = 1.5 + rT * (repCols - 2.2);
    parts.push(`<text x="32" y="92" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5'</text>`);
    parts.push(`<text x="32" y="143" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3'</text>`);
    parts.push(`<text x="${rx0 + (repCols - 1) * rPitch + 18}" y="110" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">3'</text>`);
    parts.push(`<text x="${rx0 + (repCols - 1) * rPitch + 18}" y="136" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">5'</text>`);
    for (let i = 0; i < repCols; i++) {
      const cx = rx0 + i * rPitch;
      const openLerp = smoothstep(i + 0.15, i + 0.85, forkCut);
      const topY = 108 - 17 * openLerp;
      const botY = 134 + 9 * openLerp;
      const botB = dna[i];
      const topB = COMP_DNA[botB] || 'A';
      emitContouredBase(parts, {
        x: cx, span: [topY, topY, topY], yTip: topY + 12.5, relief: 3.2, hw: 6.8, sgn: 1,
        base: topB, col: BASE_COLORS[topB], opacity: 0.94, fontSize: 6.6
      });
      emitContouredBase(parts, {
        x: cx, span: [botY, botY, botY], yTip: botY - 12.5, relief: 3.2, hw: 6.8, sgn: -1,
        base: botB, col: BASE_COLORS[botB], opacity: 0.94, fontSize: 6.6
      });
      if (openLerp > 0.35) {
        // Fita filha líder pareada ao molde inferior (semiconservativa visível!)
        emitContouredBase(parts, {
          x: cx, span: [122, 122, 122], yTip: 133, relief: 2.8, hw: 6.2, sgn: 1,
          base: topB, col: BASE_COLORS[topB], isPrimerHighlight: true, opacity: 0.86 * openLerp, fontSize: 6.2
        });
      }
      if (openLerp < 0.45) {
        emitHBondDots(parts, { x: cx, yCenter: (topY + botY) * 0.5, hbCount: (botB === 'A' || botB === 'T') ? 2 : 3, opacity: 0.72 * (1 - openLerp), radius: 1.0, spacing: 2.8 });
      }
      if (i === mutIdx) {
        parts.push(`<circle cx="${cx}" cy="${topY - 7}" r="4.2" fill="var(--danger)"/><text x="${cx}" y="${topY - 4.8}" text-anchor="middle" font-size="5.6" fill="#fff">★</text>`);
      }
    }
    const helX = rx0 + Math.min(repCols - 1.15, forkCut - 0.15) * rPitch;
    parts.push(
      `<line x1="${rx0 - 12}" y1="91" x2="${(helX + 2).toFixed(1)}" y2="91" stroke="var(--tpl-top)" stroke-width="3.8" stroke-linecap="round"/>`,
      `<line x1="${rx0 - 12}" y1="143" x2="${(helX + 2).toFixed(1)}" y2="143" stroke="var(--tpl-bot)" stroke-width="3.8" stroke-linecap="round"/>`,
      `<line x1="${rx0 - 10}" y1="122" x2="${Math.max(rx0, helX - 6).toFixed(1)}" y2="122" stroke="var(--strand-lead)" stroke-width="3.2" stroke-linecap="round"/>`,
      `<line x1="${(helX + 2).toFixed(1)}" y1="108" x2="${rx0 + (repCols - 1) * rPitch + 14}" y2="108" stroke="var(--tpl-top)" stroke-width="3.8" stroke-linecap="round"/>`,
      `<line x1="${(helX + 2).toFixed(1)}" y1="134" x2="${rx0 + (repCols - 1) * rPitch + 14}" y2="134" stroke="var(--tpl-bot)" stroke-width="3.8" stroke-linecap="round"/>`,
      `<polygon points="${(helX - 10).toFixed(1)},121 ${(helX - 4).toFixed(1)},111 ${(helX + 6).toFixed(1)},111 ${(helX + 12).toFixed(1)},121 ${(helX + 6).toFixed(1)},131 ${(helX - 4).toFixed(1)},131" fill="var(--enz-hel-soft)" stroke="var(--enz-hel)" stroke-width="1.8"/>`,
      `<text x="${(helX + 1).toFixed(1)}" y="123.5" text-anchor="middle" font-size="6.0" font-weight="800" font-family="var(--font-mono)" fill="var(--enz-hel)">${isEuk ? 'CMG' : 'DnaB'}</text>`,
      // Conector animado: molécula de DNA filha segue para a zona de Transcrição
      `<path d="M 190 152 Q 190 175 190 198" fill="none" stroke="var(--strand-lead)" stroke-width="2" stroke-dasharray="4 3" marker-end="url(#dogma-arrow)"/>`,
      `<text x="200" y="180" font-size="6.8" font-weight="700" font-family="var(--font-mono)" fill="var(--strand-lead)">Duplex Filho (${dna.slice(0, 6)}…)</text>`
    );
    parts.push(`</g>`);

    // ─── FASE 2: TRANSCRIÇÃO & SPLICING (PRÉ-RNAm → RNAm MADURO) ───
    const txT = smoothstep(20, 44, p);
    const txPolX = 98 + txT * 184;
    const prokPolLabel = txT > 0.25 ? 'RNA Pol (core)' : 'RNA Pol (σ⁷⁰)';
    parts.push(`<g opacity="${opPhase(1).toFixed(2)}">`);
    parts.push(`<text x="34" y="208" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">2. TRANSCRIÇÃO (DNA 3'→5' → RNAm 5'→3')${isEuk ? ' &amp; SPLICING' : ' (SEM ÍNTRONS)'}</text>`);
    parts.push(`<text x="24" y="236" font-size="6.6" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5'</text>`);
    parts.push(`<text x="24" y="272" font-size="6.6" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3'</text>`);
    parts.push(`<line x1="40" y1="234" x2="386" y2="234" stroke="var(--tpl-top)" stroke-width="3.4" stroke-linecap="round"/>`);
    parts.push(`<line x1="40" y1="270" x2="386" y2="270" stroke="var(--tpl-bot)" stroke-width="3.4" stroke-linecap="round"/>`);
    // Bolha aberta sob RNA Pol
    parts.push(
      `<ellipse cx="${txPolX.toFixed(1)}" cy="252" rx="54" ry="30" fill="color-mix(in srgb, var(--accent) 16%, var(--surface))" stroke="var(--accent)" stroke-width="2"/>`,
      `<text x="${txPolX.toFixed(1)}" y="218" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">${isEuk ? 'RNA Pol II' : prokPolLabel}</text>`
    );
    const rnaCols = Math.min(8, mrna.length);
    for (let i = 0; i < rnaCols; i++) {
      const bx = 68 + i * 32;
      if (bx <= txPolX + 18) {
        const rb = mrna[i];
        emitContouredBase(parts, {
          x: bx, span: [256, 256, 256], yTip: 244, relief: 3.0, hw: 6.2, sgn: -1,
          base: rb, col: BASE_COLORS[rb], opacity: 0.94, fontSize: 6.4
        });
        if (i === mutIdx) {
          parts.push(`<circle cx="${bx}" cy="240" r="3.6" fill="var(--danger)"/><text x="${bx}" y="242" text-anchor="middle" font-size="5" fill="#fff">★</text>`);
        }
      }
    }
    // Cauda RNAm emergente (m7G + Lariat + Poli-A em Euk vs Shine-Dalgarno em Prok)
    parts.push(`<path d="M 54 256 Q ${(txPolX * 0.45).toFixed(1)} 256, ${(txPolX).toFixed(1)} 256" fill="none" stroke="var(--base-u)" stroke-width="4.0" stroke-linecap="round"/>`);
    if (isEuk) {
      const spliceT = smoothstep(28, 44, p);
      parts.push(
        `<circle cx="46" cy="256" r="9" fill="var(--enz-topo)" stroke="var(--surface)" stroke-width="1.4"/>`,
        `<text x="46" y="258.5" text-anchor="middle" font-size="6.0" font-weight="800" font-family="var(--font-mono)" fill="#fff">m⁷G</text>`,
        `<rect x="74" y="316" width="70" height="22" rx="6" fill="color-mix(in srgb, var(--accent) 18%, var(--surface))" stroke="var(--accent)" stroke-width="1.5"/>`,
        `<text x="109" y="330" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">Éxon 1</text>`,
        // Íntron escisado em Laço Lariat subindo sem invadir a fita de DNA (y=270)
        `<g transform="translate(0, ${(-14 * spliceT).toFixed(1)})" opacity="${(1 - 0.35 * spliceT).toFixed(2)}">`,
        `<path d="M 146 327 C 158 302, 196 302, 196 322 C 196 334, 166 334, 174 318" fill="none" stroke="var(--base-u)" stroke-width="2" stroke-dasharray="3 2"/>`,
        `<text x="174" y="298" text-anchor="middle" font-size="6.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">Lariat ✂</text>`,
        `</g>`,
        `<rect x="${(204 - 52 * spliceT).toFixed(1)}" y="316" width="76" height="22" rx="6" fill="color-mix(in srgb, var(--accent) 18%, var(--surface))" stroke="var(--accent)" stroke-width="1.5"/>`,
        `<text x="${(242 - 52 * spliceT).toFixed(1)}" y="330" text-anchor="middle" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">Éxon 2</text>`,
        `<text x="${(292 - 52 * spliceT).toFixed(1)}" y="330" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">+AAAAA-3'</text>`
      );
    } else {
      parts.push(
        `<rect x="64" y="308" width="106" height="22" rx="7" fill="color-mix(in srgb, var(--base-u) 15%, var(--surface))" stroke="var(--base-u)" stroke-width="1.4"/>`,
        `<text x="117" y="322" text-anchor="middle" font-size="7.0" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">5'-AGGAGG (SD)</text>`,
        `<text x="242" y="322" text-anchor="middle" font-size="7.0" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Sem Cap · Sem Íntrons · Acoplado!</text>`
      );
    }
    parts.push(`</g>`);

    // ─── FASE 3: EXPORTAÇÃO PELO PORO NUCLEAR / ACOPLAMENTO 70S (trajetória exata na curva Bézier!) ───
    const npcT = smoothstep(42, 60, p);
    const qP0 = { x: 326, y: 264 };
    const qP1 = isEuk ? { x: 438, y: 244 } : { x: 416, y: 226 };
    const qP2 = isEuk ? { x: 504, y: 196 } : { x: 488, y: 188 };
    const omt = 1 - npcT;
    const shuttleX = omt * omt * qP0.x + 2 * omt * npcT * qP1.x + npcT * npcT * qP2.x;
    const shuttleY = omt * omt * qP0.y + 2 * omt * npcT * qP1.y + npcT * npcT * qP2.y;
    parts.push(`<g opacity="${opPhase(2).toFixed(2)}">`);
    parts.push(
      `<path d="M ${qP0.x} ${qP0.y} Q ${qP1.x} ${qP1.y}, ${qP2.x} ${qP2.y}" fill="none" stroke="var(--base-u)" stroke-width="2.4" stroke-dasharray="5 3"/>`,
      `<rect x="${(shuttleX - 38).toFixed(1)}" y="${(shuttleY - 10).toFixed(1)}" width="76" height="20" rx="10" fill="var(--base-u)" stroke="var(--surface)" stroke-width="1.5"/>`,
      `<text x="${shuttleX.toFixed(1)}" y="${(shuttleY + 2.8).toFixed(1)}" text-anchor="middle" font-size="7.0" font-weight="800" font-family="var(--font-mono)" fill="var(--on-base-u)">${isEuk ? 'RNAm → NPC' : '30S+fMet'}</text>`
    );
    parts.push(`</g>`);

    // ─── FASE 4: TRADUÇÃO NO RIBOSSOMO (80S / 70S) — CADEIA N→C CORRETA! ───
    const trT = smoothstep(56, 80, p);
    const riboX = 520 + trT * 124;
    parts.push(`<g opacity="${opPhase(3).toFixed(2)}">`);
    parts.push(`<text x="480" y="64" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${isEuk ? '4. TRADUÇÃO NO RIBOSSOMO 80S (CITOPLASMA)' : '4. POLISSOMO 70S ACOPLADO (50S+30S)'}</text>`);
    parts.push(`<line x1="486" y1="186" x2="720" y2="186" stroke="var(--base-u)" stroke-width="4.4" stroke-linecap="round"/>`);
    parts.push(`<text x="486" y="218" font-size="7.2" font-weight="800" font-family="var(--font-mono)" fill="var(--base-u)">5' ${mrna.slice(0, 12)}… 3'</text>`);
    parts.push(
      `<path d="M ${(riboX - 42).toFixed(1)} 178 C ${(riboX - 44).toFixed(1)} 104, ${(riboX + 44).toFixed(1)} 104, ${(riboX + 42).toFixed(1)} 178 Z" fill="color-mix(in srgb, var(--accent) 16%, var(--surface))" stroke="var(--accent)" stroke-width="2.2"/>`,
      `<ellipse cx="${riboX.toFixed(1)}" cy="194" rx="40" ry="15" fill="color-mix(in srgb, var(--strand-lead) 16%, var(--surface))" stroke="var(--strand-lead)" stroke-width="2"/>`,
      `<text x="${riboX.toFixed(1)}" y="197" text-anchor="middle" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--strand-lead)">${isEuk ? '40S' : '30S'} · ${isEuk ? '60S' : '50S'}</text>`,
      `<text x="${(riboX - 18).toFixed(1)}" y="172" text-anchor="middle" font-size="6.6" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">E · P · A</text>`
    );
    // Cadeia polipeptídica nascente (N-terminal na ponta distal livre; C-terminal recém-adicionado no ribossomo!)
    const aaCountVis = Math.max(1, Math.round(residues.length * Math.max(0.25, trT)));
    const visSeq = residues.slice(0, aaCountVis).map((r, idx) => ({ r, origIdx: idx })).reverse();
    const chainPts = visSeq.map(({ r, origIdx }, slotIdx) => {
      const ax = riboX + 18 + slotIdx * 16;
      const ay = 132 - Math.sin(slotIdx * 0.85) * 14;
      return { x: ax, y: ay, r, origIdx };
    });
    if (chainPts.length > 1) {
      parts.push(`<path d="M ${chainPts.map(pt => `${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' L ')}" fill="none" stroke="var(--fg)" stroke-width="2.4"/>`);
    }
    chainPts.forEach(({ x, y, r, origIdx }) => {
      const lblAa = (!isEuk && origIdx === 0 && r.aa === 'M') ? 'fM' : r.aa;
      const isMutAa = origIdx === mutAaIdx;
      parts.push(
        isMutAa ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10.8" fill="none" stroke="var(--danger)" stroke-width="1.8" stroke-dasharray="2.5 2"/>` : '',
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.2" fill="${aaColor(r.type)}" stroke="${isMutAa ? 'var(--danger)' : 'var(--surface)'}" stroke-width="${isMutAa ? 1.8 : 1.3}"/>`,
        `<text x="${x.toFixed(1)}" y="${(y + 2.8).toFixed(1)}" text-anchor="middle" font-size="${lblAa.length > 1 ? '5.6' : '6.8'}" font-weight="800" font-family="var(--font-mono)" fill="${chemInk(r.type)}">${lblAa}</text>`
      );
    });
    if (chainPts.length) {
      const nTip = chainPts[chainPts.length - 1];
      parts.push(`<text x="${(nTip.x + 12).toFixed(1)}" y="${(nTip.y + 2.5).toFixed(1)}" font-size="6.4" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">N-term</text>`);
    }
    parts.push(`</g>`);

    // ─── FASE 5: DOBRAMENTO POLIPEPTÍDICO CONTÍNUO (1ª → 2ª → 3ª → 4ª) ───
    const fT = smoothstep(78, 100, p);
    parts.push(`<g opacity="${opPhase(4).toFixed(2)}">`);
    parts.push(`<text x="480" y="236" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--accent)">5. ENOVELAMENTO PROTEICO CONTÍNUO (1ª → 2ª → 3ª → 4ª)</text>`);
    parts.push(`<rect x="480" y="246" width="408" height="142" rx="12" fill="var(--surface)" stroke="var(--border)" stroke-width="1.2"/>`);
    const cxFold = 592;
    const cyFold = 316;
    const compact = smoothstep(0.15, 0.75, fT);
    const quatDock = smoothstep(0.65, 1.0, fT);
    // Espiral compacta interna que preenche o glóbulo (evita anel vazio!)
    const spiralPts = [];
    for (let k = 0; k <= 28; k++) {
      const u = k / 28;
      const rad = 8 + 28 * (0.25 + 0.75 * Math.sin(u * Math.PI));
      const sx = (504 + u * 168) * (1 - compact) + (cxFold + Math.cos(u * Math.PI * 4.5) * rad) * compact;
      const sy = (316 + Math.sin(u * Math.PI * 4) * 18) * (1 - compact) + (cyFold + Math.sin(u * Math.PI * 4.5) * (rad * 0.78)) * compact;
      spiralPts.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }
    parts.push(`<ellipse cx="${cxFold}" cy="${cyFold}" rx="${(52 - 6 * compact).toFixed(1)}" ry="40" fill="color-mix(in srgb, var(--accent) 14%, var(--surface))" stroke="var(--accent)" stroke-width="1.6" stroke-dasharray="${compact > 0.6 ? 'none' : '4 3'}"/>`);
    parts.push(`<polyline fill="none" stroke="var(--accent)" stroke-width="3.6" stroke-linecap="round" points="${spiralPts.join(' ')}"/>`);
    parts.push(`<text x="${cxFold}" y="374" text-anchor="middle" font-size="6.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">2ª/3ª: ${ss.pctAlpha}% α · ${ss.pctBeta}% β</text>`);

    // Montagem Quaternária 4ª à direita fiel ao fenótipo da sequência ativa!
    const qx = 776;
    const qy = 312;
    const qSpread = (1 - quatDock) * 16;
    if (model.quaternaryKind === 'truncated') {
      parts.push(
        `<rect x="708" y="294" width="136" height="36" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="4 3"/>`,
        `<text x="776" y="315" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">■ STOP · Degradação NMD</text>`,
        `<text x="${qx}" y="374" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">4ª Truncada (Sem complexo)</text>`
      );
    } else if (model.quaternaryKind === 'cftr' || model.quaternaryKind === 'monomer' || !isEuk) {
      parts.push(
        `<ellipse cx="${qx}" cy="${qy}" rx="42" ry="26" fill="color-mix(in srgb, ${model.quaternaryKind === 'cftr' ? 'var(--danger)' : 'var(--accent)'} 18%, var(--surface))" stroke="${model.quaternaryKind === 'cftr' ? 'var(--danger)' : 'var(--accent)'}" stroke-width="2"/>`,
        `<text x="${qx}" y="${qy + 3}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${model.quaternaryKind === 'cftr' ? 'Monômero CFTR' : (isEuk ? 'Monômero 3D' : 'Oligômero / Monômero')}</text>`,
        `<text x="${qx}" y="374" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="${model.quaternaryKind === 'cftr' ? 'var(--danger)' : 'var(--fg)'}">${model.quaternaryKind === 'cftr' ? 'Retenção RE / ERAD' : '4ª Domínio Funcional'}</text>`
      );
    } else {
      const qCol = model.isSickleMode ? 'var(--danger)' : 'var(--base-c)';
      [[-22 - qSpread, -16 - qSpread * 0.5, 'α₁', 'var(--accent)'], [22 + qSpread, -16 - qSpread * 0.5, 'β₁', qCol], [-22 - qSpread, 16 + qSpread * 0.5, 'β₂', qCol], [22 + qSpread, 16 + qSpread * 0.5, 'α₂', 'var(--accent)']].forEach(([dx, dy, lbl, col]) => {
        parts.push(
          `<ellipse cx="${(qx + dx).toFixed(1)}" cy="${(qy + dy).toFixed(1)}" rx="22" ry="16" fill="color-mix(in srgb, ${col} 20%, var(--surface))" stroke="${col}" stroke-width="1.8" opacity="${(0.35 + 0.65 * quatDock).toFixed(2)}"/>`,
          `<text x="${(qx + dx).toFixed(1)}" y="${(qy + dy + 2.8).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="800" font-family="var(--font-mono)" fill="${col}">${lbl}</text>`
        );
      });
      parts.push(`<text x="${qx}" y="374" text-anchor="middle" font-size="6.8" font-weight="800" font-family="var(--font-mono)" fill="${model.isSickleMode ? 'var(--danger)' : 'var(--fg)'}">${model.isSickleMode ? '4ª HbS (β–β Polímero)' : '4ª Complexo Funcional'}</text>`);
    }
    parts.push(`</g>`);

    // ─── RAMIFICAÇÃO OPCIONAL: TRANSCRIÇÃO REVERSA (RNA → cDNA) — sem invadir SD ou borda inferior! ───
    if (st.showRt) {
      const rtEnz = isEuk ? 'RT / TERT' : 'RT Retroviral / Retron';
      parts.push(
        `<g>`,
        `<path d="M 310 344 C 250 374, 88 374, 62 152" fill="none" stroke="var(--danger)" stroke-width="2.1" stroke-dasharray="5 3"/>`,
        `<polygon points="58,158 62,146 67,158" fill="var(--danger)"/>`,
        `<rect x="108" y="348" width="224" height="20" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.2"/>`,
        `<text x="220" y="361" text-anchor="middle" font-size="6.7" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">Transcrição Reversa (RNA → cDNA · ${rtEnz})</text>`,
        `<rect x="498" y="380" width="372" height="16" rx="8" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>`,
        `<text x="684" y="390.5" text-anchor="middle" font-size="6.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Barreira Central (Crick): Proteína ↛ RNA/DNA (sem tradução reversa)</text>`,
        `</g>`
      );
    }

    svgEl.innerHTML = `<defs><marker id="dogma-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="var(--strand-lead)"/></marker></defs>${parts.join('')}`;
  };

  const animatePlay = () => {
    if (st.playing) {
      stopPlay();
      return;
    }
    if (st.progress >= 99) st.progress = 0;
    st.playing = true;
    if (playBtn) {
      playBtn.innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i> Pausar';
      hydrateIcons(playBtn);
    }
    const startP = st.progress;
    const startT = performance.now();
    const speedMult = Number(speedSel?.value || 1) || 1;
    const totalMs = 9000 / speedMult;
    const tick = (now) => {
      if (!st.playing) return;
      const frac = (now - startT) / (totalMs * ((100 - startP) / 100 || 1));
      st.progress = Math.min(100, startP + (100 - startP) * frac);
      renderScene();
      if (st.progress < 100) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        stopPlay();
      }
    };
    st.rafId = requestAnimationFrame(tick);
  };

  orgEukBtn?.addEventListener('click', () => { stopPlay(); st.org = 'euk'; renderScene(); });
  orgProkBtn?.addEventListener('click', () => { stopPlay(); st.org = 'prok'; renderScene(); });
  rtToggle?.addEventListener('change', () => { st.showRt = Boolean(rtToggle.checked); renderScene(); });

  phasePillsRoot?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dogma-phase]');
    if (!btn) return;
    stopPlay();
    const idx = Number(btn.dataset.dogmaPhase) || 0;
    st.progress = phaseStops[idx] ?? 12;
    renderScene();
  });

  scrubber?.addEventListener('input', () => {
    stopPlay();
    st.progress = Number(scrubber.value) || 0;
    renderScene();
  });
  playBtn?.addEventListener('click', animatePlay);
  prevBtn?.addEventListener('click', () => {
    stopPlay();
    const idx = Math.max(0, getActivePhaseIndex(st.progress) - 1);
    st.progress = phaseStops[idx];
    renderScene();
  });
  nextBtn?.addEventListener('click', () => {
    stopPlay();
    const idx = Math.min(phaseStops.length - 1, getActivePhaseIndex(st.progress) + 1);
    st.progress = phaseStops[idx];
    renderScene();
  });
  resetBtn?.addEventListener('click', () => { stopPlay(); st.progress = 0; renderScene(); });

  document.getElementById('dogma-open-repl')?.addEventListener('click', () => { stopPlay(); onOpenModal?.('replication'); });
  document.getElementById('dogma-open-tx')?.addEventListener('click', () => { stopPlay(); onOpenModal?.('transcription'); });
  document.getElementById('dogma-open-ribo')?.addEventListener('click', () => { stopPlay(); onOpenModal?.('ribosome'); });
  document.getElementById('dogma-open-struct')?.addEventListener('click', () => { stopPlay(); onOpenModal?.('structure'); });

  bindTtsButton(ttsBtn, () => st.lastNarration);
  renderScene();

  return {
    refresh: () => renderScene(),
    pause: () => { stopPlay(); cancelAllTts(); }
  };
}
