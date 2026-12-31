/**
 * assets/js/beta/linked_lens_bus.js
 * Barramento de Lentes Conectadas (cross-view brushing DNA ↔ Diff ↔ mRNA ↔ AA ↔ Hidropatia)
 * e transição FLIP de frameshift para cartões de aminoácidos (Onda 3 · v156).
 * 100% Node-safe e lazy-loaded via BETA_LAZY_ASSETS.
 */

let activeCodonIdx = null;
let busBound = false;

function isReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

const TRACK_IDS = [
  'wb-dna-track',
  'wb-diff-track',
  'wb-mrna-track',
  'wb-protein-track',
  'wb-hydropathy-chart'
];

export function getActiveLensCodon() {
  return activeCodonIdx;
}

export function emitLensFocus({ codonIdx = null, source = 'workbench' } = {}) {
  const num = codonIdx === null || codonIdx === undefined || codonIdx === '' ? null : Number(codonIdx);
  const idx = (num !== null && Number.isInteger(num) && num >= 0) ? num : null;
  activeCodonIdx = idx;

  if (typeof document !== 'undefined') {
    const wb = document.getElementById('view-workbench');
    if (wb) {
      wb.querySelectorAll('.is-lens-linked').forEach((el) => el.classList.remove('is-lens-linked'));
      if (idx !== null) {
        wb.querySelectorAll(`[data-codon-idx="${idx}"]`).forEach((el) => el.classList.add('is-lens-linked'));
      }
    }

    const hud = document.getElementById('wb-lens-hud');
    if (hud) {
      if (idx === null) {
        hud.hidden = true;
        hud.textContent = '';
      } else {
        const card = document.querySelector(`#wb-protein-grid .aa-card[data-codon-idx="${idx}"] .aa-card-abbr`);
        const aaTag = card?.textContent?.trim() || '';
        hud.textContent = aaTag ? `Lente #${idx + 1} · ${aaTag}` : `Lente #${idx + 1}`;
        hud.hidden = false;
      }
    }
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('ps:lens-focus', { detail: { codonIdx: idx, source } }));
  }

  return { codonIdx: idx, source };
}

export function clearLensFocus() {
  return emitLensFocus({ codonIdx: null, source: 'clear' });
}

export function emitLensFocusFrom3d(meta = {}, source = '3d') {
  if (!meta || typeof meta !== 'object') return clearLensFocus();
  let codonIdx = null;
  if (Number.isInteger(meta.codonIdx) && meta.codonIdx >= 0) codonIdx = meta.codonIdx;
  else if (Number.isInteger(meta.resIdx) && meta.resIdx >= 0) codonIdx = meta.resIdx;
  else if (Number.isInteger(meta.ntIdx) && meta.ntIdx >= 0) codonIdx = Math.floor(meta.ntIdx / 3);
  return emitLensFocus({ codonIdx, source });
}

export function emitLiveMutationRequest({ ntIdx = null, codonIdx = null, newBase = '', source = '3d' } = {}) {
  const base = String(newBase || '').toUpperCase().replace(/[^ATCG]/g, '').slice(0, 1);
  const idx = Number.isInteger(ntIdx) && ntIdx >= 0
    ? ntIdx
    : (Number.isInteger(codonIdx) && codonIdx >= 0 ? codonIdx * 3 + 1 : null);
  const detail = { ntIdx: idx, codonIdx: idx !== null ? Math.floor(idx / 3) : null, newBase: base, source };
  if (idx === null || !base) return { dispatched: false, ...detail };
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('ps:live-mutation-request', { detail }));
    return { dispatched: true, ...detail };
  }
  return { dispatched: false, ...detail };
}

export function onLiveMutationRequest(handler) {
  if (typeof window === 'undefined' || typeof handler !== 'function') return () => {};
  const listener = (ev) => handler(ev?.detail || {});
  window.addEventListener('ps:live-mutation-request', listener);
  return () => window.removeEventListener('ps:live-mutation-request', listener);
}

export function buildMutationCascadeSummary({ wildAnalysis = null, curAnalysis = null, activeRef = null, model = null } = {}) {
  const qKind = model?.quaternaryKind || '';
  const refId = activeRef?.id || '';
  const wDna = String(wildAnalysis?.dna || '');
  const cDna = String(curAnalysis?.dna || '');
  const wCodons = Array.isArray(wildAnalysis?.codons) ? wildAnalysis.codons : [];
  const cCodons = Array.isArray(curAnalysis?.codons) ? curAnalysis.codons : [];
  const wProt = (wildAnalysis?.protein || []).filter((r) => r && r.aa !== '*');
  const cProt = (curAnalysis?.protein || []).filter((r) => r && r.aa !== '*');

  if (qKind === 'hbs' || (refId === 'sickle' && wDna && cDna && wDna !== cDna)) {
    return {
      hasMutation: true,
      siteLabel: 'HbS · β6 (Glu7→Val7)',
      dnaStage: 'nt 20: T → A (CTC → CAC)',
      mrnaStage: 'Códon #7: GAG → GUG',
      proteinStage: 'Glu7 → Val7 (Missense · saliência hidrofóbica β6)',
      phenotypeStage: 'Anemia Falciforme (polimerização desoxi-HbS)'
    };
  }
  if (qKind === 'cftr' || refId === 'cftr') {
    const isDel = !wDna || wDna !== cDna || wDna.length !== cDna.length;
    return {
      hasMutation: isDel,
      siteLabel: 'CFTR · ΔF508 (NBD1)',
      dnaStage: isDel ? 'Δ3 nt in-frame (deleção AAG / TTT)' : 'Sequência CFTR selvagem (F508 preservada)',
      mrnaStage: isDel ? 'Códon UUU (Phe508) deletado sem frameshift' : 'Códon UUU (Phe508) íntegro',
      proteinStage: isDel ? 'ΔPhe508 · Perda de enovelamento no domínio NBD1' : 'Canal CFTR dobrado normalmente no RE',
      phenotypeStage: isDel ? 'Fibrose Cística (degradação ERAD · canal Cl⁻ ausente)' : 'Transporte normal de íons Cl⁻'
    };
  }
  if (qKind === 'truncated' || refId === 'thalassemia') {
    const stopIdx = cCodons.findIndex((c) => c.abbr === 'STOP');
    const cPos = stopIdx >= 0 ? stopIdx + 1 : cProt.length + 1;
    const wCod = wCodons[cPos - 1]?.codon || 'CAG';
    const cCod = cCodons[cPos - 1]?.codon || 'UAG';
    return {
      hasMutation: true,
      siteLabel: `β-Talassemia · STOP #${cPos}`,
      dnaStage: `Substituição nonsense no códon #${cPos}`,
      mrnaStage: `Códon #${cPos}: ${wCod} → ${cCod} (STOP)`,
      proteinStage: `Cadeia truncada em ${cProt.length} aa (sem montagem α₂β₂)`,
      phenotypeStage: 'β-Talassemia (degradação do mRNA por NMD)'
    };
  }

  if (wDna && cDna && wDna !== cDna) {
    if (wDna.length !== cDna.length) {
      const diff = cDna.length - wDna.length;
      const inFrame = Math.abs(diff) % 3 === 0;
      return {
        hasMutation: true,
        siteLabel: inFrame ? `Indel in-frame (${diff > 0 ? '+' : ''}${diff} nt)` : `Frameshift (${diff > 0 ? '+' : ''}${diff} nt)`,
        dnaStage: `${wDna.length} nt → ${cDna.length} nt (${diff > 0 ? '+' : ''}${diff} nt)`,
        mrnaStage: inFrame ? 'Quadro de leitura preservado' : 'Deslocamento global do quadro de leitura',
        proteinStage: `${wProt.length} aa → ${cProt.length} aa (${inFrame ? 'alteração local' : 'proteína alterada/truncada'})`,
        phenotypeStage: inFrame ? 'Impacto estrutural localizado' : 'Perda provável de função (Frameshift)'
      };
    }
    let ntDiff = -1;
    for (let i = 0; i < Math.min(wDna.length, cDna.length); i++) {
      if (wDna[i] !== cDna[i]) { ntDiff = i; break; }
    }
    if (ntDiff >= 0) {
      const cIdx = Math.floor(ntDiff / 3);
      const wC = wCodons[cIdx];
      const cC = cCodons[cIdx];
      const wAa = wC?.abbr || wC?.aa || '?';
      const cAa = cC?.abbr || cC?.aa || '?';
      const isStop = cAa === 'STOP' || cC?.aa === '*';
      const isSyn = wAa === cAa;
      return {
        hasMutation: true,
        siteLabel: isStop ? `Nonsense #${cIdx + 1}` : (isSyn ? `Sinônima #${cIdx + 1}` : `Missense ${wAa}${cIdx + 1}${cAa}`),
        dnaStage: `nt ${ntDiff + 1}: ${wDna[ntDiff]} → ${cDna[ntDiff]}`,
        mrnaStage: wC && cC ? `Códon #${cIdx + 1}: ${wC.codon} → ${cC.codon}` : `Códon #${cIdx + 1} alterado`,
        proteinStage: isStop
          ? `${wAa}${cIdx + 1} → STOP (cadeia truncada)`
          : (isSyn ? `${wAa}${cIdx + 1} preservado (dobra 3D mantida)` : `${wAa}${cIdx + 1} → ${cAa}${cIdx + 1} (${cC?.type || 'substituição'})`),
        phenotypeStage: isStop
          ? 'Truncamento precoce (alvo NMD)'
          : (isSyn ? 'Silenciosa (função preservada)' : 'Alteração conformacional / química local')
      };
    }
  }

  return {
    hasMutation: false,
    siteLabel: model?.quaternaryKind === 'hba' ? 'HbA · Wild-Type (Glu6)' : 'Wild-Type (Sem mutação)',
    dnaStage: cDna ? `${cDna.length} nt íntegros (WT)` : 'Sequência de referência ativa',
    mrnaStage: cCodons.length ? `${cCodons.length} códons sem alteração` : 'Leitura canônica 5\'→3\'',
    proteinStage: `${cProt.length || model?.residues?.length || 0} aa · enovelamento nativo`,
    phenotypeStage: model?.quaternaryKind === 'hba' ? 'Hemoglobina A solúvel (normal)' : 'Fenótipo selvagem (funcional)'
  };
}

export function captureCodonRects(container) {
  const map = new Map();
  if (!container || typeof container.querySelectorAll !== 'function' || isReducedMotion()) return map;
  container.querySelectorAll('.aa-card[data-codon-idx]').forEach((el) => {
    const key = el.dataset?.codonIdx;
    if (key !== undefined && typeof el.getBoundingClientRect === 'function') {
      map.set(key, el.getBoundingClientRect());
    }
  });
  return map;
}

export function runFrameshiftFlip(container, prevRects, { durationMs = 260 } = {}) {
  if (!container || !(prevRects instanceof Map) || prevRects.size === 0 || isReducedMotion()) return 0;
  if (typeof container.querySelectorAll !== 'function') return 0;
  const moved = [];
  container.querySelectorAll('.aa-card[data-codon-idx]').forEach((el) => {
    const prev = prevRects.get(el.dataset?.codonIdx);
    if (!prev || typeof el.getBoundingClientRect !== 'function') return;
    const next = el.getBoundingClientRect();
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      el.style.transition = 'none';
      el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      moved.push(el);
    }
  });
  if (!moved.length) return 0;
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      for (const el of moved) {
        el.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
        el.style.transform = '';
      }
      setTimeout(() => {
        for (const el of moved) {
          el.style.transition = '';
        }
      }, durationMs + 40);
    });
  }
  return moved.length;
}

export function initLinkedLensBus() {
  if (busBound || typeof document === 'undefined') return false;
  const wb = document.getElementById('view-workbench');
  if (!wb) return false;
  busBound = true;

  const resolveCodon = (target) => {
    const hit = target?.closest?.('[data-codon-idx]');
    if (!hit) return null;
    const idx = Number(hit.dataset?.codonIdx);
    return Number.isInteger(idx) && idx >= 0 ? idx : null;
  };

  wb.addEventListener('pointerover', (e) => {
    const idx = resolveCodon(e.target);
    if (idx !== null && idx !== activeCodonIdx) emitLensFocus({ codonIdx: idx, source: 'pointer' });
  });

  wb.addEventListener('pointerout', (e) => {
    const fromIdx = resolveCodon(e.target);
    if (fromIdx === null) return;
    const toIdx = resolveCodon(e.relatedTarget);
    if (toIdx === null) clearLensFocus();
  });

  wb.addEventListener('focusin', (e) => {
    const idx = resolveCodon(e.target);
    if (idx !== null && idx !== activeCodonIdx) emitLensFocus({ codonIdx: idx, source: 'focus' });
  });

  wb.addEventListener('focusout', (e) => {
    const fromIdx = resolveCodon(e.target);
    if (fromIdx === null) return;
    const toIdx = resolveCodon(e.relatedTarget);
    if (toIdx === null) clearLensFocus();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeCodonIdx !== null) clearLensFocus();
  });

  return true;
}
