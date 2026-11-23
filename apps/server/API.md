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
| GET | `/api/:account/search` | `q`, optional `limit`, `cursor`, `remote=1` | Same page as lists, with optional `partial:true` if Gmail is unavailable during merge |
| GET | `/api/:account/attachments/:messageId/:attachmentId` | Provider attachment ID, local part ID, or Content-ID (without angle brackets). Each Attachment also has a ready-to-use URL. | Binary stream with media type and filename |
| POST | `/api/:account/attachments` | Binary body, Content-Type `application/octet-stream`. Query `filename`, optional `mimeType`, `contentId`. Maximum 32 MiB. | `Attachment` suitable for a draft |
| POST | `/api/:account/modifiers` | A complete `Modifier`, including matching `accountId` | `{id:string}` after local commit |
| GET | `/api/modifiers/:id` | Local queue ID | `QueuedModifier` |
| DELETE | `/api/modifiers/:id` | Local queue ID | Reverted `QueuedModifier` with status `failed` and error `Cancelled`. A replay that has begun returns 409. |
| GET | `/api/:account/drafts` | — | `Draft[]` for local and imported compose records. Open a provider draft thread to import its body for editing. |
| POST | `/api/:account/drafts` | `Draft`, reusing the same local ID for edits | `{id:string}` for the queued save |
| GET | `/api/:account/labels` | — | `Label[]`. A queued creation has a provisional ID until Gmail acknowledges it. |
| POST | `/api/:account/labels` | `{name:string,color?:Label['color']}` | `{id:string}` for the queued creation |
| GET | `/api/:account/contacts` | Optional `q`, case-insensitive name or address substring | Up to 50 ranked `Contact` objects |
| POST | `/api/:account/contacts` | `email`, optional `name`, `avatarUrl`, `company`, `title`, `location` | Updated local `Contact` |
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

Event variants are `accounts.changed`, `labels.changed`, `threads.changed`, `sync.status`, `modifier.status` and `notification`. Events are live invalidations. Refresh visible state after reconnecting. Email HTML is untrusted and must be sanitized by the renderer. Browser requests from the local Vite origins on port 5173 are supported. Local command-line clients can omit Origin.

Errors have shape `{error:string}`. Common statuses include 400 for invalid inputs/cursors, 403 for rejected origins, 404 for missing resources, 409 for action conflicts, 413 for bodies over the limit (8 MiB for JSON, 32 MiB for the binary attachment upload), and 503 for unavailable credentials or provider resources. A permanently rejected asynchronous action reports its error on the queue record. Arrays are bounded: up to 500 thread/message/label IDs or recipients per request and 100 attachments per draft; label names follow Gmail's 225-character limit. An OAuth callback carrying Google's `error` parameter retires its `state` and returns 400.
