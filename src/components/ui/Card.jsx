/** Surface card: --surface, --radius-card, padding 16, 1px --line border. `hero` = larger radius. */
export default function Card({ className = '', hero = false, children, ...rest }) {
  return <section className={`card ${hero ? 'hero' : ''} ${className}`} {...rest}>{children}</section>;
}
