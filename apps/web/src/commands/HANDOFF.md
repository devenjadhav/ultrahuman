# Renderer keyboard and command system

Mount the provider once beneath DataContext and AccountContext. Key it by the active mailbox ID so undo tickets, saved queries and picker targets expire on an account switch. The provider installs the window dispatcher and renders Command, its pickers, the help sheet, contextual right pane and teaching hints.

```tsx
import { CommandSystemProvider } from './commands/shortcuts'

<AccountContext.Provider value={account.id}>
  <CommandSystemProvider key={account.id} listId={backgroundListId}
    draftId={focusedDraftId} messageId={focusedMessageId}
    flags={{ team: isTeam, ai: canUseAI, sendAndDone }}>
    <MailboxShell />
  </CommandSystemProvider>
</AccountContext.Provider>
```

All props besides children are optional. Supply the background list when the router cannot resolve it. Pass the draft ID for an embedded reply. Compose routes supply their own draft ID. The active account supplies Microsoft mode. Flags include developer shortcuts, demo hint suppression and askAIFromCommand for the query-driven AI suggestion. The disabled prop suspends window shortcuts. A host with its own right pane may pass panels={false} and mount ShortcutPanel from components/shortcuts-help/Panels.

## Keyboard ownership

Mount useScope(region) in the active view. For panes kept mounted in the background, call useCommandSystem().push(region) on focus entry and call its disposer on exit. Core scope priority handles nested views. Regions such as search, calendar, calendar-create, action-pane, recipient-list, list-header, label-switcher, and color-picker narrow the bindings. The palette takes keyboard focus and retains the primary region for suggestion assembly. An iframe editor needs event forwarding from its owner.

Call useCommand('MARK_DONE') to get an action for a menu or toolbar. Use useMouseCommand('MARK_DONE') when a click should also teach its shortcut. The function returns whether it accepted the command. Components can call showHintTooltip(id, source, duration) and dismissHint(id) from components/hints/ShowHintTooltip. Explicit dismissal persists in preferences.

Register a memoized definition for a live editor or control. The latest mounted matching ID takes precedence. Use a distinct ID to add an action. A when predicate gates keyboard and palette invocation.

```tsx
import { useMemo } from 'react'
import { useRegionalCommand, useScope, type AppCommand } from './commands/shortcuts'

function EditorCommands({ toggleBold, editable }: EditorProps) {
  useScope('compose')
  const command = useMemo<AppCommand>(() => ({
    id: 'FORMAT_BOLD', title: 'Bold', section: 'Format',
    scopes: ['compose'], keys: ['mod+b'],
    when: () => editable,
    run: () => toggleBold(),
  }), [editable, toggleBold])
  useRegionalCommand(command)
  return null
}
```

Specify a picker of time, label, contact or split to request an argument. The execution context includes the active mailbox, region, threads, focused draft/message, presentation flags and selection count. Dates arrive as epoch milliseconds in argument.at, with onlyIfNoReply for conditional operations. Entity picks supply argument.value.

## Feature intents

Subscribe on mount for actions owned by other UI surfaces. onAppIntent returns its disposer. An intent includes the account, region, target thread IDs, optional draft and message IDs and the selected argument. Shortcuts supply the resolved key in argument.key, including the direction for grouped navigation commands. The fallback logs the command ID when there are no subscribers. The preview displays the last deferred action.

```tsx
useEffect(() => onAppIntent(intent => {
  if (intent.accountId !== account.id) return
  if (intent.id === 'REPLY') openReply(intent.threadIds[0], intent.messageId)
  if (intent.id === 'SEND_LATER') setDraftSchedule(intent.draftId, intent.argument)
}), [account.id, openReply, setDraftSchedule])
```

Supported thread modifiers, undo tickets, cursor, selection, routing, splits, theme and local toggles work directly. Settings links use command-derived route segments. Editor operations, Get Me To Zero, account authorization, sharing, AI, provider automation and native commands need their owning UI subscribers. Electron owns system accelerators. The thread palette also exposes browser printing.

## Preview and verification

From the repository root with Node 22, run the following commands. Open /commands-preview.html on the Vite origin.

```sh
npm install
VITE_ULTRAHUMAN_FAKE=1 npm run dev -w @ultrahuman/web
npm run typecheck -w @ultrahuman/web
npm test -w @ultrahuman/web
```

The preview uses the fake transport, account store and real modifier queue. Browse with J/K, select with X, star with S, archive with E, trash with # and undo with Z. H opens Remind me, L toggles labels and V moves threads. The theme button switches themes. ? opens searchable help.

The tests cover the shortcut inventory, platform normalization, conflict-free engine registration, score and follow ordering, saved queries, nested pickers, live focus and typing, focus restoration, undo, snooze presets, label creation, frozen picker targets, contacts, help groups, bulk rows and persistent hints.

### Read status and filter shortcuts (F10)

In both the list and the reader, U toggles read status. On a mixed selection, U marks every selected conversation read. Pressing U again marks them all unread. The reader targets the open conversation even when its background list has a selection.

Shift+U toggles `is:unread`. On Gmail, Shift+I and Shift+S toggle `is:important` and `is:starred`. A filter shortcut opens the search route and focuses the results list so the next keystroke can toggle it off. Clearing the last filter leaves an empty search query. A conversation opened from search retains its background query, including other filters and quoted text. Typing into the search field still edits the query.

The catalog tests compare all 17 U/I/S bindings with `docs/spec/shortcuts.json` and dispatch their scoped variants on macOS and Windows. Run `npm run test:e2e -- --grep 'Shift\+U|U toggles'` for the headless Chromium checks against mock Gmail. The mailbox and preferences contract follow-ups remain tracked in `apps/server/HANDOFF-RECONCILE.md`.

## Decisions and integration limits

- Spec 06 and shortcuts.json define the inventory. Specs 03, 05 and 07 refine list, editor and search behavior. Specs 09, 10, 13, 16 and 17 refine reminders, splits, account-switch eligibility, settings titles, dialogs, hint timing and label deltas. Spec 13 confirms Settings has a palette entry and the reference leaves Mod+, unbound. Unconfirmed help bindings including Send Instantly are available as intents.
- In a list, Mod+Shift+A selects all loaded rows. In a thread and compose it shares availability. Shift+H in a thread expands its header. A selected editor range or caret in a link takes Mod+K for hyperlink editing.
- The palette uses the spec's command-score algorithm, default weights, aliases, follow ordering and first-registration deduplication. Core fuzzy ranges drive highlighting. Per-feature recency, hint preferences and local toggles live under ultrahuman.ui.commandPreferences. Saved queries belong to the provider instance.
- The preview and production shell use shared tokens, fonts and catalog icons. Unmapped actions use the original Command mark. Native scrolling substitutes for SimpleBar. Personalized Smart Send, experiment-specific tutorial content and the full developer feature-flag inventory remain integration work.
- Selection operates on loaded non-departing thread IDs. Page navigation uses ten-row steps until the virtualizer exposes viewport bounds. Custom splits follow store order. Presence of configured splits approximates Important/Other mode pending an account setting. Label creation and sender or domain moves use the shared alert presenter.
- A picker captures its target thread IDs at launch. Create-label then apply waits for terminal success, refreshes account labels and resolves the provider ID before applying. The desktop shell, provider transport and the live cross-feature consumers require integration testing.

## Data-layer requests

1. Expose typed account preferences for command nudges, recent picks, reminder defaults, experiment flags, unified inbox and synced toggles. Add a provider selection cutoff for bulk actions and viewport bounds for paging.
2. Extend snooze to carry the reply trigger, or expose an atomic create-reminder-and-archive operation. Today snooze sends the supported until value. The picker remembers the chosen condition. Thread reminders without archiving already send remind.onlyIfNoReply. Draft scheduling needs the editor's conditional-send and Smart Send state.
3. Return the created provider label or folder ID. Expose Outlook folder/category distinctions, provider folder hierarchy, transactional move-with-reminder-cancellation and persistent sender/domain relabel operations.
4. Share undo ownership and success feedback across the window so notifications from other features can participate. Currently Z undoes the last invertible command dispatched through the provider within the modifier manager's eight-second window.

## Command table

The table gives baseline titles and regional bindings. Mod is Command on macOS and Ctrl on Windows. The ChromeOS account-switch modifier is Ctrl. Escape also accepts Control+[ on macOS and backtick when enabled. Active account, flags, editor state and focused region select the applicable variant. The G hold menu has a timer alongside the core sequence engine. Command and Electron regions identify component-owned and native bindings.

| ID | Title | Keys | Regions |
| --- | --- | --- | --- |
| COMMAND_PALETTE | Superhuman Command | mod+k, mod+shift+k | global |
| SHORTCUTS_HELP | Shortcuts | ? | list, thread, list-header, global |
| ASK_AI | Ask AI | ?, mod+shift+?, mod+?, mod+shift+/ | list, thread, list-header, ai-home, compose, search, calendar |
| NEW_AI_CONVERSATION | New Ask AI Conversation | mod+shift+j | global |
| COMPOSE | Compose | c | list, thread, list-header, ai-home, label-switcher |
| POP_OUT_COMPOSE | Pop Out Compose | shift+c | list, thread, list-header, ai-home, label-switcher |
| SEARCH | Search | /, mod+/, & | list, thread, list-header, ai-home, label-switcher, calendar, action-pane, read-only-snippet |
| USE_SNIPPETS | Use Snippet | mod+; | global |
| USE_SNIPPET_INLINE | Use Snippet Inline | ; | compose |
| WRITE_WITH_AI | Write with AI | mod+j | global |
| CYCLE_APP_FOCUS | Toggle Focus | mod+d | global |
| SHARE_CONVERSATION | Share Conversation | mod+s | global |
| COPY_SHAREABLE_CONVERSATION_LINK | Copy Link to Shared Conversation | — | global |
| COPY_PRIVATE_CURRENT_LOCATION_LINK | Copy Private Link to Current Location | Mac ctrl+/ · Win alt+/ | global |
| SWITCH_ACCOUNT_N | Switch Accounts | Mac ctrl+1, ctrl+2, ctrl+3, ctrl+4, ctrl+5, ctrl+6, ctrl+7, ctrl+8, ctrl+9 · Win alt+1, alt+2, alt+3, alt+4, alt+5, alt+6, alt+7, alt+8, alt+9 | global |
| ADD_ACCOUNT | Add Account | Mac ctrl+0 · Win alt+shift+0 | global |
| CALENDAR_DAY | Open Day | 0 | list, thread, list-header, ai-home |
| CYCLE_RIGHT_PANE_GLOBAL | Cycle sidebars (compose-safe) | Mac mod+shift+0 · Win alt+0 | global |
| SEE_YOUR_WEEK | Open Week | 2 | list, thread, list-header, ai-home |
| CALENDAR_PREV_DAY | Previous Day/Week | Mac -, mod+shift+- · Win -, alt+- | list, thread, calendar |
| CALENDAR_NEXT_DAY | Next Day/Week | Mac =, +, mod+shift+= · Win =, +, alt+= | list, thread, calendar |
| CALENDAR_TODAY | Go to today | mod+shift+0 | calendar |
| INSTANT_EVENT | Create Event | b | list, thread, list-header, ai-home, compose |
| CREATE_EVENT | Create Empty Event | shift+b | global |
| SHARE_AVAILABILITY | Share Availability | mod+shift+a | thread, compose, calendar |
| INSTANT_INTRO | Instant Intro | mod+shift+i | list, thread, compose, recipient-list, action-pane |
| VIEW_RAW_EMAIL_DATA | View Raw Email Data | \|, ctrl+\| | list, thread |
| UNDO | Undo | z, mod+z | list, thread, alert, list-header, action-pane, ai-home, read-only-snippet |
| THREAD_OPEN | Open | enter, o | list |
| BACK | Back | Mac escape, backspace, ctrl+[ · Win escape, backspace | list, thread, ai-home |
| MOVE_UP | Previous Conversation | Mac k, up, ctrl+k, p, ctrl+p · Win k, up, alt+k, p, alt+p | list |
| MOVE_DOWN | Next Conversation | Mac j, down, ctrl+j, n, ctrl+n · Win j, down, alt+j, n, alt+n | list |
| OPEN_LABEL_MENU | Open Label Menu | left | list, ai-home |
| MOVE_RIGHT | Superhuman Focus right | right | list |
| JUMP_TOP | Jump to Top | mod+up, home, g g | list, ai-home |
| JUMP_BOTTOM | Jump to Bottom | mod+down, end, shift+g | list, ai-home |
| PAGE_UP | Page Up | pageup, shift+space | list, thread |
| PAGE_DOWN | Page Down | pagedown, space | list, thread |
| REPLY_ALL | Reply All | a, enter | list, thread |
| REPLY | Reply | r | list, thread |
| FORWARD | Forward | f | list, thread |
| SELECT_THREAD | Select Conversation | x | list |
| SELECT_ALL_FROM_HERE | Select All From Here | mod+a | list |
| SELECT_ALL | Select All | mod+shift+a | list |
| DESELECT_ALL | Clear Selection | mod+alt+a | list |
| EXTEND_SELECTION_UP | Extend selection up | shift+up, shift+k | list |
| EXTEND_SELECTION_DOWN | Extend selection down | shift+down, shift+j | list |
| NEXT_SPLIT | Next Split Inbox | tab | list, list-header, ai-home |
| PREVIOUS_SPLIT | Previous Split Inbox | shift+tab | list, list-header, ai-home |
| FILTER_UNREAD | Filter: Unread | shift+u | list, list-header, ai-home, label-switcher, thread, read-only-snippet, action-pane |
| FILTER_STARRED | Filter: Starred | shift+s | list, list-header, ai-home, label-switcher, thread, read-only-snippet, action-pane |
| FILTER_IMPORTANT | Filter: Important | shift+i | list, list-header, ai-home, label-switcher, thread, read-only-snippet, action-pane |
| FILTER_NO_REPLY | Filter: No reply | shift+r | list |
| FILTER | Filter Conversations | — | list |
| COPY_MESSAGE_OR_CONVERSATION | Copy Message / Conversation Contents | mod+c | list, thread |
| MARK_DONE | Mark Done | e | list, thread, action-pane |
| MARK_NOT_DONE | Mark not Done | shift+e | list, thread |
| REMOVE_FROM_LABEL | Remove from Label | y | list, thread |
| REMOVE_LABEL_NEXT | Remove Label, Next | [ | list, thread |
| REMOVE_LABEL_PREVIOUS | Remove Label, Previous | ] | list, thread |
| REMOVE_ALL_LABELS | Remove all Labels | shift+y | list, thread |
| MARK_SPAM | Mark Spam | ! | list, thread |
| TRASH | Trash | #, del, \, alt+3 | list, thread, action-pane |
| STAR | Star | s | list, thread, action-pane |
| MARK_UNREAD | Mark Read or Unread | u | list, thread, action-pane |
| MUTE | Mute | shift+m | list, thread |
| MUTE_HINT | Mute hint | m | list |
| TOGGLE_SUMMARY | Summarize | i | list, thread, action-pane |
| UNSUBSCRIBE | Unsubscribe | mod+u | list, thread, action-pane |
| SNOOZE | Remind Me | h, mod+shift+h | list, thread, action-pane |
| LABEL | Label | l | list, thread, action-pane |
| MOVE | Move | v | list, thread, action-pane |
| OPEN | Open Links & Attachments | mod+o | list, thread, action-pane |
| SHOW_NEW_MESSAGES | Show New Messages | shift+n | thread |
| COMPOSE_COMMENT | Comment | m, mod+shift+m, mod+alt+m | thread, compose |
| EXPAND_COLLAPSE_HEADER | Expand/Collapse Header | shift+h | thread |
| EXPAND_COLLAPSE_CURRENT | Expand Message | o | thread |
| EXPAND_COLLAPSE_ALL | Expand All Messages | shift+o | thread |
| REPLY_ALL_POP_OUT | Reply All, Pop Out Draft | shift+enter, shift+a | thread |
| REPLY_POP_OUT | Reply, Pop Out Draft | shift+r | thread |
| FORWARD_POP_OUT | Forward, Pop Out Draft | shift+f | thread |
| THREAD_JUMP_TOP | Jump to Top (thread) | mod+up, home, shift+p, g g | thread |
| THREAD_JUMP_BOTTOM | Jump to Bottom (thread) | mod+down, end, shift+g | thread |
| MESSAGE_PREVIOUS | Previous Message | Mac p, ctrl+p, up, ctrl+k · Win p, alt+p, up, alt+k | thread |
| MESSAGE_NEXT | Next Message | Mac n, ctrl+n, down, ctrl+j · Win n, alt+n, down, alt+j | thread |
| CYCLE_LINKS | Cycle Through Links | tab | thread |
| CHANGE_TO | Reply All, Change To | mod+shift+o | thread, compose |
| CHANGE_CC | Reply All, Change CC | mod+shift+c | thread, compose |
| CHANGE_BCC | Reply All, Change BCC | mod+shift+b | thread, compose |
| CHANGE_SUBJECT | Reply All, Change Subject | mod+shift+s | thread, compose, read-only-snippet, recipient-list |
| CHANGE_FROM | Reply All, Change From | mod+shift+f | thread, compose |
| DELETE_COMMENT | Delete Comment | mod+backspace | thread |
| ADD_REACTION | Comment Emoji Reaction | : (display) | thread |
| ACTION_PANE_BACK | Action pane: back | enter | action-pane |
| ACTION_PANE_RIGHT | Action pane: move right | right, tab | action-pane |
| ACTION_PANE_UP_DOWN | Action pane: navigate | Mac up, down, k, j, ctrl+k, ctrl+j, ctrl+p, ctrl+n · Win up, down, k, j, alt+k, alt+j, alt+p, alt+n | action-pane |
| GO_TO_INBOX | Go to Inbox / Important | g i | list, thread, read-only-snippet, action-pane, list-header, calendar, label-switcher, ai-home |
| GO_TO_OTHER | Go to Other | g o | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_ALL | Go to All Mail | g a | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_SENT | Go to Sent | g t | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_DONE | Go to Done | g e | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_DRAFTS | Go to Drafts | g d | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_REMINDERS | Go to Reminders | g h | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_MUTED | Go to Muted | g m, g shift+m | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_SNIPPETS | Go to Snippets | g ; | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_SPAM | Go to Spam | g ! | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_TRASH | Go to Trash | g # | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_TO_STARRED | Go to Starred | g s | list, thread, read-only-snippet, action-pane, list-header, calendar, label-switcher, ai-home |
| GO_TO_THREAD_LIST | Back to list | g u | thread, read-only-snippet, action-pane |
| GO_TO_LABEL | Go to Label … | g l, g f | list, thread, list-header, calendar, label-switcher, ai-home |
| GO_MENU | Go to… panel | hold G for 200 ms | list, thread |
| LABEL_SWITCHER_NAV | Label switcher: navigate | Mac up, k, ctrl+k, p, ctrl+p, down, j, ctrl+j, n, ctrl+n · Win up, k, alt+k, p, alt+p, down, j, alt+j, n, alt+n | label-switcher |
| LABEL_SWITCHER_SELECT | Label switcher: select | enter | label-switcher |
| LABEL_SWITCHER_CLOSE | Label switcher: close | Mac esc, mod+right, right, ctrl+[ · Win esc, mod+right, right | label-switcher |
| LABEL_SWITCHER_EDGES | Label switcher: top/bottom | mod+up, home, shift+k, mod+down, end, shift+j, pageup, shift+space, pagedown, space, tab, shift+tab | label-switcher |
| THREAD_LIST_HEADER_NAV | Header: navigate | Mac down, j, ctrl+j, escape, enter, left, right, ctrl+[ · Win down, j, alt+j, escape, enter, left, right | list-header |
| AI_HOME_NAV | AI Home: navigate | k, up, p, j, down, n | ai-home |
| AI_HOME_TASK_DONE | AI Home: mark task done | e | ai-home |
| AI_HOME_TASK_DISMISS | AI Home: dismiss task | # | ai-home |
| AI_HOME_OPEN | AI Home: open task | enter | ai-home |
| SEND | Send | mod+enter | compose |
| SEND_AND_MARK_DONE | Send + Mark Done | mod+shift+enter | compose |
| SEND_INSTANTLY | Send Instantly | mod+shift+z | compose |
| SEND_LATER | Send later | mod+shift+l | compose |
| REMIND_ME_DRAFT | Remind Me | mod+shift+h | compose |
| ATTACH | Attach | mod+shift+u | compose, recipient-list |
| INSERT_IMAGE | Insert Image | — | compose |
| USE_EMOJI | Use Emoji | : | compose |
| DISCARD_DRAFT | Discard Draft | mod+shift+,, mod+shift+. | compose, list |
| POP_OUT_DRAFT | Pop Out Draft / Pop In Draft | mod+shift+p | compose |
| POP_OUT_AND_SEARCH | Pop Out Draft & Search | mod+/ | compose |
| TOGGLE_SHARE_DRAFT | Share Draft | mod+s | compose, recipient-list |
| COMPOSE_ESCAPE | Leave compose | Mac esc, ctrl+[ · Win esc | compose |
| COMPOSE_SHIFT_DATE | Shift date | Mac mod+shift+-, mod+shift+= · Win alt+-, alt+= | compose |
| FORMAT_BOLD | Bold | mod+b | compose |
| FORMAT_ITALIC | Italics | mod+i | compose |
| FORMAT_UNDERLINE | Underline | mod+u | compose |
| FORMAT_LINK | Hyperlink | mod+k | compose |
| FORMAT_COLOR | Color | mod+o | compose |
| FORMAT_STRIKETHROUGH | Strikethrough | mod+shift+x | compose |
| FORMAT_NUMBERS | Numbers | mod+shift+7 | compose |
| FORMAT_BULLETS | Bullets | mod+shift+8 | compose |
| FORMAT_QUOTE | Quote | mod+shift+9 | compose |
| FORMAT_INDENT_LIST | Indent List / Outdent List | tab, shift+tab | compose |
| FORMAT_INDENT | Increase / Decrease Indent | mod+], mod+[ | compose |
| BACKTICK_AS_ESCAPE | Backtick as Escape | alt+shift+` | compose |
| RECIPIENT_NAV | Recipients: navigate | left, right, shift+left, shift+right | recipient-list |
| RECIPIENT_MOVE | Recipients: move to other field | alt+up, alt+down | recipient-list |
| RECIPIENT_EDIT | Recipients: select all / undo / redo | Mac mod+a, mod+z, mod+shift+z, mod+y, escape, ctrl+[ · Win mod+a, mod+z, mod+shift+z, mod+y, escape | recipient-list |
| COLOR_PICKER | Colour picker | Mac left, right, up, down, mod+left, mod+right, mod+up, mod+down, tab, shift+tab, mod+o, mod+shift+o, enter, space, esc, ctrl+[ · Win left, right, up, down, mod+left, mod+right, mod+up, mod+down, tab, shift+tab, mod+o, mod+shift+o, enter, space, esc | color-picker |
| CALENDAR_CREATE_SAVE | Save Event | mod+enter | calendar-create |
| CALENDAR_CREATE_CANCEL | Discard Event | mod+shift+,, mod+shift+. | calendar-create |
| CALENDAR_MEET_WITH | Meet With | m | calendar, global |
| CRM_FORM | CRM contact form | Mac esc, mod+enter, mod+shift+,, mod+shift+., ctrl+[ · Win esc, mod+enter, mod+shift+,, mod+shift+. | crm-form |
| PALETTE_NAVIGATE | Palette: move highlight | up, down, mod+up, mod+down | command |
| PALETTE_INVOKE | Palette: run command | enter, tab | command |
| PALETTE_DROPDOWN | Palette: dropdown | Mac right, left, enter, tab, esc, j, k, up, down, ctrl+[ · Win right, left, enter, tab, esc, j, k, up, down | command |
| PALETTE_ESC | Palette: escape | Mac esc, ctrl+[ · Win esc | command |
| PALETTE_COPY_TITLE | Palette: copy highlighted title (dev) | mod+c | command |
| ELECTRON_NEW_TAB | New Tab | mod+t | electron |
| ELECTRON_NEW_WINDOW | New Window | mod+n | electron |
| ELECTRON_CLOSE_TAB | Close Tab | mod+w | electron |
| ELECTRON_CLOSE_WINDOW | Close Window | mod+shift+w | electron |
| ELECTRON_NEXT_TAB | Next Tab | mod+shift+] | electron |
| ELECTRON_PREVIOUS_TAB | Previous Tab | mod+shift+[ | electron |
| ELECTRON_PRINT | Print | mod+p | electron, thread |
| ELECTRON_RELOAD | Reload | mod+r | electron |
| ELECTRON_ZOOM | Increase / Decrease / Reset Font Size | mod+=, mod+-, mod+0 | electron |
| ELECTRON_FIND | Find Within Page | mod+f, mod+g, escape, ctrl+[ | electron |
| ELECTRON_PASTE_MATCH_STYLE | Paste and Match Style | mod+shift+v | electron |
| ELECTRON_QUIT | Quit Superhuman | ctrl+q | electron |
| DEVELOPER_TOGGLE_BASELINE | Developer: Baseline Grid | Mac ctrl+g · Win alt+g | global |
| DEVELOPER_TOGGLE_THEME | Developer: Toggle Theme (Carbon/Snow) | Mac ctrl+t · Win alt+t | global |
| DEVELOPER_TOGGLE_THEME_SAME_TONE | Developer: Toggle Theme Same Tone | ctrl+shift+t | global |
| DEBUG_INBOX_ZERO_IMAGE | Developer: Debug Inbox Zero Images | alt+left, alt+right, alt+down, alt+up | list |
| LEARN | Learn | — | global |
| GETTING_STARTED_CHECKLIST | Getting Started Checklist | — | global |
| HELP_CENTER | Help Center | — | global |
| GUIDES | Guides | — | global |
| SHARE_FEEDBACK | Share Feedback | — | global |
| CONTACT_US | Contact Us | — | global |
| BILLING_SUPPORT | Billing Support | — | global |
| ATTEND_A_LIVE_WEBINAR | Attend a Live Webinar | — | global |
| TALK_TO_SALES | Talk to Sales | — | global |
| ATTEND_CALENDAR_WEBINAR | Attend Calendar Webinar | — | global |
| ATTEND_MOBILE_WEBINAR | Attend Mobile Webinar | — | global |
| COMPOSE_TO_EMAIL | Compose to {email} | — | global |
| NOTE_TO_SELF | Note to self | — | global |
| REFER_EMAIL_TO_SUPERHUMAN_MAIL | Refer {email} to Superhuman Mail | — | global |
| REFER_TO_SUPERHUMAN_MAIL | Refer to Superhuman Mail | — | global |
| COPY_REFERRAL_LINK | Copy Referral Link | — | global |
| ADD_EMAIL_TO_TEAM | Add {email} to Team | — | global |
| ADD_TO_TEAM | Add to Team | — | global |
| COPY_TEAM_JOIN_LINK | Copy Team Join Link | — | global |
| BULK_ACTIONS | Bulk Actions | — | global |
| SIGNATURE_S | Signature(s) | — | global |
| AUTO_BCC_SETTINGS | Auto Bcc Settings | — | global |
| EMOJI_SETTINGS | Emoji Settings | — | global |
| OUT_OF_OFFICE_REPLY_SETTINGS | Out of Office Reply Settings | — | global |
| INSTANT_INTRO_SETTINGS | Instant Intro Settings | — | global |
| OPEN_OUTLOOK | open Outlook | — | global |
| REDIRECT_TO_SUPERHUMAN_MAIL | Redirect to Superhuman Mail | — | global |
| SETTINGS | Settings | — | global |
| CALENDAR_SETTINGS | Calendar Settings | — | global |
| SCHEDULING_SETTINGS | Scheduling Settings | — | global |
| NOTIFICATION_SETTINGS | Notification Settings | — | global |
| BLOCKED_SENDERS | Blocked Senders | — | global |
| AUTO_ADVANCE_SETTINGS | Auto Advance Settings | — | global |
| DOWNLOAD_SETTINGS | Download Settings | — | global |
| ACCOUNT_SETTINGS | Account Settings | — | global |
| IMAGE_SETTINGS | Image Settings | — | global |
| REMINDER_SETTINGS | Reminder Settings | — | global |
| AUTO_DRAFT_SETTINGS | Auto Draft Settings | — | global |
| PERSONALIZATION | Personalization | — | global |
| CUSTOM_AGENT_BUILDER | Custom Agent Builder | — | global |
| GENERATE_MCP_TOKEN | Generate MCP Token… | — | global |
| THEME_SETTINGS | Theme Settings | — | global |
| CHECK_FOR_UPDATES | Check for Updates | — | global |
| UPGRADE_TO_BUSINESS | Upgrade to Business | — | global |
| CANCEL_SUBSCRIPTION | Cancel Subscription | — | global |
| JUMP_TO_DATE | Jump to Date | — | global |
| CLOSE_CALENDAR | Close Calendar | 1 | list, thread, calendar |
| CREATE_BOOKING_PAGE | Create Booking Page | — | global |
| SHOW_WEEKENDS | Show Weekends | — | global |
| HIDE_WEEKENDS | Hide Weekends | — | global |
| SHOW_DECLINED_EVENTS | Show Declined Events | — | global |
| HIDE_DECLINED_EVENTS | Hide Declined Events | — | global |
| START_TUTORIAL | Start Tutorial | — | global |
| VERSION_INFO | Version Info | — | global |
| SIGN_OUT | Sign Out | — | global |
| SET_THEME_DARK | Set Theme: Dark | — | global |
| SET_THEME_LIGHT | Set Theme: Light | — | global |
| SET_THEME_MATCH_MACOS | Set Theme: Match macOS | — | global |
| SET_THEME_MATCH_WINDOWS | Set Theme: Match Windows | — | global |
| SET_THEME_MATCH_OPERATING_SYSTEM | Set Theme: Match operating system | — | global |
| SET_THEME_STYLE_SUPERHUMAN | Set Theme Style: Superhuman | — | global |
| SET_THEME_STYLE_CLASSIC | Set Theme Style: Classic | — | global |
| SET_THEME_SNOW | Set Theme: Snow | — | global |
| SET_THEME_CARBON | Set Theme: Carbon | — | global |
| INBOX_ZERO_ENABLE_ANIMATED_IMAGES | Inbox Zero: Enable Animated Images | — | global |
| INBOX_ZERO_DISABLE_ANIMATED_IMAGES | Inbox Zero: Disable Animated Images | — | global |
| ENABLE_BACKTICK_AS_ESCAPE | Enable Backtick as Escape | — | global |
| DISABLE_BACKTICK_AS_ESCAPE | Disable Backtick as Escape | — | global |
| ENABLE_EMAIL_NOTIFICATIONS | Enable Email Notifications | — | global |
| DISABLE_EMAIL_NOTIFICATIONS | Disable Email Notifications | — | global |
| ENABLE_SEND_MARK_DONE | Enable Send + Mark Done | — | global |
| DISABLE_SEND_MARK_DONE | Disable Send + Mark Done | — | global |
| ENABLE_RSVP_MARK_DONE | Enable RSVP + Mark Done | — | global |
| DISABLE_RSVP_MARK_DONE | Disable RSVP + Mark Done | — | global |
| SHOW_COMMENT_BAR | Show Comment Bar | — | global |
| HIDE_COMMENT_BAR | Hide Comment Bar | — | global |
| ENABLE_CONVERT_HYPHEN_TO_BULLETED_LIST | Enable Convert Hyphen to Bulleted List | — | global |
| DISABLE_CONVERT_HYPHEN_TO_BULLETED_LIST | Disable Convert Hyphen to Bulleted List | — | global |
| SHOW_SENDER_FULL_NAMES | Show Sender Full Names | — | global |
| HIDE_SENDER_FULL_NAMES | Hide Sender Full Names | — | global |
| INCREASE_UNREAD_CONTRAST | Increase Unread Contrast | — | global |
| DECREASE_UNREAD_CONTRAST | Decrease Unread Contrast | — | global |
| ENABLE_TEAM_READ_STATUSES | Enable (Team) Read Statuses | — | global |
| DISABLE_TEAM_READ_STATUSES | Disable (Team) Read Statuses | — | global |
| ENABLE_RECENT_OPENS | Enable Recent Opens | — | global |
| DISABLE_RECENT_OPENS | Disable Recent Opens | — | global |
| ENABLE_TEAM_REPLY_INDICATORS | Enable Team Reply Indicators | — | global |
| DISABLE_TEAM_REPLY_INDICATORS | Disable Team Reply Indicators | — | global |
| ENABLE_QUICK_TIPS | Enable Quick Tips | — | global |
| DISABLE_QUICK_TIPS | Disable Quick Tips | — | global |
| ENABLE_AUTOCORRECT | Enable Autocorrect | — | global |
| DISABLE_AUTOCORRECT | Disable Autocorrect | — | global |
| ENABLE_AUTOCOMPLETE | Enable Autocomplete | — | global |
| DISABLE_AUTOCOMPLETE | Disable Autocomplete | — | global |
| AUTOCORRECT_SETTINGS | Autocorrect Settings | — | global |
| NEW_AUTO_LABEL | New Auto Label | — | global |
| COPY_TO_PRIVATE_SNIPPETS | Copy to Private Snippets | — | global |
| CREATE_SNIPPET | Create Snippet | — | global |
| CREATE_SNIPPET_FROM_DRAFT | Create Snippet from Draft | — | global |
| CREATE_SNIPPET_FROM_MESSAGE | Create Snippet from Message | — | global |
| SHOW_IMAGES | Show Images | — | global |
| GET_ME_TO_ZERO | Get Me To Zero | — | global |
| DOWNLOAD_SUPERHUMAN_MAIL_ON_MOBILE | Download Superhuman Mail on Mobile | — | global |
| DOWNLOAD_SUPERHUMAN_MAIL_FOR_MACOS | Download Superhuman Mail for macOS | — | global |
| DOWNLOAD_SUPERHUMAN_MAIL_FOR_WINDOWS | Download Superhuman Mail for Windows | — | global |
| SUPERHUMAN_AI_SETTINGS | Superhuman AI Settings | — | global |
| MCP_CONNECT_YOUR_AI_TOOLS_TO_SUPERHUMAN_MAIL | MCP (connect your AI tools to Superhuman Mail) | — | global |
| AUTO_LABEL_SETTINGS | Auto Label Settings | — | global |
| AUTO_LABEL_LIBRARY | Auto Label Library | — | global |
| HIDE_EMPTY_SPLIT_INBOXES | Hide Empty Split Inboxes | — | global |
| SPLIT_INBOX_LIBRARY | Split Inbox Library | — | global |
| AUTO_ARCHIVE_SETTINGS | Auto Archive Settings | — | global |
| ALWAYS_AUTO_ARCHIVE_SENDER_EMAIL | Always Auto Archive Sender: {email} | — | global |
| NEVER_AUTO_ARCHIVE_SENDER_EMAIL | Never Auto Archive Sender: {email} | — | global |
| OPEN_SOURCE_ATTRIBUTION | Open Source Attribution | — | global |
| ADD_FILE_TO_KNOWLEDGE_BASE | Add File to Knowledge Base | — | global |
| ADD_LINK_TO_KNOWLEDGE_BASE | Add Link to Knowledge Base | — | global |
| ACHIEVEMENTS | Achievements | — | global |
| SHOW_MARK_DONE_ACHIEVEMENTS | Show Mark Done Achievements | — | global |
| SHOW_SEND_ACHIEVEMENTS | Show Send Achievements | — | global |
| SHOW_IZ_ACHIEVEMENTS | Show IZ Achievements | — | global |
| SALESFORCE_SETTINGS | Salesforce Settings | — | global |
| HUBSPOT_SETTINGS | HubSpot Settings | — | global |
| PIPEDRIVE_SETTINGS | Pipedrive Settings | — | global |
| COPY_PRIVATE_LINK_TO_CONVERSATION | Copy Private Link to Conversation | — | global |
| BILLING_PAGE | Billing Page | — | global |
| ADD_PAYMENT | Add Payment | — | global |
| UPDATE_PAYMENT_METHOD | Update Payment Method | — | global |
| VIEW_RECEIPTS | View Receipts | — | global |
| VIEW_TEAM_MEMBERS_N | View Team Members (N) | — | global |
| MANAGE_TEAM | Manage Team | — | global |
| TEAM_ACTIVITY | Team Activity | — | global |
| TEAM_FEATURES_TOGGLES | Team Features Toggles | — | global |
| SECURITY | Security | — | global |
| TEAM_FEATURES | Team Features | — | global |
| PRIVACY_POLICY | Privacy Policy | — | global |
| EDIT_PROFILE | Edit Profile | — | global |
| ACTIVATE_SUPERHUMAN_AI | Activate Superhuman AI | mod+j | global |
| DEACTIVATE_SUPERHUMAN_AI | Deactivate Superhuman AI | — | global |
| UPGRADE_SUPERHUMAN_AI | Upgrade Superhuman AI | — | global |
| NEXT_CONVERSATION | Next Conversation | j | thread |
| PREVIOUS_CONVERSATION | Previous Conversation | k | thread |
| FOCUS_LEFT | Focus Left | left | thread |
| FOCUS_RIGHT | Focus Right | right | thread |
| INCLUDE_ORIGINAL_ATTACHMENTS | Include Original Attachments | — | compose |
| GIVE_FEEDBACK_ON_AUTO_DRAFT | Give Feedback on Auto Draft | — | compose |
| SET_SENSITIVITY_LABEL | Set Sensitivity Label | — | compose |
| REMOVE_EXTERNAL_RECIPIENTS | Remove External Recipients | — | compose |
| REMOVE_INTERNAL_RECIPIENTS | Remove Internal Recipients | — | compose |
| ACCEPT_SEARCH_SUGGESTION | Accept Search Suggestion | tab, right | search |
| SUBMIT_SEARCH | Submit Search | enter | search |
| SEMANTIC_SEARCH | Semantic Search | shift+enter | search |
| PREVIOUS_SEARCH_SUGGESTION | Previous Search Suggestion | up | search |
| NEXT_SEARCH_SUGGESTION | Next Search Suggestion | down | search |
| CLOSE_SEARCH | Close Search | Mac esc, ctrl+[ · Win esc | search |
| REMIND_WITHOUT_ARCHIVING | Remind Without Archiving | — | list, thread |
| REMOVE_REMINDER | Remove Reminder | — | global |
| ADD_TO_SPLIT_INBOX | Add to Split Inbox | — | global |
| SPLIT_INBOX_SETTINGS | Split Inbox Settings | — | global |
| NEW_SPLIT_INBOX | New Split Inbox | — | global |
| GO_TO_SCHEDULED | Go to Scheduled | — | list, thread, list-header, calendar, label-switcher, ai-home |
| NEW_SPLIT_GOOGLE_DOCS | New Split: Google Docs | — | global |
| VIP_SPLIT_SENDERS | VIP Split Senders | — | global |
| NEWS_SPLIT_SENDERS | News Split Senders | — | global |
| OPEN_GMAIL | Open Gmail | — | global |
| OPEN_GOOGLE_DOCS | Open Google Docs | — | global |
| OPEN_GOOGLE_DRIVE | Open Google Drive | — | global |
| OPEN_GOOGLE_SHEETS | Open Google Sheets | — | global |
| OPEN_GOOGLE_CALENDAR | Open Google Calendar | — | global |
| OPEN_GOOGLE_CONTACTS | Open Google Contacts | — | global |
| OPEN_GOOGLE_SLIDES | Open Google Slides | — | global |
| OPEN_GOOGLE_MEET | Open Google Meet | — | global |
| TOGGLE_THEME | Toggle Theme | — | global |
| TELEMETRY_LOCATION | Log location shortcut | mod+l | global |
| COPY_RECIPIENTS | Copy Recipients | — | thread |
| COPY_ATTACHMENTS | Copy Attachments | — | thread |
| COPY_SUBJECT | Copy Subject | — | thread |
| COPY_MESSAGE_TO_NEW_DRAFT | Copy Message to new Draft | — | thread |
| REPORT_PHISHING | Report Phishing | — | thread |
| MOVE_TO_IMPORTANT | Move to Important | — | list, thread |
| MOVE_TO_OTHER | Move to Other | — | list, thread |
| SAVE_AS_PDF | Save as PDF | — | thread |
| RSVP_YES | RSVP: Yes | — | thread |
| RSVP_MAYBE | RSVP: Maybe | — | thread |
| RSVP_NO | RSVP: No | — | thread |
| HELP | Help | — | global |
| INVITE | Invite | — | global |
| RECOVER_DRAFT | Recover Draft | — | global |
| EXCLUDE_FROM_AUTO_BCC | Exclude from Auto Bcc… | — | global |
| OPEN_GOOGLE_HANGOUTS | Open Google Hangouts | — | global |
| FILTER_SETTINGS_GMAIL | Filter Settings (Gmail) | — | global |
| ALIAS_SETTINGS_GMAIL | Alias Settings (Gmail) | — | global |
| LABEL_SETTINGS_GMAIL | Label Settings (Gmail) | — | global |
| CLOSE_WEEK | Close Week | Mac esc, ctrl+[ · Win esc | calendar |
| SHOW_CALENDAR_TODAY | Show Calendar Today | t | list |
| SEND_FEEDBACK_ATTACH_EMAIL_DATA | Send Feedback & Attach Email Data | — | thread |
| BLOCK_SENDER_EMAIL | Block Sender: {email} | — | thread |
| BLOCK_DOMAIN_DOMAIN | Block Domain: {domain} | — | thread |
| ALWAYS_AUTO_ARCHIVE_DOMAIN_DOMAIN | Always Auto Archive Domain: {domain} | — | global |
| NEVER_AUTO_ARCHIVE_DOMAIN_DOMAIN | Never Auto Archive Domain: {domain} | — | global |
| INCREASE_FONT_SIZE | Increase Font Size | mod+= (native) | global |
| DECREASE_FONT_SIZE | Decrease Font Size | mod+- (native) | global |
| RESET_FONT_SIZE | Reset Font Size | mod+0 (native) | global |
| REMOVE_FROM_ALWAYS_AUTO_ARCHIVE_SENDER_LIST_EMAIL | Remove from Always Auto Archive Sender list: {email} | — | global |
| REMOVE_FROM_NEVER_AUTO_ARCHIVE_SENDER_LIST_EMAIL | Remove from Never Auto Archive Sender list: {email} | — | global |
| REMOVE_FROM_ALWAYS_AUTO_ARCHIVE_DOMAIN_LIST_DOMAIN | Remove from Always Auto Archive Domain list: {domain} | — | global |
| REMOVE_FROM_NEVER_AUTO_ARCHIVE_DOMAIN_LIST_DOMAIN | Remove from Never Auto Archive Domain list: {domain} | — | global |
| SHIFT_CALENDAR_DATE | Shift Calendar Date | Mac mod+shift+-, mod+shift+= · Win alt+-, alt+= | global |
| CLOSE_DIALOG | Close Dialog | Mac esc, ctrl+[ · Win esc | dialog |
| CONFIRM_DIALOG | Confirm Dialog | mod+enter | dialog |
| DISMISS_ALERT | Dismiss Alert | Mac esc, ctrl+[ · Win esc | alert |
| ACTIVATE_ALERT_ACTION | Activate Alert Action | enter, mod+enter, space | alert |
| PREVIOUS_ALERT_ACTION | Previous Alert Action | right, shift+tab | alert |
| NEXT_ALERT_ACTION | Next Alert Action | left, tab | alert |
| COPY_ALERT | Copy Alert | mod+c | alert |
| INSTANT_SEND_NOTIFICATION | Instant Send Notification | mod+shift+z | list, thread, list-header, action-pane |

The runtime also registers a Go to command for each user label and split. Stable IDs use the label: and split: prefixes followed by the provider ID.
