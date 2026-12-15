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

const ESC_GIFT_RE = /([\\~=#{}:])/g;
export function escapeGiftText(text = '') {
  return String(text || '').replace(ESC_GIFT_RE, '\\$1').replace(/\r?\n/g, ' ').trim();
}

function normalizeQuestionList(raw = []) {
  const list = Array.isArray(raw) ? raw : [];
  return list.map((item, idx) => {
    // Formato Quiz estático/dinâmico: { q, opts, ans, exp } ou { q, correct, distractors, exp }
    if (item && item.q) {
      let opts = Array.isArray(item.opts) ? [...item.opts] : null;
      let ans = Number.isInteger(item.ans) ? item.ans : 0;
      if (!opts && item.correct) {
        opts = [item.correct, ...(Array.isArray(item.distractors) ? item.distractors : [])];
        ans = 0;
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
  const lines = [`// Exportado pelo ProteinSynthesis Beta 2.0 (Moodle GIFT)`, `$CATEGORY: $course$/${escapeGiftText(category)}`, ''];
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
      lines.push(`${tag}${escapeGiftText(q.prompt)} {\n  ####${escapeGiftText(q.exp || 'Ver gabarito docente.')}\n}`, '');
    }
  });
  return lines.join('\n').trimEnd() + '\n';
}

const FORMULA_INJECTION_RE = /^[=+\-@\t\r]/;
function csvCell(val = '') {
  let s = String(val ?? '').replace(/\r?\n/g, ' ');
  if (FORMULA_INJECTION_RE.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function formatGoogleFormsCsv(rawQuestions = []) {
  const normalized = normalizeQuestionList(rawQuestions);
  const header = ['Numero', 'Eixo', 'Dificuldade', 'Enunciado', 'Opcao_A', 'Opcao_B', 'Opcao_C', 'Opcao_D', 'Gabarito', 'Explicacao'].map(csvCell).join(',');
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
    ].map(csvCell).join(','));
  });
  return '\uFEFF' + rows.join('\r\n') + '\r\n';
}

/* ═══════════════════════════════════════════════════════════════
 * 2. ROTEIROS DE AULA BNCC (50 MINUTOS)
 * ═══════════════════════════════════════════════════════════════ */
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
      { min: '40–50 min', stage: 'Checagem Formativa', action: 'Concluir a Missão 5 ("Salve a Hemácia"), resolver 4 questões do Quiz (ENEM/Molecular) ou gerar Lista A4 Tipo A+B.', nav: { mode: 'evaluation' } }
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
  }
};

export function formatLessonPlanMarkdown(planId = 'dogma_hbs') {
  const p = BNCC_LESSON_PLANS[planId] || BNCC_LESSON_PLANS.dogma_hbs;
  return [
    `# Plano de Aula (${p.durationMin} min) — ${p.title}`,
    `- **Público:** ${p.level}`,
    `- **Habilidades BNCC:** ${p.bnccCodes.join(', ')}`,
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
 * 3. CASOS CLÍNICOS INVESTIGATIVOS MULTI-ETAPA (3 ETAPAS CADA)
 * ═══════════════════════════════════════════════════════════════ */
export const CLINICAL_CASE_TRAILS = {
  case_hbs: {
    id: 'case_hbs',
    title: 'Caso 1 · Crises Vaso-Oclusivas & Diagnóstico HbA/HbS',
    summary: 'Paciente pediátrico, 6 anos, dactilite dolorosa recorrente e anemia hemolítica normocítica.',
    evidence: {
      tag: 'EVIDÊNCIA LABORATORIAL · PCR-RFLP DdeI (HBB Éxon 1 — 294 pb)',
      lines: [
        'HbA (WT · 5\'-CTGAG-3\'): clivado por DdeI → 175 pb + 119 pb',
        'HbS (c.20A>T · 5\'-CTGTG-3\'): perda do sítio → banda diagnóstica única de 294 pb',
        'Eletroforese Hb: HbS = 91% · HbF = 6% · HbA₂ = 3% · HbA = 0% (Homozigoto SS)'
      ]
    },
    jump: { mode: 'workbench', lab: 'research', subTab: 'pcr' },
    steps: [
      {
        stage: 'Etapa 1/3 · Hipótese Molecular',
        prompt: 'Na análise da cadeia β-globina (HBB, éxon 1), qual alteração molecular explica o empilhamento de fibras em hipóxia?',
        opts: [
          'Substituição missense c.20A>T (p.Glu7Val): troca ácido glutâmico polar por valina hidrofóbica',
          'Deleção frameshift no códon 6 gerando STOP precoce e NMD completo',
          'Expansão de repetições CGG na região 5\'-UTR do gene HBB',
          'Inativação epigenética por hipermetilação da ilha CpG paterna'
        ],
        ans: 0,
        rationale: 'A troca polar → apolar (Glu → Val na posição 6 da cadeia madura pós-Met1 / posição 7 HGVS p.Glu7Val) cria um ponto de nucleação hidrofóbica que polimeriza desoxi-HbS.'
      },
      {
        stage: 'Etapa 2/3 · Confirmação Laboratorial (PCR-RFLP)',
        prompt: 'Ao digerir o amplicon de 294 pb do éxon 1 de HBB com a enzima DdeI (5\'-C↓TNAG-3\'), qual perfil confirma homozigose SS?',
        opts: [
          'Perda do sítio polimórfico DdeI no códon 7 → banda diagnóstica maior não clivada (294 pb em vez de 175 + 119 pb)',
          'Fragmentação completa do DNA em arraste necrótico inespecífico',
          'Duplicação de bandas indicando trissomia do cromossomo 11',
          'Presença simultânea de picos idênticos em 4 canais de Sanger sem diferença de base'
        ],
        ans: 0,
        rationale: 'A transversão c.20A>T altera CTGAG (sítio DdeI) para CTGTG, abolindo o corte enzimático característico do alelo HbA.'
      },
      {
        stage: 'Etapa 3/3 · Aconselhamento Genético Familiar',
        prompt: 'Ambos os pais são assintomáticos com traço falciforme (HbAS). Qual o risco de recorrência em uma próxima gestação?',
        opts: [
          '25% afetado (SS), 50% portador assintomático (AS) e 25% normal (AA)',
          '50% afetado (SS), independente do genótipo materno',
          '100% dos filhos homens afetados por herança ligada ao X',
          '0% se o pai for portador (herança estritamente mitocondrial)'
        ],
        ans: 0,
        rationale: 'Herança autossômica recessiva clássica AS × AS segue segregação mendeliana 1 AA : 2 AS : 1 SS.'
      }
    ]
  },
  case_lynch: {
    id: 'case_lynch',
    title: 'Caso 2 · Síndrome de Lynch & Instabilidade de Microssatélites',
    summary: 'Homem, 39 anos, adenocarcinoma colorretal proximal com história familiar em 3 gerações consecutivas.',
    evidence: {
      tag: 'EVIDÊNCIA ANATOMOPATOLÓGICA & MOLECULAR · IHQ + MSI + MSH2',
      lines: [
        'IHQ Tumoral: MLH1 (+) · PMS2 (+) · MSH2 (AUSENTE) · MSH6 (AUSENTE)',
        'Painel Bethesda (BAT25/BAT26/NR21/NR24/MONO27): 5/5 instáveis → MSI-High',
        'Sequenciamento MSH2 Éxon 5: variante nonsense 310 nt à montante da última EJC (>55 nt)'
      ]
    },
    jump: { mode: 'workbench', lab: 'regulation', subTab: 'repair' },
    steps: [
      {
        stage: 'Etapa 1/3 · Padrão Genealógico',
        prompt: 'Múltiplos casos em 3 gerações sem salto de geração e com transmissão homem-a-homem sugerem qual modelo?',
        opts: [
          'Autossômico Dominante (AD) de predisposição hereditária',
          'Autossômico Recessivo dependente de consanguinidade',
          'Herança Mitocondrial estritamente materna',
          'Dissomia Uniparental materna em 15q11-q13'
        ],
        ans: 0,
        rationale: 'Transmissão vertical contínua em ambos os sexos e pai-para-filho é marca clássica de herança Autossômica Dominante.'
      },
      {
        stage: 'Etapa 2/3 · Via de Reparo & Biomarcador',
        prompt: 'O painel mostra perda nuclear de MSH2/MSH6 na imuno-histoquímica e instabilidade de microssatélites (MSI-H). Qual via falhou?',
        opts: [
          'MMR (Mismatch Repair — Reparo de Pareamento Incorreto pós-replicativo)',
          'NER (Excision Repair de dímeros de timina induzidos por UV)',
          'BER (Base Excision Repair de citosinas desaminadas)',
          'NHEJ (Ligação não homóloga em linfócitos B/T)'
        ],
        ans: 0,
        rationale: 'O heterodímero MutSα (MSH2–MSH6) reconhece loops de inserção/deleção em repetições curtas após a replicação (MMR).'
      },
      {
        stage: 'Etapa 3/3 · Decisão Terapêutica & ACMG',
        prompt: 'Variante nonsense em MSH2 no éxon 5 (310 nt à montante da última EJC) foi detectada. Qual o destino do transcrito e classificação ACMG?',
        opts: [
          'Degradação via NMD (>55 nt da última EJC) → haploinsuficiência (PVS1 + PM2 + PP4) · Classe 5 Patogênica',
          'Escape ao NMD com proteína hiperativa dominante positiva',
          'Variante benigna sinônima sem impacto funcional (BA1)',
          'Artefato de sequenciamento por baixíssima cobertura'
        ],
        ans: 0,
        rationale: 'Códon de parada prematuro >55 nt antes da última EJC aciona NMD (perda de função PVS1 em gene cujo mecanismo é LOF).'
      }
    ]
  },
  case_codeine: {
    id: 'case_codeine',
    title: 'Caso 3 · Farmacogenética CPIC & Emergência Pós-Operatória',
    summary: 'Criança pós-amigdalectomia apresentou sonolência severa e depressão respiratória após dose usual de Codeína.',
    evidence: {
      tag: 'EVIDÊNCIA FARMACOGENÉTICA & VCF · CYP2D6 + PAINEL CLÍNICO',
      lines: [
        'Genotipagem CYP2D6: *1/*1×N (duplicação funcional · Activity Score ≥ 3.0 → UM)',
        'Linha VCF controle: chr22:42126611 · GT=0/1 · DP=140× · VAF=49% · GQ=99 · FILTER=PASS',
        'Nível sérico de morfina livre: 4× acima da faixa terapêutica após dose padrão de codeína'
      ]
    },
    jump: { mode: 'workbench', lab: 'clinical', subTab: 'pgx' },
    steps: [
      {
        stage: 'Etapa 1/3 · Metabolismo Hepático',
        prompt: 'Por que a Codeína provocou toxicidade opioide aguda grave neste paciente?',
        opts: [
          'Paciente é Metabolizador Ultrarrápido (CYP2D6 *1/*1×N), convertendo Codeína em Morfina em excesso',
          'Paciente é Metabolizador Lento (CYP2D6 *4/*4), bloqueando a conversão em Morfina',
          'Mutação em SLCO1B1 impediu excreção renal da estatina associada',
          'Deficiência completa de DPYD bloqueou o catabolismo de pirimidinas'
        ],
        ans: 0,
        rationale: 'A Codeína é um pró-fármaco; duplicação funcional de CYP2D6 (AS >= 3.0) acelera sua O-desmetilação em morfina ativa.'
      },
      {
        stage: 'Etapa 2/3 · Verificação no Laudo VCF',
        prompt: 'Em outro exame do paciente, um painel VCF mostra variante VAF = 49%, DP = 140×, GQ = 99 e FILTER = PASS. Isso indica:',
        opts: [
          'Variante germinativa heterozigota de alta confiança analítica',
          'Artefato técnico de PCR devido a baixo DP (<20×)',
          'Subclone somático tumoral restrito a <10% das células',
          'Contaminação bacteriana sem leitura alternativa'
        ],
        ans: 0,
        rationale: 'VAF ~50% com profundidade 140× e GQ 99 é a assinatura típica de variante germinativa heterozigota constitucional.'
      },
      {
        stage: 'Etapa 3/3 · Conduta Clínica CPIC',
        prompt: 'Segundo diretriz CPIC para CYP2D6 UM (*1/*1×N), qual conduta de prescrição é segura?',
        opts: [
          'Contraindicar Codeína e Tramadol; usar analgésico não dependente de CYP2D6 (ex.: AINE/Paracetamol)',
          'Dobrar a dose de Codeína para compensar a depuração rápida',
          'Substituir por Sinvastatina 80 mg/dia',
          'Manter a Codeína associada a inibidor de PARP1'
        ],
        ans: 0,
        rationale: 'Diretriz CPIC proíbe Codeína e Tramadol em metabolizadores ultrarrápidos CYP2D6 devido ao risco fatal de intoxicação por morfina.'
      }
    ]
  },
  case_fmr1: {
    id: 'case_fmr1',
    title: 'Caso 4 · Antecipação Genética & Epigenética (X Frágil)',
    summary: 'Menino com atraso de linguagem e macroorquidismo; avô materno desenvolveu tremor de intenção tardio (FXTAS).',
    evidence: {
      tag: 'EVIDÊNCIA MOLECULAR · TP-PCR & METILAÇÃO CpG EM FMR1 (Xq27.3)',
      lines: [
        'Avô materno (I-1): 85× CGG (Pré-mutação · não metilada · risco FXTAS)',
        'Mãe (II-2): 29× / 95× CGG (Portadora pré-mutação · instabilidade meiótica materna)',
        'Probando (III-1): >240× CGG + Ilha CpG hipermetilada (5mC) → silenciamento de FMRP'
      ]
    },
    jump: { mode: 'workbench', lab: 'clinical', subTab: 'repeats' },
    steps: [
      {
        stage: 'Etapa 1/3 · Classificação da Trinca CGG',
        prompt: 'O avô apresenta 85 repetições CGG na 5\'-UTR de FMR1 e o neto apresenta >240 CGG. Como se classificam esses dois alelos?',
        opts: [
          'Avô: Pré-mutação (55–200× CGG) · Neto: Mutação Completa (>200× CGG)',
          'Avô: Alelo Normal (<=26×) · Neto: Zona Cinza (27–35×)',
          'Ambos têm deleção estrutural balanceada t(9;22)',
          'Expansão GAA recessiva típica de Ataxia de Friedreich'
        ],
        ans: 0,
        rationale: 'Entre 55–200 repetições CGG caracteriza pré-mutação (associada a FXTAS); acima de 200 CGG define mutação completa.'
      },
      {
        stage: 'Etapa 2/3 · Mecanismo Epigenético de Silenciamento',
        prompt: 'Por que a expansão >200 CGG no neto causa perda total da proteína FMRP?',
        opts: [
          'Hipermetilação da ilha CpG promotora + desacetilação de histonas condensam a cromatina e silenciam FMR1',
          'A proteína FMRP ganha atividade enzimática exagerada (ganho tóxico)',
          'O códon de parada prematuro sofre escape de NMD no último éxon',
          'O complexo cAMP-CAP impede a ligação do ribossomo 80S'
        ],
        ans: 0,
        rationale: 'A expansão completa induz metilação CpG (5mC) e remodelamento em heterocromatina transcricionalmente inativa em FMR1.'
      },
      {
        stage: 'Etapa 3/3 · Antecipação Materna',
        prompt: 'Por que a gravidade surgiu na infância do neto enquanto a mãe (95 CGG) e o avô tiveram quadro leve/tardio?',
        opts: [
          'Instabilidade meiótica com forte expansão de pré-mutação CGG durante a transmissão materna (Antecipação)',
          'Imprinting exclusivamente paterno silencioso no cromossomo Y',
          'Reversão espontânea do cromossomo Filadélfia na ovogênese',
          'Efeito Bulmer reduzindo variância genética aditiva'
        ],
        ans: 0,
        rationale: 'Pré-mutações CGG femininas expandem dramaticamente na ovogênese/embriogênese inicial para >200 repetições (antecipação ligada ao X).'
      }
    ]
  }
};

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
export function buildEnemMockExam(staticBank = [], { count = 10, seedOffset = 0 } = {}) {
  const target = Math.max(4, Math.min(20, Math.round(Number(count) || 10)));
  const pool = (Array.isArray(staticBank) ? staticBank : []).filter(q => q && q.q && q.correct && Array.isArray(q.distractors));
  const enemFirst = pool.filter(q => q.enem);
  const others = pool.filter(q => !q.enem);

  const pickFrom = (arr, need, pickedList) => {
    if (!arr.length || pickedList.length >= target) return;
    const stride = Math.max(1, Math.floor(arr.length / Math.max(1, need)));
    const used = new Set();
    for (let i = 0; i < arr.length && pickedList.length < target; i++) {
      const idx = (i * stride + seedOffset) % arr.length;
      if (used.has(idx)) continue;
      used.add(idx);
      const raw = arr[idx];
      const opts = [raw.correct, ...raw.distractors.slice(0, 3)];
      const rot = (idx + pickedList.length) % opts.length;
      const rotated = opts.map((_, k) => opts[(k + rot) % opts.length]);
      const ans = rotated.indexOf(raw.correct);
      pickedList.push({
        num: pickedList.length + 1,
        cat: raw.cat || 'molecular',
        diff: raw.diff || 'medio',
        q: raw.q,
        opts: rotated,
        ans,
        exp: raw.exp || ''
      });
    }
  };

  const picked = [];
  pickFrom(enemFirst, target, picked);
  if (picked.length < target) pickFrom(others, target - picked.length, picked);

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
    passedBadge: pct >= 70 ? 'Desempenho Competitivo (≥70%)' : (pct >= 50 ? 'Em Consolidação (50–69%)' : 'Reforçar Base no Atlas Vivo (<50%)')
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
  totalCases = 4,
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

  // Índice composto de avanço global (Atlas 35%, Casos 25%, Missões 20%, Quiz/Simulado ponderado 20%)
  const compAtlas = Math.min(1, atlasSolved / atlasTotal) * 35;
  const compCases = Math.min(1, casesDone / Math.max(1, totalCases)) * 25;
  const compMissions = Math.min(1, Number(missionsDone) / Math.max(1, totalMissions)) * 20;
  const evalWeightPct = (quizTot > 0 && mocks.length > 0)
    ? (0.6 * quizAccuracyPct + 0.4 * mockBestPct)
    : (quizTot > 0 ? quizAccuracyPct : mockBestPct);
  const compEval = (evalWeightPct / 100) * 20;
  const overallPct = Math.round(compAtlas + compCases + compMissions + compEval);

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
    '# Meu Progresso em Genética & Biologia Molecular — ProteinSynthesis Beta 2.0',
    `- **Data do relatório:** ${new Date().toLocaleDateString('pt-BR')}`,
    `- **Avanço Global:** ${s.overallPct || 0}%`,
    `- **Acurácia no Quiz:** ${s.quizAccuracyPct || 0}% (${s.quizOk || 0}/${s.quizTot || 0})`,
    `- **Atlas Vivo:** ${s.atlasSolved || 0}/${s.atlasTotal || 11} capítulos concluídos`,
    `- **Casos Clínicos & Missões:** ${s.casesDone || 0}/${s.totalCases || 4} casos · ${s.missionsDone || 0}/${s.totalMissions || MISSION_TOTAL} missões`,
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
