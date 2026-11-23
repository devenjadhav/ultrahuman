# 06 — Keyboard Shortcuts & Command Palette (⌘K)

Source of truth: `pretty/web_38dcdc18d91b0a52a609.page.js` (build 38dcdc18d91b0a52a609, 2026-11-20) and `pretty/web_style.page.css`. Line references below point into those files. Companion machine-readable file: `docs/spec/shortcuts.json`. Design tokens (`--origin-*`) are defined in `docs/spec/tokens.css`.

---

## 1. Purpose & scope

This document specifies, for a 1:1 clone:

1. The **shortcut engine**: how keys are registered, scoped to focus regions, auto-repeated, and routed (`ShortcutRegistry`, `RegionalShortcuts`, `KeyRepeat`).
2. The **complete shortcut map** (every bound key, by scope), including key-sequence ("g then i") navigation and the "Go to…" hold panel.
3. The **Command palette** (`Command`, `CommandPalette`, `CommandController`): layout, CSS for both themes, input/keyboard behaviour, suggestion assembly, fuzzy scoring (`command-score`), ordering, "last used"/recents, and all nested sub-commands (Label, Move, Remind me/Snooze, Send later, Open, Filter, Spam, Unsubscribe, Move to Important/Other, Use Snippet, Create Snippet, Accounts, Jump to Date, Help/Contact, Invite, Exclude from Auto Bcc, Split Inbox, MCP token, Feature flags, Recover draft, Sensitivity label).
4. The natural-language time parser used by Remind me / Send later / Jump to Date.
5. The **Shortcuts help panel** (`?`), the **Multi-select shortcuts panel** and the **Go to… panel**.
6. Key chip component (`Key`, `KeyCode`, `KeyHint`) and hint tooltips that teach shortcuts.

Out of scope (own specs): rich-text editor formatting commands beyond their key bindings, Search bar, Snippets editor, Calendar week view internals, Ask AI sidebar.

Platform note: "mod" = ⌘ on macOS, Ctrl elsewhere. "ctralt" = Ctrl on macOS, Alt elsewhere (`EventCompatibility.getCtraltKey()`, page.js:138889). On ChromeOS account switching uses plain `ctrl+N`.

---

## 2. Component / DOM tree

### 2.1 Command palette (`CommandController` → `Layer target="modal"` → focus region `COMMAND`)

```
div#command-{performance.now()}.Command.Command-font-{operator|supersans|supersans-mono}.Command-{TYPE}[.Command-hide-input][.Command-hasFooter][.Command-tutorial-background]
└─ div.Command-inner                                  (680px card)
   ├─ div.Command-header
   │  ├─ (icon).Command-header-icon                   (20×20, MigratedIcon or legacy bg-image)
   │  └─ div.Command-header-text                      ("Superhuman Command" / sub-command prompt)
   ├─ div.Command-body
   │  ├─ div.Command-input-container                  (flex row-reverse; hidden when hideInput)
   │  │  ├─ div.Dropdown[.Dropdown-open][.Dropdown-disabled][.Dropdown-flash]   (only Remind me / Send later)
   │  │  │  ├─ div.Dropdown-button-wrapper > span.Dropdown-button > text + div.Dropdown-button-arrow > svg
   │  │  │  └─ div.Dropdown-menu > a.Dropdown-menu-item[.Dropdown-menu-item-highlighted] > span.Dropdown-menu-item-text
   │  │  └─ div.Command-input-inner-container
   │  │     └─ div.Command-input-text-wrapper
   │  │        ├─ input.Command-input[.gradientText]  (type=text, spellcheck=false)
   │  │        └─ div.Command-input-text-hint         (tutorial only) > span.hidden + span.purple-text
   │  └─ SimpleBar.Command-suggestions                (scroll area, showOutline)
   │     └─ a.Command-item.Command-item-{id}[.Command-item-active][.Command-item-inert][.Command-highlight-shortcuts]  ×N
   │        ├─ .Command-item-meta-left                (icon 20×20)  |  span.Command-item-meta-left.Command-icon-background[.user-account-icon-*]  |  div.Command-item-profile-icon-wrapper
   │        ├─ span.Command-item-title[.hasDescription]   (may contain span.KeyHint > span.KeyHint-inner)
   │        ├─ span.Command-item-description            (optional)
   │        └─ span.Command-item-meta-right
   │           ├─ div.Command-item-tick                 (when inUse)
   │           └─ span.Command-item-sideTitle | span.Key.Key-inner… ×keyCode.length
   └─ div.Command-footer                               (optional)
      ├─ div.Command-break
      └─ div.Command-item[.Command-item-active][.Command-item-inert] > (.Command-item-meta-left) + span.Command-item-title
```

(page.js 343661–343760, items 343528–343600.)

### 2.2 Shortcuts help panel (`ShortcutsHelpController` → focus region `SHORTCUTS_HELP`)

```
div.ShortcutsHelp                                     (absolute, right side, full height)
└─ div.ShortcutsHelp-inner
   ├─ div.ShortcutsHelp-header
   │  ├─ div.ShortcutsHelp-input-container > input.ShortcutsHelp-input[placeholder="Search"]
   │  └─ button.ShortcutsHelp-close[aria-label="Close"] > Icons.close()
   ├─ div.ShortcutsHelp-header-gradient[.show]        (scroll shadow)
   └─ SimpleBar.ShortcutsHelp-column
      └─ div ×section
         ├─ span.ShortcutsHelp-subtable-title         ("Actions", "Navigation", …)
         └─ table.ShortcutsHelp-subtable-table > tbody > tr.ShortcutsHelp-shortcut-row[.ShortcutsHelp-shortcut-row-highlighted]
            ├─ td > span.ShortcutsHelp-shortcut-name
            └─ td > span.Key.Key-shortcutsPane[.Key-shortcutsPane-highlighted][.Key-sequence-divider] > span.Key-inner  ×tokens
```

(page.js 389620–389680.)

### 2.3 Multi-select / Go-to panels (right pane)

```
div.MultiSelectShortcuts
├─ div.MultiSelectShortcuts-header > span            ("Shortcuts" | "Go to…")
└─ table.MultiSelectShortcuts-table > tbody
   ├─ tr.MultiSelectShortcuts-subheader > td > span  ("Navigation" / "Actions")   — multi-select panel only; the Go to… panel (GoMenu, page.js 421480) renders no sub-header rows and clicking anywhere in it runs ClearSelectedThreadsAction
   └─ tr(.MultiSelectShortcuts-shortcut-row) > td > span.MultiSelectShortcuts-shortcut-name + td > span.Key.Key-shortcutsPane…
```

### 2.4 Key chip

```
span.Key[.Key-shortcutsPane][.Key-shortcutsPane-highlighted][.Key-sequence-divider][.Key-footer][.Key-compose-form][.Key-status-bar]… > span.Key-inner
div.KeyCode[.KeyCode-leftAlign][.inline] > div.KeyCode-text + div.KeyCode-keys > span.Key…
```

`components_key` (page.js 205120–205160) normalises the label: single character → upper-case; `shift|tab|enter|esc|escape` → lower-case; `I`→`i`; `then` → `Key-sequence-divider`; then `replacePlatformSpecificKeys`: `mod|⌘|cmd|command` → `⌘` (mac) / `ctrl`; `alt|option` → `option`/`alt`; `ctrl|control` → `control`/`ctrl`; `ctralt` → `control`/`alt`; `backspace` → `delete`/`backspace`; `delete` → `forward delete`/`delete`. Boolean props map 1:1 to variant classes: `shortcutsPane, shortcutsPaneHighlighted, settingsModal, snippetsHint, quickTipsBar, statusBar, footer, composeForm, tutorial, tutorialBar, alertText, confirmAction, labelSwitcher, snippetHelp, threadStatus, aiTriageSummary, smartLink` → `Key-*` (styles in §3.4 and §3.7.3); `isKeyPressed` → `Key-pressed` (no CSS rule exists and no caller passes it). `key_code` emits `div.KeyCode-text` + `div.KeyCode-keys` (lower-case k) and adds `KeyCode-leftAlign` only when `leftAlign` **and** macOS.

---

## 3. Visual spec

Fonts: "Superhuman Operator Mono Book" is the palette's default monospace; the `Command-font-supersans` / `Command-font-supersans-mono` modifiers (LaunchDarkly flag `COMMAND_K_FONT`, dev commands "Developer: Change CMD+K Font: …") swap to Adelle/SuperMailSans or "SuperSansMail Mono". Theme columns: **Snow** = `.Theme-snow` (legacy light), **Carbon** = `.Theme-carbon` (legacy dark), **Origin** = `.Theme-light` / `.Theme-dark` (token-based; same token, value differs per theme). The palette card is always dark regardless of theme.

### 3.1 Palette container (css 143983–144300)

| Selector | Property | Snow | Carbon | Origin (light/dark) |
|---|---|---|---|---|
| `.Command` | color / position | `#fafafa`; `position:absolute; inset:0; display:flex; justify-content:center; align-items:flex-start; z-index:3004`; `@media print {display:none}` | same | same |
| `.Command-inner` | background | `#1a1a1a` | `#686d77` | `var(--origin-color-background-dark-default)` |
| `.Command-inner` | border-radius | `4px` | `4px` | `var(--origin-radius-large)` |
| `.Command-inner` | box-shadow | `0 15px 25px 0 rgba(0,0,0,.1), 0 19px 45px 0 rgba(0,0,0,.3)` | `0 15px 50px 0 rgba(0,0,0,.7), 0 19px 90px 0 #000, 0.15px 0.5px 0 0 rgba(255,255,255,.1) inset` | as Snow |
| `.Command-inner` | box | `width:680px; max-height:100%; overflow:hidden; padding-top:16px; position:relative; top:calc(50% - 199px)` | | |
| `.Command-header` | | `margin:0 36px; padding-bottom:16px; box-shadow:inset 0 -1px 0 hsla(0,0%,100%,.1); position:relative; z-index:1` | | |
| `.Command-hide-input .Command-header` | | `margin-bottom:8px` | | |
| `.Command-header-text` | font | Adelle 14px/20px normal (SuperMailSans in Origin; `calc(14px + 1px)` at 1dppx); `opacity:.7; position:relative; top:3px; margin-left:33px` | | |
| `.Command-header-icon` | | `height:20px; width:20px; position:absolute; top:1px` (legacy themes: `opacity:.7`, white SVG bg-image centred) | | |
| `.Command-input-container` | | `display:flex; flex-direction:row-reverse; height:32px; margin:24px 0; opacity:1; transition:opacity .15s ease .1s` | | |
| `.Command-hide-input .Command-input-container` | | `height:0; margin:0; box-shadow:none` | | |
| `.Command-body` | | `transition:transform .25s ease` | | |
| `.Command-input-inner-container` | accent bar | `box-shadow:inset 3px 0 0 #aeb1dd` | `#aeb1dd` | `inset 3px 0 0 var(--origin-purple-30)` |
| `.Command-input-inner-container` | | `padding:0 36px; flex-grow:1` | | |
| `.Command-input` | font | Operator Mono Book 21px/28px, `letter-spacing:-0.0225em` (−0.01em at 1dppx); supersans: 21px/32px | | |
| `.Command-input` | color | `hsla(0,0%,100%,.9)` | `hsla(0,0%,100%,.9)` | `var(--origin-color-text-light-default)` |
| `.Command-input` | | `background:transparent; border:0; position:relative; top:4px; width:100%` | | |
| `.Command-input::placeholder` | | `color:hsla(0,0%,100%,.3); transition:color 150ms ease` | | |
| `.Command-input::selection` | | `background:rgba(114,192,234,.996)` | | |
| `.Command-input.gradientText` | nudge text | `-webkit-background-clip:text; background:linear-gradient(90deg, rgb(142,165.9,255) 0%, rgb(255,188,212.5) 25%, rgb(142,165.9,255) 75%, rgb(255,188,212.5) 100%); background-size:400% 400%; animation:Command-gradient 5s linear infinite` (`0%{background-position:100% 50%} 100%{0% 50%}`) | | |
| `.Command-suggestions` | | `transform:translateZ(0); max-height:244px` (`.Command-SNOOZE`: `224px`) | | |
| `.Command-tutorial-background` | | `background:#fff url(tutorial-cmd-background.png) cover` | | `var(--origin-color-background-base-default)` |

### 3.2 Suggestion rows (css 144303–144770)

| Selector | Property | Value |
|---|---|---|
| `.Command-item` | layout | `display:flex; min-height:60px; padding:20px 36px; margin-bottom:-8px; color:hsla(0,0%,100%,.5); cursor:pointer` |
| `.Command-item:last-child` | | `margin-bottom:8px` |
| `.Command-item.Command-item-active` | | `color:hsla(0,0%,100%,.9); background-color:hsla(0,0%,100%,.1)`; `.Command-item-meta-left{--origin-color-icon-base-default:var(--origin-neutral-20)}` (legacy: `opacity:1`); `.Command-item-description{color:hsla(0,0%,100%,.7)}` |
| `.Command-item.Command-item-inert` | | `cursor:default` |
| `.Command-item-title` | font | Operator Mono Book 16px/20px, ls −0.0225em; `position:relative; top:1px`; supersans 16px/20px top 2px |
| `.Command-item-title` | clamp | `overflow:hidden; text-overflow:ellipsis; flex:2 1 auto; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; max-height:40px` |
| `.Command-item-title.hasDescription` | | `flex:0 1 auto; display:inline; margin-right:28px; white-space:nowrap` |
| `.Command-item-description` | | Operator Mono 14px/20px; `white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:hsla(0,0%,100%,.35); position:relative; top:1px; flex:1 99999999999 auto` |
| `.Command-item-meta-left` | | `width:20px; height:20px; position:relative; top:1.5px; margin-right:13px; flex:0 0 auto` (legacy: `top:2px; opacity:.7; transition:opacity 200ms; background-repeat:no-repeat`) |
| `.Command-item-profile-icon-wrapper` | | `margin-left:-2px; margin-right:10px`; `text{fill:#27292d; font-weight:bold}`; Origin `.Icon-text{fill:var(--origin-color-icon-light-default)!important}` |
| `.Command-icon-background` | avatar | `width:24px; height:24px; margin-top:-2px; padding-top:2px; margin-left:-2px; margin-right:10px; background:center/cover; border-radius:50%; opacity:1; text-align:center`; `span` Adelle 12px bold lh16 `color:#27292d; top:3px`; `.user-account-icon` adds `border:2.5px solid` in the account colour (`-thistle #c4bbd3`, `-orchid #e4cde0`, `-bubblegum #efcbe9`, `-sea`, `-water`, `-shell`, `-woods`, `-grass`, `-leaf`, `-wine`, `-blush`, `-honey`; css 146095–146235) |
| `.Command-item-sideTitle` | | Operator Mono 14px/20px; `white-space:pre; margin-left:32px; position:relative; top:1px` |
| `.Command-item-meta-right` | | `flex-shrink:0; margin-left:12px`; child `.Key{position:relative; top:2px; flex:0 0 auto}` |
| `.Command-item-tick` | | 14×11 white check SVG (data URI); `position:relative; top:6px; display:inline-block`; `+ .Key{margin-left:8px}` |
| `.Command-highlight-shortcuts .Command-item-meta-right .Key` | tutorial | `color:hsla(0,0%,100%,.9); background:hsla(0,0%,100%,.3)` (carbon `#555b64`; origin `var(--origin-color-background-key-default)`); `animation:Command-breathe ease-in-out .4s infinite alternate` (`opacity .3→1`) |
| `.Command-footer .Command-item` | | `min-height:52px; padding:19px 36px 20px`; `.Command-item-meta-left{margin-left:1px; margin-right:12px}` |
| `.Command-footer .Command-break` | | `height:1px; margin:0 36px; background:#fff; opacity:.1` |
| `.Command-input-text-hint` | tutorial ghost text | same font as input; `color:hsla(0,0%,100%,.5); position:absolute; left:0; top:4px; pointer-events:none; user-select:none`; `.purple-text{color:#aeb1dd}` (origin `var(--origin-purple-30)`); `.hidden{opacity:0}` |
| `.Command-item-title .KeyHint` | inline key in hint row | bg `hsla(0,0%,100%,.15)` / carbon `#555b64` / origin `var(--origin-color-background-key-default)`; `border-radius:3px; display:inline-block; max-height:18px; min-width:19px; padding:1px 5px 5px 5px; text-align:center; position:relative; top:3px; margin-left:-2px`; `.KeyHint-inner` Adelle 14px bold lh24 `top:-3px` |

### 3.3 Dropdown ("if no reply / regardless") (css 143734–143940)

| Selector | Value |
|---|---|
| `.Dropdown` | `position:relative; top:10px; z-index:2`; in palette `margin-right:36px` |
| `.Dropdown-button-wrapper` | `text-align:right` |
| `.Dropdown-button` | Operator Mono 14px/20px ls −0.0225em; `position:relative; top:2px; cursor:pointer; opacity:.5; transition:opacity 150ms ease; padding-bottom:2px`; `:hover{opacity:1}` |
| `.Dropdown:focus:not(.Dropdown-disabled) .Dropdown-button, .Dropdown-open .Dropdown-button` | `box-shadow:0 2px var(--origin-color-border-base-active)` (legacy `#aeb1dd`); `opacity:1` |
| `.Dropdown-flash .Dropdown-button` | `opacity:1; transition:none` (50 ms flash after `cycle()`) |
| `.Dropdown-disabled .Dropdown-button` | `cursor:default` |
| `.Dropdown-button-arrow` | `display:inline-block; height:7px; margin-left:6px`; `svg{display:block; margin-top:-5px}` (legacy 0); stroke `#fff` |
| `.Dropdown-menu` | `background:#fff; display:none; padding:8px 0; margin-top:8px`; `.Dropdown-open &{display:block}` |
| `.Dropdown-menu-item` | `color:rgba(0,0,0,.4); cursor:pointer; display:block; height:32px; padding:0 16px; white-space:nowrap; text-align:right` |
| `.Dropdown-menu-item-text` | Operator Mono 14px/28px; `top:2px` |
| `.Dropdown-menu-item-highlighted` | `background-color:#e4e4e4; color:rgba(0,0,0,.6)` |

### 3.4 Key chip (css 15364–15470, 15866–15990)

| Selector | Snow | Carbon | Origin |
|---|---|---|---|
| `.Key` background | `hsla(0,0%,100%,.15)` | `#555b64` | `var(--origin-color-background-key-default)` |
| `.Key` box | `border-radius:3px; display:inline-block; max-height:18px; min-width:19px; margin-left:4px; padding:1px 5px 5px 5px; text-align:center` | | |
| `.Key-inner` | Adelle (Origin: SuperMailSans) 12px (13px @1dppx, ls .005em) **bold**, `line-height:12px; position:relative; top:3px; -webkit-font-smoothing:antialiased` | | color `var(--origin-color-text-light-default)` |
| `.Key.Key-shortcutsPane` (also `-settingsModal`, `-snippets-hint`, `-quick-tips-bar`, `.backtick-popup`, `-ai-triage-summary`, `-smart-link`, `.KeyCode.blue .Key`) | bg `#abb7c5`; color `#fff` | bg `#555b64`; color `hsla(0,0%,100%,.8)` | bg `var(--origin-color-background-key-default)`; color `var(--origin-color-text-light-default)` |
| same | `transition:background-color .3s ease, color .3s ease; position:relative; top:3px`; inside `.MultiSelectShortcuts` → `top:2px` | | |
| `.Key.Key-sequence-divider` ("then") | `padding:0; background:transparent`; `.Key-footer` variant color `#ebeef2` / carbon `#18191b` | | |
| `.Key.Key-status-bar` | `margin-top:1px; max-height:19px`; inner `top:-2px` | | |
| `.Key.Key-tutorial` | `padding:4px 6px 2px; margin-left:1px; margin-right:1px`; Adelle 12px weight 600 `line-height:12px; top:0`; `.Key-inner{color:#fff}`; `.enter{padding-top:4px; animation:Key-breathe ease-in-out .4s infinite alternate}` | | |
| `.KeyCode` (css 16280–16330) | `.inline{display:inline-flex; margin-right:4px; position:relative}` with `.inline .Key-inner{top:-3px}`; `.KeyCode-leftAlign{flex:none}` (added on mac only) and `.KeyCode-leftAlign .KeyCode-text{width:70px; flex:none}`; `.KeyCode-text{margin-right:10px}`; `.KeyCode-text,.KeyCode-keys{flex:0 0 auto; white-space:nowrap; min-width:0}`; `.KeyCode:first-child{margin-top:0}`; `.KeyCode-clearance{margin-top:6px; min-height:18px}`; `.HintTooltip .KeyCode-keys{display:flex}`. **Dead selector:** `.KeyCode.KeyCode-leftAlign .KeyCode-Keys{width:110px}` (capital K — page.js only ever emits `KeyCode-keys`) | | |

### 3.5 Shortcuts help panel (css 188971–189455)

| Selector | Snow | Carbon | Origin |
|---|---|---|---|
| `.ShortcutsHelp` | `position:absolute; top:0; bottom:0; right:0; display:flex; justify-content:center; align-items:center` | | |
| `.ShortcutsHelp-inner` | `width:clamp(260px, 423px, 24.47vw + 33*(1440px - 100vw)/480); min-width:260px; max-width:423px; height:100%; padding:0 2rem; box-shadow:0 0 30px rgba(0,0,0,.15); background:#fff` | bg `#18191a` | bg `var(--origin-color-background-base-default)` |
| `.ShortcutsHelp-header` | `margin:28px 0 24px 0` | | |
| `.ShortcutsHelp-input-container` | `height:28px; margin-left:-2rem; width:100%; border-left:3px solid var(--origin-color-border-base-active)` (legacy: `box-shadow:inset 3px 0 0 #aeb1dd; border:none`) | | |
| `.ShortcutsHelp-input` | `width:calc(100% - 3rem); margin-left:2rem`; Adelle 16px/24px normal; `top:4px; background:transparent; border:0`; color `rgba(0,0,0,.8)` | `hsla(0,0%,100%,.8)` | `var(--origin-color-text-base-default)` |
| `.ShortcutsHelp-input::placeholder` | `rgba(0,0,0,.55)` | `hsla(0,0%,100%,.5)` | `var(--origin-color-text-base-subdued)` |
| `.ShortcutsHelp-input::selection` | `#b4d5fe` | `#b4d5fe` | `var(--origin-color-select-fill-default)` |
| `.ShortcutsHelp-close` | `position:absolute; top:36px; right:2rem; display:flex; width:12px; height:12px; overflow:visible`; `::before{inset:-12px}` hit area; icon fill `#000` (legacy opacity .3 → .5 hover) | `#fff` | `var(--origin-color-icon-base-default)` → hover `var(--origin-color-icon-base-hover)`; `transition:opacity 150ms ease` |
| `.ShortcutsHelp-header-gradient` | `position:absolute; height:8px; margin-bottom:-8px; margin-left:-2rem; width:100%; z-index:1; opacity:0; transition:opacity .6s cubic-bezier(.165,.84,.44,1); background-image:linear-gradient(0deg, transparent, rgba(0,0,0,.05)); box-shadow:0 -1px 0 0 rgba(0,0,0,.05)`; `.show{opacity:1}` | gradient `rgba(0,0,0,.15)`; shadow `0 -1px 0 0 rgba(0,0,0,.04), 0 -0.5px 0 0 hsla(0,0%,100%,.05)` | |
| `.ShortcutsHelp-column` | `position:absolute; left:0; width:100%; height:calc(100% - 80px); display:inline-block; padding-top:4px`; `.simplebar-content-wrapper{overflow:scroll!important}` | | |
| `.ShortcutsHelp-subtable-title` | Adelle 12px **bold** lh20 `top:3px; margin-left:2rem`; color `rgba(0,0,0,.85)` | `hsla(0,0%,100%,.85)` | `var(--origin-color-text-base-default)` |
| `.ShortcutsHelp-subtable-table` | `border-collapse:collapse; white-space:nowrap; width:100%; margin-top:8px; margin-bottom:20px`; `td{height:24px; min-width:158px; display:inline-block}` | | |
| `.ShortcutsHelp-shortcut-row` | `transition:background-color .3s ease`; `td:first-child{margin-left:2rem; width:calc((100% - 2rem)/2)}` | | |
| `.ShortcutsHelp-shortcut-row-highlighted` | `hsl(220,45%,97%)` | `hsla(0,0%,100%,.05)` | `var(--origin-color-fill-active-default)` |
| `.ShortcutsHelp-shortcut-name` | Adelle 12px lh20 `top:3px`; `rgba(0,0,0,.7)` | `hsla(0,0%,100%,.7)` | `var(--origin-color-text-base-default)` |

### 3.6 Multi-select / Go-to panel (css 212780–212900)

| Selector | Value |
|---|---|
| `.MultiSelectShortcuts` | `padding:32px 2rem` |
| `.MultiSelectShortcuts-header` | `padding-bottom:24px`; `>span` Adelle 16px/24px; color `rgba(0,0,0,.8)` / carbon `hsla(0,0%,100%,.85)` / `var(--origin-color-text-base-default)` |
| `.MultiSelectShortcuts-table` | `border-collapse:collapse; white-space:nowrap; width:100%`; `td{padding-top:4px}` |
| `.MultiSelectShortcuts-subheader td` | `padding-top:28px` (first: 8px); `span` 12px bold lh16 `top:1px`; color `rgba(0,0,0,.35)` / `hsla(0,0%,100%,.35)` / `var(--origin-color-text-base-accent)` |
| `.MultiSelectShortcuts-shortcut-name` | Adelle 12px (same colours as help panel name) |

### 3.7 Classes not covered above (added in review)

Reconciled against `index/css_classes.txt`: every `Command*`, `Dropdown*`, `Generic*`, `Key*`, `ShortcutsHelp*`, `MultiSelectShortcuts*` and `SelectionCommand*` class is now described either above or here. `GenericDropdown`, `GenericList` and `DropdownSelector` are shared primitives (full treatment in spec 16 §Dialogs/Primitives); they are **not** parts of the palette — the palette's own dropdown is `.Dropdown` (§3.3).

#### 3.7.1 Palette tutorial overlay (`Command-tutorial-*`; css 144844–145143, page.js 343036–343145)

Shown on demo/FTUE accounts while a tutorial step is active (`UNSUBSCRIBE_COMMAND_STEP`, `Step10`, `Step20`, `Step21`, `SET_REMINDER_COMMAND_*`). On the first keystroke-less state (`done.length === 0`) the palette renders a welcome card instead of a tooltip; later it tethers a hint bubble to the palette card.

| Selector | Value | Role |
|---|---|---|
| `.Command-tutorial-welcome` | `text-align:center; position:absolute; top:calc(50% - 306px)` | welcome card above the palette |
| `.Command-tutorial-welcome .header` | Adelle (Origin: SuperMailSans) 32px (33px @1dppx) weight 600, `line-height:normal`, antialiased | heading row |
| `.Command-tutorial-welcome .header .header-text` | `color:#000; margin-right:7px` (Origin `var(--origin-color-text-base-default)`); legacy Snow/Carbon paint a text gradient `-webkit-linear-gradient(left, #e39cb0, #abcef2, #b690f4)` + `background-clip:text; -webkit-text-fill-color:transparent` | "Welcome to Superhuman Command" |
| `.Command-tutorial-welcome .header .mark-done-header` | 20px weight 400 `color:rgba(0,0,0,.95)` (Origin text-base-default); `.emoji{position:relative; top:3px; margin-left:2px; height:20px; width:20px}` | Step10 second card "Mark Done clears messages without deleting them" |
| `.Command-tutorial-welcome .body` | 16px/24px normal `margin-top:10px; color:rgba(0,0,0,.8)` (Origin `var(--origin-color-text-base-subdued)`); `.body.mark-done{margin-top:6px}` | body copy |
| `.Command-tutorial-tooltip` (class on `Tooltip`, positioned by `Tethered` with `to:"window", pin:true`) | `width:198px; z-index:3005; border-radius:var(--origin-radius-large)` (legacy `4px`); `.wide{width:236px}`; `.footer-only{width:auto}` (set when there is no body text); `.no-animation{animation:none}` | step hint bubble |
| `.Command-tutorial-tooltip .Tooltip-inner` | `padding:12px; background:#46494e` (Origin `var(--origin-color-tooltip-background-default)`) | |
| `.Command-tutorial-tooltip-body` | Adelle 14px/20px normal `top:0; color:hsla(0,0%,100%,.9)` (Origin `var(--origin-color-tooltip-content-default)`); contains inline `Key.Key-tutorial` chips | e.g. 'Type "later" to have this message come back later today.' |
| `.Command-tutorial-tooltip-footer[.no-margin]` | Adelle 12px/15px `color:#b5b6b8` (Origin tooltip-content-default); `margin-top:15px` (`.no-margin` → 0) | "Hit `enter` to continue" (`Key.Key-tutorial.enter` breathes) |
| `@keyframes Command-breathe` | `0%{opacity:.3} 100%{opacity:1}` | shared with `.Command-highlight-shortcuts` (§3.2) |

#### 3.7.2 Controller wrappers and dead CSS

| Class | Where | Notes |
|---|---|---|
| `.CommandController`, `.ShortcutsHelpController` | css 142405/142409 only | wrapper element class names of the two controllers; the only rule is `.MainContainer.has-attachment-preview .CommandController, … .ShortcutsHelpController {display:none !important}` — both are hidden while the attachment preview is open |
| `.ShortcutsHelp-title` | css 189288–189320 | Adelle 21px (22px @1dppx) normal `line-height:32px; position:relative` — legacy panel heading; **not rendered** by the current `ShortcutsHelp` (no occurrence in page.js) |
| `.ShortcutsHelp-subtable-table-wrapper` | css 189370 | `flex:2` — **not rendered** by page.js |
| `.Dropdown-role` | css 86290 only | `.GenericDropdown-items-list-tooltip:has(.Dropdown-role){min-width:150px}` (team-role picker); page.js never emits `Dropdown-role` — inactive |
| `.KeyCode-Keys` | css 16296 | capital-K dead selector (see §3.4) |
| `.Key-pressed` | page.js 205152 | emitted for `isKeyPressed` but never passed and has no CSS |

#### 3.7.3 Remaining `Key` variants (css 15519–16160, 17558, 185763, 215238, 217529)

All variants keep the base `.Key` box (§3.4) and recolour: Snow `#abb7c5` / Carbon `#555b64` / Origin `var(--origin-color-background-key-default)`, text `#fff` / `hsla(0,0%,100%,.8)` / `var(--origin-color-text-light-default)` unless stated.

| Class (prop) | Used by | Extra styles |
|---|---|---|
| `.Key.Key-alert-text` (`alertText`) | alert/dialog copy: welcome dialog "If you ever need anything, hit ⌘ K" (page.js 273362), undo-send FTUE (279550), Get-Me-To-Zero "just hit ⌘ K" (377718/377818) | `max-height:none; min-width:18px; height:18px; display:flex; justify-content:center; align-items:center; border-radius:3px; margin:0 1px`; inner Adelle 12px |
| `.Key.Key-confirmAction` (`confirmAction`) | undo-send popup "You can hit Z within 10 seconds to undo send." (279037) | background only (key colours above) |
| `.Key.Key-labelSwitcher` (`labelSwitcher`) | shortcut chips in the LabelSwitcher hover tooltip (`Tethered`, 387573) | `top:-1px; position:relative`; `.Key-sequence-divider.Key-labelSwitcher{background:transparent; color:rgba(0,0,0,.35)}` (Carbon `hsla(0,0%,100%,.45)`, Origin `var(--origin-color-text-base-subdued)`); `.isInboxZero .LabelSwitcher .LabelSwitcher-shortcut .Key-labelSwitcher{background:hsla(0,0%,100%,.15)}` |
| `.Key.Key-threadStatus` (`threadStatus`, always with `shortcutsPane`) | thread-list status/empty-state hints, e.g. Snippets folder "Hit C to create a Snippet!" (357275–357290) | pane variants get `top:-1px`; `.Key-threadStatus .Key-inner{top:1px}` |
| `.Key.Key-snippetHelp` (`snippetHelp`) | no current caller in page.js | pane variants `top:-7px`; `.Key-snippetHelp .Key-inner{top:3px}` |
| `.Key.Key-tutorial-bar` (`tutorialBar`; `renderKeyInline`, 430712; modifiers `is-word` when label > 1 char, `mod-mac`/`mod-windows`/`mod-key` from `renderModKey`, 430724) | tutorial step bar ("Hit esc to go back to the inbox.") | text colour Origin `var(--origin-color-text-base-default)` (not light); `max-height:none; height:21px; width:21px; display:flex; center; border-radius:3px; margin:0 1px; padding:0 6px`; inner Adelle 14px weight 600 `line-height:14px; display:block; transform:translateY(1.5px)`; `.is-word{width:auto}`; `.mod-windows{top:0}`; @1dppx `.is-word .Key-inner`, `.mod-key .Key-inner{padding-top:1px}` |
| `.Key-knowledge-base-sidebar-shortcut` (className, 424930) | Knowledge Base sidebar shortcut list (`KnowledgeBasePane-keycodes … .KeyCode.blue .Key`) | `top:0` |
| `.Key-snippets-sidebar-shortcut` (className, 427110/427197) | Snippets sidebar shortcut list (`SnippetShortcuts-keycodes … .KeyCode.blue .Key`) | `top:0` |
| `span.KeyGroup` | wraps the two chips of a combo (⌘ + K) in the quick-tips `MessageBar` (332021…) | `.MessageBar-align-center .KeyGroup{margin:0 5px}`; inner `.Key.Key-quick-tips-bar.Key-status-bar{margin:0}`; second chip `margin-left:4px` |
| `span.Keyword` | text spans of the quick-tips bar (331905) | `.MessageBar-align-center .Keyword{margin:0 0 0 5px; color:var(--origin-color-text-light-subdued)}`; `:first-of-type{margin-left:7px}` |
| `.KeyCode.blue .Key` | sidebar shortcut lists (Knowledge Base, Snippets, Search) | same colours as `Key-shortcutsPane` (§3.4); `.MultiSelectShortcuts .KeyCode.blue .Key{top:2px}` |

#### 3.7.4 Text-selection toolbar (`SelectionCommand*`; page.js 322296–322380, css 112698–112770; focus region `SELECTION_COMMAND`)

Floating toolbar shown over a text selection inside a message (positioned `selection.bottom + 31px`, centred; clamped to the message width when flag `AI_HIGHLIGHT_SUGGESTIONS`). Not covered by any other spec, listed here because it is a command surface.

```
div.SelectionCommand.SelectionCommand-ai            (region SELECTION_COMMAND, actsOnSelection)
├─ button "Copy for Linear"                         (Superhuman employees only)
├─ span.SelectionCommand-separator " · "
├─ button.SelectionCommand-quote-button "Quote" > span.SelectionCommand-quote-keys > Key(enter) · Key(R) · Key(F)   (hidden on read-only shared drafts)
├─ button "Comment"                                 (multiplayer/team accounts)
├─ button.SelectionCommand-ai-button > sparkle icon 12×12 + "Ask AI"
├─ button "Translate"
└─ button "Create event"
```

| Selector | Value |
|---|---|
| `.SelectionCommand button` | Adelle (Origin SuperMailSans) 12px (13px @1dppx) **bold** `line-height:16px`; `color:#fff` (Carbon `#000`; Origin `var(--origin-color-text-light-default)`); `margin:-6px -7px -3px; padding:6px 7px 3px; opacity:.6; cursor:pointer; border-radius:3px`; `:hover, .isSelected{opacity:1}` |
| `.SelectionCommand-ai` | `display:flex; align-items:center; gap:0`; its buttons `margin:0; padding:4px 4px; white-space:nowrap` |
| `.SelectionCommand-ai .SelectionCommand-ai-button` | `display:flex; align-items:center; gap:4px`; `svg{flex-shrink:0; position:relative; top:-1px}` |
| `.SelectionCommand-quote-keys`, `.SelectionCommand-separator` | plain spans (no dedicated CSS rules); separator text is `" · "` |

#### 3.7.5 Shared primitives referenced by this subsystem (summary; full spec in 16)

| Component | Role | Key styles |
|---|---|---|
| `GenericDropdown` (page.js 296566–296662; css 83379–83700) | `<button>` form select used in settings/split-inbox/team dialogs. Keyboard: `Enter`/`space` open or select, `ArrowDown`(+`j`/`n`) / `ArrowUp`(+`k`/`p`) move (letters disabled when the field is typeable), `Backspace`/`Delete` clear last multi-value, `Esc` closes; mouse highlight only while `mouseTracker.isMouseMoving`. Classes: `-value`, `-placeholder`, `-selected-value`, `-multi-select`, `-multi-select-value`, `-selected-value-multi`, `-multi-select-separator`, `-close-button`, `-icons-container`, `-dropdown-button`, `-items-list-tooltip`, `-scrollbar`, `-item-row.GenericDropdown-row-{i}[.selected][.is-disabled]`, `-item-row-value`, `.has-multi-select-items` | `width:100%; --generic-dropdown-vertical-padding:8px` (4px with multi-select items); `display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(0,0,0,.09)` (Origin `var(--origin-color-border-base-default)`); `:focus` border `#aeb1dd` / `var(--origin-color-border-base-active)` (legacy also `box-shadow:0 1px 0 #aeb1dd`), `transition:box-shadow 100ms`; `:disabled{opacity:.3; color:rgba(0,0,0,.4)}`; `-dropdown-button{height:16px; margin-left:4px}` fill `rgba(0,0,0,.3)` / `var(--origin-color-text-base-accent)`; items tooltip `.Tooltip-inner` Adelle 12px/16px `padding:8px 0; background:#fff` (Origin `var(--origin-color-background-base-default)`); `-item-row{padding:10px 16px}`, `.selected{background:hsl(220,45%,97%)}` (Origin `var(--origin-color-fill-active-default)`), `.is-disabled{opacity:.4}`; `-placeholder` `rgba(0,0,0,.4)`, `-selected-value` `rgba(0,0,0,.9)`, `-item-row-value` `rgba(0,0,0,.5)`; `-multi-select-value{border-radius:4px; color:rgba(0,0,0,.55)}`; separator `margin:0 4px` |
| `GenericList` (`generic_list({title, options, onSelect, onClose})`, page.js 374221; css 170357–170570) | small titled popover menu (auto-label / AI prompt menus). Classes: `-title` (+ `-close`), `-content`, `-content-item[.disabled]`, `-divider` (`<hr>` when `option.hasDivider`), `-ai-prompt`, `-ai-prompt-description`, `-ai-prompt-tooltip` | `background:#fff` (Origin `var(--origin-color-background-elevated-default)`); `border-radius:6px; padding:8px 0; box-shadow:0 5px 30px 0 rgba(0,0,0,.08)`; `-title{padding:8px 20px; display:flex; justify-content:space-between; align-items:center}` span Adelle 12px weight 600 lh16 `top:1px`; `-close` legacy 12×12, `cursor:pointer`; `-content-item{padding:8px 20px; cursor:pointer}` span 12px/16px `color:rgba(0,0,0,.4)` (Origin `var(--origin-color-text-base-subdued)`), `:hover{background:#f2f4fa}` (Origin `var(--origin-color-fill-active-default)`), `.disabled{cursor:default; opacity:.5}`; `-divider{margin:8px 0 7px; border-bottom:1px solid rgba(0,0,0,.085)}` (Origin `var(--origin-color-border-base-subdued)`); `-ai-prompt-tooltip{width:312px}` |
| `DropdownSelector` / `HierarchicalDropdownSelector` (page.js 228330 / 239934; css 22875–23190, 28819–29030) | inline "value ▾" selector used by compose header fields, calendar create and settings (`-button[.isClickable][.keyboard-focused][.keyboard-focus-unsupported]`, `-default-value`, `-left-icon[.sensitivity-label-shield-icon]`, `-dropdown-button[.DropdownSelector-dialog][.DropdownSelector-button-show-carrot]`) | `-button` Adelle 14px **bold** lh20 `top:3px; color:rgba(0,0,0,.75)`; `-left-icon{display:flex; align-items:center; margin-right:6px}`; `-dropdown-button{width:16px; margin-left:4px; opacity:0; transition:150ms ease; display:flex; center}` → `opacity:1` on `-button:hover`/`:focus` or with `.DropdownSelector-button-show-carrot` (legacy `.5`) |


---

## 4. Behaviour & interactions

### 4.1 Shortcut engine

**`ShortcutRegistry`** (page.js 434660) wraps Mousetrap (`egX()`):
- `bind(key, action, cb)`: one Mousetrap binding per `(action, key)`; callbacks stored newest-first (`unshift`) and all are invoked. `action` is `"keydown"` or `"keyup"`.
- `_handleKeySequence`: skips if the same native event was already handled via `stopPropagationAndHandle`; sets `event.registryKey = key`; special-case `shift + keyCode 55 + key "/"` → treated as `"/"`; calls `preventDefault()` if `preventDefault(key)` was registered for that key (globally registered for `mod+s` and `mod+shift+h`, page.js 431500).
- `cleanup()` resets Mousetrap.

**`RegionalShortcuts(viewState)`** (page.js 230161):
- `inRegion(...regions)` → builder `{ shortcut(keys, cb), shortcutRepeater(keys, handler), command(cmd), withMessageId(id), preventDefault(key), updateShortcuts() }`.
- Region check (`_regionCheck`): false if `tree.shortcuts.disabled`; `GLOBAL` always true; otherwise active focus region (`viewState.activeFocusRegion()`) must equal one of the regions (strings) or match (`RegExp.test`) one of the regex regions (`RECIPIENT_LIST /^RECIPIENT-LIST/`, `TEXT_FORMATTER_LINK_INPUT`, `TEXT_FORMATTER_COLOR`, `TEXT_FORMATTER_AI_PROMPT`, `IMAGE_RESIZER`, `CALENDAR_CREATE /^CALENDAR_CREATE/`…). With `withMessageId`, additionally the focused message must match.
- `_shortcut`: `"esc"`/`"escape"` also binds **backtick `` ` ``** and, on mac, **`ctrl+[`**. Handler: ignore if target is inside `#engagement-container` (vendor widget); if the target is not editable and the event is an OS auto-repeat (`event.repeat`) → `preventDefault` and ignore (plain shortcuts never auto-repeat; use `shortcutRepeater`); ignore if `defaultPrevented`; log `ui.shortcut_invoke {region, actual_key, key, is_bad_match}`; call cb.
- `ctralt` in a key string is replaced by `ctrl` (mac) / `alt` (others).
- `shortcutRepeater(keys, fn | {start, repeat, stop, delay, throttle, failsafe})` uses **`KeyRepeat`**: `start` on keydown, first `repeat` after `delay` 250 ms, then every `throttle` 65 ms, terminated on keyup (bound for both the full combo and the bare key) or failsafe 2000 ms. Used for j/k, arrows, page keys, tab across splits.
- `command(cmd)`: registers a palette command object and binds its keys (unless `doNotBindKeys`). `enableShortcutWithinCommand` extends the region list with `COMMAND` so the key also works while the palette is open. `getKey()` allows dynamic keys (`updateShortcuts()` rebinds). Each RegionalShortcuts instance `unshift`s its command list into `viewState.regionalCommands` (most recently mounted component's commands come first).
- Focus regions (`cR.L_W`, page.js 127233): `THREAD_LIST, THREAD_LIST_HEADER, AI_HOMEPAGE, SEARCH_BAR, THREAD_MESSAGES, THREAD_MESSAGES_HEADER, THREAD_MESSAGES_NEW_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, ACTION_PANE, READ_ONLY_SNIPPET, COMMENT_INPUT, COMPOSE_FORM, POP_OUT_COMPOSE_FORM, RECIPIENT_LIST*, TEXT_FORMATTER_*, IMAGE_RESIZER*, COMMAND, DIALOG, ALERT, LABEL_SWITCHER, ATTACHMENT_PREVIEW, SHORTCUTS_HELP, SEE_YOUR_WEEK(_SIDEBAR…), CALENDAR_CREATE*, CRM_CONTACT_FORM, AUTO_RESPONSES, AI_AGENT, SIDEBAR_AI_AGENT, SEMANTIC_SEARCH_RESULT, SELECTION_COMMAND, DROPDOWN, GLOBAL` (`SELECTION_COMMAND` = the text-selection toolbar in thread messages, §3.7.4; page.js 127334).

**Command object shape** (all optional unless noted):

| Field | Meaning |
|---|---|
| `id` (string, `cR.Lok.*`) | de-dup key; also yields class `Command-item-{id}` |
| `title` / `getTitle()` | row text |
| `aliases` / `getAliases()` | alternate phrases; matched alias shown as `Title (Alias)` unless in `excludeAliasFromTitle` |
| `groupIncludeAliases` | weak aliases (score halved) |
| `operativeWord` | boosts/orders when the query contains this word; exact match doubles score |
| `key` / `getKey()` | mousetrap string(s) to bind |
| `keyCode` | key chips to display (default: first `key` split on `+`); `"then"` renders as divider |
| `doNotBindKeys` | display only |
| `enableShortcutWithinCommand` | key also active inside palette |
| `defaultScore` / `getDefaultScore(query)` | ordering when query is empty |
| `scale` | multiplier on fuzzy score |
| `follow` / `getFollow()` | id(s) this command must sort **after** |
| `showIf(op, viewState, account)` / `condition()` | visibility |
| `supportsMultipleThreads` | kept when >1 thread selected |
| `icon`, `legacyIcon`, `background{url,color,className}|{color,initial}` | left meta |
| `description`, `sideTitle`, `inUse`, `link` | row extras |
| `action(event, {close, dropdown:{value}, selected:{value, aliasUsed}})` | **required** to be invokable (otherwise row is inert) |

### 4.2 Complete shortcut map

Legend: scope = focus region set. "list" = THREAD_LIST; "thread" = THREAD_MESSAGES(+HEADER, CALENDAR_INVITE, NEW_MESSAGES, AUTO_RESPONSES, ACTION_PANE); "compose" = COMPOSE_FORM/POP_OUT_COMPOSE_FORM/RECIPIENT_LIST/TEXT_FORMATTER_*; "global" = GLOBAL. All keys are mousetrap strings.

#### 4.2.1 Global / app-wide (page.js 431355–432010, 353212)

| Keys | Scope | Behaviour |
|---|---|---|
| `mod+k`, `mod+shift+k` | list, header, AI home, search bar, thread, compose, recipient list, link input, COMMAND, label switcher, SYW, calendar create, CRM form, read-only snippet, comment input, AI agent… | Toggle Command palette (closes if palette open; no-op if another command is open) |
| `esc` (+`` ` ``, `ctrl+[`) | same set | Close open command if query empty |
| `c` | list, header, AI home, thread, read-only snippet (+label switcher when pinned folder nav) | Compose |
| `shift+c` | same | Pop Out Compose |
| `mod+;` | same | Use Snippet (opens Snippets command; also inside palette) |
| `mod+j` | same (not in Snippets folder) | Write with AI (or "Activate Superhuman AI" when AI not enabled) |
| `mod+d` | nearly all content regions | Cycle app focus section (`CycleAppFocusSection`) |
| `mod+s` | same | Share Conversation (single non-draft thread); second `mod+s` = Copy Link to Shared Conversation (display `⌘S then ⌘S`, not bound) |
| `ctralt+1`…`ctralt+9` (ChromeOS `ctrl+N`) | global | Switch to account N |
| `ctrl+0` (mac) / `alt+shift+0` | global | Add new account (SwitchAccounts `newAccount`) |
| `ctrl+/` (mac) / `alt+/` | global (+COMMAND) | Copy Private Link to Current Location |
| `shift+b` | global (chip `shift B` when AI, else `B`) | Create Empty Event |
| `mod+j` | global | Activate Superhuman AI (showIf not yet enabled) |
| `mod+shift+-` / `mod+shift+=` (mac) · `alt+-` / `alt+=` | global | Calendar previous/next day (works from compose) |
| `mod+shift+0` (mac) / `alt+0` | global | Cycle right pane (contact pane → day calendar → activity feed) |
| `b` / `shift+b` | list, header, thread, AI home | Create Instant Event (AI) / Create Empty Event |
| `t` (flag `CREATE_EVENT_BUTTON`) | same | Show calendar today |
| `-` / `=`, `plus` | same | Previous / next calendar day |
| `0` | same | Cycle right pane |
| `2` | same | Open Week (See Your Week, focused today) |
| `mod+l` | global | Telemetry only (`log.press_meta_l`) |
| `ctralt+g`, `ctralt+t`, `ctrl+shift+t` | global (DEV flag) | Baseline grid / Toggle theme / Toggle same-tone theme |
| `?` | THREAD_LIST_HEADER, THREAD_LIST, THREAD_MESSAGES_HEADER, THREAD_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, SHORTCUTS_HELP, AUTO_RESPONSES (only when `!account.canUseAIAgent()`; page.js 389685) | Open Shortcuts help (or AI upgrade dialog) |
| `?`, `mod+shift+?`, `mod+?`, `mod+shift+/` | list/header/AI home/thread/SYW (AI agent accounts) | Ask AI sidebar |
| `mod+shift+?`, `mod+shift+/` | compose, search bar | Ask AI |
| `mod+shift+j` | sidebar AI, list, thread, compose, search bar | New Ask AI Conversation |
| `|`, `ctrl+|` | list, thread | View raw email source |
| `z`, `mod+z` | ALERT (alert with `onUndo`) | Undo; notifications also expose `Undo` with key `z` |
| `mod+shift+z` | THREAD_LIST_HEADER, THREAD_LIST, ACTION_PANE, THREAD_MESSAGES_HEADER, THREAD_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, READ_ONLY_SNIPPET, AI_HOMEPAGE + compose regions (`NotificationsController`, page.js 388837) | **Instant Send**: `_onInstantSend` runs the notification action whose `key === "mod+shift+z"` — the hidden `Instant Send ⚡` action pushed onto the undo-send notification (page.js 279600; only when FTUE `UNDO_SEND` is done, online and not scheduled; `keepOnAction:true`; tooltip "Send message right now" / "Please note: you cannot undo this"). Keyup shows hint `INSTANT_SEND` |

#### 4.2.2 Thread list (`ThreadListShortcuts`, page.js 357676–357700; `ThreadListView` 363758–363806)

| Keys | Behaviour |
|---|---|
| `enter`, `o` | Open highlighted thread |
| `escape`, `backspace` | Back (clear selection / exit search) |
| `up`, `k`, `ctralt+k`, `p`, `ctralt+p` (repeat) | Move up (`k` family is `contained`: no scroll-off) |
| `down`, `j`, `ctralt+j`, `n`, `ctralt+n` (repeat) | Move down |
| `left` | Open label switcher |
| `right` | `_handleRightArrow` (page.js 357959): `preventDefault` only — except with flag `PINNED_FOLDER_NAV` when the label switcher is visible and `leftPane.activePanel === "labelSwitcher"`, then `ToggleLabelSwitcherAction({source:"right_key"})` (closes it). It does **not** open the thread or the action pane |
| `mod+up`, `home`, `g g` | Jump to top |
| `mod+down`, `end`, `shift+g` | Jump to bottom |
| `pageup`, `shift+space` / `pagedown`, `space` (repeat) | Page up / down |
| `a` / `f` / `r` | Reply all / Forward / Reply to highlighted thread |
| `x` | Toggle select highlighted thread |
| `mod+a` | Select all from here |
| `mod+shift+a` | Select all |
| `mod+alt+a` | Deselect all |
| `shift+up`, `shift+k` / `shift+down`, `shift+j` (repeat) | Extend selection up / down |
| `/`, `mod+/`, `&` | Toggle search (not in Knowledge Base) |
| `shift+u` | Filter: Unread |
| `shift+s`, `shift+i`, `shift+r` | Filter: Starred / Important / No reply (not Microsoft; `shift+r` ignored when focus is in thread messages) |
| `mod+c` | Copy message (single-message thread) or conversation |
| `tab` / `shift+tab` (repeat, THREAD_LIST_HEADER/list/AI home) | Next / previous split inbox (`Next Split Inbox` command, chip `tab`) |

Thread list **and** thread pane (region set `list + thread`):

| Keys | Behaviour |
|---|---|
| `e` / `shift+e` | Mark Done / Mark not Done |
| `y` | Remove current label (remove from list) |
| `[` / `]` | Remove label and go to next / previous (Microsoft: "Move to Archive, Next/Previous") |
| `!` | Toggle spam |
| `#`, `del`, `\`, `alt+3` | Toggle trash (`\`/`alt+3` for UK keyboards) |
| `s` | Toggle star (Flag on Microsoft) |
| `u` | Toggle read/unread |
| `shift+m` | Toggle mute (not Microsoft) |
| `i` | Open thread with AI summary / Summarize (AI accounts) |
| `m` | Mute hint (non-team accounts); Comment (team accounts, thread pane) |
| `mod+u` | Unsubscribe |
| `shift+y` | Remove all labels (exact selection; Microsoft → "move" hint; unloaded bulk selection → hint) |
| `h`, `mod+shift+h` | Remind me / Snooze (CommandController opens `SNOOZE`; shows bulk hint when selection not fully loaded) |
| `l` | Label (CommandController; Microsoft without AI → move hint) |
| `v` | Move (CommandController) |
| `mod+o` | Open links & attachments (CommandController; also toggles closed inside the command) |
| `mod+shift+a` | Share Availability |
| `mod+shift+i` | Instant Intro (reply-all with sender moved to BCC) |
| `B` | Create (Instant) Event |

Go-to sequences (`ThreadListView._registerGoToAction`, work in list/header/AI home/label switcher/thread/SYW regions; hide See Your Week first):

| Sequence | Destination |
|---|---|
| `g i` | Home (Inbox / Important) |
| `g o` | Other (Inbox when unified) |
| `g a` | All Mail |
| `g t` | Sent |
| `g e` | Done (archived) |
| `g d` | Drafts |
| `g h` | Reminders |
| `g m`, `g shift+m` | Muted (not Microsoft) |
| `g ;` | Snippets |
| `g !` | Spam / Junk Email |
| `g #` | Trash / Deleted Items |
| `g s` | Starred (not Microsoft) |
| `g u` | Back to thread list from thread pane |
| `g l`, `g f` | Open palette pre-filled with `"go to "` (Label… / Folder…) |

Holding `g` (no modifiers; `ThreadListView._handleKey`, page.js 363666) for **200 ms** sets `tree.goMenu.isVisible=true` → the right pane shows the **Go to…** panel (`GoMenu`, page.js 421480), which **auto-hides after 2400 ms** (`_hideGoMenuTimeout`, page.js 363872). Rows in order (header text `Go to…`; no sub-header rows): `Important|Inbox (G then I)` ("Inbox" when `unifiedInbox`), `Starred (G then S)` (hidden on Microsoft), `Drafts (G then D)`, `Sent (G then T)`, `Done (G then E)`, `Reminders (G then H)`, `Snippets (G then ;)`, `Other (G then O)` (hidden when unified inbox), `All Mail (G then A)`, `Muted (G then M)` (hidden on Microsoft), `Spam|Junk Email (G then !)`, `Trash|Deleted Items (G then #)`. Any other key, any modifier, or a second `g` while the panel is visible hides it. Clicking the panel runs `ClearSelectedThreadsAction`.

#### 4.2.3 Thread pane (`ThreadPaneView._setUpCommands`, page.js 357689–357700 and 431xxx; `ActionPane` 363938)

| Keys | Behaviour |
|---|---|
| `escape`, `backspace` | Back to list (also READ_ONLY_SNIPPET) |
| `a` / `f` / `r` | Reply all / Forward / Reply (focused message); if message is not respondable → focus comment input |
| `enter` | `_handleEnter` (page.js 326349): in THREAD_MESSAGES_NEW_MESSAGES → show new messages; focused message is a read-only shared draft → no-op; focused message **expanded** → focus its existing draft (when the item has a `draftId` and there is no text selection) else start **Reply All**; **collapsed** → `toggleExpand` (chip "Reply All" in help) |
| `shift+n` | Show new messages |
| `mod+u` | Unsubscribe |
| `m`, `mod+shift+m`, `mod+alt+m` | Comment (team) |
| `i` | Summarize / toggle summary |
| `shift+h` | Expand/collapse message header |
| `o` | Expand/collapse current message (cycles) |
| `shift+o` | Expand/collapse all messages |
| `shift+enter`, `shift+a` | Reply All, Pop Out Draft |
| `shift+r` / `shift+f` | Reply / Forward, Pop Out Draft |
| `mod+up`, `home`, `shift+p` | Jump to top |
| `mod+down`, `end` | Jump to bottom |
| `pageup`, `shift+space` / `pagedown`, `space` (repeat) | Page up / down |
| `right`/`left`/`up`,`ctralt+k`/`down`,`ctralt+j` (repeat) | Move focus between messages/links |
| `g g` / `shift+g` | Top / bottom |
| `p`, `ctralt+p` / `n`, `ctralt+n` (repeat) | Previous / next message |
| `tab` | `_handleTab` (page.js 326363): moves focus into the reply area of the focused message — the attached draft (`COMPOSE_FORM`, or `POP_OUT_COMPOSE_FORM` if it is the popped-out draft; scrolls with `FOCUS_COMPOSE_FORM`), else the calendar invite (`THREAD_MESSAGE_CALENDAR_INVITE`) when expanded and focusable, else the first `.AutoResponses-short` chip (AI auto-responses; also for an untouched `AUTO_DRAFT`); read-only snippet → `READ_ONLY_SNIPPET`; with no focused message the last message-pane item is selected first. The help-panel label "Cycle Through Links" is historical — link/attachment cycling lives in the Open command (`mod+o`) |
| `mod+c` | Copy message / conversation contents |
| `mod+shift+o` / `c` / `b` / `s` / `f` | Reply All, Change To / CC / BCC / Subject / From |
| `mod+shift+a` | Share availability |
| `mod+shift+i` | Instant Intro |
| `mod+backspace` | Delete comment (own comment focused) |
| `:` | Add reaction (display only) |
| ACTION_PANE: `enter` back, `right`/`tab` move right, `up`/`down` (+ctralt variants), `k`/`j` | Action pane navigation |

#### 4.2.4 Compose (`ComposeFormController._registerForRegionalShortcuts`, page.js 281374–281900; editor 235740)

| Keys | Command | Notes |
|---|---|---|
| `mod+enter` | Send (title "Save Snippet" in snippet editor); with `sendAndDone` setting both `mod+enter` and `mod+shift+enter` send & mark done | not when focus in link/AI prompt input |
| `mod+shift+enter` | Send & Mark Done | defaultScore 101 when sendAndDone else 92 |
| `mod+shift+z` | Send Instantly (skips undo-send window) | **confirmed**: bound by `NotificationsController` (page.js 388837, regions in §4.2.1), which triggers the hidden `Instant Send ⚡` action of the undo-send notification (`key:"mod+shift+z"`, page.js 279604; tooltip "Send message right now" / "Please note: you cannot undo this"); only available once FTUE `UNDO_SEND` is done, online and not scheduled |
| `mod+shift+l` | Send Later (Schedule) | cycles dropdown inside Schedule command |
| `mod+shift+h` | Remind Me (draft reminder) | cycles dropdown inside Remind command |
| `mod+shift+u` | Attach | |
| `mod+shift+a` | Share Availability | |
| `mod+shift+m`, `mod+alt+m` | Comment | team |
| `mod+;` | Use Snippet | also inside palette |
| `;` | Use Snippet Inline (typing `;` at line start) | enabled in COMPOSE_FORM only via editor |
| `:` | Insert Emoji (display) | |
| `mod+j` | Write with AI | |
| `mod+shift+i` | Instant Intro (cycle introductions) | |
| `mod+shift+,`, `mod+shift+.` | Discard Draft (`EventCompatibility.discardShortcuts`); snippet with changes asks "Discard changes?" | |
| `mod+shift+p` | Pop Out Draft / Pop In Draft | |
| `mod+/` | Pop Out Draft & Search (title "Search" when already popped out) | |
| `mod+s` | Share Draft (key hidden once shared) | team |
| `mod+shift+o`/`c`/`b`/`f`/`s` | Change To / CC / BCC / From / Subject | popped-out compose; From only when >1 alias |
| `B` | Create Event (AI, body non-empty) | |
| `l` / `y` / `shift+y` | Label / Remove from Label / Remove all Labels (draft labels) | bound in THREAD_MESSAGES region |
| `esc` | Escape compose (discard if untouched; closes assistant/dropdowns; respects backtick-as-escape setting) | |
| `mod+shift+-`/`=` (mac), `alt+-`/`=` | Shift date (−1 / +1 day) | |
| `mod+o` | prevented | |
| Editor: `mod+b` Bold, `mod+i` Italics, `mod+u` Underline, `mod+k` Hyperlink, `mod+o` Color, `mod+shift+x` Strikethrough, `mod+shift+7` Numbers, `mod+shift+8` Bullets, `mod+shift+9` Quote, `tab`/`shift+tab` indent/outdent list, `mod+]`/`mod+[` increase/decrease indent, `` ` `` backtick-as-escape (setting), `alt+shift+`` ` insert literal backtick | from ShortcutsHelp "Format" + editor key map | |
| Recipient list (page.js 274131–274151): `left`/`right`, `shift+left`/`shift+right`, `alt+up`/`alt+down` (move recipient), `mod+a`, `mod+z`, `mod+shift+z`/`mod+y` (redo), `mod+c` copy / `mod+x` cut the selected recipient chips (`whenNotEditing`), `escape` | | |
| Colour picker: `left`/`right` (repeat), `mod+left`/`mod+right`, `up`/`down`, `mod+up`/`mod+down`, `tab`/`shift+tab`, `mod+shift+o`/`mod+o` cycle, `esc` revert, `enter`/`space` select | | |

#### 4.2.5 Label switcher, AI home, calendar, misc

| Scope | Keys |
|---|---|
| LABEL_SWITCHER (387264) | `up`,`k`,`ctralt+k`,`p`,`ctralt+p` / `down`,`j`,`ctralt+j`,`n`,`ctralt+n` (repeat); `enter` select; `esc`, `mod+right` close; `right`; `mod+down`,`end`,`shift+j` bottom; `mod+up`,`home`,`shift+k` top; `pagedown`,`space` / `pageup`,`shift+space`; `tab`/`shift+tab` prevented |
| THREAD_LIST_HEADER (362831) | `down`,`j`,`ctralt+j`,`escape` move into list; `enter` click focused; `left`/`right` (repeat) move between tabs / open label switcher; `tab`/`shift+tab` next/prev split |
| AI_HOMEPAGE (354003) | `k`,`up`,`p` / `j`,`down`,`n` (repeat) select task; `escape`,`backspace` back; `e` mark task done; `#` dismiss task; `enter` open; `left` label switcher; `mod+up`,`home`,`g g` / `mod+down`,`end`,`shift+g` |
| SEE_YOUR_WEEK (311469–311500, 301090) | `mod+shift+-`/`=`/`0` prev/next/today week; `mod+shift+a` Share Availability; `m` focus Meet With; `escape` close; calendar create: `mod+enter` Save Event (chip `⌘ Enter`), `mod+shift+,` Discard (chip `⌘ shift ,`), `ctralt+g` dev baseline |
| CRM_CONTACT_FORM (423950) | `esc`, `mod+shift+,`/`.` discard, `mod+enter` save |
| Inbox-zero debug (342480) | `alt+left`/`alt+right`/`alt+down`/`alt+up` |
| Electron app menu (electron_main.js 3947–4098, 4207) | `CommandOrControl+T` New Tab, `+N` New Window, `Shift+CommandOrControl+W` Close Window, `CommandOrControl+W` Close Tab, `+P` Print, `Shift+CommandOrControl+V` Paste and Match Style, `+R` Reload, `CommandOrControl+Shift+]` Next Tab, `CommandOrControl+Shift+[` Previous Tab, `resetZoom`/`zoomIn`/`zoomOut` roles (⌘0/⌘=/⌘-), `Ctrl+Q` Quit (Win/Linux); find-in-page `⌘F` (focus), `⌘G` next, `Escape`/`ctrl+[` close (electron_index.js 9149) |

### 4.3 Command palette state machine

**State** (`viewState.tree.command`): `{ at: performance.now(), type: cR.ZvD.*, initialValue, initialHighlight, draft, onComplete, extraAttributes }`; `{}` = closed. `tree.command.savedQuery = {type, query}`. `CommandController.state = { origin: null | "COMMAND_PALETTE", query }`.

Command types (`cR.ZvD`, page.js 127354): `COMMAND_PALETTE, LABEL, MOVE, SNOOZE, REMINDER, SCHEDULE, OPEN, MARK_SPAM, UNSUBSCRIBE, MOVE_TO_IMPORTANT_OR_OTHER, FILTER, USE_SNIPPETS, CREATE_SNIPPET, SWITCH_ACCOUNTS, RECOVER_DRAFT, SENSITIVITY_LABEL, CHANGE_CALENDAR_DAY, CONTACT_US, CONTACT_US_NEW, INVITE, ADD_TO_AUTO_BCC_EXCLUSIONS, ADD_TO_SPLIT, CREATE_SPLIT, SPLIT_INBOX, GENERATE_MCP_TOKEN, FEATURE_FLAGS, LOAD_BRANCH, LOAD_VERSION, SYNTHETIC_INBOX, AI_HOME_TEST_EMAIL, ADD_CRM_CONTACT_FORM_FIELDS, ADD_HUBSPOT_SEQUENCE, SMART_SEND, FREE_TRIAL_ENDS_AT`.

Transitions:
1. **Open** (`ToggleCommandAction(type, opts)`, page.js 242440): set thread/message id if given; start perf measurement; if no `initialValue` and a saved query exists for this type → `initialValue = saved`, `initialHighlight = true` (text pre-selected so typing replaces it); hide label switcher (except pinned folder nav in list view); `setCommand({...})`; `setFocusRegion(COMMAND)`. `CommandController._open` records `origin = COMMAND_PALETTE` when the palette was already open (sub-command launched from palette) else `null`.
2. **Query change** → `state.query`; `Command` resets `highlighted = 0`.
3. **Esc in input** (`Command._onEscapeInput`): if query non-empty → clear query only. Else if `origin === COMMAND_PALETTE` and current type ≠ palette → reopen palette (back navigation). Else `CommandController` closes (esc only closes when query is empty).
4. **Close** (`_close`): `ToggleCommandAction()` with no type → `setCommand({})`, focus returns to primary region; the current query is saved per type (`setSavedCommandQuery`) so reopening the same command restores it, highlighted. Invoking any suggestion clears the saved query.
5. Clicking outside `.Command-inner` closes (mouse-down and mouse-up both outside); clicking inside refocuses the input. Demo accounts cannot blur the input.
6. Opening a command while threads are drafts: palette-level shortcuts (`l`,`v`,`h`,`mod+o`) are refused when all actionable threads are unsent drafts unless the command `supportsSentDraftThreads` (Open, Snooze) or draft labels are supported (Label).

**Input keyboard** (`Command._onKeyDownInput`): `Enter` invoke highlighted (shift/mod+Enter on a row with `link` → open link instead); `Tab` → if dropdown present and suggestions exist: focus+open dropdown, else invoke; `ArrowRight` at end of text with dropdown → focus+open dropdown; `ArrowUp/Down` (and `mod+up/down`) move highlight with wrap-around; `mod+down` → last, `mod+up` → first; any up/down reveals all suggestions. Highlight includes the footer row as the last index when a footer with an action exists. Hover highlights only when the mouse is actually moving (`mouseTracker.isMouseMoving`). `scrollIntoViewIfNeeded(false)` on keyboard highlight change.

**Suggestion list** initially renders only the first **10** rows (`slice(0,10)`); any arrow key, mouse move or scroll over the list switches to all rows. Scroll container max-height 244 px (≈4 rows of 60 px).

**Dropdown** (`Dropdown`, page.js 343150): `tabIndex=0`; keys inside: `down`/`k` and `up`/`j` cycle highlight (KeyRepeat), `Enter` select, `Tab` close, `Escape` close, `ArrowLeft` → back to input; blur closes. `cycle()` advances to next option and flashes (50 ms). Selecting "KEEP_ON_REPLY" shows hint `REMIND_REGARDLESS`.

**Placeholders / nudges**: empty by default. First-time nudge (`tree.commandNudge`, members since 2025-01-13, not shown before, list non-empty): `FIRST_TIME_COMMAND_OPEN` → placeholder "Try: label, folder, trash, or unread" with animated gradient text; the **App root** sets `tree.commandNudge` 3 s after its own mount (`_commandNudgeTimer`, page.js 431880) and only if `commandNudge` is still `null`. `FIRST_TIME_LEAVING_MESSAGE_VIEW` → "Remember: use ⌘K to perform any action in seconds!" (`ctrl+K` on non-mac). Closing the palette marks `hasShownCommandNudge`. Tutorial (demo account) shows `Type "x" or "y"` and ghost completion text.

**Palette footer** when zero results: inert row "Try: “search”, “remind me”, “sent”". Hint row when query ends with `j` and >1 result: `Hint: hit [control] [J] to move down!` (chips are `KeyHint`).

**Telemetry**: `ui.command_load {value: now-at, type, initial_value}`, `ui.command_invoke {type, input, event, suggestion, highlighted, is_searching}`.

### 4.4 Palette suggestion assembly (`CommandPalette._getSuggestions`, page.js 350020–350110)

Region used for filtering = `focus.primaryRegion` (or `previousRegion` if that was a See-Your-Week region).

1. **Regional commands**: flatten `viewState.regionalCommands`, keep those whose `regionCheck(region)` passes and whose `condition()` (if any) is true.
2. If calendar create/edit is active (`calendarMode` CREATE/EDIT, focus in CALENDAR_CREATE, week view open) → only regional commands that are not GLOBAL; skip 3.
3. Append built-in groups (each gated):
   - `_getAllMessageDefaults` (actionable threads exist, none are unsent drafts, not from pop-out compose): Open Link (`⌘ O`, 1 thread), Print (`⌘ P`, thread pane), Save as PDF (native), Exclude from Auto Bcc, Reply All (`enter`), Reply (`R`), Forward (`F`).
   - `_getProviderMessageDefaults` (threads selected, not all drafts): Star/Unstar (`S`; Flag/Unflag on Microsoft), Trash/Delete or "Remove from Trash" (`#`), Mark Spam/Junk or "Mark not Spam" (`!`; opens Spam sub-command when single thread with sender on Gmail), Mark Read/Unread (`U`), Mute/Unmute (`shift M`, Gmail), RSVP: Yes/Maybe/No (+" and Mark Done" when `rsvpAndDone`), top message action ("Open action", `⌘ O`), Unsubscribe (`⌘ U`), Block Sender: x / Block Domain: x, Move to Important / Move to Other, Send Feedback & Attach Email Data, Report Phishing, Copy Message to new Draft / Copy Message Contents / Copy Conversation Contents (`⌘ C`), Copy Recipients, Copy Attachments, Copy Subject, Move (`V`). Else, for drafts with label support: Star only.
   - `_getLabelCommands`: Remove all Labels (`shift Y`, exact selection, Gmail), Label (`L`), Remove from Label (`Y`).
   - `_getArchivableMessageCommands`: Mark Done (`E`) or Mark not Done (`shift E`).
   - `_getDefaults` (always): see §4.6 list.
   - `_getLabels` (no threads selected, or query non-empty, or inbox zero, or all drafts): `go to {label}` for every label from `labelsForGoTo()` with chips from `cR.fbk` (INBOX/SH_IMPORTANT `G then I`, SH_OTHER `G then O`, STARRED `G then S`, DRAFT `G then D`, SENT `G then T`, TRASH `G then #`, SPAM `G then !`, SH_ARCHIVED `G then E`, SH_MUTED `G then M`, SH_SNOOZED `G then H`, SH_SNIPPETS `G then ;`, SH_ALL `G then A`); `description` "(label)"/"(folder)" when an Outlook category and folder share a name; `scale` .5 user labels / .6 system; `operativeWord` = label name (SENT → "sent").
   - `_getGSuite` (Gmail): open Gmail / open in Gmail, Docs, Drive, Sheets, Calendar, Contacts, Slides, Hangouts, Meet, Filter/Alias/Label Settings (Gmail); `scale` .5, operativeWord "gmail".
   - Split-inbox suggestions (`SplitInboxCommandPalette.getSuggestions`): New Split Inbox: {sender/domain/list}, VIP/News Split Senders, Split Inbox Settings, Add to Split Inbox, New Split: Google Docs, `go to {split} Inbox`.
   - `_getReminderCommands` (exact selection, no editable/shared drafts): Remind Me (`H`, aliases Snooze/Boomerang/Add Reminder, score 10), Remove Reminder(s) (6.5).
   - If >1 thread selected → keep only `supportsMultipleThreads`.
4. De-duplicate by `id` (first occurrence wins → regional commands override built-ins), then apply `showIf`.
5. **Score** each command (resolving `getTitle/getAliases/getDefaultScore/getFollow`):
   - Empty query → `score = defaultScore` (commands with no defaultScore drop to the `groupIncludeAliases` path and are hidden unless score>0.0015 — effectively hidden when the palette opens with an empty query unless they have a defaultScore).
   - Query `q` → `s = commandScore(title, q.trim())`; if `operativeWord`: `s = max(s, (s + commandScore(operativeWord, q))/2)`, and if `operativeWord.toLowerCase() === q.toLowerCase()` → `s *= 2`. Best alias score replaces `s` when higher **and** the title does not contain the query; display becomes `"{title} ({alias})"` unless alias ∈ `excludeAliasFromTitle`; `aliasUsed` recorded. id `"sent"` with `q.length>=2` substring → `scale 1.3`. If `keyCode.join().toLowerCase() === q.toLowerCase()` → `s = 1` (typing the key chip, e.g. "e" or "shift,e"). `s *= scale`. Titles starting with "Developer" → `s /= 3`.
   - Keep if `s > 0.0015`; otherwise try `groupIncludeAliases` best score `/2` with the same threshold.
6. **Sort** `(a, b)`: if `b.follow` contains `a.id` → a first; if `a.follow` contains `b.id` → b first; higher score first; if query given and both have different `operativeWord`s, the one whose operativeWord is contained in the query first; higher `defaultScore` first; finally natural index.
7. If flag `ASK_AI_FROM_CMD_K`, online, semantic search allowed, query non-empty and fewer than 5 results score ≥ 0.98 → append `Ask AI "{query truncated to 48 chars…}"`.

**`commandScore(string, abbreviation)`** (page.js 60388; identical to Superhuman's open-source `command-score` package): recursive best-path matcher over lower-cased input where `[\s-]` are normalised to spaces. Continuing a match = ×1; a match right after a space/word boundary = ×0.9; right after `\/_+.#"@[({&` = ×0.8; any other character jump = ×0.3 (with ×0.999 per skipped char); transposition = ×0.1; case mismatch ×0.9999; full string consumed = 1 else ×0.99 (prefix). Returns 0 when a query character cannot be found.

**Generic sub-command filtering** (`processSuggestions`, page.js 317398): `score = query === "" ? 1 : commandScore(title.slice(0,200), query)`; drop ≤0; sort score desc, then `defaultScore` desc, then original order.

### 4.5 Nested sub-commands

| Type / prompt | Icon | Input | Suggestions | Footer | Notes |
|---|---|---|---|---|---|
| **LABEL** — "Add label" / "Add or Remove label" (when all selected threads share a label) | label | text | `labelsForAdd()` (auto-labels only if visible). Empty query: score 3 if applied to all selected, 2 if ever used (`labelsLastUsed/{id}`), 1 otherwise; with query: `commandScore(name)` (+3 if applied). Sort score desc → last-used desc → `compareLabelsNumerically`. Applied labels show tick (`inUse`) and remove on Enter; others add. | `Create label “{q}”` unless q ∈ reserved (`chat, chatter, chats, done, draft, drafts, important, inbox, other, reminders, sent, snoozed, star, starred, todo, unread`) or exists | Create confirms "Would you like to create the label "{q}"?" (title "Create Label", ok "Create"); Microsoft creates a category with preset colour. Notifications "Added to label X." / "Removed from label X." / "Marked as Done." with Undo (z). |
| **MOVE** — "Move to …" | folder | text | `labelsForMoveTo()` minus STARRED, minus SH_IMPORTANT/SH_OTHER when unified inbox, minus current Important/Other; chips TRASH `#`, SPAM `!`, SH_ARCHIVED `E`; tick = current folder. Order: last used desc → system order `cR.soi` → alpha. | `Create folder|label “{q}”` | Moving a single thread to Important/Other with a sender opens MOVE_TO_IMPORTANT_OR_OTHER. |
| **SNOOZE** / **REMINDER** — "Remind me", placeholder "Try: 8 am, 3 days, aug 7" | clock | text + dropdown | see §4.5.1 | "Remove Reminder" / "Remove Reminder & Move to Inbox" | class `Command-SNOOZE` (list max-height 224px) |
| **SCHEDULE** — "Send later", placeholder "Try: 8 am, 3 days, aug 7" | clock | text + dropdown (replies only) | see §4.5.2 | "Unschedule" when already scheduled | |
| **OPEN** — "Open" | open-external | text (case-insensitive) | message actions first, then attachments, then links (`Open.canShow`: http(s) url, not in blocklist); ambiguous link text ("click here", "this link"…) replaced by display URL; schema.org action / "Open in Google Calendar" promoted to top | "No links or attachments" / "No matching links or attachments" | `mod+o` again closes; Tab in thread pane also cycles links |
| **FILTER** — "Filter Conversations" | filter | hidden | Unread (`shift U`), Starred (`shift S`), Important (`shift I`), No reply (`shift R`); tick on active | "Clear filter" when any active | Microsoft: direct toggle of Unread filter instead |
| **MARK_SPAM** — "Mark Spam" | spam | hidden | "Mark Spam"; "Mark Spam, and block {email}"; "Mark Spam, and block {domain}" (not popular domains) | — | |
| **UNSUBSCRIBE** — "Unsubscribe" | unsubscribe | hidden | "Unsubscribe"; "Unsubscribe, and Mark Done all from {sender}"; "Unsubscribe, and Trash all from {sender}"; "Block Domain: {domain}" | — | demo account reverses order |
| **MOVE_TO_IMPORTANT_OR_OTHER** — "Move to Important" / "Move to Other" | folder | hidden | "Move conversation to X"; "Move all conversations from {email} to X"; "Move all conversations from {domain} to X" (not spam/trash view, not self, not popular domain) | — | "all" variants confirm: title "Move sender|domain to X", text "Move all messages, including any future messages, from {x}?", ok "Move". In a split inbox shows hint "This conversation cannot move as it matches both this Split Inbox and X." |
| **USE_SNIPPETS** — "Use Snippet" | snippet | text | all snippets (name, description = text body, sideTitle = sharer name or "Me"); defaultScore = last-used timestamp (+10 private) | `Create Snippet “{q}”` when no match | `onComplete(draft)` inserts; alert if attachment still uploading |
| **CREATE_SNIPPET** — "Create Snippet" | snippet | text | "Team Snippet" (score 0), "Private Snippet" (10) | — | non-team shows "Would you like to share Snippets?" alert |
| **SWITCH_ACCOUNTS** — "Accounts" | person | hidden | each account email, avatar/initial background, tick on current, chip `[control|alt, N]` for first 9, `link` to `/{email}` | "Add Account" | |
| **RECOVER_DRAFT** — "Send message" / "Send failed" | send | hidden | "Reschedule" (if scheduled), "Edit Message", "Discard" | — | |
| **SENSITIVITY_LABEL** — "Set Sensitivity Label" | shield | text | "None" + flattened labels `Parent/Child`; tick on selected | — | Microsoft only |
| **CHANGE_CALENDAR_DAY** — "Jump to Date", placeholder "Try: nov 5, 2 weeks, 2028" | calendar | text | `TimeSuggest` with defaults "next week", "next month", "in 3 months"; max 5; sideTitle `toLocaleDateString()` | "No matching date found" | |
| **CONTACT_US** — "Help" | help | hidden | Contact Support, Talk to Sales, Help Center, Shortcuts | — | |
| **CONTACT_US_NEW** — "Contact Us" | feedback | hidden | Help Center, Share Feedback, How do I…?, Billing Support (non-bundle), Attend a Live Webinar, Attend Calendar Webinar, Attend Mobile Webinar | — | |
| **INVITE** — "Invite" | gift | hidden | Add to Team, Refer to Superhuman Mail | — | |
| **ADD_TO_AUTO_BCC_EXCLUSIONS** — "Exclude from Auto Bcc…" | bcc | text | "Exclude sender email ({email})", "Exclude sender domain ({domain})" | — | notification "Added to Auto Bcc Exclusions: x" / "Already in Auto Bcc Exclusions: x" with action "Auto BCC Settings" |
| **SPLIT_INBOX** — "Split Inbox", placeholder "Name" | split | text | none | `Create Split Inbox “{q}”` / `Go to “{existing}” Split Inbox` / "Please try another name" | |
| **GENERATE_MCP_TOKEN** — "Enter a name for the MCP token" | — | text | none | `Generate token "{q}"` / "Type a name for the token" | copies token: "MCP token copied to clipboard." |
| **FEATURE_FLAGS** — "Toggle Feature Flag" (dev) | — | text | every flag; "(override)" description; tick when on | — | |

#### 4.5.1 Remind me / Snooze (`Reminder`, page.js 352352)

- Modes: `SNOOZE` (from `h`/palette "Remind Me" on threads → `CreateReminderAction(markDone:true)`), `REMINDER` (thread reminder without archiving → `markDone:false`), `DRAFT` (compose `mod+shift+h` → `onComplete(reminder)`).
- Default time = settings `reminders.hour/minute` else **08:00** (`cR.vQk = {DAYS:2, HOURS:8, MINUTES:0}`).
- Default rows — SNOOZE: `tomorrow`, `next week` (next Monday), `this weekend` / `next weekend` (next Saturday; "next" when today is Sat/Sun), `someday` (sentinel `4e12`), `never` (sentinel `5e12`). REMINDER/DRAFT: `in 2 days` (or `in N weekdays` when `reminders/businessDaysOnly`; N from `reminders/days`), `tomorrow`, `on Monday`, weekend row. A `last used` row is prepended when `userSettings.previousReminder.suggestion.time` is in the future.
- Hidden rows (only appear when they match the query): `forever` (someday), `a few hours` (now + 4 h, minutes zeroed), `later today` / `later`.
- With a query: defaults filtered by `commandScore(title, q) > 0`, then `TimeSuggest.suggest(q, {default_time, business_days_only})` results are **prepended** (de-duplicated by time).
- Row: title + `sideTitle` = time formatted upper-case (`exactFriendlyCompact`, e.g. "TOMORROW 8:00 AM"; timezone-converted inputs use `timeSuggestor` format); someday/never show `¯\_(ツ)_/¯`.
- Dropdown: `if no reply` (`IF_NO_REPLY`) / `regardless` (`KEEP_ON_REPLY`); default from `userSettings.reminders.triggerCondition` (REGARDLESS puts "regardless" first). `mod+shift+h` inside the command cycles it.
- Selecting saves `previousReminder {suggestion:{title,time ISO}, dropdown:{value}}` and clears the first-time nudge.

#### 4.5.2 Send later (`ScheduleCommand`, page.js 351213)

- Defaults: before 04:00 → `this morning` (08:00), `this afternoon` (13:00); otherwise `tomorrow morning`, `tomorrow afternoon`; plus `Monday morning` unless Sunday; `last used` (from `userSettings.previousSchedule`, if future and not the current schedule) prepended; Smart Send rows per recipient (`title "Smart Send"`, description name/email, sideTitle "Send now" when slot is current).
- Hidden: `a few hours` (+4 h), `later today`/`later`; when already scheduled: `now`, `immediately` (time null → send immediately).
- Query → Smart Send rows matching description, defaults by title, hidden rows, then `TimeSuggest` results (default time `cR.kiM` 08:00) inserted before defaults; duplicates by time removed.
- Dropdown only for replies: `regardless` / `if no reply` (default `IF_NO_REPLY`); `mod+shift+l` cycles.
- `onComplete({date, abortOnReply, recipientEmail, sendImmediately, schedulingDetails})`.

#### 4.5.3 Natural-language time parsing (`TimeSuggest.suggest`, page.js 208023 + parser 206929)

Options: `future_offset` 60 s (results must be ≥ now+1 min), `default_time` {hours, minutes}, `business_days_only`, `allow_explicitly_past_dates`, `skip_prepositions`, `defaultSuggestions`, `month_before_day` (auto-detected from locale). Returns up to 3 `{date, formatted, timezoneConverted}`.

Pre-processing: `^[a12]? *$` → prefixed with "in "; abbreviation map; `tod|toda` → today; `nig|nigh|night|tn` → tonight; `after…` → afternoon; `next mon` → next monday; bare 3–4 digit numbers (e.g. `830`, `1430`) are tried as `H:MM` times. Grammar (tokeniser + rules with confidences) accepts: relative quantities (`in 3 days`, `2 weeks`, `a few hours`), weekday names (full/abbrev) with `this|next|last|on`, `today|tonight|tomorrow`, parts of day (`morning|afternoon|evening|night`), month names + day (+ordinal suffix, + optional year), numeric dates (`11/5`, `2028-02-01`, `5.11.2028`), clock times (`8am`, `8 am`, `8:30pm`, `noon`), ISO timestamps, `eod|eob|eow|eom|eoq|eoy`, bare years (`2028`) for Jump to Date. Date-only inputs get `default_time`.

### 4.6 Palette "defaults" (always-present commands, `CommandPalette._getDefaults`, page.js 346434–348910)

Grouped by apparent section (there are no visual section headers — ordering comes from `defaultScore`/`follow`). Format: **Title** `(chips)` [defaultScore] — aliases → action.

- **Compose** `C` [1.75, scale 1.2] — New Email, New Draft, Write Email, Send Email → compose.
- **Search** `/` [1.6] — Look Up (hidden in Knowledge Base).
- **Shortcuts** [1.5, follows HELP_CENTER] — Keyboard Shortcuts, Short Cuts, Hotkeys, Hot Keys, Help → opens Shortcuts help panel.
- **Learn** → opens Learn URL. **Getting Started Checklist** (title from `Yl`). **Help Center** [1.5] — Help, Documentation, FAQs, Frequently Asked Questions, Guide, How do I…?, Learn More, Manual, Resources, Support, Troubleshooting. **Guides** [1.51] — Get Started Guide, Tutorial, Getting Started, How do I…?, Guide, Help.
- **Share Feedback** [1.4] — Opinion, Send Feedback. **Contact Us** — Ask Question, Help, Say Hello, Support, Issue, Bug → CONTACT_US_NEW. **Billing Support**. **Attend a Live Webinar** [1.52] — Tutorial, Coaching, Onboarding, Training, Book Onboarding, Webinar. **Talk to Sales**. **Attend Calendar Webinar** [1.3] — Master Your Calendar, Calendar Training, Calendar, Webinar. **Attend Mobile Webinar** [1.3] — On the Go, Mobile Training, Mobile, Webinar.
- **Compose to {email}** (contact pane contact; operativeWord compose). **Note to self** (operativeWord note).
- **Refer {email} to Superhuman Mail** [1.28] (operativeWord refer), **Refer to Superhuman Mail** [1.27], **Copy Referral Link** [1.26], **Add {email} to Team** [1.4], **Add to Team** [1.3], **Copy Team Join Link** [1.29] (group aliases: Create Team, Add to Team, Team, Team Invitations, Invite to Team, Invite to Superhuman, Refer to Superhuman).
- **Bulk Actions** [.98] — Settings, Get Me To Zero. **Signature(s)** [.98] — Settings, Toggle "Sent via Superhuman". **Auto Bcc Settings** [.95, scale .85] — CRM, HubSpot, Salesforce, Pipedrive. **Emoji Settings** — Set Default Emoji, Personalize Emoji, Customize Emoji, Skin Tone Settings. **Out of Office Reply Settings** — OOO Settings, Out of Office Settings, Vacation Mode. **Instant Intro Settings** — Custom Intro, Intro Settings, Move sender to BCC. **open Outlook** (Microsoft). **Redirect to Superhuman Mail** [.97] (web only).
- Thread-list view only: **Select All From Here** `⌘ A`, **Select All** `⌘ shift A`; thread view: **View Raw Email Data** `|`.
- **Settings** [1]. **Calendar Settings** [.975 / week view 98] — Multiple Calendars, Add Calendar, Add Calendar Account, Timezone Settings, Meeting Link Settings, Zoom Links, Google Meet Links, Conference Links, Conference Calls, Video Calls, Event Settings. **Scheduling Settings** — Scheduling Calendars, Busy Calendars, Busy Settings, Availability Calendars, Calendar Conflicts, When Am I Busy, Free Busy, Free/Busy, Scheduling Conflicts, AI Scheduling, Superhuman AI Settings. **Notification Settings** — Event Notifications, Email Notifications, Calendar Notifications. **Blocked Senders** [.95] (operativeWord block). **Auto Advance Settings** [.95]. **Download Settings** [.95] — Download Destination, Download Folder, Download Location. **Switch Accounts** [1.1] — Profiles (operativeWord Account) → SWITCH_ACCOUNTS. **Account Settings** [scale .85] — Accounts Settings, Settings, Account Colors, Account Colours, Account Shortcuts, Account Order, Reorder Accounts, Manage Accounts, Sign Out. **Image Settings** [.95] — Settings, Block Tracking, Prevent Tracking, Pixel Blocking, Block Pixels, Block Images. **Reminder Settings** [1, scale .1] — Remind Me Settings, Snooze Settings, Remind Settings, Auto Reminders. **Auto Draft Settings**. **Personalization** (flag) — Superhuman AI Settings. **Custom Agent Builder** (bundle) — Workflows, Automations. **Generate MCP Token…** (flag). **Theme Settings** [.95] — Appearance Settings, Set Theme Style. **Check for Updates** [.9] — Update Superhuman, Upgrade Version (operativeWord update). **Upgrade to Business** [.85] (sku30). **Cancel Subscription** — Cancellation, End Subscription.
- Calendar: **Open Day** `0` (or `⌘ shift 0`/`alt 0` from compose) [1.35, scale .5] — Open Daily Calendar, Day View, See My Day, See Your Day. **Open Week** `2` — Open Calendar, Open Weekly Calendar, Week View, See My Week, See Your Week, Open Calendar Week. **Jump to Date** — Go to Date, Change day. **Close Calendar** `1` [1.35]. **Meet With** [1.35]. **Create Booking Page** (recurring availability) — Create Booking Link + Share Availability aliases. **Show/Hide Weekends**, **Show/Hide Declined Events**.
- **Start Tutorial** — Start Demo, Onboarding, How to use Superhuman.
- **Version Info**. **Add Account** — Authorize Account, Add Email, Sign In, Log In. **Sign Out** — Log Out, Remove Account.
- Themes (Origin flag): **Set Theme: Dark** [1.5] — Enable Dark Theme, Enable Dark Mode, Disable Light Theme; **Set Theme: Light** — Enable Light Theme, Enable Light Mode, Disable Dark Theme; **Set Theme: Match macOS|Windows|operating system** — Set Theme: Match Device, Set Theme: Match OS; **Set Theme Style: Superhuman / Classic** [.95]. Legacy: **Set Theme: Snow**, **Set Theme: Carbon**, **Set Theme: Match …** (the current theme's entry is omitted).
- Toggles [0]: **Inbox Zero: Enable|Disable Animated Images** — Reduce Motion, Allow Motion, Disable Motion, Enable Motion; **Enable|Disable Backtick as Escape**; **Enable|Disable Email Notifications**; **Enable|Disable Send + Mark Done**; **Enable|Disable RSVP + Mark Done**; **Show|Hide Comment Bar**; **Enable|Disable Convert Hyphen to Bulleted List**; **Show|Hide Sender Full Names**; **Increase|Decrease Unread Contrast**; **Enable|Disable (Team) Read Statuses** — Read Receipts; **Enable|Disable Recent Opens**; **Enable|Disable Team Reply Indicators**; **Enable|Disable Quick Tips**; **Enable|Disable Autocorrect** — Spellcheck, Auto-Correct; **Enable|Disable Autocomplete**; **Autocorrect Settings** — Autocorrect Languages; **New Auto Label** — New AI Label, Create Auto Label.
- Snippets: **Copy to Private Snippets**, **Create Snippet** (+ Create Template, Create Canned Response, New Snippet, New Template, New Canned Response), **Create Snippet from Draft**, **Create Snippet from Message** (score from `OpenSnippetsAction.getDefaultScore`: 1.55, 93 when a draft is focused, 4.8 in Snippets folder).
- **Show Images** (remote-content blocking) — Load Images, See Images, View Images. **Filter Conversations** [1.57] (Microsoft: "Filter Unread Conversations"). **Get Me To Zero** [1] — Bulk Archive, Bulk Mark Done, Inbox Zero, Clean up my inbox. **Download Superhuman Mail on Mobile** [1] — iPhone App, Android App, iPad App, iOS App. **Download Superhuman Mail for macOS|Windows** [1.52] (web).
- AI: **Superhuman AI Settings**, **MCP (connect your AI tools to Superhuman Mail)**, **Auto Label Settings** — AI Label Settings, **Auto Label Library** — Auto Label Templates, **Hide Empty Split Inboxes** [scale .4], **Split Inbox Library** [scale .4] — Split Inbox Templates, **Auto Archive Settings**, **Always|Never Auto Archive Sender: {email}** / **Domain: {domain}** and their "Remove from … list" inverses, **Open Source Attribution**, **Add File to Knowledge Base**, **Add Link to Knowledge Base**.
- Achievements [0]: **Achievements** — Inbox Zero Statistics, Productivity Statistics, Inbox Zero Stats, Productivity Stats, Inbox Zero Streak; **Show Mark Done / Send / IZ Achievements**; **Salesforce / HubSpot / Pipedrive Settings**.
- Global regional commands (App root): **Copy Private Link to Current Location** `ctrl /` [1.51 / 4.31 in thread] — Copy Private URL, Copy Location; **Copy Private Link to Conversation** — Copy Private Thread URL; **Create Empty Event** — Empty Event, Create Empty Calendar Event, New Empty Event, Add Empty Event, Create Meeting, Send Invitation; **Billing Page** [.8] — Manage Plan/Subscription/Account (+Downgrade… on sku40); **Add Payment** [.7]; **Update Payment Method**; **View Receipts**; **View Team Members (N)** — My Team; **Manage Team**; **Team Activity** — Admin Activity; **Team Features Toggles**; **Security**; **Team Features** — Team Settings, Settings; **Privacy Policy** — Data Use Policy; **Edit Profile** — Edit Sidebar, Update Sidebar, Update Profile, Edit Contact Pane, Claim Profile; **Activate Superhuman AI** `⌘ J` — Enable AI; **Deactivate Superhuman AI** — Disable AI; **Upgrade Superhuman AI** — Upgrade AI.
- Developer commands (flag `DEV_COMMANDS`, titles prefixed "Developer: ", score ÷3 when searched): ~90 entries (page.js 347150–348040), e.g. "Developer: Toggle Feature Flag…", "Developer: Load Version…", "Developer: Change CMD+K Font: Operator|SuperSans|SuperSans Mono", "Developer: Reset CMD+K Font".

### 4.7 Shortcuts help panel (`ShortcutsHelp`, page.js 389152–389680)

- Opened by `?` (non-AI-agent accounts), palette "Shortcuts", Help menu → "Shortcuts", or `ToggleShortcutsHelp(true, source)`; closed by `esc` (region SHORTCUTS_HELP), the × button, or toggling again. Focus region → `SHORTCUTS_HELP`; input is `select()`ed on open. Telemetry `ui.show_shortcuts {source}`.
- Search: lower-cased; a row matches when `commandScore(name, q) > 0` → row gets `-highlighted` and its keys render `Key-shortcutsPane-highlighted`; a section is shown if any row matches or the section title matches; empty query shows everything. Hidden rows (`hide`) are filtered per account.
- Scrolling >0 adds `.show` to the header gradient.
- Key strings are space-separated tokens, each a `Key` chip (`⌘`, `shift`, `then`, `←`…).

Sections and rows (in render order; `[MS]` = Microsoft variant, `(hide)` = conditional):

| Section | Rows (name — keys) |
|---|---|
| Developer (dev flag) | Toggle Theme — `control t` (mac) / `alt t` (others; `getCtraltKeyString()`); Baseline Grid — `control g` / `alt g`; Show Thread Source — `\|` |
| Actions | Superhuman Command — `⌘ K`; Search — `/`; Undo — `Z`; Ask AI — `?` |
| Navigation | Next / Previous Conversation — `J K`; Next / Previous Message — `N P`; Open — `enter`; Back — `esc`; Next Split Inbox — `tab`; Previous Split Inbox — `shift tab`; Open Label Menu [MS: Open Folder Menu] — `←`; Page Down — `space`; Page Up — `shift space`; Jump to Top — `⌘ ↑`; Jump to Bottom — `⌘ ↓`; Switch Accounts — `control 1-9` (hide demo); Superhuman Focus — `→ ← ↓ ↑` |
| Conversations | Mark Done (Archive) — `E`; Mark not Done — `shift E`; Remind Me (Snooze) — `H`; Star [MS Flag] — `S`; Move — `V` (MS only); Mark Read or Unread — `U`; Summarize — `I` (AI); Mute — `shift M` (not MS); Trash [MS Delete] — `#`; Mark as Spam [MS Mark as Junk Email] — `!`; Move to Archive, Next — `[` / Previous — `]` (MS); Unsubscribe — `⌘ U`; Print — `⌘ P`; Select Conversation — `X`; Clear Selection — `esc`; Select All From Here — `mod A`; Select All — `mod shift A`; Share Conversation — `mod S` (team); Comment — `M` (team); Comment Emoji Reaction — `:` (team); Delete Comment — `mod backspace` (team) |
| Labels (not MS) | Move — `V`; Add or Remove Label — `L`; Remove Label — `Y`; Remove Label, Next — `[`; Remove Label, Previous — `]`; Remove All Labels — `shift Y` |
| Messages | Compose — `C`; Reply All — `enter`; Reply — `R`; Forward — `F`; Open Links & Attachments — `⌘ O`; Cycle Through Links — `tab`; Expand Message — `O`; Expand/Collapse Header — `shift H`; Expand All Messages — `shift O`; Show New Messages — `shift N`; Use Snippet — `⌘ ;` |
| Compose | To — `⌘ shift O`; Cc — `⌘ shift C`; Bcc — `⌘ shift B`; From — `⌘ shift F`; Edit Subject — `⌘ shift S`; Superhuman AI — `⌘ J`; Attach — `⌘ shift U`; Discard Draft — `⌘ shift ,`; Instant Intro (to BCC) — `⌘ shift I`; Remind me — `⌘ shift H`; Send later — `⌘ shift L`; Use Snippet Inline — `;`; Insert Emoji — `:`; Send — `⌘ enter` (hidden when sendAndDone); Send Instantly — `⌘ shift Z`; Send + Mark Done — `⌘ enter` (sendAndDone) else `⌘ shift enter` |
| Pop Out Compose | Pop Out Compose — `shift C`; Reply All, Pop Out Draft — `shift enter`; Reply, Pop Out Draft — `shift R`; Forward, Pop Out Draft — `shift F`; Pop Out Draft — `⌘ shift P`; Pop In Draft — `⌘ shift P`; Pop Out Draft & Search — `⌘ /`; Toggle Focus — `⌘ D` |
| Format | Bold — `⌘ B`; Italics — `⌘ I`; Underline — `⌘ U`; Hyperlink — `⌘ K`; Color — `⌘ O`; Strikethrough — `⌘ shift X`; Numbers — `⌘ shift 7`; Bullets — `⌘ shift 8`; Quote — `⌘ shift 9`; Indent List — `tab`; Outdent List — `shift tab`; Increase Indent — `⌘ ]`; Decrease Indent — `⌘ [` |
| Folders | Go to Inbox — `G then I`; Go to Important — `G then I`; Go to Other — `G then O`; Go to Starred — `G then S` (not MS); Go to Drafts — `G then D`; Go to Sent — `G then T`; Go to Done — `G then E`; Go to Reminders — `G then H`; Go to Muted — `G then M` (not MS); Go to Snippets — `G then ;`; Go to Spam [MS Junk Email] — `G then !`; Go to Trash [MS Deleted Items] — `G then #`; Go to All Mail — `G then A`; Go to Label … — `G then L` [MS: Go to Folder … — `G then F`] |
| Windows | New Tab — `⌘ T`; Next Tab — `⌘ shift ]`; Previous Tab — `⌘ shift [`; Close Tab — `⌘ W`; Increase Font Size — `⌘ =`; Decrease Font Size — `⌘ -`; Reset Font Size — `⌘ 0`; Find Within Page — `⌘ F`; Copy Private Link — `control /` |
| Calendar | Open Day — `0`; Open Week — `2`; Previous Day/Week — `–`; Next Day/Week — `=`; Share Availability — `⌘ shift A`; Create Event — `B`; Create Empty Event — `shift B` (AI) |
| Filters | Unread — `shift U`; Starred — `shift S` (not MS); Important — `shift I` (not MS); No reply — `shift R` (not MS) |

### 4.8 Multi-select shortcuts panel (page.js 425062–425150)

Shown in the right pane while threads are selected. Header "Shortcuts". Sub-header **Navigation**: Next Conversation `J`, Previous Conversation `K`, Select Conversation `X`, Clear Selection `esc`, Select All From Here `mod A`, Select All `mod shift A`. Sub-header **Actions**: Mark Done (Archive) `E`; Remind Me (Snooze) `H` (multi-select only); Star/Flag `S`; Mark Read or Unread `U`; Mute `shift M` (not MS); Trash/Delete `#`; Discard Draft `⌘ shift ,` (multi-select only); Mark as Spam/Junk Email `!`; Move `V`; Add or Remove Label `L` (not MS); Remove from Label `Y` (not MS); Remove All Labels `shift Y` (multi-select only, not MS). In the Snippets folder the navigation rows become Next Snippet `J`, Previous Snippet `K`, Select Snippet `X`, Clear Selection `esc`, Discard Snippet `#` and the Actions header is omitted. In "select all" mode the `multiSelectOnly` rows are removed.

### 4.9 Hint tooltips that teach shortcuts (`ShowHintTooltipAction.getTextParts`, page.js 206500–206660)

Rendered as text with inline `Key` chips. Not shown for demo accounts or when hint tooltips are disabled.

| Hint id | Text |
|---|---|
| MOVE | "Want to move this conversation to another folder? Hit [V] to move!" |
| PREVIOUS_THREAD / NEXT_THREAD | "Next time, hit [K]/[J] to instantly open the previous/next conversation." |
| COPIED_LINK_URL_BUTTON | "Link copied to clipboard. Hit [control] [/] to do this instantly!" |
| SHARE_THREAD | "Hit [⌘] [S] again to copy a link to this conversation!" |
| SEE_YOUR_WEEK_REMINDER | "Next time, hit [2] to see your week!" |
| CYCLE_SIDEBAR / CYCLE_SIDEBAR_COMPOSE | "Hit [0] / [⌘][shift][0] to cycle through the sidebars!" |
| SEND_WITH_REMINDER | "Nice! Next time hit [⌘][shift][H] before sending, or [H] on any sent email." |
| SUMMARIZE | "Next time, just hit [I] to summarize!" |
| CREATE_EVENT_REMAP | "Create event has a new shortcut. Hit [shift][B] to create an empty event." |
| EMOJI_SETTINGS / QUICK_TIPS_DISABLED / GET_ME_TO_ZERO_DO_IT_LATER / GETTING_STARTED_CHECKLIST_REOPEN / WRITING_UNKNOWN_LANGUAGE / MOBILE_DOWNLOAD / REFER_* / INVITE_* / JOIN_TEAM_DECLINE / SLACK_COMMENT_SHARE_COPY_LINK / CRM_CONTACT_EDIT_* | "… Hit [⌘] [K] → {Command name}!" patterns |
| BULK_ACTION_REMIND / _DISCARD_DRAFT / _REMOVE_LABELS | "You cannot set a reminder on / discard drafts on / remove all labels on conversations that have not loaded. Please clear your selection and try again." |
| Toggle confirmations | "Enabled/Disabled Send + Mark Done", "Enabled/Disabled Read Statuses", "Enabled/Disabled Notifications", "Enabled/Disabled Backtick as Escape", "Animated Images Disabled/Enabled", "Enabled/Disabled Quick Tips", "Enabled/Disabled Autocorrect", "Enabled/Disabled Autocomplete", "Enabled/Disabled Team Reply Indicators", "Deactivated Superhuman AI" |
| TOGGLE_BASELINE_GRID | "Next time, hit [control] [G] to toggle baseline grid instantly!" |
| LEFT_RAIL_MAIL / LEFT_RAIL_CALENDAR | "Next time, hit [1]/[2] to go to Mail/Calendar instantly!" |

---

## 5. Data & API touched

Everything in this subsystem is local except the actions the commands dispatch.

| Store | Keys |
|---|---|
| Baobab tree | `command {at,type,initialValue,initialHighlight,draft,onComplete,extraAttributes}`, `command.savedQuery {type, query}`, `focus.{region,primaryRegion,previousRegion,isCommand}`, `shortcuts.disabled`, `goMenu.isVisible`, `commandNudge` (`first_time_command_open` / `first_time_message_view`), `userSettings.*`, `threadListView.filters`, `rightPane`, `calendarMode` |
| `viewState.regionalCommands` | `[{uuid, commands:[cmd…]}]` (in-memory) |
| Account settings (synced) | `labelsLastUsed/{labelId}` (ISO), `snippetsLastUsed/{id}`, `previousReminder {suggestion:{title,time}, dropdown:{value}}`, `previousSchedule {title,time}`, `hasShownCommandNudge`, `reminders/{hour,minute,days,businessDaysOnly,triggerCondition,defaultRemindersTrigger}`, `sendAndDone`, `rsvpAndDone`, `enableBacktickAsEscape`, `theme`, `reduceMotion`, `disableNotifications`, `showSenderFullNames`, `disableReadStatus`, `disableActivityFeed`, `disableDraftIndicators`, `quickTips/show`, `autoBccExclusions[]`, `calendar/showWeekends`, `calendar/showDeclinedEvents`, `teams/isOnTeam`, `billing/*` |
| `localStorage` | `hasSeenRftWelcomeModal`, tutorial flags |

Backend endpoints reached through commands (from `index/api_endpoints.txt`): `/~backend/v3/users.getReferral` (Copy Referral Link), `/~backend/v3/mcp.generateToken` (Generate MCP Token…), `/~backend/reminders/create` and `/~backend/reminders/cancel` (Remind me / Snooze / Remove Reminder — **confirmed**: `CreateReminderAction` builds modifier `CREATE_REMINDER` via `k5.A.create(cR.faF.CREATE_REMINDER, threadId).createReminder({reminderJson, markDone, moveToInbox, isMicrosoft})` (page.js 278872; modifier at 144678) whose optimistic `modify` drops/adds `INBOX` label ids and whose `persist` calls `backend.createReminder` → POST `/~backend/reminders/create` (page.js 150028, background.js 53239); cancel → `/~backend/reminders/cancel` (150048); job polling `GET /~backend/reminders/{id}/{job}/job_status`), `/~backend/v3/messages.modifyLabels`, `/~backend/v3/drafts.modifyLabels`, `/~backend/v3/relabels.create|revert` (Label / Move / bulk relabel), Gmail `users.labels.create` and MS Graph `createCategory`/`createFolder` for "Create label/folder". Settings writes go through the settings sync (`UPDATE_SETTINGS` modifier). Telemetry events: `ui.shortcut_invoke`, `ui.command_load`, `ui.command_invoke`, `ui.show_shortcuts`, `log.use_emoji_command`, `log.press_meta_l`.

---

## 6. Strings (exact)

Palette: `Superhuman Command` · placeholder nudges `Try: label, folder, trash, or unread` · `Remember: use ⌘K to perform any action in seconds!` (`ctrl+K` non-mac) · empty footer `Try: “search”, “remind me”, “sent”` · `Hint: hit {ctrl} J to move down!` · `Ask AI "{query}"`.
Sub-command prompts: `Add label` · `Add or Remove label` · `Move to …` · `Remind me` · `Send later` · `Open` · `Filter Conversations` · `Mark Spam` · `Unsubscribe` · `Move to Important` / `Move to Other` · `Use Snippet` · `Create Snippet` · `Accounts` · `Send message` / `Send failed` · `Set Sensitivity Label` · `Jump to Date` · `Help` · `Contact Us` · `Invite` · `Exclude from Auto Bcc…` · `Split Inbox` · `Enter a name for the MCP token` · `Toggle Feature Flag`.
Placeholders: `Try: 8 am, 3 days, aug 7` · `Try: nov 5, 2 weeks, 2028` · `Name` · ShortcutsHelp `Search`.
Footers: `Create label “{q}”` · `Create folder “{q}”` · `Create Snippet “{q}”` · `Create Split Inbox “{q}”` · `Go to “{name}” Split Inbox` · `Please try another name` · `Remove Reminder` · `Remove Reminder & Move to Inbox` · `Unschedule` · `Clear filter` · `No links or attachments` · `No matching links or attachments` · `No matching date found` · `Add Account` · `Generate token "{q}"` · `Type a name for the token`.
Dropdown options: `if no reply` · `regardless`. Time rows: `last used` · `tomorrow` · `next week` · `this weekend` · `next weekend` · `someday` · `never` · `forever` · `a few hours` · `later today` · `later` · `in 2 days` · `in N weekdays` · `on Monday` · `this morning` · `this afternoon` · `tomorrow morning` · `tomorrow afternoon` · `Monday morning` · `now` · `immediately` · `Smart Send` · side `Send now` · `¯\_(ツ)_/¯`.
Dialogs: `Create Label` / `Would you like to create the label "{q}"?` / `Create` · `Create Folder` / `Would you like to create the folder "{q}"?` · `Discard changes?` / `Your changes will not be saved.` / `Discard` / `Cancel` · `Move sender to Other` / `Move all messages, including any future messages, from {x}?` / `Move`.
Notifications: `Added to label {name}.` · `Removed from label {name}.` · `Marked as Done.` · `Undo` (key z) · `Added to Auto Bcc Exclusions: {x}` · `Already in Auto Bcc Exclusions: {x}` · `MCP token copied to clipboard.` · `"{link}" copied to clipboard.` · `Label name cannot be empty.` · `Folder name cannot be empty.` · `Sorry! Failed to create label.`
Panels: `Shortcuts` · `Go to…` · `Navigation` · `Actions` · section titles `Developer, Actions, Navigation, Conversations, Labels, Messages, Compose, Pop Out Compose, Format, Folders, Windows, Calendar, Filters`.
Tutorial overlay (demo account, page.js 343036–343145): `Welcome to Superhuman Command` · `From here, you can access any feature in seconds — and learn its shortcut!` · `From here, you can do anything.` · `Mark Done clears messages without deleting them` (+ green check emoji) · `It works just like Archive, but faster — and important messages are even easier to find.` · `Remind yourself at the perfect time. Try "monday" or even "2d"!` · `Type "later" to have this message come back later today.` · `Choose "unsubscribe and trash all" and watch the messages disappear!` · `For next time, think ⌘ U for unsubscribe!` · `Here's the shortcut for next time. Think E to empty!` · `Here's the shortcut for next time. Think G to go!` · `Hit enter to continue`. Tutorial bar (page.js 430673): `Use Superhuman Command to access any feature, or hover and click to learn new shortcuts.` Quick-tips MessageBar (page.js 332005–332070): `Hit E to Mark Done · H to set a reminder · C to compose · / to search · ⌘ K for Superhuman Command` (variant: `… Enter to reply all …`). Welcome alert (273362): `If you ever need anything, hit ⌘ K`. Undo-send popup (279037): `Your message is sent!` / `You can hit Z within 10 seconds to undo send.` Selection toolbar (§3.7.4): `Quote` · `Comment` · `Ask AI` · `Translate` · `Create event` · `Copy for Linear`.

---

## 7. Implementation notes for the clone

1. **Engine**: implement `ShortcutRegistry` over Mousetrap (or an equivalent sequence-capable binder supporting `"g i"` sequences, `mod`, `plus`, `del`, `pageup`, etc.). Keep the callback-stack-per-key model so later-mounted components win without unbinding earlier ones. Reproduce the esc aliases (`` ` ``, `ctrl+[`), the `event.repeat` suppression for non-repeater shortcuts, and `ctralt` substitution. Expose `preventDefault(key)` for `mod+s`/`mod+shift+h` so the browser never triggers Save/History.
2. **Focus regions** are the backbone; every pane must set `focus.region` on focus-in (`setFocusRegion`). Regex regions are needed for recipient lists/editor popovers that carry suffixes.
3. **Commands = data**: components register `{id, title, key, keyCode, aliases, showIf, action, defaultScore, follow, operativeWord…}` on mount and unregister on unmount; the palette reads the live list on every render. Give each a stable `id` from a shared enum so de-dup (regional beats built-in) works.
4. **Scoring**: port `command-score` verbatim (constants above); sort comparator must evaluate `follow` **before** score. Threshold 0.0015. Remember the `keyCode` exact-match → score 1 rule, which lets users type "e" to find Mark Done.
5. **Recents**: there is no global recents list — "recency" is per feature: `labelsLastUsed/*` (Label/Move ordering), `snippetsLastUsed/*`, `previousReminder`/`previousSchedule` ("last used" row), and the per-type saved query (restored, pre-selected, on reopen).
6. **Rendering**: fixed 680 px dark card centred horizontally at `top: calc(50% - 199px)`; show 10 rows before interaction; list max 244 px; rows 60 px with −8 px overlap; footer separated by a 1 px 10 % white line. Use the `Key` chip everywhere (palette right meta, help panel, hints, notifications).
7. **Sub-command navigation**: `origin` tracking gives Esc-to-return-to-palette only when the sub-command was launched from the palette; sub-commands launched by hotkey close on Esc. Query clearing on first Esc applies in both cases.
8. **Dropdown** lives inside the input row (row-reverse flex) only for Remind me / Send later; Tab/→ moves into it, ← back; `mod+shift+h` / `mod+shift+l` cycle it while open.
9. **Time parsing**: use a chrono-like parser exposing the listed grammar; apply `default_time` 08:00 to date-only inputs; always produce `formatted` text (title-cased phrase) plus a right-aligned upper-case friendly time.
10. **Help panel** is a 260–423 px right-side sheet (not a modal); filter rows live with `commandScore > 0`; keep `then` dividers transparent.
11. **Electron**: wire the native menu accelerators listed in §4.2.5; font-size zoom roles and find-in-page come from the shell, not the web app.
12. **Hints**: implement `ShowHintTooltipAction` with the exact strings in §4.9; they are the primary shortcut-education surface.

---

## 8. Open questions

Resolved in review (see §Review log for evidence):

1. ~~`Send Instantly ⌘⇧Z` binding site~~ — **resolved**: `NotificationsController` (page.js 388837) binds `mod+shift+z` in list/thread/compose regions and fires the hidden `Instant Send ⚡` notification action (page.js 279600). See §4.2.1 / §4.2.4.
2. ~~`focusInCompose({previous:true})` semantics~~ — **resolved**: `viewState.focusInCompose({previous})` (page.js 435042) tests `previous ? previousFocusRegion() : activeFocusRegion()` against `COMPOSE_FORM, POP_OUT_COMPOSE_FORM, RECIPIENT_LIST, IMAGE_RESIZER, TEXT_FORMATTER_LINK_INPUT, TEXT_FORMATTER_COLOR, TEXT_FORMATTER_AI_PROMPT, SEARCH_BAR` (regex match, so suffixed regions count; note `SEARCH_BAR` counts as "compose" here). When true, Open Day shows `⌘ shift 0` / `alt 0` and Open Week shows **no** chip (`keyCode: []`).
3. ~~`_handleRightArrow`, `_handleEnter`, `_handleTab`~~ — **resolved**; see §4.2.2 (`right` only closes the pinned-nav label switcher) and §4.2.3 (`enter` = expand / Reply All / focus draft; `tab` = focus draft / invite / auto-response chip).
4. `Fs`/`Fl` share-availability alias lists are large; the clone can trim them but ordering (Share Availability follows Share Conversation / Recurring Availability) should be preserved. *(unchanged)*
5. ~~Reminder endpoints~~ — **resolved**: modifier `CREATE_REMINDER` → `backend.createReminder` → `POST /~backend/reminders/create`; cancel → `/~backend/reminders/cancel`; status `GET /~backend/reminders/{id}/{job}/job_status` (page.js 144678, 150028–150067; background.js 53239–53278). See §5.
6. Developer-only commands (~90) are enumerated by title only; gated behind `DEV_COMMANDS`; can be omitted from the clone. *(unchanged)*
7. ~~`SMART_SEND` / `FREE_TRIAL_ENDS_AT`~~ — **confirmed unused**: `cR.ZvD.SmartSend` / `cR.ZvD.FreeTrialEndsAt` are defined (page.js 127354) but never referenced anywhere else in page.js.

Still open:

8. `Key-snippetHelp` has CSS but no caller in this build — probably a removed Snippets-help surface; safe to omit.
9. `ShortcutsHelp-title` / `ShortcutsHelp-subtable-table-wrapper` / `Dropdown-role` / `.KeyCode-Keys` are CSS-only leftovers; omit from the clone unless matching legacy markup is desired.
10. The `GenericDropdown` letter navigation (`j`/`n`/`k`/`p`) is disabled by a boolean prop (`sY`) whose exact meaning (typeable field vs. not) was inferred, not read from a call site.

---

## Review log

Reviewed 2026-11-23 against `pretty/web_38dcdc18d91b0a52a609.page.js`, `pretty/web_style.page.css`, `pretty/electron_main.js` and `index/*` (grep + sed windows only).

### Claims checked (34)

| # | Claim | Source | Result |
|---|---|---|---|
| 1 | `.Command` `z-index:3004`, absolute inset 0, flex start | css 143988–143998 | ✓ |
| 2 | `.Command-inner` `width:680px; top:calc(50% - 199px); padding-top:16px; max-height:100%` | css 144062–144068 | ✓ |
| 3 | `.Command-inner` bg `#1a1a1a` / Carbon `#686d77` / Origin dark token; radius 4px legacy vs `--origin-radius-large`; both box-shadows | css 144025–144060 | ✓ |
| 4 | `.Command-input` Operator Mono 21px/28px, ls −0.0225em, `top:4px` (the 144188 rule says `top:3px`, overridden by 144252 `top:4px`) | css 144188–144258 | ✓ |
| 5 | `.Command-input-container` `height:32px; margin:24px 0` | css 144151 | ✓ |
| 6 | `.Command-header` `margin:0 36px; padding-bottom:16px; inset shadow`; `-header-text` 14px/20px `top:3px; margin-left:33px`; `-header-icon` 20×20 `top:1px` | css 144078–144140 | ✓ |
| 7 | `.Command-suggestions` `max-height:244px`; `.Command-SNOOZE` 224px | css 144294–144300 | ✓ |
| 8 | `.Command-item` `min-height:60px; padding:20px 36px; margin-bottom:-8px; color:hsla(0,0%,100%,.5)` | css 144303 | ✓ |
| 9 | `.Command-item-tick` 14×11 data-URI check, `top:6px`; `+ .Key{margin-left:8px}` | css 144731–144742 | ✓ |
| 10 | `Command-gradient` 5s linear infinite | css 144263, 145144 | ✓ |
| 11 | `.Key` `border-radius:3px; max-height:18px; min-width:19px; margin-left:4px; padding:1px 5px 5px 5px`; `.Key-inner` 12px bold lh12 `top:3px` | css 15364–15400, 15866–15905 | ✓ |
| 12 | `.Key.Key-shortcutsPane` Snow bg `#abb7c5`, Carbon `#555b64`, color `#fff` | css 15405–15470 | ✓ |
| 13 | `.Key.Key-tutorial` padding/weight | css 15915–15950 | ✓ values; animation/margin wording tightened |
| 14 | `.ShortcutsHelp-inner` `width:clamp(260px, 423px, 24.47vw + 33*(1440px - 100vw)/480)` | css 188983 | ✓ |
| 15 | `.ShortcutsHelp-close` `top:36px; right:2rem; 12×12; ::before inset -12px` | css 189004–189122 | ✓ |
| 16 | `.ShortcutsHelp-column` `height:calc(100% - 80px); padding-top:4px` | css 189274 | ✓ |
| 17 | `.ShortcutsHelp-shortcut-row-highlighted` `hsl(220,45%,97%)` | css 189406 | ✓ |
| 18 | `.Dropdown` `top:10px; z-index:2`; `.Dropdown-button` Operator Mono 14px/20px `top:2px`; `.Dropdown-menu-item` `height:32px` | css 143734–143876 | ✓ |
| 19 | `.MultiSelectShortcuts` `padding:32px 2rem`; header `padding-bottom:24px`, span 16px | css 212780–212800 | ✓ |
| 20 | `KeyRepeat` delay 250 / throttle 65 / failsafe 2000 | page.js 230129–230138 | ✓ |
| 21 | Go-menu hold 200 ms | page.js 363671–363673 | ✓ (added 2400 ms auto-hide) |
| 22 | Suggestions `slice(0,10)` until interaction | page.js 343518 | ✓ |
| 23 | Reserved label names list | page.js 127389 | ✓ |
| 24 | Sentinels `4e12` (someday) / `5e12` (never); defaults `{DAYS:2, HOURS:8, MINUTES:0}` | page.js 127442–127448 | ✓ |
| 25 | `commandScore` constants (×1 / ×0.9 / ×0.8 / ×0.3 / 0.999ⁿ / ×0.1 transposition / ×0.9999 case / 0.99 prefix) | page.js 60388–60410 | ✓ |
| 26 | Dropdown `cycle()` flash 50 ms | page.js 343239–343243 | ✓ |
| 27 | Command nudge set 3 s after mount | page.js 431880 | ✓ (clarified: App root mount, only if `commandNudge` is null) |
| 28 | Ask AI row: flag `ASK_AI_FROM_CMD_K`, online, `< 5` results `≥ .98`, 48-char truncation | page.js 350099–350110 | ✓ |
| 29 | `mod+k` / `mod+shift+k` toggle palette | page.js 353212 | ✓ |
| 30 | `\|` / `ctrl+\|` view raw source | page.js 429609 | ✓ |
| 31 | `ctrl+0` (mac) / `alt+shift+0` add account | page.js 431508 | ✓ |
| 32 | Electron `CommandOrControl+Shift+]` / `[`, `Shift+CommandOrControl+W` | electron_main.js 3964, 4091, 4098 | ✓ |
| 33 | `?` opens Shortcuts help only for non-AI-agent accounts | page.js 389685 | ✓ (region list completed: + AUTO_RESPONSES) |
| 34 | GoMenu rows and order | page.js 421480–421530 | ✓ (added MS/unified hide flags) |

### Corrections made (10)

1. §4.2.2 `right` in the thread list does **not** "move focus right / open thread": `_handleRightArrow` only closes the pinned-nav label switcher (flag `PINNED_FOLDER_NAV`), otherwise `preventDefault`.
2. §4.2.3 `tab` in the thread pane does **not** cycle links: `_handleTab` focuses the reply draft / calendar invite / auto-response chip. `enter` behaviour spelled out from `_handleEnter`.
3. §4.2.4 `mod+shift+z` Send Instantly: binding site found (`NotificationsController`, page.js 388837) — "unconfirmed" removed; new row in §4.2.1 with its region set.
4. §4.2.2 Go-to panel: added 2400 ms auto-hide, Microsoft/unified hide conditions on Starred/Muted/Other/Inbox rows, no sub-header rows, click clears selection.
5. §4.7 Developer section keys are `ctralt`-dependent (`control t` on mac, `alt t` elsewhere), not fixed `control`.
6. §4.2.1 `?` region list completed (AUTO_RESPONSES; exact enum names).
7. §3.4 `.Key.Key-tutorial` animation is `Key-breathe ease-in-out .4s infinite alternate` with `.enter{padding-top:4px}`; margins are `margin-left/right:1px`.
8. §3.4 `.KeyCode`: `KeyCode-leftAlign` is mac-only; `.KeyCode-Keys` (capital K) is a dead selector; added `.inline .Key-inner{top:-3px}`, `:first-child{margin-top:0}`, `min-width:0`, `.HintTooltip .KeyCode-keys{display:flex}`.
9. §4.3 nudge: timer belongs to the App root, guarded by `commandNudge === null`.
10. §4.1 focus-region list was missing `SELECTION_COMMAND`.

### Gaps filled

- §3.7.1 `Command-tutorial-welcome`, `Command-tutorial-tooltip`, `-tooltip-body`, `-tooltip-footer` (+ `.wide`, `.footer-only`, `.no-animation`, `.no-margin`, `.header`, `.header-text`, `.mark-done-header`, `.body`, `.emoji`) — styles, roles and all tutorial strings.
- §3.7.2 `CommandController`, `ShortcutsHelpController` (hidden under attachment preview), dead CSS `ShortcutsHelp-title`, `ShortcutsHelp-subtable-table-wrapper`, `Dropdown-role`, `KeyCode-Keys`, JS-only `Key-pressed`.
- §3.7.3 `Key-alert-text`, `Key-confirmAction`, `Key-labelSwitcher`, `Key-threadStatus`, `Key-snippetHelp`, `Key-tutorial-bar` (+ `is-word`, `mod-mac`, `mod-windows`, `mod-key`), `Key-knowledge-base-sidebar-shortcut`, `Key-snippets-sidebar-shortcut`, `KeyGroup`, `Keyword`, `.KeyCode.blue .Key` — with the `components_key` prop→class map in §2.4.
- §3.7.4 `SelectionCommand`, `-ai`, `-ai-button`, `-quote-button`, `-quote-keys`, `-separator` (text-selection toolbar; not in any other spec) and its focus region.
- §3.7.5 `GenericDropdown-*` (14 classes), `GenericList-*` (8), `DropdownSelector-*` (7) summarised with cross-reference to spec 16.
- §4.2.4 recipient list `mod+c` / `mod+x` (from `index/key_combos.txt`: `mod+x` was unlisted).
- §6 strings: tutorial overlay, tutorial bar, quick-tips bar, welcome alert, undo-send popup, selection toolbar.
- `index/key_combos.txt` reconciliation: every combo is now covered; `cmd+k` / `cmd+z` entries are telemetry `source` strings (page.js 348084–348582, 350018, 311652), not bindings.
- `index/ui_strings.txt`: `Welcome to Superhuman Command`, `From here, you can do anything.`, `Use Superhuman Command to access any feature…`, `Next time, hit`, `G then F/L` all now referenced.
- `docs/spec/shortcuts.json`: fixed `MOVE_RIGHT`, `CYCLE_LINKS`, `SEND_INSTANTLY`; added `RECIPIENT_COPY_CUT`.

### Remaining open questions

See §8 items 4, 6, 8–10.
