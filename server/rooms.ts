import { randomBytes, randomInt } from 'node:crypto';
import { builtInPacks, DEFAULT_PACKS } from '../src/data/catalog';
import {
  buildCatalog,
  currentPlayer,
  initialState,
  LEVELS,
  MAX_PLAYERS,
  nameProblem,
  parsePack,
  poolFor,
  reduce,
  startProblem,
  type Action,
  type Catalog,
  type GameState,
  type Pack,
} from '../src/engine';
import {
  cleanCode,
  CLOSE_REMOVED,
  CLOSE_REPLACED,
  CODE_ALPHABET,
  CODE_LENGTH,
  type ErrorCode,
  type RoomEvent,
  type RoomView,
  type ServerMessage,
} from '../src/online/protocol';

/** Satu sambungan klien; lapisan transport (WebSocket) mengimplementasikannya. */
export interface Conn {
  send(msg: ServerMessage): void;
  close(code: number, reason: string): void;
}

interface Member {
  id: string;
  token: string;
  conn: Conn | null;
  /** Waktu terputus; null selama tersambung. */
  offlineSince: number | null;
}

interface Room {
  code: string;
  hostId: string;
  members: Map<string, Member>;
  state: GameState;
  custom: Map<string, Pack>;
  catalog: Catalog;
  /** Waktu aktivitas terakhir dari pemain mana pun. */
  touched: number;
}

export const LIMITS = {
  rooms: 500,
  customPacks: 20,
  cardsPerPack: 200,
  /** Host yang terputus selama ini digantikan pemain lain. */
  hostGraceMs: 30_000,
  /** Di lobi, pemain yang terputus selama ini dikeluarkan. */
  lobbyGraceMs: 60_000,
  /** Room tanpa satu pun pemain tersambung dihapus setelah ini. */
  emptyRoomMs: 10 * 60_000,
  /** Room yang tidak dipakai sama sekali dihapus setelah ini. */
  idleRoomMs: 3 * 60 * 60_000,
};

const HOST_ACTIONS = new Set<Action['type']>([
  'REMOVE_PLAYER',
  'MOVE_PLAYER',
  'SET_LEVEL',
  'TOGGLE_PACK',
  'SET_RULES',
  'START',
  'PASS',
  'END',
  'PLAY_AGAIN',
]);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const intIn = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/**
 * Bangun ulang aksi dari data mentah klien; null kalau bentuknya salah atau tidak diizinkan lewat jaringan.
 * Engine mengandalkan tipe TypeScript, jadi semua nilai harus diperiksa di sini.
 */
export function parseAction(raw: unknown): Action | null {
  if (!isObj(raw)) return null;
  switch (raw.type) {
    case 'START':
    case 'DONE':
    case 'SKIP':
    case 'END':
    case 'PLAY_AGAIN':
      return { type: raw.type };
    case 'CHOOSE':
      return raw.choice === 'truth' || raw.choice === 'dare' || raw.choice === 'random'
        ? { type: 'CHOOSE', choice: raw.choice }
        : null;
    case 'REMOVE_PLAYER':
      return typeof raw.id === 'string' ? { type: 'REMOVE_PLAYER', id: raw.id } : null;
    case 'MOVE_PLAYER':
      return typeof raw.id === 'string' && intIn(raw.to, 0, MAX_PLAYERS)
        ? { type: 'MOVE_PLAYER', id: raw.id, to: raw.to }
        : null;
    case 'PASS':
      return typeof raw.player === 'string' ? { type: 'PASS', player: raw.player } : null;
    case 'SET_LEVEL': {
      const level = LEVELS.find((l) => l === raw.level);
      return level ? { type: 'SET_LEVEL', level } : null;
    }
    case 'TOGGLE_PACK':
      return typeof raw.pack === 'string' ? { type: 'TOGGLE_PACK', pack: raw.pack } : null;
    case 'SET_RULES': {
      if (!isObj(raw.rules)) return null;
      const { skipsAllowed, rounds } = raw.rules;
      const rules: { skipsAllowed?: number; rounds?: number | null } = {};
      if (skipsAllowed !== undefined) {
        if (!intIn(skipsAllowed, 0, 5)) return null;
        rules.skipsAllowed = skipsAllowed;
      }
      if (rounds !== undefined) {
        if (rounds !== null && !intIn(rounds, 1, 50)) return null;
        rules.rounds = rounds;
      }
      return { type: 'SET_RULES', rules };
    }
    default:
      return null; // termasuk ADD_PLAYER dan RENAME_PLAYER: hanya lewat join
  }
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private seats = new Map<Conn, { room: Room; member: Member }>();

  constructor(private now: () => number = Date.now) {}

  get size() {
    return this.rooms.size;
  }

  /** Proses satu pesan. Mengembalikan false kalau percobaan masuk room gagal (untuk pembatasan tebak kode). */
  handle(conn: Conn, raw: unknown): boolean {
    if (!isObj(raw)) return true;
    switch (raw.t) {
      case 'ping':
        conn.send({ t: 'pong' });
        return true;
      case 'create':
        this.create(conn, raw.name);
        return true;
      case 'join':
        return this.join(conn, raw.code, raw.name);
      case 'rejoin':
        return this.rejoin(conn, raw.code, raw.token);
      case 'pack':
        this.addPack(conn, raw.pack);
        return true;
      case 'action':
        this.act(conn, raw.action);
        return true;
      case 'leave':
        this.leave(conn);
        return true;
      default:
        return true;
    }
  }

  /** Sambungan putus (bukan keluar sengaja): kursinya disimpan agar bisa menyambung lagi. */
  disconnect(conn: Conn) {
    const seat = this.seats.get(conn);
    if (!seat) return;
    this.seats.delete(conn);
    seat.member.conn = null;
    seat.member.offlineSince = this.now();
    this.broadcast(seat.room);
  }

  /** Pembersihan berkala: ganti host yang hilang, kosongkan lobi, hapus room mati. */
  sweep() {
    const now = this.now();
    for (const room of this.rooms.values()) {
      const members = [...room.members.values()];
      const lastSeen = Math.max(...members.map((m) => m.offlineSince ?? now));
      if (now - lastSeen > LIMITS.emptyRoomMs || now - room.touched > LIMITS.idleRoomMs) {
        for (const m of members) {
          if (!m.conn) continue;
          this.seats.delete(m.conn);
          m.conn.close(CLOSE_REMOVED, 'Room ditutup karena lama tidak dipakai');
        }
        this.rooms.delete(room.code);
        continue;
      }
      if (!members.some((m) => m.conn)) continue;

      let changed = false;
      const host = room.members.get(room.hostId);
      if (host?.offlineSince != null && now - host.offlineSince > LIMITS.hostGraceMs) changed = this.passHost(room);
      if (room.state.phase === 'setup') {
        for (const m of members) {
          if (m.offlineSince !== null && now - m.offlineSince > LIMITS.lobbyGraceMs && m.id !== room.hostId) {
            this.drop(room, m);
            changed = true;
          }
        }
      }
      if (changed) this.broadcast(room);
    }
  }

  private fail(conn: Conn, message: string, code: ErrorCode = 'rejected') {
    conn.send({ t: 'error', code, message });
  }

  private create(conn: Conn, name: unknown) {
    if (this.seats.has(conn)) return this.fail(conn, 'Kamu sudah ada di room');
    if (this.rooms.size >= LIMITS.rooms) return this.fail(conn, 'Server sedang penuh. Coba lagi nanti.');
    const room: Room = {
      code: this.newCode(),
      hostId: '',
      members: new Map(),
      state: initialState(randomInt(0, 2 ** 31), [...DEFAULT_PACKS]),
      custom: new Map(),
      catalog: buildCatalog(builtInPacks),
      touched: this.now(),
    };
    const member = this.seat(room, conn, name);
    if (!member) return;
    room.hostId = member.id;
    this.rooms.set(room.code, room);
    this.broadcast(room);
  }

  private join(conn: Conn, code: unknown, name: unknown): boolean {
    if (this.seats.has(conn)) {
      this.fail(conn, 'Kamu sudah ada di room');
      return true;
    }
    const room = typeof code === 'string' ? this.rooms.get(cleanCode(code)) : undefined;
    if (!room) {
      this.fail(conn, 'Room tidak ditemukan. Cek lagi kodenya.');
      return false;
    }
    if (room.state.phase !== 'setup') this.fail(conn, 'Game di room ini sedang berjalan. Tunggu sampai selesai, lalu coba lagi.');
    else if (room.state.players.length >= MAX_PLAYERS) this.fail(conn, 'Room ini sudah penuh');
    else if (this.seat(room, conn, name)) this.broadcast(room);
    return true;
  }

  private rejoin(conn: Conn, code: unknown, token: unknown): boolean {
    if (this.seats.has(conn)) return true;
    const room = typeof code === 'string' ? this.rooms.get(cleanCode(code)) : undefined;
    const member = typeof token === 'string' ? [...(room?.members.values() ?? [])].find((m) => m.token === token) : undefined;
    if (!room || !member) {
      this.fail(conn, 'Room sudah ditutup atau kamu sudah dikeluarkan', 'room-gone');
      return false;
    }
    if (member.conn) {
      this.seats.delete(member.conn);
      member.conn.close(CLOSE_REPLACED, 'Dibuka di tab atau perangkat lain');
    }
    member.conn = conn;
    member.offlineSince = null;
    room.touched = this.now();
    this.seats.set(conn, { room, member });
    conn.send({ t: 'joined', code: room.code, playerId: member.id, token: member.token });
    this.broadcast(room);
    return true;
  }

  /** Tambahkan pemain baru ke state game dan beri kursi. */
  private seat(room: Room, conn: Conn, name: unknown): Member | null {
    const text = typeof name === 'string' ? name : '';
    const problem = nameProblem(room.state, text);
    if (problem) {
      this.fail(conn, problem);
      return null;
    }
    room.state = reduce(room.state, { type: 'ADD_PLAYER', name: text }, room.catalog);
    const player = room.state.players[room.state.players.length - 1];
    const member: Member = { id: player.id, token: randomBytes(24).toString('base64url'), conn, offlineSince: null };
    room.members.set(member.id, member);
    room.touched = this.now();
    this.seats.set(conn, { room, member });
    conn.send({ t: 'joined', code: room.code, playerId: member.id, token: member.token });
    return member;
  }

  private addPack(conn: Conn, raw: unknown) {
    const seat = this.seats.get(conn);
    if (!seat) return;
    const { room, member } = seat;
    if (member.id !== room.hostId || room.state.phase !== 'setup') return;
    let pack: Pack;
    try {
      pack = parsePack(raw);
      if (!pack.id.startsWith('custom-') || pack.cards.some((c) => !c.id.startsWith(`${pack.id}-`))) {
        throw new Error('Paket ini tidak bisa dipakai di room');
      }
      if (pack.cards.length > LIMITS.cardsPerPack) throw new Error(`Maksimal ${LIMITS.cardsPerPack} kartu per paket`);
      if (!room.custom.has(pack.id) && room.custom.size >= LIMITS.customPacks) throw new Error('Terlalu banyak paket di room ini');
      const custom = new Map(room.custom).set(pack.id, { ...pack, name: pack.name.slice(0, 30), description: '', custom: true });
      room.catalog = buildCatalog([...builtInPacks, ...custom.values()]);
      room.custom = custom;
      room.touched = this.now();
    } catch (err) {
      this.fail(conn, err instanceof Error ? err.message : 'Paket tidak valid');
    }
  }

  private act(conn: Conn, raw: unknown) {
    const seat = this.seats.get(conn);
    const action = parseAction(raw);
    if (!seat || !action) return;
    const { room, member } = seat;
    const allowed = HOST_ACTIONS.has(action.type)
      ? member.id === room.hostId
      : currentPlayer(room.state)?.id === member.id;
    if (!allowed) return;
    // `in`/indeks biasa akan ikut mengenali properti bawaan objek seperti "constructor".
    if (action.type === 'TOGGLE_PACK' && !Object.hasOwn(room.catalog.packs, action.pack)) return;
    if (action.type === 'REMOVE_PLAYER') {
      const target = room.members.get(action.id);
      if (room.state.phase !== 'setup' || !target || target.id === room.hostId) return;
      this.drop(room, target, 'Kamu dikeluarkan oleh host');
      this.broadcast(room);
      return;
    }

    const next = reduce(room.state, action, room.catalog);
    if (next === room.state) return;
    room.state = next;
    room.touched = this.now();
    this.settle(room);
    this.broadcast(room, { type: action.type, ...(action.type === 'CHOOSE' ? { choice: action.choice } : {}) });
  }

  private leave(conn: Conn) {
    const seat = this.seats.get(conn);
    if (!seat) return;
    const { room, member } = seat;
    this.drop(room, member);
    if (room.members.size === 0) {
      this.rooms.delete(room.code);
      return;
    }
    if (room.hostId === member.id) this.passHost(room);
    const before = room.state.phase;
    this.settle(room);
    this.broadcast(room, before !== 'summary' && room.state.phase === 'summary' ? { type: 'END' } : undefined);
  }

  /** Cabut kursi. Di lobi pemainnya ikut dihapus; di tengah game skornya tetap ada sampai game selesai. */
  private drop(room: Room, member: Member, reason?: string) {
    room.members.delete(member.id);
    if (room.state.phase === 'setup') {
      room.state = reduce(room.state, { type: 'REMOVE_PLAYER', id: member.id }, room.catalog);
    }
    if (member.conn) {
      this.seats.delete(member.conn);
      if (reason) member.conn.close(CLOSE_REMOVED, reason);
    }
  }

  /** Sesuaikan state dengan pemain yang sudah keluar permanen. */
  private settle(room: Room) {
    if (room.state.phase === 'setup') {
      for (const p of room.state.players) {
        if (!room.members.has(p.id)) room.state = reduce(room.state, { type: 'REMOVE_PLAYER', id: p.id }, room.catalog);
      }
      return;
    }
    if (room.members.size < 2) {
      room.state = reduce(room.state, { type: 'END' }, room.catalog);
      return;
    }
    for (let i = 0; i < room.state.players.length; i++) {
      const player = currentPlayer(room.state);
      if (room.state.phase === 'summary' || !player || room.members.has(player.id)) return;
      room.state = reduce(room.state, { type: 'PASS', player: player.id }, room.catalog);
    }
  }

  /** Serahkan peran host ke pemain tersambung berikutnya (atau siapa pun yang tersisa). */
  private passHost(room: Room): boolean {
    const others = [...room.members.values()].filter((m) => m.id !== room.hostId);
    const next = others.find((m) => m.conn) ?? (room.members.has(room.hostId) ? undefined : others[0]);
    if (!next) return false;
    room.hostId = next.id;
    return true;
  }

  private view(room: Room): RoomView {
    const { state, catalog } = room;
    return {
      code: room.code,
      hostId: room.hostId,
      online: [...room.members.values()].filter((m) => m.conn).map((m) => m.id),
      state: { ...state, seed: 0, deck: { truth: [], dare: [] } },
      card: state.card ? catalog.cards[state.card] : null,
      packs: state.packs.map((id) => ({
        id,
        name: catalog.packs[id].name,
        truth: poolFor(catalog, [id], state.level, 'truth').length,
        dare: poolFor(catalog, [id], state.level, 'dare').length,
      })),
      problem: startProblem(state, catalog),
    };
  }

  private broadcast(room: Room, event?: RoomEvent) {
    const msg: ServerMessage = { t: 'room', room: this.view(room), ...(event ? { event } : {}) };
    for (const m of room.members.values()) m.conn?.send(msg);
  }

  private newCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      if (!this.rooms.has(code)) return code;
    }
  }
}
