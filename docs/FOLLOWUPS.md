# Follow-ups (from reviews)

## apps/server (from security/correctness review, 2026-11-23)
- Snoozed thread receiving a new message: provider re-adds INBOX → currently listed in both `inbox` and `snoozed`. Superhuman wakes the thread. Decide and implement in `membership()`/sync.
- Cap stored body size (text parts >256 KiB are hydrated fully into SQLite JSON + FTS). Stream attachment uploads to the cache file instead of buffering 32 MiB.
- `unsubscribe` send lacks Message-ID dedupe on retry (unlike `sendDraft`).
- Stuck snooze: if the wake `modifyLabels` fails permanently (thread deleted remotely), the thread stays in `snoozed`.
- History 400 with a page token triggers a full rescan; reset `cp.page` and restart from the retained watermark instead.
- `Gmail.draftId()` interpolates the raw Message-ID header into a Gmail `q=` (perf only).
- Sync status flaps between `initial` and `error: "Sync failed. Retrying automatically."` during a large backfill (observed 2026-11-24 on a 4.5k-thread inbox) while progress keeps advancing; engine.ts:875 swallows the cause. Log the underlying error (HTTP status, Gmail reason, backoff delay) at warn level and expose `retryAt`/`attempt` in `/api/:account/sync` so the UI can say "Rate limited, retrying in 30 s" instead of a generic failure.

- Draft sharing (codex/server-fastpath, UX-018 server portion): `store.setDraftShare` hard-codes the renderer origin `http://127.0.0.1:5173` into the share link; derive it from the request origin / a configured renderer URL (Electron serves a different origin), or return a relative path and let the client absolutise it. Client toggle/dialog/toasts still to be wired per `apps/server/HANDOFF-SHARE.md`.

## packages/mail-render
- Add an input size cap (a few MB) at the sync/host layer: parse5 is quadratic on nesting depth (20k divs → 2.2 s) and attribute count (40k attrs → 3.3 s).
- Light-DOM class passthrough: sender `class` survives; hosts must render in a shadow root or iframe (default). Consider prefixing classes `email-`.
- `splitQuotedHtml` returns raw markup; consider a sanitizing wrapper. cid images in `buildReplyQuote` become placeholders — proper fix is re-attaching parts.
- Hosts must never add `allow-popups` to the body iframe sandbox (bypasses link confirmation).
- Compare renderer output against spec 04 once the thread pane lands; measure pixel parity across providers.

## apps/desktop
- Reconcile with `docs/spec/14-electron-shell.md` when it lands (native strip pixel values, menu tree, IPC names).
- macOS/Windows packaging + notarization untested (built on Linux).

## packages/core
- Reconcile date/snooze business rules with spec 09 and key map with spec 06 / `shortcuts.json`.

## Bugs found by the E2E harness (2026-11-23) — fix round merged the same day
- Resolved per spec 06. Shift+U toggles the Unread filter, Shift+I toggles the Gmail Important filter, and U toggles read status. The mailbox E2E suite covers all three.
- Resolved: sender highlighting. `from:`/`to:` values highlight the matching address, free text highlights subject and snippet, and `ListPage.matches` runs are preferred when present (thread-list, 3debd13).
- Resolved: Enter/Space on a focused split tab activates the tab (thread-list, 3debd13).
- Resolved: the Send Later custom-date input is visible and fillable (compose, 3403f27).
- Resolved (axe): pane separators expose role, orientation and value (shell, df3887e); compose tab order without positive tabindex plus schedule/reminder contrast (compose, 3403f27); inbox rows are a grid with one activation target and label chips pass WCAG AA (thread-list, 3debd13). `e2e/axe-known.json` now lists only the reader's `.ThreadLabel` contrast entry.
- Still open: `.ThreadLabel` contrast in the reader (owner: thread-pane; reuse thread-list's label swatches) and a moderate duplicate landmark on `.LeftPane` (shell). `E2E_RECHECK=1 npm run test:e2e -- --grep 'axe thread'` runs the remaining assertion.
