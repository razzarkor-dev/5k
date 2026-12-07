/** Small rounded chip. tone = default | accent | coral | ghost. `dot` shows a status dot (true = on). */
export default function Pill({ tone = '', dot, children, className = '', ...rest }) {
  return (
    <span className={`pill ${tone} ${className}`} {...rest}>
      {dot !== undefined && <span className={`dot ${dot ? 'on' : ''}`} aria-hidden="true" />}
      {children}
    </span>
  );
}
