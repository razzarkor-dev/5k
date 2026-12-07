// Tiny toast bus: toast('text') from anywhere; <Toaster /> (in App) shows it.
const EVENT = '5k-toast';

export function toast(text, { ms = 6000 } = {}) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { text, ms, id: Date.now() } }));
}

/** Show a message only once per device (flag in localStorage — UI state, not app data). */
export function toastOnce(key, text) {
  try {
    if (localStorage.getItem(`5k-once:${key}`)) return;
    localStorage.setItem(`5k-once:${key}`, '1');
  } catch { /* private mode: just show it */ }
  toast(text);
}

export const TOAST_EVENT = EVENT;
