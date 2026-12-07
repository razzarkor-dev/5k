import { useRef, useState } from 'react';
import TopBar from '../components/TopBar.jsx';
import Card from '../components/ui/Card.jsx';
import { clearAll, ensurePersistentStorage, setMeta } from '../db/index.js';
import { shareBackup, readBackupFile, restoreBackup } from '../db/backup.js';
import { isStandalone } from '../components/InstallGate.jsx';
import { planWeek, runWeekFor } from '../logic/schedule.js';

const TABLE_HE = {
  strengthSessions: 'אימוני כוח', runSessions: 'ריצות', bodyEntries: 'רישומי גוף',
  mealChecks: 'ימי תזונה', shoppingChecks: 'רשימות קניות', meta: 'הגדרות',
};

function fmtDateTime(iso) {
  if (!iso) return 'עדיין לא';
  const d = new Date(iso);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function Settings({ today, data, storage, onStorage }) {
  const [msg, setMsg] = useState('');
  const [pending, setPending] = useState(null); // { obj, summary } awaiting restore confirmation
  const [resetStep, setResetStep] = useState(0);
  const fileRef = useRef(null);
  const shift = data.meta.runWeekShift || 0;
  const week = planWeek(today);

  const doExport = async () => {
    setMsg('');
    try {
      const r = await shareBackup(today);
      setMsg(r === 'cancelled' ? 'הייצוא בוטל' : 'הגיבוי נוצר ✓');
    } catch (e) { setMsg(`שגיאה בייצוא: ${e.message}`); }
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try { setPending(await readBackupFile(f)); setMsg(''); }
    catch (err) { setMsg(err.message); }
  };

  const doRestore = async () => {
    try {
      await restoreBackup(pending.obj);
      setPending(null);
      setMsg('השחזור הושלם ✓');
    } catch (e) { setMsg(`שגיאה בשחזור: ${e.message}`); }
  };

  const doReset = async () => {
    await clearAll();
    setResetStep(0);
    setMsg('כל הנתונים נמחקו');
  };

  const retryPersist = async () => onStorage(await ensurePersistentStorage());

  return (
    <>
      <TopBar title="הגדרות" showBack />
      <main className="screen no-nav">
        {msg && <Card className="alert-info" role="status"><p>{msg}</p></Card>}

        <Card>
          <h2>גיבוי</h2>
          <p className="muted">גיבוי אחרון: {fmtDateTime(data.meta.lastBackupAt)}</p>
          <button className="btn primary block" onClick={doExport}>ייצוא גיבוי</button>
          <p className="small muted">נפתח חלון השיתוף: בוחרים "שמירה בקבצים" ← iCloud Drive.</p>
          <button className="btn block" onClick={() => fileRef.current?.click()}>שחזור מגיבוי</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} />
          {pending && (
            <div className="card alert-warn">
              <b>לדרוס את כל הנתונים במכשיר?</b>
              <p className="small">
                בקובץ: {Object.entries(pending.summary).filter(([, n]) => n).map(([t, n]) => `${n} ${TABLE_HE[t]}`).join(' · ') || 'ריק'}
                <br />מתאריך {fmtDateTime(pending.obj.exportedAt)}
              </p>
              <div className="row">
                <button className="btn danger grow" onClick={doRestore}>כן, לשחזר</button>
                <button className="btn grow" onClick={() => setPending(null)}>ביטול</button>
              </div>
            </div>
          )}
        </Card>

        <Card>
          <h2>שמירת נתונים</h2>
          <p>שמירה קבועה: <b>{storage == null ? 'בודק…' : !storage.supported ? 'לא נתמך' : storage.persisted ? 'כן ✓' : 'לא'}</b></p>
          <p>מצב: <b>{isStandalone() ? 'אפליקציה מותקנת ✓' : 'דפדפן (הנתונים נפרדים מהאפליקציה)'}</b></p>
          {storage && storage.supported && !storage.persisted && (
            <button className="btn block" onClick={retryPersist}>לבקש שמירה קבועה שוב</button>
          )}
          <p className="small muted">באייפון, אפליקציה שמותקנת במסך הבית שומרת נתונים לאורך זמן. גיבוי שבועי הוא רשת הביטחון.</p>
        </Card>

        <Card>
          <h2>ריצה</h2>
          {typeof week === 'number' && week >= 1 && (
            <p>שבוע תוכנית {week} · שבוע ריצה {runWeekFor(week, shift)}{shift ? ` (חזרה על ${shift})` : ''}</p>
          )}
          <button className="btn block" onClick={() => setMeta('runWeekShift', shift + 1)}>לחזור על שבוע ריצה</button>
          {shift > 0 && (
            <button className="btn ghost block" onClick={() => setMeta('runWeekShift', shift - 1)}>ביטול חזרה אחת</button>
          )}
        </Card>

        <Card>
          <h2>איפוס</h2>
          {resetStep === 0 && <button className="btn danger block" onClick={() => setResetStep(1)}>מחיקת כל הנתונים</button>}
          {resetStep === 1 && (
            <>
              <p>זה ימחק את כל האימונים, הריצות, השקילות וההגדרות. מומלץ לייצא גיבוי קודם.</p>
              <div className="row">
                <button className="btn danger grow" onClick={() => setResetStep(2)}>המשך</button>
                <button className="btn grow" onClick={() => setResetStep(0)}>ביטול</button>
              </div>
            </>
          )}
          {resetStep === 2 && (
            <>
              <p><b>בטוח? אי אפשר לבטל את זה.</b></p>
              <div className="row">
                <button className="btn danger grow" onClick={doReset}>כן, למחוק הכול</button>
                <button className="btn grow" onClick={() => setResetStep(0)}>ביטול</button>
              </div>
            </>
          )}
        </Card>

        <p className="small muted" style={{ textAlign: 'center' }}>5k · כל הנתונים נשמרים רק במכשיר הזה</p>
      </main>
    </>
  );
}
