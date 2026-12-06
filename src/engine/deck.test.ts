import { describe, expect, it } from 'vitest';
import { draw, levelsUpTo, poolFor } from './deck';
import { makeCatalog } from './fixtures';

const catalog = makeCatalog(3);

describe('deck', () => {
  it('level bersifat kumulatif', () => {
    expect(levelsUpTo('santai')).toEqual(['santai']);
    expect(levelsUpTo('seru')).toEqual(['santai', 'seru']);
    expect(levelsUpTo('berani')).toEqual(['santai', 'seru', 'berani']);
  });

  it('pool hanya berisi jenis dan level yang diizinkan', () => {
    const pool = poolFor(catalog, ['tes'], 'seru', 'truth');
    expect(pool).toHaveLength(6);
    for (const id of pool) {
      expect(catalog.cards[id].kind).toBe('truth');
      expect(catalog.cards[id].level).not.toBe('berani');
    }
    expect(poolFor(catalog, ['tidak-ada'], 'berani', 'truth')).toEqual([]);
  });

  it('tidak ada kartu berulang sebelum dek habis, lalu dikocok ulang tanpa langsung mengulang', () => {
    let deck: string[] = [];
    let seed = 99;
    let last: string | null = null;
    const pool = poolFor(catalog, ['tes'], 'berani', 'dare');

    for (let cycle = 0; cycle < 20; cycle++) {
      const seen = new Set<string>();
      for (let i = 0; i < pool.length; i++) {
        const r = draw(catalog, deck, ['tes'], 'berani', 'dare', seed, last);
        expect(r.card).not.toBeNull();
        if (i === 0) expect(r.card).not.toBe(last);
        expect(seen.has(r.card!)).toBe(false);
        seen.add(r.card!);
        ({ deck, seed } = r);
        last = r.card;
      }
      expect(seen.size).toBe(pool.length);
      expect(deck).toEqual([]);
    }
  });
});
