import { beforeEach, describe, expect, it } from 'vitest';
import type { Action } from '../src/engine';
import { CLOSE_REMOVED, CLOSE_REPLACED, type RoomView, type ServerMessage } from '../src/online/protocol';
import { LIMITS, parseAction, RoomManager, type Conn } from './rooms';

class Client implements Conn {
  inbox: ServerMessage[] = [];
  closed: number | null = null;
  constructor(private m: RoomManager) {}
  send(msg: ServerMessage) {
    this.inbox.push(structuredClone(msg));
  }
  close(code: number) {
    this.closed = code;
  }
  tell(msg: unknown) {
    return this.m.handle(this, msg);
  }
  act(action: Action) {
    this.tell({ t: 'action', action });
  }
  last<T extends ServerMessage['t']>(t: T) {
    return this.inbox.filter((x): x is Extract<ServerMessage, { t: T }> => x.t === t).at(-1);
  }
  get room(): RoomView {
    return this.last('room')!.room;
  }
  get me() {
    return this.last('joined')!;
  }
  get error() {
    return this.last('error')?.message;
  }
}

let now: number;
let m: RoomManager;
beforeEach(() => {
  now = 1_000_000;
  m = new RoomManager(() => now);
});

function lobby(...names: string[]) {
  const clients = names.map(() => new Client(m));
  clients[0].tell({ t: 'create', name: names[0] });
  clients.slice(1).forEach((c, i) => c.tell({ t: 'join', code: clients[0].room.code, name: names[i + 1] }));
  return clients;
}
function playing(...names: string[]) {
  const clients = lobby(...names);
  clients[0].act({ type: 'START' });
  expect(clients[0].room.state.phase).toBe('turn');
  return clients;
}
const names = (c: Client) => c.room.state.players.map((p) => p.name);
const turnOf = (c: Client) => c.room.state.players[c.room.state.current].name;

describe('masuk room', () => {
  it('membuat dan bergabung; semua orang melihat lobi yang sama', () => {
    const [a, b] = lobby('Andi', 'Sari');
    expect(a.room.code).toMatch(/^[A-HJKMNP-Z2-9]{4}$/);
    expect(names(a)).toEqual(['Andi', 'Sari']);
    expect(b.room).toEqual(a.room);
    expect(a.room.hostId).toBe(a.me.playerId);
  });

  it('kode tidak peka huruf kecil dan spasi; kode salah dihitung gagal', () => {
    const [a] = lobby('Andi');
    const b = new Client(m);
    expect(b.tell({ t: 'join', code: ` ${a.room.code.toLowerCase()} `, name: 'Sari' })).toBe(true);
    expect(names(b)).toEqual(['Andi', 'Sari']);
    const c = new Client(m);
    expect(c.tell({ t: 'join', code: '!!!!', name: 'X' })).toBe(false);
    expect(c.error).toMatch('tidak ditemukan');
  });

  it('menolak nama kembar, nama kosong, dan masuk saat game berjalan', () => {
    const [a] = lobby('Andi', 'Sari');
    const c = new Client(m);
    c.tell({ t: 'join', code: a.room.code, name: 'andi' });
    expect(c.error).toMatch('sudah dipakai');
    c.tell({ t: 'join', code: a.room.code, name: 42 });
    expect(c.error).toMatch('belum diisi');
    a.act({ type: 'START' });
    c.tell({ t: 'join', code: a.room.code, name: 'Budi' });
    expect(c.error).toMatch('sedang berjalan');
    expect(names(a)).toEqual(['Andi', 'Sari']);
  });
});

describe('izin', () => {
  it('hanya host yang bisa mengatur dan memulai', () => {
    const [a, b] = lobby('Andi', 'Sari');
    b.act({ type: 'SET_LEVEL', level: 'berani' });
    b.act({ type: 'START' });
    b.act({ type: 'REMOVE_PLAYER', id: a.me.playerId });
    expect(a.room.state).toMatchObject({ phase: 'setup', level: 'santai' });
    expect(names(a)).toHaveLength(2);
    a.act({ type: 'SET_LEVEL', level: 'seru' });
    expect(b.room.state.level).toBe('seru');
  });

  it('hanya pemain yang sedang giliran yang bisa memilih dan menyelesaikan kartu', () => {
    const [a, b] = playing('Andi', 'Sari');
    b.act({ type: 'CHOOSE', choice: 'truth' });
    expect(a.room.state.phase).toBe('turn');
    a.act({ type: 'CHOOSE', choice: 'truth' });
    expect(b.room.card?.kind).toBe('truth');
    expect(b.last('room')?.event).toEqual({ type: 'CHOOSE', choice: 'truth' });
    b.act({ type: 'DONE' });
    expect(a.room.state.phase).toBe('revealed');
    a.act({ type: 'DONE' });
    expect(turnOf(b)).toBe('Sari');
    a.act({ type: 'CHOOSE', choice: 'dare' }); // host pun tidak bisa mengambil giliran orang lain
    expect(a.room.state.phase).toBe('turn');
  });

  it('host bisa mengeluarkan pemain dari lobi', () => {
    const [a, b] = lobby('Andi', 'Sari');
    a.act({ type: 'REMOVE_PLAYER', id: b.me.playerId });
    expect(b.closed).toBe(CLOSE_REMOVED);
    expect(names(a)).toEqual(['Andi']);
    const again = new Client(m);
    again.tell({ t: 'rejoin', code: a.room.code, token: b.me.token });
    expect(again.last('error')?.code).toBe('room-gone');
  });

  it('seed dan urutan dek tidak pernah dikirim ke pemain', () => {
    const [a, b] = playing('Andi', 'Sari');
    for (const c of [a, b]) {
      for (const msg of c.inbox) {
        if (msg.t !== 'room') continue;
        expect(msg.room.state.seed).toBe(0);
        expect(msg.room.state.deck).toEqual({ truth: [], dare: [] });
      }
    }
  });

  it('token hanya dikirim ke pemiliknya', () => {
    const [a, b] = lobby('Andi', 'Sari');
    expect(JSON.stringify(b.inbox)).not.toContain(a.me.token);
    expect(JSON.stringify(a.inbox)).not.toContain(b.me.token);
  });
});

describe('putus dan keluar', () => {
  it('pemain yang putus bisa kembali ke kursinya di tengah game', () => {
    const [a, b] = playing('Andi', 'Sari');
    m.disconnect(a);
    expect(b.room.online).toEqual([b.me.playerId]);
    const a2 = new Client(m);
    a2.tell({ t: 'rejoin', code: b.room.code, token: a.me.token });
    expect(a2.me.playerId).toBe(a.me.playerId);
    a2.act({ type: 'CHOOSE', choice: 'dare' });
    expect(b.room.state.phase).toBe('revealed');
  });

  it('membuka di tab kedua menutup tab pertama tanpa menandai pemain terputus', () => {
    const [a, b] = lobby('Andi', 'Sari');
    const tab2 = new Client(m);
    tab2.tell({ t: 'rejoin', code: a.room.code, token: a.me.token });
    expect(a.closed).toBe(CLOSE_REPLACED);
    m.disconnect(a);
    expect(b.room.online).toHaveLength(2);
  });

  it('host yang hilang diganti setelah masa tenggang, bukan langsung', () => {
    const [a, b] = playing('Andi', 'Sari');
    m.disconnect(a);
    m.sweep();
    expect(b.room.hostId).toBe(a.me.playerId);
    now += LIMITS.hostGraceMs + 1;
    m.sweep();
    expect(b.room.hostId).toBe(b.me.playerId);
    b.act({ type: 'PASS', player: a.me.playerId });
    expect(turnOf(b)).toBe('Sari');
  });

  it('pemain yang terlalu lama putus dikeluarkan dari lobi', () => {
    const [a, b] = lobby('Andi', 'Sari');
    m.disconnect(b);
    now += LIMITS.lobbyGraceMs + 1;
    m.sweep();
    expect(names(a)).toEqual(['Andi']);
  });

  it('keluar saat giliran sendiri memindahkan giliran, dan gilirannya terus dilewati', () => {
    const [a, b, c] = playing('Andi', 'Sari', 'Budi');
    a.tell({ t: 'leave' });
    expect(turnOf(b)).toBe('Sari');
    expect(b.room.hostId).not.toBe(a.me.playerId);
    for (const p of [b, c]) {
      p.act({ type: 'CHOOSE', choice: 'truth' });
      p.act({ type: 'DONE' });
    }
    expect(turnOf(b)).toBe('Sari');
    expect(b.room.state.round).toBe(2);
    b.act({ type: 'END' });
    b.act({ type: 'PLAY_AGAIN' });
    expect(names(b)).toEqual(['Sari', 'Budi']);
  });

  it('game berakhir kalau tinggal satu pemain; room hilang kalau semua keluar', () => {
    const [a, b] = playing('Andi', 'Sari');
    a.tell({ t: 'leave' });
    expect(b.room.state.phase).toBe('summary');
    b.tell({ t: 'leave' });
    expect(m.size).toBe(0);
  });

  it('room kosong dan room yang lama menganggur dihapus', () => {
    const [a] = lobby('Andi');
    lobby('Sari');
    m.disconnect(a);
    now += LIMITS.emptyRoomMs + 1;
    m.sweep();
    expect(m.size).toBe(1);
    now += LIMITS.idleRoomMs;
    m.sweep();
    expect(m.size).toBe(0);
  });
});

describe('paket buatan sendiri', () => {
  const pack = {
    id: 'custom-x',
    name: 'Geng Kos',
    description: '',
    cards: [{ id: 'custom-x-1', kind: 'truth', level: 'santai', text: 'Siapa paling jarang cuci piring?' }],
  };

  it('host bisa memakai paketnya di room; pemain lain melihat kartunya saat terbuka', () => {
    const [a, b] = lobby('Andi', 'Sari');
    a.tell({ t: 'pack', pack });
    a.act({ type: 'TOGGLE_PACK', pack: 'custom-x' });
    a.act({ type: 'TOGGLE_PACK', pack: 'klasik' });
    expect(b.room.packs).toEqual([{ id: 'custom-x', name: 'Geng Kos', truth: 1, dare: 0 }]);
    a.act({ type: 'START' });
    a.act({ type: 'CHOOSE', choice: 'truth' });
    expect(b.room.card?.text).toBe('Siapa paling jarang cuci piring?');
  });

  it('menolak paket yang menimpa paket bawaan, terlalu besar, atau bukan dari host', () => {
    const [a, b] = lobby('Andi', 'Sari');
    a.tell({ t: 'pack', pack: { ...pack, id: 'klasik' } });
    expect(a.error).toMatch('tidak bisa dipakai');
    a.tell({ t: 'pack', pack: { ...pack, cards: Array.from({ length: 201 }, (_, i) => ({ ...pack.cards[0], id: `custom-x-${i}` })) } });
    expect(a.error).toMatch('Maksimal');
    b.tell({ t: 'pack', pack });
    a.act({ type: 'TOGGLE_PACK', pack: 'custom-x' });
    expect(a.room.state.packs).toEqual(['klasik']);
  });
});

describe('input berbahaya', () => {
  it('parseAction menolak bentuk yang salah dan aksi internal', () => {
    for (const bad of [
      null, 'START', [], {}, { type: 'ADD_PLAYER', name: 'X' }, { type: 'RENAME_PLAYER', id: 'p1', name: 'X' },
      { type: 'CHOOSE', choice: 'x' }, { type: 'SET_LEVEL', level: '__proto__' }, { type: 'MOVE_PLAYER', id: 'p1', to: NaN },
      { type: 'SET_RULES', rules: { rounds: 1e9 } }, { type: 'SET_RULES', rules: { skipsAllowed: 'x' } }, { type: 'SET_RULES' },
    ]) {
      expect(parseAction(bad), JSON.stringify(bad)).toBeNull();
    }
    expect(parseAction({ type: 'SET_RULES', rules: { rounds: null, jahat: 1 } })).toEqual({ type: 'SET_RULES', rules: { rounds: null } });
  });

  it('nama properti bawaan objek tidak dianggap paket', () => {
    const [a] = lobby('Andi', 'Sari');
    for (const id of ['constructor', '__proto__', 'toString']) a.act({ type: 'TOGGLE_PACK', pack: id });
    expect(a.room.state.packs).toEqual(['klasik']);
    a.act({ type: 'START' });
    expect(a.room.state.phase).toBe('turn');
  });

  it('pesan acak tidak melempar error, termasuk dari yang belum masuk room', () => {
    const [a] = lobby('Andi');
    for (const c of [a, new Client(m)]) {
      for (const msg of [null, 1, 'x', [], {}, { t: 'x' }, { t: 'action' }, { t: 'pack' }, { t: 'join' }, { t: 'rejoin', code: {}, token: [] }]) {
        expect(() => c.tell(msg)).not.toThrow();
      }
    }
  });
});
