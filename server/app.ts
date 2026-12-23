import { createServer, type IncomingMessage } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_MESSAGE_BYTES } from '../src/online/protocol';
import { RoomManager, type Conn } from './rooms';

export interface ServerOptions {
  host: string;
  port: number;
  /** Asal (origin) situs yang boleh tersambung. */
  origins: string[];
  /** true kalau server ada di belakang reverse proxy yang mengisi X-Real-IP atau X-Forwarded-For. */
  trustProxy: boolean;
}

/** Longgar untuk satu kelas/kampus yang berbagi satu IP, tapi tetap membatasi penyalahgunaan. */
const MAX_CONNS_PER_IP = 100;
const MAX_TRIES_PER_MINUTE = 30;
const BURST = 30;
const REFILL_PER_SECOND = 10;
const HEARTBEAT_MS = 30_000;
const SWEEP_MS = 5_000;

export function clientIp(req: Pick<IncomingMessage, 'headers' | 'socket'>, trustProxy: boolean): string {
  // Entri terakhir X-Forwarded-For ditulis oleh proxy kita; entri sebelumnya bisa dipalsukan klien.
  const forwarded = trustProxy
    ? String(req.headers['x-real-ip'] ?? '') || String(req.headers['x-forwarded-for'] ?? '').split(',').pop()?.trim()
    : '';
  return forwarded || req.socket.remoteAddress || 'unknown';
}

export async function startServer(opts: ServerOptions) {
  const manager = new RoomManager();
  const conns = new Map<string, number>();
  /** Percobaan masuk yang gagal dan pembuatan room, per IP per menit. */
  const tries = new Map<string, number>();
  const alive = new WeakSet<WebSocket>();

  const http = createServer((req, res) => {
    const ok = req.url === '/healthz';
    res.writeHead(ok ? 200 : 404, { 'content-type': 'text/plain' }).end(ok ? 'ok' : 'not found');
  });

  const wss = new WebSocketServer({
    server: http,
    maxPayload: MAX_MESSAGE_BYTES,
    verifyClient: ({ origin, req }: { origin: string; req: IncomingMessage }) =>
      opts.origins.includes(origin) && (conns.get(clientIp(req, opts.trustProxy)) ?? 0) < MAX_CONNS_PER_IP,
  });

  wss.on('connection', (ws, req) => {
    const ip = clientIp(req, opts.trustProxy);
    conns.set(ip, (conns.get(ip) ?? 0) + 1);
    alive.add(ws);

    const conn: Conn = {
      send: (msg) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(msg)),
      close: (code, reason) => ws.close(code, reason),
    };
    let tokens = BURST;
    let refilled = Date.now();

    ws.on('pong', () => alive.add(ws));
    ws.on('error', () => ws.terminate());
    ws.on('message', (data) => {
      const now = Date.now();
      tokens = Math.min(BURST, tokens + ((now - refilled) / 1000) * REFILL_PER_SECOND);
      refilled = now;
      if (--tokens < 0) return ws.close(1008, 'Terlalu banyak pesan');

      let msg: unknown;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return ws.close(1003, 'Pesan bukan JSON');
      }
      const type = (msg as { t?: unknown } | null)?.t;
      const entering = type === 'create' || type === 'join' || type === 'rejoin';
      if (entering && (tries.get(ip) ?? 0) >= MAX_TRIES_PER_MINUTE) {
        return conn.send({ t: 'error', code: 'rejected', message: 'Terlalu banyak percobaan. Tunggu satu menit.' });
      }
      try {
        const ok = manager.handle(conn, msg);
        if (!ok || type === 'create') tries.set(ip, (tries.get(ip) ?? 0) + 1);
      } catch (err) {
        // Satu pesan bermasalah tidak boleh mematikan room lain.
        console.error('Gagal memproses pesan:', err);
      }
    });
    ws.on('close', () => {
      const left = (conns.get(ip) ?? 1) - 1;
      if (left > 0) conns.set(ip, left);
      else conns.delete(ip);
      manager.disconnect(conn);
    });
  });

  const timers = [
    setInterval(() => manager.sweep(), SWEEP_MS),
    setInterval(() => tries.clear(), 60_000),
    // HP yang tiba-tiba kehilangan sinyal tidak mengirim "close"; ping mendeteksinya.
    setInterval(() => {
      for (const ws of wss.clients) {
        if (!alive.has(ws)) ws.terminate();
        else {
          alive.delete(ws);
          ws.ping();
        }
      }
    }, HEARTBEAT_MS),
  ];

  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(opts.port, opts.host, resolve);
  });
  const address = http.address();

  return {
    port: typeof address === 'object' && address ? address.port : opts.port,
    async close() {
      timers.forEach(clearInterval);
      for (const ws of wss.clients) ws.close(1012, 'Server dimulai ulang');
      setTimeout(() => wss.clients.forEach((ws) => ws.terminate()), 1000).unref();
      await new Promise((resolve) => http.close(resolve));
    },
  };
}
