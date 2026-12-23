import { describe, expect, it } from 'vitest';
import { makeCatalog } from './fixtures';
import {
  initialState,
  MAX_PLAYERS,
  nameProblem,
  NAME_MAX,
  reduce,
  skipsLeft,
  startProblem,
} from './reducer';
import type { Action, Catalog, GameState } from './types';

const catalog = makeCatalog(3);

function run(actions: Action[], state = initialState(2024, ['tes']), cat: Catalog = catalog): GameState {
  return actions.reduce((s, a) => reduce(s, a, cat), state);
}

const addAll = (...names: string[]): Action[] => names.map((name) => ({ type: 'ADD_PLAYER', name }));
const ready = (...extra: Action[]) => run([...addAll('Andi', 'Sari', 'Budi'), { type: 'START' }, ...extra]);

describe('setup pemain', () => {
  it('menambah pemain dengan id unik, nama rapi, dan warna berbeda', () => {
    const s = run(addAll('  Andi   Pratama ', 'Sari'));
    expect(s.players.map((p) => p.name)).toEqual(['Andi Pratama', 'Sari']);
    expect(new Set(s.players.map((p) => p.id)).size).toBe(2);
    expect(s.players.map((p) => p.color)).toEqual([1, 2]);
  });

  it('menolak nama kosong dan nama ganda (tidak peka huruf besar)', () => {
    const s = run(addAll('Andi', 'andi', '   '));
    expect(s.players).toHaveLength(1);
    expect(nameProblem(s, 'ANDI')).toBe('Nama itu sudah dipakai');
    expect(nameProblem(s, '')).toBe('Nama belum diisi');
  });

  it('memotong nama panjang dan membatasi jumlah pemain', () => {
    const s = run(addAll(...Array.from({ length: MAX_PLAYERS + 3 }, (_, i) => `Pemain nomor ${i} ${'x'.repeat(30)}`)));
    expect(s.players).toHaveLength(MAX_PLAYERS);
    expect(s.players[0].name).toHaveLength(NAME_MAX);
  });

  it('warna yang dilepas dipakai lagi', () => {
    let s = run(addAll('A', 'B', 'C'));
    s = run([{ type: 'REMOVE_PLAYER', id: s.players[1].id }, ...addAll('D')], s);
    expect(s.players.find((p) => p.name === 'D')?.color).toBe(2);
  });

  it('memindahkan urutan pemain', () => {
    let s = run(addAll('A', 'B', 'C'));
    s = reduce(s, { type: 'MOVE_PLAYER', id: s.players[2].id, to: 0 }, catalog);
    expect(s.players.map((p) => p.name)).toEqual(['C', 'A', 'B']);
  });

  it('START butuh minimal 2 pemain dan 1 paket', () => {
    const one = run(addAll('Andi'));
    expect(startProblem(one, catalog)).toMatch('minimal 2');
    expect(reduce(one, { type: 'START' }, catalog)).toBe(one);

    const noPack = run([...addAll('A', 'B'), { type: 'TOGGLE_PACK', pack: 'tes' }]);
    expect(noPack.packs).toEqual([]);
    expect(startProblem(noPack, catalog)).toMatch('paket');

    expect(startProblem(run(addAll('A', 'B')), catalog)).toBeNull();
  });

  it('TOGGLE_PACK mengabaikan paket yang tidak dikenal', () => {
    const s = run([]);
    expect(reduce(s, { type: 'TOGGLE_PACK', pack: 'hantu' }, catalog)).toBe(s);
  });

  it('SET_RULES merapikan angka', () => {
    const s = run([{ type: 'SET_RULES', rules: { skipsAllowed: -3.7, rounds: 0 } }]);
    expect(s.rules).toEqual({ skipsAllowed: 0, rounds: 1 });
  });
});

describe('jalannya game', () => {
  it('START mengocok dek sesuai level dan masuk fase giliran', () => {
    const s = ready();
    expect(s.phase).toBe('turn');
    expect(s.current).toBe(0);
    expect(s.deck.truth).toHaveLength(3); // level santai saja
    expect(s.deck.dare).toHaveLength(3);
  });

  it('CHOOSE membuka kartu sesuai pilihan; DONE mencatat skor dan pindah giliran', () => {
    let s = ready({ type: 'CHOOSE', choice: 'dare' });
    expect(s.phase).toBe('revealed');
    expect(catalog.cards[s.card!].kind).toBe('dare');
    expect(s.deck.dare).toHaveLength(2);

    s = reduce(s, { type: 'DONE' }, catalog);
    expect(s.players[0].dares).toBe(1);
    expect(s.phase).toBe('turn');
    expect(s.current).toBe(1);
    expect(s.card).toBeNull();
  });

  it('ronde naik setelah semua pemain dapat giliran', () => {
    const turn: Action[] = [{ type: 'CHOOSE', choice: 'truth' }, { type: 'DONE' }];
    const s = ready(...turn, ...turn, ...turn);
    expect(s.round).toBe(2);
    expect(s.current).toBe(0);
  });

  it('SKIP memakai jatah lewati dan ditolak saat jatah habis', () => {
    const base = run([
      { type: 'SET_RULES', rules: { skipsAllowed: 1 } },
      ...addAll('A', 'B'),
      { type: 'START' },
      { type: 'CHOOSE', choice: 'truth' },
      { type: 'SKIP' },
    ]);
    expect(base.players[0].skipped).toBe(1);
    expect(skipsLeft(base, base.players[0])).toBe(0);

    let s = run([{ type: 'CHOOSE', choice: 'truth' }, { type: 'DONE' }, { type: 'CHOOSE', choice: 'dare' }], base);
    expect(s.current).toBe(0);
    expect(reduce(s, { type: 'SKIP' }, catalog)).toBe(s);
    s = reduce(s, { type: 'DONE' }, catalog);
    expect(s.players[0].dares).toBe(1);
  });

  it('game selesai otomatis setelah jumlah ronde tercapai', () => {
    const turn: Action[] = [{ type: 'CHOOSE', choice: 'random' }, { type: 'DONE' }];
    const s = run([
      { type: 'SET_RULES', rules: { rounds: 2 } },
      ...addAll('A', 'B'),
      { type: 'START' },
      ...turn, ...turn, ...turn,
    ]);
    expect(s.phase).toBe('turn');
    const end = reduce(reduce(s, turn[0], catalog), turn[1], catalog);
    expect(end.phase).toBe('summary');
    expect(end.players.reduce((n, p) => n + p.truths + p.dares, 0)).toBe(4);
  });

  it('tidak ada kartu berulang sebelum semua kartu keluar', () => {
    let s = run([{ type: 'SET_LEVEL', level: 'berani' }, ...addAll('A', 'B'), { type: 'START' }]);
    const seen: string[] = [];
    for (let i = 0; i < 9; i++) {
      s = reduce(s, { type: 'CHOOSE', choice: 'truth' }, catalog);
      seen.push(s.card!);
      s = reduce(s, { type: 'DONE' }, catalog);
    }
    expect(new Set(seen).size).toBe(9);
  });

  it('kembali ke jenis lain jika satu jenis tidak punya kartu', () => {
    const onlyTruth = makeCatalog(2, { only: 'truth' });
    const s = run([...addAll('A', 'B'), { type: 'START' }, { type: 'CHOOSE', choice: 'dare' }], undefined, onlyTruth);
    expect(s.phase).toBe('revealed');
    expect(onlyTruth.cards[s.card!].kind).toBe('truth');
  });

  it('deterministik: seed dan aksi yang sama menghasilkan state yang sama (dasar mode online)', () => {
    const actions: Action[] = [
      ...addAll('A', 'B', 'C'),
      { type: 'SET_LEVEL', level: 'seru' },
      { type: 'START' },
      ...Array.from({ length: 10 }, () => [{ type: 'CHOOSE', choice: 'random' }, { type: 'DONE' }] as Action[]).flat(),
    ];
    expect(run(actions, initialState(77, ['tes']))).toEqual(run(actions, initialState(77, ['tes'])));
    expect(run(actions, initialState(77, ['tes']))).not.toEqual(run(actions, initialState(78, ['tes'])));
  });

  it('pilihan acak memunculkan truth dan dare', () => {
    let s = run([{ type: 'SET_LEVEL', level: 'berani' }, ...addAll('A', 'B'), { type: 'START' }]);
    const kinds = new Set<string>();
    for (let i = 0; i < 30; i++) {
      s = reduce(s, { type: 'CHOOSE', choice: 'random' }, catalog);
      kinds.add(catalog.cards[s.card!].kind);
      s = reduce(s, { type: 'DONE' }, catalog);
    }
    expect(kinds).toEqual(new Set(['truth', 'dare']));
  });

  it('aksi yang tidak sesuai fase diabaikan (state sama persis)', () => {
    const setup = run(addAll('A', 'B'));
    for (const a of [{ type: 'CHOOSE', choice: 'truth' }, { type: 'DONE' }, { type: 'SKIP' }, { type: 'END' }, { type: 'PLAY_AGAIN' }] as Action[]) {
      expect(reduce(setup, a, catalog)).toBe(setup);
    }
    const turn = ready();
    for (const a of [...addAll('Z'), { type: 'SET_LEVEL', level: 'berani' }, { type: 'START' }, { type: 'DONE' }] as Action[]) {
      expect(reduce(turn, a, catalog)).toBe(turn);
    }
  });

  it('PASS melompati giliran tanpa mengubah skor, dan hanya untuk pemain yang sedang giliran', () => {
    const s = ready({ type: 'CHOOSE', choice: 'dare' });
    const first = s.players[0].id;
    const next = reduce(s, { type: 'PASS', player: first }, catalog);
    expect(next.phase).toBe('turn');
    expect(next.current).toBe(1);
    expect(next.players).toEqual(s.players);
    expect(reduce(next, { type: 'PASS', player: first }, catalog)).toBe(next);
  });

  it('END lalu PLAY_AGAIN kembali ke setup dengan pemain sama dan skor nol', () => {
    let s = ready({ type: 'CHOOSE', choice: 'dare' }, { type: 'DONE' }, { type: 'END' });
    expect(s.phase).toBe('summary');
    s = reduce(s, { type: 'PLAY_AGAIN' }, catalog);
    expect(s.phase).toBe('setup');
    expect(s.players.map((p) => p.name)).toEqual(['Andi', 'Sari', 'Budi']);
    expect(s.players.every((p) => p.dares === 0 && p.truths === 0 && p.skipped === 0)).toBe(true);
  });
});
