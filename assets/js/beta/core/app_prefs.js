/**
 * assets/js/beta/core/app_prefs.js
 * Preferências leves usadas no boot (desacopladas de settings_modal.js para manter o core enxuto).
 */

import { getPref, setPref } from '../store.js';
import { THEME_FAMILIES } from './projector.js';
import { isReducedMotion } from './dom_utils.js';

export const SETTINGS_DEFAULTS = {
  themeFamily: 'editorial',
  theme: 'light',
  cbSafe: false,
  fontScale: 'normal',
  reduceMotion: 'system',
  ttsRate: 1.0,
  layer: 'intermediate',
  inspectorMode: 'always_open',
  codingMode: false,
  geneticCode: 'standard',
  translationMode: 'ribosomal',
  defaultCompareWt: true,
  showRecentSeqs: false,
  hydroWindow: 1,
  animSpeedMult: 1,
  studioDefaultOrg: 'auto',
  autoCheckpoint: false,
  poeMode: 'on',
  enemTimerMode: 'standard'
};

export function applyFontScale(scale = 'normal') {
  const s = ['compact', 'large'].includes(scale) ? scale : 'normal';
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('font-scale-compact', s === 'compact');
    document.body.classList.toggle('font-scale-large', s === 'large');
  }
  setPref('proteinSynthesis.fontScale', s);
  return s;
}

export function getAppSettings() {
  const rateNum = Number(getPref('proteinSynthesis.ttsRate', String(SETTINGS_DEFAULTS.ttsRate)));
  const multNum = Number(getPref('proteinSynthesis.animSpeedMult', String(SETTINGS_DEFAULTS.animSpeedMult)));
  const hwNum = Number(getPref('proteinSynthesis.hydroWindow', '1'));
  const rawScale = getPref('proteinSynthesis.fontScale', 'normal');
  const rawFamily = getPref('proteinSynthesis.themeFamily', SETTINGS_DEFAULTS.themeFamily);
  return {
    themeFamily: Object.prototype.hasOwnProperty.call(THEME_FAMILIES, rawFamily) ? rawFamily : 'editorial',
    theme: getPref('proteinSynthesis.theme', SETTINGS_DEFAULTS.theme) === 'dark' ? 'dark' : 'light',
    cbSafe: getPref('proteinSynthesis.cbSafe', '0') === '1',
    fontScale: ['compact', 'large'].includes(rawScale) ? rawScale : 'normal',
    reduceMotion: getPref('proteinSynthesis.reduceMotion', SETTINGS_DEFAULTS.reduceMotion) === 'reduce' ? 'reduce' : 'system',
    readingComfort: getPref('proteinSynthesis.readingComfort', '0') === '1',
    soundFx: getPref('proteinSynthesis.soundFx', '0') === '1',
    ttsRate: Number.isFinite(rateNum) && rateNum >= 0.7 && rateNum <= 1.5 ? rateNum : 1.0,
    layer: getPref('proteinSynthesis.betaLayer', SETTINGS_DEFAULTS.layer) || 'intermediate',
    inspectorMode: getPref('proteinSynthesis.inspectorMode', SETTINGS_DEFAULTS.inspectorMode) === 'auto' ? 'auto' : 'always_open',
    codingMode: getPref('proteinSynthesis.defaultCodingMode', '0') === '1',
    geneticCode: getPref('proteinSynthesis.defaultGeneticCode', SETTINGS_DEFAULTS.geneticCode) === 'mito_vert' ? 'mito_vert' : 'standard',
    translationMode: getPref('proteinSynthesis.translationMode', SETTINGS_DEFAULTS.translationMode) === 'fragment' ? 'fragment' : 'ribosomal',
    defaultCompareWt: getPref('proteinSynthesis.defaultCompareWt', '1') !== '0',
    showRecentSeqs: getPref('proteinSynthesis.showRecentSeqs', '0') === '1',
    hydroWindow: [1, 9, 19].includes(hwNum) ? hwNum : 1,
    animSpeedMult: [0.5, 1, 1.5, 2].includes(multNum) ? multNum : 1,
    studioDefaultOrg: ['auto', 'euk', 'prok'].includes(getPref('proteinSynthesis.studioDefaultOrg', 'auto'))
      ? getPref('proteinSynthesis.studioDefaultOrg', 'auto')
      : 'auto',
    autoCheckpoint: getPref('proteinSynthesis.autoCheckpoint', '0') === '1',
    poeMode: getPref('proteinSynthesis.poeMode', 'on') === 'off' ? 'off' : 'on',
    enemTimerMode: (() => {
      const raw = getPref('proteinSynthesis.enemTimerMode', 'standard');
      if (raw === 'aee' || raw === 'aee50') return 'aee';
      return raw === 'untimed' ? 'untimed' : 'standard';
    })()
  };
}

export function isReducedMotionPreferred() {
  return isReducedMotion() || getPref('proteinSynthesis.reduceMotion', 'system') === 'reduce';
}

export function applyAnimSpeedToSelects(mult = 1) {
  const m = Number(mult) || 1;
  const riboTxVal = m <= 0.75 ? '1500' : (m >= 1.4 ? '520' : '950');
  const replVal = m <= 0.75 ? '1100' : (m >= 1.4 ? '320' : '650');
  ['ribo-speed', 'tx-speed'].forEach((id) => {
    const sel = document.getElementById(id);
    if (sel) sel.value = riboTxVal;
  });
  const replSel = document.getElementById('repl-speed');
  if (replSel) replSel.value = replVal;
  ['prot-speed', 'dogma-speed'].forEach((id) => {
    const sel = document.getElementById(id);
    if (sel) sel.value = String(m);
  });
}

export function emitSettingsChanged(detail = {}) {
  try {
    window.dispatchEvent(new CustomEvent('beta:settings-changed', { detail }));
  } catch { /* ignore */ }
}
