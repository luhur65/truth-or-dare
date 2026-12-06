import { describe, expect, it } from 'vitest';
import { buildCatalog, parsePack, pruneToCatalog } from './catalog';
import { initialState, reduce } from './reducer';
import type { Action, GameState } from './types';

const packA = parsePack({
  id: 'a',
  name: 'A',
  cards: [
    { id: 'a-1', kind: 'truth', level: 'santai', text: 'A1?' },
    { id: 'a-2', kind: 'dare', level: 'santai', text: 'A2!' },
  ],
});
const packB = parsePack({
  id: 'b',
  name: 'B',
  cards: [
    { id: 'b-1', kind: 'truth', level: 'santai', text: 'B1?' },
    { id: 'b-2', kind: 'dare', level: 'santai', text: 'B2!' },
  ],
});
const both = buildCatalog([packA, packB]);
const onlyA = buildCatalog([packA]);

function started(): GameState {
  const actions: Action[] = [
    { type: 'ADD_PLAYER', name: 'X' },
    { type: 'ADD_PLAYER', name: 'Y' },
    { type: 'TOGGLE_PACK', pack: 'b' },
    { type: 'START' },
  ];
  return actions.reduce((s, a) => reduce(s, a, both), initialState(5, ['a']));
}

describe('pruneToCatalog', () => {
  it('mengembalikan objek yang sama jika semua rujukan masih ada', () => {
    const s = started();
    expect(pruneToCatalog(s, both)).toBe(s);
  });

  it('membuang paket dan kartu dek yang sudah dihapus', () => {
    const s = pruneToCatalog(started(), onlyA);
    expect(s.packs).toEqual(['a']);
    expect([...s.deck.truth, ...s.deck.dare].sort()).toEqual(['a-1', 'a-2']);
  });

  it('kartu terbuka yang hilang membuat giliran kembali ke fase memilih', () => {
    let s = started();
    // Ambil kartu sampai yang terbuka berasal dari paket B.
    for (let i = 0; i < 10 && !(s.card ?? '').startsWith('b-'); i++) {
      if (s.phase === 'revealed') s = reduce(s, { type: 'DONE' }, both);
      s = reduce(s, { type: 'CHOOSE', choice: 'random' }, both);
    }
    expect(s.card?.startsWith('b-')).toBe(true);
    const pruned = pruneToCatalog(s, onlyA);
    expect(pruned.card).toBeNull();
    expect(pruned.phase).toBe('turn');
    // Game tetap bisa lanjut dengan kartu yang tersisa.
    expect(reduce(pruned, { type: 'CHOOSE', choice: 'truth' }, onlyA).card).toBe('a-1');
  });
});
