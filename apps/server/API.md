# Local API

The HTTP base is `http://127.0.0.1:7777`. All account path parameters are local `Account.id` values. Mail, message, attachment and label IDs are opaque strings. URL-encode each path segment independently, especially list IDs, searches and Content-IDs. Requests and responses use JSON except for the OAuth callback and binary attachment operations. Domain names below refer to the TypeScript contracts in `@ultrahuman/core`.

| Method | Path | Input | Success response |
| --- | --- | --- | --- |
| GET | `/api/health` | — | `{ok:true}` |
| GET | `/api/accounts` | — | `Account[]` |
| POST | `/api/accounts/google/start` | Empty body | `{url:string}`. Open in the system browser. State expires after ten minutes. |
| GET | `/oauth2/callback` | Query `code`, `state` from Google | Plain-text confirmation |
| GET | `/api/:account/lists/:listId` | Optional `limit` (1–200, default 50) and `cursor` | `ListPage & {unreadCount:number}` |
| GET | `/api/:account/threads/:id` | Thread ID | `Thread` including ordered `messages`. An offline open can return cached metadata when bodies have never been downloaded. |
| GET | `/api/:account/settings` | — | `AccountPreferences` with saved fields |
| POST | `/api/:account/settings` | Partial `AccountPreferences` | Settings after merging specified keys, then WS `settings.changed` |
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
| WS | `/events` | Open a WebSocket on the same port | One JSON-encoded `ServerEvent` per frame |

## Lists and paging

Use any core `ListId`, including `label:<provider-id>`, `split:<split-id>` and `search:<query>`. Pages sort by last message timestamp descending and then thread ID descending. Pass `nextCursor` unchanged to the same account, list and search mode. Null indicates the end of the current result set. Counts measure threads. A thread with multiple unread messages counts once.

## Actions and events

```json
{"type":"markRead","accountId":"<account>","threadIds":["<thread>"],"read":true}
```

The server persists the modifier before replying and emits `threads.changed` for affected IDs. Follow `modifier.status` or poll the queue ID for retries and the terminal result. All core action variants are accepted. Use `modifyLabels` with `remove:["INBOX"]` to archive. Use `sendDraft` with `sendAt` to schedule and save the draft with `scheduledSendAt:null` to unschedule. The client controls its undo-send timer before submitting an immediate send. Server cancellation is available until the first replay attempt.

Event variants are `accounts.changed`, `labels.changed`, `threads.changed`, `sync.status`, `modifier.status`, `bulk.progress` and `notification`. Events are live invalidations. Refresh visible state after reconnecting. Email HTML is untrusted and must be sanitized by the renderer. Browser requests from the local Vite origins on port 5173 are supported. Local command-line clients can omit Origin.

Errors have shape `{error:string}`. Common statuses include 400 for invalid inputs/cursors, 403 for rejected origins, 404 for missing resources, 409 for action conflicts, 413 for bodies over the limit (8 MiB for JSON, 32 MiB for the binary attachment upload), and 503 for unavailable credentials or provider resources. A permanently rejected asynchronous action reports its error on the queue record. Arrays are bounded: up to 500 thread/message/label IDs or recipients per request and 100 attachments per draft; label names follow Gmail's 225-character limit. An OAuth callback carrying Google's `error` parameter retires its `state` and returns 400.

A bulk target supplies a list ID (including `search:<query>`), optional inclusive descending `cutoff:{lastMessageAt,id}`, `keepUnread`, `keepStarred`, `exclude` and `include`. Explicit additions win. The modifier omits accountId and threadIds. The service resolves provider search pages before accepting a search action and returns 503 on an incomplete merge. The WS frame `{type:'bulk.progress',accountId,id,completed,total}` reports accepted targets. The polled queue record includes the same progress. Archive history restores INBOX to surviving, originally inbox-labeled messages. It skips trash and spam.

Snooze defaults to waking on a new external reply. Pass `onlyIfNoReply:false` to keep sleeping until the deadline. `remind.archive:true` archives and arms the same wake in one job. `modifyLabels.cancelReminder` clears sleep and reminder metadata in the label transaction. `modifyLabels.assignSplit` overrides a custom split or clears that override with null. Sender rules enqueue these label/split changes for new arrivals. Both Ultrahuman and legacy Superhuman mute labels suppress inbox delivery.

Draft saves retain `reminderAt`, `reminderIfNoReply` and `abortOnReply`. Conditional scheduled delivery checks the provider thread against its schedule-time baseline and retains an unscheduled draft on reply. Immediate send accepts an optional `undoUntil` epoch (capped at 30 seconds after enqueue). DELETE can cancel until replay starts. A completed label creation exposes `createdLabelId` on the job. Unsubscribe uses a public IPv4 HTTPS one-click endpoint, a deduplicated mailto send, or exposes a confirmation link as `actionUrl` on the completed job. An ambiguous one-click delivery fails for manual review.

List pages expose unread thread count, count completeness/estimate flags for the synced corpus, and optional search partial reason (`pending`, `failed`, `offline`). NDJSON frames are complete replacement pages. A partial terminal page contains available matches. Message text and HTML are each capped at 256 KiB. Attachment upload streams to the private cache with a 32 MiB limit.
