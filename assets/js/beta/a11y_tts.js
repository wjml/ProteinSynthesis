/**
 * assets/js/beta/a11y_tts.js
 * Acessibilidade DUA: Normalização fonética pt-BR para Biologia Molecular + Controlador central TTS + WAI-ARIA Tablist.
 */

import { hydrateIcons } from './icons.js';
import { getLang, getTtsLang, isRtl, translateText } from './core/i18n.js';

const SPEECH_TOKENS_BY_LANG = {
  en: { p53: '5 prime to 3 prime', p35: '3 prime to 5 prime', p5: '5 prime ', p3: '3 prime ', arrow: ' to ', ge: ' greater than or equal to ', le: ' less than or equal to ', delta: 'delta ', cap: '7-methylguanosine' },
  es: { p53: 'cinco prima a tres prima', p35: 'tres prima a cinco prima', p5: 'cinco prima ', p3: 'tres prima ', arrow: ' a ', ge: ' mayor o igual que ', le: ' menor o igual que ', delta: 'delta ', cap: '7-metilguanosina' },
  fr: { p53: 'cinq prime vers trois prime', p35: 'trois prime vers cinq prime', p5: 'cinq prime ', p3: 'trois prime ', arrow: ' vers ', ge: ' supérieur ou égal à ', le: ' inférieur ou égal à ', delta: 'delta ', cap: '7-méthylguanosine' },
  it: { p53: 'cinque primo a tre primo', p35: 'tre primo a cinque primo', p5: 'cinque primo ', p3: 'tre primo ', arrow: ' a ', ge: ' maggiore o uguale a ', le: ' minore o uguale a ', delta: 'delta ', cap: '7-metilguanosina' },
  de: { p53: 'fünf Strich nach drei Strich', p35: 'drei Strich nach fünf Strich', p5: 'fünf Strich ', p3: 'drei Strich ', arrow: ' zu ', ge: ' größer oder gleich ', le: ' kleiner oder gleich ', delta: 'Delta ', cap: '7-Methylguanosin' },
  ru: { p53: 'пять штрих к три штрих', p35: 'три штрих к пять штрих', p5: 'пять штрих ', p3: 'три штрих ', arrow: ' к ', ge: ' больше или равно ', le: ' меньше или равно ', delta: 'дельта ', cap: '7-метилгуанозин' },
  ar: { p53: 'خمسة شرطة إلى ثلاثة شرطة', p35: 'ثلاثة شرطة إلى خمسة شرطة', p5: 'خمسة شرطة ', p3: 'ثلاثة شرطة ', arrow: ' إلى ', ge: ' أكبر من أو يساوي ', le: ' أصغر من أو يساوي ', delta: 'دلتا ', cap: '7-ميثيل غوانوزين' },
  hi: { p53: '5 प्राइम से 3 प्राइम', p35: '3 प्राइम से 5 प्राइम', p5: '5 प्राइम ', p3: '3 प्राइम ', arrow: ' से ', ge: ' से अधिक या बराबर ', le: ' से कम या बराबर ', delta: 'डेल्टा ', cap: '7-मिथाइलग्वानोसिन' },
  ja: { p53: '5プライムから3プライム', p35: '3プライムから5プライム', p5: '5プライム ', p3: '3プライム ', arrow: ' から ', ge: ' 以上 ', le: ' 以下 ', delta: 'デルタ ', cap: '7-メチルグアノシン' },
  'zh-CN': { p53: '5撇到3撇', p35: '3撇到5撇', p5: '5撇', p3: '3撇', arrow: '到', ge: '大于等于', le: '小于等于', delta: '德尔塔', cap: '7-甲基鸟苷' },
  ko: { p53: '5프라임에서 3프라임', p35: '3프라임에서 5프라임', p5: '5프라임 ', p3: '3프라임 ', arrow: '에서 ', ge: ' 이상 ', le: ' 이하 ', delta: '델타 ', cap: '7-메틸구아노신' }
};

export function normalizeScientificSpeech(raw = '', langOverride = null) {
  const s = String(raw || '');
  const lang = langOverride || getLang();
  if (lang !== 'pt-BR') {
    const tok = SPEECH_TOKENS_BY_LANG[lang] || SPEECH_TOKENS_BY_LANG.en;
    return s
      .replace(/5'\s*→\s*3'/g, tok.p53)
      .replace(/3'\s*→\s*5'/g, tok.p35)
      .replace(/5'-/g, tok.p5)
      .replace(/3'-/g, tok.p3)
      .replace(/m⁷G/gi, tok.cap)
      .replace(/ΔF508/gi, `${tok.delta}F508`)
      .replace(/Δ/g, tok.delta)
      .replace(/c\.(\d+)([ACGT])>([ACGT])/gi, `c $1 $2${tok.arrow}$3`)
      .replace(/p\.([A-Z][a-z]{2})(\d+)([A-Z][a-z]{2}|\*)/g, `p $1 $2${tok.arrow}$3`)
      .replace(/χ²/g, 'chi-squared')
      .replace(/Nₑ/g, 'N e')
      .replace(/×/g, ' x ')
      .replace(/≥/g, tok.ge)
      .replace(/≤/g, tok.le)
      .replace(/→/g, tok.arrow)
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

export function bindTtsButton(btn, getTextFn, defaultHtml = null) {
  if (!btn || btn.dataset.ttsBound === '1') return;
  btn.dataset.ttsBound = '1';
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    btn.hidden = true;
    return;
  }
  const initialHtml = defaultHtml || btn.innerHTML || `<i class="fas fa-volume-up" aria-hidden="true"></i> ${translateText('Ouvir')}`;
  const resetBtn = () => {
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = initialHtml;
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
    const targetLang = getTtsLang();
    u.lang = targetLang;
    u.rate = ttsRate;
    const voices = window.speechSynthesis.getVoices?.() || [];
    if (voices.length) {
      const basePrefix = targetLang.toLowerCase().split('-')[0];
      const match = voices.find((v) => String(v.lang || '').toLowerCase() === targetLang.toLowerCase())
        || voices.find((v) => String(v.lang || '').toLowerCase().startsWith(`${basePrefix}-`) || String(v.lang || '').toLowerCase() === basePrefix);
      if (match) u.voice = match;
    }
    u.onend = resetBtn;
    u.onerror = resetBtn;
    btn.setAttribute('aria-pressed', 'true');
    btn.innerHTML = `<i class="fas fa-stop" aria-hidden="true"></i> ${translateText('Parar')}`;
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
    if (tab.dataset.pedTab) return `ped-sub-${tab.dataset.pedTab}`;
    if (tab.dataset.popTab) return `pop-sub-${tab.dataset.popTab}`;
    if (tab.dataset.protLevel) return 'prot-stage-wrap';
    return '';
  };

  const getTabs = () => [...root.querySelectorAll(tabSelector)].filter(el => !el.disabled && !el.hidden);
  let mo = null;
  let syncing = false;
  const syncRoving = () => {
    if (syncing) return;
    syncing = true;
    try {
      const tabs = getTabs();
      const anyActive = tabs.some((t) => t.classList.contains('active'));
      tabs.forEach((tab, idx) => {
        const sel = anyActive ? tab.classList.contains('active') : (tab.getAttribute('aria-selected') === 'true' || idx === 0);
        const nextAria = String(sel);
        const nextTabIdx = sel ? '0' : '-1';
        if (tab.getAttribute('aria-selected') !== nextAria) tab.setAttribute('aria-selected', nextAria);
        if (tab.getAttribute('tabindex') !== nextTabIdx) tab.setAttribute('tabindex', nextTabIdx);
      });
    } finally {
      mo?.takeRecords?.();
      syncing = false;
    }
  };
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
  if (typeof MutationObserver !== 'undefined') {
    mo = new MutationObserver(() => syncRoving());
    mo.observe(root, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }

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
