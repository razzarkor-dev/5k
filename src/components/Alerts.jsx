import { useState } from 'react';
import Card from './ui/Card.jsx';
import { setMeta } from '../db/index.js';
import { shareBackup } from '../db/backup.js';

/** Alert cards with "הבנתי" (dismiss) and an optional action button. */
export default function Alerts({ alerts, today, runWeekShift = 0 }) {
  const [busy, setBusy] = useState(null);
  if (!alerts.length) return null;
  const dismiss = (a) => setMeta(`dismissed:${a.id}`, true);

  const act = async (a) => {
    setBusy(a.id);
    try {
      if (a.action === 'repeatRunWeek') {
        await setMeta('runWeekShift', runWeekShift + 1);
        await dismiss(a);
      } else if (a.action === 'backup') {
        await shareBackup(today);
      }
    } finally { setBusy(null); }
  };

  return alerts.map((a) => (
    <Card key={a.id} className={`alert-${a.severity}`} role="status">
      <h3>{a.title}</h3>
      <p className="small">{a.why}</p>
      <p><b>הצעה:</b> {a.suggestion}</p>
      <div className="row">
        {a.action === 'repeatRunWeek' && (
          <button className="btn primary grow" disabled={busy === a.id} onClick={() => act(a)}>לחזור על השבוע</button>
        )}
        {a.action === 'backup' && (
          <button className="btn primary grow" disabled={busy === a.id} onClick={() => act(a)}>ייצוא גיבוי</button>
        )}
        <button className="btn grow" onClick={() => dismiss(a)}>הבנתי</button>
      </div>
    </Card>
  ));
}
