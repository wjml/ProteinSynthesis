/**
 * assets/js/beta/visuals_atlas_genetics.js
 * Ilustrações SVG interativas de Genética & Genômica do Atlas Vivo (Caps. 6 a 11):
 * CRISPR/Cas, Mendel, PopGen (HW), Citogenética/Meiose 3D, Heredogramas, Regulação/NMD e Genômica Clínica.
 */

import { renderPedigreeSvg, PEDIGREE_PATTERNS } from './labs_extra.js';
import { GROOVE_OFFSET, emitHelixRibbon } from './dna_glyphs.js';
import { build3dDefs, emit3dSphere, emit3dCapsule, emit3dEnzymeBlob } from './svg_3d_defs.js';
import { isReducedMotion, smoothstep } from './core/dom_utils.js';
export { renderAtlasRegulationSvg, renderAtlasClinicalSvg } from './visuals_atlas_clinical.js';

export const SVG_NS = 'http://www.w3.org/2000/svg';

export function getAtlasLayer() {
  return (typeof document !== 'undefined' && document.body?.getAttribute('data-layer')) || 'intermediate';
}

import { elSvg } from './core/svg_export.js';
export { elSvg };

export function appendMarkupGroup(svg, markup = '') {
  if (!markup) return null;
  const g = elSvg('g');
  g.innerHTML = markup;
  svg.appendChild(g);
  return g;
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 6: EDIÇÃO GÊNICA CRISPR-Cas9 / Cas12a / BASE EDITOR
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasCrisprSvg(host, repairMode = 'nhej', { stage = 4, editor = 'cas9', playing = false, onStageChange = null, captionHost = null } = {}) {
  if (!host) return;
  host._rafCancel?.();
  host._rafCancel = null;
  host.textContent = '';

  const isHdr = repairMode === 'hdr';
  const initStg = Math.max(1, Math.min(4, Number(stage) || 4));
  const ed = editor === 'cas12a' || editor === 'base' ? editor : 'cas9';
  const isBasic = getAtlasLayer() === 'basic';

  const edMeta = {
    cas9: {
      title: 'SpCas9 · PAM 3\' (5\'-NGG-3\')',
      pam: 'PAM NGG',
      pamAt5: false,
      rnpStroke: 'var(--accent)',
      cutLabel: 'Corte Cego (-3 pb)',
      cutDesc: 'RuvC (não-alvo) + HNH (alvo)',
      outcome: isHdr ? 'HDR · Molde → Correção exata' : 'NHEJ · Indel / Frameshift'
    },
    cas12a: {
      title: 'LbCas12a · PAM 5\' (5\'-TTTV-3\')',
      pam: 'PAM TTTV',
      pamAt5: true,
      rnpStroke: 'var(--base-a)',
      cutLabel: 'Corte Escalonado (+18/+23)',
      cutDesc: 'Domínio RuvC (5\' overhang 5 nt)',
      outcome: isHdr ? 'HDR favorecida por extremidades coesivas' : 'NHEJ · Deleções maiores'
    },
    base: {
      title: 'Base Editor (nCas9 D10A + Desaminase)',
      pam: 'PAM NGG',
      pamAt5: false,
      rnpStroke: 'var(--base-u)',
      cutLabel: 'Sem DSB! Edição C→T / A→G',
      cutDesc: 'Nick em 1 fita + janela de desaminação',
      outcome: 'Conversão pontual limpa (mínimo indel)'
    }
  }[ed];

  const stepNotes = {
    1: `Etapa 1 (Busca PAM): ${ed === 'cas12a' ? 'LbCas12a reconhece 5\'-TTTV-3\' a montante (5\')' : 'o complexo reconhece o motivo PAM 5\'-NGG-3\''} antes de abrir o DNA.`,
    2: `Etapa 2 (Formação de R-loop): o ${ed === 'cas12a' ? 'crRNA' : 'sgRNA'} invade a dupla-hélice e pareia 20 nt; pareamento perfeito na região Seed (8 nt) valida o alvo e evita off-targets.`,
    3: `Etapa 3 (Clivagem / Catálise): ${edMeta.cutLabel} via ${edMeta.cutDesc}.`,
    4: `Etapa 4 (Reparo Celular): ${ed === 'base' ? 'reparo de excisão/replicação consolida a troca pontual sem DSB.' : (isHdr ? 'na presença de molde doador em S/G2, a recombinação homóloga corrige exatamente o códon.' : 'a via NHEJ religa rapidamente as pontas gerando indels e knockout gênico.')}`
  };

  const svg = elSvg('svg', {
    viewBox: '0 0 660 212',
    role: 'img',
    'aria-label': `Esquema ${ed} (Estágio ${initStg}/4) com reparo ${isHdr ? 'HDR' : 'NHEJ'}`
  });
  const c6Defs = elSvg('defs');
  c6Defs.innerHTML = build3dDefs('a6c');
  const gProgress = elSvg('g');
  const gStatic = elSvg('g');
  const gAnim = elSvg('g');
  svg.append(c6Defs, gProgress, gStatic, gAnim);

  // Braços B-DNA flanqueadores fixos (x=28..92 e x=340..404)
  const helixLeft = [];
  const helixRight = [];
  for (let hx = 28; hx <= 92; hx += 8) {
    const ph = ((hx - 28) / 64) * Math.PI * 2;
    helixLeft.push({ x: hx, yTop: 109 + Math.sin(ph) * 9, yBot: 109 + Math.sin(ph + GROOVE_OFFSET) * 9, dTop: Math.cos(ph), dBot: Math.cos(ph + GROOVE_OFFSET) });
  }
  for (let hx = 340; hx <= 404; hx += 8) {
    const ph = ((hx - 340) / 64) * Math.PI * 2;
    helixRight.push({ x: hx, yTop: 109 + Math.sin(ph) * 9, yBot: 109 + Math.sin(ph + GROOVE_OFFSET) * 9, dTop: Math.cos(ph), dBot: Math.cos(ph + GROOVE_OFFSET) });
  }
  const hBack = [];
  const hHalo = [];
  const hFront = [];
  emitHelixRibbon(helixLeft, true, 'var(--tpl-top)', hBack, hHalo, hFront, { widths: [2.2, 2.6, 3.0, 3.4] });
  emitHelixRibbon(helixLeft, false, 'var(--tpl-bot)', hBack, hHalo, hFront, { widths: [2.2, 2.6, 3.0, 3.4] });
  emitHelixRibbon(helixRight, true, 'var(--tpl-top)', hBack, hHalo, hFront, { widths: [2.2, 2.6, 3.0, 3.4] });
  emitHelixRibbon(helixRight, false, 'var(--tpl-bot)', hBack, hHalo, hFront, { widths: [2.2, 2.6, 3.0, 3.4] });
  gStatic.innerHTML = [
    ...hBack, ...hHalo, ...hFront,
    `<text x="20" y="99" text-anchor="end" font-size="8.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="var(--accent)">5'</text>`,
    `<text x="408" y="99" font-size="8.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="var(--accent)">3'</text>`,
    `<text x="20" y="124" text-anchor="end" font-size="8" font-family="IBM Plex Mono, monospace" fill="var(--muted)">3'</text>`,
    `<text x="408" y="124" font-size="8" font-family="IBM Plex Mono, monospace" fill="var(--muted)">5'</text>`,
    `<text x="330" y="204" text-anchor="middle" font-size="8.6" fill="var(--muted)">${edMeta.title} · ${edMeta.outcome}</text>`
  ].join('');

  const rnpFill = ed === 'base' ? 'url(#a6c-rad-u)' : (ed === 'cas12a' ? 'url(#a6c-rad-lead)' : 'url(#a6c-rad-accent)');
  const pamX = edMeta.pamAt5 ? 86 : 322;
  const stageLabels = ['1. Busca PAM', '2. R-loop (20 nt)', '3. Clivagem', '4. Reparo'];
  const outStroke = ed === 'base' ? 'var(--base-u)' : (isHdr ? 'var(--success)' : 'var(--danger)');
  const outFill = ed === 'base' ? 'color-mix(in srgb, var(--base-u) 12%, var(--surface))' : (isHdr ? 'var(--success-soft)' : 'var(--danger-soft)');
  let lastNotifiedStage = initStg;

  const drawFrame = (progress) => {
    const t = Math.max(0, Math.min(4, progress));
    const stg = Math.max(1, Math.min(4, Math.floor(t) + (t >= 4 ? 0 : 1)));
    const pEnter = smoothstep(0.0, 0.72, t);
    const pBubble = smoothstep(1.0, 1.85, t);
    const pCut = smoothstep(2.05, 2.85, t);
    const pRepair = smoothstep(3.05, 3.85, t);

    // Barra de progresso superior
    const progParts = [];
    stageLabels.forEach((lbl, idx) => {
      const sIdx = idx + 1;
      const bx = 18 + idx * 158;
      const isActive = sIdx === stg;
      const isDone = sIdx < stg;
      progParts.push(
        `<rect x="${bx}" y="8" width="148" height="22" rx="11" fill="${isActive ? 'var(--accent)' : (isDone ? 'var(--accent-soft)' : 'var(--bg)')}" stroke="${isActive || isDone ? 'var(--accent)' : 'var(--border)'}" stroke-width="${isActive ? 1.6 : 1}"/>`,
        `<text x="${bx + 74}" y="22.5" text-anchor="middle" font-size="8.4" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${isActive ? 'var(--on-accent)' : (isDone ? 'var(--accent)' : 'var(--muted)')}">${lbl}</text>`
      );
      if (idx < 3) {
        progParts.push(`<path d="M ${bx + 149} 19 H ${bx + 157}" stroke="${isDone ? 'var(--accent)' : 'var(--border)'}" stroke-width="1.6"/>`);
      }
    });
    gProgress.innerHTML = progParts.join('');

    // Complexo RNP entra deslizando pela borda esquerda (t: 0→0.72) e recua sutilmente ao fim do reparo
    const rnpDx = (1 - pEnter) * -210;
    const rnpDy = pRepair * -14;
    const rnpOp = (0.18 + 0.82 * pEnter) * (1 - pRepair * 0.22);
    const parts = [`<g transform="translate(${rnpDx.toFixed(1)},${rnpDy.toFixed(1)})" opacity="${rnpOp.toFixed(2)}">`];
    emit3dEnzymeBlob(parts, {
      cx: 216, cy: 106, rx: 198, ry: 64,
      fill: rnpFill, stroke: edMeta.rnpStroke, strokeWidth: 1.7,
      bilobed: true, shadowFilter: 'url(#a6c-shadow)'
    });
    parts.push(`<text x="40" y="42" font-size="8.8" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${edMeta.rnpStroke}">${edMeta.title}</text>`);
    if (!isBasic) {
      parts.push(
        `<text x="110" y="173" text-anchor="middle" font-size="7.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="var(--muted)" opacity="0.85">Lóbulo REC</text>`,
        `<text x="374" y="173" text-anchor="middle" font-size="7.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="var(--muted)" opacity="0.85">Lóbulo NUC</text>`
      );
    }
    parts.push('</g>');

    // Fitas de DNA internas com abertura contínua da bolha R-loop (pBubble: 0 → 1)
    const topY = 103 - 31 * pBubble;
    const botY = 115 + 27 * pBubble;
    const topD = pBubble > 0.02
      ? `M 92 103 Q 114 ${topY.toFixed(1)} 152 ${topY.toFixed(1)} H 284 Q 312 ${topY.toFixed(1)} 340 103`
      : 'M 92 103 H 340';
    const botD = pBubble > 0.02
      ? `M 92 115 Q 114 ${botY.toFixed(1)} 152 ${botY.toFixed(1)} H 284 Q 312 ${botY.toFixed(1)} 340 115`
      : 'M 92 115 H 340';
    parts.push(
      `<path d="${topD}" fill="none" stroke="var(--tpl-top)" stroke-width="2.6"/>`,
      `<path d="${botD}" fill="none" stroke="var(--tpl-bot)" stroke-width="2.6"/>`
    );

    // Destaque PAM com pulso durante a varredura (stg === 1)
    const pamPulse = stg === 1 ? (0.4 + 0.6 * Math.abs(Math.sin(t * Math.PI * 3))) : 0;
    parts.push(
      `<rect x="${pamX}" y="84" width="64" height="24" rx="6" fill="${stg === 1 ? 'var(--base-t)' : 'color-mix(in srgb, var(--base-t) 85%, var(--surface))'}" stroke="${stg === 1 ? 'var(--fg)' : 'none'}" stroke-width="${(stg === 1 ? 1.4 + pamPulse * 1.1 : 0).toFixed(1)}"/>`,
      `<text x="${pamX + 32}" y="99.5" text-anchor="middle" font-size="9" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--on-base-t)">${edMeta.pam}</text>`
    );

    if (stg === 1) {
      parts.push(`<text x="214" y="146" text-anchor="middle" font-size="8.6" font-weight="700" fill="var(--base-t)">Escaneamento PAM: sem ${edMeta.pam}, o complexo não abre a dupla-hélice!</text>`);
    }

    // Estágio >= 2: R-loop com sgRNA/crRNA deslizando e hibridizando progressivamente
    if (pBubble > 0.05) {
      const rnaW = 158 * pBubble;
      const rnaX = edMeta.pamAt5 ? 142 : (300 - rnaW);
      const bondCount = Math.max(1, Math.round(12 * pBubble));
      for (let bi = 0; bi < bondCount; bi++) {
        const hx = edMeta.pamAt5 ? (148 + bi * 12) : (290 - bi * 12);
        parts.push(`<line x1="${hx}" y1="${(124 + (1 - pBubble) * 4).toFixed(1)}" x2="${hx}" y2="${botY.toFixed(1)}" stroke="var(--base-a)" stroke-width="1.4" stroke-dasharray="2 2" opacity="${pBubble.toFixed(2)}"/>`);
      }
      parts.push(`<g opacity="${pBubble.toFixed(2)}">`);
      parts.push(`<rect x="${rnaX.toFixed(1)}" y="108" width="${rnaW.toFixed(1)}" height="19" rx="5" fill="color-mix(in srgb, var(--base-a) 20%, var(--surface))" stroke="var(--base-a)" stroke-width="1.5"/>`);
      if (pBubble > 0.45) {
        const seedX = edMeta.pamAt5 ? 144 : 240;
        const guideLbl = ed === 'cas12a' ? "crRNA 5'→3'" : (isBasic ? 'RNA Guia' : "sgRNA 5'→3'");
        parts.push(
          `<rect x="${seedX}" y="109" width="58" height="17" rx="4" fill="color-mix(in srgb, var(--base-a) 28%, var(--surface))"/>`,
          `<text x="${seedX + 29}" y="120.5" text-anchor="middle" font-size="7.5" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--base-a)">Seed 8nt</text>`,
          `<text x="${edMeta.pamAt5 ? 250 : 192}" y="120.5" text-anchor="middle" font-size="7.8" font-weight="700" font-family="IBM Plex Mono, monospace" fill="var(--text)">${guideLbl}</text>`
        );
      }
      parts.push('</g>');
    }

    // Estágio >= 3: Clivagem / Desaminase entrando suavemente
    if (pCut > 0.05) {
      const cutDy = (1 - pCut) * -18;
      parts.push(`<g opacity="${pCut.toFixed(2)}" transform="translate(0,${cutDy.toFixed(1)})">`);
      if (ed === 'base') {
        parts.push(
          `<ellipse cx="194" cy="72" rx="42" ry="12" fill="color-mix(in srgb, var(--base-u) 24%, var(--surface))" stroke="var(--base-u)" stroke-width="1.6"/>`,
          `<text x="194" y="75" text-anchor="middle" font-size="7.6" font-weight="800" fill="var(--base-u)">Desaminase</text>`,
          `<line x1="286" y1="134" x2="286" y2="150" stroke="var(--danger)" stroke-width="2.2" stroke-dasharray="3 2"/>`,
          `<rect x="222" y="150" width="126" height="15" rx="5" fill="var(--surface)" stroke="var(--base-u)" stroke-width="1.1"/>`,
          `<text x="285" y="160.2" text-anchor="middle" font-size="7.5" font-weight="800" fill="var(--base-u)">✂ Nick HNH (fita molde)</text>`
        );
      } else if (ed === 'cas12a') {
        parts.push(
          `<path d="M 270 66 V 98 H 294 V 150" fill="none" stroke="var(--danger)" stroke-width="2.2" stroke-dasharray="4 2"/>`,
          `<rect x="230" y="150" width="102" height="15" rx="4" fill="var(--surface)" stroke="var(--danger)" stroke-width="1"/>`,
          `<text x="281" y="160.2" text-anchor="middle" font-size="7.5" font-weight="800" fill="var(--danger)">RuvC 5' overhang</text>`
        );
      } else {
        parts.push(
          `<line x1="304" y1="60" x2="304" y2="154" stroke="var(--danger)" stroke-width="2.2" stroke-dasharray="3 2"/>`,
          `<rect x="284" y="50" width="40" height="14" rx="4" fill="var(--surface)" stroke="var(--danger)" stroke-width="1"/>`,
          `<text x="304" y="60" text-anchor="middle" font-size="7.5" font-weight="800" fill="var(--danger)">RuvC</text>`,
          `<rect x="284" y="150" width="40" height="14" rx="4" fill="var(--surface)" stroke="var(--danger)" stroke-width="1"/>`,
          `<text x="304" y="160" text-anchor="middle" font-size="7.5" font-weight="800" fill="var(--danger)">HNH</text>`
        );
      }
      parts.push(`<text x="214" y="185" text-anchor="middle" font-size="8.2" font-weight="700" fill="var(--danger)">${edMeta.cutLabel} · ${edMeta.cutDesc}</text></g>`);
    }

    // Seta e Caixa de Desfecho NHEJ / HDR / Base Editor com molde HDR deslizando da borda inferior
    const outOpacity = 0.36 + 0.64 * pRepair;
    const donorDy = (1 - pRepair) * 24;
    parts.push(
      `<line x1="420" y1="106" x2="454" y2="106" stroke="var(--accent)" stroke-width="2.4" opacity="${outOpacity.toFixed(2)}"/>`,
      `<polygon points="452,100 464,106 452,112" fill="var(--accent)" opacity="${outOpacity.toFixed(2)}"/>`,
      `<g opacity="${outOpacity.toFixed(2)}">`,
      `<rect x="468" y="46" width="176" height="120" rx="12" fill="${outFill}" stroke="${outStroke}" stroke-width="1.8"/>`,
      `<text x="556" y="66" text-anchor="middle" font-size="9.6" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${outStroke}">${ed === 'base' ? 'BASE EDITING' : (isHdr ? 'VIA HDR (PRECISA)' : 'VIA NHEJ (INDEL)')}</text>`
    );
    if (ed === 'base') {
      parts.push(
        `<line x1="484" y1="84" x2="628" y2="84" stroke="var(--tpl-top)" stroke-width="2.4"/>`,
        `<line x1="484" y1="100" x2="628" y2="100" stroke="var(--tpl-bot)" stroke-width="2.4"/>`,
        `<rect x="536" y="76" width="40" height="32" rx="5" fill="var(--base-u)" opacity="0.22" stroke="var(--base-u)" stroke-width="1.2"/>`,
        `<text x="556" y="95" text-anchor="middle" font-size="8.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--base-u)">C·G→T·A</text>`
      );
    } else if (isHdr) {
      parts.push(
        `<line x1="484" y1="84" x2="532" y2="84" stroke="var(--tpl-top)" stroke-width="2.4"/>`,
        `<line x1="580" y1="84" x2="628" y2="84" stroke="var(--tpl-top)" stroke-width="2.4"/>`,
        `<line x1="484" y1="100" x2="532" y2="100" stroke="var(--tpl-bot)" stroke-width="2.4"/>`,
        `<line x1="580" y1="100" x2="628" y2="100" stroke="var(--tpl-bot)" stroke-width="2.4"/>`,
        `<g transform="translate(0,${donorDy.toFixed(1)})"><rect x="532" y="78" width="48" height="28" rx="5" fill="var(--success)" stroke="var(--surface)" stroke-width="1.2"/><text x="556" y="95" text-anchor="middle" font-size="8.0" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--on-success)">Molde ✓</text></g>`
      );
    } else {
      parts.push(
        `<path d="M 484 84 H 540 L 548 79 L 556 89 L 564 84 H 628" fill="none" stroke="var(--danger)" stroke-width="2.4"/>`,
        `<path d="M 484 100 H 540 L 548 95 L 556 105 L 564 100 H 628" fill="none" stroke="var(--danger)" stroke-width="2.4"/>`,
        `<text x="556" y="77" text-anchor="middle" font-size="7.5" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--danger)">−2 pb (Indel)</text>`
      );
    }
    parts.push(
      `<text x="556" y="124" text-anchor="middle" font-size="8.2" font-family="IBM Plex Mono, monospace" fill="currentColor">${ed === 'base' ? 'Sem quebra dupla (DSB = 0)' : (isHdr ? 'Fase S/G2 · sem frameshift' : 'Frameshift → Knockout')}</text>`,
      `<text x="556" y="152" text-anchor="middle" font-size="7.8" font-weight="700" fill="${outStroke}">${stg === 4 ? 'Desfecho celular ativo' : 'Avance p/ Etapa 4 (Reparo)'}</text></g>`
    );
    gAnim.innerHTML = parts.join('');
    if (captionHost) captionHost.textContent = stepNotes[stg];
    if (stg !== lastNotifiedStage) {
      lastNotifiedStage = stg;
      onStageChange?.(stg);
    }
  };

  host.appendChild(svg);
  const stageToT = { 1: 0.85, 2: 1.92, 3: 2.92, 4: 4.0 };
  drawFrame(playing ? 0 : (stageToT[initStg] ?? 4.0));

  if (playing && !isReducedMotion()) {
    let curT = 0;
    let lastTs = 0;
    let rafId = 0;
    const stopLoop = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    };
    const tick = (ts) => {
      if (!host.isConnected || document.hidden) {
        stopLoop();
        return;
      }
      if (host.offsetParent !== null) {
        const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
        curT = (curT + dt * 0.44) % 4.35;
        drawFrame(Math.min(4, curT));
      }
      lastTs = ts;
      rafId = requestAnimationFrame(tick);
    };
    const startLoop = () => {
      if (rafId || document.hidden || !host.isConnected) return;
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    };
    const onVisibilityChange = () => {
      if (!host.isConnected) {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        stopLoop();
        return;
      }
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoop();
    host._rafCancel = () => {
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 7: GENÉTICA MENDELIANA, DIÍBRIDO 9:3:3:1 & EPISTASIA
 * ═══════════════════════════════════════════════════════════════ */
const ATLAS_MENDEL_SCENARIOS = {
  complete: {
    cross: 'Yy × Yy (1ª Lei · Dominância Completa 3:1 · 1 Lócus)',
    basicCross: 'Yy × Yy (1ª Lei · 3 Amarelas : 1 Verde)',
    items: [
      { label: 'Amarela Lisa (Y_)', ratio: '3/4 (75%)', color: 'var(--warn)', count: 3 },
      { label: 'Verde Lisa (yy)', ratio: '1/4 (25%)', color: 'var(--success)', count: 1 }
    ]
  },
  dihybrid: {
    cross: 'YyRr × YyRr (2ª Lei · Diíbrido 9:3:3:1)',
    basicCross: 'YyRr × YyRr (2 Características · 9:3:3:1)',
    items: [
      { label: 'Amar. Lisa (Y_R_)', ratio: '9/16 (56,3%)', color: 'var(--warn)', count: 9 },
      { label: 'Amar. Rug. (Y_rr)', ratio: '3/16 (18,8%)', color: 'var(--base-t)', count: 3 },
      { label: 'Verde Lisa (yyR_)', ratio: '3/16 (18,8%)', color: 'var(--success)', count: 3 },
      { label: 'Verde Rug. (yyrr)', ratio: '1/16 (6,3%)', color: 'var(--accent)', count: 1 }
    ]
  },
  incomplete: {
    cross: 'Rr × Rr (Dominância Incompleta 1:2:1 · Flores)',
    basicCross: 'Rr × Rr (Mistura Intermediária · 1:2:1)',
    items: [
      { label: 'Vermelha (RR)', ratio: '1/4 (25%)', color: 'var(--danger)', count: 1 },
      { label: 'Rosa Interm. (Rr)', ratio: '2/4 (50%)', color: 'var(--base-u)', count: 2 },
      { label: 'Branca (rr)', ratio: '1/4 (25%)', color: 'var(--muted)', count: 1 }
    ]
  },
  abo: {
    cross: 'Iᴬi × Iᴮi (Alelos Múltiplos + Codominância ABO)',
    basicCross: 'Iᴬi × Iᴮi (Grupos Sanguíneos ABO)',
    items: [
      { label: 'AB (IᴬIᴮ)', sub: 'Antíg. A+B · s/ Anti', ratio: '1/4 (25%)', color: 'var(--base-u)', count: 1 },
      { label: 'A (Iᴬi)', sub: 'GalNAc · Anti-B', ratio: '1/4 (25%)', color: 'var(--accent)', count: 1 },
      { label: 'B (Iᴮi)', sub: 'Gal · Anti-A', ratio: '1/4 (25%)', color: 'var(--base-a)', count: 1 },
      { label: 'O (ii)', sub: 'Subs. H · Anti-A,B', ratio: '1/4 (25%)', color: 'var(--base-t)', count: 1 }
    ]
  },
  epistasis: {
    cross: 'BbEe × BbEe (Epistasia Recessiva 9:3:4)',
    basicCross: 'BbEe × BbEe (Um gene bloqueia o outro · 9:3:4)',
    items: [
      { label: 'Preto (B_E_)', ratio: '9/16 (56,3%)', color: 'var(--fg)', count: 9 },
      { label: 'Chocolate (bbE_)', ratio: '3/16 (18,8%)', color: 'color-mix(in srgb, var(--base-t) 62%, black)', count: 3 },
      { label: 'Amarelo (__ee)', ratio: '4/16 (25,0%)', color: 'color-mix(in srgb, var(--warn) 72%, yellow)', count: 4 }
    ]
  }
};

export function renderAtlasMendelSvg(host, mode = 'complete') {
  if (!host) return;
  host.textContent = '';

  const isBasic = getAtlasLayer() === 'basic';
  const sc = ATLAS_MENDEL_SCENARIOS[mode] || ATLAS_MENDEL_SCENARIOS.complete;
  const isDihybrid = mode === 'dihybrid';
  const isEpi = mode === 'epistasis';
  const isAbo = mode === 'abo';
  const hasBlank = mode === 'complete' || isDihybrid || isEpi;
  const viewH = isDihybrid ? 174 : (isAbo ? 148 : (hasBlank ? 146 : 132));
  const svg = elSvg('svg', { viewBox: `0 0 600 ${viewH}`, role: 'img', 'aria-label': sc.cross });

  const mDefs = elSvg('defs');
  mDefs.innerHTML = build3dDefs('a7m') +
    `<radialGradient id="a7m-pea-yellow" cx="34%" cy="30%" r="68%">` +
    `<stop offset="0%" stop-color="color-mix(in srgb, var(--warn) 35%, white)"/>` +
    `<stop offset="48%" stop-color="color-mix(in srgb, var(--warn) 70%, yellow)"/>` +
    `<stop offset="100%" stop-color="var(--warn)"/>` +
    `</radialGradient>` +
    `<radialGradient id="a7m-pea-green" cx="34%" cy="30%" r="68%">` +
    `<stop offset="0%" stop-color="color-mix(in srgb, var(--success) 45%, white)"/>` +
    `<stop offset="52%" stop-color="var(--success)"/>` +
    `<stop offset="100%" stop-color="color-mix(in srgb, var(--success) 56%, black)"/>` +
    `</radialGradient>`;
  svg.appendChild(mDefs);

  svg.appendChild(elSvg('text', { x: 16, y: 21, 'font-size': 10.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
    isBasic ? sc.basicCross : sc.cross));

  const leftSpan = isDihybrid ? 372 : (isEpi ? 398 : 426);
  const colW = Math.floor(leftSpan / sc.items.length);
  const cardH = isDihybrid ? 106 : (isAbo ? 96 : 86);

  const drawPea = (parent, cx, cy, isYellow, isWrinkled) => {
    const fill = isYellow ? 'url(#a7m-pea-yellow)' : 'url(#a7m-pea-green)';
    const stroke = isYellow ? 'color-mix(in srgb, var(--warn) 68%, black)' : 'color-mix(in srgb, var(--success) 60%, black)';
    if (!isWrinkled) {
      const parts = [];
      emit3dSphere(parts, { cx, cy, r: 12.2, fill, stroke, strokeWidth: 1.4, label: '', shadowFilter: 'url(#a7m-shadow)' });
      appendMarkupGroup(parent, parts.join(''));
    } else {
      parent.appendChild(elSvg('path', {
        d: `M${cx - 10.5} ${cy - 4} Q${cx - 12} ${cy - 12} ${cx - 2} ${cy - 11} Q${cx + 8} ${cy - 13} ${cx + 11} ${cy - 3} Q${cx + 12} ${cy + 9} ${cx + 2} ${cy + 11} Q${cx - 11} ${cy + 11} ${cx - 10.5} ${cy - 4} Z`,
        fill, stroke, 'stroke-width': 1.5, filter: 'url(#a7m-shadow)'
      }));
      parent.appendChild(elSvg('path', { d: `M${cx - 5} ${cy - 2} Q${cx} ${cy + 4} ${cx + 5} ${cy - 3}`, fill: 'none', stroke: 'var(--surface)', 'stroke-width': 1.2, opacity: 0.55 }));
      parent.appendChild(elSvg('path', { d: `M${cx - 4} ${cy + 4} Q${cx + 1} ${cy + 7} ${cx + 6} ${cy + 3}`, fill: 'none', stroke: 'var(--surface)', 'stroke-width': 1.0, opacity: 0.45 }));
    }
  };

  sc.items.forEach((it, idx) => {
    const x0 = 14 + idx * colW;
    const cx = x0 + (colW - 6) / 2;
    const gCard = elSvg('g', { 'data-pheno-card': String(idx), role: 'button', tabindex: '0', 'aria-label': `Destacar fenótipo ${it.label}` });
    gCard.appendChild(elSvg('rect', { x: x0, y: 32, width: colW - 6, height: cardH, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)', 'stroke-width': 1.2 }));
    const cy = 57;

    if (mode === 'incomplete') {
      const petalFill = idx === 0
        ? 'var(--danger)'
        : (idx === 1 ? 'color-mix(in srgb, var(--danger) 42%, var(--surface))' : 'var(--surface)');
      const petalStroke = idx === 2 ? 'var(--muted)' : 'color-mix(in srgb, var(--danger) 68%, black)';
      for (let p = 0; p < 5; p++) {
        const ang = (p * Math.PI * 2) / 5 - Math.PI / 2;
        gCard.appendChild(elSvg('circle', {
          cx: (cx + Math.cos(ang) * 7.5).toFixed(1),
          cy: (cy + Math.sin(ang) * 7.5).toFixed(1),
          r: 6, fill: petalFill, stroke: petalStroke, 'stroke-width': 1.1, opacity: 0.94
        }));
      }
      gCard.appendChild(elSvg('circle', { cx, cy, r: 4.1, fill: 'var(--warn)', stroke: 'color-mix(in srgb, var(--warn) 55%, black)', 'stroke-width': 0.9 }));
    } else if (isAbo) {
      gCard.appendChild(elSvg('circle', { cx, cy, r: 10.5, fill: 'color-mix(in srgb, var(--danger) 28%, var(--surface))', stroke: 'var(--danger)', 'stroke-width': 1.7, filter: 'url(#a7m-shadow)' }));
      gCard.appendChild(elSvg('circle', { cx, cy, r: 4.6, fill: 'color-mix(in srgb, var(--danger) 16%, transparent)' }));
      const hasA = idx === 0 || idx === 1;
      const hasB = idx === 0 || idx === 2;
      [0, 60, 120, 180, 240, 300].forEach((deg, k) => {
        const rad = (deg * Math.PI) / 180;
        const ax = cx + Math.cos(rad) * 14.5;
        const ay = cy + Math.sin(rad) * 14.5;
        if (hasA && (!hasB || k % 2 === 0)) {
          gCard.appendChild(elSvg('polygon', {
            points: `${ax.toFixed(1)},${(ay - 3.2).toFixed(1)} ${(ax - 2.8).toFixed(1)},${(ay + 2.4).toFixed(1)} ${(ax + 2.8).toFixed(1)},${(ay + 2.4).toFixed(1)}`,
            fill: 'var(--accent)'
          }));
        } else if (hasB) {
          gCard.appendChild(elSvg('circle', { cx: ax.toFixed(1), cy: ay.toFixed(1), r: 2.6, fill: 'var(--base-a)' }));
        }
      });
    } else if (isEpi) {
      const coat = it.color;
      gCard.appendChild(elSvg('ellipse', { cx: cx - 10, cy: cy + 1, rx: 4.5, ry: 8.5, fill: coat, stroke: 'var(--border)', 'stroke-width': 0.8 }));
      gCard.appendChild(elSvg('ellipse', { cx: cx + 10, cy: cy + 1, rx: 4.5, ry: 8.5, fill: coat, stroke: 'var(--border)', 'stroke-width': 0.8 }));
      gCard.appendChild(elSvg('circle', { cx, cy: cy - 1, r: 10.5, fill: coat, stroke: 'var(--border)', 'stroke-width': 0.9, filter: 'url(#a7m-shadow)' }));
      gCard.appendChild(elSvg('ellipse', { cx, cy: cy + 4, rx: 5.5, ry: 4, fill: idx === 2 ? 'color-mix(in srgb, var(--warn) 45%, var(--surface))' : 'color-mix(in srgb, var(--surface) 26%, transparent)' }));
      const eyeClr = idx === 0 ? 'var(--surface)' : 'var(--fg)';
      gCard.appendChild(elSvg('circle', { cx: cx - 3.6, cy: cy - 2.5, r: 1.4, fill: eyeClr }));
      gCard.appendChild(elSvg('circle', { cx: cx + 3.6, cy: cy - 2.5, r: 1.4, fill: eyeClr }));
      gCard.appendChild(elSvg('ellipse', { cx, cy: cy + 2.6, rx: 2.4, ry: 1.6, fill: idx === 0 ? 'var(--muted)' : 'var(--fg)' }));
    } else if (isDihybrid) {
      drawPea(gCard, cx, cy, idx < 2, idx % 2 === 1);
    } else {
      // Monohíbrido 1 lócus: AMBAS lisas 3D (apenas cor Amarela Y_ vs Verde yy)
      drawPea(gCard, cx, cy, idx === 0, false);
    }

    gCard.appendChild(elSvg('text', { x: cx, y: 88, 'text-anchor': 'middle', 'font-size': isDihybrid ? 8.1 : 9.2, 'font-weight': 700, fill: 'currentColor' }, it.label));
    gCard.appendChild(elSvg('text', { x: cx, y: 102, 'text-anchor': 'middle', 'font-size': 8.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, it.ratio));
    if (it.sub) {
      gCard.appendChild(elSvg('text', { x: cx, y: 117, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, it.sub));
    }
    svg.appendChild(gCard);
  });

  // Painel direito: Punnett 2×2 / 4×4 interativo ou Rota Epistática (ATENÇÃO: em epistasis, o <rect> externo da caixa direita deve ser o ÚLTIMO <rect> do SVG!)
  if (isEpi) {
    const boxX = 418;
    const boxW = 172;
    const boxCx = boxX + boxW / 2;
    svg.appendChild(elSvg('rect', { x: boxX, y: 32, width: boxW, height: 86, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: boxCx, y: 45, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'ROTA EPISTÁTICA'));
    svg.appendChild(elSvg('text', { x: boxCx, y: 58, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, 'Precursor → B/b'));
    svg.appendChild(elSvg('text', { x: boxCx, y: 69, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Preto (B_) · Choc (bb)'));
    svg.appendChild(elSvg('line', { x1: boxX + 26, y1: 75, x2: boxX + boxW - 26, y2: 75, stroke: 'var(--border)', 'stroke-dasharray': '3 2' }));
    svg.appendChild(elSvg('text', { x: boxCx, y: 86, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'MC1R (ee) bloqueia'));
    svg.appendChild(elSvg('text', { x: boxCx, y: 97, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, '→ Amarelo (__ee)'));
    svg.appendChild(elSvg('text', { x: boxCx, y: 110, 'text-anchor': 'middle', 'font-size': 7.5, fill: 'var(--muted)' }, '9 B_E_ : 3 bbE_ : 4 __ee'));
  } else if (isDihybrid) {
    const boxX = 392;
    const boxW = 198;
    const gams = ['YR', 'Yr', 'yR', 'yr'];
    svg.appendChild(elSvg('rect', { x: boxX, y: 32, width: boxW, height: 118, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: boxX + boxW / 2, y: 45, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'PUNNETT 4×4 (CLIQUE)'));
    gams.forEach((g, i) => {
      svg.appendChild(elSvg('text', { x: boxX + 44 + i * 38, y: 57, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, g));
      svg.appendChild(elSvg('text', { x: boxX + 14, y: 74 + i * 21, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, g));
    });
    gams.forEach((gr, r) => {
      gams.forEach((gc, c) => {
        const yAlleles = [gr[0], gc[0]].sort().join('');
        const rAlleles = [gr[1], gc[1]].sort().join('');
        const isY = yAlleles.includes('Y');
        const isR = rAlleles.includes('R');
        const phenoIdx = isY ? (isR ? 0 : 1) : (isR ? 2 : 3);
        const rx = boxX + 26 + c * 38;
        const ry = 62 + r * 21;
        const gCell = elSvg('g', { 'data-punnett-pheno': String(phenoIdx), role: 'button', tabindex: '0', 'aria-label': `Célula ${yAlleles}${rAlleles}` });
        gCell.appendChild(elSvg('rect', {
          x: rx, y: ry, width: 35, height: 18, rx: 4,
          fill: `color-mix(in srgb, ${sc.items[phenoIdx].color} 16%, var(--surface))`,
          stroke: 'var(--border)', 'stroke-width': 1
        }));
        gCell.appendChild(elSvg('text', { x: rx + 17.5, y: ry + 11.8, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, `${yAlleles}${rAlleles}`));
        svg.appendChild(gCell);
      });
    });
  } else {
    const boxX = 446;
    const boxW = 140;
    const pCells = mode === 'incomplete'
      ? { top: ['R', 'r'], side: ['R', 'r'], cells: [{ g: 'RR', p: 0 }, { g: 'Rr', p: 1 }, { g: 'Rr', p: 1 }, { g: 'rr', p: 2 }] }
      : (isAbo
        ? { top: ['Iᴬ', 'i'], side: ['Iᴮ', 'i'], cells: [{ g: 'IᴬIᴮ', p: 0 }, { g: 'Iᴮi', p: 2 }, { g: 'Iᴬi', p: 1 }, { g: 'ii', p: 3 }] }
        : { top: ['Y', 'y'], side: ['Y', 'y'], cells: [{ g: 'YY', p: 0 }, { g: 'Yy', p: 0 }, { g: 'Yy', p: 0 }, { g: 'yy', p: 1 }] });
    svg.appendChild(elSvg('rect', { x: boxX, y: 32, width: boxW, height: cardH, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: boxX + boxW / 2, y: 46, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'PUNNETT 2×2 (CLIQUE)'));
    [0, 1].forEach((c) => svg.appendChild(elSvg('text', { x: 492 + c * 42, y: 60, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' }, pCells.top[c])));
    [0, 1].forEach((r) => svg.appendChild(elSvg('text', { x: 462, y: 78 + r * 22, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' }, pCells.side[r])));
    pCells.cells.forEach((cell, k) => {
      const rx = 474 + (k % 2) * 42;
      const ry = 65 + Math.floor(k / 2) * 22;
      const gCell = elSvg('g', { 'data-punnett-pheno': String(cell.p), role: 'button', tabindex: '0', 'aria-label': `Célula ${cell.g}` });
      gCell.appendChild(elSvg('rect', {
        x: rx, y: ry, width: 38, height: 18, rx: 4,
        fill: `color-mix(in srgb, ${sc.items[cell.p].color} 14%, var(--surface))`,
        stroke: 'var(--border)', 'stroke-width': 1
      }));
      gCell.appendChild(elSvg('text', { x: rx + 19, y: ry + 12, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, cell.g));
      svg.appendChild(gCell);
    });
  }

  if (hasBlank) {
    const basicHint = !isEpi
      ? 'Clique em uma célula do quadro ou cartão para destacar os pares equivalentes ("_" = qualquer 2º alelo).'
      : 'Clique em um cartão fenotípico para destacar os genótipos correspondentes ("_" = qualquer 2º alelo).';
    svg.appendChild(elSvg('text', { x: 300, y: viewH - 9, 'text-anchor': 'middle', 'font-size': 8.6, fill: 'var(--muted)' },
      isBasic
        ? basicHint
        : 'Notação "_" = qualquer segundo alelo (ex.: Y_ = YY ou Yy) · Clique em qualquer célula para destacar fenótipos.'));
  }

  // Interatividade: destaque cruzado Punnett ↔ Cartão fenotípico
  let activePheno = null;
  const applyHighlight = (idx) => {
    activePheno = activePheno === idx ? null : idx;
    svg.querySelectorAll('[data-pheno-card]').forEach((el) => {
      const match = activePheno === null || el.getAttribute('data-pheno-card') === activePheno;
      el.setAttribute('opacity', match ? '1' : '0.42');
      const rect = el.querySelector('rect');
      if (rect) {
        rect.setAttribute('stroke', activePheno !== null && match ? 'var(--accent)' : 'var(--border)');
        rect.setAttribute('stroke-width', activePheno !== null && match ? '2.2' : '1.2');
      }
    });
    svg.querySelectorAll('[data-punnett-pheno]').forEach((el) => {
      const match = activePheno === null || el.getAttribute('data-punnett-pheno') === activePheno;
      el.setAttribute('opacity', match ? '1' : '0.35');
      const rect = el.querySelector('rect');
      if (rect) {
        rect.setAttribute('stroke', activePheno !== null && match ? 'var(--accent)' : 'var(--border)');
        rect.setAttribute('stroke-width', activePheno !== null && match ? '2' : '1');
      }
    });
  };
  svg.querySelectorAll('[data-pheno-card], [data-punnett-pheno]').forEach((el) => {
    const idx = el.getAttribute('data-pheno-card') ?? el.getAttribute('data-punnett-pheno');
    const trigger = () => applyHighlight(idx);
    el.addEventListener('click', trigger);
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        trigger();
      }
    });
  });

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 8: EQUILÍBRIO DE HARDY-WEINBERG (PARÁBOLA + GRADE 10×10)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasPopgenSvg(host, p = 0.5, s = 0, summaryHost = null, { onPickP = null } = {}) {
  if (!host) return;
  host.textContent = '';

  const isBasic = getAtlasLayer() === 'basic';
  const q = Number((1 - p).toFixed(2));
  const p2 = p * p;
  const pq2 = 2 * p * q;
  const q2 = q * q;
  const wBar = p2 + pq2 + q2 * (1 - s);
  const pNext = s > 0 && wBar > 0 ? (p2 + 0.5 * pq2) / wBar : p;
  const deltaP = pNext - p;

  // Projeção multi-geração (20 gerações sob seleção recessiva s contra aa)
  let p20 = p;
  if (s > 0) {
    for (let g = 0; g < 20; g++) {
      const qg = 1 - p20;
      const wb = 1 - s * qg * qg;
      if (wb > 0) p20 = Math.min(0.995, (p20 * p20 + p20 * qg) / wb);
    }
  }

  const W = 600;
  const H = 216;
  const padL = 38;
  const plotRight = 358;
  const padT = 34;
  const padB = 30;
  const plotW = plotRight - padL;
  const plotH = H - padT - padB;
  const toX = (val) => padL + val * plotW;
  const toY = (val) => padT + (1 - val) * plotH;

  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curvas de Hardy-Weinberg e grade populacional 10 por 10' });
  const pDefs = elSvg('defs');
  pDefs.innerHTML = build3dDefs('a8p');
  svg.appendChild(pDefs);

  // Painel esquerdo: Parábola HW
  svg.appendChild(elSvg('rect', { x: 6, y: 6, width: 364, height: H - 12, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  [0, 0.5, 1].forEach((yVal) => {
    const y = toY(yVal);
    svg.appendChild(elSvg('line', { x1: padL, x2: plotRight, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 5, y: y + 3, 'text-anchor': 'end', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `${Math.round(yVal * 100)}%`));
  });

  const buildCurve = (fn, color) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const pv = i / 40;
      pts.push(`${toX(pv).toFixed(1)},${toY(fn(pv)).toFixed(1)}`);
    }
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: color, 'stroke-width': 2.4, points: pts.join(' ') }));
  };

  buildCurve((x) => x * x, 'var(--accent)');
  const pqPts = [`${toX(0).toFixed(1)},${toY(0).toFixed(1)}`];
  for (let i = 0; i <= 40; i++) {
    const pv = i / 40;
    pqPts.push(`${toX(pv).toFixed(1)},${toY(2 * pv * (1 - pv)).toFixed(1)}`);
  }
  pqPts.push(`${toX(1).toFixed(1)},${toY(0).toFixed(1)}`);
  svg.appendChild(elSvg('polygon', { points: pqPts.join(' '), fill: 'var(--base-a)', 'fill-opacity': 0.12 }));
  buildCurve((x) => 2 * x * (1 - x), 'var(--base-a)');
  buildCurve((x) => (1 - x) * (1 - x), 'var(--base-t)');

  const cx = toX(p);
  svg.appendChild(elSvg('line', { x1: cx, x2: cx, y1: padT, y2: H - padB, stroke: 'var(--fg)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));

  // Projeção multi-geração (t=0 → t=20) se s > 0
  if (s > 0 && p20 - p > 0.01) {
    const x20 = toX(Math.min(0.98, p20));
    svg.appendChild(elSvg('line', { x1: cx, y1: padT + 10, x2: x20, y2: padT + 10, stroke: 'var(--danger)', 'stroke-width': 2.2 }));
    svg.appendChild(elSvg('polygon', { points: `${(x20 - 5).toFixed(1)},${padT + 6} ${(x20 + 2).toFixed(1)},${padT + 10} ${(x20 - 5).toFixed(1)},${padT + 14}`, fill: 'var(--danger)' }));
    svg.appendChild(elSvg('text', { x: Math.min(plotRight - 42, (cx + x20) / 2), y: padT + 22, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, `20 ger.→p=${p20.toFixed(2)}`));
  }

  [
    { y: p2, color: 'var(--accent)' },
    { y: pq2, color: 'var(--base-a)' },
    { y: q2, color: 'var(--base-t)' }
  ].forEach((pt) => {
    svg.appendChild(elSvg('circle', { cx, cy: toY(pt.y), r: 4.8, fill: pt.color, stroke: 'var(--surface)', 'stroke-width': 1.5, filter: 'url(#a8p-shadow)' }));
  });

  [0, 0.25, 0.5, 0.75, 1].forEach((pv) => {
    svg.appendChild(elSvg('text', { x: toX(pv), y: H - 11, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `p=${pv.toFixed(2)}`));
  });

  svg.appendChild(elSvg('text', { x: 14, y: 22, 'font-size': 8.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    `p=${p.toFixed(2)} · q=${q.toFixed(2)}`));
  [
    { x: 112, color: 'var(--accent)', txt: `AA:${(p2 * 100).toFixed(0)}%` },
    { x: 192, color: 'var(--base-a)', txt: `Aa:${(pq2 * 100).toFixed(0)}%` },
    { x: 274, color: 'var(--base-t)', txt: `aa:${(q2 * 100).toFixed(0)}%` }
  ].forEach((leg) => {
    svg.appendChild(elSvg('circle', { cx: leg.x, cy: 19, r: 3.6, fill: leg.color }));
    svg.appendChild(elSvg('text', { x: leg.x + 7, y: 22, 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: leg.color, 'font-weight': 700 }, leg.txt));
  });

  if (onPickP) {
    const hitRect = elSvg('rect', { x: padL, y: padT, width: plotW, height: plotH, fill: 'transparent' });
    hitRect.addEventListener('click', (ev) => {
      const ctm = svg.getScreenCTM?.();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX;
      pt.y = ev.clientY;
      const local = pt.matrixTransform(ctm.inverse());
      const picked = Math.max(0.05, Math.min(0.95, (local.x - padL) / plotW));
      onPickP(picked);
    });
    svg.appendChild(hitRect);
  }

  // Painel direito: Grade Populacional 10×10 (100 indivíduos)
  svg.appendChild(elSvg('rect', { x: 378, y: 6, width: 216, height: H - 12, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 486, y: 22, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
    isBasic ? 'POPULAÇÃO (100 INDIV.)' : 'AMOSTRA 10×10 (100 INDIV.)'));

  const nAA100 = Math.round(p2 * 100);
  const nAa100 = Math.round(pq2 * 100);
  const naa100 = Math.max(0, 100 - nAA100 - nAa100);
  const gridParts = [];
  for (let i = 0; i < 100; i++) {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const gx = 398 + col * 19.5;
    const gy = 38 + row * 15;
    const cls = i < nAA100 ? 'AA' : (i < nAA100 + nAa100 ? 'Aa' : 'aa');
    const clr = cls === 'AA' ? 'var(--accent)' : (cls === 'Aa' ? 'var(--base-a)' : 'var(--base-t)');
    gridParts.push(`<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="5.2" fill="${clr}" fill-opacity="${cls === 'aa' && s > 0 ? '0.45' : '0.92'}" stroke="var(--surface)" stroke-width="0.9"/>`);
    if (cls === 'aa' && s > 0) {
      gridParts.push(`<line x1="${(gx - 3.5).toFixed(1)}" y1="${(gy - 3.5).toFixed(1)}" x2="${(gx + 3.5).toFixed(1)}" y2="${(gy + 3.5).toFixed(1)}" stroke="var(--danger)" stroke-width="1.3"/>`);
    }
  }
  appendMarkupGroup(svg, gridParts.join(''));
  svg.appendChild(elSvg('text', { x: 486, y: H - 12, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
    `${nAA100} AA · ${nAa100} Aa · ${naa100} aa${s > 0 ? ' (escudo Aa)' : ''}`));

  host.appendChild(svg);

  if (summaryHost) {
    const nAA = Math.round(p2 * 1000);
    const nAa = Math.round(pq2 * 1000);
    const naa = Math.max(0, 1000 - nAA - nAa);
    const ratioTxt = q2 <= 0
      ? 'portadores superam afetados em ∞×'
      : (pq2 >= q2
        ? `portadores superam afetados em ${(pq2 / q2).toFixed(1)}×`
        : `afetados superam portadores em ${(q2 / pq2).toFixed(1)}×`);
    const selTxt = s > 0 ? ` · Com seleção s=${s.toFixed(2)} vs aa: Δp = +${(deltaP * 100).toFixed(2)}%/geração (p'=${pNext.toFixed(3)}, em 20 ger. p=${p20.toFixed(2)})` : '';
    summaryHost.textContent = `Em 1.000 indivíduos (população diploide): ${nAA} AA · ${nAa} Aa portadores · ${naa} aa afetados (${ratioTxt})${selTxt}.`;
  }
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 9: CITOGENÉTICA DINÂMICA (MITOSE, MEIOSE I & MEIOSE II)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasCytogenSvg(host, mode = 'normal', { phase = 'meiosis2', playing = false, onPhaseChange = null, captionHost = null } = {}) {
  if (!host) return;
  host._rafCancel?.();
  host._rafCancel = null;
  host.textContent = '';

  const isBasic = getAtlasLayer() === 'basic';
  const modes = {
    mitosis: {
      title: isBasic ? 'MITOSE (1 CÉLULA → 2 CÉLULAS IDÊNTICAS 2n)' : 'MITOSE EQUACIONAL (2n → 2 Células 2n Idênticas)',
      gametes: ['2n', '2n'],
      color: 'var(--strand-lead)',
      caption: isBasic
        ? 'Na Mitose, os cromossomos duplicados se alinham no centro da célula e se dividem igualmente, formando duas células-filhas idênticas (2n).'
        : 'Na Mitose, cromossomos duplicados se alinham individualmente na placa metafásica com fibras bipolares anfitélicas e suas cromátides-irmãs separam-se igualmente para gerar duas células somáticas 2n.'
    },
    normal: {
      title: isBasic ? 'MEIOSE NORMAL (4 GAMETAS SAUDÁVEIS n)' : 'MEIOSE NORMAL (DISJUNÇÃO CORRETA · Crossing-over)',
      gametes: ['n', 'n', 'n', 'n'],
      color: 'var(--success)',
      caption: isBasic
        ? 'Na Meiose normal, os cromossomos trocam pedaços (crossing-over) e passam por duas divisões, formando 4 gametas saudáveis com metade dos cromossomos (n).'
        : 'Homólogos recombinam no paquíteno da Prófase I (crossing-over), separam-se na Meiose I em 2 células-filhas e as cromátides-irmãs segregam na Meiose II → 4 gametas euploides (n).'
    },
    m1: {
      title: isBasic ? 'ERRO NA MEIOSE I (CROMOSSOMOS NÃO SEPARAM)' : 'NÃO-DISJUNÇÃO NA MEIOSE I (PAR HOMÓLOGO JUNTO)',
      gametes: ['n+1', 'n+1', 'n−1', 'n−1'],
      color: 'var(--danger)',
      caption: isBasic
        ? 'Erro na 1ª divisão da Meiose: o par de cromossomos vai junto para o mesmo lado, deixando todos os 4 gametas com cromossomo sobrando (n+1) ou faltando (n−1).'
        : 'Erro em Meiose I: o par de homólogos não se separa na Anáfase I e migra para o mesmo polo → 100% gametas aneuploides (2 dissômicos heterodissômicos + 2 nulissômicos).'
    },
    m2: {
      title: isBasic ? 'ERRO NA MEIOSE II (METADE DOS GAMETAS ALTERADA)' : 'NÃO-DISJUNÇÃO NA MEIOSE II (CROMÁTIDES IRMÃS)',
      gametes: ['n', 'n', 'n+1', 'n−1'],
      color: 'var(--base-t)',
      caption: isBasic
        ? 'A 1ª divisão ocorre bem, mas na 2ª divisão um par de cópias não se separa → metade dos gametas sai normal (n) e metade sai alterada (n+1 e n−1).'
        : 'Meiose I normal (2 células-filhas), mas falha na separação das cromátides-irmãs em uma célula na Meiose II → 50% gametas normais (n) + 25% (n+1 isodissomia) + 25% (n−1).'
    }
  };
  const cfg = modes[mode] || modes.normal;
  const PHASE_KEYS = ['prophase', 'metaphase', 'anaphase', 'telophase', 'meiosis2'];
  const phaseTitles = {
    prophase: mode === 'mitosis' ? 'Prófase Mitótica' : 'Prófase I (Sinapse & Crossing-over)',
    metaphase: mode === 'mitosis' ? 'Metáfase (Fibras Bipolares)' : 'Metáfase I (Tétrades)',
    anaphase: mode === 'm1' ? 'Anáfase I (Não-Disjunção!)' : (mode === 'mitosis' ? 'Anáfase (Cromátides Irmãs)' : 'Anáfase I (Homólogos)'),
    telophase: mode === 'mitosis' ? 'Telófase & Citocinese (2n)' : 'Telófase I (2 Células-Filhas)',
    meiosis2: mode === 'mitosis' ? 'Células-Filhas Finais (2n)' : 'Meiose II (2 Células → 4 Gametas)'
  };

  const svg = elSvg('svg', { viewBox: '0 0 660 226', role: 'img', 'aria-label': `Simulação ${cfg.title}` });
  const mitDefs = elSvg('defs');
  mitDefs.innerHTML = build3dDefs('mit3d') +
    `<radialGradient id="mit3d-cent" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="var(--surface)"/><stop offset="100%" stop-color="var(--border)"/></radialGradient>`;
  const gStatic = elSvg('g');
  const gCell = elSvg('g');
  svg.append(mitDefs, gStatic, gCell);

  gStatic.appendChild(elSvg('rect', { x: 8, y: 6, width: 644, height: 214, rx: 12, fill: 'var(--bg)', stroke: 'var(--border)' }));
  gStatic.appendChild(elSvg('text', { x: 22, y: 24, 'font-size': 10, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.color }, cfg.title));

  gStatic.appendChild(elSvg('rect', { x: 406, y: 34, width: 234, height: 152, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)', filter: 'url(#mit3d-shadow)' }));
  gStatic.appendChild(elSvg('text', { x: 523, y: 50, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
    mode === 'mitosis' ? 'RESULTADO: 2 CÉLULAS SOMÁTICAS' : 'RESULTADO: 4 GAMETAS HAPLOIDES'));

  cfg.gametes.forEach((g, idx) => {
    const gx = cfg.gametes.length === 2 ? (468 + idx * 110) : (464 + (idx % 2) * 116);
    const gy = cfg.gametes.length === 2 ? 114 : (84 + Math.floor(idx / 2) * 62);
    const isAnom = mode !== 'mitosis' && g !== 'n';
    const isZero = g.includes('−');
    const stroke = isAnom ? cfg.color : (mode === 'mitosis' ? 'var(--strand-lead)' : 'var(--success)');
    gStatic.appendChild(elSvg('circle', {
      cx: gx, cy: gy, r: 23, fill: 'var(--bg)', stroke, 'stroke-width': 1.9,
      'stroke-dasharray': isZero ? '4 3' : '',
      filter: 'url(#mit3d-shadow)'
    }));
    if (g === '2n') {
      gStatic.appendChild(elSvg('rect', { x: gx - 8, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--accent)' }));
      gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
    } else if (g === 'n') {
      const clr = idx < 2 ? 'var(--accent)' : 'var(--base-t)';
      const tipClr = idx === 1 ? 'var(--base-t)' : (idx === 2 ? 'var(--accent)' : null);
      gStatic.appendChild(elSvg('rect', { x: gx - 2.5, y: gy - 14, width: 5, height: 13, rx: 2, fill: clr }));
      if (tipClr) {
        gStatic.appendChild(elSvg('rect', { x: gx - 2.5, y: gy - 5.5, width: 5, height: 4.5, rx: 1.5, fill: tipClr }));
      }
    } else if (g.includes('+')) {
      if (mode === 'm2') {
        gStatic.appendChild(elSvg('rect', { x: gx - 8, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
        gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
        gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 5.5, width: 5, height: 4.5, rx: 1.5, fill: 'var(--accent)' }));
      } else {
        gStatic.appendChild(elSvg('rect', { x: gx - 8, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--accent)' }));
        gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
      }
    } else {
      gStatic.appendChild(elSvg('rect', { x: gx - 2.5, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'none', stroke: 'var(--muted)', 'stroke-dasharray': '2 2' }));
    }
    gStatic.appendChild(elSvg('text', { x: gx, y: gy + 14, 'text-anchor': 'middle', 'font-size': 9.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: stroke }, g));
  });

  const drawChrom = (parent, x, y, color, isX = true, chiasmaTipColor = null, scale = 1) => {
    const g = elSvg('g', { transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${scale})`, filter: 'url(#mit3d-shadow)' });
    if (isX) {
      g.appendChild(elSvg('line', { x1: -6, y1: -12, x2: 6, y2: 12, stroke: color, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: 6, y1: -12, x2: -6, y2: 12, stroke: color, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: -6.5, y1: -11.5, x2: 5.5, y2: 11.5, stroke: 'var(--surface)', 'stroke-opacity': 0.34, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: 5.5, y1: -11.5, x2: -6.5, y2: 11.5, stroke: 'var(--surface)', 'stroke-opacity': 0.34, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
      if (chiasmaTipColor) {
        g.appendChild(elSvg('line', { x1: 2, y1: 4, x2: 6, y2: 12, stroke: chiasmaTipColor, 'stroke-width': 5.4, 'stroke-linecap': 'round' }));
      }
    } else {
      g.appendChild(elSvg('line', { x1: 0, y1: -12, x2: 0, y2: 12, stroke: color, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: -0.7, y1: -11.5, x2: -0.7, y2: 11.5, stroke: 'var(--surface)', 'stroke-opacity': 0.36, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
      if (chiasmaTipColor) {
        g.appendChild(elSvg('line', { x1: 0, y1: 5, x2: 0, y2: 12, stroke: chiasmaTipColor, 'stroke-width': 5.4, 'stroke-linecap': 'round' }));
      }
    }
    g.appendChild(elSvg('circle', { cx: 0, cy: 0, r: 3.1, fill: 'url(#mit3d-cent)', stroke: color, 'stroke-width': 1.4 }));
    parent.appendChild(g);
  };

  const lerp = (a, b, f) => a + (b - a) * Math.max(0, Math.min(1, f));

  const renderPhaseFrame = (pFloat) => {
    gCell.textContent = '';
    const pIdx = Math.min(4, Math.floor(pFloat));
    const t = pFloat - pIdx;
    const phaseName = PHASE_KEYS[Math.min(4, Math.round(pFloat))];
    const showChiasma = mode !== 'mitosis' && pFloat >= 0.45;

    // Fase Meiose II real em 2 células-filhas → 4 gametas (pFloat >= 3.05 em modos meióticos)
    if (mode !== 'mitosis' && pFloat >= 3.05) {
      const m2t = Math.min(1, (pFloat - 3.05) / 0.85);
      const cellFill = 'color-mix(in srgb, var(--accent) 11%, var(--surface))';
      [118, 294].forEach((cx, cellIdx) => {
        if (m2t < 0.72) {
          gCell.appendChild(elSvg('ellipse', { cx, cy: 111, rx: 74, ry: 58, fill: cellFill, stroke: cfg.color, 'stroke-width': 1.9, filter: 'url(#mit3d-shadow)' }));
          gCell.appendChild(elSvg('line', { x1: cx - 54, y1: 111, x2: cx + 54, y2: 111, stroke: 'var(--border)', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }));
          [56, 166].forEach((py) => gCell.appendChild(elSvg('circle', { cx, cy: py, r: 3.6, fill: 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 1 })));
        } else {
          gCell.appendChild(elSvg('ellipse', { cx, cy: 76, rx: 66, ry: 27, fill: cellFill, stroke: cfg.color, 'stroke-width': 1.7, filter: 'url(#mit3d-shadow)' }));
          gCell.appendChild(elSvg('ellipse', { cx, cy: 146, rx: 66, ry: 27, fill: cellFill, stroke: cfg.color, 'stroke-width': 1.7, filter: 'url(#mit3d-shadow)' }));
        }
        const dy = lerp(0, 35, m2t);
        if (mode === 'normal') {
          const baseClr = cellIdx === 0 ? 'var(--accent)' : 'var(--base-t)';
          const recClr = cellIdx === 0 ? 'var(--base-t)' : 'var(--accent)';
          if (m2t < 0.2) {
            drawChrom(gCell, cx, 111, baseClr, true, recClr, 0.92);
          } else {
            drawChrom(gCell, cx, 111 - dy, baseClr, false, cellIdx === 0 ? null : recClr, 0.85);
            drawChrom(gCell, cx, 111 + dy, baseClr, false, cellIdx === 0 ? recClr : null, 0.85);
          }
        } else if (mode === 'm1') {
          if (cellIdx === 0) {
            if (m2t < 0.2) {
              drawChrom(gCell, cx - 14, 111, 'var(--accent)', true, 'var(--base-t)', 0.86);
              drawChrom(gCell, cx + 14, 111, 'var(--base-t)', true, 'var(--accent)', 0.86);
            } else {
              drawChrom(gCell, cx - 12, 111 - dy, 'var(--accent)', false, null, 0.82);
              drawChrom(gCell, cx + 12, 111 - dy, 'var(--base-t)', false, 'var(--accent)', 0.82);
              drawChrom(gCell, cx - 12, 111 + dy, 'var(--accent)', false, 'var(--base-t)', 0.82);
              drawChrom(gCell, cx + 12, 111 + dy, 'var(--base-t)', false, null, 0.82);
            }
          } else {
            gCell.appendChild(elSvg('text', { x: cx, y: 79, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'n−1 (vazio)'));
            gCell.appendChild(elSvg('text', { x: cx, y: 149, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'n−1 (vazio)'));
          }
        } else if (mode === 'm2') {
          if (cellIdx === 0) {
            if (m2t < 0.2) {
              drawChrom(gCell, cx, 111, 'var(--accent)', true, 'var(--base-t)', 0.9);
            } else {
              drawChrom(gCell, cx, 111 - dy, 'var(--accent)', false, null, 0.85);
              drawChrom(gCell, cx, 111 + dy, 'var(--accent)', false, 'var(--base-t)', 0.85);
            }
          } else {
            // Não-disjunção M-II: ambas cromátides irmãs vão juntas para o gameta superior (n+1)
            const uy = 111 - dy;
            drawChrom(gCell, cx - 10, uy, 'var(--base-t)', false, null, 0.84);
            drawChrom(gCell, cx + 10, uy, 'var(--base-t)', false, 'var(--accent)', 0.84);
            if (m2t >= 0.45) {
              gCell.appendChild(elSvg('text', { x: cx, y: 149, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'n−1 (vazio)'));
            }
          }
        }
      });

      gCell.appendChild(elSvg('rect', { x: 22, y: 176, width: 266, height: 22, rx: 11, fill: 'var(--accent-soft)', stroke: cfg.color, 'stroke-width': 1.2 }));
      gCell.appendChild(elSvg('text', { x: 155, y: 190.5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.color },
        phaseTitles[phaseName] || phaseTitles.meiosis2));
      return;
    }

    const pinch = pFloat >= 2.6 ? Math.min(26, (pFloat - 2.6) * 26) : 0;
    const cellPath = pinch > 1
      ? `M 64 52 C 146 52, 186 ${68 + pinch}, 206 ${96 + pinch * 0.4} C 226 ${68 + pinch}, 266 52, 348 52 C 384 52, 392 170, 348 170 C 266 170, 226 ${154 - pinch}, 206 ${126 - pinch * 0.4} C 186 ${154 - pinch}, 146 170, 64 170 C 20 170, 28 52, 64 52 Z`
      : 'M 64 50 H 348 C 384 50, 392 172, 348 172 H 64 C 20 172, 28 50, 64 50 Z';
    gCell.appendChild(elSvg('path', { d: cellPath, fill: 'color-mix(in srgb, var(--accent) 12%, var(--surface))', stroke: cfg.color, 'stroke-width': 2, filter: 'url(#mit3d-shadow)' }));
    if (pFloat >= 2.8) {
      gCell.appendChild(elSvg('line', { x1: 206, y1: 94, x2: 206, y2: 128, stroke: cfg.color, 'stroke-width': 2.2, 'stroke-dasharray': '3 2', opacity: 0.72 }));
    }

    // Ásteres nos centrossomos e fibras do fuso
    [48, 364].forEach((px) => {
      for (let a = 0; a < 8; a++) {
        const rad = (a * Math.PI) / 4;
        gCell.appendChild(elSvg('line', {
          x1: (px + Math.cos(rad) * 5).toFixed(1),
          y1: (111 + Math.sin(rad) * 5).toFixed(1),
          x2: (px + Math.cos(rad) * 12).toFixed(1),
          y2: (111 + Math.sin(rad) * 12).toFixed(1),
          stroke: 'var(--accent)', 'stroke-width': 1.1, opacity: 0.45
        }));
      }
      gCell.appendChild(elSvg('circle', { cx: px, cy: 111, r: 4.8, fill: 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 1.2 }));
    });
    if (pFloat >= 0.4 && pFloat <= 3.6) {
      [78, 111, 144].forEach((my) => {
        gCell.appendChild(elSvg('path', {
          d: `M 53 111 Q 206 ${my} 359 111`,
          fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.34
        }));
      });
    }
    if (pFloat >= 0.7 && pFloat <= 1.9) {
      gCell.appendChild(elSvg('line', { x1: 206, y1: 56, x2: 206, y2: 166, stroke: 'var(--border)', 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }));
    }

    if (mode === 'mitosis') {
      // Mitose sem teleporte vertical: cromossomo A fica sempre em yA=88, cromossomo B em yB=134
      const yA = 88;
      const yB = 134;
      if (pFloat < 1.2) {
        const xOff = pFloat < 1 ? lerp(18, 0, t) : 0;
        const x1 = 206 - xOff;
        const x2 = 206 + xOff;
        if (pFloat >= 0.4) {
          // Fibras anfitélicas bipolares conectando AMBOS os polos a cada cinetócoro
          [[x1, yA], [x2, yB]].forEach(([cx, cy]) => {
            gCell.appendChild(elSvg('line', { x1: 48, y1: 111, x2: cx, y2: cy, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.72 }));
            gCell.appendChild(elSvg('line', { x1: 364, y1: 111, x2: cx, y2: cy, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.72 }));
          });
        }
        drawChrom(gCell, x1, yA, 'var(--accent)', true, null);
        drawChrom(gCell, x2, yB, 'var(--base-t)', true, null);
      } else {
        const sep = pFloat < 2.2 ? lerp(0, 94, (pFloat - 1.2) / 1.0) : 94;
        const xL = 206 - sep;
        const xR = 206 + sep;
        if (pFloat <= 3.1) {
          [[xL, yA, 48], [xR, yA, 364], [xL, yB, 48], [xR, yB, 364]].forEach(([cx, cy, px]) => {
            gCell.appendChild(elSvg('line', { x1: px, y1: 111, x2: cx, y2: cy, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.72 }));
          });
        }
        drawChrom(gCell, xL, yA, 'var(--accent)', false, null);
        drawChrom(gCell, xR, yA, 'var(--accent)', false, null);
        drawChrom(gCell, xL, yB, 'var(--base-t)', false, null);
        drawChrom(gCell, xR, yB, 'var(--base-t)', false, null);
      }
    } else {
      let xA = 206;
      let yA = 92;
      let xB = 206;
      let yB = 130;
      if (pFloat < 1) {
        xA = lerp(188, 206, t);
        xB = lerp(224, 206, t);
        yA = lerp(102, 92, t);
        yB = lerp(122, 130, t);
      } else if (pFloat < 2) {
        if (mode === 'm1') {
          xA = lerp(206, 108, t);
          xB = lerp(206, 126, t);
        } else {
          xA = lerp(206, 118, t);
          xB = lerp(206, 294, t);
        }
      } else {
        if (mode === 'm1') {
          xA = 108; xB = 126; yA = 94; yB = 128;
        } else {
          xA = 118; xB = 294;
        }
      }
      if (pFloat >= 0.4) {
        gCell.appendChild(elSvg('line', { x1: 48, y1: 111, x2: xA, y2: yA, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.7 }));
        gCell.appendChild(elSvg('line', { x1: mode === 'm1' && pFloat >= 1.2 ? 48 : 364, y1: 111, x2: xB, y2: yB, stroke: mode === 'm1' && pFloat >= 1.2 ? 'var(--danger)' : 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.75 }));
      }
      drawChrom(gCell, xA, yA, 'var(--accent)', true, showChiasma ? 'var(--base-t)' : null);
      drawChrom(gCell, xB, yB, 'var(--base-t)', true, showChiasma ? 'var(--accent)' : null);
    }

    gCell.appendChild(elSvg('rect', { x: 22, y: 176, width: 266, height: 22, rx: 11, fill: 'var(--accent-soft)', stroke: cfg.color, 'stroke-width': 1.2 }));
    gCell.appendChild(elSvg('text', { x: 155, y: 190.5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.color },
      phaseTitles[phaseName] || phaseTitles.prophase));
  };

  svg.appendChild(elSvg('text', { x: 330, y: 210, 'text-anchor': 'middle', 'font-size': 8.6, fill: 'var(--muted)' },
    mode === 'mitosis'
      ? 'Mitose: 2 células-filhas diploides (2n) geneticamente idênticas (sem crossing-over)'
      : (mode === 'm2'
        ? 'Não-Disjunção M-II: gameta (n+1) recebe 2 cromátides-irmãs da mesma origem (isodissomia)'
        : 'Cromátides azul (materna) e âmbar (paterna) · Pontas trocadas indicam recombinação por crossing-over')));

  host.appendChild(svg);
  if (captionHost) captionHost.textContent = cfg.caption;

  const startIdx = Math.max(0, PHASE_KEYS.indexOf(phase));
  let curFloat = startIdx;
  renderPhaseFrame(curFloat);

  const reduced = isReducedMotion();
  if (playing && !reduced) {
    let rafId = 0;
    let lastTs = 0;
    let lastDiscrete = startIdx;
    const stopLoop = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    };
    const step = (ts) => {
      if (!host.isConnected || document.hidden) {
        stopLoop();
        return;
      }
      if (host.offsetParent !== null) {
        const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
        curFloat = (curFloat + dt * 0.62) % 4.6;
        const discrete = Math.min(4, Math.round(curFloat));
        if (discrete !== lastDiscrete) {
          lastDiscrete = discrete;
          onPhaseChange?.(PHASE_KEYS[discrete]);
        }
        renderPhaseFrame(curFloat);
      }
      lastTs = ts;
      rafId = requestAnimationFrame(step);
    };
    const startLoop = () => {
      if (rafId || document.hidden || !host.isConnected) return;
      lastTs = 0;
      rafId = requestAnimationFrame(step);
    };
    const onVisibilityChange = () => {
      if (!host.isConnected) {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        stopLoop();
        return;
      }
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoop();
    host._rafCancel = () => {
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }
}

export function renderAtlasPedigreeSvg(host, descHost, patternKey = 'AR', { showGenotypes = true, consang = false } = {}) {
  if (!host) return;
  host.textContent = '';
  const pat = PEDIGREE_PATTERNS[patternKey] || PEDIGREE_PATTERNS.AR;
  const svg = renderPedigreeSvg(patternKey, { showGenotypes, showCarriers: true, showProband: true, consang });
  host.appendChild(svg);
  if (descHost) descHost.textContent = `${pat.name}: ${pat.desc}`;

  // Interatividade: clicar em qualquer indivíduo exibe status, genótipo e transmissão
  const shapes = [...svg.querySelectorAll('rect[width="32"][height="32"], circle[r="16"]')];
  const nodeIds = Object.keys(pat.genotypes || {});
  shapes.forEach((sh, idx) => {
    const id = nodeIds[idx];
    if (!id) return;
    sh.setAttribute('data-ped-node', id);
    sh.setAttribute('role', 'button');
    sh.setAttribute('tabindex', '0');
    sh.setAttribute('aria-label', `Inspecionar indivíduo ${id}`);
    const inspect = () => {
      const isAff = pat.affected?.has(id);
      const isCar = pat.carriers?.has(id);
      const geno = pat.genotypes?.[id] || '—';
      const status = isAff ? 'Afetado(a)' : (isCar ? 'Portador(a) assintomático(a)' : 'Não afetado(a)');
      shapes.forEach((s) => s.setAttribute('stroke-width', s === sh ? '3.4' : '2'));
      if (descHost) {
        descHost.textContent = `Indivíduo ${id} (${status} · Genótipo: ${geno}) — ${pat.name}. ${pat.recurrence || pat.desc}`;
      }
    };
    sh.addEventListener('click', inspect);
    sh.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        inspect();
      }
    });
  });
}

