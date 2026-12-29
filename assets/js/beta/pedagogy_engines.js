/**
 * assets/js/beta/pedagogy_engines.js
 * Motores puros Pedagógicos & LMS (Rodada J2):
 * 1. Exportadores LMS (Moodle GIFT + Google Forms CSV RFC 4180 UTF-8 BOM)
 * 2. Roteiros de Aula BNCC 50 min (5 planos estruturados c/ código BNCC e Markdown)
 * 3. Casos Clínicos Investigativos Multi-Etapa (4 trilhas × 3 etapas)
 * 4. Simulado ENEM Cronometrado (seleção ponderada + pontuação por eixo + métricas)
 * 5. Consolidador "Meu Progresso" (Maestria, Atlas, Missões, SRS Leitner, Casos & Simulados)
 */

import { MISSION_TOTAL } from './workbench/missions_engine.js';
import { csvSafeCell } from './core/dom_utils.js';

const ESC_GIFT_RE = /([\\~=#{}:])/g;
export function escapeGiftText(text = '') {
  return String(text || '').replace(ESC_GIFT_RE, '\\$1').replace(/\r?\n/g, ' ').trim();
}

function seededPermute(arr, seed = 1) {
  const out = [...arr];
  let s = (Number(seed) || 1) >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function hashSeed(str = '', salt = 0) {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function normalizeQuestionList(raw = []) {
  const list = Array.isArray(raw) ? raw : [];
  return list.map((item, idx) => {
    // Formato Quiz estático/dinâmico: { q, opts, ans, exp } ou { q, correct, distractors, exp }
    if (item && item.q) {
      let opts = Array.isArray(item.opts) ? [...item.opts] : null;
      let ans = Number.isInteger(item.ans) ? item.ans : 0;
      if (!opts && item.correct) {
        const rawOpts = [item.correct, ...(Array.isArray(item.distractors) ? item.distractors : [])].slice(0, 4);
        opts = seededPermute(rawOpts, hashSeed(String(item.q), idx + 17));
        ans = opts.indexOf(item.correct);
      }
      if (opts && opts.length >= 2) {
        return {
          num: idx + 1,
          type: 'mc',
          cat: item.cat || 'genetica',
          diff: item.diff || 'medio',
          prompt: String(item.q),
          opts: opts.slice(0, 4),
          ans: Math.max(0, Math.min(opts.length - 1, ans)),
          exp: String(item.exp || '')
        };
      }
    }
    // Formato Docente A4: { kind, text, keyText }
    return {
      num: idx + 1,
      type: 'essay',
      cat: item?.kind || 'genetica',
      diff: 'bncc',
      prompt: String(item?.text || item?.q || `Questão ${idx + 1}`),
      opts: [],
      ans: -1,
      exp: String(item?.keyText || item?.exp || '')
    };
  });
}

export function formatMoodleGift(rawQuestions = [], { category = 'ProteinSynthesis/Genetica' } = {}) {
  const normalized = normalizeQuestionList(rawQuestions);
  const lines = [`// Exportado pelo ProteinSynthesis 3.0 (Moodle GIFT)`, `$CATEGORY: $course$/${escapeGiftText(category)}`, ''];
  normalized.forEach((q) => {
    const tag = `::PS_Q${String(q.num).padStart(2, '0')} [${escapeGiftText(q.cat)}]:: `;
    if (q.type === 'mc') {
      const choices = q.opts.map((opt, idx) => {
        const prefix = idx === q.ans ? '=' : '~';
        const fb = idx === q.ans && q.exp ? ` #${escapeGiftText(q.exp)}` : '';
        return `  ${prefix}${escapeGiftText(opt)}${fb}`;
      }).join('\n');
      lines.push(`${tag}${escapeGiftText(q.prompt)} {\n${choices}\n}`, '');
    } else {
      lines.push(`// Gabarito docente: ${escapeGiftText(q.exp || 'Ver gabarito docente.')}`, `${tag}${escapeGiftText(q.prompt)} {}`, '');
    }
  });
  return lines.join('\n').trimEnd() + '\n';
}

export function formatGoogleFormsCsv(rawQuestions = []) {
  const normalized = normalizeQuestionList(rawQuestions);
  const header = ['Numero', 'Eixo', 'Dificuldade', 'Enunciado', 'Opcao_A', 'Opcao_B', 'Opcao_C', 'Opcao_D', 'Gabarito', 'Explicacao'].map(csvSafeCell).join(',');
  const rows = [header];
  const letters = ['A', 'B', 'C', 'D'];
  normalized.forEach((q) => {
    const gabarito = q.type === 'mc'
      ? `${letters[q.ans] || 'A'}: ${q.opts[q.ans] || ''}`
      : (q.exp || 'Dissertativa');
    rows.push([
      q.num,
      q.cat,
      q.diff,
      q.prompt,
      q.opts[0] || '',
      q.opts[1] || '',
      q.opts[2] || '',
      q.opts[3] || '',
      gabarito,
      q.exp
    ].map(csvSafeCell).join(','));
  });
  return '\uFEFF' + rows.join('\r\n') + '\r\n';
}

/* ═══════════════════════════════════════════════════════════════
 * 2. ROTEIROS DE AULA BNCC / DCN (50–90 MINUTOS)
 * ═══════════════════════════════════════════════════════════════ */
export const BNCC_SKILL_DESCRIPTIONS = {
  EM13CNT201: 'Analisar e discutir modelos, teorias e leis propostos em diferentes épocas e culturas para explicar a origem da vida, a evolução e a hereditariedade.',
  EM13CNT202: 'Analisar as diversas formas de manifestação da vida em seus diferentes níveis de organização, bem como as condições ambientais favoráveis e os fatores limitantes.',
  EM13CNT205: 'Interpretar resultados e realizar previsões sobre atividades experimentais, fenômenos naturais e processos tecnológicos com base em noções de probabilidade e incerteza.',
  EM13CNT208: 'Aplicar os princípios da evolução biológica para analisar a história humana, considerando sua origem, diversificação e dispersão pelo planeta.',
  EM13CNT301: 'Construir questões, elaborar hipóteses, previsões e estimativas, empregar instrumentos de medição e representar dados de maneira científica.',
  EM13CNT303: 'Interpretar textos de divulgação científica que tratem de temáticas das Ciências da Natureza, avaliando a consistência dos argumentos e a coerência das conclusões.',
  EM13CNT304: 'Analisar e debater situações controversas sobre a aplicação de conhecimentos da área de Ciências da Natureza (como biotecnologia e edição gênica), com base em argumentos éticos e científicos.'
};

export const BNCC_LESSON_PLANS = {
  dogma_hbs: {
    id: 'dogma_hbs',
    title: 'Do DNA ao Fenótipo Clínico: Dogma Central & Anemia Falciforme (HbS)',
    bnccCodes: ['EM13CNT201', 'EM13CNT205'],
    level: 'Ensino Médio (BNCC)',
    durationMin: 50,
    deepLink: { mode: 'workbench', lab: 'molecular', ch: 'diseases' },
    objectives: [
      'Compreender transcrição 5\'→3\' antiparalela a partir da fita molde 3\'→5\' no Dogma Central Integrado.',
      'Relacionar troca de 1 nucleotídeo (c.20A>T → GAG>GUG) à substituição Glu7Val na Estrutura Polipeptídica (1ª–4ª) da β-globina.',
      'Conectar a dobra 3D e o experimento POE de desnaturação térmica de Anfinsen (85 °C) ao ganho de sítio hidrofóbico e à falcização da hemácia (4ª ordem).'
    ],
    timeline: [
      { min: '0–10 min', stage: 'Problematização', action: 'Abrir Atlas Cap. 1 e Cap. 5 mostrando o fluxo DNA → RNAm → Proteína (Dobramento 1ª–4ª) e eritrócitos em foice.', nav: { mode: 'atlas', ch: 'diseases' } },
      { min: '10–25 min', stage: 'Dogma Contínuo & Bancada', action: 'Carregar HBB (HbS), observar o Dogma Central Integrado (Núcleo → Poro → Ribossomo 80S) e localizar o códon 7 na fita duplex.', nav: { mode: 'workbench', lab: 'dogma', refId: 'sickle' } },
      { min: '25–40 min', stage: 'Estrutura (1ª–4ª) & Anfinsen', action: 'Abrir Estrutura (1ª–4ª), testar o POE de desnaturação de Anfinsen a 85 °C (3ª ordem) e comparar hemácia HbS vs HbA curada na 4ª Ordem.', nav: { mode: 'workbench', lab: 'molecular', refId: 'sickle', studio: 'structure' } },
      { min: '40–50 min', stage: 'Checagem Formativa', action: 'Concluir a Missão 7 ("Salve a Hemácia"), resolver 4 questões do Quiz (ENEM/Molecular) ou gerar Lista A4 Tipo A+B.', nav: { mode: 'evaluation' } }
    ]
  },
  crispr_bioetica: {
    id: 'crispr_bioetica',
    title: 'Edição Genômica CRISPR-Cas9/Cas12a & Bioética Terapêutica',
    bnccCodes: ['EM13CNT201', 'EM13CNT303', 'EM13CNT304'],
    level: 'Ensino Médio (BNCC) & DCN Graduação',
    durationMin: 50,
    deepLink: { mode: 'workbench', lab: 'crispr', ch: 'crispr' },
    objectives: [
      'Identificar sítios PAM 5\'-NGG-3\' (SpCas9) e 5\'-TTTV-3\' (LbCas12a) nas duas fitas.',
      'Diferenciar reparo NHEJ (knockout por indel) de HDR (correção precisa por molde) e Base Editing.',
      'Avaliar especificidade (região Seed) e potenciais off-targets em parálogos (HBD/HBG1).'
    ],
    timeline: [
      { min: '0–10 min', stage: 'Contextualização', action: 'Explorar Cap. 6 do Atlas sobre imunidade bacteriana adaptativa e ensaios Casgevy em HbS.', nav: { mode: 'atlas', ch: 'crispr' } },
      { min: '10–30 min', stage: 'Busca de PAMs', action: 'Carregar HBB 57 nt na Bancada CRISPR, comparar alvos SpCas9 vs LbCas12a e aplicar edição HDR.', nav: { mode: 'workbench', lab: 'crispr', refId: 'hbb_crispr' } },
      { min: '30–40 min', stage: 'Segurança Off-Target', action: 'Testar scanner de off-targets e discutir critérios éticos em células somáticas vs germinativas.', nav: { mode: 'workbench', lab: 'crispr' } },
      { min: '40–50 min', stage: 'Síntese Avaliativa', action: 'Registrar hipótese em Anotações e resolver questões de Biotecnologia no Quiz.', nav: { mode: 'evaluation' } }
    ]
  },
  mendel_epistasia: {
    id: 'mendel_epistasia',
    title: 'Da 1ª/2ª Lei de Mendel à Epistasia & Sistema ABO',
    bnccCodes: ['EM13CNT202', 'EM13CNT205'],
    level: 'Ensino Médio (BNCC — 50 min)',
    durationMin: 50,
    deepLink: { mode: 'workbench', lab: 'mendel', ch: 'mendel' },
    objectives: [
      'Prever proporções fenotípicas e genotípicas em cruzamentos mono/diíbridos e sistema sanguíneo ABO.',
      'Explicar desvios de 9:3:3:1 por epistasia (Labrador 9:3:4 / abóbora 12:3:1 / complementar 9:7).',
      'Diferenciar segregação independente (50% recomb.) de genes ligados no mesmo cromossomo.'
    ],
    timeline: [
      { min: '0–10 min', stage: 'Revisão Visual', action: 'Projetar Punnett 2×2 e 4×4 usando Modo Projetor e Cortina de Gabarito para predição coletiva.', nav: { mode: 'workbench', lab: 'mendel' } },
      { min: '10–25 min', stage: 'Sistema ABO & Epistasia', action: 'Testar codominância/alelos múltiplos (ABO) e Epistasia Recessiva (Labrador 9:3:4) no módulo Mendel.', nav: { mode: 'workbench', lab: 'mendel' } },
      { min: '25–40 min', stage: 'Ligação Gênica Introdutória', action: 'Ajustar a taxa de recombinação (r) de 50% para 20% e observar o quiasma na Prófase I.', nav: { mode: 'workbench', lab: 'mendel', subTab: 'linkage' } },
      { min: '40–50 min', stage: 'Avaliação Rápida', action: 'Exportar caderno anti-cola (Tipo A/B) para tarefa de casa.', nav: { mode: 'evaluation' } }
    ]
  },
  mapeamento_grad: {
    id: 'mapeamento_grad',
    title: 'Ligação Gênica, Mapeamento de 3 Pontos, Interferência & LOD Score',
    bnccCodes: ['DCN-Genética (Mapeamento)', 'EM13CNT205'],
    level: 'Graduação (DCN Genética — 90 min)',
    durationMin: 90,
    deepLink: { mode: 'workbench', lab: 'mendel', ch: 'mendel', subTab: 'linkage' },
    objectives: [
      'Comparar fases de acoplamento (Cis) e repulsão (Trans) em cruzamentos-teste de dois pontos.',
      'Ordenar 3 loci a partir das 8 classes fenotípicas e calcular coeficiente de coincidência (c) e interferência (I = 1 − c).',
      'Distinguir distância observada (% recomb.) das funções de mapeamento de Haldane e Kosambi e interpretar LOD Score (≥ 3,0).'
    ],
    timeline: [
      { min: '0–20 min', stage: 'Fase Cis/Trans & Funções de Mapa', action: 'Comparar r = 0,20 vs 0,40 em Ligação Gênica, contrastando % recomb., Haldane e Kosambi.', nav: { mode: 'workbench', lab: 'mendel', subTab: 'linkage' } },
      { min: '20–45 min', stage: 'Mapeamento de 3 Pontos (8 Classes)', action: 'Identificar classes parentais, SCO1, SCO2 e DCO para determinar o gene central e calcular I = 1 − c.', nav: { mode: 'workbench', lab: 'mendel', subTab: 'linkage' } },
      { min: '45–70 min', stage: 'LOD Score & Desequilíbrio de Ligação', action: 'Avaliar evidência estatística de ligação (Z = log₁₀) e explorar D′/r² em genética populacional.', nav: { mode: 'workbench', lab: 'popgen' } },
      { min: '70–90 min', stage: 'Síntese & Lista Avaliativa', action: 'Resolver questões de nível difícil de Ligação no Quiz e gerar Lista A4 para a turma.', nav: { mode: 'evaluation' } }
    ]
  },
  popgen_evolucao: {
    id: 'popgen_evolucao',
    title: 'Equilíbrio de Hardy-Weinberg, Deriva Genética & Seleção Natural',
    bnccCodes: ['EM13CNT202', 'EM13CNT208'],
    level: 'Ensino Médio (BNCC) & DCN Biologia Evolutiva',
    durationMin: 50,
    deepLink: { mode: 'workbench', lab: 'popgen', ch: 'popgen' },
    objectives: [
      'Calcular frequências alélicas (p, q) e genotípicas (p², 2pq, q²) a partir de afetados (aa).',
      'Testar desvios de equilíbrio com χ² (gl = 1) e interpretar vantagem do heterozigoto (w_Aa > w_AA).',
      'Simular gargalo populacional e deriva estocástica em populações com Ne reduzido.'
    ],
    timeline: [
      { min: '0–10 min', stage: 'Conceito Nulo', action: 'Demonstrar no Cap. 8 do Atlas os 5 pressupostos do modelo nulo de Hardy-Weinberg.', nav: { mode: 'atlas', ch: 'popgen' } },
      { min: '10–25 min', stage: 'Estimativa Populacional', action: 'Usar o calculador PopGen em modo q² e depois contagens observadas (χ²).', nav: { mode: 'workbench', lab: 'popgen' } },
      { min: '25–40 min', stage: 'Simulação Monte Carlo', action: 'Comparar Ne = 40 vs Ne = 500 com e sem Gargalo G15–22 nas 5 réplicas de deriva.', nav: { mode: 'workbench', lab: 'popgen' } },
      { min: '40–50 min', stage: 'Debate & Simulado', action: 'Responder 3 questões estilo ENEM de Evolução & Populações.', nav: { mode: 'evaluation' } }
    ]
  },
  genomica_clinica: {
    id: 'genomica_clinica',
    title: 'Diagnóstico Molecular Moderno: PCR-RFLP, ACMG/AMP & Mini-NGS VCF',
    bnccCodes: ['DCN-Biomed/Med (Genômica Clínica)', 'EM13CNT301', 'EM13CNT303'],
    level: 'Graduação / Pós-Graduação (DCN Saúde & Biologia — 90 min)',
    durationMin: 90,
    deepLink: { mode: 'workbench', lab: 'clinical', ch: 'clinical', subTab: 'ngs' },
    objectives: [
      'Interpretar corrida de gel RFLP (DdeI HbA vs HbS) e termodinâmica SantaLucia Tm.',
      'Distinguir variantes germinativas (VAF ~50%/100%) de somáticas e artefatos em arquivo VCF.',
      'Aplicar critérios ACMG 2015 e diretrizes CPIC de Farmacogenética na conduta clínica.'
    ],
    timeline: [
      { min: '0–20 min', stage: 'Bancada Diagnóstica', action: 'Simular PCR-RFLP diagnóstico de HBB (294 pb) e conferir bandas DdeI no gel virtual.', nav: { mode: 'workbench', lab: 'research', subTab: 'pcr' } },
      { min: '20–45 min', stage: 'Interpretação NGS/VCF', action: 'Abrir Genômica Clínica → Mini-NGS & VCF e analisar DP, VAF e pileup Fwd/Rev de TP53 e KRAS.', nav: { mode: 'workbench', lab: 'clinical', subTab: 'ngs' } },
      { min: '45–70 min', stage: 'Laudo & CPIC', action: 'Combinar evidências ACMG (PS3/PM1/PP3) e ajustar prescrição de Codeína em CYP2D6 UM.', nav: { mode: 'workbench', lab: 'research', subTab: 'acmg' } },
      { min: '70–90 min', stage: 'Estudo de Caso', action: 'Concluir o Caso Clínico Multi-Etapa da Síndrome de Lynch / CYP2D6.', nav: { mode: 'evaluation' } }
    ]
  },
  heredogramas_citogen: {
    id: 'heredogramas_citogen',
    title: 'Heredogramas (NSGC), Cariótipo Humano & Não-Disjunção Meiótica',
    bnccCodes: ['EM13CNT201', 'EM13CNT205'],
    level: 'Ensino Médio (BNCC — 50 min)',
    durationMin: 50,
    deepLink: { mode: 'workbench', lab: 'pedigree', ch: 'cytogen' },
    objectives: [
      'Interpretar símbolos padronizados NSGC em heredogramas para distinguir herança AD, AR, XR e mitocondrial.',
      'Relacionar erros de segregação na Meiose I e Meiose II às aneuploidias humanas (trissomia 21, Turner, Klinefelter).',
      'Ler fórmulas citogenéticas ISCN básicas (47,XX,+21; 45,X) no Cariótipo Interativo.'
    ],
    timeline: [
      { min: '0–10 min', stage: 'Fundamentos Visuais', action: 'Explorar Cap. 9 do Atlas (Mitose, Meiose I/II e Não-Disjunção) comparando gametas n+1 e n−1.', nav: { mode: 'atlas', ch: 'cytogen' } },
      { min: '10–25 min', stage: 'Análise de Heredogramas', action: 'Abrir Heredogramas & Bayes na Bancada, comparar padrões AR vs. XR e testar o construtor NSGC.', nav: { mode: 'workbench', lab: 'pedigree' } },
      { min: '25–40 min', stage: 'Cariótipo & Não-Disjunção', action: 'Inspecionar Trissomia 21, Síndrome de Turner e Translocação Robertsoniana no Cariótipo Interativo.', nav: { mode: 'workbench', lab: 'karyotype' } },
      { min: '40–50 min', stage: 'Caso Clínico & Síntese', action: 'Resolver o Caso 6 (Aconselhamento ABO & Trissomia 21) na aba Casos Clínicos.', nav: { mode: 'evaluation' } }
    ]
  }
};

export function formatLessonPlanMarkdown(planId = 'dogma_hbs', plansMap = BNCC_LESSON_PLANS, skillsMap = BNCC_SKILL_DESCRIPTIONS) {
  const p = (plansMap && plansMap[planId]) || (plansMap && plansMap.dogma_hbs) || BNCC_LESSON_PLANS[planId] || BNCC_LESSON_PLANS.dogma_hbs;
  if (!p) return '';
  const sk = skillsMap || BNCC_SKILL_DESCRIPTIONS;
  const skillLines = (p.bnccCodes || [])
    .filter(c => sk[c])
    .map(c => `- **${c}:** ${sk[c]}`);
  return [
    `# Plano de Aula (${p.durationMin} min) — ${p.title}`,
    `- **Público:** ${p.level}`,
    `- **Habilidades BNCC:** ${p.bnccCodes.join(', ')}`,
    ...(skillLines.length ? ['', '## Descrição Oficial das Habilidades BNCC', ...skillLines] : []),
    '',
    '## Objetivos de Aprendizagem',
    ...p.objectives.map(o => `- ${o}`),
    '',
    `## Cronograma Executável (${p.durationMin} minutos)`,
    ...p.timeline.map(t => `- **${t.min} · ${t.stage}:** ${t.action}`),
    ''
  ].join('\n');
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CASOS CLÍNICOS INVESTIGATIVOS MULTI-ETAPA (6 TRILHAS × 3 ETAPAS, SEM SPOILERS)
 * ═══════════════════════════════════════════════════════════════ */
export const CLINICAL_CASE_TRAILS = {
  case_hbs: {
    id: 'case_hbs',
    title: 'Caso 1 · Crises Vaso-Oclusivas & Diagnóstico HbA/HbS',
    atlasCh: 'diseases',
    summary: 'Paciente pediátrico, 6 anos, dactilite dolorosa recorrente e anemia hemolítica normocítica.',
    evidence: {
      tag: 'DADOS BRUTOS · PCR-RFLP DdeI (HBB Éxon 1 — 294 pb)',
      lines: [
        'Controle WT (5\'-CTGAG-3\', DdeI): fragmentos observados em 175 pb + 119 pb',
        'Amostra do paciente (DdeI): banda única observada em 294 pb',
        'Eletroforese Hb: HbS = 91% · HbF = 6% · HbA₂ = 3% · HbA = 0%'
      ]
    },
    jump: { mode: 'workbench', lab: 'research', subTab: 'pcr' },
    steps: [
      {
        stage: 'Etapa 1/3 · Hipótese Molecular',
        prompt: 'Na análise da cadeia β-globina (HBB, éxon 1), qual alteração molecular explica o empilhamento de fibras em hipóxia?',
        opts: [
          'Substituição missense c.20A>T (p.Glu7Val): troca glutamato por valina apolar',
          'Deleção frameshift no códon 6 que desloca o quadro e induz degradação completa do RNAm via NMD',
          'Expansão instável de repetições CGG na região 5\'-UTR do gene HBB bloqueando o promotor',
          'Inativação epigenética por hipermetilação da ilha CpG paterna silenciando o locus da β-globina'
        ],
        ans: 0,
        rationale: 'A troca polar → apolar (Glu → Val na posição 6 da cadeia madura pós-Met1 / posição 7 HGVS p.Glu7Val) cria um ponto de nucleação hidrofóbica que polimeriza desoxi-HbS.'
      },
      {
        stage: 'Etapa 2/3 · Confirmação Laboratorial (PCR-RFLP)',
        prompt: 'Ao digerir o amplicon de 294 pb do éxon 1 de HBB com a enzima DdeI (5\'-C↓TNAG-3\'), qual interpretação confirma homozigose SS?',
        opts: [
          'Abolição do sítio DdeI nos dois alelos → banda única de 294 pb',
          'Fragmentação completa do DNA amplificado em arraste necrótico inespecífico ao longo de toda a canaleta',
          'Duplicação de bandas no gel de agarose indicando trissomia completa do cromossomo 11 humano',
          'Presença simultânea de picos idênticos em 4 canais de Sanger sem qualquer diferença de base na sequência'
        ],
        ans: 0,
        rationale: 'A transversão c.20A>T altera CTGAG (sítio DdeI) para CTGTG, abolindo o corte enzimático característico do alelo HbA.'
      },
      {
        stage: 'Etapa 3/3 · Aconselhamento Genético Familiar',
        prompt: 'Ambos os pais são assintomáticos com traço falciforme (HbAS). Qual o risco de recorrência em uma próxima gestação?',
        opts: [
          '25% afetado (SS), 50% portador (AS) e 25% normal (AA)',
          '50% de chance de gerar criança afetada (SS), independentemente do genótipo herdado da mãe portadora',
          '100% dos filhos homens afetados por herança recessiva estritamente ligada ao cromossomo X materno',
          '0% de risco se o pai for portador heterozigoto, pois a herança da hemoglobina é estritamente mitocondrial'
        ],
        ans: 0,
        rationale: 'Herança autossômica recessiva clássica AS × AS segue segregação mendeliana 1 AA : 2 AS : 1 SS.'
      }
    ]
  },
  case_lynch: {
    id: 'case_lynch',
    title: 'Caso 2 · Síndrome de Lynch & Instabilidade de Microssatélites',
    atlasCh: 'regulation',
    summary: 'Homem, 39 anos, adenocarcinoma colorretal proximal com história familiar em 3 gerações consecutivas.',
    evidence: {
      tag: 'DADOS BRUTOS · IHQ TUMORAL + PAINEL BETHESDA + MSH2',
      lines: [
        'IHQ Tumoral: MLH1 (+) · PMS2 (+) · MSH2 (AUSENTE) · MSH6 (AUSENTE)',
        'Painel Bethesda (BAT25/BAT26/NR21/NR24/MONO27): 5/5 marcadores alterados',
        'Sequenciamento MSH2 Éxon 5: variante nonsense a 310 nt antes da última junção éxon-éxon'
      ]
    },
    jump: { mode: 'workbench', lab: 'regulation', subTab: 'repair' },
    steps: [
      {
        stage: 'Etapa 1/3 · Padrão Genealógico',
        prompt: 'Múltiplos casos em 3 gerações sem salto de geração e com transmissão homem-a-homem sugerem qual modelo?',
        opts: [
          'Autossômico Dominante (AD) de predisposição',
          'Autossômico Recessivo dependente de consanguinidade entre pais assintomáticos portadores',
          'Herança Mitocondrial estritamente materna transmitida apenas a partir de mulheres afetadas',
          'Dissomia Uniparental materna na região 15q11-q13 associada a perda de imprinting genômico'
        ],
        ans: 0,
        rationale: 'Transmissão vertical contínua em ambos os sexos e pai-para-filho é marca clássica de herança Autossômica Dominante.'
      },
      {
        stage: 'Etapa 2/3 · Via de Reparo & Biomarcador',
        prompt: 'O painel mostra perda nuclear de MSH2/MSH6 na imuno-histoquímica e instabilidade de microssatélites. Qual via falhou?',
        opts: [
          'MMR (Reparo de Pareamento Incorreto pós-replicativo)',
          'NER (Reparo por Excisão de Nucleotídeos de dímeros de timina induzidos por radiação UV)',
          'BER (Reparo por Excisão de Bases desaminadas mediado por glicosilases específicas)',
          'NHEJ (Ligação não homóloga de extremidades duplas durante recombinação V(D)J em linfócitos)'
        ],
        ans: 0,
        rationale: 'O heterodímero MutSα (MSH2–MSH6) reconhece loops de inserção/deleção em repetições curtas após a replicação (MMR).'
      },
      {
        stage: 'Etapa 3/3 · Decisão Terapêutica & ACMG',
        prompt: 'Variante nonsense em MSH2 no éxon 5 (310 nt antes da última EJC) foi detectada. Qual o destino do transcrito e classificação ACMG?',
        opts: [
          'Degradação via NMD (>55 nt) → PVS1 + PM2 + PP4 (Classe 5 Patogênica)',
          'Escape completo ao NMD produzindo proteína hiperativa dominante positiva que bloqueia o reparo',
          'Variante benigna sinônima sem impacto funcional na tradução ou estabilidade do transcrito (BA1)',
          'Artefato técnico de sequenciamento causado por baixíssima cobertura e viés extremo de fita'
        ],
        ans: 0,
        rationale: 'Códon de parada prematuro >55 nt antes da última EJC aciona NMD (perda de função PVS1 em gene cujo mecanismo é LOF).'
      }
    ]
  },
  case_codeine: {
    id: 'case_codeine',
    title: 'Caso 3 · Farmacogenética CPIC & Emergência Pós-Operatória',
    atlasCh: 'clinical',
    summary: 'Criança pós-amigdalectomia apresentou sonolência severa e depressão respiratória após dose usual de Codeína.',
    evidence: {
      tag: 'DADOS BRUTOS · GENOTIPAGEM CYP2D6 + PAINEL VCF',
      lines: [
        'Genotipagem CYP2D6: *1/*1×N (duplicação funcional · Activity Score ≥ 3,0)',
        'Linha VCF controle: chr22:42126611 · GT=0/1 · DP=140× · VAF=49% · GQ=99 · FILTER=PASS',
        'Morfina livre sérica: 4× acima do limite terapêutico após dose padrão de codeína'
      ]
    },
    jump: { mode: 'workbench', lab: 'clinical', subTab: 'pgx' },
    steps: [
      {
        stage: 'Etapa 1/3 · Metabolismo Hepático',
        prompt: 'Por que a Codeína provocou toxicidade opioide aguda grave neste paciente?',
        opts: [
          'Metabolizador Ultrarrápido (CYP2D6 *1/*1×N) converte codeína em excesso de morfina',
          'Metabolizador Lento (CYP2D6 *4/*4) bloqueia integralmente a O-desmetilação hepática em morfina ativa',
          'Mutação bialélica no transportador SLCO1B1 impediu a excreção renal do analgésico e da estatina',
          'Deficiência completa da enzima DPYD bloqueou o catabolismo hepático de pirimidinas fluoradas'
        ],
        ans: 0,
        rationale: 'A Codeína é um pró-fármaco; duplicação funcional de CYP2D6 (AS >= 3.0) acelera sua O-desmetilação em morfina ativa.'
      },
      {
        stage: 'Etapa 2/3 · Verificação no Laudo VCF',
        prompt: 'Em outro exame do paciente, um painel VCF mostra variante VAF = 49%, DP = 140×, GQ = 99 e FILTER = PASS. Isso indica:',
        opts: [
          'Variante germinativa heterozigota de alta confiança',
          'Artefato técnico de amplificação por PCR decorrente de profundidade de leitura muito baixa (<20×)',
          'Subclone somático tumoral restrito a menos de 10% das células amostradas na biópsia líquida',
          'Contaminação bacteriana na biblioteca de sequenciamento sem suporte de leituras alternativas'
        ],
        ans: 0,
        rationale: 'VAF ~50% com profundidade 140× e GQ 99 é a assinatura típica de variante germinativa heterozigota constitucional.'
      },
      {
        stage: 'Etapa 3/3 · Conduta Clínica CPIC',
        prompt: 'Segundo diretriz CPIC para CYP2D6 UM (*1/*1×N), qual conduta de prescrição é segura?',
        opts: [
          'Evitar Codeína/Tramadol; usar analgésico independente de CYP2D6',
          'Dobrar a dose diária de Codeína oral para compensar a depuração hepática acelerada do fármaco',
          'Substituir o esquema analgésico pós-operatório por Sinvastatina 80 mg/dia de uso contínuo',
          'Manter a prescrição de Codeína associada a inibidor seletivo de PARP1 para reduzir toxicidade'
        ],
        ans: 0,
        rationale: 'Diretriz CPIC proíbe Codeína e Tramadol em metabolizadores ultrarrápidos CYP2D6 devido ao risco fatal de intoxicação por morfina.'
      }
    ]
  },
  case_fmr1: {
    id: 'case_fmr1',
    title: 'Caso 4 · Antecipação Genética & Epigenética (X Frágil)',
    atlasCh: 'clinical',
    summary: 'Menino com atraso de linguagem e macroorquidismo; avô materno desenvolveu tremor de intenção tardio (FXTAS).',
    evidence: {
      tag: 'DADOS BRUTOS · TP-PCR & ENSAIO CpG EM FMR1 (Xq27.3)',
      lines: [
        'Avô materno (I-1): 85× CGG na 5\'-UTR de FMR1 (promotor não metilado)',
        'Mãe (II-2): 29× / 95× CGG na 5\'-UTR de FMR1 (fenótipo cognitivo típico)',
        'Probando (III-1): >240× CGG + aumento acentuado de 5mC no promotor de FMR1'
      ]
    },
    jump: { mode: 'workbench', lab: 'clinical', subTab: 'repeats' },
    steps: [
      {
        stage: 'Etapa 1/3 · Classificação da Trinca CGG',
        prompt: 'O avô apresenta 85 repetições CGG na 5\'-UTR de FMR1 e o neto apresenta >240 CGG. Como se classificam esses dois alelos?',
        opts: [
          'Avô: Pré-mutação (55–200×) · Neto: Mutação Completa (>200×)',
          'Avô: Alelo Normal estável (≤44× CGG) · Neto: Zona Cinza intermediária (45–54× CGG)',
          'Ambos apresentam translocação recíproca balanceada t(9;22) formando o gene de fusão BCR-ABL1',
          'Expansão intrônica de repetições GAA com herança autossômica recessiva típica de Friedreich'
        ],
        ans: 0,
        rationale: 'Entre 55–200 repetições CGG caracteriza pré-mutação (associada a FXTAS); acima de 200 CGG define mutação completa.'
      },
      {
        stage: 'Etapa 2/3 · Mecanismo Epigenético de Silenciamento',
        prompt: 'Por que a expansão >200 CGG no neto causa perda total da proteína FMRP?',
        opts: [
          'Hipermetilação CpG e condensação em heterocromatina silenciam FMR1',
          'A proteína FMRP mutante adquire atividade enzimática exagerada provocando ganho de função tóxico',
          'Um códon de parada prematuro no último éxon escapa ao NMD gerando peptídeo truncado instável',
          'O complexo bacteriano cAMP-CAP impede o acoplamento da subunidade ribossomal 80S ao RNAm'
        ],
        ans: 0,
        rationale: 'A expansão completa induz metilação CpG (5mC) e remodelamento em heterocromatina transcricionalmente inativa em FMR1.'
      },
      {
        stage: 'Etapa 3/3 · Antecipação Materna',
        prompt: 'Por que a gravidade surgiu na infância do neto enquanto a mãe (95 CGG) e o avô tiveram quadro leve/tardio?',
        opts: [
          'Expansão instável da pré-mutação CGG na transmissão materna (Antecipação)',
          'Imprinting exclusivamente paterno com silenciamento seletivo de genes do cromossomo Y humano',
          'Reversão espontânea do cromossomo Filadélfia durante a meiose I da ovogênese embrionária',
          'Efeito Bulmer sob seleção direcional reduzindo a variância genética aditiva entre gerações'
        ],
        ans: 0,
        rationale: 'Pré-mutações CGG femininas expandem dramaticamente na ovogênese/embriogênese inicial para >200 repetições (antecipação ligada ao X).'
      }
    ]
  },
  case_crispr_casgevy: {
    id: 'case_crispr_casgevy',
    title: 'Caso 5 · Terapia Gênica CRISPR (Casgevy / HbF · ENEM)',
    atlasCh: 'crispr',
    summary: 'Jovem de 18 anos com anemia falciforme grave é avaliado para terapia gênica ex vivo com CRISPR-Cas9.',
    evidence: {
      tag: 'DADOS CLÍNICOS · EDIÇÃO EX VIVO EM CÉLULAS-TRONCO CD34⁺',
      lines: [
        'Alvo editado: região regulatória (enhancer eritroide) do repressor BCL11A',
        'Motivo adjacente ao alvo (SpCas9): 5\'-NGG-3\' · Reparo celular predominante: NHEJ',
        'Pós-infusão (6 meses): Hemoglobina Fetal (HbF) elevou-se de 4% para 42%'
      ]
    },
    jump: { mode: 'workbench', lab: 'crispr' },
    steps: [
      {
        stage: 'Etapa 1/3 · Estratégia Terapêutica Molecular',
        prompt: 'Por que a inativação do enhancer de BCL11A reduz drasticamente as crises vaso-oclusivas na anemia falciforme?',
        opts: [
          'Reativa a produção de Hemoglobina Fetal (HbF), impedindo polimerização da HbS',
          'Substitui todos os cromossomos 11 das hemácias maduras por cópias bacterianas resistentes',
          'Bloqueia permanentemente a transcrição de todas as globinas α e γ na medula óssea adulta',
          'Converte o ácido glutâmico do plasma em ferro heme livre durante a circulação pulmonar'
        ],
        ans: 0,
        rationale: 'BCL11A silencia a γ-globina após o nascimento; ao desativá-lo nas células eritroides, a HbF (α₂γ₂) volta a ser produzida e dilui/inibe as fibras de HbS.'
      },
      {
        stage: 'Etapa 2/3 · Mecanismo da Nuclease SpCas9',
        prompt: 'Qual combinação molecular permite que a SpCas9 realize o corte preciso no enhancer de BCL11A?',
        opts: [
          'sgRNA complementar + reconhecimento do PAM 5\'-NGG-3\' gerando DSB',
          'Primer de RNA da primase bacteriana associado à DNA Ligase sem necessidade de motivo PAM',
          'Reconhecimento exclusivo de íntrons 5\'-GU···AG-3\' pelo spliceossomo nuclear U1/U2',
          'Quebra aleatória da fita simples em qualquer timina do genoma sem pareamento por RNA guia'
        ],
        ans: 0,
        rationale: 'A SpCas9 exige pareamento do sgRNA (20 nt) adjacente a um sítio PAM 5\'-NGG-3\' para clivar ambas as fitas (DSB), seguido de indels por NHEJ que inativam o enhancer.'
      },
      {
        stage: 'Etapa 3/3 · Bioética & Hereditariedade',
        prompt: 'Após a cura funcional do paciente por edição ex vivo de células-tronco da medula, seus futuros filhos herdarão essa edição?',
        opts: [
          'Não: edição somática não altera os gametas (linhagem germinativa)',
          'Sim: 100% dos descendentes herdam automaticamente a edição porque o sangue circula pelas gônadas',
          'Sim: apenas filhos do sexo masculino herdam edições realizadas por CRISPR-Cas9 em medula',
          'Depende exclusivamente da alimentação materna durante o primeiro trimestre da gestação'
        ],
        ans: 0,
        rationale: 'Terapias gênicas somáticas modificam apenas tecidos específicos (células CD34⁺ hematopoéticas), mantendo os gametas inalterados.'
      }
    ]
  },
  case_abo_down: {
    id: 'case_abo_down',
    title: 'Caso 6 · Aconselhamento ABO & Trissomia 21 (ENEM)',
    atlasCh: 'cytogen',
    summary: 'Casal em aconselhamento genético apresenta dúvidas sobre tipagem sanguínea familiar (ABO) e achado citogenético fetal.',
    evidence: {
      tag: 'DADOS CLÍNICOS · TIPAGEM ABO FAMILIAR & CARIÓTIPO',
      lines: [
        'Tipagem ABO dos pais: Mãe tipo A · Pai tipo B · Primeiro filho tipo O',
        'Cariótipo fetal em metáfase bandeada (ISCN): 47,XY,+21',
        'Análise de marcadores polimórficos: dois cromossomos 21 distintos de origem materna'
      ]
    },
    jump: { mode: 'workbench', lab: 'karyotype' },
    steps: [
      {
        stage: 'Etapa 1/3 · Genótipos Parentais no Sistema ABO',
        prompt: 'Sabendo que a mãe é tipo A, o pai é tipo B e o primeiro filho é tipo O (ii), quais são os genótipos dos pais?',
        opts: [
          'Mãe Iᴬi e Pai Iᴮi (ambos heterozigotos)',
          'Mãe homozigota IᴬIᴬ e Pai homozigoto IᴮIᴮ transmitindo alelos codominantes ao filho tipo O',
          'Mãe IᴬIᴮ e Pai ii, pois o alelo i domina completamente sobre os alelos Iᴬ e Iᴮ na fecundação',
          'Impossível biologicamente determinar os genótipos parentais sem sequenciamento de exoma completo'
        ],
        ans: 0,
        rationale: 'Para gerar filho tipo O (ii), cada genitor precisou doar um alelo recessivo i; portanto, a mãe tipo A é Iᴬi e o pai tipo B é Iᴮi.'
      },
      {
        stage: 'Etapa 2/3 · Interpretação da Fórmula ISCN',
        prompt: 'A fórmula citogenética 47,XY,+21 observada no cariótipo fetal caracteriza qual condição?',
        opts: [
          'Trissomia livre do cromossomo 21 (Síndrome de Down, sexo masculino)',
          'Monossomia do cromossomo sexual X (Síndrome de Turner) com perda de um cromossomo inteiro',
          'Translocação recíproca balanceada t(9;22) associada à leucemia mieloide crônica em adultos',
          'Triploidia completa (69,XXY) resultante da fecundação simultânea por dois espermatozoides'
        ],
        ans: 0,
        rationale: '47 indica um cromossomo extra (2n+1), XY indica sexo cromossômico masculino e +21 especifica a cópia adicional do autossomo 21.'
      },
      {
        stage: 'Etapa 3/3 · Origem Meiótica da Aneuploidia',
        prompt: 'A presença de dois cromossomos 21 homólogos distintos de origem materna indica erro em qual divisão celular?',
        opts: [
          'Não-disjunção dos homólogos na Meiose I materna',
          'Separação prematura das cromátides irmãs idênticas exclusivamente durante a mitose pós-zigótica',
          'Falha na replicação semiconservativa da fita líder pela DNA Polimerase ε na fase S paterna',
          'Recombinação não homóloga (NHEJ) fundindo todos os autossomos acrocêntricos na prófase II'
        ],
        ans: 0,
        rationale: 'Quando o gameta recebe os dois homólogos diferentes (heterodissomia), o erro ocorreu na Meiose I (não separação dos cromossomos homólogos).'
      }
    ]
  }
};

export const CASE_AXIS_MAP = Object.freeze({
  case_hbs: 'molecular',
  case_lynch: 'regulation',
  case_codeine: 'clinical',
  case_fmr1: 'clinical',
  case_crispr_casgevy: 'crispr',
  case_abo_down: 'karyotype'
});

export function evaluateClinicalCaseStep(caseId, stepIdx, optionIdx) {
  const c = CLINICAL_CASE_TRAILS[caseId];
  const st = c?.steps?.[stepIdx];
  if (!st) return { valid: false, ok: false, rationale: '' };
  const ok = Number(optionIdx) === st.ans;
  return {
    valid: true,
    ok,
    correctIndex: st.ans,
    correctText: st.opts[st.ans],
    rationale: st.rationale
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 4. SIMULADO ENEM CRONOMETRADO
 * ═══════════════════════════════════════════════════════════════ */
export function buildEnemMockExam(staticBank = [], { count = 10, seedOffset = 0, layer = '' } = {}) {
  const target = Math.max(4, Math.min(20, Math.round(Number(count) || 10)));
  const pool = (Array.isArray(staticBank) ? staticBank : []).filter(q => q && q.q && q.correct && Array.isArray(q.distractors));
  const enemFirst = pool.filter(q => q.enem);
  const others = pool.filter(q => !q.enem && (layer !== 'basic' || (q.diff !== 'dificil' && q.cat !== 'regulation' && q.cat !== 'clinical')));

  const pickFrom = (arr, need, pickedList, salt = 1) => {
    if (!arr.length || pickedList.length >= target) return;
    const perm = seededPermute(arr, (Number(seedOffset) || 0) + salt * 97 + need);
    for (let i = 0; i < perm.length && pickedList.length < target; i++) {
      const raw = perm[i];
      const rawOpts = [raw.correct, ...raw.distractors.slice(0, 3)];
      const rotated = seededPermute(rawOpts, hashSeed(raw.q, pickedList.length + 11));
      const ans = rotated.indexOf(raw.correct);
      pickedList.push({
        num: pickedList.length + 1,
        cat: raw.cat || 'molecular',
        diff: raw.diff || 'medio',
        q: raw.q,
        opts: rotated,
        ans,
        exp: raw.exp || '',
        visualSpec: raw.visualSpec || null
      });
    }
  };

  const picked = [];
  pickFrom(enemFirst, target, picked, 1);
  if (picked.length < target) pickFrom(others, target - picked.length, picked, 2);

  return {
    total: picked.length,
    durationSec: picked.length * 180, // 3 minutos por questão (ritmo ENEM Ciências da Natureza)
    questions: picked
  };
}

export function gradeEnemMockExam(exam, answersMap = {}, elapsedSec = 0) {
  const qs = exam?.questions || [];
  const total = qs.length;
  let score = 0;
  const byAxis = {};

  qs.forEach((q, idx) => {
    const picked = answersMap[idx];
    const ok = picked !== undefined && Number(picked) === q.ans;
    if (ok) score++;
    if (!byAxis[q.cat]) byAxis[q.cat] = { ok: 0, tot: 0 };
    byAxis[q.cat].tot++;
    if (ok) byAxis[q.cat].ok++;
  });

  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const sec = Math.max(1, Math.round(Number(elapsedSec) || 0));
  const avgSecPerQ = total > 0 ? Number((sec / total).toFixed(1)) : 0;

  return {
    score,
    total,
    pct,
    elapsedSec: sec,
    avgSecPerQ,
    byAxis,
    passedBadge: pct >= 70 ? 'Desempenho Competitivo (≥70%)' : (pct >= 50 ? 'Em Consolidação (50–69%)' : 'Reforçar Base no Atlas (<50%)')
  };
}

/* ═══════════════════════════════════════════════════════════════
 * 5. CONSOLIDADOR "MEU PROGRESSO"
 * ═══════════════════════════════════════════════════════════════ */
export function computeStudentProgressSummary({
  mastery = null,
  extraAtlasSolved = [],
  mistakes = [],
  missionsDone = 0,
  totalMissions = MISSION_TOTAL,
  casesCompleted = [],
  totalCases = Object.keys(CLINICAL_CASE_TRAILS).length,
  mockHistory = [],
  srsMap = {},
  nowMs = Date.now()
} = {}) {
  const axisStats = mastery?.axisStats && typeof mastery.axisStats === 'object' ? mastery.axisStats : {};
  let quizOk = 0;
  let quizTot = 0;
  const axisBreakdown = Object.entries(axisStats).map(([axis, st]) => {
    const ok = Number(st?.ok) || 0;
    const tot = Number(st?.tot) || 0;
    quizOk += ok;
    quizTot += tot;
    return { axis, ok, tot, pct: tot > 0 ? Math.round((ok / tot) * 100) : 0 };
  });

  const quizAccuracyPct = quizTot > 0 ? Math.round((quizOk / quizTot) * 100) : 0;
  const atlasUnion = new Set([
    ...(Array.isArray(mastery?.atlasSolved) ? mastery.atlasSolved : []),
    ...(Array.isArray(extraAtlasSolved) ? extraAtlasSolved : [])
  ]);
  const atlasSolved = atlasUnion.size;
  const atlasTotal = 11;
  const casesDone = Array.isArray(casesCompleted) ? casesCompleted.length : 0;
  const mocks = Array.isArray(mockHistory) ? mockHistory : [];
  const mockBestPct = mocks.length ? Math.max(...mocks.map(m => Number(m?.pct) || 0)) : 0;

  let srsReviewed = 0;
  let srsDue = 0;
  if (srsMap && typeof srsMap === 'object') {
    Object.values(srsMap).forEach((card) => {
      if (card && typeof card === 'object') {
        srsReviewed++;
        if ((Number(card.nextReviewAt) || 0) <= nowMs) srsDue++;
      }
    });
  }

  // Índice composto de avanço global (Atlas 32%, Casos 23%, Missões 19%, Avaliação com piso de volume 18%, SRS 8%)
  const compAtlas = Math.min(1, atlasSolved / atlasTotal) * 32;
  const compCases = Math.min(1, casesDone / Math.max(1, totalCases)) * 23;
  const compMissions = Math.min(1, Number(missionsDone) / Math.max(1, totalMissions)) * 19;
  const evalWeightPct = (quizTot > 0 && mocks.length > 0)
    ? (0.6 * quizAccuracyPct + 0.4 * mockBestPct)
    : (quizTot > 0 ? quizAccuracyPct : mockBestPct);
  const evalVolumeFactor = Math.min(1, (quizTot + mocks.length * 5) / 8);
  const compEval = (evalWeightPct / 100) * 18 * evalVolumeFactor;
  const compSrs = Math.min(1, srsReviewed / 4) * 8;
  const overallPct = Math.round(compAtlas + compCases + compMissions + compEval + compSrs);

  return {
    overallPct,
    quizOk,
    quizTot,
    quizAccuracyPct,
    bestScore: Number(mastery?.bestScore) || 0,
    atlasSolved,
    atlasTotal,
    missionsDone: Number(missionsDone) || 0,
    totalMissions,
    casesDone,
    totalCases,
    mistakesPending: Array.isArray(mistakes) ? mistakes.length : 0,
    srsReviewed,
    srsDue,
    mockCount: mocks.length,
    mockBestPct,
    axisBreakdown
  };
}

export function formatStudentProgressMarkdown(summary = {}, axisLabels = {}) {
  const s = summary || {};
  const lines = [
    '# Meu Progresso em Genética & Biologia Molecular — ProteinSynthesis 3.0',
    `- **Data do relatório:** ${new Date().toLocaleDateString('pt-BR')}`,
    `- **Avanço Global:** ${s.overallPct || 0}%`,
    `- **Acurácia no Quiz:** ${s.quizAccuracyPct || 0}% (${s.quizOk || 0}/${s.quizTot || 0})`,
    `- **Atlas:** ${s.atlasSolved || 0}/${s.atlasTotal || 11} capítulos concluídos`,
    `- **Casos Clínicos & Missões:** ${s.casesDone || 0}/${s.totalCases || Object.keys(CLINICAL_CASE_TRAILS).length} casos · ${s.missionsDone || 0}/${s.totalMissions || MISSION_TOTAL} missões`,
    `- **Simulados ENEM:** ${s.mockCount || 0} realizados (Melhor nota: ${s.mockBestPct || 0}%)`,
    `- **Flashcards SRS:** ${s.srsReviewed || 0} termos revisados (${s.srsDue || 0} pendentes hoje)`,
    `- **Caderno de Erros pendentes:** ${s.mistakesPending || 0}`,
    '',
    '## Desempenho por Eixo Temático'
  ];
  if (Array.isArray(s.axisBreakdown) && s.axisBreakdown.length) {
    s.axisBreakdown.forEach((ax) => {
      lines.push(`- **${axisLabels[ax.axis] || ax.axis}:** ${ax.pct}% (${ax.ok}/${ax.tot})`);
    });
  } else {
    lines.push('- Nenhuma questão respondida ainda por eixo temático.');
  }
  lines.push('');
  return lines.join('\n');
}
