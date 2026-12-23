/**
 * assets/js/beta/audio_synth.js
 * Sonificação Molecular Zero-CDN via Web Audio API (opt-in, respeita reduce-motion).
 * Mapeia nucleotídeos, classes bioquímicas de aminoácidos, forquilha de replicação e dobramento 3D
 * para síntese procedural leve (~4 KB, zero arquivos externos).
 */

import { getPref, setPref } from './store.js';
import { isReducedMotion } from './core/dom_utils.js';

export const SOUND_PREF_KEY = 'proteinSynthesis.soundFx';

export const BASE_FREQS = Object.freeze({
  A: 440.0, // Lá4
  T: 392.0, // Sol4
  U: 392.0, // Sol4
  C: 523.25, // Dó5
  G: 587.33 // Ré5
});

export const AA_VOICE_MAP = Object.freeze({
  apolar: { wave: 'triangle', freq: 329.63, harmonic: 1.5, dur: 0.14 },
  polar: { wave: 'sine', freq: 523.25, harmonic: 2.0, dur: 0.16 },
  basic: { wave: 'sine', freq: 587.33, harmonic: 1.498, dur: 0.15 },
  acid: { wave: 'sawtooth', freq: 293.66, harmonic: 1.06, dur: 0.13 },
  stop: { wave: 'sine', freq: 196.0, harmonic: 0.5, dur: 0.28 }
});

let audioCtx = null;
let masterBus = null;

export function isSoundFxEnabled() {
  if (typeof window === 'undefined') return false;
  if (isReducedMotion()) return false;
  return getPref(SOUND_PREF_KEY, '0') === '1';
}

export function setSoundFxEnabled(enabled) {
  const on = Boolean(enabled);
  setPref(SOUND_PREF_KEY, on ? '1' : '0');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('beta:settings-changed', { detail: { soundFx: on } }));
  }
  return on;
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  } catch {
    return null;
  }
}

function getMasterBus(ctx) {
  if (!ctx) return null;
  if (masterBus && masterBus.ctx === ctx) return masterBus.input;
  try {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    filter.Q.value = 0.7;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 6;
    filter.connect(comp);
    comp.connect(ctx.destination);
    masterBus = { ctx, input: filter };
    return filter;
  } catch {
    return ctx.destination;
  }
}

function playTone({ freq = 440, wave = 'sine', gain = 0.055, dur = 0.12, delay = 0, endFreq = null } = {}) {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    const t0 = ctx.currentTime + Math.max(0, delay);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(60, freq), t0);
    if (endFreq && Number.isFinite(endFreq)) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), t0 + dur);
    }
    const peak = Math.min(0.08, Math.max(0.005, gain));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(getMasterBus(ctx) || ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
    return true;
  } catch {
    return false;
  }
}

export function playBaseClick(base = 'A') {
  if (!isSoundFxEnabled()) return false;
  const f = BASE_FREQS[String(base || 'A').toUpperCase()] || 440;
  return playTone({ freq: f, wave: 'triangle', gain: 0.045, dur: 0.075 });
}

export function playCodonChime(aaClass = 'polar', { isStop = false, isWobble = false } = {}) {
  if (!isSoundFxEnabled()) return false;
  const key = isStop ? 'stop' : (AA_VOICE_MAP[aaClass] ? aaClass : 'polar');
  const v = AA_VOICE_MAP[key];
  playTone({ freq: v.freq, wave: v.wave, gain: key === 'acid' ? 0.032 : 0.055, dur: v.dur });
  if (isWobble && !isStop) {
    playTone({ freq: v.freq * v.harmonic, wave: 'sine', gain: 0.028, dur: v.dur * 0.85, delay: 0.035 });
  }
  return true;
}

export function playReplicationTick(kind = 'step') {
  if (!isSoundFxEnabled()) return false;
  if (kind === 'at') {
    playTone({ freq: 520, wave: 'triangle', gain: 0.035, dur: 0.045, delay: 0 });
    playTone({ freq: 580, wave: 'triangle', gain: 0.035, dur: 0.045, delay: 0.045 });
  } else if (kind === 'gc') {
    playTone({ freq: 540, wave: 'triangle', gain: 0.032, dur: 0.04, delay: 0 });
    playTone({ freq: 600, wave: 'triangle', gain: 0.032, dur: 0.04, delay: 0.038 });
    playTone({ freq: 660, wave: 'triangle', gain: 0.032, dur: 0.04, delay: 0.076 });
  } else if (kind === 'mismatch') {
    playTone({ freq: 233, wave: 'sawtooth', gain: 0.035, dur: 0.11, delay: 0 });
    playTone({ freq: 220, wave: 'sawtooth', gain: 0.035, dur: 0.11, delay: 0.09 });
  } else if (kind === 'proofread') {
    playTone({ freq: 392, wave: 'sine', gain: 0.045, dur: 0.09, delay: 0 });
    playTone({ freq: 523.25, wave: 'sine', gain: 0.05, dur: 0.14, delay: 0.08 });
  } else {
    playTone({ freq: 480, wave: 'sine', gain: 0.035, dur: 0.055, endFreq: 560 });
  }
  return true;
}

export function playFoldingChord(foldedPct = 100) {
  if (!isSoundFxEnabled()) return false;
  const ratio = Math.max(0, Math.min(1, Number(foldedPct) / 100));
  const root = 261.63 + ratio * 65.4;
  playTone({ freq: root, wave: 'sine', gain: 0.04, dur: 0.22, delay: 0 });
  playTone({ freq: root * (1.2 + ratio * 0.05), wave: 'triangle', gain: 0.032, dur: 0.22, delay: 0.04 });
  if (ratio >= 0.75) {
    playTone({ freq: root * 1.5, wave: 'sine', gain: 0.035, dur: 0.26, delay: 0.08 });
  }
  return true;
}

export function playSpliceSnip() {
  if (!isSoundFxEnabled()) return false;
  playTone({ freq: 880, wave: 'triangle', gain: 0.03, dur: 0.045, endFreq: 320 });
  playTone({ freq: 587.33, wave: 'sine', gain: 0.04, dur: 0.09, delay: 0.045 });
  return true;
}

export function playHydropathyNote(kdScore = 0) {
  if (!isSoundFxEnabled()) return false;
  const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
  const norm = Math.max(0, Math.min(1, (Number(kdScore) + 4.5) / 9.0));
  const idx = Math.min(pentatonic.length - 1, Math.floor((1 - norm) * pentatonic.length));
  return playTone({ freq: pentatonic[idx], wave: 'sine', gain: 0.038, dur: 0.11 });
}

export function playScrubDetent() {
  if (!isSoundFxEnabled()) return false;
  return playTone({ freq: 680, wave: 'sine', gain: 0.018, dur: 0.022 });
}

export function playGelPulse(bp = 200) {
  if (!isSoundFxEnabled()) return false;
  const freq = Math.max(180, Math.min(960, 1200 - Math.log10(Math.max(10, Number(bp) || 200)) * 280));
  return playTone({ freq, wave: 'triangle', gain: 0.032, dur: 0.07 });
}

export function triggerHaptic(pattern = 8) {
  if (!isSoundFxEnabled() || typeof navigator === 'undefined') return false;
  try {
    return Boolean(navigator.vibrate?.(pattern));
  } catch {
    return false;
  }
}
