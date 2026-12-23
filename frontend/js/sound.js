/**
 * Lightweight Web Audio API sound effects (zero external audio downloads).
 * Supports instant Mute/Unmute persisted in sessionStorage.
 */

const MUTE_KEY = 'iplArena_muted';
let audioCtx = null;

function getCtx() {
  if (isMuted()) return null;
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isMuted() {
  return sessionStorage.getItem(MUTE_KEY) === '1';
}

export function setMuted(muted) {
  sessionStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  return Boolean(muted);
}

export function toggleMuted() {
  return setMuted(!isMuted());
}

function tone(freq, durationMs = 110, type = 'sine', volume = 0.08, delayMs = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const start = ctx.currentTime + delayMs / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationMs / 1000);
}

export function playBidSound() {
  tone(660, 90, 'triangle', 0.09, 0);
  tone(880, 110, 'triangle', 0.07, 65);
}

export function playTickSound() {
  tone(520, 55, 'sine', 0.045, 0);
}

export function playSoldSound() {
  tone(523.25, 130, 'triangle', 0.1, 0);
  tone(659.25, 130, 'triangle', 0.1, 95);
  tone(783.99, 260, 'triangle', 0.11, 190);
}

export function playUnsoldSound() {
  tone(330, 160, 'sine', 0.08, 0);
  tone(262, 220, 'sine', 0.07, 130);
}
