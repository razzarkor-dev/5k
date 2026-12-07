import { useEffect, useMemo, useRef, useState } from 'react';
import TopBar from '../components/TopBar.jsx';
import Card from '../components/ui/Card.jsx';
import PainPicker from '../components/ui/PainPicker.jsx';
import { cue, fmtClock, keepAwake, unlockAudio } from '../components/feedback.js';
import { go } from '../components/router.js';
import { plan } from '../plan/index.js';
import { saveRunSession, setMeta } from '../db/index.js';
import { todayPlan, planWeek, runWeekFor } from '../logic/schedule.js';
import { addDays, dayKey } from '../logic/dates.js';
import { buildSegments, continuousRunMin, describeRun, timerPosition, totalRunMin } from '../logic/runPlan.js';

/** Today's run, or (on a non-run day) the next run slot of this week to do today instead. */
function useRunForToday(today, history) {
  return useMemo(() => {
    const tp = todayPlan(today, history);
    if (tp.main.type === 'race') {
      const rw = plan.runWeeks[plan.runWeeks.length - 1];
      return { slot: 'saturday', runWeek: rw.week, run: rw.saturday, warm: rw.warmupWalkMin, cool: rw.cooldownWalkMin, race: true, session: tp.main.session };
    }
    if (tp.main.type === 'run') {
      return { slot: tp.main.slot, runWeek: tp.main.runWeek, run: tp.main.run, warm: tp.main.warmupWalkMin, cool: tp.main.cooldownWalkMin, session: tp.main.session };
    }
    const week = planWeek(today);
    if (typeof week !== 'number' || week < 1) return null;
    for (let i = 1; i < 7; i++) {
      const s = plan.schedule[dayKey(addDays(today, i))];
      if (s.type === 'run') {
        const rw = plan.runWeeks.find((w) => w.week === runWeekFor(week, history.runWeekShift));
        return { slot: s.slot, runWeek: rw.week, run: rw[s.slot], warm: rw.warmupWalkMin, cool: rw.cooldownWalkMin, offDay: true };
      }
    }
    return null;
  }, [today, history]);
}

export default function Run({ today, data, history }) {
  const info = useRunForToday(today, history);
  const segs = useMemo(() => (info ? buildSegments(info.run, info.warm, info.cool) : []), [info]);
  const saved = data.meta.activeRun;
  const [timer, setTimer] = useState(null); // { date, startedAt, pausedAt, pausedTotal, openRunSec }
  const [now, setNow] = useState(Date.now());
  const [form, setForm] = useState(null);
  const lastIndex = useRef(null);

  // Resume an active run after the app was closed.
  useEffect(() => {
    if (data.ready && !timer && saved && saved.date === today) setTimer(saved);
  }, [data.ready, saved, today, timer]);

  const persist = (t) => { setTimer(t); setMeta('activeRun', t); };

  const pos = timerPosition(segs, timer, now);
  const running = timer && !timer.pausedAt && !pos.finished;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    let release = () => {};
    keepAwake().then((r) => { release = r; });
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); release(); };
  }, [running]);

  // Sound + vibration on every segment change.
  useEffect(() => {
    if (!timer) { lastIndex.current = null; return; }
    if (lastIndex.current !== null && pos.index !== lastIndex.current) {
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
    return (<><TopBar title="ריצה" showBack /><main className="screen no-nav"><p className="empty">אין ריצה מתוכננת כרגע.</p></main></>);
  }

  function openForm(asPlanned) {
    const openMin = timer?.openRunSec ? Math.round(timer.openRunSec / 60) : null;
    setForm({
      completedAsPlanned: asPlanned,
      runMinutes: continuousRunMin(info.run) ?? openMin ?? 0,
      kneePainDuring: null,
      note: '',
    });
  }

  const start = () => { unlockAudio(); cue('run'); persist({ date: today, startedAt: Date.now(), pausedAt: null, pausedTotal: 0, openRunSec: null }); };
  const pause = () => persist({ ...timer, pausedAt: Date.now() });
  const resume = () => { unlockAudio(); persist({ ...timer, pausedTotal: timer.pausedTotal + (Date.now() - timer.pausedAt), pausedAt: null }); };
  const finishOpenRun = () => {
    const before = segs.slice(0, pos.index).reduce((a, s) => a + (s.sec || 0), 0);
    persist({ ...timer, openRunSec: Math.max(1, pos.elapsed - before) });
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
    });
    await setMeta('activeRun', null);
    go('today');
  };

  const seg = segs[pos.index];
  const isRun = seg?.kind === 'run';

  return (
    <>
      <TopBar title={info.race ? 'מרוץ' : 'ריצה'} showBack />
      <main className="screen no-nav">
        <Card>
          <p className="big">{describeRun(info.run)}</p>
          {info.run?.note && <p className="small">{info.run.note}</p>}
          <p className="muted small">
            שבוע ריצה {info.runWeek} · חימום {info.warm} דק' וקירור {info.cool} דק' בהליכה
            {info.offDay && ' · הריצה הבאה של השבוע, לביצוע היום'}
          </p>
          {info.session && <p className="small">✓ ריצה נרשמה היום ({info.session.runMinutes} דק')</p>}
        </Card>

        {!form && (
          <Card className={`hero`}>
            <div className={`timer-face ${isRun ? 'run' : ''}`} aria-live="polite">
              <div className="phase">{timer ? seg?.label : 'מוכן?'}</div>
              <div className="clock">
                {timer
                  ? pos.segRemaining != null ? fmtClock(pos.segRemaining) : fmtClock(pos.segElapsed)
                  : fmtClock(segs[0]?.sec || 0)}
              </div>
              {timer && seg?.cycles > 1 && (seg.kind === 'run' || seg.kind === 'walk') && (
                <div className="big">מחזור {seg.cycle} מתוך {seg.cycles}</div>
              )}
              {timer && segs[pos.index + 1] && (
                <div className="muted">הבא: {segs[pos.index + 1].label}{segs[pos.index + 1].sec ? ` ${fmtClock(segs[pos.index + 1].sec)}` : ''}</div>
              )}
            </div>
            <div className="progress"><div style={{ width: `${((pos.index + (timer ? 0.5 : 0)) / segs.length) * 100}%` }} /></div>

            {!timer && <button className="btn primary block" onClick={start}>התחל</button>}
            {timer && seg?.sec == null && !timer.openRunSec && (
              <button className="btn primary block" onClick={finishOpenRun}>סיימתי את הריצה</button>
            )}
            {timer && (
              <div className="row">
                {timer.pausedAt
                  ? <button className="btn primary grow" onClick={resume}>המשך</button>
                  : <button className="btn grow" onClick={pause}>השהה</button>}
                <button className="btn grow" onClick={() => openForm(false)}>סיום מוקדם</button>
              </div>
            )}
            {!timer && <button className="btn ghost block" onClick={() => openForm(true)}>רישום בלי טיימר</button>}
          </Card>
        )}

        {form && (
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
              <span>הערה</span>
              <textarea className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </label>
            <button className="btn primary block" disabled={form.kneePainDuring == null} onClick={save}>שמירה</button>
            {form.kneePainDuring == null && <p className="small muted">בחר דירוג כאב כדי לשמור</p>}
            <button className="btn ghost block" onClick={() => setForm(null)}>חזרה לטיימר</button>
          </Card>
        )}
      </main>
    </>
  );
}
