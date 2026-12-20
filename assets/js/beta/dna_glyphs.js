/**
 * assets/js/beta/dna_glyphs.js
 * Primitivas SVG puras (zero dependência de DOM) compartilhadas entre
 * Replicação Semiconservativa e Transcrição & Splicing para garantir
 * gramática visual homogênea do B-DNA 3D e das bases chave-fechadura.
 */

import { smoothstep } from './core/dom_utils.js';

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
 * Emite fita B-DNA 3D em 4 bandas de profundidade com halo de cruzamento e brilho especular.
 */
export function emitHelixRibbon(pts, isTop, color, backArr, haloArr, frontArr, opts = {}) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  const widths = opts.widths || [3.8, 4.4, 5.2, 5.8];
  const opacities = opts.opacities || [0.52, 0.74, 0.94, 1.0];
  const flatKey = opts.flatKey || 'bubEnv';
  const flatThresh = opts.flatThresh ?? 0.45;
  const haloColor = opts.haloColor || 'var(--bg)';

  let runKey = null;
  let runFront = true;
  let runFlat = false;
  let runBand = 2;
  let runPts = [];

  const flush = () => {
    if (runPts.length < 2) return;
    const d = `M ${runPts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L ')}`;
    const w = widths[runBand];
    const op = opacities[runBand];
    const strokePath = `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
    if (runFront) {
      if (!runFlat) {
        haloArr.push(`<path d="${d}" fill="none" stroke="${haloColor}" stroke-width="${(w + 3.2).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
      frontArr.push(strokePath);
      if (runBand === 3 && !runFlat) {
        frontArr.push(`<path d="${d}" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
    } else {
      backArr.push(`<path d="${d}" fill="none" stroke="var(--svg-ink-shadow)" stroke-width="${(w + 1.1).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`);
      backArr.push(strokePath);
    }
    runPts = [];
  };

  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k];
    const b = pts[k + 1];
    const y1 = isTop ? a.yTop : a.yBot;
    const y2 = isTop ? b.yTop : b.yBot;
    const isFlat = (a[flatKey] || 0) > flatThresh && (b[flatKey] || 0) > flatThresh;
    const dMid = isTop ? (a.dTop + b.dTop) * 0.5 : (a.dBot + b.dBot) * 0.5;
    const isFront = isFlat || dMid >= 0;
    const band = isFlat ? 2 : (dMid < -0.45 ? 0 : (dMid < 0 ? 1 : (dMid < 0.48 ? 2 : 3)));
    const key = `${isFront ? 1 : 0}|${isFlat ? 1 : 0}|${band}`;
    if (!runPts.length) {
      runKey = key;
      runFront = isFront;
      runFlat = isFlat;
      runBand = band;
      runPts = [[a.x, y1], [b.x, y2]];
    } else if (key === runKey) {
      runPts.push([b.x, y2]);
    } else {
      flush();
      runKey = key;
      runFront = isFront;
      runFlat = isFlat;
      runBand = band;
      runPts = [[a.x, y1], [b.x, y2]];
    }
  }
  flush();
}
