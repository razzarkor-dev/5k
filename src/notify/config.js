// Public VAPID key (safe to publish). Must match VAPID_PUBLIC_KEY in Vercel; the private key lives only in Vercel.
export const VAPID_PUBLIC_KEY = 'BBiW4N0bkRY03x4bqkeVJkMpH7ld4WQ4xdpba5bBNDonsyhCJMrlagUe7_E-ZQvylI7h3d7UiWXjTJ8zmcvxF4w';

// Cancel a pending lock-screen notification this long before it fires when the app is open and visible:
// the app plays its own sound then, and iOS may revoke a subscription whose pushes show nothing.
export const CANCEL_WHEN_VISIBLE_LEAD_MS = 3000;
