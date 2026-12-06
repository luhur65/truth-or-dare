import type { Player } from '../engine';
import styles from './Avatar.module.css';

export function Avatar({ player, size = 40 }: { player: Pick<Player, 'name' | 'color'>; size?: number }) {
  const initial = Array.from(player.name.trim())[0]?.toLocaleUpperCase('id') ?? '?';
  // Preact 11 tidak lagi menambah "px" otomatis pada angka, jadi satuan ditulis eksplisit.
  return (
    <span
      class={styles.avatar}
      style={{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.45}px`, background: `var(--player-${player.color})` }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}
