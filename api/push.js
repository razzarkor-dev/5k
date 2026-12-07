// POST /api/push — called only by QStash at the scheduled time. Verifies the QStash signature, then sends a Web Push.
import { Receiver } from '@upstash/qstash';
import { sendNotification, setVapidDetails } from 'web-push';
import { appOrigin, json, validSubscription } from './_lib.js';

export async function POST(request) {
  const signature = request.headers.get('upstash-signature');
  const body = await request.text();
  if (!signature) return json(401, { error: 'signature' });

  const receiver = new Receiver({
    currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY,
    nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY,
  });
  try {
    await receiver.verify({ signature, body, url: `${appOrigin()}/api/push` });
  } catch {
    return json(401, { error: 'signature' });
  }

  let msg;
  try { msg = JSON.parse(body); } catch { return json(400, { error: 'json' }); }
  if (!validSubscription(msg.subscription)) return json(400, { error: 'subscription' });

  setVapidDetails(process.env.VAPID_SUBJECT, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  try {
    await sendNotification(
      msg.subscription,
      JSON.stringify({ title: msg.title, body: msg.body, tag: msg.tag, url: msg.url }),
      { TTL: 60, urgency: 'high' }
    );
    return json(200, { ok: true });
  } catch (e) {
    // 404/410: the subscription is gone. Answer 200 so QStash does not retry a dead endpoint.
    const code = e?.statusCode;
    return json(code === 404 || code === 410 ? 200 : 502, { error: 'push', status: code ?? null });
  }
}
