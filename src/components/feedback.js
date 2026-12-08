// Sound cues (Web Audio). iOS only plays audio after a user tap → call unlockAudio() from a tap handler
// ("יאללה, מתחילים", ✓, start run). The iPhone silent switch mutes these sounds.
// No vibration: iOS Safari does not support navigator.vibrate.
let ctx = null;

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    // A silent blip fully unlocks output on iOS.
    const o = ctx.createOscillator(); const g = ctx.createGain();
    g.gain.value = 0.0001; o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.01);
  } catch { /* no audio */ }
}

/** One tone with a soft attack and exponential decay. */
function tone(freq, start, dur, { type = 'sine', peak = 0.35 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(start);
  o.stop(start + dur + 0.03);
}

// ---- Tunable cue shapes ----
const DING = { freq: 1318.5, dur: 0.9 };              // end of rest: one bell-like "ding" (E6 + overtone)
const RUN_CUE = [{ f: 784, at: 0 }, { f: 1175, at: 0.16 }]; // to running: two rising notes (G5 → D6)
const WALK_CUE = [{ f: 659, at: 0, dur: 0.45 }, { f: 494, at: 0.3, dur: 0.6 }]; // to walking: two falling, softer
const END_CUE = [0, 0.18, 0.36];                       // end of run / hold: three dings
const TICK = { freq: 880, dur: 0.12 };                 // hold timer: 3-2-1 and the last 3 seconds

export function cue(kind = 'end') {
  if (!ctx) return;
  try {
    const t = ctx.currentTime + 0.02;
    if (kind === 'tick') {
      tone(TICK.freq, t, TICK.dur, { type: 'triangle', peak: 0.35 });
    } else if (kind === 'rest' || kind === 'ding') {
      tone(DING.freq, t, DING.dur);
      tone(DING.freq * 2.01, t, DING.dur * 0.5, { peak: 0.08 });
    } else if (kind === 'run') {
      RUN_CUE.forEach(({ f, at }) => tone(f, t + at, 0.28, { type: 'triangle', peak: 0.4 }));
    } else if (kind === 'walk') {
      WALK_CUE.forEach(({ f, at, dur }) => tone(f, t + at, dur, { peak: 0.3 }));
    } else {
      END_CUE.forEach((at) => tone(DING.freq, t + at, 0.5));
    }
  } catch { /* ignore */ }
}

export function fmtClock(totalSec) {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
