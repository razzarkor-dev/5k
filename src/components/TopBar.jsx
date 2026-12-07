import { back } from './router.js';
import TopBarGear from './TopBarGear.jsx';

/** Screen header. `showBack` shows a back arrow (flipped for RTL); `settings` shows the gear. */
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
        {settings && <TopBarGear />}
      </div>
    </header>
  );
}
