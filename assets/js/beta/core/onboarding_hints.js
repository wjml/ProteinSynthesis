/**
 * assets/js/beta/core/onboarding_hints.js
 * Sugestões sutis e não intrusivas de primeira visita:
 * - Tour interativo completo sugerido na primeira entrada no app
 * - Mini-guia / mini-tour sugerido sutilmente ao entrar pela primeira vez em cada módulo
 */

import { getPref, setPref } from '../store.js';
import { translateElementIfNeeded } from './i18n.js';
import { hydrateIcons } from '../icons.js';

const WELCOME_KEY = 'proteinSynthesis.welcomeTourSeen';
const SEEN_MODS_KEY = 'proteinSynthesis.seenModuleGuides';

const MODULE_LABELS = {
  molecular: 'Síntese & ORFs',
  dogma: 'Dogma Central',
  mendel: 'Genética Mendeliana',
  crispr: 'CRISPR-Cas9 / Cas12a',
  popgen: 'Populações & Melhoramento',
  pedigree: 'Heredogramas & Bayes',
  karyotype: 'Cariótipo & Citogenética',
  research: 'Diagnóstico Molecular',
  regulation: 'Regulação, Epigenética & Reparo',
  clinical: 'Genômica Clínica & NGS'
};

function readSeenModules() {
  try {
    const parsed = JSON.parse(getPref(SEEN_MODS_KEY, '[]'));
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function saveSeenModules(set) {
  try {
    setPref(SEEN_MODS_KEY, JSON.stringify([...set]));
  } catch {}
}

export function createOnboardingHints({ onStartTour, onOpenGuide } = {}) {
  let hostEl = null;
  let activeModuleId = '';

  const ensureHost = () => {
    if (hostEl && hostEl.isConnected) return hostEl;
    hostEl = document.getElementById('ps-onboarding-hint');
    if (!hostEl) {
      hostEl = document.createElement('aside');
      hostEl.id = 'ps-onboarding-hint';
      hostEl.className = 'ps-onboarding-hint';
      hostEl.setAttribute('role', 'region');
      hostEl.setAttribute('aria-live', 'polite');
      hostEl.setAttribute('aria-label', 'Sugestão de guia interativo');
      hostEl.hidden = true;
      document.body.appendChild(hostEl);
    }
    return hostEl;
  };

  const hide = () => {
    if (hostEl) hostEl.hidden = true;
  };

  const markWelcomeSeen = () => setPref(WELCOME_KEY, '1');

  const markModuleSeen = (labId) => {
    if (!labId) return;
    const seen = readSeenModules();
    seen.add(labId);
    saveSeenModules(seen);
  };

  const showWelcomeIfNeeded = () => {
    if (document.body.classList.contains('embed-mode')) return false;
    if (getPref(WELCOME_KEY, '0') === '1') return false;
    const el = ensureHost();
    el.dataset.hintKind = 'welcome';
    el.innerHTML = `<span class="ps-hint-text"><i class="fas fa-compass" aria-hidden="true"></i> <span>Primeira vez aqui? Conheça o app com o Tour Interativo.</span></span><div class="ps-hint-actions"><button type="button" class="beta-btn-primary" id="wb-tour-interactive-btn" data-tour-start="complete"><i class="fas fa-play" aria-hidden="true"></i> Iniciar Tour</button><button type="button" class="beta-btn-mini" data-guide-open="full">Guia Completo</button><button type="button" class="beta-btn-mini" id="ps-hint-dismiss-btn" aria-label="Dispensar sugestão">✕</button></div>`;
    hydrateIcons(el);
    translateElementIfNeeded(el);
    el.hidden = false;

    el.querySelector('#wb-tour-interactive-btn')?.addEventListener('click', () => {
      markWelcomeSeen();
      hide();
      onStartTour?.('complete', activeModuleId || 'molecular');
    });
    el.querySelector('[data-guide-open="full"]')?.addEventListener('click', () => {
      markWelcomeSeen();
      hide();
      onOpenGuide?.('full');
    });
    el.querySelector('#ps-hint-dismiss-btn')?.addEventListener('click', () => {
      markWelcomeSeen();
      hide();
    });
    return true;
  };

  const onEnterModule = (labId) => {
    activeModuleId = labId || '';
    if (!labId || !MODULE_LABELS[labId] || document.body.classList.contains('embed-mode')) return;
    // Se a sugestão global de primeira visita ainda estiver visível, não empilha
    if (getPref(WELCOME_KEY, '0') !== '1') return;
    const seen = readSeenModules();
    if (seen.has(labId)) {
      if (hostEl?.dataset.hintKind === 'module') hide();
      return;
    }
    const label = MODULE_LABELS[labId];
    const el = ensureHost();
    el.dataset.hintKind = 'module';
    el.dataset.hintLab = labId;
    el.innerHTML = `<span class="ps-hint-text"><i class="fas fa-compass" aria-hidden="true"></i> <span>Primeira vez em <strong>${label}</strong>?</span></span><div class="ps-hint-actions"><button type="button" class="beta-btn-mini" data-hint-guide="${labId}">Ver Guia</button><button type="button" class="beta-btn-mini" data-hint-tour="${labId}">Mini-Tour</button><button type="button" class="beta-btn-mini" id="ps-hint-dismiss-btn" aria-label="Dispensar sugestão">✕</button></div>`;
    hydrateIcons(el);
    translateElementIfNeeded(el);
    el.hidden = false;

    el.querySelector('[data-hint-guide]')?.addEventListener('click', () => {
      markModuleSeen(labId);
      hide();
      onOpenGuide?.(labId);
    });
    el.querySelector('[data-hint-tour]')?.addEventListener('click', () => {
      markModuleSeen(labId);
      hide();
      onStartTour?.('module', labId);
    });
    el.querySelector('#ps-hint-dismiss-btn')?.addEventListener('click', () => {
      markModuleSeen(labId);
      hide();
    });
  };

  const resetAll = () => {
    setPref(WELCOME_KEY, '0');
    saveSeenModules(new Set());
    showWelcomeIfNeeded();
  };

  return {
    showWelcomeIfNeeded,
    onEnterModule,
    markWelcomeSeen,
    markModuleSeen,
    resetAll,
    hide
  };
}
