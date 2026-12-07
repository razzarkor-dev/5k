import { useEffect, useState } from 'react';
import { notificationsEnabled, onNotifyChange } from './index.js';

/** Live "can we notify on the lock screen?" flag. */
export default function useNotificationsEnabled() {
  const [on, setOn] = useState(notificationsEnabled);
  useEffect(() => onNotifyChange(() => setOn(notificationsEnabled())), []);
  return on;
}
