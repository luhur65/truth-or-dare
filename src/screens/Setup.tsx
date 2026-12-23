import { useState } from 'preact/hooks';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { GameOptions } from '../components/GameOptions';
import { Icon } from '../components/Icon';
import { TopBar } from '../components/TopBar';
import { allPacks, catalog } from '../store/packs';
import {
  MAX_PLAYERS,
  NAME_MAX,
  nameProblem,
  poolFor,
  startProblem,
} from '../engine';
import { dispatch, game, goHome } from '../store/game';
import styles from './Setup.module.css';

export function Setup() {
  const s = game.value;
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [startError, setStartError] = useState('');

  const full = s.players.length >= MAX_PLAYERS;
  const problem = startProblem(s, catalog.value);

  const addPlayer = (e: Event) => {
    e.preventDefault();
    const err = nameProblem(s, name);
    if (err) return setNameError(err);
    dispatch({ type: 'ADD_PLAYER', name });
    setName('');
    setNameError('');
    setStartError('');
  };

  const start = () => {
    if (problem) return setStartError(problem);
    dispatch({ type: 'START' });
  };

  return (
    <main class="screen enter">
      <TopBar title="Game baru" onBack={goHome} backLabel="Kembali ke beranda" />
      <h1 class="sr-only">Game baru</h1>

      <section class="stack" aria-labelledby="players-title">
        <div class={styles.head}>
          <h2 id="players-title" class="section-title">Pemain</h2>
          <span class="hint">{s.players.length}/{MAX_PLAYERS}</span>
        </div>

        {s.players.length > 0 && (
          <ol class={styles.players}>
            {s.players.map((p, i) => (
              <li key={p.id} class={styles.player}>
                <Avatar player={p} size={36} />
                <span class={styles.name}>{p.name}</span>
                <button
                  type="button"
                  class={styles.mini}
                  aria-label={`Naikkan ${p.name}`}
                  disabled={i === 0}
                  onClick={() => dispatch({ type: 'MOVE_PLAYER', id: p.id, to: i - 1 })}
                >
                  <Icon name="up" size={18} />
                </button>
                <button
                  type="button"
                  class={styles.mini}
                  aria-label={`Turunkan ${p.name}`}
                  disabled={i === s.players.length - 1}
                  onClick={() => dispatch({ type: 'MOVE_PLAYER', id: p.id, to: i + 1 })}
                >
                  <Icon name="down" size={18} />
                </button>
                <button
                  type="button"
                  class={styles.mini}
                  aria-label={`Hapus ${p.name}`}
                  onClick={() => dispatch({ type: 'REMOVE_PLAYER', id: p.id })}
                >
                  <Icon name="x" size={18} />
                </button>
              </li>
            ))}
          </ol>
        )}

        {full ? (
          <p class="hint">Jumlah pemain sudah maksimal.</p>
        ) : (
          <form class={styles.addForm} onSubmit={addPlayer}>
            <label class="sr-only" for="player-name">Nama pemain</label>
            <input
              id="player-name"
              class={styles.input}
              value={name}
              maxLength={NAME_MAX}
              placeholder={s.players.length === 0 ? 'Nama pemain pertama' : 'Nama pemain berikutnya'}
              autocomplete="off"
              enterKeyHint="done"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? 'name-error' : undefined}
              onInput={(e) => {
                setName(e.currentTarget.value);
                if (nameError) setNameError('');
              }}
            />
            <button type="submit" class={styles.addBtn} aria-label="Tambah pemain">
              <Icon name="plus" />
            </button>
          </form>
        )}
        {nameError && <p id="name-error" class="error" role="alert">{nameError}</p>}
      </section>

      <GameOptions
        state={s}
        dispatch={dispatch}
        packs={allPacks.value.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          truth: poolFor(catalog.value, [p.id], s.level, 'truth').length,
          dare: poolFor(catalog.value, [p.id], s.level, 'dare').length,
        }))}
      />

      <div class={`stack ${styles.footer}`}>
        {problem && (
          <p class={startError ? 'error' : 'hint'} role={startError ? 'alert' : undefined}>
            {problem}
          </p>
        )}
        <Button variant="accent" block icon={<Icon name="play" />} onClick={start}>
          Mulai
        </Button>
      </div>
    </main>
  );
}
