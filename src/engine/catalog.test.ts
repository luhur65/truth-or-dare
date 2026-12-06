import { describe, expect, it } from 'vitest';
import { buildCatalog, countCards, parsePack, TEXT_MAX } from './catalog';
import { builtInPacks, builtInCatalog as catalog, DEFAULT_PACKS } from '../data/catalog';

const card = { id: 'a', kind: 'truth', level: 'santai', text: 'Halo?' };

describe('parsePack', () => {
  it('menerima paket valid dan menandai kartu dengan id paket', () => {
    const p = parsePack({ id: 'x', name: 'X', cards: [card] });
    expect(p.cards[0]).toEqual({ ...card, pack: 'x' });
    expect(p.description).toBe('');
  });

  it.each([
    [null, 'objek'],
    [{ id: 'Huruf Besar', name: 'X', cards: [] }, 'huruf kecil'],
    [{ id: 'x', name: '', cards: [] }, 'nama'],
    [{ id: 'x', name: 'X' }, 'daftar kartu'],
    [{ id: 'x', name: 'X', cards: [{ ...card, kind: 'bohong' }] }, 'jenis'],
    [{ id: 'x', name: 'X', cards: [{ ...card, level: 'ekstrem' }] }, 'level'],
    [{ id: 'x', name: 'X', cards: [{ ...card, text: '  ' }] }, 'teks'],
    [{ id: 'x', name: 'X', cards: [{ ...card, text: 'a'.repeat(TEXT_MAX + 1) }] }, 'lebih dari'],
    [{ id: 'x', name: 'X', cards: [card, card] }, 'dua kali'],
  ])('menolak data salah (%#)', (raw, msg) => {
    expect(() => parsePack(raw)).toThrow(msg);
  });

  it('buildCatalog menolak id kartu ganda antar paket', () => {
    const a = parsePack({ id: 'a', name: 'A', cards: [card] });
    const b = parsePack({ id: 'b', name: 'B', cards: [card] });
    expect(() => buildCatalog([a, b])).toThrow('dua paket');
  });
});

describe('paket bawaan', () => {
  it('semua valid dan paket default ada', () => {
    expect(builtInPacks.length).toBeGreaterThanOrEqual(3);
    for (const id of DEFAULT_PACKS) expect(catalog.packs[id]).toBeDefined();
  });

  it('setiap paket punya truth dan dare di level santai', () => {
    for (const pack of builtInPacks) {
      const c = countCards(pack);
      expect(c.truth.santai, pack.id).toBeGreaterThan(0);
      expect(c.dare.santai, pack.id).toBeGreaterThan(0);
    }
  });

  it('id kartu diawali id paketnya (agar stabil antar versi)', () => {
    for (const pack of builtInPacks) {
      for (const c of pack.cards) expect(c.id.startsWith(`${pack.id}-`), c.id).toBe(true);
    }
  });
});
