/**
 * assets/js/beta/evaluation_studio.js
 * Controlador modular de Avaliação & Docente (Banco de 168 questões + 8 geradores dinâmicos,
 * Dicas, Caderno de Erros Leitner, Maestria reativa em IndexedDB e Gerador de Provas A4 Aluno/Professor).
 */

import { analyzeLocal, generateRandomCodingDna } from './bio.js';
import { CODON_TABLE } from '../shared/bioinformatics.js';
import { getPref, setPref, loadMastery, mergeMastery, getJsonPrefArray } from './store.js';
import { PEDIGREE_PATTERNS, renderPedigreeSvg, KARYOTYPE_CONDITIONS, DENVER_GROUPS } from './labs_extra.js';
import { STATIC_QUIZ_BANK, buildDynamicQuizItem, getQuizHint, buildVisualRendererFromSpec } from './quiz_bank.js';
import { fetchQuizDeck, gradeQuizAnswer } from './core/content_client.js';
import { ATLAS_CHAPTER_META } from './atlas_extras.js';
import { renderKaryotypePreviewPairs } from './visuals_labs.js';
import { renderQrCodeSvg } from './qrcode_svg.js';
import { hydrateIcons } from './icons.js';
import { $ } from './core/dom_utils.js';


const CAT_LABELS = {
  enem: 'Estilo ENEM',
  molecular: 'Genética Molecular',
  crispr: 'CRISPR & Biotecnologia',
  mendel: 'Genética Mendeliana',
  pedigree: 'Heredogramas',
  popgen: 'Genética Populacional',
  karyotype: 'Cariótipo',
  regulation: 'Regulação, Reparo & NMD',
  clinical: 'Genômica Clínica & VCF'
};
const DIFF_LABELS = { facil: 'Fácil', medio: 'Média', dificil: 'Difícil', em: 'Fácil + Média' };

export function resolveAtlasChapterForQuestion(item = {}) {
  const txt = `${item.q || ''} ${item.exp || ''}`;
  const cat = String(item.cat || '').toLowerCase();
  if (cat === 'regulation' || /\b(operon|lacI|trpL|atenuação|PARP1?|BRCA|letalidade sintética|imprinting|Angelman|Prader-Willi|XIST|NMD|EJC|50–55)\b/i.test(txt)) return 'regulation';
  if (cat === 'clinical' || /\b(CPIC|CYP2D6|SLCO1B1|DPYD|VCF|VAF|SOR|SantaLucia|Pfaffl|ACMG|Huntington|FMR1|Sherman|DMPK|FXN|trincas)\b/i.test(txt)) return 'clinical';
  if (cat === 'crispr') return 'crispr';
  if (cat === 'mendel') return 'mendel';
  if (cat === 'popgen') return 'popgen';
  if (cat === 'pedigree' || cat === 'karyotype' || cat === 'citogenetica') return 'cytogen';
  if (cat === 'dna' || /Chargaff|antiparalel|desoxirribose|purin|pirimidin|Okazaki|helicase|semiconservat|dupla[- ]hélice|Tm/i.test(txt)) return 'dna';
  if (cat === 'rna' || /spliceossomo|splicing|lariat|íntron|éxon|Cap 5'|poli-A/i.test(txt)) return 'rna';
  if (cat === 'mutacoes' || /falciforme|HbS|talassemia|fibrose cística|ΔF508|missense|nonsense|frameshift/i.test(txt)) return 'diseases';
  if (cat === 'codons' || /wobble|degener|códon|anticódon|trinca/i.test(txt)) return 'codons';
  return 'dogma';
}

const shuffleList = (arr) => {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

let cachedDocenteBank = null;

function buildDocenteQuestions(count, axis, avoidTexts = null) {
  const pickRand = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const axisCycle = axis === 'mixed'
    ? ['molecular', 'mendel', 'popgen', 'pedigree', 'karyotype', 'crispr', 'regulation', 'clinical']
    : [axis];

  const items = [];
  for (let i = 0; i < count; i++) {
    const kind = axisCycle[i % axisCycle.length];
    let candidate = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      if (kind === 'mendel') {
        const pairs = [
          ['Aa', 'Aa', 'dominância completa', '3:1 (75% dom. : 25% rec.) · Genótipos 1 AA : 2 Aa : 1 aa'],
          ['Aa', 'aa', 'dominância completa (cruzamento-teste)', '1:1 (50% dom. : 50% rec.) · Genótipos 1 Aa : 1 aa'],
          ['AaBb', 'AaBb', 'segregação independente', '9:3:3:1 (9 A_B_ : 3 A_bb : 3 aaB_ : 1 aabb)'],
          ['Iᴬi', 'Iᴮi', 'codominância (Sistema ABO)', '25% AB (IᴬIᴮ) : 25% A (Iᴬi) : 25% B (Iᴮi) : 25% O (ii)'],
          ['BbEe', 'BbEe', 'epistasia recessiva (Labrador)', '9 Preto (B_E_) : 3 Chocolate (bbE_) : 4 Dourado (__ee)']
        ];
        const pick = pickRand(pairs);
        candidate = {
          kind,
          text: `[BNCC EM13CNT205 · Mendel] Determine as proporções genotípicas e fenotípicas esperadas no cruzamento ${pick[0]} × ${pick[1]} (${pick[2]}).`,
          keyText: `Cruzamento ${pick[0]} × ${pick[1]} → ${pick[3]}`
        };
      } else if (kind === 'popgen') {
        const q = pickRand([0.1, 0.2, 0.25, 0.3, 0.4]);
        const p = Number((1 - q).toFixed(2));
        const N = pickRand([500, 1000, 2000]);
        candidate = {
          kind,
          text: `[BNCC EM13CNT205 · Hardy-Weinberg] Em uma população em equilíbrio com q = ${q}, calcule p, p², 2pq (portadores) e q² em ${N.toLocaleString('pt-BR')} indivíduos.`,
          keyText: `p=${p}, q=${q} → AA=${Math.round(p * p * N)}, Aa=${Math.round(2 * p * q * N)}, aa=${Math.round(q * q * N)}`
        };
      } else if (kind === 'pedigree') {
        const patPool = ['AR', 'AD', 'XR', 'MT'];
        const patKey = patPool[(i + attempt) % patPool.length];
        const pat = PEDIGREE_PATTERNS[patKey];
        candidate = {
          kind,
          patKey,
          dedupKey: `pedigree:${patKey}`,
          text: '[BNCC EM13CNT201 · Heredogramas] Analise o heredograma abaixo, identifique o padrão de herança mais provável e justifique com critérios genealógicos:',
          keyText: `${pat.name}: ${pat.desc}`
        };
      } else if (kind === 'karyotype') {
        const kKey = pickRand(['down', 'edwards', 'patau', 'turner', 'klinefelter', 'criduchat', 'philadelphia', 'robertsonian']);
        const cond = KARYOTYPE_CONDITIONS[kKey] || KARYOTYPE_CONDITIONS.down;
        candidate = {
          kind,
          cond,
          text: `[BNCC EM13CNT201 · Citogenética] A partir dos cromossomos destacados e da fórmula ISCN "${cond.iscn}", identifique a condição clínica e explique o mecanismo cromossômico envolvido:`,
          keyText: `${cond.name} (${cond.iscn}): ${cond.desc}`
        };
      } else if (kind === 'crispr') {
        const crisprBank = [
          {
            text: '[BNCC EM13CNT304 · CRISPR] Compare as nucleases SpCas9 e LbCas12a quanto ao motivo PAM, extremidades do corte (cego vs. 5\'-overhang) e indique quando escolher NHEJ ou HDR.',
            keyText: 'SpCas9: PAM 5\'-NGG-3\', DSB cego (-3 pb); LbCas12a: PAM 5\'-TTTV-3\', corte escalonado 5\'-overhang. NHEJ → knockout (indels); HDR → edição precisa c/ molde.'
          },
          {
            text: '[BNCC EM13CNT304 · CRISPR] Em um protocolo de edição gênica com SpCas9 (PAM 5\'-NGG-3\'), explique a função do sgRNA (região Seed) e por que mutações silenciosas no PAM evitam reclivagem após HDR.',
            keyText: 'Seed (8–10 nt proximais ao PAM) controla especificidade do R-loop; mutar silenciosamente o PAM no molde HDR impede nova clivagem pela Cas9 sem alterar o aminoácido.'
          },
          {
            text: '[BNCC EM13CNT304 · Base Editing] Diferencie Editores de Base (CBE C→T e ABE A→G) da SpCas9 convencional quanto à formação de quebra de dupla fita (DSB) e risco de indels/bystander.',
            keyText: 'Base Editors usam nCas9 (D10A) + desaminase sem gerar DSB, reduzindo indels; porém podem editar bases vizinhas idênticas na janela de atividade (nt 4–8, efeito bystander).'
          },
          {
            text: '[BNCC EM13CNT303 · Bioética CRISPR] Explique por que a terapia gênica aprovada para anemia falciforme (edição ex vivo do enhancer BCL11A) não é transmitida aos descendentes do paciente.',
            keyText: 'A edição ocorre exclusivamente em células-tronco hematopoéticas somáticas, preservando a linhagem germinativa (gametas) inalterada.'
          }
        ];
        const pick = pickRand(crisprBank);
        candidate = { kind, text: pick.text, keyText: pick.keyText };
      } else if (kind === 'regulation' || kind === 'clinical') {
        const regBank = [
          {
            text: '[DCN/BNCC · Operon lac] Em E. coli crescendo com glicose baixa e sem lactose em cepa merodiploide F\' Oᶜ lacZ⁻ / O⁺ lacZ⁺, explique a expressão esperada de lacZ⁺.',
            keyText: 'Operador Oᶜ atua apenas em cis sobre lacZ⁻; em trans, LacI⁺ reprime O⁺ lacZ⁺ na ausência de lactose → β-galactosidase (~0%, reprimida).'
          },
          {
            text: '[DCN · NMD & Epigenética] Explique como a regra dos 50–55 nt à montante da última junção éxon-éxon determina se uma variante nonsense sofre degradação (haploinsuficiência) ou produz peptídeo truncado.',
            keyText: 'PTCs ≥50–55 nt à montante da última junção mantêm a EJC (−24 nt) recrutando UPF1/SMG6 (NMD); PTCs <50 nt ou no último éxon deslocam EJC e escapam.'
          },
          {
            text: '[DCN · Atenuação trpL] Descreva o papel dos dois códons consecutivos de triptofano (UGG) no peptídeo líder trpL na escolha entre o grampo antiterminador (2–3) e o terminador (3–4).',
            keyText: 'Com Trp baixo, o ribossomo pausa nos códons UGG (região 1), permitindo pareamento 2–3 (antiterminação); com Trp alto, o ribossomo avança até o STOP, liberando 3–4 (terminação).'
          },
          {
            text: '[DCN · Letalidade Sintética] Explique o mecanismo molecular pelo qual inibidores de PARP1 eliminam seletivamente células tumorais com deficiência bialélica em BRCA1/BRCA2.',
            keyText: 'PARPi bloqueia o reparo de quebras simples (BER/SSBR), convertendo-as em DSBs na replicação; sem recombinação homóloga (BRCA1/2), acumulam-se quebras letais.'
          }
        ];
        const clinBank = [
          {
            text: '[DCN Genômica · Farmacogenética CPIC] Diferencie a conduta clínica esperada para Codeína em paciente CYP2D6 *4/*4 (PM) versus CYP2D6 *1/*1×N (UM).',
            keyText: 'Codeína é pró-fármaco: *4/*4 (AS 0) gera falha analgésica por falta de conversão em morfina; *1/*1×N (AS ≥3) gera intoxicação opioide grave — ambos evitam codeína.'
          },
          {
            text: '[DCN Bioinformática · NGS/VCF] Ao revisar uma chamada VCF em tumor sólido (DP=180×, VAF=52%, SOR=0.9), por que não se deve assumir origem germinativa sem amostra normal pareada?',
            keyText: 'Alta pureza tumoral + perda de heterozigosidade (LOH) do alelo selvagem elevam VAF somática para 50–85%; pareamento germinativo normal é padrão-ouro.'
          },
          {
            text: '[DCN Genômica · Expansão de Trincas] Compare a instabilidade meiótica materna em FMR1 (55–200× CGG → >200×) com a expansão paterna em HTT (CAG), relacionando ao fenômeno de antecipação.',
            keyText: 'Em FMR1, pré-mutações maternas expandem na ovogênese gerando hipermetilação CpG (>200 CGG); em HTT, a espermatogênese favorece expansão de CAG com início mais precoce.'
          },
          {
            text: '[DCN Oncologia · Critérios ACMG] Justifique por que uma variante missense rara em domínio catalítico crítico (PM1 + PM2 + PP3 + PS3) pode atingir classificação Patogênica/Provavelmente Patogênica.',
            keyText: 'Combinação de evidência funcional forte (PS3), localização em hotspot sem variantes benignas (PM1), ausência populacional (PM2) e predição computacional concordante (PP3).'
          }
        ];
        const pick = pickRand(kind === 'regulation' ? regBank : clinBank);
        candidate = { kind, text: pick.text, keyText: pick.keyText };
      } else {
        const dna = generateRandomCodingDna(5);
        const sol = analyzeLocal(dna);
        const aaStr = sol.protein.map(p => p.abbr).join('-') || 'Sem tradução';
        candidate = {
          kind: 'molecular',
          dna,
          text: `[BNCC EM13CNT201 · Molecular] Transcreva (5'→3') e traduza (N→C) a fita molde de DNA (3'→5'): ${dna}`,
          keyText: `DNA 3'-${dna}-5' → RNAm 5'-${sol.mrna}-3' → Proteína: ${aaStr} (${sol.biochemistry.lengthAa} aa · GC ${sol.gcPercent}%)`
        };
      }
      const sig = candidate?.dedupKey || candidate?.text;
      if (!avoidTexts || !avoidTexts.has(sig)) break;
    }
    const finalSig = candidate?.dedupKey || candidate?.text;
    if (avoidTexts && finalSig) avoidTexts.add(finalSig);
    items.push(candidate);
  }
  return items;
}

function sanitizeQrBaseUrl(rawUrl = '') {
  const trimmed = String(rawUrl || '').trim();
  if (trimmed) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '') || parsed.origin;
      }
    } catch {
      // Ignora URL inválida e usa origem atual
    }
  }
  return (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null')
    ? `${window.location.origin}${window.location.pathname}`
    : 'https://proteinsynthesis.app/beta';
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

export function generateDocenteList(forceReshuffle = false, getActiveDna = null) {
  const count = Math.max(1, Math.min(20, Number($('docente-count')?.value) || 4));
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
    const usedTexts = new Set();
    const itemsA = buildDocenteQuestions(count, axis, usedTexts);
    const itemsB = buildDocenteQuestions(count, axis, usedTexts);
    cachedDocenteBank = { count, axis, itemsA, itemsB };
  }

  const forms = formType === 'AB'
    ? [{ code: 'A', items: cachedDocenteBank.itemsA }, { code: 'B', items: cachedDocenteBank.itemsB }]
    : [{ code: formType, items: formType === 'B' ? cachedDocenteBank.itemsB : cachedDocenteBank.itemsA }];

  const activeSeq = String((typeof getActiveDna === 'function' ? getActiveDna() : '') || $('wb-dna-input')?.value || '').toUpperCase().replace(/[^ATCG]/g, '').slice(0, 48);
  const customQrBase = $('docente-qr-base')?.value ?? getPref('proteinSynthesis.docenteQrBase', '');
  const baseOrigin = sanitizeQrBaseUrl(customQrBase);

  if (includeQr && /^https?:\/\/(localhost|127\.0\.0\.1)\b|^file:/i.test(baseOrigin)) {
    const warn = document.createElement('div');
    warn.className = 'docente-qr-warn eval-hint';
    warn.textContent = `Aviso QR Code (não impresso): a URL atual (${baseOrigin}) é local. Antes de distribuir aos alunos, informe a URL pública em "Personalizar cabeçalho & QR".`;
    preview.appendChild(warn);
  }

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
      const formMol = form.items.find(it => it.dna)?.dna || activeSeq;
      const cleanTurma = String(turma || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
      const turmaSuffix = cleanTurma ? `&turma=${encodeURIComponent(cleanTurma)}` : '';
      const qrUrl = formMol
        ? `${baseOrigin}?mode=workbench&seq=${formMol}${turmaSuffix}`
        : `${baseOrigin}?mode=evaluation${turmaSuffix}`;
      const qrBox = document.createElement('div');
      qrBox.className = 'docente-qr-box';
      qrBox.appendChild(renderQrCodeSvg(qrUrl, { px: 96, quiet: 4, ecc: 'M', ariaLabel: `QR Code da Prova Tipo ${form.code} para abrir na Bancada` }));
      const cap = document.createElement('span');
      cap.className = 'mono';
      cap.textContent = `Tipo ${form.code} · Bancada`;
      qrBox.appendChild(cap);
      examHead.appendChild(qrBox);
    }
    sheet.appendChild(examHead);

    const CODE_BY_KIND = {
      molecular: 'EM13CNT201',
      pedigree: 'EM13CNT201',
      karyotype: 'EM13CNT201',
      mendel: 'EM13CNT205',
      popgen: 'EM13CNT205',
      crispr: 'EM13CNT304',
      regulation: 'DCN Genômica',
      clinical: 'DCN Genômica'
    };
    const bnccCodes = [...new Set(form.items.map(it => CODE_BY_KIND[it.kind] || 'EM13CNT201'))];
    const title = document.createElement('h3');
    title.textContent = `Lista de Exercícios A4 (Tipo ${form.code}) — Genética & Biologia Molecular (${count} questões · ${bnccCodes.join(' / ')})`;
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
    if (form.items.some(it => it.kind === 'molecular')) {
      const refBox = document.createElement('div');
      refBox.className = 'docente-codon-ref';
      const refTitle = document.createElement('h5');
      refTitle.textContent = 'Tabela de Apoio — Código Genético Padrão (RNAm 5′→3′ · 64 Códons)';
      const grid = document.createElement('div');
      grid.className = 'docente-codon-grid mono';
      const bases = ['U', 'C', 'A', 'G'];
      for (const b1 of bases) {
        for (const b2 of bases) {
          const cell = document.createElement('div');
          cell.className = 'docente-codon-cell';
          const entries = bases.map((b3) => {
            const c = `${b1}${b2}${b3}`;
            const info = CODON_TABLE[c];
            return `${c}:${info?.abbr || '?'}`;
          });
          cell.textContent = entries.join(' · ');
          grid.appendChild(cell);
        }
      }
      refBox.append(refTitle, grid);
      sheet.appendChild(refBox);
    }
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

export function formatDocenteListMarkdown(bank, { school = '', teacher = '', turma = '', formType = 'A', isStudent = false } = {}) {
  const forms = formType === 'AB'
    ? [{ code: 'A', items: bank?.itemsA || [] }, { code: 'B', items: bank?.itemsB || [] }]
    : [{ code: formType, items: formType === 'B' ? (bank?.itemsB || []) : (bank?.itemsA || []) }];
  const lines = ['# Lista de Exercícios A4 — ProteinSynthesis 3.0'];
  if (school) lines.push(`- **Instituição:** ${school}`);
  if (teacher) lines.push(`- **Professor(a):** ${teacher}`);
  if (turma) lines.push(`- **Turma:** ${turma}`);
  lines.push('');
  forms.forEach((f) => {
    lines.push(`## Caderno Tipo ${f.code}`, '');
    f.items.forEach((it, idx) => lines.push(`${idx + 1}. ${it.text}`));
    lines.push('');
  });
  if (!isStudent) {
    lines.push('---', '## Gabarito Docente', '');
    forms.forEach((f) => {
      if (forms.length > 1) lines.push(`### Tipo ${f.code}`);
      f.items.forEach((it, idx) => lines.push(`${idx + 1}. ${it.keyText}`));
      lines.push('');
    });
  }
  return lines.join('\n').trimEnd() + '\n';
}

export function initEvaluationStudio({
  setLayer,
  setMode,
  selectAtlasChapter,
  getSolvedQuizSet,
  getActiveDna,
  downloadBlob,
  showToast
}) {
  // Painel Docente A4
  const regenDocente = (reshuffle) => generateDocenteList(reshuffle, getActiveDna);
  $('docente-axis')?.addEventListener('change', () => regenDocente(true));
  $('docente-generate-btn')?.addEventListener('click', () => regenDocente(true));
  $('docente-version')?.addEventListener('change', () => regenDocente(false));
  $('docente-form-type')?.addEventListener('change', () => regenDocente(false));
  $('docente-qr-toggle')?.addEventListener('change', () => regenDocente(false));
  $('docente-count')?.addEventListener('change', () => regenDocente(true));
  let docenteDebounceTimer = 0;
  const scheduleDocentePreview = () => {
    clearTimeout(docenteDebounceTimer);
    docenteDebounceTimer = setTimeout(() => regenDocente(false), 180);
  };
  const qrBaseEl = $('docente-qr-base');
  if (qrBaseEl) {
    qrBaseEl.value = getPref('proteinSynthesis.docenteQrBase', '');
    qrBaseEl.addEventListener('input', () => {
      setPref('proteinSynthesis.docenteQrBase', qrBaseEl.value.trim());
      scheduleDocentePreview();
    });
  }
  ['docente-school', 'docente-teacher', 'docente-class'].forEach(id => $(id)?.addEventListener('input', scheduleDocentePreview));
  $('docente-print-btn')?.addEventListener('click', () => window.print());
  $('docente-export-md')?.addEventListener('click', () => {
    if (!cachedDocenteBank) regenDocente(true);
    const md = formatDocenteListMarkdown(cachedDocenteBank, {
      school: ($('docente-school')?.value || '').trim(),
      teacher: ($('docente-teacher')?.value || '').trim(),
      turma: ($('docente-class')?.value || '').trim(),
      formType: $('docente-form-type')?.value || 'A',
      isStudent: ($('docente-version')?.value || 'professor') === 'student'
    });
    downloadBlob?.(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'lista-exercicios-a4.md');
    showToast?.('Lista A4 + Gabarito exportada em Markdown (.md).');
  });
  regenDocente(true);

  // Modo Desafio Multi-Categoria (168 questões revisadas + 8 geradores dinâmicos visuais)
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

  let mistakesQueue = getJsonPrefArray('proteinSynthesis.quizMistakes', []);
  let reviewMistakesMode = false;
  let justRemovedMistake = false;
  let currentQuizItem = null;

  const syncMistakesButton = () => {
    const btn = $('quiz-review-mistakes-btn');
    if (!btn) return;
    btn.hidden = mistakesQueue.length === 0 && !reviewMistakesMode;
    btn.classList.toggle('active', reviewMistakesMode);
    btn.innerHTML = reviewMistakesMode
      ? `<i class="fas fa-times" aria-hidden="true"></i> Sair da Revisão (${mistakesQueue.length})`
      : `<i class="fas fa-redo" aria-hidden="true"></i> Revisar Erros (${mistakesQueue.length})`;
    hydrateIcons(btn);
  };
  syncMistakesButton();

  window.addEventListener('ps:progress-updated', (ev) => {
    const d = ev?.detail;
    if (d?.axisStats && typeof d.axisStats === 'object') {
      Object.entries(d.axisStats).forEach(([k, v]) => { axisStats[k] = { ok: v.ok || 0, tot: v.tot || 0 }; });
      updateMasteryBadge();
    }
    if (d?.bestScore && d.bestScore > bestScore) {
      bestScore = d.bestScore;
      if ($('quiz-best-badge')) $('quiz-best-badge').textContent = `Recorde: ${bestScore}`;
    }
    mistakesQueue = getJsonPrefArray('proteinSynthesis.quizMistakes', []);
    syncMistakesButton();
  });

  window.addEventListener('ps:progress-cleared', () => {
    Object.keys(axisStats).forEach(k => delete axisStats[k]);
    mistakesQueue = [];
    reviewMistakesMode = false;
    justRemovedMistake = false;
    bestScore = 0;
    if ($('quiz-best-badge')) $('quiz-best-badge').textContent = 'Recorde: 0';
    if ($('quiz-mastery-badge')) $('quiz-mastery-badge').hidden = true;
    if ($('quiz-axis-stats')) $('quiz-axis-stats').textContent = '';
    syncMistakesButton();
  });

  let staticDeck = [];
  let vaultTotal = 0;
  let deckReqId = 0;
  const matchesDiff = (qDiff, filterDiff) => {
    if (filterDiff === 'all') return true;
    if (filterDiff === 'em') return qDiff === 'facil' || qDiff === 'medio';
    return qDiff === filterDiff;
  };
  const prioritizeDeck = (list, cat) => {
    const shuffled = shuffleList(list);
    if (cat !== 'all') return shuffled;
    const priority = [];
    const mastered = [];
    shuffled.forEach((q) => {
      const st = axisStats[q.cat];
      const tot = st?.tot || 0;
      const pct = tot > 0 ? (st.ok / tot) : 0;
      if (tot < 3 || pct < 0.7) priority.push(q);
      else mastered.push(q);
    });
    return [...priority, ...mastered];
  };
  const rebuildStaticDeck = async () => {
    const reqId = ++deckReqId;
    const cat = $('beta-quiz-cat')?.value || 'all';
    const diff = $('beta-quiz-diff')?.value || 'all';
    try {
      const data = await fetchQuizDeck({ cat, diff, limit: 15 });
      if (reqId !== deckReqId) return;
      if (data?.items?.length) {
        vaultTotal = data.total || data.items.length;
        staticDeck = prioritizeDeck(data.items, cat);
        return;
      }
    } catch { /* fallback local abaixo */ }
    if (reqId !== deckReqId) return;
    if (!STATIC_QUIZ_BANK.length) {
      staticDeck = [];
      vaultTotal = 0;
      return;
    }
    let filtered = STATIC_QUIZ_BANK.filter(q =>
      (cat === 'all' || (cat === 'enem' ? Boolean(q.enem) : q.cat === cat)) &&
      matchesDiff(q.diff, diff)
    );
    if (!filtered.length && diff !== 'all') {
      filtered = STATIC_QUIZ_BANK.filter(q => (cat === 'all' || (cat === 'enem' ? Boolean(q.enem) : q.cat === cat)));
    }
    vaultTotal = filtered.length;
    staticDeck = prioritizeDeck(filtered, cat);
  };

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
      if (saved.fromVault && saved.id && Array.isArray(saved.opts)) {
        item = {
          id: saved.id,
          fromVault: true,
          reviewToken: saved.reviewToken || '',
          cat: saved.cat,
          diff: saved.diff,
          isDynamic: false,
          isReview: true,
          q: saved.q,
          opts: shuffleList(saved.opts),
          ans: -1,
          hint: saved.hint || '',
          exp: '',
          visualSpec: saved.visualSpec || null,
          renderVisual: buildVisualRendererFromSpec(saved.visualSpec)
        };
      } else {
        const opts = shuffleList([saved.correct, ...(saved.distractors || [])]);
        item = {
          cat: saved.cat,
          diff: saved.diff,
          isDynamic: false,
          isReview: true,
          q: saved.q,
          opts,
          ans: opts.indexOf(saved.correct),
          hint: saved.hint || '',
          exp: saved.exp || '',
          visualSpec: saved.visualSpec || null,
          renderVisual: buildVisualRendererFromSpec(saved.visualSpec)
        };
      }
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
        if (raw.fromVault) {
          item = {
            id: raw.id,
            fromVault: true,
            cat: raw.cat,
            diff: raw.diff,
            isDynamic: false,
            q: raw.q,
            opts: shuffleList(raw.opts || []),
            ans: -1,
            hint: raw.hint || '',
            exp: ''
          };
        } else {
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
    }
    if (!item) return;
    currentQuizItem = item;
    if ($('eval-hint')) {
      $('eval-hint').hidden = true;
      $('eval-hint').textContent = '';
    }

    if ($('quiz-meta-badge')) {
      const poolLen = vaultTotal || staticDeck.length || STATIC_QUIZ_BANK.length;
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
    const OPT_LETTERS = ['A', 'B', 'C', 'D', 'E'];
    item.opts.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eval-opt-btn';
      btn.dataset.optIndex = String(i);
      const keyBadge = document.createElement('span');
      keyBadge.className = 'eval-opt-key mono';
      keyBadge.setAttribute('aria-hidden', 'true');
      keyBadge.textContent = OPT_LETTERS[i] || String(i + 1);
      const txtSpan = document.createElement('span');
      txtSpan.textContent = opt;
      btn.append(keyBadge, txtSpan);
      btn.addEventListener('click', async () => {
        if (optsHost.dataset.answered === '1' || (mode === 'survival' && quizLives <= 0)) return;
        optsHost.dataset.answered = '1';
        let ok = false;
        let ansIdx = item.ans;
        let correctText = item.opts[item.ans] || '';
        let reviewToken = item.reviewToken || '';
        if (item.fromVault) {
          try {
            const g = await gradeQuizAnswer({ id: item.id, chosenText: opt, chosenIndex: i, reviewToken });
            ok = Boolean(g.isCorrect);
            correctText = g.correctText || '';
            ansIdx = item.opts.indexOf(correctText);
            item.exp = g.explanation || item.exp || '';
            if (g.hint) item.hint = g.hint;
            if (g.reviewToken) reviewToken = g.reviewToken;
          } catch {
            optsHost.dataset.answered = '0';
            showToast?.('Falha ao corrigir questão no servidor.');
            return;
          }
        } else {
          ok = i === item.ans;
        }
        quizTotal++;
        axisStats[item.cat] = axisStats[item.cat] || { ok: 0, tot: 0 };
        axisStats[item.cat].tot++;
        setPref('proteinSynthesis.lastUpdatedAxis', item.cat);
        justRemovedMistake = false;
        let leitnerNote = '';
        if (ok) {
          quizScore++;
          quizStreak++;
          axisStats[item.cat].ok++;
          const mIdx = mistakesQueue.findIndex(m => m.q === item.q);
          if (mIdx >= 0) {
            const nextBox = (Number(mistakesQueue[mIdx].box) || 1) + 1;
            if (nextBox >= 3) {
              mistakesQueue.splice(mIdx, 1);
              justRemovedMistake = reviewMistakesMode;
              leitnerNote = ' [Dominada no Caderno de Erros!]';
            } else {
              mistakesQueue[mIdx].box = nextBox;
              const moved = mistakesQueue.splice(mIdx, 1)[0];
              mistakesQueue.push(moved);
              justRemovedMistake = reviewMistakesMode;
              leitnerNote = ` [Leitner Caixa ${nextBox}/2 — mais 1 acerto para dominar]`;
            }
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
          const existingM = mistakesQueue.find(m => m.q === item.q);
          if (existingM) {
            existingM.box = 1;
            setPref('proteinSynthesis.quizMistakes', JSON.stringify(mistakesQueue));
          } else {
            mistakesQueue.push(item.fromVault
              ? { id: item.id, fromVault: true, reviewToken, cat: item.cat, diff: item.diff, box: 1, q: item.q, opts: [...item.opts], hint: item.hint || '', visualSpec: item.visualSpec || null }
              : { cat: item.cat, diff: item.diff, box: 1, q: item.q, correct: correctText, distractors: item.opts.filter((_o, idx2) => idx2 !== ansIdx), hint: item.hint || '', exp: item.exp || '', visualSpec: item.visualSpec || null });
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
        if (!ok && ansIdx >= 0) {
          const rightBtn = optsHost.querySelectorAll('.eval-opt-btn')[ansIdx];
          if (rightBtn) {
            rightBtn.classList.add('is-right');
          }
        }
        if ($('quiz-score-badge')) $('quiz-score-badge').textContent = `Acertos: ${quizScore} / ${quizTotal}`;
        updateMasteryBadge();
        const solvedSet = getSolvedQuizSet?.();
        mergeMastery({
          bestScore,
          axisStatsDelta: { [item.cat]: { ok: ok ? 1 : 0, tot: 1 } },
          atlasSolved: solvedSet ? [...solvedSet] : undefined
        });
        const fbBox = $('eval-feedback');
        if (fbBox) {
          fbBox.hidden = false;
          const expSuffix = item.exp ? ` — ${item.exp}` : '';
          const overSuffix = mode === 'survival' && quizLives <= 0 ? ' Vidas esgotadas — altere o modo ou clique em Próxima Questão para reiniciar.' : '';
          fbBox.textContent = ok
            ? `✓ Resposta correta!${leitnerNote}${expSuffix}`
            : `✗ Incorreto. Gabarito: ${correctText}.${expSuffix}${overSuffix}`;
          if (!ok) {
            const targetCh = resolveAtlasChapterForQuestion(item);
            if (targetCh && ATLAS_CHAPTER_META[targetCh]) {
              const revBtn = document.createElement('button');
              revBtn.type = 'button';
              revBtn.className = 'beta-btn-mini';
              revBtn.style.marginLeft = '10px';
              const ico = document.createElement('i');
              ico.className = 'fas fa-book-open';
              ico.setAttribute('aria-hidden', 'true');
              revBtn.append(ico, document.createTextNode(` Revisar ${ATLAS_CHAPTER_META[targetCh].tag}`));
              revBtn.addEventListener('click', () => {
                setMode('atlas');
                selectAtlasChapter?.(targetCh);
              });
              hydrateIcons(revBtn);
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

  let userPickedDiff = false;
  let inPresetApply = false;

  const clearQuizPresetActive = () => {
    ['quiz-preset-em', 'quiz-preset-grad', 'quiz-preset-pos'].forEach(id => $(id)?.classList.remove('active'));
  };
  const syncInitialPresetBadge = () => {
    const curLayer = document.body?.getAttribute('data-layer') || 'intermediate';
    const idMap = { basic: 'quiz-preset-em', intermediate: 'quiz-preset-grad', advanced: 'quiz-preset-pos' };
    clearQuizPresetActive();
    $(idMap[curLayer] || 'quiz-preset-grad')?.classList.add('active');
  };
  syncInitialPresetBadge();

  $('beta-quiz-mode')?.addEventListener('change', () => { resetQuizCounters(); quizIdx = 0; rebuildStaticDeck().then(renderQuiz); });
  $('beta-quiz-cat')?.addEventListener('change', () => { clearQuizPresetActive(); quizIdx = 0; rebuildStaticDeck().then(renderQuiz); });
  $('beta-quiz-diff')?.addEventListener('change', () => { userPickedDiff = true; clearQuizPresetActive(); quizIdx = 0; rebuildStaticDeck().then(renderQuiz); });

  const applyQuizPreset = (layer, diff, activeId) => {
    inPresetApply = true;
    userPickedDiff = true;
    try {
      setLayer(layer);
    } finally {
      inPresetApply = false;
    }
    if ($('beta-quiz-diff')) $('beta-quiz-diff').value = diff;
    ['quiz-preset-em', 'quiz-preset-grad', 'quiz-preset-pos'].forEach(id => $(id)?.classList.toggle('active', id === activeId));
    quizIdx = 0;
    rebuildStaticDeck().then(renderQuiz);
  };

  const syncLayer = (layer) => {
    if (inPresetApply) return;
    syncInitialPresetBadge();
    const diffEl = $('beta-quiz-diff');
    if (diffEl && !userPickedDiff) {
      const targetDiff = layer === 'basic' ? 'em' : 'all';
      if (diffEl.value !== targetDiff) {
        diffEl.value = targetDiff;
        quizIdx = 0;
        rebuildStaticDeck().then(renderQuiz);
      }
    }
  };
  $('quiz-preset-em')?.addEventListener('click', () => applyQuizPreset('basic', 'em', 'quiz-preset-em'));
  $('quiz-preset-grad')?.addEventListener('click', () => applyQuizPreset('intermediate', 'medio', 'quiz-preset-grad'));
  $('quiz-preset-pos')?.addEventListener('click', () => applyQuizPreset('advanced', 'dificil', 'quiz-preset-pos'));

  $('beta-quiz-hint-btn')?.addEventListener('click', () => {
    const hBox = $('eval-hint');
    if (!hBox || !currentQuizItem) return;
    hBox.textContent = '';
    const ico = document.createElement('i');
    ico.className = 'fas fa-lightbulb';
    ico.setAttribute('aria-hidden', 'true');
    hBox.append(ico, document.createTextNode(` ${getQuizHint(currentQuizItem)}`));
    hydrateIcons(hBox);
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
    if (justRemovedMistake) {
      justRemovedMistake = false;
    } else {
      quizIdx++;
    }
    if (staticDeck.length && quizIdx % staticDeck.length === 0) {
      rebuildStaticDeck().then(renderQuiz);
      return;
    }
    renderQuiz();
  });

  if ((document.body?.getAttribute('data-layer') || 'intermediate') === 'basic' && $('beta-quiz-diff')) {
    $('beta-quiz-diff').value = 'em';
  }

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
    if (document.querySelector('dialog[open]')) return;
    const evalView = $('view-evaluation');
    const coreTab = $('eval-tab-core');
    if (!evalView?.classList.contains('active') || !coreTab || coreTab.hidden) return;
    const k = String(e.key || '').toLowerCase();
    const map = { '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, a: 0, b: 1, c: 2, d: 3, e: 4 };
    if (k in map) {
      const btn = $('eval-options')?.querySelectorAll('.eval-opt-btn')[map[k]];
      if (btn && $('eval-options')?.dataset.answered !== '1') {
        e.preventDefault();
        btn.click();
      }
    }
  });

  rebuildStaticDeck().then(renderQuiz);

  const startMistakesReview = () => {
    mistakesQueue = getJsonPrefArray('proteinSynthesis.quizMistakes', []);
    reviewMistakesMode = mistakesQueue.length > 0;
    quizIdx = 0;
    syncMistakesButton();
    renderQuiz();
  };

  return {
    generateDocenteList,
    renderQuiz,
    syncLayer,
    startMistakesReview,
    getDocenteItems: () => [...(cachedDocenteBank?.itemsA || [])],
    getCurrentQuizItem: () => currentQuizItem
  };
}
