import { describe, it, expect, beforeEach } from 'vitest';
import { cleanItem, originAllowed, validSubscription } from './_lib.js';

const sub = (endpoint) => ({ endpoint, keys: { p256dh: 'x', auth: 'y' } });

describe('validSubscription', () => {
  it('accepts real push services', () => {
    expect(validSubscription(sub('https://web.push.apple.com/abc'))).toBe(true);
    expect(validSubscription(sub('https://fcm.googleapis.com/fcm/send/abc'))).toBe(true);
  });
  it('rejects anything else', () => {
    expect(validSubscription(sub('https://evil.example.com/x'))).toBe(false);
    expect(validSubscription(sub('http://web.push.apple.com/x'))).toBe(false);
    expect(validSubscription({ endpoint: 'https://web.push.apple.com/x' })).toBe(false);
    expect(validSubscription(null)).toBe(false);
  });
});

describe('cleanItem', () => {
  const now = 1_000_000_000;
  it('fireAt must be between 5 s and 3 h ahead', () => {
    expect(cleanItem({ fireAt: now + 4000 }, now)).toBeNull();
    expect(cleanItem({ fireAt: now + 5000 }, now)).not.toBeNull();
    expect(cleanItem({ fireAt: now + 3 * 3600 * 1000 }, now)).not.toBeNull();
    expect(cleanItem({ fireAt: now + 3 * 3600 * 1000 + 1 }, now)).toBeNull();
    expect(cleanItem({ fireAt: 'soon' }, now)).toBeNull();
  });
  it('trims text and keeps only same-site paths', () => {
    const c = cleanItem({ fireAt: now + 60000, title: 'x'.repeat(200), url: 'https://evil.com' }, now);
    expect(c.title).toHaveLength(80);
    expect(c.url).toBe('/');
    expect(cleanItem({ fireAt: now + 60000, url: '/#/run' }, now).url).toBe('/#/run');
  });
});

describe('originAllowed', () => {
  beforeEach(() => { process.env.APP_URL = 'https://5k-lake.vercel.app'; });
  const req = (origin) => ({ headers: new Headers(origin ? { origin } : {}) });
  it('only the app origin', () => {
    expect(originAllowed(req('https://5k-lake.vercel.app'))).toBe(true);
    expect(originAllowed(req('https://other.app'))).toBe(false);
    expect(originAllowed(req(null))).toBe(false);
  });
});
