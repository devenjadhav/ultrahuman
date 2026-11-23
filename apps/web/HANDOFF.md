# Renderer data layer

Run from the repository root with Node 22.

```sh
npm install
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
npm run typecheck -w @ultrahuman/web
npm test -w @ultrahuman/web
npm run build -w @ultrahuman/web
```

Open `http://localhost:5173/0/inbox`. The fake has one mailbox, 50 threads and 12 rows per page. Opening a row shows its messages. The in-process transport resets on reload. For the local service omit the fake flag. Boot resolves the REST origin through Electron's `NativeApi.getServerBaseUrl()`, then `VITE_ULTRAHUMAN_SERVER_URL`, then loopback port 7777. The production server hosting the web assets should serve index.html for renderer deep links.

## Ownership and lifetime

`App.tsx` contains the replaceable debug shell. Its providers expose one `Runtime` per renderer and one active account ID per account subtree. The runtime owns the HTTP client, event bus, account list, modifier manager and a Zustand vanilla store per mailbox. Account indices address the sorted account tabs. Provider IDs address the API and entities. Two mailboxes can use the same provider thread ID safely.

The sync service owns durable mail, drafts and provider replay. The renderer retains pages, summaries, messages, contacts, labels, splits, snippets, editor state, focus and selection in memory. Only theme, last list by account and pane widths go into localStorage under `ultrahuman.ui`. Change these through `preferences.setState`. Theme changes update the body classes immediately.

`data/api/client.ts` shares in-flight GETs by URL and counts readers. Unmount aborts a consumer's wait and cancels its network request once the last reader leaves. Each attempt has an eight-second timeout. Transient transport and server failures allow two additional GET attempts. POSTs run once. HTTP failures carry an `ApiError.status`.

`data/events.ts` connects to the service, sends a heartbeat every 30 seconds and retries disconnections with exponential backoff capped at 30 seconds. The runtime refreshes affected cached lists to their loaded page depth and refreshes hydrated thread details. Reconnect also reconciles queued job status. Supply the third `Runtime` constructor argument to override notification delivery. The default calls the desktop preload or uses an already-authorized browser Notification.

## Hook surface

Import from `src/data/hooks`. Hooks with an implicit mailbox use `AccountContext`. Mount that context around row, compose and sidebar portals. The debug shell demonstrates the providers.

| Hook | Returned data and actions |
| --- | --- |
| `useAccounts()` | Accounts in tab order. Boot owns fetching and account-change events. |
| `useLabels(accountId)`, `useCatalog(accountId)` | Provider labels, or an object containing splits and snippets. |
| `useList(accountId, listId)` | Ordered `ids`, loaded `pages`, opaque next `cursor`, estimated `total`, `unreadCount`, `loaded`, `pending`, `error`, `departing`, `anchor`, `getThreadAt(index)`, `loadMore()`, `refresh()`, `setAnchor(offset)`, `onRangeEnd(lastVisibleIndex)`. |
| `useThreadRow(id, accountId?)` | Reactive row selector. A row subscribes to its own thread reference. |
| `useThread(accountId, id, markRead = true)` | Cached summary immediately, then thread with messages. Pass false for preview without a mark-read action. |
| `useMessageBody(id)` | Message including available body fields. Mount beneath a thread. Detail fetching hydrates bodies at thread granularity in the current service. Sanitize HTML through mail-render before displaying it. |
| `useSearch(q)` | A paginated list result. The query debounces for 180 ms. |
| `useContactsAutocomplete(q)` | Debounced contacts in server order. |
| `useDraft(id)` | `draft`, `save(completeDraft)`, `flush()`. Edits update immediately. A 400 ms debounce coalesces edits and per-draft writers serialize submissions. Unmount flushes the editor. Await flush before sending. |
| `useSelection(listId)` | `selected` as a set of IDs, `toggle(id)`, `selectRange(toId)`, `clear()`. Range selects loaded rows from the selection anchor or keyboard cursor. |
| `useKeyboardCursor(listId)` | `focus` as an index and `setFocus(index)`. The hook prefetches the next row's thread detail without marking it read. |
| `useUnreadCounts()`, `useSyncStatus()` | Counts keyed by label ID and cached ListId, and the active mailbox sync status. List counts use the service's aggregate when available and otherwise count loaded matching rows. |
| `useDispatchModifier()`, `useErrorToast()` | Bound dispatch function and a mailbox-scoped `{error, dismiss}` for the toast surface. |

A virtualizer should use `ids.length` for the loaded row count and the thread ID as its item key. `total` can exceed the loaded length. Pass the last visible index to `onRangeEnd` to start fetching within five rows of the boundary. The list stores a numeric scroll offset in `anchor`. Restore the offset on re-entry. The cursor follows thread identity through page refreshes.

```tsx
const list = useList(accountId, listId)
const cursor = useKeyboardCursor(listId)
const selection = useSelection(listId)
const dispatchModifier = useDispatchModifier()

function archiveSelection() {
  const focused = list.getThreadAt(cursor.focus)
  const threadIds = selection.selected.size
    ? [...selection.selected]
    : focused ? [focused.id] : []
  if (!threadIds.length) return
  return dispatchModifier({
    type: 'modifyLabels', accountId, threadIds, add: [], remove: ['INBOX'],
  })
}
```

One dispatch with several IDs submits one modifier. Apply the departing animation while `list.departing.has(id)` is true. Archive and snooze advance focus to the next surviving row immediately, falling back to the previous row at the end. A 500 ms retention period allows the 200 ms exit transform described in spec 03. Undo cancels a pending removal or reinserts by last message time. To implement an Undo button, retain the returned ticket, check `ticket.canUndo` and call `ticket.undo()` within eight seconds. `submitted` resolves to the service job ID or undefined on submission failure. Server terminal status arrives independently.

The mailbox applies pending thread operations in order over a baseline. Failure removes the failed projection and preserves later changes. The service can send job status before the HTTP acknowledgment, so the modifier manager buffers early statuses. The checkout lacks the shared projection helpers. `data/local-rules.ts` implements the renderer projection and is also used by the fake.

## Routes

`parseRoute`, `href`, `navigate`, `useRoute` and `closeThread` are in `data/router.ts`. Account routes cover inbox, inbox splits, lists, thread overlays, search and calendar. Settings and compose have top-level routes. Search serializes to a query parameter and accepts an encoded path query as an alias. Opening a thread saves its background URL in history state. Moving between threads replaces that overlay entry. Close returns to the originating list, or to inbox for a direct thread link.

```tsx
navigate({kind: 'list', accountIndex: 0, listId: 'split:team'})
navigate({kind: 'thread', accountIndex: 0, threadId: thread.id})
closeThread()
```

## Service contract

All path construction lives in `src/data/api/endpoints.ts`. The service under development on `codex/sync-engine` supplied the concrete draft queue and thread-body behavior. The debug shell was smoke-tested in headless Chrome against both the in-memory fixture and the sibling service with a temporary seeded SQLite store.

| Method | Route | Payload |
| --- | --- | --- |
| GET | `/api/accounts` | Account array |
| GET | `/api/:account/lists/:listId?cursor=` | ListPage with optional aggregate unreadCount |
| GET | `/api/:account/search?q=&cursor=` | ListPage |
| GET | `/api/:account/threads/:id` | Thread with messages and available bodies |
| GET | `/api/:account/attachments/:messageId/:attachmentId` | Attachment bytes, use the URL builder |
| POST | `/api/:account/modifiers` | Modifier in, job ID object out. Autosave uses saveDraft here for job tracking. |
| GET | `/api/modifiers/:id` | QueuedModifier |
| GET | `/api/:account/drafts`, `/labels`, `/splits`, `/snippets` (each account scoped) | Corresponding entity arrays |
| GET | `/api/:account/contacts?q=` | Ranked Contact array |
| GET | `/api/:account/sync` | SyncStatus |
| WS | `/events` | JSON ServerEvent frames |

**Integration limits.** The fake exercises renderer flows and simple text search. Provider delivery, Gmail query operators, attachment bytes, split rule evaluation and replay durability belong to the service. Undo supports invertible mailbox edits. Unsubscribe, permanent deletion, label creation and send have no general inverse in the shared union. When a thread has only a summary, label inverses use its aggregate labels. Hydrated threads retain per-message label precision. The renderer keeps selection over loaded IDs. A sort-cutoff bulk action over unloaded mail would need a service operation. A connected provider and an Electron window still require integration testing.

**Shared types.** No shared files changed. Propose adding optional `unreadCount` to ListPage, which the service already emits. A server-side bulk-selection target and a queue cancellation result type would support long-running bulk operations and richer undo.

**Spec reconciliation.** Spec 03 supplied the sticky-row timing. The route table follows the requested fallback IA. During implementation the main checkout had not published specs 00 or 08, and the sibling service had not published API.md. Compare these as they land.
