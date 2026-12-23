import { useState } from 'preact/hooks';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { HowToSheet } from '../components/HowToSheet';
import { Icon } from '../components/Icon';
import { NetChip } from '../components/NetChip';
import { currentPlayer } from '../engine';
import { game, inProgress, newGame, openView } from '../store/game';
import { onlineEnabled, room } from '../store/online';
import { theme, toggleTheme } from '../store/settings';
import styles from './Home.module.css';

export function Home() {
  const [howTo, setHowTo] = useState(false);
  const dark = theme.value === 'dark';
  const s = game.value;
  const resuming = inProgress.value;
  const who = currentPlayer(s);

  const play = () => {
    if (s.phase === 'setup') openView('game');
    else newGame();
  };

  return (
    <main class={styles.home}>
      <header class={styles.top}>
        <NetChip />
        <div class={styles.tools}>
          <button class={styles.iconBtn} onClick={() => openView('settings')} aria-label="Setelan">
            <Icon name="sliders" />
          </button>
          <button
          class={styles.iconBtn}
          onClick={toggleTheme}
          aria-label={dark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
        >
          <Icon name={dark ? 'sun' : 'moon'} />
          </button>
        </div>
      </header>

      <section class={styles.hero}>
        <h1 class={styles.title}>
          <span class={styles.truth}>Truth</span>
          <span class={styles.or}>atau</span>
          <span class={styles.dare}>Dare</span>
        </h1>
        <p class={styles.tagline}>Jujur atau berani? {onlineEnabled ? 'Main di satu HP, atau dari HP masing-masing.' : 'Main bareng teman, cukup satu HP.'}</p>
      </section>

      <nav class={styles.actions} aria-label="Menu utama">
        {resuming ? (
          <>
            <Button variant="accent" block icon={<Icon name="play" />} onClick={() => openView('game')}>
              Lanjutkan game
            </Button>
            {who && (
              <p class={`hint ${styles.resume}`}>
                Ronde {s.round} · giliran <Avatar player={who} size={18} /> {who.name}
              </p>
            )}
            <Button variant="ghost" size="md" block icon={<Icon name="refresh" size={18} />} onClick={newGame}>
              Game baru
            </Button>
          </>
        ) : (
          <Button variant="accent" block icon={<Icon name="play" />} onClick={play}>
            Main sekarang
          </Button>
        )}
        {onlineEnabled && (
          <Button variant="truth" size="md" block icon={<Icon name="users" size={18} />} onClick={() => openView('online')}>
            {room.value ? `Kembali ke room ${room.value.code}` : 'Main online'}
          </Button>
        )}
        <div class={styles.row}>
          <Button variant="ghost" size="md" block icon={<Icon name="cards" size={18} />} onClick={() => openView('packs')}>
            Paket kartu
          </Button>
          <Button variant="ghost" size="md" block icon={<Icon name="help" size={18} />} onClick={() => setHowTo(true)}>
            Cara main
          </Button>
        </div>
      </nav>

      <HowToSheet open={howTo} onClose={() => setHowTo(false)} />
    </main>
  );
}
