# 14 — Electron Desktop Shell

Reverse-engineered from `Superhuman.app` v1045.0.0 (`app/package.json`, `pretty/electron_main.js`, `electron_foreground_preload.js`, `electron_background_preload.js`, `electron_window_preload.js`, `electron_index.js`, `app/dist/tabs.html`, `app/dist/browserWindow.html`). Line references below are into `_extracted/pretty/*`. Anything not seen in source is marked **(unconfirmed)**.

---

## 1. Purpose & scope

The desktop app is a thin, multi-process Electron shell around the hosted React web client. It owns everything the browser cannot: multi-account **tabs** (one `BrowserView` per tab), the custom frameless **tab bar** (a tiny React app), native **menus** and **shortcuts**, **window state persistence**, **dock/taskbar badge**, **native notifications** (incl. Windows toast XML with buttons), **deep links** (`superhuman://`, `mailto:`, `https://links.superhuman.com`), **OAuth popup/loopback plumbing**, **downloads** (location picker, progress IPC, Quick Look preview), **print / print-to-PDF**, **zoom**, **auto-update** (electron-updater), a hidden **background window** that hosts the sync worker, and the **MessagePort** bridge that lets every foreground tab talk to that background page.

Processes and documents:

| Process | Document loaded | Preload | Purpose |
|---|---|---|---|
| main | — | — | `Main` singleton (`global.main`), `Window[]`, `PortHost`, `Updater`, `Notifications`, `WindowState`, IPC |
| background (hidden `BrowserWindow`, `show:false, focusable:false, fullscreenable:false`) | `https://mail.superhuman.com/~backend/build/background_page.html` | `background_preload.js` + `--background-page` arg | sync worker ("background page"), push receiver (`@superhuman/electron-push-receiver`), notifications source |
| per-window `BrowserWindow` webContents | `superhuman-app://production/browserWindow.html` (→ `dist/index.js`) | `window_preload.js` | invisible copy of the tab bar whose `-webkit-app-region:drag` makes the top strip draggable; receives `BACKGROUND_COLOR` |
| per-window tab bar `BrowserView` (`name:'tabBar'`) | `superhuman-app://production/tabs.html` (→ `dist/index.js`) | `window_preload.js` | visible tab bar, find-in-page, window controls |
| per-tab `BrowserView` (`name:'tab'`) | `https://mail.superhuman.com/<path>` | `foreground_preload.js` | the mail client (one account per tab) |

Config constants (`electron_built.js`, duplicated in preloads): `bundleId com.superhuman.electron`, `serverOrigin/appUrl https://mail.superhuman.com`, `accountsOrigin https://accounts.superhuman.com`, `nativeOrigin superhuman-app://production`, `linksOrigin https://links.superhuman.com`, `nativeDevHandoffOrigin http://127.0.0.1:17654`, `nativeScheme superhuman:` (`<env>-superhuman:` for non-prod), `deviceId` = `native-<uuidv4>` persisted in electron-store. Node 22.22.2; Electron **45** (confirmed by two source comments: `electron_main.js:8816` "with Electron 45's preferred timer APIs" and `:10146` "todo: update to `isAsyncEncryptionAvailable` with electron 46" — that API ships in 46, so the bundled runtime is 45.x; `electron` itself is a devDependency and not in the asar). Dependencies: electron-store 8, electron-updater 7.0.0-alpha.12, @bugsnag/js, check-disk-space, systeminformation, react 18.3.1.

For the clone ("Ultrahuman"): replace origins with your own, keep the process topology, IPC names and tab-bar DOM/CSS 1:1.

---

## 2. Component / DOM tree (tab bar React app, `electron_index.js` 9080–9613)

Both `tabs.html` and `browserWindow.html` render the same `components_app`. When the URL ends in `browserWindow.html`, `window.browserWindow = true` and `<html class="browserWindow">` is set (CSS hides the bar: `.browserWindow .TabBar{opacity:0}`).

```
html(.browserWindow?)                        body[data-origin-mode=light|dark][data-origin-theme=superhuman]  (only when theme is light/dark)
└─ #root
   └─ div.App.{zero | snow | carbon | dark | light | originZero}   onDragOver/onDrop=preventDefault, onDoubleClick=maximize-toggle
      └─ div.TabBar                                                -webkit-app-region:drag, height 40px, 1px bottom border
         ├─ [macOS] div.Mac-WindowControls(.grayControls)
         │    ├─ div.Mac-WindowControl.Mac-WindowControl-close(.windowIsBlurred)            > svg 13×13 viewBox 0 0 28 28 (×)
         │    ├─ div.Mac-WindowControl.Mac-WindowControl-minimize(.disabled)(.windowIsBlurred) > svg 8×2 viewBox 0 0 15 2 (–)
         │    └─ div.Mac-WindowControl.Mac-WindowControl-toggleFullscreen(.isFullScreen|.isAltPressed)(.windowIsBlurred)
         │         > svg: fullscreen=10×10 "exit" arrows | alt=8×8 plus | default=12×12 "enter" arrows
         ├─ div.Tabs(.Tabs-Windows)                 [NOT rendered if any tab isDemoAccount, or active backdropState.isOnboardingSplashActive]
         │    ├─ div.Tabs-item.Tabs-tab.Tabs-tab-icons-{0|1|2}(.Tabs-tab-active = isActive && isFocused)(.Tabs-tab-blurred = !isFocused)   ×N  (key=tab.id; onClick→SWITCH_TAB; onAuxClick button 1 (middle) → CLOSE_TAB, bound only when >1 tab)
         │    │    ├─ div.Tabs-tab-title
         │    │    │    ├─ svg.Account-color-indicator.<color>[fill=#000] 8×8 rx=2   (omitted when isLoginScreen, calendar tab, or accountColor is empty)
         │    │    │    └─ span[title=emailAddress||title][style=font:inherit][key=tab-title-<dayOfMonth>]   (key remounts the span when the date changes so the calendar glyph redraws)
         │    │    │          calendar tab: <img.Tabs-tab-calendar-day src=dataURL aria-hidden> + " " + title.replace("📆","")
         │    │    ├─ svg.close 9×8 viewBox 0 0 9 8        (only when >1 tab)
         │    │    └─ svg.copy 10×10 viewBox 0 0 10 10     (only when !isLoginScreen)
         │    ├─ div.FindInPage.Tabs-item(.isVisible)(.hasFocus)
         │    │    ├─ input.FindInPage-input[type=text][spellcheck=false]
         │    │    ├─ div.FindInPage-count                 "current/total" or ""
         │    │    └─ svg.close.FindInPage-close
         │    └─ div.Tabs-item.Tabs-add > svg 8×8 (plus: M3.5 0h1v8h-1z / M8 3.5v1H0v-1z)
         ├─ [Windows] div.MenuButton > svg 9×9 (four 4×4 squares, fill currentColor)
         └─ [Windows] div.Windows-WindowControls
              ├─ div.Windows-WindowControl.Windows-WindowControl-minimize(.windowIsBlurred)        > svg 10×2 line
              ├─ div.Windows-WindowControl.Windows-WindowControl-toggleFullscreen(.isFullScreen)   > svg 10×10 square | 12×12 two squares
              └─ div.Windows-WindowControl.Windows-WindowControl-close(.windowIsBlurred)           > svg 11×11 ×
```

`.App` theme class derivation (from active tab `backdropState`, `L`=active tab): `V = backdropState.isImageVisible || L.isLoginScreen`; classes: `zero: V`, `snow: !V && theme==='snow'`, `carbon: !V && theme==='carbon'`, `dark: !V && theme==='dark'`, `light: !V && theme==='light'`, `originZero: V && theme in (light,dark)`. Platform detection: `navigator.platform.startsWith("Win") ? "Windows" : "Mac"`.

Tab icon count class: `Tabs-tab-icons-N` where `N = (tabs.length>1 ? 1 : 0) + (!isLoginScreen ? 1 : 0)` (drives the title fade mask).

Calendar tab detection: title starts with `"📆"`, `"🚀 📆"` or `"💎 📆"`.

---

## 3. Visual spec

### 3.1 Window geometry & BrowserWindow options (`electron_main.js` 7230–7260, 2578–2600)

| Item | Value |
|---|---|
| `new BrowserWindow` | `show:false, title:'Superhuman', x, y, width, height, fullscreen (darwin only), fullscreenable:true, minWidth:780, minHeight:300, backgroundColor:'#00000000', titleBarStyle:'hidden', webPreferences:{preload: window_preload, additionalArguments:[deviceId=…, buildArchitecture=…, hardwareArchitecture=…]}` |
| Traffic lights | `window.setWindowButtonVisibility(false)` on macOS (custom controls drawn in tab bar); no `trafficLightPosition`, no `vibrancy`/`backgroundMaterial` |
| Default first window | `width 1280, height 800, x 22, y 22` |
| New window offset | focused window `getNormalBounds()` + 22px x and y |
| Restore defaults when invalid | `x 22, y 22, width 1024, height 768` |
| Tab bar `BrowserView` | bounds `{x:0,y:0,width:windowWidth,height:41}` (`TAB_BAR_HEIGHT = 41`, "ref. app/style/constants.js"); `setAutoResize({width:true,height:false})`; webPreferences `transparent:true, plugins:true, backgroundColor:'#00000000'` |
| Tab `BrowserView` | bounds `{x:0,y:0,width:windowWidth,height:windowHeight}` (the web page draws under the bar and offsets itself by `--native-tabbar-height`); `setAutoResize({width:true,height:true})`; `plugins:true, spellcheck:true, backgroundColor:<theme color>` |
| Windows maximized fix | if `windowBounds.x < contentBounds.x && windowBounds.width > contentBounds.width` use `contentBounds` width (and height for tab) |
| Web-side constant | `DEFAULT_NATIVE_TAB_BAR_HEIGHT: 41`; web sets `--native-tabbar-height = round(41 / zoomFactor)px` on `<html>` |
| Theme background color | `carbon → #27292D`, `dark → #292827`, else (`snow`/`light`) `#FFFFFF`; `auto → nativeTheme.shouldUseDarkColors ? carbon : snow`; `origin-auto → dark : light` |
| Tab-bar-reported window bg (`updateMainWindowBackgroundColor`, `electron_index.js:9460`) | computed from the **active** tab on every `SH_STATE`: `#27292D` if theme `carbon` **or** `isImageVisible` **or** `isLoginScreen`, else `#FFF`; then **overridden to `#292827` whenever theme is `dark`** (dark wins even on the login screen / inbox-zero image). Sent as `SET_CURRENT_WINDOW_BACKGROUND_COLOR` → main → `BACKGROUND_COLOR` → browserWindow.html `<html style=background>` |
| Zoom | `MAX_ZOOM_LEVEL = 3` (levels −3…+3, Chromium 20% steps → 0.579×…1.728×) |
| Max tabs | `MAX_TABS_PER_WINDOW = 20` |

### 3.2 Tab bar base styles (sheet at `electron_index.js:1931`, exact)

| Selector | Declarations |
|---|---|
| `*` | `box-sizing:border-box; font-family:".SFNSText-Regular",BlinkMacSystemFont,"Helvetica Neue","Segoe UI",Arial,sans-serif; font-size:16px; margin:0; padding:0` |
| `html,body,#root,.App` | `height:100%; cursor:default; overflow:hidden` |
| `.TabBar` | `-webkit-app-region:drag; height:40px; position:relative; left:0; right:0; border-bottom:1px solid rgba(0,0,0,.1); transition:border-color 150ms ease` |
| `.carbon .TabBar` | `border-color:hsla(0,0%,100%,.1)` |
| `.light .TabBar, .dark .TabBar` | `border-color:var(--origin-color-border-base-subdued)` (light `#dedbd5`, dark `#474543`) |
| `.zero .TabBar` | `border-color:rgba(0,0,0,0)` |
| `.browserWindow .TabBar` | `opacity:0` |
| `.Tabs` | `display:flex; margin-left:75px; margin-right:75px; margin-top:1px; user-select:none` |
| `.Tabs.Tabs-Windows` | `margin-left:129px; margin-right:129px` |
| `.Tabs-item` | `cursor:pointer; -webkit-app-region:no-drag; position:relative; padding:0 1em; font-size:.8em; height:24px; line-height:22px; margin:7px 0 8px 8px; overflow:hidden; word-break:break-all; text-align:center; border-radius:4px; border:1px solid rgba(0,0,0,.1); color:rgba(0,0,0,.4); transition:border-color 150ms ease,color 150ms ease,opacity 50ms ease-out` |
| `.Tabs-item .Tabs-tab-title` | `font:inherit` |
| `.Tabs-item .Tabs-tab-calendar-day` | `width:16px; height:16px; vertical-align:-3px; opacity:.45` |
| `.zero .Tabs-item, .carbon .Tabs-item` | `border-color:hsla(0,0%,100%,.1); color:hsla(0,0%,100%,.4)` |
| `.light .Tabs-item, .dark .Tabs-item` | `border-color:var(--origin-color-border-base-subdued); color:color-mix(var(--origin-color-text-base-default), transparent 40%)` |
| `.originZero .Tabs-item` | `border-color:hsla(0,0%,100%,.1); color:var(--origin-neutral-20)` (`#dedbd5`) |
| `.Tabs-item:hover, .Tabs-item.Tabs-tab-active` | `color:rgba(0,0,0,.85)` |
| `.zero/.carbon … :hover, .Tabs-tab-active` | `color:hsla(0,0%,100%,.85)` |
| `.light/.dark … :hover, .Tabs-tab-active` | `color:var(--origin-color-text-base-default)` (light `#141413`, dark `#ffffff`) |
| `.originZero … :hover, .Tabs-tab-active` | `color:var(--origin-color-text-light-default)` (`#ffffff`) |
| hover/active indicator & calendar img | `opacity:.9` |
| `.Tabs-item.Tabs-tab-blurred` | `opacity:.8` |
| `.Tabs-item:last-of-type` | `margin-right:8px` |
| `.Tabs-item:hover` / `:hover>svg` | `opacity:1` |
| `.Tabs-tab` | `flex:1 1 100%` |
| `.Tabs-tab.Tabs-tab-icons-1:hover .Tabs-tab-title` | `mask-image:linear-gradient(to left, transparent 6px, #000 26px)` |
| `.Tabs-tab.Tabs-tab-icons-2:hover .Tabs-tab-title` | `mask-image:linear-gradient(to left, transparent 25px, #000 45px)` |
| `.Tabs-tab-active` | `min-width:125px` |
| `.Tabs-item>svg` (close/copy) | `position:absolute; top:3px; right:3px; display:block; border-radius:4px; width:16px; height:16px; opacity:0; padding:4px; fill:#81868d; transition:background 150ms ease,fill 150ms ease,opacity 50ms` |
| `.carbon .Tabs-item>svg` | `fill:#959ba4` |
| `.light/.dark .Tabs-item>svg` | `fill:var(--origin-color-icon-base-default)` |
| `.zero .Tabs-item>svg` | `fill:hsla(0,0%,100%,.6)` |
| `.originZero .Tabs-item>svg` | `fill:var(--origin-color-icon-light-default)` |
| `.Tabs-item>svg:hover` | `fill:rgb(79.8,83.3,88.2); background-color:#e1e5ea` |
| `.carbon .Tabs-item>svg:hover` | `background-color:#464b53; fill:hsl(216,7.614213198%,81.3725490196%)` (≈ `#cccfd3`) |
| `.light/.dark .Tabs-item>svg:hover` | `fill:var(--origin-color-icon-base-default); background-color:var(--origin-color-fill-active-default)` (light `#f2f0eb`, dark `#474543`) |
| `.originZero .Tabs-item>svg:hover` | `fill:var(--origin-color-icon-dark-default); background-color:#fff` |
| `.zero .Tabs-item>svg:hover` | `background-color:#fff` |
| `.Tabs-item .close+.copy` | `right:22px` |
| `.Tabs-add` | `flex:0 0 auto; width:24px; height:24px; padding:0; min-width:initial; overflow:hidden; margin-left:0; border:1px solid rgba(0,0,0,0)!important; transition:background 150ms ease,fill 150ms ease` |
| `.Tabs-add>svg` | `background:rgba(0,0,0,0); opacity:.45` |
| `.zero .Tabs-add` / `.carbon` / `.light,.dark` / `.originZero` | `fill:#81868d` / `#959ba4` / `var(--origin-color-icon-base-subdued)` (light `#73716d`, dark `#bfbcb6`) / `var(--origin-color-icon-light-default)` |
| `.Tabs-item svg.Account-color-indicator` | `position:relative; display:inline-block; opacity:.45; height:8px; width:8px; top:0; padding:0; margin-right:6px; border-radius:2px; transition:opacity 50ms` ; `:hover{opacity:.9}` |

### 3.3 Account colour indicator fills (12 colours)

| Name | legacy fill (snow/carbon/zero) | origin fill (light/dark/originZero) | BadgedFavicon legacy `Mi` | BadgedFavicon origin `Wi` |
|---|---|---|---|---|
| thistle | `#c4bbd3` | `#714cb6` | `#BF9EFD` | `#714CB6` |
| orchid | `#e4cde0` | `#733192` | `#F66CDF` | `#733192` |
| bubblegum | `#efcbe9` | `#8d3d62` | `#FFA4ED` | `#8D3D62` |
| sea | `#b2cae5` | `#1141a8` | `#4A96EA` | `#1141A8` |
| water | `#aed8ea` | `#1173a8` | `#73C2EF` | `#1173A8` |
| shell | `#cfdfe1` | `#146a80` | `#2FBABA` | `#146A80` |
| woods | `#aec8cb` | `#148072` | `#45A587` | `#148072` |
| grass | `#b4e3cc` | `#148018` | `#34BB5A` | `#148018` |
| leaf | `#d1d6b7` | `#468014` | `#96E531` | `#468014` |
| wine | `#d8baba` | `#c25000` | `#DE5353` | `#C25000` |
| blush | `#edbcb5` | `#d95972` | `#FF6D4E` | `#D95972` |
| honey | `#f5d2aa` | `#db8000` | `#FF9925` | `#DB8000` |

Calendar-day image (`BadgedFavicon.drawCalendarDayAsync(day)`): 32×32 canvas; rounded rect r=4 filled with account colour (or `sea`); inner rect `fillRect(3.5, 8, 25, 20.5)` colour `rgba(14,14,14,1)`; day text `500 20px` (1 digit) / `500 17px` (2 digits) `-apple-system, BlinkMacSystemFont, sans-serif`, white, centred at `(16, 8+20.5/2+0.5)`.

### 3.4 Find-in-page (sheet `electron_index.js:1943`)

| Selector | Declarations |
|---|---|
| `.FindInPage` | `width:0; line-height:24px; padding:0; border-width:0; flex:0 0 auto; display:flex; align-items:center; margin-left:0; transition:width 175ms linear 25ms,border-width 175ms step-end 25ms,padding 175ms linear 25ms,margin 25ms linear calc(175ms + 25ms)` |
| `.FindInPage:not(.isVisible)` | `-webkit-app-region:drag` |
| `.FindInPage.isVisible` | `-webkit-app-region:no-drag; width:240px; border-width:1px; padding-left:6px; margin-left:8px; transition:width 175ms linear 25ms,border-width 175ms step-start 25ms,padding 25ms linear,margin 25ms linear` |
| `.FindInPage.hasFocus` | `border-color:var(--origin-mail-color-violet-30)` (`#bea1f5`) |
| `.snow:not(.light) .FindInPage.hasFocus, .carbon:not(.dark) …` | `border-color:#aeb1dd` |
| `.FindInPage-input, -count, -close` | `opacity:0; transition:opacity 175ms ease`; `.isVisible` children → `opacity:1` |
| `.FindInPage-input` | `cursor:default; flex:1 1 auto; align-self:flex-start; outline:none; border:0; font-size:13px; background:none; line-height:22px; color:rgba(0,0,0,.85)` ; zero/carbon `hsla(0,0%,100%,.9)`; light/dark `var(--origin-color-text-base-default)`; originZero `var(--origin-color-text-light-default)` |
| `.FindInPage-count` | `flex:0 0 auto; align-self:flex-end; font-size:13px; text-align:right; line-height:22px; color:rgba(0,0,0,.3)`; zero/carbon `hsla(0,0%,100%,.5)`; light/dark `var(--origin-color-text-base-default)`; originZero `var(--origin-color-text-light-subdued)` |
| `.FindInPage-close` | `position:inherit!important; top:-3px!important; margin:0 0 0 6px; flex:0 0 auto; align-self:flex-end`; `.isVisible .FindInPage-close{opacity:1}`; `.FindInPage-close.Tabs-item:hover>svg{opacity:0}` |

### 3.5 macOS window controls (sheet `:1967`)

| Selector | Declarations |
|---|---|
| `.Mac-WindowControls` | `position:absolute; left:12px; top:14px; display:flex` |
| `.Mac-WindowControl` | `-webkit-app-region:no-drag; position:relative; border-radius:50%; width:12px; height:12px; margin:0 8px 0 0; border:1px solid rgba(0,0,0,.15)` |
| zero/carbon | `border:1px solid hsla(0,0%,100%,.1)`; light/dark `border-color:var(--origin-color-border-base-subdued)` |
| `.windowIsBlurred` | `border:0`; bg zero `hsla(0,0%,100%,.08)`, carbon `hsla(0,0%,100%,.06)`, snow `rgba(0,0,0,.06)`, originZero `hsla(0,0%,100%,.2)`, dark `hsla(0,0%,100%,.2)`, light `rgba(0,0,0,.2)` |
| `>svg` | `display:block; position:absolute; transition:opacity 150ms ease; opacity:0`; offsets close `top:2px;left:2px`, minimize `top:4px;left:1px`, fullscreen `top:2px;left:-1px`, `.isFullScreen>svg top:0;left:0`, `.isAltPressed>svg top:1px;left:1px` |
| `:not(.disabled):active` | `filter:brightness(75%)` |
| `.Mac-WindowControls:hover .Mac-WindowControl:not(.disabled)` | `transition:background 150ms ease,border 150ms ease`; close `border:1px solid #ef6c60;background:#ef6c60`; minimize `#f7bf50`; fullscreen `#61c857`; `>svg{opacity:.55}` |
| `.grayControls:hover …` (OS accent = graphite, `osAccentColor === -1`) | `border-color:#838488; background:#8e8e92; >svg opacity:.72`; carbon: `border-color:#999; background:#999; >svg opacity:.6` |

### 3.6 Windows controls & menu button (sheets `:1979`, `:1955`)

| Selector | Declarations |
|---|---|
| `.Windows-WindowControls` | `position:absolute; right:0; top:0; display:flex` |
| `.Windows-WindowControl` | `-webkit-app-region:no-drag; position:relative; width:40px; height:40px; display:flex; justify-content:center; align-items:center; color:#000`; carbon/zero `color:#fff`; light/dark `color:var(--origin-neutral-40)` (`#8d8a86`) |
| `>svg` | `opacity:.2; display:block; position:absolute; transition:opacity 150ms ease`; light/dark `opacity:1` |
| `:not(.disabled)` | `transition:background 150ms ease,border 150ms ease,color 150ms ease`; `:active{filter:brightness(75%)}` |
| close `:hover` | zero `background:rgba(246,123,123,.5); color:#fff; svg .8`; snow/carbon/light/dark `background:#f67b7b; color:#fff; svg 1` |
| minimize/maximize `:hover` | zero `rgba(0,0,0,.1)` svg .4; carbon `#474b52` svg .4; snow `#f2f4fa` svg .4; light `rgba(0,0,0,.06); color:var(--origin-neutral-80)`; dark `hsla(0,0%,100%,.08); color:var(--origin-neutral-20)` |
| `.MenuButton` | `position:absolute; left:0; top:0; -webkit-app-region:no-drag; width:40px; height:40px; display:flex; justify-content:center; align-items:center; color:#000; transition:background 150ms ease,color 150ms ease`; carbon/zero `#fff`; light/dark `var(--origin-neutral-40)`; originZero `#fff` |
| `.MenuButton>svg` | `opacity:.2; display:block; position:absolute; transition:opacity 150ms ease`; light/dark/originZero `opacity:1` |
| `.MenuButton:hover` | zero `rgba(0,0,0,.1)` svg .4; carbon `#474b52` svg .4; snow `#f2f4fa` svg .4; light `rgba(0,0,0,.06); color:var(--origin-neutral-80)`; dark `hsla(0,0%,100%,.08); color:var(--origin-neutral-20)`; originZero svg 1 |

The two ~210 KB sheets also embed the full Origin design-token CSS (`:root{--origin-rem:16}` … `[data-origin-mode=light|dark]`), see spec 02 for those tokens.

---

## 4. Behavior & interactions

### 4.1 Startup sequence (`electron_main.js` 7–150, 2639–2740)

1. `app.requestSingleInstanceLock()`; second instance quits (its argv is forwarded via `second-instance` → `getLaunchUrl(argv)` → `openUrl`, else `windows[0].show()`).
2. `crash_reporter.init('main')`, Bugsnag, `setAppUserModelId('com.superhuman.electron')` (Windows AUMID), `protocol.registerSchemesAsPrivileged([{scheme:'superhuman-app', privileges:{standard:true, secure:true}}])`, command-line switches `disable-background-timer-throttling` and `js-flags=--max-old-space-size=4096`.
3. On `ready`: macOS `MoveToApplications.checkIfInApplicationsAndNotify()` (dialog, see §6), `registerProtocol()` (serves `dist/` under `superhuman-app://production/*` with CSP `default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src <serverOrigin> https://notify.bugsnag.com https://sessions.bugsnag.com; media-src 'none'; worker-src 'none'; manifest-src 'none'` + `X-Content-Type-Options: nosniff`), `new Main().start()`, macOS `AddToDock.start()` (osascript `defaults write com.apple.dock persistent-apps -array-add …`, once, only if in /Applications).
4. `Main.start()`: `setAsDefaultProtocolClient('superhuman')`; listeners `activate`, `did-become-active` (refresh "Set as Default Email Client" visibility), `before-quit`, `web-contents-created`, `browser-window-focus` (reads `AppleAccentColor` user default → `osAccentColor`); `updater.startOnLaunch()` (Windows may install a pending update and relaunch — then nothing else loads); `updateMenu()`; first run on non-Windows sets `setLoginItemSettings({openAtLogin:true})` (store `enabledOpenAtLogin`); `createBackground()` then `loadInitialWindows()`; first run claims `mailto` (`setAsDefaultProtocolClient('mailto')`, store `setAsDefaultClientOnInstall`); `registerAllIPCMainListeners`; `session.defaultSession.on('will-download')`; `SessionHealth.start()`.
5. `loadInitialWindows()`: restores `store.state.windows[]` (each → `createWindow`); only the pre-quit `focused` window (else last) gets `focusOnStartup`; `restartingForUpdate` flag → `showInactive`, no focus steal; `visible===false` → created hidden; `minimized` → shown then minimized. Then opens `global.launchUrl` (macOS `open-url` before windows existed) or Windows argv launch URL in a new tab.

### 4.2 Window state persistence (`WindowState`, 9079–9283; electron-store key `state`)

Saved (debounced 100 ms, flushed sync on `before-quit` and on non-quit window close) on events `set-tab-account`, `tab-created`, `tab-did-navigate`, `tab-did-navigate-in-page`, `tab-close`, `resize`, `moved`, `visibility-changed`.

```ts
state = { windows: Array<{
  x, y, width, height,                 // getNormalBounds()
  fullscreen, maximized, visible /* isVisible()||isMinimized() */, minimized, focused,
  displayBounds: {x,y,width,height},   // screen.getDisplayMatching(bounds).bounds
  tabs: Array<{ path: string /* '/~login/' if under /~login/ */, isActive: boolean, accountThemeSetting: 'snow'|'carbon'|'auto'|'light'|'dark'|'origin-auto'|null }>
}>}
```

Validation on read: non-integer geometry → defaults (22,22,1024,768); if saved `displayBounds` no longer matches any display → reset x/y; clamp x/y into nearest display `workArea`; drop tabs without a string `path`; truncate to 20 tabs centred on the active tab (`log.tab_limit_truncated`); exactly one `isActive`; drop windows with no tabs; state invalid if zero windows → `null` (fresh default window). If the active tab path starts with `/demo@superhuman.com` → `isDemoActive=true` (menu hides New Tab/New Window/Next/Previous Tab).

Other electron-store keys: `deviceId`, `spellCheckerEnabled` (default true), `downloadsLocation`, `hardwareArchitecture`, `enabledOpenAtLogin`, `setAsDefaultClientOnInstall`, `webCodeResetAt`, `restartingForUpdate`, `updateChannel`, `launchInstallAttempt {fromVersion,fileName,reported}`, `last_warned_about_error`, `addedToDock`, `declinedMoving`, `appIcon ('legacy'|'origin')`.

### 4.3 Tabs model (`Window`, 7039–9078)

Tab record (main process):
```ts
{ id: uuidv4, view: BrowserView|null, path: string, title: string /* 'Superhuman' */, lastUrl?,
  backdropState: { theme: 'snow'|'carbon'|'light'|'dark', isImageVisible?, isSettingsVisible?, isOnboardingSplashActive?, backdropUrl?, backdropStyle? },
  badgeText: string, badgeImage?: NativeImage /* win32 */, accountThemeSetting,
  emailAddress?, accountColor?, isDemoAccount?, isLoginScreen?, loginUuid?, provider? }
```
State pushed to both tab-bar and window webContents on every `_updateUi()` (debounced to next tick) as `SH_STATE`:
```ts
{ tabs: [{id,isActive,title,isLoginScreen,isDemoAccount,backdropState,emailAddress,accountColor}],
  findInPage: {active?, query?, current?, total?, focusNonce?}, isFullScreen, isMaximized, isAltPressed, osAccentColor, isFocused }
```
plus `SET_TAB_TITLE <activeTab webContents title>` to the tab bar (sets `document.title`).

| Action | Behaviour |
|---|---|
| New tab (`⌘T`, `+` button, `NEW_TAB`) | `createTab('')`: path becomes `/<email of active tab>` (so the new tab opens the same account's default list), title = `activeTab.title.split('-')[1] || title`; inherits `accountThemeSetting` from the active tab (prevents white/black flash); if already 20 tabs, the tab right of the active one (or left if active is last) is closed first (`log.tab_limit_truncated`). `switchTab(newTab)` |
| Switch tab | `window.setBackgroundColor(themeColor)`, `view.setBackgroundColor`, `addBrowserView(view)`, size it, focus webContents (unless `skipFocus`), tab bar re-raised with `setTopBrowserView`, previous view removed (`removeBrowserView`, not destroyed); stops find-in-page if the new tab is `/new`/`/~new`; `main.onWindowChangedTab` → badge refresh; `_updateUi` |
| Close tab (`⌘W`, `×`, middle-click = `onAuxClick` with `button===1` (handler bound only when >1 tab), `CLOSE_TAB`) | if it is the last tab → close window; else remember `_lastClosedTabPath` (URL minus appUrl) + theme, switch to `tabs[idx+1] || tabs[idx-1]`, destroy view (`unregisterAll shortcuts`, `removeAllListeners`, `webContents.close()`), send `disconnect-port <webContentsId>` to background |
| Reopen closed (`⌘⇧T`) | `createTab(lastClosedPath, lastClosedTheme)` + switch; one level only |
| Next/Prev (`⌘⇧]`/`⌘⇧[`, `⌃Tab`/`⌃⇧Tab`, `⌘⌥→`/`⌘⌥←`) | wraps around |
| Go to tab N (`⌘1`…`⌘9`) | `switchTab(tabs[N-1])` (no-op if missing) |
| Copy tab URL (`copy` icon, `COPY_URL`) | main invokes foreground `getCurrentUrl` (fallback legacy `copyUrl`), writes clipboard `text/plain` + `text/html`, focuses active tab and invokes `showTooltipType('COPIED_LINK_URL_BUTTON')` → web shows "Link copied to clipboard. Hit ⌃/ to do this instantly!" |
| Tab title | `SH_SET_TAB_TITLE` from web (`setTabTitle`). Native format: `"${label} ${count?`(${count}) `:''}- ${email||'Superhuman'}"`, See Your Week: `"📆 ${week} - ${email}"`; multi-account shows the email, single account shows "Superhuman"; login/public account: `"Superhuman"`; the 🚀/💎 emoji prefix is **legacy** — the tab bar still parses `"🚀 📆"`/`"💎 📆"` but the current web build never emits it (`sP` is always `""`, `page.js:314964`). Browser `document.title` uses ` • ` instead of ` - ` (e.g. `Inbox • Superhuman`, `<subject> • <email>`, `<query> • …`) |
| Account identity | `SH_SET_ACCOUNT {emailAddress, accountColor, theme, isDemoAccount, autocorrectEnabled}` tags the sender tab **and every tab in any window with the same email**; stored in `window.accounts[email]`; triggers state save and autocorrect menu refresh |
| Login tabs | `SH_SET_LOGIN_SCREEN true` hides the colour dot and the copy icon; `SET_LOGIN_UUID`, `SET_PENDING_AUTH_PROVIDER` tag the tab so OAuth callbacks route back to it |
| Demo account | if any tab `isDemoAccount` the whole `.Tabs` strip is hidden; menu tab items hidden |
| Double-click empty bar (`.App`, `.TabBar`, `.Tabs`) | toggle maximize |
| Blur | `Tabs-tab-blurred` (opacity .8) on every tab **and `Tabs-tab-active` is dropped** (class = `isActive && isFocused`, so a blurred window shows no highlighted tab), traffic lights grey (`windowIsBlurred`); `isFocused:false` |
| Drag/reorder | **none** — tabs are not reorderable; `onDragOver/onDrop` are `preventDefault` to block file drops |

### 4.4 Keyboard shortcuts

Local shortcuts are matched in main on `before-input-event` of each tab view (`keyDown` only, key matched case-insensitively by `key` not `code`, modifiers exact):

| Accelerator | Action |
|---|---|
| `CmdOrCtrl+1`…`CmdOrCtrl+9` | go to tab index 0…8 |
| `CmdOrCtrl+Alt+Right` / `Ctrl+Tab` | next tab |
| `CmdOrCtrl+Alt+Left` / `Ctrl+Shift+Tab` | previous tab |
| `CmdOrCtrl+Shift+T` | reopen last closed tab |
| `CmdOrCtrl+F` | show find-in-page (not on `/new`,`/~new`) |
| `CmdOrCtrl+G` / `CmdOrCtrl+Shift+G` | find next / previous (re-shows bar) |
| `CmdOrCtrl+]`, `CmdOrCtrl+Right` | history forward (skipped if focused element is INPUT/TEXTAREA/IFRAME/contentEditable or body has `Focus-IMAGE-RESIZER`) |
| `CmdOrCtrl+[`, `CmdOrCtrl+Left` | history back (same guard) |
| `Alt+CmdOrCtrl+Shift+V` | `pasteAndMatchStyle` |
| `⌘=`/`⌘+` (mac: `meta && keyDown && !shift && !control && !alt`) or `Ctrl+=`/`Ctrl++` (win: only `input.control` is tested — **not** `type==='keyDown'` — so it also fires on key-up; clone should filter) | zoom in (level+1, max 3) → `ZOOM_FACTOR_CHANGE` |
| `⌘-` / `Ctrl+-` | zoom out (min −3) |
| `⌘0` / `Ctrl+0` | reset zoom |
| any `Alt` press/release | `isAltPressed` toggles (mac fullscreen button shows "+" maximize glyph; click with alt → maximize instead of fullscreen) |

Web-side combos that interact with the shell (`index/key_combos.txt`): the web binds `ctrl+alt+1…9` (`ctralt+N`; `ctrl+N` on ChromeOS) to *switch account* and `ctrl+0` (mac) / `alt+shift+0` (win) to *add account*, which is why the shell takes `CmdOrCtrl+1…9` for tabs without conflict; `ctrl+t` / `ctrl+shift+t` are web **developer theme toggles** ("Developer: Toggle Theme (Carbon/Snow)", "Developer: Toggle Theme Same Tone (Light/Snow, Dark/Carbon)", notification `Switched to theme: <Name>`) — on Windows `ctrl+shift+t` is consumed first by the shell's `CmdOrCtrl+Shift+T` reopen-tab matcher. `mod+shift+p` is the web's print command.

Menu accelerators (also global while app focused): `⌘T` New Tab, `⌘N` New Window, `⇧⌘W` Close Window, `⌘W` Close Tab, `⌘P` Print, `⇧⌘V` Paste and Match Style, `⌘R` Reload tab, `⌃⌘F` (mac) / `F11` (win) Toggle Full Screen, `resetZoom/zoomIn/zoomOut` roles (⌘0/⌘+/⌘-), `⌥⌘I` (mac) / `⌃⇧I` (win) Toggle Foreground DevTools, `⇧⌘]` Next Tab, `⇧⌘[` Previous Tab, `Ctrl+Q` Quit (win). No `globalShortcut` registrations exist.

Find-in-page input keys (`electron_index.js` 9100–9165): `Enter` → `{query, forward: !shiftKey}`; `Escape` or `Ctrl+[` → `{stop:true}`; `⌘G` → find next/prev (shift) and re-select input; `⌘F` → select input text (both test `metaKey` only, so inside the find box they are Mac-only; on Windows `Ctrl+G`/`Ctrl+F` from the box do nothing because main's `CmdOrCtrl+G/F` matcher is attached to tab views, not the tab bar). Typing sends `{query}` on every change (empty query → `stopFindInPage('clearSelection')`). Count shows `current/total` only when query non-empty and both known. Focus hand-back: on window **`focus`** (after 10 ms) and on find-input **blur**, the tab bar sends `CHECK_FOCUS <activeElement.nodeName||''>` unless the active element is an INPUT; main's `checkFocus(type)` refocuses the active tab's webContents when `type !== 'INPUT'`. (The tab bar never sends on window blur.) On window focus, main reads the macOS find pasteboard (`electron application/findtext` MIME) and resets the query if it changed. Navigating to `/new`/`/~new` closes find.

### 4.5 Application menu (`Menu.generate`, 3926–4230) — exact labels

```
[macOS app menu: "Superhuman"]  about | — | <updater item>* | "Set as Default Email Client" (id native-default-email-client, visible only if not default mailto handler) | — | services | — | hide | hideOthers | unhide | — | quit
File     "New Tab" ⌘T* | "New Window" ⌘N* | — | "Close Window" ⇧⌘W | "Close Tab" ⌘W | — | "Print" ⌘P   [win: — | "Quit Superhuman" Ctrl+Q]
Edit     undo | redo | — | cut | copy | paste | pasteAndMatchStyle ⇧⌘V | selectAll | — | ☐ "Enable Autocorrect" (id native-autocorrect, checkbox)
View     "Reload" ⌘R | — | "Toggle Full Screen" ⌃⌘F/F11 | — | resetZoom | zoomIn | zoomOut | — | "Toggle Foreground Developer Tools" ⌥⌘I/⌃⇧I | "Toggle Background Developer Tools" | "Toggle Tabs Developer Tools" | "Toggle Window Developer Tools"
Window   "Next Tab" ⇧⌘] * | "Previous Tab" ⇧⌘[ * | minimize   [mac: close | — | front]
Help     [win: <updater item> | — | about] "Learn More" (opens https://www.superhuman.com/) | — | "Clear Cache and Restart"
```
`*` hidden+disabled when demo account active. Updater item (`id native-updater`) label by stage: `Checking for Updates…` (disabled), `Update Available. Starting Download` (disabled), `Downloading Update…` (disabled), `Preparing to Install…` (disabled), `Install Update and Restart` (click → quitAndInstall), `Restarting…` (disabled), default `Check for Updates…`. Windows: the same menu pops up at `{x:20,y:25}` from the `.MenuButton` (`SHOW_POPUP_MENU`). Context menu (right-click in a tab, 493–690): link → `Copy Link`/`Copy Email Address`, `Open Link` (trusted schemes only), image → `Copy Image`, `Copy Image URL` (not blob:); editable → up to 3 spelling suggestions, `Add to Dictionary`, `Look Up "<text>"` (mac; `truncateString`: regex `^.{0,25}[\S]*` — first 25 chars extended to the end of the current word, trailing whitespace trimmed, `…` appended only if something was cut), `Search with Google`, `Cut ⌘X`, `Copy ⌘C`, `Paste ⌘V`; text → Look Up/Search/`Copy`; dev builds add `Inspect Element`.

### 4.6 Badge (dock / taskbar)

`SH_SET_BADGE_TEXT {text, windowsImage?}` per tab → stored on the tab; when that tab is active in the most-recently-focused window: macOS `app.dock.setBadge(text)`; Windows `window.setOverlayIcon(image|null, 'New Notifications')`. The Windows image is drawn in the preload: 16×16 canvas, red filled circle r=8, white text in `16px "Superhuman Taskbar Fallback"` scaled by `16·cos(atan(16/w))/w` to fit, PNG data-URL ≤4096 chars, validated in main (PNG magic, 16×16). Web side sends the inbox count string (e.g. `"12"`, `"99+"`) or `""`; on a calendar view it sends `""`.

### 4.7 Notifications (`Notifications`, 5231–5421)

`CREATE_NOTIFICATION (id, payload)` where payload = `{title, message, contextMessage?, iconUrl?, silent?, buttons?: [{title}]}` (web's `chrome.notifications.create` shape; `type:'basic'`, `isClickable` ignored). Id format from web: `EMAIL…`/`REMINDER…`/calendar ids; duplicates of `EMAIL*` ids are logged (`log.duplicate_notification`). Mapping: `title→title, message→body, contextMessage→subtitle, silent→silent, buttons→actions[{type:'button',text}]`. `iconUrl` must be on `serverOrigin` (fetched via `net.fetch`, 10 s timeout, `redirect:'error'`); Windows appends `&dark=true` and falls back to the app `.ico`. Windows **with buttons** uses `toastXml` (`ToastGeneric`, `activationType="protocol"`, `launch="superhuman://notificationEvent/bodyClick/<senderWebContentsId>/<id>"`, each button `arguments="superhuman://notificationEvent/action<i>/<sender>/<id>"`) — clicks arrive as deep links. Otherwise: `click → NOTIFICATION_CLICKED id`, `action → NOTIFICATION_ACTION id, index`, `close → NOTIFICATION_CLOSED id, true`. Re-creating an existing id silently closes the previous banner. `CLEAR_NOTIFICATION id` closes. `UPDATE_NOTIFICATION` is a no-op (TODO COR-3061). Click handling in the background page then sends `NAVIGATE {data:{userEmail, threadId?}}` → main `bestTabForEmail` (focused window first, then windows newest→oldest; tab matches if its URL has no email or the same email) → `navigateTo(data)` via RPC, else creates `/${userEmail}/inbox/${threadId}` (or `/${userEmail}/inbox/`) and focuses/shows/switches. Updater notifications (non-blocking path) use `new Notification({title, body, actions})` with "Download"/"Not now" and "Install and Restart"/"Not now" buttons; click = first action.

### 4.8 Deep links & navigation policy (2846–2990, 8858–8990)

| Input | Handling |
|---|---|
| `superhuman://<path>` (`open-url` mac, argv/second-instance win, `getLaunchUrl` = arg starting with scheme, `mailto:`, or same-origin as links) | strip trailing `#app`/`%23app` repeats; `https://links.superhuman.com/<p>` is rewritten to `superhuman://<p>`; path forced to start with `/`; refused if it resolves to `/~backend/oauth/init` (backend auth); `/notificationEvent/<bodyClick|actionN>/<wcId>/<id>` → re-dispatch to originating webContents (must be on serverOrigin); else route: loginUuid in `state=` query (`~login/...&state=...loginUuid=…`, Zoom `&amp;` unescaped) → tab with that `loginUuid`; else email in path (decoded) → `bestTabForEmail`; else `provider=` in state → tab with that pending provider (HubSpot path rewritten to `/${email}${path}%26loginUuid%3D…`); found tab → `loadPath(path)` RPC; else new tab in that/last window; `focus()` after 100 ms, `show()`, `switchTab` |
| Before windows loaded | stored in `global.launchUrl`; `updater.skipLaunchInstall()` so the installer does not relaunch and lose it |
| `mailto:` (open-url or in-page link) | `handleLink` → new tab at `/~compose/<encodeURIComponent(mailtoUrl)>` |
| In-page `will-navigate` to same-origin non-auth URL | allowed (app upgrade reloads) |
| any other `will-navigate` / `setWindowOpenHandler` | `handleLink`: same-origin or links-origin → new tab with `pathname+search+hash`; `superhuman://` → new tab; Iterable tracking (`iterable-links.superhuman.com/a/…`) → loaded in the active tab so its redirect lands in-app; signed digest links (`links.superhuman.com/aa/v1/<id>?s=`) → resolved server-side (`GET <serverOrigin>/aa/v1/<id>?s=…&surface=app`, manual redirects, 10 s) → in-app path / external / fallback external; everything else → `shell.openExternal` only if scheme ∈ `ftp: http: https: mailto: superhuman: tel:`; `disposition==='background-tab'` → `activate:false` |
| `will-redirect` (main frame) off-origin | cancelled and routed through `handleLink` |
| `window.open` to `https://accounts.google.com/o/oauth2/auth*`, `about:blank*`, `https://login.microsoftonline.com/common/oauth2*` | allowed as real popup windows (web opens them via `Utils.centeredPopup(url, "Authorization", {width:500,height:750})` → `window.open` features `width=500,height=750,left=<screenX+outerWidth/2−250>,top=<screenY+outerHeight/2−375>`; one legacy path uses `window.open(url,"Authorization","width=500,height=600")`; the popup posts `{response}` back via `postMessage` and the opener only accepts `origin === https://mail.superhuman.com`) ; `⌘W`/`⇧⌘W` on such a window (title or frameName `Authorization`) closes it |
| browserWindow/tabs documents | `setWindowOpenHandler → deny`; any `will-navigate` away from their own URL is blocked |
| IPC sender validation | `registerIPC` handlers only accept the **top-level main frame** of `https://mail.superhuman.com` or `superhuman-app://production`; RPC additionally allows `https://app.hubspot.com/object-builder/` (prefix); port bridging only the server origin |
| Dev loopback (unpackaged mac only) | HTTP server on `127.0.0.1:17654`, `POST /open {url}` (CORS origin = serverOrigin, 64 KB max) accepted only for `superhuman://…~login/…` → `openUrl` |

### 4.9 Downloads (`_onFileWillDownload`, 3775–3920; IPC 1217–1500)

* Save path: `<downloadsLocation>/<basename>-<Date.now()><ext>` set synchronously; `url.endsWith('#drag')` → ignored (drag-out); `url.endsWith('-preview')` → `<temp>/SuperhumanAttachmentPreviewCache` (`forPreview`).
* `SH_FILE_DOWNLOAD` events: `{fileName,url,state:'started',forPreview,totalBytes}` then on each `updated`/`done`: `{state:'progressing'|'interrupted'|'cancelled'|'completed', fileName, url, progress: 0–100|null, errorType: null|'insufficient_space'|'disk_not_found'|'rename_failed', forPreview, totalBytes, receivedBytes, downloadPath? /* completed */, previewPath? /* completed+forPreview */}`. On completion the temp file is renamed to `name.ext`, `name (1).ext`, `name (2).ext`… `mkdir -p` of the folder is attempted after registering listeners.
* Web-side rendering of `errorType` (`page.js:388920`, interrupted/cancelled only): `permission_denied` → `Download failed: not allowed to save to the selected download folder`; `disk_not_found` → `Download failed: disk or drive not available`; `insufficient_space` → `Download failed: disk space insufficient`; `blocked_by_security` → `Download failed: security software may have blocked the download`; `rename_failed` → `Download failed: could not save file`; `save_path_error` → `Download failed: invalid save location`. Main currently emits only `insufficient_space`, `disk_not_found`, `rename_failed` (and `null`); the other three are forward-compatible.
* Location: default `app.getPath('downloads')`; stored `downloadsLocation` is ignored if inside the install tree. `SELECT_DOWNLOADS_LOCATION 'downloads'|'desktop'|'pick'` (invoke) → `dialog.showOpenDialogSync({defaultPath, buttonLabel:'Select', properties:['openDirectory','createDirectory']})` for pick; rejects install-tree paths (`Cannot save downloads inside the app install folder`); persists and broadcasts `CHANGE_DOWNLOADS_LOCATION_BROADCAST <path>` to other tabs. Legacy: `PICK_DOWNLOADS_LOCATION`→`…_RESPONSE path|undefined`, `CHANGE_DOWNLOADS_LOCATION path` (only re-asserting an already-authorized path) → `…_RESPONSE`, `GET_DOWNLOADS_LOCATION`→`{downloadsLocation, homePath, downloadsPath, desktopPath}`.
* Settings UI (web, `page.js:376270`): reached from the palette command **"Download Settings"** (aliases `Download Destination`, `Download Folder`, `Download Location`; operative word `download`; `defaultScore .95`). Dialog header **"Downloads"**, `.Dialog-subheader` "Choose where to download attachments.", `.Dialog-selected-label` "Download attachments to:", dropdown options `Downloads`, `Desktop`, `<current custom path>`, `Other…`; failure alert title `Could not change download folder`, body `Your download folder could not be changed. Please try again.` The web wraps `NativeApi.fileDownloadsPreloadApi` as `window.ElectronFileDownloads` (`ElectronFileDownloadsApi`): `selectLocation(action)` prefers `selectDownloadsLocation`, else serialises the legacy PICK/CHANGE/GET round-trips through a promise queue and throws `Could not save the download folder` if the re-read location differs. Developer palette command **"Developer: Clear Attachment Preview Cache"** (shown only when `ElectronFileDownloads.clearAttachmentPreviewCache` exists) → alert title `Cache Cleared` / `The attachment preview cache was cleared successfully. Previews will be redownloaded the next time you view them.`; on `{success:false}` Bugsnag `Native attachment preview cache clear failed`, alert title `Error`.
* `SHOW_ITEM_IN_FOLDER path` → `shell.showItemInFolder`; `PREVIEW_FILE (path,name)` → `BrowserWindow.previewFile` (macOS Quick Look); `CLOSE_FILE_PREVIEW`; `CHECK_FILE_EXISTS path` → boolean; `CLEAR_ATTACHMENT_PREVIEW_CACHE` → `{success}`.

### 4.10 Print & print-to-PDF (3520–3660)

`⌘P`/File→Print/`SH_ON_PRINT`: resolve active tab webContents; window title temporarily set to the tab's title stripped of a leading emoji+space and trailing `" • Superhuman"`; main invokes RPC `triggerPrint` (preload returns `true`), then sends `SH_TRIGGER_PRINT`; preload detaches every `<iframe>` from the DOM, calls `window.print()`, re-inserts them (setTimeout 0), sends `SH_PRINT_FINISHED`; main then sends `SH_ON_PRINT_FINISH`. `SH_ON_PRINT_TO_PDF` (command-palette "Save as PDF", aliases "Print to PDF", "Save to PDF", "Export to PDF"): `webContents.printToPDF({})` → `dialog.showSaveDialog({title:'Save as PDF', defaultPath:`${sanitized title}.pdf`, filters:[{name:'PDF Files',extensions:['pdf']}]})` → write → `SH_ON_PRINT_TO_PDF_FINISH`. Filename sanitizer: replace `/ \ ? % * : | " < >` with `_`, strip C0/C1 controls, reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1-9`, `LPT1-9`, dots-only) prefixed `"Superhuman – "`.

### 4.11 Auto-update (`Updater`, 5903–6967; electron-updater, `autoDownload=false`)

Stages: `CHECKING_FOR_UPDATES → UPDATE_AVAILABLE → DOWNLOADING → PREPARING_INSTALL → UPDATE_DOWNLOADED | UPDATE_NOT_AVAILABLE | ERROR | SKIPPED`, plus `PENDING_RESTART`. Non-terminal stage timeout 30 s (download 90 s). Poll every 15 min after a terminal stage. Dev builds → `SKIPPED`. Periodic checks are skipped on macOS when the user is not admin or the `.app`/`com.superhuman.electron.ShipIt` cache need elevated access; manual/forced checks proceed. Needs ≥200 MB free in `app.getPath('cache')`. Modes: **force** (`FORCE_UPDATE` from web `NativeApi.forceUpdate()`, silent download + `quitAndInstall`; replies `FORCE_UPDATE_RESPONSE <terminal stage>`), **standalone** (menu "Check for Updates…" when web did not accept `startUpgrade` RPC; blocking `showMessageBoxSync` dialogs), and **background** (notifications). Channel: `USE_UPGRADE_CHANNEL 'canary'` (web sets it for employees; `/^[a-z][a-z0-9-]{0,63}$/i`) → `autoUpdater.channel` + `setFeedURL`. Restart sets store `restartingForUpdate` so the next launch restores windows with `showInactive`. Windows: `autoInstallEvent='manual'`, pending update installed at launch within 5 s (`installPendingUpdateIfAvailable`), Authenticode verification fallback when PowerShell is unavailable, `session-end` installs on next launch. **Error-alert rate limit** (`ErrorAlertTracker`, store key `last_warned_about_error`): background-mode update errors show a dialog at most once per **5 days** (`wasShownRecently`); force and standalone modes always show (`canShowAlert = _forceUpdate || _standaloneNativeUpdate || !wasShownRecently()`). **Web-driven policy** (`page.js:436640`): if `Superhuman.nativeVersion < 1038.0.25` (`FORCE_AUTOMATIC_UPGRADE`) the web calls `NativeApi.forceUpdate()` at most once per 24 h (`localStorage.lastForceUpgradeCheck`); employees get `useUpgradeChannel('canary')`. Note the menu item "Check for Updates…" first invokes the **web** RPC `startUpgrade` (a *web-code* upgrade: reload to newest build / `?version=` / branch; palette command **"Check for Updates"**, aliases `Update Superhuman`, `Upgrade Version`, alerts titled `Update Superhuman`: `You are on the latest version of Superhuman<target>!`, `Superhuman Mail needs to connect to the internet to update. Please check your connection and try again.`, `Branch "<b>" could not be found.`, `Version "<v>" could not be found.`) and only falls back to the native standalone updater when that RPC is not accepted.

### 4.12 Background window & MessagePort plumbing (`PortHost`, 5469–5644; preloads)

1. Each foreground tab (and the background page) calls `NativeApi.chrome.triggerSHConnect()` = `ipcRenderer.sendSync('SH_CONNECT')` → `{tabId: sender.id, backgroundId, portId}` (throws if background not set). Listeners are attached so that if either side's renderer dies or the foreground navigates, the other side gets `SH_PORT_DISCONNECT (webContentsId, portId)`.
2. Foreground calls `NativeApi.chrome.initializePorts(portId)` = `SH_INITIALIZE_PORTS portId`. Main creates `new MessageChannelMain()` and `postMessage('SH_TRANSFER_PORT_TO_PRELOAD', {portId}, [port])` to **both** background and tab webContents (queued until background exists).
3. Each preload receives it and forwards into the page: `window.postMessage({messageType:'SH_TRANSFER_PORT_TO_MAIN_WORLD', portId}, 'https://mail.superhuman.com', event.ports)`. The web `ElectronChromeApi` wraps the `MessagePort` as a fake `chrome.runtime.Port` (messages are `JSON.stringify`'d; `"DISCONNECT"` string closes).
4. Legacy fallbacks `triggerSHPortPostMessage`/`triggerSHPortDisconnect` only send `RESET_OUT_OF_DATE_WEB_CODE` once (forces `clearCacheAndRestart`, max once per 24 h via `webCodeResetAt`).
5. Tab destroyed → background gets `disconnect-port <webContentsId>` (`NativeApi.onDisconnectPort`).
6. Background readiness: preload sends `BACKGROUND_PAGE_JS_READY` when the page calls `NativeApi.onBackgroundPageJsReady()`; main waits for `did-finish-load` + one tick; if not ready → reload with back-off `[0,5,10,30,60]s`, after 5 failures a modal **"Superhuman Background Process Error"** / "The background process has crashed repeatedly." (see §6) and quit. Background DevTools detached via menu.
7. Asset URLs: foreground `GET_BACKGROUND_ASSET_URLS` → main `GET_ASSET_URLS requestId` → background preload calls page-provided `onGetAssetUrls` callback → `GET_ASSET_URLS_RESPONSE requestId, urls` → main routes `GET_BACKGROUND_ASSET_URLS_RESPONSE urls | (null, errorMessage)` (5 s timeout).
8. Push: `@superhuman/electron-push-receiver` is set up on the background webContents; preload exposes `gcm.{startNotificationService(senderId), onNotificationReceived, onNotificationStarted, onNotificationError, invalidateRegistration}` over channels `PUSH_RECEIVER:::START_NOTIFICATION_SERVICE`, `…NOTIFICATION_RECEIVED`, `…NOTIFICATION_SERVICE_STARTED`, `…NOTIFICATION_SERVICE_ERROR`, `…INVALIDATE_REGISTRATION`.

### 4.13 Request/response RPC (`ElectronIPC`, channel `RPC_ELECTRON`, 9469–9912)

Messages `{type:'request', requestId: uuid, ipcMethod, args[]}` / `{type:'response', requestId, response}` or `{…, errorMessage, errorName, errorCode, ipcMethod, missingHandlerContext:{webCodeVersion, nativeAssetsVersion, handlerPhase}}`. Default timeout 5000 ms (`ERR_ELECTRON_IPC_TIMEOUT`), missing handler `ERR_ELECTRON_IPC_NO_HANDLER`; late responses tracked 60 s for telemetry. Approved method names: foreground app-owned `copyUrl, getAccountEmail, getCurrentUrl, getAutocorrectSetting, loadPath, navigateTo, startUpgrade, updateAutocorrectSetting, showTooltipType`; preload-owned `getFocusedElementInfo, getNavigatorLanguages, triggerPrint`; background `getBackgroundInternals`. The web registers its handlers via `NativeApi.registerIPC(name, fn)` on bootstrap (`loadPath` persists across account switches; others are replaced with no-ops on sign-out).

### 4.14 Lifecycle, focus, crash handling

* Window shown only after both `ready-to-show` and the initial tab's `did-finish-load` (avoids white flash); minimized/inactive restore variants (§4.1). macOS fullscreen windows are shown by Electron itself.
* Closing the last window on macOS (not quitting) hides it instead (leaving fullscreen first); `activate`/New Tab/New Window re-show it. On other platforms the last window close → `app.quit()`.
* Focus: on `focus` the active tab webContents is focused (guarded against focus loops), `isFocused` state broadcast, badge refreshed, autocorrect menu checkbox synced to the active account. `blur` → `isFocused:false`.
* Renderer `render-process-gone` (tab or tab bar) → `webContents.reload()` on next tick (no loop guard); `unresponsive` → Bugsnag; `preload-error` → telemetry.
* `page-title-updated` on the active tab → `SET_TAB_TITLE` to tab bar; tab bar `document.title` is cosmetic.
* `SH_UPDATE_BACKDROP_STATE` from web (on theme change, inbox-zero image visibility, settings open, onboarding splash) → tab `backdropState` → `.App` theme class; the tab bar then reports a window background colour via `SET_CURRENT_WINDOW_BACKGROUND_COLOR` → `BACKGROUND_COLOR` → `<html style=background>` of browserWindow.html.
* Spellcheck/autocorrect: menu checkbox persists `spellCheckerEnabled`; per-window `enableSpellChecker()` invokes `updateAutocorrectSetting(true|false)` in every tab and, on non-mac, sets `session.setSpellCheckerLanguages(navigator.languages ∩ available)` after each main-frame load; disabled → `[]`. `SH_SET_ACCOUNT.autocorrectEnabled` feeds the checkbox state per account.
* Memory: `START_MEMORY_POLLER` starts a `NativeMemoryPoller` (telemetry). `HEARTBEAT_DEBUG_STATS` returns process stats. `GET_SYSTEM_*` invoke handlers return `{capacity}`, `{numOfProcessors, modelName:'<manufacturer> <brand> @ <speed>GHz', nativeUsage, processors:[]}`, `[{bounds:{width,height}}]`, `[{capacity}]` (chrome.system.* shims).
* `CLEAR_CACHE_AND_RESTART` / Help menu: `session.clearCache()`, `clearStorageData` for nativeOrigin, serverOrigin, `https://accounts.google.com`; store cleared except `deviceId` (+`setAsDefaultClientOnInstall=true`); `app.relaunch({args: argv minus launch URLs}); app.exit(0)`.
* App icon: `UPDATE_APP_ICON {iconName:'legacy'|'origin'}` → `app.dock.setIcon(resources/assets/app.png | app-origin.png)` (web picks `legacy` for snow/carbon/auto themes, `origin` otherwise, behind a flag).

### 4.15 Browser-side native handoff (`NativeForward`, web `page.js` 333785–333945, `shouldForwardToNativeApp` 209615)

This is the *other half* of deep linking: when `https://mail.superhuman.com/...` is opened in a plain browser on a machine that has the desktop app, the web renders `NativeForward` instead of the mail client and fires a `superhuman://` URL.

* **Decision** `shouldForwardToNativeApp()`: `false` if `Superhuman.isElectronNative`, or platform is neither macOS nor Windows, or `location.hash` ends with `#web`; `true` if hash ends with `#app`; otherwise `localStorage.hasNative === "true" && !html.superhumanIsInstalled` (the `superhumanIsInstalled` class is added by the Chrome extension). Also suppressed for `/teams/*`, MCP auth and MCP links. `hasNative` is set by the login flow itself.
* **URL built**: default `superhuman:/<pathname with @→%40>`; login flow (`pathname` contains `~login`) → `superhuman:/<"/"+emailAddress from state (base64 JSON, "native-login:" prefix stripped)><pathname>/<?external_auth_id=…><hash minus trailing #app>`; `?version=` flow → `superhuman://<search>`; branch flow (disabled in prod) same. Fired by appending a hidden `<iframe id="native_launcher" src="superhuman:…">` positioned at `left:-10000px; top:-10000px`, once (`_didShow`), when the document has focus (else on next `focus`). A development handoff (`POST http://127.0.0.1:17654/open {url}`, 500 ms timeout, falls back to the iframe) exists but `_shouldUseDevelopmentHandoff()` returns `false` in the production bundle — the main-process loopback server (§4.8) is likewise dev-only.
* **DOM**: `div.NativeForward > LogInBackground + div.LogIn > div.LogIn-inner(.hasFooter) > wordmark + div.LogIn-form > div.LogIn-offset > svg.LogIn-brand[32×208] + div.LogIn-prompt{status} + div > a.LogIn-button + div.LogIn-footer{footer}`.
* **CSS** (`web_style.page.css`): `.NativeForward{height:100%}`; `.Theme-snow:not(.Theme-light) .LogIn-prompt .NativeForward, .Theme-carbon:not(.Theme-dark) .LogIn-prompt .NativeForward{margin-top:112px;white-space:nowrap}`; `.LogIn-footer .NativeForward{white-space:nowrap}` (shared with `.SharedLinkRedirect`, `.RedirectToPublicThread`).
* **Strings**: status `Opening link…` (default) / `Signing in…` (login) / `Loading version…` / `Loading branch…`; button `Open Superhuman Mail for Mac|Windows` (login, `href` = the superhuman:// URL, `target=_self`) / `Load version in Superhuman` / `Open branch in Superhuman` / `Download Superhuman Mail for Mac|Windows` (→ `https://superhuman.com/download`; Windows direct `https://download.superhuman.com/Superhuman.exe`); footer (Chrome, non-login only) `Or open in` + link `Superhuman Mail for Chrome` (→ current URL if extension installed, else `https://chromewebstore.google.com/detail/dcgcnpooblobhncpnddnhoendgbnglpn`). Telemetry `ui.native_forward {path,is_login_flow,is_branch_loading_flow,is_version_loading_flow,has_native}`.
* **Reverse direction**: shared-thread landing pages rendered *inside* the native app show a `LogIn-button` **"Open in browser"** that calls `NativeApi.openExternalURL(location.href + "#web")` — `#web` is what stops the browser from bouncing straight back. Related web copy: `Loading by version is only available in the native app.`, `Loading by branch name is only available in the native app.`, login subtext link `Want native? Download here`, `Please download and install the latest version of Superhuman Mail.` + `Download the latest version here` (native app on an outdated Chromium), `Superhuman Mail was uninstalled successfully.`
* Palette command (browser only, `!window.NativeApi`): **"Download Superhuman Mail for Windows|macOS"** (aliases `Native App`, `Desktop App`, `defaultScore 1.52`) → downloads from `appDownloadPageURL()`.

### 4.16 Notification update path (resolves open question 3)

The background bundle's `chrome.notifications` shim (`background.js:62760`) does call `NativeApi.chrome.notifications.updateNotification(id, payload)` from the calendar notification poller (`calendarNotificationPoller.updateNotification`). Because main's `UPDATE_NOTIFICATION` handler is a no-op, calendar-reminder updates (e.g. time-to-event countdown changes) are silently dropped in the desktop app — the clone should implement update as close-and-recreate preserving the id.

---

## 5. Data & API touched

* **No `/~backend/v3` endpoint is called by the shell itself.** Network from main: `GET <serverOrigin>/~backend/build/background_page.html` (background window), notification icon fetch on `serverOrigin` (web builds it with `Router.profilePhotoURL(email, name, true, !imageSupported)`), digest-link resolution `GET <serverOrigin>/aa/v1/<id>?s=…&surface=app` (credentials included, manual redirects), electron-updater feed (channel-aware), Bugsnag/Sentry (`https://sentry.io/api/321616/minidump/?sentry_key=…`), honeycomb-style profiler flush (**unconfirmed endpoint**).
* Web → shell data shapes are in the tables below; shell → web state is `SH_STATE` (§4.3), `SH_FILE_DOWNLOAD` (§4.9), `ZOOM_FACTOR_CHANGE number`, `NOTIFICATION_*`, `SH_SET_THEME` (**note:** main emits this with `ipcMain.emit`, which never reaches renderers — effectively dead), `HIDE_LINK_PREVIEW` (sent before find-in-page opens).
* Web detects native via UA (`page.js:200537`): `nativeVersion = /Superhuman(?:Development|Staging|Preprod)?\/([\d.]+)/`, `electronVersion = /Electron\/([\d.]+)/`, `isElectronNative = !!nativeVersion && /electron/i.test(UA)` (Electron's default UA carries the app name/version; no explicit `setUserAgent` in main) plus `window.NativeApi`. On bootstrap (`initializeElectronGlobals`) the web installs `window.chrome = new ElectronChromeApi()` (fake `chrome.runtime.Port`/`gcm`/`system`/`notifications` over `NativeApi.chrome`; a port whose peer is gone posts the string `"DISCONNECT"`; errors `NativeApi is unavailable`, `Attempted to use a disconnected port`) and `window.ElectronFileDownloads = new ElectronFileDownloadsApi(NativeApi.fileDownloadsPreloadApi)`. The tab bar itself parses `Superhuman/<v>` from the UA for Bugsnag (`appType: 'tabs.html'|'browserWindow.html'`, `releaseStage:'production'`, `deviceId` from localStorage).

### 5.1 `NativeApi` (foreground tabs, `contextBridge.exposeInMainWorld("NativeApi", …)`, `electron_foreground_preload.js` 7765–8160)

| Member | Signature / payload | Underlying IPC (direction R→M unless noted) |
|---|---|---|
| `assetUrls` | `{pageJs, pageCss, version}` baked at build | — |
| `chrome.gcm.*` | `startNotificationService(senderId)`, `onNotificationReceived(cb)`, `onNotificationStarted(cb)`, `onNotificationError(cb)`, `removeNotificationStartedListener()`, `removeNotificationErrorListener()`, `invalidateRegistration()` | `PUSH_RECEIVER:::*` |
| `chrome.system.{getMemory,getCpu,getDisplay,getStorage}` + `memory/cpu/display/storage.getInfo(cb)` | invoke | `GET_SYSTEM_MEMORY/CPU/DISPLAY/STORAGE` |
| `chrome.notifications.createNotification(id, payload)` | payload `{title, message, contextMessage?, iconUrl?, silent?, buttons?:[{title}]}` | `CREATE_NOTIFICATION` |
| `chrome.notifications.clearNotification(id)` / `updateNotification(id,payload)` | | `CLEAR_NOTIFICATION` / `UPDATE_NOTIFICATION` (no-op) |
| `chrome.notifications.onClick(cb(id))`, `onClose(cb(id, byUser))`, `onButtonClick(cb(id, index))` | | M→R `NOTIFICATION_CLICKED`, `NOTIFICATION_CLOSED`, `NOTIFICATION_ACTION` |
| `chrome.triggerSHConnect()` | sync → `{tabId, backgroundId, portId}` | `SH_CONNECT` (sendSync) |
| `chrome.initializePorts(portId)` | | `SH_INITIALIZE_PORTS` |
| `chrome.onSHPortDisconnect(cb(wcId, portId))`, `onSHPortPostMessage(cb(wcId, portId, msg))` | | M→R `SH_PORT_DISCONNECT`, `SH_PORT_POSTMESSAGE` (legacy) |
| `chrome.triggerSHPortPostMessage(...)`, `triggerSHPortDisconnect(...)` | legacy → once `RESET_OUT_OF_DATE_WEB_CODE` | |
| `chrome.ipcRendererSendMessage(channel, data)` | sends `{data}`; used for `NAVIGATE {userEmail, threadId?}` | `<channel>` |
| (preload internal) | `SH_TRANSFER_PORT_TO_PRELOAD {portId}` + port → `window.postMessage({messageType:'SH_TRANSFER_PORT_TO_MAIN_WORLD', portId}, origin, ports)` | M→R |
| `forceUpdate()` | → Promise<stage string> | `FORCE_UPDATE` → `FORCE_UPDATE_RESPONSE` |
| `hasPageVisibilityApi` | `true` | |
| `useUpgradeChannel(channel)` | | `USE_UPGRADE_CHANNEL` |
| `setAccount(acct)` | `{emailAddress, accountColor, theme, isDemoAccount, autocorrectEnabled}` | `SH_SET_ACCOUNT` |
| `setTabTitle(title)` | string | `SH_SET_TAB_TITLE` |
| `setCrashReporterEmail(email)` | | `SH_SET_CRASH_REPORTER_EMAIL` (→ tab bars `SH_SET_CRASH_REPORTER_EMAIL_IN_WINDOWS`) |
| `fileDownloadsPreloadApi.onDownload(cb)` | cb(update) see §4.9 | M→R `SH_FILE_DOWNLOAD` |
| `fileDownloadsPreloadApi.showItemInFolder(path)` | | `SHOW_ITEM_IN_FOLDER` |
| `fileDownloadsPreloadApi.selectDownloadsLocation(action)` | invoke `'downloads'|'desktop'|'pick'` → path | `SELECT_DOWNLOADS_LOCATION` |
| `fileDownloadsPreloadApi.triggerPickDownloadsLocation()` / `onPickDownloadsLocation(cb)` | legacy | `PICK_DOWNLOADS_LOCATION` / `…_RESPONSE` |
| `fileDownloadsPreloadApi.triggerChangeDownloadsLocation(path)` / `onChangeDownloadsLocation(cb)` / `onChangeDownloadsLocationBroadcast(cb)` / `removeDownloadsLocationBroadcastListener()` | legacy | `CHANGE_DOWNLOADS_LOCATION` / `…_RESPONSE` / `…_BROADCAST` |
| `fileDownloadsPreloadApi.triggerGetLocation()` / `onGetLocation(cb)` | → `{downloadsLocation, homePath, downloadsPath, desktopPath}` | `GET_DOWNLOADS_LOCATION` / `…_RESPONSE` |
| `fileDownloadsPreloadApi.previewFile(path, name)` / `closeFilePreview()` | Quick Look | `PREVIEW_FILE` / `CLOSE_FILE_PREVIEW` |
| `fileDownloadsPreloadApi.clearAttachmentPreviewCache()` | invoke → `{success}` | `CLEAR_ATTACHMENT_PREVIEW_CACHE` |
| `fileDownloadsPreloadApi.checkFileExists(path)` | invoke → boolean | `CHECK_FILE_EXISTS` |
| `registerIPC(method, fn)` | registers RPC handler (app-owned names only) | `RPC_ELECTRON` |
| `setWebCodeVersion(v)`, `setIPCHandlerPhase('bootstrap_started'|'app_loaded')` | diagnostics for missing-handler errors; `missingHandlerContext()` returns `{webCodeVersion, nativeAssetsVersion:'2026-11-12T05:00:37.870Z' /* baked at build */, handlerPhase}` | — |
| `setBackdropState(state)` | `{theme, isImageVisible, isSettingsVisible, isOnboardingSplashActive?, backdropUrl?, backdropStyle?}` | `SH_UPDATE_BACKDROP_STATE` |
| `setBadgeText(text)` | sends `{text}`; win32 adds `windowsImage:{status:'drawn',dataUrl,drawMs}|{status:'failed',error,drawMs}` | `SH_SET_BADGE_TEXT` |
| `getBackgroundAssetUrls()` | Promise<urls> (5 s timeout) | `GET_BACKGROUND_ASSET_URLS` → `GET_BACKGROUND_ASSET_URLS_RESPONSE (urls, error?)` |
| `heartbeatDebugStats()` | Promise<stats|null> | `HEARTBEAT_DEBUG_STATS` → `…_RESPONSE` |
| `setLoginUuid(uuid)`, `setPendingAuthProvider(provider)`, `setIsLoginScreen(bool)` | | `SET_LOGIN_UUID`, `SET_PENDING_AUTH_PROVIDER`, `SH_SET_LOGIN_SCREEN` |
| `getZoomFactor()` | `webFrame.getZoomFactor()` | — |
| `onZoomFactorChange(cb(factor))` | | M→R `ZOOM_FACTOR_CHANGE` |
| `clearCacheAndRestart()` | | `CLEAR_CACHE_AND_RESTART` |
| `onThemeChange(cb)` → unsubscribe | | M→R `SH_SET_THEME` (dead, see §5) |
| `openExternalURL(url, opts)` | `opts` = `shell.openExternal` options (`{activate}`) | `OPEN_EXTERNAL_URL` |
| `onPrint()` / `onPrintToPDF()` | Promise resolved on finish | `SH_ON_PRINT`→`SH_ON_PRINT_FINISH`; `SH_ON_PRINT_TO_PDF`→`SH_ON_PRINT_TO_PDF_FINISH`; M→R `SH_TRIGGER_PRINT`, R→M `SH_PRINT_FINISHED` |
| `buildArch`, `buildArchitecture`, `hardwareArchitecture` | from preload argv | — |
| `onHideLinkPreview(cb)` → unsubscribe | | M→R `HIDE_LINK_PREVIEW` |
| `startMemoryPoller()` | | `START_MEMORY_POLLER {}` |
| `updateAppIcon({iconName})` | | `UPDATE_APP_ICON` |
| (preload-registered RPC handlers) | `getFocusedElementInfo → {bodyClassName, activeElementType, isActiveElementContentEditable}`, `getNavigatorLanguages → string[]`, `triggerPrint → true` | `RPC_ELECTRON` |

### 5.2 `NativeApi` (background page, `electron_background_preload.js` 7730–7905)

| Member | Notes |
|---|---|
| `chrome` | same `gcm`, `system`, `notifications`, port methods as above |
| `forceUpdate()` | `FORCE_UPDATE` → `FORCE_UPDATE_RESPONSE` |
| `getFocusedTabEmail()` | invoke `GET_FOCUSED_TAB_EMAIL` → main asks active tab `getAccountEmail` (undefined on login screen) |
| `useChromeNotifications: true` | background creates notifications via `chrome.notifications` shim |
| `setCrashReporterEmail()` no-op, `onPrint()` no-op | |
| `onBackgroundPageJsReady()` | `BACKGROUND_PAGE_JS_READY {}` |
| `openExternalURL(url, opts)` | `OPEN_EXTERNAL_URL` |
| `ipcMethods` | `{GET_BACKGROUND_INTERNALS:'getBackgroundInternals'}`; `registerIPC(method, fn)` |
| `onDisconnectPort(cb)`, `clearAllDisconnectListeners()` | M→R `disconnect-port <webContentsId>` |
| `updateAppIcon(opts)` | `UPDATE_APP_ICON` |
| `onGetAssetUrls(fn)` | on `GET_ASSET_URLS requestId` → `GET_ASSET_URLS_RESPONSE requestId, fn()|null` |
| `buildArch`, `buildArchitecture`, `hardwareArchitecture` | |

### 5.3 `WindowElectronPreload` (tab bar + browserWindow docs, `electron_window_preload.js`)

On load the preload parses `key=value` argv pairs, tags crash reports `sentry[tags][process_name]=window-preload`, and writes `localStorage.deviceId` (swallowing `SecurityError`). Verified 1:1 against the 84-line file.

| Method | IPC |
|---|---|
| `onSetTabTitle(cb)` | M→R `SET_TAB_TITLE title` |
| `initializeCrashReporter(processName)` | local |
| `onSetWindowsCrashReporterEmail(cb)` | M→R `SH_SET_CRASH_REPORTER_EMAIL_IN_WINDOWS email` |
| `onSHStateChange(cb)` → unsub | M→R `SH_STATE state` |
| `onBackgroundColorChange(cb)` → unsub | M→R `BACKGROUND_COLOR hex` |
| `triggerCheckFocus()` | `CHECK_FOCUS activeElementNodeName` |
| `triggerSwitchTab(tabId)` / `triggerCloseTab(tabId)` / `triggerNewTab()` / `triggerCopyUrl(tabId)` | `SWITCH_TAB` / `CLOSE_TAB` / `NEW_TAB` / `COPY_URL` |
| `triggerFindInPage({query?, forward?, findNext?, stop?})` / `triggerShowFindInPage()` | `FIND_IN_PAGE` / `SHOW_FIND_IN_PAGE` |
| `triggerShowPopupMenu()` | `SHOW_POPUP_MENU` |
| `updateMainWindowBackgroundColor(hex)` | `SET_CURRENT_WINDOW_BACKGROUND_COLOR` → M→R `BACKGROUND_COLOR` to the BrowserWindow webContents |
| `toggleWindowMaximize()` / `toggleWindowFullscreen(isAltKey)` / `closeCurrentWindow()` / `minimizeCurrentWindow()` | `TOGGLE_WINDOW_MAXIMIZE` / `TOGGLE_WINDOW_FULLSCREEN` / `CLOSE_CURRENT_WINDOW` / `MINIMIZE_CURRENT_WINDOW` |

### 5.4 Complete `ipcMain` channel table (main side, `registerIPC` wraps all with sender-frame validation)

| Channel | Kind | Payload | Handler summary |
|---|---|---|---|
| `GET_BACKGROUND_ASSET_URLS` | on | — | forwards to background; replies `GET_BACKGROUND_ASSET_URLS_RESPONSE (urls|null, err?)` |
| `GET_ASSET_URLS_RESPONSE` | on (bg only) | `(requestId, urls)` | route to requesting tab |
| `CHECK_FOCUS` | on | `nodeName` | refocus active tab unless tab bar INPUT focused |
| `NEW_TAB` / `CLOSE_TAB` / `SWITCH_TAB` / `COPY_URL` | on | `—` / `tabId` / `tabId` / `tabId` | tab ops (from tab bar via `windowWebContents`) |
| `FIND_IN_PAGE` / `SHOW_FIND_IN_PAGE` | on | options / — | §4.4 |
| `HEARTBEAT_DEBUG_STATS` | on | — | `HEARTBEAT_DEBUG_STATS_RESPONSE stats|null` |
| `NAVIGATE` | on | `{data:{userEmail, threadId?}}` | notification click routing |
| `SH_SET_BADGE_TEXT` | on | `{text, windowsImage?}` | §4.6 |
| `SH_UPDATE_BACKDROP_STATE` | on | backdrop state | §4.14 |
| `PICK_DOWNLOADS_LOCATION` / `CHANGE_DOWNLOADS_LOCATION` / `GET_DOWNLOADS_LOCATION` | on | — / path / — | legacy downloads (§4.9) |
| `SH_SET_CRASH_REPORTER_EMAIL` | on | email | crash reporter + tab bars |
| `SH_SET_ACCOUNT` | on | account | all windows `setAccount`, autocorrect |
| `SH_SET_TAB_TITLE` / `SET_LOGIN_UUID` / `SET_PENDING_AUTH_PROVIDER` / `SH_SET_LOGIN_SCREEN` | on | string / uuid / provider / bool | tag sender tab |
| `CLEAR_CACHE_AND_RESTART` / `RESET_OUT_OF_DATE_WEB_CODE` | on | — | §4.14 |
| `SHOW_POPUP_MENU` | on | — | menu at (20,25) |
| `SHOW_ITEM_IN_FOLDER` | on | path | `shell.showItemInFolder` |
| `SH_ON_PRINT` / `SH_ON_PRINT_TO_PDF` | on | — | §4.10 |
| `SH_PRINT_FINISHED` | on (ad hoc) | — | resolves print wait |
| `SET_CURRENT_WINDOW_BACKGROUND_COLOR` | on | hex | → `BACKGROUND_COLOR` |
| `PREVIEW_FILE` / `CLOSE_FILE_PREVIEW` | on | `(path,name)` / — | Quick Look |
| `TOGGLE_WINDOW_MAXIMIZE` / `TOGGLE_WINDOW_FULLSCREEN` / `CLOSE_CURRENT_WINDOW` / `MINIMIZE_CURRENT_WINDOW` | on | — / `isAltKey` / — / — | window controls (alt+fullscreen = maximize toggle) |
| `OPEN_EXTERNAL_URL` | on | `(url, opts)` | trusted schemes only |
| `START_MEMORY_POLLER` / `UPDATE_APP_ICON` | on | `{}` / `{iconName}` | |
| `CREATE_NOTIFICATION` / `CLEAR_NOTIFICATION` / `UPDATE_NOTIFICATION` | on | `(id,payload)` / `id` / `(id,payload)` | §4.7 |
| `FORCE_UPDATE` / `USE_UPGRADE_CHANNEL` | on | — / channel | §4.11 |
| `SH_INITIALIZE_PORTS` / `SH_CONNECT` | on / sendSync | portId / — | §4.12 |
| `BACKGROUND_PAGE_JS_READY` | on | `{}` | marks background ready |
| `RPC_ELECTRON` | on | request/response envelope | §4.13 |
| `SELECT_DOWNLOADS_LOCATION` | handle | `'downloads'|'desktop'|'pick'` | returns path or throws |
| `GET_FOCUSED_TAB_EMAIL` | handle | — | string|undefined |
| `GET_SYSTEM_MEMORY` / `GET_SYSTEM_CPU` / `GET_SYSTEM_DISPLAY` / `GET_SYSTEM_STORAGE` | handle | — | systeminformation |
| `CLEAR_ATTACHMENT_PREVIEW_CACHE` / `CHECK_FILE_EXISTS` | handle | — / path | `{success}` / boolean |
| `PUSH_RECEIVER:::*` | (library) | | electron-push-receiver |

Main → renderer channels not listed above: `SH_STATE`, `SET_TAB_TITLE`, `BACKGROUND_COLOR`, `SH_SET_CRASH_REPORTER_EMAIL_IN_WINDOWS`, `SH_FILE_DOWNLOAD`, `ZOOM_FACTOR_CHANGE`, `HIDE_LINK_PREVIEW`, `SH_TRIGGER_PRINT`, `SH_ON_PRINT_FINISH`, `SH_ON_PRINT_TO_PDF_FINISH`, `NOTIFICATION_CLICKED/ACTION/CLOSED`, `FORCE_UPDATE_RESPONSE`, `SH_PORT_DISCONNECT`, `SH_TRANSFER_PORT_TO_PRELOAD` (postMessage with port), `GET_ASSET_URLS`, `disconnect-port`, `CHANGE_DOWNLOADS_LOCATION_BROADCAST`, `*_RESPONSE`.

---

## 6. Strings (exact)

| Context | Text |
|---|---|
| Window title / default tab title | `Superhuman` |
| HTML titles | `Superhuman Tabs` (tabs.html), `Superhuman` (browserWindow.html) |
| Taskbar overlay description | `New Notifications` |
| Menu | `File`, `New Tab`, `New Window`, `Close Window`, `Close Tab`, `Print`, `Edit`, `Enable Autocorrect`, `View`, `Reload`, `Toggle Full Screen`, `Toggle Foreground Developer Tools`, `Toggle Background Developer Tools`, `Toggle Tabs Developer Tools`, `Toggle Window Developer Tools`, `Next Tab`, `Previous Tab`, `Help`, `Learn More`, `Clear Cache and Restart`, `Set as Default Email Client`, `Quit Superhuman` |
| Updater menu | `Checking for Updates…`, `Update Available. Starting Download`, `Downloading Update…`, `Preparing to Install…`, `Install Update and Restart`, `Restarting…`, `Check for Updates…` |
| Clear cache dialog | message `Are you sure?`; detail `This will sign you out from Superhuman, delete all local data, and restart it.`; buttons `Cancel`, `Yes` |
| Updater dialogs/notifications | `Failed to update` / `An error occurred while updating.` / `OK`; `Update available!` / `Ready to download Superhuman {v}.` or `Downloading Superhuman {v}.` / `Download`, `Not now`; `Superhuman is up to date` / `You're using the latest and greatest!` / `OK`; `Update ready!` / `Restart to start using Superhuman {v}.` / `Install and Restart`, `Not now` |
| Updater errors | `Not connected to the Internet. Unable to update.`; `Could not connect to the update server.`; `Connection lost while updating. Please try again.`; `An update is already in progress. Quit and reopen Superhuman to complete it.`; `Unable to update` + `Superhuman needs to be restarted to complete an update` (button `Restart`); `Unable to update` + `Your disk is almost full. Please free up some space and try again.`; `Unable to update` + `Superhuman does not have the file permissions needed to update.`; suffix `\n\nThis prevents a required update.` (force mode) |
| Startup disk full | `Unable to start the application` / `Your disk is almost full. Please free up some space and try again.` |
| Background crash loop | title `Superhuman Background Process Error`; message `The background process has crashed repeatedly.`; detail `Superhuman needs to quit. Please try:\n\n1. Restart Superhuman\n2. If the problem persists, quit Superhuman and delete this folder:\n   {cachePath}\n3. Contact support if the issue continues\n\nError: {type} ({n} attempts)`; button `Quit Superhuman` |
| Move to Applications | message `Move to Applications`; detail `Would you like to move Superhuman to the Applications folder?` + optional `\nIt is currently in your Downloads folder.` / `\nIt is currently on your Desktop.`; buttons `Move to Applications`, `Do Not Move`; non-writable variant detail `Superhuman needs to be in the Applications folder to run.` buttons `Move to Applications`, `Cancel` |
| Downloads picker | button label `Select`; save-as dialog `Save as PDF`, filter `PDF Files`; error `Cannot save downloads inside the app install folder`, `Invalid downloads location action` |
| Context menu | `Copy Link`, `Copy Email Address`, `Open Link`, `Copy Image`, `Copy Image URL`, `Add to Dictionary`, `Look Up "{text…}"`, `Search with Google`, `Cut`, `Copy`, `Paste`, `Inspect Element` |
| Web-side native handoff (`NativeForward`) | `Opening link…`, `Signing in…`, `Loading version…`, `Loading branch…`, `Open Superhuman Mail for Mac`/`…for Windows`, `Load version in Superhuman`, `Open branch in Superhuman`, `Download Superhuman Mail for Mac`/`…for Windows`, `Or open in` + `Superhuman Mail for Chrome`, `Open in browser`, `Want native? Download here`, `Superhuman Mail was uninstalled successfully.`, `Loading by version is only available in the native app.`, `Loading by branch name is only available in the native app.` |
| Web-side palette commands | `Download Settings` (`Download Destination`, `Download Folder`, `Download Location`), `Check for Updates` (`Update Superhuman`, `Upgrade Version`), `Download Superhuman Mail for Windows`/`…for macOS` (`Native App`, `Desktop App`), `Developer: Clear Attachment Preview Cache` (`Cache Cleared`, `Error`), `Developer: Toggle Theme (Carbon/Snow)`, `Developer: Toggle Theme Same Tone (Light/Snow, Dark/Carbon)` |
| Web-side download failures | `Download failed: not allowed to save to the selected download folder`, `Download failed: disk or drive not available`, `Download failed: disk space insufficient`, `Download failed: security software may have blocked the download`, `Download failed: could not save file`, `Download failed: invalid save location`, `Could not save the download folder`, `Choose where to download attachments.`, `Download attachments to:` |
| Web-side errors | `NativeApi is unavailable`, `NativeApi.chrome.initializePorts is unavailable`, `Attempted to use a disconnected port` |
| Web-side related | settings header `Downloads`, options `Downloads`, `Desktop`, `Other…`; alert `Could not change download folder` / `Your download folder could not be changed. Please try again.`; tooltip `Link copied to clipboard. Hit ⌃/ to do this instantly!`; palette `Print` (⌘P), `Save as PDF` (aliases `Print to PDF`, `Save to PDF`, `Export to PDF`); OAuth popup name `Authorization`; reserved-filename prefix `Superhuman – ` |

---

## 7. Implementation notes for the clone

1. **Topology first.** Build `Main`, `Window` (one `BrowserWindow` + tab-bar `WebContentsView`/`BrowserView` + N tab views), `PortHost`, `WindowState`, `Updater`, `Notifications` as separate modules exactly as above; keep channel names so the web client's `NativeApi` contract is unchanged. Prefer `WebContentsView` on current Electron but keep the "exactly two attached views, tab bar on top" invariant and name views `'tabBar'`/`'tab'`.
2. **Frameless window.** `titleBarStyle:'hidden'` + `setWindowButtonVisibility(false)` on macOS; draw controls in the tab bar. The draggable region comes from the *BrowserWindow's own* document (`browserWindow.html`, an invisible copy of the bar with `-webkit-app-region:drag`); the visible bar view must set `no-drag` on every interactive element (`.Tabs-item`, controls, `.FindInPage.isVisible`).
3. **Tab geometry.** Tab views are full-window (`y:0`) and the web app offsets itself with `--native-tabbar-height` (41px / zoom). Tab bar is 41px tall, the `.TabBar` div is 40px + 1px border. Window min 780×300.
4. **Theme flash prevention.** Compute tab background colour from `accountThemeSetting` (`#27292D` carbon, `#292827` dark, `#FFFFFF` otherwise, `auto` via `nativeTheme`) at view creation and on every switch; new tabs inherit the active tab's theme setting; the tab bar drives `.App` classes from `backdropState`.
5. **Shortcuts.** Implement the `before-input-event` matcher (key, not code; case-insensitive) rather than `globalShortcut`; register the menu accelerators in the application menu. Zoom must be intercepted in main (Electron's zoom roles would zoom whatever view has focus, including the tab bar).
6. **State save.** Debounce 100 ms; flush synchronously on `before-quit`; never save while force-quitting for update (`isRestarting`). Validate against current displays on load.
7. **Ports.** Use `MessageChannelMain` and `webContents.postMessage(channel, {portId}, [port])`; preload forwards with `window.postMessage(…, origin, ports)`. Queue initializations until the background exists; send `SH_PORT_DISCONNECT`/`disconnect-port` on crashes/navigation.
8. **Security.** Validate IPC senders by `event.senderFrame === sender.mainFrame` and origin; restrict `shell.openExternal` to `ftp: http: https: mailto: superhuman: tel:`; deny `window.open` except OAuth allow-list; never let downloads land inside the install tree; serve shell assets from a privileged custom scheme with a strict CSP.
9. **Notifications on Windows with buttons** require `toastXml` and deep-link round-tripping (`<scheme>://notificationEvent/...`), so the app must be the registered protocol handler.
10. **Fonts.** Tab bar uses the system stack at 16px base (`.8em` = 12.8px tabs, 13px find input). The Windows badge font `"Superhuman Taskbar Fallback"` is **not declared anywhere** (no `@font-face` in `web_style.page.css`, nothing in the preload or `dist/`), so the 16×16 canvas silently renders with the default sans-serif — use any system sans.

---

## 8. Open questions

1. **Resolved — Electron 45.** Two comments in `electron_main.js` (8816 "Electron 45's preferred timer APIs", 10146 "update to `isAsyncEncryptionAvailable` with electron 46") pin the runtime to 45.x. Exact patch level is not recoverable from the asar.
2. **Resolved — drop `onThemeChange`.** `SH_SET_THEME` is emitted via `ipcMain.emit` and never reaches a renderer, and no code in `page.js`/`background.js` calls `NativeApi.onThemeChange` (the only `_onThemeChange` hits are an unrelated React settings control). The clone can omit it.
3. **Resolved — implement `UPDATE_NOTIFICATION`.** The background's `chrome.notifications.update` shim *is* called by the calendar notification poller (§4.16); today those updates are lost. Implement as close-and-recreate with the same id.
4. **Resolved — `.Tabs` margins are fine at any DPI.** CSS px in Electron are device-independent; macOS controls occupy `12 + 3×12 + 2×8 = 64px` (+8 trailing margin) → 75px; Windows `MenuButton` 40px → 129px leaves `3×40 = 120px` on the right for the controls + 9px gap. No scaling logic exists or is needed.
5. `_onProcessGone` reloads via `setTimeout(0)` without any attempt counter (only the background page has the `[0,5,10,30,60]s` back-off and 5-attempt cap) — add a cap in the clone.
6. `HeartbeatDebugStats`, `NativeMemoryPoller`, `SessionHealth`, `Profiler` are telemetry only (Honeycomb-style `measure(...)`); the destination endpoint was not confirmed and is out of scope.
7. **Resolved — colour sources.** CSS legacy fills (pastels) are used for the tab dot in snow/carbon/zero; the origin CSS fills are byte-identical to the `Wi` canvas map, so for light/dark/originZero the dot and the drawn favicon/calendar glyph agree; only the legacy `Mi` canvas map differs from the legacy CSS. Use CSS values for the dot, `Mi`/`Wi` for canvases.
8. The `isDemoAccount` tab-strip hiding and `/demo@superhuman.com` menu gating relate to Superhuman's demo mode; likely unnecessary for a personal clone.
9. **New.** Windows zoom matcher fires on key-up as well as key-down (§4.4) — probable upstream bug; clone should require `type==='keyDown'`.
10. **New.** `⌘G`/`⌘F` inside the find box test `metaKey` only (§4.4); decide whether the clone should also accept `ctrlKey` on Windows.

---

## Review log

**Scope.** Second-pass skeptical review of every concrete value in this spec against `_extracted/pretty/electron_main.js`, `electron_index.js`, `electron_foreground_preload.js`, `electron_background_preload.js`, `electron_window_preload.js`, `app/package.json`, the web bundle (`page.js`, `background.js`, `web_style.page.css`) and the three indices.

**Claims checked (60), all located in source:** BrowserWindow options (`minWidth 780`, `minHeight 300`, `backgroundColor '#00000000'`, `titleBarStyle 'hidden'`, `setWindowButtonVisibility(false)`, no `trafficLightPosition`/`vibrancy`); default geometry 1280×800@22,22 and restore defaults 1024×768@22,22; `TAB_BAR_HEIGHT 41`, `MAX_ZOOM_LEVEL 3`, `MAX_TABS_PER_WINDOW 20`; theme colours `#27292D`/`#292827`/`#FFFFFF` and `auto`/`origin-auto` resolution; every rule in the five CSS sheets (`*` font stack, `.TabBar`, `.Tabs` 75/129px, `.Tabs-item`, `.Tabs-tab-active min-width:125px`, `.Tabs-tab-icons-1/2` masks, `.Tabs-item>svg` fills/hover, `.Tabs-add`, all 24 account-indicator fills, `.FindInPage*`, `.Mac-WindowControl*` incl. `#ef6c60/#f7bf50/#61c857` and gray `#838488/#8e8e92/#999`, `.Windows-WindowControl*` incl. `#f67b7b`, `.MenuButton`); calendar-day canvas (32×32, r=4, `fillRect(3.5,8,25,20.5)`, `rgba(14,14,14,1)`, `500 20px|17px`, centre `(16, 8+10.25+0.5)`); all SVG sizes/viewBoxes; `navigator.platform.startsWith("Win")`; `osAccentColor === -1` → `grayControls`; `Tabs-tab-icons-N` formula; calendar-tab detection; `.Tabs` hidden on demo/onboarding; double-click targets `App|TabBar|Tabs`; full menu tree incl. `Ctrl+Command+F`/`F11`, `Alt+Command+I`/`Ctrl+Shift+I`, `Ctrl+Q`, `visible:!isDemoActive` gating, `https://www.superhuman.com/`; all 14 local shortcuts incl. the `CmdOrCtrl+1…9` loop; zoom matcher; popup menu `{x:20,y:25}`; back-off `[0,5,10,30,60]`; RPC `5000 ms`/`60 s`/error codes; loopback `17654`; `ipcMain.emit('SH_SET_THEME')`; 7 updater menu labels; notification mapping (`contextMessage→subtitle`, `&dark=true`, `toastXml` `ToastGeneric` + `superhuman://notificationEvent/...`, 10 s fetch, `redirect:'error'`); downloads (`buttonLabel 'Select'`, `SuperhumanAttachmentPreviewCache`, `#drag`, `-preview`, three `errorType`s, both error strings); print (`' • Superhuman'` strip, `Save as PDF`, `PDF Files`, `Superhuman – ` prefix, reserved names); CSP directive list; `WindowState` events + 100 ms debounce; find-box keys; `WindowElectronPreload` (18 methods, 1:1); foreground `NativeApi` (all listed members present) and background `NativeApi`; the complete `ipcMain` send/invoke maps (32 + 8 channels) and all 25 main→renderer channels; `TRUSTED_PROTOCOLS`; `OAUTH_URLS_PREFIXES`; `OAUTH_TITLE` match on `frameName || getTitle()`; `truncateString`; `webCodeResetAt` one-day window; `app.dock?.setBadge` / `setOverlayIcon(..., 'New Notifications')`; Windows badge canvas maths; dialog strings (clear-cache, Move to Applications ×2, background crash); all updater alert strings; web tab-title formats; `DEFAULT_NATIVE_TAB_BAR_HEIGHT 41` + `--native-tabbar-height`; OAuth popup 500×750; HubSpot `/${email}${path}` + `encodeURIComponent('&loginUuid=…')`; Zoom `&amp;` unescape; `package.json` dependency versions.

**Corrections made (12):** (1) Electron version is now *confirmed* 45, not "≈45 unconfirmed". (2) `Tabs-tab-active` requires `isActive && isFocused` — a blurred window has no highlighted tab (§2, §4.3). (3) Tab-bar-reported window bg: `dark → #292827` overrides the image/login `#27292D` case, not the other way round (§3.1). (4) `CHECK_FOCUS` is sent on window *focus* (+10 ms) and find-input blur, never on window blur (§4.4). (5) Find-box `⌘G`/`⌘F` are `metaKey`-only (§4.4). (6) Windows zoom branch lacks a `keyDown` filter (§4.4). (7) `Look Up` truncation is word-extended 25 chars, not a hard ≤25 (§4.5). (8) OAuth popup: exact `centeredPopup` features + a 500×600 legacy path + origin check (§4.8). (9) Middle-click close is only bound when >1 tab (§2, §4.3). (10) 🚀/💎 title prefix is dead on the web side (§4.3). (11) Account indicator also omitted when `accountColor` is empty; carries `fill="#000"` (§2). (12) Exact carbon hover fill `hsl(216,7.614213198%,81.3725490196%)` (§3.2).

**Gaps filled:** new §4.15 `NativeForward` (browser→`superhuman://` handoff: decision logic, URL construction, hidden-iframe launcher, dev handoff, DOM, 3 CSS rules, all strings, `#app`/`#web` overrides, "Open in browser" reverse path, "Download Superhuman Mail for …" palette command); new §4.16 notification-update path; web `errorType→string` table and legacy promise-queued location flow (§4.9); Download Settings palette command + dialog copy + Clear Attachment Preview Cache command (§4.9); `ErrorAlertTracker` 5-day limiter, `FORCE_AUTOMATIC_UPGRADE 1038.0.25` 24 h policy, canary channel, and the web `startUpgrade` semantics/alerts (§4.11); web-side key combos that neighbour the shell's (`ctrl+alt+N`, `ctrl+0`/`alt+shift+0`, `ctrl+t`, `ctrl+shift+t`) (§4.4); exact UA regexes, `window.chrome`/`window.ElectronFileDownloads` globals, `"DISCONNECT"` sentinel (§5); `nativeAssetsVersion` (§5.1); window-preload localStorage/crash tag (§5.3); span `key=tab-title-<day>` remount trick (§2); browser `document.title` ` • ` format (§4.3); four new string rows (§6); `"Superhuman Taskbar Fallback"` confirmed undeclared (§7.10). Of `index/css_classes.txt` only `NativeForward` belongs to this subsystem (the tab-bar classes live in `electron_index.js`, not the web CSS, and were already fully enumerated; `Notification*`/`DownloadMobile`/`Install-prompt*` are web in-app UI covered elsewhere).

**Remaining open questions:** items 5, 6, 8, 9, 10 in §8 (crash-loop cap, telemetry endpoint, demo-mode relevance, Windows zoom key-up, Windows find-box modifiers). Exact Electron patch level and the `electron` devDependency version string are not recoverable from the asar.
