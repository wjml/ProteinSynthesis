/**
 * assets/js/beta/studio_transport.js
 * Motor unificado de transporte e atalhos de teclado para os 5 estúdios moleculares da Beta 2.0
 * (Replicação, Transcrição & Splicing, Ribossomo, Estrutura Proteica 1ª–4ª e Dogma Central).
 * Sincroniza velocidade (0.5×..2×) e preferências ao vivo com o Menu de Configurações Unificado.
 */

export const SPEED_PRESETS = [
  { mult: 0.5, label: '0.5× (Lenta)' },
  { mult: 1, label: '1× (Normal)' },
  { mult: 1.5, label: '1.5× (Ágil)' },
  { mult: 2, label: '2× (Rápida)' }
];

export function clampSpeedMult(mult = 1) {
  const n = Number(mult);
  if (!Number.isFinite(n)) return 1;
  if (n <= 0.65) return 0.5;
  if (n <= 1.25) return 1;
  if (n <= 1.75) return 1.5;
  return 2;
}

export function createStudioTransport({
  rootEl = null,
  isActiveFn = null,
  onTogglePlay = null,
  onStepPrev = null,
  onStepNext = null,
  onReset = null,
  onEscape = null,
  onSpeedChange = null,
  onSettingsChange = null,
  speedSelectEl = null,
  initialSpeedMult = 1
} = {}) {
  let speedMult = clampSpeedMult(initialSpeedMult);

  const isStudioActive = () => {
    if (typeof isActiveFn === 'function') return Boolean(isActiveFn());
    if (!rootEl) return false;
    if (rootEl.tagName === 'DIALOG') return Boolean(rootEl.open);
    return !rootEl.hidden;
  };

  const setSpeedMult = (mult, { notify = true } = {}) => {
    speedMult = clampSpeedMult(mult);
    if (speedSelectEl && speedSelectEl.tagName === 'SELECT') {
      const opts = [...speedSelectEl.options];
      const hasDirect = opts.some(o => Number(o.value) === speedMult);
      if (hasDirect) {
        speedSelectEl.value = String(speedMult);
      } else if (opts.length >= 2 && opts.every(o => Number(o.value) >= 100)) {
        const sorted = opts.map(o => Number(o.value)).sort((a, b) => b - a); // lento (maior ms) -> rápido (menor ms)
        const targetVal = speedMult <= 0.65
          ? sorted[0]
          : (speedMult <= 1.25 ? sorted[Math.floor(sorted.length / 2)] : sorted[sorted.length - 1]);
        speedSelectEl.value = String(targetVal);
      }
    }
    if (notify) onSpeedChange?.(speedMult);
    return speedMult;
  };

  const onKeyDown = (e) => {
    if (!e || !isStudioActive()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if (e.target?.closest?.('.three-stage-host')) return;

    if (e.code === 'Space' || e.key === ' ') {
      if (typeof onTogglePlay === 'function') {
        e.preventDefault();
        onTogglePlay();
      }
    } else if (e.key === 'ArrowLeft') {
      if (typeof onStepPrev === 'function') {
        e.preventDefault();
        onStepPrev();
      }
    } else if (e.key === 'ArrowRight') {
      if (typeof onStepNext === 'function') {
        e.preventDefault();
        onStepNext();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      if (typeof onReset === 'function') {
        e.preventDefault();
        onReset();
      }
    } else if (e.key === 'Escape') {
      if (typeof onEscape === 'function') {
        const handled = onEscape();
        if (handled) e.preventDefault();
      }
    }
  };

  const onSettingsEvent = (ev) => {
    const detail = ev?.detail || {};
    if ('animSpeedMult' in detail) {
      setSpeedMult(detail.animSpeedMult, { notify: true });
    }
    onSettingsChange?.(detail);
  };

  const onSelectChange = () => {
    if (!speedSelectEl) return;
    const val = Number(speedSelectEl.value);
    if (val >= 0.5 && val <= 2) {
      speedMult = clampSpeedMult(val);
      onSpeedChange?.(speedMult);
    } else if (val >= 100 && speedSelectEl.options?.length >= 2) {
      const sorted = [...speedSelectEl.options].map((o) => Number(o.value)).filter((n) => n >= 100).sort((a, b) => b - a);
      const idx = sorted.indexOf(val);
      if (idx !== -1 && sorted.length >= 2) {
        const ratio = idx / (sorted.length - 1);
        speedMult = clampSpeedMult(0.5 + ratio * 1.5);
        onSpeedChange?.(speedMult);
      }
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', onKeyDown);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('beta:settings-changed', onSettingsEvent);
  }
  if (speedSelectEl) {
    speedSelectEl.addEventListener('change', onSelectChange);
  }

  return {
    getSpeedMult: () => speedMult,
    setSpeedMult,
    handleKeyDown: onKeyDown,
    destroy: () => {
      if (typeof document !== 'undefined') document.removeEventListener('keydown', onKeyDown);
      if (typeof window !== 'undefined') window.removeEventListener('beta:settings-changed', onSettingsEvent);
      if (speedSelectEl) speedSelectEl.removeEventListener('change', onSelectChange);
    }
  };
}
