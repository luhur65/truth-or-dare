import { shuffle } from './rng';
import { LEVELS, type Catalog, type Kind, type Level } from './types';

/** Level bersifat kumulatif: "seru" juga berisi kartu "santai", "berani" berisi semuanya. */
export function levelsUpTo(level: Level): Level[] {
  return LEVELS.slice(0, LEVELS.indexOf(level) + 1);
}

/** Semua id kartu yang cocok dengan paket aktif, level, dan jenis. Urutan stabil. */
export function poolFor(catalog: Catalog, packs: readonly string[], level: Level, kind: Kind): string[] {
  const allowed = new Set(levelsUpTo(level));
  const ids: string[] = [];
  for (const packId of packs) {
    const pack = catalog.packs[packId];
    if (!pack) continue;
    for (const card of pack.cards) {
      if (card.kind === kind && allowed.has(card.level)) ids.push(card.id);
    }
  }
  return ids;
}

export function buildDeck(
  catalog: Catalog,
  packs: readonly string[],
  level: Level,
  kind: Kind,
  seed: number,
): [deck: string[], seed: number] {
  return shuffle(poolFor(catalog, packs, level, kind), seed);
}

/**
 * Ambil satu kartu dari depan dek. Jika dek habis, kocok ulang dari pool
 * (kartu terakhir yang keluar tidak ditaruh paling depan, agar tidak langsung berulang).
 */
export function draw(
  catalog: Catalog,
  deck: readonly string[],
  packs: readonly string[],
  level: Level,
  kind: Kind,
  seed: number,
  lastCard: string | null,
): { card: string | null; deck: string[]; seed: number } {
  let pile = deck.slice();
  let s = seed;
  if (pile.length === 0) {
    [pile, s] = buildDeck(catalog, packs, level, kind, s);
    if (pile.length > 1 && pile[0] === lastCard) {
      [pile[0], pile[pile.length - 1]] = [pile[pile.length - 1], pile[0]];
    }
  }
  const card = pile.shift() ?? null;
  return { card, deck: pile, seed: s };
}
