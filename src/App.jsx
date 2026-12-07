import { useRoute } from './components/router.js';
import BottomNav from './components/BottomNav.jsx';
import Today from './screens/Today.jsx';
import { getToday } from './logic/dates.js';

const NAV_SCREENS = ['today', 'nutrition', 'shopping', 'progress'];

export default function App() {
  const route = useRoute();
  const today = getToday();

  let screen;
  switch (route.name) {
    default:
      screen = <Today today={today} />;
  }

  return (
    <div className="app">
      {screen}
      {NAV_SCREENS.includes(route.name) && <BottomNav current={route.name} />}
    </div>
  );
}
