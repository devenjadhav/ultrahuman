# Ultrahuman

A from-scratch, 1:1 clone of the [Superhuman](https://superhuman.com) email client, built for one person's daily use and as a base for layering custom features and data sources on top of a mail client that is fully local.

Everything runs on your machine: an Electron shell (`apps/desktop`) hosts a React renderer (`apps/web`) that talks to a local Node sync service (`apps/server`), which mirrors your Gmail into SQLite. Nothing leaves the machine except calls to Google's own APIs.

> **Status (2026-11-29): development is paused.** The app is feature-complete for daily Gmail use in a browser (inbox, splits, reader, compose, search, snooze/reminders/send-later, labels, contacts, calendar, settings, command palette, full keyboard map, Snow/Carbon and Light/Dark Origin themes) and has been the author's daily driver since 2026-11-24. Desktop packaging exists but is untested on macOS; AI features and team/multiplayer features are out of scope. See [Status](#status-at-pause) below and `docs/FOLLOWUPS.md`.

| Light Origin inbox | Dark Origin thread |
| --- | --- |
| ![Inbox, light theme](e2e/__screenshots__/light-inbox.png) | ![Thread, dark theme](e2e/__screenshots__/dark-thread.png) |

Screenshots are the Playwright visual baselines, rendered against the bundled Gmail emulator's fixture mailbox.

## Why

Superhuman is fast because it is local-first: a SQLite mirror of the mailbox, optimistic "modifiers" that apply instantly and reconcile later, prefetching, and a keyboard-first UI with a command palette. Ultrahuman reproduces that shape without a hosted backend, so the mailbox, the search index and the API are yours to script against. The local HTTP/WebSocket API is the hook for personal tooling.

## Architecture

```
┌──────────────────────────── Electron (apps/desktop) ────────────────────────────┐
│  main process: windows, native tab bar (one tab per account), app menu,         │
│  notifications + dock badge, mailto:/ultrahuman:// handlers, OAuth loopback,    │
│  spawns the server as a child process, loads apps/web in WebContentsViews      │
└──────────────┬─────────────────────────────────────────────────────┬───────────┘
               │ http://127.0.0.1:7777 (REST) + ws:// (events)         │ IPC (preload "NativeApi")
┌──────────────▼───────────────── apps/server ─────────────┐   ┌──────▼──────── apps/web ─────────┐
│ Node 22 + TypeScript                                       │   │ React 18 + Vite + TypeScript      │
│ • accounts + OAuth2 (Google; provider abstraction)         │   │ • Superhuman UI 1:1 (docs/spec)   │
│ • sync engine: backfill, Gmail history delta, labels,      │   │ • keyboard-first: shortcut engine,│
│   contacts frecency, calendar                              │   │   command palette (⌘K)            │
│ • SQLite via better-sqlite3 (+FTS5): threads, messages,    │   │ • local-first reads via REST,     │
│   labels, contacts, lists, modifiers, meta                 │   │   optimistic writes (modifiers)   │
│ • modifiers queue: optimistic ops replayed with retry      │   │ • realtime via WS events          │
│ • scheduler: snooze / reminders / send later               │   │ • runs in a plain browser too     │
│ • search: FTS5 + Gmail server search merge                 │   └──────────────────────────────────┘
│ • REST + WS API, also the hook for personal tooling        │
└────────────────────────────────────────────────────────────┘
```

Key decisions (details in `docs/ARCHITECTURE.md`):

- **The sync service is a separate Node process**, not Electron's main process: native SQLite without ABI rebuilds, headless use from scripts and cron, and a stable local API.
- **Gmail-shaped domain model** in `packages/core` (labels, threads, messages, history ids). Other providers would normalise into it.
- **Optimistic modifiers** exactly like Superhuman: the UI applies the change in the same frame, the server persists and replays, WebSocket events confirm or revert.
- **Fidelity from source.** Visuals, copy, timings and behaviour come from `docs/spec/*`, which were reverse-engineered from the real Superhuman web bundle. `packages/ui` reproduces the `--origin-*` design tokens and both theme families.

## Repository layout

```
apps/
  server/        local sync service: OAuth, Gmail sync, SQLite + FTS5, HTTP/WS API
  web/           the React renderer (thread list, split inbox, reader, compose, search,
                 settings, onboarding, contacts, calendar, command palette, shortcuts help)
  desktop/       Electron shell: windows, account tabs, menus, notifications, badge,
                 mailto: / ultrahuman:// deep links, server supervisor, packaging
packages/
  core/          shared domain types and pure libraries (dates, snooze presets,
                 shortcut engine, query parsing, list ids)
  mail-render/   HTML email sanitisation, quote and signature detection, cid: inline
                 images, remote-image blocking, dark-mode transforms, text extraction
  ui/            design tokens, themes (Snow / Carbon, Light / Dark Origin), fonts,
                 primitives (Dialog, Tooltip, Key, MessageBar, Dropdown, GenericList, ...)
  gmail-mock/    a Gmail + People + Calendar API emulator with a seeded fixture mailbox,
                 used by the demo stack, the unit tests and the E2E suite
e2e/             Playwright suite: boots gmail-mock + server + web, runs functional,
                 visual (@visual) and accessibility (axe) checks
docs/
  ARCHITECTURE.md, CONTRACTS.md (API and types), GETTING-STARTED.md, PLAN.md,
  FOLLOWUPS.md (known gaps), FIDELITY-AUDIT.md, UX-STANDARDS.md, AGENT-GUIDE.md
  spec/          19 reverse-engineered Superhuman specs (00–18) + tokens.css/json + shortcuts.json
  ux-loop/       FIXER.md / VERIFIER.md: the procedures of the automated UX polish loop
```

Every app and package also carries a `HANDOFF.md` describing its public API, decisions and known gaps.

## Getting started

Prerequisites: Node 22.x (`.nvmrc`) and npm 10. Linux or macOS. The E2E suite needs Chromium via Playwright and, on headless Linux, `xvfb-run`.

```sh
npm install
npm run typecheck && npm test        # all workspaces: ~740 unit tests
```

### 1. Try it without credentials (Gmail emulator)

```sh
npm run dev:all        # gmail-mock :7788, server :7777 (demo profile), web :5173
```

Connect the seeded demo mailbox once (fake OAuth against the emulator):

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

Open http://localhost:5173/0/inbox. Keyboard: `j`/`k` move, `Enter` open, `Escape` back, `e` done, `#` trash, `s` star, `h` remind/snooze, `l` label, `v` move, `x` select, `c` compose, `r`/`a`/`f` reply, reply all, forward, `/` search, `?` shortcuts, `⌘K` command palette, `Tab`/`Shift+Tab` next or previous split.

A quick look at the UI with no stack at all: `VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web` serves the renderer on an in-memory fake data layer.

### 2. Connect your real Gmail

1. In Google Cloud, create a project and enable the **Gmail API**, **People API** and **Google Calendar API**.
2. Configure the OAuth consent screen (External, Testing, add your mailbox as a test user). Scopes: `https://mail.google.com/`, userinfo email/profile, contacts.readonly, contacts.other.readonly, gmail.settings.basic, calendar.
3. Create an OAuth client of type **Desktop app** and put its ID and secret in `apps/server/.env` (see `apps/server/.env.example`). The file is gitignored.
4. Run `npm run dev:server` and `npm run dev:web`, then add the account from the app's onboarding screen or with `curl -X POST http://127.0.0.1:7777/api/accounts/google/start` and open the returned URL.

Mail, attachments and tokens live under `~/.ultrahuman/` (tokens are mode 0600). The service binds to IPv4 loopback only. `ULTRAHUMAN_DATA_DIR`, `ULTRAHUMAN_PORT` and `ULTRAHUMAN_POLL_MS` are the main knobs; `apps/server/README.md` documents the rest, including the live-Gmail smoke test.

For daily use, serve the production build rather than the dev server: `npm run build -w @ultrahuman/web && (cd apps/web && npx vite preview --port 5173)`.

### 3. Desktop app

```sh
npm run build -w @ultrahuman/server
npm run dev -w @ultrahuman/desktop                     # Electron, spawns the server
ULTRAHUMAN_WEB_URL=1 npm run dev -w @ultrahuman/desktop   # Electron hosting the web dev server
npm run dist -w @ultrahuman/desktop -- --mac           # DMG (run on macOS)
```

`apps/desktop/HANDOFF.md` covers the server supervisor, session restore, deep links and packaging. Packaging was exercised on Linux only.

## Development

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript strict across all workspaces |
| `npm test` | Vitest unit tests across all workspaces (one live-Gmail test is skipped without credentials) |
| `npm run test:e2e -- --grep @smoke` | Quick Playwright smoke against the emulator stack |
| `xvfb-run -a npm run test:e2e` | Full E2E suite: functional, `@visual` baselines in `e2e/__screenshots__`, axe accessibility |
| `npm run test:e2e:update` | Regenerate visual baselines |
| `npm run build` | Build every workspace |
| `npm run dev:all` | Emulator + server (mock credentials) + web dev server |

CI (`.github/workflows/e2e.yml`) runs the full E2E suite on every push and pull request and uploads Playwright diagnostics.

The fidelity bar for any UI change is `docs/UX-STANDARDS.md`: do what Superhuman does, cite the spec section or extracted CSS/JS line for every value, both theme families at 1440×900 and 1280×800, next-frame feedback, Superhuman copy for every error, keyboard first.

## How it was built

1. **Reverse engineering.** The shipped Superhuman macOS app is an Electron shell around a React web app. The web bundle was beautified and indexed, and a set of Claude workflows wrote `docs/spec/00–18`: information architecture, shell layout, tokens and themes, thread list, thread pane, compose, shortcuts and commands, search, data model and sync, snooze/reminders/send-later, split inbox, calendar, contacts, settings and onboarding, the Electron shell, AI features, dialogs and feedback primitives, labels, and team sharing. Each statement cites line ranges in the original bundle. The bundle itself is not part of this repository.
2. **Parallel handoffs.** Foundations and UI surfaces were built by Codex agents, one per branch and git worktree (`codex/*` branches), each owning a single directory and finishing with a `HANDOFF.md` (`docs/AGENT-GUIDE.md`). Claude sessions reviewed and merged, reconciled contracts (`docs/CONTRACTS.md`) and ran security reviews on the mail renderer and the server.
3. **Integration and E2E.** The app shell wired the surfaces together; the Playwright suite drives the emulator stack with functional, visual and accessibility checks.
4. **UX polish loop.** After the first real-Gmail week the UI was judged "underpolished and clunky", so an automated loop ran for five days: a Codex fixer took items from a backlog every 30 minutes (one item per commit, with before/after evidence and spec citations), and a Claude verifier re-measured each claim in an isolated worktree and browser in both themes, merging only what it had checked (`docs/ux-loop/`). About 120 items were verified and merged this way, from the hover action bar and error recovery for every action to a 50× faster thread open during sync.

## Status at pause

Done and in daily use:

- Gmail sync (initial backfill, history delta, labels, contacts, calendar), local FTS5 search merged with Gmail server search, optimistic actions with rollback and Undo, snooze, reminders, send later, split inbox, drafts, attachments, signatures and snippets, settings and onboarding, four appearances, the full Superhuman keyboard map and command palette.
- Error recovery with Superhuman copy and Retry/Undo for list loads, search, reader, star, archive, trash, labels, mute, snooze, reminders, send, save, subject change and discard.
- Performance work against the standard's budgets: prefetching, virtualised list slot reuse, off-thread preparation of large HTML messages, a local-read fast path in the service.

Not done or not verified:

- Desktop packaging and OS integration on macOS and Windows (built and smoke-tested on Linux only).
- Remaining fidelity items and performance residuals (large newsletters still open in roughly 100–160 ms against a 100 ms budget), and the open follow-ups in `docs/FOLLOWUPS.md`.
- AI features (`docs/spec/15`) and team/multiplayer features (`docs/spec/18`) beyond a local-only draft-share ACL. Outlook as a provider.
- The Google OAuth consent screen is expected to be in Testing mode, so refresh tokens expire after seven days until it is published.

## Third-party material

This is a personal, non-commercial project and is not affiliated with or endorsed by Superhuman Labs. The repository contains material whose rights belong to others and which is **not** covered by any licence of this repository:

- `packages/ui/fonts/`: Superhuman's web fonts (Adelle Sans by TypeTogether, and Superhuman's Super Mail Sans and Super Mail Serif). They are commercial typefaces licensed to Superhuman; if you build on this project, supply your own licensed fonts or substitutes in `packages/ui/src/styles/fonts.css`.
- `packages/ui/src/styles/tokens.css` and `docs/spec/tokens.*`: Superhuman's design tokens reproduced verbatim; `docs/spec/*.md`: behavioural specifications written from the shipped bundle, citing its line numbers.
- Illustrations and images under `apps/web/src/components/**/assets` and `preview/` that reproduce Superhuman's onboarding, calendar and Inbox Zero artwork.

Superhuman and the Superhuman logo are trademarks of Superhuman Labs, Inc.

## Licence

No licence file has been added yet.
