// Run session → timed segments, and human-readable descriptions.

/**
 * Build the segment list for a run slot.
 * intervals: warmup walk, then reps × (run, walk) without the trailing walk, then cooldown.
 * continuous: warmup, one run, cooldown.
 * timeTrial / race: warmup, an open-ended run (stopwatch), cooldown.
 */
export function buildSegments(run, warmupMin = 5, cooldownMin = 5) {
  if (!run) return [];
  const segs = [];
  if (warmupMin) segs.push({ kind: 'warmup', label: 'חימום בהליכה', sec: warmupMin * 60 });
  if (run.type === 'intervals') {
    for (let i = 1; i <= run.reps; i++) {
      segs.push({ kind: 'run', label: 'רוץ', sec: run.runMin * 60, cycle: i, cycles: run.reps });
      if (i < run.reps) segs.push({ kind: 'walk', label: 'הלך', sec: run.walkMin * 60, cycle: i, cycles: run.reps });
    }
  } else if (run.type === 'continuous') {
    segs.push({ kind: 'run', label: 'רוץ', sec: run.runMin * 60, cycle: 1, cycles: 1 });
  } else {
    segs.push({ kind: 'run', label: run.type === 'race' ? 'מרוץ' : 'רוץ 5 ק"מ', sec: null, cycle: 1, cycles: 1 });
  }
  if (cooldownMin) segs.push({ kind: 'cooldown', label: 'קירור בהליכה', sec: cooldownMin * 60 });
  return segs;
}

export function describeRun(run) {
  if (!run) return '';
  if (run.type === 'intervals') return `${run.reps} × (ריצה ${run.runMin} דק' / הליכה ${run.walkMin} דק')`;
  if (run.type === 'continuous') return `${run.runMin} דק' ריצה ${run.label || 'רציפה'}`;
  if (run.type === 'timeTrial') return run.label || `ניסיון ${run.distanceKm} ק"מ`;
  if (run.type === 'race') return `${run.label || 'מרוץ'} ${run.distanceKm} ק"מ`;
  return '';
}

/** Longest continuous running block in minutes (null for open-ended runs). */
export function continuousRunMin(run) {
  if (!run) return null;
  if (run.type === 'intervals' || run.type === 'continuous') return run.runMin;
  return null;
}

/** Total planned running minutes (null for open-ended runs). */
export function totalRunMin(run) {
  if (!run) return null;
  if (run.type === 'intervals') return run.reps * run.runMin;
  if (run.type === 'continuous') return run.runMin;
  return null;
}

/**
 * Future segment changes from `now`, as absolute timestamps — used to schedule lock-screen notifications.
 * [{ at, index (segment that starts), kind: 'run'|'walk'|'warmup'|'cooldown'|'end', seg }]
 * Stops at an open-ended segment (its end isn't known until "סיימתי"). Empty while paused.
 */
export function upcomingTransitions(segs, t, now) {
  if (!t?.startedAt || t.pausedAt) return [];
  const base = t.startedAt + (t.pausedTotal || 0);
  const out = [];
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    const len = segs[i].sec ?? t.openRunSec;
    if (len == null) break;
    acc += len;
    const at = base + acc * 1000;
    if (at <= now) continue;
    const next = segs[i + 1] || null;
    out.push({ at, index: i + 1, kind: next ? next.kind : 'end', seg: next });
  }
  return out;
}

/** Notification text for a transition. */
export function transitionText(tr) {
  if (tr.kind === 'end') return { title: 'סיימת! כל הכבוד', body: 'פותחים את האפליקציה לרישום הריצה' };
  const s = tr.seg;
  const len = s.sec ? ` ${Math.floor(s.sec / 60)}:${String(s.sec % 60).padStart(2, '0')}` : '';
  const round = s.cycles > 1 ? `סבב ${s.cycle} מתוך ${s.cycles}` : '';
  if (s.kind === 'run') return { title: `רוץ!${len}`, body: round || s.label };
  if (s.kind === 'walk') return { title: `הליכה${len}`, body: round };
  return { title: `${s.label}${len}`, body: '' };
}

/**
 * Where are we in the run? Pure and timestamp-based, so it is correct after the screen sleeps.
 * t = { startedAt, pausedAt|null, pausedTotal (ms), openRunSec|null } ; now = Date.now()
 * An open-ended segment (sec: null) lasts until openRunSec is set ("סיימתי").
 */
export function timerPosition(segs, t, now) {
  if (!t || !t.startedAt) return { index: 0, elapsed: 0, segElapsed: 0, segRemaining: segs[0]?.sec ?? null, finished: false };
  const elapsed = Math.max(0, ((t.pausedAt ?? now) - t.startedAt - (t.pausedTotal || 0)) / 1000);
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    const len = segs[i].sec ?? t.openRunSec ?? Infinity;
    if (elapsed < acc + len) {
      return {
        index: i,
        elapsed,
        segElapsed: elapsed - acc,
        segRemaining: Number.isFinite(len) && segs[i].sec != null ? acc + len - elapsed : null,
        finished: false,
      };
    }
    acc += len;
  }
  return { index: segs.length - 1, elapsed, segElapsed: 0, segRemaining: 0, finished: true };
}
