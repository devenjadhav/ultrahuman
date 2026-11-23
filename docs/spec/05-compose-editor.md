# 05 — Compose & Editor

Reverse-engineered from Superhuman web build `38dcdc18d91b0a52a609` (2026-11-20). Line references are into `_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` (JS) and `_extracted/pretty/web_style.page.css` (CSS). Anything not confirmed in source is marked **(unconfirmed)**. Design tokens (`--origin-*`) are defined in the design-token spec; this document only names them.

---

## 1. Purpose & scope

This spec covers everything a user touches while writing mail in Ultrahuman:

| Area | Superhuman component(s) | Where in source |
|---|---|---|
| Compose form shell (header, subject, body, footer) | `ComposeForm` (JS 275520–276660), `ComposeFormController` (JS ~280600–283400) | CSS 27446–32200, 30934–31100 |
| Header buttons (expand Cc/Bcc, pop out/in, close, sensitivity, external-recipient shield) | `ComposeFormButtons` (JS 240095–240600) | CSS 29260–29600 |
| Collapsed reply header ("Draft to …") | `ComposeFormCollapsedHeader` (JS 242136–242260) | CSS 30333–30440 |
| Recipient fields + chips + autocomplete | `RecipientList` (JS 274113–274640), `ContactSelectorList`/`ContactSelectorItem` (JS 228088–228480) | CSS 25908–26870, 21902–22800 |
| From/alias selector | `From` (JS 238186–238250) | CSS 25908–26070 |
| Body editor | `editor_Editor` (Squire wrapper, JS 309545–310420), `Shadowbox` (JS 232144), iframe fallback `Sandbox` (JS 232031), `IframeCss` registry (JS 309497–309520) | CSS 25533, 179503–179590; editor stylesheets are JS string modules: `editor_inner.scss` = JS 67610, `email.scss`+`_quoting.scss` = JS 67643, `email_vanilla.scss` = JS 67661 |
| Floating formatting toolbar, link dialog, color picker | `TextFormatter` (JS 308603–309450), color picker `qA` (JS ~293700) | CSS 78437–78560, 101812–102620 |
| Inline assistants (`;` snippets, `:` emoji, contact mentions, autocorrect, calendar availability) | `ComposeAssistant` (JS ~313900–314700) | CSS 105013–105420 |
| Attachments (cards, drag/drop, inline images) | `AttachmentCard`, `compose_form_AttachmentList`, `FileDropZone` (JS 239080–239215, 242380–242430) | CSS 26870–27446, 30439–30520 |
| Snippets (creation form, selector, right pane) | `SnippetSelectorItem` (JS 210480), `SnippetPane`/`snippet_shortcuts` (JS 427080–427280) | CSS 105013–105420, 217327–217760 |
| Signatures | `GoogleSignatureSettings`, `Signature` (JS 383060–383320, 433980) | CSS 181596–181830, 179540 |
| Send Later / Smart Send | `ScheduleCommand` (JS 350980–351200) | — |
| Send pipeline, Undo Send toast, failure alerts | `SendEmailAction` / `SendEmailObserver` (JS 279500–279930) | CSS 187507–188050 (Notification) |
| Write with AI entry points | `AIPrompt` (JS 308420–308560) | CSS 25666–25910, 101185–101440 |
| Pop-out compose window | `ComposePaneView` (JS 353395–353440), `PopOutDraft`/`PopInDraft`/`ClosePoppedOutDraft` | CSS 146307–146400 |

Out of scope (other specs): thread/message pane, command palette chrome (`G2`), Tooltip/Key/KeyCode primitives, Notification stack internals, calendar availability sidebar, settings dialogs other than Signatures.

---

## 2. Component / DOM tree

### 2.1 Mount points

| Mode | Root | Notes |
|---|---|---|
| Inline reply/forward in thread | `.MessagePane-expanded.hasComposeForm` → `.ComposeFormController` → `.ComposeForm.isReply` | `isInNewThreadPane=false`, `isPoppedOutCompose=false` |
| New message (thread pane shows a 1-message "thread") | `.ComposeFormController` → `.ComposeForm` (no modifier) | `isInNewThreadPane = thread.messages.length === 1` |
| Popped-out draft | `.ComposePaneView` → `.ThreadPane-messages.ComposePane-messages` → `.ComposePaneView-compose-form-container[.isMarketing]` → `.ComposeFormController` → `.ComposeForm.isPoppedOutCompose[.isPopoutReply][.standAlone]` | `<html class="hasPoppedOutDraft">` is toggled by the app shell (JS 432014). `standAlone` when there is no focus message. |

### 2.2 ComposeForm (JS 276340–276660)

```
div#compose-form-{draftId}.ComposeForm
    [.isReply]            !isInNewThreadPane && !isPoppedOutCompose
    [.isPopoutReply]      isPoppedOutCompose && !draft.isNewEmail()
    [.isPoppedOutCompose]
    [.ccBccFromShown]     composeState.ccBccFromShown
    [.standAlone]
    [.isSnippet]          draft.isSnippet() && !headerExpanded
├─ .FileDropZone[.FileDropZone-isDragging]                       (overlay, z-index 1)
├─ input.ComposeForm-subject.ComposeForm-snippet-name            (snippet only; tabIndex 1; placeholder "Enter description")
├─ SimpleBar.ComposeForm-header[.isSnippet][.headerExpanded]     (scrollable, max-height 300px)
│  └─ .ComposeForm-Sticky-Header
│     ├─ ComposeFormButtons → .ComposeFormButtons[.headerExpanded].ComposeFormButtons-count-{n}   (float right)
│     │   ├─ span.ComposeFormButtons-sensitivity-container[...]   (Microsoft sensitivity labels only)
│     │   ├─ .ComposeFormButtons-icon > .ComposeFormButtons-focus > .ComposeFormButtons-action.ComposeFormButtons-action-alert   (external-recipient shield)
│     │   └─ for each button: .ComposeFormButtons-icon.ComposeFormButtons-clickable.{expandRecipients|popAction|close}
│     │        > .ComposeFormButtons-focus[tabIndex=14+] > .ComposeFormButtons-action.ComposeFormButtons-action-default-size > <svg>
│     ├─ (headerExpanded)  RecipientList(To, tabIndex 1)
│     │                    [ccBccFromShown] RecipientList(Cc, 2), RecipientList(Bcc, 3), [showFrom] From(4)
│     └─ (collapsed, non-snippet) ComposeFormCollapsedHeader → div.ComposeForm-collapsed-header[tabIndex=1]
│                               .{non-popped-out-draft-header|popped-out-draft-header|message-pane-popout-header|message-pane-popout-header-stand-alone}[.shared-draft-header]
│                               > span.ComposeForm-collapsed-header-text > span.ComposeForm-draft[.addMarginRight][.animate] "Draft" + " to " + ContactNames
│                               > DraftShareStatus.isCollapsed (optional)
├─ _renderSubject()
│   ├─ reply + headerExpanded + ccBccFromShown + !isInNewThreadPane → div.ComposeForm-subject.ComposeForm-subject-in-reply[tabIndex=5] (read-only, click → editReplySubject)
│   └─ isInNewThreadPane (and not collapsed snippet)            → input.ComposeForm-subject[tabIndex=5][placeholder="Subject"]
├─ (headerExpanded) DraftShareStatus → .DraftShareStatus > .DraftShareStatus-label
├─ SimpleBar.ComposeForm-Scroll
│  └─ .ComposeForm-Scrolling-Center                              (click → focus body)
│     ├─ .ComposeForm-footerPushDown                             (min-height 196px / 32px in reply)
│     │  ├─ .ComposeForm-contentEditableWrapper
│     │  │   └─ Editor (tabIndex 6) → div.Shadowbox.ComposeFormEditor[data-editor-location] ⇒ shadowRoot → div.ShadowHTML.Theme-{light|dark}.Theme-{snow|carbon}.Platform-{mac|windows}[.isMarketing][.isPoppedOutCompose]
│     │  │        → div.ShadowBody[.Editor-signatureEditorShadowBody] → .Editor-inner[.Editor-inner-empty][.Editor-hide-placeholder][.Editor-isSnippet][.Editor-aiPromptActive] → div.Squire[contenteditable][placeholder] (+ .Editor-placeholderOverlay)
│     │  │        (iframe.Sandbox → <body> fallback only when `ShadowRoot.prototype.getSelection` is missing; `<style id="superhuman">` email.scss, `#superhuman-editor-inner` editor_inner.scss, `#superhuman-vanilla` email_vanilla.scss are rendered inside)
│     │  └─ .Superhuman-quoting-start.short-width[tabIndex=-1] > span > .Superhuman-quoting-focussable   ("…" quoted-content toggle)
│     │     or .Superhuman-quoting-start.Hidden-quoting-content
│     └─ (non-inline attachments) .AttachmentList > .Attachment … (see §2.6)
└─ .ComposeForm-Sticky-Footer
   ├─ .ComposeForm-risky-subthread-banner[.isMarketing]          (conditional)
   ├─ hr.ComposeForm-line                                        (only isInNewThreadPane || isPoppedOutCompose)
   └─ .ComposeForm-actionPane[.Flag-Shared-Drafts-On][.has-both-dates]   (container: compose-form-action-pane / inline-size)
      ├─ Send:        HoverTrigger.ComposeForm-actionPane-text > .ComposeForm-submit.ComposeForm-submit-clickable[.compact-spacing][.extra-compact-spacing(-level-2..4)]
      │                 > span.ComposeForm-submit-wrapper.ComposeForm-never-wrap[.ComposeForm-submit-wrapper-in]
      │                   > button.ComposeForm-submit-text[tabIndex=7] {"Send"|"Schedule"|"Done"} + span.ComposeForm-doneIcon[.ComposeForm-doneIcon-in] " +" <checkmark 14px>
      │              (undoStatus === UNDOING) .ComposeForm-submit-clickable > span.ComposeForm-submit-text.secondary "Undoing…"
      ├─ Send later:  HoverTrigger > .ComposeForm-submit-clickable.schedule > span.ComposeForm-submit-wrapper
      │                 > button.ComposeForm-submit-text.ComposeForm-submit-text-schedule[.secondary][.isUnscheduledSend][.ComposeForm-no-wrap][tabIndex=8][type=submit]
      ├─ Remind me:   HoverTrigger > .ComposeForm-submit-clickable.reminder > span.ComposeForm-submit-wrapper
      │                 > button.ComposeForm-submit-text.ComposeForm-submit-text-reminder[.ComposeForm-controls-margin][.secondary][.ComposeForm-no-wrap][tabIndex=9]
      │              (snippet) .ComposeForm-remind-me-clickable.reminder > button … "Add To, Cc, Bcc, Subj<span.hideWhenThin>ect</span>…"
      ├─ Share draft: .ComposeForm-share-clickable > HoverTrigger > button.ComposeForm-share-draft-button.ComposeForm-submit-text.secondary[tabIndex=10] + AnimatedSlider
      ├─ .ComposeForm-actionPane-spacer
      └─ ComposeIcons → .ComposeForm-icons[.Flag-Shared-Drafts-On][.compact-spacing][spacing-class]
           ├─ AI:            .ComposeForm-icon.ComposeForm-icon-clickable[.disabled] > .ComposeForm-icon-focus.InvokeAI[.IsPersistent][tabIndex=10] > .ComposeForm-icon-icon.ComposeForm-icon-ai
           ├─ Availability:  .ComposeForm-icon.ComposeForm-icon-clickable > .ComposeForm-icon-focus.ShareAvailability[tabIndex=10] > .ComposeForm-icon-icon   (not for snippets)
           ├─ Snippet:       .ComposeForm-icon.ComposeForm-icon-clickable.Snippet > .ComposeForm-icon-focus.Snippet-focus[tabIndex=11] > .ComposeForm-icon-icon
           ├─ Attach:        .Attach > .Attach-clickable > .Attach-focus > .Attach-icon ; input.Attach-file-input[multiple]  (tabIndex 12)
           │                 + hidden second Attach (accept = image MIME list) used by "Insert Image"
           └─ Discard:       .ComposeForm-icon.ComposeForm-icon-clickable.Discard > .ComposeForm-icon-focus.Discard-focus[tabIndex=13] > .ComposeForm-icon-icon
└─ ComposeAssistant (portal; rendered only while compose has focus, keyed "body" or "subject")
```

### 2.3 RecipientList (JS 274113–274640)

```
FocusRegion.RecipientList[.List-empty][tabIndex]     region id "RECIPIENT-LIST-{draftId}-{to|cc|bcc}"
├─ span.RecipientList-label              "To" | "Cc" | "Bcc"
├─ for each contact (rank i):
│    .Recipient[.isInvalid][.isSelected][.hideSeparator][draggable=true]
│      ├─ ContactName (format "fullname-for-all", exact) [.flourish-animate-colorful]
│      └─ span.tail (click → remove) > span.cross + span.separator "•"
│    — or, if that rank is being edited: SimpleBar.RecipientList-input-scroll[style.width = inputSize+26] > AutosizeInput.RecipientList-input.RecipientList-input-{list}
├─ span.DropCursor
├─ (caret at end) SimpleBar.RecipientList-input-scroll > input (key "input_end")
└─ (focused && suggestions.length) Tethered(top-left → bottom-left of input, offset "2 10", pinned to window)
     └─ .ContactSelectorList > .ContactSelectorScrollBar > .ContactSelectorScrollBar-content
          └─ .ContactSelectorItem[.isSelected]
               ├─ .ContactSelectorItem-avatar[.ContactSelectorItem-disabled] > Avatar(small, 20px, 12px initial)
               ├─ .ContactSelectorItem-name[.ContactSelectorItem-disabled] > span[.ContactSelectorItem-highlighted]*
               ├─ .ContactSelectorItem-email[.ContactSelectorItem-disabled][.HasAlias] > div > span[.ContactSelectorItem-highlighted]* ; .ContactSelectorItem-alias
               └─ (selected && hovered) HoverTrigger.ContactSelectorItem-remove > button > × icon   (tooltip "Remove Suggestion")
```

### 2.4 From (JS 238186–238250)

```
.From (click → focus dropdown)
├─ span.From-label "From"
└─ DropdownSelector (items = active aliases as contacts; snippets add a "use default" pseudo-alias)
     .DropdownSelector > .DropdownSelector-button … list uses .ContactSelectorList-dropdown-selector + .ContactSelectorItem rows
```

### 2.5 TextFormatter (JS 309160–309450)

Rendered inside a positioned tooltip (`hu`) with class `.TextFormatter-tooltip[.TextFormatter-{addingLink|changingColor|invokingAI}]`. Visible when there is a non-collapsed selection, or a sub-formatter is open, or the caret is inside a link.

```
.TextFormatter
├─ .TextFormatter-button.TextFormatter-button-text.TextFormatter-button-bold[.showKey][.isSelected]           B
├─ .TextFormatter-button.TextFormatter-button-text.TextFormatter-button-italic[...]                           I
├─ .TextFormatter-button.TextFormatter-button-text.TextFormatter-button-underline[...]                        U
├─ .TextFormatter-button-strikethrough | (mod held) .TextFormatter-button-shift  [.showKey][.isSelected]      S / "shift X"
├─ .TextFormatter-link[.TextFormatter-button-text][.showKey][.isSelected] > .TextFormatter-icon               link / "K"
├─ .TextFormatter-button[.TextFormatter-button-text][.showKey] > .TextFormatter-color                          tri-circle / "O"   (hidden if disableTextColor)
├─ .TextFormatter-button-ordered-list | .TextFormatter-button-shift > .TextFormatter-icon                      1. / "shift 7"
├─ .TextFormatter-button-unordered-list | .TextFormatter-button-shift > .TextFormatter-icon                    • / "shift 8"
├─ .TextFormatter-button-quote | .TextFormatter-button-shift > .TextFormatter-icon                             " / "shift 9"   (hidden if disableBlockquote)
└─ AI (if account.canActivateAIFeatures && !disableAIPrompt)
     ├─ with selection + flag AI_HIGHLIGHT_SUGGESTIONS:
     │    .TextFormatter-button-ask-ai.TextFormatter-button-label[.disabled] > sparkle 12px + span "Improve Writing"
     │    .TextFormatter-button-ask-ai.TextFormatter-button-label[...] > sparkle + span "Edit" (or "J" while mod held)
     └─ otherwise: .TextFormatter-button-ask-ai[.TextFormatter-button-text][.showKey][.disabled] > .TextFormatter-icon > .TextFormatter-ai-glyph  (or "J")

Sub-formatter contents replace the row:
  addingLink   → FocusRegion > input.TextFormatter-input-link[tabIndex=1][placeholder="Paste or type a link"]
  changingColor→ ColorPicker .TextFormatter.color-picker[.isMultiRow] > (.TextFormatter-button-row >) .TextFormatter-button-outer[.isSelected] > .TextFormatter-button[title=name][style.background]
  invokingAI   → FocusRegion > AIPrompt (see §2.8)

Link hover mode (caret inside <a>, no selection):
  .TextFormatter > components_link(href, text = href stripped of protocol/www/trailing slash)
               + .TextFormatter-show-link-remove-button > .TextFormatter-show-link-remove-icon > discard icon 12px
               | (mod held) .TextFormatter-show-link-remove-keytip "K"
```

### 2.6 Attachments

```
.AttachmentList (flex wrap)                                margin 4px 0 4px 4px inside .ComposeForm
└─ HoverTrigger.Attachment[.isFileNameExpanded][.isFileTypeHidden]
    ├─ (image) .Attachment-image.Attachment-image-border > img + .Attachment-image-overlay + .Attachment-image-overlay.hover + [.Attachment-spinner]
    ├─ .Attachment-container
    │   ├─ .Attachment-name[style -webkit-line-clamp]       name without extension
    │   ├─ .Attachment-bottom-container
    │   │    ├─ .Attachment-fileType[.isSpreadsheet|.isPresentation|.isDocument|.isPdf|.isCalendarInvite|.isDesignDoc][.hide] > .Attachment-fileType-inner  (EXT)
    │   │    └─ .Attachment-progress-bar > .Attachment-progress-bar-inner[style.width=%]   (uploading)   | .Attachment-download > .Attachment-download-icon (read-only)
    │   ├─ span.Attachment-remove   (compose only; click → remove)
    │   └─ .Attachment-overlay
    └─ .Attachment-isInline items are `display:none`
.AttachmentList .downloadLine > .downloadAll[.idle|.inProgress] > .icon + .label   (message view only)
```

### 2.7 Snippet surfaces

```
Inline selector (ComposeAssistant, trigger ";"):
  Tooltip.SnippetSelector-tooltip[.SnippetSelector-hint][.SnippetSelector-extraWide][.Tooltip-subject-line]
   └─ SnippetSelectorDropdown > .SnippetSelectorItem.ComposeAssistant[.isSelected]
        > span.SnippetSelectorItem-name > span      | span.SnippetSelectorItem-preview | span.SnippetSelectorItem-sharedBy ("Me" | name)
   hint row: .SnippetSelectorItem.ComposeAssistant > span.SnippetSelectorItem-hint "To create a Snippet, hit" ⌘ K '→ "Snippets"'

Right pane (when a snippet is open): SimpleBar.SnippetPane.ContactPane-overlay[.isScrolled]
   .SnippetPane-header (name|"-") / .SnippetPane-subheader (subject) / .SnippetPane-text (body, 550 chars, 5-line clamp)
   .SnippetPane-metadata × 3 (> .SnippetPane-metadata-label "Modified"|"Last Sent"|"Author" + .SnippetPane-metadata-value)
   hr / .SnippetShortcuts-shortcuts > .SnippetShortcuts-description-wrapper > span.SnippetShortcuts-description
        .SnippetShortcuts-keycodes > .SnippetShortcuts-keycode-row × 3 (> span.description + span.keyCode > KeyCode.blue > Key.Key-snippets-sidebar-shortcut)
Snippets list tips (empty/aux pane): .MultiSelectShortcuts > .SnippetShortcuts-header "Tips" + same rows + variables (.SnippetShortcuts-variable "{first_name}" …)
```

### 2.8 AIPrompt (JS 308434–308560) — summary only

```
.AIPrompt
└─ .AIPrompt-border-wrapper.AIPrompt-{write|instruct}-mode[.AIPrompt-offline][.isMarketing]
   ├─ form.AIPrompt-form
   │   ├─ .AIPrompt-editor-wrapper > Editor (Squire, isSemanticInput, snippets disabled)   | AIAgentThinkingText (loading)
   │   ├─ button.Up-arrow-icon[tabIndex=1][disabled?] > span.SendArrowCircle > arrow 8px
   │   └─ AIStopButton
   ├─ hr.AIPrompt-prompt-divider + .AIPrompt-status-message        (when a status exists)
   └─ horizontal action menu (TR) .AIPrompt-horizontal-menu > .AIPrompt-horizontal-menu-scrollable/.-fixed > .AIPrompt-horizontal-menu-button, .-divider, .-status-text
        feedback → Feedback.AIPrompt-feedback (thumbs)  ;  button.AIPrompt-sources-link "Sources"
.AIPrompt-example (write_a_draft_example card; max-height 160px, 100px inside .ComposePane-messages)
```

---

## 3. Visual spec

Font stack everywhere below: `SuperMailSans, "Superhuman Adelle", color-emoji-override, sans-serif, "Apple Color Emoji", emoji-flag-fallbacks, "Segoe UI Emoji", "Noto Color Emoji"` with `-webkit-font-smoothing: antialiased`. Every `font-size: Npx` gains `+1px` (and `letter-spacing: .005em` for ≤13px, `0` for ≥14px) under `@media (max-resolution: 1dppx)`. "Light" = `.Theme-light`, "Dark" = `.Theme-dark`; "legacy" values are the `.Theme-snow:not(.Theme-light)` / `.Theme-carbon:not(.Theme-dark)` fallbacks, kept only where the token value is not available. Dark-theme overrides for compose text are scoped to `.Theme-dark .ComposePaneView-compose-form-container:not(.isMarketing)` and `.Theme-dark .MessagePane-expanded:not(.isMarketing)`.

### 3.1 ComposeForm shell (CSS 30934–31100, 31260–31400, 32005–32160)

| Selector | Property | Value |
|---|---|---|
| `.ComposeForm` | display | `flex; flex-direction: column` |
| `.ComposeForm` | max-height | `calc(100vh - 120px)` (`20*4px + 8px + 16px + 16px`); minus `var(--native-tabbar-height)` under `.isElectronNativeWithoutBackdrop`; minus a further 32px under `.isStatusBarVisible` |
| `.ComposeForm.isReply` | min/max-height | `min-height: 162px; max-height: calc(100vh - 116px)` |
| `.ComposeForm.standAlone` | padding/min | `padding-top: 2px; min-height: 178px` |
| `@media (min-height:1440px) .ComposePaneView .ComposeForm` | max-height | `70vh` |
| `.ComposeForm` custom props (light) | | `--smart-send-base: rgba(0,0,0,.35); --simple-flourish-base: rgba(0,0,0,.6); --wwai-base:#333; --wwai-mid: rgb(76.5,76.5,76.5); --wwai-light: rgb(127.5,127.5,127.5); --wwai-lighter:#999` |
| same (dark) | | `--smart-send-base: rgba(255,255,255,.35); --simple-flourish-base: rgba(255,255,255,.6); --wwai-base: rgb(208.8,209,209.2); --wwai-mid: rgb(185.7,186,186.3); --wwai-light: rgb(139.5,140,140.5); --wwai-lighter: rgb(116.4,117,117.6)` |
| `.ComposeForm-header` | box | `max-height:300px; min-height:40px; overflow-y:auto; overflow-x:hidden; margin:-12px -8px -4px -8px; padding:4px 8px; flex:0 0 auto` |
| `.ComposeForm-header.isSnippet` | min-height | `unset`; `.headerExpanded` adds `padding-top:8px` |
| `.ComposeForm-header` (≤480px tall viewport) | flex | `0 1 auto` (popped out: `0 0 auto`); with ≥4/3/2 `.Recipient` at ≥981/≤980/≤880px wide → `min-height:44px` |
| `.ComposeForm-Scroll` | | `position:relative; flex:1 1 auto; margin-top:4px; margin-left:-12px; min-height:0` |
| `.ComposeForm-footerPushDown` | | `cursor:text; min-height:196px; margin-bottom:8px; margin-left:12px`; `.isReply` → `min-height:32px` |
| `.ComposeForm-contentEditableWrapper` | | `margin-top:20px; min-height:48px`; `.isReply`/`.isPopoutReply` → `margin-top:0; min-height:32px`; `.ccBccFromShown` reply → `margin-top:12px`; `.isSnippet` → `margin-top:6px` |
| `.ComposeForm-line` | | `height:1px; border:0; margin:16px 0 -1px; background:#ededed` (dark `#5f6165`; carbon+marketing `rgb(215.7,215.8,215.9)`) |
| `.ComposeForm-actionPane` | | `display:flex; margin-top:20px; margin-bottom:16px; container: compose-form-action-pane / inline-size` |
| `.ComposeForm-actionPane-spacer` | | `flex:1 2 32px; min-width:32px` (≤865px: `24px`; `.has-both-dates` @container ≤450px: `flex:2 1 16px; min-width:18px`) |
| `.ComposeForm-risky-subthread-banner` | | `12px/20px 400; margin:16px -10px; padding:6px 10px 5px; border-radius:4px; background:#f2f4fa; color:rgba(0,0,0,.65); text-wrap:balance` (carbon: `#464b53` / `hsla(0,0%,100%,.65)`) |
| `.ComposeForm-breathContainer` | animation | `ComposeForm-breathe ease-in-out .4s infinite alternate` (opacity .3 → 1) |
| `.ComposeForm .Tooltip .KeyCode-clearance:first-child` | margin | `0` |
| `.ComposeForm-footer-spacing` | flex | `1 1 auto` (CSS 31940) — no JS reference in this build (dead class) |
| `.ComposeForm-bespoke-tip .Tooltip-inner` | padding-bottom | `6px` (CSS 32081); class is set on the Send tooltip only while `shouldPulsateComposeField(draftId, SEND)` (the "Hit ⌘ enter to Send 💌" variant, JS 276276–276320); `.envelopeEmoji {position:relative; top:1px; left:2px; margin-right:3px}` |
| `.Shadowbox.ComposeFormEditor` | | `ComposeFormEditor` is the Shadowbox host class of the compose body editor (constant `dY`, JS 127876); `.AIAgent-container:not(.show) .Shadowbox.ComposeFormEditor {pointer-events:none}` (CSS 41836) |

### 3.2 Pop-out container (CSS 146307–146400, 27680–27700)

| Selector | Property | Light | Dark |
|---|---|---|---|
| `.ComposePaneView` | layout | `display:flex; visibility:hidden; position:absolute; z-index:3; pointer-events:none; width:min-content; height:100%; top:0; left:0; transform: translateX(var(--translateOnStillOverRightPane)); transition: transform 100ms ease`; `.hasPoppedOutDraft .ComposePaneView {visibility:visible}`; `.isAiDisclaimerBannerVisible` → `top:32px` | same |
| `.ComposePaneView-compose-form-container` | box | `bottom:0; width:-webkit-fill-available; pointer-events:auto; margin:0 2rem; padding:14px 2rem 4px; border-radius:4px 4px 0 0` | same |
| | background | `var(--origin-color-background-elevated-default)` (legacy `#fff`) | token (legacy `#363a40`; marketing carbon `rgb(231.9,232,232.1)`) |
| | box-shadow | `0 6px 15px 0 rgba(0,0,0,.1), 0 16px 2rem rgba(0,0,0,.05), 0 0 .5px rgba(0,0,0,.1)` | `0 0 12px 0 rgba(0,0,0,.03), 0 12px 2rem 0 rgba(0,0,0,.1), .15px .5px 0 0 rgba(255,255,255,.1) inset` |
| `.ComposePaneView .FileDropZone` | inset | `left:2rem; right:2rem; top:12px` | |
| `.ComposePane-messages` | | `overflow:visible; clip-path: inset(-50px -50px 0 -50px)` | |
| `html.hasPoppedOutDraft` | font-size | ≤1680px: `13px`; ≤1440px: `11px`; ≤1280px: `10px`; ≤1152px: `10px` (base html is 18/17/15/13.5/12px; CSS 27660–27712, repeated at 28170–28210) | |

### 3.3 Header buttons (CSS 29260–29600)

| Selector | Value |
|---|---|
| `.ComposeFormButtons` | `float:right; position:relative; display:flex; top:-4px; right:-8px` (legacy `top:1px`); `.headerExpanded` → `top:-2px` (legacy `3px`) |
| `.ComposeFormButtons-icon` | `padding:8px` (legacy `4px 8px 7px 8px`; `.close` legacy `padding-left:7px`) |
| `.ComposeFormButtons-clickable` | `cursor:pointer`; hover/focus-visible (and `-focus`) set `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)`; dark+marketing → `var(--origin-neutral-80)` |
| `.ComposeFormButtons-action` | `display:flex; justify-content:center; align-items:center` (legacy: `12×12px; opacity:.3; transition: opacity 150ms ease`; hover/focus `.5`) |
| `.ComposeFormButtons-action [fill*=red]` / `[stroke*=red]` | `#000` light / `#fff` dark (legacy icon recolor hook) |
| `.ComposeFormButtons-action-alert` | `--origin-color-icon-base-default: var(--origin-color-icon-guest)` (dark marketing: `var(--origin-mail-color-blue-60)`); stroke `#5f74aa` light / `#8da2d8` dark; legacy `height:11px; opacity:1; svg translateY(-1px)` |
| `.ComposeFormButtons-focus:focus` | `box-shadow: 0 2px var(--origin-color-border-base-active)` (legacy `#aeb1dd`; legacy also `padding-bottom:5px; margin-bottom:-5px`) |
| `.ComposeFormButtons-sensitivity-container` | `display:flex; align-items:center; margin-top:-4px; margin-right:12px; position:relative; cursor:pointer`; `-icon-only` → `margin-right:0` |
| `.ComposeFormButtons-sensitivity-container-focused:focus-within::before` | `content:""; position:absolute; top:8px; left:-5px; right:-4px; bottom:4px; border-radius:4px; z-index:-1; background: rgba(0,0,0,.05)` (dark `hsla(0,0%,100%,.1)`) |
| `.ComposeFormButtons-sensitivity-selector` | `position:relative; top:1px; color: var(--origin-color-icon-base-default)` (legacy `rgba(0,0,0,.35)` / `hsla(0,0%,100%,.35)`) |
| `.ComposeFormButtons-sensitivity-selector-button.DropdownSelector-button` | `12px/20px 600; position:relative; top:2px` (legacy `1px`); `.ComposeFormButtons-sensitivity-selector-button-icon-only` → `min-width:auto; padding:0 4px` |
| `.ComposeFormButtons-sensitivity-selector-hidden` | `display:none` (CSS 29566) — put on the selected-text span while `showSensitivityLabelsIconOnly`; `.ComposeFormButtons-sensitivity-container-icon-only` is the matching container modifier (both removed on a hidden clone when `_measureFullLabelWidth` measures the full label, JS 240298–240310) |
| `.ComposeFormButtons-count-i + .RecipientList/.From` | `margin-right` 20/40/60px (last rule wins → effectively 60px; the component also sets inline `margin-right` after measuring) |

### 3.4 Collapsed header & share status (CSS 30225–30440)

| Selector | Value |
|---|---|
| `.ComposeForm-collapsed-header` | `14px/24px bold; position:relative; top:1px; cursor:pointer; flex-grow:1; pointer-events:none; color: rgba(0,0,0,.8)` (dark `hsla(0,0%,100%,.8)`) |
| `.ComposeForm-collapsed-header-text`, `.MessageShareStatus` | `pointer-events:auto; display:inline; position:relative; top:-1px` (`0` @1dppx) |
| `:focus .ComposeForm-collapsed-header-text` | `box-shadow: 0 2px var(--origin-color-border-base-active)` (legacy `#aeb1dd`) |
| `.non-popped-out-draft-header`, `.popped-out-draft-header` (not shared) | `margin-top:2px; margin-bottom:8px` |
| `.shared-draft-header` | `cursor:unset; margin-top:2px; margin-bottom:8px` |
| `.message-pane-popout-header` | `margin-top:-2px; margin-bottom:12px`; `-stand-alone` → `margin-top:0; margin-bottom:8px` |
| `.ComposeForm-draft` | `color: var(--origin-color-actions-draft)` (legacy `#6ebd77`); `.addMarginRight` → `margin-right:8px`; `.animate` → `animation: draftAnimation 3s linear infinite` (text-clipped gradient `90deg #a87de8 45%, #5cc3fa 55%, #5cc3fa 65%, #a87de8 100%`, size 300%, position 150%→0) |
| `.DraftShareStatus` | `display:inline; margin-bottom:4px`; `.standAlone` → `margin-top:8px`; `.isCollapsed` → `margin-left:4px` |
| `.DraftShareStatus-label` | `14px/24px 600; position:relative; top:1px; display:inline; color: rgba(0,0,0,.4)` (dark `hsla(0,0%,100%,.4)`); `.isCollapsed` → `top:-1px` (0 @1dppx) |

### 3.5 Recipients & From (CSS 25908–26870)

| Selector | Value |
|---|---|
| `.RecipientList, .From` | `display:flex; flex-wrap:wrap; align-content:flex-start; align-items:baseline; padding-left:50px; 14px/20px bold; position:relative; top:-1px (0 @1dppx); cursor:text; margin-bottom:4px; color: rgba(0,0,0,.8)` (dark `hsla(0,0%,100%,.8)`) |
| `.RecipientList-label, .From-label` | `position:absolute; left:0; cursor:pointer; padding:4px 0 1px 0; border:1px solid transparent; margin-bottom:1px` |
| `.RecipientList-input input` | `padding:4px 0 1px 6px; border:1px solid transparent; margin-bottom:1px; background:transparent; font:inherit; color:inherit; line-height:inherit; resize:none; user-select:none; white-space:nowrap; top:0; margin-right:16px`; placeholder `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)` |
| `.RecipientList.List-empty input[value=""]` | `top:-1px` |
| `.RecipientList-input-scroll` | `overflow:auto; max-width:100%; min-width:26px; height:100%; align-self:normal` |
| `.From .DropdownSelector` | `padding:0 0 4px 6px`; `.From .DropdownSelector-button` → `padding-top:2px; margin-bottom:2px` |
| `.Recipient` | `position:relative; cursor:move; padding:4px 16px 1px 6px; border:1px solid transparent; margin:0 1px 1px 0; max-width:100%; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; background:none; border-radius:2px; transition: background 50ms linear, border 50ms linear` |
| `.Recipient.isSelected, .Recipient:hover` | background `#fafafa` light / `#555b64` dark |
| `.Recipient:hover` | border `1px solid #f3f3f3` light / `#636973` dark |
| `.Recipient.isSelected` | `text-overflow:clip; border:1px solid #aeb1dd` |
| `.Recipient.isInvalid` | `color:#fff; background:#ef8e8e; border:1px solid #e28686; text-overflow:clip`; `.isSelected.isInvalid` border `rgb(125.84,30.16,30.16)` light / `#fff` dark |
| `.Recipient .tail` | `position:absolute; width:30px; padding-left:14px; transform:translateX(-6px); right:-14px; transition: transform 25ms linear; cursor:pointer`; selected/hover → `translateX(-14px)` + gradient `to right, rgba(250,250,250,0) 0, #fafafa 12px` (dark `rgba(85,91,100,0) → #555b64`); invalid → `rgba(239,142,142,0) → #ef8e8e` |
| `.Recipient .cross` | 9×8 "×" SVG (`#B9B9B9`; white when invalid); `transform:scale(0); transition: transform 25ms ease-in-out`; scale(1) on selected/hover/invalid |
| `.Recipient .separator` | `position:relative; left:-7px; opacity:1; transition: opacity 25ms linear; color: rgba(0,0,0,.2)` (dark `hsla(0,0%,100%,.2)`); hidden (`opacity:0`) when selected/hover/invalid or `.hideSeparator` |
| `.DropCursor` | `display:block; position:absolute; width:2px; height:1.5em; background:#6fbeea; opacity:0; transition: opacity 150ms ease-in` |
| `.flourish-animate-colorful .ContactName-*` | `display:inline-block; animation: flourish-colorful 1.5s ease-in-out 4` |

### 3.6 Contact autocomplete list (CSS 21902–22800)

| Selector | Light | Dark |
|---|---|---|
| `.ContactSelectorList` | `position:absolute; z-index:2000; padding:11px 0; border-radius: var(--origin-radius-small) (legacy 2px); margin:7px -1px -1px -1px (legacy 8px 0 0 0); max-height:100%; font-kerning:none; background: var(--origin-color-background-base-default) (legacy #fff); border:1px solid var(--origin-color-border-base-default); box-shadow: var(--origin-elevation-base-low)` (legacy `0 2px 12px 0 rgba(0,0,0,.05), 0 2px 4px 0 rgba(0,0,0,.1)`) | background token (legacy `#27292d`), no border |
| `.ContactSelectorScrollBar` | `max-height: calc(100vh - 38px); width:100%`; `-content` → `width:100%; display:table` | |
| `.ContactSelectorItem` | `display:table-row; position:relative; cursor:pointer; color: var(--origin-color-text-base-default)` | same token |
| `.ContactSelectorItem.isSelected` | `background: var(--origin-color-fill-active-default)` (legacy `hsl(220,45%,97%)`) | token (legacy `#464b53`) |
| `.ContactSelectorItem-avatar` | `display:table-cell; vertical-align:middle; padding-left:18px`; `.Avatar {margin:0}` | |
| `.ContactSelectorItem-name` | `display:table-cell; 13px/28px (14px @1dppx; Windows 14.01px); padding:4px 16px 0; min-width:165px; max-width:450px; nowrap/ellipsis; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.5)`) | token (legacy `hsla(0,0%,100%,.5)`) |
| `.ContactSelectorItem-name .ContactSelectorItem-highlighted` | `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.85)`) | token (legacy `#fff`) |
| `.ContactSelectorItem-email` | `display:table-cell; 13px/28px; padding:4px 16px 0; max-width:450px; ellipsis; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.45)`) | token (legacy `hsla(0,0%,100%,.45)`) |
| `.ContactSelectorItem-email.HasAlias` | `line-height:16px; padding-top:4px; padding-bottom:4px` | |
| `.ContactSelectorItem-alias` | `display:block; font-size:11px; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.6)`/`hsla(0,0%,100%,.6)`) | |
| `.ContactSelectorItem-*.ContactSelectorItem-disabled` | `color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.4)` / `hsla(0,0%,100%,.4)`) | |
| `.ContactSelectorItem.RenderContentVertically` | `display:flex; flex-direction:column; padding:5px 0; min-width:275px`; name `13px/16px`, email `12px/16px` | |
| `.ContactSelectorItem-remove` | `display:table-cell; position:absolute; right:0; min-width:42px; width:42px; background: linear-gradient(to right, transparent 0, var(--origin-color-fill-active-default) 12px)`; `button {height:32px; padding:0 16px}`; `svg {10×10}`; `[fill*=red]` → `var(--origin-color-text-base-subdued)`, `transition: fill 150ms ease` | |
| `.ContactSelectorList-dropdown-selector .ContactSelectorItem-email` | `13px/28px; padding:0 18px; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.7)`/`hsla(0,0%,100%,.7)`) | |
| `.ContactSelectorList-dialog .ContactSelectorItem-name/-email` | `12px/28px; letter-spacing:0; color: var(--origin-color-text-base-default)` (legacy `.7`) | |
| `.Tooltip-inner:has(.ContactSelectorItem)` | `border:1px solid var(--origin-color-border-focus-default); margin:-1px` | |
| `.ContactSelector-tooltip` | `display:table !important; animation:none; padding:7px 0; font-kerning:none; background: var(--origin-color-background-base-default) (legacy #fff / #27292d); color: var(--origin-color-text-base-default) (legacy #18191b)` | |
| `.ComposeAssistant-contact-onboarding-tooltip` | `width:230px`; copy: "You can @mention anyone, including people who don't use Superhuman. They can then comment on this conversation — no account required!" (Tethered `bottom left`→`bottom right`, offset `-14.5px -8px`; JS 210346) | |
| `.ContactSelectorList-tall .ContactSelectorItem-name` | `padding-top:0`; `span {height:36px; display:inline-flex; align-items:center}` (CSS 179304). Only used together with `.ContactSelectorList-dialog` by the calendar notifications "Notify me:" dropdown (JS 379661) — not by compose | |

### 3.7 Subject (CSS 31110–31220)

| Selector | Value |
|---|---|
| `.ComposeForm-subject` | `14px/20px bold (24px line-height & margin-top:-2px @1dppx); width:100%; padding-right:2rem; padding-top:14px; border:0; background:transparent; position:relative; top:2px; resize:none; color: rgba(0,0,0,.8)` (dark `hsla(0,0%,100%,.8)`); placeholder `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)` |
| `.ComposeForm-snippet-name` | `position:absolute; padding-top:16px; margin-top:-44px` |
| `.ComposeForm-subject-in-reply` | `margin-bottom:8px; user-select:none; cursor:pointer; display:inline-block; width:inherit`; `:focus` → `box-shadow: 0 2px var(--origin-color-border-base-active)` (legacy `#aeb1dd`) |
| `.flourish-animate-grayscale` (subject after AI fill, 2s) | `animation: flourish-grayscale 2s linear forwards` (text-clipped gradient of `--wwai-*`) |

### 3.8 Body editor (CSS 25533, 179503–179590, 30783–30934; shadow stylesheets JS 67610 / 67643 / 67661)

| Selector | Value |
|---|---|
| `.Shadowbox` (default host) | `div.Shadowbox` wrapper + `attachShadow({mode:"open"})`; inner `div.ShadowHTML.Theme-* .Platform-*` > `div.ShadowBody`; selection changes are forwarded from `document` (`selectionchange`). Used whenever `"getSelection" in ShadowRoot.prototype` (Chromium/Electron) |
| `.Sandbox` (iframe fallback) | `display:block; border:0; width:100%`; height set by JS to `ceil(docHeight / UNIT) * UNIT` (UNIT = 4px) via `_adjustSandboxHeight`; iframe `<html>` gets the same `Theme-*` classes and `data-origin-theme/mode`; `#superhuman-vanilla` sheet is disabled while `isMarketing` |
| `.Editor-inner` | `position:relative; opacity:1; transition: opacity 100ms`; `.Editor-aiPromptActive {opacity:.5}`; `.Editor-inner .Squire {margin:0; padding:0; box-sizing:border-box; outline:none; text-decoration:none}`; `.Squire * {-webkit-user-drag:none}`; `.Squire hr+br:last-child {display:none}`; `.Squire [data-ai-marker] {opacity:.6 !important}`; `.Editor-isSignatureEditor .Squire {padding-top:1px}` (editor_inner.scss) |
| `.Editor-inner-empty .Squire[placeholder]::before` | `content: attr(placeholder); opacity:.45; position:absolute; white-space:pre-wrap; word-break:break-word; pointer-events:none`; `.Editor-hide-placeholder … ::before {opacity:0}` |
| `.Editor-placeholderOverlay` | `position:absolute; top:0; left:0; right:0; opacity:.45; white-space:pre-wrap; word-break:break-word; pointer-events:none; color: rgba(0,0,0,.9) (carbon hsla(0,0%,100%,.9)); font/line-height/letter-spacing inherit`; `.Editor-isSnippet` → `padding-top:2px`; `.Editor-isSignatureEditor` → `padding-top:1px` |
| `.Squire[placeholder]::before` | `color: var(--origin-color-text-base-default)` (legacy `#000` with `opacity:.55 !important`); `font-size:12px; line-height:20px; font-weight:400` |
| `.Squire:not(:has(>div))` | `height:20px` |
| Body text inside editor | `email.scss`: `body, .ShadowBody {font-size:14px; line-height:1.7142857143 (=24px); -webkit-font-smoothing:antialiased; overflow-y:hidden !important}`; `email_vanilla.scss`: `.styleUnquotedContent .sh-unquoted-content *:not(.sh-preserve-font-size,.fake-selection,.fake-original-selection)`, `.sh-quoted-content *`, `.sh-signature *`, `.Signature-settings *` → `font-size:14px !important` (15px @1dppx) and `*:not(.sh-preserve-line-height)` → `line-height:24px !important`; font `"SuperMailSans Email", "Superhuman Adelle Email", color-emoji-override, sans-serif, … !important` with `font-feature-settings: initial !important`. Headings: `h1 19px (top:2px)`, `h2 17px (top:3px)`, `h3 15px`, `h6 13px`, `h5/h6 italic`; inside `[data-ai-marker]` headings revert to `2em/1.5em/…`. (The 12px/20px values in the main stylesheet at CSS 179576–179590 only apply to light-DOM `.Signature-settings`/`.sh-unquoted-content`, not inside the editor.) |
| Links / lists / quotes (email.scss) | `a:not(.sh-preserve-color) {color:#54acdc}` (also `[data-mention]`; `:link,:visited` underline); `a:focus, .sh-date:focus {border-radius:3px; outline: var(--origin-color-border-base-active) solid 2px !important; outline-offset:2px; text-decoration:none}` (legacy `#aeb1dd`, offset -1px); `ol, ul {margin:16px 0}`, nested `margin:0`; `li::marker {font-variant-numeric:normal}`; `blockquote {margin:0; padding:0 0 0 1.25rem; border-left:0; background-image: linear-gradient(left, #ededed 75%, #ededed 75%); background-size:1px 1px; background-position:left; background-repeat:repeat-y; color: rgba(0,0,0,.6)}` (dark `hsla(0,0%,100%,.6)`; marketing carbon `rgb(215.7,215.8,215.9)`), `blockquote a {opacity:.8}`, `blockquote.gmail_quote` same with `!important`, `.gmail_quote {color: rgba(0,0,0,.6)}`; `hr {border:0; height:0; border-top:1px solid #ededed; border-bottom:1px solid transparent; margin:10px 0}`; `.Superhuman-inline-image {max-width:100%}`; `img.sh-im-maintain-aspect-ratio {height:auto !important}`; `.sh-date {white-space:nowrap; cursor:pointer when [data-date-isostring]; ::after 3px underline shadow inset 0 .5px #aaa}`; `.empty-draft {color: rgba(0,0,0,.4) (carbon hsla(0,0%,100%,.4)); user-select:none}`; `.Squire .fake-selection, .fake-original-selection {padding:3px 0 4px; background: var(--origin-color-select-fill-default) (legacy #b4d5fe / carbon rgba(106,134,173,.996))}` |
| Text colors (email_vanilla.scss, carbon) | `.sh-color-black` → `hsla(0,0%,100%,.9)`; `.sh-color-red rgb(255,122,122)`, `-green rgb(92,186,135)`, `-blue rgb(74,143,225)`, `-purple rgb(213,174,239)`, `-yellow rgb(230,230,0)`, `-orange rgb(233,150,56)`, `-pink rgb(201,118,209)`, `-grey rgb(176,176,176)`, `-transparent-bg {background-color:transparent}`; `.sh-original-color {color: var(--sh-original-color)}` (the carbonize round-trip) |
| `.Superhuman-quoting-start` | `display:block; height:16px; margin:0 0 8px; background:transparent; position:relative; 14px/16px; color: rgba(0,0,0,.75)` (dark `hsla(0,0%,100%,.85)`), all `!important`; `.short-width` → `width:16px`; `.Hidden-quoting-content` → `height:0; margin:0` |
| `.Superhuman-quoting-start span` | `display:block; position:absolute; left:-4px; padding-left:4px; width:24px; height:24px; cursor:pointer; user-select:none; opacity:.4; transition: padding-left 100ms`; `::before {content:"…"; font-family:sans-serif}`; hover/focus → `width:28px; padding-left:8px` |
| `.Superhuman-quoting-start.isOpen span::before` | `background: rgba(0,0,0,.05); padding:0 3px; border-radius:2px` (dark `hsla(0,0%,100%,.5)` bg, text `rgba(0,0,0,.75)`) |
| `.Superhuman-quoting-focussable` | `position:absolute; height:12px; width:22px; top:6px; left:0; border-radius:2px; transition: left 100ms`; hover → `left:4px; box-shadow: rgba(0,0,0,.2) 0 0 8px`; focus → `left:4px; box-shadow: 0 0 6px 1px #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)` |
| `.Superhuman-inline-image` | inline `style="max-width:100%; height:auto"` (JS 282411) |
| `.Superhuman-quoting-ellipsis[.isOpen]` | Message-view sibling of `.Superhuman-quoting-start`: the "…" quote toggle rendered by `ThreadMessage` when quoted content exists (JS 317650–317660, click → `_onQuoteButtonClick`); styled by email_vanilla.scss as `"SuperMailSans Email" 14px/24px !important`; stripped from copied HTML by `MailJanitor` (JS 230615); in `.PublicThread .PublicThreadLoadingSkeleton` → `height:16px; margin:0 0 8px; position:relative` (CSS 227250) |

### 3.9 Footer actions (CSS 31398–31990)

| Selector | Value |
|---|---|
| `.ComposeForm-submit-clickable` | `display:flex; flex:1 1 auto; padding:10px; margin:-10px; margin-right:22px; cursor:pointer` (@container ≤480px: `margin-right:12px`); `.extra-compact-spacing` → `5px !important`, `-level-2` 3px, `-level-3` 2px, `-level-4` 0; `.Flag-Shared-Drafts-On` → 12px (≤640: 8px, ≤450: 4px; popout reply 6px; both dates ≤450: 0) |
| `.ComposeForm-submit-text` | `12px/16px bold; position:relative; top:1px; white-space:normal; color: rgba(0,0,0,.8)` (dark `hsla(0,0%,100%,.8)`) |
| `.ComposeForm-submit-text:has(.ComposeForm-doneIcon-in)` | `white-space:nowrap; display:inline-flex; align-items:center` |
| `.reminder .ComposeForm-submit-text, .schedule .ComposeForm-submit-text` | `color: rgba(0,0,0,.6)` (dark `hsla(0,0%,100%,.6)`) |
| `.ComposeForm-submit-text.secondary` | `color: rgba(0,0,0,.35)` (dark `hsla(0,0%,100%,.35)`) |
| `.ComposeForm-submit-text:focus` | `border-bottom: 2px solid var(--origin-color-border-base-active)` (legacy `#aeb1dd`); `margin-bottom:-2px` |
| `.ComposeForm-submit-text.isUnscheduledSend` | `color:#ce9ece` |
| `.hideWhenThin` | hidden ≤1150px; `.hideWhenNarrow`/`.showWhenNarrow` swap at ≤1100px |
| `.ComposeForm-submit-wrapper` | `display:flex; flex-wrap:wrap; flex:1 1 auto; gap:4px`; `-in` → `width:auto; flex:0 1 auto` |
| `.ComposeForm-no-wrap` | `flex-shrink:0` (≥880px); inner wrapper `white-space:nowrap`; `.ComposeForm-never-wrap` → `white-space:nowrap` |
| `.ComposeForm-controls-margin` | `margin-right:30px` (≤860px: 16px) |
| `.ComposeForm-remind-me-clickable`, `.ComposeForm-share-clickable` | `padding:10px; margin:-10px; cursor:pointer` (share also `white-space:nowrap`) |
| `.ComposeForm-doneIcon` | `font-size:10px; margin-left:3px; opacity:0; padding:0; display:none; vertical-align:bottom; transition: opacity 150ms ease-in-out, padding 150ms ease-in-out`; `.origin-icon {vertical-align:middle; margin:-3px -17px 0 4px; path fill/stroke: var(--origin-color-icon-brand-default)}`; `.ComposeForm-doneIcon-in` → `display:inline-block; opacity:1; padding-right:17px` (legacy: background check SVG `#8892B9`) |
| `.ComposeForm-actionPane-icons-spacer` | `display:inline-block; width:2px; height:14px; background:#f2f4fa (dark #464b53); margin:0 20px; border-radius:1px` (popout reply: `margin:0 16px`) |
| `.ComposeForm-icons` | `display:flex; align-items:center; gap:24px (legacy 30px); font-size:0; max-height:15px`; `.compact-spacing` 16px (12px @1dppx); `.extra-compact-spacing` 16px, `-level-2` 14px, `-level-3` 10px, `-level-4` 6px; @container ≤580: 20/16(14); ≤500: 16/12(10); ≤490: 12/8(6); has-both-dates ≤450: 8px; popout reply 16/12(10) |
| `.ComposeForm-icon-clickable` | `padding:8px; margin:-13px -8px -9px -8px` (legacy `10px` / `-13px -10px -9px -10px`); `:not(.disabled) {cursor:pointer}`; `.disabled {pointer-events:none}`; hover/focus-visible → `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` |
| `.ComposeForm-icon-focus` | `padding-bottom:2px; margin-bottom:-2px`; `:focus` / `.IsPersistent` → `box-shadow: 0 2px var(--origin-color-border-base-active)` (legacy: `border-bottom: 2px solid #aeb1dd; margin-bottom:-7px`) |
| `.ComposeForm-icon-icon` | legacy `opacity:.3; transition: opacity 150ms ease` → `.5` on hover/focus/persistent; `[fill*=red]` `#000`/`#fff` |
| `.ComposeForm-icon-icon.ComposeForm-icon-ai` | legacy `12×12.5px` |
| `.Attach` | `font-size:0` (legacy `top:-2px`); `.Attach-clickable {display:block; padding:8px; margin:-13px -8px -9px -8px; cursor:pointer}` (legacy inline, `10px`, `-10px -10px -8px -10px`); `.Attach-focus {padding-bottom:18px; margin-bottom:-18px}` (legacy 15px); `.Attach:focus > .Attach-focus {box-shadow: 0 2px var(--origin-color-border-base-active)}`; `.Attach-file-input {display:none}` |
| `.AnimatedSlider` | `display:inline-block; vertical-align:top; height:16px; width:30px; text-align:right; margin-left:8px`; ≤825px non-popout → `display:block; margin:4px auto -4px; text-align:center`; knob/track fills `var(--origin-color-background-brand-default)` / `var(--origin-color-fill-base-default)`; `.AnimatedSlider-Hidden {display:none}` |
| `.smartSendText` | `color: rgba(0,0,0,.35)` (dark `hsla(0,0%,100%,.35)`); `.flourish-animate` → `flourish-colorful 2s linear forwards`; `.flourish-animate-simple` → `flourish-simple 2s`; (gradients: colorful `#a87de8`/`#5cc3fa`; simple `#aeb1dd`) |

### 3.10 TextFormatter (CSS 78437–78560, 101812–102620)

| Selector | Value |
|---|---|
| `.TextFormatter-tooltip` | `padding:7px; box-shadow:none !important`; `.TextFormatter-changingColor` → `padding:6px 7px`; `.TextFormatter-invokingAI` → `padding:0; background:transparent; border-color:transparent; width: calc(100% - 8rem)` |
| `.TextFormatter` | `display:flex; z-index:10; gap:7px; word-break:break-word` (CSS 101805); `.CommentInput-container .TextFormatter {word-break:normal !important}` (CSS 128990); the color-picker variant overrides `gap:3px` |
| `.TextFormatter-button`, `-button-ask-ai`, `-button-shift`, `-button-strikethrough`, `-button-quote`, `.TextFormatter-link`, `-button-unordered-list`, `-button-ordered-list` | `display:flex; align-items:center; justify-content:center; border-radius:3px; width:26px; height:26px; color: var(--origin-color-tooltip-content-default) (legacy #fff; carbon #000); background: hsla(0,0%,100%,.15); opacity:.6`; `:not(.disabled)` → `cursor:pointer`; hover or `.isSelected` → `opacity:1`; `.disabled` → `opacity:.2`; `.showKey` → `color: var(--origin-color-tooltip-content-default); background: hsla(0,0%,100%,.15)` (legacy carbon `#555b64`) |
| `.TextFormatter-button-text`, `-strikethrough` | `padding:0 4px`; `span {16px/24px; position:relative; top:2px}`; bold/italic/underline/strikethrough → `line-height:0`; legacy strikethrough `span::after {content:""; position:absolute; left:0; right:0; bottom:13px; height:1px; background:currentcolor}` |
| `.TextFormatter-icon` | legacy `12×12px`; `[fill*=red]`/`[stroke*=red]` → `var(--origin-color-text-light-default)` (legacy `#fff` / carbon `#000`); `.shiftIcon` 26×26 |
| list/link/quote icons (legacy sizes) | ordered `19×20`, unordered `18×14`, link `12×12`, quote `15×10`; each button `line-height:0` |
| `.TextFormatter-keytip-shift` | `display:flex; flex-direction:column; align-items:center; width:26px; height:26px`; `.TextFormatter-keytip-shift-modifier {9px/13px; top:1px}` text "shift"; `.TextFormatter-keytip-shift-digit {12px/13px}` (component `ShiftKeytip({character, legacy})`, JS 308585) |
| `.TextFormatter-color` | `width:12px; height:12px; background: url(tri-circle SVG: #4A90E2, #5CBA87, #DE5454) no-repeat left center / 12px` |
| `.TextFormatter-input-link` | `12px/24px; color: var(--origin-color-text-light-default) (legacy hsla(0,0%,100%,.8) / carbon rgba(0,0,0,.8)); background:transparent; border:0; padding:3px 8px 0 8px; margin-bottom:-1px; width:200px` |
| `.TextFormatter-show-link-remove-button` | `padding-inline:6px; cursor:pointer` (legacy `padding:1px 7px 0 6px; margin-left:2px; opacity:.4 → .6 hover → 1 active, 150ms`); hover sets `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` (light hover `var(--origin-neutral-20)`) |
| `.TextFormatter-show-link-remove-icon` | `svg {vertical-align:-2px}` (legacy 12×12); fill `var(--origin-color-icon-base-default)`, hover `var(--origin-color-icon-light-default)` |
| `.TextFormatter-show-link-remove-keytip` | `12px/20px; color:#fff; background: var(--origin-color-background-key-default) (legacy hsla(0,0%,100%,.15) / #555b64); opacity:.6 (1 hover); padding:0 4px; margin:0 5px 0 6px; cursor:pointer; border-radius:3px; height:16px; width:16px; text-align:center` |
| `.TextFormatter-button-ask-ai` | `width:initial; min-width:26px`; `:not(.showKey) {opacity:.8}`; icon fill `url(#aiComposeGradient)` / glyph `url(#aiCompose-gradient)`; legacy icon `top:-1px` |
| `.TextFormatter-button-label` | `gap:4px; padding:0 8px`; `svg {12×12; flex-shrink:0}`; `span {12px/16px; top:1px; white-space:nowrap}` |
| `.TextFormatter.color-picker` | `gap:3px`; `.isMultiRow {flex-direction:column; gap:2px}`; `.TextFormatter-button-row {display:flex; gap:3px}` |
| `.TextFormatter.color-picker .TextFormatter-button-outer` | `position:relative; width:32px; height:32px; border-radius:50%; display:flex`; `.isSelected {background: var(--origin-color-text-light-subdued)}` (legacy `#fff` / carbon `rgba(0,0,0,.3)`); `:hover:not(.isSelected) {box-shadow: 0 0 0 .6px #909397}` (carbon `#818181`) |
| `.TextFormatter.color-picker .TextFormatter-button` | `border-radius:50%; opacity:1; width:26px; height:26px; top:9.375%; margin:0 auto; padding:0`; `[title="No color"]` in dark → `background:#fff !important` |
| `.TextFormatter-button-{thistle,orchid,bubblegum,sea,water,shell,woods,grass,leaf,wine,blush,honey}` | token-theme swatches under `.Theme-light/.Theme-dark` (`background-color: #714cb6 #733192 #8d3d62 #1141a8 #1173a8 #146a80 #148072 #148018 #468014 #c25000 #d95972 #db8000 !important`, CSS 102470–102520). A further 23 swatch classes (`-red -pink -orange -cinnamon -sienna -ochre -yellow -olive -lime -field -moss -forest -green -storm -blue -navy -cobalt -violet -magenta -charcoal -slate -steel -pewter`) exist only under `.CalendarColorPicker` (CSS 11594–14100). All 35 are calendar event-color swatches (shows "Aa"), not the text-color picker, whose buttons get inline `style.background` from `Wu` |

Text color palette `Wu` (JS 308558): `No color rgb(34,34,34)` (adds classes `sh-color sh-color-black`), `Lava Red rgb(222,84,84)`, `Irascible Orange rgb(233,150,56)`, `Seafoam Green rgb(92,186,135)`, `Conscientious Blue rgb(74,143,225)`, `Pretty In Pink rgb(201,118,209)`; the five colors are applied with `!important` (`isImportant: true`). Picker renders `numRows: 1`.

### 3.11 Attachments & drop zone (CSS 26870–27446, 30439–30520)

| Selector | Value |
|---|---|
| `.ComposeForm .AttachmentList` | `margin:4px 0 4px 4px`; `.AttachmentList {display:flex; flex-wrap:wrap}`; `.AttachmentList .Attachment {flex:0; flex-basis: calc(25% - 8px); margin:0 4px 8px 4px}` |
| `.Attachment` | `position:relative; cursor:pointer; border-radius:4px; min-width:120px; max-width:154.16px; box-shadow:none; transition: box-shadow 250ms; background: var(--origin-color-background-elevated-accent)` (legacy `#dce2ea` / carbon `#555b64`; marketing `var(--origin-neutral-10)`); `::after {content:""; display:block; padding-top:66.67%}` (3:2 card); `:hover {box-shadow: 0 1px 3px 0 rgba(0,0,0,.3)}` (dark `.7`); `:active {box-shadow:none}` |
| `.Attachment-overlay` | `position:absolute; inset:0; background:#000; border-radius:4px; opacity:0; transition: opacity .125s linear; pointer-events:none; z-index:1`; `.Attachment:hover` → `opacity:.5` |
| `.Attachment-image` | `position:absolute; inset:0; transition: opacity .256s linear`; `img {width/height 100%; object-fit:cover}`; `.Attachment-image-border img/.overlay {border-radius:4px}`; `.Attachment-image-overlay {position:absolute; inset:0; background: radial-gradient(circle, rgba(255,255,255,.15), rgba(0,0,0,.15)); mix-blend-mode:overlay; transition: opacity .1s cubic-bezier(.4,0,1,1)}` (base visible, `.hover` variant fades in on hover) |
| `.Attachment-container` | `position:absolute; inset:0; padding:8px` |
| `.Attachment-name` | `12px/16px; top:1px; color: rgba(0,0,0,.7) (dark hsla(0,0%,100%,.7)); max-height:32px; overflow:hidden; word-wrap:break-word; white-space:pre-line; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; transition: max-height,-webkit-line-clamp .125s linear` (hover expands clamp via JS) |
| `.Attachment-bottom-container` | `position:absolute; left:8px; bottom:9px (legacy 12px); width: calc(100% - 16px); display:flex; justify-content:space-between; height:16px` |
| `.Attachment-fileType` | `12px/12px bold; top:3px; text-transform:uppercase; nowrap; padding:0 6px; cursor:pointer; z-index:0; max-width: calc(100% - 20px); margin-bottom:1px; color:#8a9ab0; transition: opacity .125s`; `::before {content:""; position:absolute; left:0; top:-5px; height:19px; width:100%; background:#fff; z-index:-1; border-radius:2px}`; variants: `.isSpreadsheet #8ecc8b`, `.isPresentation #f58461`, `.isDocument #88afe6`, `.isPdf #f77b7b`, `.isCalendarInvite #ac88e6`, `.isDesignDoc #ffb94f`; `.hide`/`.isFileTypeHidden` → `opacity:0`; `-inner {overflow:hidden; text-overflow:ellipsis; padding-top:4px; margin-top:-4px}` |
| `.Attachment-progress-bar` | `z-index:2; flex:1 0 auto; height:4px; border-radius:2px; background:#fff; margin-left:6px; position:relative; top:12px`; `-inner {background: var(--origin-color-background-brand-default) (legacy #72c0ea); min-width:10%; height:100%; border-radius:2px; transition: width 100ms ease}` |
| `.Attachment-download` | `margin-right:2px; opacity:0; transition: opacity 150ms ease; z-index:2`; container hover → `opacity:1; margin-left:4px` (legacy `.4`, hover `.7`); `-icon {padding:4px; margin:-4px; box-sizing:content-box; top:1px; --origin-color-icon-base-default: var(--origin-color-button-subdued-content-default)}` (hover `…-states`) |
| `.Attachment-remove` | `cursor:pointer; position:absolute; top:9px; right:8px; z-index:2; width:12px; height:12px; background: url(white × SVG) no-repeat left center / 12px; display:inline-block; opacity:0; transition:150ms ease`; container hover → `opacity:1` (`.7` on own hover) |
| `.FileDropZone` | `position:absolute; inset:0; display:none; opacity:.8; border:2px dashed rgba(0,0,0,.1); border-radius:2px; background: hsla(0,0%,100%,.98) url(plus-file SVG #7F7F7F) center no-repeat` (carbon `#27292d`); `.FileDropZone-isDragging {display:block}` (carbon border `2px dashed hsla(0,0%,100%,.85)`); JS toggles `inWindow` on dragenter/dragleave (JS 242333–242423). `.ComposePaneView .FileDropZone {left:2rem; right:2rem; top:12px}`; `.ComposeForm .FileDropZone {z-index:1}` |
| `.FileDropZone::after` | `content:"Drop files here"; 12px/12px bold (13px @1dppx); color: rgba(0,0,0,.8); position:absolute; top:50%; margin-top:1.5rem; width:100%; text-align:center` (CSS 30498–30530) |

### 3.12 Snippet selector & pane (CSS 105013–105420, 217327–217760)

| Selector | Value |
|---|---|
| `.SnippetSelector-tooltip` | `animation:none; padding:7px 0; font-kerning:none; color:#18191b; background: var(--origin-color-background-base-default) (legacy #fff / #27292d); min-width:400px; max-width: calc(100% - calc(40px + 4rem)); margin:-1px -1px -1px 1px; border:1px solid var(--origin-color-border-base-default)` (legacy `border:0; margin:0 0 0 2px`); `.Tooltip-subject-line` → `margin-left:-13px; max-width: min(calc(100vw - (260px + 40px + 4rem)) - 6rem, calc(640px + 8rem) - 4rem - calc(40px + 4rem))` |
| `.SnippetSelectorItem` | `display:flex; flex-wrap:nowrap; max-width:100%; font-weight:normal`; `.isSelected {background: var(--origin-color-fill-active-default)}` (legacy `hsl(220,45%,97%)` / `#464b53`) |
| `.SnippetSelectorItem-name`, `-hint` | `13px/28px (14 @1dppx; Windows 14.01); nowrap; ellipsis; padding-top:4px; padding-left:17px; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.85)` / `#fff`); name `max-width: max(50%, 275px); flex-shrink:0`; hint `padding-right:17px; color: var(--origin-color-text-base-subdued)` (legacy `.45`); `.KeyCode.inline {line-height:22px}` |
| `.SnippetSelectorItem-preview` | `13px/28px; flex-shrink:99999999999999; flex-grow:1; min-width:50px; padding:4px 17px 0; overflow:hidden; ellipsis; color: var(--origin-color-text-base-subdued)` (legacy `.45`) |
| `.SnippetSelectorItem-sharedBy` | `overflow:hidden; nowrap; ellipsis` |
| `.SnippetSelectorItem-highlighted` | match highlight spans inside name/preview: `color: var(--origin-color-text-base-default)` (legacy name `rgba(0,0,0,.85)`/`#fff`, preview `.85`/`hsla(0,0%,100%,.75)`) (CSS 105075–105115) |
| `.SnippetSelectorItem-disabled` | on `-name`/`-preview`: highlighted spans drop to `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.4)`/`hsla(0,0%,100%,.4)`) |
| `.SnippetSelectorList-dialog`, `.SnippetSelectorList-dropdown-selector` | variants mirroring the ContactSelectorList ones: dialog → name/hint `12px`; dropdown-selector → preview `13px` (CSS 105225, 105380). No JS reference in this build (CSS-only) |
| `.Snippet-highlight` / `.Snippet-ellipsis` | (CSS 107981) used in Snippets list rows |
| `.SnippetPane` | `padding:32px 2rem; 12px/16px; top:1px; color: var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.55)`/`hsla(0,0%,100%,.55)`); `hr {margin:8px 0; border:1px solid var(--origin-color-border-base-subdued); border-bottom:0}` |
| `.SnippetPane-header` | `16px/24px normal; top:-1px; padding-bottom:24px; color: var(--origin-color-text-base-default)` |
| `.SnippetPane-subheader` | `font-weight:600; margin-bottom:8px` |
| `.SnippetPane-text` | `margin-bottom:24px; -webkit-line-clamp:5; display:-webkit-box; -webkit-box-orient:vertical; overflow:hidden` |
| `.SnippetPane-metadata` | `margin-bottom:14px`; `-label {font-weight:600; font-size:10px; color: var(--origin-color-text-base-accent)}`; `-value {color: var(--origin-color-text-base-default)}` |
| `.SnippetShortcuts-header` | `16px/24px; padding-bottom:24px; color: var(--origin-color-text-base-default)`; `-shortcuts {overflow:auto; height:100%; padding-top:8px}`; `-description-wrapper {display:block; margin-bottom:12px; 12px}` |

#### 3.12a Snippets folder rows — `SnippetListItem` (JS 356538–356700; CSS 153155–153400)

```
div.SnippetListItem (ThreadList row; onClick)
└─ .SnippetListItem-first-row
   ├─ .SnippetListItem-from > .SnippetListItem-from-label.SnippetListItem-from-label-font > span  (draftString = snippet name)
   ├─ .SnippetListItem-subject-snippet > [.SnippetListItem-subject subject] + .SnippetListItem-snippet[.noSubject] body preview + span.Snippet-ellipsis "…" (if truncated)
   ├─ .SnippetListItem-metadata.sends   > span {sends}
   ├─ .SnippetListItem-metadata.opens   > HoverTrigger(top center, Tooltip.SnippetListItem-hover-tooltip) > span {opens%} | "--" when read statuses disabled
   ├─ .SnippetListItem-metadata.replies > HoverTrigger > span {replies%}
   └─ .SnippetListItem-metadata.author  > ContactName(sharedBy | me, "fullname-excluding-me")
```

| Selector | Value |
|---|---|
| `.SnippetListItem` | `width:100%; display:block; position:relative; height:36px; cursor:pointer; transform:translateX(0); will-change:transform; padding:10px 1rem 10px 3.5rem` (`.Left-Pane-visible` or ≤1152px → `padding-left:44px`) |
| `.SnippetListItem-first-row` | `display:flex; position:relative; width:100%; height:16px (36 − 2×10)`; hidden while `.ThreadListView:not(.isVisible)` |
| `.SnippetListItem-transition-out` / `-in` | `transition: transform .2s cubic-bezier(.525,.0825,.215,1.18), visibility 0s .4s; transform:translateX(-100%)` / `transition: transform .4s cubic-bezier(.525,.0825,.215,1.18)` |
| `.SnippetListItem-from` | `display:flex; flex:1 1 22.5%; max-width:22.5%; padding-right:2rem`; `-from-label {nowrap; ellipsis; overflow:hidden}`; `-from-label-font {12px/16px bold; top:1px; color: var(--origin-color-text-base-default)}` (legacy `.85`) |
| `.SnippetListItem-subject-snippet` | `flex:1 1 0; 12px/16px; padding-top:4px; top:-3px; height:20px; nowrap; overflow:hidden; display:flex; margin-right:12px`; `-subject {color: text-base-default}` (legacy `.9`); `-snippet {margin-left:1rem; ellipsis; color: text-base-subdued}` (legacy `.5`), `.noSubject {margin-left:0}` |
| `.SnippetListItem-metadata` | `12px/16px; top:1px; white-space:pre; letter-spacing:.017em; overflow:hidden; ellipsis; margin-left:8px; width:52px; color: text-base-subdued`; `.sends 50px`, `.opens 60px`, `.replies 60px`, `.author 92px` (≤1024px: 62px) |
| `.SnippetListItem-hover-tooltip` | `white-space:break-spaces`; `.Key:first-of-type {margin-left:0}`; copy: `"{opens} out of {sends} messages sent with\nthis snippet were opened."`, `"{replies} out of {sends} … were replied to."`, or `Enable read statuses to see open rates.` + `⌘ K → Enable [Team ]Read Statuses` |

#### 3.12b Snippets list shortcuts panel — `MultiSelectShortcuts` (JS 425041–425150; CSS 15508, 212783–212900)

Rendered in the right pane for the Snippets folder (`SH_SNIPPETS` swaps the row set to `emA`): `.MultiSelectShortcuts > .MultiSelectShortcuts-header > span "Shortcuts"` + `table.MultiSelectShortcuts-table > tbody > [tr.MultiSelectShortcuts-subheader "Navigation" …rows… tr.MultiSelectShortcuts-subheader "Actions"] rows`; each row `tr > td > span.MultiSelectShortcuts-shortcut-name {name} + td > Key(shortcutsPane)*`. Snippet rows: `Next Snippet J`, `Previous Snippet K`, `Select Snippet X`, `Clear Selection esc`, `Discard Snippet #`.

| Selector | Value |
|---|---|
| `.MultiSelectShortcuts-header` | `padding-bottom:24px`; `> span {16px/24px; color: var(--origin-color-text-base-default)}` (legacy `rgba(0,0,0,.8)`/`hsla(0,0%,100%,.85)`) |
| `.MultiSelectShortcuts-table` | `border-collapse:collapse; white-space:nowrap; width:100%`; `td {padding-top:4px}` |
| `.MultiSelectShortcuts-subheader td` | `padding-top:28px` (`:first-child` row `8px`); `span {12px/16px bold; top:1px; color: var(--origin-color-text-base-accent)}` (legacy `.35`) |
| `.MultiSelectShortcuts-shortcut-name` | `12px/20px; position:relative; top:3px` |
| `.MultiSelectShortcuts .Key.Key-shortcutsPane`, `.KeyCode.blue .Key` | `top:2px` (CSS 15508) |

#### 3.12c Inline-assistant popovers (CSS 104815–104960, 105596–105840, 105963–106010)

| Selector | Value |
|---|---|
| `.EmojiPicker` | `width:200px; padding:0; margin:0`; `:hover {cursor:pointer}`; `.isShortened {max-height:100px; overflow:scroll}` with hidden scrollbar |
| `.EmojiPicker-suggestion[.selected]` | `display:flex; align-items:center; justify-content:start; height:36px; padding:0 12px; line-height:initial; ellipsis; color: var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.85)`/`#fff`); `.selected {position:relative; background: var(--origin-color-fill-active-default)}` (legacy `hsl(220,45%,97%)`/`#464b53`) |
| `.EmojiPicker-preview` | `font-size:24px; position:relative; top:2px; flex:0 0 auto; text-align:center; min-width:25px` (`.Platform-windows` → `min-width:32px; align-self:baseline`) — the emoji glyph (or `placeholder`) |
| `.EmojiPicker-name` | `14px/24px; top:1px; margin-left:16px; overflow:hidden; ellipsis; nowrap` |
| `.EmojiPicker-tooltip` | `display:table !important; animation:none; padding:8px 0; z-index:10; color:#18191b; background: var(--origin-color-background-base-default)` (legacy `#fff`/`#27292d`) |
| `.AutocorrectSelector-tooltip` | `animation:none; height:28px; padding:4px; background: var(--origin-color-background-base-default); color: var(--origin-color-tooltip-content-default) (legacy #18191b); border:1px solid var(--origin-color-border-base-default); margin:-1px` (legacy `border:0; margin:0`) |
| `.AutocorrectSelector` | `display:flex; height:100%`; children `.AutocorrectSelectorItem.ComposeAssistant[.isSelected]` and `.AutocorrectSelector-saveSpelling[.isSelected]` (`display:flex; align-items:center`) |
| `.AutocorrectSelectorItem-divider` | `width:1px; height:13px; margin:0 2px; background: var(--origin-color-background-brand-subdued)` (legacy `rgba(0,0,0,.15)`/`hsla(0,0%,100%,.05)`); hidden (`visibility:hidden`) on the selected item and the item right after it |
| `.AutocorrectSelectorItem-name` | `12px/15px 600; top:0; cursor:pointer; display:inline-flex; align-items:center; height:100%; border-radius:2px; padding:1px 4px 0 4px; nowrap; color: var(--origin-color-text-base-subdued)` (legacy `#5b5b5d`/`rgba(235,238,242,.75)`); selected → `color:#232325` (+ token bg) |
| `.AutocorrectSelector-undo` | `margin:2px 0 0 6px; cursor:pointer; --origin-color-icon-base-default: var(--origin-color-text-base-subdued)`; `[fill*=red] {fill:#89898c}`; 12×12 icon, a11y label "Undo correction"; shown only in UNDO mode |
| `.CalendarAvailability-tooltip` | `display:table !important; width:272px; border-radius:4px; padding:4px 0 0; margin:-1px; border:1px solid var(--origin-color-border-base-default); font-kerning:none; background: var(--origin-color-background-base-default); color:#18191b` (legacy `border:0; margin:0`) |
| `.CalendarAvailabilityItem[.isSelected][.isRecurringAvailability]` | `button` rows > `span.CalendarAvailabilityItem-text {label}`; optional `.CalendarAvailabilityItem-separator`; header `.CalendarAvailabilityItem-header {padding:4px 12px} > span.CalendarAvailabilityItem-header-text "Booking pages"` (shown when a `recurring-availability` item exists; JS 210222–210250) |

### 3.13 AI prompt (CSS 25666–25910, 101185–101440)

| Selector | Value |
|---|---|
| `.AIPrompt-form` | `display:flex; position:relative; gap:8px; flex:0 0 auto; max-height:120px; min-height:24px; overflow:auto; margin-right:-4px; padding-right:4px; padding-bottom:2px`; custom scrollbar 11px (carbon 12px), thumb `rgba(0,0,0,var(--scroll-opacity))` radius 100px, `--scroll-opacity:.5` |
| `.AIPrompt-form .Up-arrow-icon` | `position:absolute; align-self:center; right:4px; height:16px`; enabled `[fill*=red]` → `var(--origin-color-background-brand-default)` (legacy `#aeb1dd` / `#a0a4d9`), hover `var(--origin-purple-40)`; `:disabled {cursor:default; opacity:.4}` |
| `.SendArrowCircle` | `display:flex; align-items:center; justify-content:center; width:16px; height:16px; border-radius:50%; background: var(--origin-color-button-primary-fill-default); color: var(--origin-color-background-base-default)`; hover/focus → `…-fill-hover` |
| `.AIPrompt .AIAgent-thinking-text-content` | `14px/24px 400; top:1px; margin-bottom:0` |
| `.AIPrompt-example` | `position:absolute; max-height:160px; margin-top:3px` (`.ComposePane-messages` → `100px`); `border-radius:4px; padding:8px 19px 8px 12px; width:292px; max-width:100%; box-shadow: 0 2px 8px rgba(0,0,0,.1); background: var(--origin-color-background-base-default) (legacy #fff / #2f3237); color: var(--origin-color-text-base-default)`; `.AIPrompt-example-agentic` when `canUseAIAgent()` (CSS 101430–101560) |
| `.AIPrompt-example-header`, `-footer` | `12px/16px 600; top:1px`; header `margin-bottom:4px` text "Example:"; footer `margin-top:8px` text "Hit Shift+Enter to add a new line" |
| `.AIPrompt-example-body` | `12px/20px 400; top:3px`; copy: `congratulate the team on the new website` / `callout brittany for a beautiful design` / `callout laurel and carlton for the timely launch` (agentic: `Find key insights from last quarter` / `Write a message sharing our progress` / `Schedule a follow-up with the team…`) |
| `.AIPrompt-example-close` | reset `<button>` (`appearance:none; border:none; background:none; padding:0; font/color inherit`); `position:absolute; top:0; right:-8px`; icon a11y label "Close example" (JS 307025–307055) |
| `.AIPrompt-border-wrapper .AIPrompt-error` | `14px/24px` error line inside the prompt wrapper (CSS 101156–101180) |
| `.AIPrompt-submit-button`, `.AIPrompt-submit-icon` | `flex:0 0 auto` / `18×18px` (CSS 101421–101428) |
| `.AIPrompt-border-wrapper.AIPrompt-write-mode` / `.AIPrompt-instruct-mode[.isMarketing]` | mode modifiers (instruct-mode border/background variants at CSS 100940–100980) |
| `.AIPrompt-horizontal-menu-divider`, `-fixed`, `-scrollable`, `-status-text` | explicit names of the horizontal action-menu parts referenced in §2.8 |
| `.AIPromptInput-container[--gradient][.disabled][.error]`, `.AIPromptInput-textarea`, `.AIPromptInput-letter-counter`, `.AIPromptPreview(-container)`, `.AIPromptText(-title/-sparkle)` | **Not compose**: Auto Labels prompt UI in settings (`textarea#autolabel-prompt`, placeholder "Enter a prompt for this Auto Label", gradient border `linear-gradient(96.47deg, rgba(255,178,122,.9) -30.56%, #e1a3f0 20.54%, #1cafff 113.47%)`, title "AI Prompt" with text-clipped `102deg #5cc3fa → #a87de8` gradient; JS 329656–329700, 373985–374150; CSS 169918, 170069). Listed to close the `AIPrompt*` prefix |
| `.FeedbackDialogCheckbox` / `-label` / `-container`, `.FeedbackDialog-checkbox(-item/-label)` | AI feedback dialogs (`Dialog-Feedback`, header "Thank you for your feedback!"; JS 366900–367610, 373260–373285): `.FeedbackDialogCheckbox {display:flex; flex-direction:row-reverse; justify-content:flex-end; align-items:start; gap:8px; margin-top:8px; color: text-base-default}`; `-label {12px/20px; top:3px; cursor:pointer}`; `-container {display:flex; flex:0 0 auto; align-items:center; width:14px}`; checkbox label "Share this conversation's contents with Superhuman"; comment input placeholder "Anything else we should know?" (maxLength 2000) (CSS 163921–163995) |
| `.AI-compose-dismissable-tooltip` | `animation: delayedFadeIn 350ms` (0 → 43% hold → 1); `.Tooltip-inner {width:224px}`; `p {12px/20px bold; top:3px}` |
| `.Feedback` | `display:flex; gap:4px; align-items:center`; `.Feedback-icon {16×16}`; svg `opacity:.35` → `.5` hover (legacy) |

### 3.14 Signatures (CSS 179540, 181596–181830)

| Selector | Value |
|---|---|
| `.Signature-settings` | `top:-1px !important; position:relative`; descendants `*:not(.sh-preserve-font-family)` → `"SuperMailSans Email", "Superhuman Adelle Email" !important`; in the **main** stylesheet `*:not(.sh-preserve-font-size)` → `font-size:12px !important; line-height:20px !important` (CSS 179576–179590). Inside the shadow/iframe editor the same selector comes from `email_vanilla.scss` and is `14px !important / 24px !important` (see §3.8) |
| `.GoogleSignatureSettings-selected` | `padding-top:24px; padding-bottom:0` |
| `.GoogleSignatureSettings-signature` | `padding-top:16px; padding-left:0; position:relative`; `.isEmptySignature {height:64px}` |
| `-signature-content` | `display:flex; min-height:48px; overflow-x:hidden`; `-leftbar {width:4px; margin-right:12px; background: var(--origin-color-background-base-default)}` (legacy `rgba(250,250,250,.95)`) |
| `-signature-overlay-container` | `position:absolute; z-index:1; width:100%; height: calc(100% - 16px); min-height:48px; border:1px dashed #ddd; border-radius:4px; display:flex; align-items:center; opacity:0; transition: opacity 100ms; background: var(--origin-color-background-base-default)`; `.isHovered {opacity:1}` |
| `-signature-overlay-text` | `12px/16px; top:1px; text-align:center; color: var(--origin-color-text-base-default)`; `p+p {margin-top:4px}`; links `var(--origin-color-link-text-primary)` (legacy `#54acdc`) |
| `.GoogleSignatureSettings-signature-overlay-text-container` | `margin:auto`; `a {color:#54acdc}` (CSS 181729) |
| `.MicrosoftSignatureSettings-dialog` (JS 383520–383605; CSS 181853–181915) | Dialog `width:664px`, rendered with `Theme-light` + `data-origin-mode=light` regardless of theme; header "Signature"; `.Dialog-subheader` "Your signature will be automatically included in all messages." |
| `.MicrosoftSignatureSettings-editor` | SimpleBar `padding-right:14px; height:164px` wrapping an `Editor` (`editorLocation:"microsoft_signature"`, `isSignatureEditor`, `disableTextFormatter`, `spellCheck:false`, `clearRootStylesOnEmpty`, placeholder "Paste your signature here", `theme:"snow"`, inline images supported) |
| `.MicrosoftSignatureSettings-divider` | `border-bottom:1px solid var(--origin-color-border-base-subdued) (legacy #ededed); padding-bottom:3px`; followed by `IncludeSignatureOnRepliesCheckbox` (`.IncludeSuperhumanSignatureCheckbox-setting-parent`) and the "Sent via Superhuman" checkbox |
| `.MicrosoftSignatureSettings-button-container` | `display:flex; justify-content:flex-end; padding-bottom:4px; margin-top:24px`; `.Dialog-action {margin-bottom:unset; top:0}`; buttons `.MicrosoftSignatureSettings-button.Dialog-action.isSecondary` "Cancel" / `.isImmersive` "Save"; `:focus {background:#aeb1dd; color: var(--origin-color-text-light-default)}` (legacy `hsla(0,0%,100%,.98)`); `.LayerTarget-signature-editor-tooltip` layer target follows |
| `-signature-help-text` | `12px/20px; top:3px; padding-top:8px` |
| `.GoogleSignatureSettings-border` | `border-bottom:1px solid var(--origin-color-border-base-subdued) (legacy #ededed); padding-bottom:3px; margin-top:16px` |
| `.Signature-setting-parent` / `-focus` / `-focus-bar` / `-focus-highlight` | row button chrome (CSS 38867–38930) shared with other settings rows |

### 3.15 Undo-send toast (CSS 187507–188050)

| Selector | Value |
|---|---|
| `.NotificationsStack` | `position:absolute; display:inline-block; z-index:1000; left:0; bottom:32px; transition: bottom 150ms ease; pointer-events:none`; `.atInboxZero` 68px; `.selectAllHintShown` 72px; `.isLayeredWithStatusBar` 64px |
| `.Notification` | `margin-top:12px; height:48px; width:fit-content; position:relative; padding-right:1rem; pointer-events:auto; left: calc(3.5rem + 40px - 1.75rem + 6px); transition: left 200ms ease`; ≤1152px or `.Left-Pane-visible` base margin `44px` (+ sidebar clamp when left pane visible) |
| `.Notification-transition-layer` | `height:100%; opacity:1; overflow:hidden; border-radius: var(--origin-radius-small); transition: opacity 2s ease-in, box-shadow .4s cubic-bezier(.25,.46,.45,.94)` |
| `.Notification-text` | `12px/16px; top:1px; color: var(--origin-color-text-base-default) (legacy rgba(0,0,0,.7)/hsla(0,0%,100%,.7)); word-wrap:break-word; overflow:hidden; white-space:pre; text-overflow:ellipsis; max-width:500px`; `.atInboxZero` → `hsla(0,0%,100%,.75)` |
| `.Notification-actions`, `.Notification-action` | see notifications spec (CSS 188026+) |

---

## 4. Behavior & interactions

### 4.1 Entry points & draft kinds

| Trigger | Region | Action | Result |
|---|---|---|---|
| `c` | app-wide (also label switcher) | `ComposeAction({action: COMPOSE}, {showPopoutHint: isThreadPaneView, source:"shortcut_invoke"})` | New draft in thread pane; in Snippets folder (`SH_SNIPPETS`) → "Create Snippet" command instead |
| `shift+c` | app-wide command "Pop Out Compose" | `ComposeAction(…, {popItOut: true})` | New draft directly in `.ComposePaneView` |
| `r` / `a` / `f` | thread messages / action pane | `_startReplying(REPLY | REPLY_ALL | FORWARD)` | Inline `.ComposeForm.isReply` under the focused message; header collapsed ("Draft to …") |
| `enter` | thread messages | Reply All (shortcut-help list "Reply All: enter") | same as `a` |
| `shift+r` / `shift+a` or `shift+enter` / `shift+f` | thread | "Reply, Pop Out Draft" / "Reply All, Pop Out Draft" / "Forward, Pop Out Draft" | reply draft created and popped out |
| `mod+shift+o/c/b/s/f` from thread (no focused draft) | thread | "Reply All, Change To/CC/BCC/Subject/From" | creates REPLY_ALL draft with header expanded on that field (From only if >1 active alias) |
| `mod+shift+i` from thread | thread | "Instant Intro" (`_replyAndIntro`) | reply with sender moved to Bcc |
| Fast path | `ComposeAction` | if a popped-out draft or current thread's draft `canBeCreatedFrom(fields)` (same action/to/cc/bcc/subject/body and no attachments) | focuses the existing draft instead of creating a new one |
| Auto-Bcc | `ComposeAction` | `settings.autoBcc` addresses merged into `bcc` (not for snippets) | |
| From default | | `user.defaultFrom()`; snippets use the "use default" pseudo-alias | |

Draft `action` enum: `COMPOSE, REPLY, REPLY_ALL, FORWARD, SNIPPET, EDIT_SUBJECT_LINE_REPLY, FEEDBACK, REPORT_PHISHING, KNOWLEDGE_BASE, SIGNATURE`. `isNewEmail()` = COMPOSE|FEEDBACK|EDIT_SUBJECT_LINE_REPLY; `isReply()` = `!!inReplyTo`.

### 4.2 Header state machine

`composeState` (per draft, in the Baobab tree at `drafts.{id}.composeState`): `headerExpanded`, `ccBccFromShown`, `activeField`, `preventAutoFocus`, `openAIPrompt`, `hasUserEdits`, `selectedSensitivityLabel`, `bodyCursorPosition`, `createdWithPromptOpen`.

| State | Rendering |
|---|---|
| `headerExpanded=false` (replies/forwards by default) | `ComposeFormCollapsedHeader`: `"Draft" | "Shared Draft" | "Auto Draft"` + `" to "` + contact names (To+Cc, then Bcc; max 15, `…` beyond; single recipient uses `fullname-excluding-me`; multiple filter out "me"). Click or Enter → `expandHeader(TO)`. Hover tooltip lists To `⌘⇧O`, Cc `⌘⇧C`, Bcc `⌘⇧B`, From `⌘⇧F` (if >1 alias), Subject `⌘⇧S`. Shared drafts show the From contact and disable the tooltip. |
| `headerExpanded=true, ccBccFromShown=false` | Only the To list; `ComposeFormButtons` shows the `expandRecipients` caret (tooltip with Cc/Bcc/From keys). Click → `ccBccFromShown=true`. |
| `ccBccFromShown=true` | To, Cc, Bcc, From (From only when >1 active alias); in replies the subject appears as the read-only `.ComposeForm-subject-in-reply`. |
| New message (`isInNewThreadPane`) | Header always expanded; `input.ComposeForm-subject` (placeholder "Subject"). |
| Snippet | Name input (`"Enter description"`), body only; footer button `"Add To, Cc, Bcc, Subject…"` expands header (snippets can carry recipients/subject). |

`expandHeader(field)` merges `{headerExpanded:true, ccBccFromShown:true, activeField}` and moves focus to that field's focus region. Compose-form shortcuts `mod+shift+o/c/b/f/s` (popped-out) and the thread-level equivalents do the same.

**Subject editing in replies** (`editReplySubject`, JS 281129): clicking the read-only subject (or `mod+shift+s`) on a thread draft discards the current draft and recreates it as a **new popped-out draft** with `action: EDIT_SUBJECT_LINE_REPLY`, copying json/attachments (uploaded ones by metadata, pending ones re-uploaded) and dropping `inReplyTo`/`references`. If `includeSignatureOnReplies === false` and quoted content is inlined, the signature is switched before cloning. When the thread is already a draft-only thread, it simply expands the header to SUBJECT.

**Subject auto-replacement** (JS 275614–275620, 275873–275895): typing one of `> - — = ~ < .` schedules `_handleCharReplace`, which applies the `CX` table (JS 235889) via `setSelectionRange` + `execCommand("insertText")`; a following Backspace restores the original (`_undoUnicodeReplacement`, state `stringBeforeCharReplacement`). The same `CX` table drives the body editor through `UnicodeReplacement` (Squire keydown listener, JS 235925; Backspace at the replacement caret → `squire.undo()`). Each pattern requires start-of-text, a word char or whitespace before it and the token at the end of the typed prefix: `-->`/`->`/`—>` → `→`; `==>`/`=>` → `⇒`; `--` → `—`; `<=` → `⇐`; `<-`/`<—` → `←`; `<~` → `↜`; `~>`/`~~>` → `↝`; `>=` → `≥`; `=<` → `≤`; `<->`/`←>` → `⭤`; `...` → `…`. Enter in the subject moves focus to the body (unless mod/ctrl held or IME composing).

### 4.3 Recipient fields

| Interaction | Behavior |
|---|---|
| Typing | `RecipientList-input` autosizes (`width = inputSize + 26`); each change calls `contacts.recipientListAutoCompleteAsync({query, thread, limit: 5})` (local contact index, 10s timeout) → `ContactSelectorList`. |
| Commit token | Enter, Tab (only if suggestions shown), or `,` / `;` when the text contains `@` → `finishEdit()`: takes the highlighted suggestion else `Contact.parseContact(text)`; empty text at an existing rank removes that chip. |
| Navigate suggestions | ↑/↓, `ctrl/alt+k`/`p` (up), `ctrl/alt+j`/`n` (down) |
| Chip selection | ←/→ move; shift+←/→ extend; `mod+a` select all; click selects, shift-click extends range, mod-click toggles; double-click edits; Enter edits; Backspace/Delete removes selection; Backspace with empty input removes last chip. |
| Move between fields | `alt+up` / `alt+down` (`moveRecipients(±1)`), also drag & drop between lists (`DropCursor` shows insertion point; dragging multiple chips uses a custom drag image). Drag out of the list without drop removes. |
| Clipboard | `mod+c` copies selection as `"Name <email>, …"`; `mod+x` cuts; paste (`Text`, `mailto:` stripped, NFKC) splits into chips; the trailing fragment that is not a valid email stays in the input. |
| Undo/redo | `mod+z` / `mod+shift+z` / `mod+y` → `onUndoRecipients`/`onRedoRecipients` (unless editing text). `mod+z` right after "Remove Suggestion" restores the excluded contact. |
| Remove suggestion | Hovering the highlighted row shows `×` (tooltip "Remove Suggestion"); sets `settings.excludedContacts/{email} = ISO date`, shows notification `Removed {email}.` with action Undo (`mod+z`). |
| Escape | suggestions open → close them; else if input empty/not editing → `EscapeComposeForm({composeEscape:true})`; else finish edit. |
| Contact pane | selecting a chip / highlighting a suggestion runs `ShowContactAction` (right pane shows the contact). |
| Invalid | chip without a valid email renders `.isInvalid` (red); send is blocked ("Please double-check the email addresses you entered."). |
| External recipients | with team flag `TEAMS_EXTERNAL_RECIPIENT_BANNER`, chips outside team domains get `isExternal` styling and the header shows the shield (tooltip "This email has external recipients."). Commands "Remove External Recipients" / "Remove Internal Recipients" appear contextually. |
| Flourish | when AI/auto-draft fills recipients, matching chips animate `flourish-animate-colorful` for 6s (`triggerRecipientFlourish`); subject gets `flourish-animate-grayscale` for 2s. |

**From**: `DropdownSelector` of active aliases (`userAliases.filter(active)`); focusing it opens the list (`cycleSelectionList`); change → `onFromChange(alias)` which also switches the signature; hovering shows the alias contact in the contact pane. Snippets add `Contact.getUseDefaultFromForSnippets()` (rendered as `"use default"`).

### 4.4 Body editor (Squire)

- Editor = Squire mounted in a **shadow root** (`Shadowbox`, host `div.Shadowbox.ComposeFormEditor[data-editor-location]`, inner `.ShadowHTML > .ShadowBody > .Editor-inner > div.Squire`) whenever `"getSelection" in ShadowRoot.prototype` (Chromium/Electron); the same-origin `<iframe class="Sandbox">` path is only the fallback (`_useSandboxContainer = !isShadowRootSelectionSupported()`, JS 309545–309560). Stylesheets are injected as `<style id="superhuman">` (`email.scss`), `#superhuman-editor-inner` (`editor_inner.scss`) and `#superhuman-vanilla` (`email_vanilla.scss`, omitted for marketing/contact-pane editors; JS 310345–310360); wrapper exposes `getEditor()`, `insertHTMLSafe()`, `modifyHTMLSafe()`, `getHTMLSafe()` (unblocks remote images, wraps `{placeholder}` braces), `showAIPrompt()`, `updateSpellChecker(snippet)`, placeholder preview (`modifyPlaceholder`, `.Editor-placeholderOverlay`).
- Placeholder text: snippet → `"Enter content"`; note-to-self (To = own address named "Me", subject "Note to self") → `"Write a note"`; AI enabled → `"Tip: Hit ⌘J for AI"` (`Ctrl+J` on non-Mac); else `"Say hello"`. Placeholder is hidden initially for new messages/forwards/replies-with-AI (`initialHidePlaceholder`).
- Iframe height = `ceil(docHeight/4)*4` px, re-measured until images load (10ms poll). Empty editor is 20px tall; min-height grows to fit a multi-line placeholder.
- Remote images are blocked/unblocked on the fly when `shouldBlockRemoteImages` changes.
- `onSquireLoaded`/`onSquireUpdate` call `doCarbonize()` (dark-mode color transform of pasted HTML, `removeColorSchemeCSS`).
- Paste: Superhuman clipboard format `application/x-superhuman-message` → `MergeClipboardDataIntoDraftAction` (merges body + attachments, expands Cc/Bcc if present); files → `onPasteFile` (single image → inline, else attachment); HTML sanitized by `MailJanitor.sanitizeForPasting`. Insert failures show `"We encountered an error while pasting. Please copy your content again and try once more."` (error toast).
- Date tokens: `mod+shift+-` / `mod+shift+=` (Mac) or `alt+-` / `alt+=` shift the "active date" under the caret by ±1 (`editor.shiftDate`).
- `mod+shift+0` (JS 311491) is **not** a compose binding: it belongs to `CalendarCreateEvent`'s regional shortcuts (`goToToday` / `_changeDay(new Date)`, next to `mod+shift+-` = previous day); the two `key_combos` hits are that handler and its analytics field. Other combos in `index/key_combos.txt` that are registered while compose has focus but are app-level: `mod+shift+j` "New Ask AI Conversation" (region list includes `COMPOSE_FORM`, `POP_OUT_COMPOSE_FORM`, `RECIPIENT_LIST`, `TEXT_FORMATTER_LINK_INPUT`, `TEXT_FORMATTER_AI_PROMPT`; JS 304470–304495), `mod+shift+k` (alias of `mod+k`), `ctrl+0`/`alt+shift+0` (add account), `mod+backspace` (Delete Comment), `mod+l` (metrics only).
- Quoted content: replies render `.Superhuman-quoting-start` ("…") below the body. Click/Space/`o`/Enter → `onInlineQuotedContent` (expands the quote into the editor, `quotedContentInlined=true`); Backspace → `onDeleteInlineQuotedContent`; ↑/← → body; Tab → Send button; Esc → body; `mod+a` → body + select all. Forward header: `---------- Forwarded message ----------` / `From:` / `Date:` (format "expanded") / `Subject:` / `To:` / `Cc:`.
- Quoted/signature HTML classes: `.sh-quoted-content`, `.sh-unquoted-content`, `.sh-signature`, `gmail_quote`.

### 4.5 Formatting toolbar (TextFormatter)

| Command | Shortcut | Click handler | Notes |
|---|---|---|---|
| Bold | `mod+b` | `editor.hasFormat("b") ? removeBold() : bold()` | `isSelected` when `hasFormat("b")` |
| Italic | `mod+i` | `italic()/removeItalic()` | |
| Underline | `mod+u` | `underline()/removeUnderline()` | |
| Strikethrough | `mod+shift+x` | `strikethrough()/removeStrikethrough()` | `hasFormat("s")` |
| Link | `mod+k` (when selection or caret in link) | `_linkSelected`: if selection already contains a link and `hasFormat("a")` → `removeLink()` (hint "⌘K to instantly remove a link"); else open link input (`subformatter="addingLink"`, selection is "faked" with a highlight) | Link input: Enter/Tab saves (`makeLink(url, {target:"_blank"})`; prefixes `http://` unless it starts with a known scheme), empty value removes link; Esc closes & collapses; focus selects the input. Pasting a bare URL shows hint "select text and hit ⌘V to instantly set a link". Caret inside a link (no selection) shows the link tooltip (href without protocol/www, `mailto:` rewritten to `https://mail.superhuman.com/{account}/mailto:…`) + remove button. |
| Text color | `mod+o` (open), then `mod+o`/`mod+shift+o` cycle, ←/→, Tab/Shift+Tab, `mod+←/→` first/last, Enter/Space apply, Esc revert (to `undoFrame`) | `_changeColorSelected`: without selection wraps a `<span class="colour">`; opens `qA` picker with palette `Wu` | hint "⌘O to instantly change color" |
| Numbered list | `mod+shift+7` | `toggleList("ol")` | hint "⌘⇧7 to instantly toggle a numbered list" |
| Bulleted list | `mod+shift+8` | `toggleList("ul")` | hint "⌘⇧8 …bullet list" |
| Block quote | `mod+shift+9` | `toggleBlockQuote()` | hint "⌘⇧9 …quote"; hidden if `disableBlockquote` |
| Write with AI | `mod+j` | `showAIPrompt({source})` | with a selection and flag `AI_HIGHLIGHT_SUGGESTIONS`: "Improve Writing" (preselects action "improve writing") and "Edit". Disabled offline. If AI not enabled → `ConfirmAIEnabled` dialog. |

- Holding the mod key (`modKeyPressed`) swaps icons for key letters (`B I U`, `shift X`, `K`, `O`, `shift 7/8/9`, `J`) with `.showKey`.
- Toolbar appears on `selectionchange` when the selection is non-collapsed and non-whitespace (`onSquireSelect`), positioned above the selection range (falls back to the first visible element or the editor root; `repositionTooltipNearBottom`, `allowEmptyTarget`). Escape with an open link tooltip/selection clears state and collapses the selection.
- No font-size or font-family controls exist in the toolbar; headings/alignment are not exposed. `getFontInfo()` is only used for color state.
- Analytics names (useful as internal IDs): `bold, italic, underline, strikethrough, link, color, numbered_list, bullet_list, blockquote, wwai, improve_writing`.

### 4.6 Inline assistants (ComposeAssistant)

| Trigger | Where | UI | Notes |
|---|---|---|---|
| `;` | body or subject | `SnippetSelector-tooltip` list (name / preview / shared-by); ↑↓ + Enter/Tab to insert; typing filters | Insert replaces the `;query` token; `SetAppliedSnippetAction` records usage; variables replaced on send/insert (`replaceVariables`). With no snippets: hint row "To create a Snippet, hit ⌘K → "Snippets"". The toolbar Snippet icon and `mod+;` programmatically type `;` (adds a leading space/nbsp if needed) at the caret (`OpenSnippetsInlineAction`, JS 274884). |
| `:` | body (and subject) | Emoji picker (`EmojiPicker-tooltip`), `_getEmojiLimit()` = 8 results (5 when popped out / comment input; JS 314044); query must be ≥2 chars unless it starts with `[abmovx+-]`; regex `pJ` requires `:` after whitespace/`(`/`"`/an emoji/start and `[a-zA-Z0-9_+-]*` | shortcut-help lists "Insert Emoji :"; "No emoji found" |
| `;` snippet regex | | `p2 = /(;[a-zA-Z0-9_+-]+(\s[a-zA-Z0-9_+-]+)*\s?|([^\S\uFEFF]|^);)$/`; `tl;` (as in "tl;dr") is ignored (`p3`) | |
| contact mention | body | `ContactSelector-tooltip` (ContactSelectorItem rows, `.ComposeAssistant` variant hides × until hover) | inserts `<a data-mention>`. Triggers are `@`, `+`, `-` or `−` (U+2212) typed after start-of-text or a non-word character (`p9 = [^0-9a-zA-Z\u00C0-\u017F_@\uFEFF]|^`), followed by 1–64 name chars and optionally a second word (`ht`, JS 210570); a trigger followed only by digits (`-5`, `+12`) is excluded (`hr`); a bare trigger with no query (`hn`) opens the list only in the thread-comment input. Keydown on `/(;|\+|@|-|\u2212)/` (`p$`) restarts editing. Results: up to 5 recipients + 5 other contacts (`slice(0,5)`, JS 314033, 314245). Tooltip x-offsets per trigger `p7 = {"+":9, "@":5, "-":12, ":":50, ";":16, calendar:12}` (+9 on Windows). First use shows `.ComposeAssistant-contact-onboarding-tooltip` |
| autocorrect | body | `AutocorrectSelector-tooltip`: one `.AutocorrectSelectorItem` per correction (all in `MULTI_SUGGEST` mode, else only the first), optional `.AutocorrectSelector-undo` arrow in `UNDO` mode ("Undo correction"), trailing `.AutocorrectSelector-saveSpelling` → `Learn "{word}"` (JS 210285–210325) | driven by `autocorrectSuggestionsForToken`; suppressed when an autocomplete suggestion wins (`autocompleteEnabled`) |
| calendar availability | body | `CalendarAvailability-tooltip` menu: `.CalendarAvailabilityItem` buttons (`isSelected`, `isRecurringAvailability`), optional "Booking pages" header, separators; click-outside closes | from `mod+shift+a` "Share availability" / `OpenCalendarAvailabilitySnippetAction`; commands "Insert free times and booking link", "Insert Booking Link" (aliases Calendar/Scheduling/Meeting/One-Time/One-Off/Single-Use/Recurring Link), "Create Booking Link" |

### 4.7 Attachments

| Interaction | Behavior |
|---|---|
| Attach icon / `mod+shift+u` / command "Attach" (aliases "Add Attachment") | opens native multi-file picker (`openAddAttachmentDialog`) |
| Command "Insert Image" (alias "Attach Image") | opens the hidden image-only picker; result is inserted inline |
| Drag & drop onto form | `FileDropZone` overlay while files are dragged (`dragenter` with `kind === "file"`); drop → `_onDropFiles(files, {forceAsAttachment})`: exactly one image file not dropped in the footer/attachment area → inline image (`<img class="Superhuman-inline-image" src-cid="{uuid}" style="max-width:100%;height:auto">`); otherwise attachments. Folders rejected with alert. |
| Paste file | same as single-file drop |
| Upload | `uO.A` upload objects → `attachments.upload` (`/~backend/v3/attachments.upload`); progress bar shows `uploadProgress`; draft saved with `saveAttachments:true`. Inline uploads carry `cid` + `inline:true`. |
| Remove | `.Attachment-remove` → `_onRemoveAttachment` (marks `discarded`) |
| Include original attachments | command "Include Original Attachment(s)" (aliases "Keep Attachment(s)") on replies/forwards; hint "Want to include the original attachment? Hit ⌘K → Include Original Attachment!" |
| Limits | Gmail: message size budget 25 MB (`GMAIL_ATTACHMENT_FILE_SIZE_MB: 25`, headroom 262144 bytes) → "This message is too large for Gmail. Shorten the message or remove attachments."; Outlook: 33 MB (`OUTLOOK_ATTACHMENT_FILE_SIZE_MB: 33`) → `ShowAttachmentsTooLargeAlert`. Blocked/empty/unreadable files produce the alerts in §6.4. |
| Alt text | `img[alt]` = attachment name or "Attachment" |

### 4.8 Footer buttons

| Button | Label logic | Shortcut / tooltip |
|---|---|---|
| Send | `"Done"` for snippets; `"Schedule"` when `scheduledFor` set and not unscheduled; else `"Send"`. Holding `mod+shift` on a reply sets `willSendAndDone` → `.ComposeForm-doneIcon-in` reveals ` +✓`. | `mod+enter`; tooltip `Send ⌘ enter` (+ second row `Send + Mark Done ⌘ shift enter` for replies when Send+Done setting is off; `"Send + Mark Done"` text when on). When scheduled: "Hit ⌘ enter to Schedule". Pulsating variant (`shouldPulsateComposeField`) shows "Hit ⌘ enter to Send 💌" with `.ComposeForm-breathContainer`. Snippet: `Done ⌘ enter`. |
| Send later | `"Send later"`; scheduled → `"Send: {date}"` (format by width); unscheduled-by-reply → `"Unscheduled: {name} replied"` (`.isUnscheduledSend`); Smart Send window upcoming → `SmartSendButton` (JS 274749: renders `span.smartSendText[.flourish-animate]`, the class is added for 2 s when `isSmartSendActive && showAnimation`; label "Smart Send" when the slot is not current, "Send later" when it is) | `mod+shift+l`; tooltip `Send later ⌘ shift L` + "Send at the perfect moment" / `Send when {firstName} is most likely to open` / exact date when compact |
| Remind me | `"Remind me"` (`" me"` hidden ≤430px container); set → `"Remind: {date}"` + `" if no reply"` / `"…"` by width and `isKeepOnReply` | `mod+shift+h`; tooltip `Remind me ⌘ shift H` + "Follow up on time, every time" or `{exactFriendly date}{ if no reply}` |
| Share draft | `"Share draft"` (`" draft"` hidden by `cq-hide-draft-*` container classes); snippet: `"Share with team"`; `AnimatedSlider` reflects `team-*` share status | `mod+s` (only while private); tooltip `Share Draft ⌘ S` + "Share this draft in a shared conversation." or "Include this draft in the shared conversation." + "Your drafts are private until you share them."; snippet tooltip "Your team cannot edit Snippets that you share, but they can make and edit copies." Shown when (not bundle customer or on team) and (snippet or multiplayer features and thread not sending). |
| Icons | Write with AI (`mod+j`), Share availability (`mod+shift+a`), Insert snippet (tooltip `Use Snippet Inline ;`), Attach (`Attach ⌘ shift U` + "(or drag 'n' drop files)"), Discard (`Discard ⌘ shift ,`) | icons are `size:"small"` MigratedIcons; AI/availability tooltips can be pinned (`IsPersistent`) |

Date format tiers (`_getFormatForWidth`): `compose-form-friendly` → `compose-form-compact` → `compose-form-extra-compact` → `compose-form-most-compact`, chosen from the action-pane container width with thresholds 480/600/620/641px (641 when both reminder and schedule are set); popped-out drafts use most/extra-compact. Window breakpoints `Py = {REMIND_ME_NO_DATES_SET:850, MOST_COMPACT:966, EXTRA_COMPACT:1082, COMPACT:1150}`, `Pv = {MOST_COMPACT:1150, COMPACT:99999}`. Spacing classes `extra-compact-spacing(-level-2/3/4)` are computed from devicePixelRatio ≤ 1, Send+Done, reminder/schedule presence and `innerWidth < 1760`.

### 4.9 Send pipeline (`_onSubmit`, JS 280991)

1. On keydown submit: `acceptOutstandingRecipients()` (commits typed text in To/Cc/Bcc) and `acceptOutstandingFrom()`.
2. `markDone` = `markDoneOverride` ?? `_canSendAndMarkDone(event)` (reply + Send+Done setting or `mod+shift+enter`); not for new-thread drafts.
3. Abort if changes not allowed (draft no longer editable) or an undo is in progress.
4. Validation order (each shows an alert and returns): empty subject (non-snippet, unless bypassed) → attachments too large → Bcc on referral email → invalid/empty recipients → recipient address > 325 chars (Outlook) → too many recipients (Gmail 100 / Outlook 500) → **snippet: save & return** → reminder time invalid → From not one of the user's aliases → alias needs auth (`_askToAuthAlias`) → missing-attachment phrase → unedited `.sh-placeholder` → unreplaced `{variable}`.
5. Demo account: fake send after 500ms. Otherwise `_sendDraft(markDone, viaMouse)` → `SendEmailAction` → backend `/~backend/messages/send` (+ `/~backend/messages/send/log`); observer tracks states.
6. Snippet save path: `saveDraft(…, {saveSource:"snippetSubmit"})`, navigate to the Snippets list, show hint `SNIPPET_DONE` up to 3 times (`useSnippetHintCount`).

### 4.10 Undo Send (JS 279580–279930)

- Delay mechanism: after the send request, the client calls `backend.postponeSendEmail(superhumanId, 10)` and keeps re-postponing in 10 s steps (FTUE interval 5 s, max 12 postpones); "Instant Send" calls `postponeSendEmail(…, 0)`. Cancel goes through `/~backend/messages/send/cancel`.
- States (`HkN`): `SENDING_UNDO → SENT_UNDO → SENT_NO_UNDO`; `STILL_SENDING`; `SENDING_OFFLINE`; `UNDOING → UNDONE | UNDO_FAILED`; failures `SENDING_FAILED, …_ATTACHMENT_BLOCKED, …_MESSAGE_TOO_LARGE, …_QUOTA_EXCEEDED, …_MAILBOX_FULL, …_DLP_BLOCKED, …_LARGE_ATTACHMENT, …_MISSING_ATTACHMENT`.
- Toast (`showNotification`): text `"Sending…"` / `"Scheduling…"` / `"Still sending…"` with offline fallback text; actions `Undo` (key `z`) and hidden `Instant Send ⚡` (key `mod+shift+z`, tooltip title "Send message right now", footer "Please note: you cannot undo this", `keepOnAction`). On `SENT_UNDO` the text becomes the sent text (autoHide once FTUE done). `UNDOING` → "Undoing…" (no auto-hide; compose form Send slot also shows "Undoing…"). `UNDONE` → "Sending undone." / "Scheduling undone." / "Sending undone and conversation moved to Inbox." `UNDO_FAILED` → alert "Undo Send failed due to poor internet connectivity…" (title "Sorry!", OK).
- First-time prompt `FtueUndoSendPrompt` (setting `doShowUndoSendFtue`, FTUE id `UNDO_SEND`, name "Undo Send").
- Failure alerts (title "Sorry!", action "See Message" → reopen draft): see §6.4.

### 4.11 Send Later (ScheduleCommand, JS 350980–351200)

- Opened by `mod+shift+l`, the footer button, or command "Send Later" (aliases "Schedule", "Delayed Send", "Delay Send", + "Smart Send" when feature `smart_send`). Palette prompt `"Send later"`, placeholder `"Try: 8 am, 3 days, aug 7"`, footer action `"Unschedule"` when already scheduled; replies get a dropdown `regardless` / `if no reply` (default `IF_NO_REPLY` → `abortOnReply`).
- Default suggestions: before 04:00 → `this morning` (08:00), `this afternoon` (13:00); otherwise `tomorrow morning` (08:00), `tomorrow afternoon` (13:00); not Sunday → `Monday morning` (08:00); `last used` prepended from `settings.previousSchedule` if in the future and distinct; Smart Send rows (`title "Smart Send"`, description recipient name/email; `sendImmediately` when the window is now → side title `"Send now"`). Hidden suggestions matched by query: `a few hours` (+4h, rounded), `later today`/`later`, and when scheduled `now`, `immediately`. Free text parsed by `TimeSuggest` with defaults `kiM = {HOURS: 8, MINUTES: 0, SECONDS: 0, MILLISECONDS: 0}` (JS 127451) — a bare date resolves to 08:00. Side title = `exactFriendlyCompact(time).toUpperCase()`; sentinel dates show `¯\_(ツ)_/¯`.
- On complete: `_updateDraft({scheduledFor, abortOnReply, schedulingDetails})`, save, start `_setUnscheduleDraftTimer` (when the time passes: unschedule + toast "Selected time has passed. Please pick a new time to send."), optional `scheduledSmartSendRecipient`. Picking an unscheduled draft's time first runs `UndoSendAction`. `sendImmediately` → `_onSubmit` right away.
- Smart Send data from `/~backend/v3/smartsend.getTimeRange`; `hasUpcomingSmartSendWindow` drives the animated "Smart Send" footer label.

### 4.12 Remind me

`mod+shift+h` / footer → `ToggleCommandAction(Reminder, {draft, onComplete})` → `updateReminder(reminder)` or `reminderRemoved`. Reminder appears as `"Remind: {date} if no reply"`; `isKeepOnReply` reminders omit the suffix. "Remove Reminder" command available when set. Automatic reminders created <1 s ago trigger `showReminderFlourish` (`flourish-animate-simple`). Sending with a reminder before the scheduled time → alert "Temporal anomaly…".

### 4.13 Pop out / pop in / close

| Action | Trigger | Behavior |
|---|---|---|
| Pop Out Draft | `mod+shift+p`, header `popAction` icon, command (aliases "Pop-out", "Popout") | save draft (`autosave`, `updateOutputs`), `keepEmptyDraft=true`, `PopOutDraft(threadId, messageId, draftId)`: sets tree `poppedOutDraft {threadId,messageId,draftId}` + sessionStorage `POPPED_OUT_DRAFT`, `composeState.preventAutoFocus=false`, focus region `POP_OUT_COMPOSE_FORM`; if the thread was a single-draft thread, navigates back. Click shows hint "Next time, hit ⌘ shift P to pop out your draft!" |
| Pop In Draft | same key/icon while popped out | `PopInDraft(draftId, threadId, messageId)`; hint "…to pop in your draft!" |
| Pop Out Draft & Search | `mod+/`, header tooltip row "Pop Out & Search ⌘ /" | pops out with `finalFocus: SEARCH_BAR` and opens search with empty query |
| Close | `esc` in popped-out form, header `close` icon (tooltip `Close esc`) | `ClosePoppedOutDraft`; hint "Next time, hit esc to instantly close your draft!" |
| Toggle focus | `mod+d` | cycles app focus between the popped-out draft and the main UI (hints `POP_FOCUS_IN/OUT`: "hit ⌘ D to instantly move to/from your draft!") |
| Layout | `html.hasPoppedOutDraft` shrinks root font-size (17→13, 15→11, 13.5→10 px) and narrows thread/content panes (`.hasPoppedOutDraft .layout-ThreadPane`, CSS 27910); `ComposePaneView` becomes visible. A `POP_OUT` hint is stored at `drafts.{id}.hint` when compose opens in the thread pane and is cleared on first recipient input. |

### 4.14 Escape & discard semantics

| Context | Esc behavior |
|---|---|
| Compose region (`esc`, and backtick when `enableBacktickAsEscape`) | if sensitivity dropdown open → swallow; else: focus region → `COMPOSE_FORM`, close compose assistant, cancel From dropdown, **discard the draft if `isUnmodified(autoBcc)`** (empty body & subject & name, Bcc only auto-Bcc, same fingerprint) and AI prompt not open; then `EscapeComposeForm`: new-thread draft (not compose-escape) → `NavigateBack`; reply whose previous region was the action pane → focus action pane; popped-out → `ClosePoppedOutDraft`; otherwise `FocusMessage(messageId)` (collapses focus back to the message) |
| RecipientList | see §4.3 |
| TextFormatter / link input / color picker / AI prompt | close the sub-formatter, collapse selection, refocus compose (`_focusComposeForm`) |
| Quoting toggle | focus body |
| Discard | `mod+shift+,` or `mod+shift+.` (`discardShortcuts`), Discard icon, command "Discard Draft": snippets with unsaved edits confirm (`Discard changes?` / `Your changes will not be saved.` / `Discard` / `Cancel`); otherwise immediate `DiscardDraftAction({draft, showNotification:true})` |
| Unmount / navigate away (`cleanUpCurrentDraft`) | unmodified draft → discarded silently (unless `keepEmptyDraft` or snippet with saved changes); modified → saved (`autosave`) |

### 4.15 Draft persistence

- `_saveDraftAsync()` throttles `saveDraft` to once per **1000 ms** per draft operation (`throttleForOperation("saveDraft", 1e3)`); called from every field change (`onRecipientsChange`, `onSubjectChange`, `onBodyChange`, From change) and after attachment pre-processing.
- Explicit saves (`saveSource: "autosave"`, `updateOutputs: true`) on pop out/in, schedule, reminder, sensitivity change, AI accept, include-attachments.
- `saveDraft` persists through the thread presenter (`presenter.saveDraft(draft, {saveAttachments, updateOutputs})`) which enqueues a local modifier and syncs to the provider via the background worker; failure → toast `"Sorry! Failed to save draft."` (type error). Dirty flag reset on save; snippets also record `settings.snippetsLastUsed/{id}`.
- First edit per session logs `log.draft` with `log_action: EDIT`; AI-generated drafts edited by the user are relabeled (`markAIDraftAsEdited`).
- Cursor position saved before pop-out (`_saveCursorPosition`) and restored via `composeState.bodyCursorPosition` ("end" supported).

### 4.16 Focus & tab order

`tabIndex`: snippet name 1 · collapsed header 1 · To 1 · Cc 2 · Bcc 3 · From 4 · Subject 5 · Body 6 · Send 7 · Send later 8 · Remind me 9 · Share draft 10 · AI icon 10 · Share availability 10 · Snippet 11 · Attach 12 · Discard 13 · header buttons 14+ (reverse order so the first button is reached last). Focus regions: `COMPOSE_FORM`, `POP_OUT_COMPOSE_FORM`, `RECIPIENT_LIST-{draftId}-{list}`, `TEXT-FORMATTER-LINK-INPUT-{draftId}`, `TEXT-FORMATTER-COLOR-{draftId}`, `TEXT-FORMATTER-AI-PROMPT-{draftId}`. `activeField` (enum `TO, FROM, CC, BCC, SUBJECT, BODY, QUOTING_START, SEND, SEND_LATER, REMIND_ME, SNIPPET_NAME, ATTACH, DISCARD, SHARE_DRAFT, EXPAND_RECIPIENTS, REPLY_COLLAPSED_HEADER, POP_ACTION, SENSITIVITY_SELECTOR`) is mirrored to the tree on focus/click and re-applied on update unless `preventAutoFocus`. Shift+Tab from To/body (not inside a list, not auto-draft) jumps to the last Auto-Response chip if present; Tab from the first header button jumps to the first chip. Enter on focusable non-inputs clicks them (`_clickOnEnter`); `mod+enter` bubbles to the shortcut registry.

### 4.17 Share Draft & team features

- `mod+s` (when status is `private`) / footer toggle → `ShareDraftAction(thread, draft, undefined, {source, location})`; endpoints `drafts.share` / `drafts.unshare`. Statuses: `private`, `team-*` (e.g. `team-shared`). Collapsed header label becomes "Shared Draft"; `DraftShareStatus` row appears when the thread is shared. First share on an unshared thread opens the `SHARE_DRAFT` dialog; unsharing a draft-only thread confirms `Stop sharing this draft & conversation?` / "Added participants will lose access to the shared draft and any comments. Future messages will not be shared." → `Stop sharing` / `Cancel`; toasts `Draft shared.` / `Draft and conversation shared.` / `Stopped sharing draft.` (JS 275136–275185).
- Risky sub-thread banner (reply recipients changed on a shared thread): "Recipients have changed, but this message will still be shared. Check before sending sensitive information."
- Comment: `mod+shift+m` / `mod+alt+m` focuses the thread comment input (multiplayer).
- Sensitivity labels (Microsoft): dropdown in header; `Sensitivity: {name|None}` tooltip; last item `None` ("Remove sensitivity label"); collapses to icon-only when the header is crowded (`_updateComposeHeaderDisplayMode` measures widths; recipient list gets an inline `margin-right`). Command "Set Sensitivity Label".

### 4.18 Signatures

- Signature is part of the body (`.sh-signature`); switching From calls `draft.switchSignature(viewState, alias)` (Microsoft: error "Switch signatures not supported for microsoft."). Settings `includeSignatureOnReplies` (default **true**: read as `void 0 === v || v`, JS 330766; seeded `!0` at JS 259274) and `skipSuperhumanSignature`.
- Google accounts: read-only mirror of the Gmail signature per alias (`GoogleSignatureSettings` dialog header "Signatures", "Signature for:" alias dropdown). Microsoft accounts: in-app editable signature dialog `MicrosoftSignatureSettings` (see §3.14): header "Signature", subheader "Your signature will be automatically included in all messages.", a 164px Squire editor (placeholder "Paste your signature here", formatting toolbar disabled, paste logged via `log.signature_editor_paste`), the "Include signature on replies and forwards" and "Sent via Superhuman" checkboxes, `Cancel` / `Save` (`SaveMicrosoftSignature`, settings `microsoftSignature`, `signatures`).
- "Sent via Superhuman" footer HTML: `<div style="clear:both">Sent via <a href="https://superhuman.com/refer/{referralCode}?utm_medium=signature&utm_source=product" target="_blank">Superhuman</a></div>` (bundle customers / no code: `https://superhuman.com/products/mail`). Org-level toggle `"Sent with Superhuman"` exists in team settings.

### 4.19 Write with AI

Entry points: `mod+j` (body keydown handler + command "Write with AI", alias "Superhuman AI"), footer AI icon, TextFormatter button(s), placeholder hint, `composeState.openAIPrompt=true` (from thread-pane command). Flow: `TextFormatter.showAIPrompt({source})` → `subformatter="invokingAI"` (selection faked/highlighted, tables expanded), tooltip becomes full-width `.TextFormatter-invokingAI`; `AIPrompt` streams into an AI marker (`data-ai-marker` / `data-ai-marker-complete`); accept → inserts sanitized HTML (or plain text) at the selection, fills empty subject, `draft.markAsAIGenerated()`, saves (`autosave`), resets state; cancel/click-outside → `_aiAcceptWithVariant("click_outside")`. Backend: `ai.compose`, `ai.composeEdit`, `ai.composeAgentic`, `ai.analyzeWritingStyle`, `ai.semanticSearchProxy.*` warm-up; enablement `ai.enable` / `ai.disable` via `ConfirmAIEnabled`. Feedback dialog `AI_COMPOSE_FEEDBACK` ("Thank you for your feedback!", checkbox "Share this conversation's contents with Superhuman", input "Anything else we should know?"). Post-generation action buttons (`TD`, JS 237755): `Accept`, `Retry`, `Improve writing`, `Fix spelling and grammar` (hidden when the draft was AI-written), `Shorten`, `Lengthen`, `Simplify`, `Rewrite in my voice` (only with a style guide). Auto-draft "respond" flow over an edited draft confirms `Replace draft content?` / "This action will delete your changes. Do you want to proceed?" → `Continue` (JS 322548).

---

## 5. Data & API

### 5.1 Draft model (client, JS 130240–130520)

| Field | Type | Notes |
|---|---|---|
| `id`, `threadId` | string | draft ids are message ids (`TU.A.isDraftId`) |
| `action` | enum §4.1 | |
| `to`, `cc`, `bcc` | `Contact[]` (`{name, email, raw?}`) | `getFieldRecipients("to"|"cc"|"bcc")`, `getAllRecipients()` |
| `from` | `Contact` (alias) | must match `user.getAliasByEmail` to send |
| `subject`, `body` (HTML), `name` (snippet) | string | `getSubject()`, `getBody()` |
| `attachments` | `[{uuid, name, cid?, inline, createdAt, size…}]` | `getAttachments()` excludes discarded; `getInlineImages()`; `getNonInlineAttachments()` |
| `inReplyTo`, `inReplyToRfc822Id`, `references[]` | | |
| `scheduledFor` (Date|null), `abortOnReply`, `schedulingDetails {scheduledSendTime, smartSendSuggestedTimeSlot}`, `scheduledSmartSendRecipient`, `overrideUnschedule` | | Send Later |
| `reminder` | `{triggerAt, isKeepOnReply, attributes.isAutomatic, clientCreatedAt}` | Remind me |
| `sharing`, `labelIds` (`AUTO_DRAFT`), `attributes.fingerprint`, `attributes.autoDraftKind`, `quotedContent`, `quotedContentInlined`, `date`, `dirty` | | |

### 5.2 Backend endpoints touched

| Endpoint | Use |
|---|---|
| `/~backend/messages/send`, `/~backend/messages/send/log`, `/~backend/messages/send/cancel` | send, send-log entries ("postpone"), Undo Send cancel; postpone via `backend.postponeSendEmail(superhumanId, seconds)` |
| `/~backend/v3/attachments.upload` | attachment & inline image upload |
| `/~backend/v3/drafts.share`, `/~backend/v3/drafts.unshare`, `/~backend/v3/drafts.modifyLabels` | shared drafts, AI-draft labels |
| `/~backend/v3/smartsend.getTimeRange` | Smart Send windows per recipient |
| `/~backend/v3/ai.compose`, `ai.composeEdit`, `ai.composeAgentic`, `ai.analyzeWritingStyle`, `ai.enable`, `ai.disable`, `ai.semanticSearchProxy.user` | Write with AI |
| `/~backend/aliases`, `/~backend/credentials/google/alias`, `/~backend/v3/users.refreshAliases` | From aliases / alias auth (`_askToAuthAlias`) |
| `/~backend/v3/calendarAvailability.create` | Share availability snippet |
| `/~backend/v3/autoDrafts.previewEAScheduling` | auto-draft scheduling preview |

Drafts themselves sync through the provider (Gmail/Outlook) via the background worker's modifier queue (`saveDraft`, `addAttachments`, `saveAttachments`, `setAppliedSnippet`); local storage is the `threads` table (`json`, `superhuman_data`) in the SQLite worker. Settings keys used here: `autoBcc`, `sendAndDone`, `previousSchedule`, `excludedContacts/{email}`, `snippetsLastUsed/{id}`, `useSnippetHintCount`, `includeSignatureOnReplies`, `skipSuperhumanSignature`, `doShowUndoSendFtue`, `enableBacktickAsEscape`, `referralCode`.

### 5.3 View-state tree paths

`drafts.{id}.draft`, `drafts.{id}.composeState.*`, `drafts.{id}.hint`, `poppedOutDraft {threadId,messageId,draftId}`, `hasPoppedOutDraft` (derived), `threadPane.messageId`, `threadPane.composeUiEntrypoint`, `focus.region`, `sensitivityLabels`, `userAliases`, `teamStatus.isCurrentAccountOnTeam`, `notification.network.online`.

---

## 6. Strings (exact)

### 6.1 Compose form
`To` · `Cc` · `Bcc` · `From` · `Subject` · `Enter description` · `Enter content` · `Say hello` · `Tip: Hit ⌘J for AI` / `Tip: Hit Ctrl+J for AI` · `Write a note` · `Note to self` · `Draft` · `Shared Draft` · `Auto Draft` · ` to ` · `…` · `Send` · `Schedule` · `Done` · `Undoing…` · `Send later` · `Send: ` · `Unscheduled: {name} replied` · `Smart Send` · `Remind` + ` me` · `Remind: ` · ` if no reply` · `Add To, Cc, Bcc, Subject…` · `Share` + ` draft` · `Share` + ` with team` · `Recipients have changed, but this message will still be shared. Check before sending sensitive information.` · `After sending, this message will be added to the shared conversation.` · `& the shared conversation` · `use default` (rendered as `"use default"`) · `Sensitivity: {name}` / `Sensitivity: None` · `None` · `Remove sensitivity label` · `This email has external recipients.` · `Removed {email}.` · `Undo` · `Remove Suggestion`

### 6.2 Tooltips (KeyCode rows)
`Send ⌘ enter` · `Send + Mark Done ⌘ enter` / `⌘ shift enter` · `Done ⌘ enter` · `Hit ⌘ enter to Schedule` · `Hit ⌘ enter to Send 💌` · `Send later ⌘ shift L` + `Send at the perfect moment` / `Send when {name} is most likely to open` · `Remind me ⌘ shift H` + `Follow up on time, every time` · `Share Draft ⌘ S` + `Share this draft in a shared conversation.` / `Include this draft in the shared conversation.` + `Your drafts are private until you share them.` · `Your team cannot edit Snippets that you share, but they can make and edit copies.` · `Use Snippet Inline ;` · `Attach ⌘ shift U` + `(or drag 'n' drop files)` · `Discard ⌘ shift ,` · `Pop Out ⌘ shift P` / `Pop In ⌘ shift P` + `Pop Out & Search ⌘ /` · `Close esc` · `To ⌘ shift O` · `Cc ⌘ shift C` · `Bcc ⌘ shift B` · `From ⌘ shift F` · `Subject ⌘ shift S`

### 6.3 Accessibility labels / icons
`Write with AI` · `Share availability` · `Insert snippet` · `Attach file` (Attach icon, JS 239039) · `Discard draft` · `Expand recipients` · `Pop out draft` · `Pop in draft` · `Close` · `External recipients` · `checkmark` · `Bold` · `Italic` · `Underline` · `Strikethrough` · `Insert link` · `Numbered list` · `Bulleted list` · `Block quote` · `Remove link` · `Download` · `Thumbs up` · `Thumbs down` · `View sources` · `Undo correction` · `Close example`

### 6.4 Alerts (title → text → actions)
- `Almost there…` → `Your message doesn't have a subject.` → `Send anyway`/`Schedule anyway`, `Cancel`
- `Almost there…` → `Please add at least one recipient.` / `Please double-check the email addresses you entered.`
- `Almost there…` → `You wrote "{phrase}", and there are no attachments.` → `Send anyway`, `Cancel` (phrases: "see attached", "is/are attached", "attached … find", "attached to this email", "I'm attaching", "I've attached", "I attach(ed)", "find … attached/included", "the attached", "(attached)")
- `One last thing…` → `You wrote "{variable}", and it hasn't been replaced.` → `Send anyway`, `Cancel`
- `One last thing…` → `This message includes a placeholder that hasn't been filled in: "{text}"` → `Go back`, `Send anyway`
- `Almost there…` → `To send a referral, please move your recipient's email address to the "To:" field.` → `OK`
- `Temporal anomaly…` → `We can't set a reminder before the send time.\nPlease update either setting and try again.` / `We can't yet set reminders in the past.\nPlease update the reminder and try again.` → `OK`
- (no title) → `Sorry, you can't send from this address.\n\nPlease change the from address and try again.` → `OK` (expands From)
- `The email address "{20 chars}…" is too long.` · `Gmail can only send to 100 recipients at once.\nPlease remove at least {n} recipient(s).` (Microsoft: 500)
- `This message is too large for Gmail. Shorten the message or remove attachments.`
- `We can't yet attach folders. You can try attaching a compressed archive of the folder.`
- `"{name}" has been blocked for security reasons.` / `{n} files have been blocked for security reasons.` / `{n} files have been blocked for security reasons or because they had no content.`
- `File could not be opened…` → `"{name}" could not be opened.\n\nThis can happen if you attach a file while it is being saved. Please try again.` (plural: `Some files could not be opened…` / `{n} files could not be opened.`)
- `File is empty…` → `"{name}" has no content.\n\n…` (plural `Some files are empty…` / `Some of these files have no content.`)
- `Discard changes?` → `Your changes will not be saved.` → `Discard`, `Cancel`
- `Sorry!` → `Sending failed. Please check your connection and try again shortly.` / `Sending failed. You have hit the {Gmail|Outlook} limit for sending email.` / `Your message failed to send because your Outlook account is full. Please make some space and try again.` / `Message failed to send because an attachment was blocked by {service}.` / `Your message was blocked by Google Data Loss Prevention. This can happen if your message contains sensitive information like credit card or Social Security numbers.\nPlease try removing any such content and sending again. If this does not help, please contact your IT team.` / `Message failed to send because it was too large.` / `Message failed to send because some attachments failed to upload.` / `Your message failed to send because some attachments failed to upload.\n\nPlease delete them, re-upload, and try sending again.` → `See Message`
- `Sorry!` → `Undo Send failed due to poor internet connectivity…` → `OK`
- `Are you sure?` → `You get a free month of Superhuman Mail for everyone who joins through your signature! \n \n Do you still want to remove "Sent via Superhuman" from your signature?` → `I'm Sure`, `Go Back`

### 6.5 Toasts
`Sending…` · `Scheduling…` · `Still sending…` · `Undoing…` · `Sending undone.` · `Scheduling undone.` · `Sending undone and conversation moved to Inbox.` · `Instant Send ⚡` (Mac; `Instant Send` elsewhere) + tooltip `Send message right now` / `Please note: you cannot undo this` · `Sorry! Failed to save draft.` · `Sorry! Failed to discard draft.` · `Selected time has passed. Please pick a new time to send.` · `We encountered an error while pasting. Please copy your content again and try once more.` · sent-state texts (JS 279950–279965): `Message scheduled.` · `Message will schedule when online.` · `Message will send when online.` · `Reply will send when online.` · `Message will forward when online.` · discard (JS 277157): `Draft discarded.` · `Snippet discarded.` · `{n} drafts discarded.` · `{n} Snippets discarded.` · mark-done (JS 278658): `Marked as Done.` · `Marked as done, draft discarded.` · `Marked as done, drafts discarded.` · sharing: `Draft shared.` · `Draft and conversation shared.` · `Stopped sharing draft.` · clipboard commands on a draft (JS 206519–206525): `Recipients copied to clipboard.` · `Subject copied to clipboard.` · `Attachments copied to clipboard. Hit ⌘ V in a draft to paste them.` · snippets: `Sorry! This Snippet is still sharing and can't be edited, try again later.` · `You currently have no Snippets.`

### 6.6 Hint tooltips (text, [keys], text)
`Next time, hit [⌘ shift P] to pop out your draft!` · `…to pop in your draft!` · `Next time, hit [esc] to instantly close your draft!` · `Tip: hit [⌘ shift P] to pop out your draft!` · `Next time, hit [⌘ D] to instantly move from/to your draft!` · `Next time, hit [C] to compose instantly!` · `Next time, hit [⌘ O] to instantly change color!` · `Next time, hit [⌘ shift 7] to instantly toggle a numbered list!` · `…[⌘ shift 8]… bullet list!` · `…[⌘ shift 9]… quote!` · `Next time, hit [⌘ K] to instantly set a link!` · `…to instantly remove a link!` · `Next time, just select text and hit [⌘ V] to instantly set a link!` · `Want to include the original attachment(s)?  Hit [⌘ K] → Include Original Attachment(s)!` · `Next time, just type [;] to use a Snippet inline!` · `Careful, you were on BCC! Reply instead of Reply All? [esc R]` · `Next time, hit [⌘ shift I] on an intro to instantly start a response.`

### 6.7 Send later palette
`Send later` (prompt) · `Try: 8 am, 3 days, aug 7` · `Unschedule` · `regardless` · `if no reply` · `this morning` · `this afternoon` · `tomorrow morning` · `tomorrow afternoon` · `Monday morning` · `last used` · `a few hours` · `later today` · `later` · `now` · `immediately` · `Send now` · `Smart Send` · `¯\_(ツ)_/¯`

### 6.8 Commands (title → key → aliases)
`Send` (`Save Snippet` for snippets) → `mod+enter` → `Ship It` · `Send & Mark Done` → `mod+shift+enter` → `Send and Mark Done`, `Send + Mark Done` · `Send Later` → `mod+shift+l` → `Schedule`, `Delayed Send`, `Delay Send`, `Smart Send` · `Remind Me` → `mod+shift+h` → `Add Reminder`, `Snooze`, `Boomerang` · `Remove Reminder` · `Attach` → `mod+shift+u` → `Add Attachment` · `Insert Image` → `Attach Image` · `Use Snippet` → `mod+;` → `Insert Snippet`, `Use Template`, `Insert Template`, `Insert Canned Response` · `Use Emoji` → `Insert Emoji` · `Write with AI` → `mod+j` → `Superhuman AI` · `Instant Intro` → `mod+shift+i` → `To BCC`, `Instant Introduction`, `Move sender to BCC` · `Include Original Attachment(s)` → `Keep Attachment(s)` · `Pop Out Draft` / `Pop In Draft` → `mod+shift+p` → `Pop-out`, `Popout` / `Pop-in`, `Popin` · `Pop Out Draft & Search` / `Search` → `mod+/` · `Share Draft` / `Unshare Draft` → `mod+s` · `Give Feedback on Auto Draft` · `Set Sensitivity Label` · `Change To/CC/BCC/From/Subject` → `mod+shift+o/c/b/f/s` → `Add CC`, `Add BCC`, `Change Alias(es)`, `Edit Subject` · `Remove External Recipients` · `Remove Internal Recipients` · `Comment` → `mod+shift+m`, `mod+alt+m` → `Team Comment` · `Share availability` → `mod+shift+a` · `Compose` → `c` · `Pop Out Compose` → `shift+c` · `Label` (`l`), `Remove from Label` (`y`), `Remove all Labels` (`shift+y`) in thread region

### 6.9 Snippets / signatures
`Shortcuts` · `Navigation` · `Actions` · `Next Snippet` (J) · `Previous Snippet` (K) · `Select Snippet` (X) · `Clear Selection` (esc) · `Discard Snippet` (#) · `Enable read statuses to see open rates.` · `{n} out of {m} messages sent with this snippet were opened.` / `…were replied to.` · `Tips` · `Instantly insert phrases, paragraphs, \n or whole emails. Type less, do more!` · `Create Snippet` (`c`) · `Use Snippet Inline` (`;`) · `Use Snippet` (`⌘ ;`) · `You can include these variables:` `{first_name} {last_name} {full_name} {sender_first_name} {sender_last_name} {sender_full_name}` · `You can even include custom placeholders, and we'll warn you if you forget to fill them!` `{your_placeholder}` · `Modified` · `Last Sent` · `Author` · `--` · `Me` · `To create a Snippet, hit ⌘ K → "Snippets"` · `Signatures` · `Signature for:` · `To edit this signature, please visit Gmail settings and then reload Superhuman.` · `To add a signature, please visit Gmail settings and then reload.` · `Include signature on replies and forwards` · `Include "Sent via Superhuman"` · `Get a free month of Superhuman Mail for everyone who joins through your signature!` · `Sent via Superhuman` · `Signature` · `Your signature will be automatically included in all messages.` · `Paste your signature here` · `Cancel` · `Save`

### 6.10 Formatting / AI / assistants
`Paste or type a link` · `No color` · `Lava Red` · `Irascible Orange` · `Seafoam Green` · `Conscientious Blue` · `Pretty In Pink` · `shift` · `Improve Writing` · `Edit` · `Sources` · `Share feedback on AI response` · `Writing…` · `Thinking` · `Searching emails` · `Accept` · `Retry` · `Improve writing` · `Fix spelling and grammar` · `Shorten` · `Lengthen` · `Simplify` · `Rewrite in my voice` · `Example:` · `Hit Shift+Enter to add a new line` · `Thank you for your feedback!` · `Share this conversation's contents with Superhuman` · `Anything else we should know?` · `Replace draft content?` / `This action will delete your changes. Do you want to proceed?` / `Continue` · `Drop files here` · `Learn "{word}"` · `No emoji found` · `Booking pages` · `Insert free times and booking link` · `You can @mention anyone, including people who don't use Superhuman. They can then comment on this conversation — no account required!`

---

## 7. Implementation notes for the clone

1. **Editor**: use Squire (MIT) inside an open shadow root (`Shadowbox`) as Superhuman does on Chromium, with the `<iframe class="Sandbox">` path only as a fallback for engines without `ShadowRoot.getSelection`; inject the three editor stylesheets (`email.scss`, `editor_inner.scss`, `email_vanilla.scss`) into the root and use 14px/24px body typography; its API surface used here is `bold/removeBold`, `italic`, `underline`, `strikethrough`, `hasFormat(tag)`, `makeLink(url, attrs)`, `removeLink`, `toggleList("ol"|"ul")` (Superhuman patches Squire; implement `toggleList`/`toggleBlockQuote` as wrappers around `makeOrderedList/removeList`, `increaseQuoteLevel/decreaseQuoteLevel`), `getSelection/setSelection/getRange`, `getSelectedText`, `insertHTML/insertPlainText`, `modifyDocument`, `getHTML/setHTML`, `moveCursorToEnd/Start`, `getFontInfo`, `transform({tag, attributes})` (= `changeFormat`), `getUndoStackLength`, `addEventListener("undo"|"redo"|"select"|"input")`. Colors are applied via `<span class="colour" style="color: rgb(...) !important">`.
2. **Positioning primitives**: `HoverTrigger` + `Tooltip` (tether-style `attachment/targetAttachment/offset/constraints`) and `Tethered` for the autocomplete list; `SimpleBar` for custom scrollbars; `FocusRegion` (`mO`) for keyboard regions. Implement a `RegionalShortcuts` registry so shortcuts are scoped by focus region (compose form, popout, recipient list, link input, AI prompt, color picker).
3. **State**: keep `composeState` per draft in a global store (Baobab-like) so the pop-out window, thread pane and command palette share it; derive `hasPoppedOutDraft` from `poppedOutDraft.draftId` and toggle `html.hasPoppedOutDraft`.
4. **Autosave**: throttle to 1 s per draft; always flush on pop out/in, schedule, reminder, attachment add/remove, unmount; discard pristine drafts on close.
5. **Undo Send**: model it as server-side postponement (10 s steps) if you own the backend, or as a local delayed send with a 10 s timer for a personal clone; keep the toast API (`actions: [{name, key, perform, hidden, keepOnAction}]`).
6. **Container queries**: the footer uses `@container compose-form-action-pane (max-width: …)`; set `container: compose-form-action-pane / inline-size` on `.ComposeForm-actionPane`.
7. **Legacy vs token styles**: implement the token (`.Theme-light`/`.Theme-dark`) branch; the "legacy" values are listed only to resolve colors where the token spec lacks an entry. Many selectors use `[fill*=red]`/`[stroke*=red]` recoloring of inline SVGs — simpler to use `currentColor` icons in the clone.
8. **Accessibility**: keep the exact `tabIndex` ladder (§4.16) and `accessibilityLabel`s (§6.3); Enter activates focused pseudo-buttons.
9. **Recipient parsing**: `Contact.parseContact` must handle `Name <email>`, bare emails, `mailto:`; `splitPastedEmails` splits on commas/semicolons/newlines while respecting quoted names.
10. **Validation order** in §4.9 is user-visible (which alert appears first) — preserve it.

---

## 8. Open questions

Resolved in the review pass (see §Review log for sources): 1 (`.TextFormatter` row rules), 2 (`FileDropZone::after` copy and the `CX` table), 3 (mention triggers), 4 (`mod+shift+0` is a calendar binding), 5 (editor stylesheets / body typography; the editor is a shadow root, not an iframe, on Chromium), 6 (`kiM` defaults), 7 (Microsoft signature dialog; `includeSignatureOnReplies` default true), 8-partial (`SmartSendButton` has no CSS of its own — it renders `.smartSendText.flourish-animate`).

Still open:

1. The `compose-form-friendly/compact/extra-compact/most-compact` `DateTime` format outputs live in the date-formatting module (`uJ.Ay.composeForm*`, JS 209918–209921) and were not expanded here.
2. `AnimatedSlider` SVG geometry (knob/track paths) — only the fill rules (`g g g:nth-child(1|2) path`) were captured.
3. Undo-send window as experienced by the user: the client postpones in 10 s units (5 s FTUE interval, 12 postpones in the follow-up-reminder hint loop); whether the backend caps the total window is not visible in the client bundle.
4. `.ComposeForm-footer-spacing`, `.SnippetSelectorList-dialog`, `.SnippetSelectorList-dropdown-selector` have CSS but no JS reference in this build — probably dead; confirm before cloning.
5. `editor_inner.scss` rules for `.ShadowBody.SemanticInput` (12px/24px, 20px in sidebar) and `.Editor-threadComment` are shared with the AI prompt / comment editors; their full set was not transcribed.

## Review log

Reviewed against `_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` (JS) and `web_style.page.css` (CSS), plus `index/css_classes.txt`, `index/ui_strings.txt`, `index/key_combos.txt`.

### Claims checked (48)

| # | Claim | Source | Result |
|---|---|---|---|
| 1 | `.ComposeForm` max-height `calc(100vh - 120px)` (= 20·4+8+16+16) | CSS 30963 | OK |
| 2 | `.ComposeForm.isReply` `min-height:162px; max-height: 100vh−116px` | CSS 30939–30942 | OK |
| 3 | `.ComposeForm.standAlone` `padding-top:2px; min-height:178px` | CSS 30957–30960 | OK |
| 4 | `.ComposeForm-header` 300/40px, margin `-12px -8px -4px -8px`, padding `4px 8px` | CSS 32010–32018 | OK |
| 5 | `.ComposeForm-footerPushDown` 196px / reply 32px | CSS 31991–32003 | OK |
| 6 | `.ComposeForm-line` `#ededed`, dark `#5f6165` | CSS 31369, 31385 | OK |
| 7 | `.ComposeForm-actionPane` margins + `container: compose-form-action-pane/inline-size` | CSS 31280 | OK |
| 8 | `.Recipient` padding/radius/transition; `.isInvalid` `#ef8e8e` | CSS 26100–26200 | OK |
| 9 | `.DropCursor` 2px × 1.5em `#6fbeea` | CSS 26250 | OK |
| 10 | `.ContactSelectorList` `z-index:2000; padding:11px 0; margin:7px -1px -1px -1px` | CSS 22670–22692 | OK |
| 11 | `.ContactSelectorItem-name` `min-width:165px; max-width:450px` | CSS 22174 | OK |
| 12 | `.ComposeForm-subject` `padding-top:14px; top:2px` | CSS 31135, 31155–31163 | OK (an earlier rule sets `top:3px`, overridden) |
| 13 | `.ComposeForm-snippet-name` `absolute; padding-top:16px; margin-top:-44px` | CSS 31190 | OK |
| 14 | `.TextFormatter` row rules "not found", inferred `gap:3px` | CSS 101805 | **WRONG** — `display:flex; z-index:10; gap:7px; word-break:break-word` |
| 15 | `.TextFormatter-button` 26×26, radius 3, bg `hsla(0,0%,100%,.15)`, opacity .6 | CSS 101828–101960 | OK |
| 16 | `.TextFormatter-input-link` `width:200px; padding:3px 8px 0` | CSS 102329 | OK |
| 17 | `.Attachment` 120–154.16px, `::after padding-top:66.67%` | CSS 26870–26920 | OK |
| 18 | Attachment file-type colors | CSS 27159–27181 | OK |
| 19 | `.SnippetSelector-tooltip` min-width 400px etc. | CSS 105033 | OK |
| 20 | `.SnippetPane` `padding:32px 2rem`, `top:1px` | CSS 217571–217595 | OK |
| 21 | `.AIPrompt-form` `max-height:120px; min-height:24px; gap:8px` | CSS 101185+ | OK |
| 22 | `.ComposeForm-icons` `gap:24px` (legacy 30) | CSS 31400+ | OK |
| 23 | `.ComposeFormButtons` `top:-4px; right:-8px`; expanded `-2px` (legacy 3) | CSS 29261–29288 | OK |
| 24 | `.ComposePaneView-compose-form-container` margins/padding/shadow | CSS 146340 | OK |
| 25 | `html.hasPoppedOutDraft` font sizes 13/11/10 | CSS 27660–27712 | **Incomplete** — also `≤1152px: 10px` (base 12px); added |
| 26 | Undo Send: 10 s postpones, 5 s FTUE interval, 12 max | JS 279529, 279622, 279888 | OK |
| 27 | `throttleForOperation("saveDraft", 1e3)` | JS 282561 | OK |
| 28 | 25 MB Gmail / 33 MB Outlook / 325-char Outlook address | JS 127638–127644 | OK |
| 29 | Placeholders "Enter content", "Write a note", "Tip: Hit ⌘J for AI", "Say hello", "Enter description", "Paste or type a link" | JS 276251–276360, 309196 | OK |
| 30 | `recipientListAutoCompleteAsync({limit:5})`, 10 s timeout | JS 274344–274356 | OK |
| 31 | `Py`/`Pv` breakpoints 850/966/1082/1150, 1150/99999 | JS 275524–275533 | OK |
| 32 | Color palette `Wu` names/values/`isImportant` | JS 308558–308582 | OK |
| 33 | `_getFormatForWidth` thresholds 480/600/620/641 | JS 276212 | OK |
| 34 | Collapsed header caps names at 15 | JS 242155 | OK |
| 35 | Emoji results 8 / 5 | JS 314044 | OK |
| 36 | Header buttons tabIndex 14+ reversed | JS 276388, 240575–240591 | OK |
| 37 | Autocomplete Tethered offset `"2 10"` | JS 274612 | OK |
| 38 | `discardShortcuts = ["mod+shift+,", "mod+shift+."]`; `mod+shift+u`, `mod+;`, `mod+shift+p`, `mod+/`, `mod+o`, `mod+d` | JS 138918, 281454–281763, 431423 | OK |
| 39 | `.ComposePaneView` absolute/z-index 3/visibility toggle | CSS 146307–146331 | OK |
| 40 | `.ComposeForm .AttachmentList {margin:4px 0 4px 4px}`; `.Attachment` bg token | CSS 27446, 26895 | OK |
| 41 | `.AnimatedSlider` box + ≤825px block layout | CSS 26581–26610 | OK |
| 42 | `mod+shift+0` "bound in the compose region" | JS 311491 (inside `CalendarCreateEvent`, 310959+) | **WRONG** — calendar "go to today" |
| 43 | Body text in editor `12px/20px` (unconfirmed) | JS 67643 (`email.scss`), 67661 (`email_vanilla.scss`) | **WRONG** — `14px` / `24px` (`line-height:1.714`), `!important` |
| 44 | Editor = Squire in `<iframe class="Sandbox">` | JS 309545–309560, 310399, 232144 | **WRONG** (for Chromium/Electron) — `Shadowbox` shadow root; iframe is the fallback |
| 45 | `.Signature-settings *` → 12px/20px | CSS 179579–179590 vs JS 67661 | **Misleading** — true for the main stylesheet only; inside the editor root it is 14px/24px; clarified |
| 46 | `includeSignatureOnReplies` default true (unconfirmed) | JS 330766, 259274 | OK (confirmed) |
| 47 | Swatch classes `TextFormatter-button-{thistle…honey}` = 12 hex values | CSS 102470–102520, 11594–14100 | **Incomplete** — 12 token-theme + 23 `.CalendarColorPicker`-scoped classes; listed |
| 48 | `_handleCharReplace` uses `execCommand("undo")` on Backspace | JS 275614, 275873 | **Imprecise** — Backspace calls `_undoUnicodeReplacement` (state `stringBeforeCharReplacement`); the body `UnicodeReplacement` uses `squire.undo()` |

### Corrections made
- §1 table: body-editor source pointers (Shadowbox/Sandbox/IframeCss and the three scss string modules).
- §2.2 / §3.8 / §4.4 / §7.1: editor mounts in a shadow root (`.Shadowbox.ComposeFormEditor` → `.ShadowHTML` → `.ShadowBody` → `.Editor-inner` → `.Squire`); iframe `Sandbox` is the fallback; stylesheet ids `superhuman`, `superhuman-editor-inner`, `superhuman-vanilla`.
- §3.8: body typography 14px/24px with heading sizes, link/list/blockquote/hr rules, `.empty-draft`, fake-selection, carbon `.sh-color-*` palette.
- §3.10: `.TextFormatter` container rule (`gap:7px`, `z-index:10`, `word-break`), full swatch class inventory, explicit `-keytip-shift-modifier/-digit` names.
- §3.2: `hasPoppedOutDraft` ≤1152px tier.
- §3.14: `.Signature-settings` typography scoped to light DOM vs editor root.
- §4.2: exact `CX` replacement table and the subject/body undo mechanics.
- §4.4: `mod+shift+0` reassigned to the calendar; app-level combos that stay live during compose listed.
- §4.6: mention trigger characters and regexes, emoji/snippet regexes and limits.
- §4.11: `kiM` defaults (08:00).
- §4.18: `includeSignatureOnReplies` default confirmed; Microsoft signature dialog described.

### Gaps filled (classes from `css_classes.txt` that were missing)
`ComposeForm-footer-spacing`, `ComposeForm-bespoke-tip` (+ `.envelopeEmoji`), `ComposeFormEditor`, `ComposeFormButtons-sensitivity-selector-hidden`, `ComposeFormButtons-sensitivity-selector-button-icon-only`, `ComposeFormButtons-sensitivity-container-icon-only`, `ContactSelectorList-tall`, `Superhuman-quoting-ellipsis`, `SnippetSelectorItem-highlighted`, `SnippetSelectorItem-disabled`, `SnippetSelectorList-dialog`, `SnippetSelectorList-dropdown-selector`, all 12 `SnippetListItem-*` classes (new §3.12a), `MultiSelectShortcuts` + `-header/-table/-subheader/-shortcut-name` (new §3.12b), `EmojiPicker`, `EmojiPicker-suggestion/-preview/-name/-tooltip`, `AutocorrectSelector`, `AutocorrectSelectorItem/-divider/-name`, `AutocorrectSelector-saveSpelling/-undo`, `CalendarAvailabilityItem/-header/-header-text/-separator/-text` (new §3.12c), `AIPrompt-error`, `AIPrompt-example-agentic/-header/-body/-footer/-close`, `AIPrompt-submit-button/-icon`, `AIPrompt-write-mode/-instruct-mode`, `AIPrompt-horizontal-menu-divider/-fixed/-scrollable/-status-text`, `AIPromptInput-*`, `AIPromptPreview(-container)`, `AIPromptText(-title/-sparkle)` (flagged as Auto Labels, not compose), `FeedbackDialogCheckbox(-label/-container)`, `FeedbackDialog-checkbox(-item/-label)`, `GoogleSignatureSettings-signature-overlay-text-container`, all 5 `MicrosoftSignatureSettings-*` classes, `Editor-inner`, `Editor-placeholderOverlay`, `TextFormatter-keytip-shift-modifier/-digit`, the 35 `TextFormatter-button-<color>` swatches.

UI strings added: `Drop files here`, `Attach file`, `Undo correction`, `Learn "{word}"`, `Booking pages`, `Example:` / `Close example` / `Hit Shift+Enter to add a new line`, Microsoft signature dialog copy, send/discard/mark-done/sharing/clipboard toasts, snippets-list shortcut rows and read-status tooltips, AI action labels, feedback-dialog copy, `Replace draft content?` confirm, `Stop sharing this draft & conversation?` confirm, `@mention` onboarding copy, `No emoji found`.

Key combos reviewed: every combo in `key_combos.txt` relevant to compose is now accounted for (`mod+shift+j`, `mod+shift+k`, `ctrl+0`/`alt+shift+0`, `mod+backspace`, `mod+l`, `mod+shift+0` explained as non-compose; `mod+shift+-`/`=` and `alt+-`/`=` confirmed at JS 281768).

### Remaining open questions
See §8 (five items: `compose-form-*` date formats, `AnimatedSlider` SVG, backend undo-send cap, three CSS-only classes, full `editor_inner.scss` transcription for comment/semantic editors).
