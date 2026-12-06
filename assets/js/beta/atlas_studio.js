/**
 * assets/js/beta/atlas_studio.js
 * Controlador modular do Atlas Vivo (Capítulos 1 a 9, experimentos embutidos, Roda de Códons,
 * Glossário/Flashcards, Cheque Rápido, DUA Leitura em Voz Alta e navegação sequencial).
 */

import { FALLBACK_DISEASES, CODONS } from './bio.js';
import { hydrateIcons } from './icons.js';
import { getPref, setPref } from './store.js';
import { CODON_64 } from './labs_extra.js';
import {
  renderDiseaseSvg,
  renderChargaffVisual,
  renderSplicingDiagram,
  renderCodonWheel,
  renderAtlasCrisprSvg,
  renderAtlasMendelSvg,
  renderAtlasPopgenSvg,
  renderAtlasCytogenSvg,
  renderAtlasPedigreeSvg,
  renderCentralDogmaVisual
} from './visuals_atlas.js';
import {
  ATLAS_CHAPTER_ORDER,
  ATLAS_CHAPTER_META,
  renderChapterGlossary,
  createQuickCheckController
} from './atlas_extras.js';

const $ = (id) => document.getElementById(id);

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

const ATLAS_DISEASES = {
  sickle: {
    wtBtn: 'GAG (Normal · HbA)',
    mutBtn: 'GTG (Mutante · HbS)',
    wt: ["3'-CTC-5' → 5'-GAG-3'", 'Ácido Glutâmico (Glu · Polar Ácido)', 'Hemácia bicôncava flexível (Normal)', 'Glu possui índice de hidropatia -3.5 (hidrofílico), mantendo a superfície da β-globina solúvel.'],
    mut: ["3'-CAC-5' → 5'-GUG-3'", 'Valina (Val · Apolar Hidrofóbico)', 'Polimerização em desoxi-Hb (Foice)', 'Val possui índice +4.2 (hidrofóbico), criando ponto de adesão entre tetrâmeros.']
  },
  thalassemia: {
    wtBtn: 'UGG (Normal · Trp6)',
    mutBtn: 'UAG (Mutante · Stop*)',
    wt: ["3'-ACC-5' → 5'-UGG-3'", 'Triptofano (Trp · Apolar)', 'Cadeia β-globina íntegra (146 aa)', 'O códon UGG codifica Trp; a tradução segue normalmente até o códon de parada fisiológico.'],
    mut: ["3'-ATC-5' → 5'-UAG-3'", 'STOP (Parada Prematura Âmbar)', 'Cadeia truncada (Beta-Talassemia)', 'Troca pontual única c.17G>A (p.Trp6* no modelo 24 pb, homóloga à β⁰-talassemia humana HBB c.114G>A / p.Trp38*) gera UAG prematuro e aciona NMD.']
  },
  cftr: {
    wtBtn: 'UUU (Normal · Phe508)',
    mutBtn: 'ΔUUU (Mutante · ΔF508)',
    wt: ["3'-AAA-5' → 5'-UUU-3'", 'Fenilalanina (Phe508 · Apolar)', 'Canal CFTR dobrado na membrana', 'Transporte normal de íons Cl⁻ através do epitélio respiratório.'],
    mut: ["3'-del(AAA)-5' → ΔUUU", 'Deleção ΔF508 (In-frame)', 'Retenção no Retículo Endoplasmático', 'Perda in-frame de 3 nt remove Phe508, impedindo o dobramento correto do canal CFTR.']
  }
};

export function initAtlasStudio({
  getDiseases,
  getCurrentDna,
  loadSequenceInWorkbench,
  setMode,
  loadCodingDemo
}) {
  let currentAtlasCh = 'dogma';

  const renderAtlasDisease = () => {
    const dKey = $('atlas-disease-select')?.value || 'sickle';
    const dObj = ATLAS_DISEASES[dKey] || ATLAS_DISEASES.sickle;
    const isMut = document.querySelector('.inline-allele-btn.active')?.dataset.allele === 'mut';
    const info = dObj[isMut ? 'mut' : 'wt'];
    if ($('atlas-allele-wt')) $('atlas-allele-wt').textContent = dObj.wtBtn;
    if ($('atlas-allele-mut')) $('atlas-allele-mut').textContent = dObj.mutBtn;
    if ($('atlas-inline-codon')) $('atlas-inline-codon').textContent = info[0];
    if ($('atlas-inline-aa')) $('atlas-inline-aa').textContent = info[1];
    if ($('atlas-inline-pheno')) $('atlas-inline-pheno').textContent = info[2];
    if ($('atlas-inline-adv')) $('atlas-inline-adv').textContent = info[3];
    renderDiseaseSvg($('atlas-disease-svg'), dKey, isMut);
  };
  $('atlas-disease-select')?.addEventListener('change', renderAtlasDisease);
  document.querySelectorAll('.inline-allele-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.inline-allele-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderAtlasDisease();
    });
  });
  $('atlas-send-to-bench')?.addEventListener('click', () => {
    const dKey = $('atlas-disease-select')?.value || 'sickle';
    const isMut = document.querySelector('.inline-allele-btn.active')?.dataset.allele === 'mut';
    const list = getDiseases?.() || [];
    const catalog = list.length ? list : FALLBACK_DISEASES;
    const found = catalog.find(d => d.id === dKey) || catalog[0];
    if (found) {
      loadSequenceInWorkbench({
        dna: isMut ? found.mutDna : found.wildDna,
        wildDna: found.wildDna,
        activeRef: found,
        customTitle: '',
        compareWt: true
      });
      document.querySelectorAll('#wb-ref-list .ref-item').forEach((el) => {
        el.classList.toggle('active', el.textContent.startsWith(found.gene) && el.textContent.includes(found.title));
      });
    }
    setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
  });
  renderAtlasDisease();

  // Progresso, Glossário, Cheque Rápido & Paginação Sequencial do Atlas (Cap. 1 -> 9)
  const visitedSet = new Set(safeJsonParse(getPref('proteinSynthesis.atlasVisited', '["dogma"]'), ['dogma']));
  const solvedQuizSet = new Set(safeJsonParse(getPref('proteinSynthesis.atlasQuizDone', '[]'), []));
  const quickCheck = createQuickCheckController({
    solvedSet: solvedQuizSet,
    onSolved: (chSolved) => {
      solvedQuizSet.add(chSolved);
      setPref('proteinSynthesis.atlasQuizDone', JSON.stringify([...solvedQuizSet]));
    }
  });

  // Cap. 1: Dogma Central da Biologia Molecular (Fluxo Geral + Visão Celular + Atalhos aos 3 Simuladores)
  let dogmaView = 'flow';
  let dogmaStage = 'replication';
  const renderDogmaChapter = () => {
    $('dogma-view-flow')?.classList.toggle('active', dogmaView === 'flow');
    $('dogma-view-flow')?.setAttribute('aria-pressed', String(dogmaView === 'flow'));
    $('dogma-view-cell')?.classList.toggle('active', dogmaView === 'cell');
    $('dogma-view-cell')?.setAttribute('aria-pressed', String(dogmaView === 'cell'));
    renderCentralDogmaVisual($('atlas-dogma-svg'), $('atlas-dogma-detail'), {
      view: dogmaView,
      activeStage: dogmaStage,
      onSelectStage: (st) => {
        dogmaStage = st;
        renderDogmaChapter();
      },
      onOpenSim: async (st) => {
        setMode('workbench');
        document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
        if (!getCurrentDna?.()) await loadCodingDemo?.();
        if (st === 'transcription') $('wb-transcription-btn')?.click();
        else if (st === 'translation') $('wb-ribosome-btn')?.click();
        else $('wb-replication-btn')?.click();
      }
    });
  };
  $('dogma-view-flow')?.addEventListener('click', () => { dogmaView = 'flow'; renderDogmaChapter(); });
  $('dogma-view-cell')?.addEventListener('click', () => { dogmaView = 'cell'; renderDogmaChapter(); });
  renderDogmaChapter();

  const selectAtlasChapter = (ch) => {
    if (!ATLAS_CHAPTER_ORDER.includes(ch)) return;
    currentAtlasCh = ch;
    visitedSet.add(ch);
    setPref('proteinSynthesis.atlasVisited', JSON.stringify([...visitedSet]));

    let activeTab = null;
    document.querySelectorAll('#atlas-chapter-tabs [data-atlas-ch]').forEach((b) => {
      const isCur = b.dataset.atlasCh === ch;
      if (isCur) activeTab = b;
      b.classList.toggle('active', isCur);
      b.setAttribute('aria-selected', isCur ? 'true' : 'false');
      b.classList.toggle('is-visited', visitedSet.has(b.dataset.atlasCh));
    });
    activeTab?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if ($('atlas-tts-btn')) {
      $('atlas-tts-btn').setAttribute('aria-pressed', 'false');
      $('atlas-tts-btn').innerHTML = '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir Resumo';
      hydrateIcons($('atlas-tts-btn'));
    }

    document.querySelectorAll('.atlas-article .atlas-chapter').forEach((el) => {
      el.hidden = el.id !== `atlas-ch-${ch}`;
    });

    const idx = ATLAS_CHAPTER_ORDER.indexOf(ch);
    const total = ATLAS_CHAPTER_ORDER.length;
    const isLast = idx === total - 1;
    const meta = ATLAS_CHAPTER_META[ch] || ATLAS_CHAPTER_META.dna;
    if ($('atlas-progress-label')) $('atlas-progress-label').textContent = `Capítulo ${idx + 1} de ${total} · ${visitedSet.size}/${total} lidos`;
    if ($('atlas-prev-btn')) $('atlas-prev-btn').disabled = idx === 0;
    const nextBtn = $('atlas-next-btn');
    if (nextBtn) {
      nextBtn.disabled = false;
      nextBtn.dataset.action = isLast ? 'evaluation' : 'next';
      nextBtn.innerHTML = isLast
        ? 'Ir para Avaliação Completa <i class="fas fa-graduation-cap" aria-hidden="true"></i>'
        : 'Próximo Capítulo <i class="fas fa-arrow-right" aria-hidden="true"></i>';
      hydrateIcons(nextBtn);
    }
    if ($('notebook-ch-tag')) $('notebook-ch-tag').textContent = meta.tag;
    if ($('notebook-prompt-hint')) $('notebook-prompt-hint').textContent = meta.hint;

    renderChapterGlossary(ch);
    quickCheck.renderForChapter(ch);
  };

  document.querySelectorAll('#atlas-chapter-tabs [data-atlas-ch]').forEach((btn, i, list) => {
    btn.addEventListener('click', () => selectAtlasChapter(btn.dataset.atlasCh));
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = e.key === 'ArrowRight' ? list[(i + 1) % list.length] : list[(i - 1 + list.length) % list.length];
      selectAtlasChapter(next.dataset.atlasCh);
      next.focus();
    });
  });

  // DUA: Leitura em Voz Alta (SpeechSynthesis pt-BR) & Atalho de Caderno para Tablet/Mobile
  const ttsBtn = $('atlas-tts-btn');
  if (ttsBtn) {
    if (!('speechSynthesis' in window)) {
      ttsBtn.hidden = true;
    } else {
      ttsBtn.addEventListener('click', () => {
        if (window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          ttsBtn.setAttribute('aria-pressed', 'false');
          ttsBtn.innerHTML = '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir Resumo';
          hydrateIcons(ttsBtn);
          return;
        }
        const art = document.querySelector(`#atlas-ch-${currentAtlasCh}`);
        if (!art) return;
        const parts = [...art.querySelectorAll('h1, .atlas-lead, .concept-card:not([hidden])')]
          .filter(el => el.offsetParent !== null)
          .map(el => el.textContent.trim());
        const u = new SpeechSynthesisUtterance(parts.join('. '));
        u.lang = 'pt-BR';
        const resetTtsBtn = () => {
          ttsBtn.setAttribute('aria-pressed', 'false');
          ttsBtn.innerHTML = '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir Resumo';
          hydrateIcons(ttsBtn);
        };
        u.onend = resetTtsBtn;
        u.onerror = resetTtsBtn;
        ttsBtn.setAttribute('aria-pressed', 'true');
        ttsBtn.innerHTML = '<i class="fas fa-stop" aria-hidden="true"></i> Parar Áudio';
        hydrateIcons(ttsBtn);
        window.speechSynthesis.speak(u);
      });
    }
  }
  $('atlas-jump-notebook-btn')?.addEventListener('click', () => {
    $('atlas-sidebar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => $('notebook-input')?.focus({ preventScroll: true }), 350);
  });

  $('atlas-prev-btn')?.addEventListener('click', () => {
    const idx = ATLAS_CHAPTER_ORDER.indexOf(currentAtlasCh);
    if (idx > 0) selectAtlasChapter(ATLAS_CHAPTER_ORDER[idx - 1]);
  });
  $('atlas-next-btn')?.addEventListener('click', () => {
    const nextBtn = $('atlas-next-btn');
    if (nextBtn?.dataset.action === 'evaluation') {
      setMode('evaluation');
      return;
    }
    const idx = ATLAS_CHAPTER_ORDER.indexOf(currentAtlasCh);
    if (idx < ATLAS_CHAPTER_ORDER.length - 1) selectAtlasChapter(ATLAS_CHAPTER_ORDER[idx + 1]);
  });
  selectAtlasChapter('dogma');

  // Cap. 1 -> Abrir animação da Replicação do DNA diretamente
  $('atlas-open-repl-btn')?.addEventListener('click', async () => {
    if (!getCurrentDna?.()) {
      const list = getDiseases?.() || [];
      const demo = (list[0] || FALLBACK_DISEASES[0]).wildDna;
      await loadSequenceInWorkbench({ dna: demo, wildDna: demo });
    }
    $('wb-replication-btn')?.click();
  });

  // Capítulos 6 a 9 do Atlas Vivo (CRISPR, Mendel, PopGen HW, Citogenética + Heredogramas)
  document.querySelectorAll('[data-atlas-crispr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-atlas-crispr]').forEach(b => b.classList.toggle('active', b === btn));
      renderAtlasCrisprSvg($('atlas-crispr-svg'), btn.dataset.atlasCrispr);
    });
  });
  renderAtlasCrisprSvg($('atlas-crispr-svg'), 'nhej');

  const updateAtlasMendel = () => renderAtlasMendelSvg($('atlas-mendel-svg'), $('atlas-mendel-select')?.value || 'complete');
  $('atlas-mendel-select')?.addEventListener('change', updateAtlasMendel);
  updateAtlasMendel();

  const updateAtlasPopgen = () => {
    const pVal = Number($('atlas-hw-p')?.value || 0.5);
    const sVal = Number($('atlas-hw-s')?.value || 0);
    if ($('atlas-hw-p-val')) $('atlas-hw-p-val').textContent = pVal.toFixed(2);
    if ($('atlas-hw-s-val')) $('atlas-hw-s-val').textContent = sVal.toFixed(2);
    renderAtlasPopgenSvg($('atlas-popgen-svg'), pVal, sVal, $('atlas-popgen-summary'));
  };
  $('atlas-hw-p')?.addEventListener('input', updateAtlasPopgen);
  $('atlas-hw-s')?.addEventListener('input', updateAtlasPopgen);
  updateAtlasPopgen();

  document.querySelectorAll('[data-atlas-cyto]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-atlas-cyto]').forEach(b => b.classList.toggle('active', b === btn));
      renderAtlasCytogenSvg($('atlas-cytogen-svg'), btn.dataset.atlasCyto);
    });
  });
  renderAtlasCytogenSvg($('atlas-cytogen-svg'), 'normal');

  const updateAtlasPedigree = () => {
    renderAtlasPedigreeSvg($('atlas-pedigree-svg'), $('atlas-pedigree-desc'), $('atlas-pedigree-select')?.value || 'AR');
  };
  $('atlas-pedigree-select')?.addEventListener('change', updateAtlasPedigree);
  updateAtlasPedigree();

  document.querySelectorAll('[data-open-lab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMode('workbench');
      document.querySelector(`#beta-lab-switcher [data-lab="${btn.dataset.openLab}"]`)?.click();
    });
  });

  // Cap. 2: Regra de Chargaff
  const updateChargaff = () => {
    const a = Number($('chargaff-a')?.value || 28);
    if ($('chargaff-a-val')) $('chargaff-a-val').textContent = `${a}%`;
    const t = a;
    const gc = (100 - 2 * a) / 2;
    const out = $('chargaff-output');
    if (out) {
      out.textContent = '';
      [['A', `${a}%`], ['T', `${t}%`], ['C', `${gc}%`], ['G', `${gc}%`]].forEach(([k, v]) => {
        const tile = document.createElement('div');
        tile.className = 'metric-tile';
        tile.innerHTML = `<span>${k}</span><strong class="mono">${v}</strong>`;
        out.appendChild(tile);
      });
    }
    renderChargaffVisual($('chargaff-bar'), $('chargaff-helix-svg'), a);
  };
  $('chargaff-a')?.addEventListener('input', updateChargaff);
  updateChargaff();

  // Cap. 3: Splicing & Splicing Alternativo
  const updateSplicing = () => {
    const spliced = Boolean($('atlas-splicing-toggle')?.checked);
    const skipExon2 = spliced && Boolean($('atlas-splicing-alt')?.checked);
    if ($('atlas-splicing-alt')) $('atlas-splicing-alt').disabled = !spliced;
    renderSplicingDiagram($('atlas-splicing-diagram'), { spliced, skipExon2 });
    const view = $('atlas-splicing-view');
    if (view) {
      if (!spliced) {
        view.textContent = "Pré-RNAm: 5'-[Éxon 1: AUG GUG]--[Íntron 1]--[Éxon 2: CAC CUG]--[Íntron 2]--[Éxon 3: GAG UAA]-3'";
      } else if (skipExon2) {
        view.textContent = "Isoforma Alternativa (ΔÉxon 2): 5'-[Éxon 1: AUG GUG]-[Éxon 3: GAG UAA]-3' (3 aa)";
      } else {
        view.textContent = "RNAm Maduro: 5'-[Éxon 1: AUG GUG]-[Éxon 2: CAC CUG]-[Éxon 3: GAG UAA]-3' (5 aa)";
      }
    }
  };
  $('atlas-splicing-toggle')?.addEventListener('change', updateSplicing);
  $('atlas-splicing-alt')?.addEventListener('change', updateSplicing);
  $('atlas-splicing-send-btn')?.addEventListener('click', () => {
    const spliced = Boolean($('atlas-splicing-toggle')?.checked);
    const skipExon2 = spliced && Boolean($('atlas-splicing-alt')?.checked);
    const dna = skipExon2 ? 'TACCACCTCATT' : 'TACCACGTGGACCTCATT';
    loadSequenceInWorkbench({
      dna,
      wildDna: 'TACCACGTGGACCTCATT',
      activeRef: null,
      customTitle: skipExon2 ? 'Isoforma Splicing Alternativo (ΔÉxon 2)' : 'RNAm Maduro (Éxons 1–3)'
    });
    setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
  });
  updateSplicing();

  // Cap. 4: Roda de Códons SVG & Matriz 64 Códons
  const sendCodonToBench = (codon) => {
    const rnaToDna = { A: 'T', U: 'A', C: 'G', G: 'C' };
    const dnaTrip = codon.split('').map(x => rnaToDna[x]).join('');
    const dna = codon === 'AUG' ? 'TACAAAGGG' : `TAC${dnaTrip}`;
    loadSequenceInWorkbench({
      dna,
      wildDna: dna,
      activeRef: null,
      customTitle: `Códon ${codon} (${CODON_64[codon] || ''})`
    });
    setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
  };

  const syncCodonMatrixHighlight = (selectedCodon, info) => {
    const abbr = String(info?.abbr || '').replace('*', '').toUpperCase();
    document.querySelectorAll('#atlas-codon-quickgrid .codon-64-btn').forEach((btn) => {
      const c = btn.dataset.codon;
      btn.classList.toggle('is-active', c === selectedCodon);
      btn.classList.toggle('is-synonym', Boolean(abbr && c !== selectedCodon && btn.dataset.aa === abbr));
    });
  };

  const wheelCtrl = renderCodonWheel($('atlas-codon-wheel-svg'), $('atlas-codon-detail'), sendCodonToBench, syncCodonMatrixHighlight);

  const codonGrid = $('atlas-codon-quickgrid');
  if (codonGrid) {
    let lockedCodon = 'AUG';
    const codonClassCss = (type = '', aaTxt = '') => {
      if (aaTxt === 'STOP' || type === 'Término') return 'codon-cls-stop';
      if (type.includes('Ácido')) return 'codon-cls-acid';
      if (type.includes('Básico')) return 'codon-cls-basic';
      if (type.includes('Polar')) return 'codon-cls-polar';
      return 'codon-cls-apolar';
    };
    Object.entries(CODON_64).forEach(([codon, aa]) => {
      const b = document.createElement('button');
      b.type = 'button';
      const chemCls = codonClassCss(CODONS[codon]?.type || '', aa);
      b.className = `codon-64-btn ${chemCls}`;
      b.dataset.codon = codon;
      b.dataset.aa = aa.replace('*', '').toUpperCase();
      b.textContent = `${codon} · ${aa}`;
      b.addEventListener('mouseenter', () => wheelCtrl?.selectCodon(codon));
      b.addEventListener('focus', () => wheelCtrl?.selectCodon(codon));
      b.addEventListener('click', () => {
        lockedCodon = codon;
        wheelCtrl?.selectCodon(codon);
      });
      codonGrid.appendChild(b);
    });
    codonGrid.addEventListener('mouseleave', () => wheelCtrl?.selectCodon(lockedCodon));
    wheelCtrl?.selectCodon('AUG');
  }

  return {
    selectAtlasChapter,
    getCurrentChapter: () => currentAtlasCh,
    getSolvedQuizSet: () => solvedQuizSet
  };
}
