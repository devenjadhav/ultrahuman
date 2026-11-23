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
    const attemptPath =
      '/api/accounts/google/attempts/' + start.json().attemptId;
    expect((await svc.app.inject(attemptPath)).json().status).toBe('waiting');
    expect(auth.searchParams.get('scope')?.split(' ')).toEqual(
      expect.arrayContaining([
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/gmail.settings.basic',
      ]),
    );
    const callback = await svc.app.inject(
      '/oauth2/callback?code=demo-code&state=' + auth.searchParams.get('state'),
    );
    expect(callback.statusCode).toBe(200);
    const [account] = (await svc.app.inject('/api/accounts')).json<Account[]>();
    const a = account!.id;
    expect((await svc.app.inject(attemptPath)).json()).toMatchObject({
      status: 'connected',
      accountId: a,
    });
    const prefix = '/api/' + a;
    const alias = prefix + '/aliases/' + encodeURIComponent(account!.email);
    expect((await svc.app.inject(prefix + '/aliases')).json()).toMatchObject([
      { email: account!.email },
    ]);
    expect(
      (
        await svc.app.inject({
          method: 'PATCH',
          url: alias,
          payload: { name: 'Demo alias' },
        })
      ).json(),
    ).toMatchObject({ name: 'Demo alias' });
    const vacation = {
      enabled: true,
      firstDay: '2026-05-01',
      lastDay: '2026-05-04',
      subject: 'Away',
      messageText: 'Back on Tuesday',
      contactsOnly: true,
      domainOnly: false,
    };
    expect(
      (
        await svc.app.inject({
          method: 'PUT',
          url: prefix + '/out-of-office',
          payload: vacation,
        })
      ).json(),
    ).toMatchObject(vacation);
    expect(
      (await svc.app.inject(prefix + '/out-of-office')).json(),
    ).toMatchObject(vacation);
    const gcal = prefix + '/gcal';
    expect(
      (await svc.app.inject(gcal + '/users/me/calendarList')).json().items[0],
    ).toMatchObject({ primary: true });
    const calendarId = encodeURIComponent(account!.email);
    const collection = gcal + '/calendars/' + calendarId + '/events';
    const startTime = '2026-06-03T09:30:00.000Z',
      endTime = '2026-06-03T10:00:00.000Z';
    const event = {
      summary: 'Contract review',
      start: { dateTime: startTime },
      end: { dateTime: endTime },
      attendees: [{ email: account!.email }, { email: 'guest@example.org' }],
    };
    const inserted = await svc.app.inject({
      method: 'POST',
      url: collection + '?sendUpdates=all',
      payload: event,
    });
    expect(inserted.statusCode).toBe(200);
    const saved = inserted.json(),
      resource = collection + '/' + saved.id;
    expect(
      (
        await svc.app.inject(
          collection +
            '?' +
            new URLSearchParams({
              iCalUID: saved.iCalUID,
              timeMin: startTime,
              timeMax: endTime,
              singleEvents: 'true',
            }),
        )
      ).json().items,
    ).toEqual([saved]);
    const busy = await svc.app.inject({
      method: 'POST',
      url: gcal + '/freeBusy',
      payload: {
        timeMin: startTime,
        timeMax: endTime,
        items: [{ id: account!.email }, { id: 'unknown@example.org' }],
      },
    });
    expect(busy.json().calendars).toMatchObject({
      [account!.email]: { busy: [{ start: startTime, end: endTime }] },
      'unknown@example.org': { errors: [{ reason: 'notFound' }] },
    });
    expect(
      (
        await svc.app.inject({
          method: 'PATCH',
          url: resource,
          payload: {
            attendeesOmitted: true,
            attendees: [{ email: account!.email, responseStatus: 'accepted' }],
          },
        })
      ).json().attendees,
    ).toEqual([
      { email: account!.email, responseStatus: 'accepted' },
      { email: 'guest@example.org' },
    ]);
    expect((await svc.app.inject(resource)).json().summary).toBe(event.summary);
    const removed = await svc.app.inject({
      method: 'DELETE',
      url: resource + '?sendUpdates=all',
    });
    expect([removed.statusCode, removed.body]).toEqual([204, '']);
    expect((await svc.app.inject(resource)).statusCode).toBe(404);
    expect(
      (
        await svc.app.inject({
          method: 'PATCH',
          url: prefix + '/calendars/' + calendarId,
          payload: {
            show: false,
            color: '#aabbcc',
            notifications: { enabledDesktop: false },
          },
        })
      ).json(),
    ).toMatchObject({
      show: false,
      color: '#aabbcc',
      notifications: { enabledDesktop: false },
    });
    expect((await svc.app.inject(prefix + '/calendars')).json()[0].show).toBe(
      false,
    );
    const master = (
      await svc.app.inject({
        method: 'POST',
        url: collection,
        payload: {
          summary: 'Weekly review',
          start: {
            dateTime: '2026-03-06T14:00:00Z',
            timeZone: 'America/New_York',
          },
          end: {
            dateTime: '2026-03-06T14:30:00Z',
            timeZone: 'America/New_York',
          },
          recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=FR;COUNT=3'],
        },
      })
    ).json();
    const occurrences = (
      await svc.app.inject(
        collection +
          '?' +
          new URLSearchParams({
            timeMin: '2026-03-06T00:00:00Z',
            timeMax: '2026-03-21T00:00:00Z',
            singleEvents: 'true',
            iCalUID: master.iCalUID,
          }),
      )
    ).json().items;
    expect(
      occurrences.map((e: { start: { dateTime: string } }) => e.start.dateTime),
    ).toEqual([
      '2026-03-06T14:00:00.000Z',
      '2026-03-13T13:00:00.000Z',
      '2026-03-20T13:00:00.000Z',
    ]);
    const occurrence = occurrences[1];
    const byOriginal =
      collection +
      '/' +
      master.id +
      '/instances?' +
      new URLSearchParams({ originalStart: occurrence.start.dateTime });
    expect((await svc.app.inject(byOriginal)).json().items[0].id).toBe(
      occurrence.id,
    );
    expect(
      (
        await svc.app.inject({
          method: 'PATCH',
          url: collection + '/' + occurrence.id,
          payload: { summary: 'Agenda changed' },
        })
      ).json().summary,
    ).toBe('Agenda changed');
    expect((await svc.app.inject(byOriginal)).json().items[0].summary).toBe(
      'Agenda changed',
    );
    expect(
      (
        await svc.app.inject({
          method: 'DELETE',
          url: collection + '/' + occurrence.id,
        })
      ).statusCode,
    ).toBe(204);
    expect((await svc.app.inject(byOriginal)).json().items).toEqual([]);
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
