// Countdown for isometric (kind: 'time') sets. Timestamp-based like the rest and run timers:
// state = { prepAt, seconds, pausedAt, pausedTotal } → position at any `now`.

export const HOLD_PREP_SEC = 3;        // "מוכן?" 3-2-1 before the hold starts
export const HOLD_STEP_SEC = 5;        // +5 / -5 buttons on the set row
export const HOLD_MIN_SEC = 5;         // never below this
export const HOLD_PAIN_CUT_SEC = 10;   // knee pain above the limit → next set 10 s shorter
export const HOLD_WARN_LAST_SEC = 3;   // beep every second + coral ring in the last 3 s

/** Where the hold is at `now`: prep (3-2-1), hold, or done. Pausing freezes everything. */
export function holdPosition(state, now = Date.now()) {
  const at = state.pausedAt ?? now;
  const sinceStart = (at - state.prepAt - (state.pausedTotal || 0)) / 1000;
  const elapsed = sinceStart - HOLD_PREP_SEC; // seconds held
  if (elapsed < 0) return { phase: 'prep', prepLeft: Math.ceil(-elapsed), elapsed: 0, remaining: state.seconds };
  if (elapsed >= state.seconds) return { phase: 'done', prepLeft: 0, elapsed: state.seconds, remaining: 0 };
  return { phase: 'hold', prepLeft: 0, elapsed, remaining: state.seconds - elapsed };
}

/** Wall-clock time the hold ends (for the lock-screen notification); null while paused. */
export function holdEndAt(state) {
  if (state.pausedAt) return null;
  return state.prepAt + (state.pausedTotal || 0) + (HOLD_PREP_SEC + state.seconds) * 1000;
}

export function pauseHold(state, now = Date.now()) {
  return state.pausedAt ? state : { ...state, pausedAt: now };
}
export function resumeHold(state, now = Date.now()) {
  if (!state.pausedAt) return state;
  return { ...state, pausedTotal: (state.pausedTotal || 0) + (now - state.pausedAt), pausedAt: null };
}

export const clampHold = (sec) => Math.max(HOLD_MIN_SEC, Math.round(sec));
