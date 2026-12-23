import { draw, poolFor, buildDeck } from './deck';
import { next } from './rng';
import type { Action, Catalog, Choice, GameState, Kind, Player, Rules } from './types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;
export const NAME_MAX = 20;
export const PLAYER_COLORS = 8;

export const DEFAULT_RULES: Rules = { skipsAllowed: 2, rounds: null };

export function initialState(seed: number, packs: string[] = []): GameState {
  return {
    phase: 'setup',
    players: [],
    current: 0,
    round: 1,
    level: 'santai',
    packs,
    rules: { ...DEFAULT_RULES },
    deck: { truth: [], dare: [] },
    card: null,
    seed,
    nextPlayerId: 1,
  };
}

/** Rapikan nama: buang spasi berlebih dan potong ke NAME_MAX. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

/** Alasan nama tidak bisa dipakai, atau null kalau valid. */
export function nameProblem(state: GameState, name: string, exceptId?: string): string | null {
  const clean = cleanName(name);
  if (!clean) return 'Nama belum diisi';
  const taken = state.players.some(
    (p) => p.id !== exceptId && p.name.toLocaleLowerCase('id') === clean.toLocaleLowerCase('id'),
  );
  return taken ? 'Nama itu sudah dipakai' : null;
}

/** Alasan game belum bisa dimulai, atau null kalau siap. */
export function startProblem(state: GameState, catalog: Catalog): string | null {
  if (state.players.length < MIN_PLAYERS) return `Butuh minimal ${MIN_PLAYERS} pemain`;
  if (state.packs.length === 0) return 'Pilih minimal satu paket kartu';
  const total =
    poolFor(catalog, state.packs, state.level, 'truth').length +
    poolFor(catalog, state.packs, state.level, 'dare').length;
  return total === 0 ? 'Paket yang dipilih belum punya kartu untuk level ini' : null;
}

export function skipsLeft(state: GameState, player: Player): number {
  return Math.max(0, state.rules.skipsAllowed - player.skipped);
}

export function currentPlayer(state: GameState): Player | undefined {
  return state.players[state.current];
}

function freeColor(players: Player[]): number {
  const used = new Set(players.map((p) => p.color));
  for (let c = 1; c <= PLAYER_COLORS; c++) if (!used.has(c)) return c;
  return (players.length % PLAYER_COLORS) + 1;
}

function resetStats(players: Player[]): Player[] {
  return players.map((p) => ({ ...p, truths: 0, dares: 0, skipped: 0 }));
}

/** Pindah ke pemain berikutnya; naik ronde saat kembali ke pemain pertama. */
function advance(state: GameState): GameState {
  const wrapped = state.current + 1 >= state.players.length;
  const round = wrapped ? state.round + 1 : state.round;
  if (state.rules.rounds !== null && round > state.rules.rounds) {
    return { ...state, phase: 'summary', card: null };
  }
  return {
    ...state,
    phase: 'turn',
    card: null,
    current: wrapped ? 0 : state.current + 1,
    round,
  };
}

function pickKind(state: GameState, catalog: Catalog, choice: Choice): [Kind | null, number] {
  const has = (k: Kind) =>
    state.deck[k].length > 0 || poolFor(catalog, state.packs, state.level, k).length > 0;
  let seed = state.seed;
  let kind: Kind;
  if (choice === 'random') {
    let v: number;
    [v, seed] = next(seed);
    kind = v < 0.5 ? 'truth' : 'dare';
  } else {
    kind = choice;
  }
  if (has(kind)) return [kind, seed];
  const other: Kind = kind === 'truth' ? 'dare' : 'truth';
  return [has(other) ? other : null, seed];
}

/**
 * Reducer murni: (state, action, catalog) → state baru.
 * Aksi yang tidak valid untuk fase saat ini mengembalikan state yang sama (tidak melempar error),
 * sehingga aman diputar ulang di semua perangkat saat mode online.
 */
export function reduce(state: GameState, action: Action, catalog: Catalog): GameState {
  switch (action.type) {
    case 'ADD_PLAYER': {
      if (state.phase !== 'setup' || state.players.length >= MAX_PLAYERS) return state;
      if (nameProblem(state, action.name)) return state;
      const player: Player = {
        id: `p${state.nextPlayerId}`,
        name: cleanName(action.name),
        color: freeColor(state.players),
        truths: 0,
        dares: 0,
        skipped: 0,
      };
      return { ...state, players: [...state.players, player], nextPlayerId: state.nextPlayerId + 1 };
    }

    case 'REMOVE_PLAYER': {
      if (state.phase !== 'setup') return state;
      const players = state.players.filter((p) => p.id !== action.id);
      return players.length === state.players.length ? state : { ...state, players };
    }

    case 'RENAME_PLAYER': {
      if (nameProblem(state, action.name, action.id)) return state;
      const name = cleanName(action.name);
      return {
        ...state,
        players: state.players.map((p) => (p.id === action.id ? { ...p, name } : p)),
      };
    }

    case 'MOVE_PLAYER': {
      if (state.phase !== 'setup') return state;
      const from = state.players.findIndex((p) => p.id === action.id);
      if (from < 0) return state;
      const to = Math.max(0, Math.min(state.players.length - 1, action.to));
      if (from === to) return state;
      const players = state.players.slice();
      const [moved] = players.splice(from, 1);
      players.splice(to, 0, moved);
      return { ...state, players };
    }

    case 'SET_LEVEL':
      return state.phase === 'setup' && state.level !== action.level
        ? { ...state, level: action.level }
        : state;

    case 'TOGGLE_PACK': {
      if (state.phase !== 'setup' || !catalog.packs[action.pack]) return state;
      const packs = state.packs.includes(action.pack)
        ? state.packs.filter((p) => p !== action.pack)
        : [...state.packs, action.pack];
      return { ...state, packs };
    }

    case 'SET_RULES': {
      if (state.phase !== 'setup') return state;
      const rules = { ...state.rules, ...action.rules };
      rules.skipsAllowed = Math.max(0, Math.floor(rules.skipsAllowed));
      if (rules.rounds !== null) rules.rounds = Math.max(1, Math.floor(rules.rounds));
      return { ...state, rules };
    }

    case 'START': {
      if (state.phase !== 'setup' || startProblem(state, catalog)) return state;
      let seed = state.seed;
      let truth: string[];
      let dare: string[];
      [truth, seed] = buildDeck(catalog, state.packs, state.level, 'truth', seed);
      [dare, seed] = buildDeck(catalog, state.packs, state.level, 'dare', seed);
      return {
        ...state,
        phase: 'turn',
        players: resetStats(state.players),
        current: 0,
        round: 1,
        deck: { truth, dare },
        card: null,
        seed,
      };
    }

    case 'CHOOSE': {
      if (state.phase !== 'turn') return state;
      const [kind, seed] = pickKind(state, catalog, action.choice);
      if (!kind) return state;
      const res = draw(catalog, state.deck[kind], state.packs, state.level, kind, seed, state.card);
      if (!res.card) return state;
      return {
        ...state,
        phase: 'revealed',
        card: res.card,
        deck: { ...state.deck, [kind]: res.deck },
        seed: res.seed,
      };
    }

    case 'DONE': {
      if (state.phase !== 'revealed' || !state.card) return state;
      const kind = catalog.cards[state.card]?.kind;
      const players = state.players.map((p, i) =>
        i !== state.current
          ? p
          : kind === 'truth'
            ? { ...p, truths: p.truths + 1 }
            : { ...p, dares: p.dares + 1 },
      );
      return advance({ ...state, players });
    }

    case 'SKIP': {
      if (state.phase !== 'revealed') return state;
      const player = currentPlayer(state);
      if (!player || skipsLeft(state, player) <= 0) return state;
      const players = state.players.map((p, i) =>
        i === state.current ? { ...p, skipped: p.skipped + 1 } : p,
      );
      return advance({ ...state, players });
    }

    case 'PASS':
      // Id pemain dicek agar tekanan ganda tidak ikut melompati pemain berikutnya.
      return (state.phase === 'turn' || state.phase === 'revealed') && currentPlayer(state)?.id === action.player
        ? advance(state)
        : state;

    case 'END':
      return state.phase === 'turn' || state.phase === 'revealed'
        ? { ...state, phase: 'summary', card: null }
        : state;

    case 'PLAY_AGAIN':
      return state.phase === 'summary'
        ? {
            ...state,
            phase: 'setup',
            players: resetStats(state.players),
            current: 0,
            round: 1,
            deck: { truth: [], dare: [] },
            card: null,
          }
        : state;
  }
}
