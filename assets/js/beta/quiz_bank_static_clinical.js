/**
 * assets/js/beta/quiz_bank_static_clinical.js
 * Questões estáticas (Heredogramas, Cariótipo, CRISPR, ENEM, Regulação e Clínica).
 */

export const STATIC_QUIZ_BANK_CLINICAL = [
  // ── HEREDOGRAMAS (12 questões revisadas) ───────────────────────────────────
  {
    cat: 'pedigree', diff: 'facil',
    q: 'Em um heredograma padrão, o que representa um quadrado?',
    correct: 'Um indivíduo do sexo masculino',
    distractors: ['Um indivíduo do sexo feminino nos padrões genealógicos clássicos descritos', 'Um casamento consanguíneo', 'Um indivíduo falecido'],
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
    distractors: ['Um portador heterozigoto assintomático nos padrões genealógicos clássicos descritos', 'Um indivíduo de sexo indeterminado', 'Um óbito sem manifestação clínica'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'Indivíduos que expressam clinicamente o fenótipo estudado são representados com preenchimento sólido.'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Qual achado sugere fortemente herança autossômica recessiva (AR)?',
    correct: 'Dois pais não afetados têm filho(a) afetado(a) ("pula" gerações)',
    distractors: ['Todo afetado tem obrigatoriamente um dos pais afetado nos padrões genealógicos clássicos descritos', 'A condição ocorre exclusivamente em homens', 'Um pai afetado transmite para 100% das filhas sempre'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'Pais heterozigotos assintomáticos (Aa × Aa) podem ter 25% de filhos afetados (aa).'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Qual padrão sugere fortemente herança autossômica dominante (AD)?',
    correct: 'O caráter manifesta-se em todas as gerações (transmissão vertical) afetando ambos os sexos',
    distractors: ['Dois pais sadios geram múltiplos filhos afetados', 'A condição nunca passa de pai para filho homem', 'Apenas mulheres portadoras transmitem o traço'],
    hint: 'Em herança autossômica dominante com penetrância completa, o traço não pula gerações e passa de pai para filho.',
    exp: 'Com penetrância completa, todo indivíduo afetado tem ao menos um genitor afetado.'
  },
  {
    cat: 'pedigree', diff: 'medio',
    q: 'Qual evidência aponta para herança ligada ao X recessiva (XR)?',
    correct: 'Predomínio marcante em homens, ausência de transmissão pai→filho homem e mães portadoras assintomáticas',
    distractors: ['Proporção idêntica entre homens e mulheres afetados em toda geração nos padrões genealógicos clássicos descritos', 'Pai afetado transmite para 100% dos filhos homens', 'Mulheres afetadas geram apenas filhas afetadas'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'O pai passa o cromossomo Y aos filhos homens, nunca podendo transmitir a eles um traço ligado ao X.'
  },
  {
    cat: 'pedigree', diff: 'dificil',
    q: 'Em herança ligada ao X dominante (XD), o que ocorre com a prole de um pai afetado e mãe normal?',
    correct: '100% das filhas são afetadas e 0% dos filhos homens são afetados',
    distractors: ['100% dos filhos e filhas são afetados', '50% dos filhos homens são afetados e 0% das filhas', 'Todas as filhas são apenas portadoras assintomáticas ao longo das gerações representadas na família'],
    hint: 'Dica: observe se o caráter pula gerações (recessivo), se homens afetados transmitem a filhos homens (exclui ligado ao X) ou apenas mães transmitem (mitocondrial).',
    exp: 'O pai transmite seu único X afetado a todas as filhas (que manifestam por ser dominante) e o Y aos filhos.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'O que indicam os algarismos romanos (I, II, III...) à esquerda de um heredograma?',
    correct: 'Cada geração sucessiva da família, da mais antiga (I) até a mais recente',
    distractors: ['O número de cromossomos alterados', 'A ordem de gravidade clínica', 'Exclusivamente a presença de gêmeos ao longo das gerações representadas na família'],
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
    hint: 'Pense na probabilidade de dois parentes herdarem o mesmo alelo recessivo raro de um ancestral comum.',
    exp: 'Aumento do coeficiente de endocruzamento (F) eleva a chance de homozigose idêntica por descendência.'
  },
  {
    cat: 'pedigree', diff: 'facil',
    q: 'Em um heredograma, uma linha horizontal ligando diretamente um quadrado e um círculo representa:',
    correct: 'União / casamento (par reprodutivo)',
    distractors: ['Relação de irmandade', 'Gêmeos monozigóticos', 'Diagnóstico inconclusivo ao longo das gerações representadas na família'],
    hint: 'Na convenção NSGC de heredogramas, linhas horizontais diretas entre símbolos indicam união reprodutiva (dupla = consanguínea).',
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
    distractors: ['A sequência completa de aminoácidos do proteoma na análise citogenética de metáfase bandeada', 'O perfil de expressão de RNAm de um órgão', 'A lista de SNPs em uma população'],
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
    distractors: ['Presença de apenas 1 cópia (2n − 1) na análise citogenética de metáfase bandeada', 'Ausência total do par cromossômico', 'Translocação recíproca balanceada'],
    hint: 'Dica: conte o total de cromossomos (46 = euploide; 47 = trissomia; 45 = monossomia ou translocação robertsoniana) e confira o par sexual.',
    exp: 'Exemplos viáveis em humanos incluem +21 (Down), +18 (Edwards), +13 (Patau) e XXY.'
  },
  {
    cat: 'karyotype', diff: 'facil',
    q: 'O que é monossomia?',
    correct: 'Presença de apenas 1 cópia de um cromossomo em vez do par habitual (2n − 1)',
    distractors: ['Presença de 3 cópias (2n + 1)', 'Duplicação de uma banda G no mesmo braço alterando o conjunto cromossômico diploide humano', 'Mutação pontual silenciosa'],
    hint: 'Mono = um: compare a perda de um cromossomo do par (2n − 1) com o ganho de um extra (trissomia, 2n + 1).',
    exp: 'Em humanos, a única monossomia completa viável ao nascimento é a Síndrome de Turner (45, X).'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'A Síndrome de Down deve-se tipicamente a qual alteração cromossômica?',
    correct: 'Trissomia do cromossomo 21 (47, XX ou XY, +21)',
    distractors: ['Monossomia do cromossomo X (45, X) na análise citogenética de metáfase bandeada', 'Trissomia do cromossomo 18', 'Cariótipo 47, XXY'],
    hint: 'Dica: conte o total de cromossomos (46 = euploide; 47 = trissomia; 45 = monossomia ou translocação robertsoniana) e confira o par sexual.',
    exp: 'O cromossomo 21 pertence ao grupo G (acrocêntrico).'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'Qual cariótipo caracteriza a Síndrome de Turner?',
    correct: '45, X (monossomia do cromossomo X)',
    distractors: ['47, XX, +21', '47, XXY', '47, XY, +13'],
    hint: 'A Síndrome de Turner é a única monossomia completa viável ao nascimento em humanos (45 cromossomos).',
    exp: 'Ocorre por perda de um cromossomo sexual (geralmente cromossomo paterno na não-disjunção).'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'Qual alteração cromossômica define a Síndrome de Klinefelter?',
    correct: '47, XXY (cromossomo X extra no sexo masculino)',
    distractors: ['45, X', '47, XY, +21', '47, XY, +18'],
    hint: 'Conte os cromossomos sexuais: um cromossomo X adicional em indivíduo com cromossomo Y resulta em 47 cromossomos.',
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
    hint: 'Relacione o tamanho e a densidade de genes essenciais dos cromossomos 13, 18 e 21 com os autossomos maiores.',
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
    hint: 'No cariótipo humano (23 pares), separe os 22 pares comuns a ambos os sexos do par 23 (XX ou XY).',
    exp: 'O par 23 determina o sexo cromossômico, enquanto o cromossomo X também carrega centenas de genes somáticos.'
  },
  {
    cat: 'karyotype', diff: 'medio',
    q: 'O que é aneuploidia?',
    correct: 'Alteração no número cromossômico com ganho ou perda de um ou poucos cromossomos (não múltiplo exato de n)',
    distractors: ['Multiplicação de todo o conjunto haploide (como triploidia 3n) na análise citogenética de metáfase bandeada', 'Mutação pontual silenciosa', 'Deleção de um único nucleotídeo no DNA'],
    hint: 'Compare perda/ganho de cromossomos isolados (2n ± 1) com multiplicação de todo o genoma haploide (poliploidia 3n, 4n).',
    exp: 'Diferencia-se de euploidias (poliploidias 3n, 4n), nas quais todo o genoma haploide é multiplicado.'
  },
  // ── CRISPR & BIOTECNOLOGIA (6 questões) ───────────────────────────────────
  {
    cat: 'crispr', diff: 'facil',
    q: 'No sistema CRISPR-SpCas9, qual é a função obrigatória da sequência PAM (5\'-NGG-3\') no DNA-alvo?',
    correct: 'Servir de sinal de reconhecimento inicial para a Cas9 ancorar e abrir o DNA antes da clivagem',
    distractors: ['Atuar como códon de parada para interromper a tradução da Cas9 durante o reconhecimento do alvo pelo complexo', 'Ligar os fragmentos de Okazaki após a edição', 'Remover íntrons do RNA guia (sgRNA) no núcleo'],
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
    distractors: ['Reconhece apenas 5\'-NGG-3\' e gera exclusivamente corte cego (blunt end) durante o reconhecimento do alvo pelo complexo', 'Não precisa de RNA guia, reconhecendo proteínas diretamente', 'Atua apenas em RNA mensageiro sem clivar DNA'],
    hint: 'Lembre-se do tipo de extremidade coesiva produzida pela Cas12a e da composição de seu PAM.',
    exp: 'A Cas12a usa PAM 5\'-TTTV-3\' a montante (5\') e realiza clivagem escalonada (+18/+23 nt), deixando extremidades coesivas 5\'-overhang.'
  },
  {
    cat: 'crispr', diff: 'dificil',
    q: 'Por que o desenho de um molde doador HDR frequentemente inclui uma mutação silenciosa no sítio PAM (5\'-NGG-3\')?',
    correct: 'Para impedir que a Cas9 reconheça e reclive o DNA já editado, sem alterar o aminoácido codificado',
    distractors: ['Para aumentar a taxa de cortes off-target em outros cromossomos durante o reconhecimento do alvo pelo complexo', 'Para transformar o gene editado em um íntron não traduzido', 'Para impedir a ligação da RNA polimerase II ao promotor'],
    hint: 'O que acontece se o complexo Cas9-sgRNA continuar ativo na célula e o PAM continuar intacto após o reparo?',
    exp: 'Se o PAM permanecer intacto após o HDR, a Cas9 pode cortar novamente e induzir indels por NHEJ destruindo a edição desejada.'
  },
  {
    cat: 'crispr', diff: 'medio',
    q: 'Na especificidade do RNA guia (sgRNA) de 20 nt na SpCas9, por que a região Seed (8–10 nt proximais ao PAM) é crítica?',
    correct: 'Incompatibilidades (mismatches) nessa região impedem a formação estável do R-loop e bloqueiam a clivagem',
    distractors: ['É a única parte do sgRNA traduzida em proteína pelo ribossomo', 'É onde ocorre a adição da cauda poli-A do RNA guia', 'Nessa região qualquer erro aumenta a eficiência de corte em 100% sem depender de pareamento complementar'],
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
    distractors: ['Ambiguidade — um mesmo códon pode codificar vários aminoácidos diferentes no complexo enzimático nuclear', 'Exclusividade eucariótica — apenas bactérias possuem ribossomos 80S', 'Reversibilidade — proteínas bacterianas são convertidas em DNA humano'],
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
    distractors: ['O antibiótico induz intencionalmente mutações benéficas para que a bactéria se adapte', 'Equilíbrio de Hardy-Weinberg perfeito, mantendo constantes todas as frequências alélicas em populações com tamanho efetivo reduzido', 'Ausência total de variabilidade genética nas colônias bacterianas originais'],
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
    distractors: ['Inserir genes de bactérias fotossintetizantes no núcleo das hemácias maduras na janela catalítica da endonuclease', 'Substituir todos os cromossomos do paciente por um cariótipo sintético', 'Inibir permanentemente todos os ribossomos da medula óssea'],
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
    distractors: ['50% independentemente do sexo biológico fetal', '0%, pois o pai é fenotipicamente normal e não transmite o alelo', '100% entre os filhos homens, pois todas as mães portadoras transmitem o alelo ao longo das gerações representadas na família'],
    hint: 'A mãe é obrigatoriamente heterozigota portadora (XᴬXᵃ). Calcule P(menino) × P(receber Xᵃ).',
    exp: 'Sendo a mãe portadora obrigatória (XᴬXᵃ) e o pai XᴬY, 1 em cada 4 gestações (XᵃY) gera menino afetado (25% global; 50% considerando apenas filhos homens).'
  },
  {
    cat: 'crispr', diff: 'dificil', enem: true,
    q: '[ENEM · Bioética & Terapia Gênica] Na terapia gênica aprovada para anemia falciforme (ex.: edição ex vivo de células-tronco hematopoéticas com CRISPR), por que a modificação não é transmitida aos filhos do paciente tratado?',
    correct: 'Porque a edição ocorre apenas em células somáticas, preservando intactas as células germinativas (gametas)',
    distractors: ['Porque o sistema CRISPR-Cas9 degrada automaticamente todos os gametas após a infusão medular na janela catalítica da endonuclease', 'Porque células-tronco hematopoéticas não possuem DNA nuclear nem cromossomos homólogos', 'Porque edições geradas por NHEJ são revertidas espontaneamente durante a fecundação'],
    hint: 'Diferencie alterações genéticas em células somáticas (tecido hematopoético) de alterações na linhagem germinativa.',
    exp: 'Apenas variantes presentes em gametas (óvulos/espermatozoides) são herdáveis; edições somáticas ex vivo restringem-se ao paciente tratado.'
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
    distractors: ['Para permitir que ambas as fitas corram no mesmo sentido 5\'→3\'', 'Para que a RNA polimerase sintetize proteínas diretamente sobre o DNA ao longo da síntese de ácidos nucleicos', 'Para eliminar os grupos fosfato da espinha dorsal'],
    hint: 'Purinas possuem 2 anéis aromáticos e pirimidinas possuem 1 anel. O que ocorreria se duas purinas pareassem?',
    exp: 'Parear sempre 1 purina (2 anéis) + 1 pirimidina (1 anel) garante largura uniforme de 3 anéis (~2 nm), evitando distorções estéricas na hélice antiparalela 5\'→3\' / 3\'→5\'.'
  },
  // ── Rodada K: Regulação Gênica, Reparo, Epigenética & NMD (14 questões) ──
  {
    cat: 'regulation', diff: 'facil', enem: true,
    q: '[Operon lac · Jacob & Monod] Em Escherichia coli crescendo em meio rico em glicose e lactose simultaneamente, a expressão de lacZYA permanece baixa até a glicose acabar porque:',
    correct: 'Falta o complexo ativador cAMP-CAP devido à inibição da adenilato ciclase (repressão catabólica)',
    distractors: ['A lactose impede a RNA polimerase de reconhecer qualquer promotor na resposta celular ao estímulo metabólico', 'O repressor LacI liga-se irreversivelmente à glicose no operador', 'A proteína cAMP-CAP bloqueia os ribossomos 70S'],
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
    distractors: ['Grampo terminador 3–4 seguido de cauda poli-U causando parada da RNA polimerase na resposta celular ao estímulo metabólico', 'Ligação covalente do holorepressor TrpR ao ribossomo 70S', 'Excisão do íntron trpL por spliceossomo U1–U6'],
    hint: 'Quando o ribossomo cobre o segmento 1 e parte em UGG-UGG, os segmentos 2 e 3 ficam livres para parear.',
    exp: 'O estacionamento nos códons Trp (UGG-UGG) expõe o segmento 2, que pareia com 3 (antiterminador), permitindo à RNA polimerase transcrever trpEDCBA.'
  },
  {
    cat: 'regulation', diff: 'dificil',
    q: '[Operon trp · Acoplamento Procariótico] Caso uma mutação elimine o códon de iniciação AUG de trpL (impedindo a entrada de qualquer ribossomo), qual será a consequência mesmo em ausência de triptofano?',
    correct: 'Atenuação constitutiva (~1%) com formação dos grampos 1–2 e 3–4 terminador',
    distractors: ['Transcrição máxima de trpEDCBA independente de TrpR', 'Formação permanente do antiterminador 2–3', 'Ativação da via de reparo por excisão de nucleotídeo no controle pós-transcricional da expressão gênica'],
    hint: 'Sem ribossomo cobrindo o segmento 1, 1 pareia com 2 e deixa 3 livre para parear com 4.',
    exp: 'Sem tradução acoplada de trpL, a RNA polimerase forma as hastes-alça 1–2 e 3–4 (terminador Rho-independente), desligando o operon.'
  },
  {
    cat: 'regulation', diff: 'facil', enem: true,
    q: '[Reparo de DNA · NER] Pacientes com Xeroderma Pigmentoso desenvolvem queimaduras graves e tumores cutâneos precoces após exposição solar devido a defeitos enzimáticos na via NER, que normalmente remove:',
    correct: 'Dímeros de pirimidina (CPD e 6-4PP) e adutos volumosos que distorcem a dupla-hélice de DNA',
    distractors: ['Bases metiladas fisiológicas em ilhas CpG', 'Quebras cromossômicas durante o crossing-over mitocondrial modulando a taxa transcricional do gene alvo', 'Códons de parada normais na ponta 3\' dos éxons'],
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
    distractors: ['Quando o PTC situa-se nos primeiros 50 nt após o códon AUG inicial (start-proximal) na resposta celular ao estímulo metabólico', 'Quando a cauda poli-A interage normalmente com PABP1 sem EJCs a jusante', 'Em bactérias que acoplam RNA Pol e ribossomo 70S'],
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
    distractors: ['Metabolizadores lentos convertem Codeína 10× mais rápido em Morfina letal na interpretação diagnóstica do painel molecular', 'O alelo *4/*4 bloqueia diretamente a absorção gástrica de paracetamol', 'CYP2D6 atua na degradação nuclear de íntrons U12'],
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
    q: '[Mini-NGS & VCF] Em um painel de sequenciamento germinativo constitucional, uma variante heterozigota patogênica real de alta confiança tende a exibir qual Fração Alélica da Variante (VAF)?',
    correct: 'Próxima a 50% (40–60%)',
    distractors: ['Exatamente 1%, igual ao ruído basal de polimerase', 'Sempre 100% mesmo em heterozigotos assintomáticos', '0% com FILTER = PASS e GQ = 99'],
    hint: 'Em indivíduo diploide heterozigoto (0/1), qual proporção esperada das leituras (reads) carrega o alelo ALT?',
    exp: 'Heterozigotos constitucionais apresentam 1 alelo REF e 1 ALT, produzindo VAF média em torno de 0,50 (~45–55% com boa cobertura DP).'
  },
  {
    cat: 'clinical', diff: 'medio',
    q: '[NGS & Qualidade VCF · Strand Bias] Em uma chamada VCF, uma variante exibe VAF = 42%, porém apenas 12× de cobertura (DP), GQ = 11 e viés de fita SOR = 4,8 (todas as leituras ALT só na fita Forward). A conduta analítica é:',
    correct: 'Classificar como provável artefato técnico (LowQual / Strand Bias), exigindo filtragem QC ou confirmação ortogonal',
    distractors: ['Emitir laudo imediato como variante patogênica Classe 5 definitiva na interpretação diagnóstica do painel molecular', 'Assumir homozigose germinativa pelo valor de SOR > 4', 'Ignorar o filtro DP pois SOR elevado prova ausência de erros'],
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
    distractors: ['Ambiguidade, pois um único códon pode especificar dois aminoácidos distintos', 'Exclusividade espécie-específica, pois cada organismo usa um alfabeto próprio', 'Sobreposição de leitura, em que cada nucleotídeo pertence a três códons vizinhos ao longo da síntese de ácidos nucleicos'],
    hint: 'Lembre que existem 61 códons codificantes para apenas 20 aminoácidos padrão.',
    exp: 'O código genético é degenerado (redundante), não ambíguo: vários códons (especialmente variando na 3ª base, wobble) codificam o mesmo aminoácido (Leucina).'
  },
  {
    cat: 'molecular', diff: 'medio', enem: true,
    q: '[ENEM · Splicing Alternativo] O genoma humano possui cerca de 20 mil genes codificantes, mas produz mais de 100 mil isoformas proteicas distintas. Qual mecanismo pós-transcricional explica essa ampliação do proteoma?',
    correct: 'Splicing alternativo, combinando diferentes éxons de um mesmo pré-RNAm em tecidos distintos',
    distractors: ['Duplicação completa de todos os 46 cromossomos antes de cada ciclo de tradução ribossomal', 'Transcrição reversa contínua de proteínas citoplasmáticas em novas sequências de DNA nuclear', 'Substituição aleatória das bases adenina e timina durante o transporte pelo poro nuclear'],
    hint: 'Pense em como o spliceossomo pode incluir ou excluir éxons-cassete de um mesmo transcrito primário.',
    exp: 'O splicing alternativo gera múltiplos RNAms maduros a partir de um único gene, produzindo isoformas proteicas tecido-específicas.'
  },
  {
    cat: 'molecular', diff: 'facil', enem: true,
    q: '[ENEM · Vacinas de mRNA] As vacinas de RNA mensageiro contra vírus respiratórios entregam às células humanas a sequência codificante de uma proteína viral de superfície. Após a entrada no citoplasma, qual organela lê esse mRNA para sintetizar a proteína antigênica?',
    correct: 'Ribossomos citoplasmáticos, realizando tradução sem integrar o mRNA ao DNA nuclear',
    distractors: ['Lisossomos, que transcrevem o mRNA diretamente em cromossomos durante a leitura da fita molde', 'Complexo de Golgi, que converte mRNA em DNA de fita dupla', 'Peroxissomos, que duplicam o mRNA antes de enviá-lo ao núcleo'],
    hint: 'Considere em qual compartimento celular ocorre a tradução de um RNAm já maduro.',
    exp: 'O mRNA vacinal permanece no citoplasma, onde é traduzido pelos ribossomos 80S em proteína antigênica e depois degradado naturalmente, sem alterar o genoma nuclear.'
  },
  {
    cat: 'mendel', diff: 'facil', enem: true,
    q: '[ENEM · Herança Ligada ao X] O daltonismo vermelho-verde tem herança recessiva ligada ao cromossomo X. Se uma mulher de visão normal cujo pai era daltônico casa-se com um homem de visão normal, qual a probabilidade de um filho homem desse casal ser daltônico?',
    correct: '50%, pois a mãe é heterozigota portadora (XᴰXᵈ) e transmite o alelo daltônico a metade dos filhos homens',
    distractors: ['0%, porque o pai apresenta visão normal e bloqueia a manifestação do cromossomo X materno nos filhos', '100%, pois todo neto de avô daltônico herda obrigatoriamente o cromossomo X mutante sem segregação', '25%, considerando exclusivamente os filhos do sexo masculino nascidos de um casal heterozigoto'],
    hint: 'A mulher herdou obrigatoriamente o cromossomo Xᵈ do pai daltônico; monte o cruzamento XᴰXᵈ × XᴰY apenas para filhos homens (XY).',
    exp: 'Como o pai era XᵈY, a filha de visão normal é XᴰXᵈ. Entre filhos homens (que recebem Y do pai), 50% recebem Xᵈ (daltônico) e 50% Xᴰ (normal).'
  },
  {
    cat: 'pedigree', diff: 'medio', enem: true,
    q: '[ENEM · Análise de Heredograma] Em uma família, dois pais fenotipicamente normais têm uma filha afetada por uma doença metabólica rara. Qual padrão de herança explica diretamente esse achado no heredograma?',
    correct: 'Autossômica recessiva, pois ambos os pais podem ser portadores heterozigotos assintomáticos',
    distractors: ['Autossômica dominante com penetrância completa, que exige ao menos um genitor afetado independentemente do sexo biológico dos descendentes', 'Ligada ao cromossomo Y (holândrica), transmitida exclusivamente de pai para filho', 'Mitocondrial estrita, já que toda prole de mãe normal também seria afetada'],
    hint: 'Quando a característica "pula" uma geração e afeta uma filha de pais saudáveis, pense em portadores heterozigotos.',
    exp: 'Pais normais (Aa × Aa) gerando filha afetada (aa) é a assinatura clássica da herança autossômica recessiva (e exclui XR se o pai é normal).'
  },
  {
    cat: 'popgen', diff: 'medio', enem: true,
    q: '[ENEM · Efeito Gargalo & Conservação] Após um incêndio florestal, uma população de 5.000 felinos foi reduzida a apenas 30 sobreviventes. Mesmo que o número volte a crescer, qual consequência genética persiste por gerações?',
    correct: 'Redução drástica da diversidade alélica e aumento da deriva genética e da homozigose por efeito gargalo',
    distractors: ['Aumento imediato da taxa de mutação direcionada para restaurar exatamente os alelos perdidos no incêndio', 'Eliminação completa de todos os alelos recessivos deletérios na primeira geração após o desastre', 'Estabilização definitiva das frequências alélicas em equilíbrio de Hardy-Weinberg perfeito (p = q = 0,5)'],
    hint: 'Pense no impacto de um tamanho populacional efetivo (Nₑ) muito pequeno sobre alelos raros e deriva.',
    exp: 'O gargalo populacional (bottleneck) causa perda estocástica de alelos raros por deriva genética e eleva o endocruzamento mesmo após recuperação demográfica.'
  }
];
