import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type {
  Account,
  AccountPreferences,
  ArchivePolicy,
  AutoLabelDefinition,
  Label,
  ServerEvent,
  SignatureSettings,
  SplitInbox,
  SplitRule,
} from '@ultrahuman/core';
import type { Store } from './store.js';
import type { Engine } from './engine.js';
import type { Auth } from './auth.js';
import { Fault } from './types.js';
import { mergePreferences } from './preferences.js';
import * as schema from './validation.js';

type Route = { Params: { account: string; email: string; id: string } };
const ids = z.array(z.string().min(1).max(2048)).max(10000);
const emptyPolicy: ArchivePolicy = {
  digest: false,
  enabled: {},
  actions: {},
  labels: [],
  always: [],
  never: [],
};
const signature = z.strictObject({
  html: z.string().max(65536),
  includeOnReplies: z.boolean(),
  includeSentVia: z.boolean(),
});
const date = z.iso.date();
const vacation = z
  .strictObject({
    enabled: z.boolean(),
    firstDay: date.nullable(),
    lastDay: date.nullable(),
    subject: z.string().max(2048),
    messageText: z.string().max(65536),
    contactsOnly: z.boolean(),
    domainOnly: z.boolean(),
  })
  .refine((v) => !v.lastDay || !v.firstDay || v.lastDay >= v.firstDay);
const templates: {
  id: string;
  name: string;
  description: string;
  rule: SplitRule;
  color: string;
}[] = [
  {
    id: 'vip',
    name: 'VIP',
    description: 'Selected contacts',
    rule: { kind: 'from', addresses: [], domains: [] },
    color: '#baa1d4',
  },
  {
    id: 'team',
    name: 'Team',
    description: 'Selected team domains',
    rule: { kind: 'from', addresses: [], domains: [] },
    color: '#9ebcd5',
  },
  {
    id: 'news',
    name: 'News',
    description: 'News and updates',
    rule: { kind: 'label', labelIds: ['CATEGORY_UPDATES'] },
    color: '#acc9b7',
  },
  {
    id: 'docs',
    name: 'Documents',
    description: 'Google Docs updates',
    rule: {
      kind: 'from',
      addresses: ['comments-noreply@docs.google.com'],
      domains: [],
    },
    color: '#c5aed3',
  },
  {
    id: 'github',
    name: 'GitHub Mentions',
    description: 'GitHub mentions',
    rule: { kind: 'query', query: 'to:mention@noreply.github.com' },
    color: '#98c6cf',
  },
  {
    id: 'linear',
    name: 'Linear Notifications',
    description: 'Linear updates',
    rule: {
      kind: 'from',
      addresses: ['notifications@mail.linear.app', 'notifications@linear.app'],
      domains: [],
    },
    color: '#cbbadf',
  },
];
function reorder(order: string[], existing: string[]) {
  if (
    order.length !== existing.length ||
    new Set(order).size !== order.length ||
    existing.some((id) => !order.includes(id))
  )
    throw new Fault(409, 'Order must include each current ID once');
}
export function registerSettings(
  app: FastifyInstance,
  s: Store,
  engine: Engine,
  auth: Auth,
  emit: (event: ServerEvent) => void,
) {
  const account = (a: string) => s.get<Account>('accounts', '', a)!;
  const revision = (a: string, key = 'settings') =>
    s.get<number>('kv', a, 'revision:' + key) ?? 0;
  const bump = (a: string, key = 'settings') => {
    const next = revision(a, key) + 1;
    s.put('kv', a, 'revision:' + key, next);
    return next;
  };
  const prefs = (a: string) => {
    const saved = mergePreferences(
      s.get<AccountPreferences>('kv', a, 'settings') ?? {},
      {},
    );
    const archive = s.get<ArchivePolicy>('kv', a, 'autoArchive');
    const rules = s.get<AutoLabelDefinition[]>('kv', a, 'autoLabels');
    if (archive) saved.archive = archive;
    if (rules)
      saved.autoLabels = rules.map(({ name, definition, conditions }) => ({
        name,
        definition,
        conditions,
      }));
    const color = account(a).color;
    if (color) saved.color = color;
    return saved;
  };
  const changed = (a: string, collection: string) =>
    emit({
      type: 'settings.changed',
      accountId: a,
      collection,
      revision: bump(a),
    });
  const catalog = (
    a: string,
    collection: 'splits' | 'snippets' | 'auto-labels',
  ) =>
    emit({
      type: 'catalog.changed',
      accountId: a,
      collection,
      revision: bump(a, 'catalog'),
    });
  const getSettings = (a: string) => ({
    revision: revision(a),
    settings: prefs(a),
  });
  const saveSettings = (
    a: string,
    patch: AccountPreferences,
    expected?: number,
  ) => {
    if (expected !== undefined && expected !== revision(a))
      throw new Fault(409, 'Settings revision changed', {
        revision: revision(a),
      });
    const previous = prefs(a);
    const next = mergePreferences(previous, patch);
    if (
      patch.autoLabels &&
      JSON.stringify(patch.autoLabels) !== JSON.stringify(previous.autoLabels)
    )
      throw new Fault(
        400,
        'Update provider-backed definitions through auto-labels',
      );

    if (
      patch.defaultAlias &&
      ![account(a).email, ...account(a).aliases.map((v) => v.email)].some(
        (e) => e.toLowerCase() === patch.defaultAlias!.toLowerCase(),
      )
    )
      throw new Fault(400, 'Unknown default alias');
    s.db.transaction(() => {
      if (patch.archive) {
        s.put('kv', a, 'autoArchive', patch.archive);
        bump(a, 'archive');
      }
      if (patch.color)
        s.put('accounts', '', a, { ...account(a), color: patch.color });
      s.put('kv', a, 'settings', next);
      changed(a, 'settings');
    })();
    if (patch.color) emit({ type: 'accounts.changed', accountId: a });
    return getSettings(a);
  };
  app.get<Route>('/api/:account/settings', async (req) =>
    getSettings(req.params.account),
  );
  app.patch<Route>('/api/:account/settings', async (req) => {
    const q = z
      .object({
        expectedRevision: z.number().int().nonnegative(),
        changes: schema.preferences,
      })
      .parse(req.body);
    return saveSettings(req.params.account, q.changes, q.expectedRevision);
  });
  app.post<Route>(
    '/api/:account/settings',
    async (req) =>
      saveSettings(req.params.account, schema.preferences.parse(req.body))
        .settings,
  );
  app.put('/api/accounts/order', async (req) => {
    const { accountIds } = z.object({ accountIds: ids }).parse(req.body);
    reorder(
      accountIds,
      s.all<Account>('accounts', '').map((a) => a.id),
    );
    const ordered = s.db.transaction(() =>
      accountIds.map((id, position) => {
        const value = { ...account(id), position };
        s.put('accounts', '', id, value);
        return value;
      }),
    )();
    emit({ type: 'accounts.changed' });
    return ordered;
  });
  app.patch<Route>('/api/accounts/:account', async (req) => {
    const a = req.params.account,
      patch = z
        .strictObject({
          color: schema.color.optional(),
          displayName: z.string().trim().min(1).max(1024).optional(),
        })
        .parse(req.body);
    const value = { ...account(a), ...patch };
    s.put('accounts', '', a, value);
    if (patch.color) changed(a, 'settings');
    emit({ type: 'accounts.changed', accountId: a });
    return value;
  });
  app.delete<Route>('/api/accounts/:account', async (req, res) => {
    const a = req.params.account,
      query = z
        .object({ force: z.enum(['0', '1']).optional() })
        .parse(req.query);
    await engine.disconnect(a, query.force === '1', () => auth.removeToken(a));
    return res.code(204).send();
  });
  const aliases = async (a: string) =>
    engine.providerTask(a, async (p) => {
      if (!p.aliases) throw new Fault(503, 'Provider aliases unavailable');
      const items = await p.aliases();
      s.put('accounts', '', a, { ...account(a), aliases: items });
      return items;
    });
  app.get<Route>('/api/:account/aliases', async (req) =>
    aliases(req.params.account),
  );
  app.patch<Route>('/api/:account/aliases/:email', async (req) => {
    const { account: a, email } = req.params;
    const patch = z
      .strictObject({
        isDefault: z.literal(true).optional(),
        name: z.string().max(1024).optional(),
        replyTo: z.union([z.email(), z.literal('')]).optional(),
      })
      .parse(req.body);
    const result = await engine.providerTask(a, async (p) => {
      if (!p.patchAlias) throw new Fault(503, 'Alias updates unavailable');
      return p.patchAlias(email, patch);
    });
    await aliases(a);
    emit({ type: 'accounts.changed', accountId: a });
    return result;
  });
  const signatureKey = (a: string, email: string) => {
    if (
      ![account(a).email, ...account(a).aliases.map((v) => v.email)].some(
        (e) => e.toLowerCase() === email.toLowerCase(),
      )
    )
      throw new Fault(404, 'Unknown alias');
    return 'signature:' + email.toLowerCase();
  };
  app.get<Route>('/api/:account/signatures/:email', async (req) => {
    const { account: a, email } = req.params;
    return (
      s.get<SignatureSettings>('kv', a, signatureKey(a, email)) ?? {
        html:
          email.toLowerCase() === account(a).email.toLowerCase()
            ? (account(a).signatureHtml ?? '')
            : '',
        includeOnReplies: true,
        includeSentVia: false,
      }
    );
  });
  app.put<Route>('/api/:account/signatures/:email', async (req) => {
    const { account: a, email } = req.params,
      value = signature.parse(req.body);
    s.put('kv', a, signatureKey(a, email), value);
    if (email.toLowerCase() === account(a).email.toLowerCase()) {
      s.put('accounts', '', a, { ...account(a), signatureHtml: value.html });
      emit({ type: 'accounts.changed', accountId: a });
    }
    changed(a, 'signatures');
    return value;
  });
  app.get<Route>('/api/:account/out-of-office', async (req) =>
    engine.providerTask(req.params.account, async (p) => {
      if (!p.vacation) throw new Fault(503, 'Vacation settings unavailable');
      return p.vacation();
    }),
  );
  app.put<Route>('/api/:account/out-of-office', async (req) => {
    const value = vacation.parse(req.body),
      a = req.params.account;
    const result = await engine.providerTask(a, async (p) => {
      if (!p.vacation) throw new Fault(503, 'Vacation settings unavailable');
      return p.vacation(value);
    });
    changed(a, 'out-of-office');
    return result;
  });
  const reproject = (a: string) => {
    const threads = s.db
      .prepare('SELECT id FROM threads WHERE account=?')
      .pluck()
      .all(a) as string[];
    for (const id of threads) s.project(a, id);
  };
  const splits = (a: string) =>
    s.all<SplitInbox>('splits', a).sort((x, y) => x.position - y.position);
  const updateSplits = (a: string, fn: () => void) => {
    s.db.transaction(() => {
      fn();
      reproject(a);
    })();
    catalog(a, 'splits');
    emit({ type: 'threads.changed', accountId: a, threadIds: [] });
  };
  app.post<Route>('/api/:account/splits', async (req) => {
    const a = req.params.account,
      split = schema.split.parse(req.body);
    if (split.accountId !== a) throw new Fault(400, 'Account mismatch');
    updateSplits(a, () => s.put('splits', a, split.id, split));
    return split;
  });
  app.patch<Route>('/api/:account/splits/:id', async (req) => {
    const { account: a, id } = req.params,
      old = s.get<SplitInbox>('splits', a, id);
    if (!old) throw new Fault(404, 'Split not found');
    const next = {
      ...old,
      ...z
        .strictObject({
          enabled: z.boolean().optional(),
          alsoShowInImportantOther: z.boolean().optional(),
        })
        .parse(req.body),
    };
    updateSplits(a, () => s.put('splits', a, id, next));
    return next;
  });
  app.delete<Route>('/api/:account/splits/:id', async (req, res) => {
    updateSplits(req.params.account, () =>
      s.del('splits', req.params.account, req.params.id),
    );
    return res.code(204).send();
  });
  app.put<Route>('/api/:account/splits/order', async (req) => {
    const a = req.params.account,
      order = z.object({ ids }).parse(req.body).ids,
      current = splits(a);
    reorder(
      order,
      current.map((x) => x.id),
    );
    s.db.transaction(() => {
      for (const x of current)
        s.put('splits', a, x.id, { ...x, position: order.indexOf(x.id) });
    })();
    catalog(a, 'splits');
    return splits(a);
  });
  app.get<Route>('/api/:account/split-templates', async (req) => {
    const a = req.params.account;
    return {
      templates: templates.map(({ color, ...t }) => ({
        ...t,
        preview: {
          color,
          threads:
            t.rule.kind === 'query'
              ? s.page(a, `search:${t.rule.query}`, undefined, 3).threads
              : t.rule.kind === 'label'
                ? s.page(a, `label:${t.rule.labelIds[0]}`, undefined, 3).threads
                : [],
        },
      })),
      categories: ['Personal'],
      roles: [],
    };
  });
  const sharedOwner = (id: string) =>
    s.get<string>('kv', '', 'snippetOwner:' + id);
  app.post<Route>('/api/:account/snippets', async (req) => {
    const a = req.params.account,
      v = schema.snippet.parse(req.body);
    if (v.accountId !== undefined && v.accountId !== a)
      throw new Fault(400, 'Account mismatch');
    if (!v.accountId && s.get('snippets', '', v.id) && sharedOwner(v.id) !== a)
      throw new Fault(403, 'Shared snippet owner required');
    s.db.transaction(() => {
      s.put('snippets', v.accountId ?? '', v.id, v);
      if (!v.accountId) s.put('kv', '', 'snippetOwner:' + v.id, a);
    })();
    for (const target of v.accountId
      ? [a]
      : s.all<Account>('accounts', '').map((x) => x.id))
      catalog(target, 'snippets');
    return v;
  });
  app.delete<Route>('/api/:account/snippets/:id', async (req, res) => {
    const { account: a, id } = req.params;
    if (s.get('snippets', a, id)) {
      s.del('snippets', a, id);
      catalog(a, 'snippets');
    } else if (s.get('snippets', '', id)) {
      if (sharedOwner(id) !== a)
        throw new Fault(403, 'Shared snippet owner required');
      s.del('snippets', '', id);
      s.del('kv', '', 'snippetOwner:' + id);
      for (const target of s.all<Account>('accounts', ''))
        catalog(target.id, 'snippets');
    }
    return res.code(204).send();
  });
  const archive = (a: string) => ({
    revision: revision(a, 'archive'),
    policy: s.get<ArchivePolicy>('kv', a, 'autoArchive') ?? emptyPolicy,
  });
  app.get<Route>('/api/:account/auto-archive', async (req) =>
    archive(req.params.account),
  );
  app.put<Route>('/api/:account/auto-archive', async (req) => {
    const a = req.params.account,
      q = z
        .object({
          expectedRevision: z.number().int(),
          policy: schema.archivePolicy,
        })
        .parse(req.body);
    s.db.transaction(() => {
      if (q.expectedRevision !== revision(a, 'archive'))
        throw new Fault(409, 'Auto archive revision changed');
      s.put('kv', a, 'autoArchive', q.policy);
      bump(a, 'archive');
      changed(a, 'auto-archive');
    })();
    return archive(a);
  });
  const definitions = (a: string) =>
    s.get<AutoLabelDefinition[]>('kv', a, 'autoLabels') ?? [];
  app.get<Route>('/api/:account/auto-labels', async (req) =>
    definitions(req.params.account),
  );
  const saveAuto = async (
    a: string,
    id: string | undefined,
    patch: Partial<z.infer<typeof schema.autoLabel>>,
  ) =>
    engine.providerTask(a, async (p) => {
      const all = definitions(a),
        old = all.find((d) => d.id === id);
      if (id && !old) throw new Fault(404, 'Auto label not found');
      const {
        id: _id,
        providerLabelId: _provider,
        ...previous
      } = old ?? ({} as Partial<AutoLabelDefinition>);
      const next = schema.autoLabel.parse({ ...previous, ...patch });
      if (
        all.some(
          (d) =>
            d.id !== id && d.name.toLowerCase() === next.name.toLowerCase(),
        )
      )
        throw new Fault(409, 'Duplicate auto label');
      let label: Label | undefined;
      if (!old)
        label = (
          await p.replay(
            { type: 'createLabel', accountId: a, name: next.name },
            {
              key: randomUUID(),
              retry: false,
              attachment: async () => {
                throw new Fault(400, 'Attachment unavailable');
              },
            },
          )
        ).label;
      else if (old.name !== next.name) {
        if (!p.renameLabel) throw new Fault(503, 'Label rename unavailable');
        label = await p.renameLabel(old.providerLabelId, next.name);
      }
      const providerLabelId = label?.id ?? old?.providerLabelId;
      if (!providerLabelId)
        throw new Fault(503, 'Provider did not confirm label');
      const value: AutoLabelDefinition = {
        ...next,
        id: id ?? randomUUID(),
        providerLabelId,
        enabled: next.enabled ?? true,
        alwaysMoveToOther: next.alwaysMoveToOther ?? false,
      };
      if (label) s.put('labels', a, label.id, label);
      s.put('kv', a, 'autoLabels', [...all.filter((d) => d.id !== id), value]);
      catalog(a, 'auto-labels');
      changed(a, 'auto-labels');
      emit({ type: 'labels.changed', accountId: a });
      return value;
    });
  app.post<Route>('/api/:account/auto-labels', async (req) =>
    saveAuto(req.params.account, undefined, schema.autoLabel.parse(req.body)),
  );
  app.patch<Route>('/api/:account/auto-labels/:id', async (req) =>
    saveAuto(
      req.params.account,
      req.params.id,
      schema.autoLabel
        .omit({ conditions: true, definition: true })
        .partial()
        .extend({
          conditions: schema.conditions.optional(),
          definition: z.string().max(8192).optional(),
        })
        .parse(req.body),
    ),
  );
  app.delete<Route>('/api/:account/auto-labels/:id', async (req, res) => {
    const { account: a, id } = req.params;
    await engine.providerTask(a, async () => {
      s.put(
        'kv',
        a,
        'autoLabels',
        definitions(a).filter((x) => x.id !== id),
      );
      catalog(a, 'auto-labels');
      changed(a, 'auto-labels');
      emit({ type: 'labels.changed', accountId: a });
    });
    return res.code(204).send();
  });
  app.get<Route>('/api/:account/bulk-actions', async (req) =>
    engine.bulkHistory(req.params.account),
  );
  app.get<Route>('/api/:account/achievements', async (req) => {
    const a = req.params.account;
    const days = s.get<string[]>('kv', a, 'inboxZeroDays') ?? [];
    const daysAgo = (day: string) =>
      Math.floor(Date.now() / 86400000) -
      Math.floor(Date.parse(day) / 86400000);
    let streak = 0;
    let expected = days.length ? daysAgo([...days].sort().at(-1)!) : 0;
    if (expected === 0 || expected === 1)
      for (const day of [...days].sort().reverse()) {
        if (daysAgo(day) !== expected) break;
        streak++;
        expected++;
      }
    return {
      inboxZero: days.length,
      streak,
      markedDone: s.get<number>('kv', a, 'markedDone') ?? 0,
      sentMessages: s.db
        .prepare(
          "SELECT count(*) FROM messages WHERE account=? AND json_extract(json,'$.isSent')",
        )
        .pluck()
        .get(a),
    };
  });
  app.get<Route>('/api/:account/export', async (req, res) => {
    const a = req.params.account;
    async function* records() {
      yield JSON.stringify({ type: 'account', value: account(a) }) + '\n';
      // Keyset scans release the SQLite cursor before yielding to the network.
      for (const table of [
        'labels',
        'threads',
        'messages',
        'drafts',
        'contacts',
        'snippets',
        'splits',
        'thread_meta',
      ] as const) {
        let after = '';
        for (;;) {
          const rows = s.db
            .prepare(
              'SELECT id,json FROM ' +
                table +
                ' WHERE account=? AND id>? ORDER BY id LIMIT 32',
            )
            .all(a, after) as { id: string; json: string }[];
          if (!rows.length) break;
          for (const row of rows) {
            after = row.id;
            yield (
              JSON.stringify({ type: table, value: JSON.parse(row.json) }) +
              '\n'
            );
          }
        }
      }
      yield JSON.stringify({ type: 'settings', value: getSettings(a) }) + '\n';
    }
    return res
      .header('Content-Disposition', 'attachment; filename="mailbox.ndjson"')
      .type('application/x-ndjson')
      .send(Readable.from(records()));
  });
}
