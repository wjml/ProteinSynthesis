/**
 * assets/js/beta/core/projector.js
 * Controlador de Aparência, Tema (Claro/Escuro), Paleta Daltônica (Okabe-Ito),
 * Movimento Reduzido, Modo Projetor e Cortina de Gabarito.
 */

import { getPref, setPref } from '../store.js';
import { hydrateIconEl } from '../icons.js';
import { emitSettingsChanged } from '../settings_modal.js';

const $ = (id) => document.getElementById(id);

export const THEME_FAMILIES = {
  editorial: { name: 'BioAteliê', light: 'Claro (Marfim)', dark: 'Escuro (Grafite)' },
  dracula: { name: 'Tepes Dusk', light: 'Claro (Alucard)', dark: 'Escuro (Dracula)' },
  nordic: { name: 'Nordic Lab', light: 'Claro (Polar)', dark: 'Escuro (Aurora)' },
  luxe: { name: 'Maison Luxe', light: 'Claro (Alabastro)', dark: 'Escuro (Veludo)' },
  psychedelic: { name: 'Acid Prism', light: 'Claro (Pop Solar)', dark: 'Escuro (Neon Rave)' },
  oscillo: { name: 'OsciloLab', light: 'Claro (Milimetrado)', dark: 'Escuro (Fósforo)' }
};

export function createDisplayController({ onThemeChange, onColorblindChange } = {}) {
  const applyThemeFamily = (family = 'editorial') => {
    const fam = Object.prototype.hasOwnProperty.call(THEME_FAMILIES, family) ? family : 'editorial';
    document.body.setAttribute('data-theme-family', fam);
    setPref('proteinSynthesis.themeFamily', fam);
    onThemeChange?.(document.body.classList.contains('dark-theme'), fam);
    emitSettingsChanged({ themeFamily: fam });
    return fam;
  };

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

  let laserBound = false;

  const applyLaserMode = (enabled) => {
    const flag = Boolean(enabled) && document.body.classList.contains('projector-mode');
    document.body.classList.toggle('projector-laser', flag);
    const btn = $('projector-remote-laser');
    if (btn) {
      btn.setAttribute('aria-pressed', String(flag));
      btn.classList.toggle('active', flag);
      btn.classList.toggle('is-laser-on', flag);
      btn.textContent = flag ? '● Laser ativo (L)' : 'Laser (L)';
    }
  };

  const ensureProjectorRemote = () => {
    let bar = $('projector-remote');
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = 'projector-remote';
    bar.className = 'projector-remote';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Controles do Modo Projetor');
    bar.hidden = true;

    const curtainBtn = document.createElement('button');
    curtainBtn.type = 'button';
    curtainBtn.id = 'projector-remote-curtain';
    curtainBtn.className = 'beta-btn-mini';
    curtainBtn.setAttribute('aria-pressed', 'false');
    curtainBtn.title = 'Alternar Cortina de Gabarito (atalho R)';
    curtainBtn.textContent = 'Cortina (R)';
    curtainBtn.addEventListener('click', () => {
      applyAnswerCurtain(!document.body.classList.contains('projector-curtain'));
    });

    const laserBtn = document.createElement('button');
    laserBtn.type = 'button';
    laserBtn.id = 'projector-remote-laser';
    laserBtn.className = 'beta-btn-mini';
    laserBtn.setAttribute('aria-pressed', 'false');
    laserBtn.title = 'Alternar Ponteiro Laser de Clique (atalho L)';
    laserBtn.textContent = 'Laser (L)';
    laserBtn.addEventListener('click', () => {
      applyLaserMode(!document.body.classList.contains('projector-laser'));
    });

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.id = 'projector-remote-exit';
    exitBtn.className = 'beta-btn-mini';
    exitBtn.title = 'Sair do Modo Projetor (atalho P)';
    exitBtn.textContent = 'Sair (P)';
    exitBtn.addEventListener('click', () => applyProjectorMode(false));

    bar.append(curtainBtn, laserBtn, exitBtn);
    document.body.appendChild(bar);

    if (!laserBound) {
      laserBound = true;
      document.addEventListener('click', (e) => {
        if (!document.body.classList.contains('projector-mode') || !document.body.classList.contains('projector-laser')) return;
        if (e.target.closest?.('#projector-remote')) return;
        const ring = document.createElement('span');
        ring.className = 'projector-laser-ripple';
        ring.setAttribute('aria-hidden', 'true');
        ring.style.left = `${e.clientX}px`;
        ring.style.top = `${e.clientY}px`;
        document.body.appendChild(ring);
        setTimeout(() => ring.remove(), 700);
      });
    }
    return bar;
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
    const remCurtain = $('projector-remote-curtain');
    if (remCurtain) {
      remCurtain.setAttribute('aria-pressed', String(flag));
      remCurtain.classList.toggle('active', flag);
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
    if (flag) {
      const remote = ensureProjectorRemote();
      remote.hidden = false;
      applyAnswerCurtain(getPref('proteinSynthesis.answerCurtain', '0') === '1');
    } else {
      applyLaserMode(false);
      applyAnswerCurtain(false);
      const remote = $('projector-remote');
      if (remote) remote.hidden = true;
    }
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
    applyThemeFamily,
    applyColorblindMode,
    applyReduceMotion,
    applyAnswerCurtain,
    applyLaserMode,
    applyProjectorMode,
    bindTopbarControls
  };
}
