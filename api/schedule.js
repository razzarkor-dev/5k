// POST /api/schedule  { subscription, items: [{ fireAt, title, body, tag, url }] }   (or a single item inline)
// → { messageIds: [...] } — one delayed QStash message per item, delivered to /api/push at fireAt.
import { Client } from '@upstash/qstash';
import { appOrigin, cleanItem, json, MAX_ITEMS, originAllowed, validSubscription } from './_lib.js';

export async function POST(request) {
  if (!originAllowed(request)) return json(403, { error: 'origin' });
  if (!process.env.QSTASH_TOKEN) return json(503, { error: 'not configured' });

  let input;
  try { input = await request.json(); } catch { return json(400, { error: 'json' }); }
  const { subscription } = input || {};
  if (!validSubscription(subscription)) return json(400, { error: 'subscription' });

  const raw = Array.isArray(input.items) ? input.items : [input];
  if (raw.length > MAX_ITEMS) return json(400, { error: 'too many' });
  const now = Date.now();
  const items = raw.map((it) => cleanItem(it, now));
  if (!items.length || items.some((x) => !x)) return json(400, { error: 'fireAt must be 5 s – 3 h ahead' });

  const client = new Client({ token: process.env.QSTASH_TOKEN });
  const target = `${appOrigin()}/api/push`;
  const messages = items.map(({ fireAt, ...msg }) => ({
    url: target,
    body: { subscription, ...msg },
    notBefore: Math.round(fireAt / 1000), // unix seconds
    retries: 1, // a late notification is worse than none
  }));
  try {
    const res = await client.batchJSON(messages);
    return json(200, { messageIds: res.map((r) => r.messageId) });
  } catch (e) {
    return json(502, { error: 'qstash', detail: String(e?.message || e).slice(0, 200) });
  }
}
