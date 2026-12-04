/**
 * assets/js/beta/visuals_mol.js
 * Visualizações gráficas e animações didáticas da Bancada Molecular (Bloco 1):
 * - Modal Estrutural 2D dos Aminoácidos (PNGs + propriedades bioquímicas)
 * - Gráfico SVG de Composição Química da Proteína (Inspector Direito)
 * - Ribossomo em Ação (sítios E/P/A, tRNA + anticódon, cadeia nascente)
 * - Replicação Semiconservativa (Helicase, fita líder, fragmentos de Okazaki e DNA Ligase)
 */

import { CODONS } from './bio.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export const AA_DETAILS = {
  ALA: { pka: '—', note: 'Cadeia lateral metil compacta; comum em α-hélices e núcleos hidrofóbicos.' },
  ARG: { pka: '12.48', note: 'Grupo guanidínio positivamente carregado em pH fisiológico; forma pontes salinas.' },
  ASN: { pka: '—', note: 'Amida polar neutra; sítio frequente de N-glicosilação em proteínas secretadas.' },
  ASP: { pka: '3.65', note: 'Ácido carboxílico desprotonado (-1 em pH 7.4); atua em sítios catalíticos e ligação a Ca²⁺/Mg²⁺.' },
  CYS: { pka: '8.18', note: 'Grupo tiol (-SH) capaz de formar pontes dissulfeto (-S–S-) covalentes estabilizadoras.' },
  GLN: { pka: '—', note: 'Amida polar neutra; doadora e aceptora de ligações de hidrogênio na superfície proteica.' },
  GLU: { pka: '4.25', note: 'Ácido carboxílico negativo em pH 7.4; na HbA mantém solubilidade (trocado por Val na HbS).' },
  GLY: { pka: '—', note: 'Único aminoácido aquiral (cadeia H); confere alta flexibilidade a dobras β (loops).' },
  HIS: { pka: '6.00', note: 'Anel imidazol com pKa próximo ao pH fisiológico; atua como tampão e coordenador de heme.' },
  ILE: { pka: '—', note: 'Cadeia alifática ramificada altamente hidrofóbica (KD +4.5); estabiliza o núcleo proteico.' },
  LEU: { pka: '—', note: 'Resíduo hidrofóbico abundante em zíperes de leucina e domínios transmembrana.' },
  LYS: { pka: '10.53', note: 'Amina primária positiva (+1 em pH 7.4); alvo de acetilação/metilação em histonas.' },
  MET: { pka: '—', note: 'Resíduo iniciador universal (códon AUG) com tioéter apolar.' },
  PHE: { pka: '—', note: 'Anel benzênico aromático hidrofóbico; absorve UV próximo a 257 nm.' },
  PRO: { pka: '—', note: 'Cadeia cíclica rígida (iminoácido); interrompe α-hélices e favorece voltas β.' },
  SER: { pka: '—', note: 'Hidroxila polar nucleofílica; principal sítio de fosforilação por quinases e serina proteases.' },
  THR: { pka: '—', note: 'Hidroxila secundária polar; participa de O-glicosilação e sinalização celular.' },
  TRP: { pka: '—', note: 'Maior aminoácido (anel indol aromático); principal responsável pela absorbância a 280 nm.' },
  TYR: { pka: '10.07', note: 'Fenol aromático polar; regulado por tirosina quinases e precursor de catecolaminas.' },
  VAL: { pka: '—', note: 'Cadeia isopropil hidrofóbica ramificada; favorece folhas β e interações apolares.' }
};

const CLASS_META = [
  { key: 'apolar', label: 'Apolar', color: 'var(--base-t)', match: (t) => t.includes('Apolar') },
  { key: 'polar', label: 'Polar Neutro', color: 'var(--accent)', match: (t) => t.includes('Polar') },
  { key: 'acid', label: 'Ácido (-)', color: 'var(--base-g)', match: (t) => t.includes('Ácido') },
  { key: 'basic', label: 'Básico (+)', color: 'var(--base-a)', match: (t) => t.includes('Básico') }
];

const COMP_RNA = { A: 'U', U: 'A', C: 'G', G: 'C' };
const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function anticodonFor(codon = '') {
  return String(codon).split('').map(b => COMP_RNA[b] || '?').join('');
}

export function classColorForType(type = '') {
  const found = CLASS_META.find(c => c.match(type));
  return found ? found.color : 'var(--accent)';
}

/**
 * Renderiza gráfico SVG de rosca + legenda de composição química no Inspector Direito.
 */
export function renderCompositionChart(host, protein = []) {
  if (!host) return;
  host.textContent = '';

  if (!protein || !protein.length) {
    const empty = document.createElement('span');
    empty.className = 'empty-track-msg';
    empty.textContent = 'Sem resíduos traduzidos.';
    host.appendChild(empty);
    return;
  }

  const counts = CLASS_META.map(meta => ({
    ...meta,
    count: protein.filter(aa => meta.match(aa.type || '')).length
  }));
  const total = protein.length;

  const wrap = document.createElement('div');
  wrap.className = 'comp-donut-wrap';

  const size = 92;
  const cx = size / 2;
  const cy = size / 2;
  const r = 34;
  const circ = 2 * Math.PI * r;

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-label', 'Distribuição por classe química dos aminoácidos');

  const bgRing = document.createElementNS(SVG_NS, 'circle');
  bgRing.setAttribute('cx', cx);
  bgRing.setAttribute('cy', cy);
  bgRing.setAttribute('r', r);
  bgRing.setAttribute('fill', 'none');
  bgRing.setAttribute('stroke', 'var(--border)');
  bgRing.setAttribute('stroke-width', '12');
  svg.appendChild(bgRing);

  let offset = 0;
  counts.forEach((seg) => {
    if (!seg.count) return;
    const len = (seg.count / total) * circ;
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('cx', cx);
    circle.setAttribute('cy', cy);
    circle.setAttribute('r', r);
    circle.setAttribute('fill', 'none');
    circle.setAttribute('stroke', seg.color);
    circle.setAttribute('stroke-width', '12');
    circle.setAttribute('stroke-dasharray', `${len.toFixed(2)} ${(circ - len).toFixed(2)}`);
    circle.setAttribute('stroke-dashoffset', (-offset).toFixed(2));
    circle.setAttribute('transform', `rotate(-90 ${cx} ${cy})`);
    const title = document.createElementNS(SVG_NS, 'title');
    title.textContent = `${seg.label}: ${seg.count} aa (${((seg.count / total) * 100).toFixed(0)}%)`;
    circle.appendChild(title);
    svg.appendChild(circle);
    offset += len;
  });

  const centerVal = document.createElementNS(SVG_NS, 'text');
  centerVal.setAttribute('x', cx);
  centerVal.setAttribute('y', cy - 1);
  centerVal.setAttribute('text-anchor', 'middle');
  centerVal.setAttribute('font-size', '14');
  centerVal.setAttribute('font-weight', '700');
  centerVal.setAttribute('font-family', 'IBM Plex Mono, monospace');
  centerVal.setAttribute('fill', 'currentColor');
  centerVal.textContent = String(total);

  const centerSub = document.createElementNS(SVG_NS, 'text');
  centerSub.setAttribute('x', cx);
  centerSub.setAttribute('y', cy + 12);
  centerSub.setAttribute('text-anchor', 'middle');
  centerSub.setAttribute('font-size', '8.5');
  centerSub.setAttribute('font-family', 'IBM Plex Mono, monospace');
  centerSub.setAttribute('fill', 'var(--muted)');
  centerSub.textContent = 'aa';
  svg.append(centerVal, centerSub);

  const legend = document.createElement('div');
  legend.className = 'comp-legend';
  counts.forEach((seg) => {
    const pct = Math.round((seg.count / total) * 100);
    const row = document.createElement('div');
    row.className = 'comp-legend-row';
    const dot = document.createElement('span');
    dot.className = 'comp-dot';
    dot.style.background = seg.color;
    const lbl = document.createElement('span');
    lbl.className = 'comp-lbl';
    lbl.textContent = seg.label;
    const val = document.createElement('strong');
    val.className = 'mono comp-val';
    val.textContent = `${seg.count} (${pct}%)`;
    row.append(dot, lbl, val);
    legend.appendChild(row);
  });

  wrap.append(svg, legend);
  host.appendChild(wrap);
}

/**
 * Abre o modal estrutural 2D de um aminoácido clicado na cadeia polipeptídica.
 */
export function openAaDialog(aa, wildAa = null) {
  const dialog = document.getElementById('aa-dialog');
  if (!dialog || !aa) return;

  const details = AA_DETAILS[aa.abbr] || { pka: '—', note: '' };
  const img = document.getElementById('aa-dlg-img');
  if (img) {
    img.src = `assets/images/aminoacids/${aa.abbr}.png`;
    img.alt = `Fórmula estrutural 2D de ${aa.name} (${aa.abbr})`;
  }

  const posEl = document.getElementById('aa-dlg-pos');
  const titleEl = document.getElementById('aa-dlg-title');
  const badgeEl = document.getElementById('aa-dlg-class');
  const codonEl = document.getElementById('aa-dlg-codon');
  const antiEl = document.getElementById('aa-dlg-anticodon');
  const mwEl = document.getElementById('aa-dlg-mw');
  const kdEl = document.getElementById('aa-dlg-kd');
  const pkaEl = document.getElementById('aa-dlg-pka');
  const noteEl = document.getElementById('aa-dlg-note');
  const mutEl = document.getElementById('aa-dlg-mut');

  if (posEl) posEl.textContent = `Resíduo #${aa.position} · ${aa.abbr} (${aa.aa})`;
  if (titleEl) titleEl.textContent = aa.name;
  if (badgeEl) {
    badgeEl.textContent = aa.type;
    badgeEl.style.borderColor = classColorForType(aa.type);
    badgeEl.style.color = classColorForType(aa.type);
  }
  if (codonEl) codonEl.textContent = `5'-${aa.codon}-3'`;
  if (antiEl) antiEl.textContent = `3'-${anticodonFor(aa.codon)}-5'`;
  if (mwEl) mwEl.textContent = `${aa.mw} Da`;
  if (kdEl) kdEl.textContent = `${aa.kd > 0 ? '+' : ''}${aa.kd}`;
  if (pkaEl) pkaEl.textContent = details.pka === '—' ? 'Não ionizável' : `pKa ${details.pka}`;
  if (noteEl) noteEl.textContent = details.note;

  if (mutEl) {
    if (wildAa && wildAa.abbr !== aa.abbr) {
      mutEl.hidden = false;
      mutEl.textContent = `Mutação comparada ao Wild-Type: ${wildAa.name} (${wildAa.abbr}, KD ${wildAa.kd}) → ${aa.name} (${aa.abbr}, KD ${aa.kd}).`;
    } else {
      mutEl.hidden = true;
    }
  }

  if (!dialog.open) dialog.showModal();
}

/**
 * Controlador da animação interativa "Ribossomo em Ação".
 */
export function initRibosomeController({ getContext, onLoadDemo }) {
  const dialog = document.getElementById('ribosome-dialog');
  const openBtn = document.getElementById('wb-ribosome-btn');
  if (!dialog || !openBtn) return;

  const emptyBox = document.getElementById('ribo-empty-box');
  const demoBtn = document.getElementById('ribo-load-demo-btn');
  const stage = document.getElementById('ribo-stage');
  const codonsTrack = document.getElementById('ribo-codons');
  const trnaBox = document.getElementById('ribo-trna-box');
  const trnaPrev = document.getElementById('ribo-trna-prev');
  const trnaPrevCargo = document.getElementById('ribo-trna-prev-cargo');
  const trnaPrevAnti = document.getElementById('ribo-trna-prev-anti');
  const trnaAnticodon = document.getElementById('ribo-trna-anticodon');
  const trnaCargo = document.getElementById('ribo-trna-cargo');
  const trnaBody = document.getElementById('ribo-trna-svg');
  const aaBead = document.getElementById('ribo-aa-bead');
  const chainHost = document.getElementById('ribo-chain');
  const siteE = document.getElementById('ribo-site-e');
  const siteP = document.getElementById('ribo-site-p');
  const siteA = document.getElementById('ribo-site-a');
  const frameBadge = document.getElementById('ribo-frame-badge');
  const statusEl = document.getElementById('ribo-status');
  const playBtn = document.getElementById('ribo-play-btn');
  const stepBtn = document.getElementById('ribo-step-btn');
  const resetBtn = document.getElementById('ribo-reset-btn');
  const speedSel = document.getElementById('ribo-speed');
  const closeBtn = document.getElementById('ribo-close-btn');

  const ribo = { steps: [], idx: 0, playing: false, timers: [], prevAa: null };

  const clearTimers = () => {
    ribo.timers.forEach(clearTimeout);
    ribo.timers = [];
  };

  const setPlayUI = (playing) => {
    ribo.playing = playing;
    if (!playBtn) return;
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar'
      : '<i class="fas fa-play" aria-hidden="true"></i> Reproduzir';
  };

  const buildStepsFromContext = () => {
    const { analysis, orfMeta } = getContext();
    if (!analysis || !analysis.mrna) return { label: '', steps: [] };

    // Se houver ORF selecionado na camada avançada, usa exatamente ele
    if (orfMeta && orfMeta.hasOrf) {
      const steps = orfMeta.protein.map(aa => ({
        kind: aa.abbr === 'MET' && aa.position === 1 ? 'start' : 'sense',
        codon: aa.codon,
        aa
      }));
      if (orfMeta.hasStop && orfMeta.mrna.length >= 3) {
        steps.push({ kind: 'stop', codon: orfMeta.mrna.slice(-3), aa: null });
      }
      return { label: `Quadro ${orfMeta.frame} (${orfMeta.isReverse ? 'Reverso' : 'Direto'})`, steps };
    }

    // Caso contrário, busca o primeiro AUG no RNAm principal (independente do offset)
    const mrna = analysis.mrna;
    const augIdx = mrna.indexOf('AUG');
    if (augIdx === -1) return { label: "Tradução (5'→3')", steps: [] };

    const steps = [];
    for (let i = augIdx; i + 2 < mrna.length; i += 3) {
      const codon = mrna.slice(i, i + 3);
      const info = CODONS[codon];
      if (!info) continue;
      if (info.abbr === 'STOP') {
        steps.push({ kind: 'stop', codon, aa: null });
        break;
      }
      steps.push({ kind: steps.length === 0 ? 'start' : 'sense', codon, aa: { codon, ...info, position: steps.length + 1 } });
    }
    const frameNum = (augIdx % 3) + 1;
    return { label: `Quadro +${frameNum} (5'→3')`, steps };
  };

  const resetStage = () => {
    clearTimers();
    setPlayUI(false);
    ribo.idx = 0;
    ribo.prevAa = null;
    if (codonsTrack) {
      codonsTrack.textContent = '';
      ribo.steps.forEach((st, i) => {
        const pill = document.createElement('div');
        pill.className = `ribo-codon-pill mono${st.kind === 'stop' ? ' is-stop' : ''}${i === 0 ? ' is-next' : ''}`;
        pill.textContent = st.codon;
        codonsTrack.appendChild(pill);
      });
    }
    if (chainHost) chainHost.textContent = '';
    if (siteE) siteE.textContent = 'E · Vazio';
    if (siteP) siteP.textContent = 'P · Vazio';
    if (siteA) siteA.textContent = ribo.steps[0] ? `A · ${ribo.steps[0].codon}` : 'A · Vazio';
    if (trnaBox) trnaBox.className = 'ribo-trna-box';
    if (trnaPrev) {
      trnaPrev.className = 'ribo-trna-box ribo-trna-prev';
      trnaPrev.classList.remove('is-occupied', 'is-exiting');
    }
    if (trnaPrevCargo) trnaPrevCargo.textContent = '—';
    if (trnaPrevAnti) trnaPrevAnti.textContent = '---';
    if (aaBead) aaBead.setAttribute('fill', 'var(--accent)');
    if (trnaAnticodon) trnaAnticodon.textContent = '---';
    if (trnaCargo) trnaCargo.textContent = 'Aguardando';
    if (statusEl) statusEl.textContent = 'Ribossomo montado no códon de início. Pressione Reproduzir ou Passo +1 (Espaço / →).';
  };

  const executeStep = (autoContinue = false) => {
    if (ribo.idx >= ribo.steps.length) {
      setPlayUI(false);
      if (statusEl) statusEl.textContent = 'Tradução concluída — complexo ribossomal dissociado.';
      return;
    }

    const st = ribo.steps[ribo.idx];
    const speed = Number(speedSel?.value || 950);
    const pills = codonsTrack?.querySelectorAll('.ribo-codon-pill') || [];
    pills.forEach((p, idx) => {
      p.classList.remove('is-current', 'is-next');
      if (idx === ribo.idx) p.classList.add('is-current');
      if (idx === ribo.idx + 1) p.classList.add('is-next');
    });
    pills[ribo.idx]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

    const anti = anticodonFor(st.codon);
    const aaClr = st.kind === 'stop' ? 'var(--base-u)' : classColorForType(st.aa.type);
    const isInitP = ribo.idx === 0 && st.codon === 'AUG';
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (siteA) siteA.textContent = isInitP ? 'A · Livre (próx. códon)' : `A · ${st.codon}`;
    if (siteP) siteP.textContent = isInitP ? `P · ${st.codon} (${st.aa.abbr})` : (ribo.prevAa ? `P · ${ribo.prevAa.abbr}` : 'P · Livre');
    if (trnaPrev) {
      trnaPrev.classList.toggle('is-occupied', Boolean(ribo.prevAa));
      trnaPrev.classList.remove('is-exiting');
      if (ribo.prevAa) {
        if (trnaPrevCargo) trnaPrevCargo.textContent = ribo.prevAa.abbr;
        if (trnaPrevAnti) trnaPrevAnti.textContent = anticodonFor(ribo.prevAa.codon);
      }
    }
    if (trnaAnticodon) trnaAnticodon.textContent = st.kind === 'stop' ? 'eRF1' : anti;
    if (aaBead) aaBead.setAttribute('fill', aaClr);
    if (trnaCargo) {
      trnaCargo.textContent = st.kind === 'stop' ? 'Liberação' : `${st.aa.abbr}`;
      trnaCargo.style.background = aaClr;
    }
    if (trnaBody) trnaBody.classList.toggle('is-release', st.kind === 'stop');
    if (trnaBox) {
      trnaBox.classList.remove('is-leaving');
      trnaBox.classList.add('is-docked');
      if (!reduceMotion) {
        trnaBox.animate?.([
          { opacity: 0.25, transform: 'translate(32px, -18px) rotate(8deg)' },
          { opacity: 1, transform: 'translate(0, 0) rotate(0deg)' }
        ], { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      }
    }

    if (statusEl) {
      if (isInitP) {
        statusEl.textContent = `Iniciação: Met-tRNAi (${anti}) acopla diretamente ao códon AUG no Sítio P, deixando o Sítio A livre para o 2º códon.`;
      } else {
        statusEl.textContent = st.kind === 'stop'
          ? `Códon de parada ${st.codon} no Sítio A: fator de liberação (eRF1) encerra a síntese.`
          : `tRNA (${anti}) pareia com ${st.codon} no Sítio A e transfere ${st.aa.name} (${st.aa.abbr}).`;
      }
    }

    const phaseDelay = autoContinue ? speed * 0.48 : 340;
    const leaveDelay = autoContinue ? speed * 0.78 : 620;

    ribo.timers.push(setTimeout(() => {
      pills[ribo.idx]?.classList.add('is-done');
      if (st.kind !== 'stop' && chainHost) {
        const chip = document.createElement('span');
        chip.className = 'ribo-chain-aa mono is-pop';
        chip.textContent = st.aa.abbr;
        chip.title = `${st.aa.name} (${st.codon})`;
        chip.style.borderColor = aaClr;
        chip.style.setProperty('--aa-bead', aaClr);
        chainHost.appendChild(chip);
        if (siteE && ribo.prevAa) {
          siteE.textContent = `E · Sai tRNA (${ribo.prevAa.abbr})`;
          trnaPrev?.classList.add('is-exiting');
        }
        ribo.prevAa = st.aa;
        if (siteP) siteP.textContent = `P · ${st.aa.abbr}-peptidil`;
      } else if (st.kind === 'stop') {
        if (siteP) siteP.textContent = 'P · Peptídeo liberado';
      }
    }, phaseDelay));

    ribo.timers.push(setTimeout(() => {
      if (trnaBox) {
        trnaBox.classList.remove('is-docked');
        trnaBox.classList.add('is-leaving');
      }
      ribo.idx++;
      if (autoContinue && ribo.playing) {
        if (ribo.idx >= ribo.steps.length) {
          setPlayUI(false);
          if (statusEl) statusEl.textContent = 'Tradução concluída — cadeia polipeptídica liberada!';
        } else {
          ribo.timers.push(setTimeout(() => executeStep(true), Math.max(120, speed * 0.25)));
        }
      } else if (ribo.idx >= ribo.steps.length && statusEl) {
        statusEl.textContent = 'Tradução concluída — cadeia polipeptídica liberada!';
      }
    }, leaveDelay));
  };

  const openModal = () => {
    const built = buildStepsFromContext();
    ribo.steps = built.steps;
    if (frameBadge) frameBadge.textContent = built.label || 'Tradução 5\'→3\'';

    const hasSteps = ribo.steps.length > 0;
    if (emptyBox) emptyBox.hidden = hasSteps;
    if (stage) stage.hidden = !hasSteps;
    if (hasSteps) resetStage();
    if (!dialog.open) dialog.showModal();
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimers(); setPlayUI(false); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimers(); setPlayUI(false); });

  demoBtn?.addEventListener('click', () => {
    onLoadDemo?.();
    setTimeout(openModal, 120);
  });

  playBtn?.addEventListener('click', () => {
    if (ribo.playing) {
      clearTimers();
      setPlayUI(false);
      return;
    }
    if (ribo.idx >= ribo.steps.length) resetStage();
    setPlayUI(true);
    executeStep(true);
  });

  stepBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    if (ribo.idx >= ribo.steps.length) resetStage();
    else executeStep(false);
  });

  resetBtn?.addEventListener('click', resetStage);

  dialog.addEventListener('keydown', (e) => {
    if (e.target.closest('button, select, input, a, summary')) return;
    if (e.key === ' ') {
      e.preventDefault();
      playBtn?.click();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepBtn?.click();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      resetBtn?.click();
    }
  });
}

/**
 * Controlador da animação interativa "Replicação Semiconservativa do DNA".
 */
export function initReplicationController({ getDna, onLoadDemo }) {
  const dialog = document.getElementById('replication-dialog');
  const openBtn = document.getElementById('wb-replication-btn');
  if (!dialog || !openBtn) return;

  const emptyBox = document.getElementById('repl-empty-box');
  const demoBtn = document.getElementById('repl-load-demo-btn');
  const stage = document.getElementById('repl-stage');
  const trackFrame = document.getElementById('repl-track-frame');
  const forkTrack = document.getElementById('repl-fork-scroll');
  const statusEl = document.getElementById('repl-status');
  const hudPosEl = document.getElementById('repl-hud-pos');
  const hudFragEl = document.getElementById('repl-hud-frag');
  const hudEnzEl = document.getElementById('repl-hud-enzymes');
  const playBtn = document.getElementById('repl-play-btn');
  const stepBtn = document.getElementById('repl-step-btn');
  const resetBtn = document.getElementById('repl-reset-btn');
  const speedSel = document.getElementById('repl-speed');
  const closeBtn = document.getElementById('repl-close-btn');
  const prokBtn = document.getElementById('repl-org-prok');
  const eukBtn = document.getElementById('repl-org-euk');
  const kickerEl = document.getElementById('repl-kicker');
  const legHelEl = document.getElementById('repl-leg-hel');
  const legTopoEl = document.getElementById('repl-leg-topo');
  const legSsbEl = document.getElementById('repl-leg-ssb');
  const legLeadEl = document.getElementById('repl-leg-lead');
  const legPrimerEl = document.getElementById('repl-leg-primer');
  const legLagEl = document.getElementById('repl-leg-lag');
  const legLigEl = document.getElementById('repl-leg-lig');
  const subLagEl = document.getElementById('repl-sub-lag');
  const subForkEl = document.getElementById('repl-sub-fork');
  const subLeadEl = document.getElementById('repl-sub-lead');
  const cpCard = document.getElementById('repl-checkpoint-card');
  const cpScoreEl = document.getElementById('repl-cp-score');
  const cpQEl = document.getElementById('repl-cp-q');
  const cpOptsEl = document.getElementById('repl-cp-opts');
  const cpFbEl = document.getElementById('repl-cp-fb');
  const cpNextBtn = document.getElementById('repl-cp-next');
  const cpToggle = document.getElementById('repl-checkpoint-toggle');
  const challengeBtn = document.getElementById('repl-challenge-btn');

  const ORG_MODELS = {
    prok: {
      key: 'prok',
      label: 'Procarioto (E. coli)',
      okazakiLen: 4,
      kicker: 'DnaA · DNA Girase (Topo II) · DnaB Helicase · SSB · DnaG Primase · Pol III & I · Ligase',
      initLabel: 'DnaA',
      initDesc: 'Proteínas iniciadoras DnaA reconhecem oriC e recrutam DnaB',
      hel: 'DnaB',
      helFull: 'Helicase DnaB (transloca 5\'→3\' no molde tardio)',
      helLeg: 'Helicase DnaB',
      topo: 'GIR',
      topoFull: 'DNA Girase (Topoisomerase II)',
      topoLeg: 'DNA Girase (Topo II)',
      ssb: 'SSB',
      ssbFull: 'Tetrâmero SSB (estabiliza ssDNA parental)',
      ssbLeg: 'SSB (ssDNA)',
      primase: 'DnaG',
      primaseLeg: 'Primer RNA (DnaG)',
      polLead: 'Pol III ▶',
      polLeadLeg: 'Fita Líder (Pol III ▶)',
      polLag: '◀ Pol III',
      polLagLeg: 'Okazaki (◀ Pol III)',
      primerFix: 'Pol I',
      primerFixFull: 'DNA Pol I (remove RNA 5\'→3\' e preenche DNA)',
      ligase: 'Ligase',
      ligLeg: 'Pol I + Ligase',
      subLag: 'Okazaki 4 nt · DnaG · Pol I/III',
      subFork: 'DnaB (sup.) · Girase · SSB',
      subLead: 'Pol III Contínua',
      focusNotes: {
        tpl: 'Moldes parentais: ligações fosfodiéster contínuas em dupla-hélice (nunca clivadas pela Helicase).',
        hel: 'Helicase DnaB (anel hexamérico): transloca 5\'→3\' no molde superior rompendo pontes H.',
        coil: 'Superenrolamento positivo (+): a abertura gera torção e cruzamentos apertados das próprias fitas parentais antes da Girase.',
        topo: 'DNA Girase (Topo II): braçadeira dupla que cliva e relaxa a torção positiva à frente da forquilha.',
        ssb: 'Proteínas SSB: ligam-se diretamente à fita molde simples superior exposta, impedindo reanelamento.',
        lead: 'Fita Líder: inicia com primer RNA 5\' e segue contínua no sentido 5\'→3\' pela DNA Pol III.',
        primer: 'Primer RNA (DnaG): fornece extremidade 3\'-OH livre para início das DNA polimerases.',
        lag: 'Fragmentos de Okazaki: blocos descontínuos sintetizados em 5\'→3\' (sentido oposto ao avanço da forquilha).',
        lig: 'Maturação: DNA Pol I troca o primer RNA por DNA e DNA Ligase sela covalentemente o fosfodiéster.'
      }
    },
    euk: {
      key: 'euk',
      label: 'Eucarioto (Homo sapiens)',
      okazakiLen: 3,
      kicker: 'ORC · Topo I/II · Helicase CMG · RPA · Pol α-Primase · Pol ε & δ · FEN1 · Ligase I',
      initLabel: 'ORC',
      initHel: 'MCM',
      initDesc: 'Complexo ORC/Cdc6/Cdt1 recruta duplo-hexâmero MCM para origem eucariótica',
      hel: 'CMG',
      helFull: 'Helicase CMG (Cdc45-MCM-GINS, transloca 3\'→5\' no molde líder)',
      helLeg: 'Helicase CMG',
      topo: 'TOPO',
      topoFull: 'Topoisomerase I/II',
      topoLeg: 'Topoisomerase I/II',
      ssb: 'RPA',
      ssbFull: 'Heterotrímero RPA (estabiliza ssDNA parental)',
      ssbLeg: 'RPA (ssDNA)',
      primase: 'Pol α',
      primaseLeg: 'Primer RNA (Pol α)',
      polLead: 'Pol ε ▶',
      polLeadLeg: 'Fita Líder (Pol ε ▶)',
      polLag: '◀ Pol δ',
      polLagLeg: 'Okazaki (◀ Pol δ)',
      primerFix: 'Pol δ/FEN1',
      primerFixFull: 'FEN1 cliva o RNA flap e Pol δ preenche com DNA',
      ligase: 'Ligase I',
      ligLeg: 'Pol δ/FEN1 + Ligase I',
      subLag: 'Okazaki 3 nt · Pol α · δ/FEN1',
      subFork: 'CMG (inf.) · Topo I/II · RPA',
      subLead: 'Pol ε Contínua',
      focusNotes: {
        tpl: 'Moldes parentais: esqueletos fosfodiéster contínuos preservados enquanto pontes H são separadas.',
        hel: 'Helicase CMG: acopla-se ao molde líder (3\'→5\') abrindo a dupla-hélice eucariótica.',
        coil: 'Superenrolamento positivo (+): cruzamentos helicoidais apertados das fitas parentais antes da Topoisomerase.',
        topo: 'Topoisomerase I/II: alivia a torção positiva e pré-catenanos durante o avanço da forquilha.',
        ssb: 'Complexo RPA: protege a fita molde simples (ssDNA) superior até a entrada da Pol α-Primase.',
        lead: 'Fita Líder: inicia com primer RNA 5\' (Pol α) e estende continuamente pela DNA Pol ε.',
        primer: 'Primer RNA (Pol α-Primase): oligo de RNA inicial exigido por todas as DNA polimerases.',
        lag: 'Fragmentos de Okazaki: blocos curtos (~100–200 nt in vivo; escala 3 nt aqui) sintetizados pela Pol δ.',
        lig: 'Maturação: FEN1/RNase H1 remove o RNA, Pol δ preenche DNA e Ligase I sela o nick fosfodiéster.'
      }
    }
  };

  const repl = {
    dna: '', comp: '', idx: 0, animP: 0, rafId: 0,
    playing: false, timers: [], sceneSvg: null, org: 'prok',
    cpHits: 0, cpTotal: 0, askedSteps: new Set(), resumeAfterCp: false, manualIdx: 0
  };
  const getOrg = () => ORG_MODELS[repl.org] || ORG_MODELS.prok;

  const applyOrganismMeta = () => {
    const o = getOrg();
    if (prokBtn) {
      prokBtn.classList.toggle('active', o.key === 'prok');
      prokBtn.setAttribute('aria-pressed', String(o.key === 'prok'));
    }
    if (eukBtn) {
      eukBtn.classList.toggle('active', o.key === 'euk');
      eukBtn.setAttribute('aria-pressed', String(o.key === 'euk'));
    }
    if (kickerEl) kickerEl.textContent = o.kicker;
    if (legHelEl) legHelEl.textContent = `${o.hel} + ${o.primase}`;
    if (legTopoEl) legTopoEl.textContent = `Torção+ · ${o.topoFull}`;
    if (legSsbEl) legSsbEl.textContent = o.ssbLeg;
    if (legLeadEl) legLeadEl.textContent = o.polLeadLeg;
    if (legLagEl) legLagEl.textContent = `Okazaki (${o.polLag}) · ${o.primerFix} + ${o.ligase}`;
    if (subLagEl) subLagEl.textContent = o.subLag;
    if (subForkEl) subForkEl.textContent = o.subFork;
    if (subLeadEl) subLeadEl.textContent = o.subLead;
  };

  const clearTimers = () => {
    repl.timers.forEach(clearTimeout);
    repl.timers = [];
    if (repl.rafId) {
      cancelAnimationFrame(repl.rafId);
      repl.rafId = 0;
    }
  };

  const setPlayUI = (playing) => {
    repl.playing = playing;
    if (!playBtn) return;
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar'
      : '<i class="fas fa-play" aria-hidden="true"></i> Reproduzir';
  };

  const BASE_COLORS = { A: 'var(--base-a)', T: 'var(--base-t)', C: 'var(--base-c)', G: 'var(--base-g)', U: 'var(--base-u)' };

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / Math.max(0.0001, e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  // Constrói o contorno complementar chave-fechadura ancorado diretamente na curva da fita fosfodiéster [yL, yC, yR]
  const buildBaseShapePath = (x, span, yTip, relief, hw, sgn, b) => {
    const xL = (x - hw).toFixed(1);
    const xR = (x + hw).toFixed(1);
    const xM = x.toFixed(1);
    const clampSide = (ySide, yBound) => (sgn > 0 ? Math.min(ySide, yBound) : Math.max(ySide, yBound));
    const yTipM = yTip;
    const yShoulder = clampSide(yTip - sgn * relief, yTipM);
    const rL = clampSide(span[0], b === 'G' || b === 'T' || b === 'U' ? yTipM : yShoulder).toFixed(1);
    const rC = clampSide(span[1], yTipM - sgn * 1.5).toFixed(1);
    const rR = clampSide(span[2], b === 'G' || b === 'T' || b === 'U' ? yTipM : yShoulder).toFixed(1);
    const tipStr = yTipM.toFixed(1);
    const shStr = yShoulder.toFixed(1);

    if (b === 'C') {
      return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${shStr} L ${xM} ${tipStr} L ${xL} ${shStr} Z`;
    }
    if (b === 'G') {
      const yV = (yTipM - sgn * relief).toFixed(1);
      return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${tipStr} L ${xM} ${yV} L ${xL} ${tipStr} Z`;
    }
    if (b === 'A') {
      const yQ = (yTipM + sgn * relief * 0.72).toFixed(1);
      return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${shStr} Q ${xM} ${yQ} ${xL} ${shStr} Z`;
    }
    const yQ = (yTipM - sgn * relief * 1.85).toFixed(1);
    return `M ${xL} ${rL} L ${xM} ${rC} L ${xR} ${rR} L ${xR} ${tipStr} Q ${xM} ${yQ} ${xL} ${tipStr} Z`;
  };

  const drawSingleBaseShape = (targetArr, x, span, yTip, relief, hw, sgn, base, col, isPrimerHighlight, opacity) => {
    const hCenter = (yTip - span[1]) * sgn;
    if (hCenter < 3.0 || opacity <= 0.02) return;
    const stroke = isPrimerHighlight
      ? ' stroke="var(--surface)" stroke-width="1.4"'
      : ' stroke="rgba(15,23,42,0.10)" stroke-width="0.6"';
    targetArr.push(`<path d="${buildBaseShapePath(x, span, yTip, relief, hw, sgn, base)}" fill="${col}"${stroke} opacity="${opacity.toFixed(2)}"/>`);
    const fontFade = Math.min(1, Math.max(0, (hCenter - 10.0) / 5.5)) * opacity;
    if (fontFade > 0.08) {
      const textFrac = (base === 'G' || base === 'T' || base === 'U') ? 0.42 : 0.50;
      const textY = span[1] + (yTip - span[1]) * textFrac + 2.7;
      targetArr.push(`<text x="${x.toFixed(1)}" y="${textY.toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="#fff" opacity="${fontFade.toFixed(2)}">${base}</text>`);
    }
  };

  // Bases nitrogenadas preenchendo até a fita fosfodiéster com escorço 3D sutil e pontes de H centradas
  const drawPairCapsules = (targetArr, x, spanTop, spanBot, topB, botB, isPrimerTop, isPrimerBot, isWaitBot, hbCount, opacity = 1) => {
    const topArr = Array.isArray(spanTop) ? spanTop : [spanTop, spanTop, spanTop];
    const botArr = Array.isArray(spanBot) ? spanBot : [spanBot, spanBot, spanBot];
    const yTopC = topArr[1];
    const yBotC = botArr[1];
    const gap = Math.abs(yBotC - yTopC);
    if (gap < 11 || opacity <= 0.02) return;
    const sgn = yBotC >= yTopC ? 1 : -1;
    const hw = 9.5 * (0.76 + 0.24 * Math.min(1, gap / 46));
    const center = (yTopC + yBotC) / 2;
    const hbHalf = Math.min(5.2, Math.max(2.6, gap * 0.16));
    const yTipTop = isWaitBot ? (yTopC + sgn * Math.min(18, gap * 0.38)) : (center - sgn * hbHalf);
    const yTipBot = center + sgn * hbHalf;
    const hAvail = (yTipTop - yTopC) * sgn;
    const relief = Math.min(5.2, Math.max(1.2, hAvail * 0.36));

    const colTop = BASE_COLORS[isPrimerTop ? 'U' : topB] || 'var(--muted)';
    const colBot = BASE_COLORS[isPrimerBot ? 'U' : botB] || 'var(--muted)';
    drawSingleBaseShape(targetArr, x, topArr, yTipTop, relief, hw, sgn, topB, colTop, isPrimerTop, opacity);

    if (!isWaitBot) {
      drawSingleBaseShape(targetArr, x, botArr, yTipBot, relief, hw, -sgn, botB, colBot, isPrimerBot, opacity);

      // Pontes de H centradas exatamente no eixo médio do dúplex (alinhadas horizontalmente)
      if (gap >= 22) {
        for (let d = 0; d < hbCount; d++) {
          const dxDot = (d - (hbCount - 1) / 2) * 3.4;
          targetArr.push(`<circle cx="${(x + dxDot).toFixed(1)}" cy="${center.toFixed(1)}" r="1.25" fill="var(--muted)" opacity="${(0.8 * opacity).toFixed(2)}"/>`);
        }
      }
    }
  };

  // Distribuidor anti-colisão horizontal para pílulas nas faixas dedicadas (topo / fundo)
  const renderCalloutLane = (items, baseY, altOffset, maxWidth = 9999) => {
    const sorted = [...items].sort((a, b) => a.x - b.x);
    let lastX = -999;
    let lane = 0;
    const out = [];
    for (const it of sorted) {
      const w = Math.max(36, it.text.length * 6.2 + 12);
      const cx = Math.max(w / 2 + 6, Math.min(maxWidth - w / 2 - 6, it.x));
      if (cx - lastX < (w * 0.55 + 26)) lane = lane ? 0 : 1;
      else lane = 0;
      const y = baseY + lane * altOffset;
      lastX = cx + w * 0.45;
      out.push(
        `<g transform="translate(${cx.toFixed(1)}, ${y.toFixed(1)})">`,
        `<rect x="${(-w / 2).toFixed(1)}" y="-9" width="${w.toFixed(1)}" height="17" rx="8.5" fill="${it.bg}" stroke="${it.stroke || it.bg}" stroke-width="1"/>`,
        `<text x="0" y="2.8" text-anchor="middle" font-size="8.6" font-weight="700" font-family="var(--font-mono)" fill="${it.fg || '#fff'}">${it.text}</text>`,
        `</g>`
      );
    }
    return out.join('');
  };

  const ensureSceneSvg = () => {
    if (!forkTrack) return null;
    if (!repl.sceneSvg || !forkTrack.contains(repl.sceneSvg)) {
      forkTrack.textContent = '';
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.id = 'repl-scene-svg';
      svg.setAttribute('class', 'repl-scene-svg');
      svg.setAttribute('height', '330');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', 'Forquilha de replicação semiconservativa do DNA');
      forkTrack.appendChild(svg);
      repl.sceneSvg = svg;
    }
    return repl.sceneSvg;
  };

  const sampleRibbonAt = (samples, xq) => {
    if (!samples.length) return { yA: 165, yB: 165, depth: 0, amp: 0 };
    if (xq <= samples[0].x) return samples[0];
    for (let k = 0; k < samples.length - 1; k++) {
      const a = samples[k];
      const b = samples[k + 1];
      if (xq >= a.x && xq <= b.x) {
        const t = (xq - a.x) / Math.max(0.01, b.x - a.x);
        return {
          yA: a.yA + (b.yA - a.yA) * t,
          yB: a.yB + (b.yB - a.yB) * t,
          yTopA: a.yTopA !== undefined ? a.yTopA + (b.yTopA - a.yTopA) * t : undefined,
          yTopB: a.yTopB !== undefined ? a.yTopB + (b.yTopB - a.yTopB) * t : undefined,
          yBotA: a.yBotA !== undefined ? a.yBotA + (b.yBotA - a.yBotA) * t : undefined,
          yBotB: a.yBotB !== undefined ? a.yBotB + (b.yBotB - a.yBotB) * t : undefined,
          depth: a.depth + (b.depth - a.depth) * t,
          amp: a.amp + (b.amp - a.amp) * t
        };
      }
    }
    return samples[samples.length - 1];
  };

  // Fita fosfodiéster 3D em 4 faixas de profundidade com brilho especular frontal (sem contas deslizantes)
  const drawHelicalRibbon = (samples, getYs, colorA, colorB, backArr, haloArr, frontArr, drawA = true, drawB = true) => {
    if (samples.length < 2) return;
    const emitStrand = (idx, colorSpec) => {
      let runKey = '';
      let runFront = false;
      let runFlat = true;
      let runBand = 2;
      let runCol = '';
      let pts = [];
      const widths = [3.3, 3.9, 4.5, 5.1];
      const opacities = [0.46, 0.68, 0.93, 1.0];
      const flush = () => {
        if (pts.length < 2) return;
        const d = `M ${pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ')}`;
        if (!runFront) {
          backArr.push(`<path d="${d}" fill="none" stroke="${runCol}" stroke-width="${widths[runBand]}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacities[runBand]}"/>`);
        } else {
          if (!runFlat) {
            haloArr.push(`<path d="${d}" fill="none" stroke="var(--bg)" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>`);
          }
          frontArr.push(`<path d="${d}" fill="none" stroke="${runCol}" stroke-width="${widths[runBand]}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacities[runBand]}"/>`);
          if (runBand === 3 && !runFlat) {
            frontArr.push(`<path d="${d}" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`);
          }
        }
      };
      for (let k = 0; k < samples.length - 1; k++) {
        const a = samples[k];
        const b = samples[k + 1];
        const y1 = getYs(a)[idx];
        const y2 = getYs(b)[idx];
        const isFlat = Math.abs(a.amp) < 0.5 && Math.abs(b.amp) < 0.5;
        const signedD = (idx === 0 ? 1 : -1) * (a.depth + b.depth) * 0.5;
        const isFront = isFlat || signedD >= 0;
        const band = isFlat ? 2 : (signedD < -0.45 ? 0 : (signedD < 0 ? 1 : (signedD < 0.48 ? 2 : 3)));
        const col = typeof colorSpec === 'function' ? colorSpec(a, b) : colorSpec;
        const key = `${isFront ? 1 : 0}|${isFlat ? 1 : 0}|${band}|${col}`;
        if (pts.length === 0) {
          runKey = key;
          runFront = isFront;
          runFlat = isFlat;
          runBand = band;
          runCol = col;
          pts = [[a.x, y1], [b.x, y2]];
        } else if (key === runKey) {
          pts.push([b.x, y2]);
        } else {
          flush();
          runKey = key;
          runFront = isFront;
          runFlat = isFlat;
          runBand = band;
          runCol = col;
          pts = [[a.x, y1], [b.x, y2]];
        }
      }
      flush();
    };
    if (drawA) emitStrand(0, colorA);
    if (drawB) emitStrand(1, colorB);
  };

  // Desenha grupos fosfato ancorados nas coordenadas fixas das ligações fosfodiéster (zero deslizamento)
  const emitFixedPhosphates = (samples, startX, pitch, n, getYs, colorA, colorB, backArr, frontArr, drawA, drawB, skipFnA, skipFnB) => {
    if (!samples.length) return;
    const xMin = samples[0].x;
    const xMax = samples[samples.length - 1].x;
    for (let i = -1; i < n - 1; i++) {
      const bx = startX + i * pitch + pitch / 2;
      if (bx < xMin - 0.5 || bx > xMax + 0.5) continue;
      const s = sampleRibbonAt(samples, bx);
      const [ya, yb] = getYs(s);
      const isFlat = Math.abs(s.amp) < 0.5;
      const frontA = isFlat || s.depth >= 0;
      if (drawA && !(skipFnA && skipFnA(i))) {
        (frontA ? frontArr : backArr).push(`<circle cx="${bx.toFixed(1)}" cy="${ya.toFixed(1)}" r="2.3" fill="var(--surface)" stroke="${colorA}" stroke-width="1.35"/>`);
      }
      if (drawB && !(skipFnB && skipFnB(i))) {
        ((isFlat || !frontA) ? frontArr : backArr).push(`<circle cx="${bx.toFixed(1)}" cy="${yb.toFixed(1)}" r="2.3" fill="var(--surface)" stroke="${colorB}" stroke-width="1.35"/>`);
      }
    }
  };

  // Cena SVG 100% homogênea: 3 estados explícitos ('init' | 'forking' | 'complete')
  const renderReplicationScene = (animP) => {
    const svg = ensureSceneSvg();
    const n = repl.dna.length;
    if (!svg || n <= 0) return;

    const o = getOrg();
    const okLen = o.okazakiLen;
    const pos = repl.idx;
    const mode = pos === 0 ? 'init' : (pos > n ? 'complete' : 'forking');

    const pitch = 29;
    const startX = 48;
    const colX = (i) => startX + i * pitch;
    const xEnd = colX(n - 1) + 18;
    const totalW = Math.max(820, xEnd + 24);
    const yMid = 165;

    svg.setAttribute('width', String(totalW));
    svg.setAttribute('viewBox', `0 0 ${totalW} 330`);

    const openCount = pos === 0 ? 0 : Math.min(n, pos - 1);
    const forkIdx = mode === 'forking' ? pos - 1 : -1;
    const topoIdx = mode === 'forking' && forkIdx < n - 1 ? Math.min(n - 1, forkIdx + 5) : -1;

    trackFrame?.classList.toggle('is-pre-fork', pos === 0);
    trackFrame?.classList.toggle('is-pre-synth', pos <= 1);
    trackFrame?.classList.toggle('is-right-closed', pos <= n);
    trackFrame?.classList.toggle('is-complete', mode === 'complete');

    const closeT = mode === 'complete' ? Math.max(0, Math.min(1, animP - n)) : 0;
    const stepFrac = mode === 'forking' ? Math.max(0, Math.min(1, animP - (pos - 1))) : 1;
    const animOpenFloat = mode === 'init' ? 0 : Math.min(n, Math.max(0, animP - 1));
    const forkAnimIdx = mode === 'forking'
      ? Math.max(0, Math.min(n - 1, animP - 1))
      : (mode === 'complete' ? (n - 1) + closeT * 1.45 : -1);
    const forkX = mode === 'forking'
      ? startX + forkAnimIdx * pitch
      : (mode === 'init' ? startX - 18 : startX + forkAnimIdx * pitch);
    const topoX = mode === 'forking' && forkIdx < n - 1
      ? Math.min(xEnd - 6, startX + (forkAnimIdx + 5) * pitch)
      : xEnd + 999;
    const topoOp = mode === 'forking' && topoIdx >= 0
      ? (forkAnimIdx <= n - 5 ? 1 : (1 - smoothstep(n - 5, n - 1.3, forkAnimIdx)))
      : 0;

    const backLayer = [];
    const enzBackLayer = [];
    const haloLayer = [];
    const rungsLayer = [];
    const frontLayer = [];
    const enzFrontLayer = [];
    const colMarkers = [];
    const topCallouts = [];
    const botCallouts = [];

    // =========================================================================
    // 1. DUPLA-HÉLICE PARENTAL ORIGINAL + FORQUILHA Y CONTÍNUA C1
    // =========================================================================
    if (mode !== 'complete') {
      const yFromCut = Math.max(startX - 12, forkX - 1.30 * pitch);
      const duplexStartX = mode === 'init' ? startX - 12 : yFromCut;
      const xJoinHelix = forkX + 0.65 * pitch;
      const step = 4;
      const pSamples = [];
      const wRelax = Math.PI / (3.8 * pitch);
      const wTight = Math.PI / (1.60 * pitch);
      const hasCoil = mode === 'forking' && topoOp > 0.04 && topoX > xJoinHelix + 10;

      if (mode === 'init') {
        let phi = 0.0;
        for (let x = duplexStartX; x <= xEnd + 0.5; x += step) {
          const cx = Math.min(x, xEnd);
          const initEnv = cx > startX + 2.2 * pitch ? smoothstep(startX + 2.2 * pitch, startX + 4.8 * pitch, cx) : 0;
          const yA = yMid - 33 * Math.cos(phi);
          const yB = yMid + 33 * Math.cos(phi);
          pSamples.push({ x: cx, yA, yB, depth: Math.sin(phi), amp: 33, coil: false });
          if (x >= xEnd) break;
          phi += wRelax * initEnv * step;
        }
      } else {
        // Integração reversa a partir de xEnd fixo + giro local de destorção entre Helicase e Topoisomerase
        const xs = [];
        for (let x = duplexStartX; x < xEnd; x += step) xs.push(x);
        xs.push(xEnd);
        const phis = new Array(xs.length);
        const coils = new Array(xs.length);
        let phi = 0.35;
        for (let k = xs.length - 1; k >= 0; k--) {
          const cx = xs[k];
          let coilBlend = 0;
          if (hasCoil && cx < topoX - 2) {
            coilBlend = cx <= topoX - 18 ? 1 : (1 - smoothstep(topoX - 18, topoX - 2, cx));
          }
          const spinEnv = hasCoil && cx < topoX - 2 ? (1 - smoothstep(forkX - 10, topoX - 2, cx)) : 0;
          phis[k] = phi + (animP * 0.45) * spinEnv * topoOp;
          coils[k] = coilBlend * topoOp;
          if (k > 0) {
            const dx = xs[k] - xs[k - 1];
            const midX = 0.5 * (xs[k] + xs[k - 1]);
            const midBlend = hasCoil && midX < topoX - 2
              ? (midX <= topoX - 18 ? 1 : (1 - smoothstep(topoX - 18, topoX - 2, midX))) * topoOp
              : 0;
            phi -= (wRelax + (wTight - wRelax) * midBlend) * dx;
          }
        }
        for (let k = 0; k < xs.length; k++) {
          const cx = xs[k];
          const c = coils[k];
          const amp = 33 - 6 * c;
          const yHelA = yMid - amp * Math.cos(phis[k]);
          const yHelB = yMid + amp * Math.cos(phis[k]);
          const uZip = smoothstep(yFromCut, xJoinHelix, cx);
          pSamples.push({
            x: cx,
            yA: 44 * (1 - uZip) + yHelA * uZip,
            yB: 286 * (1 - uZip) + yHelB * uZip,
            depth: Math.sin(phis[k]) * uZip,
            amp: amp * uZip + 121 * (1 - uZip),
            coil: c > 0.15 && cx >= forkX + 8
          });
        }
      }

      if (pSamples.length > 1) {
        const stressPts = pSamples.filter(s => s.coil);
        if (stressPts.length > 1) {
          const dTop = `M ${stressPts.map(s => `${s.x.toFixed(1)} ${s.yA.toFixed(1)}`).join(' L ')}`;
          const dBot = `M ${stressPts.map(s => `${s.x.toFixed(1)} ${s.yB.toFixed(1)}`).join(' L ')}`;
          haloLayer.push(
            `<path d="${dTop}" fill="none" stroke="var(--supercoil)" stroke-width="10.5" stroke-linecap="round" opacity="${(0.24 * topoOp).toFixed(2)}"/>`,
            `<path d="${dBot}" fill="none" stroke="var(--supercoil)" stroke-width="10.5" stroke-linecap="round" opacity="${(0.24 * topoOp).toFixed(2)}"/>`
          );
          const scMidX = (stressPts[0].x + stressPts[stressPts.length - 1].x) / 2;
          if (stressPts[stressPts.length - 1].x - stressPts[0].x >= 26) {
            enzFrontLayer.push(
              `<text x="${scMidX.toFixed(1)}" y="${yMid - 36}" text-anchor="middle" font-size="7.2" font-weight="700" font-family="var(--font-mono)" fill="var(--supercoil)" opacity="${topoOp.toFixed(2)}">Torção (+)</text>`
            );
          }
        }
        drawHelicalRibbon(
          pSamples,
          (s) => [s.yA, s.yB],
          'var(--tpl-top)',
          'var(--tpl-bot)',
          backLayer,
          haloLayer,
          frontLayer
        );
        emitFixedPhosphates(
          pSamples, startX, pitch, n,
          (s) => [s.yA, s.yB],
          'var(--tpl-top)', 'var(--tpl-bot)',
          backLayer, frontLayer, true, true
        );
      }

      const startHelIdx = mode === 'init' ? 0 : Math.max(0, forkIdx + 1);
      for (let i = startHelIdx; i < n; i++) {
        const cx = colX(i);
        const ptL = sampleRibbonAt(pSamples, cx - 9.5);
        const ptC = sampleRibbonAt(pSamples, cx);
        const ptR = sampleRibbonAt(pSamples, cx + 9.5);
        const botB = repl.dna[i];
        const topB = repl.comp[i];
        const hb = (botB === 'A' || botB === 'T') ? 2 : 3;
        drawPairCapsules(
          rungsLayer, cx,
          [ptL.yA, ptC.yA, ptR.yA],
          [ptL.yB, ptC.yB, ptR.yB],
          topB, botB, false, false, false, hb, 0.96
        );
      }
    }

    // =========================================================================
    // 2. DUPLAS-HÉLICES SEMICONSERVADAS + CRONOLOGIA ESCALONADA DE OKAZAKI
    // =========================================================================
    const semiEndCol = mode === 'complete' ? n - 1 : Math.floor(animOpenFloat - 1);
    const blockState = (fragStart) => {
      const fragEnd = Math.min(n, fragStart + okLen);
      const nextEnd = Math.min(n, fragEnd + okLen);
      const t = openCount - fragEnd;
      const blockLen = fragEnd - fragStart;
      const matStep = nextEnd + (nextEnd - fragEnd);
      const fullySynth = mode === 'complete' || t >= blockLen - 1;
      const polTipIdx = mode === 'complete'
        ? fragStart
        : (t < 0 ? fragEnd : Math.max(fragStart, (fragEnd - 1) - t));
      const polFloat = mode === 'complete'
        ? fragStart
        : (t <= 0 ? (fragEnd - 1) : (t < blockLen ? (fragEnd - 1) - (t - 1 + smoothstep(0, 1, stepFrac)) : fragStart));
      const isLagPolActive = mode === 'forking' && t >= 1 && t <= blockLen - 1;
      const isPrimerReplaced = mode === 'complete' || (fragEnd < n && openCount >= matStep);
      const isPol1Active = (mode === 'forking' && fragEnd < n && openCount === matStep) || (mode === 'complete' && fragEnd === n);
      const nickReadyNext = mode === 'complete' || (fragEnd < n && openCount >= matStep + 1);
      return { fragEnd, nextEnd, t, matStep, fullySynth, polTipIdx, polFloat, isLagPolActive, isPrimerReplaced, isPol1Active, nickReadyNext };
    };

    if (semiEndCol >= 0) {
      const xFirstLeft = startX - 12;
      const xPenultArm = colX(Math.max(0, n - 2));
      const xRightArm = mode === 'complete'
        ? xPenultArm + (xEnd - xPenultArm) * smoothstep(0, 0.45, closeT)
        : colX(semiEndCol);
      const activeBuffer = okLen + 5;
      const penultTwistEnd = Math.max(xFirstLeft, colX(Math.max(0, (n - 1) - activeBuffer)));
      const finalTwistEnd = colX(Math.max(2, n - 3));
      const leftTwistEndX = mode === 'complete'
        ? penultTwistEnd + (finalTwistEnd - penultTwistEnd) * closeT
        : (animOpenFloat >= okLen + 6 ? colX(Math.max(0, animOpenFloat - activeBuffer)) : -1);

      const step = 4;
      const semiSamples = [];
      const wSemi = Math.PI / (3.8 * pitch);
      let sPhi = 0.25;
      for (let x = xFirstLeft; x <= xRightArm + 0.5; x += step) {
        const cx = Math.min(x, xRightArm);
        const amp = 24;
        let helFactor = 0;
        let cosP = 1;
        let sinP = 0;
        if (leftTwistEndX > xFirstLeft && cx <= leftTwistEndX) {
          helFactor = 1 - smoothstep(leftTwistEndX - 36, leftTwistEndX, cx);
          cosP = (1 - helFactor) + Math.cos(sPhi) * helFactor;
          sinP = Math.sin(sPhi) * helFactor;
          if (x < xRightArm) sPhi += wSemi * step;
        }
        const depth = helFactor > 0.05 ? sinP : 0;
        const dy = amp * cosP;
        semiSamples.push({
          x: cx,
          yTopA: 68 - dy, yTopB: 68 + dy,
          yBotA: 262 - dy, yBotB: 262 + dy,
          depth, amp: helFactor * amp
        });
        if (x >= xRightArm) break;
      }

      // Ponte orgânica suave da fita líder e molde superior até a entrada da forquilha em 'forking' / 'complete'
      if (mode === 'forking') {
        const xBridgeEnd = Math.max(xRightArm, forkX - 1.25 * pitch);
        if (xBridgeEnd > xRightArm + 0.5) {
          frontLayer.push(
            `<line x1="${xRightArm.toFixed(1)}" y1="44" x2="${xBridgeEnd.toFixed(1)}" y2="44" stroke="var(--tpl-top)" stroke-width="4.5" stroke-linecap="round"/>`,
            `<line x1="${xRightArm.toFixed(1)}" y1="286" x2="${xBridgeEnd.toFixed(1)}" y2="286" stroke="var(--tpl-bot)" stroke-width="4.5" stroke-linecap="round"/>`
          );
        }
      } else if (mode === 'complete' && closeT < 0.85) {
        const fade = 1 - smoothstep(0.05, 0.85, closeT);
        const xFrom = Math.min(xRightArm, colX(Math.max(0, n - 2)));
        const tipX = Math.min(xEnd + 18, forkX);
        frontLayer.push(
          `<path d="M ${xFrom.toFixed(1)} 44 C ${(xFrom + 14).toFixed(1)} 44, ${(tipX - 10).toFixed(1)} 108, ${tipX.toFixed(1)} 124" fill="none" stroke="var(--tpl-top)" stroke-width="4.6" stroke-linecap="round" opacity="${fade.toFixed(2)}"/>`,
          `<path d="M ${xFrom.toFixed(1)} 286 C ${(xFrom + 14).toFixed(1)} 286, ${(tipX - 10).toFixed(1)} 222, ${tipX.toFixed(1)} 206" fill="none" stroke="var(--tpl-bot)" stroke-width="4.6" stroke-linecap="round" opacity="${fade.toFixed(2)}"/>`
        );
      }

      if (semiSamples.length > 1) {
        // 2A. Fita Líder Inferior completa (molde + nova contínua) + contas fosfato fixas
        drawHelicalRibbon(
          semiSamples,
          (s) => [s.yBotA, s.yBotB],
          'var(--accent)',
          'var(--tpl-bot)',
          backLayer,
          haloLayer,
          frontLayer
        );
        emitFixedPhosphates(
          semiSamples, startX, pitch, n,
          (s) => [s.yBotA, s.yBotB],
          'var(--accent)', 'var(--tpl-bot)',
          backLayer, frontLayer, true, true
        );

        // 2B. Molde Superior parental contínuo + contas fosfato fixas no molde
        drawHelicalRibbon(
          semiSamples,
          (s) => [s.yTopA, s.yTopB],
          'var(--tpl-top)',
          'var(--base-t)',
          backLayer,
          haloLayer,
          frontLayer,
          true,
          false
        );
        emitFixedPhosphates(
          semiSamples, startX, pitch, n,
          (s) => [s.yTopA, s.yTopB],
          'var(--tpl-top)', 'var(--base-t)',
          backLayer, frontLayer, true, false
        );

        // 2C. Segmentos da Fita Tardia (Okazaki) respeitando quebras nos nicks não selados e crescimento 5'->3'
        const lagRanges = [];
        let curRange = null;
        for (let bs = 0; bs < n; bs += okLen) {
          const st = blockState(bs);
          if (st.t < 0 && mode !== 'complete') continue;
          const xL = (bs === 0 && st.fullySynth) ? xFirstLeft : (colX(st.polFloat) - 10);
          const xR = Math.min(xRightArm, colX(st.fragEnd - 1) + 12);
          if (xR <= xL + 2) continue;
          const prevSt = bs >= okLen ? blockState(bs - okLen) : null;
          if (curRange && prevSt && prevSt.nickReadyNext) {
            curRange.xR = xR;
          } else {
            if (curRange) lagRanges.push(curRange);
            curRange = { xL, xR };
          }
        }
        if (curRange) lagRanges.push(curRange);

        const unsealedNicks = new Set();
        for (let bs = okLen; bs < n; bs += okLen) {
          if (!blockState(bs - okLen).nickReadyNext) unsealedNicks.add(bs - 1);
        }
        lagRanges.forEach((rg) => {
          const segSamples = semiSamples.filter(s => s.x >= rg.xL - 2 && s.x <= rg.xR + 2);
          if (segSamples.length > 1) {
            drawHelicalRibbon(
              segSamples,
              (s) => [s.yTopA, s.yTopB],
              'var(--tpl-top)',
              'var(--base-t)',
              backLayer,
              haloLayer,
              frontLayer,
              false,
              true
            );
            emitFixedPhosphates(
              segSamples, startX, pitch, n,
              (s) => [s.yTopA, s.yTopB],
              'var(--tpl-top)', 'var(--base-t)',
              backLayer, frontLayer, false, true,
              null,
              (idx) => unsealedNicks.has(idx)
            );
          }
        });
      }

      const findSemiSpan = (cx) => {
        const sL = sampleRibbonAt(semiSamples, cx - 9.5);
        const sC = sampleRibbonAt(semiSamples, cx);
        const sR = sampleRibbonAt(semiSamples, cx + 9.5);
        return {
          sC,
          topA: [sL.yTopA ?? 44, sC.yTopA ?? 44, sR.yTopA ?? 44],
          topB: [sL.yTopB ?? 92, sC.yTopB ?? 92, sR.yTopB ?? 92],
          botA: [sL.yBotA ?? 238, sC.yBotA ?? 238, sR.yBotA ?? 238],
          botB: [sL.yBotB ?? 286, sC.yBotB ?? 286, sR.yBotB ?? 286]
        };
      };

      // Cápsulas de bases + Primers + Selos Ligase + Polimerases C-Clamp nas fitas abertas
      for (let i = 0; i <= semiEndCol; i++) {
        const cx = colX(i);
        const span = findSemiSpan(cx);
        const topB = repl.comp[i];
        const botB = repl.dna[i];
        const hb = (botB === 'A' || botB === 'T') ? 2 : 3;

        const fragStart = Math.floor(i / okLen) * okLen;
        const st = blockState(fragStart);
        const baseReady = mode === 'complete' || (st.t >= 0 && i >= st.polTipIdx);
        const isPrimerCol = i === st.fragEnd - 1;
        const isLagPrimer = baseReady && isPrimerCol && !st.isPrimerReplaced;
        const isPrimaseActive = mode === 'forking' && isPrimerCol && st.t === 0;
        const prevBlockReady = fragStart >= okLen && blockState(fragStart - okLen);

        // Fita Líder Inferior
        const capAlpha = i === n - 1 && mode === 'complete' ? smoothstep(0.05, 0.45, closeT) : 1;
        const dnaLeadB = COMP_DNA[botB] || topB;
        const isLeadPrimer = i === 0 && openCount < okLen && mode !== 'complete';
        const leadShowB = isLeadPrimer && dnaLeadB === 'T' ? 'U' : dnaLeadB;
        drawPairCapsules(rungsLayer, cx, span.botA, span.botB, leadShowB, botB, isLeadPrimer, false, false, hb, capAlpha);

        // Fita Tardia Superior (ssDNA -> primer 5' U -> alongamento retrógrado Pol III -> DNA)
        const dnaLagB = COMP_DNA[topB] || botB;
        const lagShowB = isLagPrimer && dnaLagB === 'T' ? 'U' : dnaLagB;
        const lagFadeIn = mode === 'forking' && baseReady && i === st.polTipIdx && st.t >= 0
          ? smoothstep(0.05, 0.60, stepFrac)
          : capAlpha;
        drawPairCapsules(rungsLayer, cx, span.topA, span.topB, topB, lagShowB, false, isLagPrimer, !baseReady, hb, lagFadeIn);

        // SSB/RPA abraçando fita simples molde superior exposta antes da passagem da ◀ Pol III
        if (!baseReady) {
          const isNewestSsb = mode === 'forking' && i === semiEndCol;
          const ssbOp = isNewestSsb ? smoothstep(0, 0.45, stepFrac) : 1;
          enzFrontLayer.push(
            `<ellipse cx="${cx}" cy="44" rx="11.5" ry="6" fill="var(--surface)" stroke="var(--base-t)" stroke-width="1.5" stroke-dasharray="3 2" opacity="${ssbOp.toFixed(2)}"/>`,
            `<text x="${cx}" y="46.2" text-anchor="middle" font-size="5.8" font-weight="700" font-family="var(--font-mono)" fill="var(--base-t)" opacity="${ssbOp.toFixed(2)}">${o.ssb}</text>`
          );
        }

        // Nick aberto após Pol I / FEN1 -> Selo covalente Ligase (L) no passo seguinte
        if (i > 0 && i % okLen === 0 && st.fullySynth && prevBlockReady) {
          const jx = cx - pitch / 2;
          const sLag = sampleRibbonAt(semiSamples, jx);
          const yLag = sLag.yTopB ?? 92;
          if (prevBlockReady.nickReadyNext) {
            enzFrontLayer.push(
              `<circle cx="${jx.toFixed(1)}" cy="${yLag.toFixed(1)}" r="5.2" fill="var(--success)" stroke="var(--surface)" stroke-width="1.4"/>`,
              `<text x="${jx.toFixed(1)}" y="${(yLag + 2.2).toFixed(1)}" text-anchor="middle" font-size="6.6" font-weight="700" fill="#fff">L</text>`
            );
          } else if (prevBlockReady.isPrimerReplaced) {
            enzFrontLayer.push(
              `<circle cx="${jx.toFixed(1)}" cy="${yLag.toFixed(1)}" r="3.4" fill="var(--surface)" stroke="var(--danger)" stroke-width="1.5" stroke-dasharray="2 1.2"/>`
            );
          }
        }

        // Pol I / FEN1 exatamente sobre a coluna do primer substituído
        if (isPrimerCol && st.isPol1Active) {
          if (mode === 'forking') {
            enzFrontLayer.push(
              `<rect x="${cx - 11}" y="68" width="22" height="27" rx="5" fill="rgba(22,163,74,0.18)" stroke="var(--success)" stroke-width="1.7"/>`
            );
          }
          topCallouts.push({ x: cx, text: o.primerFix, bg: 'var(--success)', fg: 'var(--on-accent)' });
        }

        // Primase no início do bloco (t === 0) ou rótulo discreto 5' RNA
        if (isPrimaseActive) {
          const primOp = smoothstep(0.05, 0.45, stepFrac);
          topCallouts.push({ x: cx, text: o.primase, bg: 'var(--base-u)', fg: '#fff' });
          enzFrontLayer.push(
            `<ellipse cx="${cx}" cy="108" rx="12" ry="7.5" fill="rgba(126,34,206,0.20)" stroke="var(--base-u)" stroke-width="1.8" opacity="${primOp.toFixed(2)}"/>`,
            `<text x="${cx}" y="110.3" text-anchor="middle" font-size="6.4" font-weight="700" fill="var(--base-u)" opacity="${primOp.toFixed(2)}">${o.primase}</text>`
          );
        } else if (isLagPrimer) {
          topCallouts.push({ x: cx, text: "5' RNA", bg: 'var(--surface)', stroke: 'var(--base-u)', fg: 'var(--base-u)' });
        }

        // Pinça Polimerase Magenta ◀ Pol III deslizando base a base na Fita Tardia
        if (i === fragStart && st.isLagPolActive) {
          const lagCx = colX(st.polFloat);
          enzFrontLayer.push(
            `<path d="M ${lagCx - 12} 38 H ${lagCx + 10} A 9 9 0 0 1 ${lagCx + 10} 98 H ${lagCx - 12} V 89 H ${lagCx + 5} V 47 H ${lagCx - 12} Z" fill="rgba(190,24,93,0.20)" stroke="var(--pol-lag)" stroke-width="1.9" stroke-linejoin="round"/>`
          );
          topCallouts.push({ x: lagCx, text: o.polLag, bg: 'var(--pol-lag)', fg: 'var(--on-accent)' });
        }

        // Rótulo 5' RNA do primer inicial da Fita Líder e maturação explícita por Pol I / FEN1 quando o bloco inicial fecha
        if (i === 0 && isLeadPrimer) {
          botCallouts.push({ x: cx, text: "5' RNA", bg: 'var(--surface)', stroke: 'var(--base-u)', fg: 'var(--base-u)' });
        } else if (i === 0 && mode === 'forking' && openCount === okLen) {
          enzFrontLayer.push(
            `<rect x="${cx - 11}" y="236" width="22" height="27" rx="5" fill="rgba(22,163,74,0.18)" stroke="var(--success)" stroke-width="1.7"/>`
          );
          botCallouts.push({ x: cx, text: o.primerFix, bg: 'var(--success)', fg: 'var(--on-accent)' });
        }
      }

      // Polimerase C-Clamp Azul-Cobalto na Fita Líder deslizando fluidamente com animOpenFloat
      const showLeadClamp = mode === 'forking' || (mode === 'complete' && closeT < 0.72);
      if (showLeadClamp && semiEndCol >= 0) {
        const leadFloatIdx = mode === 'forking' ? Math.max(0, animOpenFloat - 1) : (n - 1);
        const leadCx = startX + Math.min(n - 1, leadFloatIdx) * pitch;
        const leadOp = mode === 'complete' ? (1 - smoothstep(0.05, 0.72, closeT)) : 1;
        enzFrontLayer.push(
          `<path d="M ${leadCx - 10} 232 H ${leadCx + 12} V 241 H ${leadCx - 5} V 283 H ${leadCx + 12} V 292 H ${leadCx - 10} A 9 9 0 0 1 ${leadCx - 10} 232 Z" fill="rgba(29,78,216,0.18)" stroke="var(--pol-lead)" stroke-width="1.9" stroke-linejoin="round" opacity="${leadOp.toFixed(2)}"/>`
        );
        if (mode === 'forking') {
          botCallouts.push({ x: leadCx, text: o.polLead, bg: 'var(--pol-lead)', fg: 'var(--on-accent)' });
        }
      }
    }

    // =========================================================================
    // 3. ENZIMAS NA ORIGEM / FORQUILHA / TOPOISOMERASE PROEMINENTE
    // =========================================================================
    // Marcador SVG de origem para Playwright & acessibilidade (estatico sem deslocar trilho)
    const originHelLabel = o.initHel || o.hel;
    const originMarkup = mode === 'init'
      ? `<g class="repl-origin-dock is-active-hel" aria-label="Origem de replicação">` +
        `<polygon points="8,165 18,149 34,149 42,165 34,181 18,181" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2"/>` +
        `<text x="24" y="168" text-anchor="middle" font-size="7.5" font-weight="700" fill="var(--danger)">${originHelLabel}</text>` +
        `<circle cx="48" cy="126" r="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>` +
        `<circle cx="48" cy="204" r="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.6"/>` +
        `<text x="48" y="128.5" text-anchor="middle" font-size="6" font-weight="700" fill="var(--accent)">${o.initLabel}</text>` +
        `<text x="48" y="206.5" text-anchor="middle" font-size="6" font-weight="700" fill="var(--accent)">${o.initLabel}</text></g>`
      : `<g class="repl-origin-dock"></g>`;

    // Helicase direcional na forquilha (com seta de sentido no molde correto: sup. DnaB / inf. CMG)
    if (mode === 'forking' || (mode === 'complete' && closeT < 0.85)) {
      const biasY = o.key === 'prok' ? 148 : 182;
      const helOp = mode === 'complete' ? (1 - smoothstep(0.05, 0.85, closeT)) : 1;
      enzFrontLayer.push(
        `<g class="repl-svg-enz-hit" data-enz="hel" tabindex="0" role="button" aria-label="${o.helFull}" opacity="${helOp.toFixed(2)}">`,
        `<polygon points="${forkX - 18},${yMid} ${forkX - 8},${yMid - 17} ${forkX + 10},${yMid - 17} ${forkX + 20},${yMid} ${forkX + 10},${yMid + 17} ${forkX - 8},${yMid + 17}" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="2.2"/>`,
        `<line x1="${forkX - 7}" y1="${biasY}" x2="${forkX + 6}" y2="${biasY}" stroke="var(--danger)" stroke-width="2.2" stroke-linecap="round"/>`,
        `<polygon points="${forkX + 5},${biasY - 3} ${forkX + 11},${biasY} ${forkX + 5},${biasY + 3}" fill="var(--danger)"/>`,
        `<text x="${forkX + 1}" y="${yMid + 3}" text-anchor="middle" font-size="8" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">${o.hel}</text>`,
        `</g>`
      );
    }

    // TOPOISOMERASE PROEMINENTE (ativa apenas quando a forquilha avança, com fade suave no final livre)
    if (mode === 'forking' && topoOp > 0.04) {
      enzBackLayer.push(
        `<ellipse cx="${topoX.toFixed(1)}" cy="${yMid}" rx="17" ry="48" fill="rgba(109, 40, 217, 0.20)" stroke="var(--base-u)" stroke-width="3.2" opacity="${topoOp.toFixed(2)}"/>`
      );
      enzFrontLayer.push(
        `<g class="repl-svg-enz-hit" data-enz="topo" tabindex="0" role="button" aria-label="${o.topoFull}" opacity="${topoOp.toFixed(2)}">`,
        `<path d="M ${(topoX - 12).toFixed(1)} ${yMid - 31} A 17 48 0 0 1 ${(topoX + 12).toFixed(1)} ${yMid - 31}" fill="none" stroke="var(--base-u)" stroke-width="6.5" stroke-linecap="round"/>`,
        `<path d="M ${(topoX - 12).toFixed(1)} ${yMid + 31} A 17 48 0 0 0 ${(topoX + 12).toFixed(1)} ${yMid + 31}" fill="none" stroke="var(--base-u)" stroke-width="6.5" stroke-linecap="round"/>`,
        `<path d="M ${(topoX - 14).toFixed(1)} ${yMid - 28} C ${(topoX - 18).toFixed(1)} ${yMid - 48}, ${(topoX + 18).toFixed(1)} ${yMid - 48}, ${(topoX + 14).toFixed(1)} ${yMid - 28}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-linecap="round"/>`,
        `<line x1="${topoX.toFixed(1)}" y1="${yMid - 50}" x2="${topoX.toFixed(1)}" y2="${yMid - 64}" stroke="var(--base-u)" stroke-width="1.5" stroke-dasharray="2.5 2"/>`,
        `<rect x="${(topoX - 30).toFixed(1)}" y="${yMid - 81}" width="60" height="17" rx="8.5" fill="var(--base-u)"/>`,
        `<text x="${topoX.toFixed(1)}" y="${yMid - 69.5}" text-anchor="middle" font-size="8.2" font-weight="700" font-family="var(--font-mono)" fill="#fff">${o.topo}</text>`,
        `<text x="${topoX.toFixed(1)}" y="${yMid + 60}" text-anchor="middle" font-size="7.1" font-weight="700" font-family="var(--font-mono)" fill="var(--base-u)">−↻ alívio</text>`,
        `</g>`
      );
    }

    // Grupos <g class="repl-col"> visíveis para seleção Playwright e semântica de cada posição
    for (let i = 0; i < n; i++) {
      const isColOpen = mode === 'complete' || i < openCount;
      const isColFork = mode === 'forking' && i === forkIdx;
      const cy = isColFork ? yMid : (isColOpen ? 68 : yMid);
      colMarkers.push(`<g class="repl-col${isColFork ? ' is-fork' : ''}${isColOpen ? ' is-open' : ''}" data-i="${i}"><rect x="${colX(i) - 10}" y="${cy - 8}" width="20" height="16" fill="transparent"/></g>`);
    }

    svg.innerHTML =
      originMarkup +
      `<g id="repl-layer-back">${backLayer.join('')}</g>` +
      `<g id="repl-layer-enz-back">${enzBackLayer.join('')}</g>` +
      `<g id="repl-layer-halo">${haloLayer.join('')}</g>` +
      `<g id="repl-layer-rungs">${rungsLayer.join('')}</g>` +
      `<g id="repl-layer-front">${frontLayer.join('')}</g>` +
      `<g id="repl-layer-enz-front">${enzFrontLayer.join('')}</g>` +
      `<g id="repl-layer-cols">${colMarkers.join('')}</g>` +
      `<g id="repl-layer-callouts-top">${renderCalloutLane(topCallouts, 15, 13, totalW)}</g>` +
      `<g id="repl-layer-callouts-bot">${renderCalloutLane(botCallouts, 315, -13, totalW)}</g>`;

    // Atualiza HUD fixo com cronologia escalonada exata
    const fragNum = openCount === 0 ? 0 : Math.ceil(openCount / okLen);
    const totalFrags = Math.ceil(n / okLen);
    let anyPrimase = false;
    let anyLagPol = false;
    let anyPol1 = false;
    let anyLigase = false;
    if (mode === 'forking') {
      for (let bs = 0; bs < n; bs += okLen) {
        const st = blockState(bs);
        if (st.t === 0) anyPrimase = true;
        if (st.isLagPolActive) anyLagPol = true;
        if (st.isPol1Active) anyPol1 = true;
        if (st.fragEnd < n && openCount === st.matStep + 1) anyLigase = true;
      }
    }
    if (hudPosEl) hudPosEl.textContent = `Abertas: ${openCount} / ${n} pb`;
    if (hudFragEl) {
      if (pos === 0) hudFragEl.textContent = `Okazaki (${okLen} nt): 0/${totalFrags} blocos`;
      else if (pos === 1) hudFragEl.textContent = `Okazaki (${okLen} nt): 0/${totalFrags} (iniciando clivagem)`;
      else if (pos > n) hudFragEl.textContent = `Okazaki: ${totalFrags}/${totalFrags} maduros (100% DNA)`;
      else if (anyPrimase) hudFragEl.textContent = `Okazaki #${fragNum}/${totalFrags}: ${o.primase} deposita Primer 5'`;
      else if (anyLagPol) hudFragEl.textContent = `Okazaki: ${o.polLag} sintetiza 5'→3'`;
      else hudFragEl.textContent = `Okazaki #${fragNum}/${totalFrags}: ${o.ssb} protege ssDNA…`;
    }
    if (hudEnzEl) {
      if (pos === 0) hudEnzEl.textContent = `${o.label}: ${o.initLabel} · ${o.initHel || o.hel} na origem (pré-abertura)`;
      else if (pos === 1) hudEnzEl.textContent = `Enzimas: ${o.hel} abrindo 1º par · ${o.topo} alivia torção+`;
      else if (pos > n) hudEnzEl.textContent = `Enzimas: ${o.primerFix} + ${o.ligase} concluíram ✓`;
      else {
        const active = [o.topo, o.hel];
        if (anyPrimase) active.push(o.primase);
        if (anyLagPol) active.push(o.polLag);
        if (anyPol1) active.push(o.primerFix);
        if (anyLigase) active.push(`${o.ligase} (L)`);
        if (!anyPrimase && !anyLagPol) active.push(o.ssb);
        active.push(o.polLead);
        hudEnzEl.textContent = `Enzimas: ${active.join(' · ')}`;
      }
    }
  };

  const animateToTarget = (targetPos) => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const fromP = repl.animP;
    if (repl.rafId) {
      cancelAnimationFrame(repl.rafId);
      repl.rafId = 0;
    }
    if (reduce || Math.abs(targetPos - fromP) < 0.01) {
      repl.animP = targetPos;
      renderReplicationScene(repl.animP);
      return;
    }
    const startT = performance.now();
    const dur = targetPos > repl.dna.length ? 420 : 240;
    const tickAnim = (now) => {
      const raw = Math.min(1, (now - startT) / dur);
      const eased = 1 - (1 - raw) ** 3;
      repl.animP = fromP + (targetPos - fromP) * eased;
      renderReplicationScene(repl.animP);
      if (raw < 1) {
        repl.rafId = requestAnimationFrame(tickAnim);
      } else {
        repl.animP = targetPos;
        repl.rafId = 0;
        renderReplicationScene(repl.animP);
      }
    };
    // Render frame 0 imediatamente para atualizar classes síncronas (.is-fork/.is-open) antes de qualquer espera
    renderReplicationScene(fromP);
    repl.rafId = requestAnimationFrame(tickAnim);
  };

  const scrollForkToFocus = () => {
    if (!forkTrack) return;
    const target = repl.idx === 0
      ? 0
      : Math.max(0, 48 + Math.max(0, repl.idx - 1) * 29 - forkTrack.clientWidth * 0.42);
    forkTrack.scrollTo({ left: target, behavior: 'smooth' });
  };

  const hideCheckpoint = () => {
    if (!cpCard) return;
    cpCard.hidden = true;
    const shouldResume = repl.resumeAfterCp;
    repl.resumeAfterCp = false;
    if (shouldResume && repl.idx <= repl.dna.length) {
      setPlayUI(true);
      tickPlay();
    }
  };

  const buildCheckpointPool = () => {
    const o = getOrg();
    return [
      {
        id: 'hel',
        q: `No vértice da forquilha em ${o.label}, quais ligações químicas a helicase ${o.hel} rompe diretamente para separar as duas fitas moldes?`,
        opts: [
          'Pontes de hidrogênio entre pares complementares (A=T 2 · G≡C 3)',
          'Ligações fosfodiéster covalentes entre açúcares e fosfatos',
          'Ligações peptídicas entre aminoácidos da histona'
        ],
        ok: 0,
        why: `Correto! A helicase ${o.hel} usa energia do ATP para desfazer apenas pontes de hidrogênio — os esqueletos fosfodiéster permanecem intactos.`
      },
      {
        id: 'pol',
        q: `Por que a Fita Tardia (molde 5'→3') é sintetizada em blocos descontínuos de Okazaki (${o.okazakiLen} nt neste modelo) no sentido oposto à abertura?`,
        opts: [
          `Porque ${o.polLag.replace('◀ ', '')} adiciona nucleotídeos exclusivamente na direção química 5'→3' (sobre o 3'-OH livre)`,
          'Porque as proteínas SSB bloqueiam a DNA polimerase na fita contínua',
          'Porque a DNA Ligase só funciona na extremidade 5\' da fita líder'
        ],
        ok: 0,
        why: `Exato! Como todas as DNA polimerases adicionam dNTPs apenas no 3'-OH (sentido 5'→3'), a fita molde antiparalela precisa aguardar a exposição do DNA para recuar em fragmentos.`
      },
      {
        id: 'fix',
        q: `Antes que a ${o.ligase} sele o fosfodiéster entre dois fragmentos de Okazaki, qual enzima remove os ribonucleotídeos do primer RNA (U)?`,
        opts: [
          o.primerFixFull,
          `${o.helFull} (abertura da hélice)`,
          `${o.ssbFull} (estabilização ssDNA)`
        ],
        ok: 0,
        why: `Perfeito! Em ${o.label}, ${o.primerFixFull} remove o RNA iniciador e prepara o nick de DNA puro para a ação covalente da ${o.ligase}.`
      },
      {
        id: 'topo',
        q: `Para que serve a onda de torção positiva aliviada logo à frente da helicase pela ${o.topoFull}?`,
        opts: [
          'Evitar que o superenrolamento positivo acumulado trave o avanço da forquilha Y',
          'Adicionar grupos fosfato 5\' aos primers sintetizados pela primase',
          'Converter timina em uracila nos fragmentos de Okazaki maduros'
        ],
        ok: 0,
        why: `Isso mesmo! Ao desenrolar a dupla-hélice, acumula-se tensão torsional positiva à frente; a ${o.topoFull} cliva transitoriamente e relaxa a tensão.`
      }
    ];
  };

  const openCheckpoint = (idxOrId, fromAuto = false) => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const pool = buildCheckpointPool();
    const item = typeof idxOrId === 'string'
      ? (pool.find(p => p.id === idxOrId) || pool[0])
      : pool[idxOrId % pool.length];
    if (fromAuto) {
      clearTimers();
      setPlayUI(false);
      repl.resumeAfterCp = true;
    } else {
      repl.resumeAfterCp = false;
    }
    cpQEl.textContent = item.q;
    cpFbEl.textContent = 'Selecione uma alternativa para validar seu raciocínio.';
    if (cpNextBtn) cpNextBtn.textContent = fromAuto ? 'Continuar Reprodução' : 'Fechar Desafio';
    cpOptsEl.textContent = '';

    // Embaralha ordem de apresentação mantendo rastreamento exato da resposta correta
    const indexed = item.opts.map((txt, idx) => ({ txt, isRight: idx === item.ok }));
    const shift = (repl.idx + item.id.length) % indexed.length;
    const rotated = indexed.slice(shift).concat(indexed.slice(0, shift));

    let answered = false;
    rotated.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'repl-cp-opt';
      btn.textContent = opt.txt;
      btn.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        repl.cpTotal++;
        if (opt.isRight) {
          repl.cpHits++;
          btn.classList.add('is-correct');
          cpFbEl.textContent = item.why;
        } else {
          btn.classList.add('is-wrong');
          cpFbEl.textContent = `Revise: ${item.why}`;
          cpOptsEl.querySelectorAll('.repl-cp-opt').forEach((b, k) => {
            if (rotated[k].isRight) b.classList.add('is-correct');
          });
        }
        cpOptsEl.querySelectorAll('.repl-cp-opt').forEach((b) => { b.disabled = true; });
        if (cpScoreEl) cpScoreEl.textContent = `Acertos: ${repl.cpHits} / ${repl.cpTotal}`;
      });
      cpOptsEl.appendChild(btn);
    });
    if (cpScoreEl) cpScoreEl.textContent = `Acertos: ${repl.cpHits} / ${repl.cpTotal}`;
    cpCard.hidden = false;
  };

  const resetStage = () => {
    clearTimers();
    setPlayUI(false);
    repl.idx = 0;
    repl.animP = 0;
    repl.askedSteps.clear();
    repl.resumeAfterCp = false;
    if (cpCard) cpCard.hidden = true;
    applyOrganismMeta();
    renderReplicationScene(0);
    scrollForkToFocus();
    const o = getOrg();
    if (statusEl) {
      statusEl.textContent = `${o.label} — Iniciação pré-abertura (0/${repl.dna.length} pb): ${o.initDesc} na origem (ao iniciar a abertura, ${o.topoFull} alivia a torção positiva — Espaço / →).`;
    }
  };

  const advanceOne = () => {
    const n = repl.dna.length;
    const o = getOrg();
    const okLen = o.okazakiLen;
    if (repl.idx > n) {
      setPlayUI(false);
      return false;
    }

    repl.idx++;
    animateToTarget(repl.idx);
    scrollForkToFocus();

    const pos = repl.idx;
    const openCount = pos - 1;
    const isPrimaseStep = openCount > 0 && openCount % okLen === 0;
    const fragNum = Math.max(1, Math.ceil(openCount / okLen));
    let polStepMsg = '';
    if (pos >= 2 && pos <= n) {
      for (let bs = 0; bs < n; bs += okLen) {
        const fe = Math.min(n, bs + okLen);
        const ne = Math.min(n, fe + okLen);
        const t = openCount - fe;
        const bl = fe - bs;
        const matStep = ne + (ne - fe);
        if (fe < n && openCount === matStep) {
          polStepMsg = `${o.primerFix} substitui o primer 5' (U→DNA) na junção anterior`;
        } else if (fe < n && openCount === matStep + 1) {
          polStepMsg = `${o.ligase} (L) sela o nick fosfodiéster entre blocos de Okazaki`;
        } else if (t >= 1 && t <= bl - 1) {
          polStepMsg = `${o.polLag} alonga 5'→3' (base #${t + 1}/${bl} do Okazaki #${Math.floor(bs / okLen) + 1})`;
        }
      }
    }
    if (statusEl) {
      if (pos === 1) {
        statusEl.textContent = `Abertura (base 1/${n}): ${o.helFull} rompe pontes de H; as fitas parentais enrolam mais apertadamente antes de ${o.topoFull} aliviar a torção.`;
      } else if (pos > n) {
        statusEl.textContent = o.key === 'euk'
          ? `Segmento interno maturado (${n}/${n} pb): ${o.primerFixFull} + ${o.ligase} selaram os nicks (em extremidades lineares reais, a perda do último primer 5' é resolvida pela Telomerase) ✓`
          : `Replicação concluída (${n}/${n} pb): 2 duplas-hélices semiconservativas completas (1 fita molde + 1 fita nova cada) ✓`;
      } else if (isPrimaseStep) {
        statusEl.textContent = `Abertas ${openCount}/${n} pb: ${o.primase} deposita Primer RNA 5' (U) no bloco #${fragNum}${polStepMsg ? `; ${polStepMsg}` : '.'}`;
      } else if (polStepMsg) {
        statusEl.textContent = `Abertas ${openCount}/${n} pb: ${polStepMsg}; ${o.polLead} estende a Fita Líder e ${o.topo} alivia torção (+).`;
      } else {
        statusEl.textContent = `Abertas ${openCount}/${n} pb (${o.hel} no par ${pos}): ${o.topo} relaxa o superenrolamento à frente; ${o.polLead} avança na Líder e ${o.ssb} protege ssDNA.`;
      }
    }
    return repl.idx <= n;
  };

  const maybeAutoCheckpoint = () => {
    if (!cpToggle?.checked) return false;
    const o = getOrg();
    const openCount = repl.idx - 1;
    let kind = null;
    if (repl.idx === 1) kind = 'hel';
    else if (openCount === o.okazakiLen) kind = 'pol';
    else if (repl.idx === o.okazakiLen + 3) kind = 'topo';
    else if (openCount === o.okazakiLen * 2) kind = 'fix';
    if (!kind || repl.askedSteps.has(kind)) return false;
    repl.askedSteps.add(kind);
    openCheckpoint(kind, true);
    return true;
  };

  const tickPlay = () => {
    if (!repl.playing) return;
    const more = advanceOne();
    if (!more) {
      setPlayUI(false);
      return;
    }
    if (maybeAutoCheckpoint()) return;
    const speed = Number(speedSel?.value || 420);
    repl.timers.push(setTimeout(tickPlay, speed));
  };

  const switchOrganism = (orgKey) => {
    if (repl.org === orgKey) return;
    repl.org = orgKey;
    resetStage();
  };

  prokBtn?.addEventListener('click', () => switchOrganism('prok'));
  eukBtn?.addEventListener('click', () => switchOrganism('euk'));
  dialog.querySelectorAll('.repl-leg-pill[data-focus]').forEach((pill) => {
    pill.addEventListener('click', () => {
      const note = getOrg().focusNotes?.[pill.dataset.focus];
      if (note && statusEl) statusEl.textContent = note;
    });
  });
  forkTrack?.addEventListener('click', (e) => {
    const hit = e.target.closest?.('.repl-svg-enz-hit[data-enz]');
    const note = hit && getOrg().focusNotes?.[hit.dataset.enz];
    if (note && statusEl) statusEl.textContent = note;
  });
  challengeBtn?.addEventListener('click', () => {
    const wasResume = repl.resumeAfterCp || repl.playing;
    clearTimers();
    setPlayUI(false);
    const o = getOrg();
    const openCount = Math.max(0, repl.idx - 1);
    const kind = repl.idx === 0 || repl.idx === 1
      ? 'hel'
      : (openCount >= o.okazakiLen * 2 ? 'fix' : (openCount >= o.okazakiLen ? 'pol' : 'topo'));
    const chosen = cpCard && !cpCard.hidden ? repl.manualIdx++ : kind;
    openCheckpoint(chosen, false);
    if (wasResume) repl.resumeAfterCp = true;
  });
  cpNextBtn?.addEventListener('click', hideCheckpoint);

  const openModal = () => {
    const dna = getDna();
    repl.dna = dna;
    repl.comp = dna.split('').map(b => COMP_DNA[b] || b).join('');
    const hasDna = dna.length > 0;
    if (emptyBox) emptyBox.hidden = hasDna;
    if (stage) stage.hidden = !hasDna;
    if (hasDna) resetStage();
    if (!dialog.open) dialog.showModal();
  };

  openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimers(); setPlayUI(false); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimers(); setPlayUI(false); });

  demoBtn?.addEventListener('click', () => {
    onLoadDemo?.();
    setTimeout(openModal, 120);
  });

  playBtn?.addEventListener('click', () => {
    if (repl.playing) {
      clearTimers();
      setPlayUI(false);
      return;
    }
    if (repl.idx > repl.dna.length) resetStage();
    setPlayUI(true);
    tickPlay();
  });

  stepBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    if (repl.idx > repl.dna.length) resetStage();
    else advanceOne();
  });

  resetBtn?.addEventListener('click', resetStage);

  dialog.addEventListener('keydown', (e) => {
    if (e.target.closest('button, select, input, a, summary')) return;
    if (e.key === ' ') {
      e.preventDefault();
      playBtn?.click();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepBtn?.click();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      resetBtn?.click();
    }
  });
}
