/**
 * assets/js/beta/labs_extra.js
 * Módulos completos em 3 camadas:
 * - Heredogramas SVG (4 padrões, legenda, diagnóstico interativo, probabilidade condicional)
 * - Cariótipo Denver (braços p/q, centrômero, bandas G, 8 condições incl. 5p-, Meiose I/II Materna/Paterna)
 * - Matriz de 64 Códons
 * - Modo Desafio (Geradores dinâmicos infinitos + Sobrevivência + Estatísticas)
 */

export const PEDIGREE_PATTERNS = {
  AD: {
    name: 'Autossômica Dominante',
    desc: 'Manifesta-se em todas as gerações (transmissão vertical). Afetados têm ao menos um progenitor afetado; ambos os sexos são igualmente atingidos.',
    recurrence: '50% de chance para cada filho de casal afetado heterozigoto (Aa × aa). Probabilidade condicional de indivíduo não afetado ser portador: 0%.',
    affected: new Set(['I-1', 'II-1', 'II-3', 'III-1']),
    carriers: new Set(),
    genotypes: {
      'I-1': 'Aa', 'I-2': 'aa',
      'II-1': 'Aa', 'II-2': 'aa', 'II-3': 'Aa', 'II-4': 'aa',
      'III-1': 'Aa', 'III-2': 'aa', 'III-3': 'aa', 'III-4': 'aa'
    }
  },
  AR: {
    name: 'Autossômica Recessiva',
    desc: 'Pode saltar gerações. Pais fenotipicamente normais e portadores (Aa × Aa) podem ter filhos afetados (aa) de ambos os sexos (25%).',
    recurrence: '25% afetado (aa) em casal Aa × Aa. Probabilidade condicional (Bayes): um irmão não afetado de afetado (II-1) tem 2/3 (66,7%) de chance de ser portador (Aa).',
    affected: new Set(['II-2', 'III-2']),
    carriers: new Set(['I-1', 'I-2', 'II-3', 'II-4']),
    genotypes: {
      'I-1': 'Aa', 'I-2': 'Aa',
      'II-1': 'AA/Aa', 'II-2': 'aa', 'II-3': 'Aa', 'II-4': 'Aa',
      'III-1': 'AA/Aa', 'III-2': 'aa', 'III-3': 'AA/Aa', 'III-4': 'AA/Aa'
    }
  },
  XR: {
    name: 'Ligada ao X Recessiva',
    desc: 'Predomina em indivíduos do sexo masculino (hemizigotos XᵃY). Não há transmissão pai-para-filho; mães portadoras transmitem a 50% dos filhos homens.',
    recurrence: '50% dos filhos homens afetados e 50% das filhas mulheres portadoras (XᴬXᵃ × XᴬY).',
    affected: new Set(['I-1', 'III-1', 'III-4']),
    carriers: new Set(['II-1', 'II-3']),
    genotypes: {
      'I-1': 'XᵃY', 'I-2': 'XᴬXᴬ',
      'II-1': 'XᴬXᵃ', 'II-2': 'XᴬY', 'II-3': 'XᴬXᵃ', 'II-4': 'XᴬY',
      'III-1': 'XᵃY', 'III-2': 'XᴬXᴬ/XᴬXᵃ', 'III-3': 'XᴬY', 'III-4': 'XᵃY'
    }
  },
  XD: {
    name: 'Ligada ao X Dominante',
    desc: 'Homens afetados transmitem o alelo dominante para 100% de suas filhas mulheres e para 0% de seus filhos homens.',
    recurrence: '100% das filhas de pai afetado (XᴬY × XᵃXᵃ) herdam o fenótipo.',
    affected: new Set(['I-1', 'II-1', 'II-3', 'III-2']),
    carriers: new Set(),
    genotypes: {
      'I-1': 'XᴬY', 'I-2': 'XᵃXᵃ',
      'II-1': 'XᴬXᵃ', 'II-2': 'XᵃY', 'II-3': 'XᴬXᵃ', 'II-4': 'XᵃY',
      'III-1': 'XᵃY', 'III-2': 'XᴬXᵃ', 'III-3': 'XᵃY', 'III-4': 'XᵃXᵃ'
    }
  },
  MT: {
    name: 'Herança Mitocondrial (Materna)',
    desc: 'Transmitida exclusivamente pela linhagem materna (mtDNA do ovócito): mães afetadas transmitem a 100% dos filhos e filhas; pais afetados transmitem a 0%.',
    recurrence: '100% da prole de mãe afetada herda a variante de mtDNA (com expressividade variável por heteroplasmia); 0% da prole de pai afetado.',
    affected: new Set(['I-2', 'II-1', 'II-2', 'II-3', 'III-1', 'III-2', 'III-3', 'III-4']),
    carriers: new Set(),
    genotypes: {
      'I-1': 'mtWT', 'I-2': 'mtMut',
      'II-1': 'mtMut', 'II-2': 'mtMut', 'II-3': 'mtMut', 'II-4': 'mtWT',
      'III-1': 'mtMut', 'III-2': 'mtMut', 'III-3': 'mtMut', 'III-4': 'mtMut'
    }
  }
};

export function computeBayesianCarrierRisk(patternKey, { consang = false, normalSons = 0, qFreq = 0.02 } = {}) {
  const nSons = Math.max(0, Math.min(6, Math.round(Number(normalSons) || 0)));
  const q = Math.max(0.001, Math.min(0.5, Number(qFreq) || 0.02));
  const p = 1 - q;
  if (patternKey === 'AR') {
    const f = consang ? 1 / 16 : 0;
    const riskPop = q * q;
    const riskConsang = q * q + f * p * q;
    const fold = riskPop > 0 ? (riskConsang / riskPop).toFixed(1) : '1.0';
    const base = 'Bayes (II-1 não afetado com irmão aa): P(Aa | não-aa) = 2/3 (66,7%).';
    return consang
      ? `${base} Com consanguinidade (F = 1/16, q = ${q}): risco aa sobe de ${(riskPop * 100).toFixed(2)}% para ${(riskConsang * 100).toFixed(2)}% (${fold}× maior).`
      : `${base} Na população geral (q = ${q}), homozigose q² = ${(riskPop * 100).toFixed(2)}% e portadores 2pq = ${(2 * p * q * 100).toFixed(1)}%.`;
  }
  if (patternKey === 'XR') {
    // P(portadora | n filhos homens normais) = (0.5 * 0.5^n) / (0.5 * 0.5^n + 0.5) = 1 / (1 + 2^n)
    const post = 1 / (1 + Math.pow(2, nSons));
    const childRisk = post * 0.25;
    return `Bayes XR (mãe com risco a priori 50% e ${nSons} filho${nSons === 1 ? '' : 's'} homem${nSons === 1 ? '' : 'ns'} normal${nSons === 1 ? '' : 'is'}): P(portadora XᴬXᵃ) = ${(post * 100).toFixed(1)}% · Risco de próximo filho afetado = ${(childRisk * 100).toFixed(1)}%.`;
  }
  if (patternKey === 'MT') {
    return 'Herança não-mendeliana (mtDNA): probabilidade de transmissão materna ≈ 100% (risco clínico depende do limiar de heteroplasmia tecidual); transmissão paterna = 0%.';
  }
  return PEDIGREE_PATTERNS[patternKey]?.recurrence || '';
}

export function renderPedigreeSvg(patternKey, options = {}) {
  const { showGenotypes = true, showCarriers = true, showProband = true, consang = false } = options;
  const pat = PEDIGREE_PATTERNS[patternKey] || PEDIGREE_PATTERNS.AR;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 560 280');
  const probandId = patternKey === 'AR' || patternKey === 'XD' ? 'III-2' : 'III-1';

  const nodes = [
    { id: 'I-1', x: 180, y: 44, sex: 'M' },
    { id: 'I-2', x: 320, y: 44, sex: 'F' },
    { id: 'II-1', x: 100, y: 136, sex: 'F' },
    { id: 'II-2', x: 190, y: 136, sex: 'M' },
    { id: 'II-3', x: 290, y: 136, sex: 'F' },
    { id: 'II-4', x: 400, y: 136, sex: 'M' },
    { id: 'III-1', x: 220, y: 228, sex: 'M' },
    { id: 'III-2', x: 300, y: 228, sex: 'F' },
    { id: 'III-3', x: 380, y: 228, sex: 'M' },
    { id: 'III-4', x: 460, y: 228, sex: 'M' }
  ];

  const lines = [
    [198, 44, 302, 44],
    [250, 44, 250, 92],
    [100, 92, 290, 92],
    [100, 92, 100, 118],
    [190, 92, 190, 118],
    [290, 92, 290, 118],
    [308, 136, 382, 136],
    [345, 136, 345, 184],
    [220, 184, 460, 184],
    [220, 184, 220, 210],
    [300, 184, 300, 210],
    [380, 184, 380, 210],
    [460, 184, 460, 210]
  ];

  lines.forEach(([x1, y1, x2, y2]) => {
    const l = document.createElementNS(svgNS, 'line');
    l.setAttribute('x1', x1); l.setAttribute('y1', y1);
    l.setAttribute('x2', x2); l.setAttribute('y2', y2);
    l.setAttribute('stroke', 'currentColor');
    l.setAttribute('stroke-opacity', '0.55');
    l.setAttribute('stroke-width', '2');
    svg.appendChild(l);
  });

  if (consang) {
    // Barra dupla de consanguinidade (=) entre II-3 e II-4 + arco indicando ancestral comum (primos de 1º grau)
    const dup = document.createElementNS(svgNS, 'line');
    dup.setAttribute('x1', '308'); dup.setAttribute('y1', '141');
    dup.setAttribute('x2', '382'); dup.setAttribute('y2', '141');
    dup.setAttribute('stroke', 'var(--danger)');
    dup.setAttribute('stroke-width', '2');
    svg.appendChild(dup);
    const ancPath = document.createElementNS(svgNS, 'path');
    ancPath.setAttribute('d', 'M 290 118 C 312 68, 378 68, 400 118');
    ancPath.setAttribute('fill', 'none');
    ancPath.setAttribute('stroke', 'var(--danger)');
    ancPath.setAttribute('stroke-width', '1.4');
    ancPath.setAttribute('stroke-dasharray', '4 3');
    ancPath.setAttribute('opacity', '0.78');
    svg.appendChild(ancPath);
    const ancLbl = document.createElementNS(svgNS, 'text');
    ancLbl.setAttribute('x', '345'); ancLbl.setAttribute('y', '79');
    ancLbl.setAttribute('text-anchor', 'middle');
    ancLbl.setAttribute('font-size', '8.2');
    ancLbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
    ancLbl.setAttribute('fill', 'var(--danger)');
    ancLbl.textContent = 'Ancestral comum';
    svg.appendChild(ancLbl);
    const fTag = document.createElementNS(svgNS, 'text');
    fTag.setAttribute('x', '345'); fTag.setAttribute('y', '128');
    fTag.setAttribute('text-anchor', 'middle');
    fTag.setAttribute('font-size', '9');
    fTag.setAttribute('font-weight', '700');
    fTag.setAttribute('font-family', 'IBM Plex Mono, monospace');
    fTag.setAttribute('fill', 'var(--danger)');
    fTag.textContent = 'F=1/16';
    svg.appendChild(fTag);
  }

  nodes.forEach((n) => {
    const isAff = pat.affected.has(n.id);
    const isCar = showCarriers && pat.carriers.has(n.id);
    if (n.sex === 'M') {
      const r = document.createElementNS(svgNS, 'rect');
      r.setAttribute('x', n.x - 16); r.setAttribute('y', n.y - 16);
      r.setAttribute('width', 32); r.setAttribute('height', 32);
      r.setAttribute('rx', 4);
      r.setAttribute('fill', isAff ? 'var(--accent)' : 'var(--surface)');
      r.setAttribute('stroke', 'currentColor');
      r.setAttribute('stroke-width', '2');
      svg.appendChild(r);
    } else {
      const c = document.createElementNS(svgNS, 'circle');
      c.setAttribute('cx', n.x); c.setAttribute('cy', n.y);
      c.setAttribute('r', 16);
      c.setAttribute('fill', isAff ? 'var(--accent)' : 'var(--surface)');
      c.setAttribute('stroke', 'currentColor');
      c.setAttribute('stroke-width', '2');
      svg.appendChild(c);
    }

    if (isCar && !isAff) {
      const dot = document.createElementNS(svgNS, 'circle');
      dot.setAttribute('cx', n.x); dot.setAttribute('cy', n.y);
      dot.setAttribute('r', 5);
      dot.setAttribute('fill', 'var(--accent)');
      svg.appendChild(dot);
    }

    if (showProband && n.id === probandId) {
      const arrow = document.createElementNS(svgNS, 'text');
      arrow.setAttribute('x', n.x - 24);
      arrow.setAttribute('y', n.y + 18);
      arrow.setAttribute('font-size', '14');
      arrow.setAttribute('font-weight', '700');
      arrow.setAttribute('fill', 'var(--danger)');
      arrow.textContent = '↗';
      svg.appendChild(arrow);
    }

    const lbl = document.createElementNS(svgNS, 'text');
    lbl.setAttribute('x', n.x); lbl.setAttribute('y', n.y + 30);
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('font-size', '10.5');
    lbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
    lbl.setAttribute('fill', 'currentColor');
    lbl.textContent = showGenotypes ? `${n.id} (${pat.genotypes[n.id]})` : n.id;
    svg.appendChild(lbl);
  });

  return svg;
}

export const KARYOTYPE_CONDITIONS = {
  normal_m: { name: 'Normal Masculino', iscn: '46, XY', extra: null, delPair: null, sex: ['X', 'Y'], desc: 'Cariótipo euploide masculino padrão com 22 pares de autossomos e par sexual XY.' },
  normal_f: { name: 'Normal Feminino', iscn: '46, XX', extra: null, delPair: null, sex: ['X', 'X'], desc: 'Cariótipo euploide feminino padrão com 22 pares de autossomos e par sexual XX.' },
  down: { name: 'Síndrome de Down', iscn: '47, XX/XY, +21', extra: 21, delPair: null, sex: ['X', 'Y'], desc: 'Trissomia do cromossomo 21 (Grupo G, acrocêntrico), geralmente decorrente de não-disjunção na Meiose I materna.' },
  edwards: { name: 'Síndrome de Edwards', iscn: '47, XX/XY, +18', extra: 18, delPair: null, sex: ['X', 'X'], desc: 'Trissomia do cromossomo 18 (Grupo E, submetacêntrico), associada a alterações cardíacas e neuromotoras severas.' },
  patau: { name: 'Síndrome de Patau', iscn: '47, XX/XY, +13', extra: 13, delPair: null, sex: ['X', 'Y'], desc: 'Trissomia do cromossomo 13 (Grupo D, acrocêntrico), causada por não-disjunção meiótica.' },
  turner: { name: 'Síndrome de Turner', iscn: '45, X', extra: null, delPair: null, sex: ['X'], desc: 'Monossomia do cromossomo X (única monossomia viável na espécie humana).' },
  klinefelter: { name: 'Síndrome de Klinefelter', iscn: '47, XXY', extra: null, delPair: null, sex: ['X', 'X', 'Y'], desc: 'Trissomia sexual XXY resultante de não-disjunção em gametas paternos (XY) ou maternos (XX).' },
  criduchat: { name: 'Síndrome de Cri-du-Chat', iscn: '46, XX, del(5p)', extra: null, delPair: 5, sex: ['X', 'X'], desc: 'Anomalia estrutural por deleção terminal do braço curto (p) de um dos cromossomos do par 5 (Grupo B).' },
  philadelphia: { name: 'Cromossomo Filadélfia (LMC)', iscn: '46, XY, t(9;22)(q34;q11)', extra: null, delPair: null, translocPairs: [9, 22], sex: ['X', 'Y'], desc: 'Translocação recíproca balanceada entre os braços longos dos cromossomos 9 e 22, criando o gene de fusão oncogênico BCR-ABL1 (tirosina quinase constitutiva) na Leucemia Mieloide Crônica.' },
  robertsonian: { name: 'Portador Translocação Robertsoniana', iscn: '45, XX, rob(14;21)(q10;q10)', extra: null, delPair: null, translocPairs: [14, 21], sex: ['X', 'X'], desc: 'Fusão cêntrica dos braços longos de dois acrocêntricos (14 e 21). Portador fenotipicamente normal (45 cromossomos), mas com risco reprodutivo (~10–15%) de prole com Síndrome de Down por translocação.' }
};

export const DENVER_GROUPS = [
  { group: 'A', pairs: [1, 2, 3], h: 54, morph: 'Metacêntrico', pRatio: 0.48 },
  { group: 'B', pairs: [4, 5], h: 48, morph: 'Submetacêntrico', pRatio: 0.30 },
  { group: 'C', pairs: [6, 7, 8, 9, 10, 11, 12], h: 40, morph: 'Submetacêntrico', pRatio: 0.34 },
  { group: 'D', pairs: [13, 14, 15], h: 34, morph: 'Acrocêntrico', pRatio: 0.14 },
  { group: 'E', pairs: [16, 17, 18], h: 29, morph: 'Submetacêntrico', pRatio: 0.32 },
  { group: 'F', pairs: [19, 20], h: 24, morph: 'Metacêntrico', pRatio: 0.46 },
  { group: 'G', pairs: [21, 22], h: 20, morph: 'Acrocêntrico', pRatio: 0.16 }
];

export function simulateNondisjunction(phase = 'meiosis1', origin = 'maternal') {
  if (origin === 'paternal') {
    if (phase === 'meiosis1') {
      return {
        gametes: ['XY (n+1)', 'XY (n+1)', '0 (n-1)', '0 (n-1)'],
        zygotes: '50% Klinefelter (47, XXY) · 50% Turner (45, X) · 0% Normais'
      };
    }
    return {
      gametes: ['X (n)', 'X (n)', 'YY (n+1)', '0 (n-1)'],
      zygotes: '50% Normais (46, XX) · 25% Síndrome XYY (47, XYY) · 25% Turner (45, X)'
    };
  }
  if (phase === 'meiosis1') {
    return {
      gametes: ['n + 1 (Dissômico)', 'n + 1 (Dissômico)', 'n - 1 (Nulissômico)', 'n - 1 (Nulissômico)'],
      zygotes: '50% Trissomia (2n+1) · 50% Monossomia (2n-1) · 0% Normais'
    };
  }
  return {
    gametes: ['n (Normal)', 'n (Normal)', 'n + 1 (Dissômico)', 'n - 1 (Nulissômico)'],
    zygotes: '50% Normais (2n) · 25% Trissomia (2n+1) · 25% Monossomia (2n-1)'
  };
}

export const CODON_64 = {
  UUU:'Phe', UUC:'Phe', UUA:'Leu', UUG:'Leu', CUU:'Leu', CUC:'Leu', CUA:'Leu', CUG:'Leu',
  AUU:'Ile', AUC:'Ile', AUA:'Ile', AUG:'Met*', GUU:'Val', GUC:'Val', GUA:'Val', GUG:'Val',
  UCU:'Ser', UCC:'Ser', UCA:'Ser', UCG:'Ser', CCU:'Pro', CCC:'Pro', CCA:'Pro', CCG:'Pro',
  ACU:'Thr', ACC:'Thr', ACA:'Thr', ACG:'Thr', GCU:'Ala', GCC:'Ala', GCA:'Ala', GCG:'Ala',
  UAU:'Tyr', UAC:'Tyr', UAA:'STOP', UAG:'STOP', CAU:'His', CAC:'His', CAA:'Gln', CAG:'Gln',
  AAU:'Asn', AAC:'Asn', AAA:'Lys', AAG:'Lys', GAU:'Asp', GAC:'Asp', GAA:'Glu', GAG:'Glu',
  UGU:'Cys', UGC:'Cys', UGA:'STOP', UGG:'Trp', CGU:'Arg', CGC:'Arg', CGA:'Arg', CGG:'Arg',
  AGU:'Ser', AGC:'Ser', AGA:'Arg', AGG:'Arg', GGU:'Gly', GGC:'Gly', GGA:'Gly', GGG:'Gly'
};

export const QUIZ_BANK = [
  { cat: 'molecular', q: 'Um códon UAG surgiu no meio do éxon 2 do gene HBB. Qual o tipo de mutação?', opts: ['Silenciosa', 'Missense', 'Nonsense', 'Stoploss'], ans: 2 },
  { cat: 'molecular', q: 'Na fita molde de DNA 3\'-TAC-5\', qual é o RNAm transcrito e o aminoácido?', opts: ['5\'-AUG-3\' → Metionina', '5\'-UAC-3\' → Tirosina', '5\'-GUA-3\' → Valina', '5\'-CAU-3\' → Histidina'], ans: 0 },
  { cat: 'mendel', q: 'No cruzamento AaBb × AaBb sem epistasia, qual a proporção fenotípica esperada?', opts: ['9:3:4', '9:3:3:1', '12:3:1', '3:1'], ans: 1 },
  { cat: 'mendel', q: 'Qual proporção fenotípica caracteriza a Epistasia Recessiva?', opts: ['15:1', '9:7', '9:3:4', '12:3:1'], ans: 2 },
  { cat: 'pedigree', q: 'Um homem afetado transmite a característica para 100% de suas filhas e 0% de seus filhos. O padrão é:', opts: ['Autossômica Recessiva', 'Ligada ao X Dominante', 'Ligada ao X Recessiva', 'Mitocondrial'], ans: 1 },
  { cat: 'popgen', q: 'Em equilíbrio de Hardy-Weinberg, se q = 0,3, qual a frequência esperada de heterozigotos (2pq)?', opts: ['0,09', '0,21', '0,42', '0,49'], ans: 2 },
  { cat: 'karyotype', q: 'Qual a notação ISCN correta para uma mulher com Síndrome de Turner?', opts: ['47, XX, +21', '45, X', '47, XXY', '46, XY'], ans: 1 }
];

export function generateDynamicQuestion(cat = 'all') {
  const cats = ['molecular', 'popgen'];
  const chosen = cat === 'all' ? cats[Math.floor(Math.random() * cats.length)] : cat;

  if (chosen === 'molecular') {
    const keys = Object.keys(CODON_64);
    const codon = keys[Math.floor(Math.random() * keys.length)];
    const ansAa = CODON_64[codon];
    const pool = [...new Set(Object.values(CODON_64))].filter(x => x !== ansAa);
    const distractors = [];
    while (distractors.length < 3) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (!distractors.includes(pick)) distractors.push(pick);
    }
    const opts = [ansAa, ...distractors].sort(() => Math.random() - 0.5);
    return {
      cat: 'molecular',
      q: `[Gerada] Qual aminoácido (ou sinal) corresponde ao códon de RNAm 5'-${codon}-3'?`,
      opts,
      ans: opts.indexOf(ansAa)
    };
  }

  if (chosen === 'popgen') {
    const q = Number((0.1 + Math.floor(Math.random() * 4) * 0.1).toFixed(1));
    const p = Number((1 - q).toFixed(1));
    const het = Number((2 * p * q).toFixed(2));
    const opts = [het.toFixed(2), (p * p).toFixed(2), (q * q).toFixed(2), (p * q).toFixed(2)]
      .filter((v, i, a) => a.indexOf(v) === i);
    while (opts.length < 4) opts.push((Math.random() * 0.5).toFixed(2));
    const sorted = opts.sort(() => Math.random() - 0.5);
    return {
      cat: 'popgen',
      q: `[Gerada] Em equilíbrio de Hardy-Weinberg com q = ${q}, qual a frequência esperada de heterozigotos (2pq)?`,
      opts: sorted,
      ans: sorted.indexOf(het.toFixed(2))
    };
  }

  const filtered = cat === 'all' ? QUIZ_BANK : QUIZ_BANK.filter(x => x.cat === cat);
  return filtered[Math.floor(Math.random() * filtered.length)] || QUIZ_BANK[0];
}
