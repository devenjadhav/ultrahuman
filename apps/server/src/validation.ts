import { z } from 'zod';
import type { Modifier, SplitRule } from './types.js';
const id = z.string().min(1).max(2048),
  ids = z.array(id).min(1).max(500),
  time = z.number().int().nonnegative(),
  accountId = id;
// Gmail caps label names at 225 characters.
export const labelName = z.string().min(1).max(225);
const addr = z.object({
    email: z.email(),
    name: z.string().max(1024).optional(),
  }),
  recipients = z.array(addr).max(500);
const attachment = z.object({
  id,
  messageId: id,
  filename: z.string(),
  mimeType: z.string(),
  size: time,
  contentId: z.string().optional(),
  isInline: z.boolean(),
  url: z.string().optional(),
});
export const draft = z.object({
  id,
  accountId,
  threadId: id.optional(),
  inReplyToMessageId: id.optional(),
  kind: z.enum(['new', 'reply', 'replyAll', 'forward']),
  from: addr,
  to: recipients,
  cc: recipients,
  bcc: recipients,
  subject: z.string(),
  bodyHtml: z.string(),
  attachments: z.array(attachment).max(100),
  scheduledSendAt: time.nullish(),
  reminderAt: time.nullish(),
  reminderIfNoReply: z.boolean().optional(),
  abortOnReply: z.boolean().optional(),
  updatedAt: time,
  providerDraftId: id.optional(),
});
const labels = { add: z.array(id).max(500), remove: z.array(id).max(500) };
export const modifier: z.ZodType<Modifier> = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('modifyLabels'),
    cancelReminder: z.boolean().optional(),
    assignSplit: id.nullish(),
    accountId,
    threadIds: ids,
    ...labels,
  }),
  z.object({
    type: z.literal('modifyMessageLabels'),
    accountId,
    messageIds: ids,
    ...labels,
  }),
  ...(['trash', 'untrash', 'deleteForever'] as const).map((type) =>
    z.object({ type: z.literal(type), accountId, threadIds: ids }),
  ),
  z.object({
    type: z.literal('snooze'),
    accountId,
    threadIds: ids,
    until: time.nullable(),
    onlyIfNoReply: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('remind'),
    accountId,
    threadIds: ids,
    at: time.nullable(),
    onlyIfNoReply: z.boolean(),
    archive: z.boolean().optional(),
    automatic: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('sendDraft'),
    accountId,
    draftId: id,
    sendAt: time.nullish(),
    undoUntil: time.optional(),
    abortOnReply: z.boolean().optional(),
  }),
  z.object({ type: z.literal('saveDraft'), accountId, draft }),
  z.object({ type: z.literal('discardDraft'), accountId, draftId: id }),
  z.object({
    type: z.literal('markRead'),
    accountId,
    threadIds: ids,
    read: z.boolean(),
  }),
  z.object({
    type: z.literal('star'),
    accountId,
    threadIds: ids,
    starred: z.boolean(),
  }),
  z.object({
    type: z.literal('createLabel'),
    accountId,
    name: labelName,
    color: z.object({ background: z.string(), text: z.string() }).nullish(),
  }),
  z.object({
    type: z.literal('unsubscribe'),
    accountId,
    threadId: id,
    messageId: id,
  }),
]);
const rule: z.ZodType<SplitRule> = z.lazy(() =>
  z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('all') }),
    z.object({ kind: z.literal('important') }),
    z.object({ kind: z.literal('other') }),
    z.object({ kind: z.literal('label'), labelIds: z.array(id) }),
    z.object({
      kind: z.literal('from'),
      addresses: z.array(z.string()),
      domains: z.array(z.string()),
    }),
    z.object({ kind: z.literal('query'), query: z.string() }),
    z.object({ kind: z.literal('and'), rules: z.array(rule) }),
    z.object({ kind: z.literal('or'), rules: z.array(rule) }),
    z.object({ kind: z.literal('not'), rule }),
  ]),
);
export const split = z.object({
  id,
  accountId,
  name: id,
  position: z.number().int(),
  hideWhenEmpty: z.boolean(),
  rule,
  template: z.string().optional(),
});
export const snippet = z.object({
  id,
  accountId: id.optional(),
  name: id,
  shortcut: z.string().optional(),
  subject: z.string().optional(),
  bodyHtml: z.string(),
  to: recipients.optional(),
  cc: recipients.optional(),
  bcc: recipients.optional(),
  attachments: z.array(attachment).optional(),
  usageCount: time,
  updatedAt: time,
});
export const listId = z.union([
  z.enum([
    'inbox',
    'important',
    'other',
    'starred',
    'snoozed',
    'reminders',
    'done',
    'drafts',
    'sent',
    'scheduled',
    'spam',
    'trash',
    'all',
  ]),
  z.templateLiteral(['label:', id]),
  z.templateLiteral(['contact:', id]),
  z.templateLiteral(['split:', id]),
  z.templateLiteral(['search:', z.string()]),
]);
export const preferences = z.strictObject({
  hasShownCommandNudge: z.boolean().optional(),
  unifiedInbox: z.boolean().optional(),
  recentPicks: z.record(id, time).optional(),
  reminders: z
    .strictObject({
      hour: z.number().int().min(0).max(23).optional(),
      minute: z.number().int().min(0).max(59).optional(),
      days: z.number().int().min(1).max(3650).optional(),
      businessDaysOnly: z.boolean().optional(),
      triggerCondition: z.enum(['IF_NO_REPLY', 'REGARDLESS']).optional(),
    })
    .optional(),
  experiments: z.record(id, z.boolean()).optional(),
  toggles: z.record(id, z.boolean()).optional(),
});
export const senderRule = z
  .object({
    kind: z.enum(['address', 'domain']),
    value: z.string().trim().toLowerCase().min(1).max(254),
    ...labels,
    assignSplit: id.nullish(),
  })
  .refine((r) =>
    r.kind === 'address'
      ? z.email().safeParse(r.value).success
      : /^[a-z0-9.-]+$/.test(r.value),
  );
export const bulk = z.object({
  target: z.object({
    listId,
    keepUnread: z.boolean().optional(),
    keepStarred: z.boolean().optional(),
    cutoff: z.object({ lastMessageAt: time, id }).optional(),
    include: z.array(id).max(500).optional(),
    exclude: z.array(id).max(500).optional(),
  }),
  modifier: z.looseObject({ type: z.string() }),
});
export const paging = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().max(8192).optional(),
  q: z.string().max(2048).default(''),
  remote: z.enum(['0', '1']).default('0'),
});
