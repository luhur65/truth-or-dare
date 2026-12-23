/** Kontrak pesan antara aplikasi dan server room. Dipakai bersama oleh `src/` dan `server/`. */
import type { Action, Card, Choice, GameState, Pack } from '../engine';

export const CODE_LENGTH = 4;
/** Tanpa huruf/angka yang mirip (I, L, O, 0, 1) supaya mudah dibacakan ke teman. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const MAX_MESSAGE_BYTES = 256 * 1024;

/** Kode penutupan WebSocket: klien tidak boleh menyambung ulang otomatis. */
export const CLOSE_REPLACED = 4001;
export const CLOSE_REMOVED = 4002;

export function cleanCode(raw: string): string {
  return raw
    .toUpperCase()
    .split('')
    .filter((c) => CODE_ALPHABET.includes(c))
    .join('')
    .slice(0, CODE_LENGTH);
}

export type ClientMessage =
  | { t: 'create'; name: string }
  | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; code: string; token: string }
  /** Kirim paket buatan sendiri milik host agar bisa dipilih di room. */
  | { t: 'pack'; pack: Pack }
  | { t: 'action'; action: Action }
  | { t: 'leave' }
  | { t: 'ping' };

export interface RoomPack {
  id: string;
  name: string;
  /** Jumlah kartu untuk level yang dipilih saat ini. */
  truth: number;
  dare: number;
}

export interface RoomView {
  code: string;
  hostId: string;
  /** Id pemain yang sedang tersambung. */
  online: string[];
  /** `seed` dan `deck` selalu dikosongkan agar urutan kartu tidak bisa diintip. */
  state: GameState;
  card: Card | null;
  packs: RoomPack[];
  /** Alasan game belum bisa dimulai, atau null. */
  problem: string | null;
}

/** Aksi yang baru saja terjadi, untuk memicu suara dan animasi di semua perangkat. */
export interface RoomEvent {
  type: Action['type'];
  choice?: Choice;
}

export type ErrorCode = 'room-gone' | 'rejected';

export type ServerMessage =
  | { t: 'joined'; code: string; playerId: string; token: string }
  | { t: 'room'; room: RoomView; event?: RoomEvent }
  | { t: 'error'; code: ErrorCode; message: string }
  | { t: 'pong' };
