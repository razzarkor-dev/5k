import { describe, it, expect } from 'vitest';
import { missedAlert, backupAlert, collectAlerts } from './alerts.js';

const strength = (date, workoutId = 'A') => ({ date, workoutId, finished: true, sets: [{ done: true }] });

describe('missedAlert', () => {
  it('no alert within 3 days of the last session', () => {
    const h = { strengthSessions: [strength('2026-12-07')] };
    expect(missedAlert('2026-12-09', h)).toBeNull();
  });
  it('3 days without a planned session → alert with the next window', () => {
    const h = { strengthSessions: [strength('2026-12-07')] }; // Mon; Tue run + Wed B missed
    const a = missedAlert('2026-12-10', h); // Thursday: B moves here
    expect(a).toMatchObject({ id: 'missed-2026-12-07', severity: 'warn' });
    expect(a.suggestion).toContain('B');
  });
  it('counts runs as activity', () => {
    const h = { strengthSessions: [strength('2026-12-07')], runSessions: [{ date: '2026-12-08' }] };
    expect(missedAlert('2026-12-10', h)).toBeNull();
  });
  it('not before the plan starts', () => {
    expect(missedAlert('2026-11-20', {})).toBeNull();
  });
  it('not on a fresh install with nothing logged', () => {
    expect(missedAlert('2026-12-10', {})).toBeNull();
  });
});

describe('backupAlert', () => {
  it('nothing to back up → no alert', () => {
    expect(backupAlert('2026-12-07', null, false)).toBeNull();
  });
  it('never backed up → alert', () => {
    expect(backupAlert('2026-12-07', null, true)).toMatchObject({ action: 'backup' });
  });
  it('7 days after the last backup → alert, 6 days → none', () => {
    expect(backupAlert('2026-12-14', '2026-12-07T10:00:00', true)).not.toBeNull();
    expect(backupAlert('2026-12-13', '2026-12-07T10:00:00', true)).toBeNull();
  });
});

describe('collectAlerts', () => {
  it('drops dismissed alerts', () => {
    const data = { strengthSessions: [strength('2026-12-07')], runSessions: [], bodyEntries: [], meta: { lastBackupAt: '2026-12-07T10:00:00' } };
    expect(collectAlerts('2026-12-10', data).map((a) => a.id)).toEqual(['missed-2026-12-07']);
    data.meta['dismissed:missed-2026-12-07'] = true;
    expect(collectAlerts('2026-12-10', data)).toEqual([]);
  });
  it('includes the run gate from this week', () => {
    const data = {
      strengthSessions: [strength('2026-12-07')],
      runSessions: [{ date: '2026-12-08', planWeek: 3, kneePainDuring: 5 }], // old numbering; week is derived from the date
      bodyEntries: [], meta: { lastBackupAt: '2026-12-08T10:00:00' },
    };
    expect(collectAlerts('2026-12-09', data).map((a) => a.id)).toContain('runGate-w2');
  });
});
