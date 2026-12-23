import type { ComponentChildren } from 'preact';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { TopBar } from '../components/TopBar';
import { awards, ranking, type GameState } from '../engine';
import { game, goHome, newGame, rematch } from '../store/game';
import styles from './Summary.module.css';

/** Mode satu HP. */
export function Summary() {
  return (
    <SummaryScreen
      state={game.value}
      backLabel="Ke beranda"
      actions={
        <>
          <Button variant="accent" block icon={<Icon name="refresh" />} onClick={rematch}>
            Main lagi
          </Button>
          <div class="row">
            <Button variant="ghost" size="md" block icon={<Icon name="users" size={18} />} onClick={newGame}>
              Ubah pemain
            </Button>
            <Button variant="ghost" size="md" block icon={<Icon name="home" size={18} />} onClick={goHome}>
              Beranda
            </Button>
          </div>
        </>
      }
    />
  );
}

interface SummaryScreenProps {
  state: GameState;
  backLabel: string;
  banner?: ComponentChildren;
  actions: ComponentChildren;
}

export function SummaryScreen({ state: s, backLabel, banner, actions }: SummaryScreenProps) {
  const ranked = ranking(s.players);
  const titles = awards(s.players);
  const played = s.players.reduce((n, p) => n + p.truths + p.dares + p.skipped, 0);
  // Diakhiri tepat di awal ronde baru (giliran kembali ke pemain pertama) → ronde itu belum dimainkan.
  const rounds = s.current === 0 && s.round > 1 ? s.round - 1 : s.round;

  return (
    <main class="screen enter">
      <TopBar title="Ringkasan" onBack={goHome} backLabel={backLabel} />
      {banner}

      <header class={styles.hero}>
        <h1 class={styles.title}>Game selesai!</h1>
        <p class="hint">
          {played === 0 ? 'Belum ada kartu yang dimainkan.' : `${played} kartu dimainkan dalam ${rounds} ronde.`}
        </p>
      </header>

      {titles.length > 0 && (
        <section class={styles.awards} aria-label="Gelar">
          {titles.map((a) => (
            <div key={a.title} class={styles.award}>
              <Icon name="crown" size={20} />
              <span class={styles.awardTitle}>{a.title}</span>
              <span class={styles.awardWho}>
                <Avatar player={a.player} size={22} /> {a.player.name}
              </span>
            </div>
          ))}
        </section>
      )}

      <section class="stack" aria-labelledby="rank-title">
        <h2 id="rank-title" class="section-title">Peringkat</h2>
        <ol class={styles.list}>
          {ranked.map((p, i) => (
            <li key={p.id} class={styles.item}>
              <span class={styles.pos}>{i + 1}</span>
              <Avatar player={p} size={36} />
              <span class={styles.name}>{p.name}</span>
              <span class={styles.stats}>
                <span class={styles.t} title="Truth selesai">{p.truths} T</span>
                <span class={styles.d} title="Dare selesai">{p.dares} D</span>
                {p.skipped > 0 && <span title="Dilewati">{p.skipped} lewat</span>}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <div class="stack push-bottom">{actions}</div>
    </main>
  );
}
