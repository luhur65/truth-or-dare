import type { Player } from './types';

export interface Award {
  title: string;
  player: Player;
}

const total = (p: Player) => p.truths + p.dares;

/** Peringkat berdasarkan jumlah kartu yang diselesaikan; seri dipecah oleh lebih sedikit lewati. */
export function ranking(players: readonly Player[]): Player[] {
  return players.slice().sort((a, b) => total(b) - total(a) || a.skipped - b.skipped);
}

/** Gelar lucu-lucuan. Hanya diberikan jika ada satu pemenang yang jelas (tidak seri) dan nilainya > 0. */
export function awards(players: readonly Player[]): Award[] {
  const out: Award[] = [];
  const pick = (title: string, score: (p: Player) => number) => {
    const sorted = players.slice().sort((a, b) => score(b) - score(a));
    const [first, second] = sorted;
    if (first && score(first) > 0 && (!second || score(first) > score(second))) {
      out.push({ title, player: first });
    }
  };
  pick('Paling Berani', (p) => p.dares);
  pick('Paling Jujur', (p) => p.truths);
  pick('Raja Lewati', (p) => p.skipped);
  return out;
}
