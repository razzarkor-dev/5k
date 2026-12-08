import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useRoute } from './components/router.js';
import TabBar from './components/ui/TabBar.jsx';
import Toaster from './components/Toaster.jsx';
import { initNotify } from './notify/index.js';
import InstallGate, { isStandalone } from './components/InstallGate.jsx';
import Today from './screens/Today.jsx';
import Strength from './screens/Strength.jsx';
import Run from './screens/Run.jsx';
import Preview from './screens/Preview.jsx';
import Knee from './screens/Knee.jsx';
import Nutrition from './screens/Nutrition.jsx';
import Shopping from './screens/Shopping.jsx';
import Settings from './screens/Settings.jsx';
import { useAppData, ensurePersistentStorage } from './db/index.js';
import { getToday } from './logic/dates.js';

// Recharts is heavy: load the progress screen only when opened (still precached for offline).
const Progress = lazy(() => import('./screens/Progress.jsx'));
const KiloLab = lazy(() => import('./kilo/KiloLab.jsx')); // internal test page

const NAV_SCREENS = ['today', 'nutrition', 'shopping', 'progress'];
const BROWSE_KEY = '5k-browse-anyway';

export default function App() {
  const route = useRoute();
  const data = useAppData();
  const today = getToday();
  const standalone = isStandalone();
  const [browse, setBrowse] = useState(() => sessionStorage.getItem(BROWSE_KEY) === '1');
  const [storage, setStorage] = useState(null);

  // Every launch: check persistent storage, ask for it if needed; load notification state.
  useEffect(() => {
    ensurePersistentStorage().then(setStorage).catch(() => setStorage({ supported: false, persisted: false }));
    initNotify().catch(() => {});
    // Tapping a notification while the app is open → go to that screen.
    const onMsg = (e) => { if (e.data?.type === 'navigate' && e.data.hash) location.hash = e.data.hash; };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg);
  }, []);

  const history = useMemo(() => ({
    strengthSessions: data.strengthSessions,
    runSessions: data.runSessions,
    runWeekShift: data.meta.runWeekShift || 0,
  }), [data]);

  if (!standalone && !browse) {
    return <InstallGate onContinue={() => { sessionStorage.setItem(BROWSE_KEY, '1'); setBrowse(true); }} />;
  }

  let screen;
  switch (route.name) {
    case 'strength':
      screen = <Strength key={route.params[0]} workoutId={route.params[0]} today={today} data={data} history={history} />;
      break;
    case 'preview':
      screen = <Preview key={route.params[0]} workoutId={route.params[0]} today={today} data={data} history={history} />;
      break;
    case 'kilo-lab':
      screen = <Suspense fallback={<p className="screen muted">טוען…</p>}><KiloLab key={route.params.join('/')} params={route.params} /></Suspense>;
      break;
    case 'knee':
      screen = <Knee today={today} data={data} />;
      break;
    case 'run':
      screen = <Run key={route.params[0] || ''} slot={route.params[0] || null} today={today} data={data} history={history} />;
      break;
    case 'nutrition':
      screen = <Nutrition today={today} data={data} />;
      break;
    case 'shopping':
      screen = <Shopping today={today} data={data} />;
      break;
    case 'progress':
      screen = <Suspense fallback={<p className="screen muted">טוען…</p>}><Progress data={data} /></Suspense>;
      break;
    case 'settings':
      screen = <Settings today={today} data={data} storage={storage} onStorage={setStorage} />;
      break;
    default:
      screen = <Today today={today} history={history} data={data} />;
  }

  return (
    <div className="app">
      {!standalone && <div className="browser-banner">מצב דפדפן: הנתונים כאן נפרדים מהאפליקציה המותקנת</div>}
      {screen}
      {NAV_SCREENS.includes(route.name) && <TabBar current={route.name} />}
      <Toaster />
    </div>
  );
}
