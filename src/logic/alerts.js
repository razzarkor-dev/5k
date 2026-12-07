// Alerts shown as cards on the Today screen. Each alert: { id, severity, title, why, suggestion, action? }
import { plan } from '../plan/index.js';
import { addDays, daysBetween, dayKey, DAY_NAMES_HE, toISO } from './dates.js';
import { planWeek, sessionCounts, nextStrengthWindow, todayPlan } from './schedule.js';
import { runProgressGate } from './runGate.js';
import { weightTrendAlert } from './body.js';

export const BACKUP_EVERY_DAYS = 7;

/**
 * 9. missedAlert: `missedWorkoutDays` (3) days passed since the last logged session
 * while at least one session was planned in between → suggest the next window.
 */
export function missedAlert(today, history = {}) {
  const week = planWeek(today);
  if (typeof week !== 'number' || week < 1) return null;
  const dates = [
    ...(history.strengthSessions || []).filter(sessionCounts).map((s) => s.date),
    ...(history.runSessions || []).map((r) => r.date),
  ].filter((d) => d < today);
  // Nothing logged yet (fresh install mid-plan): the Today card already says what to do.
  if (!dates.length) return null;
  const last = dates.sort().at(-1);
  const gap = daysBetween(last, today);
  if (gap < plan.rules.missedWorkoutDays) return null;

  let missedPlanned = 0;
  for (let d = addDays(last, 1); d < today; d = addDays(d, 1)) {
    const t = plan.schedule[dayKey(d)].type;
    if (t === 'strength' || t === 'run') missedPlanned++;
  }
  if (!missedPlanned) return null;

  const tp = todayPlan(today, history);
  let suggestion;
  if (tp.main.type === 'strength' || tp.main.type === 'run') {
    suggestion = tp.main.type === 'strength'
      ? `היום: אימון ${tp.main.workoutId}. גם אימון קצר עדיף על כלום.`
      : 'היום: הריצה המתוכננת. אפשר להתחיל ממנה.';
  } else {
    const next = nextStrengthWindow(today, history);
    suggestion = next
      ? `החלון הבא: אימון ${next.workoutId} ביום ${DAY_NAMES_HE[dayKey(next.date)]}`
      : 'לחזור למסלול באימון הבא בלוח.';
  }
  return {
    id: `missed-${last}`,
    severity: 'warn',
    title: `${gap} ימים בלי אימון`,
    why: `האימון האחרון שנרשם: ${last.split('-').reverse().slice(0, 2).join('.')}`,
    suggestion,
  };
}

/** "Time to back up": never backed up (with data), or 7+ days since the last backup. */
export function backupAlert(today, lastBackupAt, hasData) {
  if (!hasData) return null;
  const days = lastBackupAt ? daysBetween(toISO(new Date(lastBackupAt)), today) : null;
  if (days !== null && days < BACKUP_EVERY_DAYS) return null;
  return {
    id: `backup-${today}`,
    severity: 'info',
    title: 'הגיע הזמן לגבות',
    why: days === null ? 'עדיין לא נוצר גיבוי' : `הגיבוי האחרון לפני ${days} ימים`,
    suggestion: 'ייצוא קובץ גיבוי ושמירה ב-iCloud Drive (קבצים)',
    action: 'backup',
  };
}

/** All active alerts for today, minus the ones dismissed ("הבנתי") in meta. */
export function collectAlerts(today, data) {
  const meta = data.meta || {};
  const history = {
    strengthSessions: data.strengthSessions || [],
    runSessions: data.runSessions || [],
    runWeekShift: meta.runWeekShift || 0,
  };
  const week = planWeek(today);
  const alerts = [];

  const missed = missedAlert(today, history);
  if (missed) alerts.push(missed);

  if (typeof week === 'number' && week >= 1) {
    const gate = runProgressGate(week, history.runSessions, data.bodyEntries)
      || (week > 1 ? runProgressGate(week - 1, history.runSessions, data.bodyEntries) : null);
    if (gate) alerts.push(gate);
    const wt = weightTrendAlert(data.bodyEntries || [], week);
    if (wt) alerts.push(wt);
  }

  const hasData = history.strengthSessions.length + history.runSessions.length + (data.bodyEntries || []).length > 0;
  const bk = backupAlert(today, meta.lastBackupAt, hasData);
  if (bk) alerts.push(bk);

  return alerts.filter((a) => !meta[`dismissed:${a.id}`]);
}
