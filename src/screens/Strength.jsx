import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TopBar from '../components/TopBar.jsx';
import Card from '../components/Card.jsx';
import PainPicker from '../components/ui/PainPicker.jsx';
import StepperSheet from '../components/StepperSheet.jsx';
import RestTimer from '../components/RestTimer.jsx';
import { unlockAudio } from '../components/feedback.js';
import { go } from '../components/router.js';
import { plan, UNIT_LABEL } from '../plan/index.js';
import { saveStrengthSession } from '../db/index.js';
import { planWeek, phaseFor } from '../logic/schedule.js';
import { resolveWorkout, kneeCalmForTwoWeeks, painEventsFrom } from '../logic/workout.js';
import { exerciseHistory, nextTarget, kneeAdjust, plateau } from '../logic/progression.js';

function weekForScreen(today) {
  const w = planWeek(today);
  if (w === 0) return 1;
  if (typeof w !== 'number') return plan.weeks;
  return w;
}

/** Plan for every exercise: resolved exercise + target + plateau suggestion. */
function useExercisePlans(workoutId, today, data, existingId) {
  return useMemo(() => {
    const week = weekForScreen(today);
    const sessions = data.strengthSessions;
    const usedIds = new Set(sessions.flatMap((s) => (s.sets || []).map((x) => x.exerciseId)));
    const conditionalSwapOk = kneeCalmForTwoWeeks(painEventsFrom(data), today);
    const phase = phaseFor(week);
    const exercises = resolveWorkout(workoutId, week, { conditionalSwapOk, usedExerciseIds: usedIds }) || [];
    const prev = sessions.filter((s) => s.id !== existingId && s.date < today && s.kneePainDuring != null);
    const lastKneePain = prev.length ? prev[prev.length - 1].kneePainDuring : null;
    const isDeloadWeek = (w) => !!phaseFor(w)?.isDeload;

    return {
      week, phase,
      items: exercises.map((ex) => {
        const hist = exerciseHistory(ex.id, sessions, { excludeSessionId: existingId }).filter((h) => h.date < today);
        const base = nextTarget(ex, hist, { deload: phase?.isDeload, holdWeight: ex.holdWeight });
        const target = kneeAdjust(ex, base, lastKneePain);
        return { ex, target, plateau: plateau(ex, hist, { isDeloadWeek }) };
      }),
    };
  }, [workoutId, today, data, existingId]);
}

function draftSets(items) {
  return items.flatMap(({ ex, target }) =>
    Array.from({ length: ex.sets }, (_, i) => ({
      exerciseId: ex.id,
      setIndex: i,
      weight: target.weight ?? null,
      ...(ex.kind === 'time' ? { seconds: target.seconds } : { reps: target.reps }),
      done: false,
    }))
  );
}

export default function Strength({ workoutId, today, data }) {
  const existing = data.strengthSessions.find((s) => s.date === today && s.workoutId === workoutId);
  const plans = useExercisePlans(workoutId, today, data, existing?.id);
  const [session, setSession] = useState(null);
  const [edit, setEdit] = useState(null); // { exerciseId, setIndex, field, markDone }
  const idRef = useRef(existing?.id);
  const queue = useRef(Promise.resolve());
  const workout = plan.workouts[workoutId];

  // Load the saved session (or a fresh draft) once data is ready.
  useEffect(() => {
    if (session || !data.ready) return;
    if (existing) { idRef.current = existing.id; setSession(existing); }
    else {
      setSession({
        date: today, workoutId, planWeek: plans.week, sets: draftSets(plans.items),
        kneePainDuring: null, note: '', finished: false, restTimer: null,
      });
    }
  }, [data.ready, existing, session, today, workoutId, plans]);

  // Autosave: every change is written immediately, in order.
  const update = useCallback((fn) => {
    setSession((prev) => {
      const next = fn(prev);
      queue.current = queue.current.then(async () => {
        const rec = { ...next };
        if (idRef.current) rec.id = idRef.current; else delete rec.id;
        idRef.current = await saveStrengthSession(rec);
      }).catch((e) => console.error('save failed', e));
      return next;
    });
  }, []);

  if (!workout) return <p className="screen">אימון לא נמצא</p>;
  if (!session) return <><TopBar title={workout.title} showBack /><p className="screen muted">טוען…</p></>;

  const setsOf = (exId) => session.sets.filter((s) => s.exerciseId === exId).sort((a, b) => a.setIndex - b.setIndex);
  const patchSet = (exId, idx, patch, propagateWeight = false) =>
    update((prev) => ({
      ...prev,
      sets: prev.sets.map((s) => {
        if (s.exerciseId !== exId) return s;
        if (s.setIndex === idx) return { ...s, ...patch };
        if (propagateWeight && s.setIndex > idx && !s.done && 'weight' in patch) return { ...s, weight: patch.weight };
        return s;
      }),
    }));

  const toggleDone = (item, s) => {
    unlockAudio();
    const { ex } = item;
    if (!s.done && s.weight == null && ex.weightUnit !== 'bodyweight') {
      setEdit({ exerciseId: ex.id, setIndex: s.setIndex, field: 'weight', markDone: true });
      return;
    }
    markDone(ex, s, !s.done);
  };

  const markDone = (ex, s, done) => {
    update((prev) => ({
      ...prev,
      sets: prev.sets.map((x) => (x.exerciseId === ex.id && x.setIndex === s.setIndex ? { ...x, done } : x)),
      restTimer: done ? { endAt: Date.now() + ex.restSec * 1000, total: ex.restSec } : prev.restTimer,
    }));
  };

  const addSet = (item) => {
    const cur = setsOf(item.ex.id);
    const last = cur[cur.length - 1];
    update((prev) => ({
      ...prev,
      sets: [...prev.sets, { ...last, setIndex: cur.length, done: false }],
    }));
  };

  const applyWeightToOpen = (exId, weight) =>
    update((prev) => ({ ...prev, sets: prev.sets.map((s) => (s.exerciseId === exId && !s.done ? { ...s, weight } : s)) }));

  const finish = () => {
    update((prev) => ({ ...prev, finished: true, finishedAt: Date.now(), restTimer: null }));
    queue.current.then(() => go('today'));
  };

  const editingItem = edit && plans.items.find((i) => i.ex.id === edit.exerciseId);
  const editingSet = edit && setsOf(edit.exerciseId).find((s) => s.setIndex === edit.setIndex);
  const doneCount = session.sets.filter((s) => s.done).length;

  return (
    <>
      <TopBar title={workout.title} showBack
        right={<span className="muted small">{doneCount}/{session.sets.length}</span>} />
      <RestTimer timer={session.restTimer}
        onDone={() => {}}
        onSkip={() => update((prev) => ({ ...prev, restTimer: null }))} />
      <main className="screen no-nav">
        <p className="muted">
          שבוע {plans.week} · {plans.phase?.name} · מאמץ {plans.phase?.effort}
          {plans.phase?.isDeload && ' · שבוע קל: 2 סטים, אותו משקל'}
        </p>
        {plans.phase?.note && <p className="small muted">{plans.phase.note}</p>}

        <Card>
          <h3>חימום</h3>
          <ol style={{ margin: 0, paddingInlineStart: 20 }}>
            {plan.warmup.split('→').map((x) => <li key={x}>{x.trim()}</li>)}
          </ol>
        </Card>

        {plans.items.map((item) => (
          <ExerciseCard key={item.ex.id} item={item} sets={setsOf(item.ex.id)}
            onToggle={(s) => toggleDone(item, s)}
            onEdit={(s, field) => setEdit({ exerciseId: item.ex.id, setIndex: s.setIndex, field })}
            onAddSet={() => addSet(item)}
            onApplyPlateau={(w) => applyWeightToOpen(item.ex.id, w)} />
        ))}

        <Card>
          <h3>סיום האימון</h3>
          <PainPicker label="כאב ברך במהלך האימון" value={session.kneePainDuring}
            onChange={(v) => update((p) => ({ ...p, kneePainDuring: v }))} />
          <label className="stack" style={{ gap: 4 }}>
            <span>הערה</span>
            <textarea className="input" value={session.note || ''}
              onChange={(e) => { const v = e.target.value; update((p) => ({ ...p, note: v })); }} />
          </label>
          <button className="btn primary block" onClick={finish} disabled={session.kneePainDuring == null}>
            {session.finished ? 'עדכון ושמירה' : 'סיום ושמירה'}
          </button>
          {session.kneePainDuring == null && <p className="small muted">בחר דירוג כאב כדי לסיים</p>}
          <p className="small muted">כל סט נשמר אוטומטית ברגע שמסמנים אותו.</p>
        </Card>
      </main>

      {edit && editingItem && editingSet && (
        <StepperSheet
          title={edit.field === 'weight' ? `משקל: ${editingItem.ex.name}` : edit.field === 'seconds' ? 'שניות' : 'חזרות'}
          value={editingSet[edit.field] ?? (edit.field === 'weight' ? 0 : 0)}
          step={edit.field === 'weight' ? editingItem.ex.increment || 2.5 : edit.field === 'seconds' ? 5 : 1}
          unit={edit.field === 'weight' ? UNIT_LABEL[editingItem.ex.weightUnit] : ''}
          onClose={() => setEdit(null)}
          onSave={(v) => {
            patchSet(edit.exerciseId, edit.setIndex, { [edit.field]: v }, edit.field === 'weight');
            if (edit.markDone && v != null) markDone(editingItem.ex, editingSet, true);
            setEdit(null);
          }} />
      )}
    </>
  );
}

function ExerciseCard({ item, sets, onToggle, onEdit, onAddSet, onApplyPlateau }) {
  const { ex, target, plateau: plat } = item;
  const allDone = sets.length > 0 && sets.every((s) => s.done);
  const bodyweight = ex.weightUnit === 'bodyweight';
  const range = ex.kind === 'time' ? `${ex.durationSec} שנ'` : `${ex.repRange[0]}${ex.repRange[1] !== ex.repRange[0] ? `–${ex.repRange[1]}` : ''} חזרות`;

  return (
    <Card className={allDone ? 'done' : ''}>
      <div className="row between">
        <h2>{ex.name}</h2>
        {allDone && <span className="tag">✓</span>}
      </div>
      <p className="small muted">
        {sets.length} × {range} · מנוחה {ex.restSec} שנ'{!bodyweight && ` · ${UNIT_LABEL[ex.weightUnit]}`}
      </p>
      {ex.note && <p className="small">{ex.note}</p>}
      {ex.swappedFrom && <p className="small muted">במקום: {ex.swappedFrom}</p>}
      {ex.swapPending && <p className="small muted">{ex.swapPending}</p>}
      <p className="small muted">{target.reason}</p>
      {target.kneeAdjusted && <p className="small" style={{ color: 'var(--warn)' }}>⚠ {target.kneeNote}</p>}
      {plat && (
        <div className="row between wrap small" style={{ color: 'var(--warn)' }}>
          <span>⚠ {plat.why}</span>
          <button className="btn" onClick={() => onApplyPlateau(plat.suggestedWeight)}>להחיל {plat.suggestedWeight} ק"ג</button>
        </div>
      )}

      <div>
        {sets.map((s) => (
          <div key={s.setIndex} className={`set-row ${s.done ? 'is-done' : ''}`}>
            <span className="idx">{s.setIndex + 1}</span>
            {bodyweight ? (
              <span className="muted small" style={{ textAlign: 'center' }}>משקל גוף</span>
            ) : (
              <button className="num-btn" onClick={() => onEdit(s, 'weight')} aria-label="עריכת משקל">
                <span className="ltr">{s.weight ?? '—'}</span><small>ק"ג</small>
              </button>
            )}
            {ex.kind === 'time' ? (
              <button className="num-btn" onClick={() => onEdit(s, 'seconds')} aria-label="עריכת זמן">
                <span className="ltr">{s.seconds}</span><small>שנ'</small>
              </button>
            ) : (
              <button className="num-btn" onClick={() => onEdit(s, 'reps')} aria-label="עריכת חזרות">
                <span className="ltr">{s.reps}</span><small>{ex.id === 'farmer_walk' ? 'מ\'' : 'חזרות'}</small>
              </button>
            )}
            <button className={`done-btn ${s.done ? 'on' : ''}`} onClick={() => onToggle(s)}
              aria-label={s.done ? 'בטל סימון' : 'בוצע כמתוכנן'} aria-pressed={s.done}>✓</button>
          </div>
        ))}
      </div>
      {sets.length < ex.setsMax && (
        <button className="btn ghost" onClick={onAddSet}>+ סט נוסף (עד {ex.setsMax})</button>
      )}
    </Card>
  );
}
