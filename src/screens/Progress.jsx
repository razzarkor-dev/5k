import { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import TopBar from '../components/TopBar.jsx';
import Card from '../components/ui/Card.jsx';
import { exerciseIndex } from '../plan/index.js';
import { weeklyAvgWeight } from '../logic/body.js';
import { exerciseHistory } from '../logic/progression.js';
import { formatHe } from '../logic/dates.js';

const MAIN_LIFTS = ['bench', 'deadlift', 'db_ohp', 'pullup', 'hip_thrust'];
const SHORT = { bench: 'לחיצת חזה', deadlift: 'דדליפט', db_ohp: 'לחיצת כתפיים', pullup: 'מתח', hip_thrust: 'דחיפת ירכיים' };

// Lime line (green text colour in light mode, where lime has no contrast) and a coral second series.
const MAIN = 'var(--accent-text)';
const SECOND = 'var(--coral-text)'; // ≥3:1 as a line on white; plain coral in dark mode
const axis = { fill: 'var(--muted)', fontSize: 12, fontFamily: 'Rubik, sans-serif' };
const tooltipStyle = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 14, direction: 'rtl', color: 'var(--text)' },
  labelStyle: { color: 'var(--muted)' },
};

function Chart({ data, lines, xKey = 'x', unit = '', domain = ['auto', 'auto'] }) {
  if (!data.length) return <p className="empty">אין עדיין נתונים</p>;
  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--line)" strokeOpacity={0.5} vertical={false} />
          <XAxis dataKey={xKey} tick={axis} stroke="var(--line)" tickLine={false} />
          <YAxis tick={axis} axisLine={false} tickLine={false} domain={domain} unit={unit} />
          <Tooltip {...tooltipStyle} />
          {lines.length > 1 && <Legend wrapperStyle={{ fontFamily: 'Rubik, sans-serif' }} />}
          {lines.map((l) => (
            <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={l.color}
              strokeWidth={3.5} dot={{ r: 4, strokeWidth: 0, fill: l.color }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Progress({ data }) {
  const [lift, setLift] = useState('bench');
  const exIdx = useMemo(() => exerciseIndex(), []);

  const weight = useMemo(
    () => weeklyAvgWeight(data.bodyEntries).map((w) => ({ x: String(w.week), weight: w.avg })),
    [data.bodyEntries]
  );
  const waist = useMemo(
    () => data.bodyEntries.filter((b) => b.waistCm != null).map((b) => ({ x: formatHe(b.date), waist: b.waistCm })),
    [data.bodyEntries]
  );
  const knee = useMemo(() => {
    const byDate = new Map();
    const put = (date, k, v) => {
      if (v == null) return;
      const row = byDate.get(date) || { date, x: formatHe(date) };
      row[k] = row[k] == null ? v : Math.max(row[k], v);
      byDate.set(date, row);
    };
    data.bodyEntries.forEach((b) => put(b.date, 'morning', b.kneePainMorning));
    data.strengthSessions.forEach((s) => put(s.date, 'during', s.kneePainDuring));
    data.runSessions.forEach((r) => put(r.date, 'during', r.kneePainDuring));
    return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  }, [data]);
  const liftData = useMemo(
    () => exerciseHistory(lift, data.strengthSessions).map((h) => ({
      x: formatHe(h.date),
      weight: Math.max(...h.sets.map((s) => Number(s.weight) || 0)),
      reps: h.sets.reduce((a, s) => a + (Number(s.reps) || 0), 0),
    })),
    [lift, data.strengthSessions]
  );
  const runs = useMemo(
    () => data.runSessions.map((r) => ({ x: formatHe(r.date), min: r.runMinutes })),
    [data.runSessions]
  );

  return (
    <>
      <TopBar title="התקדמות" settings />
      <main className="screen">
        <Card>
          <h3>ממוצע משקל שבועי (ק"ג, לפי שבוע תוכנית)</h3>
          <Chart data={weight} lines={[{ key: 'weight', name: 'משקל', color: MAIN }]} />
        </Card>
        <Card>
          <h3>היקף מותניים (ס"מ)</h3>
          <Chart data={waist} lines={[{ key: 'waist', name: 'מותניים', color: MAIN }]} />
        </Card>
        <Card>
          <h3>כאב ברך (0–10)</h3>
          <Chart data={knee} domain={[0, 10]} lines={[
            { key: 'morning', name: 'בבוקר', color: MAIN },
            { key: 'during', name: 'בזמן פעילות', color: SECOND },
          ]} />
        </Card>
        <Card>
          <h3>משקל בתרגילים מרכזיים</h3>
          <div className="row wrap" style={{ gap: 6 }}>
            {MAIN_LIFTS.map((id) => (
              <button key={id} className={`pill lift-pill ${lift === id ? 'accent' : 'ghost'}`}
                onClick={() => setLift(id)}>{SHORT[id]}</button>
            ))}
          </div>
          <p className="small muted">{exIdx[lift]?.name} · המשקל הגבוה בכל אימון</p>
          <Chart data={liftData} lines={[{ key: 'weight', name: 'משקל', color: MAIN }]} />
        </Card>
        <Card>
          <h3>דקות ריצה רציפות</h3>
          <Chart data={runs} lines={[{ key: 'min', name: 'דקות', color: MAIN }]} />
        </Card>
      </main>
    </>
  );
}
