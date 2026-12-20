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
