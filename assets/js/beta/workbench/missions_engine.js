/**
 * assets/js/beta/workbench/missions_engine.js
 * Catálogo unificado de 16 Missões Práticas (10 módulos da Bancada + 4 Estúdios),
 * renderização contextual no Inspector e barramento de conclusão desacoplado.
 */

export const MISSION_CATALOG = [
  // Núcleo Básico & Didático (10 Missões)
  {
    id: 'hbs_cure',
    num: 1,
    chip: 'M1 · HbS',
    title: 'Terapia da HbS',
    desc: 'Carregue Anemia Falciforme e clique na base mutada (pos. 20) do DNA até restaurar GLU (Wild-Type).',
    lab: 'molecular',
    level: 'basic'
  },
  {
    id: 'silent_mut',
    num: 2,
    chip: 'M2 · Silenciosa',
    title: 'Mutação Silenciosa',
    desc: 'Altere 1 base do DNA preservando exatamente a mesma cadeia de aminoácidos (posição wobble).',
    lab: 'molecular',
    level: 'basic'
  },
  {
    id: 'nonsense_mut',
    num: 3,
    chip: 'M3 · STOP',
    title: 'Stop Prematuro',
    desc: 'Provoque uma mutação Nonsense encurtando a proteína (códon UAA/UAG/UGA).',
    lab: 'molecular',
    level: 'basic'
  },
  {
    id: 'repl_complete',
    num: 4,
    chip: 'M4 · Replicação',
    title: 'Forquilha Semiconservativa',
    desc: 'Abra o Estúdio de Replicação e conclua 100% da síntese até a maturação das 2 duplas-hélices.',
    lab: 'molecular',
    studio: 'replication',
    level: 'basic'
  },
  {
    id: 'tx_splice',
    num: 5,
    chip: 'M5 · Splicing',
    title: 'Transcrição & Splicing',
    desc: 'Conclua a maturação do pré-RNAm no Estúdio de Transcrição ou remova um íntron no Modo Cirurgião.',
    lab: 'molecular',
    studio: 'transcription',
    level: 'basic'
  },
  {
    id: 'ribo_translate',
    num: 6,
    chip: 'M6 · Ribossomo',
    title: 'Decodificação no Ribossomo',
    desc: 'Conclua a tradução no Estúdio do Ribossomo ou acerte o tRNA cognato no Desafio tRNA.',
    lab: 'molecular',
    studio: 'ribosome',
    level: 'basic'
  },
  {
    id: 'hbs_rbc',
    num: 7,
    chip: 'M7 · Hemácia',
    title: 'Salve a Hemácia (4ª Ordem)',
    desc: 'Após restaurar HbA na Missão 1, abra Estrutura (1ª–4ª) na 4ª Ordem para confirmar a hemácia saudável.',
    lab: 'molecular',
    studio: 'structure',
    level: 'basic'
  },
  {
    id: 'dogma_flow',
    num: 8,
    chip: 'M8 · Dogma',
    title: 'Fluxo Integrado (5 Fases)',
    desc: 'No Dogma Central, percorra até a 5ª fase (Dobramento) ou compare Eucarioto vs. Procarioto 70S.',
    lab: 'dogma',
    level: 'basic'
  },
  {
    id: 'mendel_cross',
    num: 9,
    chip: 'M9 · Mendel',
    title: 'Cruzamento Mendeliano',
    desc: 'Simule um cruzamento Diíbrido (9:3:3:1) ou Sistema ABO em Genética Mendeliana.',
    lab: 'mendel',
    subTab: 'di',
    level: 'basic'
  },
  {
    id: 'mendel_linkage',
    num: 10,
    chip: 'M10 · Ligação',
    title: 'Crossing-Over & Ligação',
    desc: 'Ajuste a taxa de recombinação r em Ligação (cM) e compare gametas parentais vs. recombinantes.',
    lab: 'mendel',
    subTab: 'linkage',
    level: 'basic'
  },
  // Módulos Intermediários & Avançados (6 Missões)
  {
    id: 'crispr_edit',
    num: 11,
    chip: 'M11 · CRISPR',
    title: 'Edição CRISPR',
    desc: 'Localize um sítio PAM no laboratório CRISPR-Cas9 e aplique a edição na Bancada.',
    lab: 'crispr',
    level: 'intermediate'
  },
  {
    id: 'popgen_hw',
    num: 12,
    chip: 'M12 · PopGen',
    title: 'Hardy-Weinberg & Deriva',
    desc: 'Altere a frequência alélica p ou simule deriva/seleção observando desvios do equilíbrio.',
    lab: 'popgen',
    level: 'intermediate'
  },
  {
    id: 'pedigree_bayes',
    num: 13,
    chip: 'M13 · Bayes',
    title: 'Heredograma & Bayes',
    desc: 'Explore um padrão de herança (AR/AD/XR/MT) ou edite uma genealogia no construtor NSGC.',
    lab: 'pedigree',
    level: 'intermediate'
  },
  {
    id: 'karyo_aneuploidy',
    num: 14,
    chip: 'M14 · Cariótipo',
    title: 'Diagnóstico Citogenético',
    desc: 'Inspecione uma aneuploidia ou translocação (ex.: Trissomia 21 ou Filadélfia) com notação ISCN.',
    lab: 'karyotype',
    level: 'intermediate'
  },
  {
    id: 'research_diag',
    num: 15,
    chip: 'M15 · Diagnóstico',
    title: 'PCR, RFLP & Sanger',
    desc: 'Simule Gel RFLP, eletroferograma Sanger/qPCR ou classificação ACMG em Diagnóstico Molecular.',
    lab: 'research',
    level: 'advanced'
  },
  {
    id: 'reg_clin_case',
    num: 16,
    chip: 'M16 · Reg./Clín.',
    title: 'Regulação & Genômica Clínica',
    desc: 'Teste o Operon lac/NMD em Regulação ou avalie dosagem CPIC/VCF em Genômica Clínica.',
    lab: 'regulation',
    extraLabs: ['clinical'],
    level: 'advanced'
  }
];

export const MISSION_TITLES = Object.fromEntries(MISSION_CATALOG.map((m) => [m.id, m.title]));
export const MISSION_TOTAL = MISSION_CATALOG.length;

const LEVEL_LABELS = {
  basic: 'Básico',
  intermediate: 'Interm.',
  advanced: 'Avanç.'
};

export function notifyMissionDone(id) {
  if (!id || typeof document === 'undefined') return;
  document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id } }));
}

export function getMissionsForLab(activeLab = 'molecular', showAll = false) {
  if (showAll) return MISSION_CATALOG;
  const matched = MISSION_CATALOG.filter((m) => m.lab === activeLab || (m.extraLabs && m.extraLabs.includes(activeLab)));
  return matched.length ? matched : MISSION_CATALOG.filter((m) => m.level === 'basic');
}

export function renderMissionsList(listEl, { doneSet = new Set(), activeLab = 'molecular', showAll = false } = {}) {
  if (!listEl) return;
  const items = getMissionsForLab(activeLab, showAll);
  listEl.textContent = '';
  for (const m of items) {
    const done = doneSet.has(m.id);
    const li = document.createElement('li');
    li.dataset.mission = m.id;
    li.classList.toggle('is-done', done);

    const chk = document.createElement('span');
    chk.className = 'm-check';
    chk.setAttribute('aria-hidden', 'true');
    chk.textContent = done ? '✓' : '○';

    const txt = document.createElement('span');
    txt.className = 'wb-mission-text';
    const strong = document.createElement('strong');
    strong.textContent = `${m.num}. ${m.title}: `;
    txt.append(strong, document.createTextNode(m.desc));

    const meta = document.createElement('span');
    meta.className = 'wb-mission-meta';
    const lvl = document.createElement('span');
    lvl.className = `wb-mission-lvl is-${m.level} mono`;
    lvl.textContent = LEVEL_LABELS[m.level] || 'Básico';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'beta-btn-mini wb-mission-go';
    btn.dataset.missionGo = m.id;
    btn.textContent = done ? 'Rever →' : 'Iniciar →';

    meta.append(lvl, btn);
    li.append(chk, txt, meta);
    listEl.appendChild(li);
  }
}


export async function executeStartMission(missionId, {
  state,
  missionsDone,
  setMode,
  setLayer,
  switchLab,
  selectReferenceDisease,
  loadCodingDemo,
  highlightDuplexCol,
  onOpenProteinStructure,
  onOpenStudio,
  showBetaToast
}) {
  await setMode?.('workbench');
  if (missionId === 'hbs_cure') {
    await switchLab?.('molecular');
    const sickle = (state.diseases || []).find((d) => d.id === 'sickle');
    if (sickle) selectReferenceDisease?.(sickle);
    else document.querySelector('#wb-ref-list .ref-item[data-ref-id="sickle"]')?.click();
    setTimeout(() => highlightDuplexCol && highlightDuplexCol(20), 60);
    showBetaToast?.('Base #20 destacada (A→T): clique para restaurar GLU (HbA)!', 'fa-magic');
    return;
  }
  if (missionId === 'silent_mut') {
    await switchLab?.('molecular');
    if (!state.currentAnalysis?.dna) await loadCodingDemo?.();
    setTimeout(() => highlightDuplexCol && highlightDuplexCol(6), 60);
    showBetaToast?.('Altere a base #6 destacada (posição wobble) preservando o mesmo aminoácido!', 'fa-magic');
    return;
  }
  if (missionId === 'nonsense_mut') {
    await switchLab?.('molecular');
    if (!state.currentAnalysis?.dna) await loadCodingDemo?.();
    setTimeout(() => highlightDuplexCol && highlightDuplexCol(19), 60);
    showBetaToast?.('Altere a base #19 destacada (CTC→ATC gera UAG STOP em 1 clique)!', 'fa-magic');
    return;
  }
  if (missionId === 'crispr_edit') {
    if (!state.currentAnalysis?.dna) await loadCodingDemo?.();
    await switchLab?.('crispr');
    showBetaToast?.('Selecione um sítio PAM e clique em "Aplicar Edição na Bancada"!', 'fa-dna');
    return;
  }
  if (missionId === 'hbs_rbc') {
    if (missionsDone?.has('hbs_cure')) {
      onOpenProteinStructure?.(4);
    } else {
      await executeStartMission('hbs_cure', {
        state, missionsDone, setMode, setLayer, switchLab, selectReferenceDisease,
        loadCodingDemo, highlightDuplexCol, onOpenProteinStructure, onOpenStudio, showBetaToast
      });
      showBetaToast?.('Restaure HbA (base #20) na Missão 1 primeiro e depois abra Estrutura 4ª Ordem!', 'fa-flag-checkered');
    }
    return;
  }
  const meta = MISSION_CATALOG.find((m) => m.id === missionId);
  if (!meta) return;
  if (meta.studio) {
    await switchLab?.('molecular');
    if (!state.currentAnalysis?.dna) await loadCodingDemo?.();
    await onOpenStudio?.(meta.studio);
    showBetaToast?.(`${meta.title}: ${meta.desc}`, 'fa-flag-checkered');
    return;
  }
  if (meta.level === 'advanced' && document.body?.getAttribute('data-layer') !== 'advanced') {
    setLayer?.('advanced');
  } else if (meta.level === 'intermediate' && document.body?.getAttribute('data-layer') === 'basic') {
    setLayer?.('intermediate');
  }
  await switchLab?.(meta.lab);
  if (meta.subTab) {
    setTimeout(() => {
      const tabBtn = document.querySelector(`#lab-panel-${meta.lab} [data-mendel-tab="${meta.subTab}"], #lab-panel-${meta.lab} [data-ped-tab="${meta.subTab}"], #lab-panel-${meta.lab} [data-res-tab="${meta.subTab}"], #lab-panel-${meta.lab} [data-reg-tab="${meta.subTab}"], #lab-panel-${meta.lab} [data-clin-tab="${meta.subTab}"]`);
      tabBtn?.click();
    }, 50);
  }
  showBetaToast?.(`${meta.title}: ${meta.desc}`, 'fa-flag-checkered');
}
