/**
 * assets/js/beta/replication_primitives.js
 * Modelos de organismos (Procarioto/Eucarioto) e primitivas geométricas SVG para a Forquilha de Replicação 3D.
 */

import { sampleRibbonAt } from './replication_engine.js';
import {
  BASE_COLORS,
  smoothstep,
  baseInk,
  buildLocalBasePath,
  emitContouredBase,
  emitLocalRotatedBase,
  emitHBondDots
} from './dna_glyphs.js';
import { edgeSlideTransform } from './svg_3d_defs.js';

export const REPL_ORG_MODELS = {
    prok: {
      key: 'prok',
      label: 'Procarioto (E. coli)',
      okazakiLen: 4,
      kicker: 'DnaA · DNA Girase (Topo II) · DnaB Helicase · SSB · DnaG Primase · Pol III & I · Ligase',
      initLabel: 'DnaA',
      initDesc: 'Proteínas iniciadoras DnaA reconhecem oriC e recrutam DnaB',
      hel: 'DnaB',
      helFull: 'Helicase DnaB (transloca 5\'→3\' no molde tardio)',
      helLeg: 'Helicase DnaB',
      topo: 'GIR',
      topoFull: 'DNA Girase (Topoisomerase II)',
      topoLeg: 'DNA Girase (Topo II)',
      ssb: 'SSB',
      ssbFull: 'Tetrâmero SSB (estabiliza ssDNA parental)',
      ssbLeg: 'SSB (ssDNA)',
      primase: 'DnaG',
      primaseLeg: 'Primer RNA (DnaG)',
      polLead: 'Pol III ▶',
      polLeadLeg: 'Fita Líder (Pol III ▶)',
      polLag: '◀ Pol III',
      polLagLeg: 'Okazaki (◀ Pol III)',
      primerFix: 'Pol I',
      primerFixFull: 'DNA Pol I (remove RNA 5\'→3\' e preenche DNA)',
      ligase: 'Ligase',
      ligLeg: 'Pol I + Ligase',
      subLag: 'Okazaki 4 nt · DnaG · Pol I/III',
      subFork: 'DnaB (sup.) · Girase · SSB',
      subLead: 'Pol III Contínua',
      focusNotes: {
        tpl: 'Moldes parentais: ligações fosfodiéster contínuas em dupla-hélice (nunca clivadas pela Helicase).',
        hel: 'Helicase DnaB (anel hexamérico): transloca 5\'→3\' no molde superior rompendo pontes H.',
        coil: 'Superenrolamento positivo (+): a abertura gera torção e cruzamentos apertados das próprias fitas parentais antes da Girase.',
        topo: 'DNA Girase (Topo II): braçadeira dupla que cliva e relaxa a torção positiva à frente da forquilha.',
        ssb: 'Proteínas SSB: ligam-se diretamente à fita molde simples superior exposta, impedindo reanelamento.',
        lead: 'Fita Líder: inicia com primer RNA 5\' e segue contínua no sentido 5\'→3\' pela DNA Pol III.',
        primer: 'Primer RNA (DnaG): fornece extremidade 3\'-OH livre para início das DNA polimerases.',
        lag: 'Fragmentos de Okazaki: blocos descontínuos sintetizados em 5\'→3\' (sentido oposto ao avanço da forquilha).',
        lig: 'Maturação: DNA Pol I troca o primer RNA por DNA e DNA Ligase sela covalentemente o fosfodiéster.',
        dntp: 'Substratos dNTP (desoxirribonucleotídeos trifosfato): o ataque nucleofílico 3\'-OH ao fosfato α libera pirofosfato (PPi), cuja hidrólise torna a síntese 5\'→3\' termodinamicamente irreversível.'
      }
    },
    euk: {
      key: 'euk',
      label: 'Eucarioto (Homo sapiens)',
      okazakiLen: 3,
      kicker: 'ORC · Topo\u00A0I/II · CMG · RPA · Pol\u00A0α · Pol\u00A0ε/δ · FEN1 · Ligase\u00A0I',
      initLabel: 'ORC',
      initHel: 'MCM',
      initDesc: 'Complexo ORC/Cdc6/Cdt1 recruta duplo-hexâmero MCM para origem eucariótica',
      hel: 'CMG',
      helFull: 'Helicase CMG (Cdc45-MCM-GINS, transloca 3\'→5\' no molde líder)',
      helLeg: 'Helicase CMG',
      topo: 'TOPO',
      topoFull: 'Topoisomerase I/II',
      topoLeg: 'Topoisomerase I/II',
      ssb: 'RPA',
      ssbFull: 'Heterotrímero RPA (estabiliza ssDNA parental)',
      ssbLeg: 'RPA (ssDNA)',
      primase: 'Pol α',
      primaseLeg: 'Primer RNA (Pol α)',
      polLead: 'Pol ε ▶',
      polLeadLeg: 'Fita Líder (Pol ε ▶)',
      polLag: '◀ Pol δ',
      polLagLeg: 'Okazaki (◀ Pol δ)',
      primerFix: 'Pol δ / RNase H2 · FEN1',
      primerFixFull: 'RNase H2 + FEN1 clivam o RNA iniciador/flap e Pol δ preenche com DNA',
      ligase: 'Ligase I',
      ligLeg: 'Pol δ/FEN1 + Ligase I',
      subLag: 'Okazaki 3 nt · Pol α · δ/FEN1',
      subFork: 'CMG (inf.) · Topo I/II · RPA',
      subLead: 'Pol ε Contínua',
      focusNotes: {
        tpl: 'Moldes parentais: esqueletos fosfodiéster contínuos preservados enquanto pontes H são separadas.',
        hel: 'Helicase CMG: acopla-se ao molde líder (3\'→5\') abrindo a dupla-hélice eucariótica.',
        coil: 'Superenrolamento positivo (+): cruzamentos helicoidais apertados das fitas parentais antes da Topoisomerase.',
        topo: 'Topoisomerase I/II: alivia a torção positiva e pré-catenanos durante o avanço da forquilha.',
        ssb: 'Complexo RPA: protege a fita molde simples (ssDNA) superior até a entrada da Pol α-Primase.',
        lead: 'Fita Líder: inicia com primer RNA 5\' (Pol α) e estende continuamente pela DNA Pol ε.',
        primer: 'Primer RNA (Pol α-Primase): oligo de RNA inicial exigido por todas as DNA polimerases.',
        lag: 'Fragmentos de Okazaki: blocos curtos (~100–200 nt in vivo; escala 3 nt aqui) sintetizados pela Pol δ.',
        lig: 'Maturação: RNase H2 + FEN1 removem o primer RNA, Pol δ preenche DNA e Ligase I sela o nick fosfodiéster.',
        dntp: 'Substratos dNTP (dATP/dGTP/dCTP/dTTP): incorporados pelas DNA Pol ε/δ na extremidade 3\'-OH com liberação de PPi (2 fosfatos), fornecendo a energia livre da polimerização 5\'→3\'.'
      }
    }
  };

// Calcula ângulo tangente local da fita com guarda contra divisão por zero e clamp seguro
export const computeStrandAngle = (samples, x, key) => {
  if (!samples || samples.length < 2) return 0;
  const xMin = samples[0].x;
  const xMax = samples[samples.length - 1].x;
  const xL = Math.max(xMin, x - 6);
  const xR = Math.min(xMax, x + 6);
  const dx = xR - xL;
  if (dx < 0.05) return 0;
  const sL = sampleRibbonAt(samples, xL);
  const sR = sampleRibbonAt(samples, xR);
  const dy = (sR[key] ?? 0) - (sL[key] ?? 0);
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return 0;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return Math.max(-68, Math.min(68, deg));
};

// Bases nitrogenadas 3D homogêneas: estritamente verticais (0°) no dúplex e rotação suave só em ssDNA aberto
export const drawPairCapsules = (
  target, x, spanTop, spanBot, topB, botB, isPrimerTop, isPrimerBot, isWaitBot,
  hbCount, opacity = 1, opacityBot = null, angleTop = 0, angleBot = 0, depthTop = 1, depthBot = 1
) => {
  const backTarget = target.back || target;
  const frontTarget = target.front || target;
  const opTop = opacity;
  const opBot = opacityBot ?? opacity;
  const topArr = Array.isArray(spanTop) ? spanTop : [spanTop, spanTop, spanTop];
  const botArr = Array.isArray(spanBot) ? spanBot : [spanBot, spanBot, spanBot];
  const yTopC = topArr[1];
  const yBotC = botArr[1];
  const gap = Math.abs(yBotC - yTopC);
  if (gap < 13.5 || Math.max(opTop, opBot) <= 0.02) return;
  const sgn = yBotC >= yTopC ? 1 : -1;
  const splitT = smoothstep(54, 78, gap);
  const crossVis = splitT > 0.15 ? 1 : smoothstep(13.5, 21.0, gap);
  const hw = 8.2 * (0.82 + 0.18 * smoothstep(16, 44, gap));
  const center = (yTopC + yBotC) / 2;
  const hbHalf = Math.min(4.8, Math.max(2.6, gap * 0.16));
  const maxArm = 16.8;
  const pairedArm = Math.min(maxArm, Math.max(0, gap * 0.5 - hbHalf));
  const hTop = isWaitBot ? Math.min(maxArm, gap * 0.40) : (pairedArm * (1 - splitT) + maxArm * splitT);
  const hBot = pairedArm * (1 - splitT) + maxArm * splitT;
  const yTipTop = yTopC + sgn * hTop;
  const yTipBot = yBotC - sgn * hBot;
  const reliefTop = Math.min(4.5, Math.max(1.2, hTop * 0.34));
  const reliefBot = Math.min(4.5, Math.max(1.2, hBot * 0.34));

  const colTop = BASE_COLORS[isPrimerTop ? 'U' : topB] || 'var(--muted)';
  const colBot = BASE_COLORS[isPrimerBot ? 'U' : botB] || 'var(--muted)';

  const topIsBack = splitT < 0.15 && depthTop < -0.15;
  const botIsBack = splitT < 0.15 && depthBot < -0.15;
  const topDest = topIsBack ? backTarget : frontTarget;
  const botDest = botIsBack ? backTarget : frontTarget;
  const topOpFinal = (topIsBack ? opTop * 0.78 : opTop) * crossVis;
  const botOpFinal = (botIsBack ? opBot * 0.78 : opBot) * crossVis;

  // Regra estrita: zero rotação dentro do B-DNA pareado; rotação perpendicular suave já em gap >= 48px
  const openRampT = smoothstep(48, 66, gap);
  const effAngTop = Math.max(-68, Math.min(68, angleTop)) * openRampT;
  const effAngBot = Math.max(-68, Math.min(68, angleBot)) * openRampT;
  if (openRampT > 0.02 && Math.abs(effAngTop) > 1.0) {
    emitLocalRotatedBase(topDest, {
      x, yAttach: yTopC, angleDeg: effAngTop, hLen: hTop, relief: reliefTop,
      hw, sgn, base: topB, col: colTop, isPrimerHighlight: isPrimerTop, opacity: topOpFinal, fontSize: 7.6, maxAngle: 68
    });
  } else {
    emitContouredBase(topDest, {
      x, span: topArr, yTip: yTipTop, relief: reliefTop,
      hw, sgn, base: topB, col: colTop, isPrimerHighlight: isPrimerTop, opacity: topOpFinal, fontSize: 7.6
    });
  }

  if (!isWaitBot && opBot > 0.02) {
    if (openRampT > 0.02 && Math.abs(effAngBot) > 1.0) {
      emitLocalRotatedBase(botDest, {
        x, yAttach: yBotC, angleDeg: effAngBot, hLen: hBot, relief: reliefBot,
        hw, sgn: -sgn, base: botB, col: colBot, isPrimerHighlight: isPrimerBot, opacity: botOpFinal, fontSize: 7.6, maxAngle: 68
      });
    } else {
      emitContouredBase(botDest, {
        x, span: botArr, yTip: yTipBot, relief: reliefBot,
        hw, sgn: -sgn, base: botB, col: colBot, isPrimerHighlight: isPrimerBot, opacity: botOpFinal, fontSize: 7.6
      });
    }

    // Pontes de H: atenuam suavemente nos cruzamentos da hélice e rompem ao abrir a bolha
    const crossFade = smoothstep(20, 28, gap);
    const hbFade = crossFade * (1 - smoothstep(54, 72, gap));
    emitHBondDots(frontTarget, {
      x, yCenter: center, hbCount, opacity: 0.82 * Math.min(opTop, opBot) * hbFade,
      radius: 1.25, spacing: 3.3
    });
  }
};

// Distribuidor anti-colisão horizontal em 2 subfaixas independentes (sem sobreposição vertical)
export const renderCalloutLane = (items, baseY, altOffset, maxWidth = 9999) => {
  const sorted = [...items].sort((a, b) => a.x - b.x);
  const lastX = [-999, -999];
  const out = [];
  for (const it of sorted) {
    const w = Math.max(34, it.text.length * 5.8 + 12);
    const cx = Math.max(w / 2 + 6, Math.min(maxWidth - w / 2 - 6, it.x));
    const pad = w * 0.5 + 10;
    let lane = 0;
    if (cx - lastX[0] < pad) {
      lane = (cx - lastX[1] >= pad || lastX[1] <= lastX[0]) ? 1 : 0;
    }
    const y = baseY + lane * altOffset;
    lastX[lane] = cx + w * 0.5;
    out.push(
      `<g transform="translate(${cx.toFixed(1)}, ${y.toFixed(1)})">`,
      `<rect x="${(-w / 2).toFixed(1)}" y="-6.5" width="${w.toFixed(1)}" height="13" rx="6.5" fill="${it.bg}" stroke="${it.stroke || it.bg}" stroke-width="1"/>`,
      `<text x="0" y="2.6" text-anchor="middle" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="${it.fg || '#fff'}">${it.text}</text>`,
      `</g>`
    );
  }
  return out.join('');
};

// Bloco construtor 3 partes: Base chave-fechadura + Pentose (2'-H dNTP / 2'-OH rNTP) + Trifosfato (α-β-γ) -> PPi
export const drawSubstrateArrive = (layerArr, tx, ty, base, isRna, progress, isTopDuplex, standby = false) => {
  const col = BASE_COLORS[isRna ? 'U' : base] || 'var(--strand-lead)';
  const dirY = isTopDuplex ? 1 : -1;
  const labelStr = `${isRna ? 'r' : 'd'}${base}TP`;

  if (standby) {
    // Preview nítido em espera (standby) quando pausado para que os blocos construtores fiquem sempre visíveis
    const sx = tx - 2;
    const sy = ty + dirY * 42;
    const sugarFill = isRna ? 'color-mix(in srgb, var(--supercoil) 26%, var(--surface))' : 'var(--surface)';
    const sugarStroke = isRna ? 'var(--base-u)' : col;
    const pentY = sy + dirY * 14;
    const tpY = sy + dirY * 24.5;
    layerArr.push(
      `<g data-focus="${isRna ? 'primer' : 'dntp'}" opacity="0.95" pointer-events="none">`,
      `<path d="M ${sx.toFixed(1)} ${(sy - dirY * 4).toFixed(1)} Q ${(sx + 6).toFixed(1)} ${(sy - dirY * 20).toFixed(1)}, ${tx.toFixed(1)} ${(ty + dirY * 4).toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="3.2 2.4" opacity="0.72"/>`,
      `<path d="${buildLocalBasePath(13.5, 3.8, 7.6, -dirY, base)}" transform="translate(${sx.toFixed(1)}, ${sy.toFixed(1)})" fill="${col}" stroke="var(--surface)" stroke-width="1.5" stroke-linejoin="round"/>`,
      `<text x="${sx.toFixed(1)}" y="${(sy - dirY * 5.2 + 2.6).toFixed(1)}" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(isRna ? 'U' : base)}">${base}</text>`,
      // Anel pentose (pentágono 2'-H / 2'-OH)
      `<polygon points="${(sx - 6.5).toFixed(1)},${(pentY - 3).toFixed(1)} ${sx.toFixed(1)},${(pentY - 6.5).toFixed(1)} ${(sx + 6.5).toFixed(1)},${(pentY - 3).toFixed(1)} ${(sx + 4.5).toFixed(1)},${(pentY + 4.5).toFixed(1)} ${(sx - 4.5).toFixed(1)},${(pentY + 4.5).toFixed(1)}" fill="${sugarFill}" stroke="${sugarStroke}" stroke-width="1.4"/>`,
      // Cadeia 5'-trifosfato α-β-γ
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

  // Fase 1 & 2: chegada a partir da borda do palco preservando base keyhole + pentose + trifosfato α-β-γ
  if (progress < 0.72) {
    const t = smoothstep(0.02, 0.56, progress);
    const subSlide = edgeSlideTransform({
      enterT: t,
      exitT: progress > 0.56 ? smoothstep(0.56, 0.72, progress) : 0,
      fromX: -48,
      fromY: dirY * 110
    });
    const sx = tx + subSlide.dx;
    const sy = ty + subSlide.dy;
    const fade = subSlide.op;
    const sugarFill = isRna ? 'color-mix(in srgb, var(--supercoil) 26%, var(--surface))' : 'var(--surface)';
    const sugarStroke = isRna ? 'var(--base-u)' : col;
    const pentY = sy + dirY * 14;
    const tpY = sy + dirY * 24.5;
    const farFromTarget = Math.hypot(sx - tx, sy - ty) > 16;
    layerArr.push(
      `<g data-focus="${isRna ? 'primer' : 'dntp'}" opacity="${(0.98 * fade).toFixed(2)}" pointer-events="none">`,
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

  // Flash fosfodiéster 3'-OH -> Pα no acoplamento
  if (progress >= 0.48 && progress <= 0.78) {
    const f = Math.sin(Math.PI * smoothstep(0.48, 0.78, progress));
    layerArr.push(
      `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="${(7 + 10 * (1 - f)).toFixed(1)}" fill="none" stroke="var(--supercoil)" stroke-width="2.1" opacity="${(0.75 * f).toFixed(2)}"/>`
    );
  }

  // Fase 3: liberação destacada do dímero pirofosfato (PPi) deslizando rumo à borda direita/superior
  if (progress >= 0.56) {
    const pT = smoothstep(0.56, 0.99, progress);
    const ppiSlide = edgeSlideTransform({
      enterT: smoothstep(0.56, 0.68, progress),
      exitT: smoothstep(0.72, 0.99, progress),
      toX: 115,
      toY: dirY * 65,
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
};

// Limites exatos da máquina de estados para qualquer n e okLen (delegado ao motor puro)

// Fita fosfodiéster 3D (+20% espessura) em 4 faixas de profundidade, sombra traseira e brilho especular frontal
export const drawHelicalRibbon = (samples, getYs, colorA, colorB, backArr, haloArr, frontArr, drawA = true, drawB = true, getDepths = null, focusA = null, focusB = null) => {
  if (samples.length < 2) return;
  const emitStrand = (idx, colorSpec, focusTag) => {
    const fAttr = focusTag ? ` data-focus="${focusTag}"` : '';
    let runKey = '';
    let runFront = false;
    let runFlat = true;
    let runBand = 2;
    let runCol = '';
    let pts = [];
    const widths = [4.0, 4.7, 5.4, 6.1];
    const opacities = [0.48, 0.70, 0.94, 1.0];
    const flush = () => {
      if (pts.length < 2) return;
      const d = `M ${pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')}`;
      if (!runFront) {
        backArr.push(`<path${fAttr} d="${d}" fill="none" stroke="var(--svg-ink-shadow)" stroke-width="${(widths[runBand] + 1.2).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacities[runBand]}"/>`);
        backArr.push(`<path${fAttr} d="${d}" fill="none" stroke="${runCol}" stroke-width="${widths[runBand]}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacities[runBand]}"/>`);
      } else {
        if (!runFlat) {
          haloArr.push(`<path d="${d}" fill="none" stroke="var(--bg)" stroke-width="10.4" stroke-linecap="round" stroke-linejoin="round"/>`);
        }
        frontArr.push(`<path${fAttr} d="${d}" fill="none" stroke="${runCol}" stroke-width="${widths[runBand]}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacities[runBand]}"/>`);
        if (runBand === 3 && !runFlat) {
          frontArr.push(`<path${fAttr} d="${d}" fill="none" stroke="var(--ink-on-dark)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.40"/>`);
        }
      }
    };
    for (let k = 0; k < samples.length - 1; k++) {
      const a = samples[k];
      const b = samples[k + 1];
      const y1 = getYs(a)[idx];
      const y2 = getYs(b)[idx];
      const isFlat = Math.abs(a.amp) < 0.5 && Math.abs(b.amp) < 0.5;
      const signedD = getDepths
        ? (getDepths(a)[idx] + getDepths(b)[idx]) * 0.5
        : ((idx === 0 ? 1 : -1) * (a.depth + b.depth) * 0.5);
      const isFront = isFlat || signedD >= 0;
      const band = isFlat ? 2 : (signedD < -0.45 ? 0 : (signedD < 0 ? 1 : (signedD < 0.48 ? 2 : 3)));
      const col = typeof colorSpec === 'function' ? colorSpec(a, b) : colorSpec;
      const key = `${isFront ? 1 : 0}|${isFlat ? 1 : 0}|${band}|${col}`;
      if (pts.length === 0) {
        runKey = key;
        runFront = isFront;
        runFlat = isFlat;
        runBand = band;
        runCol = col;
        pts = [[a.x, y1], [b.x, y2]];
      } else if (key === runKey) {
        pts.push([b.x, y2]);
      } else {
        flush();
        runKey = key;
        runFront = isFront;
        runFlat = isFlat;
        runBand = band;
        runCol = col;
        pts = [[a.x, y1], [b.x, y2]];
      }
    }
    flush();
  };
  if (drawA) emitStrand(0, colorA, focusA);
  if (drawB) emitStrand(1, colorB, focusB);
};

// Desenha grupos fosfato ancorados nas coordenadas fixas das ligações fosfodiéster (r proporcional à fita +20%)
export const emitFixedPhosphates = (samples, startX, pitch, n, getYs, colorA, colorB, backArr, frontArr, drawA, drawB, skipFnA, skipFnB, getDepths = null) => {
  if (!samples.length) return;
  const xMin = samples[0].x;
  const xMax = samples[samples.length - 1].x;
  for (let i = -1; i < n - 1; i++) {
    const bx = startX + i * pitch + pitch / 2;
    if (bx < xMin - 0.5 || bx > xMax + 0.5) continue;
    const s = sampleRibbonAt(samples, bx);
    const [ya, yb] = getYs(s);
    const isFlat = Math.abs(s.amp) < 0.5;
    const dA = getDepths ? getDepths(s)[0] : s.depth;
    const dB = getDepths ? getDepths(s)[1] : -s.depth;
    const frontA = isFlat || dA >= 0;
    const frontB = isFlat || dB >= 0;
    if (drawA && !(skipFnA && skipFnA(i))) {
      (frontA ? frontArr : backArr).push(`<circle cx="${bx.toFixed(1)}" cy="${ya.toFixed(1)}" r="2.8" fill="var(--surface)" stroke="${colorA}" stroke-width="1.55" opacity="${frontA ? '1' : '0.68'}"/>`);
    }
    if (drawB && !(skipFnB && skipFnB(i))) {
      (frontB ? frontArr : backArr).push(`<circle cx="${bx.toFixed(1)}" cy="${yb.toFixed(1)}" r="2.8" fill="var(--surface)" stroke="${colorB}" stroke-width="1.55" opacity="${frontB ? '1' : '0.68'}"/>`);
    }
  }
};
