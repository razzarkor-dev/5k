// React hooks over Dexie liveQuery: re-render automatically when stored data changes.
import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { getStrengthSessions, getRunSessions, getBodyEntries, getAllMeta } from './index.js';

export function useLive(querier, deps = [], initial = undefined) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    const sub = liveQuery(querier).subscribe({
      next: setValue,
      error: (e) => console.error('db query failed', e),
    });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}

/** Everything the logic layer needs, kept live. `ready` is false until the first load. */
export function useAppData() {
  const data = useLive(async () => {
    const [strengthSessions, runSessions, bodyEntries, meta] = await Promise.all([
      getStrengthSessions(), getRunSessions(), getBodyEntries(), getAllMeta(),
    ]);
    return { strengthSessions, runSessions, bodyEntries, meta, ready: true };
  }, [], { strengthSessions: [], runSessions: [], bodyEntries: [], meta: {}, ready: false });
  return data;
}
