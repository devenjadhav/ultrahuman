# Renderer shell

The default web entry mounts the mailbox, reader, compose, search, contacts, settings, onboarding and calendar. All feature slots from the original shell plan have implementations. Browser and Electron renderers use the same React entry.

## F16 pane accessibility and settings reconciliation

- Each focusable vertical separator identifies its pane with `aria-controls` and announces the rendered border-box width in pixels. A `ResizeObserver` tracks viewport and flex layout changes. The folder pane allows 300–416 px and the right sidebar allows 260–423 px. ArrowLeft and ArrowRight move the divider in the direction pressed in 8 px steps. After a user resize, the content pane yields space to the sidebar down to its own minimum width.
- The shell copies the prior global theme into accounts missing a theme on the first nonempty account load. The persisted `accountThemesMigrated` flag records completion. The settings module owns the live `appearance` value, which Classic Carbon dialogs read after account refreshes. Kit dialogs continue to receive keys at `document`, where the shell also stops propagation to mailbox shortcuts on `window`.
- The merged baseline passed typecheck and all 190 web tests before edits. The final web build, typecheck and all 191 tests passed, including the Classic Carbon regression. Chromium `smoke:web` verified pointer resizing to both minima, keyboard steps, upper bounds, and agreement between announced and rendered widths, including a 960 px viewport.
- `E2E_RECHECK=1 npm run test:e2e -- --grep 'axe '` reported zero separator violations. The three strict checks still fail on the serious targets below. All match the remaining entries in `e2e/axe-known.json`. The reports are generated at `e2e/results/presentation-axe-<surface>/axe.json`.

| Surface | Remaining serious axe targets |
| --- | --- |
| Inbox | 21 label contrast targets and 27 rows with nested interactive controls |
| Thread | 1 label contrast target |
| Compose | 2 button contrast targets and 12 positive tab indices |

## Run and verify

Use Node 22 at the repository root.

```sh
npm install
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
```

Open `http://localhost:5173/0/inbox`. In fake mode, Add Account opens a local consent window. Approving it creates a separate, initially empty fake mailbox. Settings and catalogs persist in browser storage. Demo mail and calendar mutations live in memory.

For the service-backed app, run `npm run dev:all`. It starts gmail-mock on 7788, the sync service on 7777 and Vite on 5173. Set `ULTRAHUMAN_DATA_DIR` to choose a separate profile. On a fresh profile, click **Sign in with Google** and complete the emulator callback with the state from that sign-in attempt. Account setup, the tutorial and the inbox follow the service account event. The service README describes the callback and the separate real Google configuration. [Service setup](../../../server/README.md#local-demo-with-the-gmail-emulator)

```sh
npm run typecheck -w @ultrahuman/web
npm test -w @ultrahuman/web
npm run build -w @ultrahuman/web
npm run smoke:web -w @ultrahuman/web
SMOKE_WEB_URL=http://localhost:5173 npm run smoke:web -w @ultrahuman/web
npm run typecheck -w @ultrahuman/desktop
npm test -w @ultrahuman/desktop
```

The default smoke starts a fake Vite instance. The external-URL variant drives a running mailbox with synced inbox mail. Set `CHROME_BIN` to choose Chromium. Screenshots go to the ignored `apps/web/.smoke/` directory.

## Layout, routes and focus

- `main.tsx` selects the runtime, applies platform classes and imports the kit's fonts, tokens and base CSS once via `@ultrahuman/ui/styles.css`. The index supplies the critical rem ladder. The kit applies the initial theme before React mounts. The settings surface then owns the active account's six-value theme and native theme updates. The shell migrates a prior global `appearance` preference to existing accounts that have no explicit theme.
- `App.tsx` mounts `FirstRunGate` under the data runtime. A successful empty response or zero locally visible accounts shows `LogIn`. Loading and transport failures have separate states. The feature owns consent, setup resumption and the tutorial. The shell mounts the checklist in the first visible mailbox.
- The account provider uses opaque account IDs. Numeric URLs use raw service indices to match the settings panel's navigation. Choosers and numbered shortcuts present `settings.visibleAccounts()` in local order. Selection resolves that ID back to its service index. Reordering preserves the identity of the open mailbox. Confirmed sign-out hides the account in local settings, chooses a surviving account or returns to login. Credentials and background sync remain on the service under the settings contract.
- `Workspace.tsx` owns the rail, folders, footer, resize handles and command subscriptions. Widths persist in `preferences.paneWidths.left/right`. Contact disclosure persists in `contactsCollapsed`. The active reader message supplies the contact sender.
- `MailView` keeps the list mounted below an open reader. Thread navigation remembers the background list and its scroll. Reader-to-reader moves replace the thread history entry. The list controller advances to surviving rows after archive. The shell retains the undo ticket. Inline replies, reply-all and forwards mount through `renderInlineCompose` with the hydrated message. Shift+C opens a browser popout or a native compose window. A dedicated window accepts `?compose=1` and canonicalizes to a stable draft URL.
- The search provider stays mounted per mailbox. The list magnifier and search commands open `SearchBar`. Results mount `SearchResultHeader` and the same virtualized list for `search:<query>`. Opening an instant result records history and a background query.
- `SettingsView` keeps `SettingsSurface` mounted in the positioned right pane for native binding, badge and theme updates. `SettingsGear` opens the sidebar menu. `/settings/<section>` opens the feature dialog over the existing mail surface. Escape returns to the menu and then to the originating URL. The shell temporarily exposes a collapsed sidebar while settings is open and suspends mailbox accelerators.
- `CalendarView` mounts `SeeYourWeekPage` on `/:index/calendar/week|day?date=YYYY-MM-DD`. The routed controller handles period changes, picker dates, today and creation. Day view overlays the mail surface. The shell retains the originating mail route, draft or conversation and supplies subject and participants to instant event creation. Calendar settings opened from a calendar route retain its displayed date in the background.
- `adapters/Layers.tsx` uses the kit's existing LayerTarget. The command provider renders its palette, help, pickers and hints into the modal target. Its mailbox child portals back into the shell while preserving React context. Kit Dialog and PanelFocus share the dialog focus stack. `Focus` publishes the active body region and makes the workspace inert while command panels are open.

## Intent routing

| Action or command | Owner |
| --- | --- |
| J/K, Open, select/range/select-all, splits, archive, trash, star and read in a list | ThreadListController handles cursor, paging and optimistic tickets. |
| Folder navigation, H/L/V pickers, palette and shortcuts help | CommandSystemProvider handles shortcuts, frozen target IDs and built-in actions. |
| Message navigation, expand/collapse, headers, pages and conversation actions | ThreadPaneController owns message state. The shell handles adjacent conversations and completion tickets. |
| C, Shift+C, R/A/F, shifted replies and editor commands | The shell chooses a draft pane, reader slot or popout. ComposeForm owns editing, autosave, send and Undo. |
| Search, submit, previous/next suggestion and close | SearchController and SearchBar. |
| Compose to contact, Instant Intro and Edit Profile | Addressed draft, reader reply-all with sender in BCC, or profile settings. |
| Settings, theme, account, alias, signature, notification, split and tutorial commands | `adapters/settings.ts` maps catalog IDs to the settings controller, theme intent and per-account settings. Numbered account switches use visible accounts. Add Account and Sign Out open their respective dialogs. |
| Open Week/Day, previous/next period, Today, Jump to Date, Create Event and Close Week | `adapters/calendar.ts` routes to the same CalendarController rendered by the page. The command time picker supplies an instant for conversion in the calendar's zone. |
| Share Availability | The shell opens the provider-backed selection dialog, passes recipient emails and inserts the selected HTML and plain text through the draft editor. Calendar-originated offers can create a new draft. |
| Sidebar, folder panel and focus cycle | Shell preference and focus adapters. Development builds log unresolved intents. |

## Calendar and compose contracts

The page, invitation cards and scheduling dialog share an account provider. Fake mode uses FakeCalendarProvider. Service mode uses GoogleCalendarProvider with the runtime base URL and a browser-safe fetch callback. The shared invalidation hook subscribes to calendar changes. The service still needs the Google Calendar proxy, scopes and event described in the calendar handoff. [Calendar handoff](../components/calendar/HANDOFF.md)

- The reader currently exports a thread-level React slot, a display-only invite model and an RSVP callback. `adapters/InviteCards.tsx` mounts from `renderNudge`, resolves attachment URLs with the reader's existing helper and portals each rich CalendarInvite into its expanded message. It honors forwarded-message and size checks. The reader fallback remains available until the richer card mounts. Request a typed message-level `renderCalendarInvite({message, ics})` slot at the existing invite position to eliminate the second attachment read and DOM lookup.
- Compose exposes `focusBody` and snippet selection. `adapters/availability.tsx` uses Squire's existing paste path for insertion at the current selection, editor undo, sanitation and autosave. It supplies HTML and text without using the system clipboard. The shell relays the availability shortcut from the isolated editor document. Request a typed `ComposeCommands.insertHtml(html, text)` and an iframe scheduling-intent callback. The compose host supplies settings signatures per alias and the include-on-replies flag. Default alias selection and reminder defaults still require owner adoption.
- The provider constructor accepts an injected fetch function. Its current default calls browser fetch as an instance method, which Chromium rejects with “Illegal invocation”. The shell supplies a wrapper until the provider default is updated. Hosted booking links require the booking API described in the calendar handoff.

## Desktop

Boot prefers `NativeApi.getAccount()`, then the query account ID, then the first visible mailbox. The tab-strip plus opens an explicitly marked `?addAccount=1` tab. Its chooser binds the tab only after a selection. Regular cold starts still use the default mailbox. The typed desktop link parser accepts `ultrahuman://add-account` with an optional `accountId`. The existing main-process targeting and preload event queue deliver it to the renderer.

SettingsSurface binds the tab's account ID, email and color and publishes its inbox badge according to notification preferences. `useNative` sets the tab title from the current list count or calendar date range, mirrors the backdrop and handles mailto, thread links, notification clicks, shortcut help and power events. Resume and online call `Runtime.refresh(box)`, `box.sync()` and `modifiers.recover()`. The preload owns zoom and `--native-tabbar-height`. The notifier filters disconnected accounts, other native tabs and native compose windows before calling `notifyWithSettings`. Per-notice sound suppression in Electron needs a native silent option.

## Verification and remaining work

- Chromium exercised fake mail triage, reader replies, popout compose, week/day, Jump to Date, Today, event creation, and availability insertion between existing words. It also opened Theme from the gear, switched appearance, completed second-account consent and setup, and returned to the original inbox after sign-out. All eight standalone preview entries booted in Chromium.
- The service-backed check used a fresh SQLite profile, Gmail emulator, the UI's OAuth start and the service callback. It completed setup and all 25 tutorial steps, loaded synced mail and drove the mailbox smoke. A real `text/calendar` attachment rendered one visible rich invitation. The current service returned 404 for the proxy. Intercepted Google-shaped responses exercised retry, resource-ID lookup and the RSVP PATCH. Live Google Calendar writes require the service implementation.
- Linux Electron under Xvfb exercised the actual tab-strip plus, unbound chooser, mailbox selection and add-account protocol link. The preload supplied the 41px tab-strip offset. OS notification delivery and pixel comparison with the original client remain unverified.
- `data/dev/fakeServer.ts` accepts an optional account and shared event bus so added demo accounts receive isolated mailboxes with their own modifier queues. `adapters/demo.tsx` reuses the settings preview's account/consent/catalog fixture and delegates mail reads and writes to these mailboxes. The earlier `data/modifiers.ts` glue handles the service's specific 404 on discarding an unsaved pristine draft, with an Undo-disabled local receipt. A service-side idempotent discard response would remove that glue.
- Search still needs provider-backed `remote=1` and typed `partial` propagation through the list page, store and hooks. The search header accepts that future field through the list spread. The list still uses its own literal highlighting; a row rendering slot or matched-run contract would let it consume search's term highlighter. The shell uses the kit's public `layerTarget` factory; a named rendering slot for command surfaces would let the shell remove the reverse portal. Explicit target IDs for command-provider pickers would let list toolbar pickers share the global palette.
- The shell imports the UI stylesheet once and mounts the account's feedback queue (`MessageBarProvider`); list transport errors are rendered once by the shell (`externalErrorFeedback`). Feature previews import the same stylesheet. Local token, font and icon copies were removed by the adoption pass. [UI adoption handoff](../../UI-ADOPTION-HANDOFF.md)
- The intro action seeds a first reply, and repeated recipient cycling belongs in the editor's command API. Account-synced preferences and provider completion highlights remain integration work.
