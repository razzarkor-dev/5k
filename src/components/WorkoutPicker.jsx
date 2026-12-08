import { useMemo } from 'react';
import BottomSheet from './ui/BottomSheet.jsx';
import Pill from './ui/Pill.jsx';
import { go } from './router.js';
import { plan } from '../plan/index.js';
import { describeRun } from '../logic/runPlan.js';
import { buildExercisePlans, estimateMinutes, strengthDoneThisWeek, runsThisWeek } from '../logic/workoutPlan.js';

const RUN_DAY = { tuesday: 'שלישי', saturday: 'שבת' };

/** "בחר אימון": strength A/B/C, this week's two runs, knee routine. Tap → read-only preview / run screen. */
export default function WorkoutPicker({ today, data, history, onClose }) {
  const strength = useMemo(() => ['A', 'B', 'C'].map((id) => {
    const p = buildExercisePlans(id, today, data);
    return { id, title: plan.workouts[id].title, count: p.items.length, minutes: estimateMinutes(p.items), done: strengthDoneThisWeek(id, today, data.strengthSessions) };
  }), [today, data]);
  const runs = runsThisWeek(today, history);
  const kneeChecked = (data.meta['kneeRoutine:' + today] || []).length;
  const open = (path) => { onClose(); go(path); };

  return (
    <BottomSheet title="בחר אימון" onClose={onClose} className="picker-sheet">
      <h3 className="picker-h">כוח</h3>
      <div className="picker-grid">
        {strength.map((w) => (
          <button key={w.id} className="pick-card" onClick={() => open(`preview/${w.id}`)}>
            <b className="pick-title">{w.title}</b>
            <span className="small muted"><bdi>{w.count}</bdi> תרגילים · כ-<bdi>{w.minutes}</bdi> דק'</span>
            <StatusPill done={w.done} />
          </button>
        ))}
      </div>

      <h3 className="picker-h">ריצה</h3>
      <div className="stack" style={{ gap: 8 }}>
        {runs.map((r) => (
          <button key={r.slot} className="pick-card wide" onClick={() => open(`run/${r.slot}`)}>
            <span className="stack grow" style={{ gap: 2 }}>
              <b>ריצה של {RUN_DAY[r.slot]}</b>
              <span className="small muted">{describeRun(r.run)}</span>
            </span>
            <StatusPill done={r.done} />
          </button>
        ))}
      </div>

      <h3 className="picker-h">ברך</h3>
      <button className="pick-card wide" onClick={() => open('knee')}>
        <span className="stack grow" style={{ gap: 2 }}>
          <b>שגרת ברך</b>
          <span className="small muted"><bdi>{plan.kneeRoutine.length}</bdi> תרגילים קצרים</span>
        </span>
        {kneeChecked > 0 && <Pill tone={kneeChecked === plan.kneeRoutine.length ? 'accent' : 'ghost'}><bdi>{kneeChecked}/{plan.kneeRoutine.length}</bdi> היום</Pill>}
      </button>
    </BottomSheet>
  );
}

function StatusPill({ done }) {
  return done ? <Pill tone="accent">בוצע ✓</Pill> : <Pill tone="ghost">עוד לא</Pill>;
}
