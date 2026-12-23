/** Diisi Vite dari package.json saat build (lihat `define` di vite.config.ts). */
declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** Alamat WebSocket server room, misalnya wss://room.contoh.com. Kosong = mode online disembunyikan. */
  readonly VITE_ROOM_SERVER?: string;
}
