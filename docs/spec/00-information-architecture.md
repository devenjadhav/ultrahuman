# 00 — Information Architecture & Navigation

Source of truth: Superhuman web bundle `38dcdc18d91b0a52a609` (2026-11-20) + Electron shell (`electron_main.js`, `electron_index.js` tab bar, preloads). Line numbers below refer to `_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` (JS) and `_extracted/pretty/web_style.page.css` (CSS) unless stated otherwise. Anything not seen in source is tagged **(unconfirmed)**.

---

## 1. Purpose & scope

This document defines, for the Ultrahuman clone:

1. Every top-level **view** the app can be in (mail lists, thread, search, Ask AI, AI Home, calendar week/day, settings, team hub, login, public shared thread, MCP link, compose-from-mailto).
2. The **URL/route scheme** (`URLBar` class, JS 315006–315322) and the **history model** (`History` + `InMemoryHistory`, JS 141180–141360).
3. The **navigation shortcut** set (`g` chords, split-inbox tabs, account switching, app switcher, calendar/right-pane cycling, back/escape semantics).
4. **Multi-account** switching and the per-account URL prefix.
5. How **app state persists** (Baobab tree, history `state`, `localStorage`, `sessionStorage`, server-side settings).
6. The **shell layout** (left rail / left pane / content pane / right pane / overlays) with exact CSS for both themes.
7. A **tech-stack** readout of the bundle.

Out of scope (covered by sibling specs): thread list rows, thread pane internals, compose, calendar internals, settings panes, command palette contents, design tokens.

---

## 2. Component / DOM tree

### 2.1 Electron shell (native)

```
BrowserWindow
├── BrowserView  "tabBar"   (tabs.html → React app in electron_index.js, always topmost)
│   └── div.App.{snow|carbon|dark|light}   (height 100%, cursor default, overflow hidden)
│       └── div.TabBar                                     (40px tall, -webkit-app-region: drag)
│           ├── <WindowControlsMac>                        (Mac only, traffic lights)
│           ├── div.Tabs(.Tabs-Windows)                    (hidden while a demo account is active)
│           │   ├── div.Tabs-item.Tabs-tab.Tabs-tab-icons-{0|1|2}(.Tabs-tab-active)(.Tabs-tab-blurred)  × N
│           │   │   ├── div.Tabs-tab-title
│           │   │   │   ├── <AccountColorIndicator>        (hidden on login-screen tabs and calendar tabs)
│           │   │   │   └── span[title=email]  title text  (calendar tabs: <CalendarDayImage> + text minus "📆")
│           │   │   ├── <close_button>                     (only when >1 tab)
│           │   │   └── <copy_button>                      (not on login tabs; copies tab URL)
│           │   ├── <FindInPage>  (.FindInPage-input / -count / -close)
│           │   └── div.Tabs-item.Tabs-add   (8×8 "+" svg)
│           └── <MenuButton> + <WindowControlsWindows>     (Windows only)
└── BrowserView  per tab  (loads https://mail.superhuman.com/<path>#app, served through superhuman-app:// origin for local assets)
```

Main process: `Window` class (electron_main.js 7189) keeps exactly two BrowserViews visible: tab bar + current tab (`getCurrentTabBrowserView` 7455). Each tab is created by `_createTabBrowserView(path, accountThemeSetting)` (7665).

### 2.2 Web app (one per tab)

```
html.Theme-{snow|carbon}.Theme-{light|dark}(.isDesktop)(.isElectronNativeWithoutBackdrop)(.hasPoppedOutDraft)   ← font-size: 18px (1rem = 18px)
└── body(.isAiDisclaimerBannerVisible)
    └── <TopPage>  ── decides: install page | login (/new, /~login) | public thread (/teams/…) | MCP (/mcp/link) | <Main>
        └── div.MainContainer.Provider-{google|microsoft|default}
              .Left-Pane-visible .isInboxZero .hasPinnedFolder .isSettingsVisible .isStatusBarVisible
              .isBlurred .isBackgroundExtraBlurred .isSeeYourWeekVisible .has-attachment-preview
              .isTutorialActive .isTutorialRecentlyCompleted                          (JS 432184)
            ├── <Backdrop>                               (inbox-zero / SYW / settings / team-hub backgrounds)
            ├── <ai_disclaimer_banner>                   (optional, 32px)
            ├── div.Main                                 (flex row; JS 432221)
            │   ├── div.LeftRail                         (40px; JS 388169)
            │   │   ├── div.LeftRail-AIButton-Wrapper(.LeftRail-AIButton-active) > div.LeftRail-AIButton > svg.LeftRail-AIButton-glyph   ("Ask AI")
            │   │   ├── nav.LeftRail-app-switcher
            │   │   │   ├── div.LeftRail-app-switcher-button-highlight(.on-calendar)
            │   │   │   ├── button.LeftRail-app-switcher-button.mail-icon(.active)      tooltip "Mail  1"
            │   │   │   └── button.LeftRail-app-switcher-button.calendar-icon(.active)  tooltip "Calendar  2"
            │   │   └── div.LeftRail-clickable-back-area#left-rail-clickable-back-area  (only when canMoveBackStack || threadPaneVisible || not on home label)
            │   ├── div.LeftPane(.LeftPane-open .LeftPane-on-top .LeftPane-pinned-folder .LeftPane-stacked-panels .LeftPane-InboxZero …)   (JS 419551)
            │   │   └── div.LeftPane-content(.LeftPane-content-Go)
            │   │       ├── <go_assistant>            when activePanel = "Go"       (AI "Go" assistant panel)
            │   │       └── <Wt>  = AI sidebar agent  when activePanel = "askAI"
            │   │   └── <en$> = LabelSwitcher layer (rendered here when PINNED_FOLDER_NAV flag, else as sibling of LeftPane)
            │   ├── div.LabelSwitcher-layer > div.LabelSwitcher(.LabelSwitcher-visible .LabelSwitcher-pinned …)   (folder/label menu, slides in from left rail)
            │   ├── div.ContentPane.layout-ContentPane                                   (JS 364102)
            │   │   ├── div.ThreadListView(.isVisible)                                   (JS 363899; visible when thread pane is NOT)
            │   │   │   ├── div.ThreadListHeader(.hidden .isSearch)  > div > [content] + div.ThreadListView-header-gradient(.show)
            │   │   │   │   └── div.ThreadList-header > div.ThreadList-header-container > div.ThreadList-header-label (folder name)
            │   │   │   │       + div.ThreadList-tab × N  (split-inbox folders)  + div.ThreadList-tab (active filter chip: "Unread"/"Important"/"Starred"/"No reply")
            │   │   │   │       + div.ThreadList-header-actions (search icon, split settings, settings gear, calendar)
            │   │   │   ├── <ThreadList>  | <AIHomepage> | <SemanticSearch> | <AssistedSearch>   (one of, by state)
            │   │   │   ├── <shared_split_tooltip> (optional)
            │   │   │   └── div.ThreadListHint > div.ThreadListHint-content   (multi-select hint "Selected N conversations in …")
            │   │   └── div.ThreadPaneView(.isVisible)  (absolute, covers ContentPane)
            │   │       ├── <ActionPane>  (.ActionPane-floating … back/up/down controls)
            │   │       └── div.layout-ThreadPane > div.ThreadPane …
            │   ├── <emH hasForm>  = RightPane host  → div.RightPane.layout-RightPane   (calendar day | contact | activity feed | settings menu | CRM / create-event forms)
            │   ├── <emV> Speedometer (optional), <egd>, <ert> NotificationController, <enX>, <en0> (Electron-only), <amplitude_container>
            ├── <era>, <egD SeeYourWeekPage (isBootstrapDone)>, <egu>, <enG>, <GA>, <YU CommandController (⌘K palette)>,
            │   <B4 status bar>, <GI>, <Gh>, <GC>, <ers>, <enQ>, <HU>, <knowledge_base_sync_status_watcher>, <YH>, <enK hide=…>
            └── Layers (portal targets): "modal" → Dialog / Alert-container / Backdrop; tooltips; attachment preview; ShortcutsHelp
```

Go menu (`g` chord hint) renders as `div.MultiSelectShortcuts > div.MultiSelectShortcuts-header("Go to…") + table.MultiSelectShortcuts-table` inside the LeftPane area when `goMenu.isVisible` (JS 421480).

---

## 3. Visual spec (layout containers)

All measurements exact from CSS. `rem` = 18px (`html { font-size: 18px }`, CSS 27647). Light = `.Theme-snow` / `.Theme-light`; Dark = `.Theme-carbon` / `.Theme-dark`. Where origin themes (`.Theme-light/.Theme-dark`) override, the var() is given.

### 3.1 Root & Main

| Selector | Property | Light (snow) | Dark (carbon) | Origin light/dark override |
|---|---|---|---|---|
| `html` | font-size / height | 18px / 100vh | same | — |
| `html.isElectronNativeWithoutBackdrop` | margin-top / height | `var(--native-tabbar-height)` / `calc(100vh - var(--native-tabbar-height))` | same | tab bar is 40px (see 3.9) |
| `.Main` | layout | `height:100%; display:flex; flex-flow:row; position:relative; overflow-y:hidden; overflow-x:auto; scrollbar-width:thin` | same | — |
| `.Main::-webkit-scrollbar` | size | 11px × 11px | 12px × 12px | — |
| `.Main::-webkit-scrollbar-thumb` | style | `width:7px; border:2px solid transparent; background:rgba(0,0,0,var(--scroll-opacity)); border-radius:100px` | + `box-shadow: 0 0 0 .75px hsla(0,0%,100%,.2) inset` (`:active` .4) | — |
| `.Main` | `--scroll-opacity` | 0 → 0.5 on `.showScrollBar` / thumb hover; `transition: --scroll-opacity .2s ease-in-out` | same | — |
| `.isStatusBarVisible .Main` | height | `calc(100% - 32px)` | same | — |

### 3.2 LeftRail (40px app rail)

| Selector | Property | Light | Dark | Origin override |
|---|---|---|---|---|
| `.LeftRail` | box | `display:flex; flex-direction:column; align-items:center; width:40px; min-width:40px; padding:36px 0 0 0; z-index:3` | same | — |
| `.LeftRail` | background | `#fff` | `#27292d` | `var(--origin-color-background-base-default)` |
| `.LeftRail` | border-right | `1px solid rgba(0,0,0,.09)` | `1px solid hsla(0,0%,100%,.09)` | `1px solid var(--origin-color-border-base-default)` |
| `.isInboxZero .LeftRail` | bg / border | `background:none; border-right:1px solid transparent; transition: background 200ms ease-out, backdrop-filter 200ms ease-out, fill 200ms ease-out, stroke 200ms ease-out` | same | same |
| `.Left-Pane-visible.isInboxZero .LeftRail` | glass | `background:rgba(0,0,0,.3); backdrop-filter:blur(35px); border-right:1px solid hsla(0,0%,100%,.085)` | same | `background: color-mix(#000, transparent 70%)` |
| `.LeftRail-app-switcher` | pill | `position:relative; display:flex; flex-direction:column; row-gap:4px; align-items:center; margin:24px auto 0; width:30px; border-radius:15px; padding:4px` (`:first-child { margin-top:-9px }`) | same | — |
| `.LeftRail-app-switcher` | background | `#f2f4fa` | `rgba(24,25,26,.5)` | light `var(--origin-neutral-10)`, dark `var(--origin-neutral-100)` |
| `.LeftRail-app-switcher-button-highlight` | sliding puck | `position:absolute; top:3px; left:3px; width:24px; height:24px; border-radius:12px; background:#fff; box-shadow:0 0 .5px 0 rgba(0,0,0,.1), 0 0 6px 0 rgba(0,0,0,.15); transition: transform 75ms cubic-bezier(.25,.08,.01,.96)`; `.on-calendar { transform: translateY(29px) }` | `background:#363a40` | `var(--origin-color-background-elevated-default)` |
| `.LeftRail-app-switcher-button` | button | `display:flex; align-items:center; justify-content:center; width:24px; height:24px; border-radius:12px` | same | — |
| `.LeftRail-app-switcher-button [fill*=red]` | icon fill | `#919295` | `#5d5e5f` | `var(--origin-color-menu-icon-default)` |
| `.isInboxZero .LeftRail .LeftRail-app-switcher` | bg | `rgba(0,0,0,.15)` | same | — |

### 3.3 LeftPane (AI sidebar / pinned folder nav / Go)

| Selector | Property | Light | Dark | Origin override |
|---|---|---|---|---|
| `.LeftPane` | box | `display:flex; flex-direction:column; overflow:hidden; position:relative; z-index:2; width:0; min-width:0; border-right:0 solid rgba(0,0,0,.09); transition: min-width 200ms ease, border-width 200ms ease` | border-right-color `hsla(0,0%,100%,.09)` | — |
| `.LeftPane` | background | `#fff` | `#27292d` | `var(--origin-color-background-base-default)` |
| `.LeftPane .LeftPane-content` | width | `clamp(300px, 416px, 23.61vw + 33*(1440px - 100vw)/480)`; `transform: translateX(calc(-1 * <same clamp>))`; `transition: transform 200ms ease, width 200ms ease` | same | — |
| `.LeftPane-on-top` | z-index | 4 | same | — |
| `.LeftPane-pinned-folder:has(.LabelSwitcher-exiting)` | z-index | 2 | same | — |
| `@media print .LeftPane` | display | none !important | | |

### 3.4 LabelSwitcher (folder menu)

| Selector | Property | Light | Dark | Origin override |
|---|---|---|---|---|
| `.LabelSwitcher` | position | `user-select:none; z-index:2; min-width:300px; position:fixed; top:0; left:40px; bottom:0; width:30vw; max-width:416px` | same | — |
| `.isDesktop .LabelSwitcher` | top | `var(--native-tabbar-height)` | | |
| `body.isAiDisclaimerBannerVisible .LabelSwitcher` | top | 32px (`calc(var(--native-tabbar-height) + 32px)` on desktop) | | |
| `.LabelSwitcher` | hidden state | `transform:translateX(-100%); opacity:0; transition: transform 200ms ease, opacity 200ms ease, min-width 200ms ease, width 200ms ease, clip-path 200ms ease; clip-path: inset(0 -30px -30px -30px)` | same | — |
| `.LabelSwitcher-visible .LabelSwitcher` | shown | `transform:translateX(0); opacity:1` | | |
| `.LabelSwitcher` | background | `#fff` | `#18191a` | `var(--origin-color-background-elevated-subdued)` |
| `.LabelSwitcher` | shadow | `0 0 30px 0 rgba(0,0,0,.1), 0 0 .5px 0 rgba(0,0,0,.05)` | `0 0 30px 0 #000` | `var(--origin-elevation-base-high)` |
| `body:has(.isStatusBarVisible) .LabelSwitcher` | bottom | 32px | | |

### 3.5 ContentPane / ThreadListView / ThreadPaneView

| Selector | Property | Light | Dark | Origin override |
|---|---|---|---|---|
| `.ContentPane` | box | `display:flex; flex-flow:column; flex:1 1 auto; overflow:clip; position:relative; z-index:1` | same | — |
| `.layout-ContentPane` | width | `flex:1 1 auto; width: calc(640px + 8rem)` (= 784px); `min-width:520px` | same | — |
| `.ThreadListView` | box | `height:100%; display:flex; flex-direction:column; position:relative; padding:0 6px` | same | — |
| `.ThreadListView` | background | `#fff` | `#27292d` | `var(--origin-color-background-base-default)` |
| `.isInboxZero .ThreadListView` | bg | `background:none; transition: background 200ms ease-out` (`.isDesktop`: transition none) | | |
| `.ThreadListView:not(.isVisible,.isLoadingSkeleton) .ThreadListItem` | perf | `content-visibility:hidden` | | |
| `.ThreadPaneView` | box | `display:none; flex:1 1 auto; position:absolute; z-index:2; width:100%; height:100%; top:0; justify-content:center; container-type:inline-size; container-name:thread-pane-view` | same | — |
| `.ThreadPaneView.isVisible` | display | flex | | |
| `.ThreadPaneView` | background | `#fff` | `#27292d` | `var(--origin-color-background-base-default)` |
| `.layout-ThreadPane` | flex | `flex: 1 1 calc(640px + 8rem)` | | |
| `.ThreadPane` | box | `height:100%; width:100%; margin:auto; display:flex; flex-flow:column; align-items:center` (`.hasPoppedOutDraft`: `align-items:flex-start`) | | |
| `.ThreadPane-header` | | `font-size:12px; max-width:calc(640px + 8rem); padding: 24px 4rem 20px 4rem` | | |

### 3.6 ThreadListHeader & split-inbox tabs

| Selector | Property | Light | Dark | Origin override |
|---|---|---|---|---|
| `.ThreadListHeader` | | `transition: opacity 150ms ease; z-index:1; background: hsla(0,0%,100%,.9)` | `rgba(39,41,45,.9)` | `var(--origin-color-background-base-default)` |
| `.ThreadListHeader.hidden` | | `visibility:hidden; opacity:0` (when `hideUIChrome`) | | |
| `.isInboxZero .ThreadListHeader` | bg | none | | |
| `.ThreadList-header` | padding | `padding: 32px 8rem 20px 3.5rem` (left 44px when `.Left-Pane-visible` or `max-width:1152px`) | same | — |
| `.isInboxZero.isSettingsVisible .ThreadList-header` | width | `calc(100vw - clamp(260px, 423px, 24.47vw + 33*(1440px - 100vw)/480)); padding-right:0` | | |
| `.ThreadList-header-container` | | `display:flex; flex-wrap:wrap` | | |
| `.ThreadList-header-label` | type | `font-family:"Superhuman Adelle",…; font-size:16px (17px at 1dppx); font-weight:normal; line-height:24px; -webkit-font-smoothing:antialiased; max-width:100%` | same | origin: `SuperMailSans, "Superhuman Adelle", …` |
| `.ThreadList-header-actions` | | `opacity:1` (`left:10px` relative when Left-Pane-visible; `opacity:0` when `.isInboxZero.isSettingsVisible`) | | |
| `.ThreadList-tab` | chip | `display:inline-block; height:22px; margin-right:1.5rem; margin-top:1px; border-radius:6px; padding:0 8px; cursor:pointer; border:1px solid #dee1e6; color:#72c0ea` | `border:1px solid hsla(0,0%,100%,.3); color:#72c0ea` | `color: var(--origin-color-link-text-primary)` |
| `.ThreadList-tab + .ThreadList-tab` | | `margin-left:5px` | | |
| `.ThreadList-tab:hover` | | `border-color:#72c0ea` | same | `var(--origin-color-actions-unread)` |
| `.ThreadList-tab:focus` | | `border-color:#aeb1dd; color:#aeb1dd` | same | border `var(--origin-color-border-base-active)`, color `var(--origin-color-actions-unread)` |
| `.isInboxZero .ThreadList-tab` | | `border:1px solid hsla(0,0%,100%,.3); color:#fff; transition: color 250ms ease, border-color 250ms ease` | same | `var(--origin-color-text-light-default)` |
| `.ThreadList-tab .ThreadList-tab-filter` | type | `display:inline-block; font-size:12px (13px @1dppx, letter-spacing .005em); font-weight:bold; line-height:20px; top:-2px` | | |
| `.ThreadList-tab-close` | | `padding:8px; margin:-8px -8px 0 0; cursor:pointer; display:inline-block; top:-2px`; `opacity:1` on tab focus | | |

### 3.7 RightPane

| Selector | Property | Light | Dark | Origin override |
|---|---|---|---|---|
| `.RightPane`, `.layout-RightPane` | background | `hsl(216,100%,99%)` | `#18191a` | `var(--origin-color-background-base-accent)` (legacy-origin light `#fafcff`, dark `#18191a`) |
| `.RightPane` | box | `display:flex; flex-flow:column; position:relative; z-index:0; word-wrap:break-word; transition: display 300ms ease-out` | | |
| `.RightPane` | border-left | `1px solid rgba(0,0,0,.09)` | same | `var(--origin-color-border-base-default)` |
| `.RightPane > div:not(.Footer-content)` | | `position:relative; flex:1; min-height:12px` | | |
| `.isInboxZero .RightPane` | display | none | | |
| width (derived) | | `clamp(260px, 423px, 24.47vw + 33*(1440px - 100vw)/480)` — derived from the header width rule and ActivityFeed JS width math (`max(260, min(.2447*innerWidth + 33*(1440-innerWidth)/480, 423))`, JS 419605). Treat as the right-pane width. | | |

### 3.8 Go menu overlay (`.MultiSelectShortcuts`)

| Selector | Property | Light | Dark | Origin override |
|---|---|---|---|---|
| `.MultiSelectShortcuts` | padding | `32px 2rem` | | |
| `.MultiSelectShortcuts-header` | | `padding-bottom:24px` | | |
| `.MultiSelectShortcuts-header > span` | type | Adelle 16px/24px (17px @1dppx), normal, `color: rgba(0,0,0,.8)` | `hsla(0,0%,100%,.85)` | `var(--origin-color-text-base-default)` |
| `.MultiSelectShortcuts-table` | | `border-collapse:collapse; white-space:nowrap; width:100%`; `td { padding-top:4px }` | | |
| `.MultiSelectShortcuts-subheader td span` | | 12px bold / 16px, `rgba(0,0,0,.35)` | `hsla(0,0%,100%,.35)` | `var(--origin-color-text-base-accent)` |
| `.MultiSelectShortcuts-shortcut-name` | | Adelle 12px (13px @1dppx) | | |

### 3.9 Native tab bar (electron_index.js CSS-in-JS)

| Selector | Property | Light (.App.snow / .light) | Dark (.App.carbon / .dark) |
|---|---|---|---|
| `.TabBar` | | `-webkit-app-region:drag; height:40px; position:relative; left:0; right:0; border-bottom:1px solid rgba(0,0,0,.1); transition: border-color 150ms ease` | `border-color: hsla(0,0%,100%,.1)`; origin: `var(--origin-color-border-base-subdued)`; transparent when backdrop mode; `opacity:0` when hidden |
| `.Tabs` | | `display:flex; margin-left:75px; margin-right:75px; margin-top:1px; user-select:none` (`.Tabs-Windows`: 129px both sides) | |
| `.Tabs-item` | tab | `cursor:pointer; -webkit-app-region:no-drag; position:relative; padding:0 1em; font-size:.8em; height:24px; line-height:22px; margin:7px 0 8px 8px; overflow:hidden; word-break:break-all; text-align:center; border-radius:4px; border:1px solid rgba(0,0,0,.1); color:rgba(0,0,0,.4); transition: border-color 150ms ease, color 150ms ease, opacity 50ms ease-out` | `border-color:hsla(0,0%,100%,.1); color:hsla(0,0%,100%,.4)`; origin: `border-color:var(--origin-color-border-base-subdued); color:color-mix(var(--origin-color-text-base-default), transparent 40%)` / dark `var(--origin-neutral-20)` |
| `.Tabs-tab` | | `flex:1 1 100%` | |
| `.Tabs-tab-active` | | `color:rgba(0,0,0,.85); min-width:125px` | `hsla(0,0%,100%,.85)`; origin `var(--origin-color-text-base-default)` / `var(--origin-color-text-light-default)` |
| `.Tabs-tab-blurred` | | `opacity:.8` (window not focused) | |
| `.Tabs-tab-title` | | `font:inherit; mask-image: linear-gradient(to left, transparent 6px, #000 26px)` (active: `transparent 25px, #000 45px`) | |
| `.Tabs-add` | "+" | `flex:0 0 auto; width:24px; height:24px; padding:0; margin-left:0; border:1px solid transparent !important; fill:#81868d; transition: background 150ms ease, fill 150ms ease` | `fill:#959ba4`; origin `var(--origin-color-icon-base-subdued)` / `var(--origin-color-icon-light-default)` |

---

## 4. Behavior & interactions

### 4.1 View inventory

| # | View | How entered | Backing state (Baobab tree) | Route | Focus region | Notes |
|---|---|---|---|---|---|---|
| 1 | **Home list** = Important (or Inbox when `unifiedInbox` setting on) | `g i`, left-rail Mail, Esc back-stack exhaustion, app launch | `threadListView.matcher` label `SH_IMPORTANT` / `INBOX` | `/` (`/<email>`) ; `/inbox` only if AI-home-default flag | `THREAD_LIST` | `labels.homeLabel()` JS 267793 |
| 2 | **Other** split | `g o`, header tab | label `SH_OTHER` | `/inbox/other` | `THREAD_LIST` | `g o` → `INBOX` when unified |
| 3 | **Split inbox** (user/template split) | header tabs, `tab`/`shift+tab`, ⌘K "go to X Inbox" | matcher `isSplitInbox()`, `splitInboxSlug` | `/inbox/<splitSlug>` | `THREAD_LIST` | splits from `account.getEnabledSplitInboxes()` |
| 4 | **Starred** | `g s` (not Microsoft) | label `STARRED` | `/label/starred` | `THREAD_LIST` | also filter chip `shift+s` |
| 5 | **Reminders** (snoozed) | `g h` | label `SH_SNOOZED` slug `reminders` | `/label/reminders` | `THREAD_LIST` | legacy alias `snoozed` |
| 6 | **Done** (archive) | `g e` | label `SH_ARCHIVED` slug `done` | `/label/done` | `THREAD_LIST` | `g e` resolves `bySlug["archived"]` alias |
| 7 | **Drafts** | `g d` | label `DRAFT` slug `draft` | `/label/draft` | `THREAD_LIST` | |
| 8 | **Sent** | `g t` | label `SENT` | `/label/sent` | `THREAD_LIST` | |
| 9 | **Scheduled** (send later) | label menu / ⌘K | label `SH_SCHEDULED` | `/label/scheduled` | `THREAD_LIST` | no `g` chord |
| 10 | **Spam** / "Junk Email" (MS) | `g !` | label `SPAM` | `/label/spam` | `THREAD_LIST` | `isSpamView()` |
| 11 | **Trash** / "Deleted Items" (MS) | `g #` | label `TRASH` | `/label/trash` | `THREAD_LIST` | `isTrashView()` |
| 12 | **All Mail** | `g a` | label `SH_ALL` | `/label/all` | `THREAD_LIST` | |
| 13 | **Muted** | `g m` / `g shift+m` (not MS) | label `SH_MUTED` | `/label/muted` | `THREAD_LIST` | |
| 14 | **Snippets** | `g ;` | label `SH_SNIPPETS` | `/label/snippets` | `THREAD_LIST` | list of snippet "threads"; `in:snippets` search alias |
| 15 | **Knowledge Base** | ⌘K / deeplink | label `SH_KNOWLEDGE_BASE` | `/knowledge-base` (no `/label/`) | `THREAD_LIST` | requires AI enabled, else redirected home |
| 16 | **User label / folder / auto-label** | label menu (`←` from list), ⌘K "go to" | label by slug | `/label/<slug>` | `THREAD_LIST` | |
| 17 | **Search results** | `/`, `mod+/`, `&`, header search icon | `threadListView.isSearching=true`, `query`, `initialQuery` | `/search/<query>` (`/search` empty) | `SEARCH_BAR` → `THREAD_LIST` | `ToggleSearchAction` prefixes `in:<slug>` / `-in:inbox` / `is:starred` for current folder |
| 18 | **Ask AI (semantic search)** | ⌘K / Ask AI from search | `semanticSearch.show`, `sessionId` | `/search/ask/<query>` | `SEMANTIC_SEARCH_RESULT` | |
| 19 | **AI Home** | flag `AI_HOMEPAGE`; Esc when `AI_HOME_DEFAULT_VIEW` | `threadListView.isAIHomepage` | `/home` (or `/` when default-view flag) | `AI_HOMEPAGE` | `ShowAIHomepageAction` also opens See-Your-Day in right pane |
| 20 | **Thread (conversation) pane** | Enter / click on row | `contentPane.threadPaneViewVisible`, `threadPane.threadId`, `threadListView.threadId` | `<list route>/thread/<threadId>` | `THREAD_MESSAGES` | overlays list inside ContentPane |
| 21 | **Calendar — See Your Week** | `2`, left-rail Calendar | `seeYourWeek.activeDate`, `renderMode` (CREATE_EVENT / SHARE_AVAILABILITY / RECURRING_AVAILABILITY) | `/calendar/week[/<YYYY-M-D>]` | `SEE_YOUR_WEEK` / `SHARE_AVAILABILITY` | full-screen overlay (`isSeeYourWeekVisible`) |
| 22 | **Calendar — See Your Day** (right pane) | `0` cycle, `-`/`=`, `t` | `rightPane.calendarDate` | none (not in URL) | n/a | right pane content |
| 23 | **Contact pane** (right pane) | `0` cycle, select thread | `rightPane.contactEmail` | none | n/a | |
| 24 | **Activity feed / Recent Opens** (right pane) | `0` cycle | `rightPane.activityFeedVisible`, `showFeedOverInboxZero` | none | n/a | gated by `activityFeedEnabled` |
| 25 | **Settings menu** | header gear, ⌘K "Settings" | `settingsVisible=true`; `rightPane = { settingsMenu: <previous rightPane> }` | none | varies | **replaces the right pane**; `.isSettingsVisible` on MainContainer; restored on hide |
| 26 | **Team hub screens** | ⌘K, deeplinks, URL | `showManageTeamScreen`, `showTeamFeaturesScreen`, `showTeamSecurity`, `showTeamActivityScreen`, `showAdminToolsFeaturesScreen`, `showTalkToSalesScreen`, `showJoinTeamScreen`, `bulkReferInviteScreen.show` | `/team-settings/<section>` | `TEAM_HUB`, `MANAGE_TEAM`, `TEAM_FEATURES`, `TEAM_SECURITY`, `TALK_TO_SALES`, `JOIN_TEAM` | full-screen overlays over mail |
| 27 | **Invite / bulk refer** | deeplink `refer` | `bulkReferInviteScreen.show` | `/<email>/invite` | `BULK_REFER*` | |
| 28 | **Login / add account** | first run, `ctrl+0` (Mac) / `alt+shift+0` (Win), deeplink `add-account` | `newAccount` URL state | `/new`, `/~new`, `/~login/<result>`, `/<email>/~login/<…>` | `LOGIN` | `localStorage.addAccountModal` gates callback |
| 29 | **Public shared thread** | external link | separate `TopPage` branch (`PublicThread`) | `/teams/<teamId>/…/<containerId>` (containerId = path segment [4]) | — | read-only, `isPublicAccount` disables history writes |
| 30 | **MCP link** | external | — | `/mcp/link?request_id=` | — | OAuth-ish linking page |
| 31 | **Compose from mailto** | OS mailto handler | `compose.fields` | `/compose/<mailto:…>` (legacy `/~compose/`) | `COMPOSE_FORM` | app registers `navigator.registerProtocolHandler("mailto", "https://mail.superhuman.com/compose/%s")` |
| 32 | **Deeplink dispatcher** | external | — | `/deeplink/<name>[?role=]` | — | see 4.3 |

### 4.2 Route table (`URLBar`, JS 315159–315322)

Account prefix rule: `/<email>` is prepended **when running in Electron OR when more than one account is signed in** (`_stateToPathname`, JS 315168). Email segments are detected with `/([^\s<@]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)/`. All paths below may be prefixed by `/<email>`.

| Pattern | → URL state | Notes |
|---|---|---|
| `/` | `{}` → home label (or `aiHomepage` when `AI_HOME_DEFAULT_VIEW`) | `labelSlug` for `important`/`inbox` serializes to `/` |
| `/inbox` | `labelSlug: "inbox"` | written only when AI-home-default flag is on |
| `/inbox/other` | `labelSlug: "other"` | |
| `/inbox/<slug>` | `splitInboxSlug` | slug from `SplitInbox.getSlug()`; unknown slug falls back to home |
| `/inbox/thread/<id>` | `labelSlug:"inbox", threadId` | |
| `/label/<slug>` | `labelSlug` | `<slug>` must not look like a Gmail thread id or draft id |
| `/knowledge-base` | `labelSlug:"knowledge-base"` | special-cased, no `/label/` |
| `/home` | `aiHomepage:true` (flag) else `labelSlug:"home"` | |
| `/search` | `searchQuery:""` | assisted-search / history view |
| `/search/<q>` | `searchQuery:q` | `encodeURIComponent` |
| `/search/ask/<q>` | `semanticSearch:q, searchQuery:""` | |
| `/calendar/week` | `seeYourWeek:true` | focused day = most recent week start |
| `/calendar/week/<YYYY-M-D>` | `seeYourWeek:true, seeYourWeekFocusedDay` | regex `^\d{4}-\d{1,2}-\d{1,2}$`; serialized with ISODate |
| `/team-settings/<section>` | `teamSettingsSection` ∈ `team, features, security, activity, admin-features, talk-to-sales, join, add-to-team, create-team` | invalid → `team`; `?source=<slack>` on `features` sets Slack-install flag |
| `/<email>/invite` | `showBulkReferScreen:true` | |
| `/deeplink/<name>` | `deeplink:name` (+ `roleFilter` from `?role=`) | |
| `…/thread/<threadId>` | `threadId` | appended to any list route |
| `?filters=<important\|starred\|unread\|noreply>` | `filters:["SH_IMPORTANT"\|"STARRED"\|"UNREAD"\|"SH_NO_REPLY"]` | exactly one filter |
| `/new`, `/~new` | `newAccount:true` | |
| `/~login/<result>` | `newAccount:true, loginResult` | `loadPath` routes `/<email>/~login/…` to `account.loginCallback` |
| `/mcp/link` | `newAccount:true, linkRequestId (?request_id)` | |
| `/compose/<mailto…>` | `compose:{fields}` (parsed from mailto) | legacy `/~compose/…` same |
| `/teams/<teamId>/…` | `{ teamId, path }` | `TopPage` renders public thread; outside main app |
| `#!/<path>` | legacy hash route → converted via `replaceState` | `History.getPath` |
| `#app` / `#web` | not routes; `#app` forces native-app forwarding, `#web` forces web | `shouldForwardToNativeApp` JS 209616; Electron strips `#app` |
| Legacy: `/folder/<x>`, `label:filter` colon syntax | `_legacyPathnameToState` | keep for backwards compat (optional) |

Query params also read at boot: `branchName`, `version` (employee-only dev loaders), `source`, `via`, `email`, `utm_*`, `interstitialRedirect`, `external_auth_id`.

### 4.3 Deeplink names (`_respondToDeeplink`, JS 434200)

`upgrade`, `create-snippet`, `share-feedback`, `auto-archive`, `view-snippets`, `knowledge-base`, `add-to-team`, `create-team`, `manage-team`, `emoji-settings`, `refer`, `add-account`, `calendar-settings`, `reminder-settings`, `auto-archive-settings`, `auto-labels-settings`, `auto-labels-library`, `auto-drafts-settings`, `split-inbox-settings`, `split-library` (`?role=` filter), `ai-personalization`, `open-ask-ai`, `hide-empty-split-inboxes`, `get-me-to-zero`. Every deeplink first runs `ShowThreadListView(homeLabel)`, then opens the target dialog and focuses `DIALOG`. Unknown name → alert titled **"Update Required"** with body *"To see this feature, hit **Cmd+K** (Mac) or **Ctrl+K** (Windows) → **Check for Updates** to get on the latest version of Superhuman Mail."*

### 4.4 URL state object (what `urlBar.pushState/replaceState` accept)

```ts
type UrlState = {
  emailParam?: string;            // account prefix
  labelSlug?: string;             // /label/<slug> | / | /inbox/other | /knowledge-base
  splitInboxSlug?: string;        // /inbox/<slug>
  filters?: ("SH_IMPORTANT"|"STARRED"|"UNREAD"|"SH_NO_REPLY")[];
  threadId?: string;              // …/thread/<id>
  searchQuery?: string;           // /search/<q>  ("" = /search)
  semanticSearch?: string;        // /search/ask/<q>
  aiHomepage?: boolean;           // /home
  seeYourWeek?: boolean; seeYourWeekFocusedDay?: Date;   // /calendar/week[/date]
  teamSettingsSection?: string;   // /team-settings/<section>
  showBulkReferScreen?: boolean;  // /<email>/invite
  deeplink?: string; roleFilter?: string;
  newAccount?: boolean; loginResult?: string; linkRequestId?: string;
  compose?: { fields: MailtoFields };
  teamId?: string; path?: string; // /teams/…
  // only inside history.state, never in path:
  highlightedThreadId?: string; selectionState?: SelectionState;
  absoluteIndex: number; stackNumber: number; stackOffset: number;
}
```

### 4.5 History model (`History`, JS 141258–141360; `URLBar`, JS 315078–315145)

| Rule | Detail |
|---|---|
| Dual stacks | Every navigation writes to **both** `window.history` (pushState/replaceState) and an `InMemoryHistory` (max **50** entries; oldest dropped). Browser popstate is reconciled against the in-memory stack (`searchAndSetState`), resetting it if out of sync. |
| Entry state | `{absoluteIndex, stackNumber, stackOffset, highlightedThreadId?, selectionState?}`. |
| "Stacks" | `createNewStack({highlightedThreadId, selectionState})` marks the current entry as the start of a new stack and stores the list's highlighted thread + multi-select state on it. Called when opening a thread from a list (`ShowThreadAction`), entering search (`ToggleSearchAction`), composing new (`ComposeAction`). |
| `back()` | one browser step back (if `relativeIndex > min`). |
| `backStack()` | go back `-(stackOffset+1)` steps → returns to where the current stack began (i.e. from a thread back to the list, from search back to the folder). Exposed as `tree.canMoveBackStack` for the left-rail back area. |
| Thread presenter warm-up | Each pushed entry acquires a `ThreadPresenter` for its `threadId` (`_threadCache`) so back/forward restores instantly; released when entries are dropped. |
| Public account | `isPublicAccount` → no history writes at all. |
| `pushState` collapse rules | If previous state was `newAccount` and new isn't, or previous state was `seeYourWeek` → use `replaceState` instead (calendar week navigation never spams history). `pushState` is a no-op when the serialized path is unchanged. |
| Title update | Every push/replace/pop calls `_updateTitle()` (see 4.10). |
| Pop handling | `popState` → `RespondToUrlBarChange({action:"popState"})`; same handler as `loadUrl` at boot. `pushState`/`replaceState` actions are *not* re-dispatched to the view (view already updated). |
| Account change via URL | if `emailParam` differs from current account → `switchAccountEmail` (full account switch). |

### 4.6 `ShowThreadListView` semantics (JS 209172)

Options: `{ matcher?, filters?, keepFilter?, exitSearch?, orGoToTop?, threadId?, fromUrl?, preserveFocus?, source? }`.

- Filters: `keepFilter` keeps current filters; else explicit `filters`; else **remembered per label**: `tree.threadListView.lastFiltersForLabel[slug]`. Sort rules likewise `lastSortRulesForLabel[slug]` (cleared for the label you leave).
- `orGoToTop`: if the target matcher equals the current one → `threadList.scrollTo(0)` and highlight rank 0 (so `g i` twice = jump to top).
- When invoked while the thread pane is open: hide thread pane; if the current thread is in the target list keep it highlighted, else highlight first row and `SetRightPane`.
- Sets focus region to `THREAD_LIST` (or `AI_HOMEPAGE`) unless `preserveFocus` or header focused.
- If `activityFeedEnabled` and right pane empty → `ShowActivityFeed`.
- Split-inbox lists for ids in `cR.xX8` are pre-cached (`account.cacheList`).

### 4.7 Navigation shortcuts

Mousetrap-style strings. `mod` = ⌘ on Mac, Ctrl elsewhere. `ctralt` = **Ctrl on Mac, Alt on Windows/Linux** (`getCtraltKey`, JS 138890). Regions: shortcuts are registered per focus region via `RegionalShortcuts.inRegion([...])`.

**"Go to" chords** (regions: THREAD_LIST_HEADER, THREAD_LIST, AI_HOMEPAGE, LABEL_SWITCHER, ACTION_PANE, THREAD_MESSAGES_HEADER, THREAD_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, READ_ONLY_SNIPPET, AUTO_RESPONSES + B3 extras; JS 363757–363806). If See Your Week is open it is hidden first (unless creating an event).

| Keys | Action | Label |
|---|---|---|
| `g i` | `_goHome` → `ShowThreadListView(homeLabel, {exitSearch, orGoToTop})` | Important / Inbox |
| `g o` | `_goToOther` → `SH_OTHER` (or `INBOX` when unified); keeps filter if coming from Important | Other |
| `g s` | `_goToLabel("starred")` (hidden on Microsoft) | Starred |
| `g d` | `draft` | Drafts |
| `g t` | `sent` | Sent |
| `g e` | `archived` (alias of `done`) | Done |
| `g h` | `reminders` | Reminders |
| `g a` | `all` | All Mail |
| `g m`, `g shift+m` | `muted` (hidden on Microsoft) | Muted |
| `g ;` | `snippets` | Snippets |
| `g !` | `spam` | Spam / Junk Email |
| `g #` | `trash` | Trash / Deleted Items |
| `g u` | `_openThreadListView` — if thread pane open, return to list | (up to list) |
| `g l`, `g f` | open ⌘K palette prefilled with `"go to "` | labels / folders |

**Go-menu hint**: on a bare `g` keydown (no modifiers) in a go-region, after **200 ms** set `goMenu.isVisible=true`; auto-hide after **2400 ms** or on any other key (`_handleKey`, JS 363667–363673). Renders the "Go to…" table (strings in §6).

**Filters & search** (same regions; JS 363750–363756)

| Keys | Action |
|---|---|
| `/`, `mod+/`, `&` | toggle search (focus search bar; if already searching, select text). Disabled in Knowledge Base. |
| `shift+u` | toggle filter `UNREAD` |
| `shift+s` | toggle `STARRED` (not MS) |
| `shift+i` | toggle `SH_IMPORTANT` (not MS) |
| `shift+r` | toggle `SH_NO_REPLY` (not MS; not while in thread messages) |
| `esc` (in search) | `NavigateBackAction({backStack:true})` — exits search |

**Split inboxes / folders in header** (regions THREAD_LIST_HEADER, THREAD_LIST, AI_HOMEPAGE; JS 362878)

| Keys | Action |
|---|---|
| `tab` | next split inbox (repeats while held) — ⌘K "Next Split Inbox" (alias "Switch Split Inbox") |
| `shift+tab` | previous split inbox |
| `←` (in list) | open label/folder menu ("Open Label Menu" / "Open Folder Menu") |
| `enter`/`space` in header | activate focused tab |

**Thread pane back** (JS 358116)

| Keys | Action |
|---|---|
| `esc` | multi-select → clear; searching → focus search bar; AI-home-default → back to AI Home; else `ClearFilters` + `NavigateBackAction({backStack:true})` |
| `backspace` | same but `backStack:false` (one history step) |
| `u` (public docs) / `g u` | back to list **(`u` unconfirmed in source; `g u` confirmed)** |
| ActionPane `enter` / click back | `NavigateBackAction({backStack:true})` |

**Accounts** (GLOBAL region, not on demo account; JS 431497–431512)

| Keys | Action |
|---|---|
| `ctralt+1` … `ctralt+9` (ChromeOS: `ctrl+1..9`) | `SwitchAccountsAction({accountIndex: n-1})` if that many accounts |
| `ctrl+0` (Mac) / `alt+shift+0` (Win) | `SwitchAccountsAction({newAccount:true})` → add account / login |

**App switcher & calendar** (regions THREAD_LIST, THREAD_MESSAGES_HEADER, THREAD_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, ACTION_PANE, THREAD_LIST_HEADER, AUTO_RESPONSES, AI_HOMEPAGE; JS 431997–432010)

| Keys | Action |
|---|---|
| `2` | `ShowSeeYourWeek({focusedDay: today, source:"shortcut"})` — Calendar app |
| `1` | shown in left-rail tooltip for Mail; registration not located **(unconfirmed binding; implement as "back to mail / HideSeeYourWeek")** |
| `0` | `_cycleRightPane`: day calendar → week; else contact ↔ activity feed ↔ calendar (see 4.9) |
| `-` / `=` (`plus`) | See Your Day previous / next day |
| `t` | See Your Day today (flag `CREATE_EVENT_BUTTON`) |
| `b` / `shift+b` | create instant event / create event |
| `mod+shift+-`, `mod+shift+=`, `mod+shift+0` (Mac) · `alt+-`, `alt+=`, `alt+0` (Win) | same three while focus is anywhere (GLOBAL, incl. compose) |

**Global misc**

| Keys | Action |
|---|---|
| `mod+k`, `mod+shift+k` | toggle command palette (esc closes when query empty) |
| `mod+;` | "Use Snippet" palette |
| `?`, `mod+shift+?`, `mod+?`, `mod+shift+/` | Shortcuts help (`SHORTCUTS_HELP` region; `esc` closes) |
| `mod+d` | `CycleAppFocusSection` — cycle focus between main sections |
| `ctrl+/` (Mac) / `alt+/` (Win) | "Copy Private Link to Current Location" (`CopyUrlAction`) |
| `mod+shift+j` | New AI conversation (AI sidebar) |
| `c` | compose (list/thread regions; also LABEL_SWITCHER with pinned nav) |
| `ctrl+t` / `ctrl+shift+t` | Developer: toggle theme Snow↔Carbon / same-tone (flag) |
| `mod+l` | logged only (`log.press_meta_l`) |
| `mod+s` | "Share Conversation" (preventDefault registered globally) |
| `mod+a` | preventDefault in list/header/thread regions |

**Electron menu accelerators** (electron_main.js 3946–4100): New Tab `Cmd/Ctrl+T`, New Window `Cmd/Ctrl+N`, Close Tab `Cmd/Ctrl+W`, Close Window `Shift+Cmd/Ctrl+W`, Next Tab `Cmd/Ctrl+Shift+]`, Previous Tab `Cmd/Ctrl+Shift+[`, Reload `Cmd/Ctrl+R`, Print `Cmd/Ctrl+P`, Quit `Ctrl+Q` (non-Mac). Tab items hidden/disabled while a demo account is active.

### 4.8 Focus regions (`cR.L_W`, JS 127233–127300)

Navigation-relevant regions: `THREAD_LIST`, `THREAD_LIST_HEADER`, `AI_HOMEPAGE`, `SEARCH_BAR`, `THREAD_MESSAGES`, `THREAD_MESSAGES_HEADER`, `THREAD_MESSAGES_NEW_MESSAGES`, `THREAD_MESSAGE_CALENDAR_INVITE`, `ACTION_PANE`, `READ_ONLY_SNIPPET`, `COMMENT_INPUT`, `COMPOSE_FORM`, `POP_OUT_COMPOSE_FORM`, `RECIPIENT_LIST-<id>`, `COMMAND`, `DIALOG`, `ALERT`, `LABEL_SWITCHER`, `ATTACHMENT_PREVIEW`, `SHORTCUTS_HELP`, `HEADWAY`, `THREAD_SOURCE_VIEWER`, `SEE_YOUR_WEEK`, `SEE_YOUR_WEEK_SIDEBAR*`, `SHARE_AVAILABILITY*`, `TEAM_HUB`, `MANAGE_TEAM`, `TEAM_FEATURES`, `TEAM_SECURITY`, `TALK_TO_SALES`, `JOIN_TEAM`, `BULK_REFER*`, `ACCOUNT_SETUP`, `AI_AGENT`, `SIDEBAR_AI_AGENT`, `SEMANTIC_SEARCH_RESULT`, `GLOBAL`, `DROPDOWN`.

Rules (ViewState, JS 434940–435010): `focus.region`, `focus.previousRegion`, `focus.primaryRegion` live in the tree; `defaultFocusRegion()` = `THREAD_MESSAGES` if thread pane visible else `THREAD_LIST`; `setFocusToPrimaryRegion()` prefers popout compose → compose → dialog → SYW/share-availability → alert. The body gets a `Focus-<REGION>` class (seen in CSS `.Focus-COMMENT_INPUT`). Overlay regions (command, dialog, alert, label switcher, attachment preview, shortcuts help, SYW, team screens…) suppress main-app shortcuts.

### 4.9 Right pane state machine

`tree.rightPane` is an object replaced wholesale:

| Shape | Meaning |
|---|---|
| `{}` | empty |
| `{ calendarDate: "YYYY-MM-DD", source }` | See Your Day (`ShowSeeYourDay`) |
| `{ contactEmail, … }` | Contact pane (`ShowContactAction`) |
| `{ activityFeedVisible: true, showFeedOverInboxZero }` | Activity feed |
| `{ settingsMenu: <previousRightPane> }` + `settingsVisible=true` | Settings menu (previous pane restored on `HideSettingsMenu`) |

`SetRightPane(kind = contextual)` (JS 208286): no thread → clear (or activity feed); thread with a calendar invite → See Your Day on the invite date (unless `seeYourWeek.wasClosed`); otherwise `CONTACT_PANE` / `SEE_YOUR_DAY` / `ACTIVITY_FEED` by argument. `0` cycles: day-calendar open → open **week** view; feed visible or feed disabled → (at inbox zero → feed over IZ) else (no thread / snippet folder / IZ → day calendar; else contact pane); contact pane → day calendar; day calendar → activity feed.

### 4.10 Tab title & favicon (`TabTitle`, JS 314950–315004)

| Context | `document.title` | Native tab title (`NativeApi.setTabTitle`) |
|---|---|---|
| Public account in Electron / no account | `Superhuman` | `Superhuman` |
| Folder list | `<Folder name> • <acct>` | `<Folder name> (<count>) - <acct>` |
| Thread open (non-draft, has subject) | `<Subject> • <acct>` | same as folder form |
| Searching | `<query or "Search"> • <acct>` | folder form |
| See Your Week | `<formatted week> • <acct>` | `📆 <formatted week> - <acct>` |

`<acct>` = email address when >1 account (and not public), else `Superhuman`. Count = unread (unread mode) or total for current label (`INBOX` uses unified count); hidden when ≥ **1000** (`INBOX_COUNTS: 1e3`); `+` suffix when list incomplete. Favicon: badged count (web) or `NativeApi.setBadgeText(count)` (Electron); SYW shows a calendar-day favicon; account-colored favicon variants `favicon-<color>[-origin].png`; midnight timer refreshes the calendar day. `localStorage.hideFaviconEmoji` (key `WV`) suppresses emoji for 2 h.

### 4.11 Multi-account

| Aspect | Behavior |
|---|---|
| Model | `account.accountList()` = ordered email list from `accountStore`; `localStorage.defaultAccount` = email to open on load. |
| Switch | `SwitchAccountsAction({emailAddress | accountIndex | newAccount})` → `account.switchAccount({target: "byEmailAddress"|"byIndex"|"newAccount", …})`. Switching to the *current* account instead runs `ShowThreadListView(homeLabel, {orGoToTop})`. |
| Calendar preservation | If SYW is open, `sessionStorage["syw_preserve_on_account_switch:v1"] = {focusedDay: weekStart+3d}`; the new account's `ViewState.start()` reads & deletes it and reopens `/calendar/week/<date>`. |
| URL | account prefix `/<email>/…` whenever Electron or >1 account; `RespondToUrlBarChange` switches account when `emailParam` ≠ current. |
| Colors | `localStorage["<email>:accountColor"]`; drives favicon + native tab `AccountColorIndicator`. |
| Electron tabs | `Main.openUrl(url)` (electron_main.js 2917–3025): finds an existing tab for that account/provider (`getProviderTab`) and navigates it (`navigateTabToPath`), else creates a tab in the last window; launch URLs open in a new tab. Account switch in-tab → `account.onUnload` → `createNewBackStack()` + `pushState({newAccount:true})`. |
| Palette | ⌘K "Switch Accounts" command type `SWITCH_ACCOUNTS`; `AccountSettings-accountList` is drag-reorderable (`AccountSettings-dragHandle`). |

### 4.12 State persistence summary

| Where | Keys | Lifetime |
|---|---|---|
| Baobab tree (in-memory, per tab) | `threadListView.{label, matcher, query, initialQuery, isSearching, isAIHomepage, filters, threadId, selectionState, lastFiltersForLabel[slug], lastSortRulesForLabel[slug], isScanning, empty}`, `contentPane.{threadPaneViewVisible, labelSwitcherVisible, labelSwitcherSource}`, `threadPane.{threadId, messageId, messageIds, …}`, `rightPane`, `leftPane.{visible, activePanel: "askAI"\|"labelSwitcher"\|"Go", skipPanelEntranceAnimation, mailNavigation}`, `seeYourWeek.{activeDate, renderMode, source, wasClosed}`, `focus.*`, `goMenu.isVisible`, `settingsVisible`, `canMoveBackStack`, `listCounts`, `labels`, `enabledSplitInboxes`, `computedTheme`, `hasInitializedPinnedFolderNav`, `activityFeedScrollPosition` | tab session |
| `history.state` | `absoluteIndex, stackNumber, stackOffset, highlightedThreadId, selectionState` | per entry; restored on popstate (`FocusFirstThread({preferThreadId})`, `selectionInteractions.restoreSelectionState`) |
| `sessionStorage` | `syw_preserve_on_account_switch:v1` | one account switch |
| `localStorage` | `defaultAccount`, `<email>:accountColor`, `hasNative`, `addAccountModal`, `interstitialRedirect`, `tutorialRecentlyCompleted`, `themeLastChangedUnixMS`, `speedometerVisible`, `developerBaselineGrid`, `lastCodeVersion`, `lastForceUpgradeCheck`, `localSendsCount`, `localRemindersCreated`, `seenGuestConversionContainerIds`, `new_setting_notification`, comment-draft prefix keys, `2023-10-05-iz-hit`, `auth:singleUseToken`, `deviceId` (tab bar) | device |
| Server settings (`account.settings`, synced via `/~backend/v3/userdata.*`) | `unifiedInbox`, `isFolderNavigationPinned`, `theme`, `disableActivityFeed`, `disableReadStatus`, `searchHistory`, `calendar.weekStartsOn`, `calendar.showWeekends`, `workflowBasedSplitsEnabled`, `teams/teamId`, `billing/*`, split inbox definitions, `outOfOfficeEventDetectionV2` | account |
| SQLite (worker) | `general(key,json)` KV, `labels(id,name,slug,type)`, `lists`/`list_ids` (per-matcher thread ordering & page tokens), `threads`, `messages`, FTS5 `thread_search_fts5` | device |

Scroll position: the thread list is **not** restored by pixel; it re-highlights `highlightedThreadId` from history state (which scrolls the row into view) and `orGoToTop` explicitly scrolls to 0. Thread pane keeps `_lastScrollTop` only for header shadow state. Activity feed stores `activityFeedScrollPosition` in the tree.

### 4.13 Left pane / folder nav behaviors

- **Pinned folder nav** (flag `PINNED_FOLDER_NAV`, setting `isFolderNavigationPinned`): when on, the LabelSwitcher lives inside LeftPane (`leftPane.activePanel="labelSwitcher"`) and stays open on list views; opening a thread hides it (`hideLabelSwitcherForNavigation`), returning restores it (`restorePinnedFolderNavAfterThreadNavigation`). Toggling from sources in `OB`/`Oq` lists persists the pin.
- **Unpinned**: `ToggleLabelSwitcherAction` slides the fixed `.LabelSwitcher` in from x = 40px; focus region `LABEL_SWITCHER`; any list interaction (`interact_thread_list`) or navigation closes it. Clicking the folder title in the header toggles it (`click_folder`); clicking it while in a non-Inbox label jumps to Inbox.
- **Ask AI panel**: `leftPane.visible=true, activePanel="askAI"`; left-rail AI button toggles; `.LeftPane-on-top` when askAI over pinned folders.
- **Go assistant**: `activePanel="Go"` renders `<go_assistant>` with `.LeftPane-content-Go`.

### 4.14 Electron deep links & protocol

- `superhuman:` scheme registered as default protocol client (prod/canary; `config.nativeScheme`); `open-url` (Mac) and `second-instance` argv (Windows) both route to `Main.openUrl`. Trailing `#app` is stripped (ClickUp redirect bug). `mailto:` is also claimable ("Set as Default Email Client").
- Links on `config.linksOrigin` are rewritten to `superhuman://…` so shared links open in-app.
- Local assets are served from `superhuman-app://<APP_ENV>` with a CSP; web content from `mail.superhuman.com`.
- `NativeApi` surface exposed to the page (electron_foreground_preload.js 8011): `setAccount, setTabTitle, setBadgeText, setCrashReporterEmail, setLoginUuid, setPendingAuthProvider, setIsLoginScreen, setBackdropState, getZoomFactor/onZoomFactorChange, onThemeChange, openExternalURL, onPrint/onPrintToPDF, clearCacheAndRestart, forceUpdate, registerIPC, getBackgroundAssetUrls, heartbeatDebugStats, buildArch/hardwareArchitecture, onHideLinkPreview, startMemoryPoller, updateAppIcon, fileDownloadsPreloadApi`. Tab bar uses `WindowElectronPreload.triggerSwitchTab(id) / triggerCloseTab(id) / triggerNewTab() / triggerCopyUrl(id)`, `onSetTabTitle`.
- Web → native cutover: on web, `#app` (or `hasNative` set and extension not detected) forwards to the native app; `#web` keeps web.

### 4.15 Edge cases

- Knowledge Base route without AI → `replaceState` to home label and show home list.
- Unknown split slug → home label matcher.
- Team-settings section the user can't see → close team hub, `replaceState` home.
- `talk-to-sales` with `TALK_TO_SALES_DISABLED` → open external contact-sales URL, go home.
- Threads partially in SPAM opened outside spam view are silently un-spammed (`log.silent_unspam`).
- `navigatesFromCompose` actions (ShowThreadListView, NavigateBack, SwitchAccounts…) prompt before leaving an unsaved **snippet** draft (`confirmNavigationFromSnippet`).
- Window `focus` event → marks current thread read (if thread pane), checks inbox-zero streak, `users.active` ping.
- `?version=` / `?branchName=` only honored for Superhuman employees; otherwise alert **"Loading by version is only available in the native app."** / **"Loading by branch name is only supported on staging."** (title **"Sorry!"**).

---

## 5. Data & API touched

| Concern | Source | Endpoint / store |
|---|---|---|
| Settings read/write (unified inbox, pinned nav, theme, search history, calendar prefs) | `account.settings` → userdata | `/~backend/v3/userdata.read`, `userdata.write`, `userdata.sync` |
| Search history | `UpdateSearchHistoryAction` | `/~backend/v3/userdata.searchHistory` |
| Split inboxes CRUD / reorder | `splitInboxes` | `/~backend/v3/splitInboxes.modify` |
| Labels sync | `account.labels` | `/~backend/v3/labels.recentChanges`, `labels.resync` |
| Semantic search (Ask AI) | `/search/ask/<q>` | `/~backend/v3/ai.semanticSearchProxy.user`, `ai.semanticSearchProxy.suggestions` (warm-up `semanticSearchUserWarmUp` on search toggle) |
| Login / add account | `/new`, `/~login` | `/~backend/v3/sessions.signIn`, `sessions.signInWithAuthCode`, `sessions.getTokens`, `sessions.getCsrfToken`, `oauth2.authenticate`, `/~backend/oauth/init`, `/~backend/oauth/prepare`, `/~backend/build/oauth2redirect.html` |
| MCP link page | `/mcp/link` | `/~backend/v3/mcp.linkInfo`, `mcp.linkConfirm`, `mcp.generateToken` |
| Public shared thread (`/teams/…`) | TopPage | `/~backend/v3/links.open`, `links.content`, `links.comment*`, `links.react*`, `links.joinTeam*` |
| Team hub sections | `/team-settings/*` | `/~backend/v3/teams.members`, `teams.activity`, `teams.updateBillingTier`, `members.requestUpgrade` |
| Activity feed (right pane) | `ShowActivityFeed` | `/~backend/v3/users.getActivity`; local table `activity_feed` |
| Focus → active ping | `_focusChange` | `/~backend/v3/users.active` |
| Metrics for every navigation (`ui.matcher_switch`, `ui.threadlist`, `ui.show_see_your_week`, `ui.show_settings_menu`, …) | profiler | `/~backend/v3/metrics.write` (+ Amplitude) |
| Local lists / counts | background worker via `portal.invoke` | SQLite `lists`, `list_ids`, `threads`, `labels`, `general` |

Endpoint names are confirmed in `api_endpoints.txt`; the mapping of which call each view makes is inferred from naming where not read directly **(unconfirmed where not obvious)**.

---

## 6. Strings (exact)

**Go menu** (`GoMenu`, JS 421480) — header `Go to…`; rows (name → key label):

| Name | Key | Condition |
|---|---|---|
| `Important` / `Inbox` | `G then I` | `Inbox` when `unifiedInbox` |
| `Starred` | `G then S` | hidden on Microsoft |
| `Drafts` | `G then D` | |
| `Sent` | `G then T` | |
| `Done` | `G then E` | |
| `Reminders` | `G then H` | |
| `Snippets` | `G then ;` | |
| `Other` | `G then O` | hidden when unified |
| `All Mail` | `G then A` | |
| `Muted` | `G then M` | hidden on Microsoft |
| `Spam` / `Junk Email` | `G then !` | MS name |
| `Trash` / `Deleted Items` | `G then #` | MS name |

**System label names** (JS 127748): `Important`, `Other`, `All Mail`, `Done`, `Scheduled`, `Reminders`, `Muted`, `Snippets`, `Knowledge Base`, `Signatures`, `Sent`, `Starred`, `Unread`, `Drafts`, `Inbox`, `Trash`, `Spam`; sharing pseudo-label `Sharing`.

**Filter chips** (JS 362786): `Unread`, `Important`, `Starred`, `No reply`.

**Shortcuts-help nav rows** (JS 389320): `Next / Previous Message` `N P`, `Open` `enter`, `Back` `esc`, `Next Split Inbox` `tab`, `Previous Split Inbox` `shift tab`, `Open Label Menu` / `Open Folder Menu` `←`, `Page Down` `space`, `Page Up` `shift space`, `Jump to Top` ….

**Left rail tooltips**: `Mail` (`1`), `Calendar` (`2`), `Ask AI` (`?` hint) / `New Conversation` (`⌘ shift J`).

**Commands**: `Next Split Inbox` (alias `Switch Split Inbox`), `go to <Split name> Inbox`, `Settings`, `Share Conversation`, `Copy Private Link to Current Location` (aliases `Copy Private URL`, `Copy Location`), `Use Snippet` (aliases `Insert Snippet`, `Use Template`, `Insert Template`, `Insert Canned Response`), `Developer: Toggle Theme (Carbon/Snow)`, `Developer: Toggle Theme Same Tone (Light/Snow, Dark/Carbon)`.

**Notifications / alerts**: `Switched to theme: <Name>`; `"<host/path>" copied to clipboard.`; `Update Required` (deeplink fallback, body quoted in 4.3); `Sorry!` + `Loading by version is only available in the native app.` / `Loading by branch name is only supported on staging.` / `Loading by branch name is only available in the native app.`; `You're unable to add new users to the team. Please contact your admin for help.`; `We're unable to access your Auto Archive settings. To gain access, please enable Superhuman AI.`; `We're unable to access your Auto Label settings. To gain access, please enable Superhuman AI.`; `Auto Labels needs Superhuman AI.` (title `Activate Superhuman AI?`, actions `Continue`/`Cancel`); `Turn on Read Statuses to access Recent Opens` + `Recent Opens uses read status data to show you who recently opened your messages.` (actions `Enable`/`Dismiss`); multi-select hint `Selected N conversations in <folder>.`, `Selected all conversations`, `Selected "<subject>" and all earlier conversations`, `Changed your mind? Hit esc to unselect all conversations.`

**Electron menus**: `File` (`New Tab`, `New Window`, `Close Window`, `Close Tab`, `Print`, `Set as Default Email Client`, `Quit Superhuman`), `Edit`, `View` (`Reload`, `Toggle Full Screen`, developer-tools items), window menu (`Next Tab`, `Previous Tab`), `Help` (`Check for Updates…`, `Checking for Updates…`, `Update Available. Starting Download`, `Downloading Update…`, `Preparing to Install…`, `Install Update and Restart`, `Restarting…`, `Clear Cache and Restart`, `Learn More`), context menu (`Copy`, `Cut`, `Paste`, `Open Link`, `Copy Image`, `Copy Image URL`, `Search with Google`, `Inspect Element`, `Add to Dictionary`, `Enable Autocorrect`).

---

## 7. Implementation notes for the clone

1. **Router**: do not use react-router. Implement `UrlBar` as a pure `state ⇄ pathname` codec (tables in 4.2/4.4) plus a `History` wrapper that mirrors `window.history` into a 50-entry in-memory stack and stores `{absoluteIndex, stackNumber, stackOffset, highlightedThreadId, selectionState}` in `history.state`. Expose `back()`, `backStack()`, `createNewStack()`, `canMoveBackStack()`.
2. **Single dispatcher**: all navigation goes through `viewState.run(new Action)`. Minimum action set: `ShowThreadListView`, `ShowThreadAction`, `NavigateBackAction`, `ToggleSearchAction`, `ShowSeeYourWeek/HideSeeYourWeek`, `ShowSeeYourDay`, `SetRightPane`, `ShowActivityFeed`, `ShowSettingsMenu/HideSettingsMenu`, `ToggleLabelSwitcherAction`, `SwitchAccountsAction`, `ShowAIHomepageAction`, `RespondToUrlBarChange`, `CopyUrlAction`, `ToggleCommandAction`. URL writes happen in `ViewState.updateUrlBar()` (push vs replace rules in JS 435240).
3. **State**: a single observable tree (Baobab-like; Zustand/Immer with path selectors is fine) keyed exactly as §4.12 so sibling specs line up. Derive `canMoveBackStack`, `hasPoppedOutDraft`, `calendarMode`, `enabledSplitInboxes` as computed selectors.
4. **Shortcuts**: Mousetrap with a region layer: each component registers `inRegion([...regions]).shortcut(keys, handler)`; dispatch only when `tree.focus.region` matches and `tree.shortcuts.disabled` is false. Implement `ctralt` → `ctrl` (Mac) / `alt` (others). Implement `shortcutRepeater` (start/repeat/stop) for `tab`, `j/k`, arrows.
5. **Layout**: `.Main` flex row: `LeftRail(40px)` → `LeftPane(0→clamp(300,416,…))` → `ContentPane(flex 1 1 auto, basis 784px, min 520px)` → `RightPane(clamp(260,423,…))`. ThreadPaneView is absolutely positioned over the list inside ContentPane (list stays mounted; rows get `content-visibility:hidden`). Horizontal overflow of `.Main` scrolls (thin custom scrollbar) when the window is narrow.
6. **Account prefix**: always include `/<email>` in Electron builds (the clone is Electron) — this also makes multi-tab/multi-account trivial: one tab = one account path.
7. **Tabs**: Electron `BrowserWindow` + one `WebContentsView` (BrowserView is deprecated) per tab + a 40px tab-bar view; IPC: `switchTab`, `closeTab`, `newTab`, `copyUrl`, `setTabTitle`, `setBadgeText`, `onThemeChange`. Native tab title format from §4.10.
8. **Go menu**: 200 ms delayed show on bare `g`, 2400 ms auto-hide; render inside LeftPane with `.MultiSelectShortcuts` styling.
9. **Persistence**: implement `lastFiltersForLabel`/`lastSortRulesForLabel` in the tree; `defaultAccount` + `<email>:accountColor` in localStorage; SYW preservation in sessionStorage; everything else server/SQLite-backed per sibling specs.
10. **Theme classes** on `<html>`: `Theme-snow Theme-light` (default light) / `Theme-carbon Theme-dark`; the clone can drop `.Theme-legacy`. Keep `.isDesktop` for the 40px top offset and `--native-tabbar-height`.
11. **1rem = 18px** everywhere in the web app CSS; design tokens use `--origin-rem: 16` for typography scale math — keep both as in source.

---

## 8. Open questions

1. `1` as "Mail" shortcut is shown in the left-rail tooltip but no `shortcut("1")` registration was found in the mail regions; it may be registered inside the See-Your-Week page component **(unconfirmed)**.
2. Exact `RightPane` width rule was not found as a `.RightPane { width }` declaration; the `clamp(260px, 423px, …)` value is derived from two other rules (§3.7). Verify in the calendar/right-pane spec.
3. `B3` / `B5` region arrays (extra go-to regions and extra overlay regions) were referenced but not expanded; assume they include AI agent / sidebar regions.
4. The `SH_SIGNATURES` label (slug `signatures`, hidden type) has no route or chord seen; probably settings-only.
5. `cR.xX8` (split ids pre-cached on switch) and `cR.EWe` (split ids excluded from "go to" commands) values not read; likely `["SH_IMPORTANT","SH_OTHER","INBOX"]`.
6. Legacy `/folder/<x>` and colon-filter URLs: keep or drop for the clone (no inbound links in a personal build).
7. Public-thread (`/teams/…`) and MCP link pages are separate top-level apps; decide whether the clone needs them at all (likely no for personal use).
