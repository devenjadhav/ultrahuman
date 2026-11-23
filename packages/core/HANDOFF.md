# Core libraries

The package exposes ESM TypeScript source through npm workspace subpaths. Vite or another TypeScript-aware loader can import it directly. There are no new runtime dependencies or shared domain types. Use Node 22. Run `npm run typecheck -w @ultrahuman/core` and `npm test -w @ultrahuman/core` from the repository root. The tests use Node's built-in SQLite with FTS5.

## Dates

```ts
import { parseNaturalDate, getSnoozePresets, getSendLaterPresets,
  formatListDate, formatMessageDate, formatRelative, formatSnoozeBadge,
  formatDuration } from '@ultrahuman/core/dates'

const now = new Date('2026-11-23T15:00:00Z')
const settings = { now, timeZone: 'America/New_York', locale: 'en-US' }
const result = parseNaturalDate('friday 2pm', settings)
result?.date.toISOString() // 2026-11-27T19:00:00.000Z
getSnoozePresets(now, { ...settings, mode: 'remind', businessDaysOnly: true })
getSendLaterPresets(now, settings)
formatListDate(now, now, settings) // 10:00 AM
formatMessageDate(now, settings)
formatRelative(+now - 180000, now) // 3m ago
formatSnoozeBadge(Date.parse('2026-11-24T14:00Z'), now, settings) // Tomorrow, 9:00 AM
formatDuration(7200000) // 2h
```

- Supply `now` and an IANA zone for deterministic rendering. Instants accept a Date or epoch milliseconds. The parser consumes the whole trimmed input and returns a future Date, kind, matched text and confidence, or null. Exact grammar scores 1 and a single weekday spelling edit scores 0.8.
- Minutes and hours measure elapsed time. Days and weeks preserve the local clock. Offset-free ISO times use the requested zone. A DST gap advances by the gap, and a fold chooses the earliest candidate still in the future. A past clock time advances one day and a yearless date advances to the next valid occurrence. An explicit past year yields null. Numeric dates use locale month/day ordering. Natural language and picker labels are English.
- The page bundle at lines 127442–127451 and 352513–352578 sets reminders to 08:00 and defaults the reminder interval to two days. Snooze offers tomorrow, next week, this/next weekend, someday and never. The latter two carry the source sentinel timestamps 4e12 and 5e12. The reminder mode offers the configured interval, tomorrow, on Monday and the weekend. Send Later uses 08:00 and 13:00, switches from today to tomorrow at 04:00, and adds Monday morning except on Sunday (351080–351110). A future last-used suggestion can be supplied to both pickers. Each row carries Enter as the selection hint for the highlighted option. The picker binds arrow navigation and Enter in the page bundle at 343367–343396.
- Typed “later today” follows the requested +3 hours rounded up to a half-hour. A target at or beyond 21:00 or on the following day moves to tomorrow morning. The bundle's hidden “a few hours” and “later” aliases use +4 hours rounded down to the hour. Defaults expose morningHour, morningMinute, eveningHour (18), and cutoffHour. Next week defaults to Monday, with an optional weekStartsOn override (Sunday = 0). EOW uses Friday evening. These cutoff, quarter and end-of-day rules are implementation decisions.
- Spec 03 and bundle lines 137685–137692 and 356359–356371 agree on list dates. Today displays a 12-hour clock. Other dates this year display an uppercase short month and day. Prior years include the full numeric year. The language setting controls month/day order. Recent-day separators are a separate UI element.

## Shortcuts

```ts
import { ShortcutEngine, formatKeysForDisplay, describeSequence } from '@ultrahuman/core/shortcuts'
const keys = new ShortcutEngine('mac')
const detach = keys.attach(window)
const pop = keys.pushScope('list')
const unregister = keys.register({ scope: 'list', keys: 'g i', run: openInbox })
formatKeysForDisplay('mod+shift+k', 'windows') // ['Ctrl', 'Shift', 'K']
describeSequence('g i') // G then I
// On view disposal
unregister()
pop()
detach()
```

`parseCombo` produces a chord array. `normalizeKeyEvent` produces the same canonical chord or null. The logical key takes precedence, with physical-code fallback for unidentified keys. US shifted punctuation shares a binding with its Shift+base chord. Composition, dead keys and AltGraph bypass shortcut handling. The page registry contains mod+k, shift+tab and g i (353212, 363765 and the key combo index). The timeout is 1000 ms and can be specified in the constructor.

The engine detects the browser platform or accepts an explicit platform at construction. Scope priority is global, list, thread, compose, then dialog/palette. The last pushed peer wins. Dialog and palette swallow fallback by default. Pass the second argument to pushScope to override this. A handler returning false passes through. `conflicts(binding)` reports same-scope equality and prefix conflicts, and registration rejects them. `setEnabled(false)` clears pending sequences. Bare shortcuts ignore editable targets unless allowInInput is true. Cmd/Ctrl/Alt chords can operate while typing. Attach once per active window dispatcher.

## Commands

```ts
import { CommandRegistry, RecentCommands, fuzzyScore } from '@ultrahuman/core/commands'
const registry = new CommandRegistry(new RecentCommands())
registry.register({
  id: 'remind', title: 'Remind Me', section: 'Thread', scope: 'thread',
  keys: ['h'], args: { kind: 'time' }, run: (_ctx, pickedDate) => setReminder(pickedDate),
})
const ctx = { scope: 'thread' } as const
const rows = registry.suggestCommands('rm', ctx)
await registry.run('remind', ctx, new Date())
fuzzyScore('rm', 'Remind Me') // score and half-open highlight ranges
```

Register returns a disposer. get, unregister and list operate on that registry. Supply application-specific context via the generic type parameter. The palette lists visible, applicable global and active-scope commands. On execution run rechecks availability and records successful use. The four picker kinds are time, label, contact and split. The UI supplies the selected argument. RecentCommands accepts synchronous load/save persistence for a record of command IDs to count and last-use milliseconds, plus an optional clock. It also exposes record and score. Scoring weights are local decisions. The subsequence matcher rewards word starts, camel-case transitions, uninterrupted runs, prefixes and exact titles.

## Search

```ts
import { parse, serialize, explain, toFts5, normalizeDateToken } from '@ultrahuman/core/search'
const ast = parse('(from:ana OR is:unread) -in:trash')
serialize(ast)
explain(ast) // top-level chips with label and node
normalizeDateToken('2026/2/9') // '2026-02-09'
const { match, where } = toFts5(ast, new Date())
const join = match ? ' JOIN thread_search ON thread_search.rowid=t.rowid' : ''
const clauses = ['t.account=?', ...(match ? ['thread_search MATCH ?'] : []), ...where.map(p => p.sql)]
const args = [accountId, ...(match ? [match] : []), ...where.flatMap(p => p.params)]
db.prepare('SELECT t.id FROM threads t' + join + ' WHERE ' + clauses.join(' AND ')).all(...args)
```

- tokenize returns words, phrases, delimiters and negations. parseSearch aliases parse. Parsing handles implicit/explicit AND, case-insensitive OR, brace groups, field distribution, unary negation and quoted escapes. An open quote is completed at end-of-input. Other malformed expressions can throw SyntaxError, which the search UI can use during editing.
- MATCH operands are quoted literals and bound as a single parameter. SQL predicates use fixed fragments and placeholders. Mixed OR/NOT plans preserve boolean structure through rowid subqueries. Always bind values in the order shown and scope the outer query by account. The SQLite tests execute this shape with the sync-engine branch's columns and rowids.
- Spec 07 §4.7–4.9 documents contact fields, grouping, the default exclusions and index contents. To includes Cc and Bcc. Label resolves either a stored ID or a label name in the account. Explicit mailbox selectors can include spam and trash. Relative dates, size filters and AROUND implement the requested extensions. Date boundaries use UTC midnight or epoch seconds. Relative months and years use 30 and 365 days. Sizes use binary K/M/G and match any message's sizeEstimate. AROUND requires two text leaves and a nonnegative integer distance.
- Document, drive, link and media searches recognize URL tokens in indexed content. Fidelity depends on the content retained by sync, including whether HTML link targets were indexed. The local compiler has no provider credentials or account alias expansion for “me”. Provider search merging and highlighting in message bodies belong to consumers.

## Lists and modifiers

```ts
import { labelIdsToListMembership, applyModifierLocally, isSystemLabel,
  labelDisplayName } from '@ultrahuman/core/lists'
labelIdsToListMembership(['INBOX', 'IMPORTANT'], { splitId: 'team' })
const next = applyModifierLocally(thread, {
  type: 'modifyLabels', accountId: thread.accountId, threadIds: [thread.id],
  add: [], remove: ['INBOX'],
})
labelDisplayName('CATEGORY_PERSONAL') // Primary
isSystemLabel('Label_123') // false
```

The package root also exports these helpers. Membership includes physical label lists, excludes spam/trash from All, and uses the stored split ID. The optional third argument is the current time in milliseconds for due reminders. Active snoozes suppress Done and Inbox membership. Archive/Done removes INBOX via modifyLabels. Star and markRead use the target boolean supplied by the shared Modifier contract so replay is idempotent. Local application checks account and thread/message targets, updates loaded message flags, and returns null for a targeted permanent deletion. Message-specific edits require the messages to be loaded. Draft lifecycle and provider-level actions belong to their owning stores.

## Integration limits

The integration tests cover pure library entry points and SQLite execution. Browser wiring, application command definitions, live provider results, personalized Smart Send slots and end-to-end comparisons are outside the package. The command catalog and operating-system keyboard layout need to be supplied by the renderer. Full localization of natural-language phrases and translated command titles will require locale-specific grammar and matching fixtures.

Specs 03 and 07 were available in the main checkout during final review. Spec 05 §4.11 also confirms the Send Later defaults. Specs 06 and 09 and shortcuts.json were still pending. Keyboard and reminder behavior references above point directly to the extracted page bundle. Compare those specs with the fixtures when integrating the renderer.
