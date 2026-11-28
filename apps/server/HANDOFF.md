# Sync service handoff

Branch `codex/sync-engine` owns `apps/server`. The service runs independently of Electron and uses the shared core types for accounts, threads, messages, drafts, lists, contacts, modifiers and events. [API.md](API.md) describes every route. [README.md](README.md) covers Google Cloud setup, configuration, startup and live testing.

## Integration and startup

Include the sibling `codex/gmail-mock` branch's `packages/gmail-mock` directory in the integrated workspace. The server declares it as a local dev dependency. From the repo root on Node 22.22+, run `npm install`, then `npm run dev -w @ultrahuman/server`. Commit the regenerated workspace lockfile during integration. The server branch's commits are confined to its app directory. In the isolated development checkout, the test dependency was linked in ignored node_modules from the sibling worktree. A clean temporary checkout containing both packages also passed install, strict typechecking, build and tests.

An empty profile serves `GET /api/health` and `GET /api/accounts` on 127.0.0.1:7777. For production startup use `npm run build -w @ultrahuman/server` and `npm start -w @ultrahuman/server`. Use a dedicated `ULTRAHUMAN_DATA_DIR` for each independent installation. Multiple Gmail accounts share one installation.

### Two-terminal mock demo

Run these commands in separate terminals in the integrated workspace.

```sh
npm run dev -w @ultrahuman/gmail-mock
```

```sh
npm run dev:mock -w @ultrahuman/server
```

The second command selects the mock on port 7788, mock credentials and the demo profile. Complete the fake code exchange once per profile.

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

## Implementation decisions

- **Authentication.** Desktop PKCE S256, one-time state, loopback callback and offline access. Tokens are account-specific files written by atomic rename at mode 0600. Refreshes coalesce. The loopback server checks Host and browser Origin for HTTP and WS. Fastify's structured logs omit request URLs so callback codes stay out of logs.
- **Storage.** A WAL SQLite database holds provider messages, local-only metadata, drafts, contacts, list indexes, sync checkpoints and durable actions. FTS5 indexes metadata immediately and bodies after download. Rebuilding a thread updates its search row and list membership in the same transaction. Page cursors encode the account, list and last sort key. A separate SQLite lock prevents concurrent workers from replaying the same outbox across processes.
- **Sync.** The engine captures a history watermark before backfill, persists each completed page, then catches up from that watermark. Missing history starts a new scan. Stale rows are swept at scan completion. Each account serializes provider replay, thread opens and sync checkpoints. Metadata batches contain up to 40 reads, with pacing and retry backoff. The early-sync endpoint and `Engine.wake` are entry points for a future push receiver.
- **Drafts and actions.** The renderer sees a projection of provider state plus pending FIFO actions. A permanent rejection removes that action from the projection. Later edits and provider updates survive. The queue checkpoints each accepted target in a multi-target action. Adjacent unsent saves and repeated flag settings coalesce. New drafts get a synthetic thread until Gmail assigns one. Open a Gmail-originated draft thread to hydrate its compose record.
- **Sending.** Nodemailer builds RFC mail with Bcc, stable operation-specific Message-ID, In-Reply-To, References and attachment bytes from the local cache. A saved provider draft uses Gmail's atomic drafts.send operation. The direct send path uses messages.send. Retries check for the operation's Message-ID before sending again. Gmail search indexing and network failures still leave a delivery-acknowledgement ambiguity. [Gmail drafts.send](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.drafts/send)
- **Time-based actions.** Snooze return applies INBOX and UNREAD together. Conditional reminders snapshot the message IDs present at creation. Due jobs are persisted and processed when the service runs, including after restart. The explicit API contract uses last-message order for all lists, separate local reminder metadata and a notification event. These choices differ from the hidden trigger-message and soonest-first presentation described in spec 09. The app process must be running to deliver at the scheduled instant.
- **Contacts and search.** Header interactions deduplicate by account/message/address. Ranking weights outgoing counts fourfold and decays with elapsed time. People imports include both connections and other contacts. Search merges chronological, deduplicated Gmail hits with local FTS pages. Cached results are returned with `partial:true` if the remote merge fails.
- **Provider boundary.** `src/types.ts` defines the internal `MailProvider`, page, replay context and replay-result interfaces. Gmail is the implemented provider. Google service origins and auth endpoints are configurable. Streamed attachment downloads are decoded incrementally into private temporary files, then renamed into the cache. CID lookups and draft uploads use the same account-scoped cache.

## Verification and boundaries

The default suite passed 33 tests (16 of them review regression tests in `test/review.test.ts`), including real HTTP traffic against an ephemeral seeded Gmail emulator. It covers OAuth state/refresh/permissions, history expiry and deletion, restart recovery, partial replay, WebSockets, list and split membership, keyset paging, FTS, remote search, scheduler timers, contacts, attachments and MIME parsing. Both dev commands started with an empty profile. A separate two-process demo completed the callback, populated the inbox and fetched thread bodies. The compiled server also served health and accounts. The opt-in live Gmail test was skipped. Actual Google consent, live quota behavior and mailbox delivery remain unverified.

- Gmail metadata can omit MIME parts. Attachment names and bodies become fully searchable when a thread is opened. Local search supports terms, quoted phrases, negation, common header/label/attachment filters and date bounds. Gmail handles its broader grammar when remote search is enabled. The split query evaluator supports the local subset. The integration branch can consolidate query parsing with the sibling core search library.
- Unsubscribe handles mailto List-Unsubscribe headers. HTTPS-only subscription management, Pub/Sub registration, provider aliases beyond the primary address, Outlook and IMAP are outside the implemented provider surface.
- Full-text and list pages describe the portion of the mailbox synced so far. Search merge state is short-lived and can be rebuilt from Gmail after a restart. WebSocket clients should reload visible state after a disconnect.
- The service is intended for a trusted local user. Mail and attachments are stored as ordinary private files. Cache eviction and account removal are follow-up work.

## Shared contract proposals

No core files were edited. Consider adding `unreadCount?: number` and `partial?: boolean` to `ListPage`, and a named `{id:string}` response for enqueue operations. The current API returns these structurally compatible extensions. Conditional scheduled sends would need an abort-on-reply field on `Draft` or the scheduling modifier if the renderer adopts that feature from spec 09.

## Spec availability

The final review included the corpus schema and the published search (07) and scheduling (09) specs. The main checkout had not yet published 08-data-model-sync, 10-split-inbox-automation or 17-labels-folders-move. For those areas this implementation follows the shared types, the requested behavior and the available corpus.

## 2026-11-28 · Cached reader and local draft sharing

UX-071 serves a complete cached thread from SQLite while incremental sync holds the account lane. Both paths return the same transactional optimistic projection. Synthetic threads, missing bodies and unresolved provider draft links still use the lane. The held-sync regression covers a pending star, a body download and draft import. Its service read budget is 100 ms. End-to-end browser render latency was outside this verification.

UX-018 adds account-scoped draft share and unshare routes, SQLite ACLs, per-draft status in thread detail and list projections, and post-commit WebSocket invalidation. Each account can share one draft per conversation. The ACL follows the local draft through provider thread assignment. Core adds DraftShareState, ShareDraftRequest, UnshareDraftRequest, DraftShareResponse and ThreadMeta.draftShares. [Client contract and examples](HANDOFF-SHARE.md)

Repository typecheck passed before both commits. The server suite passed 55 tests after UX-071 and 59 after UX-018. The final repository suite passed 632 tests. The opt-in live Gmail test was skipped in each run. Tests used isolated profiles and ephemeral HTTP listeners.

The client owns the Compose toggle, share dialog, confirmation, toasts and renderer link handling. The generated URL uses the local account as its team namespace. Participant state is local to this installation. All tracked changes are in the server, core types and contracts.
