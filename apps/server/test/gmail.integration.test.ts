import { expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { Auth } from '../src/auth.js';
import { Store } from '../src/store.js';
import { Gmail } from '../src/gmail.js';
import type { Account } from '../src/types.js';

it.skipIf(process.env.ULTRAHUMAN_E2E !== '1')(
  'reads a real Gmail profile, label list and metadata batch',
  async () => {
    const dir =
      process.env.ULTRAHUMAN_DATA_DIR ?? join(homedir(), '.ultrahuman');
    // A separate read-only connection never resets the running worker's inflight jobs.
    const { default: Database } = await import('better-sqlite3');
    const db = new Database(join(dir, 'mail.sqlite'), { readonly: true });
    const temp = mkdtempSync(join(tmpdir(), 'uh-live-')),
      store = new Store(':memory:');
    try {
      const row = db
        .prepare('SELECT json FROM accounts WHERE (? IS NULL OR id=?) LIMIT 1')
        .get(
          process.env.ULTRAHUMAN_ACCOUNT ?? null,
          process.env.ULTRAHUMAN_ACCOUNT ?? null,
        ) as { json: string } | undefined;
      expect(row, 'Connect a test account before running E2E').toBeDefined();
      const a = JSON.parse(row!.json) as Account,
        auth = new Auth(dir, '', store);
      const p = new Gmail(a, (force) => auth.token(a.id, force), temp);
      expect(await p.profile()).toMatch(/^\d+$/);
      expect((await p.labels()).some((l) => l.id === 'INBOX')).toBe(true);
      const page = await p.list(),
        ids = page.ids.slice(0, 2);
      expect((await p.threads(ids)).size).toBe(ids.length);
    } finally {
      db.close();
      store.db.close();
      rmSync(temp, { recursive: true, force: true });
    }
  },
  60000,
);
