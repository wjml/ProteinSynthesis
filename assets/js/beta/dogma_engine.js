/**
 * assets/js/beta/dogma_engine.js
 * Motor puro (zero dependências de DOM) para:
 * - Ribossomo 2.0 (70S Procarioto vs 80S Eucarioto, fatores de liberação, wobble, popovers e checkpoints)
 * - Estúdio de Transcrição & Splicing (RNA Pol II / σ70, bolha de transcrição, Cap 5', Spliceossomo GU-A-AG / Lariat, Splicing Alternativo e Cauda Poli-A)
 */

const COMP_DNA_TO_RNA = { A: 'U', T: 'A', C: 'G', G: 'C' };
const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };

export const RIBO_MODELS = {
  euk: {
    key: 'euk',
    label: 'Eucarioto (80S)',
    largeSub: '60S',
    smallSub: '40S',
    ptcRna: '28S rRNA',
    startSignal: "Cap 5' (m⁷G) + Kozak",
    initTrna: 'Met-tRNAi',
    efDecode: 'eEF1A·GTP',
    efTransloc: 'eEF2·GTP',
    rfLabel: 'eRF1 + eRF3·GTP',
    kicker: 'Subunidades 60S + 40S · Ribozima 28S rRNA · eEF1A/eEF2 · eRF1'
  },
  prok: {
    key: 'prok',
    label: 'Procarioto (70S)',
    largeSub: '50S',
    smallSub: '30S',
    ptcRna: '23S rRNA',
    startSignal: 'Shine-Dalgarno (AGGAGG)',
    initTrna: 'fMet-tRNAi',
    efDecode: 'EF-Tu·GTP',
    efTransloc: 'EF-G·GTP',
    rfLabel: 'RF1 / RF2 + RF3·GTP',
    kicker: 'Subunidades 50S + 30S · Ribozima 23S rRNA · EF-Tu/EF-G · RF1/RF2'
  }
};

export function getReleaseFactorFor(codon = '', orgKey = 'euk', geneticCode = 'standard') {
  const c = String(codon).toUpperCase();
  if (geneticCode === 'mito_vert') {
    if (c === 'AGA' || c === 'AGG') return 'mtRF1 + mtRF3·GTP';
    return 'mtRF1a + mtRF3·GTP';
  }
  if (orgKey === 'prok') {
    if (c === 'UAG') return 'RF1 + RF3·GTP';
    if (c === 'UGA') return 'RF2 + RF3·GTP';
    return 'RF1/RF2 + RF3·GTP';
  }
  return 'eRF1 + eRF3·GTP';
}

/**
 * Classifica o pareamento da 3ª base do códon (posição Wobble / oscilação de Crick).
 * Nota: `anticodon` chega em orientação 3'→5' (alinhada ao códon 5'→3'), portanto a 1ª base 5' do anticódon é `a[2]`.
 */
const FOUR_BOX_PREFIXES = new Set(['GU', 'GC', 'AC', 'CC', 'UC', 'CU', 'GG', 'CG']);

export function analyzeWobblePair(codon = '', anticodon = '', geneticCode = 'standard') {
  const c = String(codon).toUpperCase();
  const a = String(anticodon).toUpperCase();
  const isMito = geneticCode === 'mito_vert';
  if (c.length < 3 || a.length < 3) {
    return { kind: 'none', isWobble: false, badge: '—', note: 'Sem códon ativo.' };
  }
  const c3 = c[2];
  const a5 = a[2]; // Posição 5' do anticódon (base 34 do tRNA) pareia com a 3ª base (3') do códon
  const isStop = isMito
    ? (c === 'UAA' || c === 'UAG' || c === 'AGA' || c === 'AGG')
    : (c === 'UAA' || c === 'UAG' || c === 'UGA');
  if (isStop) {
    const rfLbl = isMito ? ((c === 'AGA' || c === 'AGG') ? 'mtRF1' : 'mtRF1a') : 'RF1/RF2/eRF1';
    return {
      kind: 'stop',
      isWobble: false,
      badge: `STOP (${c} · ${rfLbl})`,
      note: isMito
        ? `${c} é códon de terminação no Código Mitocondrial (#2), reconhecido por ${rfLbl} (sem tRNA).`
        : `${c} é códon de terminação reconhecido por fatores de liberação proteicos (RF1/RF2 em procariotos; eRF1 em eucariotos), e não por anticódon de tRNA.`
    };
  }
  if (isMito && (c === 'UGA' || c === 'UGG')) {
    return {
      kind: 'wobble-2',
      isWobble: true,
      badge: `Wobble 2× Trp mtDNA (${c3}↔5'${a5})`,
      note: `No Código Mitocondrial (#2), UGA e UGG codificam Triptofano (Trp) via oscilação U34·G3/A3.`
    };
  }
  if (isMito && (c === 'AUA' || c === 'AUG')) {
    return {
      kind: 'wobble-2',
      isWobble: true,
      badge: `Wobble 2× Met mtDNA (${c3}↔5'${a5})`,
      note: `No Código Mitocondrial (#2), AUA e AUG codificam Metionina (Met) via tRNA-Met modificado (f⁵C34).`
    };
  }
  if (c === 'AUG' || c === 'UGG') {
    return {
      kind: 'strict',
      isWobble: false,
      badge: `Estrito (${c3}≡5'${a5})`,
      note: `${c} é códon único (não degenerado): exige pareamento Watson-Crick rigoroso nas 3 posições.`
    };
  }
  if (c === 'UGU' || c === 'UGC') {
    return {
      kind: 'wobble-2',
      isWobble: true,
      badge: `Wobble 2× Cys (${c3}↔5'${a5})`,
      note: isMito
        ? `No Código Mitocondrial (#2), Cisteína possui 2 códons (UGU/UGC); UGA e UGG codificam Triptofano (Trp), não STOP.`
        : `Cisteína possui 2 códons (UGU/UGC): atenção — UGA é STOP e UGG codifica Triptofano (Trp)!`
    };
  }
  if (c === 'AUU' || c === 'AUC' || (!isMito && c === 'AUA')) {
    return {
      kind: isMito ? 'wobble-2' : 'wobble-3',
      isWobble: true,
      badge: isMito ? `Wobble 2× Ile mtDNA (${c3}↔5'${a5})` : `Wobble 3× Ile (${c3}↔5'${a5})`,
      note: isMito
        ? `No Código Mitocondrial (#2), apenas AUU/AUC codificam Isoleucina (AUA é Metionina).`
        : `Isoleucina possui 3 códons (AUU/AUC/AUA): atenção — trocar AUA por AUG altera Ile para Met (iniciação)! Em eucariotos, tRNA-Ile (5'-IAU-3') decodifica os 3 via Inosina.`
    };
  }
  const isStrictWc = (c3 === 'A' && a5 === 'U')
    || (c3 === 'U' && a5 === 'A')
    || (c3 === 'C' && a5 === 'G')
    || (c3 === 'G' && a5 === 'C');
  if (FOUR_BOX_PREFIXES.has(c.slice(0, 2))) {
    return {
      kind: 'wobble-4',
      isWobble: true,
      badge: isStrictWc
        ? `Caixa 4× (WC ${c3}–5'${a5}; in vivo I34/G34)`
        : `Wobble 4× (${c3}↔5'${a5})`,
      note: isStrictWc
        ? `Família degenerada de 4 códons: o pareamento exibido ${c3}–5'${a5} é Watson-Crick estrito; in vivo, o tRNA costuma empregar Inosina (I34 via desaminação ADAT em eucariotos) ou G34 (wobble U3·G34 em bactérias) para ler múltiplos códons.`
        : `Família degenerada de 4 códons: tolerância G34·U3 ou Inosina (I34) na posição 5' (base 34) do anticódon.`
    };
  }
  const isPurineBox = c3 === 'A' || c3 === 'G';
  const wobbleLabel = isPurineBox ? 'wobble U34·G3' : 'wobble G34·U3';
  return {
    kind: 'wobble-2',
    isWobble: true,
    badge: isStrictWc
      ? `Caixa 2× (WC ${c3}–5'${a5}; ${wobbleLabel})`
      : `Wobble 2× (${c3}↔5'${a5})`,
    note: isStrictWc
      ? `Degenerescência na 3ª posição (${c3}): pareamento exibido ${c3}–5'${a5} é Watson-Crick; in vivo, tRNAs dessa família purínica/pirimidínica utilizam ${wobbleLabel}.`
      : `Degenerescência na 3ª posição (${c3}): substituições purina↔purina ou pirimidina↔pirimidina preservam o mesmo aminoácido.`
  };
}

export function buildRibosomePopoverInfo(kind, orgKey = 'euk', ctx = {}) {
  const m = RIBO_MODELS[orgKey] || RIBO_MODELS.euk;
  const catalog = {
    largeSub: {
      title: `Subunidade Maior (${m.largeSub})`,
      dir: `Ribozima ${m.ptcRna}`,
      body: `Abriga o Centro Peptidil-Transferase (PTC), catalisado por ${m.ptcRna} (um RNA catalítico, não uma proteína!), além do túnel de saída polipeptídica.`
    },
    smallSub: {
      title: `Subunidade Menor (${m.smallSub})`,
      dir: "Leitura 5'→3'",
      body: orgKey === 'prok'
        ? `Subunidade 30S cujo 16S rRNA (3'-UCCUCC-5') pareia antiparalelamente à sequência Shine-Dalgarno (5'-AGGAGG-3') para posicionar AUG no Sítio P, checando geometria Watson-Crick nas duas primeiras bases.`
        : `Centro decodificador (40S): após recrutamento pelo complexo eIF4F (eIF4E no Cap m⁷G + helicase eIF4A), o complexo 43S varre a 5'-UTR até o contexto Kozak (GCCRCCAUGG) e valida geometria Watson-Crick nas 2 primeiras bases.`
    },
    initSignal: {
      title: orgKey === 'prok' ? 'Iniciação Procariótica (Shine-Dalgarno ↔ 16S rRNA)' : 'Iniciação Eucariótica (Cap m⁷G · eIF4E/4A → Kozak)',
      dir: 'AUG no Sítio P',
      body: orgKey === 'prok'
        ? 'O motivo Shine-Dalgarno (5\'-AGGAGG-3\', ~7 nt a montante do AUG) pareia por pontes de H com a extremidade 3\' do 16S rRNA (3\'-UCCUCC-5\') na subunidade 30S, dispensando varredura desde a ponta 5\' e posicionando fMet-tRNAi diretamente no Sítio P.'
        : 'Em eucariotos, eIF4E reconhece o Cap m⁷G 5\' enquanto a helicase eIF4A (do complexo eIF4F) desenrola estruturas secundárias da 5\'-UTR; o complexo de pré-iniciação 43S (40S + eIF2·GTP·Met-tRNAi) varre 5\'→3\' até encontrar AUG no contexto ótimo de Kozak.'
    },
    ptc: {
      title: `Centro Peptidil-Transferase (${m.ptcRna})`,
      dir: 'Ligação Peptídica',
      body: `Ribozima que transfere a cadeia nascente ligada ao tRNA do Sítio P para o grupo amino do aminoácido recém-chegado no Sítio A (ataque nucleofílico sem gasto direto de ATP).`
    },
    siteE: {
      title: 'Sítio E (Exit / Saída)',
      dir: 'tRNA descarregado',
      body: 'Recebe o tRNA já sem aminoácido após a translocação e promove sua ejeção para o citosol, onde será recarregado pela aminoacil-tRNA sintetase.'
    },
    siteP: {
      title: 'Sítio P (Peptidil)',
      dir: 'Cadeia Nascente',
      body: `Único sítio que recebe diretamente o ${m.initTrna} na iniciação (AUG); durante o alongamento, segura o peptidil-tRNA conectado à proteína crescente.`
    },
    siteA: {
      title: 'Sítio A (Aminoacil)',
      dir: m.efDecode,
      body: `Entrada de cada novo aminoacil-tRNA escoltado por ${m.efDecode}. Quando um códon STOP (UAA/UAG/UGA) chega aqui, liga-se ${m.rfLabel} em vez de um tRNA.`
    },
    tunnel: {
      title: 'Túnel de Saída Polipeptídica',
      dir: 'N-terminal → C-terminal',
      body: 'Canal através da subunidade maior (~100 Å) por onde a cadeia polipeptídica emerge conforme cresce, iniciando o enovelamento co-traducional.'
    },
    factor: {
      title: ctx.isStop ? `Fator de Liberação (${ctx.rf || m.rfLabel})` : `Fatores GTP (${m.efDecode} / ${m.efTransloc})`,
      dir: 'Hidrólise de GTP',
      body: ctx.isStop
        ? `Mimetiza a forma de um tRNA no Sítio A e recruta uma molécula de água ao PTC para hidrolisar a ligação éster do peptidil-tRNA, liberando a proteína.`
        : `${m.efDecode} garante fidelidade cinética na entrada do tRNA no Sítio A; em seguida, ${m.efTransloc} hidrolisa GTP para translocar o ribossomo exatamente 3 nt (1 códon).`
    },
    polysome: {
      title: 'Polirribossomo (Polissomo)',
      dir: 'Múltiplas Cópias',
      body: 'Vários ribossomos percorrem simultaneamente o mesmo RNAm em fila (5\'→3\'), amplificando drasticamente a taxa de síntese da mesma proteína.'
    }
  };
  return catalog[kind] || {
    title: `Ribossomo ${m.label}`,
    dir: "5'→3'",
    body: 'Clique nas subunidades, sítios E/P/A, ribozima PTC ou fatores GTP para inspecionar cada etapa da tradução.'
  };
}

export function getCheckpointsForLayer(list = [], layer = 'intermediate') {
  const matched = list.filter(q => !Array.isArray(q.layers) || q.layers.includes(layer));
  return matched.length ? matched : list;
}

export const RIBO_CHECKPOINTS = [
  {
    id: 'init-start',
    layers: ['basic', 'intermediate'],
    question: 'Qual códon do RNAm sinaliza o início da tradução no ribossomo e qual aminoácido ele codifica?',
    options: [
      'AUG (Metionina / Met) — códon iniciador',
      'UAA — códon de parada Ocre',
      'GGG — códon de Glicina'
    ],
    correct: 0,
    explain: 'O ribossomo localiza a trinca 5\'-AUG-3\' para posicionar o primeiro aminoácido (Metionina) e definir o quadro de leitura.'
  },
  {
    id: 'init-p',
    layers: ['basic', 'intermediate', 'advanced'],
    question: 'Em qual sítio ribossomal o tRNA iniciador (Met-tRNAi / fMet-tRNAi) acopla diretamente sobre o códon AUG?',
    options: [
      'Sítio A (como todos os demais tRNAs)',
      'Diretamente no Sítio P, deixando o Sítio A livre para o 2º códon',
      'Sítio E, antes de migrar para o Sítio A'
    ],
    correct: 1,
    explain: 'Apenas o tRNA iniciador entra diretamente no Sítio P; todos os aminoacil-tRNAs seguintes entram pelo Sítio A escoltados por EF-Tu / eEF1A.'
  },
  {
    id: 'ptc-ribozyme',
    layers: ['intermediate', 'advanced'],
    question: 'Qual componente catalisa diretamente a formação da ligação peptídica no Centro Peptidil-Transferase (PTC)?',
    options: [
      'Uma proteína enzimática da subunidade menor (30S/40S)',
      'O próprio RNA ribossomal da subunidade maior (23S/28S rRNA — uma ribozima)',
      'A DNA polimerase ligada ao RNAm'
    ],
    correct: 1,
    explain: 'O ribossomo é uma ribozima: o rRNA 23S (procariotos) ou 28S (eucariotos) da subunidade maior catalisa a transferência peptidil.'
  },
  {
    id: 'stop-rf',
    layers: ['basic', 'intermediate', 'advanced'],
    question: 'O que acontece quando um códon de parada (UAA, UAG ou UGA) entra no Sítio A?',
    options: [
      'Um tRNA especial chamado tRNA-STOP adiciona um aminoácido terminal',
      'Um Fator de Liberação proteico (RF1/RF2 ou eRF1) entra no Sítio A e promove a hidrólise da cadeia',
      'O ribossomo recua em direção à ponta 5\' e reinicia a leitura'
    ],
    correct: 1,
    explain: 'Não existem tRNAs para códons de parada; fatores proteicos de liberação (RF1/RF2 em bactérias, eRF1 em eucariotos) liberam o polipeptídeo.'
  },
  {
    id: 'transloc-gtp',
    layers: ['advanced'],
    question: 'Qual fator dependente de GTP move o ribossomo exatamente 3 nucleotídeos (1 códon) no sentido 5\'→3\'?',
    options: [
      'EF-G (procariotos) / eEF2 (eucariotos)',
      'DnaB Helicase',
      'DNA Ligase I'
    ],
    correct: 0,
    explain: 'A translocação coordenada de 3 nt (mantendo o quadro de leitura sem frameshift) é impulsionada por EF-G·GTP (70S) ou eEF2·GTP (80S).'
  }
];

/* =========================================================================
 * MOTOR DE TRANSCRIÇÃO & SPLICING (RNA Pol II / σ70, Bolha, Cap 5', Spliceossomo, Poli-A)
 * ========================================================================= */

export const TX_MODELS = {
  euk: {
    key: 'euk',
    label: 'Eucarioto (RNA Pol II)',
    polName: 'RNA Pol II',
    polFull: 'RNA Polimerase II + TFIIH',
    promoter: 'TATA Box (-30) + Inr',
    hasProcessing: true,
    termLabel: 'Clivagem AAUAAA + Cauda Poli-A',
    kicker: "TATA Box · RNA Pol II · Bolha (~12 pb) · Cap 5' (m⁷G) · Spliceossomo (GU–A–AG) · Poli-A"
  },
  prok: {
    key: 'prok',
    label: 'Procarioto (σ⁷⁰ + RNA Pol)',
    polName: 'RNA Pol (σ⁷⁰)',
    polFull: "RNA Polimerase Holoenzima (α₂ββ'ω + σ⁷⁰)",
    promoter: '-35 (TTGACA) · -10 (TATAAT)',
    hasProcessing: false,
    termLabel: 'Terminador em Grampo (Hairpin + UUUUU)',
    kicker: "Promotor -35/-10 · Fator σ⁷⁰ · Bolha de Transcrição · Híbrido RNA:DNA · Terminador em Grampo"
  }
};

const INTRON_1_RNA = 'GUAAGUAUCUAG'; // 12 nt: 5'-GU ... Branch A ... trato Py (UCU) ... AG-3'
const INTRON_2_RNA = 'GUGAGUAUCUAG'; // 12 nt: 5'-GU ... Branch A ... trato Py (UCU) ... AG-3'

export function transcribeTemplateToRna(templateDna = '') {
  return String(templateDna)
    .toUpperCase()
    .replace(/[^ATCG]/g, '')
    .split('')
    .map(b => COMP_DNA_TO_RNA[b] || 'N')
    .join('');
}

export function complementTemplateToCoding(templateDna = '') {
  return String(templateDna)
    .toUpperCase()
    .replace(/[^ATCG]/g, '')
    .split('')
    .map(b => COMP_DNA[b] || 'N')
    .join('');
}

/**
 * Constrói o modelo estrutural completo de Transcrição & Processamento (pré-RNAm → RNAm maduro)
 * a partir da sequência de DNA molde ativa da Bancada.
 */
export function buildPreMrnaModel(templateDna = '', { org = 'euk', altSplice = false } = {}) {
  const cleanDna = String(templateDna).toUpperCase().replace(/[^ATCG]/g, '');
  if (!cleanDna.length) {
    return {
      org,
      altSplice: false,
      templateDna: '',
      codingDna: '',
      rawRna: '',
      segments: [],
      exons: [],
      introns: [],
      preMrna: '',
      matureMrna: '',
      totalSteps: 0,
      phases: {}
    };
  }

  const codingDna = complementTemplateToCoding(cleanDna);
  const rawRna = transcribeTemplateToRna(cleanDna);
  const n = cleanDna.length;

  // Divide o RNA transcrito em 3 éxons coerentes (múltiplos de 3 quando possível para preservar códons)
  const isEuk = org === 'euk';
  let exons = [];
  let introns = [];
  let segments = [];

  if (!isEuk || n < 9) {
    exons = [{ id: 1, label: 'CDS (Éxon Único)', seq: rawRna, skipped: false }];
    segments = [{ kind: 'exon', id: 1, label: isEuk ? 'Éxon 1' : 'RNAm (CDS)', seq: rawRna, skipped: false }];
  } else {
    const e1Len = Math.max(3, Math.floor((n / 3) / 3) * 3 || 3);
    const e2Len = Math.max(3, Math.floor((n - e1Len) / 6) * 3 || 3);
    const e1 = rawRna.slice(0, e1Len);
    const e2 = rawRna.slice(e1Len, Math.min(n - 3, e1Len + e2Len));
    const e3 = rawRna.slice(e1.length + e2.length);

    exons = [
      { id: 1, label: 'Éxon 1', seq: e1, skipped: false },
      { id: 2, label: 'Éxon 2 (Cassete)', seq: e2, skipped: Boolean(altSplice) },
      { id: 3, label: 'Éxon 3', seq: e3, skipped: false }
    ].filter(e => e.seq.length > 0);

    introns = [
      { id: 1, label: 'Íntron 1', seq: INTRON_1_RNA, donor: 'GU', branchIdx: 6, acceptor: 'AG' },
      { id: 2, label: 'Íntron 2', seq: INTRON_2_RNA, donor: 'GU', branchIdx: 6, acceptor: 'AG' }
    ].slice(0, Math.max(0, exons.length - 1));

    exons.forEach((ex, idx) => {
      segments.push({ kind: 'exon', ...ex });
      if (introns[idx]) segments.push({ kind: 'intron', ...introns[idx] });
    });
  }

  const preMrna = segments.map(s => s.seq).join('');
  const matureMrna = exons.filter(e => !e.skipped).map(e => e.seq).join('');

  // Passos discretos determinísticos (0 = Promotor fechado, 1..txSteps = elongação com Cap 5' co-transcricional!)
  const txSteps = Math.max(3, Math.min(12, Math.ceil(n / 2)));
  const capCoTx = Math.max(2, Math.min(txSteps, Math.ceil(txSteps * 0.35)));
  const hasIntrons = isEuk && introns.length > 0;
  const phases = isEuk
    ? (hasIntrons
      ? {
          promoter: 0,
          elongStart: 1,
          cap5: capCoTx,
          elongEnd: txSteps,
          spliceInit: txSteps + 1,
          spliceAttack: txSteps + 2,
          spliceLariat: txSteps + 3,
          polyA: txSteps + 4,
          mature: txSteps + 5
        }
      : {
          promoter: 0,
          elongStart: 1,
          cap5: capCoTx,
          elongEnd: txSteps,
          spliceInit: txSteps + 99,
          spliceAttack: txSteps + 99,
          spliceLariat: txSteps + 99,
          polyA: txSteps + 1,
          mature: txSteps + 2
        })
    : {
        promoter: 0,
        elongStart: 1,
        elongEnd: txSteps,
        terminator: txSteps + 1,
        mature: txSteps + 2
      };

  return {
    org,
    altSplice: isEuk && Boolean(altSplice),
    templateDna: cleanDna,
    codingDna,
    rawRna,
    segments,
    exons,
    introns,
    preMrna,
    matureMrna,
    txSteps,
    totalSteps: phases.mature,
    phases
  };
}

export function buildTxPopoverInfo(kind, orgKey = 'euk', ctx = {}) {
  const m = TX_MODELS[orgKey] || TX_MODELS.euk;
  const catalog = {
    promoter: {
      title: `Região Promotora (${m.promoter})`,
      dir: 'Reconhecimento',
      body: orgKey === 'euk'
        ? 'Fatores gerais de transcrição (TFIID/TBP) reconhecem a TATA Box (-30) e recrutam a RNA Pol II, enquanto TFIIH fosforila sua cauda CTD para iniciar a elongação.'
        : 'A subunidade σ⁷⁰ reconhece os boxes -35 (TTGACA) e -10 (TATAAT / Pribnow), posicionando a RNA Polimerase no sítio +1 e liberando-se após a iniciação.'
    },
    rnapol: {
      title: m.polFull,
      dir: "Síntese 5'→3' (sem primer)",
      body: 'Ao contrário da DNA polimerase, a RNA polimerase NÃO precisa de primer: abre a própria dupla-hélice (~12 pb) e polimeriza ribonucleotídeos (rNTP → rNMP + PPi) lendo o molde 3\'→5\'.'
    },
    bubble: {
      title: 'Bolha de Transcrição & Híbrido RNA:DNA',
      dir: '~8–9 pb pareados',
      body: 'Apenas ~8–9 nucleotídeos do RNA nascente permanecem pareados ao molde de DNA dentro do sítio ativo; atrás da polimerase, a dupla-hélice parental volta a se fechar.'
    },
    cap5: {
      title: "Cap 5' (7-metilguanosina · m⁷Gppp)",
      dir: "Ponta 5' (ligação 5'–5')",
      body: 'Adicionado co-transcricionalmente assim que o pré-RNAm emerge da RNA Pol II: protege contra 5\'-exonucleases e recruta o ribossomo 40S no citoplasma.'
    },
    spliceosome: {
      title: 'Spliceossomo (U1 · U2 · U4/U5/U6 snRNPs)',
      dir: "Sítios 5'-GU · A · AG-3'",
      body: `Complexo ribonucleoproteico dinâmico que reconhece as fronteiras éxon-íntron (doador 5'-GU, ponto de ramificação A e aceptor AG-3') para excisar íntrons com precisão de 1 nucleotídeo.${ctx.altSplice ? ' No Splicing Alternativo ativo, o Éxon 2 (cassete) é pulado (Exon Skipping), gerando outra isoforma proteica!' : ''}`
    },
    lariat: {
      title: 'Intermediário em Laço (Lariat Loop)',
      dir: "Ligação 2'–5' fosfodiéster",
      body: 'O grupo 2\'-OH da adenina do ponto de ramificação (A) ataca o sítio doador 5\'-GU formando um laço covalente 2\'–5\'; em seguida, o éxon a montante se liga ao éxon a jusante e o laço é degradado.'
    },
    polya: {
      title: 'Clivagem AAUAAA + Cauda Poli-A',
      dir: "+AAA...3' (PAP)",
      body: 'CPSF reconhece o sinal poliadenilação (5\'-AAUAAA-3\'), cliva o pré-RNAm e a Poli-A Polimerase (PAP) adiciona ~150–250 adeninas independentes de molde, conferindo estabilidade e exportação nuclear.'
    },
    terminator: {
      title: 'Terminador Rho-Independente (Grampo + Poli-U)',
      dir: 'Dissociação intrínseca',
      body: 'Uma sequência rica em GC forma um grampo (hairpin) estável no RNA nascente que pausa a RNA Polimerase, enquanto o trato fraco rU:dA promove a liberação imediata do transcrito.'
    },
    ctd: {
      title: 'Código de Fosforilação da Cauda CTD (RNA Pol II)',
      dir: 'Ser5P → Ser2P',
      body: 'Na iniciação, TFIIH fosforila Ser5 (CTD-Ser5P), recrutando as enzimas do Cap 5\' (m⁷G). Ao avançar na elongação, P-TEFb eleva Ser2P (CTD-Ser2P), acoplando o spliceossomo co-transcricional e o complexo CPSF/CstF da Poli-A.'
    },
    ejc: {
      title: 'Complexo de Junção Éxon-Éxon (EJC · −20/−24 nt)',
      dir: 'Régua para NMD',
      body: 'Após a excisão do íntron em Lariat, o spliceossomo deposita o marcador proteico EJC ~20–24 nt a montante de cada junção éxon-éxon. Se o ribossomo encontrar um códon STOP prematuro >50–55 nt antes da última EJC, a via NMD (UPF1) degrada o RNAm defeituoso.'
    },
    phosphate: {
      title: 'Grupo Fosfato (PO₄⁻) · Esqueleto Açúcar-Fosfato',
      dir: "Ligação 3'→5'",
      body: "Une covalentemente o carbono 3' de uma pentose ao carbono 5' da pentose seguinte por ligação fosfodiéster, conferindo carga negativa e polaridade química ao DNA e ao RNAm."
    }
  };
  return catalog[kind] || {
    title: m.label,
    dir: "5'→3'",
    body: 'Clique sobre o promotor, RNA Polimerase, bolha, Cap 5\', Spliceossomo ou Cauda Poli-A para detalhes mecanísticos.'
  };
}

export const TX_CHECKPOINTS = [
  {
    id: 'tx-uracil',
    layers: ['basic', 'intermediate'],
    question: 'Durante a transcrição, quando o molde de DNA apresenta Adenina (A), qual base ribonucleotídica é incorporada no RNA nascente?',
    options: [
      'Uracila (U), pois o RNA utiliza U no lugar de Timina (T)',
      'Guanina (G)',
      'Citosina (C)'
    ],
    correct: 0,
    explain: 'No pareamento DNA→RNA: A do molde pareia com U (Uracila), T pareia com A, C pareia com G e G pareia com C.'
  },
  {
    id: 'tx-no-primer',
    layers: ['basic', 'intermediate', 'advanced'],
    question: 'Qual é uma diferença bioquímica fundamental entre a RNA Polimerase II e a DNA Polimerase durante a iniciação?',
    options: [
      'A RNA Polimerase inicia a síntese 5\'→3\' de novo sem precisar de primer pré-existente',
      'A RNA Polimerase sintetiza exclusivamente no sentido 3\'→5\'',
      'A RNA Polimerase exige DnaG Primase e fragmentos de Okazaki'
    ],
    correct: 0,
    explain: 'Diferente das DNA polimerases, a RNA polimerase abre a bolha (~12 pb) e inicia a polimerização 5\'→3\' de novo sem necessidade de primer.'
  },
  {
    id: 'tx-lariat',
    layers: ['intermediate', 'advanced'],
    question: 'Durante o splicing eucariótico pelo Spliceossomo, qual nucleotídeo do íntron inicia o ataque 2\'-OH que forma o laço Lariat?',
    options: [
      'A Guanina do sítio aceptor AG-3\'',
      'A Adenina (A) do ponto de ramificação (branch point), atacando o sítio doador 5\'-GU',
      'A 7-metilguanosina do Cap 5\''
    ],
    correct: 1,
    explain: 'O grupo 2\'-OH da Adenina do ponto de ramificação ataca o fosfodiéster do sítio doador 5\'-GU formando uma ligação covalente 2\'–5\' (Lariat).'
  },
  {
    id: 'tx-alt',
    layers: ['basic', 'intermediate', 'advanced'],
    question: 'Qual é a consequência biológica do Splicing Alternativo (como Exon Skipping)?',
    options: [
      'Um único gene pode gerar múltiplas isoformas proteicas com domínios e funções distintas',
      'Transforma o RNAm diretamente em DNA genômico',
      'Ocorre exclusivamente em bactérias (procariotos) acoplado ao ribossomo 70S'
    ],
    correct: 0,
    explain: 'O splicing alternativo combina éxons de formas distintas por tecido ou estágio, ampliando muito o proteoma a partir do mesmo conjunto de genes.'
  }
];

export const DOGMA_CHECKPOINTS = [
  {
    id: 'dg-flow-comp',
    layers: ['basic', 'intermediate'],
    question: 'Em células eucarióticas, onde ocorre a transcrição (e splicing) antes da tradução nos ribossomos?',
    options: [
      'No núcleo celular; depois o RNAm maduro atravessa o Poro Nuclear (NPC) rumo ao citoplasma',
      'Diretamente dentro do ribossomo citoplasmático, acoplado à replicação',
      'Exclusivamente fora da membrana plasmática'
    ],
    correct: 0,
    explain: 'Nos eucariotos, o envelope nuclear separa fisicamente transcrição/splicing (núcleo) da tradução 80S (citoplasma), filtrando o RNAm maduro pelo NPC.'
  },
  {
    id: 'dg-nc-dir',
    layers: ['basic', 'intermediate', 'advanced'],
    question: 'Qual extremidade da cadeia polipeptídica emerge primeiro pelo túnel de saída do ribossomo?',
    options: [
      'A extremidade N-terminal (iniciador Met ou fMet em procariotos), enquanto o novo aa entra na ponta C-terminal',
      'A extremidade C-terminal emerge livre primeiro',
      'O aminoácido central surge antes das extremidades'
    ],
    correct: 0,
    explain: 'A tradução progride rigorosamente de N→C: o primeiro aminoácido (Met/fMet) fica na ponta N-terminal livre e o último resíduo ligado ao peptidil-tRNA no Sítio P define o C-terminal.'
  },
  {
    id: 'dg-crick-barrier',
    layers: ['intermediate', 'advanced'],
    question: 'O que estabelece a Barreira Central do Dogma Molecular formulada por Francis Crick (1970)?',
    options: [
      'Uma vez transferida para proteína, a informação sequencial NÃO pode retornar a RNA ou DNA (sem tradução reversa)',
      'RNA nunca pode servir de molde para síntese de cDNA',
      'DNA nunca sofre replicação semiconservativa'
    ],
    correct: 0,
    explain: 'Fluxos especiais como Transcrição Reversa (RNA → cDNA) ocorrem em retrovírus, retrons e telomerase; porém, proteína → ácido nucleico jamais ocorre biologicamente.'
  },
  {
    id: 'dg-hbs-cascade',
    layers: ['basic', 'intermediate', 'advanced'],
    question: 'Na Anemia Falciforme (HbS), como uma única troca de base no DNA afeta a fase 5 (4ª ordem)?',
    options: [
      'A mutação passa do DNA para o RNAm (GUG), troca Glutamato por Valina e faz tetrâmeros de HbS formarem fibras',
      'A mutação é corrigida automaticamente pelo Poro Nuclear antes da tradução',
      'Impede completamente a abertura da dupla-hélice na replicação'
    ],
    correct: 0,
    explain: 'O fluxo do Dogma Central propaga fielmente a alteração genética (DNA → RNAm → Val6 hidrofóbica), expondo o sítio que polimeriza a desoxi-HbS em fibras.'
  }
];

export const PROT_CHECKPOINTS = [
  {
    id: 'pr-anfinsen',
    layers: ['basic', 'intermediate', 'advanced'],
    question: 'Ao aquecer uma proteína globular a 85 °C (como cozinhar clara de ovo), o que acontece com suas ligações químicas?',
    options: [
      'As interações fracas da 3ª/2ª ordem se rompem, mas a cadeia de aminoácidos (ligações peptídicas da 1ª ordem) continua 100% intacta',
      'Todos os aminoácidos são quebrados em átomos individuais de carbono e nitrogênio',
      'A sequência genética do DNA volta a se enrolar na proteína'
    ],
    correct: 0,
    explain: 'O calor desnatura o enovelamento nativo (hidrofóbico, pontes H e salinas), porém não tem energia para hidrolisar as ligações peptídicas covalentes da estrutura primária.'
  },
  {
    id: 'pr-alpha-pro',
    layers: ['intermediate', 'advanced'],
    question: 'Por que o aminoácido Prolina (P) atua como "quebrador" de α-hélices clássicas (e estabiliza a hélice do Colágeno)?',
    options: [
      'Seu anel cíclico rígido liga-se ao próprio N amídico, removendo o H doador de ponte de hidrogênio i→i+4 e travando o ângulo φ',
      'Porque forma duas pontes dissulfeto covalentes com a Glicina',
      'Porque possui carga negativa -2 que repele o núcleo apolar'
    ],
    correct: 0,
    explain: 'Sem hidrogênio amídico (N–H) disponível na ligação peptídica, a Prolina interrompe o padrão regular C=O(i)···H–N(i+4) da α-hélice e induz dobras ou hélices PP-II.'
  },
  {
    id: 'pr-insulin-ss',
    layers: ['intermediate', 'advanced'],
    question: 'Na Insulina humana madura, quantas pontes dissulfeto (S–S) ocorrem DENTRO da Cadeia A vs. ENTRE Cadeia A e Cadeia B?',
    options: [
      '1 ponte intracadeia na Cadeia A (CysA6–CysA11) e 2 pontes intercadeia unindo A e B (A7–B7 e A20–B19)',
      '2 pontes intracadeia na Cadeia A e nenhuma ligação com a Cadeia B',
      'Apenas pontes salinas unem a Cadeia A e a Cadeia B'
    ],
    correct: 0,
    explain: 'A Cadeia A (21 aa) possui 4 cisteínas: CysA6–CysA11 formam o único laço intracadeia, enquanto CysA7 e CysA20 ancoram as 2 pontes intercadeia com a Cadeia B.'
  },
  {
    id: 'pr-hbs-beta',
    layers: ['basic', 'intermediate', 'advanced'],
    question: 'Qual interação intermolecular explica a polimerização em fibra da desoxi-HbS e o formato de foice da hemácia?',
    options: [
      'A Val6 (apolar) de uma subunidade β₁ encaixa no bolso hidrofóbico (Phe85/Leu88) da subunidade β₂ do tetrâmero vizinho',
      'Ligação covalente irreversível entre duas cadeias α₁',
      'Quebra das 4 moléculas de Heme com saída do ferro'
    ],
    correct: 0,
    explain: 'Na transição R→T sem O₂, a Valina na posição 6 da globina-β (p.Glu7Val no HGVS antes do corte da Met1) encaixa no bolso β vizinho, gerando fibras rígidas de 14 filamentos.'
  }
];
