# Architecture

Superhuman itself is an Electron shell that loads a React web app; the web app keeps a local SQLite (FTS5) mirror of the mailbox in a worker, applies actions optimistically through a "modifiers" queue, and syncs with Gmail/Outlook through its backend. Ultrahuman mirrors that shape but keeps everything local:

```
┌──────────────────────────── Electron (apps/desktop) ────────────────────────────┐
│  main process: windows, native tab bar (one tab per account), app menu,         │
│  notifications + dock badge, mailto:/ultrahuman:// handlers, OAuth loopback,    │
│  spawns the server as a child process, loads apps/web in BrowserWindows          │
└──────────────┬─────────────────────────────────────────────────────┬───────────┘
               │ http://127.0.0.1:<port> (REST) + ws:// (events)       │ IPC (preload "NativeApi")
┌──────────────▼───────────────── apps/server ─────────────┐   ┌──────▼──────── apps/web ─────────┐
│ Node 22 + TypeScript                                       │   │ React 18 + Vite + TS              │
│ • accounts + OAuth2 (Google first; provider abstraction)   │   │ • Superhuman UI 1:1 (docs/spec)   │
│ • sync engine: initial backfill, Gmail history.list delta, │   │ • keyboard-first: shortcut engine,│
│   push (watch) later; labels; contacts frecency            │   │   command palette (Cmd+K)         │
│ • SQLite via better-sqlite3 (+FTS5): threads, messages,    │   │ • local-first reads via REST,     │
│   labels, contacts, lists, modifiers, meta (snooze etc.)   │   │   optimistic writes (modifiers)   │
│ • modifiers queue: optimistic ops replayed w/ retry        │   │ • realtime via WS events          │
│ • scheduler: snooze/reminders/send-later                   │   │ • works in a plain browser too    │
│ • search: FTS5 + Gmail server search merge                 │   └──────────────────────────────────┘
│ • REST+WS API — also the hook for personal tooling         │
└────────────────────────────────────────────────────────────┘
```

## Key decisions
- **Server as a separate Node process**, not inside Electron's main: native SQLite without Electron ABI rebuilds, headless use (cron, scripts), and a stable local API for custom tooling.
- **Gmail-shaped domain model** (`packages/core`): labels, threads, messages, history ids. Other providers normalize into it.
- **Optimistic modifiers** exactly like Superhuman: UI applies instantly, server persists & replays, WS confirms or reverts.
- **Fidelity from source**: visuals and behaviors come from `docs/spec/*` (reverse-engineered from the real bundles), `docs/spec/tokens.css` reproduces the real `--origin-*` design tokens; fonts are loaded locally from `packages/ui/fonts` (personal use).
- **Virtual lists** (`ListId` in core): inbox, splits, important/other, starred, snoozed, reminders, done, drafts, sent, scheduled, spam, trash, label:*, search:*.

## API sketch (apps/server)
- `GET  /api/accounts`, `POST /api/accounts/google/start` → OAuth URL, loopback callback
- `GET  /api/:account/lists/:listId?cursor=` → ListPage
- `GET  /api/:account/threads/:id` → Thread with messages (bodies sanitized client-side via mail-render)
- `GET  /api/:account/attachments/:messageId/:attachmentId`
- `POST /api/:account/modifiers` → enqueue Modifier (returns id); `GET /api/modifiers/:id`
- `GET  /api/:account/search?q=` → FTS + server merge
- `GET/POST /api/:account/drafts`, `/snippets`, `/splits`, `/labels`, `/contacts?q=`
- `WS   /events` → ServerEvent stream
