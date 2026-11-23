# Renderer shell

The default web entry is the mailbox. This round integrates the UI kit, thread list, reader, composer, command system, search and contacts. The renderer runs in Chromium and in a preload-backed desktop tab.

## Run and verify

Use Node 22 at the repository root.

```sh
npm install
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
```

Open `http://localhost:5173/0/inbox`. For the service-backed mailbox, run `npm run dev:all`. It starts gmail-mock on 7788, the sync service on 7777, and Vite on 5173. Set `ULTRAHUMAN_DATA_DIR` to choose a separate demo profile. The first connection uses the mock OAuth callback documented in [the service README](../../../server/README.md#local-demo-with-the-gmail-emulator).

```sh
npm run typecheck -w @ultrahuman/web
npm test -w @ultrahuman/web
npm run build -w @ultrahuman/web
npm run smoke:web -w @ultrahuman/web
SMOKE_WEB_URL=http://localhost:5173 npm run smoke:web -w @ultrahuman/web
```

The first smoke starts its own fake Vite instance. The second drives an already running, connected demo mailbox. Set `CHROME_BIN` to choose Chromium. Screenshots go to the ignored `apps/web/.smoke/` directory. Both paths ran against headless Chrome. Service verification used an isolated SQLite profile, the real service authorization start and one-time callback, backfill, the virtualized inbox, message hydration, compose and discard. The six standalone feature previews also booted in Chrome.

## Layout and ownership

- `main.tsx` selects the runtime, applies platform classes and imports `@ultrahuman/ui/styles.css` once. The index supplies the critical rem ladder. The UI kit owns fonts, tokens, theme classes and Origin attributes. The shell maps existing Snow/Carbon data preferences to Origin Light/Dark by default. Explicit classic and automatic settings persist in the additional `appearance` preference.
- `App.tsx` binds a mailbox before mounting its providers. Account indices belong to routes. Provider IDs belong to entities and native tabs. Top-level compose and settings routes retain the originating account in history state. Switching mailbox remounts the search and command providers. A completed empty account response mounts `LoginView`. Loading and transport failures have separate states.
- `Workspace.tsx` owns the rail, folder navigation, right pane, footer, resize handles, command subscriptions and draft presentation. Pane widths use `preferences.paneWidths.left/right`. The contact disclosure persists as `contactsCollapsed`. The left pane hosts folder navigation for this personal-mail build. The sidebar is free for a day view when there is no focused sender.
- `views/MailView.tsx` keeps the list mounted under a reader. Thread links remember the background URL. Reader-to-reader moves replace the overlay history entry. The reader supplies the floating Back gutter. The list controller advances focus and scrolls to surviving rows after archive. The shell retains the action ticket when opening the next thread.
- Inline reply, reply-all and forward go through the reader controller and its `renderInlineCompose` slot. The message ID selects the hydrated source for the composer. The shell supplies its popout mount and dismisses the reader slot on completion. New mail opens the draft pane. Shift+C opens the browser popout or calls the native popout API. A dedicated window accepts `?compose=1` and canonicalizes to a stable draft URL. Popout geometry uses the live flex layout and CSS rather than a second mail tree.
- The search controller stays mounted per account. The list header's existing magnifier opens the real SearchBar. Active results use its debounced query, SearchResultHeader and the same virtualized ListView. Opening an instant result commits its background query and records history. Focused sender changes pass through the reader controller ref to ContactPane. Search contact highlighting can also supply the pane.
- `adapters/Layers.tsx` maps shell targets to the kit's existing LayerTarget host. The command provider renders its own palette, help, pickers and hints into its modal target. Its mailbox child portals back into the shell host with React context intact. This accommodates the provider's current fixed DOM contract. UI-kit Dialog owns stacked dialog focus and Escape. `PanelFocus` reuses its focus stack for command panels. `Focus` tracks the primary command scope, publishes the active body region, and makes the workspace inert while command panels are open.
- The settings and calendar views are replacement slots. `SettingsView` receives a section path and return-to-mail callback. `CalendarView` mounts under the current account and route. `LoginView` owns the empty-account sign-in entry until onboarding lands.

## Intent routing

| User action or command | Owner |
| --- | --- |
| J/K, Open, select/range/select-all, start/end, splits, archive, trash, star and read from list | Regional definitions dispatch to ThreadListController. The controller owns paging, row geometry and optimistic tickets. |
| Go to folder, account switch, settings, calendar week, H/L/V pickers, palette and help | CommandSystemProvider supplies the dispatcher, command catalog, frozen picker targets and built-in data/router actions. |
| Message previous/next, expand/collapse, headers, pages, conversation previous/next, Escape and archive | ThreadPaneController handles message state. Shell handles adjacent conversation navigation and completion tickets. Enter on a message expands or replies through the reader. |
| C, Shift+C, R/A/F and shifted reply variants | Shell selects a draft pane, reader slot or popout. ComposeForm owns editing, autosave, send and postponed-send Undo. |
| Search, query submit, history navigation, completion and close | SearchController. SearchBar handles local typing. |
| Compose to contact, Instant Intro and Edit Profile | Addressed draft, reader reply-all seeded with the sender in BCC, or profile settings route. |
| Theme, sidebar, calendar day, folder navigation and focus cycle | Shell preference, view and focus adapters. |
| Editor actions | Entries in `adapters/commands.ts` use the mounted ComposeCommands ref. The editor handles its own iframe and local keys. |
| Future feature intents | Development logs contain the unresolved command ID. |

Toolbar picker calls that explicitly capture row IDs retain the list's local picker implementation. A shared command-provider method accepting explicit target IDs would let those entry points share the global palette.

## Desktop binding

Boot prefers `getAccount()`, then the query account ID, then the first account. The bound mailbox calls `setAccount`. The preload owns zoom and computes `--native-tabbar-height`, including zero in a native compose window. The renderer consumes that value without introducing another zoom listener.

`useNative` derives tab titles and badges from `useUnreadCounts`, mirrors the computed theme and backdrop state, and subscribes to notification clicks, deep links, shortcut help and power events. Runtime notification delivery filters the real service stream by the native tab account and excludes compose windows. Mailto fields become an addressed draft and plain body text is escaped through mail-render. Resume and online call `Runtime.refresh(box)`, `box.sync()` and `modifiers.recover()`. Mock-preload tests exercise binding and navigation. Native-window geometry and OS notification delivery still need desktop acceptance testing.

## Data glue and integration requests

- The service returns a specific 404 for discarding a pristine draft that was never saved. The compose form expects a truthy completion receipt to close. `data/modifiers.ts` now settles that exact discard successfully and returns a local `absent:<draftId>` receipt with Undo disabled. Other submission errors retain the existing rollback behavior. A service-side idempotent discard response would remove this adapter.
- Search needs the provider-backed `remote=1` request and typed `partial` propagation through ListPage, store and hooks. The search header accepts that future field through the list spread. The list still uses its own literal highlighting. A row rendering slot or matched-run contract would let it consume search's term highlighter.
- Export the UI kit's existing `layerTarget` factory publicly. The adapter currently uses the workspace source path. A named rendering slot for command surfaces would let the shell remove the reverse portal.
- Feature-owned copies remain in thread-list (tokens, icons, Avatar), thread-pane (tokens, icons, inline initials and local primitives), command-palette (tokens and icons), contacts (tokens, icons and Avatar), search (tokens and icons), and compose (icons and ContactAvatar, plus an optional development-token import). Preview font assets remain with their owners. Production loads the UI-kit stylesheet through the renderer entry.
- The calendar and onboarding/settings branches are pending. Calendar week titles currently use “Week”. The intro action seeds a first reply. Repeated recipient cycling belongs in the editor's command API. Full account-synced preferences, provider completion highlights, global undo ordering across independent feature queues, and pixel comparison against a running reference client remain integration work.
