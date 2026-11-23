# 11 — Calendar (See Your Week / Day, Event Details, Create & Edit Event, Invites, Availability, Settings)

Source of truth: `pretty/web_38dcdc18d91b0a52a609.page.js` (React), `pretty/web_style.page.css`, `pretty/web_38dcdc18d91b0a52a609.background.js` (sync worker), `pretty/web_38dcdc18d91b0a52a609.sqlite_worker.js`. All values below are copied from source unless marked **(unconfirmed)**. Theme columns: "light" = `.Theme-light` (snow origin tokens), "dark" = `.Theme-dark` (carbon origin tokens); legacy `.Theme-snow:not(.Theme-light)` / `.Theme-carbon:not(.Theme-dark)` hexes are listed only as fallbacks. Fonts: `SuperMailSans` (origin themes) falling back to `"Superhuman Adelle"`; every text rule has `-webkit-font-smoothing: antialiased` and a `@media(max-resolution:1dppx)` bump of `+1px` font-size (letter-spacing `.005em` for ≤12px, `0` for 14/16px).

---

## 1. Purpose & scope

The calendar subsystem renders the user's Google / Microsoft calendars inside the mail client:

| Surface | Component | Where it lives |
|---|---|---|
| Week view ("See Your Week", SYW) | `SeeYourWeekPage` → `SYWCreateEventPage` | Full-screen fixed layer over the mail UI (`Layer target="see-your-week"`) |
| Day view ("See Your Day", SYD) | `SidebarCalendar` | Right pane of the mail view (`rightPane.calendarDate`) |
| Event popover | `EventDetails` (inside `SYWPopup`) | Tethered to an event block |
| Create / edit event | `CalendarCreateEvent` (inside `CalendarEventEditorModal` in SYW, or `.sidebar` variant in SYD) | Popover in SYW; full-height right pane in SYD |
| Share availability (one-off) | `ShareAvailabilityPage` + `SYWSidebarShareAvailability` | Replaces SYW sidebar |
| Booking pages (recurring availability) | `SYWSidebarRecurringAvailability` | Replaces SYW sidebar |
| Meet With / Find Time | `MeetWith` section + `SeeYourWeekFindTimeMeetWith` | SYW sidebar + grid overlay |
| Invite card in email | `CalendarInvite` | Message pane |
| Settings | `CalendarSettings` dialog, `SchedulingSettings` dialog | Dialog layer |

Out of scope here: AI "Instant Event" streaming (`instantEvent`, `AIAgentCreateEvent`), notifications for upcoming meetings, the Electron shell.

### 1.1 State machine (Baobab tree)

| Path | Values | Meaning |
|---|---|---|
| `calendarMode` | `DEFAULT` \| `CREATE` \| `EDIT` \| `AVAILABILITY` \| `RECURRING_AVAILABILITY` \| `MEET_WITH_FIND_TIME` | Global interaction mode |
| `seeYourWeek.activeDate` | Date \| null | SYW is open iff non-null (and bootstrap done) |
| `seeYourWeek.renderMode` | `CREATE_EVENT` \| `SHARE_AVAILABILITY` | Which page body to render |
| `seeYourWeek.previousFocusRegion`, `seeYourWeek.source`, `seeYourWeek.wasClosed` | | Restore focus on close |
| `rightPane.calendarDate` | ISO date \| undefined | SYD open iff set |
| `isCreatingEvent` | bool | Create form open (also persisted in sessionStorage `IS_CREATING_EVENT`) |
| `sywCreateEventData` / `editEventData` | event draft (see §5.3) | Draft for CREATE / EDIT |
| `calendar.tooltipEvent` | event | Event whose `EventDetails` popover is open |
| `calendar.cache[yyyy-MM-dd]` | CalendarEvent[] | Loaded events by day |
| `calendar.list`, `calendar.enabledCalendars`, `calendar.writableCalendars`, `calendar.colorMap`, `calendar.authLoading[email]` | | Calendars on disk / shown / writable |
| `calendar.meetWith.{attendees, attendeeCalendars, findTime.meetingDuration, initializedCCE}` | | Meet With state |
| `attendeeCalendars.{calendars[email], expandedCalendar}` | | Guest availability columns for CREATE/EDIT |
| `shareAvailability.{mode, actionableMessage, attendeeCalendars}` | mode `link` \| `plainText` | Share-availability state |
| `calendar.recurringAvailability.externalId` | | Editing an existing booking page |
| `calendarEventToDelete` | `{event, provider, isRecurring}` | Feeds `DeleteCalendarEvent-Dialog` |
| `userSettings.calendar.*` | see §5.5 | Persisted settings |

---

## 2. Component / DOM tree with class names

### 2.1 SeeYourWeekPage (full screen)

```
Layer[target=see-your-week]
└ FocusRegion.SeeYourWeekPage (.isStatusBarVisible, .leftPaneVisible)
  └ div.SYWCreateEventPage.SeeYourWeekPage-calendar-container      (DEFAULT / CREATE / EDIT / MEET_WITH_FIND_TIME)
    │  or div.ShareAvailabilityPage.SeeYourWeekPage-calendar-container (AVAILABILITY / RECURRING_AVAILABILITY)
    ├ div.SeeYourWeekPage-calendar-content
    │ ├ section.SeeYourWeekTopBar-container
    │ │ └ div.SeeYourWeekTopBar-heading
    │ │   ├ HoverTrigger.todayHoverTrigger > button.SeeYourWeekTopBar-button "Today"   (or origin Button.SeeYourWeekTopBar-origin-button variant=secondary size=small when flag CREATE_EVENT_BUTTON)
    │ │   ├ span.SeeYourWeekTopBar-navigation
    │ │   │ ├ button.SeeYourWeekTopBar-navigation-chevron.left  [aria-label="View previous week"] (icon leftChevronLarge, size small)
    │ │   │ └ button.SeeYourWeekTopBar-navigation-chevron       [aria-label="View next week"]
    │ │   ├ h2.SeeYourWeekTopBar-date  (e.g. "November 2025", "Nov – Dec 2025", "Dec 2025 – Jan 2026")
    │ │   └ HoverTrigger.CreateEventHoverTrigger > Button.SeeYourWeekTopBar-origin-button iconStart=plus text="Create"  (flag CREATE_EVENT_BUTTON)
    │ └ div.SYWCalendar (.eventDetailsOpen .findTimeMode .createOrEditEventOpen .withAdditionalTimezones .withMinuteOffset)
    │   ├ div.SYWCalendar-headers
    │   │ ├ div.SYWCalendar-timezones > (button|div).SYWCalendar-timezone-text ×N  (secondary tz first, local last; button has aria-label "Timezone settings")
    │   │ └ div.SYWCalendar-hidden-horizontal-scroll-container
    │   │   ├ div.SYWCalendar-weekday-header-container > div.SYWWeekdayHeader ×7(or 5) > div.SYWWeekdayHeader-day > div.SYWWeekdayHeader-day-title(.today) "Mon 24"
    │   │   └ div(.is-dragging) > SimpleBar.SYWWeekdayHeader-all-day-events.max-event-count-{1|2|3}.allDay(.has-pointer)
    │   │       └ div.SYWWeekdayHeader-events-container
    │   │          ├ div.SYWWeekdayHeader-row-container(.EventBeingEdited) ×rows > div.SYWWeekdayHeader-all-day-event[style.width=%] > CalendarEventBlock…
    │   │          └ (attendee mode) div.SYWWeekdayHeader-row-container > div.SYWWeekdayHeader-attendee-all-day-container ×7 > div.CalendarDay-attendee-all-day-calendar(.collapsed) …
    │   └ div.SYWCalendar-bodies
    │     ├ div.SYWTimeAxis > div.SYWTimeAxis-time-block ×96 > div.SYWTimeAxis-text(.addEvent) ("9 am", "2:30 pm")
    │     └ SimpleBar.SYWCalendar-visible-scroll-container
    │       └ div.SYWCalendar-weekday-body-container.day
    │         ├ div.SYWCalendarDay ×days  (ClickAndDrag host)
    │         │ ├ div.SYWCalendarDay-time-blocks > div.SYWCalendarDay-time-block(.disabled) ×24
    │         │ ├ div.SYWCalendarDay-events-container
    │         │ │ ├ FullWidthEvent… (cce draft, share-availability slots, find_time slots)
    │         │ │ └ div.SYWCalendarDay-events
    │         │ │   ├ div.SYWCalendarDay-overlapping-slots(.has-attendee-columns) > AttendeeEventColumn (indented events)
    │         │ │   └ HoverOverIntent>div.SYWCalendarDay-attendee-calendar(.collapsed .single-column) ×(1 + attendees) > CalendarEventBlockContainer…
    │         │ └ div.SYWCalendarDay-time-marker > div.SYWCalendarDay-time-marker-bulb   (today only)
    │         ├ div.SYWAddEventIndicator > div.SYWAddEventIndicator-line
    │         ├ div.PageLoadingSpinner > div.PageLoadingSpinner-icon  (first load only)
    │         └ div.SYWCalendar-weekend-create-anchor(.left|.right) [aria-hidden]
    └ SYWSidebar  (FocusRegion.SeeYourWeekPage-sidebar) — see 2.6
  + Layer[target=see-your-week-tethered] > div.SYWPopup(.SYWPopup-positioned .syd) > EventDetails.EventDetails-syw | div.CalendarEventEditorModal > CalendarCreateEvent
```

### 2.2 CalendarEventBlock

```
div.CalendarEventBlockContainer(.isHidden .isDirectEdit {containerClassName})
├ div.FakeEventShadow(.disabled)                       (only cce / share-availability "fake" events)
├ HoverTrigger.CalendarEventBlockHoverContainer
│ └ div.CalendarEventBlock#{event.id}[data-calendarid]
│      .{color|outlook-category-presetN} .{eventClassName} .{busyStatus} .{filled|bordered|dashed|focused}
│      .{seeYourWeek|eventPreview|seeYourDay} .{source: cce|share-availability|find_time_meet_with|calendar-invite}
│      .{displaySettings.className e.g. findTimeMeetWith} .active .sub30Min .exactly30Min .within45To50Min .sub60Min .forTooltip .overlapsCCEEvent .past
│   ├ div.CalendarEventBlockHeading
│   │ ├ div.textClip[style:--lines=N]
│   │ │ ├ span.CalendarEventBlockDeclinedWarning > icon warningCircle 13×13   (allOtherAttendeesDeclined)
│   │ │ ├ span(.timeSameLine) {summary | "Busy" | "(No title)"}
│   │ │ └ " " span.time(.timeNewLine) "{h}:{mm} – {h}:{mm}"
│   │ └ button.CalendarEventBlockRemoveButton > icon closeV3 12×12   (share-availability slots only)
│   └ ClickAndDrag.CalendarEventBlockDragArea  (bottom resize handle, when borderDrag allowed)
└ div.FakeEventTextContainer.CalendarEventBlock > div.textClip …  (fake events: text layer rendered above shadow)
```

### 2.3 EventDetails (popover)

```
div.EventDetails(.EventDetails-syw|.EventDetails-sidebar .isMicrosoft .repositioning)
├ div.EventDetails-header
│ ├ span.EventDetails-header-event-color-indicator.{color}
│ ├ div.EventDetails-header-summary(.canEdit)  {summary|"Busy"|"(No title)"}
│ ├ div.EventDetails-drop-shadow(.show)
│ └ div.EventDetails-menu > icon ellipses + DropdownSelector(contactSelectorClassName=EventDetails-menu-items) items: Edit | Delete | Email guest(s) | Open in Google Calendar / Open in Outlook Calendar
├ div.EventDetails-scrollable-container > SimpleBar.EventDetails-scrollable(.hideOpenInCalendar)
│ ├ div.EventDetails-row  [when]   div.EventDetails-row-key.when[aria-label=When] icon snooze ; div.EventDetails-row-value(.canEdit) > span.EventDetails-when-underline… ; div.EventDetails-when-recurrence
│ ├ div.EventDetails-row.EventDetails-conferenceLink  key.conference[aria-label={Meet|Zoom|Teams|Video|Phone|Link}] ; value > div.EventDetails-conferenceLink-container ; a.EventDetails-join-meeting {buttonLabel}
│ ├ div.EventDetails-row(.EventDetails-roomOnlyWhereRow) [where] key.where ; value.where > link|Linkify + div.EventDetails-rooms > span.EventDetails-room(.declined) > span.EventDetails-room-icon(+span.EventDetails-room-declinedBadge) span.EventDetails-room-name
│ ├ div.EventDetails-row [who] key.who[aria-label=Who] ; value.who > div.EventDetails-content > div.EventDetails-row-attendee ×N (div.EventDetails-row-attendee-avatar > Avatar small w/ rsvp badge ; HoverTrigger.EventDetails-row-attendee-email > span name (span.EventDetails-row-attendee-requirement "(optional)") (span.EventDetails-row-attendee-organizer "(organizer)"))
│ ├ div.EventDetails-row.EventDetails-description  key.description[aria-label=About] ; value.EventDetails-content (sanitised HTML)
│ ├ div.EventDetails-row.EventDetails-files key(paperclip) ; value.EventDetails-content > SmallAttachmentCard ×N
│ ├ div.EventDetails-row.EventDetails-categories key.calendar[aria-label=Label|Calendar|Category] ; value > div.EventDetails-categoryRow > div.CategoryIndicator.{color} + div.CategoryText
│ ├ div.EventDetails-row [organizer] key(aria-label=Organizer) ; value > name + div.EventDetails-organizer-creator "Created by: {creator}"
│ └ div.EventDetails-row [private] key(padlock, aria-label=Private) ; value "Private"
└ div.EventDetails-rsvp > span.EventDetails-rsvp-text "RSVP" + div.EventDetails-rsvp-options > div.EventDetails-rsvpButton(.isSelected)[data-responsestatus] ×3 ("Yes","Maybe","No")
```

### 2.4 CalendarCreateEvent (create / edit form)

```
SimpleBar.CalendarCreateEvent-ScrollBar.{seeYourWeek|sidebar}
└ FocusRegion.CalendarCreateEvent.{seeYourWeek|sidebar}
  ├ div.CalendarCreateEvent-header
  │ ├ div.CalendarCreateEvent-header-event-color.{color}
  │ └ FocusRegion.CalendarCreateEvent-summary-focus > CCEInput.CalendarCreateEvent-summary-wrapper > input#summary.CalendarCreateEvent-summary[placeholder="Event title" maxlength=200]
  ├ div.CalendarCreateEvent-MainContent
  │ ├ form.CalendarCreateEvent-Form[novalidate]   (CREATE order: attendees, when, repeat, meeting, location, description, calendar; EDIT order: when, meeting, location, attendees, description)
  │ │ ├ FocusRegion.CreateEventAttendeesField > div.CreateEventAttendeesField-attendees > label.CalendarCreateEvent-label-text.attendees[aria-label=Who] + div.CreateEventAttendeesField-guest-column > CCEInput#attendees[placeholder="Enter name or email"] + ul.CreateEventAttendeesField-attendee-list-container > li.CreateEventAttendeesField-attendee(.focused) …
  │ │ ├ FocusRegion.flex.CalendarCreateEvent-when > label.CalendarCreateEvent-label-text[aria-label=When] + CCEInput#CalendarCreateEvent-when[placeholder="tomorrow 2 pm 30 min new york"] (CREATE)  |  CalendarEditDatetimesField (EDIT)
  │ │ ├ FocusRegion.flex.CalendarCreateEvent-repeat > span.CalendarCreateEvent-label-text(empty) + DropdownSelector(buttonClassName=CalendarCreateEvent-repeat-trigger(.isPlaceholder), list=CalendarCreateEvent-repeat-list)
  │ │ ├ div.CreateEventConferenceField-wrapper > label.CalendarCreateEvent-label-text.meet + ConferenceLink (div.ConferenceLink-hover-container > div.ConferenceLink-message.{data|loading|offline|link-added-when-saved|error|signed-out-of-zoom} > div.ConferenceLink-content + div.ConferenceLink-close)
  │ │ ├ div.CalendarCreateEvent-location-with-rooms > div.CalendarCreateEvent-location-wrapper > label + CCEInput (list .CalendarCreateEvent-location-selector-list(--rooms)) ; ul.CalendarCreateEvent-selected-rooms > li.CalendarCreateEvent-selected-room(.unavailable-room .focused) > span.CalendarCreateEvent-selected-room-icon + span.CalendarCreateEvent-selected-room-name + button.CalendarCreateEvent-selected-room-remove
  │ │ ├ FocusRegion.CalendarCreateEvent-description-wrapper.flex > label.CalendarCreateEvent-label-text.description[aria-label=About] + div.CalendarEventDescription > div.CalendarEventDescription-ScrollContainer > div.CalendarEventDescription-Editor(-focused)
  │ │ └ FocusRegion.CalendarCreateEvent-calendarAccount-wrapper.flex > label.CalendarCreateEvent-label-text.calendar + CCEInput#CalendarCreateEvent-calendarAccount[placeholder="Enter calendar name"] (list .CalendarCreateEvent-calendar-list)
  │ ├ div.CreateEventSidebarHint > div.CreateEventSidebarHint-content   "To instantly move back here, hit" + KeyCode.blue.inline [⌘][D]   (sidebar variant only; rendered only while focus is outside the CALENDAR_CREATE regions and did not just leave them for ALERT/COMMAND)
  │ └ div.CreateEvent-SeeYourDay(.whenFieldSpacing) > div.CreateEvent-SeeYourDay-title + CreateEventSeeYourDay (mini day grid; sidebar variant only)
  └ div.CalendarCreateEvent-footer.editEvent > div.CalendarCreateEvent-button-container
      ├ FocusRegion.CalendarCreateEvent-save-container > button.CalendarCreateEvent-save(.focused) "Save"
      ├ FocusRegion > button.CalendarCreateEvent-cancel(.focused) "Cancel"
      └ Feedback.CalendarCreateEvent-answer-feedback (instant event only)
```

Sub-components: `CalendarCreateEventRepeat` (modal, §2.5), `CalendarEditDatetimesField` (§2.5), `CreateEventAttendeesField` (§2.4 above), `ConferenceLink`.

### 2.5 Repeat modal and EDIT date/time field

```
Overlay.centerContent.CalendarCreateEventRepeat-overlay
└ FocusRegion > div.CalendarCreateEventRepeat[role=dialog aria-modal aria-labelledby=CalendarCreateEventRepeat-title]
  ├ div.CalendarCreateEventRepeat-body
  │ ├ div.CalendarCreateEventRepeat-title#CalendarCreateEventRepeat-title "Repeat"
  │ └ div.CalendarCreateEventRepeat-fields
  │   ├ div.CalendarCreateEventRepeat-frequency  span "Every" + input.Day-input[maxlength=3] + DropdownSelector[aria-label=Frequency] (list .CalendarCreateEventRepeat-popup.CalendarCreateEventRepeat-frequency-list; items day/week/month/year)
  │   ├ div.CalendarCreateEventRepeat-row.CalendarCreateEventRepeat-monthly-pattern  span "On" + DropdownSelector[aria-label="Monthly repeat pattern"] (items "the 23rd" | "the fourth Sunday" | "the last Sunday")   (monthly only)
  │   ├ div.CalendarCreateEventRepeat-weekdays-row  span.CalendarCreateEventRepeat-weekdays-prefix "On" + div.CalendarCreateEventRepeat-weekdays[role=group aria-label="Repeat on"] > label.CalendarCreateEventRepeat-weekday(.isSelected) > input.CalendarCreateEventRepeat-weekday-input[type=checkbox] + span.CalendarCreateEventRepeat-weekday-label ("Sun".."Sat", rotated to week start)   (weekly only)
  │   └ div.CalendarCreateEventRepeat-row  span "Ends" + div.CalendarCreateEventRepeat-ends
  │       ├ RadioButton "Never"
  │       ├ div.CalendarCreateEventRepeat-ends-option(.isInactive) > RadioButton "On" + div.CalendarCreateEventRepeat-endDate > CalendarDatePicker (format "MMMM d, yyyy", popup .CalendarCreateEventRepeat-popup)
  │       └ div.CalendarCreateEventRepeat-ends-option(.isInactive) > RadioButton "After" + input.Day-input + span "times"
  └ div.CalendarCreateEventRepeat-footer > button.CalendarCreateEventRepeat-action "Cancel" + button.CalendarCreateEventRepeat-action.isPrimary "Done"

div.CalendarEditDatetimesField
├ div.CalendarEditDatetimesField-row
│ ├ (all day) div.CalendarEditDatetimesField-range > CalendarDatePicker + div.CalendarEditDatetimesField-separator "–" + CalendarDatePicker(end, min=start)
│ ├ (timed)   CalendarDatePicker(start) ; div.CalendarEditDatetimesField-range > CCEInput.CalendarEditDatetimesField-startTimeInput[placeholder="2:00 PM"] (list .CalendarEditDatetimesField-startTimeDropdown) + separator "–" + CCEInput.CalendarEditDatetimesField-endTimeInput[placeholder="3:00 PM"] (list .CalendarEditDatetimesField-endTimeDropdown; items "{time}" + span.CalendarEditDatetimesField-durationLabel "{n} mins|{n} hour(s)") ; CalendarDatePicker(end) if multi-day
│ └ FocusRegion.CalendarEditDatetimesField-allDayToggle > div.CalendarEditDatetimesField-allDayLabel(.active) "All day" + Slider(switch 30×16)
└ FocusRegion > TimezoneInput (input.TimezoneInput-input, dropdown .TimezoneInput-dropdown, placeholder "Enter timezone or location")
```

### 2.6 SYW sidebar (DEFAULT mode)

```
FocusRegion.SeeYourWeekPage-sidebar
├ SimpleBar.SeeYourWeekPage-sidebar-content > div.SeeYourWeekPage-sidebar-content-inner
│ ├ section > DatePicker.Calendar-month-view (react-day-picker `.rdp-root`; selects active date)
│ ├ section > FocusRegion.MeetWith(.disabled)
│ │ ├ label.MeetWith-header > icon meetWith + h2 "Meet"
│ │ ├ CreateEventAttendeesField (containerClassName=MeetWithInputContainer, inputClassName=MeetWithInput, listContainer=MeetWithAttendeeListContainer)
│ │ └ div.MeetWith-findTimeContainer(.disabled .shimmer) > button.MeetWith-findTimeButton "Find Time" | "Cancel" + DropdownSelector(button .MeetWith-findTimeDurationButton, icon .MeetWith-findTimeDurationDropdownIcon, list .MeetWith-findTimeDurationDropdown; items 15/30/45/60) ; Tethered Tooltip > div.MeetWith-findTimeEnterShortcutTooltip > div.MeetWith-findTimeEnterShortcutTooltipText "Hit [enter] to instantly find times!" + button.MeetWith-findTimeEnterShortcutTooltipDismissButton
│ ├ section > div.RecurringAvailabilityList > div.CalendarAccountList-header (icon + h2 "Booking Pages" + div.RecurringAvailabilityLink-add-icon plus) + div.RecurringAvailabilityList-link.CalendarRow ×N (button.RecurringAvailabilityList-link-copy-button[aria-label="Copy link to {name}"] > span.CalendarRow-name + span.CalendarRow-menu-button(link icon) ; div.RecurringAvailabilityList-menu-button-container > button.CalendarRow-menu-button[aria-label="Booking page options"] + DropdownSelector(.RecurringAvailabilityList-menu: Edit | Preview | Delete))
│ └ section > div.CalendarAccountList
│     ├ div.CalendarAccountList-header > icon calendar + h2 "Calendars" + div.CalendarAccountList-add-icon(plus, aria "Add calendar account") + DropdownSelector(.CalendarAccountList-add-account-menu: "Sign in with Google" | "Sign in with Microsoft")
│     └ div.CalendarAccountList-accounts > div.CalendarAccountList-account ×N
│         ├ div.CalendarAccountList-account-header > div.CalendarAccountList-account-header-title {email} + button.CalendarAccountList-account-header-dropdown(.hide)[aria-label="Toggle calendars visibility"]  (de-authed: DropdownSelector(.CalendarAccountList-de-authed-menu: "Sign in again" | "Remove account") + button.calendarAccountDeAuth (warning icon, tooltip "Signed out"))
│         └ div.CalendarAccountList-account-calendar-list(.hide) > div.loading(span.text "Loading calendars" + span.spinner) | div.CalendarRow ×N (label.CalendarRow-action > SolidCheckbox.{color} + span.CalendarRow-name ; button.CalendarRow-menu-button[aria-label="Menu button"] ; Tethered Tooltip.CalendarRow-menu > div.CalendarColorPicker > TextFormatter.color-picker.isMultiRow (5 rows))
└ div.SeeYourWeekPage-sidebar-footer > FooterActionsBar (isCalendarSidebar, hides calendar icon)
```

### 2.7 Share-availability & booking-page sidebars

```
FocusRegion.SeeYourWeekPage-sidebar.SeeYourWeekPage-sidebar-share-availability
├ SimpleBar.SeeYourWeekPage-sidebar-content > inner
│ ├ h1 "Share Availability"
│ └ form  (fields shown depend on mode: link = title, attendees, duration, outputTimezone, conference, where ; plainText = attendees, duration, outputTimezone)
│   ├ label[for=title] "Event Title" + input#title[placeholder="Event title" autofocus]
│   ├ label "Duration" + DropdownSelector(.ContactSelectorList-dialog.ShareAvailabilitySidebar-dropdown) 15/30/45/60 mins
│   ├ label "Conferencing" + div.conferenceField > ConferenceLink | DropdownSelector placeholder "Add a meeting link"
│   ├ label "Where" + LocationInput#where[placeholder="Enter a location"] (+ ul.SYWSidebarShareAvailability-selected-rooms > li.SYWSidebarShareAvailability-selected-room …)
│   ├ label "Who" + div.SYWShareAvailability-expanded-attendees-list > ContactInput.ShareAvailability-add-contact-input (dropdown .ShareAvailability-contact-selection) + div.Attendees-list(.Attendees-list-no-conflicts) > span.Attendees-title "Attendees" [+ span.Attendees-title "Ignore conflicts"] + per attendee: div.Attendee-name-container > div.Attendee-color.{color} + div.Attendee-hoverable > div.Attendee-name + button.Attendee-remove ; SolidCheckbox.Attendee-checkbox
│   ├ label "Timezone" + TimezoneInput
│   └ div.ShareAvailabilitySidebar-template-preview > label "Preview" + div.ShareAvailabilitySidebar-template-preview-text
└ div.SeeYourWeekPage-sidebar-footer > div.SeeYourWeekPage-sidebar-button-container > button.SeeYourWeekPage-sidebar-save "Insert" + button.SeeYourWeekPage-sidebar-cancel "Cancel"

FocusRegion.SeeYourWeekPage-sidebar.SeeYourWeekPage-sidebar-recurring-availability
├ h1 "New Booking Page" | "Edit Booking Page"
├ form: "Event Title" input ; "Duration" dropdown(.RecurringAvailability-dropdown) ; "Conferencing" dropdown (+ "Phone Call", "None") ; "Where" input ; span.RecurringAvailability-field-label "Description" + CalendarEventDescription ; div.RecurringAvailability-buffers (label "Scheduling Window" + div.bufferTime "Require [n] hour(s) minimum notice" ; div.bufferTime "Book up to [n] day(s) in the future") ; label "Calendar" + CCEInput#selectedCalendar.ShareAvailability-add-contact-input ; h2 "Check for Conflicts" ; label "Cohost Calendars" + div.RecurringAvailability-cohosts (ContactInput.RecurringAvailability-contact-input + div.RecurringAvailability-cohosts-list > li.RecurringAvailability-cohost-row.CreateEventAttendeesField-attendee …) ; label "Your Calendars" + div.RecurringAvailability-calendar-account-container > div.RecurringAvailability-calendar-account (button.RecurringAvailability-calendar-account-header(.hide)[aria-label="Toggle calendar account visibility"] ; div.RecurringAvailability-calendar-row-container > button.RecurringAvailability-calendar-row[aria-label="Toggle calendar conflict checking"] > div.RecurringAvailability-calendar-row-title (div.RecurringAvailability-calendar-color.{color} + span name) + SolidCheckbox)
└ footer: button.SeeYourWeekPage-sidebar-save "Save" + button.SeeYourWeekPage-sidebar-cancel "Cancel"
```

### 2.8 CalendarInvite (inside a message)

```
div.CalendarInvite
├ div.CalendarInvite-image(.CalendarInvite-image-{1on1|beach|birthday|breakfast|call|coffee|dinner|drinks|exercise|flight|hike|lunch|meeting|party|tea})
│ └ div.CalendarInvite-status-update  ("Event has been canceled" | "Event has been changed[ - {fields}]" | "{Name} has accepted|declined|responded maybe" | "{Name} has proposed a new time" | "Accepted"/"Declined"/"Responded maybe" for self)
└ div.CalendarInvite-rows
  ├ FocusRegion > div.CalendarInvite-row (ref buttonRow) > span.CalendarInvite-question "RSVP" + div.CalendarInvite-rsvpButton(.isSelected)[data-responsestatus tabindex=0] > div "Yes" | "Maybe" | "No"   (Maybe/Yes hidden for Microsoft when already declined) — or span.CalendarInvite-question(empty) + div.CalendarInvite-rsvpButton.CalendarInvite-addToCalendarButton > div "Add To Calendar"
  ├ div.CalendarInvite-row > span.CalendarInvite-question "When" + div.CalendarInvite-property.hoverable.CalendarInvite-property-when > div > HoverOverIntent > span.CalendarInvite-eventTime
  ├ … "Where" (link | Linkify | Google Maps link)
  ├ … "{Teams|Zoom|Meet|Video}" (.CalendarInvite-property-video-link) > a[target=_blank]
  ├ … "Who" (.CalendarInvite-property-who) ContactName ×≤15 + " and N more"
  ├ … "About" (.CalendarInvite-property-about) sanitised HTML + a.CalendarInvite-showmore "Show more" | "Show Less" (when > 8 lines)
  └ … "Files" (.CalendarInvite-property-files) AttachmentCard ×N
```

### 2.9 SidebarCalendar (right-pane day view)

```
div.SidebarCalendar(.editEventOpen)
├ div.heading > span.title "{Dow}, {Mon} {d}[, {yyyy}]" + span.chevrons > span.change(prev) span.change(next) [+ HoverTrigger.TodayHoverTrigger > button.Today-button[aria-label=Today] + HoverTrigger.CreateEventHoverTrigger > button.CreateEvent-button[aria-label="Create event"]]  (flag CREATE_EVENT_BUTTON)
├ SYWCalendar (weekRange=[date], eventContext "seeYourDay" | "eventPreview" when EDIT, --time-gutter-width 60px, weekday header hidden)
├ div.spinner(.hidden) > Spinner "Loading events"
└ EventDetails tooltip host (WO) → div.EventDetails-mask(.active) > div.EventDetails-container > EventDetails.EventDetails-sidebar
Takeover when an invite needs auth: div.SidebarTakeOver > div.title "Add Calendar" + section.providerSubmission > p "Please choose a provider to sign in as {email}" + ProviderSelector
```

### 2.10 Dialogs

* `Dialog.CalendarSettings` header "Calendar" — sections `Options`, `Meeting Links` (`h2.CalendarSettings-links-header`), `Notifications` (`h2.CalendarSettings-notifications-header`), `Accounts`, `Personalization` (flag). See §6.
* `Dialog.SchedulingSettings` header "Scheduling" — `p` + `section.SchedulingSettings-Calendars` > per account `h2 {email}` + `ul > li > SolidCheckbox`.
* `Dialog.DeleteCalendarEvent-Dialog` (hideClose) — step `recurring_event` header "Delete recurring event" (CssRadioGroup: "Only this event" (hidden if unsynced), "This and all following events" (Microsoft or organizer), "All events"; buttons "Cancel", "Delete") → step `cancelation_message` header "Send a cancellation email?" (Google) / "Include a note for attendees?" (Microsoft) with text "Would you like to send a cancellation email to Google Calendar guests?" and/or `textarea.Dialog-input[placeholder="Add an optional note" rows=3]`; buttons "Go back", "Don't send" (Google only), "Send".
* `Dialog.EditCalendarEvent-Dialog` (hideClose) — step `recurring_event` header "Edit recurring event" (same radio set; "Cancel"/"Ok") → step `notification` header "Send an update?" text "Existing guests will receive an update email." buttons "Go back", "Don't send", "Send".

---

## 3. Visual spec tables

### 3.1 Grid geometry (constants from `cu` + CSS)

| Token | Value |
|---|---|
| `CALENDAR_HOUR_HEIGHT` | 44px (`.SYWCalendarDay-time-block` height 44px, border-bottom 1px) |
| Minute step `DjS` | 15 min → 11px per step; 96 axis blocks of 11px |
| Day column height | 24 × 44 = 1056px |
| `CALENDAR_LINE_HEIGHT` / `CALENDAR_VERTICAL_PADDING` | 16 / 8 → text lines in a block = `max(round((height−8)/16), 1)` |
| `--time-gutter-width` | 64px; `.withAdditionalTimezones` 93px; `.withAdditionalTimezones.withMinuteOffset` 111px; RightPane (SYD/CCE) 60px |
| `.SYWCalendar` | `width:100%; height:calc(100% − 59px); display:flex; flex-direction:column` |
| `.SYWCalendar-weekday-body-container`, `-header-container` | `display:flex; min-width:400px; flex:1 1 auto` (RightPane: min-width 100px, overflow-x hidden) |
| `.SYWCalendar-bodies` | `position:relative; display:flex; flex:1 1 auto; height:0` |
| `.SYWCalendarDay` | `position:relative; flex:1 1 auto; border-right:1px solid; container: calendar-day-column/inline-size` |
| Column border colour | light/dark `var(--origin-color-border-base-muted)`; legacy `#f2f2f2` / `hsla(0,0%,100%,.09)` |
| `.SYWCalendarDay-time-block.disabled` (Find Time off-hours) | bg `rgba(0,0,0,.25)` origin; legacy `rgba(246,246,246,.7)` / `rgba(54,58,64,.8)` |
| `.SYWCalendarDay-events` | `position:absolute; inset 0 auto auto 0; width:calc(100% − 4px); height:100%; display:flex` |
| `.SYWCalendarDay-overlapping-slots` | `position:absolute; height:100%; inset:0 1px auto 5%`; `.has-attendee-columns` inset `0 5% auto`; `@media(max-width:1024px)` left 10% |
| `.SYWCalendarDay-attendee-calendar` | not collapsed `flex-basis:50%`; `.collapsed` `flex:1` and hides `.textClip`; `.single-column` `flex-basis:100%` |
| Event block position | `top = round((h*60+m) * 44/60) px`; `height = max(floor(durationMin*44/60) − 1, 11)` capped at `1056 − 2 − top`; `width = calc({w}% − 2px)`; `left = {xOffset}%`; minimum layout duration 15 min |
| Now line `.SYWCalendarDay-time-marker` | `position:absolute; width:100%; height:2px; pointer-events:none; top: calc(secondsOfDay/86400*100% − 1px)`; bg `var(--origin-red-30)` (legacy `#f67b7b`) |
| Now bulb `.SYWCalendarDay-time-marker-bulb` | 8×8, `border-radius:50%`, `top:-3px; left:-4.5px`, same colour (only under `.SeeYourWeekPage-calendar-container`) |
| `.SYWAddEventIndicator` | `pointer-events:none; position:absolute; left:0; width:100%; height:0; z-index:300; top = round(min/15)*11 − 1.5 px` |
| `.SYWAddEventIndicator-line` | `min-width:400px; border-top:3px solid rgba(0,0,0,.25)` with SVG `border-image` of rounded 20×10 dashes `rgb(191,191,191)` (`border-image-slice:100% 0 0 0; repeat; width 3px 0 0 0`) |
| `.SYWCalendar-weekend-create-anchor` | `position:absolute; width:0; pointer-events:none; .left{left:0} .right{right:0}`; inline `top:{start%} height:{dur%}` |
| Initial scroll | `scrollTop = scrollHeight*(6.5/24) + 2 + 24*min(allDayRows,2.5)` (≈6:30 am) |
| `.PageLoadingSpinner` | fixed 50%/50%, 48×48 white circle, shadow `0 -1px 8px rgba(0,0,0,.04), 0 2px 8px rgba(0,0,0,.05), 0 4px 12px rgba(0,0,0,.08)`; icon 16×16 centred |
| Right-pane fades `.RightPane .SYWCalendar::before/::after` | 1px lines top/bottom, `width:calc(100% − 55px); right:1rem`, gradient transparent→`var(--origin-color-border-base-muted)` at 16px |

### 3.2 Time axis & headers

| Element | Spec |
|---|---|
| `.SYWTimeAxis` | `overflow-y:auto` (scrollbar hidden), `width:var(--time-gutter-width); height:calc(100% + 1px); margin-top:-1px` |
| `.SYWTimeAxis-time-block` | `display:flex; justify-content:flex-end; align-items:flex-end; gap:4px; padding-right:4px; border-right:1px solid` (border-base-muted); inline `height:11px` |
| `.SYWTimeAxis-text` | `min-width:36px; font 12px/12px normal; text-align:right; position:relative; top:7px`; colour `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)`); `.addEvent` colour `var(--origin-color-link-text-primary)` (legacy `#57a7d4`); `.withMinuteOffset :first-child{width:54px}`. Text = `format(t,"h aaa")` or `"h:mm aaa"` when minutes ≠ 0. Label only at :00 (except 0:00) or at the hovered 15-min slot |
| `.SYWCalendar-timezones` | `width:var(--time-gutter-width); display:flex; justify-content:flex-end; align-items:end; gap:4px; padding:0 5px 12px 12px` (RightPane: `padding-top:12px; padding-bottom:2px; border-right:1px solid` + bottom `border-image` gradient) |
| `.SYWCalendar-timezone-text` | `width:36px; font 12px/12px; top:3px; text-wrap:nowrap; text-align:right`; colour `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.5)`). Abbreviation via `getTimezoneAbbr(iana, activeDate)` e.g. "PST" |
| `.SYWWeekdayHeader-day` | `flex:1 1 auto; width:60px; margin:auto; padding-top:28px; padding-bottom:15px; text-align:center` |
| `.SYWWeekdayHeader-day-title` | `font 14px/22px; height:22px; padding-top:1px; margin-bottom:2px`; colour `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.6)` / `hsla(0,0%,100%,.5)`, weight 600 legacy). Text `"{Sun|Mon|Tue|Wed|Thur|Fri|Sat} {d}"` |
| `.SYWWeekdayHeader-day-title.today` | `border-radius:2px`; colour `var(--origin-color-text-base-default)`; bg `var(--origin-color-background-calendar-today)` (legacy `rgba(0,0,0,.05)` / `hsla(0,0%,100%,.05)`) |
| `.SYWWeekdayHeader-all-day-events` | `width:100%; min-width:400px; border-bottom:1px solid` (border-base-muted); `display:flex; flex-direction:column`; `.has-pointer{cursor:pointer}`; `.max-event-count-1{height:30px}` (events-container 29px, padding-top 5px, overflow hidden); `-2{height:54px}` (53px); `-3{height:66px}` (content 60px, `padding:3px 0`, vertical scroll) |
| All-day `.CalendarEventBlock` | `flex-shrink:0; width:calc(100% − 6px); height:23px; padding:4px 5px; margin-bottom:1px`; each `.SYWWeekdayHeader-all-day-event` has `border-right:1px solid` muted and inline `width:{len*100/7}%` |
| `.SYWWeekdayHeader-row-container.EventBeingEdited` | `width:100%; position:absolute; top:{rowOffset+3}px` |

### 3.3 Top bar & page chrome

| Element | Spec |
|---|---|
| `.SeeYourWeekPage` | `position:fixed; top:0; left:0; height:100vh; width:calc(100vw − 40px); margin-left:40px; display:flex; transition:width 200ms ease, margin-left 200ms ease`; colour `var(--origin-color-text-base-default)`; bg `var(--origin-color-background-base-default)` (legacy `#fff` / `#27292d`) |
| `.SeeYourWeekPage.leftPaneVisible` | `width:calc(100vw − clamp(300px,416px,23.61vw + 33*(1440px − 100vw)/480) − 40px); margin-left:calc(clamp(…) + 40px)` |
| `.SeeYourWeekPage.isStatusBarVisible` | `height:calc(100% − 32px)`. Electron native tab bar is a separate rule on the page itself: `.isDesktop.isElectronNativeWithoutBackdrop .SeeYourWeekPage{height:calc(100vh − var(--native-tabbar-height)); margin-top:var(--native-tabbar-height)}`, and combined with the status bar `height:calc(100% − 32px − var(--native-tabbar-height))`. AI disclaimer banner: `.isAiDisclaimerBannerVisible .SeeYourWeekPage{top:32px; height:calc(100vh − 32px)}` (+ status bar → `calc(100% − 32px − 32px)`). Dev baseline grid `.griddy .SeeYourWeekPage{z-index:3001}` |
| `.SYWCreateEventPage` / `.ShareAvailabilityPage` | `:has(.SeeYourWeekPage-sidebar){display:flex; flex-flow:row}`; `.SeeYourWeekPage-calendar-content{display:flex; flex-direction:column; flex:1 1 auto; height:100%; min-width:560px; z-index:1}`; `.SYWCalendar{flex:1}` |
| `.SeeYourWeekTopBar-container` | `margin-top:24px; margin-left:58px` (ShareAvailabilityPage: `margin:24px 58px 0`); `flex:0 0 auto` |
| `.SeeYourWeekTopBar-heading` | `display:flex; align-items:center`; `.todayHoverTrigger{margin-right:32px}`; `.SeeYourWeekTopBar-navigation{margin-right:32px}`; chevrons spaced `.HoverIntent+.HoverIntent{margin-left:12px}` (legacy 24px); `.CreateEventHoverTrigger{margin-left:auto; margin-right:24px}` |
| `button.SeeYourWeekTopBar-button` ("Today", legacy look) | `font 10px/12px 600; letter-spacing:.2px; text-transform:uppercase; padding:6px 10px 4px; margin-top:2px; border:1px solid var(--origin-color-border-base-subdued)` (legacy `rgba(0,0,0,.1)`); `border-radius:var(--origin-radius-small)` (legacy 2px); colour text-base-default (legacy `rgba(0,0,0,.7)`); hover bg `var(--origin-color-background-elevated-default)` |
| `.SeeYourWeekTopBar-navigation-chevron` | icon button, `::before{inset:-4px}` hit area; icon fill `var(--origin-color-icon-base-default)` → `--origin-color-icon-base-hover` on hover/focus-visible (legacy opacity .3) |
| `h2.SeeYourWeekTopBar-date` | `.SeeYourWeekTopBar-heading &{font 21px/32px normal; position:relative; top:3px}` (1dppx: 22px, letter-spacing 0); colour `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)` / `hsla(0,0%,100%,.9)`) |
| `.SeeYourWeekPage-sidebar` | `display:flex; flex-flow:column; width:288px; min-width:288px; height:100%; border-left:1px solid rgba(0,0,0,.09); margin-left:-1px; z-index:1; overflow-y:hidden`; bg `var(--origin-color-background-base-accent)` (legacy `#fafcff` / `#18191a`); hidden in print |
| `.SeeYourWeekPage-sidebar-content` | `flex:1; min-height:12px; padding:32px 18px 28px; position:relative`; `section:not(:last-child){margin-bottom:28px}`; `h2{font 12px/16px 600; top:1px; colour text-base-default}` |
| `.SeeYourWeekPage-sidebar-footer` | `position:relative`; when content scrolls: `::before{inset-inline:18px; height:4px; box-shadow:0 -1px 0 0 rgba(0,0,0,.05)}` (carbon `.08` white); `.Footer-actions-bar{padding-inline:18px}` |
| `.Calendar-month-view` (mini month) | `width:280px; padding:0; background:none; margin-left:-14px; margin-bottom:-8px`; nav `padding-top:8px; padding-right:6px`; caption `padding-top:4px; padding-left:14px; margin-bottom:24px`, label 16px/24px; day hover bg `var(--origin-color-fill-hover-default)` (legacy `rgba(0,0,0,.2)`); `.rdp-selected>button` bg `var(--origin-purple-40)` (legacy `#929dac`) colour `var(--origin-color-text-base-inverse)`; `.rdp-today>button` bg `var(--origin-color-background-calendar-today)` (legacy `#aeb1dd`/`#a0a4d9`) |

### 3.4 CalendarEventBlock

| Property | Value |
|---|---|
| Base | `border-radius:4px; padding:4px 5px; margin-left:1px; margin-right:1px; font 12px/16px bold; cursor:pointer; overflow:hidden; transition:box-shadow 100ms ease` |
| Container query `@container calendar-day-column (width < 82px)` | font 10px/13px; `.time` 10px/14px; `.textClip{height:calc(var(--lines)*14px)}` |
| `.textClip` | `overflow:hidden; text-overflow:ellipsis; word-wrap:break-word; white-space:pre-line; -webkit-line-clamp:var(--lines); height:calc(var(--lines)*16px)` |
| `.textClip .time` | `font 11px/16px normal; white-space:pre`; `.timeNewLine{display:block}`; `.timeSameLine{margin-right:3px}` |
| `.within45To50Min` | `padding-top:3px; font-size:10px; line-height:13px` (also `.time`) |
| `.exactly30Min` | `padding-top:3px; padding-bottom:3px`; drag area 6px |
| `.sub60Min .textClip` | `white-space:nowrap` |
| `.sub30Min` | `border-radius:2.5px; padding-top:0; padding-bottom:0; min-height:11px`; all text 9px/11px; `.textClip{height:11px!important; width:100%; nowrap}`; drag area 4px; remove button `margin-top:-6px; top:-1px`; inline `paddingTop:(h−11)/2 px` |
| `.declined` | `text-decoration:line-through` |
| `.CalendarEventBlockDeclinedWarning` | `margin-right:4px; svg{vertical-align:text-top}` |
| `.CalendarEventBlockHeading` | `display:flex; justify-content:space-between; align-items:start` |
| `.CalendarEventBlockRemoveButton` | `padding:6px 6px 4px 4px; margin:-5px -6px -4px -4px; color:inherit; position:relative; top:-2px; left:2px; line-height:0`; icon stroke/fill none in origin (inherit), legacy white |
| `.CalendarEventBlockDragArea` | `cursor:ns-resize; position:absolute; bottom:0; left:0; right:0; height:8px` |
| z-index | `:hover:not(.isEventBeingDragged)` 254 !important; `.active:not(.isEventBeingDragged)` 254; `.forTooltip` 253 !important; `.isDragDirectEdit`/`.CalendarEventBlockContainer.isDirectEdit` 251; `.isAttendeeColumn` 3; `.isShowingAttendeeCalendars:not(.findTimeMeetWith)` 4 + `pointer-events:none; mix-blend-mode:multiply` (carbon `screen`) |
| `.leaveClickingSpace` | `width:calc(100% − 4px − 2px)!important` |
| `.overlapsCCEEvent:not(:hover)` | hides `.textClip` and remove button |
| Cursor | `default` when `.SYWCalendar.createOrEditEventOpen` or `.SidebarCalendar.editEventOpen`; `move` while dragging |
| `.FakeEventCCE` | `width:calc(100% − 2px); pointer-events:none; mix-blend-mode:multiply` (carbon screen); `.textClip{display:none}` |
| `.FakeEventShadow` | bg `var(--origin-color-background-base-default)` (legacy `#fff`/`#27292d`) |
| `.FakeEventTextContainer` | `z-index:252; background:transparent; color:#fff; pointer-events:none` |
| `.ShareAvailability-Ghost .CalendarEventBlock` | `z-index:3!important; pointer-events:auto!important; border:none!important; background:transparent!important`; hides shadow & heading |

**Colour variants.** Every block carries one of 25 colour classes (also matched by Outlook preset aliases). Visual state class = `filled` (accepted/organizer), `bordered` (declined or needsAction), `dashed` (tentative, flag `CALENDAR_MAYBES`), `focused` (draft / availability slot). Modifiers: `.past`, `.eventPreview` (= "create" tokens), `.shareAvailability.shareAvailabilityInvalid`, `.findTimeMeetWith`. Origin themes map every combination onto tokens:

| Class combo | color | background-color | border-color | extra |
|---|---|---|---|---|
| `.filled`, `.focused`, `.focused:hover` | `--origin-calendar-color-{c}-text-accepted` | `--origin-calendar-color-{c}-fill-accepted` | `--origin-calendar-color-{c}-border-accepted` | all `!important` |
| `.dashed` | text-accepted | fill-accepted | `border-unaccepted` | `border:1px dashed; padding:4px 5px; background-image:none` |
| `.bordered` | `text-unaccepted` | `fill-unaccepted` | `border-unaccepted` | |
| `.past.filled` | `text-accepted-past` | `fill-accepted-past` | `border-accepted-past` | |
| `.past.dashed` | text-accepted-past | fill-accepted-past | border-unaccepted-past | |
| `.past.bordered` | text-unaccepted-past | fill-unaccepted-past | border-unaccepted-past | `border-width:.5px; margin:.2px` |
| `.eventPreview.filled` / `.dashed` / `.bordered` | `…-accepted-create` / `…-unaccepted-create` | same suffix | same suffix | |
| `.eventPreview.past.*` | `…-create-past` | | | bordered: `.5px` border |
| Remove-button icon | `--origin-calendar-color-{c}-text-accepted` | | | |
| Swatch (header dot, attendee swatch, checkbox) | `--origin-calendar-color-{c}-swatch` | | | |

Legacy fallback example (orange): filled bg `#e09f81` (carbon `rgb(187,135.4,112.2)`), text `#fff` (carbon `hsla(0,0%,100%,.9)`), `border:1px solid #fff` (carbon `#27292d`); past filled bg `rgb(236.4,197.4,179.4)` (carbon `rgb(98.2,78.76,71.88)`); bordered bg `#fff` (`#27292d`), border `1px solid #e09f81`, text `rgb(216.95,137.17,100.35)`; eventPreview filled bg `#f9ece6` (`#453c3a`), text `#d98964` (`#e7b59e`); hover/active glow `0 0 6px 0 {swatch}, 0 0 12px 0 rgba(swatch,.5)` (all-day row `0 0 3px 0`), focused-past hover shadow `0 3px 12px rgba(0,0,0,.2), 0 2px 4px rgba(0,0,0,.1)`; invalid share slot gets a white 2px dashed SVG border image and reddish bg `rgb(189.4,126.6,127.4)` (carbon).

Swatch colours (`cu.CALENDAR_COLORS`; the JS literals are `rgb(r, g, b)` strings, e.g. `red: "rgb(227, 148, 148)"` — the hex equivalents below are exact; used by light swatches, checkbox fills and the colour picker; the picker also remaps a stale `purple` colour name to `magenta`):

| name | hex | name | hex | name | hex | name | hex | name | hex |
|---|---|---|---|---|---|---|---|---|---|
| red | #e39494 | pink | #ec9bb8 | blush | #c27077 | orange | #e09f81 | cinnamon | #cc8866 |
| sienna | #d89c5a | ochre | #d0a247 | yellow | #e4c450 | olive | #ccb666 | lime | #bad273 |
| field | #a3c86a | moss | #85bd75 | forest | #7ab881 | green | #8ad6ac | storm | #395c60 |
| blue | #73b6db | navy | #6f8cc3 | cobalt | #8da2d8 | violet | #8f70c2 | orchid | #b875bd |
| magenta | #d5a1d7 | steel | #909ea2 | slate | #8f96a3 | pewter | #9b9997 | charcoal | #60686c |

Outlook preset → colour: preset0 orange, 1 cinnamon, 2 blush, 3 yellow, 4 field, 5 green, 6 lime, 7 blue, 8 violet, 9 pink, 10 pewter, 11 cobalt, 12 charcoal (default when category has no colour), 13 steel, 14 slate, 15 red, 16 ochre, 17 sienna, 18 olive, 19 moss, 20 storm, 21 forest, 22 navy, 23 magenta, 24 orchid. Google `colorId` → colour: 1 Lavender→cobalt, 2 Sage→green, 3 Grape→magenta, 4 Flamingo→red, 5 Banana→yellow, 6 Tangerine→orange, 7 Peacock→blue, 8 Graphite→pewter, 9 Blueberry→navy, 10 Basil→lime, 11 Tomato→pink. New calendars get the first unused name from the ordered list `red, pink, blush, orange, cinnamon, sienna, ochre, yellow, olive, lime, field, moss, forest, green, storm, blue, navy, cobalt, violet, orchid, magenta, steel, slate, pewter, charcoal` (provider colour snapped to nearest, default blue).

### 3.5 SYWPopup & EventDetails

| Element | Spec |
|---|---|
| `.SYWPopup` | `position:absolute; z-index:2; border-radius:var(--origin-radius-large)` (legacy 4px); shadow `0 -1px 16px rgba(0,0,0,.11), 0 3px 16px rgba(0,0,0,.12), 0 12px 24px rgba(0,0,0,.15)`; carbon bg `#2f3237` + shadows `.24/.26/.3`; `.syd{transform:translateX(-50px)}`; not positioned → `visibility:hidden; top:0; pointer-events:none` |
| Popup positioning | target rect = event block (or whole day column `.SYWCalendarDay-events(-container)` x/width for timed events). Window rect inset 18px, minus status bar 32px / native tab bar. Try **right** (`x = right+16, y = top−21`) if `x < (W−288)*3/7+120` and fits; else **left** (`x − w − 16`); else **top** centred `y − h − 8`; else **bottom** `y + h + 8`; else whichever side has more room with height adjusted (min 350px). Re-run on resize/scroll via rAF; side is sticky unless `forceSideReset` |
| `.EventDetails` | `position:relative; display:flex; flex-direction:column; border-radius:var(--origin-radius-large)` (legacy 4px); bg `var(--origin-color-background-elevated-default)` (legacy `#fff`/`#2f3237`); shadow `0 4px 10px 1px rgba(0,0,0,.2)` (carbon `.7`); `max-height:calc(100vh − 32px)`; `.EventDetails-syw{height:100%; width:464px; box-shadow:none}`; `.EventDetails-sidebar{width:550px}`; `.repositioning{transition:transform 100ms ease-out}` |
| `.EventDetails-header` | `display:flex; justify-content:flex-start; padding:14px 20px 12px; gap:6px; position:relative` |
| `.EventDetails-header-event-color-indicator` | `10×10; border-radius:2px; margin:7px 3px; flex-shrink:0`; bg `--origin-calendar-color-{c}-swatch` |
| `.EventDetails-header-summary` | `font 16px/20px normal; padding:2px 8px; border-radius:4px; top:1px; width:calc(100% − 50px); user-select:text; overflow-wrap:break-word; transition:background-color 150ms`; colour text-base-default (legacy `rgba(0,0,0,.85)`); `.canEdit:hover{cursor:pointer; background:var(--origin-color-background-elevated-accent)}` (legacy `#f2f4fa`/`#464b53`) |
| `.EventDetails-drop-shadow` | `position:absolute; width:100%; height:8px; bottom:0; left:0; margin-bottom:-8px; opacity:0; transition:opacity .6s cubic-bezier(.165,.84,.44,1); box-shadow:0 -1px 0 0 rgba(0,0,0,.05); background-image:linear-gradient(0deg,transparent,rgba(0,0,0,.05))`; `.show{opacity:1}` when scrolled |
| `.EventDetails-menu` | `position:absolute; top:14px; right:15px; width:25px; height:25px; border-radius:50%; cursor:pointer; transition:box-shadow 150ms`; icon centred, fill `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.2)`); hover shadow `0 0 .5px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 6px 0 rgba(0,0,0,.1)`; `.EventDetails-menu-items{margin-left:5px}` |
| `.EventDetails-scrollable` | `width:100%; padding:0 20px`; `.hideOpenInCalendar{padding-bottom:20px}` |
| `.EventDetails-row` | `display:flex; position:relative; width:100%; margin-bottom:8px; gap:6px; align-items:flex-start`; colour text-base-default; `:last-of-type{margin-bottom:20px}` |
| `.EventDetails-row-key` | `16×16; display:flex; center; margin-top:4px; box-sizing:content-box`; icon fill/stroke `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.3)`); `.who{margin-top:8px}`; `.EventDetails-roomOnlyWhereRow .where{margin-top:8px}`; `.EventDetails-files &{margin-top:8px}` |
| `.EventDetails-row-value` | `flex:1 1 0; min-width:0; font 12px/16px; top:1px; padding:4px 8px; border-radius:var(--origin-radius-small)` (legacy 4px); `user-select:text`; `.canEdit:hover{cursor:pointer; bg var(--origin-color-background-elevated-accent)}`; `a{color:var(--origin-color-link-text-primary)}` (legacy `#54acdc`); `.who{padding:8px}`; `.where{overflow-wrap:anywhere}` |
| `.EventDetails-when-underline` | `.canEdit &{border-bottom:1px solid transparent}` hover `border-color:var(--origin-color-border-base-subdued)` (legacy `rgba(0,0,0,.3)`); `.EventDetails-when-recurrence{margin-top:8px}` |
| `.EventDetails-join-meeting` | `height:27px; padding:7px 10px 5px; font 12px/16px 600 (legacy uppercase); border-radius:var(--origin-radius-button-small)` (legacy 2px); bg `var(--origin-color-button-primary-fill-default)` (legacy `#aeb1dd`), colour `var(--origin-color-button-primary-content-default)` (legacy `#fff`/`#27292d`); hover bg `…-fill-hover` (+ legacy shadow `0 2px 8px #aeb1dd`); `margin-top:-4px; top:2px; white-space:nowrap`; disabled bg `--origin-color-background-base-subdued` colour `--origin-color-text-base-accent` |
| `.EventDetails-conferenceLink-container` | `width:fit-content; max-width:100%`; nested spans block; `a{display:block; overflow:hidden; nowrap; ellipsis}` hover underline |
| `.EventDetails-room` | `display:flex; align-items:flex-start; gap:10px; min-height:24px; line-height:24px; margin-left:1px; nowrap; ellipsis`; `.declined{text-decoration:line-through; color:var(--origin-color-text-base-subdued)}`; `.EventDetails-rooms{display:flex; flex-direction:column; gap:4px; margin-top:4px}` |
| `.EventDetails-room-icon` | `20×20 circle; bg var(--origin-color-icon-social-default)` (legacy `#bfc8d2`/`#555b64`); icon 12×12 colour `var(--origin-color-text-light-default)`; `margin-top:2px` |
| `.EventDetails-room-declinedBadge` | `position:absolute; right:-4px; bottom:-1px; 12×12 circle; border:1px solid var(--origin-color-background-elevated-default); bg var(--origin-color-actions-reject)` (legacy `#fa7a7a`); icon 10×10 |
| `.EventDetails-room-name` | `font 12px/16px; top:1px; padding:4px 0; flex:1 1 auto; ellipsis` |
| `.EventDetails-row-attendee` | `display:flex; line-height:24px; gap:10px; margin-left:1px; margin-bottom:8px`; first `margin-top:-4px`, last `margin-bottom:-4px`; avatar 20×20 `margin-top:2px`; email `flex:1 1 auto; padding:4px 0; line-height:16px; wrap`; `(optional)`/`(organizer)` colour `var(--origin-color-text-base-subdued)` `margin-left:4px` |
| `.EventDetails-organizer-creator` | `font 10px/12px; margin-top:4px` |
| `.EventDetails-categoryRow` | `display:flex; gap:9px; line-height:24px; margin-left:1px`; `.CategoryIndicator{display:none}`; `.CategoryText{padding:4px 0; line-height:16px}` |
| `.EventDetails-description .EventDetails-content` | `word-break:break-word; ul,ol{margin-left:32px}; a:hover{underline}`; Microsoft tables `td{padding:4px 8px; border:1px solid var(--origin-color-border-base-subdued)}` |
| `.EventDetails-files .EventDetails-content` | `display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); grid-gap:8px; padding:0` |
| `.EventDetails-rsvp` | `display:flex; align-items:center; padding:16px 20px 16px 50px; border-top:1px solid #ededed` (carbon `#5f6165`) |
| `.EventDetails-rsvp-text` | `"RSVP"; font 12px/16px bold; top:3px; margin-right:34px`; colour `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.75)`) |
| `.EventDetails-rsvpButton` | `height:26px; inline-block; border:0; padding:0 12px; margin-left:16px (first 0); font 14px/24px bold; top:1px; border-radius:var(--origin-radius-button-small)` (legacy 2px); colour `var(--origin-color-button-ghost-content-default)` (legacy `rgba(0,0,0,.35)`), bg `var(--origin-color-button-ghost-fill-default)`; `.isSelected` ⇒ ghost-fill-active **(hover/selected rules shared with CalendarInvite buttons below, unconfirmed exact)** |
| `.RecurringRSVPAlert div` | `display:flex; cursor:pointer`; radio svg `top:2px` |
| `.EventDetails-mask` (SYD) | `position:absolute; top:0; bottom:0; left:0; right:clamp(260px,423px,24.47vw + 33*(1440px − 100vw)/480); min-width:500px; pointer-events:none` (`.active` all); `.EventDetails-container{position:absolute; top:16px; bottom:16px; left:16px; right:2rem}` |

### 3.6 CalendarCreateEvent

| Element | Spec |
|---|---|
| `.CalendarEventEditorModal` | `width:464px; max-height:calc(100vh − 32px); position:relative; display:flex`; inner `.CalendarCreateEvent-ScrollBar{width:100%; height:max-content!important; max-height:calc(100vh − 36px)}` |
| `.CalendarCreateEvent` | `position:relative; display:flex; flex-direction:column; overflow:hidden`; bg `var(--origin-color-background-base-default)` (legacy `#fff`/`#18191a`); `.seeYourWeek{border-radius:var(--origin-radius-large); bg var(--origin-color-background-elevated-default) (legacy #fff/#2f3237)}`; `.sidebar{height:100vh}` |
| `.CalendarCreateEvent-header` | `position:sticky; top:0; z-index:100; display:flex; padding-inline:20px; padding-bottom:12px; gap:12px`; `.seeYourWeek &{padding-top:16px}`; `.sidebar &{padding-top:32px}`; `.CalendarCreateEvent-summary-focus{flex:1; min-width:0}` |
| `.CalendarCreateEvent-header-event-color` | `10×10; border-radius:2px; margin:7px 3px; flex:none`; bg swatch token |
| `input.CalendarCreateEvent-summary` | `font 16px/20px normal; top:2px` (1dppx: line-height 28px, top 4px); colour text-base-default (legacy `rgba(0,0,0,.95)`); `.CalendarCreateEvent-summary-wrapper{margin:0}` (32px bottom margin outside CCE) |
| `.CreateEventInput` (all CCE text inputs) | `width:100%; font 16px/20px; border:0; border-bottom:2px solid transparent; padding-bottom:2px; background:transparent; overflow:hidden; ellipsis`; placeholder `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.35)`); `.focused,:focus{border-bottom-color:var(--origin-color-border-base-active)}` (legacy `#aeb1dd`); `.error{border-bottom-color:var(--origin-color-border-critical-default)}` (legacy `#f67b7b`); field inputs use `.CalendarCreateEvent-small-font` = `12px/16px normal; top:1px; color rgba(0,0,0,.9)`; max-width 266px for attendees/when/location |
| `.CalendarCreateEvent-MainContent` | `flex:1; padding-inline:20px; padding-top:4px; display:flex; flex-direction:column`; `.seeYourWeek &{padding-bottom:20px}` |
| `.CalendarCreateEvent-Form` | `display:flex; flex-direction:column; gap:12px` |
| `.CalendarCreateEvent-label-text` | `display:inline-block; width:16px; height:16px; margin-right:12px; flex:0 0 auto; vertical-align:middle; text-align:center; position:relative`; icon fill/stroke `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.35)`) |
| `.CalendarCreateEvent-repeat` | `align-items:center; margin-top:-8px`; trigger `padding-bottom:2px; border-bottom:2px solid transparent` focus `border-base-active`; `.isPlaceholder .DropdownSelector-default-value{color:var(--origin-color-text-base-subdued)}`; list `.CalendarCreateEvent-repeat-list{padding:4px 0; .ContactSelectorItem-name{min-width:185px; nowrap}}` |
| `.ConferenceLink-message` | `display:flex; border:1px solid transparent; border-radius:2px; padding:2px 0 1px 5px; margin-bottom:1px; nowrap`; colour text-base-default; `.loading,.offline,.link-added-when-saved{color:var(--origin-color-text-base-accent)}`; `.error,.signed-out-of-zoom{color:var(--origin-color-text-critical-default)}` (legacy `#f67b7b`); hover/`.isHovered` border `border-base-active` (legacy `#f3f3f3`/`#636973`), bg legacy `#fafafa`/`#555b64`, `padding-right:5px`, shows `.ConferenceLink-close{width:20px; padding-left:4px}`; focused border `#aeb1dd`/`border-base-active !important`; inside CCE: `margin:0; left:-5px; padding:2px 4px` |
| `.CreateEventConferenceField-wrapper` | `display:flex; align-items:flex-start; max-height:20px; font 12px/16px; margin-bottom:0 (in CCE)`; dropdown placeholder colour text-base-subdued |
| `.CalendarCreateEvent-selected-rooms` | `display:flex; flex-direction:column; gap:4px; margin:8px 0 0; padding-left:24px; list-style:none` |
| `.CalendarCreateEvent-selected-room` | `display:flex; align-items:center; justify-content:space-between; width:fit-content; height:26px; padding:0 8px; border:1px solid transparent; border-radius:4px`; hover border `var(--origin-color-border-base-default)` (legacy `rgba(0,0,0,.09)`/`#636973`); focus border `border-base-active`; icon 20px circle like EventDetails-room-icon with `margin-right:8px`; name 12px/16px ellipsis; `.unavailable-room .name{line-through}`; remove 16×16 `margin-left:8px; opacity:0` → 1 on hover/focus |
| `.CalendarEventDescription` | `margin:0 -6px; padding:0 6px; position:relative; width:100%`; hover `::before` bg `var(--origin-color-background-base-subdued)` (legacy `#f5f7fa`/`#363a40`); `.CalendarEventDescription-ScrollContainer{overflow-y:auto; scrollbar-gutter:stable; border-bottom:2px solid transparent; padding-bottom:2px}` focused → `border-base-active`; thin 7px rounded scrollbar thumb `rgba(0,0,0,var(--scroll-opacity))` (0.5) |
| `.CCESelectorList[data-simplebar]` (dropdown lists) | `position:absolute; right:10px; max-height:268px; bg var(--origin-color-background-base-default)`; shadow `var(--origin-elevation-base-low)` (legacy `0 2px 8px rgba(0,0,0,.1)`); items `.CCESelectorListItem{padding:10px calc(2rem − 10px); font 14px/24px; top:1px; cursor:pointer}` (`.CalendarCreateEvent-calendar-list &{12px/16px}`), first `margin-top:3px`, last `margin-bottom:6px`; `.selected{bg var(--origin-color-fill-active-default)}` (legacy `#f2f4fa`/`#464b53`); `.groupHeader{cursor:default; font-weight:600}`; in SYW lists are `max-width:410px; left:34px!important`; `.CalendarCreateEvent-calendar-list{width:276px}`; location list `max-width:420px; z-index:2000`; `.TimezoneInput-dropdown{width:296px; margin-top:-8px}` (`.share-availability` 276px) |
| `.CalendarCreateEvent-duration-suggestion` | `display:flex; justify-content:space-between`; `.CalendarCreateEvent-duration-text{margin-left:6px; color:var(--origin-color-text-base-accent)}`; `.CalendarCreateEvent-dot{color:text-base-accent}`; `.CalendarCreateEvent-no-break{white-space:nowrap}`; `.CalendarCreateEvent-timezone-text{font 12px/16px; margin:4px 0 8px; min-width:40px; nowrap}` |
| `.CalendarCreateEvent-footer` | `position:sticky; bottom:0; z-index:100; margin-top:auto; padding:15px 36px 16px; border-top:1px solid var(--origin-color-border-base-default)` (legacy `#ededed`/`#5f6165`); `.sidebar &{border:0}`; `.CalendarCreateEvent-button-container{display:flex; gap:12px}` |
| `button.CalendarCreateEvent-save` | `font 14px/16px 700; top:2.5px; margin-right:auto; padding:10px 12px 6px; border-radius:var(--origin-radius-button-small)` (legacy 2px, uppercase, letter-spacing .06px); bg `var(--origin-color-button-primary-fill-default)` (legacy `#aeb1dd`), colour `…-content-default`; hover/focus bg `…-fill-hover` (legacy glow `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)`); `:disabled{background:none; opacity:.4; color:var(--origin-color-button-secondary-content-default)}`; focus-visible outline `2px solid primary-fill`, offset 2px |
| `button.CalendarCreateEvent-cancel` | same metrics; colour `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.4)`) bg none; hover/focus becomes primary (bg fill-hover, colour content-default) |
| `.CreateEventSidebarHint` | `margin-top:24px`; content `font 12px/24px; colour text-base-accent; animation fadeIn 150ms; margin-left:2px` |
| `.CreateEventSeeYourDay` (sidebar mini day) | `min-height:108px; flex:1; margin-left:-2rem; margin-right:-1rem`; `.CreateEvent-SeeYourDay{margin-top:24px; transition:margin-top .1s}` `.whenFieldSpacing{margin-top:64px}`; title 12px/20px text-base-accent |

### 3.7 Attendees field

| Element | Spec |
|---|---|
| `.CreateEventAttendeesField-attendees` | `display:flex; align-items:flex-start`; `.CreateEventAttendeesField-guest-column{width:0; flex:1 1 auto}`; selector list z-index 2000 |
| `.CreateEventAttendeesField-contact-name/-email` (suggestions) | `font 12px/16px; colour var(--origin-color-text-base-subdued)`; `.highlighted{color:text-base-default}`; email ellipsis |
| `.CreateEventAttendeesField-attendee-list-container` | `margin-left:-6px; margin-top:8px; display:flex; flex-direction:column; gap:4px` |
| `.CreateEventAttendeesField-attendee` | `display:block; position:relative`; in CCE: `max-width:322px; display:flex; align-items:center; gap:8px; margin-left:6px; .Avatar{20×20}` |
| `.CreateEventAttendeesField-attendee-content` | `min-width:0; display:flex; width:100%; height:24px; padding:3px 7px; border:1px solid transparent; border-radius:4px`; hover border `var(--origin-color-border-base-default)` (legacy `rgba(0,0,0,.09)`/`#636973`); focused border `border-base-active` |
| `.swatch` | `inline-block 8×8; margin-right:8px; border-radius:2px` (CCE: `margin-left:auto`); `.swatch.{color}` bg swatch token; `.empty{background:transparent; border:1px solid rgba(0,0,0,.3)}`; `.spinner{margin-right:8px}` |
| `.CreateEventAttendeesField-attendee-text-content` | `inline-block; ellipsis`; `.busy,.optional{opacity:.35; margin-left:4px; flex-shrink:0}` |
| `.CreateEventAttendeesField-optional-toggle` | `24×24 inline-flex; margin:-4px 0; opacity:0` → 1 on row hover/focus-visible; icon fill `var(--origin-color-icon-base-default)` |
| `.CreateEventAttendeesField-close-icon` | `24×24 flex; margin:-4px; margin-right:-8px; opacity:0` → 1 on row hover |
| `.CreateEventAttendeesField-attendee-show-more` | `margin-left:28px` ("+ N more") |

### 3.8 MeetWith, Calendars list, Booking Pages

| Element | Spec |
|---|---|
| `.MeetWith-header` | `display:flex; gap:8px; padding-bottom:12px; cursor:pointer`; icon 16×16 fill `#bfc8d2` (carbon `#555b64`) → hover `#929dac`, transition 150ms |
| `.MeetWith.disabled` | header cursor default; h2/input/placeholder/text colour `var(--origin-color-icon-social-default)` (legacy `rgba(0,0,0,.15)`); swatches opacity 50% |
| `.MeetWithInputContainer` | `height:32px; padding:6px 8px 4px; border:2px solid var(--origin-color-border-base-subdued)` (legacy `#f2f4fa`/`#373a3f`); `border-radius:var(--origin-radius-small)` (legacy 4px); bg `var(--origin-color-background-base-default)` (legacy `#f2f4fa`); `.focused{border-color:border-base-active}` (legacy `#aeb1dd`/`#a0a4d9`); `.error{border-color:border-critical-default}` |
| `.MeetWithInput` | `font 12px/16px; border-bottom:none`; placeholder `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.55)`) |
| `.MeetWithAttendeeListContainer` | `margin-top:8px; display:flex; flex-direction:column; gap:4px` |
| `.MeetWith-findTimeContainer` | `display:flex; align-items:center; text-transform:uppercase; margin-top:14px; width:fit-content`; `.shimmer::before` 25px-wide white 20% gradient sweeping once (`findTimeShimmer 1s ease-out`, delay .5s) |
| `.MeetWith-findTimeButton` | `width:75px; height:27px; padding-top:2px; font 12px/16px 600; bg var(--origin-color-button-primary-fill-default)` (legacy `#aeb1dd`/`#a0a4d9`); colour `…-content-default`; left radii `var(--origin-radius-small)` (legacy 2px); `border-right:1px solid var(--origin-color-border-base-subdued)`; hover/focus glow `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)`; disabled bg legacy `#f6f6f6`/`#363a40`, opacity .4 |
| `.MeetWith-findTimeDurationButton` | `width:56px`; right radii; dropdown icon `margin-left:4px`; list `.MeetWith-findTimeDurationDropdown{width:56px; padding:8px 0; overflow-y:hidden; border-radius:small}` items `padding:9px 8px 7px` |
| `.MeetWith-findTimeEnterShortcutTooltip` | `display:flex; justify-content:space-between; width:204px; padding:0 1px 3px 1px`; text 12px/16px 600; dismiss icon fill `var(--origin-color-text-light-subdued)` |
| `.CalendarAccountList-header` | `position:relative; display:flex; height:16px; margin-bottom:8px; cursor:pointer`; `h2{margin-left:8px; flex:1}`; icon 16×16 fill `#bfc8d2`→`#929dac`; whole header is the dropdown trigger; add icon svg 12×12 (legacy) |
| `.CalendarAccountList-account` | `margin-top:20px`; header `display:flex; justify-content:space-between; align-items:center; gap:8px; cursor:pointer`; title `font 12px/16px bold; ellipsis`; dropdown chevron stroke `rgba(0,0,0,.3)`→`.5`, `.hide` rotates 180° (legacy) |
| `.CalendarAccountList-account-calendar-list.hide` | `display:none`; `.loading{margin:4px 0 8px; display:flex; gap:8px; align-items:center}` text 12px/16px subdued |
| `.calendarAccountDeAuth` | `height:16px`; icon fill/stroke `var(--origin-color-text-critical-default)` (legacy `#e5675c`), svg 14×14 |
| `.CalendarRow` | `display:flex; align-items:center; justify-content:space-between; margin-top:12px; gap:8px; width:100%`; `.CalendarRow-action{display:flex; gap:8px; min-width:0; cursor:pointer}`; `.CalendarRow-name{font 12px/16px; top:1px; ellipsis; colour text-base-default}`; `.Checkbox{15×15}`; checked checkbox fill = swatch hex per colour |
| `.CalendarRow-menu-button` | `display:flex; visibility:hidden (visible on row hover / .tether-enabled); 16×16 (legacy 12×12); ::before inset -4px hit area`; icon `rgba(0,0,0,.3)`→`.5` |
| `.CalendarColorPicker` / `.TextFormatter.color-picker.isMultiRow` | rows gap 2px, buttons gap 3px; `.TextFormatter-button-outer{32×32 circle}` `.isSelected{bg var(--origin-color-text-light-subdued)}` (legacy `#fff`/`rgba(0,0,0,.3)`), hover ring `0 0 0 .6px #909397`; `.TextFormatter-button{26×26 circle; top:9.375%}` with `::before{content:"Aa"}` (origin only) coloured by `--origin-calendar-color-{c}-fill-accepted` / `text-accepted`; `.CalendarRow-menu` tethered `top right`→`bottom right`, offset `0 -16px` |
| `.RecurringAvailabilityList-link` | `height:16px; display:flex; gap:12px; align-items:center`; copy button `display:flex; justify-content:space-between; gap:8px; flex:1; min-width:0`; link icon 16×16 (legacy svg 15px) and menu hidden until row hover / menu open; `.RecurringAvailabilityList-menu .ContactSelectorItem-name{min-width:67px}`; `.CalendarAccountList-de-authed-menu .ContactSelectorItem-name{min-width:94px}` |

### 3.9 Share / booking sidebars

| Element | Spec |
|---|---|
| `.SeeYourWeekPage-sidebar-share-availability h1` / `-recurring-availability h1` | `font 16px/24px normal; margin-bottom:36px` |
| `form` | `display:flex; flex-direction:column; gap:24px`; `.FocusRegion>label{display:block; padding-bottom:8px}` |
| `label:not(.SolidCheckbox)` / `.RecurringAvailability-field-label` | `font 10px/12px bold; colour var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.35)`); `top:-0.5px` |
| `input` | `font 12px/16px; height:20px; background:transparent; ellipsis; colour rgba(0,0,0,.9)` |
| `.SeeYourWeekPage-sidebar-recurring-availability` | bg `var(--origin-color-background-base-accent)` (legacy `#fff`/`#18191a`); `h2{font 12px/16px; padding-top:16px}` |
| Dropdowns `.ShareAvailabilitySidebar-dropdown`, `.RecurringAvailability-dropdown` | `.ContactSelectorItem-name{min-width:272px}`; `.ContactSelectorList{border-radius:4px; padding:4px 0; overflow:hidden}`; item text 12px/24px |
| `.ShareAvailability-add-contact-input` | `width:250px`; `.ShareAvailability-contact-selection` tether margins ±12px |
| `.Attendees-list` | `margin-top:16px; display:grid; grid-template-columns:minmax(0,1fr) max-content; row-gap:4px; grid-auto-rows:20px; font 12px/16px` |
| `.RecurringAvailability-cohosts-list` | `display:flex; flex-direction:column; gap:4px; :not(:empty){margin-top:16px}`; row `display:flex; justify-content:space-between; align-items:center; gap:16px` |
| `.SeeYourWeekPage-sidebar-button-container` | `display:flex; gap:12px; padding:20px 18px` (identical rules under `-share-availability` and `-recurring-availability`) |
| Footer buttons `.SeeYourWeekPage-sidebar-save` / `-cancel` | scoped under `.SeeYourWeekPage-sidebar-share-availability` / `-recurring-availability`: `font 14px/16px 700; position:relative; top:1px; height:auto; padding:10px 12px 6px; border-radius:var(--origin-radius-button-small)` (legacy 2px, uppercase, letter-spacing .06px, `transition:box-shadow 150ms, color 150ms`). **Save**: bg `var(--origin-color-button-primary-fill-default)` (legacy `#aeb1dd`), colour `var(--origin-color-button-primary-content-default)` (legacy `hsla(0,0%,100%,.98)` / carbon `#27292d`); `:hover,:focus,.focus` bg `…-primary-fill-hover` (legacy glow `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)`); `:disabled{cursor:default; background:none; opacity:.4; color:var(--origin-color-button-secondary-content-default)}` (legacy colour `rgba(0,0,0,.15)`, opacity 1, no shadow); `:focus-visible{outline:2px solid var(--origin-color-button-primary-fill-default); outline-offset:2px}` (legacy none). **Cancel**: same metrics; colour `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.4)`), no bg; `:hover,:focus,.focus` → bg `…-primary-fill-hover` (legacy `#aeb1dd`), colour `…-primary-content-default`. Differences vs `.CalendarCreateEvent-save`: `top:1px` (not 2.5px) and no `margin-right:auto` |
| `.ShareAvailabilityPage .SYWCalendarDay-time-marker` | `z-index:3`; `.CalendarEventBlock{z-index:3}` hover 254; `.collapsed .CalendarEventBlock{padding:0}`; `.FakeEventTextContainer{display:none}` |
| `.ShareAvailability-dismissable-tooltip` | `animation:delayedFadeIn 350ms` (0→43% opacity 0 → 1); `.Tooltip-inner{width:256px}`; text 12px/20px bold |
| `.CalendarAvailability-tooltip` | `display:table; width:272px; border-radius:4px; padding:4px 0 0; margin:-1px; border:1px solid var(--origin-color-border-base-default); bg base-default; color #18191b`; header `padding:4px 12px` |

### 3.10 CalendarInvite card

| Element | Spec |
|---|---|
| `.CalendarInvite` | `margin-bottom:16px; border-radius:4px; font 14px/24px normal; top:1px`; bg `var(--origin-color-fill-base-accent)` (legacy `#fafafa`/`#2f3237`); colour text-base-default (legacy `rgba(0,0,0,.75)`) |
| `.CalendarInvite-image` | `height:176px; border-top radii 4px; background-size:cover; background-position-x:50%`; default `https://mail.superhuman.com/~backend/build/default.71079d40541bae2356dc.jpg`; keyword variants `1on1.6353d61d…`, `beach.1ceb2bda…`, `birthday.c7462e0c…`, `call.fe6545d8…`, `coffee.e18118af…`, `dinner.b07e9aa7…`, `drinks.58e94de6…`, `exercise.41673d7e…`, `flight.13ffe387…`, `hike.6cfbf643…`, `breakfast.69edaf44…`, `lunch.61719a54…`, `meeting.d5056882…`, `party.6a392e38…`, `tea.4642958a…` (replace with own imagery) |
| `.CalendarInvite-status-update` | `position:absolute; top:16px; left:24px; margin-left:-7px; border:1px solid rgba(0,0,0,.08); border-radius:4px; background:hsla(0,0%,100%,.95); padding:4px 7px 0; max-width:calc(100% − 24px); color:rgba(0,0,0,.75); font-weight:bold` |
| `.CalendarInvite-rows` | `padding:24px; padding-top:28px`; last row `margin-bottom:0` |
| `.CalendarInvite-row` | `display:flex; flex-direction:row; margin-bottom:16px` |
| `.CalendarInvite-question` | `min-width:92px; inline-block; font-weight:bold` |
| `.CalendarInvite-property` | `padding-left:12px`; `div{padding-top:4px; display:inline; user-select:text; white-space:pre-wrap}`; `-who{max-width:calc(100% − 92px)}`; links colour `var(--origin-color-link-text-primary)` (legacy `#54acdc`); `-about a.CalendarInvite-showmore{font-weight:bold; display:block; margin-top:16px; colour text-base-accent}`; `-about ol,ul{margin-left:16px}`; `-files>div{display:grid; grid-template-columns:repeat(3,minmax(120px,154.16px)); grid-gap:8px}` |
| `.CalendarInvite-eventTime` | `white-space:nowrap` (split on " at", ",", "– " with `<wbr>`) |
| `.CalendarInvite-rsvpButton` | `height:28px; inline-block; border:0; margin-top:-4px; padding:0 12px; margin-left:16px (first 0); font 14px/24px bold; top:1px; border-radius:var(--origin-radius-button-small)` (legacy 2px); colour `var(--origin-color-button-ghost-content-default)` (legacy `rgba(0,0,0,.35)`); inner `div{padding-top:4px; cursor:pointer}` (legacy uppercase); `transition:all 150ms`; hover/focus/active/`.isSelected` bg `var(--origin-color-button-ghost-fill-active)` (legacy `rgba(84,172,220,.12)`, carbon `.15`); legacy hover shadow `rgba(0,0,0,.2) 0 0 8px`; legacy focus glow `0 0 6px 1px #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)`; selected text legacy `rgba(84,172,220,.9)`; hidden in print |
| `.CalendarInvite-rsvpAlert` | `display:flex; flex-direction:column; gap:8px` |

### 3.11 Repeat modal, EDIT datetime field, settings dialog

| Element | Spec |
|---|---|
| `.CalendarCreateEventRepeat-overlay` | `z-index:3005`; popups `.CalendarCreateEventRepeat-popup{z-index:3006!important}` |
| `.CalendarCreateEventRepeat` | `width:550px; padding-top:20px; display:flex; flex-direction:column; align-items:flex-start; border-radius:var(--origin-radius-large)` (legacy 4px); bg `var(--origin-color-background-base-default)` (legacy `#fff`/`#18191a`); shadow `0 8px 20px rgba(0,0,0,.1), 0 15px 20px rgba(0,0,0,.04), 0 0 10px rgba(0,0,0,.1)`; colour text-base-default |
| `-body` / `-title` / `-fields` | body `width:100%; padding:0 32px 8px`; title `font 16px/24px`; fields `display:flex; flex-direction:column; align-items:flex-start; gap:12px; margin-top:24px; font 12px/16px` |
| `-frequency`, `-row` | `display:flex; gap:8px (frequency 4px); align-items:baseline; top:1px; min-height:24px`; first span width 44px (frequency) / 40px (row) / 32px (weekdays prefix); dropdown value 12px/16px 400; caret 12×12 |
| `-frequency-list` / `-monthly-pattern-list` | `padding:4px 0`; item name `min-width:35px; padding:0 12px` / `min-width:128px; padding:0 20px` |
| `-weekdays` | `display:flex; column-gap:6px`; `-weekday{40×24; border-radius:8px; cursor:pointer; colour text-base-default (legacy rgba(0,0,0,.6)); bg ghost-fill-default}`; `.isSelected{font-weight:600; bg var(--origin-color-button-ghost-fill-active) (legacy hsl(220,45%,97%) / #aeb1dd); colour ghost-content-default (legacy #8892b9 / #27292d)}`; hover bg `ghost-fill-hover` (legacy `rgba(0,0,0,.1)`); focus-visible outline `2px solid primary-fill` offset 2px (legacy `5px solid #aeb1dd`) |
| `-ends` | `display:flex; flex-direction:column; align-items:flex-start; gap:8px`; RadioButton 12px/16px, icon 12×12 `margin:0 8px 0 0`; `-ends-option{display:flex; align-items:baseline; gap:4px}`; `.isInactive` inputs colour text-base-subdued |
| `.Day-input` (counts) | `font 12px/16px 400; min-width:16px; margin-bottom:-4px` ; end-date `.CalendarDatePicker-input{field-sizing:content; min-width:20px; border-bottom:1px solid var(--origin-color-border-base-subdued) (legacy rgba(0,0,0,.1)); background:transparent}` focus `2px` `border-base-active` |
| `-footer` / `-action` | footer `display:flex; justify-content:flex-end; gap:8px; width:100%; padding:16px 20px`; action `font 14px/20px; top:3px; padding:8px 12px 4px; border-radius:var(--origin-radius-button-small)` (legacy 2px uppercase bold); default colour text-base-subdued (legacy `rgba(0,0,0,.4)`); `.isPrimary`/hover/focus/active bg `primary-fill-default` (hover `-hover`, active `-active`), colour `primary-content-default` (legacy `hsla(0,0%,100%,.98)`); legacy glow `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)`; `:disabled{opacity:.4; background:unset; cursor:default}` |
| `.CalendarEditDatetimesField` | `width:100%; display:flex; flex-direction:column; gap:12px`; row `display:flex; row-gap:12px`; `.CalendarDatePicker{width:80px}`; range `display:flex; column-gap:6px`; separator 12px/12px `top:3px`; inputs `font 12px/16px; border-bottom:2px solid transparent; padding-bottom:2px; field-sizing:content; min-width:20px`; date input max 72px; time inputs max 52px; timezone input 266px; focus `border-base-active`, `.error` critical |
| `-allDayToggle` | `display:flex; column-gap:18px; margin-left:auto`; label `font 12px/12px; top:3px; border-bottom:2px solid transparent; padding-bottom:2px` `.active` border-base-active |
| Slider `.SliderContainer.switch` | `30×16`; track `border-radius:16px; transition:.4s; bg var(--origin-color-background-neutral-default)` (unchecked legacy grayscale filter); checked bg `var(--origin-color-fill-activated-accent)` (legacy `#57adda`); knob 12×12 white at `left:2px; bottom:2px`, checked `translateX(14px)`; keyboard focus outline `2px solid border-base-active` offset 2px |
| Time dropdowns | `.CCESelectorList{max-height:168px; z-index:2000}` items 12px/12px; `-startTimeDropdown{width:80px}` items `padding:10px 0; text-align:center`; `-endTimeDropdown{width:160px}` items `padding:10px 16px; display:flex`, duration label `margin-left:auto; colour text-base-subdued` |
| `.CalendarSettings` | `.CalendarSettings-content{display:flex; flex-direction:column; gap:20px}`; `section h2{font 12px/20px bold; top:3px; margin-bottom:8px}` (links/notifications headers 4px); `.Dialog-header{margin-bottom:20px}`; `.CalendarSettings-options{display:flex; flex-direction:column; gap:4px; li{display:flex; align-items:center; height:20px}}`; `.TimezoneInput{margin-left:20px; width:254px}` dropdown 286px; `.MeetingLinks{font 12px/20px; margin-left:2px; options gap 4px}`; `.CalendarSettings-provider-auth{display:flex; column-gap:16px}`; `button.CalendarSettings-provider-wrapper{display:flex; column-gap:8px; colour var(--origin-color-link-text-primary)}` svg 16px; `.CalendarSettings-zoom{margin-top:8px}` separator bold `margin-inline:6px`, "Sign out" 12px subdued; `.CalendarSettings-accounts{gap:4px; margin-bottom:8px; li{padding-inline:8px; margin-inline:-8px; border-radius:2px}}` hover bg `background-base-subdued` (legacy `#f2f4fa`) reveals `.CalendarSettings-accounts-remove` (12px/24px subdued, `opacity:0→1`); avatar 16×16 `margin-top:4px`; `.notifications{font 12px/20px; colour link-text-primary}` |
| `.DeleteCalendarEvent-Dialog`, `.EditCalendarEvent-Dialog` | `width:340px; padding:12px 28px 20px 16px`; header 14px |
| `.SidebarCalendar .heading` | `display:flex; padding:32px 2rem 24px 2rem; font 16px/24px; colour text-base-default`; `.title{flex:0 0 auto; min-width:90px; margin-right:12px}`; `.chevrons{display:flex; flex:1 0 auto; margin-top:-1px}`; `.TodayHoverTrigger{margin-left:auto}`; icons 14×14 fill icon-base-default (legacy opacity .3→hover), transition 150ms; `.spinner{position:absolute; top:200px; centred}` |

### 3.12 Classes not covered above (audit against `index/css_classes.txt`)

| Class | Status | Styles / role |
|---|---|---|
| `.SeeYourWeekPage-back-gutter` / `.SeeYourWeekPage-back-button` | CSS only (no JS emits them — legacy "back" layout) | gutter `width:calc(40px + 2rem); display:flex; justify-content:center; align-items:flex-start; border-right:1px solid #ecedf0` (carbon `#363a40`); button `margin-top:24px`; sibling `.SeeYourWeekPage-calendar-container{width:100%; flex-shrink:1}` |
| `.SYWPage` | CSS only | hidden with other shells while an attachment preview is open: `.MainContainer.has-attachment-preview .SYWPage{display:none!important}` |
| `.SYWWeekdayHeader-all-day-events-spacer` | CSS only | `flex:1` filler inside the all-day row |
| `.Attendee-calendar` | CSS only (exclusion) | `.Attendee-hoverable:not(.Attendee-calendar):hover/:focus{background:var(--origin-color-background-base-subdued)}` (legacy `#e6e8f0` / `#555b64`) — calendar-type attendee rows get no hover fill |
| `.CalendarAvailabilityItem`, `.CalendarAvailabilityItem-header`, `.CalendarAvailabilityItem-header-text`, `.CalendarAvailabilityItem-separator`, `.CalendarAvailabilityItem-text` | JS + CSS (inside `.CalendarAvailability-tooltip`, the compose "insert availability" picker) | header `padding:4px 12px`; header-text `13px/24px` colour text-base-subdued (legacy `rgba(0,0,0,.5)`); item = `button` `display:block; width:100%; position:relative; cursor:pointer; padding:4px 12px; nowrap; ellipsis; border:none; text-align:left`; `.isRecurringAvailability{padding-inline:24px}`; `:hover`/`.isSelected` bg `var(--origin-color-fill-active-default)` (legacy `hsl(220,45%,97%)` / `#464b53`); separator `height:0; width:100%; margin:0; border-top:1px solid var(--origin-color-border-base-subdued)` (legacy `#ededed`/`#5f6165`); text 13px (Windows 1dppx 14.01px) |
| `.CalendarCreateEvent-sidebar-suggestions` | JS + CSS | `CCESelectorList[data-simplebar]` in the sidebar form: `width:100%; max-width:calc(clamp(260px,423px,24.47vw + 33*(1440px − 100vw)/480) − 20px)`; `.simplebar-wrapper{display:flex}`, content `flex-grow:1`; items `white-space:nowrap`. (Also `.CalendarCreateEvent-calendar-list{max-height:40vh; z-index:101}`) |
| `.CCESelectorList-positioning-frame` / `.CCESelectorList-positioned-content` | JS + CSS | bottom-aligned dropdown frame (`useBottomAlignedFrame`, list opens *above* the input): frame gets inline `height:maxHeight, background:transparent, boxShadow:none, pointerEvents:none` and `filter:drop-shadow(0 2px 8px rgba(0,0,0,.1))`; `.simplebar-content{display:flex; flex-direction:column; justify-content:flex-end; min-height:100%}`; positioned-content bg `var(--origin-color-background-base-default)` (legacy `#fff`/`#2f3237`), `border-radius:var(--origin-radius-small)` |
| `.CalendarCreateEvent-summary-placeholder` | JS + CSS | `PlaceholderRender singleLine` shown instead of the title input while an AI instant event is streaming with no summary yet; `.PlaceholderRender-line{height:24px; margin:0}`; carbon shimmer gradient `rgba(255,255,255,.1→.15→.1)` |
| `.CalendarInvite-property-where` | JS + CSS | shares `overflow-x:overlay; overflow-wrap:break-word` with `-about` / `-video-link`; links `#54acdc` (origin `var(--origin-color-link-text-primary)`) |
| `.CalendarList` (+ `.calendarsList`, `.accountHeader`, `.accountHeaderContainer`, `.loading`) | JS + CSS | generic per-account calendar checklist (`calendarsByAccount`, optional colour swatch → `CALENDAR_COLOR_PICKER` region, `ChangeCalendarColor`); used by the Notification Settings dialog. `.calendarsList{overflow-x:hidden; padding:10px; margin:-10px}`; `.accountHeader{font 12px/20px bold; top:3px; colour text-base-default}`; loading row "Loading calendars · spinner" |
| `.CalendarSettings-accounts-row` / `.CalendarSettings-accounts-avatar` / `.CalendarSettings-accounts-email` / `.CalendarSettings-accounts-primary` | JS + CSS | row `display:flex; gap:8px`; avatar `16×16; align-self:flex-start; margin-top:4px` (initials fallback, `ACCOUNT_COLORS`, font 10px); email `12px/24px; top:1px; colour text-base-default` (legacy `rgba(0,0,0,.8)`); `li:not(.CalendarSettings-accounts-primary):hover,:focus-within{background:var(--origin-color-background-base-subdued)}` (legacy `#f2f4fa` / carbon `#eaeaea`) and reveals `.CalendarSettings-accounts-remove`; the primary (mail) account row is `.CalendarSettings-accounts-primary`, has no hover and no "Remove Account" button |
| `.CalendarSettings-personalization` / `.CalendarSettings-personalization-description` / `.CalendarSettings-personalization-link` | JS + CSS (flag `SELF_PERSONALIZATION`) | section `h2 "Personalization"`; description `12px/16px; top:1px; colour text-base-default` (legacy `rgba(0,0,0,.8)`): "Tell Superhuman AI how to schedule for you with [Personalization]." — link → `ShowPersonalizationSettingsModal(CALENDAR_SETTINGS)` |
| `.CalendarSettings-spinner` | JS + CSS | small spinner shown while signing out of Zoom (aria "Signing out of Zoom"); svg fill/stroke `var(--origin-color-text-base-subdued)` (legacy `#b2b2b2`) |
| `.CalendarSettings-zoom-separator` | JS + CSS | `" • "` between Zoom e-mail and "Sign out": `font-weight:bold; margin-inline:6px`; separator and button colour `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.4)`) |
| `.CreateEventAttendeesField-attendee-content-container` | JS + CSS | `display:flex; align-items:center; margin-right:auto` — wraps avatar/swatch/name inside an attendee row |
| `.CreateEventAttendeesField-attendee-email-tooltip` | JS + CSS | `min-width:0`; `+ .HoverIntent{margin-left:auto}` (HoverTrigger that shows `Name <email>`) |
| `.CreateEventAttendeesField-selector-list` | JS + CSS | attendee suggestions list: `z-index:2000`; in SYW (`.CalendarCreateEvent-ScrollBar.seeYourWeek ~ &[data-simplebar]`) `max-width:420px`, items `padding-left/right:12px`, `.CreateEventAttendeesField-contact-email{12px/16px; top:1px}` |
| `.CreateEventConferenceField-label` | CSS only | `.CreateEventConferenceField-wrapper.showPlaceholder &{margin-right:10px}`; the live label uses `CalendarCreateEvent-label-text.meet` |
| `.CreateEventInputContainer` (`.error`, `.focused`) | JS + CSS | wrapper `div` rendered by `CCEInput` around the `<input>`; `.TimezoneInput .CreateEventInputContainer{flex:1 0 auto}` |
| `.Day-input-invalid` | JS + CSS | set when the repeat count/interval fails validation; `border-color` & `color: var(--origin-color-border-critical-default)` (legacy `#ef8e8e`), same as `:invalid` |
| `.EventDetails-gutter`, `.EventDetails-edit-event`, `.EventDetails-openCalendar`, `.EventDetails-icon-container`, `.EventDetails-icon`, `.EventDetails-row-icons`, `.EventDetails-deleteEvent`, `.EventDetails-row-email-attendees-button` | CSS only (legacy popover layout, no JS) | gutter `padding:16px`; edit-event `margin-left:auto; height:20px` svg 16×16, button `padding:0 8px; margin:0 -8px`; openCalendar `padding:15px 20px 16px 38px; border-top:1px solid #ededed` (carbon `#5f6165`, bg `#2f3237`); icon-container `32×32`; icon `13×13; padding:9.5px; opacity:.3→.5`; row-icons `display:flex; margin-left:auto; gap:18px; left:10px` (`:has(.EventDetails-deleteEvent)` left 9px; deleteEvent `top:-1px`); email-attendees-button svg `15×11`, stroke opacity .3 |
| `.MeetingLinks-options` | JS + CSS | radio list in Calendar Settings → Meeting Links: `display:flex; flex-direction:column; gap:4px` |
| `.ProviderSelector-dropdown-button` / `.ProviderSelector-dropdown-selector` / `.ProviderSelector-selected-text` | JS + CSS | provider `DropdownSelector` used in the RSVP sign-in alert and `SidebarTakeOver`: selected text colour `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.75)`; inside `.Alert` on carbon `rgba(0,0,0,.75)`); caret fill `var(--origin-color-icon-base-default)`; list `z-index:3006!important` |
| `.RecurringAvailability-dropdown-contact-input` / `.ShareAvailabilitySidebar-dropdown-contact-input` | JS (RA) / CSS | modifier that *excludes* contact dropdowns from the duration/conferencing-dropdown rule `…-dropdown:not(.…-contact-input) .ContactSelectorItem-name{padding-top:0}` + `span{12px/16px}` |
| `.SchedulingSettings-Container` / `.SchedulingSettings-SignIn` | JS + CSS | container `display:flex; flex-direction:column; gap:20px; margin-top:20px`; sign-in line `12px/16px; top:1px; colour` (legacy `rgba(0,0,0,.6)`) "Sign in [with Google] or [with Microsoft] to add calendars from other accounts." |
| `.ShareAvailability-dismissable-tooltip-text` | JS + CSS | 12px text inside the dismissable share-availability tooltip (see §3.9) |
| `.CalendarCreateEventRepeat-monthly-pattern-list`, `.CalendarEventDescription-Editor-focused`, `.CreateEventAttendeesField-contact-email` | already covered above via shorthand | — |
| `.CalendarInvite-image-1on1`, `-beach`, `-birthday`, `-breakfast`, `-call`, `-coffee`, `-dinner`, `-drinks`, `-exercise`, `-flight`, `-hike`, `-lunch`, `-meeting`, `-party`, `-tea` | JS + CSS | each only overrides `background-image` with its hashed `/~backend/build/{keyword}.{hash}.jpg` (§3.10); full names: `CalendarInvite-image-1on1 CalendarInvite-image-beach CalendarInvite-image-birthday CalendarInvite-image-breakfast CalendarInvite-image-call CalendarInvite-image-coffee CalendarInvite-image-dinner CalendarInvite-image-drinks CalendarInvite-image-exercise CalendarInvite-image-flight CalendarInvite-image-hike CalendarInvite-image-lunch CalendarInvite-image-meeting CalendarInvite-image-party CalendarInvite-image-tea` |

---

## 4. Behavior & interactions

### 4.1 Opening / closing

| Action | Trigger | Effect |
|---|---|---|
| Open Day (SYD) | key `0` (in compose: mac `⌘ shift 0`, else `alt 0`); footer calendar icon click cycles; command "Open Day" (aliases "Open Daily Calendar", "Day View", "See My Day", "See Your Day") | `ShowSeeYourDay` sets `rightPane.calendarDate` (today, or the invite's start date when a thread with an invite is open), loads that day via `calendarStore.getEvents(rangeStart 00:00, rangeEnd 23:59:59)` into `calendar.cache[date]`. 3rd consecutive prev/next shows hint tooltip `SEE_YOUR_WEEK_REMINDER` |
| Open Week (SYW) | key `2` (not in compose); command "Open Week" (aliases "Open Calendar", "Open Weekly Calendar", "Week View", "See My Week", "See Your Week", "Open Calendar Week"); footer tooltip | `ShowSeeYourWeek({focusedDay, source})`: hides settings menu, saves `previousFocusRegion`, sets focus region `SEE_YOUR_WEEK` (or `CALENDAR_CREATE` if a draft is open), clears `rightPane.calendarDate`, `SetSeeYourWeekDay(focusedDay ?? draft.eventStart ?? today)`. Hint tooltips suppressed 2s (`body.hide-tooltip`) |
| Close | `0`, `⌘shift0`/`alt+0`, `1`, `esc` (when no popover), command "Close Calendar" | `HideSeeYourWeek({navigateBack:true})`: `renderMode=CREATE_EVENT`, `activeDate=null`, `wasClosed=true`; AVAILABILITY contexts reset `shareAvailability.*`; cancels Find Time; `urlBar.back()` else show home thread list + focus first thread; restores previous focus region |
| Jump to Date | command "Jump to Date" (aliases "Go to Date", "Change day") | opens `ChangeCalendarDay` palette |
| Week fetch | on open and on every week change (debounced 50ms) | `UpdateCalendarWeekCacheAction` for `[weekStart−7, weekStart+14)` initially; `forward` → `[+0,+28)`; `back` → `[−21,+7)`. `isLoading` true until the latest request resolves; spinner shown only when no events are cached |
| Sync source | background worker | `calendarStore.getEvents` reads SQLite `events`/`events_with_account`; Google via `/~backend/gcal` proxy; Microsoft via `/~backend/v3/microsoftCalendar.proxy` (§5) |

### 4.2 Keyboard shortcuts (mousetrap strings; region-scoped)

| Context | Keys | Action |
|---|---|---|
| Mail app | `0` | Toggle See Your Day (in compose: `mod+shift+0` mac / `alt+0`) |
| Mail app | `2` | Open Week (disabled while compose focused; use ⌘K → "Open Week") |
| Mail app | `b` | Create Event (`shift+b` = "Create Empty Event", AI accounts) |
| Mail app, compose | `mod+shift+a` | Share Availability (in a focused draft → `OpenCalendarAvailabilitySnippetAction`; else `OpenShareAvailabilityAction`) |
| SYW/SYD regions | `=`, `shift+=`, `mod+shift+=`, `plus`, `j`, `n`, `right` | Next week (SYD: next day) — repeater |
| SYW/SYD regions | `-`, `shift+-`, `mod+shift+-`, `k`, `p`, `left` | Previous week/day — repeater |
| SYW/SYD regions | `space`, `t` | Today |
| SYW regions | `0`, `mod+shift+0` (mac) / `alt+0`, `1` | Close calendar |
| SYW regions | `b`, `shift+b` | `ShowSYWCreateEventAction({source:"syw_shortcut"})` (DEFAULT mode only, no popover open) |
| SYW regions | `esc` | If an event popover is open: close it; else close SYW |
| SYW regions (DEFAULT / FIND_TIME) | `m` | Focus Meet With input (`SEE_YOUR_WEEK_SIDEBAR_MEET_WITH`) |
| Meet With input | `mod+shift+=` / `mod+shift+-` | Next/prev week (repeater), `esc` cancel Find Time |
| SYW sidebar | `tab`/`shift+tab` | swallowed unless inside the top bar |
| While creating/editing (tooltips) | `⌘ shift –`, `⌘ shift =`, `⌘ shift 0` | Prev week, next week, today (moves the draft by days / to today) |
| Create form (region commands) | `mod+enter` Save Event; `mod+shift+,` Discard; `esc` closes dropdown first, then confirm discard | |
| Repeat modal | `mod+enter` Done; `esc` close date picker, else Cancel | |
| Share / booking sidebar | `mod+enter` Insert/Save; `esc` Cancel; `mod+shift+=`/`-` week nav | |
| Invite card | `enter`/`space` RSVP focused button; `escape` → thread messages; `right`,`down`,`ctralt+j`,`ctralt+n`,`tab` next button; `left`,`up`,`ctralt+k`,`ctralt+p` previous | |
| Colour picker | `left/right` (repeat) cycle; `up/down` rows; `mod+left/right/up/down` first/last; `tab`/`shift+tab`; `mod+o`/`mod+shift+o`; `enter`/`space` confirm; `esc` revert | |
| Event popover | `escape` close (closes alert first) | |
| Notifications | `z` Undo | |
| Dialogs | `esc` close; `mod+enter` primary | |

Shortcut reference panel ("calendar" group): Open Day `0`, Open Week `2`, Previous Day/Week `–`, Next Day/Week `=`, Share Availability `⌘ shift A`, Create Event `B`, Create Empty Event `shift B`.

Footer calendar icon tooltip: "Open Day" `[0]` (with modifiers in compose), "Open Week" `[2]` or `⌘ K → Open Week`, "Create Event" `[B]` or `⌘ K → Create Event`. Top-bar tooltips: "Previous Week" `–`, "Next Week" `=`, "Today" `t` (creating: `⌘ shift –/=/0`), "Create Event" `b`.

### 4.3 Week grid interactions

* **Week range**: `getWeekRange(activeDate, startOfWeek)`; weekends filtered out when `calendar/showWeekends` is false (not in AVAILABILITY modes). Start of week from `calendar/weekStartsOn` (flag `CALENDAR_WEEK_START`; 0 Sunday default, 1 Monday).
* **Events per column**: for each day, events from `calendar.cache[iso]` plus `additionalEvents` (the draft) spanning the day; filtered by `shouldRemoveEvent` (declined events hidden unless `showDeclinedEvents` or the event is the open popover/invite) and by enabled calendars; sources `cce`/`share-availability`/`find_time_meet_with` always pass. All-day events are de-duplicated per calendar by `id-start-end-source`. Multi-day timed events are clipped to the day (`isTail`).
* **Layout** (`dayLayout`): events sorted by start then longer-first; a tree is built where an event starting inside another becomes its child; children indent (`xOffset` = parent offset + parent width, "tight indentation" of 5% when ≥30 min later), width = `100/depth` for roots, children `min(parentWidth(+parentWidth−5 if tight), (100−(parentX+5))/depth)`, final width ×1.7 for roots with children else `max(w, 100−x)`, clamped to `[100/3, 100−x]`, `xOffset ≤ 90`. A single longer child is promoted to root.
* **Attendee columns**: when Meet With / CREATE / EDIT has guests with loaded calendars, each day shows one `AttendeeEventColumn` per calendar (user first unless `showOrganizerEvents=false`). With ≥2 attendees (≥3 incl. user) columns collapse except the hovered/expanded one (`expandedCalendar` set on hover via `HoverOverIntent`; collapsed columns render merged busy blocks with text hidden). Draft/availability/find-time events render full-width (`FullWidthEvent`) on top; events overlapping a share-availability slot in a column are `indentedEvents` inside `.SYWCalendarDay-overlapping-slots` (inset 5%, or 10% ≤1024px).
* **Hover indicator**: pointer move over bodies → 15-min snapped minute offset → `SYWAddEventIndicator` line in the column area and `.addEvent` label in the axis. Hidden while a popover is open (`eventDetailsOpen`) or in FIND_TIME, and during event-body drags.
* **Click empty slot** (`onPseudoClick`, <6px movement): `onClickNonAllDayEvent(date, "standard", 30)` → in DEFAULT creates a 30-minute draft at the snapped time (opens CalendarCreateEvent popover); in AVAILABILITY creates a slot of the selected duration; past clicks in AVAILABILITY → `onClickedInThePast` (ignored). Disabled when a popover is open (popover closes on outside mouseup) or in FIND_TIME.
* **Drag on empty slot**: start → 15-min draft at pointer, update → `changeEventTimeForDragOnCalendarBody` (end = max(start+15, pointer)), cursor `ns-resize`. Auto-scroll when within 20px of the scroller top/bottom: every 15ms scroll by 11px to the next grid line.
* **Drag existing event**: body drag = move (keeps duration; all-day row drags move by whole days, `direction:x`), bottom 8px `CalendarEventBlockDragArea` = resize end (min 15 min after start). Allowed for the draft (`cce`), for `share-availability` slots, and in DEFAULT for events where `hasEditPermission` (organizer + writer access; unsynced events need flag). Dragging a DEFAULT-mode event enters EDIT (`isDragDirectEdit`, z 251) and on release runs `OnSaveCalendarEvent(…,"EDIT",{showTemporalConfirmationModal:false})` then `CloseCalendarEditAction("drag_end")`. Non-editable events use `usePositionallyRestrictedDrag`: translate limited to ±11px (half pointer delta) and notification "You do not have permission to edit this event."; the transform is removed on pointer release.
* **Select event**: click → `calendar.tooltipEvent = event` (opens `EventDetails` in `SYWPopup`); `find_time_meet_with` slot click → `ShowSYWCreateEventAction` with that range. Double-click editable event → `ShowCalendarEditAction` (unless Meet With has attendees in SYW). Clicking a `cce`/`share-availability` block does nothing.
* **Popover for the draft**: while CREATE/EDIT, `CalendarEventEditorModal` is tethered to the draft block (or to `.SYWCalendar-weekend-create-anchor` when the draft falls on a hidden weekend; `.left` if week starts Sunday and start is Sunday, else `.right`). Repositions on height change, mode change, drag end. When the draft's start moves outside the visible week, `setWeek(start)` then `scrollIntoView`.
* **Now line**: `Clock` ticks every 30 000 ms; only on today's column; hidden in RECURRING_AVAILABILITY.
* **All-day header**: pointer-down + move across days selects a day range (`onClick(start,end)` → draft all-day event); `max-event-count` ∈ {1,2,3} = min(3, max rows); dragging a `cce` all-day event re-renders it in an absolutely positioned `.EventBeingEdited` row.
* **Scroll sync**: axis, visible scroller and hidden horizontal header scroller mirror `scrollTop`/`scrollLeft` with re-entrancy guards. `scrollToEvent(event, "centered"|"static")` exposed for navigation from notifications.
* **Timezones**: `calendar/showAdditionalTimezones` + `calendar/additionalTimezones[0].ianaId` adds a second axis column; `withMinuteOffset` when the offset isn't a whole hour; clicking a tz label opens `CALENDAR_SETTINGS` with `focusTarget:"secondaryTimezone"`.
* **Metrics**: `ui.render_calendar_events`, `ui.calendar_change_date`, `ui.calendar_event_drag`, `ui.show_calendar_event`, `ui.hide_calendar_event` (implement as no-ops).

### 4.4 EventDetails popover

* Opens for `calendar.tooltipEvent`; closes on `escape`, outside `mouseup` (anything not inside `.EventDetails`/`.Notification`), date change, drag start, or `expand_attendee_calendar` with >2 columns.
* Header title: `summary` or "Busy" (attendee/hidden) or "(No title)"; `canEdit` = `hasEditPermission && mode DEFAULT && (no Meet With attendees || not SYW)`; clicking a `.canEdit` value opens `ShowCalendarEditAction` focusing that field (summary → `CALENDAR_CREATE_SUMMARY`, date → `…_START_DATE`, times → `…_START_TIME/END_TIME`, where → `…_LOCATION`, who → `…_ATTENDEES`, description → `…_DESCRIPTION`, conference → `…_CONFERENCE`); clicks on links or with a text selection do not open edit.
* When row: `E, MMM d` (+`, yyyy` if either end not this year) `·` `h:mm a` ` – ` [`E, MMM d` `·`] `h:mm a`; all-day → `E, MMM d` `(all day)` or `E, MMM d – E, MMM d`; recurring → " (recurring)" or (flag `RECURRING_EVENT_CREATION`) a description line such as "Weekly on Monday", "Every 2 weeks on Mon, Wed until Mar 3, 2026", "Daily, 13 times".
* Conference row: label/button by solution — Microsoft Teams → "Teams"/"Join Teams Call"; Zoom → "Zoom"/"Join Zoom Call"; hangoutsMeet/"Google Meet"/"Hangouts Meet" → "Meet"/"Join Google Meet" (uri gets `authuser` for the account); other video → "Video"/"Join Meeting"; phone/sip → "Phone"; fallback "Link". Link text = label without scheme; hover shows copy tooltip (`EventDetails-copy-tooltip` max-width 400px). Drafts without a link yet: "Link will be added momentarily" (online) / "Link will be added when online".
* Where row: location text (Google Maps / URL detection) unless identical to the conference URL or "Microsoft Teams Meeting"; rooms (resource attendees, flag `CALENDAR_ROOMS_SUPPORT`) listed with declined badge + tooltip "This room is not available.".
* Who row: attendees sorted organizer → accepted → declined → tentative → needsAction (each group by email); self gets the local `myRsvp`; hover tooltip shows `Name <email>` with copy; `(optional)`, `(organizer)`.
* Menu: Edit (editable), Delete (`hasDeletionPermission` = unsynced or writer access), "Email guest"/"Email guests" (DEFAULT, other attendees exist → compose with subject=summary, to=guests), "Open in Google Calendar"/"Open in Outlook Calendar" (needs `htmlLink`, not attendee/hidden; Google resolves the instance `htmlLink` first and appends `authuser=<account>&shxr=0`).
* Delete: recurring or `shouldPromptForDeletionNote` (organizer with other attendees) → `DELETE_CALENDAR_EVENT` dialog; else immediate `DeleteCalendarEvent` with notification "Event deleted." / "Event will be deleted when online." + Undo (`z`) → "Event deletion undone.".
* RSVP footer (if the user's calendar is writable or the invite can be answered): buttons Yes/Maybe/No; recurring events show alert "RSVP {Yes|Maybe|No} to recurring event" with radios "This event" / "All events" and OK/Cancel. Response goes through `calendarStore.rsvpToCalendarEvent({event, myRsvp, modifySingleRecurringInstance})`; refreshes the affected days; notification "Responded Yes|Maybe|No to this event|all events." or "RSVP will be sent when online.".

### 4.5 Create / edit event

* **Entry points**: `b` / "Create" button / top-bar / grid click or drag / Find Time slot / AI. Command "Create Event" aliases: "Instant Event", "Create Event with AI", "New Instant Event", "Create Instant Event", "Create Calendar Event", "New Event", "Add Event", "Create Meeting", "Send Invitation" ("Create Empty Event" aliases: "Empty Event", "Create Empty Calendar Event", "New Empty Event", "Add Empty Event"). `ShowSYWCreateEventAction` with no range: start = active date at the next :00/:30 from now (rolls to next day after 23:30), end = +30 min; default calendar = `getCreateEventDefaultCalendar`. With Meet With attendees: summary auto "{Me} / {A} / {B}" (≤2 guests, first names) and attendees prefilled. `ShowCalendarCreateAction` builds the draft (§5.3) with `meetingProvider = userSettings.calendar.defaultMeetingLink ?? UNSET`, `activeFields`, persists to session storage, sets `isCreatingEvent`, focus `CALENDAR_CREATE`. If a draft already exists: ConfirmAction "Discard this event?" / "Your changes will not be saved." / "Discard" / "Cancel".
* **Edit**: `ShowCalendarEditAction({calendarEvent, fieldToFocus})` copies id, summary, start/end, calendar, description, location (rooms stripped), attendees, meeting provider/conference data, zoom data, `originalStartTime`, colour; `dirtyFields` tracked for recurring update scope.
* **When field (CREATE)**: free-text natural language parsed by `TimeSuggest` (duration + timezone aware, e.g. "tomorrow 2 pm 30 min new york"); suggestions list `.CreateEventWhenField-selector-list` rows = `{Dow}, {Mon} {ord} · {h}:{mm}[ {TT}] – {h}:{mm} {TT}[ TZ]` + duration ("30 mins", "2 hrs", "all day", "3 days", "2 wks", "6 mo", "1 yr"); local-time hint shown when a foreign timezone is parsed. Submitting moves the week if needed. **Edit** uses `CalendarEditDatetimesField` (15-min time lists; end list shows durations; typed times validated against several formats; end < start rolls to next day; "All day" slider; timezone input).
* **Attendees**: contact autocomplete (name + email with highlighted match); when the thread has participants and the field is empty: suggestion "Everybody in this conversation" (≤200). Each attendee row shows avatar, swatch of that guest's calendar colour (loaded via `FetchAttendeeCalendarAction`, max `cR.cX8` = **7** calendars, 20 days from the week's Sunday), "(optional)" or "(busy)"/"(OOO)" (overlap with the draft time; transparent/needsAction ignored), optional toggle (tooltip "Mark Optional"/"Mark Required"), Remove (tooltip "Remove"). Collapsed to 4 + "+ N more" when >5 and not focused (sidebar). Click name tooltip → compose to that person (shift = pop out). Invalid emails → alert "Please enter a valid email address for each guest." (title "Almost there…").
* **Repeat (CREATE)**: presets `Does not repeat`, `Daily`, `Weekly on {EEEE}`, `Monthly on the {nth} {EEEE}`, `Monthly on the last {EEEE}` (if applicable), `Annually on {MMM d}`, `Every weekday (Mon to Fri)`, `Custom` (opens modal). Modal defaults: frequency weekly, interval 1, weekday = anchor day, end "Never"; "On" date default anchor+3 months; "After" default 13; counts clamped 1..999; Done disabled for weekly with no days. Output `recurrenceOptions = {pattern:{type: daily|weekly|absoluteMonthly|relativeMonthly(index?)|absoluteYearly, interval, daysOfWeek?}, range:{type:noEnd|endDate(endDate yyyy-MM-dd)|numbered(numberOfOccurrences)}}`.
* **Meeting link**: provider ∈ `GOOGLE_MEET | ZOOM | MICROSOFT_TEAMS(+ variants) | UNSET | UNKNOWN`. Google Meet: `gcal.createConferenceData(calendarId, account)` on open → states `loading` ("Adding link…") → `data` (link shown) ; offline → "Link will be added when online"; Teams → "Link will be added when event is saved" until saved; Zoom → `zoomService.createPlaceholderMeeting()` (`type:3`) → link; `signed-out-of-zoom` shows sign-in; `error` state. Close (×) removes provider (Teams on Microsoft EDIT cannot be removed). Commands "Add/Remove Google Meet Link", "Add/Remove Teams Link". Unused Zoom meetings are deleted on save/discard.
* **Location**: Google Places autocomplete (`useLocationAutocomplete`) grouped "Places"; with rooms flag also "Rooms" group (building · floor · "Capacity: n"), selected rooms become resource attendees; room availability check marks `.unavailable-room` and tooltip "This room is not available.". Microsoft rooms need admin consent: "Superhuman needs access to your organization's meeting rooms…", "Ask your admin to enable room access".
* **Description**: rich-text `CalendarEventDescription` editor. **Calendar picker** (CREATE): writable calendars grouped by account (`groupHeader` rows), displayed as "{summary} · {account}" when ambiguous.
* **Validation on Save**: title missing → "Please enter a title for your event."; no time → "Please pick a date and time for your calendar event." (alerts titled "Almost there…"); Zoom link missing → title "Sorry!" "We've encountered an error with Zoom. Please try to remove and add the link again.". CREATE with a 1:1-looking title and no other human attendee → ConfirmAction "Did you forget to add an attendee?" / "This looks like a 1:1, but there are no other attendees on the event." / ok "Save without attendee" / cancel "Add attendee". EDIT of a recurring event → `EditCalendarEvent-Dialog` (scope radios, then "Send an update?" when guests exist and `shouldPromptSendNotifications`). If the draft fails model validation the alert "Invalid event. Please edit." is shown and the form re-enters edit. If the event lies in the past (and `showTemporalConfirmationModal` is not false, e.g. not a drag-end save) → ConfirmAction title "Temporal anomaly…", text "You selected a time in the past!", ok "Make History". Backend failures surface as "Event deletion failed." / "Event update failed." (type error).
* **Save results**: create → `CreateCalendarEvent` (optimistic local event, `calendarStore.createCalendarEvent`, removes attendees from `excludedContacts`), notification "Event scheduled." / "Event will be scheduled when online." with Undo (`z`, `calendarStore.undoCreateCalendarEvent`). Edit → `EditCalendarEventAction` → `calendarStore.updateCalendarEvent({event, updates, recurringUpdateType, sendUpdates})`; "Event updated." / "Event updated and notification sent." / "Event will be updated when online." / "Event update failed." (error); Undo → "Event edit undone.". Offline edits warn "Events will sync when next online. Your updates may overwrite changes from others." **(string present; exact trigger unconfirmed)**.
* **Discard**: Cancel / `esc` / `mod+shift+,`: empty form closes immediately; otherwise ConfirmAction "Discard this event?" (CREATE) / "Discard changes?" (EDIT), text "Your changes will not be saved.", ok "Discard". Tooltips (`Tooltip placement="top"` + `KeyCode`): Save → `SaveTooltip` text "Save Event" (or "Please try to save again." when `isError`) with keys `⌘` `enter`; Cancel → `CancelTooltip` text "Discard changes" (EDIT) / "Cancel Event" (CREATE) with keys `⌘` `shift` `,`.
* **Command palette inside the form**: Edit Title (alias "Edit Name"), Edit Date & Time ("Edit Date","Edit Time","Edit When"), Edit Guests ("Edit Who","Add Guest","Invite","Edit Attendees"), Edit Description ("Edit About","Edit Agenda"), Change Calendar ("Change Account","Edit Calendar"; CREATE only), Save Event (⌘ Enter; alias "Create Event"), Discard Event / Discard Changes (⌘ shift ,; "Discard","Close","Cancel"), Make all day / Remove all day, Add/Remove Google Meet Link, Add/Remove Teams Link, plus pass-through items that open the provider UI: "Edit event in Google Calendar"/"Edit event in Outlook", "Change Guest Permissions", "Change Visibility" ("Change Event Privacy"), "Change Busy/Free", "Change Calendar Color", "Add Notification" ("Add Reminder"), "Add Conference Room", "Make Recurring", "More Calendar Actions", "Change Time Zone", "Repeat Event".

### 4.6 Meet With / Find Time

* Sidebar "Meet" input adds guests (`calendar.meetWith.attendees`); each guest's free/busy is fetched (`calendar.meetWith.attendeeCalendars`) and drawn as attendee columns; swatch per guest. Disabled (`.disabled`) while CREATE/EDIT/AVAILABILITY.
* "Find Time" (durations 15/30/45/60, default from `calendar.meetWith.findTime.meetingDuration`; tooltip "Find time for a {n} minute meeting."; "More durations"; first-run tooltip "Hit [enter] to instantly find times!" dismissed into `calendar/hasDismissedFindTimeEnterShortcutTooltip`) → `OpenFindTimeAction` → mode `MEET_WITH_FIND_TIME`: grid shows `disabledHours` (weekdays 0–9h and 18–24h disabled; weekends fully disabled), free slots rendered as `find_time_meet_with` events titled "{h}:{mm} – {h}:{mm}" (class `findTimeMeetWith`); clicking a slot opens create with that range. Searches up to 3 weeks ahead: "No availability this week" + action "Show next availability" (→ "Showing availability from {Mon} {d}"), or "No availability in the next 3 weeks. Try removing a guest." Button becomes "Cancel" (`CancelFindTimeAction`; also `esc`); while in FIND_TIME the palette's "Find Time" entry is replaced by "Cancel Find Time" (`CALENDAR_FIND_TIME_CANCEL`, week-view default order 0).
* Command "Meet With" (SYW opens if needed, focuses the input).

### 4.7 Share Availability (one-off)

* Entry: `mod+shift+a` / compose toolbar button (tooltip "Share Availability ⌘ shift A — Insert a booking link into your message."; offline: "Share Availability is not available while offline."; one-time persistent tooltip "You can now hit ⌘ shift A to insert a booking link into your message." stored in `hasShownShareAvailabilityTooltip`) / command "Share Availability" (constant `Fs`; aliases exactly: "Share Time", "Share Time Slots", "When Am I Free", "Find Times", "Suggest Times", "Propose Times", "Schedule", "Insert Booking Link", "Insert Booking Page", "Insert Calendar Link", "Insert Scheduling Link", "Insert Meeting Link", "Insert Meeting Times", "Insert Free Times", "Insert Availability", "Insert One-Time Link", "Insert One-Off Link", "Insert Single-Use Link", "Insert Recurring Link", "Calendly"; `excludeAliasFromTitle`: "Calendly", "Find Times", "Schedule"). From a focused draft the compose assistant offers "Insert free times" / "Insert free times and booking link" (`OpenCalendarAvailabilitySnippetAction`).
* `OpenShareAvailabilityAction(source, messageIdentifier, mode="link"|"plainText")`: requires online; `renderMode=SHARE_AVAILABILITY`, `calendarMode=AVAILABILITY`, remembers the actionable draft/message, prefetches internal recipients' availability (Sunday → +30 days, ≤ 7 = `cX8`), week = today, focus title field.
* Slots: click (duration) or drag on the grid; `share-availability` blocks are draggable/resizable with a remove ×; slots shorter than the duration are `shareAvailabilityInvalid` (tooltip "This slot is shorter than the event duration."); attendee columns show conflicts; "Ignore conflicts" checkbox per guest (link mode). Removing the last visible attendee → error "Include at least one attendee to share availability.".
* Preview text (default renderer): single day ≤3 slots: `Does {30 min|an hour} on {Tue Nov 25} work? I can do 9:00 – 9:30 AM, 10:00 – 10:30 AM or 2:00 – 2:30 PM PST. You can book here or just let me know!` (uses "We" when internal cohosts + externals; omits duration when all slots equal the duration; "today (Nov 23)"/"tomorrow (Nov 24)"); multi-day: `Do any of these times (PST) work[ to meet with us]?` + lines `- Tue Nov 25: 9:00 – 9:30 AM, …`. Custom template `ai/personalization/shareAvailabilityTemplate` with `{duration}`, `{timezone}`, `{times}`, `{booking_link}`.
* Insert (`ConfirmShareAvailabilityAction`): link mode offline → dialog `SHARE_AVAILABILITY_OFFLINE` ("Sharing availability is not available when offline."); generates id `avail…`, inserts HTML into the focused draft (or creates a reply-all / new draft), link `https://calendar.superhuman.com/meet/{externalId}` text "book here"; stores blocks via `calendarShareAvailabilityBackground.storeAvailabilityTimeBlocks` (→ `/~backend/v3/calendarAvailability.create`, version 2, with invitees `{email,isRequired,ignoreConflicts}`); Zoom meeting title updated; closes SYW and refocuses compose.

### 4.8 Booking pages (recurring availability)

* Entry: sidebar "Booking Pages" header/plus, command "Create Booking Page" (constant `Fl`: aliases "Create Booking Link" plus the entire Share Availability title/alias set, all `excludeAliasFromTitle`; `showIf` calendarMode `DEFAULT`; icon = share-availability icon), row menu Edit; `OpenRecurringAvailabilityAction({externalId?})` → mode `RECURRING_AVAILABILITY`, weekly grid without past styling/now line. Slots are per-weekday time ranges (`"HH:mm"`, `"24:00"` allowed), converted across timezones.
* Fields: title (defaults "{15|30|45|60} Min Meeting" and tracks duration while untouched), duration, conferencing (providers + "Phone Call" sets `requirePhoneNumber`, "None"), where, description, minimum notice hours (0–99), max days ahead (1–60), calendar (`showInCalendarSettings` calendars), cohost calendars (checkbox tooltip "Check this calendar for conflicts"/"Ignore calendar conflicts"), your calendars (per account collapsible; `checkForSchedulingConflicts`). Save enabled only with a calendar and ≥1 valid slot. Cancel with changes → ConfirmAction "Discard your edits?"/"Discard this booking page?" + "Changes will not be saved." / "Discard".
* Persisted in settings `calendar/recurringAvailabilities/{orderedIds, models/{externalId}}`; list row actions Copy link, Edit, Preview, Delete.
* Copy link → `CopyAction(getLinkForRecurringAvailability(userId, externalId))` with confirmation "Booking link copied to clipboard."; Delete → `DeleteRecurringAvailabilityAction` nulls `models/{id}` and filters `orderedIds`, notification "Booking Page deleted." with Undo (`z`) restoring both. Both log `ui.share_availability_action {availability_type:"recurring", action:"copy"|"delete"}`.
* The compose-side availability picker (`CalendarAvailability-tooltip`, §3.9) lists one-off options and, when any booking page exists, a "Booking pages" header followed by one `CalendarAvailabilityItem.isRecurringAvailability` per page (closes on outside `mousedown`; hover selects).

### 4.9 Calendars list & settings

* Checkbox toggles `EnableCalendar` → `calendarAccounts/{email}/calendars/{id} = {id, show, sync, checkForSchedulingConflicts, color}` (colour auto-assigned on first enable), refresh, `sync.runSyncCalendar`, `calendarStore.createCalendarWatchers`. Colour menu → `ChangeCalendarColor`. Account header collapse persisted in `localStorage["{email}:showCalendars"]`. De-authed accounts: "Sign in again" (`AuthCalendarAccount` with provider) or "Remove account" (`calendarStore.signOutCalendarAccount` → `/~backend/v3/calendars.signOut`).
* `AuthCalendarAccount`: Google `authorizeWrapper({authType:"gcal", prompt:"consent", login_hint})`; Microsoft `authType:"microsoft-calendar"`; then `calendarStore.upsertAuth(result, provider)` (→ `/~backend/v3/calendars.authenticate`), reload settings, `calendar.list = getCalendars()`.
* CalendarSettings dialog (see §6 for copy): writes `calendar/weekStartsOn`, `calendar/showWeekends`, `calendar/showDeclinedEvents`, `calendar/showAdditionalTimezones`, `calendar/additionalTimezones=[{ianaId}]`, `{calendarSettingsKey}/defaultMeetingLink` (ZOOM | GOOGLE_MEET | MICROSOFT_TEAMS | null), Zoom sign-in/out (`zoomAccount` setting), "Manage notification settings" → `NOTIFICATION_SETTINGS` dialog, add/remove accounts. On unmount refreshes `[weekStart−7, weekStart+14)`.
* Commands: "Show Weekends"/"Hide Weekends" (flag `CALENDAR_SHOW_WEEKENDS`, SYW open), "Show Declined Events"/"Hide Declined Events".
* Settings commands: "Calendar Settings" (`CALENDAR_SETTINGS`; aliases "Multiple Calendars", "Add Calendar", "Add Calendar Account", "Timezone Settings", "Meeting Link Settings", "Zoom Links", "Google Meet Links", "Conference Links", "Conference Calls", "Video Calls", "Event Settings"; operative word "calendar"; week-view order 2), "Scheduling Settings" (`SCHEDULING_SETTINGS` → `ShowSchedulingSettings`; aliases "Scheduling Calendars", "Busy Calendars", "Busy Settings", "Availability Calendars", "Calendar Conflicts", "When Am I Busy", "Free Busy", "Free/Busy", "Scheduling Conflicts", "AI Scheduling", "Superhuman AI Settings"; order 3), "Notification Settings" (`NOTIFICATION_SETTINGS` dialog; aliases "Event Notifications", "Email Notifications", "Calendar Notifications"), "Enable RSVP + Mark Done"/"Disable RSVP + Mark Done" (toggles `rsvpAndDone`; aliases "… RSVP and Mark Done", "… RSVP & Mark Done").
* Settings page (footer gear) "Calendar" section: buttons "Calendar Accounts", "Meeting Links", "Timezones" (all open the Calendar Settings dialog) and toggle "RSVP + Mark Done" (`rsvpAndDone`, metric `ui.toggle_rsvp_and_mark_done`). The Notification Settings dialog embeds `CalendarList` (§3.12) under `h1 "Calendar notifications"` with per-calendar desktop-notification checkboxes (`calendarAccounts/{email}/calendars/{id}/notifications/enabledDesktop`), fallback "Enable a calendar to receive notifications", and a "Notify me:" lead-time selector.

### 4.10 Invite card (email)

* Shown when a message has an `invite` model; RSVP row if `canRsvp()`, else "Add To Calendar" if `canAddToCalendar()`. Clicking a response: if `needsAuth()` → alert "RSVP": "Please choose a provider to sign in as {email}" + provider dropdown ("Choose a provider", "Google Calendar", "Microsoft"), actions "Sign in"/"Cancel"; offline → alert "You're Offline": "Please go online to respond to this invitation.". With setting `rsvpAndDone` the thread is also marked done ("Responded Yes and Marked Done.", "Event added to calendar and Marked Done."). Microsoft decline trashes the thread ("Responded No and Moved to Trash."). Notifications: "Responded Yes." / "Responded Maybe." / "Responded No." / "Event added to calendar." / "RSVP will be sent when online." / error "Failed to respond to a calendar invitation.". Hovering the When value opens See Your Day on the event date. `_renderRsvpRow`: `showAcceptMaybe = !(isMicrosoft && current === Declined)` (confirmed). Error paths: missing/changed event (`Can't find instance ID for recurring instance` / `Event has been deleted`) → notification "RSVP not saved because event has changed." (+ action "See Message" when the thread is not the current one); Google rejects an RSVP from an unknown sender → alert "To RSVP faster next time, please update your Google Calendar settings. Under *Event Settings*, change **Add invitations to my calendar** to **From everyone**." with action "Event settings" (opens the Google Calendar settings URL; metric `ui.rsvp_unknown_sender_alert`); stale `sequence` → `ShowErrorAction("Sorry! Failed to save your RSVP. Try again.")`; SYD RSVP failure → "Sorry! Failed to save your RSVP."; `rsvpAndDone` + Add To Calendar offline → "Event will be added when online.". An ICS that cannot be rendered shows "This calendar invite does not have sufficient information for us to render it." (`UnsupportedCalendarError`). Thread-list rows with an invite show the rounded-calendar icon (`ThreadListItem-calendarIcon`, aria "Calendar invite"). Imagery keyword regexes (title then description): beach, birthday, meeting, call, coffee, dinner, drinks, exercise, flight, hike, breakfast, lunch, party, tea, 1on1 (also "<>" with 2 attendees).

---

## 5. Data & API

### 5.1 Local SQLite (worker)

```sql
CREATE TABLE calendar_accounts (email TEXT NOT NULL, sync_token TEXT, UNIQUE(email));
CREATE TABLE calendars (id TEXT NOT NULL, account TEXT NOT NULL, name TEXT NOT NULL, json TEXT, page_token TEXT, sync_token TEXT, last_request_at INTEGER, page_count INTEGER, provider TEXT /* 'google'|'microsoft' */, UNIQUE(account, id));
CREATE TABLE events (calendar_id TEXT NOT NULL, google_id TEXT NOT NULL, ical_id TEXT, summary TEXT, description TEXT, start_time INTEGER NOT NULL, end_time INTEGER, all_day INTEGER NOT NULL, json TEXT, master_event_id TEXT, is_deleted BOOL DEFAULT 0, provider TEXT, UNIQUE(calendar_id, google_id));
CREATE TABLE events_with_account (account TEXT NOT NULL, calendar_id TEXT NOT NULL, google_id TEXT NOT NULL, ical_id TEXT, summary TEXT, description TEXT, start_time INTEGER NOT NULL, end_time INTEGER, all_day INTEGER NOT NULL, master_event_id TEXT, is_deleted BOOL DEFAULT 0, provider TEXT, json TEXT, UNIQUE(account, calendar_id, google_id));
CREATE TABLE conference_rooms (email TEXT NOT NULL, account TEXT NOT NULL, name TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (email, account));
CREATE TABLE outlook_calendar_categories (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, color TEXT NOT NULL, email TEXT NOT NULL);
CREATE TABLE outlook_calendar_sync (calendar_id TEXT PRIMARY KEY NOT NULL, start_timestamp INTEGER NOT NULL, end_timestamp INTEGER NOT NULL, delta_link TEXT NOT NULL, created_at INTEGER NOT NULL);
-- indexes: calendar_accounts(email), calendars(account,id), events(calendar_id,start_time,end_time), events_with_account(calendar_id,start_time,end_time), events_with_account(account), conference_rooms(account)
```
`start_time`/`end_time` are epoch ms; `json` is the raw provider event. Microsoft events are inserted with `provider='microsoft'`, `master_event_id = seriesMasterId`; deletions set `is_deleted=1`.

### 5.2 Backend / provider endpoints

| Endpoint | Method | Body / purpose |
|---|---|---|
| `/~backend/gcal` | POST | `{calendar_account_email, gcal_url, method, gcal_body?}` — generic Google Calendar proxy (`endpoint: gcal.request.*`) |
| `/~backend/v3/gcalAdmin.proxy` | POST | `{calendar_account_email, url, method, body?}` — admin directory (rooms) |
| `/~backend/v3/microsoftCalendar.proxy` | POST | `{calendar_account_email, url, method, headers?, body?}` — Graph proxy |
| `/~backend/v3/calendars.authenticate` | POST | OAuth result → links a calendar account |
| `/~backend/v3/calendars.signOut` | POST | `{calendarAccountEmail}` |
| `/~backend/v3/calendarEvents.create` | POST | server-side event creation (invites with Superhuman branding) |
| `/~backend/v3/calendarAvailability.create` | POST | share-availability blocks (`version:2, availabilityTimeBlocks[], calendarAccountEmail, calendarId, provider, meetingLength, summary, location, externalId, invitees[]`) |
| `/~backend/v3/zoom.authenticate` / `zoom.signOut` / `zoom.createMeeting` / `zoom.updateMeeting?id=` / `zoom.deleteMeeting?id=` | POST | Zoom integration (`createMeeting({type:3})` placeholder) |
| `/~backend/v3/ai.calendarDetails` | POST (stream) | AI event extraction (out of scope) |

Google URLs issued through the proxy: `calendar/v3/users/me/calendarList` (`gcal.calendar.list`), `calendar/v3/calendars/{id}/events` (`gcal.events.list`, incremental `syncToken`), `…/events/{id}` (`gcal.events.get`, `gcal.events.patch?conferenceDataVersion=1&sendUpdates=`, `gcal.events.delete?sendUpdates=`), `…/events/{id}/instances` (`gcal.events.instances`), `…/events/import` (`gcal.events.import`), `calendar/v3/freeBusy` (`gcal.freebusy.query`). Microsoft Graph: `/me/calendars`, `/me/calendars/{id}/calendarView` (+ `/delta`), `/me/calendars/{id}/events/{id}`, `/me/events/{id}/{accept|tentativelyAccept|decline}`, `/me/calendar/microsoft.graph.getSchedule` (attendee free/busy), `/me/outlook/masterCategories`, `/places/microsoft.graph.room`, `/places/{id}`, `/me/translateExchangeIds`, `/me/mailboxSettings`.

Worker RPC surface (`portal.invoke("calendarStore", …)`): `getEvents({rangeStart, rangeEnd})`, `getEventByIdentifier`, `getCalendars`, `getCalendarById(account,id)`, `upsertAuth`, `updateCalendarCredential`, `signOutCalendarAccount`, `createCalendarEvent`, `updateCalendarEvent`, `deleteCalendarEvent`, `undoCreateCalendarEvent`, `undoUpdateCalendarEvent`, `undoDeleteCalendarEvent`, `rsvpToCalendarEvent`, `fetchAttendeeEvents`, `getFreeBusySchedule`, `syncTimePeriod`, `createCalendarWatchers`, `fixEmptyCalendarColors`, `consolidateOOOEventsForNudge`, `reset`; plus `sync.runSyncCalendar`, `calendarShareAvailabilityBackground.storeAvailabilityTimeBlocks`.

### 5.3 CalendarEvent (UI model, `uX.Ay`)

`{ id, calendarId, accountEmail, provider: "google"|"microsoft", iCalUID, recurringEventId?, originalStartTime?: {dateTime|date}, recurrenceOptions?, summary, description, location, locationAddress?, htmlLink, start: Date, end: Date, allDay (true if flag or ≥24h), allDayProvider, timezoneMetadata?, attendees: [{email, name?, displayName?, responseStatus: "accepted"|"declined"|"tentative"|"needsAction", optional?, resource?, self?, organizer?}], organizer?, creator?, myRsvp, busyStatus, isOrganizer, isAttendeeEvent, hasHiddenDetails, isMarkedPrivate, isUnsynced, accessRole, eventType ("outOfOffice"|"fromGmail"|…), transparency, conferenceData {entryPoints[{entryPointType:"video"|"phone"|"sip", uri, label}], conferenceSolution{name,key.type}}, meetingProvider, googleMeetData, zoomData {link, meetingId, loading}, colorId, colorCategories[{id,name,color}], attachments[{title,mimeType,fileUrl}], source?: "cce"|"share-availability"|"find_time_meet_with"|"calendar-invite", displaySettings?: {className, tooltipText}, created }`. Unique key = `eventInstanceIdentifierAsString + source`.

Draft (`sywCreateEventData` / `editEventData`): `{ when: string, eventStart, eventEnd, isAllDay, timezoneMetadata?, selectedCalendar: {calendarId, calendarAccount}, summary, description, location, locationAddress?, attendees[], meetingProvider, googleMeetData: {loading, calendarId, conferenceData}, zoomData: {loading, link, meetingId}, recurrenceOptions?, activeFields: Set, dirtyFields: Set (EDIT), id/eventId/originalStartTime (EDIT), eventColor? }`.

### 5.4 Calendar (settings-merged)

`calendarAccounts/{email} = { authed: bool, provider: "google"|"microsoft", calendars: { [id]: { id, show, sync, checkForSchedulingConflicts, color } } }`; disk record `{ gcal | graph json, settings, disk }` with helpers `showInCalendarSettings()`, `showInSchedulingSettings()`, `calendarProviderColor`, `accessRole`.

### 5.5 User settings keys

`calendar/showWeekends` (bool, default true), `calendar/showDeclinedEvents`, `calendar/weekStartsOn` (0|1), `calendar/showAdditionalTimezones`, `calendar/additionalTimezones` ([{ianaId}]), `calendar/hasDismissedFindTimeEnterShortcutTooltip`, `calendar/recurringAvailabilities/{orderedIds, models/{id}}`, `{calendarSettingsKey}/defaultMeetingLink`, `{calendarSettingsKey}/zoomAccount`, `rsvpAndDone`, `hasShownShareAvailabilityTooltip`, `ai/personalization/shareAvailabilityTemplate`, `excludedContacts/{email}`.

---

## 6. Strings (exact UI copy)

| Area | Strings |
|---|---|
| Top bar | "Today", "Create", "View previous week", "View next week", "Previous Week", "Next Week", "Create Event" |
| Day names | Sun, Mon, Tue, Wed, Thur, Fri, Sat |
| Event block | "Busy", "(No title)", "Everyone else declined", "Remove" |
| Popover rows / aria | "When", "Where", "Who", "About", "Attachments", "Organizer", "Private", "Calendar", "Label", "Category", "Conference", "Location", "Attendees", "Description" |
| Conference | "Teams", "Zoom", "Meet", "Video", "Phone", "Link"; "Join Teams Call", "Join Zoom Call", "Join Google Meet", "Join Meeting"; "Link will be added momentarily", "Link will be added when online", "Link will be added when event is saved", "Adding link…" |
| Popover misc | "(all day)", "(recurring)", "(optional)", "(organizer)", "Created by: ", "RSVP", "Yes", "Maybe", "No", "This room is not available.", "Edit", "Delete", "Email guest", "Email guests", "Open in Google Calendar", "Open in Outlook Calendar", "RSVP Yes to recurring event", "This event", "All events", "OK", "Cancel" |
| Create form | "Event title", "Enter name or email", "Everybody in this conversation", "tomorrow 2 pm 30 min new york", "Enter a location", "Enter a location or room", "Enter calendar name", "Enter timezone or location", "All day", "2:00 PM", "3:00 PM", "Save", "Cancel", "Rooms", "Places", "Loading rooms...", "No rooms found", "Mark Optional", "Mark Required", "(busy)", "(OOO)", "+ N more", "Almost there…", "Sorry!", "Please enter a title for your event.", "Please pick a date and time for your calendar event.", "Please enter a valid email address for each guest.", "We've encountered an error with Zoom. Please try to remove and add the link again.", "Did you forget to add an attendee?", "This looks like a 1:1, but there are no other attendees on the event.", "Save without attendee", "Add attendee", "Discard this event?", "Discard changes?", "Your changes will not be saved.", "Discard", "Sign in to Zoom"/"Log in to Zoom" |
| Repeat | "Repeat", "Every", "day", "week", "month", "year", "On", "Ends", "Never", "After", "times", "Done", "Does not repeat", "Daily", "Weekly on {EEEE}", "Monthly on the {do}" (not offered), "Monthly on the {nth} {EEEE}", "Monthly on the last {EEEE}", "Annually on {MMM d}", "Every weekday (Mon to Fri)", "Custom", "Every {n} {unit}s", " on Mon, Tue", " until {MMM d, yyyy}", ", {n} time(s)", "Repeats" |
| Notifications | "Event scheduled.", "Event will be scheduled when online.", "Event updated.", "Event updated and notification sent.", "Event will be updated when online.", "Event update failed.", "Event deleted.", "Event will be deleted when online.", "Event deletion undone.", "Event edit undone.", "Undo", "You do not have permission to edit this event.", "Responded Yes to this event.", "Responded Maybe to all events.", "RSVP will be sent when online.", "Responded Yes.", "Responded Maybe.", "Responded No.", "Responded No and Moved to Trash.", "Event added to calendar.", "Event added to calendar and Marked Done.", "Responded Yes and Marked Done.", "Failed to respond to a calendar invitation.", "Events will sync when next online. Your updates may overwrite changes from others." |
| Delete/edit dialogs | "Delete recurring event", "Only this event", "This and all following events", "All events", "Send a cancellation email?", "Include a note for attendees?", "Would you like to send a cancellation email to Google Calendar guests?", "Add an optional note", "Go back", "Don't send", "Send", "Edit recurring event", "Send an update?", "Existing guests will receive an update email.", "Ok" |
| Sidebar | "Meet", "Find Time", "Cancel", "More durations", "Find time for a {n} minute meeting.", "Hit [enter] to instantly find times!", "No availability this week", "Show next availability", "Showing availability from {Mon d}", "No availability in the next 3 weeks. Try removing a guest.", "Booking Pages", "Add booking page", "Copy link to {name}", "Booking page options", "Preview", "Calendars", "Add calendar account", "Sign in with Google", "Sign in with Microsoft", "Toggle calendars visibility", "Loading calendars", "Signed out", "Sign in again", "Remove account", "Menu button" |
| Share availability | "Share Availability", "Event Title", "Duration", "15 mins", "30 mins", "45 mins", "60 mins", "Conferencing", "Add a meeting link", "Where", "Who", "Attendees", "Ignore conflicts", "Timezone", "Preview", "Insert", "Include at least one attendee to share availability.", "This slot is shorter than the event duration.", "Sharing availability is not available when offline.", "Share Availability is not available while offline.", "Insert a booking link into your message.", "You can now hit ⌘ shift A to insert a booking link into your message.", "book here", "You can book here or just let me know!", "Insert free times", "Insert free times and booking link" |
| Booking page | "New Booking Page", "Edit Booking Page", "Phone Call", "None", "Description", "Scheduling Window", "Require ", " hour(s) minimum notice", "Book up to ", " day(s) in the future", "Calendar", "Check for Conflicts", "Cohost Calendars", "Your Calendars", "Check this calendar for conflicts", "Ignore calendar conflicts", "Remove co-host", "Discard your edits?", "Discard this booking page?", "Changes will not be saved.", "{15|30|45|60} Min Meeting" |
| Settings | "Calendar", "Options", "Start week on Monday", "Show weekends", "Show declined events", "Show secondary timezone", "Meeting Links", "Add Zoom links to all new events", "Add Meet links to Google events and Teams links to Outlook events", "Do not automatically add meeting links", "Zoom account", "Sign in with Zoom", "Sign out", "Signing out of Zoom", "Notifications", "Manage notification settings", "Accounts", "Remove Account", "Personalization", "Tell Superhuman AI how to schedule for you with Personalization.", "Scheduling", "Superhuman will check the following calendars when scheduling as part of Ask AI, Auto Drafts, Write with AI, and MCP.", "Timezone settings" |
| Invite card | "RSVP", "Yes", "Maybe", "No", "Add To Calendar", "When", "Where", "Who", "About", "Files", "Show more", "Show Less", " and N more", "Event has been canceled", "Event has been changed", "{Name} has accepted", "{Name} has declined", "{Name} has responded maybe", "{Name} has proposed a new time", "Please choose a provider to sign in as {email}", "Choose a provider", "Google Calendar", "Microsoft", "Sign in", "You're Offline", "Please go online to respond to this invitation.", "Wrong email", "Please ensure you sign in with {email}", "Something went wrong. Please try again in a minute.", "Add Calendar" |
| Commands | "Open Day", "Open Week", "Close Calendar", "Jump to Date", "Meet With", "Cancel Find Time", "Create Booking Page", "Show Weekends", "Hide Weekends", "Show Declined Events", "Hide Declined Events", "Create Event", "Create Empty Event", "Share Availability", "Calendar Settings", "Scheduling Settings", "Notification Settings", "Enable RSVP + Mark Done", "Disable RSVP + Mark Done", "Edit Title", "Edit Date & Time", "Edit Guests", "Edit Description", "Change Calendar", "Save Event", "Discard Event", "Discard Changes", "Make all day", "Remove all day", "Add Google Meet Link", "Remove Google Meet Link", "Add Teams Link", "Remove Teams Link" |
| Added in review | "To instantly move back here, hit ⌘ D" (sidebar hint), "Please try to save again.", "Temporal anomaly…", "You selected a time in the past!", "Make History", "Invalid event. Please edit.", "Event deletion failed.", "Booking link copied to clipboard.", "Booking Page deleted.", "Loading availability" (attendee-row spinner aria), "Event will be added when online.", "RSVP not saved because event has changed.", "See Message", "Sorry! Failed to save your RSVP. Try again.", "Sorry! Failed to save your RSVP.", "To RSVP faster next time, please update your Google Calendar settings.", "Event settings", "Add invitations to my calendar", "From everyone", "This calendar invite does not have sufficient information for us to render it.", "Calendar invite" (thread-list icon aria), "Calendar Accounts", "Timezones", "RSVP + Mark Done", "Calendar notifications", "Enable a calendar to receive notifications", "Notify me:", "Booking pages" (availability picker header), "Sign in with Google or with Microsoft to add calendars from other accounts." (SchedulingSettings), "Zoom account" (icon aria). Out of scope but adjacent: AI-agent step labels "Finding availability" / "Searching calendar", AI feedback reasons "Event title was wrong" etc. |

---

## 7. Implementation notes for the clone

1. **Layout engine**: implement `dayLayout` exactly (tree → xOffset/width) — it determines the Superhuman look of overlapping events. Pixel math: 44px/hour, 11px/15-min, event height `max(floor(min*44/60)−1, 11)`; text lines from height. Use CSS container queries (`container: calendar-day-column / inline-size`) for the narrow-column font step.
2. **Fake events**: render drafts as two layers — a `FakeEventShadow` (opaque page background) under a `CalendarEventBlock.focused.cce` with `mix-blend-mode:multiply` (dark: `screen`), and a separate `FakeEventTextContainer` above (z 252) so the title stays legible over attendee columns.
3. **Popover tethering**: implement `PopupPositioner` as specified (right → left → top → bottom, 18px window margins, min height 350) and re-run on rAF after scroll/resize/height changes; the side is sticky to avoid flicker.
4. **Modes**: drive everything from `calendarMode` + `renderMode`; disable grid clicks when `eventDetailsOpen` or FIND_TIME; suppress the add-event indicator accordingly; `.SYWCalendar.createOrEditEventOpen` changes cursors.
5. **Drag model**: one `useClickAndDrag` hook (pointer capture, 6px threshold, pseudo-click on release without drag, Escape cancel) reused by day columns, event bodies and the bottom resize handle; `usePositionallyRestrictedDrag` for the "no permission" wobble (±11px, half delta).
6. **Settings & flags**: treat `CALENDAR_SHOW_WEEKENDS`, `CALENDAR_WEEK_START`, `CREATE_EVENT_BUTTON`, `CALENDAR_ROOMS_SUPPORT`, `RECURRING_EVENT_CREATION`, `CALENDAR_MAYBES`, `UNSYNCED_EVENT_EDIT` as enabled.
7. **Colours**: generate the 25-colour × {filled,bordered,dashed,focused} × {past,eventPreview} matrix from tokens `--origin-calendar-color-{c}-{text|fill|border}-{accepted|unaccepted}[-create][-past]` and `-swatch` (defined in the design-token spec); keep the hex table in §3.4 for Outlook categories without tokens.
8. **Sync**: keep a per-day cache keyed by `yyyy-MM-dd`; fetch windows as in §4.1; Google incremental sync via `syncToken`, Microsoft via `calendarView/delta`; all-day and multi-day events are expanded per day at read time, never stored per day.
9. **Timezone handling**: all grid math in local time; secondary timezone column via `Intl`; share/booking slots serialized as `HH:mm` per weekday and converted with `splitSlotAcrossDays`.
10. **Accessibility**: keep the `aria-label`s listed in §2 and `role=dialog`/`aria-modal` on the repeat modal; buttons are real `<button type="button">`.
11. **Offline**: optimistic local writes (unsynced events render normally, `isUnsynced`), notifications switch to "…when online." variants; share-availability link mode blocked offline.

---

## 8. Open questions

Resolved in review (see §3.3, §3.9, §4.5, §4.8, §2.4): top-bar date typography (21px/32px), sidebar Save/Cancel CSS, `cX8` = 7, Save/Cancel tooltip wording, the `Fl` command title ("Create Booking Page"), and the `CreateEventSidebarHint` copy.

1. Microsoft-specific RSVP constraints: the only client-side rule found is `showAcceptMaybe = !(isMicrosoft && current === Declined)` in `CalendarInvite._renderRsvpRow` plus the "trash on decline" behaviour (`_deleteDeclinedOutlookInvite`). No "organizer cannot RSVP" string exists in the bundle; any such restriction comes from Graph errors. Verify against Graph behaviour.
2. The hidden `Change Guest Permissions`/`Change Visibility`/… commands only open the provider web UI (`openExternalEventLink`) — product decision whether the clone implements natively or deep-links.
3. The legacy CSS-only classes in §3.12 (`SeeYourWeekPage-back-*`, `EventDetails-gutter/-icon/…`, `SYWPage`, `SYWWeekdayHeader-all-day-events-spacer`, `Attendee-calendar`, `CreateEventConferenceField-label`) have no JS emitter in this build; they can be dropped from the clone unless an older layout is being reproduced.

---

## Review log

**Scope of pass**: skeptical verification against `pretty/web_style.page.css`, `pretty/web_38dcdc18d91b0a52a609.page.js` and the `index/` files (2026-11-23).

### Claims checked (34)

| # | Claim | Result |
|---|---|---|
| 1 | `.SYWCalendar{height:calc(100% − 59px)}`, `--time-gutter-width` 64/93/111px, RightPane 60px | confirmed (css 77317–77330, 77648) |
| 2 | `.SYWCalendarDay-time-block{height:44px}`; `.disabled` bg `rgba(0,0,0,.25)` origin / legacy `rgba(246,246,246,.7)` `rgba(54,58,64,.8)` | confirmed (77486–77516) |
| 3 | Now line 2px `--origin-red-30` (legacy `#f67b7b`); bulb 8×8 `top:-3px; left:-4.5px` scoped to `.SeeYourWeekPage-calendar-container` | confirmed (77518–77562) |
| 4 | `.SYWAddEventIndicator{z-index:300}` + SVG dash border-image `rgb(191,191,191)` slice `100% 0 0 0` width `3px 0 0 0` | confirmed (46739–46756) |
| 5 | `.SYWTimeAxis-text{min-width:36px; 12px/12px; top:7px}`, `.addEvent` link colour, `.withMinuteOffset :first-child{width:54px}` | confirmed (77180–77240) |
| 6 | `.SYWWeekdayHeader-day{padding-top:28px; padding-bottom:15px; width:60px}`; title 14px/22px, `.today` radius 2px bg `--origin-color-background-calendar-today` | confirmed (77730–77822) |
| 7 | Day-name array `Sun Mon Tue Wed Thur Fri Sat` | confirmed (`qc`, page.js 292444) |
| 8 | All-day row heights `max-event-count-1/2/3` = 30/54/66px (inner 29/53/60, padding 5/5/3) | confirmed (77856–77897) |
| 9 | `.SeeYourWeekPage{position:fixed; width:calc(100vw − 40px); margin-left:40px}` + `.leftPaneVisible` clamp formula | confirmed (99914–99989) |
| 10 | `.SeeYourWeekPage.isStatusBarVisible` Electron rule | **wrong attribution** — fixed (§3.3) |
| 11 | `h2.SeeYourWeekTopBar-date` "no dedicated rule, assume 16/24" | **wrong** — rule exists: 21px/32px, top 3px (46434–46471); fixed |
| 12 | `.SeeYourWeekPage-sidebar{width:288px; min-width:288px; border-left:1px solid rgba(0,0,0,.09); margin-left:-1px}` bg `#fafcff`/`#18191a` | confirmed (78184–78200) |
| 13 | `.SeeYourWeekPage-sidebar-save/-cancel` "not located, assume CCE buttons" | **wrong** — 100 rule lines at 95143–95510 / 98683+; fixed (§3.9) |
| 14 | `.CalendarEventBlock{border-radius:4px; padding:4px 5px; margin 1px; 12px/16px bold}` + container query `<82px` | confirmed (46843–46880) |
| 15 | `.EventDetails-syw{height:100%; width:464px; box-shadow:none}`, `.EventDetails-sidebar{width:550px}` | confirmed (34558–34566) |
| 16 | `.EventDetails-header{padding:14px 20px 12px; gap:6px}` | confirmed (33923) |
| 17 | `.EventDetails-rsvp{padding:16px 20px 16px 50px; border-top:1px solid #ededed}` (carbon `#5f6165`); `-rsvp-text{top:3px; margin-right:34px; bold 12/16}` | confirmed (34783–34845) |
| 18 | `.EventDetails-rsvpButton{height:26px; padding:0 12px; border:0}` legacy colour `rgba(0,0,0,.35)` | confirmed (35775–35800) |
| 19 | `.CalendarInvite-image{height:176px}` + default/keyword image URLs; `.CalendarInvite-question{min-width:92px; bold}` | confirmed (40003–40106) |
| 20 | `.CalendarInvite-rsvpButton{height:28px; margin-top:-4px; padding:0 12px}` | confirmed (40224–40246) |
| 21 | `.CalendarCreateEventRepeat{width:550px; padding-top:20px}`; `.CalendarEventEditorModal{width:464px; max-height:calc(100vh − 32px)}` | confirmed (23601–23625, 46582–46590) |
| 22 | `.CalendarCreateEvent-footer{padding:15px 36px 16px; border-top:1px solid #ededed}` | confirmed (92732) |
| 23 | `.CalendarAccountList-account{margin-top:20px}`; `.CalendarRow{margin-top:12px; gap:8px}`; `.MeetWith-findTimeButton{width:75px}` / duration `56px` | confirmed (80081, 78632, 82070/82106) |
| 24 | Initial scroll `scrollHeight*(6.5/24) + 2 + 24*min(allDayRows,2.5)`; Clock 30 000 ms; 15-min snapping via `cR.DjS` | confirmed (page.js 292926–292945) |
| 25 | Popup side selection `x < (W − 288)*(3/7) + 120` right → left → top → bottom → larger side | confirmed (292202) |
| 26 | Week fetch windows `[−7,+14)`, forward `[0,+28)`, back `[−21,+7)`, debounced 50 ms; weekends hidden except AVAILABILITY/RECURRING_AVAILABILITY | confirmed (293437–293452) |
| 27 | `CALENDAR_COLORS` 25 swatch values | confirmed — JS stores `rgb()` strings whose hex equivalents match the table exactly (61259–61284); wording clarified |
| 28 | Commands "Open Day"/"Open Week"/"Jump to Date"/"Close Calendar"/"Meet With" + aliases; Open Day keyCode `0` (compose: `⌘ shift 0` / `alt 0`); Open Week `2` hidden in compose | confirmed (347000–347070) |
| 29 | Shortcut panel calendar group (0, 2, –, =, ⌘ shift A, B, shift B) | confirmed (389536–389556) |
| 30 | `mod+shift+a` bound in compose, mail and calendar regions; `mod+shift+0` today in SYD/SYW | confirmed (281439, 301099, 326197, 311491) |
| 31 | `aria-label="View previous week"/"View next week"` | confirmed (291074, 291093) |
| 32 | Microsoft hides Yes/Maybe once declined | confirmed (316087) |
| 33 | `cR.cX8` "likely 5–6" | **wrong** — `d$ = 7` (127078 → 127888); fixed |
| 34 | "Recurring Availability" command title | **wrong** — `Fl.title = "Create Booking Page"` (280589); fixed |

### Corrections made (6)
1. §3.3 `h2.SeeYourWeekTopBar-date` → real rule 21px/32px normal, top 3px, text-base-default (legacy `rgba(0,0,0,.9)`).
2. §3.3 `.isStatusBarVisible` → separated the Electron tab-bar rule (on `.SeeYourWeekPage` itself), added the combined `calc(100% − 32px − var(--native-tabbar-height))`, the `.isAiDisclaimerBannerVisible` offsets and `.griddy` z-index.
3. §3.9 sidebar Save/Cancel → full verified CSS (14px/16px 700, top 1px, padding 10px 12px 6px, radius button-small, primary fill/hover, disabled opacity .4, focus-visible outline) + `.SeeYourWeekPage-sidebar-button-container{padding:20px 18px; gap:12px}`.
4. §4.5 / §4.7 `cX8` = 7 attendee calendars.
5. §4.5 Save/Cancel tooltip wording confirmed verbatim ("Save Event"/"Please try to save again." ⌘ enter; "Discard changes"/"Cancel Event" ⌘ shift ,).
6. §4.8 command is "Create Booking Page" (alias "Create Booking Link" + Share Availability aliases).

### Gaps filled
* §3.12 (new): 30 class names from `css_classes.txt` that the spec never mentioned — styles, JS/CSS presence and role for each (`SeeYourWeekPage-back-*`, `SYWPage`, `SYWWeekdayHeader-all-day-events-spacer`, `Attendee-calendar`, `CalendarAvailabilityItem*`, `CalendarCreateEvent-sidebar-suggestions`, `CCESelectorList-positioning-frame/-positioned-content`, `CalendarCreateEvent-summary-placeholder`, `CalendarInvite-property-where`, `CalendarList`, `CalendarSettings-accounts-row/-avatar/-email/-primary`, `CalendarSettings-personalization*`, `CalendarSettings-spinner`, `CalendarSettings-zoom-separator`, `CreateEventAttendeesField-attendee-content-container/-attendee-email-tooltip/-selector-list`, `CreateEventConferenceField-label`, `CreateEventInputContainer`, `Day-input-invalid`, eight legacy `EventDetails-*` classes, `MeetingLinks-options`, `ProviderSelector-*`, `RecurringAvailability-dropdown-contact-input`, `ShareAvailabilitySidebar-dropdown-contact-input`, `SchedulingSettings-Container/-SignIn`, `ShareAvailability-dismissable-tooltip-text`).
* §2.4 `CreateEventSidebarHint` verbatim copy and visibility rule.
* §4.5 Create Event / Create Empty Event alias lists; "Temporal anomaly…" past-time confirm; "Invalid event. Please edit."; "Event deletion failed."/"Event update failed." error notifications.
* §4.6 "Cancel Find Time" palette command.
* §4.7 exact Share Availability alias list and `excludeAliasFromTitle`.
* §4.8 copy-link / delete booking-page actions and notifications (+Undo), availability-picker "Booking pages" header.
* §4.9 "Calendar Settings"/"Scheduling Settings"/"Notification Settings"/"RSVP + Mark Done" commands with aliases; settings-page Calendar section; Notification Settings' use of `CalendarList`.
* §4.10 invite error paths (changed event, unknown-sender Google RSVP hint, stale sequence, offline add) and the unsupported-ICS fallback string; `ThreadListItem-calendarIcon` aria.
* §6 "Added in review" string row; §3.4 swatch-literal clarification.
* Key combos: `index/key_combos.txt` contains no calendar combo the spec lacks (`ctrl+0`/`alt+shift+0` are account switching, `alt+3` unrelated).

### Remaining open questions
See §8 (Microsoft Graph-side RSVP constraints; native vs deep-link for provider-only commands; whether to reproduce the legacy CSS-only classes).
