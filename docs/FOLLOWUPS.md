# Follow-ups (from reviews)

## apps/server (from security/correctness review, 2026-11-23)
- Snoozed thread receiving a new message: provider re-adds INBOX → currently listed in both `inbox` and `snoozed`. Superhuman wakes the thread. Decide and implement in `membership()`/sync.
- Cap stored body size (text parts >256 KiB are hydrated fully into SQLite JSON + FTS). Stream attachment uploads to the cache file instead of buffering 32 MiB.
- `unsubscribe` send lacks Message-ID dedupe on retry (unlike `sendDraft`).
- Stuck snooze: if the wake `modifyLabels` fails permanently (thread deleted remotely), the thread stays in `snoozed`.
- History 400 with a page token triggers a full rescan; reset `cp.page` and restart from the retained watermark instead.
- `Gmail.draftId()` interpolates the raw Message-ID header into a Gmail `q=` (perf only).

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

## Bugs found by the E2E harness (2026-11-23) — assign after the ui-adoption pass merges
- Shift+U / Shift+I conflict: commands catalog binds them to read/unread but spec 06 assigns them to Unread/Important filters and `u` to toggle read. Align with spec 06 (owner: commands).
- Sender highlighting: `from:` searches pass the whole operator expression to the row's substring matcher; use search's `HighlightedText`/`highlightTerms` (owner: thread-list + search).
- Enter on a focused split tab (e.g. "Important") opens the highlighted conversation instead of activating the tab (owner: split-inbox/thread-list).
- Send Later custom-date input has no visible area so it cannot be filled (owner: commands picker / compose).
- Accessibility (axe): resizable pane separator lacks `aria-valuenow` (shell); contrast violations on options/schedule/reminder controls (ui-kit tokens usage); nested interactive controls in options; positive tabindex values on recipient/editor/action controls (compose).
- `E2E_RECHECK=1 npm run test:e2e -- --grep 'Shift\+U|from operator|axe '` re-runs the underlying assertions; remove the matching `test.fixme` entries when fixed.
