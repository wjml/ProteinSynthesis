/**
 * assets/js/beta/atlas_extras.js
 * P2 do Atlas Vivo: Glossário Contextual Rápido, Roteiros do Caderno e Cheque Formativo por Capítulo.
 */

import { loadFlashcardsSrs, saveFlashcardsSrs } from './store.js';

let quizBankPromise = null;
let cachedQuizBank = null;
function getQuizBank() {
  if (cachedQuizBank) return Promise.resolve(cachedQuizBank);
  quizBankPromise ||= import('./quiz_bank.js')
    .then((m) => { cachedQuizBank = m.STATIC_QUIZ_BANK || []; return cachedQuizBank; })
    .catch((err) => { quizBankPromise = null; throw err; });
  return quizBankPromise;
}

export const LEITNER_INTERVALS_MS = [
  0,
  1 * 86400000,
  3 * 86400000,
  7 * 86400000,
  14 * 86400000
];

export function advanceLeitnerCard(entry = null, knew = true, nowMs = Date.now()) {
  const prevBox = Math.max(1, Math.min(5, Number(entry?.box) || 1));
  const nextBox = knew ? Math.min(5, prevBox + 1) : 1;
  const interval = LEITNER_INTERVALS_MS[nextBox - 1] || 0;
  return {
    box: nextBox,
    reviews: (Number(entry?.reviews) || 0) + 1,
    lastReviewedAt: nowMs,
    nextReviewAt: knew ? nowMs + interval : nowMs
  };
}

let srsCache = {};
let srsLoaded = false;
loadFlashcardsSrs().then((cards) => {
  if (cards && typeof cards === 'object') srsCache = cards;
  srsLoaded = true;
}).catch(() => { srsLoaded = true; });

function setGlossaryDef(defHost, term, def) {
  if (!defHost) return;
  defHost.hidden = false;
  defHost.textContent = '';
  const strong = document.createElement('strong');
  strong.textContent = `${term}: `;
  defHost.append(strong, document.createTextNode(def));
}

let activeFlashcardKbHandler = null;

export const ATLAS_CHAPTER_ORDER = ['dogma', 'dna', 'rna', 'codons', 'diseases', 'crispr', 'mendel', 'popgen', 'cytogen', 'regulation', 'clinical'];

export const ATLAS_CHAPTER_META = {
  dogma: { num: 1, tag: 'Cap. 1 · Dogma Central', cat: 'molecular', hint: 'Qual a diferença entre Replicação (DNA→DNA), Transcrição (DNA→RNA), Tradução (RNA→Proteína) e Transcrição Reversa (RNA→DNA)?' },
  dna: { num: 2, tag: 'Cap. 2 · DNA', cat: 'molecular', hint: 'O que acontece com o %GC e com as pontes de hidrogênio quando você diminui %A?' },
  rna: { num: 3, tag: 'Cap. 3 · RNA', cat: 'molecular', hint: 'Qual a diferença prática entre excisar íntrons e pular um éxon (splicing alternativo)?' },
  codons: { num: 4, tag: 'Cap. 4 · Códons', cat: 'molecular', hint: 'Quantos códons diferentes levam ao mesmo aminoácido e por que isso protege contra mutações?' },
  diseases: { num: 5, tag: 'Cap. 5 · Patologias', cat: 'molecular', hint: 'Compare como 1 troca de base (HbS), 1 códon de parada (Talassemia) e 1 deleção (ΔF508) afetam a proteína.' },
  crispr: { num: 6, tag: 'Cap. 6 · CRISPR', cat: 'crispr', hint: 'Quando um laboratório prefere reparo por NHEJ em vez de HDR com molde doador?' },
  mendel: { num: 7, tag: 'Cap. 7 · Mendel', cat: 'mendel', hint: 'Qual a diferença entre dominância (mesmo gene) e epistasia (interação entre genes diferentes)?' },
  popgen: { num: 8, tag: 'Cap. 8 · Populações', cat: 'popgen', hint: 'Em que valor de p os heterozigotos (2pq) atingem 50% e por que alelos raros se preservam em Aa?' },
  cytogen: { num: 9, tag: 'Cap. 9 · Citogenética', cat: 'karyotype', hint: 'Por que erro na Meiose I afeta 100% dos gametas, enquanto na Meiose II afeta apenas 50%?' },
  regulation: { num: 10, tag: 'Cap. 10 · Regulação & NMD', cat: 'regulation', hint: 'Diferencie controle negativo/positivo no operon lac, atenuação 2–3 vs 3–4 em trpL, letalidade sintética e a regra 50–55 nt do NMD.' },
  clinical: { num: 11, tag: 'Cap. 11 · Genômica Clínica', cat: 'clinical', hint: 'Compare pró-fármaco (CYP2D6/Codeína) vs eliminação (DPYD/5-FU), interprete VAF/SOR no VCF e diferencie pré-mutação vs mutação completa CGG.' }
};

export const ATLAS_GLOSSARY = {
  dogma: [
    { term: 'Dogma Central (Crick, 1958)', def: 'Descreve o fluxo direcional da informação genética: DNA se replica em DNA, é transcrito em RNA e traduzido em Proteína — nunca de proteína de volta para ácido nucleico.' },
    { term: 'Transcrição Reversa', def: 'Exceção especializada catalisada pela Transcriptase Reversa (em retrovírus como HIV e na Telomerase TERT), sintetizando DNA complementar (cDNA) a partir de um molde de RNA.' },
    { term: 'Compartimentação Eucariótica', def: 'Em eucariotos, Replicação e Transcrição/Splicing ocorrem no Núcleo; o RNAm maduro atravessa o Poro Nuclear para ser traduzido pelos Ribossomos 80S no Citoplasma.' },
    { term: 'Acoplamento Procariótico', def: 'Sem envoltório nuclear, bactérias acoplam Transcrição e Tradução no mesmo compartimento — ribossomos 70S iniciam a tradução do RNAm antes mesmo de a RNA Polimerase terminar.' }
  ],
  dna: [
    { term: "3' e 5'", def: "Extremidades químicas do esqueleto açúcar-fosfato (carbonos 3' e 5' da desoxirribose). As duas fitas correm em direções opostas (antiparalelas)." },
    { term: 'Purinas vs. Pirimidinas', def: 'Purinas (A e G) têm 2 anéis aromáticos; Pirimidinas (T e C) têm 1 anel. Parear sempre 1 purina + 1 pirimidina mantém o diâmetro constante da hélice.' },
    { term: 'Tm (Desnaturação)', def: 'Temperatura em que 50% da dupla-hélice de DNA se separa. Sequências ricas em G≡C (3 pontes H) exigem mais calor para separar do que A=T (2 pontes H).' },
    { term: 'Fragmentos de Okazaki', def: 'Pequenos blocos descontínuos sintetizados na fita tardia (5\'→3\') durante a replicação, depois unidos pela DNA Ligase.' }
  ],
  rna: [
    { term: 'm⁷G (Cap 5\')', def: 'Nucleotídeo metilado adicionado à ponta 5\' do pré-RNAm eucariótico para protegê-lo contra degradação e auxiliar no acoplamento ao ribossomo.' },
    { term: 'Sítios GU–AG & Ponto A', def: 'Extremidades conservadas do íntron (GU e AG) e a Adenina do ponto de ramificação (branch point A), onde o spliceossomo fecha o laço.' },
    { term: 'Laço (Lariat)', def: 'Estrutura circular temporária formada pelo íntron removido durante a reação de splicing antes de ser degradado.' },
    { term: 'Isoforma Proteica', def: 'Versões diferentes de uma proteína geradas a partir de um mesmo gene graças ao splicing alternativo de éxons.' }
  ],
  codons: [
    { term: 'Degeneração (Redundância)', def: 'Existem 61 códons codificantes para 20 aminoácidos — vários códons distintos codificam o mesmo aminoácido (sem ambiguidade).' },
    { term: 'Posição Wobble', def: 'A 3ª base do códon (ponta 3\'), que frequentemente tolera variações sem alterar o aminoácido traduzido.' },
    { term: 'Anticódon', def: 'Trinca complementar no tRNA (3\'→5\') que pareia com o códon do mRNA (5\'→3\') no ribossomo.' },
    { term: 'Prefixo AUG (Início)', def: 'Todo polipeptídeo precisa iniciar em AUG (Metionina); por isso enviamos TAC + códon para visualizar a tradução na Bancada.' }
  ],
  diseases: [
    { term: 'Missense', def: 'Troca de 1 base que substitui um aminoácido por outro (ex.: Glu6Val na anemia falciforme HbS).' },
    { term: 'Nonsense', def: 'Troca pontual que transforma um códon comum em códon de parada prematuro (UAA, UAG ou UGA), encurtando a proteína.' },
    { term: 'Deleção In-Frame (Δ)', def: 'Perda de múltiplo de 3 bases (como 3 nt na Fibrose Cística ΔF508): remove um aminoácido sem deslocar o quadro restante.' },
    { term: 'Hidropatia (KD)', def: 'Escala de Kyte-Doolittle que mede se um aminoácido é hidrofílico (negativo, solúvel em água) ou hidrofóbico (positivo).' }
  ],
  crispr: [
    { term: 'PAM (5\'-NGG-3\')', def: 'Motivo Adjacente ao Protoespaçador obrigatório para a Cas9 reconhecer o alvo; "N" significa qualquer base (A, T, C ou G).' },
    { term: 'DSB (Quebra Dupla Fita)', def: 'Double-Strand Break — corte simultâneo das duas fitas do DNA realizado pela Cas9 exatamente 3 pares de bases antes do PAM.' },
    { term: 'Região Seed (8–10 nt)', def: 'Trecho do RNA guia colado ao PAM onde qualquer erro de pareamento impede o corte; essencial para evitar cortes off-target.' },
    { term: 'NHEJ vs. HDR', def: 'NHEJ junta as pontas rapidamente gerando erros (knockout); HDR usa um molde doador para editar/corrigir a sequência com precisão.' }
  ],
  mendel: [
    { term: 'Notação B_E_', def: 'O sublinhado "_" indica que o segundo alelo pode ser dominante ou recessivo (ex.: B_ inclui tanto BB quanto Bb).' },
    { term: 'Codominância', def: 'Ambos os alelos do heterozigoto se manifestam plenamente ao mesmo tempo (como antígenos A e B no sangue AB).' },
    { term: 'Epistasia', def: 'Quando um gene mascara ou impede a expressão fenotípica de outro gene não-alelo na mesma via (ex.: ee em labradores).' },
    { term: 'Poligenia', def: 'Traços contínuos (altura, peso em peixes, cor de pele) controlados pela soma de vários genes + ambiente.' }
  ],
  popgen: [
    { term: 'p² / 2pq / q²', def: 'Proporções esperadas de homozigotos dominantes (AA), heterozigotos (Aa) e recessivos (aa) em equilíbrio de Hardy-Weinberg.' },
    { term: 'Portador em Rarefações', def: 'Quando q é pequeno (ex.: q=0,01), 2pq (~2%) é quase 200x maior que q² (0,01%), mantendo alelos raros ocultos em heterozigotos saudáveis.' },
    { term: 'Deriva Genética (Ne)', def: 'Oscilação aleatória de frequências alélicas de geração em geração — muito intensa em populações pequenas (baixo tamanho efetivo Ne).' },
    { term: 'Teste χ² (Qui-quadrado)', def: 'Compara frequências observadas com esperadas: χ² > 3,84 (gl=1) aponta desvio significativo do equilíbrio.' }
  ],
  cytogen: [
    { term: 'Euploidia vs. Aneuploidia', def: 'Euploidia (46 cromossomos humanos) = múltiplo exato de n. Aneuploidia = ganho (+1 trissomia) ou perda (−1 monossomia) de cromossomo isolado.' },
    { term: 'ISCN (ex.: 47, XX, +21)', def: 'Nomenclatura padrão de citogenética indicando total cromossômico, par sexual e cromossomo extra ou deletado.' },
    { term: 'Braços p e q / del(5p)', def: 'Braço curto ("p", de petit) e braço longo ("q") separados pelo centrômero. del(5p) indica perda parcial do braço curto do par 5.' },
    { term: 'Hemizigoto', def: 'Indivíduo com apenas 1 cópia de um gene ligado ao cromossomo X (homens XY); basta 1 alelo recessivo para manifestar o fenótipo.' }
  ],
  regulation: [
    { term: 'cAMP-CAP & LacI (lac)', def: 'Ativação positiva por cAMP-CAP em baixa glicose combinada à liberação do repressor LacI pela alolactose.' },
    { term: 'Letalidade Sintética', def: 'Morte seletiva de tumores BRCA⁻/⁻ (sem HR pós-LOH) ao bloquear PARP1/BER, mantendo tecidos BRCA⁺/⁻ viáveis.' },
    { term: 'Imprinting Genômico (15q)', def: 'Expressão monoalélica dependente da origem parental por metilação CpG (SNRPN paterno / UBE3A materno).' },
    { term: 'Regra NMD (50–55 nt)', def: 'Códon de parada prematuro ≥50–55 nt à montante da última junção éxon-éxon retém EJC (−24 nt) e dispara degradação via UPF1.' }
  ],
  clinical: [
    { term: 'Activity Score (CPIC)', def: 'Escore funcional somado dos dois alelos farmacogenéticos (ex.: CYP2D6 *1/*10 = 1,25 NM; *1/*1×N = UM; DPYD *1/HapB3 = 1,5).' },
    { term: 'VAF & Strand Bias (SOR)', def: 'Fração alélica de leituras ALT no NGS (~50% heterozigota germinativa); SOR > 3,5 indica viés de fita (provável artefato).' },
    { term: 'Paradoxo de Sherman (FMR1)', def: 'Pré-mutações CGG (55–200×) expandem para mutação completa (>200×, metilada) somente na transmissão materna.' },
    { term: 'Antecipação Genética', def: 'Agravo clínico e redução da idade de início ao longo das gerações por expansão meiótica de repetições instáveis (HTT, FMR1, DMPK).' }
  ]
};

export function computeNextLeitnerIndex(nextDeck, curTerm, currentIdx, srsCache, now = Date.now()) {
  if (!nextDeck.length || nextDeck.length === 1) return 0;
  const nextDueCount = nextDeck.filter((d) => {
    const s = srsCache[d.term];
    return !s || (s.nextReviewAt || 0) <= now;
  }).length;
  let nextIdx = currentIdx % nextDeck.length;
  if (nextDueCount > 0 && nextIdx >= nextDueCount) nextIdx = 0;
  if (nextDeck[nextIdx]?.term === curTerm) {
    nextIdx = (nextIdx + 1) % (nextDueCount > 0 ? nextDueCount : nextDeck.length);
  }
  return nextIdx;
}

export function renderChapterGlossary(ch) {
  const chipsHost = document.getElementById('atlas-glossary-chips');
  const defHost = document.getElementById('atlas-glossary-def');
  if (!chipsHost || !defHost) return;

  const items = ATLAS_GLOSSARY[ch] || [];
  chipsHost.textContent = '';
  defHost.hidden = true;
  defHost.textContent = '';

  items.forEach((it, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `glossary-chip${idx === 0 ? ' active' : ''}`;
    btn.textContent = it.term;
    btn.addEventListener('click', () => {
      chipsHost.querySelectorAll('.glossary-chip').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      setGlossaryDef(defHost, it.term, it.def);
    });
    chipsHost.appendChild(btn);
  });
  if (items[0]) {
    setGlossaryDef(defHost, items[0].term, items[0].def);
  }

  // Modo Flashcards automático (revisão ativa dos termos do glossário do capítulo ou de todo o Atlas)
  const fcToggle = document.getElementById('atlas-flashcard-toggle');
  const fcStage = document.getElementById('atlas-flashcard-stage');
  if (fcToggle && fcStage) {
    fcStage.hidden = true;
    fcToggle.setAttribute('aria-pressed', 'false');
    fcToggle.classList.remove('active');
    if (chipsHost) chipsHost.hidden = false;

    const allItems = Object.entries(ATLAS_GLOSSARY).flatMap(([k, list]) =>
      list.map((it) => ({ ...it, tag: ATLAS_CHAPTER_META[k]?.tag || k }))
    );
    let scope = 'chapter';
    let idx = 0;
    let flipped = false;

    const getDeck = () => {
      const rawDeck = scope === 'all'
        ? allItems
        : items.map((it) => ({ ...it, tag: ATLAS_CHAPTER_META[ch]?.tag || ch }));
      const now = Date.now();
      return [...rawDeck].sort((a, b) => {
        const sa = srsCache[a.term];
        const sb = srsCache[b.term];
        const dueA = !sa || (sa.nextReviewAt || 0) <= now ? 0 : 1;
        const dueB = !sb || (sb.nextReviewAt || 0) <= now ? 0 : 1;
        if (dueA !== dueB) return dueA - dueB;
        return (sa?.box || 1) - (sb?.box || 1);
      });
    };

    const renderFlashcard = () => {
      const deck = getDeck();
      if (!deck.length) return;
      const cur = deck[idx % deck.length];
      const entry = srsCache[cur.term] || { box: 1, reviews: 0, nextReviewAt: 0 };
      const now = Date.now();
      const dueCount = deck.filter(d => {
        const s = srsCache[d.term];
        return !s || (s.nextReviewAt || 0) <= now;
      }).length;
      const masteredCount = Object.values(srsCache).filter(s => (s?.box || 1) >= 4).length;

      fcStage.textContent = '';

      const top = document.createElement('div');
      top.className = 'wb-section-head';
      top.style.marginBottom = '8px';
      const meta = document.createElement('span');
      meta.className = 'orf-frame-badge mono';
      meta.textContent = `Card ${(idx % deck.length) + 1}/${deck.length} · ${cur.tag} · Caixa ${entry.box}/5 · Pendentes: ${dueCount} · Dominados: ${masteredCount}`;
      const scopeBtn = document.createElement('button');
      scopeBtn.type = 'button';
      scopeBtn.className = 'beta-btn-mini';
      scopeBtn.textContent = scope === 'chapter' ? `Ver todos os ${allItems.length} termos` : 'Apenas este capítulo';
      scopeBtn.addEventListener('click', () => {
        scope = scope === 'chapter' ? 'all' : 'chapter';
        idx = 0;
        flipped = false;
        renderFlashcard();
      });
      top.append(meta, scopeBtn);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `atlas-flashcard${flipped ? ' is-flipped' : ''}`;
      card.setAttribute('aria-label', flipped ? 'Definição do flashcard — clique para virar' : 'Termo do flashcard — clique para ver a definição');
      const sideTag = document.createElement('span');
      sideTag.className = 'fc-side-tag mono';
      sideTag.textContent = flipped ? 'DEFINIÇÃO (clique para voltar)' : 'TERMO (clique para revelar)';
      const body = document.createElement('div');
      body.className = flipped ? 'fc-def' : 'fc-term';
      body.textContent = flipped ? cur.def : cur.term;
      card.append(sideTag, body);
      card.addEventListener('click', () => {
        flipped = !flipped;
        renderFlashcard();
      });

      const actions = document.createElement('div');
      actions.className = 'wb-compare-group';
      actions.style.marginTop = '8px';
      const againBtn = document.createElement('button');
      againBtn.type = 'button';
      againBtn.className = 'beta-btn-mini';
      againBtn.textContent = '↺ Errei (Caixa 1)';
      againBtn.addEventListener('click', () => {
        srsCache[cur.term] = advanceLeitnerCard(srsCache[cur.term], false);
        saveFlashcardsSrs(srsCache);
        idx = computeNextLeitnerIndex(getDeck(), cur.term, idx, srsCache);
        flipped = false;
        renderFlashcard();
      });
      const okBtn = document.createElement('button');
      okBtn.type = 'button';
      okBtn.className = 'beta-btn-mini active';
      okBtn.textContent = entry.box >= 5 ? '✓ Manter Caixa 5 (14d)' : `✓ Acertei → Caixa ${Math.min(5, entry.box + 1)}`;
      okBtn.addEventListener('click', () => {
        srsCache[cur.term] = advanceLeitnerCard(srsCache[cur.term], true);
        saveFlashcardsSrs(srsCache);
        idx = computeNextLeitnerIndex(getDeck(), cur.term, idx, srsCache);
        flipped = false;
        renderFlashcard();
      });
      actions.append(againBtn, okBtn);
      fcStage.append(top, card, actions);
    };

    if (activeFlashcardKbHandler) {
      window.removeEventListener('keydown', activeFlashcardKbHandler);
    }
    activeFlashcardKbHandler = (e) => {
      if (fcStage.hidden || fcStage.offsetParent === null) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        flipped = !flipped;
        renderFlashcard();
      } else if (e.key === '1' && flipped) {
        e.preventDefault();
        const deck = getDeck();
        const cur = deck[idx % Math.max(1, deck.length)];
        if (!cur) return;
        srsCache[cur.term] = advanceLeitnerCard(srsCache[cur.term], false);
        saveFlashcardsSrs(srsCache);
        idx = computeNextLeitnerIndex(getDeck(), cur.term, idx, srsCache);
        flipped = false;
        renderFlashcard();
      } else if (e.key === '2' && flipped) {
        e.preventDefault();
        const deck = getDeck();
        const cur = deck[idx % Math.max(1, deck.length)];
        if (!cur) return;
        srsCache[cur.term] = advanceLeitnerCard(srsCache[cur.term], true);
        saveFlashcardsSrs(srsCache);
        idx = computeNextLeitnerIndex(getDeck(), cur.term, idx, srsCache);
        flipped = false;
        renderFlashcard();
      }
    };
    window.addEventListener('keydown', activeFlashcardKbHandler);

    if (!window._psAtlasSrsClearBound) {
      window._psAtlasSrsClearBound = true;
      window.addEventListener('ps:progress-cleared', () => {
        srsCache = {};
        srsLoaded = false;
      });
    }

    fcToggle.onclick = async () => {
      const opening = fcStage.hidden;
      fcStage.hidden = !opening;
      fcToggle.classList.toggle('active', opening);
      fcToggle.setAttribute('aria-pressed', String(opening));
      if (chipsHost) chipsHost.hidden = opening;
      if (defHost) defHost.hidden = opening;
      if (opening) {
        if (fcToggle.dataset.initialScope === 'all') {
          scope = 'all';
          delete fcToggle.dataset.initialScope;
        }
        if (!srsLoaded) {
          const loaded = await loadFlashcardsSrs();
          if (loaded && typeof loaded === 'object') srsCache = { ...loaded, ...srsCache };
          srsLoaded = true;
        }
        idx = 0;
        flipped = false;
        renderFlashcard();
      }
    };
  }

  // Tooltips clicáveis inline nos parágrafos do capítulo para termos do glossário (idempotente, acento-seguro + siglas 2-3 letras)
  const chapterEl = document.getElementById(`atlas-ch-${ch}`);
  if (chapterEl && !chapterEl.dataset.glossaryLinked) {
    chapterEl.dataset.glossaryLinked = '1';
    const ACRONYM_ALLOW = new Set(['PAM', 'Tm', 'DSB', 'NMD', 'VAF', 'SOR', 'EJC', 'HDR', 'LOH', 'ORF', 'PCR', 'SNP', 'UPD', 'UTR', 'PTC', 'CAP', 'BER', 'NER', 'MMR', 'HR']);
    const keywords = [];
    items.forEach((it) => {
      const cands = new Set();
      const base = it.term.split(/[(:\/]/)[0].trim();
      if (base.length >= 4 || ACRONYM_ALLOW.has(base)) cands.add(base);
      const paren = it.term.match(/\(([^)]+)\)/);
      if (paren && paren[1]) {
        const inner = paren[1].split(/[·,;]/)[0].trim();
        if (ACRONYM_ALLOW.has(inner) || inner.length >= 5) cands.add(inner);
      }
      cands.forEach((word) => keywords.push({ item: it, word, caseSensitive: word.length <= 3 }));
    });
    keywords.sort((a, b) => b.word.length - a.word.length);
    const paras = chapterEl.querySelectorAll('p.atlas-lead, .concept-card p');
    paras.forEach((p) => {
      keywords.forEach(({ item, word, caseSensitive }) => {
        const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let re;
        try {
          re = new RegExp(`(?<![\\p{L}\\p{N}])(${escaped})(?![\\p{L}\\p{N}])`, caseSensitive ? 'u' : 'iu');
        } catch {
          re = new RegExp(`\\b(${escaped})\\b`, caseSensitive ? '' : 'i');
        }
        for (const node of [...p.childNodes]) {
          if (node.nodeType !== 3) continue;
          const m = node.nodeValue.match(re);
          if (!m) continue;
          const idx = m.index;
          const before = document.createTextNode(node.nodeValue.slice(0, idx));
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'glossary-inline-term';
          btn.title = `${item.term}: ${item.def}`;
          btn.textContent = m[0];
          btn.addEventListener('click', () => {
            setGlossaryDef(defHost, item.term, item.def);
            defHost.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
          const after = document.createTextNode(node.nodeValue.slice(idx + m[0].length));
          p.insertBefore(before, node);
          p.insertBefore(btn, node);
          p.insertBefore(after, node);
          p.removeChild(node);
          break;
        }
      });
    });
  }
}

export function createQuickCheckController({ onSolved, solvedSet } = {}) {
  const promptEl = document.getElementById('atlas-qc-prompt');
  const optsHost = document.getElementById('atlas-qc-opts');
  const fbEl = document.getElementById('atlas-qc-fb');
  const nextBtn = document.getElementById('atlas-qc-next');
  const diffEl = document.getElementById('atlas-qc-diff');
  const progEl = document.getElementById('atlas-qc-progress');
  let curCh = 'dogma';
  let cursor = 0;

  const updateProgressBadge = () => {
    if (progEl && solvedSet) {
      const done = solvedSet.size;
      progEl.textContent = done >= ATLAS_CHAPTER_ORDER.length
        ? `${done}/${ATLAS_CHAPTER_ORDER.length} concluídos ✓`
        : `${done}/${ATLAS_CHAPTER_ORDER.length} check-ups`;
    }
  };

  const renderForChapter = (ch) => {
    curCh = ch || curCh;
    if (!promptEl || !optsHost || !fbEl) return;
    if (!cachedQuizBank) {
      const targetCh = curCh;
      getQuizBank().then(() => {
        if (curCh === targetCh) renderForChapter(targetCh);
      }).catch(() => {});
      return;
    }

    const bank = cachedQuizBank;
    const meta = ATLAS_CHAPTER_META[curCh] || ATLAS_CHAPTER_META.dogma;
    const catTarget = meta.cat;
    // Filtra questões mais aderentes ao capítulo quando possível
    let pool = bank.filter(q => q.cat === catTarget);
    if (curCh === 'dogma') {
      const dogPool = pool.filter(q => /dogma|replicação|transcrição|tradução|ribossomo|polimerase/i.test(q.q));
      if (dogPool.length) pool = dogPool;
    } else if (curCh === 'dna') {
      const dnaPool = pool.filter(q => /Chargaff|antiparalel|hidrogênio|purin|pirimidin|desoxirribose|Okazaki|helicase|semiconservat|Tm|pontes/i.test(q.q));
      if (dnaPool.length) pool = dnaPool;
    } else if (curCh === 'crispr') {
      const crPool = bank.filter(q => q.cat === 'crispr' || /\b(CRISPR|Cas9|Cas12a|PAM|NHEJ|HDR)\b/i.test(q.q));
      if (crPool.length) pool = crPool;
    } else if (curCh === 'cytogen') {
      pool = bank.filter(q => q.cat === 'karyotype' || q.cat === 'pedigree');
    } else if (curCh === 'diseases') {
      const disPool = pool.filter(q => /falciforme|talassemia|missense|nonsense|frameshift/i.test(q.q));
      if (disPool.length) pool = disPool;
    } else if (curCh === 'rna') {
      const rnaPool = pool.filter(q => /RNA|íntrons|splicing|anticódon|tradução/i.test(q.q));
      if (rnaPool.length) pool = rnaPool;
    } else if (curCh === 'codons') {
      const codPool = pool.filter(q => /códon|AUG|degenerado|universal|aminoácido/i.test(q.q));
      if (codPool.length) pool = codPool;
    } else if (curCh === 'regulation') {
      pool = bank.filter(q => q.cat === 'regulation');
    } else if (curCh === 'clinical') {
      pool = bank.filter(q => q.cat === 'clinical');
    }
    if (!pool.length) pool = bank;
    // Adapta dificuldade do Cheque Rápido conforme a camada pedagógica ativa
    const activeLayer = document.body?.getAttribute('data-layer');
    if (activeLayer === 'basic') {
      const easyPool = pool.filter(q => q.diff === 'facil');
      if (easyPool.length) pool = easyPool;
    } else if (activeLayer === 'intermediate') {
      const midPool = pool.filter(q => q.diff === 'medio');
      if (midPool.length) pool = midPool;
    } else if (activeLayer === 'advanced') {
      const hardPool = pool.filter(q => q.diff === 'dificil');
      if (hardPool.length) pool = hardPool;
    }

    const item = pool[cursor % pool.length];
    const diffLabel = { facil: 'Básico', medio: 'Intermediário', dificil: 'Difícil' }[item.diff] || 'Geral';
    if (diffEl) diffEl.textContent = diffLabel;
    updateProgressBadge();

    const opts = [item.correct, ...item.distractors];
    for (let k = opts.length - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [opts[k], opts[j]] = [opts[j], opts[k]];
    }
    const ansIdx = opts.indexOf(item.correct);

    promptEl.textContent = item.q;
    optsHost.textContent = '';
    optsHost.dataset.answered = '0';
    fbEl.hidden = true;
    fbEl.textContent = '';

    opts.forEach((opt, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eval-opt-btn';
      b.textContent = opt;
      b.addEventListener('click', () => {
        if (optsHost.dataset.answered === '1') return;
        optsHost.dataset.answered = '1';
        const ok = i === ansIdx;
        b.classList.add(ok ? 'is-right' : 'is-wrong');
        if (!ok) optsHost.querySelectorAll('.eval-opt-btn')[ansIdx]?.classList.add('is-right');
        if (ok && onSolved) {
          onSolved(curCh);
          updateProgressBadge();
        }
        fbEl.hidden = false;
        fbEl.textContent = '';
        const span = document.createElement('span');
        span.textContent = ok
          ? `Correto! ${item.exp || ''}`
          : `Gabarito: ${item.correct}. ${item.exp || ''}`;
        fbEl.appendChild(span);
        if (!ok) {
          const rev = document.createElement('button');
          rev.type = 'button';
          rev.className = 'beta-btn-mini';
          rev.style.marginLeft = '10px';
          rev.textContent = 'Rever experimento ↑';
          rev.addEventListener('click', () => {
            document.querySelector(`#atlas-ch-${curCh} .inline-experiment-card`)
              ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
          fbEl.appendChild(rev);
        }
      });
      optsHost.appendChild(b);
    });
  };

  nextBtn?.addEventListener('click', () => {
    cursor++;
    renderForChapter(curCh);
  });

  return { renderForChapter, updateProgressBadge };
}
