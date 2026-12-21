/**
 * assets/js/beta/replication_primitives.js
 * Modelos de organismos (Procarioto/Eucarioto) e primitivas geométricas SVG para a Forquilha de Replicação 3D.
 */

import { sampleRibbonAt } from './replication_engine.js';
import {
  BASE_COLORS,
  smoothstep,
  emitContouredBase,
  emitLocalRotatedBase,
  emitHBondDots,
  emitHelixRibbon,
  emitBackbonePhosphates,
  emitNucleotideSubstrate
} from './dna_glyphs.js';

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
  if (gap < 9.0 || Math.max(opTop, opBot) <= 0.02) return;
  const sgn = yBotC >= yTopC ? 1 : -1;
  const splitT = smoothstep(54, 78, gap);
  const crossVis = splitT > 0.15 ? 1 : smoothstep(9.0, 16.5, gap);
  const hw = 8.2 * (0.82 + 0.18 * smoothstep(16, 44, gap));
  const center = (yTopC + yBotC) / 2;
  const hbHalf = Math.min(4.2, Math.max(1.8, gap * 0.14));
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

// Bloco construtor 3 partes unificado (delegado a dna_glyphs.js)
export const drawSubstrateArrive = (layerArr, tx, ty, base, isRna, progress, isTopDuplex, standby = false) => {
  emitNucleotideSubstrate(layerArr, {
    tx,
    ty,
    base,
    isRna,
    progress,
    dirY: isTopDuplex ? 1 : -1,
    standby
  });
};

// Fita fosfodiéster 3D unificada (delegada a emitHelixRibbon em dna_glyphs.js)
export const drawHelicalRibbon = (samples, getYs, colorA, colorB, backArr, haloArr, frontArr, drawA = true, drawB = true, getDepths = null, focusA = null, focusB = null) => {
  if (samples.length < 2) return;
  const isFlatFn = (a, b) => Math.abs(a.amp) < 0.5 && Math.abs(b.amp) < 0.5;
  if (drawA) {
    emitHelixRibbon(samples, true, colorA, backArr, haloArr, frontArr, {
      getY: (p) => getYs(p)[0],
      getDepth: (p) => (getDepths ? getDepths(p)[0] : p.depth),
      isFlatFn,
      focusTag: focusA
    });
  }
  if (drawB) {
    emitHelixRibbon(samples, false, colorB, backArr, haloArr, frontArr, {
      getY: (p) => getYs(p)[1],
      getDepth: (p) => (getDepths ? getDepths(p)[1] : -p.depth),
      isFlatFn,
      focusTag: focusB
    });
  }
};

// Desenha grupos fosfato ancorados nas coordenadas fixas das ligações fosfodiéster (delegado a dna_glyphs.js)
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
    emitBackbonePhosphates(backArr, frontArr, {
      x: bx,
      yTop: ya,
      yBot: yb,
      frontTop: isFlat || dA >= 0,
      frontBot: isFlat || dB >= 0,
      colTop: colorA,
      colBot: colorB,
      drawTop: Boolean(drawA && !(skipFnA && skipFnA(i))),
      drawBot: Boolean(drawB && !(skipFnB && skipFnB(i)))
    });
  }
};
