/**
 * assets/js/beta/evaluation_studio.js
 * Controlador modular de Avaliação & Docente (Banco de 121 questões + 7 geradores dinâmicos,
 * Dicas, Caderno de Erros, Maestria persistente em IndexedDB e Gerador de Provas A4 Aluno/Professor).
 */

import { analyzeLocal, generateRandomCodingDna } from './bio.js';
import { getPref, setPref, saveMastery, loadMastery } from './store.js';
import { PEDIGREE_PATTERNS, renderPedigreeSvg, KARYOTYPE_CONDITIONS, DENVER_GROUPS } from './labs_extra.js';
import { STATIC_QUIZ_BANK, buildDynamicQuizItem, getQuizHint } from './quiz_bank.js';
import { ATLAS_CHAPTER_META } from './atlas_extras.js';
import { renderKaryotypePreviewPairs } from './visuals_labs.js';
import { renderQrCodeSvg } from './qrcode_svg.js';

const $ = (id) => document.getElementById(id);

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

const CAT_LABELS = {
  enem: 'Estilo ENEM',
  molecular: 'Genética Molecular',
  crispr: 'CRISPR & Biotecnologia',
  mendel: 'Genética Mendeliana',
  pedigree: 'Heredogramas',
  popgen: 'Genética Populacional',
  karyotype: 'Cariótipo'
};
const DIFF_LABELS = { facil: 'Fácil', medio: 'Média', dificil: 'Difícil' };

const shuffleList = (arr) => {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

let cachedDocenteBank = null;

function buildDocenteQuestions(count, axis) {
  const pickRand = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const axisCycle = axis === 'mixed'
    ? ['molecular', 'mendel', 'popgen', 'pedigree', 'karyotype', 'crispr']
    : [axis];

  const items = [];
  for (let i = 0; i < count; i++) {
    const kind = axisCycle[i % axisCycle.length];
    if (kind === 'mendel') {
      const pairs = [
        ['Aa', 'Aa', 'dominância completa', '3:1 (75% dom. : 25% rec.) · Genótipos 1 AA : 2 Aa : 1 aa'],
        ['Aa', 'aa', 'dominância completa (cruzamento-teste)', '1:1 (50% dom. : 50% rec.) · Genótipos 1 Aa : 1 aa'],
        ['AaBb', 'AaBb', 'segregação independente', '9:3:3:1 (9 A_B_ : 3 A_bb : 3 aaB_ : 1 aabb)'],
        ['Iᴬi', 'Iᴮi', 'codominância (Sistema ABO)', '25% AB (IᴬIᴮ) : 25% A (Iᴬi) : 25% B (Iᴮi) : 25% O (ii)'],
        ['BbEe', 'BbEe', 'epistasia recessiva (Labrador)', '9 Preto (B_E_) : 3 Chocolate (bbE_) : 4 Dourado (__ee)']
      ];
      const pick = pickRand(pairs);
      items.push({
        kind,
        text: `[BNCC EM13CNT205 · Mendel] Determine as proporções genotípicas e fenotípicas esperadas no cruzamento ${pick[0]} × ${pick[1]} (${pick[2]}).`,
        keyText: `Cruzamento ${pick[0]} × ${pick[1]} → ${pick[3]}`
      });
    } else if (kind === 'popgen') {
      const q = pickRand([0.1, 0.2, 0.25, 0.3, 0.4]);
      const p = Number((1 - q).toFixed(2));
      const N = pickRand([500, 1000, 2000]);
      items.push({
        kind,
        text: `[BNCC EM13CNT205 · Hardy-Weinberg] Em uma população em equilíbrio com q = ${q}, calcule p, p², 2pq (portadores) e q² em ${N.toLocaleString('pt-BR')} indivíduos.`,
        keyText: `p=${p}, q=${q} → AA=${Math.round(p * p * N)}, Aa=${Math.round(2 * p * q * N)}, aa=${Math.round(q * q * N)}`
      });
    } else if (kind === 'pedigree') {
      const patKey = pickRand(['AR', 'AD', 'XR', 'MT']);
      const pat = PEDIGREE_PATTERNS[patKey];
      items.push({
        kind,
        patKey,
        text: '[BNCC EM13CNT201 · Heredogramas] Analise o heredograma abaixo, identifique o padrão de herança mais provável e justifique com critérios genealógicos:',
        keyText: `${pat.name}: ${pat.desc}`
      });
    } else if (kind === 'karyotype') {
      const kKey = pickRand(['down', 'edwards', 'patau', 'turner', 'klinefelter', 'criduchat', 'philadelphia', 'robertsonian']);
      const cond = KARYOTYPE_CONDITIONS[kKey] || KARYOTYPE_CONDITIONS.down;
      items.push({
        kind,
        cond,
        text: `[BNCC EM13CNT201 · Citogenética] A partir dos cromossomos destacados e da fórmula ISCN "${cond.iscn}", identifique a condição clínica e explique o mecanismo cromossômico envolvido:`,
        keyText: `${cond.name} (${cond.iscn}): ${cond.desc}`
      });
    } else if (kind === 'crispr') {
      const isCas12a = Math.random() < 0.4;
      items.push({
        kind,
        text: isCas12a
          ? '[BNCC EM13CNT304 · CRISPR] Compare as nucleases SpCas9 e LbCas12a quanto ao motivo PAM, extremidades do corte (cego vs. 5\'-overhang) e indique quando escolher NHEJ ou HDR.'
          : '[BNCC EM13CNT304 · CRISPR] Em um protocolo de edição gênica com SpCas9 (PAM 5\'-NGG-3\'), explique a função do sgRNA (região Seed) e por que mutações silenciosas no PAM evitam reclivagem após HDR.',
        keyText: isCas12a
          ? 'SpCas9: PAM 5\'-NGG-3\', DSB cego (-3 pb); LbCas12a: PAM 5\'-TTTV-3\', corte escalonado 5\'-overhang. NHEJ → knockout (indels); HDR → edição precisa c/ molde.'
          : 'Seed (8–10 nt proximais ao PAM) controla especificidade do R-loop; mutar silenciosamente o PAM no molde HDR impede nova clivagem pela Cas9 sem alterar o aminoácido.'
      });
    } else {
      const dna = generateRandomCodingDna(5);
      const sol = analyzeLocal(dna);
      const aaStr = sol.protein.map(p => p.abbr).join('-') || 'Sem tradução';
      items.push({
        kind: 'molecular',
        dna,
        text: `[BNCC EM13CNT201 · Molecular] Transcreva (5'→3') e traduza (N→C) a fita molde de DNA (3'→5'): ${dna}`,
        keyText: `DNA 3'-${dna}-5' → RNAm 5'-${sol.mrna}-3' → Proteína: ${aaStr} (${sol.biochemistry.lengthAa} aa · GC ${sol.gcPercent}%)`
      });
    }
  }
  return items;
}

function permuteFormB(items) {
  if (items.length <= 1) return [...items];
  // Rotação + inversão determinística para garantir ordem anti-cola distinta da Prova A
  const rev = [...items].reverse();
  if (rev.length > 2 && rev[0] === items[0]) {
    rev.push(rev.shift());
  }
  return rev;
}

function renderQuestionLi(item, isStudent) {
  const li = document.createElement('li');
  if (item.kind === 'pedigree') {
    const pTxt = document.createElement('div');
    pTxt.textContent = item.text;
    const svgWrap = document.createElement('div');
    svgWrap.className = 'docente-svg-embed';
    svgWrap.appendChild(renderPedigreeSvg(item.patKey, { showGenotypes: false, showCarriers: false }));
    li.append(pTxt, svgWrap);
  } else if (item.kind === 'karyotype') {
    const pTxt = document.createElement('div');
    pTxt.textContent = item.text;
    const svgWrap = document.createElement('div');
    svgWrap.className = 'docente-svg-embed quiz-karyo-preview';
    renderKaryotypePreviewPairs(svgWrap, item.cond, DENVER_GROUPS, 0.78);
    li.append(pTxt, svgWrap);
  } else {
    li.textContent = item.text;
  }
  if (isStudent) {
    const lines = document.createElement('div');
    lines.className = 'docente-answer-lines';
    lines.append(document.createElement('span'), document.createElement('span'));
    li.appendChild(lines);
  }
  return li;
}

export function generateDocenteList(forceReshuffle = false) {
  const count = Math.max(1, Math.min(10, Number($('docente-count')?.value) || 4));
  const axis = $('docente-axis')?.value || 'mixed';
  const version = $('docente-version')?.value || 'professor';
  const formType = $('docente-form-type')?.value || 'A';
  const includeQr = $('docente-qr-toggle') ? Boolean($('docente-qr-toggle').checked) : true;
  const isStudent = version === 'student';
  const school = ($('docente-school')?.value || '').trim();
  const teacher = ($('docente-teacher')?.value || '').trim();
  const turma = ($('docente-class')?.value || '').trim();

  if ($('docente-version-badge')) {
    const fTag = formType === 'AB' ? 'Tipos A + B' : `Tipo ${formType}`;
    $('docente-version-badge').textContent = `${isStudent ? 'Versão Aluno' : 'Versão Professor'} · ${fTag}`;
  }
  const preview = $('docente-preview');
  if (!preview) return;
  preview.textContent = '';

  if (forceReshuffle || !cachedDocenteBank || cachedDocenteBank.count !== count || cachedDocenteBank.axis !== axis) {
    cachedDocenteBank = { count, axis, items: buildDocenteQuestions(count, axis) };
  }

  const forms = formType === 'AB'
    ? [{ code: 'A', items: cachedDocenteBank.items }, { code: 'B', items: permuteFormB(cachedDocenteBank.items) }]
    : [{ code: formType, items: formType === 'B' ? permuteFormB(cachedDocenteBank.items) : cachedDocenteBank.items }];

  const activeSeq = String($('wb-dna-input')?.value || '').toUpperCase().replace(/[^ATCG]/g, '').slice(0, 48);
  const firstMol = cachedDocenteBank.items.find(it => it.dna)?.dna || activeSeq;
  const baseOrigin = (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null')
    ? `${window.location.origin}${window.location.pathname}`
    : 'https://proteinsynthesis.app/beta';
  const qrUrl = firstMol
    ? `${baseOrigin}?mode=workbench&seq=${firstMol}`
    : `${baseOrigin}?mode=evaluation`;

  const answerKeys = [];

  forms.forEach((form, fIdx) => {
    const sheet = document.createElement('div');
    sheet.className = fIdx > 0 ? 'docente-form-sheet is-page-break' : 'docente-form-sheet';

    const examHead = document.createElement('div');
    examHead.className = 'docente-exam-head';
    const metaBox = document.createElement('div');
    metaBox.className = 'docente-head-meta';
    const formPill = document.createElement('div');
    formPill.className = 'docente-form-pill mono';
    formPill.textContent = `CADERNO TIPO ${form.code}`;
    metaBox.appendChild(formPill);

    const appendMetaField = (parent, label, value, fallback) => {
      const st = document.createElement('strong');
      st.textContent = label;
      parent.appendChild(st);
      parent.appendChild(document.createTextNode(` ${value || fallback}`));
    };
    appendMetaField(metaBox, 'Instituição:', school, '____________________________');
    metaBox.appendChild(document.createTextNode(' \u00A0·\u00A0 '));
    appendMetaField(metaBox, 'Professor(a):', teacher, '______________________');
    metaBox.appendChild(document.createTextNode(' \u00A0·\u00A0 '));
    appendMetaField(metaBox, 'Turma:', turma, '____________');
    metaBox.appendChild(document.createElement('br'));
    appendMetaField(metaBox, 'Aluno(a):', '', '________________________________________');
    metaBox.appendChild(document.createTextNode(' \u00A0·\u00A0 '));
    appendMetaField(metaBox, 'Data:', '', '____/____/______');
    metaBox.appendChild(document.createTextNode(' \u00A0·\u00A0 '));
    appendMetaField(metaBox, 'Nota:', '', '______');

    examHead.appendChild(metaBox);

    if (includeQr) {
      const qrBox = document.createElement('div');
      qrBox.className = 'docente-qr-box';
      qrBox.appendChild(renderQrCodeSvg(qrUrl, { px: 76, quiet: 2, ariaLabel: `QR Code da Prova Tipo ${form.code} para abrir na Bancada` }));
      const cap = document.createElement('span');
      cap.className = 'mono';
      cap.textContent = `Tipo ${form.code} · Bancada`;
      qrBox.appendChild(cap);
      examHead.appendChild(qrBox);
    }
    sheet.appendChild(examHead);

    const title = document.createElement('h3');
    title.textContent = `Lista de Exercícios A4 (Tipo ${form.code}) — Genética & Biologia Molecular (${count} questões · BNCC EM13CNT201 / EM13CNT205)`;
    sheet.appendChild(title);

    const ol = document.createElement('ol');
    const keyOl = document.createElement('ol');
    form.items.forEach((item) => {
      ol.appendChild(renderQuestionLi(item, isStudent));
      const kLi = document.createElement('li');
      kLi.className = 'mono';
      kLi.textContent = item.keyText;
      keyOl.appendChild(kLi);
    });
    sheet.appendChild(ol);
    preview.appendChild(sheet);
    answerKeys.push({ code: form.code, keyOl });
  });

  if (!isStudent) {
    const keyWrap = document.createElement('div');
    keyWrap.className = 'docente-answer-key';
    const keyTitle = document.createElement('h4');
    keyTitle.textContent = 'Gabarito Docente Completo (Página Separada na Impressão A4)';
    keyWrap.appendChild(keyTitle);
    answerKeys.forEach(({ code, keyOl }) => {
      if (answerKeys.length > 1) {
        const sub = document.createElement('h5');
        sub.className = 'mono';
        sub.style.margin = '10px 0 4px';
        sub.textContent = `Gabarito — Caderno Tipo ${code}`;
        keyWrap.appendChild(sub);
      }
      keyWrap.appendChild(keyOl);
    });
    preview.appendChild(keyWrap);
  }
}

export function initEvaluationStudio({
  setLayer,
  setMode,
  selectAtlasChapter,
  getSolvedQuizSet,
  exportMarkdownReport
}) {
  // Painel Docente A4
  $('docente-axis')?.addEventListener('change', () => generateDocenteList(true));
  $('docente-generate-btn')?.addEventListener('click', () => generateDocenteList(true));
  $('docente-version')?.addEventListener('change', () => generateDocenteList(false));
  $('docente-form-type')?.addEventListener('change', () => generateDocenteList(false));
  $('docente-qr-toggle')?.addEventListener('change', () => generateDocenteList(false));
  $('docente-count')?.addEventListener('change', () => generateDocenteList(true));
  ['docente-school', 'docente-teacher', 'docente-class'].forEach(id => $(id)?.addEventListener('input', () => generateDocenteList(false)));
  $('docente-print-btn')?.addEventListener('click', () => window.print());
  $('docente-export-md')?.addEventListener('click', exportMarkdownReport);
  generateDocenteList(true);

  // Modo Desafio Multi-Categoria (121 questões revisadas + 7 geradores dinâmicos visuais)
  let quizIdx = 0;
  let quizScore = 0;
  let quizTotal = 0;
  let quizLives = 3;
  let quizStreak = 0;
  const axisStats = {};
  let bestScore = Number(getPref('proteinSynthesis.betaQuizBest', '0')) || 0;
  if ($('quiz-best-badge')) $('quiz-best-badge').textContent = `Recorde: ${bestScore}`;

  const updateMasteryBadge = () => {
    const totals = Object.values(axisStats).reduce((acc, v) => ({ ok: acc.ok + (v.ok || 0), tot: acc.tot + (v.tot || 0) }), { ok: 0, tot: 0 });
    const badge = $('quiz-mastery-badge');
    if (badge && totals.tot > 0) {
      badge.hidden = false;
      badge.textContent = `Maestria: ${Math.round((totals.ok / totals.tot) * 100)}% (${totals.ok}/${totals.tot})`;
    }
    if ($('quiz-axis-stats') && totals.tot > 0) {
      $('quiz-axis-stats').textContent = Object.entries(axisStats).map(([k, v]) => `${CAT_LABELS[k] || k}: ${v.ok}/${v.tot}`).join(' | ');
    }
  };
  loadMastery().then((saved) => {
    if (!saved) return;
    if (saved.bestScore && saved.bestScore > bestScore) {
      bestScore = saved.bestScore;
      if ($('quiz-best-badge')) $('quiz-best-badge').textContent = `Recorde: ${bestScore}`;
    }
    if (saved.axisStats && typeof saved.axisStats === 'object') {
      Object.entries(saved.axisStats).forEach(([k, v]) => { axisStats[k] = { ok: v.ok || 0, tot: v.tot || 0 }; });
      updateMasteryBadge();
    }
  });

  let mistakesQueue = safeJsonParse(getPref('proteinSynthesis.quizMistakes', '[]'), []);
  let reviewMistakesMode = false;
  let currentQuizItem = null;

  const syncMistakesButton = () => {
    const btn = $('quiz-review-mistakes-btn');
    if (!btn) return;
    btn.hidden = mistakesQueue.length === 0 && !reviewMistakesMode;
    btn.classList.toggle('active', reviewMistakesMode);
    btn.innerHTML = reviewMistakesMode
      ? `<i class="fas fa-times" aria-hidden="true"></i> Sair da Revisão (${mistakesQueue.length})`
      : `<i class="fas fa-redo" aria-hidden="true"></i> Revisar Erros (${mistakesQueue.length})`;
  };
  syncMistakesButton();

  let staticDeck = [];
  const rebuildStaticDeck = () => {
    const cat = $('beta-quiz-cat')?.value || 'all';
    const diff = $('beta-quiz-diff')?.value || 'all';
    let filtered = STATIC_QUIZ_BANK.filter(q =>
      (cat === 'all' || (cat === 'enem' ? Boolean(q.enem) : q.cat === cat)) &&
      (diff === 'all' || q.diff === diff)
    );
    if (!filtered.length && diff !== 'all') {
      filtered = STATIC_QUIZ_BANK.filter(q => (cat === 'all' || (cat === 'enem' ? Boolean(q.enem) : q.cat === cat)));
    }
    staticDeck = shuffleList(filtered);
  };
  rebuildStaticDeck();

  const renderQuiz = () => {
    const mode = $('beta-quiz-mode')?.value || 'practice';
    const cat = $('beta-quiz-cat')?.value || 'all';
    const diff = $('beta-quiz-diff')?.value || 'all';
    if ($('quiz-lives-badge')) {
      $('quiz-lives-badge').hidden = mode !== 'survival';
      $('quiz-lives-badge').textContent = '♥'.repeat(Math.max(0, quizLives)) || 'Fim de Jogo';
    }

    let item;
    if (reviewMistakesMode && mistakesQueue.length > 0) {
      const saved = mistakesQueue[quizIdx % mistakesQueue.length];
      const opts = shuffleList([saved.correct, ...saved.distractors]);
      item = {
        cat: saved.cat,
        diff: saved.diff,
        isDynamic: false,
        isReview: true,
        q: saved.q,
        opts,
        ans: opts.indexOf(saved.correct),
        hint: saved.hint || '',
        exp: saved.exp || ''
      };
    } else {
      if (reviewMistakesMode && !mistakesQueue.length) {
        reviewMistakesMode = false;
        syncMistakesButton();
      }
      const useDynamic = !staticDeck.length || (cat !== 'enem' && quizIdx % 4 === 3);
      if (useDynamic) {
        item = buildDynamicQuizItem(cat, diff);
      } else {
        const raw = staticDeck[quizIdx % staticDeck.length];
        const opts = shuffleList([raw.correct, ...raw.distractors]);
        item = {
          cat: raw.cat,
          diff: raw.diff,
          isDynamic: false,
          q: raw.q,
          opts,
          ans: opts.indexOf(raw.correct),
          hint: raw.hint || '',
          exp: raw.exp
        };
      }
    }
    if (!item) return;
    currentQuizItem = item;
    if ($('eval-hint')) {
      $('eval-hint').hidden = true;
      $('eval-hint').textContent = '';
    }

    if ($('quiz-meta-badge')) {
      const poolLen = staticDeck.length || STATIC_QUIZ_BANK.length;
      const srcTag = item.isReview
        ? `Caderno de Erros (${mistakesQueue.length})`
        : (item.isDynamic ? 'Gerada ao vivo' : `Banco (${poolLen})`);
      $('quiz-meta-badge').textContent = `${CAT_LABELS[item.cat] || item.cat} · ${DIFF_LABELS[item.diff] || 'Média'} · ${srcTag}`;
    }

    const visHost = $('eval-visual-host');
    if (visHost) {
      visHost.textContent = '';
      if (typeof item.renderVisual === 'function') {
        item.renderVisual(visHost);
        visHost.hidden = false;
      } else {
        visHost.hidden = true;
      }
    }

    if ($('eval-case-prompt')) $('eval-case-prompt').textContent = item.q;
    const optsHost = $('eval-options');
    if (!optsHost) return;
    optsHost.textContent = '';
    if ($('eval-feedback')) $('eval-feedback').hidden = true;
    item.opts.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eval-opt-btn';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        if (optsHost.dataset.answered === '1' || (mode === 'survival' && quizLives <= 0)) return;
        optsHost.dataset.answered = '1';
        quizTotal++;
        const ok = i === item.ans;
        axisStats[item.cat] = axisStats[item.cat] || { ok: 0, tot: 0 };
        axisStats[item.cat].tot++;
        if (ok) {
          quizScore++;
          quizStreak++;
          axisStats[item.cat].ok++;
          const mIdx = mistakesQueue.findIndex(m => m.q === item.q);
          if (mIdx >= 0) {
            mistakesQueue.splice(mIdx, 1);
            setPref('proteinSynthesis.quizMistakes', JSON.stringify(mistakesQueue));
            syncMistakesButton();
          }
          if (quizScore > bestScore) {
            bestScore = quizScore;
            setPref('proteinSynthesis.betaQuizBest', String(bestScore));
            if ($('quiz-best-badge')) $('quiz-best-badge').textContent = `Recorde: ${bestScore}`;
          }
        } else {
          quizStreak = 0;
          if (!mistakesQueue.some(m => m.q === item.q)) {
            mistakesQueue.push({
              cat: item.cat,
              diff: item.diff,
              q: item.q,
              correct: item.opts[item.ans],
              distractors: item.opts.filter((_o, idx2) => idx2 !== item.ans),
              hint: item.hint || '',
              exp: item.exp || ''
            });
            if (mistakesQueue.length > 30) mistakesQueue.shift();
            setPref('proteinSynthesis.quizMistakes', JSON.stringify(mistakesQueue));
            syncMistakesButton();
          }
          if (mode === 'survival') {
            quizLives--;
            if ($('quiz-lives-badge')) $('quiz-lives-badge').textContent = '♥'.repeat(Math.max(0, quizLives)) || 'Fim de Jogo';
          }
        }
        const stBadge = $('quiz-streak-badge');
        if (stBadge) {
          stBadge.hidden = quizStreak < 2;
          stBadge.textContent = `Combo ×${quizStreak}`;
          stBadge.classList.remove('is-pop');
          void stBadge.offsetWidth;
          if (quizStreak >= 2) stBadge.classList.add('is-pop');
        }
        btn.classList.add(ok ? 'is-right' : 'is-wrong');
        if (!ok) {
          optsHost.querySelectorAll('.eval-opt-btn')[item.ans]?.classList.add('is-right');
        }
        if ($('quiz-score-badge')) $('quiz-score-badge').textContent = `Acertos: ${quizScore} / ${quizTotal}`;
        updateMasteryBadge();
        const solvedSet = getSolvedQuizSet?.();
        saveMastery({ bestScore, axisStats, atlasSolved: solvedSet ? [...solvedSet] : [] });
        const fbBox = $('eval-feedback');
        if (fbBox) {
          fbBox.hidden = false;
          const expSuffix = item.exp ? ` — ${item.exp}` : '';
          const overSuffix = mode === 'survival' && quizLives <= 0 ? ' Vidas esgotadas — altere o modo ou clique em Próxima Questão para reiniciar.' : '';
          fbBox.textContent = ok
            ? `Resposta correta!${expSuffix}`
            : `Incorreto. Gabarito: ${item.opts[item.ans]}.${expSuffix}${overSuffix}`;
          if (!ok) {
            const catToAtlas = {
              molecular: 'dogma', dogma: 'dogma', dna: 'dna', rna: 'rna', codons: 'codons',
              mutacoes: 'diseases', crispr: 'crispr', mendel: 'mendel',
              popgen: 'popgen', pedigree: 'cytogen', karyotype: 'cytogen', citogenetica: 'cytogen'
            };
            const targetCh = catToAtlas[item.cat];
            if (targetCh && ATLAS_CHAPTER_META[targetCh]) {
              const revBtn = document.createElement('button');
              revBtn.type = 'button';
              revBtn.className = 'beta-btn-mini';
              revBtn.style.marginLeft = '10px';
              revBtn.textContent = `📖 Revisar ${ATLAS_CHAPTER_META[targetCh].tag}`;
              revBtn.addEventListener('click', () => {
                setMode('atlas');
                selectAtlasChapter?.(targetCh);
              });
              fbBox.appendChild(revBtn);
            }
          }
        }
      });
      optsHost.appendChild(btn);
    });
    optsHost.dataset.answered = '0';
  };

  const resetQuizCounters = () => {
    quizLives = 3;
    quizScore = 0;
    quizTotal = 0;
    quizStreak = 0;
    if ($('quiz-score-badge')) $('quiz-score-badge').textContent = 'Acertos: 0 / 0';
    const sb = $('quiz-streak-badge');
    if (sb) { sb.hidden = true; sb.textContent = 'Sequência: 0'; }
  };

  $('beta-quiz-mode')?.addEventListener('change', () => { resetQuizCounters(); quizIdx = 0; rebuildStaticDeck(); renderQuiz(); });
  $('beta-quiz-cat')?.addEventListener('change', () => { quizIdx = 0; rebuildStaticDeck(); renderQuiz(); });
  $('beta-quiz-diff')?.addEventListener('change', () => { quizIdx = 0; rebuildStaticDeck(); renderQuiz(); });

  const applyQuizPreset = (layer, diff, activeId) => {
    setLayer(layer);
    if ($('beta-quiz-diff')) $('beta-quiz-diff').value = diff;
    ['quiz-preset-em', 'quiz-preset-grad', 'quiz-preset-pos'].forEach(id => $(id)?.classList.toggle('active', id === activeId));
    quizIdx = 0;
    rebuildStaticDeck();
    renderQuiz();
  };
  $('quiz-preset-em')?.addEventListener('click', () => applyQuizPreset('basic', 'facil', 'quiz-preset-em'));
  $('quiz-preset-grad')?.addEventListener('click', () => applyQuizPreset('intermediate', 'medio', 'quiz-preset-grad'));
  $('quiz-preset-pos')?.addEventListener('click', () => applyQuizPreset('advanced', 'dificil', 'quiz-preset-pos'));

  $('beta-quiz-hint-btn')?.addEventListener('click', () => {
    const hBox = $('eval-hint');
    if (!hBox || !currentQuizItem) return;
    hBox.textContent = `💡 ${getQuizHint(currentQuizItem)}`;
    hBox.hidden = false;
  });
  $('quiz-review-mistakes-btn')?.addEventListener('click', () => {
    reviewMistakesMode = !reviewMistakesMode;
    quizIdx = 0;
    syncMistakesButton();
    renderQuiz();
  });
  $('beta-quiz-next')?.addEventListener('click', () => {
    if ($('beta-quiz-mode')?.value === 'survival' && quizLives <= 0) {
      resetQuizCounters();
    }
    quizIdx++;
    if (staticDeck.length && quizIdx % staticDeck.length === 0) rebuildStaticDeck();
    renderQuiz();
  });

  renderQuiz();

  return {
    generateDocenteList,
    renderQuiz
  };
}
