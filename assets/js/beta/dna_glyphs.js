/**
 * assets/js/beta/dna_glyphs.js
 * Primitivas SVG puras (zero dependência de DOM) compartilhadas entre
 * Replicação Semiconservativa e Transcrição & Splicing para garantir
 * gramática visual homogênea do B-DNA 3D e das bases chave-fechadura.
 */

import { smoothstep } from './core/dom_utils.js';
import { edgeSlideTransform } from './svg_3d_defs.js';

export const GROOVE_OFFSET = 2.38; // ~136° (assimetria sulco maior / sulco menor do B-DNA real)

export const BASE_COLORS = {
  A: 'var(--base-a)',
  T: 'var(--base-t)',
  C: 'var(--base-c)',
  G: 'var(--base-g)',
  U: 'var(--base-u)'
};

export { smoothstep };

/**
 * Constrói o contorno complementar chave-fechadura ancorado diretamente
 * na curva da fita fosfodiéster [yL, yC, yR] com bases estritamente verticais (0°).
 */
export function buildContouredBasePath(x, span, yTip, relief, hw, sgn, base) {
  const xL = (x - hw).toFixed(1);
  const xR = (x + hw).toFixed(1);
  const xM = x.toFixed(1);
  const clampSide = (ySide, yBound) => (sgn > 0 ? Math.min(ySide, yBound) : Math.max(ySide, yBound));
  const yTipM = yTip;
  const hCenter = Math.abs(yTipM - span[1]);
  const maxRootDelta = Math.min(4.0, Math.max(1.4, hCenter * 0.25));
  const minClearance = Math.min(2.2, hCenter * 0.35);
  // Clamp bilateral simétrico em [yL, yR] com folga mínima contra colapso em rampas íngremes
  const clampRoot = (ySide, yBound) => {
    const safeBound = yBound - sgn * minClearance;
    const bounded = Math.max(span[1] - maxRootDelta, Math.min(span[1] + maxRootDelta, ySide));
    return clampSide(bounded, safeBound);
  };
  const yShoulder = clampSide(yTip - sgn * relief, yTipM);
  const isNotch = base === 'G' || base === 'T' || base === 'U';
  const rL = clampRoot(span[0], isNotch ? yTipM : yShoulder).toFixed(1);
  const rC = clampSide(span[1], yTipM - sgn * 1.5).toFixed(1);
  const rR = clampRoot(span[2], isNotch ? yTipM : yShoulder).toFixed(1);
  const tipStr = yTipM.toFixed(1);
  const shStr = yShoulder.toFixed(1);

  if (base === 'C') {
    return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${shStr} L ${xM} ${tipStr} L ${xL} ${shStr} Z`;
  }
  if (base === 'G') {
    const yV = (yTipM - sgn * relief).toFixed(1);
    return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${tipStr} L ${xM} ${yV} L ${xL} ${tipStr} Z`;
  }
  if (base === 'A') {
    const yQ = (yTipM + sgn * relief * 0.68).toFixed(1);
    return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${shStr} Q ${xM} ${yQ} ${xL} ${shStr} Z`;
  }
  // T / U (cálice côncavo complementar ao domo convexo de A)
  const yQ = (yTipM - sgn * relief * 1.75).toFixed(1);
  return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${tipStr} Q ${xM} ${yQ} ${xL} ${tipStr} Z`;
}

/**
 * Contorno local simétrico com raiz em vBase = 0 (encaixada sob o traço da fita),
 * usado EXCLUSIVAMENTE em segmentos curvos desemparelhados de fita simples
 * (rampa aberta da forquilha na Replicação e cauda emergente ssRNA na Transcrição).
 */
export function buildLocalBasePath(hLen, relief, hw, sgn, base) {
  const xL = (-hw).toFixed(1);
  const xR = hw.toFixed(1);
  const vBase = '0.0';
  const vTip = (sgn * hLen).toFixed(1);
  const vSh = (sgn * Math.max(3.0, hLen - relief)).toFixed(1);
  if (base === 'C') {
    return `M ${xL} ${vBase} L ${xR} ${vBase} L ${xR} ${vSh} L 0 ${vTip} L ${xL} ${vSh} Z`;
  }
  if (base === 'G') {
    return `M ${xL} ${vBase} L ${xR} ${vBase} L ${xR} ${vTip} L 0 ${vSh} L ${xL} ${vTip} Z`;
  }
  if (base === 'A') {
    const vQ = (sgn * (hLen + relief * 0.68)).toFixed(1);
    return `M ${xL} ${vBase} L ${xR} ${vBase} L ${xR} ${vSh} Q 0 ${vQ} ${xL} ${vSh} Z`;
  }
  const vQ = (sgn * Math.max(2.4, hLen - relief * 1.75)).toFixed(1);
  return `M ${xL} ${vBase} L ${xR} ${vBase} L ${xR} ${vTip} Q 0 ${vQ} ${xL} ${vTip} Z`;
}

/**
 * Cor de contraste adaptativa para letras sobre bases nitrogenadas (Light/Dark WCAG).
 */
export function baseInk(base) {
  const b = String(base || 'a').toLowerCase();
  return `var(--on-base-${b === 'u' ? 'u' : (b === 't' ? 't' : (b === 'c' ? 'c' : (b === 'g' ? 'g' : 'a')))}, #fff)`;
}

/**
 * Emite uma base vertical ancorada no contorno fosfodiéster [yL, yC, yR].
 */
export function emitContouredBase(targetArr, {
  x, span, yTip, relief, hw, sgn, base, col,
  isPrimerHighlight = false, opacity = 1, fontSize = 7.4
}) {
  const hCenter = (yTip - span[1]) * sgn;
  if (hCenter < 3.0 || opacity <= 0.02) return;
  const stroke = isPrimerHighlight
    ? ' stroke="var(--surface)" stroke-width="1.4" stroke-linejoin="round"'
    : ' stroke="var(--svg-ink-shadow)" stroke-width="0.7" stroke-linejoin="round"';
  targetArr.push(
    `<path d="${buildContouredBasePath(x, span, yTip, relief, hw, sgn, base)}" fill="${col}"${stroke} opacity="${opacity.toFixed(2)}"/>`
  );
  const fontFade = smoothstep(6.8, 10.8, hCenter) * opacity;
  if (fontFade > 0.08) {
    const textFrac = (base === 'G' || base === 'T' || base === 'U') ? 0.40 : 0.50;
    const textY = span[1] + (yTip - span[1]) * textFrac + fontSize * 0.34;
    targetArr.push(
      `<text x="${x.toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(base)}" opacity="${fontFade.toFixed(2)}">${base}</text>`
    );
  }
}

/**
 * Emite base de fita simples rotacionada perpendicularmente à curvatura local,
 * mantendo a letra sempre a 0° no plano do leitor.
 */
export function emitLocalRotatedBase(targetArr, {
  x, yAttach, angleDeg, hLen, relief, hw, sgn, base, col,
  isPrimerHighlight = false, opacity = 1, fontSize = 7.4, maxAngle = 34
}) {
  if (hLen < 3.0 || opacity <= 0.02) return;
  const clampedAng = Math.max(-maxAngle, Math.min(maxAngle, angleDeg));
  const stroke = isPrimerHighlight
    ? ' stroke="var(--surface)" stroke-width="1.4" stroke-linejoin="round"'
    : ' stroke="var(--svg-ink-shadow)" stroke-width="0.7" stroke-linejoin="round"';
  targetArr.push(
    `<path transform="translate(${x.toFixed(1)}, ${yAttach.toFixed(1)}) rotate(${clampedAng.toFixed(1)})" d="${buildLocalBasePath(hLen, relief, hw, sgn, base)}" fill="${col}"${stroke} opacity="${opacity.toFixed(2)}"/>`
  );
  const fontFade = smoothstep(6.8, 10.8, hLen) * opacity;
  if (fontFade > 0.08) {
    const textFrac = (base === 'G' || base === 'T' || base === 'U') ? 0.40 : 0.50;
    const rad = (clampedAng * Math.PI) / 180;
    const nx = -sgn * Math.sin(rad);
    const ny = sgn * Math.cos(rad);
    const tx = x + nx * (hLen * textFrac);
    const ty = yAttach + ny * (hLen * textFrac) + fontSize * 0.34;
    targetArr.push(
      `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(base)}" opacity="${fontFade.toFixed(2)}">${base}</text>`
    );
  }
}

/**
 * Emite os pontos de pontes de hidrogênio (2 em A=T/U, 3 em G≡C).
 */
export function emitHBondDots(targetArr, {
  x, yCenter, hbCount, opacity, radius = 1.25, spacing = 3.3
}) {
  if (opacity <= 0.04 || hbCount <= 0) return;
  const opStr = opacity.toFixed(2);
  for (let d = 0; d < hbCount; d++) {
    const dx = x + (d - (hbCount - 1) / 2) * spacing;
    targetArr.push(
      `<circle cx="${dx.toFixed(1)}" cy="${yCenter.toFixed(1)}" r="${radius}" fill="var(--muted)" opacity="${opStr}"/>`
    );
  }
}

/**
 * Emite contas de fosfato ancoradas nas ligações fosfodiéster com profundidade 3D unificada.
 */
export function emitBackbonePhosphates(targetBack, targetFront, {
  x, yTop, yBot, frontTop = true, frontBot = true,
  colTop = 'var(--tpl-top)', colBot = 'var(--tpl-bot)',
  drawTop = true, drawBot = true, r = 2.8, strokeWidth = 1.55
}) {
  const xStr = x.toFixed(1);
  if (drawTop && Number.isFinite(yTop)) {
    (frontTop ? targetFront : targetBack).push(
      `<circle cx="${xStr}" cy="${yTop.toFixed(1)}" r="${r}" fill="var(--surface)" stroke="${colTop}" stroke-width="${strokeWidth}" opacity="${frontTop ? '1' : '0.68'}"/>`
    );
  }
  if (drawBot && Number.isFinite(yBot)) {
    (frontBot ? targetFront : targetBack).push(
      `<circle cx="${xStr}" cy="${yBot.toFixed(1)}" r="${r}" fill="var(--surface)" stroke="${colBot}" stroke-width="${strokeWidth}" opacity="${frontBot ? '1' : '0.68'}"/>`
    );
  }
}

/**
 * Substrato nucleotídico bioquímico 3-partes compartilhado (Replicação dNTP + Transcrição rNTP):
 * Base chave-fechadura + Pentose (2'-H / 2'-OH) + Trifosfato α-β-γ (var(--supercoil)) -> PPi.
 */
export function emitNucleotideSubstrate(layerArr, {
  tx, ty, base, isRna = false, progress = 0, dirY = 1, standby = false,
  fromX = -48, fromY = null, toX = 115, toY = null
}) {
  const col = BASE_COLORS[isRna ? 'U' : base] || 'var(--strand-lead)';
  const labelStr = `${isRna ? 'r' : 'd'}${base}TP`;
  const sugarFill = isRna ? 'color-mix(in srgb, var(--supercoil) 26%, var(--surface))' : 'var(--surface)';
  const sugarStroke = isRna ? 'var(--base-u)' : col;
  const focusKind = isRna ? 'primer' : 'dntp';

  if (standby) {
    const sx = tx - 2;
    const sy = ty + dirY * 42;
    const pentY = sy + dirY * 14;
    const tpY = sy + dirY * 24.5;
    layerArr.push(
      `<g data-focus="${focusKind}" opacity="0.95" pointer-events="none">`,
      `<path d="M ${sx.toFixed(1)} ${(sy - dirY * 4).toFixed(1)} Q ${(sx + 6).toFixed(1)} ${(sy - dirY * 20).toFixed(1)}, ${tx.toFixed(1)} ${(ty + dirY * 4).toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="3.2 2.4" opacity="0.72"/>`,
      `<path d="${buildLocalBasePath(13.5, 3.8, 7.6, -dirY, base)}" transform="translate(${sx.toFixed(1)}, ${sy.toFixed(1)})" fill="${col}" stroke="var(--surface)" stroke-width="1.5" stroke-linejoin="round"/>`,
      `<text x="${sx.toFixed(1)}" y="${(sy - dirY * 5.2 + 2.6).toFixed(1)}" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(isRna ? 'U' : base)}">${base}</text>`,
      `<polygon points="${(sx - 6.5).toFixed(1)},${(pentY - 3).toFixed(1)} ${sx.toFixed(1)},${(pentY - 6.5).toFixed(1)} ${(sx + 6.5).toFixed(1)},${(pentY - 3).toFixed(1)} ${(sx + 4.5).toFixed(1)},${(pentY + 4.5).toFixed(1)} ${(sx - 4.5).toFixed(1)},${(pentY + 4.5).toFixed(1)}" fill="${sugarFill}" stroke="${sugarStroke}" stroke-width="1.4"/>`,
      `<line x1="${(sx - 6).toFixed(1)}" y1="${tpY.toFixed(1)}" x2="${(sx + 6).toFixed(1)}" y2="${tpY.toFixed(1)}" stroke="var(--supercoil)" stroke-width="1.5"/>`,
      `<circle cx="${(sx - 6).toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.7" fill="${col}" stroke="var(--surface)" stroke-width="0.9"/>`,
      `<circle cx="${sx.toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.7" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.9"/>`,
      `<circle cx="${(sx + 6).toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.7" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.9"/>`,
      `<rect x="${(sx + 10).toFixed(1)}" y="${(sy - 6.5).toFixed(1)}" width="38" height="14" rx="7" fill="var(--surface)" stroke="${col}" stroke-width="1.15"/>`,
      `<text x="${(sx + 29).toFixed(1)}" y="${(sy + 3.0).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${labelStr}</text>`,
      `</g>`
    );
    return;
  }

  if (progress <= 0.02) return;

  if (progress < 0.72) {
    const t = smoothstep(0.02, 0.56, progress);
    const subSlide = edgeSlideTransform({
      enterT: t,
      exitT: progress > 0.56 ? smoothstep(0.56, 0.72, progress) : 0,
      fromX,
      fromY: fromY ?? (dirY * 110)
    });
    const sx = tx + subSlide.dx;
    const sy = ty + subSlide.dy;
    const pentY = sy + dirY * 14;
    const tpY = sy + dirY * 24.5;
    const farFromTarget = Math.hypot(sx - tx, sy - ty) > 16;
    layerArr.push(
      `<g data-focus="${focusKind}" opacity="${(0.98 * subSlide.op).toFixed(2)}" pointer-events="none">`,
      `<path d="M ${sx.toFixed(1)} ${(sy - dirY * 4).toFixed(1)} Q ${(sx + 8).toFixed(1)} ${((sy + ty) * 0.5).toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}" fill="none" stroke="${col}" stroke-width="2.0" stroke-dasharray="3.5 2.5" opacity="0.72"/>`,
      `<path d="${buildLocalBasePath(13.5, 3.8, 7.6, -dirY, base)}" transform="translate(${sx.toFixed(1)}, ${sy.toFixed(1)})" fill="${col}" stroke="var(--surface)" stroke-width="1.5" stroke-linejoin="round"/>`,
      farFromTarget ? `<text x="${sx.toFixed(1)}" y="${(sy - dirY * 5.2 + 2.6).toFixed(1)}" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(isRna ? 'U' : base)}">${base}</text>` : '',
      `<polygon points="${(sx - 6.5).toFixed(1)},${(pentY - 3).toFixed(1)} ${sx.toFixed(1)},${(pentY - 6.5).toFixed(1)} ${(sx + 6.5).toFixed(1)},${(pentY - 3).toFixed(1)} ${(sx + 4.5).toFixed(1)},${(pentY + 4.5).toFixed(1)} ${(sx - 4.5).toFixed(1)},${(pentY + 4.5).toFixed(1)}" fill="${sugarFill}" stroke="${sugarStroke}" stroke-width="1.4"/>`,
      `<line x1="${(sx - 6).toFixed(1)}" y1="${tpY.toFixed(1)}" x2="${(sx + 6).toFixed(1)}" y2="${tpY.toFixed(1)}" stroke="var(--supercoil)" stroke-width="1.5"/>`,
      `<circle cx="${(sx - 6).toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.6" fill="${col}" stroke="var(--surface)" stroke-width="0.9"/>`,
      `<circle cx="${sx.toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.6" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.9"/>`,
      `<circle cx="${(sx + 6).toFixed(1)}" cy="${tpY.toFixed(1)}" r="2.6" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.9"/>`,
      farFromTarget ? `<rect x="${(sx + 10).toFixed(1)}" y="${(sy - 6.8).toFixed(1)}" width="38" height="14" rx="7" fill="var(--surface)" stroke="${col}" stroke-width="1.15"/><text x="${(sx + 29).toFixed(1)}" y="${(sy + 2.8).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">${labelStr}</text>` : '',
      `</g>`
    );
  }

  if (progress >= 0.48 && progress <= 0.78) {
    const f = Math.sin(Math.PI * smoothstep(0.48, 0.78, progress));
    layerArr.push(
      `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="${(7 + 10 * (1 - f)).toFixed(1)}" fill="none" stroke="var(--supercoil)" stroke-width="2.1" opacity="${(0.75 * f).toFixed(2)}"/>`
    );
  }

  if (progress >= 0.56) {
    const ppiSlide = edgeSlideTransform({
      enterT: smoothstep(0.56, 0.68, progress),
      exitT: smoothstep(0.72, 0.99, progress),
      toX,
      toY: toY ?? (dirY * 65),
      minOp: 0.12
    });
    const px = tx + 42 + ppiSlide.dx;
    const py = ty + dirY * 14 + ppiSlide.dy;
    layerArr.push(
      `<g data-focus="dntp" opacity="${ppiSlide.opacity}" pointer-events="none">`,
      `<rect x="${(px - 8).toFixed(1)}" y="${(py - 6.5).toFixed(1)}" width="34" height="13" rx="6.5" fill="var(--supercoil-soft)" stroke="var(--supercoil)" stroke-width="1"/>`,
      `<circle cx="${(px - 2.6).toFixed(1)}" cy="${py.toFixed(1)}" r="2.7" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<circle cx="${(px + 2.6).toFixed(1)}" cy="${py.toFixed(1)}" r="2.7" fill="var(--supercoil)" stroke="var(--surface)" stroke-width="0.8"/>`,
      `<text x="${(px + 15.5).toFixed(1)}" y="${(py + 2.6).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--supercoil)">PPi</text>`,
      `</g>`
    );
  }
}

/**
 * Emite fita B-DNA 3D em 4 bandas de profundidade com halo de cruzamento e brilho especular unificado.
 */
export function emitHelixRibbon(pts, isTop, color, backArr, haloArr, frontArr, opts = {}) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  const widths = opts.widths || [4.0, 4.7, 5.4, 6.1];
  const opacities = opts.opacities || [0.48, 0.70, 0.94, 1.0];
  const flatKey = opts.flatKey || 'bubEnv';
  const flatThresh = opts.flatThresh ?? 0.45;
  const haloColor = opts.haloColor || 'var(--bg)';
  const getY = opts.getY || ((p) => (isTop ? p.yTop : p.yBot));
  const getDepth = opts.getDepth || ((p) => (isTop ? p.dTop : p.dBot));
  const isFlatFn = opts.isFlatFn || ((a, b) => (a[flatKey] || 0) > flatThresh && (b[flatKey] || 0) > flatThresh);
  const fAttr = opts.focusTag ? ` data-focus="${opts.focusTag}"` : '';

  let runKey = null;
  let runFront = true;
  let runFlat = false;
  let runBand = 2;
  let runCol = '';
  let runPts = [];

  const flush = () => {
    if (runPts.length < 2) return;
    const d = `M ${runPts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')}`;
    const w = widths[runBand];
    const op = opacities[runBand];
    const strokePath = `<path${fAttr} d="${d}" fill="none" stroke="${runCol}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
    if (runFront) {
      if (!runFlat) {
        haloArr.push(`<path d="${d}" fill="none" stroke="${haloColor}" stroke-width="${(w + 4.3).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
      frontArr.push(strokePath);
      if (runBand === 3 && !runFlat) {
        frontArr.push(`<path${fAttr} d="${d}" fill="none" stroke="var(--ink-on-dark)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.40"/>`);
      }
    } else {
      backArr.push(`<path${fAttr} d="${d}" fill="none" stroke="var(--svg-ink-shadow)" stroke-width="${(w + 1.2).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`);
      backArr.push(strokePath);
    }
    runPts = [];
  };

  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k];
    const b = pts[k + 1];
    const y1 = getY(a);
    const y2 = getY(b);
    const isFlat = isFlatFn(a, b);
    const dMid = (getDepth(a) + getDepth(b)) * 0.5;
    const isFront = isFlat || dMid >= 0;
    const band = isFlat ? 2 : (dMid < -0.45 ? 0 : (dMid < 0 ? 1 : (dMid < 0.48 ? 2 : 3)));
    const col = typeof color === 'function' ? color(a, b) : color;
    const key = `${isFront ? 1 : 0}|${isFlat ? 1 : 0}|${band}|${col}`;
    if (!runPts.length) {
      runKey = key;
      runFront = isFront;
      runFlat = isFlat;
      runBand = band;
      runCol = col;
      runPts = [[a.x, y1], [b.x, y2]];
    } else if (key === runKey) {
      runPts.push([b.x, y2]);
    } else {
      flush();
      runKey = key;
      runFront = isFront;
      runFlat = isFlat;
      runBand = band;
      runCol = col;
      runPts = [[a.x, y1], [b.x, y2]];
    }
  }
  flush();
}
