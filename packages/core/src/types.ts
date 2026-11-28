/**
 * Shared domain types — the contract between the sync service (apps/server),
 * the renderer (apps/web) and the desktop shell (apps/desktop).
 * Shapes are deliberately Gmail-like (labels, threads, history) because Gmail is
 * the first provider; other providers normalize into these.
 *
 * Any agent that needs a new shared type should ADD it here (append-only, no
 * breaking renames) and mention it in their HANDOFF.md.
 */

export type AccountId = string;      // stable id for a connected mailbox (uuid)
export type ThreadId = string;       // provider thread id (Gmail: hex string)
export type MessageId = string;      // provider message id
export type LabelId = string;        // provider label id (Gmail: "INBOX", "Label_123")
export type DraftId = string;
export type ContactId = string;
export type UnixMillis = number;

export type Provider = 'gmail' | 'outlook' | 'imap';

export interface Account {
  id: AccountId;
  provider: Provider;
  email: string;
  displayName: string;
  color?: string;
  avatarUrl?: string;
  aliases: Alias[];
  /** Order of tabs in the desktop shell */
  position: number;
  signatureHtml?: string;
  createdAt: UnixMillis;
}

export interface Alias {
  email: string;
  name?: string;
  isDefault?: boolean;
  isPrimary?: boolean;
  replyTo?: string;
}

export interface EmailAddress {
  email: string;
  name?: string;
}

/** Gmail system labels + user labels. Superhuman folds these into "lists". */
export type SystemLabel =
  | 'INBOX' | 'SENT' | 'DRAFT' | 'SPAM' | 'TRASH' | 'STARRED' | 'IMPORTANT' | 'UNREAD'
  | 'CATEGORY_PERSONAL' | 'CATEGORY_SOCIAL' | 'CATEGORY_PROMOTIONS' | 'CATEGORY_UPDATES' | 'CATEGORY_FORUMS'
  | 'CHAT';

export interface Label {
  id: LabelId;
  accountId: AccountId;
  name: string;              // full path e.g. "Work/Clients"
  type: 'system' | 'user';
  /** Normalized color key from the Superhuman palette (see packages/ui tokens), or raw provider colors */
  color?: { background: string; text: string } | null;
  messageListVisibility?: 'show' | 'hide';
  labelListVisibility?: 'labelShow' | 'labelShowIfUnread' | 'labelHide';
  kind?: 'label' | 'folder' | 'category';
  parentId?: LabelId | null;
  threadsTotal?: number;
  threadsUnread?: number;
}

export interface Attachment {
  id: string;                // provider attachment id / part id
  messageId: MessageId;
  filename: string;
  mimeType: string;
  size: number;
  contentId?: string;        // for inline cid: images
  isInline: boolean;
  /** server-local URL to fetch bytes, resolved by apps/server */
  url?: string;
}

export interface Message {
  id: MessageId;
  threadId: ThreadId;
  accountId: AccountId;
  historyId?: string;
  internalDate: UnixMillis;    // provider receive time
  date?: UnixMillis;           // Date header
  labelIds: LabelId[];
  from: EmailAddress;
  to: EmailAddress[];
  cc: EmailAddress[];
  bcc: EmailAddress[];
  replyTo: EmailAddress[];
  subject: string;
  snippet: string;
  /** RFC 2822 Message-ID / In-Reply-To / References for threading */
  rfc822MessageId?: string;
  inReplyTo?: string;
  references?: string[];
  listUnsubscribe?: string;    // List-Unsubscribe header (mailto:/https)
  listUnsubscribePost?: string;
  listId?: string;
  hasAttachments: boolean;
  attachments: Attachment[];
  /** Body is fetched lazily; may be absent in list payloads */
  bodyHtml?: string;
  bodyText?: string;
  isUnread: boolean;
  isStarred: boolean;
  isDraft: boolean;
  isSent: boolean;
  sizeEstimate?: number;
}

/** Superhuman-specific per-thread state that does not exist in the provider. */
export interface ThreadMeta {
  snoozedUntil?: UnixMillis | null;
  reminder?: { at: UnixMillis; onlyIfNoReply: boolean } | null;
  scheduledSendAt?: UnixMillis | null;   // for drafts in "Scheduled"
  isDone?: boolean;                      // Superhuman "Done" == archived (no INBOX)
  readStatusSeen?: boolean;
  splitId?: string | null;               // which Split Inbox it currently matches
  assignedSplit?: string | null;
  notes?: string;
  snoozeOnlyIfNoReply?: boolean;
  sendError?: string;
  draftStatus?: 'pending' | 'offline';
  autoReminder?: boolean;
  reminderError?: string;
  sharedDraft?: boolean;
  draftShares?: DraftShareState[];
}

export interface Thread {
  id: ThreadId;
  accountId: AccountId;
  historyId?: string;
  subject: string;
  snippet: string;
  /** All labels across messages */
  labelIds: LabelId[];
  participants: EmailAddress[];
  senders?: EmailAddress[];
  recipients?: EmailAddress[];
  lastReceivedAt?: UnixMillis;
  lastSentAt?: UnixMillis;
  lastDraftAt?: UnixMillis;
  attachments?: Attachment[];
  hasCalendarInvite?: boolean;
  lastMessageAt: UnixMillis;
  firstMessageAt: UnixMillis;
  messageCount: number;
  unreadCount: number;
  hasAttachments: boolean;
  hasDrafts: boolean;
  isStarred: boolean;
  isImportant: boolean;
  isInInbox: boolean;
  isInSpam: boolean;
  isInTrash: boolean;
  messages?: Message[];        // present when fetched with bodies
  meta: ThreadMeta;
}

/** Virtual lists the UI shows — Superhuman's "lists" table. */
export type ListId =
  | 'inbox' | 'important' | 'other' | 'starred' | 'snoozed' | 'reminders' | 'done'
  | 'drafts' | 'sent' | 'scheduled' | 'spam' | 'trash' | 'all'
  | `contact:${string}` | `label:${string}` | `split:${string}` | `search:${string}`;

export interface SearchRun { text: string; matched: boolean }
export interface SearchMatch { subject: SearchRun[]; snippet: SearchRun[]; from?:SearchRun[];to?:SearchRun[];cc?:SearchRun[];bcc?:SearchRun[] }
export interface ListPage {
  matches?: Record<ThreadId,SearchMatch>;
  listId: ListId;
  accountId: AccountId;
  threads: Thread[];
  nextCursor?: string | null;
  totalEstimate?: number;
  countComplete?: boolean;
  countEstimated?: boolean;
  unreadCount?: number;
  partial?: boolean;
  partialReason?: 'pending' | 'failed' | 'offline';
}

export interface Contact {
  id: ContactId;
  accountId: AccountId;
  email: string;
  name?: string;
  avatarUrl?: string;
  /** frecency-style score used for autocomplete ranking */
  score: number;
  lastInteractionAt?: UnixMillis;
  sentCount: number;
  receivedCount: number;
  likelyNonPerson: boolean;
  title?: string;
  company?: string;
  location?: string;
  twitter?: string;
  linkedin?: string;
}

export interface ContactProfile {
  contact: Contact;
  insights: {
    firstSeenAt?: UnixMillis;
    threadCount: number;
    topThreads: Thread[];
    bio?: string;
    aliases?: string[];
    timeZone?: string;
    links?: {title:string;url:string;icon?:string}[];
    sections?: {heading:{title:string;url?:string};data?:{title:string;titleValue?:string;timestamp?:UnixMillis;url?:string}[]}[];
  };
  updatedAt: UnixMillis;
}
export interface Draft {
  id: DraftId;
  accountId: AccountId;
  threadId?: ThreadId;          // reply/forward target
  inReplyToMessageId?: MessageId;
  kind: 'new' | 'reply' | 'replyAll' | 'forward';
  from: EmailAddress;
  to: EmailAddress[];
  cc: EmailAddress[];
  bcc: EmailAddress[];
  subject: string;
  bodyHtml: string;
  attachments: Attachment[];
  scheduledSendAt?: UnixMillis | null;
  abortOnReply?: boolean;
  reminderAt?: UnixMillis | null;
  reminderIfNoReply?: boolean;
  updatedAt: UnixMillis;
  providerDraftId?: string;     // Gmail draft id once synced
}

/**
 * Optimistic local actions, queued and replayed against the provider
 * (Superhuman's "modifiers" table). The UI applies them instantly.
 */
export type Modifier =
  | { type: 'modifyLabels'; accountId: AccountId; threadIds: ThreadId[]; add: LabelId[]; remove: LabelId[]; cancelReminder?: boolean; assignSplit?: string | null }
  | { type: 'modifyMessageLabels'; accountId: AccountId; messageIds: MessageId[]; add: LabelId[]; remove: LabelId[] }
  | { type: 'trash'; accountId: AccountId; threadIds: ThreadId[] }
  | { type: 'untrash'; accountId: AccountId; threadIds: ThreadId[] }
  | { type: 'deleteForever'; accountId: AccountId; threadIds: ThreadId[] }
  | { type: 'snooze'; accountId: AccountId; threadIds: ThreadId[]; until: UnixMillis | null; onlyIfNoReply?: boolean }
  | { type: 'remind'; accountId: AccountId; threadIds: ThreadId[]; at: UnixMillis | null; onlyIfNoReply: boolean; archive?: boolean; automatic?:boolean }
  | { type: 'sendDraft'; accountId: AccountId; draftId: DraftId; sendAt?: UnixMillis | null; undoUntil?: UnixMillis; abortOnReply?: boolean }
  | { type: 'saveDraft'; accountId: AccountId; draft: Draft }
  | { type: 'discardDraft'; accountId: AccountId; draftId: DraftId }
  | { type: 'markRead'; accountId: AccountId; threadIds: ThreadId[]; read: boolean }
  | { type: 'star'; accountId: AccountId; threadIds: ThreadId[]; starred: boolean }
  | { type: 'createLabel'; accountId: AccountId; name: string; color?: Label['color'] }
  | { type: 'unsubscribe'; accountId: AccountId; threadId: ThreadId; messageId: MessageId };

export type ThemePreference = 'auto'|'origin-auto'|'snow'|'carbon'|'light'|'dark';
export interface LabelCondition {type:'From'|'To'|'Subject'|'Label';value:string;exclude:boolean}
export interface AutoLabelDefinition {
  id:string; providerLabelId:string; name:string;definition:string;conditions:LabelCondition[];enabled:boolean;alwaysMoveToOther:boolean;
}
export interface ArchivePolicy {
  digest:boolean; enabled:Record<string,boolean>; actions:Record<string,'inbox'|'archive'>; labels:string[]; always:string[];never:string[];
}
export interface VacationSettings {enabled:boolean; firstDay:string|null;lastDay:string|null;subject:string;messageText:string;contactsOnly:boolean;domainOnly:boolean}
export interface SignatureSettings {html:string;includeOnReplies:boolean;includeSentVia:boolean}
export interface SettingsDocument {revision:number;settings:AccountPreferences}
export interface AuthorizationAttempt {status:'waiting'|'connected'|'error'|'expired';accountId?:string;code?:string;message?:string}
export interface AccountPreferences {
  theme?:ThemePreference;
  color?:string;
  defaultAlias?:string;
  signatures?:Record<string,string>;
  flags?:Record<string,boolean>;
  text?:Record<string,string>;
  removedSplits?:string[];
  removedSnippets?:string[];
  splitOrder?:string[];
  completed?:string[];
  hiddenChecklist?:number;
  openedChecklist?:number;
  setupComplete?:boolean;
  archive?:ArchivePolicy;
  autoLabels?:{name:string;definition:string;conditions?:LabelCondition[]}[];
  notifications?:{email?:boolean;sounds?:boolean;badge?:boolean;calendarLeadSeconds?:60|120|300};
  calendar?:Record<string,string|boolean|number>;
  hasShownCommandNudge?: boolean;
  reminders?: {hour?:number;minute?:number;days?:number;businessDaysOnly?:boolean;defaultRemindersTrigger?:'AI'|'EXTERNAL'|'NONE';triggerCondition?:'IF_NO_REPLY'|'REGARDLESS'};
  recentPicks?: Record<string,UnixMillis>;
  experiments?: Record<string,boolean>;
  toggles?: Record<string,boolean>;
  unifiedInbox?: boolean;
}

export interface SearchHistoryEntry {
  value: string;
  type: 'query' | 'contact';
  timestamp: string;
}

export interface BulkHistoryEntry {
  id: string;
  createdAt: UnixMillis;
  expiresAt: UnixMillis;
  status: QueuedModifier['status'];
  completed: number;
  total: number;
  canUndo: boolean;
  undoJobId?: string;
}

export interface SenderRule {
  kind: 'address' | 'domain';
  value: string;
  add: LabelId[];
  remove: LabelId[];
  assignSplit?: string | null;
}

export interface BulkSelectionTarget {
  keepUnread?: boolean;
  keepStarred?: boolean;
  listId: ListId;
  /** Inclusive lower-ranked portion of the descending timestamp/id order. */
  cutoff?: { lastMessageAt: UnixMillis; id: ThreadId };
  exclude?: ThreadId[];
  include?: ThreadId[];
}
type StripTargets<T> = T extends {threadIds: ThreadId[]} ? Omit<T, 'threadIds' | 'accountId'> : never;
export interface BulkRequest { target: BulkSelectionTarget; modifier: StripTargets<Modifier> }
export interface EnqueueResponse { id: string }
export interface QueueCancellationResult extends QueuedModifier { cancelled: true }

export interface QueuedModifier {
  progress?: { completed:number; total:number };
  createdLabelId?: LabelId;
  actionUrl?: string;
  id: string;
  modifier: Modifier;
  createdAt: UnixMillis;
  attempts: number;
  lastError?: string;
  status: 'pending' | 'inflight' | 'done' | 'failed';
}

/** Split Inbox rule — Superhuman "splits" */
export interface SplitInbox {
  id: string;
  accountId: AccountId;
  name: string;
  position: number;
  hideWhenEmpty: boolean;
  enabled?:boolean;
  alsoShowInImportantOther?:boolean;
  rule: SplitRule;
  /** Built-in templates: Important, Other, Team, VIP, Calendar, Newsletters, Notifications, ... */
  template?: string;
}

export type SplitRule =
  | { kind: 'all' }
  | { kind: 'important' }
  | { kind: 'other' }                           // not matched by any other split
  | { kind: 'label'; labelIds: LabelId[] }
  | { kind: 'from'; addresses: string[]; domains: string[] }
  | { kind: 'query'; query: string }           // Gmail-style search query
  | { kind: 'and'; rules: SplitRule[] }
  | { kind: 'or'; rules: SplitRule[] }
  | { kind: 'not'; rule: SplitRule };

export interface Snippet {
  id: string;
  accountId?: AccountId;        // undefined = all accounts
  name: string;
  shortcut?: string;            // typed trigger e.g. ";thanks"
  subject?: string;
  bodyHtml: string;
  to?: EmailAddress[]; cc?: EmailAddress[]; bcc?: EmailAddress[];
  attachments?: Attachment[];
  usageCount: number;
  updatedAt: UnixMillis;
}

/** Server → client realtime events over WebSocket */
export type ServerEvent =
  | { type: 'threads.changed'; accountId: AccountId; threadIds: ThreadId[]; listIds?: ListId[] }
  | { type: 'settings.changed'; accountId:AccountId;revision?:number;collection?:string }
  | {type:'calendar.changed';accountId:AccountId}
  | { type:'catalog.changed';accountId:AccountId;revision:number;collection:'splits'|'snippets'|'auto-labels' }
  | { type: 'labels.changed'; accountId: AccountId }
  | { type: 'sync.status'; accountId: AccountId; status: SyncStatus }
  | { type: 'modifier.status'; id: string; status: QueuedModifier['status']; error?: string }
  | { type: 'notification'; accountId: AccountId; threadId: ThreadId; messageId: MessageId; title: string; body: string }
  | { type: 'bulk.progress'; accountId: AccountId; id: string; completed: number; total: number }
  | { type: 'accounts.changed';accountId?:AccountId;attemptId?:string };

export interface SyncStatus {
  phase: 'idle' | 'initial' | 'incremental' | 'error' | 'offline';
  progress?: { done: number; total?: number };
  lastSyncedAt?: UnixMillis;
  error?: string;
}

/** Local ACL for one compose record, keyed by its stable Draft.id. */
export type DraftShareState = { draftId: DraftId } & (
  | { status: 'private'; participants: []; link: null; sharedAt: null }
  | { status: 'team-shared'; participants: EmailAddress[]; link: string; sharedAt: UnixMillis; name: string }
);

export interface UnshareDraftRequest { path: string }
export interface ShareDraftRequest extends UnshareDraftRequest {
  name: string;
  add: EmailAddress[];
}
export interface DraftShareResponse {
  link: string | null;
  container: DraftShareState;
}
