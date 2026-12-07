// The ONLY gateway to stored data. Screens import from here, never from Dexie.
// Swapping to a server later means re-implementing these functions only.
import { db, TABLES } from './database.js';

const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.id || 0) - (b.id || 0));

// ---------- Strength ----------
export async function getStrengthSessions() {
  return (await db.strengthSessions.toArray()).sort(byDate);
}
export async function saveStrengthSession(session) {
  const rec = { ...session, updatedAt: Date.now() };
  const id = await db.strengthSessions.put(rec);
  return id;
}
export async function deleteStrengthSession(id) {
  return db.strengthSessions.delete(id);
}

// ---------- Run ----------
export async function getRunSessions() {
  return (await db.runSessions.toArray()).sort(byDate);
}
export async function saveRunSession(session) {
  return db.runSessions.put({ ...session, updatedAt: Date.now() });
}

// ---------- Body ----------
export async function getBodyEntries() {
  return (await db.bodyEntries.toArray()).sort(byDate);
}
/** One entry per date; merges the patch into it (null/'' clears a field). */
export async function upsertBodyEntry(date, patch) {
  return db.transaction('rw', db.bodyEntries, async () => {
    const existing = await db.bodyEntries.where('date').equals(date).first();
    const clean = {};
    for (const [k, v] of Object.entries(patch)) clean[k] = v === '' || v === undefined ? null : v;
    if (existing) await db.bodyEntries.update(existing.id, clean);
    else await db.bodyEntries.add({ date, ...clean });
  });
}

// ---------- Meals ----------
export async function getMealCheck(date) {
  return (await db.mealChecks.get(date)) || null;
}
export async function setMealCheck(date, menuId, doneMealIndexes) {
  return db.mealChecks.put({ date, menuId, doneMealIndexes });
}

// ---------- Shopping ----------
export async function getShoppingCheck(weekStart) {
  return (await db.shoppingChecks.get(weekStart)) || { weekStart, checkedItems: [] };
}
export async function setShoppingCheck(weekStart, checkedItems) {
  return db.shoppingChecks.put({ weekStart, checkedItems });
}

// ---------- Meta (key/value) ----------
export async function getMeta(key, fallback = null) {
  const row = await db.meta.get(key);
  return row ? row.value : fallback;
}
export async function setMeta(key, value) {
  return db.meta.put({ key, value });
}
export async function getAllMeta() {
  const rows = await db.meta.toArray();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// ---------- Backup / restore ----------
export const BACKUP_FORMAT = '5k-backup';

export async function exportAll() {
  const data = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  return { format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), data };
}

/** Throws if the object is not a 5k backup. Returns a per-table count summary. */
export function validateBackup(obj) {
  if (!obj || obj.format !== BACKUP_FORMAT || !obj.data) throw new Error('הקובץ אינו גיבוי של 5k');
  const summary = {};
  for (const t of TABLES) {
    if (obj.data[t] && !Array.isArray(obj.data[t])) throw new Error(`טבלה פגומה: ${t}`);
    summary[t] = (obj.data[t] || []).length;
  }
  return summary;
}

/** Replaces ALL data with the backup, atomically. lastBackupAt is kept from the device. */
export async function importAll(obj) {
  validateBackup(obj);
  const keepLastBackup = await getMeta('lastBackupAt');
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      const rows = obj.data[t] || [];
      if (rows.length) await db.table(t).bulkPut(rows);
    }
    if (keepLastBackup) await db.meta.put({ key: 'lastBackupAt', value: keepLastBackup });
  });
}

export async function clearAll() {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) await db.table(t).clear();
  });
}

// ---------- Storage persistence ----------
export async function ensurePersistentStorage() {
  if (!navigator.storage?.persisted) return { supported: false, persisted: false };
  let persisted = await navigator.storage.persisted();
  if (!persisted && navigator.storage.persist) persisted = await navigator.storage.persist();
  return { supported: true, persisted };
}

export { useLive, useAppData } from './hooks.js';
