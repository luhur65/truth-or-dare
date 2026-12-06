import { useState } from 'preact/hooks';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { Sheet } from '../components/Sheet';
import { Stepper } from '../components/Stepper';
import { TopBar } from '../components/TopBar';
import { allPacks, catalog } from '../store/packs';
import {
  MAX_PLAYERS,
  NAME_MAX,
  nameProblem,
  poolFor,
  startProblem,
  type Level,
} from '../engine';
import { dispatch, game, goHome } from '../store/game';
import styles from './Setup.module.css';

const LEVEL_INFO: Record<Level, string> = {
  santai: 'Aman untuk semua, termasuk keluarga dan teman baru.',
  seru: 'Sedikit lebih pribadi dan menantang. Cocok untuk teman dekat.',
  berani: 'Pertanyaan pribadi dan tantangan yang lebih nekat.',
};

const ROUND_OPTIONS = [
  { value: 'free', label: 'Bebas' },
  { value: '3', label: '3' },
  { value: '5', label: '5' },
  { value: '10', label: '10' },
] as const;
type RoundValue = (typeof ROUND_OPTIONS)[number]['value'];

export function Setup() {
  const s = game.value;
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [startError, setStartError] = useState('');
  const [confirmBerani, setConfirmBerani] = useState(false);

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

  const setLevel = (level: Level) => {
    if (level === 'berani') return setConfirmBerani(true);
    dispatch({ type: 'SET_LEVEL', level });
  };

  const start = () => {
    if (problem) return setStartError(problem);
    dispatch({ type: 'START' });
  };

  const roundValue: RoundValue = s.rules.rounds === null ? 'free' : (String(s.rules.rounds) as RoundValue);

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

      <section class="stack" aria-labelledby="level-title">
        <h2 id="level-title" class="section-title">Level</h2>
        <Segmented
          label="Level"
          value={s.level}
          onChange={setLevel}
          options={[
            { value: 'santai', label: 'Santai' },
            { value: 'seru', label: 'Seru' },
            { value: 'berani', label: 'Berani' },
          ]}
        />
        <p class="hint">{LEVEL_INFO[s.level]}</p>
      </section>

      <section class="stack" aria-labelledby="packs-title">
        <h2 id="packs-title" class="section-title">Paket kartu</h2>
        <div class={styles.packs}>
          {allPacks.value.map((pack) => {
            const on = s.packs.includes(pack.id);
            const t = poolFor(catalog.value, [pack.id], s.level, 'truth').length;
            const d = poolFor(catalog.value, [pack.id], s.level, 'dare').length;
            return (
              <label key={pack.id} class={`${styles.pack} ${on ? styles.packOn : ''}`}>
                <input
                  type="checkbox"
                  class="sr-only"
                  checked={on}
                  onChange={() => dispatch({ type: 'TOGGLE_PACK', pack: pack.id })}
                />
                <span class={styles.packName}>
                  {pack.name}
                  <span class={styles.check} aria-hidden="true">{on && <Icon name="check" size={16} />}</span>
                </span>
                <span class={styles.packDesc}>{pack.description}</span>
                <span class={styles.packCount}>
                  <span class={styles.t}>{t} truth</span> · <span class={styles.d}>{d} dare</span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section class="stack" aria-labelledby="rules-title">
        <h2 id="rules-title" class="section-title">Aturan</h2>
        <div class={styles.rule}>
          <div>
            <p>Jatah lewati</p>
            <p class="hint">Per pemain, selama satu game</p>
          </div>
          <Stepper
            label="jatah lewati"
            value={s.rules.skipsAllowed}
            min={0}
            max={5}
            onChange={(v) => dispatch({ type: 'SET_RULES', rules: { skipsAllowed: v } })}
          />
        </div>
        <div class="stack">
          <p>Jumlah ronde</p>
          <Segmented
            label="Jumlah ronde"
            value={roundValue}
            options={[...ROUND_OPTIONS]}
            onChange={(v) => dispatch({ type: 'SET_RULES', rules: { rounds: v === 'free' ? null : Number(v) } })}
          />
        </div>
      </section>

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

      <Sheet open={confirmBerani} title="Main di level Berani?" onClose={() => setConfirmBerani(false)}>
        <p class="hint">
          Level ini berisi pertanyaan yang lebih pribadi dan tantangan yang lebih nekat. Pastikan semua pemain
          setuju dan ingat: setiap orang boleh memakai jatah lewati.
        </p>
        <div class="row">
          <Button variant="ghost" size="md" block onClick={() => setConfirmBerani(false)}>
            Batal
          </Button>
          <Button
            variant="dare"
            size="md"
            block
            onClick={() => {
              dispatch({ type: 'SET_LEVEL', level: 'berani' });
              setConfirmBerani(false);
            }}
          >
            Semua setuju
          </Button>
        </div>
      </Sheet>
    </main>
  );
}
