import { useEffect, useState } from 'react';
import { TOAST_EVENT } from './toast.js';

export default function Toaster() {
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    const on = (e) => setMsg(e.detail);
    window.addEventListener(TOAST_EVENT, on);
    return () => window.removeEventListener(TOAST_EVENT, on);
  }, []);
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), msg.ms);
    return () => clearTimeout(t);
  }, [msg]);
  if (!msg) return null;
  return (
    <div className="toast" role="status">
      <span>{msg.text}</span>
      <button onClick={() => setMsg(null)} aria-label="סגירה">✕</button>
    </div>
  );
}
