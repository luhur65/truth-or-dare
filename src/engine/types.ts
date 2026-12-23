/** Tipe inti engine. Tidak bergantung pada DOM, UI, atau jaringan. */

export type Kind = 'truth' | 'dare';
export type Level = 'santai' | 'seru' | 'berani';

export const LEVELS: readonly Level[] = ['santai', 'seru', 'berani'];
export const KINDS: readonly Kind[] = ['truth', 'dare'];

export interface Card {
  id: string;
  kind: Kind;
  level: Level;
  text: string;
  pack: string;
}

export interface Pack {
  id: string;
  name: string;
  description: string;
  cards: Card[];
  custom?: boolean;
}

/** Kumpulan kartu yang bisa dicari berdasarkan id. Diberikan ke reducer, bukan disimpan di state. */
export interface Catalog {
  packs: Record<string, Pack>;
  cards: Record<string, Card>;
}

export interface Player {
  id: string;
  name: string;
  /** Indeks warna avatar 1..8, dipetakan UI ke `--player-N`. */
  color: number;
  truths: number;
  dares: number;
  skipped: number;
}

export interface Rules {
  /** Jatah lewati per pemain dalam satu game. */
  skipsAllowed: number;
  /** Jumlah ronde; `null` = tanpa batas, game berakhir lewat END. */
  rounds: number | null;
}

export type Phase = 'setup' | 'turn' | 'revealed' | 'summary';

export interface GameState {
  phase: Phase;
  players: Player[];
  /** Indeks pemain yang sedang giliran. */
  current: number;
  round: number;
  level: Level;
  packs: string[];
  rules: Rules;
  /** Sisa id kartu yang sudah dikocok; diambil dari depan. */
  deck: Record<Kind, string[]>;
  /** Id kartu yang sedang terbuka. */
  card: string | null;
  /** State PRNG agar hasil acak bisa direproduksi (dan disinkronkan saat online). */
  seed: number;
  /** Penghitung untuk membuat id pemain unik. */
  nextPlayerId: number;
}

export type Choice = Kind | 'random';

export type Action =
  | { type: 'ADD_PLAYER'; name: string }
  | { type: 'REMOVE_PLAYER'; id: string }
  | { type: 'RENAME_PLAYER'; id: string; name: string }
  | { type: 'MOVE_PLAYER'; id: string; to: number }
  | { type: 'SET_LEVEL'; level: Level }
  | { type: 'TOGGLE_PACK'; pack: string }
  | { type: 'SET_RULES'; rules: Partial<Rules> }
  | { type: 'START' }
  | { type: 'CHOOSE'; choice: Choice }
  | { type: 'DONE' }
  | { type: 'SKIP' }
  /** Lompati giliran `player` tanpa mengubah skor (mode online: pemain terputus atau keluar). */
  | { type: 'PASS'; player: string }
  | { type: 'END' }
  | { type: 'PLAY_AGAIN' };
