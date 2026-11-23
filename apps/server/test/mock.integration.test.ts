import { it, expect, vi } from 'vitest';
import { createGmailMock } from '@ultrahuman/gmail-mock';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { service } from '../src/app.js';
import type { Account, Draft, ListPage, Thread } from '../src/types.js';

it('connects through OAuth and syncs, modifies and sends against the Gmail HTTP emulator', async () => {
  const mock = await createGmailMock({
    seed: 42,
    threads: 12,
    now: Date.UTC(2026, 4, 1),
    port: 0,
  }).listen();
  vi.stubEnv('GOOGLE_API_ORIGIN_OVERRIDE', mock.baseUrl);
  vi.stubEnv('GOOGLE_CLIENT_ID', 'mock');
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'mock');
  const dir = mkdtempSync(join(tmpdir(), 'uh-mock-')),
    svc = service(dir, 7777);
  try {
    const start = await svc.app.inject({
      method: 'POST',
      url: '/api/accounts/google/start',
    });
    const auth = new URL(start.json().url);
    expect(auth.origin).toBe(mock.baseUrl);
    const callback = await svc.app.inject(
      '/oauth2/callback?code=demo-code&state=' + auth.searchParams.get('state'),
    );
    expect(callback.statusCode).toBe(200);
    const [account] = (await svc.app.inject('/api/accounts')).json<Account[]>();
    const a = account!.id;
    while (await svc.engine.syncPage(a)) {}
    const inbox = (
      await svc.app.inject('/api/' + a + '/lists/inbox')
    ).json<ListPage>();
    expect(inbox.threads.length).toBeGreaterThan(0);
    const tid = inbox.threads[0]!.id;
    const detail = (
      await svc.app.inject('/api/' + a + '/threads/' + tid)
    ).json<Thread>();
    expect(detail.messages?.some((m) => m.bodyText || m.bodyHtml)).toBe(true);
    const from = detail.messages![0]!.from.email;
    const profileThreads = await svc.app.inject(
      '/api/' + a + '/contacts/' + encodeURIComponent(from) + '/threads',
    );
    expect(profileThreads.json().totalEstimate).toBeGreaterThan(0);
    const archive = svc.engine.enqueue({
      type: 'modifyLabels',
      accountId: a,
      threadIds: [tid],
      add: [],
      remove: ['INBOX'],
    });
    await svc.engine.replayOne(a);
    expect(svc.engine.getJob(archive.id).status).toBe('done');
    await svc.engine.syncPage(a);
    expect(svc.store.page(a, 'inbox').threads.some((t) => t.id === tid)).toBe(
      false,
    );
    await svc.engine.importContacts(a);
    expect(svc.store.contacts(a, '').length).toBeGreaterThan(0);
    const draft: Draft = {
      id: 'demo',
      accountId: a,
      kind: 'new',
      from: { email: account!.email },
      to: [{ email: 'person@example.org' }],
      cc: [],
      bcc: [],
      subject: 'Demo round trip',
      bodyHtml: '<b>hello mock</b>',
      attachments: [],
      updatedAt: Date.now(),
    };
    const save = svc.engine.enqueue({ type: 'saveDraft', accountId: a, draft });
    await svc.engine.replayOne(a);
    expect(svc.engine.getJob(save.id)).toMatchObject({ status: 'done' });
    expect(
      svc.store.get<Draft>('drafts', a, draft.id)?.providerDraftId,
    ).toBeTruthy();
    const send = svc.engine.enqueue({
      type: 'sendDraft',
      accountId: a,
      draftId: draft.id,
    });
    await svc.engine.replayOne(a);
    expect(svc.engine.getJob(send.id)).toMatchObject({ status: 'done' });
    await svc.engine.syncPage(a);
    expect(
      svc.store
        .page(a, 'sent')
        .threads.some((t) => t.subject === draft.subject),
    ).toBe(true);
  } finally {
    await svc.app.close();
    await mock.close();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
