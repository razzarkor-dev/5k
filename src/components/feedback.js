// Sound + vibration cues. iOS only allows audio after a user tap, so call unlockAudio() from a tap handler.
let ctx = null;

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* no audio */ }
}

/** Short beep(s). */
export function beep({ freq = 880, ms = 180, times = 1, gap = 120 } = {}) {
  if (!ctx) return;
  try {
    let t = ctx.currentTime;
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + ms / 1000 + 0.02);
      t += (ms + gap) / 1000;
    }
  } catch { /* ignore */ }
}

export function buzz(pattern = [200, 100, 200]) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

export function cue(kind = 'end') {
  if (kind === 'run') { beep({ freq: 1046, times: 2 }); buzz([300, 100, 300]); }
  else if (kind === 'walk') { beep({ freq: 660, times: 1, ms: 400 }); buzz([500]); }
  else { beep({ freq: 880, times: 3 }); buzz([200, 100, 200, 100, 200]); }
}

/** Screen wake lock (where supported). Returns a release() function. */
export async function keepAwake() {
  let lock = null;
  const request = async () => {
    try { if ('wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen'); }
    catch { /* not allowed */ }
  };
  await request();
  const onVis = () => { if (document.visibilityState === 'visible') request(); };
  document.addEventListener('visibilitychange', onVis);
  return () => {
    document.removeEventListener('visibilitychange', onVis);
    try { lock?.release(); } catch { /* ignore */ }
  };
}

export function fmtClock(totalSec) {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
