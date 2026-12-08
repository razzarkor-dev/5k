import { useState } from 'react';
import Card from '../components/ui/Card.jsx';
import WorkoutPicker from '../components/WorkoutPicker.jsx';
import Button from '../components/ui/Button.jsx';
import Stage from '../components/ui/Stage.jsx';
import Ring from '../components/ui/Ring.jsx';
import Pill from '../components/ui/Pill.jsx';
import Kilo from '../components/ui/Kilo.jsx';
import TopBarGear from '../components/TopBarGear.jsx';
import { plan, getMenu, menuIdForDay } from '../plan/index.js';
import { todayPlan } from '../logic/schedule.js';
import { describeRun } from '../logic/runPlan.js';
import { DAY_NAMES_HE, formatHe } from '../logic/dates.js';
import { streak, greeting } from '../logic/summary.js';
import { WeighIn, MorningKnee, KneeRoutine } from '../components/MorningTasks.jsx';
import Alerts from '../components/Alerts.jsx';
import { collectAlerts } from '../logic/alerts.js';
import { unlockAudio } from '../components/feedback.js';
import { go } from '../components/router.js';
import { maybeAskOnFirstStart } from '../notify/index.js';

const HIGH_MORNING_PAIN = 7; // from this morning-pain level, Kilo drinks and suggests an easy day

export default function Today({ today, history = {}, data }) {
  const [picker, setPicker] = useState(false);
  const tp = todayPlan(today, history);
  const body = data.bodyEntries.find((b) => b.date === today);
  const active = tp.status === 'active';
  const alerts = data.ready ? collectAlerts(today, data) : [];
  const days = data.ready ? streak(today, history) : 0;
  const morningPain = body?.kneePainMorning;

  return (
    <main className="screen today">
      <header className="today-head">
        <div className="stack" style={{ gap: 2 }}>
          <h1>{greeting(new Date().getHours())}</h1>
          <p className="muted">יום {DAY_NAMES_HE[tp.dayKey]}, <bdi>{formatHe(tp.date)}</bdi></p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {active && <Pill tone={days ? 'accent' : ''} aria-label={`רצף של ${days} אימונים`}>רצף <bdi>{days}</bdi></Pill>}
          <TopBarGear />
        </div>
      </header>

      {active && <WeekCard tp={tp} />}
      <HeroCard tp={tp} meta={data.meta} highPain={morningPain != null && morningPain >= HIGH_MORNING_PAIN}
        onOther={active ? () => setPicker(true) : null} />
      {active && heroContent(tp).href && (
        <Button variant="secondary" block onClick={() => setPicker(true)}>אימון אחר</Button>
      )}
      {picker && <WorkoutPicker today={today} data={data} history={history} onClose={() => setPicker(false)} />}
      {active && <MorningKnee today={today} entry={body} />}
      {active && tp.weighDay && <WeighIn today={today} entry={body} />}
      <MenuChip dayKey={tp.dayKey} />
      <Alerts alerts={alerts} today={today} runWeekShift={history.runWeekShift || 0} />
      {active && tp.kneeRoutine && <KneeRoutine today={today} checked={data.meta['kneeRoutine:' + today] || []} />}
    </main>
  );
}

function WeekCard({ tp }) {
  return (
    <Card className="week-card">
      <Ring size={84} stroke={9} value={tp.week / plan.weeks} label={`שבוע ${tp.week} מתוך ${plan.weeks}`}>
        <b className="ring-num"><bdi>{tp.week}</bdi></b>
      </Ring>
      <div className="stack grow" style={{ gap: 2 }}>
        <b className="big">שבוע <bdi>{tp.week}</bdi> מתוך <bdi>{plan.weeks}</bdi></b>
        <div className="row" style={{ gap: 8 }}>
          <span className="muted">{tp.phase?.name}</span>
          {tp.phase?.isDeload && <Pill>שבוע קל</Pill>}
        </div>
        <span className="small">{tp.daysToRace > 0 ? <>עוד <bdi>{tp.daysToRace}</bdi> ימים למרוץ</> : 'היום המרוץ!'}</span>
      </div>
    </Card>
  );
}

function heroContent(tp) {
  const m = tp.main;
  const time = plan.schedule[tp.dayKey]?.time;
  if (m.type === 'strength') {
    const w = plan.workouts[m.workoutId];
    return {
      pose: 'flex', time,
      title: `אימון כוח · ${w.title}`,
      desc: `${w.exercises.length} תרגילים${m.session?.offSchedule ? ' · בחירה חופשית'
        : m.moved && m.scheduledDay ? ` · הועבר מיום ${DAY_NAMES_HE[m.scheduledDay]} כדי לשמור על A→B→C` : ''}`,
      href: `#/strength/${m.workoutId}`, done: m.done,
      cta: m.done ? 'צפייה באימון' : m.inProgress ? 'להמשיך את האימון' : 'יאללה, מתחילים',
    };
  }
  if (m.type === 'run' || m.type === 'race') {
    const run = m.type === 'race' ? plan.runWeeks[plan.runWeeks.length - 1].saturday : m.run;
    return {
      pose: 'run', time,
      title: m.type === 'race' ? 'יום המרוץ' : 'ריצה',
      desc: describeRun(run),
      note: run?.note,
      sub: `כולל 5 דק' חימום ו-5 דק' קירור בהליכה${m.runWeek && m.runWeek !== tp.week ? ` · שבוע ריצה ${m.runWeek} (חזרה על שבוע)` : ''}`,
      href: '#/run', done: m.done,
      cta: m.done ? 'צפייה בריצה' : 'יאללה, מתחילים',
    };
  }
  if (m.type === 'weekDone') {
    return { pose: 'celebrate', title: 'השבוע הושלם 🎉', desc: 'A, B ו-C בוצעו השבוע. אפשר לנוח, או לבחור אימון אחר.' };
  }
  if (m.type === 'rest') {
    return {
      pose: 'sleep',
      title: `מנוחה${tp.kneeRoutine ? ' + שגרת ברך' : ''}`,
      desc: m.strengthWeekDone ? 'כל אימוני הכוח של השבוע הושלמו.' : 'יום להתאושש. הגוף נבנה במנוחה.',
    };
  }
  if (m.type === 'before') return { pose: 'wave', title: `התוכנית מתחילה בעוד ${m.startsIn} ימים`, desc: 'מתחממים.' };
  return { pose: 'celebrate', title: 'התוכנית הסתיימה. כל הכבוד!', desc: '13 שבועות, 5 ק"מ.' };
}

function HeroCard({ tp, highPain, meta, onOther }) {
  const h = heroContent(tp);
  const pose = highPain && tp.status === 'active' ? 'drink' : h.pose;
  const start = () => {
    unlockAudio(); // iOS: sound only after a tap
    if (!h.done) maybeAskOnFirstStart(meta); // first workout: ask for lock-screen notifications
    go(h.href.slice(2));
  };
  return (
    <Card hero className="hero-card">
      <Stage height={210} radius={22}
        start={h.time ? <Pill tone="ghost" className="on-stage"><bdi>{h.time}</bdi></Pill> : null}
        end={h.done ? <Pill tone="accent">✓ בוצע</Pill> : null}>
        <Kilo pose={pose} size={190} />
      </Stage>
      <div className="stack" style={{ gap: 4 }}>
        <h2>{h.title}</h2>
        {h.desc && <p className="big-desc">{h.desc}</p>}
        {h.note && <p className="tip">{h.note}</p>}
        {h.sub && <p className="small muted">{h.sub}</p>}
        {highPain && tp.status === 'active' && <p className="tip">הברך מבקשת יום קל. שקול להוריד 20% ברגליים</p>}
      </div>
      {h.href && (
        <Button variant={h.done ? 'secondary' : 'primary'} block onClick={start}>{h.cta}</Button>
      )}
      {/* No workout planned today (rest / week done): "אימון אחר" is the main button of the card */}
      {!h.href && onOther && <Button variant="primary" block onClick={onOther}>אימון אחר</Button>}
    </Card>
  );
}

function MenuChip({ dayKey }) {
  const menu = getMenu(menuIdForDay(dayKey));
  if (!menu) return null;
  return (
    <a className="menu-chip" href="#/nutrition">
      <span className="pill accent">תפריט <bdi>{menu.id}</bdi></span>
      <span className="stack grow" style={{ gap: 0 }}>
        <span>{menu.title}</span>
        <span className="muted small"><bdi>{menu.totals.kcal}</bdi> קק"ל · <bdi>{menu.totals.protein}</bdi> ג' חלבון</span>
      </span>
      <span className="flip-rtl muted" aria-hidden="true">›</span>
    </a>
  );
}
