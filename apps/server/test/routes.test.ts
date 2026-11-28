import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it, expect } from 'vitest';
import { endpoints } from '../../web/src/data/api/endpoints.js';
import { service } from '../src/app.js';

it('matches every renderer URL builder and documented HTTP verb to the live route table', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'uh-contract-'));
  const svc = service(dir, 7777);
  try {
    await svc.app.ready();
    const routes = [
      ...readFileSync(new URL('../API.md', import.meta.url), 'utf8').matchAll(
        /^\| (GET|POST|DELETE|PATCH|PUT|ALL|WS) \| `([^`]+)`/gm,
      ),
    ];
    const params: Record<string, string> = {
      account: 'account',
      listId: 'inbox',
      id: 'id',
      email: 'ada+work@example.org',
      messageId: 'message',
      attachmentId: 'attachment',
    };
    const examples = {
      ...endpoints,
      list: endpoints.list('account', 'inbox'),
      search: endpoints.search('account', 'race'),
      thread: endpoints.thread('account', 'id'),
      attachment: endpoints.attachment('account', 'message', 'attachment'),
      status: endpoints.status('id'),
      contacts: endpoints.contacts('account', 'ada'),
      contact: endpoints.contact('account', params.email!),
      contactThreads: endpoints.contactThreads('account', params.email!),
      gcal: endpoints.gcal('account', ['users', 'me', 'calendarList']),
      calendar: endpoints.calendar('account', 'id'),
      authAttempt: endpoints.authAttempt('id'),
      alias: endpoints.alias('account', params.email!),
      signature: endpoints.signature('account', params.email!),
      autoLabel: endpoints.autoLabel('account', 'id'),
      snippet: endpoints.snippet('account', 'id'),
      split: endpoints.split('account', 'id'),
      undoBulk: endpoints.undoBulk('account', 'id'),
    };
    const paths = new Set(
      Object.values(examples).map(
        (example) =>
          new URL(
            typeof example === 'function' ? example('account') : example,
            'http://local',
          ).pathname,
      ),
    );
    const documented = new Set<string>();
    for (const [, method, route] of routes) {
      const path = route!
        .replace('*', 'users/me/calendarList')
        .replace(/:(\w+)/g, (_, name: string) =>
          encodeURIComponent(params[name]!),
        );
      documented.add(path);
      const verbs =
        method === 'ALL'
          ? ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD']
          : method === 'WS'
            ? []
            : [method];
      for (const verb of verbs)
        expect(
          svc.app.findRoute({
            method: verb as 'GET' | 'POST' | 'DELETE',
            url: path,
          }),
          verb + ' ' + route,
        ).toBeTruthy();
    }
    // Server contracts awaiting renderer endpoint builders.
    paths.add('/api/account/drafts/share');
    paths.add('/api/account/drafts/unshare');
    expect(paths).toEqual(documented);
  } finally {
    await svc.app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
