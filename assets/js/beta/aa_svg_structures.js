/**
 * aa_svg_structures.js — Fórmulas Estruturais Vetoriais 2D (pH 7,4 · Zwitterion)
 * Gera SVGs limpos e adaptáveis aos temas Claro, Escuro e Okabe-Ito para todos os
 * 20 aminoácidos proteinogênicos, destacando a cadeia lateral (grupo R) na cor química.
 */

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
    <line x1="110" y1="62" x2="110" y2="88" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <polygon points="110,88 134,102 134,130 110,144 86,130 86,102" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="110" cy="116" r="14" fill="none" stroke="${c}" stroke-width="1.6" stroke-dasharray="4 3"/>`,

  TYR: (c) => `
    <line x1="110" y1="62" x2="110" y2="84" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <polygon points="110,84 132,96 132,120 110,132 88,120 88,96" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.3" stroke-linejoin="round"/>
    <circle cx="110" cy="108" r="12" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="4 3"/>
    <line x1="110" y1="132" x2="110" y2="146" stroke="${c}" stroke-width="2.3"/>
    <text x="110" y="158" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--danger)">OH</text>`,

  TRP: (c) => `
    <line x1="110" y1="62" x2="110" y2="84" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <polygon points="110,84 130,96 122,120 98,120 90,96" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>
    <polygon points="130,96 154,96 166,114 154,132 130,132 122,120" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="144" cy="114" r="10" fill="none" stroke="${c}" stroke-width="1.4" stroke-dasharray="3 2.5"/>
    <text x="84" y="128" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--base-a)">NH</text>`,

  PRO: (c) => `
    <polyline points="110,62 110,104 82,114 62,92 66,70" fill="none" stroke="${c}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="110" y="132" text-anchor="middle" font-size="9.2" font-weight="700" fill="${c}">Anel pirrolidina (iminoácido)</text>`,

  SER: (c) => `
    <polyline points="110,62 110,94 132,110" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="146" y="116" text-anchor="middle" font-size="12" font-weight="800" fill="var(--danger)">OH</text>`,

  THR: (c) => `
    <polyline points="110,62 110,94 136,112" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="94" x2="84" y2="112" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <text x="72" y="120" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--danger)">OH</text>
    <text x="148" y="120" text-anchor="middle" font-size="11" font-weight="700" fill="${c}">CH₃</text>`,

  CYS: (c) => `
    <polyline points="110,62 110,94 132,110" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="146" y="116" text-anchor="middle" font-size="12" font-weight="800" fill="${c}">SH</text>
    <text x="110" y="138" text-anchor="middle" font-size="9" fill="var(--muted)">Forma pontes S–S</text>`,

  ASN: (c) => `
    <polyline points="110,62 110,92 132,108" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="92" x2="86" y2="108" stroke="var(--danger)" stroke-width="2.2"/>
    <line x1="112" y1="96" x2="88" y2="112" stroke="var(--danger)" stroke-width="2.2"/>
    <text x="76" y="118" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--danger)">O</text>
    <text x="146" y="116" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--base-a)">NH₂</text>`,

  GLN: (c) => `
    <polyline points="110,62 110,86 128,100 110,116 132,132" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="116" x2="86" y2="130" stroke="var(--danger)" stroke-width="2.2"/>
    <line x1="112" y1="120" x2="88" y2="134" stroke="var(--danger)" stroke-width="2.2"/>
    <text x="76" y="138" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--danger)">O</text>
    <text x="148" y="138" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--base-a)">NH₂</text>`,

  ASP: (c) => `
    <polyline points="110,62 110,94 134,110" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="94" x2="86" y2="110" stroke="${c}" stroke-width="2.2"/>
    <line x1="112" y1="98" x2="88" y2="114" stroke="${c}" stroke-width="2.2"/>
    <text x="76" y="120" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">O</text>
    <text x="146" y="118" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">O⁻</text>`,

  GLU: (c) => `
    <polyline points="110,62 110,86 128,100 110,116 134,132" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line x1="110" y1="116" x2="86" y2="130" stroke="${c}" stroke-width="2.2"/>
    <line x1="112" y1="120" x2="88" y2="134" stroke="${c}" stroke-width="2.2"/>
    <text x="76" y="138" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">O</text>
    <text x="146" y="138" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">O⁻</text>`,

  LYS: (c) => `
    <polyline points="110,62 110,84 128,96 110,110 128,124 114,138" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="110" y="152" text-anchor="middle" font-size="11.5" font-weight="800" fill="${c}">NH₃⁺</text>`,

  ARG: (c) => `
    <polyline points="110,62 110,84 126,96 110,108 124,120" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="138" y="124" text-anchor="middle" font-size="10.5" font-weight="800" fill="${c}">NH</text>
    <line x1="126" y1="128" x2="112" y2="140" stroke="${c}" stroke-width="2.2"/>
    <text x="86" y="148" text-anchor="middle" font-size="10" font-weight="800" fill="${c}">H₂N–C(=NH₂⁺)</text>
    <text x="148" y="148" text-anchor="middle" font-size="10" font-weight="800" fill="${c}">NH₂</text>`,

  HIS: (c) => `
    <line x1="110" y1="62" x2="110" y2="86" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
    <polygon points="110,86 134,102 126,130 94,130 86,102" fill="color-mix(in srgb, ${c} 12%, transparent)" stroke="${c}" stroke-width="2.3" stroke-linejoin="round"/>
    <text x="76" y="106" text-anchor="middle" font-size="10.5" font-weight="800" fill="${c}">N</text>
    <text x="136" y="138" text-anchor="middle" font-size="10.5" font-weight="800" fill="${c}">NH</text>
    <text x="110" y="152" text-anchor="middle" font-size="8.8" fill="var(--muted)">Imidazol (pKa ≈ 6,0)</text>`
};

/**
 * Gera SVG vetorial completo da fórmula estrutural 2D em pH 7,4 (zwitterion).
 * @param {string} abbr Sigla de 3 letras (ex: 'VAL', 'GLU')
 * @param {string} type Classe química (ex: 'Apolar', 'Ácido')
 * @returns {string} Markup SVG pronto para inserção em container
 */
export function renderAminoAcidSvg(abbr, type = '') {
  const code = String(abbr || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (code === 'STOP' || !SIDE_CHAINS[code]) {
    return `<svg class="aa-vec-svg" viewBox="0 0 220 166" role="img" aria-label="Códon de parada (STOP)">
      <rect x="26" y="34" width="168" height="98" rx="14" fill="var(--surface-alt)" stroke="var(--danger)" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="110" y="78" text-anchor="middle" font-size="18" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">STOP</text>
      <text x="110" y="100" text-anchor="middle" font-size="10" fill="var(--muted)">Fator de Liberação (eRF1 / RF1·RF2)</text>
      <text x="110" y="116" text-anchor="middle" font-size="9" fill="var(--muted)">Nenhum aminoácido incorporado</text>
    </svg>`;
  }

  const c = resolveGroupColor(type);
  const isPro = code === 'PRO';
  const nLabel = isPro ? '⁺H₂N' : '⁺H₃N';
  const sideSvg = SIDE_CHAINS[code](c);

  return `<svg class="aa-vec-svg" viewBox="0 0 220 166" role="img" aria-label="Fórmula estrutural 2D zwitteriônica de ${code} em pH 7,4">
    <rect x="4" y="4" width="212" height="158" rx="10" fill="var(--surface)" stroke="var(--border)" stroke-width="1"/>
    <text x="14" y="20" font-size="8.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">pH 7,4 · ZWITTERION</text>
    <text x="206" y="20" text-anchor="end" font-size="8.5" font-weight="700" font-family="var(--font-mono)" fill="${c}">Grupo R</text>
    <!-- Esqueleto peptídico α: ⁺H₃N — Cα(H) — COO⁻ -->
    <line x1="68" y1="62" x2="152" y2="62" stroke="var(--fg)" stroke-width="2.4" stroke-linecap="round"/>
    <line x1="110" y1="62" x2="110" y2="38" stroke="var(--muted)" stroke-width="1.8" stroke-linecap="round"/>
    <text x="110" y="34" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--muted)">H</text>
    <circle cx="110" cy="62" r="4.5" fill="var(--surface)" stroke="var(--fg)" stroke-width="2"/>
    <text x="122" y="54" font-size="8.5" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">Cα</text>
    <text x="64" y="66" text-anchor="end" font-size="12.5" font-weight="800" font-family="var(--font-mono)" fill="var(--base-a)">${nLabel}</text>
    <text x="156" y="66" text-anchor="start" font-size="12.5" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">COO⁻</text>
    <!-- Cadeia lateral R destacada -->
    <g class="aa-r-group">${sideSvg}</g>
  </svg>`;
}

export const SUPPORTED_AA_CODES = Object.keys(SIDE_CHAINS);
