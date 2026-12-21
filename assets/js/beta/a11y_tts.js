/**
 * assets/js/beta/a11y_tts.js
 * Acessibilidade DUA: Normalização fonética pt-BR para Biologia Molecular + Controlador central TTS + WAI-ARIA Tablist.
 */

import { hydrateIcons } from './icons.js';
import { getLang, getTtsLang, isRtl } from './core/i18n.js';

export function normalizeScientificSpeech(raw = '') {
  const s = String(raw || '');
  if (getLang() !== 'pt-BR') {
    return s
      .replace(/5'\s*→\s*3'/g, '5 prime to 3 prime')
      .replace(/3'\s*→\s*5'/g, '3 prime to 5 prime')
      .replace(/m⁷G/gi, '7-methylguanosine')
      .replace(/ΔF508/gi, 'delta F 508')
      .replace(/Δ/g, 'delta ')
      .replace(/≥/g, ' >= ')
      .replace(/≤/g, ' <= ')
      .replace(/→/g, ' to ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return s
    .replace(/5'\s*→\s*3'/g, 'cinco linha para três linha')
    .replace(/3'\s*→\s*5'/g, 'três linha para cinco linha')
    .replace(/5'-/g, 'cinco linha ')
    .replace(/3'-/g, 'três linha ')
    .replace(/m⁷G/gi, 'sete metil guanosina')
    .replace(/ΔF508/gi, 'delta F quinhentos e oito')
    .replace(/Δ/g, 'delta ')
    .replace(/HbS/g, 'hemoglobina S')
    .replace(/HbA/g, 'hemoglobina A')
    .replace(/rRNA/g, 'R N A ribossômico')
    .replace(/mRNA|RNAm/g, 'R N A mensageiro')
    .replace(/tRNA|RNAt/g, 'R N A transportador')
    .replace(/ssDNA/g, 'DNA fita simples')
    .replace(/dsDNA/g, 'DNA dupla fita')
    .replace(/c\.(\d+)([ACGT])>([ACGT])/gi, 'variante codificante posição $1 de $2 para $3')
    .replace(/p\.([A-Z][a-z]{2})(\d+)([A-Z][a-z]{2}|\*)/g, 'proteína $1 $2 para $3')
    .replace(/χ²/g, 'qui quadrado')
    .replace(/Nₑ/g, 'tamanho efetivo N e')
    .replace(/≥/g, 'maior ou igual a ')
    .replace(/≤/g, 'menor ou igual a ')
    .replace(/×/g, ' vezes ')
    .replace(/→/g, ' para ')
    .replace(/\s+/g, ' ')
    .trim();
}

const activeResetHandlers = new Set();
let ttsRate = 1.0;
try {
  const savedRate = Number(typeof localStorage !== 'undefined' ? localStorage.getItem('proteinSynthesis.ttsRate') : NaN);
  if (Number.isFinite(savedRate) && savedRate >= 0.7 && savedRate <= 1.5) ttsRate = savedRate;
} catch { /* ignore */ }

export function getTtsRate() {
  return ttsRate;
}

export function setTtsRate(rate) {
  const num = Number(rate);
  ttsRate = Number.isFinite(num) ? Math.max(0.7, Math.min(1.5, Number(num.toFixed(2)))) : 1.0;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem('proteinSynthesis.ttsRate', String(ttsRate));
  } catch { /* ignore */ }
  return ttsRate;
}

export function cancelAllTts() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  activeResetHandlers.forEach((fn) => fn());
}

export function bindTtsButton(btn, getTextFn, defaultHtml = '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir') {
  if (!btn || btn.dataset.ttsBound === '1') return;
  btn.dataset.ttsBound = '1';
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    btn.hidden = true;
    return;
  }
  const resetBtn = () => {
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = defaultHtml;
    hydrateIcons(btn);
  };
  activeResetHandlers.add(resetBtn);

  btn.addEventListener('click', () => {
    const wasActive = btn.getAttribute('aria-pressed') === 'true';
    cancelAllTts();
    if (wasActive) return;

    const text = normalizeScientificSpeech(getTextFn?.() || '');
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = getTtsLang();
    u.rate = ttsRate;
    u.onend = resetBtn;
    u.onerror = resetBtn;
    btn.setAttribute('aria-pressed', 'true');
    btn.innerHTML = '<i class="fas fa-stop" aria-hidden="true"></i> Parar';
    hydrateIcons(btn);
    window.speechSynthesis.speak(u);
  });
}

export function bindAccessibleTablist(containerOrSelector, tabSelector = '[role="tab"], button') {
  const root = typeof containerOrSelector === 'string'
    ? document.querySelector(containerOrSelector)
    : containerOrSelector;
  if (!root || root.dataset.ariaTablistBound === '1') return;
  root.dataset.ariaTablistBound = '1';
  if (!root.getAttribute('role')) root.setAttribute('role', 'tablist');

  const resolvePanelId = (tab) => {
    if (tab.dataset.evalTab) return `eval-tab-${tab.dataset.evalTab}`;
    if (tab.dataset.resTab) return `research-sub-${tab.dataset.resTab}`;
    if (tab.dataset.regTab) return `reg-sub-${tab.dataset.regTab}`;
    if (tab.dataset.clinTab) return `clin-sub-${tab.dataset.clinTab}`;
    if (tab.dataset.mendelTab) return `mendel-sub-${tab.dataset.mendelTab}`;
    if (tab.dataset.lab) return `lab-panel-${tab.dataset.lab}`;
    if (tab.dataset.guideTab) return `guides-pane-${tab.dataset.guideTab}`;
    if (tab.dataset.atlasCh) return `atlas-ch-${tab.dataset.atlasCh}`;
    return '';
  };

  const getTabs = () => [...root.querySelectorAll(tabSelector)].filter(el => !el.disabled && !el.hidden);
  getTabs().forEach((tab) => {
    if (!tab.getAttribute('role')) tab.setAttribute('role', 'tab');
    const isSel = tab.classList.contains('active');
    tab.setAttribute('aria-selected', String(isSel));
    tab.setAttribute('tabindex', isSel ? '0' : '-1');
    const pid = resolvePanelId(tab);
    const panel = pid ? document.getElementById(pid) : null;
    if (panel) {
      tab.setAttribute('aria-controls', pid);
      if (!panel.getAttribute('role')) panel.setAttribute('role', 'tabpanel');
    }
  });

  root.addEventListener('click', (e) => {
    const clicked = e.target.closest(tabSelector);
    if (!clicked || !root.contains(clicked)) return;
    getTabs().forEach((tab) => {
      const sel = tab === clicked;
      tab.setAttribute('aria-selected', String(sel));
      tab.setAttribute('tabindex', sel ? '0' : '-1');
    });
  });

  root.addEventListener('keydown', (e) => {
    const tabs = getTabs();
    if (!tabs.length) return;
    const cur = document.activeElement?.closest(tabSelector);
    const idx = tabs.indexOf(cur);
    if (idx < 0) return;

    let nextIdx = -1;
    const rtl = isRtl();
    if ((!rtl && e.key === 'ArrowRight') || (rtl && e.key === 'ArrowLeft') || e.key === 'ArrowDown') nextIdx = (idx + 1) % tabs.length;
    else if ((!rtl && e.key === 'ArrowLeft') || (rtl && e.key === 'ArrowRight') || e.key === 'ArrowUp') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx < 0) return;

    e.preventDefault();
    const target = tabs[nextIdx];
    target.focus();
    target.click();
  });
}
