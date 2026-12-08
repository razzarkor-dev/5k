import { useEffect, useRef, useState } from 'react';
import KiloView from './Kilo.jsx';
import { EXERCISES, STATES } from './poses/index.js';
import { exerciseIndex } from '../plan/index.js';
import { parseTempo } from '../logic/tempo.js';
import { back } from '../components/router.js';

const STATE_LABEL = {
  idle: 'מנוחה', wave: 'נפנוף', flex: 'שריר', drink: 'שותה', run: 'ריצה', walk: 'הליכה',
  celebrate: 'חגיגה', tired: 'עייף', sleep: 'שינה', nudge: 'מעודד',
};
const EXTRA_IDS = ['box_squat', 'wallsit_c', 'leg_ext_slow'];

/**
 * Internal test page (#/kilo-lab): every exercise and state, slow motion, tempo, skeleton.
 * #/kilo-lab/<pose>/<seconds>[/<progress>] shows one frozen moment only (for screenshots).
 */
export default function KiloLab({ params = [] }) {
  const names = exerciseIndex();
  const exIds = [...new Set([...Object.keys(names), ...EXTRA_IDS])];
  const [pose, setPose] = useState(params[0] || 'goblet_box_squat');
  const at = params[1] != null ? Number(params[1]) : null;
  if (at != null) {
    const e = names[params[0]] || names[EXERCISES[params[0]]?.aliasOf];
    const tp = e ? parseTempo(e.note, e.name) : null;
    return (
      <div className="lab-shot">
        <KiloView pose={params[0]} at={at} tempo={tp?.label ? tp : null} progress={params[2] != null ? Number(params[2]) : undefined}
          size={Math.min(window.innerWidth, window.innerHeight, 480)} alt={params[0]} />
      </div>
    );
  }
  const [slow, setSlow] = useState(false);
  const [useTempo, setUseTempo] = useState(true);
  const [skeleton, setSkeleton] = useState(false);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(true);
  const engineRef = useRef(null);
  const [info, setInfo] = useState('');

  const ex = names[pose] || names[EXERCISES[pose]?.aliasOf];
  const timed = EXERCISES[pose]?.timed;
  const tempo = useTempo && ex ? parseTempo(ex.note, ex.name) : null;

  // Timed sets: progress runs 0 → 1 over 20 s (loops) unless dragged.
  const [autoHold, setAutoHold] = useState(true);
  useEffect(() => {
    if (!timed || !autoHold) return undefined;
    const t0 = performance.now();
    const id = setInterval(() => setProgress(((performance.now() - t0) / 20000) % 1), 100);
    return () => clearInterval(id);
  }, [timed, autoHold, pose]);

  useEffect(() => {
    const id = setInterval(() => {
      const e = engineRef.current;
      if (e) setInfo(`${e.phase || ''} · ${e.frameMs.toFixed(2)} ms/פריים`);
    }, 300);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      <header className="workout-head">
        <button className="icon-btn" aria-label="חזרה" onClick={() => back('settings')}>✕</button>
        <b className="grow">מעבדת קילו</b>
        <span className="small muted ltr"><bdi>{info}</bdi></span>
      </header>
      <main className="screen no-nav kilo-lab">
        <div className="lab-stage">
          <KiloView pose={pose} tempo={tempo?.label ? tempo : null} playing={playing} timed={timed} progress={progress}
            slow={slow} skeleton={skeleton} size={Math.min(window.innerWidth - 32, 420)} engineRef={engineRef} alt={`קילו: ${pose}`} />
        </div>
        <div className="row wrap lab-toggles">
          <label className="check-row"><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> הילוך איטי (×0.4)</label>
          <label className="check-row"><input type="checkbox" checked={useTempo} onChange={(e) => setUseTempo(e.target.checked)} /> קצב מהתוכנית{tempo?.label ? ` (${tempo.label})` : ''}</label>
          <label className="check-row"><input type="checkbox" checked={skeleton} onChange={(e) => setSkeleton(e.target.checked)} /> הצג שלד</label>
          <label className="check-row"><input type="checkbox" checked={playing} onChange={(e) => setPlaying(e.target.checked)} /> מנגן</label>
        </div>
        {timed && (
          <label className="stack" style={{ gap: 4 }}>
            <span className="small muted">התקדמות בסט (זמן): <bdi>{Math.round(progress * 100)}%</bdi></span>
            <input type="range" min="0" max="1" step="0.01" value={progress}
              onChange={(e) => { setAutoHold(false); setProgress(Number(e.target.value)); }} />
          </label>
        )}
        <h3>מצבים</h3>
        <div className="lab-grid">
          {Object.keys(STATE_LABEL).map((s) => (
            <button key={s} className={`lab-btn ${pose === s ? 'on' : ''} ${STATES[s] ? '' : 'todo'}`} onClick={() => setPose(s)}>{STATE_LABEL[s]}</button>
          ))}
        </div>
        <h3>תרגילים</h3>
        <div className="lab-grid">
          {exIds.map((id) => (
            <button key={id} className={`lab-btn ${pose === id ? 'on' : ''} ${EXERCISES[id] ? '' : 'todo'}`} onClick={() => setPose(id)}>
              {names[id]?.name || id}
            </button>
          ))}
        </div>
      </main>
    </>
  );
}
