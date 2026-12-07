/**
 * Button: variant = primary | secondary | ghost | danger. Pass `href` to render a link.
 * Primary has a pressable "depth" shadow (see .btn.primary in app.css).
 */
export default function Button({ variant = 'secondary', block = false, small = false, href, className = '', ...rest }) {
  const cls = ['btn', variant !== 'secondary' && variant, block && 'block', small && 'small', className]
    .filter(Boolean).join(' ');
  if (href) return <a className={cls} href={href} {...rest} />;
  return <button type="button" className={cls} {...rest} />;
}
