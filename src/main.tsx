import { render } from 'preact';
import '@fontsource-variable/fredoka';
import '@fontsource-variable/plus-jakarta-sans';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './app';
import { hydrateGame } from './store/game';
import { initOnline } from './store/online';
import { loadCustomPacks } from './store/packs';
import { applyTheme } from './store/settings';
import { keepScreenOn } from './store/wakeLock';

applyTheme();

// Paket kustom (IndexedDB) dimuat dulu, baru game tersimpan dipulihkan dan UI dirender.
void loadCustomPacks().then(() => {
  hydrateGame();
  initOnline();
  keepScreenOn();
  render(<App />, document.getElementById('app')!);
});
