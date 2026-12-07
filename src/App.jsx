import { lazy, Suspense, useMemo } from 'react';
import { useRoute } from './components/router.js';
import BottomNav from './components/BottomNav.jsx';
import Today from './screens/Today.jsx';
import Strength from './screens/Strength.jsx';
import Run from './screens/Run.jsx';
import Nutrition from './screens/Nutrition.jsx';
import Shopping from './screens/Shopping.jsx';
// Recharts is heavy: load the progress screen only when opened (still precached for offline).
const Progress = lazy(() => import('./screens/Progress.jsx'));
import { useAppData } from './db/index.js';
import { getToday } from './logic/dates.js';

const NAV_SCREENS = ['today', 'nutrition', 'shopping', 'progress'];

export default function App() {
  const route = useRoute();
  const data = useAppData();
  const today = getToday();
  const history = useMemo(() => ({
    strengthSessions: data.strengthSessions,
    runSessions: data.runSessions,
    runWeekShift: data.meta.runWeekShift || 0,
  }), [data]);

  let screen;
  switch (route.name) {
    case 'strength':
      screen = <Strength key={route.params[0]} workoutId={route.params[0]} today={today} data={data} />;
      break;
    case 'run':
      screen = <Run today={today} data={data} history={history} />;
      break;
    case 'progress':
      screen = <Suspense fallback={<p className="screen muted">טוען…</p>}><Progress data={data} /></Suspense>;
      break;
    case 'nutrition':
      screen = <Nutrition today={today} data={data} />;
      break;
    case 'shopping':
      screen = <Shopping today={today} data={data} />;
      break;
    default:
      screen = <Today today={today} history={history} data={data} />;
  }

  return (
    <div className="app">
      {screen}
      {NAV_SCREENS.includes(route.name) && <BottomNav current={route.name} />}
    </div>
  );
}
