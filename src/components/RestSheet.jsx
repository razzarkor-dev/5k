import { useEffect, useRef, useState } from 'react';
import BottomSheet from './ui/BottomSheet.jsx';
import Ring from './ui/Ring.jsx';
import Button from './ui/Button.jsx';
import Kilo from './ui/Kilo.jsx';
import { cue, fmtClock } from './feedback.js';

export const REST_EXTEND_SEC = 30;

/** Remaining rest seconds, live. Timestamp-based (endAt), so it is right again the moment the app is visible. */
export function useRestRemaining(timer) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!timer) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 250);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis); };
  }, [timer]);
  return timer ? Math.max(0, (timer.endAt - now) / 1000) : 0;
}

/** Calls onDone once when the rest reaches 0 (ding only if it ended "live", not long ago). */
export function useRestEnd(timer, remaining, onDone) {
  const fired = useRef(null);
  useEffect(() => {
    if (!timer || remaining > 0 || fired.current === timer.endAt) return;
    fired.current = timer.endAt;
    if (Date.now() - timer.endAt < 5000) cue('rest');
    onDone?.();
  }, [timer, remaining, onDone]);
}

/** Rest sheet: ring with the countdown, Kilo drinking, +30 s and skip. */
export default function RestSheet({ timer, remaining, onClose, onExtend, onSkip, notifyLine }) {
  return (
    <BottomSheet label="מנוחה" onClose={onClose} className="rest-sheet">
      <div className="rest-body">
        <Ring size={150} stroke={12} value={timer.total ? remaining / timer.total : 0}>
          <div className="rest-time" role="timer" aria-live="off"><bdi>{fmtClock(remaining)}</bdi></div>
          <div className="rest-label">מנוחה</div>
        </Ring>
        <div className="rest-kilo">
          <div className="bubble">שתה מים!</div>
          <div className="kilo-circle"><Kilo pose="drink" size={104} /></div>
        </div>
      </div>
      <div className="row">
        <Button variant="primary" className="grow" onClick={onExtend}><bdi>+{REST_EXTEND_SEC} שנ'</bdi></Button>
        <Button className="grow" onClick={onSkip}>דלג</Button>
      </div>
      <p className="small muted" style={{ textAlign: 'center' }}>{notifyLine}</p>
    </BottomSheet>
  );
}
