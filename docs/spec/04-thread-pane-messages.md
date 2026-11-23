# 04 — Thread Pane & Messages (reading view)

Source of truth: Superhuman web build `38dcdc18d91b0a52a609` (2026-11-20). Line refs are into
`_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` (JS) and `_extracted/pretty/web_style.page.css` (CSS).
Theme notation: **L** = `.Theme-light` (snow), **D** = `.Theme-dark` (carbon). Where only legacy hex is in
source it is shown in parentheses after the token. Anything not seen in source is marked **(unconfirmed)**.

---

## 1. Purpose & scope

The thread pane is the right-hand reading surface shown when a conversation is opened (`ThreadPaneView.isVisible`).
It contains a sticky header (subject, labels, thread actions, prev/next arrows, AI summary / status line) and a
scrollable list of message cards (`MessagePane`), each either collapsed (one-line) or expanded (full headers +
sanitized HTML body rendered in a Shadow DOM + attachments + footer hints). Interleaved markers show sharing
events, trashed messages and returned reminders. Companion widgets covered here: `ThreadActions`,
`ThreadSummary`, `MessageParticipantList`, `ReadStatus`, `Attachment`/`AttachmentList`/`SmallAttachmentCard`,
`AttachmentPreview` (lightbox), `CalendarInvite`, `LinkPreview` (status-bar URL preview), `Nudge` (sidebar
nudge cards), `EmailPreviewWindow` (mock inbox window used in onboarding/marketing screens), the unsubscribe
flow, print, and all keyboard shortcuts active while reading.

Out of scope (other specs): compose form / drafts inside the thread (`ComposeForm`, `AutoResponses`), thread
comments (`ThreadComment*`, `CommentInput`), action pane / right pane, thread list, command palette internals.

---

## 2. Component / DOM tree with class names

```
div.ThreadPaneView[.isVisible]                                   (page.js 364089)
└─ ActionPane (other spec) + …
└─ div.ThreadPane-container.layout-ThreadPane                     (327176+ render of ThreadMessages)
   ├─ FocusRegion(THREAD_MESSAGES) div.ThreadPane                 (mouseMove → onShowAllMessages)
   │  ├─ FocusRegion(THREAD_MESSAGES_HEADER) div.ThreadPane-header-container
   │  │  ├─ div.ThreadPane-header[.isScrolled][.isSingleEditableDraft]
   │  │  │  └─ span.ThreadPane-header-content
   │  │  │     ├─ span.ThreadPane-subject-label
   │  │  │     │  └─ span.ThreadPane-subject-truncate[.has-improved-truncation][.is-truncated]
   │  │  │     │     ├─ div.ThreadActions …                        (see 2.1; floats right)
   │  │  │     │     ├─ ThreadStatus (unread dot / star; UU)
   │  │  │     │     └─ span.ThreadPane-subject.isSelectable[.long][.veryLong]   (HoverTrigger copy tooltip)
   │  │  │     ├─ <wbr>  (only if labels or external chip)
   │  │  │     └─ div.ThreadPane-header-labels
   │  │  │        ├─ span.ThreadLabel-clickable[.ThreadLabel-removable] > div.ThreadLabel.background-{c}.text-{c}[.ThreadLabel--disabled][title] [+ span.ThreadLabel-remove-icon]   (one per visible label; page.js 324385–324430)
   │  │  │        ├─ span.ThreadLabel-sharing > HoverTrigger("Shared conversation") > div.ThreadLabel.ThreadLabel-icon-share > share icon   (shared-conversation pseudo-label, label id cR.zE_)
   │  │  │        └─ div.ThreadLabel.background-external.text-external "external"  (flag)
   │  │  │     └─ [PublicThread only] a.ThreadPane-header-getsuperhuman[.isMobile][target=_blank] > svg + span "Join this team"   (320341)
   │  │  └─ (status line, one of)
   │  │     ├─ div.ThreadSummary[.isSummaryExpanded][.isSummaryLoading]   (see 2.2)
   │  │     ├─ button/div.ThreadPane-header-status[.hasClickHandler][.ThreadPane-header-status-bulkAction]
   │  │     └─ button.ThreadPane-header-status.ThreadPane-header-status-summarize "Hit [I] to summarize"
   │  └─ SimpleBar div.ThreadPane-messages[.isScrolled][.isScrolledFromLeft][.isScrolledFromRight]
   │     └─ .simplebar-content div.ThreadPane-messages-content[.isSummaryExpanded]
   │        ├─ div.ThreadPane-table[.isSnippet][.hasCommentInput][.hasHiddenCommentInputCompose]
   │        │  ├─ div (height measure)
   │        │  │  ├─ (per item, in date order, with markers interleaved)
   │        │  │  │  ├─ div.MessagePane  →  MessagePane-collapsed | MessagePane-expanded  (see 2.3/2.4)
   │        │  │  │  ├─ div.ThreadShareMarker  (sharing started/stopped | trashed | reminder returned)
   │        │  │  │  └─ ThreadComment (other spec)
   │        │  │  ├─ ThreadCommentSkeleton (multiplayer only)
   │        │  │  ├─ div (added-messages tether target)
   │        │  │  └─ div.ThreadPane-comment-input-scroll-marker
   │        │  └─ div.MessagePaneHighlight[.isVisible][.isNotAnimating]  (animated 4px focus bar, WJ)
   │        └─ div.LayerTarget-iframetooltip    (portal target for in-body "Create Event" tooltip)
   ├─ FocusRegion(COMMENT_INPUT) div.CommentInput-FocusRegion … (other spec)
   ├─ Tethered → FocusRegion(THREAD_MESSAGES_NEW_MESSAGES) div.ShowNewMessages[.isVisible]
   │     └─ div.ShowNewMessages-inner > div.ShowNewMessages-button "Show New Messages"
   └─ ThreadMessagesPositioner (U6, no DOM)
```

### 2.1 `div.ThreadActions` (page.js 324232–324350)
```
div.ThreadActions
├─ [sharing]  div.ThreadActions-clickable.ThreadActions-sharing[.ThreadActions-clickable-share]
│     └─ button.ThreadActions-share-button > span "Share"   | AvatarStack (when shared)
│   or div.ThreadActions-clickable.ThreadActions-clickable-share.ThreadActions-unshared-indicator > span "Sharing stopped"
├─ [done]     div.ThreadActions-clickable.ThreadActions-clickable-no-padding > button.ThreadActions-button
│     └─ div.ThreadActions-icon.ThreadActions-icon-archive[.isArchived] > svg (aria "Mark Done"/"Mark not Done")
├─ [unread]   (only when unread mode on) …button > div.ThreadActions-icon.ThreadActions-icon-unread
├─ [snooze]   div.ThreadActions-clickable.ThreadActions-clickable-snooze.ThreadActions-clickable-no-padding
│     └─ button.ThreadActions-button > div.ThreadActions-icon.ThreadActions-icon-snooze[.isSnoozed]
├─ [cmd]      div.ThreadActions-clickable.ThreadActions-clickable-control.ThreadActions-clickable-no-padding
│     └─ button.ThreadActions-button > div.ThreadActions-icon.ThreadActions-icon-command (aria "Superhuman Command")
└─ [showNavigation] div.UpDownButtons-container
      ├─ div.UpDownButton > div.UpDownButton-icon (chevron up, aria "Previous thread")
      └─ div.UpDownButton > div.UpDownButton-icon (chevron down, aria "Next thread")
```

### 2.2 `div.ThreadSummary` (page.js 324527–324830)
```
div.ThreadSummary[.isSummaryExpanded][.isSummaryLoading]
├─ (loading) div.ThreadSummary-header > span "Summarizing…"
└─ div
   ├─ div.ThreadSummary-header
   │  ├─ div.ThreadSummary-label-container
   │  │  └─ HoverTrigger > button.ThreadSummary-button[.showExpandSummaryTooltip]
   │  │     ├─ label  ("Summary" when expanded, else the one-line summary text)
   │  │     ├─ div.ThreadSummary-toggle-icon[.showExpandSummaryTooltip] > chevron up|down
   │  │     └─ div.ThreadSummary-expand-summary-tooltip (fixed; DismissableTooltip title "TL;DR")
   │  │           └─ p > span.ThreadSummary-tooltip-education "Hit [I] in any conversation <br> for a detailed summary."
   │  └─ (expanded) button.ThreadSummary-clipboard-icon (aria "Copy summary", tooltip "Copy")
   └─ (expanded) div.ThreadSummary-multiline-summary
      └─ SimpleBar.ThreadSummary-scroll-bar
         ├─ div.ThreadSummary-summary  (sanitized HTML; li items date-decorated → span.sh-date)
         └─ Feedback (thumbs; tooltip "Share feedback with Superhuman") unless feedbackSent
```

### 2.3 Collapsed message (`_renderCollapsed`, page.js 319916)
```
div.MessagePane
└─ div.MessagePane-collapsed[.isFocus]           (onClick → toggle expand)
   ├─ div.MessagePane-focus-corners
   ├─ div.MessagePane-from
   │  ├─ MessageParticipantList (jt)              ("Alice to Bob, Carol" | "Note to self" …)
   │  └─ ReadStatus (ju)                           (single/double check or empty div.ReadStatus)
   ├─ (preRender) hidden off-screen _renderMessageContent at left:-10000px
   ├─ div.MessagePane-snippet > Snippet            | div.MessagePane-snippet-placeholder > …-inner (shimmer)
   └─ div.MessagePane-datetime
      ├─ div.MessagePane-attachmentIcon (paperclip) | div.MessagePane-calendarIcon
      └─ time.DateTime
```

### 2.4 Expanded message (`_renderExpanded`, page.js 319963; header `MessageHeader` 317168–317380)
```
div.MessagePane
└─ div.MessagePane-expanded[.isFocus][.isMarketing][.waitingOnInlineImages]   (onClick → onClickInside)
   ├─ div.MessagePane-focus-corners
   ├─ MessageHeader (jh)  — one of:
   │  A) COLLAPSED HEADER (default)
   │     div.MessagePane-header[.expanded][.isFirst][.hasReplyLabels]   (onClick → collapse message)
   │     ├─ div.MessagePane-from.MessagePane-header-from
   │     │  ├─ [scheduled shared draft] span.ComposeForm-draft.addMarginRight "Shared Draft"
   │     │  └─ span.MessagePane-headerParticipants
   │     │     ├─ span.MessagePane-collapsedParticipantsLabel (onClick → toggle header) > MessageParticipantList
   │     │     ├─ ReadStatus (ju)
   │     │     ├─ MessageShareStatus (OP) > div.MessageShareStatus-label "Shared"|"Not shared"
   │     │     └─ div.MessagePane-headerExpand.MessagePane-headerExpand-clickable[.hasLabel]
   │     │           └─ div.MessagePane-headerExpand-icon > svg (aria "Expand message header")
   │     ├─ div.MessagePane-datetime.isSent  (onClick stopPropagation)
   │     │  ├─ div.MessagePane-reply.MessagePane-reply-clickable[.shouldAlwaysShowMessageActions][.hasLabel]
   │     │  │     └─ div.MessagePane-reply-icon.quickTransition > svg(ArrowReply)  [+ span.MessagePane-action-label "Reply"]
   │     │  ├─ div.MessagePane-reply-all… (only if message has >1 other person) [label "Reply all"]
   │     │  ├─ div.MessagePane-forward… [label "Forward"]
   │     │  ├─ SensitivityLabelShield (span.sensitivity-label-shield)  (Microsoft only)
   │     │  └─ time.DateTime                    (default format; hover tooltip)
   │     │  — or — div.MessagePane-datetime.isFailedDraft "Send failed: …" (HoverTrigger open)
   │     │  — or — div.MessagePane-datetime.isScheduled "Scheduled: {exact-friendly}"
   │     │  — or — div.MessagePane-datetime.isOfflineDraft "Send: when online"
   │     └─ div.MessagePane-hiddenUserSelectable
   │  B) EXPANDED HEADER ("Details"; headerExpanded=true)
   │     div (top-right): SensitivityLabelHeader? + DateTime(format "expanded") + ReadStatus + MessageShareStatus
   │                      + div.MessagePane-headerCollapse.MessagePane-headerCollapse-clickable > …-icon
   │     div.MessagePane-header.headerExpanded[.expanded][.isFirst]  (onCopy → CopySelectedRecipientsAction)
   │     └─ div.MessagePane-emailHeader[.isSnippet]
   │        └─ div.MessagePane-headerParticipants
   │           ├─ div > span.MessagePane-headerLabel[data-label="From"] + ContactName(expanded) + PixelBlocking?
   │           ├─ div > span.MessagePane-headerLabel[data-label="To"]   + ContactName(expanded)…
   │           ├─ div > …[data-label="Cc"]   (only if any)
   │           └─ div > …[data-label="Bcc"]  (only if any)
   ├─ div.MessagePane-iframe-wrapper                    (_renderMessageContent)
   │  ├─ (not rendered yet) div.PlaceholderRender > div.PlaceholderRender-line ×4
   │  ├─ [invite] div.MessagePane-calendarNote (linkified ICS note) + div.CalendarInvite (see 2.6)
   │  ├─ SandboxedRender (jA) → div.Shadowbox.SandboxedRender[.hasWideEmailContent]  (shadow host, see 2.5)
   │  └─ div.AttachmentList > a.Attachment … [+ div.downloadLine > div.downloadAll]
   ├─ MessageFooterHint (US) — div.MessageFooterHint[.MessageFooterIndicators][.BillingInfoHintFooter]
   │     ├─ DraftIndicatorFooter / ScheduledReplyIndicatorFooter / TeamReplyFooter (team reply indicators)
   │     └─ div.ReadStatusFooter[.paddingLeft] "Opened by Alice & Bob 3 min ago" | "Opened N times"
   ├─ [compose form for reply draft — other spec; separator div.MessagePane-composeFormSeparator]
   └─ div.MessagePane-hiddenUserSelectable " "
```

### 2.5 Email body shadow tree (SandboxedRender render, page.js 317973–318060; Shadowbox 232144)
```
div.Shadowbox.SandboxedRender[.hasWideEmailContent][tabindex]   ← attachShadow({mode:"open"})
#shadow-root
└─ div (shadowDiv, inline style wG)
   └─ div.ShadowHTML.Theme-{light|dark}.Theme-{snow|carbon}.Platform-{mac|windows}[.isMarketing]
      └─ div.ShadowBody   (containerRef = horizontal scroll container; gets .showScrollBar on mousemove)
         ├─ style#superhuman        (email.scss, includes _quoting.scss)
         ├─ InlineImageResolver (wP) > MailtoHandler (FF)
         │  └─ div.sh-color-transparent-bg.ShadowWrapper[.PublicThread][.styleQuotedContent][.styleUnquotedContent]
         │       (ref=dom; tabIndex -1; outline none; onKeyDown/Up, onBlur, onMouseDown focus)
         │     ├─ div.unquoted-content.sh-color-black[.sh-color-transparent-bg] {…bodyTagAttributes (class/id/style/bgcolor)}
         │     │     dangerouslySetInnerHTML = unquotedHtml
         │     ├─ div.Superhuman-quoting-ellipsis[.isOpen] > span      (only if quotedContent; click toggles)
         │     └─ div#quoted-content  dangerouslySetInnerHTML = quotedHtml   (only when showQuoted)
         ├─ style#superhuman-vanilla (email_vanilla.scss)
         ├─ style#domain-override    (per-sender-domain CSS fixes, e.g. zendesk)
         └─ Layer(iframetooltip) → Tooltip "Create Event"   (when hovering span.sh-date)
```

### 2.6 `div.CalendarInvite` (page.js 315880–316210)
```
div.CalendarInvite
├─ div.CalendarInvite-image[.CalendarInvite-image-{1on1|beach|birthday|call|coffee|dinner|drinks|exercise|flight|hike|breakfast|lunch|meeting|party|tea}]
│  └─ div.CalendarInvite-status-update  ("Event has been canceled" | "Event has been changed[ - …]" | "{Name} has accepted" …)
└─ div.CalendarInvite-rows
   ├─ FocusRegion(THREAD_MESSAGE_CALENDAR_INVITE) div.CalendarInvite-row
   │  ├─ span.CalendarInvite-question "RSVP"
   │  └─ div.CalendarInvite-rsvpButton[.isSelected][data-responsestatus] > div "Yes" | "Maybe" | "No"
   │     (or: span.CalendarInvite-question "" + div.CalendarInvite-rsvpButton.CalendarInvite-addToCalendarButton > div "Add To Calendar")
   ├─ row "When"  → div.CalendarInvite-property.hoverable > span.CalendarInvite-eventTime (<wbr> between " at", ",", "– ")
   ├─ row "Where" → div.CalendarInvite-property.CalendarInvite-property-where (link / maps link / linkified)
   ├─ row "Teams"|"Zoom"|"Meet"|"Video" → …property-video-link > a[target=_blank rel=noreferrer]
   ├─ row "Who"   → …property-who (≤15 ContactName, ", " separated, " and N more")
   ├─ row "About" → …property-about (InviteAbout; a.CalendarInvite-showmore)
   └─ row "Files" → …property-files > div (grid) > AttachmentCard…
```
Each row: `div.CalendarInvite-row > span.CalendarInvite-question{label} + div.CalendarInvite-property[.{propertyClassName}] > div{value}`.

### 2.7 Attachment cards (page.js 239190–239640, 287449)
```
a.Attachment[href target=_blank rel="noopener noreferrer"][.isFileNameExpanded][.isFileTypeHidden]  (HoverTrigger root)
├─ AttachmentImage → div.Attachment-image[.Attachment-image-border] > img + div.Attachment-image-overlay[.hover]
└─ div.Attachment-container
   ├─ span.Attachment-name  (2-line clamp)  | div.Attachment-progress-bar > div.Attachment-progress-bar-inner
   ├─ div.Attachment-bottom-container
   │  ├─ div.Attachment-fileType[.isSpreadsheet|.isPresentation|.isDocument|.isPdf|.isCalendarInvite|.isDesignDoc] > div.Attachment-fileType-inner "PDF"
   │  └─ div.Attachment-download[.overlay-download-button] > div.Attachment-download-icon > svg (aria "Download")
   ├─ span.Attachment-remove   (compose only)
   └─ div.Attachment-overlay   (when removable or uploading)

a.SmallAttachmentCard[href target=_blank]
├─ div.SmallAttachmentCard-fileType[.is*] > div.SmallAttachmentCard-fileType-inner "{ext}"
├─ div.SmallAttachmentCard-name-part > [div.SmallAttachmentCard-progress-bar > …-inner] + div.SmallAttachmentCard-name
└─ div.SmallAttachmentCard-download > div.SmallAttachmentCard-download-icon
```

### 2.8 `AttachmentPreview` lightbox (page.js 341062–341340)
```
FocusRegion(ATTACHMENT_PREVIEW).AttachmentPreview-focus > Overlay(darker) 
└─ div.AttachmentPreview.AttachmentPreview-content.{isImage|isEml|isDocument}
   ├─ div.AttachmentPreview-header (click closes) > div.AttachmentPreview-header-container
   │  ├─ div.AttachmentPreview-download > div.AttachmentPreview-download-icon + div.AttachmentPreview-download-label "Download"
   │  ├─ div.AttachmentPreview-info > [div.AttachmentPreview-type > div.AttachmentPreview-type-inner "{ext}"] + div.AttachmentPreview-name
   │  └─ div.AttachmentPreview-close-container > div.AttachmentPreview-closeIcon
   ├─ div.AttachmentPreview-controls > div.AttachmentPreview-chevronContainer[.isVisible] > div.AttachmentPreview-chevronLeft | …Right
   ├─ div.AttachmentPreview-carousel
   │  └─ div.AttachmentPreview-item.AttachmentPreview-item-{image|document|eml}[.inFocus][.isLoaded]
   │     └─ div.AttachmentPreview-image-wrapper > div.AttachmentPreview-image-container[.inFocus|.toLeft|.toRight|.toNextLeft|.toNextRight]
   │        └─ div.AttachmentPreview-image-inset > img.AttachmentPreview-image | embed[type=application/pdf]
   │           | div.AttachmentPreview-eml-wrapper > div.AttachmentPreview-eml-container   (340960–341040)
   │                ├─ div.AttachmentPreview-eml-subject
   │                ├─ div.AttachmentPreview-eml-header  (rows: span.AttachmentPreview-eml-headerLabel[data-label] + span.AttachmentPreview-eml-headerValue > span.AttachmentPreview-eml-recipient > span.AttachmentPreview-eml-recipientName + span.AttachmentPreview-eml-recipientEmail…)
   │                ├─ div.AttachmentPreview-eml-date
   │                └─ div.AttachmentPreview-eml-scrollable > div.AttachmentPreview-eml-bodyContent (Shadowbox, email.scss + email_vanilla.scss) [+ div.AttachmentPreview-eml-attachments > div.AttachmentPreview-eml-attachments-list > AttachmentCard…]
   │           (fallback) div.AttachmentPreview-image-alt-text "Loading…"
   ├─ div.AttachmentPreview-shadowLeft / div.AttachmentPreview-shadowRight
   └─ div.AttachmentPreview-footer > div.AttachmentPreview-counter[.hidden] "{n} of {total}"
```

### 2.9 Misc
* `div.LinkPreview[.expanded][.hidden] > div.LinkPreview-text` — rendered at app root (bottom-left), driven by `tree.linkPreview` (page.js 388261).
* `div.RightPane-nudge > div.RightPane-nudge-container > div.Nudge-container > …` — sidebar nudge cards (page.js 426475–426990); `Nudge-tjr-container` variant for team-join requests.
* `div.EmailPreviewWindow > div.EmailPreviewWindow-chrome(::before) > div.EmailPreviewWindow-trafficLights > div.EmailPreviewWindow-dot ×3 ; div.EmailPreviewWindow-addressBar ; div.EmailPreviewWindow-threads > div.EmailPreviewWindow-thread[.is-hidden][.is-highlighted] > span.EmailPreviewWindow-from[> span.EmailPreviewWindow-contactDot] + span.EmailPreviewWindow-subject > span.EmailPreviewWindow-subjectText + span.EmailPreviewWindow-date ; p.EmailPreviewWindow-emptyState` (page.js 338370).
* Loading skeletons: `MessagePaneSkeleton` (page.js 432462) reproduces the expanded structure with `.Loading-skeleton` blocks (`MessagePaneSkeleton-participants`, `MessagePaneSkeleton-line` ×2, empty `Superhuman-quoting-ellipsis`).

---

## 3. Visual spec tables

All text uses the app font stack `SuperMailSans, "Superhuman Adelle", color-emoji-override, sans-serif, "Apple Color Emoji", emoji-flag-fallbacks, "Segoe UI Emoji", "Noto Color Emoji"` with `-webkit-font-smoothing: antialiased`. Every size has a `@media (max-resolution: 1dppx)` bump of +1px (12→13 with `letter-spacing:.005em`; 14→15, 21→22 with `letter-spacing:0`). Email body uses the `"SuperMailSans Email", "Superhuman Adelle Email"` stack.

### 3.1 ThreadPane shell (css 116733–117500)
| Element | Property | Value |
|---|---|---|
| `.ThreadPane-container` | background | L/D `var(--origin-color-background-base-default)` (legacy #fff / #27292d) |
| | z-index / transition / max-width | 1 / `max-width 200ms ease` / `calc(100% - 4rem)`; `.Left-Pane-visible`, `.hasPoppedOutDraft`, `.PublicThread` → 100% |
| `.ThreadPane` | layout | height 100%; width 100%; margin auto; flex column; align-items center (`.hasPoppedOutDraft` → flex-start) |
| `.ThreadPane-header-container` | | width 100%; z-index 2001; flex; justify-content center |
| `.ThreadPane-header` | box | flex 0 0 auto; font-size 12px; max-width `calc(640px + 8rem)`; overflow hidden; bg transparent; padding 24px 4rem 20px; margin 0; width 100% |
| | `.PublicThread &` | padding-top 20px; padding-x 64px; max-width 100%; ≤500px padding-x 48px + padding-bottom 20px; ≤375px padding-x 24px; `.ThreadPane-header.public-header` padding-bottom 24px |
| `a.ThreadPane-header-getsuperhuman[.isMobile]` (public thread only; css 117302) | | "Join this team" link: flex 0 0 auto; flex row; align-items center; gap 6px; height 26px; padding 0 10px 0 8px (≥768px: 5px 10px); margin-top 7px; margin-right -10px; bg `var(--origin-color-background-base-default)` (#fff); radius 2px; cursor pointer; `transition box-shadow 100ms ease`; `span` 12px/16px/600 top 1px with gradient text `linear-gradient(109deg, #5cc3fa -11.59%, #a87de8 92.9%)` (`background-clip: text`, transparent fill); `svg` margin-top 1px |
| | ≤1440px & `.Left-Pane-visible` / ≤1024px not visible | padding-right `calc(4rem + 4px)` |
| | `.isScrolled` | bg `var(--origin-color-background-base-default)`; padding-bottom 12px; margin-bottom -1px; border-bottom `1px solid rgba(0,0,0,.085)` (D `hsla(0,0%,100%,.085)`) |
| | `.isSingleEditableDraft` | margin-bottom 4px |
| | `.hasPoppedOutDraft` | max-width `calc(2*calc(640px + 7rem))` |
| `.ThreadPane-gradient` | | height 8px; margin-bottom -8px; bg `linear-gradient(0deg, transparent, rgba(0,0,0,.05))` (D .15); z-index 1; relative; opacity 0; `transition opacity .6s cubic-bezier(.165,.84,.44,1)`; box-shadow `0 -1px 0 0 rgba(0,0,0,.05)` (D `0 -1px 0 0 rgba(0,0,0,.04), 0 -.5px 0 0 hsla(0,0%,100%,.05)`); `.ThreadPane-header.isScrolled + &` → opacity 1 |
| `.ThreadPane-subject-label` | | width 100%; float left; color `var(--origin-color-text-base-default)` (rgba(0,0,0,.9) / hsla(0,0%,100%,.9)); background inherit |
| `.ThreadPane-subject` | type | 21px / line-height 32px / weight normal; relative top 3px; margin-right 12px; word-wrap/overflow-wrap break-word |
| | `.veryLong` (len>140) | `-webkit-line-clamp:4`; `-webkit-box`; max-width fit-content; word-break break-word |
| | `.long` (len>96) | same clamp but only `@media (max-width:800px)` |
| `.ThreadPane-subject-truncate.has-improved-truncation` (flag `IMPROVED_LONG_SUBJECT_WRAPPING`) | | display block; relative; max-height 128px; overflow hidden; `.is-truncated::before` float right 20×128 `shape-outside: inset(calc(100% - 32px) 0 0 0)`; `::after` "…" 21px/32px absolute bottom -3px left `var(--ellipsis-left,0)` bg base-default; `> .ThreadActions` shape-outside margin-box, margin-left 12px (`.is-truncated` margin-right -24px) |
| `.ThreadPane-header-labels` | | inline-block; 21px/32px; relative top 3px |
| `.ThreadPane .ThreadLabel` | | margin-right 6px; top 0; `.ThreadLabel-clickable` height 28px, inline-block |
| `.ThreadLabel` | | 10px / 12px / bold (`font-weight: normal` then `bold` in the same rule — bold wins); inline-block; top -1px; vertical-align middle; letter-spacing 0; nowrap; ellipsis; overflow hidden; **text-transform lowercase**; padding 3px 4px 1px; border-radius 2px; max-width 100px; `transition box-shadow 250ms`; `.ThreadLabel-clickable:hover .ThreadLabel` box-shadow `0 1px 3px 0 rgba(0,0,0,.3)` (D .7); `:active` none; color `var(--label-foreground-color)` (legacy #fff / D #27292d) and background `var(--label-background-color)` — both set by the `background-{hex|preset}` / `text-{hex}` classes (design-token spec); inline `style.backgroundColor` for custom `#rrggbb` labels on legacy themes; `title` attr = label display name (SPAM renders as "Junk" on Microsoft); `.ThreadLabel--disabled` modifier has no CSS |
| `span.ThreadLabel-sharing` > `div.ThreadLabel.ThreadLabel-icon-share` | | shared-conversation pseudo-label (label id `cR.zE_`): share icon (aria "Shared conversation"), HoverTrigger tooltip "Shared conversation" placed below (`top middle` → `bottom middle`); click swallowed; no dedicated CSS beyond `.ThreadLabel` |
| `.ThreadLabel-clickable.ThreadLabel-removable` (css 128591) | | when an `onRemove` handler is passed: `.ThreadLabel` padding-right 16px; `span.ThreadLabel-remove-icon` absolute right 4px, cursor pointer, svg 8×8, `path` fill #fff (L/D `var(--origin-color-icon-base-default)`) |
| `.ThreadPane-header-status`, `.ThreadSummary` | | 12px / 16px / **bold**; relative top 1px; color `var(--origin-color-text-base-accent)` (rgba(0,0,0,.35) / hsla(0,0%,100%,.35)); float left; clear left; user-select none; padding 8px 0 1px; margin-bottom 3px; `transition box-shadow 100ms ease`; `.hasClickHandler` cursor pointer; `:focus:not(.…-summarize)` border-bottom `2px solid var(--origin-color-background-brand-default)`, margin-bottom 1px |
| `.ThreadPane-header-status-bulkAction` | color | `var(--origin-color-text-critical-default)` (#ef8e8e) |
| `.Key.ThreadMessagesHeader-key` (css 16237) | | the `[I]` key chip inside "Hit [I] to summarize": display inline; relative top -3px; bg `var(--origin-color-background-key-default)` (#abb7c5 / D #555b64); color `var(--origin-color-text-light-default)` (#fff / D hsla(0,0%,100%,.8)) |
| `.ThreadPane-table` | | margin 0 2rem (≤1440 & left pane: margin-right `calc(2rem + 4px)`); `.hasCommentInput` padding-bottom 28px; `.hasHiddenCommentInputCompose` 36px; `.isSnippet` margin-top 36px |
| `.ThreadPane-messages` | | width 100%; max-width `calc(640px + 8rem)`; flex 2; padding-top 28px; margin-top -20px (`.isScrolled` -12px); relative; overflow auto; `transform: translateZ(0)`; height 100%; z-index 0 (`:focus-within` 1) |
| `.ThreadPane-messages-content.isSummaryExpanded` | | min-height 100vh |
| `.ThreadPane-no-expansion-transition .MessagePane-expanded` | | `transition: none !important` (set during Expand/Collapse All) |
| `@media print` | | hide `.ThreadActions`, `.ThreadPane-gradient`, `.ThreadPane-header-status`, `.ThreadSummary` |

### 3.2 ThreadActions / UpDownButtons (css 115838–116335)
| Element | Value |
|---|---|
| `.ThreadActions` | margin -8px -4px -3px 0; height 16px; float right; flex; gap 8px. Inside `.ThreadPane`: gap 0; flex row; align-items center; **margin-top 11px** |
| `.ThreadActions-clickable` | inline-block; cursor pointer; padding 10px 4px; margin -10px 0 |
| `…-clickable-no-padding` | padding 0; margin 2px 0 6px 0 |
| `…-clickable-archive` / `-control` / `-share` | padding-left 10px / padding-right 10px + margin-right -10px / relative top 1px left 3px margin-right 6px |
| `.ThreadActions-clickable-share button` | width 48px; padding 0; border-radius 4px; opacity .4 (hover/focus .55); `span` 12px/16px/600 color `var(--origin-color-text-base-default)` |
| `.ThreadActions-unshared-indicator span` | cursor default; color `var(--origin-color-text-base-accent)` |
| `.ThreadActions-share-button` | relative; border-radius 11px; 22×22; `transition background 150ms ease, box-shadow 150ms ease`; hover/focus bg `var(--origin-color-background-base-default)`; hover shadow `0 0 6px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1)` (D `0 0 8px 0 #1b1c1e, 0 1px 8px 0 #141517, .15px .5px 0 0 rgba(255,255,255,.1) inset`); focus `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)` |
| `.ThreadActions-button` | relative; border-radius 11px; `transition background 150ms, box-shadow 150ms`; hover/focus-visible sets `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` |
| `.ThreadActions-button .ThreadActions-icon` | static; 24×24; padding 4px; inside `.ThreadPane` margin-top 2px; `.ThreadActions-icon-archive` padding-left/right 0 |
| `.ThreadActions-icon-archive.isArchived` | `--origin-color-icon-base-default: var(--origin-color-actions-done-default)`; stroke-width .5; hover/focus → `actions-done-hover` |
| `.ThreadActions-icon-snooze.isSnoozed` | `--origin-color-icon-base-default: var(--origin-color-actions-reminder-default)`; hover → `actions-reminder-hover` |
| `.Tooltip-reminder-status` | margin-top 4px; color `var(--origin-color-text-base-accent)` |
| `.UpDownButton` | cursor pointer; padding 4px; hover/focus icon → `icon-base-hover`; `.ThreadPane .UpDownButtons-container` gap 0 |

### 3.3 ThreadStatus (unread dot / star next to subject; css 116335–116740)
| Element | Value |
|---|---|
| `.ThreadStatus` | relative; 0×0; block; top .5px; in `.ThreadPane-subject-label`: top 9px, left -1px |
| `.ThreadStatus-unread` | 15×15; overflow hidden; absolute left -20px; `::before` 15×15 SVG dot fill `rgba(114,192,234,1)` (#72C0EA); `.ThreadStatus-failed-unread` fill `rgba(239,142,142,1)`; `.ThreadStatus-snooze-unread` fill `#CE9ECE` |
| enter/exit anim | `.ThreadStatus-enter::before` scale(0) origin 11px 7.5px → `.enter-active` scale(1) `300ms cubic-bezier(.38,.87,.64,1.65)`; `.exit` → scale(0) `300ms cubic-bezier(0,-.87,.74,.05)` |
| `.ThreadStatus-starred` | 15×15; absolute left -17px; `transition transform 300ms cubic-bezier(.38,.87,.64,1.65)`; `.isUnreadAndStarred` translateX(-4px). Google/default: 1530px-wide sprite `star.efa4296bf9549c73ffd2.svg`, 101 frames, `transform 704ms steps(101)` between translateX(0) and translateX(-1515px). Microsoft: 285px sprite (gold #FFCB33 flag), 18 frames, `704ms steps(18)` |
| `.hasHighContrastIndicator` | 7px solid dot #72C0EA / star #FFAE33 / snooze ring #C388C3 instead |

### 3.4 ThreadSummary (css 116952–118060)
| Element | Value |
|---|---|
| `.ThreadSummary` | margin-bottom 0; 12px / **20px** / bold; relative top 3px; `.isSummaryLoading` padding-top 4px; `:not(.isSummaryLoading)` width 100%, padding-top 0 |
| `.ThreadSummary-header` | margin 1px 0 2px (loading: 0 0 3px) |
| `.ThreadSummary-button` | flex; align-items center; margin-left -8px; padding 2px 8px; max-width `calc(100% + 16px)`; text-align left; height 24px; hover or `.showExpandSummaryTooltip` bg `var(--origin-color-fill-active-default)` (#f2f4fa / #464b53), border-radius `var(--origin-radius-button-small)` |
| `.ThreadSummary-button label` | 12px/20px/600; top 1px; nowrap; ellipsis; cursor pointer; color `var(--origin-color-text-base-subdued)` (rgba(0,0,0,.35)) |
| `.ThreadSummary-toggle-icon` | font-size 0; margin-left 4px; hidden unless `.ThreadSummary:hover` or `.isSummaryExpanded`; stroke `var(--origin-color-text-base-subdued)` |
| `.ThreadSummary-clipboard-icon` | margin-left 4px; opacity 0 unless `.ThreadSummary:hover`; svg vertical-align middle; fill/stroke icon-base-default, hover icon-base-hover |
| `.ThreadSummary-multiline-summary` | z-index 2; bg `var(--origin-color-background-base-default)`; `.ThreadSummary-scroll-bar` max-height **269px** |
| `.ThreadSummary-summary` | padding-top 1px; padding-left 14px; weight normal; color `var(--origin-color-text-base-default)` (rgba(0,0,0,.9)); user-select text; cursor text; `ul ul` margin-left 16px; `a` `var(--origin-color-link-text-primary)` (#54acdc); `.sh-date` relative, pointer, nowrap, `::after` 3px underline `box-shadow: inset 0 0 #fff, inset 0 .5px rgba(0,0,0,.35)` |
| `.ThreadSummary-expand-summary-tooltip` | fixed; z-index 3; `.Tooltip` padding 0; `.Tooltip-inner` width 200px; `.Key` margin-right 4px top 1px |
| `.ThreadSummary .Feedback:not(.ai-triage)` | margin-top 16px |

### 3.5 MessagePane — collapsed (css 112884–113500)
| Element | Value |
|---|---|
| `.MessagePane-collapsed` | padding 12px 2rem; margin-top -12px; margin-bottom 16px; flex; relative; cursor pointer; border-radius `var(--origin-radius-small)` |
| hover / `.isFocus` (in `Focus-THREAD_MESSAGES`, `…_NEW_MESSAGES`, `Focus-AI_AGENT`, `Focus-SIDEBAR_AI_AGENT`) | box-shadow `0 1px 4px rgba(0,0,0,.2), 0 0 .5px 0 rgba(0,0,0,.1)`; bg `var(--origin-color-background-elevated-default)` (D legacy #363a40 + `0 2px 20px 0 rgba(0,0,0,.2), .15px .5px 0 0 rgba(255,255,255,.1) inset`) |
| `.MessagePane-focus-corners` | block; height 100%; width 4px; absolute top 0 left 0; left radii `var(--origin-radius-small)`; when pane `.isFocus` in a THREAD_MESSAGES focus region → bg `var(--origin-color-border-base-active)` (legacy rgb(190.2,192.6,227.8)), `transition background 66ms linear` |
| `.MessagePane-from` | 14px / 16px / bold; color `var(--origin-color-text-base-subdued)` (rgba(0,0,0,.6)); nowrap; ellipsis unless contains `.MessageShareStatus`; min-width 85px; cursor pointer. Collapsed: flex 0 0 auto; padding-right 15px. Expanded: flex 1 1 auto; color `var(--origin-color-text-base-default)` (rgba(0,0,0,.8)). `.isMarketing` → `var(--origin-color-text-dark-default)` |
| `.MessagePane-from .MessagePane-draft` | color `var(--origin-color-actions-draft)` (#6ebd77) |
| `.MessagePane-snippet` | inline-block; 14px/16px; color text-base-subdued; nowrap; ellipsis; flex 1 1 0; width 0; margin-right .5rem; padding-top 2px; margin-top -2px (`.Platform-windows` 3px/-3px); print overflow hidden |
| `Snippet` (page.js 318250–318325; css 107981) | renders `span > {text} [+ " " + span.Snippet-ellipsis "…"]`; search hits wrapped in `span.Snippet-highlight` (delimited by `cR.m3c.UNICODE_START/END` markers in the snippet text). `.Snippet-ellipsis` color inherit; `.Snippet-highlight` color `var(--origin-color-text-base-default)` (rgba(0,0,0,.85) / D hsla .8), bg `hsl(47,100%,93%)` (D `hsl(47,30%,30%)`). Behaviour: text cleaned (`Snippet.clean`), default length 200 chars; `truncateMoreOnOverflow()` compares the text box with `closest(parentSelector)` and shrinks to `MeasureText.maxCharacters(text, available - width(" …"))`; resets to 200 on window resize; empty-after-clean → lone ellipsis |
| `.MessagePane-snippet-placeholder` | flex 1 1 0; margin-right 1rem; `-inner` margin-top 4px; height 8px; `::before` 880px shimmer `linear-gradient(left, rgba(0,0,0,.05) 0, rgba(0,0,0,.1) 90px, rgba(0,0,0,.05) 180px)`, `animation: animate-placeholder 4s linear .5s infinite` (bg-pos-x -180px → 700px) |
| `.MessagePane-spinner` | 15×15 dashed-circle SVG, opacity .25, `rotate-clockwise 1000ms infinite linear` |
| `.MessagePane-datetime` | inline-block; flex 0 0 auto; 12px / 16px / normal; top 1px; text-align right; white-space pre; letter-spacing .017em; color text-base-subdued (rgba(0,0,0,.5)) |
| `…datetime.isFailedDraft` | color #ef8e8e; pointer; bold; letter-spacing 0 |
| `…datetime.isOfflineDraft`, `.isScheduled` | color `var(--origin-color-actions-reminder-default)` (#ce9ece); pointer; bold; letter-spacing 0; `.isSharedDraft` → text-base-default, cursor unset |
| `.MessagePane-attachmentIcon` | inline-block; margin-right 8px; vertical-align middle; line-height 0; fill `var(--origin-color-text-base-subdued)` |
| `.MessagePane-calendarIcon` | inline-block; margin-right 14px; relative top 4px; margin-top -5px; same fill |
| `.MessagePane-padding` | width 1rem |
| `.MessagePane.MessagePane-collapsed.invisible` | placeholder for un-materialized items (contains `.MessagePane-from` with a space) |

### 3.6 MessagePane — expanded card & header (css 111582–114560)
| Element | Value |
|---|---|
| `.MessagePane-expanded` | relative; bg `var(--origin-color-background-elevated-default)` (#fff / #363a40); padding 12px 2rem 4px; margin-top -12px; **margin-bottom 28px**; border-radius `var(--origin-radius-small)`; box-shadow `0 2px 8px 0 rgba(0,0,0,.2), 0 0 .5px 0 rgba(0,0,0,.1)` (D `0 0 20px 0 rgba(0,0,0,.03), 0 6px 32px 0 rgba(0,0,0,.1), .15px .5px 0 0 rgba(255,255,255,.1) inset`); `transition box-shadow .4s cubic-bezier(.25,.46,.45,.94)`; overflow visible |
| `.hasComposeForm .MessagePane-expanded` | shadow `0 6px 15px 0 rgba(0,0,0,.1), 0 16px 45px rgba(0,0,0,.05), 0 0 .5px rgba(0,0,0,.1)` (D `0 0 12px 0 rgba(0,0,0,.03), 0 12px 24px 0 rgba(0,0,0,.1), inset`) |
| `.Theme-dark .MessagePane-expanded.isMarketing` | bg #fff; opacity .9 (marketing mail is always shown on white) |
| `.MessagePane-expanded.waitingOnInlineImages` | visibility hidden |
| `.MessagePane-expanded.MessagePane-ReadOnlySnippetPaneSpacing` | padding-top 16px |
| Read-only snippet pane (`ReadOnlySnippetPane`, page.js 323305–323350; shown when a team/private snippet is opened read-only) | `div.MessagePane > MessageFooterHint + div.MessagePane-ReadOnlySnippetHeader > (div.MessagePane-ReadOnlySnippetName[title] + div.MessagePane-ReadOnlySnippetByline "Created by {name}")` then `div.MessagePane-expanded.isFocus.MessagePane-ReadOnlySnippetPaneSpacing` containing focus corners, a forced-expanded `MessageHeader` (`forceHeaderExpanded`, `hideFrom`, `hideTopRight`; only when the snippet has to/cc/bcc), `div.MessagePane-ReadOnlySnippetSubject[.MessagePane-ReadOnlySnippetSubjectTopSpacing]` and `div.MessagePane-iframe-wrapper[.MessagePane-iframe-no-header]`. CSS (114796–114950): `-Header` flex, space-between, border 0, padding 0 2rem, margin-top -40px, margin-bottom 20px, user-select text, cursor text, relative top -1px; `-Name` 14px/20px/600, top 3px, `var(--origin-color-text-base-default)` (rgba(0,0,0,.8)), ellipsis; `-Byline` 12px/20px/600, top 3px, rgba(0,0,0,.4) (D hsla .4); `-Subject` 14px/20px bold, rgba(0,0,0,.8) (D hsla .8), user-select text, margin-bottom 8px, top 2px; `-SubjectTopSpacing` padding-top 12px |
| `.MessagePane-expanded .MessagePane-header` | display flex; `:not(.headerExpanded)`: participants min-width 0, label nowrap/ellipsis, `.ReadStatus` flex-shrink 0 |
| `.MessagePane-header.hasReplyLabels` (css 113770–113870) | `container: message-pane-header / inline-size`; `.MessageParticipantList-condensed` is `display:none` by default; `@container message-pane-header (max-width:500px)` hides `.MessageParticipantList-full` and shows `-condensed` (flex; min-width 0): `.MessageParticipantList-recipients` `display: contents`; `-sender`/`-lead` ellipsis+nowrap; `-sender` `flex 0 1000 auto`, min-width 18px; `-lead` `flex 0 1 auto`, min-width 42px, max-width 50%; `-sender.isMe`/`-lead.isMe` flex-shrink 0, no min/max; `-count` flex-shrink 0, margin-left 4px, nowrap; `-to` flex-shrink 0, white-space pre; `.MessagePane-headerParticipants .MessagePane-headerExpand-clickable` padding 0 4px, margin-right 4px; `.MessagePane-reply/-reply-all/-forward-clickable.hasLabel` padding-x 6px. Outside the query: `.MessagePane-headerExpand-clickable` padding 9px, margin -9px 12px -9px 4px (legacy 10px 8px / -10px 12px -10px 4px) and `.MessagePane-headerExpand-icon` width 14px (legacy 10px) |
| `.MessagePane-headerParticipants` | cursor pointer; flex. `.headerExpanded &` cursor text; block; overflow hidden; ellipsis; `.DateTime` user-select text |
| `.MessagePane-headerExpand-icon` | width 0; height 14px; opacity 0; `transition opacity .2s linear, width .2s step-end`; `.MessagePane-expanded:hover &` width 14px, opacity 1 (`step-start`); fill rgba(0,0,0,.7) (D hsla(0,0%,100%,.7)); `.hasReplyLabels` always width 14px |
| `.MessagePane-headerExpand-clickable` | padding 0/margin 0; on pane hover (not `.hasLabel`) padding 9px, margin -9px 12px -9px 4px (step transitions); hover/focus icon → icon-base-hover |
| `.MessagePane-headerCollapse-clickable` | margin -11px -9px -11px 3px; padding 9px; `-icon` 14×14 relative top 2px; fill rgba(0,0,0,.7) |
| `.MessagePane-emailHeader` | 14px / **24px** / bold; relative top 1px; color rgba(0,0,0,.5) (D hsla(0,0%,100%,.5)); margin-top -4px; `.isSnippet` top 0; `.headerExpanded &` width 100%, user-select text |
| `.MessagePane-headerLabel` | inline-block; min-width 60px; padding-right 15px; `::before { content: attr(data-label) }` |
| `.MessagePane-emailHeader .ContactName` | color rgba(0,0,0,.8) (D .8); user-select text; cursor text; `.isFailedDraft` #ef8e8e; `.isOfflineDraft` #ce9ece |
| `.ContactName-expanded .ContactName-email` | color rgba(0,0,0,.5) (D .5); `.ContactName-email/-fullName` white-space pre; `-long` (>60 chars) pre-wrap + break-all; `.ContactName-external` color `var(--origin-color-icon-guest)`; `.ContactName-tooltip-detail` block 11px normal opacity .7; `.ContactName-copyIcon-clickable` pointer padding 8px 4px 8px 7px margin -8px 0 |
| `.MessagePane-reply/-reply-all/-forward` | inline-block; pointer; hidden in print |
| `…-clickable` (no label) | padding 0; margin 0; `transition padding .2s, margin .2s` timing `step-end`; on `.MessagePane-expanded:hover` padding 9px and margin: reply `-9px -10px -9px 0`, reply-all `-9px -10px -9px 8px`, forward `-9px -9px -9px 8px` (timing `step-start`); vertical-align middle; hover/focus → icon-base-hover |
| `…-icon` | width 0; height 14px; opacity 0; `transition opacity .2s linear, width .2s step-end`; pane hover → width 14px opacity 1 (`.2s linear` / `step-start`); fill rgba(0,0,0,.7) (D hsla .7); relative top -1px; `.shouldAlwaysShowMessageActions` width 14px opacity 1 (clickable margin `-9px -10px -9px 8px`, padding 9px, `66ms step-start`); `.quickTransition` 66ms |
| `…-clickable.hasLabel` (flag `REPLY_BUTTONS`) | inline-flex; align-items center; gap 4px; padding 4px 8px; transition none; icon top 0, line-height 0 |
| `.MessagePane-action-label` | color `var(--origin-color-text-base-subdued)` (rgba(0,0,0,.6)); nowrap; hover → text-base-default |
| `.MessagePane-iframe-wrapper` | margin 20px 0 8px; `.MessagePane-iframe-no-header` margin-top 0 |
| `.MessagePane-trashed-indicator` | margin 20px 0 12px; `-background` bg rgba(242,244,250,.96) (D #464b53), padding 6px 10px, radius 4px; span 12px/16px color #1e1e1e (D hsla(0,0%,100%,.9)) |
| `.MessagePane-tooltip-link` / `-failedTooltip` / `-hiddenUserSelectable` | underline / inline-block max-width 340px / opacity 0, block, user-select text |
| `.MessagePane-composeFormSeparator` | border-top 1px solid #ededed (D #5f6165); padding-bottom 17px; `-hasAutoResponses` border none, padding-bottom 14px |
| `.MessagePane-calendarNote` | email font; 14px; line-height 1.7142857143; margin-top 1px; padding-bottom 16px; user-select text; D color hsla(0,0%,100%,.9); `a` link-text-primary |
| `.MessagePane-unknownSender` | margin-bottom 10px (banner slot; no renderer found in this build) |
| `.PixelBlocking` | margin-left 8px; cursor default; relative top 3px; fill/stroke `var(--origin-color-text-base-subdued)` (rgba(0,0,0,.45)) |
| `.MessagePane-sensitivity-label` | inline; color text-base-subdued. `.sensitivity-label-shield` inline-block; margin-left 10px; margin-right -3px; padding-right 7px; vertical-align middle; in collapsed header relative top -2px inline-flex |
| `.MessagePaneHighlight` | absolute top 0; 10×4px; transform-origin top left; `transition transform 254ms cubic-bezier(.19,1,.22,1)`; opacity 0 (`.isVisible` 1); `::before` 4px bar bg `var(--origin-color-border-base-active)` left radii small, opacity 1 only in `Focus-THREAD_MESSAGES`/`_NEW_MESSAGES`/`AI_AGENT` regions |

### 3.7 Email body (shadow root stylesheet email.scss, page.js 67643; blockquote/quoting rules)
| Selector | Value |
|---|---|
| `.ShadowBody` | font `"SuperMailSans Email","Superhuman Adelle Email",…`; 14px (15px @1dppx); line-height 1.7142857143 (24px); margin 0; height auto; `overflow-y: hidden !important`; `width: inherit !important`; custom thin scrollbar (11/12px track, 7px thumb `rgba(0,0,0,var(--scroll-opacity))`, radius 100px; `--scroll-opacity` 0 → .5 on `.showScrollBar`) |
| `.ShadowHTML:not(.isMarketing) p` | margin 0; `p + p` margin-top 16px |
| `blockquote` | margin 0; padding 0 0 0 1.25rem; border-left 0; `:not([style*="border:none"])` left rule via `background-image: -webkit-linear-gradient(left, rgb(237,237,237) 75%, rgb(237,237,237) 75%)`, size 1px 1px, repeat-y, color rgba(0,0,0,.6) (D rule rgb(95,97,101), color hsla(0,0%,100%,.6)); `blockquote.gmail_quote` same with !important |
| `.Superhuman-quoting-ellipsis` | display block; height 16px; margin 0 0 8px; relative; bg transparent; 14px/16px; color rgba(0,0,0,.75) (D hsla(0,0%,100%,.85)); `.short-width` width 16px |
| `.Superhuman-quoting-ellipsis span` | block; absolute left 0; 24×24; cursor pointer; user-select none; opacity .4; `::before { content:"…"; font-family: sans-serif }` |
| `.Superhuman-quoting-ellipsis.isOpen span::before` | bg rgba(0,0,0,.05); padding 0 3px; border-radius 2px (D bg hsla(0,0%,100%,.5), color rgba(0,0,0,.75)) |
| `.sh-date` | detected date; `span.sh-date[data-date-isostring]`, tabindex 0, underline `::after` (same as summary); hover tooltip "Create Event" |
| `.sh-external-warning-banner`, `.sh-flush-top`, `.sh-small-pre`, `.sh-inline-video`, `.sh-signature`, `.empty-draft` | marker classes added by the renderer (banner tables with #fff8e5 bg; first flushable wrapper; `<pre>` ≤4000 chars & lines ≤500; inline `<video width=640 controls>`; detected signature; "Empty draft" text) |
| `email_vanilla.scss` (`style#superhuman-vanilla`; webpack module 4176 = page.js 67661, 124 rules; `IframeCss` map at 309496) | Applied only where `.styleUnquotedContent` / `.styleQuotedContent` are set (i.e. the part is not marketing). Scopes: `.styleUnquotedContent .unquoted-content`, `.styleUnquotedContent .sh-unquoted-content`, `.styleQuotedContent .sh-quoted-content`, `.sh-signature`, `.Signature-settings` (the scope element itself gets `top:1px !important; position:relative`). `*:not(.sh-preserve-font-family)` → `font-family: "SuperMailSans Email","Superhuman Adelle Email",color-emoji-override,sans-serif,"Apple Color Emoji",emoji-flag-fallbacks,"Segoe UI Emoji","Noto Color Emoji" !important` (legacy themes without SuperMailSans), `-webkit-font-smoothing: antialiased !important`, `font-feature-settings: initial !important`. `*:not(.sh-preserve-font-size,.fake-selection,.fake-original-selection)` → `font-size: 14px !important` (15px + letter-spacing 0 @1dppx); inside it `h1` 19px (relative top 2px), `h2` 17px (top 3px), `h3` 15px, `h5` italic, `h6` 13px italic (each also `h* *`). `*:not(.sh-preserve-line-height)` → `line-height: 24px !important`. `pre, code, pre *, *[style*=monospace]` (`:not(.sh-preserve-font-family)`) → `"Superhuman Consolas Email", monospace, emoji-flag-fallbacks !important; 14px; line-height 20px; white-space pre-wrap; word-break break-word`; `pre[style*="555"]` dark-theme colour fix. `a[href]:not(.sh-preserve-color)` (+ `.sh-color-blue` / `.sh-color-black` descendants) → link colour normalisation. Senders/renderer opt out per element with `sh-preserve-font-family` / `sh-preserve-font-size` / `sh-preserve-line-height` / `sh-preserve-color` |
| `.Shadowbox.SandboxedRender` host | `.hasWideEmailContent` toggles wide layout (3.19) |

### 3.8 Attachments (css 26870–27530, 36120–36430)
| Element | Value |
|---|---|
| `.MessagePane .AttachmentList` | margin 16px 0 0 -8px; flex; wrap; `.Attachment` flex 0, flex-basis `calc(25% - 8px)`, margin 0 4px 8px 4px; `.downloadLine` flex-basis 100% |
| `.AttachmentList .downloadAll` | inline-block; margin-left 3px; padding 4px 4px 5px 0; 12px/16px; color #000 (D #fff); opacity .4 when idle (hover brighter); hidden in print |
| `.Attachment` | relative; pointer; radius 4px; min-width 120px; max-width 154.16px; `transition box-shadow 250ms`; hover `0 1px 3px 0 rgba(0,0,0,.3)` (D .7); active none; bg `var(--origin-color-background-elevated-accent)` (marketing: `var(--origin-neutral-10)`, legacy #dce2ea/#555b64); `::after` padding-top 66.67% (3:2) |
| `.Attachment-overlay` | absolute inset 0; bg #000; radius 4px; opacity 0 → .5 on hover (`.125s linear`); pointer-events none; z 1 |
| `.Attachment-image` | absolute inset 0; `transition opacity .256s linear`; `img` 100% cover; `.Attachment-image-border img` radius 4px; `-image-overlay` radial-gradient rgba(255,255,255,.15)→rgba(0,0,0,.15), mix-blend overlay, `.1s cubic-bezier(.4,0,1,1)` |
| `.Attachment-container` | absolute inset 0; padding 8px |
| `.Attachment-name` | 12px/16px; top 1px; color rgba(0,0,0,.7) (D hsla .7); max-height 32px; 2-line clamp; pre-line; `transition max-height,-webkit-line-clamp .125s` |
| `.Attachment-progress-bar` | z 2; height 4px; radius 2px; bg #fff; margin-left 6px; top 12px; `-inner` bg `var(--origin-color-background-brand-default)` (#72c0ea), min-width 10%, `transition width 100ms ease` |
| `.Attachment-bottom-container` | absolute left 8px bottom 9px; width `calc(100% - 16px)`; flex space-between; height 16px |
| `.Attachment-fileType` | 12px / 12px / bold; top 3px; color **#8a9ab0**; uppercase; nowrap; padding 0 6px; max-width `calc(100% - 20px)`; `::before` white pill (#fff, top -5px, height 19px, radius 2px, z -1); `.isSpreadsheet` #8ecc8b; `.isPresentation` #f58461; `.isDocument` #88afe6; `.isPdf` #f77b7b; `.isCalendarInvite` #ac88e6; `.isDesignDoc` #ffb94f; `.isFileTypeHidden &` opacity 0 |
| `.Attachment-download` | margin-right 2px; opacity 0 → 1 on container hover (`150ms ease`), margin-left 4px; `-icon` padding 4px margin -4px; `--origin-color-icon-base-default: var(--origin-color-button-subdued-content-default)` (hover `…-states`); `.overlay-download-button` icon white |
| `.Attachment-remove` | 12×12 white × SVG; absolute top 9px right 8px; opacity 0 → 1 on hover |
| `.Attachment-isInline` | display none |
| `.SmallAttachmentCard` | relative; z 1; pointer; radius 4px; bg `var(--origin-color-background-elevated-accent)`; same hover shadow; **184×28px**; margin 4px 0 3px 8px; padding 6px; inline-flex |
| `.SmallAttachmentCard-fileType` | same type colours; inline-block; float left; max-width 50%; `::before` top -4px height 18px |
| `.SmallAttachmentCard-name-part` / `-name` | inline-block, overflow hidden, padding-left 8px, flex 1 auto / 12px/16px top 1px color `var(--origin-color-text-base-default)` (rgba(0,0,0,.7)); max-height 16px; nowrap; ellipsis; block |
| `.SmallAttachmentCard-progress-bar` | 4px; radius 2px; bg #fff; width 64px; float right; top 8px |
| `.SmallAttachmentCard-download` | width 0; opacity 0 → hover width 16px opacity 1, margin 0 2px 0 4px (`150ms` step/ease); `-icon` height 16px |

### 3.9 AttachmentPreview lightbox (css 142390–143120)
| Element | Value |
|---|---|
| `.ReactModal__Overlay` | bg `rgba(0,0,0,.9) !important`; opacity 0 → 1 `150ms ease-out`; before-close back to 0 |
| `.AttachmentPreview-content` | transparent; inset 0; padding 0; absolute |
| `.AttachmentPreview-header` | absolute top 8px (`.isDocument` 0); width 100vw; z 99; min-height 30px; `-header-container` width 729px (document: 92vw, max 980px) margin auto flex |
| `.AttachmentPreview-download` | flex; pointer; margin-top 4px; padding 12px; hover opacity .7; `-icon` 13×13 (white arrow) margin-right 6px; `-label` 12px/12px bold white right-aligned; hidden for documents |
| `.AttachmentPreview-info` | flex; margin auto; padding 12px; hidden for documents |
| `.AttachmentPreview-type` | 12px/12px bold uppercase; color rgba(0,0,0,.9) on white pill (`::before` as attachment); margin-top 4px; margin-right 6px; same `.is*` colours |
| `.AttachmentPreview-name` | 12px/12px bold **white**; padding-top 4px (name truncated to 75 chars + "…") |
| `.AttachmentPreview-close-container` | padding 12px; pointer; margin-left 67.5px; margin-top 5px; hover .7; `-closeIcon` 12×13 white × |
| `.AttachmentPreview-controls` | absolute; margin 0 3vw; width 94vw; top `calc(40% + 60px)`; height 50px; margin-top -25px; z 98; pointer-events none |
| `.AttachmentPreview-chevronContainer` | inline-block; width 7vw; opacity 0; `transition opacity 150ms ease`; `.isVisible` opacity 1, pointer, hover .7; chevrons 27×50 white stroke 2 |
| `.AttachmentPreview-carousel` | 100vw × 100%; overflow hidden |
| `.AttachmentPreview-item` | absolute; display table; text-align center; min-height 80%; width 80vw; top 60px; `transition transform 300ms cubic-bezier(.19,1,.22,1)`; document `.inFocus` top 0, height 100%, max-width 900px, z 101 |
| `.AttachmentPreview-image-container` | `transition transform 250ms cubic-bezier(.19,1,.22,1)`; max-height 80vh (native-no-backdrop: `calc(.8*calc(100vh - var(--native-tabbar-height)))`); max-width 80vw; `.inFocus` scale(1); `.toLeft/.toRight/.toNextLeft/.toNextRight` scale(.85) delay 50ms |
| `.AttachmentPreview-image-inset` | shadow `0 0 1px 0 hsla(0,0%,100%,.3) inset, 0 15px 12px 0 rgba(0,0,0,.22), 0 19px 38px 0 rgba(0,0,0,.3)`; pointer; inline-block |
| `.AttachmentPreview-image` | block; margin auto; max 80vh/80vw; checkerboard `#d0d0d0` 16px on #fff; z 99 |
| `.AttachmentPreview-image-alt-text` | 12px/12px bold white |
| `.AttachmentPreview-shadowLeft/Right` | 3vw edge gradients `rgba(0,0,0,.5)→0`; z 100 |
| `.AttachmentPreview-footer` / `-counter` | top 93% / 12px bold white; inline-block; radius 2px; padding 6px; bg rgba(0,0,0,.9); `.hidden` opacity 0 `.2s ease-out` |
| `.AttachmentPreview-item-eml .AttachmentPreview-eml-wrapper` (css 142618) | flex; align-items/justify-content center; height 100% |
| `…-eml-container` | pointer-events all; bg #fff; color rgba(0,0,0,.9); radius 4px; shadow `0 0 1px 0 hsla(0,0%,100%,.3) inset, 0 15px 12px 0 rgba(0,0,0,.22), 0 19px 38px 0 rgba(0,0,0,.3)`; padding 24px 32px 0; width `min(72vw,720px)`; max-height 80vh; overflow hidden; text-align left; flex column; user-select text; cursor text |
| `…-eml-subject` / `…-eml-header` | 21px/32px normal, top 3px, rgba(0,0,0,.9), margin-bottom 16px / 14px/24px bold, top 1px, rgba(0,0,0,.5) |
| `…-eml-headerLabel` / `…-eml-headerValue` / `…-eml-recipientEmail` / `…-eml-date` | inline-block, min-width 60px, padding-right 15px, `::before { content: attr(data-label) }` / rgba(0,0,0,.8), user-select text, cursor text / rgba(0,0,0,.5) / rgba(0,0,0,.5), selectable. (`-eml-recipient`, `-eml-recipientName` exist in JS 340812 without CSS) |
| `…-eml-scrollable` / `…-eml-bodyContent` | margin-top 20px; padding 19px 0 32px; border-top 1px solid rgba(0,0,0,.08); flex 1; min-height 0; overflow-y auto / width 100% |
| `…-eml-attachments` / `…-eml-attachments-list` | margin-top 16px; padding-top 15px; border-top 1px solid rgba(0,0,0,.08) / grid `repeat(auto-fill, minmax(120px,1fr))`, gap 12px, max-width 100% |
| print | `.MainContainer.has-attachment-preview` hides everything else |

### 3.10 CalendarInvite (css 39943–40600)
| Element | Value |
|---|---|
| `.CalendarInvite` | margin-bottom 16px; bg `var(--origin-color-fill-base-accent)` (#fafafa / #2f3237); color `var(--origin-color-text-base-default)` (rgba(0,0,0,.75) / hsla .85); 14px/24px; top 1px; radius 4px |
| `.CalendarInvite-image` | top radii 4px; height 176px; cover; bg-position-x 50%; default `default.71079d40541bae2356dc.jpg`; variants `1on1 beach birthday call coffee dinner drinks exercise flight hike breakfast lunch meeting party tea` (`/~backend/build/{name}.{hash}.jpg`) |
| `.CalendarInvite-status-update` | absolute top 16px left 24px; margin-left -7px; border 1px solid rgba(0,0,0,.08); radius 4px; bg hsla(0,0%,100%,.95); padding 4px 7px 0; max-width `calc(100% - 24px)`; color rgba(0,0,0,.75); bold |
| `.CalendarInvite-rows` / `-row` / `-question` / `-property` | padding 24px (top 28px), last row margin 0 / flex row, margin-bottom 16px / min-width 92px, inline-block, bold / padding-left 12px; `div` padding-top 4px inline, user-select text, pre-wrap |
| `-property-who` | max-width `calc(100% - 92px)`; `-where/-about/-video-link` overflow-x overlay, `a` link-text-primary |
| `a.CalendarInvite-showmore` | bold; block; margin-top 16px; color text-base-accent; hidden in print |
| `-property-files > div` | grid `repeat(3, minmax(120px,154.16px))` gap 8px |
| `.CalendarInvite-rsvpButton` | height 28px; inline-block; radius `var(--origin-radius-button-small)`; border 0; pointer; margin-top -4px; padding 0 12px; color `var(--origin-color-button-ghost-content-default)` (rgba(0,0,0,.35)); margin-left 16px (first 0); 14px/24px bold; `transition all 150ms ease`; hover/focus/active/`.isSelected` bg `var(--origin-color-button-ghost-fill-active)` (rgba(84,172,220,.12)); `.right` float right; hidden in print |
| `.CalendarInvite-rsvpAlert` | flex column gap 8px |

### 3.11 ReadStatus & ReadStatusDetail (css 107031–107800)
| Element | Value |
|---|---|
| `.ReadStatus` | inline; hidden in print; `-check-container` padding 8px 6px; margin -8px -8px -8px 0; inline-block |
| `.ReadStatus-single-check`, `-double-check` | height 10px; translateY(-2px); svg block; stroke #000 (D #fff); double sets `--origin-color-icon-base-subdued: var(--origin-color-icon-base-default)` (both ticks solid); single draws second tick in `icon-base-subdued` |
| `.ReadStatusDetail` | color `var(--origin-color-tooltip-content-default)` (#ebeef2 / #18191b); bg `var(--origin-color-tooltip-background-default)` (#45494e / #f5f5f5); radius `var(--origin-radius-small)`; padding 5px 0 3px; margin 0 -4px; text-align left |
| `.header` / `.content` / `.footer` | color `var(--origin-color-text-light-subdued)` (#989da2), margin-bottom 2px, padding 0 9px / padding 0 9px, max-height 158px, overflow-y auto, `.scrolling` (≥7 rows) padding-right 0 / margin 0 9px, padding-top 7px, border-top 1px solid `var(--origin-color-border-base-default)` (#56595e / #dcdcdc), ellipsis |
| `.ReadStatusDetail-row` | table-row; height/line-height 24px; children `div.device.ReadStatusDetail-cell` and `div.name.ReadStatusDetail-cell` are `display: table-cell` (css 107038); `.device` min-width 24px center (desktop icon 16×11 aria "Opened on desktop", mobile 10×15 aria "Opened on mobile"); `.name` padding-left 4px, ellipsis, max-width 50vw; `div.datetime` normal, padding-left 6px, `DateTime exact-compact` + `span.ReadStatusDetail-relativeDate` " (relative-compact)" when today, margin-left 4px (page.js 316415–316445) |
| `.ReadStatusDetail-InvitePrompt` | padding 12px 12px 8px; bg `var(--origin-neutral-90)` (#2f3237 / #fcfcfc); margin 0 -7px -3px; bottom radii 4px; flex row gap 8px space-between; `.InvitePrompt-Detail` 400/16px, letter-spacing .2px, max-width 175px, color text-light-subdued; `.InvitePrompt-Button` 12px/16px/600, margin-top 7px, color link-text-primary; `.InvitePrompt-Dismiss` 20×20 padding 4px top -2px right -4px |
| `.ReadStatusFooterTooltip` | z-index 0 |

### 3.12 Footer hints & markers (css 112465–112620, 110349–110520, 18122)
| Element | Value |
|---|---|
| `.MessageFooterHint` | 12px / **24px** / bold; relative top 1px; padding 0 2rem 28px; color `var(--origin-color-text-base-accent)` (rgba(0,0,0,.35)); nowrap; ellipsis; margin-top -16px (`.hasComposeForm` -12px); `.BillingInfoHintFooter` fadeIn 100ms |
| `.MessageFooterHint.MessageFooterIndicators` | flex; space-between; hidden in print; `.ReadStatusFooter` text-align right, margin-left auto, ellipsis, `.paddingLeft` 8%; indicator footers `.large` max-width 70%; `.TeamReplyFooter-separator` margin 0 4px color text-base-accent |
| `.ThreadShareMarker-body` | 14px/16px/600; margin-right .5rem; color text-base-accent (rgba(0,0,0,.4)); `.hasLink:hover`/`.clickable` pointer, hover link-text-primary; `.animate` text gradient `#a87de8→#5cc3fa` `threadShareMarkerAnimation 3s linear infinite` |
| `.ThreadShareMarker-datetime` | 12px/16px normal; right; white-space pre; letter-spacing .017em; color text-base-subdued |
| `.ThreadShareMarker-show-trashed-message` | pointer; color `var(--origin-color-link-text-primary)` (#54acdc) |
| spacing | `.MessagePane:not(:has(.MessageFooterHint)):has(+ .ThreadShareMarker)` margin-bottom 20px; `.ThreadShareMarker + .SlackSyncMarker` margin-top 20px |

### 3.13 Skeletons
| Element | Value |
|---|---|
| `.PlaceholderRender` | width 100%; `-line` height 8px, margin 8px 0, overflow hidden; `::before` 880px shimmer gradient, `animate-placeholder 4s linear .5s infinite`; line widths 65%, 100%, 90%, 3% (singleLine: 100%) |
| `.Loading-skeleton` | bg rgba(0,0,0,.08); 100px highlight `linear-gradient(90deg, rgba(255,255,255,0) 0, rgba(255,255,255,.2) 20%, rgba(255,255,255,.5) 60%, rgba(255,255,255,0))`; `animation: shine 2s ease infinite`; radius 4px; height 16px; width 100% |

### 3.14 LinkPreview (css 187362–187440)
| Property | Value |
|---|---|
| position | absolute bottom 0 left 0; z 100; padding 0 6px 0 7px; border-top-right-radius 6px; nowrap; pointer-events none |
| colour | color `var(--origin-color-text-base-default)` (rgba(0,0,0,.7)); bg `var(--origin-color-background-base-default)` (#fff / #363a40); shadow `0 0 6px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1)` (D + `0 1px 0 0 hsla(0,0%,100%,.1) inset`) |
| states | `.expanded` overflow hidden, `transition width 150ms linear`; `.hidden` opacity 0 `transition opacity 1500ms ease` |
| `.LinkPreview-text` | 12px/24px; font `".SFNSText-Regular", BlinkMacSystemFont, "Helvetica Neue", "Segoe UI", Arial, sans-serif`; max-width `calc(100vw - 13px)`; inline-block; ellipsis |

### 3.15 EmailPreviewWindow (css 137935–138200, 139422)
| Element | Value |
|---|---|
| `.EmailPreviewWindow` | relative; flex column; max-width 570px; width `calc(100% - 48px)`; height 533px; radius 16px; shadow `0 0 2px rgba(20,20,19,.12), 0 6px 24px rgba(20,20,19,.12)`; overflow hidden; bg #fff; padding 40px 24px 0 |
| `-chrome` | absolute top 0 inset-x 0; height 32px; flex; top radii 6px; shadow `0 .5px .5px rgba(0,0,0,.05)`; `::before` bg rgba(245,245,245,.8), `backdrop-filter: blur(21.39px)`, mix-blend hard-light, inset `0 .5px 1.5px hsla(0,0%,100%,.5)` |
| `-trafficLights` / `-dot` | flex gap 6px, absolute left 13px top 12px / 8×8 circle, transparent, border .5px solid #d7d2d2 |
| `-addressBar` | absolute centered top 6px; 339×19; 8px font; color rgba(0,0,0,.4); border .6px solid #edecec; radius 2px |
| `-threads` / `-thread` | flex 1 1 0, margin-top 12px, overflow hidden / flex baseline, padding 12px 0, max-height 48px, `animation: email-preview-row-enter .35s ease backwards` delay `var(--epw-row-delay,0ms)`, `.is-hidden` collapses (max-height 0, opacity 0); reduced-motion disables |
| `-from` / `-subject` / `-date` | 12px/16px 600 flex 0 0 35% rgba(0,0,0,.85) ellipsis / 12px/16px 400 flex 1 rgba(0,0,0,.5) ellipsis / 10px/12px rgba(0,0,0,.4) right nowrap |
| `-emptyState` / `-contactDot` | 12px/20px rgba(0,0,0,.5) centered padding 32px 16px max-width 360px / 8px circle absolute-left vertically centered |

### 3.16 Nudge (css 207876–208230, 208473–208600)
| Element | Value |
|---|---|
| `.Nudge-tjr-container` | flex row; gap 8px; line-height 16px; padding-right 12px; `-avatar` 14×14; `-content` flex column gap 4px, overflow-wrap anywhere; `-actions` flex row gap 10px height 24px |
| `.Nudge-tjr-actions button` | 12px / 12px / 600; top 3px; `transition color 200ms ease`; `:disabled` opacity .5; `.Nudge-tjr-action-approve` rgba(54,160,218,.8) → hover #36a0da; `.Nudge-tjr-action-reject` text-base-subdued (rgba(0,0,0,.4)) → hover .6 |
| `.RightPane-nudge .Nudge-container` | flex; line-height 20px; flex 1 1 auto; padding-right 12px; `text-wrap: pretty` |
| `.Nudge-Icon` | relative top 3px; 14×14; inline-block; margin-right 8px; `[fill*=red]` / `[stroke*=red]` → `var(--origin-color-text-base-default)` (rgba(0,0,0,.9) / D hsla(0,0%,100%,.8)) |
| `.Nudge-default-reminders` / `.Nudge-header` / `.cta` | line-height 16px / 600, margin-bottom 12px / color `var(--origin-color-link-text-primary)` (rgba(84,172,220,.8); D .85), line-height 20px, margin-top 10px, 600, `transition color 200ms ease`, hover #54acdc; legacy themes uppercase |
| `.Nudge-button` | 12px / 12px / 600; padding 3px 4px 1px; color rgba(0,0,0,.75); radius 2px; bg `linear-gradient(274deg, #d9e3ff 0%, #ffe8ff 100%), #27292d`; inline-block; relative top -1px; align-self center; flex-shrink 0; legacy themes uppercase |
| `.Nudge-close` | flex 0 0 auto; cursor pointer; relative top 3px; 12×12 content-box with padding 12px / margin -12px (36px hit area); `[fill*=red]` → `var(--origin-color-text-base-subdued)` (rgba(0,0,0,.4) / D hsla .4). Rendered by `RightPane-nudge-container` (generic dismiss, 426863) and inside the team-join-request nudge (427079, metric `ui.dismiss_sidebar_nudge`) |
| `.Nudge-slack-logo` | 20×20 circle; bg #4a154b; flex center; flex-shrink 0; margin-right 8px; svg 12×12 (aria "Slack") |
| `.Nudge-slack-copy-link` / `-subject` / `-actions` | flex column, gap 4px, flex 1 1 auto, min-width 0, `p` margin 0 / 12px/16px/600, top 1px, ellipsis / flex, gap 8px; `button` 12px/16px/600, color `var(--origin-color-link-text-primary)` (#54acdc; `--origin-color-text-brand-default` in the superhuman theme), padding 4px 10px 4px 0, no border/background, pointer, text-transform none. Copy: "Paste this conversation link into Slack to loop in your team. Your team can then see the emails, read the comments, and leave comments right from Slack." + link "Learn more »"; confirmation "Conversation link copied to clipboard." (426470) |

### 3.17 Wide-email mode (flag `WIDE_EMAILS`; css 27730–27830)
When `.ThreadPaneView.isVisible:has(.MessagePane-expanded .hasWideEmailContent)`:
| Target | Value |
|---|---|
| `.ActionPane-floating` | pointer-events none (back button keeps auto) |
| `.layout-ThreadPane`, `.ThreadPane` | min-width 0; overflow visible |
| `.ThreadPane-header-container` | relative; when header `.isScrolled`, `::before` paints a full-width bg strip: top 0; bottom -1px; left `calc(-1*(100cqw - 100%) + calc(40px + 4rem))`; right 2rem; z -1; bg base-default |
| `.MessagePane`, `.ThreadPane-table` | min-width min-content; table margin 0, padding 0 2rem |
| `.ThreadPane-messages` | align-self flex-end; width `calc(100cqw - calc(40px + 4rem) - 2rem)`; max-width none; margin-right 2rem; 1px transparent side borders; `.isScrolledFromLeft` border-left-color rgba(0,0,0,.085) (D hsla .085); `.isScrolledFromRight` border-right-color same |
| `.MessagePane-expanded` | width `calc(640px + 4rem)`; min-width min-content |

---

## 4. Behavior & interactions

### 4.1 Message item model & default expansion (page.js 247720–247775)
State lives in the Baobab tree at `threadPane.messageItems[id]` (and `threadPane.visibleMessagePaneItems`,
`threadPane.messageIds`, `threadPane.messageId` = focused, `threadPane.hasNewMessages`, `threadPane.threadId`).
Item shape:
```
{ id, messageId|null, superhumanOwnDraftId|null, draftId|null, hasRender, showPlaceholder, date,
  materialized, isShared, expanded, unread, isTrashed, headerExpanded, hasDraft, superhumanDraftId, detectedDates }
```
Rules:
* `unread = index >= firstNewUnreadIndex && message.isUnread()` (only messages after the first new unread count).
* `isTrashed = message.isTrash() && !view.includesTrash() && !view.isSearch()`.
* `expanded = prev.expanded || !!draftId || unread || isShared` — except trashed items keep their previous value (collapsed by default). Read messages collapse; the last real message is always kept expanded via `canCollapseItem`.
* `canCollapseItem(item, items)`: false for drafts, shared items, and the last real (non-comment) message.
* `materialized`: items are materialised lazily (`MaterializeThreadPane`, budget 2 per expanded / 1 per collapsed); un-materialised items render as `div.MessagePane.MessagePane-collapsed.invisible`.
* `showPlaceholder && !hasRender` → collapsed row shows shimmer snippet; expanded shows `PlaceholderRender`.
* Interleaved markers are inserted by date: sharing started/stopped (`SharedThreadMarkers`), reminder returned, trashed-message marker, comments.

### 4.2 Expand / collapse (ThreadMessages 326760–326900)
| Trigger | Behaviour |
|---|---|
| Click collapsed row | expand (`toggleExpand`). Trashed items toggle freely. |
| Click expanded header (`collapseHandler`) | collapse if `canCollapse`; scheduled shared drafts ignore. |
| 3 consecutive click-expands / click-collapses | hint "Hit [shift][O] to instantly expand all messages!" / "…collapse all messages!" |
| `o` (command "Expand / collapse current Message") | `_toggleExpansionCycle`: if body has quoted content → collapsed→expanded; expanded→show quoted (if already showing quoted and collapsible → collapse); if not collapsible → just toggle quoted. Without quoted content → plain toggle. Then re-focus/scroll to message. Hint on first use: "Next time, hit [O] to instantly expand a message!" / "…collapse a message!" |
| `shift+o` (`ToggleExpandAll`) | if any visible item collapsed → expand all, else collapse all collapsible; adds `.ThreadPane-no-expansion-transition` to `.ThreadPane-messages`, records `threadPane.toggleAll {to, firstItemIndex}` so the first on-screen message keeps its position. |
| `enter` | in NEW_MESSAGES region → show new messages; if focused message expanded → if it has a draft and no text selection → focus the draft, else Reply All; if collapsed → expand. |
| `escape` / `backspace` | if focused message is expanded and collapsible → collapse; else `NavigateBackAction` (to list; `escape` uses back-stack). Ignored while a dialog is open. |
| `shift+h` ("Expand / collapse Message header") | toggles `headerExpanded` for focused message. |
| Collapsing while focus is on that message | focus region reset to THREAD_MESSAGES. |
| `.MessagePane-expanded` box-shadow | animates `.4s` on expand; header icons fade in on hover (step transitions so width changes don't tween). |

### 4.3 Header "Details" (expand/collapse header; MessageHeader 316931, 317148)
* Collapsed header shows participants summary + reply/reply-all/forward icons (hover-revealed, or always when message focused / `showMessageActions`) + date (`DateTime` default format; hover tooltip `{Dow}, {Mon} {d} {yyyy} at {h}:{mm} {TT} TZ`, placement right).
* Click on participants label or the expand chevron → `threadPane.messageItems[id].headerExpanded = true`. Expanded header lists `From`, `To`, `Cc`, `Bcc` rows with `ContactName` in expanded form (`Name <email>`; "Unknown" when no email), date in `expanded` format (`{Weekday}, {Month} {d} {yyyy} at {h}:{mm} {TT} TZ`) top-right with ReadStatus and a collapse chevron. Hints: "Next time, hit [shift][H] to instantly expand a message header!" / "…collapse…". Tooltip on chevron: "Expand Message Header" / "Collapse Message Header" + key shift H.
* Copy inside the expanded header → `CopySelectedRecipientsAction` (hint "Recipients copied to clipboard.").
* `MessageParticipantList` rules: `sender` (or raw `from` for SPAM, full names) + `" to "` + recipients (bcc appended) when expanded and (`participantCountWithoutMe() > 1` or all messages from me); all-me → "Note to self" (or "Me to Bcc: Me"); `showSenderFullNames` setting → format `fullname-excluding-me`; narrow container (`hasReplyLabels`) → condensed `sender to lead +N`.

### 4.4 Scrolling (ThreadMessages.onScroll 326790)
* `scrollTop > 0` → header gets `.isScrolled` (bg + 1px border + gradient fade-in) and `.ThreadPane-messages.isScrolled` (margin-top -12px). Horizontal: `.isScrolledFromLeft/Right` when `scrollWidth > clientWidth`.
* Scroll also calls `onShowAllMessages` (dismisses the new-messages tether) and shows a "pop out" hint if the focused draft scrolls out of view.
* Body horizontal scrollbars (`.ShadowBody.showScrollBar`) appear on mousemove over a wide body and hide after `SCROLLBAR_MOUSEMOVE` = 1000 ms unless the pointer is within 200px of the bottom edge.
* `ThreadMessagesPositioner` keeps the focused message in view, honours `MESSAGE_PANE_MARGIN_BOTTOM` = 28px, pins scroll to bottom when content grows while at bottom (tolerance `STATUS_BAR_HEIGHT`).
* `MessagePaneHighlight` bar: on focus change becomes `.isVisible` for 300 ms, transform `translateY(offsetTop+1.5px) scaleY((offsetHeight-3)/UNIT)` (comments use 4px inset and translateX `calc(2rem - 16px)`).

### 4.5 Keyboard shortcuts (regions: THREAD_MESSAGES_HEADER, THREAD_MESSAGES, THREAD_MESSAGE_CALENDAR_INVITE, THREAD_MESSAGES_NEW_MESSAGES, ACTION_PANE, AUTO_RESPONSES)
| Keys (mousetrap) | Action | Source |
|---|---|---|
| `n`, `ctralt+n` / `p`, `ctralt+p` | focus next / previous message (`dynamicTopSpace`); at last message `n` re-focuses last | 326297 |
| `down`, `ctralt+j` / `up`, `ctralt+k` (repeaters) | scroll within message, then move to next/prev; at first → focus header region; at last with new messages → NEW_MESSAGES region | 326297 |
| `left` / `right` | scroll body horizontally; `left` with nothing to scroll → focus ACTION_PANE | 326297 |
| `g g`, `mod+up`, `home`, `shift+p` | jump to top | 326189, 326297 |
| `shift+g`, `mod+down`, `end` | jump to bottom | |
| `pageup`, `shift+space` / `pagedown`, `space` | page up / down | 326189 |
| `enter` | expand / reply-all / focus draft (4.2) | 326349 |
| `tab` | focus first actionable: calendar RSVP buttons, Auto Responses chip, or draft | 326363 |
| `escape`, `backspace` | collapse or back to list (also in ACTION_PANE, READ_ONLY_SNIPPET) | 326054 |
| `o` / `shift+o` / `shift+h` | expand-collapse current / all / header (palette titles "Expand / collapse current Message", "Expand / collapse all Messages", "Expand / collapse Message header") | 326128–326160 |
| `r` / `a` / `f` | Reply / Reply All / Forward | 326056 |
| `shift+r` / `shift+a`, `shift+enter` / `shift+f` | Reply / Reply All / Forward **pop out** | 326160–326185 |
| `mod+shift+o`, `mod+shift+c`, `mod+shift+b`, `mod+shift+s`, `mod+shift+f` | Reply All, Change To / CC / BCC / Subject / From | 326220–326290 |
| `mod+shift+i` | Instant Intro (move sender to BCC) | 326200 |
| `mod+shift+a` | Share Availability | 326190 |
| `b` | Create Event (AI) | 326060 |
| `m`, `mod+shift+m`, `mod+alt+m` | Comment (multiplayer) | 326082 |
| `shift+n` | Show new messages, else focus last message | 326317 |
| `mod+c` | Copy message (or conversation on second press) — hints "Message copied to clipboard. Hit [⌘][V] to use as new draft." | 326297 |
| `mod+u` | Unsubscribe (4.14) | 326056 / 357693 |
| `i` | Summarize / toggle summary (TL;DR); palette title "Summarize Conversation", or "Show Summary" when a summary exists but has not been seen yet (`!firstSeenAt`) | 357691, 324145, 326028 |
| `mod+o` | Open command (links & attachments) | 343329 |
| `mod+p` | Print (command palette entry) | 349239 |
| `e` / `shift+e` | Mark Done / Mark not Done | 357691 |
| `u` / `s` / `shift+m` / `h` | toggle read / star / mute (Gmail only) / Remind Me (palette command keyCode `H`, 349732). In the thread regions `h` **and `mod+shift+h`** are additionally bound to `showBulkActionRemindTooltip` (hint `BULK_ACTION_REMIND` when there is no exact selection) | 357691, 357699 |
| `y`, `]`, `[` | remove current label (archive-from-label) | 357691 |
| `!` / `#`, `del` / `\`, `alt+3` | Spam / Trash / Trash (UK keyboard, `shift+3`) | 357691 |
| `shift+y` | remove all labels (Gmail) | 357693 |
| `j` / `k` | next / previous conversation (also via UpDownButtons; hints "Next time, hit [J]/[K] to instantly open the next/previous conversation.") | 323936 |
| `mod+k`, `mod+shift+k` | Command palette | 353212 |
| In body (shadow): `Tab` | handled by `_innerDomKeyDown` → `onTab`; `Esc` blurs and sets right pane to contact pane | 317655 |
| In body: `mod+c` on a focused link / `.sh-date` | copies URL / date text (`"…" copied to clipboard.`) | 317850 |
| AttachmentPreview: `esc`, `left`, `right`, `enter` | close, previous, next, download | 341062 |
| CalendarInvite: `enter`/`space` RSVP; `escape` back; `right`,`down`,`ctralt+j`,`ctralt+n`,`tab` next button; `left`,`up`… previous | 315853 |

### 4.6 Body rendering pipeline (RendererStatic.renderMessageInIframe 266285–266420; MailJanitor 230630–230900)
1. **Sanitize** with DOMPurify 3.4.17 (`MailJanitor.clean`): `WHOLE_DOCUMENT:true, RETURN_DOM:true, ALLOW_UNKNOWN_PROTOCOLS:true, ADD_ATTR:["src-cid"]`, optional `FORBID_TAGS`. Pre-pass strips `<title>`, escapes bare `<user@host>` tokens. Hooks: remove AMP `<style amp4email-boilerplate|amp-custom>`, strip `<!-- -->` wrappers from `<style>`, honour `<base href>` (http/https, not localhost) for `href/src/background/poster`, parse `application/ld+json` potentialAction → `actions` (shown as header status link), extract schema.org `EventCancelled/EventRescheduled` → `calendarData`.
2. **Linkify** (`ws.A.element`, adds `<wbr>` to long links) and **date detection** (`DateDetection.decorate` → `span.sh-date[data-date-isostring]`) relative to `sentAt`.
3. **Layout in a hidden iframe** (`createIframe`: `sandbox="allow-same-origin"`, `style="position:absolute;left:-2000px;width:800px;height:0"`, document CSP `default-src 'none'; style-src 'unsafe-inline'`) to measure `width/height` and to resolve CSS. `_cleanRenderedDom` ("carbonize"): `_updatePreWhitespaceMode` (`sh-small-pre`), `_fixExternalWarningBanners` (`sh-external-warning-banner` for `table[align=left]` with `#fff8e5`), `_markFlushTopWrapper` (`sh-flush-top`), `_extractBodyTagAttributes` (class/id/style/bgcolor of `<body>` → applied to `.unquoted-content`).
4. **Read-status pixels**: `findReadStatusPixels` = `<img src>` whose decoded URL contains a known tracker substring (list `cR.Itw`, e.g. `r.superhuman.com`, `list-manage.com/track/open`, `mandrillapp.com/track`, `t.hubspotemail.net/e2t/o`, `email.mixmax.com/e/o`, `/wf/open`, `google-analytics.com/collect`, 83 entries at 127226) **or** rendered width ≤4 and height ≤4 px. Their `src` is replaced with a transparent placeholder, `srcset/sizes` removed, width/height forced to 1; URLs stored in `readStatusUrls`.
5. **Links**: `findLinks` collects all `a[href]` with text (or img alt), excluding `blockquote a`; detects `unsubscribeLink` (and `List-Unsubscribe` header handled separately).
6. **Quote split**: `findQuotedPortion(previousRenderDom, previousMessage)` — locates the previous message's text inside this one (`lastRangeContaining`), with special cases for HelpScout (`blockquote.gmail_quote`), Zendesk (`.zendesk_quote`, `.zd-comment > table`), "On … wrote:" blockquotes (`_findOnWroteBlockquoteRange`), Outlook-style quote headers (`_findQuoteHeaderRange` with From/Sent/To separator), external-warning banners, and merges adjacent signature ranges. Without a previous message → `findSignatures()` (typical signature patterns, extended backwards over sender name / empty nodes). Matched nodes are **removed** from the unquoted DOM and concatenated into `quotedDom`; `hasQuotedContent = nodes.length > 0`.
7. **Marketing classification** (`RenderModel.getCurrentMarketingSignals`): any `[align=center]` (not `<hr>`), any element with a real `style="border:…"` (ignoring Outlook `windowtext 1pt`), `.Superhuman-marketing`, or a CSS-centered button (`text-align:center` + `a[style*=display:block|inline-block]` with padding/height/line-height). Bypassed for `mailer-daemon@`/`postmaster@`. Computed separately for unquoted and quoted parts. Marketing bodies: no vanilla font normalisation, white background even in dark theme, no link-open hint.
8. Output `RenderModel` JSON (dehydrated for the worker): `{id, threadId, bodyTagAttributes, dom, unquotedDom, quotedDom, visibleText, hasQuotedContent, unquotedIsMarketing, quotedIsMarketing, snippet (200 chars), readStatusUrls, links, actions, calendarData, hasCalendarCreateTriggerPhrase, detectedDates[{date,isQuoted,raw}], unsubscribeLink, version, width, height}`.
9. **Display** (`SandboxedRender`): not an iframe — a **Shadow DOM** (`attachShadow({mode:"open"})`) with `email.scss`/`email_vanilla.scss` injected as `<style>`; theme classes `ShadowHTML.Theme-light.Theme-snow` / `.Theme-dark.Theme-carbon` + `Platform-mac|windows`. Post-processing on mount/update: strip stale `style#superhuman[data-version]`, `_shrinkBodyBackground` (body `background-color` → `-webkit-linear-gradient(c 0, c)` no-repeat so it doesn't bleed beyond content), `_hideBrokenImages` (visibility hidden on `error`), attach image/link/date listeners, `_scaleDownIfNeeded`, replace `img[data-sh-video]` from `storage.googleapis.com/email-assets.superhuman.com/` with `<video width=640 controls poster=…>`, poll `img.complete` every 10 ms until all loaded then `onChangeHeight` and `preventScaling`.
10. **Scaling**: `SANDBOX_MAX_WIDTH` 640, `SANDBOX_MAX_SCALE_FACTOR` 1.25, `SANDBOX_BORDER_AFFORDANCE` 2. If `scrollWidth > clientWidth && scrollWidth <= clientWidth*1.25 + 2` → `style.zoom = clientWidth/scrollWidth`, else zoom 1. With flag `WIDE_EMAILS`, `hasWideEmailContent` = rendered width > 800 and scrollWidth > 802 → wide layout (3.17) with horizontal scroll inside the card.
11. **Selection/copy** inside shadow: `copy` handler rewrites clipboard HTML removing Superhuman wrapper classes/`sh-*` attributes/ellipsis, strips background colours, and rebuilds `<ul>/<ol>` around orphaned `<li>` (keeps `start`). Mouse-down focuses the wrapper (`preventScroll`), `sandboxFocused` state de-emphasises focus corners; blur returns `FocusMessage`.

### 4.7 Quoted content UI
* `div.Superhuman-quoting-ellipsis > span` ("…" chip, 24×24, opacity .4) rendered after the unquoted content whenever `quotedContent` exists. Click → `toggleQuotedContent({showHints:true, trigger:"click"})` → parent `showQuoted` state → `div#quoted-content` mounted; chip gets `.isOpen` (grey pill). Hints: "Next time, hit [O] to instantly expand a message!" / collapse. Metrics `ui.quoted_content_expanded`.
* No "Show trimmed content" text in this build — the only affordance is the ellipsis chip.
* `#quoted-content` content is styled by `.styleQuotedContent` (unless quoted part is marketing). Collapsing the message with quoted content showing resets it (4.2 cycle).
* Calendar invites from gcal / Microsoft (non-reply) hide the original HTML entirely: `_renderMessageHidden` renders only the quoted part behind the ellipsis.

### 4.8 Remote images & tracker blocking
* Setting `userSettings.remoteContentBlocking` (`SETTINGS: "remoteContentBlocking"`, `TYPES: { ALL: "all", NONE: "none", REDUCE_TRACKING: "reduce-tracking" }` — page.js 127600–127606; `NONE` is the default). Privacy settings radio (381027).
* `shouldBlockRemoteImages = setting === ALL && !remoteImageMessageWhitelist[messageId|draftId]`. Implementation: every `https://media.superhuman.com` (image proxy prefix) occurrence in unquoted/quoted HTML and body `backgroundImage` is replaced with `cR.RX1` = `"https://media-blocked.superhuman.com"` (page.js 127746; background.js 34198) before injecting — a non-serving host, so the `<img>` simply fails to load (and `_hideBrokenImages` hides it); it is **not** a data URL. `URLService.mediaProxyEncode` swaps it back to the real proxy prefix on the way out (background.js 56121), and `img.src.includes(RX1)` is how compose/renderer code detects a blocked image. Whitelisting a message (`remoteImageMessageWhitelist`) re-renders with images.
* `shouldBlockPixels = setting !== NONE && readStatusUrls.length > 0` → `PixelBlocking` shield icon after the From row in the expanded header, tooltip "Email tracking blocked" (placement right).
* When setting is `NONE`: on expand / becoming visible, `_hitReadStatusPixels` fires each read-status URL via `new Image()`; for `r.superhuman.com` pixels it appends `viewerEmail=<account>`. Metric `log.read_status_pixel_fire`.
* All remote `img` URLs are already rewritten to the proxy by `MailJanitor._fixSourceUrls` (page.js 231144; identical copy in background.js 64893), which `clean()` runs for non-drafts after `_sanitizeCss` and `_makeAllLinksOpenInNewTab` and before `_fixSizesAttribute` (231050). For each of `src`, `background`, `poster` (and `srcset` via `_encodeSrcset`): `cid:` → `src-cid` (or an emoji text node via `emojiFromCid`); `https://a.gfx.ms/emoji_{hex}.png` and `https://emojis.superhuman.com/{codepoints}` → replaced by the emoji character; Superhuman's own read pixel `…/~backend/read/{email}/*.gif` → removed when `{email}` is the current account, otherwise proxied; any other `http(s):` URL → `URLService.mediaProxyEncode(url)` (`https://media.superhuman.com/images/_/{encoded}`; `mediaProxyDecode` / `mediaProxyTargetHostname` reverse it, background.js 56110–56121).

### 4.9 Link handling & LinkPreview
* Every `a[href]` in the body: `rewriteDigestAnchor` (digest-link fixup), click → metric `ui.link_open {type: tab|click, domain}` then blur; `href="#id"` → scroll container to the target's `offsetTop` instead of navigating. Navigation itself is `target=_blank`: Electron registers `webContents.setWindowOpenHandler(this._onNewWindow)` (electron_main.js 7709; handler at 8860) — URLs starting with an `OAUTH_URLS_PREFIXES` entry are allowed to open as real windows; everything else goes to `handleLink(null, url, {background: disposition === "background-tab"})` and the handler returns `{action: handled ? "deny" : "allow"}`. `handleLink` ends in `openExternalURL`, which only calls `shell.openExternal` when `isTrustedURL(url)` (protocol ∈ `TRUSTED_PROTOCOLS = ['ftp:','http:','https:','mailto:','superhuman:','tel:']`, 5433); untrusted URLs are reported to Bugsnag instead. Off-origin `will-navigate` and main-frame `will-redirect` are also diverted to `handleLink` (8899+). `mailto:` → `ComposeAction(url, {popItOut})`.
* Allowed protocols for links generally: `http:, https:, mailto:, tel:, superhuman:` (127921); `Open.canShow` requires `^https?://`, text, and not in the ignore lists `cR.Hrq`/`cR.R_V`.
* Hover-intent (sensitivity 7, interval 250) on a link with text (non-marketing) → hint "Hit [⌘][O] to open links instantly!" (duration 2000 ms). `mod+o` opens the "Open" command listing links/attachments of the focused message (title "Open Link", aliases "Open Attachment", "Open File").
* **LinkPreview** (Electron only): `mouseenter` → `viewState.showLinkPreview(href)` (trailing debounce 100 ms; ignored for `https://media.superhuman.com…` and `blob:`), `mouseleave` → `showLinkPreview("")`. Component shows elided URL (`http://` stripped, trailing `/` removed; width budget `0.33*innerWidth*(56/420)` chars) at bottom-left; after 1500 ms it expands (`.expanded`, width animates 150 ms) to the full URL; clearing sets `.hidden` (1.5 s fade). **HIDE_LINK_PREVIEW**: the preload exposes `NativeApi.onHideLinkPreview(cb)` = `ipcRenderer.on("HIDE_LINK_PREVIEW", cb)` and returns an unsubscribe function (electron_foreground_preload.js 8147). The main process sends `HIDE_LINK_PREVIEW` to the active tab's webContents from `_hideLinkPreview()` (electron_main.js 7768), which is called whenever the native find-in-page bar is shown or stepped (`findInPage`, `showFindInPage`, `_findNextInPage`, `_findPreviousInPage`) so the preview cannot sit under the find bar; the app also clears the preview on thread change.
* Dates: `span.sh-date` hover-intent (interval 100) → tooltip "Create Event" (portal `LayerTarget-iframetooltip`, positioned below the span relative to `.ThreadPane-table`) and `ShowSeeYourDay` in the right pane; click → `CreateInstantEventAction({source:"date_in_message_list_click"})`. Hint "Next time, hit [tab] to instantly see the calendar!".

### 4.10 Inline images, attachments, preview
* Inline (`cid:`) images: sanitizer rewrites `src` → `src-cid`; `InlineImageResolver` swaps in blob URLs; `.MessagePane-expanded.waitingOnInlineImages` hides the card until they load (timeout cleared on unmount). `img[src-cid]` are clickable (cursor pointer) → `onImageClick(indexOfPreviewableAttachment)` unless inside `<a>`.
* `nonInlineAttachments` (minus `.ics` when a CalendarInvite is rendered) → `AttachmentList` (4 per row). Card click: previewable (image / PDF / `.eml`) → `PreviewAttachmentsAction(previewables, {startIndex})`; otherwise `DownloadAttachmentAction`. Meta/ctrl-click falls through to the `href` (direct link). Download icon → download only. Drag → `DownloadUrl` dataTransfer. Hover with no focused message → hint "Hit [⌘][O] to open attachments instantly!".
* Thumbnails only for images with `imageDimensions` < 10000 px each side; data via `LoadAttachmentData` → tree `attachmentData[threadId][attachmentId] {blobUrl, imageDimensions}`; progress in `attachmentDownloads[id] {state: started|progressing|…, progress}` and `messagePane.attachmentProgress[uuid]` (uploads).
* "Download all" (`AttachmentList` with `zipFilename`, >1 attachment) zips via `ZipifyAttachments` worker (10-min timeout); offline → offline alert.
* `AttachmentCard` tooltips while uploading: "Uploading…", "Processing…", "Will upload when online".
* File-type chip text = extension (uppercase via CSS); classes from `AttachmentParent.isSpreadsheet()` (`csv dbf ods prn xla xlam xls xlsb xlsm xlsx xlt xltx xlw GSheet`), `isPresentation()` (`otp odp pot potm potx ppa ppam pps ppsm ppsx ppt pptx pptm key keynote GSlide`), `isDocument()` (`doc docm docx dot dotx ott odt rtf wpt wps GDoc`), `isPdf()`, `isCalendarInvite()` (`ics`), `isDesignDoc()` (`psd ai eps indd sketch`).
* **AttachmentPreview**: focus region ATTACHMENT_PREVIEW; counter "N of M" shown then `.hidden`; images render `<img>` with `onLoad` dimension fill; PDFs `<embed type=application/pdf>` using `getRemoteDownloadUrl` when online; `.eml` parsed and rendered via Shadowbox with the same email.scss; fallback text "Loading…" or offline "This image is not available offline.\nPlease check your connection and try again." (PDF variant). Clicking backdrop/header/footer closes; clicking the inset image advances.

### 4.11 Read statuses (`ReadStatus` 316560, `ReadStatusDetail` 316458, footer 321690)
| Condition | Icon | Tooltip |
|---|---|---|
| message from me to only me (no cc/bcc) | double | "You're reading this right now" |
| `getReads().length > 0` | double (offset "0 17px") | `ReadStatusDetail` popover: header "Opened N time(s)" (`N-1+` if any reader >10 reads), table rows [device icon desktop/mobile, name (contact display name, email, or device name / "Unknown"), `exact-compact` time, today → " (relative-compact)"], footer "Read statuses shared by {name}" (non-Microsoft, shared), optional invite prompt "Want to see read statuses on messages from your team?" / "…from more of your team?" + "Add to Team" + dismiss |
| tracked by Superhuman and replied / has draft replies | double | "Opened at least once" |
| tracked by Superhuman, no opens | single | "Email has not yet been opened" |
| shared reads only from me and >1 recipient | single | "Email has only been opened by you" |
| otherwise / `userSettings.disableReadStatus` | empty `div.ReadStatus` | — |
Footer (last message only, reads>0, `isLast`): "Opened by {A & B}" (2 → " and ", else " & ") + live relative time (`LiveRelativeDate`, ticks 1s/60s/1h) or "Opened N times" when 3 indicators and >1 reader. Hover rows → `ShowContactAction`. Metric `ui.read_status_hover`.

### 4.12 ThreadSummary (TL;DR) (324527–324830, header 325128–325230)
* Shown in the header status slot when `account.canUseAITLDR()` and a summary exists (`thread.getSummary()` or `summarizedThreads[id]`); for `CATEGORY_FORUMS` threads only when manually triggered / first seen.
* Tree: `summarizedThreads[threadId] {isLoading, isSummaryExpanded, feedbackSent, manuallyTriggered, lastMessageId}`.
* Loading → "Summarizing…". Collapsed → one-line summary as the button label + down chevron on hover. Expanded → label "Summary", up chevron, clipboard button (copies summary; tooltip "Copy"), multiline HTML (sanitized; `li` date-decorated, `.sh-date` click/hover → `ShowSeeYourDay`), thumbs feedback → `TLDR_FEEDBACK` dialog. Button tooltip "Expand Summary [I]" / "Collapse Summary [I]" (placement: below when expanded, right when collapsed, offset "0 -12"). First-time education tooltip (`hasShownExpandSummaryTooltip`): title "TL;DR" — "Hit [I] in any conversation for a detailed summary." positioned at button right+12px, top-4px.
* `i`: if summary exists → toggle `isSummaryExpanded` (marks seen); else `SummarizeThreadAction(threadId, true)` after `ConfirmAIEnabled("ai/tldrEnabled")`. Header fallback button "Hit [I] to summarize" (tooltip "Summarize Conversation [I]"). Errors: "Unable to summarize conversation." / "Conversation is too short to summarize." Hint after click: "Next time, just hit [I] to summarize!". Command palette: "TL;DR" / "Expand / collapse Summary" (alias "Toggle Summary").
* `.ThreadPane-messages-content.isSummaryExpanded` gets min-height 100vh so the summary can overlay without jumping.

### 4.13 Thread header status line (325090–325135)
Priority (`_secondaryAction`): (1) pending bulk action display text in critical colour (non-clickable); (2) last schema.org action from any message → button with action text, tooltip "{text} [⌘][O]", click opens URL; (3) `Unsubscribe` when `presenter.cachedUnsubscribe()` → tooltip "Unsubscribe [⌘][U]"; (4) summary / summarize prompt (4.12). Metric `ui.threadpane_header_status_activate`.

### 4.14 Unsubscribe flow (`LaunchUnsubscribe`, `UnsubscribeAction` 324904–325000; `BlockAction` 324840)
1. `mod+u` / header button → `LaunchUnsubscribe`: single thread only; loads metadata; `cachedUnsubscribe()` = `{url, sender, listName, listId, listUnsubscribePost, addressee, bulkActionQuery}` derived from `List-Unsubscribe` header or detected unsubscribe link.
2. No link, or `mailto:` without valid recipient → `BlockAction` confirm: "There isn't an unsubscribe link here.\n\nWould you like to block instead? This will trash|delete all messages, including any future messages, from {sender}." (Microsoft says "delete").
3. Valid external sender → opens the command palette "Unsubscribe" command with bulk options (page.js 352895–352990): `UnsubscribeBulkMarkDoneAction` → confirm `{title:"Unsubscribe & Mark Done", text:"Would you like to unsubscribe and Mark Done all existing messages from {sender|listName}?", ok:"Confirm", cancel:"Cancel"}`; `UnsubscribeBulkTrashAction` → `{title:"Unsubscribe & Trash", text:"Would you like to unsubscribe and Trash all existing messages from {sender|listName}?", …}` (both offer "Undo"; demo accounts only toggle trash). Otherwise `UnsubscribeAction` → `ConfirmAction {title:"Unsubscribe", text:"Would you like to unsubscribe from {sender|listName}?", ok:"Confirm", cancel:"Cancel"}`.
4. Execution: `mailto:` → silently send a draft `{from: addressee, subject:"Unsubscribe", body:"This is an unsubscribe request sent from Superhuman Mail on behalf of {email}"}` (`SendEmailAction {silent, skipSignature}`); `listUnsubscribePost` → modifier persisted as `POST /~backend/v3/unsubscribe {url}`; otherwise open URL in browser. Notification "Unsubscribed." / "Unsubscribe will happen when online."; with autoAdvance → `HighlightNextThread`. Metrics `ui.unsubscribe` / `ui.unsubscribe_cancel {endpoint, method: mailto|list-unsubscribe-post|new-tab}`.

### 4.15 CalendarInvite card (315880–316210)
* Rendered when `invite` exists and subject doesn't start with "Fwd". Attachments list drops the `.ics`. ICS note rendered above (`MessagePane-calendarNote`, linkified, entities unescaped).
* Imagery: keyword match on summary/description (`tea|ocha|matcha` → tea, `1 on 1 / 1:1 / one-on-one` → 1on1, `<>`/`<->` → 1on1 (2 attendees) or meeting, etc.). Status banner: cancellation → "Event has been canceled"; modification (subject "Updated Invitation:", rescheduled, `updatedFields`) → "Event has been changed" + ` - {fields}`; response notifications → "{Name} has accepted|declined|tentatively accepted" / "{Name} has proposed a new time" / own response capitalised ("Accepted").
* Buttons: `canRsvp()` → "RSVP" Yes / Maybe / No (`isSelected` from `message.getInviteResponse` or attendee status; Microsoft hides Yes/Maybe once declined); `canAddToCalendar()` → "Add To Calendar". Click/enter → `RespondToCalendarInviteAction(invite, status, {page:"messagePane", actionType:"ui"})` or, with setting `rsvpAndDone`, `RsvpAndMarkDoneAction` (marks actionable threads done). Hints: "Next time, hit [tab] to RSVP instantly!" / "…to add to your calendar instantly!". Success notifications (`RespondToCalendarInviteAction`, 287882): "Responded Yes." / "Responded Maybe." / "Responded No." ("Responded No and Moved to Trash." when the thread was trashed) / "Event added to calendar." (NeedsAction) / offline → "RSVP will be sent when online."; `RsvpAndMarkDoneAction` (315797): "Responded {Yes|Maybe|No} and Marked Done." / "Event added to calendar and Marked Done." / offline "Event will be added when online.". Failure paths: notification "RSVP not saved because event has changed." (247192); `ShowErrorAction("Sorry! Failed to save your RSVP. Try again.")` on `staleSequence` (271320); "Sorry! Failed to save your RSVP." for RSVPs from Superhuman Calendar (283446); modifier errors "Event has been deleted" / "Failed to RSVP due to unknown sender" (144097–144171) surface via the invite's error state. Needs-auth → alert title "RSVP": "Please choose a provider to sign in as {calendarAccount}" + ProviderSelector, actions "Sign in"/"Cancel"; offline → "Please go online to respond to this invitation." (title "You're Offline", "OK"); wrong user → "Please ensure you sign in with {email}" (title "Wrong email"); generic → "Something went wrong. Please try again in a minute." (title "Sorry!").
* Rows: When (`readableProposedNewTime() ?? readableTime()`, hover → show calendar), Where (Teams location suppressed if a Teams link exists; URL → link; otherwise Google Maps search link), video link (label Teams/Zoom/Meet/Video; Teams URLs shortened to `https://teams.microsoft.com/l/meetup-join/…`), Who (≤15 + " and N more"), About (`cleanDescription()`, "show more"), Files.

### 4.16 Reply / Reply All / Forward from the header
Icons call `_onAction(REPLY|REPLY_ALL|FORWARD)`; tooltips (placement bottom, two `key_code` rows each; page.js 317040–317090): Reply → "Reply" [R] + "Reply, Pop Out Draft" [shift][R]; Reply All → "Reply All" [enter] + "Reply All, Pop Out Draft" [shift][enter] (the `a` / `shift+a` shortcuts also work but are not shown in the tooltip); Forward → "Forward" [F] + "Forward, Pop Out Draft" [shift][F]. Reply-all icon only when the message has multiple other people. With flag `REPLY_BUTTONS` the icons get text labels (`hasLabel`) and the header becomes a container query. Hints after clicking: "Next time, hit [R] to reply instantly!", "…hit [enter] to reply all instantly!", "…hit [F] to forward instantly!".

### 4.17 New messages while reading
`threadPane.hasNewMessages` → tethered pill `ShowNewMessages` ("Show New Messages", tooltip "Show New Messages [shift][N]") pinned to the bottom of the scroll parent, anchored 12px below the last item. `shift+n`, `enter` (in that region) or click → `ShowNewMessagesAction`; mouse move / scroll (`onShowAllMessages`) also reveals. New comments from others scroll into view via `FocusMessage(id, {scrollToBottom:true, animate:true})` and mark the thread read.

### 4.18 Print
Command "Print" (`mod+p`, thread pane view only) → closes palette then `window.NativeApi.onPrint()` (Electron) or `window.print()`; Electron also offers "Print to PDF" (`NativeApi.onPrintToPDF`). `@media print` hides: ThreadActions, header status, ThreadSummary, gradient, reply/reply-all/forward icons, ReadStatus, footer indicators, RSVP buttons, "show more", download-all; snippets clipped.

### 4.19 Nudges (sidebar; 426475–426990)
Nudge registry (`SidebarNudges`, ids `Jf.*`): TEAM_INVITE_WIDGET, SECURITY ("New Security Features available!"), DOWNLOAD_MOBILE ("📱" + copy), SEATS_FILL_DAY_7/14/30 ("You have unassigned seats on your Superhuman Mail team." / "Superhuman Mail is better with your team. Finish assigning seats." / "Finish inviting teammates to use the seats you've purchased." + cta "Invite Teammates"), GROUP_TRAINING ("Learn from an expert"), TOUR ("Watch a 2-minute tour"), NEW_TERMS ("We've updated our Terms of Service and Privacy Policy."), IZW_INCENTIVE (header "It's Inbox Zero Day 🎉", "To get a head start, use Get Me To Zero to clean things up.", cta "Let's go"), AUTO_REMINDER_RETURNED ("Your first Auto Reminder was returned!", cta "Manage Reminder Settings"), SLACK_COPY_LINK (subject + "Paste this conversation link into Slack to loop in your team…", buttons "Copy link", "Open conversation"), team-join request ("{email} and N other(s) want(s) to join your team!", buttons "Review Requests" / approve+reject, states "Team Member added!", "Team join request denied"), reverse-free-trial ("You have Business features for N day(s)" / "Business trial ends today", button "Upgrade"). Eligibility windows are date-based (`SetNudgeSettingAction` stores `nudges/{id}/firstNudgedAt|lastNudgedAt|lastCompletedAt|dismissCount`). Only one nudge shows at a time; slide-in/out classes on `.RightPane-nudge`.

### 4.20 Other states
* **Trashed message** in a non-trash view: `trashed_message_marker` — "This message was moved to Trash. " + link "Show message." (toggles the item). Public thread variant shows `MessagePane-trashed-indicator` "This message was moved to Trash.".
* **Reminder returned marker**: "Reminder returned" / "Auto reminder returned" + date + thumbs feedback (tooltip "Share feedback on Auto Reminder"; positive → notification "Feedback sent!").
* **Sharing markers**: "Sharing started|stopped[ by {Name}]" + date; `ThreadActions` share button states (4.1 of §2).
* **Failed draft** datetime texts (`div.MessagePane-datetime.isFailedDraft`, page.js 318152–318180, keyed on `failureReason()`): `attachment_blocked` → "Send failed: attachment blocked" | `quota_exceeded` → "…: limit reached" | `mailbox_full` → "…: Outlook account is full" | `message_too_large` → "…: too large" | `invalid_auth` → "…: logged out of {Gmail|Outlook}" | `invalid_recipients` → "…: invalid recipients" | `dlp_blocked` → "…: message blocked" | `attachment_missing` → "…: delete attachments and re-upload" | `cannot_upload_large_attachment` and default → "Send failed". The failed-draft hover tooltip (`getFailureDetails`, 316720–316830) has a richer title set with desktop/mobile descriptions, a notification text and support doc links: additionally "Send failed: alias signed out", "…: attachment upload failed", "…: attachment or image unavailable", "…: mailbox not found", "…: quoted message deleted", "…: thread no longer exists" (description "Send failed because the original email was permanently deleted. Please create a new message instead."), "…: address not permitted", "…: mailbox unavailable", "…: internal limit reached", "…: attachment not supported", "…: large attachment blocked", "…: rate limited", "…: temporary problem". Scheduled: collapsed header shows "Scheduled: {exact-friendly}" (317259), expanded header uses the `expanded` format (317176); collapsed rows use `exact-friendly-omit-time` (`isScheduled isSharedDraft` 318188, `isScheduled` 322716). Offline draft: "Send: when online".
* **Read-only shared draft** with empty body → `<div class="empty-draft">Empty draft</div>`.
* **Demo thread** `thread8Message5` uses `new Date()` as its timestamp (tutorial).
* **Focus corners / highlight** show only when body classes `Focus-THREAD_MESSAGES`, `Focus-THREAD_MESSAGES_NEW_MESSAGES`, `Focus-AI_AGENT`, `Focus-SIDEBAR_AI_AGENT` are present (focus region manager).
* `ThreadPane:has(.TextFormatter-invokingAI)` disables pointer events except header, message panes and iframetooltip layer.

---

## 5. Data & API touched

| Concern | Source / endpoint |
|---|---|
| Thread + messages | local SQLite via presenters: `account.threads.getPresenter(op, threadId)` → `metadata` (messages, labels, drafts, comments, sharing), `renders[messageId]` (RenderModel), `invites[messageId]`, `threadDetectedDates`, `getActions(messageIds)`, `cachedUnsubscribe()`, `loadMetadata()`, `loadContentAsync()`, `getRenderAsync(id)` |
| Rendering | background worker `RendererStatic.renderMessageInIframe` / `updateRenderInIframe` (dehydrated JSON, `version: cR.Uy5`); metrics `log.render_message`, `measure.render_marketing_classification`, `measure.received_from_superhuman` |
| View state tree | `threadPane.{threadId, messageId, messageIds, messageItems, visibleMessagePaneItems, hasNewMessages, scrollThreadMessages, toggleAll, replacedMessages, threadVersion}`, `contentPane.threadPaneViewVisible`, `focus.region`, `summarizedThreads`, `remoteImageMessageWhitelist`, `attachmentData`, `attachmentDownloads`, `messagePane.attachmentProgress`, `previewAttachments {attachments, startIndex}`, `linkPreview`, `userSettings.{remoteContentBlocking, disableReadStatus, showSenderFullNames, hasShownExpandSummaryTooltip, hasDismissedReadStatusAddToTeam}`, `commentMarkerVisibleHeight`, `hintTooltip`, `computedTheme` |
| Images | proxy `https://media.superhuman.com/...`; blocked-image sentinel `cR.RX1` = `"https://media-blocked.superhuman.com"` (page.js 127036 → 127746; background.js 33800 → 34198), swapped 1:1 with the `https://media.superhuman.com` prefix (`replaceAll` both ways at 310274–310277; `img.src.includes(RX1)` = blocked image, 310017); inline `cid:` placeholders use the 1×1 transparent GIF `data:image/gif;base64,R0lGODlhAQABAPAAAAAAAAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==` (282451, 141525); read pixels `https://r.superhuman.com` (+`viewerEmail`) |
| Unsubscribe | `POST /~backend/v3/unsubscribe {url}` (idToken auth) for List-Unsubscribe-Post; mailto via normal send pipeline (`/~backend/messages/send`) |
| AI summary | `generateSummariesRepliesTriages(threadId, manuallyTriggered, forceProcess)` → `POST /~backend/v3/ai.tldrSync` with JSON body `{threadId, manuallyTriggered, forceProcess}` and `metricFields {thread_id}` (page.js 150993–151008; the `endpoint: "ai.summarize"` there is only the metrics label; drafts are never summarised); `POST /~backend/v3/ai.enableTLDR` (`enableAndBackfillTLDR`); `/~backend/v3/ai.reprocessTLDR`; feedback dialog `TLDR_FEEDBACK` |
| Thread actions | label modifiers (`/~backend/v3/messages.modifyLabels`, reminders `/~backend/reminders/create|cancel`), sharing `/~backend/v3/containers.share|unshare`, metrics `/~backend/v3/metrics.write` |
| Calendar RSVP | `RespondToCalendarInviteAction` → calendar modifier `rsvpToEvent({event, myRsvp, modifySingleRecurringInstance})` (page.js 144045): optimistic `_modifyEvent` then persist — Microsoft: `di.get("msgraph").respondToEvent({inviteResponse, eventId, calendarAccount, sendResponse: responseRequested !== false})` over `POST /~backend/v3/microsoftCalendar.proxy` (150146); Google: `di.get("gcal").patchEvent({calendarId, calendarAccountEmail}, eventId, {attendeesOmitted: true, attendees: [{email, responseStatus}]})` over `/~backend/gcal` (150112; single instances first resolved via `getRecurrenceInstanceFromCalendar`). Doomed-modifier errors: "Calendar event is in a non-calendar folder", "One occurrence overlaps another occurrence", "RSVP rejected by Microsoft: {message}", "No instance ID found for this event.", "Event has been deleted", "Failed to RSVP due to unknown sender". Auth `/~backend/v3/calendars.authenticate` |
| Attachments | provider download (`getRemoteDownloadUrl`), uploads `/~backend/v3/attachments.upload`; `LoadAttachmentData`, `DownloadAttachmentAction`, `DownloadAllAction` (zip worker), `PreviewAttachmentsAction` |
| Electron bridge | `window.Superhuman.isElectronNative`, `window.NativeApi.onPrint()`, `onPrintToPDF()`, `onHideLinkPreview(cb)`, `nativeTabBarHeight`, `isElectronNativeWithoutBackdrop` |
| Constants (page.js 61236–61262, 127627) | `UNIT` (4px grid), `THREAD_PANE_MESSAGES_PADDING_TOP` 28, `THREAD_PANE_MESSAGES_MARGIN_TOP` -20, `THREAD_PANE_HAS_COMMENT_INPUT_PADDING_BOTTOM` 28, `MESSAGE_PANE_PADDING_TOP` 12, `MESSAGE_PANE_LINE_HEIGHT` 16, `MESSAGE_PANE_PADDING_BOTTOM` 4, `MESSAGE_PANE_MARGIN_TOP` **-12**, `MESSAGE_PANE_MARGIN_BOTTOM` 28, `SANDBOX_MAX_WIDTH` 640, `SANDBOX_MIN_WIDTH` 500, `SANDBOX_MAX_SCALE_FACTOR` 1.25, `SANDBOX_BORDER_AFFORDANCE` 2, `THREAD_LIST_ITEM_HEIGHT` 36, `COMMENT_INPUT_COLLAPSED_HEIGHT` 41, `TOOLTIP_HOVER` 150 ms, `SCROLLBAR_MOUSEMOVE` 1000 ms |

Date formats (`DateFormat`, 137563+): `default` = today → `{h}:{mm} {TT}`; this year → short date (`_formatDate`); else `M/D/YYYY` (en-US) or `D/M/YYYY`. `tooltip` = `{Dow}, {Mon} {d} {yyyy} at {h}:{mm} {TT} TZ`. `expanded` = `{Weekday}, {Month} {d} {yyyy} at {h}:{mm} {TT} TZ`. `exact-friendly` = today `{h}:{mm} {TT}`, <1 week `{Weekday}…`, this year `{Month} {ord}, {h}:{mm} {TT}`, else with year. `exact-friendly-omit-time`, `exact-friendly-compact` (`{dow}, {Mon} {dd}, {h}:{mm} {TT}`), `exact-compact`, `relative`, `relative-compact` (minute→"min", hours→"hrs", seconds→"just now"). Sentinels: "Someday", "Never".

---

## 6. Strings (exact UI copy)

**Header / actions**: "Share" · "Shared with:" / "Previously shared with:" · "Not shared with anyone yet." + "Click to add teammates." (share-button tooltip, 241455) · "Shared conversation" (sharing pseudo-label) · "Junk" (SPAM label on Microsoft) · "Sharing stopped" · "{name} stopped sharing on\n{date}" · "Mark Done" · "Mark not Done" · "Mark Read" · "Mark Unread" · "Remind Me" · "Auto Reminder" · "Returning: {when}[ if no reply]" · "Returned: {relative}" · "Removed as {name} replied" · "Superhuman Command" · "Previous thread" · "Next thread" · "Unsubscribe" · "Hit [I] to summarize" · "Summarize Conversation" · "Conversation has external participants." · "external" · "New Message" · "New Private Snippet" / "Edit Private Snippet" / "New Team Snippet" / "Edit Team Snippet" / "Team Snippet" · "Join this team" (public) · "-" (no subject).

**Summary**: "Summarizing…" · "Summary" · "Expand Summary" / "Collapse Summary" (tooltip `${Expand|Collapse} Summary` + [I]) · "Expand summary" / "Collapse summary" (chevron icon aria-labels, 324756–324761) · "Copy" · "Copy summary" · "Summary copied to clipboard." (324612) · "Show Summary" / "Summarize Conversation" / "Expand / collapse Summary" / "Toggle Summary" (palette) · "TL;DR" · "Hit [I] in any conversation for a detailed summary." · "Share feedback with Superhuman" · "Unable to summarize conversation." · "Conversation is too short to summarize." · "Next time, just hit [I] to summarize!".

**Message header**: "From" · "To" · "Cc" · "Bcc" · "Note to self" · "Me to Bcc: Me" · " to " · "+N" · "Shared Draft" · "Shared" · "Not shared" · "Expand message header" · "Collapse message header" · "Expand Message Header" / "Collapse Message Header" · "Reply" · "Reply, Pop Out Draft" · "Reply all" · "Forward" · "Email tracking blocked" · "Scheduled: {date}" · "Send: when online" · "Send failed…" variants (4.20) · "Unknown" · "Attachment" / "Calendar" (icon labels).

**Read status**: "You're reading this right now" · "Opened at least once" · "Email has not yet been opened" · "Email has only been opened by you" · "Email opened" / "Email not yet opened" (aria) · "Opened N time(s)" · "Opened on desktop" / "Opened on mobile" · "Read statuses shared by {name}" · "Want to see read statuses on messages from your team?" / "…from more of your team?" · "Add to Team" · "Opened by {names}" · "Opened N times".

**Body**: "…" (ellipsis chip) · "Create Event" · "Empty draft" · `"{text}" copied to clipboard.` · "Hit [⌘][O] to open links instantly!" · "Hit [⌘][O] to open attachments instantly!" · "Next time, hit [O] to instantly expand a message!" / "…collapse a message!" · "Hit [shift][O] to instantly expand all messages!" / "…collapse all messages!" · "Next time, hit [shift][H] to instantly expand a message header!" / "…collapse…" · "Message copied to clipboard." "Hit [⌘][V] to use as new draft." "Hit [⌘][C] again to copy conversation." · "Want to copy this message? Deselect the text and just hit [⌘][C]!" · "Recipients copied to clipboard." · "To copy the subject faster, hit [⌘][K] → Copy Subject!" · "Subject copied to clipboard." · "Next time, hit [tab] to instantly see the calendar!".

**Attachments**: "Download" · "Download all" · "Uploading…" · "Processing…" · "Will upload when online" · "Preparing to download…" · "An error occurred. Please try again later." · "Loading…" · "This image is not available offline.\nPlease check your connection and try again." · "This PDF is not available offline.\nPlease check your connection and try again." · "{n} of {total}" · "Open Link" / "Open Attachment" / "Open File".

**Calendar invite**: "RSVP" · "Yes" · "Maybe" · "No" · "Add To Calendar" · "When" · "Where" · "Who" · "About" · "Files" · "Teams" / "Zoom" / "Meet" / "Video" · " and N more" · "Event has been canceled" · "Event has been changed" · "{Name} has accepted|declined|tentatively accepted" · "{Name} has proposed a new time" · "Please choose a provider to sign in as {email}" · "Sign in" · "Cancel" · "Please go online to respond to this invitation." · "You're Offline" · "OK" · "Please ensure you sign in with {email}" · "Wrong email" · "Something went wrong. Please try again in a minute." · "Sorry!" · "Offline" · "Next time, hit [tab] to RSVP instantly!" · "Next time, hit [tab] to add to your calendar instantly!" · "Responded Yes." / "Responded Maybe." / "Responded No." / "Responded No and Moved to Trash." · "Event added to calendar." · "RSVP will be sent when online." · "Responded {Yes|Maybe|No} and Marked Done." · "Event added to calendar and Marked Done." · "Event will be added when online." · "RSVP not saved because event has changed." · "Sorry! Failed to save your RSVP. Try again." · "Sorry! Failed to save your RSVP.".

**Markers / misc**: "Join this team" (public thread header link) · "This message was moved to Trash. " + "Show message." · "This message was moved to Trash." · "Sharing started" / "Sharing stopped" / " by " · "Reminder returned" · "Auto reminder returned" · "Feedback sent!" · "Show New Messages" · "Tip: Hit [b] to create a calendar event!" · "Would you like to update your payment details?  Hit [⌘][K] → Update Payment." · "Next time, hit [K] to instantly open the previous conversation." · "Next time, hit [J] to instantly open the next conversation." · "Next time, hit [R] to reply instantly!" · "Next time, hit [enter] to reply all instantly!" · "Next time, hit [F] to forward instantly!".

**Unsubscribe / block**: "Unsubscribe" · "Unsubscribe & Mark Done" · "Unsubscribe & Trash" · "Would you like to unsubscribe from {sender}?" · "Would you like to unsubscribe and Mark Done|Trash all existing messages from {sender}?" · "Undo" · "Confirm" · "Cancel" · "Unsubscribed." · "Unsubscribe will happen when online." · "There isn't an unsubscribe link here." · "Would you like to block instead? This will trash|delete all messages, including any future messages, from {sender}." · "Trash|Delete all messages, including any future messages, from {sender}?" · draft body "This is an unsubscribe request sent from Superhuman Mail on behalf of {email}".

**Print**: "Print" · "Print to PDF" (native).

---

## 7. Implementation notes for the clone (React + TS + Electron)

1. **Layout**: `ThreadPane` is a flex column; header is a non-scrolling flex child, messages are a `SimpleBar`-style custom scroller (`overflow:auto; transform: translateZ(0)`). Keep the 640px + 8rem content column; cards use `margin-top:-12px` to overlap the 28px/16px rhythm of the 4px `UNIT` grid. Header `isScrolled` is toggled imperatively from the scroll handler (classList) to avoid re-rendering the header on every frame.
2. **Body isolation**: use a Shadow DOM host per message, not an iframe (iframes are only used off-screen for measurement). Inject the email stylesheet as `<style>` inside the shadow root; apply theme/platform classes on the `.ShadowHTML` wrapper so dark mode can be scoped (`.Theme-dark:not(.isMarketing)` overrides; marketing mail stays white). Give the wrapper `tabIndex=-1` and manage focus manually (`preventScroll`).
3. **Sanitization**: DOMPurify with `WHOLE_DOCUMENT + RETURN_DOM`, `ALLOW_UNKNOWN_PROTOCOLS`, `ADD_ATTR ['src-cid']`; implement the hooks listed in 4.6 (AMP style removal, `<base>` resolution, ld+json actions). Strip `<title>`. Never allow scripts/forms; keep `<style>` but scope it by the shadow root.
4. **Quote splitting** needs the previous message's render to diff against; fall back to signature detection. Store `unquotedHtml`/`quotedHtml` separately and mount quoted HTML lazily on toggle.
5. **Measurement iframe**: `sandbox="allow-same-origin"`, CSP `default-src 'none'; style-src 'unsafe-inline'`, 800px wide, off-screen; move nodes in, read `body.scrollWidth/Height`, move back. Run in a worker/background window when possible (Superhuman runs it in the sync worker and ships dehydrated JSON).
6. **Tracker handling**: keep the substring list + ≤4×4 heuristic; replace pixel `src` at render time and store URLs; fire them yourself only when the user's setting is "none". Block remote images by rewriting the proxy prefix `https://media.superhuman.com` to a non-serving sentinel host (Superhuman uses `https://media-blocked.superhuman.com`, so the image errors out and is hidden) and swap it back when copying/forwarding; keep a per-message whitelist.
7. **Scaling**: apply CSS `zoom` on the wrapper when content is between 1× and 1.25× the column; above that, if wide-mode is enabled, switch the whole pane into the wide layout (3.17) and let the card scroll horizontally.
8. **Shortcuts**: implement a region-scoped registry (focus regions listed in 4.5). Single-key bindings must be inert while an editor/input has focus; `_shouldDispatchEvent` shows the exceptions (inputs swallow keys; `Enter`/`Esc` on buttons/links are native; `mod+c` on links copies). Use `shortcutRepeater` semantics (start/repeat/stop with ~`cR.d2p` debounce) for arrow/n/p navigation.
9. **Hover-revealed icons** rely on `transition … step-start/step-end` so widths snap while opacity fades — replicate exactly to avoid layout jitter. Icon colours are driven by `--origin-color-icon-base-default` overridden on hover to `--origin-color-icon-base-hover`; SVGs use `[fill*=red]`/`[stroke*=red]` sentinel attributes replaced by CSS.
10. **Attachments**: keep a 3:2 card (`padding-top:66.67%`) with 4-up grid; preview images via blob URLs; PDFs via `<embed>`; the lightbox is a modal with 150 ms fades and transform-based carousel.
11. **LinkPreview**: Electron-only; subscribe to `mouseenter/mouseleave` on body links inside the shadow root; debounce 100 ms; expose `NativeApi.onHideLinkPreview` from the preload so the main process can clear it when the native find-in-page bar opens (Superhuman sends `HIDE_LINK_PREVIEW` from `findInPage`/`showFindInPage`/find-next/find-previous).
12. **Print**: route `mod+p` through the command palette; call a preload `onPrint()` that triggers `webContents.print()`; add the `@media print` rules in 3.x.
13. **Accessibility**: buttons are real `<button>`s with `aria-label`s listed above; `MessagePane-headerLabel` uses `attr(data-label)` so copy/paste of headers works (hidden user-selectable spacer divs keep selection contiguous).
14. **Dark theme**: nearly every colour is a `--origin-*` token; the legacy hex values given are the pre-token fallbacks and can be used as initial token values if the design-token spec lacks one.

---

## 8. Open questions

Resolved in review (see "Review log" below for sources):

1. ~~Exact string value of `remoteContentBlocking` `ALL`~~ — **resolved**: `"all"` (page.js 127603).
2. ~~Reply-All / Forward tooltip copy~~ — **resolved**: "Reply All" [enter] / "Reply All, Pop Out Draft" [shift][enter]; "Forward" [F] / "Forward, Pop Out Draft" [shift][F] (317060–317090).
3. ~~`email_vanilla.scss` overrides~~ — **resolved**: extracted verbatim in 3.7 (module 4176, page.js 67661).
4. ~~Shadow-root link clicks vs Electron~~ — **resolved**: `setWindowOpenHandler(_onNewWindow)` → `handleLink` → `openExternalURL` guarded by `TRUSTED_PROTOCOLS` (4.9).
5. ~~`.MessagePane-unknownSender`~~ — **resolved**: no `className` usage anywhere in page.js; dead CSS (margin-bottom 10px only).
6. ~~`ai.summarize` endpoint path~~ — **resolved**: the HTTP call is `POST /~backend/v3/ai.tldrSync`; `ai.summarize` is only the metrics label (§5).
7. ~~Sidebar Nudge CSS~~ — **resolved**: documented in 3.16 (css 207876–208230).
8. ~~`cR.RX1` placeholder value~~ — **resolved**: `"https://media-blocked.superhuman.com"` (page.js 127746, background.js 34198); inline `cid:` placeholders use the 1×1 transparent GIF data URL (§5).
9. ~~Where remote image URLs are proxied~~ — **resolved**: `MailJanitor._fixSourceUrls` (§4.8).
10. ~~RSVP provider endpoint mapping~~ — **resolved**: msgraph `respondToEvent` via `/~backend/v3/microsoftCalendar.proxy`, gcal `patchEvent` via `/~backend/gcal` (§5).

Still open:

1. `Icons.*` SVG paths for reply/forward/done/snooze (`ArrowReply`, `ArrowsReplyAll`, `ArrowForward`, `SingleCheck`, `LinesCaretsOut`) were not copied.
2. `.ThreadLabel--disabled` is set from JS (324418) but has no CSS rule — its visual effect, if any, is unknown.
3. `AttachmentPreview-eml-recipient` / `-eml-recipientName` are rendered (340812–340818) without any CSS; confirm they inherit `-eml-headerValue` styling only.
4. The unsubscribe bulk commands' exact palette hints/aliases (beyond the titles "Unsubscribe & Mark Done" / "Unsubscribe & Trash") were not read.

---

## Review log

Reviewer pass against build `38dcdc18d91b0a52a609` (`_extracted/pretty/web_style.page.css`, `web_38dcdc18d91b0a52a609.page.js`, `electron_main.js`, `electron_foreground_preload.js`).

### Claims checked (39)
Verified correct (34): `.ThreadPane-header` padding 24px 4rem 20px / max-width `calc(640px + 8rem)` / 12px (css 116812); `.isScrolled` padding-bottom 12px, margin-bottom -1px, border `1px solid rgba(0,0,0,.085)` (D hsla .085) (116857); `.ThreadPane-subject` 21px/32px, top 3px, margin-right 12px, `.veryLong`/`.long` clamp 4 (`.long` only ≤800px); `.ThreadLabel` 10px/12px bold, lowercase, padding 3px 4px 1px, max-width 100px; `.MessagePane-collapsed` padding 12px 2rem, margin -12px/16px; `.MessagePane-expanded` padding 12px 2rem 4px, margin-bottom 28px, shadows L/D; `.ThreadSummary-scroll-bar` max-height 269px (117874); `.ThreadSummary-button` margin-left -8px, padding 2px 8px, height 24px (117722); `.Attachment` min 120 / max 154.16px, `::after` padding-top 66.67%; `.Attachment-fileType` #8a9ab0 and `.is*` colours; `.SmallAttachmentCard` 184×28, margin 4px 0 3px 8px, padding 6px; `.CalendarInvite-image` 176px + default/variant JPG URLs; `.CalendarInvite-question` min-width 92px; `.CalendarInvite-rsvpButton` height 28px; `.AttachmentPreview-header-container` 729px (document 92vw/980px); `.AttachmentPreview-close-container` margin-left 67.5px; `.ReactModal__Overlay` rgba(0,0,0,.9) !important; `.ReadStatusDetail .content` max-height 158px; `.ReadStatusDetail` padding 5px 0 3px, margin 0 -4px; `.MessageFooterHint` 12px, final line-height 24px, padding 0 2rem 28px, margin-top -16px; `.MessagePane-from` min-width 85px; `.MessagePane-headerLabel` min-width 60px + `attr(data-label)`; `.MessagePane-iframe-wrapper` margin 20px 0 8px; `.ThreadPane-messages` padding-top 28px / margin-top -20px (`.isScrolled` -12px), `translateZ(0)`; `.ThreadPane .ThreadActions` margin-top 11px; `.ThreadStatus-starred` sprite `star.efa4296bf9549c73ffd2.svg`, translateX(-1515px), `704ms steps(101)` / Microsoft `steps(18)`; `.LinkPreview.hidden` opacity transition 1500ms; `.EmailPreviewWindow` 570px / 533px / radius 16px; `.Superhuman-quoting-ellipsis` 16px high, margin 0 0 8px (email.scss 67643); `SANDBOX_MAX_WIDTH` 640 / `SANDBOX_MAX_SCALE_FACTOR` 1.25 / `SANDBOX_BORDER_AFFORDANCE` 2 / `MESSAGE_PANE_MARGIN_BOTTOM` 28 / `SCROLLBAR_MOUSEMOVE` 1000; DOMPurify 3.4.17 (68167); hover-intent sensitivity 7 / interval 250 (links) and 100 (dates); hint strings for [O] / [shift][O] / [shift][H] (206479–206489) and "Hit [⌘][O] to open links instantly!"; "Opened N time(s)" with `N-1+` (316490); `shift+p`/`mod+up`/`home` jump-to-top (326189); `ctralt+n/p/j/k` bindings; `mod+shift+o` = Change To (326238); `.MessagePane-header.hasReplyLabels .*-clickable.hasLabel` padding-x 6px; no "Show trimmed content" string anywhere in page.js; summary tooltip `${Expand|Collapse} Summary` + [I].

Wrong / imprecise (5) — fixed in place:
1. §4.16 Reply-All tooltip: keys are [enter] and [shift][enter], not [A]/[shift][A]; Forward copy confirmed. "(unconfirmed)" removed.
2. §5 Constants: `MESSAGE_PANE_MARGIN_TOP` had no value — it is -12 (61242); added the sibling layout constants.
3. §5 AI summary: `ai.summarize` is not an endpoint path; the request is `POST /~backend/v3/ai.tldrSync {threadId, manuallyTriggered, forceProcess}`.
4. §4.9/§7.11 `HIDE_LINK_PREVIEW`: sent on find-in-page open/next/previous (electron_main.js 7768–7852), not on window blur. Also §2 tree: `.ThreadLabel-clickable` is a `span` wrapping a `div.ThreadLabel`, not `button > span`; §4.6 tracker list has 83 entries, not ~90.
5. §4.8/§7.6 `cR.RX1` is not a "transparent placeholder data URL": it is the literal `"https://media-blocked.superhuman.com"` (page.js 127746, background.js 34198) that replaces the media-proxy prefix so blocked images fail to load.

### Gaps filled
* Classes from `index/css_classes.txt` that were unmentioned and are now documented: `ThreadPane-header-getsuperhuman`, `ThreadMessagesHeader-key`, `ThreadLabel-sharing`, `ThreadLabel-icon-share`, `ThreadLabel-removable`, `ThreadLabel-remove-icon`, `Snippet-ellipsis`, `Snippet-highlight`, `ReadStatusDetail-cell`, `MessagePane-ReadOnlySnippetHeader/-Name/-Byline/-Subject/-SubjectTopSpacing`, `MessageParticipantList-full/-condensed/-sender/-to/-recipients/-lead/-count`, `AttachmentPreview-eml-wrapper/-bodyContent/-date/-headerValue/-recipientEmail/-attachments` (+ `-item-image/-document/-eml`), `Nudge-container`, `Nudge-Icon`, `Nudge-header`, `Nudge-default-reminders`, `Nudge-button`, `Nudge-close`, `Nudge-slack-logo`, `Nudge-slack-copy-link[-subject|-actions]`. `.PublicThread .ThreadPane-header` / `.public-header` paddings added. (`Superhuman-quoting-start` / `-focussable` are the compose-form quoted-content toggle — css 30783/30914, JS 276471 — and belong to the compose spec; `ContactName-collapsed` only has flourish/knowledge-base rules.)
* `email_vanilla.scss` contents (3.7); full `email`-preview CSS (3.9); `ThreadLabel` colour variables `--label-background-color` / `--label-foreground-color`, "Junk" rename, removable labels (3.1).
* Strings from `index/ui_strings.txt` that were missing: "Expand summary" / "Collapse summary" (aria), "Summary copied to clipboard.", "Show Summary", "Expand / collapse all Messages", the full "Send failed: …" title set (alias signed out, attachment upload failed, attachment or image unavailable, mailbox not found, quoted message deleted, thread no longer exists, address not permitted, mailbox unavailable, internal limit reached, attachment not supported, large attachment blocked, rate limited, temporary problem) with the `failureReason()` → text mapping, RSVP success/failure notifications ("Responded Yes/Maybe/No.", "Responded No and Moved to Trash.", "Event added to calendar.", "RSVP will be sent when online.", "…and Marked Done.", "RSVP not saved because event has changed.", "Sorry! Failed to save your RSVP[. Try again].", "Event has been deleted", "Failed to RSVP due to unknown sender"), "Unsubscribe & Mark Done" / "Unsubscribe & Trash" confirm dialogs, share-tooltip copy ("Shared with:", "Previously shared with:", "Not shared with anyone yet.", "Click to add teammates."), "Shared conversation", "Join this team", Slack copy-link nudge copy.
* Key combos from `index/key_combos.txt`: `mod+shift+h` (alias of `h` for the bulk-remind hint, 357699) added; `shift+j`/`shift+k` (357689) are thread-list selection moves and stay out of scope.
* `Scheduled:` date-format variants per header/row (4.20).
* Image proxy rewriting pipeline (`MailJanitor._fixSourceUrls`, emoji-image unwrapping, own-read-pixel removal) in 4.8; RSVP persistence per provider with its doomed-modifier error strings in §5.
