/**
 * assets/js/beta/visuals_atlas_clinical.js
 * Ilustrações SVG 3D interativas dos Capítulos 10 e 11 do Atlas Vivo:
 * - Cap. 10: Regulação Gênica (Operon lac, Cromatina 3D & NMD, Operon trp, Letalidade Sintética BRCA/PARP1)
 * - Cap. 11: Genômica Clínica Tier 1 (Mini Pileup NGS dinâmico → Termômetro ACMG 5 níveis → Laudo & Conduta)
 */

import { elSvg } from './core/svg_export.js';
import { build3dDefs, emit3dSphere, emit3dCapsule, emit3dEnzymeBlob } from './svg_3d_defs.js';

function getAtlasLayer() {
  return (typeof document !== 'undefined' && document.body?.getAttribute('data-layer')) || 'intermediate';
}

function appendGroup(svg, markup = '') {
  if (!markup) return null;
  const g = elSvg('g');
  g.innerHTML = markup;
  svg.appendChild(g);
  return g;
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 10: REGULAÇÃO GÊNICA (lac, CROMATINA/NMD, trp, BRCA/PARP1)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasRegulationSvg(host, {
  tab = 'lac',
  lactose = true,
  glucose = false,
  acetylated = true,
  ptcBeforeEjc = true,
  trpHigh = false,
  brcaMut = true,
  parpInhib = true,
  imprintOrigin = 'paternal',
  captionHost = null
} = {}) {
  if (!host) return;
  host.textContent = '';

  const isBasic = getAtlasLayer() === 'basic';
  const viewH = tab === 'chromatin' ? 214 : 196;
  const svg = elSvg('svg', { viewBox: `0 0 640 ${viewH}`, role: 'img', 'aria-label': `Esquema interativo de Regulação Gênica (${tab})` });
  const r10Defs = elSvg('defs');
  r10Defs.innerHTML = build3dDefs('a10r');
  svg.appendChild(r10Defs);
  svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 624, height: viewH - 12, rx: 12, fill: 'var(--bg)', stroke: 'var(--border)' }));

  if (tab === 'lac') {
    const capActive = !glucose;
    const repBound = !lactose;
    const level = repBound ? 1 : (capActive ? 100 : 15);
    const levelTxt = repBound ? 'BLOQUEADO (~1%)' : (capActive ? 'EXPRESSÃO MÁXIMA (100%)' : 'TRANSCRIÇÃO BASAL (~15%)');
    const levelClr = repBound ? 'var(--danger)' : (capActive ? 'var(--success)' : 'var(--base-t)');

    svg.appendChild(elSvg('text', { x: 22, y: 26, 'font-size': 9.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
      isBasic ? 'OPERON lac · INTERRUPTOR DE LACTOSE E GLICOSE' : 'OPERON lac (E. coli) · CONTROLE DUPLO (− LacI & + CAP-cAMP)'));
    svg.appendChild(elSvg('rect', { x: 454, y: 12, width: 164, height: 22, rx: 11, fill: `color-mix(in srgb, ${levelClr} 16%, var(--surface))`, stroke: levelClr, 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 536, y: 26.5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: levelClr }, levelTxt));

    svg.appendChild(elSvg('line', { x1: 24, y1: 114, x2: 616, y2: 114, stroke: 'var(--muted)', 'stroke-width': 3.4 }));
    const lacParts = [];
    [
      { x: 32, w: 68, lbl: 'Sítio CAP', c: 'var(--base-a)' },
      { x: 106, w: 68, lbl: 'Promotor P', c: 'var(--accent)' },
      { x: 180, w: 64, lbl: 'Operador O', c: 'var(--danger)' },
      { x: 256, w: 110, lbl: 'lacZ (β-gal)', c: 'var(--strand-lead)' },
      { x: 372, w: 110, lbl: 'lacY (Permease)', c: 'var(--strand-lead)' },
      { x: 488, w: 118, lbl: 'lacA (Transacet.)', c: 'var(--strand-lead)' }
    ].forEach((b) => {
      emit3dCapsule(lacParts, {
        x: b.x, y: 100, width: b.w, height: 28, rx: 7,
        fill: `color-mix(in srgb, ${b.c} 18%, var(--surface))`, stroke: b.c, strokeWidth: 1.5,
        label: b.lbl, ink: b.c, fontSize: 8.1, shadowFilter: 'url(#a10r-shadow)'
      });
    });

    if (capActive) {
      emit3dEnzymeBlob(lacParts, {
        cx: 66, cy: 76, rx: 33, ry: 16,
        fill: 'url(#a10r-rad-lead)', stroke: 'var(--base-a)', strokeWidth: 1.7,
        label: 'CAP·cAMP ↑', ink: 'var(--base-a)', fontSize: 7.8, shadowFilter: 'url(#a10r-shadow)'
      });
    } else {
      lacParts.push(`<text x="66" y="78" text-anchor="middle" font-size="7.8" font-family="IBM Plex Mono, monospace" fill="var(--muted)">Glicose ↑ (↓cAMP)</text>`);
    }

    const polX = repBound ? 132 : 254;
    emit3dEnzymeBlob(lacParts, {
      cx: polX, cy: 78, rx: 36, ry: 17, bilobed: true,
      fill: 'url(#a10r-rad-topo)', stroke: 'var(--enz-topo)', strokeWidth: 1.7,
      label: 'RNA Pol', ink: 'var(--enz-topo)', fontSize: 8.0, shadowFilter: 'url(#a10r-shadow)'
    });

    if (repBound) {
      emit3dEnzymeBlob(lacParts, {
        cx: 212, cy: 84, rx: 29, ry: 17, bilobed: true,
        fill: 'url(#a10r-rad-danger)', stroke: 'var(--danger)', strokeWidth: 1.8,
        label: 'LacI ativo', ink: 'var(--danger)', fontSize: 7.8, shadowFilter: 'url(#a10r-shadow)'
      });
      lacParts.push(`<text x="246" y="80" font-size="12" font-weight="800" fill="var(--danger)">✕</text>`);
    } else {
      emit3dCapsule(lacParts, {
        x: 182, y: 42, width: 66, height: 22, rx: 9,
        fill: 'var(--surface)', stroke: 'var(--muted)', strokeWidth: 1.2,
        label: 'LacI+Alolact.', ink: 'var(--muted)', fontSize: 7.5, opacity: 0.82
      });
      lacParts.push(
        `<path d="M 294 76 Q 420 52, 586 76" fill="none" stroke="${levelClr}" stroke-width="${capActive ? 3.2 : 1.8}" stroke-dasharray="6 3" class="dogma-flow-dash"/>`,
        `<polygon points="584,70 596,77 582,82" fill="${levelClr}"/>`
      );
    }
    appendGroup(svg, lacParts.join(''));

    svg.appendChild(elSvg('rect', { x: 24, y: 150, width: 592, height: 14, rx: 7, fill: 'var(--surface)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('rect', { x: 24, y: 150, width: Math.max(12, Math.round(592 * (level / 100))), height: 14, rx: 7, fill: levelClr }));
    svg.appendChild(elSvg('text', { x: 320, y: 180, 'text-anchor': 'middle', 'font-size': 8.2, fill: 'var(--muted)' },
      'Só ocorre indução máxima sem glicose (CAP-cAMP abre o promotor) e com lactose (alolactose remove LacI).'));

    host.appendChild(svg);
    if (captionHost) {
      captionHost.textContent = repBound
        ? 'Operon reprimido (~1%): sem lactose, o repressor LacI ocupa o Operador O e impede mecanicamente a passagem da RNA Polimerase.'
        : (capActive
          ? 'Expressão máxima (100%): lactose inativa LacI e ausência de glicose eleva cAMP, permitindo CAP-cAMP recrutar intensamente a RNA Polimerase.'
          : 'Expressão basal (~15%): lactose solta LacI, mas glicose reduz cAMP e impede ligação de CAP ao promotor.');
    }
    return;
  }

  if (tab === 'trp') {
    const trpParts = [];
    const trpClr = trpHigh ? 'var(--danger)' : 'var(--success)';
    svg.appendChild(elSvg('text', { x: 22, y: 26, 'font-size': 9.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
      'OPERON trp (E. coli) · ATENUAÇÃO TRANSCRICIONAL EM trpL'));
    svg.appendChild(elSvg('rect', { x: 432, y: 12, width: 186, height: 22, rx: 11, fill: `color-mix(in srgb, ${trpClr} 16%, var(--surface))`, stroke: trpClr, 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 525, y: 26.5, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: trpClr },
      trpHigh ? 'GRAMPO 3–4 (TERMINADOR)' : 'GRAMPO 2–3 (ANTITERMINADOR)'));

    // Fita de mRNA líder trpL (regiões 1, 2, 3, 4 + Poli-U)
    trpParts.push(`<line x1="28" y1="124" x2="606" y2="124" stroke="var(--accent)" stroke-width="3"/>`);
    [
      { x: 36, w: 96, lbl: '1 (UGG-UGG)', c: 'var(--base-u)' },
      { x: 152, w: 72, lbl: 'Região 2', c: 'var(--accent)' },
      { x: 244, w: 72, lbl: 'Região 3', c: 'var(--base-a)' },
      { x: 336, w: 72, lbl: 'Região 4', c: 'var(--danger)' },
      { x: 422, w: 54, lbl: 'UUUUU', c: 'var(--base-t)' },
      { x: 492, w: 116, lbl: 'trpE · D · C · B · A', c: 'var(--strand-lead)' }
    ].forEach((b) => {
      emit3dCapsule(trpParts, {
        x: b.x, y: 112, width: b.w, height: 24, rx: 6,
        fill: `color-mix(in srgb, ${b.c} 18%, var(--surface))`, stroke: b.c, strokeWidth: 1.4,
        label: b.lbl, ink: b.c, fontSize: 7.7, shadowFilter: 'url(#a10r-shadow)'
      });
    });

    // Ribossomo 3D no líder trpL
    const riboX = trpHigh ? 174 : 84;
    emit3dEnzymeBlob(trpParts, {
      cx: riboX, cy: 92, rx: 38, ry: 17, bilobed: true,
      fill: 'url(#a10r-rad-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.6,
      label: trpHigh ? 'Ribossomo →2' : 'Parado (Trp↓)', ink: 'var(--strand-lead)', fontSize: 7.6, shadowFilter: 'url(#a10r-shadow)'
    });

    // Grampo de pareamento (2-3 antiterminador vs 3-4 terminador)
    if (trpHigh) {
      trpParts.push(
        `<path d="M 284 110 C 284 54, 372 54, 372 110" fill="none" stroke="var(--danger)" stroke-width="3.2"/>`,
        `<line x1="304" y1="86" x2="352" y2="86" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="3 2"/>`,
        `<line x1="308" y1="74" x2="348" y2="74" stroke="var(--danger)" stroke-width="1.6" stroke-dasharray="3 2"/>`,
        `<text x="328" y="61" text-anchor="middle" font-size="8.0" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--danger)">Grampo 3–4 + Poli-U</text>`
      );
      emit3dEnzymeBlob(trpParts, {
        cx: 454, cy: 66, rx: 32, ry: 15, bilobed: true,
        fill: 'url(#a10r-rad-danger)', stroke: 'var(--danger)', strokeWidth: 1.6,
        label: 'Pol solta ✕', ink: 'var(--danger)', fontSize: 7.6, shadowFilter: 'url(#a10r-shadow)'
      });
    } else {
      trpParts.push(
        `<path d="M 190 110 C 190 54, 278 54, 278 110" fill="none" stroke="var(--success)" stroke-width="3.2"/>`,
        `<line x1="210" y1="86" x2="258" y2="86" stroke="var(--success)" stroke-width="1.6" stroke-dasharray="3 2"/>`,
        `<line x1="214" y1="74" x2="254" y2="74" stroke="var(--success)" stroke-width="1.6" stroke-dasharray="3 2"/>`,
        `<text x="234" y="61" text-anchor="middle" font-size="8.0" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--success)">Antiterminador 2–3</text>`
      );
      emit3dEnzymeBlob(trpParts, {
        cx: 544, cy: 84, rx: 34, ry: 16, bilobed: true,
        fill: 'url(#a10r-rad-topo)', stroke: 'var(--success)', strokeWidth: 1.7,
        label: 'RNA Pol →', ink: 'var(--success)', fontSize: 7.8, shadowFilter: 'url(#a10r-shadow)'
      });
    }
    appendGroup(svg, trpParts.join(''));

    svg.appendChild(elSvg('text', { x: 320, y: 166, 'text-anchor': 'middle', 'font-size': 8.2, fill: 'var(--muted)' },
      trpHigh
        ? 'Excesso de Trp: ribossomo traduz UGG-UGG rápido e cobre a Região 2 → Região 3 pareia com 4 e aborta transcrição.'
        : 'Escassez de Trp: ribossomo estaciona em UGG-UGG (Região 1) → Região 2 pareia com 3 e libera síntese de trpE-A.'));

    host.appendChild(svg);
    if (captionHost) {
      captionHost.textContent = trpHigh
        ? 'Atenuação ativa (Trp alto): o ribossomo avança sem pausa pelos códons UGG-UGG e ocupa a região 2, forçando o grampo terminador 3–4 seguido de poli-U.'
        : 'Biossíntese ativa (Trp baixo): a escassez de Trp-tRNA trava o ribossomo na região 1, permitindo o grampo antiterminador 2–3 e a transcrição completa de trpE-A.';
    }
    return;
  }

  if (tab === 'parp') {
    const isLethal = brcaMut && parpInhib;
    const statusClr = isLethal ? 'var(--danger)' : (parpInhib ? 'var(--success)' : 'var(--base-t)');
    const statusTxt = isLethal ? 'LETALIDADE SINTÉTICA (APOPTOSE)' : (brcaMut ? 'TUMOR SOBREVIVE (BER ATIVO)' : 'CÉLULA SADIA SOBREVIVE (HR OK)');

    svg.appendChild(elSvg('text', { x: 22, y: 26, 'font-size': 9.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
      'REPARO DE DNA · LETALIDADE SINTÉTICA (BRCA1/2 × PARP1)'));
    svg.appendChild(elSvg('rect', { x: 404, y: 12, width: 214, height: 22, rx: 11, fill: `color-mix(in srgb, ${statusClr} 16%, var(--surface))`, stroke: statusClr, 'stroke-width': 1.4, 'data-peel-layer': 'macro' }));
    svg.appendChild(elSvg('text', { x: 511, y: 26.5, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: statusClr, 'data-peel-layer': 'macro' }, statusTxt));

    const pParts = ['<g data-peel-layer="meso">'];
    // Passo 1: Quebra Simples (SSB) & PARP1
    emit3dCapsule(pParts, {
      x: 24, y: 54, width: 158, height: 92, rx: 10,
      fill: 'var(--surface)', stroke: parpInhib ? 'var(--danger)' : 'var(--success)', strokeWidth: 1.5,
      label: '', shadowFilter: 'url(#a10r-shadow)'
    });
    pParts.push(
      `<text x="103" y="72" text-anchor="middle" font-size="8.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--accent)">1. VIA BER (SSB)</text>`,
      `<line x1="40" y1="96" x2="94" y2="96" stroke="var(--tpl-top)" stroke-width="2.6"/>`,
      `<line x1="112" y1="96" x2="166" y2="96" stroke="var(--tpl-top)" stroke-width="2.6"/>`,
      `<line x1="40" y1="108" x2="166" y2="108" stroke="var(--tpl-bot)" stroke-width="2.6"/>`,
      `<text x="103" y="92" text-anchor="middle" font-size="7.6" font-weight="800" fill="var(--danger)">SSB</text>`,
      `<text x="103" y="132" text-anchor="middle" font-size="7.8" font-weight="700" fill="${parpInhib ? 'var(--danger)' : 'var(--success)'}">${parpInhib ? 'Olaparibe bloqueia PARP1 ✕' : 'PARP1 repara SSB ✓'}</text>`
    );

    // Seta 1 -> 2
    pParts.push(`<path d="M 186 100 H 214" stroke="var(--accent)" stroke-width="2.2" stroke-dasharray="4 2"/><polygon points="212,95 220,100 212,105" fill="var(--accent)"/>`);

    // Passo 2: Colapso da forquilha em DSB
    emit3dCapsule(pParts, {
      x: 222, y: 54, width: 162, height: 92, rx: 10,
      fill: 'var(--surface)', stroke: parpInhib ? 'var(--danger)' : 'var(--border)', strokeWidth: 1.5,
      label: '', shadowFilter: 'url(#a10r-shadow)'
    });
    pParts.push(
      `<text x="303" y="72" text-anchor="middle" font-size="8.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${parpInhib ? 'var(--danger)' : 'var(--muted)'}">2. FORQUILHA (FASE S)</text>`,
      parpInhib
        ? `<g class="atlas-fork-collide" data-peel-layer="micro"><line x1="242" y1="96" x2="292" y2="96" stroke="var(--danger)" stroke-width="2.6"/><line x1="314" y1="96" x2="364" y2="96" stroke="var(--danger)" stroke-width="2.6"/><line x1="242" y1="108" x2="292" y2="108" stroke="var(--danger)" stroke-width="2.6"/><line x1="314" y1="108" x2="364" y2="108" stroke="var(--danger)" stroke-width="2.6"/><circle cx="303" cy="102" r="8" fill="none" stroke="var(--danger)" stroke-width="1.5" stroke-dasharray="2 2"/></g><text x="303" y="132" text-anchor="middle" font-size="7.8" font-weight="800" fill="var(--danger)">Colapso → Quebra Dupla (DSB)</text>`
        : `<g data-peel-layer="micro"><line x1="242" y1="96" x2="364" y2="96" stroke="var(--success)" stroke-width="2.6"/><line x1="242" y1="108" x2="364" y2="108" stroke="var(--success)" stroke-width="2.6"/></g><text x="303" y="132" text-anchor="middle" font-size="7.8" font-weight="700" fill="var(--success)">DNA íntegro (sem DSB)</text>`
    );

    // Seta 2 -> 3
    pParts.push(`<path d="M 388 100 H 416" stroke="var(--accent)" stroke-width="2.2" stroke-dasharray="4 2"/><polygon points="414,95 422,100 414,105" fill="var(--accent)"/>`);

    // Passo 3: Recombinação Homóloga (BRCA1/2)
    emit3dCapsule(pParts, {
      x: 424, y: 54, width: 192, height: 92, rx: 10,
      fill: `color-mix(in srgb, ${statusClr} 12%, var(--surface))`, stroke: statusClr, strokeWidth: 1.7,
      label: '', shadowFilter: 'url(#a10r-shadow)'
    });
    pParts.push(
      `<text x="520" y="72" text-anchor="middle" font-size="8.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${statusClr}">3. VIA HR (BRCA1/2)</text>`,
      `<text x="520" y="98" text-anchor="middle" font-size="8.4" font-weight="800" fill="currentColor">${brcaMut ? 'BRCA⁻/⁻ (HR Ausente)' : 'BRCA⁺/⁺ (HR Funcional)'}</text>`,
      `<text x="520" y="118" text-anchor="middle" font-size="8.0" font-weight="700" fill="${statusClr}">${isLethal ? 'Acúmulo de DSB → Morte Tumoral' : (brcaMut ? 'Sem PARPi: BER ainda salva' : 'HR repara DSB → Célula intacta')}</text>`
    );
    pParts.push('</g>');
    appendGroup(svg, pParts.join(''));

    svg.appendChild(elSvg('text', { x: 320, y: 174, 'text-anchor': 'middle', 'font-size': 8.2, fill: 'var(--muted)' },
      'Células sadias (BRCA⁺/⁻) mantêm HR intacta e toleram Olaparibe; o tumor (BRCA⁻/⁻ após LOH) colapsa em apoptose.'));

    host.appendChild(svg);
    if (captionHost) {
      captionHost.textContent = isLethal
        ? 'Letalidade sintética ativa: o inibidor de PARP1 impede o reparo BER de SSBs, convertendo-as em DSBs letais que o tumor BRCA⁻/⁻ (HRD) não consegue reparar.'
        : (brcaMut
          ? 'Sem inibidor de PARP1, a via BER permanece funcional e evita colapso das forquilhas mesmo em células BRCA⁻/⁻.'
          : 'Com BRCA1/2 funcional, a Recombinação Homóloga (HR) repara fielmente as DSBs causadas pelo inibidor de PARP1, poupando tecidos sadios.');
    }
    return;
  }

  if (tab === 'imprinting') {
    const isPatDel = imprintOrigin !== 'maternal';
    const synClr = isPatDel ? 'var(--accent)' : 'var(--base-u)';
    svg.appendChild(elSvg('text', { x: 22, y: 26, 'font-size': 9.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: synClr },
      isBasic ? 'IMPRINTING 15q · ORIGEM MATERNA VS PATERNA' : 'IMPRINTING GENÔMICO 15q11–q13 (PRADER-WILLI vs ANGELMAN)'));
    const impParts = [];
    emit3dCapsule(impParts, {
      x: 28, y: 46, width: 284, height: 50, rx: 10,
      fill: isPatDel ? 'color-mix(in srgb, var(--danger) 12%, var(--surface))' : 'var(--surface)',
      stroke: isPatDel ? 'var(--danger)' : 'var(--strand-lead)', strokeWidth: 1.5, label: '', shadowFilter: 'url(#a10r-shadow)'
    });
    impParts.push(
      `<text x="42" y="64" font-size="8.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${isPatDel ? 'var(--danger)' : 'var(--strand-lead)'}">Cromossomo 15 Paterno (♂) ${isPatDel ? '— DELETADO!' : '— Íntegro'}</text>`,
      `<text x="42" y="82" font-size="7.6" font-family="IBM Plex Mono, monospace" fill="currentColor">${isPatDel ? '✕ Perda de SNRPN/NDN (única cópia ativa)' : '✓ SNRPN ativo · UBE3A silenciado por antissenso'}</text>`
    );
    emit3dCapsule(impParts, {
      x: 28, y: 108, width: 284, height: 50, rx: 10,
      fill: !isPatDel ? 'color-mix(in srgb, var(--danger) 12%, var(--surface))' : 'var(--surface)',
      stroke: !isPatDel ? 'var(--danger)' : 'var(--base-u)', strokeWidth: 1.5, label: '', shadowFilter: 'url(#a10r-shadow)'
    });
    impParts.push(
      `<text x="42" y="126" font-size="8.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${!isPatDel ? 'var(--danger)' : 'var(--base-u)'}">Cromossomo 15 Materno (♀) ${!isPatDel ? '— DELETADO!' : '— Íntegro'}</text>`,
      `<text x="42" y="144" font-size="7.6" font-family="IBM Plex Mono, monospace" fill="currentColor">${!isPatDel ? '✕ Perda de UBE3A neuronal (única cópia ativa)' : '✓ UBE3A ativo · SNRPN metilado (CH₃ silenciado)'}</text>`
    );
    emit3dCapsule(impParts, {
      x: 344, y: 52, width: 270, height: 100, rx: 12,
      fill: `color-mix(in srgb, ${synClr} 14%, var(--surface))`, stroke: synClr, strokeWidth: 1.8, label: '', shadowFilter: 'url(#a10r-shadow)'
    });
    impParts.push(
      `<text x="479" y="76" text-anchor="middle" font-size="9.4" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${synClr}">${isPatDel ? 'SÍNDROME DE PRADER-WILLI' : 'SÍNDROME DE ANGELMAN'}</text>`,
      `<text x="479" y="98" text-anchor="middle" font-size="8.0" font-weight="700" fill="currentColor">${isPatDel ? 'Perda da expressão paterna (SNRPN)' : 'Perda da expressão materna (UBE3A)'}</text>`,
      `<text x="479" y="118" text-anchor="middle" font-size="7.6" fill="var(--muted)">${isPatDel ? 'Hipotonia neonatal · hiperfagia · UPD mat.' : 'Ataxia · epilepsia · sorriso frequente · UPD pat.'}</text>`,
      `<text x="479" y="138" text-anchor="middle" font-size="7.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="${synClr}">Mesma deleção 15q · fenótipo depende do genitor!</text>`
    );
    appendGroup(svg, impParts.join(''));
    svg.appendChild(elSvg('text', { x: 320, y: 180, 'text-anchor': 'middle', 'font-size': 8.0, fill: 'var(--muted)' },
      'Metilação diferencial (CH₃) silencia um alelo conforme a origem parental — diagnosticado por MS-MLPA.'));
    host.appendChild(svg);
    if (captionHost) {
      captionHost.textContent = isPatDel
        ? 'Deleção 15q11–q13 no alelo paterno (ou dissomia uniparental materna) causa Prader-Willi porque o alelo materno de SNRPN já está metilado.'
        : 'Deleção 15q11–q13 no alelo materno (ou UPD paterna) causa Angelman porque o gene neuronal UBE3A só é expresso a partir da cópia materna.';
    }
    return;
  }

  // Tab: Cromatina 3D & NMD (Eucarioto)
  svg.appendChild(elSvg('text', { x: 22, y: 24, 'font-size': 9.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
    acetylated
      ? (isBasic ? '1. CROMATINA ABERTA (Histonas livres · Gene LIGADO)' : '1. EUCROMATINA 3D (HAT · H3K27ac · RNA Pol II ON)')
      : (isBasic ? '1. CROMATINA FECHADA (DNA enrolado · Gene DESLIGADO)' : '1. HETEROCROMATINA 3D (HDAC · H3K9me3 · Silenciada)')));

  const chrParts = [];
  const gap = acetylated ? 124 : 62;
  const startN = acetylated ? 68 : 148;
  for (let i = 0; i < 4; i++) {
    const nx = startN + i * gap;
    if (i < 3) {
      chrParts.push(`<path d="M ${nx + 20} 58 Q ${(nx + gap / 2).toFixed(1)} ${acetylated ? 52 : 62} ${nx + gap - 20} 58" fill="none" stroke="var(--tpl-top)" stroke-width="2.6"/>`);
    }
    emit3dCapsule(chrParts, {
      x: nx - 22, y: 44, width: 44, height: 28, rx: 12,
      fill: acetylated ? 'color-mix(in srgb, var(--accent) 22%, var(--surface))' : 'var(--surface-alt)',
      stroke: acetylated ? 'var(--accent)' : 'var(--muted)', strokeWidth: 1.6,
      label: 'Octâmero', ink: acetylated ? 'var(--accent)' : 'var(--muted)', fontSize: 7.5, shadowFilter: 'url(#a10r-shadow)'
    });
    // DNA enrolado sobre o nucleossomo
    chrParts.push(`<path d="M ${nx - 20} 52 Q ${nx} 66 ${nx + 20} 52" fill="none" stroke="var(--tpl-top)" stroke-width="2" opacity="0.82"/>`);
    // Cauda histônica com marca Ac (H3K27ac) ou Me (H3K9me3)
    const markClr = acetylated ? 'var(--success)' : 'var(--danger)';
    const markInk = acetylated ? 'var(--on-success)' : 'var(--on-danger)';
    chrParts.push(`<line x1="${nx + 12}" y1="44" x2="${nx + 18}" y2="36" stroke="${markClr}" stroke-width="1.4"/>`);
    emit3dSphere(chrParts, {
      cx: nx + 20, cy: 33, r: 7.2,
      fill: markClr, stroke: 'var(--surface)', strokeWidth: 1,
      label: acetylated ? 'Ac' : 'Me', ink: markInk, fontSize: 7.5
    });
  }
  emit3dEnzymeBlob(chrParts, {
    cx: 562, cy: 56, rx: 46, ry: 17, bilobed: true,
    fill: acetylated ? 'url(#a10r-rad-topo)' : 'url(#a10r-rad-danger)',
    stroke: acetylated ? 'var(--success)' : 'var(--danger)', strokeWidth: 1.6,
    label: acetylated ? 'Pol II ON ✓' : 'Pol II ✕', ink: acetylated ? 'var(--success)' : 'var(--danger)', fontSize: 7.8, shadowFilter: 'url(#a10r-shadow)'
  });

  chrParts.push(`<line x1="22" y1="88" x2="618" y2="88" stroke="var(--border)" stroke-dasharray="4 3"/>`);

  svg.appendChild(elSvg('text', { x: 22, y: 105, 'font-size': 9.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' },
    isBasic ? '2. CONTROLE DE QUALIDADE NMD (Parada Prematura)' : '2. VIGILÂNCIA NMD 3D (REGRA ≥55 nt ANTES DA ÚLTIMA EJC)'));

  chrParts.push(`<line x1="26" y1="146" x2="454" y2="146" stroke="var(--accent)" stroke-width="3.2"/>`);
  [
    { x: 30, w: 112, lbl: 'Éxon 1' },
    { x: 152, w: 146, lbl: 'Éxon 2' },
    { x: 308, w: 138, lbl: 'Éxon 3 (Último)' }
  ].forEach((ex) => {
    emit3dCapsule(chrParts, {
      x: ex.x, y: 132, width: ex.w, height: 28, rx: 6,
      fill: 'var(--accent-soft)', stroke: 'var(--accent)', strokeWidth: 1.4,
      label: ex.lbl, ink: 'var(--accent)', fontSize: 7.6, shadowFilter: 'url(#a10r-shadow)'
    });
  });

  // EJCs 3D (Junção 1-2 deslocada; Junção 2-3 retida se ptcBeforeEjc)
  emit3dSphere(chrParts, {
    cx: 142, cy: 127, r: 8.5,
    fill: 'var(--surface-alt)', stroke: 'var(--muted)', strokeWidth: 1.2,
    label: 'EJC', ink: 'var(--muted)', fontSize: 7.5
  });
  emit3dSphere(chrParts, {
    cx: 294, cy: 127, r: 9.5,
    fill: ptcBeforeEjc ? 'var(--base-a)' : 'var(--surface-alt)',
    stroke: ptcBeforeEjc ? 'var(--surface)' : 'var(--muted)', strokeWidth: 1.4,
    label: 'EJC', ink: ptcBeforeEjc ? 'var(--on-base-a)' : 'var(--muted)', fontSize: 7.5, shadowFilter: 'url(#a10r-shadow)'
  });

  // Ribossomo 80S 3D parado no PTC*
  const ptcX = ptcBeforeEjc ? 196 : 362;
  emit3dEnzymeBlob(chrParts, {
    cx: ptcX - 18, cy: 146, rx: 18, ry: 12,
    fill: 'url(#a10r-rad-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.4,
    label: '80S', ink: 'var(--strand-lead)', fontSize: 7.5
  });
  chrParts.push(
    `<line x1="${ptcX}" y1="122" x2="${ptcX}" y2="162" stroke="var(--danger)" stroke-width="2.2"/>`,
    `<rect x="${ptcX - 20}" y="112" width="40" height="15" rx="4" fill="var(--danger)"/>`,
    `<text x="${ptcX}" y="122.5" text-anchor="middle" font-size="7.6" font-weight="800" fill="var(--on-danger)" font-family="IBM Plex Mono, monospace">PTC*</text>`
  );

  if (ptcBeforeEjc) {
    // Chave de distância >= 55 nt entre PTC e última EJC
    chrParts.push(
      `<path d="M 198 166 V 172 H 294 V 166" fill="none" stroke="var(--base-u)" stroke-width="1.4"/>`,
      `<text x="246" y="182" text-anchor="middle" font-size="7.6" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--base-u)">≥ 55 nt</text>`
    );
  }

  const nmdClr = ptcBeforeEjc ? 'var(--base-u)' : 'var(--base-t)';
  emit3dCapsule(chrParts, {
    x: 462, y: 112, width: 158, height: 60, rx: 10,
    fill: `color-mix(in srgb, ${nmdClr} 14%, var(--surface))`, stroke: nmdClr, strokeWidth: 1.6,
    label: '', shadowFilter: 'url(#a10r-shadow)'
  });
  chrParts.push(
    `<text x="541" y="131" text-anchor="middle" font-size="8.4" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${nmdClr}">${ptcBeforeEjc ? 'DEGRADAÇÃO NMD' : 'ESCAPA DO NMD'}</text>`,
    `<text x="541" y="147" text-anchor="middle" font-size="7.6" font-weight="700" fill="currentColor">${ptcBeforeEjc ? 'Complexo UPF1/SMG' : 'EJCs removidas'}</text>`,
    `<text x="541" y="162" text-anchor="middle" font-size="7.5" fill="var(--muted)">${ptcBeforeEjc ? 'RNAm clivado ✓' : 'Proteína truncada!'}</text>`
  );
  appendGroup(svg, chrParts.join(''));

  svg.appendChild(elSvg('text', { x: 320, y: 201, 'text-anchor': 'middle', 'font-size': 8.0, fill: 'var(--muted)' },
    ptcBeforeEjc
      ? 'Ribossomo para ≥55 nt antes da última EJC → UPF1 recruta decaimento e evita proteína truncada.'
      : 'Ribossomo desloca todas as EJCs antes do PTC → RNAm escapa do NMD e traduz peptídeo truncado.'));

  host.appendChild(svg);
  if (captionHost) {
    captionHost.textContent = `Cromatina ${acetylated ? 'acetilada (H3K27ac · aberta)' : 'metilada/compactada (H3K9me3 · silenciada)'} · ${ptcBeforeEjc ? 'PTC ≥55 nt a montante da última EJC ativa o complexo UPF1/NMD.' : 'PTC no último éxon (ou <50 nt da última EJC) escapa do NMD, podendo gerar efeito dominante-negativo.'}`;
  }
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 11: GENÔMICA CLÍNICA TIER 1 (PILEUP NGS → ACMG → CONDUTA)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasClinicalSvg(host, caseKey = 'hbs', captionHost = null) {
  if (!host) return;
  host.textContent = '';

  const cases = {
    hbs: {
      title: 'HBB c.20A>T (p.Glu7Val / Glu6Val · HbS)',
      vcf: { dp: '124×', vaf: '99% (Hom. 1/1 · HbSS)', sor: '0.8 (PASS)', altCount: 8, strandBias: false, fail: false },
      acmg: { tier: 4, cls: 'PATOGÊNICA', tags: 'PS3·PS4·PM1·PM3·PP3·PP4', clr: 'var(--danger)' },
      action: { l1: 'Anemia Falciforme (HbSS · AR)', l2: 'Hidroxiureia / Seguimento', badge: 'Homozigoto 1/1 · Ação Direta', clr: 'var(--accent)' },
      caption: 'Homozigoto 1/1 (HbSS) com excelente cobertura (DP 124×, VAF ~99%, sem viés de fita). Variante clássica HBB c.20A>T (p.Glu7Val; Glu6Val na β-globina madura) com evidência ACMG robusta (PS3·PS4·PM1·PM3·PP3·PP4), elegível a Hidroxiureia e seguimento hematológico.'
    },
    brca1: {
      title: 'BRCA1 c.5266dupC (p.Gln1756Profs*)',
      vcf: { dp: '92×', vaf: '74% (LOH Tumoral)', sor: '1.1 (PASS)', altCount: 6, strandBias: false, fail: false },
      acmg: { tier: 4, cls: 'PATOGÊNICA', tags: 'PVS1 · PM2 · PS4_Mod', clr: 'var(--danger)' },
      action: { l1: 'Rastreamento HBOC +', l2: 'Elegível Inibidor PARP1', badge: 'Letalidade Sintética (HRD)', clr: 'var(--success)' },
      caption: 'Frameshift com perda de função (PVS1 + PM2 + PS4_Moderate, critérios ACMG/AMP atualizados). VAF 74% sugere perda de heterozigosidade tumoral (LOH), conferindo sensibilidade a inibidores PARP1.'
    },
    tp53: {
      title: 'TP53 c.470T>C (Missense Raro)',
      vcf: { dp: '110×', vaf: '46% (Het. 0/1)', sor: '1.3 (PASS)', altCount: 4, strandBias: false, fail: false },
      acmg: { tier: 2, cls: 'VUS (INCERTA)', tags: 'PM2 · PP3 (Insuf.)', clr: 'var(--base-t)' },
      action: { l1: 'Não usar em decisão clínica', l2: 'Acompanhar reclassificação', badge: 'Diretriz ACMG · ClinVar', clr: 'var(--base-t)' },
      caption: 'Variante de Significado Incerto (VUS): PM2 e predição in silico isoladas não bastam para conduta cirúrgica ou terapêutica (diretriz ACMG/AMP).'
    },
    cyp2c19: {
      title: 'CYP2C19*2 (c.681G>A · Splicing)',
      isPgx: true,
      pgxTier: 0,
      vcf: { dp: '86×', vaf: '100% (*2/*2)', sor: '0.9 (PASS)', altCount: 8, strandBias: false, fail: false },
      acmg: { tier: -1, cls: 'FARMACOGENE · PM', tags: 'CPIC Nível 1A · AS = 0', clr: 'var(--base-a)' },
      action: { l1: 'Evitar Clopidogrel!', l2: 'Trocar p/ Prasugrel/Ticagr.', badge: 'CPIC Activity Score = 0', clr: 'var(--danger)' },
      caption: 'Metabolizador Pobre (PM · Activity Score = 0) não bioativa o pró-fármaco Clopidogrel — diretriz CPIC Nível 1A (classificação farmacogenética, não ACMG mendeliana) recomenda trocar o antiplaquetário.'
    },
    fmr1: {
      title: 'FMR1 5\'-UTR (Expansão CGG >200×)',
      isRepeat: true,
      repeatTier: 3,
      vcf: { dp: 'TP-PCR / Long-Read', vaf: 'Alelo 240× CGG (Metilado)', sor: 'PASS', altCount: 7, strandBias: false, fail: false },
      acmg: { tier: -1, cls: 'MUTAÇÃO PLENA (>200×)', tags: 'Hipermetilação CpG · Silenc.', clr: 'var(--danger)' },
      action: { l1: 'Síndrome do X Frágil', l2: 'Aconselhamento (Sherman)', badge: 'Expansão na transmissão ♀', clr: 'var(--danger)' },
      caption: 'Expansão de trinucleotídeos CGG em FMR1 (>200 cópias) desencadeia hipermetilação CpG e silenciamento da proteína FMRP; pré-mutações (55–200×) expandem para mutação plena na transmissão materna (Paradoxo de Sherman).'
    },
    artifact: {
      title: 'chr17:7675088 G>A (Artefato de Sequenciamento)',
      vcf: { dp: '12× (Baixo!)', vaf: '18% (Viés!)', sor: '5.8 (FAIL)', altCount: 2, strandBias: true, fail: true },
      acmg: { tier: -1, cls: 'QC FAIL (ARTEFATO)', tags: 'FILTER: LowDP · StrandBias', clr: 'var(--danger)' },
      action: { l1: 'REJEITAR VARIANTE!', l2: 'Não laudar · Repetir/Sanger', badge: 'SOR > 3.5 · DP < 20×', clr: 'var(--danger)' },
      caption: 'Artefato técnico clássico: cobertura insuficiente (DP 12×), VAF baixa (18%) e viés severo de fita (SOR 5.8 — todos os reads ALT apenas na fita reversa ←). Nunca deve avançar para classificação ACMG.'
    }
  };
  const cfg = cases[caseKey] || cases.hbs;
  const isBasic = getAtlasLayer() === 'basic';
  const svg = elSvg('svg', { viewBox: '0 0 660 226', role: 'img', 'aria-label': `Pipeline clínico ${cfg.title}` });
  const c11Defs = elSvg('defs');
  c11Defs.innerHTML = build3dDefs('a11c');
  svg.appendChild(c11Defs);

  svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 644, height: 214, rx: 12, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 22, y: 25, 'font-size': 9.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.vcf.fail ? 'var(--danger)' : 'var(--accent)' }, `CASO CLÍNICO: ${cfg.title}`));

  const parts = [];
  // Painel 1: Mini Pileup NGS Dinâmico Real
  const qcClr = cfg.vcf.fail ? 'var(--danger)' : 'var(--strand-lead)';
  emit3dCapsule(parts, {
    x: 20, y: 38, width: 200, height: 158, rx: 10,
    fill: 'var(--surface)', stroke: qcClr, strokeWidth: 1.6, label: '', shadowFilter: 'url(#a11c-shadow)'
  });
  parts.push(
    `<text x="120" y="54" text-anchor="middle" font-size="8.4" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${qcClr}">${isBasic ? '1. LEITURA DO DNA (EXAME)' : (cfg.isRepeat ? '1. ENSAIO DE REPETIÇÕES (CGG)' : '1. MINI PILEUP NGS (VCF)')}</text>`,
    `<text x="30" y="70" font-size="7.8" font-family="IBM Plex Mono, monospace" fill="currentColor">DP: ${cfg.vcf.dp} · SOR: ${cfg.vcf.sor}</text>`,
    `<text x="30" y="83" font-size="7.6" font-weight="700" font-family="IBM Plex Mono, monospace" fill="${cfg.vcf.fail ? 'var(--danger)' : 'var(--accent)'}">VAF: ${cfg.vcf.vaf}</text>`,
    `<line x1="118" y1="90" x2="118" y2="174" stroke="var(--danger)" stroke-width="1.1" stroke-dasharray="2 2" opacity="0.65"/>`
  );
  // 8 reads reais orientados (Fwd → / Rev ←)
  for (let i = 0; i < 8; i++) {
    const ry = 94 + i * 10;
    const isAlt = cfg.vcf.strandBias ? (i >= 6) : (i < cfg.vcf.altCount);
    const isFwd = cfg.vcf.strandBias ? (i < 6) : (i % 2 === 0);
    const rx = 34 + (i % 3) * 6;
    const rw = 152 - (i % 3) * 8;
    const barClr = isAlt ? 'var(--danger)' : 'var(--border)';
    parts.push(
      `<rect x="${rx}" y="${ry}" width="${rw}" height="6.5" rx="3" fill="${isAlt ? 'color-mix(in srgb, var(--danger) 24%, var(--surface))' : 'var(--surface-alt)'}" stroke="${barClr}" stroke-width="0.9"/>`,
      `<rect x="114" y="${ry}" width="8" height="6.5" rx="1.5" fill="${isAlt ? 'var(--danger)' : 'var(--accent)'}"/>`,
      `<text x="${isFwd ? rx - 7 : rx + rw + 6}" y="${ry + 6}" text-anchor="middle" font-size="7.5" font-weight="700" fill="${isAlt ? 'var(--danger)' : 'var(--muted)'}">${isFwd ? '→' : '←'}</text>`
    );
  }
  parts.push(`<text x="120" y="189" text-anchor="middle" font-size="7.5" font-family="IBM Plex Mono, monospace" fill="${cfg.vcf.fail ? 'var(--danger)' : 'var(--success)'}">${cfg.vcf.strandBias ? 'ALT só na fita ← (Viés!)' : 'Leituras →/← equilibradas ✓'}</text>`);

  // Seta 1 -> 2
  parts.push(`<path d="M 224 116 H 242" stroke="var(--accent)" stroke-width="2.4" stroke-dasharray="4 2"/><polygon points="240,111 248,116 240,121" fill="var(--accent)"/>`);

  // Painel 2: Termômetro ACMG (Mendeliano) OU Régua CPIC (Farmacogene) OU Faixas de Repetição (FMR1)
  emit3dCapsule(parts, {
    x: 250, y: 38, width: 196, height: 158, rx: 10,
    fill: 'var(--surface)', stroke: cfg.acmg.clr, strokeWidth: 1.6, label: '', shadowFilter: 'url(#a11c-shadow)'
  });
  const rulerTitle = cfg.isPgx
    ? (isBasic ? '2. RESPOSTA A FÁRMACO (CPIC)' : '2. FENÓTIPO CPIC (FARMACOGENE)')
    : (cfg.isRepeat
      ? (isBasic ? '2. TAMANHO DA REPETIÇÃO' : '2. FAIXAS DE EXPANSÃO CGG')
      : (isBasic ? '2. CLASSIFICAÇÃO DO RISCO' : '2. TERMÔMETRO ACMG/AMP'));
  parts.push(`<text x="348" y="54" text-anchor="middle" font-size="8.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${cfg.acmg.clr}">${rulerTitle}</text>`);
  const tiers = cfg.isPgx
    ? [
      { lbl: 'PM', clr: 'var(--danger)' },
      { lbl: 'IM', clr: 'var(--warn)' },
      { lbl: 'NM', clr: 'var(--success)' },
      { lbl: 'RM', clr: 'var(--strand-lead)' },
      { lbl: 'UM', clr: 'var(--base-a)' }
    ]
    : (cfg.isRepeat
      ? [
        { lbl: '<45', clr: 'var(--success)' },
        { lbl: 'Cinza', clr: 'var(--strand-lead)' },
        { lbl: 'Pré', clr: 'var(--warn)' },
        { lbl: '>200', clr: 'var(--danger)' }
      ]
      : [
        { lbl: 'B', clr: 'var(--success)' },
        { lbl: 'LB', clr: 'var(--strand-lead)' },
        { lbl: 'VUS', clr: 'var(--base-t)' },
        { lbl: 'LP', clr: 'var(--warn)' },
        { lbl: 'P', clr: 'var(--danger)' }
      ]);
  const activeTierIdx = cfg.isPgx ? cfg.pgxTier : (cfg.isRepeat ? cfg.repeatTier : cfg.acmg.tier);
  const stepW = tiers.length === 4 ? 42 : 34;
  const boxW = tiers.length === 4 ? 39 : 31;
  tiers.forEach((tr, idx) => {
    const tx = 264 + idx * stepW;
    const active = idx === activeTierIdx;
    parts.push(
      `<rect x="${tx}" y="68" width="${boxW}" height="18" rx="4" fill="color-mix(in srgb, ${tr.clr} ${active ? '86%' : '18%'}, var(--surface))" stroke="${tr.clr}" stroke-width="${active ? '1.8' : '1'}"/>`,
      `<text x="${tx + boxW / 2}" y="80" text-anchor="middle" font-size="7.5" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${active ? 'var(--surface)' : tr.clr}">${tr.lbl}</text>`
    );
    if (active) {
      parts.push(`<polygon points="${tx + boxW / 2},89 ${tx + boxW / 2 - 5},96 ${tx + boxW / 2 + 5},96" fill="${tr.clr}"/>`);
    }
  });
  const rulerFoot = cfg.vcf.fail
    ? 'Bloqueado no filtro de QC'
    : (cfg.isPgx
      ? 'Escala farmacogenética CPIC (não mendeliana)'
      : (cfg.isRepeat ? 'Paradoxo de Sherman · transmissão materna' : 'Classificação padronizada 5 níveis'));
  parts.push(
    `<rect x="266" y="102" width="164" height="26" rx="8" fill="color-mix(in srgb, ${cfg.acmg.clr} 18%, var(--surface))" stroke="${cfg.acmg.clr}" stroke-width="1.3"/>`,
    `<text x="348" y="119" text-anchor="middle" font-size="8.8" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${cfg.acmg.clr}">${cfg.acmg.cls}</text>`,
    `<text x="348" y="148" text-anchor="middle" font-size="7.8" font-weight="700" font-family="IBM Plex Mono, monospace" fill="currentColor">${cfg.acmg.tags}</text>`,
    `<text x="348" y="178" text-anchor="middle" font-size="7.5" fill="var(--muted)">${rulerFoot}</text>`
  );

  // Seta 2 -> 3
  parts.push(`<path d="M 450 116 H 468" stroke="var(--accent)" stroke-width="2.4" stroke-dasharray="4 2"/><polygon points="466,111 474,116 466,121" fill="var(--accent)"/>`);

  // Painel 3: Laudo & Conduta Acionável
  emit3dCapsule(parts, {
    x: 476, y: 38, width: 164, height: 158, rx: 10,
    fill: `color-mix(in srgb, ${cfg.action.clr} 10%, var(--surface))`, stroke: cfg.action.clr, strokeWidth: 1.6, label: '', shadowFilter: 'url(#a11c-shadow)'
  });
  parts.push(
    `<text x="558" y="54" text-anchor="middle" font-size="8.4" font-weight="800" font-family="IBM Plex Mono, monospace" fill="${cfg.action.clr}">${isBasic ? '3. DECISÃO MÉDICA' : '3. LAUDO &amp; CONDUTA'}</text>`,
    `<circle cx="558" cy="84" r="15" fill="color-mix(in srgb, ${cfg.action.clr} 20%, var(--surface))" stroke="${cfg.action.clr}" stroke-width="1.6"/>`,
    `<text x="558" y="88.5" text-anchor="middle" font-size="11" font-weight="800" fill="${cfg.action.clr}">${cfg.vcf.fail ? '✕' : (caseKey === 'tp53' ? '?' : '✓')}</text>`,
    `<text x="558" y="118" text-anchor="middle" font-size="8.1" font-weight="800" fill="currentColor">${cfg.action.l1}</text>`,
    `<text x="558" y="136" text-anchor="middle" font-size="7.8" font-weight="700" fill="${cfg.action.clr}">${cfg.action.l2}</text>`,
    `<rect x="488" y="152" width="140" height="22" rx="6" fill="var(--surface)" stroke="${cfg.action.clr}" stroke-width="1"/>`,
    `<text x="558" y="166" text-anchor="middle" font-size="7.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="${cfg.action.clr}">${cfg.action.badge}</text>`
  );

  appendGroup(svg, parts.join(''));
  svg.appendChild(elSvg('text', { x: 330, y: 211, 'text-anchor': 'middle', 'font-size': 8.0, fill: 'var(--muted)' },
    'Pipeline de Genômica Médica: Pileup & QC (VCF) → Evidência ACMG/CPIC (5 níveis) → Decisão clínica segura'));

  host.appendChild(svg);
  if (captionHost) captionHost.textContent = cfg.caption;
}
