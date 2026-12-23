import { signal } from '@preact/signals';
import type { Action } from '../engine';
import {
  cleanCode,
  CLOSE_REMOVED,
  CLOSE_REPLACED,
  type ClientMessage,
  type RoomView,
  type ServerMessage,
} from '../online/protocol';
import { view } from './game';
import { customPacks } from './packs';
import { playEvent, spinning } from './session';

/**
 * Alamat server room, diisi saat build lewat VITE_ROOM_SERVER (contoh: wss://room.contoh.com).
 * Kalau kosong, mode online disembunyikan dan aplikasi tetap berfungsi penuh secara offline.
 */
const SERVER = import.meta.env.VITE_ROOM_SERVER || (import.meta.env.DEV ? `ws://${location.hostname}:8787` : '');
export const onlineEnabled = SERVER !== '';

const SEAT_KEY = 'tod:room';
const PING_MS = 25_000;
const PONG_TIMEOUT_MS = 6_000;
const CONNECT_TIMEOUT_MS = 10_000;
const MAX_RETRY_MS = 10_000;

export type Status = 'idle' | 'connecting' | 'online' | 'reconnecting';

interface Seat {
  code: string;
  token: string;
  playerId: string;
}

export const status = signal<Status>('idle');
export const room = signal<RoomView | null>(null);
export const myId = signal('');
export const onlineError = signal('');
/** Kode dari tautan undangan (?room=ABCD), untuk mengisi formulir gabung. */
export const inviteCode = signal('');

let socket: WebSocket | null = null;
let seat: Seat | null = readSeat();
let retries = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let deadline: ReturnType<typeof setTimeout> | undefined;

function readSeat(): Seat | null {
  try {
    const s = JSON.parse(localStorage.getItem(SEAT_KEY) ?? 'null') as Partial<Seat> | null;
    return s && typeof s.code === 'string' && typeof s.token === 'string' && typeof s.playerId === 'string' ? (s as Seat) : null;
  } catch {
    return null;
  }
}

function saveSeat(next: Seat | null) {
  seat = next;
  try {
    if (next) localStorage.setItem(SEAT_KEY, JSON.stringify(next));
    else localStorage.removeItem(SEAT_KEY);
  } catch {
    /* mode privat: kursi tidak bisa dipulihkan setelah halaman dimuat ulang */
  }
}

function send(msg: ClientMessage) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
}

/** Kembali ke kondisi tanpa room. `keepStored`: kursi di localStorage sedang dipakai tab lain. */
function reset(message = '', keepStored = false) {
  clearTimeout(retryTimer);
  clearTimeout(deadline);
  const old = socket;
  socket = null;
  old?.close();
  if (keepStored) seat = null;
  else saveSeat(null);
  retries = 0;
  room.value = null;
  spinning.value = null;
  myId.value = '';
  status.value = 'idle';
  onlineError.value = message;
}

function connect(first: ClientMessage) {
  clearTimeout(retryTimer);
  clearTimeout(deadline);
  const old = socket;
  let ws: WebSocket;
  try {
    ws = new WebSocket(SERVER);
  } catch {
    reset('Alamat server room tidak valid');
    return;
  }
  socket = ws;
  old?.close();
  status.value = seat ? 'reconnecting' : 'connecting';
  deadline = setTimeout(() => lost(ws), CONNECT_TIMEOUT_MS);

  ws.onopen = () => ws.send(JSON.stringify(first));
  ws.onmessage = (e) => {
    if (ws !== socket) return;
    clearTimeout(deadline);
    receive(JSON.parse(String(e.data)) as ServerMessage);
  };
  ws.onclose = (e) => {
    if (ws !== socket) return;
    if (e.code === CLOSE_REMOVED || e.code === CLOSE_REPLACED) reset(e.reason || 'Kamu keluar dari room', e.code === CLOSE_REPLACED);
    else lost(ws);
  };
}

/** Sambungan hilang: coba lagi dengan jeda yang makin panjang selama kita masih punya kursi. */
function lost(ws: WebSocket) {
  if (ws !== socket) return;
  clearTimeout(deadline);
  socket = null;
  ws.close();
  if (!seat) {
    reset('Tidak bisa terhubung ke server. Cek internetmu, lalu coba lagi.');
    return;
  }
  status.value = 'reconnecting';
  retryTimer = setTimeout(rejoin, Math.min(MAX_RETRY_MS, 500 * 2 ** retries++));
}

function rejoin() {
  if (seat) connect({ t: 'rejoin', code: seat.code, token: seat.token });
}

function receive(msg: ServerMessage) {
  switch (msg.t) {
    case 'joined':
      saveSeat({ code: msg.code, token: msg.token, playerId: msg.playerId });
      myId.value = msg.playerId;
      retries = 0;
      status.value = 'online';
      onlineError.value = '';
      inviteCode.value = '';
      return;
    case 'room':
      room.value = msg.room;
      if (msg.event) playEvent(msg.event, msg.room.card, msg.room.state.phase);
      return;
    case 'error':
      if (msg.code === 'room-gone' || !room.value) reset(msg.message);
      else onlineError.value = msg.message;
      return;
    case 'pong':
      return;
  }
}

export function createRoom(name: string) {
  onlineError.value = '';
  saveSeat(null);
  connect({ t: 'create', name });
}

export function joinRoom(code: string, name: string) {
  onlineError.value = '';
  saveSeat(null);
  connect({ t: 'join', code: cleanCode(code), name });
}

export function leaveRoom() {
  send({ t: 'leave' });
  reset();
}

export function sendAction(action: Action) {
  onlineError.value = '';
  if (action.type === 'TOGGLE_PACK' && !room.value?.state.packs.includes(action.pack)) {
    // Server hanya mengenal paket bawaan; paket buatan sendiri dikirim dulu isinya.
    const pack = customPacks.value.find((p) => p.id === action.pack);
    if (pack) send({ t: 'pack', pack });
  }
  send({ t: 'action', action });
}

export function inviteLink(code: string): string {
  return `${location.origin}${location.pathname}?room=${code}`;
}

/** Pastikan sambungan benar-benar hidup; HP yang baru bangun sering memegang socket mati. */
function check() {
  if (!seat) return;
  if (!socket) {
    rejoin();
    return;
  }
  if (socket.readyState !== WebSocket.OPEN) return;
  const ws = socket;
  clearTimeout(deadline);
  deadline = setTimeout(() => lost(ws), PONG_TIMEOUT_MS);
  send({ t: 'ping' });
}

/** Baca tautan undangan dan pulihkan kursi dari sesi sebelumnya. */
export function initOnline() {
  if (!onlineEnabled) return;
  const params = new URLSearchParams(location.search);
  const code = cleanCode(params.get('room') ?? '');
  if (params.has('room')) history.replaceState(history.state, '', location.pathname + location.hash);
  if (code) {
    if (code !== seat?.code) {
      inviteCode.value = code;
      saveSeat(null);
    }
    history.pushState({ tod: true }, '');
    view.value = 'online';
  }
  if (seat) {
    myId.value = seat.playerId;
    rejoin();
  }
  setInterval(() => document.visibilityState === 'visible' && check(), PING_MS);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
  window.addEventListener('online', check);
}
