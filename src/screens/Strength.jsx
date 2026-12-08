import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Stage from '../components/ui/Stage.jsx';
import Pill from '../components/ui/Pill.jsx';
import Segments from '../components/ui/Segments.jsx';
import SetRow from '../components/ui/SetRow.jsx';
import Kilo from '../components/ui/Kilo.jsx';
import ExerciseAnim from '../components/ui/ExerciseAnim.jsx';
import PainPicker from '../components/ui/PainPicker.jsx';
import StepperSheet from '../components/StepperSheet.jsx';
import RestSheet, { REST_EXTEND_SEC, useRestEnd, useRestRemaining } from '../components/RestSheet.jsx';
import useWakeLock from '../components/useWakeLock.js';
import { fmtClock, unlockAudio } from '../components/feedback.js';
import { go } from '../components/router.js';
import BottomSheet from '../components/ui/BottomSheet.jsx';
import HoldTimer from '../components/HoldTimer.jsx';
import { plan, UNIT_LABEL, exerciseIndex } from '../plan/index.js';
import { saveStrengthSession, setMeta } from '../db/index.js';
import {
  buildExercisePlans, isOffSchedule, exerciseStatus, exercisesLeft, nextOpenIndex,
} from '../logic/workoutPlan.js';
import { clampHold, holdEndAt, HOLD_PAIN_CUT_SEC } from '../logic/hold.js';
import { workoutSummary, nextSession } from '../logic/summary.js';
import * as notify from '../notify/index.js';
import useNotificationsEnabled from '../notify/useNotify.js';

const WARMUP = -1;
const FINISH = 'finish';

/** Plan for every exercise: resolved exercise + target + plateau suggestion (see logic/workoutPlan.js). */
export function useExercisePlans(workoutId, today, data, existingId) {
  return useMemo(() => buildExercisePlans(workoutId, today, data, existingId), [workoutId, today, data, existingId]);
}

function draftSetsFor({ ex, target }) {
  return Array.from({ length: ex.sets }, (_, i) => ({
    exerciseId: ex.id,
    setIndex: i,
    weight: target.weight ?? null,
    ...(ex.kind === 'time' ? { seconds: target.seconds } : { reps: target.reps }),
    done: false,
  }));
}

/** Saved session + draft sets for planned exercises it has none of (in memory only, saved on the next change). */
function withMissingSets(session, items) {
  const have = new Set((session.sets || []).map((s) => s.exerciseId));
  const missing = items.filter((i) => !have.has(i.ex.id));
  return missing.length ? { ...session, sets: [...(session.sets || []), ...missing.flatMap(draftSetsFor)] } : session;
}

export default function Strength({ workoutId, today, data, history }) {
  const existing = data.strengthSessions.find((s) => s.date === today && s.workoutId === workoutId);
  const plans = useExercisePlans(workoutId, today, data, existing?.id);
  const [session, setSession] = useState(null);
  const [step, setStep] = useState(null);
  const [edit, setEdit] = useState(null); // { exerciseId, setIndex, field, markDone }
  const [restOpen, setRestOpen] = useState(false);
  const [demo, setDemo] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const idRef = useRef(existing?.id);
  const queue = useRef(Promise.resolve());
  const workout = plan.workouts[workoutId];

  // Load the saved session (or a fresh draft) once data is ready, and pick the starting step.
  useEffect(() => {
    if (session || !data.ready) return;
    let s;
    if (existing) {
      idRef.current = existing.id;
      s = withMissingSets(existing, plans.items);
      if (s.restTimer && s.restTimer.endAt <= Date.now()) s = { ...s, restTimer: null };
    } else {
      s = {
        date: today, workoutId, planWeek: plans.week, sets: plans.items.flatMap(draftSetsFor),
        kneePainDuring: null, note: '', finished: false, restTimer: null, warmupDone: [],
      };
      // Free choice: a workout other than today's planned one is marked (the plan still counts it).
      if (isOffSchedule(workoutId, today, history || {})) s.offSchedule = true;
    }
    setSession(s);
    if (s.finished) setStep(0);
    else {
      const anyDone = s.sets.some((x) => x.done);
      const skipped = s.skipped || [];
      const open = (i) => s.sets.some((x) => x.exerciseId === i.ex.id && !x.done);
      let firstOpen = plans.items.findIndex((i) => open(i) && !skipped.includes(i.ex.id));
      if (firstOpen === -1) firstOpen = plans.items.findIndex(open);
      const holdIdx = s.holdTimer ? plans.items.findIndex((i) => i.ex.id === s.holdTimer.exerciseId) : -1;
      setStep(holdIdx >= 0 ? holdIdx : !anyDone ? WARMUP : firstOpen === -1 ? FINISH : firstOpen);
      if (s.restTimer) setRestOpen(true);
    }
  }, [data.ready, existing, session, today, workoutId, plans, history]);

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

  const wake = useWakeLock(!!session && !session.finished);
  const notifOn = useNotificationsEnabled();
  const restRemaining = useRestRemaining(session?.restTimer);
  const endRest = useCallback(() => {
    setRestOpen(false);
    update((p) => (p.restTimer ? { ...p, restTimer: null } : p));
  }, [update]);
  useRestEnd(session?.restTimer, restRemaining, endRest);

  if (!workout) return <p className="screen">אימון לא נמצא</p>;
  if (!session || step === null) return <main className="screen no-nav"><p className="muted">טוען…</p></main>;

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

  const startRest = (sec, from = Date.now()) => {
    const endAt = from + sec * 1000;
    notify.cancelRest();
    if (endAt > Date.now()) {
      notify.scheduleRest(endAt, `/#/strength/${workoutId}`);
      setRestOpen(true);
    }
    return endAt > Date.now() ? { endAt, total: sec } : null;
  };

  /** Tick / untick a set. `patch` adds fields (seconds held, painFlag); `restFrom` = when the set ended. */
  const markDone = (ex, s, done, patch = {}, restFrom = Date.now()) => {
    const rest = done ? startRest(ex.restSec, restFrom) : null;
    if (!done) notify.cancelRest();
    update((prev) => {
      let sets = prev.sets.map((x) => (x.exerciseId === ex.id && x.setIndex === s.setIndex ? { ...x, ...patch, done } : x));
      // Knee pain flagged in the hold timer → the next open set of this exercise is 10 s shorter.
      if (done && patch.painFlag) {
        const next = sets.filter((x) => x.exerciseId === ex.id && !x.done && x.setIndex > s.setIndex)
          .sort((a, b) => a.setIndex - b.setIndex)[0];
        if (next) sets = sets.map((x) => (x === next ? { ...x, seconds: clampHold((x.seconds ?? s.seconds) - HOLD_PAIN_CUT_SEC) } : x));
      }
      return {
        ...prev,
        startedAt: prev.startedAt ?? (prev.holdTimer?.prepAt || Date.now()),
        sets,
        skipped: done ? (prev.skipped || []).filter((id) => id !== ex.id) : prev.skipped,
        restTimer: done ? rest : prev.restTimer,
        holdTimer: done ? null : prev.holdTimer,
      };
    });
  };

  // ---- Isometric hold timer (kind 'time'): state lives in the session, so it survives a reload ----
  const holdUrl = `/#/strength/${workoutId}`;
  const startHold = (item, s) => {
    unlockAudio();
    notify.cancelRest();
    setRestOpen(false);
    const h = { exerciseId: item.ex.id, setIndex: s.setIndex, seconds: clampHold(s.seconds ?? item.target.seconds), prepAt: Date.now(), pausedAt: null, pausedTotal: 0, painFlag: false };
    notify.cancelHold();
    notify.scheduleHold(holdEndAt(h), item.ex.name, holdUrl);
    update((p) => ({ ...p, restTimer: null, holdTimer: h }));
  };
  const changeHold = (h) => {
    notify.cancelHold();
    const end = holdEndAt(h);
    if (end) notify.scheduleHold(end, plans.items.find((i) => i.ex.id === h.exerciseId)?.ex.name || '', holdUrl);
    update((p) => ({ ...p, holdTimer: { ...p.holdTimer, ...h } }));
  };
  const holdDone = (actualSeconds, { endedAt, painFlag }) => {
    const h = session.holdTimer;
    notify.cancelHold();
    const it = h && plans.items.find((i) => i.ex.id === h.exerciseId);
    const s = it && setsOf(it.ex.id).find((x) => x.setIndex === h.setIndex);
    if (!s) { update((p) => ({ ...p, holdTimer: null })); return; }
    markDone(it.ex, s, true, { seconds: actualSeconds, ...(painFlag ? { painFlag: true } : {}) }, endedAt);
  };
  const holdCancel = () => {
    notify.cancelHold();
    update((p) => ({ ...p, holdTimer: null }));
  };
  /** ±5 s before starting: this set and the later open ones; remembered as the exercise's default. */
  const adjustSeconds = (ex, s, delta) => {
    const v = clampHold((s.seconds ?? 0) + delta);
    patchSeconds(ex, s, v);
  };
  const patchSeconds = (ex, s, v) => {
    update((prev) => ({
      ...prev,
      sets: prev.sets.map((x) => (x.exerciseId === ex.id && !x.done && x.setIndex >= s.setIndex ? { ...x, seconds: v } : x)),
    }));
    setMeta('timeOverride', { ...(data.meta.timeOverride || {}), [ex.id]: v });
  };

  // ---- Skip / jump ----
  const skipExercise = (idx) => {
    const id = plans.items[idx].ex.id;
    const skipped = [...new Set([...(session.skipped || []), id])];
    update((p) => ({ ...p, skipped }));
    const next = nextOpenIndex(plans.items, session.sets, idx, skipped);
    goStep(next === -1 ? FINISH : next);
  };

  const toggleDone = (item, s) => {
    unlockAudio();
    const { ex } = item;
    if (!s.done && s.weight == null && ex.weightUnit !== 'bodyweight') {
      setEdit({ exerciseId: ex.id, setIndex: s.setIndex, field: 'weight', markDone: true });
      return;
    }
    markDone(ex, s, !s.done);
  };

  const extendRest = () => {
    const t = session.restTimer;
    if (!t) return;
    const next = { endAt: Math.max(t.endAt, Date.now()) + REST_EXTEND_SEC * 1000, total: t.total + REST_EXTEND_SEC };
    notify.cancelRest();
    notify.scheduleRest(next.endAt, `/#/strength/${workoutId}`);
    update((p) => ({ ...p, restTimer: next }));
  };
  const skipRest = () => { notify.cancelRest(); endRest(); };

  const addSet = (item) => {
    const cur = setsOf(item.ex.id);
    const last = cur[cur.length - 1];
    const base = last || draftSetsFor(item)[0];
    update((prev) => ({ ...prev, sets: [...prev.sets, { ...base, exerciseId: item.ex.id, setIndex: cur.length, done: false }] }));
  };

  const applyWeightToOpen = (exId, weight) =>
    update((prev) => ({ ...prev, sets: prev.sets.map((s) => (s.exerciseId === exId && !s.done ? { ...s, weight } : s)) }));

  const finish = () => {
    notify.cancelRest();
    notify.cancelHold();
    setRestOpen(false);
    update((prev) => ({ ...prev, finished: true, finishedAt: prev.finished ? prev.finishedAt : Date.now(), restTimer: null, holdTimer: null }));
    queue.current.then(() => go('today'));
  };

  const n = plans.items.length;
  const exIdx = typeof step === 'number' && step >= 0 ? step : null;
  const item = exIdx != null ? plans.items[exIdx] : null;
  const goStep = (s) => { setStep(s); window.scrollTo(0, 0); };
  const segItems = plans.items.map((i) => {
    const ss = setsOf(i.ex.id);
    return { weight: 1, fill: ss.length ? ss.filter((x) => x.done).length / ss.length : 0 };
  });
  const counter = step === WARMUP ? 'חימום' : step === FINISH ? 'סיום' : `${exIdx + 1}/${n}`;

  const editingItem = edit && plans.items.find((i) => i.ex.id === edit.exerciseId);
  const editingSet = edit && setsOf(edit.exerciseId).find((s) => s.setIndex === edit.setIndex);
  const notifyLine = wake === 'on'
    ? `המסך יישאר דלוק · ${notifOn ? 'אם תנעל, תקבל התראה בסוף המנוחה' : 'התראות כבויות'}`
    : notifOn ? 'אם תנעל, תקבל התראה בסוף המנוחה' : 'התראות כבויות · השאר את המסך פתוח';

  return (
    <>
      <header className="workout-head">
        <button className="icon-btn" aria-label="סגירה" onClick={() => go('today')}>✕</button>
        <div className="grow"><Segments items={segItems} label="התקדמות באימון" /></div>
        {session.restTimer && !restOpen ? (
          <button className="pill accent rest-chip" onClick={() => setRestOpen(true)} aria-label="מנוחה, לפתיחה">
            <bdi>{fmtClock(restRemaining)}</bdi>
          </button>
        ) : (
          <button className="counter counter-btn" onClick={() => setListOpen(true)} aria-label={`התרגילים באימון (${counter})`}>
            <bdi>{counter}</bdi>
          </button>
        )}
        <button className="icon-btn" aria-label="כל התרגילים באימון" onClick={() => setListOpen(true)}>☰</button>
      </header>

      <main className="screen no-nav workout">
        {step === WARMUP && (
          <Warmup done={session.warmupDone || []} plans={plans} workout={workout}
            onToggle={(i) => update((p) => {
              const d = p.warmupDone || [];
              return { ...p, warmupDone: d.includes(i) ? d.filter((x) => x !== i) : [...d, i] };
            })}
            onNext={() => goStep(0)} />
        )}

        {item && (
          <ExerciseStep item={item} sets={setsOf(item.ex.id)} demo={demo} setDemo={setDemo}
            skipped={(session.skipped || []).includes(item.ex.id)}
            onSkip={() => skipExercise(exIdx)}
            onToggle={(s) => toggleDone(item, s)}
            onPlay={(s) => startHold(item, s)}
            onAdjust={(s, d) => adjustSeconds(item.ex, s, d)}
            onEdit={(s, field) => setEdit({ exerciseId: item.ex.id, setIndex: s.setIndex, field })}
            onAddSet={() => addSet(item)}
            onApplyPlateau={(w) => applyWeightToOpen(item.ex.id, w)} />
        )}

        {item && (
          <div className="pager">
            <Button variant="ghost" className="grow" onClick={() => goStep(exIdx === 0 ? WARMUP : exIdx - 1)}>הקודם</Button>
            <Button variant={setsOf(item.ex.id).every((s) => s.done) ? 'primary' : 'secondary'} className="grow"
              onClick={() => goStep(exIdx === n - 1 ? FINISH : exIdx + 1)}>
              {exIdx === n - 1 ? 'לסיום האימון' : 'לתרגיל הבא'}
            </Button>
          </div>
        )}

        {step === FINISH && (
          <Finish session={session} data={data} today={today} history={history}
            onPain={(v) => update((p) => ({ ...p, kneePainDuring: v }))}
            onNote={(v) => update((p) => ({ ...p, note: v }))}
            onBack={() => goStep(n - 1)} onFinish={finish} />
        )}
      </main>

      {session.restTimer && restOpen && (
        <RestSheet timer={session.restTimer} remaining={restRemaining} notifyLine={notifyLine}
          onClose={() => setRestOpen(false)} onExtend={extendRest} onSkip={skipRest} />
      )}

      {edit && editingItem && editingSet && (
        <StepperSheet
          title={edit.field === 'weight' ? `משקל: ${editingItem.ex.name}` : edit.field === 'seconds' ? 'שניות' : 'חזרות'}
          value={editingSet[edit.field] ?? 0}
          step={edit.field === 'weight' ? editingItem.ex.increment || 2.5 : edit.field === 'seconds' ? 5 : 1}
          unit={edit.field === 'weight' ? UNIT_LABEL[editingItem.ex.weightUnit] : ''}
          onClose={() => setEdit(null)}
          onSave={(v) => {
            if (edit.field === 'seconds' && !editingSet.done && v != null) patchSeconds(editingItem.ex, editingSet, clampHold(v));
            else patchSet(edit.exerciseId, edit.setIndex, { [edit.field]: v }, edit.field === 'weight');
            if (edit.markDone && v != null) markDone(editingItem.ex, editingSet, true);
            setEdit(null);
          }} />
      )}

      {listOpen && (
        <ExerciseList items={plans.items} session={session} current={exIdx}
          onClose={() => setListOpen(false)}
          onJump={(i) => { setListOpen(false); goStep(i); }}
          onFinish={() => { setListOpen(false); goStep(FINISH); }} />
      )}

      {session.holdTimer && (() => {
        const h = session.holdTimer;
        const it = plans.items.find((i) => i.ex.id === h.exerciseId);
        const total = setsOf(h.exerciseId).length;
        return (
          <HoldTimer key={`${h.exerciseId}-${h.setIndex}-${h.prepAt}`} seconds={h.seconds} initial={h}
            title={it?.ex.name} subtitle={`סט ${h.setIndex + 1} מתוך ${total}`}
            onChange={changeHold} onDone={holdDone} onCancel={holdCancel} />
        );
      })()}
    </>
  );
}

const STATUS_LABEL = { done: '✓ הושלם', now: 'עכשיו', skipped: 'דילגת', todo: '' };

/** "התרגילים באימון": every exercise with its state; tap to jump, finish from here. */
function ExerciseList({ items, session, current, onClose, onJump, onFinish }) {
  const [confirm, setConfirm] = useState(false);
  const left = exercisesLeft(items, session.sets);
  const finish = () => (left > 0 && !confirm ? setConfirm(true) : onFinish());
  return (
    <BottomSheet title="התרגילים באימון" onClose={onClose} className="ex-list-sheet">
      <ol className="ex-list">
        {items.map(({ ex, target }, i) => {
          const st = exerciseStatus(ex.id, session.sets, { current: i === current, skipped: session.skipped || [] });
          const label = st.state === 'partial' ? `${st.done}/${st.total} סטים` : STATUS_LABEL[st.state];
          const amount = ex.kind === 'time' ? `${target.seconds} שנ'` : `${target.reps} חזרות`;
          const weight = ex.weightUnit === 'bodyweight' ? 'משקל גוף' : target.weight != null ? `${target.weight} ק"ג` : '';
          return (
            <li key={ex.id}>
              <button className={`ex-row ${st.state}`} onClick={() => onJump(i)} aria-current={i === current ? 'step' : undefined}>
                <span className="ex-thumb"><ExerciseAnim id={ex.id} size={52} playing={false} alt="" /></span>
                <span className="stack grow" style={{ gap: 0 }}>
                  <b><bdi>{i + 1}</bdi>. {ex.name}</b>
                  <span className="small muted"><bdi>{st.total || ex.sets}</bdi> ×<bdi>{amount}</bdi>{weight && <> · <bdi>{weight}</bdi></>}</span>
                </span>
                {label && <span className={`ex-state ${st.state}`}>{label}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      {confirm && <p className="warn-text" role="alert">נשארו <bdi>{left}</bdi> תרגילים. לסיים בכל זאת?</p>}
      <Button variant={confirm ? 'danger' : 'primary'} block onClick={finish}>{confirm ? 'כן, לסיים' : 'סיים אימון'}</Button>
      {confirm && <Button variant="ghost" block onClick={() => setConfirm(false)}>חזרה</Button>}
    </BottomSheet>
  );
}

function Warmup({ done, workout, onToggle, onNext }) {
  const steps = plan.warmup.split('→').map((x) => x.trim()).filter(Boolean);
  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <h1>{workout.title}</h1>
        <p className="muted">חימום לפני שמתחילים</p>
      </div>
      <div className="warmup-list">
        {steps.map((s, i) => {
          const on = done.includes(i);
          return (
            <button key={s} className={`warmup-card ${on ? 'on' : ''}`} onClick={() => onToggle(i)} aria-pressed={on}>
              <div className="kilo-circle small"><Kilo pose="wave" size={48} /></div>
              <span className="grow">{s}</span>
              <span className={`done-btn ${on ? 'on' : ''}`} aria-hidden="true">✓</span>
            </button>
          );
        })}
      </div>
      <Button variant="primary" block onClick={onNext}>לתרגיל הראשון</Button>
    </>
  );
}

function ExerciseStep({ item, sets, demo, setDemo, skipped, onSkip, onToggle, onPlay, onAdjust, onEdit, onAddSet, onApplyPlateau }) {
  const { ex, target, plateau: plat, tempo } = item;
  const bodyweight = ex.weightUnit === 'bodyweight';
  const range = ex.kind === 'time' ? `${ex.durationSec} שנ'` : `${ex.repRange[0]}${ex.repRange[1] !== ex.repRange[0] ? `–${ex.repRange[1]}` : ''} חזרות`;
  const active = sets.find((s) => !s.done);
  const tempoChip = tempo.label ? <Pill tone="ghost">קצב <bdi>{tempo.label}</bdi></Pill> : <Pill tone="ghost">מנוחה <bdi>{ex.restSec} שנ'</bdi></Pill>;

  return (
    <>
      <Stage height={280} start={tempoChip}
        end={<button className="pill accent demo-btn" onClick={() => setDemo(true)}>▶ הדגמה</button>}>
        <ExerciseAnim id={ex.id} tempo={tempo} size={262} playing={!demo} alt={`הדגמה: ${ex.name}`} />
      </Stage>

      <div className="stack" style={{ gap: 6 }}>
        <div className="row between" style={{ gap: 8 }}>
          <h2 className="ex-title">{ex.name}</h2>
          {skipped
            ? <Pill tone="coral">דילגת</Pill>
            : !sets.every((s) => s.done) && <Button variant="ghost" small onClick={onSkip}>דלג</Button>}
        </div>
        <p className="muted">
          <bdi>{sets.length}</bdi> × <bdi>{range}</bdi> · מנוחה <bdi>{ex.restSec} שנ'</bdi>{!bodyweight && ` · ${UNIT_LABEL[ex.weightUnit]}`}
        </p>
        {ex.note && <p className="tip">טיפ: {ex.note}</p>}
        {ex.swappedFrom && <p className="small muted">במקום: {ex.swappedFrom}</p>}
        {ex.swapPending && <p className="small muted">{ex.swapPending}</p>}
        <p className="small muted">{target.reason}</p>
        {target.kneeAdjusted && <p className="small warn-text">⚠ {target.kneeNote}</p>}
        {plat && (
          <div className="row between wrap small warn-text">
            <span>⚠ {plat.why}</span>
            <Button small onClick={() => onApplyPlateau(plat.suggestedWeight)}>להחיל <bdi>{plat.suggestedWeight} ק"ג</bdi></Button>
          </div>
        )}
      </div>

      <Card className="sets-card">
        {sets.map((s) => (
          <SetRow key={s.setIndex} set={s} ex={ex} active={s === active}
            onEdit={(field) => onEdit(s, field)} onToggle={() => onToggle(s)}
            onPlay={() => onPlay(s)} onAdjust={(d) => onAdjust(s, d)} />
        ))}
        {sets.length < ex.setsMax && (
          <Button variant="ghost" small onClick={onAddSet}>+ סט נוסף (עד <bdi>{ex.setsMax}</bdi>)</Button>
        )}
      </Card>

      {demo && createPortal(
        <div className="demo-overlay" role="dialog" aria-label={`הדגמה: ${ex.name}`} onClick={() => setDemo(false)}>
          <button className="icon-btn demo-close" aria-label="סגירה" onClick={() => setDemo(false)}>✕</button>
          <ExerciseAnim id={ex.id} tempo={tempo} size={Math.min(window.innerWidth - 32, window.innerHeight * 0.62)} alt={ex.name} />
          <h2>{ex.name}</h2>
          {tempo.label && <p className="muted">קצב <bdi>{tempo.label}</bdi> · ירידה · עצירה · עלייה</p>}
          {ex.note && <p className="tip">{ex.note}</p>}
        </div>,
        document.body
      )}
    </>
  );
}

function Finish({ session, data, today, history, onPain, onNote, onBack, onFinish }) {
  const earlier = data.strengthSessions.filter((s) => s.id !== session.id);
  const sum = workoutSummary(session, earlier);
  const names = exerciseIndex();
  const next = nextSession(today, history || {});
  return (
    <>
      <div className="finish-hero">
        <Kilo pose="celebrate" size={180} />
        <h1>כל הכבוד!</h1>
        <p className="muted">{plan.workouts[session.workoutId].title} · <bdi>{sum.setsDone}</bdi> סטים</p>
      </div>
      <div className="kv three">
        <div><b><bdi>{sum.durationMin ?? '—'}</bdi></b><span>דקות</span></div>
        <div><b><bdi>{sum.volumeKg.toLocaleString('he-IL')}</bdi></b><span>ק"ג הורמו</span></div>
        <div><b><bdi>{sum.prs.length}</bdi></b><span>שיאים אישיים</span></div>
      </div>
      {sum.prs.length > 0 && (
        <Card>
          <h3>שיאים אישיים</h3>
          <ul className="plain">
            {sum.prs.map((p) => (
              <li key={p.exerciseId} className="row between">
                <span>{names[p.exerciseId]?.name || p.exerciseId}</span>
                <b className="accent-text"><bdi>{p.weight} ק"ג</bdi> <span className="small muted">(<bdi>{p.previous}</bdi>)</span></b>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card>
        <PainPicker label="כאב ברך במהלך האימון" value={session.kneePainDuring} onChange={onPain} />
        <label className="stack" style={{ gap: 4 }}>
          <span className="small muted">הערה (לא חובה)</span>
          <textarea className="input" value={session.note || ''} onChange={(e) => onNote(e.target.value)} />
        </label>
      </Card>
      <Button variant="primary" block onClick={onFinish} disabled={session.kneePainDuring == null}>
        {session.finished ? 'עדכון ושמירה' : 'סיום'}
      </Button>
      {session.kneePainDuring == null && <p className="small muted" style={{ textAlign: 'center' }}>בחר דירוג כאב כדי לסיים</p>}
      <Button variant="ghost" block onClick={onBack}>חזרה לתרגילים</Button>
      {next && <p className="muted" style={{ textAlign: 'center' }}>הבא: {next.label}</p>}
    </>
  );
}
