/**
 * assets/js/beta/quiz_bank_static_core.js
 * Questões estáticas (Molecular, Mendeliana e Genética Populacional).
 */

export const STATIC_QUIZ_BANK_CORE = [
  // ── GENÉTICA MOLECULAR (37 questões revisadas) ─────────────────────────────
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual é a sequência correta do dogma central da biologia molecular?',
    correct: 'DNA → RNA → Proteína',
    distractors: ['RNA → DNA → Proteína', 'Proteína → DNA → RNA', 'DNA → Proteína → RNA'],
    hint: 'Dica: observe a polaridade das fitas (3\'→5\' no molde, 5\'→3\' no RNAm), o pareamento A–U / C–G e se há deslocamento múltiplo de 3.',
    exp: 'A informação genética flui do DNA (transcrição) para o RNAm e deste (tradução) para a cadeia polipeptídica.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual enzima é responsável por sintetizar o RNAm a partir de um molde de DNA?',
    correct: 'RNA polimerase',
    distractors: ['DNA polimerase', 'Ribonuclease', 'DNA ligase'],
    hint: 'Lembre-se de qual enzima lê a fita molde de DNA (3\'→5\') para sintetizar RNA mensageiro (5\'→3\').',
    exp: 'A RNA polimerase lê a fita molde 3\'→5\' e polimeriza ribonucleotídeos no sentido 5\'→3\'.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Durante a tradução, qual molécula transporta os aminoácidos até o ribossomo?',
    correct: 'RNA transportador (tRNA)',
    distractors: ['RNA mensageiro (mRNA)', 'RNA ribossômico (rRNA)', 'DNA complementar (cDNA) na etapa de processamento celular'],
    hint: 'Observe o pareamento antiparalelo códon–anticódon nos sítios E, P e A do ribossomo.',
    exp: 'O tRNA carrega um aminoácido específico na extremidade 3\' e pareia seu anticódon ao códon do mRNA.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O RNA ribossômico (rRNA) tem qual função principal na síntese proteica?',
    correct: 'Compor a estrutura do ribossomo e catalisar a formação de ligações peptídicas',
    distractors: ['Transportar aminoácidos até o sítio ativo em condições fisiológicas celulares', 'Ser o molde para a síntese da proteína', 'Sinalizar o início da transcrição'],
    hint: 'Lembre que o centro peptidil-transferase do ribossomo é catalisado por RNA (ribozima), e não apenas por proteínas.',
    exp: 'O ribossomo é uma ribozima: o rRNA da subunidade maior catalisa a ligação peptídica.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Em eucariotos, a transcrição de um gene codificante de proteína produz diretamente qual molécula?',
    correct: 'RNA pré-mensageiro (pré-mRNA)',
    distractors: ['Proteína', 'DNA dupla-fita ao longo da síntese de ácidos nucleicos', 'tRNA maduro'],
    hint: 'Considere o transcrito primário ainda no núcleo antes do cap 5\', splicing e adição da cauda poli-A.',
    exp: 'Nos eucariotos, o transcrito primário é o pré-mRNA, que passa por cap 5\', cauda poli-A e splicing antes da tradução.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que são íntrons?',
    correct: 'Sequências não codificantes do pré-mRNA removidas durante o processamento',
    distractors: ['Sequências codificantes que permanecem no mRNA maduro em condições fisiológicas celulares', 'Regiões promotoras que controlam a replicação', 'Porções do tRNA que reconhecem o códon'],
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'Íntrons são excisados pelo spliceossomo; apenas os éxons permanecem no RNAm maduro.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é splicing do RNA?',
    correct: 'Remoção dos íntrons e junção dos éxons para formar o mRNA maduro',
    distractors: ['Adição do cap 5\' ao mRNA', 'Exportação do mRNA do núcleo para o citoplasma ao longo da síntese de ácidos nucleicos', 'Síntese da cauda poli-A no mRNA'],
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'O splicing une os éxons codificantes; no splicing alternativo, diferentes combinações geram isoformas distintas.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Qual das modificações abaixo ocorre tipicamente no pré-mRNA de eucariotos, mas NÃO em procariotos?',
    correct: 'Remoção de íntrons por splicing spliceossomal',
    distractors: ['Início da tradução em códon AUG', 'Uso de códons de parada (UAA, UAG, UGA) ao longo da síntese de ácidos nucleicos', 'Transcrição pela RNA polimerase'],
    hint: 'Compare genes eucarióticos (interrompidos por íntrons no núcleo) com a transcrição acoplada à tradução em procariotos.',
    exp: 'Bactérias raramente possuem íntrons spliceossomais e traduzem o mRNA simultaneamente à transcrição.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é um anticódon?',
    correct: 'Sequência de 3 nucleotídeos no tRNA complementar a um códon do mRNA',
    distractors: ['Sequência de 3 nucleotídeos no mRNA que codifica um aminoácido no complexo enzimático nuclear', 'Região do ribossomo que catalisa a ligação peptídica', 'Sequência do DNA molde lida pela DNA ligase'],
    hint: 'Lembre-se do pareamento antiparalelo entre o tRNA (3\'→5\') e o mRNA (5\'→3\') no ribossomo.',
    exp: 'O pareamento antiparalelo entre códon (5\'→3\') e anticódon (3\'→5\') garante a fidelidade da tradução.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Em qual local celular ocorre a tradução em células eucarióticas?',
    correct: 'Nos ribossomos',
    distractors: ['No interior do núcleo', 'Exclusivamente dentro da mitocôndria', 'No aparelho de Golgi'],
    hint: 'Observe o pareamento antiparalelo códon–anticódon nos sítios E, P e A do ribossomo.',
    exp: 'Após ser exportado do núcleo, o mRNA maduro é traduzido por ribossomos citosólicos ou do RER.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Qual é a fase final da tradução?',
    correct: 'Terminação — o ribossomo encontra um códon de parada e libera a cadeia polipeptídica',
    distractors: ['Elongação — adição sucessiva de aminoácidos', 'Iniciação — montagem do complexo ribossômico no mRNA durante a expressão gênica eucariótica', 'Ativação — ligação do aminoácido ao tRNA'],
    hint: 'Identifique os três códons de parada (UAA, UAG, UGA) e seu efeito sobre o comprimento do polipeptídeo.',
    exp: 'Fatores de liberação reconhecem UAA, UAG ou UGA no sítio A e promovem a hidrólise da ligação peptidil-tRNA.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Quantos nucleotídeos formam um códon?',
    correct: '3',
    distractors: ['2', '4', '1'],
    hint: 'Dica: observe a polaridade das fitas (3\'→5\' no molde, 5\'→3\' no RNAm), o pareamento A–U / C–G e se há deslocamento múltiplo de 3.',
    exp: 'Cada trinca de nucleotídeos (4³ = 64 combinações possíveis) especifica um aminoácido ou sinal de parada.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é uma ligação peptídica?',
    correct: 'Ligação covalente amida entre o grupo carboxila de um aminoácido e o grupo amino do seguinte',
    distractors: ['Ligação de hidrogênio entre bases nitrogenadas do DNA', 'Ligação fosfodiéster entre nucleotídeos no RNA', 'Interação iônica entre o tRNA e o ribossomo'],
    hint: 'Observe o pareamento antiparalelo códon–anticódon nos sítios E, P e A do ribossomo.',
    exp: 'Formada por síntese de desidratação no sítio peptidil-transferase do ribossomo.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual é a função do códon AUG na tradução?',
    correct: 'Sinalizar o início da tradução e codificar o aminoácido metionina',
    distractors: ['Sinalizar o fim da cadeia polipeptídica', 'Codificar leucina como iniciador universal ao longo da síntese de ácidos nucleicos', 'Indicar o local de splicing no pré-mRNA'],
    hint: 'Lembre qual trinca inicia a tradução e qual aminoácido ela codifica.',
    exp: 'AUG define o quadro de leitura inicial e insere metionina (fMet em procariotos).'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual aminoácido é tipicamente incorporado na iniciação da tradução (códon AUG) em eucariotos?',
    correct: 'Metionina (Met / M)',
    distractors: ['Alanina (Ala / A) em condições fisiológicas celulares', 'Lisina (Lys / K)', 'Valina (Val / V)'],
    hint: 'Lembre qual trinca inicia a tradução e qual aminoácido ela codifica.',
    exp: 'Embora possa ser removida posteriormente por processamento pós-traducional, a síntese começa com Met.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'O que ocorre quando o ribossomo encontra um códon de parada (UAA, UAG ou UGA)?',
    correct: 'Fatores de liberação se ligam ao sítio A e encerram a tradução, liberando o polipeptídeo',
    distractors: ['O ribossomo reinicia automaticamente no próximo AUG', 'Um tRNA especial adiciona um 21º aminoácido de término ao longo da síntese de ácidos nucleicos', 'O mRNA é imediatamente hidrolisado em nucleotídeos'],
    hint: 'Lembre qual trinca inicia a tradução e qual aminoácido ela codifica.',
    exp: 'Não há tRNA padrão para UAA/UAG/UGA; fatores proteicos (eRF1) ocupam o sítio A.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Quantos códons de parada existem no código genético padrão?',
    correct: '3 (UAA, UAG e UGA)',
    distractors: ['1 (UAA apenas)', '2 (UAA e UAG)', '4 (UAA, UAG, UGA e UAC)'],
    hint: 'Identifique os três códons de parada (UAA, UAG, UGA) e seu efeito sobre o comprimento do polipeptídeo.',
    exp: 'Dos 64 códons totais, 61 especificam aminoácidos e 3 são códons de parada (Ocre, Âmbar e Opala).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O código genético é dito "degenerado" (ou redundante). O que isso significa?',
    correct: 'Vários códons diferentes podem codificar o mesmo aminoácido',
    distractors: ['Genes defeituosos acumulam mutações ao longo do tempo', 'O código genético muda aleatoriamente durante a mitose', 'Um único códon pode codificar vários aminoácidos ao mesmo tempo'],
    hint: 'Dica: trocas na 3ª base do códon (posição wobble) costumam preservar o aminoácido; Met (AUG) e Trp (UGG) não têm sinônimos no código padrão.',
    exp: 'Há 61 códons codificantes para 20 aminoácidos; por exemplo, a Leucina possui 6 códons sinônimos.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O código genético é descrito como "quase universal". O que isso significa?',
    correct: 'A grande maioria dos seres vivos usa o mesmo código de códons para aminoácidos',
    distractors: ['Todos os organismos possuem exatamente o mesmo genoma', 'Apenas organismos eucarióticos compartilham o código genético durante a expressão gênica eucariótica', 'O número de cromossomos é igual em todos os seres vivos'],
    hint: 'Dica: observe a polaridade das fitas (3\'→5\' no molde, 5\'→3\' no RNAm), o pareamento A–U / C–G e se há deslocamento múltiplo de 3.',
    exp: 'Existem raras variações (como no DNA mitocondrial e em alguns ciliados), justificando o termo "quase" universal.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Quantos aminoácidos canônicos distintos são codificados pelo código genético padrão?',
    correct: '20',
    distractors: ['16', '24', '64'],
    hint: 'Dica: observe a polaridade das fitas (3\'→5\' no molde, 5\'→3\' no RNAm), o pareamento A–U / C–G e se há deslocamento múltiplo de 3.',
    exp: 'Os 61 códons codificantes do código genético padrão correspondem a 20 aminoácidos proteicos.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que define uma mutação missense (sentido trocado)?',
    correct: 'Uma substituição de base que troca um aminoácido por outro na proteína',
    distractors: ['Uma substituição de base que mantém o mesmo aminoácido no complexo enzimático nuclear', 'Uma inserção que desloca o quadro de leitura', 'Uma substituição que gera um códon de parada prematuro'],
    hint: 'Compare o efeito de trocar um aminoácido (missense) versus preservar o mesmo (silenciosa) ou gerar STOP (nonsense).',
    exp: 'Exemplo clássico: na anemia falciforme (HbS), GAG (Glu) muda para GUG (Val).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é uma mutação nonsense (sem sentido)?',
    correct: 'Uma mutação que converte um códon de aminoácido em um códon de parada prematuro',
    distractors: ['Uma mutação que troca um aminoácido mantendo o tamanho da proteína no complexo enzimático nuclear', 'Uma deleção de 3 bases sem alterar o quadro de leitura', 'Uma inserção de bases em região não codificante'],
    hint: 'Identifique os três códons de parada (UAA, UAG, UGA) e seu efeito sobre o comprimento do polipeptídeo.',
    exp: 'Origina proteínas truncadas, geralmente não funcionais (como em formas de beta-talassemia).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Por que uma mutação sinônima (silenciosa) não altera a sequência de aminoácidos?',
    correct: 'Porque o novo códon especifica o mesmo aminoácido devido à degeneração do código genético',
    distractors: ['Porque ocorre obrigatoriamente dentro de um íntron', 'Porque a proteína corrige erros após a tradução', 'Porque acontece fora do quadro de leitura'],
    hint: 'Lembre que existem 61 códons codificantes para 20 aminoácidos, com redundância sobretudo na 3ª base (wobble).',
    exp: 'Alterações na 3ª base do códon (posição wobble) frequentemente preservam o mesmo aminoácido.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual tipo de mutação altera o agrupamento de todas as trincas subsequentes a partir do ponto da mutação?',
    correct: 'Frameshift (deslocamento do quadro de leitura)',
    distractors: ['Missense pontual', 'Silenciosa (sinônima)', 'Substituição conservativa em condições fisiológicas celulares'],
    hint: 'Observe o efeito de inserir ou deletar um número de bases que não seja múltiplo de 3 na leitura em trincas.',
    exp: 'Inserções ou deleções cujo número de nucleotídeos não é múltiplo de 3 deslocam todo o quadro de leitura.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Uma deleção de 2 nucleotídeos dentro de um éxon codificante provoca qual efeito?',
    correct: 'Deslocamento do quadro de leitura (frameshift), alterando os aminoácidos seguintes',
    distractors: ['Remoção de um único aminoácido preservando o resto da proteína no complexo enzimático nuclear', 'Apenas alongamento da cauda poli-A', 'Nenhum efeito, pois pares de bases se compensam'],
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'Como 2 não é múltiplo de 3, todas as trincas a jusante são relidas em fase incorreta.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Uma inserção de 3 nucleotídeos em fase (in-frame) numa região codificante geralmente resulta em:',
    correct: 'Adição de um aminoácido extra sem deslocar o quadro de leitura',
    distractors: ['Deslocamento de quadro em toda a proteína seguinte no complexo enzimático nuclear', 'Eliminação obrigatória de um aminoácido anterior', 'Remoção de todos os íntrons adjacentes'],
    hint: 'Cada códon tem 3 nucleotídeos: verifique se a inserção é múltipla de 3 ou desloca o quadro de leitura.',
    exp: 'Múltiplos de 3 adicionam ou removem códons inteiros sem deslocar os códons seguintes.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Na anemia falciforme, que tipo de mutação ocorre no gene da β-globina (HBB)?',
    correct: 'Missense — troca ácido glutâmico por valina na posição 6 da cadeia madura',
    distractors: ['Frameshift — deleção de uma base desloca o quadro no complexo enzimático nuclear', 'Nonsense — gera parada prematura no códon 6', 'Silenciosa — mantém exatamente a mesma proteína'],
    hint: 'Observe se a troca c.20A>T (GAG → GUG) substitui um aminoácido por outro, gera STOP ou desloca o quadro.',
    exp: 'A transversão c.20A>T no DNA (A>U no mRNA: GAG → GUG) substitui um resíduo hidrofílico por um hidrofóbico.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Por que a anemia falciforme causa a deformação das hemácias em foice?',
    correct: 'A valina hidrofóbica exposta permite polimerização das moléculas de HbS quando desoxigenadas',
    distractors: ['A proteína mutada impede a entrada de glicose na hemácia', 'A mutação destrói o grupo heme impedindo ligação do ferro durante a expressão gênica eucariótica', 'A cadeia β é totalmente degradada no núcleo'],
    hint: 'Pense no efeito da exposição de um resíduo hidrofóbico (Val) na desoxi-HbS sobre a agregação das moléculas.',
    exp: 'As fibras rígidas de desoxi-HbS distorcem a membrana eritrocitária em forma de foice.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'A beta-talassemia é causada por mutações que afetam principalmente:',
    correct: 'A síntese, splicing ou estabilidade do mRNA da cadeia β-globina, reduzindo ou anulando sua produção',
    distractors: ['A estrutura química do anel porfirínico do heme', 'Exclusivamente a sequência da cadeia α-globina', 'A fagocitose esplênica normal'],
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'Mutações nonsense ou de splicing reduzem a β-globina, causando desequilíbrio com cadeias α.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'O que são agentes mutagênicos?',
    correct: 'Agentes físicos, químicos ou biológicos que aumentam a taxa de mutações no DNA',
    distractors: ['Enzimas exclusivas de reparo por excisão', 'Fatores de transcrição da RNA polimerase', 'Transportadores vesiculares de proteínas'],
    hint: 'Dica: observe a polaridade das fitas (3\'→5\' no molde, 5\'→3\' no RNAm), o pareamento A–U / C–G e se há deslocamento múltiplo de 3.',
    exp: 'Radiação UV, compostos alquilantes e certos vírus podem induzir lesões mutagênicas no DNA.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Qual afirmação sobre mutações germinativas está correta?',
    correct: 'Ocorrem em células da linhagem germinativa (gametas) e podem ser herdadas pelos descendentes',
    distractors: ['Afetam exclusivamente células somáticas da pele', 'São sempre letais antes da fecundação', 'Nunca alteram a sequência de nucleotídeos'],
    hint: 'Dica: observe a polaridade das fitas (3\'→5\' no molde, 5\'→3\' no RNAm), o pareamento A–U / C–G e se há deslocamento múltiplo de 3.',
    exp: 'Ao contrário das mutações somáticas, variantes germinativas passam para o zigoto e futuras gerações.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é um polimorfismo de nucleotídeo único (SNP)?',
    correct: 'Variação de um único par de bases presente em pelo menos 1% da população',
    distractors: ['Deleção de um braço cromossômico inteiro em condições fisiológicas celulares', 'Duplicação completa do genoma diploide', 'Inversão fixa em 100% da espécie'],
    hint: 'Dica: observe a polaridade das fitas (3\'→5\' no molde, 5\'→3\' no RNAm), o pareamento A–U / C–G e se há deslocamento múltiplo de 3.',
    exp: 'Variantes pontuais com frequência populacional ≥1% são classificadas como SNPs.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é um promotor em um gene?',
    correct: 'Região regulatória do DNA reconhecida para o posicionamento da RNA polimerase no início da transcrição',
    distractors: ['Trecho que codifica o peptídeo-sinal da proteína', 'Região 3\' UTR após o códon de parada', 'Sítio onde o ribossomo inicia a tradução'],
    hint: 'Lembre qual trinca inicia a tradução e qual aminoácido ela codifica.',
    exp: 'Promotores (como TATA box em eucariotos) orientam o local e a frequência de iniciação transcricional.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual é a definição mais precisa de um gene?',
    correct: 'Segmento de DNA que contém informação para a síntese de uma cadeia polipeptídica ou RNA funcional',
    distractors: ['Qualquer trecho repetitivo de DNA intergênico', 'Apenas o conjunto de íntrons de um cromossomo', 'Uma molécula completa de proteína dobrada'],
    hint: 'Considere que genes podem codificar tanto proteínas quanto RNAs funcionais (tRNA, rRNA, snRNA, miRNA).',
    exp: 'Inclui genes codificantes de proteínas e genes para RNAs funcionais (tRNA, rRNA, snRNA, miRNA).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Um códon UAG surgiu no meio do éxon 2 do gene HBB. Qual é o tipo de mutação?',
    correct: 'Nonsense (Parada Prematura)',
    distractors: ['Silenciosa em condições fisiológicas celulares', 'Missense', 'Stoploss'],
    hint: 'Identifique os três códons de parada (UAA, UAG, UGA) e seu efeito sobre o comprimento do polipeptídeo.',
    exp: 'UAG (Âmbar) interrompe precocemente a tradução antes do final da região codificante.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Na fita molde de DNA 3\'-TAC-5\', qual é o RNAm transcrito e o aminoácido correspondente?',
    correct: '5\'-AUG-3\' → Metionina',
    distractors: ['5\'-UAC-3\' → Tirosina', '5\'-GUA-3\' → Valina', '5\'-CAU-3\' → Histidina'],
    hint: 'Lembre qual trinca inicia a tradução e qual aminoácido ela codifica.',
    exp: 'Pelo pareamento DNA→RNA (T→A, A→U, C→G), 3\'-TAC-5\' origina 5\'-AUG-3\' (Met).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Na replicação do DNA, por que a fita tardia é sintetizada em fragmentos de Okazaki?',
    correct: 'Porque a DNA polimerase só sintetiza no sentido 5\'→3\', oposto ao avanço da forquilha nesse molde',
    distractors: ['Porque a Helicase só desenrola uma fita por vez', 'Porque a DNA Ligase bloqueia a síntese contínua', 'Porque faltam nucleotídeos de Timina na fita tardia'],
    hint: 'Revise a função específica de cada enzima na forquilha de replicação e a síntese obrigatória 5\'→3\'.',
    exp: 'Os fragmentos de Okazaki crescem 5\'→3\' afastando-se da forquilha e são depois unidos pela DNA Ligase.'
  },

  // ── GENÉTICA MENDELIANA (30 questões revisadas) ────────────────────────────
  {
    cat: 'mendel', diff: 'facil',
    q: 'O que é um alelo?',
    correct: 'Cada forma alternativa de um mesmo gene que ocupa o mesmo lócus em cromossomos homólogos',
    distractors: ['A posição física de um cromossomo no núcleo', 'O conjunto total de proteínas de uma célula', 'A estrutura terciária de uma enzima'],
    hint: 'Diferencie gene (unidade funcional), lócus (posição física no cromossomo) e versões alternativas de um mesmo gene.',
    exp: 'Indivíduos diploides carregam dois alelos para cada lócus autossômico, herdados do pai e da mãe.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'Qual a diferença entre genótipo e fenótipo?',
    correct: 'Genótipo é a constituição genética; fenótipo é a característica observável resultante da interação com o ambiente',
    distractors: ['Genótipo é a aparência física; fenótipo é o DNA', 'São exatamente sinônimos', 'Genótipo vale só para dominantes e fenótipo só para recessivos'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'O fenótipo resulta da expressão do genótipo modulada por fatores ambientais.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'O que caracteriza um indivíduo heterozigoto para um lócus?',
    correct: 'Possui dois alelos diferentes para aquele gene',
    distractors: ['Possui dois alelos idênticos (ex.: AA ou aa) nas proporções fenotípicas da geração F2', 'Possui apenas um cromossomo autossômico', 'Não expressa nenhum RNAm'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Na heterozigose, um homólogo carrega um alelo (ex.: A) e o outro carrega outro alelo (a).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'A Primeira Lei de Mendel (Lei da Segregação) estabelece que:',
    correct: 'Os dois alelos de um gene se separam na formação dos gametas, recebendo cada gameta apenas um alelo',
    distractors: ['Genes de cromossomos distintos são sempre herdados juntos', 'O alelo dominante destrói o recessivo durante a fecundação', 'Cada gameta diploide recebe ambos os alelos'],
    hint: 'Relacione a separação dos cromossomos homólogos na Anáfase I da meiose com a pureza dos gametas.',
    exp: 'Baseia-se na separação dos cromossomos homólogos na Anáfase I da meiose.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'A Segunda Lei de Mendel (Segregação Independente) aplica-se diretamente a:',
    correct: 'Genes em cromossomos diferentes (ou muito distantes no mesmo cromossomo), que segregam independentemente',
    distractors: ['Genes fortemente ligados lado a lado no mesmo cromossomo', 'Exclusivamente genes mitocondriais', 'Apenas alelos letais em homozigose'],
    hint: 'Dica: localize o duplo crossover (classe mais rara) em comparação ao parental para descobrir o gene central; 1% de recombinação = 1 cM.',
    exp: 'O alinhamento independente dos pares de homólogos na metáfase I gera recombinação inter-cromossômica.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'No cruzamento Aa × Aa (dominância completa), qual é a proporção genotípica esperada na prole?',
    correct: '1 AA : 2 Aa : 1 aa',
    distractors: ['3 AA : 1 aa', '1 AA : 1 aa', '9 AA : 3 Aa : 3 aa : 1'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Resulta em 25% AA, 50% Aa e 25% aa.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'No cruzamento Aa × Aa (dominância completa), qual é a proporção fenotípica esperada na prole?',
    correct: '3 : 1',
    distractors: ['1 : 1', '1 : 2 : 1', '9 : 3 : 3 : 1'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Tanto AA (1/4) quanto Aa (2/4) exibem o fenótipo dominante (3/4), contra 1/4 aa.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que é um cruzamento-teste (testcross)?',
    correct: 'Cruzamento de um indivíduo de fenótipo dominante (genótipo desconhecido) com um homozigoto recessivo',
    distractors: ['Cruzamento entre dois homozigotos dominantes', 'Cruzamento exclusivo entre clones idênticos', 'Autofecundação de um indivíduo recessivo'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Se surgir qualquer descendente recessivo, o parental dominante testado é heterozigoto.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'No cruzamento di-híbrido AaBb × AaBb sem epistasia ou linkage, qual a proporção fenotípica esperada?',
    correct: '9 : 3 : 3 : 1',
    distractors: ['3 : 1', '1 : 2 : 1', '1 : 1 : 1 : 1'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Combinação independente de duas proporções 3:1 resulta em 9 A_B_ : 3 A_bb : 3 aaB_ : 1 aabb.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que define a dominância incompleta?',
    correct: 'O heterozigoto exibe um fenótipo intermediário entre os dois homozigotos',
    distractors: ['Os dois alelos se expressam simultaneamente com produtos distintos nas proporções fenotípicas da geração F2', 'Um alelo mascara completamente o outro no heterozigoto', 'O alelo ocorre exclusivamente no cromossomo Y'],
    hint: 'Diferencie fenótipo intermediário (ex.: flor rosa em cruzamento vermelho × branco) de codominância (ambos expressos).',
    exp: 'Exemplo: flores vermelhas (RR) × brancas (rr) produzindo flores rosas (Rr).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que caracteriza a codominância?',
    correct: 'Ambos os alelos do heterozigoto se expressam plenamente e de forma simultânea',
    distractors: ['O heterozigoto tem aparência diluída intermediária', 'O alelo recessivo impede a transcrição do dominante durante a segregação alélica meiótica', 'O fenótipo só aparece no sexo masculino'],
    hint: 'Dica: Iᴬ e Iᴮ são codominantes entre si (geram tipo AB em IᴬIᴮ) e ambos dominam sobre o alelo recessivo i (tipo O = ii).',
    exp: 'No sangue AB (IᴬIᴮ), tanto o antígeno A quanto o antígeno B estão presentes na superfície das hemácias.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'O sistema sanguíneo ABO reúne quais fenômenos genéticos?',
    correct: 'Alelos múltiplos (Iᴬ, Iᴮ, i) com codominância entre Iᴬ e Iᴮ, e recessividade de i',
    distractors: ['Dominância incompleta simples entre apenas 2 alelos nas proporções fenotípicas da geração F2', 'Herança ligada ao cromossomo X', 'Herança mitocondrial materna'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Embora existam 3 alelos na população, cada pessoa diploide porta no máximo 2 deles.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Uma pessoa com sangue tipo AB, filha de pai tipo A (Iᴬi) e mãe tipo B (Iᴮi), possui qual genótipo?',
    correct: 'IᴬIᴮ',
    distractors: ['Iᴬi', 'Iᴮi', 'ii'],
    hint: 'Dica: Iᴬ e Iᴮ são codominantes entre si (geram tipo AB em IᴬIᴮ) e ambos dominam sobre o alelo recessivo i (tipo O = ii).',
    exp: 'Recebeu o alelo Iᴬ do pai e Iᴮ da mãe, expressando ambos por codominância.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'O que significa dizer que um alelo autossômico é recessivo?',
    correct: 'Seu fenótipo só se manifesta quando o indivíduo está em homozigose para esse alelo',
    distractors: ['Ele nunca pode ser herdado pelos filhos', 'Manifesta-se mesmo quando há apenas uma cópia em heterozigose na segregação independente dos alelos parentais', 'Localiza-se obrigatoriamente no cromossomo Y'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Na presença de um alelo dominante funcional, o alelo recessivo é mascarado no fenótipo.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que caracteriza a herança poligênica (quantitativa)?',
    correct: 'Múltiplos genes contribuem aditivamente para o caráter, gerando variação contínua',
    distractors: ['Um único gene controla múltiplos órgãos isoladamente nas proporções fenotípicas da geração F2', 'Um gene apresenta apenas fenótipos binários', 'O caráter independe completamente do DNA'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Distribuições contínuas (em sino) são típicas de caracteres poligênicos modulados pelo ambiente.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que são genes ligados (linkage)?',
    correct: 'Genes próximos no mesmo cromossomo que tendem a segregar juntos, desviando da 2ª Lei de Mendel',
    distractors: ['Genes em cromossomos diferentes que produzem a mesma enzima na análise de cruzamentos experimentais', 'Alelos idênticos em cromossomos não-homólogos', 'Genes que só se expressam na puberdade'],
    hint: 'Pense em dois loci fisicamente próximos no mesmo cromossomo que só se separam por crossing-over.',
    exp: 'Só se separam quando ocorre permutação (crossing-over) entre seus lócus na meiose I.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'O que é epistasia?',
    correct: 'Interação gênica em que alelos de um lócus mascaram ou modificam a expressão de outro gene não-alelo',
    distractors: ['Codominância entre dois alelos do mesmo lócus', 'Silenciamento por códon de parada no mesmo gene', 'Troca de cromátides irmãs na mitose'],
    hint: 'Diferencie dominância (entre alelos do mesmo lócus) de interação entre dois genes distintos na mesma via.',
    exp: 'Diferente da dominância (intra-lócus), a epistasia ocorre entre genes distintos na mesma via bioquímica.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'Qual o genótipo de um indivíduo homozigoto dominante para um gene com alelos R e r?',
    correct: 'RR',
    distractors: ['Rr', 'rr', 'r'],
    hint: 'Homo = alelos iguais; dominante = letra maiúscula nas duas cópias do par homólogo.',
    exp: 'Homozigoto dominante possui duas cópias do alelo dominante (RR).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Por que doenças recessivas ligadas ao cromossomo X são mais frequentes em homens?',
    correct: 'Homens são hemizigotos (XY): uma única cópia do alelo recessivo no X já determina o fenótipo',
    distractors: ['Porque o cromossomo Y amplifica alelos do X', 'Porque mulheres nunca herdam o X paterno', 'Porque homens possuem dois cromossomos X'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Mulheres (XX) precisam herdar dois alelos recessivos para manifestar a condição, sendo na maioria portadoras.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Qual a diferença essencial entre dominância e epistasia?',
    correct: 'Dominância ocorre entre alelos do MESMO gene; epistasia ocorre entre genes DIFERENTES (não-alelos)',
    distractors: ['Não há diferença — são sinônimos históricos', 'Epistasia só ocorre em bactérias e dominância em plantas na segregação independente dos alelos parentais', 'Dominância exige dois genes e epistasia apenas um alelo'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Exemplo: A/a é dominância; aa mascarar B/b é epistasia recessiva.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Na epistasia recessiva (9:3:4), quando o lócus epistático (A/a) mascara o segundo gene (B/b)?',
    correct: 'Quando o indivíduo é homozigoto recessivo (aa), independentemente de ter B_ ou bb',
    distractors: ['Quando tem pelo menos um alelo A dominante na análise de cruzamentos experimentais', 'Apenas quando é duplo heterozigoto AaBb', 'Somente em cromossomos sexuais'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Os 4/16 (3 aaB_ + 1 aabb) fundem-se em uma única classe fenotípica (9:3:4).'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Em um cruzamento AaBb × AaBb com epistasia DOMINANTE (alelo A mascara B), qual a proporção fenotípica em F2?',
    correct: '12 : 3 : 1',
    distractors: ['9 : 3 : 4', '9 : 7', '9 : 3 : 3 : 1'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Todos os 12 A_ (9 A_B_ + 3 A_bb) assumem o fenótipo epistático; restam 3 aaB_ e 1 aabb.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'A proporção 9:7 em F2 (AaBb × AaBb) caracteriza qual interação gênica?',
    correct: 'Epistasia recessiva duplicada (genes complementares)',
    distractors: ['Epistasia dominante simples', 'Codominância de dois genes independentes na segregação independente dos alelos parentais', 'Herança poligênica aditiva'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'O fenótipo dominante requer ao menos um alelo funcional em ambos os genes (A_B_ = 9/16); aa ou bb resulta no fenótipo alternativo (7/16).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Na pelagem de cães labradores, o gene B determina pigmento preto (B_) ou marrom (bb), mas só é depositado no pelo com E_. Cães "ee" ficam amarelos porque:',
    correct: 'O genótipo homozigoto recessivo ee é epistático e mascara a expressão fenotípica do gene B (B_ ou bb)',
    distractors: ['Ocorre dominância incompleta entre preto e marrom', 'Trata-se de uma herança restrita ao sexo', 'O gene E apaga os alelos do gene B por deleção'],
    hint: 'Dica: na epistasia um lócus mascara a expressão fenotípica de outro gene não-alelo na mesma via metabólica (soma sempre 16 avos na F2).',
    exp: 'Sem a proteína receptora funcional de E_, nenhum pigmento de B se deposita no pelo (epistasia recessiva 9:3:4).'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'Além da codominância, o sistema ABO ilustra qual conceito clássico de herança?',
    correct: 'Alelos múltiplos',
    distractors: ['Herança citoplasmática mitocondrial', 'Ligação restrita ao cromossomo Y', 'Poliploidia autossômica'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Polialelia ocorre quando um lócus possui três ou mais variantes alélicas na população.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Qual é a relação de dominância entre os três alelos do sistema ABO?',
    correct: 'Iᴬ e Iᴮ são codominantes entre si, e ambos dominam o alelo i',
    distractors: ['Iᴬ domina Iᴮ, que domina i', 'Todos os 3 alelos são recessivos na segregação independente dos alelos parentais', 'O alelo i domina Iᴬ e Iᴮ'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Resulta nos 4 fenótipos: A (IᴬIᴬ, Iᴬi), B (IᴮIᴮ, Iᴮi), AB (IᴬIᴮ) e O (ii).'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'Um indivíduo com genótipo Iᴬi pertence a qual grupo sanguíneo ABO?',
    correct: 'Tipo A',
    distractors: ['Tipo AB', 'Tipo O', 'Tipo B'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'O alelo Iᴬ produz glicosiltransferase A funcional; o alelo i não produz enzima ativa.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'Quantos genótipos ABO distintos determinam o tipo sanguíneo O?',
    correct: 'Apenas 1 genótipo (ii)',
    distractors: ['2 genótipos diferentes', '3 genótipos possíveis', '4 genótipos possíveis'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Ausência de antígenos A e B nas hemácias exige duas cópias do alelo nulo i.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Um casal com sangue A (Iᴬi) e B (Iᴮi) pode gerar filhos de quais tipos sanguíneos?',
    correct: 'Todos os 4 tipos: A, B, AB ou O',
    distractors: ['Apenas A ou B', 'Somente AB', 'Apenas AB ou O na análise de cruzamentos experimentais'],
    hint: 'Dica: Iᴬ e Iᴮ são codominantes entre si (geram tipo AB em IᴬIᴮ) e ambos dominam sobre o alelo recessivo i (tipo O = ii).',
    exp: 'O cruzamento Iᴬi × Iᴮi produz IᴬIᴮ (AB), Iᴬi (A), Iᴮi (B) e ii (O) em igual probabilidade.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Por que o teste ABO pode EXCLUIR uma paternidade em certos casos, mas não confirmá-la com certeza absoluta?',
    correct: 'Incompatibilidade genética (ex.: filho AB de dois pais O) exclui, mas vários homens compartilham o mesmo tipo ABO compatível',
    distractors: ['Porque o grupo sanguíneo muda na adolescência', 'Porque o sistema ABO tem centenas de alelos', 'Porque mães não transmitem alelos ABO'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'A confirmação definitiva de paternidade requer marcadores altamente polimórficos de DNA (STRs).'
  },

  // ── GENÉTICA POPULACIONAL (15 questões revisadas) ──────────────────────────
  {
    cat: 'popgen', diff: 'facil',
    q: 'O que descreve o Princípio de Hardy-Weinberg?',
    correct: 'As frequências alélicas e genotípicas esperadas em uma população ideal que não está evoluindo',
    distractors: ['A taxa de mutação espontânea de vírus de RNA alterando diretamente as frequências genotípicas', 'A razão sexual fixa em mamíferos', 'O número máximo de genes de um cromossomo'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Serve como modelo nulo para detectar se seleção, deriva, fluxo gênico ou mutação estão atuando.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'Na equação de Hardy-Weinberg (p² + 2pq + q² = 1), o que representa q²?',
    correct: 'A frequência esperada de homozigotos recessivos (aa)',
    distractors: ['A frequência de homozigotos dominantes (AA) alterando diretamente as frequências genotípicas', 'A frequência de heterozigotos (Aa)', 'A frequência isolada do alelo A'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Se p é a frequência do alelo A e q a do alelo a, p² = AA, 2pq = Aa e q² = aa.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'Na equação de Hardy-Weinberg, o que representa o termo 2pq?',
    correct: 'A frequência esperada de indivíduos heterozigotos (Aa)',
    distractors: ['A frequência de homozigotos recessivos (aa) em modelos de genética populacional', 'A soma p + q', 'A taxa de recombinação meiótica'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Representa as duas combinações heterozigotas possíveis na união de gametas (A+a e a+A).'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'Em um sistema bialélico com frequências p e q, qual igualdade é sempre verdadeira?',
    correct: 'p + q = 1',
    distractors: ['p × q = 1', 'p − q = 1', 'p² + q² = 1'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Como existem apenas dois alelos no lócus, suas frequências relativas somam 100% (1).'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'Quais premissas são necessárias para manter o equilíbrio de Hardy-Weinberg?',
    correct: 'População grande, cruzamentos aleatórios, ausência de mutação, migração e seleção natural',
    distractors: ['População pequena e acasalamento preferencial alterando diretamente as frequências genotípicas', 'Fluxo gênico intenso e alta deriva genética', 'Apenas ausência de predadores'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Violando qualquer uma dessas 5 condições, as frequências alélicas ou genotípicas podem se deslocar.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que é deriva genética?',
    correct: 'Flutuação aleatória nas frequências alélicas por amostragem, mais intensa em populações pequenas',
    distractors: ['Adaptação direcionada exclusivamente pela seleção natural alterando diretamente as frequências genotípicas', 'Troca de alelos por migração entre continentes', 'Permutação entre homólogos na meiose'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Em populações pequenas (baixo Nₑ), o acaso pode fixar ou eliminar alelos independentemente do valor adaptativo.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que é o efeito fundador?',
    correct: 'Perda de diversidade genética quando poucos indivíduos isolados fundam uma nova população',
    distractors: ['Aumento súbito de heterozigotos por migração', 'Eliminação de alelos neutros por seleção direcional em populações com tamanho efetivo reduzido', 'Surgimento imediato de poliploidia'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Os fundadores carregam apenas uma subamostra aleatória dos alelos da população original.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que é o efeito gargalo (bottleneck)?',
    correct: 'Redução drástica e súbita no tamanho populacional, reduzindo a variabilidade genética dos sobreviventes',
    distractors: ['Crescimento populacional exponencial ilimitado', 'Migração contínua bidirecional entre subpopulações', 'Seleção balanceadora favorecendo heterozigotos'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Desastres ou caça reduzem Nₑ bruscamente, acentuando a deriva e a endogamia posterior.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'O que é fluxo gênico?',
    correct: 'Transferência de alelos entre populações por migração e reprodução de indivíduos',
    distractors: ['Passagem de mRNA do núcleo para o citosol alterando diretamente as frequências genotípicas', 'Perda aleatória de genes por deriva', 'Duplicação gênica em tandem'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'O fluxo gênico tende a homogeneizar as frequências alélicas entre populações conectadas.'
  },
  {
    cat: 'popgen', diff: 'dificil',
    q: 'Em equilíbrio de Hardy-Weinberg, 16% da população apresenta uma condição autossômica recessiva (aa). Qual é q?',
    correct: '0,4 (40%)',
    distractors: ['0,16 (16%)', '0,84 (84%)', '0,8 (80%)'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Como q² = 0,16, extraindo a raiz quadrada obtém-se q = √0,16 = 0,4.'
  },
  {
    cat: 'popgen', diff: 'dificil',
    q: 'Em uma população em equilíbrio de Hardy-Weinberg com q = 0,4, qual a frequência de portadores heterozigotos (Aa)?',
    correct: '0,48 (48%)',
    distractors: ['0,40 (40%)', '0,16 (16%)', '0,60 (60%)'],
    hint: 'Dica: lembre-se de que p + q = 1 e p² + 2pq + q² = 1; heterozigotos correspondem sempre a 2pq.',
    exp: 'p = 1 − 0,4 = 0,6; logo 2pq = 2 × 0,6 × 0,4 = 0,48 (48%).'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'Qual o papel da seleção natural nas frequências alélicas de uma população?',
    correct: 'Altera as frequências alélicas ao conferir sucesso reprodutivo diferencial a genótipos/fenótipos',
    distractors: ['Mantém todas as frequências rigorosamente congeladas alterando diretamente as frequências genotípicas', 'Age somente em alelos recessivos letais', 'Cria mutações orientadas à necessidade ambiental'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Alelos associados a maior aptidão (fitness w) aumentam em frequência nas gerações seguintes.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'Qual é a fonte primária de alelos inteiramente novos em uma população?',
    correct: 'Mutação',
    distractors: ['Migração', 'Seleção natural', 'Acasalamento ao acaso'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Apenas a mutação cria variantes alélicas originais; migração e recombinação apenas redistribuem variantes já existentes.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que indica um desvio estatisticamente significativo (χ² alto) do equilíbrio de Hardy-Weinberg?',
    correct: 'Que forças evolutivas ou acasalamento não-aleatório estão atuando na população',
    distractors: ['Que a população é infinita e está em equilíbrio', 'Que todos os indivíduos são geneticamente idênticos em populações com tamanho efetivo reduzido', 'Que é impossível medir p e q'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Para 1 grau de liberdade e p < 0,05, χ² > 3,84 indica desvio significativo do equilíbrio.'
  },
  {
    cat: 'popgen', diff: 'dificil',
    q: 'Por que a endogamia isoladamente NÃO altera p e q, mas reduz a heterozigosidade (2pq)?',
    correct: 'Redistribui os mesmos alelos em maior proporção de homozigotos (AA e aa) sem adicionar ou eliminar alelos',
    distractors: ['Porque induz mutações reversas constantes', 'Porque destrói alelos recessivos nos gametas', 'Porque equivale à seleção contra homozigotos'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Sob endogamia (F > 0), AA = p² + pqF, Aa = 2pq(1−F) e aa = q² + pqF, mantendo p e q constantes.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Por que o empilhamento de bases (base stacking) e o teor de G≡C elevam a temperatura de desnaturação (Tm) do B-DNA?',
    correct: 'Pares G≡C formam 3 pontes de hidrogênio e interações hidrofóbicas π–π mais fortes entre anéis aromáticos vizinhos',
    distractors: ['Porque ligações fosfodiéster são rompidas apenas em A=T', 'Porque purinas se pareiam com purinas em regiões ricas em GC', 'Porque o DNA rico em GC não possui sulco maior'],
    hint: 'Relacione o número de pontes de hidrogênio entre G≡C versus A=T e a estabilidade térmica da dupla-hélice.',
    exp: 'Cada par G≡C contribui com 3 pontes H e empilhamento π–π energeticamente mais estável, elevando a Tm.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Durante o splicing canônico de pré-RNAm eucariótico, qual grupo químico realiza o primeiro ataque nucleofílico no sítio doador 5\' (GU)?',
    correct: 'A hidroxila 2\'-OH da adenina do ponto de ramificação (branchpoint), formando o intermediário em laço Lariat (ligação 2\'-5\')',
    distractors: ['A hidroxila 3\'-OH livre do Cap m⁷G', 'A polimerase Poli-A no sítio aceptor 3\' (AG)', 'A subunidade menor 40S do ribossomo'],
    hint: 'Lembre-se do papel da adenina interna do íntron (A) na formação do laço Lariat.',
    exp: 'O spliceossomo catalisa duas transesterificações: primeiro 2\'-OH da adenina (branchpoint) ataca o 5\'-GU formando o Lariat; depois 3\'-OH do Éxon 1 liga-se ao Éxon 2.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Na anemia falciforme (HbS), uma troca de apenas 1 base no DNA altera 1 aminoácido da hemoglobina (Glu → Val). Esse tipo de mutação é chamado de:',
    correct: 'Mutação missense (troca de sentido)',
    distractors: ['Mutação silenciosa (sem mudança de aminoácido)', 'Deleção de um cromossomo inteiro', 'Duplicação de íntron'],
    hint: 'Observe se a substituição de 1 base troca o aminoácido por outro diferente, preserva o mesmo ou interrompe a cadeia.',
    exp: 'A troca GAG (Glu) → GUG (Val) substitui um aminoácido polar por um apolar, caracterizando mutação missense.'
  },
  {
    cat: 'crispr', diff: 'facil',
    q: 'No sistema CRISPR-Cas9, qual é a função principal do RNA guia (sgRNA)?',
    correct: 'Levar a enzima Cas9 até o trecho exato do DNA-alvo por pareamento complementar de bases',
    distractors: ['Substituir o DNA por proteína dentro do núcleo', 'Impedir qualquer corte no DNA', 'Produzir hemoglobina diretamente'],
    hint: 'Pense no nome "RNA guia": ele funciona como o endereço GPS que orienta a tesoura molecular.',
    exp: 'Os ~20 nucleotídeos do sgRNA pareiam com a sequência-alvo no DNA adjacente ao PAM, posicionando a Cas9 com precisão.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Na fibrose cística (variante CFTR ΔF508), a deleção de exatamente 3 nucleotídeos remove 1 aminoácido (Fenilalanina) sem deslocar os códons seguintes. Essa alteração é:',
    correct: 'Uma deleção in-frame (mantém o quadro de leitura dos códons seguintes)',
    distractors: ['Uma mutação frameshift que muda todos os aminoácidos seguintes', 'Uma mutação silenciosa sem efeito na proteína', 'Uma translocação entre dois cromossomos'],
    hint: 'Como cada códon tem 3 bases, perder um múltiplo de 3 preserva a leitura dos códons posteriores.',
    exp: 'A perda de 3 nt (c.1521_1523delCTT) remove Phe508 mantendo o quadro de leitura, mas impede o dobramento correto do canal CFTR no RE.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Por que as DNA e RNA polimerases sintetizam ácidos nucleicos exclusivamente no sentido 5\'→3\'?',
    correct: 'Porque a hidroxila 3\'-OH livre ataca o fosfato α do NTP/dNTP entrante, fornecendo energia pela clivagem de pirofosfato (PPi) e permitindo revisão 3\'→5\'',
    distractors: ['Porque o carbono 5\' não possui grupo fosfato no nucleotídeo livre', 'Porque as bases purínicas impedem ligação no sentido 3\'→5\'', 'Porque a helicase só abre o DNA a partir do telômero'],
    hint: 'Pense em qual extremidade da cadeia nascente fornece o nucleófilo (3\'-OH) e o que acontece com o trifosfato se uma base errada for removida.',
    exp: 'A polimerização 5\'→3\' mantém o grupo trifosfato no nucleotídeo entrante, viabilizando a atividade exonuclease 3\'→5\' sem interromper a síntese.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Como o splicing alternativo (como o salto de éxon / exon skipping) expande a diversidade proteica de um único gene eucariótico?',
    correct: 'Combinando diferentes éxons do mesmo pré-RNAm para gerar isoformas proteicas distintas com domínios funcionais específicos por tecido',
    distractors: ['Alterando a sequência de nucleotídeos do DNA genômico no núcleo', 'Mantendo todos os íntrons no RNAm maduro para aumentar a proteína', 'Traduzindo o mesmo códon em aminoácidos aleatórios no ribossomo'],
    hint: 'Compare quais blocos (éxons) permanecem no RNAm maduro em tecidos diferentes.',
    exp: 'Fatores reguladores (proteínas SR e hnRNPs) modulam o reconhecimento de sítios de splicing, produzindo múltiplas isoformas a partir de um único gene.'
  }
];
