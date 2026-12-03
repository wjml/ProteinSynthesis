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

  const repl = { dna: '', comp: '', idx: 0, playing: false, timers: [], cols: [] };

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

  // DOM persistente: cria os nós 1 única vez preservando geometria Purina/Pirimidina e Pontes H da Bancada
  const buildForkDom = () => {
    if (!forkTrack) return;
    forkTrack.textContent = '';
    repl.cols = [];
    const n = repl.dna.length;
    const okSize = 3;

    for (let i = 0; i < n; i++) {
      const topBase = repl.comp[i]; // Molde Superior 5'->3'
      const botBase = repl.dna[i];  // Molde Inferior 3'->5'
      const hbStr = (botBase === 'A' || botBase === 'T') ? '..' : '...';
      const isOkazakiBoundary = i > 0 && i % okSize === 0;
      const isFragEnd = (i % okSize === okSize - 1) || (i === n - 1);

      const col = document.createElement('div');
      col.className = `repl-col${isOkazakiBoundary ? ' is-okazaki-gap' : ''}`;

      // 1. Molde Parental Superior (5'->3', pontas viradas p/ baixo)
      const tplTop = document.createElement('div');
      tplTop.className = 'repl-tpl-top';
      tplTop.appendChild(makeShape(topBase, 'nt-top', 'is-parental'));

      // 2. Canal Filha Superior (Pontes H + Nova Fita Tardia Okazaki 3'<-5')
      const lagWrap = document.createElement('div');
      lagWrap.className = 'repl-daughter-lag';
      const lagHb = document.createElement('span');
      lagHb.className = 'hbond repl-hb-lag';
      lagHb.textContent = hbStr;
      const lagEl = makeShape('', 'nt-bottom', 'repl-daughter-nt');
      lagWrap.append(lagHb, lagEl);

      // 3. Zona Central da Forquilha (Pontes H parentais <-> Helicase <-> Canal aberto)
      const helicase = document.createElement('div');
      helicase.className = 'repl-fork-mid hbond';

      // 4. Canal Filha Inferior (Nova Fita Líder 5'->3' + Pontes H)
      const leadWrap = document.createElement('div');
      leadWrap.className = 'repl-daughter-lead';
      const leadEl = makeShape('', 'nt-top', 'repl-daughter-nt');
      const leadHb = document.createElement('span');
      leadHb.className = 'hbond repl-hb-lead';
      leadHb.textContent = hbStr;
      leadWrap.append(leadEl, leadHb);

      // 5. Molde Parental Inferior (3'->5', pontas viradas p/ cima)
      const tplBot = document.createElement('div');
      tplBot.className = 'repl-tpl-bot';
      tplBot.appendChild(makeShape(botBase, 'nt-bottom', 'is-parental'));

      col.append(tplTop, lagWrap, helicase, leadWrap, tplBot);
      forkTrack.appendChild(col);
      repl.cols.push({
        col, lagWrap, lagHb, lagEl, helicase, leadWrap, leadEl,
        topBase, botBase, hbStr, i, isFragEnd
      });
    }
  };

  const updateForkView = () => {
    if (!forkTrack) return;
    const n = repl.dna.length;
    const okSize = 3;

    repl.cols.forEach(({ col, lagWrap, lagEl, helicase, leadEl, topBase, botBase, hbStr, i }) => {
      const isOpen = i < repl.idx;
      const isFork = i === repl.idx;
      const fragEnd = Math.min(n, Math.floor(i / okSize) * okSize + okSize);
      const lagReady = isOpen && repl.idx >= fragEnd;
      const isPrimer = lagReady && i === fragEnd - 1;
      const prevFragReady = i > 0 && i % okSize === 0 && repl.idx >= fragEnd;
      const isPol3Tip = isOpen && i === repl.idx - 1;
      const retroStep = lagReady ? (fragEnd - 1 - i) : 0;

      col.classList.toggle('is-open', isOpen);
      col.classList.toggle('is-fork', isFork);
      col.classList.toggle('is-lag-ready', lagReady);
      col.classList.toggle('is-lag-waiting', isOpen && !lagReady);
      col.classList.toggle('is-primer', isPrimer);
      col.classList.toggle('is-ligated', prevFragReady);
      col.classList.toggle('is-pol3-tip', isPol3Tip);

      // Fita Líder (5'->3' contínua atrás da Helicase)
      const leadBase = COMP_DNA[botBase] || topBase;
      if (isOpen) {
        leadEl.className = `nt-shape nt-top nt-${leadBase} bg-${leadBase} repl-daughter-nt`;
        leadEl.textContent = leadBase;
      } else {
        leadEl.className = 'nt-shape nt-top repl-nt-wait repl-daughter-nt';
        leadEl.textContent = '·';
      }

      // Fita Tardia (Okazaki: 5'->3' retrógrado após exposição do bloco de 3 nt)
      const lagBase = COMP_DNA[topBase] || botBase;
      lagWrap.style.transitionDelay = lagReady ? `${retroStep * 70}ms` : '0ms';
      if (lagReady) {
        lagEl.className = `nt-shape nt-bottom nt-${lagBase} bg-${lagBase} repl-daughter-nt${isPrimer ? ' is-primer-nt' : ''}`;
        lagEl.textContent = lagBase;
        lagEl.title = isPrimer ? `Primer RNA (Primase · 5' do fragmento de Okazaki)` : `Fita Tardia (${lagBase})`;
      } else {
        lagEl.className = 'nt-shape nt-bottom repl-nt-wait repl-daughter-nt';
        lagEl.textContent = isOpen ? '·' : '';
        lagEl.title = isOpen ? 'ssDNA exposto aguardando conclusão do bloco de Okazaki' : '';
      }

      if (isFork) {
        helicase.className = 'repl-fork-mid is-helicase-node';
        helicase.textContent = '◇';
        helicase.title = `Helicase rompendo ${hbStr.length} pontes de H (${botBase}↔${topBase})`;
      } else if (!isOpen) {
        helicase.className = 'repl-fork-mid hbond';
        helicase.textContent = hbStr;
        helicase.title = `${hbStr.length} pontes de H (${botBase}↔${topBase})`;
      } else {
        helicase.className = 'repl-fork-mid hbond is-split';
        helicase.textContent = '';
        helicase.title = 'Fitas parentais separadas';
      }
    });

    // Atualiza HUD fixo sem mudar tamanho de janela
    const fragNum = repl.idx === 0 ? 0 : Math.ceil(repl.idx / okSize);
    const totalFrags = Math.ceil(n / okSize);
    const closedBlock = repl.idx > 0 && (repl.idx % okSize === 0 || repl.idx === n);
    if (hudPosEl) hudPosEl.textContent = `Forquilha: ${repl.idx} / ${n} pb`;
    if (hudFragEl) {
      hudFragEl.textContent = repl.idx === 0
        ? `Okazaki: 0/${totalFrags} blocos`
        : (closedBlock
          ? `Okazaki #${fragNum}/${totalFrags}: Completo ✓`
          : `Okazaki #${fragNum}/${totalFrags}: Expondo ssDNA…`);
    }
    if (hudEnzEl) {
      if (repl.idx === 0) hudEnzEl.textContent = 'Enzimas: Helicase posicionada';
      else if (repl.idx === n) hudEnzEl.textContent = 'Enzimas: DNA Ligase selou nicks';
      else if (closedBlock) hudEnzEl.textContent = 'Enzimas: Primase + Pol III ◀ + Ligase';
      else hudEnzEl.textContent = 'Enzimas: Helicase + Pol III → (Líder)';
    }

    const activeCol = forkTrack.querySelector('.repl-col.is-fork');
    activeCol?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const resetStage = () => {
    clearTimers();
    setPlayUI(false);
    repl.idx = 0;
    buildForkDom();
    updateForkView();
    if (statusEl) {
      statusEl.textContent = 'Dupla-hélice parental fechada (A=T 2 pontes · G≡C 3 pontes). Use Reproduzir ou Passo +1 (Espaço / →).';
    }
  };

  const advanceOne = () => {
    const n = repl.dna.length;
    if (repl.idx >= n) {
      setPlayUI(false);
      if (statusEl) statusEl.textContent = 'Replicação semiconservativa concluída: cada dupla-hélice filha conserva 1 molde parental + 1 fita nova.';
      return false;
    }

    repl.idx++;
    updateForkView();

    const pos = repl.idx;
    const isClosed = pos % 3 === 0 || pos === n;
    const fragNum = Math.ceil(pos / 3);
    if (statusEl) {
      if (pos === n) {
        statusEl.textContent = `Base ${pos}/${n}: Último fragmento de Okazaki (#${fragNum}) sintetizado ← e selado pela DNA Ligase.`;
      } else if (isClosed) {
        statusEl.textContent = `Base ${pos}/${n}: Primase inicia Primer 5', Pol III sintetiza Okazaki #${fragNum} (←) e DNA Ligase sela a junção.`;
      } else {
        statusEl.textContent = `Base ${pos}/${n}: Helicase rompe pontes H; Pol III estende Fita Líder (→) enquanto molde superior expõe ssDNA.`;
      }
    }
    return repl.idx < n;
  };

  const tickPlay = () => {
    if (!repl.playing) return;
    const more = advanceOne();
    if (!more) {
      setPlayUI(false);
      return;
    }
    const speed = Number(speedSel?.value || 420);
    repl.timers.push(setTimeout(tickPlay, speed));
  };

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
    if (repl.idx >= repl.dna.length) resetStage();
    setPlayUI(true);
    tickPlay();
  });

  stepBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    if (repl.idx >= repl.dna.length) resetStage();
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
