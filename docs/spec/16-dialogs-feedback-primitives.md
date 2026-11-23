# 16 — Dialogs & Feedback Primitives

Source of truth: Superhuman web build `38dcdc18d91b0a52a609` (2026-11-20). CSS line refs are into
`_extracted/pretty/web_style.page.css`; JS line refs are into `_extracted/pretty/web_38dcdc18d91b0a52a609.page.js`.
Anything marked **(unconfirmed)** was not found in source and is inferred from public docs or behavior.

## 1. Purpose & scope

This spec covers every reusable surface Ultrahuman uses to interrupt, inform, or prompt the user, plus the low-level
primitives they are built from:

| Group | Components in scope |
|---|---|
| Layering | `Layer`/`LayerTarget` portals, `Overlay` (+`Overlay-backdrop`), `DialogOverlay` controller, `Tethered`/`HoverTrigger`/`HoverOverIntent`, z-index conventions |
| Modal surfaces | `Dialog` (all 150 class variants grouped), `Alert`/`AlertController`, `Dialog-offline`, `origin-modal-*` |
| Toasts | `Notification`/`NotificationsStack`/`NotificationBarController` (bottom-left toasts with Undo), `AchievementNotification`, `HintTooltip` (keyboard tip toast), `origin-toast` |
| Banners | `MessageBar` (top status bar: offline/billing/quick-tips/AI disclaimer), `RightPane-nudge`/`Nudge-*` |
| Hints | `Tooltip`/`Tooltip-inner`, `Key`/`Key-inner`, `KeyCode`, `KeyHint`, `origin-tooltip` |
| Menus/lists | `Dropdown`, `GenericDropdown`, `DropdownSelector`, `GenericList`, `origin-menu-*` |
| Cards | `PrimaryOption`/`SecondaryOption` (plan picker), `StatisticCard` |
| Buttons | `Dialog-action`/`Alert-action`/`Dialog-button`, `origin-button-*` variants and states |
| Inputs | `Dialog-input`, `Checkbox`, `SolidCheckbox`, `RowCheckbox`, `RadioButton`, `CssRadioButton`, `Dialog-radio-svg`, `SliderContainer.switch`, `origin-checkbox/radio/switch/text-field/select` |
| Loading | `Loading-skeleton`, `Dialog-loading-spinner`, `PageLoadingSpinner`, `Animated-checkmark`, `ProgressRing`, `origin-circular-loader`, `origin-skeleton-*` |
| Motion | all shared `@keyframes`, transition/easing conventions, `prefers-reduced-motion` handling |
| Chrome | focus-visible rings, custom scrollbars (SimpleBar + `::-webkit-scrollbar` pattern) |

Out of scope (own specs): the Command palette (`Command-*`), Settings dialogs' inner content, Compose, Calendar popovers,
the design token *values* beyond those quoted here (see design-token spec).

### Theme notation used in tables

The CSS carries three generations of theming. Columns below:

* **Snow** = legacy light (`.Theme-snow:not(.Theme-light)` / unprefixed rule).
* **Carbon** = legacy dark (`@media screen { .Theme-carbon ... }` overrides).
* **Origin** = current tokenised themes `.Theme-light` / `.Theme-dark`; value is a `var(--origin-*)` token.
  Where known, light/dark resolved values are shown as `L:#xxxxxx D:#xxxxxx` (Superhuman purple brand set,
  `--origin-*` blocks at CSS L2064 (light) and L1668 (dark)). A second brand set (teal, L2930/L2562) exists; treat as alt theme.

Implement Origin first; Snow/Carbon are fallbacks for the legacy toggle and may be dropped.

Body font stack for all text here: `SuperMailSans, "Superhuman Adelle", color-emoji-override, sans-serif, "Apple Color Emoji", emoji-flag-fallbacks, "Segoe UI Emoji", "Noto Color Emoji"`, `-webkit-font-smoothing: antialiased`.
Every text style has a `@media (max-resolution: 1dppx)` bump: `font-size: calc(Npx + 1px)`; `letter-spacing: .005em` for 12px/10px text, `0` for 14px+.

---

## 2. Component / DOM tree

### 2.1 Portal layers (`Layer`, JS L200797)

`Layer({target})` appends a `<div>` into `document.querySelector('.LayerTarget-<target>')`, creating on first use:

```
body
└─ div.LayerTarget
   ├─ div.LayerTarget-overlay
   ├─ div.LayerTarget-tethered            ← HoverTrigger/Tethered popovers, selector lists
   ├─ div.LayerTarget-see-your-week
   ├─ div.LayerTarget-see-your-week-tethered
   ├─ div.LayerTarget-ai-agent
   ├─ div.LayerTarget-modal               ← Overlay(Dialog), AlertController, NotificationsStack
   ├─ div.LayerTarget-tutorial
   ├─ div.LayerTarget-iframetooltip        ← editor tooltips (compose iframe)
   ├─ div.LayerTarget-iframetooltip-popout
   ├─ div.LayerTarget-tooltip              ← HintTooltip
   ├─ div.LayerTarget-speedometer
   ├─ div.LayerTarget-contact-pane-form
   ├─ div.LayerTarget-thread-comment-input
   ├─ div.LayerTarget-semantic-search-input
   └─ div.LayerTarget-right-pane-notifications
```

Order above (JS L127432) is DOM order and therefore paint order for equal z-index: tooltips paint above modals, modals above tethered popovers.

### 2.2 Overlay (JS L228740, CSS L23229)

```
Layer(target="modal")
└─ CSSTransition(classNames="Overlay-transition", timeout 250 enter/exit/appear, appear, unmountOnExit)
   └─ span.Overlay[.centerContent][.ThreadCommentEmojiPickerOverlay][.Alert-container-overlay]
      ├─ div.Overlay-backdrop[.Overlay-darker][.Overlay-native-inbox-zero]   onClick → overlay click
      └─ {single child}  (Dialog / Alert-container ...)
```

`Overlay.overlays` static registry → `window.NativeApi.setOverlayState({show, darker})` so the Electron shell can dim the native tab bar.

### 2.3 DialogOverlay (JS L385755) and Dialog (JS L293990)

```
DialogOverlay  (reads tree.dialog, tree.isDialogVisible)
└─ Overlay.centerContent show=isDialogVisible onClick=_handleOverlayClick onExited=viewState.unsetDialog()
   └─ <SpecificDialog>  (switch on cR.Qal.* id — see §5.3 list)
      └─ Dialog  props: header, tag, hideClose, closeGoesBack, stickyFooter, useSimpleBar(=true), className,
                        region(default DIALOG), setFocus, onClose, onEscape, setUpShortcuts, onClick,
                        data-origin-theme, data-origin-mode
```

Rendered DOM (useSimpleBar=true, no sticky footer):

```
SimpleBar.Dialog.<className>[data-origin-theme][data-origin-mode]
└─ FocusRegion(div).Dialog-content[data-dialog-id=uuid][tabindex=-1]
   ├─ div.Dialog-header-tag-container                 (only if header)
   │  ├─ div.Dialog-header[tabindex=-1]  {header}
   │  └─ {tag}                                        (e.g. Header-tag "NEW"/"BETA")
   ├─ div.Dialog-close  onClick=close onKeyDown(Enter→click)   (unless hideClose)
   │  └─ div.Close.Close-clickable[tabindex=-1]
   │     └─ div.Close-icon            | div.Dialog-back-icon > MigratedIcon(backArrow, "Back", small)   (closeGoesBack)
   └─ {children}  — typically:
        div.Dialog-subheader[.loose] > p / span.Dialog-text / span.Dialog-subtext / span.Dialog-subheader-emoji
        div.Dialog-form > div.Dialog-fields-container > div.Dialog-field > label.Dialog-field-label + input.Dialog-input[.error] (+ span.Dialog-field-tip)
        div.Dialog-list > div.Dialog-item ...
        div.Dialog-table > div.Dialog-tableHeader + div.Dialog-tableRow[.disabled] ...
        div.Dialog-selected[.Dialog-selected-extra-margin] > span.Dialog-selected-label(.Dialog-selected-label-heading) + DropdownSelector
        label > input.Dialog-radio-button(type=radio, hidden) + svg.Dialog-radio-svg + text
        div.Dialog-checkbox-row > Checkbox + label
        div.Dialog-section-container > div.Dialog-section-header + div.Dialog-section
        hr
        div.Dialog-footer[.loose] > text + Key chips + span.Dialog-footer-period
        div.Dialog-action-container[.tight] > button.Dialog-action[.isPrimary|.isSecondary|.isTertiary|.selected|.Dialog-action-shiftLeft][disabled]
        span.Dialog-loading > span{text} + svg.Dialog-loading-spinner
```

Variants:
* `stickyFooter` → `div.Dialog.Dialog-with-sticky-footer[.isInbox] > SimpleBar.Dialog-scrollable > .Dialog-content ; {stickyFooter}`
* `useSimpleBar=false` → `div.Dialog.<className>.Dialog-no-simplebar > .Dialog-content` (no CSS for `Dialog-no-simplebar`; marker only).
* Two-pane: `div.CreateUpdateAutoLabelDialog-container.Dialog-container[.Dialog-with-preview] > Dialog + div.Dialog-thread-preview-container > .Dialog-thread-preview` (grid `400px 1fr`, max-width 1080px).
* Feature "marketing" dialogs with their own full-bleed art: `Dialog-AI-Activate`, `Dialog-AI-Upgrade`(+`-scrim`,`-wrapper`,`-content-row`,`-image`,`-disclaimer`), `Dialog-CRM-Upgrade`, `Dialog-Enterprise-Upsell`(`-left/-right/-feature/-feature-title/-feature-body/-confirmation`), `Dialog-RFT-Welcome`(`-feature-group/-feature/-subheader`), `Dialog-Improve-Guest-Conversion`(`-eyebrow/-name/-image`), `Dialog-MobileDownload`, `Dialog-AI-Opt-In`, `Dialog-AI-Job`, `Dialog-MCP-Settings`, `Dialog-Share-Thread`(`-risky-share-banner`, `.isDemoAccount`), `Dialog-Feedback`, `Dialog-reminder-settings`(`Dialog-reminders-header/-row/-subheader`, `Dialog-automatic-reminders*`, `Dialog-auto-draft-*`, `Dialog-auto-reminders-sparkle`), `DialogCopy`(`-header/-subheader/-text/-button-container`) inside `UpgradeTierDialog`. Each uses the same shell; only the body differs. All share: `<Name>-close` (absolute top-right), `<Name>-header`, `<Name>-actions > <Name>-button`.
* `Dialog-offline` — compact confirm variant (see §3.2).

### 2.4 Alert (JS L339985)

```
AlertController (tree.alert != null)
└─ Overlay.Alert-container-overlay show
   └─ FocusRegion(region=ALERT)
      └─ div.Alert-container onClick=(outside click → hideAlert unless preventDismiss)
         └─ div onClick=block onKeyDown=block
            └─ Alert → AlertDisplay
               └─ div.Alert[.Alert-wide][.Alert-scrollable][.Alert-noActions][.Alert-user-selectable][tabindex=0]
                  ├─ div.Alert-tag {tag}                       (optional, e.g. Header-tag)
                  ├─ div.Alert-title {title}
                  ├─ div.Alert-text {children}                 (optional React content)
                  ├─ div.Alert-text {text split on "\n" → <br/>}
                  ├─ img.Alert-image[alt=title]
                  ├─ span.Alert-subtext {subtext}              ("Press ⌘ C to copy" when easyCopy)
                  └─ div.Alert-action-container
                     ├─ span.Alert-action[.selected][.disabled][role=button]              actions[0] (primary)
                     ├─ span.Alert-action.isSecondary[.selected]                         actions[1]
                     └─ span.Alert-action.isSecondary.floatLeft[.selected]               actions[2] (left-aligned tertiary)
```

Focusable content inside alert text opts in with `data-alert-tab-stop`.

### 2.5 Notifications (JS L388560 … L388990)

```
NotificationBarController  (tree.notificationAlert, attachmentDownloads, achievementNotifications)
└─ Layer(target="modal")
   └─ div.NotificationsStack[.Left-Pane-visible][.hideUIChrome][.atInboxZero][.isLayeredWithStatusBar][.selectAllHintShown]
      ├─ AchievementNotification*  div.Notification.Achievement[.Notification-animate-out] > .Notification-transition-layer > .Notification-content.<type>[.Notification-content-larger]
      │     > .AchievementNotification-status > .AchievementNotification-title-container(.AchievementNotification-title, img.AchievementNotification-emoji, .Notification-closeIcon-container.Achievement) + .AchievementNotification-body + .AchievementNotification-action "View Achievements"
      ├─ Notification (per file download, type "file"|"error", progress %)
      └─ Notification (the single app toast)
            div.Notification[.Notification-animate-out][.Notification-hidden][.Notification-has-onclick]
            └─ div.Notification-transition-layer
               └─ div.Notification-content.<type: info|error|send|markDone|gmtz|file|success|default|recurring>
                  ├─ div.Notification-status onClick
                  │  ├─ div.Notification-text {text}
                  │  └─ span.Notification-text-percentage "{floor(progress)}%"   (progress<100)
                  ├─ div.Notification-actions.<type>                             (if actions)
                  │  └─ Intersperse(separator=div.Notification-actions-separator[.Notification-hover], flex)
                  │     └─ div[.Notification-expander][.Notification-hover]       (hidden actions expand on hover)
                  │        └─ HoverTrigger(attachment "bottom middle"→"top middle", offset "-10 0")
                  │           └─ div.Notification-action[.disabled][.hidden-action][.grey-action] {name} + div.Notification-action-icon
                  └─ div.Notification-closeIcon-container > div.Notification-closeIcon (Icons.close)
```

Action tooltip (right placement): `Tooltip.Tooltip-aboveLayeredNotification > KeyCode(text=tooltipTitle|TitleCase(name)) > Key*` + optional `div.KeyCode-clearance {tooltipFooter}`; or `Tooltip > div.Tooltip-footer-settings {tooltipStandaloneMessage}`.

### 2.6 MessageBar (JS L205660)

```
div.MessageBar[.MessageBar-color-{red|purple|slate|green|gradient}][.MessageBar-align-center][.MessageBar-team-hub][.isClickable] style={paddingLeft}
├─ span.MessageBar-title {title}            (optional, uppercase bold)
├─ span.MessageBar-description {description}   (may contain KeyCode/Key chips, span.MessageBar-dot "·", span.Keyword, .KeyGroup, .MessageBar-quick-tip)
└─ HoverTrigger(renderContent=closeTooltip, "bottom right"→"top middle", offset "-6 -14", showOnFocus)
   └─ span.MessageBar-close onClick=onClose > div.MessageBar-close-icon (Icons.close)
```

### 2.7 HintTooltip (JS L387036)

```
Layer(target="tooltip") → CSSTransition("HintTooltip-transition", timeout 514, unmountOnExit)
└─ Tooltip.placement-bottom.HintTooltip[.selectAllHintShown][.hasPoppedOutDraft][.hasStatusBar] style={bottom}
   └─ div.Tooltip-inner
      └─ div.KeyCode > div.KeyCode-keys
         ├─ span.HintTooltip-text "Next time, hit "  |  span.Key > span.Key-inner "Z"  | span.HintTooltip-text " to undo instantly!"
         └─ div.HintTooltip-close > div.HintTooltip-close-icon
```

### 2.8 Tooltip / Key / KeyCode / KeyHint (JS L205120, L205620)

```
div.Tooltip.placement-{top|bottom|left|right}[.Tooltip-footer-settings][.Tooltip-footer-settings-extra-wide][.Tooltip-calendar][.Tooltip-contact-us][.Tooltip-use-margin][.Tooltip-aboveLayeredNotification][.Tooltip-belowOverlay][.Tooltip-no-mouse][.Tooltip-extra-wide][.Regular-font-weight]
└─ div.Tooltip-inner  {children: text | p* | KeyCode}

div.KeyCode[.inline][.blue][.KeyCode-leftAlign]
├─ div.KeyCode-text {text}
└─ div.KeyCode-keys > span.Key* 
span.Key[.Key-<variant>][.Key-pressed][.Key-sequence-divider] > span.Key-inner {label}
   variants: snippetHelp, threadStatus, shortcutsPane, shortcutsPane-highlighted, labelSwitcher, confirmAction, settingsModal,
             compose-form, status-bar, quick-tips-bar, snippets-hint, footer, tutorial, tutorial-bar, alert-text, ai-triage-summary, smart-link
span.KeyGroup > Key+   (quick tips bar grouping)
span.KeyHint > span.KeyHint-inner   (Command palette title inline hint; same look as Key at 14px)
```

Label normalisation in `components_key`: single char → uppercase; `/^shift|tab|enter|esc|escape$/i` → lowercase; `I`/`i` → `i`; `"then"` → `Key-sequence-divider`; then `replacePlatformSpecificKeys`: `mod|⌘|cmd|command` → `⌘` (mac) / `ctrl`; `alt|option` → alt string; `ctrl|control` → `control` (mac) / `ctrl`; `ctralt`, `backspace`, `delete` platform strings.

### 2.9 Nudge (sidebar, JS L425160, L426460, L426640, L426930)

```
div.RightPane-nudge[.slide-in][.slide-out][.Autocorrect-ReInitializing] style={width}
└─ div.RightPane-nudge-container onClick
   ├─ div.Nudge-container[#nudgeId]
   │  ├─ span.Nudge-Icon[.Progress-ring|.Plus|.DownloadMobile|.Autocorrect-ReInitializing] > (emoji | img | ProgressRing | span.Animated-checkmark-container)
   │  ├─ span.Nudge-slack-logo > MigratedIcon(slack 12×12)
   │  ├─ span {text with <a>}                                   (NEW_TERMS)
   │  ├─ div.Nudge-default-reminders > div.Nudge-header {title} + div {body} + div.cta {CTA}
   │  ├─ div.Nudge-slack-copy-link > div.Nudge-slack-copy-link-subject + p + div.Nudge-slack-copy-link-actions > button "Copy link" [+ button]
   │  └─ div.Nudge-tjr-container > div.Nudge-tjr-container-avatar(Avatar 14px) + div.Nudge-tjr-content + div.Nudge-tjr-actions > button.Nudge-tjr-action-approve + button.Nudge-tjr-action-reject
   ├─ button.Nudge-button "Upgrade"                              (trial nudge)
   └─ div.Nudge-close (12×12 icon, 12px padding)
```

### 2.10 Dropdowns & lists

```
div.Dropdown[tabindex=0][.Dropdown-disabled][.Dropdown-open][.Dropdown-flash]           (JS L343220; used in Command palette footer)
├─ div.Dropdown-button-wrapper > span.Dropdown-button {selected.text} + div.Dropdown-button-arrow > MigratedIcon(dropdown, "Show options", icon-light-default, small)
└─ div.Dropdown-menu > a.Dropdown-menu-item[.Dropdown-menu-item-highlighted]* > span.Dropdown-menu-item-text

button.GenericDropdown[.has-multi-select-items][disabled]                                (CSS L83379; settings forms)
├─ div.GenericDropdown-value > span.GenericDropdown-placeholder | span.GenericDropdown-selected-value | span.GenericDropdown-selected-value-multi
│     | div.GenericDropdown-multi-select > span.GenericDropdown-multi-select-value* + span.GenericDropdown-multi-select-separator
└─ div.GenericDropdown-icons-container > GenericDropdown-close-button(12×12) + GenericDropdown-dropdown-button(16h)
Popover: Tooltip.GenericDropdown-items-list-tooltip > .Tooltip-inner > div.GenericDropdown-item-row[.selected][.is-disabled] > ... span.GenericDropdown-item-row-value

span.DropdownSelector-button[.isClickable][.keyboard-focused]                               (CSS L22875; inline "Remind me in [Dropdown ▾]" style selector)
├─ span.DropdownSelector-left-icon
├─ span.DropdownSelector-default-value [.lightenText]
└─ span.DropdownSelector-dropdown-button[.DropdownSelector-dialog][.DropdownSelector-button-show-carrot] > svg

div.GenericList                                                                            (JS L374225)
├─ div.GenericList-title > span {title} + MigratedIcon.GenericList-close("Close", small)
└─ div.GenericList-content > [hr.GenericList-divider] + div.GenericList-content-item[.disabled][.GenericList-ai-prompt] > span {label} | render(option)
```

### 2.11 Cards

`div.StatisticCard[.clickable] > div.StatisticCard-content-container (div.StaticCard-header-container > .StatisticCard-header + span.StatisticCard-tag ; .StatisticCard-subheader) + div.StatisticCard-number-container > .StatisticCard-value + .StatisticCard-unit`.

`div.PrimaryOption` / `div.SecondaryOption` (inside `.Dialog.UpgradeTierDialog .Dialog-content`): `-header > -header-badge > -header-badge-text ; -header-text > -header-title + -header-price` ; `-body` (feature list, svg checks) ; `-button` (+ `SecondaryOption-button-announcement`).

### 2.12 Inputs & loading primitives — see §3.9/§3.10 for DOM and CSS together.

---

## 3. Visual spec

### 3.1 Dialog shell (CSS L36606–L37700, L172464)

| Element | Property | Snow | Carbon | Origin |
|---|---|---|---|---|
| `.Dialog` | position/size | `position:relative; width:550px; max-height:calc(100% - 72px); height:fit-content; padding:20px 32px` | same | same |
| | color | `rgba(0,0,0,.85)` | `rgba(0,0,0,.85)` (legacy carbon dialogs are light-on-white) | `var(--origin-color-text-base-default)` |
| | background | `#fff` | `#f5f5f5` | `var(--origin-color-background-base-default)` |
| | radius | `--dialog-border-radius: 4px` → `border-radius:4px` | 4px | `var(--origin-radius-large)` (8px in superhuman theme) |
| | shadow | `0 2px 0 rgba(0,0,0,.1)` | same | same (plus `.Dialog-container`: `var(--origin-elevation-base-high)` = `0 4px 16px 0 #1414130f` L / `#141413` D) |
| `.Dialog.Dialog-with-sticky-footer` | | `display:flex; flex-direction:column; padding:0`; `.Dialog-scrollable{min-height:0; padding:20px 32px}`; `.isInbox .Dialog-scrollable{padding-bottom:0}` | | |
| `.Dialog-header` | type | 16px / lh 20px / normal / `top:2px`; color `rgba(0,0,0,.85)` | same | `--origin-color-text-base-default` |
| `.Dialog-subheader` | type | 12px / lh 20px / normal / `top:3px`; `padding-top:24px; margin-bottom:16px`; color `rgba(0,0,0,.85)`; `.loose{margin-bottom:28px}` | same | `--origin-color-text-base-default` |
| `.Dialog-text` (AI opt-in) | | `padding-bottom:8px` | | |
| `.Dialog-subtext` (Share) | | `padding-top:4px; font-weight:600` | | |
| `.Dialog-field-label` | type | 12px / lh 16px / `top:1px`; `rgba(0,0,0,.95)` | | `--origin-color-text-base-default` |
| `.Dialog-field + .Dialog-field` | | `margin-top:28px` (Feedback dialog) | | |
| `.Dialog-form` | | `height:calc(100% - 20px); display:flex; flex-direction:column; margin:0 -20px` ; `.Dialog-fields-container{flex:1; min-height:0; padding:0 20px; margin-top:24px}`; children `margin-bottom:20px` | | |
| `.Dialog-list` | | `margin-bottom:20px` | | |
| `.Dialog-item` | type | 12px / lh 20px / **bold** / `top:3px`; `margin:8px 0; display:flex`; `rgba(0,0,0,.85)` | | `--origin-color-text-base-default` |
| `.Dialog-table` | | 12px bold lh20 `top:3px`; `display:flex; flex-direction:column; margin-bottom:8px` | | |
| `.Dialog-tableHeader` | | `display:flex; padding:4px 0; color:rgba(0,0,0,.5)` | | `--origin-color-text-base-accent` |
| `.Dialog-tableRow` | | `display:flex; padding:4px 0; color:rgba(0,0,0,.95)`; `.disabled{cursor:default}` | | `--origin-color-text-base-default` |
| `.Dialog-selected` | | `padding:4px 0; display:flex`; `.Dialog-selected-extra-margin{margin-top:20px; margin-bottom:4px}` | | |
| `.Dialog-selected-label` | | 12px lh20 `top:3px`; `margin-right:4px`; `rgba(0,0,0,.7)` | | `--origin-color-text-base-subdued` |
| `.Dialog-section` (MCP) | | 12px / 600 / lh20 / `rgba(0,0,0,.9)` | | |
| `.Dialog hr` | | `border:0; border-bottom:1px solid rgba(0,0,0,.1); margin-bottom:11px` | same | `--origin-color-border-base-subdued` |
| `.Dialog-link` | | `color:#54acdc` | `#54acdc` | `--origin-color-link-text-primary` (L `#1173a8` D `#8dcaf2`) |
| `.Dialog-footer` | type | 12px lh20 `top:3px`; `padding-top:20px; display:flex`; `rgba(0,0,0,.6)`; `.loose{padding-top:28px}`; `.Dialog-footer-period{padding-left:1px}` | | `--origin-color-text-base-subdued` |
| `.Dialog-close` | | `position:absolute; right:0; top:0; padding:24px 32px; z-index:1`; `.Close-clickable{padding-bottom:12px}` | | |
| `.Dialog .Close-clickable` | | `padding:30px; margin:-30px; cursor:pointer` (60px hit area around 12px glyph) | | |
| `.Dialog .Close-icon` | | `12×13px` (13×14 @1dppx) black X SVG data-URI; `opacity:.4; transition:opacity 150ms ease`; hover `.6` | | `.Theme-dark .Dialog:not([data-origin-mode=light]) .Close-icon{filter:invert(1)}` |
| `.Dialog .Dialog-back-icon` | | `13×13 (15w @1dppx); opacity:.4`; fill `#000` | | `var(--origin-color-fallback,#000)` |
| `.Dialog-header-tag-container` | | flex row; header + Header-tag ("NEW") | | |
| `.Dialog-checkbox-row` | | `position:relative; left:-8px; margin-top:8px; color:rgba(0,0,0,.55)` 12px | | `--origin-color-text-base-subdued` |
| `.Dialog-risky-share-banner` | | 14px / 600 / lh20 / `rgba(0,0,0,.75)` | | |
| `.Dialog-container` | | `border-radius:4px; box-shadow:0 2px 0 rgba(0,0,0,.1)` | | `var(--origin-radius-large)`, `var(--origin-elevation-base-high)` |
| `.Dialog-with-preview` | | `max-width:1080px; grid-template-columns:400px 1fr` | | |
| `.Dialog-loading` | | `display:inline-flex`; `span{margin-right:8px}` | | |
| `.Dialog-loading-spinner` | | `width:10px; height:10px; opacity:.25; animation:rotate-clockwise 1000ms infinite linear; top:-2px`; stroke `#000` 2px | | stroke `--origin-color-icon-base-default` |
| `body.griddy .Dialog` | | debug baseline grid overlay (ignore) | | |

Feature dialogs override width/padding: `Dialog-AI-Job{width:560px; padding:24px 48px 24px 28px}`, `Dialog-offline{max-width:340px; padding:15px 14px 13px 16px}`, `CreateUpdateAutoLabelDialog{padding:40px 20px 16px}`.

### 3.2 Dialog actions / buttons (CSS L37348–L37700, L38217)

Container `.Dialog-action-container`: `height:28px; margin-top:44px; margin-bottom:7px; display:flex; justify-content:flex-end`; `.tight{margin-top:32px}`; background `#fff` / Carbon `#f5f5f5` / Origin `--origin-color-background-base-default` (opaque so sticky footers hide scrolled content).

`.Dialog-action` (= `.Alert-action`, `.Dialog-offline .Dialog-button` — identical rules):

| State | Snow | Carbon | Origin |
|---|---|---|---|
| base type | 14px / lh 20px / `top:3px`; **Snow/Carbon only:** `text-transform:uppercase; font-weight:bold; border-radius:2px` | same | normal weight, sentence case, `border-radius:var(--origin-radius-button-small)` (4px) |
| base box | `padding:8px 12px 4px; cursor:pointer; text-align:center; transition: color 150ms ease, background 150ms ease, box-shadow 150ms ease, border-radius 150ms ease` | | |
| default (secondary look) | color `rgba(0,0,0,.4)`, transparent bg | same | `--origin-color-text-base-subdued` |
| `.isPrimary`, `.selected`, `:active`, `:focus` | bg `#aeb1dd`; color `hsla(0,0%,100%,.98)`; `.selected/:hover/:focus` glow `box-shadow: 0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)` | same | bg `--origin-color-button-primary-fill-default` (L `#714cb6` D `#bea1f5`); color `--origin-color-button-primary-content-default` (L `#fff` D `#141413`); no glow |
| `:hover` | bg `#aeb1dd`, white text | | bg `--origin-color-button-primary-fill-hover` (L `#533192` D `#d4c7ff`) |
| `:active` | | | bg `--origin-color-button-primary-fill-active` (L `#3f256f` D `#e8e0ff`) |
| `:focus-visible` | `outline:none` | | `outline:2px solid var(--origin-color-button-primary-fill-default); outline-offset:2px` |
| `:disabled` | color `rgba(0,0,0,.15)`, opacity 1 | | color primary-content, `opacity:.4`; offline variant also `background:unset; box-shadow:unset` |
| `.isSecondary` | `margin-right:8px` (sits left of primary) | | |
| `.isTertiary`, `.Dialog-action-shiftLeft`, `.Alert-action.floatLeft` | `margin-right:auto; margin-left:-12px` (pushed to left edge); on hover/focus/selected: `color:rgba(0,0,0,.6); background:transparent; box-shadow:none` | | color `--origin-color-text-base-default` |
| `.Dialog-offline .Dialog-button` | always primary: bg `#aeb1dd`, glow shadow, `min-width:44px; padding-left/right:8px; border:none; margin-left:auto` | | primary tokens |

`mod+enter` in a dialog clicks `button.primaryAction:not(:disabled)` else `button.Dialog-action:not(.isSecondary):not(.isTertiary):not(:disabled)` — mark the primary with `.isPrimary` **and** keep it a `<button>`.

### 3.3 Alert (CSS L141640–L142230)

| Element | Snow | Carbon | Origin |
|---|---|---|---|
| `.Alert-container-overlay` | `z-index:3005` (sits above Dialog overlay and Command 3004) | | |
| `.Alert-container` | `position:absolute; inset:0; display:flex; justify-content:center; align-items:center` | | |
| `.Alert` | `position:relative; width:340px; padding:12px 24px 20px 16px; border-radius:4px; background:#fff; box-shadow: 0 15px 20px rgba(0,0,0,.04), 0 8px 20px rgba(0,0,0,.1)` | bg `#fff` | `border-radius:var(--origin-radius-large)`; bg `--origin-color-background-base-default` |
| `.Alert.Alert-noActions` | `padding-right:16px` | | |
| `.Alert-wide` | `width:582px` | | |
| `.Alert-scrollable` | `overflow-y:auto; max-height:calc(100vh - 80px)` | | |
| `.Alert-user-selectable .Alert-title/.Alert-text` | `user-select:text; cursor:text` | | |
| `.Alert-tag` | `display:flex; margin-bottom:3px` | | |
| `.Alert-title` | 14px / **bold** / lh 20px / `top:3px`; `rgba(0,0,0,.9)` | same | `--origin-color-text-base-default` |
| `.Alert-text` | 14px / normal / lh 20px / `top:3px`; `margin:8px 0; overflow-wrap:break-word; text-wrap:pretty`; `rgba(0,0,0,.75)`; `br+br`, `p+p` → `margin:8px 0`; `a{color:#54acdc}` | | text `--origin-color-text-base-default`; links `--origin-color-link-text-primary` |
| `.Alert-image` | `width:300px; margin-top:16px` | | |
| `.Alert-subtext` | 14px lh20 `top:3px`; `padding-top:8px; float:left`; `rgba(0,0,0,.5)` | | `--origin-color-text-base-accent` |
| `.Alert-action-container` | `height:28px` (actions float right by flow; `.floatLeft` floats left) | | |
| `.Alert-action` | identical to `.Dialog-action` table above | | |

### 3.4 Notification toast (CSS L187507–L188300)

| Element | Snow | Carbon | Origin |
|---|---|---|---|
| `.NotificationsStack` | `position:absolute; display:inline-block; z-index:1000; left:0; bottom:32px; transition:bottom 150ms ease; pointer-events:none` | | |
| stack offsets | `.atInboxZero:not(.hideUIChrome){bottom:68px}`; `.selectAllHintShown{bottom:72px}`; `.isLayeredWithStatusBar{bottom:64px}`; `.PublicThread &{bottom:calc(24px + var(--comment-input-height))}` | | |
| `.Notification` | `margin-top:12px; height:48px; width:fit-content; position:relative; padding-right:1rem; pointer-events:auto; transition:left 200ms ease`; `--notification-base-left-margin:3.5rem; left:calc(3.5rem + 40px - 1.75rem + 6px)` (=≈76px: left rail 56 + 40 − 28 + 6) | | |
| with left pane | `.Left-Pane-visible .Notification{--notification-base-left-margin:44px; left:calc(44px + 40px - 1.75rem + 4px + clamp(300px, 416px, 23.61vw + 33*(1440px - 100vw)/480))}`; `@media (max-width:1152px)` base = 44px | | |
| `.Notification-transition-layer` | `height:100%; opacity:1; overflow:visible; border-radius:0; box-shadow:none; transition: opacity 2s ease-in, box-shadow .4s cubic-bezier(.25,.46,.45,.94)`; hover → `transition: opacity .2s ease-in` | | `overflow:hidden; border-radius:var(--origin-radius-small); box-shadow:0 6px 30px 2px rgba(0,0,0,.2)`; hover `0 8px 30px 2px rgba(0,0,0,.1), 0 10px 30px 2px rgba(0,0,0,.3)` |
| `.Notification-animate-out .Notification-transition-layer` | `opacity:0` (2s fade) ; hover while animating out → `opacity:1` | | |
| `.Notification-hidden` | `display:none` | | |
| `.Notification-content` | `display:flex; align-items:center; height:100%; background:#fff; border-left:none; box-shadow: 0 6px 30px 2px rgba(0,0,0,.04), 0 6px 30px 2px rgba(0,0,0,.2), inset 3px 0 0 #54acdc` + `::before{width:3px; margin-right:-3px; box-shadow:0 0 25px 0 rgba(84,172,220,.66)}` (glowing 3px accent bar) | bg `#464b53` | bg `--origin-color-background-elevated-default`; `border-left:4px solid var(--origin-color-link-border-primary)`; `transition: box-shadow .4s cubic-bezier(.25,.46,.45,.94)` |
| type accents | `.error` `#ef8e8e`; `.send` `#ac88e6`; `.markDone`,`.gmtz` `#6ac692`; default/info `#54acdc` (Snow/Carbon inset bar + glow colour) | | `.error` `--origin-color-border-critical-default`; `.send` `--origin-color-border-brand-default`; `.markDone/.gmtz` `--origin-color-border-success-default`; `file`/`info`/`success`/`default`/`recurring` → default link border |
| inbox-zero glass | `body:not(.Focus-LABEL_SWITCHER) .atInboxZero .Notification-content{backdrop-filter:blur(12.5px); background:hsla(0,0%,100%,.2)}`, inset bar `hsla(0,0%,100%,.12)`, text `hsla(0,0%,100%,.75)` | | bg `--origin-color-background-elevated-default` (blur kept) |
| `.Notification-status` | `height:100%; display:flex; align-items:center; padding:0 1.75rem; overflow:hidden; flex:1 1 auto`; `.Notification-has-onclick &{cursor:pointer}` text hover `#54acdc` (`transition:color 150ms`) | | hover `--origin-color-link-text-primary` |
| `.Notification-text` | 12px / lh 16px / `top:1px`; `white-space:pre; overflow:hidden; text-overflow:ellipsis; max-width:500px; word-wrap:break-word`; `rgba(0,0,0,.7)` | `hsla(0,0%,100%,.7)` | `--origin-color-text-base-default` |
| `.Notification-text-percentage` | `display:inline-block; min-width:30px; margin-left:4px; rgba(0,0,0,.3)` | `hsla(0,0%,100%,.3)` | `--origin-color-text-base-subdued` |
| `.Notification-actions` | 12px **bold** lh16; `padding:0 1rem; flex:0 0 auto; display:flex; justify-content:flex-end; color:#54acdc`; `.error{color:#ef8e8e}` | | `--origin-color-link-text-primary` |
| `.Notification-action` | `cursor:pointer; padding:18px 0` (full 48px hit height); **Snow/Carbon** `text-transform:uppercase`; `.hidden-action{overflow:hidden; opacity:0; transition:opacity 200ms; width:max-content}`; `.disabled{cursor:default; color:rgba(0,0,0,.3)}`; `.grey-action{color:rgba(0,0,0,.4)}` | disabled `hsla(0,0%,100%,.3)`, grey `.4` | sentence case; disabled/grey `--origin-color-text-base-subdued` |
| `.Notification-expander` | `display:inline-block; overflow:hidden; max-width:0; transition:max-width 200ms`; `.Notification-hover{max-width:131px}` and `.hidden-action{opacity:1}` | | |
| `.Notification-action-icon` | `margin:0 4px; float:right`; `svg path{fill:#54acdc}`; `.error & {fill:#ef8e8e}` | | |
| `.Notification-actions-separator` | `opacity:0; width:0; height:15px; margin:16.5px 0; background:rgba(0,0,0,.15); transition: opacity 150ms ease-in, margin 150ms ease-in, width 150ms ease-in`; `.Notification-hover{opacity:1; width:1px; margin:16.5px 10px}` | `hsla(0,0%,100%,.15)` | `--origin-color-border-base-default`; at inbox zero `hsla(0,0%,100%,.25)` |
| `.Notification-closeIcon-container` | `padding:10px; margin:-10px; margin-right:8px; cursor:pointer; opacity:.3; transition:opacity 150ms ease`; hover `.5`; icon `10×10`; fill `#000` | fill `#fff` | fill `--origin-color-text-base-default` |
| `.Notification.Achievement` | `height:fit-content; cursor:pointer`; `.Notification-content{align-items:normal; width:350px}`; `.Notification-content-larger{width:375px}` (≥1,000,000 count) | | |
| `@media print .Notification` | `display:none !important` | | |

### 3.5 MessageBar (CSS L17358–L17760)

| Element | Snow | Carbon | Origin |
|---|---|---|---|
| `.MessageBar` | `color:#fff; display:flex; flex:1; position:relative; align-items:center; backface-visibility:hidden; transition:background .25s ease; max-height:32px; padding:4px 2rem 4px 3.5rem`; `.Left-Pane-visible &` and `@media (max-width:1152px)` → `padding-left:44px` | | |
| default bg | `#72c0ea` | | `--origin-color-actions-offline` |
| `.MessageBar-color-red` | `#f67b7b`; `.isClickable:hover #f26767` | | `--origin-color-fill-critical-default` (L `#cd0037` D `#ff565e`) |
| `.MessageBar-color-purple` | `#8892b9`; hover `#7f88ad` | | `--origin-purple-80`; hover `--origin-purple-90` |
| `.MessageBar-color-slate` | `#8a9ab0`; hover `#7d8ca0` | | `--origin-blue-80`; hover `--origin-blue-90` |
| `.MessageBar-color-green` | `#6ebd77`; hover `#6ebd77` | | `--origin-green-60`; hover `--origin-green-70` |
| `.MessageBar-color-gradient` | `background: url(<blurred-ellipses SVG, 1180×65, base #f2f4fa, pink/blue/purple blobs>) ; background-size:cover !important; transition:none; color:rgba(0,0,0,.8)`; close icon fill `#000`, `opacity:.35`→hover `.5` | dark SVG (base `#2f3237`), text `hsla(0,0%,100%,.8)`, close fill `#fff` | `--gradient: linear-gradient(90deg,#f4e5ec 0%,#f3f4fb 37.98%,#e3e4fa 65.87%,#f0f2fa 100%)`; dark `linear-gradient(90deg,#474a77 0%,#40436f 50%,#373b66 100%)`; text `--origin-color-text-base-default` |
| `.MessageBar-align-center` | `padding:4px 0`; `.MessageBar-description{display:flex; text-align:center; justify-content:center; height:24px; width:100%; padding:0 2rem; mask-image:linear-gradient(90deg,#000 calc(100% - 40px - 2rem - 12px), transparent calc(100% - 20px - 2rem - 12px), transparent)}`; `.MessageBar-quick-tip{display:flex; margin:0 auto}`; `.Key.Key-quick-tips-bar.Key-status-bar{top:1px; margin:0 5px}`; `.KeyGroup{margin:0 5px}` (inner keys `margin:0`, siblings `margin-left:4px`); `.Keyword{margin:0 0 0 5px}` first `7px`; `.MessageBar-dot{margin:0 2px 0 7px}` | | |
| `.MessageBar-team-hub` | `width:calc(100% + 42px); margin-left:-42px; padding-left:42px` | | |
| `.MessageBar a` | `color:#fff; text-decoration:underline` | | |
| `.MessageBar-title` | 12px / **bold** / lh 24px / `top:1px`; `flex:0 0 auto; padding-right:24px; text-transform:uppercase` | | |
| `.MessageBar-description` | 12px / normal / lh 24px / `top:1px`; `display:flex; min-width:0; white-space:nowrap; padding-right:32px; mask-image:linear-gradient(90deg,#000 93%,transparent)` (soft right fade) | | |
| `.MessageBar-close` | `position:absolute; top:4px; right:2rem; margin:0 -5px 0 auto; padding:6px; cursor:pointer; opacity:.75; transition:opacity 150ms ease`; hover `.9`; icon `12×12` fill `#fff` | | |
| `.MessageBar-dot` | `margin:0 3px 0 7px; color:rgba(0,0,0,.5)` | `hsla(0,0%,100%,.4)` | `--origin-color-text-base-subdued` |
| `.isClickable` | `cursor:pointer` | | |
| outlined Key in AI-triage tip | `.isOutlined .Key{background:transparent; padding:0 4px 4px; color:rgba(0,0,0,.35); border:1px solid rgba(0,0,0,.35)}` | `hsla(0,0%,100%,.3)` | color `--origin-color-text-base-accent`, border `--origin-color-border-base-subdued` |

### 3.6 Tooltip, Key, KeyCode, KeyHint, HintTooltip (CSS L15364–L16340, L17035–L17280, L99709)

| Element | Snow | Carbon | Origin |
|---|---|---|---|
| `.Tooltip` | `position:absolute; display:block; z-index:3002; animation: fadeIn 200ms` (`fadeIn: 0→1 opacity`) | | |
| placement gutters | `.placement-top/.placement-bottom{padding:8px 0}`; `.placement-left/.placement-right{padding:0 8px}`; `.Tooltip-use-margin` swaps padding for `margin` (same values); `.inboxZero` left/right → `padding:0` | | |
| `.Tooltip-aboveLayeredNotification` | `z-index:1001` | | |
| `.Tooltip-belowOverlay` | `z-index:auto` | | |
| `.Tooltip-no-mouse` | `pointer-events:none` | | |
| `.Tooltip-footer-settings` / `-extra-wide` / `.Tooltip-extra-wide` | `max-width:289px` / `340px` / `unset` | | |
| `.Tooltip-inner` | `padding:6px 7px 3px`; 12px / **bold** / lh 20px; `color:#ebeef2; background:#45494e; border-radius:4px; box-shadow:0 2px 4px rgba(0,0,0,.1), 0 2px 12px rgba(0,0,0,.05)` | `color:#18191b; background:#f5f5f5` (inverted) | `color:--origin-color-tooltip-content-default; background:--origin-color-tooltip-background-default; border-radius:var(--origin-radius-small); box-shadow:var(--origin-elevation-base-low)`; **dark only** `border:1px solid var(--origin-color-border-focus-default); margin:-1px` |
| `.Tooltip-inner a` | same colour as text; hover underline | | |
| `.Tooltip-inner p:not(:last-child)` | `padding-bottom:8px` | | |
| `.Tooltip-inner.Regular-font-weight` | `font-weight:normal` | | |
| `.tooltip-email` | `opacity:.7` | | |
| `.Tooltip-contact-us .Tooltip-inner` | `min-width:176px; padding-top:7px; padding-bottom:5px`; `.KeyCode{height:20px}`, `.KeyCode:not(:first-child){margin-top:4px}`, `.Key-inner{top:-1px}` (also `.Tooltip-calendar`) | | |
| `.Tooltip .Key-inner` | `top:-1px` ; Carbon `.Tooltip .Key{color:hsla(0,0%,100%,.9)}` | | |
| `.Tooltip-inner .Key-sequence-divider .Key-inner` | `color:#ebeef2` | `#18191b` | `--origin-color-text-light-subdued` |
| `.Tooltip-sharing` | `margin-top:-3px; .Tooltip-inner{padding:0}` | | |
| `.Tooltip-hide-top/-bottom` | `box-shadow:none` + hides image-resize handles (editor only) | | |
| `.Key` | `display:inline-block; border-radius:3px; max-height:18px; min-width:19px; margin-left:4px; padding:1px 5px 5px; text-align:center; background:hsla(0,0%,100%,.15)` (on dark tooltip) | `#555b64` | `--origin-color-background-key-default` |
| `.Key-inner` | 12px / **bold** / lh 12px / `position:relative; top:3px` | | `color:--origin-color-text-light-default` |
| blue keys (`.Key-shortcutsPane, .Key-settingsModal, .Key-snippets-hint, .Key-quick-tips-bar, .backtick-popup, .Key-ai-triage-summary, .Key-smart-link, .KeyCode.blue .Key, .Key-labelSwitcher, .Key-confirmAction, .Key-tutorial-bar, .Key-alert-text, .ThreadMessagesHeader-key`) | `background:#abb7c5; color:#fff; transition: background-color .3s ease, color .3s ease; position:relative; top:3px` | `#555b64`, `hsla(0,0%,100%,.8)` | `--origin-color-background-key-default`, `--origin-color-text-light-default` |
| `.Key-shortcutsPane-highlighted:not(.Key-sequence-divider)` | `background:#8d9bad` | | |
| `.Key-status-bar` | `margin-top:1px; max-height:19px; .Key-inner{top:-2px}` | | |
| `.Key-settingsModal` | `max-height:19px; .Key-inner{top:0}` | | |
| `.Key-snippetHelp .Key-inner` / `.Key-threadStatus .Key-inner` | `top:3px` / `top:1px` | | |
| `.Key-confirmAction` | `margin:0; top:1px` | | |
| `.Key-labelSwitcher` | `top:-1px` | | |
| `.Key-tutorial` | `padding:4px 6px 2px; margin:0 1px; font-weight:600; top:0`; `.enter{animation: Key-breathe ease-in-out .4s infinite alternate}` (`Key-breathe: opacity .5→1`) | | |
| `.Key-tutorial-bar` | `max-height:none; height:21px; width:21px` | | color `--origin-color-text-base-default` |
| `.Key-alert-text` | `max-height:none; min-width:18px; height:18px` | | |
| `.Key-ai-triage-summary` | `top:0; margin:0 1.5px; .Key-inner{top:-1px}` | | |
| `.Key-smart-link` | `top:-1px; .Key-inner{top:1px}` | | |
| `.Key-compose-form:last-of-type` | `margin-right:3px` | | |
| `.Key-sequence-divider` ("then") | `padding:0; background:transparent`; `.Key-footer{color:#ebeef2}`; `.Key-labelSwitcher{color:rgba(0,0,0,.35)}` | footer `#18191b`, labelSwitcher `hsla(0,0%,100%,.45)` | `--origin-color-text-light-subdued` / `--origin-color-text-base-subdued` |
| `.Key-quick-tips-bar` | `transition:none` | | |
| `.Dialog-footer .Key`, `.Dialog-subheader .Key` | `top:-1px` / `top:0` | | |
| `.KeyCode` | `display:flex; flex:0 0 auto; justify-content:space-between; margin:6px auto 0`; `:first-child{margin-top:0}`; `.inline{display:inline-flex; margin-right:4px; position:relative; .Key-inner{top:-3px}}`; `.KeyCode-leftAlign{flex:none; .KeyCode-Keys{width:110px} .KeyCode-text{width:70px}}`; `.ThreadList-status .KeyCode{height:24px; margin-top:-1px!important}` | | |
| `.KeyCode-text` / `.KeyCode-keys` | `flex:0 0 auto; white-space:nowrap; min-width:0`; text `margin-right:10px` | | |
| `.KeyCode-clearance` | `margin-top:6px; min-height:18px` (tooltip footer line) | | |
| `.KeyHint` (Command item) | same box as `.Key` (`border-radius:3px; max-height:18px; min-width:19px; padding:1px 5px 5px; top:3px; margin-left:-2px`), bg `hsla(0,0%,100%,.15)`; `.KeyHint-inner` 14px bold lh24 `top:1px` | `#555b64` | `--origin-color-background-key-default` |
| `.HintTooltip` | `z-index:100; left:50%; bottom:18px; pointer-events:none`; `.hasStatusBar{bottom:34px}`, `.selectAllHintShown{bottom:58px}`, `.hasPoppedOutDraft{bottom:48px}`; `.Tooltip-inner{pointer-events:initial; position:relative; left:-50%; display:flex}`; `.Key:first-child{margin-left:0}`; `.KeyCode-keys{display:flex}`; `.HintTooltip.Tooltip{animation-duration:500ms}` | | |
| `.HintTooltip-text` | `margin-left:4px` | | |
| `.HintTooltip-close` | `padding:20px; margin:-20px; margin-top:-20px; min-height:18px; cursor:pointer; opacity:.4; transition:opacity 150ms ease`; hover `.6` | | hover icon bg `--origin-color-icon-base-hover` |
| `.HintTooltip-close-icon` | `12×13px; mask-image:<X svg>; mask-size:85%; background:#ebeef2; margin-left:12.5px; margin-top:4px; top:-1px` | bg `rgba(0,0,0,.9)` | `--origin-color-icon-base-default` |
| `.HintTooltip-transition-exit` | `opacity:1` → `-exit-active` fades (514ms timeout) | | |

`origin-tooltip` (new DS, CSS L3778): `color:--origin-color-text-light-default; border:1px solid --origin-color-border-elevated-default; border-radius:--origin-radius-small; width:max-content; max-width:200px; z-index:var(--origin-z-index-tooltip)` (1020); `.origin-tooltip-content{background:--origin-color-fill-base-default; border-radius:calc(radius-small - 1px); display:flex; justify-content:space-between; gap:--origin-space-gap-medium (8px); padding:--origin-space-y-xsmall (4px) --origin-space-x-medium (8px)}`; `.origin-tooltip-content-annotation{color:--origin-color-text-base-subdued; border:1px solid --origin-color-border-base-subdued; border-radius:small; padding:0 4px}` (the shortcut chip); `.origin-arrow{fill:fill-base-default; width:14px}`; status transitions `[data-status=open|close]{transition-duration:200ms}`, `initial|close{opacity:0; transform: translateY(±5px)|translateX(±5px) by placement}`; reduced-motion → `0ms`.

### 3.7 Nudge (CSS L207780–L208215, L208473)

| Element | Snow | Carbon | Origin |
|---|---|---|---|
| `.RightPane-nudge` | `display:flex; position:relative; padding:16px calc(2rem - 11px) 0; z-index:1` | | |
| `.slide-in` / `.slide-out` | `animation: nudge-slide-in .7s forwards` (`0%{opacity:0}`) / `nudge-slide-out .7s forwards; animation-delay:.3s` (`100%{opacity:0}`) | | |
| `.Nudge-container` | `display:flex; line-height:20px; flex:1 1 auto; padding-right:12px; text-wrap:pretty` | | |
| `.Nudge-slack-logo` | `20×20 circle; background:#4a154b; margin-right:8px`; svg `12×12` | | |
| `.Nudge-default-reminders` | `line-height:16px`; `.Nudge-header{font-weight:600; margin-bottom:12px}` | | |
| `.cta` | `line-height:20px; margin-top:10px; font-weight:600; color:rgba(84,172,220,.8); transition:color 200ms ease`; hover `#54acdc`; **Snow/Carbon** `text-transform:uppercase` | `rgba(84,172,220,.85)` | `--origin-color-link-text-primary` |
| `.Nudge-slack-copy-link` | `display:flex; flex-direction:column; gap:4px; flex:1 1 auto; min-width:0`; `p{margin:0}`; `-subject` 12px 600 lh16 ellipsis; `-actions{display:flex; gap:8px}` | | |
| `.Nudge-Icon` | `.Progress-ring{margin-top:-8px; margin-left:-3px; margin-right:13px}`; `.Autocorrect-ReInitializing:not(.Progress-ring){left:3px; margin-right:13px}`; `.Plus{top:1px}`; `img{width:100%}` | | |
| `.Nudge-close` | `flex:0 0 auto; cursor:pointer; position:relative; top:3px; width:12px; height:12px; padding:12px` | | |
| `.Nudge-tjr-container` | `display:flex; gap:8px; line-height:16px; padding-right:12px`; avatar `14×14`; `-content{flex-direction:column; gap:4px; overflow-wrap:anywhere}`; `-actions{display:flex; gap:10px; height:24px}` buttons 12px/600/lh12 | | |
| `nudge-beacon` (Amplitude pin) | `@keyframes nudge-beacon{0%{transform:scale(1);opacity:1} 50%,100%{transform:scale(2.75);opacity:0}}` run `1.5s ease-in-out infinite` | | |

### 3.8 Dropdown / GenericDropdown / DropdownSelector / GenericList

| Element | Snow | Carbon | Origin |
|---|---|---|---|
| `.Dropdown` | `position:relative; top:10px; z-index:2` | | |
| `.Dropdown-button` | `"Superhuman Operator Mono Book"` 14px lh20 `letter-spacing:-.0225em` (−.01em @1dppx) `top:2px; cursor:pointer; opacity:.5; transition:opacity 150ms ease; padding-bottom:2px`; hover `1`; `.Command-font-supersans &` → body font 14/20 | | |
| `.Dropdown:focus:not(.Dropdown-disabled) .Dropdown-button, .Dropdown-open .Dropdown-button` | `box-shadow:0 2px #aeb1dd; opacity:1` | | `0 2px var(--origin-color-border-base-active)` (L `#1173a8` D `#bbdff7`) |
| `.Dropdown-flash .Dropdown-button` | `opacity:1; transition:none` (50ms flash on cycle) | | |
| `.Dropdown-button-arrow` | `display:inline-block; height:7px; margin-left:6px`; svg `margin-top:0` (−5px legacy); stroke `#fff` | | |
| `.Dropdown-menu` | `display:none; background:#fff; padding:8px 0; margin-top:8px`; `.Dropdown-open &{display:block}` | | |
| `.Dropdown-menu-item` | `display:block; height:32px; padding:0 16px; white-space:nowrap; text-align:right; cursor:pointer; color:rgba(0,0,0,.4)`; `-text` mono 14px lh28 `top:2px`; `.Dropdown-menu-item-highlighted{background:#e4e4e4; color:rgba(0,0,0,.6)}` | | |
| `.GenericDropdown` | `width:100%; --generic-dropdown-vertical-padding:8px; padding:8px 0 7px; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(0,0,0,.09); transition:box-shadow 100ms ease` | | border `--origin-color-border-base-default` |
| `:focus` | `padding-bottom:6px; margin-bottom:1px; border-color:#aeb1dd; box-shadow:0 1px 0 #aeb1dd` | | `--origin-color-border-base-active`, no shadow |
| `.has-multi-select-items` | `--generic-dropdown-vertical-padding:4px` | | |
| `:disabled` | `cursor:default; opacity:.3; color:rgba(0,0,0,.4)` | | `--origin-color-text-base-subdued` |
| icons | close `12×12; margin-top:2px; margin-right:4px`; chevron `height:16px; margin-left:4px; transition:150ms ease`; fill `rgba(0,0,0,.3)` | | `--origin-color-text-base-accent` |
| value text | 12px / 400 / lh16 / `top:1px`; placeholder `rgba(0,0,0,.4)`; selected `rgba(0,0,0,.9)`; `.GenericDropdown-value{display:flex; flex-wrap:wrap; row-gap:4px; overflow-y:hidden}` | | placeholder `--origin-color-text-base-subdued`; selected `--origin-color-text-base-default` |
| multi-select chip | `.GenericDropdown-multi-select-value{display:flex; border-radius:4px; padding:4px 8px; line-height:16px; cursor:default; background:#f6f6f6; color:rgba(0,0,0,.55)}`; separator `margin:0 4px; color:rgba(0,0,0,.4)` | | chip `--origin-color-text-base-accent`; separator `--origin-color-text-base-subdued` |
| `.GenericDropdown-items-list-tooltip .Tooltip-inner` | 12px/400/lh16; `padding:8px 0; background:#fff` (a white menu, not a dark tooltip); `cursor:pointer` | `#fff` | `--origin-color-background-base-default` |
| `.GenericDropdown-item-row` | `padding:10px 16px`; `.selected{position:relative; background:hsl(220,45%,97%)}`; `.is-disabled{cursor:default; opacity:.4}`; `-value{color:rgba(0,0,0,.5)}` | | selected `--origin-color-fill-active-default`; value `--origin-color-text-base-accent` |
| `.DropdownSelector-button` | `display:flex; align-items:center`; `.isClickable{cursor:pointer}`; in Dialog: 12px lh16 `top:1px; margin-left:1px; margin-top:2px; color:rgba(0,0,0,.7)` | | `--origin-color-text-base-subdued` |
| `:focus .DropdownSelector-default-value` | `box-shadow:0 2px #aeb1dd` | | `0 2px var(--origin-color-border-base-active)` |
| `.keyboard-focused:focus` | `color:rgba(0,0,0,.9); background:rgba(0,0,0,.05); border-radius:4px; padding:2px 4px 0; margin:2px -5px 0 -3px; position:relative`; default-value shadow removed; chevron `opacity:1` | | text `--origin-color-text-base-default`; bg `--origin-color-background-elevated-default` |
| `.lightenText` | `rgba(0,0,0,.35)` | | `--origin-color-text-base-accent` |
| `.DropdownSelector-left-icon` | `display:flex; align-items:center; margin-right:6px` | | |
| `.DropdownSelector-dropdown-button` | `width:16px; margin-left:4px; opacity:0; transition:150ms ease; display:flex; top:-1px`; Snow `width:10px; margin-left:10px; display:block; top:0`; fill `#000` (Carbon `#fff`); `.DropdownSelector-dialog{height:20px}` fill `#000`; `.DropdownSelector-button-show-carrot{opacity:1}` (Snow `.5`); hover/focus (not keyboard) `opacity:1` (Snow `.5`) | | fill `--origin-color-text-base-default` / dialog `--origin-color-icon-base-default` |
| `.GenericList` | `background:#fff; border-radius:6px; padding:8px 0; box-shadow:0 5px 30px 0 rgba(0,0,0,.08)` | `#fff` | `--origin-color-background-elevated-default` |
| `.GenericList-title` | `padding:8px 20px; display:flex; justify-content:space-between; align-items:center`; span 12px/600/lh16 `top:1px` | | |
| `.GenericList-close` | `cursor:pointer`; fill/stroke `rgba(0,0,0,.3)`; Snow `12×12`; hover/focus-visible `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` | | `--origin-color-text-base-subdued` |
| `.GenericList-content-item` | `padding:8px 20px; cursor:pointer`; span 12px/400/lh16 `rgba(0,0,0,.4)`; hover bg `#f2f4fa`; `.disabled{cursor:default; opacity:.5}` | | text `--origin-color-text-base-subdued`; hover `--origin-color-fill-active-default` |
| `.GenericList-divider` | `margin:8px 0 7px; border-bottom:1px solid rgba(0,0,0,.085)` | | `--origin-color-border-base-subdued` |
| `.GenericList-ai-prompt-tooltip` | `width:312px` | | |

`origin-menu-dropdown` (CSS L3856): `border-radius:--origin-radius-5 (20px); border:1px solid --origin-color-border-base-subdued; box-shadow:--origin-elevation-base-low; z-index:--origin-z-index-popover (1010); background:--origin-color-fill-base-default`; `[data-scrollable]{overflow:hidden auto; scrollbar-gutter:stable; scroll-padding-block:10px}` with sticky 10px top/bottom fade blocks; `.origin-menu-list{padding:10px 8px; gap:4px}`; `.origin-menu-item{min-height:32px; padding:0 8px}`.

### 3.9 Buttons — origin design system (CSS L3332–L3780)

Base `.origin-button`: `inline-flex; align-items:center; justify-content:center; flex-flow:row wrap; appearance:none; border:none; border-radius:var(--origin-radius-button-medium); cursor:pointer; outline:none; padding:0; text-align:start; white-space:normal; position:relative; width/height:fit-content`.

| Size | padding | radius | icon-button square |
|---|---|---|---|
| `-small` | `calc((control-small 24px − lh-xsmall 16px)/2)=4px` × `--origin-space-1-and-half` 6px (superhuman theme: `padding-inline: 8px`) | `--origin-radius-button-small` (4px) | `.origin-icon-button-small` 24×24 |
| `-medium` | `calc((32px − 20px)/2)=6px` × `--origin-space-x-large` 10px | button-medium (6px) | 32×32 |
| `-large` | `calc((40px − 24px)/2)=8px` × `--origin-space-x-xlarge` 12px | `--origin-radius-button-large` (8px) | 40×40 |
| `-xlarge` | `calc((44px − 27px)/2)` × `--origin-space-x-xxlarge` 16px | button-large | 44×44, icon 32px |

Icon gaps: first icon `margin-inline-end: 2px`, last icon `margin-inline-start: 2px`; content wrapper `.origin-button-content-{small,medium}{margin-inline:2px}`, `{large,xlarge}{margin-inline:4px}`.

| Variant | default | hover (`:not(.origin-button-disabled,.origin-button-pressed,.origin-button-loading)`) | pressed (`.origin-button-pressed`) | shortcut chip (`.origin-button-shortcut`) |
|---|---|---|---|---|
| `-primary` | color `button-primary-content-default` (L `#fff` D `#141413`); bg `button-primary-fill-default` (L `#714cb6` D `#bea1f5`) | bg `-fill-hover` (L `#533192` D `#d4c7ff`) | bg `-fill-active` (L `#3f256f` D `#e8e0ff`) | `border:1px solid button-primary-shortcut-border-default`, same text color |
| `-secondary` | color `button-secondary-content-default` (L `#141413` D `#fff`); bg transparent; `box-shadow: inset 0 0 0 1px button-secondary-border-default` (L `#dedbd5` D `#474543`); icon strokes = content color | bg `-fill-hover` (L `#f2f0eb` D `#474543`) | bg `-fill-active` | `border:1px solid secondary-shortcut-border; border-radius:radius-small` |
| `-tertiary` | color `tertiary-content-default`; bg transparent | bg `tertiary-fill-hover`; color `tertiary-content-states` | bg `tertiary-fill-active` | transparent bg, 1px `tertiary-shortcut-border` |
| `-subdued` | color `subdued-content-default`; bg `subdued-fill-default` | bg `subdued-fill-hover`; color `-content-states` | bg `subdued-fill-active` | transparent, 1px `subdued-shortcut-border` |
| `-ghost` | color `ghost-content-default` (L `#714cb6` D `#d4c7ff`); bg `ghost-fill-default` (`#ffffff00`) | bg `ghost-fill-hover` (L `#f7f5ff` D `#3f256fb3`); color `ghost-content-states` | bg `ghost-fill-active` | 1px `ghost-shortcut-border`, color `ghost-content-states` |
| `-ghost-critical` | color `ghost-critical-content-default`; bg transparent | bg `ghost-critical-fill-hover`; color `-content-states` | bg `ghost-critical-fill-active` | 1px `ghost-critical-shortcut-border` |
| `-premium` / `-critical` / `-enterprise` | color/bg `<v>-content-default`/`<v>-fill-default` | bg `<v>-fill-hover` | bg `<v>-fill-active` | — |
| `-pro` | color `pro-content-default`; bg `pro-fill-default` | color `pro-content-hover`; bg `pro-fill-states` | color `pro-content-active`; bg `pro-fill-states` | — |

Shared states: `.origin-button-disabled{cursor:not-allowed; opacity:.4}`; `.origin-button-full{width:100%}`; `.origin-button-pressed{color:button-primary-content-default}`; `:focus-visible{outline:2px solid var(--origin-color-border-focus-default); outline-offset:2px}` (L `#73716d` D `#bfbcb6`; `@supports not selector(:focus-visible)` falls back to `:focus`); `a.origin-button:hover{text-decoration:none}`; `.origin-button-as-link{text-decoration:none}`.
Loading: `.origin-button-loader{position:absolute; inset:0; display:grid; place-items:center}`; `.origin-button-loading .origin-text{color:transparent!important}`, shortcut `visibility:hidden`, icon fill/stroke transparent, loader dots `background-color:currentcolor`.
Shortcut chip: `.origin-button-shortcut{border-radius:radius-small; padding-inline:--origin-space-x-xsmall (4px); box-shadow:none; border:none; background:none}`; `-shortcut-small{margin-inline-start:4px}`, `-medium 6px`, `-large/-xlarge 8px`.
Activated icon buttons (`.origin-icon-button-activated` on secondary/tertiary/subdued/ghost): bg `--origin-color-fill-activated-default`, color `--origin-color-icon-activated-default`; secondary adds `inset 0 0 0 1px --origin-color-border-activated-default`. `forced-colors` → `Highlight`/`HighlightText`.

### 3.10 Inputs, checkboxes, radios, toggles

| Component | Rules |
|---|---|
| `.Dialog-input` (CSS L37090) | 12px / **bold** / lh 20px / `top:3px`; `width:100%; background:transparent; border:0; border-bottom:1px solid rgba(0,0,0,.1); margin-bottom:-1px; color:rgba(0,0,0,.9)`; placeholder `rgba(0,0,0,.5); font-weight:normal`; `:focus-visible{border-bottom:2px solid #aeb1dd; margin-bottom:-2px}` (Snow keeps 1px); `.error{border-color:#ef8e8e; color:#ef8e8e}` + placeholder `#ef8e8e`. Origin: text `--origin-color-text-base-default`; border `--origin-color-border-base-default`; placeholder `--origin-color-text-base-accent`; focus `--origin-color-border-base-active`; error `--origin-color-text-critical-default`. `.Dialog-Feedback .Dialog-input{font-weight:normal; color:rgba(0,0,0,.85)}` |
| `.Checkbox` (CSS L39) | `display:inline-block; 15×15 content-box; padding:8px; margin:-5px -9px -8px 0; background:url(unchecked svg: 2px #999 stroke rounded square, top-right open) contain no-repeat content-box; cursor:pointer; transition:opacity linear 64ms`; `.checked, input:checked~&` → checked svg (grey box + `#6FBEEA` 2px check); `.focused::after{content:""; width:14px; height:2px; background:#aeb1dd; position:absolute; bottom:2px}` (Origin `--origin-color-background-brand-default`) |
| `.SolidCheckbox` (L32232) | `display:inline-block`; native input hidden (`opacity:0; 0×0`); `.faded-disabled{opacity:.7; cursor:not-allowed}` unchecked stroke `#999`; `.clickable-disabled{cursor:pointer!important; opacity:.7!important}`; focus (`.useCssFocus:focus-visible` or `.isFocused`) → `outline:2px solid var(--origin-color-border-base-active); outline-offset:2px; border-radius:var(--origin-radius-half)` on the custom svg |
| `.RowCheckbox` (L169139) | full-width settings row: `display:flex; align-items:center; justify-content:space-between; margin:0 -32px; padding:7px 32px; cursor:pointer; position:relative`; label 12px lh16 `rgba(0,0,0,.85)` |
| `.RadioButton` (L23372) | `display:block; cursor:pointer; position:relative; margin:0 10px 0 -6px; line-height:22px`; `-icon-container{inline-block 22×22; margin-right:2px; margin-top:-1px}` svg centred; `circle.selected{fill:#57adda}` (Origin `--origin-color-fill-activated-accent`); hidden `-input`; `-input:focus~-icon-container svg{outline:2px solid #57adda; outline-offset:2px; border-radius:50%}`. Focused-selected icon: 22px circle `black@5%` + r3 `#6FBEEA` dot |
| `.CssRadioButton` (L23432) | `display:grid; grid-template-columns:12px auto; gap:8px; cursor:pointer`; `-input{appearance:none; background:transparent; border:1px solid rgba(0,0,0,.4); border-radius:50%}` (Origin border `--origin-color-border-base-default`) |
| `.Dialog-radio-svg` (L37974) | `top:2px; position:relative; margin-right:7px`; native `.Dialog-radio-button{display:none}`; Origin: `background:--origin-color-fill-base-default; border-radius:1000px`; `[stroke=black]{stroke:--origin-color-icon-base-default!important}`; selected (`:has([fill="#6FBEEA"])`) → bg `--origin-color-fill-activated-accent`, inner dot `--origin-color-fill-base-default` |
| `.SliderContainer.switch` (L24860) | `inline-block 30×16`; `.slider{absolute inset 0; background:#57adda; filter:grayscale(93%) brightness(125%) (Snow unchecked); transition:.4s; border-radius:16px; outline:5px solid transparent}`; knob `::before{12×12; left:2px; bottom:2px; background:#fff; border-radius:50%; transition:.1s}`; `.checked>.slider{background:#57adda; filter:none}` knob `translateX(14px)`; `.disabled{opacity:.5}`; `.keyboard-focused{outline:2px solid --origin-color-border-base-active; outline-offset:2px}` (Snow: `box-shadow:0 0 0 3px rgba(0,0,0,.1)`; Carbon `hsla(0,0%,100%,.2)`). Origin unchecked bg `--origin-color-background-neutral-default`, checked `--origin-color-fill-activated-accent`, knob `--origin-color-fill-base-default` |
| `.origin-checkbox` (L4994) | sizes `--origin-checkbox-size-medium:16px; -large:20px; -xlarge:24px`; `-input{appearance:none; border-radius:--origin-radius-1 (4px) (xlarge +2px); border:1px solid border-base-default; background:fill-base-default; transition 150ms cubic-bezier(.4,0,.2,1) on colors/shadow/transform}`; `:checked,:indeterminate{border-color:--origin-color-border-activated-accent; background:--origin-color-fill-activated-accent}` + `::after{inset:0; background:--origin-color-icon-base-inverse}` with `clip-path` polygon check / `polygon(18.75% 43.75%, 81.25% 43.75%, 81.25% 56.25%, 18.75% 56.25%)` dash; `[aria-invalid=true]{border-color:border-critical-default}`; `:disabled{background:fill-base-subdued; cursor:not-allowed; opacity:.4}`; focus-visible ring 2px `border-focus-default` offset 2px; label gap `--origin-space-gap-xsmall` |
| `.origin-radio-button` (L6631) | grid `auto 1fr; gap:1px 8px; border:2px solid transparent; border-radius:4px; margin:-1px; padding:4px`; input `16×16; appearance:none; background:fill-base-default; border:1px solid border-base-default; border-radius:50%; top:-1px`; `:checked{border-width:5px; border-color:--origin-color-border-activated-accent}`; `[data-disabled=true]{cursor:not-allowed; opacity:.4}`; focus-visible 2px ring |
| `.origin-switch` (L7276) | `display:flex; gap:8px; max-width:480px`; sizes `small 36×20`, `medium 42×23`, `large 46×26`, `xlarge 62×34`; input `position:absolute; margin:2px; opacity:0`; svg track `.origin-switch-container{stroke/fill: --origin-color-border-deactivated-accent / fill-deactivated-accent}` → selected `border-activated-accent / fill-activated-accent`; knob `fill-base-default`; check mark `--origin-color-icon-activated-accent`; `.origin-switch-animation{transition:all .15s cubic-bezier(.3,0,.6,1)}`; check fade `.1s`; `[data-disabled=true] .origin-switch-indicator{opacity:.4}`; focus-visible ring `border-radius:--origin-radius-25 (100px)`; `[data-label-display=top|right|hidden]` |
| `.origin-text-field` (L6823) | `display:flex; flex-direction:column; flex:1; gap:4px; min-width:130px`; input `all:unset; background:fill-base-default; border-radius:--origin-radius-medium; border:1px solid border-base-default; color:text-base-default; padding:4px 12px 4px 8px; width:100%`; heights `small 24px/font xsmall`, `medium 32px/small`, `large 40px/medium`, `xlarge 44px/large + radius-large`; `[aria-invalid=true]{border-color:border-critical-default}`; placeholder `text-base-subdued`; `:disabled{border-color:border-base-subdued; cursor:not-allowed}`; `:active{border-color:border-brand-default}`; `.origin-text-field-container:focus-within{outline:2px solid border-focus-default; outline-offset:2px}`; start icon 16px (`padding:0 8px`, input `padding-inline-start: calc(8px+16px+8px)`); clear button 16×16 absolute right, `margin-inline-end:8px` |
| `.origin-select` (L7180) | same chrome as text-field; `.origin-select-inner{appearance:none; padding:4px 32px 4px 12px; line-height:1.5}`; chevron `.origin-icon{position:absolute; right:12px; pointer-events:none}`; container `:focus-within{outline:2px solid border-focus-default; outline-offset:1px}` |

### 3.11 Loading & progress

| Component | Rules |
|---|---|
| `.Loading-skeleton` (L39859) | `height:16px; width:100%; border-radius:4px; background-color:rgba(0,0,0,.08); background-image:linear-gradient(90deg, rgba(255,255,255,0) 0, rgba(255,255,255,.2) 20%, rgba(255,255,255,.5) 60%, rgba(255,255,255,0)); background-size:100px 100%; background-repeat:no-repeat; background-position:left -100px top 0; animation: shine 2s ease infinite` (`shine: to{background-position:right -100px top 0}`) |
| `.origin-skeleton-item-inner` (L5651) | `display:block; border-radius:--origin-radius-small; background:--origin-color-skeleton-fill-default (L #f2f0eb D #474543); overflow:hidden; mix-blend-mode:multiply`; `::after{inset 0; background-image:linear-gradient(90deg, transparent 0%, --origin-color-skeleton-shimmer (L #dedbd5 D #73716d) 50%, transparent 100%); transform:translateX(-100%); animation: origin-skeleton-loader-shimmer 2s ease-in-out infinite}`; `-circle{border-radius:50%; aspect-ratio:1}`; `.origin-skeleton-rectangle{border-radius:2px}`; `.origin-skeleton-label` pill: `absolute top:0 centered; padding:0 8px 2px; border-radius:12px; background:fill-base-default; border:1px solid border-base-subdued; box-shadow:elevation-low; animation: origin-skeleton-loader-fade-in-down 300ms ease-in-out`; reduced-motion → `animation:none` |
| `.origin-circular-loader-container` (L4784) | `--origin-duration:1.2s; --origin-dot-size:calc(size*.22); --origin-radius:calc((size − dot)/2)`; sizes small `16px`, medium `20px`, large `24px`; `animation: origin-circular-loader-spin calc(1.2s*1.6)=1.92s linear infinite`; 6 dots `.origin-circular-loader-dot{absolute; border-radius:50%; transform:rotate(calc(var(--origin-angle)*1deg)) translateY(calc(radius*-1)); animation: origin-circular-loader-fade 1.2s ease-in-out infinite, origin-circular-loader-pulse-size 1s ease-in-out infinite; animation-delay: calc(i*1.2s/6*-1), calc(i*.1667s*-1)}`; fade `0%,100%{opacity:.2} 50%{1}`; pulse-size ±.5px; variant default dot `--origin-color-icon-base-default`, inverse `--origin-color-icon-base-inverse`; reduced motion: container `animation:none`, dots `origin-circular-loader-pulse-opacity 2s` (`.4↔1`) |
| `.Dialog-loading-spinner` | 10×10 svg ring, `opacity:.25`, `rotate-clockwise 1000ms infinite linear` |
| `.PageLoadingSpinner` (L46644) | `position:fixed; top:50%; left:50%; 48×48; border-radius:48px; background:#fff; box-shadow: 0 -1px 8px rgba(0,0,0,.04), 0 2px 8px rgba(0,0,0,.05), 0 4px 12px rgba(0,0,0,.08)`; icon `16×16` centred, fill/stroke `#000` → Origin `--origin-color-icon-base-default` |
| `.Animated-checkmark` (L15259) | `stroke-dasharray:22; stroke-dashoffset:22; stroke:#27acf4; animation: drawCheckmark .5s forwards` (`to{stroke-dashoffset:0}`); container svg `clip-path:inset(0 100% 0 0); animation: revealCheckmark .5s forwards` (`to{clip-path:inset(0)}`) — Snow/Carbon disable the reveal |
| `ProgressRing` (JS L419728) | `<svg h=w=2r>`; track circle `stroke:rgba(191,200,210,.3)`; progress circle `stroke:#27ACF4; strokeDasharray:2π(r−2s); strokeDashoffset: C − progress/100·C; transform:rotate(-90deg) origin 50% 50%`; on change: `animation:'fill-progress 1s linear forwards' delay .1s`; at >99 `transition: stroke-dashoffset 1s`. Used with `radius:14 stroke:2` in the Autocorrect nudge |
| `.origin-branded-loader-*` | brand bobble loader (keyframes `origin-branded-loader-*` L4585–4780) — AI surfaces only; out of scope detail |

### 3.12 Cards

| Element | Snow | Carbon | Origin |
|---|---|---|---|
| `.StatisticCard` | `display:flex; justify-content:space-between; border-radius:4px; padding:14px 8px 14px 16px; margin:9px 16px`; `.clickable{cursor:pointer}`; `.clickable:last-child{margin-bottom:2px}` | | `border-radius:var(--origin-radius-large)` |
| `.StatisticCard-header` | 21px / lh 32px; `color:#141413` | `#fff` | L `#141413` D `#fff` (hardcoded) |
| `.StatisticCard-subheader` | 12px lh16 `top:1px; text-wrap:pretty; color:rgba(0,0,0,.6)` | `#bfbcb6` | `--origin-color-text-base-subdued` |
| `.StatisticCard-tag` | 10px / 600 / lh 12px; `padding:2px 4px 1px; margin-left:8px; top:8px; border-radius:2px; background:#fa9da9; color:#fff` | color `rgba(0,0,0,.75)` | bg `--origin-color-actions-reject`; color `--origin-color-text-base-default`; radius `--origin-radius-small` |
| `.StatisticCard-content-container` | `width:calc(100% - 102px); flex:1 0 0; min-width:0; margin-top:4px` | | |
| `.StatisticCard-number-container` | `width:102px; text-align:center; padding:0 8px` | | |
| `.PrimaryOption` (UpgradeTier) | `width:245px; padding:22px 24px 24px; border-radius:12px; background:hsla(0,0%,100%,.05); box-shadow:0 0 30px 0 rgba(0,0,0,.25)`; gradient border via `::before{inset:0; padding:1px; border-radius:12px; background:linear-gradient(#1cafff,#e1a3f0,#ffb27a); mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0); mask-composite:exclude}` | | |
| `.PrimaryOption-header-badge` | 10px/600/lh12 `padding:3px 4px 1px; border-radius:2px; background:hsla(0,0%,100%,.08)`; `-badge-text{text-transform:uppercase; background:linear-gradient(90deg,#5cc3fa 0%,#a87de8 100%); -webkit-background-clip:text; -webkit-text-fill-color:transparent}` | | |
| `.PrimaryOption-header-text` | `margin-top:9px; display:flex; justify-content:space-between; align-items:center`; title `24px/28px #fff`; price `12px/400; padding-top:5px; hsla(0,0%,100%,.7)` | | title `--origin-color-text-base-default`; price `--origin-color-text-base-subdued` |
| `.PrimaryOption-body` | 14px/400/lh24 `top:3px; margin-bottom:17px`; check svg `12.727×10; stroke-width:1.5; stroke:#a0a4d9; margin-right:10px` | | stroke `--origin-color-text-brand-default` |
| `.SecondaryOption` | `width:182px; padding:20px 18px 17px; font-weight:400; border-radius:0 8px 8px 0; background:hsla(0,0%,100%,.05); box-shadow:2px 2px 18px 0 rgba(0,0,0,.25)`; `::before` 1.1px gradient edge `linear-gradient(to left bottom, rgba(255,255,255,.1), rgba(255,255,255,0))` | | |

### 3.13 Overlay / backdrop

| Element | Rules |
|---|---|
| `.Overlay` | `position:absolute; inset:0`; `.centerContent{display:flex; justify-content:center; align-items:center}`; `.centerContent:has(.Dialog-Share-Thread.isDemoAccount){margin-bottom:170px}`; `.centerContent:has(.EditCalendarEvent-Dialog){z-index:3000}` |
| `.Overlay-backdrop` | `position:absolute; inset:0; background-color:rgba(0,0,0,.5)`; `.Overlay-darker{background-color:rgba(0,0,0,.9)}`; `.Overlay-native-inbox-zero{visibility:hidden}` (Electron draws its own) / `.isElectronNativeWithoutBackdrop &{visibility:unset; position:fixed}` |
| transitions | `.Overlay-transition-appear, -enter{opacity:0}` → `-appear-active, -enter-active{opacity:1; transition:opacity 200ms ease}`; `-exit{opacity:1}` → `-exit-active{opacity:0; transition:opacity 200ms ease}` (JS timeout 250ms) |
| `.origin-modal-container` | `position:fixed; top:0; width/height:100%; display:flex; center; background:--origin-color-background-overlay-default (#47454399 = 60% warm grey); z-index:--origin-z-index-modal (1000); animation: origin-modal-fade-in .2s ease-in-out forwards`; `.hide` → fade-out |
| `.origin-modal-overlay` | `background:fill-base-default; border-radius:--origin-radius-5 (20px); border:1px solid border-base-subdued; box-shadow:elevation-base-high; animation: fade-in + origin-modal-scale-in (.8→1) .2s`; `.hide` scale-out |
| `.origin-modal-content` | `flex column; max-height:75vh; min-width:320px`; `.origin-modal-small{width:480px}`, `-medium{width:640px}`; header `padding:32px 80px 16px 32px`; description `margin-top:8px; color:text-base-subdued`; close button `absolute right/top 0; padding:16px; z-index:10`; body `flex-grow:1; padding:8px 32px 32px; overflow:auto`; `-body-border-top{border-top:1px solid border-base-subdued}`; footer `flex; min/max-height:32px; padding:12px 32px 32px` |
| `.Backdrop` (wallpaper) | `position:fixed; inset 0; background-size:cover; will-change:opacity`; `img/video{object-fit:cover; object-position:50% 50%}`; `.error{background-image:url(.../backdrop.45f2d786e8adff67533e.jpg)}` |

### 3.14 Z-index ladder (effective)

| z | Who | Notes |
|---|---|---|
| 1 | `.RightPane-nudge`, `.Dialog-close` | local |
| 2 | `.Dropdown` | |
| 100 | `.HintTooltip`, `.LinkPreview`, `.CRMCreateContact-footer` | within LayerTarget-tooltip |
| 250–254 | calendar event blocks (hover/focused/active) | |
| 300 | `.SYWAddEventIndicator` | |
| 999 | `.AIAgent` | |
| 1000 | `.NotificationsStack`; CSS-module `_modalOverlay`, `_scrim`, `_popover`, `_hoverBox`; `--origin-z-index-modal` | |
| 1001 | `.Tooltip.Tooltip-aboveLayeredNotification` | notification action tooltips |
| 1010 / 1020 | `--origin-z-index-popover` / `--origin-z-index-tooltip` | origin DS |
| 1500 | `.HierarchicalSelectorItem-submenu` | |
| 2000 | selector lists (`.ContactSelectorList`, `.HierarchicalSelectorList`, `.CRMFieldSearch-results-list`, `.rdp-root`), `_toastContainer`, `_portalContainer` | |
| 2001 | `.ThreadPane-header-container` | |
| 2999 | `.ThreadListHighlight-bar` | |
| 3000 | `.Overlay.centerContent:has(.EditCalendarEvent-Dialog)` | |
| 3001 | `body.griddy *` debug grid | ignore |
| 3002 | `.Tooltip` (default) | above everything incl. dialogs |
| 3003 | `#engagement-toast-container` (Amplitude) | |
| 3004 | `.Command` (palette) | |
| 3005 | `.Alert-container-overlay` | alerts beat palette and dialogs |
| 3006 | (3 rules, calendar) | |
| 99999 | `--origin-z-index-top` | |
| 2147483647 | 2 rules (print/iframe guards) | |

Dialog overlay itself has **no** z-index: it relies on living in `LayerTarget-modal`, which is after the app root in DOM order.

### 3.15 Scrollbars

Two mechanisms:

1. **SimpleBar** (`[data-simplebar]`) wraps `Dialog`, `Dialog-scrollable`, thread lists etc. Native scrollbar hidden (`scrollbar-width:none; ::-webkit-scrollbar{display:none; width:0; height:0}`). Track `.simplebar-track.simplebar-vertical{width:11px}` / horizontal `height:11px`; thumb `.simplebar-scrollbar{min-height:10px}::before{content:''; background:#000; border-radius:7px; inset:2px; opacity:0; transition:opacity .2s .5s linear}`; visible `.simplebar-visible::before{opacity:.5; transition-delay:0s; transition-duration:0s}`; `.Scrollbar-Outline::before{box-shadow:0 0 0 1px hsla(0,0%,100%,.15)}` (used on dark backgrounds, prop `showOutline`); `.simplebar-hide-scrollbar` hides entirely (prop `hideScrollbars`); `.simplebar-flex-container{display:flex}` (prop `flexContainer`); `.ComposeForm-Scroll .simplebar-vertical{right:-14px}`.
2. **Native overlay pattern** (e.g. `.AIPrompt-form`, `.ReadStatusDetail .content`, `.CalendarEventDescription-ScrollContainer`): `@property --scroll-opacity{syntax:"<number>"; initial-value:0; inherits:true}`; `::-webkit-scrollbar{background:transparent; width:11px; height:11px}` (Carbon 12px); `::-webkit-scrollbar-track{background:transparent}`; `::-webkit-scrollbar-thumb{width:7px; height:7px; border:2px solid transparent; background:rgba(0,0,0,var(--scroll-opacity)); background-clip:padding-box; border-radius:100px}`; Carbon thumb `box-shadow:0 0 0 .75px hsla(0,0%,100%,.2) inset` (active `.4`); element `--scroll-opacity:0; transition:--scroll-opacity .2s ease-in-out`; `.showScrollBar, ::-webkit-scrollbar-thumb:hover{--scroll-opacity:.5}`; `::-webkit-resizer, ::-webkit-scrollbar-button, ::-webkit-scrollbar-corner{display:none}`. Scrollbar auto-hide timing constant `SCROLLBAR_MOUSEMOVE: 1000ms`.
3. Origin menus: `::-webkit-scrollbar{width:12px}`, track `margin-block:20px; background:transparent`, thumb `border:2px solid transparent; border-radius:100px; background:--origin-color-border-base-subdued; background-clip:padding-box`; also `scrollbar-width:thin; scrollbar-color: var(--origin-color-border-base-subdued) transparent; scrollbar-gutter:stable` in CSS-module components.

### 3.16 Focus-visible conventions

* Origin DS: `outline: 2px solid var(--origin-color-border-focus-default); outline-offset: 2px` on `:focus-visible` (fallback `:focus` under `@supports not selector(:focus-visible)`, with `:focus:not(:-moz-focusring){outline:none}`). Applied to buttons, checkbox input, radio input, switch indicator (`border-radius:100px`), text-field/select containers (`:focus-within`, offset 2px / 1px), links, badges, data-table rows, accordion summaries.
* Legacy app: focus is mostly *programmatic* (`keyboard-focused` class set by JS, e.g. `.DropdownSelector-button.keyboard-focused`, `.SliderContainer .slider.keyboard-focused`) using `outline:2px solid var(--origin-color-border-base-active); outline-offset:2px`; Snow/Carbon replace with `box-shadow:0 0 0 3px rgba(0,0,0,.1)` or `outline:none`.
* `.Dialog-action:focus-visible` uses `--origin-color-button-primary-fill-default` as ring colour.
* Checkbox focus = 14×2px underline bar (`.Checkbox.focused::after`).
* Alerts/dialogs trap focus via `FocusRegion` (`region=ALERT|DIALOG`), not via DOM `inert`.

### 3.17 Shared @keyframes (names must match for class-level reuse)

| Name | Frames | Used by |
|---|---|---|
| `breathe` | `0%{opacity:.5} 100%{opacity:1}` | generic pulsing (`Key-breathe`, `Tutorial-breathe`, `EndSplash-Pulse` identical; `Command-breathe`/`ComposeForm-breathe` use `.3→1`) |
| `shake` | `0%{translateX(0)} 50%{translateX(10px)} 100%{translateX(0)}` | invalid input nudge (`Command-shake` identical; `Keystroke-shake`: `25%{-4px} 75%{4px}`) |
| `shine` | `to{background-position:right -100px top 0}` | `.Loading-skeleton` 2s ease infinite |
| `fadeIn` | `0%{opacity:0} 100%{1}` | `.Tooltip` 200ms, `.HintTooltip` 500ms |
| `fade-in` / `fade-out` / `fadeOut` | opacity 0→1 / 1→0 | CSS-module overlays |
| `scale-in` / `scale-out` | `scale(.8)→1` / `1→.8` | popovers |
| `origin-modal-fade-in/-out`, `origin-modal-scale-in/-out` | same as above; duration `--origin-animation-duration: .2s` | origin modal |
| `fade-in-down` / `origin-skeleton-loader-fade-in-down` | `from{translateY(-10px); opacity:0} to{0;1}` | skeleton label, menus |
| `slideIn` | `0%{translateY(20px); opacity:0} 100%{0;1}` | login/sheets |
| `delayedFadeIn` | `0%,43%{opacity:0} 100%{1}` | deferred spinners |
| `wait` | `0%,100%{opacity:0}` | hold-invisible placeholder |
| `rotate` / `rotate-clockwise` / `spin` / `gradient-loading-spin` | `to{rotate(360deg)}` | spinners (1000ms linear infinite) |
| `spinner` | `0%{stroke-dasharray:1px,200px; offset:1px} 50%{89px,200px; -35px} 100%{89px,200px; -124px}` | SVG arc spinner |
| `shimmer` / `origin-skeleton-loader-shimmer` | `100%{translateX(100%)}` | skeleton sheen 2s ease-in-out |
| `animate-placeholder` | `0%{background-position-x:-180px} 100%{700px}` | text placeholder shimmer |
| `drawCheckmark` / `revealCheckmark` | `to{stroke-dashoffset:0}` / `to{clip-path:inset(0)}` | `.Animated-checkmark` .5s |
| `show-pulse-hide` | `0%{scale(0)} 18.75%{.9} 37.5%{.7} 56%{.9} 75%{0} 100%{0}` | badge pop |
| `nudge-slide-in` / `nudge-slide-out` | `0%{opacity:0}` / `100%{opacity:0}` (.7s) | sidebar nudges |
| `nudge-beacon` | `0%{scale(1);opacity:1} 50%,100%{scale(2.75);opacity:0}` 1.5s ease-in-out infinite | pin beacon |
| `traySlideUp` | `0%{bottom:-14px} 100%{bottom:-7px}` | comment tray |
| `slide-in` / `slide-in-and-out` | `100%{left:0;opacity:1}` / `25%,70%{left:0;opacity:1} 90%{left:-100px;opacity:0}` | tutorial bar |
| `Command-gradient` | `0%{background-position:100% 50%} 100%{0% 50%}` | AI gradient text |
| `border-gradient-rotate` | `to{--angle:360deg}` | AI card borders |
| `origin-circular-loader-spin/-fade/-pulse-size/-pulse-opacity` | see §3.11 | loader |
| `origin-ellipse-pulse` / `origin-squircle-pulse` | `0%,15%{1} 35%,65%{0} 85%,100%{1}` / scale 0→1→0 | branded loader |

### 3.18 Transition conventions (frequency-weighted)

* Durations: **150ms** (276 uses — hover colour/opacity/box-shadow), 200ms (81 — overlays, expanders), 100ms (40 — border/shadow focus), 250ms (overlay JS), 300ms, 64–66ms linear (checkbox/icon fill), 50ms (dropdown flash).
* Easings: `ease` default; `cubic-bezier(.19,1,.22,1)` (expo-out, 22) and `cubic-bezier(.22,1,.36,1)` (12) for panel motion; `cubic-bezier(.4,0,.2,1)` (material standard, 14) for origin inputs; `cubic-bezier(.25,.46,.45,.94)` (ease-out-quad, 8) for toast shadows; `cubic-bezier(.3,0,.6,1)` for switches.
* Animations: 1000ms (spinners), 2s (skeleton/shine, toast fade-out), 8s (auto-hide timers are JS, not CSS).
* Always pair with `@media (prefers-reduced-motion: reduce)` → `animation:none` / `transition-duration:0ms` (origin does; legacy mostly does not — add it in the clone).

---

## 4. Behavior & interactions

### 4.1 Dialog lifecycle

| Step | Behavior |
|---|---|
| open | `viewState.showDialog(id, props)` → `tree.dialog=id; isDialogVisible=true; dialogProps=props; setFocusRegion("DIALOG")`. `DialogOverlay` renders `Overlay.centerContent show`; CSSTransition appear 250ms (`opacity 0→1 200ms ease`). |
| mount | `Dialog` registers `RegionalShortcuts.inRegion(region ?? DIALOG)`: `esc` → `props.onEscape ?? close`; `mod+enter` → clicks first enabled primary button (`button.primaryAction` else `button.Dialog-action:not(.isSecondary):not(.isTertiary)`), ignores key-repeat. `props.setUpShortcuts(rs)` lets each dialog add more. |
| focus | `Dialog-content` is a `FocusRegion` with `tabIndex=-1`; `props.setFocus` is called on activation. Header has `tabIndex=-1` so screen readers can be pointed at it. |
| close | `close()` → `props.onClose?.()` else `run(new HideDialog)` → `isDialogVisible=false`; overlay exit 250ms; `onExited → viewState.unsetDialog()` (`dialog=null; setFocusToPrimaryRegion()`). Clicking `.Overlay-backdrop` → `_handleOverlayClick` → asks registered `OverlayClickHandlerStack` handlers (a dialog may veto, e.g. unsaved changes → `showAlert("Your changes will not be saved.", {title:"Discard changes?"})`) else `HideDialog`. |
| close button | click or `Enter` keydown on `.Dialog-close`; `closeGoesBack` swaps X for a back arrow (multi-step dialogs). `hideClose` removes it (marketing dialogs render their own `<Name>-close`). |
| scroll | SimpleBar wraps the whole dialog unless `useSimpleBar=false`; `stickyFooter` keeps `.Dialog-action-container` outside the scroller. `max-height: calc(100% - 72px)` of the overlay. |
| theming | `data-origin-theme` / `data-origin-mode` pass-through lets a dialog force light mode (e.g. Auto Archive forces `light`); dark theme inverts the X icon unless `data-origin-mode=light`. |
| offline | `Dialog-offline` 340px compact card used by `SALESFORCE_CONTACT_FORM_OFFLINE`, `HUBSPOT_CONTACT_FORM_OFFLINE`, `SHARE_AVAILABILITY_OFFLINE`: header 14/600, body 14/400 `#4c4c4c`, single primary `Dialog-button` right-aligned. |
| loading | inline `Dialog-loading` ("Saving…" + 10px spinner) replaces the primary action label while async. Skeleton rows (`.Loading-skeleton`) stand in for inputs while settings load. |
| emoji picker | `THREAD_COMMENT_EMOJI_PICKER` uses overlay class `ThreadCommentEmojiPickerOverlay` instead of `centerContent` (anchored, not centred). |

### 4.2 Alert state machine (JS L339985–L340175, L435382)

```
showAlert(text, {tag, title, children, actions=[{name:"OK", perform: hideAlert+focusPrimary}], actionId,
          keepNotificationOnExit=false, onUndo, onEscape, log, userSelectable, easyCopy, wide, scrollable,
          preventDismiss, metricFields})
  → tree.alert = {...}; setFocusRegion(ALERT)
updateAlert(partial) → patch keys, refocus ALERT
hideAlert() → tree.alert=null; unless keepNotificationOnExit also hideNotification()
```

| Input | Result |
|---|---|
| initial `selectedAction` | `actions[0]`; `getDerivedStateFromProps` clamps to a valid index |
| `enter`, `mod+enter`, `space` | activate tab-focused content (`[data-alert-tab-stop]` element) if it is `document.activeElement`, else `selectedAction.perform()` (unless `disabled`) |
| `escape` | perform every action with `esc:true` (typically Cancel/OK); `AlertController` also handles Escape at container level: unless `preventDismiss` → `hideAlert()` + `onEscape?.()` |
| `left` / `right` | (only if >1 action) cycle `selectedAction` — note **right = index −1, left = +1** because actions render primary-right; visual order is `[actions[2] floatLeft] … [actions[1]] [actions[0]]` |
| `tab` / `shift+tab` | cycle through `[actions[0], ...actions.slice(1).reverse(), ...focusableContent]`; focusable content gets real DOM focus, actions become `.selected` |
| `z`, `mod+z` | `alert.onUndo` if provided |
| `mod+c` | if `easyCopy` and no text selection → `CopyAction(text, {confirmation:"Alert copied to clipboard."})`; `easyCopy` auto-sets `subtext = "Press ⌘ C to copy"` (ctrl on Windows) |
| click outside `.Alert` | `_onContainerClick` → dismiss (unless target is `<a>`); all other mouse/keyboard events are stopped from reaching the app, except `mod+c` and `mod+r`/`mod+l` |
| `alert.isDisabled` | hides all actions |
| action `disabled` | `.disabled` class, no click, skipped on Enter |
| `wide` | 582px; `scrollable` → `max-height: calc(100vh − 80px)` |
| `text` string | split on `\n` → `<br/>`; `children` React node rendered in its own `.Alert-text` before `text` |
| `image` | `<img class=Alert-image alt={title|"Alert"}>` 300px wide |
| `log` | wraps each `perform` with profiler `log.perform_alert_action` |

Visual focus: `.Alert-action.selected` gets the primary fill; others stay grey; so the "focused" button is always filled, no separate ring in Snow.

### 4.3 Notification toast controller (JS L388700–L388990, L435471)

```
showNotification(text | ReactNode | null, {type="info", autoHide=true, actions, showActionDivider,
                 onMouseOver, onNotificationTimedOut, actionId, onUserDismiss, onNotificationClose})
  → tree.notificationAlert = {...}   (ignored on demo accounts; "error" logs log.show_error)
hideNotification() → showNotification(null)
action shape: {name, perform(e), key?: "z"|"mod+z"|"mod+shift+z"|"ctralt+t", disabled?, hidden?, isGrey?, icon?,
               keepOnAction?, tooltipTitle?, tooltipFooter?, tooltipStandaloneMessage?}
```

| Event | Behavior |
|---|---|
| new notification | `_clearNotification()` (stops timers, resets to `{text:null,type:"info",autoHide:true}`) then set state and `_startNotificationTimers()` |
| timers | if `autoHide` and `text`: `_hideTimeout = 8000ms` → `_hideNotification()` sets `animateOut=true` (CSS fades `.Notification-transition-layer` opacity over **2s ease-in**) and `_removeTimeout = 2000ms` → `_clearNotification()` → fires `onNotificationTimedOut` (only when not cleared by user). Total visible ≈10s. |
| hover | `onMouseEnter`: `animateOut=false`, stop timers, start `onMouseOver` ticker (fires immediately then every 5s; hard limit 60s then `hideNotification`). `onMouseLeave` (also `window` `blur`): restart 8s timer. Hovering while fading snaps opacity back to 1 (`.Notification-animate-out:hover` rule + 0.2s transition). |
| hidden actions | actions with `hidden:true` render inside `.Notification-expander` (max-width 0 → 131px on hover, 200ms) so e.g. "Undo" shows and "Settings" slides in on hover; separators appear on hover (`showActionDivider` forces them). |
| action click | `_performNotificationAction(i, e)`: unless `keepOnAction` → `_clearNotification(true)` (suppresses `onNotificationTimedOut`); if action is `Undo` with key `z` and the event is a mouse click → `ShowHintTooltipAction(UNDO)` ("Next time, hit Z to undo instantly!"); if name starts with "Instant Send" + key `mod+shift+z` and mouse → hint `INSTANT_SEND`; then `action.perform(e)`; `onUserDismiss?.()` |
| keyboard | controller registers in regions THREAD_LIST_HEADER, THREAD_LIST, ACTION_PANE, THREAD_MESSAGES_HEADER, THREAD_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, READ_ONLY_SNIPPET, AI_HOMEPAGE (+ extras): `z` / `mod+z` → first action whose `key ∈ {"z","mod+z"}`; `mod+shift+z` → action with key `mod+shift+z` (Instant Send). Each then `onUserDismiss?.()` and `preventDefault`. |
| close X | `clearNotification()` + `onUserDismiss` + `onNotificationClose` |
| click body | `Notification-has-onclick` when `onClick` given (file preview) — text turns link colour on hover |
| progress | `progress < 100` → `"{floor}%"` suffix; download toasts `type:"file"`, failures `type:"error"` with action `Settings` (opens `DOWNLOADS_SETTINGS`), success action `Show` (reveal in Finder) |
| stacking | one app toast at a time (new replaces old) **plus** one toast per active download **plus** achievement toasts; rendered newest-first (unshift) in `.NotificationsStack` column, each `margin-top:12px`, bottom-left anchored above status bar (`bottom:32px`; 64px when status bar; 68px inbox-zero; 72px select-all hint) |
| achievements | `AchievementNotification` same chrome; auto-hide 8s → animate-out → remove 2s; hover pauses; click → opens achievements dialog; close X logs `ui.achievement_increment_popup_dismiss` |
| print | hidden |

### 4.4 HintTooltip (keyboard-tip toast)

`showHintTooltip(textParts, {duration=HINT_TOOLTIP 10000ms, onClose})`: clears previous timeout, sets `tree.hintTooltip={showing,textParts,onClose,timeout}`; auto `hideHintTooltip` after duration; exit transition 514ms then `clearHintTooltipTextParts()`. `textParts` is an array of strings and string-arrays (`["Next time, hit ", ["⌘","K"], " to instantly open Superhuman Command!"]`), arrays become `Key` chips. Positioned bottom-centre (`left:50%`, inner `left:-50%`), `bottom` = 18px, raised to 34px with status bar, 48px with popped-out draft, 58px with select-all hint, or `commentMarkerVisibleHeight` clamp `[18, 76]`. Triggered by `ShowHintTooltipAction(type)` after mouse-driven actions (undo, mark done, snooze, compose, search, select, mute, pop-out, reply, go-to-label…). `hideTooltips()` adds `body.hide-tooltip` for 2s (hides all `.Tooltip`), used when opening dialogs from a tooltip-bearing control.

### 4.5 Tooltip hover (HoverTrigger / HoverOverIntent)

* `HoverOverIntent` defaults `{sensitivity:7, interval:100, timeout:0}` (hoverintent algorithm: pointer must move <7px within 100ms polls). `HoverTrigger.defaultProps.timeout = TOOLTIP_HOVER = 150ms` leave-delay; `TOOLTIP_HOVER_WITH_DELAY = 300ms` for delayed variants. `showOnFocus` opens on focus; `hideOnClick`/`closeOnClick` close on click; `tooltipNotSticky` prevents hovering the tooltip itself from keeping it open; `closeWhenNotVisible` uses an IntersectionObserver to close when target scrolls away; `disabled`/`open` props override.
* Positioning via Tether: `attachment`/`targetAttachment` strings ("bottom middle" → "top middle"), `offset` ("-10 0"), constraints `[{attachment:"together", pin:true, to: isElectronNative ? "scrollParent" : "window"}]`; element gets `.repositioning` during moves. Rendered through `Layer(target="tethered")`.
* `Tooltip` placement classes only control the 8px gutter; actual side is Tether's job. `Tooltip-no-mouse` for pure hints; `Tooltip-belowOverlay` when a tooltip must sit under a dialog.

### 4.6 MessageBar (top status bar)

Rendered by the status-bar controller when `isStatusBarActive({network, billing, quickTipsVisible, isDemoAccount, launchDarklyCustomBannerMessage})`. Known instances (JS L205737, L331636–L332473, L339978):

| Color | Title / description | Dismiss |
|---|---|---|
| default (blue) | offline: `"Offline"`-style network message (unconfirmed exact copy) | none |
| `red` | billing failure / trial expiry: `"{msg} To keep using Superhuman, click here."`, `isClickable` → billing | none |
| `purple` | trial-ends banner with `KeyCode` chip (`"… To keep access, hit ⌘ K …"`) | X |
| `slate` | AI disclaimer: `"Superhuman uses AI and may occasionally make mistakes. Please double-check all responses before taking any action."` `align:"center"`; AI-triage quick tips | X → `aiDisclaimerBannerVisible=false` |
| `green` | `title:"Out of Office Reply is On"`, `"To turn off automatic replies, hit <KeyCode>…"` | X |
| `gradient` | quick tips (`align:"center"`, `.MessageBar-quick-tip` with `KeyGroup`/`Keyword`/`MessageBar-dot`) and announcements | X (`closeTooltip` e.g. "Hide quick tips") |
| `""` | CMEK revoked: `"Your organization's encryption key has been removed and your AI features will not work as expected. Please contact your Admin."` | |

Height 32px max; bar is `flex:1` inside the app header row and pushes the `NotificationsStack` up (`isLayeredWithStatusBar`). Description overflow fades out on the right via mask. `MessageBar-close` has a hover tooltip (`closeTooltip`) and `showOnFocus`.

### 4.7 Nudges (right-pane sidebar)

`SidebarNudges` picks the first eligible nudge from an ordered list `{id, component, shouldDisplay(state, firstNudgedAt), metricFields}`; `developerNudgesVisible` forces display. Appears with `.slide-in` (0.7s fade), dismiss → `.slide-out` (0.7s, delay .3s) then unmount. Click on container runs the nudge's CTA; `.Nudge-close` dismisses and stores `SetNudgeSettingAction({nudgeId, setting: FIRST_NUDGED_AT|DISMISSED_AT, occurredAt})` (confirmed for FIRST_NUDGED_AT; dismissed-at key name unconfirmed). Known nudges: NEW_TERMS, IZW_INCENTIVE, AUTO_REMINDER_RETURNED, SLACK_COPY_LINK, team-join-request (`Nudge-tjr-*`, Approve/Reject buttons), reverse-free-trial `Upgrade` button with hover tooltip `"You're on a free trial of the Business plan! Your plan will automatically downgrade to our Starter plan {today|in N day(s)}."`, Autocorrect re-initialising progress (`ProgressRing` → animated check, `"Enabling Autocorrect for {langs}."` → `"Autocorrect enabled for {langs}."`), download-mobile, group-training, hide-empty-split, seats-fill day 7/14/30, superhuman-joiner, tour.

### 4.8 Dropdown (command footer selector)

Focusable root (`tabIndex=0`): `onKeyDown`/`onKeyUp` handle arrows (highlight), Enter (select), Escape (`_onKeyDownCapture` closes, stops propagation); `onBlur` closes. `cycle()` advances value with wrap and sets `.Dropdown-flash` for 50ms (instant visual pop). Options `{value, text}`; click on `.Dropdown-button` toggles `.Dropdown-open` which displays `.Dropdown-menu` (right-aligned list, 32px rows, highlighted row `#e4e4e4`). Mouse-over sets highlight.

### 4.9 GenericList / GenericDropdown

`GenericList({title, options:[{value,label,disabled,hasDivider,className,render}], onSelect(value), onClose})` — plain click list in a 6px-radius elevated card; no built-in keyboard nav (host wraps in a `HoverTrigger`/popover). `GenericDropdown` is a `<button>` row (underline style) whose popover is a white `Tooltip.GenericDropdown-items-list-tooltip` listing `GenericDropdown-item-row` entries; multi-select renders chips with "·"/"," separators and an X to clear; disabled rows `opacity .4`.

### 4.10 Switches, checkboxes, radios

* `SliderContainer.switch` toggles `.checked` on the container; keyboard focus adds `.keyboard-focused` to `.slider`. Track `.4s`, knob `.1s` → knob snaps then track colour follows.
* `Checkbox` is a background-image span; checked state via `.checked` or sibling `input:checked ~ .Checkbox`; 64ms opacity transition; focus underline.
* `RadioButton` uses a visually hidden `<input>` + custom 22px svg; focus ring on svg.
* Origin controls are native inputs with `appearance:none` and CSS-drawn marks; indeterminate supported on checkbox.

### 4.11 Keyboard reference (all confirmed in source)

| Context | Keys | Action |
|---|---|---|
| Dialog | `esc` | close (or `onEscape`) |
| Dialog | `mod+enter` | click primary action |
| Dialog close X | `Enter` | click |
| Alert | `enter`, `mod+enter`, `space` | activate selected/focused |
| Alert | `escape` | perform `esc:true` actions / dismiss |
| Alert | `left`, `right` | move selection (when >1 action) |
| Alert | `tab`, `shift+tab` | cycle actions and `[data-alert-tab-stop]` content |
| Alert | `z`, `mod+z` | `onUndo` |
| Alert | `mod+c` | copy text (`easyCopy`) |
| Toast (list/thread regions) | `z`, `mod+z` | Undo action |
| Toast | `mod+shift+z` | Instant Send action |
| Dropdown | `up/down`, `enter`, `esc` | navigate/select/close (unconfirmed exact arrow handling; inferred from `highlightedIdx` + `_onKeyDown`) |

---

## 5. Data & API touched

| Surface | State (Baobab tree paths) | Backend |
|---|---|---|
| Dialog | `dialog` (id), `isDialogVisible`, `dialogProps`, focus region `DIALOG` | none directly; each dialog's body calls its own `/~backend/v3/*` (settings, labels, share links) — see feature specs |
| Alert | `alert` object (see §4.2); focus region `ALERT`; profiler `log.show_alert`, `log.perform_alert_action` | none |
| Notification | `notificationAlert`, `attachmentDownloads[fileId]{state, progress, fileName, downloadPath, previewPath, savePath, forPreview, errorType, notificationCleared, animateOut}`, `achievementNotifications[]{type, completedCount, nextGoalCount}`, `leftPane.visible`, `hideUIChrome`, `notificationsUseInboxZeroStyle`, `showSelectAllHint`, status-bar visibility | Undo actions re-run modifiers (`UndoThreadAction.getUndoModifier → refreshFromProvider`); downloads via `window.ElectronFileDownloads.showFile/previewFile` |
| HintTooltip | `hintTooltip{showing, textParts, onClose, timeout}`, `showSelectAllHint`, `hasPoppedOutDraft`, `notification.network`, `userSettings.billing`, `quickTipsVisible`, `commentMarkerVisibleHeight`, `launchDarklyCustomBannerMessage` | none |
| MessageBar | `aiDisclaimerBannerVisible`, network/billing/quick-tips state, LaunchDarkly custom banner | none |
| Nudges | `developerNudgesVisible[]`, `toggleNudge`, `slackCopyLinkNudge{threadId, subject, link}`, nudge settings via `SetNudgeSettingAction` (persisted user setting; endpoint unconfirmed — likely `/~backend/v3/user_settings`) | profiler events `ui.slack_copy_link_nudge_cta_clicked` etc. |
| Overlay | `atInboxZero`; `window.NativeApi.setOverlayState({show,darker})` (Electron IPC) | none |
| Tooltip | `body.hide-tooltip` class (2s) | none |

Dialog IDs (`cR.Qal`, JS L127726): ACCOUNT_SETTINGS, ACHIEVEMENTS, ADD_ACCOUNT_OVERLAY, ADD_TO_TEAM, AI_AGENT_FEEDBACK, AI_AGENT_CREATE_DRAFT_FEEDBACK, AI_AGENT_CREATE_CALENDAR_EVENT_FEEDBACK, AI_HOMEPAGE_TASK_FEEDBACK, AI_HOMEPAGE_PERSONALIZE, AI_CREATE_CALENDAR_EVENT_FEEDBACK, AI_COMPOSE_FEEDBACK, AI_SETTINGS, AI_TRIAGE_FEEDBACK, AI_ACTIVATE, AI_UPGRADE, AI_CMEK_REVOKED, AUTO_ADVANCE_SETTINGS, AUTO_BCC_SETTINGS, AUTO_DRAFT_FEEDBACK, AUTO_DRAFT_SETTINGS, AUTO_LABELS_SETTINGS, AUTO_ARCHIVE_SETTINGS, AUTO_REMINDER_FEEDBACK, AUTO_RESPONSES_FEEDBACK, CREATE_UPDATE_AUTO_LABEL, AUTO_LABEL_DETAIL, AUTO_LABEL_TEMPLATE_LIBRARY, AUTO_LABEL_LIBRARY_DETAIL, NEW_AUTO_LABEL_FROM_AUTO_LABEL_SETTINGS, AUTOCORRECT_SETTINGS, BLOCK_SETTINGS, BULK_ACTION_SETTINGS, CALENDAR_SETTINGS, SCHEDULING_SETTINGS, CREATE_SPLIT_INBOX, CRM_UPGRADE, DELETE_CALENDAR_EVENT, EDIT_CALENDAR_EVENT, ENTERPRISE_UPSELL, DOWNLOADS_SETTINGS, EMOJI_SKIN_TONE_SETTINGS, GET_ME_TO_ZERO, HIDE_EMPTY_SPLITS_SETTINGS, HUBSPOT_CONTACT_FORM_OFFLINE, HUBSPOT_SETTINGS, PIPEDRIVE_SETTINGS, IMPROVE_GUEST_CONVERSION, INSTANT_INTRO_SETTINGS, INTERSTITIAL_SETTINGS, INVITE, MCP_SETTINGS, MOBILE_DOWNLOAD, NOTIFICATION_SETTINGS, PERSONALIZATION_SETTINGS, PRIVACY_SETTINGS, PUBLIC_SHARED_THREAD, REMINDER_SETTINGS, REVERSE_FREE_TRIAL, REVERSE_FREE_TRIAL_WELCOME, SALESFORCE_CONTACT_FORM_OFFLINE, SALESFORCE_SETTINGS, SEMANTIC_SEARCH_FEEDBACK, SHARE_AVAILABILITY_OFFLINE, SHARE_COMMENT_CONFIRM, SHARE_DRAFT, SHARE_THREAD, THREAD_COMMENT_EMOJI_PICKER, SHOW_FIRST_ACHIEVEMENT, SHOW_IZ_ACHIEVEMENTS, SHOW_MARK_DONE_ACHIEVEMENTS, SHOW_SEND_ACHIEVEMENTS, SIGNATURE_SETTINGS, SPLIT_INBOX_SETTINGS_CONTROLLER, THEME_SETTINGS, TLDR_FEEDBACK, AUTOLABELS_FEEDBACK, UPGRADE_TIER, USE_SHARE_THREAD_INSTEAD, USE_COMMENTS_INSTEAD, OUT_OF_OFFICE_REPLY_GOOGLE, OUT_OF_OFFICE_REPLY_OUTLOOK, KNOWLEDGE_BASE_DIALOG.

Timing constants (`cR.fTp`, JS L127620): `HINT_TOOLTIP:10000`, `TOOLTIP_HOVER:150`, `TOOLTIP_HOVER_WITH_DELAY:300`, `SCROLLBAR_MOUSEMOVE:1000`, `BEFORE_RENDERS_LOADING:1000`, `IMAGE:10000`, `NETWORK_REQUEST:300000`.

---

## 6. Strings (exact)

### 6.1 Alert titles (count in source)
`"Sorry!"` (41), `"Almost there…"` (11), `"Something went wrong…"` (4), `"Discard changes?"` (4), `"Upgrade to Business plan?"` (3), `"Temporal anomaly…"`, `"Something went wrong"`, `"Requires upgrade to Business plan"`, `"One last thing…"`, `"Offline"`, `"Deny Request"`, `"Approve Request"`, `"Conversation is already shared"`, `"Auto Draft Sources"`, `"Are you sure?"`, `"Activate Superhuman AI?"`, `"You're Offline"`, `"You are offline"`, `"Wrong email"`, `"We're unable to open this link"`, `"Version Info"`, `"Upgrade Superhuman Mail"`, `"Update Superhuman AI?"`, `"Update Required"`, `"Update existing Split Inbox?"`, `"Update Available"`, `"Type a name for the token"`, `"Turn on Read Statuses to access Recent Opens"`, `"Set Out of Office Reply?"`, `"Save Snippet?"`, `"RSVP faster next time"`, `"Remove from your team"`, `"MCP server disabled"`, `"Keep important messages in Important"`, `"IZ Debug Mode"`, `"Hide empty Split Inboxes for all Splits?"`, `"Follow up on time, every time"`, `"Error loading shared conversation"`, `"Error from HubSpot"`.

### 6.2 Alert action names
`"OK"` (34, default), `"Cancel"` (19), `"See Message"` (8), `"Undo"`, `"Continue"`, `"Ok"`, `"Enable"`, `"Sign in"`, `"No Thanks"`/`"No thanks"`, `"Maybe later"`, `"Learn More"`, `"Got it"`/`"Got it!"`, `"Deny"`, `"Approve"`, `"Upgrade"`, `"Turn on for all splits"`, `"Settings"`, `"Set reply"`, `"Set reminder"`, `"Save"`, `"Retry"`, `"Remove"`, `"Out of Office Reply Settings"`, `"Keep inviting"`, `"Keep invitation"`, `"I'm Sure"`/`"I'm sure"`, `"Go Back"`/`"Go back"`, `"Get Started"`, `"Edit team name"`, `"Downloads"`, `"Download"`, `"Do it later"`, `"Dismiss"`, `"Discard"`, `"Desktop"`.

### 6.3 Alert body texts (selection)
`"Your changes will not be saved."`, `"Your settings will not be saved."`, `"Please go online to respond to this invitation."`, `"Failed to generate MCP token."`, `"Auto Labels needs Superhuman AI."`, `"Your message doesn't have a subject."`, `"Please add at least one recipient."`, `"Please enter a valid email address for each guest."`, `"You need to be on a team to comment."`, `"You cannot create share conversation links while offline."`, `"Undo Send failed due to poor internet connectivity…"`, `"This message is too large for Gmail. Shorten the message or remove attachments."`, `"Message failed to send because some attachments failed to upload."`, `"Sending failed. Please check your connection and try again shortly."`, `"Something went wrong. Please try again in a minute."`, `"Please try again."`, `"We can't yet attach folders. You can try attaching a compressed archive of the folder."`, `"Superhuman Mail needs to connect to the internet to update. Please check your connection and try again."`, `"Superhuman could not complete the update. Please check your connection and try again."`.
Offline alerts (`showOfflineAlert`, title `"Sorry!"`, action `"OK"` esc): `"This conversation is not available offline.\nPlease check your connection and try again."`, `"This attachment is not available offline.\n…"`, `"These attachments are not available offline.\n…"`, `"This message is already scheduled.\nTo change it, please go online."`, `"We're working hard to make Superhuman Mail fully function offline. In the meantime, please check your internet connection and try again."`.
Subtext: `"Press ⌘ C to copy"` (`"Press ctrl C to copy"` on Windows). Copy confirmation: `"Alert copied to clipboard."`.

### 6.4 Notification texts
Success/info: `"Feedback sent!"`, `"Unsubscribed."`, `"Auto Archive settings updated."`, `"Your plan has been upgraded."`, `"Upgrade request sent!"`, `"Undoing Get Me To Zero."`, `"Undoing…"`, `"Marking as Done."`, `"Team invite sent."`, `"Task removed."`, `"Task marked done."`, `"Split Inboxes updated."`, `"Scheduling undone."`, `"Preparing to download…"`, `"Personalization updated."`, `"Personalization settings updated."`, `"Out of Office Reply settings updated."`, `"Join request sent!"`, `"Join request will be sent when online!"`, `"Unsubscribe will happen when online."`, `"Event edit undone."`, `"Event deletion undone."`, `"Draft replaced"`, `"Draft inserted"`, `"Copied to clipboard."`, `"Conversation shared."`, `"Conversation shared and comment sent."`, `"Conversation link copied to clipboard."`, `"Contact added to HubSpot sequence."`, `"Comment discarded."`, `"Chat deleted."`, `"Changes saved."`, `"Booking Page deleted."`, `"This Split Inbox is hidden when empty."`, `` `Downloaded ${name}` ``.
Errors (`type:"error"`): `"Sorry! Something went wrong."`, `"Sorry! Failed to save draft."`, `"Sorry! Failed to load conversation."`, `"Sorry! Failed to create label."`, `"Sorry! Failed to create folder."`, `"Sorry! Failed to save settings. Please try again later."`, `"Sorry! Failed to stop syncing with Slack."`, `"Sorry! Failed to discard that session."`, `"Sorry! This task could not be discarded."`, `"Sorry! This Snippet is still sharing and can't be edited, try again later."`, `"Sorry! Failed to undo remove labels."`, `"Failed to update Auto Archive Settings. Please try again."`, `"Failed to update Auto Label. Please try again."`, `"Failed to create Auto Label. Please try again."`, `"We were unable to delete this Auto Label. Please try again."`, `"Event update failed."`, `"Event deletion failed."`, `"Scheduling failed."`, `"RSVP not saved because event has changed."`, `"Failed to respond to a calendar invitation."`, `"You do not have permission to edit this event."`, `"An error occurred. Please try again later."`, `"Upgrade request failed. Please try again later."`, `"Selected time has passed. Please pick a new time to send."`, `"Slots cannot be added in the past."`, `"Include at least one attendee to share availability."`, `"No availability this week"`, `"Label name cannot be empty."`, `"Folder name cannot be empty."`, `"Sources took too long to load. Please try again."`, `"Failed to load sources. Please try again."`, `"Failed to add."`, `"We encountered an error while pasting. Please copy your content again and try once more."`.
Downloads: `"Download failed: not allowed to save to the selected download folder"`, `"Download failed: disk or drive not available"`, `"Download failed: disk space insufficient"`, `"Download failed: security software may have blocked the download"`, `"Download failed: could not save file"`, `"Download failed: invalid save location"`, `` `Failed downloading ${fileName}` ``; actions `"Show"`, `"Settings"`.
Toast action names: `"Undo"` (key `z`), `"Split Inbox Settings"`, `"Auto Label Settings"`, `"Settings"`, `"Personalization Settings"`, `"Auto BCC Settings"`, `"Auto Archive Settings"`, `"Auto Draft Settings"`, `"Out of Office Reply Settings"`, `"Try Again"`, `"Show next availability"`, `"Cancel"`, `"Instant Send…"` (key `mod+shift+z`). Achievement CTA `"View Achievements"`.

### 6.5 Hint tooltip text parts
`["Next time, hit ", ["Z"], " to undo instantly!"]`, `["Next time, hit ", ["E"], " to Mark Done instantly!"]`, `["Next time, hit ", ["shift","E"], " to Mark not Done!"]`, `["Next time, hit ", ["H"], " to set a Reminder instantly!"]`, `["Next time, hit ", ["C"], " to compose instantly!"]`, `["Next time, hit ", ["/"], " to search instantly!"]`, `["Next time, hit ", ["⌘","K"], " to instantly open Superhuman Command!"]`, `["Next time, hit ", ["R"], " to reply instantly!"]`, `["Next time, hit ", ["G"], " then ", [key], " to go to {label} instantly!"]`, `["Next time, hit ", ["⌘","K"], " and enter the label to go there faster!"]`, `["Next time, just type ", [";"], " to use a Snippet inline!"]`, `["Next time, hit ", ["⌘","D"], " to instantly move from your draft!"]` / `"… move to your draft!"`, `["Next time, hit ", ["⌘","shift","P"], " to pop out your draft!"]` / `"… pop in your draft!"`, `["Tip: hit ", ["⌘","shift","P"], " to pop out your draft!"]`, `["Next time, hit ", ["esc"], " to instantly close your draft!"]`, `["Tip: you can hit ", ["X"], " to select conversations!"]` / `"… deselect …"`, `["Want to select everything before this conversation? Hit ", ["⌘","A"], "!"]`, `["Want to mute this conversation? Hit ", ["shift","M"]]` / unmute, `["Hit ", ["⌘","shift","H"], " to toggle this reminder setting!"]`.

### 6.6 Other
Dialog close a11y label: `"Back"` (back icon). GenericList close label `"Close"`. Dropdown arrow label `"Show options"`. Nudges: `"It's Inbox Zero Day 🎉"`, `"To get a head start, use Get Me To Zero to clean things up."`, CTA `"Let's go"`; `"Your first Auto Reminder was returned!"`, CTA `"Manage Reminder Settings"`; `"We've updated our Terms of Service and Privacy Policy."`; Slack: `"Paste this conversation link into Slack to loop in your team. Your team can then see the emails, read the comments, and leave comments right from Slack. Learn more »"`, buttons `"Copy link"`; trial `"Upgrade"`. MessageBar: see §4.6. Loading a11y: `"Loading Auto Archive settings"`.

---

## 7. Implementation notes for the clone

1. **One portal root.** Create `<div class="LayerTarget">` with the 15 named children in the exact order of §2.1 at app boot; `Layer({target})` = `createPortal` into that child. Never give the modal layer a z-index; rely on order. Keep `.Tooltip{z-index:3002}` and `.Alert-container-overlay{z-index:3005}` so alerts beat palette (3004) and tooltips beat dialogs.
2. **Overlay = CSSTransition + registry.** Use `react-transition-group` `CSSTransition` with `classNames="Overlay-transition"`, timeout 250, `appear`, `unmountOnExit`; CSS fades 200ms. Keep a static list so Electron can be told `{show, darker}` (IPC `setOverlayState`).
3. **Dialog = chrome + FocusRegion + two shortcuts.** Implement `Dialog` as in §2.3 with `SimpleBar` (or a CSS scroller with the §3.15 thumb) and the `esc` / `mod+enter` handlers scoped to a focus region. `mod+enter` must query `button.primaryAction` / `button.Dialog-action:not(.isSecondary):not(.isTertiary):not(:disabled)` within the dialog element identified by `data-dialog-id`. Provide `OverlayClickHandler` context so dialogs can intercept backdrop clicks.
4. **Buttons in dialogs are text buttons.** `.Dialog-action` defaults to grey text; only `.isPrimary/.selected/:hover/:focus/:active` fill purple. Snow uppercase/bold vs Origin sentence-case is the single most visible theme difference — gate with the theme class.
5. **Alert is modal over everything and keyboard-first.** Port the selection model exactly (right = −1). Render actions in DOM order `[0][1][2]` with `[2]` floated left. Block all pointer/keyboard events behind the alert except `mod+c`, `mod+r`, `mod+l`.
6. **Toast timings:** 8s visible → 2s CSS fade → remove; hover pauses and un-fades; `window.blur` resumes timers. Single app toast; downloads and achievements are additional stacked toasts. Keyboard `z`/`mod+z`/`mod+shift+z` only fire in list/thread regions. Undo via mouse shows the hint toast.
7. **Key chips**: one component, variants by class; label normalisation + `⌘/ctrl` platform swap in JS, never in CSS. `"then"` becomes a transparent divider chip.
8. **Tooltips** use the dark card (`#45494e`/`#ebeef2`) in light theme and light card (`#f5f5f5`/`#18191b`) in dark — i.e. always inverted relative to the app; in Origin dark add the 1px focus-border. 150ms leave delay, hoverintent 7px/100ms enter.
9. **Spacing quirks to keep:** 12/14/16px text sits on 20px line-height with `position:relative; top:3px` (or 16px lh with `top:1px`) — this baseline nudge is everywhere; replicate it via a shared `text-12-20` mixin rather than per-component.
10. **Reduced motion:** apply `@media (prefers-reduced-motion: reduce){ *{animation-duration:0.01ms!important; transition-duration:0.01ms!important} }` globally except for the toast fade (keep the 2s opacity fade functional or make auto-dismiss instant).
11. **Scrollbars:** default to the `--scroll-opacity` native overlay pattern (0 → .5 on hover/scroll, 11px gutter, 7px thumb, radius 100px) for all scrollers; use SimpleBar only where you need the `Scrollbar-Outline` look on dark art.
12. **Tokens:** consume `--origin-*` names verbatim from the design-token spec; the hex values quoted here are for verification only.

---

## 8. Open questions

1. `SetNudgeSettingAction` persistence endpoint and the dismissed-state setting key (only `FIRST_NUDGED_AT` seen) — need `/~backend/v3` call confirmation.
2. Exact arrow-key handling inside `Dropdown._onKeyDown/_onKeyUp` (bodies not read); assumed up/down highlight + enter select.
3. Default MessageBar (blue, `--origin-color-actions-offline`) copy for the offline state was not captured; likely `"You are offline"`-style text from the network status controller.
4. `Notification-content.file/success/default/recurring` have no dedicated CSS — confirm they should render with the default blue accent.
5. `.Dialog-no-simplebar` has no CSS; confirm no styling intended.
6. `fill-progress` keyframes referenced by `ProgressRing` were not found in the stylesheet (likely injected or dead); clone can animate `stroke-dashoffset` directly with a 1s linear transition.
7. Which `--origin-radius-*` / `--origin-size-control-*` value set applies (4 theme blocks give e.g. radius-large 8/12/6px) — resolve against the design-token spec per `data-origin-theme`.
8. The second (teal) origin brand palette's purpose (AI mode vs alternate theme) — unconfirmed.
9. `Tooltip-reminder-status`, `Tooltip-comment`, `Tooltip-subject-line` variants exist in CSS (L116283, L128853) but were not inspected; treat as feature-local overrides.
10. `origin-toast` is defined in CSS (L7694: `border-radius:20px; max-width:400px; min-width:210px; color:text-base-inverse; icon 32px row`) but no React usage was located — may be unused in this build.
