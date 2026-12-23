import { useState } from 'preact/hooks';
import type { Action, GameState, Level } from '../engine';
import styles from '../screens/Setup.module.css';
import { Button } from './Button';
import { Icon } from './Icon';
import { Segmented } from './Segmented';
import { Sheet } from './Sheet';
import { Stepper } from './Stepper';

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

export interface PackOption {
  id: string;
  name: string;
  description: string;
  /** Jumlah kartu untuk level yang dipilih. */
  truth: number;
  dare: number;
}

interface GameOptionsProps {
  state: Pick<GameState, 'level' | 'packs' | 'rules'>;
  packs: PackOption[];
  dispatch: (action: Action) => void;
}

/** Pilihan level, paket, dan aturan; dipakai di Setup (satu HP) dan lobi (host mode online). */
export function GameOptions({ state: s, packs, dispatch }: GameOptionsProps) {
  const [confirmBerani, setConfirmBerani] = useState(false);
  const roundValue: RoundValue = s.rules.rounds === null ? 'free' : (String(s.rules.rounds) as RoundValue);

  const setLevel = (level: Level) => {
    if (level === 'berani') return setConfirmBerani(true);
    dispatch({ type: 'SET_LEVEL', level });
  };

  return (
    <>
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
          {packs.map((pack) => {
            const on = s.packs.includes(pack.id);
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
                  <span class={styles.t}>{pack.truth} truth</span> · <span class={styles.d}>{pack.dare} dare</span>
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
    </>
  );
}
