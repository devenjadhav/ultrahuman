# 01 — App Shell & Layout

Reverse-engineered from Superhuman web build `38dcdc18d91b0a52a609` (2026-11-20) and Electron shell 1045.0.0.
Source references are to `_extracted/pretty/*` line numbers (CSS = `web_style.page.css`, JS = `web_38dcdc18d91b0a52a609.page.js`, main = `electron_main.js`, index.js = `electron_index.js` native tab bar).
Anything marked **(unconfirmed)** is inferred from public knowledge or indirect evidence, not read in source.

---

## 1. Purpose & scope

This document specifies the outermost chrome of the Ultrahuman mail client:

* `html` / `body` / `#superhuman` root classes and the **responsive rem scale** (18px → 10px by viewport width, with a separate scale when a draft is popped out).
* The **Electron native tab bar** (41px) and how the web page compensates for it (`isElectronNativeWithoutBackdrop`, `--native-tabbar-height`).
* The **`MainContainer` → `Main` flex row**: `LeftRail` (40px) → `LeftPane` (collapsible 300–416px) → `ContentPane` (list + thread, stacked) → `RightPane` (260–423px).
* The `layout-*` flex helper classes (`layout-Main`, `layout-ContentPane`, `layout-ThreadPane`, `layout-RightPane`, `layout-ActionPane`).
* **Pane show/hide state machine**: list vs thread (`threadPaneViewVisible`), left pane open/closed, label switcher, popped-out draft, Inbox Zero, settings, status bars.
* `ActionPane-floating` (the clickable "go back" gutter + floating back button), `Footer` / `Footer-content` (bottom bar in RightPane and the Inbox-Zero footer), `FooterSyncStatus`, `Footer-settings-menu`.
* `Overlay`, `Backdrop`, `Focus-*` body classes (focus-region system), `NotificationsStack`, `MessageBar` (32px status bar).
* Scroll containers, the custom `.Main` horizontal scrollbar, the z-index stack, and window background per theme.

Out of scope (own specs): thread list rows/header, thread pane header/messages, compose, label switcher internals, command palette, dialogs, calendar sidebar content, design tokens (`--origin-*` values; only names and a few resolved values are quoted here).

---

## 2. Component / DOM tree

### 2.1 Electron shell (main process, `electron_main.js`)

```
BrowserWindow                       show:false, title:"Superhuman", minWidth:780, minHeight:300,
 │                                  backgroundColor:"#00000000", titleBarStyle:"hidden",
 │                                  fullscreenable:true; mac: setWindowButtonVisibility(false)
 │                                  loads superhuman-app://<env>/browserWindow.html (drag-region copy of tab bar)
 ├── BrowserView "tab" (one per tab, max 20)   bounds {x:0, y:0, w:winW, h:winH}, setAutoResize{w,h}
 │     webPreferences.backgroundColor = themeColor(accountThemeSetting)
 │     loads <appUrl>/<path>  → the React client (index.html → #superhuman)
 └── BrowserView tabBar (always on top: setTopBrowserView)  bounds {x:0, y:0, w:winW, h:41}
       electron_index.js React app: .App > .TabBar(40px + 1px border) > .Tabs > .Tabs-item…
                                    .MenuButton (40×40, left 0), .Mac-WindowControls / .Windows-WindowControls
```

`TAB_BAR_HEIGHT = 41` (main.js:7114, "ref. app/style/constants.js"). The tab BrowserView covers the **whole window** (y = 0), so the web page itself must leave the top 41px free — that is what `isElectronNativeWithoutBackdrop` + `--native-tabbar-height` do (§4.2).

Per-tab window colour (`_getComputedThemeColor`, main.js:8213): `carbon → #27292D`, `dark → #292827`, otherwise `#FFFFFF`. `window.setBackgroundColor()` and `view.setBackgroundColor()` are both called on every `switchTab`. Theme setting `auto` → `carbon|snow` by `nativeTheme.shouldUseDarkColors`; `origin-auto` → `dark|light`; default `light`.

### 2.2 Web root (`web/index.html`)

```html
<html class="[isDesktop|isBrowser] [isElectronNativeWithoutBackdrop] [Platform-mac|Platform-windows] [hasPoppedOutDraft]"
      style="--native-tabbar-height: <41/zoom>px">
  <head>
    <meta name="viewport" content="width=700">
    <meta name="google" content="notranslate"> <meta name="referrer" content="no-referrer-when-downgrade"> <meta name="robots" content="noindex,nofollow">
    <title>Superhuman</title>
    <style> …inline critical layout CSS (§3.1–3.3)… </style>
  </head>
  <body class="Theme-snow Theme-light [Theme-carbon Theme-dark] [Theme-legacy-origin] [Focus-<REGION>] [griddy] [focusy] [hide-tooltip] [isAiDisclaimerBannerVisible]"
        data-origin-theme="superhuman" data-origin-mode="light|dark">
    <div id="superhuman"> … React root … </div>
  </body>
</html>
```

### 2.3 React tree (steady state, JS:432184–432240)

```
div.MainContainer.Provider-<google|microsoft|default>
   .[Left-Pane-visible] .[isInboxZero] .[hasPinnedFolder] .[isSettingsVisible] .[isStatusBarVisible]
   .[isBlurred] .[isTutorialActive] .[isTutorialRecentlyCompleted] .[isBackgroundExtraBlurred]
   .[isSeeYourWeekVisible] .[has-attachment-preview]
├── div.Backdrop[.error]                         (fixed, full-screen photo/video; §3.12)
│     ├── img[alt="Inbox Zero"] | video[muted loop]
│     ├── div.shadows[.full-screen-alert]
│     └── InboxZeroStreakAnimation | AchievementNotificationBackgroundAnimation
├── [ai_disclaimer_banner]                       (32px, only when flag AI_DISCLAIMER_BANNER and bootstrapped)
├── div.Main  (ref _mainRef)                     ← horizontal flex row + horizontal scroll container
│   ├── div.LeftRail                             (40px)
│   │   ├── [div.LeftRail-AIButton-Wrapper[.LeftRail-AIButton-active] > div.LeftRail-AIButton > icon.LeftRail-AIButton-glyph]
│   │   ├── nav.LeftRail-app-switcher
│   │   │   ├── div.LeftRail-app-switcher-button-highlight[.on-calendar]
│   │   │   ├── button.LeftRail-app-switcher-button.mail-icon[.active]      (icon "Mail")
│   │   │   └── button.LeftRail-app-switcher-button.calendar-icon[.active]  (icon "Calendar")
│   │   └── [div.LeftRail-clickable-back-area#left-rail-clickable-back-area]
│   ├── div.LeftPane[.LeftPane-open][.LeftPane-on-top][.LeftPane-pinned-folder][.LeftPane-stacked-panels]
│   │                [.LeftPane-skip-panel-entrance-animation][.LeftPane-animate-panel-exit][.LeftPane-InboxZero]
│   │   ├── div.LeftPane-content[.LeftPane-content-Go]
│   │   │     └── go_assistant (Ask AI sidebar)  |  Wt (AI sidebar w/ semantic search)
│   │   └── [LabelSwitcherController]            (only with PINNED_FOLDER_NAV flag — pinned folder nav lives inside LeftPane)
│   ├── [LabelSwitcherController]                (legacy placement: sibling in .Main when flag is off)
│   ├── div.ContentPane.layout-ContentPane  (ref _contentPaneRef)
│   │   ├── div.ThreadListView[.isVisible]       (isVisible = !threadPaneViewVisible)
│   │   │     ├── ThreadListHeader … (see 02-thread-list spec)
│   │   │     ├── ThreadList | AssistedSearch | ai_homepage | semantic search
│   │   │     └── [shared_split_tooltip], ZR (compose button / hamburger)
│   │   └── div.ThreadPaneView[.isVisible]       (isVisible = threadPaneViewVisible; absolutely positioned over the list)
│   │         ├── div.ActionPane-floating  (ref _rootRef)
│   │         │     └── FocusRegion[ACTION_PANE] div.ActionPane-floating-clickable#action-pane-clickable[data-back-source=inner]
│   │         │           └── (when threadPaneViewVisible) div.ActionPane-floating-back-button
│   │         │                 └── HoverTrigger(tooltip "Back" + key "esc")
│   │         │                       └── div.ActionPane-back-button[data-back-source=back-button]
│   │         │                             ├── div.ActionPane-floating-back-button-icon.default-vis > icon(actionBack, small)
│   │         │                             └── div.ActionPane-floating-back-button-icon.compact-vis > icon(actionBackCompact, medium)
│   │         └── ThreadPane → div.ThreadPane-container.layout-ThreadPane > div.ThreadPane > header/messages (03-thread-pane spec)
│   ├── div.RightPane.layout-RightPane[.hasForm]
│   │   ├── <sidebar body: calendar / contact / CRM / event form …>      (RightPane > div:not(.Footer-content) → flex:1)
│   │   └── div.Footer-content[.settingsScrollShadow]
│   │         ├── [GettingStartedChecklist] [Hubspot reauth msg] [emj] [emW] [FooterTeamButton] [AI onboarding/ setup status]
│   │         ├── [Layer target="right-pane-notifications" > autocorrect_re_initializing_tooltip]
│   │         ├── [tier override nudge]
│   │         └── FooterActionsBar (isFooter:false) → div.Footer-actions-bar[.disabled]      (§3.9)
│   ├── [Speedometer]  [ThreadSourceViewer]
│   ├── NotificationBarController → Layer(modal) > div.NotificationsStack[.Left-Pane-visible][.hideUIChrome][.atInboxZero][.isLayeredWithStatusBar][.selectAllHintShown]
│   ├── HintTooltip
│   ├── [LinkPreview]                            (Electron only — status-bar style URL preview, bottom-left)
│   └── [amplitude_container]
├── ComposePaneView (YH) — popped-out draft layer; renders a *ghost* copy of .Main for geometry (§4.6)
├── [TutorialOverlay]  DialogOverlay  AlertController  CommandController (⌘K)
├── SeeYourWeekPage (B4; isStatusBarVisible prop)   AttachmentPreviewController   Gh/GC/GI controllers
├── ShortcutsHelpController
├── [footer_Footer] → div.Footer[.hidden][.Analyzing-ai]   (Inbox-Zero-only floating footer, §3.10)
│     ├── FooterSettingsMenu → div.Footer-settings-menu[.hidden] (§3.11)
│     ├── [FooterSyncStatus isTeamButtonVisible]
│     └── FooterActionsBar (isFooter:true)
├── HU — status/message bars (OfflineBar, DelinquencyBar, FreeTrialNoCcBar, QuickTipsBar, ExtensionCanaryBar, OutOfOfficeBar, CmekRevokedBar, LaunchDarklyCustomBanner) → div.MessageBar (§3.14)
├── knowledge_base_sync_status_watcher
└── Headway (changelog widget; hidden when isInboxZero/creating event/CRM form)
```

### 2.4 Loading skeleton (JS:333961) — rendered before bootstrap

```
div.MainContainer
├── div.Backdrop > div.shadows
└── div.Main
    └── div.ContentPane.layout-ContentPane
        └── div.ThreadListView.isLoadingSkeleton
            ├── div.ThreadListHeader  style="height:76px"
            └── div.ThreadList > div.ThreadList-loading > div.ThreadList-spinner.visible > Spinner
```

`setThemeOnBody(localStorage.defaultAccount)` runs before React mounts so the skeleton already has the right `Theme-*` classes.

---

## 3. Visual spec

Conventions: **Light** = `.Theme-light` (origin tokens), **Dark** = `.Theme-dark` (origin tokens). The build still ships legacy overrides under `@media screen { .Theme-carbon … }` and `.Theme-snow:not(.Theme-light)` — these only apply when the user picks the legacy "snow"/"carbon" theme values; they are listed as *legacy* reference only. Resolved token values for the `superhuman` origin theme (CSS:1557, 1953, 8043, 8092): `--origin-color-background-base-default` = `#ffffff` / `#292827`; `--origin-color-background-base-accent` = `var(--origin-neutral-0)` `#fcfaf7` / `var(--origin-neutral-95)` `#1f1e1d`; `--origin-color-background-elevated-default` = `#ffffff` / `var(--origin-neutral-85)` `#383735`; `--origin-color-border-base-default` = `var(--origin-neutral-20)` `#dedbd5` / `var(--origin-neutral-80)`; `--origin-color-border-base-subdued` = `#dedbd5` / `#474543`; `--origin-neutral-10` `#f2f0eb`; `--origin-neutral-100` `#141413`; `--origin-purple-0` `#f7f5ff`; `--origin-purple-20` `#d4c7ff`. All others: see design-token spec.

### 3.1 Root elements (inline `<style>` in index.html; CSS:14832–14850, 27647–27720)

| Selector | Property | Value |
|---|---|---|
| `*` (reset) | margin/padding | `0`; `box-sizing: border-box`; `outline: none`; `text-decoration: none` |
| `html` | `line-height` | `0` |
| | `overflow` | `hidden` |
| | `user-select` | `none` (`-webkit-`, `-moz-` too) |
| | `cursor` | `default` |
| | `font-size` | `18px` (base; see §3.2) |
| | `height` | `100vh` |
| | `background` | `rgba(0,0,0,0)` (transparent) |
| | `--native-tabbar-height` | `$default-native-tab-bar-height` **(unexpanded Sass token in shipped CSS — always overridden by JS to `round(41/zoom)px`)** |
| `html.isBrowser` | `background` | `#fff` |
| `html.isDesktop:not(.isElectronNativeWithoutBackdrop)` | `background` | `none` (legacy native shell paints the backdrop behind a transparent page) |
| `html.isElectronNativeWithoutBackdrop` | `margin-top` | `var(--native-tabbar-height)` |
| | `height` | `calc(100vh - var(--native-tabbar-height))` |
| `html:has(.PublicThread)` | `height` | `100dvh` |
| `:where(html.isDesktop, html.isBrowser) body` | `background` | `var(--origin-color-background-base-default)` |
| `body` | `margin` | `0`; `overflow: hidden` |
| `.isElectronNativeWithoutBackdrop body` | `position` | `absolute`; `height: calc(100vh - var(--native-tabbar-height))`; `width: 100vw` |
| `div#superhuman` | `display` | `block`; `height: 100vh`; `width: 100vw` |
| `.isElectronNativeWithoutBackdrop div#superhuman` | `height` | `calc(100vh - var(--native-tabbar-height))` |
| `div#superhuman:has(.PublicThread)` | `height` | `100dvh` |
| `.isSelectable` | `user-select` | `text`; `cursor: text` |
| `.truncate` | | `min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis` |

Global keyframes/`@property` defined in the inline style and repeated through the bundle: `@property --scroll-opacity {syntax:"<number>"; initial-value:0; inherits:true}`, `@keyframes breathe {0%{opacity:.5} 100%{opacity:1}}`, `@keyframes shake {0%{translateX(0)} 50%{translateX(10px)} 100%{translateX(0)}}`, `@keyframes shine {to{background-position:right -100px top 0}}`.

### 3.2 Responsive rem scale (index.html inline; CSS:27674–27720)

`rem` is the layout unit for gutters (`2rem`, `3.5rem`, `4rem`, `8rem`). The scale steps **down** with viewport width; a popped-out draft (`html.hasPoppedOutDraft`) uses a much tighter scale so two columns fit.

| Media query (max-width) | `html` font-size | `html.hasPoppedOutDraft` font-size |
|---|---|---|
| ≤ 9999px (default) | `18px` | `18px` (no override) |
| ≤ 1680px | `17px` | `13px` |
| ≤ 1440px | `15px` | `11px` |
| ≤ 1280px | `13.5px` | `10px` |
| ≤ 1152px | `12px` | `10px` |
| ≤ 1024px | `10px` | `10px` (inherits) |

Derived gutters at 18px: `2rem = 36px`, `3.5rem = 63px`, `4rem = 72px`, `8rem = 144px`; at 15px (1440): 30 / 52.5 / 60 / 120; at 10px: 20 / 35 / 40 / 80.

### 3.3 `layout-*` flex helpers (inline; CSS:27722–226880)

| Class | flex | min-width | max-width / width | Notes |
|---|---|---|---|---|
| `.layout-ActionPane` | `5.25 0 0` | `calc(40px + 4rem)` | `423px` | Not used by the main app's `ThreadPaneView` (ActionPane-floating carries its own flex, §3.8), **but it is applied in the public shared-thread view**: `PublicLogoActionPane` renders `div.ActionPane.layout-ActionPane > div.PublicLogoActionPane-container > a[href="https://superhuman.com/products/mail"]` (logo + "Superhuman Mail" label, JS:432356) and `public_thread_loading_skeleton` renders an empty `div.ActionPane.layout-ActionPane` while loading (JS:432496). `.ActionPane` alone has only the `@media print` hide; the public view styles it as `.PublicThread .ActionPane.layout-ActionPane {container-type:inline-size}`, `@media (max-width:940px)` → `width: calc(40px + 4rem); flex:none`, `@media (max-width:768px)` → `display:none`; `.PublicLogoActionPane-container {display:flex; justify-content:center; align-items:start}`, `a {margin-top:12px; padding:4px 6px …}` (CSS:227505–227525). |
| `.layout-ThreadPane` | `1 1 calc(640px + 8rem)` | — | — | On `.ThreadPane-container` |
| `.hasPoppedOutDraft .layout-ThreadPane` | `1 1 calc(2*calc(640px + 7rem))` | — | `max-width: 100%` | |
| `.layout-ContentPane` | `1 1 auto` | `520px` | `width: calc(640px + 8rem)` | On `.ContentPane` |
| `.hasPoppedOutDraft .layout-ContentPane` | `1 1 calc(calc(2*calc(640px + 7rem)) + calc(40px + 4rem))` | `720px` | — | |
| `.layout-RightPane` | `0 1 clamp(260px, 423px, 24.47vw + 33*(1440px - 100vw)/480)` | `260px` | `423px` | Background `hsl(216,100%,99%)` legacy snow; `#18191a` legacy carbon; **`var(--origin-color-background-base-accent)`** light/dark |
| `.layout-RightPane.hasForm` | — | — | `border-left-color: rgba(178,183,195,.25)` | |
| `.Theme-legacy-origin.Theme-light .layout-RightPane` / `.Theme-legacy-origin.Theme-dark .layout-RightPane` | — | — | `background: #fafcff !important` / `#18191a !important` | Legacy-origin (ORIGIN_SNOW flag) override of the accent background |
| `.PublicThread .layout-ThreadPane` | — | — | `max-width: calc(100% - calc(40px + 4rem))`; `border-left/right: 1px solid`; `border-color: var(--origin-color-border-base-subdued)` (legacy `#e6e8f0`) | ≤768px: `border:none; max-width:none; flex:1 1 auto; width:100%` |
| `.PublicThread .layout-ContentPane` (≤768px) | — | `0` | `width:100%` | |
| `.PublicThread .layout-ThreadPane.isError` | — | — | `margin:0 auto; max-width:772px` | |

**Width formula note.** `clamp(300px, 416px, 23.61vw + 33*(1440px - 100vw)/480)` = `max(300px, min(416px, expr))`. Computed examples: 1920w → 416px; 1680 → 397px; 1440 → 340px; 1280 → 313px; ≤1152 → 300px. The right-pane formula `clamp(260px, 423px, 24.47vw + 33*(1440px-100vw)/480)` gives: 1920 → 423; 1680 → 395; 1440 → 352; 1280 → 324; 1024 → 279; ≤960 → 260–268. JS mirrors it as `Math.max(260, Math.min(.2447*innerWidth + 33*(1440-innerWidth)/480, 423))` (JS:419573).

### 3.4 `MainContainer` and `Main` (CSS:226850–226975)

| Selector | Properties |
|---|---|
| `.MainContainer` | `height: 100%` |
| `.MainContainer.isBlurred` | `pointer-events: none; filter: blur(7px)` |
| `.MainContainer.isBackgroundExtraBlurred` | `filter: blur(10px)` |
| `.MainContainer.isTutorialRecentlyCompleted` | `background-image: url(…/tutorial-splash.<hash>.jpg); background-position:center; background-size:cover; height:100%; left:0; position:absolute; top:0; width:100%`; children `visibility:hidden` |
| `.MainContainer.isSeeYourWeekVisible .Main` | `overflow-x: hidden` |
| `.Main` | `height:100%; display:flex; flex-flow:row; position:relative; overflow-y:hidden; overflow-x:auto; scrollbar-width:thin; --scroll-opacity:0; transition: --scroll-opacity .2s ease-in-out` |
| `.isStatusBarVisible .Main`, `.isStatusBarVisible .ComposePaneView` | `height: calc(100% - 32px)` |
| `.isAiDisclaimerBannerVisible .Main` / `.ComposePaneView` | `height: calc(100% - 32px)` |
| `.isAiDisclaimerBannerVisible .isStatusBarVisible .Main` / `.ComposePaneView` | `height: calc(100% - 64px)` |
| `.isTutorialActive .Main` / `.ComposePaneView` | `height: calc(100% - 170px)` |
| `.focusy .Focus-current` | `outline: 1px solid red` (developer aid) |
| `body.griddy …` | 4px baseline-grid overlays (`background-image: -webkit-linear-gradient(#fff 0, #fff 3.4px, rgba(0,0,0,.2) 4px); background-size:1px 4px; z-index:3001/3002`) on LeftPane, RightPane, LeftRail, ThreadPaneView, ThreadPane-container, Footer, Overlay-backdrop, MessageBar… Developer aid toggled by `ctralt+G`; **not needed in clone** but harmless. |

**`.Main` custom horizontal scrollbar** (only horizontal is shown; vertical is hidden):

| Selector | Light | Dark (legacy carbon override) |
|---|---|---|
| `.Main::-webkit-scrollbar` | `background-color: transparent; width: 11px; height: 11px` | `width:12px; height:12px` |
| `.Main::-webkit-scrollbar-track` | `background: transparent` | same |
| `.Main::-webkit-scrollbar-thumb` | `width:7px; height:7px; border:2px solid transparent; background: rgba(0,0,0,var(--scroll-opacity)); background-clip: padding-box; border-radius:100px` | + `box-shadow: 0 0 0 .75px hsla(0,0%,100%,.2) inset` (`:active` → `.4`) |
| `.Main.showScrollBar`, `.Main::-webkit-scrollbar-thumb:hover` | `--scroll-opacity: 0.5` | same |
| `.Main::-webkit-resizer`, `::-webkit-scrollbar-button`, `::-webkit-scrollbar-corner` | `display:none` | |
| `.Main::-webkit-scrollbar:vertical` | `display:none` | |
| `.Main::-webkit-scrollbar:horizontal` | `display:block` | |

The thumb fades in/out by animating the registered custom property `--scroll-opacity` (0 → .5) over 200ms.

### 3.5 `LeftRail` (CSS:186877–187340)

| Selector | Property | Light | Dark | Legacy ref |
|---|---|---|---|---|
| `.LeftRail` | layout | `display:flex; flex-direction:column; align-items:center; width:40px; min-width:40px; padding:36px 0 0 0; z-index:3` | | |
| | `background` | `var(--origin-color-background-base-default)` | same token | snow `#fff`, carbon `#27292d` |
| | `border-right` | `1px solid var(--origin-color-border-base-default)` | same | snow `rgba(0,0,0,.09)`, carbon `hsla(0,0%,100%,.09)` |
| `body:has(.ThreadPaneView.isVisible) .LeftRail` | `background` | `var(--origin-color-background-base-default)` | same | (forces opaque while thread open) |
| `.isInboxZero .LeftRail` | | `background:none; border-right:1px solid rgba(0,0,0,0); transition: background 200ms ease-out, backdrop-filter 200ms ease-out, fill 200ms ease-out, stroke 200ms ease-out` | | `.isDesktop .isInboxZero .LeftRail {transition:none}` |
| `.Left-Pane-visible.isInboxZero .LeftRail`, `body:has(.LabelSwitcher-visible) .isInboxZero .LeftRail` | | `background: color-mix(#000, transparent 70%)` (= `rgba(0,0,0,.3)`); `backdrop-filter: blur(35px)`; `border-right: 1px solid hsla(0,0%,100%,.085)` | | |
| `@media print .LeftRail` | | `display:none !important` | | |

**App switcher** (`nav.LeftRail-app-switcher`):

| Selector | Property | Light | Dark |
|---|---|---|---|
| `.LeftRail-app-switcher` | layout | `position:relative; display:flex; flex-direction:column; row-gap:4px; align-items:center; margin:24px auto 0; width:30px; border-radius:15px; padding:4px` | |
| | `background` | `var(--origin-neutral-10)` (#f2f0eb) | `var(--origin-neutral-100)` (#141413) — legacy snow `#f2f4fa`, carbon `rgba(24,25,26,.5)` |
| `.LeftRail-app-switcher:first-child` | `margin-top` | `-9px` (when no AI button above) | |
| `.LeftRail-app-switcher-button-highlight` | | `position:absolute; top:3px; left:3px; width:24px; height:24px; border-radius:12px; box-shadow: 0 0 .5px 0 rgba(0,0,0,.1), 0 0 6px 0 rgba(0,0,0,.15); transition: transform 75ms cubic-bezier(0.25,0.08,0.01,0.96)` | |
| | `background` | `var(--origin-color-background-elevated-default)` | same (legacy `#fff` / `#363a40`) |
| `.LeftRail-app-switcher-button-highlight.on-calendar` | `transform` | `translateY(29px)` | |
| `.LeftRail-app-switcher-button` | | `display:flex; align-items:center; justify-content:center; width:24px; height:24px; border-radius:12px; cursor:pointer; position:relative; z-index:1; transition: color 75ms cubic-bezier(0.25,0.08,0.01,0.96)` | |
| `… [fill*=red]`, `[stroke*=red]` (icon colour) | default | `var(--origin-color-menu-icon-default)` | same (legacy `#919295` / `#5d5e5f`) |
| | `:hover` | `var(--origin-color-menu-icon-hover)` | (legacy `#797a7c` / `#5d5e5f`) |
| | `.active` | `var(--origin-color-menu-icon-hover)` | (legacy `#4c4c4c` / `#c3c4c6`) |
| `.mail-icon svg` | | `position:relative; top:-0.5px` | |
| Inbox Zero variants | `.isInboxZero .LeftRail .LeftRail-app-switcher` bg `rgba(0,0,0,.2)` (legacy `.15`); button bg transparent; icon `var(--origin-color-icon-light-default)` (legacy `hsla(0,0%,100%,.3)`), hover/active `var(--origin-color-icon-light-hover)` (`.5`/`.7`); highlight bg `hsla(0,0%,100%,.2)` (legacy `.15`) | | |

**Ask-AI button** (`.LeftRail-AIButton-Wrapper`, rendered only if `account.canActivateAIAgent() || canUseAIAgent()`):

| Selector | Property | Light | Dark |
|---|---|---|---|
| `.LeftRail-AIButton-Wrapper` | | `width:28px; display:flex; align-items:center; justify-content:center; padding:6px 0; margin-top:-8px; cursor:pointer; position:relative; top:.5px; border-radius:50%; box-shadow: 0 0 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1)` | |
| | `background` | `var(--origin-color-background-elevated-default)` | same |
| `… .LeftRail-AIButton-glyph [fill]` | | `var(--origin-color-icon-base-default)`; glyph `position:relative; top:.5px` | |
| `.LeftRail-AIButton-Wrapper [fill*=red]` (legacy icon path) | | `fill:#000; fill-opacity:.3` (carbon `#fff`); origin → `var(--origin-color-menu-icon-default)`; IZ → `fill:#fff; fill-opacity:.3` | |
| `:hover … [fill]` | | glyph `fill: url("#aiLeftRail-gradient")`; legacy path `[fill*=red] {fill: url("#aiLeftRailGradient"); fill-opacity:1}` (two differently-named SVG gradient defs) | |
| `.LeftRail-AIButton-active` | | `box-shadow:none; background: var(--origin-color-border-brand-subdued)`; glyph fill `var(--origin-color-text-base-default)` | legacy bg `#fff` / `#363a40` |
| `.isInboxZero …` | | bg `color-mix(rgba(0,0,0,.2), rgba(255,255,255,.2) 80%)`; glyph `color-mix(var(--origin-color-icon-light-default), transparent 50%)`; active bg `var(--origin-purple-20)`, glyph `var(--origin-neutral-100)` | |
| `.LeftRail-AIButton` | | `display:flex`; legacy snow/carbon: `display:block; height:12px; width:12.5px; transition: fill-opacity 150ms ease; position:relative; top:-0.5px` | |
| `.LeftRail-AIButton-active` at IZ (legacy) | | `background: hsla(0,0%,100%,.15)` (origin `var(--origin-purple-20)`, see row above) | |

**Back area**: `.LeftRail-clickable-back-area { flex-grow:1; cursor:pointer; width:100%; margin-top:12px; margin-right:2px }`. Hovering it (`body:has(#left-rail-clickable-back-area:hover)`) sets `cursor:pointer` on body and lights the ActionPane back button exactly like hovering the gutter (§3.8).

### 3.6 `LeftPane` (CSS:207026–207270, 185899–185915)

| Selector | Properties |
|---|---|
| `.LeftPane` | `display:flex; flex-direction:column; overflow:hidden; position:relative; z-index:2; width:0; min-width:0; border-right: 0 solid rgba(0,0,0,.09); transition: min-width 200ms ease, border-width 200ms ease` |
| | `background: var(--origin-color-background-base-default)` (legacy `#fff` / `#27292d`); carbon border colour `hsla(0,0%,100%,.09)` |
| `.LeftPane-open` | `min-width: clamp(300px, 416px, 23.61vw + 33*(1440px - 100vw)/480); border-right-width: 1px` |
| `.LeftPane .LeftPane-content` | `width: clamp(300px, 416px, …same…); transition: transform 200ms ease, width 200ms ease; transform: translateX(calc(-1 * clamp(…)))` |
| `.LeftPane-open .LeftPane-content` | `transform: translateX(0)` |
| `.LeftPane-content` | `display:flex; height:100%; flex-direction:column` |
| `.LeftPane-content-Go` | `flex:1; min-height:0; overflow:hidden` (Ask-AI "Go" assistant host) |
| `.LeftPane-on-top` | `z-index: 4` (Ask-AI panel stacked above pinned folder nav) |
| `.LeftPane-pinned-folder:has(.LabelSwitcher-exiting)` | `z-index: 2` |
| `.LeftPane-pinned-folder.LeftPane-on-top .LeftPane-content`, `.LeftPane-pinned-folder.LeftPane-animate-panel-exit .LeftPane-content` | `position:relative; z-index:6` |
| `.LeftPane-pinned-folder.LeftPane-skip-panel-entrance-animation .LeftPane-content` | `transition:none` |
| `.LeftPane-pinned-folder.LeftPane-animate-panel-exit .LeftPane-content` | `background-color:inherit; animation: left-pane-panel-exit 200ms ease forwards` |
| `@keyframes left-pane-panel-exit` | `from {translateX(0)} to {translateX(calc(-1 * clamp(300px,416px,…)))}` |
| `.LeftPane-open.LeftPane-pinned-folder:not(.LeftPane-on-top) .LeftPane-content` | `transform: translateX(calc(-1 * clamp(…)))` (AI panel parked off-screen while folder nav is the active panel) |
| `.LeftPane-stacked-panels:not(.LeftPane-on-top) .LeftPane-content` | `transition:none` |
| `.LeftPane-InboxZero` | `background: rgba(0,0,0,.3); border-right-style: hidden`; `:not(.LeftPane-pinned-folder)` → `backdrop-filter: blur(35px)` |
| `.LeftPane-on-top .LabelSwitcher` | `pointer-events:none; visibility:hidden` |
| `.LabelSwitcher-pinned:not(.LabelSwitcher-on-top) .LabelSwitcher` | `transform: translateX(calc(-2 * clamp(300px,416px,…))); pointer-events:none` |
| `@media print .LeftPane` | `display:none !important` |

### 3.7 `ContentPane`, `ThreadListView`, `ThreadPaneView`, `ThreadPane-container` (CSS:159962, 159792–159840, 159870–159930, 116733–116830)

| Selector | Properties |
|---|---|
| `.ContentPane` | `display:flex; flex-flow:column; flex:1 1 auto; overflow:clip; position:relative; z-index:1` |
| `.ThreadListView` | `height:100%; display:flex; flex-direction:column; position:relative; padding:0 6px; background: var(--origin-color-background-base-default)` (legacy `#fff`/`#27292d`) |
| `.isInboxZero .ThreadListView` | `transition: background 200ms ease-out; background:none`. Separately, `.isDesktop .ThreadListView {transition:none}` (unconditional, not only at IZ) |
| `.ThreadListView:not(.isVisible, .isLoadingSkeleton) .ThreadListItem` | `content-visibility: hidden` (list rows skip rendering while thread is open) |
| `@media print .ThreadListView:not(.isVisible)` | `display:none !important` |
| `.ThreadPaneView` | `display:none; flex:1 1 auto; position:absolute; z-index:2; width:100%; height:100%; top:0; justify-content:center; container-type:inline-size; container-name:thread-pane-view; background: var(--origin-color-background-base-default)` (legacy `#fff`/`#27292d`) |
| `.ThreadPaneView.isVisible` | `display:flex` |
| `.PublicThread .ThreadPaneView` | `background: #fbfbfb` (origin: base-default) |
| `.ThreadPane-container` | `position:relative; z-index:1; transition: max-width 200ms ease; max-width: calc(100% - 4rem); background: var(--origin-color-background-base-default)` |
| `.Left-Pane-visible .ThreadPane-container`, `.hasPoppedOutDraft …`, `.PublicThread …` | `max-width: 100%` |
| `.ThreadPane` | `height:100%; width:100%; margin:auto; display:flex; flex-flow:column; align-items:center` (`.hasPoppedOutDraft .ThreadPane` → `align-items:flex-start`) |
| `.ThreadPane:has(.TextFormatter-invokingAI)` | `position:relative; z-index:1; pointer-events:none` (header, MessagePane, iframe tooltip keep `pointer-events:auto`) |
| `.ThreadPane-header-container` | `width:100%; z-index:2001; display:flex; justify-content:center` |
| `.ThreadPane-header` | `flex:0 0 auto; font-size:12px; max-width: calc(640px + 8rem); overflow:hidden; background-color:transparent; padding: 24px 4rem 20px 4rem; margin:0; width:100%` |
| `.ThreadPane-messages` | `width:100%; max-width: calc(640px + 8rem); flex:2; padding-top:28px; margin-top:-20px; position:relative; overflow:auto; transform:translateZ(0); height:100%; z-index:0`; `.isScrolled` → `margin-top:-12px`; `:focus-within` → `z-index:1` |
| `.hasPoppedOutDraft .ThreadPane-messages` | `width: var(--threadMessagesWidth); max-width: var(--threadMessagesWidth); transform: translateX(var(--threadMessagesOuterGutter))` |
| `.ThreadList` | `user-select:none; position:relative; transform:translateZ(0); flex-grow:1; padding-top:2px; overflow-x:hidden; overflow-y:overlay`; `.ThreadList::-webkit-scrollbar {display:none}` (list scrolls with an invisible native scrollbar) |

**Wide-email escape hatch** (inline style, CSS:27730–27830): when `.ThreadPaneView.isVisible:has(.MessagePane-expanded .hasWideEmailContent)`:
`.ActionPane-floating {pointer-events:none}` but `.ActionPane-floating-back-button {pointer-events:auto}`; `.layout-ThreadPane {min-width:0; overflow:visible}`; `.ThreadPane {overflow:visible}`; `.ThreadPane-header-container {position:relative}` with `::before` (when header `.isScrolled`): `content:""; position:absolute; top:0; bottom:-1px; left: calc(-1*(100cqw - 100%) + calc(40px + 4rem)); right:2rem; z-index:-1; background: var(--origin-color-background-base-default); border-bottom:1px solid rgba(0,0,0,.085)` (carbon `hsla(0,0%,100%,.085)`); `.ThreadPane-messages {align-self:flex-end; width: calc(100cqw - calc(40px + 4rem) - 2rem); max-width:none; margin-right:2rem; border-left/right:1px solid transparent}` with `.isScrolledFromLeft`/`.isScrolledFromRight` border colour `rgba(0,0,0,.085)` / carbon `hsla(0,0%,100%,.085)`; `.ThreadPane-table {margin:0; padding:0 2rem; min-width:min-content}`; `.MessagePane-expanded {width: calc(640px + 4rem); min-width:min-content}`.

### 3.8 `ActionPane-floating` and the back button (CSS:146467–146990)

| Selector | Properties |
|---|---|
| `.ActionPane-floating` | `height:100%; flex: 5.25 0 0; max-width: clamp(300px, 416px, 23.61vw + 33*(1440px - 100vw)/480); transition: flex 200ms ease, max-width 200ms ease; position:relative; z-index:2` |
| `.Left-Pane-visible .ActionPane-floating`, `.hasPoppedOutDraft .ActionPane-floating` | `flex-grow:0; max-width:0` — gutter collapses when left pane or popout is open |
| `@container thread-pane-view (max-width:1320px)` + above | `pointer-events:none` (back button keeps `pointer-events:auto`) |
| `.ActionPane-floating:hover` | `cursor:pointer`; `.ActionPane-floating-clickable::before {opacity:1}`; `.ActionPane-back-button {box-shadow: 0 0 6px 0 rgba(174,177,221,.4), 0 0 6px 0 rgba(174,177,221,.45), 0 0 .5px 0 rgba(174,177,221,.4); background: var(--origin-color-background-elevated-default)}` (legacy carbon shadow `0 0 6px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1), 0 1px 0 0 hsla(0,0%,100%,.1) inset`, bg `#363a40`) |
| `.ActionPane-floating-clickable` | `position:relative; width:100%; height:100%; container-type:inline-size; container-name:action-pane-clickable`; inline `style.width = calc(100% + <gapToMessageWidth>px - 20px)` so the hover zone reaches the message column |
| `.ActionPane-floating-clickable::before` | `content:""; position:absolute; top:0; left:0; height:100%; width: calc(clamp(300px,416px,…)*.75); max-width:100%; opacity:0; transition: opacity 100ms ease; pointer-events:none; --gradient-end: var(--origin-purple-0)` (dark: `var(--origin-neutral-95)`); `background: linear-gradient(to right, var(--gradient-end) 0%, transparent 100%)` (legacy snow `rgba(174,177,221,.2) 0%, rgba(174,177,221,.1) 35.1%, rgba(174,177,221,0) 100%`; carbon `rgba(13,13,28,.15)…`) |
| `@container action-pane-clickable (max-width:20px)`, `@container thread-pane-view (max-width:864px)` | `::before {width:0; opacity:0}` |
| `.ActionPane-floating-back-button` | `position:absolute; top:25px; left:2rem; transition: left 200ms ease; cursor:pointer` |
| `.Left-Pane-visible … .ActionPane-floating-back-button`, `.hasPoppedOutDraft …` | `left:8px; pointer-events:auto` |
| `.ActionPane-floating-back-button .ActionPane-back-button` | `transition: box-shadow 150ms ease, background 150ms ease; box-shadow:none; height:32px; width:32px; background:none` |
| `.ActionPane-floating-back-button:hover .ActionPane-back-button` | `box-shadow: 0 0 6px 0 rgba(174,177,221,.4), 0 0 6px 0 rgba(174,177,221,.45), 0 0 .5px 0 rgba(174,177,221,.4)` (carbon `rgba(13,13,28,.2/.25/.2)`) |
| `@container thread-pane-view (max-width:1320px)` with Left-Pane-visible / hasPoppedOutDraft | back button `box-shadow:none; background:none; outline:none` even on hover; gradient `::before` opacity 0 |
| `.ActionPane-back-button` (base, 40px variant used elsewhere) | `border-radius:20px; cursor:pointer; height:40px; width:40px; display:flex; justify-content:center; align-items:center; transition: box-shadow 100ms ease; box-shadow: 0 0 6px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1); background: var(--origin-color-background-base-default)` |
| `.ActionPane-back-button-icon` | `width:14px; height:14px`; fill `var(--origin-color-icon-base-default)`, hover `var(--origin-color-icon-base-hover)` |
| `.ActionPane-floating-back-button [fill*=red]`, `[stroke*=red]` | `var(--origin-color-icon-base-default)`; `transition: opacity 150ms ease`; hover/focus-visible → `var(--origin-color-icon-base-hover)` (legacy: opacity .3 → .5) |
| `.ActionPane-floating-back-button-icon.default-vis` | shown by default; hidden at `@container thread-pane-view (max-width:1320px)` when `.Left-Pane-visible` or `.hasPoppedOutDraft:not(:has(.Left-Pane-visible))`; `display:block !important` at `min-width:1321px` with popout |
| `.ActionPane-floating-back-button-icon.compact-vis` | `display:none; position:relative; top:-1px`; shown (`display:block`) under the same ≤1320px conditions |
| `.ActionPane-floating-back-button-icon` (legacy snow/carbon) | `width:16px; height:16px`; `.compact-vis {position:unset}` |
| `.Focus-ACTION_PANE .ActionPane-back-button` | `box-shadow: 0 0 6px .1px var(--origin-color-border-brand-default); outline: 2px solid var(--origin-color-border-brand-default); outline-offset: 2px` (legacy: `outline:none; box-shadow: 0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)`) |
| `@media print .ActionPane`, `.ActionPane-floating` | `display:none !important` |

### 3.9 `RightPane`, `Footer-content`, `FooterSyncStatus`, `Footer-actions-bar` (CSS:207260–207360, 82935–83100, 89756–90100)

| Selector | Properties |
|---|---|
| `.RightPane` | `display:flex; flex-flow:column; position:relative; transition: display 300ms ease-out; word-wrap:break-word; z-index:0; border-left:1px solid; border-color: var(--origin-color-border-base-default)` (legacy `rgba(0,0,0,.09)`); `background: var(--origin-color-background-base-accent)` (legacy snow `hsl(216,100%,99%)`, carbon `#18191a`) |
| `.isInboxZero .RightPane` | `display:none` |
| `.RightPane > div:not(.Footer-content)` | `position:relative; flex:1; min-height:12px` |
| `.RightPane .settingsScrollShadow::before` | `content:""; position:absolute; left: calc(2rem - 12px); right: calc(2rem - 12px); height:4px; box-shadow: 0 -1px 0 0 rgba(0,0,0,.05); transition: box-shadow 150ms ease-in-out` (carbon `hsla(0,0%,100%,.08)`) |
| `.RightPane .Footer-content:not(:has(.Footer-actions-bar)) .FooterSyncStatus`, `… .AI-setup-status.show` | `display:none` |
| `.Footer, .Footer-content` | `container-name: footer-content; container-type: inline-size` |
| `.FooterSyncStatus:not(.floating)` | `position:relative; padding:0 2rem; height:40px`; `.collapsed` → `height:0` |
| `.FooterSyncStatus-message` | `position:absolute; bottom:0` (`.floating` → `bottom:27px`); font-family `SuperMailSans, "Superhuman Adelle", …`; `-webkit-font-smoothing:antialiased; font-size:12px; line-height:16px` (`@media (max-resolution:1dppx)` → `13px`, `letter-spacing:.005em`); `color: var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.3)` / `hsla(0,0%,100%,.3)`) |
| `.FooterSyncStatus-message.clickable` | `cursor:pointer`; hover `var(--origin-color-text-base-subdued)` (legacy `.5` alphas) |
| `.Footer .FooterSyncStatus-message` | `var(--origin-color-text-base-default)` (legacy `hsla(0,0%,100%,.8) !important`) |
| `.FooterSyncStatus-message .message-section-block` | `display:inline-block`; ≤960px → `display:block` |
| `.FooterSyncStatus-superhuman` (wordmark) | `position:absolute; font-size:12px; line-height:24px; letter-spacing:.277em; -webkit-font-smoothing:antialiased; color: var(--origin-color-text-base-accent)`; inside `.Footer` → `var(--origin-color-text-light-default)` (legacy `hsla(0,0%,100%,.8)`); hidden at `@container footer-content (max-width:320px)` |
| `.Footer-transition-enter` → `-active` | `opacity 0 → 1; transition: opacity 200ms ease-in-out`; exit mirrors |
| `.Footer-actions-bar` | `display:flex; position:relative; justify-content:space-between; padding: 22px 2rem 12px; pointer-events:auto; background:inherit`; `.disabled` → `pointer-events:none` |
| `.Footer-actions` | `display:flex; align-items:center; margin-right:-6px` (legacy `-5px`) |
| `.Footer-clickable` | `cursor:pointer; padding:6px` (legacy `5px`); `:hover, :focus-visible` → `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)`; icon `[fill*=red]/[stroke*=red]` = `var(--origin-color-icon-base-default)`, `transition: opacity 150ms ease` (legacy opacity .3 → .5) |
| `.Footer .Footer-clickable:hover/:focus` | `--origin-color-icon-base-default: var(--origin-neutral-20)` (on Inbox-Zero footer icons are light) |
| `.Footer-settings` | `position:relative` (legacy `14×14`) |
| `.Footer-settings-icon.icon-on` | `--origin-color-icon-base-default: var(--origin-color-text-brand-default)` (legacy fill `#ce9ece`) |
| `.Footer-settings-badge` | `border-radius:50%; background: linear-gradient(287.85deg, #b5aeff 20.94%, #e6a0fe 79.06%), linear-gradient(0deg, #fafcff, #fafcff); width:6px; height:6px; position:absolute; top:-1px; right:-1px; outline: 1px solid hsl(216,100%,99%)` (carbon outline `#18191a`; `.isInboxZero .Footer-settings-badge {outline-color: hsl(216,100%,99%)}`; legacy top/right `-2px`) |
| `.Footer-download-mobile` | `display:flex; align-items:center; justify-content:center; transform:translateX(1px)` |
| `.Footer-actions-divider-container` | `height:100%; width:100%; flex:1; position:relative`; inner `div {height:100%; position:absolute; left:-24px; right:-5px; display:flex; justify-content:center}`; `div span {height:100%; border-right: 1px solid hsla(0,0%,100%,.12)}` (the visible 1px divider) |
| `.Footer-clickable.Footer-<x>-clickable` (`x` ∈ `invite`, `contact-us`, `download-mobile`, `calendar`, `settings`) | Wrapper around each footer icon (JS renders `div.Footer-clickable.Footer-invite-clickable > .Footer-invite` etc.). Origin themes: no extra rules. Legacy snow/carbon only: `.Footer-calendar-clickable {padding-left:7px; padding-right:7px}`, `.Footer-contact-us-clickable`/`.Footer-download-mobile-clickable {padding-left:6px; padding-right:6px}`, `.Footer-invite-clickable {padding-right:6px}`; legacy icon boxes `.Footer-calendar 12×12`, `.Footer-contact-us`/`.Footer-download-mobile`/`.Footer-settings 14×14` |
| `.FooterTeamButton` | Team button that replaces `FooterSyncStatus` at the left of the actions bar when `shouldShowTeamButton`: `position:relative; left:-12px; display:flex; align-items:center; min-width:0; height:28px; border-radius: var(--origin-radius-button-small)` (legacy `2px`); `transition: box-shadow 150ms ease, background 150ms ease`; `:has(button:hover)` → `box-shadow: 0 4px 16px 0 rgba(226,138,226,.3), 0 12px 20px 0 rgba(104,212,235,.12)` (carbon: `background:#2d2f34; box-shadow: 1px 1px 10px 0 rgba(216,62,255,.12), -1px -1px 15px 0 rgba(6,136,255,.12)`; `.isInboxZero`: `background: hsla(0,0%,100%,.08); backdrop-filter: blur(2px); box-shadow:none`); `.HoverIntent {display:block; height:100%}`; `button {height:100%; display:flex; align-items:center; position:relative; overflow:visible}`, `:hover/:focus-visible` → `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` |
| `.FooterTeamButton-button-label` | `font-size:12px` (1dppx → 13px, `letter-spacing:.005em`); `font-weight:600; line-height:16px; margin-top:2px`; gradient text on hover via `--grad-color-1:#5cc3fa; --grad-color-2:#a87de8` (IZ: both `white`; svg `defs stop` colours `#5cc3fa`/`#a87de8`, IZ `hsla(0,0%,100%,.8)`); rendered as `span.FooterTeamButton-button-label.truncate` |
| `.FooterTeamButton-add-only-button`, `-add-to-team-button`, `-manage-team-button`, `-spinner-container`, `-hover-tooltip`, `-launch-tooltip` (+ `-header`, `-body`, `-close`) | Button variants / spinner / tooltip sub-elements of the team button (CSS:89216–89330 region; details belong to the Team spec) |

### 3.10 Inbox-Zero `Footer` (CSS:185143–185175)

| Selector | Properties |
|---|---|
| `.Footer` | `display:none; width: clamp(260px, 423px, 24.47vw + 33*(1440px - 100vw)/480); min-width:260px; max-width:423px; padding-left:1px; position:absolute; bottom:0; right:0; top:0; z-index:2; flex-direction:column; justify-content:flex-end; transition: opacity 150ms ease` |
| `.isInboxZero .Footer` | `display:flex` (replaces the hidden RightPane at Inbox Zero, floating over the backdrop photo) |
| `.isInboxZero .Footer:not(.Analyzing-ai)` | `pointer-events:none` (children re-enable) |
| `.isInboxZero.isStatusBarVisible .Footer` | `bottom:32px` |
| `.Footer.hidden` | `visibility:hidden; opacity:0` (`hideUIChrome`) |

### 3.11 `Footer-settings-menu` (settings list that slides into the right pane; CSS:184635–185070)

| Selector | Properties |
|---|---|
| `.Footer-settings-menu` | `position:absolute; top:0; left:0; right:0; bottom:72px; display:flex; flex-direction:column; flex:1; overflow:hidden; padding:0; opacity:1; visibility:visible; pointer-events:auto; font-size:12px; line-height:16px; -webkit-font-smoothing:antialiased; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.6)` / `hsla(0,0%,100%,.6)`) |
| `.Footer-settings-menu.hidden` | `visibility:hidden; opacity:0; pointer-events:none` |
| `.Footer .Footer-settings-menu` | `color: var(--origin-color-text-light-subdued)` (legacy `hsla(0,0%,100%,.7)`); `.isInboxZero .Footer .Footer-settings-menu {position:static; color: hsla(0,0%,100%,.7); transition: opacity 0s}`; font-family `SuperMailSans, "Superhuman Adelle", …` (origin) |
| `.Footer-settings-title` | `padding: 36px 2rem 16px 2rem; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.8)` / `.85`); `.isInboxZero …` → `color: var(--origin-color-text-light-default)` (legacy `inherit`); `> span {display:block; font-size:16px; line-height:20px; font-weight:normal; position:relative; top:0}` (1dppx → 17px) |
| `.Footer-expanded` (SimpleBar scroller) | `min-height:0; padding:0 2rem` |
| `.Footer-settingsContentWrapper > .Footer-row:first-child` | `padding-top:0` |
| `.Footer-row` | `display:flex; padding:4px 0; cursor:pointer` |
| `.Footer-row.Footer-signOut-row` | `cursor:unset; padding-top:8px; margin-top:20px; margin-bottom:20px` |
| `.Footer-row-subsection` | Indented child row inside a `.SettingsHighlightBox` (promo box in the settings list): `.SettingsHighlightBox .Footer-row-subsection {padding-left:12px}`. `.SettingsHighlightBox {display:flex; flex-direction:column; background: linear-gradient(0deg, rgba(250,252,255,.5), rgba(250,252,255,.5)), #fff; box-shadow: 0 4px 10px 0 rgba(104,212,235,.12), 0 0 10px 0 rgba(226,138,226,.3); border-radius:4px; margin: 10px -12px 24px -12px; padding: 13px 12px 8px 12px; position:relative; transition: height 2s}` (carbon bg `#2d2f34`; IZ transparent, no shadow); rows inside: first `padding-top:0`, `> .Footer-row {padding-top:0; padding-bottom:4px}`, `.HoverIntent .Footer-row {padding: 4px 0}` |
| `.Footer-section` | `margin:4px 0`; `.first-section {margin-top:0}`; `.Footer-section .Footer-row {padding-top:0; padding-bottom:8px; cursor:unset}`; last child `padding-bottom:0` |
| `.Footer-label` | `flex:1 0 auto; font-size:12px; line-height:16px; font-weight:normal; position:relative; top:1px; cursor:pointer; display:flex; align-items:center; gap:4px` |
| `.Footer-label-tag` | `position:relative; top:-1px` |
| `.Footer-signOut` | `12px/16px; position:relative; top:1px; flex:1 0 auto; cursor:pointer` |
| `.Footer-toggleOption` | `flex:0 0 auto; height:16px; text-align:right; padding-right:0` |
| `.Footer-divider` | `height:16px` |
| `.Footer-sectionHeader-label` | `font-weight:bold; 12px/16px; position:relative; top:1px; display:flex; margin-top:20px; margin-bottom:8px; color: var(--origin-color-text-base-default)`; `.isInboxZero` → `var(--origin-color-text-light-default)` |
| `.Footer-sectionHeader-sparkle` | `position:relative; top:-2px` |
| `.Footer-SuperhumanAi-container` | `display:flex; justify-content:space-between; align-items:center` |

### 3.12 `Overlay` and `Backdrop` (CSS:23229–23300, 143554–143660)

| Selector | Properties |
|---|---|
| `.Overlay` | `position:absolute; top:0; bottom:0; left:0; right:0` |
| `.Overlay.centerContent` | `display:flex; justify-content:center; align-items:center`; `:has(.EditCalendarEvent-Dialog)` → `z-index:3000`; `:has(.Dialog-Share-Thread.isDemoAccount)` → `margin-bottom:170px` (clears the demo tutorial bar) |
| `.Overlay-backdrop` | `background-color: rgba(0,0,0,.5); position:absolute; inset:0` |
| `.Overlay-darker` | `background-color: rgba(0,0,0,.9)` |
| `.Overlay-transition-appear`, `-enter` | `opacity:0`; `-active` → `opacity:1; transition: opacity 200ms ease` |
| `.Overlay-transition-exit` | `opacity:1`; `-active` → `opacity:0; transition: opacity 200ms ease` (JS CSSTransition timeout 250ms enter/exit/appear) |
| `.Overlay-native-inbox-zero` | Added when `window.Superhuman.isElectronNative && atInboxZero` (JS:228790): `visibility:hidden` (legacy shells draw their own dim); `.isElectronNativeWithoutBackdrop …` → `visibility:unset; position:fixed` |
| `.Backdrop` | `position:fixed; top:0; left:0; height:100%; width:100%; background-position:50% 50%; background-size:cover; display:block; content:""; will-change:opacity` |
| `.Backdrop img, .Backdrop video` | `width:100%; height:100%; object-fit:cover; object-position:50% 50%; position:relative` (inline `objectPosition` from image metadata once loaded) |
| `.Backdrop.error` | hides img/video; `background-image: url(…/backdrop.<hash>.jpg)` |
| `.Backdrop .shadows` | `top:0; height:100vh; width:100vw; position:fixed; background: var(--origin-color-background-base-default)` (legacy `#fff` / `#27292d`) — this is the opaque "window background" in normal (non-Inbox-Zero) state |
| `.isInboxZero .Backdrop .shadows` | `background: linear-gradient(to bottom, rgba(0,0,0,.5) 0, rgba(0,0,0,.05) 176px, transparent 216px), linear-gradient(to top, rgba(0,0,0,.6) 0, rgba(0,0,0,.06) 176px, transparent 216px)`; JS overrides with `_getScrimStyle(top=50, bottom=60, expanded)` → `linear-gradient(to bottom, rgba(0,0,0,50%) 0px, rgba(0,0,0,5%) 264px, transparent 324px), linear-gradient(to top, rgba(0,0,0,60%) 0px, rgba(0,0,0,6%) 264px, transparent 324px)` (expanded/settings: 636px/696px) |
| `.isInboxZero .Backdrop .shadows::after` | `content:""; display:block; width:100%; height:100%; position:absolute; pointer-events:none; opacity:0; background: rgba(0,0,0,.5); backdrop-filter: blur(8px) opacity(0); transition: opacity 0s, backdrop-filter 0s`; `.isInboxZero.isSettingsVisible …::after` → `opacity:1; backdrop-filter: blur(8px) opacity(1)` |
| `.Backdrop .shadows.full-screen-alert` | `background: rgba(0,0,0,.4)` |
| `forceLightNativeShell` (onboarding) | inline `shadows.style.background = "#fff"` |
| `.isElectronNativeWithoutBackdrop .MainContainer.isBlurred .Backdrop(, .shadows)`, `…isBackgroundExtraBlurred…` | `top: calc(-1*var(--native-tabbar-height)); height:100vh` (blur bleeds under the tab bar) |
| `.AchievementNotificationBackgroundAnimation` | `position:absolute; top:0; width:100vw; height:100vh; background-color: rgba(0,0,0,.2); transition: visibility 150ms ease, opacity 150ms ease`; `.hidden` → `visibility:hidden; opacity:0`; `.isDesktop.isElectronNativeWithoutBackdrop …` → `margin-top: var(--native-tabbar-height)` |

### 3.13 `ComposePaneView` (popped-out draft layer; CSS:146307–146330)

`display:flex; visibility:hidden; transition: transform 100ms ease; transform: translateX(var(--translateOnStillOverRightPane)); flex:1 1 auto; position:absolute; z-index:3; pointer-events:none; width:min-content; height:100%; top:0; left:0`. `.hasPoppedOutDraft .ComposePaneView {visibility:visible}`; `.isAiDisclaimerBannerVisible .ComposePaneView {top:32px}`; `.ComposePaneView .FileDropZone {left:2rem; right:2rem; top:12px}`. Heights follow `.Main` (§3.4).

**`.ComposePaneView-compose-form-container`** (the popped-out draft card itself, CSS:146339–146380): `bottom:0; width:-webkit-fill-available; pointer-events:auto; margin-left:2rem; margin-right:2rem; padding: 14px 2rem 4px; border-radius: 4px 4px 0 0; box-shadow: 0 6px 15px 0 rgba(0,0,0,.1), 0 16px 2rem rgba(0,0,0,.05), 0 0 .5px rgba(0,0,0,.1)` (carbon `0 0 12px 0 rgba(0,0,0,.03), 0 12px 2rem 0 rgba(0,0,0,.1), .15px .5px 0 0 rgba(255,255,255,.1) inset`); `background: var(--origin-color-background-elevated-default)` (legacy `#fff` / `#363a40`); `.griddy …{background:none}`; `.isMarketing` variant (carbon `rgb(231.9,232,232.1)`).

### 3.14 `MessageBar` — 32px status bar (CSS:17358–17420) and `NotificationsStack` (CSS:187507–187560)

| Selector | Properties |
|---|---|
| `.MessageBar` | `color:#fff; display:flex; flex:1; position:relative; align-items:center; backface-visibility:hidden; transition: background .25s ease; max-height:32px; padding: 4px 2rem 4px 3.5rem; background: var(--origin-color-actions-offline)` (legacy default `#72c0ea`) |
| `.Left-Pane-visible .MessageBar`, `@media (max-width:1152px)` | `padding: 4px 2rem 4px 44px` |
| `.MessageBar.isClickable` | `cursor:pointer` (hover colours below apply only with this class) |
| `.MessageBar-color-red` | legacy `#f67b7b` (hover `#f26767`); origin `var(--origin-color-fill-critical-default)` (hover same) |
| `.MessageBar-color-purple` | legacy `#8892b9` (`#7f88ad`); origin `var(--origin-purple-80)` (hover `var(--origin-purple-90)`) |
| `.MessageBar-color-slate` | legacy `#8a9ab0` (`#7d8ca0`); origin `var(--origin-blue-80)` (hover `var(--origin-blue-90)`) |
| `.MessageBar-color-green` | legacy `#6ebd77` (hover `#6ebd77`); origin `var(--origin-green-60)` (hover `var(--origin-green-70)`) |
| `.MessageBar-color-gradient` (quick tips) | legacy: `background: url(data:image/svg+xml;base64,…)` (blurred pink/blue/purple ellipses on `#f2f4fa`; carbon on `#2f3237`); origin: `--gradient: linear-gradient(90deg, #f4e5ec 0%, #f3f4fb 37.98%, #e3e4fa 65.87%, #f0f2fa 100%)` (dark `linear-gradient(90deg, #474a77 0%, #40436f 50%, #373b66 100%)`), `background: var(--gradient)`; always `background-size: cover !important; transition:none; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.8)` / `hsla(0,0%,100%,.8)`); `.MessageBar-close {transition: opacity 150ms ease; opacity:.35}` (hover `.5`), close icon fill `var(--origin-color-text-base-default)` (legacy `#000`/`#fff`) |
| `.MessageBar a` | `color:#fff; text-decoration:underline` |
| `.MessageBar-title` | `font-size:12px` (1dppx → 13px, `letter-spacing:.005em`); `line-height:24px; position:relative; top:1px; flex:0 0 auto; font-weight:bold; padding-right:24px; text-transform:uppercase` |
| `.MessageBar-description` | `12px/24px; position:relative; top:1px; display:flex; min-width:0; white-space:nowrap; -webkit-mask-image: linear-gradient(90deg, #000 93%, transparent); padding-right:32px` |
| `.MessageBar-close` / `.MessageBar-close-icon` | `position:absolute; top:4px; right:2rem; margin: 0 -5px 0 auto; padding:6px; cursor:pointer; transition: opacity 150ms ease; opacity:.75` (hover `.9`); `[fill*=red] {fill:#fff}`; icon `12×12` |
| `.MessageBar-dot` | `margin: 0 3px 0 7px; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.4)`) |
| `.MessageBar-align-center` (quick-tips layout) | `padding: 4px 0`; `.MessageBar-description {display:flex; text-align:center; justify-content:center; height:24px; width:100%; padding: 0 2rem; -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 40px - 2rem - 12px), transparent calc(100% - 20px - 2rem - 12px), transparent)}`; `.MessageBar-quick-tip {display:flex; margin: 0 auto}`; `.Key.Key-quick-tips-bar.Key-status-bar {top:1px; margin: 0 5px}` (`+ .Key-quick-tips-bar {margin-left:0}`); `.KeyGroup {margin: 0 5px}`; `.Keyword` spacing; `.MessageBar-dot {margin: 0 2px 0 7px}` |
| `.MessageBar-team-hub` | `width: calc(100% + 42px); margin-left:-42px; padding-left:42px` — bar variant rendered inside the Team Hub page, bleeding under its 42px gutter |
| `.NotificationsStack` | `position:absolute; display:inline-block; z-index:1000; left:0; bottom:32px; transition: bottom 150ms ease; pointer-events:none` |
| `.NotificationsStack:not(.hideUIChrome).atInboxZero` | `bottom:68px` |
| `.NotificationsStack.selectAllHintShown` | `bottom:72px` |
| `.NotificationsStack.isLayeredWithStatusBar` | `bottom:64px` |
| `.PublicThread .NotificationsStack` | `bottom: calc(24px + var(--comment-input-height))` (public shared-thread page; the var is set by the comment input) |
| `.Notification` | `margin-top:12px; height:48px; width:fit-content; position:relative; transition: left 200ms ease; padding-right:1rem; pointer-events:auto; --notification-base-left-margin:3.5rem; left: calc(3.5rem + 40px - 1.75rem + 6px)`; `.Left-Pane-visible .Notification {--notification-base-left-margin:44px; left: calc(44px + 40px - 1.75rem + 6px)}` |

### 3.15 Native tab bar (electron_index.js:1931–1979; renders inside the 41px tabBar BrowserView)

| Selector | Properties |
|---|---|
| `html, body, #root, .App` | `height:100%; cursor:default; overflow:hidden`; `:root {--origin-rem: 16}` |
| `.TabBar` | `-webkit-app-region: drag; height:40px; position:relative; left:0; right:0; border-bottom: 1px solid rgba(0,0,0,.1); transition: border-color 150ms ease` → 41px total |
| `.carbon .TabBar` | `border-color: hsla(0,0%,100%,.1)`; `.light .TabBar, .dark .TabBar` → `var(--origin-color-border-base-subdued)`; `.zero .TabBar` → transparent |
| `.Tabs` | `display:flex; margin-left:75px; margin-right:75px; margin-top:1px; user-select:none`; `.Tabs-Windows` → `margin-left:129px; margin-right:129px` (margin-top 1px inherited from `.Tabs`) |
| `.Tabs-item` | `cursor:pointer; -webkit-app-region:no-drag; position:relative; padding:0 1em; font-size:.8em; height:24px; line-height:22px; margin: 7px 0 8px 8px; overflow:hidden; word-break:break-all; text-align:center; border-radius:4px; border:1px solid rgba(0,0,0,.1); color: rgba(0,0,0,.4); transition: border-color 150ms ease, color 150ms ease, opacity 50ms ease-out`; `:last-of-type {margin-right:8px}` |
| `.light .Tabs-item, .dark .Tabs-item` | `border-color: var(--origin-color-border-base-subdued); color: color-mix(var(--origin-color-text-base-default), transparent 40%)`; active → `var(--origin-color-text-base-default)` |
| `.carbon/.zero .Tabs-item` | `border-color: hsla(0,0%,100%,.1); color: hsla(0,0%,100%,.4)`; active `.85` |
| `.Tabs-item svg.Account-color-indicator` | `8×8; border-radius:2px; margin-right:6px; opacity:.45` (hover/active `.9`); palette classes thistle `#c4bbd3`, orchid `#e4cde0`, bubblegum `#efcbe9`, sea `#b2cae5`, water `#aed8ea`, … |
| `.MenuButton` | `position:absolute; left:0; top:0; -webkit-app-region:no-drag; width:40px; height:40px; display:flex; center; color:#000; transition: background 150ms ease, color 150ms ease` (`.light/.dark` `var(--origin-neutral-40)`; carbon/zero `#fff`); hover bg snow `#f2f4fa`, carbon `#474b52`, light `rgba(0,0,0,.06)`, dark `hsla(0,0%,100%,.08)` |
| `.Mac-WindowControls` | `position:absolute; left:12px; top:14px; display:flex`; `.Mac-WindowControl {12×12; border-radius:50%; margin:0 8px 0 0; border:1px solid rgba(0,0,0,.15)}`; on hover close `#ef6c60`, minimize `#f7bf50`, fullscreen `#61c857`; `.grayControls` → `#8e8e92` / border `#838488` |
| `.Windows-WindowControls` | `position:absolute; right:0; top:0; display:flex`; each `40×40`; close hover `#f67b7b` + `color:#fff` |

Root theme class on the tab-bar document is one of `snow | carbon | light | dark | zero | originZero` (driven by `tab.backdropState.theme` and inbox-zero state via `SH_STATE`).

### 3.16 z-index stack (shell-relevant, from CSS)

| z | Element |
|---|---|
| -1 | `ThreadPane-header-container::before` (wide-email header backing) |
| 0 | `.RightPane`, `.ThreadPane-messages` |
| 1 | `.ContentPane`, `.ThreadPane-container`, `.ThreadListHeader`, `.ThreadListView-header-gradient`, `.ThreadPane-gradient`, `.LeftRail-app-switcher-button`, `.ThreadPane-messages:focus-within`, `.Dialog-close` |
| 2 | `.LeftPane`, `.ActionPane-floating`, `.ThreadPaneView`, `.Footer` (IZ), `.LabelSwitcher`, `.LabelSwitcher-scroll/-layer`, `.Dropdown` |
| 3 | `.LeftRail`, `.ComposePaneView`, `.LabelSwitcher-account-container` |
| 4 | `.LeftPane-on-top` |
| 5 | `.LabelSwitcher-pinned.LabelSwitcher-on-top .LabelSwitcher` |
| 6 | `.LeftPane-pinned-folder.LeftPane-on-top .LeftPane-content` |
| 100 | `.HintTooltip`, `.LinkPreview` |
| 1000 | `.NotificationsStack` (1001 `.Tooltip-aboveLayeredNotification`) |
| 2001 | `.ThreadPane-header-container` |
| 2999 | `.ThreadListHighlight-bar` |
| 3000 | `.Overlay.centerContent:has(.EditCalendarEvent-Dialog)` |
| 3001–3002 | dev baseline grid (`griddy`), `.Tooltip` (3002), `.Dialog.AddToTeamModal .Dialog-close` |
| 3006 | `.ThreadListContextMenu` |

Overlays/dialogs/notifications are portalled via `Layer target="modal"` (a sibling container of `.MainContainer` under `#superhuman`), so they sit above `.Main` regardless of z-index inside it.

### 3.17 Shell-adjacent widgets (remaining classes in the shell prefixes)

These classes share the shell prefixes (`RightPane-*`, `LinkPreview*`, `HintTooltip*`, `Headway`, `Speedometer*`, `InboxZeroStreakAnimation*`, `ThreadListView-*`, `FocusRegion`, `Theme-*`, `Platform-*`, `Provider-*`) and were not covered above.

| Class | Role | Styles (CSS line) |
|---|---|---|
| `.RightPane-nudge` / `.RightPane-nudge-container` | Inline nudge card at the top of the RightPane body. Variants rendered by JS: `RightPane-nudge Autocorrect-ReInitializing`, `RightPane-nudge AI-analyzing-voice`, `RightPane-nudge AI-setup-status` (container gets the same suffix / `AI-setup-status-container`). Hidden by `.RightPane .Footer-content:not(:has(.Footer-actions-bar)) .AI-setup-status.show {display:none}` (§3.9) | `.RightPane-nudge {display:flex; position:relative; padding: 16px calc(2rem - 11px) 0; z-index:1}` (207856); `.slide-in {animation: nudge-slide-in .7s forwards; opacity:1}`; `.slide-out {animation: nudge-slide-out .7s forwards; animation-delay:.3s; opacity:1}`; inner `.Nudge-container {display:flex; line-height:20px; flex:1 1 auto; padding-right:12px; text-wrap:pretty}`; `.Nudge-slack-logo {20×20; border-radius:50%; background:#4a154b; margin-right:8px; flex-shrink:0}` (svg 12×12); `.Nudge-default-reminders {line-height:16px}` with `.Nudge-header {font-weight:600; margin-bottom:12px}` and `.cta {color: rgba(84,172,220,.8)}` (legacy uppercase) |
| `.RightPane-crm-toast[.hubspot\|.salesforce\|.salesforceReauthenticate\|.generic]` | CRM connection toast inside the RightPane body | `margin: 8px calc(-2rem + 12px) 28px; padding: 8px 12px; position:relative; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)` / `hsla(0,0%,100%,.85)`) (208657); gradient border via `::before {content:""; position:absolute; inset:0; border-radius:4px; border:1px solid transparent; background-origin:border-box; background-clip: content-box, border-box; z-index:-1}` with `background-image: linear-gradient(#fff,#fff), linear-gradient(to right, A, B)`: hubspot `#facc69 → #ff91a5` (carbon `#e1b85e → #e58294` on `#27292d`), salesforce(+Reauthenticate) `#5cc3fa → #9e6ee5` (carbon `#53afe1 → #8e63ce`), generic `#aeb1dd` flat (carbon `#a0a4d9`); `.generic .crm-toast-title-icon {color: var(--origin-color-actions-star)}`; `.crm-toast-close {margin-left:auto}` |
| `.LinkPreview` / `.LinkPreview-text` | Electron-only hovered-URL status bubble, bottom-left of `.Main` (Chrome-style) | `position:absolute; bottom:0; left:0; z-index:100; padding: 0 6px 0 7px; border-top-right-radius:6px; white-space:nowrap; pointer-events:none; opacity:1; -webkit-font-smoothing:antialiased; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.7)` / `hsla(0,0%,100%,.7)`); `background: var(--origin-color-background-base-default)` (legacy `#fff` / `#363a40`); `box-shadow: 0 0 6px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1)` (carbon + `0 1px 0 0 hsla(0,0%,100%,.1) inset`) (187362); `.expanded {overflow:hidden; transition: width 150ms linear}`; `.hidden {transition: opacity 1500ms ease; opacity:0}`; `.LinkPreview-text {font-size:12px; line-height:24px; font-family: ".SFNSText-Regular", BlinkMacSystemFont, "Helvetica Neue", "Segoe UI", Arial, sans-serif; max-width: calc(100vw - 13px); display:inline-block; overflow:hidden; text-overflow:ellipsis}` |
| `.HintTooltip` (+ `-text`, `-close`, `-close-icon`, `-transition-exit(-active)`) | Bottom-centre hint bubble ("Next time, hit …") | `z-index:100; left:50%; bottom:18px; pointer-events:none` (99709); `.hasStatusBar {bottom:34px}`; `.selectAllHintShown {bottom:58px}`; `.hasPoppedOutDraft {bottom:48px}`; `.Tooltip-inner {pointer-events:initial; position:relative; left:-50%; display:flex}`; `.Key:first-child {margin-left:0}`; `.KeyCode-keys {display:flex}`; `.HintTooltip-close {padding:20px; margin:-20px; cursor:pointer; min-height:18px}` (legacy opacity .4) |
| `.Headway` | Changelog widget anchor, top-right of the app | `position:absolute; top:0; right:0; opacity:.9` (185212); `.isAiDisclaimerBannerVisible .Headway {top:32px}`; `.isInboxZero .Headway, .hide .Headway {display:none}`; legacy `#HW_badge {color:#fff !important}` |
| `.Speedometer` / `.Speedometer-inner` | Draggable developer performance widget (`speedometerVisible`) | `position:fixed; bottom:80px; right:20px; user-select:none; will-change:transform; cursor:pointer` (217802); `.dragging {cursor:grabbing}`; `.dragging .Speedometer-inner:hover {background:none}`; inner uses the SuperMailSans text stack |
| `.InboxZeroStreakAnimation` (+ `-inner`, `-header`, `-line`, `-svg`) | Full-viewport streak celebration overlay rendered inside `.Backdrop` when `showIBZAnimation && inboxZeroStreakWeekCurrent` | `position:absolute; top:0; width:100vw; height:100vh; background-color: rgba(0,0,0,.2); transition: visibility 150ms ease, opacity 150ms ease` (143131); `.hidden {visibility:hidden; opacity:0}`; `-inner {position:relative}`; `-header {font-size:16px (1dppx 17px); line-height:20px; font-weight:normal; position:relative; top:2px}` |
| `.ThreadListView-compose`, `.ThreadListView-compose-icon/-label`, `.ThreadListView-hamburger-menu(-icon)`, `.ThreadListView-header-gradient` | Compose button / hamburger / header shadow inside the list pane — owned by the thread-list spec, listed for prefix completeness | `.ThreadListView-compose {padding:8px; margin:-8px; cursor:pointer; float:right; position:relative; top:34px; right: calc(2rem + 10px)}` (159035; legacy `top:35px; right: calc(2rem + 15px)`); `.ThreadListView-hamburger-menu {float:left; position:relative; padding: 10px 8px; margin: -10px -8px; cursor:pointer; top:35px}` (159289; legacy `10px`, `top:36px`); both `:hover/:focus-visible` → `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)`; `.ThreadListView-header-gradient {height:8px; margin-bottom:-8px; background-image: linear-gradient(0deg, transparent, rgba(0,0,0,.05)); z-index:1; position:relative; opacity:0; transition: opacity .6s cubic-bezier(.165,.84,.44,1); box-shadow: 0 -1px 0 0 rgba(0,0,0,.05); pointer-events:none}` (158995; carbon gradient `.15`, shadow `0 -1px 0 0 rgba(0,0,0,.04), 0 -.5px 0 0 hsla(0,0%,100%,.05)`), `.show {opacity:1}`; `@media print .ThreadListView-compose {display:none !important}` |
| `.FocusRegion` | Root class of every `FocusRegion` container (`div.FocusRegion.<className>`, JS:212375) | No shell styling of its own (only component-level descendants such as `.SeeYourWeekPage-sidebar-share-availability form .FocusRegion>label`). Used by the JS tab-trap: tabbable children are filtered with `el.closest(".FocusRegion") === containerRef` (JS:212347, 212355); the team-member row `moveFocusWithinRow` handler falls back to `closest(".FocusRegion")?.focus()` on Tab (JS:297605) |
| `.Theme-subheader`, `.Theme-Label`, `.Theme-footer` | **Not shell** — rows in the Theme settings dialog; listed because the `Theme-` prefix collides with the body theme classes | `.Theme-subheader {padding-top:20px; margin-bottom:0}`; `.Theme-Label {cursor:pointer}`; `.Theme-footer {padding-top:17px; padding-bottom:2px}` (38019–38030) |
| `.Platform-windows` (and `Platform-mac`) | `html` class set at boot (§4.1) | Consumers are component-level (`.Platform-windows .EmojiPicker-preview`, `.Platform-windows .MessagePane-snippet`); no shell rule |
| `.Provider-google` / `.Provider-microsoft` / `.Provider-default` | `MainContainer` modifier = `Provider-${account provider \|\| "default"}` (JS:432184) | Consumer seen: `.Provider-google .ThreadStatus-starred::before, .Provider-default .ThreadStatus-starred::before` (116419) |
| `.ComposePaneView-compose-form-container` | see §3.13 | |
| `.Footer-row-subsection`, `.Footer-*-clickable`, `.FooterTeamButton*` | see §3.11 / §3.9 | |

---

## 4. Behavior & interactions

### 4.1 Boot-time root classes (JS:200540–200562, 436996, 333950)

1. Parse UA: `Superhuman(Development|Staging|Preprod)?/<ver>` → `isNative`, `nativeVersion`; `/electron/i` → `isElectronNative`.
2. `isElectronNativeWithoutBackdrop = semver.gte(nativeVersion, "6.0.1")` (null in browser). Native ≥ 6.0.1 no longer paints the Inbox-Zero backdrop in the shell; the web page paints it and offsets itself under the tab bar.
3. `html.classList.add(isElectronNative ? "isDesktop" : "isBrowser")`; add `isElectronNativeWithoutBackdrop` when true; add `Platform-mac` or `Platform-windows` (`c6.A.isMacintosh()`).
4. `setZoomFactorEffects(zoom)`: `Superhuman.nativeTabBarHeight = Math.round(41 / zoom)`; `html.style.setProperty("--native-tabbar-height", N + "px")`. Re-run on `NativeApi.onZoomFactorChange`. In browser: zoom = 1 → 41px (harmless, class absent).
5. `setThemeOnBody(localStorage.defaultAccount)` before React mounts; body starts as `Theme-snow Theme-light`, `data-origin-theme="superhuman"`, `data-origin-mode="light"`.

### 4.2 Theme application (`updateTheme`, JS:431276–431290)

Input `userSettings.theme ∈ {light, dark, snow, carbon, auto, origin-auto}`. `auto` → `carbon|snow` via `prefers-color-scheme: dark`; `origin-auto` → `dark|light`. Then: remove all `Theme-*` classes except target; `data-origin-theme="superhuman"`; add `Theme-<theme>`; if `dark` also add `Theme-carbon`, if `light` also add `Theme-snow`; `data-origin-mode = light` for light/snow, `dark` for dark/carbon; `tree.computedTheme = theme`. (With `ORIGIN_SNOW` flag: `snow` → `Theme-legacy-origin Theme-light`, `carbon` → `Theme-dark Theme-legacy-origin`.) **Clone: support `light`, `dark`, `auto`(→light/dark) only; always emit both class pairs (`Theme-light Theme-snow` / `Theme-dark Theme-carbon`).** Message iframes get the same classes on their `documentElement` (JS:232063).

### 4.3 State → class mapping

| State (Baobab tree path) | Where applied | Class / effect |
|---|---|---|
| `contentPane.threadPaneViewVisible` | `.ThreadListView.isVisible` = `!v`; `.ThreadPaneView.isVisible` = `v`; `ActionPane` renders back button only when `v` | Both panes always mounted; thread pane is `position:absolute` over the list; list rows get `content-visibility:hidden` |
| `leftPane.visible` | `.LeftPane-open`; `.MainContainer.Left-Pane-visible` (`visible || (labelSwitcherVisible && pinnedFolderNav)`) | Opens Ask-AI/sidebar; collapses `.ActionPane-floating` to 0; `.ThreadPane-container` max-width 100%; MessageBar/Notification left paddings shrink to 44px |
| `leftPane.activePanel` ∈ `askAI | labelSwitcher` | `.LeftPane-on-top` when `askAI` and pinned nav | |
| `leftPane.skipPanelEntranceAnimation` ∈ `null | "askAI" | "labelSwitcher"` | `.LeftPane-skip-panel-entrance-animation` / `.LeftPane-animate-panel-exit` | Cleared on next frame / on `animationend` of `left-pane-panel-exit` |
| flag `PINNED_FOLDER_NAV` | `.LeftPane-pinned-folder`; `.MainContainer.hasPinnedFolder`; LabelSwitcher rendered inside LeftPane | `.LeftPane-stacked-panels` when pinned && visible && labelSwitcherVisible |
| `contentPane.labelSwitcherVisible` | legacy: `LabelSwitcherController` overlay in `.Main`; pinned: part of LeftPane | |
| `hasPoppedOutDraft` (derived `!!poppedOutDraft.draftId`) | `html.hasPoppedOutDraft` (`_updatePopoutModeLayout`, JS:432014) | rem scale shrinks (§3.2); ContentPane/ThreadPane widen; ActionPane collapses; `.ComposePaneView` visible |
| `atInboxZero` | `.MainContainer.isInboxZero`; `.LeftPane-InboxZero`; `.Overlay-native-inbox-zero` | RightPane hidden, `.Footer` shown, panes transparent over photo, rail/pane get blur(35px) glass |
| `settingsVisible` | `.MainContainer.isSettingsVisible`; `.Footer-settings-icon.icon-on`; `.Footer-settings-menu` not `.hidden` | At IZ: backdrop gets blur(8px) + 50% black |
| `isStatusBarActive(...)` | `.MainContainer.isStatusBarVisible`; `NotificationsStack.isLayeredWithStatusBar`; `Footer bottom:32px` | `.Main` height −32px |
| `aiDisclaimerBannerVisible && bootstrapped` | `body.isAiDisclaimerBannerVisible` (JS:431306) | `.Main` −32px (−64 with status bar); ComposePaneView top 32px |
| `account.isDemoAccount` | `.isTutorialActive` → `.Main` −170px | |
| tutorial stage `isBackgroundBlurred` / `contentTypeOverride === "COMMAND"` | `.isBlurred` (blur 7px, no pointer events) | |
| tutorial stage `isBackgroundExtraBlurred` | `.isBackgroundExtraBlurred` (blur 10px) | |
| `localStorage.tutorialRecentlyCompleted === "true"` | `.isTutorialRecentlyCompleted` | splash image, children hidden |
| `seeYourWeek.activeDate && isBootstrapDone` | `.isSeeYourWeekVisible` → `.Main overflow-x:hidden`; scrolls `.Main` to 0,0 when calendar opens | |
| `previewAttachments` | `.has-attachment-preview` | `.MainContainer.has-attachment-preview .AIAgent, … .Footer, … .StatusBar, … .ComposePaneView, … .Headway {display:none !important}` (CSS:142410) — chrome hidden while the attachment preview is open |
| `hideUIChrome` | `.Footer.hidden`, `.NotificationsStack.hideUIChrome` | |
| `analyzingAIVoice` | `.Footer.Analyzing-ai` (keeps pointer events) | |
| provider (`account` provider id) | `.MainContainer.Provider-<google\|microsoft\|default>` (`Provider-${provider\|\|"default"}`, JS:432184) | hook for provider-specific CSS |
| `leftPaneVisible`, `hideUIChrome`, `notificationsUseInboxZeroStyle`, `isStatusBarVisible`, `showSelectAllHint` | `.NotificationsStack.Left-Pane-visible / .hideUIChrome / .atInboxZero / .isLayeredWithStatusBar / .selectAllHintShown` (JS:432450) | bottom offsets §3.14 |
| `viewState.focusRegion()` | `body.Focus-<REGION>`; the focused `FocusRegion` container gets `.Focus-current` | §4.5 |
| developer | `body.griddy` (baseline grid, `ctralt+G`), `body.focusy` (red outline on focus), `body.hide-tooltip` | optional |

### 4.4 Left rail interactions (JS:388181–388260)

| Element | Click | Tooltip (right placement, `HoverTrigger` attachment `middle left`→`middle right`, offset `0 -4`) |
|---|---|---|
| `.LeftRail-AIButton-Wrapper` | `handleSidebarOpen/Close` → `ToggleLeftPaneAction`; `.LeftRail-AIButton-active` while `leftPane.visible && activePanel==="askAI"` (approx.) | "Ask AI" + key `?` (in compose: `⌘ shift ?`); "New Conversation" + `⌘ shift J` |
| `button.mail-icon` | if on calendar: `HideSeeYourWeek({navigateBack:true, type:"left_rail"})` then hint `LEFT_RAIL_MAIL`; if label switcher visible (legacy nav): `ToggleLabelSwitcherAction({source:"left_rail"})` | "Mail" + key `1` |
| `button.calendar-icon` | if not on calendar: `ShowSeeYourWeek({focusedDay: new Date, source:"left_rail"})` then hint `LEFT_RAIL_CALENDAR` | "Calendar" + key `2` |
| `.LeftRail-clickable-back-area` | `NavigateBackAction({backStack:true})` | none (hover highlights ActionPane back button via `:has()`) — rendered only when `canMoveBackStack || threadPaneViewVisible || activeLabelId !== homeLabel.id` |
| highlight pill | `.on-calendar` when `seeYourWeek.activeDate` set → `translateY(29px)` (75ms) | |

Hint tooltips after a click: `"Next time, hit [1] to go to Mail instantly!"`, `"Next time, hit [2] to go to Calendar instantly!"`.

**Shortcuts touching the shell** (confirmed in source unless noted):

| Key(s) | Region(s) | Action |
|---|---|---|
| `2` | THREAD_LIST, THREAD_MESSAGES*, ACTION_PANE, THREAD_LIST_HEADER, AUTO_RESPONSES, AI_HOMEPAGE | `ShowSeeYourWeek({focusedDay: today, source:"shortcut"})` (JS:432006) |
| `1` | SEE_YOUR_WEEK (calendar page) | `HideSeeYourWeek({navigateBack:true, context: "share_availability" \| "see_your_week", type:"shortcut"})` — bound in `useSeeYourWeekController` together with `0` and `mod+shift+0` (mac) / `alt+0` (win) as one key array (JS:293413–293420). The command palette exposes the same action as **"Close Calendar"** with key `1` (JS:347050). In mail regions `1` is not bound (already on Mail). |
| `ctralt+1` … `ctralt+9` (ChromeOS: `ctrl+1..9`) | GLOBAL (not demo account) | `SwitchAccountsAction({accountIndex: n-1})` when `n ≤ accountList().length` (JS:431500) |
| `ctrl+0` (mac) / `alt+shift+0` (win) | GLOBAL | `SwitchAccountsAction({newAccount:true})` — add account (JS:431508) |
| `0` / `mod+shift+0` (mac) / `alt+0` (win) | same / global | `_cycleRightPane` (cycle calendar day view in RightPane) |
| `-`, `=`/`plus`; `mod+shift+-`/`mod+shift+=` | same | `_showCalendar(-1\|1)` |
| `b`, `shift+b`, `t` (flag) | same | create event / today |
| `?`, `mod+shift+?`, `mod+?`, `mod+shift+/` | SIDEBAR_AI_AGENT (when input empty or on history page) | `handleSidebarClose` (closes Ask AI). Outside the sidebar the same keys open shortcuts help / Ask AI depending on `canUseAIAgent` (JS:389685) |
| `mod+shift+j` | sidebar + list + thread + compose regions | command `NEW_AI_CONVERSATION` → `handleSidebarOpen({openNewConversation:true})` |
| `esc` | SIDEBAR_AI_AGENT | close sidebar if focused |
| `esc` | thread pane (public: "Back") | `NavigateBackAction` **(binding lives in thread-pane spec; tooltip "Back · esc" confirmed here)** |
| `mod+k`, `mod+shift+k` | global | Command palette (CommandController, JS:353212) |
| `ctralt+g` | dev, only with flag `DEV_COMMANDS` | command `DEVELOPER_TOGGLE_BASELINE` ("Developer: Baseline Grid") → `BaselineVisualizer.toggle()` (adds `body.griddy`, persists `localStorage.developerBaselineGrid="true"`); shows notification `Baseline visualizer activated! You can turn it off with CTRL+G.` and hint `TOGGLE_BASELINE_GRID` (JS:431832; also bound in the calendar page, JS:311498) |
| `ctralt+t` / `ctrl+shift+t` | dev, flag `DEV_COMMANDS` | "Developer: Toggle Theme (Carbon/Snow)" → `ToggleThemeAction` (cycles `snow → carbon → dark → light` with ORIGIN_COLORS, else `snow ↔ carbon`) / `DEVELOPER_TOGGLE_THEME_SAME_TONE` → `ToggleSameToneThemeAction`; notification `Switched to theme: {Name}` (JS:431230–431270, 431848–431870) |

### 4.5 Focus-region system (JS:212279–212330, enum JS:127233)

* `viewState.focusRegion()` is a single string; `body` carries exactly one `Focus-<REGION>` class (e.g. `Focus-THREAD_LIST`, `Focus-ACTION_PANE`, `Focus-SEARCH_BAR`, `Focus-LABEL_SWITCHER`, `Focus-THREAD_MESSAGES`, `Focus-COMPOSE_FORM`, `Focus-POP_OUT_COMPOSE_FORM`, `Focus-SIDEBAR_AI_AGENT`, `Focus-DIALOG`, `Focus-COMMAND`, `Focus-ALERT`, …). Full enum: THREAD_LIST, THREAD_LIST_HEADER, AI_HOMEPAGE, SEARCH_BAR, THREAD_MESSAGES, THREAD_MESSAGES_HEADER, THREAD_MESSAGES_NEW_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, ACTION_PANE, READ_ONLY_SNIPPET, COMMENT_INPUT, COMPOSE_FORM, POP_OUT_COMPOSE_FORM, RECIPIENT_LIST*, TEXT_FORMATTER_LINK_INPUT*, TEXT_FORMATTER_COLOR*, TEXT_FORMATTER_AI_PROMPT*, IMAGE_RESIZER*, COMMAND, DIALOG, ALERT, LABEL_SWITCHER, ATTACHMENT_PREVIEW, SHORTCUTS_HELP, HEADWAY, THREAD_SOURCE_VIEWER, CALENDAR_COLOR_PICKER, FTUE_DISCOVERY_QUESTIONS, ANNOUNCEMENT_MODAL, AMPLITUDE, BULK_REFER*, ACCOUNT_SETUP*, TEAM_HUB, MANAGE_TEAM*, SIDEBAR_AI_AGENT, AUTO_RESPONSES, BLOCK_SETTINGS … (`*` = prefixed regex regions).
* `FocusRegion` component renders `div.FocusRegion.<props.className>` (JS:212375); `setFocus()` adds `.Focus-current` to its container and moves DOM focus (unless body already has `Focus-<region>` and focus is inside); `unsetFocus()` removes it. Unmounting the current region falls back to `setFocusToPrimaryRegion()`.
* CSS consumers: highlight bars slide/hide based on `.Focus-<X> .…Highlight::before` (e.g. `.Focus-SEARCH_BAR/.Focus-LABEL_SWITCHER/.Focus-ACTION_PANE/.Focus-THREAD_LIST .MessagePaneHighlight::before {transform: translateX(-20px); transition-delay: 0ms, 32ms}`; `.Focus-THREAD_MESSAGES/.Focus-COMPOSE_FORM .ThreadListHighlight-bar::before {transform: translateX(15px) scaleY(0.8)}`; `.Focus-ACTION_PANE .ActionPane-back-button` ring §3.8).
* `MainContainer._onClick` re-derives focus on click: when focus is in compose without a selection, or region is ACTION_PANE, it resets to `SEARCH_BAR` (if searching in list view) or `defaultFocusRegion()`.
* `RegionalShortcuts(viewState).inRegion(...regions).shortcut(keys, handler)` is the mousetrap-style binder; keys use `mod+`, `shift+`, `alt+`, `ctralt+`, sequences like `"g i"`. `ctralt` is rewritten at registration time to `Platform.getCtraltKey()` (JS:230270) and displayed as `control` on macOS / `alt` elsewhere (`getCtraltKeyString`, JS:138893); `mod` is mousetrap's ⌘/Ctrl; `plus` is mousetrap's alias for `+` (used as `["=", "plus"]`).

### 4.6 ActionPane behaviour (JS:363929–364040)

* Region `ACTION_PANE` shortcuts: `enter` → back; `right`, `tab` → `_onMoveRight` (if previous region was THREAD_MESSAGES_HEADER re-focus it, else `FocusThreadPaneView(threadId, {noScroll:true})`); `up`/`ctralt+k`/`ctralt+p` → `SelectNextThreadAction(-1)`; `down`/`ctralt+j`/`ctralt+n` → `SelectNextThreadAction(1)`; `left` → preventDefault only. In ACTION_PANE ∪ THREAD_MESSAGES_HEADER ∪ THREAD_MESSAGES ∪ THREAD_MESSAGE_CALENDAR_INVITE ∪ AUTO_RESPONSES ∪ READ_ONLY_SNIPPET: `k` → up, `j` → down. Up/down are suppressed while semantic search is open; clicks also fire hint tooltips `PREVIOUS_THREAD` / `NEXT_THREAD`.
* `_onBack(e)`: logs `ui.action_pane` with `ui_selection` = `back-inner` | `back-button` | `back-button-edge` (from `data-back-source`), runs `NavigateBackAction({backStack:true})`, hides hint tooltip, stops propagation.
* `gapToMessageWidth` = `.ThreadPane-table.getBoundingClientRect().left − .ActionPane-floating.right`; applied as inline `width: calc(100% + Gpx - 20px)` on the clickable; measured on mount, on `ResizeObserver` of `.ContentPane` and the root, and when `hasPoppedOutDraft`/`threadPaneViewVisible` change; retries every 250ms up to 8 times until stable.
* Back button tooltip: `HoverTrigger` attachment `top middle` → `bottom middle`, offset `-10 0`, `showOnFocus`, `hideOnClick`; content `key_code("Back")` + `key("esc")`.

### 4.7 LeftPane transitions (JS:419530–419560, 269925–269945)

* `ToggleLeftPaneAction`: flips `leftPane.visible`; logs `ui.ask_ai {ui_action: open|close, ui_surface:"left_sidebar", ui_entry_point:"left_rail", session_status: started|resumed|paused}`; legacy nav: closes label switcher first; pinned nav: when closing while label switcher visible and panel was askAI → `skipPanelEntranceAnimation="labelSwitcher"` (plays `left-pane-panel-exit`), sets `activePanel`, focuses `LABEL_SWITCHER`; otherwise `FocusMainApp`.
* `LeftPane` listens to `transitionrun/transitionend/transitioncancel` for `min-width` on its root and calls `threadList._setLeftPaneTransitioning(true/false)` so the list can defer expensive layout during the 200ms slide; cancel is reconciled on next `requestAnimationFrame`.
* `skipPanelEntranceAnimation === "askAI"` is cleared on the next frame after open; `"labelSwitcher"` is cleared on `animationend` (`left-pane-panel-exit`) of `.LeftPane-content`.

### 4.8 Popped-out draft geometry (JS:353385–353420)

`ComposePaneView.renderGhostLayer()` renders an invisible duplicate `div.Main.layout-Main > .LeftRail + .LeftPane[.LeftPane-open] > .LeftPane-content + .ContentPane.layout-ContentPane > .ThreadPaneView.isVisible > .ActionPane-floating + .ThreadPane-container.layout-ThreadPane + .RightPane.layout-RightPane`, measures it, and writes CSS vars on `documentElement` via `_setCSSVar(name, value)` (only when changed): `--translateOnStillOverRightPane`, `--threadMessagesWidth`, `--threadMessagesOuterGutter`, `--popoutComposeLeft`. `MainContainer._onMouseDownCapture` shows hints `POP_FOCUS_IN` / `POP_FOCUS_OUT` when clicking between the popout and the ContentPane.

### 4.9 Scrollbars

* `.Main` is the **only** visible custom scrollbar in the shell (horizontal, appears when the sum of min-widths > viewport, e.g. < ~1000px with left pane open). Thumb opacity animates via `--scroll-opacity` (§3.4). `showScrollBar` toggling pattern (used by the message viewer, JS:317606): on mousemove over a container with `scrollWidth > clientWidth`, add `.showScrollBar`, and unless the pointer is near the scrollbar, remove it after `SCROLLBAR_MOUSEMOVE` ms; a global mousemove elsewhere removes it immediately.
* `.ThreadList`: `overflow-y: overlay` with `::-webkit-scrollbar {display:none}` (invisible native scroll). `.ThreadPane-messages`: `overflow:auto` native. Settings menu and most sidebars use **SimpleBar** (`.simplebar-content-wrapper {scrollbar-width:none}`) for custom thin scrollbars.

### 4.10 Status bars (JS:332498–332560)

`getActiveBarType()` priority (first match wins; demo account → none): `launchDarklyCustomBannerMessage` → `LaunchDarklyCustomBanner`; `isOnOutdatedCanaryExtension` → `ExtensionCanaryBar`; `!network.online` → `OfflineBar`; CMEK key revoked (not dismissed) → `CmekRevokedBar`; out of office → `OutOfOfficeBar`; expired trial w/o card → `FreeTrialNoCcBar`; delinquent, or `lockOutReason === "never-joined-team"` within 15 days → `DelinquencyBar`; `quickTipsVisible` → `QuickTipsBar`. Any non-null → `isStatusBarVisible` (32px). Dismissal: `tree.dismissedBars[type] = true`.

`FooterSyncStatus._getFooterContent()` (JS:296321): while persisting: online → `"Sending: {i} of {n}"` / `"Uploading: {i} of {n}"`; offline → `"{n} email(s) to send"` / `"{n} change(s) to upload"`; active bulk action → `bulkAction.getStatusText(count)` (count ticks +1 every 1.5–2.5s, max +40); syncing (first sync or > `SHOW_SYNC_DELAY` ms) → `"Updating…"` (Microsoft) or `"Updating: {changeAt+1} of {total}"` (`.message-section-block` spans when total > 9999); first sync online → `"Connecting…"`; otherwise empty → wordmark `FooterSyncStatus-superhuman` (text "superhuman", letter-spaced). Swaps with 200ms `Footer-transition`.

### 4.11 Footer actions bar (JS:300403–300500)

Rendered twice: inside `RightPane > .Footer-content` (`isFooter:false`) and inside the Inbox-Zero `.Footer` (`isFooter:true`). Children, left → right: `FooterTeamButton` (if `shouldShowTeamButton`) else `FooterSyncStatus(isTeamButtonVisible:false)`; divider (IZ footer only); `.Footer-actions`: invite (`Footer-invite`, hidden for bundle customers), contact us (`Footer-contact-us`), download mobile (`Footer-download-mobile`, Electron/desktop-eligible), calendar (`Footer-calendar`, hidden in calendar sidebar; click `_onCycleCalendars`), settings (`Footer-settings` + `.Footer-settings-badge` when `NewSettingNotification.isNewSettingAvailable()`; click `_onToggleSettings`). `.disabled` when `calendarMode !== "DEFAULT"`. Tooltips attach `bottom middle` → `top middle`, offset `6 0`, `hideOnClick`. Calendar tooltip rows: "Open Day" `<calendarModifiers> 0`, "Open Week" `<shortcut>`, "Create Event" `B` (or `⌘K → Create Event`).

### 4.12 Overlay & native backdrop bridging

* `Overlay` (JS:228739) portals to `Layer target="modal"`, wraps in `CSSTransition classNames="Overlay-transition"` (250ms, `appear`, `unmountOnExit`), renders `span.Overlay > div.Overlay-backdrop[.Overlay-darker][.Overlay-native-inbox-zero] + child`. A static registry `Overlay.overlays` tracks all mounted overlays; `_sendOverlayStateToApp()` calls `NativeApi.setOverlayState({show, darker})` **only when not `isElectronNativeWithoutBackdrop`** (legacy shells dimmed their own backdrop).
* `Backdrop._sendBackdropStateToApp(state, {delay})` → `NativeApi.setBackdropState(state)` → preload `ipcRenderer.send("SH_UPDATE_BACKDROP_STATE", state)` → main `tab.backdropState = state; _updateUi()` → debounced `SH_STATE {tabs:[{id,isActive,title,isLoginScreen,isDemoAccount,backdropState,emailAddress,accountColor}], findInPage, isFullScreen, isMaximized, isAltPressed, osAccentColor, isFocused}` to both the tab-bar view and the drag-region window; the tab bar re-themes itself (`snow|carbon|light|dark|zero|originZero`). State shape seen: `{isImageVisible, isSettingsVisible, theme, backdropUrl?, objectPosition?}`; the login screen sends `{isImageVisible: isElectronNativeWithoutBackdrop, isSettingsVisible:false, theme: Carbon|Snow}` or `NativeApi.setIsLoginScreen(true)`. Delayed sends (100ms after image load) are skipped when WithoutBackdrop.
* Height helpers subtract the tab bar: `AttachmentPreview._viewportHeight = innerHeight − nativeTabBarHeight` when WithoutBackdrop; scroll-into-view math adds `DEFAULT_NATIVE_TAB_BAR_HEIGHT` when `isNative` (JS:358075).

### 4.13 Electron window behaviour (main.js)

* `BrowserWindow` created hidden, shown on `ready-to-show` unless `hidden`; restores `{x,y,width,height,maximized,minimized,fullscreen,tabs[]}`; max 20 tabs; `MAX_ZOOM_LEVEL = 3`.
* Tab bar BrowserView is re-fronted (`setTopBrowserView`) and re-measured (`_setTabBarDimensions`: `{0,0,winW,41}`; on Windows when maximized use `contentBounds.width`) on every tab switch, maximize, fullscreen change. Tab view: `{0,0,winW,winH}` with autoresize.
* `window.setBackgroundColor(themeColor)` on tab switch prevents white flashes; the web `html` is transparent and relies on `body`/`.Backdrop .shadows` for the opaque colour.
* Comment in source: "Using a hidden titleBarStyle and hiding the buttons allows … Magnet work while keeping our custom buttons"; two copies of the tab bar exist (one BrowserView above the app for tabs, one in the window's own page for `-webkit-app-region: drag`).
* **Application menu accelerators** (main.js:3940–4210): File → *New Tab* `CmdOrCtrl+T`, *New Window* `CmdOrCtrl+N`, *Close Window* `Shift+CmdOrCtrl+W`, *Close Tab* `CmdOrCtrl+W`, *Print* `CmdOrCtrl+P`; Edit → Cut/Copy/Paste `CmdOrCtrl+X/C/V`, *Paste and Match Style* `Shift+CmdOrCtrl+V`, *Enable Autocorrect* (checkbox); View → *Reload* `CmdOrCtrl+R`, *Toggle Full Screen* `Ctrl+Command+F` (mac) / `F11`, *Toggle Foreground/Background/Tabs/Window Developer Tools* (`Alt+Command+I` / `Ctrl+Shift+I`), *Next Tab* `CmdOrCtrl+Shift+]`, *Previous Tab* `CmdOrCtrl+Shift+[`; Help; *Quit Superhuman* `Ctrl+Q` (non-mac).

---

## 5. Data & API touched

No `/~backend/v3` endpoints are called by the shell itself. Relevant inputs:

| Source | Key | Used for |
|---|---|---|
| `<script type="x-superhuman/config">` | `{cached, version, pageJs, pageCss, background, sqliteWorkerUrl}` | boot; `Superhuman.cached` |
| `localStorage` | `defaultAccount` (theme pre-React), `tutorialRecentlyCompleted`, `developerBaselineGrid`, `dismissedCustomBannerMessage`, `2023-10-05-iz-hit` | §4.1, §4.3 |
| Baobab tree | `contentPane.threadPaneViewVisible`, `contentPane.labelSwitcherVisible`, `leftPane.{visible,activePanel,skipPanelEntranceAnimation,mailNavigation}`, `hasPoppedOutDraft`/`poppedOutDraft.draftId`, `atInboxZero`, `settingsVisible`, `quickTipsVisible`, `dismissedBars`, `notification.network.online`, `userSettings.{theme,billing,teams}`, `computedTheme`, `seeYourWeek.activeDate`, `isBootstrapDone`, `splashScreenVisible`, `hideUIChrome`, `aiDisclaimerBannerVisible`, `launchDarklyCustomBannerMessage`, `canMoveBackStack`, `threadListView.label.id`, `sidebarAIAgent.*`, `speedometerVisible`, `previewAttachments`, `achievementNotifications`, `calendarMode` | §4.3 |
| `account` | `labels.homeLabel()`, `canActivateAIAgent()`, `canUseAIAgent()`, `isDemoAccount`, `isBundleCustomer()`, `isCmekKeyRevoked()`, `isOutOfOffice()`, `settings.get("statistics").inboxZeroStreakWeekCurrent`, `settings.get("reduceMotion")`, `settings.get("enableBacktickAsEscape")` | rail, footer, backdrop |
| Feature flags | `PINNED_FOLDER_NAV`, `AI_DISCLAIMER_BANNER`, `ORIGIN_SNOW`, `AI_HOMEPAGE`, `NEW_AI_ONBOARDING`, `CREATE_EVENT_BUTTON`, `CUSTOM_BANNER_MESSAGE`, `AUTOCOMPLETE_DEBUGGING` | layout variants |
| `NativeApi` (preload) | `getZoomFactor()`, `onZoomFactorChange(cb)`, `setBackdropState(s)`, `setOverlayState({show,darker})`, `setIsLoginScreen(b)`, `setTabTitle(t)`, `setWebCodeVersion`, `setIPCHandlerPhase`, `fileDownloadsPreloadApi`, `chrome.triggerSHConnect` | §4.1, §4.12 |
| IPC | `SH_UPDATE_BACKDROP_STATE`, `SH_STATE`, `SET_TAB_TITLE`, `SWITCH_TAB`, `SH_SET_CRASH_REPORTER_EMAIL_IN_WINDOWS` | tab bar sync |
| Telemetry (`profiler.measure`) | `ui.action_pane`, `ui.ask_ai`, `ui.activity_feed_hover`, `ui.shortcut_action_debug`, `ui.show_achievements` | optional |
| Assets | `…/~backend/build/backdrop.<hash>.jpg` (fallback), `tutorial-splash.<hash>.jpg`, `favicon-origin.<hash>.png` | |

---

## 6. Strings (exact)

| Context | String |
|---|---|
| Document/tab title | `Superhuman` (clone: `Ultrahuman`) |
| Left rail tooltips | `Ask AI`, `New Conversation`, `Mail`, `Calendar` |
| Left rail icon a11y labels | `Ask AI`, `Mail`, `Calendar` |
| Hint tooltips | `Next time, hit ` `1` ` to go to Mail instantly!` · `Next time, hit ` `2` ` to go to Calendar instantly!` · `Next time, hit ` `<ctrl/alt>` `G` ` to toggle baseline grid instantly!` |
| Back button tooltip | `Back` + key `esc`; icon a11y `Back` |
| Footer icons a11y | `Refer a friend`, `Contact Us`, `Calendar`, `Settings`; mobile icon label comes from props |
| Footer calendar tooltip | `Open Day`, `Open Week`, `Create Event` (+ keys `0`, `B`, `K` → `Create Event`) |
| Settings menu | title `Settings`; `Sign Out`; toggles e.g. `Show Sender Full Names`, `Increase Unread Contrast` (others in settings spec) |
| Settings tooltips | `See when you and your teammates are writing a reply or have one scheduled.` · `Find the right plan for your team. Unlock advanced security, custom pricing, VIP support, and more.` |
| Sync status | `Connecting…` · `Updating…` · `Updating:` `{n} of {total}` · `Sending: {i} of {n}` · `Uploading: {i} of {n}` · `{n} email to send` / `{n} emails to send` · `{n} change to upload` / `{n} changes to upload` · wordmark `superhuman` |
| Backdrop img alt | `Inbox Zero` |
| Inbox Zero spotlight tooltip | `Learn more about this Inbox Zero photo!`; command title `Inbox Zero Photo Spotlight` |
| Command | `New Ask AI Conversation` (`mod+shift+j`) |
| Download notifications (Electron) | `Download failed: could not save file`, `Download failed: invalid save location`, `Failed downloading {fileName}`; actions `Settings`, `Show` |
| Native taskbar badge (Windows) | `New Notifications` |
| Dev commands | `Developer: Baseline Grid` · `Baseline visualizer activated! You can turn it off with CTRL+G.` · `Developer: Toggle Theme (Carbon/Snow)` · `Switched to theme: {Name}` |
| Calendar close command | `Close Calendar` (key `1`) |
| Public shared-thread action pane | a11y label `Superhuman Mail` (logo link to `https://superhuman.com/products/mail`) |
| Electron menu | `New Tab`, `New Window`, `Close Window`, `Close Tab`, `Print`, `Paste and Match Style`, `Enable Autocorrect`, `Reload`, `Toggle Full Screen`, `Toggle Foreground Developer Tools`, `Toggle Background Developer Tools`, `Toggle Tabs Developer Tools`, `Toggle Window Developer Tools`, `Next Tab`, `Previous Tab`, `Quit Superhuman` |

---

## 7. Implementation notes for the clone

1. **Root sizing.** Put the rem media queries and the `html/body/#root` rules in a critical inline `<style>` exactly as §3.1–3.3 (they must apply before the main CSS loads to avoid layout shift). Set `--native-tabbar-height` from the preload-provided zoom factor; default `41px`.
2. **Electron parity.** Use `titleBarStyle:"hidden"`, `backgroundColor:"#00000000"`, `minWidth:780`, `minHeight:300`. Implement tabs as `WebContentsView`/`BrowserView`s covering the full window, with a 41px tab-bar view on top; add `html.isElectronNativeWithoutBackdrop` and `html.isDesktop` from the renderer when running under Electron (detect via injected UA token `Ultrahuman/<ver>` or a preload global). In the browser add `html.isBrowser`.
3. **Layout skeleton.** `MainContainer{height:100%}` → `Main{display:flex;flex-flow:row;height:100%;overflow-x:auto;overflow-y:hidden}` → children in order: `LeftRail` (40px fixed) · `LeftPane` (0 → clamp width, animates `min-width` & `border-right-width` 200ms) · `ContentPane.layout-ContentPane` (`flex:1 1 auto; width:calc(640px+8rem); min-width:520px; position:relative; overflow:clip`) · `RightPane.layout-RightPane` (`flex:0 1 clamp(...)`, 260–423px). Inside `ContentPane`, `ThreadListView` is in-flow and `ThreadPaneView` is `position:absolute; inset:0 auto auto 0; width:100%; height:100%` toggled with `.isVisible` (display none/flex). Keep both mounted.
4. **Gutter math.** `ActionPane-floating` is a flex sibling of `ThreadPane-container.layout-ThreadPane` inside `ThreadPaneView` (`display:flex; justify-content:center`): gutter `flex:5.25 0 0; max-width:clamp(300px,416px,…)`, thread `flex:1 1 calc(640px + 8rem)`. Collapsing the gutter (`.Left-Pane-visible`, `.hasPoppedOutDraft`) is `flex-grow:0; max-width:0` with 200ms transitions, and the back button slides to `left:8px`. Use `@container thread-pane-view` queries (1320px / 864px) for the compact icon swap and gradient suppression.
5. **Theme classes.** Emit `body.Theme-light.Theme-snow` or `body.Theme-dark.Theme-carbon` plus `data-origin-mode`; all colours come from `--origin-*` tokens (design-token spec). The legacy hex values in this doc are fallbacks only.
6. **Backdrop/window background.** The opaque app background is `.Backdrop .shadows` (`position:fixed; 100vw×100vh; background: var(--origin-color-background-base-default)`), with the Inbox-Zero photo/video underneath and scrims on top. `html` stays transparent; `body` background = base-default. Implement `isInboxZero` glass effects with `backdrop-filter: blur(35px)` on `LeftRail`/`LeftPane` and `blur(8px)` scrim when settings open.
7. **Status rows.** Reserve 32px per bar (`MessageBar`, AI disclaimer) by reducing `.Main` height (not by padding) so absolute children (`ThreadPaneView`, `Footer`, `ComposePaneView`) stay aligned; `NotificationsStack` bottom offsets: 32 → 64 (bar) / 68 (IZ) / 72 (select-all hint).
8. **Focus regions.** Implement a `FocusRegion` wrapper that (a) registers with a focus manager, (b) sets `body.Focus-<REGION>` and `.Focus-current` on its root, (c) binds region-scoped mousetrap shortcuts. Shell regions needed here: `ACTION_PANE`, `SIDEBAR_AI_AGENT`, `LABEL_SWITCHER`, plus pass-through to list/thread regions.
9. **Scrollbars.** Register `@property --scroll-opacity` and style only `.Main::-webkit-scrollbar:horizontal`; hide list scrollbar; prefer SimpleBar (or an equivalent) for sidebars/settings.
10. **Transitions.** LeftPane 200ms ease (min-width/border/transform); ActionPane 200ms (flex/max-width/left); back-button hover 150ms; Overlay 200ms opacity (250ms JS timeout); Footer text 200ms; status/notification bottom 150ms; app-switcher pill 75ms `cubic-bezier(.25,.08,.01,.96)`; rail IZ 200ms ease-out (disabled on desktop).
11. **Popout.** Render a hidden ghost `.Main` to measure, then set `--translateOnStillOverRightPane`, `--threadMessagesWidth`, `--threadMessagesOuterGutter`, `--popoutComposeLeft` on `html`; toggle `html.hasPoppedOutDraft`.
12. **Print.** `LeftRail`, `LeftPane`, `ActionPane(-floating)`, `RightPane`, `Notification`, hidden `ThreadListView`/`ThreadPaneView` all `display:none !important` in `@media print`.
13. **Dev aids (optional).** `body.griddy` 4px baseline grid overlays; `body.focusy` red outline on `.Focus-current`.

---

## 8. Open questions

1. `--origin-color-actions-offline`, `--origin-color-menu-icon-*`, `--origin-color-icon-light-*`, `--origin-neutral-40/80` resolved values — take from the design-token spec; not re-read here.
2. **Resolved.** `1` is bound in the SEE_YOUR_WEEK region by `useSeeYourWeekController` (JS:293413) together with `0`/`mod+shift+0`; see §4.4. The thread-pane `esc` → back binding remains owned by the thread-pane spec.
3. `ai_disclaimer_banner` markup/typography (only its 32px layout impact is confirmed).
4. `.isTutorialActive` 170px reservation (demo-account tutorial bar) — markup not inspected.
5. `ThreadListHeader` fixed `76px` appears only in the loading skeleton; real header height may differ by state (see thread-list spec).
6. **Resolved** for styling: `LinkPreview` and `Headway` are now in §3.17. The `+2rem` right-offset patch for Headway was not found in the shipped CSS (only `top:0; right:0`); the Headway script's own inline positioning was not inspected.
7. **Partially resolved.** `ctralt` → `control` (mac) / `alt` (other) is confirmed (JS:138893, 230270). `plus` is mousetrap's `+` alias and `mod` its ⌘/Ctrl alias **(not re-verified against the bundled mousetrap copy)**.
8. **Resolved.** `layout-ActionPane` is used by the public shared-thread view (`PublicLogoActionPane`, §3.3); a clone that implements shared threads needs it, otherwise it can be dropped.
9. Tab-bar `SH_STATE` payload fields `osAccentColor`, `isAltPressed` drive Windows accent/alt-fullscreen visuals in `electron_index.js` — not detailed here (see Electron shell spec if produced).
10. `.MessageBar-team-hub` assumes a 42px gutter in the Team Hub page; the Team Hub layout itself was not inspected.
11. `--comment-input-height` (offset for `.PublicThread .NotificationsStack`) is written by the public-thread comment input — out of scope here.
12. `.MenuButton` hover backgrounds and `.Mac-WindowControl` hover colours in §3.15 were carried over from the first pass and not re-verified in this review (the base rules were).

---

## Review log

Reviewed 2026-11-23 against `_extracted/` (web build `38dcdc18d91b0a52a609`, Electron 1045.0.0). Method: `grep -n` + `sed -n` windows on `pretty/web_style.page.css`, `pretty/web_38dcdc18d91b0a52a609.page.js`, `pretty/electron_main.js`, `pretty/electron_index.js`, `web/index.html`, and the `index/` files.

### Claims checked (62)

Confirmed as written (60): `TAB_BAR_HEIGHT = 41` (main.js:7114); `_getComputedThemeColor` carbon `#27292D` / dark `#292827` / else `#FFFFFF` (main.js:8214–8222); `minWidth:780`, `minHeight:300`, `backgroundColor:'#00000000'`, `titleBarStyle:'hidden'`, `fullscreenable:true`, `setWindowButtonVisibility(false)` (main.js:7240–7275); `MAX_TABS_PER_WINDOW = 20`, `MAX_ZOOM_LEVEL = 3`; the full rem media-query table (index.html inline style); `.layout-ThreadPane`, `.layout-ContentPane` (`520px`, `calc(640px + 8rem)`), `.layout-RightPane` clamp/`260–423px`, `.hasPoppedOutDraft .layout-ContentPane {min-width:720px}`; `html {line-height:0; overflow:hidden; user-select:none; cursor:default}` and `:where(html.isDesktop, html.isBrowser) body` (CSS:14832–14850); `isElectronNativeWithoutBackdrop = semver.gte(nativeVersion,"6.0.1")` and `Math.round(DEFAULT_NATIVE_TAB_BAR_HEIGHT(41)/zoom)` (JS:200551, 200562, 61324); UA regex `Superhuman(?:Development|Staging|Preprod)?/`; `.Main` scrollbar 11px (carbon 12px), thumb 7px/2px border, `--scroll-opacity` 0→.5 over .2s; `.Main` height −32/−64/−170px; `.LeftRail` 40px / `padding:36px 0 0 0` / `z-index:3`; app-switcher `margin:24px auto 0; width:30px; border-radius:15px; padding:4px`, `:first-child {margin-top:-9px}`, highlight 24px at 3px/3px, `.on-calendar translateY(29px)`, 75ms `cubic-bezier(.25,.08,.01,.96)`; `.LeftRail-clickable-back-area {margin-top:12px; margin-right:2px}`; AI button 28px / `padding:6px 0` / `margin-top:-8px` / active `--origin-color-border-brand-subdued` / IZ `color-mix(...)` and `--origin-purple-20`; IZ rail `color-mix(#000, transparent 70%)`, `blur(35px)`, `hsla(0,0%,100%,.085)` border, `.isDesktop .isInboxZero .LeftRail {transition:none}`; `.LeftPane` (width/min-width 0, `border-right: 0 solid`, 200ms transitions, `-open` clamp, content translateX, `-on-top z-index:4`, pinned content `z-index:6`, `left-pane-panel-exit` keyframes, `-InboxZero rgba(0,0,0,.3)` + `blur(35px)`); `.LabelSwitcher-pinned:not(.LabelSwitcher-on-top) .LabelSwitcher translateX(-2*clamp)`; `.ActionPane-floating {flex:5.25 0 0; max-width:clamp(...)}`, collapsed `flex-grow:0; max-width:0`, back button `top:25px; left:2rem` → `left:8px`, container queries 1320px / 864px / 20px; `.ActionPane-back-button` 40px/`border-radius:20px`, floating variant 32px, icon 14px, hover shadows `rgba(174,177,221,.4/.45/.4)`, `.Focus-ACTION_PANE` ring; `.Footer` (`display:none` → IZ `flex`, clamp width, `padding-left:1px`, `z-index:2`, `bottom:32px` with status bar, `.hidden`); `.Footer-settings-menu {bottom:72px; 12px/16px}`, `.Footer .Footer-settings-menu` → `--origin-color-text-light-subdued`; `.Footer-settings-title padding 36px 2rem 16px 2rem`, span 16/20; `.Footer-row {padding:4px 0}`, sign-out row, `.Footer-section`, `.Footer-label`, `.Footer-toggleOption`, `.Footer-divider {height:16px}`, `.Footer-sectionHeader-label {margin:20px 0 8px}`; `.Footer-actions-bar {padding:22px 2rem 12px}`, `.Footer-actions {margin-right:-6px}`, `.Footer-clickable {padding:6px}`, badge 6px gradient / `top/right:-1px` / outline `hsl(216,100%,99%)`; `.FooterSyncStatus` 40px, message `bottom:0` (floating 27px), 12/16, wordmark `letter-spacing:.277em`, `@container footer-content (max-width:320px)` hide; `.MessageBar {max-height:32px; padding:4px 2rem 4px 3.5rem}`, `44px` variants, legacy colours; `.NotificationsStack` z 1000 / bottom 32/68/72/64, `.Notification left calc(...)`; `.Overlay-backdrop .5`, `.Overlay-darker .9`, 200ms CSS / 250ms JS timeout; `.Backdrop .shadows` IZ gradient 176/216px, `_createGradient` 264/324 (expanded 636/696), `::after blur(8px)`, `.full-screen-alert rgba(0,0,0,.4)`; `.RightPane` (`transition: display 300ms ease-out`, `z-index:0`, border token, accent bg, `> div:not(.Footer-content) {min-height:12px}`, `settingsScrollShadow`); `.ContentPane`, `.ThreadPaneView`, `.ThreadListView {padding:0 6px}`, `.ThreadPane-container {max-width: calc(100% - 4rem)}`; `.ComposePaneView`; native tab bar `.TabBar 40px + 1px`, `.Tabs margin 75px`, `.Tabs-item` block, `.Mac-WindowControls left:12px top:14px`, 12px controls, Windows 40×40 controls, `Account-color-indicator 8×8/.45`; left-rail tooltips (`Ask AI` + `?` / `⌘ shift ?` in compose, `New Conversation` + `⌘ shift J`, `Mail` + `1`, `Calendar` + `2`) and hint strings; `getActiveBarType` priority order; `gapToMessageWidth` `calc(100% + Gpx - 20px)`, 250ms × 8 retries; `updateTheme` class logic; z-index values (Tooltip 3002, ThreadListContextMenu 3006, ThreadListHighlight-bar 2999, Dropdown 2, LabelSwitcher 2 / account-container 3 / pinned-on-top 5); shortcut `2` and calendar shortcuts in `_registerCalendarShortcuts` (JS:432006); File-menu accelerators.

Wrong (2), fixed in place:
1. §3.3 claimed `.layout-ActionPane` is "defined but not applied in current DOM". It is rendered by `PublicLogoActionPane` (`div.ActionPane.layout-ActionPane`, JS:432356) and `public_thread_loading_skeleton` (JS:432496) in the public shared-thread view, with its own `.PublicThread .ActionPane.layout-ActionPane` rules (CSS:227505). Row rewritten; open question 8 resolved.
2. §2.3 / §4.3 named the provider modifier `Provider-<gmail|…|default>`. The class is ``Provider-${provider||"default"}`` (JS:432184) and the shipped values are `Provider-google`, `Provider-microsoft`, `Provider-default` (css_classes.txt). Fixed in both places.

Imprecise (tightened, not counted as wrong): `.isDesktop .ThreadListView {transition:none}` is unconditional (was shown as an IZ sub-case); `.Tabs-Windows` sets only `margin-left/right:129px`; `.PublicThread .layout-ThreadPane` ≤768px also sets `max-width:none` and the legacy border colour is `#e6e8f0`; `.Footer .Footer-settings-menu` IZ colour `hsla(0,0%,100%,.7)`; `.Backdrop` carries `content:""`; `.shadows::after` has `transition: opacity 0s, backdrop-filter 0s`; `.Overlay-native-inbox-zero` is added only when `isElectronNative && atInboxZero`; `ctralt+G` exists only behind the `DEV_COMMANDS` flag.

### Gaps filled

* Classes from `index/css_classes.txt` in the shell prefixes that the spec did not mention, now specified with styles and role: `ComposePaneView-compose-form-container` (§3.13); `MessageBar-align-center`, `-close`, `-close-icon`, `-color-gradient`, `-description`, `-dot`, `-quick-tip`, `-team-hub`, `-title` (§3.14); `RightPane-nudge`, `RightPane-nudge-container`, `RightPane-crm-toast` (§3.17); `Footer-row-subsection` (+ `SettingsHighlightBox`), `Footer-invite-clickable`, `Footer-contact-us-clickable`, `Footer-download-mobile-clickable`, `Footer-calendar-clickable`, `Footer-settings-clickable` (§3.9/§3.11); `FooterTeamButton` and its 9 sub-classes (§3.9); `FocusRegion` (§3.17, §4.5); `LinkPreview`, `LinkPreview-text`, `HintTooltip` family, `Headway`, `Speedometer(-inner)`, `InboxZeroStreakAnimation` family, `ThreadListView-compose/-hamburger-menu/-header-gradient` (pointer to spec 02), `Theme-subheader/-Label/-footer` (flagged as non-shell), `Platform-windows`, `Provider-google/-microsoft/-default` (§3.17).
* Origin-token colours for every `MessageBar` variant and hover (`--origin-color-fill-critical-default`, `--origin-purple-80/90`, `--origin-blue-80/90`, `--origin-green-60/70`) and the quick-tips gradient (`--gradient` light/dark values).
* `.Theme-legacy-origin .layout-RightPane` `!important` overrides; `.PublicThread .NotificationsStack` offset; `.Overlay.centerContent:has(.Dialog-Share-Thread.isDemoAccount) {margin-bottom:170px}`; `.isInboxZero .Footer-settings-badge` outline; divider `span` border; legacy AI-button icon path (`#aiLeftRailGradient` vs `#aiLeftRail-gradient`); legacy 16px floating back icon; `.has-attachment-preview` chrome-hide rule.
* Shortcuts: `1` binding site (SEE_YOUR_WEEK, JS:293413) and the "Close Calendar" command; account switching `ctralt+1..9` / `ctrl+0` / `alt+shift+0` (JS:431500–431512); developer `ctralt+g`, `ctralt+t`, `ctrl+shift+t` with their notification strings; `ctralt` = control (mac) / alt (other) (JS:138893, 230270). From `index/key_combos.txt`, `mod+shift+0`, `alt+shift+0`, `ctrl+0`, `ctrl+shift+t`, `ctrl+t` are now accounted for; `alt+3` is a thread-list trash shortcut (spec 02), `cmd+k` is the command palette (already listed).
* Electron application-menu accelerators (New/Close Tab, New/Close Window, Print, Paste and Match Style, Reload, Full Screen, DevTools, Next/Previous Tab, Quit) added to §4.13; new strings added to §6.
* `NotificationsStack` prop → class mapping added to §4.3.

### Remaining open questions

See §8 (renumbered): 1 (token values), 3 (`ai_disclaimer_banner` markup), 4 (`isTutorialActive` bar), 5 (`ThreadListHeader` height), 7 (mousetrap `mod`/`plus` aliases not re-verified in the bundled copy), 9 (`SH_STATE` accent/alt fields), 10 (`MessageBar-team-hub` gutter), 11 (`--comment-input-height`), 12 (`.MenuButton` / `.Mac-WindowControl` hover colours not re-verified).
