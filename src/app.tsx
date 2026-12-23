import { useEffect } from 'preact/hooks';
import { UpdateToast } from './components/UpdateToast';
import { Editor } from './screens/Editor';
import { Home } from './screens/Home';
import { Online } from './screens/Online';
import { Packs } from './screens/Packs';
import { Play } from './screens/Play';
import { Settings } from './screens/Settings';
import { Setup } from './screens/Setup';
import { Summary } from './screens/Summary';
import { game, view } from './store/game';
import { room } from './store/online';

function Screen() {
  const v = view.value;
  if (v === 'home') return <Home />;
  if (v === 'packs') return <Packs />;
  if (v === 'editor') return <Editor />;
  if (v === 'settings') return <Settings />;
  if (v === 'online') return <Online />;
  switch (game.value.phase) {
    case 'setup':
      return <Setup />;
    case 'summary':
      return <Summary />;
    default:
      return <Play />;
  }
}

export function App() {
  const phase = view.value === 'game' ? game.value.phase : view.value === 'online' ? room.value?.state.phase : '';
  const key = `${view.value}:${phase}`;

  // Setiap pindah layar: mulai dari atas, dan pindahkan fokus ke layar baru
  // agar pengguna keyboard / pembaca layar tidak tertinggal di tombol yang sudah hilang.
  useEffect(() => {
    window.scrollTo(0, 0);
    const main = document.querySelector('main');
    if (main && !main.contains(document.activeElement)) {
      main.setAttribute('tabindex', '-1');
      main.focus({ preventScroll: true });
    }
  }, [key]);

  return (
    <>
      <Screen />
      <UpdateToast />
    </>
  );
}
