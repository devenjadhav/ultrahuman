# Local API

The HTTP base is `http://127.0.0.1:7777`. All account path parameters are local `Account.id` values. Mail, message, attachment and label IDs are opaque strings. URL-encode each path segment independently, especially list IDs, searches and Content-IDs. Requests and responses use JSON except for the OAuth callback and binary attachment operations. Domain names below refer to the TypeScript contracts in `@ultrahuman/core`.

| Method | Path | Input | Success response |
| --- | --- | --- | --- |
| GET | `/api/health` | — | `{ok:true}` |
| GET | `/api/accounts` | — | `Account[]` |
| POST | `/api/accounts/google/start` | Empty body | `{url:string,attemptId:string}`. Open in the system browser. State expires after ten minutes. |
| GET | `/oauth2/callback` | Query `code`, `state` from Google | Plain-text confirmation |
| GET | `/api/:account/lists/:listId` | Optional `limit` (1–200, default 50) and `cursor` | `ListPage & {unreadCount:number}` |
| GET | `/api/:account/threads/:id` | Thread ID | `Thread` including ordered `messages`. An offline open can return cached metadata when bodies have never been downloaded. |
| GET | `/api/:account/settings` | — | `{revision,settings:AccountPreferences}` |
| POST | `/api/:account/settings` | Partial `AccountPreferences` | Flat settings after merging specified keys, then WS `settings.changed` |
| GET | `/api/:account/search/history` | — | Newest 15 `SearchHistoryEntry[]` |
| POST | `/api/:account/search/history` | `{value,type,timestamp}` with ISO timestamp and type `query` or `contact` | Updated history, deduplicated by trimmed value and type, newest timestamp wins |
| POST | `/api/:account/bulk` | `BulkRequest` | `EnqueueResponse` for the selection snapshot |
| GET | `/api/:account/bulk` | — | `BulkHistoryEntry[]` for the past seven days, newest first |
| POST | `/api/:account/bulk/:id/undo` | Empty body | `EnqueueResponse` for the inverse of a completed bulk archive. Repeating returns the existing undo job |
| GET | `/api/:account/sender-rules` | — | `SenderRule[]` |
| POST | `/api/:account/sender-rules` | `SenderRule` | Updated rules. Replaces the normalized address/domain rule. An empty action removes it |
| GET | `/api/:account/search` | `q`, optional `limit`, `cursor`, `remote=1` | JSON merged ListPage. With `remote=1` and `Accept: application/x-ndjson`, stream a local pending page followed by a terminal merged or partial page |
| GET | `/api/:account/attachments/:messageId/:attachmentId` | Provider attachment ID, local part ID, or Content-ID (without angle brackets). Each Attachment also has a ready-to-use URL. | Binary stream with media type and filename |
| POST | `/api/:account/attachments` | Binary body, Content-Type `application/octet-stream`. Query `filename`, optional `mimeType`, `contentId`. Maximum 32 MiB. | `Attachment` suitable for a draft |
| POST | `/api/:account/modifiers` | A complete `Modifier`, including matching `accountId` | `EnqueueResponse` after local commit |
| GET | `/api/modifiers/:id` | Local queue ID | `QueuedModifier` |
| DELETE | `/api/modifiers/:id` | Local queue ID | `QueueCancellationResult` with `cancelled:true`, status `failed` and error `Cancelled`. A replay that has begun returns 409. |
| GET | `/api/:account/drafts` | — | `Draft[]` for local and imported compose records. Open a provider draft thread to import its body for editing. |
| POST | `/api/:account/drafts` | `Draft`, reusing the same local ID for edits | `EnqueueResponse` for the queued save |
| POST | `/api/:account/drafts/share` | `ShareDraftRequest` with `path`, sharer `name`, and `add: EmailAddress[]` | `DraftShareResponse` with local link and team-shared container. Existing conversation share returns 409 |
| POST | `/api/:account/drafts/unshare` | `UnshareDraftRequest` with `path` | `{link:null,container}` with private status and empty participants |
| GET | `/api/:account/labels` | — | `Label[]`. A queued creation has a provisional ID until Gmail acknowledges it. |
| POST | `/api/:account/labels` | `{name:string,color?:Label['color']}` | `EnqueueResponse` for the queued creation |
| GET | `/api/:account/contacts` | Optional `q`, case-insensitive name or address substring | Up to 50 ranked `Contact` objects |
| POST | `/api/:account/contacts` | `email`, optional `name`, `avatarUrl`, `company`, `title`, `location` | Updated local `Contact` |
| GET | `/api/:account/contacts/:email` | Encoded email | `ContactProfile` or 404. Includes interaction counts, first and last interaction, thread count and five newest threads |
| GET | `/api/:account/contacts/:email/threads` | Optional cursor and limit (default 5) | `ListPage` for `contact:<lowercase address>`, including From, To, Cc and Bcc of non-draft messages |
| POST | `/api/:account/contacts/import` | Empty body | `{ok:true}` after both People collections have been read |
| GET | `/api/:account/splits` | — | `SplitInbox[]` in position order |
| POST | `/api/:account/splits` | `SplitInbox` | Persisted split, after recomputing mailbox membership |
| GET | `/api/:account/snippets` | — | `Snippet[]` including shared snippets |
| POST | `/api/:account/snippets` | `Snippet`. Omit `accountId` for a shared snippet. | Persisted snippet |
| GET | `/api/:account/sync` | — | Current `SyncStatus` |
| POST | `/api/:account/sync` | Empty body | `{ok:true}`, requests an early sync pass |
| PATCH | `/api/:account/settings` | `{expectedRevision,changes:Partial<AccountPreferences>}` | `{revision,settings}`. Stale revisions return 409 with the current revision |
| GET | `/api/accounts/google/attempts/:id` | Opaque ID returned by start | `{status,accountId?,code?,message?}`. Status is waiting, connected, expired or error |
| DELETE | `/api/accounts/google/attempts/:id` | Attempt ID | 204, expires a waiting attempt |
| PATCH | `/api/accounts/:account` | Optional `color`, `displayName` | Updated account |
| PUT | `/api/accounts/order` | `{accountIds:string[]}` | Ordered accounts. Must include each current ID once |
| DELETE | `/api/accounts/:account` | Optional `force=1` | 204 after sync stops and credentials are removed. Pending scheduled sends or queue work return 409 with counts |
| GET | `/api/:account/aliases` | — | Provider-confirmed `Alias[]` |
| PATCH | `/api/:account/aliases/:email` | Optional `isDefault:true`, `name`, `replyTo` | Confirmed alias from Gmail |
| GET | `/api/:account/signatures/:email` | Account address or confirmed alias | `SignatureSettings` |
| PUT | `/api/:account/signatures/:email` | `{html,includeOnReplies,includeSentVia}` | Saved settings. Empty HTML clears the signature |
| PUT | `/api/:account/splits/order` | `{ids:string[]}` with the full split inventory | Ordered splits |
| PATCH | `/api/:account/splits/:id` | Optional `enabled`, `alsoShowInImportantOther` | Updated split and recomputed memberships |
| DELETE | `/api/:account/splits/:id` | — | 204, removes split membership |
| DELETE | `/api/:account/snippets/:id` | — | 204, or 403 for a shared snippet belonging to another account |
| GET | `/api/:account/split-templates` | — | `{templates,categories,roles}`. Each template includes a rule and a preview |
| GET | `/api/:account/auto-labels` | — | `AutoLabelDefinition[]` |
| POST | `/api/:account/auto-labels` | Name, definition, From/To/Subject/Label conditions, optional enabled and alwaysMoveToOther | Definition with stable local and confirmed provider label IDs |
| PATCH | `/api/:account/auto-labels/:id` | Partial definition | Updated definition, provider-confirmed on rename |
| DELETE | `/api/:account/auto-labels/:id` | — | 204, removes the automation. Mail retains its provider label |
| GET | `/api/:account/auto-archive` | — | `{revision,policy:ArchivePolicy}` |
| PUT | `/api/:account/auto-archive` | `{expectedRevision,policy}` | Updated revision and policy. Stale writes return 409 |
| GET | `/api/:account/out-of-office` | — | Gmail vacation settings with local date strings |
| PUT | `/api/:account/out-of-office` | `{enabled,firstDay,lastDay,subject,messageText,contactsOnly,domainOnly}` | Provider-confirmed vacation settings |
| GET | `/api/:account/calendars` | — | `[{id,name,show,color,notifications:{enabledDesktop}}]` |
| PATCH | `/api/:account/calendars/:id` | Optional `show`, hex `color`, `notifications:{enabledDesktop}` | Saved calendar. Visibility and color go to Google, desktop delivery preference is per account |
| ALL | `/api/:account/gcal/*` | Calendar v3 path, original query and optional JSON body | Google status and JSON, empty 204 for successful DELETE |
| GET | `/api/:account/export` | — | Downloadable mailbox.ndjson containing cached mail, contacts, splits, account-local snippets and settings |
| GET | `/api/:account/achievements` | — | `{inboxZero,streak,markedDone,sentMessages}` from local recorded activity |
| GET | `/api/:account/bulk-actions` | — | Same seven-day bulk history as GET bulk |
| WS | `/events` | Open a WebSocket on the same port | One JSON-encoded `ServerEvent` per frame |

## Lists and paging

Use any core `ListId`, including `label:<provider-id>`, `split:<split-id>` and `search:<query>`. Pages sort by last message timestamp descending and then thread ID descending. Pass `nextCursor` unchanged to the same account, list and search mode. Null indicates the end of the current result set. Counts measure threads. A thread with multiple unread messages counts once.

## Actions and events

```json
{"type":"markRead","accountId":"<account>","threadIds":["<thread>"],"read":true}
```

The server persists the modifier before replying and emits `threads.changed` for affected IDs. Follow `modifier.status` or poll the queue ID for retries and the terminal result. All core action variants are accepted. Use `modifyLabels` with `remove:["INBOX"]` to archive. Use `sendDraft` with `sendAt` to schedule and save the draft with `scheduledSendAt:null` to unschedule. The client controls its undo-send timer before submitting an immediate send. Server cancellation is available until the first replay attempt.

Event variants are `accounts.changed`, `labels.changed`, `threads.changed`, `sync.status`, `modifier.status`, `bulk.progress`, `settings.changed`, `catalog.changed`, `calendar.changed` and `notification`. Events are live invalidations. Refresh visible state after reconnecting. Email HTML is untrusted and must be sanitized by the renderer. Browser requests from the local Vite origins on port 5173 are supported. Local command-line clients can omit Origin.

Errors have shape `{error:string}`. Common statuses include 400 for invalid inputs/cursors, 403 for rejected origins, 404 for missing resources, 409 for action conflicts, 413 for bodies over the limit (8 MiB for JSON, 32 MiB for the binary attachment upload), and 503 for unavailable credentials or provider resources. A permanently rejected asynchronous action reports its error on the queue record. Arrays are bounded: up to 500 thread/message/label IDs or recipients per request and 100 attachments per draft; label names follow Gmail's 225-character limit. An OAuth callback carrying Google's `error` parameter retires its `state` and returns 400.

A bulk target supplies a list ID (including `search:<query>`), optional inclusive descending `cutoff:{lastMessageAt,id}`, `keepUnread`, `keepStarred`, `exclude` and `include`. Explicit additions win. The modifier omits accountId and threadIds. The service resolves provider search pages before accepting a search action and returns 503 on an incomplete merge. The WS frame `{type:'bulk.progress',accountId,id,completed,total}` reports accepted targets. The polled queue record includes the same progress. Archive history restores INBOX to surviving, originally inbox-labeled messages. It skips trash and spam.

Snooze defaults to waking on a new external reply. Pass `onlyIfNoReply:false` to keep sleeping until the deadline. `remind.archive:true` archives and arms the same wake in one job. `modifyLabels.cancelReminder` clears sleep and reminder metadata in the label transaction. `modifyLabels.assignSplit` overrides a custom split or clears that override with null. Sender rules enqueue these label/split changes for new arrivals. Both Ultrahuman and legacy Superhuman mute labels suppress inbox delivery.

Draft saves retain `reminderAt`, `reminderIfNoReply` and `abortOnReply`. Conditional scheduled delivery checks the provider thread against its schedule-time baseline and retains an unscheduled draft on reply. Immediate send accepts an optional `undoUntil` epoch (capped at 30 seconds after enqueue). DELETE can cancel until replay starts. A completed label creation exposes `createdLabelId` on the job. Unsubscribe uses a public IPv4 HTTPS one-click endpoint, a deduplicated mailto send, or exposes a confirmation link as `actionUrl` on the completed job. An ambiguous one-click delivery fails for manual review.

List pages expose unread thread count, count completeness/estimate flags for the synced corpus, and optional search partial reason (`pending`, `failed`, `offline`). NDJSON frames are complete replacement pages. A partial terminal page contains available matches. Message text and HTML are each capped at 256 KiB. Attachment upload streams to the private cache with a 32 MiB limit.

## Calendar and authorization

The loopback service forwards GET, HEAD, POST, PUT, PATCH and DELETE under the gcal prefix to the fixed Calendar v3 HTTPS origin. Each resource ID occupies one encoded segment. Query parameters such as pageToken, iCalUID, originalStart, sendUpdates and conferenceDataVersion pass through. The account token is refreshed once on a 401. Conditional requests pass If-Match and If-None-Match. Successful writes emit calendar.changed for the local account. A freeBusy query reads availability.

Enable Gmail, People and Google Calendar in the OAuth project. Existing accounts must reconnect with Google consent to grant the calendar and Gmail settings scopes. Calendar permission is `https://www.googleapis.com/auth/calendar`. The mock serves calendarList, ranged and UID event reads, event insertion, editing, deletion and freeBusy at the same provider paths. [Google Calendar API reference](https://developers.google.com/workspace/calendar/api/v3/reference)

## Settings and account lifecycle

Settings and catalog invalidations carry accountId, collection and revision. A completed Google login emits accounts.changed with accountId and attemptId. Catalog writes invalidate all accounts that can see the changed shared snippet. The creating mailbox owns new shared snippets. Unattributed legacy shared snippets remain readable. Settings and archive policy have separate compare-and-swap revisions. Aliases and vacation writes return provider results. Account removal leaves the cached mailbox in the private data directory under its former local ID. Reconnecting after removal creates a new local account. Export streams the local cache and omits credentials and attachment bytes.

Use the dedicated auto-label routes to change provider-backed definitions. GET settings includes the dialog representation. Archive policy and account color are also reflected in the settings document.

Draft share paths use `users/{accountId}/threads/{threadId}/messages/{draftId}` with each ID encoded independently. Both operations require an existing compose record in the indicated mailbox and thread, otherwise they return 404. Each success publishes `threads.changed`. [Payloads and client wiring](HANDOFF-SHARE.md)
