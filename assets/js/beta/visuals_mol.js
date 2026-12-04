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
    if (siteA) siteA.textContent = `A · ${st.codon}`;
    if (siteP) siteP.textContent = ribo.prevAa ? `P · ${ribo.prevAa.abbr}` : 'P · Livre';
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
      trnaBox.animate?.([
        { opacity: 0.25, transform: 'translate(32px, -18px) rotate(8deg)' },
        { opacity: 1, transform: 'translate(0, 0) rotate(0deg)' }
      ], { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }

    if (statusEl) {
      statusEl.textContent = st.kind === 'stop'
        ? `Códon de parada ${st.codon} no Sítio A: fator de liberação (eRF1) encerra a síntese.`
        : `tRNA (${anti}) pareia com ${st.codon} no Sítio A e transfere ${st.aa.name} (${st.aa.abbr}).`;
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
    if (e.target.tagName === 'SELECT') return;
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
      kicker: 'DNA Girase (Topo II) · DnaB Helicase · SSB · DnaG Primase · Pol III & I · DNA Ligase',
      hel: 'DnaB',
      helFull: 'Helicase DnaB',
      helLeg: 'Helicase DnaB',
      topo: 'GIR',
      topoFull: 'DNA Girase (Topo II)',
      topoLeg: 'DNA Girase (Topo II)',
      ssb: 'SSB',
      ssbFull: 'Proteína SSB (Single-Strand Binding)',
      ssbLeg: 'SSB (ssDNA)',
      primase: 'DnaG',
      primaseLeg: 'Primer RNA (DnaG)',
      polLead: 'Pol III ▶',
      polLeadLeg: 'Fita Líder (Pol III ▶)',
      polLag: '◀ Pol III',
      polLagLeg: 'Okazaki (◀ Pol III)',
      primerFix: 'Pol I',
      primerFixFull: 'DNA Pol I (exonuclease 5\'→3\' + polimerase)',
      ligase: 'Ligase',
      ligLeg: 'Pol I + Ligase',
      subLag: 'Okazaki (4 nt) · DnaG · Pol I/III',
      subFork: 'DnaB · Girase · SSB',
      subLead: 'Pol III Contínua'
    },
    euk: {
      key: 'euk',
      label: 'Eucarioto (Humana)',
      okazakiLen: 3,
      kicker: 'Topoisomerase I/II · Helicase CMG · RPA · Pol α-Primase · Pol ε & δ · FEN1 · Ligase I',
      hel: 'CMG',
      helFull: 'Helicase CMG (Cdc45-MCM-GINS)',
      helLeg: 'Helicase CMG',
      topo: 'TOPO',
      topoFull: 'Topoisomerase I/II',
      topoLeg: 'Topoisomerase I/II',
      ssb: 'RPA',
      ssbFull: 'Complexo RPA (Replication Protein A)',
      ssbLeg: 'RPA (ssDNA)',
      primase: 'Pol α',
      primaseLeg: 'Primer RNA (Pol α)',
      polLead: 'Pol ε ▶',
      polLeadLeg: 'Fita Líder (Pol ε ▶)',
      polLag: '◀ Pol δ',
      polLagLeg: 'Okazaki (◀ Pol δ)',
      primerFix: 'FEN1',
      primerFixFull: 'RNase H1 / FEN1 (remoção de primer RNA)',
      ligase: 'Ligase I',
      ligLeg: 'FEN1 + Ligase I',
      subLag: 'Okazaki (3 nt) · Pol α · Pol δ/FEN1',
      subFork: 'CMG · Topo I/II · RPA',
      subLead: 'Pol ε Contínua'
    }
  };

  const repl = {
    dna: '', comp: '', idx: 0, playing: false, timers: [], cols: [],
    originDock: null, parentalSvg: null, org: 'prok',
    cpHits: 0, cpTotal: 0, askedSteps: new Set(), resumeAfterCp: false, manualIdx: 0
  };
  const getOrg = () => ORG_MODELS[repl.org] || ORG_MODELS.prok;

  const applyOrganismMeta = () => {
    const o = getOrg();
    if (prokBtn) prokBtn.classList.toggle('active', o.key === 'prok');
    if (eukBtn) eukBtn.classList.toggle('active', o.key === 'euk');
    if (kickerEl) kickerEl.textContent = o.kicker;
    if (legHelEl) legHelEl.textContent = o.helLeg;
    if (legTopoEl) legTopoEl.textContent = o.topoLeg;
    if (legSsbEl) legSsbEl.textContent = o.ssbLeg;
    if (legLeadEl) legLeadEl.textContent = o.polLeadLeg;
    if (legPrimerEl) legPrimerEl.textContent = o.primaseLeg;
    if (legLagEl) legLagEl.textContent = o.polLagLeg;
    if (legLigEl) legLigEl.textContent = o.ligLeg;
    if (subLagEl) subLagEl.textContent = o.subLag;
    if (subForkEl) subForkEl.textContent = o.subFork;
    if (subLeadEl) subLeadEl.textContent = o.subLead;
  };

  const clearTimers = () => {
    repl.timers.forEach(clearTimeout);
    repl.timers = [];
  };

  const setPlayUI = (playing) => {
    repl.playing = playing;
    if (!playBtn) return;
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar'
      : '<i class="fas fa-play" aria-hidden="true"></i> Reproduzir';
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const makeMiniSvg = (w, h, cls, innerMarkup, titleTxt = '') => {
    const s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', `0 0 ${w} ${h}`);
    s.setAttribute('class', cls);
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = innerMarkup;
    if (titleTxt) {
      const t = document.createElementNS(SVG_NS, 'title');
      t.textContent = titleTxt;
      s.appendChild(t);
    }
    return s;
  };

  const makeHbondDots = (count, extraCls = '') => {
    const wrap = document.createElement('div');
    wrap.className = `hbond-dots ${extraCls}`.trim();
    for (let d = 0; d < count; d++) {
      wrap.appendChild(document.createElement('span'));
    }
    return wrap;
  };

  const makeShape = (base, posCls, extraCls = '') => {
    const el = document.createElement('div');
    if (base) {
      el.className = `nt-shape ${posCls} nt-${base} bg-${base} ${extraCls}`.trim();
      el.textContent = base;
    } else {
      el.className = `nt-shape ${posCls} repl-nt-wait ${extraCls}`.trim();
      el.textContent = '·';
    }
    return el;
  };

  const buildSmoothSplinePath = (pts) => {
    if (!pts.length) return '';
    let d = `M ${pts[0].x - 13} ${pts[0].y} L ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = (b.x - a.x) * 0.48;
      d += ` C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${last.x + 13} ${last.y}`;
    return d;
  };

  const renderParentalSpline = (n, openCount, forkIdx, topoIdx, pos) => {
    const svg = repl.parentalSvg;
    if (!svg || n <= 0) return;
    const dockOffset = pos === 0 ? 38 : 0;
    const pitch = 34; // col 30px + gap 4px
    const startX = 18 + dockOffset + 15;
    const totalW = startX + (n - 1) * pitch + 32;
    svg.setAttribute('width', String(totalW));
    svg.setAttribute('viewBox', `0 0 ${totalW} 302`);

    const topPts = [];
    const botPts = [];
    for (let i = 0; i < n; i++) {
      const x = startX + i * pitch;
      const isOpen = i < openCount;
      const isFork = i === forkIdx;
      topPts.push({ x, y: isOpen ? 27 : (isFork ? 70 : 108) });
      botPts.push({ x, y: isOpen ? 275 : (isFork ? 232 : 194) });
    }

    const dTop = buildSmoothSplinePath(topPts);
    const dBot = buildSmoothSplinePath(botPts);
    const dotsMarkup = [];
    for (let i = 0; i < n - 1; i++) {
      const mx = (topPts[i].x + topPts[i + 1].x) / 2;
      const myTop = (topPts[i].y + topPts[i + 1].y) / 2;
      const myBot = (botPts[i].y + botPts[i + 1].y) / 2;
      dotsMarkup.push(
        `<circle cx="${mx}" cy="${myTop}" r="3.4" fill="var(--surface)" stroke="var(--muted)" stroke-width="1.8"/>`,
        `<circle cx="${mx}" cy="${myBot}" r="3.4" fill="var(--surface)" stroke="var(--muted)" stroke-width="1.8"/>`
      );
    }

    // Ondas de superenrolamento positivo entre a Helicase e a Topoisomerase (aliviadas apos a Topo)
    let coilMarkup = '';
    const coilStart = forkIdx >= 0 ? forkIdx + 1 : 0;
    if (topoIdx > coilStart && topoIdx < n) {
      const xA = topPts[coilStart].x - 10;
      const xB = topPts[topoIdx].x - 4;
      const segs = 10;
      let dW1 = '';
      let dW2 = '';
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const wx = xA + (xB - xA) * t;
        const amp = 14 * Math.sin(t * Math.PI);
        const phase = Math.sin(t * Math.PI * 3.5);
        const y1 = 151 - phase * amp;
        const y2 = 151 + phase * amp;
        dW1 += (s === 0 ? `M ${wx.toFixed(1)} ${y1.toFixed(1)}` : ` L ${wx.toFixed(1)} ${y1.toFixed(1)}`);
        dW2 += (s === 0 ? `M ${wx.toFixed(1)} ${y2.toFixed(1)}` : ` L ${wx.toFixed(1)} ${y2.toFixed(1)}`);
      }
      coilMarkup =
        `<path d="${dW1}" fill="none" stroke="#ea580c" stroke-width="1.7" stroke-dasharray="3 2" opacity="0.65"/>` +
        `<path d="${dW2}" fill="none" stroke="#ea580c" stroke-width="1.7" stroke-dasharray="3 2" opacity="0.45"/>`;
    }

    svg.innerHTML =
      coilMarkup +
      `<path d="${dTop}" fill="none" stroke="var(--muted)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>` +
      `<path d="${dBot}" fill="none" stroke="var(--muted)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>` +
      dotsMarkup.join('');
  };

  // DOM persistente: cria os nós 1 única vez preservando geometria Purina/Pirimidina, Fosfodiéster contínuo e Pontes H centradas
  const buildForkDom = () => {
    if (!forkTrack) return;
    forkTrack.textContent = '';
    repl.cols = [];
    const n = repl.dna.length;
    const o = getOrg();
    const okLen = o.okazakiLen;

    // SVG contínuo das fitas parentais (sem desconexão na curva em Y da forquilha)
    const parentalSvg = document.createElementNS(SVG_NS, 'svg');
    parentalSvg.id = 'repl-parental-svg';
    parentalSvg.setAttribute('class', 'repl-parental-svg');
    parentalSvg.setAttribute('height', '302');
    parentalSvg.setAttribute('aria-hidden', 'true');
    forkTrack.appendChild(parentalSvg);
    repl.parentalSvg = parentalSvg;

    // Ancoragem da Helicase antes da 1ª base (Ori) para iniciar sem base pré-aberta no passo 0
    const originDock = document.createElement('div');
    originDock.className = 'repl-origin-dock is-active-hel';
    originDock.appendChild(makeMiniSvg(28, 22, 'repl-enz-svg is-helicase-svg',
      `<polygon points="2,11 8,2 20,2 26,11 20,20 8,20" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.8"/><text x="14" y="13.5" text-anchor="middle" font-size="6.4" font-weight="700" fill="var(--danger)">${o.hel}</text>`,
      `${o.helFull} posicionada na origem de replicação antes de abrir o 1º par de bases`
    ));
    forkTrack.appendChild(originDock);
    repl.originDock = originDock;

    for (let i = 0; i < n; i++) {
      const topBase = repl.comp[i]; // Molde Sup. 5'->3'
      const botBase = repl.dna[i];  // Molde Inf. 3'->5'
      const hbCount = (botBase === 'A' || botBase === 'T') ? 2 : 3;
      const isOkazakiStart = i > 0 && i % okLen === 0;

      const col = document.createElement('div');
      col.className = 'repl-col';

      // 1. Molde Parental Superior (5'->3', backbone desenhado pelo SVG contínuo)
      const tplTop = document.createElement('div');
      tplTop.className = 'repl-tpl-top';
      tplTop.appendChild(makeShape(topBase, 'nt-top', 'is-parental'));

      // 2. Canal Filha Superior (Pontes H centradas + Nova Fita Tardia Okazaki 3'<-5' + trilho + Ligase)
      const lagWrap = document.createElement('div');
      lagWrap.className = 'repl-daughter-lag';
      const lagHb = makeHbondDots(hbCount, 'repl-hb-lag');
      const lagEl = makeShape('', 'nt-bottom', 'repl-daughter-nt');
      const railLag = document.createElement('div');
      railLag.className = 'repl-backbone is-lagging';
      railLag.innerHTML = '<span class="repl-p-dot"></span><span class="repl-pol-badge" aria-hidden="true"></span>';
      let ligBridge = null;
      if (isOkazakiStart) {
        ligBridge = makeMiniSvg(22, 16, 'repl-ligase-svg',
          '<line x1="1" y1="8" x2="21" y2="8" stroke="var(--success)" stroke-width="3.2" stroke-linecap="round"/><circle cx="11" cy="8" r="5" fill="var(--success-soft)" stroke="var(--success)" stroke-width="1.8"/><text x="11" y="10.2" text-anchor="middle" font-size="6.2" font-weight="700" fill="var(--success)">L</text>',
          'DNA Ligase sela a ligação fosfodiéster entre fragmentos de Okazaki após ação da Pol I'
        );
        lagWrap.append(lagHb, lagEl, railLag, ligBridge);
      } else {
        lagWrap.append(lagHb, lagEl, railLag);
      }

      // 3. Zona Central da Forquilha (Pontes H parentais centradas / Helicase SVG / Topoisomerase SVG)
      const midZone = document.createElement('div');
      midZone.className = 'repl-fork-mid';

      // 4. Canal Filha Inferior (Trilho fosfodiéster contínuo Fita Líder 5'->3' + Nova Líder + Pontes H centradas)
      const leadWrap = document.createElement('div');
      leadWrap.className = 'repl-daughter-lead';
      const railLead = document.createElement('div');
      railLead.className = 'repl-backbone is-leading';
      railLead.innerHTML = '<span class="repl-p-dot"></span><span class="repl-pol-badge" aria-hidden="true"></span>';
      const leadEl = makeShape('', 'nt-top', 'repl-daughter-nt');
      const leadHb = makeHbondDots(hbCount, 'repl-hb-lead');
      leadWrap.append(railLead, leadEl, leadHb);

      // 5. Molde Parental Inferior (3'->5', backbone desenhado pelo SVG contínuo)
      const tplBot = document.createElement('div');
      tplBot.className = 'repl-tpl-bot';
      tplBot.appendChild(makeShape(botBase, 'nt-bottom', 'is-parental'));

      col.append(tplTop, lagWrap, midZone, leadWrap, tplBot);
      forkTrack.appendChild(col);
      repl.cols.push({
        col, lagWrap, lagEl, railLag, ligBridge, midZone, leadWrap, leadEl, railLead,
        topBase, botBase, hbCount, i
      });
    }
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

  const updateForkView = () => {
    if (!forkTrack) return;
    const n = repl.dna.length;
    const pos = repl.idx;
    const o = getOrg();
    const okLen = o.okazakiLen;
    const openCount = pos === 0 ? 0 : (pos - 1);
    const forkIdx = (pos >= 1 && pos <= n) ? (pos - 1) : -1;
    const topoIdx = forkIdx >= 0 ? (forkIdx + 3 < n ? forkIdx + 3 : (forkIdx + 2 < n ? forkIdx + 2 : -1)) : (pos === 0 && n > 3 ? 3 : -1);

    trackFrame?.classList.toggle('is-pre-fork', pos === 0);
    trackFrame?.classList.toggle('is-pre-synth', pos <= 1);
    trackFrame?.classList.toggle('is-right-closed', pos <= n);
    repl.originDock?.classList.toggle('is-active-hel', pos === 0);
    renderParentalSpline(n, openCount, forkIdx, topoIdx, pos);

    repl.cols.forEach(({ col, lagWrap, lagEl, railLag, midZone, leadEl, railLead, topBase, botBase, hbCount, i }) => {
      const isOpen = i < openCount;
      const isFork = i === forkIdx;
      const isTopo = i === topoIdx && !isFork && !isOpen;
      const isSupercoil = topoIdx >= 0 && i > forkIdx && i < topoIdx && !isOpen;
      const fragStart = Math.floor(i / okLen) * okLen;
      const fragEnd = Math.min(n, fragStart + okLen);
      const nextFragEnd = Math.min(n, fragEnd + okLen);
      const lagReady = isOpen && openCount >= fragEnd;
      const isPrimerReplaced = lagReady && ((fragEnd < n && openCount >= nextFragEnd) || pos > n);
      const isPol1Active = lagReady && i === fragEnd - 1 && (openCount === nextFragEnd || (fragEnd === n && pos > n));
      const isPrimer = lagReady && i === fragEnd - 1 && !isPrimerReplaced;
      const isPrimaseActive = isPrimer && openCount === fragEnd;
      const isLagPolTip = lagReady && i === fragStart && openCount === fragEnd;
      const prevFragReady = i > 0 && i % okLen === 0 && openCount >= fragEnd;
      const justLigated = prevFragReady && openCount === fragEnd;
      const isLagNickLeft = i > 0 && i % okLen === 0 && lagReady && !prevFragReady;
      const isLeadPolTip = isOpen && pos <= n && i === openCount - 1;
      const retroStep = lagReady ? (fragEnd - 1 - i) : 0;

      col.classList.toggle('is-open', isOpen);
      col.classList.toggle('is-fork', isFork);
      col.classList.toggle('is-topo', isTopo);
      col.classList.toggle('is-supercoil', isSupercoil);
      col.classList.toggle('is-lag-ready', lagReady);
      col.classList.toggle('is-lag-waiting', isOpen && !lagReady);
      col.classList.toggle('is-lag-nick-left', isLagNickLeft);
      col.classList.toggle('is-primer', isPrimer);
      col.classList.toggle('is-ligated', prevFragReady);
      col.classList.toggle('is-just-ligated', justLigated);
      col.classList.toggle('is-pol3-tip', isLeadPolTip);

      // Fita Líder Contínua (Pol III ▶ / Pol ε ▶)
      const leadBase = COMP_DNA[botBase] || topBase;
      if (isOpen) {
        leadEl.className = `nt-shape nt-top nt-${leadBase} bg-${leadBase} repl-daughter-nt`;
        leadEl.textContent = leadBase;
        const badgeLead = railLead.querySelector('.repl-pol-badge');
        if (badgeLead) {
          badgeLead.textContent = isLeadPolTip ? o.polLead : (i === 0 ? "5'→" : (pos > n && i === n - 1 ? "→3'" : ''));
          badgeLead.className = `repl-pol-badge${isLeadPolTip ? ' is-enzyme-pill is-lead-enz' : ''}`;
        }
      } else {
        leadEl.className = 'nt-shape nt-top repl-nt-wait repl-daughter-nt';
        leadEl.textContent = '';
        const badgeLead = railLead.querySelector('.repl-pol-badge');
        if (badgeLead) {
          badgeLead.textContent = '';
          badgeLead.className = 'repl-pol-badge';
        }
      }

      // Fita Tardia Descontínua (SSB/RPA -> Primase/Pol α -> Pol III/δ ◀ -> Pol I/FEN1 + Ligase)
      const dnaLagBase = COMP_DNA[topBase] || botBase;
      const showBase = isPrimer && dnaLagBase === 'T' ? 'U' : dnaLagBase;
      lagWrap.style.transitionDelay = lagReady ? `${retroStep * 55}ms` : '0ms';
      const badgeLag = railLag.querySelector('.repl-pol-badge');

      if (lagReady) {
        lagEl.className = `nt-shape nt-bottom nt-${showBase} bg-${isPrimer ? 'U' : showBase} repl-daughter-nt${isPrimer ? ' is-primer-nt' : (isPol1Active ? ' is-pol1-repaired' : '')}`;
        lagEl.textContent = showBase;
        lagEl.title = isPrimer
          ? `Primer RNA (${showBase}) inserido por ${o.primase} na ponta 5' do fragmento`
          : (isPol1Active
            ? `${o.primerFixFull} substituiu o primer RNA por DNA (${showBase}) para a ${o.ligase} selar o nick`
            : `Fragmento de Okazaki (◀ 5'→3', ${o.label}) · DNA ${showBase}`);
        if (badgeLag) {
          if (isPol1Active) {
            badgeLag.textContent = o.primerFix;
            badgeLag.className = 'repl-pol-badge is-enzyme-pill is-pol1-enz';
          } else if (isPrimaseActive) {
            badgeLag.textContent = o.primase;
            badgeLag.className = 'repl-pol-badge is-enzyme-pill is-primer-enz';
          } else if (isPrimer) {
            badgeLag.textContent = "5' RNA";
            badgeLag.className = 'repl-pol-badge is-primer-lbl';
          } else if (isLagPolTip) {
            badgeLag.textContent = o.polLag;
            badgeLag.className = `repl-pol-badge is-enzyme-pill is-lag-enz${i > 0 ? ' is-shifted-right' : ''}`;
          } else if (i === fragStart && i === 0) {
            badgeLag.textContent = "3'←";
            badgeLag.className = 'repl-pol-badge';
          } else {
            badgeLag.textContent = '';
            badgeLag.className = 'repl-pol-badge';
          }
        }
      } else {
        lagEl.className = `nt-shape nt-bottom ${isOpen ? 'is-ssb-nt' : 'repl-nt-wait'} repl-daughter-nt`;
        lagEl.textContent = isOpen ? o.ssb : '';
        lagEl.title = isOpen ? `${o.ssbFull} estabilizando ssDNA parental antes da ${o.primase}` : '';
        if (badgeLag) {
          badgeLag.textContent = '';
          badgeLag.className = 'repl-pol-badge';
        }
      }

      // Zona Central: Pontes de H centradas | Helicase SVG | Topoisomerase à frente
      midZone.textContent = '';
      if (isFork) {
        midZone.appendChild(makeMiniSvg(28, 22, 'repl-enz-svg is-helicase-svg',
          `<polygon points="2,11 8,2 20,2 26,11 20,20 8,20" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.8"/><text x="14" y="13.5" text-anchor="middle" font-size="6.4" font-weight="700" fill="var(--danger)">${o.hel}</text>`,
          `${o.helFull} rompendo ${hbCount} pontes de hidrogênio`
        ));
      } else if (isTopo) {
        midZone.appendChild(makeMiniSvg(28, 18, 'repl-enz-svg is-topo-svg',
          `<rect x="1" y="2" width="26" height="14" rx="7" fill="var(--surface)" stroke="var(--base-a)" stroke-width="1.6" stroke-dasharray="4 2"/><text x="14" y="11" text-anchor="middle" font-size="6" font-weight="700" fill="var(--base-a)">${o.topo}</text>`,
          `${o.topoFull} alivia o superenrolamento positivo à frente da forquilha`
        ));
      } else if (!isOpen) {
        midZone.appendChild(makeHbondDots(hbCount));
      } else {
        const yDir = document.createElement('span');
        yDir.className = 'repl-y-dir mono';
        yDir.textContent = i === openCount - 1 ? 'Y→' : '';
        midZone.appendChild(yDir);
      }
    });

    // Atualiza HUD fixo sem variar altura
    const fragNum = openCount === 0 ? 0 : Math.ceil(openCount / okLen);
    const totalFrags = Math.ceil(n / okLen);
    const closedBlock = openCount > 0 && (openCount % okLen === 0 || pos > n);
    if (hudPosEl) hudPosEl.textContent = `Abertas: ${openCount} / ${n} pb`;
    if (hudFragEl) {
      if (pos === 0) hudFragEl.textContent = `Okazaki (${okLen} nt): 0/${totalFrags} blocos`;
      else if (pos === 1) hudFragEl.textContent = `Okazaki (${okLen} nt): 0/${totalFrags} (iniciando clivagem)`;
      else if (pos > n) hudFragEl.textContent = `Okazaki: ${totalFrags}/${totalFrags} maduros (100% DNA)`;
      else if (closedBlock) hudFragEl.textContent = `Okazaki #${fragNum}/${totalFrags}: ${o.primase} + ${o.polLag}${fragNum > 1 ? ` · ${o.primerFix} + ${o.ligase}` : ''}`;
      else hudFragEl.textContent = `Okazaki #${fragNum}/${totalFrags}: ${o.ssb} protege ssDNA…`;
    }
    if (hudEnzEl) {
      if (pos === 0) hudEnzEl.textContent = `${o.label}: ${o.topo} + ${o.hel} na origem`;
      else if (pos === 1) hudEnzEl.textContent = `Enzimas: ${o.hel} abrindo 1º par · ${o.topo} alivia torção+`;
      else if (pos > n) hudEnzEl.textContent = `Enzimas: ${o.primerFix} + ${o.ligase} concluíram ✓`;
      else if (closedBlock) hudEnzEl.textContent = fragNum > 1 ? `Enzimas: ${o.primase} · ${o.polLag} · ${o.primerFix} · ${o.ligase}` : `Enzimas: ${o.primase} · ${o.polLag} · ${o.polLead}`;
      else hudEnzEl.textContent = `Enzimas: ${o.topo} · ${o.hel} · ${o.ssb} · ${o.polLead}`;
    }

    const activeCol = forkTrack.querySelector('.repl-col.is-fork');
    if (pos === 0) repl.originDock?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
    else activeCol?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const resetStage = () => {
    clearTimers();
    setPlayUI(false);
    repl.idx = 0;
    repl.askedSteps.clear();
    repl.resumeAfterCp = false;
    if (cpCard) cpCard.hidden = true;
    applyOrganismMeta();
    buildForkDom();
    updateForkView();
    const o = getOrg();
    if (statusEl) {
      statusEl.textContent = `${o.label} — Iniciação (0/${repl.dna.length} pb): Dupla-hélice intacta; ${o.hel} ancora na origem e ${o.topoFull} previne superenrolamento positivo (Espaço / →).`;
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
    updateForkView();

    const pos = repl.idx;
    const openCount = pos - 1;
    const isClosed = openCount > 0 && openCount % okLen === 0;
    const fragNum = Math.max(1, Math.ceil(openCount / okLen));
    if (statusEl) {
      if (pos === 1) {
        statusEl.textContent = `Início da abertura (base 1/${n}): ${o.hel} rompe as primeiras pontes de H enquanto ${o.topoFull} alivia o superenrolamento positivo à frente.`;
      } else if (pos > n) {
        statusEl.textContent = `Maturação final (${n}/${n} pb): ${o.primerFixFull} substituiu o último primer RNA e ${o.ligase} selou todos os nicks — 2 duplas-hélices 100% DNA ✓`;
      } else if (isClosed) {
        statusEl.textContent = fragNum > 1
          ? `Abertas ${openCount}/${n} pb: ${o.primase} + ${o.polLag} fecham Okazaki #${fragNum}; ${o.primerFix} troca o primer anterior por DNA e ${o.ligase} (L) sela o fosfodiéster.`
          : `Abertas ${openCount}/${n} pb: ${o.primase} insere Primer RNA 5' (U) e ${o.polLag} sintetiza Okazaki #1 no sentido 5'→3'.`;
      } else {
        statusEl.textContent = `Abertas ${openCount}/${n} pb (${o.hel} no par ${pos}): ${o.topo} alivia torção+ à frente; ${o.polLead} avança na Líder e ${o.ssb} estabiliza ssDNA superior.`;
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
  challengeBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    const o = getOrg();
    const openCount = Math.max(0, repl.idx - 1);
    const kind = repl.idx === 0 || repl.idx === 1
      ? 'hel'
      : (openCount >= o.okazakiLen * 2 ? 'fix' : (openCount >= o.okazakiLen ? 'pol' : 'topo'));
    const chosen = cpCard && !cpCard.hidden ? repl.manualIdx++ : kind;
    openCheckpoint(chosen, false);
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
    if (e.target.tagName === 'SELECT') return;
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
