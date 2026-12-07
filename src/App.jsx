import { useRoute } from './components/router.js';
import BottomNav from './components/BottomNav.jsx';
import Today from './screens/Today.jsx';
import Strength from './screens/Strength.jsx';
import { useAppData } from './db/index.js';
import { getToday } from './logic/dates.js';

const NAV_SCREENS = ['today', 'nutrition', 'shopping', 'progress'];

export default function App() {
  const route = useRoute();
  const data = useAppData();
  const today = getToday();
  const history = {
    strengthSessions: data.strengthSessions,
    runSessions: data.runSessions,
    runWeekShift: data.meta.runWeekShift || 0,
  };

  let screen;
  switch (route.name) {
    case 'strength':
      screen = <Strength key={route.params[0]} workoutId={route.params[0]} today={today} data={data} />;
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
