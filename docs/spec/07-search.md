# 07 — Search (SearchBar, SearchHistory, autocomplete, local FTS, provider merge, Ask AI / Semantic Search)

Source of truth: Superhuman web build `38dcdc18d91b0a52a609` (2026-11-20). Line references are into
`_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` (JS), `web_style.page.css` (CSS),
`web_38dcdc18d91b0a52a609.sqlite_worker.js` (worker). Anything not seen in source is marked **(unconfirmed)**.

---

## 1. Purpose & scope

Search in Superhuman is a *mode* of the thread-list view (`threadListView.isSearching = true`), not a separate screen.
Entering search replaces the thread-list header with a `SearchBar` (a one-line `<textarea>` with an autocomplete
"underlay" that paints lozenges over query modifiers), shows either recent searches (`SearchHistory`) / a hint
(`AssistedSearch`) / live autocomplete suggestions (`AutoCompleteList`) under it, and streams results into the normal
thread list (`ThreadList`) with `<b>`-highlighted subject/snippet. Results come from two concurrent sources merged
into one sorted list: the local SQLite FTS index (`thread_search` fts3 / `thread_search_fts5`) and the mail provider
(Gmail `users.messages.list?q=` or Microsoft Graph search). A second surface, **Ask AI / Semantic Search**
(`SemanticSearchResult`), is reachable from the search bar (`shift+enter`, or the "Ask AI" suggestion/history item)
and replaces the result list with a streaming chat answer plus cited sources.

In scope for this document:

| Area | Covered |
|---|---|
| Entering/leaving search, `/` shortcut family, URL state | yes |
| `SearchBar` DOM, styles, keyboard, underlay/lozenge algorithm, debounce | yes |
| `SearchHistory` (recent searches, `userSettings.searchHistory`, `userdata.searchHistory` API) | yes |
| `AutoCompleteList` + `AutoCompleter` (contacts, syntax, labels, categories, Ask AI row) | yes |
| Query grammar (`SearchQuery` parser), leaf types, provider translation (Gmail / Microsoft) | yes |
| Local FTS schema, row construction, SQL generation, paging, snippets | yes |
| Result merging (`SearchPresenter`, `DiskSearchLoader`, `ProviderSearchLoader`) and highlighting | yes |
| Filter toggles while searching (`shift+u/s/i/r` → `is:` tokens), scoping to current label/split | yes |
| Right-pane "Tips" panel (`SearchShortcuts`) and empty states | yes |
| Ask AI: `SemanticSearchResult` DOM/CSS/behaviour, SSE protocol, suggestions, feedback dialog | yes |
| Thread list row rendering in general (see 05-thread-list), right-pane contact card (see 09-contacts) | no |

---

## 2. Component / DOM tree

### 2.1 Thread-list header in search mode (`ThreadListHeader`, page.js 363407-363431)

```
div                                              (replaces .ThreadList-header-wrapper while isSearching)
├── HoverTrigger(tooltip "Close" + key "esc")
│   └── div.SearchIcon  (onClick = exitSearchMode; searching=true → X icon)
│       └── div.SearchIcon-focus
│           └── div.SearchIcon-icon  > MigratedIcon(X, accessibilityLabel "Close", size small)
└── SearchBar (QN, hidden when semanticSearch.show)        props: initialValue=threadListView.initialQuery,
    │                                                        exitSearchMode, query=threadListView.query
    └── FocusRegion(mO) region=SEARCH_BAR  div.SearchBar
        ├── div.SearchBars
        │   ├── ThreadListSelectAllCheckbox .SearchBar-checkbox   (renders null unless multi-select has selection;
        │   │                                                     then div.ThreadListHeader-checkmark.SearchBar-checkbox)
        │   └── div.SearchBars-width
        │       ├── div.SearchBar-input-container          (ref: underlay container; scrollLeft mirrored from textarea)
        │       │   └── div.SearchBar-autocomplete-underlay
        │       │       ├── span.SearchBar-input[.SearchBar-autocomplete-non-current-lozenge]*   (one per chunk)
        │       │       └── span.SearchBar-input[.SearchBar-autocomplete-current-lozenge]        (current/last chunk)
        │       └── div.SearchBar-input-container.Editable
        │           └── textarea.SearchBar-input.Editable  rows=1 wrap="off" spellCheck=false
        └── one of:
            ├── AutoCompleteList (QT)  div.AutoCompleteList > div.AutoCompleteItem[.isSelected]* + div.AutoCompleteList-divider
            ├── SearchHistory (QO)     div.SearchHistory > …          (when suggestions===null AND props.query is empty)
            └── div.AutoCompleteList-empty                            (otherwise)
```

When **not** searching the same header shows `div.SearchIcon` (magnifier, tooltip "Search" + key `/`) inside
`span.ThreadList-header-actions`; clicking it calls `enterSearchMode` → `ToggleSearchAction`.

### 2.2 `AutoCompleteItem` variants (page.js 358980-359027)

```
div.AutoCompleteItem[.isSelected]                              type "ask-ai"
└── span.AutoCompleteItem-highlighted
    ├── span.AutoCompleteItem-AI  "Ask AI"   (or "Ask Superhuman Go" when flag GO_IN_MAIL)
    └── {suggestion.original}                 (the raw text the user typed)

div.AutoCompleteItem[.isSelected]                              type "contact"
├── div.AutoCompleteItem-contact-name.AutoCompleteItem-contact-inner > Suggestion(name||email)
└── div.AutoCompleteItem-contact-inner                           > Suggestion(email)

div.AutoCompleteItem[.isSelected]                              types "syntax" | "syntax-firstpart" | "label" | "category"
└── Suggestion(replacement)                                      (matched substrings wrapped in span.AutoCompleteItem-highlighted)
```

`Suggestion` = `highlightableParts(suggestion, original)` → `span[.AutoCompleteItem-highlighted]` for matching parts.

### 2.3 `SearchHistory` (page.js 359092-359191)

```
div.SearchHistory
├── div.SearchHistory-item.SearchHistory-item-ai[.isSelected]          (only when Ask AI available)
│   ├── span.AutoCompleteItem-AI "Ask AI"
│   └── "Skip the search. Just ask AI."
├── div.SearchHistory-contact.SearchHistory-item[.isSelected]*         (type "contact" entries)
│   ├── div.SearchHistory-contact-name   {contact.name || value}
│   └── div.SearchHistory-contact-email  {value}
├── div.SearchHistory-divider                                           (only if both contacts and queries exist)
└── div.SearchHistory-item[.isSelected]*  {value}                        (type "query" entries)
```

### 2.4 Thread-list body while searching (`ThreadListView.render`, page.js 363888-363899)

| Condition | Rendered |
|---|---|
| `semanticSearch.show` | `SemanticSearchResult` (YZ) |
| `threadListView.query` non-empty | `ThreadList` (QC) — normal rows, but each row receives `searchSubject` / `searchSnippet` |
| query empty AND `userSettings.searchHistory` empty | `div.AssistedSearch > p` ("Search even faster with …") |
| query empty AND history exists | nothing (the `SearchHistory` list under the bar is the content) |

### 2.5 Right pane while searching (page.js 427344)

`emS` = Tips panel, shown when `isSearching && !rightPane.forThread && !activityFeed` and no contact card is open:

```
div.MultiSelectShortcuts
├── div.SearchShortcuts-header "Tips"
└── SimpleBar.SearchShortcuts-shortcuts[.isScrolled]
    └── div.SearchShortcuts-shortcut*  > div.SearchShortcuts-prompt {token} + div.SearchShortcuts-description {meaning}
```

`.MultiSelectShortcuts` is only the shared right-pane panel wrapper (`padding: 32px 2rem`, css 212779); its `-header/-table/-subheader/-shortcut-name` children belong to the multi-select panel (see 05-thread-list), not to search.

Highlighting a contact suggestion / history item instead opens the contact card in the right pane (`ShowContactAction`).

### 2.6 `SemanticSearchResult` (page.js 354395-354860)

```
FocusRegion(mO) region=SEMANTIC_SEARCH_RESULT  div.SemanticSearch-result
├── div.SemanticSearch-result-content (ref scroll window)
│   ├── per context entry (question/answer), per message index i, id="{entry.id}-{i}":
│   │   ├── div.SemanticSearch-result-question#id        {content}
│   │   ├── div.SemanticSearch-result-answer#id[.active][.streaming][.stopped]
│   │   │   ├── div.SemanticSearch-result-answer-content[.active]
│   │   │   │   ├── div[innerHTML = renderedContent || "Thinking…"]
│   │   │   │   └── div.SemanticSearch-result-answer-actions-wrapper > div.SemanticSearch-result-answer-actions
│   │   │   │       ├── HoverTrigger(Tooltip bottom "Copy") > button.SemanticSearch-result-answer-copy-button > div.icon-copy > icon 12×12
│   │   │   │       └── Feedback.SemanticSearch-answer-feedback (thumbs; tooltip "Share feedback on Ask AI")
│   │   │   └── div.SemanticSearch-answer-sources[.expanded][.hide]
│   │   │       ├── div.SemanticSearch-answer-sources-actions > div.SemanticSearch-answer-sources-actions-wrapper
│   │   │       │   └── button.SemanticSearch-answer-sources-expand-button "SOURCES" + div.icon-arrow (chevron up/down)
│   │   │       └── div.SemanticSearch-answer-sources-container > div.SemanticSearch-answer-sources-container-content
│   │   │           └── button.SemanticSearch-answer-sources-row[.calendar|.knowledgeBase|.web][.highlighted]*
│   │   │               ├── div.source-prefix > span.SemanticSearch-sources-row-citation.bubble {n} + div.icon.{email|calendar|web|knowledgeBase}
│   │   │               └── span.name / span.subject / span.date / span.time / span.day / span.title / span.content / span.knowledge-base.name
│   │   ├── div.SemanticSearch-result-answer (draft card, when message.draftEmail)  > …-answer-content > Fw (draft card)
│   │   └── div.SemanticSearch-result-answer (calendar card, when message.calendarEvent) > div.SemanticSearchCreateEvent > div.SemanticSearchCreateEvent-eventContainer
│   ├── div.SemanticSearch-result-suggestion-container > button.SemanticSearch-result-suggestion* (max 3)
│   └── div.scroll-anchor
└── div.SemanticSearch-result-footer
    ├── input.SemanticSearch-result-input type=text placeholder="Ask a question" tabIndex=1
    ├── HoverTrigger(Tooltip top: key_code "Ask" + Key "Enter") > button.AI-send-button.Up-arrow-icon (tabIndex 2)
    └── AIStopButton.AI-stop-button (visible while loading/streaming)
```

---

## 3. Visual spec

Font stacks (shared): legacy `"Superhuman Adelle", color-emoji-override, sans-serif, "Apple Color Emoji", emoji-flag-fallbacks, "Segoe UI Emoji", "Noto Color Emoji"`; under `.Theme-light` / `.Theme-dark` (not `.Theme-legacy-origin`) the stack is prefixed with `SuperMailSans`. All text uses `-webkit-font-smoothing: antialiased`. At `@media (max-resolution: 1dppx)` every text size gets `+1px` and letter-spacing `.005em` (12px text) or `0` (14/16px text).

Theme columns below: **Light** = `.Theme-snow.Theme-light`, **Dark** = `.Theme-carbon.Theme-dark`. Where only a legacy literal exists it is given in parentheses.

### 3.1 SearchBar container (css 156488-156548)

| Selector | Property | Value |
|---|---|---|
| `.SearchBar` | flex / padding-top | `0 0 auto` / `28px` |
| `.SearchBars` | position / margin-right | `relative` / `calc(48px + 2.875rem)` |
| `.SearchBars::before` | focus bar | `content:""; display:block; position:absolute; top:0; left:0; height:100%; width:3px; border-radius:1px; background:none` |
| `.Focus-SEARCH_BAR .SearchBars::before` | background | Light & Dark: `var(--origin-color-border-base-active)` (legacy `#aeb1dd`) |
| `.SearchBars-width` | margin-left | `calc(3.5rem - 2px)`; `.Left-Pane-visible` or `max-width:1152px`: `calc(44px - 2px)` |
| `.SearchBars-width` | height / position / overflow | `28px` / `relative` / `hidden` |
| `.SearchBar-input-container` | layout | `height:28px; position:absolute; width:100%; overflow:hidden; padding-left:2px` |
| `.ThreadListHeader-checkmark.SearchBar-checkbox` | multi-select checkbox placement in the bar (css 159512) | `top:18px; left: calc(2.5rem - 15px)`; stroke `var(--origin-color-icon-base-default)` (legacy `rgba(0,0,0,.3)` / carbon `hsla(0,0%,100%,.3)`) |

### 3.2 SearchBar text (css 156550-156622)

| Selector | Property | Light | Dark |
|---|---|---|---|
| `.SearchBar-input` (underlay spans) | opacity | `.6` | `1` (`.Theme-carbon`) |
| `.SearchBar-input` | reset | `background: rgba(0,0,0,0); border:0; width:100%; resize:none; overflow:hidden` | same |
| `.SearchBar-input` | type | `font-size:16px; font-weight:normal; line-height:24px; position:relative; top:2px; white-space:pre; font-variant-ligatures:none` | same |
| `.SearchBar-input` | color | `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.7)`) | `var(--origin-color-text-base-accent)` (legacy `hsla(0,0%,100%,.7)`) |
| `.SearchBar-input.Editable` (textarea) | opacity / color | `1` / `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.7)`) | `1` / `var(--origin-color-text-base-default)` (legacy `#fff`) |
| `.SearchBar-autocomplete-underlay` | layout | `flex-grow:1; display:-webkit-inline-box; white-space:pre` | same |

The textarea is transparent; the underlay behind it shows the placeholder word **"Search"** (when `underlay` is null), the accepted/ghost completion text, and the lozenge backgrounds. Because the textarea text is drawn on top at opacity 1 and the underlay at .6, the "ghost" tail of a suggestion appears dimmer.

### 3.3 Lozenges (css 156630-156680)

| Selector | Property | Light | Dark |
|---|---|---|---|
| `.SearchBar-autocomplete-current-lozenge` | background | `var(--origin-color-background-base-subdued)` (legacy `rgba(249,150,255,.2)`) | same var (legacy `#f996ff`) |
| | border-radius / box-shadow | `1px` / `0 0 0 2px var(--origin-color-border-base-active)` (legacy `0 0 0 2px rgba(249,150,255,.2)`) | same |
| `.SearchBar-autocomplete-non-current-lozenge` | background | `var(--origin-color-background-base-subdued)` (legacy `rgba(84,172,220,.2)`) | same var (legacy `#54acdc`) |
| | border-radius / box-shadow | `1px` / `0 0 0 2px var(--origin-color-border-base-subdued)` (legacy `0 0 0 2px rgba(84,172,220,.2)`) | same |

### 3.4 SearchIcon (css 156764-156905)

| Selector | Property | Value |
|---|---|---|
| `.SearchIcon` | hit area / placement | `padding:8px; margin:-8px; cursor:pointer; float:right; position:relative; top:34px; right:calc(2rem - 6px)` (legacy themes: `padding:10px; margin:-10px; top:35px; right:calc(2rem - 5px); padding-left:6px`) |
| `.SearchIcon:hover, :focus-visible` | icon color | `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` |
| `.isInboxZero .SearchIcon:hover/:focus` | icon color | `--origin-color-icon-base-default: var(--origin-neutral-20)` |
| `.SearchIcon:focus .SearchIcon-focus` | focus underline | `box-shadow: 0 2px var(--origin-color-border-base-active); width:16px; padding-bottom:2px; margin-bottom:-2px` (legacy `0 2px #aeb1dd`, width 14px, pb 5px) |
| `.SearchIcon-icon` (legacy only) | size / opacity | `14px×14px; opacity:.3; transition: opacity 150ms ease`; hover `.5`; inbox-zero `.8`, hover `1` |
| `.SearchIcon-icon .origin-icon path` (and `[fill*=red]`) | fill | Light/Dark `var(--origin-color-icon-base-default)` (legacy `#000` / carbon `#fff`); `.isInboxZero` → `var(--origin-color-icon-light-default)` (legacy `#fff` in both themes) |
| `@media print .SearchIcon` | | `display:none !important` |

Icon: magnifier (`DEPRECATED_headerSearch(14)` legacy, origin `T3.v`, size "small", label "Search"); in search mode an X (`Or.X`, label "Close").

### 3.5 Autocomplete list & items (css 156103-156270)

| Selector | Property | Light | Dark |
|---|---|---|---|
| `.AutoCompleteList` | padding | `calc(20px + 1px) 0 2px` | |
| `.AutoCompleteList-empty` | padding | `16px 0 4px` | |
| `.AutoCompleteList-divider` | | `margin:6.5px 0 1.5px; border:0; border-bottom:1px solid #ededed` | `border-bottom:1px solid #5f6165` |
| `.AutoCompleteItem` | box | `display:flex; height:36px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding:calc(8px + 3px) 2rem 0 3.5rem; font-kerning:none` (`.Left-Pane-visible`: `padding-left:44px; padding-right:calc(2rem - 10px)`; `≤1152px`: `44px / 2rem`) | |
| `.AutoCompleteItem` | type / color | `12px bold / 16px; position:relative; top:1px; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.4)`) | var (legacy `hsla(0,0%,100%,.4)`) |
| `.AutoCompleteItem.isSelected` | background | `var(--origin-color-fill-active-default)` (legacy `hsl(220,45%,97%)`) | var (legacy `#464b53`) |
| `.AutoCompleteItem-highlighted` | color | `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.75)`) | var (legacy `hsla(0,0%,100%,.75)`) |
| `.AutoCompleteItem-contact-name` | | `width:22.5%; flex-shrink:0; padding-right:1rem` | |
| `.AutoCompleteItem-contact-inner` | | `text-overflow:ellipsis; overflow:hidden` | |
| `.AutoCompleteItem-AI` | gradient text | `background: linear-gradient(96.61deg, #d8abed, #e8b2b6); -webkit-background-clip:text; -webkit-text-fill-color: rgba(0,0,0,0); margin-right:8px` | same |

### 3.6 SearchHistory (css 156313-156450)

| Selector | Property | Light | Dark |
|---|---|---|---|
| `.SearchHistory` | padding-top | `calc(20px + 1px)` | |
| `.SearchHistory-item` | box | identical to `.AutoCompleteItem` box (36px, padding `calc(8px+3px) 2rem 0 3.5rem`, same responsive variants) | |
| `.SearchHistory-item` | type / color | `12px bold / 16px; top:1px; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.85)`) | var (legacy `hsla(0,0%,100%,.85)`) |
| `.SearchHistory-item.isSelected` | background | `var(--origin-color-fill-active-default)` (legacy `hsl(220,45%,97%)`) | var (legacy `#464b53`) |
| `.SearchHistory-item-ai` | color | `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.45)`) | same var (the legacy carbon literal is also `rgba(0,0,0,.45)` — source bug, near-invisible on dark legacy) |
| `.SearchHistory-contact` | | `display:flex` | |
| `.SearchHistory-contact-name` | | `width:22.5%; flex-shrink:0; padding-right:1rem; nowrap; overflow:hidden; text-overflow:ellipsis` | |
| `.SearchHistory-contact-email` | | `overflow:hidden; text-overflow:ellipsis; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.4)`) | var (legacy `hsla(0,0%,100%,.4)`) |
| `.SearchHistory-divider` | | `margin:6.5px 0 4.5px; border:0; border-bottom:1px solid #ededed` | `#5f6165` |

### 3.7 AssistedSearch (css 148739-148810)

| Selector | Value |
|---|---|
| `.AssistedSearch` | `width:100%; height:100%; padding:8px 2rem 0 3.5rem; overflow-x:hidden` (`.Left-Pane-visible`: `44px / calc(2rem - 10px)`; `≤1152px`: `44px / 2rem`) |
| `.AssistedSearch p` | `margin:0 0 8px; 12px normal / 20px; position:relative; top:3px; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.7)` / carbon `hsla(0,0%,100%,.7)`) |
| `.AssistedSearch .emphasis` | `font-weight:bold` |

### 3.8 Tips panel (`SearchShortcuts-*`, css 215296-215470)

| Selector | Light | Dark |
|---|---|---|
| `.SearchShortcuts-header` | `padding-bottom:24px; 16px normal / 24px; top:0; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.8)`) | var (legacy `hsla(0,0%,100%,.85)`) |
| `.SearchShortcuts-shortcuts` | `container-type:inline-size; flex:2; overflow:auto; height:calc(100% - 16px); padding-top:8px; color: var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.7)`) | var (legacy `hsla(0,0%,100%,.65)`) |
| `.SearchShortcuts-shortcuts .isScrolled` | `box-shadow: 0 1px 0 0 rgba(0,0,0,.04) inset; padding-top:1px; margin-top:0` | `0 1px 0 0 hsla(0,0%,100%,.1) inset` |
| `.SearchShortcuts-shortcut` | `white-space:nowrap; margin-top:16px` (`:first-child` 0); `@container (width < 280px)` → `display:flex; flex-direction:column` | |
| `.SearchShortcuts-prompt` | `display:inline-block; min-width:9.5rem; 12px bold / 16px; top:1px; overflow:hidden; nowrap; ellipsis` | |
| `.SearchShortcuts-description` | `display:inline-block; 12px normal / 16px; top:1px; overflow:hidden; nowrap; ellipsis`; `.leftPadding` → `margin-left:4px` | |
| `.SearchShortcuts-description-wrapper` | `display:block; margin-bottom:12px`; `.KeyCode-keys { height:16px }` (css 215458) — CSS only, no JS usage in this build (slot for key-combo tips) | |
| `.MultiSelectShortcuts` (wrapper) | `padding: 32px 2rem` (css 212779) | |

### 3.9 Result highlighting (`.Snippet-highlight`, css 107985-108030)

| Selector | Light | Dark |
|---|---|---|
| `.Snippet-highlight` | `color: var(--origin-color-text-base-default); background: var(--origin-color-highlight-pro-default)` (legacy `rgba(0,0,0,.85)` on `hsl(47,100%,93%)`) | same vars (legacy `hsla(0,0%,100%,.8)` on `hsl(47,30%,30%)`) |
| `.isSelected .Snippet-highlight` | background `var(--origin-color-highlight-pro-default)` (same token as the unselected row; legacy `#80c9e8`) | same var (legacy carbon `#80c9e8`) |
| `.Snippet-ellipsis` | `color: inherit` (css 107981). Rendered as `span.Snippet-ellipsis "…"` by `Snippet` (318317) when the cleaned text is width-truncated, or when `Snippet.clean` empties a non-empty text, and by `ThreadListItem` (356476) after a truncated snippet | |

Rows themselves: `.ThreadListItem-subject-snippet` (12px/16px, `height:20px; padding-top:4px; top:-3px; overflow:clip; overflow-clip-margin:4px; display:flex`), `.ThreadListItem-subject` color `var(--origin-color-text-base-default)`, `.ThreadListItem-snippet { margin-left:1rem }` (`.Left-Pane-visible`: `calc((2rem - 10px)*.5)`).

### 3.10 Filter tabs shown in non-search header (`ThreadList-tab`, css 158644-158865)

| Selector | Light | Dark |
|---|---|---|
| `.ThreadList-tab` | `display:inline-block; height:22px; margin:1px 1.5rem 0 0; border-radius:6px; border:1px solid #dee1e6; padding:0 8px; cursor:pointer; color: var(--origin-color-link-text-primary)` (legacy `#72c0ea`); `+ .ThreadList-tab { margin-left:5px }` | border `1px solid hsla(0,0%,100%,.3)` |
| `.ThreadList-tab:hover` | border-color `var(--origin-color-actions-unread)` (legacy `#72c0ea`) | same |
| `.ThreadList-tab:focus` | border-color `var(--origin-color-border-base-active)`; color `var(--origin-color-actions-unread)` (legacy `#aeb1dd`) | same |
| `.ThreadList-tab-filter` | `display:inline-block; 12px bold / 24px; top:-2px` | |
| `.ThreadList-tab-close` | `padding:8px; margin:-8px; margin-left:0; display:inline-block; top:-2px` (legacy opacity `.4` → hover `.8`, 150ms) | |
| `.ThreadList-tab-close-icon` | `8px×8px`; fill `var(--origin-color-icon-base-default)`, hover `var(--origin-color-text-base-default)`; `.isInboxZero` → `var(--origin-color-icon-light-subdued)` | |
| `.ThreadList-header-filters` | `height:24px; overflow:hidden` | |

(`FilterChip` / `FilterChip-clear` at css 83136 is a generic chip used by other screens: `.is-clickable { cursor:pointer; border-radius:4px; transition: background 150ms ease }`, hover `var(--origin-color-fill-active-default)`, `.is-active { background:#f2f4fa }`, focus ring `outline: var(--origin-color-border-base-active) solid 2px; outline-offset:2px; border-radius:3px`.) Search has **no date-picker widget**; dates are typed (`before:`/`after:`).

### 3.11 SemanticSearchResult (css 149248-150260, 148880-148960)

| Selector | Light | Dark |
|---|---|---|
| `.SemanticSearch-result` | `display:flex; flex-direction:column; overflow-x:hidden; padding:15px 0 40px; margin-top:1px; height:calc(100vh - 16px)` | |
| `.SemanticSearch-result-content` | `flex:1; 14px normal / 16px; top:1px; overflow-y:auto; scroll-behavior:smooth; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)`); children `overflow-anchor:none`; `.scroll-anchor { overflow-anchor:auto; height:1px }` | var (legacy `hsla(0,0%,100%,.9)`) |
| `.SemanticSearch-result-question` | `16px normal / 20px; top:2px; margin-bottom:30px; padding:0 3.5rem; user-select:text; cursor:auto; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.7)`) | var |
| `.SemanticSearch-result-answer` | `margin-bottom:32px; user-select:text; cursor:auto` | |
| `.SemanticSearch-result-answer-content` | `position:relative; padding:0 20px; margin:0 3.5rem; max-width:680px; 14px normal / 24px; top:2px` | |
| `.SemanticSearch-result-answer-content::before` | left rail `width:2px; height:100%; top:0; left:0; z-index:1; background: var(--origin-color-background-base-accent)` (legacy `rgba(0,0,0,.12)`) | var (legacy `hsla(0,0%,100%,.12)`) |
| `.SemanticSearch-result-answer.active …-content::before` | `background: linear-gradient(96.61deg, #1cafff -30.55%, #e1a3f0 70.53%, rgba(255,178,122,.9) 126.37%)` | same |
| `…-answer-content > div a` | `color: var(--origin-color-link-text-primary)` (legacy `#54acdc`) | same |
| `…-answer-content > div p/ol/ul/h1/h2/h3` | `margin-bottom:12px`; `ol/ul { padding-left:40px }`; `li p { margin-bottom:0 }`; `h1/h2/h3 { 14px 600 / 24px }`; `*:last-child { margin-bottom:0 }` | |
| `.AIAgent-error-message em` | `font-style:italic; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.5)`) | var |
| `.SemanticSearch-result-answer-actions-wrapper` | `margin-top:12px; height:20px` | |
| `.SemanticSearch-result-answer-actions` | `display:grid; grid-template-columns:auto auto; justify-content:flex-start; gap:8px; align-items:center; transition: grid-template-rows 50ms ease-out, opacity 300ms 50ms` | |
| `.SemanticSearch-result-answer-copy-button` | icon fill `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.35)`), hover `var(--origin-color-text-base-subdued)`; `.icon-copy svg { height:12px }` | |
| `.SemanticSearch-answer-feedback` | `transform: translateY(-2.5px); gap:8px; .Feedback-icon { 12px×12px }` | |
| `.SemanticSearch-answer-sources` | `display:flex; flex-direction:column; position:relative; margin-top:14px; user-select:auto; opacity:1`; `.hide { position:absolute; user-select:none; opacity:0 }` | |
| `.SemanticSearch-answer-sources-actions` | `display:grid; grid-template-rows:1fr; opacity:1; padding:0 3.5rem; transition: grid-template-rows 50ms ease-out, opacity 300ms 50ms`; `.hide` → `0fr; margin:0; opacity:0` | |
| `.SemanticSearch-answer-sources-expand-button` | `display:flex; align-items:center; gap:8px; 14px normal / 20px; top:3px; user-select:none; color: var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.35)`), hover `var(--origin-color-text-base-subdued)`; `.icon-arrow { display:flex; top:-1px }` stroke same colors | |
| `.SemanticSearch-answer-sources-container` | `display:grid; grid-template-rows:0fr; transition: grid-template-rows 200ms ease-out; margin-top:4px; user-select:none`; `.expanded` → `1fr`; content `overflow:hidden` | |
| `.SemanticSearch-answer-sources-header` | `padding:0 2rem 0 3.5rem; 12px 600 / 16px; margin:12px 0 4px; color: var(--origin-color-text-base-accent)` | |
| `.SemanticSearch-answer-sources-row` | `display:flex; align-items:center; gap:16px; padding:0 2rem 0 3.5rem; width:100%; height:36px; cursor:pointer; text-align:left; color: var(--origin-color-text-base-default)`; `> span { 12px normal / 16px; top:1px }` | |
| `…-row:hover, .highlighted, .active` | `background: var(--origin-color-background-base-accent)` (legacy `#f2f4fa`) | var (legacy `#464b53`) |
| `.SemanticSearch-sources-row-citation` | `color: var(--origin-color-text-base-subdued); background: var(--origin-color-background-base-subdued); margin-right:8px; flex-shrink:0` (legacy `rgba(0,0,0,.55)` on `#f6f6f6`); row hover → color `text-base-default`, bg `#e2e6f4` (carbon `rgba(226,230,244,.2)`) | legacy `#363a40` |
| `.SemanticSearch-sources-row-citation.bubble` | `font-size:9px; width:14px; height:14px; display:inline-flex; border-radius:50%; align-items:center; justify-content:center; padding-top:1px; user-select:none` | |
| `.SemanticSearch-answer-sources-row .icon` | `16px×16px flex center; svg 100%`; fill/stroke `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.35)`) | |
| `.SemanticSearch-result-suggestion-container` | `display:flex; flex-direction:column; gap:12px; flex-wrap:wrap; margin:-9px 3.5rem 96px` | |
| `.SemanticSearch-result-suggestion` | `12px normal / 16px; border-radius:3px; padding:8px 10px 6px; text-align:left; width:fit-content; opacity:0; animation: fadeIn 400ms ease-out forwards` (`:nth-child(2)` delay 75ms, `(3)` 150ms); `border:1px solid var(--origin-color-border-base-subdued)` (legacy `rgba(0,0,0,.13)`); color `var(--origin-color-text-base-subdued)`; hover bg `var(--origin-color-background-base-accent)` + border `var(--origin-color-border-base-active)` (legacy `#f2f4fa`) | border legacy `#414347`, hover `#464b53` |
| `.SemanticSearch-result-footer` | `position:relative; height:40px; display:flex; align-items:flex-start; padding:8px 40px 8px 20px; border:1px solid var(--origin-color-border-base-subdued); border-radius:4px; margin:12px 3.5rem 0` (legacy border `#ccc`) | legacy border `#45494e`, `background:#2d2f34` |
| `.SemanticSearch-result-footer:has(.SemanticSearch-result-input:focus)::before` | `content:""; position:absolute; top:0; left:0; width:3px; height:100%; background: var(--origin-color-border-base-active); border-radius:4px 0 0 4px` (legacy `#aeb1dd`) | |
| `.SemanticSearch-result-input` | `flex:1; border:0; background:none; 14px normal / 24px; top:1px` | legacy color `hsla(0,0%,100%,.9)` |
| focus rings (`…-sources-row`, `…-expand-button`, `…-suggestion` `:focus-visible`) | `border-radius:3px; outline: var(--origin-color-border-base-active) solid 2px !important; outline-offset:2px; text-decoration:none` (legacy `#aeb1dd`, offset `-1px`) | |
| `.SemanticSearchCreateEvent` | `display:flex; flex-direction:column; position:relative; user-select:auto; margin:0 3.5rem; width:473px`; `::before` 2px rail `background: var(--origin-color-background-base-accent)` at `top:2px` | |
| `.SemanticSearchCreateEvent-eventContainer` | `display:inline-block; max-width:100%; margin:12px 0 0 20px; padding:24px 24px 16px 32px; border:1px solid var(--origin-color-border-base-subdued); border-radius:4px`; `h1 { 16px 400 / 20px; top:2px; margin-bottom:20px }`; `.EventDetails-row-value { max-width: calc(100% - 40px) }` | |
| `.AI-stop-button` (css 40802) | `position:absolute; align-self:center; right:16px; height:16px; border-radius:50%; transition: box-shadow 150ms ease`; hover/focus `box-shadow: 0 2px 4px rgba(174,177,221,.5)` (carbon `.3`); disabled `opacity:.5; cursor:not-allowed`; legacy svg fills `[fill*=red] #aeb1dd` (carbon `#a0a4d9`), `[fill*=blue] #f4f4f4` (carbon `#27292d`), disabled `#d2d2e2`/`#f4f4f4` | |
| `.AI-stop-button-circle` (css 40791) | `display:flex; align-items:center; justify-content:center; width:16px; height:16px; border-radius:50%; background: var(--origin-color-background-brand-default); color: var(--origin-color-background-base-default)` (token-theme stop glyph) | |
| `.AI-send-button` (`button.AI-send-button.Up-arrow-icon`, css 41103-41435) | `position:absolute; align-self:flex-end; right:16px; top:12px; height:16px; border-radius:50%; transition: box-shadow 150ms ease`; `[fill*=red]`/`[stroke*=red]` `var(--origin-color-background-brand-default)` (legacy `#aeb1dd`, carbon `#a0a4d9`, carbon hover `#989cd3`); `[fill*=blue]` `#fff` (carbon `#2d2f34`); enabled hover/focus `box-shadow: 0 2px 4px rgba(174,177,221,.5)` (carbon `.3`); `:disabled { cursor:default }`; `.SendArrowCircle { 16px×16px flex center; border-radius:50%; background: var(--origin-color-button-primary-fill-default); color: var(--origin-color-background-base-default) }`, hover `…-fill-hover`, disabled `opacity:.4`; `.inSidebar.atInboxZero .SendArrowCircle { background: var(--origin-purple-30); color: var(--origin-neutral-90) }` hover `var(--origin-purple-20)` | |
| `.LayerTarget-semantic-search-input .ContactSelector-tooltip:not(.isAlignedToContainerLeft)` | `transform: translateX(-4px)`; `.AutocorrectSelector-tooltip { z-index:3001 }` | |

---

## 4. Behaviour & interactions

### 4.1 Entering search

| Trigger | Where | Effect |
|---|---|---|
| `/`, `mod+/`, `&` | regions THREAD_LIST_HEADER, THREAD_LIST, AI_HOMEPAGE, LABEL_SWITCHER, ACTION_PANE, THREAD_MESSAGES_HEADER, THREAD_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, READ_ONLY_SNIPPET, AUTO_RESPONSES (page.js 363761); **not registered** when current matcher `isKnowledgeBase()` | `_toggleSearch`: close label switcher + settings menu; if already searching → `searchBar.select()` (select all text); else `_enterSearchMode` → `ToggleSearchAction()` |
| Click magnifier in header | tooltip "Search" + `/` | `ToggleSearchAction()` |
| Compose "Pop Out Draft & Search" (`_onPopAndSearch`, 280905) | compose footer / command | saves draft, `PopOutDraft(..., {finalFocus: SEARCH_BAR})`, `ToggleSearchAction({emptyQuery:true})` |
| URL `/search/<query>` or `/search/ask/<sessionId>` (`_respondToSearchQuery`, 434340) | deep link / back-forward | `ToggleSearchAction({initialQuery, autoRun:true, fromUrl:true, preserveFocus: !!(threadId||selected)})`; for `ask/` sets `semanticSearch.show=true`, clears query, focuses SEMANTIC_SEARCH_RESULT |
| Filter shortcut while already in search (`shift+u` etc.) | see 4.8 | `ToggleSearchAction({initialQuery, autoRun:true, preserveFocus:true})` |
| Command palette "Search" filter command (349951) | ⌘K | `ToggleSearchAction()` |

`ToggleSearchAction.run` (280295-280339):
1. `backend.semanticSearchUserWarmUp(account)` (fire-and-forget GET, only if `canUseAIAgent() && feature "ai.ask_ai"`).
2. Clear sticky thread ids on current list presenter.
3. Initial query = `options.initialQuery` if given; else from current label: `SH_IMPORTANT`/`SH_OTHER`/`INBOX` → `""`; `SH_ARCHIVED` → `"-in:inbox"`; `STARRED` → `"is:starred"`; any other label → `in:<slug>`. If the matcher is a Split Inbox, the split's definition query is converted via `toSearchBarQuery(provider)` (Microsoft: `is:starred` → `isflagged:true`; Microsoft also strips `autolabel:` tokens first) and `options.initialQuery` is appended with a space.
4. `emptyQuery` → `""`. Ensure one trailing space. Append current filter suffix (`"is:starred "`, `"is:unread "`, `"is:important "` for filters STARRED/UNREAD/SH_IMPORTANT).
5. Unless `preserveContact`: `ShowContactAction(null)` (close contact card). Unless `fromUrl`: `createNewBackStack()`.
6. `viewState.enterSearch(initial)` → `tree.merge("threadListView", {isSearching:true, selectedSearchQuery:""})`, `setMatcher({initialQuery, query:""})`, clear selection, update list, URL `threadId:null`.
7. `autoRun` → `StartSearchAction(initial, {focusThreadList:true})`.
8. Unless `preserveFocus` → `setFocusRegion(SEARCH_BAR)`. Microsoft: `sync.pauseSyncing` while searching.

The `SearchBar` mounts with `initialValue = threadListView.initialQuery` and sets both `value` and `underlay` to it (`_setInitialValue`), so the bar opens pre-filled with e.g. `in:sent ` and the caret at the end.

### 4.2 Leaving search

| Trigger | Effect |
|---|---|
| `esc` in the search bar with no suggestion list open | `exitSearchMode` → profiler `ui.exit_search {source:"close"}` + `NavigateBackAction({backStack:true})` (returns to the previous matcher/label) |
| `esc` in the search bar while suggestions are shown | only dismisses suggestions: `suggestions=null`, `underlay=value` |
| Click X icon (tooltip "Close" / `esc`) | `exitSearchMode` |
| `esc` / back in the thread list while searching (`_backHandler`, 358117) | returns focus to SEARCH_BAR (does not exit) |
| `g i`, `g o` etc. | `ShowThreadListView(label, {exitSearch:true})` → `setThreadListView` restores `_lastLabel` matcher |
| Semantic search `esc` | `CloseSemanticSearchResult` (see 4.11) |
| Any keyboard navigation back into the list (`FocusFirstThread`) | focus THREAD_LIST, bar stays |

`StopSearchAction` (359243) = `resetQuery()` when a query is set: `setMatcher({query:""})`, clear selection, update list (shows history/hint again).

### 4.3 SearchBar state machine

State: `{ value, underlay, lozengeStartPoint, suggestions (null | []), usedAutocomplete, query: SearchQuery, askAI }`.

| Event | Handling (page.js 359251-359560) |
|---|---|
| focus | `longTask.startMeasuringTyping("ui.type_search")`; remember `viewState.getThreadId()` as `_lastFocusedThreadId`; `setThreadId(null)` (deselects list row) |
| blur | stop typing measurement |
| change | newlines → space; `askAI=false`; clear highlight in suggestion list / history; empty string → `ShowContactAction(null)`; `setValue(v, cb)` then `_updateAutocomplete(query)`; keep ghost tail: if previous underlay starts with new value (case-insensitive) keep it, else `underlay = value + (oldUnderlay.substring(value.length) if old existed)` |
| `setValue` | normalises curly quotes (`‘’‚` → `'`, `“”„` → `"`); builds `new SearchQuery({query, di})`; if trimmed value is empty **or ends in a bare modifier** (`QR = /<modifiers>:\s*$/`) → cancel pending debounce + `StopSearchAction` |
| `Escape` | see 4.2 |
| `ArrowRight` at end of text | `_selectSuggestion()` (accept current suggestion) |
| `Tab` | `_selectSuggestion()`; always `preventDefault` |
| `Enter` | `preventDefault`; `shift+Enter` and `canUseAISemanticSearch()` → `_openSemanticSearchOrAiSidebar()`; else if `askAI && value.trim()===""` → `ConfirmAIEnabled("ai/askAIEnabled")` dialog; else `onEnter()` |
| `Up` / `Down` | move highlight in AutoCompleteList, else SearchHistory; `Down` with neither → `FocusFirstThread` (moves focus into results) |
| any other key | `usedAutocomplete=false` |
| paste (`onPaste`, 359348) | reads `clipboardData.getData(cR.nZv)` where `cR.nZv = "application/x-superhuman-search-query"` (page.js 127703) — a **private clipboard flavour**, not `text/plain`. Absent → return (ordinary native paste). Present (written by the `CopyThreadSubject` command, 343947, and the hover-copy on `.ThreadPane-subject`, 325262, which put `subject:"<subject>"` under that type next to the plain subject) → if the text before the caret already matches `/subject:\s*"?$/i` → native paste of the plain subject; else `preventDefault`, splice the `subject:"…"` form in at the selection, `setValue` + `_updateAutocomplete` |
| scroll | `underlayContainer.scrollLeft = textarea.scrollLeft` |
| `select()` (FocusRegion setFocus) | `textarea.select()` |

`onEnter`: take highlighted suggestion (ignore an "ask-ai" row that was only mouse-hovered when text exists) → `_onAdded(suggestion, {focusThreadList:true})`.

`_selectSuggestion`: if a list exists: `usedAutocomplete=true`; take highlighted or first suggestion; if that is "ask-ai" fall back to the second; `_onAdded(s)` (no focus change). If no list: `_onAdded(null, {focusThreadList:true})`.

`_onAdded(s, {focusThreadList})`:
- `s.type==="ask-ai"` → `_openSemanticSearchOrAiSidebar()`.
- new value = `s ? ensureTrailingSpace(compositeValue(s)) : value`; if it contains no `"`/`'`, every `\B!\w+` token is wrapped in quotes (`!urgent` → `"!urgent"`).
- `suggestions = value ? [] : null`, `underlay = newValue`.
- `s.type==="syntax-firstpart"` (e.g. `fr` → `from:`) → `setValue` + re-run autocomplete (no search). Otherwise `_setValueAndSearch(newValue, {focusThreadList})`.

`_compositeValue(s)` = `value.slice(0, s.autocompleteStartPoint).replace(/:\s*$/, ":") + (contact ? contact.email : replacement.trimLeft().replace(/\s*:/, ":"))`. `autocompleteStartPoint` = last index of `s.original` (or its modifier-prefixed form, or `in:` + value when `original` only matched because of implied `in:`).

`_setValueAndSearch(v, {focusThreadList})`: if `focusThreadList && usedAutocomplete && parseContact(v).hasValidEmail()` → `UpdateSearchHistoryAction(v)`; `lozengeStartPoint = v.trim().length`; `setValue(v)` then `_startBackendSearch(query, {focusThreadList})`.

`_startBackendSearch`: cancel debounce; unless `query.isEmpty()` (empty or punctuation-only: `/^[-!$%^&*()_+|~=\`{}[\]:";'<>?,./\s\\@#]+$/`) → `StartSearchAction(query.raw, {focusThreadList, lastFocusedThreadId})`.

**Instant search**: `_enqueueInstantSearch(v)` — trailing debounce **300 ms** ("search" key) when `v.trim()` is non-empty and does not end in a bare modifier; fires `_startBackendSearch` without focusing the list. Called (a) after autocomplete returns zero suggestions, (b) whenever the highlighted suggestion changes (`_changeSuggestedInput` → `_enqueueInstantSearch(compositeValue)`), **except on Microsoft** (no instant search on highlight change).

`StartSearchAction` (280277): Microsoft → pause syncing; if `threadListView.query.trim() === value.trim()` skip re-query; else `focusThreadList ? viewState.setQuery(value) : viewState.preloadNextQuery(value)` (preload builds the next `ThreadListState` in the background so the first keystroke-search is warm); if `focusThreadList` → `FocusFirstThread({preferThreadId: lastFocusedThreadId})` (re-highlights the row that was focused before the bar took focus if it is still in the results, else the top result).

### 4.4 Underlay & lozenge algorithm (`_getUnderlays`, 359560-359596)

Constants (page.js 127725, exported as `cR.uYk`):

```
MODIFIER = (is|in|label|l|has|category|from|to|cc|bcc|subject|filename|list|before|after|older|newer|older_than|newer_than|deliveredto|rfc822msgid|size|larger|smaller):
QD = /MODIFIER/            QR = /MODIFIER\s*$/            Qz = /MODIFIER\s*\S+/g
```

1. If `underlay` is null → text = `"Search"` (placeholder), current = `""`. Else split `underlay` at `lozengeStartPoint`: `nonCurrent = underlay[0:start]`, `current = underlay[start:]`.
2. Tokenise `nonCurrent` with `Qz`: each match is `modifier + value`; if the value starts a quote, extend to the closing quote (or end). Preceding plain text → `{type:"withoutModifier"}`; match → `{type:"withModifier"}` (rendered with `.SearchBar-autocomplete-non-current-lozenge`). Remainder → withoutModifier.
3. `current` is `"needsLozenge"` (rendered with `.SearchBar-autocomplete-current-lozenge`) when it matches `QD`, **or** contains whitespace, has non-empty trim and contains no `"` (i.e. a bare multi-word phrase about to be completed). Else `"noLozengeNeeded"`.
4. `lozengeStartPoint` is set: after a search runs → `value.trim().length` (everything becomes non-current); when a suggestion is highlighted → `suggestion.autocompleteStartPoint` minus the length of a trailing bare modifier before it; when no suggestions → `value.lastIndexOf(lastToken)` where lastToken is the last increasing-substring token (or the previous one if the last isn't a modifier and the previous is).

The ghost completion (`_getUnderlay(s)`): `value + suggestionPart` if the suggestion can auto-complete (its `replacement`/`completion` starts with `original` case-insensitively and `original` is at the end of `value`, optionally followed by one space); for contact-name suggestions additionally `" ⇥ " + contact.email` is appended (shows the Tab hint and the resolved address).

### 4.5 Autocomplete (`AutoCompleter`, page.js 246850-247160)

Keywords (`k0`): `in, is, label, has:attachment, attachment, from, to, cc, bcc, deliveredto, replyto, filename, subject`; Google adds `k1`: `category, list, rfc822msgid`. Microsoft never gets `category` suggestions.

`autoCompleteAsync(query, limit=5)`:
1. `last = query.lastToken()`; if the raw query has `\B!\w+` or `\B(\w+` the leaf value is re-prefixed with `!`/`(` so the lozenge covers it. `filename` leaf → no suggestions.
2. If last is `text` or `contact` with non-empty value → **contact suggestions**: `contactAutoCompleteAsync({lastTokens: increasingSubstringTokens(text after last `from:|to:|cc:|bcc:|replyto:|deliveredto:` or `; , ( )`), limit})` → `contacts.topContactsAsync({query, limit, includeExcludedContacts:true})` per token, deduped by email; `m`/`me` prepends `{type:"syntax", replacement:"me"}`. Each contact becomes `{type:"contact", subtype:"email"|"name", replacement: email|name, original, contact}` (email-prefix match or domain-prefix match → email; else name).
3. Syntax suggestions by leaf type: `label` → `Label.generateAutoComplete` (priority map `sent:100, inbox:99, unread:98, spam:96, trash:95, starred:54, read:53, all:52, draft:51, important:50`, plus `shared` when shared split enabled; empty value and short query → just `in:sent`; else every label whose slug includes the value (or name includes it) + `all`, `read`; sorted by fuzzy score then priority; values containing `! ( ) { } - whitespace` get quoted; `in:category_*` becomes `category:*`). `category` → `personal, social, promotions, forums, updates`. `contact` with empty value → `{type:"syntax", replacement:"from:me"}` etc. `text` → first keyword that starts with the value → `{type:"syntax-firstpart", replacement: "has:attachment" | "has:attachment" (for "attachment") | "<kw>:"}`; if no keyword matched and no contact matches → treat the word as an `in:` label search.
4. Merge: if both syntax and contacts: contacts≥3 → 2 syntax + 3 contacts, else 3 syntax + 2 contacts; else whichever is non-empty. Sort by `original.length` desc, then non-contacts before contacts. Max 5.
5. `SearchBar._updateAutocomplete` prepends `{type:"ask-ai", original:value, replacement:""}` when `canUseAISemanticSearch() && value && online` and the first item isn't already ask-ai. Results are applied only if the query is still current, and only shown when the caret is at the end (collapsed selection at `value.length`) or the textarea isn't focused. The default highlighted item is index 1 when Ask AI is prepended, else 0 (`_changeSuggestedInput`).

Highlight side effects (`_changeSuggestedInput`): contact → `ShowContactAction(contact)` (right-pane card); `syntax` "me" → card for self; `ask-ai` → close card.

### 4.6 Search history (`SearchHistory`, `UpdateSearchHistoryAction`, settings)

Data: `userSettings.searchHistory: Array<{value: string, type: "query" | "contact", timestamp: ISO string}>` (`SearchHistoryItem`, page.js 132215: `value` trimmed; `equals` = same value **and** type; `isBefore(o)` = `this.timestamp < new Date(o.timestamp)`). Optimistic insert rule (`_insertIntoSearchHistory`, 144397): if an equal entry exists and the new one `isBefore` it → list unchanged; else drop the old one, push the new, `sort((a,b) => a.isBefore(b) ? -1 : 1)` (**ascending**, oldest first) then `slice(0, 15)` — so the optimistic local list keeps the 15 *oldest* entries; the server echo in the same call (below) replaces it with the authoritative list. **cap 15**. Persist: `backgroundSettings.updateSearchHistory(value, type)` → POST `/~backend/v3/userdata.searchHistory` with `{value, type, relativeTimestamp}` where `relativeTimestamp = -round((now - eventTs) * 1e6)` (negative nanoseconds; skipped if positive); the response `results[0].value.settings` replaces settings (`onSettingsChangeFromBackend`). Initial list arrives with user settings (`searchHistory: []` default, 259210).

Client-side recording — `UpdateSearchHistoryAction(query)` (277359; no-op for a blank query; stores type `"contact"` when `parseContact(query).hasValidEmail()` — skipped entirely if that contact has an invalid display name — else `"query"`) has three call sites:

1. `SearchBar._setValueAndSearch` (359465): only when the search is **committed with focus to the list** (Enter / click) **and** `usedAutocomplete` (a suggestion was accepted with Tab/→ in this edit) **and** the value parses to a valid email → produces the `"contact"` rows.
2. `viewState.showThreadOrFocusPopout(threadId)` (435029): whenever a thread is opened from the result list while `isSearching()`, the current `threadListView.query` is recorded → this is where plain `"query"` rows come from (a search enters history once the user opens one of its results, not when it is typed).
3. `_showThreadForAI` (277530): same as 2 when the AI agent opens a thread during a search.

UI order (`_allItems`): optional `{type:"ai"}` first, then history sorted by `type` ascending (`ai` < `contact` < `query`) and timestamp descending. Ask AI row is present iff `features.isFeatureAvailable("ai.ask_ai") && account.canActivateAIAgent() && !aiSetupInProgress`. Contacts resolve `contact.name` from `account.contacts.get(value.trim())`.

Keyboard: `Down` from -1 → 0 … → last → back to -1 (nothing). `Up` from -1 wraps to last. Highlight writes `threadListView.selectedSearchQuery = item.value` and calls `onHighlightSuggestion(item)`: `ai` → `{underlay:"", value:"", askAI:true}`; `contact` → open contact card + `setValue(value)`; `query` → `setValue(value)`. Mouse-down on a row (`onSearchHistoryMouseDown`): `ai` → `ConfirmAIEnabled("ai/askAIEnabled")`; else `underlay=value` and `_setValueAndSearch(value, {focusThreadList:true})`. Mouse-enter highlights (without notifying parent) only when the mouse actually moved.

### 4.7 Query grammar (`SearchQuery._parse`, page.js 148247-148600)

Tokeniser: `/([-(){}!]|"[^"]*(?:"|$)|[a-z0-9]+:|[^\s,;"\-(){}!][^\s,;"(){}]*)/g` — note `older_than:` is **not** a modifier token (underscore), it is one plain word.

Grammar (`_parseMore`): `-`, `!`, `NOT` toggle negation for the next leaf/group; `OR`/`or` joins into an `or` node; `AND` inside an `or` group creates a nested `and`; `{ … }` = OR group; `( … )` = AND group; a modifier immediately before a group is applied to each leaf (`from:{a b}` → `from:a OR from:b`); `+word` → `"word"`; an unterminated quote is auto-closed; `,` and `;` are separators. Result is simplified (flatten same-type children, drop empty text leaves, single child collapses). Split-inbox mode additionally prepends `in:inbox` and turns bare email addresses into `from:x OR to:x`.

Leaf types (`_parseLeaf`, 148345-148520):

| Input (case-insensitive) | Leaf | Notes |
|---|---|---|
| `has:attachment` | `attachment` | `hasattachment:yes|no|true|false` also accepted (no/false negates) |
| `has:star`, `is:flagged`, `isflagged:true/false` | `label is:starred` | |
| `filename:X`, `attachment:X` | `filename` value X | quoted if X has non-alphanumerics; `kind:meetings` → `filename:ics` |
| `subject:X`, `list:X`, `rfc822msgid:X` | `header` field | `<…>` brackets stripped for list/rfc822msgid |
| `after:D`, `newer:D` | `after` value D | `before:D`, `older:D` → `after` **negated**. D parsed by `new Date(D)` or epoch seconds (9–10 digits) |
| `to:X from:X cc:X bcc:X replyto:X deliveredto:X` | `contact` field | quoted if X contains non-word chars or is quoted |
| `isread:true/false` | `label is:unread` (negated for read) | |
| `in:X`, `is:X`, `label:X`, `l:X` | `label` (field in/is/label/l) | `is:read` → negated `is:unread`; `is:shared` → `shared` leaf; `in:category_personal…` → `category` leaf |
| `category:X` | `category` | personal/social/promotions/forums/updates |
| `autolabel:X` | `autolabel` | |
| anything else (incl. `older_than:3d`, `newer_than:1m`, `size:`, `larger:`, `smaller:`) | `text` | quoted if it contains any non-alphanumeric char — so `older_than:3d` reaches Gmail as `"older_than:3d"` **(behaviour as coded; see Open Questions)** |

Label slugs: names lower-cased with `& ( ) whitespace` → `-`; aliases `important→sh_important, other→sh_other, all→sh_all, archived|done→sh_archived, snoozed|reminders→sh_snoozed, muted→sh_muted, snippets→sh_snippets`; INBOX/STARRED/CATEGORY_PERSONAL always known.

Highlightable tokens (`_getHighlightableTokens`): values of `text` leaves and `subject:` headers (used for bolding). Contact highlight tokens: `contact` + `text` values.

### 4.8 Filters while searching (`ToggleFilterAction`, page.js 345040-345070)

`shift+u` (UNREAD), `shift+s` (STARRED), `shift+i` (SH_IMPORTANT), `shift+r` (SH_NO_REPLY; ignored while focus is in THREAD_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE or AUTO_RESPONSES) — the last three are not registered on Microsoft (363761). In a label view they toggle filter tabs (`div.ThreadList-tab > .ThreadList-tab-filter {name} + .ThreadList-tab-close`, `Backspace` on a focused tab removes it; names from `_renderFilterTab` (362786): `UNREAD → "Unread"`, `SH_IMPORTANT → "Important"`, `STARRED → "Starred"`, `SH_NO_REPLY → "No reply"`). In search mode (`matcher.isSearch()`) they instead edit the query: token = `is:important` for SH_IMPORTANT else `is:<type lower-cased>` (`is:unread`, `is:starred`, `is:sh_no_reply`); if present → removed (`RegExp(escape(token)+"\\s*")`), else appended with a space; then `ToggleSearchAction({initialQuery, autoRun:true, preserveFocus:true})`. Search matchers report `isFilterable()=false`, so no filter tabs render in search; `getFilterSuffix()` (`is:starred ` / `is:unread ` / `is:important `) is folded into the initial query when entering search from a filtered view. `ClearFiltersAction` (esc in list, 351981) clears filters and `ShowThreadListView(label, {exitSearch:true})`.

### 4.9 Result production — local FTS (sqlite worker)

Schema (sql_schema.txt 23-24; worker 39772, 39948):
```
CREATE VIRTUAL TABLE thread_search USING fts3 (thread_id, subject, content, from, to, cc, bcc, replyto, deliveredto,
  attachments, labels, list, rfc822msgid, meta, tokenize=porter);   INSERT INTO thread_search(thread_search) VALUES('automerge=2')
CREATE VIRTUAL TABLE thread_search_fts5 USING fts5 (thread_id, subject, content, "from", "to", cc, bcc, replyto, deliveredto,
  attachments, labels, list, rfc822msgid, meta, tokenize="porter ascii tokenchars '_'");  INSERT INTO thread_search_fts5(thread_search_fts5, rank) VALUES('automerge', 2)
```
Engine selection: `globals.threadSearchEngine` (`"fts3"` default `aH`, or `"fts5"`), exposed to the page as `sqliteProxy.threadSearchEngine()`.

Row construction (`_doUpsert`, worker 63143-63160). Private-use separators (page.js 127686): `ARRAY_JOINER = "  "`, `DRAFT_JOINER = "  "`, `EMAIL_TOKENIZER = ""`, `SNIPPET_NAME = ""`, `NULL_SEARCH_CONTENT = ""`; highlight markers `UNICODE_START = ""`, `UNICODE_END = ""`, `UNICODE_ELLIPSES = ""`.

| Column | Value |
|---|---|
| `rowid` | `floor(sortForSearch/1000) * 2^31 + (tid << 11) + rand(0..2048)` where `tid` = last 5 hex digits of the thread id (unique-id retry up to 50). Date filters and paging are therefore rowid range scans: `minRowidForDate(ms) = floor(ms/1000)*2^31`, `maxRowidForDate = (floor(ms/1000)+1)*2^31` |
| `thread_id`, `subject` | thread id, subject |
| `content` | message plain contents joined by ARRAY_JOINER, then DRAFT_JOINER, then draft contents; snippets (templates) append `"  <snippet name> <sharedBy name>"` |
| `from/to/cc/bcc/replyto/deliveredto` | per contact: `email`, `name`, `tokenizeEmail(email)` (every non-letter → ``), flattened & deduped, ARRAY_JOINER-joined |
| `attachments` | non-inline attachment names (+ `invite.ics` for Microsoft event messages) |
| `labels` | union of list ids and label ids |
| `list` | per-message List-Id |
| `rfc822msgid` | per-message Message-Id |
| `meta` | `"attachment"` if any attachment, `"shared"` if shared / from `sharing@superhuman.com` |

Whitespace in all columns except `content` is collapsed to single spaces.

SQL generation (`SearchQuery.toSql`, page.js 148136-148230; builders worker 42230-42440):
```
SELECT rowid, thread_id, snippet(<tbl>, 1, '<b>', '</b>', '', 64) AS subject,
       snippet(<tbl>, 2, '<b>', '</b>', '', N) AS snippet
FROM <tbl> WHERE "<col>" MATCH ?            -- first positive sub-query, or "1=1"
  [AND rowid [NOT] IN (SELECT rowid FROM <tbl> WHERE "<col>" MATCH ?)]*   -- one per remaining sub-query
  [AND rowid >= ?]  (after:)   [AND rowid < ?] (before:)
  [AND rowid >= minRowidForDate(minSort)] [AND rowid <= maxRowidForDate(maxSort)]
```
(fts3 uses `SNIPPET(thread_search, '<b>','</b>','', col, -N)`.) `N` = `_snippetTokenLength()` by window width: ≤1200px → 10, ≤1700 → 15, ≤2200 → 26, else 35 (default 15).

Token → MATCH clause: `text` → `word` / `-word` (quoted phrase `"a b"`; negated phrase becomes a `NOT IN` sub-query); `attachment` → `meta:attachment`; `shared` → `meta:shared`; `filename` → `attachments:X`; `header` → `<field>:X`; `contact` → for each field (`to` expands to `to cc bcc`) `field:value`, `me` expands to all account addresses tokenised, emails tokenised; `from:sharing@superhuman.com` also adds `rfc822msgid:*<domain>`; `label` → `labels:<labelId>`; `autolabel` → `labels:<providerId>`; `category` → `labels:category_<id>`. A query with only negations is anchored with `1*`. **Implicit exclusions**: `-labels:TRASH`, `-labels:SPAM`, `-labels:SH_SNIPPETS` are appended unless the query contains `in:all`/`in:anywhere` or explicitly mentions trash / spam / snippets.

Paging (`SearchTable.query`, worker 63040-63068): wraps as
```
WITH search AS (<sql> [AND rowid < ?token] ORDER BY rowid DESC LIMIT ?limit)
SELECT CAST(search.rowid AS text) AS rowid, search.subject, search.snippet, search.thread_id, json, superhuman_data,
       (SELECT group_concat(list_id) FROM list_ids …) FROM search LEFT JOIN threads ON (search.thread_id = threads.thread_id)
```
`limit` 50 (`DiskSearchLoader._chunkSize`), `nextPageToken = min(rowid)`, `noMoreOnDisk = rows < limit`. Subject is returned only if it contains `<b>`; snippet = the segment (split on joiners/ellipsis) with the most `<b>` tags. `minSort` defaults to the SH_ALL list's `minSort` (oldest synced thread) when online, unless the query shows `snippets` or `drafts`.

Post-filter on the page (`DiskSearchLoader._getMoreFromDiskAsync`, 267995-268095): results are turned into presenters; if the query has `contact`/`shared` tokens each thread is re-checked with `query.isMatch(thread)`; for quoted phrases (≥2 quote chars) or the words `wedding, news, university, universal` (porter-stemming false positives) a word-boundary regex must match snippet/subject/body and highlights are rebuilt. Sort key = `metadata.sortForSearch(startedAt)`.

### 4.10 Result production — provider & merge (`ProviderSearchLoader`, `SearchPresenter`, page.js 268096-268380)

| Provider | Request |
|---|---|
| Gmail | `gmail.getMessageList({q: toGmail(), maxResults, pageToken})` with `toGmail() = "-in:DRAFT -in:CHAT " + translated query`; `maxResults` 10 first page, 100 subsequent |
| Microsoft | `portal.invoke("microsoftListFetcher","searchMessages",[{folderIds, query, receivedBefore: nextMinSort, maxResults:10}])` using KQL translation (`isread:false`, `isflagged:true`, `hasattachment:yes`, `received>=YYYY-MM-DD`, `category:"…"`, `recipients:` for `to:`, `kind:meetings` for `filename:ics`) |

Gmail translation highlights: `and` → `(a b)`, `or` → `{a b}`, negation `-`; `is:important` → account's `importantDefinition`; `other` → `-importantDefinition`; `contact me` → `from:{addr1 addr2}`; `*me` → `field:*.me`; `attachment` → `has:attachment`; `shared` → `from:"sharing@superhuman.com"`; `after/filename/category` passed through; `text` → value with `'` stripped.

Buffering: provider pages are pulled into `_pendingResults` and released **3 at a time** (Gmail) / **10** (Microsoft); each hit loads thread metadata (`loadMetadata`), drops premature/empty threads and anything `query.excludes(metadata)` (client-side negative checks), and builds `searchSnippet`/`searchSubject` by bolding highlightable tokens with `RegExp("\\b(term)\\b","gi")` → `<b>$1</b>`. Up to 50 empty rounds before giving up.

`SearchPresenter` merges both loaders into one `_sortedList` keyed by thread id (first-seen sort wins), `searchSort` = message date (provider) or `sortForSearch` (disk). It loads from disk until `sorted.length ≥ limit`, and from the provider while `sorted.length < limit || minSortFromProvider > minSortFromDisk` (keeps the provider "caught up" to the oldest local result so the merged list is chronological). `downloadedAll()` = both exhausted; `finishedLoading()` also true when offline. Matcher name: `Search: <raw>` / `Search`. Threads removed by the user (archive etc.) are tracked in `_removedThreads` and not re-added. Pre-loads thread content for visible results (`preloadContentAsync("searchPreload")`).

Row rendering: `ThreadListItem` receives `searchSubject`/`searchSnippet` when `isSearching` (358671). Subject: `<b>`→``, `</b>`→``, truncated to ≤60 chars (min 10) by measured width, `…` appended; `Snippet.highlight` turns marked ranges into `span.Snippet-highlight` (adjacent highlights separated by space/`@`/`.` are merged). Snippet: `Snippet.clean` cuts at `----`, `____`, "You are receiving this", `Sent (using|with|from|via) `, `On <Day>, <Mon>` reply headers, HubSpot `{#HS:…#}`; then width-fitted.

Empty states (357303): offline & not all downloaded → **"Search results may be partial when offline."**; complete & empty → **"No conversations found."**

### 4.11 Ask AI / Semantic Search

Gate: `account.canUseAISemanticSearch()` = `!isTeamAskAIDisabled() && canActivateAIFeatures() && feature "ai.ask_ai" && settings "ai/enabled" && settings "ai/askAIEnabled"`. If AI isn't enabled the Ask AI rows route to `ConfirmAIEnabled("ai/askAIEnabled")`.

Open (`_openSemanticSearchOrAiSidebar`, 359418): with flag `GO_IN_MAIL` → exit search, open the sidebar and `goChatService.startChat({content: value})`; otherwise `ShowSemanticSearchResult(value, "search")` (344760): end previous session metric, `StartAIAgentSessionAction("semanticSearch")` (local session `{agentSessionId: uuid, events:[], metadata:{}, historyId:0, title:"New Chat"}` persisted via `agentSessions.startLocalSession`), URL `/search/ask/<sessionId>`, `tree.semanticSearch = {show:true, initialQuery, context:[], sessionId, suggestions:[], createDraftData:{}}`, `rightPane={}`, hide thread pane, `enterSearch()` if needed, focus `SEMANTIC_SEARCH_RESULT`.

Component lifecycle: on mount registers `esc` in region SEMANTIC_SEARCH_RESULT → close; if `initialQuery` isn't already in context → `_handleSearch(initialQuery)`; restores `semanticSearch.scrollPosition`. `_handleSearch(q)`: `loading=true`, clear suggestions, push `{id:questionId, type:"question", messages:[{content:q}]}` and `{id:answerId, type:"answer", replyTo, messages:[{content:"", rawContent:"", renderedContent:"", retrievals:[], feedbackSent:false, sourceState:{expanded:false, highlights:[]}, finished:false}], streaming:true}`, then `semanticSearch({answerId, questionId, sessionId, query, chatHistory, onCompleted})`. Follow-up input: `Enter` submits (ignored while streaming/loading), `esc` closes. After ≥4 context entries the window auto-scrolls to bottom on new entries.

Streaming (`backend.semanticSearch`, 151225-151345): `fetchEventSource` POST `/~backend/v3/ai.askAIProxy`, headers `Accept: text/event-stream`, `Content-Type: application/json`, `Connection: keep-alive`, `Cache-Control: no-cache, no-transform`, `Content-Encoding: none`, `x-superhuman-session-id`, `x-superhuman-user-email`, `x-superhuman-request-id` (uuid), `x-superhuman-device-id`, `x-superhuman-version`, `Authorization: Bearer <idToken>`; body `{session_id, question_event_id, query, chat_history, user:{provider_id, email, name, company, position}, local_datetime, timezone, current_thread_id?, current_thread_messages?, available_skills:["filter","schedule","multiMessage","draft","displayThoughts","allDayEvents"]}`. Each SSE `data` is JSON `{content?, retrievals?[], finished?, in_reply_to_event_id?, error?}` or the literal `END`. Connect timeout 30 s, heartbeat timeout 6 s → `SSEStreamError 504 "Connection lost. Please try again."`. Content may embed `<thinking>` (rendered separately as `thinkingContent`), `create-draft` and `create-event` blocks (become `draftEmail` / `calendarEvent` cards); `"**"` alone is ignored; HTML is sanitised and links get `target=_blank rel=noopener noreferrer`. Retrievals are merged by `index` and sorted. Finished/retrieval payloads are persisted locally as agent-session events.

Suggestions (`useFollowUpQuestions`): after an answer finishes → POST `/~backend/v3/ai.semanticSearchProxy.suggestions` `{session_id, query, name, company, chat_history, retrievals}` → `content: string[]` (HTML-unescaped) → up to 3 buttons; clicking one runs `_handleSearch(text)`.

Stop (`stopCurrentRequest`): aborts the stream & suggestions; last answer gets `stopped:true`, `finished:true`, appends `"Stopped as requested."` as `<p class="AIAgent-error-message"><em>…</em></p>`; `stopPhase` = `"answer"` | `"search"` (if renderedContent included "Searching…") | `"select"`; actions (copy/feedback) hidden when stopped during search/select. Errors: heartbeat/connect timeout → "Something went wrong. Please try again."; server JSON `message`; else "Ask AI is not responding. Please try again later."

Sources: `SOURCES` toggle expands `grid-template-rows 0fr→1fr` (200 ms); hidden (`.hide`) while the active answer is still streaming. Rows: email (`name`, `subject`, `date` = `MON D` upper-case if within the last 12 months else `M/D/YYYY`) → `OpenAskAiSourceAction({threadId, messageId, uiEntryPoint:"search"})`; calendar (`title`, time range, date) → `ShowSeeYourWeek({focusedDay})` + focus event; web (hostname without `www.`, name) → open URL (strips `utm_source`, trailing `/`); knowledge base (`name`) → `ShowThreadListView(SH_KNOWLEDGE_BASE, {threadId})`. Inline citations in the answer carry `data-citation="i,j"`, `data-answer-index`, `data-message-index`; clicking expands sources for that answer and highlights (`.highlighted`) the cited rows, scrolling them into view (100 ms and 200 ms retries). Copy → `CopyAction({text/plain, text/html}, {confirmation:"Answer copied to clipboard."})`. Thumbs → `SEMANTIC_SEARCH_FEEDBACK` dialog.

Close (`CloseSemanticSearchResult`, 354379): `resetQuery()`, `semanticSearch.show=false`, unset `sessionId`, URL `{searchQuery:"", semanticSearch:null}`, focus `SEARCH_BAR`.

### 4.12 Right-pane Tips (`tipsForProvider`, 425331)

| Prompt | Description |
|---|---|
| `from:nicole` | from Nicole |
| `to:roman` | to Roman |
| `"be brilliant"` | contains "be brilliant" |
| `has:attachment` | with attachments |
| `subject:lunch` | subject contains "lunch" |
| `in:sent` | in Sent |
| `in:inbox` | in the Inbox |
| `-in:inbox` | not in the Inbox |
| `in:fundraising` | in this label (Google) / in this folder (Microsoft) |
| `is:unread` | unread conversations |
| `is:starred` (Google) / `is:flagged` (Microsoft) | starred conversations / flagged conversations |
| `is:shared` (only when shared split enabled) | shared conversations |
| `before:2017/06/01` | before June 2017 |
| `after:2017/06/01` | June 2017 or later |
| `older_than:3d` (Google only) | more than 3 days ago |
| `newer_than:1m` (Google only) | 1 month ago or later |

Scroll shadow: `.isScrolled` added when `scrollTop > 0`; `showSettingsScrollShadow` toggled when content overflows.

---

## 5. Data & API

| Endpoint / store | Method | Payload | Used for |
|---|---|---|---|
| `/~backend/v3/userdata.searchHistory` | POST | `{value, type: "contact"\|"query", relativeTimestamp: -ns}` → `{results:[{value:{settings}}]}` | record recent search; response refreshes settings |
| `/~backend/v3/ai.semanticSearchProxy.user/{providerId}?local_datetime=` | GET | — | warm up Ask AI when search opens |
| `/~backend/v3/ai.askAIProxy` | POST (SSE) | see 4.11 | Ask AI answer stream |
| `/~backend/v3/ai.semanticSearchProxy.suggestions` | POST | `{session_id, query, name, company, chat_history, retrievals}` → `{content: string[]}` | follow-up question chips |
| Gmail `users.messages.list` (`gmail.users.messages.list` endpoint label) | GET | `q, maxResults, pageToken` | provider search |
| MS Graph via `microsoftListFetcher.searchMessages` | — | `{folderIds, query, receivedBefore, maxResults}` | provider search |
| SQLite `thread_search` / `thread_search_fts5` (worker) | SQL | see 4.9 | local search + snippets |
| `userSettings.searchHistory` (tree) | — | `{value,type,timestamp}[]` ≤15 | SearchHistory UI |
| tree `threadListView.{isSearching, query, initialQuery, selectedSearchQuery, matcher}` | — | | search mode state |
| tree `semanticSearch.{show, initialQuery, context, sessionId, suggestions, createDraftData, scrollPosition, sourceThreadId}` | — | | Ask AI state |
| tree `aiAgentSessionStates[sessionId].{streaming, processState}` | — | | stream status |
| URL `/search/<q>` and `/search/ask/<sessionId>` | — | | deep links; `pushState` on query change, `replaceState` when query emptied |
| Profiler events | — | `ui.type_search`, `ui.threadlist_search`, `ui.exit_search`, `request.search_disk_results`, `request.search_provider_results`, `ui.semantic_search_question_submit`, `ui.ask_ai {…}` | telemetry (optional for clone) |

---

## 6. Strings (exact)

| Context | String |
|---|---|
| Search bar placeholder (underlay) | `Search` |
| Header tooltips | `Search` (+ key `/`), `Close` (+ key `esc`) |
| Icon accessibility labels | `Search`, `Close` |
| Search history Ask AI row | `Ask AI` · `Skip the search. Just ask AI.` |
| Autocomplete Ask AI row | `Ask AI` / `Ask Superhuman Go` (flag) followed by the typed text |
| Ghost hint for contact-name completion | ` ⇥ <email>` |
| Empty hint (no history) | `Search even faster with **in:sent**, **is:unread**, and **has:attachment**.` |
| Tips header | `Tips` (+ table in 4.12) |
| Empty results | `No conversations found.` |
| Offline | `Search results may be partial when offline.` |
| Matcher name | `Search: <query>` / `Search` |
| Command aliases (Ask AI) | `AI Search`, `Semantic Search`, `How do I…?`, `How can I…?`, `How to…`, `Learn More` |
| Compose command | `Pop Out Draft & Search` |
| Multi-select tooltip in bar | `Select All` (⌘ shift A), `Select All From Here` (⌘ A) |
| Semantic input placeholder | `Ask a question` |
| Semantic Enter tooltip | `Ask` (+ key `Enter`) |
| Streaming placeholder | `Thinking…` |
| Sources toggle | `SOURCES`; icon labels `Show sources` / `Hide sources`; row icons `Email source`, `Calendar`, `Web source`, `Knowledge base source` |
| Copy | tooltip `Copy`; confirmation `Answer copied to clipboard.` |
| Feedback tooltip | `Share feedback on Ask AI` |
| Stop | `Stopped as requested.` |
| Errors | `Something went wrong. Please try again.` · `Ask AI is not responding. Please try again later.` · `Connection lost. Please try again.` |
| Status phrases (tool names) | `Searching emails`, `Searching web`, `Searching calendar`, `Searching contacts`, `Checking Knowledge Base`, `Finding availability`, `Thinking harder`, `Matching your voice and tone`, `Thinking` |
| Feedback dialog | header `Thank you for your feedback!`; `What issues did you notice?`; checkboxes `Didn't find the right email(s) to answer the question`, `Found the right email(s) but didn't correctly answer the question`, `Needed to find more emails to answer the question`, `Neither found the right email(s) or answered the question correctly`, `Didn't follow my Personalization settings`; `What would a good answer look like?`; input placeholder `e.g., "Your upcoming flight is on Thursday May 22 at 8:00 AM from SFO to JFK."`; toast `Feedback sent!` |
| Calendar card | `When`, `Meet`, `Link will be added when event is saved`, `Where`, `Edit`, `Save`, `Saved`; past-time confirm `Temporal anomaly…` / `You selected a time in the past!` / `Make History`; `Invalid event. Please edit.` |
| Bulk-action validation (query-related) | `We can't complete this action on text searches.\n\nPlease try subject:"<q>" or from:"<q>".` |
| Onboarding modal (Ask AI) | `Search your inbox` · `"When is my next flight?"` · `Search your inbox, calendar, and the web.` |
| Copy-subject hint (its clipboard payload feeds the search-bar paste rule, 4.3) | `Subject copied to clipboard.` |
| Adjacent Ask AI strings (not search-bar specific) | `Ask AI is not available offline...` (AI prompt placeholder, 288836) · `Ask AI is indexing, answers may be incomplete.` · `Ask AI is unavailable` / `Your key is no longer active. Contact your admin to resolve.` (CMEK-revoked dialog, 367410) |
| Not this subsystem (same words, other components) | `Clear search` = clear button label of the generic `origin-text-field` input (177061); `Show search` / `Hide search` / `Search results` = Template Library (371814); `Enable Autocomplete` / `Disable Autocomplete` = compose text-prediction command (348395) |

---

## 7. Implementation notes for Ultrahuman

1. **Mode, not route component.** Keep `isSearching`, `query`, `initialQuery` in the thread-list store. `SearchBar` is mounted inside the thread-list header when `isSearching`; the list component is reused and only receives `searchSubject/searchSnippet` per row.
2. **Textarea + underlay.** Use a 1-row `<textarea wrap="off">` with transparent background stacked over an absolutely positioned underlay `div` (`white-space: pre`); mirror `scrollLeft` on scroll. Render the underlay from `_getUnderlays()` exactly as in 4.4 — the placeholder word "Search" is just the underlay text when `underlay === null`.
3. **Debounce** 300 ms trailing for instant search; cancel on commit; never instant-search when the text ends with a bare `modifier:`; empty text resets the query (shows history again).
4. **Regexes to port verbatim**: modifier list (4.4), tokeniser (4.7), `isEmpty` punctuation class, `\B!\w+` quoting, curly-quote normalisation.
5. **Parser → three back-ends.** Implement `SearchQuery` once (AST of `and/or/text/attachment/shared/filename/header/contact/after/label/autolabel/category`) with `toSql(engine)`, `toGmail()`, `toMicrosoft()`, `isMatch(thread)`, `excludes(thread)`, `highlightableTokens()`. `before:` is simply a negated `after:`.
6. **FTS index.** Prefer FTS5 with `tokenize="porter ascii tokenchars '_'"`; replicate the row layout and the rowid encoding (date-ordered) so paging/date filters are rowid range scans. Keep the private-use joiner characters (``, ``, ``, ``) so email tokenisation and snippet segmentation behave identically. Always append the implicit `-labels:TRASH -labels:SPAM -labels:SH_SNIPPETS` unless `in:all`/`in:anywhere`.
7. **Merge strategy.** Two independent loaders feeding one sorted map keyed by thread id; disk chunk 50, provider page 10 then 100 (Gmail) released 3 at a time; keep pulling provider pages while provider's oldest result is newer than disk's oldest. Report `partial when offline` vs `No conversations found.` from `(offline, downloadedAll, isProbablyEmpty)`.
8. **Highlighting.** Worker returns `<b>…</b>` from `snippet()`; provider path bolds with word-boundary regex. Convert to `/` markers *before* truncation so truncation never splits a tag, then emit `span.Snippet-highlight`.
9. **History.** Cap 15, dedupe by `{value,type}` keeping newest, sections ai → contacts → divider → queries, newest first (sort newest-first *before* capping — the original's optimistic insert sorts oldest-first and relies on the server echo to correct it). Record (a) on commit when the user accepted an autocomplete and the query is a valid address (`"contact"`), and (b) whenever a thread is opened from the result list (`"query"` = the current query string).
10. **Focus regions.** Model `SEARCH_BAR`, `THREAD_LIST`, `SEMANTIC_SEARCH_RESULT` as focus regions; `esc` in list → bar; `Down` with no suggestions → first row; `FocusFirstThread` prefers the previously focused thread id.
11. **Ask AI.** Treat as optional; gate behind a settings flag. If implemented, use SSE with the documented timeouts, sanitise HTML, keep the `context[]` shape (question/answer entries, `messages[]` with `retrievals`, `sourceState`, `finished`, `stopped`).
12. **Scoping.** Entering search from a label pre-fills `in:<slug> `; from Done `-in:inbox `; from Starred `is:starred `; from a Split its definition; filters add `is:unread|starred|important `. The user can delete the prefix to search everywhere.
13. **Tokens.** Use the design-token spec for `--origin-color-*`; legacy hex values above are fallbacks only.

---

## 8. Open questions

Resolved by this review (see Review log): former 1 (`"query"` history rows), 3 (`isBefore` ordering), 4 (filter tab names), 5 (`.isSelected .Snippet-highlight` token), 6 (`cR.nZv`).

1. **`older_than:` / `newer_than:` / `size:` / `larger:` / `smaller:`** are listed in the modifier regex (lozenge styling) and in Tips, but `_parseLeaf` has no case for them (confirmed: the only `older_than` occurrences in page.js are the modifier list at 127725 and the Tips table at 425353), so they are emitted to Gmail as text tokens and are not evaluated locally. Whether Gmail still honours the resulting token (quoting may defeat it) cannot be settled from source; the clone should translate them properly for Gmail and to rowid ranges locally.
2. **Microsoft specifics** (`pauseSyncing` during search, `receivedBefore` paging, KQL quoting) are documented from translation code only; not exercised.
3. **`&` as a search shortcut** is registered alongside `/` and `mod+/` (363761) — likely a keyboard-layout convenience; keep or drop.
4. Semantic search **`available_skills`** (`["filter","schedule","multiMessage","draft","displayThoughts","allDayEvents"]`, confirmed at 151237) and the `create-draft`/`create-event` block formats come from client parser helpers that were not fully read; treat the card payload shapes as approximate.
5. **Optimistic history ordering**: the local `_insertIntoSearchHistory` keeps the 15 oldest entries (ascending sort then `slice(0,15)`); whether the backend returns the newest 15 (as the UI assumes) is only inferable from the fact that the UI re-sorts newest-first — not verifiable offline.

---

## Review log

Reviewed against build `38dcdc18d91b0a52a609` (`_extracted/pretty/*`, `_extracted/index/*`) on 2026-11-23.

### Claims checked (52)

CSS (all via `sed` windows of `web_style.page.css`): `.SearchBar` flex/padding-top 28px; `.SearchBars` margin-right `calc(48px + 2.875rem)`; focus bar token + legacy `#aeb1dd`; `.SearchBars-width` margin-left variants (3.5rem−2px / 44px−2px, 1152px breakpoint); `.SearchBar-input` opacity .6 (carbon 1), 16px/24px, `top:2px`, `white-space:pre`, colours; `.SearchBar-input.Editable`; current lozenge `rgba(249,150,255,.2)` / carbon `#f996ff` + `box-shadow 0 0 0 2px border-base-active`; non-current lozenge `rgba(84,172,220,.2)` / `#54acdc`; `.SearchIcon` 8px/−8px/top 34px/right `calc(2rem − 6px)` and legacy 10px/35px/`calc(2rem − 5px)`/padding-left 6px; `.SearchIcon-focus` 16px/2px (legacy 14px/5px); legacy icon opacity .3/.5/.8/1; `@media print` hide; `.AutoCompleteItem` 36px box, 12px bold/16px, colours, `.isSelected` `hsl(220,45%,97%)`/`#464b53`; `.AutoCompleteItem-AI` gradient `96.61deg #d8abed→#e8b2b6`; `.AutoCompleteList` paddings and divider `6.5px 0 1.5px`; `.SearchHistory*` (padding, item box, colours, divider `6.5px 0 4.5px`); `.AssistedSearch` + `p` (12px/20px, top 3px); `.Snippet-highlight` colours; `.SearchShortcuts-*` (header 16px/24px pb 24px; shortcuts `flex:2; height:calc(100% − 16px)`; isScrolled inset shadow; prompt `min-width:9.5rem`; `@container (width < 280px)`); `.AI-stop-button`; `.SemanticSearch-result` padding/height; `.SemanticSearch-result-footer` (border, radius 4px, margin, carbon bg `#2d2f34`, focus rail); citation bubble 9px/14px; `.ThreadList-tab` 22px/6px radius/`#dee1e6`.

JS/worker (via `grep -n` + windows): instant-search debounce 300 ms and no instant search on highlight for Microsoft (359487/359512); history cap 15 (144405); `/`, `mod+/`, `&` registration and `isKnowledgeBase()` guard, `shift+u/s/i/r` + Microsoft exclusion (363761); modifier list (127725) and `QD/QR/Qz` built from `cR.uYk` (359248); tokeniser regex (148249); `_snippetTokenLength` 10/15/26/35 (147643); `DiskSearchLoader._chunkSize = 50` (267975); provider `maxResults` 10 → 100 (Microsoft 10) and pending release 3 / 10 (268154-268163); `toGmail()` `-in:` prefix list (148024, 134312); SSE connect 30 s / heartbeat 6 s / 504 (151262, 151348); Tips table (425331); FTS3/FTS5 schema incl. `tokenize="porter ascii tokenchars '_'"` and `automerge` (worker 39948), default engine `aH = "fts3"` (worker 62876); empty-state strings (357303); `relativeTimestamp = -round((now − ts)·1e6)`, skipped when positive, value trimmed (150721/144430); `"Skip the search. Just ask AI."`, `"Ask Superhuman Go"` (359164/358997); `"Ask a question"` + `tabIndex 1` (354818); ` ⇥ <email>` ghost hint (359521); underlay placeholder `"Search"` (359561); `UpdateSearchHistoryAction` type rule (277359); `older_than` has no `_parseLeaf` case.

### Corrections made (5 wrong claims)

1. **4.3 paste**: `cR.nZv` is `"application/x-superhuman-search-query"` (127703), not the plain-text type; `onPaste` returns early (native paste) when that flavour is absent, and only rewrites the paste when the app itself wrote a `subject:"…"` payload (`CopyThreadSubject`, `.ThreadPane-subject` hover-copy). Open question 6 closed.
2. **4.6 recording**: the spec said `UpdateSearchHistoryAction` is *only* called from the search bar; it is also called from `viewState.showThreadOrFocusPopout` (435029) and `_showThreadForAI` (277530) with the current query — the origin of `"query"` rows. Open question 1 closed; §7 note 9 updated.
3. **4.6 insert rule / open question 3**: `isBefore` is a plain timestamp `<`; the optimistic sort is ascending, so `slice(0,15)` keeps the 15 *oldest* locally (server echo overrides). The "keep the 15 most recent" assumption was wrong as a description of the client code.
4. **3.9 `.isSelected .Snippet-highlight`**: token variant is `var(--origin-color-highlight-pro-default)` for both themes (css 108017), not unconfirmed. Open question 5 closed.
5. **3.4 fill row**: legacy `#000`/carbon `#fff` belongs to the base icon; `.isInboxZero` legacy is `#fff` in both themes (the spec attached the literals to the wrong branch).

Also tightened: 4.8 filter-tab names (`Unread`/`Important`/`Starred`/`No reply`, 362786 — open question 4 closed) and the exact regions where `shift+r` is ignored.

### Gaps filled

- CSS classes from `index/css_classes.txt` with this subsystem's prefixes that were missing: `SearchBar-checkbox` (3.1), `AI-stop-button-circle`, `AI-send-button` (+ `.SendArrowCircle`) (3.11), `Snippet-ellipsis` (3.9), `SearchShortcuts-description-wrapper` (3.8), `MultiSelectShortcuts` wrapper padding (2.5/3.8). `SearchHistory-item-ai` carbon legacy literal noted (3.6).
- Classes with similar prefixes judged **out of scope** after inspection: `AutocompleteSliders*` (compose text-prediction debug sliders, page.js 385977), `Snippet{ListItem,Pane,Selector*,Shortcuts-*}` (templates/snippets feature), `MultiSelectShortcuts-{header,subheader,table,shortcut-name}` (multi-select panel).
- Strings from `index/ui_strings.txt`: added `Subject copied to clipboard.`, the adjacent Ask AI availability strings, and an explicit "not this subsystem" row for `Clear search`, `Show/Hide search`, `Search results`, `Enable/Disable Autocomplete`.
- Key combos: `index/key_combos.txt` lists `shift+enter`, `shift+u`, `shift+s`, `shift+i`, `shift+r` (all covered); `/`, `&`, `esc`, `tab`, `enter`, arrows are single tokens the index does not capture — confirmed directly in source instead.

### Remaining open questions

See §8 (5 items): Gmail handling of `older_than:`-style tokens, Microsoft runtime behaviour, purpose of `&`, Ask AI card payload shapes, backend ordering of the echoed history list.
