# 10 — Split Inbox & Automation

Reverse-engineered from Superhuman web build `38dcdc18d91b0a52a609` (page.js / style.page.css / background.js). Line references point at `_extracted/pretty/*`. Anything not seen in source is marked **(unconfirmed)**.

Companion specs: `02-design-tokens-themes.md` (all `--origin-*` tokens, fonts, `Dialog-*` chrome), `03-thread-list.md` (ThreadListHeader / Folder tab basics).

---

## 1. Purpose & scope

This document specifies everything needed to clone Superhuman's inbox-automation layer:

| Area | What it does | Primary source lines (page.js) |
|---|---|---|
| **Split Inbox** | Partitions the inbox into named "splits" (tabs in the list header) defined by a search query, sender list, or Auto Labels. Built-in splits: Important, Other, Inbox (V2 only), Team, VIP, News, Calendar, Shared, Reminders, Documents, plus ~35 app templates. | model 243380–243720, settings UI 383640–385160, template modal 361983–362620 |
| **Important • Other** | Default two-way split of the inbox. Classification = Gmail `CATEGORY_PERSONAL` (or Outlook Focused) + user overrides via `importanceOverride.*`. | 127396–127400, 352212–352330, background.js 44760–44790, 38868–38930 |
| **Hide Empty Split Inboxes** | Per-split flag; empty splits disappear from the header. Nudge card + settings dialog + "turn on for all" action. | 354860–355030, 377995–378060, 362974–362995 |
| **Split onboarding** | FTUE screens: loading screen, suggested-splits list with toggles, animated preview window. | 338370–338440, 339100–339460 |
| **Auto Labels** | AI/deterministic labels (`autoLabels.*` endpoints) that can power splits; settings dialog, template library, create/update dialog with search groups. | 335600–335760, 371440–376040, 133830–134060 |
| **Auto Archive** | Rules (always/never archive sender/domain), Auto-Label-based archiving, category groups with per-subcategory Inbox/Archive, daily digest. | 334373–334700, 335430–336500, 151500–151600 |
| **Auto Responses** | AI reply chips shown above the compose box ("short" chips → "long" preview). | 321490–321680 |
| **Out of Office Reply** | Provider-backed vacation responder dialog (Gmail + Outlook variants). | 380040–380780, 248500–248560 |
| **Unsubscribe** | One-key unsubscribe (`⌘U`) via mailto / List-Unsubscribe-Post / new tab, with bulk "Mark Done all"/"Trash all" follow-ups. | 324904–325000, 352850–353040, 142150–142200 |
| **Bulk relabels** | `relabels.create` / `relabels.revert` — server-side bulk label changes used by Move to Important/Other and Unsubscribe-and-X. | 150340–150400, 144469–144560 |

Out of scope here: the generic `TemplateLibrary` shell (categories/roles sidebar, search) — it is shared with Snippets/Auto Labels and specified elsewhere **(unconfirmed which spec)**; `ContactPicker`; `GenericDropdown` (`q0`); `SolidCheckbox`; `Dialog` chrome.

---

## 2. Component / DOM tree

### 2.1 Split tabs in the thread-list header (`ThreadListHeader`, page.js 362723+)

```
.ThreadListHeader
  .ThreadList-header
    .ThreadList-header-container
      .ThreadList-header-label                       (font 16px/24px)
        .Folder-container[.hasBullet][.Folder--hidden]   ← one per visible folder
          .Folder (HoverTrigger wrapper, only when tooltip)
            .Folder-name[.isSelected][.Split-inbox-{type}][.isEmojiOnlyFolderName][tabindex]
              .Folder-name-label        "Important" | "Other" | "Inbox" | split name
              .Folder-count[.Folder-count-double-digit|.Folder-count-triple-digit][.Folder-count-incomplete]
                 {n} <span.Folder-count-plus>+</span>   (plus only when count isComplete=false)
              .Folder-bullet            "•"   (only when exactly 2 folders; on the first)
              .Folder-auto-label-icon   (sparkle icon, 12×12; only when viewing an Auto Label)
          .Folder-settings              (gear, only when viewing an Auto Label label)
      .ThreadList-header-filters > .ThreadList-tab …  (active filter chips; not splits)
      .ThreadList-add-split-button > svg.ThreadList-add-split-icon + span.ThreadList-add-split-label "Add Split"
    .HideSplitNudge-container  (see 2.6; absolutely positioned under header)
```

Folder order (V2, `_folders()` 363004): `splitInboxesOrder` from settings, mapping `SH_INBOX`→Inbox, `SH_IMPORTANT`→Important, `SH_OTHER`→Other, else the split. Hidden-when-empty splits are filtered (`_shouldShowSplit`). Optional AI "Home" folder (`SH_AI_HOMEPAGE`, flag) is prepended.
Folder order (V1): unifiedInbox ? `[Inbox, …splits]` : `[Important, …splits, Other]`.

### 2.2 Split Inbox Settings dialog (`SplitInboxSettingsController` → `enP`, 384604–384780)

```
.Dialog.SplitInboxSettings[.SplitInboxSettings-full-width][.SplitInboxSettings-reordering-enabled][.SplitInboxSettings-active-tab|.SplitInboxSettings-inactive-tab]
  .Dialog-header                         "Split Inbox Settings"
  .SplitInboxSettings-header-row
    div                                  (intro copy, see §6)
    button.Dialog-action.isPrimary       "Add Split Inbox"
  hr.SplitInboxSettings-footer-divider   (V1 only, under header)
  .SplitInboxTabs                        (flag ACTIVE_INACTIVE_SPLITS)
    .SplitInboxTab[.focused] > span.SplitInboxTab-label   "Active" | "Inactive"
    button.SplitInboxSettings-hideEmptySplitsLink         "Hide Empty Split Inboxes"
  [V1 only] button.SplitInboxSettings-hideEmptySplitsLink
  .simplebar.split-inbox-settings-content
    .SplitInboxSettings-importantOtherContainer          (V1 only)
      .SplitInboxSettingsRow.SplitInboxSettingsRow-unifiedInboxHeader   (see 2.3, I•O row)
    .SplitInboxSettings-empty-inactive-tab-notice         (when list empty)
    .SplitInboxSettings-sortable  (Sortable; handle .SplitInboxSettingsRow-dragHandle; draggable .SplitInboxSettingsRow-inbox.draggable; animation 150; forceFallback)
      .SplitInboxSettingsRow.SplitInboxSettingsRow-inbox[.draggable][.SplitInboxSettingsRow-selectable] …
  hr.SplitInboxSettings-footer-divider
  .SplitInboxSettings-footer-text        <a>Learn more</a> about Split Inboxes …
```

`body.SplitInboxSettings-is-dragging` is toggled during drag (cursor grabbing everywhere).

### 2.3 `SplitInboxSettingsRow` (384500–384600) and the Important•Other row (`enI`, 384290–384340)

```
.SplitInboxSettingsRow.SplitInboxSettingsRow-inbox[.draggable|.SplitInboxSettingsRow-account-setup|.SplitInboxSettingsRow-selectable]
  .SplitInboxSettingsRow-description
    .SplitInboxSettingsRow-header
      span > p                      name  ("Important • Other" if id==SH_OTHER && disabled)
      [HoverTrigger] span.SplitInboxSettingsRow-warning-icon[aria-label=Warning]  (critical warningCircle, size small; tooltip = issue message)
    .SplitInboxSettingsRow-subheader[title]   query/description; <span.SplitInboxSettingsRow-italic> for error text; " " when empty
  .SplitInboxSettingsRow-actions
    .SplitInboxSettingsRow-action.SplitInboxSettingsRow-dragHandle  (dragHandle icon small, aria "Reorder Split Inbox")
    .SplitInboxSettingsRow-action.SplitInboxSettingsRow-settings    (settings icon small, aria "Split Inbox Settings")
    SolidCheckbox (V1 only: isChecked=!isDisabled, skipCarbonStyle, useFadedDisabledStyle)

.SplitInboxSettingsRow.SplitInboxSettingsRow-unifiedInboxHeader[.SplitInboxSetting-AccountSetup]
  .SplitInboxSettingsRow-description
    .SplitInboxSettingsRow-header
      p  "Important <span.SplitInboxSettings-separator-dot>•</span> Other"
      .SplitInboxSettingsRow-most-popular > span.SplitInboxSettingsRow-most-popular-text "Most Popular"  (account-setup only)
    .SplitInboxSettingsRow-subheader[.in-account-setup]  "Split conversations from marketing, social networks, and automatic updates"
  .SplitInboxSettingsRow-actions > SolidCheckbox (isChecked = !unifiedInbox)
```

### 2.4 Custom split editor (`SplitInboxCustomSettings`, 383930–384290)

```
.Dialog.SplitInboxCustomSettings  header "New Split Inbox" | "Edit Split Inbox"  (closeGoesBack)
  .Dialog-subheader "Name"
  div > input.Dialog-input[name=editingSplitName][placeholder="Enter a Split Inbox name"][spellcheck=false][autocomplete=off]
      .SplitInboxCustomSettings-error        (name error)
  .Dialog-subheader "Definition"
  div > input.Dialog-input[name=editingSplitQuery][placeholder="Enter a search query that every conversation in this Split Inbox must match"]
  .SplitInboxCustomSettings-help
    p  "Write the search query based on the sender, recipients, subject line, or label. For example:"
    ul > li "from:alice@example.com OR to:feedback@example.com" / li 'subject:"survey results"' / li 'label:"Team Updates"'
  [if account.canUseAutoLabels()]
    .Dialog-subheader "Auto Labels" + sparkle icon 12×12
    .SplitInboxSettings-AutoLabels
      .SplitInboxSettings-AutoLabels-join-type > GenericDropdown (items AND/OR; scrollbar .AutoLabels-join-type-scrollbar)
      .SplitInboxSettings-AutoLabels-labels   > GenericDropdown multi-select (placeholder "Select Auto Labels that will show in this Split Inbox", multiSelectSeparator "OR", showClearSelectionButton; scrollbar .AutoLabels-labels-scrollbar)
         items: .AutoLabelsSettingsRow (label chip + summary) …, last item .AutoLabelsSettingsRow-summary.AutoLabelsSettingsRow-new "Create a new Auto Label"
  .SplitInboxSettings-message.SplitInboxSettings-error-message[.SplitInboxSettings-error-message-no-auto-labels]   (issue)   | .SplitInboxSettings-message (auto-archive notice)
  .SplitInboxCustomSettings-checkboxes-container
    SplitInboxCheckbox  (default label "Also show conversations that match this Split Inbox in Important or Other" — "…in Inbox" when unifiedInbox) isChecked=leaveThreadsInImportantOther
    SplitInboxCheckbox  label "Hide this Split Inbox when empty"
  .Dialog-action-container
    [edit] button.Dialog-action.isTertiary "Turn Off Split Inbox" | "Delete Split Inbox"
    button.Dialog-action.isSecondary "Cancel"
    button.Dialog-action.isPrimary "Save" | "Turn On Split Inbox" | "Create"   (disabled when name empty, or query empty with no auto labels)
```

`SplitInboxCheckbox` (359770–359790): `.SplitInboxCheckbox-container[className]` → `SolidCheckbox` + `span.SplitInboxCheckbox-label`.

### 2.5 Template-based split editor (`SplitInboxTemplateSettings`, 362034–362620)

```
.Dialog.SplitInboxTemplateSettings[.isInbox]   header = template.name, or "Important <span.SplitInboxTemplateSettings-header-dot-separator>•</span> Other"
  .SplitInboxTemplateSettings-templateHeaderBackground        (152px tinted band behind header)
  .SplitInboxTemplateSettings-templateHeader
    p.SplitInboxTemplateSettings-templateHeaderDescription    template.description
    .SplitInboxTemplateSettings-templatePreview > SplitInboxTemplatePreview (234px wide)
  [not Inbox template] .Dialog-subheader "Definition"
  [VIP]  ContactPicker (includeDomains, showAddButton, inputClassName Dialog-input, placeholder = senders.placeholder)
  [editable, not VIP] .SplitInboxTemplateSettings-definitionInputContainer
      input.Dialog-input[name=editingSplitDefinition][placeholder = senders.placeholder || "Enter a search query that every conversation in this Split Inbox must match"]
      button.SplitInboxTemplateSettings-addButton[aria-label="Add to definition"] (plusCircle, brand) — only when input non-empty
  .SplitInboxTemplateSettings-definitionPlaceholder   (query.description text, when template has a fixed query)
  .SplitInboxTemplateSettings-error                    (sender validation error)
  .SplitInboxTemplateSettings-autoLabel-container      (when template lists autoLabels and no senders)
    .SplitInboxTemplateSettings-autoLabel-row …
      .SplitInboxTemplateSettings-autoLabel-value[style --split-inbox-setting-autoLabel-color] > span  (lower-cased auto label name)
      HoverTrigger > .SplitInboxTemplateSettings-info-icon[.hasError][aria-label=info]  (info icon small; critical variant when errored)
    .SplitInboxSettings-message.AutoLabelError          (name-exists / turned-off errors)
    .SplitInboxSettings-message.AutoArchiveNotice       (auto archive notice)
  .SplitInboxTemplateSettings-senderList
    .SplitInboxTemplateSettings-senderRow[.SplitInboxTemplateSettings-selectedItem][tabindex 0|-1] …
      .SplitInboxTemplateSettings-senderFrom  "From"
      .SplitInboxTemplateSettings-senderValue[title]  email/domain
      .SplitInboxTemplateSettings-selectedItemDelete  (trash 14×14, aria "Delete") — editable only
    [Documents template] .SplitInboxSettings-message.DocumentsTemplateAutoLabelNotice > span "Notifications from Office 365 will also appear in this Split Inbox." [+ .SplitInboxTemplateSettings-info-icon.hasError]
  [News template + Auto Labels] SplitInboxCheckbox.NewsSplitAutoLabelCheckbox-container  label "Use Auto Label 'News' to automatically capture any news updates or newsletters"
      .SplitInboxSettings-message.AutoLabelError.NewsSplitAutoLabel  /  .SplitInboxSettings-message.NewsSplitAutoLabel
  .SplitInboxTemplateSettings-checkboxes-container
    SplitInboxCheckbox.SplitInboxTemplateSettings-leaveInImportantOtherToggle[.SplitInboxType-news]   (not for Calendar/Reminders/Inbox/I•O)
    SplitInboxCheckbox  label "Hide Other when empty" (I•O) | "Hide this Split Inbox when empty"
  stickyFooter .Dialog-action-container  (see §4.4 for button matrix)
```

`SplitInboxTemplatePreview` (361906–361982):

```
.SplitInboxTemplatePreview[style --split-inbox-template-color:#rrggbb; --split-inbox-template-color-alpha:#rrggbbaa]
  .SplitInboxTemplatePreview-background
  .SplitInboxTemplatePreview-content
    .SplitInboxTemplatePreview-header > span {name} [+ span.SplitInboxTemplatePreview-icon > span.SplitInboxTemplatePreview-brand-logo > <img|svg 12×12>]
    .SplitInboxTemplatePreview-threadList
      .SplitInboxTemplatePreview-threadRow ×3 (template.preview.threads, or 3 nulls → skeletons)
        .SplitInboxTemplatePreview-fromContainer
          [.SplitInboxTemplatePreview-starred | .SplitInboxTemplatePreview-returnedReminder]  (6px dot)
          .SplitInboxTemplatePreview-value {from} | .SplitInboxTemplatePreview-skeleton
        .SplitInboxTemplatePreview-subjectContainer
          .SplitInboxTemplatePreview-label[style --split-inbox-template-label-color] {label} | .SplitInboxTemplatePreview-shared (share icon 12)
          .SplitInboxTemplatePreview-value[.SplitInboxTemplatePreview-eventSubject] {subject} | .SplitInboxTemplatePreview-skeleton
          .SplitInboxTemplatePreview-calendar (calendar icon 12, when isEvent)
  .SplitInboxTemplatePreview-border.background
  .SplitInboxTemplatePreview-border
```

Template library (`SplitInboxTemplateLibrary`, 384780–384900): `.Dialog.SplitInboxTemplateLibrary-dialog` → shared `TemplateLibrary` (title "Split Inbox Library", subheader "Organize your inbox exactly how you want.", "build your own" CTA). Item renderer:

```
.SplitInboxTemplateLibrary-item[id=templateId]
  SplitInboxTemplatePreview (height 104px)
  .SplitInboxTemplateLibrary-item-header
    p.SplitInboxTemplateLibrary-item-name
    .SplitInboxTemplateLibrary-item-checkmark[aria-label="Template in use"]  (checkmarkInCircle small) — when a split with this templateId/type is enabled
  p.SplitInboxTemplateLibrary-item-description
```

### 2.6 Hide-empty-split nudge and settings

```
.HideSplitNudge-container[.is-visible]
  .HideSplitNudge-card
    .HideSplitNudge-header
      h3.HideSplitNudge-title "Hide empty Split Inboxes"
      button.HideSplitNudge-close[aria-label=Close] (close icon)
    .HideSplitNudge-body
      p "You can now hide empty Split Inboxes. These Split Inboxes will show again as soon as new messages arrive."
      p "Stay focused and in flow!"
    .HideSplitNudge-footer > button.HideSplitNudge-cta "Try it out"

.Dialog.HideEmptySplitsSettings  header "Hide Empty Split Inboxes"
  p.HideEmptySplitsSettings-empty "No active Split Inboxes to hide when empty."   (when nothing eligible)
  .HideEmptySplitsSettings-subheader
    p "Choose which Split Inboxes are hidden when they have no messages."
    button.HideEmptySplitsSettings-selectAll "Select all" | "Unselect all"
  .simplebar.HideEmptySplitsSettings-list
    .RowCheckbox (×N) > span.RowCheckbox-label {split name} + .RowCheckbox-container > SolidCheckbox.RowCheckbox-checkbox
```

### 2.7 Split onboarding (FTUE)

```
.SplitOnboardingLoadingScreen (GradientLoadingShell) title/subtitle/spinner + p.SplitOnboardingLoadingScreen-message[.is-fading][role=status]
.SplitOnboardingSetupList
  .SplitOnboardingRow.SplitOnboardingRow--default[style --so-row-delay]      (Important row)
    .SplitOnboardingRow-info > span.SplitOnboardingRow-name + span.SplitOnboardingRow-description
    .SplitOnboardingRow-actions > span.SplitOnboardingRow-tag "Default"
  .SplitOnboardingRow.SplitOnboardingRow--toggleable  ×top3
    .SplitOnboardingRow-actions > [span.SplitOnboardingRow-tag.SplitOnboardingRow-tag--category {category}] + button.SplitToggle[.enabled][role=switch] > span.SplitToggle-thumb
  .SplitOnboardingRow.SplitOnboardingRow--default                            (Other row)
  p.SplitOnboardingSetupList-footer "You can update this anytime, with 50+ options in the Split Inbox Library"
.SplitOnboardingPreview > .SplitOnboardingPreview-window
  .SplitOnboardingPreview-tabs[role=tablist]
    span.SplitOnboardingPreview-menu (hamburger icon small)
    span.SplitOnboardingPreview-tab-wrapper[.is-active][.is-hidden][style --so-tab-delay]
      button.SplitOnboardingPreview-tab[.is-active][.is-pulsing][role=tab]
        span.SplitOnboardingPreview-tab-name + span.SplitOnboardingPreview-tab-count
  .EmailPreviewWindow-threads[role=tabpanel] > .EmailPreviewWindow-thread … | PreviewEmptyState
```

### 2.8 Auto Labels

```
.Dialog.AutoLabelsSettingsDialog  header "Auto Labels"
  .Dialog-wrapper
    .AutoLabelsSettingsDialog-header > h1 "Custom Auto Labels"      (if any user labels)
    .AutoLabelsSettingsRow …  (user labels)
    .AutoLabelsSettingsDialog-header > h1 "Built-in Auto Labels" | "Auto Labels"
    .AutoLabelsSettingsRow …  (system labels)
    label.AutoLabelsSettingsDialog-training-opt-out (employees only) > SolidCheckbox(isChecked = settings ai/autoLabelTrainingOptOut) + span "Opt out of Auto Label training" + span.AutoLabelsSettingsDialog-training-opt-out-meta " Internal only. " a.actionText "Learn more" (→ docs.superhuman.com Auto-Labels-training-on-internal-mailboxes FAQ)
  .Dialog-action-container > button#new-auto-label-button.Dialog-action.isImmersive "New Auto Label"

.AutoLabelsSettingsRow
  [.AutoLabelsSettingsRow-select > .AutoLabelsSettingsRow-select-checkbox-container > SolidCheckbox]  (selectable mode)
  .AutoLabelsSettingsRow-label-container[.clickable] > ThreadLabel chip (UW)
  .AutoLabelsSettingsRow-summary[.span2][.clickable][title] > p[.skipCarbonStyle] {summary || prompt}
  [span.AutoLabelsSettingsRow-selected-icon (check)]
  [.AutoLabelsSettingsRow-settings (gear small, aria "Auto Label Settings")]

.Dialog.AutoLabelDetailDialog (header = name + sparkle 12×12; closeGoesBack → AUTO_LABELS_SETTINGS)
  .AutoLabelDetailDialog-detail > ThreadLabel + h1.AutoLabelDetailDialog-summary
  a.AutoLabelDetailDialog-createSplitInbox > span "Create a Split Inbox with {name}" + rightArrow

.AutoLabelTemplate.background-{hex}  (library card)
  .AutoLabelTemplate-icon > TemplateIcon
  .AutoLabelTemplate-content > .AutoLabelTemplate-name > span {name} [+ .AutoLabelTemplate-in-use-indicator[aria-label="Template in use"]] ; p.AutoLabelTemplate-description

.Dialog.AutoLabelTemplateDetailDialog.background-{hex}
  .AutoLabelTemplateDetail-templateHeaderBackground / -templateHeader > p.-templateHeaderDescription + .-templatePreview > .AutoLabelTemplate-icon
  .AutoLabelTemplateDetail-moveToOtherSection > label.AutoLabelTemplateDetail-moveToOtherLabel[.disabled] > SolidCheckbox + span.-moveToOtherLabelText "Always move {name} conversations to Other" ; .AutoLabelTemplateDetail-moveToOtherInfoTooltipIcon
  a.AutoLabelTemplateDetail-createSplitInbox "Create a Split Inbox with {name} »"
  .AutoLabelTemplateDetail-contentText "When turned on, Superhuman Mail will classify new emails and emails from the last 14 days."

.CreateUpdateAutoLabelDialog-container.Dialog-container[.Dialog-with-preview]
  .Dialog.CreateUpdateAutoLabelDialog  header "New Auto Label" | "Edit Auto Label" + sparkle [+ Tag "Beta" .CreateUpdateAutoLabelDialog-header-tag]
    form.Dialog-form > .simplebar.Dialog-fields-container
      .Dialog-field > input#autolabel-name.Dialog-input[.error][placeholder="Enter a name"]
      AutoLabelSearchGroups  (see below)
      .Dialog-field > a.CreateUpdateAutoLabelDialog-createSplitInbox "Create a Split Inbox with {name} »" (edit only)
    .Dialog-action-container  [edit] button.Dialog-action.isSecondary.delete "Delete Auto Label" + button.Dialog-action.isSecondary.cancel "Cancel" + button.Dialog-action.isImmersive "Save" | [new] single button.Dialog-action.isImmersive "Create Auto Label"   (page.js 376019–376030)

.AutoLabelSearchGroups
  [.AutoLabelSearchGroup-separator > span.AutoLabelSearchGroup-separator-content {And|Or|Exclude}]  (between groups)
  .AutoLabelSearchGroup
    .AutoLabelSearchGroup-row ×items
      .AutoLabelSearchGroup-row-left > span.AutoLabelSeparatorButton "Include"|"Exclude" (first row) | auto_label_separator_button (AND/OR toggle)
      AutoLabelInputGroup (.AutoLabelInputGroup > .AutoLabelInputGroup-label {From|To|Subject|Label} + .AutoLabelInputGroup-value/.AutoLabelInputGroup-text + .AutoLabelSearchGroup-trash > .AutoLabelSearchGroup-trash-icon)
      | .AutoLabelPromptHeader (AI prompt header)  → .AutoLabelSearchGroup-prompt > textarea + p.AutoLabelSearchGroup-prompt-description
    .AutoLabelSearchGroup-actions > button.AutoLabelSearchGroup-action[.disabled] × "AI Prompt" "From" "To" "Subject" "Label"
  .AutoLabelSearchGroup-exclusion-wrapper > .AutoLabelSearchGroup-exclusion-text "Add exclusions" + .AutoLabelSearchGroup-exclusion-icon
  .AutoLabelSearchGroup-exclusionsStartingPoint > GenericList "Choose a starting point:"
```

### 2.9 Auto Archive

```
.Dialog.AutoArchiveSettingsDialog[data-origin-mode=light]  header "Auto Archive"
  .AutoArchiveTabs > .AutoArchiveTab[.focused] > span.AutoArchiveTab-label   (tab list depends on account, ids: auto_labels | custom_labels | always_archive | never_archive; labels in §4.10)
  [while loading] .Dialog-wrapper > .AutoArchiveSettingsDialog-loading > MigratedSpinner(size small, aria "Loading Auto Archive settings")
  .Dialog-wrapper
    [auto_labels tab, new groups UI] .AutoArchiveOverviewTab
        .AutoArchiveDailyDigest > .AutoArchiveDailyDigest-copy > p.-title "Daily Digest" + p.-description ; Switch(size small)
        .simplebar.AutoArchiveOverviewTab-groups > .AutoArchiveGroups
          .AutoArchiveGroup ×3 (Notifications / News / Promotions)
            .AutoArchiveGroup-header
              button.AutoArchiveGroup-headerMain[aria-expanded] > .AutoArchiveGroup-chevron (chevron right/down small) + span.AutoArchiveGroup-title
              .AutoArchiveGroup-headerRight > span.AutoArchiveGroup-count[role=status] "{n} of {m} set to Archive" + Switch (sr-only "Auto Archive for {title}")
            [expanded & enabled] .AutoArchiveGroup-body#auto-archive-group-body-{id}
              .AutoArchiveSubcategory[.AutoArchiveSubcategory-archived] ×chips
                span.AutoArchiveSubcategory-emoji[.AutoArchiveSubcategory-emojiMuted] ; span.AutoArchiveSubcategory-label
                HoverTrigger.AutoArchiveSubcategory-info > button.AutoArchiveSubcategory-infoButton[aria-label="Show examples for {label}"] (info icon)
                SegmentedControl.AutoArchiveSubcategory-segmented (size small; items "Inbox"/"Archive")
              .AutoArchiveGroup-footer > button.AutoArchiveGroup-reset[disabled] > .AutoArchiveGroup-resetIcon "Reset Defaults"
            [expanded & disabled] .AutoArchiveGroup-disabledBody > p.AutoArchiveGroup-helperText "All {title} will stay in your inbox."
    [legacy auto_labels / custom_labels] .AutoLabelsTab > label.Dialog-field-label + .simplebar.AutoLabelsTab-labels-list > .AutoLabelsTab-checkboxes > AutoLabelCheckboxes ; label.Dialog-field-label.AutoArchiveSettingsDialog-disclaimer
    [always_archive | never_archive] .ArchiveRulesTab
        label.Dialog-field-label "Going forward, all conversations from these senders will always|never skip the inbox:"
        .Dialog-section-container > ContactPicker(includeDomains, excludeGenericDomains)
        .simplebar.Dialog-section-container.ArchiveRulesTab-rule-list
          .ArchiveRulesTab-rule > span {target} + .ArchiveRulesTab-rule-remove (trash 14) ; [.ArchiveRulesTab-rule-collision-warning]
        label.Dialog-field-label.AutoArchiveSettingsDialog-disclaimer
  .Dialog-action-container > button.Dialog-action.isPrimary "Save" (disabled unless dirty)

Tooltip.AutoArchiveExamples (placement left; width 280 / 224 when description)
  .AutoArchiveExamples-description > span.AutoArchiveExamples-descriptionLabel {label} {description}
  | .AutoArchiveExamples-title "Examples" + .AutoArchiveExamples-list > .AutoArchiveExamples-row > span.AutoArchiveExamples-avatar{initials} + .AutoArchiveExamples-rowText > span.-name + span.-snippet
```

### 2.10 Auto Responses (above compose, 321630–321680)

```
.AutoResponses.AutoResponses-persistentChevron
  FocusRegion(AUTO_RESPONSES)
    .AutoResponses-options
      .AutoResponses-chips
        [.AutoResponses-short-wrapper > button.AutoResponses-short > span.AutoResponses-short-text]   (instant-event response, optional)
        .AutoResponses-short-wrapper ×responses
          button.AutoResponses-short[.AutoResponses-short-active]
            span.AutoResponses-short-text   (short text, trailing periods stripped)
            .AutoResponses-short-caret[.AutoResponses-short-caret-visible][.AutoResponses-short-caret-open] > chevron
          [Tethered] .AutoResponses-short-hover-dropdown-menu[.isMarketing] > .AutoResponses-short-hover-dropdown
            .AutoResponses-short-hover-dropdown-item[.highlighted] "Sources" [+ info icon 14]
            .AutoResponses-short-hover-dropdown-item.positive-feedback "Good response" + thumbs-up 14
            .AutoResponses-short-hover-dropdown-item.negative-feedback "Bad response" + thumbs-down 14
          [Tethered] .AutoResponses-sources-popover[.…]            (346px card; opened from the "Sources" item)
            .simplebar.AutoResponses-sources-popover-items          (max-height 428px)
              .AutoResponses-sources-popover-item-container[.highlighted] ×sources
                .AutoResponses-sources-popover-item
                  .AutoResponses-sources-popover-item-header-container
                    .AutoResponses-sources-popover-item-header
                      .AutoResponses-sources-popover-item-icon[.hasBackground] > svg | .AutoResponses-sources-popover-item-icon-image (16×16 favicon)
                      .AutoResponses-sources-popover-item-type   capitalize(source.type)
                    [.AutoResponses-sources-popover-item-date]    formatted date (uppercase)
                  .AutoResponses-sources-popover-item-title       source.title
                  .AutoResponses-sources-popover-item-snippet     2-line clamp
            [.AutoResponses-sources-popover-go-connectors-cta[.showScrollShadow][.isFocused]   (footer CTA to connect more sources)
              .AutoResponses-sources-popover-go-connectors-external-icon
              .AutoResponses-sources-popover-go-connectors-cta-text
              .AutoResponses-sources-popover-go-connectors-cta-icons > .AutoResponses-sources-popover-go-connectors-cta-icon[.--fills-badge] ×≤3 (overlapping 18px badges)]
      .AutoResponses-exposedFeedback > span "How is this draft?" + Feedback.AutoResponses-exposedFeedback-buttons (tooltip "Give feedback on this auto draft")
    .AutoResponses-long > span (HTML of long response; preview on hover)
  .AutoResponses-loading "Refreshing…"
```

### 2.11 Out of Office Reply

```
.Dialog.OutOfOfficeReplyDialog.isGoogle.Theme-light[data-origin-mode=light][data-origin-theme=superhuman]  header "Out of Office Reply"
  .OutOfOfficeReply-form-container[.isDisabled][.isLoading]
    .OutOfOfficeReply-toggle-container-google > label.OutOfOfficeReply-label "Enable Out of Office Reply" + Slider
    hr
    .OutOfOfficeReply-dates-container
      span.OutOfOfficeReply-text "First day:" + CalendarDatePicker
      span.OutOfOfficeReply-text "Last day:"  + CalendarDatePicker (nullable, defaultDisplayString "Select date")
    .OutOfOfficeReply-label-container > label.OutOfOfficeReply-label "Subject"
    .OutOfOfficeReply-text-container > input[placeholder="Enter subject"][maxlength=250]
    .OutOfOfficeReply-label-container-message > label.OutOfOfficeReply-label "Message"
    OutOfOfficeReplyMessageBodyInput (.OutOfOfficeReplyMessageBodyInput-container > .OutOfOfficeReplyMessageBodyInput-label + .OutOfOfficeReplyMessageBodyInput-editor; placeholder "Enter message")
    .OutOfOfficeReply-checkboxes-container
      .OutOfOfficeReply-text "Only send automatic replies to:"
      label.OutOfOfficeReply-checkbox-container > SolidCheckbox.restrictToContactsCheckbox "People in my contacts"
      label.OutOfOfficeReply-checkbox-container > SolidCheckbox.restrictToDomainCheckbox "People at {domain}"   (hidden for gmail.com)
  .Dialog-action-container > "Cancel" (isSecondary) + "Save" (isImmersive)

.Dialog.OutOfOfficeReplyDialog.outlook.Theme-light
  .OutOfOfficeReply-form-container.outlook
    .OutOfOfficeReply-toggle-container-outlook > label.OutOfOfficeReply-label[.isLoading] "Enable Out of Office Reply" + Slider
    hr.OutOfOfficeReply-divider
    .OutOfOfficeReply-date-range-container
      label.OutOfOfficeReply-checkbox-container.outlook[.disabled] > SolidCheckbox.enableDateRangeCheckbox
      .OutOfOfficeReply-dates-container.outlook
        .OutOfOfficeReply-date-time-container[.inactive][.isDisabled] > span.OutOfOfficeReply-text[.isDisabled] "First day:" + DatePicker + span.OutOfOfficeReply-text[.isDisabled] "at" + GenericDropdown(closableDropdown; input.OutOfOfficeReply-date-time-input[.isDisabled][.isActive]; placeholder "9:00 AM"; selectorListClassName .OutOfOfficeReply-date-time-dropdown)
        … "Last day:" …
    (internal message editor) ; .OutOfOfficeReply-toggle-container-outlook > label.OutOfOfficeReply-label.externalAudience "Send automatic replies outside of {domain}" + Slider
    .OutOfOfficeReply-checkboxes-container.outlook[.isDisabled] > label.OutOfOfficeReply-contacts-checkbox-container[.disabled] > SolidCheckbox.restrictToContactsCheckbox + span.OutOfOfficeReply-text.OutOfOfficeReply-checkbox-label "Only send replies to people in my contacts"
    (external message editor .outlook, placeholder "Enter message")
  .Dialog-action-container > "Cancel" + "Save"

MessageBar (status bar, color green): title "Out of Office Reply is On", description "To turn off automatic replies, hit ⌘ K → Out of Office Reply."
```

---

## 3. Visual spec tables

Font stack everywhere: legacy `"Superhuman Adelle", …`; Origin themes (`.Theme-light`, `.Theme-dark`) prepend `SuperMailSans`. All text is `-webkit-font-smoothing: antialiased`. At `max-resolution: 1dppx` every size bumps `+1px` (12→13 with `letter-spacing:.005em`; 14/16 → +1 with `letter-spacing:0`). Column "Legacy" = `.Theme-snow`/`.Theme-carbon` literal values; "Origin" = `.Theme-light`/`.Theme-dark` token.

### 3.1 Inbox split tabs (`Folder-*`, css 155725–156060) and header

| Selector | Property | Legacy snow / carbon | Origin light / dark |
|---|---|---|---|
| `.ThreadListHeader` | background | `hsla(0,0%,100%,.9)` / `rgba(39,41,45,.9)`; `.isInboxZero` → none | `var(--origin-color-background-base-default)` |
| `.ThreadListHeader` | transition | `opacity 150ms ease`; z-index 1 | same |
| `.ThreadList-header` | padding | `32px 8rem 20px 3.5rem`; left 44px when `.Left-Pane-visible` or ≤1152px | same |
| `.ThreadList-header-label` | font | 16px / 24px, weight normal, flex-wrap | same |
| `.Folder-container` | layout | `display:flex; margin-right:1.5rem; max-width:100%`; last-child `margin-right:1rem`; `.hasBullet` → `margin-right:8px` | same |
| `.Folder-container.Folder--hidden` | hide anim | `max-width:0; margin-right:0; opacity:0; overflow:hidden; pointer-events:none; transition: opacity 250ms cubic-bezier(.19,1,.22,1), max-width 250ms cubic-bezier(.19,1,.22,1) 50ms, margin-right 250ms cubic-bezier(.19,1,.22,1) 50ms` | same |
| `.Folder-name` | color | `rgba(0,0,0,.4)` / `hsla(0,0%,100%,.4)` | `var(--origin-color-text-base-accent)` |
| `.Folder-name:hover` | color | `rgba(0,0,0,.6)` / `hsla(0,0%,100%,.6)`; cursor pointer | `var(--origin-color-text-base-subdued)` |
| `.Folder-name.isSelected` | color | `rgba(0,0,0,.8)` / `hsla(0,0%,100%,.85)` | `var(--origin-color-text-base-default)` |
| `.isInboxZero .Folder-name` | color | `hsla(0,0%,100%,.4)` (+ `transition: color 150ms ease`); selected `.85`, hover `.6` | same |
| `.Folder-name.isEmojiOnlyFolderName` | opacity | `.6`; hover/selected `1` | same |
| `.Folder-name:focus(-visible) .Folder-name-label` | focus ring | `box-shadow: 0 2px #aeb1dd` | `box-shadow: 0 2px var(--origin-color-border-base-active)` |
| `.Folder-name-label` | text | `overflow:hidden; text-overflow:ellipsis; white-space:nowrap` | same |
| `.Folder-count` | font/pos | `margin-left:5px; font-size:12px; line-height:24px; top:1px`; legacy adds `font-variant: all-petite-caps; font-size:inherit; line-height:inherit` | 12px/24px |
| `.Folder-count` | color | `rgba(0,0,0,.25)` / `hsla(0,0%,100%,.25)`; `.isSelected` → `.35`/`.35` | accent → subdued when selected |
| `.Folder-count` | width anim | `--charSize:8px; width:var(--charSize); transition: width 100ms 250ms ease-in-out`; `.Folder-count-double-digit` ×2, `-triple-digit` ×3, `-incomplete` +1 char | same |
| `.Folder-count-plus` | | `position:relative; top:0 (legacy top:1px); margin:0 1px` | same |
| `.Folder-bullet` | | `padding-left:8px` (5px after count); color `rgba(0,0,0,.3)` / `hsla(0,0%,100%,.3)` | `var(--origin-color-text-base-accent)` |
| `.Folder-auto-label-icon` | | `margin-left:5px` | same |
| `.Folder-settings` | | `margin-left:24px; cursor:pointer; opacity:0; transition: opacity 150ms ease; top:-2px (legacy 0)`; hover container → opacity 1 (legacy .4, hover .6); fill `#000`/`#fff` | hover sets `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` |
| `.ThreadList-tab` (filter chip) | | `inline-block; height:22px; margin-right:1.5rem; margin-top:1px; border-radius:6px; border:1px solid #dee1e6 (carbon hsla(0,0%,100%,.3)); padding:0 8px; color:#72c0ea; cursor:pointer`; hover border `#72c0ea`; focus border `#aeb1dd`; `+` sibling margin-left 5px | color `var(--origin-color-link-text-primary)`; hover border `var(--origin-color-actions-unread)` |

Tooltip under a folder: `Tooltip` placement bottom, `.ThreadList-folder-tooltip-description` + key code (see §4.1). Hover delay = `TOOLTIP_HOVER_WITH_DELAY` = **300 ms** (page.js 127626; sibling constants `INBOX_COUNTS: 1000` at 127637).

### 3.2 Split Inbox Settings dialog (css 182470–183260)

| Selector | Property | Legacy | Origin |
|---|---|---|---|
| `.SplitInboxSettings` | dialog pos | `margin-top:16vh; margin-bottom:auto; max-height:calc(100% - 30vh); display:flex; flex-direction:column; overflow initial` | same |
| `.SplitInboxSettings.SplitInboxSettings-inactive-tab` | | `padding-bottom:20px` | |
| `.SplitInboxSettings .Dialog-header` | | `margin-bottom:20px` | |
| `.SplitInboxSettings hr` | | `border:0; border-bottom:1px solid rgba(0,0,0,.1); margin-bottom:11px`; full-width variant `margin:12px 32px 0` | |
| `hr.SplitInboxSettings-footer-divider` | | `border-bottom:1px solid rgba(0,0,0,.09); margin:0` | `var(--origin-color-border-base-subdued)` |
| `.SplitInboxSettings .Dialog-action-container` | | `height:46px; margin:0; padding-top:16px; border-top:1px solid #ededed` | border `var(--origin-color-border-base-subdued)` |
| `.SplitInboxSettings .Dialog-action` | | `height:32px; top:0` | |
| `.SplitInboxSettings-header-row` | | `display:flex; gap:20px; margin-bottom:20px`; text 12px/20px `rgba(0,0,0,.9)` | text `var(--origin-color-text-base-default)` |
| `.SplitInboxSettings-header-row .Dialog-action` | | `flex-shrink:0; box-sizing:content-box; width:116px; height:20px; margin-top:4px` (14px font at 1dppx) | |
| `.split-inbox-settings-content` | scroll area | `min-height:0; height:100%; padding:12px 16px 12px 0; width:calc(100% + 16px)`; full-width: `padding-right:0; margin-left:-32px; width:calc(100% + 64px)` | |
| `.SplitInboxTabs` | | `display:flex; gap:24px; align-items:center; padding-bottom:3px; border-bottom:1px solid rgba(0,0,0,.1)` | `var(--origin-color-border-base-default)` |
| `.SplitInboxTab` | | `position:relative; top:4px; border-bottom:2px solid transparent; padding-bottom:5px; cursor:pointer` (legacy: 1px border, padding-bottom 7px) | |
| `.SplitInboxTab.focused` | | `border-color: rgba(0,0,0,.8)` | `var(--origin-color-border-selected-active)` |
| `.SplitInboxTab-label` | | 12px/16px normal, `top:1px`, `rgba(0,0,0,.4)`; focused `rgba(0,0,0,.8)` | subdued → `text-base-default` |
| `.SplitInboxSettings-hideEmptySplitsLink` | | 12px/16px, `color:#54acdc; background:none; border:none; padding:0; padding-top:12px`; inside tabs: `margin-left:auto; padding-top:0` | `var(--origin-color-link-text-primary)` |
| `.SplitInboxSettings-importantOtherContainer` | | `margin-top:28px` (full-width `20px !important`) | |
| `.SplitInboxSettings-sortable` | | `padding:10px; padding-top:0; margin:-10px; max-height:calc(100% - 264px)`; full-width `padding:4px 0 8px; margin:unset; max-height:unset` | |
| `.SplitInboxSettings-is-dragging *` | | `cursor: grabbing !important` | |
| `.SplitInboxSettings-separator-dot` | | `color: rgba(0,0,0,.25); margin: 0 1px` | |
| `.SplitInboxSettings-footer-text` | | 12px/20px `rgba(0,0,0,.9)`; `margin-top:16px; top:0`; links `#54acdc` | `text-base-default`; links `link-text-primary` |
| `.SplitInboxSettings-empty-inactive-tab-notice` | | 12px/20px `rgba(0,0,0,.4)`; `margin:4px 32px 8px`; active-tab variant `padding:8px 0 20px` | subdued |
| `.SplitInboxSettings-message` | notice | `margin-top:12px; margin-bottom:8px`; 12px/20px; `top:3px`; `rgba(0,0,0,.4)` | subdued |
| `.SplitInboxSettings-error-message` | | `color:#e5675c`; links `#54acdc`; `-no-auto-labels` → `margin-top:28px` | `var(--origin-color-text-critical-default)` |
| `.SplitInboxSettings-AutoLabels` | | `display:flex`; `-join-type` `min-width:46px`; `-labels` `margin-left:12px; width:100%; overflow-x:hidden` | |
| `.AutoLabels-join-type-scrollbar` | | `width:100px; overflow:hidden` | |
| `.AutoLabels-labels-scrollbar` | | `max-height:200px; width:456px`; rows `display:flex; gap:12px`; label container `min/max-width:118px; margin-top:3px`; summary p 12px/20px ellipsis `rgba(0,0,0,.55)` | subdued |
| `.AutoLabelsSettingsRow-new p` | | `color:#54acdc !important` | `link-text-primary` |

### 3.3 `SplitInboxSettingsRow` (css 183333–183800)

| Selector | Property | Legacy | Origin |
|---|---|---|---|
| `.SplitInboxSettingsRow` | | `padding-bottom:8px; display:flex`; `.SplitInboxSettingsRow-account-setup` 10px; full-width `padding:4px 32px 8px` | |
| `.SplitInboxSettingsRow-selectable` | | `cursor:pointer`; hover bg `#f2f4fa` / `#dfe3f1` | hover `var(--origin-color-fill-active-default)` |
| `.SplitInboxSettingsRow-unifiedInboxHeader` | | `cursor:pointer; margin-bottom:8px`; in dialog `margin-bottom:0; margin-top:16px`; non-full-width `margin-bottom:12px` | |
| `.SplitInboxSettingsRow-inbox` | | `margin:0 -12px; padding:4px 12px 8px; display:flex; align-items:start; font-variant-ligatures:none`; full-width `margin:0`; `:empty` height 28px | |
| `.sortable-ghost` | | `opacity:0` | |
| `.sortable-fallback` | drag preview | `opacity:1 !important; background:#fff; border-radius:4px; box-shadow:1px 1px 4px rgba(0,0,0,.2); position:relative`; `::before` left bar `width:3px; background:#aeb1dd; border-radius:4px 0 0 4px` | bg `var(--origin-color-background-base-subdued)`; bar `var(--origin-color-border-base-active)` |
| `.SplitInboxSettingsRow-description` | | `flex:1 1 auto; overflow:hidden` | |
| `.SplitInboxSettingsRow-header p` | name | 12px/20px, **600**, `top:3px`, `rgba(0,0,0,.9)`, inline-block | `text-base-default` |
| `.SplitInboxSettingsRow-most-popular` | badge | `background: linear-gradient(273.81deg,#d9e3ff 0%,#ffe8ff 100%); border-radius:2px; margin:3px 0 0 12px; padding:0 4px`; text 10px/12px 600 uppercase `rgba(0,0,0,.75)` | text `text-base-accent` |
| `.SplitInboxSettingsRow-warning-icon` | | `position:relative; top:7px; margin-left:4px; cursor:pointer`; stroke `#e5675c` | |
| `.SplitInboxSettingsRow-subheader` | | 12px/20px normal `rgba(0,0,0,.5)`; `overflow:hidden; text-overflow:ellipsis; white-space:nowrap`; `.in-account-setup` → 16px line, wraps, `rgba(0,0,0,.55)` | `text-base-accent` |
| `.SplitInboxSettingsRow-italic` | | `font-style:italic; color:rgba(0,0,0,.4)` | subdued |
| `.SplitInboxSettingsRow-actions` | | `flex:0 0 auto; display:flex; align-items:center; height:24px; margin-top:10px`; `.SolidCheckbox` `padding:6px; margin-right:-8px` | |
| `.SplitInboxSettingsRow-action` | icon btn | `inline-block; cursor:pointer; padding:6px; color:rgba(0,0,0,.7)`; svg fill `rgba(0,0,0,.3)` → hover `.4`; `transition: fill linear 64ms` | hover `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` |
| `.SplitInboxSettingsRow-dragHandle`, `-settings` | reveal | `opacity:0; transition: opacity 150ms ease`; row hover → 1; while dragging → 0; drag handle `cursor:grab`, active `grabbing` | |
| `.SplitInboxSetting-AccountSetup-container` | FTUE | `padding:0 36px`; header 16px/20px `rgba(0,0,0,.75)` `margin-bottom:6px`; subheader 12px/20px `padding-right:92px` (76px ≤982px) | |

### 3.4 Custom split editor (css 181985–182400) & `SplitInboxCheckbox` (157097–157150)

| Selector | Property | Legacy | Origin |
|---|---|---|---|
| `.SplitInboxCustomSettings` | | `margin-top:16vh; margin-bottom:auto; max-height:calc(100% - 30vh)` | |
| `.SplitInboxCustomSettings .Dialog-input` | | 12px/20px, weight 400, `top:3px`, `rgba(0,0,0,.9)`; `.error` → `#ef8e8e` | `text-base-default`; error `text-critical-default` |
| `.SplitInboxCustomSettings .Dialog-subheader` | | 12px/20px **600**, `margin-bottom:12px; display:flex; align-items:center`; svg `margin-left:4px; top:-2px` (legacy width 12, top 0) | |
| `.SplitInboxCustomSettings .ThreadLabel` | chip | `cursor:default; max-width:134px; ellipsis; top:-1px`; legacy color `#fff`; hover no shadow | |
| `.has-multi-select-items .GenericDropdown-value` | | `padding:4px 0`; `.GenericDropdown-multi-select` height 16px | |
| `.SplitInboxCustomSettings-help` | | `margin-top:16px`; p/ul 12px/20px `rgba(0,0,0,.4)`; ul `padding-inline-start:20px` | subdued |
| `.SplitInboxCustomSettings-error` | | 12px/20px `#ef8e8e`; `margin-top:16px` | `text-critical-default` |
| `.SplitInboxCustomSettings-checkboxes-container` | | `display:flex; flex-direction:column; margin-top:16px` | |
| `.SplitInboxCheckbox-container` | | `margin:8px 0 0; display:inline-flex; align-items:center; cursor:pointer` | |
| `.SplitInboxCheckbox-label` | | `margin-left:12px`; 12px/16px normal `top:1px`; `rgba(0,0,0,.55)` | `var(--origin-color-text-base-subdued)` |

### 3.5 Template editor & preview (css 157217–158400)

| Selector | Property | Legacy | Origin |
|---|---|---|---|
| `.SplitInboxTemplateSettings` | | `margin-top:16vh; margin-bottom:auto; max-height:calc(100% - 30vh)`; `.Dialog-subheader` 600; `.Dialog-input` 400; `.ContactPicker-focus-bar` hidden; `.Dialog-action` `top:1px`; `.isPrimary:disabled` bg `rgba(0,0,0,.035)` | |
| `-header-dot-separator` | | `rgba(0,0,0,.4)` | subdued |
| `-templateHeaderBackground` | band | `z-index:-1; position:absolute; top:0; left:0; width:100%; height:152px; border-radius: var(--origin-radius-large) var(--origin-radius-large) 0 0` (legacy `var(--dialog-border-radius)` and `opacity:50%`); bg `#f2f4fa` / `#dee3f2` | `var(--origin-color-background-brand-subdued)` |
| `-templateHeader` | | `display:flex; margin-top:8px; margin-right:-32px; height:104px` | |
| `-templateHeaderDescription` | | 14px/24px normal; `max-width:276px; padding-top:20px; text-wrap:pretty` | |
| `-templatePreview` | | `margin-left:auto; width:234px`; inner border/background radius `0` except top-left `var(--origin-radius-large)` (legacy 4px) | |
| `-definitionInputContainer` | | `position:relative; display:flex; align-items:center`; input `flex:1; padding-right:24px` | |
| `-addButton` | | `position:absolute; right:0; top:50%; translateY(-50%); border:none; background:none; border-radius:50%`; legacy `transition: box-shadow 100ms ease`, hover/focus `box-shadow:0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)`; fill `#aeb1dd` | fill `var(--origin-color-background-brand-default)` |
| `-definitionPlaceholder` | | 12px/20px `rgba(0,0,0,.9)`; `text-wrap:pretty` | `text-base-default` |
| `-error` | | 12px/20px `#ef8e8e`; `margin-top:16px` | `text-critical-default` |
| `-info-icon` | | `cursor:pointer; padding-left:4px`; legacy svg 16px fill `rgba(0,0,0,.3)`; `.hasError` → `#f67b7c`, cursor default | |
| `-autoLabel-row` | | `display:flex`; `+ row` `margin-top:8px`; value span 10px/12px **600** `padding:3px 4px 1px; border-radius:2px; color:#fff; background: var(--split-inbox-setting-autoLabel-color)` | color `var(--origin-color-text-light-default)` |
| `.SplitInboxSettings-message.AutoLabelError` (in template) | | `top:1px; color:#e5675c`; inner button `color:#54acdc; margin:0`; `.NewsSplitAutoLabel` `margin:2px 0 6px` | critical / link-text-primary |
| `.SplitInboxSettings-message.AutoArchiveNotice` | | `top:0` | |
| `.DocumentsTemplateAutoLabelNotice:not(.AutoLabelError)` | | `display:flex; top:-1px` | |
| `-checkboxes-container` | | `display:flex; flex-direction:column; margin-top:16px`; after News checkbox `margin-top:0`; `.SplitInboxType-news` checkbox `margin-top:8px` | |
| `-senderList` | | `margin-top:12px; width:100%` | |
| `-senderRow` | | `display:flex; align-items:center; margin:0 -8px 4px; padding-left:8px; gap:16px; height:32px; border-radius: var(--origin-radius-small)` (legacy 4px); bg `#f2f4fa` / `#dee3f2` | `var(--origin-color-background-base-subdued)` |
| `-senderRow.SplitInboxTemplateSettings-selectedItem:focus` | | `box-shadow: 0 0 0 2px #bec1e4` | |
| `-selectedItemDelete` | | `cursor:pointer; visibility:hidden; margin-left:auto; padding:8px`; row hover/focus → visible; fill `rgba(0,0,0,.4)` → hover `.5`; `transition: fill linear 64ms` | subdued → accent |
| `-senderFrom` | | 12px/16px `rgba(0,0,0,.55)` `top:1px` | subdued |
| `-senderValue` | | 12px/20px `rgba(0,0,0,.9)` `top:1px` | `text-base-default` |
| `.SplitInboxTemplatePreview` | | `position:relative; width:100%; height:100%` | |
| `-background` | | `height:100%; border-radius: var(--origin-radius-small)` (legacy 4px); `background: var(--split-inbox-template-color-alpha)` | light: `color-mix(var(--split-inbox-template-color), transparent 78%)`; dark: `var(--split-inbox-template-color)` |
| `-content` | | `position:absolute; top:12px; left:12px; width/height:calc(100% - 12px); padding:14px 0 0 20px; border-top-left-radius & border-bottom-right-radius: var(--origin-radius-small)`; bg `#fff` | `var(--origin-color-background-elevated-default)` |
| `-header` | | 12px/12px, `display:flex; align-items:center`, `rgba(0,0,0,.4)`; `-icon` `margin-left:4px; color: var(--split-inbox-template-color)`; brand-logo `opacity:65%`; legacy svg/img height 11px (Otter 8px, Fireflies 13px) | subdued |
| `-threadList` | | `flex column; row-gap:9px; margin-top:12px` (10px inside library item); color `rgba(0,0,0,.4)` | subdued |
| `-threadRow` | | `display:flex; column-gap:10px`; skeleton widths row1 40px, row2 60px, row3 50px | |
| `-fromContainer` / `-subjectContainer` | | `display:flex; min-width:70px` / `display:flex; min-width:0; width:100%` | |
| `-value` | | 8px/8px (1dppx 9px/9px) `overflow:hidden; white-space:nowrap; top:2px`; `.-eventSubject` ellipsis | |
| `-skeleton` | | `height:8px; width:100%; top:1px; border-radius: var(--origin-radius-half)` (legacy 2px); bg `rgba(0,0,0,.1215686275)` | `var(--origin-color-border-base-default)` |
| `-starred` / `-returnedReminder` | dots | `6×6; border-radius:50%; top:2px; margin:0 4px 0 -10px`; starred `#ffcb33`; reminder `#ce9ece` | `var(--origin-color-actions-star)` / `var(--origin-color-actions-reminder-default)` |
| `-label` | mini chip | 6px/9px **600**; `background: var(--split-inbox-template-label-color); border-radius:1px; height:8px; padding:0 2px; color:#fff; margin:1px 4px 0 0` | `var(--origin-color-text-base-inverse)` |
| `-shared` / `-calendar` | | `top:1px; margin-right:4px` (svg 8×8); `-calendar` `margin:1px 8px 0 4px`; fills `rgba(0,0,0,.3)` | |
| `-border` | | `pointer-events:none; absolute inset 0; border:1px solid rgba(0,0,0,.09); border-radius: var(--origin-radius-small) (legacy 4px); z-index:2`; `.background` variant legacy `1px solid #fff` | `var(--origin-color-border-base-subdued)` |
| `.SplitInboxTemplateLibrary-dialog` | | `max-width:1080px; min-width:510px; width:100%; margin:36px 48px; height:100%; padding:0; overflow:hidden`; close `margin:36px 44px 0 0`; grid `repeat(3,1fr) gap 12px` (2 cols ≤1147px, 1 col ≤719px); item radius `var(--origin-radius-medium)` (legacy 4px) | |
| `.SplitInboxTemplateLibrary-item` | | `padding:8px 8px 12px`; preview `height:104px`; header `display:flex; align-items:center; margin-top:12px`; name 12px/16px **600** `rgba(0,0,0,.9)`; checkmark `margin-left:4px` | `text-base-default` |

### 3.6 Hide-empty-split nudge & settings (css 150724–150900, 169139–169200, 175002–175200)

| Selector | Property | Value |
|---|---|---|
| `.HideSplitNudge-container` | | `position:absolute; left:62px; top:0; z-index:1; max-width:262px; opacity:0; transform:translateY(20px); transition: opacity 250ms ease, transform 250ms ease`; `.is-visible` → `opacity:1; translateY(0)` |
| `.HideSplitNudge-card` | | `background:#45494e; color:#ebeef2; overflow:hidden; border-radius: var(--origin-radius-large)` (legacy 4px); `box-shadow: 0 2px 4px 0 rgba(0,0,0,.1), 0 2px 12px 0 rgba(0,0,0,.05)` (same in both themes — always dark card) |
| `.HideSplitNudge-header` | | `display:flex; align-items:flex-start; justify-content:space-between; padding:12px 12px 0` |
| `.HideSplitNudge-title` | | 12px/24px **600** `top:1px` |
| `.HideSplitNudge-close` | | `position:absolute; top:12px; right:12px; background:none`; svg 12×12 fill `#fff` opacity `.35` → hover `.6`, `transition: opacity 150ms` |
| `.HideSplitNudge-body` | | `padding:8px 12px 12px`; 12px/20px 400; `p + p` `margin-top:12px` |
| `.HideSplitNudge-footer` | | `display:flex; justify-content:flex-end; padding:8px 12px; background:#2d2f34` |
| `.HideSplitNudge-cta` | | 12px/24px **600** uppercase, `cursor:pointer`, `color:#54acdc` (origin `var(--origin-color-link-text-primary)`) |
| `.HideEmptySplitsSettings` | | `margin-top:16vh; margin-bottom:auto; max-height:calc(100% - 30vh); flex column; overflow:hidden`; header `margin-bottom:20px` |
| `.HideEmptySplitsSettings-empty` | | 12px/20px `rgba(0,0,0,.55)` (origin subdued); `padding:8px 0` |
| `.HideEmptySplitsSettings-subheader` | | `display:flex; align-items:baseline; gap:4px; margin-bottom:8px`; p `flex:1` 12px/20px `rgba(0,0,0,.9)` |
| `.HideEmptySplitsSettings-selectAll` | | 12px/20px `#54acdc` (origin link-text-primary); `background:none; border:none; cursor:pointer` |
| `.HideEmptySplitsSettings-list` | | `min-height:0; margin:0 -32px -20px` |
| `.HideEmptySplitsSettings .RowCheckbox` | | `display:flex; align-items:center; justify-content:space-between; cursor:pointer; padding-left/right:64px` |
| `.RowCheckbox` (generic) | | `margin:0 -32px; padding:7px 32px; position:relative`; label 12px/16px `rgba(0,0,0,.85)` (origin text-base-default); `.disabled` `cursor:not-allowed` |

### 3.7 Split onboarding (css 138584–139150) — light-only FTUE surfaces

| Selector | Value |
|---|---|
| `.SplitOnboardingLoadingScreen-message` | 16px/20px 400 `rgba(0,0,0,.6)`; `margin:0; transition: opacity .15s ease`; `.is-fading` opacity 0; reduced-motion: none |
| `.SplitToggle` | `inline-flex; width:36px; height:20px; border-radius:9999px; background:rgba(0,0,0,.1); border:none; padding:0; transition: background .2s ease`; `.enabled` bg `#54acdc`; focus-visible `outline:2px solid #54acdc; outline-offset:2px`; inside `.AccountSetupSection-content--plain` enabled bg `rgba(0,0,0,.85)` |
| `.SplitToggle-thumb` | `position:absolute; left:4px; 12×12; border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.2); transition: transform .2s ease`; enabled → `translateX(16px)` |
| `.SplitOnboardingSetupList` | `flex column; gap:12px` (legacy: `gap:18px; padding:0 36px`) |
| `.SplitOnboardingSetupList-footer` | 12px/16px 400 `rgba(0,0,0,.35)` (origin text-base-accent); `margin:8px 0 0; text-wrap:pretty` |
| `.SplitOnboardingRow` | `display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 20px; background:#fff; border-radius:6px; box-shadow:0 2px 8px rgba(0,0,0,.12); outline:.5px rgba(236,236,236,.3) solid; outline-offset:-.5px; animation: split-row-enter .35s ease backwards; animation-delay: var(--so-row-delay,0ms)`; `--toggleable` cursor pointer; `.FtueSplits` hover bg `#f5f5fa` `transition: background .15s ease`; plain variant: transparent, `border:1px solid #dedbd5 (origin border-base-default); border-radius:12px` |
| `.SplitOnboardingRow-info` | `flex column; gap:10px; min-width:0` |
| `.SplitOnboardingRow-name` | 14px/20px **600** `rgba(0,0,0,.85)` ellipsis |
| `.SplitOnboardingRow-description` | 14px/16px 400 `rgba(0,0,0,.6)`; `text-wrap:pretty` |
| `.SplitOnboardingRow-actions` | `display:flex; align-items:center; gap:8px; flex-shrink:0` |
| `.SplitOnboardingRow-tag` | 10px/12px **600**; `padding:2px 4px 0; background:rgba(0,0,0,.08); border-radius:4px; color:rgba(0,0,0,.55); max-width:160px` ellipsis; `--category` → `background: var(--origin-mail-color-violet-10); color: var(--origin-mail-color-violet-80)` |
| `.SplitOnboardingPreview` | `display:flex; align-self:stretch; flex:1; min-height:0; position:relative; overflow:hidden; width/height:100%` |
| `.SplitOnboardingPreview-window` | `position:absolute; top:120px; left:120px; right:-128px; bottom:-80px; flex column; padding:20px 24px 0; background:#fff; border-top-left-radius:16px; box-shadow: 0 0 2px rgba(20,20,19,.12), 0 6px 24px rgba(20,20,19,.12)` |
| `.SplitOnboardingPreview-tabs` | `display:flex; align-items:center; height:48px; padding:8px 0 4px` |
| `.SplitOnboardingPreview-menu` | `width:16px; margin-right:12px` (in window: flex row, width auto); `-menu-bar` `height:1.5px; border-radius:4px; background:rgba(0,0,0,.6)` |
| `.SplitOnboardingPreview-tab-wrapper` | `overflow:hidden; max-width:300px; flex-shrink:0; transition: max-width .3s ease, opacity .2s ease; animation: split-tab-enter .35s ease backwards; animation-delay: var(--so-tab-delay)`; `.is-active` `background:#fff; box-shadow:0 2px 8px rgba(0,0,0,.12); border-radius:6px` (reset to none inside window); `.is-hidden` `max-width:0; opacity:0; pointer-events:none` and tab `translateX(-10px)` |
| `.SplitOnboardingPreview-tab` | `inline-flex; column-gap:4px; padding:8px 12px; border:none; border-radius:10px; background:transparent; white-space:nowrap; transition: transform .25s ease`; focus-visible `outline:2px solid #54acdc; offset 2px`; `.is-pulsing` `animation: split-tab-pulse .4s ease` |
| `.SplitOnboardingPreview-tab-name` | 14px/20px normal `rgba(0,0,0,.4)` ellipsis; active `.8` |
| `.SplitOnboardingPreview-tab-count` | 12px/20px, `font-variant: all-petite-caps; color:rgba(0,0,0,.25); transition: color .2s ease`; active `.35` |

Keyframes (css 138548–138582) — note the row enters from *above* (negative Y), not below:

```css
@keyframes split-row-enter { from { opacity:0; transform:translateY(-8px) } to { opacity:1; transform:none } }
@keyframes split-tab-enter { from { opacity:0; transform:translateX(-10px) } to { opacity:1; transform:none } }
@keyframes split-tab-pulse { 0%,100% { transform:scale(1) } 50% { transform:scale(1.12) } }
```

`.SplitOnboardingRow` also sets `cursor:default` and a `prefers-reduced-motion: reduce` override (`animation:none; opacity:1; transform:none`). The plain variant (`.AccountSetupSection-content--plain .SplitOnboardingRow`) is `background:rgba(0,0,0,0); box-shadow:none; outline:none; border:1px solid #dedbd5`.

### 3.8 Auto Labels dialogs (css 133402–133700, 170725–171450)

| Selector | Value |
|---|---|
| `.AutoLabelsSettingsDialog .AutoLabelsSettingsRow` | `display:contents` (grid cells); children `margin-bottom:12px; max-width:100%`; `-select` `grid-column: span 1; padding-right:12px; cursor:pointer`; `-select-checkbox-container` `margin-top:5px; width:15px`; `-label-container` `height:20px; min-width:100px; max-width:160px`; `.ThreadLabel-clickable` `height:16px; margin-top:4px`; disabled chip color `rgba(0,0,0,.4)`; `-summary` `padding:0 8px`; `-settings` opacity 0 → row hover 1 (legacy .4 / hover .6) |
| `.AutoLabelSearchGroup` | `background:#fff` (origin `var(--origin-color-background-elevated-default)`); `box-shadow:0 5px 30px 0 rgba(0,0,0,.08); border-radius:6px; padding:12px 0` |
| `.AutoLabelSearchGroup-row` | `display:grid; grid-template-columns:55px auto; margin:0 12px 0 14px; align-items:center`; `+row` `margin-top:4px` |
| `.AutoLabelSeparatorButton` | 12px/16px 400 `rgba(0,0,0,.55)` |
| `.AutoLabelSearchGroup-separator` | `width:100%; display:flex; justify-content:center; margin:8px 0`; content 12px/16px `rgba(0,0,0,.55)` on `#fff` (origin background-base-default) |

### 3.9 Auto Archive (css 133232–134810)

| Selector | Value |
|---|---|
| `.AutoArchiveDailyDigest` | `display:flex; align-items:flex-start; justify-content:space-between; gap:4px; margin-top:24px`; `+ .AutoArchiveOverviewTab-groups` `margin-top:24px` |
| `.AutoArchiveDailyDigest-title` | 12px/16px **600** `rgba(0,0,0,.85)` (origin text-base-default); `-description` 12px (subdued) |
| `.AutoArchiveGroups` | `flex column; gap: var(--origin-space-3); margin-top:16px` |
| `.AutoArchiveGroup` CSS vars | legacy: `--auto-archive-surface:#fff; --auto-archive-header:#f6f6f6; --auto-archive-text:rgba(0,0,0,.85); --auto-archive-text-subdued:rgba(0,0,0,.55); --auto-archive-border:rgba(0,0,0,.1)`; carbon: surface `rgb(245,245,245)`, header `rgb(235,235,235)`; origin: surface `var(--origin-color-background-base-default)`, header `var(--origin-color-fill-base-accent)` (light: `var(--origin-color-background-base-subdued)`), text `text-base-default`, subdued `text-base-subdued`, border `border-base-subdued` |
| `.AutoArchiveGroup` | `position:relative; flex column; border-radius: var(--origin-radius-large); overflow:hidden; background: var(--auto-archive-surface)`; `::after` inset ring `box-shadow: inset 0 0 0 1px var(--auto-archive-border)` |
| `.AutoArchiveGroup-header` | `display:flex; align-items:center; justify-content:space-between; gap: var(--origin-space-4); height:40px; padding:12px var(--origin-space-4); background: var(--auto-archive-header)` |
| `.AutoArchiveGroup-headerMain` | `flex:1 1 auto; gap: var(--origin-space-2); border:none; background:none; text-align:left; cursor:pointer` |
| `.AutoArchiveGroup-title` | 12px/16px **600** `var(--auto-archive-text)` |
| `.AutoArchiveGroup-count` | 12px/16px **600** nowrap `var(--auto-archive-text-subdued)` |
| `.AutoArchiveGroup-footer` | `display:flex; justify-content:flex-end; padding:8px var(--origin-space-4); box-shadow: inset 0 1px 0 0 var(--auto-archive-border)` |
| `.AutoArchiveGroup-reset` | 12px/16px inline-flex gap 4px, no border/bg, subdued; `:disabled` `opacity:.4; cursor:default` |
| `.AutoArchiveGroup-disabledBody` | `padding:12px var(--origin-space-4); box-shadow: inset 0 1px 0 0 var(--auto-archive-border)`; helper 12px/20px subdued |
| `.AutoArchiveSubcategory` | `display:flex; align-items:center; gap: var(--origin-space-2); min-height:44px; padding:0 var(--origin-space-4); box-shadow: inset 0 1px 0 0 var(--auto-archive-border)`; `.-archived` emoji `opacity:.55`, label subdued |
| `.AutoArchiveSubcategory-emoji` | `width:16px; font-size:12px; line-height:1; text-align:center` |
| `.AutoArchiveSubcategory-label` | 12px/16px 400 `var(--auto-archive-text)`; `flex:0 1 auto; min-width:0` |
| `.AutoArchiveSubcategory-segmented .origin-segmented-control-track` | `border-width:0` |
| `.AutoArchiveSubcategory-info` | `inline-flex; margin-left:auto`; `-infoButton` `opacity:0; transition: color .12s ease, opacity .12s ease`; row hover / focus-visible → 1; hover color `var(--auto-archive-text)` |
| `.AutoArchiveExamples` | `width:280px` (224px with description); `.Tooltip-inner` `padding:12px`; title 12px/16px 600; row `display:flex; gap:12px; padding:8px 0`; avatar colors cycle `["#ff565e","#4198d2","#3ac7a1","#9e7be0","#f18333","#da7cb4"]` (shuffled once) |

### 3.10 Auto Responses (css 111288–111420) & Out of Office (css 38965–39900)

| Selector | Value |
|---|---|
| `.AutoResponses` | `position:relative; margin-top:8px; padding:11px 0 8px; border-top:1px solid #ededed` (carbon `#5f6165`; origin `var(--origin-color-border-base-default)`; marketing message in dark: `#ededed` / `var(--origin-color-border-dark-default)`); 14px/16px |
| `.AutoResponses-loading` | 12px/16px; `position:absolute; right:0; top:15px; color:rgba(0,0,0,.5)` (dark `hsla(0,0%,100%,.5)`) |
| `.AutoResponses-options` | `display:flex; flex-wrap:wrap; gap:8px; margin-left:-8px; align-items:center` |
| `.AutoResponses-chips` | `display:flex; flex:1 1 auto; gap:8px; align-items:center; min-width:0` |
| `.AutoResponses-short-wrapper` | `flex:0 1 auto; min-width:0` |
| `.AutoResponses-short` | `display:block; border-radius:2px; text-overflow:ellipsis; overflow:hidden; max-width:-webkit-fill-available; position:relative; color: var(--origin-color-text-base-subdued)`; legacy snow `rgba(0,0,0,.55)`, carbon `hsla(0,0%,100%,.55)`; inside `.MessagePane-expanded.isMarketing` (always-light marketing message) carbon → `rgba(0,0,0,.55)`, dark → `var(--origin-color-text-dark-default)` |
| `.AutoResponses-short-text` | 12px/16px **600**, `text-wrap:nowrap; padding:5px 8px 3px; display:block; text-overflow:ellipsis; overflow:hidden`; inline svg `vertical-align:text-top`, `[fill*=red]` → `currentcolor` |
| `.AutoResponses-short:hover:not(.AutoResponses-short-active, :focus-visible)` | snow `background:#f2f4fa; color:rgba(0,0,0,.9)`; carbon `background:#464b53; color:hsla(0,0%,100%,.9)`; origin light `color: var(--origin-color-text-base-default); background: var(--origin-color-background-elevated-default)`; dark+marketing `color: text-dark-default; background: background-light-subdued` |
| `.AutoResponses-short:focus-visible` | `outline:1px solid #aeb1dd; border-radius:2px; box-shadow: 0 0 6px 0 #aeb1dd, 0 2px 12px 0 hsla(0,0%,100%,.5)`; carbon/dark (non-marketing) `outline:1px solid #a0a4d9; box-shadow: .5px .5px 0 0 hsla(0,0%,100%,.1) inset, 0 0 .15px 0 rgba(20,21,23,.12), 0 2px 12px 0 rgba(20,21,23,.5), 0 0 6px 0 #2c1c43` |
| `.AutoResponses-short.AutoResponses-short-active` | `background:#fff; color:rgba(0,0,0,.9)` (carbon `#363a40` / `hsla(0,0%,100%,.9)`; origin `background-elevated-default` / `text-base-default`); `border:1px solid var(--origin-color-border-focus-default); margin:-1px`; marketing → `border-color: var(--origin-neutral-30)`; legacy carbon also gets the dark focus box-shadow, `border:none; margin:0`; `:hover` keeps `#fff` / `#363a40` / elevated-default |
| `.AutoResponses-persistentChevron .AutoResponses-short` | `display:flex; align-items:center`; `-short-text` `flex:0 1 auto; min-width:0` |
| `.AutoResponses-short-caret` (persistentChevron) | `flex:0 0 auto; width:0; height:24px; opacity:0; visibility:hidden; overflow:hidden; display:flex; align-items:center; transition: width 150ms ease, opacity 150ms ease, visibility 150ms ease`; `.AutoResponses-short-caret-visible` → `width:20px; opacity:1; visibility:visible`; svg `[fill*=red]` `rgba(0,0,0,.3)` (dark `hsla(0,0%,100%,.3)`), legacy svg width 10px; hover / `-open` / chip hover → `--origin-color-icon-base-default: var(--origin-color-icon-base-hover)` and fill `.5` |
| `.AutoResponses-long` | `margin-top:11px; color:rgba(0,0,0,.5)` (dark `hsla(0,0%,100%,.5)`); `span:not(.sh-placeholder)` 14px/24px normal `top:1px`; `a` `#54acdc` / `var(--origin-color-link-text-primary)`; `ul, ol` `padding/margin: revert` |
| `.AutoResponses-short-hover-dropdown-menu` | `border-radius:4px; background:#fff (carbon #27292d; origin background-base-default); color:rgba(0,0,0,.9) (carbon hsla(0,0%,100%,.9); origin text-base-default); box-shadow: 0 0 10px 0 rgba(0,0,0,.1), 0 15px 20px 0 rgba(0,0,0,.04), 0 8px 20px 0 rgba(0,0,0,.1)`; inner `.AutoResponses-short-hover-dropdown` `min-width:136px; padding:4px 0` |
| `.AutoResponses-short-hover-dropdown-item` | 12px/16px normal `top:1px; padding:8px 12px; cursor:pointer`; `.highlighted` bg `#f2f4fa` (carbon `#464b53`; origin `fill-active-default`); svg path fill `rgba(0,0,0,.3)` → highlighted `.5` (origin `button-tertiary-content-hover`) |
| `.OutOfOfficeReplyDialog hr` | `border-bottom:1px solid rgba(0,0,0,.1); margin-bottom:3px` (`.isLoading` 23px) |
| `.OutOfOfficeReplyDialog .Dialog-action.isSecondary:focus` | `background: var(--origin-color-button-primary-fill-default); box-shadow:0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)`; hover `button-primary-fill-hover` |
| `.OutOfOfficeReplyDialog .CalendarDatePicker` | `inline-block; top:-1px; padding:0 4px`; input 12px/16px **600** `rgba(0,0,0,.9)`; placeholder `rgba(0,0,0,.55)` |
| `.OutOfOfficeReply-dates-container` | `padding-top:16px; display:flex; gap:16px; height:36px`; `.outlook` `padding-top:0; height:20px` |
| `.OutOfOfficeReply-date-time-container` | `display:flex; align-items:center; gap:6px; white-space:nowrap`; `.inactive` input `rgba(0,0,0,.55)`; `.isDisabled` input `rgba(0,0,0,.2)` (origin accent) |


### 3.11 Components and classes missed in the first pass (review additions)

Every class below appears in `index/css_classes.txt` under a prefix owned by this subsystem but was absent from §§2–3. Source lines: css = `pretty/web_style.page.css`, js = `pretty/web_38dcdc18d91b0a52a609.page.js`.

**Auto Archive dialog extras (css 133773–134182)**

| Selector | Role / value |
|---|---|
| `.AutoArchiveSettingsDialog-loading` | see §4.10 — `display:flex; flex:1; align-items:center; justify-content:center; min-height:160px` (js 336405) |
| `.AutoArchiveSettingsDialog-info-icon` | **dead CSS** (no render site in page.js): legacy info icon inside `.ArchiveRulesTab .Dialog-field-label` — `margin-left:auto; display:inline-flex`; svg `top:-2px; cursor:pointer`, `[stroke*=red]` `rgba(0,0,0,.3)` → hover `.5` |
| `.AutoArchiveSettingsDialog-info-tooltip` | **dead CSS**: `width:220px` tooltip body for the icon above |
| `.AutoArchiveSettingsDialog .AutoLabelsSettingsRow-delete` | **dead CSS**: `margin-bottom:12px` (old per-row delete control; no JS usage) |
| `.AutoArchiveDailyDigest-description` | explicit name of the `p.-description` in §2.9; 12px, subdued |
| `.AutoArchiveExamples-name`, `.AutoArchiveExamples-snippet` | explicit names of the `-name`/`-snippet` spans in §2.9 (css 134674 / 134702) |

**Auto Label template library & detail (css 118434, 167846–168660, 171498; js 371946–372640)**

| Selector | Role / value |
|---|---|
| `.Dialog.AutoLabelTemplateLibraryDialog[.has-workflow-library]` | the Auto Label library dialog (`closeGoesBack`; close → `AUTO_LABELS_SETTINGS`). `TemplateLibrary` title "Auto Label Library", `libraryType:"auto_label"`, subheader "Write your own custom AI prompt to automatically label your emails." (Business plan) or "Automatically label your emails based on senders, recipients, or subject lines."; "build your own" → `CREATE_UPDATE_AUTO_LABEL` dialog (`from: auto_label_library_new`), disabled reason from `getDisabledNewAutoLabelsReason` (offline: title "You're offline", "Build Your Own is not available while offline."). Styles: `max-width:1080px; min-width:510px; width:100%; height:100%; margin:36px 48px; padding:0; overflow:hidden; flex column`; `.Dialog-close` `margin:36px 44px 0 0` (`.Close-clickable` `padding:8px`); `.TemplateLibrary-main-content` `container-type:inline-size`; `.TemplateLibrary-content-items` `grid-template-columns:repeat(2,1fr); column-gap:8px; row-gap:0` → 1 column ≤979px; `.has-workflow-library` collapses section margins/padding |
| `.AutoLabelTemplate-icon::before` | tinted square behind the icon: `background-color: color-mix(var(--label-background-color), transparent 85%); border-radius: calc(var(--origin-radius-small) - 1px)` (legacy `calc(4px - 1px)`); icon box has `border-color: var(--origin-color-border-base-default)` |
| `.AutoLabelTemplate-iconSvg` | `TemplateIcon` wrapper (js 371946): `width/height:24px; display:flex; center; position:relative; z-index:1; color: var(--label-background-icon-color)`; svg `flex-shrink:0`, `[fill*=red]`/`[stroke*=red]` → `var(--label-background-icon-color)`. `TemplateIcon({templateId, useWave4Icons, useSingularNames})` switches on `autoLabelTemplate_*` ids (e.g. `autoLabelTemplate_calendar` → calendar icon, size large, aria "Calendar") |
| `.AutoLabelTemplateDetail-moveToOtherTooltip` | `width:292px`; used by two bottom-placed tooltips in the detail dialog: (a) on the disabled "Always move … to Other" label: "Important • Other is off. Turn it on in the Split Inbox Settings to split conversations from marketing, social networks, and automatic updates."; (b) on `.AutoLabelTemplateDetail-moveToOtherInfoTooltipIcon[aria-label=info]` (warningCircle small): "When turned off, {name} conversations may still show up in Other. This can happen if the conversations appear to be automated." |
| `.AutoLabelTemplateDetail-moveToOtherLabelText`, `.AutoLabelTemplateDetail-templateHeaderDescription`, `.AutoLabelTemplateDetail-templatePreview` | explicit names of the shorthand nodes in §2.8 (`p.AutoLabelTemplateDetail-templateHeaderDescription` = template description; `.AutoLabelTemplateDetail-templatePreview` wraps the `.AutoLabelTemplate-icon`) |
| detail footer | enabled → `button.Dialog-action.Dialog-action-shiftLeft[.isPrimary]` "Turn off Auto Label" / "Turning off…" → confirm **"Turn off Auto Label"**: "Looks like '{name}' is being used in:" `• Split Inbox: {SplitSettingsLink}` … "Turning off this Auto Label may affect places where this Auto Label is being used. Would you like to turn off this Auto Label anyway?" ("Turn Off Anyway"/"Cancel") → `DeleteAIAutoLabelAction`; disabled → `button.Dialog-action.isPrimary` "Turn on Auto Label" / "Turning on…". Checkbox change → `UpdateAutoLabelIsMoveToOtherAction(id, checked)` |

**Create/Update Auto Label pickers (css 169996–170030, 171498; js 374023–374405)**

| Selector | Role / value |
|---|---|
| `.AutoLabelLabelPicker-dropdown` | `GenericDropdown` (`q0`) for the **Label** row of a search group (rendered when item type is `label`, js 374405): `placeholder "Select a label"`, items = provider labels, selected shows `LabelItem` chip; css `border-color:transparent; padding:0; box-shadow:none`, `:focus` `margin-bottom:0; border-bottom:0; padding-bottom:0` |
| `.AutoLabelLabelPicker-scrollbar` | dropdown list scroller `max-height:216px; width:300px` |
| `.AutoLabelLabelPicker-label-item` | `display:flex; gap:4px; align-items:center; align-self:center`; `.ThreadLabel-clickable:hover .ThreadLabel` no shadow; legacy chip text `#fff` |
| `.AutoLabelContactPicker-list-container` | `listContainerClassName` passed to the `ContactPicker` used for **From/To** rows (`includeDomains`, `showAvatars:false`, tethered `targetOffset "4 -8"`, `data-1p-ignore`); selecting a contact/domain writes `email || domain` into the form field. CSS widens `.ContactSelectorItem-name` (`width:auto; max-width:none; min-width:auto`) and `.ContactSelectorItem-email` (`max-width:none`) |
| `textarea.AIPromptInput-textarea` | AI-prompt row (`rows:1`, auto-grow), placeholder "Enter a prompt for this Auto Label" (js 374137) |
| `.AutoLabelsSettingsDialog-training-opt-out-meta` | see §2.8; 12px subdued suffix " Internal only. " + `a.actionText` "Learn more" |
| `.AutoLabelsSettingsDialog-spinner` | **unused in JS**: `12×12; animation: rotate-clockwise 1000ms infinite linear; vertical-align:text-top; margin-left:8px`; `[stroke*=red]` `rgba(0,0,0,.3)` |
| `.AutoLabelsSettingsDialog-hide-superhuman-auto-labels` | **dead CSS** (older "hide built-in labels" checkbox row): `grid-column:1/-1`; 12px/20px 400 `top:3px` `rgba(0,0,0,.9)` (origin `text-base-default`); nested `.SolidCheckbox` rules |
| `.LabelSwitcher.AutoLabelsEnabled` | not part of this subsystem — a modifier the label switcher adds when `account.canUseAutoLabels()` (js 387925; css 185967) to restyle `.LabelSwitcher-item/-header/-folder`. Listed here only because of the `AutoLabel*` prefix |

**Auto Responses sources popover (css 110842–111286; js 320760–320990)** — tree in §2.10.

| Selector | Value |
|---|---|
| `.AutoResponses-sources-popover` | `width:346px; border-radius:8px; border:1px solid var(--origin-color-border-base-default); background: var(--origin-color-background-elevated-subdued); box-shadow: 0 0 10px 0 rgba(0,0,0,.1), 0 15px 20px 0 rgba(0,0,0,.04), 0 8px 20px 0 rgba(0,0,0,.1); overflow:hidden`; legacy: no border, carbon bg `#18191a` |
| `-items` | `max-height:428px` (SimpleBar) |
| `-item-container:not(:last-child)` | `border-bottom:1px solid var(--origin-color-border-base-subdued); margin-bottom:-1px` (snow `#ededed`, carbon `#5f6165`) |
| `-item` | `padding:16px 16px 12px; cursor:pointer`; container `.highlighted` → bg `background-elevated-accent` (dark: `elevated-default`; snow `#f2f4fa`; carbon `#464b53`) |
| `-item-header-container` / `-item-header` | `display:flex; justify-content:space-between; align-items:center; margin-bottom:8px` / `display:flex; align-items:center` |
| `-item-icon[.hasBackground]` | `16×16; border-radius:4px; display:flex; center; margin-right:8px`; `.hasBackground` → `background: var(--origin-neutral-15)`, svg fill `var(--origin-mail-color-magenta-100)`; default svg fill `text-base-subdued`; `-item-icon-image` `16×16; border-radius:4px; object-fit:contain; background-size:contain` |
| `-item-type` | 12px/16px normal `top:1px`; subdued; `text-transform:capitalize` |
| `-item-date` | 12px/16px normal `top:1px`; subdued; `text-transform:uppercase; text-align:right` |
| `-item-title` | 12px/20px **600** `top:3px`; `text-base-default`; `margin-bottom:8px` |
| `-item-snippet` | 12px/20px normal `top:3px`; `text-base-default`; `-webkit-line-clamp:2` |
| `-go-connectors-cta[.showScrollShadow][.isFocused]` | `display:flex; align-items:flex-start; position:relative; cursor:pointer; padding:15px 16px 11px; border-top:1px solid border-base-subdued; background: background-elevated-subdued` (carbon `#18191a`); `::before` 50px upward scroll shadow `linear-gradient(180deg, transparent 51.43%, rgba(0,0,0,.05) 100%)` fading in via `.showScrollShadow` (`transition: opacity 150ms ease`) |
| `-go-connectors-cta-text` | 12px/16px 400 `top:1px`; subdued |
| `-go-connectors-cta-icons` / `-cta-icon` | `display:flex; margin-left:auto` / `18×18; border-radius:50%; overflow:hidden; background-color: background-elevated-subdued (dark: elevated-default); box-shadow: 0 1px 4px 0 rgba(0,0,0,.16), 0 1px 1px 0 rgba(141,138,134,.2); transition: margin-right 100ms ease`; stacked `margin-right:-3px` (z-index 3/2/1), hover/`.isFocused` → `margin-right:2px`; `--fills-badge img` `object-fit:cover` |
| `-go-connectors-external-icon` | `position:relative; top:-3px; margin-right:8px`; path fill `button-tertiary-content-default` |

**`AutoDraftSourcesReport` (debug alert, css 145784–145900; js 344479–344640)** — shown via `showAlert` by a developer command to inspect which retrievals an auto draft cited. `.AutoDraftSourcesReport` (`text-align:left`) → `dl.AutoDraftSourcesReport-meta` (grid `max-content 1fr; column-gap:12px; row-gap:4px; margin:0 0 16px`) of `MetaRow`s (`dt.AutoDraftSourcesReport-meta-label` 12px/16px subdued; `dd.AutoDraftSourcesReport-meta-value` `font:12px/16px monospace; overflow-wrap:anywhere`) for "Thread ID", "Draft ID", "Draft labels", "Auto draft kind", "Agent session ID", "Active chip"; then per chip `.AutoDraftSourcesReport-chip` (`margin-top:16px; padding-top:11px; border-top:1px solid` subdued) with `h3.AutoDraftSourcesReport-chip-title` (14px/20px bold), `.AutoDraftSourcesReport-chip-attrs` (`font:11px/16px monospace`, subdued), `.AutoDraftSourcesReport-sources > .AutoDraftSourcesReport-source > .AutoDraftSourcesReport-source-title` / `.AutoDraftSourcesReport-source-type` / `.AutoDraftSourcesReport-source-date` / `.AutoDraftSourcesReport-source-locator` / `.AutoDraftSourcesReport-source-snippet`, or `p.AutoDraftSourcesReport-empty` "No auto responses are synced for this thread." / "No draftSources synced for this chip; use the agent session debugger for the full retrieval list." / "This chip did not cite any retrievals.".

**`BulkActionsDialog` (relabels UI, css 169639–169800; js 373590–373700)** — the user-facing surface for §4.14 bulk relabels (`GET_ME_TO_ZERO` type only).

```
.Dialog header "Bulk Actions"
  .Dialog-subheader  "Here are your bulk actions from the last 7 days." | "There are no recent bulk actions."
  .Dialog-table.BulkActionsDialog-table > .simplebar.BulkActionsDialog-tableBody (min-height 120px; max-height 210px; margin 0 -32px)
    BlockSettingsHighlight (moving highlight)
    button.Dialog-tableRow[.disabled]#bulkAction{i} ×N   (12px/20px 600; display:flex; padding:8px 32px 4px)
      span.BulkActionsDialog-actionName  getDisplayText()         (flex 0 0 20%; left)
      span.BulkActionsDialog-query[title] getDisplayQuery()        (flex 1 1 auto; ellipsis; rgba(0,0,0,.7))
      span.BulkActionsDialog-count > ThreadCount                   (flex 0 0 10%; right; nowrap; .BulkActionsDialog-spinner.inline + count while running/undoing)
      span.BulkActionsDialog-action[.actionable]  getActionName() | "Undoing" | ""   (flex 0 0 17%; right; rgba(0,0,0,.5); row:focus .actionable → .7; not actionable .3)
  .BulkActionsDialog-footer.Dialog-footer  "Would you like to clean up your inbox? Hit ⌘ K → Get Me To Zero."
```

Shortcuts inside: `mod+u` swallowed; `up/k/shift+tab/ctralt+k/ctralt+p` ↑, `down/j/tab/ctralt+j/ctralt+n` ↓. Clicking an editable row: pending → confirm "Cancel action" / "Would you like to cancel this {name} action?" ("Cancel"/"Keep"); running or done → "Undo action" / "Would you like to undo this {name} action?" ("Undo"/"Cancel") → `portal.invoke("bulkActions","undoBulkAction",[id])`, measure `ui.bulk_actions_undo`. Table text colour `rgba(0,0,0,.85)` / `text-base-default`.

**`EmailPreviewWindow` (shared FTUE preview, css 137923–138234, 139422; js 338417–338470)** — the fake mail window used by `SplitOnboardingPreview` (threads list) and the workflow FTUE.

| Selector | Value |
|---|---|
| `@keyframes email-preview-row-enter` | `from { opacity:0; transform:translateY(-8px) } to { opacity:1; transform:none }` |
| `.EmailPreviewWindow` | `position:relative; flex column; max-width:570px; width:calc(100% - 48px); height:533px; border-radius:16px; box-shadow: 0 0 2px rgba(20,20,19,.12), 0 6px 24px rgba(20,20,19,.12); overflow:hidden; background:#fff; padding:40px 24px 0` |
| `.EmailPreviewWindow-chrome` | fake title bar: `position:absolute; top/left/right:0; height:32px; display:flex; align-items:center; border-top radii 6px; box-shadow: 0 .5px .5px rgba(0,0,0,.05)`; `::before` `background:rgba(245,245,245,.8); backdrop-filter:blur(21.39px); mix-blend-mode:hard-light; box-shadow: inset 0 .5px 1.5px hsla(0,0%,100%,.5)` |
| `.EmailPreviewWindow-trafficLights` / `.EmailPreviewWindow-dot` | `display:flex; gap:6px; position:absolute; left:13px; top:12px` / each dot `8×8; border-radius:9999px; background:transparent; border:.5px solid #d7d2d2` |
| `.EmailPreviewWindow-addressBar` | `position:absolute; left:50%; translateX(-50%); top:6px; width:339px; height:19px; display:flex; center; font-size:8px; line-height:1; color:rgba(0,0,0,.4); border:.6px solid #edecec; border-radius:2px` |
| `.EmailPreviewWindow-threads[role=tabpanel]` | `flex:1 1 0; min-height:0; margin-top:12px; overflow:hidden` (`PreviewThreadList`) |
| `.EmailPreviewWindow-thread[.is-hidden][.is-highlighted]` | `PreviewThreadRow`: `display:flex; align-items:baseline; padding:12px 0; max-height:48px; overflow:hidden; animation: email-preview-row-enter .35s ease backwards; animation-delay: var(--epw-row-delay, 0ms); transition: max-height .3s ease, opacity .2s ease, padding .3s ease`; `.is-hidden` → `max-height:0; padding:0; opacity:0; pointer-events:none`; also sets `--epw-row-exit-delay`; reduced-motion → none |
| `.EmailPreviewWindow-from` | 12px/16px **600** `top:1px; flex:0 0 35%; color:rgba(0,0,0,.85); ellipsis; padding-right:8px`; optional `span.EmailPreviewWindow-contactDot[style background-color]` (`position:absolute; left:0; 8×8; border-radius:50%; margin:auto 0`) |
| `.EmailPreviewWindow-subject` / `.EmailPreviewWindow-subjectText` | 12px/16px 400 `top:1px; flex:1 1 0; min-width:0; color:rgba(0,0,0,.5); ellipsis`; `labelSlot` chips render before `span.EmailPreviewWindow-subjectText` |
| `.EmailPreviewWindow-date` | 10px/12px normal `flex:0 0 auto; color:rgba(0,0,0,.4); text-align:right; nowrap; padding-left:8px` (sample data `"{1..30} MAR"`) |
| `p.EmailPreviewWindow-emptyState` | `PreviewEmptyState`: 12px/20px 400 `top:3px; color:rgba(0,0,0,.5); text-align:center; margin:0 auto; padding:32px 16px; max-width:360px` |

**`GradientLoadingScreen` (css 138228–138470; js 338660–338700)** — `GradientLoadingShell({children, className, footer})` used by `SplitOnboardingLoadingScreen` (§2.7).

| Selector | Value |
|---|---|
| `@keyframes gradient-loading-spin` | `to { transform: rotate(360deg) }` |
| `.GradientLoadingScreen` | `position:absolute; inset:0; z-index:3003; flex column; center; background:#fff` (origin `background-base-default`); `::before` full-size layer `z-index:-1; top:-30vh` (legacy `top:0`) with legacy `radial-gradient(ellipse 60% 55% at 8% 95%, rgba(252,200,215,.85), transparent 70%), radial-gradient(ellipse 55% 65% at 78% 18%, rgba(196,224,245,.75), transparent 70%), radial-gradient(ellipse 45% 55% at 100% 28%, rgba(220,200,245,.7), transparent 70%), #fff`; origin themes use `url(…/~backend/build/ftue-tonal-bg.4ffc281072ce8057a312.webp) 110% 110%/100% 110% no-repeat`; dark adds `filter: saturate(2) hue-rotate(-100deg); opacity:.25` |
| `.GradientLoadingScreen-content` | `flex column; align-items:center; gap:8px; text-align:center; max-width:640px; padding:0 20px` |
| `h1.GradientLoadingScreen-title` | 30px/40px **600** `margin:0`; `text-base-default`; legacy gradient text `background: -webkit-linear-gradient(left, #e39cb0, #abcef2, #b690f4); background-clip:text; -webkit-text-fill-color:transparent` |
| `p.GradientLoadingScreen-subtitle` | 16px/20px **500** `top:3px; margin:0`; `text-base-default` |
| `.GradientLoadingScreen-spinner[.is-flat]` | `88×88; border-radius:50%; background: conic-gradient(#abcef2 0deg, #b690f4 270deg, transparent 270deg); mask: radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 6px)); animation: gradient-loading-spin 1.2s linear infinite; margin:80px 0`; `.is-flat` → `conic-gradient(#b690f4 0deg 270deg, transparent 270deg)`; reduced-motion → none |
| `p.GradientLoadingScreen-footer` | 12px/16px 400 `color:#686868` (origin subdued); `position:absolute; bottom:24px` |

**Out of Office (Outlook time picker, css 39323–39400; js 380139/380191)**

| Selector | Value |
|---|---|
| `input.OutOfOfficeReply-date-time-input[.isDisabled][.isActive]` | 12px/20px **600** `top:4px; color:rgba(0,0,0,.55)` (origin subdued); `field-sizing:content; padding-bottom:1px; border-bottom:1px solid rgba(0,0,0,.1)` (origin `border-base-subdued`); `:focus` → `border-bottom:2px solid #aeb1dd` (origin `border-base-active`), `padding-bottom:0`. Preceded by `span.OutOfOfficeReply-text` "at"; dropdown list class `.OutOfOfficeReply-date-time-dropdown`; placeholder "9:00 AM" |

**Split Inbox leftovers**

| Selector | Role / value |
|---|---|
| `.SplitInboxCustomSettings-description` | **dead CSS** (no render site; only `-checkboxes-container`, `-error`, `-help` are used): `margin-top:16px`; `> span` 12px/20px normal `top:3px` `rgba(0,0,0,.4)` (origin subdued) |
| `.SplitInboxSettings-basic-row-action` | **dead CSS** (css 59, legacy V0 settings row using the old `.Checkbox` sprite): `:hover .Checkbox { opacity:1 }`; the `.Checkbox` it targets is a 15×15 base64-SVG checkbox with `padding:8px; margin:-5px -9px -8px 0; transition: opacity linear 64ms` |
| `.SplitOnboardingPreview-menu-bar` | CSS-only hamburger bars (`height:1.5px; border-radius:4px; background:rgba(0,0,0,.6)`); the shipped JS (339325) renders a `MigratedIcon` hamburger (size small) inside `span.SplitOnboardingPreview-menu[aria-hidden]` instead |
| `.Shared-split-tooltip` (js 354880) | `HoverTrigger` banner on the Shared split tab: `.body-container > p.title "Shared Split Inbox" + p "See all shared conversations in one place, and respond faster to @mentions. Customize in Split Inbox Settings."`, `.cta-container > a.learn-more-link "Learn More" (sharedConversationsHelpURL) + button.dismiss-button` (sets `hasDismissedSharedSplitBanner`). Shown by `shouldShowSharedSplitBanner()` (§8 Q8) |
| `CreateSplitInboxDialog` (js 373704; no CSS class in index) | legacy quick-create from the palette (`ToggleCreateSplitInboxDialogAction({query})` → dialog `CREATE_SPLIT_INBOX`, `viewState.tree.createSplitInboxDialog.query`): header "New Split: {query}", `.Dialog-subheader` "Split name:" + `input.Dialog-input`, second subheader + query input, `Enter` saves, actions Cancel (isSecondary) / Create |

---

## 4. Behavior & interactions

### 4.1 Split tabs in the inbox header

| Behavior | Detail |
|---|---|
| Visible folders | §2.1. A split is hidden when `hideSplitWhenEmpty && listCounts[id].total === 0 && !currentlyViewing`. Estimated counts (`isEstimate`) keep the last visibility to avoid flicker; a hide within 500 ms of showing logs `ui.split_flicker_detected`. Hidden folders render with `.Folder--hidden` (animated collapse) rather than unmounting. |
| Count | `count.total` (or `.unread` in unread mode). Hidden when ≥ `INBOX_COUNTS` = **1000** (page.js 127637). `+` suffix when `isComplete === false`. |
| Bullet | `•` after the first folder only when exactly two folders are visible and no AI Home folder. |
| Click | Important → `toggleImportant`; Other → `toggleOther`; Inbox → `showInbox`; split → `showThreadListForLabel(split.toMatcher(), {keepFilter:true})`. |
| **`tab`** / **`shift+tab`** | Regions THREAD_LIST_HEADER/THREAD_LIST/AI_HOMEPAGE: repeat-capable; cycles highlighted folder `(i ± 1 + n) % n` then renders `ShowThreadListView(folder, {exitSearch, keepFilter, source: TAB_SPLIT_SWITCH})`. While searching, `shift+tab` returns focus to the search bar. Command "Next Split Inbox" (alias "Switch Split Inbox", keyCode `tab`, shown only when >1 folder). Shortcut help lists "Next Split Inbox — tab", "Previous Split Inbox — shift tab". |
| **`g i`** / **`g o`** | Go to Important (home) / Other. Tooltips show "G then i" / "G then O". (`g l`, `g f` open the go-to command; `g s`, `g a`, `g t` etc. are label jumps.) |
| **`shift+i`** | Toggle "Important" filter in current list (Gmail only). |
| Tooltip | Important: "Direct, personal, and high priority messages." Other: "Split conversations from marketing, social networks, and automatic updates." Split: template description, else human-readable query (`from:…` lists; `autolabel:` expanded to names, `(query) AND/OR autolabel:x`). Errors: "There is an issue with this Split Inbox." / "The auto label(s) associated with this split has/have been deleted." Key hint "Next Split Inbox — tab". |
| "Add Split" button | Shown on main inbox for accounts < 7 days old that have never enabled a split (`splitsEngagement/firstSplitEnabledAt` unset) and not demo. Opens library (`source: NEW_USER_ADD_SPLIT_BUTTON`). |
| Header gear | `_renderSplitSettingsIcon` — tooltip "Split Inbox Settings"; opens settings modal. |

### 4.2 Split Inbox Settings modal state machine

`viewState.tree.showSplitInboxSettings` is a string route; `ShowSplitInboxSettingsModal({settingsType, source, currentTab})` sets it and opens dialog `SPLIT_INBOX_SETTINGS_CONTROLLER`.

| Route value | Renders |
|---|---|
| `basic` (default) | `enP` list dialog |
| `templateLibrary`, `templateLibraryFromSettings` | `SplitInboxTemplateLibrary` (falls back to custom editor if no library) |
| `template:<templateId>` | `SplitInboxTemplateSettings` (edit existing split of that template/type; `source: split_inbox_settings`) |
| `newFromTemplate:<templateId>` | `SplitInboxTemplateSettings` (create; `source: split_inbox_library`) |
| `newFromAutoLabel:<autoLabelId>` | if a single-auto-label template exists → template editor (`source: auto_label_template_detail_dialog`), else custom editor pre-filled from `splitInboxDraft` |
| `custom:<slug>` | `SplitInboxCustomSettings` isEditMode |
| `new`, `newFromCommand` | `SplitInboxCustomSettings` create |

Close/back (`onOverlayClose`): `basic`/`newFromCommand` → HideDialog; `newFromAutoLabel:x` → reopen Auto Label detail; `new`/`newFromTemplate:*` → `templateLibraryFromSettings`; anything else → `basic`.

`split.getSplitSettingsType(templates)` = `template:<id>` if a template matches by `type` or `templateId`, else `custom:<slug>`.

List dialog behaviors:
- Tabs "Active"/"Inactive" exist only with flag `ACTIVE_INACTIVE_SPLITS` (sets `dialogProps.currentTab`). Without it, V1 shows a checkbox per row (toggle) and the Important•Other header row.
- V2 (`account.canUseSplitInboxV2()`): the pseudo-splits `SH_INBOX`/`SH_IMPORTANT`/`SH_OTHER` appear as rows; disabled "Other" row shows name "Important • Other" and is listed in Inactive when `unifiedInbox` is true.
- Row click (selectable mode) → open that split's editor. Gear → same. Checkbox (V1) → `ToggleSplitInboxAction(id)`; for a default split that is disabled with empty query, also opens its editor.
- Drag reorder (handle only) → after 16 ms `ReorderSplitInbox(moved, pushed)`; measures `ui.split_inbox_reorder`.
- Without ACTIVE_INACTIVE flag, if no Calendar split exists → `CreateDefaultCalendarSplitAction` (creates disabled "Calendar" split).
- `enter` → "Add Split Inbox" (opens library; `showSplitInboxSettings = templateLibrary`).
- Empty notices: Active "When you add a Split, it will appear here." Inactive "When you turn off a Split, it will appear here."

### 4.3 Custom editor rules (`SplitInboxCustomSettings`)

| Rule | Detail |
|---|---|
| Name validation | `isValidSplitName(name, splits)` (page.js 243713) rejects: empty → "Please enter a name for this Split Inbox."; a slug in `getReservedSplitSlugs()` = `inbox, important, other, vip, team, news, docs, shared` (`isReservedDefaultSplit`); a slug in the separate `getUnreservedDefaultSplitSlugs()` = `calendar` (`isUnreservedDefaultSplit` — Calendar is a default split whose slug is deliberately *not* in the reserved list, but it is still rejected as a custom name); or a duplicate (`hasSameName` = slugified equality) → "A Split Inbox with this name already exists. Please choose a different name." Input gets `.error`. |
| Query validation | `SearchQuery.getSplitInvalidity()` → alert titled "Sorry!" with `{text}`; measures `ui.invalid_split_inbox_query_alert`. |
| Save disabled | name empty, or (query empty AND no auto labels). |
| `Enter` | save; `Esc` → close (with "Discard changes?" / "Your changes will not be saved." — actions "Discard", "Cancel" when dirty). Overlay click uses same handler. |
| Auto labels | Dropdown lists all auto labels (+ templates referenced by the split) + "Create a new Auto Label". Picking a user-type label without Business plan → saves draft, confirm "Upgrade to Business plan?" / "Custom Auto Labels are only available on the Business plan." ("Learn More"/"Cancel") → UPGRADE_TIER dialog. Picking an auto-archive label → confirm "Use Auto Label for Split Inbox?" (see §6) with "Use Anyway". First selected label auto-fills the name if name & query are empty. Query is composed via `addAutoLabelsToQuery(ids, joinType)` → `… AND|OR (autolabel:id OR autolabel:id)`. |
| Issue banner | `checkAutoLabelIssueCore` → errorType ∈ `NONE, DELETED_LABELS, AI_DISABLED, CUSTOM_LABEL_UNAVAILABLE, LABEL_IN_AUTO_ARCHIVE_SINGLE/MULTIPLE, AUTO_LABEL_ERROR_IDS, AUTO_LABEL_NAME_EXISTS`. Default message "There is no definition for this Split Inbox. Please add a definition to continue using it."; AI_DISABLED and CUSTOM_LABEL_UNAVAILABLE variants in §6. Auto-archive types show the grey notice instead. |
| Edit footer | flag on & enabled: "Turn Off Split Inbox"; otherwise "Delete Split Inbox" → confirm "Delete Split" ("Would you like to delete the split {name}?" / "Please note: you cannot undo this action." — "Delete"/"Cancel"). Disabled + flag: primary = "Turn On Split Inbox" (applies pending changes). |
| Create | `CreateSplitInboxAction({name, query, leaveThreadsInImportantOther, hideSplitWhenEmpty, source:"new_split_inbox_dialog"})` then HideDialog. |
| Hide-when-empty toggle | also records nudge `HIDE_EMPTY_SPLIT.lastCompletedAt = now` (suppresses the nudge forever). |
| Draft | `viewState.tree.splitInboxDraft = {id, slug, name, definition, leaveThreadsInImportantOther, joinType, autoLabelIds, hideSplitWhenEmpty}` survives a detour to upgrade/create-auto-label; consumed & cleared on mount (`newAutoLabel` appended with join `and`). |

### 4.4 Template editor rules (`SplitInboxTemplateSettings`)

Template shape (`userSettings.library.splits.templates[id]`):
```ts
{ id: "splitTemplate_*", name, description, type?: "team"|"vip"|"news"|"calendar"|"shared",
  preview: { color: "#rrggbbaa", threads?: [{from, subject, label?, labelColor?, isShared?, isEvent?, isStarred?}] },
  properties: {
    senders?: { value: string[], placeholder?: string, isEditable?: boolean, domainsOnly?: boolean },
    query?:   { value: string, description?: string },
    autoLabels?: { value: string[] },           // autoLabelTemplate_* ids or autoLabel ids
    showInImportantOther?: boolean } }
```
Library also has `categories`, `roles` (each `{id, name, templateIds[]}`), `categoryList`, `roleList`. Without Auto Labels the library hides templates whose `properties.autoLabels` is set (except type `news`).

Final query composition (`lV`, 362176): senders → `from:a OR from:b`; auto labels → `(autolabel:x OR autolabel:y)` (template ids mapped to real ids via `autoLabels.byTemplateId`); fixed query `Q`:
- `Q && S && A` → `(S Q) OR A`; `Q && S` → `S Q`; `Q && A` → `(Q) OR A`; `Q` → `Q`
- `!Q`: `S && A` → `(S) OR A`; `S` → `S`; `A` → `A`.

Footer button matrix:

| Template | Buttons |
|---|---|
| `splitTemplate_inbox` | tertiary "Enable Important • Other" (toggles I•O on, HideDialog) |
| `splitTemplate_importantOther` | single button: enabled → tertiary "Turn off Important • Other" (confirm "Almost there…": "Conversations from Important and Other will appear in Inbox instead." / "You can always turn Important and Other back on from the Split Inbox Library." — "Confirm"/"Cancel"); disabled → primary "Turn on Important • Other" |
| others | [enabled: tertiary "Turn off Split Inbox"] or [exists & flag: tertiary "Delete Split Inbox" → confirm "Delete Split" with "You can always turn this split back on from the Split Inbox Library."]; [Documents/Team & enabled: secondary "Reset" → restores template senders]; primary "Save" (enabled) | "Turn on Split Inbox" |

Primary disabled when: Documents with no senders and an error; News with no senders and (News auto label unchecked or hidden); non-editable template whose every auto label errored; VIP with no senders.

Sender input: `Enter` adds (`isValidEmail || isValidDomain`, or domain-only for `domainsOnly`), error "Please enter a valid email address or domain." / "Please enter a valid domain."; `Enter` on empty input with ≥1 sender → primary action. Sender rows: `Enter`/`Backspace`/`Delete` removes focused row. Duplicate name on create → alert "Almost there…": "A Split Inbox with this name already exists. To create this one, please rename or remove the existing Split Inbox."

Auto-label error copy (template): "An Auto Label with the name '{n}' already exists" / "Auto Labels with these names already exist" + ". Please rename or remove the existing one(s) and try again." (NAME_EXISTS) or + ". Please rename or remove the existing one, then [click here to retry creating this Auto Label/these Auto Labels.]" (ERROR_IDS); DELETED_LABELS: "The Auto Label '{n}' is currently turned off. Please turn it on to enable the Split Inbox definition." (suffix omitted for notifications/office365 templates) / "These Auto Labels are currently turned off.…". Tooltip on info icon: "To power this Split Inbox, we will use|turn on the Auto Label: {name}." / "This Auto Label will automatically apply to matching conversations."

"Hide Other when empty" writes `settings.splitInboxesV2/hideOtherWhenEmpty`; other splits write `hideSplitWhenEmpty` via `split.update`. News template: `enableNewsAutoLabel` adds/removes `autolabel:autoLabel_11TAXTN0000CRyXO9O` (the built-in News label id).

### 4.5 Split model & actions

```ts
// SplitInbox JSON (settings "splitInboxes"[] (V1) or "splitInboxesV2".splitInboxes[externalId] (V2))
{ id: "SH_SPLIT_INBOX_<Date.now()><counter>",     // regenerated whenever query/isDisabled/leaveThreadsInImportantOther changes
  externalId: string,                              // ULID-ish newRelatedID(f8i, userId); V2 order key
  templateId?: "splitTemplate_*", type?: "team"|"vip"|"news"|"calendar"|"shared",
  isDisabled: boolean, leaveThreadsInImportantOther: boolean, hideSplitWhenEmpty: boolean, notifyIOS: boolean,
  matcher: { name: string, query: string, gmailQuery: string },   // gmailQuery = toGmail() or toMicrosoft().query
  labels: [{id, name}] }                           // labels referenced by query (getLabelsUsed)
// V2 container
settings.splitInboxesV2 = { splitInboxes: {[externalId]: SplitInboxJSON}, splitInboxesOrder: string[] /* includes "SH_IMPORTANT","SH_OTHER","SH_INBOX" */,
                            hideOtherWhenEmpty?: boolean, newUnifiedInboxValue?: boolean, updatedAtHistoryId?: string }
settings.unifiedInbox: boolean   // true = Important•Other OFF
settings.splitsEngagement/firstSplitEnabledAt: ISO string
```

Constants: `SH_SPLIT_INBOX_` id prefix; built-in ids `SH_IMPORTANT`("Important", slug important), `SH_OTHER`("Other"), `SH_INBOX`("Inbox"); default types team/vip/news/calendar/shared; Calendar default query `from:{notifications@calendly.com, calendar-notification@google.com, calendar@superhuman.com} OR filename:ics`; Team query form `(from:a OR from:b) to:me`.

| Action | Effect |
|---|---|
| `CreateSplitInboxAction` | builds split (query from current search/label if omitted), checks name collision: same name different query → alert "Update existing Split Inbox?" `"{name}" is already a Split Inbox. Would you like to update it?` ("Yes" replaces, "No" reopens palette); same name & query & disabled → toggle on. Then `createSplit` (V2 inserts before disabled block / after I•O via `getInsertIndexForEnabledSplit`), sets `firstSplitEnabledAt`, resets listCounts, and if `hideSplitWhenEmpty` stores `newlyCreatedHideEmptySplitId`. |
| `ReplaceSplitInboxAction(old,new,source)` | `replaceSplit` (externalId must not change) + `reSortInbox`; toast "{Name} Split updated." (default types) / "Split '{name}' updated." / "Split Inbox turned on|off: {name}" with action "Split Inbox Settings". |
| `ToggleSplitInboxAction(id, source, pending)` | flips `isDisabled` (+pending changes); shows the split (`ShowThreadListView(matcher)`) or returns home if the disabled split was open; reorders when flags `ACTIVE_INACTIVE_SPLITS && REORDER_IO_SPLITS`; toast "Split Inbox turned on|off: {name}". |
| `DeleteSplitInboxAction(id)` | removes from settings; navigates home; toast "Split Inbox deleted: {name}" with "Split Inbox Settings" (reopens `newFromTemplate:<templateId>` if templated). |
| `ReorderSplitInbox(moved, pushed)` | splice in `splitInboxesOrder` (V2) or `splitInboxes` (V1). |
| `ToggleImportantOtherAction(source)` | flips `unifiedInbox`; V2 reorders I/O entries; navigates to Inbox or Important; toast "Split Inboxes turned on|off: Important • Other" (action "Split Inbox Settings" → `template:splitTemplate_importantOther`). |
| `CreateDefaultCalendarSplitAction` | disabled "Calendar" split with default query, `templateId splitTemplate_calendar`. |
| `EnableHideSplitWhenEmptyForAllAction` | sets `hideSplitWhenEmpty=true` on all enabled non-SH splits + `hideOtherWhenEmpty=true`; undoable. |
| Oversize guard | total gmailQuery length per inbox query > 7800 (Google) / 3000 (Microsoft) → alert "Sorry!" "This makes your Split Inbox queries too long.\n\n       Please remove some splits or reduce the number of contacts in each split." with "Open settings"/"Ok". |

Sync: `settings.set` goes through the settings modifier queue → `updateSplitInboxes` (V1: `POST /~backend/v3/splitInboxes.modify {splitInboxes:[…]}`) or `updateSplitInboxesV2` (`{splitInboxesV2:{splitInboxes, splitInboxesOrder, updatedAtHistoryId}}`; 409 detail `stale-split-inboxes-version` → `DoomedModifier(lg)` where `lg` = **"Your splits were updated elsewhere. Please try again."** (page.js 143016, thrown at 144349); 4xx after 5 attempts → "Invalid split modify request").

### 4.6 Important / Other classification

| Provider | Rule |
|---|---|
| Gmail | message is Important iff `labelIds` includes `CATEGORY_PERSONAL`, or (from-me-to-me OR Google Docs invitation) and not `CATEGORY_SOCIAL`. Server-side list query for `SH_IMPORTANT` = `label:INBOX (category:personal OR <me-aliases query> OR from:"<docs sender>") -(<enabled splits w/o leaveThreadsInImportantOther>)`; `SH_OTHER` = `label:INBOX -(…same…) -(splits)`. |
| Outlook | Focused inbox: `inferenceClassification === "focused"` ⇔ `CATEGORY_PERSONAL`. Moving adds `SH_IMPORTANT`/`SH_OTHER` → PATCH `inferenceClassification: focused|other`. |
| Splits | a thread matching an enabled split is removed from Important/Other/Inbox unless the split's `leaveThreadsInImportantOther` is true (`removeSplits`, background.js 38901). |

Move to Important/Other (palette `MoveToImportantOrOther`, shortcut none; commands "Move to Important" (alias "Mark as Important") / "Move to Other" (alias "Mark as not Important"), hidden when unifiedInbox or already in that list):
1. "Move conversation to Important|Other" → `MoveAction` to label `SH_IMPORTANT|SH_OTHER`; stores `labelsLastUsed/SH_*`.
2. "Move all conversations from {email} to Important|Other" (not for own address) and "… from {domain} …" (Gmail only, non-popular domains) → confirm "Move sender|domain to Important|Other" / "Move all messages, including any future messages, from {x}?" ("Move"/"Cancel") → `MoveToImportantOrOtherAction`: moves thread, enqueues `importanceOverride.create {sender, importance:"important"|"other"}`, and bulk relabel `in:inbox from:"{x}"` (Gmail: Important adds `CATEGORY_PERSONAL`, removes `CATEGORY_PROMOTIONS/UPDATES/SOCIAL/FORUMS`; Other adds `CATEGORY_SOCIAL`, removes `CATEGORY_PERSONAL`; Outlook: add/remove `SH_IMPORTANT`), `actionType MOVE_TO_IMPORTANT|MOVE_TO_OTHER`, excluding current thread. Toast "Moving to Important|Other: {x}." with Undo (`z`) → undo move + `relabels.revert` + `importanceOverride.delete`. If inside a split: hint tooltip "This conversation cannot move as it matches both this Split Inbox and Important|Other."
Legacy Gmail-filter variant (`markImportant`/`markNotImportant`, 144614): creates a Gmail filter `criteria.from = x`, `addLabelIds:["CATEGORY_PERSONAL"]` (or removes), deleting the opposite Superhuman filter first.

### 4.7 Hide-empty-split nudge

Shown (`hide_split_nudge`, 354939) when: not dismissed this session, `userSettings.nudges.hideEmptySplit.lastCompletedAt` unset, `atInboxZero`, current view is a split (not `SH_IMPORTANT`) whose `hideSplitWhenEmpty` is false. Mounts invisible, next frame adds `.is-visible` (250 ms slide-up). Close → `SetNudgeSettingAction(HIDE_EMPTY_SPLIT, lastCompletedAt)`. "Try it out" → dismiss + open Split Inbox Settings + alert "Hide empty Split Inboxes for all Splits?" / "This will hide empty Split Inboxes for all active splits except Inbox|Important.\n\nYou can update this anytime from the Split Inbox Settings." actions "Turn on for all splits" (runs `EnableHideSplitWhenEmptyForAllAction`; toast "Split Inboxes updated." with "Undo" (`z`) and "Settings" → HIDE_EMPTY_SPLITS_SETTINGS) / "Cancel". Dev command "Developer: Reset Hide Empty Split Nudge" → toast "Hide Empty Split nudge reset. Hit inbox zero on a split to trigger it."

Hide Empty Split Inboxes dialog: lists enabled splits except `SH_IMPORTANT`/`SH_INBOX`; `SH_OTHER` row writes `splitInboxesV2/hideOtherWhenEmpty`; others `updateSplitProperties`. "Select all"/"Unselect all" (all-checked state) flips every row. Any change marks the nudge completed. Entry points: settings footer link, command "Hide Empty Split Inboxes" (alias "Hide Empty Splits Settings"), Settings page button, toast "Settings".

### 4.8 Split onboarding (FTUE)

- Loading screen cycles messages every 2000 ms (fade out at 1850 ms): "Identifying important topics and contacts" → "Understanding how you stay organized" → "Identifying your busiest senders" → "Getting your new inbox ready"; completes 2 s after last when data ready. Title "Tailoring your inbox to how you work", subtitle "Checking your recent email activity to customize Superhuman Mail", footer "Analysis happens only on your device. Your data stays private."
- Setup list: fixed "Important" row (Default tag; description "Only high-priority emails that need your attention"), up to 3 suggested splits with `SplitToggle` (aria "Enable|Disable {name} split inbox"; `ToggleSplitInboxAction(id,"account_setup")`), fixed "Other" row (description "Everything that does not fit a split"; both fixed rows from `Gn`, page.js 338905). Account-setup step header "Your ideal Split Inbox setup" / subcopy "Splits automatically sort incoming messages, so you can stay organized and focus on what matters most." (339663). Rows stagger `--so-row-delay = (i+1)*150ms`. Footer copy §6.
- Preview window: tabs Important / top3 / Other with counts (`countsBySplit`, redistributed into Important/Other when a split is disabled), tab stagger `150ms*(i+1)`, disabled split tabs collapse (`.is-hidden`), re-enabled tabs pulse. Empty states: "No emails in your important Split Inbox. Direct, personal, and high priority messages will show up here." / "No emails in your Other Split Inbox. Messages from marketing, social networks, and automatic updates will show up here." Workflow variant: "No emails in this Split Inbox yet."

### 4.9 Auto Labels

- Model (`autoLabels.labels[id]`): `{id, name, type:"superhuman"|"user", templateId?, prompt?, summary?, isAutoArchive, isVisible, backfillStatus?, deterministicCriteriaGroups?}`; `nonDiscardedLabels`, `byTemplateId`, `byProviderId`. Max **10** user labels with AI prompts (`isMaxAutoLabelsReached`). Built-in label names: Pitch, Marketing, Social, News, Respond, Waiting, Signature, Calendar, FYI, Contract, Invoice, Login, Meeting, Purchase, Shipping, Tax, Travel, Notifications/Notification, Promotions/Promotion. Action labels (`Respond, Meeting, Waiting, FYI`) cannot be auto-archived. Provider label prefix `[Superhuman]/AI/` (Outlook category suffix `(Superhuman/AI)`); "Auto Archived" label.
- Create/Update dialog: form `{name, prompt?, groups:[{operator:"or"|"and"|"exclude", queryOperator:"or"|"and", items:[{type:"from"|"to"|"subject"|"label", value}]}]}`. Starting point list "Choose a starting point:" with From/To/Subject/Label + "AI Prompt" (description "Write a prompt to specify what appears in this Auto Label"; disabled tooltip "You can have 10 Auto Labels with AI prompts. To add a new one, delete an AI prompt in an existing label."). Removing the last condition from a group removes the group; with exclusions present, "Auto Labels must include at least one condition." (title "Auto Labels must have a definition"). Prompt help: "You can write prompts based on the sender, recipients, subject, and email contents." + "See examples »" alert "AI Prompt examples" (examples `"job application"`, `"request to review work"`, `"invitation to speak at an event or on a podcast"`; note "After saving, Superhuman Mail will classify new emails and emails from the last 14 days." or when editing "…apply this Auto Label to new matching emails going forward."). Delete: "Delete Auto Label" — "Would you like to delete the Auto Label: {name}?" or, if used by splits, "Looks like '{name}' is being used in:" `• Split Inbox: {name}` … "Deleting this Auto Label may affect places where this Auto Label is being used. Would you like to delete this Auto Label anyway?" ("Delete Anyway").
- `CreateSplitInboxFromAutoLabelAction` → sets `splitInboxDraft {name: label.name, autoLabelIds:[id], joinType:"or"}` and route `newFromAutoLabel:<id>`.
- Settings list rows open `AutoLabelDetailDialog` (built-in) or create/update dialog (user). "New Auto Label" → `AUTO_LABEL_TEMPLATE_LIBRARY` after `validateAutoLabelCreationPermissions`.

### 4.10 Auto Archive

- Tabs (`J5`, page.js 335981; list built at 336366–336376): `auto_labels` → label **"Overview"** when the account has the groups configuration (`sZ`), else **"Auto Labels"**; `custom_labels` (only when the account has user labels with provider labels, `lE`) → **"Custom Auto Labels"** if every such label is `type:"user"`, else **"Labels"**; `always_archive` → **"Always Archive"**; `never_archive` → **"Never Archive"**. Tab chrome: `.AutoArchiveTabs` `display:flex; gap:24px; margin-top:16px; padding-bottom:3px; border-bottom:1px solid rgba(0,0,0,.1)` (origin `border-base-default`); `.AutoArchiveTab` `position:relative; top:4px; border-bottom:3px solid transparent; padding-bottom:5px; cursor:pointer` (legacy snow/carbon: 1px border, `padding-bottom:7px`); `.focused` border `rgba(0,0,0,.8)` / `var(--origin-color-border-selected-active)`; `.AutoArchiveTab-label` 12px/16px normal `top:1px` `rgba(0,0,0,.4)` (origin subdued) → focused `rgba(0,0,0,.8)` / `text-base-default`. While rules/config load (`sK || sZ` before data): `.AutoArchiveSettingsDialog-loading` (`display:flex; flex:1; align-items:center; justify-content:center; min-height:160px`) wraps a small `MigratedSpinner` with accessibilityLabel "Loading Auto Archive settings".
- Groups UI (when configuration has `groups`): three groups with chips; each chip action `"inbox"|"archive"`; group `enabled` switch; count "{archived} of {total} set to Archive"; expand chevron; "Reset Defaults" enabled when dirty; disabled body "All {title} will stay in your inbox." Subcategory segmented control: Space/click on selected radio flips it. Ordering: archived chips first, each bucket alphabetised with catch-all (`everything_else`) last.
- Daily Digest: "An overview of what Auto Archive moved out of your inbox. Emailed every day at {h}:00 AM|PM." (default `triggerHour` 17 → "5:00 PM"); disabled copy "Turn on Auto Archive for at least one category to get a digest."
- Rules tabs: `{action:"always_archive"|"never_archive", type:"email_address"|"email_domain", target}`; collision warning "This is also part of your Never Archive list. Conversations from {x} will never archive. Please review your settings."
- Save → `SaveAutoArchiveConfigurationAction({groups, customGroups, digestEnabled})` with `expectedRevision`; conflict error "Auto Archive settings changed elsewhere".
- Group definitions (ids/labels/emoji):
  - **notifications** "Notifications" — "Automated updates from apps and services.": 🔐 security_signin "Security & sign-in", 🚨 fraud_account_alerts "Fraud & account alerts", 💳 payments_bills "Payments & bills", 🔁 renewals_expiries "Renewals & expiries", 📄 tax_legal_documents "Tax & legal documents", 🚚 out_for_delivery_problems "Out for delivery & problems", 📆 invites_schedule_changes "Invites & schedule changes", 🗓️ appointments_tripday "Appointments & trip-day alerts", 💬 reviews_mentions_assignments "Comments, mentions & assignments", 🔥 incidents_failures "Incidents & failures", ✍️ sign_complete_requests "Sign & complete requests", 🏥 health_care_messages "Health & care messages", 🏛️ civic_notices_deadlines "Civic notices & deadlines", ⚠️ recalls_safety "Recalls & safety", 📤 account_closures_data_export "Account closure & data export", ☎️ voicemail_fax "Voicemail & fax", 🧾 receipts_statements "Receipts, statements & transactions", 📦 order_tracking_updates "Order & tracking updates", ✈️ bookings_itineraries_rsvps "Bookings, itineraries & RSVPs", 📊 activity_shares_digests "Activity, shares & digests", ❤️ social_likes_vanity "Social: likes & follows", 👥 social_requests_dms "Social: requests & DMs", 🔧 service_maintenance_updates "Service, maintenance & product updates", ⚙️ account_profile_changes "Account & profile changes", 🧩 claims_benefits_records "Claims & benefits records", 📝 surveys_feedback "Surveys & feedback", 🎟️ ticket_status_autoreplies "Ticket status & auto-replies", ⋯ everything_else "Other Notifications".
  - **news** "News" — "Newsletters and periodic content from publishers.": 💵 subscriptions_paid "Subscriptions you pay for" (default inbox), 📰 newsletters_you_open "Newsletters you open", 📈 breaking_market_alerts "Breaking & market alerts", 🗞️ digests_feeds "Digests & feeds", ⋯ everything_else "Other News".
  - **promotions** "Promotions" — "Marketing emails and sales outreach." (page.js 334556–334599): ⏳ expiring_wishlist_offers "Expiring & wishlist offers" (inbox), 🎯 recruiter_outreach "Recruiter outreach" (inbox), 📣 sales_marketing "Sales & marketing", 📨 cold_sales_sdr "Cold sales & SDR", 🤝 partnership_pr_outreach "Partnership & PR outreach", 🗳️ fundraising_political "Fundraising & political", ⋯ everything_else "Other Promotions" (all archive).
  - Singular titles when "AutoArchive3" is on: notifications→"Notification", promotions→"Promotion".

### 4.11 Auto Responses

Chips show `short` text; hover → `.AutoResponses-long` preview; click → inserts draft (sets `activeChipIndex`, chip `.AutoResponses-short-active` while the draft is an untouched `AUTO_DRAFT`). Caret appears when a dropdown is available (sources and/or feedback); dropdown items "Sources", "Good response", "Bad response". "Refreshing…" while loading. Exposed feedback row "How is this draft?" (flag). Focus region `AUTO_RESPONSES`; selectors `.AutoResponses-short, .AutoResponses-short-hover-dropdown-menu, .AutoResponses-sources-popover, .AutoResponses-exposedFeedback` are treated as inside-clicks.

### 4.12 Out of Office Reply

Settings loaded from provider (Gmail `users/me/settings/vacation`; Graph `me/mailboxSettings.automaticRepliesSetting`). Save → `POST /~backend/v3/outOfOfficeResponder.updateForProvider` with provider payload (Gmail: `enableAutoReply, startTime, endTime, responseSubject, responseBodyHtml, restrictToContacts, restrictToDomain`; Outlook: `status: disabled|alwaysEnabled|scheduled, externalAudience: none|contactsOnly|all, internalReplyMessage, externalReplyMessage, scheduledStartDateTime, scheduledEndDateTime`) and mirrored to `settings.outOfOfficeResponder`. Toast "Out of Office Reply settings updated." (action "Out of Office Reply Settings"). Errors: "We were unable to sync your Out of Office Reply settings with your email provider. Please check your connection and try again." (title "Sorry!"); "Sorry! We were unable to sync… Please try again later." (title "Changes not saved"); discard "Your settings will not be saved." ("Discard changes?"). Pasting an image: Outlook → "Outlook doesn't support adding images to automatic replies."; Gmail → "To add an image, go to Gmail settings and update your Vacation Responder." Date formats `E, MMM d` (current year) / `E, MMM d, yyyy`. Command "Out of Office Reply Settings" (aliases "OOO Settings", "Out of Office Settings", "Vacation Mode"). While on: green status bar (§2.11).

### 4.13 Unsubscribe

| Step | Detail |
|---|---|
| Detection | `MessageBody._getLinkUnsubscribeRank` ranks body links 1–4 (1: link text/url matches unsubscribe regex or `mynews.apple.com/subscriptions`; 2: context mentions "unsubscribe|no longer…receive…emails"; 3: text like "email settings/preferences", "manage subscription", "opt out"; 4: context "opt out", "stop receiving…"). Ignores forwarded/quoted, `mail.superhuman.com`, invalid `mailto:`. Header parsing (background.js 45849–45852): `list-id` → `rawJson.listId`; `list-unsubscribe` → `rawJson.listUnsubscribe`; `list-unsubscribe-post` → `rawJson.listUnsubscribePost = (value === "List-Unsubscribe=One-Click")`. `Message.getUnsubscribe()` (background.js 37755–37775): returns nothing for drafts/backfilled messages, when `listUnsubscribe` is absent, or when the `List-Id` host (`<…>` part) ends with one of the user's alias domains (own mailing lists). Otherwise `parseLinks(listUnsubscribe)`, drop invalid `mailto:` URLs, prefer the first `mailto:`; if none and `listUnsubscribePost` prefer the first `https:`; else the first link. Metadata: if the message's mailing-list address `d` is also a recipient → `listName = sender = d`, `bulkActionQuery = to:"d"`; else `listName = from.name || from.email`, `sender = from.email`, `bulkActionQuery = from:"from.email"`. Plus `listId`, `addressee = getDeliveredToAlias()`, `listUnsubscribePost: boolean`. Result shape: `{url, listName, listId, sender, addressee, listUnsubscribePost, bulkActionQuery}`. |
| Entry | `⌘U` (thread list & thread pane), ThreadPane header status button "Unsubscribe" (tooltip ⌘ U), command "Unsubscribe" (keyCode ⌘ U), shortcut help "Unsubscribe — ⌘ U". `LaunchUnsubscribe`: no usable link → falls back to `BlockAction` ("Block sender"/"Block domain"); valid sender → palette `Unsubscribe` with options: "Unsubscribe", "Unsubscribe, and Mark Done all from {sender}", "Unsubscribe, and Trash all from {sender}", and "Block Domain: {domain}" (non-popular domains). |
| Confirm | "Unsubscribe" — "Would you like to unsubscribe from {sender}?" ("Confirm"/"Cancel"); bulk variants "Unsubscribe & Mark Done" — "Would you like to unsubscribe and Mark Done all existing messages from {x}?"; "Unsubscribe & Trash" — "…and Trash all existing messages from {x}?" |
| Execute | `mailto:` → silently sends an email (subject "Unsubscribe", body "This is an unsubscribe request sent from Superhuman Mail on behalf of {email}", `skipSignature`); `listUnsubscribePost` → modifier `POST /~backend/v3/unsubscribe {url}` (with idToken); else opens URL in new tab. Toast "Unsubscribed." or "Unsubscribe will happen when online." Auto-advance to next thread when automatic and in inbox/split. |
| Bulk follow-up | `relabels.create` with `query: "in:inbox " + bulkActionQuery` (`addLabelIds:[]`, `removeLabelIds:["INBOX"]`, `actionType MARK_DONE`; Outlook adds `SH_ARCHIVED`) or `TRASH` (`addLabelIds:["TRASH"]`). Toasts "Marking Done all from {sender}." / "Trashing all from {sender}." prefixed "Unsubscribed, and " when automatic; Undo (`z`) → `relabels.revert` then "Unsubscribed.". |

### 4.14 Bulk relabels

`POST /~backend/v3/relabels.create` body `{relabelId, query, addLabelIds, removeLabelIds, actionType, includeThreadIds, excludeThreadIds, splits, labels, maxThreadTimestamp}` → returns `relabelId`. `POST /~backend/v3/relabels.revert {relabelId}` (404 ignored). Local `BulkActionModel` statuses `applying` → `active`; `reverting`. Display names: Mark Done, Mark not Done, Star, Unstar, Mark Read, Mark Unread, Move to Label, Move to Important, Move to Other, Mute, Unmute, Add Label, Remove Label, Mark Spam, Mark not Spam, Trash, Remove from Trash, Change Label, Get Me To Zero. `scopeBulkActionToFolder` narrows query/labels to the current folder; `splits` carries enabled split definitions so the backend can keep split membership consistent **(server semantics unconfirmed)**.

---

## 5. Data & API touched

| Endpoint | Method | Body / notes |
|---|---|---|
| `/~backend/v3/splitInboxes.modify` | POST | `{splitInboxes?: SplitInboxJSON[], splitInboxesV2?: {splitInboxes, splitInboxesOrder, updatedAtHistoryId}}` |
| `/~backend/v3/userdata.write` | POST | generic settings writes (`unifiedInbox`, `splitInboxesV2/hideOtherWhenEmpty`, `splitsEngagement/firstSplitEnabledAt`, `nudges/hideEmptySplit/lastCompletedAt`, `ai/autoLabelTrainingOptOut`, `outOfOfficeResponder`, `labelsLastUsed/SH_*`) |
| `/~backend/v3/importanceOverride.create` | POST | `{sender, importance: "important"\|"other"}` |
| `/~backend/v3/importanceOverride.delete` | POST | `{sender}` |
| `/~backend/v3/relabels.create` / `.revert` | POST | see §4.14 |
| `/~backend/v3/unsubscribe` | POST | `{url}` + `idToken` (List-Unsubscribe-Post) |
| `/~backend/v3/autoLabels.upsert` | POST | `{id?, name, prompt?, deterministicCriteriaGroups?, summary, …}` |
| `/~backend/v3/autoLabels.delete` | POST | `{id}` |
| `/~backend/v3/autoLabels.modifyConfig` | POST | per-label `{isAutoArchive, isVisible, …}` |
| `/~backend/v3/autoLabels.preview` | POST | `{id, name, prompt, …}` → sample matches |
| `/~backend/v3/autoArchive.getRules?includeConfiguration=true` | GET | → `{rules, revision, configuration:{groups, customGroups, digest:{enabled, triggeringTime:{triggerHour}}}}` |
| `/~backend/v3/autoArchive.upsertRules` | POST | `{rules:[{action,type,target}]}` or `{replaceExistingRules:true, expectedRevision, configuration:{…}}` |
| `/~backend/v3/autoArchive.deleteRules` | POST | `{rules:[{autoArchiveRuleId}]}` |
| `/~backend/v3/outOfOfficeResponder.updateForProvider` | POST | provider payload (§4.12) |
| Gmail `users/me/settings/vacation`, Graph `me/mailboxSettings` | GET | read OOO state |
| Gmail filters API | create/delete | legacy mark-important filters |

Local state (viewState tree): `showSplitInboxSettings`, `splitInboxDraft`, `dialogProps.currentTab`, `allSplitInboxes`, `enabledSplitInboxes`, `listCounts[splitId] = {total, unread, isComplete, isEstimate}`, `autoLabels.{labels,nonDiscardedLabels,byTemplateId,byProviderId}`, `autoArchive.{rules,configuration,revision,hasLoadedConfiguration,autoArchiveLabelProviderId}`, `autoResponsesActive.{isLoading,activeChipIndex}`, `userSettings.library.{splits,autoLabels}`, `userSettings.nudges.hideEmptySplit`.

Feature flags seen: `ACTIVE_INACTIVE_SPLITS`, `REORDER_IO_SPLITS`, `AI_HOMEPAGE`, `PINNED_FOLDER_NAV`, `EXPOSED_ADFR_FEEDBACK_BUTTONS`, `ORIGIN_SNOW`. Capabilities: `account.canUseSplitInboxV2()`, `canUseAutoLabels()`, `canUseCustomAutoLabelsWithPrompt()` (Business plan), `isMailOutboundAgentWave4Enabled()`.

---

## 6. Strings (exact UI copy)

**Split settings dialog**
- "Split Inbox Settings" · "Add Split Inbox" · "Active" · "Inactive" · "Hide Empty Split Inboxes"
- "Customize your splits, create new ones, or explore the library to find your ideal workflow and focus on what matters most."
- "Learn more" (→ https://help.superhuman.com/hc/en-us/articles/38449611367187-Split-Inbox-Basics) " about Split Inboxes to help you stay in flow and eliminate context switching."
- "When you add a Split, it will appear here." · "When you turn off a Split, it will appear here."
- "Important • Other" · "Most Popular" · "Split conversations from marketing, social networks, and automatic updates"
- Row subheaders: "Be responsive to your colleagues" (Team) · "Be responsive to specific senders" (VIP) · "News, articles, and newsletters" · "Never miss an invitation again" (Calendar) · "View all shared conversations" · "Reminders that are ready to follow up" · "Direct, personal, and high priority messages" (Important) · "Your latest conversations" (Inbox) · "Stay on top of Asana tasks and projects" · "Stay on top of PRs and comments from GitHub" · "Stay on top of Google Docs and comments" · "Stay on top of Basecamp to-dos and projects" · "Stay on top of ClickUp notifications" · "Stay on top of Jira tasks and projects" · "Stay on top of of Linear tasks and projects" (sic) · "Stay on top of Monday notifications" · "Stay on top of Notion pages and comments" · "Stay on top of OneDrive notifications" · "Stay on top of Sharepoint notifications" · "Stay on top of Trello tasks and projects"
- Row issues: "There is an issue with this Split Inbox" · "Auto Label has been deleted" / "Auto Labels have been deleted" · "Auto Labels require AI to be enabled" · "Custom Auto Labels are only available on the Business plan" · "Auto Archive is enabled for the Auto Label on this Split" · "Auto Archive is enabled for one or more Auto Labels on this Split"
- Accessibility: "Reorder Split Inbox" · "Split Inbox Settings" · "Warning"

**Custom editor** — "New Split Inbox" · "Edit Split Inbox" · "Name" · "Enter a Split Inbox name" · "Definition" · "Enter a search query that every conversation in this Split Inbox must match" · help text + examples (§2.4) · "Auto Labels" · "Select Auto Labels that will show in this Split Inbox" · "Create a new Auto Label" · "Hide this Split Inbox when empty" · "Turn Off Split Inbox" · "Turn On Split Inbox" · "Delete Split Inbox" · "Cancel" · "Save" · "Create" · "Please enter a name for this Split Inbox." · "A Split Inbox with this name already exists. Please choose a different name." · "There is no definition for this Split Inbox. Please add a definition to continue using it." · "AI has been disabled and the Auto Label definition has been removed from this Split Inbox. Please add a definition to continue using it." · "Custom Auto Labels are only available on the Business plan. To continue using this Auto Label, upgrade to the Business plan." · "Discard changes?" / "Your changes will not be saved." / "Discard" · "Sorry!" · "Upgrade to Business plan?" / "Custom Auto Labels are only available on the Business plan." / "Learn More" · "Use Auto Label for Split Inbox?" / "This Auto Label has Auto Archive enabled. Conversations that match the Auto Label may not appear in the inbox." / "Do you still want to use this Auto Label?" / "Use Anyway" · "Delete Split" / "Would you like to delete the split {name}?" / "Please note: you cannot undo this action." / "Delete"
- Default `SplitInboxCheckbox` label (page.js 359767–359778): `Also show conversations that match this Split Inbox in ${unifiedInbox ? "Inbox" : "Important or Other"}` — i.e. "Also show conversations that match this Split Inbox in Important or Other" / "… in Inbox".
- Auto-archive notices: "Auto Archive is enabled for this Auto Label. Conversations in this Auto Label may not appear in the inbox." · "Auto Archive is enabled for one or more of these Auto Labels. Conversations in these Auto Labels may not appear in the inbox."

**Template editor** — "Enable Important • Other" · "Turn off Important • Other" · "Turn on Important • Other" · "Turn off Split Inbox" · "Turn on Split Inbox" · "Reset" · "Add to definition" · "From" · "Delete" · "Hide Other when empty" · "Use Auto Label 'News' to automatically capture any news updates or newsletters" · "The Auto Label 'News' is currently turned off. Please turn it on to enable the Split Inbox definition." · "Notifications from Office 365 will also appear in this Split Inbox." · "Please enter a valid email address or domain." · "Please enter a valid domain." · "Almost there…" (×2 alerts, §4.4) · "You can always turn this split back on from the Split Inbox Library." · "Split Inbox Library" · "Organize your inbox exactly how you want." · "Template in use"

**Toasts** — "Split Inbox turned on: {name}" / "…off: {name}" · "Split Inboxes turned on|off: Important • Other" · "{Name} Split updated." · "Split '{name}' updated." · "Split Inbox deleted: {name}" · "Split Inboxes updated." · "Moving to Important: {x}." / "Moving to Other: {x}." · "Unsubscribed." · "Unsubscribe will happen when online." · "Marking Done all from {sender}." · "Trashing all from {sender}." · "Out of Office Reply settings updated." · action labels "Split Inbox Settings", "Undo", "Settings", "Open settings", "Ok", "OK"

**Commands** — "Split Inbox Settings" (alias "Settings") · "New Split Inbox" (alias "Create Split") · "New Split Inbox from scratch" · "Add to Split Inbox" · "go to {name} Inbox" · "VIP Split Senders" · "News Split Senders" · "New Split: Google Docs" · "New Split Inbox: {list}" (aliases "Create Split", "Split Inbox") · special offers: "GitHub Notifications", "GitHub Mentions" (`to:mention@noreply.github.com`), "Linear Notifications" (`from:notifications@mail.linear.app OR from:notifications@linear.app`) · "Split Inbox Library" (alias "Split Inbox Templates") · "Hide Empty Split Inboxes" (alias "Hide Empty Splits Settings") · "Next Split Inbox" (alias "Switch Split Inbox") · "Move to Important" (alias "Mark as Important") · "Move to Other" (alias "Mark as not Important") · "Unsubscribe" · "Auto Archive Settings" · "Auto Label Library" (alias "Auto Label Templates") · "Out of Office Reply Settings" (aliases "OOO Settings", "Out of Office Settings", "Vacation Mode") · Settings page buttons "Split Inbox", "Split Inbox Library", "Hide Empty Split Inboxes"

**Nudge / hide-empty** — §2.6 and §4.7 verbatim.

**Onboarding** — "Focus on what matters with Split Inbox" · "Let's organize your email into focused views, so you can see what needs your attention the most." · "Based on your email, we've made some suggestions:" · "Default" · "You can update Split Inbox anytime, with 50+ options in the Split Inbox Library." · "You can update this anytime, with 50+ options in the Split Inbox Library" · "Toggle split inbox" · loading strings §4.8.

**Auto Labels** — "Auto Labels" · "Custom Auto Labels" · "Built-in Auto Labels" · "New Auto Label" · "Edit Auto Label" · "Beta" · "Enter a name" · "Opt out of Auto Label training" · "Internal only." · "Create a Split Inbox with {name}" (+ " »") · "Always move {name} conversations to Other" · "Important • Other is off. Turn it on in the Split Inbox Settings to split conversations from marketing, social networks, and automatic updates." · "When turned off, {name} conversations may still show up in Other. This can happen if the conversations appear to be automated." · "When turned on, Superhuman Mail will classify new emails and emails from the last 14 days." · "Include" · "Exclude" · "AI Prompt" · "From" · "To" · "Subject" · "Label" · "Add exclusions" · "Choose a starting point:" · "Delete Auto Label" · "Auto Label Settings" · "Not implemented" (hint when adding a second starting point — dev leftover)

**Auto Archive** — "Auto Archive" · "Daily Digest" · "Save" · "Reset Defaults" · "Inbox" · "Archive" · "{n} of {m} set to Archive" · "All {title} will stay in your inbox." · "Examples" · "Show examples for {label}" · "Going forward, all conversations from these senders will always|never skip the inbox:" · "You can find these conversations via search and the Auto Archived folder." · "Even if an email is on your 'Never Archive' list, Gmail or Outlook may still send it to Spam." · "Going forward, conversations in these Auto Labels will automatically skip the inbox:" · "You can find these conversations via search, Auto Labels, or Auto Archived." · "Auto Archive is skipped if:" / "You've emailed the sender/domain before" / "A custom Auto Label is applied that's not set to Auto Archive" · "Choose which labels to Auto Archive:" · "Find these conversations in search, Auto Labels, and Auto Archived. Auto Archive won't apply if you've previously emailed the sender or domain. Auto Archive also won't apply if a custom Auto Label is applied that is not itself Auto Archived." · "To create custom Auto Labels, go to Auto Label Settings." · "Loading Auto Archive settings" · "Remove"

**Auto Responses** — "Sources" · "Good response" · "Bad response" · "How is this draft?" · "Give feedback on this auto draft" · "Refreshing…"

**Out of Office** — "Out of Office Reply" · "Enable Out of Office Reply" · "First day:" · "Last day:" · "Select date" · "Subject" · "Enter subject" · "Message" · "Enter message" · "Only send automatic replies to:" · "People in my contacts" · "People at {domain}" · "Send automatic replies outside of {domain}" · "Only send replies to people in my contacts" · "Out of Office Reply is On" · "To turn off automatic replies, hit ⌘ K → Out of Office Reply."


**Added in review (strings present in `index/ui_strings.txt` for this subsystem but missing above)**
- Toasts/alerts: "This Split Inbox is hidden when empty." (action "Settings"; shown once when the user first views a split created with hide-when-empty, keyed by `newlyCreatedHideEmptySplitId`, js 358391) · "Auto Archive settings updated." (action "Auto Archive Settings", `SaveAutoArchive…`) · "Failed to update Auto Archive Settings. Please try again." (error toast) · "Auto Archive settings changed elsewhere. This dialog now shows the latest." / "Auto Archive settings changed elsewhere. Please reopen to see the latest." (`AutoArchiveRevisionConflictError`) · "Failed to update Auto Label. Please try again." · "Failed to create Auto Label. Please try again." · "We were unable to delete this Auto Label. Please try again." · "An Auto Label with this name already exists. To create this one, please rename or remove the existing Auto Label." (title "Almost there…", "OK") · "Auto Labels needs Superhuman AI." (title "Activate Superhuman AI?", action "Continue"; Settings-page "Auto Label Library" button without AI) · "We're unable to access your Auto Archive settings. To gain access, please enable Superhuman AI." / "…Auto Label settings…" (deeplink; title "Sorry!", action "Enable") · "You cannot change your Out of Office Reply settings when offline. Please check your internet connection and try again." (title "You are offline") · "You're offline" / "New Auto Label is not available while offline." / "Build Your Own is not available while offline."
- Auto Label form validation (title "Almost there…"): "Please enter a label name and a field for the Auto Label." · "Please add at least one field to proceed." · "Please enter a label name and an AI Prompt for the Auto Label." · "Please enter a label name for the Auto Label." · "Please enter an AI Prompt for the Auto Label." · limit alert title "You've reached the limit" · placeholder "Enter a prompt for this Auto Label" · "Select a label"
- Auto Label detail footer / confirm (§3.11): "Turn off Auto Label" · "Turning off…" · "Turn on Auto Label" · "Turning on…" · "Looks like '{name}' is being used in:" · "Turning off this Auto Label may affect places where this Auto Label is being used. Would you like to turn off this Auto Label anyway?" · "Turn Off Anyway"
- Auto Label library: "Auto Label Library" · "Write your own custom AI prompt to automatically label your emails." · "Automatically label your emails based on senders, recipients, or subject lines." · profiler stage "Change Auto Label library section"
- Commands: "New Auto Label" (aliases "New AI Label", "Create Auto Label"; shown when `canCreateCustomAutoLabels()`) · "Give Feedback on Auto Label" (`SEND_AUTOLABELS_FEEDBACK`; shown when `canUseAutoLabels()`, ≥1 label and an actionable thread) · Ask-AI suggested prompts "How do I create a Split Inbox?" / "How do I create an Auto Label?"
- Unsubscribe fallback (`BlockAction` after a failed unsubscribe attempt): "There isn't an unsubscribe link here.\n\nWould you like to block instead? This will trash|delete all messages, including any future messages, from {x}." (otherwise "Trash|Delete all messages, including any future messages, from {x}?")
- Out of Office event-detection nudge (`ShowOOOEventDetectionNudgeAction`, js 285509): title "Set Out of Office Reply?" · "It looks like you may be out of office on **{date}**." / "It looks like you may be out of office from **{d1}** to **{d2}**." · "Would you like to send automatic out of office replies while you are away?" · actions "Set reply" / "No thanks"
- Onboarding: "Only high-priority emails that need your attention" (Important row) · "Everything that does not fit a split" (Other row) · "Your ideal Split Inbox setup" · "Splits automatically sort incoming messages, so you can stay organized and focus on what matters most."
- Shared split banner: "Shared Split Inbox" · "See all shared conversations in one place, and respond faster to @mentions. Customize in Split Inbox Settings." · "Learn More"
- Notifications settings cross-reference: "If Important • Other is on, notify for Important only" (checkbox → `UpdateDisableNotifications`)
- Bulk Actions dialog (§3.11): "Bulk Actions" · "Here are your bulk actions from the last 7 days." · "There are no recent bulk actions." · "Cancel action" / "Would you like to cancel this {name} action?" / "Keep" · "Undo action" / "Would you like to undo this {name} action?" · "Undoing" · "Would you like to clean up your inbox? Hit ⌘ K → Get Me To Zero."
- Legacy quick-create dialog: "New Split: {query}" · "Split name:"
- Developer / Bugsnag-only strings (never shown to users): "Your splits were updated elsewhere. Please try again." is user-facing (§4.5); "Invalid split modify request" · "Cannot set items on non-default split" · "Missing externalID on split to create" / "…to replace" · "Cannot reorder split because of invalid IDs. movedSplitInbox: …" · "Expected split inbox object to have query" · "Tried to update a default split with raw query" · "No Microsoft messages found to move to Important/Other" · "Failed to load auto response sources" · "No auto responses are synced for this thread." · "Cannot save Auto Archive configuration: no revision token loaded" · "Auto archive label not found" · "Auto Label not found" · "Invalid auto label creation permissions, but no alert shown" · "Failed to finalize split onboarding" · "Failed to load split onboarding preview data" · "No auto label found in showSplitInboxSettings"

---

## 7. Implementation notes for the clone

1. **Routing by string.** Keep `showSplitInboxSettings` as a single string union; it doubles as navigation history (close → back one level). Mirror the exact mapping in §4.2, including the `templateLibraryFromSettings` restore-scroll variant.
2. **Settings as source of truth.** All split mutations are pure functions over `settings.splitInboxesV2` (clone → mutate → `settings.set`). The server receives the whole object via `splitInboxes.modify`. Reset `listCounts` after any mutation so folder counts/visibility recompute. Regenerate `id` when query/isDisabled/leaveThreadsInImportantOther changes (cache invalidation key), keep `externalId` stable.
3. **Query compilation.** Store the user query (`matcher.query`) and a provider-compiled `gmailQuery`. Important/Other/Inbox list queries subtract enabled splits unless `leaveThreadsInImportantOther`. For a local SQLite/FTS clone, implement `approximateGmailSearchForSplit` as a SQL predicate builder with the same negation rules.
4. **Folder tabs.** Reuse one `Folder` component for Inbox/Important/Other/splits; implement `Folder--hidden` as a width/opacity collapse rather than unmounting so `tab` cycling indices stay stable. Debounce visibility on estimated counts (500 ms flicker guard).
5. **Dialog chrome.** All dialogs here are `Dialog` with `margin-top:16vh; max-height:calc(100% - 30vh)`. Primary/secondary/tertiary/immersive button classes come from the token spec. `closeGoesBack` renders a back chevron instead of ×.
6. **Drag reorder.** SortableJS semantics: `handle`, `draggable`, `animation:150`, `forceFallback:true`, `ghostClass sortable-ghost`, `fallbackClass sortable-fallback` with the 3px accent bar.
7. **Template preview tinting.** Templates ship an 8-digit hex (`#rrggbbaa`); use first 7 chars for solid accents and the full value for the legacy background; Origin light uses `color-mix(... transparent 78%)`.
8. **Auto Label integration.** Treat `autolabel:<id>` as a first-class search operator; `extractAutoLabels(query)` must split a query into `{query, autoLabelIds, joinType}` and `addAutoLabelsToQuery` must re-join as `(rest) AND|OR (autolabel:a OR autolabel:b)`.
9. **Importance.** Persist per-sender overrides locally (`importanceOverride` table) and apply them before Gmail category heuristics; expose Move to Important/Other through the command palette with the two-option sub-palette.
10. **Unsubscribe.** Implement link ranking exactly (regex tiers) and prefer header `List-Unsubscribe-Post` → mailto → URL. Bulk follow-ups are just `relabels.create` with `in:inbox from:"sender"`.
11. **Nudges.** `nudges[id] = {lastCompletedAt, lastNudgedAt, firstNudgedAt}`; the hide-empty nudge only ever shows until `lastCompletedAt` is set.
12. **Reduced motion.** Onboarding animations, `SplitToggle`, and loading message fades all have `prefers-reduced-motion: reduce` → `transition/animation: none`.

---

## 8. Open questions

1. ~~Default `SplitInboxCheckbox` label~~ — resolved (see §6).
2. ~~`INBOX_COUNTS`, `TOOLTIP_HOVER_WITH_DELAY`, `lg`~~ — resolved: `INBOX_COUNTS = 1000`, `TOOLTIP_HOVER_WITH_DELAY = 300` (page.js 127626/127637), `lg = "Your splits were updated elsewhere. Please try again."` (143016).
3. ~~Keyframe bodies~~ — resolved (§3.7): row enters from `translateY(-8px)`, tab from `translateX(-10px)`, pulse peaks at `scale(1.12)`.
4. ~~Auto Archive tab labels / `.AutoResponses-short` styles~~ — resolved (§4.10, §3.10).
5. `relabels.create` body is confirmed at page.js 150374–150399 (`relabelId, query, addLabelIds, removeLabelIds, actionType, includeThreadIds, excludeThreadIds, splits, labels, maxThreadTimestamp`); `splits` is the list of enabled split definitions and `labels` the label metadata the client knows, but the **server-side semantics** (how the backend uses them to keep split membership consistent) and the exact `autoArchive.configuration.customGroups` schema remain **unconfirmed** — not recoverable from the client bundle.
6. ~~Promotions chip emoji~~ — resolved (§4.10): ⏳ 🎯 📣 📨 🤝 🗳️ ⋯.
7. ~~Unsubscribe metadata derivation~~ — resolved (§4.13, background.js 37755–37775 / 45849–45852).
8. ~~Shared / Reminders templates~~ — resolved: `account.shouldShowSharedSplit()` is simply `canUseMultiplayerFeatures()` (page.js 271716); `getAllSplitInboxes`-style accessors filter out `type:"shared"` splits for accounts without it (271029), and the library/default-split builder (247017) only adds the Shared default when it is true. `splitTemplate_reminders` is a regular library template (icon id `reminders`, 361668; preview rows use the `.SplitInboxTemplatePreview-returnedReminder` dot, 361924) and, like Calendar, has no "also show in Important/Other" checkbox (362087). `hasInitializedSharedSplit` is set to true the first time the Shared split's template editor is opened from Split Inbox Settings (338798); together with `!hasDismissedSharedSplitBanner` and an enabled shared split it gates the `.Shared-split-tooltip` banner (`shouldShowSharedSplitBanner`, 271720).
9. **New:** `.SplitInboxCustomSettings-description`, `.SplitInboxSettings-basic-row-action`, `.AutoLabelsSettingsDialog-hide-superhuman-auto-labels`, `.AutoLabelsSettingsDialog-spinner`, `.AutoLabelsSettingsRow-delete`, `.AutoArchiveSettingsDialog-info-icon/-info-tooltip` and `.SplitOnboardingPreview-menu-bar` have CSS but no render site in page.js — presumed dead/legacy. Whether any other bundle (e.g. the Electron tabs UI) still renders them is unverified.
10. **New:** the `AutoDraftSourcesReport` alert is reachable only through a developer command; its trigger string/shortcut was not located.

## Review log

**Scope of this pass:** skeptical re-verification of `10-split-inbox-automation.md` against `_extracted/pretty/*` and `_extracted/index/*` (build 38dcdc18d91b0a52a609).

**Claims checked (46):**

| # | Claim | Source | Verdict |
|---|---|---|---|
| 1 | `.HideSplitNudge-container` left 62px / max-width 262px / translateY(20px) / 250ms | css 150724 | ✓ |
| 2 | `.HideSplitNudge-card` `#45494e` / `#ebeef2` / shadow | css 150740 | ✓ |
| 3 | `.HideSplitNudge-close` svg 12×12 fill #fff .35→.6 | css 150800 | ✓ |
| 4 | `.HideSplitNudge-cta` 12/24 600 uppercase `#54acdc` | css 150857 | ✓ (added hover colour) |
| 5 | `.SplitToggle` 36×20, bg rgba(0,0,0,.1), enabled `#54acdc`, focus ring | css 138639 | ✓ |
| 6 | `.SplitToggle-thumb` left 4px, 12×12, translateX(16px) | css 138674 | ✓ |
| 7 | `.SplitOnboardingRow` padding/radius/shadow/outline/animation | css 138752 | ✓ |
| 8 | `.SplitOnboardingPreview-window` 120/120/-128/-80, radius 16 | css 138949 | ✓ |
| 9 | `.SplitOnboardingPreview-menu-bar` 1.5px | css 139000 | ✓ |
| 10 | `.SplitInboxSettingsRow-most-popular` gradient 273.81deg `#d9e3ff→#ffe8ff`, margins, 10px text | css 183528 | ✓ |
| 11 | `-templateHeaderBackground` height 152px | css 157800 | ✓ |
| 12 | `-templatePreview` width 234px | css 158373 | ✓ |
| 13 | `-templateHeaderDescription` 14/24, max-width 276, padding-top 20 | css 158330 | ✓ |
| 14 | `.SplitInboxTemplateLibrary-dialog` 1080/510, margin 36px 48px | css 183862 | ✓ |
| 15 | `.AutoArchiveExamples` 280px / 224px | css 134576 | ✓ |
| 16 | `.AutoResponses` margin-top 8, padding 11/8, border `#ededed` / `#5f6165` | css 111288 | ✓ |
| 17 | `.SplitInboxSettings-header-row .Dialog-action` 116×20, mt 4 | css 182540 | ✓ |
| 18 | `.SplitInboxSettings-sortable` padding/margin/max-height calc(100% - 264px) | css 182967 | ✓ |
| 19 | `.SplitInboxTabs`/`.SplitInboxTab` 2px border (legacy 1px/7px) | css 182593 | ✓ |
| 20 | `.SplitInboxCheckbox-label` ml 12, 12/16, rgba(0,0,0,.55) | css 157104 | ✓ |
| 21 | `.ThreadList-tab` 22px / radius 6 / `#dee1e6` | css 158644 | ✓ |
| 22 | `.Folder-count` `--charSize:8px`, `width 100ms 250ms`, ×2/×3/+1 | css 155968 | ✓ |
| 23 | `.AutoLabelSearchGroup-row` grid `55px auto`, margin 0 12 0 14 | css 170753 | ✓ |
| 24 | `.AutoArchiveGroup-header` height 40, padding 12px space-4 | css 134260 | ✓ |
| 25 | News auto label id `autoLabel_11TAXTN0000CRyXO9O` | js 133996 | ✓ |
| 26 | Oversize guard 7800 (Google) / 3000 (Microsoft) | js 243822, 243869 | ✓ |
| 27 | Calendar default query | js 127885 | ✓ |
| 28 | Loading messages + 2000/1850 ms timers | js 339369–339388 | ✓ |
| 29 | Example avatar colours | js 335437 | ✓ |
| 30 | `--so-row-delay = (i+1)*150ms` | js 339174 | ✓ |
| 31 | Max 10 user labels with prompts | js 133915 | ✓ |
| 32 | Digest `triggerHour` default 17 | js 334655 | ✓ |
| 33 | Unsubscribe mailto body text | js 324959 | ✓ |
| 34 | Help URL `38449611367187-Split-Inbox-Basics` | js 384776 | ✓ |
| 35 | Reorder dispatched after 16 ms + `ui.split_inbox_reorder` | js 384660–384678 | ✓ |
| 36 | "Add Split" for <7-day members, no `firstSplitEnabledAt`, not demo | js 363292 | ✓ |
| 37 | OOO subject `maxLength 250` | js 380718 | ✓ |
| 38 | Unsubscribe confirm copy (3 variants) | js 324947, 352914, 352976 | ✓ |
| 39 | Sortable `animation:150; forceFallback:true`, handle/draggable selectors | js 384700–384707 | ✓ |
| 40 | `INBOX_COUNTS` "likely 1000" | js 127637 | ✓ (now confirmed) |
| 41 | Reserved slugs "… + `calendar`" | js 243693–243716 | ✗ wording — `calendar` lives in `getUnreservedDefaultSplitSlugs()`, a separate list; both lists are rejected by `isValidSplitName`. Fixed in §4.3 |
| 42 | Keyframes "fade+translateY(8px), 1→1.06→1 pulse" | css 138548–138582 | ✗ — actual `translateY(-8px)`, `translateX(-10px)`, `scale(1.12)`. Fixed in §3.7 |
| 43 | Auto Archive tab labels "Auto Labels / Custom Labels / …" | js 336366–336376 | ✗ — actual "Overview"\|"Auto Labels", "Custom Auto Labels"\|"Labels", "Always Archive", "Never Archive". Fixed in §4.10 |
| 44 | `TOOLTIP_HOVER_WITH_DELAY` unconfirmed | js 127626 | resolved = 300 |
| 45 | `lg` stale-version text unconfirmed | js 143016 | resolved |
| 46 | Create Auto Label dialog new-mode primary "Save"/"Create" (unconfirmed) | js 376019–376030 | ✗ — actual single `isImmersive` button "Create Auto Label". Fixed in §2.8 |

**Corrections made:** §2.8 (Create Auto Label footer), §3.1 (tooltip delay), §3.7 (keyframes + reduced-motion/plain variant), §3.10 (`.AutoResponses-short` full hover/active/focus/caret/long/dropdown styles replacing the "unconfirmed" row), §4.1 (count cap), §4.3 (reserved vs unreserved slug lists), §4.5 (`lg` text), §4.8 (Important/Other row descriptions, account-setup header), §4.10 (tab labels + tab chrome + loading state; Promotions emoji), §4.13 (header parsing and `getUnsubscribe()` derivation), §2.8 (training opt-out meta), §2.9 (loading node), §2.10 (sources popover tree), §2.11 (Outlook time input).

**Gaps filled (new §3.11 + §6 additions):** `AutoArchiveSettingsDialog-loading/-info-icon/-info-tooltip`, `AutoLabelsSettingsRow-delete`, `AutoLabelTemplateLibraryDialog`, `AutoLabelTemplate-iconSvg` (+ `TemplateIcon`), `AutoLabelTemplateDetail-moveToOtherTooltip` (+ detail footer buttons/confirm), `AutoLabelLabelPicker-*`, `AutoLabelContactPicker-list-container`, `AIPromptInput-textarea`, `AutoLabelsSettingsDialog-spinner/-hide-superhuman-auto-labels/-training-opt-out-meta`, `AutoLabelsEnabled` (cross-ref), all 20 `AutoResponses-sources-popover-*` classes, `AutoDraftSourcesReport-*` (15), `BulkActionsDialog-*` (8), `EmailPreviewWindow-*` (13) + `email-preview-row-enter`, `GradientLoadingScreen-*` (6) + `gradient-loading-spin`, `OutOfOfficeReply-date-time-input`, `SplitInboxCustomSettings-description`, `SplitInboxSettings-basic-row-action`, `SplitOnboardingPreview-menu-bar`, `Shared-split-tooltip`, legacy `CreateSplitInboxDialog`; ~60 additional UI strings (toasts, validation, nudges, commands, dev-only). `index/key_combos.txt` audit: all subsystem combos (`tab`, `shift+tab`, `g i`, `g o`, `shift+i`, `mod+u`) were already present; `mod+shift+i` is "Instant Intro" (compose), out of scope.

**Remaining open questions:** §8 items 5, 9, 10.
