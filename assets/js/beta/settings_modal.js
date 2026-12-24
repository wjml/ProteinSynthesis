/**
 * assets/js/beta/settings_modal.js
 * Menu de Configurações Unificado da Beta 2.0 (lazy template, sincronização bidirecional ao vivo,
 * persistência offline via store.js e backup/restauração JSON local).
 */

import { getPref, setPref, listRecords, addRecord, loadMastery, saveMastery, loadFlashcardsSrs, saveFlashcardsSrs } from './store.js';
import { hydrateIcons } from './icons.js';
import { getTtsRate, setTtsRate } from './a11y_tts.js';
import { THEME_FAMILIES } from './core/projector.js';
import { $, isReducedMotion } from './core/dom_utils.js';
import { getLang, setLang } from './core/i18n.js';
import {
  getAdminStatus,
  loginAdmin,
  logoutAdmin,
  authorizeAdminOffline,
  revokeAdminOffline
} from './core/session_client.js';
import {
  isBrowserPrivacySignalOn,
  isTelemetryOptedOut,
  setTelemetryOptOut,
  getClassCode,
  setClassCode
} from './core/telemetry.js';

const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
const ALLOWED_BACKUP_PREF_KEYS = new Set(
  'themeFamily theme cbSafe fontScale reduceMotion readingComfort soundFx ttsRate betaLayer betaMode inspectorMode defaultCodingMode defaultGeneticCode translationMode defaultCompareWt showRecentSeqs hydroWindow animSpeedMult studioDefaultOrg autoCheckpoint poeMode enemTimerMode projectorMode answerCurtain basicTourDismissed missionsDone atlasVisited atlasQuickChecks casesDone enemBest evalHistory recentSeqs docenteQrBase uiMode telemetryOptOut classCode'
    .split(' ').map((k) => `proteinSynthesis.${k}`)
);

export const SETTINGS_DEFAULTS = {
  themeFamily: 'editorial',  // 'editorial' | 'dracula' | 'nordic' | 'luxe' | 'psychedelic' | 'oscillo'
  theme: 'light',            // 'light' | 'dark'
  cbSafe: false,             // Paleta Okabe-Ito
  fontScale: 'normal',       // 'compact' | 'normal' | 'large'
  reduceMotion: 'system',    // 'system' | 'reduce'
  ttsRate: 1.0,              // 0.85 | 1.0 | 1.25
  layer: 'intermediate',     // 'basic' | 'intermediate' | 'advanced'
  inspectorMode: 'always_open', // 'always_open' | 'auto'
  codingMode: false,         // false = Molde 3'→5' | true = Codificante 5'→3' NCBI
  geneticCode: 'standard',   // 'standard' | 'mito_vert'
  translationMode: 'ribosomal', // 'ribosomal' (exige AUG) | 'fragment' (livre desde nt 1)
  defaultCompareWt: true,    // Comparar WT ativo por padrão
  showRecentSeqs: false,     // Histórico "Recentes" na Bancada (oculto por padrão)
  hydroWindow: 1,            // 1 | 3 | 5 | 7
  animSpeedMult: 1,          // 0.5 | 1 | 1.5 | 2
  studioDefaultOrg: 'auto',  // 'auto' | 'euk' | 'prok'
  autoCheckpoint: false,     // Pausar automaticamente em Checkpoints
  poeMode: 'on',             // 'on' | 'off'
  enemTimerMode: 'standard'  // 'standard' | 'aee' | 'untimed'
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
  // Mapeia multiplicador (0.5x/1x/1.5x/2x) para opções existentes dos 5 estúdios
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

async function buildBackupPayload() {
  const prefs = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('proteinSynthesis.')) {
        prefs[k] = localStorage.getItem(k);
      }
    }
  } catch { /* ignore */ }
  const [snapshots, notebook, mastery, srs] = await Promise.all([
    listRecords('snapshots'),
    listRecords('notebook'),
    loadMastery(),
    loadFlashcardsSrs()
  ]);
  return {
    app: 'ProteinSynthesis 3.0',
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    prefs,
    snapshots: snapshots || [],
    notebook: notebook || [],
    mastery: mastery || null,
    srs: srs || {}
  };
}

const sanitizeNumObj = (obj, maxKeys) => {
  const out = {};
  for (const [k, v] of Object.entries(obj).slice(0, maxKeys)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
  }
  return out;
};

async function restoreBackupPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Arquivo JSON inválido.');
  if (payload.prefs && typeof payload.prefs === 'object' && !Array.isArray(payload.prefs)) {
    for (const [k, v] of Object.entries(payload.prefs)) {
      if (!ALLOWED_BACKUP_PREF_KEYS.has(k) || typeof v !== 'string' || v.length > 20_000) continue;
      if (k === 'proteinSynthesis.docenteQrBase' && v.trim() && !/^https?:\/\//i.test(v.trim())) continue;
      if (k === 'proteinSynthesis.recentSeqs') {
        try {
          const arr = JSON.parse(v);
          if (!Array.isArray(arr)) continue;
          const clean = arr.slice(0, 12).map((it) => ({
            dna: String(it?.dna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '').slice(0, 15000),
            label: String(it?.label || '').slice(0, 120)
          })).filter((it) => it.dna);
          setPref(k, JSON.stringify(clean));
        } catch { /* ignore */ }
        continue;
      }
      setPref(k, v);
    }
  }
  if (payload.mastery && typeof payload.mastery === 'object' && !Array.isArray(payload.mastery)) {
    const clean = {};
    for (const [k, v] of Object.entries(payload.mastery).slice(0, 40)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) clean[k] = v;
      else if (v && typeof v === 'object' && !Array.isArray(v)) clean[k] = sanitizeNumObj(v, 20);
    }
    await saveMastery(clean);
  }
  if (payload.srs && typeof payload.srs === 'object' && !Array.isArray(payload.srs)) {
    const clean = {};
    for (const [k, v] of Object.entries(payload.srs).slice(0, 200)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) clean[k.slice(0, 60)] = sanitizeNumObj(v, 10);
    }
    await saveFlashcardsSrs(clean);
  }
  if (Array.isArray(payload.snapshots)) {
    const snapKeys = new Set(((await listRecords('snapshots')) || []).map((s) => `${s?.label || ''}|${s?.dna || ''}`));
    for (const s of payload.snapshots.slice(0, 30)) {
      const dna = typeof s?.dna === 'string' ? s.dna.toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '').slice(0, 15000) : '';
      if (!dna) continue;
      const label = typeof s.label === 'string' && s.label.trim() ? s.label.trim().slice(0, 120) : 'Restaurado';
      const key = `${label}|${dna}`;
      if (!snapKeys.has(key)) { snapKeys.add(key); await addRecord('snapshots', { label, dna }); }
    }
  }
  if (Array.isArray(payload.notebook)) {
    const noteKeys = new Set(((await listRecords('notebook')) || []).map((n) => `${n?.chapter || 'dogma'}|${n?.text || ''}`));
    for (const n of payload.notebook.slice(0, 50)) {
      const text = typeof n?.text === 'string' ? n.text.trim().slice(0, 4000) : '';
      if (!text) continue;
      const chapter = typeof n.chapter === 'string' && n.chapter.trim() ? n.chapter.trim().slice(0, 40) : 'dogma';
      const key = `${chapter}|${text}`;
      if (!noteKeys.has(key)) { noteKeys.add(key); await addRecord('notebook', { chapter, text }); }
    }
  }
}

export function initSettingsModal({
  hydrateLazyHost,
  shelveHost,
  unshelveHost,
  applyTheme,
  applyThemeFamily,
  applyColorblindMode,
  applyReduceMotion,
  applyProjectorMode,
  applyAnswerCurtain,
  applyLaserMode,
  setLayer,
  reactivateBasicTour,
  applyInspectorMode,
  applyCodingMode,
  applyGeneticCode,
  onShareActivity,
  downloadBlob,
  showToast,
  onClearProgress
} = {}) {
  const dialog = document.getElementById('settings-dialog');
  const openBtn = document.getElementById('beta-settings-btn');
  if (!dialog) return null;

  let mounted = false;
  let clearConfirmArmed = false;
  let clearConfirmTimer = 0;

  const syncFormFromLiveState = () => {
    if (!mounted) return;
    const cfg = getAppSettings();
    const isDark = document.body.classList.contains('dark-theme');
    const curFamily = document.body.getAttribute('data-theme-family') || cfg.themeFamily || 'editorial';
    const famMeta = THEME_FAMILIES[curFamily] || THEME_FAMILIES.editorial;
    const isCb = document.body.classList.contains('cb-safe');
    const isProj = document.body.classList.contains('projector-mode');
    const isCurt = document.body.classList.contains('projector-curtain');
    const isLaser = document.body.classList.contains('projector-laser');
    const curLayer = document.body.getAttribute('data-layer') || cfg.layer;
    const codingEl = $('wb-coding-mode');
    const codeSel = $('wb-genetic-code');
    const wtEl = $('wb-compare-wt');
    const hydroEl = $('wb-hydro-window');
    const cpEl = $('repl-checkpoint-toggle');
    const enemSel = $('enem-timer-mode');

    if ($('cfg-theme-family')) $('cfg-theme-family').value = curFamily;
    dialog.querySelectorAll('[data-theme-family-pick]').forEach((card) => {
      const active = card.dataset.themeFamilyPick === curFamily;
      card.classList.toggle('active', active);
      card.setAttribute('aria-checked', String(active));
      card.setAttribute('tabindex', active ? '0' : '-1');
    });
    const themeSel = $('cfg-theme');
    if (themeSel) {
      const optLight = themeSel.querySelector('option[value="light"]');
      const optDark = themeSel.querySelector('option[value="dark"]');
      if (optLight) optLight.textContent = famMeta.light;
      if (optDark) optDark.textContent = famMeta.dark;
      themeSel.value = isDark ? 'dark' : 'light';
    }
    if ($('cfg-lang')) $('cfg-lang').value = getLang();
    if ($('cfg-cb-safe')) $('cfg-cb-safe').value = isCb ? 'okabe-ito' : 'default';
    if ($('cfg-font-scale')) $('cfg-font-scale').value = cfg.fontScale;
    if ($('cfg-reduce-motion')) $('cfg-reduce-motion').value = cfg.reduceMotion;
    if ($('cfg-reading-comfort')) $('cfg-reading-comfort').checked = cfg.readingComfort;
    if ($('cfg-sound-fx')) $('cfg-sound-fx').checked = cfg.soundFx;
    if ($('cfg-projector')) $('cfg-projector').checked = isProj;
    if ($('cfg-curtain')) $('cfg-curtain').checked = isCurt;
    if ($('cfg-laser')) $('cfg-laser').checked = isLaser;
    if ($('cfg-tts-rate')) $('cfg-tts-rate').value = String(getTtsRate());

    if ($('cfg-layer')) $('cfg-layer').value = curLayer;
    if ($('cfg-inspector-mode')) $('cfg-inspector-mode').value = cfg.inspectorMode;
    if ($('cfg-coding-mode')) $('cfg-coding-mode').value = (codingEl ? codingEl.checked : cfg.codingMode) ? 'coding' : 'template';
    if ($('cfg-genetic-code')) $('cfg-genetic-code').value = codeSel ? codeSel.value : cfg.geneticCode;
    if ($('cfg-translation-mode')) $('cfg-translation-mode').value = cfg.translationMode;
    if ($('cfg-default-wt')) $('cfg-default-wt').checked = wtEl ? wtEl.checked : cfg.defaultCompareWt;
    if ($('cfg-show-recent-seqs')) $('cfg-show-recent-seqs').checked = cfg.showRecentSeqs;
    if ($('cfg-hydro-window')) $('cfg-hydro-window').value = String(hydroEl ? hydroEl.value : cfg.hydroWindow);

    if ($('cfg-anim-speed')) $('cfg-anim-speed').value = String(cfg.animSpeedMult);
    if ($('cfg-studio-org')) $('cfg-studio-org').value = cfg.studioDefaultOrg;
    if ($('cfg-auto-checkpoint')) $('cfg-auto-checkpoint').checked = cpEl ? cpEl.checked : cfg.autoCheckpoint;
    if ($('cfg-poe-mode')) $('cfg-poe-mode').value = cfg.poeMode;
    if ($('cfg-enem-timer')) $('cfg-enem-timer').value = enemSel ? enemSel.value : cfg.enemTimerMode;

    const sumEl = $('cfg-storage-summary');
    if (sumEl) {
      Promise.all([listRecords('snapshots'), listRecords('notebook')]).then(([snaps, notes]) => {
        let missions = 0;
        try { missions = JSON.parse(getPref('proteinSynthesis.missionsDone', '[]')).length || 0; } catch { missions = 0; }
        sumEl.textContent = `Armazenamento 100% offline ativo (v3.0 · Offline PWA) — ${(snaps || []).length} sequências salvas · ${(notes || []).length} notas no Atlas · ${missions}/16 missões concluídas.`;
      }).catch(() => {
        sumEl.textContent = 'Armazenamento local offline ativo (ProteinSynthesis 3.0).';
      });
    }
  };

  const resetClearArm = () => {
    clearConfirmArmed = false;
    if (clearConfirmTimer) {
      clearTimeout(clearConfirmTimer);
      clearConfirmTimer = 0;
    }
    const btn = $('cfg-clear-data-btn');
    if (btn) {
      btn.textContent = 'Limpar progresso e notas locais';
      btn.classList.remove('is-armed');
    }
  };

  let mountPromise = null;
  const mountModal = async () => {
    if (mounted) return;
    if (mountPromise) return mountPromise;
    mountPromise = (async () => {
      await hydrateLazyHost?.(dialog);
      hydrateIcons(dialog);
      mounted = true;

    $('settings-close-btn')?.addEventListener('click', () => dialog.close());
    $('settings-done-btn')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      resetClearArm();
      shelveHost?.(dialog);
    });

    dialog.querySelectorAll('[data-cfg-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.cfgNav;
        dialog.querySelectorAll('[data-cfg-nav]').forEach(b => b.classList.toggle('active', b === btn));
        dialog.querySelectorAll('[data-cfg-sec]').forEach((sec) => {
          sec.hidden = target !== 'all' && sec.dataset.cfgSec !== target;
        });
      });
    });

    dialog.querySelectorAll('[data-cfg-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.dataset.cfgPreset;
        if (p === 'study') {
          applyColorblindMode?.(false);
          applyFontScale('normal');
          applyProjectorMode?.(false);
          setTtsRate(1.0);
          showToast?.('Perfil "Estudo (Padrão)" aplicado.', 'fa-graduation-cap');
        } else if (p === 'a11y') {
          applyColorblindMode?.(true);
          applyFontScale('large');
          setTtsRate(0.85);
          showToast?.('Perfil "Acessibilidade" (Okabe-Ito + Fonte 112% + TTS 0.85×) aplicado.', 'fa-palette');
        } else if (p === 'classroom') {
          applyProjectorMode?.(true);
          applyAnswerCurtain?.(true);
          showToast?.('Perfil "Modo Aula / Datashow" (Projetor + Cortina) ativado.', 'fa-chalkboard-teacher');
        }
        syncFormFromLiveState();
      });
    });

    // 1. Aparência & Acessibilidade
    $('cfg-theme-family')?.addEventListener('change', (e) => {
      applyThemeFamily?.(e.target.value);
      syncFormFromLiveState();
    });
    const themeCards = [...dialog.querySelectorAll('[data-theme-family-pick]')];
    themeCards.forEach((card) => {
      card.addEventListener('click', () => {
        applyThemeFamily?.(card.dataset.themeFamilyPick);
        syncFormFromLiveState();
      });
    });
    dialog.querySelector('.settings-theme-cards')?.addEventListener('keydown', (e) => {
      const cur = document.activeElement?.closest('[data-theme-family-pick]');
      const idx = themeCards.indexOf(cur);
      if (idx < 0) return;
      let nextIdx = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % themeCards.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + themeCards.length) % themeCards.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = themeCards.length - 1;
      if (nextIdx < 0) return;
      e.preventDefault();
      const target = themeCards[nextIdx];
      applyThemeFamily?.(target.dataset.themeFamilyPick);
      syncFormFromLiveState();
      target.focus();
    });
    $('cfg-lang')?.addEventListener('change', (e) => {
      setLang(e.target.value);
    });
    $('cfg-theme')?.addEventListener('change', (e) => {
      applyTheme?.(e.target.value === 'dark');
    });
    $('cfg-cb-safe')?.addEventListener('change', (e) => {
      applyColorblindMode?.(e.target.value === 'okabe-ito');
    });
    $('cfg-font-scale')?.addEventListener('change', (e) => {
      applyFontScale(e.target.value);
    });
    $('cfg-reduce-motion')?.addEventListener('change', (e) => {
      applyReduceMotion?.(e.target.value === 'reduce');
    });
    $('cfg-reading-comfort')?.addEventListener('change', (e) => {
      const on = Boolean(e.target.checked);
      setPref('proteinSynthesis.readingComfort', on ? '1' : '0');
      document.body?.classList.toggle('reading-comfort', on);
    });
    $('cfg-sound-fx')?.addEventListener('change', (e) => {
      const on = Boolean(e.target.checked);
      setPref('proteinSynthesis.soundFx', on ? '1' : '0');
      window.dispatchEvent(new CustomEvent('beta:settings-changed', { detail: { soundFx: on } }));
    });
    $('cfg-projector')?.addEventListener('change', (e) => {
      applyProjectorMode?.(Boolean(e.target.checked));
      syncFormFromLiveState();
    });
    $('cfg-curtain')?.addEventListener('change', (e) => {
      applyAnswerCurtain?.(Boolean(e.target.checked));
    });
    $('cfg-laser')?.addEventListener('change', (e) => {
      if (e.target.checked && !document.body.classList.contains('projector-mode')) applyProjectorMode?.(true);
      applyLaserMode?.(Boolean(e.target.checked));
      syncFormFromLiveState();
    });
    $('cfg-tts-rate')?.addEventListener('change', (e) => {
      const r = setTtsRate(Number(e.target.value));
      showToast?.(`Velocidade da leitura em voz alta: ${r}×.`, 'fa-volume-up');
      emitSettingsChanged({ ttsRate: r });
    });

    // 2. Nível Científico & Interface
    $('cfg-layer')?.addEventListener('change', (e) => {
      setLayer?.(e.target.value);
    });
    $('cfg-reactivate-tour-btn')?.addEventListener('click', () => {
      reactivateBasicTour?.();
      showToast?.('Tour Guiado da Camada Básica reativado.', 'fa-check');
    });
    $('cfg-inspector-mode')?.addEventListener('change', (e) => {
      applyInspectorMode?.(e.target.value);
    });
    $('cfg-coding-mode')?.addEventListener('change', (e) => {
      const isCoding = e.target.value === 'coding';
      setPref('proteinSynthesis.defaultCodingMode', isCoding ? '1' : '0');
      applyCodingMode?.(isCoding);
    });
    $('cfg-genetic-code')?.addEventListener('change', (e) => {
      const code = e.target.value === 'mito_vert' ? 'mito_vert' : 'standard';
      setPref('proteinSynthesis.defaultGeneticCode', code);
      applyGeneticCode?.(code);
    });
    $('cfg-translation-mode')?.addEventListener('change', (e) => {
      const mode = e.target.value === 'fragment' ? 'fragment' : 'ribosomal';
      setPref('proteinSynthesis.translationMode', mode);
      emitSettingsChanged({ translationMode: mode });
    });
    $('cfg-default-wt')?.addEventListener('change', (e) => {
      const on = Boolean(e.target.checked);
      setPref('proteinSynthesis.defaultCompareWt', on ? '1' : '0');
      const wtEl = $('wb-compare-wt');
      if (wtEl && wtEl.checked !== on) { wtEl.checked = on; wtEl.dispatchEvent(new Event('change')); }
    });
    $('cfg-show-recent-seqs')?.addEventListener('change', (e) => {
      const on = Boolean(e.target.checked);
      setPref('proteinSynthesis.showRecentSeqs', on ? '1' : '0');
      emitSettingsChanged({ showRecentSeqs: on });
    });
    $('cfg-hydro-window')?.addEventListener('change', (e) => {
      const w = String(e.target.value || '1');
      setPref('proteinSynthesis.hydroWindow', w);
      const hEl = $('wb-hydro-window');
      if (hEl && hEl.value !== w) { hEl.value = w; hEl.dispatchEvent(new Event('change')); }
    });
    $('cfg-share-activity-btn')?.addEventListener('click', () => {
      onShareActivity?.();
    });
    $('beta-to-classic')?.addEventListener('click', () => {
      setPref('proteinSynthesis.uiMode', 'classic');
    });

    // 3. Simuladores, Jogos & Avaliação
    $('cfg-anim-speed')?.addEventListener('change', (e) => {
      const mult = Number(e.target.value) || 1;
      setPref('proteinSynthesis.animSpeedMult', String(mult));
      applyAnimSpeedToSelects(mult);
      emitSettingsChanged({ animSpeedMult: mult });
    });
    $('cfg-studio-org')?.addEventListener('change', (e) => {
      const org = e.target.value || 'auto';
      setPref('proteinSynthesis.studioDefaultOrg', org);
      emitSettingsChanged({ studioDefaultOrg: org });
    });
    $('cfg-auto-checkpoint')?.addEventListener('change', (e) => {
      const on = Boolean(e.target.checked);
      setPref('proteinSynthesis.autoCheckpoint', on ? '1' : '0');
      const replCp = $('repl-checkpoint-toggle');
      if (replCp) replCp.checked = on;
      emitSettingsChanged({ autoCheckpoint: on });
    });
    $('cfg-poe-mode')?.addEventListener('change', (e) => {
      const mode = e.target.value === 'off' ? 'off' : 'on';
      setPref('proteinSynthesis.poeMode', mode);
      emitSettingsChanged({ poeMode: mode });
    });
    $('cfg-enem-timer')?.addEventListener('change', (e) => {
      const mode = e.target.value || 'standard';
      setPref('proteinSynthesis.enemTimerMode', mode);
      const enemSel = $('enem-timer-mode');
      if (enemSel) {
        enemSel.value = mode;
        enemSel.dispatchEvent(new Event('change'));
      }
      emitSettingsChanged({ enemTimerMode: mode });
    });

    // 4. Dados Locais (Offline)
    $('cfg-reset-prefs-btn')?.addEventListener('click', () => {
      applyThemeFamily?.('editorial');
      applyTheme?.(false);
      applyColorblindMode?.(false);
      applyFontScale('normal');
      applyReduceMotion?.(false);
      applyLaserMode?.(false);
      applyProjectorMode?.(false);
      applyAnswerCurtain?.(false);
      setTtsRate(1.0);
      setLayer?.('intermediate');
      applyInspectorMode?.('always_open');
      setPref('proteinSynthesis.defaultCodingMode', '0');
      applyCodingMode?.(false);
      setPref('proteinSynthesis.defaultGeneticCode', 'standard');
      applyGeneticCode?.('standard');
      setPref('proteinSynthesis.translationMode', 'ribosomal');
      setPref('proteinSynthesis.defaultCompareWt', '1');
      setPref('proteinSynthesis.showRecentSeqs', '0');
      const wtEl = $('wb-compare-wt');
      if (wtEl && !wtEl.checked) { wtEl.checked = true; wtEl.dispatchEvent(new Event('change')); }
      setPref('proteinSynthesis.hydroWindow', '1');
      const hEl = $('wb-hydro-window');
      if (hEl && hEl.value !== '1') { hEl.value = '1'; hEl.dispatchEvent(new Event('change')); }
      setPref('proteinSynthesis.animSpeedMult', '1');
      applyAnimSpeedToSelects(1);
      setPref('proteinSynthesis.studioDefaultOrg', 'auto');
      setPref('proteinSynthesis.autoCheckpoint', '0');
      const replCp = $('repl-checkpoint-toggle');
      if (replCp) replCp.checked = false;
      setPref('proteinSynthesis.poeMode', 'on');
      setPref('proteinSynthesis.enemTimerMode', 'standard');
      const enemSel = $('enem-timer-mode');
      if (enemSel) enemSel.value = 'standard';
      emitSettingsChanged({ reset: true, poeMode: 'on', showRecentSeqs: false, translationMode: 'ribosomal' });
      syncFormFromLiveState();
      showToast?.('Preferências restauradas para o padrão.', 'fa-undo');
    });

    $('cfg-export-backup-btn')?.addEventListener('click', async () => {
      const data = await buildBackupPayload();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      downloadBlob?.(blob, `proteinsynthesis-backup-${new Date().toISOString().slice(0, 10)}.json`);
      showToast?.('Backup local (.json) exportado com sucesso.', 'fa-download');
    });

    const importFileInput = $('cfg-import-file');
    $('cfg-import-backup-btn')?.addEventListener('click', () => importFileInput?.click());
    importFileInput?.addEventListener('change', async () => {
      const file = importFileInput.files?.[0];
      if (!file) return;
      try {
        if (typeof file.size === 'number' && file.size > MAX_BACKUP_BYTES) {
          throw new Error('Arquivo excede o limite de 2 MB.');
        }
        const text = await file.text();
        const parsed = JSON.parse(text);
        await restoreBackupPayload(parsed);
        const restored = getAppSettings();
        applyThemeFamily?.(restored.themeFamily);
        applyTheme?.(restored.theme === 'dark');
        applyColorblindMode?.(restored.cbSafe);
        applyReduceMotion?.(restored.reduceMotion === 'reduce');
        setTtsRate(restored.ttsRate);
        setLayer?.(restored.layer);
        applyInspectorMode?.(restored.inspectorMode);
        applyCodingMode?.(restored.codingMode);
        applyGeneticCode?.(restored.geneticCode);
        applyAnimSpeedToSelects(restored.animSpeedMult);
        emitSettingsChanged({ restored: true, poeMode: restored.poeMode, showRecentSeqs: restored.showRecentSeqs, translationMode: restored.translationMode });
        syncFormFromLiveState();
        showToast?.('Backup local restaurado com sucesso!', 'fa-check');
      } catch (err) {
        showToast?.(`Falha ao importar backup: ${err?.message || 'JSON inválido'}.`, 'fa-exclamation-triangle');
      } finally {
        importFileInput.value = '';
      }
    });

    $('cfg-clear-data-btn')?.addEventListener('click', async () => {
      const btn = $('cfg-clear-data-btn');
      if (!clearConfirmArmed) {
        clearConfirmArmed = true;
        if (btn) {
          btn.textContent = 'Clique novamente para confirmar limpeza';
          btn.classList.add('is-armed');
        }
        clearConfirmTimer = setTimeout(resetClearArm, 5000);
        return;
      }
      resetClearArm();
      await onClearProgress?.();
      syncFormFromLiveState();
      showToast?.('Progresso, flashcards e notas locais limpos.', 'fa-check');
    });

    const syncPrivacyFields = () => {
      const swEl = $('cfg-telemetry-optout');
      const noteEl = $('cfg-telemetry-note');
      const classEl = $('cfg-class-code');
      const gpcOn = isBrowserPrivacySignalOn();
      const opted = isTelemetryOptedOut();
      if (swEl) {
        swEl.setAttribute('aria-checked', String(opted));
        swEl.classList.toggle('is-on', opted);
      }
      if (noteEl) {
        noteEl.textContent = gpcOn
          ? 'Sinal GPC/DNT ativo no navegador — telemetria automaticamente desativada.'
          : (opted ? 'Telemetria anônima desativada neste navegador (LGPD Opt-Out).' : 'Sem IP bruto ou dados pessoais; respeita GPC/DNT.');
      }
      if (classEl && document.activeElement !== classEl) {
        classEl.value = getClassCode();
      }
    };
    syncPrivacyFields();

    $('cfg-telemetry-optout')?.addEventListener('click', () => {
      const next = !isTelemetryOptedOut();
      setTelemetryOptOut(next);
      syncPrivacyFields();
      showToast?.(next ? 'Telemetria anônima desativada (LGPD).' : 'Telemetria anônima reativada.', 'fa-check');
    });

    $('cfg-class-code')?.addEventListener('change', (e) => {
      const clean = setClassCode(e.target.value);
      e.target.value = clean;
      showToast?.(clean ? `Código de turma definido: ${clean}` : 'Código de turma removido.', 'fa-check');
    });

    const refreshAdminPanel = async () => {
      const statusEl = $('cfg-admin-status');
      const loginBox = $('cfg-admin-login-box');
      const authBox = $('cfg-admin-auth-box');
      if (!statusEl) return;
      try {
        const info = await getAdminStatus();
        if (!info.configured) {
          statusEl.textContent = 'Modo Admin não configurado neste servidor (defina ADMIN_PASSWORD_HASH no .env).';
          if (loginBox) loginBox.hidden = true;
          if (authBox) authBox.hidden = true;
          return;
        }
        if (info.authenticated) {
          statusEl.textContent = info.offlineAuthorized
            ? 'Admin autenticado — Modo Offline 100% autorizado neste dispositivo.'
            : 'Admin autenticado — Modo Offline desativado neste dispositivo.';
          if (loginBox) loginBox.hidden = true;
          if (authBox) authBox.hidden = false;
        } else {
          statusEl.textContent = info.offlineAuthorized
            ? 'Visitante — cache offline autorizado previamente ativo.'
            : 'Visitante (online) — modo offline completo restrito ao Admin.';
          if (loginBox) loginBox.hidden = false;
          if (authBox) authBox.hidden = true;
        }
      } catch {
        statusEl.textContent = 'Servidor indisponível para verificar status administrativo.';
      }
    };

    $('settings-admin-details')?.addEventListener('toggle', (e) => {
      if (e.currentTarget?.open) refreshAdminPanel();
    });

    $('cfg-admin-login-btn')?.addEventListener('click', async () => {
      const pwdInput = $('cfg-admin-password');
      const pwd = pwdInput?.value || '';
      if (!pwd) return;
      try {
        await loginAdmin(pwd);
        if (pwdInput) pwdInput.value = '';
        await refreshAdminPanel();
        showToast?.('Sessão administrativa autenticada.', 'fa-check');
      } catch (err) {
        showToast?.(err?.message || 'Falha no login administrativo.', 'fa-exclamation-triangle');
      }
    });

    $('cfg-admin-offline-enable-btn')?.addEventListener('click', async () => {
      try {
        await authorizeAdminOffline();
        await refreshAdminPanel();
        showToast?.('Modo Offline 100% autorizado e sincronizado com o Service Worker.', 'fa-download');
      } catch (err) {
        showToast?.(err?.message || 'Erro ao autorizar modo offline.', 'fa-exclamation-triangle');
      }
    });

    $('cfg-admin-offline-revoke-btn')?.addEventListener('click', async () => {
      try {
        await revokeAdminOffline();
        await refreshAdminPanel();
        showToast?.('Autorização offline revogada e cache protegido limpo.', 'fa-check');
      } catch (err) {
        showToast?.(err?.message || 'Erro ao revogar modo offline.', 'fa-exclamation-triangle');
      }
    });

    $('cfg-admin-logout-btn')?.addEventListener('click', async () => {
      await logoutAdmin();
      await refreshAdminPanel();
      showToast?.('Sessão administrativa encerrada.', 'fa-check');
    });
    })().catch((err) => { mountPromise = null; throw err; });
    return mountPromise;
  };

  const openModal = async (focusSection = null) => {
    unshelveHost?.(dialog);
    await mountModal();
    syncFormFromLiveState();
    if (!dialog.open) dialog.showModal();
    if (focusSection) {
      const navBtn = dialog.querySelector(`[data-cfg-nav="${focusSection}"]`);
      if (navBtn) {
        navBtn.click();
      } else {
        dialog.querySelector(`[data-cfg-sec="${focusSection}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  openBtn?.addEventListener('click', () => openModal());

  return {
    openModal,
    syncFormFromLiveState
  };
}
