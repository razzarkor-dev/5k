// Tiny hash router: #/today, #/strength/A, #/run … (no extra dependency).
import { useEffect, useState } from 'react';

function parse() {
  const h = window.location.hash.replace(/^#\/?/, '');
  const [name = 'today', ...params] = h.split('/').filter(Boolean);
  return { name, params };
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** Keeps the ?date= preview override when navigating. */
export function go(path) {
  window.location.hash = `#/${path}`;
}

export function back(fallback = 'today') {
  if (window.history.length > 1) window.history.back();
  else go(fallback);
}
