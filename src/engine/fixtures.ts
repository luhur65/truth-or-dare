import { buildCatalog, parsePack } from './catalog';
import type { Catalog, Kind, Level } from './types';

/** Katalog kecil untuk tes: `n` kartu per (jenis, level). */
export function makeCatalog(n = 3, opts: { only?: Kind } = {}): Catalog {
  const cards: { id: string; kind: Kind; level: Level; text: string }[] = [];
  for (const kind of ['truth', 'dare'] as Kind[]) {
    if (opts.only && opts.only !== kind) continue;
    for (const level of ['santai', 'seru', 'berani'] as Level[]) {
      for (let i = 1; i <= n; i++) {
        cards.push({ id: `${kind}-${level}-${i}`, kind, level, text: `${kind} ${level} ${i}` });
      }
    }
  }
  return buildCatalog([parsePack({ id: 'tes', name: 'Tes', cards })]);
}
