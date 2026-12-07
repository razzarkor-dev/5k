// Shared helpers for the push functions. Files starting with "_" are not routes on Vercel.

export const MIN_AHEAD_MS = 5 * 1000;        // fireAt must be at least 5 s ahead…
export const MAX_AHEAD_MS = 3 * 60 * 60 * 1000; // …and at most 3 h ahead
export const MAX_ITEMS = 40;                  // one run has ~15 transitions

// Only real push services: the subscription endpoint is called by our server, so never an arbitrary URL.
const PUSH_HOSTS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

export const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export function appOrigin() {
  try { return new URL(process.env.APP_URL).origin; } catch { return null; }
}

/** The request must come from the app's own page (Origin header = APP_URL). */
export function originAllowed(request) {
  const allowed = appOrigin();
  return !!allowed && request.headers.get('origin') === allowed;
}

export function validSubscription(sub) {
  if (!sub || typeof sub !== 'object' || typeof sub.endpoint !== 'string') return false;
  if (!sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') return false;
  try {
    const u = new URL(sub.endpoint);
    return u.protocol === 'https:' && PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch { return false; }
}

const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

/** A notification item from the client: { fireAt, title, body, tag, url }. */
export function cleanItem(item, now) {
  const fireAt = Number(item?.fireAt);
  if (!Number.isFinite(fireAt)) return null;
  if (fireAt < now + MIN_AHEAD_MS || fireAt > now + MAX_AHEAD_MS) return null;
  const url = str(item.url, 100);
  return {
    fireAt,
    title: str(item.title, 80) || '5k',
    body: str(item.body, 160),
    tag: str(item.tag, 40) || '5k',
    url: url.startsWith('/') ? url : '/',
  };
}
