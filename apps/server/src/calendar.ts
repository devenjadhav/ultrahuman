import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { ServerEvent } from '@ultrahuman/core';
import type { Store } from './store.js';
import type { Auth } from './auth.js';
import { Fault } from './types.js';
import { googleEndpoints } from './endpoints.js';

type Route = { Params: { account: string; id: string; '*': string } };
type Entry = {
  id: string;
  summary: string;
  summaryOverride?: string;
  selected?: boolean;
  backgroundColor?: string;
};
export function registerCalendar(
  app: FastifyInstance,
  store: Store,
  auth: Auth,
  emit: (event: ServerEvent) => void,
) {
  const transport = async (
    a: string,
    suffix: string,
    method: string,
    body?: unknown,
    conditional?: Record<string, string>,
  ) => {
    const base = googleEndpoints().calendar;
    const target = new URL(base + '/' + suffix);
    if (
      target.origin !== new URL(base).origin ||
      !target.pathname.startsWith(new URL(base).pathname + '/')
    )
      throw new Fault(400, 'Invalid Calendar path');
    for (let attempt = 0; ; attempt++) {
      const token = await auth.token(a, attempt > 0);
      const response = await fetch(target, {
        method,
        headers: {
          Authorization: 'Bearer ' + token,
          ...conditional,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: 'manual',
        signal: AbortSignal.timeout(60000),
      });
      if (response.status !== 401 || attempt > 0) return response;
      await response.body?.cancel();
    }
  };
  const changed = (a: string) =>
    emit({ type: 'calendar.changed', accountId: a });
  app.route<Route>({
    method: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'],
    url: '/api/:account/gcal/*',
    async handler(req, res) {
      const a = req.params.account;
      const suffix = /^\/api\/[^/]+\/gcal\/([\s\S]*)$/.exec(
        req.raw.url ?? '',
      )?.[1];
      if (suffix === undefined) throw new Fault(400, 'Invalid calendar path');
      const conditional: Record<string, string> = {};
      for (const key of ['if-match', 'if-none-match'])
        if (typeof req.headers[key] === 'string')
          conditional[key] = req.headers[key] as string;
      const upstream = await transport(
        a,
        suffix,
        req.method,
        req.body,
        conditional,
      );
      for (const key of ['etag', 'retry-after'])
        if (upstream.headers.has(key))
          res.header(key, upstream.headers.get(key)!);
      if (
        upstream.ok &&
        !['GET', 'HEAD'].includes(req.method) &&
        suffix.split('?')[0] !== 'freeBusy'
      )
        changed(a);
      if (
        (req.method === 'DELETE' && upstream.ok) ||
        [204, 304].includes(upstream.status) ||
        req.method === 'HEAD'
      ) {
        await upstream.body?.cancel();
        return res
          .code(req.method === 'DELETE' && upstream.ok ? 204 : upstream.status)
          .send();
      }
      return res
        .code(upstream.status)
        .type('application/json')
        .send(await upstream.text());
    },
  });
  const entry = (a: string, c: Entry) => ({
    id: c.id,
    name: c.summaryOverride ?? c.summary,
    show: c.selected ?? true,
    color: c.backgroundColor,
    notifications: {
      enabledDesktop:
        store.get<boolean>('kv', a, 'calendarNotify:' + c.id) ?? true,
    },
  });
  app.get<Route>('/api/:account/calendars', async (req) => {
    const a = req.params.account,
      items: Entry[] = [];
    let pageToken: string | undefined;
    do {
      const response = await transport(
        a,
        'users/me/calendarList' +
          (pageToken ? '?pageToken=' + encodeURIComponent(pageToken) : ''),
        'GET',
      );
      if (!response.ok)
        throw new Fault(response.status, 'Calendar list unavailable');
      const data = (await response.json()) as {
        items?: Entry[];
        nextPageToken?: string;
      };
      items.push(...(data.items ?? []));
      pageToken = data.nextPageToken;
    } while (pageToken);
    return items.map((c) => entry(a, c));
  });
  app.patch<Route>('/api/:account/calendars/:id', async (req) => {
    const { account: a, id } = req.params;
    const patch = z
      .strictObject({
        show: z.boolean().optional(),
        color: z
          .string()
          .regex(/^#[0-9a-f]{6}$/i)
          .optional(),
        notifications: z.object({ enabledDesktop: z.boolean() }).optional(),
      })
      .parse(req.body);
    const remote = patch.show !== undefined || patch.color !== undefined;
    const response = await transport(
      a,
      'users/me/calendarList/' +
        encodeURIComponent(id) +
        '?colorRgbFormat=true',
      remote ? 'PATCH' : 'GET',
      remote
        ? { selected: patch.show, backgroundColor: patch.color }
        : undefined,
    );
    if (!response.ok)
      throw new Fault(response.status, 'Calendar preferences unavailable');
    const saved = (await response.json()) as Entry;
    if (patch.notifications)
      store.put(
        'kv',
        a,
        'calendarNotify:' + saved.id,
        patch.notifications.enabledDesktop,
      );
    changed(a);
    return entry(a, saved);
  });
}
