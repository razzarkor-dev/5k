import { useEffect, useState } from 'react';
import { toastOnce } from './toast.js';

const UNSUPPORTED_MSG = 'כדי שהמסך יישאר דלוק, עדכן ל-iOS 18.4 ומעלה';

/**
 * Keeps the screen on while `active` (workout / run in progress).
 * Re-requests when the app becomes visible again (iOS drops the lock when hidden), releases when done.
 * Installed iPhone apps support this from iOS 18.4; otherwise a one-time message is shown.
 * Returns 'on' | 'off' | 'unsupported' | 'failed'.
 */
export default function useWakeLock(active) {
  const [state, setState] = useState('off');

  useEffect(() => {
    if (!active) { setState('off'); return undefined; }
    if (!('wakeLock' in navigator)) {
      setState('unsupported');
      toastOnce('wakelock', UNSUPPORTED_MSG);
      return undefined;
    }
    let lock = null;
    let alive = true;
    const request = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const l = await navigator.wakeLock.request('screen');
        if (!alive) { l.release().catch(() => {}); return; }
        lock = l;
        setState('on');
        l.addEventListener('release', () => { if (alive) setState('off'); });
      } catch {
        if (alive) { setState('failed'); toastOnce('wakelock', UNSUPPORTED_MSG); }
      }
    };
    request();
    const onVis = () => { if (document.visibilityState === 'visible') request(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, [active]);

  return state;
}
