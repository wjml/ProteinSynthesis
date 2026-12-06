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
    exp: 'A informação genética flui do DNA (transcrição) para o RNAm e deste (tradução) para a cadeia polipeptídica.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual enzima é responsável por sintetizar o RNAm a partir de um molde de DNA?',
    correct: 'RNA polimerase',
    distractors: ['DNA polimerase', 'Ribonuclease', 'DNA ligase'],
    exp: 'A RNA polimerase lê a fita molde 3\'→5\' e polimeriza ribonucleotídeos no sentido 5\'→3\'.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Durante a tradução, qual molécula transporta os aminoácidos até o ribossomo?',
    correct: 'RNA transportador (tRNA)',
    distractors: ['RNA mensageiro (mRNA)', 'RNA ribossômico (rRNA)', 'DNA complementar (cDNA)'],
    exp: 'O tRNA carrega um aminoácido específico na extremidade 3\' e pareia seu anticódon ao códon do mRNA.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O RNA ribossômico (rRNA) tem qual função principal na síntese proteica?',
    correct: 'Compor a estrutura do ribossomo e catalisar a formação de ligações peptídicas',
    distractors: ['Transportar aminoácidos até o sítio ativo', 'Ser o molde para a síntese da proteína', 'Sinalizar o início da transcrição'],
    exp: 'O ribossomo é uma ribozima: o rRNA da subunidade maior catalisa a ligação peptídica.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Em eucariotos, a transcrição de um gene codificante de proteína produz diretamente qual molécula?',
    correct: 'RNA pré-mensageiro (pré-mRNA)',
    distractors: ['Proteína', 'DNA dupla-fita', 'tRNA maduro'],
    exp: 'Nos eucariotos, o transcrito primário é o pré-mRNA, que passa por cap 5\', cauda poli-A e splicing antes da tradução.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que são íntrons?',
    correct: 'Sequências não codificantes do pré-mRNA removidas durante o processamento',
    distractors: ['Sequências codificantes que permanecem no mRNA maduro', 'Regiões promotoras que controlam a replicação', 'Porções do tRNA que reconhecem o códon'],
    exp: 'Íntrons são excisados pelo spliceossomo; apenas os éxons permanecem no RNAm maduro.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é splicing do RNA?',
    correct: 'Remoção dos íntrons e junção dos éxons para formar o mRNA maduro',
    distractors: ['Adição do cap 5\' ao mRNA', 'Exportação do mRNA do núcleo para o citoplasma', 'Síntese da cauda poli-A no mRNA'],
    exp: 'O splicing une os éxons codificantes; no splicing alternativo, diferentes combinações geram isoformas distintas.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Qual das modificações abaixo ocorre tipicamente no pré-mRNA de eucariotos, mas NÃO em procariotos?',
    correct: 'Remoção de íntrons por splicing spliceossomal',
    distractors: ['Início da tradução em códon AUG', 'Uso de códons de parada (UAA, UAG, UGA)', 'Transcrição pela RNA polimerase'],
    exp: 'Bactérias raramente possuem íntrons spliceossomais e traduzem o mRNA simultaneamente à transcrição.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é um anticódon?',
    correct: 'Sequência de 3 nucleotídeos no tRNA complementar a um códon do mRNA',
    distractors: ['Sequência de 3 nucleotídeos no mRNA que codifica um aminoácido', 'Região do ribossomo que catalisa a ligação peptídica', 'Sequência do DNA molde lida pela DNA ligase'],
    exp: 'O pareamento antiparalelo entre códon (5\'→3\') e anticódon (3\'→5\') garante a fidelidade da tradução.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Em qual local celular ocorre a tradução em células eucarióticas?',
    correct: 'Nos ribossomos (no citosol ou aderidos ao retículo endoplasmático rugoso)',
    distractors: ['No interior do núcleo', 'Exclusivamente dentro da mitocôndria', 'No aparelho de Golgi'],
    exp: 'Após ser exportado do núcleo, o mRNA maduro é traduzido por ribossomos citosólicos ou do RER.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Qual é a fase final da tradução?',
    correct: 'Terminação — o ribossomo encontra um códon de parada e libera a cadeia polipeptídica',
    distractors: ['Elongação — adição sucessiva de aminoácidos', 'Iniciação — montagem do complexo ribossômico no mRNA', 'Ativação — ligação do aminoácido ao tRNA'],
    exp: 'Fatores de liberação reconhecem UAA, UAG ou UGA no sítio A e promovem a hidrólise da ligação peptidil-tRNA.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Quantos nucleotídeos formam um códon?',
    correct: '3',
    distractors: ['2', '4', '1'],
    exp: 'Cada trinca de nucleotídeos (4³ = 64 combinações possíveis) especifica um aminoácido ou sinal de parada.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é uma ligação peptídica?',
    correct: 'Ligação covalente amida entre o grupo carboxila de um aminoácido e o grupo amino do seguinte',
    distractors: ['Ligação de hidrogênio entre bases nitrogenadas do DNA', 'Ligação fosfodiéster entre nucleotídeos no RNA', 'Interação iônica entre o tRNA e o ribossomo'],
    exp: 'Formada por síntese de desidratação no sítio peptidil-transferase do ribossomo.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual é a função do códon AUG na tradução?',
    correct: 'Sinalizar o início da tradução e codificar o aminoácido metionina',
    distractors: ['Sinalizar o fim da cadeia polipeptídica', 'Codificar leucina como iniciador universal', 'Indicar o local de splicing no pré-mRNA'],
    exp: 'AUG define o quadro de leitura inicial e insere metionina (fMet em procariotos).'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual aminoácido é tipicamente incorporado na iniciação da tradução (códon AUG) em eucariotos?',
    correct: 'Metionina (Met / M)',
    distractors: ['Alanina (Ala / A)', 'Lisina (Lys / K)', 'Valina (Val / V)'],
    exp: 'Embora possa ser removida posteriormente por processamento pós-traducional, a síntese começa com Met.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'O que ocorre quando o ribossomo encontra um códon de parada (UAA, UAG ou UGA)?',
    correct: 'Fatores de liberação se ligam ao sítio A e encerram a tradução, liberando o polipeptídeo',
    distractors: ['O ribossomo reinicia automaticamente no próximo AUG', 'Um tRNA especial adiciona um 21º aminoácido de término', 'O mRNA é imediatamente hidrolisado em nucleotídeos'],
    exp: 'Não há tRNA padrão para UAA/UAG/UGA; fatores proteicos (eRF1) ocupam o sítio A.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Quantos códons de parada existem no código genético padrão?',
    correct: '3 (UAA, UAG e UGA)',
    distractors: ['1 (UAA apenas)', '2 (UAA e UAG)', '4 (UAA, UAG, UGA e UAC)'],
    exp: 'Dos 64 códons totais, 61 especificam aminoácidos e 3 são códons de parada (Ocre, Âmbar e Opala).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O código genético é dito "degenerado" (ou redundante). O que isso significa?',
    correct: 'Vários códons diferentes podem codificar o mesmo aminoácido',
    distractors: ['Genes defeituosos acumulam mutações ao longo do tempo', 'O código genético muda aleatoriamente durante a mitose', 'Um único códon pode codificar vários aminoácidos ao mesmo tempo'],
    exp: 'Há 61 códons codificantes para 20 aminoácidos; por exemplo, a Leucina possui 6 códons sinônimos.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O código genético é descrito como "quase universal". O que isso significa?',
    correct: 'A grande maioria dos seres vivos usa o mesmo código de códons para aminoácidos',
    distractors: ['Todos os organismos possuem exatamente o mesmo genoma', 'Apenas organismos eucarióticos compartilham o código genético', 'O número de cromossomos é igual em todos os seres vivos'],
    exp: 'Existem raras variações (como no DNA mitocondrial e em alguns ciliados), justificando o termo "quase" universal.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Quantos aminoácidos canônicos distintos são codificados pelo código genético padrão?',
    correct: '20',
    distractors: ['16', '24', '64'],
    exp: 'Os 61 códons codificantes do código genético padrão correspondem a 20 aminoácidos proteicos.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que define uma mutação missense (sentido trocado)?',
    correct: 'Uma substituição de base que troca um aminoácido por outro na proteína',
    distractors: ['Uma substituição de base que mantém o mesmo aminoácido', 'Uma inserção que desloca o quadro de leitura', 'Uma substituição que gera um códon de parada prematuro'],
    exp: 'Exemplo clássico: na anemia falciforme (HbS), GAG (Glu) muda para GUG (Val).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é uma mutação nonsense (sem sentido)?',
    correct: 'Uma mutação que converte um códon de aminoácido em um códon de parada prematuro',
    distractors: ['Uma mutação que troca um aminoácido mantendo o tamanho da proteína', 'Uma deleção de 3 bases sem alterar o quadro de leitura', 'Uma inserção de bases em região não codificante'],
    exp: 'Origina proteínas truncadas, geralmente não funcionais (como em formas de beta-talassemia).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Por que uma mutação sinônima (silenciosa) não altera a sequência de aminoácidos?',
    correct: 'Porque o novo códon especifica o mesmo aminoácido devido à degeneração do código genético',
    distractors: ['Porque ocorre obrigatoriamente dentro de um íntron', 'Porque a proteína corrige erros após a tradução', 'Porque acontece fora do quadro de leitura'],
    exp: 'Alterações na 3ª base do códon (posição wobble) frequentemente preservam o mesmo aminoácido.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual tipo de mutação altera o agrupamento de todas as trincas subsequentes a partir do ponto da mutação?',
    correct: 'Frameshift (deslocamento do quadro de leitura)',
    distractors: ['Missense pontual', 'Silenciosa (sinônima)', 'Substituição conservativa'],
    exp: 'Inserções ou deleções cujo número de nucleotídeos não é múltiplo de 3 deslocam todo o quadro de leitura.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Uma deleção de 2 nucleotídeos dentro de um éxon codificante provoca qual efeito?',
    correct: 'Deslocamento do quadro de leitura (frameshift), alterando os aminoácidos seguintes',
    distractors: ['Remoção de um único aminoácido preservando o resto da proteína', 'Apenas alongamento da cauda poli-A', 'Nenhum efeito, pois pares de bases se compensam'],
    exp: 'Como 2 não é múltiplo de 3, todas as trincas a jusante são relidas em fase incorreta.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Uma inserção de 3 nucleotídeos em fase (in-frame) numa região codificante geralmente resulta em:',
    correct: 'Adição de um aminoácido extra sem deslocar o quadro de leitura (salvo se formar STOP)',
    distractors: ['Deslocamento de quadro em toda a proteína seguinte', 'Eliminação obrigatória de um aminoácido anterior', 'Remoção de todos os íntrons adjacentes'],
    exp: 'Múltiplos de 3 adicionam ou removem códons inteiros sem deslocar os códons seguintes.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Na anemia falciforme, que tipo de mutação ocorre no gene da β-globina (HBB)?',
    correct: 'Missense — troca ácido glutâmico por valina na posição 6 da cadeia madura',
    distractors: ['Frameshift — deleção de uma base desloca o quadro', 'Nonsense — gera parada prematura no códon 6', 'Silenciosa — mantém exatamente a mesma proteína'],
    exp: 'A transversão A>T no mRNA (GAG → GUG) substitui um resíduo hidrofílico por um hidrofóbico.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'Por que a anemia falciforme causa a deformação das hemácias em foice?',
    correct: 'A valina hidrofóbica exposta permite polimerização das moléculas de HbS quando desoxigenadas',
    distractors: ['A proteína mutada impede a entrada de glicose na hemácia', 'A mutação destrói o grupo heme impedindo ligação do ferro', 'A cadeia β é totalmente degradada no núcleo'],
    exp: 'As fibras rígidas de desoxi-HbS distorcem a membrana eritrocitária em forma de foice.'
  },
  {
    cat: 'molecular', diff: 'dificil',
    q: 'A beta-talassemia é causada por mutações que afetam principalmente:',
    correct: 'A síntese, splicing ou estabilidade do mRNA da cadeia β-globina, reduzindo ou anulando sua produção',
    distractors: ['A estrutura química do anel porfirínico do heme', 'Exclusivamente a sequência da cadeia α-globina', 'A fagocitose esplênica normal'],
    exp: 'Mutações nonsense ou de splicing reduzem a β-globina, causando desequilíbrio com cadeias α.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'O que são agentes mutagênicos?',
    correct: 'Agentes físicos, químicos ou biológicos que aumentam a taxa de mutações no DNA',
    distractors: ['Enzimas exclusivas de reparo por excisão', 'Fatores de transcrição da RNA polimerase', 'Transportadores vesiculares de proteínas'],
    exp: 'Radiação UV, compostos alquilantes e certos vírus podem induzir lesões mutagênicas no DNA.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Qual afirmação sobre mutações germinativas está correta?',
    correct: 'Ocorrem em células da linhagem germinativa (gametas) e podem ser herdadas pelos descendentes',
    distractors: ['Afetam exclusivamente células somáticas da pele', 'São sempre letais antes da fecundação', 'Nunca alteram a sequência de nucleotídeos'],
    exp: 'Ao contrário das mutações somáticas, variantes germinativas passam para o zigoto e futuras gerações.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é um polimorfismo de nucleotídeo único (SNP)?',
    correct: 'Variação de um único par de bases presente em pelo menos 1% da população',
    distractors: ['Deleção de um braço cromossômico inteiro', 'Duplicação completa do genoma diploide', 'Inversão fixa em 100% da espécie'],
    exp: 'Variantes pontuais com frequência populacional ≥1% são classificadas como SNPs.'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'O que é um promotor em um gene?',
    correct: 'Região regulatória do DNA reconhecida para o posicionamento da RNA polimerase no início da transcrição',
    distractors: ['Trecho que codifica o peptídeo-sinal da proteína', 'Região 3\' UTR após o códon de parada', 'Sítio onde o ribossomo inicia a tradução'],
    exp: 'Promotores (como TATA box em eucariotos) orientam o local e a frequência de iniciação transcricional.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Qual é a definição mais precisa de um gene?',
    correct: 'Segmento de DNA que contém informação para a síntese de uma cadeia polipeptídica ou RNA funcional',
    distractors: ['Qualquer trecho repetitivo de DNA intergênico', 'Apenas o conjunto de íntrons de um cromossomo', 'Uma molécula completa de proteína dobrada'],
    exp: 'Inclui genes codificantes de proteínas e genes para RNAs funcionais (tRNA, rRNA, snRNA, miRNA).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Um códon UAG surgiu no meio do éxon 2 do gene HBB. Qual é o tipo de mutação?',
    correct: 'Nonsense (Parada Prematura)',
    distractors: ['Silenciosa', 'Missense', 'Stoploss'],
    exp: 'UAG (Âmbar) interrompe precocemente a tradução antes do final da região codificante.'
  },
  {
    cat: 'molecular', diff: 'facil',
    q: 'Na fita molde de DNA 3\'-TAC-5\', qual é o RNAm transcrito e o aminoácido correspondente?',
    correct: '5\'-AUG-3\' → Metionina',
    distractors: ['5\'-UAC-3\' → Tirosina', '5\'-GUA-3\' → Valina', '5\'-CAU-3\' → Histidina'],
    exp: 'Pelo pareamento DNA→RNA (T→A, A→U, C→G), 3\'-TAC-5\' origina 5\'-AUG-3\' (Met).'
  },
  {
    cat: 'molecular', diff: 'medio',
    q: 'Na replicação do DNA, por que a fita tardia é sintetizada em fragmentos de Okazaki?',
    correct: 'Porque a DNA polimerase só sintetiza no sentido 5\'→3\', oposto ao avanço da forquilha nesse molde',
    distractors: ['Porque a Helicase só desenrola uma fita por vez', 'Porque a DNA Ligase bloqueia a síntese contínua', 'Porque faltam nucleotídeos de Timina na fita tardia'],
    exp: 'Os fragmentos de Okazaki crescem 5\'→3\' afastando-se da forquilha e são depois unidos pela DNA Ligase.'
  },

  // ── GENÉTICA MENDELIANA (30 questões revisadas) ────────────────────────────
  {
    cat: 'mendel', diff: 'facil',
    q: 'O que é um alelo?',
    correct: 'Cada forma alternativa de um mesmo gene que ocupa o mesmo lócus em cromossomos homólogos',
    distractors: ['A posição física de um cromossomo no núcleo', 'O conjunto total de proteínas de uma célula', 'A estrutura terciária de uma enzima'],
    exp: 'Indivíduos diploides carregam dois alelos para cada lócus autossômico, herdados do pai e da mãe.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'Qual a diferença entre genótipo e fenótipo?',
    correct: 'Genótipo é a constituição genética; fenótipo é a característica observável resultante da interação com o ambiente',
    distractors: ['Genótipo é a aparência física; fenótipo é o DNA', 'São exatamente sinônimos', 'Genótipo vale só para dominantes e fenótipo só para recessivos'],
    exp: 'O fenótipo resulta da expressão do genótipo modulada por fatores ambientais.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'O que caracteriza um indivíduo heterozigoto para um lócus?',
    correct: 'Possui dois alelos diferentes para aquele gene (ex.: Aa)',
    distractors: ['Possui dois alelos idênticos (ex.: AA ou aa)', 'Possui apenas um cromossomo autossômico', 'Não expressa nenhum RNAm'],
    exp: 'Na heterozigose, um homólogo carrega um alelo (ex.: A) e o outro carrega outro alelo (a).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'A Primeira Lei de Mendel (Lei da Segregação) estabelece que:',
    correct: 'Os dois alelos de um gene se separam na formação dos gametas, recebendo cada gameta apenas um alelo',
    distractors: ['Genes de cromossomos distintos são sempre herdados juntos', 'O alelo dominante destrói o recessivo durante a fecundação', 'Cada gameta diploide recebe ambos os alelos'],
    exp: 'Baseia-se na separação dos cromossomos homólogos na Anáfase I da meiose.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'A Segunda Lei de Mendel (Segregação Independente) aplica-se diretamente a:',
    correct: 'Genes em cromossomos diferentes (ou muito distantes no mesmo cromossomo), que segregam independentemente',
    distractors: ['Genes fortemente ligados lado a lado no mesmo cromossomo', 'Exclusivamente genes mitocondriais', 'Apenas alelos letais em homozigose'],
    exp: 'O alinhamento independente dos pares de homólogos na metáfase I gera recombinação inter-cromossômica.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'No cruzamento Aa × Aa (dominância completa), qual é a proporção genotípica esperada na prole?',
    correct: '1 AA : 2 Aa : 1 aa',
    distractors: ['3 AA : 1 aa', '1 AA : 1 aa', '9 AA : 3 Aa : 3 aa : 1'],
    exp: 'Resulta em 25% AA, 50% Aa e 25% aa.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'No cruzamento Aa × Aa (dominância completa), qual é a proporção fenotípica esperada na prole?',
    correct: '3 : 1 (dominante : recessivo)',
    distractors: ['1 : 1', '1 : 2 : 1', '9 : 3 : 3 : 1'],
    exp: 'Tanto AA (1/4) quanto Aa (2/4) exibem o fenótipo dominante (3/4), contra 1/4 aa.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que é um cruzamento-teste (testcross)?',
    correct: 'Cruzamento de um indivíduo de fenótipo dominante (genótipo desconhecido) com um homozigoto recessivo',
    distractors: ['Cruzamento entre dois homozigotos dominantes', 'Cruzamento exclusivo entre clones idênticos', 'Autofecundação de um indivíduo recessivo'],
    exp: 'Se surgir qualquer descendente recessivo, o parental dominante testado é heterozigoto.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'No cruzamento di-híbrido AaBb × AaBb sem epistasia ou linkage, qual a proporção fenotípica esperada?',
    correct: '9 : 3 : 3 : 1',
    distractors: ['3 : 1', '1 : 2 : 1', '1 : 1 : 1 : 1'],
    exp: 'Combinação independente de duas proporções 3:1 resulta em 9 A_B_ : 3 A_bb : 3 aaB_ : 1 aabb.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que define a dominância incompleta?',
    correct: 'O heterozigoto exibe um fenótipo intermediário entre os dois homozigotos',
    distractors: ['Os dois alelos se expressam simultaneamente com produtos distintos', 'Um alelo mascara completamente o outro no heterozigoto', 'O alelo ocorre exclusivamente no cromossomo Y'],
    exp: 'Exemplo: flores vermelhas (RR) × brancas (rr) produzindo flores rosas (Rr).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que caracteriza a codominância?',
    correct: 'Ambos os alelos do heterozigoto se expressam plenamente e de forma simultânea',
    distractors: ['O heterozigoto tem aparência diluída intermediária', 'O alelo recessivo impede a transcrição do dominante', 'O fenótipo só aparece no sexo masculino'],
    exp: 'No sangue AB (IᴬIᴮ), tanto o antígeno A quanto o antígeno B estão presentes na superfície das hemácias.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'O sistema sanguíneo ABO reúne quais fenômenos genéticos?',
    correct: 'Alelos múltiplos (Iᴬ, Iᴮ, i) com codominância entre Iᴬ e Iᴮ, e recessividade de i',
    distractors: ['Dominância incompleta simples entre apenas 2 alelos', 'Herança ligada ao cromossomo X', 'Herança mitocondrial materna'],
    exp: 'Embora existam 3 alelos na população, cada pessoa diploide porta no máximo 2 deles.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Uma pessoa com sangue tipo AB, filha de pai tipo A (Iᴬi) e mãe tipo B (Iᴮi), possui qual genótipo?',
    correct: 'IᴬIᴮ',
    distractors: ['Iᴬi', 'Iᴮi', 'ii'],
    exp: 'Recebeu o alelo Iᴬ do pai e Iᴮ da mãe, expressando ambos por codominância.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'O que significa dizer que um alelo autossômico é recessivo?',
    correct: 'Seu fenótipo só se manifesta quando o indivíduo está em homozigose para esse alelo',
    distractors: ['Ele nunca pode ser herdado pelos filhos', 'Manifesta-se mesmo quando há apenas uma cópia em heterozigose', 'Localiza-se obrigatoriamente no cromossomo Y'],
    exp: 'Na presença de um alelo dominante funcional, o alelo recessivo é mascarado no fenótipo.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que caracteriza a herança poligênica (quantitativa)?',
    correct: 'Múltiplos genes contribuem aditivamente para o caráter, gerando variação contínua (ex.: altura)',
    distractors: ['Um único gene controla múltiplos órgãos isoladamente', 'Um gene apresenta apenas fenótipos binários', 'O caráter independe completamente do DNA'],
    exp: 'Distribuições contínuas (em sino) são típicas de caracteres poligênicos modulados pelo ambiente.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'O que são genes ligados (linkage)?',
    correct: 'Genes próximos no mesmo cromossomo que tendem a segregar juntos, desviando da 2ª Lei de Mendel',
    distractors: ['Genes em cromossomos diferentes que produzem a mesma enzima', 'Alelos idênticos em cromossomos não-homólogos', 'Genes que só se expressam na puberdade'],
    exp: 'Só se separam quando ocorre permutação (crossing-over) entre seus lócus na meiose I.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'O que é epistasia?',
    correct: 'Interação gênica em que alelos de um lócus mascaram ou modificam a expressão de outro gene não-alelo',
    distractors: ['Codominância entre dois alelos do mesmo lócus', 'Silenciamento por códon de parada no mesmo gene', 'Troca de cromátides irmãs na mitose'],
    exp: 'Diferente da dominância (intra-lócus), a epistasia ocorre entre genes distintos na mesma via bioquímica.'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'Qual o genótipo de um indivíduo homozigoto dominante para um gene com alelos R e r?',
    correct: 'RR',
    distractors: ['Rr', 'rr', 'r'],
    exp: 'Homozigoto dominante possui duas cópias do alelo dominante (RR).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Por que doenças recessivas ligadas ao cromossomo X são mais frequentes em homens?',
    correct: 'Homens são hemizigotos (XY): uma única cópia do alelo recessivo no X já determina o fenótipo',
    distractors: ['Porque o cromossomo Y amplifica alelos do X', 'Porque mulheres nunca herdam o X paterno', 'Porque homens possuem dois cromossomos X'],
    exp: 'Mulheres (XX) precisam herdar dois alelos recessivos para manifestar a condição, sendo na maioria portadoras.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Qual a diferença essencial entre dominância e epistasia?',
    correct: 'Dominância ocorre entre alelos do MESMO gene; epistasia ocorre entre genes DIFERENTES (não-alelos)',
    distractors: ['Não há diferença — são sinônimos históricos', 'Epistasia só ocorre em bactérias e dominância em plantas', 'Dominância exige dois genes e epistasia apenas um alelo'],
    exp: 'Exemplo: A/a é dominância; aa mascarar B/b é epistasia recessiva.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Na epistasia recessiva (9:3:4), quando o lócus epistático (A/a) mascara o segundo gene (B/b)?',
    correct: 'Quando o indivíduo é homozigoto recessivo (aa), independentemente de ter B_ ou bb',
    distractors: ['Quando tem pelo menos um alelo A dominante', 'Apenas quando é duplo heterozigoto AaBb', 'Somente em cromossomos sexuais'],
    exp: 'Os 4/16 (3 aaB_ + 1 aabb) fundem-se em uma única classe fenotípica (9:3:4).'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Em um cruzamento AaBb × AaBb com epistasia DOMINANTE (alelo A mascara B), qual a proporção fenotípica em F2?',
    correct: '12 : 3 : 1',
    distractors: ['9 : 3 : 4', '9 : 7', '9 : 3 : 3 : 1'],
    exp: 'Todos os 12 A_ (9 A_B_ + 3 A_bb) assumem o fenótipo epistático; restam 3 aaB_ e 1 aabb.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'A proporção 9:7 em F2 (AaBb × AaBb) caracteriza qual interação gênica?',
    correct: 'Epistasia recessiva duplicada (genes complementares)',
    distractors: ['Epistasia dominante simples', 'Codominância de dois genes independentes', 'Herança poligênica aditiva'],
    exp: 'O fenótipo dominante requer ao menos um alelo funcional em ambos os genes (A_B_ = 9/16); aa ou bb resulta no fenótipo alternativo (7/16).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Na pelagem de cães labradores, o gene B determina pigmento preto (B_) ou marrom (bb), mas só é depositado no pelo com E_. Cães "ee" ficam amarelos porque:',
    correct: 'O genótipo homozigoto recessivo ee é epistático e mascara a expressão fenotípica do gene B (B_ ou bb)',
    distractors: ['Ocorre dominância incompleta entre preto e marrom', 'Trata-se de uma herança restrita ao sexo', 'O gene E apaga os alelos do gene B por deleção'],
    exp: 'Sem a proteína receptora funcional de E_, nenhum pigmento de B se deposita no pelo (epistasia recessiva 9:3:4).'
  },
  {
    cat: 'mendel', diff: 'facil',
    q: 'Além da codominância, o sistema ABO ilustra qual conceito clássico de herança?',
    correct: 'Alelos múltiplos (3 alelos possíveis na população: Iᴬ, Iᴮ e i)',
    distractors: ['Herança citoplasmática mitocondrial', 'Ligação restrita ao cromossomo Y', 'Poliploidia autossômica'],
    exp: 'Polialelia ocorre quando um lócus possui três ou mais variantes alélicas na população.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Qual é a relação de dominância entre os três alelos do sistema ABO?',
    correct: 'Iᴬ e Iᴮ são codominantes entre si, e ambos dominam o alelo i (recessivo)',
    distractors: ['Iᴬ domina Iᴮ, que domina i', 'Todos os 3 alelos são recessivos', 'O alelo i domina Iᴬ e Iᴮ'],
    exp: 'Resulta nos 4 fenótipos: A (IᴬIᴬ, Iᴬi), B (IᴮIᴮ, Iᴮi), AB (IᴬIᴮ) e O (ii).'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Um indivíduo com genótipo Iᴬi pertence a qual grupo sanguíneo ABO?',
    correct: 'Tipo A (pois Iᴬ é dominante sobre i)',
    distractors: ['Tipo AB', 'Tipo O', 'Tipo B'],
    exp: 'O alelo Iᴬ produz glicosiltransferase A funcional; o alelo i não produz enzima ativa.'
  },
  {
    cat: 'mendel', diff: 'medio',
    q: 'Quantos genótipos ABO distintos determinam o fenótipo Tipo O?',
    correct: 'Apenas 1: ii (homozigoto recessivo)',
    distractors: ['2 genótipos diferentes', '3 genótipos possíveis', '4 genótipos possíveis'],
    exp: 'Ausência de antígenos A e B nas hemácias exige duas cópias do alelo nulo i.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Um casal com sangue A (Iᴬi) e B (Iᴮi) pode gerar filhos de quais tipos sanguíneos?',
    correct: 'Todos os 4 tipos: A, B, AB ou O (25% cada)',
    distractors: ['Apenas A ou B', 'Somente AB', 'Apenas AB ou O'],
    exp: 'O cruzamento Iᴬi × Iᴮi produz IᴬIᴮ (AB), Iᴬi (A), Iᴮi (B) e ii (O) em igual probabilidade.'
  },
  {
    cat: 'mendel', diff: 'dificil',
    q: 'Por que o teste ABO pode EXCLUIR uma paternidade em certos casos, mas não confirmá-la com certeza absoluta?',
    correct: 'Incompatibilidade genética (ex.: filho AB de dois pais O) exclui, mas vários homens compartilham o mesmo tipo ABO compatível',
    distractors: ['Porque o grupo sanguíneo muda na adolescência', 'Porque o sistema ABO tem centenas de alelos', 'Porque mães não transmitem alelos ABO'],
    exp: 'A confirmação definitiva de paternidade requer marcadores altamente polimórficos de DNA (STRs).'
  },

  // ── GENÉTICA POPULACIONAL (15 questões revisadas) ──────────────────────────
  {
    cat: 'popgen', diff: 'facil',
    q: 'O que descreve o Princípio de Hardy-Weinberg?',
    correct: 'As frequências alélicas e genotípicas esperadas em uma população ideal que não está evoluindo',
    distractors: ['A taxa de mutação espontânea de vírus de RNA', 'A razão sexual fixa em mamíferos', 'O número máximo de genes de um cromossomo'],
    exp: 'Serve como modelo nulo para detectar se seleção, deriva, fluxo gênico ou mutação estão atuando.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'Na equação de Hardy-Weinberg (p² + 2pq + q² = 1), o que representa q²?',
    correct: 'A frequência esperada de homozigotos recessivos (aa)',
    distractors: ['A frequência de homozigotos dominantes (AA)', 'A frequência de heterozigotos (Aa)', 'A frequência isolada do alelo A'],
    exp: 'Se p é a frequência do alelo A e q a do alelo a, p² = AA, 2pq = Aa e q² = aa.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'Na equação de Hardy-Weinberg, o que representa o termo 2pq?',
    correct: 'A frequência esperada de indivíduos heterozigotos (Aa)',
    distractors: ['A frequência de homozigotos recessivos (aa)', 'A soma p + q', 'A taxa de recombinação meiótica'],
    exp: 'Representa as duas combinações heterozigotas possíveis na união de gametas (A+a e a+A).'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'Em um sistema bialélico com frequências p e q, qual igualdade é sempre verdadeira?',
    correct: 'p + q = 1',
    distractors: ['p × q = 1', 'p − q = 1', 'p² + q² = 1'],
    exp: 'Como existem apenas dois alelos no lócus, suas frequências relativas somam 100% (1).'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'Quais premissas são necessárias para manter o equilíbrio de Hardy-Weinberg?',
    correct: 'População grande, cruzamentos aleatórios, ausência de mutação, migração e seleção natural',
    distractors: ['População pequena e acasalamento preferencial', 'Fluxo gênico intenso e alta deriva genética', 'Apenas ausência de predadores'],
    exp: 'Violando qualquer uma dessas 5 condições, as frequências alélicas ou genotípicas podem se deslocar.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que é deriva genética?',
    correct: 'Flutuação aleatória nas frequências alélicas por amostragem, mais intensa em populações pequenas',
    distractors: ['Adaptação direcionada exclusivamente pela seleção natural', 'Troca de alelos por migração entre continentes', 'Permutação entre homólogos na meiose'],
    exp: 'Em populações pequenas (baixo Nₑ), o acaso pode fixar ou eliminar alelos independentemente do valor adaptativo.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que é o efeito fundador?',
    correct: 'Perda de diversidade genética quando poucos indivíduos isolados fundam uma nova população',
    distractors: ['Aumento súbito de heterozigotos por migração', 'Eliminação de alelos neutros por seleção direcional', 'Surgimento imediato de poliploidia'],
    exp: 'Os fundadores carregam apenas uma subamostra aleatória dos alelos da população original.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que é o efeito gargalo (bottleneck)?',
    correct: 'Redução drástica e súbita no tamanho populacional, reduzindo a variabilidade genética dos sobreviventes',
    distractors: ['Crescimento populacional exponencial ilimitado', 'Migração contínua bidirecional entre subpopulações', 'Seleção balanceadora favorecendo heterozigotos'],
    exp: 'Desastres ou caça reduzem Nₑ bruscamente, acentuando a deriva e a endogamia posterior.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'O que é fluxo gênico?',
    correct: 'Transferência de alelos entre populações por migração e reprodução de indivíduos',
    distractors: ['Passagem de mRNA do núcleo para o citosol', 'Perda aleatória de genes por deriva', 'Duplicação gênica em tandem'],
    exp: 'O fluxo gênico tende a homogeneizar as frequências alélicas entre populações conectadas.'
  },
  {
    cat: 'popgen', diff: 'dificil',
    q: 'Em equilíbrio de Hardy-Weinberg, 16% da população apresenta uma condição autossômica recessiva (aa). Qual é q?',
    correct: '0,4 (40%)',
    distractors: ['0,16 (16%)', '0,84 (84%)', '0,8 (80%)'],
    exp: 'Como q² = 0,16, extraindo a raiz quadrada obtém-se q = √0,16 = 0,4.'
  },
  {
    cat: 'popgen', diff: 'dificil',
    q: 'Na população anterior em equilíbrio de HW (q = 0,4), qual a frequência de portadores heterozigotos (Aa)?',
    correct: '0,48 (48%)',
    distractors: ['0,40 (40%)', '0,16 (16%)', '0,60 (60%)'],
    exp: 'p = 1 − 0,4 = 0,6; logo 2pq = 2 × 0,6 × 0,4 = 0,48 (48%).'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'Qual o papel da seleção natural nas frequências alélicas de uma população?',
    correct: 'Altera as frequências alélicas ao conferir sucesso reprodutivo diferencial a genótipos/fenótipos',
    distractors: ['Mantém todas as frequências rigorosamente congeladas', 'Age somente em alelos recessivos letais', 'Cria mutações orientadas à necessidade ambiental'],
    exp: 'Alelos associados a maior aptidão (fitness w) aumentam em frequência nas gerações seguintes.'
  },
  {
    cat: 'popgen', diff: 'facil',
    q: 'Qual é a fonte primária de alelos inteiramente novos em uma população?',
    correct: 'Mutação',
    distractors: ['Migração', 'Seleção natural', 'Acasalamento ao acaso'],
    exp: 'Apenas a mutação cria variantes alélicas originais; migração e recombinação apenas redistribuem variantes já existentes.'
  },
  {
    cat: 'popgen', diff: 'medio',
    q: 'O que indica um desvio estatisticamente significativo (χ² alto) do equilíbrio de Hardy-Weinberg?',
    correct: 'Que forças evolutivas ou acasalamento não-aleatório estão atuando na população',
    distractors: ['Que a população é infinita e está em equilíbrio', 'Que todos os indivíduos são geneticamente idênticos', 'Que é impossível medir p e q'],
    exp: 'Para 1 grau de liberdade e p < 0,05, χ² > 3,84 indica desvio significativo do equilíbrio.'
  },
  {
    cat: 'popgen', diff: 'dificil',
    q: 'Por que a endogamia isoladamente NÃO altera p e q, mas reduz a heterozigosidade (2pq)?',
    correct: 'Redistribui os mesmos alelos em maior proporção de homozigotos (AA e aa) sem adicionar ou eliminar alelos',
    distractors: ['Porque induz mutações reversas constantes', 'Porque destrói alelos recessivos nos gametas', 'Porque equivale à seleção contra homozigotos'],
    exp: 'Sob endogamia (F > 0), AA = p² + pqF, Aa = 2pq(1−F) e aa = q² + pqF, mantendo p e q constantes.'
  },

  // ── HEREDOGRAMAS (12 questões revisadas) ───────────────────────────────────
  {
    cat: 'pedigree', diff: 'facil',
    q: 'Em um heredograma padrão, o que representa um quadrado?',
    correct: 'Um indivíduo do sexo masculino',
    distractors: ['Um indivíduo do sexo feminino', 'Um casamento consanguíneo', 'Um indivíduo falecido'],
    exp: 'Convenção universal: quadrados representam sexo masculino e círculos sexo feminino.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'Em um heredograma padrão, o que representa um círculo?',
    correct: 'Um indivíduo do sexo feminino',
    distractors: ['Um indivíduo do sexo masculino', 'Um indivíduo obrigatoriamente afetado', 'Uma união consanguínea'],
    exp: 'Círculo vazio = mulher não afetada; preenchido = afetada; ponto central = portadora.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'O que indica um símbolo (quadrado ou círculo) totalmente preenchido em um heredograma?',
    correct: 'Um indivíduo afetado pela característica ou condição analisada',
    distractors: ['Um portador heterozigoto assintomático', 'Um indivíduo de sexo indeterminado', 'Um óbito sem manifestação clínica'],
    exp: 'Indivíduos que expressam clinicamente o fenótipo estudado são representados com preenchimento sólido.'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Qual achado sugere fortemente herança autossômica recessiva (AR)?',
    correct: 'Dois pais não afetados têm filho(a) afetado(a) ("pula" gerações)',
    distractors: ['Todo afetado tem obrigatoriamente um dos pais afetado', 'A condição ocorre exclusivamente em homens', 'Um pai afetado transmite para 100% das filhas sempre'],
    exp: 'Pais heterozigotos assintomáticos (Aa × Aa) podem ter 25% de filhos afetados (aa).'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Qual padrão sugere fortemente herança autossômica dominante (AD)?',
    correct: 'O caráter manifesta-se em todas as gerações (transmissão vertical) afetando ambos os sexos',
    distractors: ['Dois pais sadios geram múltiplos filhos afetados', 'A condição nunca passa de pai para filho homem', 'Apenas mulheres portadoras transmitem o traço'],
    exp: 'Com penetrância completa, todo indivíduo afetado tem ao menos um genitor afetado.'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Qual evidência aponta para herança ligada ao X recessiva (XR)?',
    correct: 'Predomínio marcante em homens, ausência de transmissão pai→filho homem e mães portadoras assintomáticas',
    distractors: ['Proporção idêntica entre homens e mulheres afetados em toda geração', 'Pai afetado transmite para 100% dos filhos homens', 'Mulheres afetadas geram apenas filhas afetadas'],
    exp: 'O pai passa o cromossomo Y aos filhos homens, nunca podendo transmitir a eles um traço ligado ao X.'
  },
  {
    cat: 'pedigree', diff: 'dificil',
    q: 'Em herança ligada ao X dominante (XD), o que ocorre com a prole de um pai afetado e mãe normal?',
    correct: '100% das filhas são afetadas e 0% dos filhos homens são afetados',
    distractors: ['100% dos filhos e filhas são afetados', '50% dos filhos homens são afetados e 0% das filhas', 'Todas as filhas são apenas portadoras assintomáticas'],
    exp: 'O pai transmite seu único X afetado a todas as filhas (que manifestam por ser dominante) e o Y aos filhos.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'O que indicam os algarismos romanos (I, II, III...) à esquerda de um heredograma?',
    correct: 'Cada geração sucessiva da família, da mais antiga (I) até a mais recente',
    distractors: ['O número de cromossomos alterados', 'A ordem de gravidade clínica', 'Exclusivamente a presença de gêmeos'],
    exp: 'Facilita localizar qualquer indivíduo pelo par geração-posição (ex.: II-3).'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'O que significa ser um indivíduo "portador" (carrier) em um heredograma?',
    correct: 'Heterozigoto que carrega o alelo recessivo da condição sem manifestar o fenótipo',
    distractors: ['Indivíduo que manifesta forma grave da doença dominante', 'Homozigoto recessivo sintomático', 'Qualquer indivíduo do sexo masculino em herança AD'],
    exp: 'Frequente em pais de afetados por doenças AR e em mulheres heterozigotas para doenças XR.'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Por que casamentos consanguíneos aumentam o risco de doenças autossômicas recessivas raras?',
    correct: 'Parentes compartilham maior probabilidade de carregar o mesmo alelo recessivo raro de um ancestral comum',
    distractors: ['Porque a consanguinidade induz mutações novas imediatas', 'Porque parentes têm sempre o mesmo fator Rh', 'Porque transforma alelos recessivos em dominantes'],
    exp: 'Aumento do coeficiente de endocruzamento (F) eleva a chance de homozigose idêntica por descendência.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'Em um heredograma, uma linha horizontal ligando diretamente um quadrado e um círculo representa:',
    correct: 'União / casamento (par reprodutivo)',
    distractors: ['Relação de irmandade', 'Gêmeos monozigóticos', 'Diagnóstico inconclusivo'],
    exp: 'Linha dupla horizontal indica união consanguínea; linha simples indica união não consanguínea.'
  },
  {
    cat: 'pedigree', diff: 'dificil',
    q: 'Em uma condição ligada ao X recessiva, todas as filhas de um pai afetado serão, no mínimo:',
    correct: 'Portadoras obrigatórias (heterozigotas), pois recebem o X afetado do pai',
    distractors: ['Sempre afetadas, qualquer que seja a mãe', 'Livres do alelo mutado', 'Portadoras somente se a mãe também for portadora'],
    exp: 'Podem ser afetadas caso a mãe também transmita o alelo recessivo; caso contrário serão portadoras.'
  },

  // ── CARIÓTIPO & CITOGENÉTICA (15 questões revisadas) ───────────────────────
  {
    cat: 'karyotype', diff: 'facil',
    q: 'O que é um cariótipo?',
    correct: 'O conjunto cromossômico de uma célula ordenado por tamanho e posição do centrômero',
    distractors: ['A sequência completa de aminoácidos do proteoma', 'O perfil de expressão de RNAm de um órgão', 'A lista de SNPs em uma população'],
    exp: 'Na classificação de Denver, os 22 pares autossômicos são agrupados de A a G mais o par sexual.'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'Quantos cromossomos possui uma célula humana somática euploide normal?',
    correct: '46 (23 pares)',
    distractors: ['44 (22 pares)', '48 (24 pares)', '23 (haploide)'],
    exp: 'São 44 autossomos (22 pares) + 2 cromossomos sexuais (XX ou XY).'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'Qual é a notação ISCN para o cariótipo feminino normal?',
    correct: '46, XX',
    distractors: ['46, XY', '47, XX, +21', '45, X'],
    exp: 'Total de cromossomos seguido de vírgula e constituição sexual.'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'Qual é a notação ISCN para o cariótipo masculino normal?',
    correct: '46, XY',
    distractors: ['46, XX', '47, XXY', '45, Y'],
    exp: '46 cromossomos no total com um cromossomo X e um Y.'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'O que é não-disjunção meiótica?',
    correct: 'Falha na separação de homólogos (Meiose I) ou cromátides-irmãs (Meiose II), gerando gametas aneuploides',
    distractors: ['Duplicação normal da fase S', 'Fusão de dois núcleos somáticos', 'Eliminação fisiológica do centrômero'],
    exp: 'Origina gametas dissômicos (n+1) e nulissômicos (n−1).'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'O que é trissomia?',
    correct: 'Presença de 3 cópias de um mesmo cromossomo em vez de 2 (2n + 1)',
    distractors: ['Presença de apenas 1 cópia (2n − 1)', 'Ausência total do par cromossômico', 'Translocação recíproca balanceada'],
    exp: 'Exemplos viáveis em humanos incluem +21 (Down), +18 (Edwards), +13 (Patau) e XXY.'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'O que é monossomia?',
    correct: 'Presença de apenas 1 cópia de um cromossomo em vez do par habitual (2n − 1)',
    distractors: ['Presença de 3 cópias (2n + 1)', 'Duplicação de uma banda G no mesmo braço', 'Mutação pontual silenciosa'],
    exp: 'Em humanos, a única monossomia completa viável ao nascimento é a Síndrome de Turner (45, X).'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'A Síndrome de Down deve-se tipicamente a qual alteração cromossômica?',
    correct: 'Trissomia do cromossomo 21 (47, XX ou XY, +21)',
    distractors: ['Monossomia do cromossomo X (45, X)', 'Trissomia do cromossomo 18', 'Cariótipo 47, XXY'],
    exp: 'O cromossomo 21 pertence ao grupo G (acrocêntrico).'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'Qual cariótipo caracteriza a Síndrome de Turner?',
    correct: '45, X (monossomia do cromossomo X)',
    distractors: ['47, XX, +21', '47, XXY', '47, XY, +13'],
    exp: 'Ocorre por perda de um cromossomo sexual (geralmente cromossomo paterno na não-disjunção).'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'Qual alteração cromossômica define a Síndrome de Klinefelter?',
    correct: '47, XXY (cromossomo X extra no sexo masculino)',
    distractors: ['45, X', '47, XY, +21', '47, XY, +18'],
    exp: 'Pode resultar de não-disjunção materna (gameta XX) ou paterna na Meiose I (gameta XY).'
  },
  {
    cat: 'karyotype', diff: 'dificil',
    q: 'Qual a diferença nos gametas formados entre não-disjunção na Meiose I e na Meiose II?',
    correct: 'Na Meiose I todos os 4 gametas são anormais (dois n+1 e dois n−1); na Meiose II apenas 2 são anormais (1 n+1, 1 n−1, 2 normais)',
    distractors: ['Na Meiose I nenhum gameta é afetado', 'Não há qualquer diferença na proporção de gametas', 'Apenas a Meiose II gera gametas n+1'],
    exp: 'Na Meiose I o erro afeta toda a célula antes da segunda divisão equacional.'
  },
  {
    cat: 'karyotype', diff: 'dificil',
    q: 'Por que quase todas as aneuploidias autossômicas completas (exceto 13, 18 e 21) são inviáveis ao nascimento?',
    correct: 'O desequilíbrio de dosagem gênica em autossomos grandes com muitos genes essenciais inviabiliza a embriogênese',
    distractors: ['Porque esses cromossomos não se condensam na metáfase', 'Porque o zigoto corrige todas elas após a 1ª clivagem', 'Porque esses cromossomos são eliminados do espermatozoide'],
    exp: 'Os cromossomos 13, 18 e 21 estão entre os que carregam menos genes codificantes por par.'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'Em qual fase do ciclo celular os cromossomos são fotografados para montar um cariótipo?',
    correct: 'Metáfase (quando atingem condensação máxima)',
    distractors: ['Interfase (cromatina difusa)', 'Telófase tardia', 'Fase G0 quiescente'],
    exp: 'Usa-se colchicina para bloquear o fuso mitótico em metáfase antes do bandamento G.'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'O que diferencia cromossomos autossômicos de cromossomos sexuais?',
    correct: 'Autossomos (pares 1 a 22) são homólogos idênticos em ambos os sexos; os sexuais (X e Y) diferem entre XX e XY',
    distractors: ['Autossomos só existem em gametas', 'Cromossomos sexuais não carregam genes funcionais', 'Autossomos não possuem centrômero'],
    exp: 'O par 23 determina o sexo cromossômico, enquanto o cromossomo X também carrega centenas de genes somáticos.'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'O que é aneuploidia?',
    correct: 'Alteração no número cromossômico com ganho ou perda de um ou poucos cromossomos (não múltiplo exato de n)',
    distractors: ['Multiplicação de todo o conjunto haploide (como triploidia 3n)', 'Mutação pontual silenciosa', 'Deleção de um único nucleotídeo no DNA'],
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
    correct: 'Um casal com fenótipos A (Iᴬi) e B (Iᴮi), pois ambos carregam o alelo recessivo i',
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
    correct: '22% (pois A = T = 28%, restando 44% divididos igualmente entre G e C)',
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
  }
];

export function getQuizHint(item) {
  if (!item) return '';
  if (item.hint) return item.hint;
  const byCat = {
    molecular: 'Dica: observe a polaridade das fitas (3\'→5\' no molde, 5\'→3\' no RNAm), o pareamento A–U / C–G e se há deslocamento múltiplo de 3.',
    crispr: 'Dica: verifique o motivo PAM (NGG na Cas9; TTTV na Cas12a), o tipo de reparo (NHEJ gera indels; HDR usa molde) e a região Seed.',
    mendel: 'Dica: monte mentalmente os gametas de cada genitor no Quadro de Punnett e diferencie genótipo (alelos) de fenótipo (expressão).',
    popgen: 'Dica: lembre-se de que p + q = 1 e p² + 2pq + q² = 1; heterozigotos correspondem sempre a 2pq.',
    pedigree: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    karyotype: 'Dica: conte o total de cromossomos (46 = euploide; 47 = trissomia; 45 = monossomia ou translocação robertsoniana) e confira o par sexual.'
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
  const cats = ['molecular', 'crispr', 'mendel', 'popgen', 'pedigree', 'karyotype'];
  const chosen = (cat === 'all' || cat === 'enem') ? cats[Math.floor(Math.random() * cats.length)] : cat;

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
      renderVisual: (host) => {
        host.textContent = '';
        const box = document.createElement('div');
        box.className = 'crispr-diff-lines mono';
        box.textContent = `Original: 3'-${orig}-5'\nMutada:   3'-${mut}-5'`;
        host.appendChild(box);
      }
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
      renderVisual: (host) => {
        host.textContent = '';
        host.appendChild(renderPedigreeSvg(patKey, { showGenotypes: false, showCarriers: true }));
      }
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
    renderVisual: (host) => {
      host.textContent = '';
      const row = document.createElement('div');
      row.className = 'quiz-karyo-preview';
      renderKaryotypePreviewPairs(row, cond, DENVER_GROUPS, 1);
      host.appendChild(row);
    }
  };
}
