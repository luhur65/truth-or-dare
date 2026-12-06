import { buildCatalog, parsePack, type Pack } from '../engine';
import klasik from './packs/klasik.json';
import kampus from './packs/kampus.json';
import keluarga from './packs/keluarga.json';

/** Paket bawaan, sudah divalidasi. Ikut dibundel ke JS sehingga selalu tersedia offline. */
export const builtInPacks: Pack[] = [klasik, kampus, keluarga].map(parsePack);

export const DEFAULT_PACKS = ['klasik'];

/** Katalog paket bawaan saja. Katalog lengkap (termasuk paket kustom) ada di store/packs.ts. */
export const builtInCatalog = buildCatalog(builtInPacks);
