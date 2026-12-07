/** White stage that always holds the mascot. `start`/`end` render corner chips (RTL-aware). */
export default function Stage({ height = 200, radius = 24, start, end, children, className = '', ...rest }) {
  return (
    <div className={`stage ${className}`} style={{ height, borderRadius: radius }} {...rest}>
      {start && <div className="corner start">{start}</div>}
      {end && <div className="corner end">{end}</div>}
      {children}
    </div>
  );
}
