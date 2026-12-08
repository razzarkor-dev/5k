// Lock-screen notifications: Web Push scheduled through /api/schedule (QStash), cancelled through /api/cancel.
// Everything here is best-effort: without permission, network or server config the timers still run
// on screen with sound, and the UI shows "התראות כבויות".
import { getMeta, setMeta } from '../db/index.js';
import { upcomingTransitions, transitionText } from '../logic/runPlan.js';
import { VAPID_PUBLIC_KEY, CANCEL_WHEN_VISIBLE_LEAD_MS } from './config.js';

const MIN_AHEAD_MS = 6000;               // server accepts ≥ 5 s ahead
const MAX_AHEAD_MS = 3 * 3600 * 1000 - 60000; // server accepts ≤ 3 h ahead
const WATCH_EVERY_MS = 1000;

let subscription = null;   // PushSubscription JSON (also kept in meta.pushSubscription)
let downUntil = 0;         // after a server/network error: treat as off for a minute, then retry
const RETRY_AFTER_MS = 60000;
let restIds = [];          // pending rest notification ids
const pending = new Map(); // id → fireAt, for "cancel when visible"
let chain = Promise.resolve();
const listeners = new Set();

const notifyChange = () => listeners.forEach((fn) => fn());
export function onNotifyChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function pushSupported() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
export function permission() { return pushSupported() ? Notification.permission : 'unsupported'; }

/** True when a lock-screen notification can be expected right now. */
export function notificationsEnabled() {
  return pushSupported() && Notification.permission === 'granted' && !!subscription && navigator.onLine && Date.now() >= downUntil;
}

/** Load saved state on start (subscription, pending ids). */
export async function initNotify() {
  subscription = (await getMeta('pushSubscription')) || null;
  restIds = (await getMeta('restNotify')) || [];
  for (const p of (await getMeta('pushPending')) || []) if (p.at > Date.now()) pending.set(p.id, p.at);
  // Keep the saved subscription in sync with the browser (it can be rotated).
  if (pushSupported() && Notification.permission === 'granted') {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) { subscription = sub.toJSON(); await setMeta('pushSubscription', subscription); }
      else subscription = null;
    } catch { /* keep the saved one */ }
  }
  startWatcher();
  notifyChange();
}

function urlB64ToUint8Array(base64) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const b = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

/**
 * Ask for permission and subscribe. Must be called directly from a tap (iOS rule).
 * Returns 'granted' | 'denied' | 'default' | 'unsupported' | 'error'.
 */
export async function enableNotifications() {
  if (!pushSupported()) return 'unsupported';
  const perm = await Notification.requestPermission(); // first await: still inside the tap
  if (perm !== 'granted') { notifyChange(); return perm; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription())
      || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(VAPID_PUBLIC_KEY) }));
    subscription = sub.toJSON();
    downUntil = 0;
    await setMeta('pushSubscription', subscription);
    notifyChange();
    return 'granted';
  } catch (e) {
    console.warn('push subscribe failed', e);
    notifyChange();
    return 'error';
  }
}

/** Ask once, the first time a workout/run is started (call from the tap handler). */
export function maybeAskOnFirstStart(meta) {
  if (!pushSupported() || Notification.permission !== 'default' || meta?.notifyAsked) return null;
  const p = enableNotifications(); // call first: must stay inside the tap
  setMeta('notifyAsked', true);
  return p;
}

async function api(path, body) {
  let res;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch (e) { markDown(); throw e; }
  if (!res.ok) { markDown(); throw new Error(`${path} ${res.status}`); }
  return res.json();
}

/** Server/network error: show "התראות כבויות" and stop trying for a minute. */
function markDown() {
  downUntil = Date.now() + RETRY_AFTER_MS;
  notifyChange();
  setTimeout(notifyChange, RETRY_AFTER_MS + 50);
}

/** Serialise schedule/cancel calls so a cancel always sees the ids of the schedule before it. */
function enqueue(fn, fallback) {
  const p = chain.then(fn).catch((e) => { console.warn('notify', e?.message || e); return fallback; });
  chain = p;
  return p;
}

function track(ids, ats) {
  ids.forEach((id, i) => pending.set(id, Array.isArray(ats) ? ats[i] : ats));
  savePending();
}
function untrack(ids) { ids.forEach((id) => pending.delete(id)); savePending(); }
function savePending() { setMeta('pushPending', [...pending].map(([id, at]) => ({ id, at }))); }

async function schedule(items) {
  const now = Date.now();
  const ok = items.filter((i) => i.fireAt - now >= MIN_AHEAD_MS && i.fireAt - now <= MAX_AHEAD_MS);
  if (!ok.length) return [];
  const r = await api('/api/schedule', { subscription, items: ok });
  track(r.messageIds, ok.map((i) => i.fireAt));
  return r.messageIds;
}
async function cancelIds(ids) {
  if (!ids?.length) return;
  untrack(ids);
  await api('/api/cancel', { messageIds: ids });
}

// ---- Rest ----
export function scheduleRest(endAt, url = '/') {
  return enqueue(async () => {
    if (!notificationsEnabled()) return null;
    const ids = await schedule([{ fireAt: endAt, title: 'המנוחה נגמרה', body: 'חוזרים לסט הבא', tag: 'rest', url }]);
    restIds = ids;
    await setMeta('restNotify', ids);
    return ids[0] || null;
  }, null);
}
export function cancelRest() {
  return enqueue(async () => {
    const ids = restIds.length ? restIds : (await getMeta('restNotify')) || [];
    restIds = [];
    if (!ids.length) return;
    await setMeta('restNotify', []);
    await cancelIds(ids);
  });
}

// ---- Isometric hold (tag 'hold'): same mechanism as rest ----
let holdIds = [];
export function scheduleHold(endAt, exerciseName, url = '/') {
  return enqueue(async () => {
    if (!notificationsEnabled()) return null;
    const ids = await schedule([{ fireAt: endAt, title: 'הזמן נגמר!', body: `${exerciseName}: הסט הושלם, מתחילה מנוחה`, tag: 'hold', url }]);
    holdIds = ids;
    await setMeta('holdNotify', ids);
    return ids[0] || null;
  }, null);
}
export function cancelHold() {
  return enqueue(async () => {
    const ids = holdIds.length ? holdIds : (await getMeta('holdNotify')) || [];
    holdIds = [];
    if (!ids.length) return;
    await setMeta('holdNotify', []);
    await cancelIds(ids);
  });
}

// ---- Run: one notification per segment change, scheduled at once ----
export function scheduleRun(segs, timer) {
  return enqueue(async () => {
    if (!notificationsEnabled()) return [];
    const items = upcomingTransitions(segs, timer, Date.now())
      .map((t) => ({ fireAt: t.at, ...transitionText(t), tag: 'run', url: '/#/run' }));
    return schedule(items);
  }, []);
}
export function cancelRun(ids) { return enqueue(() => cancelIds(ids)); }

/** A test notification in 10 s (Settings). */
export function scheduleTest() {
  return enqueue(async () => {
    if (!notificationsEnabled()) return false;
    const ids = await schedule([{ fireAt: Date.now() + 10000, title: 'בדיקה מ-5k', body: 'ההתראות עובדות', tag: 'test', url: '/#/settings' }]);
    return ids.length > 0;
  }, false);
}

// While the app is visible, drop a notification just before it fires: the app beeps by itself,
// and iOS may revoke subscriptions whose pushes don't show anything.
let watcher = null;
function startWatcher() {
  if (watcher) return;
  watcher = setInterval(() => {
    if (!pending.size) return;
    const now = Date.now();
    const visible = document.visibilityState === 'visible';
    const due = [];
    for (const [id, at] of pending) {
      if (at < now - 60000) pending.delete(id);
      else if (visible && at - now <= CANCEL_WHEN_VISIBLE_LEAD_MS && at > now) due.push(id);
    }
    if (due.length) {
      restIds = restIds.filter((id) => !due.includes(id));
      holdIds = holdIds.filter((id) => !due.includes(id));
      enqueue(() => cancelIds(due));
    }
  }, WATCH_EVERY_MS);
  window.addEventListener('online', notifyChange);
  window.addEventListener('offline', notifyChange);
}
