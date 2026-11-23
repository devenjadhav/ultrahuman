# 09 — Snooze / Remind Me / Send Later / Scheduled

Reverse-engineered from Superhuman web build `38dcdc18d91b0a52a609` (2026-11-20). Source anchors are given as `page.js:LINE` (pretty/web_38dcdc18d91b0a52a609.page.js), `css:LINE` (pretty/web_style.page.css) and `bg.js:LINE` (background worker). Anything not seen in source is marked **(unconfirmed)**.

Design tokens (`--origin-*`) are defined in `02-design-tokens-themes.md`; this document only lists the tokens it consumes plus the legacy literal values that the old `.Theme-snow` / `.Theme-carbon` selectors use.

---

## 1. Purpose & scope

Superhuman has **one** time-based primitive, the *Reminder* (`reminderId, threadId, messageIds, triggerAt, keepOnReply`), and exposes it under three names:

| User-facing name | Internal command type | Mode constant | Where it is launched | Effect |
|---|---|---|---|---|
| **Remind Me** on a conversation ("snooze") | `ZvD.Snooze = "SNOOZE"` | `YF = "SNOOZE"` | Thread list / thread pane, key `h` | Creates reminder **and marks the thread Done** (`markDone: true`), thread leaves Inbox and appears in the **Reminders** list (`SH_SNOOZED`). |
| **Remind Me** on a sent message (follow-up reminder) | `ZvD.Reminder = "REMINDER"` (no draft) | `YP = "REMINDER"` | After-send FTUE alert, `CreateReminderAction` with `markDone:false` | Reminder without archiving. |
| **Remind Me** while composing | `ZvD.Reminder` with `draft` | `Yx = "DRAFT"` | Compose action bar, `mod+shift+h` | Attaches a draft-reminder to the outgoing message; it is sent in the `/messages/send` payload as `reminder` and the backend turns it into a real reminder once the message is sent. |
| **Send Later** | `ZvD.Schedule = "SCHEDULE"` | — | Compose action bar, `mod+shift+l` | Sets `draft.scheduledFor` (+ `abortOnReply`), message is sent by the backend at that time; thread appears in **Scheduled** list (`SH_SCHEDULED`). |

Also in scope: the natural-language time parser (`TimeSuggest`, a custom tokenizer/grammar, **not** chrono), the "if no reply / regardless" dropdown, Reminder Settings dialog, Auto Reminders, Smart Send (`smartsend.getTimeRange`), thread-list badges, the reminder-unread dot, "Reminder returned" marker, "Scheduled:" message header, the Scheduled/Reminders virtual lists, undo paths, and the follow-up FTUE alert.

Out of scope: calendar date pickers (`CalendarDatePicker` is calendar-only; the reminder/snooze UI has **no calendar grid** — it is purely type-ahead), AI "Auto Drafts when a reminder returns", team "scheduled reply indicator" details beyond the visual spec.

---

## 2. Component / DOM tree with class names

### 2.1 Remind Me palette (also used by Snooze and Send Later)

All three pickers are instances of the generic **Command** overlay (`page.js:343296` class `Command`, exported wrapped as `G2`). The Reminder/Snooze flavours are driven by the `Reminder` command class (`page.js:352356`); Send Later by `ScheduleCommand` (`page.js:351006`).

```
div#command-<timestamp>.Command.Command-font-<font>.Command-SNOOZE|Command-REMINDER|Command-SCHEDULE[.Command-hasFooter][.Command-hide-input]
│   (<font> = LaunchDarkly string flag `COMMAND_K_FONT` → `Command-font-supersans` | `Command-font-supersans-mono`; page.js:343320)
└─ div.Command-inner
   ├─ div.Command-header
   │  ├─ span|svg.Command-header-icon            (icon S_.z = `Clock` 20×20 SVG, module 44809; legacy png 12006)
   │  └─ div.Command-header-text                 "Remind me" | "Send later"
   ├─ div.Command-body
   │  ├─ div.Command-input-container             (flex row-reverse → dropdown sits on the RIGHT)
   │  │  ├─ div.Dropdown[.Dropdown-open][.Dropdown-disabled][.Dropdown-flash]  (tabIndex 0)   ← only Reminder/Snooze, or Send Later on a reply
   │  │  │  ├─ div.Dropdown-button-wrapper
   │  │  │  │  └─ span.Dropdown-button  "if no reply" | "regardless"
   │  │  │  │     └─ div.Dropdown-button-arrow > svg (aria "Show options")
   │  │  │  └─ div.Dropdown-menu
   │  │  │     └─ a.Dropdown-menu-item[.Dropdown-menu-item-highlighted] > span.Dropdown-menu-item-text
   │  │  └─ div.Command-input-inner-container
   │  │     └─ div.Command-input-text-wrapper
   │  │        ├─ input.Command-input[.gradientText]  placeholder "Try: 8 am, 3 days, aug 7"
   │  │        └─ div.Command-input-text-hint (demo/tutorial only)
   │  └─ SimpleBar.Command-suggestions
   │     └─ a.Command-item[.Command-item-active][.Command-item-inert] ×N (max 10 until mouse-move/scroll, then all)
   │        ├─ svg|span.Command-item-meta-left          (optional icon)
   │        ├─ span.Command-item-title[.hasDescription]  "tomorrow"
   │        ├─ span.Command-item-description             (Smart Send only: recipient name/email)
   │        └─ span.Command-item-meta-right
   │           └─ span.Command-item-sideTitle            "TUE, 8:00 AM" (uppercased)
   └─ div.Command-footer                                 (optional)
      ├─ div.Command-break
      └─ div.Command-item[.Command-item-active] > span.Command-item-title  "Remove Reminder" | "Unschedule"
```

### 2.2 Thread list (`ThreadListItem`) — see 03-thread-list for the rest of the row

```
.ThreadListItem
 ├─ .ThreadStatus.ThreadStatus-unread.ThreadStatus-snooze-unread   (::before = mulberry dot; returned reminder that is unread)
 └─ .ThreadListItem-datetime[.ThreadListItem-datetime-snoozed | .ThreadListItem-datetime-scheduled | .ThreadListItem-reminder-error | .ThreadListItem-offline-draft | .ThreadListItem-failed-draft]
      "Remind me: TUE 8:00 AM" | "Auto Reminder: …" | "Scheduled: …" | "Schedule: …" | "Reminder couldn't be created" | "Send: when online"
```

### 2.3 Thread pane action bar (`ThreadActions`, `page.js:324303`)

```
HoverTrigger
└─ div.ThreadActions-clickable.ThreadActions-clickable-snooze.ThreadActions-clickable-no-padding  (onClick → open Snooze palette)
   └─ button.ThreadActions-button[tabindex]
      └─ div.ThreadActions-icon.ThreadActions-icon-snooze[.isSnoozed]
         └─ MigratedIcon  (icon S_.z 16×16, or "snoozed" icon UL 18×18; aria "Remind Me" | "Auto Reminder")
Tooltip (placement bottom)
 ├─ KeyCode  text "Remind Me" | "Auto Reminder"  keys [H]  (or [⌘][shift][H] when compose has focus)
 └─ div.Tooltip-reminder-status  "Returning: tomorrow at 8:00 AM if no reply" | "Returned: 3 hours ago" | "Removed as Jane replied"
```

### 2.4 Compose action pane (`ComposeForm`, `page.js:276067-276610`)

```
div.ComposeForm-actionPane
 ├─ … Send button (button.ComposeForm-submit-text  "Send" | "Schedule" | "Done")
 ├─ HoverTrigger.ComposeForm-actionPane-text  (Send later)
 │  └─ div.ComposeForm-submit-clickable.schedule[.compact-spacing][.extra-compact-spacing*]
 │     └─ span.ComposeForm-submit-wrapper
 │        └─ button.ComposeForm-submit-text.ComposeForm-submit-text-schedule[.secondary][.isUnscheduledSend][.ComposeForm-no-wrap] tabIndex 8
 │           └─ span  "Send later" | "Send: " + <time.DateTime> | "Unscheduled: Jane replied" | span.smartSendText[.flourish-animate] "Smart Send"
 └─ HoverTrigger.ComposeForm-actionPane-text  (Remind me)
    └─ div.ComposeForm-submit-clickable.reminder[.compact-spacing]
       └─ span.ComposeForm-submit-wrapper
          └─ button.ComposeForm-submit-text.ComposeForm-submit-text-reminder[.secondary][.ComposeForm-controls-margin][.ComposeForm-no-wrap] tabIndex 9
             └─ span[.flourish-animate-simple]  "Remind" + span.cq-hide-me-text " me"   |   "Remind: " + <time.DateTime> + " if no reply" | "…"
```
Snippet drafts replace the Remind-me button with `div.ComposeForm-remind-me-clickable.reminder > button … "Add To, Cc, Bcc, Subj" + span.hideWhenThin "ect" + "…"`.

### 2.5 Message header for a scheduled message (`page.js:317174`)

`div.MessagePane-datetime.isScheduled[.isSharedDraft]` → `"Scheduled: "` + `<time.DateTime>` (format `expanded`) + collapse icon. Click opens the **RecoverDraft** palette (prompt "Send message", items "Reschedule", "Edit Message", "Discard").

### 2.6 "Reminder returned" marker in the thread pane (`page.js:323627`)

```
HoverIntent.ReminderReturnedMarkerHoverContainer   (wrapInDiv)
└─ div.ThreadShareMarker
   ├─ span.ThreadShareMarker-body[.animate]        (.animate only during tutorial step "tutorial_10.02")
   │  └─ span  "Reminder returned" | "Auto reminder returned"
   ├─ Feedback.auto-reminder-feedback               (auto reminders only, while hovered, ≤30 days old; tooltip "Share feedback on Auto Reminder";
   │                                                 thumbs-up → metric ui.auto_reminder_feedback{feedback:"positive"} + toast "Feedback sent!";
   │                                                 thumbs-down → dialog AUTO_REMINDER_FEEDBACK {feedbackType:"negative"})
   └─ span.ThreadShareMarker-datetime > time.DateTime   (the trigger-message date, i.e. when the reminder returned; page.js:323657)
```

### 2.7 Reminder Settings dialog (`ReminderSettings`, `page.js:330119`)

```
Dialog.Dialog-reminder-settings  (header "Reminders")
 ├─ div.Dialog-selected.Dialog-selected-extra-margin.Dialog-automatic-reminders
 │  └─ div.Dialog-reminders-row > div
 │     ├─ div.Dialog-reminders-header       "Default Reminder"
 │     └─ div.Dialog-reminders-subheader.no-margin  "For Auto Reminders and when no date or time is specified, remind me:"
 ├─ div.Dialog-selected
 │  ├─ div.Dialog-selected-label  "in " <DaysInput> " days"
 │  ├─ div.Dialog-selected-label  "at " <TimeInput>
 │  └─ DropdownSelector  (dropDownButtonClassName "DropdownSelector-dialog"; page.js:330382/330455)  items "if no reply" | "regardless"
 │     └─ div.DropdownSelector-button[.isClickable][.keyboard-focused] > [div.DropdownSelector-left-icon] + span.DropdownSelector-default-value + div.DropdownSelector-dropdown-button.DropdownSelector-dialog > svg (caret)
 ├─ (non-AI variant) hr, then div.Dialog-selected.Dialog-automatic-reminders (click toggles) > div.Dialog-reminders-row.clickable-row
 │     ├─ header "Automatic Reminders" / subheader "Add your reminder to all drafts with external recipients."
 │     └─ div.Checkbox[.checked]
 ├─ (AI variant) div.Dialog-selected.Dialog-automatic-reminders > div.Dialog-automatic-reminders-content
 │     ├─ div.Dialog-reminders-header "Auto Reminders" + svg.Dialog-auto-reminders-sparkle (12×12)
 │     ├─ div.Dialog-reminders-subheader "Automatically add your default reminder to these messages:"
 │     └─ div.Dialog-automatic-reminders-options[role=radiogroup aria-label="Auto reminders options"]
 │        ├─ RadioButton "All messages that need a follow-up"      value AI
 │        ├─ RadioButton "All messages with an external recipient" value EXTERNAL
 │        └─ RadioButton "No messages"                            value NONE
 └─ div.Dialog-selected.Dialog-automatic-reminders[.extra-margin] (role button) > div.Dialog-reminders-row[.clickable-row]
       ├─ header "Weekdays Only"
       ├─ subheader <p>"When reminders are set as a number of days, count weekdays only."</p><p>"With this option enabled, a reminder set for 2 days on Friday will return on Tuesday."</p>
       └─ solid checkbox .Dialog-automatic-reminders-checkbox (aria "Use weekdays only")
```

### 2.8 Sidebar nudge (`page.js:426673`)

`div.Nudge-container > div.Nudge-default-reminders > div "Your first Auto Reminder was returned!" + div.cta "Manage Reminder Settings"` — click opens Reminder Settings (source NUDGE).

### 2.9 Team "scheduled replies" indicator (visual only)

`div.ScheduledReplyIndicatorFooter[.large]` in the message footer hint → hover tooltip `div.ScheduledReplyIndicator > div.header "{n} drafts scheduled" + div.content[.scrolling] > div.replies-table > HoverOverIntent.ScheduleReplyIndicatorDetail-row > div.name.ScheduleReplyIndicatorDetail-cell + div.datetime > time.DateTime "Tomorrow, 8:00 AM"`.

---

## 3. Visual spec

### 3.1 Colour tokens used by this subsystem

| Purpose | Token (Theme-light / Theme-dark) | Resolved | Legacy `.Theme-snow` | Legacy `.Theme-carbon` |
|---|---|---|---|---|
| Reminder/scheduled accent (badge text, snooze icon, scheduled header) | `--origin-color-actions-reminder-default` = `var(--origin-mulberry-40)` (`css:8070` light, `css:8119` dark) | `#bf6193` (both modes) — **but** the `.Theme-legacy-origin` light/dark blocks (`css:9186`, `css:8326`) re-define the token as literal `#ce9ece` | `#ce9ece` | `#ce9ece` |
| Reminder accent hover (snooze icon hover/focus) | `--origin-color-actions-reminder-hover` = `var(--origin-mulberry-60)` | `#8d3d62` | icon fill `#cd7acf` | same |
| Legacy snoozed icon fill | — | — | `#e0bfe0` | `#e0bfe0` |
| Unread-reminder dot | hard-coded SVG fill | `#CE9ECE`; high-contrast ring stroke `#C388C3` | same | same |
| Reminder error badge | `--origin-color-text-critical-default` | — | `#ef8e8e` | `#ef8e8e` |
| Palette input focus bar | `--origin-purple-30` | — | `#aeb1dd` | `#aeb1dd` |
| Dropdown focus underline | `--origin-color-border-base-active` | — | `#aeb1dd` | `#aeb1dd` |
| Palette surface | `--origin-color-background-dark-default` | — | `#1a1a1a` | `#686d77` |
| Palette text | `--origin-color-text-light-default` | — | `hsla(0,0%,100%,.9)` | same |
| Tooltip reminder status text / marker text | `--origin-color-text-base-accent` | — | `rgba(235,238,242,.5)` (tooltip) / `rgba(0,0,0,.4)` (marker) | `rgba(24,25,27,.5)` / `hsla(0,0%,100%,.4)` |
| Compose "isUnscheduledSend" text | hard-coded | `#ce9ece` | same | same |

### 3.2 Command palette (Remind Me / Send Later) — `css:143988-144800`

| Element | Property | Value |
|---|---|---|
| `.Command` | position | `absolute; inset 0; display flex; justify-content center; align-items flex-start; z-index 3004; color #fafafa` |
| `.Command-inner` | size / position | `width 680px; max-height 100%; overflow hidden; padding-top 16px; top calc(50% - 199px); position relative` |
| | background | `var(--origin-color-background-dark-default)` (legacy snow `#1a1a1a`, carbon `#686d77`) |
| | radius | `var(--origin-radius-large)` (legacy `4px`) |
| | shadow | light: `0 15px 25px 0 rgba(0,0,0,.1), 0 19px 45px 0 rgba(0,0,0,.3)`; carbon: `0 15px 50px 0 rgba(0,0,0,.7), 0 19px 90px 0 #000, 0.15px 0.5px 0 0 rgba(255,255,255,.1) inset` |
| `.Command-header` | box | `margin 0 36px; padding-bottom 16px; box-shadow inset 0 -1px 0 hsla(0,0%,100%,.1); position relative; z-index 1` |
| `.Command-header-icon` | | `20×20px; position absolute; top 1px` (legacy opacity .7) |
| `.Command-header-text` | type | SuperMailSans 14px / 20px, normal; `opacity .7; margin-left 33px; top 3px`; at 1dppx `15px`, letter-spacing 0 |
| `.Command-input-container` | | `display flex; flex-direction row-reverse; height 32px; margin 24px 0; transition opacity .15s ease .1s` |
| `.Command-input-inner-container` | | `box-shadow inset 3px 0 0 var(--origin-purple-30); padding 0 36px; flex-grow 1` |
| `.Command-input` | type | Operator Mono Book 21px/28px, letter-spacing -0.0225em (supersans font: 21px/32px); `color var(--origin-color-text-light-default); background transparent; border 0; width 100%; top 4px` |
| `.Command-input::placeholder` | | `color hsla(0,0%,100%,.3); transition color 150ms ease` |
| `.Command-input::selection` | | `background rgba(114,192,234,.996)` |
| `.Command-suggestions` | | `max-height 244px; transform translateZ(0)`; **`.Command-SNOOZE .Command-suggestions { max-height: 224px }`** |
| `.Command-item` | | `display flex; min-height 60px; padding 20px 36px; margin-bottom -8px; color hsla(0,0%,100%,.5); cursor pointer`; `:last-child { margin-bottom 8px }` |
| `.Command-item-active` | | `color hsla(0,0%,100%,.9); background-color hsla(0,0%,100%,.1)`; `.Command-item-meta-left { --origin-color-icon-base-default: var(--origin-neutral-20) }` |
| `.Command-item-inert` | | `cursor default` |
| `.Command-item-title` | type | Operator Mono Book 16px/20px, letter-spacing -0.0225em (`-0.01em` at 1dppx), `top 1px` (supersans 16px/20px top 2px; 17px at 1dppx); `overflow hidden; text-overflow ellipsis; flex 2 1 auto; -webkit-line-clamp 2; max-height 40px`; `.hasDescription { flex 0 1 auto; display inline; margin-right 28px; white-space nowrap }` |
| `.Command-item-description` | | 14px/20px; `color hsla(0,0%,100%,.35); white-space nowrap; overflow hidden; text-overflow ellipsis; top 1px; flex 1 99999999999 auto`; active → `hsla(0,0%,100%,.7)` |
| `.Command-item-meta-left` | | `20×20px; margin-right 13px; top 1.5px; flex 0 0 auto` (legacy opacity .7, transition opacity 200ms) |
| `.Command-item-meta-right` | | `flex-shrink 0; margin-left 12px` |
| `.Command-item-sideTitle` | | 14px/20px letter-spacing -0.0225em; `white-space pre; margin-left 32px; top 1px` |
| `.Command-footer .Command-break` | | `height 1px; margin 0 36px; background #fff; opacity .1` |
| `.Command-footer .Command-item` | | `min-height 52px; padding 19px 36px 20px`; `.Command-item-meta-left { margin-left 1px; margin-right 12px }` |
| `.Command-hide-input` | | header `margin-bottom 8px`; input container `height 0; margin 0`; input `height 0` |
| `.Command-input.gradientText` | | `background linear-gradient(90deg, rgb(142,166,255) 0%, rgb(255,188,213) 25%, rgb(142,166,255) 75%, rgb(255,188,213) 100%); background-size 400% 400%; -webkit-background-clip text; animation Command-gradient 5s linear infinite` (demo/nudge only) |
| `.Command-body` | | `transition transform .25s ease` |
| `.Command-input-text-wrapper` | | `position relative` |
| `.Command-item-meta-left` legacy | | `.Theme-snow/.Theme-carbon`: `top 2px; background-repeat no-repeat; opacity .7; transition opacity 200ms` (active → opacity 1) |

#### 3.2b Generic `Command-*` classes present in `css_classes.txt` but **not used by the Remind Me / Send Later flavours** (`css:144005-144870`, `page.js:343551-343583`)

| Class | Role | Style |
|---|---|---|
| `.Command-font-supersans`, `.Command-font-supersans-mono` | font variant from LD flag `COMMAND_K_FONT`; switches input/title/sideTitle/dropdown text from Operator Mono to SuperMailSans ("Superhuman Adelle" fallback); `-mono` forces `"SuperSansMail Mono" !important` | input 21px/32px (22px at 1dppx), item title 16px (17px at 1dppx), sideTitle & dropdown 14px (15px at 1dppx), all `letter-spacing 0` at 1dppx |
| `.Command-item-tick` | ✓ mark for `suggestion.inUse` (filters/labels pickers) rendered inside `.Command-item-meta-right` | 14×11 white tick SVG (`stroke #FFF`, width 2) as background; `display inline-block; position relative; top 6px`; `+ .Key { margin-left 8px }` |
| `.Command-icon-background` (on `.Command-item-meta-left`) | round image icon for `suggestion.background.url` (contacts/labels) | `24×24; margin -2px 10px 0 -2px; padding-top 2px; background center/cover; border-radius 50%; opacity 1; text-align center`; inner `span` 12px (13px at 1dppx) bold, line-height 16px, `color #27292d`, `top 3px` |
| `.Command-item-profile-icon-wrapper` | wraps `ProfileIconWithInitial` (24px, fontSize 12) for `suggestion.background.initial` | `margin-left -2px; margin-right 10px`; `text { fill #27292d; font-weight bold }`; origin themes `.Icon-text { fill var(--origin-color-icon-light-default) !important }` |
| `.Command-highlight-shortcuts` (on `.Command-item`) | tutorial highlight of the key badges | `.Command-item-meta-right .Key { color hsla(0,0%,100%,.9); background hsla(0,0%,100%,.3) (carbon #555b64; origin var(--origin-color-background-key-default)); animation Command-breathe ease-in-out .4s infinite alternate }` |
| `.Command-tutorial-background` | ⌘K tutorial backdrop (`contentType === "COMMAND"`) | `background #fff` (origin `var(--origin-color-background-base-default)`), `background-image url(/~backend/build/tutorial-cmd-background.bb9c9c0a87cb84379317.png); background-size cover` |
| `.Command-tutorial-welcome` (+ `.header`, `.header-text`) | tutorial welcome card above the palette | `text-align center; position absolute; top calc(50% - 306px)`; `.header` SuperMailSans 32px (33px at 1dppx) weight 600, `line-height normal`; `.header-text { color #000 }` |
| `.Command-tutorial-tooltip`, `-body`, `-footer` | tutorial callout (`page.js:343133`) | no rules in `style.page.css` (JS-only class names) |
| `.Command-input-text-hint` | inline ghost-completion of a tutorial `commandTarget` (`span.hidden` = typed query, `span.purple-text` = remainder; `page.js:343305`) | Operator Mono 21px/28px letter-spacing -0.0225em `position relative; top 3px` (supersans variants as for `.Command-input`) |
| `.CommandController` | overlay root hosting the palette | only rule: `.MainContainer.has-attachment-preview .CommandController { … }` (hidden behind attachment preview, `css:142405`) |

`Dropdown-role` (in `css_classes.txt`) is **not** this component: its only rule is `.GenericDropdown-items-list-tooltip:has(.Dropdown-role)` (`css:86290`) and the literal never appears in page.js.

### 3.3 Dropdown ("if no reply" / "regardless") — `css:143734-143940`

| Element | Value |
|---|---|
| `.Dropdown` | `position relative; top 10px; z-index 2`; inside `.Command-input-container`: `justify-self flex-end; margin-right 36px` |
| `.Dropdown-button-wrapper` | `text-align right` |
| `.Dropdown-button` | Operator Mono Book 14px/20px letter-spacing -0.0225em (`-0.01em` at 1dppx) (supersans 14px/20px; 15px at 1dppx); `position relative; top 2px; padding-bottom 2px; cursor pointer; opacity .5; transition opacity 150ms ease`; hover/focus/open `opacity 1` |
| `.Dropdown:focus:not(.Dropdown-disabled) .Dropdown-button`, `.Dropdown-open .Dropdown-button` | `box-shadow 0 2px var(--origin-color-border-base-active)` (legacy `#aeb1dd`) |
| `.Dropdown-flash .Dropdown-button` | `opacity 1; transition none` (50 ms flash after `cycle()`) |
| `.Dropdown-disabled .Dropdown-button` | `cursor default` (disabled when there are 0 suggestions) |
| `.Dropdown-button-arrow` | `display inline-block; height 7px; margin-left 6px`; svg `display block; margin-top -5px` (legacy 0); `[stroke*=red] { stroke #fff }` |
| `.Dropdown-menu` | `display none; background #fff; padding 8px 0; margin-top 8px`; `.Dropdown-open .Dropdown-menu { display block }` |
| `.Dropdown-menu-item` | `display block; height 32px; padding 0 16px; white-space nowrap; text-align right; color rgba(0,0,0,.4); cursor pointer` |
| `.Dropdown-menu-item-text` | Operator Mono Book 14px / 28px, letter-spacing -0.0225em (`-0.01em` at 1dppx), `position relative; top 2px` |
| `.Dropdown-menu-item-highlighted` | `background-color #e4e4e4; color rgba(0,0,0,.6)` |
| Adjacent input | `.Dropdown:focus + .Command-input, .Dropdown-open + .Command-input { box-shadow none }` |

### 3.4 Thread-list badge — `css:152709-152805`

| Selector | Value |
|---|---|
| `.ThreadListItem-datetime` | SuperMailSans 12px/16px normal (13px, letter-spacing .005em at 1dppx); `min-width 52px; text-align right; white-space pre; letter-spacing .017em; top 1px; margin-left 4px; color var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)`); `.isSelected` → `var(--origin-color-text-base-default)` (legacy `#fff`) |
| `.ThreadListItem-datetime-snoozed`, `-scheduled`, `.ThreadListItem-offline-draft` | `color var(--origin-color-actions-reminder-default)` (legacy `#ce9ece`); `font-weight bolder; letter-spacing 0; margin-left 6px` |
| `.ThreadListItem-reminder-error`, `.ThreadListItem-failed-draft` | `color var(--origin-color-text-critical-default)` (legacy `#ef8e8e`); `font-weight bolder; letter-spacing 0` |

### 3.5 Unread-reminder dot — `css:116380`, `116582`

| Selector | Value |
|---|---|
| `.ThreadStatus-unread.ThreadStatus-snooze-unread::before` | `background-image: url("data:image/svg+xml;base64,…")` = 23×23 SVG, single circle r≈3.32 centred (11, 7.35) **fill `#CE9ECE`** (replaces the default blue unread dot) |
| `.hasHighContrastIndicator .ThreadStatus-snooze-unread::before` | 7×7 SVG ring `circle cx=3.5 cy=3.5 r=3 stroke=#C388C3`; `background-repeat no-repeat; background-position right; transform translateX(-0.6px)` |
| enter/exit animation (shared) | `.ThreadStatus-enter::before { transform-origin 11px 7.5px; transform scale(0) }` → `.ThreadStatus-enter-active::before { transition transform 300ms cubic-bezier(0.38,0.87,0.64,1.65); transform scale(1) }`; exit `cubic-bezier(0,-0.87,0.74,0.05)` |

### 3.6 Thread-pane snooze icon & tooltip — `css:116255-116300`

| Selector | Value |
|---|---|
| `.ThreadActions-icon-snooze.isSnoozed` | `--origin-color-icon-base-default: var(--origin-color-actions-reminder-default)`; legacy `[fill*=red] { opacity 1; fill #e0bfe0 }` |
| `.ThreadActions-button[tabindex]:focus .ThreadActions-icon-snooze.isSnoozed`, `.ThreadActions-clickable:hover …isSnoozed` | `--origin-color-icon-base-default: var(--origin-color-actions-reminder-hover)`; legacy fill `#cd7acf` |
| icon size | 16×16 normal, 18×18 when snoozed (`height/width` props) |
| `.Tooltip-reminder-status` | `margin-top 4px; color var(--origin-color-text-base-accent)` (legacy light `rgba(235,238,242,.5)`, carbon `rgba(24,25,27,.5)`) |
| HoverTrigger | `attachment "top middle"; targetAttachment "bottom middle"; offset "0 -10"; hideOnClick` |

### 3.7 Compose buttons — `css:31740-31840`, `31898`, `32156`, `31080-31105`

| Selector | Value |
|---|---|
| `.ComposeForm-submit-text` | bold, `color rgba(0,0,0,.8)` light / `hsla(0,0%,100%,.8)` dark; `white-space normal` |
| `.reminder .ComposeForm-submit-text`, `.schedule .ComposeForm-submit-text` | `color rgba(0,0,0,.6)` / `hsla(0,0%,100%,.6)` (date set) |
| `.ComposeForm-submit-text.secondary` | `color rgba(0,0,0,.35)` / `hsla(0,0%,100%,.35)` (no date set) |
| `.ComposeForm-submit-text:focus` | `border-bottom 2px solid var(--origin-color-border-base-active)` (legacy `#aeb1dd`); `margin-bottom -2px` |
| `.ComposeForm-submit-text.isUnscheduledSend` | `color #ce9ece` |
| `.ComposeForm-submit-text .hideWhenThin` | `display none` at `max-width 1150px` |
| `.ComposeForm-submit-text-reminder` | `overflow visible` |
| `.ComposeForm-remind-me-clickable` | `padding 10px; margin -10px; cursor pointer` |
| `.smartSendText` | `color rgba(0,0,0,.35)` / `hsla(0,0%,100%,.35)` |
| `.flourish-animate` | `animation flourish-colorful 2s linear forwards` — text-clipped gradient `var(--smart-send-base) 0-30%, #a87de8 45%, #5cc3fa 55-65%, #a87de8 80%, base 100%`, `background-size 300%`, position 150%→0 |
| `.flourish-animate-simple` | `animation flourish-simple 2s linear forwards` — same shape with `#aeb1dd` highlight on `var(--simple-flourish-base)` (used on the Remind button when a reminder was just set via the follow-up alert) |
| `.ComposeForm-actionPane.has-both-dates` | set when `(draft.getReminder() \|\| thread.getReminder()) && draft.scheduledFor` (`page.js:276496`). `@container compose-form-action-pane (max-width: 450px) { .has-both-dates .ComposeForm-actionPane-spacer { flex 2 1 16px; min-width 18px } }` (`css:31363`) |
| `.ComposeForm-actionPane-spacer` | flexible gap between the Send group and the Remind/Send-later buttons: `flex 1 2 32px; min-width 32px` (`min-width 24px` at `max-width 865px`) |
| `.ComposeForm-submit-wrapper-in` | **not reminder-specific**: added to the Send button wrapper when Send & Done is active (`sendAndDone \|\| willSendAndDone`, not in new-thread pane; `page.js:276518`): `width auto; flex 0 1 auto` |
| `.ComposeForm-actionPane-icons-spacer` | generic 2×14px vertical divider between action icons: `display inline-block; background #f2f4fa; margin 0 20px; border-radius 1px` (`.isPopoutReply` → `margin 0 16px`) |

### 3.8 Scheduled message header — `css:113427-113450`

`.MessagePane-datetime.isScheduled, .isOfflineDraft { color var(--origin-color-actions-reminder-default) (legacy #ce9ece); cursor pointer; font-weight bold; letter-spacing 0 }`; `.isSharedDraft { color rgba(0,0,0,.5) }`.

### 3.9 "Reminder returned" marker — `css:110307-110420`, `109374`

| Selector | Value |
|---|---|
| `.ThreadShareMarker` | `padding 4px 2rem; margin-top -8px; margin-bottom 20px; display flex; justify-content space-between; position relative`; `+ .ThreadShareMarker { margin-top 20px }`; `:has(+ .MessagePane) { margin-bottom 24px }` |
| `.ThreadShareMarker-body` | SuperMailSans 14px/16px (15px at 1dppx) `font-weight 600; margin-right .5rem; color var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.4)` / carbon `hsla(0,0%,100%,.4)`) |
| `.ThreadShareMarker-body.animate` | `threadShareMarkerAnimation` text gradient `#a87de8 45%, #5cc3fa 55-65%, #a87de8 100%` (tutorial only) |
| `.ThreadComment ~ .ReminderReturnedMarkerHoverContainer` | `margin-top 20px` |
| `.ThreadShareMarker-datetime` (right-hand returned time, `css:110445`) | `display inline-block`; SuperMailSans 12px/16px normal (13px, letter-spacing .005em at 1dppx); `position relative; top 1px; text-align right; white-space pre; letter-spacing .017em; color var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.5)` / carbon `hsla(0,0%,100%,.5)`) — same recipe as `.ThreadListItem-datetime` |
| `.ThreadShareMarker-show-trashed-message` | **not reminder-related** (share-marker "show trashed message" link): `cursor pointer; color var(--origin-color-link-text-primary)` (legacy `#54acdc`) |

### 3.10 Reminder Settings dialog — `css:38682-38840`

| Selector | Value |
|---|---|
| `.Dialog-reminder-settings .Dialog-reminders-header` | `font-weight 700; line-height 20px; margin-bottom 6px; display flex; align-items center; color var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)`); `svg { display inline-block; margin-left 8px }` |
| `.Dialog-reminders-subheader` | `color var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.55)`); `margin-bottom 12px`; `.no-margin { margin-bottom 0 }` |
| `.Dialog-auto-reminders-sparkle` | `position relative; top -2px` (12×12) |
| `.Dialog-automatic-reminders` | 12px/16px normal (13px at 1dppx), `top 1px; display flex; align-items flex-start; justify-content space-between; width 100%`; sibling `+ .Dialog-automatic-reminders { margin-top 12px }`, `.extra-margin { margin-top 14px }`; `+ hr { margin-top 3px; margin-bottom 14px }` |
| `.Dialog-automatic-reminders-content` | `cursor default; display flex; flex-direction column; width 100%` |
| `.Dialog-automatic-reminders-options` | `margin -3px 1px 1px 1px`; `.RadioButton { display block; margin-bottom 8px; height 16px; color var(--origin-color-text-base-subdued) }` (legacy `rgba(0,0,0,.8)`), last child `margin-bottom 0` |
| `.Dialog-automatic-reminders-checkbox` | `margin-top 2px` |
| `.Dialog-reminders-row` | `display flex; align-items center; justify-content space-between; width 100%`; inside automatic-reminders `align-items flex-start`; `.clickable-row { cursor pointer }` |
| `.Dialog-selected.Dialog-selected-extra-margin` | `padding-top 2px` |
| `.Dialog.Dialog-reminder-settings .Dialog-selected-label` | `margin-right 16px; color var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)`) |
| `.Dialog.Dialog-reminder-settings .Dialog-selected-label .Dialog-selected-label-heading` | **CSS only — no JS usage in this build**: `font-weight 600; color var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.7)`); `margin-bottom 8px` (`css:38596-38615`) |
| `.Dialog.Dialog-reminder-settings .Dialog-automatic-reminders .Dialog-automatic-reminders-text` | **CSS only — no JS usage**: `flex 1; padding-right 8px` (`css:38775`) |
| `.Dialog.Dialog-reminder-settings hr` | `margin-top 23px; margin-bottom 18px` (the `.Dialog-automatic-reminders + hr` rule above overrides to 3px/14px) |
| `.Dialog.Dialog-reminder-settings .animate-auto-drafts` | **CSS only**: `animation autoDraftsAnimation 2s linear forwards` (text gradient `var(--gradient-base-color)` → `#a87de8 45% / #5cc3fa 55-65% / #a87de8 80%`) |
| `.Dialog.Dialog-reminder-settings .DropdownSelector-dropdown-button` | caret always visible: `opacity 1; height auto; margin-left 4px` (`css:38617`) |
| `.Dialog.Dialog-reminder-settings .DropdownSelector-dropdown-button.DropdownSelector-dialog [fill*=red]` | `fill var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.3)`); button `:hover`/`:focus` → `fill var(--origin-color-text-base-default)` (legacy `#000`) |
| `.Dialog.Dialog-reminder-settings .DropdownSelector-button` | `color var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)`); generic `.Dialog .DropdownSelector-button` = SuperMailSans 12px/16px normal (13px at 1dppx) |
| generic `.DropdownSelector-button` (`css:22990-23110`) | `display flex; align-items center`; `.isClickable { cursor pointer }`; `:focus .DropdownSelector-default-value { box-shadow 0 2px var(--origin-color-border-base-active) }`; `.keyboard-focused:focus` adds outline rules |
| `.DropdownSelector-left-icon` | `display flex; align-items center; margin-right 6px` (not rendered in this dialog) |
| `.DropdownSelector-dropdown-button` | `width 16px; margin-left 4px; opacity 0; transition 150ms ease; display flex; align-items center; justify-content center; position relative; top -1px` (legacy: `width 10px; margin-left 10px; display block`) |
| `.DropdownSelector-button-show-carrot` | used by *other* dialogs (AI triage feedback, calendar settings; `page.js:370766`) — not by Reminder Settings |

### 3.11 Scheduled-reply indicator tooltip (team) — `css:112258-112345`

`.ScheduledReplyIndicator { color var(--origin-color-tooltip-content-default) (legacy #ebeef2 / carbon #18191b); background var(--origin-color-tooltip-background-default) (legacy #45494e / #f5f5f5); border-radius var(--origin-radius-small); box-shadow var(--origin-elevation-base-low); padding-top 5px; padding-bottom 3px; margin 0 -4px; text-align left; overflow hidden }`; dark adds `border 1px solid var(--origin-color-border-focus-default); margin -1px`. `.header { margin-bottom 2px; padding 0 9px; color var(--origin-color-text-base-subdued) }` (legacy `rgba(235,238,242,.5)` / carbon `#989da2`), `.content { padding 0 9px; max-height 158px; overflow-y auto }`, `.ScheduledReplyIndicator-relativeDate { margin-left 4px }`. Footer `.ScheduledReplyIndicatorFooter.large { max-width 70% }`.

### 3.12 Sidebar nudge (`.RightPane-nudge .Nudge-container .Nudge-default-reminders`, `css:207901-207955`)

| Selector | Value |
|---|---|
| `.Nudge-default-reminders` | `line-height 16px` |
| `.Nudge-default-reminders .Nudge-header` | `font-weight 600; margin-bottom 12px` (not rendered by the auto-reminder nudge; used by the IZW nudge) |
| `.Nudge-default-reminders .cta` | `line-height 20px; margin-top 10px; font-weight 600; transition color 200ms ease; color var(--origin-color-link-text-primary)` (legacy `rgba(84,172,220,.8)` / carbon `.85`, legacy `text-transform uppercase`); `:hover` → `#54acdc` legacy / `var(--origin-color-link-text-primary)` |

Despite its name the class is shared by other sidebar nudges (`SEATS_FILL_DAY_7/14/30` "Invite Teammates", `IZW_INCENTIVE` "It's Inbox Zero Day 🎉"; `page.js:426571-426677`). The auto-reminder nudge (`Jf.AUTO_REMINDER_RETURNED`) is displayed when `viewState.toggleNudge === AUTO_REMINDER_RETURNED` (or the developer-nudge override) and records `SetNudgeSettingAction{FIRST_NUDGED_AT}` on first display.

---

## 4. Behaviour & interactions

### 4.1 Keyboard shortcuts (mousetrap strings as found in source)

| Key | Context | Action | Source |
|---|---|---|---|
| `h` | Thread list, thread pane, action pane | Open **Remind Me** palette in SNOOZE mode for the actionable (focused/selected) threads. Command title "Remind Me", aliases "Snooze", "Boomerang", "Add Reminder", keyCode shown `H`, `supportsMultipleThreads`. Hidden when any actionable thread is an editable/shared draft, or selection is not "exact" (bulk selection with unloaded threads → hint tooltip "You cannot set a reminder on conversations that have not loaded. Please clear your selection and try again."). Palette config also sets `supportsSentDraftThreads: true` (works on sent-draft threads). | `page.js:349730`, `353139`, `357697` |
| `mod+shift+h` | Same regions | Same as `h` (palette `shortcut: "h mod+shift+h"`). | `page.js:353140` |
| `mod+shift+h` | **Inside** the Remind Me/Snooze palette | `Dropdown.cycle()` — toggles "if no reply" ⇄ "regardless" with a 50 ms `.Dropdown-flash`. | `page.js:343327` |
| `mod+shift+h` | Compose form | **Remind Me** command (title "Remind Me", aliases "Add Reminder", "Snooze", "Boomerang", defaultScore 98) → Reminder palette in DRAFT mode. Browser default is suppressed (`preventDefault("mod+shift+h")`). | `page.js:281492`, `431499` |
| `mod+shift+l` | Compose form | **Send Later** command (aliases "Schedule", "Delayed Send", "Delay Send", + "Smart Send" when flag `smart_send`; defaultScore 99). | `page.js:281482` |
| `mod+shift+l` | Inside the Send Later palette | `Dropdown.cycle()` ("regardless" ⇄ "if no reply"; only present for replies). | `page.js:343333` |
| `g` then `h` | Global | Go to **Reminders** list (`SH_SNOOZED`). Hint after clicking the sidebar item: "Next time, hit G then H to go to Reminders instantly!" | `page.js:127428`, `206451` |
| `z` | While notification visible | Undo (reminder set / reminder removed / scheduling). | `page.js:279017`, `343883` |
| `h` | While the follow-up FTUE alert is open | Same as clicking "Set reminder". | `page.js:279525` |
| `⌘K` → "Remove Reminder" / "Remove Reminders" | Thread list/pane, when ≥1 actionable thread `hasReminder()` | `CancelReminderAction(ids, {moveToInbox:true})`. defaultScore 6.5. | `page.js:349745` |
| `⌘K` → "Remove Reminder" | Compose, when draft has a reminder (`showIf: !draft.isSnippet() && !!draft.reminder`) | `updateReminder(null)`; defaultScore 95. | `page.js:281502` |
| `shift+h` | Thread messages | **Not a reminder key** — "Expand / collapse Message header" (`page.js:326132`); listed here because `key_combos.txt` contains it. | |
| `⌘K` → "Reminder Settings" | Global | aliases "Remind Me Settings", "Snooze Settings", "Remind Settings", "Auto Reminders". | `page.js:346907` |

Inside any Command palette (`page.js:343380-343470`):

| Key | Behaviour |
|---|---|
| typing | `onQueryChange` → suggestions recomputed, highlight resets to 0 |
| `↓` / `↑` | move highlight (wraps); with `mod` held jumps to last/first; also reveals all suggestions (>10) |
| `Enter` | invoke highlighted item (footer counts as last item) |
| `Tab` | if a dropdown exists and there are suggestions: focus + open the dropdown; otherwise invoke highlighted |
| `→` (caret at end of input, suggestions present) | focus + open the dropdown |
| `←` while dropdown focused | back to input, close dropdown |
| `Esc` | if query non-empty: clear query; else close (or return to ⌘K palette if opened from it) |
| Dropdown focused: `↓`/`k`, `↑`/`j` | move highlight (key-repeat); `Enter` select (selecting **"regardless"** shows hint "Hit ⌘ shift H to toggle this reminder setting!"); `Tab`/`Esc` close; blur closes |
| mouse | hover highlights (only when mouse actually moving); click invokes; mousedown outside `.Command-inner` → `onClickContainer` (close) |

### 4.2 Reminder palette — modes, header, placeholder, footer

| | SNOOZE (thread `h`) | REMINDER (follow-up on sent thread) | DRAFT (compose `mod+shift+h`) |
|---|---|---|---|
| Prompt (`Command-header-text`) | "Remind me" | "Remind me" | "Remind me" |
| Placeholder | "Try: 8 am, 3 days, aug 7" | same | same |
| Root class | `.Command-SNOOZE` (suggestions max-height 224px) | `.Command-REMINDER` | `.Command-REMINDER` |
| Dropdown | yes | yes | yes |
| Footer | if any thread `hasTimeReminder()`: **"Remove Reminder & Move to Inbox"** when any thread is not in Inbox, else **"Remove Reminder"** → `CancelReminderAction(ids,{moveToInbox})` | "Remove Reminder" (`moveToInbox:false`) | "Remove Reminder" if `draft.getReminder()` → `onComplete(null)` |
| On pick | `CreateReminderAction(ids, date, {markDone:true, keepOnReply, via:"snooze in threadlist|threadpane"})` | `CreateReminderAction(ids, date, {markDone:false, keepOnReply, via:"reminder in …"})` | `onComplete(Reminder.forDraft(ms, keepOnReply, isAutomatic=false))` |
| `shouldSkip` | no exact selection, or any actionable thread is an editable/shared draft | — | — |

Dropdown model (`getDropdown`, `page.js:352446`): options `[{IF_NO_REPLY,"if no reply"},{KEEP_ON_REPLY,"regardless"}]`, initial value = `userSettings.reminders.triggerCondition || IF_NO_REPLY`. If the setting is REGARDLESS the order flips to `[regardless, if no reply]` and initial = regardless. Picking a suggestion passes `keepOnReply = (dropdown.value === "KEEP_ON_REPLY")`.

### 4.3 Default suggestion lists

All default times use `_getSnoozeTime()` = `userSettings.reminders.{hour,minute}` falling back to **08:00** (`vQk = {DAYS:2, HOURS:8, MINUTES:0}`). Business-day variants require feature flag `reminders.default_triggers` **and** setting `reminders/businessDaysOnly`.

**SNOOZE mode** (`page.js:352537`), in order:

| # | Title | Time | sideTitle |
|---|---|---|---|
| 0 | `last used` | only if `userSettings.previousReminder.suggestion.time` is in the future | formatted |
| 1 | `tomorrow` | `Date.create("tomorrow")` at default H:M | e.g. `TUE, 8:00 AM` |
| 2 | `next week` | next **Monday** (`nextDay(now,1)`) at default H:M | |
| 3 | `this weekend` / `next weekend` (title is "next weekend" when today is Sat or Sun) | next **Saturday** (`nextDay(now,6)`) at default H:M | |
| 4 | `someday` | sentinel `d0H = 4e12` ms (2096-10-02) | `¯\_(ツ)_/¯` |
| 5 | `never` | sentinel `tmp = 5e12` ms (2128-06-11) | `¯\_(ツ)_/¯` |

**REMINDER / DRAFT modes**:

| # | Title | Time |
|---|---|---|
| 0 | `last used` | as above |
| 1 | `in 2 days` (uses `reminders/days`, default 2; wording `in N day(s)` or `in N weekday(s)` when business-days-only) | `now + N days` (or `addBusinessDays`) at default H:M |
| 2 | `tomorrow` | `now.addDays(1)` at default H:M |
| 3 | `on Monday` | next Monday at default H:M |
| 4 | `this weekend` / `next weekend` | next Saturday at default H:M |

**Hidden suggestions** (only surface when the query fuzzy-matches them, `page.js:352577`): `forever` (= someday sentinel), `a few hours` (now + 4 h, minutes zeroed), `later today` (same time; title becomes `later` if that falls tomorrow).

Text input (`processedSuggestions`, `page.js:352417`):
1. Filter defaults with fuzzy score `> 0` (`pU()` — a string-score/fuzzaldrin style matcher, exact algorithm **unconfirmed**).
2. Add matching hidden suggestions (dedupe by `time`).
3. Run `TimeSuggest.suggest(query, {default_time:{hours,minutes}, business_days_only})`, map each to `{title: formatted, time, timezoneConverted}`, dedupe by time, remove defaults sharing the same `time`, and **parser results go first**.
4. sideTitle = `_formatTime(time, timezoneConverted).toUpperCase()`: sentinel → `¯\_(ツ)_/¯`; timezone-converted → `DateFormat.timeSuggestor` = `{Dow}, {Mon} {d}, {h}:{mm} {TT} <local TZ abbr>`; otherwise `DateFormat.exactFriendlyCompact`: today `{h}:{mm} {TT}`; < 1 week `{dow}, {h}:{mm} {TT}`; this year `{dow}, {Mon} {dd}, {h}:{mm} {TT}`; else `{dow}, {Mon} {dd}, {yyyy}, {h}:{mm} {TT}`.
5. Picking persists `account.settings.previousReminder = {suggestion:{title, time ISO}, dropdown:{value}}`.

### 4.4 Send Later palette (`ScheduleCommand`, `page.js:351006`)

| Property | Value |
|---|---|
| Prompt | "Send later" |
| Placeholder | "Try: 8 am, 3 days, aug 7" |
| Icon | same clock icon as Remind Me |
| Dropdown | only when `draft.getInReplyTo()` (it is a reply): `[{REGARDLESS,"regardless"},{IF_NO_REPLY,"if no reply"}]`, **initial IF_NO_REPLY** |
| Footer | "Unschedule" when `draft.scheduledFor` and not already aborted → `onComplete({date:null})` |

Defaults (`_defaultSuggestions`, `page.js:351082`), default send hour **08:00** (`kiM`):

| Condition | Items (in order) | Time |
|---|---|---|
| Smart Send flag on and `smartSendData` present for any To/Cc recipient with slots | `Smart Send` (description = recipient name or email). If the current time is inside a slot (slot.start−10 min ≤ now < slot.end) → `sendImmediately`, sideTitle **"Send now"**; otherwise time = `slot.randomizedTime` | per recipient |
| `last used` | `userSettings.previousSchedule` if in the future, not equal to current `scheduledFor`, and title not already present | |
| hour < 4 | `this morning` 08:00, `this afternoon` 13:00 | today |
| else | `tomorrow morning` 08:00, `tomorrow afternoon` 13:00 | tomorrow |
| not Sunday | `Monday morning` 08:00 | `Date.future("monday")` |
| hidden | `a few hours` (now+4h, minutes zeroed), `later today`/`later`; if already scheduled also `now` and `immediately` (time `null` → send now) | |

Text input: same pipeline as reminders but Smart Send rows match on their **description** (recipient) rather than title. On pick: `onComplete({date, abortOnReply: dropdown===IF_NO_REPLY, recipientEmail, sendImmediately, schedulingDetails:{scheduledSendTime ISO|null, smartSendSuggestedTimeSlot:{start,end}|null}})`, then `previousSchedule` saved (not for Smart Send picks).

Compose handling (`_onSchedule` → onComplete, `page.js:280943-280983`):
- if the draft was in the "unscheduled because someone replied" state (`isUnscheduled`): run `UndoSendAction` (reverts the backend send job via `SendEmailModifiers.undoSend`, error notification **"Failed to revert unscheduled send"**, `page.js:280344`) and set `overrideUnschedule`.
- `_updateDraft({scheduledFor, abortOnReply, schedulingDetails})`, save draft, `_setUnscheduleDraftTimer(date, true)`.
- Smart Send pick stores `scheduledSmartSendRecipient` and starts a recipient timer.
- `sendImmediately` → `_onSubmit(null, {markDoneOverride: userSettings.sendAndDone})`.
- Send button label becomes **"Schedule"** (`page.js:276233`); missing-attachment alert button says **"Schedule anyway"**.
- `_setUnscheduleDraftTimer`: if `scheduledFor <= now` immediately unschedules; else `setTimeout` to the exact instant (skipped if > 2^31−1 ms). Firing clears `scheduledFor/abortOnReply`, saves, and in thread-pane view shows notification **"Selected time has passed. Please pick a new time to send."** (autoHide).

Send-later button label logic (`_renderSendLater`, `page.js:276067`):

| State | Label | Classes |
|---|---|---|
| no schedule, no smart-send window | `Send later` | `.secondary .ComposeForm-no-wrap` |
| no schedule, Smart Send window upcoming for first To recipient | `Smart Send` in `span.smartSendText.flourish-animate` (2 s gradient sweep, once) | `.secondary` |
| no schedule, currently inside a Smart Send slot | `Send later` (SmartSendButton, no animation) | |
| `scheduledFor` set | `Send: ` + `<DateTime format=compose-form-*>` | (not secondary) |
| aborted because a reply arrived (`getAbortingMessage()` and not `overrideUnschedule`) | `Unscheduled: Jane replied` (name omitted if the aborting message is the draft itself → `Unscheduled: replied`) | `.isUnscheduledSend` (#ce9ece) |

Tooltip (hover): KeyCode "Send later" `⌘ shift L`, then one of: `Send at the perfect moment` (default) · `Send when {FirstName} is most likely to open` (Smart Send window) · `exactFriendly(scheduledFor)` when the label is too narrow to show it.

### 4.5 Remind-me button in compose (`_renderRemindMe`, `page.js:276128`)

| State | Label |
|---|---|
| no reminder on draft or thread | `Remind` + `span.cq-hide-me-text " me"` (secondary colour) |
| reminder | `Remind: ` + `<DateTime format=…>` + (if `!keepOnReply`) ` if no reply` / `…` / nothing depending on width |

Width rules: `_getFormatForWidth()` picks one of `compose-form-friendly | compose-form-compact | compose-form-extra-compact | compose-form-most-compact` from the action-pane width with breakpoints 480 / 600 / 620 / 641 px (641 and "∞" when both a reminder and a schedule are set), popped-out compose always most/extra-compact. ` if no reply` is shown only when container ≥ 600 px (≥ 641 with both dates) and no competing elements, otherwise `…` (≥ 480/641) or nothing. Window-width breakpoints: `Py = {REMIND_ME_NO_DATES_SET:850, MOST_COMPACT:966, EXTRA_COMPACT:1082, COMPACT:1150}`, `Pv = {MOST_COMPACT:1150, COMPACT:99999}` (`page.js:275525-275533`). Both-dates-after-tomorrow / within-a-week cases switch to `extra-compact-spacing-level-2/3/4` classes.

DateTime formats (`page.js:137712`):

| Format | today | tomorrow | < 1 week | else |
|---|---|---|---|---|
| `compose-form-friendly` | `{h}:{mm} {TT}` (NBSP) | `{Dow} {h}:{mm} {TT}` | `{Dow} {Mon} {ord}, {h}:{mm} {TT}` | `{Dow} {Mon} {ord}` |
| `compose-form-compact` | same | same | `{Dow} {Mon} {d}, {h}:{mm} {TT}` | `{Dow} {Mon} {d}` |
| `compose-form-extra-compact` | same | same | `{Mon} {d}, {h}:{mm} {TT}` | `{Mon} {d}` |
| `compose-form-most-compact` | same | `{Dow}…` | `{Dow}…` (if not this month) | `{Mon} {d}…` |
| sentinels | `Someday` / `Never` | | | |

Tooltip: KeyCode "Remind me" `⌘ shift H`; body `Follow up on time, every time` or `exactFriendly(triggerAt) [+ " if no reply"]` when the label is truncated.

`updateReminder(reminder)` (`page.js:282617`) rejects times listed in `settings.reminders.overscheduledTimes` (±60 s) with error notification **"You've reached the limit of reminders set at the same time.\nTry setting a reminder for a different time."**; otherwise `_updateDraft({reminder})` and saves. `reminderRemoved(source, manual)` sets `_reminderManuallyRemoved` so Auto Reminders do not re-add.

### 4.6 Natural-language time parser (`TimeSuggest` → `dN.timeSuggest`, `page.js:206790-208060`)

Custom tokenizer + grammar + three interpreters. Not chrono. Options: `{parse_duration:false, skip_prepositions:false, relative_to:null, month_before_day: (locale en-US → true), hide_suffixes:false, default_time:{hours,minutes} (passed from settings, library default 7:00), minute_resolution:1, allow_explicitly_past_dates:false, future_offset: 60_000 ms (TimeSuggest; library default `convertToMillis(5, minutes)` = 5 min), business_days_only}`.

**Pre-processing** (`page.js:206929-206975`): lowercase; `"^[a12]? *$"` → prefix `in `; replacements `12 noon→noon`, `12 midnight→midnight`, `0000/000→midnight`, `q1..q4→qone..qfour`; `tod|toda→today`; `nig|nigh|night|tn→tonight`; any prefix of `after` (except `a`) → `afternoon`; `next mon→next monday`; standalone 3–4 digit numbers `HHMM` → `HH:MM` and that variant is parsed too (its top 2 results are merged in).

**Token vocab** (`dv`, `page.js:206834`): units `minutes mins hours hrs days weeks fortnights months years`; timespan `week month quarter year`; daynames (full + `mon tue(s) wed(s) thu(r/rs) fri sat sun`); monthnames (+ abbreviations with optional `.`, `sept`); quarters `qone..qfour`; `all|full`, `am|pm`, ordinal suffixes `st nd rd th`, `this`, `a|an`, `and|&`, `the`, `next`, `tomorrow|tomorow|tmrw`, `today`, `tonight`, daylight `morning|afternoon|evening|night`, `:`, `of`, `time`, **someday `whenever|meh|shrug`**, slash `/ \ - –`; prepositions `on|this|until|to`, `at|@`, `in|after|for`. Number words `one..twenty`, `ten..hundred`; ordinal words `first..twentieth`; named times `dawn 06:00, breakfast 08:00, midday/noon/lunch 12:00, teatime 15:00, dinner 19:00, dusk 21:00, midnight 24:00`. Hour `1`/`2` alone suggests both `1` and `13` / `2` and `14`; 1–12 also suggests +12. Minutes: empty → `00`,`30`; single digit `n` → `n0`,`n5`. Years: 4-digit within ±10 y, or 2-digit `yy..yy+2`. Timezones: IANA city names (`new_york`, `san_francisco`, `paris`, …), abbreviations (PST, GMT+…).

**Grammar** (`page.js:206985-207160`, confidence in parentheses): relative `in? quantity unit [and quantity unit] [time]` (0.9); `on? next? dayname daylight?` (0.95); `tomorrow daylight?` (1.2); `this? daylight` (0.3); `today` (1); `tonight` (0.8); `at? hour am? today` (1); `next monthname` (0.4); `next quartername` (0.4); `someday` (0.5); `next timespan` (0.9); `in? monthname? year` (0.1); `in? quartername year?` (0.1); absolute `on? dayname? the? day th? slash? of? month slash? year?` (0.5 / 0.05 depending on `month_before_day`), `on? dayname? month slash? day th? slash? year?` (0.05 / 0.5), `on? year slash? month slash? day th?` (0.01). (The alternative `parse_duration:true` grammar at `page.js:207006-207052`, unused by TimeSuggest, lowers the two absolute rules to 0.25 / 0.05 and adds `for? quantity duration_unit` span rules.) Every non-`skip_time_upgrade` rule is also offered with a time prefix `at? hour colon? minute? am?` and suffix `at? hour? colon? minute? am? in? timezone?`.

**Interpreters**:
- *relative*: sums minutes/hours/days(weekdays when business-days)/weeks/fortnights(×0.1 confidence)/months/years from `now`; if no minutes/hours were given the time is set by the TimespanInterpreter (default_time or daylight); formatted `in 3 days` / `in a week` / `in an hour` / `in 2 weekdays` / `in 1 day, 2 hours and 30 minutes`.
- *subsequent*: `next week` → Monday of next week; `next month` → 1st of next month; `next quarter`/`next year` → first day; dayname → next occurrence (strictly after today), `next <dayname>` → the one after (with a 3-day lookback rule); `next <month>` → 1st of that month next year; quarter → `in Q3`; `tomorrow`; `today|tonight`; **someday** → sentinel `d0H`, all-day. If only a time was typed: today if still in the future, else tomorrow (and "tomorrow + 1" if > 24 h away). Formatted `on Monday`, `next Monday`, `tomorrow morning at 8 am`, `tonight at 8 pm`, `today at 3 pm`.
- *absolute*: builds a calendar date; 2-digit years +2000; past dates roll to next year; mismatching day-of-week or impossible day ×0.1; matching ordinal suffix ×12; > 3 days away ×0.8; formatted `on 7th August` / `on August 7th` (per `month_before_day`), with `, 2027` only when the year differs, hide_suffixes drops `th`.

**Time resolution** (`TimespanInterpreter`, `page.js:207760-207990`): daylight → `morning 8`, `afternoon 13`, `evening|night 20`; `tonight` with hour < 6 → next day; `24`/`midnight` → 23:59 (formatted "at midnight"); single-digit hour `< 8` with no am/pm → +12; `pm` adds 12, `am` subtracts; a span `3-4pm` yields a duration; `all day` sets 00:00; timezone token converts and sets `timezoneConverted` + `timezoneMetadata`. Minutes are rounded to `minute_resolution`.

**Scoring & output** (`page.js:207672-207700`): `confidence = interpreter × rule × dateConfidence(date) × tokenConfidence(tokens)` where `dateConfidence` decays with distance (`0.8·e^(−0.08·days)` for < 5 days, slower beyond; past → 1e-5), guessed tokens cost 0.75 and optional 0.9 each; hours outside 7–19 ×0.5; minutes not in `{0,15,30,45,default}` ×0.1; a bare time without a day ×0.1; 4-digit hour ×0.1. Keep results that are in the future, not "am/pm textual overlap", and `confidence > max/3`; dedupe by `formatted` then by `date`; sort by confidence desc; **top 3** (plus up to 2 from the HH:MM variant). Errors are swallowed (Bugsnag) → empty list.

Tips surfaced elsewhere in the app that confirm accepted inputs: `Type "later" to have this message come back later today.` (`page.js:343043`), compose default suggestions `["next week","next month","in 3 months"]` (`page.js:351712`, AI follow-up context).

### 4.7 Creating a thread reminder (`CreateReminderAction`, `page.js:278964`)

1. Metrics `ui.thread_reminder.create {via, open_reminders_count (SH_SNOOZED count), reminder_date}`.
2. For each thread: `Reminder.forThread(thread, triggerAt, keepOnReply)` = `{reminderId: uuidv4, threadId, messageIds: all message ids, keepOnReply, triggerAt ISO, clientCreatedAt ISO}`.
3. `ReminderModifiers.create` → modifier `CREATE_REMINDER` with `createReminder({reminderJson, markDone})` + `refreshSuperhumanData()`; when `markDone` on a Gmail thread also `refreshFromProvider`. Microsoft: a Move modifier Inbox→`SH_ARCHIVED` plus `createReminder({… isMicrosoft:true})`.
4. Local optimistic modify (`bg.js:47940`): `thread.superhumanData.reminder = json`; if `markDone` remove `INBOX` from every message in `messageIds`; if `moveToInbox` add `INBOX`. Persist: `POST /~backend/reminders/create`.
5. `DismissThreadFromView` (thread animates out of the list in SNOOZE mode), then notification **`Reminder set: {date}{ if no reply}.`** with `Undo` (`z`). `{date}` = `exactFriendlyOmitTime` when the time equals the *constant* 08:00 default (`Reminder.isDefaultTime()` compares to `vQk`, not the user setting), else `exactFriendly`. Suffix ` if no reply` unless `keepOnReply`.
6. `localRemindersCreated` counter incremented (non-demo).
7. Undo → `UndoCreateReminderAction`: restores `previousReminder` (re-created with a new id via `copyForUndo`) or cancels the new one; `moveToInbox` = `wasInInbox && markedDone`.

### 4.8 Cancelling (`CancelReminderAction`, `page.js:343846`)

Only threads with `hasTimeReminder()`. Modifier `CANCEL_REMINDER` → local `delete superhumanData.reminder` (+ add `INBOX` if `moveToInbox`), persist `POST /~backend/reminders/cancel`. Notification **"Reminder removed."** / **"Reminders removed."** with `Undo` → `UndoCancelReminderAction` (re-create with new id, `markDone` = was previously done). Metric `log.reminder {log_action: REMOVE, log_element_variant: user_generated | automatic_reminder | auto_generated}`.

### 4.9 Reminder state model (client)

```ts
interface ReminderJson {
  reminderId: string; threadId: string; messageIds: string[];
  triggerAt: string /*ISO*/; keepOnReply: boolean; clientCreatedAt: string;
  isAutomatic?: boolean;            // draft-side auto reminder
  source?: "USER" | "EXTERNAL" | "AI"; // gqd.*  (EXTERNAL = auto reminder by setting, AI = Superhuman AI)
  onDesktop?: boolean;              // reminders created on desktop OS notifications (excluded from "time reminders")
  error?: unknown;                  // backend failure → badge "Reminder couldn't be created"
}
```
Thread (`page.js:244258 _initReminder`): `superhumanData.reminder` is loaded unless (a) the thread already contains the *trigger message* for that reminder, (b) `triggerAt` is older than the trigger message, or (c) `triggerAt < now − 1 day` (`CZt = 864e5`). If `!keepOnReply` and the newest non-me message is **not** in `messageIds`, the reminder is kept as `abortedReminder` (someone replied) instead of `reminder`.

Derived predicates: `hasReminder` (any), `hasTimeReminder` (not onDesktop, no error), `hasAutoReminder` (source AI), `hasReminderError`. List membership (`page.js:243999`): `hasTimeReminder() → SH_SNOOZED`; `isScheduledForFuture({excludeReadOnlySharedDrafts}) || hasOfflineDraft() → SH_SCHEDULED`; `isReminderUnread() → UNREAD`. Sort within Reminders list: `-triggerAt` (soonest first); within Scheduled: `-sendAt` (soonest first). Someday/Never items therefore sit at the bottom.

### 4.10 What happens when a reminder's time arrives

Server-side (inferred from client data shapes): the backend inserts a hidden **trigger message** into the thread with raw fields `superhumanTriggeredReminderId`, `superhumanTriggeredReminderSource`, `superhumanTriggeredReminderLastMessageId`, `superhumanHiddenMessage`, labelled with Gmail label **`[Superhuman]/ru`** ("reminder unread") and re-added to `INBOX`. Client effects:

| Effect | Mechanism | Source |
|---|---|---|
| Thread re-appears in Inbox at the trigger time | `isResortedByReminder()` = last received date equals the trigger message date | `page.js:244881` |
| Unread with **mulberry dot** instead of blue | `isReminderUnread()` → `ThreadStatus-unread ThreadStatus-snooze-unread` | `page.js:324435` |
| Thread-pane marker `Reminder returned` / `Auto reminder returned` (source AI or EXTERNAL) with thumbs-up/down feedback for auto reminders (hidden after submit or after 30 days) | `ReminderReturnedMarkerHoverContainer` | `page.js:323627` |
| Snooze-icon tooltip `Returned: 3 hours ago` | `isTriggeredReminderLatestReminder() && isResortedByReminder()` | `page.js:324137` |
| If a reply arrived first and `!keepOnReply` → tooltip `Removed as {Name} replied`; reminder is dropped | `abortedReminder` / `getReasonReminderAbortedMessage()` | `page.js:244899` |
| First returned **auto** reminder → sidebar nudge "Your first Auto Reminder was returned!" / CTA "Manage Reminder Settings" | `shouldShowAutoReminderReturnedNudge` setting + nudge `autoReminderReturned` | `page.js:326987`, `426673` |
| Backend error → badge `Reminder couldn't be created` (critical colour); `clearReminderError` modifier writes `threads/{id}/reminder = null` | `page.js:356363`, `bg.js:48000` |

No OS/desktop notification is sent by the web client for returned reminders **(unconfirmed — `onDesktop` reminders exist as a separate flag and are excluded from the Reminders list)**. Hint text before returning (snooze tooltip): `Returning: tomorrow at 8:00 AM if no reply` — day word is `today` / `tomorrow` / `{Weekday}` (< 7 days) / `{Mon} {ord}` (short) or `{Month} {ord}` (long, used when the time is the default) / with `, {year}` otherwise; the ` at h:mm TT` part is omitted when `isDefaultTime()`.

### 4.11 Send Later lifecycle

1. On submit with `scheduledFor`, the draft is sent via `POST /~backend/messages/send` with `scheduled_for` (ISO), `abort_on_reply`, `current_message_ids` (ids present at scheduling time, used by the backend to detect new replies), `reminder` (draft reminder JSON or null). Metric `ui.send_later.create {open_scheduled_count, send_date, sent_with_smart_send}`.
2. Message `superhumanData.sendJob = {superhumanId, sendAt, sentAt?, failedAt?, failureReason?, abortOnReply, currentMessageIds, scheduledSendAbortedAt?, failedToPersist?}`. `isScheduledForFuture()` = `sendAt > now + 40 s` (`jqe = 40`).
3. Notification: **"Message scheduled."** (undo window identical to normal send; hovering the toast postpones the real send via `POST /~backend/messages/send/{superhumanId}/postpone {delay}` in 30 s steps for *unscheduled* sends only). Undo → `POST /~backend/messages/send/cancel` → **"Scheduling undone."** Failure → **"Scheduling failed."** Offline → **"Message will schedule when online."**
4. Thread shows in **Scheduled** (`SH_SCHEDULED`, name "Scheduled", slug `scheduled`) sorted soonest first; the badge reads `Schedule: {DateFormat.default}` until the backend persists the job, then `Scheduled: {…}`. `DateFormat.default`: today → `h:mm TT`; this year → `MON D` (uppercase 3-letter month; `D MON` outside en-US); else `M/D/YYYY` (or `D/M/YYYY`).
5. In the thread pane the message header shows `Scheduled: {Weekday}, {Month} {d} {yyyy} at {h}:{mm} {TT} {TZ}` (format `expanded`), tooltip `Message will send at this time` (offline + persisted: `…\nTo change it, you must be online`; offline + unpersisted: `Message will schedule when next online\nIf you go online after this, message will send immediately`). Click → `RecoverDraft` palette: prompt **"Send message"** (or **"Send failed"**), items **"Reschedule"** (only if still scheduled), **"Edit Message"**, **"Discard"**; Reschedule/Edit run `EditSentDraftAction` (cancels the job, re-opens compose with the draft). Offline + persisted click → offline alert of type SCHEDULE.
6. `abort_on_reply` ("if no reply"): if a new message from someone else arrives, the backend sets `scheduledSendAbortedAt`; the draft is then shown with `Unscheduled: {Name} replied` in `#ce9ece`, Send button reverts to "Send", and the thread drops out of Scheduled. Choosing a new time runs `UndoSendAction` first, then re-schedules.
7. The compose keeps a local timer (`_setUnscheduleDraftTimer`) so an open compose whose time passes is unscheduled with the "Selected time has passed…" toast.

### 4.12 Smart Send

- Fetch: `GET /~backend/v3/smartsend.getTimeRange?emails=a@x.com,b@y.com` (valid To + Cc emails) → `{ [email]: Array<{start: ISO, end: ISO}> }`. Client enriches each slot with `randomizedTime` = `start + (floor(11·rand) − 5)` minutes, clamped to `[max(start, now), end]`, and the contact `name`. Errors are swallowed (returned as `{code, detail, error}` and treated as no data).
- `getSmartSendSlotForCurrentTime(slots)`: current slot if `start − 10 min ≤ now < end` (`isCurrent`), else the next future slot, else null. `checkIfHasUpcomingSmartSendWindow` = any `end > now`.
- Refetched when recipients change (`_fetchSmartSendData` with a monotonically increasing fetch id to drop stale responses); `updateSmartSendWindow` sets a timer to flip the button when the window opens/closes.
- Metric `ui.draft_scheduled_with_smart_send {source:"command"}` on pick.

### 4.13 Auto Reminders (compose, `_handleAutomaticReminders`, `page.js:282272`)

Requires flag `reminders.default_triggers` and `settings.reminders.defaultRemindersTrigger === "EXTERNAL"` (the AI option `"AI"` is handled server-side). When the draft has an external contact and is not a note-to-self and has no reminder (and the user has not manually removed one), attach `Reminder.forDraft(now + days [business days] at hour:minute, keepOnReply = triggerCondition === REGARDLESS, isAutomatic = true, clientCreatedAt)` and log `log.default_reminder_added`. If the external recipient is removed and the current reminder `isAutomaticReminder()` it is removed (`reminderRemoved("automatic_no_external_contact")`).

### 4.14 Follow-up FTUE alert after sending (`page.js:279523`)

Once (`settings.hasShownFollowUpReminderHint`), after > 5 local sends, when the just-sent draft has no reminder **and** `_isPastReminderHintReleaseDate()` (account `billing/memberSince` ≥ `2023-08-23T01:00:00Z`, `page.js:279574` — older accounts never see it): alert title **"Follow up on time, every time"**, body `Hit [H] on any email you've sent, and choose a time. If you don't hear back by then, we'll remind you to follow up.`, actions **"Set reminder"** / **"Maybe later"**. While open, the real send is postponed in 10 s steps (`_delayEmailSend(10)` every 5 s, max 12 times); dismissing the alert from the notification also postpones once more by 10 s (`page.js:279616`). (The ordinary undo-toast hover postpone uses `cR.ojm` = **30 s**, `page.js:279949`, and is skipped when `isScheduled`.) Pressing `h` or "Set reminder" opens the Reminder palette (DRAFT mode on the sent draft); on pick → `CreateReminderAction([threadId], triggerAt, {markDone:false, keepOnReply})` + hint `Nice! Next time hit ⌘ shift H before sending, or H on any sent email.` and the Remind button flourishes (`flourish-animate-simple`).

### 4.15 Reminder Settings behaviour (`page.js:330119-330345`)

- Stored under `account.settings.reminders = {days, hour, minute, triggerCondition, defaultRemindersTrigger, businessDaysOnly, overscheduledTimes?}`; defaults `Hu = {days:2, hour:8, minute:0, triggerCondition:"IF_NO_REPLY", defaultRemindersTrigger:"NONE", businessDaysOnly:true}`. Note the dialog default for Weekdays Only is **true** while the picker falls back to **false** when the key is absent (`!!settings.get("reminders/businessDaysOnly")`).
- DaysInput: max 2 digits, numeric only, negative → "1"; TimeInput parses `h:mm AM/PM` (`DateFormat.formatTime`), `Enter` re-formats and re-selects; focus/blur restore canonical value; `Tab` selects next field. First input auto-focused + selected on open.
- Dropdown items `if no reply` / `regardless` (names shown, emails hidden).
- Choosing the AI radio when Superhuman AI isn't fully active shows alert **"Activate Superhuman AI?"** / **"Update Superhuman AI?"** with body `Auto Reminders needs Superhuman AI.` / `Auto Reminders needs the newest version of Superhuman AI.` and buttons **Continue** / **Cancel**.
- Any change with `defaultRemindersTrigger !== NONE` sets `shouldShowAutoReminderReturnedNudge = true`. Metrics `ui.modal {ui_element_variant:"reminder_settings", …}`.
- Opened from: ⌘K "Reminder Settings", Settings sidebar button **"Reminders"**, the nudge CTA.

### 4.16 Edge cases

| Case | Behaviour |
|---|---|
| Multiple threads selected | one reminder per thread; one notification using the first thread's reminder; all dismissed from view |
| Draft threads in selection | Remind Me hidden / palette skipped |
| Bulk "select all" with unloaded threads | `h` shows the BULK_ACTION_REMIND hint instead |
| Reminder time in the past (typed) | parser filters out past dates (`in_future` check with 60 s offset) → no suggestion |
| `someday` / `never` | real reminders at year 2096 / 2128; badge `Remind me: Someday` / `Never`; sideTitle shrug |
| Same-minute collision with too many reminders | `overscheduledTimes` → error toast, reminder not set (compose only) |
| Reminder older than 1 day never triggered (stale data) | ignored on load |
| Microsoft accounts | Reminders list is backend-fetched (`BackendListFetcher`), snooze implemented as move to `SH_ARCHIVED` + reminder |
| Offline schedule | "Message will schedule when online."; header tooltip explains immediate send if the time passes while offline |
| Scheduled time passes while compose is open | local timer unschedules + toast |
| Reply arrives on an "if no reply" scheduled message | backend aborts; UI "Unscheduled: X replied" |
| `isDefaultTime()` | compares to constant 08:00, so a user default of 9:00 still shows the time in notifications/tooltips |

---

## 5. Data & API

### 5.1 Backend endpoints

| Method & path | Body / query | Used by |
|---|---|---|
| `POST /~backend/reminders/create` | `{reminder: ReminderJson, markDone: bool, moveToInbox: bool, poll: true}` | create / undo-cancel |
| `POST /~backend/reminders/cancel` | `{reminderId, threadId, moveToInbox, poll: true}` | cancel / undo-create |
| `GET /~backend/reminders/{threadId}/{reminderId}/job_status` | — | job polling (`reminders.job_status`) |
| `GET /~backend/v3/smartsend.getTimeRange?emails=a,b` | → `{[email]: [{start,end}]}` | Smart Send |
| `POST /~backend/messages/send` | JSON incl. `scheduled_for`, `abort_on_reply`, `current_message_ids`, `reminder`, `superhuman_id`, `thread_id`, `message_id`, `headers`, `attachments`, … | send / schedule |
| `POST /~backend/messages/send/cancel` | `{draft_message_id, draft_thread_id, superhuman_id, rfc822_id}` | undo send / unschedule |
| `POST /~backend/messages/send/{superhumanId}/postpone` | `{delay}` | hover-to-delay |
| `POST /~backend/v3/autoDrafts.previewEAScheduling` | AI only — out of scope | |

All are also mirrored in the background worker (`bg.js:53235-53280`, `54641`).

### 5.2 Local storage / settings keys

| Key | Where | Shape |
|---|---|---|
| `thread.superhumanData.reminder` | thread metadata (SQLite `superhuman_data`) | `ReminderJson` |
| `message.superhumanData.sendJob` | message metadata | `{superhumanId, sendAt, sentAt, failedAt, failureReason, abortOnReply, currentMessageIds, scheduledSendAbortedAt, failedToPersist}` |
| message raw | provider message | `superhumanTriggeredReminderId`, `superhumanTriggeredReminderSource`, `superhumanTriggeredReminderLastMessageId`, `superhumanHiddenMessage` |
| Gmail labels | provider | `[Superhuman]/ru` (reminder-unread), `[Superhuman]/Is Snoozed`, `[Superhuman]/Muted`, parent `[Superhuman]` |
| Virtual lists | `Ge7` | `SH_SNOOZED {slug:"reminders", name:"Reminders"}`, `SH_SCHEDULED {slug:"scheduled", name:"Scheduled"}`; both excluded from label pickers, bulk actions and "move to" |
| `account.settings.reminders` | `{days, hour, minute, triggerCondition: IF_NO_REPLY|REGARDLESS, defaultRemindersTrigger: NONE|EXTERNAL|AI, businessDaysOnly, overscheduledTimes: ISO[]}` | |
| `account.settings.previousReminder` | `{suggestion:{title,time}, dropdown:{value: IF_NO_REPLY|KEEP_ON_REPLY}}` | |
| `account.settings.previousSchedule` | `{title, time ISO, …suggestion}` | |
| `account.settings.hasShownFollowUpReminderHint`, `shouldShowAutoReminderReturnedNudge` | booleans | |
| `userSettings.sendAndDone` | affects "Send & Done" label logic | |
| viewState tree `localRemindersCreated` | counter | |
| `localStorage "{email}:autoReminderFeedback"` | `{ "threadId/reminderId": {submittedAt} }` (30-day TTL) | |
| Feature flags | `reminders.default_triggers`, `smart_send` | |

### 5.3 Draft fields

`draft.reminder: Reminder | null`, `draft.scheduledFor: Date | null`, `draft.abortOnReply: bool | undefined`, `draft.schedulingDetails: {scheduledSendTime, smartSendSuggestedTimeSlot}`, `draft.scheduledSmartSendRecipient: email`, `draft.overrideUnschedule: bool`.

---

## 6. Strings (exact)

| Context | String |
|---|---|
| Palette prompts | `Remind me` · `Send later` · `Send message` · `Send failed` |
| Placeholder | `Try: 8 am, 3 days, aug 7` |
| Dropdown | `if no reply` · `regardless` |
| Snooze suggestions | `last used` · `tomorrow` · `next week` · `this weekend` · `next weekend` · `someday` · `never` · hidden: `forever` · `a few hours` · `later today` · `later` |
| Reminder suggestions | `in 2 days` / `in 1 day` / `in 3 weekdays` · `tomorrow` · `on Monday` · `this weekend` / `next weekend` |
| Send Later suggestions | `Smart Send` · `last used` · `this morning` · `this afternoon` · `tomorrow morning` · `tomorrow afternoon` · `Monday morning` · hidden: `a few hours` · `later today` · `later` · `now` · `immediately` |
| Side titles | `Send now` · `¯\_(ツ)_/¯` · `Someday` · `Never` |
| Footers | `Remove Reminder` · `Remove Reminder & Move to Inbox` · `Unschedule` |
| RecoverDraft items | `Reschedule` · `Edit Message` · `Discard` |
| Commands | `Remind Me` · `Remove Reminder` · `Remove Reminders` · `Send Later` · `Reminder Settings` · aliases `Snooze`, `Boomerang`, `Add Reminder`, `Schedule`, `Delayed Send`, `Delay Send`, `Smart Send`, `Remind Me Settings`, `Snooze Settings`, `Remind Settings`, `Auto Reminders` |
| Notifications | `Reminder set: {date}.` / `Reminder set: {date} if no reply.` · `Reminder removed.` · `Reminders removed.` · `Message scheduled.` · `Scheduling undone.` · `Scheduling failed.` · `Message will schedule when online.` · `Failed to revert unscheduled send` (UndoSendAction error) · `Selected time has passed. Please pick a new time to send.` · `You've reached the limit of reminders set at the same time.\nTry setting a reminder for a different time.` · `Feedback sent!` · `Undo` |
| Thread-list badges | `Remind me: {date}` · `Auto Reminder: {date}` · `Scheduled: {date}` · `Schedule: {date}` · `Reminder couldn't be created` · `Send: when online` |
| Thread-pane | `Scheduled: {date}` · `Reminder returned` · `Auto reminder returned` · tooltip `Remind Me` / `Auto Reminder` · `Returning: {when}{ if no reply}` · `Returned: {relative}` · `Removed as {Name} replied` · `Message will send at this time` · `To change it, you must be online` · `Message will schedule when next online` · `If you go online after this, message will send immediately` |
| Compose buttons | `Send later` · `Send: {date}` · `Smart Send` · `Unscheduled: {Name} replied` · `Remind me` (`Remind` + ` me`) · `Remind: {date}` · ` if no reply` · `…` · `Schedule` · `Schedule anyway` · `Add To, Cc, Bcc, Subject…` |
| Compose tooltips | `Remind me` ⌘⇧H · `Follow up on time, every time` · `Send later` ⌘⇧L · `Send at the perfect moment` · `Send when {First} is most likely to open` |
| Hints | `Next time, hit H to set a Reminder instantly!` · `Hit ⌘ shift H to toggle this reminder setting!` · `Next time, hit G then H to go to Reminders instantly!` · `Nice! Next time hit ⌘ shift H before sending, or H on any sent email.` · `You cannot set a reminder on conversations that have not loaded. Please clear your selection and try again.` · `Type "later" to have this message come back later today.` |
| FTUE alert | title `Follow up on time, every time` · body `Hit H on any email you've sent, and choose a time. If you don't hear back by then, we'll remind you to follow up.` · `Set reminder` · `Maybe later` |
| Settings dialog | `Reminders` · `Default Reminder` · `For Auto Reminders and when no date or time is specified, remind me:` · `in` · `days` · `at` · `Automatic Reminders` · `Add your reminder to all drafts with external recipients.` · `Auto Reminders` · `Automatically add your default reminder to these messages:` · `All messages that need a follow-up` · `All messages with an external recipient` · `No messages` · `Weekdays Only` · `When reminders are set as a number of days, count weekdays only.` · `With this option enabled, a reminder set for 2 days on Friday will return on Tuesday.` · `Use weekdays only` · `Activate Superhuman AI?` · `Update Superhuman AI?` · `Auto Reminders needs Superhuman AI.` · `Auto Reminders needs the newest version of Superhuman AI.` · `Continue` · `Cancel` |
| Nudge | `Your first Auto Reminder was returned!` · `Manage Reminder Settings` |
| Lists | `Reminders` (slug `reminders`) · `Scheduled` (slug `scheduled`) · split description `Reminders that are ready to follow up` |
| Auto-reminder feedback options | `The message didn't need a follow-up` · `The message didn't need a follow-up because the action items were completed elsewhere (e.g. a meeting was booked)` · `The reminder came too early` · `What issues did you notice with the Auto Reminder?` · `Share feedback on Auto Reminder` |
| Look-alike strings in `ui_strings.txt` that belong to **other** subsystems | `No reply` (= `SH_NO_REPLY` list filter, `shift+R`, `page.js:352022`) · `Set a reminder` (AI-triage feedback action option, `page.js:370696`) · `Remind to accept invite` (calendar) · `Schedule 15 mins for a quick task` (AI prompt) · `Expand / collapse Message header` (`shift+h`) · onboarding copy `Use Remind Me to prioritize what you need to do right now.` / `Auto Reminders return on any messages you send that need follow-ups.` / `When the reminder comes back, Superhuman Mail will draft a follow up for you.` |

---

## 7. Implementation notes for the clone

1. **One Reminder type, three entry points.** Implement `Reminder` exactly as in §4.9 and a single `ReminderPalette` component parameterised by `mode: "SNOOZE" | "REMINDER" | "DRAFT"`. Snooze = reminder + archive. Keep the sentinel constants `SOMEDAY = 4e12`, `NEVER = 5e12` so formatting (`Someday`/`Never`) and sorting behave identically.
2. **Reuse the generic Command overlay** (680 px, dark surface, 36 px gutters, 60 px rows, 10-row cap). The only mode-specific CSS is `.Command-SNOOZE .Command-suggestions { max-height: 224px }` (five rows fit without scrolling). Add the right-aligned `Dropdown` as a flex child *before* the input inside a `row-reverse` container.
3. **Parser**: port the grammar in §4.6 rather than pulling in chrono — the formatted titles ("in 3 days", "on Monday", "tomorrow morning at 8 am") are part of the UI and must match. Minimum viable subset: `in N unit`, `tomorrow|today|tonight [daylight]`, `[next] dayname [daylight]`, `next week|month|quarter|year`, `monthname day [year]` / `day monthname`, `M/D[/Y]`, `at`/bare times with am/pm, named times, `someday|whenever|meh|shrug`, `later`, `forever`. Return top-3 in-future results, deduped by date, sorted by confidence; always put parser results above the preset list.
4. **Default time** comes from `settings.reminders.{hour,minute}` (08:00) for both reminders and Send Later presets; Send Later afternoon presets are 13:00; "a few hours" = now+4 h rounded down to the hour.
5. **Dropdown semantics**: `keepOnReply` for reminders (`regardless` = true), `abortOnReply` for Send Later (`if no reply` = true). Default from `settings.reminders.triggerCondition` (reminders) and `IF_NO_REPLY` (Send Later, replies only). `mod+shift+h` / `mod+shift+l` cycle it while the palette is open; flash the button for 50 ms.
6. **Optimistic local state**: on create, write `thread.superhumanData.reminder`, strip `INBOX` from the listed messages (snooze), dismiss from the current list with the standard thread-dismiss animation, show the toast with `Undo` bound to `z`. On cancel, delete the reminder and optionally re-add `INBOX`.
7. **Returning**: the clone's own scheduler should, at `triggerAt`, (a) if `!keepOnReply` and a non-me message newer than `messageIds` exists → drop the reminder; else (b) inject a hidden trigger message dated `triggerAt`, re-add `INBOX`, mark the thread "reminder-unread" so the list shows the mulberry dot and the "Reminder returned" marker renders above the latest message. Suppress stale triggers older than 24 h.
8. **Lists**: `Reminders` and `Scheduled` are virtual lists computed from thread state (not labels the user can apply). Sort both soonest-first. Exclude them from label menus and bulk actions. `g h` navigates to Reminders; there is no `g` shortcut for Scheduled.
9. **Thread-list badge**: swap the normal date for the reminder/scheduled text in the same `.ThreadListItem-datetime` slot, bold, mulberry accent, `margin-left 6px`, `white-space: pre`. Error state uses the critical colour.
10. **Send Later**: store `scheduledFor`/`abortOnReply` on the draft, change the primary button to "Schedule", show "Send: {date}" on the secondary button in the accent-less `.6` colour, and run the local past-time timer. Clicking a scheduled message header opens the Reschedule/Edit/Discard mini-palette. If Smart Send is not implemented, omit the `Smart Send` rows and the flourish animation; keep the `.secondary`/`.6` colour logic.
11. **Responsive labels**: implement `_getFormatForWidth` thresholds (480/600/620/641 px of the action pane) so "Remind: …" and "Send: …" degrade to `{Dow}…` / `{Mon} {d}…` rather than wrapping.
12. **Settings**: persist the `reminders` object; the dialog's "Weekdays Only" default is `true` but the palette must read the raw setting (absent → false) to stay 1:1.

---

## 8. Open questions

1. ~~**Fuzzy matcher (`pU`)**~~ **Resolved.** `pU` = webpack module **19102** (`page.js:60388`) = the `command-score` package (cmdk's `commandScore(string, abbreviation)`): both strings are lower-cased and `[\s-]` → space; the abbreviation must be a subsequence of the string; a full consumption scores **1** (exact) or **0.99** (prefix/subsequence); each matched character multiplies by **×1** when contiguous, **×0.8** when it follows a special char `\ / _ + . # " @ [ ( { &`, **×0.9** after a space/hyphen word boundary, otherwise **×0.3** for a gap (and ×0.999 per skipped char / word when not at the start), **×0.9999** for a case mismatch; a transposition/skip path contributes ×0.1 of the sub-score. Result 0 = no match. Preset filtering keeps `score > 0`, and the list is *not* re-sorted by score (presets keep their fixed order; parser results precede them).
2. **Exact row-dismiss animation** when snoozing from the list is owned by `DismissThreadFromView` (thread-list spec), not captured here.
3. **Desktop notifications on reminder return** — confirmed that nothing in page.js/background.js creates an `onDesktop` reminder: the only references are the accessor `Reminder.isOnDesktop()` (`page.js:131919`) and `Thread.hasTimeReminder()` excluding them (`page.js:244570`). They are created by other clients (mobile/desktop OS reminders) and merely tolerated here. Still unknown: whether/how the server pushes OS notifications.
4. ~~**`job_status` polling cadence**~~ **Resolved (dead code).** `reminderJobStatus()` is defined in both API clients (`page.js:150063`, `bg.js:53278`) but has **no callers** in either bundle; the client relies on `poll: true` in the create/cancel bodies (server-side wait) plus `refreshSuperhumanData()`. Server semantics of `poll` remain unknown.
5. ~~**Reminder icon asset**~~ **Resolved.** `S_.z` = export `z` of module 44809 (`page.js:180257`) = icon **`Clock`** (`data-icon="Clock"`, 20×20 viewBox, `fill: var(--origin-color-icon-base-default)`), rendered through `MigratedIcon` at 16×16 in the thread-action bar and 20×20 in the palette header. `UL` (`page.js:323760`) = icon **`ClockSnooze`** (20×20; clock dial + a "Z" glyph path `m16.9 12.801-2.943 3.618H17v1.386h-4.914V16.51l2.88-3.618h-2.88v-1.386H16.9z`), rendered 18×18 when `isSnoozed`. Legacy fallbacks: `Icons.DEPRECATED_threadActionsRemind(isSnoozed)` (thread actions) and webpack asset 12006 (palette). Exact path data is in the icon spec.
6. **Smart Send slot semantics** (what the backend considers a "likely to open" window) are server-side; only the 10-minute early-start grace and ±5-minute randomisation are client-visible.
7. **AI "All messages that need a follow-up"** auto-reminders are created server-side; the client only renders them (`source: "AI"`, "Auto Reminder:" badge, feedback thumbs).
8. ~~Scheduled list empty-state copy~~ **Resolved (none).** `getDescription()` (`page.js:338925-338945`) has an `isReminders()` branch ("Reminders that are ready to follow up") but no `isScheduled()` branch, and no Scheduled-specific empty-state literal exists in the bundle; the list uses the generic empty-state of the thread-list spec.

---

## Review log

Skeptical re-verification against `pretty/web_38dcdc18d91b0a52a609.page.js`, `pretty/web_style.page.css`, `pretty/web_38dcdc18d91b0a52a609.background.js` and `index/{css_classes,ui_strings,key_combos}.txt` (2026-11-23).

### Claims checked (46) — all located in source

| # | Claim | Anchor | Result |
|---|---|---|---|
| 1 | `.Command` z-index 3004, color #fafafa, flex/center | css:143988 | ✓ |
| 2 | `.Command-inner` 680px, `top calc(50% − 199px)`, padding-top 16px, legacy bg #1a1a1a / #686d77, two shadow sets | css:144025-144076 | ✓ |
| 3 | `.Command-header` margin 0 36px / padding-bottom 16px; header-text opacity .7, margin-left 33px, top 3px; icon 20×20 top 1px | css:144078-144147 | ✓ |
| 4 | `.Command-input-container` row-reverse, 32px, margin 24px 0 | css:144148 | ✓ |
| 5 | `.Command-input-inner-container` inset 3px purple-30 (legacy #aeb1dd), padding 0 36px | css:144167-144190 | ✓ |
| 6 | `.Command-input` 21/28 Operator Mono, supersans 21/32, placeholder hsla(.3), selection rgba(114,192,234,.996), gradientText | css:144190-144280 | ✓ |
| 7 | `.Command-suggestions` 244px; `.Command-SNOOZE` 224px | css:144294-144301 | ✓ |
| 8 | `.Command-item` 60px / 20px 36px / −8px / hsla(.5); active .9 + bg .1; inert | css:144303-144370 | ✓ |
| 9 | `.Command-item-sideTitle` 14/20, margin-left 32px, white-space pre | css:144663-144720 | ✓ |
| 10 | `.Command-item-meta-left` 20×20, margin-right 13px, top 1.5px; description `flex 1 99999999999 auto` | css:144560-144604 | ✓ |
| 11 | Footer: break 1px/36px/#fff .1; item 52px / 19px 36px 20px | css:144748-144765 | ✓ |
| 12 | `.Dropdown` top 10px z 2; margin-right 36px; button opacity .5; arrow 7px/6px/−5px; menu bg #fff 8px 0 / 8px; highlighted #e4e4e4; focus underline border-base-active | css:143734-143945 | ✓ |
| 13 | `Dropdown.cycle()` flashes for 50 ms | page.js:343231-343243 | ✓ |
| 14 | `.ThreadListItem-datetime` 52px, 12/16, .017em, legacy rgba(0,0,0,.5); snoozed/scheduled #ce9ece bolder margin-left 6px | css:152709-152805 | ✓ |
| 15 | Snooze unread dot fill #CE9ECE; high-contrast ring stroke #C388C3 | css:116380, 116582 | ✓ |
| 16 | `.ThreadActions-icon-snooze.isSnoozed` legacy #e0bfe0, hover #cd7acf; `.Tooltip-reminder-status` margin-top 4px | css:116255-116300 | ✓ |
| 17 | Icon 16×16 normal / 18×18 snoozed; aria "Remind Me" / "Auto Reminder" | page.js:324319-324328 | ✓ |
| 18 | `--origin-color-actions-reminder-default` = mulberry-40 = #bf6193, hover mulberry-60 = #8d3d62 | css:1591, 8070, 8119 | ✓ (plus legacy-origin override, see gaps) |
| 19 | `.MessagePane-datetime.isScheduled` #ce9ece → token, bold, letter-spacing 0 | css:113427 | ✓ |
| 20 | `.ThreadShareMarker` 4px 2rem / −8px / 20px; body 14/16 600 rgba(0,0,0,.4) | css:110307-110400 | ✓ |
| 21 | `.ScheduledReplyIndicator` content max-height 158px, padding 5/3, margin −4px | css:112258-112345 | ✓ |
| 22 | Reminder Settings CSS: header 700/6px, subheader .55/12px, options `−3px 1px 1px 1px`, checkbox 2px, `+hr` 3/14 | css:38700-38830 | ✓ |
| 23 | `.ComposeForm-submit-text:focus` 2px border-base-active (legacy #aeb1dd); `.isUnscheduledSend #ce9ece`; `.smartSendText .35` | css:31080, 31814, 31834 | ✓ |
| 24 | Sentinels `d0H` 4e12 / `tmp` 5e12; `vQk` {2,8,0}; `kiM` {8,0}; `jqe` 40; `CZt` 864e5 | page.js:127442-127458, 126983-127158 | ✓ |
| 25 | Snooze palette `shortcut: "h mod+shift+h"`, `shouldSkip` (exact selection, no editable/shared drafts) | page.js:353139-353146 | ✓ |
| 26 | Compose `mod+shift+h` "Remind Me" (score 98, aliases) and `mod+shift+l` "Send Later" (score 99, aliases + "Smart Send") | page.js:281482-281500 | ✓ |
| 27 | In-palette `mod+shift+h` / `mod+shift+l` cycle the dropdown for Reminder/Snooze vs Schedule | page.js:343327-343334 | ✓ |
| 28 | SNOOZE defaults (tomorrow, next week, weekend, someday, never) and REMINDER/DRAFT sharing one case (`case YP: case Yx:`) | page.js:352534-352575 | ✓ |
| 29 | Hidden suggestions forever / a few hours / later today→later | page.js:352577-352588 | ✓ |
| 30 | Send Later defaults (hour < 4, Monday unless Sunday, last used, Smart Send prepended; now/immediately when scheduled) | page.js:351082-351160 | ✓ |
| 31 | Send Later dropdown `YI` = [regardless, if no reply], initial IF_NO_REPLY; footer "Unschedule" | page.js:350993, 351173 | ✓ |
| 32 | `getDropdown` option order flips when setting is REGARDLESS | page.js:352446-352466 | ✓ |
| 33 | "Reminder set: …" uses `exactFriendlyOmitTime` when `isDefaultTime()` (compares to `vQk`) | page.js:279014, 131928 | ✓ |
| 34 | Toasts: "Reminder(s) removed.", "Message scheduled.", "Scheduling undone.", "Scheduling failed.", "Message will schedule when online." | page.js:343882, 279955-279962, 270629 | ✓ |
| 35 | Hints "Next time, hit H to set a Reminder instantly!", "Hit ⌘ shift H to toggle…", "Next time, hit G then H to go to Reminders instantly!" (all built from key arrays) | page.js:206405, 206419, 206465 | ✓ |
| 36 | FTUE alert: > 5 sends, body/title/actions, 10 s postponement every 5 s ×12, `h` key | page.js:279523-279560 | ✓ |
| 37 | Endpoints `/~backend/reminders/create|cancel`, `/{threadId}/{reminderId}/job_status`, `/v3/smartsend.getTimeRange`, `/messages/send/cancel`, `/send/{id}/postpone`; bodies include `poll: true` | page.js:149998-151435, bg.js:53209-54646 | ✓ |
| 38 | Smart Send: −10 min grace; `randomizedTime = start + (floor(11·rand) − 5) min`, clamped to [max(start, now), end] | page.js:275223, 275251-275258 | ✓ |
| 39 | `_initReminder` rules (trigger message / older than trigger / older than 1 day; abortedReminder) | page.js:244258-244271 | ✓ |
| 40 | `_getFormatForWidth` thresholds 480/600/620/641 (and 99999) | page.js:276212 | ✓ |
| 41 | `_setUnscheduleDraftTimer` skips `setTimeout` when delay > 0x7fffffff | page.js:283197-283207 | ✓ |
| 42 | Suggestion list capped at 10 until `showAllSuggestions` | page.js:343518 | ✓ |
| 43 | `Hu` dialog defaults incl. `businessDaysOnly: true` | page.js:330108-330118 | ✓ |
| 44 | Badge strings "Remind me:", "Auto Reminder:", "Scheduled:"/"Schedule:" (persisted vs not), "Reminder couldn't be created", "Send: when online" | page.js:356360-356368 | ✓ |
| 45 | Grammar confidences (0.9 / 0.95 / 0.3 / 1 / 1.2 / 0.8 / 0.4 / 0.5 / 0.1 / 0.5↔0.05 / 0.01); `future_offset` 6e4; library default_time 7:00 | page.js:206990-207160, 208027 | ✓ |
| 46 | DateFormat `exactFriendlyCompact`, `timeSuggestor`, `expanded`, `exactFriendlyOmitTime` | page.js:137692-137710 | ✓ |

### Corrections made (3 wrong/imprecise values fixed in place)

1. §4.5 `Pv` was `{MOST_COMPACT:1150}`; source is `{MOST_COMPACT:1150, COMPACT:99999}` (`page.js:275530`).
2. §2.6 / §3.9 the "Reminder returned" marker tree omitted its right-hand `span.ThreadShareMarker-datetime > DateTime` (returned time) and the `Feedback.auto-reminder-feedback` element with its positive/negative handlers (`page.js:323627-323660`).
3. §3.1 the accent token is `#bf6193` in the current light/dark themes, but the `.Theme-legacy-origin` light/dark blocks (`css:8326`, `css:9186`) redefine `--origin-color-actions-reminder-default` as `#ce9ece`; the row now says so. (Also tightened: `.Command-item-title`, `.Dropdown-button`, `.Dropdown-menu-item-text` use `letter-spacing -0.01em` at 1dppx; §4.6 now notes the unused `parse_duration` grammar variant with 0.25 absolute confidences and the library's 5-minute default `future_offset`.)

### Gaps filled

- §3.2b: all `Command-*` classes from `css_classes.txt` that the spec had not covered — `Command-font-supersans(-mono)` (LD flag `COMMAND_K_FONT`), `Command-item-tick`, `Command-icon-background`, `Command-item-profile-icon-wrapper`, `Command-highlight-shortcuts`, `Command-tutorial-background/-welcome/-tooltip(-body/-footer)`, `Command-input-text-hint`, `Command-body`, `Command-input-text-wrapper`, `CommandController` — with styles and roles; `Dropdown-role` identified as a `GenericDropdown` class, not this `Dropdown`.
- §3.7: `.ComposeForm-actionPane.has-both-dates` (reminder + schedule set) and its container query on `.ComposeForm-actionPane-spacer`; `.ComposeForm-submit-wrapper-in` (Send & Done, not reminder-specific); `.ComposeForm-actionPane-icons-spacer`.
- §3.9: `.ThreadShareMarker-datetime` styles; `.ThreadShareMarker-show-trashed-message` flagged as unrelated.
- §3.10: `.Dialog-selected-label`, the CSS-only `.Dialog-selected-label-heading`, `.Dialog-automatic-reminders-text`, `.animate-auto-drafts`, dialog `hr`, and the full `DropdownSelector-*` family as styled inside `.Dialog-reminder-settings` (`DropdownSelector-dialog`, `-button`, `-default-value`, `-dropdown-button`, `-left-icon`, `-button-show-carrot`).
- §3.11: legacy carbon header colour `#989da2`.
- §3.12 (new): `Nudge-default-reminders` CSS and the fact that the class is shared by seats-fill / IZW nudges; nudge display condition.
- §2.1: header icon identified (`Clock`, module 44809); font-variant class origin.
- §2.7: DropdownSelector DOM inside the settings dialog.
- §4.1: `supportsSentDraftThreads`, compose "Remove Reminder" score 95/showIf, `shift+h` disambiguated (message-header toggle from `key_combos.txt`).
- §4.4 / §6: "Failed to revert unscheduled send" error string (UndoSendAction).
- §4.14: `_isPastReminderHintReleaseDate` gate (memberSince ≥ 2023-08-23T01:00Z), extra 10 s postpone on dismiss, and the 30 s (`cR.ojm`) hover-postpone step for non-scheduled sends.
- §6: look-alike strings from `ui_strings.txt` that belong to other subsystems ("No reply", "Set a reminder", "Remind to accept invite", onboarding copy).
- §8: Q1 (fuzzy matcher = `command-score`, with its multipliers), Q4 (`job_status` has no callers), Q5 (icons `Clock` / `ClockSnooze`), Q8 (no Scheduled description/empty-state copy) resolved; Q3 narrowed (no `onDesktop` creation path in either bundle).

### Remaining open questions

1. Server behaviour of `poll: true` on `/reminders/create|cancel` and whether/how OS notifications are pushed when a reminder returns (Q3/Q4 residue).
2. Smart Send slot semantics (Q6) and AI auto-reminder creation (Q7) are server-side.
3. Row-dismiss animation for snoozing from the list is owned by `DismissThreadFromView` (thread-list spec, Q2).
4. The legacy `.Command-header-icon` background SVG (`css:144136`) is a generic palette glyph; the exact legacy PNG for asset 12006 was not extracted.
5. Exact SVG path data for `Clock` (module 44809) should be copied from the icon spec; only `ClockSnooze`'s "Z" path is quoted here.
