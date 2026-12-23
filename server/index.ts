import { startServer } from './app';

const env = process.env;
const origins = (env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://localhost:4173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

const server = await startServer({
  host: env.HOST ?? '127.0.0.1',
  port: Number(env.PORT ?? 8787),
  origins,
  trustProxy: env.TRUST_PROXY === '1',
});
console.log(`Server room jalan di port ${server.port}. Origin yang diizinkan: ${origins.join(', ')}`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void server.close().then(() => process.exit(0)));
}
