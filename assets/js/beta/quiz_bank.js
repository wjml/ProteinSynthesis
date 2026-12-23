/**
 * assets/js/beta/quiz_bank.js
 * Banco completo de questões estáticas (revisadas cientificamente do clássico + Beta)
 * e geradores dinâmicos multi-categoria para o Modo Desafio (Avaliação).
 */

import { CODONS, generateRandomCodingDna } from './bio.js';
import { computePunnett } from './labs.js';
import { PEDIGREE_PATTERNS, renderPedigreeSvg, KARYOTYPE_CONDITIONS, DENVER_GROUPS } from './labs_extra.js';
import { renderKaryotypePreviewPairs } from './visuals_labs.js';

import { STATIC_QUIZ_BANK_CORE } from './quiz_bank_static_core.js';
import { STATIC_QUIZ_BANK_CLINICAL } from './quiz_bank_static_clinical.js';

export const STATIC_QUIZ_BANK = [
  ...STATIC_QUIZ_BANK_CORE,
  ...STATIC_QUIZ_BANK_CLINICAL
];

export function getQuizHint(item) {
  if (!item) return '';
  if (item.hint) return item.hint;
  const txt = `${item.q || ''} ${item.exp || ''}`;
  const kwRules = [
    [/Chargaff|%A|%G|%C|%T|Tm/i, 'Dica: em DNA dupla-fita vale A = T e G = C (%A+%G = 50%); mais pares G≡C (3 pontes H) elevam a Tm.'],
    [/splicing|lariat|íntron|éxon|spliceossomo/i, 'Dica: o spliceossomo reconhece 5\'-GU, ponto de ramificação A (laço 2\'–5\') e 3\'-AG; no splicing alternativo éxons-cassete podem ser pulados.'],
    [/wobble|degener|sinônim/i, 'Dica: trocas na 3ª base do códon (posição wobble) costumam preservar o aminoácido; Met (AUG) e Trp (UGG) não têm sinônimos no código padrão.'],
    [/falciforme|HbS|Glu6Val|Glu7Val|DdeI/i, 'Dica: HbS decorre de HBB c.20A>T (Glu→Val), expondo núcleo hidrofóbico em desoxi-Hb e abolindo o sítio DdeI (CTGAG→CTGTG).'],
    [/talassemia|Trp16|stop prematuro/i, 'Dica: códons UAA/UAG/UGA prematuros truncam a tradução (eRF1) e costumam acionar NMD caso estejam >50–55 nt antes da última junção éxon-éxon.'],
    [/fibrose cística|CFTR|ΔF508|Phe508del/i, 'Dica: ΔF508 é deleção in-frame de 3 nt (sem frameshift): remove uma Fenilalanina essencial para o dobramento no RE.'],
    [/Cas12a|TTTV|Base Edit|CBE|ABE/i, 'Dica: LbCas12a usa PAM 5\'-TTTV-3\' e corte escalonado (5\'-overhang); Editores de Base (CBE C→T / ABE A→G) atuam na janela 4–8 sem DSB.'],
    [/epistasia|9:3:4|12:3:1|9:7|15:1/i, 'Dica: na epistasia um lócus mascara a expressão fenotípica de outro gene não-alelo na mesma via metabólica (soma sempre 16 avos na F2).'],
    [/ABO|codomin|Iᴬ|Iᴮ/i, 'Dica: Iᴬ e Iᴮ são codominantes entre si (geram tipo AB em IᴬIᴮ) e ambos dominam sobre o alelo recessivo i (tipo O = ii).'],
    [/ligação|recombinaç|cM|Kosambi|Haldane|3 pontos/i, 'Dica: localize o duplo crossover (classe mais rara) em comparação ao parental para descobrir o gene central; 1% de recombinação = 1 cM.'],
    [/deriva|Bulmer|Ne|gargalo/i, 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.'],
    [/não-disjunç|ISCN|robertsoniana|Filadélfia/i, 'Dica: erro na Meiose I afeta 100% dos gametas (dissômicos + nulissômicos); rob(14;21) reduz para 45 cromossomos equilibrados; t(9;22) gera BCR-ABL1.']
  ];
  for (const [re, msg] of kwRules) {
    if (re.test(txt)) return msg;
  }
  const byCat = {
    molecular: 'Dica: observe a polaridade das fitas (3\'→5\' no molde, 5\'→3\' no RNAm), o pareamento A–U / C–G e se há deslocamento múltiplo de 3.',
    crispr: 'Dica: verifique o motivo PAM (NGG na Cas9; TTTV na Cas12a), o tipo de reparo (NHEJ gera indels; HDR usa molde) e a região Seed.',
    mendel: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    popgen: 'Dica: lembre-se de que p + q = 1 e p² + 2pq + q² = 1; heterozigotos correspondem sempre a 2pq.',
    pedigree: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    karyotype: 'Dica: conte o total de cromossomos (46 = euploide; 47 = trissomia; 45 = monossomia ou translocação robertsoniana) e confira o par sexual.',
    regulation: 'Dica: em lac, lembre-se de CAP-cAMP (glicose) + LacI (lactose); em trpL, pareamento 2–3 = antiterminador; em NMD, cheque 50–55 nt à montante da última junção; em PARPi, pense em dupla perda BER+HR.',
    clinical: 'Dica: verifique se o fármaco é pró-fármaco (Codeína→Morfina via CYP2D6) ou metabólito ativo (5-FU via DPYD), observe VAF (~50% het / ~100% hom) e SOR/DP no VCF, ou limiares de trincas (FMR1 >200 CGG).'
  };
  return byCat[item.cat] || 'Dica: releia os termos-chave do enunciado e relacione estrutura molecular à função biológica.';
}

function shuffled(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function resolveEffDiff(diff, fallback = 'medio') {
  if (diff === 'facil' || diff === 'medio' || diff === 'dificil') return diff;
  if (diff === 'em') return Math.random() < 0.5 ? 'facil' : 'medio';
  return fallback;
}

/**
 * Gera questão dinâmica rica em qualquer uma das 8 categorias (incluindo visuais SVG e apoio de códons).
 */
export function buildDynamicQuizItem(cat = 'all', diff = 'all') {
  const cats = ['molecular', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype', 'regulation', 'clinical'];
  const chosen = (cat === 'all' || cat === 'enem') ? cats[Math.floor(Math.random() * cats.length)] : cat;

  if (chosen === 'regulation') {
    const effDiff = resolveEffDiff(diff, 'medio');
    if (effDiff === 'dificil') {
      const dist = shuffled([68, 84, 112, 145, 24, 32, 41])[0];
      const triggersNmd = dist >= 55;
      const ansTxt = triggersNmd
        ? 'Aciona NMD (≥50–55 nt à montante da última EJC), degradando o RNAm'
        : 'Escapa ao NMD (<50 nt da última EJC), gerando polipeptídeo truncado';
      const opts = shuffled([
        'Aciona NMD (≥50–55 nt à montante da última EJC), degradando o RNAm',
        'Escapa ao NMD (<50 nt da última EJC), gerando polipeptídeo truncado',
        'Ativa o operon lac em trans independentemente da concentração de glicose',
        'Induz excisão espontânea do promotor TATA pela RNA Polimerase II'
      ]);
      return {
        cat: 'regulation',
        diff: 'dificil',
        isDynamic: true,
        q: `Uma variante nonsense gera um PTC posicionado exatamente ${dist} nt à montante da última junção éxon-éxon. Qual é o destino esperado do transcrito segundo a regra da EJC?`,
        opts,
        ans: opts.indexOf(ansTxt),
        hint: 'Compare a distância informada com o limiar clássico de 50–55 nt antes da última junção éxon-éxon (EJC em −24 nt).',
        exp: triggersNmd
          ? `A ${dist} nt (>55 nt) antes da última junção, a EJC permanece ligada e recruta UPF1/SMG6, degradando o transcrito via NMD.`
          : `A ${dist} nt (<50 nt) antes da última junção, o ribossomo desloca a última EJC durante a tradução, permitindo escape ao NMD.`
      };
    }
    const lowGlc = Math.random() < 0.5;
    const hasLac = Math.random() < 0.5;
    const ansTxt = (!lowGlc && hasLac)
      ? 'Expressão baixa/basal (LacI inativo, mas cAMP-CAP reduzido pela glicose)'
      : (lowGlc && hasLac
        ? 'Expressão máxima (LacI inativo por alolactose + ativação por cAMP-CAP)'
        : 'Reprimido (~0%): LacI permanece ligado ao operador O bloqueando a RNA Pol');
    const opts = shuffled([
      'Expressão máxima (LacI inativo por alolactose + ativação por cAMP-CAP)',
      'Expressão baixa/basal (LacI inativo, mas cAMP-CAP reduzido pela glicose)',
      'Reprimido (~0%): LacI permanece ligado ao operador O bloqueando a RNA Pol',
      'Splicing alternativo constitutivo removendo o gene lacZ do cromossomo'
    ]);
    return {
      cat: 'regulation',
      diff: effDiff,
      isDynamic: true,
      q: `Em E. coli selvagem (operon lac) cultivada com glicose ${lowGlc ? 'BAIXA' : 'ALTA'} e lactose ${hasLac ? 'PRESENTE' : 'AUSENTE'}, qual é o estado transcricional esperado de lacZ?`,
      opts,
      ans: opts.indexOf(ansTxt),
      hint: 'Avalie simultaneamente o repressor LacI (controlado pela lactose) e o ativador cAMP-CAP (inverso à glicose).',
      exp: `Com glicose ${lowGlc ? 'baixa (alto cAMP-CAP)' : 'alta (baixo cAMP-CAP)'} e lactose ${hasLac ? 'presente (LacI liberado)' : 'ausente (LacI ligado ao operador)'}, o resultado é: ${ansTxt}.`
    };
  }

  if (chosen === 'clinical') {
    const effDiff = resolveEffDiff(diff, 'medio');
    if (effDiff === 'dificil') {
      const scenarios = [
        { dp: 14, vaf: 9, sor: 6.8, ans: 'Provável artefato técnico (baixa cobertura DP, VAF muito baixa e strand bias SOR elevado)', exp: 'DP < 20×, VAF < 15% e SOR > 3 indicam forte viés de fita e baixa confiabilidade analítica (QC FAIL).' },
        { dp: 165, vaf: 51, sor: 0.8, ans: 'Variante germinativa heterozigota de alta confiança analítica (PASS)', exp: 'DP elevado (165×), VAF ~50% e SOR < 1,5 caracterizam chamada germinativa heterozigota robusta.' },
        { dp: 210, vaf: 98, sor: 0.9, ans: 'Variante germinativa homozigota de alta confiança analítica (PASS)', exp: 'DP 210× com VAF próxima de 100% e SOR equilibrado indica genótipo homozigoto alternativo (1/1).' }
      ];
      const sc = scenarios[Math.floor(Math.random() * scenarios.length)];
      const opts = shuffled([
        'Provável artefato técnico (baixa cobertura DP, VAF muito baixa e strand bias SOR elevado)',
        'Variante germinativa heterozigota de alta confiança analítica (PASS)',
        'Variante germinativa homozigota de alta confiança analítica (PASS)',
        'Expansão de trincas CGG >200 repetições exclusivamente mitocondrial'
      ]);
      return {
        cat: 'clinical',
        diff: 'dificil',
        isDynamic: true,
        q: `Em um laudo NGS/VCF constitucional, uma chamada apresenta DP = ${sc.dp}×, VAF = ${sc.vaf}% e Strand Odds Ratio (SOR) = ${sc.sor}. Qual é a interpretação analítica mais adequada?`,
        opts,
        ans: opts.indexOf(sc.ans),
        hint: 'Observe DP (≥30×), VAF esperada (~50% het / ~100% hom) e SOR (<3 indica equilíbrio entre fitas Fwd e Rev).',
        exp: sc.exp
      };
    }
    const isUm = Math.random() < 0.5;
    const ansTxt = isUm
      ? 'Evitar codeína pelo risco de intoxicação opioide aguda por excesso de morfina'
      : 'Evitar codeína por falha analgésica (ausência de conversão em morfina ativa)';
    const opts = shuffled([
      'Evitar codeína pelo risco de intoxicação opioide aguda por excesso de morfina',
      'Evitar codeína por falha analgésica (ausência de conversão em morfina ativa)',
      'Dobrar a dose de codeína diariamente para saturar o receptor hepático',
      'Prescrever codeína associada a inibidor de PARP1 sem ajuste de dose'
    ]);
    return {
      cat: 'clinical',
      diff: effDiff,
      isDynamic: true,
      q: `Segundo diretrizes CPIC de farmacogenética, qual conduta é recomendada para prescrição de Codeína em paciente ${isUm ? 'CYP2D6 *1/*1×N (Metabolizador Ultrarrápido, AS ≥ 3)' : 'CYP2D6 *4/*4 (Metabolizador Lento, AS = 0)'}?`,
      opts,
      ans: opts.indexOf(ansTxt),
      hint: 'Lembre-se de que a codeína é um pró-fármaco dependente da enzima CYP2D6 para gerar morfina ativa.',
      exp: isUm
        ? 'Metabolizadores ultrarrápidos convertem codeína em morfina rapidamente demais, gerando depressão respiratória.'
        : 'Metabolizadores lentos (AS = 0) não convertem codeína em morfina, resultando em analgesia ineficaz.'
    };
  }

  if (chosen === 'crispr') {
    const effDiff = resolveEffDiff(diff, 'medio');
    const isCas12a = Math.random() < 0.45;
    const opts = isCas12a
      ? shuffled(['5\'-TTTV-3\' com corte escalonado (5\'-overhang)', '5\'-NGG-3\' com corte cego (-3 nt)', '5\'-AUG-3\' na extremidade 3\'', '5\'-UAA-3\' sem necessidade de RNA guia'])
      : shuffled(['5\'-NGG-3\' com corte cego 3 pb a montante do PAM', '5\'-TTTV-3\' com corte escalonado 18 pb após o PAM', '5\'-AAA-3\' exclusivamente em íntrons', 'Não utiliza sequência PAM para reconhecimento']);
    const ansTxt = isCas12a
      ? '5\'-TTTV-3\' com corte escalonado (5\'-overhang)'
      : '5\'-NGG-3\' com corte cego 3 pb a montante do PAM';
    return {
      cat: 'crispr',
      diff: effDiff,
      isDynamic: true,
      q: `Para planejar uma edição genômica usando a nuclease ${isCas12a ? 'LbCas12a (Cpf1)' : 'SpCas9'}, qual combinação de PAM e tipo de clivagem deve ser considerada?`,
      opts,
      ans: opts.indexOf(ansTxt),
      hint: isCas12a ? 'A Cas12a prefere regiões ricas em Timina (T) e deixa pontas coesivas.' : 'A SpCas9 exige duas Guaninas (GG) na ponta 3\' do alvo.',
      exp: isCas12a
        ? 'LbCas12a reconhece PAM 5\'-TTTV-3\' (V = A/C/G) e gera quebra escalonada com 5\'-overhang.'
        : 'SpCas9 reconhece PAM 5\'-NGG-3\' e realiza quebra de dupla fita cega (blunt DSB) 3 pb antes do PAM.'
    };
  }

  if (chosen === 'molecular') {
    const pickKind = diff === 'dificil' ? 0.9 : (diff === 'facil' ? Math.random() * 0.64 : Math.random());
    if (pickKind < 0.34) {
      const sense = Object.keys(CODONS).filter(c => CODONS[c].abbr !== 'STOP');
      const codon = sense[Math.floor(Math.random() * sense.length)];
      const info = CODONS[codon];
      const pool = [...new Set(Object.values(CODONS).filter(x => x.abbr !== 'STOP' && x.name !== info.name).map(x => `${x.name} (${x.abbr})`))];
      const ansTxt = `${info.name} (${info.abbr})`;
      const opts = shuffled([ansTxt, ...shuffled(pool).slice(0, 3)]);
      return {
        cat: 'molecular',
        diff: 'facil',
        isDynamic: true,
        q: `Qual aminoácido corresponde ao códon de RNAm 5'-${codon}-3'?`,
        opts,
        ans: opts.indexOf(ansTxt),
        exp: `Na tabela genética, 5'-${codon}-3' codifica ${info.name} (${info.abbr} · ${info.type}).`,
        visualSpec: { kind: 'codonHelper' },
        renderVisual: buildVisualRendererFromSpec({ kind: 'codonHelper' })
      };
    }
    if (pickKind < 0.67) {
      const asksStart = Math.random() < 0.5;
      const ansCodon = asksStart ? 'AUG' : shuffled(['UAA', 'UAG', 'UGA'])[0];
      const neutrals = Object.keys(CODONS).filter(c => CODONS[c].abbr !== 'MET' && CODONS[c].abbr !== 'STOP');
      const opts = shuffled([ansCodon, ...shuffled(neutrals).slice(0, 3)]);
      return {
        cat: 'molecular',
        diff: 'facil',
        isDynamic: true,
        q: `Qual destes é um códon de ${asksStart ? 'INÍCIO' : 'PARADA'} da tradução?`,
        opts,
        ans: opts.indexOf(ansCodon),
        exp: asksStart
          ? 'AUG é o códon de iniciação padrão e codifica Metionina.'
          : `${ansCodon} é um dos três códons de parada (UAA, UAG, UGA).`
      };
    }
    // Mutação gerada dinamicamente sobre fita codificante real
    const orig = generateRandomCodingDna(5);
    const toRna = (d) => d.replace(/A/g, 'u').replace(/T/g, 'a').replace(/C/g, 'g').replace(/G/g, 'c').toUpperCase();
    const trans = (r) => {
      const aa = [];
      let stopped = false;
      for (let i = 0; i + 2 < r.length; i += 3) {
        const info = CODONS[r.slice(i, i + 3)];
        if (!info) break;
        if (info.abbr === 'STOP') {
          stopped = true;
          break;
        }
        aa.push(info.abbr);
      }
      return { aa, stopped };
    };
    const kind = shuffled(['frameshift', 'nonsense', 'missense'])[0];
    let mut = orig;
    let ansLabel = 'Missense (Sentido Trocado)';
    let expText = '';
    if (kind === 'frameshift') {
      mut = `${orig.slice(0, 4)}A${orig.slice(4)}`;
      ansLabel = 'Frameshift (Deslocamento)';
      expText = 'Inserção de 1 base (não múltiplo de 3) desloca o quadro de leitura de todas as trincas seguintes.';
    } else if (kind === 'nonsense') {
      mut = `${orig.slice(0, 6)}ATT${orig.slice(9)}`;
      ansLabel = 'Nonsense (Parada Prematura)';
      expText = 'A trinca ATT na fita molde transcreve para o códon de parada UAA no meio da cadeia.';
    } else {
      const pos = 4;
      const origInfo = trans(toRna(orig));
      const alt = ['A', 'T', 'C', 'G'].find((b) => {
        if (b === orig[pos]) return false;
        const candInfo = trans(toRna(`${orig.slice(0, pos)}${b}${orig.slice(pos + 1)}`));
        return candInfo.aa.join() !== origInfo.aa.join() && candInfo.aa.length >= origInfo.aa.length;
      }) || 'G';
      mut = `${orig.slice(0, pos)}${alt}${orig.slice(pos + 1)}`;
      const mutInfo = trans(toRna(mut));
      const isStop = mutInfo.stopped && mutInfo.aa.length < origInfo.aa.length;
      const changedAa = mutInfo.aa.join('-') !== origInfo.aa.join('-');
      ansLabel = isStop ? 'Nonsense (Parada Prematura)' : (changedAa ? 'Missense (Sentido Trocado)' : 'Silenciosa (Sinônima)');
      expText = isStop
        ? 'A substituição gerou um códon de parada prematura (STOP), caracterizando mutação nonsense.'
        : (changedAa
          ? 'A substituição de base altera um códon sem gerar STOP, trocando o aminoácido codificado.'
          : 'A substituição gera um códon sinônimo que preserva o mesmo aminoácido.');
    }
    const opts = shuffled(['Silenciosa (Sinônima)', 'Missense (Sentido Trocado)', 'Nonsense (Parada Prematura)', 'Frameshift (Deslocamento)']);
    return {
      cat: 'molecular',
      diff: 'dificil',
      isDynamic: true,
      q: 'Analise a fita molde original e a mutada (3\'→5\'). Qual tipo de mutação ocorreu?',
      opts,
      ans: opts.indexOf(ansLabel),
      exp: expText,
      visualSpec: { kind: 'dnaDiff', orig, mut },
      renderVisual: buildVisualRendererFromSpec({ kind: 'dnaDiff', orig, mut })
    };
  }

  if (chosen === 'mendel') {
    const scenarios = [
      { label: 'Aa × Aa (dominância completa)', p1: 'Aa', p2: 'Aa', mode: 'complete', ans: '3 : 1' },
      { label: 'Aa × aa (cruzamento-teste, dominância completa)', p1: 'Aa', p2: 'aa', mode: 'complete', ans: '1 : 1' },
      { label: 'Aa × Aa (dominância incompleta)', p1: 'Aa', p2: 'Aa', mode: 'incomplete', ans: '1 : 2 : 1' }
    ];
    const pick = scenarios[Math.floor(Math.random() * scenarios.length)];
    computePunnett(pick.p1, pick.p2);
    const ratioPool = ['3 : 1', '1 : 1', '1 : 2 : 1', '9 : 3 : 3 : 1'];
    const opts = shuffled(ratioPool);
    return {
      cat: 'mendel',
      diff: resolveEffDiff(diff, 'medio'),
      isDynamic: true,
      q: `No cruzamento ${pick.label}, qual é a proporção fenotípica esperada na prole?`,
      opts,
      ans: opts.indexOf(pick.ans),
      exp: `No quadro de Punnett 2×2 para ${pick.label}, a contagem das combinações produz proporção ${pick.ans}.`
    };
  }

  if (chosen === 'popgen') {
    const q = Number((0.1 + Math.floor(Math.random() * 4) * 0.1).toFixed(1));
    const p = Number((1 - q).toFixed(1));
    const het = (2 * p * q).toFixed(2);
    const candidates = [het, (p * p).toFixed(2), (q * q).toFixed(2), (p * q).toFixed(2), '0.25', '0.50'];
    const uniq = [...new Set(candidates.filter(v => v !== het))].slice(0, 3);
    const opts = shuffled([het, ...uniq]);
    return {
      cat: 'popgen',
      diff: resolveEffDiff(diff, 'dificil'),
      isDynamic: true,
      q: `Em equilíbrio de Hardy-Weinberg com q = ${q.toFixed(1)}, qual a frequência esperada de heterozigotos (2pq)?`,
      opts,
      ans: opts.indexOf(het),
      exp: `p = 1 − ${q.toFixed(1)} = ${p.toFixed(1)}; logo 2pq = 2 × ${p.toFixed(1)} × ${q.toFixed(1)} = ${het}.`
    };
  }

  if (chosen === 'pedigree') {
    const keys = Object.keys(PEDIGREE_PATTERNS);
    const patKey = keys[Math.floor(Math.random() * keys.length)];
    const ansName = PEDIGREE_PATTERNS[patKey].name;
    const opts = shuffled(keys.map(k => PEDIGREE_PATTERNS[k].name));
    return {
      cat: 'pedigree',
      diff: resolveEffDiff(diff, 'medio'),
      isDynamic: true,
      q: 'Observe o heredograma abaixo. Qual padrão de herança é mais compatível com esta genealogia?',
      opts,
      ans: opts.indexOf(ansName),
      exp: PEDIGREE_PATTERNS[patKey].desc,
      visualSpec: { kind: 'pedigree', patKey },
      renderVisual: buildVisualRendererFromSpec({ kind: 'pedigree', patKey })
    };
  }

  // Karyotype visual dinâmico
  const kKeys = Object.keys(KARYOTYPE_CONDITIONS);
  const kPick = kKeys[Math.floor(Math.random() * kKeys.length)];
  const cond = KARYOTYPE_CONDITIONS[kPick];
  const distKeys = shuffled(kKeys.filter(k => k !== kPick)).slice(0, 3);
  const opts = shuffled([cond.name, ...distKeys.map(k => KARYOTYPE_CONDITIONS[k].name)]);
  return {
    cat: 'karyotype',
    diff: resolveEffDiff(diff, 'medio'),
    isDynamic: true,
    q: `Observe os cromossomos afetados e a notação ISCN (${cond.iscn}). A qual condição o cariótipo corresponde?`,
    opts,
    ans: opts.indexOf(cond.name),
    exp: cond.desc,
    visualSpec: { kind: 'karyotype', kKey: kPick },
    renderVisual: buildVisualRendererFromSpec({ kind: 'karyotype', kKey: kPick })
  };
}

function appendCodonHelperDetails(host) {
  const det = document.createElement('details');
  det.className = 'quiz-codon-helper lab-formulas-box u-mt-6';
  const sum = document.createElement('summary');
  sum.textContent = 'Consultar Tabela Genética de Apoio (64 códons RNAm 5′→3′)';
  const grid = document.createElement('div');
  grid.className = 'docente-codon-grid mono';
  const bases = ['U', 'C', 'A', 'G'];
  for (const b1 of bases) {
    for (const b2 of bases) {
      const cell = document.createElement('div');
      cell.className = 'docente-codon-cell';
      cell.textContent = bases.map((b3) => `${b1}${b2}${b3}:${CODONS[`${b1}${b2}${b3}`]?.abbr || '?'}`).join(' · ');
      grid.appendChild(cell);
    }
  }
  det.append(sum, grid);
  host.appendChild(det);
}

export function buildVisualRendererFromSpec(spec) {
  if (!spec || typeof spec !== 'object') return null;
  if (spec.kind === 'codonHelper') {
    return (host) => {
      host.textContent = '';
      appendCodonHelperDetails(host);
    };
  }
  if (spec.kind === 'dnaDiff' && spec.orig && spec.mut) {
    return (host) => {
      host.textContent = '';
      const box = document.createElement('div');
      box.className = 'crispr-diff-lines mono';
      box.textContent = `Original: 3'-${spec.orig}-5'\nMutada:   3'-${spec.mut}-5'`;
      host.appendChild(box);
      appendCodonHelperDetails(host);
    };
  }
  if (spec.kind === 'pedigree' && spec.patKey && PEDIGREE_PATTERNS[spec.patKey]) {
    return (host) => {
      host.textContent = '';
      host.appendChild(renderPedigreeSvg(spec.patKey, { showGenotypes: false, showCarriers: false }));
    };
  }
  if (spec.kind === 'karyotype' && spec.kKey && KARYOTYPE_CONDITIONS[spec.kKey]) {
    const cond = KARYOTYPE_CONDITIONS[spec.kKey];
    return (host) => {
      host.textContent = '';
      const row = document.createElement('div');
      row.className = 'quiz-karyo-preview';
      renderKaryotypePreviewPairs(row, cond, DENVER_GROUPS, 1);
      host.appendChild(row);
    };
  }
  if (['gelRflp', 'pgxBateman', 'hwCurve', 'operonLac', 'vcfPileup', 'splicingCase'].includes(spec.kind)) {
    return (host) => {
      import('./pedagogy_visuals.js').then((m) => m.renderEnemMicroVisual?.(host, spec)).catch(() => {});
    };
  }
  return null;
}

