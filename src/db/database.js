// Dexie schema. Only modules inside src/db/ may import this file.
import Dexie from 'dexie';

export const db = new Dexie('5k');

db.version(1).stores({
  strengthSessions: '++id, date, workoutId, planWeek',
  runSessions: '++id, date, planWeek',
  bodyEntries: '++id, &date',
  mealChecks: '&date',
  shoppingChecks: '&weekStart',
  meta: '&key',
});

export const TABLES = ['strengthSessions', 'runSessions', 'bodyEntries', 'mealChecks', 'shoppingChecks', 'meta'];
