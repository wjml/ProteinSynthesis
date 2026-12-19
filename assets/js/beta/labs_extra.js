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
      'III-1': 'XᵃY', 'III-2': 'XᴬXᵃ', 'III-3': 'XᵃY', 'III-4': 'XᵃY'
    }
  },
  MT: {
    name: 'Herança Mitocondrial (Materna)',
    desc: 'Transmitida exclusivamente pela linhagem materna (mtDNA do ovócito): mães afetadas transmitem a 100% dos filhos e filhas; pais afetados (ex.: II-2 → III-5, III-6) transmitem a 0%.',
    recurrence: '100% da prole de mãe afetada herda a variante de mtDNA (expressividade variável por heteroplasmia); 0% da prole de pai afetado.',
    affected: new Set(['I-2', 'II-1', 'II-2', 'II-3', 'III-1', 'III-2', 'III-3', 'III-4']),
    carriers: new Set(),
    genotypes: {
      'I-1': 'mtWT', 'I-2': 'mtMut',
      'II-1': 'mtMut', 'II-2': 'mtMut', 'II-5': 'mtWT', 'II-3': 'mtMut', 'II-4': 'mtWT',
      'III-5': 'mtWT', 'III-6': 'mtWT',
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
      ? `${base} Prole de primos de 1º grau (F = 1/16, q = ${q}): risco populacional a priori aa sobe de ${(riskPop * 100).toFixed(2)}% para ${(riskConsang * 100).toFixed(2)}% (${fold}× maior; entre portadores obrigatórios Aa×Aa permanece 25%).`
      : `${base} Na população geral (q = ${q}), homozigose q² = ${(riskPop * 100).toFixed(2)}% e portadores 2pq = ${(2 * p * q * 100).toFixed(1)}%.`;
  }
  if (patternKey === 'XR') {
    // P(portadora | n filhos homens normais) = (0.5 * 0.5^n) / (0.5 * 0.5^n + 0.5) = 1 / (1 + 2^n)
    const post = 1 / (1 + Math.pow(2, nSons));
    const pregRisk = post * 0.25;
    const maleRisk = post * 0.5;
    return `Bayes XR (risco a priori 50% · ${nSons} filho${nSons === 1 ? '' : 's'} homem${nSons === 1 ? '' : 'ns'} normal${nSons === 1 ? '' : 'is'}): P(portadora XᴬXᵃ) = ${(post * 100).toFixed(1)}% · Risco/gestação = ${(pregRisk * 100).toFixed(1)}% · Feto masculino = ${(maleRisk * 100).toFixed(1)}%.`;
  }
  if (patternKey === 'MT') {
    return 'Herança não-mendeliana (mtDNA): transmissão materna ≈ 100% (limiar de heteroplasmia tecidual); transmissão paterna (II-2 → III-5/III-6) = 0%.';
  }
  return PEDIGREE_PATTERNS[patternKey]?.recurrence || '';
}

export function renderPedigreeSvg(patternKey, options = {}) {
  const { showGenotypes = true, showCarriers = true, showProband = true, consang = false } = options;
  const pat = PEDIGREE_PATTERNS[patternKey] || PEDIGREE_PATTERNS.AR;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  const isMt = patternKey === 'MT';
  svg.setAttribute('viewBox', '0 0 640 302');
  const probandId = patternKey === 'AR' || patternKey === 'XD' ? 'III-2' : 'III-1';

  const nodes = isMt
    ? [
        { id: 'I-1', x: 230, y: 40, sex: 'M' },
        { id: 'I-2', x: 380, y: 40, sex: 'F' },
        { id: 'II-1', x: 86, y: 132, sex: 'F' },
        { id: 'II-2', x: 184, y: 132, sex: 'M' },
        { id: 'II-5', x: 266, y: 132, sex: 'F' },
        { id: 'II-3', x: 392, y: 132, sex: 'F' },
        { id: 'II-4', x: 492, y: 132, sex: 'M' },
        { id: 'III-5', x: 184, y: 230, sex: 'M' },
        { id: 'III-6', x: 266, y: 230, sex: 'F' },
        { id: 'III-1', x: 356, y: 230, sex: 'M' },
        { id: 'III-2', x: 432, y: 230, sex: 'F' },
        { id: 'III-3', x: 508, y: 230, sex: 'M' },
        { id: 'III-4', x: 584, y: 230, sex: 'M' }
      ]
    : [
        { id: 'I-1', x: 210, y: 40, sex: 'M' },
        { id: 'I-2', x: 370, y: 40, sex: 'F' },
        { id: 'II-1', x: 118, y: 132, sex: 'F' },
        { id: 'II-2', x: 224, y: 132, sex: 'M' },
        { id: 'II-3', x: 340, y: 132, sex: 'F' },
        { id: 'II-4', x: 468, y: 132, sex: 'M' },
        { id: 'III-1', x: 244, y: 230, sex: 'M' },
        { id: 'III-2', x: 350, y: 230, sex: 'F' },
        { id: 'III-3', x: 456, y: 230, sex: 'M' },
        { id: 'III-4', x: 562, y: 230, sex: 'M' }
      ];

  const lines = isMt
    ? [
        [248, 40, 362, 40],
        [305, 40, 305, 88],
        [86, 88, 392, 88],
        [86, 88, 86, 114],
        [184, 88, 184, 114],
        [392, 88, 392, 114],
        [202, 132, 248, 132],
        [225, 132, 225, 182],
        [184, 182, 266, 182],
        [184, 182, 184, 212],
        [266, 182, 266, 212],
        [410, 132, 474, 132],
        [442, 132, 442, 182],
        [356, 182, 584, 182],
        [356, 182, 356, 212],
        [432, 182, 432, 212],
        [508, 182, 508, 212],
        [584, 182, 584, 212]
      ]
    : [
        [228, 40, 352, 40],
        [290, 40, 290, 88],
        [118, 88, 340, 88],
        [118, 88, 118, 114],
        [224, 88, 224, 114],
        [340, 88, 340, 114],
        [358, 132, 450, 132],
        [404, 132, 404, 182],
        [244, 182, 562, 182],
        [244, 182, 244, 212],
        [350, 182, 350, 212],
        [456, 182, 456, 212],
        [562, 182, 562, 212]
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

  // Numerais romanos de geração (padrão NSGC) na margem esquerda
  [['I', 44], ['II', 136], ['III', 234]].forEach(([rom, ry]) => {
    const gTxt = document.createElementNS(svgNS, 'text');
    gTxt.setAttribute('x', '18'); gTxt.setAttribute('y', String(ry));
    gTxt.setAttribute('font-size', '11'); gTxt.setAttribute('font-weight', '800');
    gTxt.setAttribute('font-family', 'IBM Plex Mono, monospace');
    gTxt.setAttribute('fill', 'var(--muted)');
    gTxt.textContent = rom;
    svg.appendChild(gTxt);
  });

  if (consang && !isMt) {
    // Barra dupla de consanguinidade (=) entre II-3 e II-4 + arco ancestral comum livre de I-2 + F=1/16 na Prole III
    const xL = 358;
    const xR = 450;
    const xM = (xL + xR) / 2;
    const dup = document.createElementNS(svgNS, 'line');
    dup.setAttribute('x1', String(xL)); dup.setAttribute('y1', '137');
    dup.setAttribute('x2', String(xR)); dup.setAttribute('y2', '137');
    dup.setAttribute('stroke', 'var(--danger)');
    dup.setAttribute('stroke-width', '2');
    svg.appendChild(dup);
    const ancPath = document.createElementNS(svgNS, 'path');
    ancPath.setAttribute('d', `M ${xL - 12} 116 C ${xM - 24} 92, ${xM + 24} 92, ${xR + 12} 116`);
    ancPath.setAttribute('fill', 'none');
    ancPath.setAttribute('stroke', 'var(--danger)');
    ancPath.setAttribute('stroke-width', '1.4');
    ancPath.setAttribute('stroke-dasharray', '4 3');
    ancPath.setAttribute('opacity', '0.85');
    svg.appendChild(ancPath);
    const ancLbl = document.createElementNS(svgNS, 'text');
    ancLbl.setAttribute('x', String(xM + 68)); ancLbl.setAttribute('y', '104');
    ancLbl.setAttribute('text-anchor', 'middle');
    ancLbl.setAttribute('font-size', '7.8');
    ancLbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
    ancLbl.setAttribute('fill', 'var(--danger)');
    ancLbl.textContent = 'Primos (ancestral comum)';
    svg.appendChild(ancLbl);
    const fTag = document.createElementNS(svgNS, 'text');
    fTag.setAttribute('x', String(xM)); fTag.setAttribute('y', '175');
    fTag.setAttribute('text-anchor', 'middle');
    fTag.setAttribute('font-size', '8.6');
    fTag.setAttribute('font-weight', '700');
    fTag.setAttribute('font-family', 'IBM Plex Mono, monospace');
    fTag.setAttribute('fill', 'var(--danger)');
    fTag.textContent = 'Prole III: F=1/16';
    svg.appendChild(fTag);
  } else if (consang && isMt) {
    const mtNote = document.createElementNS(svgNS, 'text');
    mtNote.setAttribute('x', '320'); mtNote.setAttribute('y', '292');
    mtNote.setAttribute('text-anchor', 'middle');
    mtNote.setAttribute('font-size', '8.0');
    mtNote.setAttribute('font-family', 'IBM Plex Mono, monospace');
    mtNote.setAttribute('fill', 'var(--muted)');
    mtNote.textContent = 'Nota: consanguinidade não altera a transmissão estritamente materna do mtDNA.';
    svg.appendChild(mtNote);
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
      // Seta vetorial NSGC de probando (P)
      const pLine = document.createElementNS(svgNS, 'line');
      pLine.setAttribute('x1', String(n.x - 32)); pLine.setAttribute('y1', String(n.y + 24));
      pLine.setAttribute('x2', String(n.x - 19)); pLine.setAttribute('y2', String(n.y + 11));
      pLine.setAttribute('stroke', 'var(--danger)'); pLine.setAttribute('stroke-width', '2.2');
      svg.appendChild(pLine);
      const pHead = document.createElementNS(svgNS, 'polygon');
      pHead.setAttribute('points', `${n.x - 18},${n.y + 10} ${n.x - 25},${n.y + 11} ${n.x - 19},${n.y + 17}`);
      pHead.setAttribute('fill', 'var(--danger)');
      svg.appendChild(pHead);
      const pTxt = document.createElementNS(svgNS, 'text');
      pTxt.setAttribute('x', String(n.x - 38)); pTxt.setAttribute('y', String(n.y + 29));
      pTxt.setAttribute('font-size', '8.5'); pTxt.setAttribute('font-weight', '800');
      pTxt.setAttribute('font-family', 'IBM Plex Mono, monospace'); pTxt.setAttribute('fill', 'var(--danger)');
      pTxt.textContent = 'P';
      svg.appendChild(pTxt);
    }

    // Rótulo em 2 linhas (<tspan>) eliminando qualquer colisão horizontal em III-3/III-4 e XR!
    const lbl = document.createElementNS(svgNS, 'text');
    lbl.setAttribute('x', n.x); lbl.setAttribute('y', n.y + 29);
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('font-size', '9.8');
    lbl.setAttribute('font-weight', '700');
    lbl.setAttribute('font-family', 'IBM Plex Mono, monospace');
    lbl.setAttribute('fill', 'currentColor');
    const tId = document.createElementNS(svgNS, 'tspan');
    tId.setAttribute('x', n.x);
    tId.textContent = n.id;
    lbl.appendChild(tId);
    if (showGenotypes && pat.genotypes[n.id]) {
      const tGeno = document.createElementNS(svgNS, 'tspan');
      tGeno.setAttribute('x', n.x);
      tGeno.setAttribute('dy', '12.5');
      tGeno.setAttribute('font-size', '8.8');
      tGeno.setAttribute('font-weight', '600');
      tGeno.textContent = `(${pat.genotypes[n.id]})`;
      lbl.appendChild(tGeno);
    }
    svg.appendChild(lbl);
  });

  return svg;
}

export const KARYOTYPE_CONDITIONS = {
  normal_m: { name: 'Normal Masculino', iscn: '46,XY', extra: null, delPair: null, sex: ['X', 'Y'], desc: 'Cariótipo euploide masculino padrão com 22 pares de autossomos e par sexual XY.' },
  normal_f: { name: 'Normal Feminino', iscn: '46,XX', extra: null, delPair: null, sex: ['X', 'X'], desc: 'Cariótipo euploide feminino padrão com 22 pares de autossomos e par sexual XX.' },
  down: { name: 'Síndrome de Down', iscn: '47,XY,+21', extra: 21, delPair: null, sex: ['X', 'Y'], desc: 'Trissomia livre do cromossomo 21 (Grupo G, acrocêntrico; sexo pode ser XX ou XY), geralmente decorrente de não-disjunção na Meiose I materna.' },
  edwards: { name: 'Síndrome de Edwards', iscn: '47,XX,+18', extra: 18, delPair: null, sex: ['X', 'X'], desc: 'Trissomia livre do cromossomo 18 (Grupo E, submetacêntrico; sexo pode ser XX ou XY), associada a alterações cardíacas e neuromotoras severas.' },
  patau: { name: 'Síndrome de Patau', iscn: '47,XY,+13', extra: 13, delPair: null, sex: ['X', 'Y'], desc: 'Trissomia livre do cromossomo 13 (Grupo D, acrocêntrico; sexo pode ser XX ou XY), causada por não-disjunção meiótica.' },
  turner: { name: 'Síndrome de Turner', iscn: '45,X', extra: null, delPair: null, sex: ['X'], desc: 'Monossomia do cromossomo X (única monossomia viável na espécie humana).' },
  klinefelter: { name: 'Síndrome de Klinefelter', iscn: '47,XXY', extra: null, delPair: null, sex: ['X', 'X', 'Y'], desc: 'Trissomia sexual XXY resultante de não-disjunção em gametas paternos (XY) ou maternos (XX).' },
  criduchat: { name: 'Síndrome de Cri-du-Chat', iscn: '46,XX,del(5)(p15)', extra: null, delPair: 5, sex: ['X', 'X'], desc: 'Anomalia estrutural por deleção terminal do braço curto (p) de um dos cromossomos do par 5 (Grupo B).' },
  philadelphia: { name: 'Cromossomo Filadélfia (LMC)', iscn: '46,XY,t(9;22)(q34;q11)', extra: null, delPair: null, translocPairs: [9, 22], translocLabel: 'Translocação recíproca t(9;22)(q34;q11)', sex: ['X', 'Y'], desc: 'Translocação recíproca balanceada entre os braços longos dos cromossomos 9 e 22 (der(9) alongado e der(22) Filadélfia encurtado), criando o gene de fusão oncogênico BCR-ABL1 na LMC.' },
  robertsonian: { name: 'Portador Translocação Robertsoniana', iscn: '45,XX,rob(14;21)(q10;q10)', extra: null, delPair: null, translocPairs: [14, 21], robFusion: [14, 21], translocLabel: 'Fusão cêntrica rob(14;21)(q10;q10)', sex: ['X', 'X'], desc: 'Fusão cêntrica dos braços longos de dois acrocêntricos (14 e 21) formando 1 cromossomo derivado der(14;21): total de 45 cromossomos. Portador fenotipicamente normal, com risco (~10–15%) de prole com Síndrome de Down por translocação.' }
};

export const DENVER_GROUPS = [
  { group: 'A', pairs: [1, 2, 3], h: 54, morph: 'Metacêntrico (2: Submetacêntrico)', pRatio: 0.48 },
  { group: 'B', pairs: [4, 5], h: 48, morph: 'Submetacêntrico', pRatio: 0.30 },
  { group: 'C', pairs: [6, 7, 8, 9, 10, 11, 12], h: 40, morph: 'Submetacêntrico', pRatio: 0.34 },
  { group: 'D', pairs: [13, 14, 15], h: 34, morph: 'Acrocêntrico (c/ satélites NOR)', pRatio: 0.14 },
  { group: 'E', pairs: [16, 17, 18], h: 29, morph: 'Submetacêntrico (16: Metacêntrico)', pRatio: 0.32 },
  { group: 'F', pairs: [19, 20], h: 24, morph: 'Metacêntrico', pRatio: 0.46 },
  { group: 'G', pairs: [21, 22], h: 20, morph: 'Acrocêntrico (c/ satélites NOR)', pRatio: 0.16 }
];

export function simulateNondisjunction(phase = 'meiosis1', origin = 'maternal') {
  if (origin === 'paternal') {
    if (phase === 'meiosis1') {
      return {
        gametes: ['XY (n+1)', 'XY (n+1)', '0 (n-1)', '0 (n-1)'],
        zygotes: '50% Klinefelter (47,XXY) · 50% Turner (45,X) · 0% Normais'
      };
    }
    return {
      gametes: ['X (n)', 'X (n)', 'YY (n+1)', '0 (n-1)'],
      zygotes: 'No espermatócito II Y: 50% normais (46,XX) · 25% 47,XYY · 25% Turner (45,X) (ou, se no espermatócito II X: gametas XX (n+1) geram 25% Trissomia X 47,XXX)'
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
    zygotes: 'No ovócito II viável (não-disjunção M-II): 50% Trissomia (2n+1) · 50% Monossomia (2n−1) · 0% Normais (os 2 produtos n derivam do 1º corpúsculo polar)'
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
