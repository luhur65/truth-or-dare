import { computed, signal } from '@preact/signals';
import { createStore, get, set } from 'idb-keyval';
import { builtInCatalog, builtInPacks } from '../data/catalog';
import { buildCatalog, parsePack, TEXT_MAX, type Kind, type Level, type Pack } from '../engine';

export const MAX_CUSTOM_PACKS = 20;
export const MAX_CARDS = 200;
export const PACK_NAME_MAX = 30;
export const PACK_DESC_MAX = 80;
export { TEXT_MAX };

const KEY = 'custom-packs';
const EXPORT_FORMAT = 'truthordare-pack';
const db = createStore('truthordare', 'kv');

export const customPacks = signal<Pack[]>([]);
export const allPacks = computed(() => [...builtInPacks, ...customPacks.value]);

/** Katalog lengkap (bawaan + kustom) yang dipakai engine. */
export const catalog = computed(() => {
  try {
    return buildCatalog(allPacks.value);
  } catch {
    return builtInCatalog; // tidak seharusnya terjadi: id kustom selalu unik
  }
});

const rand = () => Math.random().toString(36).slice(2, 8);
const newPackId = () => `custom-${Date.now().toString(36)}-${rand()}`;

/** Muat paket kustom dari IndexedDB. Paket yang rusak dilewati, bukan membuat aplikasi gagal. */
export async function loadCustomPacks() {
  try {
    const raw = await get<unknown>(KEY, db);
    if (!Array.isArray(raw)) return;
    customPacks.value = raw.flatMap((r) => {
      try {
        return [{ ...parsePack(r), custom: true }];
      } catch {
        return [];
      }
    });
  } catch {
    /* IndexedDB tidak tersedia (misalnya mode privat lama): paket kustom tidak dimuat */
  }
}

async function persist(packs: Pack[]) {
  try {
    await set(KEY, packs, db);
  } catch {
    throw new Error('Gagal menyimpan ke perangkat. Coba lagi, atau cek ruang penyimpanan.');
  }
  customPacks.value = packs;
}

export interface DraftCard {
  id?: string;
  kind: Kind;
  level: Level;
  text: string;
}

export interface Draft {
  id?: string;
  name: string;
  description: string;
  cards: DraftCard[];
}

/** Alasan draft belum bisa disimpan, atau null. */
export function draftProblem(d: Draft): string | null {
  const name = d.name.trim();
  if (!name) return 'Nama paket belum diisi';
  if (allPacks.value.some((p) => p.id !== d.id && p.name.toLocaleLowerCase('id') === name.toLocaleLowerCase('id'))) {
    return 'Sudah ada paket dengan nama itu';
  }
  if (d.cards.length === 0) return 'Tambahkan minimal satu kartu';
  if (d.cards.length > MAX_CARDS) return `Maksimal ${MAX_CARDS} kartu per paket`;
  return null;
}

/** Ubah draft menjadi Pack tervalidasi; kartu baru diberi id unik. */
function toPack(d: Draft): Pack {
  const id = d.id ?? newPackId();
  const used = new Set<string>();
  const cards = d.cards.map((c) => {
    let cid = c.id && c.id.startsWith(`${id}-`) ? c.id : `${id}-${rand()}`;
    while (used.has(cid)) cid = `${id}-${rand()}`;
    used.add(cid);
    return { id: cid, kind: c.kind, level: c.level, text: c.text };
  });
  return {
    ...parsePack({ id, name: d.name.slice(0, PACK_NAME_MAX), description: d.description.slice(0, PACK_DESC_MAX), cards }),
    custom: true,
  };
}

export async function savePack(d: Draft): Promise<Pack> {
  const problem = draftProblem(d);
  if (problem) throw new Error(problem);
  const exists = d.id !== undefined && customPacks.value.some((p) => p.id === d.id);
  if (!exists && customPacks.value.length >= MAX_CUSTOM_PACKS) {
    throw new Error(`Maksimal ${MAX_CUSTOM_PACKS} paket buatan sendiri`);
  }
  const pack = toPack(d);
  const next = exists ? customPacks.value.map((p) => (p.id === pack.id ? pack : p)) : [...customPacks.value, pack];
  await persist(next);
  return pack;
}

export async function deletePack(id: string) {
  await persist(customPacks.value.filter((p) => p.id !== id));
}

export function packToDraft(p: Pack): Draft {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    cards: p.cards.map(({ id, kind, level, text }) => ({ id, kind, level, text })),
  };
}

/** Bentuk file ekspor: tanpa id, supaya bisa diimpor di perangkat lain tanpa bentrok. */
export function exportPack(p: Pack): { filename: string; json: string } {
  const data = {
    format: EXPORT_FORMAT,
    version: 1,
    name: p.name,
    description: p.description,
    cards: p.cards.map(({ kind, level, text }) => ({ kind, level, text })),
  };
  const slug = p.name.toLocaleLowerCase('id').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'paket';
  return { filename: `truthordare-${slug}.json`, json: JSON.stringify(data, null, 2) };
}

/** Impor dari teks JSON (file ekspor, atau paket bawaan). Selalu menjadi paket kustom baru. */
export async function importPack(text: string): Promise<Pack> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('File ini bukan JSON yang valid');
  }
  if (typeof raw !== 'object' || raw === null || !Array.isArray((raw as { cards?: unknown }).cards)) {
    throw new Error('File ini bukan paket Truth or Dare');
  }
  const r = raw as { name?: unknown; description?: unknown; cards: unknown[] };
  const cards: DraftCard[] = r.cards.map((c, i) => {
    const x = (c ?? {}) as Record<string, unknown>;
    if (x.kind !== 'truth' && x.kind !== 'dare') throw new Error(`Kartu ke-${i + 1}: jenis harus truth atau dare`);
    if (x.level !== 'santai' && x.level !== 'seru' && x.level !== 'berani') throw new Error(`Kartu ke-${i + 1}: level tidak dikenal`);
    if (typeof x.text !== 'string' || !x.text.trim()) throw new Error(`Kartu ke-${i + 1}: teks kosong`);
    return { kind: x.kind, level: x.level, text: x.text.trim().slice(0, TEXT_MAX) };
  });

  // Hindari nama kembar: "Nama", "Nama (2)", "Nama (3)", ...
  const base = (typeof r.name === 'string' && r.name.trim() ? r.name.trim() : 'Paket impor').slice(0, PACK_NAME_MAX - 4);
  const taken = new Set(allPacks.value.map((p) => p.name.toLocaleLowerCase('id')));
  let name = base;
  for (let n = 2; taken.has(name.toLocaleLowerCase('id')); n++) name = `${base} (${n})`;

  return savePack({ name, description: typeof r.description === 'string' ? r.description : '', cards });
}

/** Paket yang sedang dibuka di editor; null = membuat paket baru. */
export const editorTarget = signal<string | null>(null);
