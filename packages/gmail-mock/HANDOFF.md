# Gmail mock handoff

Run from the monorepo root on Node 22.22 or later.

```sh
npm install
npm run dev -w @ultrahuman/gmail-mock
```

The default origin is `http://127.0.0.1:7788`. Use `GMAIL_MOCK_PORT` to change it. The process binds to loopback. Supply any nonempty bearer token for every request except the token exchange.

```sh
curl -H 'Authorization: Bearer demo' http://127.0.0.1:7788/gmail/v1/users/me/profile
```

## Connecting the sync engine

Set `GMAIL_API_BASE_URL=http://127.0.0.1:7788` to the **origin**. Gmail, Google batch, People and OAuth all share this origin on the mock. The sync-engine checkout inspected during development uses hardcoded Google URLs. For that revision, preload the provided Node fetch adapter in the sync service. It redirects the supported Google requests to the configured loopback origin. The service and dependencies should be installed from the integrated checkout.

```sh
export GMAIL_API_BASE_URL=http://127.0.0.1:7788
export GOOGLE_CLIENT_ID=mock GOOGLE_CLIENT_SECRET=mock
export ULTRAHUMAN_DATA_DIR="$(mktemp -d)"
NODE_OPTIONS="--import=$PWD/packages/gmail-mock/src/loopback-fetch.mjs" npm run dev -w @ultrahuman/server
```

With both processes running, execute this once per fresh sync database to connect the seeded account. It carries the service's own OAuth state into its local callback. This exercises the normal code exchange, userinfo lookup and token store with fake credentials.

```sh
node --input-type=module <<'JS'
const service = 'http://127.0.0.1:7777'
const start = await fetch(service + '/api/accounts/google/start', {method: 'POST'})
const {url} = await start.json()
const callback = new URL('/oauth2/callback', service)
callback.searchParams.set('state', new URL(url).searchParams.get('state'))
callback.searchParams.set('code', 'demo-code')
console.log(await (await fetch(callback)).text())
JS
```

Verified with the concurrent sync-engine checkout, a temporary database, fake OAuth credentials and a 12-thread seed. Its SQLite inbox contained ten threads and its thread-detail route loaded a conversation through the mock.

## Seed and lifecycle

Seed 42 generates 600 threads, 1,017 messages and 14 drafts across the preceding 90 days for `you@example.com`. Personal conversations contain quoted replies. Project mail includes 3–8 participants. Newsletters include styles, tracking pixels and unsubscribe headers. Receipts include HTML tables and occasional one-page PDFs. Other fixtures cover calendar requests with ICS, inline CID PNGs, travel, GitHub, Linear and Slack. Two large newsletters exercise rendering. The seed includes RTL, Unicode, empty and long subjects, archived mail, sent replies, unread, starred and important labels, spam and trash. Six colored user labels include the nested `Work/Clients`.

```sh
npm run dev -w @ultrahuman/gmail-mock -- --user demo@example.com --seed 7 --threads 100 --live 10 --retention 500
npm run dev -w @ultrahuman/gmail-mock -- --persist /tmp/demo-mailbox.json --regenerate
```

`--live N` inserts an incoming unread message every N seconds. `--persist FILE` loads an existing snapshot and atomically replaces it after writes. Use one server per file. `--regenerate` starts a fresh seed even if the file exists. Authenticated `POST /admin/reset` regenerates with the current process's startup options and seed timestamp, expires page tokens, and clears rate buckets. Begin a fresh client backfill after reset.

```ts
import { createGmailMock, seedMailbox } from '@ultrahuman/gmail-mock'

const now = Date.UTC(2026, 4, 1)
const fixture = seedMailbox({ seed: 7, threads: 5, user: 'demo@example.com', now })
const mock = await createGmailMock({ seed: 7, threads: 5, now, port: 0 }).listen()
try {
  const response = await fetch(mock.baseUrl + '/gmail/v1/users/me/profile', {
    headers: { Authorization: 'Bearer demo' },
  })
  console.log(fixture.user, await response.json())
} finally {
  await mock.close()
}
```

`now` accepts epoch milliseconds or a Date. Supplying it fixes both the fixture timeline and the mock mailbox clock. Omitting it anchors the seed at startup and uses wall time for later mail. Instance options also include `historyRetention`, `liveSeconds`, `persist`, and `regenerate`. State, timers, quotas and page cursors belong to each mock instance.

## HTTP contracts

Gmail paths below are relative to `/gmail/v1/users/me/`. The configured mailbox address also works in the user segment.

| Resource | Supported methods | Behavior and fidelity limits |
| --- | --- | --- |
| Profile | GET profile | Address, message/thread totals and current string history ID. |
| Labels | GET/POST labels, GET/PUT/PATCH/DELETE labels/{id} | System and user labels, colors, visibility and counters on get. Deleting a label emits removal history for affected messages. System label definitions are fixed. Color palette validation is permissive. |
| Threads | GET threads, GET/DELETE threads/{id}, POST threads/{id}/{modify,trash,untrash} | Matches individual messages, deduplicates thread IDs and returns chronological members on get. Aggregate labels are the union of member labelIds. The Gmail Thread schema exposes labels through messages. [Thread reference](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.threads) |
| Messages | GET/POST messages, POST messages/{send,import,batchModify}, GET/DELETE messages/{id}, POST messages/{id}/{modify,trash,untrash} | Insert uses POST on the collection. Send stores raw RFC mail in SENT. Drafts and explicit thread IDs are supported. Automatic threading uses reply headers plus normalized subject, with a subject fallback for Re: mail. Import supports internalDateSource=dateHeader. Delivery, classification, spam scanning and Google upload protocols are outside the emulator. |
| Message bodies | GET messages/{id}/attachments/{attachmentId} | Full MIME tree, byte sizes and base64url bytes. Named attachments and bodies over 256 KiB use attachment IDs. The lightweight parser handles nested multipart, UTF-8, common encoded headers, base64 and quoted-printable. Legacy charsets, RFC 2231 parameters, and nested message/rfc822 decoding have limited fidelity. |
| Formats and lists | format=full, metadata, minimal, raw on messages, repeated metadataHeaders, labelIds, includeSpamTrash, maxResults, pageToken | Cursors retain the initial order and omit entries that disappear. At most 4,096 cursor pages are retained per instance. Partial-response fields masks and Gmail indexing delays are omitted. |
| Drafts | GET/POST drafts, GET/PUT/DELETE drafts/{id}, POST drafts/send | Stable draft ID, replacement message ID on edit, sent message on send. |
| History | GET history | Increasing IDs, chronological typed events, repeated historyTypes, labelId and paging. Pages share the first page's high-water mark. A retained change count (default 2,000) models expiration. An unavailable startHistoryId returns 404. Seed mail is the initial snapshot at ID 1. [History reference](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.history/list) |
| Watch | POST watch, POST stop | Watch returns historyId and expiration. Live delivery is visible through history polling. Pub/Sub delivery is stubbed. |
| Batch | POST /batch/gmail/v1 | Up to 100 nested Gmail application/http requests, independent statuses, ordered multipart/mixed response and response-prefixed Content-ID. Parts run sequentially. [Batch reference](https://developers.google.com/workspace/gmail/api/guides/batch) |
| OAuth and userinfo | POST /token, GET /userinfo or /oauth2/v2/userinfo | Form or JSON refresh-token and authorization-code exchange. Fake tokens, presence-only bearer validation, one mailbox. |
| People | GET /v1/people/me/connections, GET /v1/otherContacts | Deterministic contact names, email addresses and pageSize/pageToken. Field masks and incremental contact sync are omitted. |

Search supports AND across bare terms, quoted phrases, negation, from:, to:, subject:, label:, in:, is:, has:attachment, before:, after:, newer_than:, older_than:, and rfc822msgid:. Text matches are case-insensitive substrings. Absolute dates use UTC or epoch seconds. Relative periods use days, 30-day months and 365-day years. Gmail's full search grammar and ranking are outside the subset.

## Fault injection and verification

| Request header | Effect |
| --- | --- |
| X-Mock-Status | 429, 500 or 503 with a Google-shaped error. A 429 includes Retry-After of one second. |
| X-Mock-Latency-Ms | Adds up to 30,000 ms before dispatch. |
| X-Mock-Rate-Limit | Maximum participating requests per one-second fixed window. |
| X-Mock-Bucket | Names a rate-limit bucket. Default is shared within the instance. |

Authenticated API requests accept these headers. In a batch, an outer fault acts on the whole batch. To fail one part, place a header on its nested HTTP request.

```sh
npm run typecheck -w @ultrahuman/gmail-mock
npm test -w @ultrahuman/gmail-mock
```

Tests cover endpoint contracts, history replay against a snapshot, filtered history, watermark consistency during live updates, expired history, MIME attachments, threading, draft replacement, search, stable pagination, mixed-result batches, fault injection, reset and persistence. The package uses Node built-ins and the existing workspace test tooling. All implementation types are package-local. Once the sync engine supports configurable origins for every Google service, its native configuration can replace the preload.
