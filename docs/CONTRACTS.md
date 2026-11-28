# Mail, settings and calendar contracts

The service owns provider credentials, the SQLite mail cache, settings revisions and replay. The renderer uses the local account ID in URLs. Gmail IDs, draft IDs, queue IDs and calendar IDs are distinct opaque strings. Use the endpoint builders to encode each segment. All timestamps in core mail records are epoch milliseconds. Search history uses ISO timestamps, Google Calendar uses provider date and dateTime shapes, and vacation dates use YYYY-MM-DD.

[HTTP routes, verbs, request bodies, results and errors](../apps/server/API.md) · [Shared TypeScript definitions](../packages/core/src/types.ts) · [Renderer endpoint builders](../apps/web/src/data/api/endpoints.ts)

## Handoff checklist and consumers

| Consumer or handoff | Implemented contract or integration boundary |
| --- | --- |
| Web data and shell | Account load state, list estimates and unread counts, provider search, shared undo owner, account-scoped state, typed image approvals, catalog readiness and invalidation |
| Sync service | Reply wake, terminal wake failure, deduplicated mailto and HTTPS unsubscribe, streamed attachment upload, bounded message bodies, retained history watermark and safe draft lookup |
| Core | Spec 09 picker defaults, clock and sentinel aliases. Spec 06 shortcut aliases, keycap formatting and shortcut corpus parsing |
| Commands and palette | Account preferences, viewport and selection cutoff, reply condition, reminder plus archive, sender rules, move with reminder cancellation, created label IDs, global undo ticket |
| Thread list | Ordered participants, relevant dates, attachment descriptors, invite and draft statuses, count completeness, split assignment, bulk selection, seven-day archive undo, search matches |
| Reader | Request state per thread, account-scoped trusted image senders, mute on later arrivals, HTTPS/mailto unsubscribe and confirmed link fallback |
| Compose | Persisted draft reminders, conditional scheduled send, durable undo window, stream upload, provider-confirmed aliases and per-alias signatures |
| Search | Remote and cache-only lookup, progress and terminal reasons, matched field runs, synced account history with a local fallback |
| Contacts | Profile and interaction insights plus paginated recent threads in both directions, independent of provider search syntax |
| Settings and onboarding | Versioned settings, account edits/order/removal, OAuth attempt correlation, signatures, aliases, vacation, split and snippet CRUD, automation, calendars, export, achievements and bulk history |
| Calendar | Fixed Calendar v3 proxy with token refresh, consent scope, cache invalidation and in-process mock provider |
| UI kit, desktop and mail-render | Shared keycap display and bounded message parts. Native window actions, shell mounting and body isolation belong to their respective hosts |

## Mail reads

- **Lists.** GET lists returns a ListPage. Each page has an accountId, listId, ordered threads and an opaque nextCursor. Sort is descending by lastMessageAt and then thread ID. unreadCount counts unread threads across the result. countComplete and countEstimated qualify totalEstimate. Missing optional fields remain valid for older clients and caches. Thread.senders, recipients, lastReceivedAt, lastSentAt, lastDraftAt, attachments and hasCalendarInvite support rows before the reader loads bodies.
- **Search.** The search builder adds remote=1 by default. Pass false for a local-only search. The JSON representation returns a final page. Local queries use the core search parser and parameterized SQLite predicates for boolean groups, dates, sizes and mailbox filters. With Accept application/x-ndjson the server publishes the local page with partialReason pending, then a replacement with merged IDs and a final cursor. failed and offline are terminal partial results. useSearch and useList expose these fields. ListPage.matches maps each thread ID to field-level SearchRun arrays for available subject, snippet and address hits. Highlighting uses indexed or returned text. Gmail does not supply byte offsets for its keyword matches.
- **History.** GET and POST search/history read and merge SearchHistoryEntry values. A key is the trimmed value and kind. Newest timestamp wins and the server retains 15 per account. Existing renderer history writers keep writing preferences.searchHistory. Runtime synchronizes it at startup and reconnect and preserves local entries through service outages.
- **Thread detail.** useThread(accountId, threadId, markRead, true) returns thread, loading and an optional error with HTTP status and message. Each consumer can abort a coalesced request. A 404 belongs to the requested thread. The original three-argument hook still returns the thread itself.
- **Contacts.** GET contacts/:email returns ContactProfile with retained contact data, sentCount, receivedCount, lastInteractionAt, firstSeenAt, threadCount and up to five recent threads. GET contacts/:email/threads accepts cursor and limit. The account-local contact list includes From, To, Cc and Bcc on non-draft messages. useContactProfile(email, accountId?) returns profile, contact, recentThreads, threadCount, lastInteractionAt, loading, mailLoading, error, nextCursor and loadMore. Counts describe synced mail.
- **Bodies and attachments.** Text and HTML are each limited to 256 KiB on storage and legacy migration. POST attachments streams up to 32 MiB to private cache. Client.upload takes a URL, Blob, optional AbortSignal and optional percent callback. Use attachment metadata URLs to download. The renderer continues to sanitize email HTML before display.

## Mutations, timing and undo

- **Queue.** POST modifiers, drafts and labels return EnqueueResponse with id. GET /api/modifiers/:id returns QueuedModifier, including createdLabelId after a successful create or actionUrl when unsubscribe requires navigation. DELETE returns QueueCancellationResult until replay begins and 409 thereafter. A rejected job exposes lastError. Immediate sendDraft can reserve up to 30 seconds using undoUntil. Modifiers.lastUndo shares the latest invertible ticket within a renderer runtime.
- **Snooze and reminders.** snooze.until and remind.at accept null to clear their respective timers. A new external reply wakes a default snooze. onlyIfNoReply false preserves its deadline. remind.archive true combines the reminder and archive in one action. remind.automatic marks an automatic reminder. A permanently rejected wake releases the sleeping state and sets reminderError. ThreadMeta also supports draftStatus, sendError, autoReminder and an optional sharedDraft marker.
- **Delivery.** Draft retains reminderAt, reminderIfNoReply, scheduledSendAt and abortOnReply. sendDraft with sendAt and abortOnReply records the known message baseline. A later external reply cancels delivery and preserves the unscheduled draft. Transient provider failures retain the work for retry.
- **Moves, mute and unsubscribe.** modifyLabels accepts cancelReminder and assignSplit. Persist sender or domain rules at sender-rules for subsequent arrivals. New inbound mail on threads carrying the Ultrahuman or legacy Superhuman mute label is archived. RFC 8058 one-click uses the List-Unsubscribe-Post header and a public HTTPS endpoint, mailto uses stable Message-ID deduplication, and remaining HTTP(S) links require user confirmation. Ambiguous one-click delivery is recorded for manual review.
- **Bulk selection.** BulkSelectionTarget identifies a list or search, optional inclusive cutoff by timestamp and ID, explicit additions/exclusions and unread/starred preservation. The service resolves the target before accepting the job, including provider search pages. A bulk modifier supplies its action without accountId or threadIds. Modifiers.bulk returns the job ID, bulk.progress reports completion in targets, and the queue record retains progress. GET bulk and bulk-actions return seven days of history. undoBulk starts an idempotent restore of originally inbox-labeled messages from a completed archive. Trash, spam and subsequently removed messages are skipped.
- **Sync recovery.** An invalid continuation on incremental history restarts pagination from the retained watermark. A stale watermark triggers the normal rescan. Gmail draft lookup validates and encodes the RFC message identifier. The scheduler and optimistic projections use the same core modifier shapes.

## Settings and OAuth

- GET settings returns SettingsDocument with revision and settings. PATCH supplies expectedRevision and changes. Missing keys retain their values and stale writes return 409. Existing POST settings merges a partial document and returns flat settings. useAccountPreferences exposes settings, revision and update(changes, expectedRevision?). Mailbox.updateSettings accepts the same write arguments. notifications and reminders also have the settings facade's flags and text representation. Default notification lead is 120 seconds. Default reminder time is 08:00 after two weekdays, conditioned on no reply.
- Use account PATCH for display name/color and account order PUT for an atomic reorder. Provider aliases, per-alias signature HTML and Gmail vacation have dedicated routes. An empty HTML signature is an explicit clear. DELETE accounts/:account reports pendingModifiers and pendingSends in a 409. With explicit force, removal cancels pending work, stops sync and removes local credentials. Cached mail remains in the private data directory under its original ID.
- A Google start response contains url and an opaque attemptId. Poll the attempt or match accounts.changed by attemptId. Attempts expire after ten minutes. DELETE the attempt when canceling the consent dialog. Account IDs remain stable across consent renewal for a connected address.
- Split enabled and alsoShowInImportantOther control membership. Split and snippet deletion and complete split reorder are server-backed. Shared snippet mutations require their recorded creator. The template endpoint supplies six bundled entries with available local previews.
- AutoLabelDefinition has a stable ID and a providerLabelId confirmed at creation. From, To, Subject and Label conditions classify new mail. Auto Archive persists ArchivePolicy with an independent revision. Known provider categories, explicit labels and sender rules drive classification. Never-archive exceptions take precedence. The digest uses successfully archived thread records. A free-text definition persists as descriptive metadata.
- GET calendars and PATCH calendars/:id manage visibility, color and desktop notification preference. GET export streams cached mailbox records as NDJSON. Achievements count recorded inbox-zero days, consecutive days, confirmed archives and cached sent messages. Device preferences and native actions remain in the settings/desktop facade.

## Calendar

GoogleCalendarProvider already uses /api/:account/gcal. The service forwards the encoded provider path and query, JSON bodies, conditional headers, statuses and error payloads. A successful DELETE returns an empty 204. OAuth uses the local account token and retries one 401 with a refreshed token. Enable the Calendar API and reconnect existing accounts to grant https://www.googleapis.com/auth/calendar. The browser preflight permits PATCH.

The emulator serves calendarList.list, ranged/UID event list, event reads and writes, invitation responses and freeBusy.query. Use the same dev:mock profile and OAuth flow as mail. Google is authoritative for real recurrence, invitation delivery, attendees and conferencing. [Calendar provider and host contract](../apps/web/src/components/calendar/HANDOFF.md)

## Events and recovery

| WebSocket event | Consumer action |
| --- | --- |
| accounts.changed | Reload ordered accounts. Match optional attemptId and accountId in onboarding |
| threads.changed | Refresh affected detail, lists and membership. An empty ID list invalidates lists |
| labels.changed | Reload provider labels |
| sync.status | Update per-account phase, progress and connectivity |
| modifier.status | Settle pending optimistic changes, fetch the completed job for result metadata |
| bulk.progress | Show completed/total for the account and job. Poll the queue record after reconnect |
| settings.changed | Refresh the settings document and affected collection |
| catalog.changed | Refresh the named splits, snippets or auto-labels collection. useCatalog exposes ready, loading and error |
| calendar.changed | Invalidate the account's cached event ranges. Calendar also refreshes on focus and reconnection |
| notification | Deliver the incoming-message notice through the active desktop/browser notification adapter |

## Core compatibility

Spec 09's picker uses a four-hour offset rounded down for “later today”. parsePickerDate provides that behavior. parseNaturalDate retains its existing free-text behavior. Picker-relative days, weekdays, months and years use the configured morning. The picker also accepts day-first month names, next year, compact clocks and weekday daylight phrases. Presets accept the configured morning, recognize named meal times and the someday/never aliases. Smart Send slots still require caller-supplied scheduling information. Spec 06 display is available through formatKeysForDisplay(combo, platform, 'keycap'). The original glyph mode is the default. ctralt resolves to Control on macOS and Alt on Windows/Linux. All 196 distinct bindings in the supplied shortcut catalog parsed on all three platforms.

[Server integration and exact consumer changes](../apps/server/HANDOFF-RECONCILE.md)

## Local draft sharing

POST `/api/:account/drafts/share` and `/api/:account/drafts/unshare` commit account-owned ACL changes immediately. The response is `DraftShareResponse` with a local renderer link (null for private) and the committed container. Each success emits `threads.changed`. Read `ThreadMeta.draftShares` by local draft ID for status, participants, link and epoch-millisecond share time. Existing clients can use `ThreadMeta.sharedDraft` for the conversation marker. A newly composed draft retains its ACL when its synthetic thread receives a provider ID. A conversation accepts one active draft share. [Request, response, errors and event examples](../apps/server/HANDOFF-SHARE.md)
