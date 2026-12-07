// POST /api/cancel  { messageIds: [...] }  (or { messageId }) → cancels pending QStash messages.
import { Client } from '@upstash/qstash';
import { json, originAllowed } from './_lib.js';

const ID = /^[A-Za-z0-9_\-=]{6,120}$/;

export async function POST(request) {
  if (!originAllowed(request)) return json(403, { error: 'origin' });
  if (!process.env.QSTASH_TOKEN) return json(503, { error: 'not configured' });

  let input;
  try { input = await request.json(); } catch { return json(400, { error: 'json' }); }
  const ids = (Array.isArray(input?.messageIds) ? input.messageIds : [input?.messageId])
    .filter((id) => typeof id === 'string' && ID.test(id))
    .slice(0, 40);
  if (!ids.length) return json(400, { error: 'messageIds' });

  const client = new Client({ token: process.env.QSTASH_TOKEN });
  try {
    const r = await client.messages.cancel(ids);
    return json(200, { cancelled: r?.cancelled ?? ids.length });
  } catch {
    // Already delivered or unknown → nothing left to cancel.
    return json(200, { cancelled: 0 });
  }
}
