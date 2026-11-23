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

The web suite includes 27 list tests, seven canonical row snapshots, and ten data-layer tests. The integration tests mount the real virtualizer, renderer hooks, modifier projection and fake transport. They exercise paging through a bulk selection, shrinking ranges, forward and backward focus fallback, split wraparound, attachment cards, banner activation and controller teardown. A headless Chrome run also exercised both themes, draft and search views, opening and closing a conversation, the snooze picker, right-click actions, archive and undo. At 1100 × 730, a synthetic 5,000-conversation scroll mounted 31 rows after 120 animation frames at 180 px per frame. Median and 95th-percentile frame intervals were both approximately 16.7 ms on this machine. These measurements cover local rendering with seeded data.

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
| 03 §§2–4.6, 12 §§3.9–4.9 | Text-only inbox rows. The left controls are a checkbox and the unread/star indicators. A local Avatar appears in the preview account menu. Importance determines split membership and has an accessibility description. The source row has no separate importance glyph. |
| 03 §§3.2–3.7, 4.6–4.8 | 36 px rows, 68 px attachment rows, 48 px date groups, measured sender names, search-only counts, status precedence, highlight overlay, selection, 200 ms departure and 400 ms arrival. The source's text advance table and width calculation are in textMetrics.ts. Subject and snippet have a CSS gap. The named ThreadListSnippetSeparator in the source is a section heading in the Snippets folder. |
| 01 §3, 02, 17 §§3.6–3.7 | Responsive preview rems, original list CSS and Origin tokens, hashed label colors, Gmail palette classes, selected chip inversion. |
| 06 §4.2, 10 §§2.1, 4.1 | Repeat navigation, Shift ranges, Tab and Shift+Tab cycling, go-to sequences, counts below 1000, hidden tab collapse, selected-empty retention and two-folder bullet. |
| 07 §2.4, 09, 03 §4.9 | Search uses the same list and attachment cards. Visible search matches are bold. Scheduled and reminder dates use core formatting and the fallback picker uses core snooze presets. Loading, offline, error, ordinary empty, workflow empty and inbox-zero presentations are distinct. |
| 03 §§3.8–3.9, 4.3, 16 | Context menu, bottom-left undo notification, native modal focus management and local feedback while shared primitives are pending integration. |

The preview imports a verbatim copy of tokens.css, two SuperMailSans font files and the original `ftue-ibz-bg-origin.3d43a7dd8e88f5932cf6.jpg`. It has no runtime dependency on the original site's image hosts. The list uses the original 101-frame star asset, bundled unread-dot SVGs and locally extracted action paths. After merging the UI kit, import `@ultrahuman/ui/styles.css` at shell boot and apply its theme engine. Replace the preview tokens/fonts, Avatar, local icon wrappers, browser-title tooltips, dialog and feedback presentation with their shared equivalents. Preserve the source status sprite, list geometry and row event targets.

## Data-layer requests and fidelity limits

- List summaries need ordered sender and recipient summaries, per-kind dates, attachment descriptors and calendar-invite flags. Today rows use participants and lastMessageAt until message details are available. Visible attachment rows hydrate through useThread with markRead disabled.
- ThreadMeta needs send-failure, pending/offline draft, auto-reminder, reminder-error and shared-draft information for the remaining status variants. Team/share UI is hidden for the personal mailbox.
- A bulk target comprising a sort cutoff, tie exclusions and explicit additions would avoid materializing every page. Bulk-history storage would support the reference's seven-day Get Me To Zero undo. The local implementation uses the ordinary modifier ticket lifetime.
- Counts need completeness and estimate flags for the reference's plus suffix and estimated-count visibility retention. Current tabs load each folder's first page for totals, and keep folders visible while their counts are unknown. Built-ins use Inbox, Important, Other, then custom splits ordered by position.
- Arbitrary split moves need a typed assignment modifier or per-sender override. Label-backed moves apply their labels, and complex rule-based moves delegate to the host.
- Search highlighting currently uses the literal query. Provider hit offsets, separately highlighted snippets and contact matches for compound queries require additional search metadata.
- The preview uses the original demo inbox-zero photograph. Daily image selection, account streak statistics, celebrations, referral URLs and full achievement history belong to the shell. Full split-rule editing, the compose editor, the production command palette and attachment viewer are integration entry points.
- Snapshots and Chrome interaction checks cover this branch. Live provider data, Electron integration and a pixel-diff against a running Superhuman account remain unverified.
