# 03 — Thread List (ThreadListView / ThreadList / ThreadListItem)

Source of truth: Superhuman web build `38dcdc18d91b0a52a609` (2026-11-20). Line refs are into
`_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` (JS) and `_extracted/pretty/web_style.page.css` (CSS).
Anything marked **(unconfirmed)** was not verified in source.

Theme notation used in every CSS table:
- **light** = `.Theme-light` (origin token theme, default "snow" skin), **dark** = `.Theme-dark` (origin, "carbon" skin).
- **legacy-snow / legacy-carbon** = the pre-token values (`.Theme-snow:not(.Theme-light)` / `.Theme-carbon:not(.Theme-dark)`). Listed only where the legacy value is the only literal available (they are the best fallback for the `var(--origin-*)` tokens; the token spec defines the vars).
- Font stack everywhere: `SuperMailSans, "Superhuman Adelle", color-emoji-override, sans-serif, "Apple Color Emoji", emoji-flag-fallbacks, "Segoe UI Emoji", "Noto Color Emoji"`, `-webkit-font-smoothing: antialiased`. At `@media (max-resolution: 1dppx)` every 12px text becomes `13px` with `letter-spacing: .005em`, 10px→11px, 14px→15px (letter-spacing 0), 16px→17px (letter-spacing 0).

---

## 1. Purpose & scope

The thread list is the center pane of the mail client: the folder/split header, the virtualized list of
conversation rows, the keyboard-driven highlight bar, multi-selection, right-click menu, date separators,
loading/empty/inbox-zero states, and the "Get Me To Zero" / "Bulk Actions" dialogs that act on the list.

In scope: `ThreadListView`, `ThreadListHeader` (+ `Folder` split tabs, filter tabs, compose/hamburger/search icons),
`ThreadList` (react-list virtualization, shortcuts, mouse tracking), `ThreadListItem` (every element), `ThreadStatus`,
`ThreadLabel`, `ThreadListAttachments`, `ThreadListSeparator`, `ThreadListSnippetSeparator`/`ThreadListKnowledgeBaseSeparator`
(structure only), `ThreadListHighlight`, `ThreadListContextMenu`, `ThreadListHint`, `ThreadListSpinner`, `ThreadListTopStatus`,
`WorkflowSplitsEmptyState`, `HideSplitNudge`, inbox-zero chrome (`Backdrop`, `ShareInboxZero`, `InboxZeroSpotlight`,
`InboxZeroStreakAnimation`), `GetMeToZero`, `BulkActionsDialog`, `ShowNewMessages`.

Out of scope (other specs): the left-pane `LabelSwitcher` (folder popover opened by the hamburger), `SearchBar`,
`ThreadPane`/`ActionPane`, compose, the row hover action bar internals beyond what is needed here (`ThreadActions`),
`Avatar` (the thread list **renders no avatars**; rows are text-only).

Layout constants (JS module 27550, line 61225):

| Constant | px |
|---|---|
| `UNIT` | 4 |
| `THREAD_LIST_ITEM_HEIGHT` | 36 |
| `THREAD_LIST_ITEM_WITH_ATTACHMENTS_HEIGHT` | 68 |
| `THREAD_LIST_SEPARATOR_HEIGHT` | 48 |
| `THREAD_LIST_SNIPPET_SEPARATOR_HEIGHT` / `..._KNOWLEDGE_BASE_SEPARATOR_HEIGHT` | 56 (first one in list: 56 − 5·UNIT = 36) |
| `THREAD_LIST_KNOWLEDGE_BASE_SECTION_MIN_HEIGHT` | 65 |
| `THREAD_LIST_ATTACHMENT_WIDTH` / `_GUTTER` | 184 / 8 |
| `THREAD_LIST_HEADER_PADDING_TOP` / `_BOTTOM` / `_LINE_HEIGHT` | 32 / 20 / 24 (header = 76px) |
| `INBOX_COUNTS` (max count rendered in a Folder tab) | 1000 (counts ≥1000 are hidden) |

---

## 2. Component / DOM tree

```
.ContentPane.layout-ContentPane
└─ .ThreadListView(.isVisible | .isLoadingSkeleton)                    flex column, padding 0 6px
   ├─ .ThreadListHeader(.hidden)(.isSearch)      [focus region THREAD_LIST_HEADER; click anywhere → ClearSelectedThreadsAction]
   │  └─ div
   │     ├─ .ThreadList-header-wrapper (onMouseMove tracks "menuHovered")
   │     │  ├─ if hasSelection: .ThreadActions  (bulk action bar, threads = actionable selection, tabStart = 7+filters)
   │     │  │  else:            span.ThreadList-header-actions
   │     │  │                     ├─ search_icon            (tooltip "Search  /")
   │     │  │                     └─ .ThreadListView-compose > .ThreadList-compose-focus > .ThreadListView-compose-icon  (tooltip "Compose  C")
   │     │  ├─ .ThreadListView-hamburger-menu > .ThreadListView-hamburger-menu-icon   (tabIndex 1; tooltip "Folders" / "Show folders ←" / "Hide folders →")
   │     │  └─ .ThreadList-header
   │     │     └─ .ThreadList-header-container
   │     │        ├─ .ThreadListHeader-checkmark          (ThreadListSelectAllCheckbox, only when hasSelection)
   │     │        └─ .ThreadList-header-label             (ResizeObserver; height collapses with 250ms ease animation)
   │     │           ├─ .Folder-container(.hasBullet)(.Folder--hidden)*          ← split-inbox tabs (see Folder)
   │     │           │   └─ [HoverTrigger.Folder] .Folder-name(.isSelected)(.Folder)(.isEmojiOnlyFolderName)(.Split-inbox-{type})
   │     │           │        ├─ .Folder-name-label  "Inbox" | "Important" | "Other" | split name
   │     │           │        ├─ .Folder-count(.Folder-count-double-digit|-triple-digit)(.Folder-count-incomplete) N [span.Folder-count-plus "+"]
   │     │           │        ├─ .Folder-bullet "•"            (only when exactly 2 folders; on the first)
   │     │           │        └─ .Folder-auto-label-icon       (sparkle, auto-label folders)
   │     │           │   └─ .Folder-settings (gear; auto-label folders; visible on container hover)
   │     │           ├─ .ThreadList-header-filters > .ThreadList-tab* > .ThreadList-tab-filter + .ThreadList-tab-close > .ThreadList-tab-close-icon
   │     │           ├─ .ThreadList-add-split-button > svg.ThreadList-add-split-icon + span.ThreadList-add-split-label "Add Split"
   │     │           └─ .ThreadList-split-settings-clickable(.isHovered) > .ThreadList-split-settings-focus > .ThreadList-split-settings-icon (gear)
   │     ├─ .ThreadListHeader-backfill > WorkflowSplitsBackfillBanner   (optional)
   │     └─ .ThreadListView-header-gradient(.show)                       (scroll shadow)
   ├─ [KnowledgeBase only] .ThreadListKnowledgeBase-Actions
   ├─ .ThreadList(.isUnreadMode)            [focus region THREAD_LIST; the scroll container; onScroll; onPointerDown]
   │  ├─ .ThreadList-top-status.ThreadList-status                         (optional, see §4.9)
   │  ├─ span.ThreadListHighlight(.isHidden)(.isNotAnimating)
   │  │   ├─ .ThreadListHighlight-component.ThreadListHighlight-background
   │  │   └─ .ThreadListHighlight-component.ThreadListHighlight-bar
   │  ├─ <ReactList>  → div(.ThreadListHint-open)  (itemsRenderer wrapper; onTransitionEnd repositions highlight)
   │  │   ├─ .ThreadListItem …                                           (see below)
   │  │   ├─ .ThreadListSeparator(.isFirst) > time[datetime]  "Yesterday" / "Last 7 days" / "Earlier this month" …
   │  │   ├─ .ThreadListTextItem > div                                   (plain text row, 36px)
   │  │   ├─ .SnippetListItem …  /  .ThreadListSnippetSeparator …        (Snippets folder)
   │  │   └─ .KnowledgeBaseListItem … / .ThreadListKnowledgeBaseSeparator … (Knowledge Base folder)
   │  ├─ WorkflowSplitsEmptyState | .ThreadList-status (status text) | .ThreadList-loading > .ThreadList-spinner(.visible)
   │  ├─ .HideSplitNudge-container(.is-visible) > .HideSplitNudge-card …  (nudge, inbox zero on a split)
   │  └─ ThreadListContextMenu (portal to body: .PointAnchoredMenu … .ThreadListContextMenu)
   ├─ Shared-split-tooltip (optional)
   └─ .ThreadListHint > .ThreadListHint-content > span   (selection summary, absolute bottom)
```

### 2.1 ThreadListItem (JS 356399–356510)

```
div#ThreadListItem-{threadId}.ThreadListItem[rank=N]
   (.isSelected)(.isHighlighted)(.isRead)(.ThreadListItem-with-attachments)(.ThreadListItem-transition-in|-out)
├─ .ThreadListItem-first-row                                         flex, 16px tall
│  ├─ .ThreadListItem-checkmark-clickable  (onClick = select)        [absent for snippet rows]
│  │   └─ .ThreadListItem-checkmark(.selected) > svg 15×14  (NonOriginMultiselectCheckmark{Checked|Unchecked}Icon)
│  ├─ highlighted/selected ? <ThreadStatus with tooltip> : span.ThreadStatus
│  │   ├─ div.ThreadStatus-unread(.ThreadStatus-snooze-unread | .ThreadStatus-failed-unread)
│  │   └─ div.ThreadStatus-starred(.isUnreadAndStarred)
│  ├─ .ThreadListItem-from                                           22.5% column
│  │   ├─ .ThreadListItem-from-label.ThreadListItem-from-label-font
│  │   │    ├─ span.ThreadListItem-draft  "Draft " | "Drafts " | "Shared Draft " | "Auto Draft " …
│  │   │    ├─ [shared draft author] ContactLabel " to "
│  │   │    ├─ [draft with no shared author] span "to "
│  │   │    └─ ContactLabel* (name + ", " separators, or first " .. " last when truncated)
│  │   └─ .ThreadListItem-message-count " (N)"                       [search view only, N>1]
│  ├─ .ThreadListItem-subject-snippet                                 flex 1
│  │   ├─ .SuperhumanJoinerThreadNudge > .SuperhumanJoinerThreadNudge-text "Say Hello!" + .SuperhumanJoinerThreadNudge-emoji "👋"  (rare)
│  │   ├─ ThreadLabel* : span.ThreadLabel-clickable(.ThreadLabel-removable) > div.ThreadLabel.background-{k}.text-{k}(.ThreadLabel--disabled)
│  │   │                 | span.ThreadLabel-sharing > div.ThreadLabel.ThreadLabel-icon-share > share icon
│  │   ├─ .ThreadListItem-subject   (omitted when subject empty)
│  │   └─ .ThreadListItem-snippet(.noSubject)  text … [span.Snippet-ellipsis "…"]
│  └─ one of:
│     ├─ span.ThreadListItem-bulkStatus(.bulkStatus-account-setup)  pending bulk-action text
│     ├─ span.ThreadListItem-metadata                                 (default; also when selected or editable draft)
│     │   ├─ .ThreadListItem-attachmentIcon (paperclip 16) | .ThreadListItem-calendarIcon (calendar 16) | .ThreadListItem-adjustRight
│     │   ├─ .ThreadListItem-doneIcon (check, only if thread isDone and no failed draft)
│     │   └─ .ThreadListItem-datetime(.ThreadListItem-datetime-snoozed|-scheduled|.ThreadListItem-offline-draft|.ThreadListItem-failed-draft|.ThreadListItem-reminder-error)
│     └─ .ThreadActions  (hover action bar; shown when isHighlighted && !isSelected && !isEditableDraft)
└─ ThreadListAttachments  (search view only, thread has attached files)
   └─ div > .ThreadListAttachments(.next)(.previous)
        ├─ .ThreadListAttachments-inner > SmallAttachmentCard*
        ├─ .ThreadListAttachments-navigation-left-clickable(.isVisible) > .ThreadListAttachments-navigation-circle > .ThreadListAttachments-left-chevron-icon
        └─ .ThreadListAttachments-navigation-right-clickable(.isVisible) > … > .ThreadListAttachments-right-chevron-icon
```

Placeholder row while the presenter has no metadata: `div.ThreadListItem.ThreadListItem-empty` (no own CSS; 36px via `.ThreadListItem`).

---

## 3. Visual spec

### 3.1 ThreadListView / ThreadList / header shell

| Selector | Property | Value |
|---|---|---|
| `.ThreadListView` | layout | `height:100%; display:flex; flex-direction:column; position:relative; padding:0 6px` |
| | background | light `var(--origin-color-background-base-default)` (legacy #fff) · dark same var (legacy #27292d) |
| `.isInboxZero .ThreadListView` | background | `none`, `transition: background 200ms ease-out` (`.isDesktop` → no transition) |
| `.ThreadListView:not(.isVisible,.isLoadingSkeleton) .ThreadListItem` | | `content-visibility:hidden` |
| `.ThreadListView:not(.isVisible) .ThreadListItem-first-row, … .Folder-name` | | `visibility:hidden` |
| `.ThreadListView-header-gradient` | | `height:8px; margin-bottom:-8px; position:relative; z-index:1; opacity:0; pointer-events:none; transition:opacity .6s cubic-bezier(.165,.84,.44,1)` |
| | background-image | light `linear-gradient(0deg, transparent, rgba(0,0,0,.05))` · dark `linear-gradient(0deg, transparent, rgba(0,0,0,.15))` |
| | box-shadow | light `0 -1px 0 0 rgba(0,0,0,.05)` · dark `0 -1px 0 0 rgba(0,0,0,.04), 0 -.5px 0 0 hsla(0,0%,100%,.05)` |
| `.ThreadListView-header-gradient.show` | opacity | 1 (added when list `scrollTop > 0`) |
| `.ThreadList` | | `user-select:none; position:relative; transform:translateZ(0); flex-grow:1; padding-top:2px; overflow-x:hidden; overflow-y:overlay; ::-webkit-scrollbar{display:none}` |
| `.ThreadListHeader` | | `transition:opacity 150ms ease; z-index:1` |
| | background | light/dark `var(--origin-color-background-base-default)` (legacy `hsla(0,0%,100%,.9)` / `rgba(39,41,45,.9)`); `.isInboxZero` → `none` |
| `.ThreadListHeader.hidden` | | `visibility:hidden; opacity:0` (`hideUIChrome`) |
| `.ThreadList-header` | padding | `32px 8rem 20px 3.5rem`; left becomes `44px` when `.Left-Pane-visible` or `max-width:1152px` |
| `.isInboxZero.isSettingsVisible .ThreadList-header` | | `width: calc(100vw - clamp(260px, 423px, 24.47vw + 33*(1440px - 100vw)/480)); padding-right:0` |
| `.ThreadList-header-container` | | `display:flex; flex-wrap:wrap` |
| `.ThreadList-header-label` | | `display:flex; flex-wrap:wrap; font-size:16px; font-weight:normal; line-height:24px; max-width:100%` |
| `.ThreadList-header-actions` | | `opacity:1`; `.Left-Pane-visible` → `position:relative; left:10px`; `.isInboxZero.isSettingsVisible` → `opacity:0` |
| `.ThreadList-header-wrapper > .ThreadActions` | | `margin-top:-4px; padding-right:calc(2rem - 5px)`; `.ThreadList-header-wrapper .ThreadActions` → `padding-top:32px; padding-right:2rem; margin-top:-1px` |
| `.ThreadListHeader-backfill` | margin | `-12px 8px 8px 8px` |

**Header icons**

| Selector | Value |
|---|---|
| `.ThreadListView-compose` | `float:right; position:relative; top:34px; right:calc(2rem + 10px); padding:8px; margin:-8px; cursor:pointer` (legacy: padding 10px/margin -10px, top 35px, right calc(2rem + 15px), padding-right 6px) |
| `.ThreadListView-compose:hover, :focus-visible` | `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)`; `.isInboxZero` hover/focus → `var(--origin-neutral-20)` |
| `.ThreadListView-compose:focus .ThreadList-compose-focus` | `box-shadow:0 2px var(--origin-color-border-base-active)` (legacy `#aeb1dd`); `width:16px; padding-bottom:2px; margin-bottom:-2px` (legacy 14px/6px/-6px) |
| `.ThreadListView-compose-icon` | fill light/dark `var(--origin-color-icon-base-default)` (legacy #000/#fff); `.isInboxZero` → `var(--origin-color-icon-light-default)` (#fff). Legacy: 14×14, opacity .3 → hover .5; IZ .8 → 1 |
| `.ThreadListView-compose-label` (not rendered in this build) | `12px/20px 600; margin-left:6px; color rgba(0,0,0,.4) / var(--origin-color-text-base-subdued)` |
| `.ThreadListView-hamburger-menu` | `float:left; position:relative; top:35px (legacy 36px); left:calc(2.5rem - 25px)` (=15px; `44px`-mode → `9px`); `padding:10px 8px; margin:-10px -8px` (legacy 10px/-10px); `cursor:pointer` |
| `.ThreadListView-hamburger-menu-icon` | `[fill*=red]` light/dark `var(--origin-color-menu-icon-default)` (legacy #b2b7c3 / #fff); `[stroke*=red]` `var(--origin-color-menu-icon-default)` (legacy rgba(0,0,0,.3) / hsla(0,0%,100%,.3)) |
| hover / focus | stroke `var(--origin-color-menu-icon-hover)` (legacy rgba(0,0,0,.5)/hsla(.5)); focus fill+stroke `var(--origin-color-menu-icon-hover)` (legacy #bec1e4) |
| `.isInboxZero` | fill/stroke `#fff`, stroke `var(--origin-color-text-light-default)`; hover stroke `var(--origin-color-text-light-subdued)` (hsla(0,0%,100%,.5)) |
| `.ThreadListHeader-checkmark` | `position:absolute; left:calc(2.5rem - 11px)` (=29px; 44px-mode → 25px); `top:46px; padding:0`; `[stroke*=red]` `var(--origin-color-icon-base-default)` (legacy rgba(0,0,0,.3)/hsla(.3)) |
| `.ThreadListHeader-checkmark.SearchBar-checkbox` | `top:18px; left:calc(2.5rem - 15px)` |

**Folder (split-inbox tab)** — CSS 155725–156060

| Selector | Value |
|---|---|
| `.Folder-container` | `display:flex; margin-right:1.5rem; max-width:100%`; `:last-child` margin-right 1rem; `.hasBullet` margin-right 8px |
| `.Folder-container.Folder--hidden` | `max-width:0; margin-right:0; opacity:0; overflow:hidden; pointer-events:none; transition: opacity 250ms cubic-bezier(.19,1,.22,1), max-width 250ms … 50ms, margin-right 250ms … 50ms` |
| `.Folder-name` | `display:flex; max-width:100%; white-space:nowrap; color: var(--origin-color-text-base-accent)` (legacy rgba(0,0,0,.4) / hsla(0,0%,100%,.4)) |
| `.Folder-name:hover` | `cursor:pointer; color: var(--origin-color-text-base-subdued)` (legacy rgba(0,0,0,.6)/hsla(.6)) |
| `.Folder-name.isSelected` | `color: var(--origin-color-text-base-default)` (legacy rgba(0,0,0,.8) / hsla(0,0%,100%,.85)) |
| `.isInboxZero .Folder-name` | `transition:color 150ms ease; color:hsla(0,0%,100%,.4)`; hover `.6`; selected `.85` |
| `.Folder-name.isEmojiOnlyFolderName` | `opacity:.6`; hover/selected `1` |
| `.Folder-name:focus(-visible) .Folder-name-label` | `box-shadow:0 2px var(--origin-color-border-base-active)` (legacy #aeb1dd) |
| `.Folder-name-label` | `overflow:hidden; text-overflow:ellipsis; white-space:nowrap` |
| `.Folder-count` | `margin-left:5px; font-size:12px; font-weight:normal; line-height:24px; position:relative; top:1px; color: var(--origin-color-text-base-accent)` (legacy rgba(0,0,0,.25)/hsla(.25); legacy also `font-variant:all-petite-caps; font-size:inherit`) |
| `.isSelected .Folder-count` | `var(--origin-color-text-base-subdued)` (legacy rgba(0,0,0,.35)/hsla(.35)); `.isInboxZero` → hsla(0,0%,100%,.25) / selected .35 |
| `.Folder-count` width | `--charSize:8px; width:var(--charSize); transition:width 100ms 250ms ease-in-out`; `.Folder-count-double-digit` ×2; `-triple-digit` ×3; `-incomplete` +1 char |
| `.Folder-count-plus` | `position:relative; top:0; margin:0 1px` |
| `.Folder-bullet` | `padding-left:8px` (5px when after a count); `color: var(--origin-color-text-base-accent)` (legacy rgba(0,0,0,.3)) |
| `.Folder-auto-label-icon` | `margin-left:5px` (12×12 sparkle) |
| `.Folder-settings` | `margin-left:24px; cursor:pointer; opacity:0; transition:opacity 150ms ease; position:relative; top:-2px`; `.Folder-container:hover` → opacity 1 (legacy .4, hover .6); fill #000/#fff |

**Filter tabs / add split / split settings**

| Selector | Value |
|---|---|
| `.ThreadList-header-filters` | `height:24px; overflow:hidden` |
| `.ThreadList-tab` | `display:inline-block; height:22px; margin-right:1.5rem; margin-top:1px; padding:0 8px; border-radius:6px; border:1px solid #dee1e6` (dark `hsla(0,0%,100%,.3)`); `color: var(--origin-color-link-text-primary)` (legacy #72c0ea); `cursor:pointer`; `+ .ThreadList-tab` margin-left 5px |
| `.ThreadList-tab:hover` | `border-color: var(--origin-color-actions-unread)` (legacy #72c0ea) |
| `.ThreadList-tab:focus` | `border-color: var(--origin-color-border-base-active)` (legacy #aeb1dd); `color: var(--origin-color-actions-unread)` (legacy #aeb1dd); close icon opacity 1 |
| `.isInboxZero .ThreadList-tab` | `border:1px solid hsla(0,0%,100%,.3); color: var(--origin-color-text-light-default)` (#fff); `transition: color 250ms ease, border-color 250ms ease` |
| `.ThreadList-tab-filter` | `display:inline-block; font-size:12px; font-weight:bold; line-height:20px; position:relative; top:-2px` |
| `.ThreadList-tab-close` | `display:inline-block; padding:8px; margin:-8px; margin-left:0; position:relative; top:-2px; cursor:pointer` (legacy opacity .4 → hover .8) |
| `.ThreadList-tab-close-icon` | `8×8`; fill `var(--origin-color-icon-base-default)` (legacy #000/#fff); hover `var(--origin-color-text-base-default)`; IZ `var(--origin-color-icon-light-subdued)` |
| `.ThreadList-add-split-button` | `display:flex; align-items:center; gap:6px; margin-right:1.5rem; cursor:pointer`; `.isInboxZero` opacity .85 |
| `.ThreadList-add-split-icon` | svg 10.5×10.5 plus; `flex-shrink:0; position:relative; margin-bottom:4px; fill: var(--origin-color-icon-base-default)` (legacy rgba(0,0,0,.4)/hsla(.4)); hover `var(--origin-color-menu-icon-hover)` (.6) |
| `.ThreadList-add-split-label` | `16px normal / 24px; color: var(--origin-color-icon-base-default)` (legacy rgba(0,0,0,.4)); hover `var(--origin-color-text-base-subdued)` (.6); IZ `var(--origin-color-text-light-subdued)` |
| `.ThreadList-split-settings-clickable` | `padding:8px; margin:-8px; cursor:pointer; position:relative; top:2px` (legacy 10px/-10px, top 1px); hover/focus-visible `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)`; IZ `var(--origin-neutral-20)` |
| `.ThreadList-split-settings-clickable:focus .ThreadList-split-settings-focus` | `box-shadow:0 2px var(--origin-color-border-base-active)`; `width:16px; padding-bottom:2px; margin-bottom:-2px` (legacy 4px/-4px) |
| `.ThreadList-split-settings-icon` | `height:16px; opacity:0; transition:opacity 150ms ease`; fill `var(--origin-color-button-tertiary-content-default)` (legacy #000/#fff); IZ `var(--origin-color-text-light-default)`; `.isHovered`, `.Focus-current`, `:hover` → opacity 1 (legacy .3 / hover .5) |
| `.ThreadList-folder-tooltip-description` | `margin-bottom:8px; white-space:pre-line; max-width:224px; font-weight:700 (legacy normal); text-wrap:pretty; -webkit-line-clamp:3; word-break:break-word` |

### 3.2 ThreadListItem row — CSS 152176–153085

| Selector | Property | Value |
|---|---|---|
| `.ThreadListItem` | box | `width:100%; display:block; position:relative; height:36px; cursor:pointer; transform:translateX(0); will-change:transform; padding:10px calc(2rem - 6px) 10px 3.5rem` (=10/26/10/56) |
| | `.Left-Pane-visible` | `padding-left:44px; padding-right:calc(2rem - 10px - 6px)` (=16px) |
| | `@media (max-width:1152px)` | `padding-left:44px; padding-right:calc(2rem - 6px)` |
| | border-radius | `var(--origin-radius-small)` (legacy 2px) |
| `.ThreadListItem.isSelected` | background | light/dark `var(--origin-color-select-fill-default)` (legacy #54acdc / rgba(57,97,132,.4)) |
| `.isSelected:has(+.isSelected)` / `.isSelected + .isSelected` | | bottom / top corners radius 0 (runs of selected rows merge into one block); same with `.isHighlighted` neighbours |
| `.ThreadListItem-first-row` | | `display:flex; position:relative; width:100%; height:calc(36px - 2*10px)` = 16px |
| `.ThreadListItem-with-attachments` | height | 68px |
| `.ThreadListItem-transition-out` | | `transform:translateX(-100%); transition: transform .2s cubic-bezier(.525,.0825,.215,1.18), visibility 0s .4s` |
| `.ThreadListItem-transition-in` | | `transition: transform .4s cubic-bezier(.525,.0825,.215,1.18)` |
| `.ThreadListItem-checkmark-clickable` | | `position:absolute; left:calc(-1rem - 36px)` (=-52px; 44px-mode → `-46px`); `top:calc(-1*10px); padding-right:10px` |
| `.ThreadListItem-checkmark` | | `width:15px; height:15px; margin:11px 6px 11px 11px; opacity:0; transition:opacity 150ms ease` |
| | stroke | `[stroke*=red]` → `var(--origin-color-icon-base-default)` (legacy #000/#fff); `.selected [stroke*=red]` → `var(--origin-color-text-base-default)` (legacy #fff) |
| | opacity states | `.ThreadListItem-checkmark:hover` .1 · `.ThreadListItem-checkmark-clickable:hover .ThreadListItem-checkmark` .5 (legacy .2) · `.isSelected .ThreadListItem-checkmark` .85 · `.isSelected …-clickable:hover …` 1 |
| `.ThreadListItem-from` | | `display:flex; flex:1 1 22.5%; max-width:22.5%; padding-right:2rem` (`.Left-Pane-visible` → `calc(2rem - 10px)`) |
| `.ThreadListItem-from-label` | | `white-space:nowrap; text-overflow:ellipsis; overflow:hidden` |
| `.ThreadListItem-from-label-font` | type | `12px; font-weight:bold; line-height:16px; position:relative; top:1px` |
| | color | `var(--origin-color-text-base-default)` (legacy rgba(0,0,0,.85) / hsla(0,0%,100%,.85)); `.isSelected` → `var(--origin-color-text-base-default)` (legacy #fff) |
| `.ThreadListItem-draft` | color | `var(--origin-color-actions-draft)` (legacy #6ebd77 both); selected → `var(--origin-color-text-base-default)` (legacy #fff) |
| `.ThreadListItem-message-count` | | `12px bold / 16px; top:1px; white-space:nowrap; padding-left:1px; color: var(--origin-color-text-base-subdued)` (legacy rgba(0,0,0,.4)/hsla(.4)); selected → text-base-default (#fff) |
| `.ThreadListItem-subject-snippet` | | `flex:1 1 0; 12px; line-height:16px; position:relative; padding-top:4px; top:-3px; height:20px; white-space:nowrap; overflow:clip; overflow-clip-margin:4px; min-width:0; display:flex`; `@1dppx` → `line-height:20px; margin-top:-2px` |
| `.ThreadListItem-subject` | color | `var(--origin-color-text-base-default)` (legacy rgba(0,0,0,.9)/hsla(.9)); selected → same var (legacy #fff). Weight normal; `.ThreadList.isUnreadMode` → `font-weight:600; overflow:hidden; text-overflow:ellipsis` |
| `.ThreadListItem-snippet` | | `margin-left:1rem` (`.Left-Pane-visible` → `calc((2rem - 10px)*.5)`=11px); `overflow:hidden; text-overflow:ellipsis; color: var(--origin-color-text-base-subdued)` (legacy rgba(0,0,0,.5)/hsla(.5)); selected → text-base-default (#fff); `.noSubject` margin-left 0; unread mode `flex-shrink:10000` |
| `.Snippet-ellipsis` | | `color:inherit` |
| `.Snippet-highlight` (search hits in subject/snippet/names, rendered as `<b>`) | | `color: var(--origin-color-text-base-default)` (legacy rgba(0,0,0,.85) / hsla(0,0%,100%,.8)) |
| `.ThreadListItem-bulkStatus` | | `12px bold / 16px; top:1px; margin-left:1rem; color: var(--origin-color-text-critical-default)` (legacy #f67b7b); `.bulkStatus-account-setup` → `var(--origin-color-text-brand-default)` (legacy #8892b9); selected → text-base-default (#fff) |
| `.ThreadListItem-metadata` | | `display:flex` |
| `.ThreadListItem-datetime` | | `min-width:52px; margin-left:4px; 12px normal / 16px; top:1px; text-align:right; white-space:pre; letter-spacing:.017em; color: var(--origin-color-text-base-subdued)` (legacy rgba(0,0,0,.5)/hsla(.5)); selected → text-base-default (#fff) |
| `.ThreadListItem-datetime-snoozed, .ThreadListItem-datetime-scheduled, .ThreadListItem-offline-draft` | | `color: var(--origin-color-actions-reminder-default)` (legacy #ce9ece); `font-weight:bolder; letter-spacing:0; margin-left:6px` |
| `.ThreadListItem-failed-draft, .ThreadListItem-reminder-error` | | `color: var(--origin-color-text-critical-default)` (legacy #ef8e8e); `font-weight:bolder; letter-spacing:0` |
| `.ThreadListItem-attachmentIcon` | | `flex:0 0 auto; margin-left:1rem; margin-right:1px; overflow:hidden; position:relative; height:16px; width:16px` (legacy: auto size, `margin-top:4px; opacity:.4`); `[fill*=red]` light `var(--origin-color-fallback,#000)`, dark `var(--origin-color-fallback,#fff)` |
| `.isSelected .ThreadListItem-attachmentIcon` | | `--origin-color-icon-base-default: var(--origin-color-select-content-default)`; fill #fff; legacy opacity 1 |
| `.ThreadListItem-attachmentIcon + .ThreadListItem-doneIcon` | | `margin-left:10px` |
| `.ThreadListItem-calendarIcon` | | `flex:0 0 auto; margin-left:1rem; margin-right:4px; overflow:hidden; position:relative; width:16px; height:16px` (legacy 14×14, `margin-top:1px; opacity:.4`); fills as attachmentIcon; `+ .ThreadListItem-doneIcon` margin-left 12px |
| `.ThreadListItem-doneIcon` | | `flex:0 0 auto; margin-left:4px; margin-right:0; margin-top:0; height:16px; width:16px; overflow:hidden; stroke-width:.5` (legacy unset, height 14px, `[stroke*=red]{stroke:#8892b9;stroke-width:2}`); `--origin-color-icon-base-default: var(--origin-color-actions-done-default)`; `path{stroke:var(--origin-color-actions-done-default)}` |
| `.isSelected .ThreadListItem-doneIcon` | | icon color `var(--origin-color-text-base-default)`; legacy stroke #fff |
| `.ThreadListItem .ThreadLabel-clickable, .ThreadListItem .ThreadLabel-sharing` | | `display:inline-block; position:relative; top:calc(-1*10px); height:36px; line-height:36px; margin-right:6px` |
| `.ThreadListItem .ThreadLabel-icon-share` | | `display:inline-flex; padding:0`; `[fill*=red]` `var(--origin-color-icon-base-subdued)` (legacy rgba(0,0,0,.3)/hsla(.3)); selected `var(--origin-color-icon-base-default)` (legacy hsla(0,0%,100%,.8)) |
| `.ThreadListItem-hide-actions .ThreadActions` | | `display:none` |
| `.ThreadListItem .ThreadActions-clickable.ThreadActions-clickable-no-padding` | | `margin-top:4px; margin-bottom:4px` (legacy 3px/5px) |
| `.ThreadActions-button` | | `position:relative; border-radius:11px; transition: background 150ms ease, box-shadow 150ms ease`; `.ThreadActions-icon` 24×24 with `padding:4px` (legacy 5px); icon fill `var(--origin-color-icon-base-default)` → hover `var(--origin-color-icon-base-hover)` (legacy opacity .3 → .5); `.ThreadActions-icon-archive.isArchived` → `var(--origin-color-actions-done-default)`; `.ThreadActions-icon-snooze.isSnoozed` → `var(--origin-color-actions-reminder-default)` |

**Unread-mode ("Increase Unread Contrast") read rows** — `.ThreadList.isUnreadMode .ThreadListItem.isRead:not(.isSelected,.isHighlighted)`:
background `var(--origin-color-background-base-accent)` (legacy #fcfdff / #232427); runs of read rows merge corners;
`.ThreadListItem-from-label-font, .ThreadListItem-subject` → `font-weight:normal`, color `var(--origin-color-text-base-default)`
(legacy rgba(0,0,0,.9)/hsla(.9)); `.ThreadLabel` opacity .65.

### 3.3 ThreadStatus (unread dot / star) — CSS 116335–116530

| Selector | Value |
|---|---|
| `.ThreadStatus` | `position:relative; height:0; width:0; display:block; top:.5px` |
| `.ThreadStatus-unread` | `width:15px; height:15px; overflow:hidden; position:absolute; left:-20px` |
| `.ThreadStatus-unread::before` | `display:block; content:" "; width:15px; height:15px; background-image: <23×23 svg, path M7.52 7.352 … (a ~6.6px dot centred at 11,7.5), fill rgba(114,192,234,1)>` → **#72c0ea** |
| `.ThreadStatus-unread.ThreadStatus-failed-unread::before` | same path, fill **rgba(239,142,142,1)** (#ef8e8e) |
| `.ThreadStatus-unread.ThreadStatus-snooze-unread::before` | same path, fill **#CE9ECE** |
| `.ThreadStatus-enter::before` | `transform-origin:11px 7.5px; transform:scale(0)`; `.ThreadStatus-enter-active::before` → `scale(1)`, `transition: transform 300ms cubic-bezier(.38,.87,.64,1.65)` |
| `.ThreadStatus-exit::before` | `transition: transform 300ms cubic-bezier(0,-.87,.74,.05); transform-origin:11px 7.5px; transform:scale(0)` |
| `.ThreadStatus-starred` | `width:15px; height:15px; overflow:hidden; position:absolute; left:-17px; transition: transform 300ms cubic-bezier(.38,.87,.64,1.65)`; `.isUnreadAndStarred` → `transform:translateX(-4px)` |
| `.Provider-google/.Provider-default .ThreadStatus-starred::before` | sprite `https://mail.superhuman.com/~backend/build/star.efa4296bf9549c73ffd2.svg`, `width:1530px; height:15px; transform:translateX(-1515px)` (last frame = static yellow star). Enter: `translateX(0)` → `translateX(-1515px)` with `transition: transform 704ms steps(101)`; exit plays reverse |
| `.Provider-microsoft .ThreadStatus-starred::before` | inline 285×23 flag sprite (#FFCB33), `translateX(-270px)`, `704ms steps(18)` |
| `.hasHighContrastIndicator` | unread dot = 7×7 solid circle #72C0EA (`background-position:right; no-repeat`); star = 7×7 star #FFAE33; animated sprite `star-animation-high-contrast.e0ff75b4baaf2bae8e3b.svg` only under `prefers-reduced-motion: no-preference` |
| CSSTransition timeouts (JS 324470) | `enter:725, exit:725` ms; `classNames:"ThreadStatus"` |

Geometry: with 56px left padding the checkbox sits ~15px from the row's left edge, the unread dot ~36px, the star ~39px (shifted 4px left when both show).

### 3.4 ThreadLabel chip — CSS 118067–118470, 128350–128620

| Selector | Value |
|---|---|
| `.ThreadLabel` | `font-size:10px; font-weight:bold; line-height:12px; position:relative; top:-1px (1dppx: 1px); display:inline-block; vertical-align:middle; letter-spacing:0; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; text-transform:lowercase; padding:3px 4px 1px 4px; border-radius:2px; box-shadow:none; transition: box-shadow 250ms; max-width:100px` |
| | color: light/dark `var(--label-foreground-color)` (legacy #fff; legacy-carbon #27292d); background `var(--label-background-color)` |
| `.ThreadLabel.background-{name}` (origin) | `--label-background-color: var(--origin-mail-color-{palette}-10)` in light, `-90` in dark; `.text-{name}` sets `--label-foreground-color` to `-90` light / `-10` dark. Palette map: default→cobalt, seoul→sienna, pink→pink, green→green, purple→violet, lavender→orchid, orange→orange, graypink→magenta, watermelon→red, sea→blue, external→ochre. Gmail hex classes (e.g. `.background-e09f81`) map to palettes too (e09f81→cinnamon; 94c6c9/bdbdbd/999999→steel, dark bg `#373835`) |
| legacy named backgrounds | default #b0bdd1 · seoul #ccc6c3 · pink #f3b9da · green #bdd1b0 · purple #c5bbda · lavender #bbc5ef · orange #efc5ad · graypink #d3b9c5 · watermelon #ef8e8e · sea #b2cae5 · external #fbbc04 |
| legacy `background-preset0..24` | #f4c898 #e8c0a0 #f1b1a3 #e8e088 #adcd98 #a0cc98 #b0d498 #94c6c9 #bcb4ee #f1b1d5 #beb7c0 #b0bdec #a4a4ac #a8bbd2 #a8c9d2 #e89898 #dcc888 #d8b898 #bcc888 #a4b890 #95bbc6 #90b8a0 #8898c0 #e898c8 #c8a8dc |
| `.isSelected .ThreadLabel:not(.ThreadLabel-icon-share)` | `background: var(--origin-color-fill-light-default)` (legacy #fff); `color: var(--origin-neutral-60)` (legacy rgba(0,0,0,.5)) |
| `.ThreadLabel.ThreadLabel--disabled` | `background:#fff; color:rgba(0,0,0,.4); outline:1px solid rgba(0,0,0,.1); outline-offset:-1px` |
| `.ThreadLabel-clickable` | `background:transparent; cursor:pointer; border:0`; `:hover .ThreadLabel` → `box-shadow:0 1px 3px 0 rgba(0,0,0,.3)` (dark .7); `:active` → none |
| `.ThreadLabel-remove-icon` | `cursor:pointer; position:absolute; right:4px; svg 8×8; path fill var(--origin-color-icon-base-default)` (legacy #fff); `.ThreadLabel-removable .ThreadLabel` → `padding-right:16px` |
| when a Gmail label has a raw `#hex` color and theme is legacy snow/carbon/auto | inline `style="background-color:{label.color}"` |

### 3.5 ThreadListAttachments (search results only) — CSS 151692–152020

| Selector | Value |
|---|---|
| `.ThreadListAttachments` | `display:flex; width:100%; overflow:hidden; padding-bottom:4px; padding-top:2px; margin-bottom:-3px` |
| `.ThreadListAttachments.next::after` | `content:""; position:absolute; right:calc(2rem - 6px); bottom:8px; height:28px; width:30px; pointer-events:none; z-index:1; background: linear-gradient(to right, transparent 0%, var(--origin-color-background-brand-subdued) 100%)` (legacy #fff / rgb(39,41,45)); `.Left-Pane-visible` → `right:calc(2rem - 10px - 6px)` |
| `.ThreadListAttachments.previous::before` | mirror: `left:3.5rem` (44px in narrow/LPV), gradient brand-subdued → transparent |
| `.isHighlighted …next::after / previous::before` | legacy gradient to `hsl(220,45%,97%)` 80% / from 20% (dark rgb(70,75,83)); origin same brand-subdued var |
| `.isSelected …` | gradient to/from `var(--origin-color-select-fill-default)` (legacy rgb(84,172,220)) |
| `.ThreadListAttachments-inner` | `display:inline-flex; transition: transform 100ms ease; gap:8px; padding-left:22.5%`; `.SmallAttachmentCard{margin-left:0}`; scrolled by `transform:translate3d(-Npx,0,0)` |
| `.ThreadListAttachments-navigation-left/right-clickable` | `position:absolute; top:30px; cursor:pointer; z-index:2; pointer-events:none; opacity:0`; `.isVisible` → `pointer-events:auto; opacity:1`. Left: `left:0; padding:2px 10px 8px calc(3.5rem - 12px)` (LPV/narrow `calc(44px - 12px)`). Right: `right:0; padding:2px calc(2rem - 7px) 8px 10px` (LPV `calc(calc(2rem - 10px) - 7px)`) |
| `.ThreadListAttachments-navigation-circle` | `box-shadow:0 1px 6px 0 rgba(0,0,0,.1); background:#fff; border-radius:14px; height:28px; width:28px; display:-webkit-box; transition: box-shadow 150ms ease`; hover `0 2px 8px 0 rgba(0,0,0,.25)` |
| `.ThreadListAttachments-left/right-chevron-icon` | `15×15; background-size:contain; opacity:.4; transition:opacity 150ms ease`; margin `6.5px 11px 6.5px 8px` (left) / `6.5px 8px 6.5px 11px` (right); hover opacity .6; inline 8×14 chevron svg (opacity .4 path) |
| `.SmallAttachmentCard` | `position:relative; z-index:1; cursor:pointer; border-radius:4px; background: var(--origin-color-background-elevated-accent)` (legacy #dce2ea / #555b64); `width:184px; min-width:184px; height:28px; margin-top:4px; margin-left:8px; margin-bottom:3px; padding:6px; display:inline-flex`; hover `box-shadow:0 1px 3px 0 rgba(0,0,0,.3)` (dark .7); `-name` 12px/16px color `var(--origin-color-text-base-default)` (legacy rgba(0,0,0,.7)/hsla(.7)), ellipsis |

### 3.6 Highlight bar (keyboard/hover cursor) — CSS 153601–153720

The highlight is **not** a class on the row; it is a separate absolutely positioned pair of layers moved with `transform`.

| Selector | Value |
|---|---|
| `.ThreadListHighlight-component` | `position:absolute; top:0; width:100%; height:36px; margin-top:2px; transform-origin:top left; filter:opacity(1); overflow:hidden; border-radius: var(--origin-radius-small)` (legacy 2px); `transition: transform 256ms cubic-bezier(.19,1,.22,1), filter 256ms cubic-bezier(.19,1,.22,1)` |
| transform (JS 356920) | `translateY(${spaceBefore + topStatusHeight}px) scaleY(${itemHeight/36})` |
| `.isHidden .ThreadListHighlight-component` | `opacity:0; visibility:hidden` (`.isInboxZero .isHidden` → `transition: opacity 200ms ease`) |
| `.isNotAnimating …` | `transition:none` (used for instant jumps, list changes, resize) |
| `.Focus-THREAD_MESSAGES …` | `opacity:0` |
| `.Focus-THREAD_LIST_HEADER, .Focus-LABEL_SWITCHER, .focusIsInPopoutCompose, .focusIsInSidebar, .focusIsInAgent, .focusIsInThreadCommentInput …` | `transition: opacity 100ms ease; opacity:0` |
| `.ThreadListView:has(.isSelected+.isHighlighted) …` / `:has(.isHighlighted+.isSelected)` | top / bottom radii 0 |
| `.ThreadListHighlight-background` | `background: var(--origin-color-background-brand-subdued)` (legacy `hsl(220,45%,97%)` / `#464b53`); `.isSelected` → `filter:opacity(0)` |
| `.ThreadListHighlight-bar` | `background:transparent; z-index:2999; pointer-events:none` |
| `.ThreadListHighlight-bar::before` | `display:block; content:" "; position:absolute; height:100%; width:4px` (legacy 3px); `background: var(--origin-color-border-base-active)` (legacy #aeb1dd); `filter:brightness(1); opacity:0; transition: transform 254ms cubic-bezier(.19,.5,.22,1), filter 254ms cubic-bezier(.19,1,.22,1), opacity 160ms cubic-bezier(.19,1,.22,1)` |
| `.Focus-THREAD_LIST .ThreadListHighlight-bar::before` | `opacity:1` (bar only visible while the list region has focus) |
| `.Focus-SEARCH_BAR, .Focus-LABEL_SWITCHER, .Focus-THREAD_MESSAGES, .Focus-COMPOSE_FORM …::before` | `transform: translateX(15px) scaleY(.8)` |
| `.isSelected .ThreadListHighlight-bar::before` | `filter:none; opacity:1; background: var(--highlight-color)` where light `--highlight-color: var(--origin-blue-60)`, dark `var(--origin-blue-20)` (legacy #237aa9) |

### 3.7 Separators, text rows, status, spinner, hint

| Selector | Value |
|---|---|
| `.ThreadListSeparator` | `12px bold / 16px; position:relative; top:1px; color: var(--origin-color-text-base-subdued)` (legacy rgba(0,0,0,.35) / hsla(0,0%,100%,.35)); `width:100%; display:block; height:48px; padding:calc(10px + 12px) 2rem 10px 3.5rem` (LPV: `44px` / `calc(2rem - 10px)`) |
| `.ThreadListSnippetSeparator`, `.ThreadListKnowledgeBaseSeparator` (CSS 154290 / 153840) | `width:100%; display:flex; height:56px; padding:calc(10px + 20px) 1rem 10px 3.5rem` (LPV / ≤1152px → `padding-left:44px`); `.isFirst` → `padding-top:10px; height:calc(56px - 20px)` = 36px. Children: `-SectionTitle` (12px bold / 16px, `top:.5px`, `display:inline-flex; flex:1 1 22.5%`; Snippet variant `max-width:22.5%` + color `text-base-subdued`, KB variant `width:22.5%` + color `text-base-accent`; legacy rgba(0,0,0,.4) / hsla(.4) both), `-ActionButtonContainer` (`flex:1 1 0; nowrap ellipsis; 14px 600 / 16px; top:.5px; border:none; margin-right:8px; color: var(--origin-color-link-text-primary)` legacy #54acdc; Snippet variant legacy `text-transform:uppercase`; `[aria-hidden=true]{visibility:hidden}`; `span{cursor:pointer}`), `-ActionButtonDisabled` (legacy rgba(0,0,0,.35)/hsla(.35); origin Snippet → `text-base-accent`, KB → `text-base-subdued`), `-Metadata` columns (`width:52px; margin-left:8px; 12px bold / 16px; top:1px; text-align:left`; color Snippet `text-base-subdued` / KB `text-base-accent` (legacy .4); `[stroke*=red]` same color; `[data-type=sends]` 50px, `opens`/`replies` 60px, `author` 92px (62px ≤1024px), `file_type` 60px, `updatedAt` 92px), `-Metadata-Text` (`cursor:pointer`; `.not-interactable` → `cursor:unset`; column headers Snippets: `Sends` · `Opened` · `Replied` · `Author` (team: sortable, private: static); KB: `Type` · `Updated` · `Owner` (private: static)), `-SortedArrow{display:inline-block} svg{position:absolute; bottom:4px}`, legacy `.flipped svg{transform:rotate(180deg)}` |
| `.ThreadListTextItem` | `12px normal / 16px; top:1px; color: var(--origin-color-text-base-default)` (legacy rgba(0,0,0,.9)); `width:100%; display:block; height:36px; padding:10px 2rem 10px 3.5rem` |
| `.ThreadList-status` | `padding:10px 2rem 10px 3.5rem` (LPV 44px / calc(2rem - 10px)); `12px normal / 16px; top:1px; color: var(--origin-color-text-base-subdued)` (legacy rgba(0,0,0,.5)/hsla(.5)); `.ThreadList-status .KeyCode{height:24px; margin-top:-1px !important}` |
| `.ThreadList-top-status a` | `color: var(--origin-color-link-text-primary)` (legacy #54acdc) |
| `.ThreadList-loading` | `padding-top:8px; padding-bottom:12px` |
| `.ThreadList-spinner` | `margin:auto; width:16px; height:16px` (legacy 15); `svg{opacity:.25}`; `[stroke*=red]` `var(--origin-color-icon-base-default)` (legacy #000/#fff); `.visible svg{animation: rotate-clockwise 1000ms infinite linear}`; not visible → loader animations `none` |
| `.ThreadListHint` | `height:56px; background:transparent; padding-right:2rem; padding-left:calc(2.5rem - 19px); padding-bottom:20px; position:absolute; bottom:0; right:0; left:0`; list wrapper gets `.ThreadListHint-open{padding-bottom:60px}` while a select-all cutoff exists |
| `.ThreadListHint-content` | `height:36px; padding:11px calc(1rem + 18px) 10px; 12px normal / 15px; border:1px solid rgba(0,0,0,.08); border-radius:4px; text-overflow:ellipsis; overflow:hidden; white-space:nowrap; color: var(--origin-color-text-base-default)` (legacy rgba(0,0,0,.7) / hsla(0,0%,100%,.85)); `background: var(--origin-color-background-base-default)` (legacy #fff / #464b53) |
| `.WorkflowSplitsEmptyState` | `display:flex; flex-direction:column; align-items:center; padding-top:68px; padding-bottom:32px; text-align:center`; `-icon` 40×40 circle `background:#e7f6ee; color:#1f8a4c; margin-bottom:16px` (svg 16×16, stroke currentcolor); `-title` 16px 600 / 20px `margin:0 0 4px` color text-base-default; `-body` `width:290px; margin:0 0 16px; font-size:13px` |
| `.HideSplitNudge-container` | `position:absolute; left:62px; top:0; z-index:1; max-width:262px; opacity:0; transform:translateY(20px); transition: opacity 250ms ease, transform 250ms ease`; `.is-visible` → opacity 1, translateY(0). `-card`: `border-radius: var(--origin-radius-large)` (legacy 4px); `background:#45494e; color:#ebeef2; box-shadow:0 2px 4px 0 rgba(0,0,0,.1), 0 2px 12px 0 rgba(0,0,0,.05); overflow:hidden`; `-header` `padding:12px 12px 0`; `-title` 12px 600 / 24px; `-close` absolute top/right 12px |

### 3.8 ThreadListContextMenu — CSS 153462–153560

`.ThreadListContextMenu{--thread-list-context-menu-key-size:18px; z-index:3006; width:240px; border-radius:12px}`;
`.origin-menu-list{padding: var(--origin-space-y-small) var(--origin-space-x-small); border-radius:12px}`;
`.origin-menu-item{width:100%; min-height:28px; height:28px; border-radius:10px !important}`; item text 12px/16px, flex row, `gap:12px`;
`.ThreadListContextMenu-label{flex:1; min-width:0}`; `.ThreadListContextMenu-key{background:#8e8e8e; color:#fff (dark #5a5855 / #f5f3ef); display:flex; align-items:center; justify-content:center; min-width:18px; height:18px; padding:0 5px; border-radius:4px}`; disabled item icon+text opacity .4.

### 3.9 Inbox-zero chrome, ShowNewMessages, dialogs

| Selector | Value |
|---|---|
| `.Backdrop` | `position:fixed; inset 0; background-size:cover; background-position:50% 50%; will-change:opacity`; `img,video{width:100%; height:100%; object-fit:cover; object-position:50% 50%}`; `.error` falls back to `~backend/build/backdrop.45f2d786e8adff67533e.jpg` |
| `.Backdrop .shadows` | fixed full-screen, `background: var(--origin-color-background-base-default)` (legacy #fff / #27292d) — i.e. the photo is hidden until inbox zero |
| `.isInboxZero .Backdrop .shadows` | `background: linear-gradient(to bottom, rgba(0,0,0,.5) 0, rgba(0,0,0,.05) 176px, transparent 216px), linear-gradient(to top, rgba(0,0,0,.6) 0, rgba(0,0,0,.06) 176px, transparent 216px)`; `::after` overlay `rgba(0,0,0,.5)` + `backdrop-filter: blur(8px)` only when `.isSettingsVisible` |
| `.LeftPane-InboxZero` | `background: rgba(0,0,0,.3); border-right-style:hidden; backdrop-filter: blur(35px)` (not pinned) |
| `.ShareInboxZero-container` | `position:absolute; bottom:0; display:flex; align-items:center; z-index:1; padding-bottom:6px; white-space:nowrap; left:calc(3.5rem + 40px - 20px + 6px)` (=82px; `≤1152px` → 70px; `.hasPinnedFolder` → `calc(84px + clamp(300px,416px,23.61vw + 33*(1440px - 100vw)/480) - 20px + 6px)`); `.isStatusBarVisible` → `bottom:28px` |
| `.ShareInboxZero` | `color:hsla(0,0%,100%,.8); transition: color 150ms ease, opacity 150ms ease; z-index:1; display:none`; `.isInboxZero .ShareInboxZero{display:inline-flex}`; `.hidden` → `visibility:hidden; opacity:0`; hidden ≤600px (≤875px with pinned folder) |
| `.ShareInboxZero-clickable` | `padding:10px 18px 10px 20px; opacity:1; transition:opacity 150ms`; hover `color:hsla(0,0%,100%,.98); cursor:pointer` (icon path opacity .98) |
| `.ShareInboxZero-copy` | `12px / 16px`; `-party-emoji{margin-left:5px; display:inline-block}`; `-gift-emoji{margin-left:4px; font-size:10px}`; `-icon{display:inline; position:relative; top:3px; margin-left:7px; width:16px; height:16px}` (flame icon, `variant:"inherit"`); `.icon-gift path{fill:#fff; opacity:.8}` |
| `.InboxZeroSpotlight-container` | `transform:translateX(-50%); color:hsla(0,0%,100%,.8); z-index:1; display:none`; `.shouldShowSpotlight` → `display:contents`; `.IZ-actions-divider-container span{height:24px; border-right:1px solid hsla(0,0%,100%,.12)}` |
| `.InboxZeroSpotlight` | 16×16 camera icon (inline svg, fill #fff .8) button, `padding:0 26px; cursor:pointer; transition:all .2s ease; font-size:0` |
| `.InboxZeroStreakAnimation` | `position:absolute; top:0; width:100vw; height:100vh; background-color:rgba(0,0,0,.2); transition: visibility 150ms ease, opacity 150ms ease`; `.hidden` → hidden. `-header` 16px/20px (legacy uppercase) `color:hsla(0,0%,100%,.75); text-shadow:0 1px 16px rgba(0,0,0,.2)`, column centred; `-line{width:42px; border-top:1px solid hsla(0,0%,100%,.75); margin:22px 0 25px}`; `-svg text{font-size:440px; font-weight:600; letter-spacing:-20px; fill:hsla(0,0%,100%,.5); animation: 250ms ease-in-out 250ms forwards move}` (SVG JS 341400: a `clipPath` window `100vw × 360px` at `y=125`; `text.newStreak` (= streak) sits at `y=112`, just above the window, and `text.oldStreak` (= streak − 1) at `y=472` inside it; the `move` keyframes translate every `text` **down** by 360px, so the new number rolls down into view while the old one exits at the bottom; `image` elements get the mirrored `moveOpposite` (−360px)) |
| `.ShowNewMessages` — **rendered by the thread pane, not the list** (JS 323665: focus region `THREAD_MESSAGES_NEW_MESSAGES`, `regionToFocusOnClick: THREAD_MESSAGES`; `shift+n` is bound in `ThreadPaneView._handleShiftN` → `_onShowNewMessages()`, falling back to focusing the last message). Markup `.ShowNewMessages(.isVisible) > .ShowNewMessages-inner > .ShowNewMessages-button "Show New Messages"` (`-button` has no CSS) | `opacity:0; transition: opacity 96ms ease`; `.isVisible` → 1 (`isVisible` mirrors `contentPane.threadPaneViewVisible`) |
| `.ShowNewMessages-inner` | `padding:8px 12px 4px; margin-top:-1px; 14px normal / 20px; border-radius: var(--origin-radius-button-small)`; `.tether-pinned` → bottom radii 0 (legacy radius 2px, `font-weight:bold; text-transform:uppercase`, `box-shadow:0 0 8px 0 rgba(0,0,0,.03), 0 4px 12px 0 rgba(0,0,0,.1)`, hover `0 0 12px 0 rgba(0,0,0,.1), 0 8px 14px 0 rgba(0,0,0,.1)`, focused `0 0 12px 0 rgba(174,177,221,.3), 0 8px 14px 0 rgba(174,177,221,.3)`); hover and `.Focus-THREAD_MESSAGES_NEW_MESSAGES` → `background: var(--origin-color-button-primary-fill-hover)` (legacy #fff / #464b53) |
| `.BulkActionsDialog-table` | `color: var(--origin-color-text-base-default)` (legacy rgba(0,0,0,.85)); `-tableBody{min-height:120px; max-height:210px; margin:0 -32px}` (SimpleBar); `.Dialog-tableRow{12px 600 / 20px; display:flex; width:100%; padding:8px 32px 4px}`; `-actionName{flex:0 0 20%; text-align:left}`; `-query{flex:1 1 auto; nowrap ellipsis; font-weight:normal; color: var(--origin-color-text-base-subdued)}`; `-count{flex:0 0 10%; text-align:right; nowrap; margin-left:4px; color text-base-default}`; `-action{flex:0 0 17%; text-align:right; nowrap; color text-base-subdued}` (`.actionable` focused row → text-base-default; non-actionable legacy rgba(0,0,0,.3)); `-spinner.inline{display:inline-block; top:1px; margin:0 8px 0 0}` |
| `.GetMeToZero` | `.Dialog-header{display:flex}` with `.waving-hand` 16×16 at `left:3px`; `.Dialog-subheader{margin-bottom:18px}`; `.GetMeToZero-Dialog-text{padding-bottom:12px; text-wrap:pretty}`; `.sparkle-emoji` 12×12 `top:1px`; `.GetMeToZero-row{display:flex; align-items:center; padding-bottom:12px}` (`.timerange-row` → `align-items:baseline`, label `padding-right:12px; cursor:default`); `.GetMeToZero-row-label{12px / 20px; top:3px; color: var(--origin-color-text-base-subdued) (legacy rgba(0,0,0,.7)); cursor:pointer}`; `.GetMeToZero-checkbox-container{display:flex; flex:0 0 auto; align-items:center; padding-left:4px; padding-right:12px}` (`.SolidCheckbox{margin-top:2px}`); `.GetMeToZero-more-options-text{12px 400 / 15px; color text-base-default}` |

### 3.10 Classes added in review (previously undocumented)

| Selector | Role | Value |
|---|---|---|
| `.ThreadList-header-tooltip` (JS 363321) | span inside the split-settings gear tooltip ("Split Inbox Settings") | `display:block; margin-bottom:1px` |
| `.ThreadStatus-exit-active` | CSSTransition exit phase of the star sprite | Google/default: `::before{transform:translateX(0); transition: transform 704ms steps(101)}` (plays the 101 frames backwards); Microsoft: `translateX(0)`, `704ms steps(18)`; high-contrast variants only under `prefers-reduced-motion: no-preference` |
| `.ThreadListItem-adjustRight` | spacer class returned by `_attachmentClass()` when no paperclip/calendar icon and thread not done | **no CSS rule exists** (0 hits in `web_style.page.css`) — zero-width no-op |
| `.ThreadListItem-empty` | placeholder row before presenter metadata arrives | no own CSS; inherits `.ThreadListItem` 36px box (also excluded from mouse-location telemetry via `.ThreadListItem:not(.ThreadListItem-empty)`) |
| `.WorkflowSplitsBackfillBanner` (JS 359718; CSS 156940) | `role=status aria-live=polite` banner inside `.ThreadListHeader-backfill` while an auto-label backfill is in progress for a workflow split (`shouldShowWorkflowSplitsBackfillBanner`: experiment on, kind ∈ {respond, fyi}, `hasInProgressAutoLabelBackfill`, not dismissed) | `display:flex; align-items:center; height:36px; border-radius:4px; background: var(--origin-mail-color-blue-10,#daedfb); color: var(--origin-mail-color-blue-90,#0a476d)`; leading spinner (`MigratedSpinner`, 16×16, `margin-left:20px`, `rotate-clockwise 1000ms` / none under reduced motion) |
| `.WorkflowSplitsBackfillBanner-label` | copy: `{lead}, check back later…` where lead = `Messages that need your response` (respond) / `Messages that you need to be aware of` (fyi) / `Finding {name} messages`; without the suffix when the split is non-empty | `12px 600 / 16px; top:1px; margin-left:12px; flex-grow:1; min-width:0; nowrap ellipsis` |
| `.WorkflowSplitsBackfillBanner-dismiss` | `button[aria-label=Dismiss]` with close icon (`DEPRECATED_closeV2`, small) | `display:flex; center; margin-left:auto; margin-right:12px; padding:0; width:24px; height:24px; background:transparent; border:0; cursor:pointer; color: var(--origin-mail-color-blue-90,#0a476d)` |
| `.HideSplitNudge-header` | flex row of title + close | `display:flex; align-items:flex-start; justify-content:space-between; padding:12px 12px 0` |
| `.HideSplitNudge-title` | `h3` "Hide empty Split Inboxes" | `12px 600 / 24px; top:1px` |
| `.HideSplitNudge-close` | `button[aria-label=Close]` | `position:absolute; top:12px; right:12px; background:none`; `svg{12×12}`; `path{fill:#fff; opacity:.35; transition: opacity 150ms}`; hover `.6` |
| `.HideSplitNudge-body` | two `<p>`: `You can now hide empty Split Inboxes. These Split Inboxes will show again as soon as new messages arrive.` / `Stay focused and in flow!` | `padding:8px 12px 12px; 12px 400 / 20px; top:3px; margin:0`; `p+p{margin-top:12px}` |
| `.HideSplitNudge-footer` | CTA row | `display:flex; justify-content:flex-end; padding:8px 12px; background:#2d2f34` |
| `.HideSplitNudge-cta` | `button` "Try it out" → opens the "Hide empty Split Inboxes for all Splits?" alert (`Turn on for all splits` / `Cancel`) | `12px 600 / 24px; top:1px; color: var(--origin-color-link-text-primary)` (legacy #54acdc); `cursor:pointer; text-transform:uppercase` |
| `.InboxZeroStreakAnimation-inner` | wrapper around header + svg | `position:relative` |
| `.InboxZeroStreakAnimation-svg` | full-screen SVG | `width:100vw; height:100vh; position:absolute; top:0`; `text` rules in §3.9; `image{animation: 250ms ease-in-out 250ms forwards moveOpposite}` |
| `.ShareInboxZero-twitter` | legacy share-to-Twitter icon; **dead CSS** (0 JS usages in this build) | `display:inline; position:relative; left:8px; top:4px; 16×16; img{16×16}`; `[fill*=blue]{fill:hsla(0,0%,100%,.8); transition:150ms ease}` → hover `.98`; `[fill*=red]{fill:rgba(0,0,0,.9)}` |
| `.ShareInboxZero-clickable` extra | `@media(max-width:500px)` → `opacity:0` | |
| `.GetMeToZero-more-options-text` | `<p>` "More options:" (only when `showMoreOptionsText`) | `12px 400 / 15px; color text-base-default (legacy rgba(0,0,0,.8)); margin-bottom:13px`; legacy `letter-spacing:.06px` |
| `.GetMeToZero-more-options-button` | `button` "More options…" (`tabIndex 3`; hidden once expanded) | `12px 600 / 20px; top:3px (legacy 1px); height:auto; color: var(--origin-color-text-base-accent)` (legacy rgba(0,0,0,.35)); hover/focus `text-base-default` (legacy .7); `transition: color 200ms ease-in-out` |
| `.GetMeToZero-more-options-container(.shown)` | collapsible block holding the two checkbox rows | `opacity:0; height:0; overflow:hidden; transition: opacity 200ms ease-in-out`; `.shown` → `opacity:1; height:auto` |
| `.GetMeToZero-checkbox` | `SolidCheckbox` (`useCssFocus`, `skipCarbonStyle`; tabIndex 2/3 when expanded, −1 when collapsed) | no own CSS (`.GetMeToZero-checkbox-container .SolidCheckbox{margin-top:2px}` applies) |
| `.GetMeToZero-alert-text` | body of the post-confirm `ShowAlertAction` (three variants: account-setup summary / Inbox-Zero-week referral / default "Moving a lot of emails may take some time.") | no CSS rule |
| `.SmallAttachmentCard-fileType(.isSpreadsheet|.isPresentation|.isDocument|.isPdf|.isCalendarInvite|.isDesignDoc)` | extension badge (`attachment.extension`), rendered only when an extension exists | `12px bold / 12px; top:3px; text-transform:uppercase; nowrap; padding:0 6px; cursor:pointer; z-index:0; max-width:50%; margin-bottom:1px; display:inline-block; float:left; color:#8a9ab0` (spreadsheet #8ecc8b · presentation #f58461 · document #88afe6 · pdf #f77b7b · calendar #ac88e6 · design #ffb94f); `::before{content:""; position:absolute; left:0; top:-4px; height:18px; width:100%; background:#fff; z-index:-1; border-radius:2px}`; `transition: opacity .125s linear`; `.isFileTypeHidden` → opacity 0 |
| `.SmallAttachmentCard-fileType-inner` | | `overflow:hidden; text-overflow:ellipsis; padding-top:4px; margin-top:-4px` |
| `.SmallAttachmentCard-name-part` | holds progress bar + name | `display:inline-block; overflow:hidden; padding-left:8px; flex:1 auto` |
| `.SmallAttachmentCard-progress-bar` / `-inner` | shown while `status.isDownloading`; inner `style.width = downloadProgress%` | bar `flex:1 0 auto; height:4px; border-radius:2px; background:#fff; margin-left:6px; top:8px; width:64px; float:right`; inner `background: var(--origin-color-background-brand-default)` (legacy #72c0ea), `min-width:10%; height:100%; border-radius:2px; transition: width 100ms ease` |
| `.SmallAttachmentCard-download` / `-download-icon` | download affordance (`accessibilityLabel "Download"`, small icon), hidden until card hover; not rendered while downloading | `width:0; opacity:0; margin:0; transition: width 150ms step-end, opacity 150ms ease, margin 150ms step-end`; `.SmallAttachmentCard:hover` → `opacity:1; width:16px; margin-left:4px; margin-right:2px` (legacy opacity .4/13px, hover .6); icon `padding:4px; margin:-4px; box-sizing:content-box; height:16px; cursor:pointer`, hover/focus-visible `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` |
| `.BulkActionsDialog-footer` | dialog footer with `Key` hints | `.Key.Key-settingsModal{top:0}`; `.Key:first-of-type{margin-left:2px}`; `.Key:nth-child(2){margin-right:1px}` |
| `.BulkActionsDialog-spinner` extra | | legacy `width:13px`; `position:relative; margin:auto`; `svg [stroke*=red]{stroke: var(--origin-color-icon-base-default); opacity:.3}` (legacy #000); `svg{animation: rotate-clockwise 1000ms infinite linear}`; `.inline` legacy `top:3px; vertical-align:baseline` |
| `.WorkflowSplitsPreview`, `-window`, `-thread` (CSS 139258; JS 339455) | **not part of the live list** — the Split Inbox onboarding/preview mock (tabs + fake rows, empty copy `No emails in this Split Inbox yet.` / `No emails in your important Split Inbox…` / `…Other Split Inbox…`). `-thread` mimics a row: `height:36px; padding:10px 8px 10px 24px; border-radius:2px`, hover `hsl(220,45%,97%)` + 3px `#aeb1dd` left bar | documented here only to close the `WorkflowSplits*` prefix; belongs to the Split Inbox settings spec |

**Full class names referenced above in abbreviated (`-suffix`) form** (for grepping against `index/css_classes.txt`): `BulkActionsDialog-table`, `BulkActionsDialog-tableBody`, `BulkActionsDialog-actionName`, `BulkActionsDialog-query`, `BulkActionsDialog-count`, `BulkActionsDialog-action`, `BulkActionsDialog-spinner`, `BulkActionsDialog-footer` · `Folder-count-double-digit`, `Folder-count-triple-digit`, `Folder-count-incomplete`, `Folder-count-plus` · `InboxZeroStreakAnimation-inner`, `InboxZeroStreakAnimation-header`, `InboxZeroStreakAnimation-line`, `InboxZeroStreakAnimation-svg` · `ShareInboxZero-container`, `ShareInboxZero-clickable`, `ShareInboxZero-copy`, `ShareInboxZero-party-emoji`, `ShareInboxZero-gift-emoji`, `ShareInboxZero-icon`, `ShareInboxZero-twitter` · `SmallAttachmentCard-name`, `SmallAttachmentCard-name-part`, `SmallAttachmentCard-fileType`, `SmallAttachmentCard-fileType-inner`, `SmallAttachmentCard-progress-bar`, `SmallAttachmentCard-progress-bar-inner`, `SmallAttachmentCard-download`, `SmallAttachmentCard-download-icon` · `ThreadListSnippetSeparator-SectionTitle`, `ThreadListSnippetSeparator-ActionButtonContainer`, `ThreadListSnippetSeparator-ActionButtonDisabled`, `ThreadListSnippetSeparator-Metadata`, `ThreadListSnippetSeparator-Metadata-Text`, `ThreadListSnippetSeparator-SortedArrow` · `ThreadListKnowledgeBaseSeparator-SectionTitle`, `ThreadListKnowledgeBaseSeparator-ActionButtonContainer`, `ThreadListKnowledgeBaseSeparator-ActionButtonDisabled`, `ThreadListKnowledgeBaseSeparator-Metadata`, `ThreadListKnowledgeBaseSeparator-Metadata-Text`, `ThreadListKnowledgeBaseSeparator-SortedArrow` · `WorkflowSplitsEmptyState-icon`, `WorkflowSplitsEmptyState-title`, `WorkflowSplitsEmptyState-body` · `WorkflowSplitsBackfillBanner-label`, `WorkflowSplitsBackfillBanner-dismiss` · `WorkflowSplitsPreview-window`, `WorkflowSplitsPreview-thread` · `HideSplitNudge-header`, `HideSplitNudge-title`, `HideSplitNudge-close`, `HideSplitNudge-body`, `HideSplitNudge-footer`, `HideSplitNudge-cta` · `GetMeToZero-Dialog-text`, `GetMeToZero-row`, `GetMeToZero-row-label`, `GetMeToZero-checkbox-container`, `GetMeToZero-checkbox`, `GetMeToZero-more-options-text`, `GetMeToZero-more-options-button`, `GetMeToZero-more-options-container`, `GetMeToZero-alert-text`.

---

## 4. Behavior & interactions

### 4.1 Focus regions and key scoping

Shortcuts are registered per *focus region* (`cR.L_W`): `THREAD_LIST`, `THREAD_LIST_HEADER`, `SEARCH_BAR`, `LABEL_SWITCHER`,
`THREAD_MESSAGES`, `THREAD_MESSAGES_HEADER`, `THREAD_MESSAGES_NEW_MESSAGES`, `ACTION_PANE`, `AI_HOMEPAGE`, … The body carries
`Focus-{REGION}` classes which the highlight CSS keys off. Clicking inside the header focuses `THREAD_LIST_HEADER`
(`regionToFocusOnClick: THREAD_LIST`); hovering a row moves focus to `THREAD_LIST`.

### 4.2 Keyboard — region `THREAD_LIST` (ThreadListShortcuts, JS 357686–357780)

| Keys (mousetrap) | Action |
|---|---|
| `enter`, `o` | open highlighted thread (`showThreadOrFocusPopout`); in Knowledge Base opens KB dialog in edit mode |
| `escape`, `backspace` | if multi-select → clear selection; else if searching → focus SEARCH_BAR; else clear filters + `NavigateBackAction` (escape uses back stack; escape may go to AI home when flagged) |
| `up` | move highlight up (repeater). At rank 0 (and not `contained`) → focus `SEARCH_BAR` if searching else `THREAD_LIST_HEADER` |
| `k`, `p`, `ctralt+k`, `ctralt+p` | move up, *contained* (never leaves the list) |
| `down`, `j`, `n`, `ctralt+j`, `ctralt+n` | move highlight down (repeater). Key-repeat enters "scanning" (`startScanning`, highlight hidden on rows via `isScanning`, catch-up on key release) |
| `left` | toggle LabelSwitcher (`source:"left_key"`, only in pinned-folder nav) |
| `right` | close LabelSwitcher when pinned nav + visible |
| `mod+up`, `home`, `g g` | jump to top (rank 0, align top) |
| `mod+down`, `end`, `shift+g` | jump to bottom |
| `pageup`, `shift+space` / `pagedown`, `space` | page by viewport: finds the row at y = container top + 18px (or `innerHeight − 18`) via `elementFromPoint(50, y)` and highlights it |
| `x` | toggle selection of highlighted thread (`selectionInteractions.clickCheckbox`) |
| `mod+a` | **Select All From Here** (`selectAllFromHere(highlightedId)`); if already the cutoff shows hint "Changed your mind? Hit esc to unselect all conversations." |
| `mod+shift+a` | **Select All** (`selectAll()`; if everything is already selected → clear) |
| `mod+alt+a` | deselect all |
| `shift+up`, `shift+k` / `shift+down`, `shift+j` | extend selection by one (`shiftUpDown(±1)`), highlight follows the selection focus (in Snippets folder these just move) |
| `a` / `r` / `f` | reply all / reply / forward to highlighted thread (`markRead:true, source:"shortcut_invoke"`); no-op in multi-select |
| `mod+c` | copy message/conversation (ThreadListView) |
| `tab` / `shift+tab` | next / previous split-inbox folder (also in header & AI home); command "Next Split Inbox" |

Region `THREAD_LIST` + thread pane regions (shared):

| Keys | Action |
|---|---|
| `e` / `shift+e` | mark done / mark not done (`ToggleMarkDoneAction(actionableIds, {toggleTo, discardUntouchedAutoDrafts:true})`); disabled in Spam view |
| `y` | remove from current label (`RemoveThreadFromListAction(ids, null)`) · `]` → `(ids, -1)` (and move to next) · `[` → `(ids, 1)` |
| `!` | mark spam (`ReportSpamAction`; single-thread Google → opens Mark Spam command) |
| `#`, `del`, `\` / `alt+3` (UK) | toggle trash |
| `s` | toggle star · `u` toggle read · `shift+m` toggle mute (not Microsoft) · `m` shows mute hint |
| `i` | open thread with AI summary (AI enabled) |
| `mod+u` | unsubscribe · `shift+y` remove all labels (exact selection only) · `h`, `mod+shift+h` reminder (bulk hint if selection not fully loaded) |
| `b`/`B` | "Create Event" command (AI) · `mod+shift+i` Instant Intro |

Region `THREAD_LIST_HEADER` (JS 362830): `down`, `j`, `ctralt+j`, `escape` → `setFocusRegion(THREAD_LIST)`; `enter` → clicks the focused element;
`left`/`right` (repeaters) move between tabbable header elements (`tabIndex` order: hamburger 1, folders 2…, filters, Add Split, settings gear, compose, search),
`left` while the current tab index is `< 1` (i.e. nothing to the left of the hamburger) opens the LabelSwitcher (`source:"left_key"`); the header tooltip is hidden during `left`/`right` key-repeat and re-shown on key-up.

ThreadListView-level (JS 363781, regions header/list/AI home/switcher/thread pane): `/`, `mod+/`, `&` search (not in KB);
`shift+u` toggle UNREAD filter; `shift+s` STARRED, `shift+i` SH_IMPORTANT and `shift+r` SH_NO_REPLY are all **Google only** (`shift+r` is additionally ignored while focus is in THREAD_MESSAGES / THREAD_MESSAGE_CALENDAR_INVITE / AUTO_RESPONSES);
go-to chords `g i` (home), `g o` (Other / Inbox), `g l`, `g f` (command palette "go to "), `g a` all, `g t` sent, `g e` archived (Done), `g d` drafts,
`g h` reminders, `g m`/`g shift+m` muted (hidden on Microsoft), `g ;` snippets, `g !` spam, `g #` trash, `g s` starred (Google only), `g u` back to list. Go-to chords are registered for header/list/AI-home/switcher/action-pane/thread-pane/calendar-invite/read-only-snippet/auto-responses plus the compose regions; if "See Your Week" is open they close it first (no-op while an event is being created).
Holding `g` for 200ms shows the "go menu" (`goMenu.isVisible`, auto-hides after 2400ms).

### 4.3 Mouse

| Gesture | Behavior |
|---|---|
| Hover row | `MouseTracker.isMouseMoving` hover-intent (JS 434587): velocity ≥1px/s required; angle smoothed (⅓ weight when Δt < 35ms); if the pointer is moving toward the right pane edge (angle inside the triangle to the pane's right edge) the highlight is **deferred 100ms** (`selectAfterTimer`), and if the mouse came back from the right pane it is deferred 250ms. On accept: `setFocusRegion(THREAD_LIST)`, `highlightThread({threadId, source: MOUSE_ENTER})`, then after 100ms settled hover → `SetRightPane` (preview). `onMouseLeave` cancels the pending timer. |
| Click row | `mod`-click → `commandClick` (toggle), `shift`-click → `shiftClick` (range), in multi-select mode plain click toggles; otherwise opens the thread (`showThreadOrFocusPopout`). Exiting search this way logs `ui.exit_search source:"enter_thread"`. |
| Click checkbox | `shiftClick` with shift, else `clickCheckbox`; shows hint "Tip: you can hit X to select conversations!" / "…deselect…" |
| Click label chip | in multi-select: toggles/ranges selection; else `ShowThreadListView(label, {source: THREAD_LIST})` (navigates to that label) |
| Right-click row | gated by flag `THREADLIST_RIGHT_CLICK_MENU_ARM`. Highlights the row, targets the selection if the row is selected (else just that row and clears selection), opens `ThreadListContextMenu` at `clientX/clientY`. Keys while open: `Escape` closes; any item shortcut letter runs it. Closes on scroll. |
| Click header background | clears selection |
| Click folder tab | `ShowThreadListView(label, {exitSearch:true, keepFilter:true, source: TAB_SPLIT_SWITCH})`; clicking the already-selected Inbox tab opens the LabelSwitcher |
| Click filter tab × | `ToggleFilterAction(filter)`; `Backspace` on focused tab also removes it; clicking the tab body opens Filter command (Google) / toggles UNREAD (Microsoft) |
| Attachment card (search) | click → preview if previewable else download; `mod`-click passes through; drag starts with `DownloadUrl` |
| Scroll | header shadow `.show` when `scrollTop>0`; context menu closes; spinner visibility re-evaluated; first visible rank persisted (100ms debounce) |

Context menu items (JS 356751, 357430): Mark done/"Mark not done" **E/⇧E** · "Remind me" **H** · Star/Unstar (Flag/Unflag on Microsoft) **S** · Label **L** · ─ · Reply **R** · Reply all **A** · Forward **F** · ─ · "Mark unread"/"Mark read" **U** · Trash/"Remove from trash" (Microsoft: Delete) **#**. Reply/forward disabled unless exactly one thread that can create a draft; Label disabled on drafts unless draft labels supported; Remind disabled without exact selection.

### 4.4 Highlight (`ThreadListHighlight`, JS 356850–356945)

- Positioned on `componentDidMount/Update` to `threadListView.threadId` by `translateY(spaceBefore(index) [+ .ThreadList-top-status height]) scaleY(h/36)`.
- `fastMoveTo(threadId, {preventAnimation, scrollIntoView})` is used by mouse hover; if the target row is off-screen the move is non-animated (`isNotAnimating`).
- Scroll-into-view: `scrollIntoViewIfNeeded()`; when left pane visible it scrolls vertically only (`scrollTop` clamp). First highlight in a search does not scroll.
- Matcher change → one frame of `isNotAnimating`. Window resize → reposition after a tick.
- `isSelected` is mirrored onto the highlight wrapper so the bar turns blue and the background fades out over a selected row.

### 4.5 Selection model (`SelectionInteractions`, JS 278030–278250)

State in tree `threadListView.selectionState`: `selectedThreadIds{}`, `excludedThreadIds{}`, `selectAllSortCutoff` (sort timestamp), `selectAllTarget{id,index}`, `hasSelection`; plus anchor/focus ranks.

- `commandClick(id)` toggles; keeps a contiguous anchor…focus range and auto-merges with adjacent selected rows (`_merge`). Removing the anchor/focus shifts them to neighbours.
- `shiftClick(id)` un-selects the old anchor…focus range then selects anchor…id.
- `shiftUpDown(±1)` grows/shrinks from the focus; collapses when reversing direction.
- `selectAllFromHere(id)`: sets `selectAllSortCutoff = max(sort(id), previous)`; everything with `sort ≤ cutoff` (i.e. this row and all **older** rows, since lists are newest-first) is implicitly selected; rows above `id` with the same sort are added to `excludedThreadIds`; anchor = last loaded row (or ∞ if not fully downloaded), focus = id. No-op in Snippets.
- `selectAll()` = `selectAllFromHere(firstRow)`; if `selectionCount.count === listTotal` it clears instead.
- `inMultiSelectMode()` = any selected or a cutoff. `hasExactSelection()` = no cutoff, or list fully downloaded (bulk server actions are used otherwise). `isInSelectAllMode()` = >50 selected or cutoff on a partially downloaded list.
- After the 4th explicit selection (no cutoff) show hint "Want to select everything before this conversation? Hit ⌘ A!".
- `selectionCount` (derived, JS 330630): without cutoff `{count: selected, listTotal, listIsComplete}`; with cutoff `count = listTotal − (excluded + indexOfCutoff − selected)`, `threadListUpdated = cutoffIndex !== selectAllTarget.index`.
- `showSelectAllHint` = `count > 1 && cutoff && !threadPaneVisible`. `ThreadListHint` text (JS 363608): `Selected {n}[+] conversations` (when partial/updated) · `Selected all conversations` · `Selected all earlier conversations` · `Selected "{subject ≤40 chars…}" and all earlier conversations`, then ` in {folder name | "this search"}.` ("conversations" becomes "drafts"/"snippets" in those folders).
- Header: when `hasSelection`, header icons are replaced by the bulk `ThreadActions` bar and `.ThreadListHeader-checkmark` appears (checked when `count === listTotal`; click toggles select all / clear; tooltip "Select All ⌘ shift A — Select All From Here ⌘ A").
- Selected row rendering: `.isSelected` row background, all text white (`text-base-default` in origin), labels invert, metadata icons use `select-content-default`.
- While a bulk action is pending on a row it shows `span.ThreadListItem-bulkStatus` with `getPendingDisplayTextForProvider("google"|"microsoft")` instead of metadata.

### 4.6 Row content rules (`ThreadListItem.computeNewState`, JS 356200–356330)

**Sender column (`_computeNewContactState`)**
- Base contacts: in Sent-type views `thread.getSentItemsRecipients()`, otherwise `thread.getThreadFrom(account)`.
- If every contact is me → `[me]`; else if >1 contacts → drop me.
- Draft prefix (`draftString`), counting messages incl. editable + shared drafts (+1 if a comment draft exists): 1 message → "Shared Draft" if a reader-shared draft, "Auto Draft" if auto-draft (only when `showsAutoDraftLabel` — in Drafts folder, or in split views in the workflow experiment), else "Draft". >1 → "Drafts" (own drafts present), "Shared Drafts"/"Shared Draft", "Auto Drafts"/"Auto Draft". When a draft label is shown the contacts become the **recipients** of the last message. Shared drafts by one author → `draftAuthor` rendered as `ContactLabel … " to "`.
- Snippets rows show the snippet name (or "-").
- Display names (`ContactFromLabel`, JS 355700): one contact → `displayName(user, {format:"fullname-excluding-me"})` (full name; "Me" if me); several → first name only (`default` format: first name, "Me" if me), email-only contacts shortened to the part before `@` (`shortenEmail`). Names comma-separated (`", "`), last has no trailing comma.
- Width fitting (>2 contacts, not Sent, no draft prefix): first and last names always shown; middle names are shown left-to-right-from-the-end while cumulative `MeasureText.width(name + ", ")` fits in `fromLabelWidth − width(first) − width(last) − width(" .. ")` (minus `width(" (N)")` in search). When truncated the row renders `first .. [shown middles] last`. In search, contacts matching the query are always shown and wrapped in `<b>`.
- Message count ` (N)` appears only in search when N>1 (`getMessages` incl. provider + drafts, excl. hidden; Microsoft counts unique rfc822Ids).

**Labels (`_computeLabels`)**: `thread.getLabels(visible:true, showAI)` filtered: `TRASH` only in search; `SPAM` only if every message is spam; the current folder's label is hidden; auto-labels only if visible. Muted threads prepend `SH_MUTED` (unless viewing Muted). Shared threads append the sharing pseudo-label (rendered as share icon with tooltip "Shared conversation"). Label text = `localName || name` (auto-label display name wins; `SPAM` shows "Junk" on Microsoft), `title` attribute = same, lowercased by CSS.

**Subject (`_computeHighlightSubject`)**: `searchSubject || thread.getDisplaySubject()`; optional strip of "[EXTERNAL]" (flag `SUPPRESS_EXTERNAL_IN_SUBJECT`). Max chars = clamp(`MeasureText.maxCharacters(subject, centerWidth − 24 − Σ labelWidth)`, 10, 60) where `cachedLabelWidth = width(text)*.83 + 14`; appends `…` if cut. Search hits highlighted via `Snippet.highlight`.

**Snippet (`computeNewSnippetState`)**: available = `centerWidth − 24 − Σ labelWidth − width(subject) − (isDone ? 24 : 0)`; text = `searchSnippet || thread.snippet(matcher, !isDraftsFolder)`, cleaned, whitespace-collapsed; if fewer than ~3 chars fit → no snippet; otherwise strict-truncated to `maxCharacters` and `truncated` adds `span.Snippet-ellipsis "…"`. `centerWidth`/`fromLabelWidth` are measured by injecting a dummy `.ThreadListItem` into the list (`_measureCenterWidth`, debounced 100ms on container resize / left-pane toggle).

**Date column (`_dateInfo`, JS 356355)** — first match wins:

| Condition | Text | Class |
|---|---|---|
| `hasFailedDraft()` | send-failure title (`getSendFailureInformation(...).title`) | `ThreadListItem-failed-draft` |
| `hasReminderError()` | `Reminder couldn't be created` | `ThreadListItem-reminder-error` |
| offline && `hasOfflineDraft()` && not scheduled | `Send: when online` | `ThreadListItem-offline-draft` |
| scheduled, not yet persisted | `Schedule: {DateFormat.default(scheduledSendAt)}` | `ThreadListItem-datetime-scheduled` |
| scheduled, persisted | `Scheduled: {date}` | `ThreadListItem-datetime-scheduled` |
| `hasAutoReminder()` | `Auto Reminder: {date}` | `ThreadListItem-datetime-snoozed` |
| `hasTimeReminder()` | `Remind me: {date}` | `ThreadListItem-datetime-snoozed` |
| otherwise | `DateFormat.default(d)` where d = `lastReceivedDate()`; search → the sort timestamp; Drafts → `lastDraftDate()`; Sent-type views → `lastSentDate()`; empty if no date or a draft-less draft thread | (none) |
| snippet rows | author `ContactName` (`fullname-excluding-me`) instead of a date | |

`DateFormat.default(d)` (JS 137685): `"Someday"`/`"Never"` sentinels; **today** → `h:mm AM` (12-hour, `9:05 AM`); **this year** → `MMM D` with the month **uppercased** (`NOV 23`; non-`en-US` locales → `23 NOV`); **other years** → `M/D/YYYY` (`en-US`) or `D/M/YYYY`.

**Status dot (`getThreadStatus`, JS 324434)**: reminders inbox pseudo-thread (not SENT) → `ThreadStatus-unread ThreadStatus-snooze-unread`; failed draft → `… ThreadStatus-failed-unread`; `isGmailUnread() || isReminderUnread()` → `ThreadStatus-unread` (+ `ThreadStatus-snooze-unread` if returned from a reminder); `isStarred()` → `ThreadStatus-starred` (+ `isUnreadAndStarred` when both). `isRead = !isUnread`. Tooltip (highlighted rows only): "Conversation is Unread" · "Conversation is Starred" (Flagged on MS) · "Conversation is Starred and Unread" · "Conversation returned from a Reminder" / "…from an Auto Reminder" · "Conversation is Starred and returned from a Reminder" · send-failure description.

**Metadata icons**: paperclip (`accessibilityLabel "Attachment"`) if `hasAttachedFiles()`, else calendar (`"Calendar invite"`) if `hasCalendarInvites()`, else `.ThreadListItem-adjustRight` spacer when not done; check icon (`"Done"`) when `isDone()` and no failed draft.

**Hover action bar**: when `isHighlighted && !isSelected && !isEditableDraft()` the metadata span is replaced by `ThreadActions` for that thread: Mark Done (E / ⇧E "Mark not Done"), Mark Unread/Read (U — only in unread mode), Remind Me (H; tooltip adds `Returning: {today|tomorrow|Weekday|Mon 3rd}[ at h:mm AM][ if no reply]`, `Returned: {relative}`, `Removed as {name} replied`), Superhuman Command (⌘K). Not available in Spam view / for drafts (except team-shared). The list uses `ThreadListItem-hide-actions` to suppress the bar where needed.

**Say Hello nudge**: unread thread whose first contact is the Superhuman onboarding sender `cR.UPb` = **`hello+joiner@superhuman.com`**, team size (`contacts.getContactsForTeamMembers().length`) not greater than `cR.Sge` = **9**, not dismissed (`localStorage["hasSeenSuperhumanJoinerNudge"] !== "true"`; key = `cR.uy9`) → chip "Say Hello! 👋" before labels (gradient border `#5cc3fa → #fa75f8 → #fbbf7f`). Constants at JS 127923–127926; the same gate is used by the thread-pane nudge (JS 328577), which also sets the localStorage flag.

### 4.7 Virtualization & rendering (`ThreadList`, JS 358265–358900)

- Uses **react-list** (`FW()`): `type` = `"variable"` if `matcher.isSearch() || isSegmentable() || isSnippets()` else `"uniform"`; `pageSize:5; threshold:2000; useTranslate3d:true; itemRenderer; itemSizeGetter; itemsRenderer; scrollParentGetter: () => document.querySelector(".ThreadList")`. Keyed by type so switching list type remounts.
- `length = min(renderedPages × visibleItems, sorted.length)`, `visibleItems = max(ceil((innerHeight − 76)/36), 10)`; `renderedPages` starts at 1 and increments via `setTimeout(0)` until all rows are rendered (`_preloadNext`), resetting on matcher change.
- `_getItemSize(i)` per elemType: SEPARATOR 48, SNIPPET/KB separator 56 (36 if index 0), TEXT 36, KB empty 65, search rows with attachments 68, else 36.
- Stable keys: `_computeKeys` reuses numeric keys for ids still present so DOM nodes are recycled (`_keys`).
- Each row has `rank` attribute = `threadListState.getRank(id)` (0-based among threads, separators excluded); `id="ThreadListItem-{id}"`.
- `ThreadListState` keeps `threadIdToIndex/Rank` maps; `rankToIndex` is used by `scrollTo(rank)` (align top; also `scrollTop=0` for index 0) and `scrollAround(rank)`.
- `shouldComponentUpdate` returns false while the thread pane is visible (list frozen underneath). `.ThreadListView:not(.isVisible)` hides row contents via `content-visibility`.
- Row removal/arrival: `ThreadListTransitions` (JS 375140) `dismissThread(id)` marks the element `{transition: OUT, transitionAt: now}` (row slides left `-100%` over 200ms) and keeps it in a private `_transitioning` map; a 550ms timer drops entries older than 450ms (re-reading the row from the live list if it is still there, otherwise deleting it from the clone) and fires `onTransitionsRemoved`. `transition: IN` (400ms slide back) is applied **only** inside `updateList()` to a thread that is still in `_transitioning` and present again in the incoming list — i.e. a dismissed row that came back (undo / failed action). Ordinary newly synced rows do **not** animate in.
- On list change `onTransitionEnd` repositions the highlight. `ThreadListItem.shouldComponentUpdate` is tight (thread/isRead/highlight/selection/width/transition/sort/rank/labels/bulkActions/auto-label visibility).
- Drag attempts on rows are only logged (`ui.thread_list_drag_attempt`); there is no drag-and-drop.

### 4.8 Date separators (`ListSegmentor.segment`, JS 290528–290600)

Applied when `matcher.isSegmentable()` — label lists other than **Snoozed/Reminders** and **Scheduled**; never for search. Separators are inserted as `elemType: SEPARATOR` elements with `sort` = end-of-day:

1. Day separators for each of the last 7 days newer than the oldest loaded item: `id = DateFormat.exactFriendlyDay(day)` → `"Today"`, `"Yesterday"`, else `"{Month} {ord}"` (e.g. `November 21st`; other year → `"{Month} {ord}, {yyyy}"`).
2. Month separators walking back (up to 600 months, each step `date.setDate(0)` = last day of the previous month, end-of-day): the first is anchored at end-of-day **7 days ago** and prefixed `"Earlier "` when that date is in the current month (`exactFriendlyMonth` then returns `"this month"` → `"Earlier this month"`), or `"Earlier in "` when the 7-days-ago and 6-days-ago dates share a month that is not the current one (→ `"Earlier in {Month}"`); otherwise unprefixed `"{Month}"` (`"{Month} {yyyy}"` for other years). Later months are `"{Month}"`/`"{Month} {yyyy}"`. A month separator is only emitted while its sort is newer than the oldest loaded item.
3. Adjacent separators with nothing between them are dropped (the earlier of two consecutive SEPARATOR/SNIPPET_SEPARATOR elements). Then, scanning from the top and stopping at the first `"month"` separator: the first pair of consecutive `"day"` separators (neither `"Today"`) with ≤2 rows between them starts a merge; that pair **and every later day separator** before the first month separator are deleted and replaced by a single `{id:"Last 7 days", separatorType:"merged", sort: <sort of the newer separator of the pair>}`.
4. A separator at index 0 is removed (the top group never gets a header).

Rendered as `.ThreadListSeparator > time[datetime=ISO]` (48px tall, text in the 56px-indented column).

### 4.9 Loading, empty and status states

| State | Rendering |
|---|---|
| App boot skeleton (JS 333973) | `.ThreadListView.isLoadingSkeleton > .ThreadListHeader[style=height:76px] + .ThreadList > .ThreadList-loading > .ThreadList-spinner.visible` (spinner label "Loading") |
| List still loading / more pages | `ThreadListSpinner` at the bottom (`accessibilityLabel "Loading conversations"`), `visible` only while its top edge is within the container (re-checked 1s after scroll/mount; scroll handler throttled 50ms). Hidden for demo accounts and while a split backfill is in progress |
| Top status (`ThreadListTopStatus`, shown when searching, undefined split, or a popped-out draft exists) | Snippets: `You currently have no Snippets. Hit C to create a Snippet!` / `You currently have no Snippets available offline. Hit C …` / `Here are some example Snippets. Customize them or hit C to create your own!` / `Hit C to create a Snippet!` · Undefined split: `There is no definition for this Split Inbox. Go to Split Inbox settings to configure this split.` (or `AI has been disabled and the Auto Label definition has been removed from this Split Inbox. Go to …`) · offline & not fully downloaded: `Search results may be partial when offline.` · empty: `No conversations found.` |
| Bottom status (`_getStatusText`, after `finishedLoading`) | empty & downloaded & not inbox-zero: `No conversations found here.` · empty & not downloaded: `This folder is not available offline.` · offline & not downloaded: `Earlier conversations are not available offline.` · inbox zero: nothing |
| Workflow split backfilling (experiment) | `.ThreadListHeader-backfill > .WorkflowSplitsBackfillBanner` (see §3.10) while the split's auto-label backfill is `in-progress`; dismiss persists per account+kind (`clearWorkflowSplitBackfillBannerDismissed` resets it when the split is re-created); the bottom `ThreadListSpinner` is suppressed meanwhile |
| Workflow split empty (respond/fyi templates, experiment) | `WorkflowSplitsEmptyState`: check icon + `Nothing to respond to yet.` / `We'll surface new emails here as soon as they need your attention.` or `No new updates yet.` / `We'll surface new emails here as soon as new ones come in.` + button `Got it` (dismiss persisted in localStorage `workflowSplitsEmptyDismissed`) |
| Inbox zero (`atInboxZero`: list empty + fully loaded, label ∈ INBOX/SH_IMPORTANT/SH_OTHER/split, no filters, not searching) | `html.isInboxZero`: ThreadListView/Header backgrounds removed so the `Backdrop` photo shows; header text turns white; `ShareInboxZero` appears bottom-left: `You've hit Inbox Zero!` / `You've hit Inbox Zero {n} weeks in a row!` (n>1) / `It's Inbox Zero Day!` with flame (gift on IZ day) icon; tooltip `Achievements 🎉` (or `Celebrate with us and earn special rewards`); click → achievements dialog. `InboxZeroSpotlight` camera button → `https://superhuman.com/iz/{imageFile}?date={yyyy-MM-dd}&referral={code}`. Command "Download Inbox Zero Image". First IZ of the week (Inbox/Important only): `IncrementInboxZeroStreakAction` → `InboxZeroStreakAnimation` overlay ("Inbox Zero Streak" / rule / "Week N", 440px digits roll), UI chrome hidden 2s, overlay removed at 2.5s. Hitting IZ on a split that is not hide-when-empty shows the `HideSplitNudge` card ("Hide empty Split Inboxes"). Newly created hide-when-empty split → notification `This Split Inbox is hidden when empty.` with action `Settings` |
| Backdrop image | `getCurrentBackdropImage` (JS 342401): daily index `floor((minutesSinceEpoch − tzOffset − 120)/1440 + 160) % N` into a ~60-photo list (`https://storage.googleapis.com/inbox-zero/2880x/{file}`), overridden by a date map (holidays, some `.mp4` cinemagraphs with `staticUrl`), each with optional `topScrimOpacity`/`bottomScrimOpacity`/`objectPosition`; demo accounts use `luca-micheli-ruWkmt3nU58-unsplash.jpg` (origin themes: `ftue-ibz-bg-origin.jpg`); load timeout 2s → `.error` fallback |

### 4.10 Header behaviors

- Folder tabs = visible split inboxes (`enabledSplitInboxes`). Split Inbox V2: Inbox (`SH_INBOX`, count = unified), Important, Other, custom splits in order. Legacy: `[Inbox | Important] + splits [+ Other]` depending on `unifiedInbox`. An AI "Home" tab (`SH_AI_HOMEPAGE`, count = priority tasks) may be first when flagged.
- Count = `showUnread ? unread : total` (unread mode), rendered only when `0 < count < 1000`; `isComplete:false` adds `+` (`Folder-count-incomplete`); width animates by digit count. `listCounts[id] = {total, unread?, isComplete, isEstimate}` is produced by `ListCounts` (JS 246356): a full recount (`disk.thread.countAllAsync(id)` / `countUnreadAsync(id)`, debounced per label) sets `isComplete = (pageToken === "DONE")` and `isEstimate:false`; sync-worker `THREAD_UPDATE` events (added/removed labels) bump `total` by ±1 immediately with `isEstimate:true` and schedule a 500ms trailing-debounced recount (unread counts likewise when unread mode is on). `ListCounts.unifiedInboxCount(counts)` = `{total: SH_IMPORTANT.total + SH_OTHER.total, isComplete: INBOX.isComplete || (SH_IMPORTANT.isComplete && SH_OTHER.isComplete), unread: sum (if either defined)}` and feeds the Inbox tab. `_shouldShowSplit` treats `total === 0 && isEstimate` as "keep last visibility" so hide-when-empty splits do not flicker.
- Hide-when-empty splits (`shouldBeHiddenWhenEmpty`) collapse via `.Folder--hidden` unless currently selected; flicker (<500ms) is logged.
- A `•` bullet separates exactly two folders (`bullet` on the first).
- Highlighted/selected tab = `_getFolderIndexForMatcher`; `tab`/`shift+tab` cycle with wrap (`_switchHighlightFolder`), rendering on key-up (`skipRender` during repeat).
- Tooltips: Inbox `Every conversation not marked done`; Important `Direct, personal, and high priority messages.` + `Go to Important  G then i`; Other `Split conversations from marketing, social networks, and automatic updates.` + `Go to Other  G then O`; custom splits show the template description or the query (auto-labels resolved; errors `There is an issue with this Split Inbox.` / `The auto label(s) associated with this split has/have been deleted.`) + `Next Split Inbox  tab`. Workflow experiment: `Messages that need your response` / `Messages that you need to be aware of`.
- "Add Split" button shows for main inbox labels when the member joined <7 days ago and never enabled a split (`splitsEngagement/firstSplitEnabledAt` unset) → opens Split Inbox settings `templateLibrary`. Gear (tooltip `Split Inbox Settings`) → settings `basic`; the gear fades in while the mouse is over the header (`menuHovered`).
- Filter tabs: `UNREAD → "Unread"`, `SH_IMPORTANT → "Important"`, `STARRED → "Starred"`, `SH_NO_REPLY → "No reply"`.
- Header label height change animates with WAAPI (`height` 250ms ease) when it shrinks.
- Compose icon: `C` → `ComposeAction` (or `Create Snippet` in Snippets). Hamburger (`"Switch folders"`) toggles the LabelSwitcher.

---

## 5. Data & API touched

The thread list is driven entirely by the local store/presenters; it makes no direct network calls.

| Data | Shape / source |
|---|---|
| `viewState.threadListState` | `getMatcher()`, `getList()` (presenter: `finishedLoading()`, `downloadedAll()`, `nothingFound()`, `isProbablyEmpty()`, `getListCount()`), `getSortedList()`, `getSegmentedList()` (`.sorted[]`, `.isEmpty()`), `getRank(id)`, `getIndex(id)`, `rankToIndex`, `getByIndex`, `getLength()`, `getHighlightedThreadRank()`, `updateFirstItemRank()` |
| Segmented element | `{ id, elemType: STANDARD 0 | SEPARATOR 1 | TEXT 2 | SNIPPET_SEPARATOR 3 | RANKED_STANDARD 4 | KNOWLEDGE_BASE_SEPARATOR 5 | KNOWLEDGE_BASE_EMPTY_STATE 6, sort | rankedSort[], separatorType?: "day"|"month"|"merged", group, body?, searchSubject?, searchSnippet?, transition?: IN|OUT, transitionAt? }` |
| Thread presenter metadata (`account.threads.getPresenter(op, id)`) | `subscribe().watch()`; methods used: `getDisplaySubject, snippet(matcher, bool), getThreadFrom(account), getSentItemsRecipients, getMessages({includeEditableDrafts, includeSharedDrafts, includeFromProvider, includeDrafts, includeHiddenMessages}), getLabels(labels,{visible, showAI, autoLabelsByProviderId}), isMuted, isShared, isSnippet, getSnippetName, getDraft, isDraft, isEditableDraft, hasFailedDraft, failureReason, hasReminderError, hasOfflineDraft, isScheduledForFuture, isPersisted, scheduledSendAt, hasAutoReminder, hasTimeReminder, getReminder().getTriggerAt(), lastReceivedDate, lastDraftDate, lastSentDate, hasAttachedFiles, attachedFiles, hasCalendarInvites, isDone, isUnread, isGmailUnread, isReminderUnread, isStarred, getPendingBulkAction(di, bulkActions)` |
| Tree branches read | `threadListView.{threadId, matcher, label, filters, query, isSearching, isScanning, isAIHomepage, selectionState, segmentedListChanged}`, `selectionCount`, `showSelectAllHint`, `atInboxZero`, `isUnreadModeOn`, `listCounts[labelId] = {total, unread?, isComplete, isEstimate?}`, `enabledSplitInboxes`, `bulkActions`, `autoLabels{byProviderId, labels, nonDiscardedLabels}`, `commentDrafts[threadId]`, `attachmentDownloads[id]`, `notification.network.online`, `contentPane.{threadPaneViewVisible, labelSwitcherVisible}`, `leftPane.{visible, activePanel}`, `focus.region`, `hideUIChrome`, `userSettings.{statistics.inboxZeroStreakWeekCurrent, unifiedInbox, workflowBasedSplitsEnabled, theme, library.*, nudges}` |
| Actions run | `ShowThreadListView(label, opts)`, `ToggleFilterAction`, `ToggleSearchAction`, `NavigateBackAction`, `ClearFiltersAction`, `ClearSelectedThreadsAction`, `ToggleMarkDoneAction`, `ToggleReadAction`, `ToggleStarredAction`, `ToggleTrashAction`, `ToggleMuteAction`, `ReportSpamAction`, `RemoveThreadFromListAction`, `RemoveAllLabelsAction`, `CreateDraftAction`, `ComposeAction`, `ToggleCommandAction(Snooze|Label|Filter|CommandPalette|MarkSpam)`, `ToggleLabelSwitcherAction`, `ShowSplitInboxSettingsModal({settingsType, source})`, `ShowHintTooltipAction`, `SetRightPane`, `ShowThreadSummaryAction`, `IncrementInboxZeroStreakAction`, `BulkMarkDoneAction`, `DownloadAttachmentAction` |
| Backend endpoints (indirect, via actions) | `/~backend/v3/splitInboxes.modify` (split settings), `/~backend/v3/userdata.*` (settings/statistics sync), `/~backend/v3/users.getReferral` (spotlight URL), bulk actions via the worker `portal.invoke("bulkActions","undoBulkAction",[id])`; GMTZ builds the query `[-is:starred][ is:read][ before:{unix}] in:inbox` and runs it as a bulk action. Everything else (labels, read state, archive) goes through the sync worker (`messages.modifyLabels` etc. — see sync spec) |
| Persistence | `localStorage`: `workflowSplitsEmptyDismissed`, `workflowSplitsEmptyShown`, `{email}:seenKBSurvey`, `showFirstTimeGMTZ`, say-hello dismissal key; `account.settings`: `statistics{inboxZeroStreakWeekCurrent, inboxZeroStreakWeekMax, inboxZeroDaysAllTime, lastInboxZeroWeek, lastInboxZeroDay}`, `splitsEngagement/firstSplitEnabledAt`, `billing/memberSince`, `isUnreadModeEnabled` |
| Telemetry names (for parity, optional) | `ui.threadlist_scroll_load`, `ui.thread_list_drag_attempt`, `ui.threadlist_context_menu`, `ui.exit_search`, `ui.shortcut_invoke`, `ui.split_flicker_detected`, `ui.split_inbox_settings_open`, `ui.show_achievements`, `ui.ibz_streak_animation_shown`, `log.thread_not_removed_from_list`, `log.thread_list_item_update_loop` |

---

## 6. Strings (exact)

**Header / tabs**: `Inbox` · `Important` · `Other` · `Home` · `Unread` · `Starred` · `No reply` · `Add Split` · `Split Inbox Settings` · `Compose` · `Create Snippet` · `Search` · `Close` · `Folders` · `Show folders` · `Hide folders` · `Switch folders` · `Next Split Inbox` · `Switch Split Inbox` · `Go to Important` · `Go to Other` · `Every conversation not marked done` · `Direct, personal, and high priority messages.` · `Split conversations from marketing, social networks, and automatic updates.` · `Messages that need your response` · `Messages that you need to be aware of` · `There is an issue with this Split Inbox.` · `The auto label associated with this split has been deleted.` / `The auto labels associated with this split have been deleted.` · `Auto Label Settings`

**Row**: `Draft` · `Drafts` · `Shared Draft` · `Shared Drafts` · `Auto Draft` · `Auto Drafts` · `to ` · `Me` · ` .. ` · ` (N)` · `…` · `Attachment` · `Calendar invite` · `Done` · `Shared conversation` · `Junk` · `Say Hello!` · `Reminder couldn't be created` · `Send: when online` · `Schedule: {date}` · `Scheduled: {date}` · `Auto Reminder: {date}` · `Remind me: {date}` · `Someday` · `Never` · tooltips `Conversation is Unread` · `Conversation is Starred` / `Flagged` · `Conversation is Starred and Unread` · `Conversation returned from a Reminder` / `an Auto Reminder` · `Conversation is Starred and returned from a Reminder`

**Hover bar / context menu**: `Mark Done` · `Mark not Done` · `Mark Read` · `Mark Unread` · `Remind Me` · `Auto Reminder` · `Superhuman Command` · `Share` · `Sharing stopped` · `Returning: …` · `Returned: …` · `Removed as {name} replied` · menu: `Mark done` · `Mark not done` · `Remind me` · `Star` · `Unstar` · `Flag` · `Unflag` · `Label` · `Reply` · `Reply all` · `Forward` · `Mark unread` · `Mark read` · `Trash` · `Delete` · `Remove from trash` · `Thread actions` (aria)

**Separators**: `Today` · `Yesterday` · `Last 7 days` · `Earlier this month` · `Earlier in {Month}` · `{Month}` · `{Month} {yyyy}` · `{Month} {ord}` · `{Month} {ord}, {yyyy}`

**Selection**: `Select All` · `Select All From Here` · `Deselect All` · `Selected {n} conversations` / `Selected {n}+ conversations` · `Selected all conversations` · `Selected all earlier conversations` · `Selected "{subject}" and all earlier conversations` · ` in {folder}.` / ` in this search.` · `(no subject)` · `(no description)` · hints: `Tip: you can hit X to select conversations!` · `Tip: you can hit X to deselect conversations!` · `Want to select everything before this conversation? Hit ⌘ A!` · `Changed your mind? Hit esc to unselect all conversations.` · `You cannot set a reminder on conversations that have not loaded. Please clear your selection and try again.` · `You cannot discard drafts on conversations that have not loaded. …` · `You cannot remove all labels on conversations that have not loaded. …`

**Status / empty**: `Loading` · `Loading conversations` · `No conversations found.` · `No conversations found here.` · `This folder is not available offline.` · `Earlier conversations are not available offline.` · `Search results may be partial when offline.` · `There is no definition for this Split Inbox. Go to Split Inbox settings to configure this split.` · `AI has been disabled and the Auto Label definition has been removed from this Split Inbox. Go to Split Inbox settings to configure this split.` · `You currently have no Snippets. Hit C to create a Snippet!` · `You currently have no Snippets available offline. Hit C to create a Snippet!` · `Here are some example Snippets. Customize them or hit C to create your own!` · `Hit C to create a Snippet!` · `Nothing to respond to yet.` · `We'll surface new emails here as soon as they need your attention.` · `No new updates yet.` · `We'll surface new emails here as soon as new ones come in.` · `Got it` · `All caught up`

**Inbox zero**: `You've hit Inbox Zero!` · `You've hit Inbox Zero {n} weeks in a row!` · `It's Inbox Zero Day!` · `Achievements` · `Celebrate with us and earn special rewards` · `🎉` · `Inbox Zero` · `Inbox Zero Day` · `Inbox Zero Streak` · `Week {n}` · `Download Inbox Zero Image` · `This Split Inbox is hidden when empty.` · `Settings` · `Hide empty Split Inboxes` · `Hide empty Split Inboxes for all Splits?` · `This will hide empty Split Inboxes for all active splits except {Inbox|Important}.\n\nYou can update this anytime from the Split Inbox Settings.` · `Turn on for all splits` · `Cancel` · `Split Inboxes updated.` · `Undo`

**ShowNewMessages**: `Show New Messages` (tooltip `shift` `N`; thread-pane component, see §3.9)

**Added in review**: HideSplitNudge body `You can now hide empty Split Inboxes. These Split Inboxes will show again as soon as new messages arrive.` · `Stay focused and in flow!` · `Try it out` · aria `Close` · backfill banner `Messages that need your response, check back later…` / `Messages that you need to be aware of, check back later…` / `Finding {name} messages, check back later…` · aria `Dismiss` · Snippets column headers `Sends` · `Opened` · `Replied` · `Author` · Knowledge Base column headers `Type` · `Updated` · `Owner` · attachment card aria `Download` · unread-mode command titles `Increase Unread Contrast` / `Decrease Unread Contrast` · `Filter Unread Conversations` · GMTZ command aliases `Bulk Archive` · `Bulk Mark Done` · `Inbox Zero` · `Clean up my inbox` · onboarding preview copy `No emails in this Split Inbox yet.` (not the live list)

**Bulk Actions dialog**: `Bulk Actions` · `There are no recent bulk actions.` · `Here are your bulk actions from the last 7 days.` · `Undoing` · `Cancel action` · `Would you like to cancel this {action} action?` · `Cancel` / `Keep` · `Undo action` · `Would you like to undo this {action} action?` · `Undo` / `Cancel` · `Would you like to clean up your inbox? Hit ⌘ K → Get Me To Zero.`

**Get Me To Zero**: `Get Me To Zero` · `Let's get you to Inbox Zero! ✨` · `Let's go! ` · `Welcome to your Inbox 👋` · `Now let's get you to Inbox Zero!` · `Get me to zero! ` · `Clean up your inbox` · `Now that your messages from {Gmail|Outlook} are in Superhuman Mail, let's clean up your inbox!` · `Move older emails to the Done folder so you can focus on what matters. Nothing is deleted, and it's all still searchable.` · `Move older emails to Done` · `We'll move old emails from your Inbox to the Done folder.` / `You can always find them again with search.` · `What counts as old? Most people move emails older than 1 week.` / `Be bold, and say goodbye to the old!` · `Clean up emails older than:` · `1 day` · `3 days` · `1 week` / `1 week (most popular)` (default variant) · `2 weeks` / `2 weeks (most popular)` (first-time variant) · `1 month` · `More options:` · `More options…` · `Keep unread emails[ in your inbox]` · `Keep starred emails` / `Keep flagged emails` · `Do this later` · post-confirm: `You're on your way! 🎉` / `You're on your way to Inbox Zero!` / `Almost there…` · `Moving a lot of emails may take some time.` · `You can track progress or undo this action with ⌘ K → Bulk Actions.` · `The following messages will be saved to your Done folder:` · `All messages` / `All read messages` / `All unstarred messages` / `All read and unstarred messages` + ` older than {range}.` · `You can undo Get Me To Zero within 7 days by hitting ⌘ K → Bulk Actions.` · `Refer a friend now and you'll both get 2 months free of Superhuman Mail.` · `Refer & Earn` · `Dismiss` · `Got it` · `Go back` · notification `Marking as Done.` with `Undo` (z) · `Undoing Get Me To Zero.`

---

## 7. Implementation notes for the clone (Ultrahuman)

1. **Geometry first.** Hard-code the constants from §1. Row = 36px (10px vertical padding + 16px first row). Left gutter 56px (`3.5rem`) in the wide layout, 44px when the left pane is pinned or viewport ≤1152px; use a single CSS custom property (`--tl-gutter`) and derive checkbox/dot offsets from it exactly as the source does (checkbox at `-52px/-46px`, dot `-20px`, star `-17px` relative to the first row).
2. **Three-column row.** Sender column is a flex item `1 1 22.5%` with `max-width:22.5%`; subject+snippet is `flex:1 1 0; min-width:0`; metadata is a flex row. The snippet's width budget is computed in JS from a measured `centerWidth` (inject a hidden dummy row to measure once per resize). Implement `MeasureText.width/maxCharacters` with a canvas `measureText` using the 12px SuperMailSans font.
3. **Highlight as an overlay.** Do not style `.isHighlighted` rows; render one absolutely positioned 36px layer pair inside the scroll container and move it with `transform` (256ms `cubic-bezier(.19,1,.22,1)`); keep the 4px focus bar only visible when the list region owns focus. Scale Y for 68px attachment rows.
4. **Virtualize with a react-list-like component** (uniform vs variable sizing, `threshold 2000`, 5-row pages) and progressive page rendering on mount. Keep stable integer keys per thread id so rows are recycled; rows must expose `rank` + `id="ThreadListItem-{id}"` for the keyboard and highlight code (`document.querySelector`).
5. **Selection** must implement the anchor/focus/merge semantics and the "select all from here" sort-cutoff model (implicit selection of everything older + explicit exclusions), since the hint text, header checkbox state and bulk-vs-exact action routing all depend on it.
6. **Dates**: implement `DateFormat.default` literally (12h time today, `MMM D` uppercase this year, numeric date otherwise) and `exactFriendlyDay/Month` for separators (ordinal suffixes). Segment only label lists (not search, snoozed, scheduled), merge into "Last 7 days", drop a leading separator.
7. **Status indicators**: ship the 15×15 dot as inline SVG with the three fills (#72c0ea / #ef8e8e / #ce9ece) and the star as a 101-frame horizontal sprite (1530×15, frame 15px) stepped with `steps(101)` over 704ms; provide a reduced-motion/high-contrast variant (7×7 solid dot #72C0EA, star #FFAE33).
8. **Labels**: 10px bold lowercase chips, max-width 100px, 2px radius; map colors to the `--origin-mail-color-{palette}-10/90` tokens from the design-token spec; invert to white chip with `--origin-neutral-60` text on selected rows.
9. **Hover intent**: implement the velocity/angle check (ignore pointer events within 20ms of tab visibility change; defer highlight 100ms when heading toward the right pane, 250ms when returning from it; 100ms "settled" hover triggers the preview pane).
10. **Transitions**: removed rows slide out `translateX(-100%)` over 200ms then are dropped after ≥450ms; inserted rows animate in over 400ms; unread dot pops with the overshoot bezier; folder counts animate width by digit count.
11. **Inbox zero**: toggle `html.isInboxZero`; make header/list backgrounds transparent, swap header text to the `*-light-*` tokens, reveal a full-bleed photo with the two 216px scrims, show the bottom-left streak pill and camera button. Host your own image set (the Superhuman GCS bucket is theirs).
12. **Keyboard**: register shortcuts per focus region; `j/k` must support key-repeat "scanning" (hide per-row highlight during repeat, catch up on release). Mousetrap-style strings in §4.2 are the contract.
13. **Context menu**: 240px, 12px radius, 28px items with 18px key badges; drive items from the same capability checks as the shortcuts.
14. **Accessibility**: rows are plain divs in the original; the clone should at least keep the `accessibilityLabel`s listed (Attachment, Calendar invite, Done, Loading conversations, Switch folders, Compose, Split Inbox Settings, Thread actions) and `time[datetime]` on separators.

---

## 8. Open questions

Resolved in review (kept for traceability):

1. **GMTZ `beforeDate()`** (JS 377690–377720): every range starts from `todayRounded()` (today at 00:00:00.000). `1_DAY/3_DAYS/1_WEEK/2_WEEKS` use `setDate(today.getDate() − n)` (n = 1/3/7/14); `1_MONTH` uses `setMonth(today.getMonth() − 1)` — i.e. **calendar-month arithmetic with JS `Date` overflow** (Mar 31 → "Feb 31" → Mar 3), not 30 days. Default choice `1_WEEK` ("1 week (most popular)"); first-time variant defaults to `2_WEEKS` ("2 weeks (most popular)") and pre-checks "Keep starred".
2. **`ThreadListItem-adjustRight`**: confirmed 0 rules in `web_style.page.css`; it is a no-width placeholder class.
5. **`listCounts.isEstimate` / `unifiedInboxCount`**: see §4.10 — `isEstimate:true` only between a ±1 label-event adjustment and the 500ms-debounced recount; `+` is driven solely by `isComplete` (`pageToken !== "DONE"`); unified Inbox count = Important + Other (complete when INBOX is complete or both parts are).
6. **`transition: IN`**: applied only to rows that were dismissed (OUT) and re-appear in the list while still tracked (≤ ~450–1000ms), i.e. undo / failed actions — not to newly synced rows (§4.7).
8. **Say Hello constants**: `cR.UPb = "hello+joiner@superhuman.com"`, `cR.Sge = 9`, `cR.uy9 = "hasSeenSuperhumanJoinerNudge"` (§4.6).

Still open:

3. The exact per-theme values of `--origin-*` tokens used here (`select-fill-default`, `background-brand-subdued`, `actions-done/reminder/draft`, `mail-color-*-10/90`, `blue-60/20`, `neutral-60`, `radius-small`) are defined in the design-token spec; legacy literals are given as fallbacks only.
4. `Snippet.clean`/`thread.snippet()` (what text is chosen for the preview: last message body, quoted-content stripping) lives in the model layer and was not traced.
7. The Snippets/Knowledge-Base list variants (`SnippetListItem`, `KnowledgeBaseListItem`, their separators' sort state and the "ActionButton" copy) are documented structurally only; full behavior belongs to the Snippets/KB spec.
9. `ThreadStatus` tooltip for the reminders pseudo-thread (`cR.cSr`) — `getThreadStatus` special-cases it but the tooltip branch for it was not traced.
10. `ShareInboxZero-twitter` CSS has no JS consumer in this build; whether a Twitter share path still exists elsewhere (AchievementsModal) is out of scope here.

---

## Review log

Reviewer pass against build `38dcdc18d91b0a52a609` (`_extracted/pretty/web_38dcdc18d91b0a52a609.page.js`, `web_style.page.css`), 2026-11-23.

**Claims checked (66)** — all verified by `grep -n` + `sed` windows:
layout constants (module 27550) · `.ThreadListItem` padding/radius/LPV/≤1152px · `.isSelected` legacy + origin backgrounds · selected-run corner merging · `.ThreadListItem-checkmark-clickable` offsets (−52/−46px, top −10px) · `.ThreadListItem-checkmark` size/margins/opacity ladder · checkmark SVG 15×14 · `-transition-in/out` beziers & durations · `.ThreadListHighlight-component` 256ms + `margin-top:2px` (separate rule, CSS 154855) · `-bar::before` 4px/3px, #aeb1dd, 254/254/160ms · `.Focus-THREAD_LIST` opacity · selected bar #237aa9 / `--origin-blue-60/20` · `.ThreadListItem-first-row` 16px · `-from` 22.5% · `-from-label-font` · `-subject-snippet` · `-snippet` margins/colors · `-datetime` 52px/.017em/`white-space:pre` · `-attachmentIcon` / `-doneIcon` · `.ThreadStatus` dot/star offsets, sprite 1530/−1515px, 704ms steps(101), MS 285/−270 steps(18), enter/exit beziers, 725ms timeouts · `.ThreadLabel` typography/padding/radius/max-width, 1dppx `top:1px`, selected inversion, `--disabled` · `.Folder-container`/`--hidden` transition · `.Folder-name` colors · `.Folder-count` metrics + `--charSize` widths incl. triple-digit/incomplete · `.ThreadListSeparator` · `.ThreadList-header` padding · `.ThreadList` container · `.ThreadListView-compose` / `-hamburger-menu` / `.ThreadListHeader-checkmark` offsets · `.ThreadListAttachments-inner` · `.SmallAttachmentCard` box · `.ThreadListContextMenu` CSS + item order/labels/keys (two separators) · `.ShowNewMessages(-inner)` incl. legacy shadows · `.ThreadListHint(-content/-open)` · `.BulkActionsDialog-*` · `.WorkflowSplitsEmptyState-*` · `.HideSplitNudge-container/-card` · `.InboxZeroStreakAnimation` · `.ShareInboxZero-*` · `DateFormat.default` / `exactFriendlyDay` / `exactFriendlyMonth` · `_dateInfo` ordering & strings · `getThreadStatus` + tooltip strings · THREAD_LIST shortcut table (every key) · shared-region shortcuts incl. MS/AI gating · header-region shortcuts · ThreadListView-level `/`, `mod+/`, `&`, `shift+u`, go-to chords, `mod+c` · `ThreadListHint` copy · `selectionCount` derivation · `showSelectAllHint` · `isInSelectAllMode` (>50) / `hasExactSelection` · 4th-selection hint (`≥ 4`, no cutoff) · `selectAllFromHere` cutoff/exclusion logic · `commandClick`/`shiftClick`/`shiftUpDown`/`_merge` · `MouseTracker` (20ms visibility guard, ≥1px/s, 35ms/⅓ smoothing, 100/250ms timers) · react-list `pageSize:5, threshold:2000, useTranslate3d` · `visibleItems = max(ceil((innerHeight−76)/36),10)` · `ListSegmentor` · `ThreadListTransitions` 450/550ms · GMTZ range ids/names · "Select All"/"Select All From Here" tooltip · spec strings spot-checked against page.js (all present; "Tip: you can hit X…" and "Conversation is Starred and Unread" are assembled from fragments/templates).

**Corrections made (7)**:
1. §4.2 — `shift+s` and `shift+i` are Google-only like `shift+r` (spec implied only `shift+r`); `g s` Google-only; `g m`/`g shift+m` hidden on Microsoft; added go-to region list and See-Your-Week behaviour.
2. §4.2 — header `left` opens the LabelSwitcher when the current tab index is `< 1`, not "past index 1".
3. §4.8 — month-separator prefix rule made exact (`Earlier in {Month}` requires the 7-days-ago and 6-days-ago dates to share a non-current month) and the "Last 7 days" merge rule corrected (first qualifying pair starts the merge; all later day separators up to the first month separator are folded in; merged `sort` = newer separator of the pair).
4. §3.9 — `InboxZeroStreakAnimation` digit roll direction was reversed: `newStreak` (y=112) rolls **down** 360px into the clip window (y 125–485) while `oldStreak` (y=472) exits.
5. §3.9 — `ShowNewMessages` is a thread-pane component (region `THREAD_MESSAGES_NEW_MESSAGES`, `shift+n` in `ThreadPaneView`), not part of the list; added `-button` child and 14px/20px typography.
6. §3.7 — Snippet vs Knowledge-Base separator tokens were conflated: `-SectionTitle` subdued (Snippet) vs accent (KB), `-ActionButtonDisabled` accent (Snippet) vs subdued (KB), KB `width:22.5%` vs Snippet `max-width:22.5%`; added `-Metadata-Text`, `[aria-hidden]`, column header strings.
7. §4.7 — `transition: IN` is not applied to "newly inserted rows"; only to dismissed rows that re-appear while tracked.

**Gaps filled**: new §3.10 covering every `css_classes.txt` entry with a subsystem prefix that the spec did not name — `ThreadList-header-tooltip`, `ThreadStatus-exit-active`, `ThreadListItem-adjustRight`/`-empty`, `WorkflowSplitsBackfillBanner(-label/-dismiss)` (+ §4.9 state row and copy), `HideSplitNudge-header/-title/-close/-body/-footer/-cta` (+ strings), `InboxZeroStreakAnimation-inner/-svg`, `ShareInboxZero-twitter` (dead CSS) and ≤500px rule, `GetMeToZero-more-options-text/-button/-container`, `GetMeToZero-checkbox`, `GetMeToZero-alert-text`, `SmallAttachmentCard-fileType(-inner)/-name-part/-progress-bar(-inner)/-download(-icon)` with file-type colours, `BulkActionsDialog-footer/-spinner`, `ThreadListSnippetSeparator-*`/`ThreadListKnowledgeBaseSeparator-*` children, `WorkflowSplitsPreview(-window/-thread)` (flagged as onboarding mock, out of scope). §4.10 now documents `ListCounts` / `isEstimate` / `unifiedInboxCount`; §4.6 has the Say-Hello constants; §6 lists the newly found strings and unread-mode/GMTZ command titles. Key-combo index cross-check: every thread-list-relevant combo in `index/key_combos.txt` (`mod+a`, `mod+shift+a`, `mod+alt+a`, `shift+space`, `shift+g`, `alt+3`, `shift+up/down/j/k`, `shift+e/u/s/i/r/y/m`, `mod+shift+h/i`, `mod+u`, `mod+c`, `mod+up/down`, `shift+tab`) is already in §4.2; the remaining combos (`mod+j`, `mod+shift+j`, `mod+shift+u`, `shift+o/p/h`, `mod+d`, `mod+l`, `alt+up/down`, `mod+shift+0`, …) belong to compose/AI/thread-pane/calendar and were confirmed out of scope.

**Remaining open questions**: §8 items 3, 4, 7, 9, 10.
