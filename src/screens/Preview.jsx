import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Pill from '../components/ui/Pill.jsx';
import ExerciseAnim from '../components/ui/ExerciseAnim.jsx';
import { unlockAudio } from '../components/feedback.js';
import { go, back } from '../components/router.js';
import { plan, UNIT_LABEL } from '../plan/index.js';
import { maybeAskOnFirstStart } from '../notify/index.js';
import { useExercisePlans } from './Strength.jsx';
import { estimateMinutes, startWarnings, strengthDoneThisWeek, isOffSchedule } from '../logic/workoutPlan.js';

/** Read-only look at a strength workout (free choice): exercises, sets, reps and today's suggested weights. */
export default function Preview({ workoutId, today, data, history }) {
  const workout = plan.workouts[workoutId];
  const existing = data.strengthSessions.find((s) => s.date === today && s.workoutId === workoutId);
  const plans = useExercisePlans(workoutId, today, data, existing?.id);
  if (!workout) return <main className="screen no-nav"><p className="empty">אימון לא נמצא</p></main>;

  const warnings = existing ? [] : startWarnings(workoutId, today, data.strengthSessions);
  const doneThisWeek = strengthDoneThisWeek(workoutId, today, data.strengthSessions);
  const off = !existing && isOffSchedule(workoutId, today, history);
  const start = () => {
    unlockAudio();
    if (!existing?.finished) maybeAskOnFirstStart(data.meta);
    go(`strength/${workoutId}`);
  };
  const cta = existing ? (existing.finished ? 'צפייה באימון' : 'להמשיך את האימון') : warnings.length ? 'בכל זאת להתחיל' : 'התחל אימון';

  return (
    <>
      <header className="workout-head">
        <button className="icon-btn" aria-label="חזרה" onClick={() => back('today')}>✕</button>
        <div className="grow stack" style={{ gap: 0 }}>
          <b>{workout.title}</b>
          <span className="small muted"><bdi>{plans.items.length}</bdi> תרגילים · כ-<bdi>{estimateMinutes(plans.items)}</bdi> דק'</span>
        </div>
        {doneThisWeek ? <Pill tone="accent">✓ בוצע השבוע</Pill> : off ? <Pill tone="ghost">לא לפי התוכנית</Pill> : null}
      </header>

      <main className="screen no-nav preview">
        <ol className="preview-list">
          {plans.items.map(({ ex, target }, i) => {
            const amount = ex.kind === 'time' ? `${target.seconds} שנ'` : `${target.reps} חזרות`;
            const bodyweight = ex.weightUnit === 'bodyweight';
            return (
              <li key={ex.id}>
                <Card className="preview-row">
                  <span className="ex-thumb"><ExerciseAnim id={ex.id} size={64} playing={false} alt="" /></span>
                  <div className="stack grow" style={{ gap: 2 }}>
                    <b><bdi>{i + 1}</bdi>. {ex.name}</b>
                    <span><bdi>{ex.sets}</bdi> × <bdi>{amount}</bdi> · {bodyweight ? 'משקל גוף' : target.weight != null
                      ? <><bdi>{target.weight}</bdi> {UNIT_LABEL[ex.weightUnit]}</>
                      : <span className="muted">משקל: למלא באימון</span>}</span>
                    {target.kneeAdjusted && <span className="small warn-text">⚠ {target.kneeNote}</span>}
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      </main>

      <footer className="preview-foot">
        {warnings.map((w) => <p key={w} className="warn-text small" role="alert">⚠ {w}</p>)}
        <Button variant="primary" block onClick={start}>{cta}</Button>
      </footer>
    </>
  );
}
