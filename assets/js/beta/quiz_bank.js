/**
 * assets/js/beta/quiz_bank.js
 * Banco completo de questões estáticas (revisadas cientificamente do clássico + Beta)
 * e geradores dinâmicos multi-categoria para o Modo Desafio (Avaliação).
 */

import { CODONS, generateRandomCodingDna } from './bio.js';
import { computePunnett } from './labs.js';
import { PEDIGREE_PATTERNS, renderPedigreeSvg, KARYOTYPE_CONDITIONS, DENVER_GROUPS } from './labs_extra.js';
import { renderKaryotypePreviewPairs } from './visuals_labs.js';

export const STATIC_QUIZ_BANK = [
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
    distractors: ['RNA mensageiro (mRNA)', 'RNA ribossômico (rRNA)', 'DNA complementar (cDNA)'],
    hint: 'Observe o pareamento antiparalelo códon–anticódon nos sítios E, P e A do ribossomo.',
    exp: 'O tRNA carrega um aminoácido específico na extremidade 3\' e pareia seu anticódon ao códon do mRNA.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O RNA ribossômico (rRNA) tem qual função principal na síntese proteica?',
    correct: 'Compor a estrutura do ribossomo e catalisar a formação de ligações peptídicas',
    distractors: ['Transportar aminoácidos até o sítio ativo', 'Ser o molde para a síntese da proteína', 'Sinalizar o início da transcrição'],
    hint: 'Lembre qual trinca inicia a tradução e qual aminoácido ela codifica.',
    exp: 'O ribossomo é uma ribozima: o rRNA da subunidade maior catalisa a ligação peptídica.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Em eucariotos, a transcrição de um gene codificante de proteína produz diretamente qual molécula?',
    correct: 'RNA pré-mensageiro (pré-mRNA)',
    distractors: ['Proteína', 'DNA dupla-fita', 'tRNA maduro'],
    hint: 'Observe o pareamento antiparalelo códon–anticódon nos sítios E, P e A do ribossomo.',
    exp: 'Nos eucariotos, o transcrito primário é o pré-mRNA, que passa por cap 5\', cauda poli-A e splicing antes da tradução.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que são íntrons?',
    correct: 'Sequências não codificantes do pré-mRNA removidas durante o processamento',
    distractors: ['Sequências codificantes que permanecem no mRNA maduro', 'Regiões promotoras que controlam a replicação', 'Porções do tRNA que reconhecem o códon'],
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'Íntrons são excisados pelo spliceossomo; apenas os éxons permanecem no RNAm maduro.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é splicing do RNA?',
    correct: 'Remoção dos íntrons e junção dos éxons para formar o mRNA maduro',
    distractors: ['Adição do cap 5\' ao mRNA', 'Exportação do mRNA do núcleo para o citoplasma', 'Síntese da cauda poli-A no mRNA'],
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'O splicing une os éxons codificantes; no splicing alternativo, diferentes combinações geram isoformas distintas.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Qual das modificações abaixo ocorre tipicamente no pré-mRNA de eucariotos, mas NÃO em procariotos?',
    correct: 'Remoção de íntrons por splicing spliceossomal',
    distractors: ['Início da tradução em códon AUG', 'Uso de códons de parada (UAA, UAG, UGA)', 'Transcrição pela RNA polimerase'],
    hint: 'Lembre qual trinca inicia a tradução e qual aminoácido ela codifica.',
    exp: 'Bactérias raramente possuem íntrons spliceossomais e traduzem o mRNA simultaneamente à transcrição.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é um anticódon?',
    correct: 'Sequência de 3 nucleotídeos no tRNA complementar a um códon do mRNA',
    distractors: ['Sequência de 3 nucleotídeos no mRNA que codifica um aminoácido', 'Região do ribossomo que catalisa a ligação peptídica', 'Sequência do DNA molde lida pela DNA ligase'],
    hint: 'Revise a função específica de cada enzima na forquilha de replicação e a síntese obrigatória 5\'→3\'.',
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
    distractors: ['Elongação — adição sucessiva de aminoácidos', 'Iniciação — montagem do complexo ribossômico no mRNA', 'Ativação — ligação do aminoácido ao tRNA'],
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
    distractors: ['Sinalizar o fim da cadeia polipeptídica', 'Codificar leucina como iniciador universal', 'Indicar o local de splicing no pré-mRNA'],
    hint: 'Lembre qual trinca inicia a tradução e qual aminoácido ela codifica.',
    exp: 'AUG define o quadro de leitura inicial e insere metionina (fMet em procariotos).'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual aminoácido é tipicamente incorporado na iniciação da tradução (códon AUG) em eucariotos?',
    correct: 'Metionina (Met / M)',
    distractors: ['Alanina (Ala / A)', 'Lisina (Lys / K)', 'Valina (Val / V)'],
    hint: 'Lembre qual trinca inicia a tradução e qual aminoácido ela codifica.',
    exp: 'Embora possa ser removida posteriormente por processamento pós-traducional, a síntese começa com Met.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'O que ocorre quando o ribossomo encontra um códon de parada (UAA, UAG ou UGA)?',
    correct: 'Fatores de liberação se ligam ao sítio A e encerram a tradução, liberando o polipeptídeo',
    distractors: ['O ribossomo reinicia automaticamente no próximo AUG', 'Um tRNA especial adiciona um 21º aminoácido de término', 'O mRNA é imediatamente hidrolisado em nucleotídeos'],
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
    distractors: ['Todos os organismos possuem exatamente o mesmo genoma', 'Apenas organismos eucarióticos compartilham o código genético', 'O número de cromossomos é igual em todos os seres vivos'],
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
    distractors: ['Uma substituição de base que mantém o mesmo aminoácido', 'Uma inserção que desloca o quadro de leitura', 'Uma substituição que gera um códon de parada prematuro'],
    hint: 'Identifique os três códons de parada (UAA, UAG, UGA) e seu efeito sobre o comprimento do polipeptídeo.',
    exp: 'Exemplo clássico: na anemia falciforme (HbS), GAG (Glu) muda para GUG (Val).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é uma mutação nonsense (sem sentido)?',
    correct: 'Uma mutação que converte um códon de aminoácido em um códon de parada prematuro',
    distractors: ['Uma mutação que troca um aminoácido mantendo o tamanho da proteína', 'Uma deleção de 3 bases sem alterar o quadro de leitura', 'Uma inserção de bases em região não codificante'],
    hint: 'Identifique os três códons de parada (UAA, UAG, UGA) e seu efeito sobre o comprimento do polipeptídeo.',
    exp: 'Origina proteínas truncadas, geralmente não funcionais (como em formas de beta-talassemia).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Por que uma mutação sinônima (silenciosa) não altera a sequência de aminoácidos?',
    correct: 'Porque o novo códon especifica o mesmo aminoácido devido à degeneração do código genético',
    distractors: ['Porque ocorre obrigatoriamente dentro de um íntron', 'Porque a proteína corrige erros após a tradução', 'Porque acontece fora do quadro de leitura'],
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'Alterações na 3ª base do códon (posição wobble) frequentemente preservam o mesmo aminoácido.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual tipo de mutação altera o agrupamento de todas as trincas subsequentes a partir do ponto da mutação?',
    correct: 'Frameshift (deslocamento do quadro de leitura)',
    distractors: ['Missense pontual', 'Silenciosa (sinônima)', 'Substituição conservativa'],
    hint: 'Observe o efeito de inserir ou deletar um número de bases que não seja múltiplo de 3 na leitura em trincas.',
    exp: 'Inserções ou deleções cujo número de nucleotídeos não é múltiplo de 3 deslocam todo o quadro de leitura.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Uma deleção de 2 nucleotídeos dentro de um éxon codificante provoca qual efeito?',
    correct: 'Deslocamento do quadro de leitura (frameshift), alterando os aminoácidos seguintes',
    distractors: ['Remoção de um único aminoácido preservando o resto da proteína', 'Apenas alongamento da cauda poli-A', 'Nenhum efeito, pois pares de bases se compensam'],
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'Como 2 não é múltiplo de 3, todas as trincas a jusante são relidas em fase incorreta.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Uma inserção de 3 nucleotídeos em fase (in-frame) numa região codificante geralmente resulta em:',
    correct: 'Adição de um aminoácido extra sem deslocar o quadro de leitura',
    distractors: ['Deslocamento de quadro em toda a proteína seguinte', 'Eliminação obrigatória de um aminoácido anterior', 'Remoção de todos os íntrons adjacentes'],
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'Múltiplos de 3 adicionam ou removem códons inteiros sem deslocar os códons seguintes.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Na anemia falciforme, que tipo de mutação ocorre no gene da β-globina (HBB)?',
    correct: 'Missense — troca ácido glutâmico por valina na posição 6 da cadeia madura',
    distractors: ['Frameshift — deleção de uma base desloca o quadro', 'Nonsense — gera parada prematura no códon 6', 'Silenciosa — mantém exatamente a mesma proteína'],
    hint: 'Identifique os três códons de parada (UAA, UAG, UGA) e seu efeito sobre o comprimento do polipeptídeo.',
    exp: 'A transversão c.20A>T no DNA (A>U no mRNA: GAG → GUG) substitui um resíduo hidrofílico por um hidrofóbico.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Por que a anemia falciforme causa a deformação das hemácias em foice?',
    correct: 'A valina hidrofóbica exposta permite polimerização das moléculas de HbS quando desoxigenadas',
    distractors: ['A proteína mutada impede a entrada de glicose na hemácia', 'A mutação destrói o grupo heme impedindo ligação do ferro', 'A cadeia β é totalmente degradada no núcleo'],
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
    distractors: ['Deleção de um braço cromossômico inteiro', 'Duplicação completa do genoma diploide', 'Inversão fixa em 100% da espécie'],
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
    hint: 'Diferencie as etapas de maturação do pré-RNAm eucariótico (Cap 5\', remoção de íntrons e cauda Poli-A).',
    exp: 'Inclui genes codificantes de proteínas e genes para RNAs funcionais (tRNA, rRNA, snRNA, miRNA).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Um códon UAG surgiu no meio do éxon 2 do gene HBB. Qual é o tipo de mutação?',
    correct: 'Nonsense (Parada Prematura)',
    distractors: ['Silenciosa', 'Missense', 'Stoploss'],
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
    distractors: ['Possui dois alelos idênticos (ex.: AA ou aa)', 'Possui apenas um cromossomo autossômico', 'Não expressa nenhum RNAm'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Na heterozigose, um homólogo carrega um alelo (ex.: A) e o outro carrega outro alelo (a).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'A Primeira Lei de Mendel (Lei da Segregação) estabelece que:',
    correct: 'Os dois alelos de um gene se separam na formação dos gametas, recebendo cada gameta apenas um alelo',
    distractors: ['Genes de cromossomos distintos são sempre herdados juntos', 'O alelo dominante destrói o recessivo durante a fecundação', 'Cada gameta diploide recebe ambos os alelos'],
    hint: 'Dica: LbCas12a usa PAM 5\'-TTTV-3\' e corte escalonado (5\'-overhang); Editores de Base (CBE C→T / ABE A→G) atuam na janela 4–8 sem DSB.',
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
    distractors: ['Os dois alelos se expressam simultaneamente com produtos distintos', 'Um alelo mascara completamente o outro no heterozigoto', 'O alelo ocorre exclusivamente no cromossomo Y'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Exemplo: flores vermelhas (RR) × brancas (rr) produzindo flores rosas (Rr).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que caracteriza a codominância?',
    correct: 'Ambos os alelos do heterozigoto se expressam plenamente e de forma simultânea',
    distractors: ['O heterozigoto tem aparência diluída intermediária', 'O alelo recessivo impede a transcrição do dominante', 'O fenótipo só aparece no sexo masculino'],
    hint: 'Dica: Iᴬ e Iᴮ são codominantes entre si (geram tipo AB em IᴬIᴮ) e ambos dominam sobre o alelo recessivo i (tipo O = ii).',
    exp: 'No sangue AB (IᴬIᴮ), tanto o antígeno A quanto o antígeno B estão presentes na superfície das hemácias.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'O sistema sanguíneo ABO reúne quais fenômenos genéticos?',
    correct: 'Alelos múltiplos (Iᴬ, Iᴮ, i) com codominância entre Iᴬ e Iᴮ, e recessividade de i',
    distractors: ['Dominância incompleta simples entre apenas 2 alelos', 'Herança ligada ao cromossomo X', 'Herança mitocondrial materna'],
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
    distractors: ['Ele nunca pode ser herdado pelos filhos', 'Manifesta-se mesmo quando há apenas uma cópia em heterozigose', 'Localiza-se obrigatoriamente no cromossomo Y'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Na presença de um alelo dominante funcional, o alelo recessivo é mascarado no fenótipo.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que caracteriza a herança poligênica (quantitativa)?',
    correct: 'Múltiplos genes contribuem aditivamente para o caráter, gerando variação contínua',
    distractors: ['Um único gene controla múltiplos órgãos isoladamente', 'Um gene apresenta apenas fenótipos binários', 'O caráter independe completamente do DNA'],
    hint: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    exp: 'Distribuições contínuas (em sino) são típicas de caracteres poligênicos modulados pelo ambiente.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que são genes ligados (linkage)?',
    correct: 'Genes próximos no mesmo cromossomo que tendem a segregar juntos, desviando da 2ª Lei de Mendel',
    distractors: ['Genes em cromossomos diferentes que produzem a mesma enzima', 'Alelos idênticos em cromossomos não-homólogos', 'Genes que só se expressam na puberdade'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Só se separam quando ocorre permutação (crossing-over) entre seus lócus na meiose I.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'O que é epistasia?',
    correct: 'Interação gênica em que alelos de um lócus mascaram ou modificam a expressão de outro gene não-alelo',
    distractors: ['Codominância entre dois alelos do mesmo lócus', 'Silenciamento por códon de parada no mesmo gene', 'Troca de cromátides irmãs na mitose'],
    hint: 'Identifique os três códons de parada (UAA, UAG, UGA) e seu efeito sobre o comprimento do polipeptídeo.',
    exp: 'Diferente da dominância (intra-lócus), a epistasia ocorre entre genes distintos na mesma via bioquímica.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'Qual o genótipo de um indivíduo homozigoto dominante para um gene com alelos R e r?',
    correct: 'RR',
    distractors: ['Rr', 'rr', 'r'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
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
    distractors: ['Não há diferença — são sinônimos históricos', 'Epistasia só ocorre em bactérias e dominância em plantas', 'Dominância exige dois genes e epistasia apenas um alelo'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Exemplo: A/a é dominância; aa mascarar B/b é epistasia recessiva.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Na epistasia recessiva (9:3:4), quando o lócus epistático (A/a) mascara o segundo gene (B/b)?',
    correct: 'Quando o indivíduo é homozigoto recessivo (aa), independentemente de ter B_ ou bb',
    distractors: ['Quando tem pelo menos um alelo A dominante', 'Apenas quando é duplo heterozigoto AaBb', 'Somente em cromossomos sexuais'],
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
    distractors: ['Epistasia dominante simples', 'Codominância de dois genes independentes', 'Herança poligênica aditiva'],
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
    distractors: ['Iᴬ domina Iᴮ, que domina i', 'Todos os 3 alelos são recessivos', 'O alelo i domina Iᴬ e Iᴮ'],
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
    q: 'Quantos genótipos ABO distintos determinam o fenótipo Tipo O?',
    correct: 'Apenas 1 genótipo (ii)',
    distractors: ['2 genótipos diferentes', '3 genótipos possíveis', '4 genótipos possíveis'],
    hint: 'Analise as proporções fenotípicas esperadas nos gametas e no cruzamento descrito.',
    exp: 'Ausência de antígenos A e B nas hemácias exige duas cópias do alelo nulo i.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Um casal com sangue A (Iᴬi) e B (Iᴮi) pode gerar filhos de quais tipos sanguíneos?',
    correct: 'Todos os 4 tipos: A, B, AB ou O',
    distractors: ['Apenas A ou B', 'Somente AB', 'Apenas AB ou O'],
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
    distractors: ['A taxa de mutação espontânea de vírus de RNA', 'A razão sexual fixa em mamíferos', 'O número máximo de genes de um cromossomo'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Serve como modelo nulo para detectar se seleção, deriva, fluxo gênico ou mutação estão atuando.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'Na equação de Hardy-Weinberg (p² + 2pq + q² = 1), o que representa q²?',
    correct: 'A frequência esperada de homozigotos recessivos (aa)',
    distractors: ['A frequência de homozigotos dominantes (AA)', 'A frequência de heterozigotos (Aa)', 'A frequência isolada do alelo A'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Se p é a frequência do alelo A e q a do alelo a, p² = AA, 2pq = Aa e q² = aa.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'Na equação de Hardy-Weinberg, o que representa o termo 2pq?',
    correct: 'A frequência esperada de indivíduos heterozigotos (Aa)',
    distractors: ['A frequência de homozigotos recessivos (aa)', 'A soma p + q', 'A taxa de recombinação meiótica'],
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
    distractors: ['População pequena e acasalamento preferencial', 'Fluxo gênico intenso e alta deriva genética', 'Apenas ausência de predadores'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Violando qualquer uma dessas 5 condições, as frequências alélicas ou genotípicas podem se deslocar.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que é deriva genética?',
    correct: 'Flutuação aleatória nas frequências alélicas por amostragem, mais intensa em populações pequenas',
    distractors: ['Adaptação direcionada exclusivamente pela seleção natural', 'Troca de alelos por migração entre continentes', 'Permutação entre homólogos na meiose'],
    hint: 'Use as relações algébricas de equilíbrio populacional (p + q = 1) ou o efeito de Nₑ na deriva genética.',
    exp: 'Em populações pequenas (baixo Nₑ), o acaso pode fixar ou eliminar alelos independentemente do valor adaptativo.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que é o efeito fundador?',
    correct: 'Perda de diversidade genética quando poucos indivíduos isolados fundam uma nova população',
    distractors: ['Aumento súbito de heterozigotos por migração', 'Eliminação de alelos neutros por seleção direcional', 'Surgimento imediato de poliploidia'],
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
    distractors: ['Passagem de mRNA do núcleo para o citosol', 'Perda aleatória de genes por deriva', 'Duplicação gênica em tandem'],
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
    distractors: ['Mantém todas as frequências rigorosamente congeladas', 'Age somente em alelos recessivos letais', 'Cria mutações orientadas à necessidade ambiental'],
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
    distractors: ['Que a população é infinita e está em equilíbrio', 'Que todos os indivíduos são geneticamente idênticos', 'Que é impossível medir p e q'],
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

  // ── HEREDOGRAMAS (12 questões revisadas) ───────────────────────────────────
  {
    cat: 'pedigree', diff: 'facil',
    q: 'Em um heredograma padrão, o que representa um quadrado?',
    correct: 'Um indivíduo do sexo masculino',
    distractors: ['Um indivíduo do sexo feminino', 'Um casamento consanguíneo', 'Um indivíduo falecido'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'Convenção universal: quadrados representam sexo masculino e círculos sexo feminino.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'Em um heredograma padrão, o que representa um círculo?',
    correct: 'Um indivíduo do sexo feminino',
    distractors: ['Um indivíduo do sexo masculino', 'Um indivíduo obrigatoriamente afetado', 'Uma união consanguínea'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'Círculo vazio = mulher não afetada; preenchido = afetada; ponto central = portadora.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'O que indica um símbolo (quadrado ou círculo) totalmente preenchido em um heredograma?',
    correct: 'Um indivíduo afetado pela característica ou condição analisada',
    distractors: ['Um portador heterozigoto assintomático', 'Um indivíduo de sexo indeterminado', 'Um óbito sem manifestação clínica'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'Indivíduos que expressam clinicamente o fenótipo estudado são representados com preenchimento sólido.'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Qual achado sugere fortemente herança autossômica recessiva (AR)?',
    correct: 'Dois pais não afetados têm filho(a) afetado(a) ("pula" gerações)',
    distractors: ['Todo afetado tem obrigatoriamente um dos pais afetado', 'A condição ocorre exclusivamente em homens', 'Um pai afetado transmite para 100% das filhas sempre'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'Pais heterozigotos assintomáticos (Aa × Aa) podem ter 25% de filhos afetados (aa).'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Qual padrão sugere fortemente herança autossômica dominante (AD)?',
    correct: 'O caráter manifesta-se em todas as gerações (transmissão vertical) afetando ambos os sexos',
    distractors: ['Dois pais sadios geram múltiplos filhos afetados', 'A condição nunca passa de pai para filho homem', 'Apenas mulheres portadoras transmitem o traço'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Com penetrância completa, todo indivíduo afetado tem ao menos um genitor afetado.'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Qual evidência aponta para herança ligada ao X recessiva (XR)?',
    correct: 'Predomínio marcante em homens, ausência de transmissão pai→filho homem e mães portadoras assintomáticas',
    distractors: ['Proporção idêntica entre homens e mulheres afetados em toda geração', 'Pai afetado transmite para 100% dos filhos homens', 'Mulheres afetadas geram apenas filhas afetadas'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'O pai passa o cromossomo Y aos filhos homens, nunca podendo transmitir a eles um traço ligado ao X.'
  },
  {
    cat: 'pedigree', diff: 'dificil',
    q: 'Em herança ligada ao X dominante (XD), o que ocorre com a prole de um pai afetado e mãe normal?',
    correct: '100% das filhas são afetadas e 0% dos filhos homens são afetados',
    distractors: ['100% dos filhos e filhas são afetados', '50% dos filhos homens são afetados e 0% das filhas', 'Todas as filhas são apenas portadoras assintomáticas'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'O pai transmite seu único X afetado a todas as filhas (que manifestam por ser dominante) e o Y aos filhos.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'O que indicam os algarismos romanos (I, II, III...) à esquerda de um heredograma?',
    correct: 'Cada geração sucessiva da família, da mais antiga (I) até a mais recente',
    distractors: ['O número de cromossomos alterados', 'A ordem de gravidade clínica', 'Exclusivamente a presença de gêmeos'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'Facilita localizar qualquer indivíduo pelo par geração-posição (ex.: II-3).'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'O que significa ser um indivíduo "portador" (carrier) em um heredograma?',
    correct: 'Heterozigoto que carrega o alelo recessivo da condição sem manifestar o fenótipo',
    distractors: ['Indivíduo que manifesta forma grave da doença dominante', 'Homozigoto recessivo sintomático', 'Qualquer indivíduo do sexo masculino em herança AD'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'Frequente em pais de afetados por doenças AR e em mulheres heterozigotas para doenças XR.'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Por que casamentos consanguíneos aumentam o risco de doenças autossômicas recessivas raras?',
    correct: 'Parentes compartilham maior probabilidade de carregar o mesmo alelo recessivo raro de um ancestral comum',
    distractors: ['Porque a consanguinidade induz mutações novas imediatas', 'Porque parentes têm sempre o mesmo fator Rh', 'Porque transforma alelos recessivos em dominantes'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Aumento do coeficiente de endocruzamento (F) eleva a chance de homozigose idêntica por descendência.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'Em um heredograma, uma linha horizontal ligando diretamente um quadrado e um círculo representa:',
    correct: 'União / casamento (par reprodutivo)',
    distractors: ['Relação de irmandade', 'Gêmeos monozigóticos', 'Diagnóstico inconclusivo'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Linha dupla horizontal indica união consanguínea; linha simples indica união não consanguínea.'
  },
  {
    cat: 'pedigree', diff: 'dificil',
    q: 'Em uma condição ligada ao X recessiva, todas as filhas de um pai afetado serão, no mínimo:',
    correct: 'Portadoras obrigatórias',
    distractors: ['Sempre afetadas, qualquer que seja a mãe', 'Livres do alelo mutado', 'Portadoras somente se a mãe também for portadora'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'Podem ser afetadas caso a mãe também transmita o alelo recessivo; caso contrário serão portadoras.'
  },

  // ── CARIÓTIPO & CITOGENÉTICA (15 questões revisadas) ───────────────────────
  {
    cat: 'karyotype', diff: 'facil',
    q: 'O que é um cariótipo?',
    correct: 'O conjunto cromossômico de uma célula ordenado por tamanho e posição do centrômero',
    distractors: ['A sequência completa de aminoácidos do proteoma', 'O perfil de expressão de RNAm de um órgão', 'A lista de SNPs em uma população'],
    hint: 'Dica: conte o total de cromossomos (46 = euploide; 47 = trissomia; 45 = monossomia ou translocação robertsoniana) e confira o par sexual.',
    exp: 'Na classificação de Denver, os 22 pares autossômicos são agrupados de A a G mais o par sexual.'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'Quantos cromossomos possui uma célula humana somática euploide normal?',
    correct: '46 (23 pares)',
    distractors: ['44 (22 pares)', '48 (24 pares)', '23 (haploide)'],
    hint: 'Dica: conte o total de cromossomos (46 = euploide; 47 = trissomia; 45 = monossomia ou translocação robertsoniana) e confira o par sexual.',
    exp: 'São 44 autossomos (22 pares) + 2 cromossomos sexuais (XX ou XY).'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'Qual é a notação ISCN para o cariótipo feminino normal?',
    correct: '46, XX',
    distractors: ['46, XY', '47, XX, +21', '45, X'],
    hint: 'Dica: erro na Meiose I afeta 100% dos gametas (dissômicos + nulissômicos); rob(14;21) reduz para 45 cromossomos equilibrados; t(9;22) gera BCR-ABL1.',
    exp: 'Total de cromossomos seguido de vírgula e constituição sexual.'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'Qual é a notação ISCN para o cariótipo masculino normal?',
    correct: '46, XY',
    distractors: ['46, XX', '47, XXY', '45, Y'],
    hint: 'Dica: erro na Meiose I afeta 100% dos gametas (dissômicos + nulissômicos); rob(14;21) reduz para 45 cromossomos equilibrados; t(9;22) gera BCR-ABL1.',
    exp: '46 cromossomos no total com um cromossomo X e um Y.'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'O que é não-disjunção meiótica?',
    correct: 'Falha na separação de homólogos (Meiose I) ou cromátides-irmãs (Meiose II), gerando gametas aneuploides',
    distractors: ['Duplicação normal da fase S', 'Fusão de dois núcleos somáticos', 'Eliminação fisiológica do centrômero'],
    hint: 'Dica: erro na Meiose I afeta 100% dos gametas (dissômicos + nulissômicos); rob(14;21) reduz para 45 cromossomos equilibrados; t(9;22) gera BCR-ABL1.',
    exp: 'Origina gametas dissômicos (n+1) e nulissômicos (n−1).'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'O que é trissomia?',
    correct: 'Presença de 3 cópias de um mesmo cromossomo em vez de 2 (2n + 1)',
    distractors: ['Presença de apenas 1 cópia (2n − 1)', 'Ausência total do par cromossômico', 'Translocação recíproca balanceada'],
    hint: 'Dica: conte o total de cromossomos (46 = euploide; 47 = trissomia; 45 = monossomia ou translocação robertsoniana) e confira o par sexual.',
    exp: 'Exemplos viáveis em humanos incluem +21 (Down), +18 (Edwards), +13 (Patau) e XXY.'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'O que é monossomia?',
    correct: 'Presença de apenas 1 cópia de um cromossomo em vez do par habitual (2n − 1)',
    distractors: ['Presença de 3 cópias (2n + 1)', 'Duplicação de uma banda G no mesmo braço', 'Mutação pontual silenciosa'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Em humanos, a única monossomia completa viável ao nascimento é a Síndrome de Turner (45, X).'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'A Síndrome de Down deve-se tipicamente a qual alteração cromossômica?',
    correct: 'Trissomia do cromossomo 21 (47, XX ou XY, +21)',
    distractors: ['Monossomia do cromossomo X (45, X)', 'Trissomia do cromossomo 18', 'Cariótipo 47, XXY'],
    hint: 'Dica: conte o total de cromossomos (46 = euploide; 47 = trissomia; 45 = monossomia ou translocação robertsoniana) e confira o par sexual.',
    exp: 'O cromossomo 21 pertence ao grupo G (acrocêntrico).'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'Qual cariótipo caracteriza a Síndrome de Turner?',
    correct: '45, X (monossomia do cromossomo X)',
    distractors: ['47, XX, +21', '47, XXY', '47, XY, +13'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Ocorre por perda de um cromossomo sexual (geralmente cromossomo paterno na não-disjunção).'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'Qual alteração cromossômica define a Síndrome de Klinefelter?',
    correct: '47, XXY (cromossomo X extra no sexo masculino)',
    distractors: ['45, X', '47, XY, +21', '47, XY, +18'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Pode resultar de não-disjunção materna (gameta XX) ou paterna na Meiose I (gameta XY).'
  },
  {
    cat: 'karyotype', diff: 'dificil',
    q: 'Qual a diferença nos gametas formados entre não-disjunção na Meiose I e na Meiose II?',
    correct: 'Na Meiose I todos os 4 gametas são anormais (dois n+1 e dois n−1); na Meiose II apenas 2 são anormais (1 n+1, 1 n−1, 2 normais)',
    distractors: ['Na Meiose I nenhum gameta é afetado', 'Não há qualquer diferença na proporção de gametas', 'Apenas a Meiose II gera gametas n+1'],
    hint: 'Dica: erro na Meiose I afeta 100% dos gametas (dissômicos + nulissômicos); rob(14;21) reduz para 45 cromossomos equilibrados; t(9;22) gera BCR-ABL1.',
    exp: 'Na Meiose I o erro afeta toda a célula antes da segunda divisão equacional.'
  },
  {
    cat: 'karyotype', diff: 'dificil',
    q: 'Por que quase todas as aneuploidias autossômicas completas (exceto 13, 18 e 21) são inviáveis ao nascimento?',
    correct: 'O desequilíbrio de dosagem gênica em autossomos grandes com muitos genes essenciais inviabiliza a embriogênese',
    distractors: ['Porque esses cromossomos não se condensam na metáfase', 'Porque o zigoto corrige todas elas após a 1ª clivagem', 'Porque esses cromossomos são eliminados do espermatozoide'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Os cromossomos 13, 18 e 21 estão entre os que carregam menos genes codificantes por par.'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'Em qual fase do ciclo celular os cromossomos são fotografados para montar um cariótipo?',
    correct: 'Metáfase (quando atingem condensação máxima)',
    distractors: ['Interfase (cromatina difusa)', 'Telófase tardia', 'Fase G0 quiescente'],
    hint: 'Dica: conte o total de cromossomos (46 = euploide; 47 = trissomia; 45 = monossomia ou translocação robertsoniana) e confira o par sexual.',
    exp: 'Usa-se colchicina para bloquear o fuso mitótico em metáfase antes do bandamento G.'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'O que diferencia cromossomos autossômicos de cromossomos sexuais?',
    correct: 'Autossomos (pares 1 a 22) são homólogos idênticos em ambos os sexos; os sexuais (X e Y) diferem entre XX e XY',
    distractors: ['Autossomos só existem em gametas', 'Cromossomos sexuais não carregam genes funcionais', 'Autossomos não possuem centrômero'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'O par 23 determina o sexo cromossômico, enquanto o cromossomo X também carrega centenas de genes somáticos.'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'O que é aneuploidia?',
    correct: 'Alteração no número cromossômico com ganho ou perda de um ou poucos cromossomos (não múltiplo exato de n)',
    distractors: ['Multiplicação de todo o conjunto haploide (como triploidia 3n)', 'Mutação pontual silenciosa', 'Deleção de um único nucleotídeo no DNA'],
    hint: 'Dica: baixo Nₑ acelera fixação/perda aleatória; sob seleção direcional, o Efeito Bulmer reduz temporariamente h² por desequilíbrio gamético negativo.',
    exp: 'Diferencia-se de euploidias (poliploidias 3n, 4n), nas quais todo o genoma haploide é multiplicado.'
  },
  // ── CRISPR & BIOTECNOLOGIA (6 questões) ───────────────────────────────────
  {
    cat: 'crispr', diff: 'facil',
    q: 'No sistema CRISPR-SpCas9, qual é a função obrigatória da sequência PAM (5\'-NGG-3\') no DNA-alvo?',
    correct: 'Servir de sinal de reconhecimento inicial para a Cas9 ancorar e abrir o DNA antes da clivagem',
    distractors: ['Atuar como códon de parada para interromper a tradução da Cas9', 'Ligar os fragmentos de Okazaki após a edição', 'Remover íntrons do RNA guia (sgRNA) no núcleo'],
    hint: 'Sem o motivo PAM adjacente ao protoespaçador, a Cas9 nem sequer desenrola a dupla-hélice local.',
    exp: 'A SpCas9 reconhece 5\'-NGG-3\' na fita não-alvo; só então pareia o gRNA (R-loop) e cliva 3 pb a montante do PAM.'
  },
  {
    cat: 'crispr', diff: 'medio',
    q: 'Qual a principal diferença entre as vias de reparo NHEJ e HDR após uma quebra de dupla fita (DSB) induzida por CRISPR-Cas9?',
    correct: 'NHEJ une as pontas diretamente gerando indels (ideal para knockout); HDR usa um molde doador para edição precisa',
    distractors: ['NHEJ substitui exatamente 1 nucleotídeo sem erros; HDR sempre deleta o cromossomo inteiro', 'NHEJ ocorre apenas em bactérias; HDR ocorre apenas em vírus de RNA', 'Ambas produzem exclusivamente mutações silenciosas sem alterar proteínas'],
    hint: 'Pense em qual via precisa de um DNA doador (template) fornecido pelo pesquisador.',
    exp: 'NHEJ (Non-Homologous End Joining) é rápida e propensa a indels/frameshift; HDR (Homology-Directed Repair) copia a sequência exata do molde doador.'
  },
  {
    cat: 'crispr', diff: 'dificil',
    q: 'Em comparação com a SpCas9, qual característica distingue a nuclease LbCas12a (Cpf1)?',
    correct: 'Reconhece PAM rico em T (5\'-TTTV-3\') na extremidade 5\' do protoespaçador e gera corte escalonado (5\'-overhang)',
    distractors: ['Reconhece apenas 5\'-NGG-3\' e gera exclusivamente corte cego (blunt end)', 'Não precisa de RNA guia, reconhecendo proteínas diretamente', 'Atua apenas em RNA mensageiro sem clivar DNA'],
    hint: 'Lembre-se do tipo de extremidade coesiva produzida pela Cas12a e da composição de seu PAM.',
    exp: 'A Cas12a usa PAM 5\'-TTTV-3\' a montante (5\') e realiza clivagem escalonada (+18/+23 nt), deixando extremidades coesivas 5\'-overhang.'
  },
  {
    cat: 'crispr', diff: 'dificil',
    q: 'Por que o desenho de um molde doador HDR frequentemente inclui uma mutação silenciosa no sítio PAM (5\'-NGG-3\')?',
    correct: 'Para impedir que a Cas9 reconheça e reclive o DNA já editado, sem alterar o aminoácido codificado',
    distractors: ['Para aumentar a taxa de cortes off-target em outros cromossomos', 'Para transformar o gene editado em um íntron não traduzido', 'Para impedir a ligação da RNA polimerase II ao promotor'],
    hint: 'O que acontece se o complexo Cas9-sgRNA continuar ativo na célula e o PAM continuar intacto após o reparo?',
    exp: 'Se o PAM permanecer intacto após o HDR, a Cas9 pode cortar novamente e induzir indels por NHEJ destruindo a edição desejada.'
  },
  {
    cat: 'crispr', diff: 'medio',
    q: 'Na especificidade do RNA guia (sgRNA) de 20 nt na SpCas9, por que a região Seed (8–10 nt proximais ao PAM) é crítica?',
    correct: 'Incompatibilidades (mismatches) nessa região impedem a formação estável do R-loop e bloqueiam a clivagem',
    distractors: ['É a única parte do sgRNA traduzida em proteína pelo ribossomo', 'É onde ocorre a adição da cauda poli-A do RNA guia', 'Nessa região qualquer erro aumenta a eficiência de corte em 100%'],
    hint: 'O pareamento do R-loop começa justamente colado ao PAM.',
    exp: 'A nucleação do híbrido RNA:DNA inicia na região Seed proximal ao PAM; mismatches ali reduzem drasticamente o risco de clivagem off-target.'
  },
  {
    cat: 'crispr', diff: 'medio',
    q: 'Por que sequências de sgRNA contendo trechos de quatro ou mais timinas consecutivas (TTTT) são penalizadas no design de CRISPR?',
    correct: 'Porque TTTT funciona como sinal de terminação prematura para a RNA Polimerase III (promotor U6)',
    distractors: ['Porque TTTT destrói o domínio HNH da proteína Cas9', 'Porque a uracila não consegue formar pontes de hidrogênio com adenina', 'Porque impede a replicação do plasmídeo em E. coli'],
    hint: 'Lembre-se de qual RNA polimerase transcreve o sgRNA a partir do promotor U6 em células eucarióticas.',
    exp: 'Promotores U6/H1 recrutam RNA Pol III, que encerra a transcrição ao encontrar uma sequência poly-T (TTTT), truncando o sgRNA.'
  },
  // ── ESTILO ENEM CONTEXTUALIZADO (6 questões) ─────────────────────────────
  {
    cat: 'molecular', diff: 'facil', enem: true,
    q: '[ENEM] A produção de insulina humana recombinante em bactérias Escherichia coli só é biologicamente possível graças a qual propriedade do código genético?',
    correct: 'Universalidade — os mesmos códons especificam os mesmos aminoácidos em bactérias e humanos',
    distractors: ['Ambiguidade — um mesmo códon pode codificar vários aminoácidos diferentes', 'Exclusividade eucariótica — apenas bactérias possuem ribossomos 80S', 'Reversibilidade — proteínas bacterianas são convertidas em DNA humano'],
    hint: 'Como uma bactéria consegue "ler" um gene humano e montar exatamente a mesma proteína?',
    exp: 'Por ser praticamente universal, o código genético permite que ribossomos bacterianos traduzam o cDNA humano da insulina corretamente.'
  },
  {
    cat: 'molecular', diff: 'medio', enem: true,
    q: '[ENEM] Na anemia falciforme, uma única substituição (GAG → GUG no RNAm) troca Ácido Glutâmico por Valina na β-globina. Mesmo alterando apenas 1 de 146 aminoácidos, o impacto clínico é severo porque:',
    correct: 'Substitui um aminoácido polar/ácido por um apolar/hidrofóbico na superfície, promovendo polimerização da desoxi-HbS',
    distractors: ['Interrompe imediatamente a tradução no códon 6 por gerar um códon de parada', 'Desloca todo o quadro de leitura (frameshift) dos 140 aminoácidos restantes', 'Impede a transcrição do gene HBB no núcleo celular'],
    hint: 'Compare a polaridade (hidropatia) do Ácido Glutâmico com a da Valina.',
    exp: 'A Valina hidrofóbica cria um ponto de encaixe com bolsos hidrofóbicos de tetrâmeros vizinhos, formando fibras rígidas que deformam a hemácia em foice.'
  },
  {
    cat: 'mendel', diff: 'facil', enem: true,
    q: '[ENEM] Em um banco de sangue, um paciente com fenótipo sanguíneo tipo O precisa de transfusão de concentrado de hemácias. Sabendo que o sistema ABO envolve codominância e alelos múltiplos (Iᴬ, Iᴮ, i), quais genótipos parentais podem gerar um filho tipo O?',
    correct: 'Um casal com fenótipos A (Iᴬi) e B (Iᴮi)',
    distractors: ['Um pai AB (IᴬIᴮ) e uma mãe O (ii), que têm 50% de chance de filho tipo O', 'Dois pais homozigotos dominantes (IᴬIᴬ × IᴮIᴮ)', 'Apenas casais em que ambos os genitores sejam obrigatoriamente tipo O'],
    hint: 'Para nascer ii (tipo O), a criança precisa receber um alelo i do pai E um alelo i da mãe.',
    exp: 'Pais heterozigotos Iᴬi × Iᴮi podem transmitir o alelo i simultaneamente (probabilidade de 25%), originando filho ii (tipo O).'
  },
  {
    cat: 'popgen', diff: 'medio', enem: true,
    q: '[ENEM] O uso indiscriminado de antibióticos em hospitais tem acelerado o surgimento de "superbactérias". À luz da genética de populações, qual mecanismo explica corretamente esse fenômeno?',
    correct: 'Seleção natural direcional: mutantes resistentes pré-existentes sobrevivem ao antibiótico e aumentam sua frequência alélica',
    distractors: ['O antibiótico induz intencionalmente mutações benéficas para que a bactéria se adapte', 'Equilíbrio de Hardy-Weinberg perfeito, mantendo constantes todas as frequências alélicas', 'Ausência total de variabilidade genética nas colônias bacterianas originais'],
    hint: 'As mutações ocorrem ao acaso antes ou depois do contato com o antibiótico?',
    exp: 'A variação surge aleatoriamente (mutação/transferência horizontal); o antibiótico atua como agente seletivo aumentando o fitness relativo dos resistentes.'
  },
  {
    cat: 'karyotype', diff: 'facil', enem: true,
    q: '[ENEM] Em exames de cariótipo fetal pré-natal, o laudo 47, XY, +21 revela uma aneuploidia autossômica compatível com a Síndrome de Down. A causa celular mais frequente dessa condição é:',
    correct: 'Não-disjunção dos cromossomos homólogos (ou cromátides-irmãs) do par 21 durante a meiose parental',
    distractors: ['Quebra de ligações peptídicas durante a tradução no ribossomo', 'Substituição de uma única base nitrogenada no braço curto do cromossomo 5', 'Duplicação completa de todos os 23 pares cromossômicos (tetraploidia 4n)'],
    hint: 'Como um gameta acaba carregando duas cópias do cromossomo 21 (n + 1) em vez de apenas uma?',
    exp: 'A falha na separação cromossômica na Meiose I (mais comum) ou Meiose II gera gameta n + 1, que ao fecundar um gameta n forma zigoto 2n + 1.'
  },
  {
    cat: 'crispr', diff: 'medio', enem: true,
    q: '[ENEM] Em 2023 foi aprovada a primeira terapia gênica baseada em CRISPR-Cas9 para anemia falciforme (Casgevy), que edita células-tronco hematopoéticas do próprio paciente ex vivo para reativar a hemoglobina fetal (HbF). Essa terapia atua por:',
    correct: 'Inativar por NHEJ o enhancer eritroide do gene repressor BCL11A, liberando a transcrição de γ-globina fetal',
    distractors: ['Inserir genes de bactérias fotossintetizantes no núcleo das hemácias maduras', 'Substituir todos os cromossomos do paciente por um cariótipo sintético', 'Inibir permanentemente todos os ribossomos da medula óssea'],
    hint: 'A HbF não tem a cadeia β mutada; desligar o "freio" (repressor BCL11A) volta a produzir hemoglobina fetal funcional.',
    exp: 'O corte direcionado no sítio GATA1 do enhancer de BCL11A reduz esse repressor apenas na linhagem eritroide, reativando HbF (α₂γ₂) funcional.'
  },
  {
    cat: 'molecular', diff: 'dificil', enem: true,
    q: '[ENEM · Biotecnologia] No diagnóstico molecular da anemia falciforme por PCR-RFLP com a enzima DdeI (sítio 5\'-CTNAG-3\'), a troca GAG → GTG (HbS) abole o sítio de corte no éxon 1 de HBB. Ao analisar um gel de eletroforese de um casal heterozigoto (HbAS × HbAS), qual padrão diagnostica uma criança homozigota HbSS?',
    correct: 'Apenas a banda longa não clivada (sem bandas menores de clivagem pela DdeI)',
    distractors: ['Duas bandas curtas idênticas ao padrão homozigoto HbAA normal', 'Três bandas simultâneas (uma não clivada e duas clivadas), idêntico aos pais heterozigotos', 'Ausência total de DNA amplificado na PCR devido à mutação pontual'],
    hint: 'Se ambos os alelos perderam o sítio de reconhecimento da enzima de restrição DdeI, o amplicon permanece inteiro após a digestão.',
    exp: 'Em homozigotos HbSS (sem sítio DdeI nos dois alelos), não há clivagem e observa-se apenas o fragmento íntegro maior, ao contrário do HbAA (2 fragmentos) e do HbAS (3 bandas).'
  },
  {
    cat: 'pedigree', diff: 'dificil', enem: true,
    q: '[ENEM · Genética Clínica] Um casal fenotipicamente normal tem um filho homem afetado por uma doença recessiva ligada ao cromossomo X (XR) rara. Qual é a probabilidade de a próxima gestação resultar em um menino afetado?',
    correct: '25% (50% de chance de nascer menino × 50% de herdar o cromossomo X mutante materno)',
    distractors: ['50% independentemente do sexo biológico fetal', '0%, pois o pai é fenotipicamente normal e não transmite o alelo', '100% entre os filhos homens, pois todas as mães portadoras transmitem o alelo'],
    hint: 'A mãe é obrigatoriamente heterozigota portadora (XᴬXᵃ). Calcule P(menino) × P(receber Xᵃ).',
    exp: 'Sendo a mãe portadora obrigatória (XᴬXᵃ) e o pai XᴬY, 1 em cada 4 gestações (XᵃY) gera menino afetado (25% global; 50% considerando apenas filhos homens).'
  },
  {
    cat: 'crispr', diff: 'dificil', enem: true,
    q: '[ENEM · Engenharia Genética] Para corrigir com precisão uma mutação pontual patogênica via reparo homólogo (HDR) mediado por SpCas9, pesquisadores adicionam ao DNA doador uma mutação sinônima que altera o motivo PAM (5\'-NGG-3\'). Essa estratégia é fundamental porque:',
    correct: 'Impede que o complexo Cas9-sgRNA reclive o alelo já corrigido sem alterar o aminoácido codificado',
    distractors: ['Aumenta o recrutamento da via NHEJ para inserir deleções aleatórias no íntron', 'Converte a proteína Cas9 em transcriptase reversa mitocondrial', 'Substitui o códon de iniciação AUG por UGA para acelerar a tradução'],
    hint: 'Se o alelo corrigido ainda preservar intacto o alvo + PAM, o que a Cas9 ativa continuará fazendo com ele?',
    exp: 'Sem bloquear o reconhecimento da Cas9 após a recombinação homóloga, o alelo reparado sofreria novos cortes (NHEJ/indels); a troca sinônima no PAM protege o produto editado mantendo a proteína normal.'
  },
  {
    cat: 'molecular', diff: 'facil', enem: true,
    q: '[Cap. 2 · Regra de Chargaff] Uma molécula de DNA dupla-hélice apresenta 28% de adenina (A). De acordo com a relação de Chargaff, qual é o percentual esperado de guanina (G)?',
    correct: '22%',
    distractors: ['28%, mantendo proporção 1:1 com adenina', '44%, correspondendo ao complemento direto de A + T', '14%, metade do percentual de adenina'],
    hint: 'Em dupla fita: %A = %T e %G = %C, somando 100% no total.',
    exp: 'Se %A = 28%, então %T = 28% (%A + %T = 56%). Os 44% restantes pertencem igualmente a C e G (%G = %C = 22%).'
  },
  {
    cat: 'molecular', diff: 'facil', enem: true,
    q: '[Cap. 2 · Estrutura do DNA] Por que uma região de DNA rica em pares G≡C possui temperatura de desnaturação (Tm) maior do que uma região rica em pares A=T?',
    correct: 'Porque o pareamento G≡C forma 3 ligações (pontes) de hidrogênio, enquanto A=T forma apenas 2',
    distractors: ['Porque os pares G≡C contêm uracila no lugar de timina', 'Porque a ligação fosfodiéster só existe entre guanina e citosina', 'Porque A e T são ambas pirimidinas de anel simples'],
    hint: 'Compare o número de pontes de hidrogênio entre as bases complementares do DNA.',
    exp: 'Cada par G≡C estabiliza a dupla-hélice com 3 ligações de hidrogênio (além de maior empilhamento π), exigindo maior energia térmica para separar as fitas.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: '[Cap. 2 · Antiparalelismo] Na dupla-hélice de DNA de Watson e Crick, por que o pareamento ocorre sempre entre uma purina (A/G) e uma pirimidina (T/C) em fitas antiparalelas?',
    correct: 'Para manter constante o diâmetro (~2 nm) da dupla-hélice ao longo de toda a molécula',
    distractors: ['Para permitir que ambas as fitas corram no mesmo sentido 5\'→3\'', 'Para que a RNA polimerase sintetize proteínas diretamente sobre o DNA', 'Para eliminar os grupos fosfato da espinha dorsal'],
    hint: 'Purinas possuem 2 anéis aromáticos e pirimidinas possuem 1 anel. O que ocorreria se duas purinas pareassem?',
    exp: 'Parear sempre 1 purina (2 anéis) + 1 pirimidina (1 anel) garante largura uniforme de 3 anéis (~2 nm), evitando distorções estéricas na hélice antiparalela 5\'→3\' / 3\'→5\'.'
  },
  // ── Rodada K: Regulação Gênica, Reparo, Epigenética & NMD (14 questões) ──
  {
    cat: 'regulation', diff: 'facil', enem: true,
    q: '[Operon lac · Jacob & Monod] Em Escherichia coli crescendo em meio rico em glicose e lactose simultaneamente, a expressão de lacZYA permanece baixa até a glicose acabar porque:',
    correct: 'Falta o complexo ativador cAMP-CAP devido à inibição da adenilato ciclase (repressão catabólica)',
    distractors: ['A lactose impede a RNA polimerase de reconhecer qualquer promotor', 'O repressor LacI liga-se irreversivelmente à glicose no operador', 'A proteína cAMP-CAP bloqueia os ribossomos 70S'],
    hint: 'Mesmo com LacI solto pela alolactose, a RNA polimerase precisa do recrutamento de cAMP-CAP.',
    exp: 'Alta glicose mantém AMPc baixo (além de EIIA^Glc inibir LacY); sem cAMP-CAP no sítio CAP, a RNA polimerase bacteriana (RNAP) tem afinidade basal mínima pelo promotor lac.'
  },
  {
    cat: 'regulation', diff: 'medio',
    q: '[Operon lac · Merodiploides] Uma cepa merodiploide F\' lacI⁻ Oᶜ lacZ⁺ / lacI⁺ O⁺ lacZ⁻ é cultivada sem lactose (glicose baixa). O fenótipo esperado de síntese de β-galactosidase (lacZ⁺) será:',
    correct: 'Constitutiva (sempre ligada), porque o operador mutante Oᶜ atua em cis permitindo transcrição do alelo lacZ⁺ adjacente mesmo com LacI⁺ funcional',
    distractors: ['Totalmente reprimida, pois lacI⁺ atua em trans e silencia Oᶜ', 'Inativa por ausência do gene lacY no cromossomo', 'Induzível apenas com glicose alta'],
    hint: 'Operadores (Oᶜ) são elementos regulatórios cis-atuantes; proteínas (LacI) são trans-atuantes.',
    exp: 'Oᶜ não liga o repressor LacI⁺. Como lacZ⁺ está ligado em cis a Oᶜ, a β-galactosidase é expressa constitutivamente.'
  },
  {
    cat: 'regulation', diff: 'dificil',
    q: '[Operon lac · Super-repressor lacIˢ] Em um merodiploide F\' lacIˢ O⁺ lacZ⁺ / lacI⁺ O⁺ lacZ⁻ exposto à lactose, observa-se ausência de β-galactosidase porque:',
    correct: 'A subunidade mutante LacIˢ domina em trans (negativo dominante), prendendo-se a O⁺ sem responder à alolactose',
    distractors: ['O plasmídeo F\' impede a replicação do cromossomo bacteriano', 'A alolactose destrói exclusivamente o RNAm de lacI⁺', 'A mutação lacIˢ converte o promotor lac em terminador trpL'],
    hint: 'O alelo lacIˢ perde afinidade pelo indutor alolactose, mas mantém o domínio de ligação ao DNA.',
    exp: 'Proteínas LacI difundem em trans; portanto, lacIˢ é dominante sobre lacI⁺ e bloqueia o operador O⁺ mesmo na presença de lactose.'
  },
  {
    cat: 'regulation', diff: 'medio',
    q: '[Operon trp · Atenuação] Na escassez intracelular de triptofano, o ribossomo estaciona sobre os dois códons UGG do peptídeo líder trpL (14 aa), favorecendo qual estrutura secundária no RNA nascente?',
    correct: 'Pareamento antiterminador entre os segmentos 2 e 3, impedindo a formação do grampo terminador 3–4',
    distractors: ['Grampo terminador 3–4 seguido de cauda poli-U causando parada da RNA polimerase', 'Ligação covalente do holorepressor TrpR ao ribossomo 70S', 'Excisão do íntron trpL por spliceossomo U1–U6'],
    hint: 'Quando o ribossomo cobre o segmento 1 e parte em UGG-UGG, os segmentos 2 e 3 ficam livres para parear.',
    exp: 'O estacionamento nos códons Trp (UGG-UGG) expõe o segmento 2, que pareia com 3 (antiterminador), permitindo à RNA polimerase transcrever trpEDCBA.'
  },
  {
    cat: 'regulation', diff: 'dificil',
    q: '[Operon trp · Acoplamento Procariótico] Caso uma mutação elimine o códon de iniciação AUG de trpL (impedindo a entrada de qualquer ribossomo), qual será a consequência mesmo em ausência de triptofano?',
    correct: 'Atenuação constitutiva (~1%) com formação dos grampos 1–2 e 3–4 terminador',
    distractors: ['Transcrição máxima de trpEDCBA independente de TrpR', 'Formação permanente do antiterminador 2–3', 'Ativação da via de reparo por excisão de nucleotídeo'],
    hint: 'Sem ribossomo cobrindo o segmento 1, 1 pareia com 2 e deixa 3 livre para parear com 4.',
    exp: 'Sem tradução acoplada de trpL, a RNA polimerase forma as hastes-alça 1–2 e 3–4 (terminador Rho-independente), desligando o operon.'
  },
  {
    cat: 'regulation', diff: 'facil', enem: true,
    q: '[Reparo de DNA · NER] Pacientes com Xeroderma Pigmentoso desenvolvem queimaduras graves e tumores cutâneos precoces após exposição solar devido a defeitos enzimáticos na via NER, que normalmente remove:',
    correct: 'Dímeros de pirimidina (CPD e 6-4PP) e adutos volumosos que distorcem a dupla-hélice de DNA',
    distractors: ['Bases metiladas fisiológicas em ilhas CpG', 'Quebras cromossômicas durante o crossing-over mitocondrial', 'Códons de parada normais na ponta 3\' dos éxons'],
    hint: 'A radiação UVB cria ligações covalentes anômalas entre timinas/citosinas adjacentes na mesma fita.',
    exp: 'O Reparo por Excisão de Nucleotídeo (NER) excisa oligonucleotídeos (~24–32 nt) contendo dímeros induzidos por UV que distorcem a hélice.'
  },
  {
    cat: 'regulation', diff: 'medio',
    q: '[Reparo de DNA · NHEJ vs HR] Por que mutações bialélicas em LIG4 (DNA Ligase IV) causam Imunodeficiência Combinada Grave (SCID radiossensível) e microcefalia?',
    correct: 'Porque LIG4 atua no complexo XRCC4–XLF–LIG4 da via NHEJ, essencial para selar quebras duplas DSB em G0/G1 e na recombinação V(D)J de linfócitos',
    distractors: ['Porque LIG4 substitui os primers de RNA na fita líder em fase S', 'Porque LIG4 corrige bases oxidadas 8-oxoG via glicosilase OGG1', 'Porque LIG4 metila promotores maternos no cromossomo 15'],
    hint: 'A diversificação de imunoglobulinas V(D)J depende da junção de extremidades não homólogas (NHEJ).',
    exp: 'LIG4 pertence exclusivamente à via NHEJ (junto a Ku70/Ku80 e DNA-PKcs); sua perda causa falha no reparo DSB em G1 e parada na maturação linfocitária V(D)J.'
  },
  {
    cat: 'regulation', diff: 'dificil',
    q: '[Oncologia de Precisão · Letalidade Sintética] Por que inibidores de PARP1 (ex.: Olaparibe) eliminam seletivamente células tumorais BRCA1/2⁻/⁻ poupando tecidos somáticos heterozigotos (BRCA⁺/⁻) do paciente?',
    correct: 'PARPi aprisiona PARP1 em SSBs gerando DSBs na replicação; células BRCA⁺/⁻ mantêm Recombinação Homóloga funcional, enquanto o tumor pós-LOH (BRCA⁻/⁻) sofre colapso mitótico',
    distractors: ['Olaparibe só consegue atravessar a membrana de células com cromossomo Filadélfia', 'Tecidos normais utilizam uracila no lugar de timina para evitar quebras', 'Células BRCA⁻/⁻ sofrem ativação compensatória de TELOMERASE TERC'],
    hint: 'Compare a reserva de Recombinação Homóloga (HR) entre células somáticas BRCA⁺/⁻ e o tumor que perdeu o 2º alelo (LOH).',
    exp: 'A perda dos dois braços de reparo (PARP1 inibida + HR ausente em BRCA⁻/⁻) ilustra letalidade sintética; células BRCA⁺/⁻ preservam HR via alelo selvagem.'
  },
  {
    cat: 'regulation', diff: 'facil', enem: true,
    q: '[Epigenética · Cromatina] Como a hiperacetilação de lisinas nas caudas das histonas (por enzimas HAT) altera a expressão gênica sem mudar a sequência de DNA?',
    correct: 'Neutraliza cargas positivas das lisinas, reduzindo a afinidade pelo DNA negativo e abrindo a eucromatina à RNA polimerase',
    distractors: ['Adiciona grupos metil nas citosinas para recrutar MeCP2 e condensar a fibra', 'Substitui nucleotídeos C por T nos promotores TATA', 'Cliva os íntrons GU–AG no núcleo sem spliceossomo'],
    hint: 'O DNA tem esqueleto fosfato negativo e lisinas não acetiladas têm carga positiva.',
    exp: 'Acetiltransferases de histonas (HATs) removem a atração eletrostática forte histona(+)/DNA(−), descompactando a cromatina em eucromatina ativa.'
  },
  {
    cat: 'regulation', diff: 'medio',
    q: '[Imprinting 15q11-q13 · Diagnóstico] Uma criança apresenta ataxia severa, crises epilépticas e sorriso frequente típicos da Síndrome de Angelman, porém o teste MS-MLPA mostra padrão de metilação 50%/50% normal em SNRPN. A hipótese prioritária é:',
    correct: 'Mutação pontual patogênica em UBE3A no alelo materno (~10–15% dos casos de Angelman), detectável apenas por sequenciamento de UBE3A',
    distractors: ['Deleção materna extensa em 15q11-q13 (que mostraria 0% de banda metilada materna)', 'Dissomia uniparental paterna 15q (que mostraria padrão 100% paterno não metilado)', 'Trissomia livre do cromossomo 21'],
    hint: 'Se a cópia materna está fisicamente presente e com imprinting correto em SNRPN, o defeito pode estar restrito à sequência codificante de UBE3A.',
    exp: 'Deleção materna e UPD paterna alteram o MS-MLPA em SNRPN; variantes LOF pontuais em UBE3A materno preservam metilação normal e exigem sequenciamento.'
  },
  {
    cat: 'regulation', diff: 'medio',
    q: '[Inativação do X · Corpúsculo de Barr] Em indivíduos 46,XX, o lncRNA XIST recobre em cis um dos cromossomos X promovendo silenciamento via PRC2 (H3K27me3). Sobre os genes desse X inativo (Xi):',
    correct: 'Cerca de 15–20% escapam da inativação, incluindo regiões pseudoautossômicas PAR1/PAR2 e genes dispersos no braço curto (Xp)',
    distractors: ['100% dos genes de Xi são silenciados irreversivelmente, inclusive PAR1', 'XIST é traduzido em proteína citosólica ligada aos ribossomos 80S', 'Homens 46,XY exibem 1 corpúsculo de Barr em leucócitos normais'],
    hint: 'Os genes que escapam explicam por que 45,X (Turner) e 47,XXY (Klinefelter) apresentam fenótipo clínico distinto de 46,XX/XY.',
    exp: 'Genes em PAR1/PAR2 possuem homólogos no cromossomo Y e diversos genes de Xp escapam ao silenciamento mediado por XIST.'
  },
  {
    cat: 'regulation', diff: 'medio',
    q: '[NMD · Regra dos 50–55 nt] Uma mutação nonsense surge no penúltimo éxon, apenas 35 nucleotídeos à montante da última junção éxon-éxon (EJC). Segundo Nagy & Maquat, o transcrito tende a:',
    correct: 'Escapar do NMD com deslocamento da última EJC pelo ribossomo',
    distractors: ['Sofrer degradação total acelerada por excesso de EJCs na ponta 3\'', 'Ser convertido em DNA complementar pela telomerase', 'Perder o Cap 5\' antes de deixar o núcleo'],
    hint: 'Compare a distância de 35 nt com o limiar canônico de 50–55 nt à montante da última junção.',
    exp: 'Como a EJC reside ~20–24 nt acima da junção e o ribossomo cobre ~15–25 nt adiante, PTCs a <50 nt deslocam a última EJC e escapam do NMD, produzindo proteína truncada.'
  },
  {
    cat: 'regulation', diff: 'dificil',
    q: '[NMD · Exceções Canônicas] Em qual situação um códon de parada prematuro (PTC) localizado já dentro do último éxon codificante ainda consegue disparar decaimento mediado por NMD?',
    correct: 'Quando há um íntron na região 3\'-UTR localizado a mais de 50–55 nt a jusante do STOP, depositando uma EJC pós-terminação',
    distractors: ['Quando o PTC situa-se nos primeiros 50 nt após o códon AUG inicial (start-proximal)', 'Quando a cauda poli-A interage normalmente com PABP1 sem EJCs a jusante', 'Em bactérias que acoplam RNA Pol e ribossomo 70S'],
    hint: 'O disparo de NMD depende de existir uma EJC residual >50–55 nt após o STOP — mesmo que fora da CDS.',
    exp: 'Íntrons funcionais na 3\'-UTR deixam EJCs além do último códon de parada da CDS, recrutando UPF1 mesmo quando o PTC está no último éxon codificante.'
  },
  {
    cat: 'regulation', diff: 'dificil',
    q: '[NMD · Start-Proximal Escape] Variantes nonsense nos primeiros ~100 nt codificantes após o AUG frequentemente produzem menor degradação por NMD do que PTCs no meio do gene porque:',
    correct: 'A proximidade ao complexo Cap/PABPC1–eIF4G e a reiniciação traducional em metioninas a jusante atenuam a ativação de UPF1',
    distractors: ['A RNA polimerase reescreve o códon de parada em tirosina', 'Não existem pontes de hidrogênio nos primeiros 100 nt do DNA', 'Os éxons iniciais são sempre excisados no citoplasma'],
    hint: 'Avalie o papel da arquitetura circular m⁷G–eIF4G–PABPC1 na tradução inicial.',
    exp: 'Estudos pan-genômicos (Lindeboom 2016) mostram escape start-proximal até ~100–150 nt do AUG devido à proximidade física com PABPC1/eIF4G e reiniciação.'
  },
  // ── Rodada K: Genômica Clínica, PGx CPIC, VCF & Mutações Dinâmicas (14 questões) ──
  {
    cat: 'clinical', diff: 'facil', enem: true,
    q: '[Farmacogenética · CYP2D6] Por que a diretriz CPIC recomenda evitar Codeína em pacientes metabolizadores lentos (PM, CYP2D6 *4/*4, Activity Score = 0)?',
    correct: 'A Codeína é um pró-fármaco que depende de CYP2D6 para ser convertida em Morfina ativa, resultando em falha analgésica',
    distractors: ['Metabolizadores lentos convertem Codeína 10× mais rápido em Morfina letal', 'O alelo *4/*4 bloqueia diretamente a absorção gástrica de paracetamol', 'CYP2D6 atua na degradação nuclear de íntrons U12'],
    hint: 'Diferencie ativação metabólica de um pró-fármaco versus depuração/eliminação.',
    exp: 'Em CYP2D6 PM (AS = 0), não há O-desmetilação de codeína em morfina, levando à ineficácia terapêutica (enquanto UM *1/*1×N gera toxicidade).'
  },
  {
    cat: 'clinical', diff: 'medio',
    q: '[Farmacogenética · CPIC 2019 CYP2D6] Pela harmonização CPIC/DPWG (Caudle 2019), o alelo de função reduzida CYP2D6 *10 recebe valor 0,25. Assim, qual é o Activity Score (AS) e fenótipo do diplotipo *1/*10?',
    correct: 'AS = 1,25 → Metabolizador Normal (NM)',
    distractors: ['AS = 0,5 → Metabolizador Lento (PM)', 'AS = 3,0 → Metabolizador Ultrarrápido (UM)', 'AS = 0,0 → Indicação de aumento de dose em 300%'],
    hint: 'Na revisão de 2019, *10 foi recalibrado de 0,5 para 0,25, elevando *1/*10 a 1,25.',
    exp: 'Com *1 = 1,0 e *10 = 0,25, *1/*10 soma AS = 1,25 (Metabolizador Normal na nova régua CPIC ≥1,25).'
  },
  {
    cat: 'clinical', diff: 'dificil',
    q: '[Farmacogenética · DPYD & 5-FU] Paciente oncológico heterozigoto para a variante de função reduzida HapB3 no gene DPYD (diplotipo *1/HapB3, AS = 1,5). Conforme diretriz CPIC para fluoropirimidinas:',
    correct: 'Reduzir a dose inicial de 5-Fluorouracil ou Capecitabina em 50% já a partir de AS = 1,5 pelo risco de toxicidade hematológica/mucosite',
    distractors: ['Manter 100% da dose padrão sem ajuste, pois apenas AS = 0 contraindica ajuste', 'Suspender qualquer antibiótico e dobrar a infusão de 5-FU', 'Substituir por Sinvastatina 80 mg/dia'],
    hint: 'Desde a atualização CPIC (2018+), tanto AS = 1,0 quanto AS = 1,5 exigem redução inicial de 50%.',
    exp: 'DPYD degrada >80% do 5-FU; redução de 25% da atividade total (AS 1,5 em *1/HapB3) já demanda corte de 50% na dose inicial com titulação.'
  },
  {
    cat: 'clinical', diff: 'medio',
    q: '[Farmacogenética · SLCO1B1 & Varfarina] Qual associação correta conecta variante farmacogenética ao efeito farmacocinético ou farmacodinâmico clínico?',
    correct: 'SLCO1B1 c.521T>C reduz captação hepática de sinvastatina via OATP1B1 (↑AUC plasmática e miopatia); VKORC1 −1639G>A aumenta sensibilidade à varfarina',
    distractors: ['SLCO1B1 *5/*5 acelera a eliminação biliar de estatinas exigindo doses triplicadas', 'VKORC1 −1639AA torna o paciente completamente resistente a anticoagulantes orais', 'CYP2C9 *2/*3 elimina a necessidade de monitoramento do RNI'],
    hint: 'OATP1B1 é um transportador de influxo no hepatócito; menor captação eleva níveis musculares da estatina.',
    exp: 'SLCO1B1 deficiente eleva a concentração sanguínea de sinvastatina (~220% em *5/*5), causando miopatia; VKORC1 A reduz expressão do alvo, exigindo menos varfarina.'
  },
  {
    cat: 'clinical', diff: 'facil', enem: true,
    q: '[Mini-NGS & VCF] Em um painel de sequenciamento germinativo germinal constitucional, uma variante heterozigota patogênica real de alta confiança tende a exibir qual Fração Alélica da Variante (VAF)?',
    correct: 'Próxima a 50% (40–60%)',
    distractors: ['Exatamente 1%, igual ao ruído basal de polimerase', 'Sempre 100% mesmo em heterozigotos assintomáticos', '0% com FILTER = PASS e GQ = 99'],
    hint: 'Em indivíduo diploide heterozigoto (0/1), qual proporção esperada das leituras (reads) carrega o alelo ALT?',
    exp: 'Heterozigotos constitucionais apresentam 1 alelo REF e 1 ALT, produzindo VAF média em torno de 0,50 (~45–55% com boa cobertura DP).'
  },
  {
    cat: 'clinical', diff: 'medio',
    q: '[NGS & Qualidade VCF · Strand Bias] Em uma chamada VCF, uma variante exibe VAF = 42%, porém apenas 12× de cobertura (DP), GQ = 11 e viés de fita SOR = 4,8 (todas as leituras ALT só na fita Forward). A conduta analítica é:',
    correct: 'Classificar como provável artefato técnico (LowQual / Strand Bias), exigindo filtragem QC ou confirmação ortogonal',
    distractors: ['Emitir laudo imediato como variante patogênica Classe 5 definitiva', 'Assumir homozigose germinativa pelo valor de SOR > 4', 'Ignorar o filtro DP pois SOR elevado prova ausência de erros'],
    hint: 'Variantes verdadeiras aparecem equilibradamente tanto em leituras Forward (→) quanto Reverse (←), mantendo SOR baixo (≤ 3,5).',
    exp: 'SOR elevado (>3,5) + baixa profundidade (DP < 20×) + GQ baixo indicam forte viés de fita/alinhamento típico de artefatos de sequenciamento.'
  },
  {
    cat: 'clinical', diff: 'dificil',
    q: '[NGS Oncologia · LOH & Pureza Tumoral] Por que o corte isolado de VAF ≥ 40% em arquivo VCF NÃO garante que uma variante tumoral seja germinativa sem analisar tecido normal ou cópias?',
    correct: 'Porque alta pureza tumoral combinada com perda de heterozigosidade (LOH) do alelo selvagem pode elevar uma mutação somática para VAF 50–85%',
    distractors: ['Porque variantes somáticas nunca aparecem em cromossomos autossômicos', 'Porque o formato VCFv4.2 não suporta campos DP ou AD', 'Porque mutações somáticas só ocorrem em RNA mensageiro'],
    hint: 'Imagine um tumor com 80% de células neoplásicas onde o alelo selvagem foi deletado (LOH) e apenas o mutado sobrou.',
    exp: 'Em biópsias tumorais, pureza e número de cópias (LOH/amplificação) alteram fortemente a VAF; pareamento tumor-normal (sangue/saliva) é padrão-ouro.'
  },
  {
    cat: 'clinical', diff: 'medio',
    q: '[Mutações Dinâmicas · Huntington] Na Doença de Huntington (gene HTT, trinca CAG no éxon 1), qual mecanismo molecular melhor descreve o impacto da expansão ≥ 40× CAG?',
    correct: 'Ganho de função tóxico por trato expandido de poliglutamina (polyQ), levando a agregação proteica e perda seletiva de neurônios estriatais',
    distractors: ['Metilação da ilha CpG na 5\'-UTR silenciando totalmente HTT como no X Frágil', 'Sequestro de MBNL1 exclusivamente por RNA intrônico GAA', 'Degradação completa do transcrito por NMD antes da tradução'],
    hint: 'CAG codifica Glutamina (Gln) dentro do quadro aberto de leitura (Éxon 1 de HTT).',
    exp: 'Na Doença de Huntington, a expansão CAG na região codificante produz proteína huntingtina com cauda poliQ tóxica (ganho de função autossômico dominante).'
  },
  {
    cat: 'clinical', diff: 'dificil',
    q: '[Mutações Dinâmicas · Paradoxo de Sherman (FMR1)] Um homem normal transmissor (NTM) carrega pré-mutação de 80 repetições CGG no gene FMR1 (Xq27.3). Sobre suas filhas e sua descendência direta:',
    correct: 'Todas as suas filhas herdam o X com pré-mutação (sem expandir para >200× na espermatogênese), mas podem expandir o alelo para mutação completa nos próprios filhos (netos do NTM)',
    distractors: ['Metade dos filhos homens do NTM herdam o alelo X expandido para >200× CGG', 'A espermatogênese sempre contrai o alelo para ≤ 20× CGG eliminando o risco familiar', 'As filhas do NTM desenvolvem Síndrome do X Frágil grave por transmissão paterna direta'],
    hint: 'A expansão de pré-mutação CGG (>200) ocorre na transmissão materna; homens passam apenas X para filhas.',
    exp: 'No Paradoxo de Sherman, homens transmissores (NTM) passam a pré-mutação estável para 100% das filhas (0% filhos); a expansão para >200× acontece na transmissão materna destas filhas.'
  },
  {
    cat: 'clinical', diff: 'medio',
    q: '[Mutações Dinâmicas · Distrofia Miotônica DM1] Na Distrofia Miotônica Tipo 1 (DMPK, 3\'-UTR CTG ≥50×), qual o mecanismo celular principal das alterações multissistêmicas?',
    correct: 'Toxicidade mediada por RNA: a longa cauda CUG forma grampos nucleares que sequestram fatores de splicing como MBNL1, causando splicing fetal aberrante',
    distractors: ['Inserção de múltiplos códons de triptofano na proteína DMPK traduzida', 'Deleção balanceada recíproca t(9;22) no braço curto do par 19', 'Inibição do complexo cAMP-CAP nos miócitos cardíacos'],
    hint: 'A expansão CTG situa-se na 3\'-UTR (região não traduzida), agindo no nível de RNA.',
    exp: 'Repetições CUG no RNAm de DMPK formam focos ribonucleoproteicos que sequestram MBNL1 e ativam CELF1, desregulando o splicing alternativo em músculo/coração.'
  },
  {
    cat: 'clinical', diff: 'dificil',
    q: '[Mutações Dinâmicas · Ataxia de Friedreich (FXN)] Diferente de HTT e DMPK (autossômicas dominantes), a Ataxia de Friedreich (expansão GAA no íntron 1 de FXN) apresenta herança:',
    correct: 'Autossômica Recessiva por perda de função (triplex DNA/heterocromatina reduz frataxina mitocondrial); exige expansão bialélica (tipicamente 600–1200 GAA)',
    distractors: ['Ligada ao X dominante com letalidade em homens hemizigotos', 'Mitocondrial materna com heteroplasmia de polyQ', 'Dominante com ganho tóxico de poliglutamina no éxon 1'],
    hint: 'Carregadores heterozigotos com 1 alelo GAA expandido (~80–800×) são clinicamente assintomáticos.',
    exp: 'Em FXN, expansões GAA intrônicas silenciam a transcrição da frataxina (AR): 1 alelo expandido gera portador sadio; doença requer expansão bialélica.'
  },
  {
    cat: 'clinical', diff: 'medio',
    q: '[Diagnóstico Clínico · SantaLucia & PCR] Ao desenhar iniciadores (primers) para PCR clínica pelo modelo termodinâmico Nearest-Neighbor (SantaLucia 2004), qual fator iônico eleva significativamente a Tm e riscos como self-hairpin?',
    correct: 'Cátions monovalentes e Mg²⁺ livre (descontado o quelado por dNTPs) estabilizam o duplex, enquanto grampos 3\' estáveis desviam o primer da fita alvo',
    distractors: ['Apenas a soma simples de G+C sem considerar ordem dos dinucleotídeos nem sais', 'A presença exclusiva de uracila no primer de sequenciamento', 'O aumento ilimitado de dNTPs reduz a temperatura por hidrólise de Mg²⁺ sem impacto algum na Tm'],
    hint: 'O modelo Nearest-Neighbor depende de pares adjacentes (ΔH°/ΔS°) além de [Na⁺]/[Mg²⁺] e interações 3\' indesejadas.',
    exp: 'SantaLucia & Hicks (2004) integram entalpia/entropia de vizinhos próximos com correção salina dependente de Mg²⁺ livre (após quelação por dNTPs).'
  },
  {
    cat: 'clinical', diff: 'medio',
    q: '[Classificação ACMG/AMP 2015] Em um painel genético para câncer hereditário, uma variante nula (PVS1) apresenta frequência populacional de 6,5% no gnomAD (BA1) e foi testada funcionalmente em ensaio PS3. Segundo regras ACMG/Tavtigian:',
    correct: 'O critério BA1 (>5% ou >1% sem doença compatível) atua como stand-alone benigno (ou conflito crítico que impede chamar Patogênica sem revisão), reduzindo risco de falso-positivo',
    distractors: ['A soma PVS1 + PS3 anula automaticamente BA1 e classifica como Patogênica', 'BP4 (in silico benigno) sozinho derruba PVS1 + PS3 para Benigna', 'Critérios da mesma família como PM1 + PP3 não podem coexistir'],
    hint: 'Frequência populacional incompatível com doença mendeliana rara (BA1) é o critério mais forte contra patogenicidade.',
    exp: 'Na matriz ACMG/AMP e no sistema Bayesiano de Tavtigian, BA1 é critério autônomo Benigno (−8 a −∞ pts) que trava classificação Patogênica precipitada.'
  },
  {
    cat: 'clinical', diff: 'dificil',
    q: '[Quantificação RT-qPCR · Método Pfaffl vs Livak] Quando um ensaio RT-qPCR apresenta eficiência de amplificação do gene alvo E = 88% e do gene de referência E = 100%, a fórmula matematicamente válida para razão relativa é:',
    correct: 'Método de Pfaffl (2001): (E_alvo^ΔCt_alvo) / (E_ref^ΔCt_ref)',
    distractors: ['Sempre 2⁻ΔΔCt independente da inclinação da curva padrão', 'Multiplicar os Cts brutos sem normalizador endógeno', 'Subtrair 100 de cada Ct para converter eficiência em porcentagem'],
    hint: 'Compare o modelo assumindo duplicação perfeita por ciclo (base 2 = 100%) versus eficiências distintas medidas em curva padrão.',
    exp: 'Pelas diretrizes MIQE, usar 2⁻ΔΔCt com E_alvo ≠ E_ref ≠ 100% introduz viés exponencial severo; o modelo de Pfaffl corrige cada razão pela sua eficiência real.'
  },
  // ── Rodada 5B: Reforço ENEM (6 questões contextualizadas → total >= 22 itens ENEM) ──
  {
    cat: 'molecular', diff: 'facil', enem: true,
    q: '[ENEM · Código Genético Degenerado] Um pesquisador identificou uma troca pontual na terceira posição de um códon (CUU → CUC) em um gene humano, mas a proteína produzida manteve exatamente a mesma sequência de aminoácidos e função. Esse fenômeno decorre de qual propriedade do código genético?',
    correct: 'Degenerescência (redundância), pois múltiplos códons sinônimos especificam o mesmo aminoácido',
    distractors: ['Ambiguidade, pois um único códon pode especificar dois aminoácidos distintos', 'Exclusividade espécie-específica, pois cada organismo usa um alfabeto próprio', 'Sobreposição de leitura, em que cada nucleotídeo pertence a três códons vizinhos'],
    hint: 'Lembre que existem 61 códons codificantes para apenas 20 aminoácidos padrão.',
    exp: 'O código genético é degenerado (redundante), não ambíguo: vários códons (especialmente variando na 3ª base, wobble) codificam o mesmo aminoácido (Leucina).'
  },
  {
    cat: 'molecular', diff: 'medio', enem: true,
    q: '[ENEM · Anemia Falciforme] Na anemia falciforme, a substituição de um único nucleotídeo no gene HBB troca o ácido glutâmico (hidrofílico/ácido) por valina (hidrofóbica/apolar) na superfície da cadeia β-globina. Em condições de baixa oxigenação, essa alteração provoca:',
    correct: 'Polimerização das moléculas de desoxi-hemoglobina em fibras rígidas que deformam a hemácia',
    distractors: ['Interrupção imediata da transcrição do gene HBB ainda no promotor', 'Substituição completa do ferro heme por cálcio na hemoglobina', 'Fusão permanente das duas fitas de DNA impedindo a divisão celular'],
    hint: 'Pense no efeito de expor um aminoácido apolar (hidrofóbico) na superfície externa em meio aquoso.',
    exp: 'A valina exposta cria uma placa hidrofóbica que se encaixa no bolso apolar de outra molécula de desoxi-HbS, formando fibras que falcizam o eritrócito.'
  },
  {
    cat: 'molecular', diff: 'facil', enem: true,
    q: '[ENEM · Vacinas de mRNA] As vacinas de RNA mensageiro contra vírus respiratórios entregam às células humanas a sequência codificante de uma proteína viral de superfície. Após a entrada no citoplasma, qual organela lê esse mRNA para sintetizar a proteína antigênica?',
    correct: 'Ribossomos citoplasmáticos, realizando tradução sem integrar o mRNA ao DNA nuclear',
    distractors: ['Lisossomos, que transcrevem o mRNA diretamente em cromossomos', 'Complexo de Golgi, que converte mRNA em DNA de fita dupla', 'Peroxissomos, que duplicam o mRNA antes de enviá-lo ao núcleo'],
    hint: 'Considere em qual compartimento celular ocorre a tradução de um RNAm já maduro.',
    exp: 'O mRNA vacinal permanece no citoplasma, onde é traduzido pelos ribossomos 80S em proteína antigênica e depois degradado naturalmente, sem alterar o genoma nuclear.'
  },
  {
    cat: 'mendel', diff: 'facil', enem: true,
    q: '[ENEM · Sistema ABO] Um casal em que a mãe possui sangue tipo A heterozigota (Iᴬi) e o pai possui sangue tipo B heterozigoto (Iᴮi) deseja saber quais tipos sanguíneos podem ocorrer em seus filhos. Qual alternativa descreve corretamente as possibilidades?',
    correct: 'Todos os quatro fenótipos do sistema ABO (A, B, AB e O) com igual probabilidade de 25% cada',
    distractors: ['Apenas os tipos A e B, pois o alelo i é eliminado na meiose', 'Somente o tipo AB, devido à codominância obrigatória entre Iᴬ e Iᴮ', 'Apenas os tipos AB e O, com 50% de probabilidade para cada'],
    hint: 'Monte o quadro de Punnett 2×2 combinando os gametas (Iᴬ, i) × (Iᴮ, i).',
    exp: 'O cruzamento Iᴬi × Iᴮi produz 1/4 IᴬIᴮ (AB), 1/4 Iᴬi (A), 1/4 Iᴮi (B) e 1/4 ii (O) — 25% para cada fenótipo.'
  },
  {
    cat: 'pedigree', diff: 'medio', enem: true,
    q: '[ENEM · Análise de Heredograma] Em uma família, dois pais fenotipicamente normais têm uma filha afetada por uma doença metabólica rara. Qual padrão de herança explica diretamente esse achado no heredograma?',
    correct: 'Autossômica recessiva, pois ambos os pais podem ser portadores heterozigotos assintomáticos',
    distractors: ['Autossômica dominante com penetrância completa, que exige ao menos um genitor afetado', 'Ligada ao cromossomo Y (holândrica), transmitida exclusivamente de pai para filho', 'Mitocondrial estrita, já que toda prole de mãe normal também seria afetada'],
    hint: 'Quando a característica "pula" uma geração e afeta uma filha de pais saudáveis, pense em portadores heterozigotos.',
    exp: 'Pais normais (Aa × Aa) gerando filha afetada (aa) é a assinatura clássica da herança autossômica recessiva (e exclui XR se o pai é normal).'
  },
  {
    cat: 'popgen', diff: 'medio', enem: true,
    q: '[ENEM · Seleção Natural e Resistência] O uso inadequado e interrompido de antibióticos em infecções bacterianas favorece o surgimento de linhagens resistentes. Segundo a biologia evolutiva moderna, o papel do antibiótico nesse processo é:',
    correct: 'Atuar como agente seletivo que elimina bactérias sensíveis e permite a proliferação de mutantes resistentes preexistentes',
    distractors: ['Induzir mutações direcionadas sob demanda para que todas as bactérias se adaptem', 'Transformar ribossomos bacterianos em núcleos eucarióticos protegidos', 'Impedir a replicação do DNA apenas nas bactérias já resistentes'],
    hint: 'Na síntese evolutiva moderna, a mutação é aleatória e anterior à pressão ambiental.',
    exp: 'Mutações que conferem resistência surgem aleatoriamente na população; o antibiótico seleciona diferencialmente os indivíduos já resistentes.'
  }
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

/**
 * Gera questão dinâmica rica em qualquer uma das 5 categorias (incluindo visuais SVG).
 */
export function buildDynamicQuizItem(cat = 'all', diff = 'all') {
  const cats = ['molecular', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype', 'regulation', 'clinical'];
  const chosen = (cat === 'all' || cat === 'enem') ? cats[Math.floor(Math.random() * cats.length)] : cat;

  if (chosen === 'regulation' || chosen === 'clinical') {
    const matching = STATIC_QUIZ_BANK.filter(q => q.cat === chosen && (diff === 'all' || (diff === 'em' ? q.diff !== 'dificil' : q.diff === diff)));
    const pool = matching.length ? matching : STATIC_QUIZ_BANK.filter(q => q.cat === chosen);
    if (pool.length) {
      const raw = pool[Math.floor(Math.random() * pool.length)];
      const opts = shuffled([raw.correct, ...raw.distractors]);
      return {
        cat: raw.cat,
        diff: raw.diff,
        isDynamic: true,
        q: raw.q,
        opts,
        ans: opts.indexOf(raw.correct),
        hint: raw.hint || '',
        exp: raw.exp
      };
    }
  }

  if (chosen === 'crispr') {
    const isCas12a = Math.random() < 0.45;
    const opts = isCas12a
      ? shuffled(['5\'-TTTV-3\' com corte escalonado (5\'-overhang)', '5\'-NGG-3\' com corte cego (-3 nt)', '5\'-AUG-3\' na extremidade 3\'', '5\'-UAA-3\' sem necessidade de RNA guia'])
      : shuffled(['5\'-NGG-3\' com corte cego 3 pb a montante do PAM', '5\'-TTTV-3\' com corte escalonado 18 pb após o PAM', '5\'-AAA-3\' exclusivamente em íntrons', 'Não utiliza sequência PAM para reconhecimento']);
    const ansTxt = isCas12a
      ? '5\'-TTTV-3\' com corte escalonado (5\'-overhang)'
      : '5\'-NGG-3\' com corte cego 3 pb a montante do PAM';
    return {
      cat: 'crispr',
      diff: 'medio',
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
        exp: `Na tabela genética, 5'-${codon}-3' codifica ${info.name} (${info.abbr} · ${info.type}).`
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
      diff: 'medio',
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
      diff: 'dificil',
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
      diff: 'medio',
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
    diff: 'medio',
    isDynamic: true,
    q: `Observe os cromossomos afetados e a notação ISCN (${cond.iscn}). A qual condição o cariótipo corresponde?`,
    opts,
    ans: opts.indexOf(cond.name),
    exp: cond.desc,
    visualSpec: { kind: 'karyotype', kKey: kPick },
    renderVisual: buildVisualRendererFromSpec({ kind: 'karyotype', kKey: kPick })
  };
}

export function buildVisualRendererFromSpec(spec) {
  if (!spec || typeof spec !== 'object') return null;
  if (spec.kind === 'dnaDiff' && spec.orig && spec.mut) {
    return (host) => {
      host.textContent = '';
      const box = document.createElement('div');
      box.className = 'crispr-diff-lines mono';
      box.textContent = `Original: 3'-${spec.orig}-5'\nMutada:   3'-${spec.mut}-5'`;
      host.appendChild(box);
    };
  }
  if (spec.kind === 'pedigree' && spec.patKey && PEDIGREE_PATTERNS[spec.patKey]) {
    return (host) => {
      host.textContent = '';
      host.appendChild(renderPedigreeSvg(spec.patKey, { showGenotypes: false, showCarriers: true }));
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
  return null;
}
