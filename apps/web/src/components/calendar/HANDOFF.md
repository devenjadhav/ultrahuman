# Calendar handoff

The calendar lives under `apps/web/src/components/calendar`. Its public entry is `index.ts`. The standalone preview uses a deterministic in-memory account, the actual theme tokens, local fonts and invite photographs. The production route adapter uses the account and server base supplied by the web runtime.

## Run and verify

From the repository root with Node 22:

```sh
npm install
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
npm run typecheck -w @ultrahuman/web
npm test -w @ultrahuman/web
```

Open `/calendar-preview.html`. The left rail opens week, day and invitation views and switches themes. The top-bar options include Jump to Date, weekend and declined-event visibility, instant creation, AI entry and settings. The sidebar exposes Meet With, calendar colors, visibility, booking-page settings and Share Availability. Select a free time and use Insert to inspect compose output. The preview URL supports `?view=day&date=2026-11-23`.

The web suite passed 40 tests including 30 calendar cases. Coverage includes the overlap tree, DST in a rendered week, recurrence exceptions, three producer-shaped ICS fixtures, RSVP persistence, create/edit/delete, availability markup, proxy pagination and account-route navigation. The preview also built with Vite using its HTML as the Rollup entry. A headless Chrome pass used real pointer events to move and resize an event and drag to create one. It saved the draft, responded to the invite, inserted availability, switched themes and opened day view with no browser exceptions. Live Google authorization and upstream writes require the server work below.

## Shell and command integration

Mount `<CalendarRoute />` for a calendar route inside the existing `DataContext` and `AccountContext`. The route is `/:accountIndex/calendar/week|day?date=YYYY-MM-DD`. The path index selects a local account. API requests use its opaque `Account.id`. The route adapter uses the existing `href` helper and appends the query because the shared route type only represents calendar path parts. Back/forward reads the date from the URL. Invalid or missing dates select today in the display zone. The app-shell owner needs to mount the adapter in the main application. The day pane can overlay the mail surface.

Use `useAccountCalendarProvider()` in the mail and compose hosts. It returns `undefined` while the account is loading. Once loaded, surfaces on the same runtime and account receive the same provider, cache, and mutation notifications. Tests and previews can inject a provider directly.

```tsx
const controller = useRoutedCalendarController(accountIndex)
// Pass this same controller to the calendar route and command consumer.
return <CalendarRoute controller={controller} />
```

| Command or host action | Controller call |
| --- | --- |
| Open Week / Open Day | `setView('week')` / `setView('day')` |
| Toggle day/week | `toggleView()` |
| Previous / next period | `prev()` / `next()` |
| Today, including scrolling to the current time | `today()` |
| Jump to Date | `goToDate('2026-11-23')` |
| Create Event / Instant Event / AI entry | `openCreate()` / `openCreate('instant')` / `openCreate('ai')` |

`new CalendarController(timeZone?, now?, navigate?, initial?)` also works independently of browser history. `useCalendarController(controller?)` subscribes and returns the controller and its current state. Call the routed controller from the shell when dispatching commands outside the calendar. Open the calendar route before requesting an editor.

`SeeYourWeekPage` accepts `provider`, optional `controller`, `onClose`, `dayBackground`, `onInsert`, `instantDraft` and `onRequestAI`. A thread can supply an instant draft with its subject, participants and selected date. The AI entry hands off to the host or displays an informational dialog. There is no model call. Existing keyboard equivalents include B, T/Space, J/N/right/=, K/P/left/–, M, 0, 2 and Command/Ctrl+Shift+A. Escape closes popovers. Command/Ctrl+Enter submits the event form.

## Message and compose components

```tsx
<CalendarInvite
  provider={provider}
  ics={attachmentText}
  timeZone="America/New_York"
  onRespond={updatedEvent => recordResponse(updatedEvent)}
/>
<ShareAvailability
  provider={provider}
  attendees={recipientEmails}
  onInsert={(html, text) => insertAtComposeSelection(html, text)}
  onCancel={closeScheduling}
/>
```

- **CalendarInvite** accepts either `ics: string` or `invite: ParsedInvite`. `parseCalendarInvite(text, ownEmail?, displayZone?)` unfolds content lines, reads the first VEVENT, skips nested alarms, decodes escaped text and attendee parameters, and preserves recurrence and recurrence identifiers. Date-only events keep exclusive ends. REQUEST, REPLY and CANCEL have different actions and status text. Replies and cancellations may omit their schedule. For RSVP the provider resolves the iCalendar UID and optional original start to a calendar-local event ID. A REQUEST whose event has not reached Google returns a visible retryable error. The card never uses an ICS UID as a Google resource ID. Hosts own attachment loading, forwarded-message policy, and optional thread actions after a successful response.
- **ShareAvailability** checks free/busy for the account's calendars and guests. Select multiple slots across weeks. Insert rechecks conflicts, merges adjacent intervals, splits overnight intervals at local midnight, then calls `onInsert(html, text, block)`. `buildAvailabilityHtml(block)` and `buildAvailabilityText(block)` also work without React. A block contains `slots: {start,end}[]`, `timeZone`, duration in minutes, and optional `bookingUrl`, `now` and attendee roles. The default HTML uses literal hyphen lists, `<br>` line breaks, and the source's trailing break. Booking URLs are escaped.
- **Booking links** become available when the host supplies `createBookingLink(block, {title, attendees, ignoreConflicts, conferencing, location}) => Promise<string>`. The host persists the offer and returns its HTTPS booking URL before insertion. Plain-text mode runs entirely with the calendar provider. The preview displays the resulting text because it has no compose editor.
- **RecurringAvailability** edits a weekly schedule, duration, notice, booking horizon, event metadata, conferencing, writable calendar and conflict calendars. `onSave(settings)` returns the model to the host. The calendar sidebar persists it locally per account. Public booking-page publication needs a booking service.
- **MeetWith** accepts a person, date, duration and provider, searches free/busy during weekday working hours, and offers the next two weeks. Selecting a result opens a draft with guest and times populated.
- **EventDetails** takes a calendar, event, zone, provider and optional anchor. It supports single-instance/series actions, RSVP, sanitized descriptions, edit/delete and provider links. Open in Google Calendar uses the desktop preload's `openExternal` with a browser fallback.
- **CalendarCreateEvent** takes an initial event or draft, writable calendars, optional provider and anchor, and save/cancel callbacks. Contact suggestions use `useContactsAutocomplete` when a data runtime is present. Rooms are resource attendees, selected by email or provider suggestions. `CalendarEditDatetimesField`, `CreateEventAttendeesField` and `CalendarCreateEventRepeat` are separately exported.

## Exact server contract to add

Use `/api/:account/gcal` as a fixed prefix. The remainder of the path and query mirrors `https://www.googleapis.com/calendar/v3`. Each calendar ID and event ID occupies one independently encoded path segment. The server resolves the account, attaches its OAuth access token and returns the upstream HTTP status and JSON body. A successful delete returns HTTP 204 with an empty body. Google error responses may be passed through. The renderer supplies relative provider paths only. Keep the upstream origin fixed and reuse the server's existing loopback and account authorization checks.

| Method | Path after the prefix | Request / response |
| --- | --- | --- |
| GET | `/users/me/calendarList` | Google calendar list. Read `items`, `nextPageToken`, then send `pageToken` on subsequent pages. |
| GET | `/calendars/{cid}/events?timeMin=…&timeMax=…&singleEvents=true` | RFC3339 range. Return Google event list with expanded instances. Same paging convention. |
| GET | `/calendars/{cid}/events?iCalUID=…` | Find the primary-calendar resource corresponding to an email invitation. |
| GET | `/calendars/{cid}/events/{eid}/instances?originalStart=…` | Resolve a recurring invitation's original occurrence. |
| GET | `/calendars/{cid}/events/{eid}` | Return one Google Event, including a master when requested by its ID. |
| POST | `/calendars/{cid}/events?conferenceDataVersion=1&sendUpdates=all` | Insert event resource and return the saved Google Event. |
| PATCH | `/calendars/{cid}/events/{eid}?conferenceDataVersion=1&sendUpdates=all` | Apply changed fields and return the updated Google Event. RSVP sends `{attendeesOmitted:true, attendees:[{email,responseStatus}]}`. |
| DELETE | `/calendars/{cid}/events/{eid}?sendUpdates=all` | Delete the specified instance or master. |
| POST | `/freeBusy` | `{timeMin,timeMax,items:[{id}]}` → `{calendars:{[id]:{busy:[{start,end}],errors?}}}`. Unknown or inaccessible schedules produce an error. Requests batch up to 50 IDs. |

Use JSON for bodies, preserve query parameters and page tokens, and add **PATCH** to the existing OPTIONS `Access-Control-Allow-Methods` in `apps/server/src/app.ts`. Use the local account's access-token refresh flow. Enable the Google Calendar API and append **`https://www.googleapis.com/auth/calendar`** to the scope list in `apps/server/src/auth.ts`. Existing accounts need to reconnect through the consent flow to grant the additional scope. Google references cover the read, mutation and scheduling shapes. [Events list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) · [Event patch](https://developers.google.com/workspace/calendar/api/v3/reference/events/patch) · [Free/busy query](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query)

For upstream change notifications, emit `{"type":"calendar.changed","accountId":"<local Account.id>"}` on the existing `/events` bus. Add this member to the shared server-event union during integration. `useCalendarRefresh` listens by account. Provider mutations invalidate the range cache immediately. The page refreshes on window focus and reconnect-to-network. The cache coalesces matching reads, evicts failed requests, and retains up to twelve ranges per provider.

Google Meet uses `conferenceData.createRequest` with a unique request ID and `hangoutsMeet`. The optional fifth constructor argument to `GoogleCalendarProvider(accountId,email,serverBase,fetcher?,createZoomLink?,searchRooms?)` provisions a Zoom join URL. The client includes that URL in the location sent to guests and preserves a physical room on a separate line. The optional sixth argument supplies directory room suggestions. Zoom authorization and Google Workspace directory credentials belong to their respective server integrations. Calendar v3 alone supplies neither. The fake provider supplies room suggestions and example-domain conference links without making network requests.

## Shared model proposal

Promote the transport-neutral declarations from `types.ts` into a future `@ultrahuman/core/calendar` subpath when the sync service adopts them. Keep React, browser storage, cache listeners and the provider implementations in the renderer.

| Type | Identity and representation |
| --- | --- |
| `Calendar` | Opaque provider calendar ID, display name, color-token hue, IANA zone, primary/write flags, optional free/busy-only access. |
| `EventRef` | Pair of calendar ID and provider event ID. Scope both to the owning account in any shared database. |
| `CalendarEvent` / `EventDraft` | Title, calendar, start/end, all-day flag, zone, attendees, location, description, conferencing, visibility, reminders, provider link, UID, series ID, original start and RRULE. Drafts omit the resource ID. |
| `Attendee` / `RSVP` / `ConferenceRoom` | Email, optional display name, response, self/organizer/optional/resource flags. Directory records also carry capacity when available. |
| `TimeRange` / `Availability` | Half-open interval of RFC3339 instants. An all-day event uses floating ISO dates for both ends, including its exclusive end date. |
| `RecurringSettings` / `AvailabilityBlock` | Weekly booking preferences and one-off compose selections. Their current declarations live with the scheduling UI in `availability.tsx`. |

Use an account, calendar, event composite key for persisted events. Retain `iCalUID` for email matching and the master/original start for recurring-instance exceptions. The extracted schema's `calendars`, `calendar_accounts`, `events_with_account` and `conference_rooms` tables inform that boundary. Display-date slices and overlap columns are derived views.

## Fidelity, decisions and remaining gaps

| Spec | Implementation |
| --- | --- |
| 11 §§2–4, 01, 02 | Fixed week layer, right day pane, 288px sidebar, mini-month, 64px week gutter, 44px hours, 11px quarter hours, all-day spans, clipping, now line, secondary timezone, both calendar token buckets. The overlap engine preserves render ordering, longer-child promotion, tight indentation and the 1.7 width multiplier. |
| 11 §§3.5–4.6, 06, 09, 16 | Tethered popovers, focus restoration, keyboard controls, range creation, pointer move/resize, native date/time inputs plus core natural-language parsing, event forms, custom recurrence and scheduling. A fixed civil clock across DST gaps advances to the next valid time. Folds select the earlier occurrence. |
| 04, 11 §§2.8 and 4.10 | Invite photo variants, property rows, status labels, response buttons, attachment links, provider UID lookup. The fixtures are synthetic Google, Outlook and Apple examples. |
| 11 §§4.7–4.9, 13 | Booking preferences, free-time selection, booking-link hook, per-account week start, calendar colors and visibility. Account-local storage uses `ultrahuman.calendar.<email>`. |
| 11 §§5–7 | Fake calendar records, recurring exceptions and proxy-backed provider. Tests anchor the fake provider's seed date. The preview anchors that same dataset to the current week. |

- The preexisting app, server, shared core and data layer remain integration owners. No production Google call was attempted. Remote watchers, persistent sync tokens, offline mutation replay/undo, booking publication, AI extraction, Microsoft Graph and Zoom OAuth require service work.
- Recurrence creation supports daily, weekday, weekly, monthly day-of-month or ordinal weekday, and yearly patterns with interval/count/end date. The local expander serves the fake provider. Production expands through Google's `singleEvents=true`. Editing/deleting supports an occurrence or the whole series. Splitting a series at “this and all following” and choosing whether to email guests require further work. Google writes currently use `sendUpdates=all`.
- The compose mini-grid selects available working-hour slots. Adjacent selections merge into longer intervals. The full-page Share Availability sidebar, arbitrary freehand slot resizing, personalized text templates and published booking-page management are outstanding fidelity work. The local booking schedule has one daily window shared by its selected weekdays.
- The form uses native date/time inputs, selects and contact/room datalists. Room addresses can be entered manually. The natural-language field supports the spec's example including a duration and named zone. Custom VTIMEZONE definitions, every Outlook timezone alias and provider-specific room search require further coverage.
- The source marks the date-range heading typography unconfirmed. This implementation uses 16px/24px. Narrow windows collapse the sidebar into the calendar menu. The preview rail is a development control. Browser verification covered behavior and layout in both themes. Pixel parity against a captured production session has not been measured.
- Swap local icon wrappers, popover focus handling, dropdowns and avatar initials for the corresponding `packages/ui` primitives when integrated. Keep the original component class names and geometry. `_tokens.dev.css` is an exact copy of the supplied token file, imported only in the preview. The two local font faces are also preview-only. The thread-pane branch already carries the same hashed invite photos. Consolidate the asset owner and use raw ICS or `ParsedInvite` instead of its display-only invite model during integration.
