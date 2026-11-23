# 13 — Settings, Accounts, Auth & Onboarding

Source of truth: Superhuman web build `38dcdc18d91b0a52a609` (2026-11-20) + Electron shell 1045.0.0.
Line references are into `_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` (JS) and `_extracted/pretty/web_style.page.css` (CSS) unless stated. Anything not seen in source is marked **(unconfirmed)**.

---

## 1. Purpose & scope

This document specifies, for a 1:1 clone ("Ultrahuman"):

| Area | What is covered |
|---|---|
| Settings surface | The **footer gear → sliding "Settings" menu** (`FooterSettingsMenu`), every section/row/toggle, and which dialog each row opens |
| Settings dialogs owned here | Accounts (`AccountSettingsDialog`), Add account (`AddAccountOverlayDialog`), Theme (`ThemeSettings`/`ThemePicker`), Notifications (`NotificationSettings`), Signatures (`GoogleSignatureSettings`), Personalization (`Personalization-settings`), Achievements (`AchievementsModal`), Mobile download (`MobileDownloadDialog`) |
| Team hub screen | `SecurityScreen` (Team → Security) |
| Auth | Login page (`LogIn`), install/landing page (`InstallPage`), native hand-off page (`NativeForward`), OAuth for Google & Microsoft (web popup + Electron deep-link), token exchange (`sessions.*`), error → message mapping, sign-out |
| Multi-account | `LoginStore`/`AccountStore` model, ordering, colors, switching keys |
| Onboarding | `AccountSetup` wizard, `TutorialSplashScreen`, `TutorialOverlayBar`, `GettingStartedChecklist` |

Out of scope (other specs): Split Inbox settings dialog, Auto Labels/Archive dialogs, Calendar settings, Reminders, Snippets, the shortcuts-help pane internals, Team hub screens other than Security, CRM settings, MCP settings.

---

## 2. Component / DOM tree with class names

### 2.1 Footer gear + Settings menu

```
.Footer                                   (footer_Footer; .hidden when hideUIChrome)
├─ .Footer-settings-menu[.hidden]         (FooterSettingsMenu, absolute; top:0 bottom:72px inside sidebar)
│  ├─ .Footer-settings-title > span "Settings"
│  └─ SimpleBar.Footer-expanded > .Footer-settingsContentWrapper   (only mounted while visible)
│     ├─ .Footer-sectionHeader-label  (section header, repeated)
│     │   └─ span[style=flex;gap:8px] "Superhuman AI" + .Footer-sectionHeader-sparkle (12×12 icon)   | or "General"
│     ├─ .Footer-section[.first-section]
│     │   ├─ .Footer-row > .Footer-label  "<Title>" [+ .Header-tag.Footer-label-tag > .Header-tagText "New"|"Beta"]     ← SettingsButton
│     │   └─ HoverTrigger > .Footer-row > .Footer-label > span "<Title>"  + .Footer-toggleOption > label.SliderContainer.switch[.checked] > .slider   ← SettingsToggle
│     └─ .Footer-row.Footer-signOut-row > span.Footer-signOut "Sign Out"
├─ FooterTeamButton (qK, only if shouldShowTeamButton)
└─ .Footer-actions-bar (FooterActionsBar)
   └─ .Footer-actions
      ├─ .Footer-clickable.Footer-invite-clickable > .Footer-invite
      ├─ .Footer-clickable.Footer-contact-us-clickable > .Footer-contact-us   (icon accessibilityLabel "Contact Us")
      ├─ DownloadMobileFooterIcon (.Footer-clickable.Footer-download-mobile-clickable > .Footer-download-mobile)
      ├─ .Footer-clickable.Footer-calendar-clickable > .Footer-calendar          (accessibilityLabel "Calendar")
      └─ .Footer-clickable.Footer-settings-clickable > .Footer-settings
         ├─ span.Footer-settings-icon[.icon-on]  > gear icon (accessibilityLabel "Settings", size small)
         └─ .Footer-settings-badge   (6×6 dot; only when a "new setting" is unseen)
```

Other `Footer*` classes in this build (all in `_extracted/pretty/web_style.page.css`):

| Class | Role | Styles |
|---|---|---|
| `.Footer-content` | wrapper that (with `.Footer`) is a CSS container: `container-name: footer-content; container-type: inline-size` — `@container footer-content (max-width:320px)` hides `.FooterSyncStatus-superhuman` | |
| `.Footer-transition-enter`, `.Footer-transition-enter-active`, `.Footer-transition-exit`, `.Footer-transition-exit-active` | CSSTransition classes for the footer mounting | enter `opacity:0` → `.Footer-transition-enter-active{opacity:1}`; exit `opacity:1` → `.Footer-transition-exit-active{opacity:0}`; both `transition: opacity 200ms ease-in-out` |
| `.FooterSyncStatus[.floating][.collapsed]` | sync-status line above the actions bar | not floating: `position:relative; padding:0 2rem; height:40px` (`.collapsed` → `height:0`) |
| `.FooterSyncStatus-message[.clickable]` | status text | `absolute; bottom:0` (floating `27px`); `12px/16px`; color `rgba(0,0,0,.3)` / Carbon `hsla(0,0%,100%,.3)` / Light-Dark `var(--origin-color-text-base-accent)`; inside `.Footer` `hsla(0,0%,100%,.8) !important` / Light-Dark `var(--origin-color-text-base-default)`; `.clickable{cursor:pointer}` hover `.5` / `text-base-subdued`; `.message-section-block{inline-block}` (block ≤960px) |
| `.FooterSyncStatus-superhuman` | spaced "SUPERHUMAN" wordmark | `absolute; 12px/24px; letter-spacing:.277em; antialiased`; colors as message (inside `.Footer` Light-Dark `var(--origin-color-text-light-default)`) |
| `.Footer-actions-divider-container` | flex spacer holding the vertical divider between action icons | `height:100%; width:100%; flex:1; position:relative`; inner `div{height:100%; absolute; left:-24px; right:-5px; flex; justify-content:center}` |
| `.Footer-SuperhumanAi-container` | row wrapper inside `SettingsHighlightBox` (label + toggle) | `flex; justify-content:space-between; align-items:center` |
| `.Footer-row-subsection` | indented sub-row inside `.SettingsHighlightBox` | `padding-left:12px` |
| `.Header-tag.SettingsHighlightBox-tag` | "New"/"Beta" tag at the top of the highlight box | `align-self:flex-start; margin-bottom:13px`; Inbox Zero bg `linear-gradient(273.81deg,#d9e3ff 0%,#ffe8ff 100%)` |
| `.FooterTeamButton` | team pill left of the actions bar (`FooterTeamButton`, label "Join Team" / "Create Team" / team name) | `relative; left:-12px; flex; align-items:center; min-width:0; height:28px; border-radius:var(--origin-radius-button-small)` (legacy 2px); `transition: box-shadow 150ms ease, background 150ms ease`; `:has(button:hover)` shadow `0 4px 16px rgba(226,138,226,.3), 0 12px 20px rgba(104,212,235,.12)` (Carbon bg `#2d2f34` + blue/purple glow; Inbox Zero bg `hsla(0,0%,100%,.08)` + `backdrop-filter:blur(2px)`) |
| `.FooterTeamButton-manage-team-button[.no-add-button]` | main button | `gap:4px; padding:0 2px 0 12px` (`.no-add-button` → `padding-right:14px`) |
| `.FooterTeamButton-add-to-team-button` / `.FooterTeamButton-add-only-button` | "+" button / standalone add button | `padding:0 12px 0 8px` / `gap:10px; padding:0 12px; flex-shrink:0` (label `white-space:nowrap`; `.FooterTeamButton:has(.FooterTeamButton-add-only-button){flex-shrink:0}`) |
| `.FooterTeamButton-button-label` | text span | nowrap in add-only variant |
| `.FooterTeamButton-hover-tooltip[.wide]` | hover tooltip | `max-width:210px` (`.wide` 260px); `text-wrap:pretty`; with `.YourTeamRow` → `.Tooltip-inner{padding:8px 9px 8px 12px}` |
| `.FooterTeamButton-launch-tooltip` (> `.FooterTeamButton-launch-tooltip-header` (relative), `.FooterTeamButton-launch-tooltip-body`, `.FooterTeamButton-launch-tooltip-close`) | one-time launch callout | `border-radius:4px; background:#46494e; color:#fff; padding:8px 9px 8px 12px; width:226px; cursor:pointer; box-shadow: 0 2px 8px rgba(0,0,0,.25), 0 4px 16px rgba(226,138,226,.3), 0 12px 20px rgba(104,212,235,.12)` |
| `.FooterTeamButton-spinner-container` | loading state | `flex; align-items:center; height:100%; padding-left:12px`; legacy `.spinner` 14×14 `rotate-clockwise 1000ms` |

### 2.2 Generic Dialog shell (`Dialog` class, line 294046)

All settings dialogs render inside the modal layer via `DialogOverlay._getDialog()` (switch on `cR.Qal.*`, line 385760). Overlay click → `HideDialog`.

```
SimpleBar.Dialog.<className>            (or div.Dialog.<className>.Dialog-no-simplebar when useSimpleBar=false)
└─ .Dialog-content[data-dialog-id][tabindex=-1]   (focus region DIALOG)
   ├─ .Dialog-header-tag-container > .Dialog-header[tabindex=-1] "<header>" (+ optional tag)
   ├─ .Dialog-close > .Close.Close-clickable[tabindex=-1] > .Close-icon      (hidden when hideClose; .Dialog-back-icon when closeGoesBack)
   ├─ ...children...
   └─ (common) .Dialog-footer | .Dialog-action-container > button.Dialog-action[.isPrimary|.isSecondary|.selected]
```
Shortcuts registered on the dialog region: `esc` → `onEscape` or close; `mod+enter` → clicks `button.primaryAction` or first `button.Dialog-action:not(.isSecondary):not(.isTertiary)`.

Generic `Dialog-*` sub-element classes shared by every settings dialog (defined once in `web_style.page.css`; the owning dialog is noted when it is the only user):

| Class | Role / where used | Styles |
|---|---|---|
| `.Dialog-container` | outer wrapper for grid-style dialogs (e.g. Auto Label editor) | `border-radius:var(--origin-radius-large); box-shadow:var(--origin-elevation-base-high)` (legacy `4px` + `0 2px 0 rgba(0,0,0,.1)`) |
| `.Dialog-with-preview` | two-column container variant | `max-width:1080px; grid-template-columns:400px 1fr` |
| `.Dialog.Dialog-with-sticky-footer` + `.Dialog-scrollable` | `Dialog` prop `stickyFooter`: children scroll in `.Dialog-scrollable`, actions stay pinned (line 294112) | |
| `.Dialog-content-wrapper` | inner wrapper used by alert-style dialogs (share/comment alerts, line 315496/385700) | |
| `.Dialog-body` + `.Dialog-button` | body copy + single button of the **offline** dialog (`.Dialog-offline`, header "You are offline", text "You cannot change your {HubSpot\|Pipedrive\|Salesforce\|Out of Office Reply} settings when offline. Please check your internet connection and try again.") | `.Dialog-offline{max-width:340px; padding:15px 14px 13px 16px}`; `.Dialog-content{flex column}` |
| `.Dialog-form` > `.Dialog-fields-container` > `.Dialog-field` (+ `.Dialog-field-label`, `.Dialog-field-tip`) | labelled form rows (CRM settings, Auto Bcc, AI job-title dialog) | `.Dialog-field-label` 12px |
| `.Dialog-text` | explanatory paragraph (AI "Superhuman AI writes best when it knows a little about you." dialog) | |
| `.Dialog-subtext` | secondary paragraph | |
| `.Dialog-list` > `.Dialog-item` | list rows (Auto Bcc, CRM field rows, `draggable`) | `.Dialog-list{margin-bottom:20px}`; `.Dialog-item` 12px |
| `.Dialog-input` | text input (Auto Bcc) | 12px |
| `.Dialog-table` > `.Dialog-tableHeader` + `.Dialog-tableRow` | tabular rows | table `12px/20px bold; top:3px; flex column; margin-bottom:8px`; header `flex; padding:4px 0; color rgba(0,0,0,.5)` / L-D `var(--origin-color-text-base-accent)`; row color `rgba(0,0,0,.95)` / `text-base-default` |
| `.Dialog-radio-button` + `.Dialog-radio-svg` | custom radio (native input hidden) | input `display:none`; svg `relative; top:2px; margin-right:7px`; L-D `background:var(--origin-color-fill-base-default); border-radius:1000px` |
| `.Dialog-link` | inline link | `#54acdc` / L-D `var(--origin-color-link-text-primary)` |
| `.Dialog-section` / `.Dialog-section-container` / `.Dialog-section-header` | grouped sections (MCP settings "Connect with one-click", Auto Drafts, sharing "Who has access") | |
| `.Dialog-selected-extra-margin`, `.Dialog-selected-label-heading` | variants of the `.Dialog-selected` dropdown row (Reminders dialog) | |
| `.Dialog-subheader-emoji` | emoji prefix in a subheader (CRM dialogs) | |
| `.Dialog-footer-period` | trailing "." after an inline `Key` in `.Dialog-footer.loose` (Instant Intro settings) | |
| `.Dialog-loading` > span + `.Dialog-loading-spinner` | inline "Loading…" state | `inline-flex`; `span{margin-right:8px}`; legacy spinner `10×10; opacity:.25; rotate-clockwise 1000ms; top:-2px`; `[stroke*=red]{stroke:#000 / var(--origin-color-icon-base-default); stroke-width:2px}` |
| `.Dialog-action-shiftLeft` | action button pushed to the left edge of `.Dialog-action-container` | |
| `.Dialog-checkbox-row` | `Checkbox` + `.Checkbox-label` "Don't show this again" placed inside `.Dialog-action-container` of the "Share instead?" / "Comment instead?" alert (line 385710) | |
| `.Dialog-wrapper` | wrapper used by the FTUE AI dialog (line 336428) | |
| `.DialogCopy` > `.DialogCopy-header`, `.DialogCopy-subheader`, `.DialogCopy-text`, `.DialogCopy-button-container` | static copy block reused by the AI upsell / activation dialogs (lines 299586, 382427, 385450) | |

### 2.3 Accounts dialog — `cR.Qal.ACCOUNT_SETTINGS` → `AccountSettingsDialog` (line 365524)

```
.Dialog.AccountSettingsDialog  header "Accounts"
├─ Sortable.AccountSettings-accountList   (handle .AccountSettings-dragHandle, draggable .AccountSettings-row.draggable, animation 150, forceFallback)
│  └─ .AccountSettings-row.draggable (one per account, in stored order)
│     ├─ span.account-icon-wrapper > .account-icon.<colorName>[style=background-image avatar]   | ProfileIconWithInitial (24px, font 12px, initial = email[0].toUpperCase())
│     └─ span.account-row-inner
│        ├─ span.account-detail-wrapper > span.name "{email}"
│        └─ span.AccountSettings-wrapper
│           ├─ .AccountSettings-signOut "Sign out"
│           ├─ (only if >1 account) .AccountSettings-dragHandle > drag icon (accessibilityLabel "Reorder Account")
│           ├─ (only if >1 account) .AccountSettings-shortcut-display > Key.Key-settingsModal "control"|"alt" + Key.Key-settingsModal "{index+1}"
│           └─ span.AccountSettings-swatch.<colorName>
├─ .Dialog-footer > span > a[href=#] "Sign in with your email provider" + " to add an account."
└─ (when a swatch is active) Tethered(top center → bottom center, offset "10 0") > Tooltip.accountColorTooltip > ColorPicker(palette 12, numRows 2, focus region ACCOUNT_COLOR_PICKER)
```
`body.AccountSettings-is-dragging` is toggled during drag.

### 2.4 Add account overlay — `cR.Qal.ADD_ACCOUNT_OVERLAY` → `AddAccountOverlayDialog` (line 366434)

```
.Dialog.AddAccountOverlayDialog  header "Add an email account"
└─ .AddAccountOverlay
   ├─ p.AddAccountOverlay-description  "Your Superhuman Mail subscription covers every one of your accounts: work, personal, or otherwise. Hit" Key("control") Key("0") " to add one from anywhere."
   │     (non-mac: Key("alt") Key("shift") Key("0"))
   ├─ .AddAccountOverlay-accountList
   │  └─ .AddAccountOverlay-connectedAccount[role=button][tabindex=0|-1][aria-current][aria-disabled]   (per signed-in account)
   │     ├─ .AddAccountOverlay-connectedAccount-info > span.account-icon-wrapper > .account-icon.<color> | ProfileIconWithInitial(24)  +  span.AddAccountOverlay-connectedAccount-email "{email}"
   │     └─ span.AddAccountOverlay-shortcutGroup[aria-hidden]  (only for index < 9) > Key "control"|"alt" + Key "{index+1}" + span.AddAccountOverlay-colorSwatch.<color>
   ├─ .AddAccountOverlay-providers
   │  ├─ button.AddAccountOverlay-provider-link[disabled when loading] > span[aria-hidden] > GoogleLogo.AddAccountOverlay-provider-icon(16×16) + "Sign in with Google"
   │  └─ button.AddAccountOverlay-provider-link > MicrosoftLogo(16×16) + "Sign in with Microsoft"
   └─ p.AddAccountOverlay-message[.AddAccountOverlay-message-error][role=status][aria-live=polite]   (status text; see §6)
```

### 2.5 Theme dialog — `cR.Qal.THEME_SETTINGS` → `ThemeSettings` (line 385106)

New picker (flag `ORIGIN_COLORS`, the default for the Light/Dark "Superhuman" style):
```
.Dialog.ThemePicker  header "Theme"
└─ .ThemePicker
   ├─ .ThemePicker-column > h2 "Appearance" > div
   │   ├─ label.ThemePicker-Label[.classic] > input[type=radio name=appearance value=auto]  + Icon(monitor) + span "Match System"
   │   ├─ label.ThemePicker-Label > input[value=light] + Icon(sun)  + span "Light"
   │   └─ label.ThemePicker-Label > input[value=dark]  + Icon(moon) + span "Dark"
   └─ .ThemePicker-column > h2 "Style" > div
       ├─ label.ThemePicker-Label.superhuman > input[name=style value=superhuman] + .ThemePicker-superhuman-icon(24×24 gradient) + span "Superhuman"
       └─ label.ThemePicker-Label.classic    > input[name=style value=classic]    + .ThemePicker-classic-icon(24×24 gradient, 12×16 svg) + span "Classic"
```
Legacy picker (no flag): `.Theme-subheader.Dialog-subheader` with three `label.Theme-Label` radios "Snow", "Carbon", "Match macOS|Windows|operating system" and `.Theme-footer.Dialog-footer` "The Carbon theme can help reduce eyestrain and is best used in low light conditions."

### 2.6 Notifications — `cR.Qal.NOTIFICATION_SETTINGS` → `NotificationSettings` (line 379588)

```
.Dialog.NotificationSettings  header "Notifications"
├─ section.emailNotifications > div > h1 "Email notifications" + h2 "If Important" span.delimiter "•" "Other is on, notify for Important only"   + SolidCheckbox
├─ section.eventNotifications > h1 "Calendar notifications"
│   └─ CalendarList (per account header when >1 account; per calendar: .calendar > span.name + .calendarActionContainer > swatch + SolidCheckbox)
│      | h2.calendarSettings > a[href=#] "Enable a calendar" " to receive notifications"
└─ section.notifyMeSelection > .notifyMeSelectionLabel "Notify me:" + DropdownSelector(.DropdownSelector-dialog.DropdownSelector-button-show-carrot)
```

### 2.7 Signatures (Google) — `cR.Qal.SIGNATURE_SETTINGS` → `GoogleSignatureSettings` (line 383195); Microsoft accounts get `MicrosoftSignatureSettings-*` editor dialog instead

```
.Dialog  header "Signatures"  [data-origin-mode=light data-origin-theme=superhuman]  (always light)
├─ .Dialog-selected.GoogleSignatureSettings-selected > .Dialog-selected-label "Signature for:" + alias DropdownSelector(.DropdownSelector-dialog)
├─ .GoogleSignatureSettings-signature[.isEmptySignature]
│   ├─ .GoogleSignatureSettings-signature-overlay-container[.isHovered] > -overlay-text-container > -overlay-text > p "To edit this signature, please visit " a "Gmail settings" " and then reload Superhuman."
│   │        (empty: "To add a signature, please visit " a "Gmail settings" " and then reload.")
│   └─ .GoogleSignatureSettings-signature-content > .GoogleSignatureSettings-signature-leftbar + Shadowbox(theme snow) > .Signature-settings > sanitized HTML
├─ .GoogleSignatureSettings-border
├─ (if signature has content) button.Signature-setting-parent.IncludeSuperhumanSignatureCheckbox-setting-parent > .Signature-setting-focus(.-bar,.-highlight) + .IncludeSuperhumanSignatureCheckbox.IncludeSignatureOnRepliesCheckbox[.isActive] > -label "Include signature on replies and forwards" + -checkbox > SolidCheckbox
└─ button.Signature-setting-parent > .IncludeSuperhumanSignatureCheckbox-parent > .IncludeSuperhumanSignatureCheckbox.GoogleSignatureSettings-superhuman-signature > -label 'Include "Sent via Superhuman"' + SolidCheckbox(checked = !skipSuperhumanSignature)
       + .IncludeSuperhumanSignature-description > span "Get a free month of Superhuman Mail for everyone who joins through your signature!"  (hidden for bundle customers)
```
Gmail link: `https://mail.google.com/?shxr=0&authuser={email}#settings/general` (target _blank).

Additional signature classes:

| Class | Role | Styles |
|---|---|---|
| `.GoogleSignatureSettings-signature-help-text` | helper paragraph under the preview | `12px/20px normal; top:3px; color rgba(0,0,0,.7)` / L-D token |
| `.GoogleSignatureSettings-signature-overlay-text-container` > `-overlay-text` | hover overlay copy wrapper/text | |
| `.IncludeSuperhumanSignatureCheckbox-label[.hideTopPadding]` | toggle label | `12px/20px 600; letter-spacing:.2px; top:3px` (`.hideTopPadding` → `top:0`) |
| `.IncludeSuperhumanSignatureCheckbox-checkbox` | checkbox wrapper | `margin-top:1px; margin-bottom:-6px` |
| `.Signature-setting-focus` | focus frame of a `button.Signature-setting-parent` | `height:44px` (`56px` at 1dppx non-Windows) |
| `.Signature-setting-focus-bar` | 3 px focus bar in the left gutter | `absolute; left:-32px; top:0; width:3px; height:44px; z-index:2; background #aeb1dd` / L-D `var(--origin-color-border-base-active)` |
| `.Signature-setting-focus-highlight` | full-width row highlight | `absolute; left:-32px; top:0; height:44px; width:calc(100% + 64px); z-index:-1; background #aeb1dd` / L-D `var(--origin-color-fill-active-default)` |
| `.IncludeSuperhumanSignature-description` | referral blurb | `text-align:left; display:block; padding-bottom:4px; color rgba(0,0,0,.6)` / L-D `var(--origin-color-text-base-accent)` |

### 2.7b Microsoft signature editor — `MicrosoftSignatureSettings` (line 383536; opened by the "Signature" row for Microsoft accounts)

```
.Dialog.MicrosoftSignatureSettings-dialog.Theme-light   header "Signature"   (always light; width 664px)
├─ .Dialog-subheader  "Your signature will be automatically included in all messages."
├─ .MicrosoftSignatureSettings-editor > rich-text editor (placeholder "Paste your signature here"; images allowed, CID map collected)
├─ .MicrosoftSignatureSettings-divider
├─ button.Signature-setting-parent.IncludeSuperhumanSignatureCheckbox-setting-parent > 'Include "Sent via Superhuman"' row (same component as Google)
└─ .MicrosoftSignatureSettings-button-container
   ├─ button.MicrosoftSignatureSettings-button.Dialog-action.isSecondary "Cancel"
   └─ button.MicrosoftSignatureSettings-button.Dialog-action.isImmersive "Save"
(+ LayerTarget "signature-editor-tooltip" for editor toolbars)
```

| Element | Value |
|---|---|
| `.MicrosoftSignatureSettings-dialog` | `width:664px` |
| `.MicrosoftSignatureSettings-divider` | `border-bottom:1px solid #ededed` (L-D `var(--origin-color-border-base-subdued)`); `padding-bottom:3px` |
| `.MicrosoftSignatureSettings-editor` | `padding-right:14px; height:164px` |
| `.MicrosoftSignatureSettings-button-container` | `flex; justify-content:flex-end; padding-bottom:4px; margin-top:24px`; `.Dialog-action{margin-bottom:unset; top:0}` |
| `.MicrosoftSignatureSettings-button:focus` | color `hsla(0,0%,100%,.98)` / L-D `var(--origin-color-text-light-default)`; bg `#aeb1dd` / L-D `var(--origin-color-button-primary-fill-active)`; legacy shadow `0 0 6px #aeb1dd, 0 2px 12px rgba(174,177,221,.5)` |

Save → `SaveMicrosoftSignature` (§4.14). Switching aliases is not supported ("Switch signatures not supported for microsoft." is a logged error, not UI).

### 2.8 Personalization — `cR.Qal.PERSONALIZATION_SETTINGS` → `personalization_settings` (line 370227)

```
div.Dialog.Personalization-settings.Dialog-no-simplebar  (no header prop; useSimpleBar=false)
└─ form[onSubmit=save]
   ├─ .Personalization-settings-layout
   │  ├─ SidebarNav (aria-label "Personalization categories", width 180px) items: Job Title & Company | Writing | Scheduling | Events | About Me | Home (flag) | Knowledge Base
   │  └─ .Personalization-settings-content
   │     ├─ .Personalization-settings-title > span "Personalization"
   │     ├─ .Personalization-settings-description  (see §6)
   │     └─ SimpleBar.Personalization-settings-sections
   │        ├─ .Personalization-settings-section[data-section=jobTitleCompany] > label.Personalization-settings-section-label "Job title" + input#jobTitle.Personalization-settings-input[placeholder=Founder maxlength=5000]
   │        ├─ …"Company" input#companyName[placeholder="Superhuman, Inc."]
   │        ├─ …"Company description" input#companyDescription[placeholder="The most productive email app ever made"]
   │        ├─ [data-section=drafting]     label "Writing"    + personalization_rich_textarea(name=style)
   │        ├─ [data-section=availability] label "Scheduling" + rich textarea(name=availability)
   │        ├─ [data-section=events]       label "Events"     + rich textarea(name=events)
   │        ├─ [data-section=facts]        label "About Me"   + .Personalization-settings-facts (title, -new-fact input + -enter-hint, -list of -item(-view|-editing) with -actions edit/save/cancel icons, -error)
   │        ├─ [data-section=home] (flag)  label "Home"       + home preferences list
   │        └─ [data-section=knowledgeBase] label "Knowledge Base" + .Personalization-settings-description.Personalization-settings-knowledge-base-content (links)
   └─ .Dialog-action-container > button.Dialog-action.isSecondary.cancel "Cancel" + button[type=submit].Dialog-action.isPrimary[disabled][title="You are offline" when offline] "Save"
```
While loading, each input is replaced by `.Loading-skeleton`.

### 2.9 Achievements — `cR.Qal.ACHIEVEMENTS` (+ `SHOW_IZ_ACHIEVEMENTS`, `SHOW_MARK_DONE_ACHIEVEMENTS`, `SHOW_SEND_ACHIEVEMENTS`) → `AchievementsModal` (line 365740)

```
FocusRegion(DIALOG).AchievementsModal.gradient-background.<ribbonClass>[.AchievementsModal-inbox-zero-week]
├─ .AchievementsModal-header.notInboxZeroDay          (normal)
│   ├─ .AchievementsModal-banner > [.Achievement-back-button > .Achievement-back-button-icon (when a sub-type is shown)] + .AchievementsModal-ribbon
│   ├─ p.AchievementsModal-share-copy "Share your achievements!"
│   └─ .AchievementsModal-share-buttons > button[aria-label="Share on X"] > span.AchievementsModal-share-button-icon.twitter + button[aria-label="Share on LinkedIn"] > span.…linkedin
│   (Inbox Zero Day variant: .AchievementsModal-header.isInboxZeroWeek, .AchievementsModal-ribbon.isInboxZeroWeek, h1 > span[.isMainModal] "It's Inbox Zero Day!", h2 > p.AchievementsModal-inbox-zero-week-copy ×2)
├─ .AchievementStatisticsCards.<type>  (3 cards default: Inbox Zero / Marked Done / Sent Messages; each clickable to drill in)
├─ .AchievementsModal-referral-banner (non-bundle) > .strong "Earn 2 free months of Superhuman Mail" + div "for you and every " span.link-blue "referral" " who joins by October 16!"
└─ .AchievementsModal-wordmark > img[alt="Superhuman Mail"]
```
Ribbon class by type: default `AchievementsModal-cup-ribbon-orange`, IZ `AchievementsModal-fire-ribbon`, MARK_DONE `AchievementsModal-check-ribbon`, SEND `AchievementsModal-mail-ribbon`.

### 2.10 Mobile download — `cR.Qal.MOBILE_DOWNLOAD` → `MobileDownloadDialog` (line 379415)

```
div.Dialog.Dialog-MobileDownload.Dialog-no-simplebar (hideClose, 728×480)
└─ .MobileDownloadDialog
   ├─ .MobileDownloadDialog-details
   │  ├─ .MobileDownloadDialog-copy > h1.MobileDownloadDialog-title "Get Superhuman Mail for iPhone, iPad, or Android" + p.MobileDownloadDialog-lead "Download the most productive email app ever made:" + ul.MobileDownloadDialog-benefits > li.MobileDownloadDialog-benefit ×3
   │  └─ .MobileDownloadDialog-download > .MobileDownloadDialog-qr > img.MobileDownloadDialog-qrCode[alt="QR code to https://superhuman.com/mobile"] + .MobileDownloadDialog-cta > Button(primary, medium) "Copy link"
   └─ .MobileDownloadDialog-preview > button.MobileDownloadDialog-close[aria-label=Close] (X icon 20×20) + img.MobileDownloadDialog-phones
```

### 2.11 Getting Started Checklist card (sidebar) — `GettingStartedChecklistCard` (line 421366)

```
.GettingStartedChecklist
└─ section.GettingStartedChecklist-card[aria-label=title]
   ├─ header.GettingStartedChecklist-header
   │  ├─ .GettingStartedChecklist-headingRow
   │  │  ├─ .GettingStartedChecklist-heading > h2.GettingStartedChecklist-title + p.GettingStartedChecklist-subtitle "Get the most out of Superhuman Mail"
   │  │  └─ .GettingStartedChecklist-headerAction > (complete ? IconButton[aria-label=Close] : .GettingStartedChecklist-hideMenuWrap > IconButton[aria-label=More, aria-haspopup=menu] + .GettingStartedChecklist-hideMenu[role=menu] > button.GettingStartedChecklist-hideMenuItem[role=menuitem] "Hide suggestions")
   │  └─ .GettingStartedChecklist-progress[role=progressbar aria-valuemin=0 aria-valuemax=5 aria-valuenow=n aria-label="n of 5 complete"] > .GettingStartedChecklist-progressFill[style=--getting-started-checklist-progress:{n/5*100}%]
   └─ ul.GettingStartedChecklist-items > li.GettingStartedChecklist-item[.isChecked][.isInteractive][data-item-id]
        └─ label|div.GettingStartedChecklist-itemHit > Icon(checked ? check-circle : circle, medium) + span.GettingStartedChecklist-itemLabel + span.GettingStartedChecklist-itemAffordance[data-affordance=external|caret]
```
IconButton = `button.GettingStartedChecklist-iconButton` with small icon variant `icon-base-subdued`.

### 2.12 Security screen (Team hub) — `TeamSecurityScreen` (line 429004)

```
SimpleBar > .SecurityScreen
├─ h1.SecurityScreen-title[.SecurityScreen-title-larger] "Security"
└─ .SecurityScreen-content-container[.removeBottomBorder] ×7   (SecurityContent({title, subtitle, action, tag, shouldRemoveBottomBorder}))
   ├─ .SecurityScreen-content-wrapper > h2.SecurityScreen-content-title + p.SecurityScreen-content
   └─ .SecurityScreen-rightAction > (.SecurityScreen-included-container > .SecurityScreen-checkmark + span.SecurityScreen-action-text "Included"|"Enabled")
                                   | span.SecurityScreen-action-text.SecurityScreen-action-text-byok-disabled "Disabled today|on {date}" + button "Contact us"  (BYOK row)
                                   | button.SecurityScreen-configure-button "Contact us"|"View Reports"
                                   | a.SecurityScreen-link > span + .SecurityScreen-link-icon  (+ .SecurityScreen-second-link-container)
```

**Security tab "New" badge** (`shouldShowSecurityTabNewBadge`, line 428974): reads `settings["nudges/securityNewBadge"] = {firstNudgedAt, lastCompletedAt}`; shows iff `!lastCompletedAt && now <= 2024-10-10 + 90 days && now <= (firstNudgedAt ? firstNudgedAt + 7 days : now)` — i.e. it expired on 2025-01-08 and is dead in this build. Opening `TeamSecurityScreen` while it shows writes `localStorage.hasSeenSecurityTabNewBadge="true"`; leaving the Team hub (line 296701) removes that key and runs `SetNudgeSettingAction` to stamp `lastCompletedAt`. The sidebar nudge copy is "New Security Features available!" (`.Nudge-container > .Nudge-Icon` diamond emoji + span).

### 2.13 Login / Install / Native forward (unauthenticated)

```
.LogIn-Wrapper                       (LogIn)   | .InstallPage (InstallPage) | .NativeForward (NativeForward)
├─ .LogInBackground > .LogInBackground-background
└─ .LogIn
   ├─ [.LogIn-back > .LogIn-back-icon]            (only when a previous/other signed-in account exists)
   └─ .LogIn-inner[.hasFooter][.hasDownloadLink]
      ├─ svg.LogIn-wordmark (210×14, fill #fff; display:none in Superhuman style, shown in Classic)
      └─ .LogIn-form[.hideLoginButtons][.showDefaultButtons][.linkSuccess]
         └─ .LogIn-offset
            ├─ svg.LogIn-brand (208×32 "Superhuman Mail" wordmark; hidden in Classic)
            ├─ .LogIn-prompt  "The most productive email app " span.ever-made "ever made."
            ├─ [.LogIn-link-success-subtext]
            ├─ .LogIn-loading (60×60 spinner)  |  button.LogIn-button "Sign in with Google" + button.LogIn-button "Sign in with Microsoft"  |  single button.LogIn-button "{label}"
            │     (button.LogIn-button.LogIn-button--with-icon > img.LogIn-button-icon when external_auth_id)
            └─ .LogIn-footer > (error | a "Use another account" span.LogIn-footer-arrow "→" | .LogIn-subtext > .LogIn-oauthsuccess "Thanks for allowing Superhuman!")
```
InstallPage adds `.Install-prompt-container > .LogIn-brand + .Install-prompt(.Install-prompt-online | .Install-prompt-fadeOut.Install-prompt-oneline + .Install-prompt-fadeIn.Install-prompt-multiline)`, the CTA `button.LogIn-button.Install-button > span.Install-button-text[.Install-button-text-fadeOut|.Install-button-text-fadeIn]` (text swaps "Get Started Now" → "Install Chrome Extension"), a `.LogIn-subtext > a.LogIn-download "Want native? Download here"`, and footer `.LogIn-uninstall`. While a sign-in is in flight the button shows `span.LogIn-button-spinner`; link-flow errors render in `.LogIn-link-error`.

### 2.13b MCP / external-auth login layout — `McpAuthLayout` (used by `LogIn` when `?external_auth_id` / MCP link flows are active)

```
.McpAuthLayout[.Theme-light][.McpAuthLayout-loading]
├─ .McpAuthLayout-panel  (grid rows 1fr auto 1fr)
│  ├─ .McpAuthLayout-content (row 2)
│  │  ├─ .McpAuthLayout-header > img.McpAuthLayout-mark + .McpAuthLayout-info > h1.McpAuthLayout-heading + p.McpAuthLayout-subtext
│  │  ├─ .McpAuthLayout-actions > button.McpAuthLayout-button ×n > img.McpAuthLayout-button-icon + "Continue with Google|Microsoft"
│  │  └─ .McpAuthLayout-footer  (fine print / .LogIn-link-error)
│  └─ .McpAuthLayout-notice (row 3, bottom-aligned)
│  (loading: .McpAuthLayout-stage > .McpAuthLayout-reveal | .McpAuthLayout-loading > .McpAuthLayout-spinner)
└─ .McpAuthLayout-aside  (hidden ≤1023px)
   └─ .McpAuthLayout-trusted[.McpAuthLayout-trusted--carousel]
      ├─ blockquote.McpAuthLayout-quote > .McpAuthLayout-quote-glass + img.McpAuthLayout-quote-logo + .McpAuthLayout-quote-content > p.McpAuthLayout-quote-text + .McpAuthLayout-quote-attribution > img.McpAuthLayout-quote-avatar + div > .McpAuthLayout-quote-name + .McpAuthLayout-quote-role
      └─ .McpAuthLayout-trusted-label "Trusted by teams at" + .McpAuthLayout-trusted-logos > img.McpAuthLayout-trusted-logo ×n
         | .McpAuthLayout-carousel > .McpAuthLayout-carousel-track > .McpAuthLayout-carousel-group ×2 (duplicated for the infinite scroll)
```

| Element | Value |
|---|---|
| `.McpAuthLayout` | `flex; height:100%; width:100%; background var(--origin-color-background-base-subdued)`; `a{color var(--origin-color-link-text-primary)}` |
| `.McpAuthLayout-panel` | `box-sizing:border-box; flex:1; min-width:0; display:grid; grid-template-rows:1fr auto 1fr; overflow:auto; padding:32px` |
| `.McpAuthLayout-content` | `grid-row:2; justify-self:center; flex column; align-items:center; gap:48px; width:456px; max-width:100%; text-align:center` |
| `.McpAuthLayout-header` / `-info` | `flex column center; gap:24px` / `gap:12px`; both `width:100%`; `-mark{display:block}` |
| `.McpAuthLayout-heading` | `28px/35px 600; color #221d2a; margin:0; text-wrap:pretty` |
| `.McpAuthLayout-subtext` | `16px/24px normal; color var(--origin-color-text-base-subdued); max-width:420px` |
| `.McpAuthLayout-actions` | `flex column; gap:12px; width:384px; max-width:100%` |
| `.McpAuthLayout-button` | `16px/24px 600; flex center; column-gap: calc(var(--origin-space-gap-small) + var(--origin-space-gap-medium)); width:100%; height:44px; padding:3px var(--origin-space-x-large); border:1px solid var(--origin-color-button-secondary-border-default); border-radius var(--origin-radius-button-large); bg var(--origin-color-background-base-default); color var(--origin-color-button-secondary-content-default)`; hover bg `-secondary-fill-hover`, active `-secondary-fill-active`; `-button-icon{20×20 block}` |
| `.McpAuthLayout-footer` | `14px/20px; top:3px; color var(--origin-color-text-base-subdued); max-width:384px` |
| `.McpAuthLayout-notice` | `grid-row:3; align-self:end; flex; justify-content:center` |
| `.McpAuthLayout-stage` / `-reveal` / `-loading` | stage `relative; 100%`; reveal `height:100%`; loading `flex center`, absolute fill when inside stage |
| `.McpAuthLayout-spinner` | `60×60; margin:0 auto; border:4px solid var(--origin-color-text-base-subdued); border-right-color:transparent; 50%; animation mcp-auth-spin 1000ms linear infinite` |
| `.McpAuthLayout-aside` | `box-sizing:border-box; relative; flex:0 0 50% (35% ≥1440px); flex; align-items:center; justify-content:flex-end; overflow:hidden; background url(mcp-auth-gradient.jpg) center/cover`; `display:none` ≤1023px |
| `.McpAuthLayout-trusted` | `flex column center; gap:40px; margin-inline:auto`; `--carousel` variant `flex:0 0 auto; row-gap:24px; width:384px` |
| `.McpAuthLayout-quote` | `relative; width:571px; z-index:1; margin:0 -105px 0 0; padding:32px 132px 24px 32px; border-radius:14px; background #faf9f5; color #141413` |
| `.McpAuthLayout-quote-glass` | `absolute; z-index:0; top:50%; right:-92px; 574×392; translateY(-50%); border:2px solid hsla(0,0%,100%,.3); border-radius:20px; bg hsla(0,0%,100%,.12); backdrop-filter:blur(21px); box-shadow:-10px 10px 13px 2px rgba(0,0,0,.09); pointer-events:none` |
| `.McpAuthLayout-quote-logo` | `block; margin-bottom:24px; object-fit:contain; object-position:left center; filter:brightness(0) opacity(.92)` |
| `.McpAuthLayout-quote-content` / `-text` | `flex column; gap:32px` / `24px/30px 600; margin:0` |
| `.McpAuthLayout-quote-attribution` / `-avatar` / `-name` / `-role` | `flex; align-items:center; gap:16px` / `block; flex:0 0 auto; 50%; object-fit:cover` / `16px/24px 500` / same + `color rgba(0,0,0,.55)` |
| `.McpAuthLayout-trusted-label` | `16px/24px; top:2px; color var(--origin-neutral-0)`; carousel variant `14px/21px 500; color #73716d` |
| `.McpAuthLayout-trusted-logos` / `-logo` | `flex column center; gap:64px` / `block` (in carousel group: `flex:0 0 auto; filter:brightness(0); opacity:.55`) |
| `.McpAuthLayout-carousel` / `-track` / `-group` | mask `linear-gradient(to right, transparent, #000 64px, #000 calc(100% - 64px), transparent)`; track `flex; width:max-content; animation mcp-auth-carousel-scroll 28s linear infinite` (none under `prefers-reduced-motion`); group `flex; column-gap:65px; padding-right:65px` |
| keyframes | `mcp-auth-spin 0→360deg`; `mcp-auth-carousel-scroll translateX(0 → -50%)` |

### 2.14 Account setup wizard — `AccountSetup` (Gp, line 339638), rendered in `Layer[target=modal]` region ACCOUNT_SETUP when `tree.accountSetup.show`

```
.AccountSetup  (fixed, full viewport, bg image checklist-background.png)
└─ .AccountSetup-container.fade-in[.fade-out]
   ├─ .AccountSetup-pane.left
   │  └─ .AccountSetup-content-container[.isBulkRefer][.AccountSetup-content-container--workflow]
   │     ├─ .AccountSetup-content[.isBulkRefer][tabindex=0]
   │     │   └─ AccountSetupSection: h1 "{header}" + .AccountSetupSection-subcopy + .AccountSetupSection-content[.AccountSetupSection-content--plain] > step body
   │     └─ .AccountSetup-button-container[.AccountSetup-button-container--split-setup]
   │         ├─ [button.AccountSetup-secondary-button "Do this later"]  (only steps with shouldShowDoThisLater)
   │         └─ button.AccountSetup-primary-button[.final] "Next" | "Continue" | "Continue with this setup" | "Start tutorial"
   └─ .AccountSetup-pane.right > .AccountSetup-image[style=background-image]  | SplitOnboardingPreview | WorkflowSplitsPreview
```
Step `VQ` is full-screen (`SplitOnboardingLoadingScreen` with `p.SplitOnboardingLoadingScreen-message` 16px copy, no panes). The whole wizard mounts under `.AccountSetupController` (hidden with `display:none !important` while `.MainContainer.has-attachment-preview`). Step bodies reuse a small `Setup-*` vocabulary:

```
VZ  .AccountSetupSection-content > SplitOnboardingSetupList > SplitOnboardingRow[.SplitOnboardingRow--default|--toggleable] ×n
       ├─ .SplitOnboardingRow-info > .SplitOnboardingRow-name + .SplitOnboardingRow-description
       └─ .SplitOnboardingRow-actions > span.SplitOnboardingRow-tag[.SplitOnboardingRow-tag--category] + toggle
     + .SplitOnboardingSetupList-footer "You can update this anytime, with 50+ options in the Split Inbox Library"
     right pane: .SplitOnboardingPreview > .SplitOnboardingPreview-window > .SplitOnboardingPreview-tabs > .SplitOnboardingPreview-menu(> .SplitOnboardingPreview-menu-bar ×3) + .SplitOnboardingPreview-tab-wrapper[.is-active|.is-hidden] > button.SplitOnboardingPreview-tab[.is-pulsing] > .SplitOnboardingPreview-tab-name + .SplitOnboardingPreview-tab-count
                 | .WorkflowSplitsPreview > .WorkflowSplitsPreview-window (same chrome) > .WorkflowSplitsPreview-thread.EmailPreviewWindow-thread ×n
VW  .Setup-ai-container > .Setup-ai-features-container > .Setup-ai-feature ×4 > .Setup-ai-feature-header > .Setup-ai-feature-icon + .Setup-ai-feature-name [+ .Setup-ai-feature-business "Business Plan"] ; .Setup-ai-feature-description
     + .Setup-content-description.extended-ai-setup (privacy copy with a.Setup-ai-link "Privacy Policy," / "Data Processing Addendum.")
VG  .Setup-content-container > .Setup-content-title "Read Statuses"|"Team Read Statuses" + label.switch > .slider  ; .Setup-content-description ×2 (profiler ui.toggle_read_status / ui.toggle_draft_indicators, source account_setup)
VY  .Setup-mobile-download-container > img.Setup-mobile-download[alt="QR Code to https://superhuman.com/mobile"]
VH  .AutoArchiveSettingsDialog.Setup-auto-archive-container (inline Auto Archive settings)
right pane alt: .AccountSetup-video.video-container (video variant; margin-left:35px ≤1175px)
```

### 2.15 Tutorial

```
.TutorialSplashScreen-main.TutorialSplashScreen-light[.discovery]      (logo phase / discovery)
├─ .tutorial-progressBar-container > .tutorial-progressBar[style=width:90%|100%]
└─ .learn-sh-fade-in.inner-container[.fade-out] > .TutorialSplashScreen-two-column.discovery
   ├─ .left-container.discovery > .learn-superhuman.discovery "Start saving<br>hours every week" + .practice-inbox-text.discovery
   └─ .right-container.discovery.learn-more > .text-wrapper-container > .emoji-text-wrapper ×3 (img.emoji + span.text.discovery) + .button-container.final > button.cta-button.displayInFocus[.shakeEnter] "Get started"|"Optimize my inbox"
      | .DiscoveryQuestion-container (flex column; discovery-question variant, `Focus-FTUE_DISCOVERY_QUESTIONS`)
(.TutorialSplashScreen-counter — 12px step counter styled in CSS (`rgba(0,0,0,.35)` / L-D `var(--origin-color-text-base-accent)`) but not rendered by this build's JS)
.TutorialSplashScreen-main.TutorialSplashScreen-light > .TutorialSplashScreen-text > Lottie.TutorialSplashScreen-logo   (logo phase)
.TutorialSplashScreen-main.TutorialSplashScreen-dark.TutorialSplashScreen-full-coverage[.TutorialSplashScreen-full-fade] (end splash)
├─ .end-splash-main-text-box > .gradient-text-line-dark "Congratulations!" + .gradient-text-line-dark "You hit Inbox Zero." + .sub-text-box > .sub-text
└─ .bottom-text-box.fade-two-seconds > .bottom-text.end-splash-pulse "Hit" span.enter-pseudo-button "enter" "to experience Inbox Zero!"
Layer[target=tutorial] > .TutorialOverlayBar-main[.hiddenBar]
├─ .TutorialOverlayBar-header  (text + img.emoji)
├─ .TutorialOverlayBar-body
├─ [button.TutorialOverlayBar-do-this-later-button]   (absolute right:24px bottom:31px; opens the exit confirm, see §4.20)
└─ button.button-with-enter[.shake] > .text-container > span.cta-text "Hit" + span.enter-pseudo-button "enter" + span.cta-text "to continue"
   | .TutorialOverlayBar-keystroke-container > .TutorialOverlayBar-keystroke[.done][.error][.is-word] ×n
```

---

## 3. Visual spec tables

Conventions: "Light" = `.Theme-light` (Superhuman style, light), "Dark" = `.Theme-dark`; legacy `.Theme-snow`/`.Theme-carbon` values are listed when they are the only concrete value. Every text style below also carries `-webkit-font-smoothing: antialiased`, and at `max-resolution: 1dppx` the font-size is `calc(Npx + 1px)` with `letter-spacing: .005em` (12px) or `0` (≥14px). Font family in Light/Dark: `SuperMailSans, "Superhuman Adelle", …`.

### 3.1 Footer gear & settings menu

| Element | Property | Value |
|---|---|---|
| `.Footer-clickable` | padding | `6px` (legacy `5px`) ; `cursor:pointer` |
| `.Footer-settings` | position | `relative` (legacy 14×14) |
| `.Footer-settings-icon.icon-on` | icon color | `--origin-color-icon-base-default: var(--origin-color-text-brand-default)` (legacy fill `#ce9ece`) |
| `.Footer-settings-badge` | size / shape | `6×6`, `border-radius:50%`, `position:absolute; top:-1px; right:-1px` (legacy `-2px`) |
| | background | `linear-gradient(287.85deg,#b5aeff 20.94%,#e6a0fe 79.06%), linear-gradient(0deg,#fafcff,#fafcff)` |
| | outline | `1px solid hsl(216,100%,99%)`; Carbon `#18191a` |
| `.Footer-settings-menu` | layout | `position:absolute; top:0; left:0; right:0; bottom:72px; display:flex; flex-direction:column; flex:1; overflow:hidden; padding:0` |
| | text | `12px/16px`; color Light/Dark `var(--origin-color-text-base-subdued)`; inside `.Footer`: `var(--origin-color-text-light-subdued)` (legacy `rgba(0,0,0,.6)` / Carbon `hsla(0,0%,100%,.6)`; inside `.Footer` `hsla(0,0%,100%,.7)`) |
| `.Footer-settings-menu.hidden` | | `visibility:hidden; opacity:0; pointer-events:none` |
| `.isInboxZero .Footer .Footer-settings-menu` | | `position:static; color:hsla(0,0%,100%,.7); transition: opacity 0s` |
| `.Footer-settings-title` | padding | `36px 2rem 16px 2rem`; color Light/Dark `var(--origin-color-text-base-default)` (Inbox Zero: `var(--origin-color-text-light-default)`) |
| `.Footer-settings-title > span` | text | `16px/20px`, weight normal, `display:block` |
| `.Footer-expanded` | | `min-height:0; padding: 0 2rem` |
| `.Footer-sectionHeader-label` | text | `12px/16px` **bold**, `display:flex; margin-top:20px; margin-bottom:8px; top:1px`; color `var(--origin-color-text-base-default)` (Inbox Zero `--origin-color-text-light-default`) |
| `.Footer-sectionHeader-sparkle` | | `position:relative; top:-2px` |
| `.Footer-section` | margins | `margin: 4px 0`; `.first-section` margin-top 0 |
| `.Footer-section .Footer-row` | padding | `0 0 8px`; last child `padding-bottom:0`; `cursor:unset` |
| `.Footer-row` | | `display:flex; padding:4px 0; cursor:pointer` |
| `.Footer-row.Footer-signOut-row` | | `cursor:unset; padding-top:8px; margin-top:20px; margin-bottom:20px` |
| `.Footer-label` | | `flex:1 0 auto; 12px/16px normal; top:1px; cursor:pointer; display:flex; align-items:center; gap:4px` |
| `.Footer-label-tag` | | `position:relative; top:-1px` |
| `.Footer-signOut` | | `12px/16px; flex:1 0 auto; cursor:pointer; top:1px` |
| `.Footer-toggleOption` | | `flex:0 0 auto; height:16px; text-align:right` |
| `.Footer-divider` | | `height:16px` |
| `.SettingsHighlightBox` | box | `display:flex; flex-direction:column; border-radius:4px; margin:10px -12px 24px -12px; padding:13px 12px 8px 12px; transition:height 2s` |
| | bg/shadow (light) | `linear-gradient(0deg,rgba(250,252,255,.5),rgba(250,252,255,.5)),#fff`; `0 4px 10px 0 rgba(104,212,235,.1216), 0 0 10px 0 rgba(226,138,226,.302)` |
| | Carbon | bg `#2d2f34`; shadow `-1px -1px 15px rgba(6,136,255,.12), 1px 1px 10px rgba(216,62,255,.12)` |

Toggle (`label.SliderContainer.switch > .slider`):

| Property | Value |
|---|---|
| container | `inline-block; width:30px; height:16px` |
| `.slider` | absolute fill; `border-radius:16px; transition:.4s; cursor:pointer; outline:5px solid transparent; outline-offset:0` (invisible hit ring); bg Light/Dark `var(--origin-color-background-neutral-default)` (legacy `#57adda` with `filter: grayscale(93%) brightness(125%)` when off) |
| `.slider::before` (knob) | `12×12; left:2px; bottom:2px; border-radius:50%; transition:.1s`; bg `var(--origin-color-fill-base-default)` (legacy `#fff`) |
| `.checked > .slider` | bg `var(--origin-color-fill-activated-accent)` (legacy `#57adda`, filter none); knob `translateX(14px)` |
| `.slider.disabled` | `opacity:.5` |
| `.slider.keyboard-focused` | `outline: 2px solid var(--origin-color-border-base-active); outline-offset:2px` (legacy Snow/Carbon: `outline:none; box-shadow: 0 0 0 3px rgba(0,0,0,.1)`; Carbon `0 0 0 3px hsla(0,0%,100%,.2)` unless `.skipCarbonStyle`) |

### 3.2 Dialog shell

| Element | Property | Light / Dark | Legacy Snow / Carbon |
|---|---|---|---|
| `.Dialog` | box | `position:relative; max-height:calc(100% - 72px); height:fit-content; width:550px; padding:20px 32px; box-shadow:0 2px 0 rgba(0,0,0,.1)`; radius `var(--origin-radius-large)` | radius `4px` (`--dialog-border-radius`) |
| | bg / color | `var(--origin-color-background-base-default)` / `var(--origin-color-text-base-default)` | `#fff` / `rgba(0,0,0,.85)`; Carbon `#f5f5f5` (dialogs stay light in Carbon) |
| `.Dialog-header` | text | `16px/20px normal; top:2px`; color `var(--origin-color-text-base-default)` | `rgba(0,0,0,.85)` |
| `.Dialog-subheader` | | `12px/20px; top:3px; padding-top:24px; margin-bottom:16px` (`.loose` 28px) | |
| `.Dialog-close` | | `position:absolute; right:0; top:0; padding:24px 32px; z-index:1`; `.Close-clickable{padding-bottom:12px}` | |
| `.Dialog-action-container` | | `height:28px; margin-top:44px (.tight 32px); margin-bottom:7px; display:flex; justify-content:flex-end`; bg same as dialog | |
| `.Dialog-action` | text | `14px/20px; top:3px; padding:8px 12px 4px 12px; border-radius:var(--origin-radius-button-small); cursor:pointer; text-align:center; transition: color/background/box-shadow/border-radius 150ms ease` | `border-radius:2px; text-transform:uppercase; font-weight:bold` |
| | color | `var(--origin-color-text-base-subdued)` | `rgba(0,0,0,.4)` |
| `.Dialog-action.isPrimary/.selected/:active/:focus/:hover` | | bg `var(--origin-color-button-primary-fill-default)` (hover `-fill-hover`), color `var(--origin-color-button-primary-content-default)` | bg `#aeb1dd`, color `hsla(0,0%,100%,.98)` |
| `.Dialog-footer a` (Accounts) | color | `var(--origin-color-link-text-primary)` | `#54acdc` |
| `.Key-settingsModal .Key-inner` | | `top:0`; in `.Dialog-footer` `.Key{top:-1px}`; in `.Dialog-subheader` `top:0` | |

### 3.3 Accounts dialog

| Element | Value |
|---|---|
| `.AccountSettingsDialog` | `padding-bottom:24px`; `.Dialog-header{margin-bottom:16px}`; `.Dialog-footer{margin-bottom:0; top:7px}` |
| `.AccountSettings-accountList` | `max-height:calc(100% - 250px); padding:10px; margin:-10px; margin-top:-8px; margin-bottom:-24px` |
| `.AccountSettings-row` | `12px/20px normal; top:3px; display:flex; align-items:center; height:32px; padding:4px 9px 4px 13px; margin:0 -9px 12px -13px` |
| `.account-row-inner` | `flex-grow:1; display:flex; align-items:center`; `.account-detail-wrapper{flex:1 1 auto}`; `.name{flex:1}` |
| `.account-icon` | `24×24; border-radius:50%; background center/cover no-repeat` |
| `.AccountSettings-signOut`, `.AccountSettings-dragHandle` | `opacity:0; transition:opacity 150ms ease`; row `:hover` → `opacity:1`; during drag forced `0` |
| `.AccountSettings-signOut` | `padding:10px; margin:-10px -10px -10px -10px; margin-right:7px; cursor:pointer; user-select:none`; color `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.3)`, hover `.4`) |
| `.AccountSettings-dragHandle` | `inline-block; padding:10px; margin:-10px; margin-right:4px; top:-1px; cursor:grab (:active grabbing)`; icon fill `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.3)` → hover `.4`), `transition: fill linear 64ms` |
| `.AccountSettings-shortcut-display .Key` | `top:-1px`; `.Key-inner{top:3px}` |
| `.AccountSettings-swatch` | `cursor:pointer; margin-left:12px; top:-1px`; `::before` `14×14; border-radius:2px; inline-block` |
| `.AccountSettings-is-dragging *` | `cursor:grabbing !important` |
| `.Tooltip.accountColorTooltip .Tooltip-inner` | `padding:6px 7px` |

Account color palette (class name → legacy pastel → Light/Dark saturated, used by `.AccountSettings-swatch.<name>::before` and `.AddAccountOverlay-colorSwatch.<name>`):

| name | legacy (snow) | Light / Dark |
|---|---|---|
| thistle | `#c4bbd3` | `#714cb6` |
| orchid | `#e4cde0` | `#733192` |
| bubblegum | `#efcbe9` | `#8d3d62` |
| sea | `#b2cae5` | `#1141a8` |
| water | `#aed8ea` | `#1173a8` |
| shell | `#cfdfe1` | `#146a80` |
| woods | `#aec8cb` | `#148072` |
| grass | `#b4e3cc` | `#148018` |
| leaf | `#d1d6b7` | `#468014` |
| wine | `#d8baba` | `#c25000` |
| blush | `#edbcb5` | `#d95972` |
| honey | `#f5d2aa` | `#db8000` |

(`cu.ACCOUNT_COLORS` = legacy set, `cu.ACCOUNT_COLORS_ORIGIN` = Light/Dark set; the initial-avatar background uses the origin set when theme ∈ {light, dark, origin-auto, carbon}.)

### 3.4 Add account overlay

| Element | Value |
|---|---|
| `.AddAccountOverlayDialog .Dialog-header` | `margin-bottom:16px` |
| `.AddAccountOverlay-description` | `12px/16px; top:1px; margin:0 0 24px`; color `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.55)`); `.Key-settingsModal{top:-1px}` `.Key-inner{top:1px}` |
| `.AddAccountOverlay-accountList` | `flex column; margin-bottom:24px` |
| `.AddAccountOverlay-connectedAccount` | `flex; align-items:center; justify-content:space-between; border-radius:4px; cursor:pointer; padding:8px; margin:0 -8px; transition: background-color 150ms ease`; hover bg `var(--origin-color-background-brand-subdued)` (legacy `var(--sidebar-nav-highlight-color)`); `[aria-disabled=true]{cursor:default; opacity:.5; hover bg transparent}` |
| `.AddAccountOverlay-connectedAccount-info` | `flex; align-items:center; gap:12px; min-width:0; margin-right:12px`; `.account-icon` 24×24 round |
| `.AddAccountOverlay-connectedAccount-email` | `12px/16px 600; top:1px; ellipsis nowrap`; color `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)`) |
| `.AddAccountOverlay-shortcutGroup` | `flex; align-items:center; gap:4px; flex-shrink:0`; `.Key{top:-1px}` `.Key-inner{top:3px}` |
| `.AddAccountOverlay-colorSwatch` | `12×12; border-radius:2px; margin-left:4px; inline-block` (palette above) |
| `.AddAccountOverlay-providers` | `flex; align-items:center; gap:16px; margin-bottom:16px` |
| `.AddAccountOverlay-provider-link` | `flex; align-items:center; gap:8px; border:none; bg transparent; padding:0; 12px/16px 600; top:1px; cursor:pointer`; color `var(--origin-color-link-text-primary)` (legacy `#54acdc`); hover underline; `:disabled{cursor:default; opacity:.5; no underline}`; `:focus-visible{border-radius:3px; outline:2px solid var(--origin-color-border-base-active); outline-offset:2px}` (legacy outline `#aeb1dd`, offset -1px) |
| `.AddAccountOverlay-provider-icon` | `flex-shrink:0` |
| `.AddAccountOverlay-message` | `12px/16px; top:1px; margin:0 0 16px`; color `var(--origin-color-text-base-subdued)`; links `var(--origin-color-link-text-primary)` |
| `.AddAccountOverlay-message-error` | color `var(--origin-color-text-critical-default)` (legacy `#ef8e8e`) |

### 3.5 Theme picker

| Element | Value |
|---|---|
| `.ThemePicker` | `flex row; margin:16px 0; gap:var(--origin-space-x-xlarge,16px)`; color `var(--origin-color-text-base-default)` |
| `.ThemePicker h2` | `12px/16px normal; top:1px; margin-bottom:var(--origin-space-x-xsmall,4px)` |
| `.ThemePicker-column`, `.ThemePicker-column div` | `flex column; gap:4px; width:100%` |
| `.ThemePicker-Label` | `padding: calc(var(--origin-space-x-large,8px) - 1px) var(--origin-space-x-large,12px); border:1px solid var(--origin-color-border-base-subdued); display:flex; align-items:center; gap:var(--origin-space-x-medium,8px); border-radius:var(--origin-radius-button-small,8px); color:var(--origin-color-text-base-subdued); cursor:pointer`; hover border `var(--origin-neutral-60)` |
| `.ThemePicker-Label.classic` | `border-radius:2px; border-color:rgba(0,0,0,.09)` (hover `.3`); Dark `hsla(0,0%,100%,.09)` / `.3` |
| `:has(input:checked)` | `border-color:var(--origin-color-border-base-active,#bec1e4); color:var(--origin-color-background-brand-default); font-weight:600; background:var(--origin-color-background-brand-subdued)` (legacy `#f2f4fa`); hover border `var(--origin-purple-60)` (classic `#a0a4d9`); `.classic` checked color `#000` |
| `.ThemePicker-Label span` | `12px/16px; weight inherit; top:1px` |
| `.ThemePicker-Label input` | `opacity:0; width:0; height:0; position:absolute` |
| `.ThemePicker-superhuman-icon` | `24×24 flex center; color:#fff; margin:-4px 0 -4px -4px; border-radius:6px; background:linear-gradient(198deg,#8dcaf2 -33.4%,#9e7be0 45.59%,#da7cb4 89.22%)` |
| `.ThemePicker-classic-icon` | same box; `border-radius:2px; background:linear-gradient(223deg,#aeb1dd 19.5%,#1cafff 183.69%)`; svg fill `#fff`, `margin-top:1.5px` |

### 3.6 Notifications dialog

| Element | Value |
|---|---|
| `.NotificationSettings .Dialog-header` | `margin-bottom:24px` |
| `.emailNotifications` | `flex; justify-content:space-between; align-items:start`; `.SolidCheckbox{padding:6px; margin-right:-6px; flex; align-items:center}` |
| `.eventNotifications` | `margin-top:24px`; `.CalendarList{margin-top:8px}` |
| `h1` (both sections) | `12px/20px 600; top:3px`; color `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.85)`) |
| `h2` | `12px/20px normal; top:3px`; color `var(--origin-color-text-base-subdued)` (legacy `.55`); `.delimiter{margin:0 6px}` |
| `.notifyMeSelection` | `flex; margin-top:16px; margin-bottom:20px`; label `12px/20px; margin-right:4px`; color `var(--origin-color-text-base-default)` (legacy `.7`) |
| `.calendarSettings a` | `var(--origin-color-link-text-primary)` (legacy `#54acdc`) |

### 3.7 Personalization dialog

| Element | Value |
|---|---|
| `.Personalization-settings` | `width:758px; height:568px; padding:32px 28px 16px; padding-right:40px`; `.Dialog-content{height:100%}`; form `flex column; height:100%`; `.Dialog-close{margin-top:16px; padding-right:52px}` |
| `.Personalization-settings-layout` | `flex; gap:20px; min-height:0; flex:1`; `.SidebarNav{width:180px}` |
| `.Personalization-settings-content` | `flex:1; flex column; min-height:0; max-height:100%` |
| `.Personalization-settings-sections` | `flex:1; min-height:0; margin-top:32px; padding-right:44px; margin-right:-44px` |
| `.Personalization-settings-title` | `margin:4px 0 16px; flex; align-items:center`; span `16px/20px; top:2px; color var(--origin-color-text-base-default)` |
| `.Personalization-settings-description` | `12px/20px; top:3px; margin-bottom:8px (last-of-type 20px)`; color `var(--origin-color-text-base-default)` |
| title/description/section-label/facts editor/new-fact | `margin-left:12px` |
| `.Personalization-settings-link` | `var(--origin-color-link-text-primary)`; hover underline; focus outline `2px solid var(--origin-color-border-base-active)` offset 2px, radius 3px |
| `.Personalization-settings-section` | `margin-bottom:20px` (last 0); label `12px` |
| `.Personalization-settings-input`, `.Personalization-settings-textarea` | `width:100%; padding:7px 12px 3px; border:1px solid var(--origin-color-border-base-subdued) (legacy #e4e4e4); border-radius var(--origin-radius-small)` (legacy 4px); textarea `height:160px; resize:vertical`; `.isDisabled{background var(--origin-color-background-base-subdued) (legacy #f6f6f6); color var(--origin-color-text-base-subdued) (legacy rgba(0,0,0,.4))}` |
| `.Personalization-settings-rich-textarea` | same box as textarea (`height:160px; resize:vertical; overflow:auto; flex column`); `:focus-within{border-color var(--origin-color-border-base-active) (legacy #aeb1dd)}`; `.Personalization-section-editor{height:100%}` (and its first child); `.Shadowbox{flex column; min-height:0; height:100%}` |
| `.Personalization-settings-textarea-wrapper` | `relative; cursor:pointer`; `::before` overlay (captures clicks when AI is off → tooltip) |
| `.Personalization-settings-toggle-row` / `.Personalization-settings-toggle-label` | `flex; align-items:center; gap:8px` / `12px` |
| `.Personalization-settings-facts` | `flex column`; sibling `+ .Personalization-settings-facts{margin-top:20px}` |
| `.Personalization-settings-facts-title` | `12px/20px 600; top:3px; margin:0 0 8px 12px; color var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.95)`) |
| `.Personalization-settings-facts-new-fact` | `relative; margin-bottom:12px` |
| `.Personalization-settings-facts-input` | `width:100%; padding:8px 0; border:none; border-bottom:1px solid rgba(0,0,0,.1)` |
| `.Personalization-settings-facts-input-wrapper`, `.Personalization-settings-facts-item-editor-wrapper` | `border-bottom:2px solid var(--origin-color-border-base-subdued) (legacy rgba(0,0,0,.1)); margin:-2px 16px -2px 0; transition: border-color 150ms ease`; `:focus-within` → `var(--origin-color-border-base-active)` (legacy #aeb1dd); editor-wrapper `flex:1` |
| `.Personalization-settings-facts-enter-hint` | hint text shown while typing a new fact ("Enter" to add) |
| `.Personalization-settings-facts-error` | `12px/20px; top:3px; padding-top:4px; color var(--origin-color-text-critical-default)` (legacy `#ef8e8e`) |
| `.Personalization-settings-facts-list` | `list-style:none; margin:0; padding:0` |
| `.Personalization-settings-facts-item-view` | `flex; align-items:center; justify-content:space-between; padding:4px 0 4px 12px; gap:8px; cursor:pointer; border-radius:4px`; hover bg `#f2f4fa` (Carbon `#eaeaea`); shows `-item-actions` |
| `.Personalization-settings-facts-item-content` | `12px` text (mentions styled via `.SemanticInput-mention`) |
| `.Personalization-settings-facts-item-actions` / `-item-action` | `flex; gap:4px; opacity:0; transition: opacity 150ms ease` / `flex center; 28×28; padding-top:5px (legacy 8px); bg none; border:none; border-radius:4px; cursor:pointer; color var(--origin-color-text-base-subdued) (legacy rgba(0,0,0,.5)); transition: background-color/color 150ms`; hover/focus-visible → `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` |
| `.Personalization-settings-icon-edit`, `.Personalization-settings-icon-cancel`, `.Personalization-settings-icon-save` | `14px/16px; top:1px` icon glyphs inside the action buttons |
| `.Personalization-settings-facts-item-editing` | `flex; align-items:center; padding:8px 0 8px 12px; gap:8px; relative; top:3px`; its `-item-actions{opacity:1}` |
| `.Personalization-settings-facts-item-input` | `flex:1; padding:4px 0; border:0; border-bottom:2px solid #aeb1dd` |

### 3.8 Achievements modal

| Element | Value |
|---|---|
| `.AchievementsModal` | `position:relative; width:460px; border-radius:var(--origin-radius-large) (legacy Snow/Carbon: 16px); max-height:100%; overflow:auto`; bg Light `var(--origin-color-background-base-subdued)`, Dark/Carbon `#1f1e1d`, legacy snow `#fafcff`; shadow `0 15px 75px 0 rgba(0,0,0,.18)` (Dark `var(--origin-elevation-base-high)`) |
| `.gradient-background .AchievementsModal-header` | Light bg `linear-gradient(115deg,#eee6ff 0%,#f8f5fb 48%,#edf4ff 100%)`; Dark `linear-gradient(115deg,#352451 0%,#1b3047 100%)`; `::before` texture png `mix-blend-mode:soft-light; opacity:.1`; `::after` fade `linear-gradient(to bottom, transparent calc(100% - 96px), #fafcff)` + radial (Dark: fade to `#1f1e1d`) |
| `.AchievementsModal-inbox-zero-week` | `background:transparent; backdrop-filter:blur(25px); color:#fff` (all text white); links `hsla(0,0%,100%,.55) !important` |
| `.StatisticCard` (base, line 161809) | `flex; justify-content:space-between; border-radius var(--origin-radius-large) (legacy 4px); padding:14px 8px 14px 16px; margin:9px 16px`; `.clickable{cursor:pointer}` (last `margin-bottom:2px`); `-header{21px/32px; color #141413 / Dark #fff}`; `-subheader{12px/20px; top:3px; color var(--origin-color-text-base-subdued) (legacy rgba(0,0,0,.6) / Carbon #bfbcb6)}`; `-value{32px/36px}`; `-unit{14px/20px; top:3px}` |
| `.AchievementStatisticsCards` (default 3-card modal, i.e. `:not(.StatisticsContainer)`, line 162112) | card 2 (Marked Done) value/unit color `#148072` (Dark/Carbon `#3ac7a1`); card 3 (Sent) `#714cb6` (Dark `#bea1f5`); card 1 (Inbox Zero) inherits the ribbon colour. Inside `.AchievementsModal-cup-ribbon-orange`: cards `gap:24px; margin:0 32px; padding:16px 0; border-radius:0`, `:not(:last-child){border-bottom:1px solid var(--origin-color-border-base-subdued) (legacy rgba(0,0,0,.05) / Carbon #474543); padding-bottom:15px}`; subheader 12/20, value 32px |
| `.AchievementStatisticsCards.StatisticsContainer.<IZ|MARK_DONE|SEND>` (typed drill-in) | `.IZ`, `.SEND{margin-bottom:16px}`; `.MARK_DONE` value/unit `#148072` (Dark `#3ac7a1`); `.SEND` `#714cb6` (Dark `#bea1f5`); cards `gap:24px; margin:0 32px; padding:16px 0`, dividers as above; `.StatisticCard-number-container{flex:0 0 auto; width:auto; padding:0; min-width:50px}` |
| `.AchievementsModal-inbox-zero-week .AchievementStatisticsCards` | white dividers/text variant (line 161142) |
| `.AchievementNotificationBackgroundAnimation[.hidden]` | full-viewport scrim behind achievement toasts: `absolute; top:0; 100vw×100vh; background rgba(0,0,0,.2); transition: visibility/opacity 150ms ease` (`.hidden` → invisible); Electron no-backdrop adds `margin-top: var(--native-tabbar-height)` |
| `.AchievementNotification-title-container` > `.AchievementNotification-title`; `.AchievementNotification-body`; `.AchievementNotification-status`; `.AchievementNotification-emoji[.inboxZero]`; `.AchievementNotification-action` (toast that opens the modal) | title row `flex; space-between; padding:12px 0 5px`; title color `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)`; at Inbox Zero `hsla(0,0%,100%,.75)`); body `var(--origin-color-text-base-subdued)` (legacy `.6`); status `height:100%; padding:0 16px 0 1.75rem; overflow:hidden; flex:1 1 auto` (`cursor:pointer` when clickable); emoji `16×16; margin:3px 0 0 8px` (`.inboxZero` width 13px); action 12px |

### 3.9 Mobile download dialog

| Element | Value |
|---|---|
| `.Dialog.Dialog-MobileDownload` | `width:728px; height:480px; max-width:100%; max-height:calc(100% - 72px); padding:0; overflow:hidden; border-radius:var(--origin-radius-large,16px)`; `.Dialog-content{flex; height:100%}` |
| `.MobileDownloadDialog-details` | `flex:1; flex column; justify-content:space-between; row-gap:20px; align-items:flex-start; padding:32px; overflow-y:auto; background:var(--origin-color-background-base-subdued,#fcfaf7)`; custom 11px scrollbar (hidden in Dark) |
| `.MobileDownloadDialog-copy` / `-download` | `flex column; row-gap:20px` |
| `.MobileDownloadDialog-title` | `32px/40px 300; letter-spacing:-1px; color:var(--origin-color-text-base-default,#1c1b1f); text-wrap:balance` |
| `.MobileDownloadDialog-lead`, `-benefits` | `14px/20px; top:3px`; benefits `list-style:disc; padding-left:20px`; `-benefit{margin-bottom:4px}` |
| `.MobileDownloadDialog-qr` | `136×136; padding:16px; bg #fff; border-radius:6px; box-shadow:0 2px 8px rgba(0,0,0,.12)` |
| `.MobileDownloadDialog-preview` | `width:308px; overflow:hidden; background: url(mobile-download-dialog-gradient.png) right bottom / cover` |
| `.MobileDownloadDialog-phones` | `absolute; right:0; bottom:0; width:284px` |
| `.MobileDownloadDialog-close` | `absolute; top:12px; right:12px; 40×40; border-radius:50%; bg none` |

### 3.10 Getting Started Checklist

| Element | Light / Dark | Legacy Carbon |
|---|---|---|
| `.GettingStartedChecklist` | `padding: 0 calc(2rem - 11px) 12px` | |
| `.GettingStartedChecklist-card` | `border-radius:4px; box-shadow:0 1px 8px rgba(0,0,0,.06); bg var(--origin-color-background-elevated-default)` | `#2f3237` |
| `-header` | `relative; z-index:1; flex column; padding:16px 12px 8px; row-gap:16px` | |
| `-headingRow` | `flex; align-items:center; justify-content:space-between; column-gap:8px` | |
| `-title` | `14px/16px 700; top:1px; var(--origin-color-text-base-default)` | `hsla(0,0%,100%,.85)` |
| `-subtitle` | `14px/16px; margin:4px 0 0; var(--origin-color-text-base-subdued)` | `hsla(0,0%,100%,.65)` |
| `-hideMenu` | `absolute; top:100%; right:0; width:200px; padding:4px 0; border-radius:4px; shadow 0 0 10px rgba(0,0,0,.1), 0 15px 20px rgba(0,0,0,.04), 0 8px 20px rgba(0,0,0,.1); bg elevated` | |
| `-hideMenuItem` | `flex; height:32px; padding:0 12px; 12px/16px; bg var(--origin-color-background-brand-subdued); color text-base-default` | bg `rgba(113,76,182,.16)` |
| `-progress` | `height:4px; border-radius:2px; bg var(--origin-color-background-brand-subdued)` | `rgba(113,76,182,.24)` |
| `-progressFill` | `width:var(--getting-started-checklist-progress); bg var(--origin-color-icon-brand-default)` | `var(--origin-mail-color-violet-30)` |
| `-item.isInteractive:hover` | bg `var(--origin-color-background-brand-subdued)`; shows `-itemAffordance` | `rgba(113,76,182,.16)` |
| `-itemHit` | `flex; align-items:center; width:100%; padding:12px; column-gap:8px` | |
| `-itemLabel` | `14px/16px; top:1px; flex:1; text-wrap:balance` | |
| `-itemAffordance` | `absolute; right:12px; top/bottom 0; opacity:0` | |

### 3.11 Security screen

| Element | Light / Dark | Legacy |
|---|---|---|
| `.SecurityScreen` | `height:100%; position:relative; padding-top:24px; padding-left:16px; padding-right:16px (no bottom padding set); margin-bottom:52px; color var(--origin-color-text-base-default)` | `rgba(0,0,0,.9)` / Carbon `hsla(0,0%,100%,.9)` |
| `-title-larger` | `21px/32px normal` variant of the title (used when the hub renders the larger heading) | |
| `-action-text-byok-disabled` | `top:0; margin-right:8px; color var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.4)` / Carbon `hsla(0,0%,100%,.4)`) — the "Disabled today\|on {date}" text left of the BYOK "Contact us" button | |
| `-title` | `16px/24px 400; letter-spacing:.2px; margin:15px 0 4px` | |
| `-content-container` | `flex; justify-content:space-between; padding:12px 0 11px; border-bottom:1px solid var(--origin-color-border-base-subdued)` (`.removeBottomBorder` none) | `#ededed` / Carbon `hsla(0,0%,100%,.08)` |
| `-content-wrapper` | `padding:4px 0 8px; max-width:285px` | |
| `-content-title` | `14px/18px 600; top:-0.5px; flex; align-items:center` | |
| `-content` | `12px/20px 400; top:3px; margin-top:10px; var(--origin-color-text-base-subdued)` | `.75` |
| `-configure-button` | `12px 600; padding:13px 8px 10px; border-radius:var(--origin-radius-button-small); bg var(--origin-color-button-primary-fill-default); color var(--origin-color-button-primary-content-default); transition: box-shadow 200ms ease`; hover/focus `-fill-hover` | `uppercase; radius 2px; bg #aeb1dd; hover shadow 0 2px 8px #aeb1dd`; Carbon color `#27292d` |
| `-link` | `12px/20px; inline-flex; gap:4px; var(--origin-color-link-text-primary)` | `#54acdc` |
| `-second-link-container` | `margin-top:12px; flex; gap:4px; justify-content:flex-end` | |

### 3.12 Login / Install page

| Element | Superhuman style (Light/Dark) | Classic (Snow/Carbon) |
|---|---|---|
| `.LogInBackground-background` | `background-image: radial-gradient(25.08% 35.11% at 50% 62.67%, rgba(0,0,0,.9) 0%, rgba(0,0,0,0) 100%), linear-gradient(0deg, rgba(0,0,0,.2), rgba(0,0,0,.2)), url(install-bg-origin.jpg)`; `background-position: center max(-10vmin, 50%)`; cover, fixed full | `url(install-bg.jpg)`, center center |
| `.LogIn` | `height:100%; flex column; justify-content:center`; links `var(--origin-color-link-text-primary)` | links `#54acdc` |
| `.LogIn-inner` | `margin:0 auto; width:360px` | `width:570px` |
| `.LogIn-back` | `40×40 circle #fff; shadow 0 0 6px rgba(0,0,0,.1), 0 2px 6px rgba(0,0,0,.15), 0 0 .5px rgba(0,0,0,.1); absolute top:24px left:2rem; transition all .4s`; hover `scale(1.05)` + `0 2px 10px rgba(0,0,0,.3)`; active `scale(.9)` | icon opacity .3 → hover .5 |
| `.LogIn-back-icon` | `14×14; color var(--origin-color-icon-dark-default)` | |
| `.LogIn-wordmark` | `display:none` | `height:16px; block; margin:0 auto 32px` |
| `.LogIn-brand` | `21px/32px 600; color var(--origin-color-text-light-default); margin:0 auto; top:2px` | `display:none` |
| `.LogIn-form` | `bg transparent; border-radius var(--origin-radius-large); flex column` | `bg #fafafa; radius 4px; shadow 0 15px 20px rgba(0,0,0,.04), 0 19px 40px rgba(0,0,0,.1); margin:24px auto 20px; opacity:.98; height:300px (showDefaultButtons 320px; hasFooter 392px; hideLoginButtons 256px); padding:0 37px` |
| `.LogIn-offset` | `text-align:center` | `transition: transform 256ms cubic-bezier(.25,.46,.45,.94)`; translateY -16/-28/-44px depending on footer/download link |
| `.LogIn-prompt` | `32px/40px; font-family SuperMailSerif, Georgia, serif; max-width:310px; margin: var(--origin-space-6) auto var(--origin-space-8); text-wrap:pretty; color var(--origin-color-text-light-default)`; `.ever-made{font-style:italic}` | `24px/32px weight 100; margin-top:88px (showDefaultButtons 64px / 96px with footer); text-align:center` |
| `.LogIn-form.linkSuccess .LogIn-prompt` | `28px 600` | 24px |
| `.LogIn-button` | `14px/24px bold; display:block; width:100%; text-align:center; nowrap ellipsis; bg var(--origin-neutral-10); color var(--origin-neutral-100); border:1px solid var(--origin-color-border-base-subdued); border-radius var(--origin-radius-button-large); padding: calc(var(--origin-space-x-medium) + 2px) var(--origin-space-x-medium) calc(var(--origin-space-x-medium) - 2px); margin: var(--origin-space-x-large) 0`; hover/active border `var(--origin-color-border-base-active)`; `:disabled{opacity:.5; cursor:not-allowed}` | `line-height:50px; height:52px; bg #8797cd; color #fff; border none; radius 4px; min-width 315px; max-width 500px; margin:16px auto 4px (first 40px auto 0); padding:2px 20px; shadow 0 14px 34px -10px rgba(0,0,0,.15) ×2; transition all .5s`; hover `scale(1.01)` shadow `.25`; active `scale(.95)` |
| `.LogIn-button--with-icon` | `flex center; gap:8px; line-height:1`; `.LogIn-button-icon{height:18px; margin-top:-2px; filter:invert(1)}` | |
| `.LogIn-loading` | `60×60; margin:40px auto 0 (72px in showDefaultButtons); border:4px solid currentcolor; border-right-color transparent; 50%; animation rotate-clockwise 1000ms linear infinite; color var(--origin-color-text-light-default)` | `rgba(40,45,53,.3)` |
| `.LogIn-footer` | `14px/20px; top:3px; text-align:center; color var(--origin-color-text-light-default)`; `.LogIn-footer-arrow{top:1px; left:3px}` | `margin-top:40px; rgba(0,0,0,.7)` |
| `.LogIn-link-success-subtext` | `16px/24px; text-align:center; margin:16px 0 32px; var(--origin-color-text-light-subdued)` | |
| `.LogIn-subtext` | `text-align:center; margin-top:20px; height:20px` | |
| `.LogIn-download` | `bold` (Classic 14px/20px) | |
| `.LogIn-button-spinner` | `13×13; inline-block; border:1px solid var(--origin-color-border-base-default); border-right-color:transparent !important; border-radius:13px; margin-top:3px; animation: rotate-clockwise 900ms linear infinite` | border `#fff` |
| `.LogIn-link-error` | `color var(--origin-color-text-light-subdued)`; inside `.McpAuthLayout-footer` → `var(--origin-color-text-base-subdued)` | `rgba(0,0,0,.6)` |
| `.Install-button` | `background var(--origin-color-background-base-default)` | `#8892b9`; `.Install-button-text{absolute; width:100%}`; `-fadeIn{animation fadeIn 300ms}` `-fadeOut{animation fadeOut 300ms; opacity:0}` |
| `.Install-prompt` | `32px/40px SuperMailSerif; max-width:360px; margin: var(--origin-space-6) auto`; `.Install-prompt-oneline{font-size:24px}`; `.Install-prompt-multiline{18px/24px; padding:16px 0}`; `-fadeIn{animation slideIn 500ms}`; `-fadeOut{animation fadeOut 300ms; opacity 0; absolute}` | `24px/32px weight 100; absolute; width 100%; text-align center`; container `height:40px; margin-top:88px` |
| keyframes | `slideIn: 0%{translateY(20px); opacity 0} 100%{translateY(0); opacity 1}`; `fadeOut: 1→0`; `rotate-clockwise: 0→360deg` | |

### 3.13 Account setup wizard

| Element | Value |
|---|---|
| `.AccountSetup` | `position:fixed; inset 0; 100vh×100vw; bg var(--origin-color-background-base-default) (legacy #f0edf5) + url(checklist-background.png) cover center; color var(--origin-color-text-base-default)`; `.isDesktop.isElectronNativeWithoutBackdrop` adds `margin-top: calc(var(--native-tabbar-height) - 1px)`; hidden in print |
| `.AccountSetup-container` | `flex; height:100%`; `.fade-in{animation: wait 0s, account-setup-fade-in .3s}`; `.fade-out{animation: account-setup-fade-out .3s forwards}` |
| `.AccountSetup-pane` | `14px/20px 400; color var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.75)`) |
| `.AccountSetup-pane.left` | `bg var(--origin-color-background-base-subdued) (legacy #fff); padding:0 42px; flex column; width:50%; min-width:500px` |
| `.AccountSetup-content-container` | `min-width:416px; width:calc(50vw - 84px); max-width:514px; margin:64px 0 60px auto; height:calc(100vh - 134px); flex column` (`--workflow` → margin-right auto) |
| `.AccountSetup-content` | `color var(--origin-color-text-base-default); height:100%`; non-bulk-refer: `padding-bottom:25px; overflow-y:auto`; `h1{padding:0 var(--origin-space-x-xlarge)}` (legacy 36px), size `21px` (h1), `.AccountSetupSection-subcopy{16px/24px (legacy 14/20); color rgba(0,0,0,.8)}` |
| `.AccountSetup-button-container` | `flex; flex-shrink:0; justify-content:flex-end; padding-top:17px; border-top:1px solid #ededed` |
| `.AccountSetup-primary-button` | `14px/18px 600; height:32px; padding:8px 12px 6px; letter-spacing:.2px; top:1.5px; border-radius var(--origin-radius-button-small) (legacy 2px, uppercase); bg var(--origin-color-button-primary-fill-default) (legacy #aeb1dd); color var(--origin-color-button-primary-content-default) (#fff)`; hover `-fill-hover` |
| `.AccountSetup-secondary-button` | `12px 600; letter-spacing:.2px; height:32px; margin:20px 20px 0 0; padding:7px 12px 5px; transition color/background/box-shadow/border-radius 150ms`; hover `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.55)`) |
| `.AccountSetup-pane.right` | `width:50%; flex center` |
| `.AccountSetup-image` | `background center / max(520px, 85%) no-repeat; height:100%; width:100%; max-width:640px` (legacy unset) |
| `.SplitOnboardingSetupList` | `flex column; gap:12px` (legacy `gap:18px; padding:0 36px`) |
| `.SplitOnboardingSetupList-footer` | `12px/16px 400; top:1px; margin:8px 0 0; text-wrap:pretty; color rgba(0,0,0,.35)` / L-D `var(--origin-color-text-base-accent)` |
| `.SplitOnboardingRow` | `flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 20px; background #fff; border-radius:6px; box-shadow:0 2px 8px rgba(0,0,0,.12)` |
| `.SplitOnboardingRow-info` / `-name` / `-description` | `flex column; gap:10px; min-width:0` / `14px/20px 600; top:3px; color rgba(0,0,0,.85); ellipsis nowrap` / `14px/16px 400; top:1px; color rgba(0,0,0,.6); text-wrap:pretty` |
| `.SplitOnboardingRow-actions` / `-tag` | `flex; align-items:center; gap:8px; flex-shrink:0` / `10px` tag |
| `.SplitOnboardingPreview` / `.WorkflowSplitsPreview` | `flex; align-self:stretch; flex:1; min-height:0; relative; overflow:hidden; 100%` |
| `.SplitOnboardingPreview-window` / `.WorkflowSplitsPreview-window` | `absolute; top:120px; left:120px; right:-128px; bottom:-80px; flex column; padding:20px 24px 0; background #fff; border-top-left-radius:16px; box-shadow:0 0 2px rgba(20,20,19,.12), 0 6px 24px rgba(20,20,19,.12)` |
| `.SplitOnboardingPreview-tabs` | `flex; align-items:center; column-gap:0; height:48px; padding:8px 0 4px` |
| `.SplitOnboardingPreview-menu` / `-menu-bar` | `flex column; gap:4px; width:16px; margin-right:12px` (inside window: row, centered) / `height:1.5px; border-radius:4px; background rgba(0,0,0,.6)` |
| `.SplitOnboardingPreview-tab-wrapper` | `overflow:hidden; max-width:300px; flex-shrink:0; transition: max-width .3s ease, opacity .2s ease; animation: split-tab-enter .35s ease backwards; animation-delay: var(--so-tab-delay, 0ms)`; `.is-active{overflow:visible; background #fff; box-shadow 0 2px 8px rgba(0,0,0,.12); border-radius:6px}` (inside window: transparent, no shadow); `.is-hidden{max-width:0; opacity:0; pointer-events:none}` (tab `translateX(-10px)`) |
| `.SplitOnboardingPreview-tab` | `inline-flex; align-items:center; column-gap:4px; padding:8px 12px; border:none; border-radius:10px; bg transparent; nowrap; cursor:pointer; transition: transform .25s ease`; `:focus-visible{outline:2px solid #54acdc; outline-offset:2px}`; `.is-pulsing{animation: split-tab-pulse .4s ease}` |
| `.SplitOnboardingPreview-tab-name` / `-tab-count` | `14px/20px; top:3px; ellipsis; color rgba(0,0,0,.4)` / `12px` |
| `.WorkflowSplitsPreview-thread.EmailPreviewWindow-thread` | `relative; align-items:center; height/max-height:36px; margin-left:0; padding:10px 8px 10px 24px; border-radius:2px; bg transparent; transition: background-color .12s ease`; hover `hsl(220,45%,97%)` |

### 3.14 Tutorial

| Element | Value |
|---|---|
| `.TutorialSplashScreen-main` | `absolute; inset 0; 100%; flex column center; z-index:5; background center/cover` |
| `.TutorialSplashScreen-light` | bg `var(--origin-color-background-base-default)` (legacy `#fff` + `url(tutorial-splash.jpg)`) |
| `.TutorialSplashScreen-dark` | bg `var(--origin-color-background-base-default)` (legacy `#fff` + `url(tutorial-end-splash.jpg)`, `animation: tutorial-fade-in .5s`) |
| `.TutorialSplashScreen-full-fade` | `animation: tutorial-fade-out .3s forwards; absolute` ; `.TutorialSplashScreen-full-coverage{position:fixed}` |
| `.inner-container` | `flex; align-items:center; width:405px; height:100vh` |
| `.discovery-title` | `30px/40px; margin-top:68px; color var(--origin-color-text-base-default)` (legacy gradient text `-webkit-linear-gradient(left,#5cc3fa,#a87de8)`, weight 600) |
| `.TutorialOverlayBar-main` | `absolute; bottom:0; width:100%; height:170px; flex column center; text-align:center; border-top:1px solid var(--origin-color-border-base-default); bg var(--origin-color-background-base-subdued)` (legacy `hsla(0,0%,100%,.98)` + `url(tutorial-bottom-bar.jpg)`, no border); `.hiddenBar{background-image:unset}` |
| `.TutorialOverlayBar-header` | `21px/32px; margin-bottom:13px; padding-left:8px; color var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.95)`); `.emoji{top:3px; 20×20}` |
| `.TutorialOverlayBar-body` | `16px` |
| `.Key.Key-tutorial` | `padding:4px 6px 2px; margin:0 1px; 12px/12px 600; .Key-inner{color:#fff}`; `.enter{animation: Key-breathe ease-in-out .4s infinite alternate}` |
| `.TutorialOverlayBar-do-this-later-button` | `12px/12px 600; absolute; right:24px; bottom:31px; padding:4px 6px; border-radius:2px; color #aeb1dd` / L-D `var(--origin-color-text-brand-default)` |
| `.TutorialSplashScreen-counter` | `12px; color rgba(0,0,0,.35)` / L-D `var(--origin-color-text-base-accent)` (CSS only) |

---

## 4. Behavior & interactions

### 4.1 Opening / closing the Settings menu

| Trigger | Behavior |
|---|---|
| Click footer gear (`.Footer-settings-clickable`) | `_onToggleSettings`: if in calendar sidebar → `showDialog(CALENDAR_SETTINGS)`; else if visible → `HideSettingsMenu({source:FOOTER_ACTIONS_BAR})` + `SetRightPane()`; else `ShowSettingsMenu({source:FOOTER_ACTIONS_BAR})` |
| Gear hover | Tooltip "Settings" (placement right) — suppressed while menu visible |
| Command palette | command id `SETTINGS`, title **"Settings"**, defaultScore 1 → `ShowSettingsMenu({source:COMMAND})` |
| `esc` while focus in thread list / header / action pane / thread messages / calendar invite / read-only snippet | hides the menu |
| Clicking a row that navigates (Calendar Accounts / Meeting Links / Timezones / Scheduling) | menu hides first (`HideSettingsMenu`) then dialog/screen opens; all other rows open a dialog *over* the still-open menu |
| **`mod+,`** | **Not bound in source** — `mod+shift+,` / `mod+shift+.` are compose "discard" shortcuts. Treat `mod+,` as a clone-only convenience (unconfirmed) |

`ShowSettingsMenu.run`: if See Your Week is open → `HideSeeYourWeek({navigateBack:true})`; profiler `ui.show_settings_menu`; `tree.settingsVisible = true`; stashes current `rightPane` as `{settingsMenu: <prev>}`. `HideSettingsMenu.run`: profiler `ui.hide_settings_menu`; `settingsVisible=false`; restores `rightPane` from the stash.

Menu lifecycle: on becoming visible, scroll to top, `tree.showSettingsScrollShadow=true`, and `NewSettingNotification.markSettingsAsSeen()` (localStorage key `new_setting_notification`, latest value `"2023-06-13-salespackUI"`; the gear badge `.Footer-settings-badge` shows while the stored value ≠ latest). Scroll position is debounced into `tree.settingsScrollPosition`; shadow hides when scrolled to bottom; on unmount position resets to 0.

### 4.2 Settings menu inventory (render order)

Row kinds: **B** = `SettingsButton` (click → action), **T** = `SettingsToggle` (whole row clickable, hover tooltip placement right, offset "0 6"). Visibility conditions in brackets.

| Section header | Row | Kind | Action / state |
|---|---|---|---|
| **"Superhuman AI"** ✦ (or **"General"** if `!canActivateAIFeatures()`) | Autocomplete | T | `ToggleAutocompleteEnabledAction({source:SETTINGS})`; checked = `autocompleteEnabled` |
| | Autocorrect | B | `ShowDialog(AUTOCORRECT_SETTINGS)` |
| | Auto Archive [canUseAutoLabels] | B | `showDialog(AUTO_ARCHIVE_SETTINGS,{source})` |
| | Auto Drafts [canActivateAIFeatures] | B | `ShowAutoDraftSettingsModal` |
| | Auto Labels [canUseAutoLabels] | B | `ShowDialog(AUTO_LABELS_SETTINGS)` |
| | Auto Label Library | B | `ShowDialog(AUTO_LABEL_TEMPLATE_LIBRARY)`; if `!canUseAutoLabels` → alert title "Activate Superhuman AI?" text "Auto Labels needs Superhuman AI." actions "Continue" (→`ConfirmAIEnabled`) / "Cancel" (esc) |
| | Connectors `New` [flag GO_CONNECTORS_CTAS] | B | opens `https://go.superhuman.com/connectors` (`cR.Ofq`); profiler `ui.go_connectors_settings_click` |
| | Knowledge Base `Beta` [isKnowledgeBaseEnabled && canActivateAIFeatures] | B | opens `SH_KNOWLEDGE_BASE` list (after `ConfirmAIEnabled` if AI off; `UPGRADE_TIER` dialog if feature unavailable) |
| | MCP | B | `ShowMCPSettingsDialog` |
| | Personalization `Beta` [flag SELF_PERSONALIZATION] | B | `ShowPersonalizationSettingsModal` |
| | Reminders | B | `ShowReminderSettingsModal` |
| | Split Inbox | B | `ShowSplitInboxSettingsModal({settingsType:"basic"})` |
| | Split Inbox Library | B | `tree.showSplitInboxSettings="templateLibrary"` + `ShowDialog(SPLIT_INBOX_SETTINGS_CONTROLLER)` |
| | Write with AI [canActivateAIFeatures && !SELF_PERSONALIZATION] | B | `ShowDialog(AI_SETTINGS)` |
| **"Superhuman Mail for Sales"** | HubSpot / Pipedrive / Salesforce | B (HoverTrigger, closeOnClick) | if feature `crm.<x>` unavailable → `CRM_UPGRADE` dialog; else `ShowDialog(<X>_SETTINGS)` |
| | Recent Opens [feature recent_opens] | T | `ToggleActivityFeed`; checked = `!disableActivityFeed`; disabled when `disableReadStatus` |
| **"Learn Superhuman Mail"** (`.first-section`) | Guides | B | open external `cR.Q40` = `https://academy.superhuman.com/page/full-catalog#filter-by-product_mail,filter-by-type_course` |
| | Shortcuts | B | `ToggleShortcutsHelp(true, SETTINGS)` (same pane as `?` key / command "SHORTCUTS_HELP") |
| | Tutorial | B | `resetTutorial` + `startTutorial` + `signInAsDemoUser` |
| | Getting Started Checklist [isGettingStartedChecklistAvailable] | B | `reopenGettingStartedChecklist(account, SETTINGS)` |
| | Attend Live Webinar | B | open external `cR.uiV` = `https://academy.superhuman.com/page/full-catalog#filter-by-product_mail,filter-by-type_live-training,filter-by-type_on-demand-session` |
| | Quick Tips | T | `ToggleQuickTipsAction`; checked = `userSettings.quickTips.show` |
| **"My Account"** | Add Accounts [!isDemoAccount] | B | `ShowAccountSettingsModal(SETTINGS)` → `ACCOUNT_SETTINGS` dialog |
| | Edit Profile | B | `OpenProfilePageAction` (opens profile URL externally) |
| | Theme | B | `ShowDialog(THEME_SETTINGS)` |
| | Achievements | B | `ShowDialog(ACHIEVEMENTS)` |
| | Add Payment [canAddPayment(billing) && !isOnTeam] | B | `OpenAdminPageAction({destination:"checkout"})` |
| | Billing [perm `billing.read` && !isOnTeam] | B | `OpenAdminPageAction({destination:"billing"})` |
| **"My Team"** [non-team-user && (canInvite ∥ canSeeManageTeam ∥ isTeamAdmin ∥ onTeam)] | Activity [canSeeTeamActivity], Security [isTeamAdmin], Billing [isTeamAdmin], Add to Team [canInvite], Team Features [onTeam], Team Members [canSeeManageTeam] (admin-console order) — or Add to Team, Team Features, Team Members, Billing, Talk to Sales [!bundle] (legacy order) | B | Security → `LaunchTeamSecurityAction` (Team hub `SecurityScreen`) |
| | Team Snippets [onTeam] | B | `ShowThreadListView(labels.SH_SNIPPETS)` |
| | Team Read Statuses [onTeam] | T | `ToggleReadStatuses("settings")`; checked = `!disableReadStatus` |
| | Team Reply Indicators [onTeam] | T | `settings.set("disableDraftIndicators", !x)`; checked = `!disableDraftIndicators` |
| **"Calendar"** | Calendar Accounts / Meeting Links / Timezones | B | hide menu + `ShowCalendarSettings` |
| | Scheduling | B | hide menu + `ShowSchedulingSettings` |
| | Notifications | B | `ShowDialog(NOTIFICATION_SETTINGS)` |
| **"Triage"** | Get Me To Zero | B | `ShowDialog(GET_ME_TO_ZERO)` |
| | Bulk Actions | B | `ShowDialog(BULK_ACTION_SETTINGS)` |
| | Hide Empty Split Inboxes | B | `ShowDialog(HIDE_EMPTY_SPLITS_SETTINGS)` |
| **"Writing"** | Emoji | B | `ShowDialog(EMOJI_SKIN_TONE_SETTINGS)` |
| | Signatures (Google) / Signature (Microsoft) | B | `ShowSignatureSettingsModal` |
| | Convert Hyphen to Bulleted List | T | `ToggleConvertHyphenToBulletListAction`; checked = `isHyphenToBulletListEnabled()` |
| **"Workflow"** | Auto Advance | B | `ShowAutoAdvanceSettingsModal` |
| | Auto Bcc | B | `ShowDialog(AUTO_BCC_SETTINGS)` |
| | Blocked Senders [!isMicrosoft] | B | `ShowBlockSettingsModal` |
| | Downloads | B | `ShowDownloadsSettingsModal` |
| | Images | B | `ShowPrivacyModal` (→ `PRIVACY_SETTINGS`) |
| | Instant Intro | B | `ShowInstantIntroSettingsModal` |
| | Out of Office Reply | B | `ShowOutOfOfficeReplySettingsModal` |
| | Redirect to Superhuman Mail [!isNative] | B | `ShowInterstitialSettingsModal` |
| | Read Statuses [!onTeam] | T | `ToggleReadStatuses("settings")` |
| **"Advanced"** | Backtick as Escape | T | `ToggleBacktickAsEscapeAction`; `enableBacktickAsEscape` |
| | Send + Mark Done | T | `settings.sendAndDone` |
| | RSVP + Mark Done | T | `settings.rsvpAndDone` |
| | Hide Comment Bar | T | `ToggleCommentInputAction`; `hasHiddenCommentInputDesktop` |
| | Show Sender Full Names | T | `ToggleShowSendersFullNameAction`; `showSenderFullNames` |
| | Increase Unread Contrast [isUnreadModeAvailable] | T | `ToggleUnreadModeAction`; `isUnreadModeOn` |
| (no header) | **Sign Out** (`.Footer-signOut`) | — | `SignOutAccount(account.emailAddress)` |

Every button click calls `preventDefault()+stopPropagation()` first. Tags render as `.Header-tag.Footer-label-tag > .Header-tagText`.

**Command-palette equivalents** (ids `cR.Lok.*`, titles/aliases from the command list at lines 346435–348600 and 431720+; `defaultScore` in parentheses). These are the only keyboard/palette routes into this subsystem besides the gear:

| Command id | Title | Aliases | Action |
|---|---|---|---|
| `SETTINGS` | "Settings" | — (1) | `ShowSettingsMenu({source:COMMAND})` |
| `ACCOUNT_SETTINGS` | "Account Settings" | "Accounts Settings", "Settings", "Account Colors", "Account Colours", "Account Shortcuts", "Account Order", "Reorder Accounts", "Manage Accounts", "Sign Out" (.95) | `ACCOUNT_SETTINGS` dialog |
| `SWITCH_ACCOUNTS` | "Switch Accounts" | — | account switcher (`SwitchAccountsAction`) |
| `ADD_ACCOUNT` | "Add Account" | "Authorize Account", "Add Email", "Sign In", "Log In" (0) | `SwitchAccountsAction({newAccount:true})` |
| `SIGN_OUT` | "Sign Out" | "Log Out", "Remove Account" (0) | `SignOutAccount` |
| `THEME_SETTINGS` | "Theme Settings" | "Appearance Settings", "Set Theme Style" (.9) | `THEME_SETTINGS` dialog |
| `ENABLE_LIGHT_THEME` / `ENABLE_DARK_THEME` / `MATCH_OS_THEME` / `THEME_TOGGLE_ORIGIN` / `ENABLE_SNOW_THEME` / `ENABLE_CARBON_THEME` | see §4.12 | | `SetThemeAction` |
| `NOTIFICATION_SETTINGS` | "Notification Settings" | "Event Notifications", "Email Notifications", "Calendar Notifications" | `NOTIFICATION_SETTINGS` dialog |
| `TOGGLE_NOTIFICATIONS` | "Enable Email Notifications" / "Disable Email Notifications" | (0) | `UpdateDisableNotifications` |
| `SIGNATURE_SETTINGS` | "Signatures" (Google) / "Signature" (Microsoft) | — | `ShowSignatureSettingsModal` |
| `SELF_PERSONALIZATION` | "Personalization" | "Superhuman AI Settings" | `ShowPersonalizationSettingsModal` |
| `SHOW_ACHIEVEMENTS` | "Achievements" | "Inbox Zero Statistics", "Productivity Statistics", "Inbox Zero Stats", "Productivity Stats", "Inbox Zero Streak" (0); dev: "Show IZ|Mark Done|Send Achievements" | `ACHIEVEMENTS` dialog |
| `IOS_DOWNLOAD` | "Download Superhuman Mail on Mobile" | "iPhone App", "Android App", "iPad App", "iOS App" (1) | `MOBILE_DOWNLOAD` dialog |
| `GETTING_STARTED_CHECKLIST` | "Getting Started Checklist" (`Yl`) | — | `reopenGettingStartedChecklist` |
| `SECURITY` | "Security" | — (.5) | `LaunchTeamSecurityAction` |
| `OPEN_PROFILE_PAGE` | "Edit Profile" | "Edit Sidebar", "Update Sidebar", "Update Profile", "Edit Contact Pane", "Claim Profile" (.5) | `OpenProfilePageAction` |
| `EMOJI_SKIN_TONE_SETTINGS` | "Emoji Settings" | "Set Default Emoji", "Personalize Emoji", "Customize Emoji", "Skin Tone Settings" | dialog |
| `TOGGLE_QUICK_TIPS` | "Enable Quick Tips" / "Disable Quick Tips" | (0) | `ToggleQuickTipsAction` |
| `TOGGLE_BACKSPACE_AS_ESCAPE` | "Enable|Disable Backtick as Escape" | both forms (0) | `ToggleBacktickAsEscapeAction` |
| `TOGGLE_SEND_AND_MARK_DONE` / `TOGGLE_RSVP_AND_MARK_DONE` | "Enable|Disable Send + Mark Done" / "Enable|Disable RSVP + Mark Done" | "… and Mark Done", "… & Mark Done" (0) | `settings.sendAndDone` / `rsvpAndDone` |
| `TOGGLE_COMMENT_INPUT` | "Hide Comment Bar" / "Show Comment Bar" | "Hide|Show Comment Input" (0) | `ToggleCommentInputAction` |
| `TOGGLE_CONVERT_HYPHEN_TO_BULLET_LIST` | "Enable|Disable Convert Hyphen to Bulleted List" | "Enable|Disable Hyphen to Bullet List" (0) | toggle |
| `TOGGLE_SHOW_SENDERS_FULL_NAME` | "Show Sender Full Names" / "Hide Sender Full Names" | (0) | toggle |
| `TOGGLE_UNREAD_MODE` | "Increase Unread Contrast" / "Decrease Unread Contrast" | (0) | `ToggleUnreadModeAction` |
| `TOGGLE_READ_STATUSES` | "Enable|Disable {Team }Read Statuses" | "Enable|Disable {Team }Read Receipts" (0) | `ToggleReadStatuses` |
| `TOGGLE_RECENT_OPENS` | "Enable Recent Opens" / "Disable Recent Opens" | same (0) | `ToggleActivityFeed` |
| `TOGGLE_TEAM_DRAFT_INDICATORS` | "Enable|Disable Team Reply Indicators" | "Enable|Disable Team Reply Statuses", "Enable|Disable Team Reply Indicators" (0) | `disableDraftIndicators` |
| `PRIVACY_SETTINGS` | "Image Settings" | "Settings", "Block Tracking", "Prevent Tracking", "Pixel Blocking", "Block Pixels", "Block Images" | `PRIVACY_SETTINGS` dialog |

### 4.3 Accounts dialog behavior

* Initial state: `accountList = account.accountList()` (ordered), `accountColors` from `AccountColor.for(email)`, avatars loaded async via `profilePictureCache.getProfilePicture(email)`.
* Drag to reorder (Sortable, handle = drag icon, 150ms animation): `ReorderAccounts(newOrder)` → `accountStore.setAccountOrdering` → `LoginStore.setAccountOrdering` (validates same length & members, else Bugsnag). Profiler `ui.accounts_reorder {old_index,new_index}`.
* Swatch click → opens color picker tooltip under the swatch, focus region `ACCOUNT_COLOR_PICKER`; pick → `SetAccountColorAction(email, name)` → `settings.updateSettingForAccount(email,"accountColor",name)` + `localStorage["{email}:accountColor"]`; profiler `ui.account_color_change`. Close returns focus region to `DIALOG`.
* "Sign out" on a row: if >1 accounts, optimistically removes the row; runs `SignOutAccount(email)` (§4.6).
* Footer link → `SwitchAccountsAction({newAccount:true})` → login screen for a new account.
* Shortcut hints per row: `control`+`N` (mac) / `alt`+`N` (others), N = 1-based position.

### 4.4 Add account overlay behavior (state machine)

`overlayState ∈ {default, loading, error, alreadyConnected, popupBlocked, missingScopes, needsConsent, appAccessNotAllowed, notWhitelisted, domainRestricted, invalidParent, teamInviteInvalid, blocked, mailboxNotEnabled, teamMaxCapacity, aiDisabled, differentSeat, lockedOut, neverJoinedTeam, paymentFailed, freeTrialExpired, googleMailboxError}`; `alreadyConnected` is the only non-error style (others get `.AddAccountOverlay-message-error`).

1. Mount: `localStorage.addAccountModal="true"`; load avatars. Unmount removes the key and clears the 30 s recovery timer.
2. Click provider → `loading`; profiler `log.login_button_press`; options `{prompt:"consent", provider, scopes: google ? googleAuth.defaultScopes() : undefined}`.
   * **Native**: `auth.authViaBrowser(opts)` (deep link, §4.8); 30 s timeout returns to `default`; result parsed by `parseAuthResult`.
   * **Web**: `auth.authorizeWrapper(opts)` (popup).
3. `_completeSignIn`: `parentIdToken = account.credential.getIDTokenAsync()`; `Credential.signInWithAuthCode({...authData, provider, parentIdToken})`; if the email is already signed in with a *different* provider → throw `LoggedIntoDifferentProvider`; else `HideDialog`, `accountStore.signIn(credential)`; profiler `log.account_sign_in {result:"ok", short_url_sign_in:true}`.
4. Errors → `resolveAddAccountOverlayError` (table §4.9). "Popup closed"/`access_denied` → silently back to `default`; "Popup blocked" → `popupBlocked`.
5. Clicking a connected account row (or Enter/Space) while not loading → `SwitchAccountsAction({emailAddress})`; clicking the current account → `HideDialog`.
6. Opened from: Getting Started Checklist "Add more email accounts", and the global shortcut `ctrl+0` (mac) / `alt+shift+0` (`SwitchAccountsAction({newAccount:true})`) — note the shortcut routes to the *login screen* for a new account, while the overlay is the in-app dialog (`cR.Qal.ADD_ACCOUNT_OVERLAY`).

### 4.5 Multi-account model & switching

| Storage key | Shape |
|---|---|
| `localStorage.logins` | JSON array in display order: `[{emailAddress, isLoggedIn, provider:"google"|"microsoft", pseudoTeamId?, teamId?}]` |
| `localStorage.defaultAccount` | last-used email (`setLastUsed`) |
| `localStorage["{email}:scopes"]` | granted OAuth scope string |
| `localStorage["{email}:accountColor"]`, `accountColor-{email}`, `theme-{email}`, `{email}:savedTheme`, `ftue:{email}:*`, `{email}:*` | per-account prefs (all cleared on sign-out) |
| `localStorage["{provider}StateParam"]` | pending OAuth `state` (CSRF) |
| `localStorage["auth:singleUseToken"]` | Microsoft PKCE `{nonce, codeChallenge, codeChallengeMethod:"S256", codeVerifier}` |

Switching (`SwitchAccountsAction`, line 344880): targets `byIndex`, `byEmailAddress`, `newAccount`, `defaultAccount`, `publicAccount`. If target is the current account → `ShowThreadListView(homeLabel, {orGoToTop:true})`. If See Your Week is open, the focused week is stashed in sessionStorage before switching. `AccountStore.switchAccount`: shuts down amplitude; if the target is logged in → new `Account(new Credential(email,{inForeground:true, scope, provider}))`, `authorizePushNotifications()`, `setLastUsed`, set state (and for `defaultAccount` `signoutTemporaryAccounts()`); else → unauthenticated state with `loginHint` (email) + `provider` → LogIn screen shows "Sign in as {email}" prefilled (`showHint`).

Global shortcuts (region GLOBAL, line 431495; not in demo account): `ctralt+1`…`ctralt+9` (= `ctrl+N` on mac, `alt+N` elsewhere; ChromeOS uses `ctrl+N`) → `SwitchAccountsAction({accountIndex:N-1})` if N ≤ accountList.length; `ctrl+0` (mac) / `alt+shift+0` → `SwitchAccountsAction({newAccount:true})`. The URL carries the account: `/{email}/…`; navigating to a path whose email segment differs triggers `switchAccountEmail`.

### 4.6 Sign out

1. `SignOutAccount(email,{forceSignOut})` → `account.getPendingModifierCountsForAccount(email)` → if emails or other changes pending and not forced: `ConfirmAction` title **"One last thing…"**, text `"1 email is still sending. Ignore and sign out anyway?"` / `"{n} emails are still sending. …"` / `"Superhuman Mail is still uploading {n} change(s). Ignore and sign out anyway?"`, ok **"Sign Out"**, cancel **"Cancel"**.
2. Then: amplitude `shutdown()`, `tree.listCounts={}`, `updateTabTitleAndFavicon()`, `account.signOutAccount(email,{forceSignout: isDemo||isPublic})`, `history.pushState({},"","/")`.
3. `AccountStore.signOutAccount` → `LoginStore.signOutAccount` (remove entry; clear `defaultAccount` if it was default; purge the per-account keys above; purge LaunchDarkly device context entries) → `switchAccount({target:"defaultAccount"})` (first logged-in account, else login screen).
4. Backend: `Credential.signOutAsync()` = `POST media /v2/session/logout?googleUserId=…` + `POST /~backend/v3/sessions.signOut {emailAddress, googleId}` with `X-CSRF-Token`.

### 4.7 Auth — web popup flow (Google & Microsoft)

Google (`GoogleAuth`, line 272499):
1. `state = uuidv4()` (or `"web-login:provider=…"` for integrations) saved in `localStorage.googleStateParam`.
2. If `login_hint`: `POST https://mail.superhuman.com/~backend/oauth/prepare {login_hint}` (credentials include) before building the URL.
3. URL: `https://accounts.google.com/o/oauth2/auth` (or `/~backend/oauth/init` when `shouldUseNewOAuthFlow()`) with `redirect_uri=https://mail.superhuman.com/~backend/build/oauth2redirect.html?v=2`, `access_type=offline`, `response_type=code`, `client_id=649336022844-5drlcmeo8tov7aabf8atnrbnsv3t1447.apps.googleusercontent.com`, `scope` (space-joined), `include_granted_scopes=true`, `prompt=select_account` (login passes `consent`; MCP link passes `select_account consent`), optional `login_hint`, `state`, `external_auth_id`, `auth_context`.
   Default scopes: `https://mail.google.com/`, `…/auth/contacts`, `email`, `…/auth/gmail.settings.basic`, `…/auth/userinfo.profile`, `…/auth/calendar`, `…/auth/contacts.other.readonly`, `…/auth/directory.readonly`. (`gcal` auth type: `email`, `…/calendar`, `…/userinfo.email`; `alias`: `email`, `https://mail.google.com/`, `…/userinfo.email`.)
4. `centeredPopup(url,"Authorization",{width:500,height:890})`. Poll every 100 ms: popup closed & document focused → reject `AuthorizationFailed("Popup closed")` after 50 ms. Result arrives as `window.postMessage({response})` from the redirect-page origin, or via `BroadcastChannel(samlBroadcastChannel(state))`. Optional `onLateRelay` keeps listening after "Popup closed".
5. `parseAuthResult`: `error === "SAMLEmailMismatch"` → `SAMLEmailMismatchError(saml_provider, provider_email, saml_email)`; other `error` → `AuthorizationFailed("{error}: {description}")`; `state` must equal stored state else `AuthorizationFailed("State param mismatch …")`; returns `{expires, idToken, accessToken, refreshToken, scope, clientId, code, samlState, emailAddress, userId}` (email/id decoded from the Google `id_token`, audience must equal the client id, issuer `accounts.google.com`).

Microsoft (`MicrosoftAuth`, line 220956): same popup protocol with `width:500,height:750`; URL `https://login.microsoftonline.com/common/oauth2/v2.0/authorize` (or `/~backend/oauth/init`) with `client_id` = `9f617656-9d66-4de9-8323-4b4adea3fd02` (Electron) / `d8404a9f-e18c-4e79-af6f-fecc33a50f8f` (web), `redirect_uri=…/oauth2redirect.html`, `response_type=code`, `response_mode=fragment` (`query` in new flow), `scope` = Graph `Calendars.ReadWrite Calendars.ReadWrite.Shared Contacts.Read Contacts.ReadWrite Files.ReadWrite Mail.ReadWrite Mail.Send MailboxSettings.ReadWrite OnlineMeetings.ReadWrite People.Read User.Read User.ReadBasic.All openid email profile offline_access`, `nonce`, PKCE `code_challenge`(S256), `state`, `login_hint`, `prompt=select_account`. `parseAuthResult` validates state + nonce from `auth:singleUseToken`, returns `{expires, idToken, accessToken, code, samlState, codeVerifier, userId:oid, emailAddress}`.

### 4.8 Auth — Electron native deep-link flow

1. `AuthProvider.authViaBrowser(opts,{emailAddress})` (line 134363): `loginUuid = uuidv4()`; `state = "native-login:" + URLSearchParams({...opts minus scopes, provider, loginUuid, emailAddress?})`; `saveStateParam(state)`; `NativeApi.setLoginUuid(uuid)` → IPC **`SET_LOGIN_UUID`** → `tab.loginUuid = uuid`; `NativeApi.setPendingAuthProvider(provider)` → IPC **`SET_PENDING_AUTH_PROVIDER`** → `tab.provider`; creates `<a href=oauthUrl>` and clicks it (system browser); returns a promise stored in `loginCallbacks[uuid]`.
2. Provider redirects to `https://mail.superhuman.com/~login/#code=…&state=native-login:…`. The web `NativeForward` page renders prompt **"Signing in…"**, button **"Open Superhuman Mail for Mac|Windows"**, sets `localStorage.hasNative="true"`, and opens `superhuman:/{/email}{pathname}/{?external_auth_id=…}{hash}` through a hidden iframe (`#native_launcher`, offscreen). Non-login forwards show "Opening link…", footer "Or open in Superhuman Mail for Chrome", button "Download Superhuman Mail for Mac|Windows".
3. Electron: scheme `superhuman:` (dev `{APP_ENV}-superhuman:`) registered via `app.setAsDefaultProtocolClient` (Windows unpackaged passes `--no-sandbox` + script path). macOS `open-url` (strips trailing `#app` / `%23app`), Windows `second-instance`/argv → `main.openUrl`. `_getLoginUuidFromUrl` reads `state` after `~login/` (unescaping `&amp;` for zoom), extracts `loginUuid` → `_tabForLogin(uuid)`; fallback: email in path → `bestTabForEmail`; fallback: `provider` from state → `getProviderTab`. Navigates that tab to the path, shows/focuses the window (100 ms delay), switches tab.
4. Web router: path `/~login/…` (optionally `/{email}/~login/…`) → `loginResult` → `account.loginCallback(result)` (line 271419) decodes `state`, picks the auth object by `provider` (zoom/slack/salesforce/hubspot/pipedrive/microsoft/default google) and resolves `loginCallbacks[loginUuid]`. With no signed-in account the `LogIn` component receives `loginResult` prop and calls `_handleLoginCallback` → `parseAuthResult` → `_handleAuthData`.
5. On the login screen, native tab bar is told `setIsLoginScreen(true)` (reverted on unmount) and tab title "Superhuman"; legacy backdrop API: `setBackdropState({isImageVisible: isElectronNativeWithoutBackdrop, isSettingsVisible:false, theme})`.

### 4.9 Token exchange & error mapping (`Credential`, line 272786)

`signInWithAuthCode({provider, parentIdToken, linkRequestId, code, codeVerifier, scope, samlState})`, retried up to 3× on CSRF errors:
1. `GET https://accounts.superhuman.com/~backend/v3/sessions.getCsrfToken` → `{csrfToken, expiresIn}` (cached; refreshed when <5 min left).
2. `POST …/sessions.signInWithAuthCode` headers `X-CSRF-Token` (+ `X-Superhuman-Fbp`/`X-Superhuman-Fbc` from `_fbp`/`_fbc` cookies) body `{code, codeVerifier, clientId, parentIdToken, linkRequestId, samlState?}` → `{emailAddress, providerId, externalId, …}`. Missing email → `Error("Missing email address in returned data when signing in with `code`")`.
3. New `Credential(email,{inForeground:true, provider, scope, providerId})`; `refreshSession()` = `POST …/sessions.getTokens {emailAddress, googleId}` (CSRF) → `{authData:{accessToken, idToken, expiresIn, googleId, externalId, …}, aliases}`; `expires = now + expiresIn*1000`. Refresh is scheduled 5 min before expiry in the background worker (`_refreshAccessToken` must not run in foreground). Also `POST media /v2/session` with the id token.

HTTP → exception → UI state:

| Status / `detail` | Exception | LogIn message / AddAccount state |
|---|---|---|
| 400 `invalid-token` / `no-refresh-token` (Google) | `AuthorizationNeedsConsent` | `getNeedsConsentMessage` (prompt becomes `consent`, button "Try again") / `needsConsent` |
| 400 `mailbox-not-enabled` (Microsoft) | `MailboxNotEnabled` | `getMailboxNotEnabledMessage` / `mailboxNotEnabled` |
| 400 `google-mailbox-wrong-provider` / `google-mailbox-missing` | `GoogleMailboxWrongProvider` / `GoogleMailboxMissing` | UUM strings (§6) / `googleMailboxError` |
| 400 `account-link-different-seat` | `AuthorizationDifferentSeat` | "…is already connected to another Superhuman account…" / `differentSeat` |
| 400 `invalid-link-request` / `account-link-request-invalid` | `AuthorizationLinkRequestInvalid` | UUM `ACCOUNT_LINK_REQUEST_INVALID` |
| 401 `invalid-parent-id-token` | `AuthorizationInvalidParentIdToken` | UUM `INVALID_PARENT_MESSAGE` + "Use another account →" / `invalidParent` |
| 402 | `AuthorizationFirstPaymentFailed(message)` | "Please click here to update your billing information." (Stripe-unsupported → "We don't support your payment method at this time." + "use a different method") / `paymentFailed` |
| 403 `ai-disabled` | `AuthorizationAskAIDisabled` | "Superhuman AI is turned off for {email}. Enable Superhuman AI, then try linking again." / `aiDisabled` |
| 403 `app-access-not-allowed` | `AuthorizationAppAccessNotAllowed` | prompt "The Superhuman Mail Desktop and Mobile apps are available on the Business plan." + "Upgrade here." / `appAccessNotAllowed` |
| 403 `not-whitelisted` | `AuthorizationDenied` | prompt "We couldn't find a Superhuman Mail account connected to your email address." + "Click here to sign up and create your account. We've also sent you an email to help you get started!" / `notWhitelisted` |
| 403 `domain-restricted` | `AuthorizationDomainRestricted` | UUM `DOMAIN_RESTRICTED` + "Use another account →" / `domainRestricted` |
| 403 `invalid-parent-user` | `AuthorizationInvalidParentUser` | as invalid-parent |
| 403 `team-invite-no-longer-valid` | `AuthorizationTeamInviteNoLongerValid` | UUM `TEAM_INVITE_NO_LONGER_VALID` / `teamInviteInvalid` |
| 403 `blocked` | `AuthorizationBlocked` | `getBlockedMessage` / `blocked` |
| 403 `canceled` / `removed-from-team` / `unpaid-subscription` / `missing-stripe-customer-id` | `AuthorizationLockedOut` | "Your Superhuman Mail subscription has expired. Please click here and update your billing information to regain access, or contact us at hello@superhuman.com." / `lockedOut` |
| 403 `no-billing-reason-expired` | `AuthorizationFreeTrialExpired` | "Your trial has ended. Please add payment details to continue!" (button "Add payment details") / `freeTrialExpired` |
| 403 `never-joined-team` | `AuthorizationNeverJoinedTeam` | same as locked out (button "Add payment details") / `neverJoinedTeam` |
| 409 `team-max-capacity` | `AuthorizationTeamMaxCapacity` | `getTeamMaxCapacityMessage` / `teamMaxCapacity` |
| Google scopes missing vs requested | `AuthorizationMissingScopes` | `cN` "Please select all permissions…" / `missingScopes` |
| same email already signed in with other provider | `LoggedIntoDifferentProvider` | "{email} cannot sign in with Google as it is already signed in with Microsoft" (credential signed out) / `alreadyConnected` (non-error style) |
| state mismatch | `AuthorizationFailed("State param mismatch…")` | UUM `LOGIN_ATTEMPT_EXPIRED` |
| Microsoft `AADSTS50105` | — | "Microsoft is not your email provider. Please choose another account." |
| anything else | — | `cz` "Sorry, something went wrong! Please try again later." + Bugsnag |

### 4.10 LogIn screen behavior

* State: `loading`, `currentProvider` (from `accountStore.state.provider`), `showHint` (prefilled email), `showOauthSuccess` (`?oauthsuccess=true`), `prompt`, `error`, `errorInstance`, MCP-link states (`linkRequestId`, `linkConfirmed`, `ownerEmail`).
* Buttons: default two buttons "Sign in with Google" / "Sign in with Microsoft" (`showDefaultButtons`). With hint: single "Sign in as {email}" (`login_hint` = hint) plus footer link "Use another account →" (`_useOtherAccount` clears hint & provider). Prompt `consent` → single "Try again". `free-trial-expired`/`never-joined-team` → "Add payment details" (opens checkout admin page). External-auth (`?external_auth_id`) → buttons read "Continue with Google/Microsoft" with icons (`LogIn-button--with-icon`) and the MCP layout is used.
* Keyboard (document keydown): `Enter` → `_logIn({provider: currentProvider || "google"})`; `Esc` → clicks `.LogIn-back`; `Tab` and `mod+a` are swallowed.
* Back link shows when a previous account exists ("Back", `history.back()`) or another logged-in account exists ("Back to signed-in account", redirect to `/{email}`); tooltip shows the label + `esc` key.
* Prompt copy: default "The most productive email app *ever made.*"; MCP checkout: "Sign in to finish connecting"; link: "Sign in to connect your AI assistant" → success "Done! Account successfully connected." + subtext "You can now drive **{email}** from your AI assistant. Head back to your assistant to give it a go!".
* After success: `accountStore.signIn(credential)`; profiler `log.account_sign_in {result:"ok"}`. Errors reset the URL to `/` via `history.replaceState`.
* Native: `authViaBrowser` with a 30 s loading reset; `external_auth_id` flows open the OAuth URL via `NativeApi.openExternalURL`.

### 4.11 Install page / unsupported browser

`InstallPage` (web only). Button "Get Started Now" → on Mac/Windows non-Chrome: link to app download page; on Chrome: swaps prompt (fade out "The most productive email app ever made." / slide in "Superhuman Mail uses a Chrome Extension to increase performance and work offline.") and shows "Install Chrome Extension" (→ `https://chromewebstore.google.com/detail/dcgcnpooblobhncpnddnhoendgbnglpn`); `/uninstall` URL shows "Reinstall Chrome Extension" and footer "Superhuman Mail was uninstalled successfully." and clears local data/service workers. Mobile UA redirects to `https://superhuman.com/mobile` (iOS tries `com.superhuman.Superhuman://` and `com.superhuman.Superhuman.emm://` first, 1.5 s apart). Footer messages: see §6.

### 4.12 Theme state machine

`userSettings.theme ∈ {snow, carbon, auto, light, dark, origin-auto}`. Classic = {snow, carbon, auto}; Superhuman = {light, dark, origin-auto}. Transition table `xQ` (line 272076):

| choice | snow→ | carbon→ | auto→ | light→ | dark→ | origin-auto→ |
|---|---|---|---|---|---|---|
| Appearance **auto** | auto | auto | auto | origin-auto | origin-auto | origin-auto |
| Appearance **light** | snow | snow | snow | light | light | light |
| Appearance **dark** | carbon | carbon | carbon | dark | dark | dark |
| Style **superhuman** | light | dark | origin-auto | light | dark | origin-auto |
| Style **classic** | snow | carbon | auto | snow | carbon | auto |

`SetThemeAction(theme,{manually,source})`: profiler `ui.set_theme`; `settings.set("theme")`; if manual → `localStorage.themeLastChangedUnixMS`; with flag `ORIGIN_COLORS` and LD flag `ORIGIN_APP_ICON === "match-theme"` → `NativeApi.updateAppIcon({iconName: classic ? "legacy" : "origin"})`. Rendering (`updateTheme`, line 431275): `auto` resolves to `carbon|snow` and `origin-auto` to `dark|light` via `matchMedia("(prefers-color-scheme: dark)")`; every existing `Theme-*` body class except the target is removed; `data-origin-theme="superhuman"` is always set. Body classes: computed `light` → `.Theme-light.Theme-snow`; `dark` → `.Theme-dark.Theme-carbon`; `snow` → `.Theme-snow`; `carbon` → `.Theme-carbon`. With flag `ORIGIN_SNOW`, `snow` → `.Theme-legacy-origin.Theme-light` and `carbon` → `.Theme-legacy-origin.Theme-dark` (the `.Theme-legacy-origin` modifier re-skins token-based components with the legacy palette, e.g. `.Theme-legacy-origin.Theme-light .layout-RightPane{background:#fafcff}` / `.Theme-dark … #18191a`, and keeps the legacy `"Superhuman Adelle"` font via `:not(.Theme-legacy-origin)` guards). `data-origin-mode` = `light` for light/snow, `dark` for dark/carbon. `tree.computedTheme` stores the resolved value. Components that pick an origin vs legacy loader check `body.classList.contains("Theme-light"|"Theme-dark"|"Theme-legacy-origin")`. Tutorial forces Snow/Light (`forceSnowSavingTheme`, saved under `{email}:savedTheme`, restored after by `restoreSavedTheme`). Command palette entries (line 348080+): `ENABLE_DARK_THEME` **"Set Theme: Dark"** (aliases "Enable Dark Theme", "Enable Dark Mode", "Disable Light Theme"; score 1.5), `ENABLE_LIGHT_THEME` **"Set Theme: Light"** (1.5), `MATCH_OS_THEME` **"Set Theme: Match macOS|Windows"** (aliases "Set Theme: Match Device", "Set Theme: Match OS"; 1.5), `THEME_TOGGLE_ORIGIN` **"Set Theme Style: Superhuman"** when current theme ∈ {snow, carbon, auto} else **"Set Theme Style: Classic"** (.95); legacy-only `ENABLE_SNOW_THEME` **"Set Theme: Snow"** / `ENABLE_CARBON_THEME` **"Set Theme: Carbon"** (1.5). `THEME_SETTINGS` **"Theme Settings"** (aliases "Appearance Settings", "Set Theme Style"; .9) opens the dialog.

### 4.13 Notifications dialog behavior

* Email checkbox checked = `!(deviceSettings.disableNotifications || userSettings.disableNotifications)`; click → `UpdateDisableNotifications(!checked)`.
* Calendar list = calendars with `settings.show`, grouped by account (headers when >1 account); checkbox → `settings.set("calendarAccounts/{account}/calendars/{id}/notifications/enabledDesktop", !current)`; profiler `ui.calendar_settings_changed {type:"notification_status"}`.
* "Enable a calendar" link → `HideDialog` then `ShowSeeYourWeek({source:"notification_settings"})` unless already open.
* Lead time dropdown: options `60 → "1 min before events"`, `120 → "2 mins before events"` (default), `300 → "5 mins before events"`; → `settings.set("notifications/calendarEvents/leadTimeInSeconds", n)`.

### 4.14 Signatures behavior

* Google: read-only preview per alias (dropdown "Signature for:"; default alias `getDefaultAlias()`); hover reveals overlay with Gmail-settings link. Toggles: `includeSignatureOnReplies` (only when the signature has content) and `skipSuperhumanSignature` (checkbox shows `!skip`). Turning "Sent via Superhuman" off (non-bundle) → alert title **"Are you sure?"**, text `You get a free month of Superhuman Mail for everyone who joins through your signature! \n \n Do you still want to remove "Sent via Superhuman" from your signature?`, actions **"I'm Sure"** / **"Go Back"**; profiler `ui.include_signature_toggle`/`ui.include_signature_confirm`. Focus order: alias dropdown (if >1 alias) → replies toggle → superhuman toggle; rows are `<button>`s with hover-to-focus.
* Microsoft: `SaveMicrosoftSignature({signatureHtml, newImageCIDToFileMap})` stores the signature as a hidden draft (`action: SIGNATURE`) and writes `settings.signatures = {microsoftSignatureDraftID, microsoftSignatureThreadID}`; empty HTML clears both settings and discards the draft.

### 4.15 Personalization behavior

Form (react-hook-form) fields `jobTitle`, `companyName`, `companyDescription`, `style`, `availability`, `events` (+ facts list, home preferences, knowledge base links); max 5000 chars each; rich textareas disabled with tooltip when AI is off. Sidebar nav scrolls to `[data-section]`; active item tracked while scrolling; `initialCategory` dialog prop (e.g. `"home"`) preselects. `Save` → `POST /~backend/v3/personalization.moderateInput` (body = form values) before persisting to `settings.ai/personalization/*`; `Cancel`/close → `HideDialog` with profiler `ui.modal … CANCEL`. Offline: Save disabled with title "You are offline". Knowledge base entries use `knowledgeBase.upsert` / `knowledgeBase.delete`. Home preferences are saved to `settings["ai/personalization/homePreferences"]` as `[{id, content, preference:"more"|"less", source:"user", createdAt}]`.

### 4.16 Achievements behavior

* Opens via settings "Achievements" (profiler `ui.show_achievements {source:"settings"}`) or achievement notifications. `esc` → `HideDialog`.
* Default shows 3 cards: **Inbox Zero** (unit Day), **Marked Done** (unit Conversation), **Sent Messages** (unit Message); clicking a card opens the typed dialog: IZ → Inbox Zero + Current streak + Longest Streak (unit Week); MARK_DONE → Marked Done/Done All-Time + Done Last Week + Get Me To Zero; SEND → Sent Messages/Sent All-Time + Sent Last Week + Weekly sends. Back button returns to the default modal (`source:"modal_back_button_click"`).
* Card subheaders: "Mark **{n} conversation(s)** done to reach the next level.", "Send **1 message** to reach the next level.", "Hit Inbox Zero once to reach the next level." / "Hit Inbox Zero another …", "You marked {n} conversation(s) done last week!".
* Share X: popup 830×700 `https://x.com/intent/tweet?text=…`; LinkedIn: `https://www.linkedin.com/sharing/share-offsite/?url={referral link or https://bit.ly/walloflove_linkedin}&text=…`. Copy (`getSocialCopy`): e.g. `I've cleared {n} emails with @Superhuman 🔥 Get 1 free month using my link: {link}` (variants for #HitZero days/streak, sent count; default `I started saving hours every week with @Superhuman ⚡`). Inbox Zero Day window hard-coded 2026-09-28 → 2026-10-16 (-07:00).
* "New" badges are cleared from localStorage keys `{INBOX_ZERO|MARKED_DONE|GET_ME_TO_ZERO|SENT_MESSAGES}ShowNewBadge` when the typed dialog closes.

### 4.17 Mobile download dialog behavior

URL `https://superhuman.com/mobile` (QR image = static asset). "Copy link" → `CopyAction(url,{confirmation: '"https://superhuman.com/mobile" copied to clipboard.'})` + profiler `ui.modal {MOBILE_DOWNLOAD, CLICK}`. Close/esc → `HideDialog` + `ShowHintTooltipAction(MOBILE_DOWNLOAD)` (points at the footer mobile icon).

### 4.18 Getting Started Checklist behavior

* Available iff `settings.doShowOnboardingChecklist === true` (first signed-in account) **and** flag `GETTING_STARTED_CHECKLIST_ARM`. Shown iff available, not in account setup/tutorial/See Your Day/event editing/demo, `gettingStartedChecklist/hiddenAt` unset, and `openedAt` < 7 days old (`7 * CZt`). `openedAt` is stamped on first show; timer expiry hides with reason `"timer"`.
* Items (`firstInbox` is always checked; others checked when in `settings["gettingStartedChecklist/completedItems"]`): "Set up your first inbox" (non-interactive), "Add more email accounts" → `ShowDialog(ADD_ACCOUNT_OVERLAY)`, "Download our mobile app" → `ShowDialog(MOBILE_DOWNLOAD)`, "Connect to ChatGPT, Claude, & more" → `ShowMCPSettingsDialog`, "Learn more ways to work faster" → external link `cR.Nj$` = `https://academy.superhuman.com/page/full-catalog#filter-by-product_mail` (affordance `external`, others `caret`). Clicking marks complete (persisted) and records `ui.getting_started_checklist {ui_element_variant:id, CLICK}`; completing the last one also records `allItems`.
* Header: incomplete → "Finish your account setup" + "More" menu (hover-out closes after 150 ms, Esc closes) with "Hide suggestions" (`hiddenAt` set, reason `hideSuggestions`); complete → "You finished your account setup!" + Close button (reason `completedX`).
* Settings menu "Getting Started Checklist" → `reopenGettingStartedChecklist` (resets `openedAt` to now, clears `hiddenAt`). Dev command `RESET_GETTING_STARTED_CHECKLIST` clears all three keys.

### 4.19 Account setup wizard (FTUE "accountSetup" section)

Steps in order (`nextStepId` chains; `tree.accountSetup.show`): `VQ` split-onboarding loading (full screen, up to 20 s then skip) → `VZ` **"Your ideal Split Inbox setup"** (button "Continue with this setup" / workflow splits "Continue") → `VW` **"Move faster with Superhuman AI"** (feature cards; see §6) → `VU` **"Turn an idea into an email"** (Write-with-AI inline setup; Next clicks the inner forward button) → `VH` **"Eliminate clutter for good"** (Auto Archive; Next saves `UpdateAutoArchiveSettingsAction`) → `VV` bulk invite (only if can invite to team; buttons hidden, "Do this later") → `VG` **"Respond with brilliant timing"** (read statuses; on mount sets `disableReadStatus=false`, `disableActivityFeed=false`, and `disableDraftIndicators=false` for teams) → `VY` **"Download Superhuman Mail for Android or iOS"** (QR). Last step button reads **"Start tutorial"**; finishing sets `localStorage[featureSetupStorageKey(email)]="DONE"` and `signInAsDemoUser` (tutorial). Every step show logs `ui.nux_screen_show {nux_section:"accountSetup", stage_name}`; focus region `ACCOUNT_SETUP`, button region `ACCOUNT_SETUP_BUTTON`. First 500 ms is a fade-in (`tutorialRecentlyCompleted="false"` written).

### 4.20 Tutorial (practice inbox)

Started from settings "Tutorial" or after account setup; runs against a demo account. Phases: logo splash (Lottie, light) → discovery splash (progress bar 90% → 100%, CTA "Get started" / "Optimize my inbox") → practice inbox with bottom `TutorialOverlayBar` (170 px) stepping through `Step5 … Step24` (content table §6; steps either show "Hit enter to continue" or a key sequence rendered as `.TutorialOverlayBar-keystroke` chips; wrong key shakes/marks `.error`) → end splash "Congratulations! You hit Inbox Zero." → "Hit enter to set up|return to your inbox!". `processInputKey` ignores `mod+r/q/0-9/=/-`. Discovery mode uses `Focus-FTUE_DISCOVERY_QUESTIONS`. Leaving early ("Do this later" / skip) asks `showAlert` title **"Are you sure?"**, text **"You'll learn how to get through your inbox twice as fast if you finish the tutorial."**, ok **"Keep learning"**, cancel **"I'm sure"** (line 273938).

---

## 5. Data & API touched

| Endpoint | Method | Used by | Body / notes |
|---|---|---|---|
| `https://accounts.superhuman.com/~backend/v3/sessions.getCsrfToken` | GET | Credential | → `{csrfToken, expiresIn}`; `email` query for metrics |
| `…/sessions.signInWithAuthCode` | POST | login / add account / MCP link / scope upgrade | `{code, codeVerifier?, clientId, parentIdToken?, linkRequestId?, samlState?}`; headers `X-CSRF-Token`, `X-Superhuman-Fbp`, `X-Superhuman-Fbc` → `{emailAddress, providerId, externalId}` |
| `…/sessions.getTokens` | POST | refreshSession (background) | `{emailAddress, googleId}` → `{authData, aliases}` |
| `…/sessions.signOut` | POST | sign out | `{emailAddress, googleId}` |
| `…/sessions.signIn` | POST | legacy (fixtures only) | — |
| `https://mail.superhuman.com/~backend/v3/csrfToken.create` | POST | backend fetch wrapper | CSRF for mail backend |
| `/~backend/oauth/prepare` | POST | before OAuth URL when `login_hint` | `{login_hint}`, `credentials:"include"` |
| `/~backend/oauth/init` | GET (redirect) | new OAuth flow (feature flag) | same params as provider URL |
| `/~backend/build/oauth2redirect.html` (`?v=2` Google) / `oauth2redirect2.html` (SPA) | redirect target | posts `{response}` to opener / BroadcastChannel; native: forwards to `superhuman:` scheme |
| `/~backend/v3/oauth2.authenticate` (GET url, POST `{authorization_code, provider}`) / `oauth2.signOut` | — | **integrations only** (hubspot/pipedrive/salesforce/slack/zoom), not Google/Microsoft mail login | id token attached |
| media `/v2/session` (POST idToken) / `/v2/session/logout?googleUserId=` | — | Credential | attachment/media session |
| `/~backend/contact/{email}/photo?name=&fallback=&dark=` | GET | profile pictures (account rows) | via `profilePictureCache` + media proxy |
| `/~backend/v3/users.getReferral` | — | Achievements share, signature description | `{link}` |
| `/~backend/v3/personalization.moderateInput` | POST | Personalization Save | form values |
| `/~backend/v3/knowledgeBase.upsert` / `knowledgeBase.delete` | POST | Personalization → Knowledge Base | — |
| `/~backend/v3/users.getActivity`, `teams.*`, `members.requestUpgrade` | — | Team hub / Security (indirect) | — |

User settings keys referenced here: `theme`, `accountColor` (per account), `disableNotifications`, `notifications/calendarEvents/leadTimeInSeconds`, `calendarAccounts/{acct}/calendars/{id}/notifications/enabledDesktop`, `includeSignatureOnReplies`, `skipSuperhumanSignature`, `signatures`, `microsoftSignature`, `quickTips.show`, `enableBacktickAsEscape`, `sendAndDone`, `rsvpAndDone`, `hasHiddenCommentInputDesktop`, `showSenderFullNames`, `disableReadStatus`, `disableDraftIndicators`, `disableActivityFeed`, `billing/canInviteToTeam`, `billing.permissions`, `statistics` (`lastInboxZeroWeek`, `inboxZeroStreakWeekCurrent`, `inboxZeroDaysAllTime`, `archivedAllTime`, `sendsAllTime`), `doShowOnboardingChecklist`, `gettingStartedChecklist/openedAt|hiddenAt|completedItems`, `ai/personalization/*`, `ai/enabled`.

Device settings: `deviceSettings.disableNotifications`. View-state tree keys: `settingsVisible`, `settingsScrollPosition`, `showSettingsScrollShadow`, `rightPane.settingsMenu`, `dialog`, `showSplitInboxSettings`, `accountSetup.show`, `tutorialState`, `teamStatus`, `showTeamSecurity`.

---

## 6. Strings (exact UI copy)

**Settings menu**: "Settings" · headers "Superhuman AI", "General", "Superhuman Mail for Sales", "Learn Superhuman Mail", "My Account", "My Team", "Calendar", "Triage", "Writing", "Workflow", "Advanced" · rows as listed in §4.2 · tags "New", "Beta" · "Sign Out".

**Settings tooltips** (placement right): Autocomplete — "Get suggestions as you type — from routine greetings to common words and frequent phrases." + "• 2–3x more suggestions than Gmail or Outlook" / "• Can reduce keystrokes by more than 50%"; Quick Tips — "Show the Quick Tips bar and learn common shortcuts to work twice as fast."; Read Statuses — Microsoft: "See when your messages are opened."; team: "See when messages from you and your team are opened and who opened them."; else "See when your messages are opened and who opened them."; Team Reply Indicators — "See when you and your teammates are writing a reply or have one scheduled."; Recent Opens — "Show a feed in your sidebar that shows who recently opened your messages." / disabled: "Turn {Team }Read Statuses on to access this feature."; Talk to Sales — "Find the right plan for your team. Unlock advanced security, custom pricing, VIP support, and more."; HubSpot/Pipedrive/Salesforce — "See and update a contact's {X} details in the sidebar."; Convert Hyphen — "Typing a hyphen followed by a space at the start of a line starts a bulleted list."; Backtick as Escape — "Use ` instead of esc" / "• Best used on keyboards with a Touch Bar" / "• You can still type ` by hitting option shift `"; Send + Mark Done — "Lets you Send + Mark Done simultaneously."; RSVP + Mark Done — "Lets you RSVP to event invites + Mark Done simultaneously."; Hide Comment Bar — "Hide the Comment Bar on conversations that are not shared. To comment, you can always hit m or hover near the bottom of the window."; Show Sender Full Names — "See senders' full names when reading messages."; Increase Unread Contrast — "Increase the contrast of unread conversations and display unread counts."; gear — "Settings"; invite — "Refer others to earn free months of Superhuman Mail," / "or invite teammates to collaborate together."

**Accounts dialog**: "Accounts", "Sign out", "Reorder Account" (a11y), "Sign in with your email provider", " to add an account."

**Add account**: "Add an email account"; description (§2.4); "Sign in with Google"; "Sign in with Microsoft"; "Connecting your account…"; "This account is already connected."; `cz` = "Sorry, something went wrong! Please try again later."; `cN` = "Please select all permissions when signing in with Google." / "Superhuman requires these to manage your email."; `cL` = "We couldn't find a Superhuman Mail account for this email. Click here to sign up."; needs-consent = "Sorry, something went wrong! Please try again or contact us at hello@superhuman.com."; mailbox = "Sorry! Superhuman Mail cannot access your Outlook account as it is not hosted by Microsoft. To learn more, please contact hello@superhuman.com."; team capacity = "Your team has reached its seat limit. Please contact your team administrator or {supportEmail} for assistance."; blocked = "Sorry, your account has been deactivated! Please contact us at hello@superhuman.com."; app access = "The Superhuman Mail Desktop and Mobile apps are available on the Business plan. Upgrade here."; SAML = "The email you signed in with ({expected}) did not match the email from {provider} ({actual})."; AI disabled = "Superhuman AI is turned off for {email|this account}. Enable Superhuman AI, then try connecting again."; different seat = "{email|The account you signed in with} is already connected to another Superhuman account. It cannot also be connected here."; locked out = "Your Superhuman Mail subscription has expired. Please click here to update your billing information, or contact hello@superhuman.com."; payment = "{message} Please click here to {update your billing information|use a different method}."; trial = "Your trial has ended. Please add payment details to continue."; already connected = "{email} cannot sign in with {Google|Microsoft} as it is already signed in with {Microsoft|Google}".

**UUM constants**: TEAM_INVITE_NO_LONGER_VALID "Your team invite is no longer valid. Ask your team admin to send a new invite."; DOMAIN_RESTRICTED "This email domain is not allowed on this team. Contact your IT admin."; INVALID_PARENT_MESSAGE "We couldn't verify your existing Superhuman account. Please try again."; ADD_ACCOUNT_RETRY_FROM_PRIMARY "Please ask your AI assistant to add a new account again."; ACCOUNT_LINK_DIFFERENT_SEAT "This email is signed into a different Superhuman account. Open the Superhuman Mail app or extension, sign in there first, then try adding it again."; ACCOUNT_LINK_REQUEST_INVALID "This request has timed out. Please ask your AI assistant to generate a new link."; ASK_AI_DISABLED "Superhuman AI is turned off for this account."; GOOGLE_MAILBOX_WRONG_PROVIDER "This Google Account does not have a Gmail mailbox, and it looks like your email account is hosted by Microsoft. Please sign in with Microsoft instead."; GOOGLE_MAILBOX_MISSING "This Google Account does not appear to have a Gmail mailbox."; LOGIN_ATTEMPT_EXPIRED "Sorry, this login attempt has expired. Please try again."

**Login / install**: MCP layout "Trusted by teams at"; "The most productive email app ever made."; "Sign in with Google"; "Sign in with Microsoft"; "Continue with Google|Microsoft"; "Sign in as {email}"; "Try again"; "Add payment details"; "Use another account →"; "Back"; "Back to signed-in account"; "Thanks for allowing Superhuman!"; "Sign in to finish connecting"; "Sign in to connect your AI assistant"; "Connect another account to Superhuman Mail"; "Connect to Superhuman Mail"; "The most powerful email and calendar assistant" / "for Gmail, Outlook, and Google Calendar."; "Your AI assistant will have access to this account and {ownerEmail|your other Superhuman account}."; "Done! Account successfully connected."; "Get Started Now"; "Install Chrome Extension"; "Reinstall Chrome Extension"; "Superhuman Mail uses a Chrome Extension to increase performance and work offline."; "Want native? Download here"; "Superhuman Mail is designed for email on desktop, iPhone, iPad, and Android."; "Superhuman Mail is designed for Chrome." "Please download Chrome here."; "Superhuman Mail requires Chrome {min} or newer — this is Chrome {v}." "Please update from the menu: click ☰ > Help > About Google Chrome."; "Please download and install the latest version of Superhuman Mail." "Download the latest version here"; "Superhuman Mail does not support your version of Chrome Canary. Please download a stable release of Chrome to continue."; "Superhuman Mail was uninstalled successfully."; NativeForward: "Signing in…", "Opening link…", "Loading version…", "Loading branch…", "Open Superhuman Mail for Mac|Windows", "Download Superhuman Mail for Mac|Windows", "Or open in Superhuman Mail for Chrome".

**Sign out confirm**: "One last thing…", "1 email is still sending. Ignore and sign out anyway?", "{n} emails are still sending. Ignore and sign out anyway?", "Superhuman Mail is still uploading {n} change(s). Ignore and sign out anyway?", "Sign Out", "Cancel".

**Theme**: "Theme", "Appearance", "Match System", "Light", "Dark", "Style", "Superhuman", "Classic"; legacy "Snow", "Carbon", "Match macOS|Windows|operating system", "The Carbon theme can help reduce eyestrain and is best used in low light conditions."

**Notifications**: "Notifications", "Email notifications", "If Important • Other is on, notify for Important only", "Calendar notifications", "Enable a calendar to receive notifications", "Notify me:", "1 min before events", "2 mins before events", "5 mins before events".

**Signatures**: "Signatures" / "Signature"; Microsoft editor: "Your signature will be automatically included in all messages.", placeholder "Paste your signature here", "Cancel", "Save"; "Signature for:"; "To edit this signature, please visit Gmail settings and then reload Superhuman."; "To add a signature, please visit Gmail settings and then reload."; "Include signature on replies and forwards"; 'Include "Sent via Superhuman"'; "Get a free month of Superhuman Mail for everyone who joins through your signature!"; alert "Are you sure?" / "I'm Sure" / "Go Back".

**Personalization**: "Personalization"; "Personalize how Superhuman AI writes and schedules for you." (compact) or "Superhuman AI automatically adapts to your unique voice and tone." / "For even better results, here you can personalize how it writes and schedules."; nav "Job Title & Company", "Writing", "Scheduling", "Events", "About Me", "Home", "Knowledge Base"; labels "Job title", "Company", "Company description", "Writing", "Scheduling", "Events", "About Me", "Home", "Knowledge Base"; placeholders "Founder", "Superhuman, Inc.", "The most productive email app ever made", Writing: `I write directly and concisely without excessive pleasantries.  When replying, I usually sign off with just my name. I avoid contrasted negation (e.g. "it's not X, it's Y").  Don't use em (—) dashes. Use commas, parentheses, or short sentences instead. …`, Scheduling: `I avoid scheduling meetings in the morning.  I like to cluster events together to maximize focus time.  I keep Wednesday completely free unless absolutely necessary. When I share times I say: "Please let me know if any of these times work, or find another time here:" …`, Events: `I default to 30-minute meetings unless we have agreed on more time or the topic clearly needs it.  For meetings with one other person, I usually format the title like this: "Nicole <> {other person's first name}". …`; "Cancel", "Save", "You are offline"; Home dialog: "Personalize Home", "Describe emails, topics, or senders you'd like to see {more|less} often.", "Add a preference", "Describe what you'd like to see", "Exceeds 500 character limit", toast "Personalization updated." action "Personalization Settings".

**Achievements**: "Share your achievements!", "Share on X", "Share on LinkedIn", "It's Inbox Zero Day!", "We're celebrating all day with giveaways and surprises.", "Share your achievement to enter.", "Earn 2 free months of Superhuman Mail", "for you and every referral who joins by October 16!", card headers "Inbox Zero", "Marked Done", "Done All-Time", "Done Last Week", "Sent Messages", "Sent All-Time", "Sent Last Week", "Longest Streak", units "Day", "Conversation", "Message", "Week".

**Mobile download**: "Get Superhuman Mail for iPhone, iPad, or Android", "Download the most productive email app ever made:", "Focus on what matters with Split Inbox", "Find what you need instantly with Ask AI", "Respond in seconds with Write with Voice", "Copy link", "Close", '"https://superhuman.com/mobile" copied to clipboard.'

**Checklist**: "Getting Started Checklist" (menu), "Finish your account setup", "You finished your account setup!", "Get the most out of Superhuman Mail", "{n} of 5 complete", "Set up your first inbox", "Add more email accounts", "Download our mobile app", "Connect to ChatGPT, Claude, & more", "Learn more ways to work faster", "More", "Hide suggestions", "Close".

**Security**: "Security"; sidebar nudge "New Security Features available!"; rows: "Single Sign-On" — "Log in with Google, Microsoft, Okta, and other SSO providers." → "Included"; "Advanced Access & Provisioning" — "SAML for secure sign-on and authentication and SCIM for automated user provisioning." → "Contact us"; "Mobile Device Management" — "Secure management of Superhuman Mail on employee devices." → "Contact us"; "External Recipient Indicators" — "Additional security with distinctive alerts for communications with external recipients." → "Contact us"; "Bring Your Own Key (BYOK)" — "Provide your own key to encrypt email data." → "Enabled" | "Disabled today|on {date}" + "Contact us"; "Trust & Safety" — "Access Superhuman's latest SOC2 reports, data protection policies, and compliance whitepapers." → "View Reports" (`https://trust.superhuman.com/`); "Privacy & Security Policies" — "View our policies and security documents." → "Privacy Policy", "Data Protection Addendum". "Contact us" composes to `sdr-team@superhuman.com` subject "Security features" body "Hello Superhuman Mail Support,</br></br>I'm interested in the Security features included in Superhuman Mail for Enterprise. Please contact me to set these up."

**Account setup**: headers/subcopy in §4.19 plus: "Splits automatically sort incoming messages, so you can stay organized and focus on what matters most."; "AI powers every part of Superhuman Mail — helping you read, reply, schedule, search, and stay organized faster than ever."; "Just jot down some phrases, and Write with AI will turn them into an email. Best of all, the email sounds like you."; "Take Mark Done to the next level by using Auto Archive to clear hundreds of messages from your inbox every day."; "Save time and collaborate more seamlessly."; "Scan this code with your mobile camera to access the fastest email app anywhere you go."; buttons "Next", "Continue", "Continue with this setup", "Start tutorial", "Do this later"; AI features: "Auto Reminders" — "We'll automatically remind you of emails that need a follow-up."; "Auto Drafts" (Business Plan) — "When we remind you to follow up, we'll automatically write an email reply for you. Simply edit, then send."; "Auto Labels" — "We'll classify emails into categories like marketing, cold pitches, and social updates — so you can focus on what matters most."; "Ask AI" (Business Plan) — "Get rapid answers without remembering senders or guessing keywords. Stop searching, start asking!"; "...and so much more!"; tag "Business Plan"; links "Privacy Policy," "Data Processing Addendum."

**Tutorial**: exit confirm "Are you sure?" / "You'll learn how to get through your inbox twice as fast if you finish the tutorial." / "Keep learning" / "I'm sure"; splash "Start saving" / "hours every week", "Learn how to take back your inbox, collaborate instantly with full context, and get time back for what matters.", "Take back your inbox", "Collaborate faster than ever before", "Work effortlessly with AI", "Get started", "Optimize my inbox"; bar steps — Step5 "Welcome to your practice inbox! 👋" / "You'll learn the basics of Superhuman Mail in three minutes."; Step5.5 "Superhuman Mail helps you and your team move faster than ever ⚡" / "Put your hands on the keyboard and get ready to go."; Step7 "You're more productive when your inbox is free of clutter ✅" / "Use Mark Done to create space. Hit E to mark messages Done."; Step8 "Nice! Those messages are marked Done ✅" / "Hit enter to open the next message."; Step9 "This message has no actions ✅" / "Hit E to Mark Done again."; Step10 "Great! Those messages are no longer in your inbox ✅" / "We'll show you how to find them later."; Step11 "Not all messages need your immediate attention ⏰" / "Use Remind Me to prioritize what you need to do right now."; Step12 "This isn't for today. Set a reminder to focus on what matters! ⏰" / "When a message is for another day, hit H to set a reminder to follow up."; Step13 "Excellent! That message is gone and your reminder is set! ⏰" / "When the message comes back, it will be at the top of your inbox."; Step13.01 "Haven't heard back? Never forget to follow up ⏰" / "If your email needs a response, Superhuman Mail automatically reminds you to follow up."; Step13.02 "Follow up on time, every time ⏰" / "Auto Reminders return on any messages you send that need follow-ups."; Step13.03 "Save even more time with Auto Drafts ✍️" / "When the reminder comes back, Superhuman Mail will draft a follow up for you."; Step13.04 "All you have to do is send! 🚀" / "Just hit ⌘ enter"; Step13.1 "Looks like your team is discussing a big contract 👀" / "Use comments to have internal discussions to quickly unblock your team."; Step13.2 "Work together directly in your inbox – no more screenshots or forwards 🤝" / "Your team needs your input. Hit M to start a comment!"; Step13.3 "Tag anyone to collaborate – even if they don't use Superhuman Mail 🤝" / "Hit ⌘ enter to include Amelia in the conversation."; Step13.4 "Well done! You'll see new comments and email replies as they come in 🔍" / "Comments and shared conversations are private and only visible to those you share with."; Step13.5 "They've got it from here. Let's head back to the inbox! 🎉" / "Hit esc to go back."; Step18.5 "You're so close to achieving Inbox Zero! 🏁" / "Before we do that, let's find those Done emails. Try hitting ⌘ K"; Step21 "Here they are! Out of your inbox, and saved to your Done folder 🔍" / "Hit esc to go back to the inbox."; Step21.1 "You'll move even faster over time 🚀" / "Use Superhuman Command to access any feature, or hover and click to learn new shortcuts."; Step21.2 "With only a few keystrokes, you brought focus to your inbox 🚀" / "What could you accomplish with an extra hour each day?"; Step22 "There's just one more email standing between you and Inbox Zero 🚀" / "Hit enter to open it."; Step23 "Let's reply to this message!" / "Hit enter to reply all."; Step24 "We've already written this one for you ✍️" / "To send, just hit ⌘ enter"; end "Congratulations!", "You hit Inbox Zero.", "Spend less time in your inbox, and more time on what matters most.", "Hit enter to experience Inbox Zero!", "Hit enter to set up|return to your inbox!", "Hit enter to continue".

---

## 7. Implementation notes for the clone

1. **Settings is a sidebar overlay, not a page.** Render `FooterSettingsMenu` absolutely inside the left sidebar (`top:0; bottom:72px`) above the thread-list sidebar content; toggle visibility with the `.hidden` class (opacity/visibility) and only mount the scroll body while visible. Keep the right-pane stash/restore semantics so closing settings returns the user to whatever right pane was open.
2. **One dialog layer, one enum.** Implement a `DialogKind` enum mirroring `cR.Qal` and a single `DialogOverlay` switch; every settings row just dispatches `showDialog(kind, {source})`. Overlay click and `esc` close; `mod+enter` triggers the primary action. Dialog width 550 px, scroll via SimpleBar-equivalent; special sizes: Personalization 758×568, Mobile download 728×480, Achievements 460 wide.
3. **Row primitives**: `SettingsButton({title, label?, onClick})` and `SettingsToggle({title, tooltip, checked, disabled, onClick})`. Toggle rows are entirely clickable; tooltip anchored middle-right with `offset "0 6"` pinned to window.
4. **Multi-account** = `LoginStore` over `localStorage.logins` + `defaultAccount`; one active `Account` at a time (full re-bootstrap on switch — the original tears down amplitude and re-creates `Account`). Keyboard: `ctrl+1..9` on mac / `alt+1..9` elsewhere; `ctrl+0` / `alt+shift+0` for "new account". Display the hints with the platform key word (`control`/`alt`).
5. **Account colors**: store the *name* (e.g. `"honey"`) and resolve to hex per theme (table §3.3). The initial-avatar background uses the saturated set in Light/Dark.
6. **Auth**: implement `AuthProvider` base (state param in localStorage, `authViaBrowser` for Electron, popup for web), `GoogleAuth`/`MicrosoftAuth` subclasses, and a `Credential` with CSRF-protected `sessions.*` calls plus 3× retry on CSRF failure and 5-minute-early refresh in a worker. For a personal clone you may call Google/Microsoft token endpoints directly instead of `accounts.superhuman.com`; keep the same exception taxonomy so the LogIn and AddAccount UIs can map errors identically.
7. **Electron deep link**: register a custom scheme, forward `open-url`/argv to the renderer, match the tab by `loginUuid` (IPC `SET_LOGIN_UUID`) or provider (IPC `SET_PENDING_AUTH_PROVIDER`), and resolve the pending promise by uuid. Keep the 30 s UI timeout so an abandoned browser flow does not leave a spinner.
8. **Theme**: persist `theme` per account; compute `body.Theme-*` + `data-origin-mode`; implement the `xQ` table exactly so Appearance and Style radios are independent.
9. **Checklist**: a pure-function module (visible-duration 7 days, completed items persisted, `firstInbox` always checked) renders cleanly; keep aria roles (`progressbar`, `menu`, `menuitem`).
10. **Fonts/sizing**: all settings text is 12/16 (menu) or 12/20 (dialog body) with the 1 dppx +1 px bump; headers 16/20; login prompt 32/40 serif. Reuse the design-token spec for `--origin-*` variables.
11. **Dialogs are light in Carbon** (legacy) — only the new Light/Dark theme recolors them through tokens; the clone can adopt the token path only.

---

## 8. Open questions

1. `mod+,` to open settings is **not** present in this build (re-confirmed: `index/key_combos.txt` has no `mod+,`; `page.js` binds only `mod+shift+,`/`mod+shift+.` as compose discard shortcuts). Only the gear, the "Settings" command and `esc`-to-close exist. Decide whether to add it. **Resolved (negative).**
2. Command titles for the theme/account commands — **resolved**, see the command-palette table in §4.2 and §4.12.
3. Microsoft signature editor — **resolved**, see §2.7b.
4. `AchievementStatisticsCards` per-card CSS — **resolved**, see §3.8 (`StatisticCard` base + nth-child colours). Ribbon artwork remains an image asset (not extractable as CSS values).
5. `oauth2redirect.html` is still not in the corpus (`_extracted/web/` contains only `index.html`, `demo_index.html`, `loader.js`, `serviceworker.js` and the bundles; `app/` has no copy). Its `postMessage({response})` / `BroadcastChannel` contract remains inferred from the receiver. **Open.**
6. External URLs — **resolved**: Guides `cR.Q40` = `https://academy.superhuman.com/page/full-catalog#filter-by-product_mail,filter-by-type_course`; Webinar `cR.uiV` = `…#filter-by-product_mail,filter-by-type_live-training,filter-by-type_on-demand-session`; checklist "Learn" `cR.Nj$` = `…#filter-by-product_mail`; Connectors `cR.Ofq` = `https://go.superhuman.com/connectors`.
7. `McpAuthLayout` CSS — **resolved**, see §2.13b. The exact quote/avatar/logo assets and which social-proof variant (`--carousel` vs stacked) is chosen per flow are still not traced.
8. `SecurityScreen` "new badge" — **resolved**, see the note under §2.12 (badge expired 2025-01-08).
9. **New:** `.TutorialSplashScreen-counter` exists in CSS but is not rendered by this build's JS — dead style or a flag-gated step counter; left unspecified.
10. **New:** the social-proof data (`McpAuthLayout-quote-*` content) and `Install-prompt` Chrome-version thresholds (`{min}`) were not extracted.

---

## Review log

Reviewer pass against `_extracted/pretty/web_38dcdc18d91b0a52a609.page.js`, `web_style.page.css`, `index/css_classes.txt`, `index/ui_strings.txt`, `index/key_combos.txt` (2026-11-23).

**Claims checked (38):** `.Footer-settings-menu` geometry/colours (incl. `.Footer`/Inbox-Zero overrides) ✓; `.Footer-settings-title` padding 36px 2rem 16px 2rem ✓; `.Footer-sectionHeader-label` bold 12/16, margins 20/8 ✓; `.Footer-clickable` 6px (legacy 5px) ✓; `.Footer-settings-badge` 6×6, gradient, outline ✓; toggle `30×16`, knob `12×12` at 2/2, `translateX(14px)`, `#57adda`, grayscale filter ✓; `.Dialog` 550px / `20px 32px` / `calc(100% - 72px)` / Carbon `#f5f5f5` / radius 4px→`--origin-radius-large` ✓; `.Dialog-close` `24px 32px` ✓; `.Dialog-action-container` 28/44/7 ✓; `.AccountSettings-row` 32px, padding 4 9 4 13, margin 0 -9 12 -13 ✓; all 12 account colours (legacy `ACCOUNT_COLORS` + `ACCOUNT_COLORS_ORIGIN`) ✓; `.ThemePicker-Label` padding/border/radius (odd 8px/12px fallbacks are real) ✓; ThemePicker icon gradients ✓; `.Personalization-settings` 758×568, padding ✓; `.Dialog-MobileDownload` 728×480, preview 308px, phones 284px ✓; `.AchievementsModal` 460px ✓ / radius legacy ✗; `.LogIn-inner` 360/570 ✓; `.LogIn-back` 40×40, shadow, top 24 left 2rem ✓; `.LogIn-prompt` 32/40 ✓; `.AccountSetup-content-container` min 416 / max 514 / `calc(50vw - 84px)` ✓; `.TutorialOverlayBar-main` 170px, legacy no-border ✓; `.GettingStartedChecklist` padding + card bg ✓; `.SecurityScreen` padding/margins ✓ (shorthand loosened); Google client id, Microsoft web/Electron client ids ✓; Google popup 500×890, Microsoft 500×750 ✓; default Google scopes list ✓; `new_setting_notification` = `2023-06-13-salespackUI` ✓; lead-time strings ✓; share popup 830×700 ✓; Inbox Zero Day window 2026-09-28→10-16 ✓; sign-out confirm strings ✓; signature alert "I'm Sure" ✓; `ctralt+N` / ChromeOS `ctrl+N` / `ctrl+0` / `alt+shift+0` ✓; `mod+,` absent, `mod+shift+,`/`.` are discard ✓; theme transition table `xQ` ✓; account-setup step headers ✓; add-account description + `addAccountModal` key ✓; checklist `progressbar` aria + "{n} of {total} complete" ✓.

**Corrections made (5):** (1) `.AchievementsModal` 16px radius is the legacy Snow/Carbon value, not Light. (2) §4.12 body-class rendering rewritten from the real `updateTheme` logic (`.Theme-light.Theme-snow` / `.Theme-dark.Theme-carbon`, `ORIGIN_SNOW` → `.Theme-legacy-origin`, `computedTheme`). (3) `.Footer-settings-menu` gained the missing `flex:1`. (4) toggle `.slider` gained its transparent 5px outline ring and the Carbon keyboard-focus shadow. (5) `.SecurityScreen` padding rewritten as the individual longhands actually set (plus `position:relative`).

**Gaps filled:** 190 subsystem classes from `css_classes.txt` were absent; added with styles/roles: Footer (`Footer-content`, `-transition-*`, `-actions-divider-container`, `-SuperhumanAi-container`, `-row-subsection`, `SettingsHighlightBox-tag`, `FooterSyncStatus*`, `FooterTeamButton*` ×10); generic Dialog shell (`Dialog-container/-with-preview/-with-sticky-footer/-scrollable/-content-wrapper/-body/-button/-offline/-form/-fields-container/-field*/-text/-subtext/-list/-item/-input/-table*/-radio-*/-link/-section*/-selected-extra-margin/-selected-label-heading/-subheader-emoji/-footer-period/-loading*/-action-shiftLeft/-wrapper`, `DialogCopy*`); signatures (`GoogleSignatureSettings-signature-help-text`, overlay-text containers, `IncludeSuperhumanSignatureCheckbox-label/-checkbox`, `Signature-setting-focus-bar/-highlight`) and the whole `MicrosoftSignatureSettings-*` editor (§2.7b); Personalization facts/textarea/rich-textarea/toggle/icon classes (§3.7); Achievements (`StatisticCard` base, `AchievementStatisticsCards` colours, `AchievementNotification*`); Security (`-title-larger`, `-action-text-byok-disabled`, new-badge logic); Login (`Install-button*`, `LogIn-button-spinner`, `LogIn-link-error`); the full `McpAuthLayout-*` layout (§2.13b, 33 classes); Account setup (`AccountSetupController`, `AccountSetup-video`, `Setup-*` ×13, `SplitOnboarding*` ×17, `WorkflowSplitsPreview*`); Tutorial (`TutorialOverlayBar-do-this-later-button`, `TutorialSplashScreen-counter`, `DiscoveryQuestion-container`, exit-confirm alert). Added the command-palette equivalents table (titles + aliases for 30 commands), resolved external URLs, and the strings "Trusted by teams at", "New Security Features available!", Microsoft editor copy, tutorial exit copy. Not added on purpose (other subsystems): `Dialog-AI-*`, `Dialog-CRM-*`, `Dialog-Enterprise-Upsell-*`, `Dialog-RFT-*`, `Dialog-auto-draft-*`, `Dialog-automatic-reminders-*`, `Dialog-thread-preview-*`, `Dialog-Share-Thread`, `Dialog-MCP-Settings`, and the Split Inbox banner/empty-state classes `WorkflowSplitsBackfillBanner`, `WorkflowSplitsBackfillBanner-label`, `WorkflowSplitsBackfillBanner-dismiss`, `WorkflowSplitsEmptyState`, `WorkflowSplitsEmptyState-icon`, `WorkflowSplitsEmptyState-title`, `WorkflowSplitsEmptyState-body` (Split Inbox spec).

**Remaining open questions:** §8 items 5, 9, 10 (oauth2redirect.html source; CSS-only `TutorialSplashScreen-counter`; MCP social-proof data / Chrome min-version values). Also unverified in this pass: §2.2 dialog-region `mod+enter` selector details, §3.6 Notifications CSS values, §4.18 `7 * CZt` constant.
