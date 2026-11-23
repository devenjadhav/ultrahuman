# 18 — Team, Sharing & Comments (Shared Conversations, Comments, Slack sync, Team Hub)

Source: Superhuman web build 38dcdc18d91b0a52a609 (`pretty/web_38dcdc18d91b0a52a609.page.js`, `pretty/web_style.page.css`). Line refs below are into those files. Everything not marked **(unconfirmed)** was read directly from source.

## 1. Purpose & scope

This subsystem covers every multiplayer feature in Superhuman: sharing a conversation/draft with teammates or guests ("containers"), the comment thread rendered inline in the thread pane, emoji reactions on comments, Slack channel sync of shared conversations, the Team Hub (manage team, team features, activity, join team), invite/referral screens, and the footer "team" button.

**Priority for Ultrahuman (personal, single-user clone): LOW.** All of it is gated by one predicate, `account.canUseMultiplayerFeatures()` (plus feature flags `MULTIPLAYER_FEATURES` and `SLACK_INTEGRATION`). When that predicate is `false` the app hides the share command, the comment command, the comment bar, the sharing tooltip and every shortcut-list row for these features. The recommended clone strategy is therefore:

| Strategy | What to build |
|---|---|
| **Omit (default)** | Implement `canUseMultiplayerFeatures() => false`, keep the `hasHiddenCommentInputDesktop` setting key so the Settings toggle and command-palette entry can exist but render nothing, and drop all `/~backend/v3/{containers,comments,drafts.share,slack,teams}.*` calls. |
| **Stub (optional)** | Render `ThreadComment`/`CommentInput` against a local-only comment store (no sharing) as "private notes". Sections 3–4 give exact pixels/strings for that. |
| **Full** | Not recommended; requires a multi-tenant backend. Section 5 documents every endpoint and payload if ever needed. |

Public-web guest view (`PublicThread`, `isPublicAccount`, `links.*Token` endpoints) is a separate browser-only surface and is only summarized here.

## 2. Component / DOM tree with class names

### 2.1 Thread-pane surfaces (page.js 319640–319790, 328740–328900, 320430, 325312, 209940)

```
.ThreadPane (host)
├─ .ThreadShareMarker[.isUnshared]                       (page.js 325312) "Sharing started/stopped [by <name>]" + date
│   ├─ span.ThreadShareMarker-body[.clickable|.animate|> .hasLink]
│   └─ span.ThreadShareMarker-datetime > .DateTime
│   (variants: DraftShareMarker "Draft shared"; auto_archived_marker "Auto Archived";
│    trashed_message_marker "This message was moved to Trash. " + .ThreadShareMarker-show-trashed-message "Show message.")
├─ .SlackSyncMarker                                        (page.js 210000)
│   ├─ span.SlackSyncMarker-body  "Syncing to " a.SlackSyncMarker-channel > [span.SlackSyncMarker-lock svg] span.SlackSyncMarker-channel-name " started by <name>"
│   └─ span.SlackSyncMarker-datetime > .DateTime
├─ .ThreadComment[.hasHeader][.isLast][.hideOnLoad]        (page.js 319655)
│   ├─ .ThreadComment-header                               (only when comment.shouldDisplayHeader)
│   │   ├─ .ThreadComment-avatar  (Avatar small isComment, 16px, initial fallback fontSize 12)
│   │   ├─ .ThreadComment-from > .ContactName
│   │   └─ .ThreadComment-pending "· Pending"   |  .ThreadComment-metadata
│   │        ├─ .ThreadComment-datetime > .DateTime
│   │        ├─ a|span.ThreadComment-slack-source "in " [span.ThreadComment-slack-source-lock] span.ThreadComment-slack-source-name "#chan"|"Private channel"
│   │        └─ span.ThreadComment-edited "(edited)"
│   └─ .ThreadComment-container
│       ├─ .ThreadComment-bubble-container
│       │   ├─ .ThreadComment-bubble[.isFocused]  (onClick focuses comment)
│       │   │   ├─ .ThreadComment-focus-bar
│       │   │   └─ Shadowbox.ThreadComment-body > shadow body .ThreadCommentShadowBody (innerHTML = comment.body)
│       │   └─ .ThreadComment-actions[.pendingAction][.isPickerOpen]   (absolute, right of bubble, visible on hover)
│       │       ├─ button.ThreadComment-action ×4 quick emoji  (jQ = check_mark_button, eyes, folded_hands, purple_heart)
│       │       ├─ button.ThreadComment-action  AddReactionButton (icon addReaction)
│       │       └─ button.ThreadComment-action  delete (trash icon, only own comment)
│       └─ .ThreadCommentReactionContainer
│           ├─ button.ThreadCommentReaction[.my-reaction][.is-readonly]
│           │   ├─ .ThreadCommentReaction-emoji[.is-shortcode] | img.ThreadCommentReaction-emoji-image
│           │   └─ span.ThreadCommentReaction-emoji-count
│           └─ button.ThreadCommentReaction-add-reaction (inline add)
├─ .ThreadCommentSkeleton (> -avatar/-from/-bubble .loading-animation)    (loading placeholder)
└─ .CommentInput-container[.isHidden][.isHoveringOverHiddenInput][.isSubmittingComment][.CommentInput-is-active][.hasFocus][.hasCommentNudge][.isMobile]
    ├─ .CommentInput
    │   └─ .CommentInput-table
    │       ├─ .CommentInput-tray  (recipient summary, only when active) > span.CommentInput-tray-to | .CommentInput-tray-at-mentions | .CommentInput-tray-to-guest | .CommentInput-tray-to-truncated
    │       ├─ .CommentInput-tray-message (nudge variant)
    │       └─ .CommentInput-inner
    │           ├─ .CommentInput-highlight (4px focus bar)
    │           └─ form.CommentInput-form
    │               ├─ .CommentInput-editor > SimpleBar.CommentInput-editor-scroll > Squire editor (shadow body .Editor-threadComment)   | .CommentInput-placeholder (unfocused)
    │               └─ .CommentInput-button-container > button[type=submit].CommentInput-button[.active]
    │                   └─ .CommentInput-button-arrow > span.SendArrowCircle (origin themes) | .CommentInput-loading ; .CommentInput-button-text "Comment" (public only)
    ├─ .LayerTarget-thread-comment-input
    └─ .CommentInput-bg-gradient[.showGuestEmailIndicator]
```

Mention tokens inside the editor: `<span class="CommentInput-mention CommentInput-mention-{uuid}" id="{uuid}" contenteditable="false" data-email="…" data-name="…">@Name</span>`; persisted/sanitized form: `<a data-mention="email" data-name="Name">@Name</a>`.

### 2.2 Dialogs (page.js 381440–382430, 382950–383060)

```
Dialog.Dialog-Share-Thread[.isDemoAccount]        header: "Share Conversation" | "Share Draft & Conversation"
├─ .Dialog-subheader > p (copy) + a.Dialog-link "Learn more »"
├─ .Dialog-section-container > ContactPicker (input ref lC; prioritizeTeamMembers)
├─ .ShareThreadDialog-collaborators-area
│   ├─ #ShareThreadDialog-collaborators-container[tabindex=1] > SimpleBar.ShareThreadDialog-collaborators-scroll-container
│   │   ├─ .Dialog-section-container.ShareDialog-added-collaborators  (Collaborator rows, checkbox) + p.ShareThreadDialog-guest-banner
│   │   ├─ .Dialog-section-container.ShareDialog-existing-participants > h2.Dialog-section-header "Who has access" + Collaborator rows (disabled) + SlackChannelCollaborator rows
│   │   └─ .Dialog-section-container.ShareDialog-suggestions > h2 "Suggested" + Collaborator rows | .ShareThreadDialog-empty-state > p
│   └─ aside.ShareThreadDialog-slack-promo (> -icon, -content > strong + p + .ShareThreadDialog-slack-promo-actions a×2, .ShareThreadDialog-slack-promo-dismiss)
└─ .Dialog-action-container
    ├─ button.Dialog-action.isTertiary "Stop sharing"                (when shared)
    ├─ .ShareThreadDialog-avatar-stack > HoverTrigger(collaborator_avatar_stack, Tooltip.Tooltip-sharing > ThreadSharingTooltip) + span.ShareThreadDialog-unshare-date   (when unshared by me)
    ├─ button.Dialog-action.isSecondary  "Create link" | "Copy link" | "Creating link " + span.ShareDialog-link-spinner
    └─ button#Dialog-action-share-button.Dialog-action  "Share" | "Add Participants"

Collaborator row (share_thread_dialog_Collaborator):
.ShareDialog-collaborators-parent[.HasAlias][.notSelectable]
├─ .ShareDialog-collaborators-focus[.isHighlighted] > .ShareDialog-collaborators-focus-bar + .ShareDialog-collaborators-focus-highlight
└─ .ShareDialog-collaborators
    ├─ .Collaborator-avatar (Avatar small 20px; SlackChannelAvatar for channels)
    └─ .Collaborator-details#Collaborator-{index}[data-email|data-channel-id]
        ├─ .Collaborator-name-container[.ShareDialog-slack-channel-name-container] > span.Collaborator-name + span.Collaborator-guest-tag "guest"
        ├─ .Collaborator-email-container > p.Collaborator-email + p.Collaborator-alias-label "(alias@…)"
        └─ .Collaborator-share-status[.isPublisher] > span.Collaborator-publisher "Publisher" | span.Collaborator-Padlock + solid_checkbox
        (Slack row instead:) .ShareDialog-slack-sync-actions[.isStopping] > HoverTrigger.ShareDialog-slack-sync-preview-trigger > span.ShareDialog-slack-sync-comment-icon ; button.ShareDialog-slack-sync-stop "Stop syncing"|"Stopping…"

Dialog.ShareCommentConfirmDialog              header "Comment & Share Conversation" (shown when sending a comment on an unshared thread)
├─ .Dialog-subheader (same copy) ; SimpleBar.ShareCommentConfirmDialog-collaborators-scroll-container[.is-risky-share]
│   ├─ section "People mentioned" + p.ShareCommentConfirmDialog-guest-banner
│   └─ section "Who has access"
├─ p.Dialog-risky-share-banner ; .Dialog-action-container > "Cancel" (isSecondary) + #Dialog-action-share-button "Share"
Dialog.Dialog-Share-Thread.PublicSharedThreadDialog   header "Comment visible to" (guest web view)
```

### 2.3 Tooltip (page.js 241440–241600)

```
.ThreadSharingTooltip[.isShared][.isUnshared]
├─ (never shared) .ThreadSharingTooltip-initial-share > KeyCode "Share Conversation" [mod][S] + p
└─ (ever shared) .ThreadSharingTooltip-list-header > span ; .ThreadSharingTooltip-list > (.ThreadSharingTooltip-collaborator > -avatar(16px) + -details > p.-collaborator-name)* + .ThreadSharingTooltip-collaborator-list-more > p ; hr ; .ThreadSharingTooltip-publisher
.MessageSharingTooltip > p (per-message variant)
```

### 2.4 Team Hub & footer (page.js 297370–297840, 299680–299860, 300100–300205, 428190–428535, 429280–429450)

```
.FooterTeamButton  (sidebar/footer)
├─ .FooterTeamButton-spinner-container > .spinner      | button.FooterTeamButton-add-only-button > span.FooterTeamButton-button-label ("Join Team"|"Create Team"|"Add to Team") + add-to-team icon
└─ button.FooterTeamButton-manage-team-button[.no-add-button] > span.FooterTeamButton-button-label.truncate (team name) ; button.FooterTeamButton-add-to-team-button (icon)
   HoverTrigger → Tooltip.FooterTeamButton-hover-tooltip[.wide] > YourTeamRow (avatars, -count) + text

.TeamHubContainer > .TeamHubContainer-close (> -close-icon, KeyCode "Close" [esc]) ; TeamHubTabBar > button.TeamHubTabBar-TabItem[.selected][.focused] > .TeamHubTab-content (+ .TeamHub-NewBadge "New", .TeamHubTab-external-icon) + span.selection-bar ; .TeamHubContent
├─ .ManageTeamScreen[.keyboard|.mouse]
│   ├─ .ManageTeamScreen-admin-tools-section > h2.TeamHubSubheader "Team Name" > .ManageTeamScreen-team-name-row > (-team-name-display > -team-name-value + -team-name-edit-button) | (-team-name-edit > input.-team-name-input + span.-team-name-error + .-team-name-actions > -team-name-save-button)
│   ├─ .ManageTeamScreen-join-requests > h2 "Pending Team Join Requests (N)" > .ManageTeamScreen-join-requests-list > .ManageTeamScreen-join-request-row (> -avatar, -email, -deny "Deny", -approve "Approve")
│   ├─ .ManageTeamScreen-header-container > h2.TeamHubSubheader "Team Members (N)" + .ManageTeamScreen-addtoteam-container > button.ManageTeamScreen-addtoteam-button "Add to Team"
│   ├─ p.ManageTeamScreen-subheader ; .ManageTeamScreen-counts-container > filter_chip.ManageTeamScreen-counts-item.{admins|members|invited} > .-counts-item-number + .-counts-item-label
│   ├─ .ManageTeamScreen-filter-container > .BulkReferContactInput > .BulkReferContactInput-focusbar + input.ManageTeamScreen-filter-input
│   └─ SimpleBar.ManageTeamScreen-item-container > ListItemHighlight.ManageTeamListHighlight + .ManageTeamSection-items > [.ManageTeamScreen-empty-state > … button.ManageTeamScreen-empty-state-invite] + virtual list of
│       #TeamMemberItem-{i}.TeamMemberItem > .TeamMemberItem-content (> -avatar, -name-container > -name-text + -currentuser-badge " · you 👋", -email > -email-text + -approved "Approved" | -invited "Invited", -role > GenericDropdown.TeamMemberItem-dropdown.TeamMemberItem-role-dropdown, -actions[.is-self] > GenericDropdown.TeamMemberItem-actions-dropdown) + .TeamMemberItem-background
├─ .TeamFeaturesScreen > SimpleBar > .TeamFeaturesScreen-container > .TeamFeaturesScreen-header-container > h2.TeamHubSubheader ; p.TeamFeaturesScreen-subheader.reduce-top-margin ; .TeamFeaturesScreen-settings-container > (.TeamFeaturesScreen-setting > .TeamFeaturesScreen-setting-content (h2 [+ .TeamFeaturesScreen-setting-tag "Beta"], p + Link "Learn more.", .TeamFeaturesScreen-setting-button-container > button.TeamFeaturesScreen-new-snippet-button / .TeamFeaturesScreen-view-all-button, or .TeamFeaturesScreen-toggle-header-container > h2 + .TeamFeaturesScreen-toggle-container > slider) + img ; hr)*
│   └─ .SlackSettings[.SlackSettings-connected] (see 2.5)
├─ .TeamActivityScreen > .TeamActivityScreen-header > h1.TeamActivityScreen-title "Activity" + team_activity_header ; .TeamActivityTable > .TeamActivityTable-header.origin-table.origin-table-header[.TeamActivityTable-header--stuck] > .TeamActivityTable-title > .TeamActivityTable-filter-group > .-filter-wrapper > input.-filter-input + button.-filter-clear ; button.TeamActivityTable-download-button "Download CSV" ; .TeamActivityTable-scroll > table.TeamActivityTable-plain > thead th (button.-sort-button > span.-column-label + svg.-sort-icon[--inactive] | span.-header-label) ; tbody > tr.TeamActivityTable-row (td.-name-cell > .-avatar + .-name-text.truncate ; td.-email-cell > .-email-text ; .-platform-list > .-platform-item) | tr.-empty-row | tr.-spacer-row | skeleton .-skeleton-bar | .-error-cell
└─ JoinTeamScreen > .TeamPreviewCard > .TeamPreviewCard-body > .TeamPreviewCard-info (> -name, -members-row > AvatarStack(button.TeamPreviewCard-avatar-stack-button) + -member-count, -admins > -admins-label "Admins: " + -admins-names) + .TeamPreviewCard-join-button-container[.isLoading] > button.TeamPreviewCard-join-button "Join" + .spinner-container
.BulkReferScreen (invite/refer/add-to-team) > .BulkReferScreen-contact-picker > back_button.BulkReferScreen-back-button ; .BulkReferScreen-search-container > h2.TeamHubSubheader + .BulkReferHeader-description[.isInvite] + label.BulkReferScreen-section-label "People to invite" + BulkReferContactInput.BulkReferScreen-input + .BulkReferScreen-input-error-container > .BulkReferScreen-input-error ; SimpleBar.BulkReferScreen-item-container > ListItemHighlight.BulkReferListHighlight + BulkReferSection (> -title-container > -title, -items > BulkReferItem (> -background, -content > -avatar, -name, -email, -checkbox|-add-icon, -dismiss)) ; .BulkReferScreen-your-team > -your-team-header (h2 "Your team" + span.-team-count "(n/total)", .-billing-banner > .-banner-icon) + .-your-team-cards > .TeammateCard (> -avatar, -name, -remove) ; .BulkReferScreen-button-footer[.with-refer-button][.remove-border] > "Do this later" + button.BulkReferScreen-button
.BulkReferTeamsInvite > -backdrop + -container > -header, -content, -action-container > button.BulkReferTeamsInvite-action.isSecondary "Refer instead" + button.BulkReferTeamsInvite-action "Add to Team"
```

### 2.5 Slack settings (page.js 297880–298110)

```
.SlackSettings                        (disconnected) > .SlackSettings-info > span.SlackSettings-logo(20×16 Slack icon) + span.SlackSettings-info-text ; button.SlackSettings-connect-button ("Connect to Slack" | span.SlackSettings-connect-loading > spinner "Connecting…")
p.SlackSettings-description           (only after a pending-approval attempt)
.SlackSettings.SlackSettings-connected > .SlackSettings-connected-row > logo + .SlackSettings-connected-text (> span.SlackSettings-title "Slack", span.SlackSettings-description) + button.SlackSettings-status (> span.-status-dot, span.-status-label "Connected", svg.-status-caret)
   Tethered Tooltip.SlackSettings-menu > .SlackSettings-menu-items > button.SlackSettings-menu-item "Manage" (+external icon) / "Disconnect" ; span.SlackSettings-connected-by "Connected by {name} · {Mon d, yyyy}"
Scrim.centerContent > Dialog.SlackDisconnectDialog > h2.-title, p.-body ×2, .-actions > button.-cancel "Cancel" + button.-confirm "Disconnect"
```

## 3. Visual spec (exact CSS; light = `.Theme-light` origin tokens, dark = `.Theme-dark`; legacy snow/carbon literal values given where they differ)

Typography everywhere: font-family `SuperMailSans, "Superhuman Adelle", …` (origin themes) / `"Superhuman Adelle"` (legacy); `-webkit-font-smoothing: antialiased`; at `max-resolution: 1dppx` sizes get `+1px` and 12px text gets `letter-spacing: .005em`.

### 3.1 ThreadComment (css 109313–109900)

| Element | Value |
|---|---|
| `.ThreadComment` | font 14px/20px; `margin-left: calc(2rem - 16px - 7px)`; `--thread-comment-mention-highlight: hsl(47,100%,93%)` (carbon: `hsl(47deg,30%,30%)`) |
| spacing | `.ThreadComment+.ThreadComment` mt 4px; `.isLast` / before `.MessagePane` mb 24px; before `.ThreadComment.hasHeader` mb 20px; before `.ThreadShareMarker` mb 28px; `.hasHeader:not(:first-child)` mt −4px |
| `.ThreadComment-avatar` | 16×16, `position:relative; bottom:2px; z-index:1` |
| `.ThreadComment-header` | flex, gap 8px, align-items end, mb 4px |
| `.ThreadComment-from .ContactName` | 14px/20px weight 600, `top:3px`; color light/dark `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.65)` / `hsla(0,0%,100%,.65)`) |
| `.ThreadComment-pending` | 12px/20px, flex gap 7px, color `var(--origin-color-text-base-accent)` |
| `.ThreadComment-metadata` | 12px/16px flex baseline gap 2px |
| `.ThreadComment-datetime`, `-edited`, `-slack-source` | 12px/16px, `top:1px`, letter-spacing .017em (datetime), color `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)`); slack-source hover underlines `-slack-source-name`; lock `margin: 0 2px 2px 4px` |
| `.ThreadComment-container` | flex column, width 486px, max-width 100%, ml 7px; with actions `max-width: calc(100% - 194px)` |
| `.ThreadComment-bubble-container` | relative, padding 2px 0, width fit-content |
| `.ThreadComment-bubble` | fit-content, padding `6px 16px 4px`, radius `var(--origin-radius-small)` (legacy 4px), bg `var(--origin-color-background-elevated-default)` (snow `#fff`, carbon `#363a40`), border 1px `var(--origin-color-border-base-subdued)` (snow `#e6e8f0`, carbon `hsla(0,0%,100%,.08)`); hover/focused border `var(--comment-bubble-focus-border-color)` = `var(--origin-color-border-base-subdued)` (snow `#c8ccda`, carbon `rgba(255,255,255,.2)`) |
| `.ThreadComment-focus-bar` | 4px wide (legacy 3px), `height: calc(100% - 4px)`, top 2px left 0, left radii small; when `.isFocused` inside `.Focus-THREAD_MESSAGES` bg `var(--origin-color-border-base-active)` |
| `.ThreadComment-body` | color `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)`); mention highlight rule injected: `a[data-mention="<me>"]:not(:is(blockquote *)) { background-color: var(--thread-comment-mention-highlight); display:inline-block; line-height:22px }` |
| `.ThreadComment-actions` | absolute, `left:100%; top:2px; min-width:32px; padding-left:2px`; children `visibility:hidden` until bubble/actions hover, `.pendingAction` or `.isPickerOpen` |
| `.ThreadComment-action` | 32×32 flex center; icon fill `var(--origin-color-icon-base-default)` → hover `--icon-base-hover`; legacy opacity .3, transition opacity 150ms |

### 3.2 Reactions (css 108847–109130)

| Element | Value |
|---|---|
| `.ThreadCommentReactionContainer` | flex wrap, width 100%, `margin: 4px 0 8px; padding-left: 8px; gap: 4px` (`.MessagePane &` ml −1px) |
| `.ThreadCommentReaction` | 12px/16px weight 600, flex center, height 24px, padding 3px 8px, border 1px, radius 4px, column-gap 4px, `transform: translateY(-1px)`; bg `var(--origin-color-background-elevated-default)`; border `var(--origin-color-border-base-default)` (legacy `rgba(0,0,0,.09)`); hover (not readonly) border `var(--origin-color-border-focus-default)` (legacy `#c8ccda` / `hsla(0,0%,100%,.2)`) |
| `.my-reaction` | bg `var(--origin-color-background-brand-subdued)` (dark remaps to `var(--origin-purple-90)`; legacy `hsl(220,45%,97%)` / `#464b53`), border `var(--origin-color-border-brand-subdued)` (legacy `rgb(190.2,192.6,227.8)`), count color `var(--origin-color-text-brand-default)` (legacy `#8892b9`) |
| `.ThreadCommentReaction-emoji` | emoji font 14px/24px, top 1px; `.is-shortcode` 10px/12px weight 400 subdued |
| `.ThreadCommentReaction-emoji-image` | 16×16 object-fit contain |
| `.ThreadCommentReaction-emoji-count` | color `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.55)`), `translateY(1px)`, min-width 6.5px |
| `.ThreadCommentReaction-add-reaction` | 24×24 flex center |
| `.ThreadCommentReaction-tooltip .Tooltip-inner` | width 228px ("React with …" / add-reaction tooltip) |
| `.ThreadCommentReaction-reaction-names-tooltip .Tooltip-inner` | max-width 290px; color `var(--origin-color-tooltip-content-subdued)` (legacy `#ebeef2` / carbon `#18191b`); `.names` span `#ebeef2` → origin `var(--origin-color-text-light-default)` — the "{You, Alice & Bob} reacted with :emoji:" tooltip (page.js 319302) |

### 3.3 CommentInput (css 128950–129960)

| Element | Value |
|---|---|
| `.CommentInput-container` | absolute, width 100%, flex center, z 0 (`:focus-within` z 1); `transition: transform 120ms ease`; `.isHidden { transition: bottom 120ms ease }`, `.isHidden:not(.isHoveringOverHiddenInput) { padding-top: 36px }` (hover catch zone); `.CommentInput-is-active { bottom: 0 !important; transform: translateY(-16px) }`; inline `style.bottom = min(commentMarkerVisibleHeight − 41, 0)` (`COMMENT_INPUT_COLLAPSED_HEIGHT = 41`) |
| `.CommentInput` | width 100%, `max-width: calc(640px + 8rem + 2px)` |
| `.CommentInput-table` | margin 0 2rem, radius 4px, `transition: box-shadow 120ms ease`; `.hasFocus &` shadow `0 -1px 10px 0 rgba(0,0,0,.04), 0 3px 10px 0 rgba(0,0,0,.05), 0 12px 16px 0 rgba(0,0,0,.08)`; carbon focused `0 0 12px 0 rgba(0,0,0,.03), 0 12px 24px 0 rgba(0,0,0,.1), .15px .5px 0 0 hsla(0,0%,100%,.1) inset` |
| `.CommentInput-tray` | hidden until `.CommentInput-is-active` (then `display:inline-block; animation: traySlideUp 100ms ease forwards`); `margin-top:-7px; min-height:36px; width:100%; padding: 5px calc(2rem + 12px + 3px) 12px 2rem` (literal source value; = 2rem+15px); 12px/20px; bg `var(--origin-color-background-comment-chin)` (snow `#f2f4fa`, carbon `#2f3237`); color `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.65)` / `hsla(0,0%,100%,.65)`); `.PublicThread &` padding-left/right 27px; radius `small small 0 0`; `-tray-to`, `-tray-at-mentions` weight 600; `-tray-to-guest` `#677eb9`; `-tray-to-truncated` `var(--origin-color-link-text-primary)` (legacy `#36a0da`), pointer |
| `.CommentInput-inner` | relative, flex, `padding: 8px calc(2rem - 12px) 8px 2rem`, min-width 52px, cursor text; bg `var(--origin-color-background-base-default)` (snow `#fff`, carbon `#27292d`); border 1px (no bottom) `var(--origin-color-border-base-subdued)` (snow `rgba(230,232,240,.75)`, carbon `#444`); radius `small small 0 0`. Active: full border `var(--origin-color-border-focus-default)` (legacy `hsla(0,0%,80%,.8)` / `#48494d`), radius small all round, bg elevated (`#fff`/`#363a40`), legacy shadow `0 0 1px 0 rgba(0,0,0,.1), 0 3px 10px 0 rgba(0,0,0,.1), 0 0 8px 0 rgba(0,0,0,.05)`. `.hasCommentNudge` → 1px transparent border filled with `var(--ai-gradient)` border-box |
| `.CommentInput-editor` | flex-grow 1, 14px/20px; `.isSubmittingComment &` opacity .5; `.CommentInput-editor-scroll { max-height: calc(45vh - 16px - 2px) }` (JS: 0.45 × innerHeight), content padding-right 16px |
| `.CommentInput-highlight` | 4px (legacy 3px) × `calc(100% + 2px)`, top/left −1px, left radii small; `.hasFocus &` bg `var(--origin-color-border-base-active)` (legacy `rgb(190.2,192.6,227.8)`), transition background 66ms linear |
| `.CommentInput-placeholder` | `top:2px; height:24px`, color `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.45)` / `hsla(0,0%,100%,.45)`) |
| `.CommentInput-button` | `line-height:0; pointer-events:none` until `.active`; arrow padding 4px (legacy svg 24px with 4px padding); `.SendArrowCircle` 16×16 circle bg `var(--origin-color-button-primary-fill-default)`, color base bg, opacity .4 → 1 when active, hover bg `--button-primary-fill-hover` |
| `.CommentInput-loading` | 16×16 ring, 1px border `var(--origin-color-border-brand-default)` (legacy `#aeb1dd`), `border-right-color: #e6e7f2`, `animation: rotate-clockwise 1000ms infinite linear`, margin 0 4px 4px 0 |
| `.CommentInput-bg-gradient` | absolute z −1, centered, height 68px, `width: calc(100% - 22px)`, shown when `.CommentInput-not-empty` or `.Focus-COMMENT_INPUT`; legacy snow `linear-gradient(180deg, rgba(255,255,255,0) -4.79%, #fff 17.12%)`, carbon `… rgba(39,41,45,0) … #27292d`; origin themes `background: none` |

### 3.4 Share dialog & rows (css 179705–181110)

| Element | Value |
|---|---|
| `.Dialog-Share-Thread` | height 636px (not public variant); padding `24px 16px 16px`; `.ContactPicker-container` margin 0 4px width calc(100% − 8px), input padding 0 12px |
| `.Dialog-subheader` | 12px/20px, `padding: 24px 16px 0; margin-bottom: 16px`, color `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.9)`) |
| `.ShareThreadDialog-collaborators-scroll-container` | height 372px (base rule 268px), `padding: 0 32px; margin: 20px -16px 0`; sibling sections mt 16px; simplebar track right 9px |
| `.Dialog-section-header` | 12px/16px weight 600, `top:1px`, mb 8px, color `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.35)`), legacy letter-spacing .06px |
| `.ShareThreadDialog-guest-banner` | 12px/20px, `padding: 4px 8px; margin: 8px -8px 0; radius 4px`, color subdued, bg `var(--origin-color-background-base-subdued)` (snow `#f6f6f6`, carbon `#ececec`) |
| `.ShareThreadDialog-slack-promo` | absolute `right:-16px; bottom:0; left:-16px; z 1`, flex gap 12px, `padding: 12px 32px 12px 28px`, border-top 1px `var(--origin-color-border-base-default)` (`#ededed`), bg base (`#fff` / carbon `#f5f5f5`); icon 28×28 radius 8px bg `#481449`; content 12px/20px, strong 12px/16px 600 mb 4px; actions flex gap 16px, links `var(--origin-color-link-text-primary)` (`#54acdc`); dismiss `top:8px; inset-inline-end:20px` |
| `.Dialog-action-container` | height 52px, margin 0 16px, padding-top 16px, border-top 1px `var(--origin-color-border-base-default)` (`#ededed`) |
| `.Dialog-action` | height 36px; primary bg `var(--origin-color-button-primary-fill-default)` (legacy `#aeb1dd`) color `--button-primary-content-default` (`#fff`), hover `--fill-hover` (+ legacy glow `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)`), active `--fill-active`; disabled `pointer-events:none`, origin opacity .4 (legacy color `rgba(0,0,0,.13)` bg `rgba(0,0,0,.035)`) |
| `.ShareThreadDialog-avatar-stack` | flex, `margin-right:auto; left:-6px; top:2px`; `-unshare-date` 12px/16px 600 ml 4px color accent |
| `.ShareDialog-collaborators-parent` | pointer (`.notSelectable` default); `.HasAlias` rows padding 4px and 40px focus bars |
| `.ShareDialog-collaborators-focus-bar` | absolute left 0, 3×36px, bg `var(--origin-color-background-brand-default)` (`#aeb1dd`); `-focus-highlight` absolute `margin-left:-32px; 36px × 550px`, same bg, opacity .15; only rendered when `.isHighlighted` |
| `.ShareDialog-collaborators` | flex center, padding 8px 0; avatar 20×20; `.Collaborator-details` 12px/16px color `var(--origin-color-text-base-default)` (legacy `rgba(0,0,0,.85)`), flex width 100%; `.Collaborator-name-container` `margin: 0 16px; width/max-width 140px`, name weight 600, ellipsis; `.Collaborator-email-container` column, max-width 240px; `.Collaborator-alias-label` 11px subdued; `.Collaborator-share-status { margin-left:auto }` |
| `.Collaborator-guest-tag` | 10px/12px 600, inline-block, `padding: 2px 4px; margin-left: 4px; height: 16px` (1dppx: padding-left 3px), radius small (legacy 2px); `--bg: var(--origin-purple-60)`, `--fg: var(--origin-purple-0)` (element-level `.Theme-dark` variant sets both to `var(--origin-purple-30)`); legacy `#677eb9` / `#fff` |
| `.Collaborator-Padlock` | padding-right 8px, stroke `rgba(0,0,0,.3)` |
| `.Collaborator-tooltip` | width 220px |
| Slack row | `.ShareDialog-slack-sync-lock` margin-right 4px subdued; `-sync-actions` flex gap 8px ml auto, `.isStopping` opacity .5; `-sync-stop` 12px/16px 600 subdued, no border/bg, focus-visible outline 2px primary offset 2px; preview tooltip width 223px, inner padding `4px 6px 4px 8px`, author/message single-line ellipsis, message color `var(--origin-color-text-light-subdued)`; emoji 1.25em |
| `.ShareDialog-link-spinner` | 16×16, `margin: 0 0 4px 4px`, legacy rotate 1000ms |
| `.ShareThreadDialog-empty-state` | padding 16px; p 12px/20px centered subdued; a link-primary |
| `.ShareCommentConfirmDialog` | padding `24px 32px 16px`; subheader mb 20px pt 24px; scroll container height 320px (264px when `.is-risky-share`), padding-right 32px |
| `.Alert .Risky-share-banner` | 14px/20px, `margin: 0 -16px 16px; padding: 8px 16px`, bg `var(--origin-color-background-base-subdued)` (`#f2f4fa`); `.Confirmation-dialog-formatted-participants` weight 600 |

### 3.5 Sharing tooltip & markers (css 17271, 18089–18240, 29611–30060, 110349–110510)

| Element | Value |
|---|---|
| `.Tooltip-sharing` | `margin-top:-3px`, inner padding 0 |
| `.ThreadSharingTooltip`, `.MessageSharingTooltip` | width 236px, radius 4px, bg `var(--origin-color-tooltip-background-default)` (snow `#46494e`, carbon `#fff`), padding `7px 6px` (`.isShared/.isUnshared` → `5px 13px`); legacy shadow `0 8px 20px 0 rgba(0,0,0,.1), 0 15px 20px 0 rgba(0,0,0,.04)`; `hr` border none + border-top 1px `var(--origin-neutral-60)` (legacy `hsla(0,0%,100%,.1)` / carbon `#ededed`), `margin-top: 7px; margin-bottom: 5px` |
| `-list-header`, `-collaborator-name` | 12px/24px weight 600; header mt −1px, color `var(--origin-color-tooltip-content-subdued)` (legacy `rgba(235,238,242,.5)` / `rgba(24,25,27,.5)`); names color `var(--origin-color-tooltip-content-default)` (`#ebeef2` / `#18191b`), ellipsis |
| `-list` | flex column, mb 8px; `-collaborator` flex row gap 8px width 100%; avatar 16×16 mt 4px; lock margin-right 4px |
| `-publisher` | 12px/20px 600, pb 4px, mt −2px, subdued tooltip color, break-word |
| `.MessageSharingTooltip` | padding 12px; p 12px/16px 600 default tooltip color, mb 4px between |
| `.SlackChannelAvatar` | flex center 100%; `.hasBackground` circle bg `#481449`; svg 16×16 |
| `.ThreadShareMarker` / `.SlackSyncMarker` | `padding: 4px 2rem; margin: 16px 0; flex space-between`; stacked markers mt 20px; before `.MessagePane` mb 24px |
| `-body` | 14px/16px weight 600, margin-right .5rem, color `var(--origin-color-text-base-accent)` (legacy `rgba(0,0,0,.4)` / `hsla(0,0%,100%,.4)`); `.hasLink:hover` / `-show-trashed-message` color `var(--origin-color-link-text-primary)` (`#54acdc`); `.animate` runs `animation: threadShareMarkerAnimation 3s linear forwards; animation-iteration-count: infinite` (css 110441; keyframes 110353: `linear-gradient(90deg, #a87de8 45%, #5cc3fa 55%, #5cc3fa 65%, #a87de8 100%)`, `background-size: 300%`, `background-position` 150% 0 → 0 0, `-webkit-background-clip: text`, transparent text fill) |
| `-datetime` | 12px/16px, letter-spacing .017em, `white-space: pre`, color `var(--origin-color-text-base-subdued)` (legacy `rgba(0,0,0,.5)`) |
| `.SlackSyncMarker-lock` | margin 0 4px 2px 0; channel link underline on hover/focus (1px, offset 1px) |

### 3.6 Footer team button, Team Hub, Slack settings (css 89216–89700, 84178–86600, 86581–87260, 88400–89130, 219755)

| Element | Value |
|---|---|
| `.FooterTeamButton` | relative `left:-12px`, flex, height 28px, radius `var(--origin-radius-button-small)` (legacy 2px), transition box-shadow/background 150ms; `:has(button:hover)` shadow `0 4px 16px 0 rgba(226,138,226,.3), 0 12px 20px 0 rgba(104,212,235,.12)` (carbon bg `#2d2f34`, shadow `1px 1px 10px 0 rgba(216,62,255,.12), -1px -1px 15px 0 rgba(6,136,255,.12)`); inbox-zero variant bg `hsla(0,0%,100%,.08)` blur 2px |
| `-button-label` | 12px/16px 600, mt 2px, gradient text `linear-gradient(109deg, var(--grad-color-1) -11.59%, var(--grad-color-2) 92.9%)` with `--grad-color-*: rgb(0,0,0,.55)` (carbon `.55` white) → hover `#5cc3fa` / `#a87de8`; svg gradient stops same colors (`#addToTeamGradient-sidebar|footer`) |
| buttons | `-manage-team-button { gap:4px; padding: 0 2px 0 12px }` (`.no-add-button` pr 14px); `-add-to-team-button { padding: 0 12px 0 8px }`; `-add-only-button { gap:10px; padding: 0 12px }`; `button::before` extends hit area ±6px vertically |
| tooltips | `-hover-tooltip` max-width 210px (`.wide` 260px), with YourTeamRow inner padding `8px 9px 8px 12px`; YourTeamRow avatars 24px circles overlapping −4px, border `var(--origin-color-border-base-subdued)`; `-launch-tooltip` 226px bg `#46494e` white, shadow `0 2px 8px 0 rgba(0,0,0,.25), 0 4px 16px 0 rgba(226,138,226,.3), 0 12px 20px 0 rgba(104,212,235,.12)` |
| `.ManageTeamScreen` | full height flex column, color `var(--origin-color-text-base-default)`; `.ManageTeamListHighlight` bg `var(--origin-color-fill-active-default)` (legacy `#f3f4f9` / `#3b3e47`), shown in `.Focus-MANAGE_TEAM_LIST`; admin tools section `padding: 35px 16px 18px`, border-bottom 1px subdued; team-name value 14px/20px; error 12px `#e04444`; header container height 32px mt 40px (34px when join requests/admin tools) padding 0 16px; subheader 14px/24px subdued; counts items `flex: 0 0 25%; padding: 4px; margin: -4px`, number 16px/20px, label 14px/24px subdued; filter input 14px/24px weight 600 borderless |
| `.TeamMemberItem` | height 36px, `padding: 10px 16px`, `transition: .5s`; avatar 20×20 top −2px; name 12px/16px 600; email 12px/16px subdued, gap 8px; role 12px/16px subdued (`padding-right: 14px` without dropdown); actions ml 16px top −4px (`.is-self` hidden); badges `-approved/-invited` 10px/12px, `padding: 2px 5px 0`, bg `var(--origin-mail-color-slate-10)` fg slate-90 (dark `#353638` / slate-10); `.mouse &:hover .TeamMemberItem-background` bg `var(--origin-color-fill-active-default)` |
| `.TeamFeaturesScreen` | padding-top 29px; container `padding: 10px 20px 0 35px`; header height 32px; subheader 14px/24px subdued mt 12px (`.reduce-top-margin` 8px); settings container flex column gap 19px margin 45px 0; setting row flex space-between center; content width 350px; h2 16px |
| `.TeamFeaturesScreen-addtoteam-button`, `-new-snippet-button`, `.SlackSettings-connect-button` | 12px 600, legacy uppercase radius 2px; bg `var(--origin-color-button-primary-fill-default)` (`#aeb1dd`), content color `--button-primary-content-default`; padding `13px 12px 10px` (addtoteam, mr 16px) / `7px 12px 5px` (connect) |
| `.SlackSettings` | flex space-between gap 8px, width 100%, mt 16px, `padding: 11px 12px`, border 1px `var(--origin-color-border-base-subdued)` (legacy `rgba(0,0,0,.1)`), radius 4px; `.SlackSettings-connected` column gap 8px; title 14px/16px 600; description 12px/20px subdued; connected-by ml 28px 12px/20px subdued; status dot 6px `var(--origin-color-actions-Draft, #26a28b)`, label 12px 600; menu inner `padding: 4px 0; radius 4px; shadow 0 2px 4px rgba(0,0,0,.1), 0 4px 16px rgba(0,0,0,.1)`, bg elevated; items min-width 136px, height 36px, padding 0 16px, 14px/20px, hover bg `var(--origin-color-background-brand-subdued)` |
| `.SlackDisconnectDialog` | width 340px (max 90vw), padding 16px, radius 4px, shadow `0 8px 32px rgba(0,0,0,.16)`, bg elevated (`#fff` / `#27292d`); content gap 8px; title 14px/16px 600; body 14px/20px; actions right-aligned gap 8px mt 4px; cancel 12px 600 subdued |
| `.TeamPreviewCard` | `padding: 28px; radius 4px; shadow inset 0 0 0 1px rgba(0,0,0,.08), 0 3px 10px rgba(0,0,0,.15)`; bg base (carbon `#363a40`, inset `hsla(0,0%,100%,.08)`); stacked cards mt 12px; body flex space-between gap 12px; info column gap 8px; name 21px/32px 600; members-row gap 12px, avatar stack gap 4px; member-count 16px/24px `rgba(27,27,27,.7)` |


### 3.7 Surfaces & classes added in review (css/page.js refs inline)

**Comment emoji picker** — dialog `THREAD_COMMENT_EMOJI_PICKER` (opened by `:` / AddReactionButton / inline `-add-reaction`; page.js 318722–319160, css 108066–108520). Rendered through the dialog host with overlay class `ThreadCommentEmojiPickerOverlay` (`.Overlay-backdrop` transparent).

```
.ThreadCommentEmojiPickerFocusRegion[aria-label="Add reaction"]   fixed inset 0, z 20, pointer-events none (children auto)
└─ .ThreadCommentEmojiPicker            fixed, flex column, width 342px, radius var(--origin-radius-large), bg elevated (#fff / #27292d),
   │                                    border 1px var(--origin-color-border-base-default), shadow var(--origin-elevation-base-high)
   │                                    (legacy: no border, shadow 0 4px 16px rgba(0,0,0,.18)); anchored to anchorRect/getAnchorRect of the action button
   ├─ .ThreadCommentEmojiPickerInput    padding 12px 16px, border-bottom 1px base-default; :focus-within::after 2px brand bar (margin 0 8px, bottom −1px)
   │   └─ input[placeholder="Search"]   14px/20px top 3px, borderless, color text-default, placeholder subdued (legacy rgba(0,0,0,.55))
   ├─ .ThreadCommentEmojiPickerCatalog[.isSearching]   flex 1, min-height 0, max-height 304px, padding 0 16px 8px (searching: pt 8px), overflow-y auto, scrollbar hidden
   │   ├─ section > .section-header (sticky top 0, z 1, padding 8px 0, bg #fff) > span {title}
   │   │   └─ .ThreadCommentEmojiPickerGrid   grid, repeat(9, 1fr); virtualised rows ("visible" / "buffered" queues)
   │   │       └─ button.ThreadCommentEmojiPickerGridItem[.selected][aria-label]   36px high, font 24px, radius var(--origin-radius-button-small),
   │   │              scroll-margin-top 36px; .selected bg var(--origin-color-button-tertiary-fill-active) (legacy hsl(220,45%,97%) / #464b53);
   │   │              img 24×24 contain; fallback span.ThreadCommentEmojiPickerGridItem-shortcode 11px/12px 400 top 3px break-all
   │   └─ .empty "No emoji found"
   ├─ .ThreadCommentEmojiPickerPreview   hovered/selected: span.emoji + .details > .name (formatShortcodeAsName) + .shortcodes (":a: :b:");
   │                                    empty: 👍 (thumbs_up in current skin tone) + span.empty "Add reaction" + EmojiPickerSkinToneSelector
   └─ .ThreadCommentEmojiPickerCategories   flex, padding 0 16px, border-bottom 1px (rgba(0,0,0,.1) / origin base-default)
       └─ button.category[.selected][aria-current][aria-label=title]   flex 1, height 36px, color var(--origin-color-icon-base-default) (legacy rgba(0,0,0,.35)),
              hover icon-base-hover; .selected color var(--origin-color-text-brand-default) + ::after 2px underline var(--origin-color-border-brand-default) (legacy rgb(190.2,192.6,227.8))
```

Behavior: catalog = `emoji.getPickerCatalog({skinTone, customEmoji})` sections (ids include `frequentlyUsed` "Frequently Used" and `custom` team emoji via `useTeamCustomEmoji(teamId, !isPublicAccount, {loadCatalog: true})`); search merges `customEmojiCatalog.match(q, custom, 45)` with `emoji.searchEmojis(q, {limit: 45, skinTone})`, capped at 45. Keys inside the picker: `←`/`→` move ±1 (wraps), `↑`/`↓` move one row (9), `enter` reacts with the selected item (`onReact`), `esc` closes (closes the skin-tone popover first if open). Picking a skin-tone-capable emoji while `emojiSkinTone` is unset shows hint `EMOJI_SETTINGS` and stores `emojiSkinTone = "NONE"`. Strings: "Search", "No emoji found", "Add reaction", "Frequently Used".

**Other classes missed by the first pass** (all verified in `web_style.page.css`; "CSS-only" = no `className` render site in page.js in this build):

| Class | Role / CSS |
|---|---|
| `.CommentInput-guest-email-indicator[.isIpad]` | public web only (page.js 327978): "Commenting as {guest email}"; absolute bottom 0, height 25px (iPad 30px), padding-top 7px, pl 10px, width `calc(100% - 10px)`, 12px/12px `rgba(0,0,0,.4)`, bg `#fff`, centered |
| `.CommentInput-input-field` | CSS-only: plain `<input>` fallback inside the form (flex-grow 1, no border, same font stack as `-editor`) |
| `.ShareThreadDialog-copy-link-keycode` | KeyCode ("Create Link"/"Copy Link" ⌘ S) inside the copy-link button tooltip, `margin-bottom: 4px` (page.js 382079) |
| `.ShareThreadDialog-slack-promo-icon`, `.ShareThreadDialog-slack-promo-content` | 28×28 radius 8px bg `#481449` Slack mark; content block 12px/20px with `strong` 12px/16px 600 mb 4px (see 3.4) |
| `.ShareDialog-slack-thread-preview-tooltip`, `.ShareDialog-slack-thread-preview-author`, `.ShareDialog-slack-thread-preview-message`, `.ShareDialog-slack-thread-preview-emoji` | Slack-channel row hover preview: tooltip width 223px, inner padding `4px 6px 4px 8px`; author and message `display:block` single-line ellipsis; message color `var(--origin-color-text-light-subdued)` (legacy `hsla(0,0%,100%,.75)`); emoji img `1.25em` contain, `vertical-align: text-bottom` |
| `.Share-thread-confirmation` | wrapper of the share `ConfirmAction` body (risky banner + copy); `.Alert & { margin-right: -8px }` (page.js 381686) |
| `.ThreadSharingTooltip-details p` | CSS-only: 12px/16px 600 top 1px, color `#ebeef2` (carbon `#18191b`); legacy letter-spacing .06px |
| `.ThreadSharingTooltip-collaborator-avatar`, `.ThreadSharingTooltip-collaborator-details`, `.ThreadSharingTooltip-collaborator-lock` | avatar 16×16 `align-self: flex-start; margin-top: 4px`; details `min-width: 0; flex: 1`; lock inline-flex `margin-right: 4px`, stroke `#ebeef2` (carbon `#18191b`, origin `var(--origin-color-fallback, rgb(235,238,242))`) |
| `.ThreadComment-slack-source-lock` | inline-flex, `margin: 0 2px 2px 4px`, stroke `rgba(0,0,0,.5)` |
| `.ThreadCommentSkeleton-avatar` / `-from` / `-bubble` | `.loading-animation` placeholders; rendered as `div.ThreadComment.hasHeader.isLast.ThreadCommentSkeleton` while comments load |
| `.FooterTeamButton-launch-tooltip`, `.FooterTeamButton-launch-tooltip-header`, `.FooterTeamButton-launch-tooltip-body`, `.FooterTeamButton-launch-tooltip-close` | CSS-only in this build: width 226px, bg `#46494e`, white, padding `8px 9px 8px 12px`, radius 4px, shadow `0 2px 8px 0 rgba(0,0,0,.25), 0 4px 16px 0 rgba(226,138,226,.3), 0 12px 20px 0 rgba(104,212,235,.12)`, pointer; header 12px/16px 600 mb 8px; body 12px/20px 400 `text-wrap: pretty`; close 20px box, svg 11px, fill `#fff` opacity .3 → .5 hover (150ms) |
| `.YourTeamRow` / `-avatar-container` / `-avatar-image` / `-count` | flex gap 4px mb 8px line-height 0; avatar container 24×24 circle, overflow hidden, border 1px `var(--origin-color-border-base-subdued)` (legacy `#45494e` / carbon `#f5f5f5`), `:not(:first-child) { margin-left: -4px }`; image absolute 100% cover; initials `text` fill `rgba(0,0,0,.8)`; count 12px (page.js 300250–300266) |
| `.TeamHubTabBar[.remove-border]` | height 24px, max-width 722px, width 100%, flex gap 24px, mt 24px, pl 35px, border-bottom 1px subdued (`rgba(0,0,0,.08)`); `.remove-border` drops it (the only variant rendered, page.js 429454) |
| `.TeamHubTabBar-TabItem[.selected][.focused]` | button, height 21px, 12px/12px 400 top 3px, pointer, color accent (`rgba(0,0,0,.4)` / `hsla(0,0%,100%,.4)`); `:not(.selected):hover` subdued (`.55`); `.focused` subdued (`.65`); `.selected` text-default (`.8`) and shows `span.selection-bar` (absolute bottom 0, width 100%, `border-bottom: 2px solid var(--origin-color-border-selected-active)`, legacy 1px `rgba(0,0,0,.8)`); `.selected.focused .selection-bar` legacy `#a0a4d9`, bottom −0.5px. Activate with click / `enter` / space; focus region per tab |
| `.TeamHubTab-content` / `-external-icon` | flex center gap 4px; external icon 12px, legacy fills `currentcolor` |
| `.TeamHub-NewBadge` | MigratedTag legacy: 10px/12px 600 uppercase inline, `padding: 4px 5px 2px`, radius 2px, color `rgba(0,0,0,.9)`, bg `linear-gradient(273.81deg, #d9e3ff 0%, #ffe8ff 100%)` |
| `.TeamHubContainer-close` / `-close-icon` | absolute `top: 24px; left: 2rem` (+ `var(--native-tabbar-height)` on native Electron), shadow `0 0 6px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1)` |
| `.TeamNameHeader` (+ `-title-container`, `-title-text`, `-title`, `-title-manage-icon`) | hub header above the tab bar (page.js 429205–429262): flex space-between center, max-width 722px, `padding: 31px 20px 0 35px`, gap 12px; `-title-container` flex-shrink 1 overflow hidden; `-title-text` 21px/32px 400 letter-spacing .2px nowrap ellipsis, color text-default (`rgba(0,0,0,.9)`), HoverTrigger tooltip = full team name; `-title-manage-icon` `display:none; float:right` → block on header hover, inner `.manage-team-button-clickable` (`margin: 2px; padding: 8px 10px 4px`, icon hover color) tooltip "Manage Team" → `OpenAdminPageAction({destination: "team"})`; right side `button.TeamFeaturesScreen-addtoteam-button` (`tabIndex +2`): "Talk to Sales" on Security/BulkRefer tabs for admins, else "Add to Team"/"Create Team" when `billing.canInviteToTeam` |
| `.TeamFeaturesScreen-setting-new-badge` | legacy "Beta" tag inside `h2` (page.js 299719): 10px/12px 600 uppercase inline-block, `padding: 3px 4px 1px`, radius 2px, color `rgba(0,0,0,.75)`, bg `linear-gradient(274deg, #d9e3ff 0%, #ffe8ff 100%)`, ml 4px top −1px |
| `.TeamFeaturesScreen-addtoteam-container` | wrapper for the header button (`flex-shrink: 0` inside `.TeamNameHeader`) |
| `.TeamMemberItem-Tooltip` | `max-width: 220px`; SCIM "This member is provisioned through SCIM…" (placement left, offset `0 10`) and the disabled-role-dropdown explanation (placement right, offset `0 -10`) |
| `.ManageTeamScreen-header-count` | "(N)" span after "Team Members" / "Pending Team Join Requests"; color accent (`rgba(0,0,0,.4)`) |
| `.ManageTeam-loading-button[.isLoading]` | wraps Approve/Deny/Add buttons (page.js 297836): relative; `.isLoading button { visibility: hidden }` + absolutely centered `.spinner-container`; `button:disabled` opacity .5, no pointer events |
| `.ManageTeamScreen-join-request-row`, `.ManageTeamScreen-join-request-avatar`, `.ManageTeamScreen-join-request-email`, `.ManageTeamScreen-join-request-approve`, `.ManageTeamScreen-join-request-deny`, `.ManageTeam-join-request-deny` | pending join-request rows; `.ManageTeamScreen.hasAdminConsole` restyles the deny button |
| `.ManageTeamScreen-remove-confirmation-email` / `-join-request-confirmation-email` | email link inside the confirm alerts, color `var(--origin-color-link-text-primary)` (legacy `#36a0da`) |
| `.TeamActivityTable-header-tooltip` | `.Tooltip&` max-width 292px, `.Tooltip-inner` `white-space: normal` |
| `.TeamActivityTable-actions` | header right slot (`margin-left: auto; align-self: center; padding-right: 8px`) holding "Download CSV" |
| `.TeamActivityTable-avatar` | 20×20, `margin-top: -2.5px` in the name cell; `-email-cell` flex center gap 8px, `-email-text` flex 1 |
| `.TeamActivityTable-column-label` | 14px/24px 400, top .5px (text inside the sort button) |
| `.TeamActivityTable-icon` | platform icons; `[fill*=red]`/`[stroke*=red]` → `var(--origin-color-icon-base-default)` (legacy `rgba(0,0,0,.55)`) |
| `.JoinTeamScreen` | full-height flex column, `padding: 40px 16px`, 14px/16px text-default (page.js 428590–428735). Children: `h2.TeamHubSubheader` "Join an existing team", `p.JoinTeamText` (mt 16px) ×2, SimpleBar `.JoinableTeamsWrapper > .JoinableTeamsContainer` of `TeamPreviewCard`s, `.JoinTeamFooter` (`margin: 32px auto`, centered 14px subdued) "Prefer to start your own team? " + `a.JoinTeamGradientLink[role=button]` "Create Team" (gradient text `linear-gradient(90deg, #b38beb, #f991f9)`). Pending-request variant: `.PendingJoinRequest-content/-intro/-thanks/-admins-section/-admins-label/-admins-list/-admin-row/-admin-avatar/-admin-name/-admin-email` ("You've requested to join {team}.", "Thanks! Your request has been sent to the team for approval.", "Team Admins"). Blocked-create variant: "You have a pending request" / "A team can't be created while you have a pending request to join {team}." / "Please contact your team for approval." + `button.JoinTeamButton` "View request" (12px 600, legacy uppercase, `padding: 13px 12px 10px`, height 27px, mt 24px, radius 2px, bg `#aeb1dd`) |
| `.TeamInviteWidgetNudge` (+ `-card`, `-scroll`, `-scroll-content`, `-illustration`, `-copy`, `-title`, `-description`, `-actions`, `-dismiss`) | sidebar widget nudge (page.js 426365–426405): `section.-card[aria-label=title]` radius 8px, shadow `0 6px 30px 2px rgba(0,0,0,.04), 0 6px 30px 2px rgba(0,0,0,.2)`, bg base, max-height `calc(100vh - 200px)`; SimpleBar `-scroll` with `-scroll-content` column row-gap 12px; `-illustration` aspect-ratio 276/200, cover, `team-invite-widget-illustration[-carbon].png`; `-copy` `padding: 0 20px` row-gap 4px; `h2.-title` 12px/20px 600, `p.-description` 12px/20px 400, both text-default (`rgba(0,0,0,.8)`), `text-wrap: pretty`; `-actions` `padding: 0 20px 16px` with full-width primary button; `-dismiss` 12×12 absolute top/right 16px z 2 (aria "Dismiss"). Defaults: title "Add your team and move faster", CTA "Invite teammates"; suppression `{maxShowings: 2, cooldownDays: 21}` over `{lastCompletedAt, lastNudgedAt, firstNudgedAt, dismissCount}`; suggestions via portal `referralSuggestions.getReferralSuggestions(["invite"])` |
| `.TeammateCard` (+ `-avatar`, `-name`, `-remove`) | BulkRefer "Your team" chips: flex center gap 8px, `padding: 3px 10px`, border 1px subdued (`#e6e8f0` / `#48494d`), radius 4px, overflow hidden; avatar 20×20; name 14px/24px text-default ellipsis; remove 16×16 radius 2px icon button (hover icon-base-hover) |
| `.BulkReferTeamsInvite` (+ `-backdrop`, `-container`, `-header`, `-content`, `-email`, `-action-container`, `-action`) | centered modal: absolute inset 0 (top = `--native-tabbar-height` on native), `-backdrop` `rgba(0,0,0,.5)`; `-container` 450px, bg `#fff`, radius 4px, `padding: 0 16px`, shadow `0 8px 20px rgba(0,0,0,.1), 0 15px 20px rgba(0,0,0,.04)`, color `rgba(0,0,0,.9)`; `-header` 14px/20px 600 pt 12px mb 8px; `-content p` 14px/20px mb 20px (last 18px); `-email` 600; `-action-container` height 28px `margin: 9px 0 21px; padding: 0 11px` flex-end; `-action` 14px |
| `.BulkReferScreen-referral-incentive` | CSS-only: pl 16px mt 24px, span 12px |
| `.BulkReferContactInput-contact-selector` | suggestions dropdown under the input: `display: table; position: absolute; left: 0; top: 100%; width: 100%; margin: 4px 0 0; padding: 0; radius 0 0 4px 4px; bg #fff` |
| `.BulkReferController` | CSS-only layout host (`.MainContainer.has-attachment-preview &` offset) |
| `.InviteButtonLinkReset[.linkButtonHovered]` / `.InviteDialogLink-spinner` | `.BulkReferScreen` link row "Copy team join link" / "Copy referral link" (page.js 338028–338065); reset icon button (aria "Reset team invite link", tooltip "Reset the link for your team", shown only with `members.approve` permission and online), spinner while `inviteTeamLinkLoading` |
| `.InviteDialog[.tight]`, `.Invite-dialog`, `.InviteDialogSubheader` | CSS-only remnants of the legacy invite dialog (`Dialog-action.Invite-dialog`), superseded by BulkReferScreen |
| `.InvitePrompt-Detail` / `-Button` / `-Dismiss` | inside `.ReadStatusDetail-InvitePrompt` (read-status popover, page.js 316500): "Want to see read statuses on messages from your team?" / "…from more of your team?" + "Add to Team" button + close |
| `.TeamReplyFooter[.large][.fullWidth]` / `-separator` | `.MessageFooterHint` team reply indicators (page.js 321990): scheduled replies • visible drafts; `.large` (`max-width: 70%; width: auto`) when READ_STATUSES also shown; separator "•" `margin: 0 4px` color accent (`rgba(0,0,0,.2)`) |
| `.Shared-draft-team-view-container`, `.Shared-draft-team-view-header`, `.Shared-draft-team-view-collapsed-header` | teammate's view of a shared draft in the thread pane (`SharedDraftTeamView`, `#shared-draft-team-view-{draftId}`, page.js 318216): header flex center with `.MessagePane-datetime` (ml 8px, date = `sharing.sharedAt` while shared) and optional sensitivity shield (ml 12px); collapsed header flex 1 nowrap, inner `.ComposeForm-collapsed-header-text` ellipsis |
| `.Shared-split-tooltip` | 226×169 tethered tooltip under `.Split-inbox-shared` (page.js 354876): "Shared Split Inbox" + "See all shared conversations in one place, and respond faster to @mentions. Customize in Split …" + learn-more link; inner padding 0 |
| `.SharedLinkRedirect`, `.RedirectToPublicThread`, `.PublicSharedThreadDialog` | public-web guest routes/dialog (height 100%) |
| `.SlackDisconnectDialog-title` / `-body` / `-actions` / `-cancel` / `-confirm`, `.SlackSettings-status-dot` / `-status-label` / `-status-caret` | as given in 2.5 / 3.6 (dot 6px circle `var(--origin-color-actions-Draft, #26a28b)`) |
| `.ManageTeamScreen-counts-item-number` / `-label`, `.ManageTeamScreen-team-name-*`, `.TeamPreviewCard-*`, `.BulkReferItem-*`, `.BulkReferSection-*`, `.TeamMemberItem-*`, `.TeamActivityTable-*` | already covered by the shorthand `-suffix` notation in 2.4 / 3.6 |

## 4. Behavior & interactions

### 4.1 Keyboard shortcuts (page.js 389255–389300 shortcut list; 431424; 319586; 381776)

| Action | Key | Region / notes |
|---|---|---|
| Share Conversation | `mod+s` | thread list / thread pane regions; command id `SHARE_CONVERSATION`, score 1.4; `showIf`: exactly 1 actionable thread, multiplayer enabled, not a draft, and (never shared ∨ shared ∨ unshared-by-me). Opens `SHARE_THREAD` dialog and shows hint tooltip "Hit ⌘ S again to copy a link to this conversation!" |
| Copy Link to Shared Conversation | `mod+s` then `mod+s` | command `COPY_SHAREABLE_CONVERSATION_LINK` (`doNotBindKeys`); implemented as `inRegion(DIALOG).shortcut("mod+s")` inside the share dialog. Aliases: "Copy Thread Link", "Copy Message Link", "Create Link to Shared Conversation", "Create Thread Link", "Create Message Link" |
| Comment | `m`, `mod+shift+m`, `mod+alt+m` | command `COMPOSE_COMMENT` title "Comment" (alias "Team Comment"). Thread pane binds `["m", "mod+shift+m", "mod+alt+m", ...registryKeys]` (page.js 326088); the compose form binds only `["mod+shift+m", "mod+alt+m"]` (page.js 281426) so plain `m` stays typeable there. Focuses comment input (`FocusCommentInput`; refused for snippets and unshared drafts) |
| Comment Emoji Reaction | `:` | command `ADD_REACTION` (`doNotBindKeys`, region THREAD_MESSAGES, focused comment) → opens `THREAD_COMMENT_EMOJI_PICKER` anchored to the action button |
| Delete Comment | `mod+backspace` | command `DELETE_COMMENT` (aliases "Discard Comment", "Trash Comment"); only for own comments |
| Send Comment | `mod+enter` | inside comment editor; tooltip on send button shows KeyCode "Send Comment" ⌘ enter |
| Close comment input | `esc` | `onClose` → focus returns to thread |
| Discard comment draft | `mod+shift+,` or `mod+shift+.` | `isDiscardShortcutPressed` (page.js 138862) = `_isKeyWithStrictModifiers` with `key: ","` or `"."`, `shiftKey: true`, `metaKey` on macOS / `ctrlKey` elsewhere (no other modifiers). Clears draft, toast "Comment discarded." with Undo (`z`) that re-focuses input with recovered body |
| In share dialog | `↑/↓` move highlight across rows (`#Collaborator-N`, scrollIntoViewIfNeeded; wraps; scrolling near end loads +50 rows), `enter` toggles checkbox / "Stop syncing", `tab`/`shift+tab` leaves list, `mod+enter` = Share, `mod+s` = copy link, `esc` closes only if contact input is empty |
| Dialog tabIndex order | contact input → list (1) → Stop sharing (2) → Copy link (3) → Share (4) → "Learn more »" (5) |

### 4.2 Thread sharing state machine (page.js 244410–244470, 245180–245222)

| Predicate | Definition |
|---|---|
| `getContainerSharingData()` | `container.sharing` = `{ by, accessRole: "writer"\|"reader", sharedAt, unsharedAt?, name? }` |
| `isShared()` | `sharing.sharedAt && !unsharedAt` |
| `isUnshared()` | `!!sharing.unsharedAt` |
| `hasEverBeenShared()` | `container.link \|\| isShared() \|\| isUnshared()` |
| `getThreadPublisher()` | `sharing.by` |
| `isSharedByMe()` | publisher is one of my addresses **and** `accessRole === "writer"` |
| `getThreadTeammates()` | thread To/Cc (not Bcc; for drafts the live compose To/Cc) that are team members, team aliases, or me, minus publisher (optionally minus self) |
| `getThreadCollaborators()` | `container.participants[].email` minus publisher/self (only if ever shared) |
| `getSharedWithParticipants()` | participants with `origin !== "slack"` |
| `getSharedWithSlackChannels()` | `container.slackSync[]` where `!stoppedAt` (only if flag SLACK_INTEGRATION) |
| `getContainerTeamId()` | `path.split("/")[1]` (path = `teams/{teamId}/containers/{containerId}`) |

Share dialog button matrix: never shared → "Share" (+ "Create link"); shared → "Add Participants" (disabled until a new row is checked), "Copy link", tertiary "Stop sharing" (only when shared by me); unshared by me → avatar stack + "Sharing stopped {date}", "Share" re-shares. Risky share (`SharedThreads.isThreadRisky` — thread contains messages the publisher did not receive, or messages newer than `unsharedAt`) adds the risky banner to confirmations.

### 4.3 Share flow actions

| Action | Behavior |
|---|---|
| `ShareThreadAction(thread, participantsToAdd, location, metrics)` | needs team id; optimistic modifier `SHARE_THREAD` with `sharing = {by: me, accessRole:"writer", sharedAt: now}` then `containers.share`; toast "Conversation shared."; may show invite-guest nudge for non-teammate emails; failure alert "Something went wrong. Please try again. / Please contact us at hello@superhuman.com if the problem persists." (title "Sorry!") |
| Confirm before sharing | `ConfirmAction` title "Share conversation?" / "Share draft & conversation?" / "Share conversation and copy link?"; body "By sharing this conversation, all messages and comments visible to you will be shared to {A, B & C}." (risky) or "A live view of this conversation, including emails and comments, will be visible to anyone you share this conversation with, including {names}."; copy-link variant "Anybody with the link will be able to see every message and comment you see in this thread." + "Copying this link will also share this conversation with {names}."; >6 names → first 5 + "N more"; ok "Share" / "Share & copy link", cancel "Cancel". Skipped for demo accounts or when thread already shared and not risky |
| `UnshareThreadAction(thread, source)` | requires `accessRole === "writer"`; modifier `UNSHARE_THREAD {path, unsharedAt}` → `containers.unshare`; toast "Sharing stopped." or "Stopped sharing draft and conversation." Confirm: "Stop sharing this conversation?" body "Participants who have viewed this conversation can still access past messages and comments." + "All shared drafts will stop being shared. Future messages will not be shared."; draft variant "Stop sharing this draft & conversation?" / "Added participants will lose access to the shared draft and any comments. Future messages will not be shared."; ok "Stop sharing" |
| `CopySharedThreadLinkAction(thread, source, draft?)` | if no `container.link`: sets `copySharedThreadLinkIsPending`, offline → alert "You cannot create share conversation links while offline." ; calls `containers.share {threadId, sharerName}` (or `drafts.share` for draft threads) → `{link, container}`, commits `UPDATE_CONTAINER_DATA`; then `CopyAction(link, "Conversation link copied to clipboard.")`; may show Slack tip hint "Tip: Share this live conversation in Slack and sync comments. ⌘ K → Copy link to Shared Conversation". Errors: "Conversation is already shared" alert; "Conversation link could not be created." (title "Something went wrong", actions Retry / Cancel). Drafts with provider attachments must be shared first (`WatchForSharedLinkAction`) |
| `ShareDraftAction(thread, draft, participants, metrics)` | toggles draft share status (`team-mine`); opens `SHARE_DRAFT` dialog when thread not shared and no participants; toasts "Draft shared." / "Draft and conversation shared." / "Stopped sharing draft." (Undo `z` when applicable) |
| Dialog missing thread | `HideDialog` + alert "Conversation is no longer available. Please try again." (title "Cannot share conversation") |
| Slack stop sync | `slackService.stop(containerId, channelId)` then `UPDATE_CONTAINER_DATA` refresh; error toast "Sorry! Failed to stop syncing with Slack." |

### 4.4 Comment input behavior (page.js 327180–328900)

| Aspect | Behavior |
|---|---|
| Visibility | Hidden entirely when `!canUseMultiplayerFeatures()`. Setting `hasHiddenCommentInputDesktop` collapses it (`.isHidden`) on **unshared** threads; hovering the 36px zone at the window bottom reveals it (`.isHoveringOverHiddenInput`). Collapsed peek height 41px; active state pins to `bottom:0` and lifts 16px |
| Placeholder | shared: "Comment and @mention anyone"; not shared: "@mention anyone and share conversation" |
| Draft persistence | `viewState.commentDrafts[threadId] = {body, selectedQuote, recoveredDraft, highlightSendTooltip}` + localStorage `"{email}:commentDrafts:{threadId}"` |
| Quote | `FocusCommentInput({selection})` inserts `QuotedSelection` blockquote; `-`/`=` shift a natural-language date token when the editor has one |
| Tray copy | no recipients: "This comment will be visible to anyone you share this conversation with{ and synced in #a, #b / in Private channel}."; unshared + mentions: "Sending a comment will also share all past and future messages in this conversation with {A, B & C}."; otherwise "Comment visible to {names…}" (guest web view: "This comment will be sent to: "), max 24 names (public 12, ≤499px 4) then `and N more…` (click opens share dialog). Guest names use `.CommentInput-tray-to-guest` with tooltip "Teammates added can view / and comment in the conversation" (public) |
| Submit (`mod+enter` / arrow) | ignored if body empty or submitting. If thread not shared: when mentions or teammates exist → `SHARE_COMMENT_CONFIRM` dialog (header "Comment & Share Conversation", sections "People mentioned" / "Who has access", button "Share", toast "Conversation shared and comment sent."); else `ConfirmAction` "Comment and share conversation?" / "A live view of this conversation, including emails and comments, will be visible to anyone you share this conversation with." ok "Confirm". Then `WriteCommentAction`; sanitizer error → error toast and body replaced with sanitized HTML; success → `FocusMessage(commentId, {animate, scrollToBottom})`; failure toast "Sorry! Failed to post comment." / "Sorry! Comment failed to post." |
| `WriteCommentAction` | optimistic comment `{id: "cmt_…", body, clientCreatedAt: now+1ms, contentType: "text/superhuman-comment-v1"}`, sharing `{by: me, accessRole: "writer", sharedAt, name}`; mentions `[{email, fullName}]`; metrics `{commentBodyLength, isSayHiNudge, participantAddSources}` |
| "Say hi" nudge | first-time joiner thread (`data#superhuman-joiner`) pre-fills "Hey everyone! Excited to join you in Superhuman!" or "Welcome to the team @Name!" and auto-shares with all teammates (`.hasCommentNudge` gradient border; header "Say hi to your team") |
| Guest education (web) | two-step tooltip "Comment here to collaborate with your teammates." (Next) → "Your comment will be seen by the people listed here. To loop a teammate in, just @mention them!" (Done), footer "1 of 2" |

### 4.5 Comment rendering rules (page.js 247685–247772, 319444–319790)

| Rule | Detail |
|---|---|
| Header grouping | `shouldDisplayHeader` true when previous comment has a different `sharing.by`, Slack source changed, an edit breaks the group, the pair straddles `sharing.sharedAt`, pending→non-pending transition, or gap > 5 minutes |
| Hidden pending comments | comments newer than the thread's latest email by another author are deferred (only my own pending show) |
| Hover | bubble hover after `TOOLTIP_HOVER` sets `threadPane.hoveredMessageId`; reveals `.ThreadComment-actions` |
| Quick reactions | `jQ = ["check_mark_button","eyes","folded_hands","purple_heart"]`; tooltip "React with :shortcode:"; clicking toggles (`emoji.react` / `emoji.unreact`) |
| Add reaction tooltip | KeyCode "Add reaction" `:` + "Reactions can only be seen by teammates and people with a link to this shared conversation." |
| Reaction chip tooltip | "{You, Alice & Bob} reacted with :emoji:" (first names, full name on collision; "You" first-person) |
| Delete | own comments only; tooltip KeyCode "Delete Comment" ⌘ ⌫; confirm title "Delete comment", body "Are you sure you want to delete this comment? This cannot be undone.", ok "Delete"; action `comments.discard`; failure "Sorry! Failed to discard comment." |
| Slack source chip | label "in #chan" or "in 🔒 Private channel"; tooltip/`aria` "Open in #chan" / "Open in Slack"; links to `permalinkUrl` |
| Custom emoji | `useTeamCustomEmoji(teamId)` resolves `:shortcode:` → image via `emoji.custom.list` |

### 4.6 Slack settings & markers

Connect: `slack.config` → `{clientId, botScopes}`; open `https://slack.com/oauth/v2/authorize?client_id&scope&redirect_uri&state`; exchange via `slack.connect {code, redirectUri, entryPoint?}` → `{slackTeamId}`; cancelled OAuth stores localStorage `"{email}:slackAccessRequested"="true"` and shows "Waiting on admin approval? Ask your Slack admin to approve your request. Once approved, return here to connect." Connected card reads `teamData[teamId].slackConnections[]` (`status:"connected"`, `slackTeamId`, `connectedByEmail`, `connectedAt`). Menu: "Manage" → `https://api.slack.com/apps`; "Disconnect" → `SlackDisconnectDialog` → `slack.disconnect {slackTeamId}`. Escape closes menu/dialog (window-level keydown capture).

`SlackSyncMarker` variants: `started` "Syncing to #chan started by {name}" (date `startedAt`), `stopped` "Stopped syncing to #chan" (`stoppedAt`), `commentsStopped` "Stopped syncing comments to #chan" (`commentsStoppedAt`). Channel link = `threadUrl` or `https://slack.com/archives/{channelId}/p{threadTs without "."}`. Private channel (`isPrivate || !channelName`) renders lock + "Private channel".

### 4.7 Team Hub & footer

| Surface | Behavior |
|---|---|
| FooterTeamButton | loading spinner while members `null`; no team → "Join Team" (joinable teams exist and not bundle customer → `LaunchJoinTeamAction`) else "Create Team" (`ShowInviteDialog`); on team but cannot manage → "Add to Team"; otherwise team name (`settings teams/name ?? teamNameFtue ?? "My Team"`, truncated to bar width) + add-to-team icon; members < 90 days old (`7776e6` ms) see "Add to Team" label instead. Tooltip: YourTeamRow + "Explore team features[, add your closest collaborators,] and {manage\|see} your team[ on Superhuman]." |
| TeamHubContainer | screens: ManageTeam, TeamActivity, AdminToolsFeatures, TeamFeatures, TeamSecurity, BulkRefer (Create/Add to Team), TalkToSales, JoinTeam. Close button `tabIndex 100` (tooltip KeyCode "Close" `esc`, `CloseTeamHubAction`); then `TeamNameHeader` (`tabIndex 101`, team name 21px + hover gear "Manage Team" + right-hand "Add to Team" / "Talk to Sales" button) and `.TeamHubTabBar.remove-border`; focus region `TEAM_HUB`; one-time alert (localStorage `shownCustomTeamNameAlert`) "Customize your team name 🎉" with "Edit team name" / "Maybe later". **Tab order** (page.js 429455–429545, each conditional): "Team Features" (admin-tools variant: `canSeeAdminToolsFeatures() && !isSingleton()`) → "Join Team" (singleton with `joinableTeams`, not bundle) → "Team Features" (`canSeeTeamFeaturesScreen`, shown when not admin-console admin) → "Manage Team" (admin console + team admin) / "Team Members" (`canSeeManageTeamScreen`) → "Activity" (`canSeeTeamActivity`) → "Create Team" (singleton) / "Add to Team" → "Security" (+ `TeamHub-NewBadge` "New") → "Billing" (external icon, admin page) → "Talk to Sales" (external icon). Metrics tab ids: `manage_team`, `activity`, `admin_tools_features`, `create_team`/`add_to_team`, `team_features`, `security`, `talk_to_sales`, `join_team`. Command palette entries: "View Team Members (N)" (alias "My Team", score .7), "Manage Team", "Team Activity" (alias "Admin Activity"), "Team Features Toggles" (alias "Admin Team Features"), "Security", "Team Features" (aliases "Team Settings", "Settings"), "Copy Team Join Link" (alias "Copy Add to Team Link", score 1.29). AdminToolsFeatures screen (`.AdminTeamFeaturesScreen`, page.js 427640–427780): h1 team name ?? "My Team" + "Manage Team" button, "Manage the features available to your team.", toggle groups AI ("Superhuman AI", "Ask AI", "MCP Server Access"), Branding ("\"Sent with Superhuman\""), Collaboration ("Shared Conversations & Team Comments" — "Allow team members to share email threads with teammates and leave private, inline comments.", "Comment Audit Log" with sub-option "Send comment audit logs to" email, "Team Knowledge Base Contributions"), … |
| ManageTeamScreen | admins (`canSetTeamName`) edit team name (input `maxLength: 40` = `cR.Q$r` → `pg = 40`, page.js 127925 / 297383; validation "Name cannot be empty", "Name must be 40 characters or fewer", "Name cannot contain emojis" (tested after stripping `[0-9*#]`); Save/Edit); join requests Approve/Deny with confirmation; counts chips filter by role `admin`/`member`/`invited` (+ "Unused seat(s)"); filter placeholder "Filter by name, email, or domain"; empty "{query} is not yet on your team." + "Invite them to join »"; role dropdown Admin/Member → `members.modify`; actions menu "Remove from team" → `members.remove` (SCIM tooltip "This member is provisioned through SCIM. Remove them from your identity provider instead."); invited rows actions menu (page.js 297607): index 0 = "Remind to accept invite", index 1 = "Cancel invitation" (`RoleDropdown-item-error-title`, `teams.uninvite`). Role dropdown subtitles: "Admins can add members to the team and change billing settings." / "Members can add other members to the team." (or "Members have unlimited access to Superhuman.") / "Can add members to the team". Confirmations: remove — title "Remove from your team", body "{email} will instantly lose access to your team. Your next invoice will be prorated." (Remove / Cancel); approve — "{email} will join your team and [you will ]gain access to team features like Shared Conversations, Team Comments, Team Snippets, and more." + billing line; deny — "Deny the team join request from {email}?" + "This person won't join your team and you won't get access to powerful team features." / "…or get access to powerful team features." (email rendered via `.ManageTeamScreen-join-request-confirmation-email` / `-remove-confirmation-email`). Header counts render as `h2.TeamHubSubheader > span.ManageTeamScreen-header-count "(N)"` |
| TeamFeaturesScreen | header "Achieve more, together"; sections Shared Conversations & Team Comments (YouTube `sPv7nVz7CVA`, SlackSettings for admins w/ flag), Team Knowledge Base (Beta, "Add Knowledge"), Shared Drafts ("Take a tour"), Team Snippets ("New Snippet" / "New Team Snippet", "View All" → SH_SNIPPETS label), Team Read Statuses toggle (`disableReadStatus`), Team Reply Indicators toggle (`disableDraftIndicators`); theme-specific illustration per section |
| TeamActivityTable | `teams.activity?days=N`; columns (id/label/width/sortable): name/"Name"/166/✓, email/"Email"/200/✓, role/"Role"/110/✓, lastActive/"Last Active"/140/✓, platformsUsed/"Platforms Used"/156/✗, aiFeaturesUsed/"AI Features Used"/166/✓ (HoverTrigger `attachment "top middle"`, offset `12 0`, `Tooltip.TeamActivityTable-header-tooltip` placement bottom, max-width 292px; tooltip "Includes use of Ask AI, Write with AI, Instant Reply, Auto Drafts, Auto Labels, AI Summaries, and the Superhuman Mail MCP."), collaborationFeaturesUsed/"Collaboration Features Used"/240/✓ (tooltip "Includes use of team snippets, commenting on a thread, sharing a thread, and sharing a draft."); sort toggles asc/desc; filter "Filter by name or email..." (clear button aria "Clear filter"); "Download CSV" (papaparse, `escapeFormulae`); virtualized rows with spacer rows; empty "No users found"; error "Something went wrong loading this data. Please refresh the page or try again in a moment." |
| TeamPreviewCard | name = `friendlyName ?? domain`; avatar stack max 7; "N member(s)"; "Admins: " first names; "Join" → `teams.join {stripeCustomerId, source}` with spinner "Joining team" |
| BulkRefer screens | headers "Add your teammates" / "Create Team" / "Add to Team" / referral "Refer to Superhuman Mail 💜" / "Give the gift of Superhuman Mail 🎁" / "Earn 2x the Referral Benefits 🎉"; subcopy "Invite your colleagues now to start collaborating and make the most of your plan."; input placeholder "Enter name or email"; submit "Send Invite(s)" / "Send N Invites" / "Invite & Continue" / "Send Referral(s)"; "Do this later" (+ "Are you sure?" / "Keep inviting"); errors "This person is already on a team." / "The selected people are already on a team."; `BulkReferTeamsInvite` modal "It looks like you work with {names}. Would you like to add them to your Superhuman team?" → "Refer instead" / "Add to Team" |

## 5. Data & API

All endpoints are `POST /~backend/v3/<name>` with JSON body unless noted (page.js 150400–151180, 267120–267210, 241880–241995).

| Endpoint | Request | Response / notes |
|---|---|---|
| `containers.share` | `{threadId?, path?, add: [{email}], metricsMetadata, sharerName}` (`threadId` when no container yet, else `path`) | `{link, container}`; container committed via `UPDATE_CONTAINER_DATA` |
| `containers.unshare` | `{path}` | — |
| `comments.write` | `{threadId, comment: {id, body, clientCreatedAt, contentType: "text/superhuman-comment-v1"}, authorName, mentions: [{email, fullName}], metricsMetadata}` | — |
| `comments.discard` | `{threadId, commentId}` | — |
| `emoji.react` / `emoji.unreact` | `{path, reaction, isCustom?}`; path `teams/{teamId}/containers/{containerId}/messages/{cmt_id}` for comments or `users/{providerId}/threads/{threadId}/messages/{msgId}` | — |
| `emoji.custom.list` | `{teamId}` | `{emojis: [{name, imageUrl, …}]}` |
| `drafts.share` / `userdata.share` (snippets) | `{path: "users/{providerId}/threads/{threadId}/messages/{draftId}", name, add: [{email}]}` | link/container |
| `drafts.unshare` / `userdata.unshare` | `{path}` | — |
| `slack.config` (GET) | — | `{clientId, botScopes[]}` |
| `slack.connect` | `{code, redirectUri, entryPoint?}` | `{slackTeamId}` |
| `slack.disconnect` | `{slackTeamId}` | — |
| `slack.stop` | `{containerId, channelId}` | — |
| `teams.members` (GET) | `?allowBundleCustomer=true` | `{members: [{emailAddress, role: "admin"\|"member", friendlyName, isCurrentUser, approved, isScimManaged?}], invites: [{emailAddress}], joinRequests: [{emailAddress, joinRequestId, approved}], user: {…}}` — test fixture (page.js 139485) returns `{members: [], invites: [], user: {}}`; `isScimManaged` read at 297077; seat totals are **not** here (see `teams.activity`) |
| `teams.suggest` (GET) | `?includeSingletons=true` | `{teams: [{friendlyName, domain, stripeCustomerId, members: [{emailAddress, role, friendlyName}]}]}` |
| `teams.join` | `{stripeCustomerId, source}` | — |
| `teams.invite` / `teams.uninvite` / `teams.canInvite` / `teams.resetInviteLink` | `{emailAddress, invitedFriendlyName, delay}` / `{emailAddress}` / `{emails}` / — | — |
| `members.approve` / `members.reject` / `members.modify` / `members.remove` | `{joinRequestId}` / `{joinRequestId}` / `{emailAddress, role}` / `{emailAddress}` | — |
| `teams.activity` (GET) | `?days=N` | `{user: {emailAddress, friendlyName, role, permissions: [], memberSince, onboardingType}, teamName, summary: {windowDays, totalSeats, activeSeats, inactiveSeats}, members: [{emailAddress, friendlyName, role, lastActiveAt, platformsUsed: {desktop?: iso, mobile?: iso}, aiFeaturesUsed: iso\|null, collaborationFeaturesUsed: iso\|null}]}` (fixture page.js 139491–139520; `team_activity_header` reads `summary.totalSeats` as `seatsPurchased`) |
| `teams.classify` / `referrals.classify` | `{emails, showSuperhumanUsersSeparately: true}` / `{emails, team, expandedTeamContacts: true}` | contact buckets for BulkRefer suggestions |
| `teams.updateBillingTier` | tier payload | — |
| `links.comment(Token)`, `links.react(Token)`, `links.joinTeam(Token)`, `links.open` | guest/public web actions on `https://mail.superhuman.com` | — |

Container data shape (demo fixture page.js 243070): `{id: "cont_…", path: "teams/{teamId}/containers/{containerId}", link?, participants: [{email, joinedAt, type: "team"|"guest", origin?: "slack"}], sharing: {by, accessRole, sharedAt, unsharedAt?}, slackSync?: [{channelId, channelName, isPrivate, startedAt, startedByName, stoppedAt?, commentsStoppedAt?, syncsComments, threadTs?, threadUrl?, threadPreview?}], messages: {"cmt_…": {comment: {id, body, clientCreatedAt, createdAt, contentType, mentions: [{email}], editedAt?, source?: {slackChannelName, isPrivate, permalinkUrl}}, sharing: {by, sharedAt, accessRole: "reader", name?}, discardedAt?}}}`. Reactions per comment: `{[emojiKey]: {emoji, customName?, person: [{email, name}]}}`. Comment ids are prefixed `cmt_` (`cR.zkf`). Team data lives in the state tree at `teamData[teamId]` (members, slackConnections), pushed from the background worker via `TEAM_DATA_CHANGE`.

Settings/state keys touched: `hasHiddenCommentInputDesktop`, `teams/name`, `teamNameFtue`, `billing/canInviteToTeam`, `billing/memberSince`, `disableReadStatus`, `disableDraftIndicators`, `slackPromoBannerTimesSeen`, `slackInstalledPromoBannerTimesSeen`, `hasUsedSharedThreadAndComment`; tree paths `commentDrafts`, `commentToWrite`, `commentMarkerVisibleHeight`, `copySharedThreadLinkIsPending`, `teamData`, `teamMemberByAlias`, `joinableTeams`, `threadPane.hoveredMessageId`.

## 6. Strings (exact)

| Where | Copy |
|---|---|
| Share dialog header | "Share Conversation" / "Share Draft & Conversation"; subheader "Share all past and future messages as well as comments with anyone. No need to forward, bcc, or switch apps. People who don't use Superhuman Mail can see the conversation and comment on the web." + "Learn more »" |
| Section headers | "Who has access", "Suggested", "People mentioned" |
| Guest banner | "Guests can see this conversation and comment on the web. Guests will be notified by email, and you can also copy a conversation link below." (confirm dialog variant ends "…and you can also a copy a conversation link." — sic) |
| Empty suggestions | "Achieve more, together. Superhuman teams save 4+ hours per week with powerful features that boost speed and collaboration. Learn more." |
| Row tooltips | guest: "Guests will be notified and can access a live web-view of all messages in this conversation and add comments."; publisher: "All messages in the Publisher's view of the conversation are shared as they are received."; recipient: "All recipients in this conversation automatically have the conversation shared with them."; teammate: "Teammates will get a copy of the live conversation in their inbox and can add comments." |
| Row labels | "guest", "Publisher", "Alias of {email}" (aria), "Stop syncing" / "Stopping…" / "Stopping sync with #chan" |
| Buttons | "Share", "Add Participants", "Stop sharing", "Create link", "Copy link", "Creating link", "Cancel", "Share & copy link", "Confirm", "Delete" |
| Copy-link tooltip | KeyCode "Create Link"/"Copy Link" ⌘ S + "Anybody with the link will be able to see the conversation and comment."; offline: "You cannot create share conversation links while offline." |
| Unshare footer | "Sharing stopped {Mon d, yyyy h:mm a}" |
| Risky banner | "It looks like there may be private messages in this conversation. **Please check before sharing anything sensitive.**" / confirm dialog: "There may be private messages in this conversation. Please check before sharing anything sensitive." |
| Slack promo | "Superhuman Mail for Slack" — "Paste a shared conversation link into any Slack channel. Your team can then see the emails, read the comments, and leave comments right from Slack." links "Add Slack app »" (admin) / "Request Slack app »" / "Learn more »"; dismiss aria "Dismiss Slack promo" |
| Sharing tooltip | "Shared with:", "Previously shared with:", "Not shared with anyone yet." + "Click to add teammates.", "and N more…", "Conversation shared by {you\|name\|your teammate}", "Draft shared by …", "Shared threads will still be visible to previously shared participants.", "Share all past and future messages and comments with anyone."; per-message: "This message {is\|will be} shared with:", "This message is not shared because the publisher of the conversation, {name}, did not receive the message." |
| Markers | "Sharing started", "Sharing stopped", " by {name}", "Draft shared", "Auto Archived", "This message was moved to Trash. " + "Show message.", "Syncing to", "Stopped syncing to", "Stopped syncing comments to", " started by {name}", "Private channel", "Open in Slack", "Open in #chan" |
| Comments | "· Pending", "(edited)", "React with {emoji}", "Add reaction", "Delete comment", "Send Comment", "Comment" (web button), "Comment visible to", "Comment and @mention anyone", "@mention anyone and share conversation" |
| Toasts | "Conversation shared.", "Sharing stopped.", "Stopped sharing draft and conversation.", "Conversation link copied to clipboard.", "Draft shared.", "Draft and conversation shared.", "Stopped sharing draft.", "Conversation shared and comment sent.", "Comment discarded.", "Sorry! Failed to post comment.", "Sorry! Comment failed to post.", "Sorry! Failed to discard comment.", "Sorry! Failed to stop syncing with Slack." |
| Settings | toggle "Hide Comment Bar" — tooltip "Hide the Comment Bar on conversations that are not shared. To comment, you can always hit `m` or hover near the bottom of the window."; command palette "Hide Comment Bar" / "Show Comment Bar" (aliases "Hide Comment Input" / "Show Comment Input") |
| Slack settings | "Sync shared conversations and team comments in Slack", "Connect to Slack", "Connecting…", "Slack", "Sync emails and comments from Superhuman Mail to Slack threads.", "Connected", "Connection options" (aria), "Manage", "Disconnect", "Connected by {name} · {date}", "Disconnect Slack Workspace?", "Disconnecting this workspace will disable the Slack app for everyone in your organization.", "Existing messages will remain in Slack, but new emails and comments will no longer be shared or synced." |
| Team Hub | "Team Name", "Edit", "Save", "Pending Team Join Requests", "Approve", "Deny", "Team Members", "Add to Team", "Teams on Superhuman Mail collaborate better and move faster ✨", "Admin(s)", "Member(s)", "Invited", "Unused seat(s)", "Filter by name, email, or domain", "{q} is not yet on your team.", "Invite them to join »", " · you 👋", "Approved", "Remove from team", "Member actions"/"Invite actions" (aria), "Achieve more, together", "Superhuman teams save 4+ hours per week with powerful features that boost speed and collaboration.", "Shared Conversations & Team Comments", "Team Knowledge Base" (Beta), "Add Knowledge", "Shared Drafts", "Take a tour", "Team Snippets", "New Snippet", "New Team Snippet", "View All", "Team Read Statuses", "Team Reply Indicators", "Learn more.", "Activity", "Download CSV", "No users found", "Join", "Joining team", "member"/"members", "Admins: ", "Close" |
| Footer button | "Join Team", "Create Team", "Add to Team", "My Team", "Loading" |
| Comment recovery | failed post (`NotifySubmitCommentFailedAction`, page.js 248058): alert title "Sorry!" with action "Recover Comment"; if a newer draft exists, confirm "Are you sure?" / "There is a draft comment. Editing this will delete the current draft." ok "Delete"; `FocusCommentInput({recoveredDraft})`. Also "Unable to post comment. Please try again later." (public), sanitizer notice "A link was removed from your comment because it uses an unsupported format." |
| Share-instead dialog | `UseShareThreadInstead-Dialog` (page.js 385690) header "Comment instead?" / "Share instead?", `enter` clicks the `.selected` button, "don't show again" → setting `hasDismissedShareThreadInstead` |
| Reactions (added) | "Sorry! Failed to save reaction." (`emoji.react` failure), "Sign in to add your reaction." (guest), "Synced to Slack" (aria of `.AvatarStack-slack-avatar` badge), "Slack user" (fallback author name) |
| Draft sharing in compose | command "Share Draft" / "Unshare Draft" (`getUserFacingDraftShareStatus` starts with `team`); tooltips "Include this draft in the shared conversation." / "Share this draft in a shared conversation." + "Your drafts are private until you share them."; "After sending, this message will be added to the shared conversation." / "& the shared conversation"; "Recipients have changed, but this message will still be shared. Check before sending sensitive information."; label "Not shared"; "Shared Draft" (message-pane label); toasts "Sorry! Failed to share." / "Sorry! Failed to unshare." (`share-draft-{id}` replace id); "Sorry! This conversation is already shared by a teammate."; "No team ID while sharing a draft." (bugsnag) |
| Errors (added) | "Cannot share thread while offline", "Could not join team while offline" (400/409 → doomed modifier), "This conversation is no longer shared. Please contact the Publisher to restart sharing.", "Error loading shared conversation", "Your team has reached its seat limit. Please contact your team administrator …", "Sorry! This person is already on a team." / "Sorry! This person is not eligible to be added to your team." / "Sorry! This person could not be added to your team.", "This email domain is not allowed on this team. Contact your IT admin.", "Good news! This person is already on your team." / "Good news! This person is already invited to your team.", "You're unable to add new users to the team. Please contact your admin for help." |
| Team Hub (added) | "Join an existing team", "Review and respond faster than ever, and unlock new ways to collaborate with your colleagues.", "This subscription will be covered by your team.", "Prefer to start your own team?" + "Create Team", "You've requested to join {team}.", "Thanks! Your request has been sent to the team for approval.", "Team Admins", "You have a pending request", "A team can't be created while you have a pending request to join {team}.", "Please contact your team for approval.", "View request", "Team invite sent.", "Team Member added!" / "Team join request denied", "Team member added!" / "Team members added!", "Remind to accept invite", "Cancel invitation", "Filter team members" (aria), "Manage the features available to your team.", "Comment Audit Log", "Send comment audit logs to", "Allow team members to share email threads with teammates and leave private, inline comments.", "Talk to Sales", "Billing", "Security", "New", "Beta", "Manage Team", "View Team Members", "Team Activity", "Team Features Toggles", "Copy Team Join Link", "Reset the link for your team", "Reset team invite link", "Add your team and move faster", "Invite teammates", "Dismiss" |
| Guest web (added) | "You're invited to collaborate!" + "This is a shared email conversation. Here you can see internal comments and post your own comments.", "Commenting as {email}" |
| Emoji picker | "Search", "No emoji found", "Add reaction", "Frequently Used" |

## 7. Implementation notes for the clone

1. **Gate everything on one flag.** Add `features.multiplayer = false` to the account model. Every consumer in sections 2–4 checks it; with it off, the thread pane renders no `CommentInput`, no `ThreadComment`, no share markers, the command palette drops Share/Comment/Reaction/Delete-comment rows, the shortcuts help sheet hides those four rows (`hide: !canUseMultiplayerFeatures()`), and `mod+s` / `m` / `:` fall through unbound (note `m` is otherwise used for the mute hint when multiplayer is off: page.js 357692).
2. **Keep the setting key.** `hasHiddenCommentInputDesktop` must exist so the Settings "Hide Comment Bar" toggle and command-palette entry can be ported verbatim (or dropped) without touching the settings schema used by other specs.
3. **Footer slot.** Spec 05/06 (sidebar footer) reserves a 28px-high slot at `left:-12px` for `FooterTeamButton`; when omitted, render nothing (do not reserve width — `flex-shrink: 0` applies only when the button exists).
4. **If stubbing comments locally**, reuse the `MessagePane` thread-pane width constants: comment container 486px, left offset `calc(2rem - 23px)`, bubble radius `--origin-radius-small`, and the `.Focus-THREAD_MESSAGES` focus-bar color `--origin-color-border-base-active`. Comments must participate in the thread's keyboard focus list (j/k) as messages do (`FocusMessage(commentId)`).
5. **Dialog shell.** `Dialog-Share-Thread` relies on the generic Dialog primitives from the dialogs spec (`Dialog-subheader`, `Dialog-section-container`, `Dialog-section-header`, `Dialog-action-container`, `Dialog-action[.isSecondary|.isTertiary]`, `Dialog-link`) — only the overrides in 3.4 are specific.
6. **Tooltips** use the shared `Tooltip`/`HoverTrigger`/`KeyCode` primitives (`placement`, `attachment`, `targetAttachment`, `offset` as listed). `Tooltip-sharing` removes inner padding so `ThreadSharingTooltip` owns its own 236px box.
7. **Sanitization.** Comment bodies are HTML rendered in a Shadowbox with `email.scss`; if stubbing, run bodies through the same sanitizer used for message bodies and only allow `a[data-mention]`, basic inline formatting, lists, blockquote and links.
8. **Do not implement** Slack OAuth, team billing, SCIM, activity export or guest web links in the personal clone.

## 8. Open questions (status after review)

| # | Question | Status |
|---|---|---|
| 1 | Discard-comment-draft combo | **Resolved**: `mod+shift+,` or `mod+shift+.` (`isDiscardShortcutPressed`, page.js 138862; strict modifiers, meta on macOS / ctrl elsewhere). |
| 2 | Team-name `maxLength`; invited-member action labels | **Resolved**: `cR.Q$r = 40` (page.js 127925); errors "Name cannot be empty" / "Name must be 40 characters or fewer" / "Name cannot contain emojis". Invited rows: "Remind to accept invite", "Cancel invitation" (page.js 297607). |
| 3 | TeamHub tab labels/order | **Resolved** (see 4.7): Team Features (admin tools) · Join Team · Team Features · Manage Team / Team Members · Activity · Create Team / Add to Team · Security (New) · Billing ↗ · Talk to Sales ↗; all conditional on account predicates. |
| 4 | `teams.members` / `teams.activity` schemas | **Mostly resolved** from the test fixture (page.js 139485–139520; see §5). `teams.members.user` object contents and any extra top-level fields are still inferred from consumers only. |
| 5 | `SHARE_DRAFT` dialog | **Resolved**: page.js 385863 renders the same `ShareThreadDialog` component (`enh`) with `isSharingDraft: true`; `dialogProps = {threadId, draftId}` (page.js 275154). Header "Share Draft & Conversation", copy-link path uses `drafts.share`. |
| 6 | Collapsed comment-bar scroll marker | **Partially resolved**: `.ThreadPane-comment-input-scroll-marker` is rendered at page.js 327148; constants `COMMENT_INPUT_COLLAPSED_HEIGHT = 41`, `THREAD_PANE_HAS_COMMENT_INPUT_PADDING_BOTTOM = 28` (page.js 61238); the hidden-input offset is `41 - 28 - 1 = 12px` (page.js 326801) and the nudge height clamps to `[18, 41]` (or 76 with the joiner nudge, page.js 387060). Full geometry stays with the thread-pane spec. |
| 7 | `traySlideUp` / `rotate-clockwise` keyframes | **Resolved**: `@keyframes traySlideUp { 0% { bottom: -14px } 100% { bottom: -7px } }` (css 128843); `@keyframes rotate-clockwise { 0% { transform: rotate(0deg) } 100% { transform: rotate(360deg) } }` (css 131855, duplicated at 215897). |
| 8 | `.FooterTeamButton-launch-tooltip`, `.ThreadSharingTooltip-details`, `.CommentInput-input-field`, `.InviteDialog*`, `.BulkReferController`, `.BulkReferScreen-referral-incentive` | **New / open**: present in CSS but have no `className` render site in this page.js build — presumably dead or rendered from a bundle not in the corpus. Safe to omit. |
| 9 | `teams.members.user` payload and the `members.*` permission strings (`members.read`, `members.write`, `members.approve`) | **Open**: only the permission names used by `canSeeManageTeamScreen` / link-reset gating were recovered; the full permission list is not in the corpus. |

## Review log

**Scope**: skeptical pass over the whole spec against `pretty/web_style.page.css`, `pretty/web_38dcdc18d91b0a52a609.page.js` and the `index/` files (2026-11-23).

**Claims checked (46)** — all by direct grep/sed of the corpus:
`.ThreadComment` margin-left `calc(2rem - 16px - 7px)` ✓ (css 109336); `-container` width 486px ✓; `-bubble` padding `6px 16px 4px` ✓; mention highlight `hsl(47,100%,93%)` / `hsl(47deg,30%,30%)` ✓; `-actions` `left:100%` ✓ (109846); `.ThreadComment-from .ContactName` 14px/20px 600 top 3px ✓; `.ThreadCommentReaction` `translateY(-1px)` ✓, count min-width 6.5px ✓; `.ThreadCommentReactionContainer` `margin: 4px 0 8px; padding-left: 8px; gap: 4px` ✓; reaction tooltip 228px ✓; `.CommentInput` max-width `calc(640px + 8rem + 2px)` ✓; `-inner` padding `8px calc(2rem - 12px) 8px 2rem` ✓; `-highlight` `calc(100% + 2px)` ✓; `-editor-scroll` `calc(45vh - 16px - 2px)` ✓; `.isHidden` padding-top 36px ✓; `translateY(-16px)` ✓; `-placeholder` top 2px ✓; `-loading` `border-right-color: #e6e7f2` ✓ (`!important`); `-bg-gradient` height 68px ✓; `traySlideUp 100ms ease forwards` ✓; `-tray` padding ✗ (literal differs, see corrections); `COMMENT_INPUT_COLLAPSED_HEIGHT = 41` ✓; `.Dialog-Share-Thread` height 636px ✓; scroll container 372px ✓; `.Dialog-action-container` 52px / `margin: 0 16px; padding-top: 16px; #ededed` ✓; `.ShareDialog-collaborators-focus-highlight` `margin-left:-32px; width 550px` ✓; guest banner `padding 4px 8px; margin 8px -8px 0; #f6f6f6 / #ececec` ✓; Slack promo padding `12px 32px 12px 28px`, `#481449`, `#f5f5f5` ✓; `.Collaborator-guest-tag` `2px 4px / 4px / 16px` ✓; `.Collaborator-tooltip` 220px ✓; Slack preview 223px ✓; `.ShareCommentConfirmDialog` `24px 32px 16px`, 320/264px ✓; `.ThreadSharingTooltip` 236px, `7px 6px` / `5px 13px`, hr margins ✓; `.ThreadShareMarker` `padding: 4px 2rem` ✓; marker `.animate` ✗ (`forwards` + `iteration-count: infinite`); `.FooterTeamButton` `left:-12px; height 28px` ✓; hover tooltip 210/260px, padding `8px 9px 8px 12px` ✓; launch tooltip 226px ✓; `.ManageTeamScreen-admin-tools-section` `35px 16px 18px` ✓; counts `flex: 0 0 25%` ✓, number 16px/20px ✓; `.TeamMemberItem` 36px / `10px 16px` ✓; badges `2px 5px 0` ✓; `.TeamFeaturesScreen` pt 29px, container `10px 20px 0 35px`, gap 19px, `margin 45px 0`, content 350px ✓; addtoteam/connect paddings ✓; `.SlackSettings` `11px 12px`, menu min-width 136px, status dot 6px `#26a28b` ✓; `.SlackDisconnectDialog` 340px/16px/4px/shadow ✓; `.TeamPreviewCard` padding 28px ✓; quick-reaction list `jQ` ✓ (319444); "Hit ⌘ S again…" hint ✓ (206649); placeholders ✓ (328658); "Hide/Show Comment Bar" + tooltip ✓; `7776e6` ✓; toasts and column tooltips ✓; column ids/labels/widths ✓ (427815–427850); share-dialog tabIndex 1/2/3/4/5 ✓ (381917–382112); `mod+s` / `mod+backspace` / `mod+enter` ✓ (`key_combos.txt`).

**Corrections made (7)**: (1) `.CommentInput-tray` padding literal `5px calc(2rem + 12px + 3px) 12px 2rem` + legacy text colors + `.PublicThread` override; (2) `.ThreadShareMarker-body.animate` is `3s linear forwards` with `animation-iteration-count: infinite`, gradient stops spelled out; (3) Comment shortcut: `mod+shift+m` / `mod+alt+m` are real bindings (thread pane also binds `m`; compose form binds only the modified combos) — "unconfirmed" removed; (4) discard combo resolved (`mod+shift+,` / `mod+shift+.`); (5) team-name `maxLength` = 40 with validation strings, invited-member actions "Remind to accept invite" / "Cancel invitation"; (6) `teams.activity` response shape corrected — seat totals live under `summary`, with `user`, `teamName`, `members[]` fields; `teams.members` no longer claims `totalSeats`; (7) reaction-names tooltip moved to its own class row with the correct colors; guest-tag dark-theme variable override and tooltip `hr` wording made exact.

**Gaps filled**: new §3.7 covering the comment emoji picker (`ThreadCommentEmojiPicker*`, 10 classes, full geometry + keyboard model) and 60+ previously unlisted classes (`CommentInput-guest-email-indicator`, `CommentInput-input-field`, `ShareThreadDialog-copy-link-keycode`, `ShareDialog-slack-thread-preview-*`, `Share-thread-confirmation`, `ThreadSharingTooltip-collaborator-*`/`-details`, `ThreadComment-slack-source-lock`, `ThreadCommentSkeleton-*`, `FooterTeamButton-launch-tooltip-*`, `YourTeamRow-*`, `TeamHubTabBar*`, `TeamHubTab-*`, `TeamHub-NewBadge`, `TeamHubContainer-close*`, `TeamNameHeader*`, `TeamFeaturesScreen-setting-new-badge`, `TeamMemberItem-Tooltip`, `ManageTeamScreen-header-count`, `ManageTeam-loading-button`, `ManageTeamScreen-*confirmation-email`, `ManageTeam-join-request-deny`, `TeamActivityTable-header-tooltip/-actions/-avatar/-column-label/-icon`, `JoinTeam*` + `PendingJoinRequest-*`, `TeamInviteWidgetNudge*`, `TeammateCard*`, `BulkReferTeamsInvite*`, `BulkReferScreen-referral-incentive`, `BulkReferContactInput-contact-selector`, `BulkReferController`, `InviteButtonLinkReset`, `InviteDialog*`, `InvitePrompt-*`, `TeamReplyFooter*`, `Shared-draft-team-view-*`, `Shared-split-tooltip`, `SharedLinkRedirect`). §4.7 gained the Team Hub tab order, command-palette entries and the AdminToolsFeatures screen; §6 gained eight rows of recovered strings (comment recovery, share-instead dialog, compose draft-sharing copy, team-hub/join-team copy, guest web, emoji picker). Key combos from `key_combos.txt` relevant here (`mod+s`, `mod+shift+m`, `mod+alt+m`, `mod+backspace`, `mod+enter`) are all now accounted for; `mod+shift+s` was checked and belongs to "Change Subject", not sharing.

**Remaining open**: §8 rows 4 (partial), 8 and 9.
