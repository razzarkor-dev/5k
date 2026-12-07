// Backup file export (iOS share sheet → Save to Files / iCloud Drive) and restore.
import { exportAll, importAll, validateBackup, setMeta } from './index.js';

function download(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Creates the JSON backup and opens the share sheet (falls back to a download).
 * Returns 'shared' | 'downloaded' | 'cancelled'. lastBackupAt is set only on success.
 */
export async function shareBackup(today) {
  const obj = await exportAll();
  const name = `5k-backup-${today}.json`;
  const file = new File([JSON.stringify(obj)], name, { type: 'application/json' });
  let result;
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'גיבוי 5k' });
      result = 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
      download(file);
      result = 'downloaded';
    }
  } else {
    download(file);
    result = 'downloaded';
  }
  await setMeta('lastBackupAt', new Date().toISOString());
  return result;
}

/** Reads and validates a backup file. Returns { obj, summary }. Throws with a Hebrew message. */
export async function readBackupFile(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); }
  catch { throw new Error('הקובץ אינו JSON תקין'); }
  const summary = validateBackup(obj);
  return { obj, summary };
}

export { importAll as restoreBackup };
