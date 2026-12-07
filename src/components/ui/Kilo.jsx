// Kilo, the 5k mascot. Pure CSS motion (see .kilo in app.css); off under "Reduce Motion".
export const KILO_POSES = ['flex', 'wave', 'celebrate', 'drink', 'run', 'sleep'];

const CONFETTI_COLORS = ['#C6FF3D', '#FF7A45', '#FFC83D', '#3DA9FF', '#8FC21A'];
const CONFETTI_PIECES = 16;

function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: CONFETTI_PIECES }, (_, i) => (
        <i key={i} style={{
          '--x': `${(i * 37) % 100}%`,
          '--drift': `${((i * 53) % 60) - 30}px`,
          '--delay': `${(i % 5) * 70}ms`,
          '--rot': `${(i * 67) % 360}deg`,
          background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        }} />
      ))}
    </div>
  );
}

/** <Kilo pose="flex|wave|celebrate|drink|run|sleep" size={160} /> */
export default function Kilo({ pose = 'flex', size = 160, alt = '', className = '' }) {
  const p = KILO_POSES.includes(pose) ? pose : 'flex';
  return (
    <div className={`kilo kilo-${p} ${className}`} style={{ width: size, height: size }}>
      {p === 'celebrate' && <Confetti />}
      <img src={`/sprites/kilo-${p}.webp`} width={size} height={size} alt={alt} draggable="false" />
    </div>
  );
}
