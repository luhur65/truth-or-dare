import { computed, effect, signal } from '@preact/signals';
import { DEFAULT_PACKS } from '../data/catalog';
import {
  initialState,
  LEVELS,
  randomSeed,
  reduce,
  type Action,
  type GameState,
  type Phase,
  type Player,
  pruneToCatalog,
} from '../engine';
import { catalog } from './packs';

const KEY = 'tod:game:v1';
const PHASES: Phase[] = ['setup', 'turn', 'revealed', 'summary'];

export type View = 'home' | 'packs' | 'editor' | 'settings' | 'game' | 'online';

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/**
 * Pulihkan state dari localStorage dengan aman: data rusak, paket yang sudah dihapus,
 * atau kartu yang tidak dikenal (misalnya setelah update) tidak boleh membuat aplikasi crash.
 */
function restore(raw: unknown): GameState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const base = initialState(num(r.seed, randomSeed()), DEFAULT_PACKS);

  const players: Player[] = (Array.isArray(r.players) ? r.players : [])
    .filter((p): p is Record<string, unknown> => typeof p === 'object' && p !== null)
    .filter((p) => typeof p.id === 'string' && typeof p.name === 'string')
    .map((p) => ({
      id: p.id as string,
      name: p.name as string,
      color: num(p.color, 1),
      truths: num(p.truths, 0),
      dares: num(p.dares, 0),
      skipped: num(p.skipped, 0),
    }));

  const known = (id: string) => id in catalog.value.cards;
  const deck = (r.deck ?? {}) as Record<string, unknown>;
  const rules = (r.rules ?? {}) as Record<string, unknown>;
  let phase = PHASES.includes(r.phase as Phase) ? (r.phase as Phase) : 'setup';
  let card = typeof r.card === 'string' && known(r.card) ? r.card : null;
  if (phase === 'revealed' && !card) phase = 'turn';
  if (phase !== 'setup' && players.length < 2) phase = 'setup';
  if (phase !== 'revealed') card = null;

  const packs = strArr(r.packs).filter((p) => p in catalog.value.packs);

  return {
    ...base,
    phase,
    players,
    current: Math.min(Math.max(0, num(r.current, 0)), Math.max(0, players.length - 1)),
    round: Math.max(1, num(r.round, 1)),
    level: LEVELS.includes(r.level as GameState['level']) ? (r.level as GameState['level']) : 'santai',
    packs: Array.isArray(r.packs) ? packs : base.packs,
    rules: {
      skipsAllowed: Math.max(0, num(rules.skipsAllowed, base.rules.skipsAllowed)),
      rounds: rules.rounds === null ? null : typeof rules.rounds === 'number' ? Math.max(1, rules.rounds) : base.rules.rounds,
    },
    deck: { truth: strArr(deck.truth).filter(known), dare: strArr(deck.dare).filter(known) },
    card,
    nextPlayerId: Math.max(num(r.nextPlayerId, 1), players.length + 1),
  };
}

function load(): GameState {
  try {
    const text = localStorage.getItem(KEY);
    if (text) {
      const s = restore(JSON.parse(text));
      if (s) return s;
    }
  } catch {
    /* data rusak atau localStorage tidak tersedia */
  }
  return initialState(randomSeed(), DEFAULT_PACKS);
}

export const game = signal<GameState>(initialState(randomSeed(), DEFAULT_PACKS));
export const view = signal<View>('home');

export const inProgress = computed(() => game.value.phase === 'turn' || game.value.phase === 'revealed');

/**
 * Pulihkan game tersimpan. Dipanggil SETELAH paket kustom dimuat dari IndexedDB,
 * agar kartu dari paket kustom tidak ikut terbuang saat validasi.
 */
export function hydrateGame() {
  game.value = load();

  effect(() => {
    const s = game.value;
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* penyimpanan penuh atau mode privat: game tetap jalan */
    }
  });

  // Paket kustom dihapus/disunting → buang rujukan yang sudah tidak ada.
  effect(() => {
    const c = catalog.value;
    const pruned = pruneToCatalog(game.peek(), c);
    if (pruned !== game.peek()) game.value = pruned;
  });
}

/**
 * Integrasi tombol Back (Android / browser): saat keluar dari beranda kita menambah satu entri riwayat,
 * sehingga Back membawa pengguna kembali ke beranda alih-alih menutup aplikasi.
 */
export function openView(next: View) {
  if (view.value === 'home' && next !== 'home') history.pushState({ tod: true }, '');
  view.value = next;
}

window.addEventListener('popstate', () => {
  view.value = 'home';
});

export function dispatch(action: Action) {
  game.value = reduce(game.value, action, catalog.value);
}

/** Tutup game yang sedang jalan (jika ada) dan kembali ke setup dengan pemain & setelan yang sama. */
export function newGame() {
  let s = game.value;
  if (s.phase === 'turn' || s.phase === 'revealed') s = reduce(s, { type: 'END' }, catalog.value);
  if (s.phase === 'summary') s = reduce(s, { type: 'PLAY_AGAIN' }, catalog.value);
  game.value = { ...s, seed: randomSeed() };
  openView('game');
}

/** Main lagi langsung dengan pemain dan setelan yang sama. */
export function rematch() {
  newGame();
  dispatch({ type: 'START' });
}

export function goHome() {
  // Kalau ada entri riwayat milik kita, mundur saja; listener popstate yang memindah ke beranda.
  if ((history.state as { tod?: boolean } | null)?.tod) history.back();
  else view.value = 'home';
}
