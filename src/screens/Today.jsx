import TopBar from '../components/TopBar.jsx';
import Card from '../components/ui/Card.jsx';
import { plan, getMenu, menuIdForDay } from '../plan/index.js';
import { todayPlan } from '../logic/schedule.js';
import { describeRun } from '../logic/runPlan.js';
import { DAY_NAMES_HE, formatHe } from '../logic/dates.js';
import { WeighIn, MorningKnee, KneeRoutine } from '../components/MorningTasks.jsx';
import Alerts from '../components/Alerts.jsx';
import { collectAlerts } from '../logic/alerts.js';

const TYPE_LABEL = { strength: 'אימון כוח', run: 'ריצה', rest: 'מנוחה', race: 'מרוץ' };

export default function Today({ today, history = {}, data }) {
  const tp = todayPlan(today, history);
  const body = data.bodyEntries.find((b) => b.date === today);
  const active = tp.status === 'active';
  const alerts = data.ready ? collectAlerts(today, data) : [];

  return (
    <>
      <TopBar title="היום" settings />
      <main className="screen">
        <Header tp={tp} />
        <MainCard tp={tp} />
        <Alerts alerts={alerts} today={today} runWeekShift={history.runWeekShift || 0} />
        {active && tp.weighDay && <WeighIn today={today} entry={body} />}
        {active && <MorningKnee today={today} entry={body} />}
        {active && tp.kneeRoutine && <KneeRoutine today={today} checked={data.meta['kneeRoutine:' + today] || []} />}
        <MenuPreview today={today} dayKey={tp.dayKey} />
      </main>
    </>
  );
}

function Header({ tp }) {
  if (tp.status === 'before') {
    return <p className="big">התוכנית מתחילה בעוד {tp.main.startsIn} ימים</p>;
  }
  if (tp.status === 'done') {
    return <p className="big">התוכנית הסתיימה. כל הכבוד!</p>;
  }
  return (
    <div className="stack" style={{ gap: 4 }}>
      <p className="muted">יום {DAY_NAMES_HE[tp.dayKey]}, {formatHe(tp.date)}</p>
      <p className="big">
        שבוע {tp.week} מתוך {plan.weeks} · {tp.phase?.name}
        {tp.phase?.isDeload && <span className="tag" style={{ marginInlineStart: 8 }}>שבוע קל</span>}
      </p>
      <p className="muted">{tp.daysToRace > 0 ? `עוד ${tp.daysToRace} ימים למרוץ` : 'היום המרוץ!'}</p>
    </div>
  );
}

function MainCard({ tp }) {
  const m = tp.main;
  if (m.type === 'strength') {
    const w = plan.workouts[m.workoutId];
    return (
      <Card className={`hero ${m.done ? 'done' : ''}`}>
        <div className="row between">
          <h2>{TYPE_LABEL.strength}: {w.title}</h2>
          {m.done && <span className="tag">✓ בוצע</span>}
        </div>
        {m.moved && <p className="small muted">הועבר מיום {DAY_NAMES_HE[m.scheduledDay] || ''} כדי לשמור על הסדר A→B→C</p>}
        <p className="muted">{w.exercises.length} תרגילים · {plan.schedule[tp.dayKey].time || ''}</p>
        <a className="btn primary block" href={`#/strength/${m.workoutId}`}>
          {m.done ? 'צפייה באימון' : m.inProgress ? 'להמשיך את האימון' : 'להתחיל אימון'}
        </a>
      </Card>
    );
  }
  if (m.type === 'run' || m.type === 'race') {
    const run = m.type === 'race'
      ? plan.runWeeks[plan.runWeeks.length - 1].saturday
      : m.run;
    return (
      <Card className={`hero ${m.done ? 'done' : ''}`}>
        <div className="row between">
          <h2>{TYPE_LABEL[m.type]}</h2>
          {m.done && <span className="tag">✓ בוצע</span>}
        </div>
        <p className="big">{describeRun(run)}</p>
        {run?.note && <p className="small">{run.note}</p>}
        <p className="muted small">
          כולל 5 דק' חימום ו-5 דק' קירור בהליכה
          {m.runWeek && m.runWeek !== tp.week ? ` · שבוע ריצה ${m.runWeek} (חזרה על שבוע)` : ''}
        </p>
        <a className="btn primary block" href="#/run">{m.done ? 'צפייה בריצה' : 'להתחיל ריצה'}</a>
      </Card>
    );
  }
  if (m.type === 'rest') {
    return (
      <Card className="hero">
        <h2>מנוחה{tp.kneeRoutine ? ' + שגרת ברך' : ''}</h2>
        {m.strengthWeekDone && <p className="muted">כל אימוני הכוח של השבוע הושלמו.</p>}
      </Card>
    );
  }
  return null;
}

function MenuPreview({ dayKey }) {
  const menu = getMenu(menuIdForDay(dayKey));
  if (!menu) return null;
  return (
    <Card>
      <div className="row between">
        <h3>התפריט של היום</h3>
        <a href="#/nutrition" className="small">לתפריט המלא</a>
      </div>
      <p>תפריט {menu.id}: {menu.title}</p>
      <p className="muted small">{menu.totals.kcal} קלוריות · {menu.totals.protein} גר' חלבון</p>
    </Card>
  );
}
