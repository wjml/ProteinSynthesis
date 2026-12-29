/**
 * assets/js/beta/core/projector.js
 * Controlador de Aparência, Tema (Claro/Escuro), Paleta Daltônica (Okabe-Ito),
 * Movimento Reduzido, Modo Projetor e Cortina de Gabarito.
 */

import { getPref, setPref } from '../store.js';
import { hydrateIconEl } from '../icons.js';
import { emitSettingsChanged } from '../settings_modal.js';
import { $ } from './dom_utils.js';

export const THEME_FAMILIES = {
  editorial: { name: 'BioAteliê', light: 'Claro (Marfim)', dark: 'Escuro (Grafite)', themeColor: { light: '#0f766e', dark: '#0d1117' } },
  dracula: { name: 'Tepes Dusk', light: 'Claro (Alucard)', dark: 'Escuro (Dracula)', themeColor: { light: '#6d28d9', dark: '#1e1f29' } },
  nordic: { name: 'Nordic Lab', light: 'Claro (Polar)', dark: 'Escuro (Aurora)', themeColor: { light: '#2b5b84', dark: '#1e2430' } },
  luxe: { name: 'Maison Luxe', light: 'Claro (Alabastro)', dark: 'Escuro (Veludo)', themeColor: { light: '#7a283b', dark: '#120f12' } },
  psychedelic: { name: 'Acid Prism', light: 'Claro (Pop Solar)', dark: 'Escuro (Neon Rave)', themeColor: { light: '#b8007a', dark: '#0c041c' } },
  oscillo: { name: 'OsciloLab', light: 'Claro (Milimetrado)', dark: 'Escuro (Fósforo)', themeColor: { light: '#b53808', dark: '#06110b' } }
};

export function createDisplayController({ onThemeChange, onColorblindChange } = {}) {
  const syncMetaThemeColor = () => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const fam = document.body.getAttribute('data-theme-family') || 'editorial';
    const isDark = document.body.classList.contains('dark-theme');
    const entry = THEME_FAMILIES[fam] || THEME_FAMILIES.editorial;
    const color = isDark ? entry.themeColor.dark : entry.themeColor.light;
    if (color) meta.setAttribute('content', color);
  };

  const applyThemeFamily = (family = 'editorial') => {
    const fam = Object.prototype.hasOwnProperty.call(THEME_FAMILIES, family) ? family : 'editorial';
    document.body.setAttribute('data-theme-family', fam);
    setPref('proteinSynthesis.themeFamily', fam);
    syncMetaThemeColor();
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
    syncMetaThemeColor();
    onThemeChange?.(isDark);
  };

  const applyColorblindMode = (enabled) => {
    const flag = Boolean(enabled);
    document.body.classList.toggle('cb-safe', flag);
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

  const getTopOpenDialog = () => {
    const openDlgs = document.querySelectorAll('dialog[open]');
    return openDlgs.length ? openDlgs[openDlgs.length - 1] : null;
  };

  const syncProjectorOverlayHost = () => {
    const remote = $('projector-remote');
    if (!remote) return;
    const isProj = document.body.classList.contains('projector-mode');
    const host = isProj ? (getTopOpenDialog() || document.body) : document.body;
    if (remote.parentElement !== host) host.appendChild(remote);
  };

  let dialogHooksBound = false;
  const ensureDialogProjectorHooks = () => {
    if (dialogHooksBound || typeof MutationObserver === 'undefined') return;
    dialogHooksBound = true;
    const obs = new MutationObserver(() => {
      if (!document.body.classList.contains('projector-mode')) return;
      syncProjectorOverlayHost();
      if (document.body.classList.contains('projector-curtain')) {
        applyAnswerCurtain(true);
      }
    });
    document.querySelectorAll('dialog').forEach((dlg) => {
      obs.observe(dlg, { attributes: true, attributeFilter: ['open'] });
    });
    document.addEventListener('close', () => {
      syncProjectorOverlayHost();
    }, true);
  };

  const ensureProjectorRemote = () => {
    ensureDialogProjectorHooks();
    let bar = $('projector-remote');
    if (bar) {
      syncProjectorOverlayHost();
      return bar;
    }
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
    (getTopOpenDialog() || document.body).appendChild(bar);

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
        (getTopOpenDialog() || document.body).appendChild(ring);
        setTimeout(() => ring.remove(), 700);
      });
    }
    return bar;
  };

  const CURTAIN_TARGETS_SEL = [
    '.docente-answer-key', '#eval-feedback', '#atlas-qc-fb', '#eval-hint',
    '#case-step-feedback', '#enem-result-box', '#ribo-cp-fb', '#tx-cp-fb',
    '#repl-cp-fb', '.repl-cp-fb', '#dogma-cp-fb', '#prot-cp-fb', '#prot-poe-fb',
    '#prot-hbs-poe-fb', '#lac-poe-fb', '#ribo-game-fb', '#pedigree-guess-fb',
    '.three-inspector-card', '#wb-mutation-badge', '.mutation-badge',
    '.aa-mut-detail', '#wb-track-rna', '#wb-protein-grid', '.punnett-cell:not(.punnett-head)'
  ].join(', ');

  const applyAnswerCurtain = (enabled) => {
    const flag = Boolean(enabled);
    document.body.classList.toggle('projector-curtain', flag);
    if (flag) {
      document.querySelectorAll(CURTAIN_TARGETS_SEL).forEach((el) => {
        el.inert = true;
        el.setAttribute('aria-hidden', 'true');
        el.dataset.curtainInert = '1';
      });
    } else {
      document.querySelectorAll('[data-curtain-inert="1"]').forEach((el) => {
        el.inert = false;
        el.removeAttribute('aria-hidden');
        delete el.dataset.curtainInert;
      });
    }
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
      if (remote) {
        remote.hidden = true;
        if (remote.parentElement !== document.body) document.body.appendChild(remote);
      }
    }
    setPref('proteinSynthesis.projectorMode', flag ? '1' : '0');
  };

  const bindTopbarControls = () => {
    $('beta-theme-toggle')?.addEventListener('click', () => {
      applyTheme(!document.body.classList.contains('dark-theme'));
    });
    $('beta-projector-btn')?.addEventListener('click', () => {
      applyProjectorMode(!document.body.classList.contains('projector-mode'));
    });
    $('beta-curtain-btn')?.addEventListener('click', () => {
      applyAnswerCurtain(!document.body.classList.contains('projector-curtain'));
    });
    $('beta-to-classic')?.addEventListener('click', () => setPref('proteinSynthesis.uiMode', 'classic'));
    const syncOfflineBadge = () => {
      const badge = $('beta-offline-badge');
      if (badge) badge.hidden = navigator.onLine !== false;
    };
    syncOfflineBadge();
    window.addEventListener('offline', syncOfflineBadge);
    window.addEventListener('online', syncOfflineBadge);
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
