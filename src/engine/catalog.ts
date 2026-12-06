import { KINDS, LEVELS, type Card, type Catalog, type GameState, type Kind, type Level, type Pack } from './types';

export const TEXT_MAX = 140;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/**
 * Validasi data paket mentah (dari JSON bawaan atau buatan pengguna).
 * Melempar Error berbahasa Indonesia yang menyebut lokasi kesalahannya.
 */
export function parsePack(raw: unknown): Pack {
  if (!isObj(raw)) throw new Error('Paket harus berupa objek');
  const { id, name, description, cards, custom } = raw;
  if (!isStr(id) || !/^[a-z0-9-]+$/.test(id)) throw new Error('Id paket harus huruf kecil, angka, atau "-"');
  if (!isStr(name)) throw new Error(`Paket "${id}": nama belum diisi`);
  if (!Array.isArray(cards)) throw new Error(`Paket "${id}": daftar kartu tidak ditemukan`);

  const seen = new Set<string>();
  const parsed: Card[] = cards.map((c, i) => {
    const where = `Paket "${id}", kartu ke-${i + 1}`;
    if (!isObj(c)) throw new Error(`${where}: format salah`);
    if (!isStr(c.id)) throw new Error(`${where}: id belum diisi`);
    if (seen.has(c.id)) throw new Error(`${where}: id "${c.id}" dipakai dua kali`);
    seen.add(c.id);
    if (!KINDS.includes(c.kind as Kind)) throw new Error(`${where}: jenis harus "truth" atau "dare"`);
    if (!LEVELS.includes(c.level as Level)) throw new Error(`${where}: level harus santai, seru, atau berani`);
    if (!isStr(c.text)) throw new Error(`${where}: teks belum diisi`);
    if (c.text.length > TEXT_MAX) throw new Error(`${where}: teks lebih dari ${TEXT_MAX} karakter`);
    return { id: c.id, kind: c.kind as Kind, level: c.level as Level, text: c.text.trim(), pack: id };
  });

  return {
    id,
    name: name.trim(),
    description: isStr(description) ? description.trim() : '',
    cards: parsed,
    ...(custom === true ? { custom: true } : {}),
  };
}

export function buildCatalog(packs: readonly Pack[]): Catalog {
  const catalog: Catalog = { packs: {}, cards: {} };
  for (const pack of packs) {
    if (catalog.packs[pack.id]) throw new Error(`Id paket "${pack.id}" dipakai dua kali`);
    catalog.packs[pack.id] = pack;
    for (const card of pack.cards) {
      if (catalog.cards[card.id]) throw new Error(`Id kartu "${card.id}" dipakai di dua paket`);
      catalog.cards[card.id] = card;
    }
  }
  return catalog;
}

/** Jumlah kartu per jenis & level, untuk ditampilkan di layar paket. */
export function countCards(pack: Pack): Record<Kind, Record<Level, number>> {
  const zero = () => ({ santai: 0, seru: 0, berani: 0 });
  const out = { truth: zero(), dare: zero() };
  for (const c of pack.cards) out[c.kind][c.level]++;
  return out;
}

/**
 * Buang rujukan ke paket/kartu yang sudah tidak ada di katalog (misalnya paket kustom dihapus
 * atau kartunya disunting di tengah game). Mengembalikan objek yang sama jika tidak ada yang berubah.
 */
export function pruneToCatalog(state: GameState, catalog: Catalog): GameState {
  const packs = state.packs.filter((p) => p in catalog.packs);
  const known = (id: string) => id in catalog.cards;
  const truth = state.deck.truth.filter(known);
  const dare = state.deck.dare.filter(known);
  const cardOk = state.card === null || known(state.card);

  const unchanged =
    packs.length === state.packs.length &&
    truth.length === state.deck.truth.length &&
    dare.length === state.deck.dare.length &&
    cardOk;
  if (unchanged) return state;

  return {
    ...state,
    packs,
    deck: { truth, dare },
    card: cardOk ? state.card : null,
    phase: !cardOk && state.phase === 'revealed' ? 'turn' : state.phase,
  };
}
