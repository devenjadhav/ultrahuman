import { homedir } from 'node:os';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { service } from './app.js';
process.umask(0o077);
for (const url of ['../.env', '../../../.env']) {
  const path = fileURLToPath(new URL(url, import.meta.url));
  if (existsSync(path)) process.loadEnvFile(path);
}
const port = Number(process.env.ULTRAHUMAN_PORT ?? 7777),
  poll = Number(process.env.ULTRAHUMAN_POLL_MS ?? 30000);
if (
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535 ||
  !Number.isFinite(poll) ||
  poll < 1000
)
  throw Error('Invalid server port or poll interval');
const dir = resolve(
  process.env.ULTRAHUMAN_DATA_DIR ?? join(homedir(), '.ultrahuman'),
);
mkdirSync(dir, { recursive: true, mode: 0o700 });
const { app, engine } = service(dir, port, undefined, poll);
await app.listen({ host: '127.0.0.1', port });
engine.start();
for (const sig of ['SIGINT', 'SIGTERM'])
  process.once(sig, () => {
    void app.close();
  });
