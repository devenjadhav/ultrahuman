# Ultrahuman desktop shell

Electron 45.4.1 hosts the mail renderer in a full-window WebContentsView per tab. A transparent WebContentsView above the mail view owns the 41 px account strip. Compose windows have their own renderer and system title bar. Each renderer is sandboxed, uses context isolation, and receives a purpose-specific preload.

## Run and build

From the repository root with Node 22.12 or newer in the 22.x series:

```sh
npm install
npm run dev -w @ultrahuman/desktop
ULTRAHUMAN_WEB_URL=http://localhost:5173 npm run dev -w @ultrahuman/desktop
npm run build -w @ultrahuman/desktop
npm run typecheck -w @ultrahuman/desktop
npm test -w @ultrahuman/desktop
xvfb-run -a npm run smoke -w @ultrahuman/desktop
```

The first dev command loads the bundled placeholder. The second expects the web dev server to be running. Setting the URL to `1` selects localhost:5173. The web view includes the area underneath the strip. Use the preload-set CSS variable `--native-tabbar-height` in desktop mail layout. It follows round(41 / zoom) and is zero in popouts (`?compose=1`). Mail views share origin storage. Select the mailbox using `await NativeApi.getAccount()` or the initial `accountId` query parameter. A new blank tab should offer account selection or sign-in. After connecting, call `setAccount`. Register `onDeepLink` early. Its queue also covers links received before page load or component mount.

The native code lives in `src/main.ts`, `window.ts`, `files.ts`, and `server.ts`. esbuild emits separate main, sandboxed preload, chrome and placeholder bundles to `dist/`. The root lockfile belongs to workspace integration. This branch adds dependencies in the desktop manifest only. Refresh the root lockfile with npm install when merging before using npm ci.

### Packaging

```sh
npm run pack -w @ultrahuman/desktop
npm run dist -w @ultrahuman/desktop -- --linux
npm run dist -w @ultrahuman/desktop -- --mac
npm run dist -w @ultrahuman/desktop -- --win
```

Products land in `apps/desktop/release/`. electron-builder generates macOS arm64 and x64 DMGs with Productivity category and both mailto and ultrahuman URL schemes. Linux uses AppImage and scheme MIME registrations. Windows uses NSIS. The application menu lets the user choose Ultrahuman as their default mail client. Release signing uses electron-builder's credential environment variables. Notarization is disabled in the supplied config. Publication is disabled by the dist script.

For a self-contained build, build the sync workspace first so `apps/server/dist/index.js` exists. On the target OS and architecture, the afterPack hook copies Node 22, the compiled service and its production dependency closure to `resources/server`. SQLite stays on the Node ABI. `ULTRAHUMAN_SERVER_SOURCE` can select a built server workspace at another absolute path. If the checkout contains only the server skeleton, the package runs with an external service. For cross-building, set `ULTRAHUMAN_SERVER_BUNDLE` to a staged directory containing `dist/index.js`, package.json, node_modules and `bin/node` (Windows uses node.exe). The path can contain `{platform}` and `{arch}` to select separate bundles for the two Mac targets.

### Server lifecycle

The default service is `http://127.0.0.1:7777`. `ULTRAHUMAN_PORT` changes the port. The supervisor probes `/api/health`. It attaches to a healthy listener, waits if an unrelated process occupies the port, and spawns the local server only on a free port. It prefers the compiled entry, then the workspace dev script in development. Health failures and owned child exits trigger retries from 500 ms to 30 seconds. The ready URL call waits up to 10 seconds per invocation and can be retried. Quit stops the owned process tree. A server started elsewhere continues running. `ULTRAHUMAN_SERVER_DIR` and `ULTRAHUMAN_NODE` override the service directory and executable at runtime.

On first launch a healthy service's `GET /api/accounts` seeds the window in account position order. Subsequently `userData/desktop-session.json` restores window geometry, maximized/fullscreen state, zoom, up to 20 tab identities, ordering, selection and theme. Writes use temp-file rename. Closing a popout leaves the regular session intact. Compose contents and mailbox data belong to the web app and service.

## Mail renderer API

Import the **type** `NativeApi` from `apps/desktop/src/native-api.ts`. Browser-only builds can declare `Window.NativeApi?: NativeApi`. Calls below are promises except properties and event subscriptions. Each subscription returns an unsubscribe function. Privileged handlers verify the sender's registered account view, main frame and configured origin. The API exposes neither ipcRenderer nor generic channel dispatch.

| Method or property | IPC channel | Arguments and result |
|---|---|---|
| isNative, platform, version | Preload constants | true, process platform, desktop package version |
| getServerBaseUrl | GET_SERVER_BASE_URL | No args → healthy loopback HTTP origin |
| getAccount | GET_ACCOUNT | No args → {id,email,color?} or null |
| setAccount | SH_SET_ACCOUNT | {id,email,color?} → bind current view |
| setTabTitle | SH_SET_TAB_TITLE | Title string, including renderer-formatted unread count |
| setBadge | SH_SET_BADGE_TEXT | Text plus internally generated Windows overlay PNG. Empty text clears the badge. Focus and selection determine which tab supplies the badge. |
| setTheme | SH_SET_THEME | snow, carbon, light, dark, auto (snow/carbon), origin-auto or system (light/dark) |
| setBackdropState | SH_UPDATE_BACKDROP_STATE | {theme?,isImageVisible?,isOnboardingSplashActive?} |
| createNotification | CREATE_NOTIFICATION | {id,title,body,accountId,threadId,actions?:string[]} |
| updateNotification | UPDATE_NOTIFICATION | Replacement notice with the same id in the same tab |
| clearNotification | CLEAR_NOTIFICATION | Notification id scoped to the calling tab |
| onNotificationClick | NOTIFICATION_CLICKED | {id,accountId,threadId} after window focus and account selection |
| onNotificationAction | NOTIFICATION_ACTION | Same fields plus zero-based action index. Native action availability follows the OS. |
| onNotificationClosed | NOTIFICATION_CLOSED | {id,accountId,threadId} |
| openExternal | OPEN_EXTERNAL_URL | URL string. HTTP(S), FTP and tel open through the OS. Compose/thread URLs route locally. |
| previewFile | PREVIEW_FILE | Absolute path, optional display name. Quick Look on macOS and reveal elsewhere. |
| showItemInFolder | SHOW_ITEM_IN_FOLDER | Absolute completed download path → reveal in system file manager |
| getDownloadsLocation | GET_DOWNLOADS_LOCATION | No args → current directory |
| pickDownloadsLocation | SELECT_DOWNLOADS_LOCATION | No args → selected absolute directory or null on cancel |
| changeDownloadsLocation | CHANGE_DOWNLOADS_LOCATION | Directory from the picker, current directory or OS Downloads directory |
| onDownload | SH_FILE_DOWNLOAD | {filename,received,total,state,path?}. Completed downloads also offer an OS reveal action. |
| print | SH_ON_PRINT | No args → print dialog for this view. The File menu sends SH_TRIGGER_PRINT to the active preload. |
| printToPdf | SH_ON_PRINT_TO_PDF | No args → save dialog and output path, or null on cancel |
| setZoom / getZoom | SET_ZOOM_FACTOR / GET_ZOOM_FACTOR | Factor clamped to Chromium zoom levels −3…3 / current window factor |
| onZoomChange | ZOOM_FACTOR_CHANGE | Updated numeric factor |
| setSpellcheckLanguages | SET_SPELLCHECK_LANGUAGES | Array of available Chromium language tags. macOS uses the system spelling languages. |
| setLoginUuid / setPendingAuthProvider | SET_LOGIN_UUID / SET_PENDING_AUTH_PROVIDER | String or null to clear. OAuth loopback and token exchange belong to the sync service. |
| popOutCompose | POP_OUT_COMPOSE | Optional Compose object → new window for the calling account |
| onDeepLink | DEEP_LINK | Compose {type,to[],cc[],bcc[],subject,body,accountId?} or thread {type,threadId,accountId?} |
| onPowerEvent | POWER_EVENT | suspend, resume, online or offline |
| onKeyboardShortcuts | KEYBOARD_SHORTCUTS | Help menu request to open renderer shortcut help |
| getSystemInfo | GET_SYSTEM_INFO | {platform,arch,memoryBytes,cpuCount,scaleFactor} |
| getSystemMemory / getSystemCpu | GET_SYSTEM_MEMORY / GET_SYSTEM_CPU | Total/free bytes / OS logical CPU descriptions |
| getSystemDisplay / getSystemStorage | GET_SYSTEM_DISPLAY / GET_SYSTEM_STORAGE | Display descriptors / filesystem block statistics for userData |

Supported link forms include `mailto:a@example.org,b@example.org?cc=c@example.org&subject=Hello&body=Line%201%0D%0ALine%202`, `ultrahuman://compose?to=a@example.org&accountId=work`, `ultrahuman://thread/work/thread-id` and `ultrahuman://thread/thread-id?accountId=work`. Clicks and notification actions route back to the originating account and emit a thread deep link. Notification updates suppress stale callbacks. Incoming URLs use the single-instance lock, second-instance command line and macOS open-url event.

## Application menu and keyboard handling

Mod means Command on macOS and Control elsewhere.

| Menu | Contents in order |
|---|---|
| Ultrahuman (macOS) | About, Check for Updates, Set as Default Email Client, Services, Hide, Hide Others, Show All, Quit |
| File | New Tab (Mod+T), New Window (Mod+N), Compose (Mod+Shift+N), Close Window (Mod+Shift+W), Close Tab (Mod+W), Print (Mod+P), Save as PDF. Quit on Linux and Windows (Ctrl+Q). |
| Edit | Undo, Redo, Cut, Copy, Paste, Paste and Match Style (Mod+Shift+V), Select All, Enable Autocorrect |
| View | Reload (Mod+R), Toggle Full Screen (Ctrl+Cmd+F or F11), Actual Size, Zoom In, Zoom Out, Toggle Foreground Developer Tools (Alt+Cmd+I or Ctrl+Shift+I), Background Developer Tools (disabled), Tabs Developer Tools, Window Developer Tools |
| Window | Next Tab (Mod+Shift+]), Previous Tab (Mod+Shift+[), Minimize. macOS also has Close and Bring All to Front. |
| Help | Learn More, Keyboard Shortcuts, Clear Cache and Restart. On Linux and Windows also Check for Updates, Set as Default Email Client and About. |

The account view and strip handle Ctrl+Tab / Ctrl+Shift+Tab, Mod+1…9, Mod+Alt+Left/Right, reopen last closed tab with Mod+Shift+T, Find with Mod+F, next/previous match with Mod+G / Mod+Shift+G, and browser back/forward with Mod+brackets or arrows. A tab can be dragged onto a sibling to reorder. Middle click closes a tab when multiple are open. The final close exits the window. The context menu uses the clicked view for spelling suggestions, add to dictionary, clipboard operations, open/copy link or email, copy/save image, macOS dictionary lookup, web search, and development inspection.

Set `ULTRAHUMAN_UPDATE_URL` when building to generate generic-provider update metadata and macOS ZIPs alongside the DMGs. Set it at runtime to enable launch and menu checks for a packaged app. Feed hosting, release metadata, signed updates, and publishing credentials are deployment inputs.

## Fidelity and scope

The parallel app-shell-layout spec (sections 2.1, 3.15, 4.1 and 4.13) confirmed the full-window overlay, theme colors and zoom-compensated strip height. The extracted desktop 1045.0.0 main process, foreground/background/window preloads and native strip renderer supplied the reference. The implementation uses the initial 1280 × 800 bounds at (22,22), 780 × 300 minimum, 40 px strip and its 1 px offset, 24 px tabs, 75/129 px side insets, 8 px gaps, 125 px active minimum, and 8 px account indicator. The selected backdrop sets the native window color to white, carbon #27292D or Origin dark #292827. Image backdrops allow the mail surface to show through the strip. The macOS shell uses hiddenInset with hidden system buttons and drawn 12 px controls at (12,14), as the extracted app draws its own controls. Linux retains its system title bar. Windows has custom caption controls. The reference uses a hidden title bar and two copies of its UI for historic BrowserView drag handling. This build has one interactive strip over a lightweight window backing page.

Compose and shortcut-help content, thread print styling, unread title formatting, account authentication, and mailbox events are renderer/service responsibilities. Native button glyphs, focus transitions and OS-specific colors have not had pixel-diff verification on macOS or Windows. Calendar-day favicon rendering, proprietary background pages, push receiver, demo mode, telemetry and crash reporting (Bugsnag/Sentry) are omitted. Local notification creation comes from the service event stream through the web renderer. Clear Cache and Restart clears Chromium's cache and preserves the SQLite mailbox. No shared core type changes.

## Verification

Vitest covers tab selection/order/restoration, keyboard cycling, deep-link decoding, external scheme checks, platform menu actions, notification replacement/owner routing and supervisor adoption, port contention, health, backoff and shutdown. The Xvfb smoke starts a child service on an ephemeral port and an isolated profile, drives real renderer and chrome IPC, adds/selects tabs, updates a title, opens a thread link, captures the strip in `.smoke/tab-bar.png`, checks persisted tabs, and verifies the child port closes.

The Linux development build was also run against the separately built sync-engine workspace with an empty temporary mailbox. A Linux x64 AppImage was built with that server and its native SQLite dependency, and its unpacked executable passed the same smoke with the bundled Node runtime. Use `ULTRAHUMAN_SMOKE_SERVER_DIR` to use an existing compiled service in the smoke, or `ULTRAHUMAN_SMOKE_BINARY` for a packaged executable containing its service. DMG/NSIS installation, OS handler registration, interactive print dialogs, Quick Look, notification delivery/actions on a logged-in desktop and signed update delivery require platform acceptance testing.

The final Linux x64 AppImage itself passed the Xvfb smoke via AppImage extract-and-run with its bundled service. The final check found 01-app-shell-layout.md in the main checkout. The parallel 14-electron-shell.md had not appeared, so shell-specific fidelity was checked against the extracted bundles directly.
