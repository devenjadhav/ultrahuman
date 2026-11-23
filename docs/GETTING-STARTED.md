# Getting started

Ultrahuman is a from-scratch clone of Superhuman: an Electron desktop app (`apps/desktop`) hosting a React renderer (`apps/web`) that talks to a local sync service (`apps/server`) which mirrors your Gmail into SQLite. Everything runs on your machine; nothing is sent anywhere except Google's APIs.

## Prerequisites
- Node 22.x (`.nvmrc`), npm 10.
- macOS for the signed desktop build (Linux/Windows builds work but are untested on real OS integrations).

```sh
npm install
npm run typecheck && npm test      # all packages
```

## 1. Try it with the Gmail emulator (no credentials)
```sh
npm run dev:all                    # gmail-mock :7788, server :7777 (demo profile), web :5173
```
Then connect the seeded demo mailbox once (fake OAuth):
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
Open http://localhost:5173/0/inbox. Keyboard: `j/k` move, `enter` open, `escape` back, `e` done, `#` trash, `s` star, `h` remind/snooze, `l` label, `v` move, `x` select, `c` compose, `r`/`a`/`f` reply/reply-all/forward, `/` search, `?` shortcuts, `⌘K` palette.

Quick visual check without the stack: `VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web` (in-memory fake data layer).

## 2. Connect your real Gmail
1. In Google Cloud: create a project, enable **Gmail API**, **People API** (and **Google Calendar API** for the calendar).
2. OAuth consent screen: External, Testing, add your mailbox as a test user. Scopes: `https://mail.google.com/`, userinfo email/profile, contacts.readonly, contacts.other.readonly, `https://www.googleapis.com/auth/calendar`.
3. Create an OAuth client of type **Desktop app**. Put the ID/secret in `apps/server/.env` (see `apps/server/.env.example`).
4. Run the server (`npm run dev:server`) and the web app (`npm run dev:web`), open the app and use **Add account** (or `curl -X POST http://127.0.0.1:7777/api/accounts/google/start` and open the returned URL). Mail syncs into `~/.ultrahuman/`.

Details, env vars and the live smoke test: `apps/server/README.md`.

## 3. Desktop app
```sh
npm run build -w @ultrahuman/server
npm run dev -w @ultrahuman/desktop            # Electron with bundled placeholder, spawns the server
ULTRAHUMAN_WEB_URL=1 npm run dev -w @ultrahuman/desktop   # Electron hosting the web dev server
npm run dist -w @ultrahuman/desktop -- --mac  # DMG (run on macOS; signing/notarization are env-driven)
```
See `apps/desktop/HANDOFF.md` for packaging, deep links (`mailto:`, `ultrahuman://`), and the NativeApi bridge.

## 4. Tests
- Unit: `npm test`
- E2E (mock Gmail → server → web): `npm run test:e2e -- --grep @smoke`; full suite `xvfb-run -a npm run test:e2e`; visual baselines `npm run test:e2e:update`.

## Where things are
- `docs/spec/` — reverse-engineered Superhuman specs (fidelity source of truth)
- `docs/ARCHITECTURE.md`, `docs/CONTRACTS.md` (API/types), `docs/FOLLOWUPS.md` (known gaps/bugs), `docs/FIDELITY-AUDIT.md`
- Each app/package has a `HANDOFF.md` describing its API and decisions.
