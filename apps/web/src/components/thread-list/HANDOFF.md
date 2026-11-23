# Thread list and split inbox

Branch `codex/thread-list`. The entry point for the shell and command system is `apps/web/src/components/thread-list/index.ts`.

## Preview and verification

From the repository root, using Node 22:

```sh
npm install
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
npm run typecheck -w @ultrahuman/web
npm test -w @ultrahuman/web
```

Open `/thread-list-preview.html`. The hamburger opens folders and preview theme controls. Search accepts a query with Enter. The fake mailbox includes a snoozed conversation and a draft. **Preview Inbox Zero** opens `/thread-list-preview.html?empty` with a separate empty inbox, the original demo photograph, scrims, achievements button and image spotlight. Reload resets the demo mail. Use the command button on the highlighted row or Cmd/Ctrl+K to open Get Me To Zero.

The list suite includes seven canonical row snapshots. The integration tests mount the real virtualizer, renderer hooks, modifier projection and fake transport. They exercise paging through a bulk selection, shrinking ranges, forward and backward focus fallback, split wraparound, attachment cards, banner activation and controller teardown. A headless Chrome run also exercised both themes, draft and search views, opening and closing a conversation, the snooze picker, right-click actions, archive and undo. At 1100 × 730, a synthetic 5,000-conversation scroll mounted 31 rows after 120 animation frames at 180 px per frame. Median and 95th-percentile frame intervals were both approximately 16.7 ms on this machine. These measurements cover local rendering with seeded data.

## F9 search and accessibility

- Search rows read the thread's entry in `useList().matches`. The row uses the returned subject and indexed snippet, preserves marked spans across truncation, and maps marked address runs back to their displayed names. For pages without runs, the shared search parser and highlighter apply positive `from:` and `to:` terms to their respective contacts and free text to the subject and snippet. A matching recipient is visible even when the sender column would ordinarily omit them. Other operators and negated terms do not add highlights.
- A populated conversation list is a multiselectable ARIA grid. The grid tracks its cursor with `aria-activedescendant`. Each row contains a native sender button for the main action alongside independent selection, star, label and hover controls. Clicking the row body follows the same open or selection rules. Enter and Space on a focused header or row button use native activation. Keyboard cursor movement from a control returns focus to the grid.
- Row labels use the background swatch's paired kit foreground in Snow and Carbon, as described in spec 17 §3.7. Seven Gmail swatches use the nearest passing shade in their kit color family. The missing slate-5 reference uses slate-10. Read rows keep chips opaque in unread mode. In Chromium, all 155 palette entries passed AA in both themes with a minimum contrast of 4.547:1.
- The web typecheck and all 197 web tests pass, including 34 thread-list tests. The sender and focused-tab Playwright regressions pass. Axe reported zero violations within `.ThreadListView` in both themes. The full inbox recheck still fails on the shell's `.shell-resize` separator, which is missing `aria-valuenow`. The report also lists a moderate duplicate landmark on `.LeftPane`. The inbox baseline retains only the separator.

## Mounting in the shell

```tsx
import { ListView } from './components/thread-list'

<ListView
  accountId={account.id}
  listId={listId}
  onSnooze={openTimePicker}
  onLabel={openLabelPicker}
  onUndoTicket={showModifierToast}
/>
```

Mount under the renderer's `DataContext`, inside a height-constrained content pane. The component supplies `AccountContext` for its descendants. The shell owns `.ContentPane.layout-ContentPane`, responsive rems, left rail, right pane, provider classes and theme. The integrated view registers zero window shortcut listeners by default. The preview opts into `localKeys`. Mount a single visible list per mailbox and list ID.

| Props | Contract |
| --- | --- |
| `accountId`, `listId` | Required. Accepts every core ListId, including label, split and search IDs. Switching IDs remounts the viewport and restores its stored anchor. |
| `onOpenThread(id)`, `onListChange(listId)` | Default to renderer router navigation. The standalone preview keeps its drill-down local. |
| `onFolders`, `onCompose`, `onSearch`, `onEscape`, `onSplitSettings` | Shell entry points. The list provides a basic folder menu and hide-empty control. |
| `onSnooze(ids)`, `onLabel(ids)`, `onCommand(ids)` | Open the owning picker with those captured IDs. Local fallbacks provide snooze presets, label add/remove and common actions. |
| `onMoveToSplit(ids, splitId)` | Handles arbitrary rule-based split moves. Built-in Important/Other and label-rule destinations use explicit label modifiers. |
| `onUndoTicket(ticket, description)` | Own the ticket across route changes. The local fallback shows Undo for eight seconds in the mounted list. `ticket.submitted` resolves separately from provider confirmation. |
| `onReply(id, mode)`, `onPreviewThread(id)`, `onPreviewAttachment(id, attachment)` | Compose a reply, reply-all or forward from the context menu, preview a settled hover after 100 ms, or open an attachment viewer. Attachment cards default to the service download URL. |
| `unreadMode`, `hideEmptySplits` | Increased unread contrast and unread tab counts, and a controlled hide-empty setting. Per-split hideWhenEmpty always applies. The standalone setting is persisted by mailbox. |
| `backdropUrl`, `onAchievements`, `onSpotlight` | Inbox-zero image and shell entry points for achievements and image information. |

`ThreadListItem` is exported for isolated row previews. It takes a thread ID and rank, geometry, list context, row state and the controller. Its subscription is to one thread. Split tabs and folder counts live in `../split-inbox/SplitTabs.tsx`. TanStack renders one contiguous overscanned block with stable IDs. The measured sample row follows the same gutter and flex rules as real rows. Scroll events persist offsets on a 100 ms debounce with an unmount flush.

## Command integration

Call `useThreadListController(listId)` under the same runtime and account as the list. It returns a stable controller while mounted and `undefined` before mount or after teardown. A sibling command component can subscribe without being a child of ListView. Register list-scope commands with the sibling command system's scope lifecycle. The preview's `preview/keys.ts` lists the standalone bindings.

| Controller calls | Semantics |
| --- | --- |
| `focusNext()`, `focusPrev()`, `focus(rank, scroll?)`, `focusFirst()`, `focusLast()` | Skip departing rows. Keyboard moves request nearest-edge scrolling. End fetches remaining pages. Ranks exclude date separators. |
| `open(id?)`, `toggleSelect(id?)`, `selectRange(id)`, `extendSelection(1 \| -1)`, `clearSelection()` | Default ID is the current cursor. Plain clicks open, multi-select clicks toggle, Shift extends, and Escape clears selection first. |
| `selectAllFromHere()`, `selectAll()` | Async. Resolve the remaining pages, then publish the complete ID selection atomically. Select All toggles a complete selection off. A subsequent selection change or unmount supersedes a pending request. |
| `targetIds(id?)` | Explicit ID, otherwise selected IDs, otherwise cursor. Omits departing rows. |
| `archiveFocusedOrSelected(id?, done = true)`, `trashFocusedOrSelected(id?)`, `toggleStar(id?)`, `toggleRead(id?)` | One optimistic ticket per invocation. Pass undefined and false to move the selection back to the inbox. Trash restores conversations in the Trash list. The store advances to the next surviving row, falling back to the previous one. |
| `snooze(id?)`, `snoozeUntil(until, ids?)`, `label()`, `modifyLabels(add, remove, ids?)`, `moveToSplit(splitId)`, `command(id?)` | Picker launchers and commit methods. Pass the original target IDs when applying a picker result. Snooze times are epoch milliseconds or null. |
| `switchSplit(delta)`, `goToList(id)`, `showNewMessages()`, `escape()` | Wrap through visible split tabs, route to a folder, reveal the top message, or clear selection and invoke the shell's back action. Split switching returns false outside a split family. |

## Reference and implementation decisions

| Reference | Applied behavior |
| --- | --- |
| 03 §§2–4.6, 12 §§3.9–4.9 | Text-only inbox rows. The left controls are a checkbox and the unread/star indicators. The preview account menu uses the shared Avatar. Importance determines split membership and has an accessibility description. |
| 03 §§3.2–3.7, 4.6–4.8 | 36 px rows, 68 px attachment rows, 48 px date groups, measured sender names, search-only counts, status precedence, highlight overlay, selection, 200 ms departure and 400 ms arrival. The source's text advance table and width calculation are in textMetrics.ts. Subject and snippet have a CSS gap. The named ThreadListSnippetSeparator in the source is a section heading in the Snippets folder. |
| 01 §3, 02, 17 §§3.6–3.7 | Responsive preview rems, original list CSS and Origin tokens, hashed label colors, Gmail palette classes, selected chip inversion. |
| 06 §4.2, 10 §§2.1, 4.1 | Repeat navigation, Shift ranges, Tab and Shift+Tab cycling, go-to sequences, counts below 1000, hidden tab collapse, selected-empty retention and two-folder bullet. |
| 07 §2.4, 09, 03 §4.9 | Search uses the same list and attachment cards. Visible search matches are bold. Scheduled and reminder dates use core formatting and the fallback picker uses core snooze presets. Loading, offline, error, ordinary empty, workflow empty and inbox-zero presentations are distinct. |
| 03 §§3.8–3.9, 4.3, 16 | Context menu, shared dialog focus management and queued Undo notifications. |

The shell and preview load `@ultrahuman/ui/styles.css`. The list keeps the original inbox-zero photo, 101-frame star asset, unread-dot sprites and row geometry. Avatars, action artwork, tooltips, dialogs and transient feedback use the shared kit.

## Deferred integration and fidelity limits

The reconciled contracts now cover viewport publishing, bulk selections, ordered senders and recipients, per-kind dates, attachment and invite summaries, status variants, count completeness and explicit split assignment. Search match runs are integrated in F9. Remaining thread-list consumer changes are tracked in the [server handoff](../../../../server/HANDOFF-RECONCILE.md#consumer-follow-ups).

- Ordinary rows still use participants and the last-message timestamp until message details are available. Attachment rows hydrate through `useThread` with mark-read disabled. Full summary and status adoption is pending.
- Select All still resolves all pages before dispatch. Viewport publishing, virtual bulk selection, bulk archive progress and seven-day undo history are pending.
- Tabs load each folder's first page for totals and keep folders visible while counts are unknown. Completeness and estimate flags are pending. Label-backed split moves apply their labels, and complex rule-based moves delegate to the host.
- The preview uses the original demo inbox-zero photograph. Daily image selection, account streak statistics, celebrations, referral URLs and full achievement history belong to the shell. Full split-rule editing, the compose editor, the production command palette and attachment viewer are integration entry points.
- Snapshots and Chrome interaction checks cover this branch. Live provider data, Electron integration and a pixel-diff against a running Superhuman account remain unverified.
