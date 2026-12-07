// Lock-screen notifications (filled in by v2 stage 5). Until then: no-ops, timers work on screen + sound.
export function notificationsEnabled() { return false; }
export async function scheduleRest() { return null; }
export async function cancelRest() {}
export async function scheduleRun() { return []; }
export async function cancelRun() {}
