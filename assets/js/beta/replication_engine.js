/**
 * assets/js/beta/replication_engine.js
 * Motor puro (sem dependências de DOM) para a simulação de Replicação Semiconservativa:
 * - Limites da máquina de estados (Okazaki, maturação pós-forquilha, telômero)
 * - Amostragem O(1) de curvas helicoidais
 * - Simulação de pareamento incorreto (mismatch) & metadados de popovers moleculares
 */

import { smoothstep } from './core/dom_utils.js';

export const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };

export const BASE_COLORS = {
  A: 'var(--base-a)',
  T: 'var(--base-t)',
  C: 'var(--base-c)',
  G: 'var(--base-g)',
  U: 'var(--base-u)'
};

export { smoothstep };

/**
 * Calcula limites exatos da máquina de estados da replicação para qualquer n e okLen.
 */
export function computeReplicationStepLimits(n, okLen) {
  const safeN = Math.max(1, n);
  const lastStart = Math.floor((safeN - 1) / okLen) * okLen;
  const lastLen = safeN - lastStart;
  const hasPrev = lastStart > 0;
  const stepMat = safeN + lastLen;
  const stepLig = hasPrev ? stepMat + 1 : stepMat;
  const completeOpen = stepLig + 1;
  const maxPos = completeOpen + 1;
  return { lastStart, lastLen, hasPrev, stepMat, stepLig, completeOpen, maxPos };
}

/**
 * Lookup O(1) em amostras de passo uniforme (com fallback seguro).
 */
export function sampleRibbonAt(samples, xq) {
  const len = samples.length;
  if (!len) return { yA: 165, yB: 165, depth: 0, amp: 0 };
  if (len === 1 || xq <= samples[0].x) return samples[0];
  if (xq >= samples[len - 1].x) return samples[len - 1];
  const stepEst = samples[1].x - samples[0].x;
  let k = stepEst > 0.01 ? Math.floor((xq - samples[0].x) / stepEst) : 0;
  if (k < 0) k = 0;
  if (k > len - 2) k = len - 2;
  while (k > 0 && samples[k].x > xq) k--;
  while (k < len - 2 && samples[k + 1].x < xq) k++;
  const a = samples[k];
  const b = samples[k + 1];
  const t = (xq - a.x) / Math.max(0.01, b.x - a.x);
  return {
    yA: a.yA + (b.yA - a.yA) * t,
    yB: a.yB + (b.yB - a.yB) * t,
    yTopA: a.yTopA !== undefined ? a.yTopA + (b.yTopA - a.yTopA) * t : undefined,
    yTopB: a.yTopB !== undefined ? a.yTopB + (b.yTopB - a.yTopB) * t : undefined,
    yBotA: a.yBotA !== undefined ? a.yBotA + (b.yBotA - a.yBotA) * t : undefined,
    yBotB: a.yBotB !== undefined ? a.yBotB + (b.yBotB - a.yBotB) * t : undefined,
    depth: (a.depth ?? 0) + ((b.depth ?? 0) - (a.depth ?? 0)) * t,
    depthA: a.depthA !== undefined ? a.depthA + (b.depthA - a.depthA) * t : undefined,
    depthB: a.depthB !== undefined ? a.depthB + (b.depthB - a.depthB) * t : undefined,
    amp: a.amp + (b.amp - a.amp) * t
  };
}

/**
 * Escolhe uma base incorreta (mismatch clássico G·T / A·C) diferente da base cognata.
 */
export function findMismatchBase(correctBase) {
  const map = { A: 'G', G: 'A', T: 'C', C: 'T', U: 'C' };
  return map[correctBase] || 'G';
}

/**
 * Metadados ricos para popovers moleculares contextuais na forquilha.
 */
export function buildMolecularPopoverInfo(kind, org, meta = {}) {
  const isEuk = org?.key === 'euk';
  const catalog = {
    hel: {
      title: org?.helFull || (isEuk ? 'Helicase CMG' : 'Helicase DnaB'),
      dir: isEuk ? "3'→5' (molde líder)" : "5'→3' (molde tardio)",
      body: isEuk
        ? 'O complexo CMG (Cdc45-MCM2-7-GINS) abraça o molde líder por exclusão estérica, rompendo pontes de hidrogênio com gasto de ATP.'
        : 'Anel hexamérico DnaB recrutado por DnaA em oriC; transloca 5\'→3\' no molde tardio rompendo apenas pontes de hidrogênio.'
    },
    topo: {
      title: org?.topoFull || (isEuk ? 'Topoisomerase I/II' : 'DNA Girase (Topo II)'),
      dir: '−↻ alívio torsional (+ΔWr/+ΔTw)',
      body: isEuk
        ? 'Topo I (monômero, nick simples em ssDNA, sem ATP, ΔLk = ±1) e Topo IIα (homodímero, corte duplo dsDNA dependente de ATP, ΔLk = ±2, desenlaça pré-catenanos atrás da forquilha) relaxam o superenrolamento positivo sem perda de bases.'
        : 'DNA Girase (Topoisomerase II bacteriana, dependente de ATP) alivia o superenrolamento positivo (+ΔWr/+ΔTw) à frente da forquilha introduzindo superenrolamentos negativos e selando a dupla fita.'
    },
    primase: {
      title: isEuk ? 'Pol α-Primase (Complexo Bifuncional)' : 'DnaG Primase',
      dir: 'Iniciação 5\'→3\' (RNA/DNA)',
      body: isEuk
        ? 'A subunidade primase sintetiza ~8–12 nt de RNA e o domínio Pol α estende ~20 nt de DNA iniciador; em seguida ocorre polymerase switching via RFC/PCNA para a DNA Pol δ altamente processiva na fita tardia.'
        : 'Sintetiza curtos primers de RNA (5\'→3\') em intervalos periódicos sobre o molde simples estabilizado por SSB, fornecendo extremidade 3\'-OH livre para a DNA Pol III.'
    },
    tau: {
      title: isEuk ? 'Acoplamento Replissomal Ctf4 (Pol ε / Pol δ)' : 'Carregador de Grampo (Subunidade τ)',
      dir: 'Alça Trombone',
      body: isEuk
        ? 'Em eucariotos, Ctf4 conecta CMG a Pol α/Pol ε, enquanto a síntese dos fragmentos de Okazaki pela Pol δ é mais dinâmica e distributiva do que no replissoma bacteriano rígido.'
        : 'Mantém as polimerases da Fita Líder e da Fita Tardia fisicamente acopladas no mesmo replissoma de E. coli: a fita tardia forma uma alça para que ambas avancem juntas.'
    },
    tert: {
      title: 'Telomerase (TERT + TERC)',
      dir: "3'→5' RNA → 5'→3' DNA",
      body: "Transcriptase reversa ribonucleoproteica: usa seu molde interno de RNA (TERC: 3'-AAUCCC-5' dentro da região de 11 nt 3'-CAAUCCCAAUC-5') para estender repetições 5'-TTAGGG-3' na ponta 3' overhang, resolvendo o problema da replicação terminal."
    },
    flap: {
      title: 'FEN1 (Flap Endonuclease 1)',
      dir: "Clivagem 5'-flap",
      body: "Em eucariotos, a DNA Pol δ desloca o primer de RNA 5' do fragmento anterior formando uma aba livre (5'-flap), que é clivada com precisão pela FEN1 antes da Ligase I."
    },
    exo: {
      title: `Revisão Exonucleásica 3'→5' (Proofreading)`,
      dir: "3'→5' Exo",
      body: `Ao detectar distorção geométrica de um pareamento incorreto${meta.pair ? ` (${meta.pair})` : ''}, a DNA polimerase recua a ponta 3' ao sítio exonucleásico, excisa o dNMP errado e retoma a síntese 5'→3' de alta fidelidade.`
    },
    clamp: {
      title: isEuk ? 'Grampo Deslizante PCNA' : 'Grampo Deslizante β-clamp',
      dir: 'Processividade',
      body: 'Anel proteico toroidal que abraça o dúplex recém-sintetizado, ancorando a DNA polimerase ao molde para evitar dissociação prematura.'
    },
    ligase: {
      title: org?.ligase || 'DNA Ligase',
      dir: "3'-OH + 5'-P",
      body: 'Catalisa a ligação fosfodiéster covalente final que sela o nick entre fragmentos de Okazaki adjacentes (consumindo ATP em eucariotos ou NAD⁺ em E. coli).'
    },
    dntp: {
      title: 'Desoxirribonucleotídeos (dNTP → dNMP + PPi)',
      dir: "Energia 5'→3'",
      body: 'Cada dNTP carrega três fosfatos (α-β-γ). O ataque da hidroxila 3\'-OH ao fosfato α forma a ligação fosfodiéster e libera pirofosfato (PPi), cuja hidrólise pela pirofosfatase impulsiona a replicação.'
    },
    mut: {
      title: 'Variante Clínica Rastreada (★ Mut)',
      dir: 'Herança Semiconservativa',
      body: meta.detail || 'Posição em que a sequência atual difere da referência Wild-Type da Bancada — observe como a alteração é copiada fielmente para ambas as duplas-hélices filhas.'
    }
  };
  return catalog[kind] || {
    title: org?.label || 'Complexo Enzimático',
    dir: 'Forquilha Y',
    body: org?.focusNotes?.[kind] || 'Clique nas enzimas ou pílulas da legenda para inspecionar sua função na replicação.'
  };
}


export function buildReplicationCheckpoints(o, layer = 'intermediate') {
  const all = [
    {
      id: 'hel',
      layers: ['basic', 'intermediate', 'advanced'],
      q: `No vértice da forquilha em ${o.label}, quais ligações químicas a helicase ${o.hel} rompe diretamente para separar as duas fitas moldes?`,
      opts: [
        'Pontes de hidrogênio entre pares complementares (A=T 2 · G≡C 3)',
        'Ligações fosfodiéster covalentes entre açúcares e fosfatos',
        'Ligações peptídicas entre aminoácidos da histona'
      ],
      ok: 0,
      why: `Correto! A helicase ${o.hel} usa energia do ATP para desfazer apenas pontes de hidrogênio — os esqueletos fosfodiéster permanecem intactos.`
    },
    {
      id: 'pol',
      layers: ['basic', 'intermediate', 'advanced'],
      q: `Por que a Fita Tardia (molde 5'→3') é sintetizada em blocos descontínuos de Okazaki (${o.okazakiLen} nt neste modelo) no sentido oposto à abertura?`,
      opts: [
        `Porque ${o.polLag.replace('◀ ', '')} adiciona nucleotídeos exclusivamente na direção química 5'→3' (sobre o 3'-OH livre)`,
        'Porque as proteínas SSB bloqueiam a DNA polimerase na fita contínua',
        'Porque a DNA Ligase só funciona na extremidade 5\' da fita líder'
      ],
      ok: 0,
      why: `Exato! Como todas as DNA polimerases adicionam dNTPs apenas no 3'-OH (sentido 5'→3'), a fita molde antiparalela precisa aguardar a exposição do DNA para recuar em fragmentos.`
    },
    {
      id: 'fix',
      layers: ['intermediate', 'advanced'],
      q: `Antes que a ${o.ligase} sele o fosfodiéster entre dois fragmentos de Okazaki, qual enzima remove os ribonucleotídeos do primer RNA (U)?`,
      opts: [
        o.primerFixFull,
        `${o.helFull} (abertura da hélice)`,
        `${o.ssbFull} (estabilização ssDNA)`
      ],
      ok: 0,
      why: `Perfeito! Em ${o.label}, ${o.primerFixFull} remove o RNA iniciador e prepara o nick de DNA puro para a ação covalente da ${o.ligase}.`
    },
    {
      id: 'topo',
      layers: ['intermediate', 'advanced'],
      q: `Para que serve a onda de torção positiva aliviada logo à frente da helicase pela ${o.topoFull}?`,
      opts: [
        'Evitar que o superenrolamento positivo acumulado trave o avanço da forquilha Y',
        'Adicionar grupos fosfato 5\' aos primers sintetizados pela primase',
        'Converter timina em uracila nos fragmentos de Okazaki maduros'
      ],
      ok: 0,
      why: `Isso mesmo! Ao desenrolar a dupla-hélice, acumula-se tensão torsional positiva à frente; a ${o.topoFull} cliva transitoriamente e relaxa a tensão.`
    },
    {
      id: 'proofread',
      layers: ['advanced'],
      q: `Por que os primers de RNA (U) precisam ser removidos e substituídos por DNA durante a maturação?`,
      opts: [
        `Porque a Primase (${o.primase}) não possui revisão exonucleásica 3'→5' (proofreading), enquanto ${o.primerFix} e as polimerases replicativas corrigem erros`,
        'Porque a Uracila forma 4 pontes de hidrogênio com a Guanina, travando a helicase',
        'Porque a DNA Ligase só consegue selar ligações peptídicas entre aminoácidos'
      ],
      ok: 0,
      why: `Correto! A Primase inicia sem revisão 3'→5'; por isso ${o.primerFix} remove o RNA inicial e preenche com DNA de alta fidelidade antes da Ligase selar o nick.`
    }
  ];
  const filtered = all.filter((item) => item.layers.includes(layer));
  return filtered.length ? filtered : all;
}

export function formatReplicationStatus(pos, { dna, comp, org: o, limits, isBasic, eukCtx, compMap }) {
  const n = dna.length;
  const okLen = o.okazakiLen;
  if (isBasic) {
    const openCountB = Math.max(0, Math.min(n, pos - 1));
    const fragNumB = Math.max(1, Math.ceil(Math.min(openCountB, n) / okLen));
    if (pos <= 0) return `DNA pronto para duplicar (0/${n} pares abertos): clique em Reproduzir ou Passo +1 para ver a Helicase abrir a dupla-hélice!`;
    if (pos === 1) return `Início da abertura (base 1/${n}): a Helicase começa a abrir o "zíper" do DNA separando as duas fitas originais.`;
    if (pos >= limits.maxPos) return `Pronto! A duplicação terminou (${n}/${n} pares): agora existem 2 moléculas idênticas de DNA, cada uma com 1 fita antiga e 1 fita nova (semiconservativa) ✓`;
    if (pos >= limits.completeOpen || (pos - 1) > n) return `Acabamento final (${n}/${n} pares abertos): a DNA Ligase cola os pedaços da fita tardia para fechar a nova dupla-hélice.`;
    if (openCountB > 0 && (openCountB % okLen === 0 || openCountB === n)) {
      return `Abertas ${openCountB}/${n} bases: a Primase coloca um marcador inicial (primer) para a DNA Polimerase construir o bloco #${fragNumB} da fita em pedaços.`;
    }
    return `Abertas ${openCountB}/${n} bases: a Helicase abre o "zíper" do DNA e a DNA Polimerase monta as fitas novas pareando A com T e C com G.`;
  }
  if (pos <= 0) return `${o.label} — Iniciação pré-abertura (0/${n} pb): ${o.initDesc} na origem (ao iniciar a abertura, ${o.topoFull} alivia a torção positiva — Espaço / →).`;
  if (pos === 1) return `Abertura (base 1/${n}): ${o.helFull} rompe pontes de H (${o.key === 'euk' ? 'Cdc45 + GINS acoplam ao MCM formando CMG' : 'DnaA recruta DnaB'}); ${o.primase} inicia o primer 5' na Líder e ${o.topoFull} relaxa torção (+).`;
  if (pos >= limits.maxPos) {
    if (o.key === 'euk' && eukCtx === 'telomere') {
      return `Extremidade telomérica (${n}/${n} pb): remoção do último primer 5' deixou 3' overhang terminal; Telomerase (TERT+TERC) estende o molde 3' para evitar encurtamento ✓`;
    }
    return o.key === 'euk'
      ? `Replicação e maturação concluídas (${n}/${n} pb): ${o.primerFixFull} + ${o.ligase} selaram todos os fragmentos de Okazaki e as hélices re-enrolam ✓ (em telômeros lineares, Telomerase repõe a ponta 5')`
      : `Replicação concluída (${n}/${n} pb): último Okazaki maturado (${o.primerFix} + ${o.ligase}) e 2 duplas-hélices semiconservativas re-enroladas ✓`;
  }
  const primerRnaChar = (colIdx) => {
    const b = compMap[comp[colIdx]] || dna[colIdx] || 'A';
    return b === 'T' ? 'rU' : `r${b}`;
  };
  if (pos === limits.completeOpen) {
    const pTag = primerRnaChar(Math.max(0, n - 1));
    return limits.hasPrev
      ? `Maturação finalizada (${n}/${n} pb): ${o.ligase} (L) sela a última junção inter-Okazaki e ${o.primerFix} substitui o último primer 5' (${pTag}→DNA); próximo passo conclui dissociação e re-enrolamento.`
      : `Maturação finalizada (${n}/${n} pb): ${o.primerFix} substitui o primer 5' único (${pTag}→DNA); próximo passo conclui dissociação enzimática e re-enrolamento completo.`;
  }
  const openCount = pos - 1;
  const isPrimaseStep = openCount > 0 && (openCount % okLen === 0 || openCount === n) && openCount <= n;
  const fragNum = Math.max(1, Math.ceil(Math.min(openCount, n) / okLen));
  let polStepMsg = '';
  for (let bs = 0; bs < n; bs += okLen) {
    const fe = Math.min(n, bs + okLen);
    const ne = Math.min(n, fe + okLen);
    const t = openCount - fe;
    const bl = fe - bs;
    const hasSucc = fe < n;
    const matStep = hasSucc ? (ne + (ne - fe)) : limits.stepMat;
    const pTag = primerRnaChar(Math.max(0, fe - 1));
    if (hasSucc && openCount === matStep) polStepMsg = `${o.primerFix} substitui o primer 5' (${pTag}→DNA) no Okazaki #${Math.floor(bs / okLen) + 1}`;
    else if (hasSucc && openCount === matStep + 1) polStepMsg = `${o.ligase} (L) sela o nick fosfodiéster após o Okazaki #${Math.floor(bs / okLen) + 1}`;
    else if (!hasSucc && openCount === limits.stepLig) polStepMsg = `${o.primerFix} substitui o último primer 5' (${pTag}→DNA) no Okazaki #${Math.floor(bs / okLen) + 1}`;
    else if (t >= 1 && t <= bl - 1) polStepMsg = `${o.polLag} alonga 5'→3' (base #${t + 1}/${bl} do Okazaki #${Math.floor(bs / okLen) + 1})`;
  }
  if (openCount > n) return `Maturação pós-forquilha (${n}/${n} pb abertas): ${polStepMsg || `${o.primerFix} / ${o.ligase} concluem a Fita Tardia`}.`;
  if (isPrimaseStep) return `Abertas ${openCount}/${n} pb: ${o.primase} deposita Primer RNA 5' (${primerRnaChar(Math.max(0, openCount - 1))}) no bloco #${fragNum}${polStepMsg ? `; ${polStepMsg}` : '.'}`;
  if (polStepMsg) return `Abertas ${openCount}/${n} pb: ${polStepMsg}; ${o.polLead} estende a Fita Líder e ${o.topo} alivia torção (+).`;
  return `Abertas ${openCount}/${n} pb (${o.hel} no par ${pos}): ${o.topo} relaxa o superenrolamento à frente; ${o.polLead} avança na Líder e ${o.ssb} protege ssDNA.`;
}
