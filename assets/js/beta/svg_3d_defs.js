/**
 * assets/js/beta/svg_3d_defs.js
 * Primitivas visuais compartilhadas de estética "3D Esquematizada" (BioRender / Nature em SVG puro),
 * sem dependência de DOM para compatibilidade total em navegador e testes unitários Node.
 */

const SPHERE_PALETTE = [
  { key: 'apolar', cssVar: 'var(--base-t)' },
  { key: 'polar', cssVar: 'var(--chem-polar)' },
  { key: 'acid', cssVar: 'var(--base-g)' },
  { key: 'basic', cssVar: 'var(--base-a)' },
  { key: 'accent', cssVar: 'var(--accent)' },
  { key: 'danger', cssVar: 'var(--danger)' },
  { key: 'gold', cssVar: 'var(--supercoil)' },
  { key: 'topo', cssVar: 'var(--enz-topo)' },
  { key: 'u', cssVar: 'var(--base-u)' }
];

const VOL_PALETTE = [
  { key: 'accent', cssVar: 'var(--accent)' },
  { key: 'lead', cssVar: 'var(--strand-lead)' },
  { key: 'danger', cssVar: 'var(--danger)' },
  { key: 'topo', cssVar: 'var(--enz-topo)' },
  { key: 'u', cssVar: 'var(--base-u)' }
];

/**
 * Gera markup interno para <defs> SVG com escopo por prefixo (evita colisão entre SVGs na página).
 */
export function build3dDefs(prefix = 's3d') {
  const p = String(prefix || 's3d').replace(/[^a-zA-Z0-9_-]/g, '');
  const parts = [];

  // Gradientes radiais esféricos com foco especular superior-esquerdo (32%, 28%)
  SPHERE_PALETTE.forEach(({ key, cssVar }) => {
    parts.push(
      `<radialGradient id="${p}-bead-${key}" cx="32%" cy="28%" r="72%" fx="30%" fy="26%">`,
      `  <stop offset="0%" stop-color="color-mix(in srgb, ${cssVar} 42%, #ffffff)"/>`,
      `  <stop offset="52%" stop-color="${cssVar}"/>`,
      `  <stop offset="100%" stop-color="color-mix(in srgb, ${cssVar} 74%, #090d16)"/>`,
      `</radialGradient>`
    );
  });

  // Gradientes volumétricos lineares reforçados (v2) + radiais (foco 32%, 28%) + cilindros 3D para cápsulas e cromátides
  VOL_PALETTE.forEach(({ key, cssVar }) => {
    parts.push(
      `<linearGradient id="${p}-vol-${key}" x1="0%" y1="0%" x2="0%" y2="100%">`,
      `  <stop offset="0%" stop-color="color-mix(in srgb, ${cssVar} 38%, var(--surface))"/>`,
      `  <stop offset="52%" stop-color="color-mix(in srgb, ${cssVar} 20%, var(--surface))"/>`,
      `  <stop offset="100%" stop-color="color-mix(in srgb, ${cssVar} 12%, var(--surface-alt))"/>`,
      `</linearGradient>`,
      `<radialGradient id="${p}-rad-${key}" cx="32%" cy="28%" r="74%" fx="30%" fy="26%">`,
      `  <stop offset="0%" stop-color="color-mix(in srgb, ${cssVar} 30%, #ffffff)"/>`,
      `  <stop offset="55%" stop-color="color-mix(in srgb, ${cssVar} 24%, var(--surface))"/>`,
      `  <stop offset="100%" stop-color="color-mix(in srgb, ${cssVar} 40%, var(--surface-alt))"/>`,
      `</radialGradient>`,
      `<linearGradient id="${p}-cyl-${key}" x1="0%" y1="0%" x2="100%" y2="0%">`,
      `  <stop offset="0%" stop-color="color-mix(in srgb, ${cssVar} 28%, var(--surface-alt))"/>`,
      `  <stop offset="28%" stop-color="color-mix(in srgb, ${cssVar} 14%, #ffffff)"/>`,
      `  <stop offset="68%" stop-color="color-mix(in srgb, ${cssVar} 22%, var(--surface))"/>`,
      `  <stop offset="100%" stop-color="color-mix(in srgb, ${cssVar} 44%, var(--surface-alt))"/>`,
      `</linearGradient>`,
      `<linearGradient id="${p}-cap-${key}" x1="0%" y1="0%" x2="0%" y2="100%">`,
      `  <stop offset="0%" stop-color="color-mix(in srgb, ${cssVar} 52%, #ffffff)"/>`,
      `  <stop offset="48%" stop-color="${cssVar}"/>`,
      `  <stop offset="100%" stop-color="color-mix(in srgb, ${cssVar} 76%, #090d16)"/>`,
      `</linearGradient>`
    );
  });

  // Glóbulo translúcido, tubo 3D especular e núcleo hidrofóbico âmbar quente
  parts.push(
    `<linearGradient id="${p}-tube" x1="0%" y1="0%" x2="0%" y2="100%">`,
    `  <stop offset="0%" stop-color="color-mix(in srgb, var(--accent) 42%, #ffffff)"/>`,
    `  <stop offset="45%" stop-color="var(--accent)"/>`,
    `  <stop offset="100%" stop-color="color-mix(in srgb, var(--accent) 68%, #090d16)"/>`,
    `</linearGradient>`,
    `<radialGradient id="${p}-vol-globule" cx="32%" cy="28%" r="70%">`,
    `  <stop offset="0%" stop-color="color-mix(in srgb, var(--accent) 22%, var(--surface))"/>`,
    `  <stop offset="68%" stop-color="color-mix(in srgb, var(--accent) 12%, var(--surface))"/>`,
    `  <stop offset="100%" stop-color="color-mix(in srgb, var(--accent) 26%, var(--surface-alt))"/>`,
    `</radialGradient>`,
    `<radialGradient id="${p}-vol-core" cx="32%" cy="28%" r="66%">`,
    `  <stop offset="0%" stop-color="color-mix(in srgb, var(--base-t) 36%, var(--surface))"/>`,
    `  <stop offset="100%" stop-color="color-mix(in srgb, var(--base-t) 18%, var(--surface))"/>`,
    `</radialGradient>`,
    `<filter id="${p}-shadow" x="-18%" y="-18%" width="140%" height="145%">`,
    `  <feDropShadow dx="0" dy="2.2" stdDeviation="2.4" flood-color="#0f172a" flood-opacity="0.22"/>`,
    `</filter>`
  );

  return parts.join('');
}

export function wrap3dDefs(prefix = 's3d', extraDefs = '') {
  return `<defs>${build3dDefs(prefix)}${extraDefs}</defs>`;
}

/**
 * Mapeia a classe química do aminoácido para o gradiente esférico correspondente.
 */
export function classSphereFill(type = '', prefix = 's3d') {
  const p = String(prefix || 's3d').replace(/[^a-zA-Z0-9_-]/g, '');
  if (type.includes('Apolar')) return `url(#${p}-bead-apolar)`;
  if (type.includes('Polar')) return `url(#${p}-bead-polar)`;
  if (type.includes('Ácido')) return `url(#${p}-bead-acid)`;
  if (type.includes('Básico')) return `url(#${p}-bead-basic)`;
  return `url(#${p}-bead-accent)`;
}

/**
 * Gera caminho SVG cúbico suave (Catmull-Rom → Bézier cúbica) conectando pontos [{x, y}].
 */
export function catmullRomPath(pts = [], tension = 0.5) {
  if (!Array.isArray(pts) || pts.length === 0) return '';
  const valid = pts.filter(pt => pt && Number.isFinite(pt.x) && Number.isFinite(pt.y));
  if (valid.length === 0) return '';
  if (valid.length === 1) return `M ${valid[0].x.toFixed(1)} ${valid[0].y.toFixed(1)}`;
  if (valid.length === 2) {
    return `M ${valid[0].x.toFixed(1)} ${valid[0].y.toFixed(1)} L ${valid[1].x.toFixed(1)} ${valid[1].y.toFixed(1)}`;
  }

  const k = Math.max(0.1, Math.min(1, Number(tension) || 0.5)) / 3;
  const segs = [`M ${valid[0].x.toFixed(1)} ${valid[0].y.toFixed(1)}`];
  for (let i = 0; i < valid.length - 1; i++) {
    const p0 = valid[Math.max(0, i - 1)];
    const p1 = valid[i];
    const p2 = valid[i + 1];
    const p3 = valid[Math.min(valid.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) * k;
    const cp1y = p1.y + (p2.y - p0.y) * k;
    const cp2x = p2.x - (p3.x - p1.x) * k;
    const cp2y = p2.y - (p3.y - p1.y) * k;
    segs.push(`C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`);
  }
  return segs.join(' ');
}

/**
 * Emite uma esfera 3D sombreada com brilho especular sutil, borda nítida e rótulo contrastado.
 */
export function emit3dSphere(targetArr, {
  cx,
  cy,
  r = 10,
  fill,
  stroke = 'var(--surface)',
  strokeWidth = 1.5,
  label = '',
  ink = '#fff',
  fontSize = 7.8,
  opacity = 1,
  isMut = false,
  shadowFilter = ''
}) {
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(r) || r <= 0.4) return;
  const xStr = cx.toFixed(1);
  const yStr = cy.toFixed(1);
  const rStr = r.toFixed(1);
  const opStr = Math.max(0, Math.min(1, Number(opacity) || 0)).toFixed(2);
  const filterAttr = shadowFilter ? ` filter="${shadowFilter}"` : '';

  if (opacity < 0.99) targetArr.push(`<g opacity="${opStr}">`);
  if (isMut) {
    targetArr.push(
      `<circle cx="${xStr}" cy="${yStr}" r="${(r + 3.4).toFixed(1)}" fill="none" stroke="var(--danger)" stroke-width="1.8" stroke-dasharray="3 2"/>`
    );
  }
  targetArr.push(
    `<circle cx="${xStr}" cy="${yStr}" r="${rStr}" fill="${fill}" stroke="${isMut ? 'var(--danger)' : stroke}" stroke-width="${isMut ? Math.max(2, strokeWidth).toFixed(1) : strokeWidth}"${filterAttr}/>`,
    `<circle cx="${(cx - r * 0.30).toFixed(1)}" cy="${(cy - r * 0.32).toFixed(1)}" r="${Math.max(1.4, r * 0.24).toFixed(1)}" fill="#ffffff" opacity="0.34" pointer-events="none"/>`
  );
  if (label) {
    targetArr.push(
      `<text x="${xStr}" y="${(cy + fontSize * 0.35).toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="800" font-family="var(--font-mono)" fill="${ink}">${label}</text>`
    );
  }
  if (opacity < 0.99) targetArr.push(`</g>`);
}

/**
 * Emite uma cápsula 3D esquematizada (éxons, blocos de operons, promotores, PAM) com reflexo especular (32%, 28%).
 */
export function emit3dCapsule(targetArr, {
  x = 0,
  y = 0,
  width = 80,
  height = 28,
  rx = 8,
  fill = 'var(--accent)',
  stroke = 'var(--surface)',
  strokeWidth = 1.4,
  label = '',
  sublabel = '',
  ink = '#ffffff',
  fontSize = 9.2,
  opacity = 1,
  shadowFilter = ''
} = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height) || width <= 1 || height <= 1) return;
  const opStr = Math.max(0, Math.min(1, Number(opacity) || 0)).toFixed(2);
  const filterAttr = shadowFilter ? ` filter="${shadowFilter}"` : '';
  const r = Math.min(rx, height / 2, width / 2);
  const specW = Math.max(6, width - Math.max(10, r * 1.4));
  const specH = Math.max(2.2, Math.min(5.5, height * 0.22));
  const specX = x + Math.max(4, (width - specW) * 0.32);
  const specY = y + Math.max(2, height * 0.12);

  if (opacity < 0.99) targetArr.push(`<g opacity="${opStr}">`);
  targetArr.push(
    `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" rx="${r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${filterAttr}/>`,
    `<rect x="${specX.toFixed(1)}" y="${specY.toFixed(1)}" width="${specW.toFixed(1)}" height="${specH.toFixed(1)}" rx="${(specH / 2).toFixed(1)}" fill="#ffffff" opacity="0.28" pointer-events="none"/>`
  );
  if (label && sublabel) {
    targetArr.push(
      `<text x="${(x + width / 2).toFixed(1)}" y="${(y + height * 0.44).toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="800" font-family="var(--font-mono)" fill="${ink}">${label}</text>`,
      `<text x="${(x + width / 2).toFixed(1)}" y="${(y + height * 0.78).toFixed(1)}" text-anchor="middle" font-size="${Math.max(6.4, fontSize - 1.5).toFixed(1)}" font-family="var(--font-mono)" fill="${ink}" opacity="0.90">${sublabel}</text>`
    );
  } else if (label) {
    targetArr.push(
      `<text x="${(x + width / 2).toFixed(1)}" y="${(y + height / 2 + fontSize * 0.34).toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="800" font-family="var(--font-mono)" fill="${ink}">${label}</text>`
    );
  }
  if (opacity < 0.99) targetArr.push(`</g>`);
}

/**
 * Emite um blob enzimático orgânico 3D (simples ou bilobado REC+NUC para SpCas9/Cas12a/RNA Pol II/CAP/LacI)
 * com iluminação global superior-esquerda (32%, 28%), rim-light e sombra suave.
 */
export function emit3dEnzymeBlob(targetArr, {
  cx = 100,
  cy = 60,
  rx = 48,
  ry = 28,
  fill = 'var(--accent-soft)',
  stroke = 'var(--accent)',
  strokeWidth = 1.6,
  bilobed = false,
  label = '',
  sublabel = '',
  ink = 'var(--fg)',
  fontSize = 8.4,
  opacity = 1,
  shadowFilter = ''
} = {}) {
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(rx) || !Number.isFinite(ry) || rx <= 2 || ry <= 2) return;
  const opStr = Math.max(0, Math.min(1, Number(opacity) || 0)).toFixed(2);
  const filterAttr = shadowFilter ? ` filter="${shadowFilter}"` : '';

  if (opacity < 0.99) targetArr.push(`<g opacity="${opStr}">`);
  if (bilobed) {
    const xL = cx - rx;
    const xR = cx + rx;
    const yT = cy - ry;
    const yB = cy + ry;
    const pinchT = cy - ry * 0.62;
    const pinchB = cy + ry * 0.64;
    const d = [
      `M ${xL.toFixed(1)} ${cy.toFixed(1)}`,
      `C ${xL.toFixed(1)} ${yT.toFixed(1)}, ${(cx - rx * 0.24).toFixed(1)} ${(yT - ry * 0.08).toFixed(1)}, ${cx.toFixed(1)} ${pinchT.toFixed(1)}`,
      `C ${(cx + rx * 0.24).toFixed(1)} ${(yT - ry * 0.08).toFixed(1)}, ${xR.toFixed(1)} ${yT.toFixed(1)}, ${xR.toFixed(1)} ${cy.toFixed(1)}`,
      `C ${xR.toFixed(1)} ${yB.toFixed(1)}, ${(cx + rx * 0.24).toFixed(1)} ${(yB + ry * 0.08).toFixed(1)}, ${cx.toFixed(1)} ${pinchB.toFixed(1)}`,
      `C ${(cx - rx * 0.24).toFixed(1)} ${(yB + ry * 0.08).toFixed(1)}, ${xL.toFixed(1)} ${yB.toFixed(1)}, ${xL.toFixed(1)} ${cy.toFixed(1)} Z`
    ].join(' ');
    targetArr.push(
      `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${filterAttr}/>`,
      `<path d="M ${(xL + rx * 0.22).toFixed(1)} ${(cy - ry * 0.48).toFixed(1)} Q ${(cx - rx * 0.42).toFixed(1)} ${(yT + ry * 0.14).toFixed(1)} ${(cx - rx * 0.10).toFixed(1)} ${(pinchT + ry * 0.12).toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.38" pointer-events="none"/>`
    );
  } else {
    targetArr.push(
      `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${filterAttr}/>`,
      `<path d="M ${(cx - rx * 0.56).toFixed(1)} ${(cy - ry * 0.34).toFixed(1)} Q ${(cx - rx * 0.18).toFixed(1)} ${(cy - ry * 0.72).toFixed(1)} ${(cx + rx * 0.22).toFixed(1)} ${(cy - ry * 0.52).toFixed(1)}" fill="none" stroke="#ffffff" stroke-width="2.0" stroke-linecap="round" opacity="0.38" pointer-events="none"/>`
    );
  }
  if (label) {
    targetArr.push(
      `<text x="${cx.toFixed(1)}" y="${(sublabel ? cy - 2 : cy + fontSize * 0.34).toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="800" font-family="var(--font-mono)" fill="${ink}">${label}</text>`
    );
  }
  if (sublabel) {
    targetArr.push(
      `<text x="${cx.toFixed(1)}" y="${(cy + fontSize + 1.5).toFixed(1)}" text-anchor="middle" font-size="${Math.max(6.2, fontSize - 1.4).toFixed(1)}" font-family="var(--font-mono)" fill="${ink}" opacity="0.86">${sublabel}</text>`
    );
  }
  if (opacity < 0.99) targetArr.push(`</g>`);
}

/**
 * Emite cromátide 3D com gradiente cilíndrico, clipPath para bandas G reais, centrômero e brilho especular.
 */
export function emit3dChromatid(targetArr, {
  x = 3,
  y = 2,
  width = 10,
  height = 40,
  pRatio = 0.34,
  bodyFill = 'var(--surface)',
  accent = 'var(--accent)',
  bandFill = 'var(--tpl-top)',
  bandsP = [],
  bandsQ = [],
  clipId = 'chr-clip',
  isDeletedP = false,
  isRobFusion = false,
  isTranslocated = false,
  translocMode = ''
} = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height) || height <= 6) return;
  const effRatio = isRobFusion ? 0.38 : Math.max(0.14, Math.min(0.55, Number(pRatio) || 0.34));
  const centroY = y + Math.round(height * effRatio);
  const pTop = isDeletedP ? y + Math.round((centroY - y) * 0.58) : y;
  const pH = Math.max(4, centroY - pTop - 1.5);
  const qTop = centroY + 1.5;
  const qH = Math.max(8, y + height - qTop);
  const rArm = Math.min(4.2, width / 2);
  const cx = x + width / 2;
  const safeClip = String(clipId || 'chr').replace(/[^a-zA-Z0-9_-]/g, '');

  targetArr.push(
    `<defs><clipPath id="${safeClip}-p"><rect x="${x.toFixed(1)}" y="${pTop.toFixed(1)}" width="${width.toFixed(1)}" height="${pH.toFixed(1)}" rx="${rArm.toFixed(1)}"/></clipPath>`,
    `<clipPath id="${safeClip}-q"><rect x="${x.toFixed(1)}" y="${qTop.toFixed(1)}" width="${width.toFixed(1)}" height="${qH.toFixed(1)}" rx="${rArm.toFixed(1)}"/></clipPath></defs>`
  );

  // Braço curto p
  const pBodyFill = isRobFusion
    ? 'color-mix(in srgb, var(--base-u) 36%, var(--karyo-body-hi))'
    : bodyFill;
  const pBandFill = isRobFusion
    ? 'color-mix(in srgb, var(--base-u) 48%, var(--karyo-band-dark))'
    : bandFill;
  targetArr.push(
    `<rect x="${x.toFixed(1)}" y="${pTop.toFixed(1)}" width="${width.toFixed(1)}" height="${pH.toFixed(1)}" rx="${rArm.toFixed(1)}" fill="${pBodyFill}" stroke="${isRobFusion ? 'var(--base-u)' : accent}" stroke-width="1.35"/>`
  );
  if (isDeletedP) {
    targetArr.push(
      `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${Math.max(4, pTop - y).toFixed(1)}" rx="3" fill="none" stroke="var(--danger)" stroke-width="1.2" stroke-dasharray="2 2"/>`
    );
  }
  if (pH >= 6 && Array.isArray(bandsP) && bandsP.length) {
    targetArr.push(`<g clip-path="url(#${safeClip}-p)">`);
    bandsP.forEach(([frac, hFrac, op]) => {
      targetArr.push(
        `<rect x="${x.toFixed(1)}" y="${(pTop + pH * frac).toFixed(1)}" width="${width.toFixed(1)}" height="${Math.max(1.8, pH * hFrac).toFixed(1)}" fill="${pBandFill}" opacity="${op}"/>`
      );
    });
    targetArr.push(`</g>`);
  }

  // Constrição centromérica com relevo
  targetArr.push(
    `<ellipse cx="${cx.toFixed(1)}" cy="${centroY.toFixed(1)}" rx="${(width * 0.34).toFixed(1)}" ry="1.9" fill="${accent}"/>`
  );

  // Braço longo q
  targetArr.push(
    `<rect x="${x.toFixed(1)}" y="${qTop.toFixed(1)}" width="${width.toFixed(1)}" height="${qH.toFixed(1)}" rx="${rArm.toFixed(1)}" fill="${bodyFill}" stroke="${accent}" stroke-width="1.35"/>`
  );
  if (Array.isArray(bandsQ) && bandsQ.length) {
    targetArr.push(`<g clip-path="url(#${safeClip}-q)">`);
    bandsQ.forEach(([frac, hFrac, op]) => {
      const by = qTop + qH * frac;
      const bh = Math.max(2, qH * hFrac);
      if (by + bh <= qTop + qH) {
        targetArr.push(
          `<rect x="${x.toFixed(1)}" y="${by.toFixed(1)}" width="${width.toFixed(1)}" height="${bh.toFixed(1)}" fill="${bandFill}" opacity="${op}"/>`
        );
      }
    });
    if (isTranslocated && !isRobFusion) {
      const tipH = Math.max(5, Math.round(qH * (translocMode === 'longer' ? 0.36 : 0.28)));
      targetArr.push(
        `<rect x="${x.toFixed(1)}" y="${(qTop + qH - tipH).toFixed(1)}" width="${width.toFixed(1)}" height="${tipH}" fill="var(--base-u)" stroke="var(--danger)" stroke-width="1.1" opacity="0.86"/>`
      );
    }
    targetArr.push(`</g>`);
  }

  // Filete especular cilíndrico 3D (iluminação 32%, atenuado no modo escuro)
  const specX = x + width * 0.28;
  if (pH >= 6) {
    targetArr.push(`<line x1="${specX.toFixed(1)}" y1="${(pTop + 2).toFixed(1)}" x2="${specX.toFixed(1)}" y2="${(pTop + pH - 2).toFixed(1)}" stroke="var(--ink-on-dark)" stroke-width="1.15" opacity="var(--karyo-spec-op, 0.30)" stroke-linecap="round" pointer-events="none"/>`);
  }
  targetArr.push(`<line x1="${specX.toFixed(1)}" y1="${(qTop + 2.5).toFixed(1)}" x2="${specX.toFixed(1)}" y2="${(qTop + qH - 2.5).toFixed(1)}" stroke="var(--ink-on-dark)" stroke-width="1.2" opacity="var(--karyo-spec-op, 0.30)" stroke-linecap="round" pointer-events="none"/>`);
}

/**
 * Física cinematográfica de entrada/saída pelas bordas do quadro (cubic ease-out entrada, cubic ease-in saída).
 * Em repouso (enterT = 1, exitT = 0), retorna deslocamento zero (dx = 0, dy = 0, op = 1) preservando layout exato.
 */
export function edgeSlideTransform({
  enterT = 1,
  exitT = 0,
  fromX = 0,
  fromY = 0,
  toX = 0,
  toY = 0,
  minOp = 0
} = {}) {
  const eIn = Math.max(0, Math.min(1, Number.isFinite(enterT) ? enterT : 1));
  const eOut = Math.max(0, Math.min(1, Number.isFinite(exitT) ? exitT : 0));
  const lo = Math.max(0, Math.min(1, Number.isFinite(minOp) ? minOp : 0));
  const inRem = Math.pow(1 - eIn, 3);
  const outProg = Math.pow(eOut, 3);
  const dx = (Number.isFinite(fromX) ? fromX : 0) * inRem + (Number.isFinite(toX) ? toX : 0) * outProg;
  const dy = (Number.isFinite(fromY) ? fromY : 0) * inRem + (Number.isFinite(toY) ? toY : 0) * outProg;
  const op = Math.max(lo, Math.min(1, eIn * (1 - eOut)));
  return {
    dx,
    dy,
    op,
    transform: `translate(${dx.toFixed(1)}, ${dy.toFixed(1)})`,
    opacity: op.toFixed(2)
  };
}
