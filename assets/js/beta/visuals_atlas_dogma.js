/**
 * assets/js/beta/visuals_atlas_dogma.js
 * Ilustrações SVG do Atlas Vivo: Roda de Códons (Cap. 4) e Dogma Central (Cap. 1).
 */

import { CODONS, getCodonTable } from './bio.js';
import { GROOVE_OFFSET, emitHelixRibbon } from './dna_glyphs.js';
import { build3dDefs, emit3dSphere } from './svg_3d_defs.js';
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
        : `Degenerescência: ${synCount} ${synCount === 1 ? 'códon único' : 'códons sinônimos'} · pos. 3 wobble`;

      if (isStop) {
        ui.svgHost.hidden = true;
        ui.stopPill.hidden = false;
        ui.stopPill.textContent = `■ STOP (${STOP_NAMES[codon] || codon}) · ${isMito ? 'mtRF1a' : 'RF1/RF2 / eRF1'}`;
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

    const pairColors = [
      ['var(--base-a)', 'var(--base-t)'],
      ['var(--base-c)', 'var(--base-g)'],
      ['var(--base-g)', 'var(--base-c)'],
      ['var(--base-t)', 'var(--base-a)']
    ];
    for (let i = 3; i < pts.length - 3; i += 4) {
      const pt = pts[i];
      const gap = pt.yBot - pt.yTop;
      if (Math.abs(gap) < 10) continue;
      const [c1, c2] = pairColors[Math.floor(i / 4) % pairColors.length];
      const ym = (pt.yTop + pt.yBot) * 0.5;
      rungs.push(`<line x1="${pt.x.toFixed(1)}" y1="${pt.yTop.toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${ym.toFixed(1)}" stroke="${c1}" stroke-width="2.4" stroke-linecap="round"/>`);
      rungs.push(`<line x1="${pt.x.toFixed(1)}" y1="${ym.toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${pt.yBot.toFixed(1)}" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>`);
    }
    g.innerHTML = back.join('') + rungs.join('') + halo.join('') + front.join('');
    return g;
  };

  // Orientação biológica estrita: baseSide = -1 aponta SEMPRE para CIMA (ny <= 0); +1 aponta SEMPRE para BAIXO (ny >= 0)
  const drawRnaWave = (x1, y1, x2, y2, amp = 3.8, cycles = 3, withBases = true, baseSide = -1) => {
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
    const steps = 28;
    const rnaSeq = ['A', 'U', 'G', 'C', 'G', 'A'];
    const baseClrMap = { A: 'var(--base-a)', U: 'var(--base-u)', G: 'var(--base-g)', C: 'var(--base-c)' };
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const off = Math.sin(f * Math.PI * 2 * cycles) * amp;
      const px = x1 + (x2 - x1) * f + nx * off;
      const py = y1 + (y2 - y1) * f + ny * off;
      d += `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)} `;
      if (withBases && i > 1 && i < steps - 1 && i % 4 === 0) {
        const b = rnaSeq[Math.floor(i / 4) % rnaSeq.length];
        const clr = baseClrMap[b];
        const tx = px + nx * 6.5;
        const ty = py + ny * 6.5;
        g.appendChild(elSvg('line', {
          x1: px.toFixed(1), y1: py.toFixed(1),
          x2: tx.toFixed(1), y2: ty.toFixed(1),
          stroke: clr, 'stroke-width': 2.2, 'stroke-linecap': 'round'
        }));
        g.appendChild(elSvg('circle', {
          cx: tx.toFixed(1), cy: ty.toFixed(1), r: 1.7, fill: clr,
          'data-atlas-rna-tip': baseSide < 0 ? 'up' : 'down'
        }));
        if (i % 8 === 0) {
          g.appendChild(elSvg('text', {
            x: (px + nx * 13).toFixed(1), y: (py + ny * 13 + 2.5).toFixed(1),
            'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800,
            'font-family': 'IBM Plex Mono, monospace', fill: clr
          }, b));
        }
      }
    }
    g.appendChild(elSvg('path', { d, fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.2, 'stroke-linecap': 'round' }));
    return g;
  };

  // Bolha de Transcrição com pareamento RNA:DNA real (bases opostas voltadas umas para as outras!)
  const drawTxBubbleUnit = (cx, cy, halfW = 68, polRx = 42) => {
    const g = elSvg('g');
    const xL = cx - halfW;
    const xR = cx + halfW;
    // Fita codificante (superior) e Fita molde 3'→5' (inferior)
    g.appendChild(elSvg('path', {
      d: `M ${xL} ${cy - 4} H ${cx - 42} C ${cx - 24} ${cy - 30}, ${cx + 24} ${cy - 30}, ${cx + 42} ${cy - 4} H ${xR}`,
      fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 3.2
    }));
    g.appendChild(elSvg('path', {
      d: `M ${xL} ${cy + 5} H ${cx - 42} C ${cx - 24} ${cy + 31}, ${cx + 24} ${cy + 31}, ${cx + 42} ${cy + 5} H ${xR}`,
      fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 3.2
    }));
    // RNA Pol II unificada em teal (--accent)
    g.appendChild(elSvg('path', {
      d: `M ${cx - polRx} ${cy} C ${cx - polRx} ${cy - 31}, ${cx - 16} ${cy - 37}, ${cx} ${cy - 28} C ${cx + 16} ${cy - 37}, ${cx + polRx} ${cy - 31}, ${cx + polRx} ${cy} C ${cx + polRx} ${cy + 31}, ${cx + 16} ${cy + 36}, ${cx} ${cy + 27} C ${cx - 16} ${cy + 36}, ${cx - polRx} ${cy + 31}, ${cx - polRx} ${cy} Z`,
      fill: 'url(#at3d-vol-accent)', stroke: 'var(--accent)', 'stroke-width': 2.0, filter: 'url(#at3d-shadow)'
    }));
    g.appendChild(elSvg('text', {
      x: cx, y: cy - 13, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)'
    }, isBasic ? 'RNA Pol' : (isProk ? 'RNA Pol (σ⁷⁰)' : 'RNA Pol II')));
    g.appendChild(elSvg('text', { x: xL + 4, y: cy - 8, 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--tpl-top)' }, "5'"));
    g.appendChild(elSvg('text', { x: xR - 4, y: cy - 8, 'text-anchor': 'end', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--tpl-top)' }, "3'"));
    g.appendChild(elSvg('text', { x: xL + 4, y: cy + 16, 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--tpl-bot)' }, "3'"));
    g.appendChild(elSvg('text', { x: xR - 4, y: cy + 16, 'text-anchor': 'end', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--tpl-bot)' }, "5'"));
    // Pares híbridos RNA:DNA na bolha (Molde embaixo aponta P/ CIMA; RNA nascente acima aponta P/ BAIXO!)
    const hyPairs = [
      { bx: cx - 18, tB: 'T', tClr: 'var(--base-t)', rB: 'A', rClr: 'var(--base-a)' },
      { bx: cx,      tB: 'A', tClr: 'var(--base-a)', rB: 'U', rClr: 'var(--base-u)' },
      { bx: cx + 18, tB: 'C', tClr: 'var(--base-c)', rB: 'G', rClr: 'var(--base-g)' }
    ];
    const yTpl = cy + 25;
    const yRna = cy + 3;
    g.appendChild(elSvg('path', {
      d: `M ${cx + 26} ${yRna} H ${cx - 24} C ${cx - 42} ${yRna + 4}, ${cx - 46} ${cy + 32}, ${xL + 4} ${cy + 46}`,
      fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.2, 'stroke-linecap': 'round'
    }));
    g.appendChild(elSvg('text', { x: xL + 10, y: cy + 56, 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, "5' RNA"));
    hyPairs.forEach(({ bx, tClr, rClr }) => {
      g.appendChild(elSvg('line', { x1: bx, y1: yTpl, x2: bx, y2: yTpl - 7.5, stroke: tClr, 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: bx, y1: yRna, x2: bx, y2: yRna + 7.5, stroke: rClr, 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('circle', { cx: bx, cy: (yTpl + yRna) * 0.5, r: 1.2, fill: 'var(--muted)' }));
    });
    // Bases da cauda 5' emergente apontando para fora sem inverter contra o DNA
    [
      [cx - 46, cy + 28, 'var(--base-c)', 'C'],
      [cx - 60, cy + 41, 'var(--base-g)', 'G']
    ].forEach(([tx, ty, clr, lbl]) => {
      g.appendChild(elSvg('line', { x1: tx, y1: ty, x2: tx, y2: ty + 6, stroke: clr, 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('text', { x: tx, y: ty + 14.5, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: clr }, lbl));
    });
    return g;
  };

  // Ribossomo 3D + Sítios E/P/A + RNAm com bases PARA CIMA pareando no anticódon do tRNA no Sítio P!
  const drawRibosomeUnit = (parent, cx, mrnaY, subLabel, trnaLabelX) => {
    parent.appendChild(elSvg('path', {
      d: `M ${cx - 60} ${mrnaY - 11} C ${cx - 64} ${mrnaY - 62}, ${cx - 24} ${mrnaY - 78}, ${cx} ${mrnaY - 78} C ${cx + 24} ${mrnaY - 78}, ${cx + 64} ${mrnaY - 62}, ${cx + 60} ${mrnaY - 11} Z`,
      fill: 'url(#at3d-vol-accent)', stroke: 'var(--accent)', 'stroke-width': 2, filter: 'url(#at3d-shadow)'
    }));
    // Divisórias sutis dos sítios E · P · A dentro da subunidade maior
    parent.appendChild(elSvg('line', { x1: cx - 22, y1: mrnaY - 58, x2: cx - 22, y2: mrnaY - 14, stroke: 'var(--border)', 'stroke-width': 1, 'stroke-dasharray': '2 2' }));
    parent.appendChild(elSvg('line', { x1: cx + 16, y1: mrnaY - 58, x2: cx + 16, y2: mrnaY - 14, stroke: 'var(--border)', 'stroke-width': 1, 'stroke-dasharray': '2 2' }));
    parent.appendChild(elSvg('text', { x: cx - 36, y: mrnaY - 46, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, isBasic ? 'E' : 'E'));
    parent.appendChild(elSvg('text', { x: cx - 3, y: mrnaY - 64, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'P'));
    parent.appendChild(elSvg('text', { x: cx + 34, y: mrnaY - 46, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-t)' }, 'A'));
    parent.appendChild(elSvg('rect', {
      x: cx - 56, y: mrnaY + 8, width: 112, height: 24, rx: 12,
      fill: 'url(#at3d-vol-lead)', stroke: 'var(--strand-lead)', 'stroke-width': 1.8, filter: 'url(#at3d-shadow)'
    }));
    // Fita de RNAm com baseSide = -1 -> bases SEMPRE para cima (em direção ao anticódon do tRNA)
    parent.appendChild(drawRnaWave(cx - 82, mrnaY, cx + 82, mrnaY, 2.2, 3, true, -1));
    parent.appendChild(elSvg('text', {
      x: cx, y: mrnaY + 23, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)'
    }, subLabel));

    // Códon ativo no Sítio P alinhado ao tRNA (tx = cx - 4, conectado diretamente à cadeia nascente!)
    const tx = cx - 4;
    const footY = mrnaY - 12;
    const armY = mrnaY - 36;
    const topY = mrnaY - 52;
    parent.appendChild(elSvg('path', {
      d: `M ${tx - 3} ${topY + 5} L ${tx - 3} ${armY - 4} C ${tx - 12} ${armY - 8}, ${tx - 13} ${armY + 6}, ${tx - 4.2} ${armY + 3} L ${tx - 4.2} ${footY - 3} C ${tx - 7} ${footY + 2}, ${tx + 7} ${footY + 2}, ${tx + 4.2} ${footY - 3} L ${tx + 4.2} ${armY + 3} C ${tx + 13} ${armY + 6}, ${tx + 12} ${armY - 8}, ${tx + 3} ${armY - 4} L ${tx + 3} ${topY + 5} Z`,
      fill: 'color-mix(in srgb, var(--base-t) 24%, var(--surface))', stroke: 'var(--base-t)', 'stroke-width': 1.5, 'stroke-linejoin': 'round'
    }));
    const pairs = [
      { dx: -5, mClr: 'var(--base-a)', aClr: 'var(--base-u)' },
      { dx: 0,  mClr: 'var(--base-u)', aClr: 'var(--base-a)' },
      { dx: 5,  mClr: 'var(--base-g)', aClr: 'var(--base-c)' }
    ];
    pairs.forEach(({ dx, mClr, aClr }) => {
      parent.appendChild(elSvg('rect', {
        x: (tx + dx - 1.4).toFixed(1), y: (mrnaY - 6.5).toFixed(1),
        width: 2.8, height: 5.5, rx: 1, fill: mClr, 'data-atlas-mrna-base': '1'
      }));
      parent.appendChild(elSvg('rect', {
        x: (tx + dx - 1.4).toFixed(1), y: (footY - 1.2).toFixed(1),
        width: 2.8, height: 4.5, rx: 1, fill: aClr
      }));
      parent.appendChild(elSvg('circle', {
        cx: (tx + dx).toFixed(1), cy: (mrnaY - 8.0).toFixed(1), r: 0.95, fill: 'var(--muted)'
      }));
    });
    const tBead = elSvg('g');
    const bParts = [];
    emit3dSphere(bParts, { cx: tx, cy: topY, r: 6.2, fill: 'url(#at3d-bead-t)', label: 'M', ink: 'var(--on-base-t)', fontSize: 7.5, shadowFilter: 'url(#at3d-shadow)' });
    tBead.innerHTML = bParts.join('');
    parent.appendChild(tBead);
    parent.appendChild(elSvg('text', {
      x: trnaLabelX, y: topY + 2, 'font-size': 7.6, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-t)'
    }, 'tRNA'));
    return { anchorX: tx, anchorY: topY };
  };

  // Mini-ilustração 3D do Bloco 4 (Dobramento 1ª → 4ª Ordem)
  const drawFoldingShowcase = (parent, xMid, topY) => {
    const g = elSvg('g');
    const parts = [];
    parts.push(`<text x="${xMid}" y="${topY + 6}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--accent)">${isBasic ? '2ª Espiral / Folha' : '2ª α-Hélice / Folha-β'}</text>`);
    parts.push(`<path d="M ${xMid - 42} ${topY + 24} C ${xMid - 28} ${topY + 12}, ${xMid - 14} ${topY + 34}, ${xMid} ${topY + 22} C ${xMid + 14} ${topY + 10}, ${xMid + 28} ${topY + 34}, ${xMid + 42} ${topY + 22}" fill="none" stroke="var(--accent)" stroke-width="5.2" stroke-linecap="round"/>`);
    parts.push(`<path d="M ${xMid - 42} ${topY + 22.8} C ${xMid - 28} ${topY + 10.8}, ${xMid - 14} ${topY + 32.8}, ${xMid} ${topY + 20.8} C ${xMid + 14} ${topY + 8.8}, ${xMid + 28} ${topY + 32.8}, ${xMid + 42} ${topY + 20.8}" fill="none" stroke="var(--surface)" stroke-width="1.5" stroke-linecap="round" opacity="0.45"/>`);
    parts.push(`<text x="${xMid}" y="${topY + 52}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--base-c)">${isBasic ? '3ª Forma 3D' : '3ª Glóbulo 3D + S–S'}</text>`);
    parts.push(`<ellipse cx="${xMid}" cy="${topY + 79}" rx="42" ry="20" fill="url(#at3d-vol-globule)" stroke="var(--base-c)" stroke-width="1.8" filter="url(#at3d-shadow)"/>`);
    parts.push(`<path d="M ${xMid - 24} ${topY + 76} C ${xMid - 10} ${topY + 64}, ${xMid + 10} ${topY + 92}, ${xMid + 24} ${topY + 76}" fill="none" stroke="var(--accent)" stroke-width="3.0" stroke-linecap="round"/>`);
    parts.push(`<line x1="${xMid - 8}" y1="${topY + 68}" x2="${xMid + 10}" y2="${topY + 85}" stroke="url(#at3d-bead-gold)" stroke-width="3.2" stroke-linecap="round"/>`);
    parts.push(`<text x="${xMid}" y="${topY + 114}" text-anchor="middle" font-size="7.6" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--fg)">${isBasic ? '4ª Subunidades' : '4ª Complexo α₂β₂'}</text>`);
    emit3dSphere(parts, { cx: xMid - 13, cy: topY + 132, r: 9.8, fill: 'url(#at3d-bead-polar)', label: 'α₁', ink: 'var(--on-chem-polar)', fontSize: 7.5, shadowFilter: 'url(#at3d-shadow)' });
    emit3dSphere(parts, { cx: xMid + 13, cy: topY + 132, r: 9.8, fill: 'url(#at3d-bead-acid)', label: 'β₁', ink: 'var(--on-chem-acid)', fontSize: 7.5, shadowFilter: 'url(#at3d-shadow)' });
    emit3dSphere(parts, { cx: xMid - 13, cy: topY + 152, r: 9.8, fill: 'url(#at3d-bead-acid)', label: 'β₂', ink: 'var(--on-chem-acid)', fontSize: 7.5, shadowFilter: 'url(#at3d-shadow)' });
    emit3dSphere(parts, { cx: xMid + 13, cy: topY + 152, r: 9.8, fill: 'url(#at3d-bead-polar)', label: 'α₂', ink: 'var(--on-chem-polar)', fontSize: 7.5, shadowFilter: 'url(#at3d-shadow)' });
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

  // Gradientes 3D unificados aos estúdios + sombras
  const dogmaDefs = elSvg('defs');
  dogmaDefs.innerHTML = build3dDefs('at3d') +
    `<linearGradient id="at3d-vol-accent" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--accent)" stop-opacity="0.28"/><stop offset="100%" stop-color="var(--accent)" stop-opacity="0.09"/></linearGradient>` +
    `<linearGradient id="at3d-vol-lead" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--strand-lead)" stop-opacity="0.24"/><stop offset="100%" stop-color="var(--strand-lead)" stop-opacity="0.08"/></linearGradient>` +
    `<radialGradient id="at3d-bead-t" cx="32%" cy="28%" r="72%"><stop offset="0%" stop-color="#fde68a"/><stop offset="55%" stop-color="var(--base-t)"/><stop offset="100%" stop-color="#92400e"/></radialGradient>`;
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

    // 2. Transcrição & Splicing (RNA Pol II em teal + pareamento RNA:DNA correto na bolha)
    const gTx = makeHitCard('transcription', 234, 14, 198, 224, '2. TRANSCRIÇÃO (DNA → RNA)', 'var(--base-u)');
    gTx.appendChild(drawTxBubbleUnit(333, 98, 86, 44));
    gTx.appendChild(elSvg('text', { x: 252, y: 172, 'font-size': 7.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, isBasic ? "RNA mensageiro (RNAm)" : "5' Cap · pré-RNAm"));
    gTx.appendChild(elSvg('rect', { x: 248, y: 186, width: 46, height: 18, rx: 5, fill: 'color-mix(in srgb, var(--strand-lead) 22%, var(--surface))', stroke: 'var(--strand-lead)', 'stroke-width': 1.5 }));
    gTx.appendChild(elSvg('rect', { x: 300, y: 186, width: 46, height: 18, rx: 5, fill: 'color-mix(in srgb, var(--strand-lead) 22%, var(--surface))', stroke: 'var(--strand-lead)', 'stroke-width': 1.5 }));
    gTx.appendChild(elSvg('rect', { x: 352, y: 186, width: 66, height: 18, rx: 9, fill: 'color-mix(in srgb, var(--enz-lig) 22%, var(--surface))', stroke: 'var(--enz-lig)', 'stroke-width': 1.5 }));
    gTx.appendChild(elSvg('text', { x: 271, y: 198, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Éxon 1'));
    gTx.appendChild(elSvg('text', { x: 323, y: 198, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Éxon 2'));
    gTx.appendChild(elSvg('text', { x: 385, y: 198, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)' }, "Poli-A 3'"));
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

    // 3. Tradução 3D (cadeia polipeptídica conectada diretamente ao tRNA do Sítio P!)
    const gTr = makeHitCard('translation', 458, 14, 196, 274, '3. TRADUÇÃO (RNA → PROT)', 'var(--accent)');
    const pAnchor = drawRibosomeUnit(gTr, 556, 190, isBasic ? 'Ribossomo' : 'Ribossomo 80S/70S', 610);
    const aaPts = [[540, 114, 'at3d-bead-polar', 'var(--on-chem-polar)', 'T'], [526, 97, 'at3d-bead-acid', 'var(--on-chem-acid)', 'E'], [512, 84, 'at3d-bead-basic', 'var(--on-chem-basic)', 'H'], [502, 68, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'L'], [520, 54, 'at3d-bead-polar', 'var(--on-chem-polar)', 'S'], [540, 50, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'V']];
    const pWrap = elSvg('g');
    const pParts = [];
    pParts.push(`<path d="M ${pAnchor.anchorX} ${pAnchor.anchorY} L ${aaPts.map(([ax, ay]) => `${ax} ${ay}`).join(' L ')}" fill="none" stroke="var(--fg)" stroke-width="2.2" stroke-linecap="round"/>`);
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

    const gPRepl = makeHitCard('replication', 22, 42, 232, 240, '1. REPLICAÇÃO θ (oriC)', 'var(--strand-lead)');
    gPRepl.appendChild(drawMiniHelix(38, 126, 200, 16, 2.8));
    gPRepl.appendChild(elSvg('text', { x: 138, y: 186, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'DNA Circular · DnaB + Pol III'));
    gPRepl.appendChild(elSvg('text', { x: 138, y: 206, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Sem histonas · Sem íntrons'));
    svg.appendChild(gPRepl);

    const gPTx = makeHitCard('transcription', 268, 42, 184, 240, '2. TRANSCRIÇÃO (σ⁷⁰)', 'var(--base-u)');
    gPTx.appendChild(drawTxBubbleUnit(360, 140, 78, 38));
    gPTx.appendChild(elSvg('text', { x: 360, y: 236, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'Sem Cap · Sem Splicing'));
    svg.appendChild(gPTx);

    svg.appendChild(elSvg('path', { d: 'M 454 162 H 470', stroke: 'var(--base-u)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '467,156 476,162 467,168', fill: 'var(--base-u)' }));

    const gPTr = makeHitCard('translation', 476, 42, 218, 240, '3. POLISSOMO 70S ACOPLADO', 'var(--accent)');
    const pkAnchor = drawRibosomeUnit(gPTr, 585, 198, 'Subunidades 50S + 30S', 642);
    const pkBeads = [[568, 124, 'at3d-bead-polar', 'var(--on-chem-polar)', 'fM'], [552, 108, 'at3d-bead-acid', 'var(--on-chem-acid)', 'E'], [536, 94, 'at3d-bead-basic', 'var(--on-chem-basic)', 'H'], [554, 82, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'L']];
    const pkWrap = elSvg('g');
    const pkParts = [`<path d="M ${pkAnchor.anchorX} ${pkAnchor.anchorY} L ${pkBeads.map(([bx, by]) => `${bx} ${by}`).join(' L ')}" fill="none" stroke="var(--fg)" stroke-width="2.1"/>`];
    pkBeads.forEach(([bx, by, gradId, ink, lbl]) => {
      emit3dSphere(pkParts, { cx: bx, cy: by, r: 7.2, fill: `url(#${gradId})`, label: lbl, ink, fontSize: 7.5, shadowFilter: 'url(#at3d-shadow)' });
    });
    pkWrap.innerHTML = pkParts.join('');
    gPTr.appendChild(pkWrap);
    gPTr.appendChild(elSvg('text', { x: 585, y: 262, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Shine-Dalgarno ↔ 16S rRNA'));
    svg.appendChild(gPTr);

    const gPFold = makeHitCard('folding', 706, 42, 152, 240, '4. DOBRAMENTO', 'var(--base-c)');
    drawFoldingShowcase(gPFold, 782, 74);
    svg.appendChild(gPFold);
  } else {
    // Visão Celular Compartimentada 3D: Núcleo -> Poro Nuclear -> Citoplasma (Tradução + Dobramento 1ª–4ª)
    svg.appendChild(elSvg('rect', { x: 8, y: 8, width: 864, height: 294, rx: 16, fill: 'color-mix(in srgb, var(--accent) 5%, var(--bg))', stroke: 'var(--border)', 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 854, y: 28, 'text-anchor': 'end', 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'CITOPLASMA'));

    svg.appendChild(elSvg('path', {
      d: 'M 16 28 H 274 C 324 28, 344 84, 344 130 V 184 C 344 226, 324 282, 274 282 H 16 Z',
      fill: 'color-mix(in srgb, var(--enz-hel) 6%, var(--surface))'
    }));
    svg.appendChild(elSvg('path', {
      d: 'M 14 14 H 280 C 336 14, 358 78, 358 130 H 344 C 344 84, 324 28, 274 28 H 14 Z',
      fill: 'color-mix(in srgb, var(--enz-hel) 14%, var(--surface))', stroke: 'var(--enz-hel)', 'stroke-width': 2
    }));
    svg.appendChild(elSvg('path', {
      d: 'M 14 296 H 280 C 336 296, 358 232, 358 184 H 344 C 344 226, 324 282, 274 282 H 14 Z',
      fill: 'color-mix(in srgb, var(--enz-hel) 14%, var(--surface))', stroke: 'var(--enz-hel)', 'stroke-width': 2
    }));
    svg.appendChild(elSvg('rect', { x: 340, y: 125, width: 22, height: 8, rx: 4, fill: 'var(--enz-hel)', stroke: 'var(--surface)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('rect', { x: 340, y: 181, width: 22, height: 8, rx: 4, fill: 'var(--enz-hel)', stroke: 'var(--surface)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: 28, y: 46, 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'NÚCLEO CELULAR'));
    svg.appendChild(elSvg('text', { x: 386, y: 126, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'Poro Nuclear'));

    const gNucRepl = makeHitCard('replication', 26, 56, 286, 84, 'REPLICAÇÃO (DNA ↻ DNA)', 'var(--strand-lead)');
    gNucRepl.appendChild(drawMiniHelix(42, 106, 250, 15, 3.5));
    svg.appendChild(gNucRepl);

    const gNucTx = makeHitCard('transcription', 26, 152, 286, 120, "TRANSCRIÇÃO & SPLICING (Cap 5' · Poli-A)", 'var(--base-u)');
    gNucTx.appendChild(drawTxBubbleUnit(170, 204, 118, 42));
    gNucTx.appendChild(elSvg('text', { x: 220, y: 263, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'pré-RNAm → RNAm maduro'));
    svg.appendChild(gNucTx);

    const gCellRev = makeHitCard('reverse', 324, 240, 96, 36, '↺ RT / TERT', 'var(--enz-hel)');
    svg.appendChild(gCellRev);

    svg.appendChild(elSvg('path', {
      d: 'M 316 206 C 344 190, 362 158, 418 158',
      fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.4, 'stroke-dasharray': '7 3',
      class: 'dogma-flow-dash'
    }));
    svg.appendChild(elSvg('polygon', { points: '414,152 426,158 414,164', fill: 'var(--base-u)' }));
    svg.appendChild(elSvg('text', { x: 386, y: 146, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'RNAm maduro'));

    const gCytTr = makeHitCard('translation', 428, 52, 238, 224, 'TRADUÇÃO NO RIBOSSOMO 80S', 'var(--accent)');
    const cAnchor = drawRibosomeUnit(gCytTr, 546, 198, isBasic ? 'Ribossomo' : 'Subunidades 60S + 40S', 604);
    const pBeads = [[532, 124, 'at3d-bead-polar', 'var(--on-chem-polar)', 'T'], [516, 108, 'at3d-bead-acid', 'var(--on-chem-acid)', 'E'], [500, 96, 'at3d-bead-basic', 'var(--on-chem-basic)', 'H'], [518, 84, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'L'], [538, 84, 'at3d-bead-polar', 'var(--on-chem-polar)', 'S'], [558, 88, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'V']];
    const cpWrap = elSvg('g');
    const cpParts = [`<path d="M ${cAnchor.anchorX} ${cAnchor.anchorY} L ${pBeads.map(([bx, by]) => `${bx} ${by}`).join(' L ')}" fill="none" stroke="var(--fg)" stroke-width="2.1"/>`];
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

  const st = DOGMA_STAGES[activeStage] || DOGMA_STAGES.replication;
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


