/**
 * assets/js/beta/guides_data.js
 * Catálogo editorial e científico da Central de Guias da ProteinSynthesis 3.0:
 * - Guia Completo da Aplicação (4 capítulos navegáveis)
 * - 17 Mini-Guias Contextuais (10 módulos da Bancada + 4 Estúdios + 3 Setores)
 * - 4 Roteiros do Tour Guiado Interativo (usados pela Central e pelo motor de Piloto Automático)
 */

export const APP_COMPLETE_GUIDE = [
  {
    id: 'overview',
    title: 'Visão Geral & Arquitetura',
    kicker: 'Mapa da Plataforma',
    lead: 'A ProteinSynthesis 3.0 integra teoria interativa, laboratórios bioinformáticos em tempo real, animações moleculares passo a passo e avaliação pedagógica — tudo 100% offline.',
    cards: [
      {
        title: '3 Setores Cognitivos',
        badge: 'Navegação Superior',
        body: 'Alterne no topo entre Atlas Vivo (11 capítulos teóricos com diagramas interativos e caderno), Bancada (10 módulos práticos + 4 estúdios animados) e Avaliação (Quiz, Simulado ENEM, Casos Clínicos, Planos BNCC, Meu Progresso e Gerador Docente).'
      },
      {
        title: '3 Camadas Científicas',
        badge: 'Básico · Interm. · Avanç.',
        body: 'O seletor no topo adapta instantaneamente o vocabulário, a densidade de controles e a profundidade matemática — de Ensino Médio/ENEM até Graduação e Pós-Graduação/Pesquisa.'
      },
      {
        title: '10 Módulos + 4 Estúdios',
        badge: 'Bancada Modular',
        body: 'Da edição base-a-base de DNA/RNA/Proteína até CRISPR-Cas9/Cas12a, Mendel/Ligação, Hardy-Weinberg/Deriva, Heredogramas/Bayes, Cariótipo, PCR/Gel/Sanger/qPCR/ACMG, Operons/NMD e Genômica Clínica VCF/CPIC.'
      },
      {
        title: 'Inspector & Missões (16)',
        badge: 'Painel Lateral Direito',
        body: 'O Inspector acompanha métricas bioquímicas (nt, aa, GC%, kDa, pI, GRAVY, ε280, enzimas de restrição e RSCU) e reúne 16 Missões Práticas que cobrem 100% dos módulos e estúdios.'
      }
    ]
  },
  {
    id: 'profiles',
    title: 'Trilhas por Perfil de Uso',
    kicker: 'Comece pelo seu objetivo',
    lead: 'Escolha o perfil que mais combina com seu momento para ajustar automaticamente a camada científica e receber um roteiro objetivo.',
    profiles: [
      {
        id: 'em',
        badge: 'Ensino Médio · ENEM',
        title: 'Estudante de Escola / Vestibular',
        summary: 'Foco em Dogma Central (DNA → RNA → Proteína), mutação pontual da Anemia Falciforme (HbS), leis de Mendel e simulado cronometrado.',
        steps: [
          'Carregue HBB · Anemia Falciforme (HbS) na Bancada Molecular e observe a troca Glu → Val.',
          'Abra os 4 Estúdios em sequência (Replicação → Transcrição → Tradução → Estrutura 1ª–4ª).',
          'Revise Cap. 1 e Cap. 5 do Atlas Vivo e pratique no Simulado ENEM com revisão filtrada por erros.'
        ],
        actionLabel: 'Aplicar perfil Escola / ENEM',
        profileTarget: 'em'
      },
      {
        id: 'grad',
        badge: 'Graduação · Saúde & Bio',
        title: 'Graduando em Biologia, Biomedicina ou Medicina',
        summary: 'Explora splicing alternativo, ribossomo 70S vs 80S, CRISPR NHEJ/HDR, ligação gênica (cM), heredogramas bayesianos e cariótipo de Denver.',
        steps: [
          'Compare Procarioto vs Eucarioto nos Estúdios de Replicação, Transcrição e Tradução.',
          'Simule edição CRISPR-Cas9/Cas12a e verifique o impacto fenotípico na Bancada.',
          'Resolva os Casos Clínicos em 3 etapas na aba Avaliação e acompanhe o Radar de Maestria.'
        ],
        actionLabel: 'Aplicar perfil Graduação',
        profileTarget: 'grad'
      },
      {
        id: 'pos',
        badge: 'Pós-Graduação · Pesquisa',
        title: 'Pesquisador / Genômica Clínica',
        summary: 'Acesso completo a ORFs 6 quadros, código mitocondrial NCBI #2, Tm Nearest-Neighbor (SantaLucia), Gel RFLP/PAGE, qPCR Pfaffl, ACMG 2015, Operons/NMD e VCF/CPIC.',
        steps: [
          'Use Diagnóstico Molecular para desenhar primers (Tm com [Na⁺]/[Mg²⁺]) e simular gel RFLP DdeI.',
          'Analise variantes somáticas/germinativas em Genômica Clínica (VCF 4.2 + Farmacogenética CPIC).',
          'Exporte relatórios .md, tabelas .csv, FASTA, SVG e PNG em alta resolução.'
        ],
        actionLabel: 'Aplicar perfil Pós / Pesquisa',
        profileTarget: 'pos'
      },
      {
        id: 'docente',
        badge: 'Professor(a) · Sala de Aula',
        title: 'Docente (Datashow, BNCC & LMS)',
        summary: 'Modo Projetor (atalho P), Cortina de Gabarito (R), Ponteiro Laser (L), roteiros de aula BNCC (50/90 min) e exportação para Moodle GIFT e Google Forms.',
        steps: [
          'Ative o Modo Projetor (P) e a Cortina de Gabarito (R) para conduzir predições POE em aula.',
          'Use o Tour Guiado Interativo no telão para demonstrar o fluxo completo em piloto automático.',
          'Gere listas A4 com gabarito e QR Code ou exporte questões em Moodle GIFT / Google Forms CSV.'
        ],
        actionLabel: 'Aplicar perfil Docente',
        profileTarget: 'prof'
      }
    ]
  },
  {
    id: 'analysis',
    title: 'Como Ler & Analisar Resultados',
    kicker: 'Guia de Interpretação Científica',
    lead: 'Entenda exatamente o que observar nos gráficos, fitas e métricas bioquímicas para extrair conclusões rigorosas.',
    cards: [
      {
        title: 'Polaridade DNA (3\'→5\' vs 5\'→3\')',
        badge: 'Bancada Molecular',
        body: 'Por padrão, a Bancada lê a fita molde 3\'→5\' para transcrever mRNA 5\'→3\' direto. Se colar sequências do NCBI/FASTA (codificantes 5\'→3\'), ative o interruptor "5\'→3\' (NCBI)" na faixa utilitária.'
      },
      {
        title: 'Mutação, HGVS & Hidropatia',
        badge: 'Comparação Wild-Type',
        body: 'Com "Comparar WT" ativo, qualquer clique numa base destaca instantaneamente mutações Sinônimas, Missense, Nonsense ou Frameshift, atualizando o perfil de hidropatia Kyte-Doolittle e o pI/carga em pH 7,4.'
      },
      {
        title: 'Estatística Populacional & Clínica',
        badge: 'PopGen · ACMG · VCF',
        body: 'Em Hardy-Weinberg, χ² > 3,84 (gl = 1, α = 0,05) indica desvio de equilíbrio. Em VCF/ACMG, observe VAF (~50% heterozigoto germinativo vs <30% somático/subclonal) e a combinação ponderada PVS/PS/PM/PP.'
      },
      {
        title: 'Eletroforese, Sanger & qPCR',
        badge: 'Diagnóstico Molecular',
        body: 'No Gel UV, fragmentos menores migram mais rápido para o polo (+). Em Sanger, picos duplos indicam heterozigose e Phred Q ≥ 20 garante acurácia ≥ 99%. Em qPCR, eficiência MIQE ideal fica entre 90% e 110%.'
      }
    ]
  },
  {
    id: 'tools',
    title: 'Atalhos, Offline & Exportações',
    kicker: 'Produtividade & Acessibilidade',
    lead: 'Recursos transversais para acelerar o uso em aula, estudo individual ou pesquisa de bancada.',
    cards: [
      {
        title: 'Atalhos de Teclado',
        badge: 'Navegação Rápida',
        body: 'Ctrl+K abre a Busca Rápida global; ? abre o guia de atalhos; P ativa Projetor; R alterna Cortina; L ativa Laser; Espaço dá Play/Pause nos Estúdios; ← / → avança passo a passo; 1–4 / A–D responde questões; Esc fecha diálogos.'
      },
      {
        title: 'Temas & Acessibilidade',
        badge: 'WCAG AA · Okabe-Ito',
        body: 'Em Configurações (⚙) você alterna entre 12 temas em 6 famílias (BioAteliê, Tepes Dusk/Midnight, Acid Prism/OsciloLab, Editorial, Dracula/Alucard, Nordic), paleta daltônica Okabe-Ito, escala tipográfica, movimento reduzido e velocidade de Leitura em Voz Alta (TTS pt-BR).'
      },
      {
        title: 'Exportações Científicas',
        badge: 'FASTA · SVG · PNG · LMS',
        body: 'Exporte sequências em .fasta, relatórios em .md, tabelas em .csv/.json, gráficos vetoriais em SVG/PNG (Deriva, Heredograma, Meiose, Gel, Radar de Maestria) e bancos em Moodle GIFT / Google Forms CSV.'
      },
      {
        title: '100% Offline & Backup Local',
        badge: 'PWA Local-First',
        body: 'Todo o progresso, 16 missões, flashcards SRS, snapshots e anotações ficam salvos localmente no navegador. Use Configurações → Dados Locais para exportar/restaurar backup completo (.json).'
      }
    ]
  }
];

export const TOUR_TRACK_CATALOG = [
  {
    id: 'complete',
    title: 'Tour Guiado Completo da Aplicação',
    badge: '16 passos · ~3 min',
    level: 'Todos os níveis',
    desc: 'Demonstração guiada em piloto automático com cursor animado, spotlight e ações reais percorrendo Bancada Molecular (HbS + mutação ao vivo), os 4 Estúdios do Dogma Central, Laboratórios (CRISPR, Mendel, PopGen, PCR/Gel), Atlas Vivo e Avaliação.',
    highlights: [
      'Carrega Anemia Falciforme (HbS) e muta a base #20 ao vivo (Val6 → Glu6)',
      'Abre e avança Replicação, Transcrição/Splicing, Tradução e Estrutura 1ª–4ª',
      'Demonstra CRISPR, Ligação (cM), Hardy-Weinberg, PCR/Gel, Atlas e Simulado ENEM'
    ]
  },
  {
    id: 'essential',
    title: 'Roteiro Essencial — Dogma Central (EM / ENEM)',
    badge: '8 passos · ~90 s',
    level: 'Básico',
    desc: 'Roteiro direto ao ponto para iniciantes e Ensino Médio: entenda DNA → RNA → Proteína, cure a mutação da Anemia Falciforme ao vivo e descubra como revisar pelo Atlas e Missões Práticas.',
    highlights: [
      'Insere e edita DNA ao vivo observando RNAm e proteína simultaneamente',
      'Corrige HbS → HbA e observa o impacto na hemoglobina',
      'Explora Atlas Cap. 1 e painel de Missões Práticas no Inspector'
    ]
  },
  {
    id: 'research',
    title: 'Roteiro Pesquisa, Biotecnologia & Clínica',
    badge: '8 passos · ~90 s',
    level: 'Avançado',
    desc: 'Demonstração focada em ferramentas de Graduação e Pós: busca PAM CRISPR-Cas9, primers SantaLucia + Gel RFLP, Operon lac/NMD, Genômica Clínica VCF/CPIC e exportação científica.',
    highlights: [
      'Ativa camada Avançada e escaneia sítios PAM SpCas9/Cas12a',
      'Executa PCR-RFLP (HBB 294 pb) e analisa Operon lac / NMD',
      'Inspeciona variantes VCF 4.2, Farmacogenética CPIC e exportações'
    ]
  },
  {
    id: 'module',
    title: 'Mini-Tour Ao Vivo do Módulo Atual',
    badge: '3–4 passos · ~30 s',
    level: 'Contextual',
    desc: 'Executa um tour curto focado exatamente no módulo ou setor que está aberto agora na sua tela, apontando os controles principais e o que observar.',
    highlights: [
      'Adapta-se automaticamente ao módulo ativo na Bancada, Atlas ou Avaliação',
      'Destaca parâmetros-chave e explica a interpretação científica passo a passo',
      'Ideal para aprender um novo laboratório em menos de 1 minuto'
    ]
  }
];

export const ULTRA_TRACK_CATALOG = TOUR_TRACK_CATALOG;

export const MODULE_MINI_GUIDES = [
  {
    id: 'molecular',
    category: 'Bancada',
    level: 'Básico',
    title: 'Síntese Proteica & ORFs',
    subtitle: 'Edição base-a-base de DNA, transcrição em tempo real, tradução, WT diff e hidropatia.',
    purpose: 'É o núcleo da Bancada Molecular: permite digitar, colar ou carregar genes reais (HBB, CFTR, MT-CO1), mutar nucleotídeos individuais e observar instantaneamente o efeito no mRNA, na cadeia polipeptídica e nas propriedades bioquímicas.',
    controls: [
      { name: 'Botões +A / +T / +C / +G e clique na base', desc: 'Insere nucleotídeos ou abre o editor rápido para substituir, inserir ou deletar qualquer posição.' },
      { name: '5\'→3\' (NCBI) e Comparar WT', desc: 'Alterna entrada codificante vs molde e destaca mutações em relação ao alelo original.' },
      { name: '4 Botões de Estúdio (1–4)', desc: 'Enviam a sequência ativa diretamente para Replicação, Transcrição, Tradução e Estrutura 1ª–4ª.' },
      { name: 'Código Nuclear (#1) vs Mitocondrial (#2)', desc: 'No modo Avançado, aplica regras do mtDNA de vertebrados (UGA=Trp, AUA=Met, AGA/AGG=Stop).' }
    ],
    observe: [
      'Na troca c.20A>T de HBB (HbS), o códon GAG (Glu, polar ácido) vira GUG (Val, apolar hidrofóbico).',
      'Deleções não múltiplas de 3 nt causam Frameshift e geralmente criam um códon STOP prematuro.',
      'No Inspector direito, acompanhe a mudança imediata de pI, carga em pH 7,4, GRAVY e sítios de restrição.'
    ],
    experiment: {
      title: 'Experimento rápido: Curar a Anemia Falciforme (HbS → HbA)',
      steps: ['Carregue HBB · Anemia Falciforme (HbS).', 'Clique na base #20 destacada (A → T) na fita molde de DNA.', 'Observe a reversão Val → Glu na trilha proteica e no alinhamento WT.'],
      actionLabel: 'Carregar HbS na Bancada',
      actionId: 'load_hbs'
    }
  },
  {
    id: 'dogma',
    category: 'Bancada',
    level: 'Básico',
    title: 'Dogma Central Integrado',
    subtitle: 'Fluxo celular contínuo do Núcleo ao Citoplasma (Eucarioto vs Procarioto).',
    purpose: 'Conecta em uma única animação contínua todas as etapas do fluxo da informação genética (Replicação → Transcrição/Splicing → Poro Nuclear → Tradução → Dobramento 1ª–4ª), permitindo alternar Eucarioto, Procarioto acoplado e Transcrição Reversa.',
    controls: [
      { name: 'Eucarioto vs Procarioto (70S acoplado)', desc: 'Compara compartimentalização nuclear/splicing com transcrição-tradução acopladas no citosol.' },
      { name: '+ Transcrição Reversa', desc: 'Ativa a rota RNA → cDNA (retrovírus/telomerase) sobre o esquema.' },
      { name: 'Pílulas de Fase (1 a 5) e Scrubber', desc: 'Salta instantaneamente para qualquer fase ou desliza a linha do tempo continuamente.' }
    ],
    observe: [
      'Em Procariotos, não há envelope nuclear nem splicing: o ribossomo 70S traduz o mRNA enquanto ele ainda nasce.',
      'Observe o badge de polaridade (DNA 3\'→5\' · RNA 5\'→3\' · Proteína N→C) mantido em todas as fases.',
      'Use os botões de aprofundamento no rodapé para saltar direto ao Estúdio dedicado de cada etapa.'
    ],
    experiment: {
      title: 'Experimento rápido: Comparar Eucarioto × Procarioto acoplado',
      steps: ['Abra o módulo Dogma Central.', 'Alterne entre Eucarioto e Procarioto (70S acoplado).', 'Clique em Reproduzir Fluxo e observe a ausência de poro nuclear no modelo procariótico.'],
      actionLabel: 'Abrir Dogma Central',
      actionId: 'open_lab_dogma'
    }
  },
  {
    id: 'crispr',
    category: 'Bancada',
    level: 'Intermediário',
    title: 'Editor Genômico CRISPR-Cas9 / Cas12a',
    subtitle: 'Busca de sítios PAM (±), score de gRNA, NHEJ/HDR, Base Editing (CBE/ABE) e Off-Targets.',
    purpose: 'Escaneia a sequência ativa em busca de alvos PAM reais para SpCas9 (5\'-NGG-3\') ou LbCas12a (5\'-TTTV-3\'), calcula eficiência de guia e simula reparo NHEJ/HDR ou edição sem quebra dupla (CBE/ABE).',
    controls: [
      { name: 'Buscar Sítios PAM + Seletor de Nuclease', desc: 'Mapeia alvos nas fitas + e − comparando corte cego (−3 pb, Cas9) vs escalonado (+18/+23, Cas12a).' },
      { name: 'Modo NHEJ (Indel) vs HDR (Template)', desc: 'Simula nocaute por indel aleatório ou reparo preciso com DNA doador.' },
      { name: 'CBE (C→T), ABE (A→G) e Off-Targets', desc: 'No modo Avançado, simula edição de bases na janela nt 4–8 e estima risco de bystander/off-targets.' }
    ],
    observe: [
      'SpCas9 exige PAM NGG a jusante (3\' do protospacer), enquanto Cas12a usa PAM TTTV rico em T a montante.',
      'Verifique a prévia de diff antes de clicar em "Aplicar Edição na Bancada Molecular".',
      'Repare no risco de edição colateral (bystander) quando há múltiplas citosinas/adeninas na janela 4–8.'
    ],
    experiment: {
      title: 'Experimento rápido: Mapear alvos PAM no éxon 1 de HBB (57 nt)',
      steps: ['Carregue o segmento HBB de 57 nt e abra CRISPR.', 'Clique em Buscar Sítios PAM.', 'Compare um alvo SpCas9 com LbCas12a e simule um Base Edit CBE.'],
      actionLabel: 'Carregar HBB 57 nt no CRISPR',
      actionId: 'exp_crispr_hbb'
    }
  },
  {
    id: 'mendel',
    category: 'Bancada',
    level: 'Básico',
    title: 'Genética Mendeliana & Ligação',
    subtitle: 'Monoíbrido (2×2), Diíbrido (4×4), Sistema ABO, Epistasia e Ligação Gênica (cM).',
    purpose: 'Permite testar cruzamentos clássicos com quadros de Punnett interativos, barras de proporção fenotípica, interações epistáticas (9:3:4, 9:7, 12:3:1) e recombinação cromossômica com distância em centimorgans.',
    controls: [
      { name: 'Sub-abas (Mono · Di · ABO · Epistasia · Ligação)', desc: 'Seleciona o modelo de herança conforme a camada ativa.' },
      { name: 'Dominância (Completa / Incompleta / Codominância)', desc: 'Altera imediatamente a proporção fenotípica (3:1 vs 1:2:1) mantendo a genotípica.' },
      { name: 'Slider de Recombinação r e Fase (Cis/Trans)', desc: 'Em Ligação (cM), altera dinamicamente o ponto de troca nas cromátides e as frequências dos gametas.' }
    ],
    observe: [
      'Em Ligação (cM), quanto menor r, maior a proporção de gametas parentais e menor a de recombinantes.',
      'Em r = 0,50, a proporção no cruzamento-teste volta a 1:1:1:1 (segregação independente).',
      'Compare as distâncias brutas (u.m.) com as funções de mapeamento de Haldane e Kosambi.'
    ],
    experiment: {
      title: 'Experimento rápido: Observar Crossing-Over em Ligação (cM)',
      steps: ['Abra Genética Mendeliana na aba Ligação (cM).', 'Deslize r de 0,10 até 0,50.', 'Observe as cromátides haploides e as barras de frequência mudarem proporcionalmente.'],
      actionLabel: 'Abrir Mendel (Ligação)',
      actionId: 'open_lab_mendel'
    }
  },
  {
    id: 'popgen',
    category: 'Bancada',
    level: 'Intermediário',
    title: 'Populações, Deriva & Melhoramento',
    subtitle: 'Hardy-Weinberg (χ²), Monte Carlo (50 gerações), Equação do Melhorista (R = h²·S) e LD.',
    purpose: 'Simula evolução em populações finitas e infinitas: testa equilíbrio de Hardy-Weinberg, deriva genética + seleção natural + gargalo populacional, resposta à seleção quantitativa (efeito Bulmer) e desequilíbrio de ligação (D, D\', r²).',
    controls: [
      { name: 'Modo de Cálculo HW (p, contagens MLE ou q²)', desc: 'Calcula frequências esperadas e teste qui-quadrado χ².' },
      { name: 'Parâmetros de Deriva (Nₑ, fitness w, m, F, Gargalo)', desc: 'Executa 5 réplicas Monte Carlo lado a lado com a curva determinística.' },
      { name: 'Botão PNG na Deriva', desc: 'Exporta o gráfico de trajetórias alélicas em alta resolução.' }
    ],
    observe: [
      'Com Nₑ pequeno (ex.: 20–40) e Gargalo ativo, as 5 réplicas divergem drasticamente por deriva estocástica.',
      'Com vantagem do heterozigoto (w(Aa) > w(AA), w(aa)), a seleção estabilizadora mantém ambos os alelos.',
      'Em LD, observe o decaimento exponencial Dₜ = D₀(1 − r)ᵗ ao longo das gerações.'
    ],
    experiment: {
      title: 'Experimento rápido: Testar Gargalo Populacional (Nₑ baixo)',
      steps: ['Abra Populações & Melhoramento.', 'Ative Gargalo (G15–22) e clique em Simular.', 'Compare a dispersão das 5 réplicas em torno da curva determinística tracejada.'],
      actionLabel: 'Abrir Populações (HW & Deriva)',
      actionId: 'open_lab_popgen'
    }
  },
  {
    id: 'pedigree',
    category: 'Bancada',
    level: 'Intermediário',
    title: 'Heredogramas & Probabilidade Bayesiana',
    subtitle: '5 padrões clássicos (AD, AR, XR, XD, MT), consanguinidade, Bayes condicional e Construtor NSGC.',
    purpose: 'Ensina a reconhecer padrões de herança em árvores genealógicas, calcular risco condicional de portador via Teorema de Bayes e desenhar heredogramas clínicos editáveis no padrão NSGC.',
    controls: [
      { name: 'Padrão de Herança + Consanguinidade (=)', desc: 'Alterna entre AD, AR, XR, XD e Mitocondrial, adicionando linha dupla F = 1/16.' },
      { name: 'Modo Diagnóstico (Cego)', desc: 'Oculta o padrão e os genótipos para treino ativo com verificação imediata.' },
      { name: 'Filhos homens normais (Bayes XR) e Exportar SVG/PNG', desc: 'Recalcula a probabilidade condicional P(Portadora | k filhos normais) e exporta o heredograma.' }
    ],
    observe: [
      'Na herança Mitocondrial (MT), mães afetadas transmitem a 100% da prole, mas pais afetados a 0%.',
      'Em XR, nunca há transmissão pai → filho homem; cada filho homem normal reduz a chance bayesiana da mãe ser portadora.',
      'Use a sub-aba Construtor Editável NSGC para criar sua própria família clínica.'
    ],
    experiment: {
      title: 'Experimento rápido: Desafio em Modo Diagnóstico',
      steps: ['Abra Heredogramas & Bayes.', 'Ative "Modo Diagnóstico" para ocultar o rótulo.', 'Analise saltos de geração e transmissão sexual para dar seu palpite.'],
      actionLabel: 'Abrir Heredogramas',
      actionId: 'open_lab_pedigree'
    }
  },
  {
    id: 'karyotype',
    category: 'Bancada',
    level: 'Intermediário',
    title: 'Cariótipo (Denver) & Citogenética',
    subtitle: 'Ideogramas A–G (ISCN), Meiose I/II (não-disjunção) e Bandas G × FISH × aCGH.',
    purpose: 'Apresenta os 23 pares cromossômicos agrupados pela classificação de Denver (A–G), simula aneuploidias e translocações (Down, Turner, Klinefelter, Cri-du-chat, Filadélfia, Robertsoniana) e compara resoluções diagnósticas.',
    controls: [
      { name: 'Seletor de Condição / Cariótipo ISCN', desc: 'Atualiza o ideograma completo e a fórmula ISCN oficial (ex.: 45,XX,rob(14;21)).' },
      { name: 'Origem (Materna/Paterna) & Fase (Meiose I/II)', desc: 'Simula o erro de segregação cromossômica e os gametas/zigotos resultantes.' },
      { name: 'Botão PNG na Meiose + Seletor FISH/aCGH', desc: 'Exporta o esquema meiótico em PNG e compara detecção de microdeleções (DiGeorge, Williams, PWS/AS).' }
    ],
    observe: [
      'Não-disjunção na Meiose I gera 100% de gametas aneuploides (n+1 e n−1); na Meiose II, 50% normais e 50% alterados.',
      'Na translocação Robertsoniana rob(14;21) balanceada, o portador tem 45 cromossomos e fenótipo normal.',
      'Microdeleções de 1,5–3 Mb escapam às Bandas G (~5 Mb) e exigem FISH ou aCGH.'
    ],
    experiment: {
      title: 'Experimento rápido: Comparar Meiose I vs Meiose II',
      steps: ['Abra Cariótipo & Citogenética.', 'Selecione Trissomia 21 (Down) e observe o grupo G.', 'Alterne Não-Disjunção entre Meiose I e Meiose II no simulador abaixo.'],
      actionLabel: 'Abrir Cariótipo',
      actionId: 'open_lab_karyotype'
    }
  },
  {
    id: 'research',
    category: 'Bancada',
    level: 'Avançado',
    title: 'Diagnóstico Molecular (PCR, Sanger, qPCR & ACMG)',
    subtitle: 'Primers SantaLucia NN, Gel RFLP/PAGE, Eletroferograma Sanger, qPCR Pfaffl, Pairwise e ACMG 2015.',
    purpose: 'Concentra o kit de pesquisa e bancada clínica em 4 sub-abas: desenho termodinâmico de primers + gel virtual UV, eletroferograma Sanger + qPCR ΔΔCt/Pfaffl, alinhamento global/local (NW/SW BLOSUM62) e classificação ACMG/AMP 2015.',
    controls: [
      { name: 'Parâmetros PCR ([Na⁺], [Mg²⁺], Enzima, Topologia)', desc: 'Recalcula Tm Nearest-Neighbor e bandas de digestão no gel UV em tempo real.' },
      { name: 'HBB Diagnóstico (294 pb)', desc: 'Carrega o amplicon clínico real para diferenciar HbA (175+119 pb) de HbS (294 pb) com DdeI.' },
      { name: 'Sub-abas Sanger/qPCR, Pairwise e ACMG', desc: 'Alterna entre cromatograma Phred Q, curvas de fusão, alinhamentos e critérios PVS/PS/PM/PP.' }
    ],
    observe: [
      'No gel RFLP DdeI de HBB, a mutação HbS abole o sítio de corte, mantendo a banda única de 294 pb.',
      'Aumentar [Mg²⁺] eleva a Tm dos primers; manter ΔTm < 3 °C evita amplificação assimétrica.',
      'Na aba ACMG, critérios fortes conflitantes (patogênico + benigno) levam automaticamente a VUS.'
    ],
    experiment: {
      title: 'Experimento rápido: PCR-RFLP Diagnóstico de Anemia Falciforme',
      steps: ['Abra Diagnóstico Molecular.', 'Clique em "HBB Diagnóstico (294 pb)".', 'Compare as canaletas WT (HbA), Mut (HbS) e Heterozigoto (HbAS) no gel UV.'],
      actionLabel: 'Abrir Diagnóstico Molecular',
      actionId: 'open_lab_research'
    }
  },
  {
    id: 'regulation',
    category: 'Bancada',
    level: 'Avançado',
    title: 'Regulação Gênica, Reparo, Epigenética & NMD',
    subtitle: 'Operons lac/trp (POE), BRCA/PARPi, Metilação CpG/Imprinting 15q e Regra NMD (50–55 nt).',
    purpose: 'Explora mecanismos de controle da expressão e integridade do genoma: circuitos procarióticos (incluindo merodiploides cis/trans), letalidade sintética tumoral, remodelamento cromatínico e vigilância de mRNA por NMD.',
    controls: [
      { name: 'Glicose, Lactose, Genótipo lac e Triptofano', desc: 'Controla cAMP-CAP, repressor LacI, operador Oᶜ e atenuação trpL (grampos 2–3 vs 3–4).' },
      { name: 'Predição POE antes de revelar', desc: 'Convida você a prever se lacZYA ficará Alto, Basal ou Reprimido antes da resposta.' },
      { name: 'Sub-abas Reparo/PARPi, Epigenética e NMD', desc: 'Simula BRCA⁻/⁻ + Olaparibe, Prader-Willi/Angelman e posição do PTC em relação à última EJC.' }
    ],
    observe: [
      'A transcrição máxima do operon lac só ocorre com glicose baixa (cAMP-CAP alto) E lactose presente.',
      'Em Reparo, células tumorais BRCA⁻/⁻ (sem HR) morrem com inibidor de PARP1, enquanto células BRCA⁺/⁻ sobrevivem.',
      'Em NMD, um PTC a > 55 nt antes da última junção éxon-éxon (EJC) dispara degradação do mRNA.'
    ],
    experiment: {
      title: 'Experimento rápido: Testar Letalidade Sintética BRCA × PARPi',
      steps: ['Abra Regulação, Epigenética & NMD.', 'Faça a predição POE do Operon lac.', 'Depois abra a sub-aba "Reparo & PARPi" e alterne a zigosidade BRCA (hom vs het).'],
      actionLabel: 'Abrir Regulação & NMD',
      actionId: 'open_lab_regulation'
    }
  },
  {
    id: 'clinical',
    category: 'Bancada',
    level: 'Avançado',
    title: 'Genômica Clínica, Farmacogenética & NGS',
    subtitle: 'Diretrizes CPIC (CYP2D6/SLCO1B1/CYP2C9·VKORC1/DPYD), Mini-NGS VCF 4.2 e Expansão de Trincas.',
    purpose: 'Aplica a genética molecular à medicina de precisão: calcula Activity Score e conduta terapêutica CPIC, analisa arquivos VCF 4.2 (profundidade DP, VAF, viés de fita) e simula antecipação em doenças de trincas (HTT, FMR1, DMPK, FXN).',
    controls: [
      { name: 'Gene CPIC + Diplotipo', desc: 'Calcula fenótipo metabolizador (PM, IM, NM, UM) e recomendação clínica imediata.' },
      { name: 'Sub-aba Mini-NGS / VCF 4.2', desc: 'Permite editar linhas VCF e filtra variantes germinativas, somáticas e artefatos de sequenciamento.' },
      { name: 'Sub-aba Expansão de Trincas', desc: 'Simula pedigrees de antecipação genética (incluindo paradoxo de Sherman em FMR1).' }
    ],
    observe: [
      'Em CYP2D6 PM (*4/*4, AS = 0), a Codeína não é convertida em Morfina (falha terapêutica); em UM há risco de toxicidade.',
      'No VCF, variantes com DP baixo ou forte strand-bias (SB) são marcadas como provável artefato.',
      'Em FMR1 (X Frágil), a pré-mutação expande para mutação completa apenas na transmissão materna.'
    ],
    experiment: {
      title: 'Experimento rápido: Avaliar Farmacogenética CYP2D6 (CPIC)',
      steps: ['Abra Genômica Clínica & NGS.', 'Compare CYP2D6 *1/*1 (NM) com *4/*4 (PM) e *1/*1xN (UM).', 'Explore a sub-aba Mini-NGS / VCF 4.2 para inspecionar VAF e badges clínicos.'],
      actionLabel: 'Abrir Genômica Clínica',
      actionId: 'open_lab_clinical'
    }
  },
  {
    id: 'studio_replication',
    category: 'Estúdio',
    level: 'Básico',
    title: 'Estúdio de Replicação Semiconservativa',
    subtitle: 'Forquilha Y, Fita Líder contínua vs Okazaki descontínua, Procarioto vs Eucarioto e Exonuclease 3\'→5\'.',
    purpose: 'Anima passo a passo a duplicação do DNA da Bancada, mostrando helicase (DnaB/CMG), topoisomerase/girase, SSB/RPA, primase, síntese antiparalela 5\'→3\' (líder e fragmentos de Okazaki), maturação e revisão de erros.',
    controls: [
      { name: 'Procarioto (E. coli) vs Eucarioto (Humana)', desc: 'No painel direito, alterna o replissoma completo (Pol III/I vs Pol α/δ/ε + FEN1 + Telômero).' },
      { name: 'Alça Trombone & Checkpoint Automático', desc: 'Exibe a coordenação física das polimerases e pausa em marcos conceituais.' },
      { name: 'Simular Erro (Exo) & Botão Ori (Bidirecional)', desc: 'Induz um pareamento incorreto para ver a correção exonucleásica 3\'→5\' e alterna Forquilha Direita/Esquerda.' }
    ],
    observe: [
      'Ambas as fitas novas crescem exclusivamente no sentido 5\'→3\': por isso a fita tardia precisa de múltiplos primers e fragmentos de Okazaki.',
      'Clique em qualquer enzima na cena SVG para abrir o card técnico daquela proteína.',
      'No modo Eucarioto + Telômero, observe o problema do encurtamento da extremidade 3\' overhang.'
    ],
    experiment: {
      title: 'Experimento rápido: Ver a revisão de erro (Exonuclease 3\'→5\')',
      steps: ['Abra o Estúdio de Replicação.', 'Avance 3–4 passos até abrir a forquilha.', 'Clique em "Simular Erro (Exo)" e observe a DNA Pol recuar para corrigir o mismatch.'],
      actionLabel: 'Abrir Estúdio de Replicação',
      actionId: 'open_studio_replication'
    }
  },
  {
    id: 'studio_transcription',
    category: 'Estúdio',
    level: 'Básico',
    title: 'Estúdio de Transcrição & Splicing',
    subtitle: 'Bolha de transcrição no B-DNA 3D, RNA Pol II vs σ⁷⁰, Cap 5\', Spliceossomo (lariat) e Poli-A.',
    purpose: 'Demonstra a síntese 5\'→3\' do pré-RNAm sobre a fita molde 3\'→5\' e o processamento eucariótico (Cap 5\' m⁷G, remoção de íntrons GU–A–AG em laço lariat e cauda Poli-A), incluindo Splicing Alternativo e Modo Cirurgião.',
    controls: [
      { name: 'Eucarioto (RNA Pol II) vs Procarioto (σ⁷⁰)', desc: 'No painel direito, compara TATA Box + splicing com promotor −35/−10 sem íntrons.' },
      { name: 'Modo Cirurgião (Cortar Íntron)', desc: 'Transforma o splicing em desafio interativo para clicar nos sítios doador (GU), ponto de ramificação (A) e aceptor (AG).' },
      { name: 'Splicing Alternativo (Pular Éxon 2) & Simular NMD', desc: 'Gera uma isoforma alternativa e envia direto ao Ribossomo ou ao simulador de NMD.' }
    ],
    observe: [
      'A bolha de transcrição (~12 pb) mantém um híbrido RNA:DNA de ~8 pb e re-enrola o DNA atrás da RNA Pol II.',
      'Na barra "Arquitetura do Transcrito", acompanhe a transformação de pré-RNAm em mRNA maduro.',
      'Em Procariotos, o mRNA já nasce maduro e pronto para tradução imediata.'
    ],
    experiment: {
      title: 'Experimento rápido: Splicing Alternativo → Ribossomo',
      steps: ['Abra o Estúdio de Transcrição & Splicing.', 'Ative "Splicing Alternativo (Pular Éxon 2)" e avance até o fim.', 'Clique em "Traduzir no Ribossomo →" para ver a proteína encurtada.'],
      actionLabel: 'Abrir Estúdio de Transcrição',
      actionId: 'open_studio_transcription'
    }
  },
  {
    id: 'studio_ribosome',
    category: 'Estúdio',
    level: 'Básico',
    title: 'Estúdio de Tradução (Ribossomo)',
    subtitle: 'Sítios E–P–A, decodificação códon–anticódon (Wobble), 80S vs 70S, Polissomo e Desafio tRNA.',
    purpose: 'Anima a leitura 5\'→3\' do mRNA no ribossomo, mostrando a entrada de aminoacil-tRNAs no Sítio A, a formação da ligação peptídica (ribozima 28S/23S rRNA), translocação (eEF2/EF-G) e liberação no códon STOP.',
    controls: [
      { name: 'Eucarioto (80S) vs Procarioto (70S)', desc: 'No painel direito, compara Cap 5\'/Kozak + Met-tRNAi + eRF1 com Shine-Dalgarno + fMet + RF1/RF2.' },
      { name: 'Desafio tRNA', desc: 'Jogo interativo onde você escolhe o anticódon cognato correto para cada códon no Sítio A.' },
      { name: 'Modo Polissomo & Tabela de Códons', desc: 'Visualiza múltiplos ribossomos traduzindo o mesmo mRNA simultaneamente e consulta a tabela completa.' }
    ],
    observe: [
      'Acompanhe no HUD lateral o pareamento Estrito vs Wobble na 3ª base do códon e o fator ativo em cada etapa.',
      'Quando o código Mitocondrial (NCBI #2) estiver ativo na Bancada, um badge dedicado sinaliza as exceções (UGA→Trp).',
      'Ao terminar a tradução, clique em "Dobrar Proteína →" para seguir ao Estúdio de Estrutura.'
    ],
    experiment: {
      title: 'Experimento rápido: Jogar o Desafio tRNA',
      steps: ['Abra o Estúdio de Tradução (Ribossomo).', 'Ative "Desafio tRNA" no painel direito.', 'Escolha o anticódon complementar antiparalelo correto para encadear combos.'],
      actionLabel: 'Abrir Estúdio de Tradução',
      actionId: 'open_studio_ribosome'
    }
  },
  {
    id: 'studio_structure',
    category: 'Estúdio',
    level: 'Básico',
    title: 'Estúdio de Estrutura Polipeptídica (1ª–4ª)',
    subtitle: 'Ligação peptídica planar, α-hélice/folha-β, desnaturação (Anfinsen) e hemoglobina HbA vs HbS.',
    purpose: 'Conecta a sequência de aminoácidos à forma tridimensional funcional nos 4 níveis hierárquicos, incluindo sandbox interativo de desnaturação térmica/pH/DTT/ureia e a patologia quaternária da Anemia Falciforme.',
    controls: [
      { name: 'Modelo Polipeptídico (Painel Direito)', desc: 'Alterna entre a Proteína da Bancada, Hemoglobina α₂β₂, Insulina (S–S) e Colágeno (tripla-hélice).' },
      { name: 'Abas 1ª · 2ª · 3ª · 4ª Ordem', desc: 'Navega entre sequência covalente, motivos secundários, glóbulo 3D e complexo oligomérico.' },
      { name: 'Sliders de Temperatura, pH, DTT e Ureia', desc: 'Na 3ª ordem, testa a predição POE de Anfinsen: a forma 3D desmancha, mas a 1ª ordem permanece 100% intacta.' }
    ],
    observe: [
      'Na 3ª ordem, observe no HUD que mesmo a 85 °C as Ligações Peptídicas (1ª) continuam 100% intactas.',
      'Na 4ª ordem (Hemoglobina), alterne HbA vs HbS para ver a polimerização fibrosa sob hipóxia (estado T).',
      'Clique em "Corrigir HbS na Bancada →" para voltar exatamente à base #20 que causa a doença.'
    ],
    experiment: {
      title: 'Experimento rápido: Experimento de Desnaturação de Anfinsen',
      steps: ['Abra Estrutura Polipeptídica na aba 3ª Terciária.', 'Responda à predição POE antes de aquecer.', 'Eleve a temperatura para 85 °C e depois clique em Renaturar.'],
      actionLabel: 'Abrir Estrutura (1ª–4ª)',
      actionId: 'open_studio_structure'
    }
  },
  {
    id: 'sector_workbench',
    category: 'Setor',
    level: 'Básico',
    title: 'Setor Bancada & Estúdio',
    subtitle: 'Ambiente experimental principal: 10 laboratórios modulares, 4 estúdios e Inspector ao vivo.',
    purpose: 'É o laboratório interativo da plataforma. A coluna esquerda seleciona o módulo e sequências de referência; o centro executa as simulações; o Inspector direito traz métricas, 16 Missões Práticas e Snapshots salvos.',
    controls: [
      { name: 'Botões ‹ / › nos Menus Laterais', desc: 'Permitem recolher ou expandir independentemente os painéis esquerdo e direito sem perder seu estado.' },
      { name: 'Seletor de Camada no Topo', desc: 'Filtra a complexidade dos controles em tempo real entre Básico, Intermediário e Avançado.' },
      { name: 'Exportar / Salvar & Missões Práticas', desc: 'Salva snapshots locais, copia sequências e acompanha seu avanço nas 16 missões.' }
    ],
    observe: [
      'Todas as alterações na sequência da Bancada Molecular alimentam automaticamente CRISPR, Diagnóstico Molecular e os 4 Estúdios.',
      'As seções dos menus laterais podem ser dobradas individualmente clicando nos seus títulos.',
      'Use Ctrl+K a qualquer momento para saltar instantaneamente para qualquer módulo ou gene.'
    ],
    experiment: {
      title: 'Experimento rápido: Iniciar pelas Missões Práticas',
      steps: ['Abra o acordeão "Missões Práticas (0 / 16)" no painel direito.', 'Filtre por "Deste módulo" ou "Todas (16)".', 'Clique em "Ir →" em qualquer missão para receber orientação direta.'],
      actionLabel: 'Ir para a Bancada',
      actionId: 'open_sector_workbench'
    }
  },
  {
    id: 'sector_atlas',
    category: 'Setor',
    level: 'Básico',
    title: 'Setor Atlas Vivo (11 Capítulos)',
    subtitle: 'Livro-texto interativo com diagramas SVG clicáveis, Roda de Códons, TTS, Anotações e SRS.',
    purpose: 'Reúne a fundamentação teórica completa de toda a plataforma em 11 capítulos sincronizados com os laboratórios, com leitura em voz alta (TTS), caderno de anotações offline e rastreamento de capítulos pendentes.',
    controls: [
      { name: 'Sumário Lateral (11 Capítulos) & Pendentes', desc: 'Salva automaticamente onde você parou e sugere os próximos capítulos ainda não lidos.' },
      { name: 'Duplo Clique no Diagrama do Dogma (Cap. 1)', desc: 'Abre diretamente o Estúdio interativo correspondente à etapa clicada.' },
      { name: 'Anotações (.md) & Flashcards SRS', desc: 'Registra suas notas por capítulo (exportáveis em Markdown) e revisa conceitos por repetição espaçada.' }
    ],
    observe: [
      'No Cap. 4, passe o mouse ou clique na Roda de Códons para ver códons sinônimos destacados na matriz de 64 códons.',
      'Ao final de cada capítulo, o Cheque Rápido verifica a compreensão e atualiza seu progresso geral.',
      'Todos os termos sublinhados possuem glossário flutuante acessível por mouse ou teclado.'
    ],
    experiment: {
      title: 'Experimento rápido: Explorar a Roda de Códons (Cap. 4)',
      steps: ['Abra o Atlas Vivo.', 'Navegue até o Cap. 4 · Código Genético.', 'Clique em um códon na Roda e envie-o diretamente para a Bancada Molecular.'],
      actionLabel: 'Abrir Atlas Vivo',
      actionId: 'open_sector_atlas'
    }
  },
  {
    id: 'sector_evaluation',
    category: 'Setor',
    level: 'Básico',
    title: 'Setor Avaliação & Docência',
    subtitle: 'Quiz Adaptativo, Simulado ENEM (com filtro de erros), Casos Clínicos, BNCC, Progresso e LMS.',
    purpose: 'Transforma o estudo em prática mensurável e apoia professores com planos de aula BNCC e gerador de provas A4/LMS (Moodle GIFT e Google Forms CSV).',
    controls: [
      { name: 'Simulado ENEM Cronometrado', desc: 'Suporta tempo Padrão, AEE (+50%) ou Sem Cronômetro, e revisão final filtrável em "Apenas erros".' },
      { name: 'Casos Clínicos (3 Etapas)', desc: 'Investigação diagnóstica guiada integrada diretamente à Bancada Molecular.' },
      { name: 'Meu Progresso & Gerador Docente', desc: 'Exibe Radar de Maestria (exportável em PNG/.md), 16 medalhas de missões e impressão de listas com QR Code.' }
    ],
    observe: [
      'No Quiz e Simulado, use as teclas 1–4 ou A–D para responder rapidamente pelo teclado.',
      'As 16 medalhas clicáveis em "Meu Progresso" levam diretamente à missão correspondente na Bancada.',
      'No Modo Projetor (P), ative a Cortina de Gabarito (R) para debater questões antes de revelar a resposta.'
    ],
    experiment: {
      title: 'Experimento rápido: Inspecionar seu Radar de Maestria',
      steps: ['Abra o setor Avaliação.', 'Acesse a aba "Meu Progresso".', 'Veja seus eixos temáticos e clique em qualquer medalha pendente para praticar.'],
      actionLabel: 'Abrir Avaliação & Progresso',
      actionId: 'open_sector_evaluation'
    }
  }
];

export const MODULE_MINI_GUIDES_MAP = Object.fromEntries(
  MODULE_MINI_GUIDES.map((g) => [g.id, g])
);
