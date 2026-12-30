/**
 * assets/js/beta/workbench/molecular_editor.js
 * Editor in-place de bases no DNA duplex, hover sincronizado, snapshots, caderno de notas e exportação Markdown.
 */

import { convertCodingToTemplate, parseFasta } from '../bio.js';
import { getPref, getJsonPref, setPref } from '../store.js';

const RECENT_SEQS_KEY = 'proteinSynthesis.recentSeqs';

export function recordRecentSequence(dna, label = '') {
  const clean = String(dna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  if (clean.length < 9) return [];
  const prev = getJsonPref(RECENT_SEQS_KEY, []);
  const list = Array.isArray(prev) ? prev.filter((item) => item && item.dna && item.dna !== clean) : [];
  const shortLabel = String(label || '').trim().slice(0, 22) || `${clean.slice(0, 9)}…`;
  const next = [{ dna: clean, label: shortLabel, len: clean.length }, ...list].slice(0, 5);
  setPref(RECENT_SEQS_KEY, JSON.stringify(next));
  return next;
}

export function renderRecentSequences({ $, onSelect }) {
  const host = $('wb-recent-seqs');
  if (!host) return;
  if (getPref('proteinSynthesis.showRecentSeqs', '0') !== '1') {
    host.hidden = true;
    host.textContent = '';
    return;
  }
  const saved = getJsonPref(RECENT_SEQS_KEY, []);
  const list = Array.isArray(saved) ? saved.filter((x) => x && x.dna && x.dna.length >= 9).slice(0, 5) : [];
  host.textContent = '';
  if (!list.length) {
    host.hidden = true;
    return;
  }
  const lbl = document.createElement('span');
  lbl.className = 'wb-recent-label';
  lbl.textContent = 'Recentes:';
  host.appendChild(lbl);
  list.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wb-recent-chip mono';
    btn.textContent = `${item.label} (${item.len} nt)`;
    btn.title = `Carregar ${item.label} (${item.len} nt)`;
    btn.addEventListener('click', () => onSelect?.(item));
    host.appendChild(btn);
  });
  host.hidden = false;
}

export function bindFastaDropZone({ dropEl, onLoadFasta, showBetaToast }) {
  if (!dropEl || dropEl.dataset.fastaDropBound === '1') return;
  dropEl.dataset.fastaDropBound = '1';
  const stopEvt = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
  dropEl.addEventListener('dragenter', (ev) => { stopEvt(ev); dropEl.classList.add('is-drag-over'); });
  dropEl.addEventListener('dragover', (ev) => { stopEvt(ev); dropEl.classList.add('is-drag-over'); });
  dropEl.addEventListener('dragleave', (ev) => {
    if (!dropEl.contains(ev.relatedTarget)) dropEl.classList.remove('is-drag-over');
  });
  dropEl.addEventListener('drop', async (ev) => {
    stopEvt(ev);
    dropEl.classList.remove('is-drag-over');
    const file = ev.dataTransfer?.files?.[0];
    if (!file) return;
    const text = (await file.text()).slice(0, 50000);
    const parsed = parseFasta(text);
    const dna = String(parsed.sequence || '').trim();
    if (!dna.length) {
      showBetaToast?.('Nenhuma base válida (A/T/C/G/U) encontrada no arquivo solto.', 'fa-exclamation-triangle');
      return;
    }
    onLoadFasta?.({ header: parsed.header || '', dna, fileName: file.name || 'FASTA' });
    showBetaToast?.(`Arquivo ${file.name || 'FASTA'} carregado (${dna.length} nt).`, 'fa-file-import');
  });
}

export async function renderSnapshotsList({ $, listRecords, pushUndoSnapshot, state, setLastObservedDna, writeTemplateToInput, refreshWorkbench }) {
  const list = await listRecords('snapshots');
  const host = $('wb-snapshots-list');
  if (!host) return;
  host.textContent = '';
  if (!list.length) {
    const p = document.createElement('p');
    p.className = 'ins-empty-notice u-m-0';
    p.textContent = 'Nenhuma sequência salva ainda.';
    host.appendChild(p);
    return;
  }
  list.slice(0, 6).forEach((snap) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'snapshot-item';
    const label = document.createElement('span');
    label.textContent = snap.label || 'Snapshot';
    const seq = document.createElement('span');
    seq.className = 'mono';
    seq.textContent = `${snap.dna.slice(0, 9)}…`;
    btn.append(label, seq);
    btn.addEventListener('click', () => {
      pushUndoSnapshot($('wb-dna-input').value);
      state.customTitle = '';
      state.wildDna = snap.dna;
      state.selectedOrfFrame = null;
      if (writeTemplateToInput) {
        writeTemplateToInput(snap.dna);
      } else {
        $('wb-dna-input').value = snap.dna;
        setLastObservedDna(snap.dna);
      }
      refreshWorkbench();
    });
    host.appendChild(btn);
  });
}

export async function renderNotebookList({ $, listRecords, deleteRecord }) {
  const notes = await listRecords('notebook');
  const ul = $('notebook-list');
  if (!ul) return;
  ul.textContent = '';
  if (!notes.length) {
    const empty = document.createElement('li');
    empty.className = 'muted-text';
    empty.textContent = 'Nenhuma nota salva ainda.';
    ul.appendChild(empty);
    return;
  }
  notes.forEach((n) => {
    const li = document.createElement('li');
    li.className = 'notebook-item';
    const body = document.createElement('div');
    body.className = 'notebook-item-body';
    if (n.chapterTag) {
      const tag = document.createElement('span');
      tag.className = 'notebook-item-tag mono';
      tag.textContent = n.chapterTag;
      body.appendChild(tag);
    }
    const txt = document.createElement('span');
    txt.className = 'notebook-item-text';
    txt.textContent = n.text;
    body.appendChild(txt);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'notebook-del-btn';
    del.title = 'Excluir nota';
    del.setAttribute('aria-label', 'Excluir nota');
    del.textContent = '✕';
    del.addEventListener('click', async () => {
      await deleteRecord('notebook', n.id);
      renderNotebookList({ $, listRecords, deleteRecord });
    });
    li.append(body, del);
    ul.appendChild(li);
  });
}

export function bindNotebookCerTools({ $, listRecords, downloadBlob, showBetaToast, getActiveSeqSummary } = {}) {
  const tplBtn = $('notebook-cer-tpl-btn');
  if (tplBtn && tplBtn.dataset.cerBound !== '1') {
    tplBtn.dataset.cerBound = '1';
    tplBtn.addEventListener('click', () => {
      const inp = $('notebook-input');
      if (!inp) return;
      const seqInfo = getActiveSeqSummary?.() || '';
      const tpl = [
        'Afirmação: ',
        `Evidência (Bancada/Lab): ${seqInfo}`,
        'Raciocínio molecular: '
      ].join('\n');
      inp.value = inp.value.trim() ? `${inp.value.trim()}\n\n${tpl}` : tpl;
      inp.focus();
    });
  }
  const expBtn = $('notebook-export-md-btn');
  if (expBtn && expBtn.dataset.cerBound !== '1') {
    expBtn.dataset.cerBound = '1';
    expBtn.addEventListener('click', async () => {
      const notes = await listRecords('notebook');
      if (!notes.length) {
        showBetaToast?.('Nenhuma nota salva ainda para exportar.', 'fa-exclamation-triangle');
        return;
      }
      const md = [
        '# Relatório de Caderno Científico CER — ProteinSynthesis 3.0',
        `Gerado em: ${new Date().toISOString().slice(0, 10)}`,
        '',
        ...notes.map((n, i) => `## ${i + 1}. ${n.chapterTag || 'Nota'}\n\n${n.text}\n`)
      ].join('\n');
      downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'caderno-cer-proteinsynthesis.md');
    });
  }
}

export function exportWorkbenchMarkdownReport({ $, state, showBetaToast, downloadBlob, classifyMutation, formatHgvsVariant, computeAdvancedBioMetrics, scanRestrictionSites, computeCodonUsageRscu, GENETIC_CODES }) {
  const cur = state.currentAnalysis;
  if (!cur) {
    showBetaToast('Carregue ou digite uma sequência na Bancada antes de exportar o Relatório (.md).', 'fa-exclamation-triangle');
    const preview = $('docente-preview');
    if (preview) {
      const warn = document.createElement('p');
      warn.className = 'muted-text';
      warn.textContent = 'Carregue ou digite uma sequência na Bancada antes de exportar o Relatório Científico (.md).';
      preview.prepend(warn);
    }
    return;
  }
  const mut = classifyMutation(state.wildAnalysis, cur);
  const hgvs = state.wildAnalysis ? formatHgvsVariant(state.wildAnalysis, cur) : '';
  const adv = computeAdvancedBioMetrics(cur);
  const dig = scanRestrictionSites(cur.complementDna || '');
  const rscuTop = computeCodonUsageRscu(cur).slice(0, 6).map(r => `${r.codon}(${r.abbr})=${r.rscu}`).join(', ') || '—';
  const codeLabel = GENETIC_CODES[cur.geneticCode]?.name || 'Nuclear Padrão (NCBI #1)';
  const prot1Letter = cur.protein.map(p => p.aa).join('') || '—';
  const orfSummary = (cur.orfs || [])
    .filter(o => o.hasOrf)
    .map(o => `  - Quadro ${o.frame}: início nt ${o.startNt}, ${o.lengthAa} aa${o.hasStop ? ' (com STOP)' : ''}`)
    .join('\n') || '  - Nenhum ORF completo localizado.';
  const md = [
    `# Relatório Científico — ${cur.header}`,
    `- **Código Genético:** ${codeLabel}`,
    `- **DNA Molde (3'→5'):** \`${cur.dna}\``,
    `- **DNA Codificante (5'→3'):** \`${cur.complementDna}\``,
    `- **RNAm (5'→3'):** \`${cur.mrna}\``,
    `- **Classificação / HGVS:** ${mut.label}${hgvs ? ` (\`${hgvs}\`)` : ''}`,
    `- **Comprimento:** ${cur.lengthNt} nt | ${cur.biochemistry.lengthAa} aa | **GC:** ${cur.gcPercent}% | **%GC3:** ${adv.gc3Percent}%`,
    `- **Bioquímica:** ${cur.biochemistry.mwKda} kDa | **pI:** ${cur.biochemistry.pI} | **Carga (pH 7.4):** ${cur.biochemistry.netCharge74} | **GRAVY:** ${cur.biochemistry.gravy} | **ε₂₈₀:** ${adv.eps280} M⁻¹cm⁻¹`,
    `- **RSCU (Top códons):** ${rscuTop}`,
    `- **Tm Primer (5'→3', ${adv.primerSeq.length} nt):** ${adv.primerTm} °C (\`${adv.primerSeq}\`)`,
    `- **Restrição:** ${dig.hits.length ? dig.hits.map(h => `${h.enzyme}@${h.start}`).join(', ') + ` (Fragmentos: ${dig.fragments.join('+')} pb)` : 'Sem sítios clássicos'}`,
    `- **Proteína (3 letras):** ${cur.protein.map(p => p.abbr).join('-')}`,
    `- **Proteína (1 letra):** \`${prot1Letter}\``,
    `## Quadros de Leitura (6 Frames)\n${orfSummary}`
  ].join('\n');
  downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'relatorio-proteinsynthesis.md');
  showBetaToast('Relatório Científico (.md) exportado com sucesso.');
}

export function highlightDuplexCol(pos1) {
  const col = document.querySelector(`#wb-duplex-grid .bp-col:nth-child(${pos1})`);
  if (!col) return;
  col.classList.remove('is-guided-target');
  void col.offsetWidth;
  col.classList.add('is-guided-target');
  col.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'center' });
}

export function initMolecularDuplexEditor({ $, pushUndoSnapshot, refreshWorkbench, setLastObservedDna, exportMenu }) {
  // Edição in-place de bases diretamente na fita de DNA (#wb-duplex-grid) + Popover Touch + Ctrl+Z
  const CYCLE_BASE = { A: 'T', T: 'C', C: 'G', G: 'A' };
  const basePopover = $('wb-base-popover');
  let activePopoverIdx = -1;

  const getTemplateSeq = () => {
    const inp = $('wb-dna-input');
    const isCoding = Boolean($('wb-coding-mode')?.checked);
    const raw = String(inp?.value || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
    return { inp, isCoding, tpl: isCoding ? convertCodingToTemplate(raw) : raw };
  };

  const commitTemplateSeq = (inp, isCoding, nextTpl) => {
    const nextInput = isCoding ? convertCodingToTemplate(nextTpl) : nextTpl;
    inp.value = nextInput;
    setLastObservedDna(nextInput);
    refreshWorkbench();
  };

  const closeBasePopover = () => {
    activePopoverIdx = -1;
    if (basePopover) basePopover.hidden = true;
  };

  const setBaseAt = (idx, newBase) => {
    const { inp, isCoding, tpl } = getTemplateSeq();
    if (idx < 0 || idx >= tpl.length || !/^[ATCG]$/.test(newBase)) return;
    if (tpl[idx] === newBase) return;
    pushUndoSnapshot(inp.value);
    const nextTpl = tpl.slice(0, idx) + newBase + tpl.slice(idx + 1);
    commitTemplateSeq(inp, isCoding, nextTpl);
    openBasePopover(idx, newBase);
  };

  const insertBaseAfter = (idx, newBase = 'A') => {
    const { inp, isCoding, tpl } = getTemplateSeq();
    if (idx < 0 || idx >= tpl.length) return;
    pushUndoSnapshot(inp.value);
    const nextTpl = tpl.slice(0, idx + 1) + newBase + tpl.slice(idx + 1);
    commitTemplateSeq(inp, isCoding, nextTpl);
    openBasePopover(idx + 1, newBase);
  };

  const editBaseAt = (idx, isDelete = false) => {
    const { inp, isCoding, tpl } = getTemplateSeq();
    if (idx < 0 || idx >= tpl.length) return;
    pushUndoSnapshot(inp.value);
    const nextBase = CYCLE_BASE[tpl[idx]] || 'A';
    const nextTpl = isDelete
      ? tpl.slice(0, idx) + tpl.slice(idx + 1)
      : tpl.slice(0, idx) + nextBase + tpl.slice(idx + 1);
    commitTemplateSeq(inp, isCoding, nextTpl);
    if (isDelete) closeBasePopover();
    else openBasePopover(idx, nextBase);
  };

  const openBasePopover = (idx, knownBase = null) => {
    if (!basePopover) return;
    const { tpl } = getTemplateSeq();
    if (idx < 0 || idx >= tpl.length) {
      closeBasePopover();
      return;
    }
    activePopoverIdx = idx;
    const curBase = knownBase || tpl[idx];
    basePopover.textContent = '';

    const posTag = document.createElement('span');
    posTag.className = 'wb-pop-pos';
    posTag.textContent = `Base #${idx + 1} (${curBase})`;
    basePopover.appendChild(posTag);

    const group = document.createElement('div');
    group.className = 'wb-pop-group';
    ['A', 'T', 'C', 'G'].forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `wb-pop-base base-${b.toLowerCase()}${b === curBase ? ' is-current' : ''}`;
      btn.textContent = b;
      btn.title = `Definir posição ${idx + 1} como ${b}`;
      btn.addEventListener('click', () => setBaseAt(idx, b));
      group.appendChild(btn);
    });
    basePopover.appendChild(group);

    const actions = document.createElement('div');
    actions.className = 'wb-pop-actions';

    const insBtn = document.createElement('button');
    insBtn.type = 'button';
    insBtn.className = 'beta-btn-mini';
    insBtn.textContent = '+ Inserir';
    insBtn.title = `Inserir uma base logo após a posição ${idx + 1}`;
    insBtn.addEventListener('click', () => insertBaseAfter(idx, curBase));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'beta-btn-mini is-danger';
    delBtn.textContent = '✕ Deletar';
    delBtn.title = `Remover a base na posição ${idx + 1}`;
    delBtn.addEventListener('click', () => editBaseAt(idx, true));

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'beta-btn-mini';
    closeBtn.textContent = 'Fechar';
    closeBtn.addEventListener('click', closeBasePopover);

    actions.append(insBtn, delBtn, closeBtn);
    basePopover.appendChild(actions);
    basePopover.hidden = false;
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (exportMenu?.open) exportMenu.open = false;
      if (basePopover && !basePopover.hidden) closeBasePopover();
    }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      if (e.target.closest('input, textarea')) return;
      const undoBtn = $('wb-undo-btn');
      if (undoBtn && !undoBtn.disabled) {
        e.preventDefault();
        undoBtn.click();
      }
    }
  });
  basePopover?.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', (e) => {
    if (!basePopover || basePopover.hidden) return;
    if (!e.target?.isConnected || basePopover.contains(e.target) || e.target.closest?.('#wb-duplex-grid')) return;
    closeBasePopover();
  });
  let lastDnaPointerType = 'mouse';
  $('wb-duplex-grid')?.addEventListener('pointerdown', (e) => {
    lastDnaPointerType = e.pointerType || 'mouse';
  });
  $('wb-duplex-grid')?.addEventListener('click', (e) => {
    const chip = e.target.closest?.('.nt-editable[data-nt-idx]')
      || e.target.closest?.('.bp-col')?.querySelector?.('.nt-editable[data-nt-idx]');
    if (!chip) return;
    const idx = Number(chip.dataset.ntIdx);
    if (lastDnaPointerType === 'touch' && (basePopover?.hidden || activePopoverIdx !== idx)) {
      lastDnaPointerType = 'mouse';
      openBasePopover(idx);
      return;
    }
    lastDnaPointerType = 'mouse';
    editBaseAt(idx, e.shiftKey);
  });
  $('wb-duplex-grid')?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const chip = e.target.closest?.('.nt-editable[data-nt-idx]')
      || e.target.closest?.('.bp-col')?.querySelector?.('.nt-editable[data-nt-idx]');
    if (!chip) return;
    e.preventDefault();
    editBaseAt(Number(chip.dataset.ntIdx), e.shiftKey);
  });

  // Hover sincronizado DNA ↔ mRNA ↔ Alinhamento ↔ Proteína ↔ Hidropatia
  const molPanel = $('lab-panel-molecular');
  let activeSyncCodon = null;
  const setSyncHover = (cIdx) => {
    if (cIdx === activeSyncCodon) return;
    molPanel?.querySelectorAll('.is-sync-hover').forEach(el => el.classList.remove('is-sync-hover'));
    activeSyncCodon = cIdx;
    if (cIdx !== null && cIdx !== '') {
      molPanel?.querySelectorAll(`[data-codon-idx="${cIdx}"]`).forEach(el => el.classList.add('is-sync-hover'));
    }
  };
  molPanel?.addEventListener('mouseover', (e) => {
    const hit = e.target.closest?.('[data-codon-idx]');
    setSyncHover(hit ? hit.dataset.codonIdx : null);
  });
  molPanel?.addEventListener('mouseleave', () => setSyncHover(null));
  molPanel?.addEventListener('focusin', (e) => {
    const hit = e.target.closest?.('[data-codon-idx]');
    setSyncHover(hit ? hit.dataset.codonIdx : null);
  });
  molPanel?.addEventListener('focusout', (e) => {
    if (!molPanel.contains(e.relatedTarget)) setSyncHover(null);
  });


  return { closeBasePopover, highlightDuplexCol };
}


export function bindWorkbenchOnboardingPresets({
  $, state, FALLBACK_DISEASES, setLayer, setMode, switchLab,
  pushUndoSnapshot, writeTemplateToInput, refreshWorkbench,
  loadCodingDemo, onOpenEvalTab, showBetaToast
}) {
  const applyCatalogPreset = (id) => {
    const catalog = state.diseases.length ? state.diseases : FALLBACK_DISEASES;
    const item = catalog.find((d) => d.id === id) || catalog[catalog.length - 1];
    if (!item) return null;
    pushUndoSnapshot($('wb-dna-input').value);
    state.activeRef = item;
    state.wildDna = item.wildDna;
    writeTemplateToInput(item.mutDna);
    refreshWorkbench();
    return item;
  };
  $('onb-profile-em')?.addEventListener('click', () => {
    setLayer('basic');
    document.querySelector('#wb-ref-list .ref-item')?.click();
    showBetaToast('Perfil Escola / ENEM (Nível Básico) aplicado com caso HbS.', 'fa-user-graduate');
  });
  $('onb-profile-grad')?.addEventListener('click', () => {
    setLayer('intermediate');
    applyCatalogPreset('cftr');
    showBetaToast('Perfil Graduação (Nível Intermediário) aplicado com caso CFTR.', 'fa-flask');
  });
  $('onb-profile-prof')?.addEventListener('click', async () => {
    setLayer('intermediate');
    await setMode('evaluation');
    onOpenEvalTab?.('bncc');
    showBetaToast('Modo Docente ativo! Use P para Projetor e R para Cortina de Resposta.', 'fa-chalkboard-teacher');
  });
  $('wb-go-atlas-btn')?.addEventListener('click', () => setMode('atlas'));
  $('wb-load-hbs-btn')?.addEventListener('click', () => document.querySelector('#wb-ref-list .ref-item')?.click());
  $('wb-mission-grad-btn')?.addEventListener('click', () => {
    setLayer('advanced');
    applyCatalogPreset('cftr');
  });
  $('wb-mission-pos-btn')?.addEventListener('click', async () => {
    setLayer('advanced');
    if (applyCatalogPreset('hbb_crispr')) {
      await Promise.resolve(switchLab?.('crispr'));
      $('crispr-scan-btn')?.click();
    }
  });
  $('wb-welcome-repl-btn')?.addEventListener('click', async () => {
    if (!state.currentAnalysis?.dna) await loadCodingDemo();
    $('wb-replication-btn')?.click();
  });
  document.querySelectorAll('[data-open-ribo]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!state.currentAnalysis?.dna) await loadCodingDemo();
      setMode('workbench');
      await Promise.resolve(switchLab?.('molecular'));
      $('wb-ribosome-btn')?.click();
    });
  });
}
