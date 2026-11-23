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
