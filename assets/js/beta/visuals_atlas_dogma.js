/**
 * assets/js/beta/visuals_atlas_dogma.js
 * Ilustrações SVG do Atlas Vivo: Roda de Códons (Cap. 4) e Dogma Central (Cap. 1).
 */

import { CODONS, getCodonTable } from './bio.js';
import {
  BASE_COLORS,
  GROOVE_OFFSET,
  emitContouredBase,
  emitLocalRotatedBase,
  emitHBondDots,
  emitHelixRibbon
} from './dna_glyphs.js';
import {
  build3dDefs,
  catmullRomPath,
  emit3dSphere,
  emit3dCapsule,
  emit3dEnzymeBlob
} from './svg_3d_defs.js';
import { renderAminoAcidSvg } from './aa_svg_structures.js';
import { SVG_NS, elSvg, getAtlasLayer } from './visuals_atlas_genetics.js';

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 4: RODA DE CÓDONS SVG INTERATIVA (3 ANÉIS · NCBI #1 / #2)
 * ═══════════════════════════════════════════════════════════════ */
const WHEEL_BASES = ['U', 'C', 'A', 'G'];
const MITO_REASSIGNED = new Set(['UGA', 'AUA', 'AGA', 'AGG']);
const BASE_FILL = {
  U: 'var(--base-u)',
  C: 'var(--base-c)',
  A: 'var(--base-a)',
  G: 'var(--base-g)'
};

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcSectorPath(cx, cy, rIn, rOut, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, rOut, startDeg);
  const p2 = polarToCartesian(cx, cy, rOut, endDeg);
  const p3 = polarToCartesian(cx, cy, rIn, endDeg);
  const p4 = polarToCartesian(cx, cy, rIn, startDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${large} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z'
  ].join(' ');
}

function aaColor(info) {
  if (!info) return 'var(--muted)';
  if (info.abbr === 'STOP') return 'var(--base-u)';
  if (info.type.includes('Apolar')) return 'var(--chem-apolar)';
  if (info.type.includes('Polar')) return 'var(--chem-polar)';
  if (info.type.includes('Ácido')) return 'var(--chem-acid)';
  if (info.type.includes('Básico')) return 'var(--chem-basic)';
  return 'var(--accent)';
}

export function renderCodonWheel(svgHost, detailHost, onSendCodon, onActiveChange, { geneticCode = 'standard' } = {}) {
  if (!svgHost) return;
  svgHost.textContent = '';

  const codonTable = getCodonTable(geneticCode) || CODONS;
  const isMito = geneticCode === 'mito_vert';
  const size = 430;
  const cx = size / 2;
  const cy = size / 2;
  const svg = elSvg('svg', {
    viewBox: `0 0 ${size} ${size}`,
    class: 'codon-wheel-svg',
    role: 'group',
    'aria-label': `Roda interativa do código genético (${isMito ? 'Mitocondrial #2' : 'Padrão #1'} · 5' para 3')`
  });

  let activeCodon = 'AUG';

  // Constrói o painel lateral UMA ÚNICA VEZ com altura fixa (evita piscar e saltos na tabela 64 códons!)
  const ui = {};
  if (detailHost) {
    detailHost.textContent = '';
    const head = document.createElement('div');
    head.className = 'wheel-detail-head';
    ui.tag = document.createElement('span');
    ui.tag.className = 'orf-frame-badge mono';
    ui.cls = document.createElement('span');
    ui.cls.className = 'aa-card-type';
    head.append(ui.tag, ui.cls);

    ui.title = document.createElement('h3');
    ui.title.className = 'wheel-detail-title';

    ui.degBadge = document.createElement('div');
    ui.degBadge.className = 'muted-text mono wheel-detail-deg';

    // Área de mídia com altura fixa para AA (SVG vetorial zwitteriônico pH 7,4) ou STOP
    ui.mediaBox = document.createElement('div');
    ui.mediaBox.className = 'wheel-detail-img';
    ui.svgHost = document.createElement('div');
    ui.svgHost.className = 'wheel-detail-svg';
    ui.stopPill = document.createElement('div');
    ui.stopPill.className = 'wheel-stop-card mono';
    ui.stopPill.hidden = true;
    ui.mediaBox.append(ui.svgHost, ui.stopPill);

    const meta = document.createElement('div');
    meta.className = 'biochem-metrics';
    ui.metrics = [];
    ['DNA Molde', 'Anticódon tRNA', 'Massa Molar', 'Hidropatia KD'].forEach((k) => {
      const tile = document.createElement('div');
      tile.className = 'metric-tile';
      const sp = document.createElement('span');
      sp.textContent = k;
      const st = document.createElement('strong');
      st.className = 'mono';
      tile.append(sp, st);
      meta.appendChild(tile);
      ui.metrics.push(st);
    });

    ui.btn = document.createElement('button');
    ui.btn.type = 'button';
    ui.btn.className = 'beta-btn-primary full-width';
    ui.btn.addEventListener('click', () => onSendCodon?.(activeCodon));

    ui.hintNote = document.createElement('p');
    ui.hintNote.className = 'muted-text wheel-detail-hint';

    detailHost.append(head, ui.title, ui.degBadge, ui.mediaBox, meta, ui.btn, ui.hintNote);
  }

  const STOP_NAMES = { UAA: 'Ocre (UAA)', UAG: 'Âmbar (UAG)', UGA: 'Opala (UGA)', AGA: 'Mito-STOP (AGA)', AGG: 'Mito-STOP (AGG)' };
  const rnaToDna = { A: 'T', U: 'A', C: 'G', G: 'C' };
  const rnaComp = { A: 'U', U: 'A', C: 'G', G: 'C' };

  const updateInspector = (codon) => {
    const info = codonTable[codon] || CODONS[codon];
    if (!info) return;
    activeCodon = codon;

    if (detailHost && ui.tag) {
      const dna = codon.split('').map(b => rnaToDna[b]).join('');
      const anti = codon.split('').map(b => rnaComp[b]).join('');
      const clr = aaColor(info);
      const isStop = info.abbr === 'STOP';
      const synCount = Object.values(codonTable).filter(v => v.abbr === info.abbr).length;
      const mitoTag = isMito && MITO_REASSIGNED.has(codon) ? ' · ★ mtDNA #2' : '';

      ui.tag.textContent = `5'-${codon}-3'${mitoTag}`;
      ui.cls.style.borderColor = clr;
      ui.cls.style.color = clr;
      ui.cls.textContent = info.type;
      ui.title.textContent = isStop
        ? `Códon de Parada · ${STOP_NAMES[codon] || info.name}`
        : `${info.name} (${info.abbr} · ${info.aa})`;
      ui.degBadge.textContent = isStop
        ? `Degenerescência: ${synCount} códons de terminação${isMito ? ' (mtDNA #2)' : ' (Ocre/Âmbar/Opala)'}`
        : (synCount === 1
          ? 'Degenerescência: 1 códon único · pareamento estrito (sem wobble)'
          : `Degenerescência: ${synCount} códons sinônimos · pos. 3 wobble`);

      if (isStop) {
        ui.svgHost.hidden = true;
        ui.stopPill.hidden = false;
        ui.stopPill.textContent = `■ STOP (${STOP_NAMES[codon] || codon}) · ${isMito ? 'mtRF1a / mtRF1' : 'RF1/RF2 / eRF1'}`;
      } else {
        ui.svgHost.innerHTML = renderAminoAcidSvg(info.abbr, info.type);
        ui.svgHost.hidden = false;
        ui.stopPill.hidden = true;
      }

      ui.metrics[0].textContent = `3'-${dna}-5'`;
      ui.metrics[1].textContent = `3'-${anti}-5'`;
      ui.metrics[2].textContent = isStop ? 'Sinal' : `${info.mw} Da`;
      ui.metrics[3].textContent = isStop ? 'Parada' : `${info.kd > 0 ? '+' : ''}${info.kd}`;
      ui.btn.disabled = false;
      ui.btn.textContent = `Enviar ${codon} para a Bancada →`;
      ui.hintNote.textContent = codon === 'AUG'
        ? 'Será enviada uma fita iniciadora (AUG) pronta para traduzir na Bancada.'
        : `Ao enviar à Bancada, um códon iniciador AUG é anteposto (TAC + trinca) para que o ribossomo traduza ${info.abbr}.`;
    }

    const b1Cur = codon[0];
    const b12Cur = codon.slice(0, 2);
    svg.querySelectorAll('.wheel-r1').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b1 === b1Cur);
      s.classList.remove('is-dimmed');
    });
    svg.querySelectorAll('.wheel-r2').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b12 === b12Cur);
      s.classList.remove('is-dimmed');
    });
    svg.querySelectorAll('.wheel-sector').forEach((s) => {
      s.classList.toggle('is-active', s.dataset.codon === codon);
      s.classList.remove('is-dimmed');
    });
    onActiveChange?.(codon, info);
  };

  const selectBase1 = (b1) => {
    if (detailHost && ui.tag) {
      ui.tag.textContent = `5'-${b1}__-3'`;
      ui.cls.style.borderColor = BASE_FILL[b1];
      ui.cls.style.color = BASE_FILL[b1];
      ui.cls.textContent = 'Passo 1 de 3';
      ui.title.textContent = `1ª Base Selecionada: ${b1}`;
      ui.degBadge.textContent = `16 códons possíveis começam com ${b1} — escolha a 2ª base no anel médio`;
      ui.svgHost.hidden = true;
      ui.stopPill.hidden = false;
      ui.stopPill.textContent = `2ª Base: clique em ${b1}U · ${b1}C · ${b1}A · ${b1}G no anel intermediário`;
      ui.metrics[0].textContent = `3'-${rnaToDna[b1]}__-5'`;
      ui.metrics[1].textContent = `3'-${rnaComp[b1]}__-5'`;
      ui.metrics[2].textContent = '4 famílias';
      ui.metrics[3].textContent = '16 trincas';
      ui.btn.disabled = true;
      ui.btn.textContent = 'Escolha a 2ª e 3ª bases na Roda →';
      ui.hintNote.textContent = 'Seleção progressiva ativa: navegue do centro (5\') para a borda (3\').';
    }
    svg.querySelectorAll('.wheel-r1').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b1 === b1);
      s.classList.toggle('is-dimmed', s.dataset.b1 !== b1);
    });
    svg.querySelectorAll('.wheel-r2').forEach((s) => {
      s.classList.remove('is-path-active');
      s.classList.toggle('is-dimmed', !s.dataset.b12?.startsWith(b1));
    });
    svg.querySelectorAll('.wheel-sector').forEach((s) => {
      s.classList.remove('is-active');
      s.classList.toggle('is-dimmed', !s.dataset.codon?.startsWith(b1));
    });
    onActiveChange?.(null, { prefix: b1 });
  };

  const selectBase2 = (b1, b2) => {
    const b12 = `${b1}${b2}`;
    if (detailHost && ui.tag) {
      const boxList = WHEEL_BASES.map((b3) => `${b12}${b3}→${(codonTable[`${b12}${b3}`] || CODONS[`${b12}${b3}`])?.abbr || '?'}`).join(' · ');
      ui.tag.textContent = `5'-${b12}_-3'`;
      ui.cls.style.borderColor = BASE_FILL[b2];
      ui.cls.style.color = BASE_FILL[b2];
      ui.cls.textContent = 'Passo 2 de 3';
      ui.title.textContent = `Prefixo ${b12}_ (4 códons na caixa)`;
      ui.degBadge.textContent = 'Escolha a 3ª base (posição wobble) no anel externo para fechar o aminoácido';
      ui.svgHost.hidden = true;
      ui.stopPill.hidden = false;
      ui.stopPill.textContent = boxList;
      ui.metrics[0].textContent = `3'-${b12.split('').map(x => rnaToDna[x]).join('')}_-5'`;
      ui.metrics[1].textContent = `3'-${b12.split('').map(x => rnaComp[x]).join('')}_-5'`;
      ui.metrics[2].textContent = '1 caixa';
      ui.metrics[3].textContent = '4 trincas';
      ui.btn.disabled = true;
      ui.btn.textContent = `Escolha a 3ª base (${b12}U/C/A/G) →`;
      ui.hintNote.textContent = 'Quase lá! A 3ª base define se há degenerescência sinônima ou troca química.';
    }
    svg.querySelectorAll('.wheel-r1').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b1 === b1);
      s.classList.toggle('is-dimmed', s.dataset.b1 !== b1);
    });
    svg.querySelectorAll('.wheel-r2').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b12 === b12);
      s.classList.toggle('is-dimmed', s.dataset.b12 !== b12);
    });
    svg.querySelectorAll('.wheel-sector').forEach((s) => {
      s.classList.remove('is-active');
      s.classList.toggle('is-dimmed', !s.dataset.codon?.startsWith(b12));
    });
    onActiveChange?.(null, { prefix: b12 });
  };

  // Anel 1 (Centro -> 1ª Base 5') — seleção progressiva passo 1
  WHEEL_BASES.forEach((b1, i1) => {
    const a1Start = i1 * 90;
    const a1End = a1Start + 90;
    const p1 = elSvg('path', {
      d: arcSectorPath(cx, cy, 34, 78, a1Start, a1End),
      class: 'wheel-ring-btn wheel-r1',
      'data-b1': b1,
      tabindex: '0',
      role: 'button',
      'aria-label': `1ª base ${b1}`,
      fill: BASE_FILL[b1],
      'fill-opacity': 0.36,
      stroke: 'var(--surface)',
      'stroke-width': 2
    });
    p1.addEventListener('click', () => selectBase1(b1));
    p1.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectBase1(b1); } });
    svg.appendChild(p1);
    const l1Pos = polarToCartesian(cx, cy, 56, a1Start + 45);
    svg.appendChild(elSvg('text', {
      x: l1Pos.x.toFixed(1), y: (l1Pos.y + 5).toFixed(1),
      'text-anchor': 'middle', 'font-size': 16, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)', 'pointer-events': 'none'
    }, b1));

    // Anel 2 (2ª Base) — seleção progressiva passo 2
    WHEEL_BASES.forEach((b2, i2) => {
      const a2Start = a1Start + i2 * 22.5;
      const a2End = a2Start + 22.5;
      const p2 = elSvg('path', {
        d: arcSectorPath(cx, cy, 80, 122, a2Start, a2End),
        class: 'wheel-ring-btn wheel-r2',
        'data-b12': `${b1}${b2}`,
        tabindex: '0',
        role: 'button',
        'aria-label': `1ª e 2ª bases ${b1}${b2}`,
        fill: BASE_FILL[b2],
        'fill-opacity': 0.28,
        stroke: 'var(--surface)',
        'stroke-width': 1.5
      });
      p2.addEventListener('click', () => selectBase2(b1, b2));
      p2.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectBase2(b1, b2); } });
      svg.appendChild(p2);
      const l2Pos = polarToCartesian(cx, cy, 101, a2Start + 11.25);
      svg.appendChild(elSvg('text', {
        x: l2Pos.x.toFixed(1), y: (l2Pos.y + 3.5).toFixed(1),
        'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800,
        'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)', 'pointer-events': 'none'
      }, b2));

      // Anel 3 (3ª Base 3' + Aminoácido)
      WHEEL_BASES.forEach((b3, i3) => {
        const codon = `${b1}${b2}${b3}`;
        const info = codonTable[codon] || CODONS[codon];
        const a3Start = a2Start + i3 * 5.625;
        const a3End = a3Start + 5.625;
        const midAngle = a3Start + 2.8125;
        const isMitoHit = isMito && MITO_REASSIGNED.has(codon);

        const sec = elSvg('path', {
          d: arcSectorPath(cx, cy, 124, 174, a3Start, a3End),
          class: `wheel-sector${isMitoHit ? ' is-mito-reassigned' : ''}`,
          'data-codon': codon,
          tabindex: '0',
          role: 'button',
          'aria-label': `Códon ${codon}, codifica ${info.name}${isMitoHit ? ' (reatribuído no mtDNA #2)' : ''}`,
          fill: aaColor(info),
          'fill-opacity': isMitoHit ? 0.42 : 0.22,
          stroke: isMitoHit ? 'var(--danger)' : 'var(--surface)',
          'stroke-width': isMitoHit ? 1.5 : 1
        });
        const ttl = document.createElementNS(SVG_NS, 'title');
        ttl.textContent = `${codon} → ${info.name} (${info.abbr})${isMitoHit ? ' ★ mtDNA #2' : ''}`;
        sec.appendChild(ttl);
        sec.addEventListener('mouseenter', () => updateInspector(codon));
        sec.addEventListener('click', () => updateInspector(codon));
        sec.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            updateInspector(codon);
          }
        });
        svg.appendChild(sec);

        // Letra da 3ª base
        const b3Pos = polarToCartesian(cx, cy, 136, midAngle);
        svg.appendChild(elSvg('text', {
          x: b3Pos.x.toFixed(1), y: (b3Pos.y + 2.8).toFixed(1),
          'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700,
          'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor', 'pointer-events': 'none'
        }, b3));
      });
    });
  });

  // Anel externo agrupado por aminoácidos sinônimos adjacentes (arcos fundidos — 0 colisões!)
  const orderedCodons = [];
  WHEEL_BASES.forEach((b1, i1) => {
    WHEEL_BASES.forEach((b2, i2) => {
      WHEEL_BASES.forEach((b3, i3) => {
        const codon = `${b1}${b2}${b3}`;
        const start = i1 * 90 + i2 * 22.5 + i3 * 5.625;
        orderedCodons.push({ start, end: start + 5.625, info: codonTable[codon] || CODONS[codon], isMitoHit: isMito && MITO_REASSIGNED.has(codon) });
      });
    });
  });
  const mergedRuns = [];
  for (const c of orderedCodons) {
    const prev = mergedRuns[mergedRuns.length - 1];
    if (prev && prev.info.abbr === c.info.abbr && prev.isMitoHit === c.isMitoHit) {
      prev.end = c.end;
    } else {
      mergedRuns.push({ start: c.start, end: c.end, info: c.info, isMitoHit: c.isMitoHit });
    }
  }
  mergedRuns.forEach((run) => {
    const pad = 1.0;
    const sAng = run.start + pad;
    const eAng = run.end - pad;
    const midAngle = (run.start + run.end) / 2;
    const clr = aaColor(run.info);
    if (eAng > sAng) {
      const pStart = polarToCartesian(cx, cy, 179, sAng);
      const pEnd = polarToCartesian(cx, cy, 179, eAng);
      const largeArc = eAng - sAng > 180 ? 1 : 0;
      svg.appendChild(elSvg('path', {
        d: `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A 179 179 0 ${largeArc} 1 ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`,
        fill: 'none', stroke: clr, 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.72, 'pointer-events': 'none'
      }));
    }
    const aaPos = polarToCartesian(cx, cy, 195, midAngle);
    const rot = midAngle > 180 ? midAngle + 90 : midAngle - 90;
    svg.appendChild(elSvg('text', {
      x: aaPos.x.toFixed(1), y: (aaPos.y + 2.6).toFixed(1),
      'text-anchor': 'middle',
      transform: `rotate(${rot.toFixed(1)} ${aaPos.x.toFixed(1)} ${aaPos.y.toFixed(1)})`,
      'font-size': (run.end - run.start) >= 11 ? 8.6 : 7.4,
      'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace',
      fill: clr,
      'pointer-events': 'none'
    }, `${run.info.abbr === 'STOP' ? 'STOP' : run.info.abbr}${run.isMitoHit ? '★' : ''}`));
  });

  // Miolo central (5'→3')
  svg.appendChild(elSvg('circle', { cx, cy, r: 32, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('text', { x: cx, y: cy - 2, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "5'→3'"));
  svg.appendChild(elSvg('text', { x: cx, y: cy + 11, 'text-anchor': 'middle', 'font-size': 7.8, fill: isMito ? 'var(--danger)' : 'var(--muted)' }, isMito ? 'mtDNA #2' : 'Códons'));

  svgHost.appendChild(svg);
  updateInspector(activeCodon);

  return { selectCodon: updateInspector, selectBase1, selectBase2 };
}


/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 1: DOGMA CENTRAL DA BIOLOGIA MOLECULAR (FLUXO & CÉLULA)
 * ═══════════════════════════════════════════════════════════════ */
const DOGMA_STAGES = {
  replication: {
    id: 'replication',
    title: '1. Replicação Semiconservativa (DNA ↻ DNA)',
    dir: "Síntese 5'→3' · Núcleo (Fase S)",
    enzymes: 'Helicase (CMG / DnaB) · Topoisomerase · Primase · DNA Polimerases · DNA Ligase',
    summary: 'Cada fita parental da dupla-hélice serve de molde para sintetizar uma fita complementar nova, garantindo cópia fiel do genoma antes da divisão celular.',
    ctaLabel: 'Abrir Simulador de Replicação →'
  },
  transcription: {
    id: 'transcription',
    title: '2. Transcrição & Processamento (DNA → RNAm)',
    dir: "Molde 3'→5' → RNA 5'→3'",
    enzymes: "RNA Polimerase II (ou σ⁷⁰) · Cap 5' (m⁷G) · Spliceossomo (GU–A–AG) · Poli-A Polimerase",
    summary: 'Um segmento gênico é aberto localmente em bolha de transcrição (~12 pb) para sintetizar pré-RNAm complementar (U no lugar de T). Em eucariotos, íntrons são excisados em laço Lariat.',
    ctaLabel: 'Abrir Transcrição & Splicing →'
  },
  translation: {
    id: 'translation',
    title: '3. Tradução Ribossomal (RNAm → Proteína)',
    dir: "Leitura 5'→3' → Cadeia N→C",
    enzymes: 'Ribossomo 80S/70S (ribozima 28S/23S rRNA) · Aminoacil-tRNAs · eEF1A/eEF2 · eRF1',
    summary: 'No citoplasma, o ribossomo decodifica cada trinca (códon) do RNAm via anticódon antiparalelo do tRNA e catalisa ligações peptídicas formando a cadeia nascente.',
    ctaLabel: 'Abrir Simulador de Tradução →'
  },
  folding: {
    id: 'folding',
    title: '4. Dobramento Polipeptídico (1ª → 4ª Ordem)',
    dir: 'Sequência N→C → Forma 3D Funcional',
    enzymes: 'Ligações Peptídicas (1ª) · Pontes H α/β (2ª) · Núcleo Hidrofóbico & S–S (3ª) · Subunidades (4ª)',
    summary: 'Seguindo o Princípio de Anfinsen, a cadeia dobra-se espontaneamente em α-hélices/folhas-β, glóbulo 3D funcional e complexos oligoméricos (como HbA α₂β₂) sem quebrar ligações peptídicas.',
    ctaLabel: 'Abrir Estrutura Proteica (1ª–4ª) →'
  },
  reverse: {
    id: 'reverse',
    title: 'Fluxo Especial · Transcrição Reversa (RNA → DNA)',
    dir: "Molde RNA 3'→5' → cDNA 5'→3'",
    enzymes: 'Transcriptase Reversa (Retrovírus) · Telomerase (TERT + molde interno TERC)',
    summary: 'Exceção prevista por Francis Crick (1970): enzimas RNA-dependentes sintetizam DNA a partir de RNA — essencial em retrovírus e na extensão dos telômeros humanos.',
    ctaLabel: 'Ver Telomerase na Replicação →'
  }
};

export function renderCentralDogmaVisual(host, detailHost, { view = 'flow', activeStage = 'replication', onSelectStage, onOpenSim } = {}) {
  if (!host) return;
  host.textContent = '';

  const isCell = view === 'cell';
  const isProk = view === 'prok';
  const isBasic = getAtlasLayer() === 'basic';
  const svg = elSvg('svg', {
    viewBox: '0 0 880 310',
    class: 'dogma-atlas-svg',
    role: 'group',
    'aria-label': isProk
      ? 'Esquema procariótico 3D do Dogma Central: Nucleoide, Transcrição e Tradução 70S acopladas'
      : (isCell
        ? 'Esquema celular 3D do Dogma Central: Núcleo, Poro Nuclear, Citoplasma e Dobramento Proteico'
        : 'Esquema 3D do Dogma Central da Biologia Molecular: Replicação, Transcrição, Tradução e Dobramento 1ª–4ª')
  });

  const drawMiniHelix = (x0, y0, len, amp, cycles) => {
    const g = elSvg('g');
    const step = 3.5;
    const pts = [];
    for (let dx = 0; dx <= len; dx += step) {
      const ang = (dx / len) * Math.PI * 2 * cycles + 0.35;
      pts.push({
        x: x0 + dx,
        yTop: y0 - amp * Math.cos(ang),
        yBot: y0 - amp * Math.cos(ang + GROOVE_OFFSET),
        dTop: Math.sin(ang),
        dBot: Math.sin(ang + GROOVE_OFFSET),
        bubEnv: 0
      });
    }
    const back = [];
    const halo = [];
    const front = [];
    const rungs = [];
    emitHelixRibbon(pts, true, 'var(--tpl-top)', back, halo, front, { widths: [2.2, 2.7, 3.3, 3.7] });
    emitHelixRibbon(pts, false, 'var(--tpl-bot)', back, halo, front, { widths: [2.2, 2.7, 3.3, 3.7] });

    const pairSeq = [['A', 'T'], ['C', 'G'], ['G', 'C'], ['T', 'A']];
    for (let i = 3; i < pts.length - 3; i += 4) {
      const ptL = pts[Math.max(0, i - 1)];
      const pt = pts[i];
      const ptR = pts[Math.min(pts.length - 1, i + 1)];
      const gap = pt.yBot - pt.yTop;
      const absGap = Math.abs(gap);
      if (absGap < 10.5) continue;
      const [b1, b2] = pairSeq[Math.floor(i / 4) % pairSeq.length];
      const sgn = gap >= 0 ? 1 : -1;
      const arm = Math.min(10.0, Math.max(2.6, absGap * 0.42));
      emitContouredBase(rungs, {
        x: pt.x, span: [ptL.yTop, pt.yTop, ptR.yTop], yTip: pt.yTop + sgn * arm, relief: 2.0, hw: 4.1, sgn,
        base: b1, col: BASE_COLORS[b1], opacity: pt.dTop < 0 ? 0.72 : 0.94, fontSize: 5.2
      });
      emitContouredBase(rungs, {
        x: pt.x, span: [ptL.yBot, pt.yBot, ptR.yBot], yTip: pt.yBot - sgn * arm, relief: 2.0, hw: 4.1, sgn: -sgn,
        base: b2, col: BASE_COLORS[b2], opacity: pt.dBot < 0 ? 0.72 : 0.94, fontSize: 5.2
      });
      if (absGap > 16) {
        emitHBondDots(rungs, { x: pt.x, yCenter: (pt.yTop + pt.yBot) * 0.5, hbCount: (b1 === 'A' || b1 === 'T') ? 2 : 3, opacity: 0.62, radius: 0.85, spacing: 2.0 });
      }
    }
    g.innerHTML = back.join('') + rungs.join('') + halo.join('') + front.join('');
    return g;
  };

  // Fita de RNAm limpa com backbone suave, brilho especular e bases chave-fechadura uniformes
  const drawRnaWave = (x1, y1, x2, y2, amp = 1.4, cycles = 2, withBases = true, baseSide = -1, skipRange = null) => {
    const g = elSvg('g');
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    let nx = -uy;
    let ny = ux;
    if ((baseSide < 0 && ny > 0) || (baseSide > 0 && ny < 0)) {
      nx = -nx;
      ny = -ny;
    }
    const steps = 24;
    const rnaSeq = ['C', 'G', 'A', 'U', 'G', 'C', 'A', 'U', 'G'];
    const baseParts = [];
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const off = Math.sin(f * Math.PI * 2 * cycles) * amp;
      const px = x1 + (x2 - x1) * f + nx * off;
      const py = y1 + (y2 - y1) * f + ny * off;
      d += `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)} `;
      const inSkip = skipRange && px >= skipRange[0] && px <= skipRange[1];
      if (withBases && !inSkip && i >= 2 && i <= steps - 2 && i % 3 === 0) {
        const b = rnaSeq[Math.floor(i / 3) % rnaSeq.length];
        emitContouredBase(baseParts, {
          x: px, span: [py, py, py], yTip: py + baseSide * 8.4, relief: 2.0, hw: 4.1, sgn: baseSide,
          base: b, col: BASE_COLORS[b], opacity: 0.92, fontSize: 5.2
        });
      }
    }
    g.innerHTML = baseParts.join('')
      + `<path d="${d}" fill="none" stroke="var(--base-u)" stroke-width="3.4" stroke-linecap="round"/>`
      + `<path d="${d}" fill="none" stroke="var(--surface)" stroke-width="1.0" stroke-linecap="round" opacity="0.38"/>`;
    return g;
  };

  // Bolha de Transcrição Flagship 3D com RNA Pol bilobada, Mg²⁺ e pareamento RNA:DNA chave-fechadura
  const drawTxBubbleUnit = (cx, cy, halfW = 68, polRx = 42) => {
    const g = elSvg('g');
    const xL = cx - halfW;
    const xR = cx + halfW;
    const parts = [];
    // RNA Pol II bilobada 3D atrás da bolha
    emit3dEnzymeBlob(parts, {
      cx, cy, rx: polRx, ry: 31, bilobed: true,
      fill: 'url(#at3d-rad-accent)', stroke: 'var(--accent)', strokeWidth: 1.9,
      shadowFilter: 'url(#at3d-shadow)'
    });
    // Fita codificante (superior) e Fita molde 3'→5' (inferior)
    parts.push(
      `<path d="M ${xL} ${cy - 4} H ${cx - 42} C ${cx - 24} ${cy - 28}, ${cx + 24} ${cy - 28}, ${cx + 42} ${cy - 4} H ${xR}" fill="none" stroke="var(--tpl-top)" stroke-width="3.2" stroke-linecap="round"/>`,
      `<path d="M ${xL} ${cy + 5} H ${cx - 42} C ${cx - 24} ${cy + 29}, ${cx + 24} ${cy + 29}, ${cx + 42} ${cy + 5} H ${xR}" fill="none" stroke="var(--tpl-bot)" stroke-width="3.2" stroke-linecap="round"/>`,
      `<circle cx="${cx + 16}" cy="${cy + 3}" r="2.6" fill="url(#at3d-bead-gold)" stroke="var(--surface)" stroke-width="0.7"/>`,
      `<text x="${cx}" y="${cy - 13}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--accent)">${isBasic ? 'RNA Pol' : (isProk ? 'RNA Pol (σ⁷⁰)' : 'RNA Pol II')}</text>`,
      `<text x="${xL + 4}" y="${cy - 8}" font-size="7.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--tpl-top)">5'</text>`,
      `<text x="${xR - 4}" y="${cy - 8}" text-anchor="end" font-size="7.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--tpl-top)">3'</text>`,
      `<text x="${xL + 4}" y="${cy + 16}" font-size="7.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--tpl-bot)">3'</text>`,
      `<text x="${xR - 4}" y="${cy + 16}" text-anchor="end" font-size="7.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--tpl-bot)">5'</text>`
    );
    // Híbrido RNA:DNA com bases chave-fechadura + pontes H
    const yTpl = cy + 25;
    const yRna = cy + 2;
    const hyPairs = [
      { bx: cx - 18, tB: 'T', rB: 'A', hb: 2 },
      { bx: cx,      tB: 'A', rB: 'U', hb: 2 },
      { bx: cx + 18, tB: 'C', rB: 'G', hb: 3 }
    ];
    hyPairs.forEach(({ bx, tB, rB, hb }) => {
      emitContouredBase(parts, {
        x: bx, span: [yTpl, yTpl, yTpl], yTip: yTpl - 9.2, relief: 2.2, hw: 4.8, sgn: -1,
        base: tB, col: BASE_COLORS[tB], opacity: 0.92, fontSize: 5.5
      });
      emitContouredBase(parts, {
        x: bx, span: [yRna, yRna, yRna], yTip: yRna + 9.2, relief: 2.2, hw: 4.8, sgn: 1,
        base: rB, col: BASE_COLORS[rB], opacity: 0.96, fontSize: 5.5
      });
      emitHBondDots(parts, { x: bx, yCenter: (yTpl + yRna) * 0.5, hbCount: hb, opacity: 0.65, radius: 0.85, spacing: 2.1 });
    });
    // Cauda ssRNA emergente com bases reais (emitLocalRotatedBase)
    parts.push(
      `<path d="M ${cx + 25} ${yRna} H ${cx - 24} C ${cx - 42} ${yRna + 4}, ${cx - 46} ${cy + 32}, ${xL + 6} ${cy + 45}" fill="none" stroke="var(--base-u)" stroke-width="3.2" stroke-linecap="round"/>`
    );
    emitLocalRotatedBase(parts, { x: cx - 44, yAttach: cy + 24, angleDeg: -36, hLen: 7.5, relief: 1.9, hw: 4.0, sgn: 1, base: 'C', col: BASE_COLORS.C, opacity: 0.92, fontSize: 5.4 });
    emitLocalRotatedBase(parts, { x: cx - 58, yAttach: cy + 38, angleDeg: -22, hLen: 7.5, relief: 1.9, hw: 4.0, sgn: 1, base: 'G', col: BASE_COLORS.G, opacity: 0.92, fontSize: 5.4 });
    parts.push(`<text x="${xL + 10}" y="${cy + 56}" font-size="7.4" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--base-u)">5' RNA</text>`);
    g.innerHTML = parts.join('');
    return g;
  };

  // Ribossomo Flagship 3D (60S/50S com túnel de saída + brilho + E/P/A + tRNA trevo + bases RNAm PARA CIMA!)
  const drawRibosomeUnit = (parent, cx, mrnaY, subLabel, trnaLabelX, { scale = 1, withMrna = true, aaLabel = 'M' } = {}) => {
    const sc = scale;
    const domeTop = mrnaY - 76 * sc;
    const rw = 58 * sc;
    parent.appendChild(elSvg('path', {
      d: `M ${(cx - rw).toFixed(1)} ${(mrnaY - 10).toFixed(1)} C ${(cx - rw - 4).toFixed(1)} ${(mrnaY - 58 * sc).toFixed(1)}, ${(cx - 24 * sc).toFixed(1)} ${domeTop.toFixed(1)}, ${cx} ${domeTop.toFixed(1)} C ${(cx + 24 * sc).toFixed(1)} ${domeTop.toFixed(1)}, ${(cx + rw + 4).toFixed(1)} ${(mrnaY - 58 * sc).toFixed(1)}, ${(cx + rw).toFixed(1)} ${(mrnaY - 10).toFixed(1)} Z`,
      fill: 'url(#at3d-rad-accent)', stroke: 'var(--accent)', 'stroke-width': 2 * sc, filter: 'url(#at3d-shadow)'
    }));
    // Túnel de saída polipeptídico translúcido + brilho especular superior
    parent.appendChild(elSvg('path', {
      d: `M ${(cx - 9 * sc).toFixed(1)} ${(mrnaY - 48 * sc).toFixed(1)} Q ${(cx - 13 * sc).toFixed(1)} ${(mrnaY - 62 * sc).toFixed(1)}, ${(cx - 16 * sc).toFixed(1)} ${(domeTop + 2).toFixed(1)} L ${(cx - 6 * sc).toFixed(1)} ${(domeTop + 2).toFixed(1)} Q ${(cx - 3 * sc).toFixed(1)} ${(mrnaY - 60 * sc).toFixed(1)}, ${(cx - 1 * sc).toFixed(1)} ${(mrnaY - 48 * sc).toFixed(1)} Z`,
      fill: 'var(--surface)', opacity: 0.56
    }));
    parent.appendChild(elSvg('path', {
      d: `M ${(cx - 26 * sc).toFixed(1)} ${(domeTop + 9 * sc).toFixed(1)} Q ${cx} ${(domeTop + 2 * sc).toFixed(1)}, ${(cx + 26 * sc).toFixed(1)} ${(domeTop + 10 * sc).toFixed(1)}`,
      fill: 'none', stroke: '#ffffff', 'stroke-width': 1.9, 'stroke-linecap': 'round', opacity: 0.38
    }));
    // Divisórias sutis dos sítios E · P · A dentro da subunidade maior
    parent.appendChild(elSvg('line', { x1: (cx - 21 * sc).toFixed(1), y1: (mrnaY - 54 * sc).toFixed(1), x2: (cx - 21 * sc).toFixed(1), y2: mrnaY - 13, stroke: 'var(--border)', 'stroke-width': 1, 'stroke-dasharray': '2 2' }));
    parent.appendChild(elSvg('line', { x1: (cx + 15 * sc).toFixed(1), y1: (mrnaY - 54 * sc).toFixed(1), x2: (cx + 15 * sc).toFixed(1), y2: mrnaY - 13, stroke: 'var(--border)', 'stroke-width': 1, 'stroke-dasharray': '2 2' }));
    if (sc >= 0.8) {
      parent.appendChild(elSvg('text', { x: (cx - 35 * sc).toFixed(1), y: (mrnaY - 44 * sc).toFixed(1), 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'E'));
      parent.appendChild(elSvg('text', { x: (cx - 3 * sc).toFixed(1), y: (mrnaY - 62 * sc).toFixed(1), 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'P'));
      parent.appendChild(elSvg('text', { x: (cx + 33 * sc).toFixed(1), y: (mrnaY - 44 * sc).toFixed(1), 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-t)' }, 'A'));
    }
    // Subunidade menor 40S/30S 3D com especular
    parent.appendChild(elSvg('rect', {
      x: (cx - 54 * sc).toFixed(1), y: mrnaY + 7, width: (108 * sc).toFixed(1), height: (23 * sc).toFixed(1), rx: (11.5 * sc).toFixed(1),
      fill: 'url(#at3d-vol-lead)', stroke: 'var(--strand-lead)', 'stroke-width': 1.8 * sc, filter: 'url(#at3d-shadow)'
    }));
    parent.appendChild(elSvg('line', {
      x1: (cx - 34 * sc).toFixed(1), y1: mrnaY + 10.5, x2: (cx + 22 * sc).toFixed(1), y2: mrnaY + 10.5,
      stroke: '#ffffff', 'stroke-width': 1.4, 'stroke-linecap': 'round', opacity: 0.34
    }));
    // Fita de RNAm limpa com baseSide = -1 (bases chave-fechadura para cima, sem colidir com o códon ativo do Sítio P)
    const tx = cx - 4 * sc;
    if (withMrna) {
      parent.appendChild(drawRnaWave(cx - 82 * sc, mrnaY, cx + 82 * sc, mrnaY, 1.1, 2, true, -1, [tx - 16 * sc, tx + 16 * sc]));
      if (sc >= 0.85) {
        parent.appendChild(elSvg('text', { x: (cx - 82 * sc).toFixed(1), y: mrnaY + 11, 'font-size': 7.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, "5'"));
        parent.appendChild(elSvg('text', { x: (cx + 82 * sc).toFixed(1), y: mrnaY + 11, 'text-anchor': 'end', 'font-size': 7.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, "3'"));
      }
    }
    if (subLabel) {
      parent.appendChild(elSvg('text', {
        x: cx, y: (mrnaY + 21.5 * sc).toFixed(1), 'text-anchor': 'middle', 'font-size': sc < 0.8 ? 6.8 : 7.6, 'font-weight': 800,
        'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)'
      }, subLabel));
    }

    // Códon ativo no Sítio P alinhado ao tRNA 3D com bases chave-fechadura reais + pontes de H
    const footY = mrnaY - 19 * sc;
    const armY = mrnaY - 37 * sc;
    const topY = mrnaY - 52 * sc;
    parent.appendChild(elSvg('path', {
      d: `M ${(tx - 3.6 * sc).toFixed(1)} ${(topY + 5 * sc).toFixed(1)} L ${(tx - 3.6 * sc).toFixed(1)} ${(armY - 3 * sc).toFixed(1)} C ${(tx - 13 * sc).toFixed(1)} ${(armY - 6 * sc).toFixed(1)}, ${(tx - 13.5 * sc).toFixed(1)} ${(armY + 6.5 * sc).toFixed(1)}, ${(tx - 5.2 * sc).toFixed(1)} ${(armY + 4 * sc).toFixed(1)} L ${(tx - 6.8 * sc).toFixed(1)} ${(footY - 2 * sc).toFixed(1)} Q ${tx.toFixed(1)} ${(footY + 2.5 * sc).toFixed(1)}, ${(tx + 6.8 * sc).toFixed(1)} ${(footY - 2 * sc).toFixed(1)} L ${(tx + 5.2 * sc).toFixed(1)} ${(armY + 4 * sc).toFixed(1)} C ${(tx + 13.5 * sc).toFixed(1)} ${(armY + 6.5 * sc).toFixed(1)}, ${(tx + 13 * sc).toFixed(1)} ${(armY - 6 * sc).toFixed(1)}, ${(tx + 3.6 * sc).toFixed(1)} ${(armY - 3 * sc).toFixed(1)} L ${(tx + 3.6 * sc).toFixed(1)} ${(topY + 5 * sc).toFixed(1)} Z`,
      fill: 'color-mix(in srgb, var(--base-t) 26%, var(--surface))', stroke: 'var(--base-t)', 'stroke-width': 1.5, 'stroke-linejoin': 'round', filter: 'url(#at3d-shadow)'
    }));
    const pairWrap = elSvg('g');
    const pairParts = [];
    const codonPairs = [
      { dx: -9.5 * sc, mB: 'A', aB: 'U', hb: 2 },
      { dx: 0,         mB: 'U', aB: 'A', hb: 2 },
      { dx: 9.5 * sc,  mB: 'G', aB: 'C', hb: 3 }
    ];
    codonPairs.forEach(({ dx, mB, aB, hb }) => {
      const bx = tx + dx;
      // CONTRATO E2E: [data-atlas-mrna-base="1"] com y < 190 na visão flow!
      emitContouredBase(pairParts, {
        x: bx, span: [mrnaY, mrnaY, mrnaY], yTip: mrnaY - 8.2 * sc, relief: 1.9 * sc, hw: 4.1 * sc, sgn: -1,
        base: mB, col: BASE_COLORS[mB], opacity: 0.98, fontSize: sc < 0.8 ? 4.6 : 5.4
      });
      pairParts.push(`<rect x="${(bx - 2.2 * sc).toFixed(1)}" y="${(mrnaY - 7.8 * sc).toFixed(1)}" width="${(4.4 * sc).toFixed(1)}" height="${(6.2 * sc).toFixed(1)}" fill="transparent" data-atlas-mrna-base="1"/>`);
      emitContouredBase(pairParts, {
        x: bx, span: [footY, footY, footY], yTip: footY + 7.2 * sc, relief: 1.7 * sc, hw: 3.9 * sc, sgn: 1,
        base: aB, col: BASE_COLORS[aB], opacity: 0.95, fontSize: sc < 0.8 ? 4.4 : 5.2
      });
      emitHBondDots(pairParts, { x: bx, yCenter: (mrnaY - 8.2 * sc + footY + 7.2 * sc) * 0.5, hbCount: hb, opacity: 0.72, radius: 0.85 * sc, spacing: 2.0 * sc });
    });
    pairWrap.innerHTML = pairParts.join('');
    parent.appendChild(pairWrap);
    const tBead = elSvg('g');
    const bParts = [];
    emit3dSphere(bParts, { cx: tx, cy: topY, r: 6.0 * sc, fill: 'url(#at3d-bead-apolar)', label: aaLabel, ink: 'var(--on-base-t)', fontSize: sc < 0.8 ? 6.2 : 7.4, shadowFilter: 'url(#at3d-shadow)' });
    tBead.innerHTML = bParts.join('');
    parent.appendChild(tBead);
    if (trnaLabelX !== null && trnaLabelX !== undefined) {
      parent.appendChild(elSvg('text', {
        x: trnaLabelX, y: topY + 2, 'font-size': 7.5, 'font-weight': 800,
        'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-t)'
      }, 'tRNA'));
    }
    return { anchorX: tx, anchorY: topY };
  };

  // Mini-ilustração Flagship 3D do Bloco 4 (Dobramento 1ª → 4ª Ordem com núcleo hidrofóbico + Heme Fe²⁺)
  const drawFoldingShowcase = (parent, xMid, topY) => {
    const g = elSvg('g');
    const parts = [];
    parts.push(`<text x="${xMid}" y="${topY + 6}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--accent)">${isBasic ? '2ª Espiral / Folha' : '2ª α-Hélice / Folha-β'}</text>`);
    parts.push(`<path d="M ${xMid - 42} ${topY + 24} C ${xMid - 28} ${topY + 12}, ${xMid - 14} ${topY + 34}, ${xMid} ${topY + 22} C ${xMid + 14} ${topY + 10}, ${xMid + 28} ${topY + 34}, ${xMid + 42} ${topY + 22}" fill="none" stroke="var(--accent)" stroke-width="5.2" stroke-linecap="round"/>`);
    parts.push(`<path d="M ${xMid - 42} ${topY + 22.8} C ${xMid - 28} ${topY + 10.8}, ${xMid - 14} ${topY + 32.8}, ${xMid} ${topY + 20.8} C ${xMid + 14} ${topY + 8.8}, ${xMid + 28} ${topY + 32.8}, ${xMid + 42} ${topY + 20.8}" fill="none" stroke="var(--surface)" stroke-width="1.5" stroke-linecap="round" opacity="0.45"/>`);
    parts.push(`<text x="${xMid}" y="${topY + 52}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--base-c)">${isBasic ? '3ª Forma 3D' : '3ª Glóbulo 3D + S–S'}</text>`);
    parts.push(`<ellipse cx="${xMid}" cy="${topY + 79}" rx="42" ry="20" fill="url(#at3d-vol-globule)" stroke="var(--base-c)" stroke-width="1.8" filter="url(#at3d-shadow)"/>`);
    parts.push(`<ellipse cx="${xMid}" cy="${topY + 79}" rx="18" ry="10" fill="url(#at3d-vol-core)" opacity="0.88"/>`);
    parts.push(`<path d="M ${xMid - 24} ${topY + 76} C ${xMid - 10} ${topY + 64}, ${xMid + 10} ${topY + 92}, ${xMid + 24} ${topY + 76}" fill="none" stroke="var(--accent)" stroke-width="3.0" stroke-linecap="round"/>`);
    parts.push(`<line x1="${xMid - 8}" y1="${topY + 68}" x2="${xMid + 10}" y2="${topY + 85}" stroke="url(#at3d-bead-gold)" stroke-width="3.2" stroke-linecap="round"/>`);
    parts.push(`<text x="${xMid}" y="${topY + 114}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--fg)">${isBasic ? '4ª Subunidades' : '4ª Complexo α₂β₂'}</text>`);
    const subs = [
      [xMid - 14, topY + 132, 'at3d-bead-polar', 'var(--on-chem-polar)', 'α₁'],
      [xMid + 14, topY + 132, 'at3d-bead-acid', 'var(--on-chem-acid)', 'β₁'],
      [xMid - 14, topY + 152, 'at3d-bead-acid', 'var(--on-chem-acid)', 'β₂'],
      [xMid + 14, topY + 152, 'at3d-bead-polar', 'var(--on-chem-polar)', 'α₂']
    ];
    subs.forEach(([sx, sy, gradId, ink, lbl]) => {
      emit3dSphere(parts, { cx: sx, cy: sy, r: 9.8, fill: `url(#${gradId})`, label: lbl, ink, fontSize: 7.4, shadowFilter: 'url(#at3d-shadow)' });
      parts.push(`<circle cx="${sx + 5.6}" cy="${sy - 5.2}" r="2.3" fill="url(#at3d-bead-gold)" stroke="var(--surface)" stroke-width="0.6"/>`);
    });
    g.innerHTML = parts.join('');
    parent.appendChild(g);
  };

  const makeHitCard = (stageId, x, y, w, h, title, accent) => {
    const isSel = activeStage === stageId;
    const g = elSvg('g', {
      class: `dogma-svg-hit dogma-stage-card${isSel ? ' is-selected' : ''}`,
      'data-dogma-stage': stageId,
      tabindex: '0',
      role: 'button',
      'aria-label': `${title} — clique para detalhar; clique duas vezes para abrir o simulador`
    });
    const ttl = document.createElementNS(SVG_NS, 'title');
    ttl.textContent = `${title} — duplo clique abre o simulador`;
    g.appendChild(ttl);
    g.appendChild(elSvg('rect', {
      x, y, width: w, height: h, rx: 12,
      fill: isSel ? `color-mix(in srgb, ${accent} 12%, var(--surface))` : 'var(--surface)',
      stroke: isSel ? accent : 'var(--border)',
      'stroke-width': isSel ? 2.4 : 1.4,
      filter: isSel ? 'url(#at3d-shadow)' : ''
    }));
    g.appendChild(elSvg('text', {
      x: x + w / 2, y: y + 18, 'text-anchor': 'middle',
      'font-size': 8.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace',
      fill: accent
    }, title));
    g.addEventListener('click', () => onSelectStage?.(stageId));
    g.addEventListener('dblclick', (e) => {
      e.preventDefault();
      onOpenSim?.(stageId);
    });
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelectStage?.(stageId);
      }
    });
    return g;
  };

  // Gradientes 3D puros unificados aos estúdios (zero overrides planos, zero hex fixo!)
  const dogmaDefs = elSvg('defs');
  dogmaDefs.innerHTML = build3dDefs('at3d');
  svg.appendChild(dogmaDefs);

  if (!isCell && !isProk) {
    // 1. Replicação B-DNA 3D Bidirecional (origem central ori: cada fita parental tem metade líder + metade tardia!)
    const gRepl = makeHitCard('replication', 12, 14, 194, 274, '1. REPLICAÇÃO (DNA ↻ DNA)', 'var(--strand-lead)');
    gRepl.appendChild(elSvg('path', {
      d: 'M 60 62 C 60 44, 158 44, 158 62',
      fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 2.2, 'stroke-dasharray': '5 3',
      class: 'dogma-flow-dash'
    }));
    gRepl.appendChild(elSvg('polygon', { points: '153,59 163,59 158,67', fill: 'var(--strand-lead)' }));
    gRepl.appendChild(elSvg('text', { x: 109, y: 40, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Duplicação Semiconservativa'));
    gRepl.appendChild(drawMiniHelix(28, 92, 160, 15, 2.5));
    // Bolha bidirecional com origem central (ori) em x=109
    gRepl.appendChild(elSvg('path', { d: 'M 24 186 H 54 C 72 154, 146 154, 164 186 H 194', fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 3.2 }));
    gRepl.appendChild(elSvg('path', { d: 'M 24 196 H 54 C 72 228, 146 228, 164 196 H 194', fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 3.2 }));
    gRepl.appendChild(elSvg('line', { x1: 109, y1: 156, x2: 109, y2: 226, stroke: 'var(--border)', 'stroke-width': 1, 'stroke-dasharray': '2 2' }));
    // Metade esquerda (forquilha ←): topo = Líder contínua (←), base = Tardia Okazaki (→)
    gRepl.appendChild(elSvg('path', { d: 'M 106 168 Q 86 168, 68 176', fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 3.0 }));
    gRepl.appendChild(elSvg('path', { d: 'M 68 206 Q 86 214, 106 214', fill: 'none', stroke: 'var(--strand-lag)', 'stroke-width': 3.0, 'stroke-dasharray': '6 3' }));
    // Metade direita (forquilha →): topo = Tardia Okazaki (←), base = Líder contínua (→)
    gRepl.appendChild(elSvg('path', { d: 'M 112 168 Q 132 168, 150 176', fill: 'none', stroke: 'var(--strand-lag)', 'stroke-width': 3.0, 'stroke-dasharray': '6 3' }));
    gRepl.appendChild(elSvg('path', { d: 'M 112 214 Q 132 214, 150 206', fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 3.0 }));
    gRepl.appendChild(elSvg('rect', { x: 96, y: 184, width: 26, height: 14, rx: 7, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 1.2 }));
    gRepl.appendChild(elSvg('text', { x: 109, y: 193.8, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'ori'));
    gRepl.appendChild(elSvg('text', { x: 109, y: 148, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, isBasic ? '← Líder | Tardia →' : '← Líder · Okazaki →'));
    gRepl.appendChild(elSvg('text', { x: 109, y: 238, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lag)' }, isBasic ? '← Tardia | Líder →' : '← Okazaki · Líder →'));
    gRepl.appendChild(elSvg('text', { x: 109, y: 256, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, '2 Duplas-Hélices Filhas'));
    gRepl.appendChild(elSvg('text', { x: 109, y: 272, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, isBasic ? "Cópia 5'→3' · Bidirecional" : "Síntese 5'→3' · Ligase"));
    svg.appendChild(gRepl);

    // Seta 1 -> 2
    svg.appendChild(elSvg('path', { d: 'M 208 128 H 226', stroke: 'var(--accent)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '223,122 232,128 223,134', fill: 'var(--accent)' }));

    // 2. Transcrição & Splicing Flagship 3D (RNA Pol II bilobada + cápsulas 3D Éxon/Poli-A + Lariat)
    const gTx = makeHitCard('transcription', 234, 14, 198, 224, '2. TRANSCRIÇÃO (DNA → RNA)', 'var(--base-u)');
    gTx.appendChild(drawTxBubbleUnit(333, 98, 86, 44));
    gTx.appendChild(elSvg('text', { x: 252, y: 170, 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, isBasic ? 'RNA mensageiro (RNAm)' : "5' Cap (m⁷G) · pré-RNAm"));
    const spWrap = elSvg('g');
    const spParts = [];
    emit3dCapsule(spParts, { x: 244, y: 186, width: 48, height: 19, rx: 6, fill: 'url(#at3d-cap-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.2, label: 'Éxon 1', ink: 'var(--on-strand-lead, #fff)', fontSize: 7.2, shadowFilter: 'url(#at3d-shadow)' });
    spParts.push(`<path d="M 294 194 C 296 176, 314 176, 314 186 C 314 191, 302 191, 305 183" fill="none" stroke="var(--base-u)" stroke-width="1.7" stroke-dasharray="2.5 2"/>`);
    spParts.push(`<circle cx="305" cy="183" r="2.3" fill="var(--base-a)"/>`);
    emit3dCapsule(spParts, { x: 316, y: 186, width: 48, height: 19, rx: 6, fill: 'url(#at3d-cap-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.2, label: 'Éxon 2', ink: 'var(--on-strand-lead, #fff)', fontSize: 7.2, shadowFilter: 'url(#at3d-shadow)' });
    emit3dCapsule(spParts, { x: 368, y: 186, width: 54, height: 19, rx: 9, fill: 'url(#at3d-vol-topo)', stroke: 'var(--enz-topo)', strokeWidth: 1.2, label: "Poli-A 3'", ink: 'var(--enz-topo)', fontSize: 7.0 });
    spWrap.innerHTML = spParts.join('');
    gTx.appendChild(spWrap);
    gTx.appendChild(elSvg('text', { x: 333, y: 224, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, isBasic ? 'Splicing (recorte de íntrons)' : 'Splicing (GU·A·AG) → Maduro'));
    svg.appendChild(gTx);

    const gRev = makeHitCard('reverse', 234, 246, 198, 42, '↺ TRANSCRIÇÃO REVERSA', 'var(--enz-hel)');
    gRev.appendChild(elSvg('text', { x: 333, y: 277, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'RT Retroviral · Telomerase (TERT)'));
    svg.appendChild(gRev);
    svg.appendChild(elSvg('path', {
      d: 'M 234 268 C 214 268, 210 250, 206 232',
      fill: 'none', stroke: 'var(--enz-hel)', 'stroke-width': 2.4, 'stroke-dasharray': '5 3',
      class: 'dogma-flow-dash'
    }));
    svg.appendChild(elSvg('polygon', { points: '201,236 205,224 211,233', fill: 'var(--enz-hel)' }));
    svg.appendChild(elSvg('text', { x: 218, y: 282, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'cDNA'));

    // Seta 2 -> 3
    svg.appendChild(elSvg('path', { d: 'M 434 128 H 452', stroke: 'var(--accent)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '449,122 458,128 449,134', fill: 'var(--accent)' }));

    // 3. Tradução 3D (C-terminal V ancorado no Sítio P → N-terminal M na ponta livre!)
    const gTr = makeHitCard('translation', 458, 14, 196, 274, '3. TRADUÇÃO (RNA → PROT)', 'var(--accent)');
    const pAnchor = drawRibosomeUnit(gTr, 556, 190, isBasic ? 'Ribossomo' : 'Ribossomo 80S/70S', 610, { aaLabel: 'V' });
    const aaPts = [[540, 114, 'at3d-bead-polar', 'var(--on-chem-polar)', 'S'], [526, 97, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'L'], [512, 84, 'at3d-bead-basic', 'var(--on-chem-basic)', 'H'], [502, 68, 'at3d-bead-acid', 'var(--on-chem-acid)', 'E'], [520, 54, 'at3d-bead-polar', 'var(--on-chem-polar)', 'T'], [540, 50, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'M']];
    const pWrap = elSvg('g');
    const pParts = [];
    const flowChainPts = [{ x: pAnchor.anchorX, y: pAnchor.anchorY }, ...aaPts.map(([ax, ay]) => ({ x: ax, y: ay }))];
    pParts.push(`<path d="${catmullRomPath(flowChainPts, 0.5)}" fill="none" stroke="var(--fg)" stroke-width="2.2" stroke-linecap="round"/>`);
    aaPts.forEach(([ax, ay, gradId, ink, lbl]) => {
      emit3dSphere(pParts, { cx: ax, cy: ay, r: 7.4, fill: `url(#${gradId})`, label: lbl, ink, fontSize: 7.5, shadowFilter: 'url(#at3d-shadow)' });
    });
    pWrap.innerHTML = pParts.join('');
    gTr.appendChild(pWrap);
    gTr.appendChild(elSvg('text', { x: 598, y: 60, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Proteína'));
    gTr.appendChild(elSvg('text', { x: 556, y: 254, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Códons → Aminoácidos'));
    gTr.appendChild(elSvg('text', { x: 556, y: 270, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, isBasic ? 'Início → Fim da Proteína' : 'N-terminal → C-terminal'));
    svg.appendChild(gTr);

    // Seta 3 -> 4
    svg.appendChild(elSvg('path', { d: 'M 656 128 H 674', stroke: 'var(--accent)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '671,122 680,128 671,134', fill: 'var(--accent)' }));

    // 4. Dobramento Polipeptídico (1ª -> 4ª Ordem)
    const gFold = makeHitCard('folding', 682, 14, 186, 274, '4. DOBRAMENTO (1ª–4ª)', 'var(--base-c)');
    drawFoldingShowcase(gFold, 775, 50);
    gFold.appendChild(elSvg('text', { x: 775, y: 254, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Anfinsen · Forma 3D Funcional'));
    gFold.appendChild(elSvg('text', { x: 775, y: 270, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-c)' }, '1ª → 2ª → 3ª → 4ª Ordem'));
    svg.appendChild(gFold);
  } else if (isProk) {
    // Visão Procariótica (Sem Membrana Nuclear — Transcrição & Tradução 70S Acopladas em Polissomo)
    svg.appendChild(elSvg('rect', { x: 8, y: 8, width: 864, height: 294, rx: 16, fill: 'color-mix(in srgb, var(--accent) 5%, var(--bg))', stroke: 'var(--accent)', 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }));
    svg.appendChild(elSvg('text', { x: 24, y: 28, 'font-size': 9.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'CÉLULA PROCARIÓTICA · NUCLEOIDE & CITOSOL (SEM ENVELOPE NUCLEAR)'));

    const gPRepl = makeHitCard('replication', 22, 42, 224, 240, '1. REPLICAÇÃO θ (oriC)', 'var(--strand-lead)');
    gPRepl.appendChild(drawMiniHelix(38, 108, 192, 15, 2.6));
    gPRepl.appendChild(elSvg('ellipse', { cx: 134, cy: 178, rx: 52, ry: 22, fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 2.8 }));
    gPRepl.appendChild(elSvg('ellipse', { cx: 134, cy: 178, rx: 38, ry: 13, fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 2.2, 'stroke-dasharray': '5 3' }));
    gPRepl.appendChild(elSvg('rect', { x: 116, y: 171, width: 36, height: 14, rx: 7, fill: 'var(--surface)', stroke: 'var(--enz-hel)', 'stroke-width': 1.2 }));
    gPRepl.appendChild(elSvg('text', { x: 134, y: 180.6, 'text-anchor': 'middle', 'font-size': 7.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'oriC'));
    gPRepl.appendChild(elSvg('text', { x: 134, y: 222, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'DNA Circular · DnaB + Pol III'));
    gPRepl.appendChild(elSvg('text', { x: 134, y: 242, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Sem histonas · Sem íntrons'));
    svg.appendChild(gPRepl);

    const gPTx = makeHitCard('transcription', 258, 42, 178, 240, '2. TRANSCRIÇÃO (σ⁷⁰)', 'var(--base-u)');
    gPTx.appendChild(drawTxBubbleUnit(347, 140, 74, 38));
    gPTx.appendChild(elSvg('text', { x: 347, y: 236, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'Sem Cap · Sem Splicing'));
    svg.appendChild(gPTx);

    svg.appendChild(elSvg('path', { d: 'M 438 162 H 454', stroke: 'var(--base-u)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '451,156 460,162 451,168', fill: 'var(--base-u)' }));

    // Polissomo 70S REAL: 2 ribossomos 70S acoplados (fM na ponta livre N-terminal!)
    const gPTr = makeHitCard('translation', 460, 42, 236, 240, '3. POLISSOMO 70S ACOPLADO', 'var(--accent)');
    gPTr.appendChild(drawRnaWave(472, 200, 684, 200, 1.0, 3, true, -1, [506, 644]));
    const pkAnchor1 = drawRibosomeUnit(gPTr, 524, 200, '70S #1', null, { scale: 0.72, withMrna: false, aaLabel: 'E' });
    const pkAnchor2 = drawRibosomeUnit(gPTr, 626, 200, '70S #2', null, { scale: 0.72, withMrna: false, aaLabel: 'L' });
    const pkBeads1 = [[512, 134, 'at3d-bead-polar', 'var(--on-chem-polar)', 'T'], [498, 120, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'fM']];
    const pkBeads2 = [[614, 134, 'at3d-bead-basic', 'var(--on-chem-basic)', 'H'], [600, 120, 'at3d-bead-acid', 'var(--on-chem-acid)', 'E'], [586, 108, 'at3d-bead-polar', 'var(--on-chem-polar)', 'T'], [602, 94, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'fM']];
    const pkWrap = elSvg('g');
    const pkParts = [
      `<path d="${catmullRomPath([{ x: pkAnchor1.anchorX, y: pkAnchor1.anchorY }, ...pkBeads1.map(([bx, by]) => ({ x: bx, y: by }))], 0.5)}" fill="none" stroke="var(--fg)" stroke-width="1.9" stroke-linecap="round"/>`,
      `<path d="${catmullRomPath([{ x: pkAnchor2.anchorX, y: pkAnchor2.anchorY }, ...pkBeads2.map(([bx, by]) => ({ x: bx, y: by }))], 0.5)}" fill="none" stroke="var(--fg)" stroke-width="1.9" stroke-linecap="round"/>`
    ];
    [...pkBeads1, ...pkBeads2].forEach(([bx, by, gradId, ink, lbl]) => {
      emit3dSphere(pkParts, { cx: bx, cy: by, r: 6.4, fill: `url(#${gradId})`, label: lbl, ink, fontSize: 6.8, shadowFilter: 'url(#at3d-shadow)' });
    });
    pkWrap.innerHTML = pkParts.join('');
    gPTr.appendChild(pkWrap);
    gPTr.appendChild(elSvg('text', { x: 578, y: 262, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Shine-Dalgarno ↔ 16S rRNA · 50S+30S'));
    svg.appendChild(gPTr);

    const gPFold = makeHitCard('folding', 706, 42, 152, 240, '4. DOBRAMENTO', 'var(--base-c)');
    drawFoldingShowcase(gPFold, 782, 74);
    svg.appendChild(gPFold);
  } else {
    // Visão Celular Compartimentada 3D: Núcleo (--enz-topo unificado) -> Poro Nuclear 3D -> Citoplasma
    svg.appendChild(elSvg('rect', { x: 8, y: 8, width: 864, height: 294, rx: 16, fill: 'color-mix(in srgb, var(--accent) 4%, var(--surface))', stroke: 'var(--border)', 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 854, y: 28, 'text-anchor': 'end', 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'CITOPLASMA'));

    svg.appendChild(elSvg('path', {
      d: 'M 16 28 H 274 C 324 28, 344 84, 344 130 V 184 C 344 226, 324 282, 274 282 H 16 Z',
      fill: 'color-mix(in srgb, var(--enz-topo) 6%, var(--surface))'
    }));
    svg.appendChild(elSvg('path', {
      d: 'M 14 14 H 280 C 336 14, 358 78, 358 130 H 344 C 344 84, 324 28, 274 28 H 14 Z',
      fill: 'url(#at3d-vol-topo)', stroke: 'var(--enz-topo)', 'stroke-width': 2
    }));
    svg.appendChild(elSvg('path', {
      d: 'M 14 296 H 280 C 336 296, 358 232, 358 184 H 344 C 344 226, 324 282, 274 282 H 14 Z',
      fill: 'url(#at3d-vol-topo)', stroke: 'var(--enz-topo)', 'stroke-width': 2
    }));
    // Anéis octaméricos 3D do Poro Nuclear (--enz-topo)
    svg.appendChild(elSvg('ellipse', { cx: 351, cy: 130, rx: 13, ry: 5.5, fill: 'url(#at3d-bead-topo)', stroke: 'var(--surface)', 'stroke-width': 1.1, filter: 'url(#at3d-shadow)' }));
    svg.appendChild(elSvg('ellipse', { cx: 351, cy: 184, rx: 13, ry: 5.5, fill: 'url(#at3d-bead-topo)', stroke: 'var(--surface)', 'stroke-width': 1.1, filter: 'url(#at3d-shadow)' }));
    svg.appendChild(elSvg('text', { x: 28, y: 46, 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-topo)' }, 'NÚCLEO CELULAR'));
    svg.appendChild(elSvg('text', { x: 390, y: 124, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-topo)' }, 'Poro Nuclear'));

    const gNucRepl = makeHitCard('replication', 26, 56, 286, 84, 'REPLICAÇÃO (DNA ↻ DNA)', 'var(--strand-lead)');
    gNucRepl.appendChild(drawMiniHelix(42, 106, 250, 15, 3.5));
    svg.appendChild(gNucRepl);

    const gNucTx = makeHitCard('transcription', 26, 152, 286, 120, "TRANSCRIÇÃO & SPLICING (Cap 5' · Poli-A)", 'var(--base-u)');
    gNucTx.appendChild(drawTxBubbleUnit(170, 204, 118, 42));
    gNucTx.appendChild(elSvg('text', { x: 220, y: 263, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'pré-RNAm → RNAm maduro'));
    svg.appendChild(gNucTx);

    // TERT (Telomerase) permanece no compartimento nuclear; RT retroviral atua no citoplasma
    const gCellRev = makeHitCard('reverse', 238, 244, 96, 30, '↺ TERT (Núcleo)', 'var(--danger)');
    svg.appendChild(gCellRev);

    // mRNA físico com Cap m⁷G cruzando o Poro Nuclear
    svg.appendChild(elSvg('path', {
      d: 'M 316 204 C 342 188, 354 158, 418 158',
      fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.4, 'stroke-linecap': 'round'
    }));
    const capWrap = elSvg('g');
    const capParts = [];
    emit3dSphere(capParts, { cx: 368, cy: 162, r: 5.2, fill: 'url(#at3d-bead-topo)', label: 'G', ink: 'var(--on-enz-topo)', fontSize: 5.5 });
    capWrap.innerHTML = capParts.join('');
    svg.appendChild(capWrap);
    svg.appendChild(elSvg('polygon', { points: '414,152 426,158 414,164', fill: 'var(--base-u)' }));
    svg.appendChild(elSvg('text', { x: 392, y: 146, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'mRNP maduro'));

    const gCytTr = makeHitCard('translation', 428, 52, 238, 224, 'TRADUÇÃO NO RIBOSSOMO 80S', 'var(--accent)');
    const cAnchor = drawRibosomeUnit(gCytTr, 546, 198, isBasic ? 'Ribossomo' : 'Subunidades 60S + 40S', 604, { aaLabel: 'V' });
    const pBeads = [[532, 124, 'at3d-bead-polar', 'var(--on-chem-polar)', 'S'], [516, 108, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'L'], [500, 96, 'at3d-bead-basic', 'var(--on-chem-basic)', 'H'], [518, 84, 'at3d-bead-acid', 'var(--on-chem-acid)', 'E'], [538, 84, 'at3d-bead-polar', 'var(--on-chem-polar)', 'T'], [558, 88, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'M']];
    const cpWrap = elSvg('g');
    const cpParts = [`<path d="${catmullRomPath([{ x: cAnchor.anchorX, y: cAnchor.anchorY }, ...pBeads.map(([bx, by]) => ({ x: bx, y: by }))], 0.5)}" fill="none" stroke="var(--fg)" stroke-width="2.1" stroke-linecap="round"/>`];
    pBeads.forEach(([bx, by, gradId, ink, lbl]) => {
      emit3dSphere(cpParts, { cx: bx, cy: by, r: 7.2, fill: `url(#${gradId})`, label: lbl, ink, fontSize: 7.5, shadowFilter: 'url(#at3d-shadow)' });
    });
    cpWrap.innerHTML = cpParts.join('');
    gCytTr.appendChild(cpWrap);
    gCytTr.appendChild(elSvg('text', { x: 604, y: 92, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Proteína'));
    gCytTr.appendChild(elSvg('text', { x: 546, y: 262, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Códons 5\'→3\' ↔ Anticódons 3\'←5\''));
    svg.appendChild(gCytTr);

    svg.appendChild(elSvg('path', { d: 'M 668 158 H 684', stroke: 'var(--base-c)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '681,152 690,158 681,164', fill: 'var(--base-c)' }));

    const gCytFold = makeHitCard('folding', 692, 52, 168, 224, 'DOBRAMENTO 1ª–4ª', 'var(--base-c)');
    drawFoldingShowcase(gCytFold, 776, 82);
    gCytFold.appendChild(elSvg('text', { x: 776, y: 262, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-c)' }, 'Forma 3D → Função'));
    svg.appendChild(gCytFold);
  }

  host.appendChild(svg);

  const baseSt = DOGMA_STAGES[activeStage] || DOGMA_STAGES.replication;
  const prokOverrides = isProk ? {
    replication: { dir: "Síntese 5'→3' · Nucleoide (oriC)", enzymes: 'Helicase DnaB · DNA Girase · Primase DnaG · DNA Pol III · DNA Pol I · Ligase' },
    transcription: { dir: "Molde 3'→5' → RNA 5'→3' · Citosol", enzymes: 'RNA Polimerase (holoenzima σ⁷⁰ → core) · Terminador intrínseco GC / Rho', summary: 'No citosol bacteriano (sem núcleo), a RNA Polimerase transcreve o RNAm sem íntrons nem Cap 5\', permitindo acoplamento imediato com ribossomos 70S.' },
    translation: { dir: "Leitura 5'→3' → Cadeia N→C · Polissomo 70S", enzymes: 'Ribossomo 70S (50S+30S · 23S rRNA) · Shine-Dalgarno ↔ 16S rRNA · fMet-tRNA · EF-Tu/EF-G · RF1/RF2' }
  }[baseSt.id] : null;
  const st = prokOverrides ? { ...baseSt, ...prokOverrides } : baseSt;
  if (detailHost) {
    detailHost.textContent = '';
    const head = document.createElement('div');
    head.className = 'wb-section-head';
    head.style.marginBottom = '6px';
    const h3 = document.createElement('strong');
    h3.textContent = st.title;
    const dir = document.createElement('span');
    dir.className = 'orf-frame-badge mono';
    dir.textContent = st.dir;
    head.append(h3, dir);

    const enz = document.createElement('div');
    enz.className = 'muted-text';
    enz.style.cssText = 'font-size:0.78rem; margin-bottom:6px;';
    enz.textContent = `Complexos moleculares: ${st.enzymes}`;

    const desc = document.createElement('p');
    desc.className = 'muted-text';
    desc.style.margin = '0 0 10px';
    desc.textContent = st.summary;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'beta-btn-primary';
    btn.textContent = st.ctaLabel;
    btn.addEventListener('click', () => onOpenSim?.(st.id));

    detailHost.append(head, enz, desc, btn);
  }
}


