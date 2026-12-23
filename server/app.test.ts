import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { ServerMessage } from '../src/online/protocol';
import { clientIp, startServer } from './app';

const ORIGIN = 'https://contoh.test';
let server: Awaited<ReturnType<typeof startServer>>;

beforeEach(async () => {
  server = await startServer({ host: '127.0.0.1', port: 0, origins: [ORIGIN], trustProxy: false });
});
afterEach(() => server.close());

const open = (origin = ORIGIN) =>
  new Promise<WebSocket>((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${server.port}`, { origin });
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
const until = <T extends ServerMessage['t']>(ws: WebSocket, t: T) =>
  new Promise<Extract<ServerMessage, { t: T }>>((resolve) => {
    const on = (data: WebSocket.RawData) => {
      const msg = JSON.parse(String(data)) as ServerMessage;
      if (msg.t !== t) return;
      ws.off('message', on);
      resolve(msg as Extract<ServerMessage, { t: T }>);
    };
    ws.on('message', on);
  });
const closed = (ws: WebSocket) => new Promise<number>((resolve) => ws.once('close', resolve));

describe('server WebSocket', () => {
  it('dua klien bertemu di satu room', async () => {
    const [a, b] = await Promise.all([open(), open()]);
    const joined = until(a, 'joined');
    a.send(JSON.stringify({ t: 'create', name: 'Andi' }));
    const { code } = await joined;
    const room = until(b, 'room');
    b.send(JSON.stringify({ t: 'join', code, name: 'Sari' }));
    expect((await room).room.state.players.map((p) => p.name)).toEqual(['Andi', 'Sari']);
  });

  it('menolak origin asing', async () => {
    await expect(open('https://situs-lain.test')).rejects.toThrow('401');
  });

  it('memutus klien yang mengirim bukan JSON atau membanjiri pesan, server tetap hidup', async () => {
    const a = await open();
    const codeA = closed(a);
    a.send('{rusak');
    expect(await codeA).toBe(1003);

    const b = await open();
    const codeB = closed(b);
    for (let i = 0; i < 100; i++) b.send('{"t":"ping"}');
    expect(await codeB).toBe(1008);

    expect(await (await fetch(`http://127.0.0.1:${server.port}/healthz`)).text()).toBe('ok');
  });

  it('IP dari header proxy hanya dipercaya kalau diaktifkan', () => {
    const req = (headers: Record<string, string>) => ({ headers, socket: { remoteAddress: '127.0.0.1' } }) as unknown as Parameters<typeof clientIp>[0];
    expect(clientIp(req({ 'x-real-ip': '1.1.1.1' }), true)).toBe('1.1.1.1');
    expect(clientIp(req({ 'x-forwarded-for': '9.9.9.9, 2.2.2.2' }), true)).toBe('2.2.2.2');
    expect(clientIp(req({ 'x-real-ip': '1.1.1.1' }), false)).toBe('127.0.0.1');
  });

  it('membatasi tebakan kode room', async () => {
    const seen: string[] = [];
    for (let round = 0; round < 2; round++) {
      const ws = await open();
      ws.on('message', (d) => seen.push((JSON.parse(String(d)) as { message: string }).message));
      for (let i = 0; i < 20; i++) ws.send(JSON.stringify({ t: 'join', code: 'ZZZZ', name: 'X' }));
      await expect.poll(() => seen.length).toBe((round + 1) * 20);
    }
    expect(seen.filter((x) => x.includes('tidak ditemukan'))).toHaveLength(30);
    expect(seen.at(-1)).toMatch('Terlalu banyak percobaan');
  });
});
