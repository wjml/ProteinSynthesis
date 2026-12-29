/**
 * aa_svg_structures.js — Fórmulas Estruturais Vetoriais 2D (pH 7,4 · Zwitterion)
 * Gera SVGs limpos e adaptáveis aos temas Claro, Escuro e Okabe-Ito para todos os
 * 20 aminoácidos proteinogênicos, destacando a cadeia lateral (grupo R) na cor química.
 */

import { getGlobalViewMode, mountViewModeSwitch } from './core/view_mode_3d.js';

const R_COL_MAP = {
  apolar: 'var(--chem-apolar)',
  polar: 'var(--chem-polar)',
  acid: 'var(--chem-acid)',
  basic: 'var(--chem-basic)'
};

function resolveGroupColor(type = '') {
  const t = String(type || '').toLowerCase();
  if (t.includes('ácid') || t.includes('acid')) return R_COL_MAP.acid;
  if (t.includes('básic') || t.includes('basic')) return R_COL_MAP.basic;
  if (t.includes('polar') && !t.includes('apolar')) return R_COL_MAP.polar;
  return R_COL_MAP.apolar;
}

// Coordenadas da cadeia lateral R a partir do carbono alfa (Cα) em (110, 62) apontando para baixo
const SIDE_CHAINS = {
  GLY: (c) => `
    <line x1="110" y1="62" x2="110" y2="96" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>
    <text x="110" y="112" text-anchor="middle" font-size="13" font-weight="800" fill="${c}">H</text>
    <text x="110" y="130" text-anchor="middle" font-size="9" fill="var(--muted)">Aquiral (R = H)</text>`,

  ALA: (c) => `
    <line x1="110" y1="62" x2="110" y2="98" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>
    <text x="110" y="114" text-anchor="middle" font-size="12.5" font-weight="800" fill="${c}">CH₃</text>`,

  VAL: (c) => `
    <polyline points="84,122 110,96 136,122" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="62" x2="110" y2="96" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <text x="74" y="134" text-anchor="middle" font-size="11" font-weight="700" fill="${c}">CH₃</text>
    <text x="146" y="134" text-anchor="middle" font-size="11" font-weight="700" fill="${c}">CH₃</text>`,

  LEU: (c) => `
    <polyline points="110,62 110,90 128,108 110,130" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="128" y1="108" x2="154" y2="116" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <text x="100" y="143" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c}">CH₃</text>
    <text x="166" y="120" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c}">CH₃</text>`,

  ILE: (c) => `
    <polyline points="110,62 110,92 134,108 134,136" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="92" x2="82" y2="106" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <text x="70" y="112" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c}">CH₃</text>
    <text x="134" y="150" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c}">CH₃</text>`,

  MET: (c) => `
    <polyline points="110,62 110,88 132,102 114,118" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="126" y1="126" x2="148" y2="138" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <text x="112" y="128" text-anchor="middle" font-size="12" font-weight="800" fill="${c}">S</text>
    <text x="158" y="144" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c}">CH₃</text>`,

  PHE: (c) => `
    <polyline points="110,62 110,78 124,90" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="102" y="81" text-anchor="end" font-size="8" font-weight="700" fill="var(--muted)">CH₂</text>
    <polygon points="124,90 144,102 144,126 124,138 104,126 104,102" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="124" cy="114" r="12" fill="none" stroke="${c}" stroke-width="1.6" stroke-dasharray="4 3"/>`,

  TYR: (c, ph = 7.4) => `
    <polyline points="110,62 110,76 124,86" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="102" y="79" text-anchor="end" font-size="8" font-weight="700" fill="var(--muted)">CH₂</text>
    <polygon points="124,86 144,97 144,119 124,130 104,119 104,97" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.3" stroke-linejoin="round"/>
    <circle cx="124" cy="108" r="11" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="4 3"/>
    <line x1="124" y1="130" x2="124" y2="143" stroke="${c}" stroke-width="2.3"/>
    <text x="124" y="155" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--danger)">${ph < 10.1 ? 'OH' : 'O⁻'}</text>`,

  TRP: (c) => `
    <polyline points="110,62 96,76 110,88" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="89" y="79" text-anchor="end" font-size="8" font-weight="700" fill="var(--muted)">CH₂</text>
    <polygon points="110,88 130,98 122,122 98,122 90,98" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>
    <line x1="108" y1="93" x2="95" y2="101" stroke="${c}" stroke-width="1.9" stroke-linecap="round"/>
    <polygon points="130,98 154,98 166,116 154,134 130,134 122,122" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="144" cy="116" r="10" fill="none" stroke="${c}" stroke-width="1.4" stroke-dasharray="3 2.5"/>
    <text x="98" y="125" text-anchor="middle" font-size="10" font-weight="800" fill="var(--base-a)" stroke="var(--surface)" stroke-width="3.2" paint-order="stroke">NH</text>`,

  PRO: (c) => `
    <polyline points="110,62 110,104 82,114 62,92 66,70" fill="none" stroke="${c}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="110" y="132" text-anchor="middle" font-size="9.2" font-weight="700" fill="${c}">Anel pirrolidina (aa secundário)</text>`,

  SER: (c) => `
    <polyline points="110,62 110,94 132,110" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="146" y="116" text-anchor="middle" font-size="12" font-weight="800" fill="var(--danger)">OH</text>`,

  THR: (c) => `
    <polyline points="110,62 110,94 136,112" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="94" x2="84" y2="112" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <text x="72" y="120" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--danger)">OH</text>
    <text x="148" y="120" text-anchor="middle" font-size="11" font-weight="700" fill="${c}">CH₃</text>`,

  CYS: (c, ph = 7.4) => `
    <polyline points="110,62 110,94 132,110" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="146" y="116" text-anchor="middle" font-size="12" font-weight="800" fill="${c}">${ph < 8.3 ? 'SH' : 'S⁻'}</text>
    <text x="110" y="138" text-anchor="middle" font-size="9" fill="var(--muted)">Forma pontes S–S</text>`,

  ASN: (c) => `
    <polyline points="110,62 124,80 110,98 134,114" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="131" y="83" text-anchor="start" font-size="8" font-weight="700" fill="var(--muted)">CH₂</text>
    <line x1="110" y1="98" x2="86" y2="112" stroke="var(--danger)" stroke-width="2.2"/>
    <line x1="112" y1="102" x2="88" y2="116" stroke="var(--danger)" stroke-width="2.2"/>
    <text x="76" y="122" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--danger)">O</text>
    <text x="148" y="120" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--base-a)">NH₂</text>`,

  GLN: (c) => `
    <polyline points="110,62 110,86 128,100 110,116 132,132" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="116" x2="86" y2="130" stroke="var(--danger)" stroke-width="2.2"/>
    <line x1="112" y1="120" x2="88" y2="134" stroke="var(--danger)" stroke-width="2.2"/>
    <text x="76" y="138" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--danger)">O</text>
    <text x="148" y="138" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--base-a)">NH₂</text>`,

  ASP: (c, ph = 7.4) => `
    <polyline points="110,62 124,80 110,98 134,114" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="131" y="83" text-anchor="start" font-size="8" font-weight="700" fill="var(--muted)">CH₂</text>
    <line x1="110" y1="98" x2="86" y2="112" stroke="${c}" stroke-width="2.2"/>
    <line x1="112" y1="102" x2="88" y2="116" stroke="${c}" stroke-width="2.2"/>
    <text x="76" y="122" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">O</text>
    <text x="146" y="120" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">${ph < 3.9 ? 'OH' : 'O⁻'}</text>`,

  GLU: (c, ph = 7.4) => `
    <polyline points="110,62 110,86 128,100 110,116 134,132" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="116" x2="86" y2="130" stroke="${c}" stroke-width="2.2"/>
    <line x1="112" y1="120" x2="88" y2="134" stroke="${c}" stroke-width="2.2"/>
    <text x="76" y="138" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">O</text>
    <text x="146" y="138" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">${ph < 4.1 ? 'OH' : 'O⁻'}</text>`,

  LYS: (c, ph = 7.4) => `
    <polyline points="110,62 110,84 128,96 110,110 128,124 114,138" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="110" y="152" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">${ph < 10.5 ? 'NH₃⁺' : 'NH₂'}</text>`,

  ARG: (c, ph = 7.4) => `
    <polyline points="110,62 110,78 126,90 110,102 124,114" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="138" y="119" text-anchor="middle" font-size="10.5" font-weight="800" fill="${c}">NH</text>
    <line x1="126" y1="122" x2="110" y2="134" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="110" y1="134" x2="132" y2="145" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>
    <line x1="108" y1="132" x2="88" y2="143" stroke="${c}" stroke-width="2.0" stroke-linecap="round"/>
    <line x1="111" y1="136" x2="91" y2="147" stroke="${c}" stroke-width="2.0" stroke-linecap="round"/>
    <text x="74" y="152" text-anchor="middle" font-size="10" font-weight="800" fill="${c}">${ph < 12.5 ? 'H₂N⁺' : 'HN'}</text>
    <text x="148" y="152" text-anchor="middle" font-size="10" font-weight="800" fill="${c}">NH₂</text>`,

  HIS: (c, ph = 7.4) => `
    <polyline points="110,62 96,76 110,88" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="89" y="79" text-anchor="end" font-size="8" font-weight="700" fill="var(--muted)">CH₂</text>
    <polygon points="110,88 132,102 124,128 96,128 88,102" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.3" stroke-linejoin="round"/>
    <line x1="112" y1="93" x2="127" y2="103" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>
    <line x1="94" y1="106" x2="100" y2="123" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>
    <text x="85" y="106" text-anchor="middle" font-size="9.5" font-weight="800" fill="${c}" stroke="var(--surface)" stroke-width="3.2" paint-order="stroke">${ph < 6.0 ? 'NH⁺' : 'N'}</text>
    <text x="129" y="131" text-anchor="middle" font-size="9.5" font-weight="800" fill="${c}" stroke="var(--surface)" stroke-width="3.2" paint-order="stroke">NH</text>
    <text x="110" y="152" text-anchor="middle" font-size="8.8" fill="var(--muted)">Imidazol (pKa ≈ 6,0)</text>`
};

/**
 * Gera SVG vetorial completo da fórmula estrutural 2D em pH 7,4 (zwitterion).
 * @param {string} abbr Sigla de 3 letras (ex: 'VAL', 'GLU')
 * @param {string} type Classe química (ex: 'Apolar', 'Ácido')
 * @returns {string} Markup SVG pronto para inserção em container
 */
export function renderAminoAcidSvg(abbr, type = '', opts = null) {
  const code = String(abbr || '').toUpperCase().replace(/[^A-Z]/g, '');
  const scheduleDialog3d = () => {
    if (opts?.forDialog === true && typeof document !== 'undefined') {
      queueMicrotask(() => {
        const dlg = document.getElementById('aa-dialog');
        if (!dlg) return;
        ensureAa3dWidget(dlg, code, type, opts?.wildAbbr || '');
      });
    }
  };
  if (code === 'STOP' || !SIDE_CHAINS[code]) {
    if (code === 'STOP') scheduleDialog3d();
    return `<svg class="aa-vec-svg" viewBox="0 0 220 166" role="img" aria-label="Códon de parada (STOP)">
      <rect x="26" y="34" width="168" height="98" rx="14" fill="var(--surface-alt)" stroke="var(--danger)" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="110" y="78" text-anchor="middle" font-size="18" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">STOP</text>
      <text x="110" y="100" text-anchor="middle" font-size="10" fill="var(--muted)">Fator de Liberação (eRF1 / RF1·RF2)</text>
      <text x="110" y="116" text-anchor="middle" font-size="9" fill="var(--muted)">Nenhum aminoácido incorporado</text>
    </svg>`;
  }

  const c = resolveGroupColor(type);
  const ph = Number.isFinite(Number(opts?.pH)) ? Number(opts.pH) : 7.4;
  const isPro = code === 'PRO';
  const isChiral = code !== 'GLY';
  const nLabel = isPro ? (ph < 10.6 ? '⁺H₂N' : 'HN') : (ph < 9.4 ? '⁺H₃N' : 'H₂N');
  const cLabel = ph <= 2.2 ? 'COOH' : 'COO⁻';
  const pKaN = isPro ? 10.6 : 9.4;
  let qApprox = (1 / (1 + Math.pow(10, ph - pKaN))) - (1 / (1 + Math.pow(10, 2.2 - ph)));
  const rPka = { ASP: -3.9, GLU: -4.1, HIS: 6.0, CYS: -8.3, TYR: -10.1, LYS: 10.5, ARG: 12.5 }[code];
  if (rPka !== undefined) {
    if (rPka < 0) qApprox -= 1 / (1 + Math.pow(10, Math.abs(rPka) - ph));
    else qApprox += 1 / (1 + Math.pow(10, ph - rPka));
  }
  const qStr = `${qApprox >= 0.05 ? '+' : ''}${Math.abs(qApprox) < 0.05 ? '0.0' : qApprox.toFixed(1)}`;
  const stateLbl = ph <= 2.2 ? 'CATIÔNICO' : (ph >= 9.4 ? 'ANIÔNICO' : 'ZWITTERION');
  const phTag = `pH ${ph.toFixed(1)} · ${stateLbl} (${qStr})`;
  const sideSvg = SIDE_CHAINS[code](c, ph);

  // Gancho 100% lazy para o palco 3D de Aminoácidos (E1, somente quando aberto em #aa-dialog!)
  scheduleDialog3d();

  const aria2d = Math.abs(ph - 7.4) < 0.05
    ? `Fórmula estrutural 2D zwitteriônica de ${code} em pH 7,4`
    : `Fórmula estrutural 2D de ${code} (pH ${ph.toFixed(1)})`;

  return `<svg class="aa-vec-svg" viewBox="0 0 220 166" role="img" aria-label="${aria2d}">
    <rect x="4" y="4" width="212" height="158" rx="10" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>
    <rect x="40" y="74" width="140" height="84" rx="8" fill="color-mix(in srgb, ${c} 7%, var(--surface))" stroke="color-mix(in srgb, ${c} 22%, var(--border))" stroke-width="0.9"/>
    <text x="14" y="20" font-size="8.2" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">${phTag}</text>
    <text x="206" y="20" text-anchor="end" font-size="8.2" font-weight="700" font-family="var(--font-mono)" fill="${c}">${isChiral ? 'L-Grupo R' : 'Grupo R'}</text>
    <!-- Esqueleto peptídico α com estereoquímica L (dash Cα⋯H + wedge Cα→R) -->
    <line x1="68" y1="62" x2="152" y2="62" stroke="var(--fg)" stroke-width="2.4" stroke-linecap="round"/>
    <line x1="110" y1="62" x2="110" y2="38" stroke="var(--muted)" stroke-width="${isChiral ? '2.2' : '1.8'}"${isChiral ? ' stroke-dasharray="2.4 2.2"' : ''} stroke-linecap="round"/>
    ${isChiral ? `<polygon points="110,62 106.5,76 113.5,76" fill="${c}" opacity="0.88"/>` : ''}
    <text x="110" y="34" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--muted)">H</text>
    <circle cx="110" cy="62" r="4.5" fill="var(--surface)" stroke="var(--fg)" stroke-width="2"/>
    <text x="122" y="54" font-size="8.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Cα</text>
    <text x="64" y="66" text-anchor="end" font-size="12.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-a)">${nLabel}</text>
    <text x="156" y="66" text-anchor="start" font-size="12.5" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">${cLabel}</text>
    <!-- Cadeia lateral R destacada -->
    <g class="aa-r-group">${sideSvg}</g>
  </svg>`;
}

export const SUPPORTED_AA_CODES = Object.keys(SIDE_CHAINS);

let aa3dState = {
  ctrl: null,
  abbr: 'ALA',
  type: 'Apolar',
  wildAbbr: '',
  repr: 'ballstick',
  showMirror: false,
  pH: 7.4
};

function parseWildAbbrFromDom() {
  const mutEl = document.getElementById('aa-dlg-mut');
  if (!mutEl || mutEl.hidden) return '';
  const m = String(mutEl.textContent || '').match(/\(([A-Z]{3}),/);
  return m ? m[1] : '';
}

function ensureAa3dWidget(dialog, abbr, type, wildAbbr = '') {
  const svgHost = document.getElementById('aa-dlg-svg');
  if (!svgHost || !dialog) return;
  aa3dState.abbr = abbr;
  aa3dState.type = type || 'Apolar';
  aa3dState.wildAbbr = wildAbbr || parseWildAbbrFromDom();

  let bar = document.getElementById('aa-3d-bar');
  let stageEl = document.getElementById('aa-stage-3d');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'aa-3d-bar';
    bar.className = 'three-aa-bar';
    bar.innerHTML = [
      '<button type="button" id="aa-view-3d-btn" class="beta-btn-mini prot-view-3d-btn" aria-pressed="false" title="Alternar entre 3D WebGL e 2D Vetorial"><span>3D</span></button>',
      '<button type="button" id="aa-3d-cpk-btn" class="beta-btn-mini" aria-pressed="false" hidden>CPK</button>',
      '<button type="button" id="aa-3d-mirror-btn" class="beta-btn-mini" aria-pressed="false" hidden>Espelho L/D</button>',
      '<label id="aa-3d-ph-wrap" class="three-aa-ph-wrap" hidden>pH <input type="range" id="aa-3d-ph-slider" min="1" max="13" step="0.5" value="7.4"><span id="aa-3d-ph-val" class="mono">7.4</span></label>'
    ].join('');
    svgHost.insertAdjacentElement('beforebegin', bar);
  }
  if (!stageEl) {
    stageEl = document.createElement('div');
    stageEl.id = 'aa-stage-3d';
    stageEl.className = 'three-stage-host is-aa-modal u-my-8';
    stageEl.hidden = true;
    svgHost.insertAdjacentElement('afterend', stageEl);
  }

  const syncControls = (is3d) => {
    const showChemCtrls = Boolean(is3d && aa3dState.abbr !== 'STOP');
    const cpkBtn = document.getElementById('aa-3d-cpk-btn');
    const mirBtn = document.getElementById('aa-3d-mirror-btn');
    const phWrap = document.getElementById('aa-3d-ph-wrap');
    if (cpkBtn) cpkBtn.hidden = !showChemCtrls;
    if (mirBtn) mirBtn.hidden = !showChemCtrls;
    if (phWrap) phWrap.hidden = !showChemCtrls;
    dialog.classList.toggle('is-aa-3d', Boolean(is3d));
    if (is3d && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => aa3dState.ctrl?.resize?.());
    }
  };

  const renderNow = () => {
    if (aa3dState.ctrl?.is3dActive()) {
      aa3dState.ctrl.render({
        abbr: aa3dState.abbr,
        type: aa3dState.type,
        wildAbbr: aa3dState.wildAbbr,
        repr: aa3dState.repr,
        showMirror: aa3dState.showMirror,
        pH: aa3dState.pH
      }, { fit: 'always' });
    }
  };

  const getAaPayload = () => ({
    abbr: aa3dState.abbr,
    type: aa3dState.type,
    wildAbbr: aa3dState.wildAbbr,
    repr: aa3dState.repr,
    showMirror: aa3dState.showMirror,
    pH: aa3dState.pH
  });

  const ensureAaCtrl = async () => {
    if (!aa3dState.ctrl) {
      const [{ createToggleable3dController }, { createMolMaterialBank }, { buildAminoAcid3dScene, getAminoAcid3dTopologyKey, updateAminoAcid3dState, updateAminoAcid3dFrame }] = await Promise.all([
        import('./three/mol_stage_3d.js'),
        import('./three/mol_materials_3d.js'),
        import('./three/scene_aminoacid_3d.js')
      ]);
      aa3dState.ctrl = createToggleable3dController({
        viewBtn: document.getElementById('aa-view-3d-btn'),
        stage3dEl: stageEl,
        hideEl: svgHost,
        stackBoth: true,
        prefix: 'aa-3d',
        ariaLabel: 'Estrutura 3D interativa do aminoácido (arraste para girar, rolagem para zoom)',
        buildScene: buildAminoAcid3dScene,
        getTopologyKey: getAminoAcid3dTopologyKey,
        updateState: updateAminoAcid3dState,
        onFrame: updateAminoAcid3dFrame,
        onModeChange: (m) => syncControls(m === '3d' || m === 'both'),
        createMatBank: createMolMaterialBank
      });
    }
    return aa3dState.ctrl;
  };

  if (bar.dataset.wired !== '1') {
    bar.dataset.wired = '1';
    const viewBtn = document.getElementById('aa-view-3d-btn');
    aa3dState.sw = mountViewModeSwitch(viewBtn, {
      initialMode: getGlobalViewMode(),
      onSelect: async (m) => {
        const ctrl = await ensureAaCtrl();
        ctrl?.setMode(m, getAaPayload(), { persist: true, animate: true });
      }
    });

    document.getElementById('aa-3d-cpk-btn')?.addEventListener('click', (e) => {
      aa3dState.repr = aa3dState.repr === 'cpk' ? 'ballstick' : 'cpk';
      e.currentTarget.classList.toggle('active', aa3dState.repr === 'cpk');
      e.currentTarget.setAttribute('aria-pressed', String(aa3dState.repr === 'cpk'));
      renderNow();
    });
    document.getElementById('aa-3d-mirror-btn')?.addEventListener('click', (e) => {
      aa3dState.showMirror = !aa3dState.showMirror;
      e.currentTarget.classList.toggle('active', aa3dState.showMirror);
      e.currentTarget.setAttribute('aria-pressed', String(aa3dState.showMirror));
      e.currentTarget.title = aa3dState.showMirror ? 'Espelho L/D ativo (desativa comparação WT→Mut)' : 'Comparar enantiômeros L vs. D';
      renderNow();
    });
    document.getElementById('aa-3d-ph-slider')?.addEventListener('input', (e) => {
      aa3dState.pH = Number(e.target.value) || 7.4;
      const valEl = document.getElementById('aa-3d-ph-val');
      if (valEl) valEl.textContent = aa3dState.pH.toFixed(1);
      // Mantém fórmula 2D sincronizada ao pH do slider
      const host2d = document.getElementById('aa-dlg-svg');
      if (host2d && aa3dState.abbr !== 'STOP') {
        host2d.innerHTML = renderAminoAcidSvg(aa3dState.abbr, aa3dState.type, { pH: aa3dState.pH });
      }
      if (aa3dState.ctrl?.is3dActive()) {
        aa3dState.ctrl.render(getAaPayload(), { fit: 'none' });
      }
    });

    dialog.addEventListener('close', () => {
      aa3dState.ctrl?.dispose();
      syncControls(false);
      dialog.classList.remove('is-aa-3d');
    });
  } else {
    renderNow();
  }

  const gm = getGlobalViewMode();
  aa3dState.sw?.sync(gm);
  if (gm !== '2d') {
    ensureAaCtrl().then((c) => c?.syncWithGlobal(getAaPayload())).catch(() => {});
  }
}
