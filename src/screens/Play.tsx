import { useState } from 'preact/hooks';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { Spinner } from '../components/Spinner';
import { TopBar } from '../components/TopBar';
import { catalog } from '../store/packs';
import { currentPlayer, poolFor, skipsLeft, type Card, type Choice, type GameState } from '../engine';
import { cue } from '../feedback';
import { dispatch, game, goHome } from '../store/game';
import styles from './Play.module.css';

const KIND_LABEL = { truth: 'Truth', dare: 'Dare' } as const;
const LEVEL_LABEL = { santai: 'Santai', seru: 'Seru', berani: 'Berani' } as const;

function roundLabel(s: GameState) {
  return s.rules.rounds === null ? `Ronde ${s.round}` : `Ronde ${s.round} dari ${s.rules.rounds}`;
}

/** Jalankan aksi yang memindah giliran, lalu bunyikan cue yang sesuai (fanfare kalau game berakhir). */
function finishTurn(type: 'DONE' | 'SKIP') {
  dispatch({ type });
  cue(game.value.phase === 'summary' ? 'finish' : type === 'DONE' ? 'done' : 'skip');
}

export function Play() {
  const s = game.value;
  const [confirmEnd, setConfirmEnd] = useState(false);
  /** Id kartu yang sedang "diundi" oleh roda Acak; kartunya baru ditampilkan setelah roda berhenti. */
  const [spinning, setSpinning] = useState<string | null>(null);
  const player = currentPlayer(s);
  if (!player) return null;
  const card = s.phase === 'revealed' && s.card ? catalog.value.cards[s.card] : undefined;

  const choose = (choice: Choice) => {
    dispatch({ type: 'CHOOSE', choice });
    const drawn = game.value.card ? catalog.value.cards[game.value.card] : undefined;
    if (!drawn) return;
    if (choice === 'random') setSpinning(drawn.id);
    else cue(drawn.kind);
  };

  let body;
  if (card && spinning === card.id) {
    body = (
      <Spinner
        target={card.kind}
        onDone={() => {
          setSpinning(null);
          cue(card.kind);
        }}
      />
    );
  } else if (card) {
    body = <Reveal key={card.id} state={s} card={card} />;
  } else {
    body = <Turn key={player.id + s.round} state={s} onChoose={choose} />;
  }

  return (
    <main class="screen">
      <TopBar
        title={roundLabel(s)}
        onBack={goHome}
        backLabel="Ke beranda (game tersimpan)"
        action={{ icon: 'flag', label: 'Akhiri game', onClick: () => setConfirmEnd(true) }}
      />

      {body}

      <Sheet open={confirmEnd} title="Akhiri game?" onClose={() => setConfirmEnd(false)}>
        <p class="hint">Skor sejauh ini akan ditampilkan di ringkasan.</p>
        <div class="row">
          <Button variant="ghost" size="md" block onClick={() => setConfirmEnd(false)}>
            Lanjut main
          </Button>
          <Button
            variant="dare"
            size="md"
            block
            onClick={() => {
              setConfirmEnd(false);
              endGame();
            }}
          >
            Akhiri
          </Button>
        </div>
      </Sheet>
    </main>
  );
}

function endGame() {
  dispatch({ type: 'END' });
  cue('finish');
}

function Turn({ state, onChoose }: { state: GameState; onChoose: (c: Choice) => void }) {
  const player = currentPlayer(state)!;
  const nextPlayer = state.players[(state.current + 1) % state.players.length];
  // Paket yang dipakai bisa dihapus di tengah game; tanpa kartu, tombol pilihan tidak berguna.
  const noCards =
    state.deck.truth.length + state.deck.dare.length === 0 &&
    poolFor(catalog.value, state.packs, state.level, 'truth').length +
      poolFor(catalog.value, state.packs, state.level, 'dare').length ===
      0;

  if (noCards) {
    return (
      <>
        <section class={`${styles.turn} enter`}>
          <h1 class={styles.playerName}>Kartunya habis</h1>
          <p class="hint">Paket kartu yang dipakai di game ini sudah dihapus. Akhiri game untuk melihat skor, lalu mulai game baru.</p>
        </section>
        <Button variant="accent" block icon={<Icon name="flag" />} onClick={endGame}>
          Akhiri game
        </Button>
      </>
    );
  }

  return (
    <>
      <section class={`${styles.turn} enter`} aria-live="polite">
        <div class={styles.halo} style={{ '--c': `var(--player-${player.color})` }}>
          <Avatar player={player} size={96} />
        </div>
        <p class={styles.yourTurn}>Giliran kamu,</p>
        <h1 class={styles.playerName}>{player.name}</h1>
        <p class="hint">Pilih jujur atau berani</p>
      </section>

      <div class="stack">
        <div class="row">
          <Button variant="truth" block onClick={() => onChoose('truth')}>
            Truth
          </Button>
          <Button variant="dare" block onClick={() => onChoose('dare')}>
            Dare
          </Button>
        </div>
        <Button variant="accent" size="md" block icon={<Icon name="dice" size={20} />} onClick={() => onChoose('random')}>
          Acak saja
        </Button>
        {nextPlayer && nextPlayer.id !== player.id && (
          <p class={`hint ${styles.next}`}>
            Berikutnya: <Avatar player={nextPlayer} size={20} /> {nextPlayer.name}
          </p>
        )}
      </div>
    </>
  );
}

function Reveal({ state, card }: { state: GameState; card: Card }) {
  const player = currentPlayer(state)!;
  const left = skipsLeft(state, player);
  const long = card.text.length > 80;

  return (
    <>
      <div class={styles.who}>
        <Avatar player={player} size={28} />
        <span>{player.name}</span>
      </div>

      <section class={styles.stage}>
        <article class={`${styles.card} ${styles[card.kind]}`} aria-live="polite" aria-atomic="true">
          <span class={styles.badge}>
            {KIND_LABEL[card.kind]} · {LEVEL_LABEL[card.level]}
          </span>
          <h1 class={`${styles.text} ${long ? styles.long : ''}`}>{card.text}</h1>
          <span class={styles.mark} aria-hidden="true">{card.kind === 'truth' ? '?' : '!'}</span>
        </article>
      </section>

      <div class="stack">
        <div class="row">
          {left > 0 ? (
            <Button variant="ghost" size="md" block icon={<Icon name="skip" size={18} />} onClick={() => finishTurn('SKIP')}>
              Lewati ({left})
            </Button>
          ) : (
            <p class={`hint ${styles.noSkip}`}>Jatah lewati habis</p>
          )}
          <Button variant="success" block icon={<Icon name="check" />} onClick={() => finishTurn('DONE')}>
            Selesai
          </Button>
        </div>
      </div>
    </>
  );
}
