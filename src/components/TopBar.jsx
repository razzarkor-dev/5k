import { back } from './router.js';

/** Screen header. `onBack` shows a back arrow (flipped for RTL); `settings` shows the gear. */
export default function TopBar({ title, showBack, onBack, settings, right }) {
  return (
    <header className="topbar">
      <div className="row">
        {showBack && (
          <button className="icon-btn" aria-label="חזרה" onClick={onBack || (() => back())}>
            <span className="flip-rtl" aria-hidden="true">←</span>
          </button>
        )}
        <h1>{title}</h1>
      </div>
      <div className="row">
        {right}
        {settings && (
          <a className="icon-btn" href="#/settings" aria-label="הגדרות">⚙︎</a>
        )}
      </div>
    </header>
  );
}
