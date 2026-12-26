/**
 * Observatory Horological Audio Engine (Pure Web Audio API)
 *
 * Subtle mechanical timepiece & celestial harmonic chimes for tactile feedback.
 * Default MUTED, persisted in localStorage, 100% safe in SSR / headless / restricted autoplay environments.
 */

const STORAGE_KEY = 'mys_observatory_audio_enabled';

let audioCtx: AudioContext | null = null;
let cachedEnabled: boolean | null = null;

function readStoredState(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeStoredState(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!isAudioEnabled()) return null;

  try {
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;

    if (!audioCtx || audioCtx.state === 'closed') {
      audioCtx = new AudioCtxCtor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {
        // Autoplay policy may keep context suspended until user gesture
      });
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function isAudioEnabled(): boolean {
  if (cachedEnabled === null) {
    cachedEnabled = readStoredState();
  }
  return cachedEnabled;
}

export function setAudioEnabled(on: boolean): void {
  cachedEnabled = Boolean(on);
  writeStoredState(cachedEnabled);
  if (cachedEnabled) {
    // Warm up context gently on explicit user toggle
    getAudioContext();
  }
}

export function toggleAudio(): boolean {
  const next = !isAudioEnabled();
  setAudioEnabled(next);
  if (next) {
    playDialTick();
  }
  return next;
}

/**
 * Helper to synthesize a damped horological chime partial (brass/crystal envelope).
 */
function schedulePartial(
  ctx: AudioContext,
  freqHz: number,
  startTime: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine',
  detuneCents = 0,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqHz, startTime);
  if (detuneCents !== 0) {
    osc.detune.setValueAtTime(detuneCents, startTime);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.02);
}

let lastTickMs = 0;

/**
 * Crisp Swiss escapement dial click for time scrubber ticks & micro-adjustments.
 */
export function playDialTick(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const nowMs = performance.now();
  if (nowMs - lastTickMs < 38) return; // Throttle rapid slider scrubbing
  lastTickMs = nowMs;

  try {
    const t = ctx.currentTime;
    // Soft brass mechanical escapement click: short filtered sine transient
    schedulePartial(ctx, 1860, t, 0.028, 0.024, 'triangle');
    schedulePartial(ctx, 3720, t, 0.016, 0.011, 'sine');
  } catch {
    // Ignore transient audio scheduling failures
  }
}

/**
 * Warm fifth + ninth celestial harp-brass bloom when entering the Atlas Studio.
 */
export function playRevealChord(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t = ctx.currentTime;
    const notes = [293.66, 440.0, 554.37, 659.25]; // D4 - A4 - C#5 - E5 (Dmaj9 luminous open chord)
    notes.forEach((freq, idx) => {
      const onset = t + idx * (prefersReducedMotion() ? 0.02 : 0.065);
      schedulePartial(ctx, freq, onset, 1.35, 0.024, 'sine');
      schedulePartial(ctx, freq * 2, onset, 0.55, 0.006, 'triangle');
    });
  } catch {
    // Ignore audio errors
  }
}

/**
 * Subtle resonant brass lock chime when focusing or locking onto a destination city.
 */
export function playCityLock(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t = ctx.currentTime;
    schedulePartial(ctx, 587.33, t, 0.34, 0.022, 'sine'); // D5
    schedulePartial(ctx, 880.0, t + 0.055, 0.42, 0.018, 'sine'); // A5
    schedulePartial(ctx, 1760.0, t + 0.055, 0.16, 0.005, 'triangle');
  } catch {
    // Ignore audio errors
  }
}

/**
 * Sweeping horological spin cadence followed by a warm landing chime for the Globe Spin ritual.
 */
export function playGlobeSpin(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t = ctx.currentTime;
    // Ascending decelerating escapement clicks simulating a spinning brass armillary ring
    const offsets = [0.0, 0.07, 0.15, 0.25, 0.37, 0.52, 0.71, 0.94];
    offsets.forEach((offset, idx) => {
      const freq = 980 + idx * 95;
      schedulePartial(ctx, freq, t + offset, 0.032, 0.014, 'triangle');
    });
    // Landing crystalline chime at ~1.18s
    schedulePartial(ctx, 523.25, t + 1.16, 0.65, 0.024, 'sine'); // C5
    schedulePartial(ctx, 783.99, t + 1.21, 0.72, 0.02, 'sine'); // G5
  } catch {
    // Ignore audio errors
  }
}

/**
 * Clean dual-harmonic flick when toggling a Life Lens or 3D/2D view mode.
 */
export function playLensSwitch(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const t = ctx.currentTime;
    schedulePartial(ctx, 698.46, t, 0.12, 0.018, 'sine'); // F5
    schedulePartial(ctx, 1046.5, t + 0.03, 0.18, 0.013, 'sine'); // C6
  } catch {
    // Ignore audio errors
  }
}
