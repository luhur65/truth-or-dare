import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { Spinner } from '../components/Spinner';
import { TopBar } from '../components/TopBar';
import { currentPlayer, poolFor, skipsLeft, type Action, type Card, type Choice, type GameState } from '../engine';
import { cue } from '../feedback';
import { dispatch, game, goHome } from '../store/game';
import { catalog } from '../store/packs';
import { playEvent, spinning } from '../store/session';
import styles from './Play.module.css';

const KIND_LABEL = { truth: 'Truth', dare: 'Dare' } as const;
const LEVEL_LABEL = { santai: 'Santai', seru: 'Seru', berani: 'Berani' } as const;

type TurnAction = Extract<Action, { type: 'CHOOSE' | 'DONE' | 'SKIP' | 'END' }>;

function roundLabel(s: GameState) {
  return s.rules.rounds === null ? `Ronde ${s.round}` : `Ronde ${s.round} dari ${s.rules.rounds}`;
}

/** Jalankan aksi di HP ini, lalu bunyikan efeknya. */
function act(action: TurnAction) {
  dispatch(action);
  const s = game.value;
  playEvent(action, s.card ? catalog.value.cards[s.card] : null, s.phase);
}

/** Mode satu HP. */
export function Play() {
  const s = game.value;
  // Paket yang dipakai bisa dihapus di tengah game; tanpa kartu, tombol pilihan tidak berguna.
  const noCards =
    s.phase === 'turn' &&
    s.deck.truth.length + s.deck.dare.length === 0 &&
    poolFor(catalog.value, s.packs, s.level, 'truth').length + poolFor(catalog.value, s.packs, s.level, 'dare').length === 0;

  return (
    <PlayScreen
      state={s}
      card={s.card ? catalog.value.cards[s.card] : null}
      act={act}
      canEnd
      backLabel="Ke beranda (game tersimpan)"
      replaceBody={
        noCards && (
          <>
            <section class={`${styles.turn} enter`}>
              <h1 class={styles.playerName}>Kartunya habis</h1>
              <p class="hint">Paket kartu yang dipakai di game ini sudah dihapus. Akhiri game untuk melihat skor, lalu mulai game baru.</p>
            </section>
            <Button variant="accent" block icon={<Icon name="flag" />} onClick={() => act({ type: 'END' })}>
              Akhiri game
            </Button>
          </>
        )
      }
    />
  );
}

interface PlayScreenProps {
  state: GameState;
  card: Card | null;
  act: (action: TurnAction) => void;
  backLabel: string;
  /** Boleh mengakhiri game (mode online: hanya host). */
  canEnd: boolean;
  /** Info di bawah top bar, misalnya status sambungan. */
  banner?: ComponentChildren;
  replaceBody?: ComponentChildren;
  /** Diisi kalau giliran ini milik orang lain di HP lain: tombol diganti isi ini. */
  waiting?: ComponentChildren;
}

export function PlayScreen({ state: s, card: current, act, backLabel, canEnd, banner, replaceBody, waiting }: PlayScreenProps) {
  const [confirmEnd, setConfirmEnd] = useState(false);
  const player = currentPlayer(s);
  if (!player) return null;
  const card = s.phase === 'revealed' ? current : null;

  let body: ComponentChildren;
  if (replaceBody) {
    body = replaceBody;
  } else if (card && spinning.value === card.id) {
    body = (
      <Spinner
        key={card.id}
        target={card.kind}
        onDone={() => {
          spinning.value = null;
          cue(card.kind);
        }}
      />
    );
  } else if (card) {
    body = <Reveal key={card.id} state={s} card={card} act={act} waiting={waiting} />;
  } else {
    body = <Turn key={player.id + s.round} state={s} onChoose={(choice) => act({ type: 'CHOOSE', choice })} waiting={waiting} />;
  }

  return (
    <main class="screen">
      <TopBar
        title={roundLabel(s)}
        onBack={goHome}
        backLabel={backLabel}
        action={canEnd ? { icon: 'flag', label: 'Akhiri game', onClick: () => setConfirmEnd(true) } : undefined}
      />

      {banner}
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
              act({ type: 'END' });
            }}
          >
            Akhiri
          </Button>
        </div>
      </Sheet>
    </main>
  );
}

function Turn({ state, onChoose, waiting }: { state: GameState; onChoose: (c: Choice) => void; waiting?: ComponentChildren }) {
  const player = currentPlayer(state)!;
  const nextPlayer = state.players[(state.current + 1) % state.players.length];

  return (
    <>
      <section class={`${styles.turn} enter`} aria-live="polite">
        <div class={styles.halo} style={{ '--c': `var(--player-${player.color})` }}>
          <Avatar player={player} size={96} />
        </div>
        <p class={styles.yourTurn}>{waiting ? 'Sekarang giliran' : 'Giliran kamu,'}</p>
        <h1 class={styles.playerName}>{player.name}</h1>
        <p class="hint">{waiting ? 'Sedang memilih jujur atau berani' : 'Pilih jujur atau berani'}</p>
      </section>

      <div class="stack">
        {waiting ?? (
          <>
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
          </>
        )}
        {nextPlayer && nextPlayer.id !== player.id && (
          <p class={`hint ${styles.next}`}>
            Berikutnya: <Avatar player={nextPlayer} size={20} /> {nextPlayer.name}
          </p>
        )}
      </div>
    </>
  );
}

function Reveal({ state, card, act, waiting }: { state: GameState; card: Card; act: PlayScreenProps['act']; waiting?: ComponentChildren }) {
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
        {waiting ?? (
          <div class="row">
            {left > 0 ? (
              <Button variant="ghost" size="md" block icon={<Icon name="skip" size={18} />} onClick={() => act({ type: 'SKIP' })}>
                Lewati ({left})
              </Button>
            ) : (
              <p class={`hint ${styles.noSkip}`}>Jatah lewati habis</p>
            )}
            <Button variant="success" block icon={<Icon name="check" />} onClick={() => act({ type: 'DONE' })}>
              Selesai
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
