import { KneeRoutine } from '../components/MorningTasks.jsx';
import { back } from '../components/router.js';

/** Knee routine on any day (free choice from "אימון אחר"). Same checklist as on the Today screen. */
export default function Knee({ today, data }) {
  return (
    <>
      <header className="workout-head">
        <button className="icon-btn" aria-label="חזרה" onClick={() => back('today')}>✕</button>
        <b className="grow">שגרת ברך</b>
      </header>
      <main className="screen no-nav">
        <KneeRoutine today={today} checked={data.meta['kneeRoutine:' + today] || []} />
      </main>
    </>
  );
}
