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
