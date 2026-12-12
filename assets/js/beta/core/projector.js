/**
 * assets/js/beta/core/projector.js
 * Controlador de Aparência, Tema (Claro/Escuro), Paleta Daltônica (Okabe-Ito),
 * Movimento Reduzido, Modo Projetor e Cortina de Gabarito.
 */

import { getPref, setPref } from '../store.js';
import { hydrateIconEl } from '../icons.js';
import { emitSettingsChanged } from '../settings_modal.js';

const $ = (id) => document.getElementById(id);

export function createDisplayController({ onThemeChange, onColorblindChange } = {}) {
  const applyTheme = (isDark) => {
    document.body.classList.toggle('dark-theme', isDark);
    const btn = $('beta-theme-toggle');
    const icon = $('beta-theme-icon');
    const label = $('beta-theme-label');
    if (btn) btn.setAttribute('aria-pressed', String(isDark));
    if (icon) {
      icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
      hydrateIconEl(icon);
    }
    if (label) label.textContent = isDark ? 'Claro' : 'Escuro';
    setPref('proteinSynthesis.theme', isDark ? 'dark' : 'light');
    onThemeChange?.(isDark);
  };

  const applyColorblindMode = (enabled) => {
    const flag = Boolean(enabled);
    document.body.classList.toggle('cb-safe', flag);
    const btn = $('beta-cb-toggle');
    if (btn) btn.setAttribute('aria-pressed', String(flag));
    setPref('proteinSynthesis.cbSafe', flag ? '1' : '0');
    onColorblindChange?.(flag);
    emitSettingsChanged({ cbSafe: flag });
  };

  const applyReduceMotion = (enabled) => {
    const flag = Boolean(enabled);
    document.body.classList.toggle('reduce-motion', flag);
    setPref('proteinSynthesis.reduceMotion', flag ? 'reduce' : 'system');
    emitSettingsChanged({ reduceMotion: flag ? 'reduce' : 'system' });
  };

  const applyAnswerCurtain = (enabled) => {
    const flag = Boolean(enabled);
    document.body.classList.toggle('projector-curtain', flag);
    const btn = $('beta-curtain-btn');
    const icon = $('beta-curtain-icon');
    if (btn) btn.setAttribute('aria-pressed', String(flag));
    if (icon) {
      icon.className = flag ? 'fas fa-eye-slash' : 'fas fa-eye';
      hydrateIconEl(icon);
    }
    setPref('proteinSynthesis.answerCurtain', flag ? '1' : '0');
  };

  const applyProjectorMode = (enabled) => {
    const flag = Boolean(enabled);
    document.body.classList.toggle('projector-mode', flag);
    const btn = $('beta-projector-btn');
    if (btn) btn.setAttribute('aria-pressed', String(flag));
    const curtainBtn = $('beta-curtain-btn');
    if (curtainBtn) curtainBtn.hidden = !flag;
    if (!flag) applyAnswerCurtain(false);
    else applyAnswerCurtain(getPref('proteinSynthesis.answerCurtain', '0') === '1');
    setPref('proteinSynthesis.projectorMode', flag ? '1' : '0');
  };

  const bindTopbarControls = () => {
    $('beta-theme-toggle')?.addEventListener('click', () => {
      applyTheme(!document.body.classList.contains('dark-theme'));
    });
    $('beta-cb-toggle')?.addEventListener('click', () => {
      applyColorblindMode(!document.body.classList.contains('cb-safe'));
    });
    $('beta-projector-btn')?.addEventListener('click', () => {
      applyProjectorMode(!document.body.classList.contains('projector-mode'));
    });
    $('beta-curtain-btn')?.addEventListener('click', () => {
      applyAnswerCurtain(!document.body.classList.contains('projector-curtain'));
    });
    $('beta-to-classic')?.addEventListener('click', () => setPref('proteinSynthesis.uiMode', 'classic'));
  };

  return {
    applyTheme,
    applyColorblindMode,
    applyReduceMotion,
    applyAnswerCurtain,
    applyProjectorMode,
    bindTopbarControls
  };
}
