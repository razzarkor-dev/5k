import { useEffect, useMemo, useRef, useState } from 'react';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Ring from '../components/ui/Ring.jsx';
import Segments from '../components/ui/Segments.jsx';
import Pill from '../components/ui/Pill.jsx';
import Kilo from '../components/ui/Kilo.jsx';
import PainPicker from '../components/ui/PainPicker.jsx';
import useWakeLock from '../components/useWakeLock.js';
import { cue, fmtClock, unlockAudio } from '../components/feedback.js';
import { go } from '../components/router.js';
import { plan } from '../plan/index.js';
import { saveRunSession, setMeta } from '../db/index.js';
import { todayPlan, planWeek, runWeekFor } from '../logic/schedule.js';
import { weekForScreen } from '../logic/workoutPlan.js';
import { addDays, dayKey } from '../logic/dates.js';
import { buildSegments, continuousRunMin, describeRun, timerPosition, totalRunMin } from '../logic/runPlan.js';
import { nextSession } from '../logic/summary.js';
import * as notify from '../notify/index.js';
import useNotificationsEnabled from '../notify/useNotify.js';

const OPEN_SEGMENT_WEIGHT_SEC = 1800; // bar width for an open-ended segment (race / 5 km trial)

/**
 * Today's run, or (on a non-run day) the next run slot of this week to do today instead.
 * `slot` ('tuesday' | 'saturday'): free choice of one of this week's runs, on any day.
 */
function useRunForToday(today, history, slot) {
  return useMemo(() => {
    const tp = todayPlan(today, history);
    if (tp.main.type === 'race' && (!slot || slot === 'saturday')) {
      const rw = plan.runWeeks[plan.runWeeks.length - 1];
      return { slot: 'saturday', runWeek: rw.week, run: rw.saturday, warm: rw.warmupWalkMin, cool: rw.cooldownWalkMin, race: true, session: tp.main.session };
    }
    if (tp.main.type === 'run' && (!slot || slot === tp.main.slot)) {
      return { slot: tp.main.slot, runWeek: tp.main.runWeek, run: tp.main.run, warm: tp.main.warmupWalkMin, cool: tp.main.cooldownWalkMin, session: tp.main.session };
    }
    const week = weekForScreen(today);
    if (slot) {
      const rw = plan.runWeeks.find((w) => w.week === runWeekFor(week, history.runWeekShift));
      if (!rw?.[slot]) return null;
      const session = (history.runSessions || []).find((r) => r.date === today && r.slot === slot);
      return { slot, runWeek: rw.week, run: rw[slot], warm: rw.warmupWalkMin, cool: rw.cooldownWalkMin, session, offSchedule: true, chosen: true };
    }
    const pw = planWeek(today);
    if (typeof pw !== 'number' || pw < 1) return null;
    for (let i = 1; i < 7; i++) {
      const s = plan.schedule[dayKey(addDays(today, i))];
      if (s.type === 'run') {
        const rw = plan.runWeeks.find((w) => w.week === runWeekFor(week, history.runWeekShift));
        return { slot: s.slot, runWeek: rw.week, run: rw[s.slot], warm: rw.warmupWalkMin, cool: rw.cooldownWalkMin, offDay: true, offSchedule: true };
      }
    }
    return null;
  }, [today, history, slot]);
}

const SLOT_HE = { tuesday: 'של שלישי', saturday: 'של שבת' };

export default function Run({ today, data, history, slot: routeSlot }) {
  const saved = data.meta.activeRun;
  // No slot in the URL (e.g. from a notification) → resume the active run's slot.
  const slot = routeSlot || (saved?.date === today ? saved.slot : null) || null;
  const info = useRunForToday(today, history, slot);
  const segs = useMemo(() => (info ? buildSegments(info.run, info.warm, info.cool) : []), [info]);
  const [timer, setTimer] = useState(null); // { date, startedAt, pausedAt, pausedTotal, openRunSec, notifyIds }
  const [now, setNow] = useState(Date.now());
  const [form, setForm] = useState(null);
  const lastIndex = useRef(null);

  // Resume an active run after the app was closed.
  useEffect(() => {
    if (data.ready && !timer && saved && saved.date === today && (!saved.slot || saved.slot === info?.slot)) {
      timerRef.current = saved; setTimer(saved);
    }
  }, [data.ready, saved, today, timer, info?.slot]);

  const timerRef = useRef(null);
  const persist = (t) => { timerRef.current = t; setTimer(t); setMeta('activeRun', t); };

  const pos = timerPosition(segs, timer, now);
  const running = !!timer && !timer.pausedAt && !pos.finished && !form;
  const wake = useWakeLock(!!timer && !pos.finished && !form);
  const notifOn = useNotificationsEnabled();

  // Tick; and jump to the right segment immediately when the app is visible again.
  useEffect(() => {
    if (!running) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis); };
  }, [running]);

  // Sound on every segment change (only when it happens live, not after a long lock).
  useEffect(() => {
    if (!timer) { lastIndex.current = null; return; }
    if (lastIndex.current !== null && pos.index !== lastIndex.current && document.visibilityState === 'visible') {
      const kind = segs[pos.index]?.kind;
      cue(kind === 'run' ? 'run' : 'walk');
    }
    lastIndex.current = pos.index;
  }, [pos.index, timer, segs]);

  useEffect(() => {
    if (timer && pos.finished && !form) {
      cue('end');
      openForm(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos.finished]);

  if (!info) {
    return (
      <main className="screen no-nav">
        <header className="workout-head"><button className="icon-btn" aria-label="סגירה" onClick={() => go('today')}>✕</button></header>
        <p className="empty">אין ריצה מתוכננת כרגע.</p>
      </main>
    );
  }

  /** Re-plan lock-screen notifications for a timer state (cancels the old ones first). */
  const withNotifications = async (t) => {
    const prev = timerRef.current || timer;
    if (prev?.notifyIds?.length) notify.cancelRun(prev.notifyIds);
    const base = { ...t, notifyIds: [] };
    persist(base);
    if (t.pausedAt) return;
    const ids = await notify.scheduleRun(segs, base);
    if (!ids?.length) return;
    // Paused / skipped / stopped while the request was out → those ids are already stale.
    if (timerRef.current !== base) { notify.cancelRun(ids); return; }
    persist({ ...base, notifyIds: ids });
  };

  function openForm(asPlanned) {
    const cur = timerRef.current || timer;
    if (cur?.notifyIds?.length) notify.cancelRun(cur.notifyIds);
    const openMin = timer?.openRunSec ? Math.round(timer.openRunSec / 60) : null;
    setForm({
      completedAsPlanned: asPlanned,
      runMinutes: continuousRunMin(info.run) ?? openMin ?? 0,
      kneePainDuring: null,
      note: '',
    });
  }

  const start = () => {
    unlockAudio(); cue('run');
    // First run ever: ask for notifications; once granted, schedule this run's notifications.
    notify.maybeAskOnFirstStart(data.meta)?.then((r) => {
      if (r === 'granted' && timerRef.current && !timerRef.current.pausedAt) withNotifications(timerRef.current);
    });
    withNotifications({ date: today, slot: info.slot, startedAt: Date.now(), pausedAt: null, pausedTotal: 0, openRunSec: null });
  };
  const pause = () => withNotifications({ ...timer, pausedAt: Date.now() });
  const resume = () => {
    unlockAudio();
    withNotifications({ ...timer, pausedTotal: timer.pausedTotal + (Date.now() - timer.pausedAt), pausedAt: null });
  };
  const finishOpenRun = () => {
    const before = segs.slice(0, pos.index).reduce((a, s) => a + (s.sec || 0), 0);
    withNotifications({ ...timer, openRunSec: Math.max(1, pos.elapsed - before) });
  };
  const skip = () => {
    unlockAudio();
    if (segs[pos.index]?.sec == null) { finishOpenRun(); return; }
    // Move the start back by what is left of this segment → the next one starts now.
    const left = pos.segRemaining ?? 0;
    // (Works while paused too: it stays paused, on the next segment.)
    withNotifications({ ...timer, startedAt: timer.startedAt - left * 1000 });
    setNow(Date.now());
  };

  const save = async () => {
    const week = planWeek(today);
    await saveRunSession({
      date: today,
      planWeek: typeof week === 'number' ? week : plan.weeks,
      runWeek: info.runWeek,
      slot: info.slot,
      completedAsPlanned: form.completedAsPlanned,
      runMinutes: Number(form.runMinutes) || 0,
      totalRunMinutes: form.completedAsPlanned ? totalRunMin(info.run) ?? Number(form.runMinutes) : null,
      kneePainDuring: form.kneePainDuring,
      note: form.note,
      ...(info.offSchedule ? { offSchedule: true } : {}),
    });
    await setMeta('activeRun', null);
    go('today');
  };

  const seg = segs[pos.index];
  const isRun = seg?.kind === 'run';
  const segLen = seg?.sec ?? null;
  const ringValue = !timer ? 0 : segLen ? pos.segElapsed / segLen : 1;
  const clock = timer ? (pos.segRemaining != null ? pos.segRemaining : pos.segElapsed) : segs[0]?.sec || 0;
  const next = segs[pos.index + 1];
  const segItems = segs.map((s) => ({ weight: s.sec ?? OPEN_SEGMENT_WEIGHT_SEC, kind: s.kind === 'run' ? 'run' : 'walk' }));
  const round = seg?.cycles > 1 && (seg.kind === 'run' || seg.kind === 'walk') ? `סבב ${seg.cycle} מתוך ${seg.cycles}` : null;

  return (
    <>
      <header className="workout-head">
        <button className="icon-btn" aria-label="סגירה" onClick={() => go('today')}>✕</button>
        <div className="grow stack" style={{ gap: 0 }}>
          <b>{info.race ? 'מרוץ' : 'ריצה'}</b>
          <span className="small muted">{round || describeRun(info.run)}</span>
        </div>
        {timer && !form && <Pill tone="ghost" dot={wake === 'on'}>{wake === 'on' ? 'מסך דלוק' : 'מסך רגיל'}</Pill>}
      </header>

      <main className="screen no-nav run">
        {!form && (
          <>
            {!timer && (
              <Card>
                <p className="big">{describeRun(info.run)}</p>
                {info.run?.note && <p className="tip">{info.run.note}</p>}
                <p className="small muted">
                  שבוע ריצה <bdi>{info.runWeek}</bdi> · חימום <bdi>{info.warm} דק'</bdi> וקירור <bdi>{info.cool} דק'</bdi> בהליכה
                  {info.offDay && ' · הריצה הבאה של השבוע, לביצוע היום'}
                  {info.chosen && ` · הריצה ${SLOT_HE[info.slot]}, לביצוע היום`}
                </p>
                {info.session && <p className="small">✓ ריצה נרשמה היום (<bdi>{info.session.runMinutes} דק'</bdi>)</p>}
              </Card>
            )}

            <div className="run-face" aria-live="polite">
              <Ring size={300} stroke={14} value={ringValue}>
                <div className="kilo-circle"><Kilo pose="run" size={112} /></div>
                <span className={`pill ${timer && isRun ? 'accent' : ''} phase-pill`}>{timer ? seg?.label : 'מוכן?'}</span>
                <div className="run-clock" role="timer"><bdi>{fmtClock(clock)}</bdi></div>
              </Ring>
              {timer && next && (
                <p className="muted">הבא: {next.label}{next.sec ? <> <bdi>{fmtClock(next.sec)}</bdi></> : ''}</p>
              )}
              {timer?.pausedAt && <Pill tone="coral">בהשהיה</Pill>}
            </div>

            <Segments items={segItems} index={timer ? pos.index : -1}
              progress={segLen ? pos.segElapsed / segLen : 0.5} label="שלבי הריצה" />

            {!timer && (
              <>
                <Button variant="primary" block onClick={start}>יאללה, מתחילים</Button>
                <Button variant="ghost" block onClick={() => openForm(true)}>רישום בלי טיימר</Button>
              </>
            )}
            {timer && seg?.sec == null && !timer.openRunSec && (
              <Button variant="primary" block onClick={finishOpenRun}>סיימתי את הריצה</Button>
            )}
            {timer && (
              <div className="run-controls">
                <Button onClick={() => openForm(false)} aria-label="עצור וסיים">עצור</Button>
                {timer.pausedAt
                  ? <Button variant="primary" className="big-btn" onClick={resume}>המשך</Button>
                  : <Button variant="primary" className="big-btn" onClick={pause}>השהה</Button>}
                <Button onClick={skip} aria-label="דלג לשלב הבא">דלג</Button>
              </div>
            )}
            {timer && !notifOn && <p className="small muted" style={{ textAlign: 'center' }}>התראות כבויות · הטיימר ממשיך עם צליל</p>}
          </>
        )}

        {form && (
          <>
            {form.completedAsPlanned && (
              <div className="finish-hero">
                <Kilo pose="celebrate" size={170} />
                <h1>כל הכבוד!</h1>
              </div>
            )}
            <Card>
              <h2>סיכום הריצה</h2>
              <div className="stack" style={{ gap: 6 }}>
                <span>הושלם כמתוכנן?</span>
                <div className="segmented">
                  <button className={form.completedAsPlanned ? 'on' : ''} onClick={() => setForm({ ...form, completedAsPlanned: true })}>כן</button>
                  <button className={!form.completedAsPlanned ? 'on' : ''} onClick={() => setForm({ ...form, completedAsPlanned: false })}>לא</button>
                </div>
              </div>
              <label className="stack" style={{ gap: 4 }}>
                <span>דקות ריצה רציפות (הקטע הארוך ביותר)</span>
                <input className="input ltr" type="number" inputMode="decimal" value={form.runMinutes}
                  onChange={(e) => setForm({ ...form, runMinutes: e.target.value })} />
              </label>
              <PainPicker label="כאב ברך בזמן הריצה" value={form.kneePainDuring}
                onChange={(v) => setForm({ ...form, kneePainDuring: v })} />
              <label className="stack" style={{ gap: 4 }}>
                <span className="small muted">הערה (לא חובה)</span>
                <textarea className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </label>
            </Card>
            <Button variant="primary" block disabled={form.kneePainDuring == null} onClick={save}>סיום</Button>
            {form.kneePainDuring == null && <p className="small muted" style={{ textAlign: 'center' }}>בחר דירוג כאב כדי לשמור</p>}
            {timer && !pos.finished && <Button variant="ghost" block onClick={() => { setForm(null); withNotifications(timer); }}>חזרה לטיימר</Button>}
            <NextLine today={today} history={history} />
          </>
        )}
      </main>
    </>
  );
}

function NextLine({ today, history }) {
  const next = nextSession(today, history || {});
  return next ? <p className="muted" style={{ textAlign: 'center' }}>הבא: {next.label}</p> : null;
}
