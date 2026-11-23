# 12 — Contacts & People UI (ContactPane sidebar, Avatar, ContactName, Contact pickers, Instant Intro)

Source of truth: Superhuman web build `38dcdc18d91b0a52a609` (2026-11-20). Line refs are into
`_extracted/pretty/web_38dcdc18d91b0a52a609.page.js` (JS) and `_extracted/pretty/web_style.page.css` (CSS)
unless stated. Anything marked **(unconfirmed)** is public knowledge / inference not found in source.

---

## 1. Purpose & scope

This spec covers every people-centric surface in the client:

| Area | What it is | Primary JS | Primary CSS |
|---|---|---|---|
| **ContactPane** | Right-sidebar card for the "current" person: name, avatar, email + copy, aliases, location, bio, CRM sections, recent "Mail" threads, social links, Refer / Add to Team / Join team / Edit Profile / Add to CRM buttons, CRM discoverability toast | JS 419948–421245 (`ContactPane`, `ContactBio`, `ContactPaneNote`, `eh9` mail section, `eme` CRM section, `contact_crm_discoverability_toast`) | CSS 209087–212300 |
| **ShowContactAction / ProfileStore / ProfileModel** | Action + stores that populate the pane from the local `profiles` SQLite table and `/~backend/v2/profile` | JS 206251–206420, 268453–268640 | — |
| **Avatar** | Circular (or square) photo with fallback initial / silhouette, Superhuman member badge, CRM badge, RSVP badge | JS 227693–228082 (`ProfileIconWithInitial`, `Avatar`, `EQ`, `AccountColor`) | CSS 21469–21800 |
| **ContactName** | Inline name renderer used everywhere (thread list, message header, compose chips) with tooltip + hover-to-show-contact | JS 209560–209900 | CSS 17844–17990 |
| **ContactSelectorItem / ContactSelectorList / DropdownSelector** | Autocomplete rows + list used by compose recipient fields, @mention assistant, dialogs | JS 228085–228340, 210355–210460 | CSS 21902–22800 |
| **ContactPicker** | Single-field "Enter name, email, or domain" input with dropdown + "+" add button (settings dialogs, Auto-Drafts teammate, availability sharing) | JS 328990–329140 | CSS 130023–130270 |
| **Collaborator** | Row in Share-conversation dialog (avatar, name, `guest` tag, email, alias, Publisher/padlock/checkbox) | JS 382150–382275 | CSS 180699–180830 |
| **CRM (HubSpot / Salesforce / Pipedrive)** | Only as it touches the pane: sections, badges, Add-to-CRM button, Add-to-Sequence button, edit-field commands, toast. Full CRM forms are out of scope (brief notes only) | JS 420179–420600, 424600+ | CSS 93951+, 176152+, 208657+ |
| **Instant Intro** | `mod+shift+i` compose feature that cycles recipients to BCC and inserts "Thanks {first_name}! (to BCC)"; plus its settings dialog | JS 276685–276790, 281603–281625, 322075–322152, 378688–378830 | — |
| **"Show Sender Full Names" setting** | Boolean user setting changing `ContactName` format in the thread pane | JS 316313–316360, 345185–345196, 348305–348310, 386159–386162, 386879–386884 | — |
| **contacts / profiles tables + scoring** | Local SQLite schema, `score` / `score_data` / `likely_non_person`, source ranking | JS 129825–130130 (Contact model + `ContactScores`), 249110–249145, 267380–267440; background.js 83120–83160; sqlite_worker.js 39772, 64280–64330 | — |

Out of scope: Team admin screens and the *behaviour* of the full CRM create/edit forms. Review additions: `AvatarStack*` (§2.7, §3.14), `RightPane-nudge*` (§2.8, §3.15) and the CRM form/settings class inventory (§3.16) are now covered briefly because their class prefixes belong to this subsystem.

---

## 2. Component / DOM tree with class names

### 2.1 Host: RightPane → ContactPane

```
div.RightPane.layout-RightPane[.hasForm]            (JS 427361; width clamp, see §3.1)
└─ <SimpleBar className="ContactPane">              (only when viewState.rightPane.contactEmail is set, JS 427340)
   ├─ div.ContactPane-name.isSelectable             (fixed header, NOT inside the scroller)
   │   ├─ span[onClick→search name] > <Wbrise>{name}</Wbrise>   (Wbrise inserts <wbr> at word/punctuation boundaries)
   │   └─ span.ContactPane-copyIcon-clickable (CopyButton) > span.ContactPane-copyIcon > clipboard icon 14×14
   └─ <SimpleBar className="ContactPane-overlay" onScroll>      (adds .isScrolled when scrollTop>0)
      └─ div.ContactPane-contact
         ├─ [insights present] div.ContactPane-header-container  (key "header")
         │   └─ div.ContactPane-header
         │       ├─ div.ContactPane-image > <Avatar email name memberSince crmBadgeType crmProfileLink>
         │       └─ div.ContactPane-header-name
         │           ├─ pre.ContactPane-email.isSelectable
         │           │   ├─ span.ContactPane-compose-to-link.ComposeToLink > span.ComposeToLink-username{user@}<wbr>{domain}
         │           │   └─ span.ContactPane-copyIcon-clickable > span.ContactPane-copyIcon > clipboard 14×14
         │           ├─ ul.ContactPane-aliases#ContactPane-aliases[aria-label=Aliases] > li.ContactPane-alias "(alias@x)"…
         │           ├─ button.ContactPane-aliases-toggle[aria-expanded][aria-controls=ContactPane-aliases] "Show more"/"Show less"  (only if >4 aliases)
         │           │   — OR, when pane was opened from a URL with no email: a.ContactPane-url{hostname}
         │           └─ div.ContactPane-location.isSelectable > a[href=https://maps.google.com/maps?q={location}]{location.split(",")[0]}
         ├─ [exactly one of, in priority order — see §4.4]
         │   div.ContactPane-button-container > button.ContactPane-hubspot-sequence-button "Add to Sequence"
         │   div[key=refer] > div.ContactPane-button-container > <HoverTrigger> button.ContactPane-refer-button "Add to Team" + button.ContactPane-refer-decline-button "No thanks"
         │   div[key=refer] > … button.ContactPane-refer-button "Join team"/"Joining..." + "No thanks"
         │   div[key=profile] > div.ContactPane-button-container > button.ContactPane-edit-profile-button "Edit Profile"
         │   div.ContactPane-button-container[key=add-crm-contact] > <HoverTrigger> button.ContactPane-add-crm-contact-button#add-contact-btn-{provider} "Add to HubSpot"/"Add to Salesforce"
         │   div[key=refer] > … button.ContactPane-refer-button "Refer" + "No thanks"
         ├─ [bio] div.ContactPane-section.isSelectable > div.ContactPane-bio > <Linkify> text [span.ContactPane-ellipsis "…"]
         ├─ [toast] div.RightPane-crm-toast.{generic|salesforce|hubspot|salesforceReauthenticate}
         │   ├─ div.crm-toast-header > div.crm-toast-title-container > span.crm-toast-title-icon + span.crm-toast-title ; div.crm-toast-close (X, "Dismiss")
         │   ├─ div.crm-toast-copy
         │   └─ div.crm-toast-ctas > [div.fullwidth >] span.cta[.bold] "Sign in to Salesforce" ↗ … span.divider …
         ├─ [each insights.sections[i]] div.ContactPane-section            (eme, key=i)
         │   ├─ a.ContactPane-sectionHeader[href=heading.url] | div.ContactPane-sectionHeader
         │   │   ├─ div.ContactPane-icon[.isCrmIcon.isCrmIcon-{provider}] > Icons.forUrl(heading.logo||heading.icon)
         │   │   └─ span.ContactPane-sectionHeader-label[.isUrl]{heading.title}
         │   ├─ data rows: a.ContactPane-data | div.ContactPane-data | span.ContactPane-data.isSelectable.crm-contact-data | <HoverTrigger className="ContactPane-data isSelectable crm-contact-data">
         │   │   ├─ [logo] div.ContactPane-icon > Icons.forUrl(logo)
         │   │   ├─ [timestamp] div.ContactPane-data-timestamp > <DateTime format=relative>
         │   │   └─ div.ContactPane-data-title[.crm-contact][.edit-crm-contact]
         │   │       ├─ [CRM] div.ContactPane-data-title-name > span{titleName} [div.edit-crm-contact-icon > pencil 12×12 "Edit field"]
         │   │       └─ [CRM] div.ContactPane-data-title-value > div[innerHTML sanitized]   | [non-CRM] innerHTML linkified title
         │   ├─ notes: div.ContactPane-note > p.ContactPane-note-text {text[.trim()]} [span.ContactPane-ellipsis "…"]
         │   └─ tags: div.ContactPane-tags > (a|span).ContactPane-tag "#{title} "
         ├─ [recent mail, unless contact is me] div.ContactPane-section.ContactPane-mailSection      (eh9, key "cpm")
         │   ├─ div.ContactPane-sectionHeader[onClick→search email] > div.ContactPane-icon(mail icon) + span.ContactPane-sectionHeader-label "Mail"
         │   └─ div.ContactPane-data[key=thread.id] > div.ContactPane-data-timestamp(<DateTime relative>) + div.ContactPane-data-title{subject||"(no subject)"}
         ├─ [links] div.ContactPane-section[key=links]
         │   └─ div.ContactPane-network-container[key=url] > a[href] > div.ContactPane-network > div.ContactPane-icon(Icons.forUrl) + span.ContactPane-network-name{title}
         └─ [no insights but contact] div.ContactPane-section[key=csec] > div.ContactPane-contact-details.isSelectable > (pre.ContactPane-email … | a.ContactPane-url) + aliases
```

Rendering branches (JS 421190–421220):
* `insights` present → header, one button, bio, toast, CRM/insight sections, Mail (unless me), links (if `insights.links` or domain not popular).
* no `insights` but `contact` → contact-details section, Add-to-CRM button (if eligible), Mail (unless me), domain link section (if domain not popular).
* only `url` → header with `a.ContactPane-url`; name shows literal "Contact".

Also mounted into the right pane for CRM: `div.LayerTarget-contact-pane-form` (JS 424600) where CRM create/edit forms layer over the pane.

### 2.2 Avatar (`EQ` = `Avatar` connected to `account`, `computedTheme`)

```
div.Avatar[.Avatar-small]
├─ [fallback, while image not loaded OR fallback.alwaysRender]
│   div.Avatar-image.Avatar-fallback-initial > svg.Profile-icon-with-initial > g.Icon-group > (circle.Icon-background | rect[rx]) + text.Icon-text{INITIAL}
│   — or — div.Avatar-image.Avatar-default-image[.Avatar-square][.Avatar-comment] > svg(viewBox 0 0 56 56) > (circle|rect rx=12).Avatar-default-image-background + g.Avatar-default-image-body (ellipse 28,48.5 r 21.5/18.5 + circle 28,16.5 r 8.5)
├─ div.Avatar-image[.Avatar-square][.Avatar-comment][style=background-image:url(photo)]
├─ [badge] div.Avatar-status-badge[.Avatar-default (until img loaded)][.crm-badge-{salesforce|hubspot|pipedrive}]
│   ├─ Superhuman member (memberSince): <HoverTrigger top-left/bottom-left offset "-19 9"> span.StatusBadgeCircle > EnvelopeFill icon 11×11   (origin themes) | Icons.statusBadge() 21×21 svg (legacy)
│   └─ CRM: [a[href=crmProfileLink][target=_blank][rel=noreferrer]] > 16×16 provider svg (gradient circle + white glyph)
└─ [rsvp] div.Avatar-rsvp-status.(Avatar-accepted|Avatar-tentative|Avatar-declined) > 12×12 svg
```

Props: `email`, `name`, `small`, `isSquare`, `isComment`, `showStatusBadge`, `memberSince`, `crmBadgeType`, `crmProfileLink`, `responseStatus`, `fallback: { alwaysRender?, customSvgStyling?, initial?: { backgroundColor, width, fontSize, fontOffsetY, textColor? } }`.

Where it is used (all 18 call sites, JS grep `createElement(EQ, {`): `ContactPane-image` (56px, no fallback → silhouette), `ContactSelectorItem-avatar`, `Collaborator-avatar`, `ThreadComment-avatar` (16px), `ThreadSharingTooltip-collaborator-avatar`, `TeamMemberItem-avatar`, `TeammateCard-avatar`, `TeamActivityTable-avatar`, `PendingJoinRequest-admin-avatar`, `ManageTeamScreen-join-request-avatar`, `Nudge-tjr-container-avatar`, `EventDetails-row-attendee-avatar`, `CalendarSettings-accounts-avatar`, `BulkReferItem-avatar`. **There is no avatar in the thread list or message headers** — people are text-only there (`ContactName`).

### 2.3 ContactName

```
span.ContactName[.{className}]                         (ContactNameChildren)
└─ span.HoverIntent  (HoverOverIntent: sensitivity 7, interval 100ms, timeout 0 → ShowContactAction(contact) on hover-over)
   ├─ span > ( span.ContactName-collapsed[.ContactName-external]{displayName}
   │          | span.ContactName-expanded[.ContactName-external] > span.ContactName-fullName[.ContactName-fullName-long]{name} + span.ContactName-email[.ContactName-email-long]{" <email>"} )
   └─ [tail] span{tail}
```
Wrapped in `<HoverTrigger attachment="top middle" targetAttachment="bottom middle" offset="0 0" interval=200 closeOnClick>` unless `disableTooltips || !contact.hasValidEmail() || showHover===false`. Tooltip:
```
div.Tooltip[placement=bottom][.{tooltipClassname}]
├─ span{name} > span.tooltip-email " <" span.isSelectable.ContactName-email.ComposeToLink{email} ">"     (or just the ComposeToLink if no name)
├─ span.ContactName-copyIcon-clickable (CopyButton content = "Name <email>" | email) > span.ContactName-copyIcon > clipboard (variant icon-light-subdued, size small)
└─ [tooltipDetail] span.ContactName-tooltip-detail
```
Read-only / public accounts get `renderReadOnlyTooltip` (same but no compose link / copy). Mobile (`/Mobile/` UA or iPadOS) never shows the tooltip.

List wrapper `pL` (`ContactNameComponent` + `BccContactList`): joins multiple contacts with `<Intersperse separator=", " final={finalSeparator}>`; `finalSeparator` defaults to `" & "`, becomes `", "` when `expanded`. BCC list renders `span.ThreadListItem-Bcc-List "Bcc: " …` preceded by `". "` when both lists non-empty. `filters: "filter_me"` drops the user.

### 2.4 ContactSelectorItem / ContactSelectorList / DropdownSelector

```
div.ContactSelectorList[.{className}][.ForceSnowTheme][.ContactSelectorList-dialog][.ContactSelectorList-tall][.ContactSelectorList-dropdown-selector][.InviteDialog]
└─ <SimpleBar className="ContactSelectorScrollBar" contentClassName="ContactSelectorScrollBar-content">   (display:table)
   └─ div.ContactSelectorItem[.isSelected][.ForceSnowTheme][.RenderContentVertically]        (display:table-row)
      ├─ [showAvatars] div.ContactSelectorItem-avatar[.ContactSelectorItem-disabled] > <Avatar small fallback.initial{width 20, fontSize 12, fontOffsetY ".355em", bg ACCOUNT_COLORS[AccountColor.for(name)]}>   (skipped if contact.noAvatar)
      ├─ [contact.color] div.ContactSelectorItem-avatar > span.sensitivity-label-shield-icon[.sensitivity-label-shield-outline] > shield 14×14   (sensitivity labels reuse this row)
      ├─ [showNames] div.ContactSelectorItem-name[.ContactSelectorItem-disabled][.SensitivityLabelSelectorItem-name][.ForceSnowTheme][.RenderContentVertically] > span[.ContactSelectorItem-highlighted]{parts…}
      ├─ [!hideEmails] div.ContactSelectorItem-email[.ContactSelectorItem-disabled][.ForceSnowTheme][.HasAlias][.RenderContentVertically] > div > span[.ContactSelectorItem-highlighted]{email[":score" if contactScoresVisible]} [+ div.ContactSelectorItem-alias{displayEmailDetail}]
      └─ [onRemove && selected && hovered && unstableSource!=="thread"] <HoverTrigger attachment="middle left" className="ContactSelectorItem-remove"> button > Icons.close()   tooltip "Remove Suggestion"
```
Compose @mention / recipient variant (`ContactSelectorDropdown`, JS 210375): `div.ContactSelectorItem.ComposeAssistant[.isSelected][.ForceSnowTheme] > div.ContactSelectorItem-name.ComposeAssistant + div.ContactSelectorItem-email.ComposeAssistant[.HasAlias] > div + div.ContactSelectorItem-alias "(member@email)"`. Special pseudo-contacts render email text "all internal recipients", "all external recipients", `all @{domain}`. Raw-email row: `ContactSelectorDropdownEmailTooltip` → `div.ContactSelectorItem.ComposeAssistant[.isSelected] > div.ContactSelectorItem-email.ComposeAssistant > span.(ContactSelectorItem-highlighted|ContactSelectorItem){query}`.

`.ContactSelector-tooltip` is the Tooltip wrapper class when the list is rendered inside a tooltip (compose recipient autocomplete).

### 2.5 ContactPicker

```
div.ContactPicker-container
├─ [focused] div.ContactPicker-focus-bar
├─ input.{className}[.ContactPicker-hasAddButton][tabIndex=0][autoComplete=off][autoCorrect=off][autoCapitalize=off][placeholder="Enter name, email, or domain"]
├─ [hasAddButton && value.trim()] button.ContactPicker-addButton[aria-label="Add contact"] > plus-circle icon (variant icon-brand-default, small)
└─ <Tethered target=input attachment="top left" targetAttachment="bottom left">
   └─ div.ContactPicker-selector-list-container[.x-offset][.{dropdownClassName}][style.width = input.clientWidth]
      ├─ [suggestions] <ContactSelectorList className="ContactPicker-contact-selector" showNames showAvatars={showAvatars} highlightOnMouseMove forceSnowTheme>   (domain rows are {name: domain, noAvatar:true})
      ├─ [no suggestions, raw text, allowRawEmail] div.ContactSelectorList.ContactPicker-email-selector.ForceSnowTheme > div.ContactSelectorItem.ForceSnowTheme[.isSelected] > [avatar] div.ContactSelectorItem-avatar > <Avatar small email=text fallback.initial(bg from first char)> + div.ContactSelectorItem-name.email-selector.ForceSnowTheme > span.(ContactSelectorItem-highlighted|ContactSelectorItem).ForceSnowTheme{text}
      └─ [empty state] div.ContactSelectorList.ContactPicker-empty-state.ForceSnowTheme > div.ContactSelectorItem.ForceSnowTheme > {emptyState node}
```
Auto-Drafts teammate empty state (JS 329446): `div.ContactPicker-empty-state-content > span.ContactPicker-empty-state-text "Can't find your teammate?" <br> a.ContactPicker-empty-state-link[target=_blank]{"Add them to your contacts"} " " span.ContactPicker-empty-state-text "and try again."` — link goes to `account.getContactsUrl()` (Google) or `{outlookUrl}/people` (Microsoft).

### 2.6 Collaborator (Share-conversation dialog row)

```
div.ShareDialog-collaborators-parent[.HasAlias][.notSelectable]
├─ div.ShareDialog-collaborators-focus[.isHighlighted] > [div.ShareDialog-collaborators-focus-bar] + div.ShareDialog-collaborators-focus-highlight
└─ div.ShareDialog-collaborators
   ├─ div.Collaborator-avatar > <Avatar small email name fallback.initial{20/12/.355em, ACCOUNT_COLORS[AccountColor.for(name)]}>
   └─ div.Collaborator-details#Collaborator-{index}[data-email]
      ├─ div.Collaborator-name-container > span.Collaborator-name[title]{name} [+ span.Collaborator-guest-tag "guest"]
      ├─ div.Collaborator-email-container > p.Collaborator-email[title]{email} [+ p.Collaborator-alias-label[title][aria-label="Alias of {name}"] "({name})"]
      └─ div.Collaborator-share-status.isPublisher > span.Collaborator-publisher "Publisher"   |  div.Collaborator-share-status > [span.Collaborator-Padlock > padlock 14×14 "Locked"] + <Checkbox disabled={locked} isChecked={shared||locked} skipCarbonStyle>
```
`.Collaborator-tooltip` (width 220px) wraps explanatory tooltips in this dialog.

### 2.7 AvatarStack (`UP`, JS 323815–323900) — shared-thread collaborators & team preview

```
(button|div).AvatarStack-button[.{containerButtonClassName}][.avatar-count-{1|2|3|…}|.avatar-count-many][.ForceSnowTheme][.HasLeadingAvatar]
└─ div.AvatarStack-container[.PreventOverlapping]
   └─ div.AvatarStack-avatar-stack[.PreventOverlapping]
      ├─ [leadingAvatar] div.AvatarStack-avatar > {node}            (e.g. span.AvatarStack-slack-avatar > Slack glyph 16×16 "Synced to Slack")
      ├─ div.AvatarStack-avatar[.PreventOverlapping] × min(n, maxAvatarIcons=3)
      │   └─ <Avatar small isSquare={isSquare ?? true} fallback.initial{width 20, fontSize 12, dy ".355em", bg colorMap[email] || ACCOUNT_COLORS[AccountColor.for(name)]}>
      └─ [includeTotalCount && n > max] span.AvatarStack-total-avatars[.ForceSnowTheme][.PreventOverlapping]{n}
```
Props: `emails[]` (resolved via `account.contacts.get(email) || parseContact`), `customSort` (default: by lower-cased email), `maxAvatarIcons` (3), `includeTotalCount` (`avatar-count-{n}` only when `n <= max`, `avatar-count-many` when `n >= 10`), `preventOverlapping`, `renderAs:"div"`, `leadingAvatar`, `colorMap`, `textColor`, `alwaysRenderFallback`, `forceSnowTheme`, `tabIndex`, `onClick`. Call sites: `collaborator_avatar_stack` (thread sharing; publisher sorted first, Slack avatar leading) and `TeamPreviewCard-members-row` (JS 428502: `maxAvatarIcons 7, preventOverlapping, renderAs "div", isSquare false`).

### 2.8 RightPane nudges (`SidebarNudges`, JS 426830–426870; `SidebarTeamJoinRequestNudges` 426939)

```
div.RightPane-nudge[.slide-in][.slide-out][.Autocorrect-ReInitializing|.AI-analyzing-voice|.AI-setup-status]
└─ div.RightPane-nudge-container[.{variant}][onClick] > {nudge component} [+ div.Nudge-close > Icons.close()]
   e.g. div.Nudge-container > div.Nudge-tjr-container > div.Nudge-tjr-container-avatar > <Avatar small fallback.initial{width 14, fontSize 8, dy ".355em"}>
```
Sits above the ContactPane in the right pane. Variants in this build: generic sidebar nudges (`SetNudgeSettingAction` LAST_NUDGED_AT, dismiss via `.Nudge-close`), team join-request nudge (click → `LaunchManageTeamAction("sidebar_nudge")`, measures `ui.click_sidebar_nudge`), reverse-free-trial "Upgrade" nudge (JS 425174), `Autocorrect-ReInitializing` progress (JS 419823), `AI-analyzing-voice` (425469) and `AI-setup-status` (425760). Only the container classes are in scope here.

---

## 3. Visual spec tables

Convention: **Legacy** = `.Theme-snow` (light) / `.Theme-carbon` (dark) literal values; **Origin** = `.Theme-light` / `.Theme-dark` tokens. Where a value is identical in all themes only one is given. Type scale: every text rule follows the pattern `font-family: SuperMailSans, "Superhuman Adelle", … (origin) | "Superhuman Adelle", … (legacy); -webkit-font-smoothing: antialiased;` and at `@media (max-resolution: 1dppx)` the font-size is bumped `+1px` with `letter-spacing: .005em` (12px/10px) or `0` (14px/16px). Those two rules are implied for every row below and not repeated.

### 3.1 RightPane host (CSS 27877–27910)

| Property | Value |
|---|---|
| flex | `0 1 clamp(260px, 423px, 24.47vw + 33*(1440px - 100vw)/480)` |
| min-width / max-width | `260px` / `423px` |
| background | Legacy light `hsl(216,100%,99%)`; carbon `#18191a`; Origin `var(--origin-color-background-base-accent)` |
| `.hasForm` border-left-color | `rgba(178,183,195,.25)` |

### 3.2 ContactPane container & name (CSS 209087–209240)

| Selector | Property | Value |
|---|---|---|
| `.ContactPane` | display / flex-direction / overflow-x | `flex` / `column` / `hidden` |
| `.ContactPane-overlay` | flex / height / padding | `2` / `100%` / `0 2rem` (left+right) |
| `.ContactPane-overlay .isScrolled` | box-shadow | Legacy light `0 1px 0 0 rgba(0,0,0,.04) inset`; carbon `0 1px 0 0 hsla(0,0%,100%,.1) inset` |
| `.ContactPane-overlay .isScrolled` | margin-top / padding-top | `0` / `1px` |
| `.ContactPane-contact` | color | Legacy `rgba(0,0,0,.8)` / `hsla(0,0%,100%,.85)`; Origin `var(--origin-color-text-base-default)` |
| `.ContactPane-name` | padding | `32px 2rem 24px 2rem` |
| | font-size / weight / line-height | `16px` (17px @1dppx) / `normal` / `24px` |
| | color | same as `.ContactPane-contact` |
| | text-overflow / position | `ellipsis` / `relative; top:0` |
| `.ContactPane-name span` | cursor | `pointer` |
| `.ContactPane-name .ContactPane-copyIcon-clickable` | position / bottom | `absolute` / `26px` |

### 3.3 Header block (CSS 209181–209480)

| Selector | Property | Value |
|---|---|---|
| `.ContactPane-header-container` | padding-bottom | `16px` |
| `.ContactPane-header` | display / gap | `flex` / `13px` |
| `.ContactPane-header .ContactPane-image` | width / height / margin-top / flex-shrink | `56px` / `56px` / `4px` / `0`; `position: relative` |
| `.ContactPane-header .ContactPane-header-name` | word-break | `break-all` |
| `.ContactPane-email` (`<pre>`) | margin-top / white-space | `4px` / `nowrap` |
| | font-size / weight / line-height / top | `12px` / `bold` / `16px` / `2px` |
| `.ContactPane-email a` | color / hover | `inherit` / `text-decoration: underline` |
| `.ContactPane-aliases` (`<ul>`) | font | `12px normal 16px`, `top:1px`; `padding:0; margin:0; list-style:none` |
| | color | Legacy `rgba(0,0,0,.6)` / `hsla(0,0%,100%,.6)`; Origin `var(--origin-color-text-base-subdued)` |
| `.ContactPane-alias` | white-space | `nowrap` |
| `.ContactPane-aliases-toggle` (`<button>`) | font | `12px normal 16px`, `top:1px`; `display:block; padding:0; border:0; background:none; cursor:pointer` |
| | color | Legacy `#54acdc` (both); Origin `var(--origin-color-text-brand-default)` |
| `.ContactPane-url` | margin-top / white-space | `8px` / `nowrap` |
| | font / color | `12px bold 16px`, `top:5px`; `color: inherit`; hover underline |
| `.ContactPane-location` | font / line-height / top / padding-top | `12px normal` / `20px` / `4px` / `4px` |
| | color | Legacy `rgba(0,0,0,.55)` / `hsla(0,0%,100%,.65)`; Origin `var(--origin-color-text-base-subdued)` |
| `.ContactPane-location a` | color / hover | `inherit` / underline |

### 3.4 Copy icon affordance (CSS 209375–209470, 209480–209760)

| Selector | Property | Value |
|---|---|---|
| `.ContactPane-copyIcon-clickable` | padding / margin / cursor | `10px` / `-10px -20px -10px 0` / `pointer` |
| `.ContactPane-copyIcon-clickable::before` | content / display / position | `" "` / `inline-block` / `relative` |
| | size / offsets | `22px × 22px`; `top:6px; left:-6px; margin-right:-22px; margin-top:-22px; border-radius:11px` |
| | background | Legacy `#fff` / `#363a40`; Origin `var(--origin-color-background-base-default)` |
| | box-shadow | Light `0 0 6px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1)`; Carbon `0 0 8px 0 #1b1c1e, 0 1px 8px 0 #141517, 0.15px 0.5px 0 0 rgba(255,255,255,0.1) inset` |
| | opacity / transition | `0` / `background 150ms ease`; `:hover::before{opacity:1}` |
| `.ContactPane-copyIcon-clickable:active::before` | background / box-shadow / transition | `rgba(0,0,0,.03)` / `inset 0 2px 6px 0 rgba(0,0,0,.1)` / `none` |
| `.ContactPane-copyIcon` | display / position / top / right / opacity | `inline-block` / `relative` / `2px` / `2px` (legacy `0`) / `0`; legacy size `12px × 15px` |
| `.ContactPane-name:hover, .ContactPane-header:hover, .ContactPane-section:hover` → `.ContactPane-copyIcon` | opacity | `1`; icon `[fill*=red]` → `#000` / `#fff` / `var(--origin-color-icon-base-default)`; legacy opacity `.3`, hover `.5`; `transition: opacity 150ms ease` |
| `… .ContactPane-copyIcon:hover` | `--origin-color-icon-base-default` | `var(--origin-color-icon-base-hover)` |
| `.ContactPane-copyIcon [fill*=red]` (resting) | fill | `#000` / `#fff`; Origin light `var(--origin-color-fallback, #000)`, dark `var(--origin-color-fallback, #fff)` |

### 3.5 Bio, ellipsis, networks, icons, sections (CSS 209815–210420)

| Selector | Property | Value |
|---|---|---|
| `.ContactPane-bio` | font / color | `12px normal 16px`, `top:1px`; Legacy `rgba(0,0,0,.55)` / `hsla(0,0%,100%,.65)`; Origin `var(--origin-color-text-base-subdued)`; `a{color:inherit}` hover underline |
| `.ContactPane-superhumanBioUpgrade` | padding-top | `8px` (class exists in CSS, not rendered by current JS) |
| `.ContactPane-ellipsis` | cursor / margin / padding | `pointer` / `-10px` / `10px` (big hit target around "…") |
| `.ContactPane-network` | display / padding-bottom | `flex` / `4px` |
| | font / color | `12px bold 16px`, `top:1px`; Legacy `rgba(0,0,0,.8)` / `hsla(0,0%,100%,.85)`; Origin `var(--origin-color-text-base-default)` |
| `.ContactPane-network .ContactPane-network-name` | margin-left / overflow / text-overflow / white-space | `24px` / `hidden` / `ellipsis` / `pre` |
| `.ContactPane-network-container + .ContactPane-network-container` | margin-top | `8px` |
| `.ContactPane-icon` | position / left / top / size | `absolute` / `0` / `-1px` / `16px × 16px`; `background-repeat:no-repeat; background-color:transparent`; `img{16×16}` |
| `.ContactPane-section` | padding-bottom | `20px` |
| `.ContactPane-sectionHeader` | font / display / margin-bottom / cursor | `12px bold 16px`, `top:1px` / `flex` / `8px` / `pointer`; color as `.ContactPane-network`; `a{color:inherit}` |
| `.ContactPane-sectionHeader .ContactPane-sectionHeader-label` | margin-left | `24px` |
| `.ContactPane-sectionHeader:hover .ContactPane-sectionHeader-label.isUrl` | color | Legacy `inherit`; Origin `var(--origin-color-link-text-primary)` |
| `.ContactPane-sectionHeader .isCrmIcon` | opacity | `.7` (Origin) / `1` (Legacy); hover `1` |
| `.ContactPane-sectionHeader stop`, `.crm-badge-* defs stop` | transition | `.1s linear` |
| `.ContactPane-contact-details` | color / margin-bottom | Legacy `rgba(0,0,0,.55)` / `hsla(0,0%,100%,.65)`; Origin `var(--origin-color-text-base-default)` / `1px`; `a{inherit}` hover underline |

**Icon colouring inside `.ContactPane-network`, `.ContactPane-sectionHeader`, `.ContactPane-data` (identical rules, CSS 209873–210090, 210112–210400, 210459–210720):**

| Target | Rest | Hover |
|---|---|---|
| svg `[fill*=blue]` / `[stroke*=blue]` (legacy icons) | Light `#bfc8d2`; Carbon `#555b64`; Origin `var(--origin-color-icon-social-default)` | `#929dac` (both legacy); Origin `var(--origin-color-icon-social-hover)` (stroke hover origin: `var(--origin-color-text-base-inverse)`) |
| svg `[fill*=red]` / `[stroke*=red]` | Light `#fff`; Carbon `#18191a`; Origin `var(--origin-color-text-base-inverse)` | same |
| transition | `150ms ease` | |
| `.ContactPane-icon-remote` (remote PNG/SVG via media proxy) | `width:16px; height:16px; background: #bfc8d2` (legacy both) / `var(--origin-color-icon-social-default) center/12.8px 12.8px`; `background-blend-mode:screen; -webkit-mask-image:linear-gradient(#000,#000); -webkit-mask-size:12.8px 12.8px; -webkit-mask-position:center; -webkit-mask-repeat:no-repeat; transition:150ms ease, background-color 100ms linear`. Legacy: `width:17px; background-size:16px 16px; mask = 16×16 black circle SVG` | background `#929dac` / Origin `var(--origin-neutral-60) center/12.8px 12.8px` |
| Origin: `svg:not([data-icon=AppsSalesforce],[data-icon=AppsHubspot],[data-icon=AppsPipedrive]) :is(path,circle)` | `fill: var(--origin-color-icon-social-default); transition: fill 150ms ease` | `var(--origin-color-icon-social-hover)` |
| Origin: `svg[data-icon=AppsMedium], svg[data-icon=AppsAboutme] [fill="#fff" i]` | `var(--origin-color-background-base-default)` | same |

**CRM gradient stops (hover recolours the provider logo):**

| Provider | Default (light) | Default (carbon) | Hover (light) | Hover (carbon) |
|---|---|---|---|---|
| HubSpot | `#FACC69 → #FF91A5` (svg) | `#e1b85e → #e58294` | `#e9c370 → #de3856` | `#ffe2a2 → #fb6480` |
| Salesforce | `#0789CE → #C6EBFF` (svg) | `#067bb9 → #b2d3e5` (badge) | `#056091 → #8bb4ca` | `#75cfff → #c2eaff` |
| Pipedrive | `#07b555 → #017736` (svg) | — | `#017736 → #07b555` | — |

### 3.6 Data rows, notes, tags (CSS 210422–210960)

| Selector | Property | Value |
|---|---|---|
| `.ContactPane-mailSection .ContactPane-data` | cursor | `pointer` |
| `.ContactPane-mailSection .ContactPane-data-title` | text-overflow / white-space / overflow | `ellipsis` / `nowrap` / `hidden` |
| `.ContactPane-data` | font / color | `12px normal 16px`, `top:1px`; Legacy `rgba(0,0,0,.55)` / `hsla(0,0%,100%,.65)`; Origin `var(--origin-color-text-base-default)` |
| `.ContactPane-data:hover .ContactPane-data-timestamp` | display | `block` (timestamp hidden until hover) |
| `.ContactPane-data.isSelectable` | user-select | `text` |
| `a.ContactPane-data` | display / cursor / margin | `block` / `pointer` / `8px 0`; its `.ContactPane-data-title{margin:0}` |
| `.ContactPane-data-title` | margin / display | `8px 0` / `block` |
| | color | Legacy `rgba(0,0,0,.55)` / `hsla(0,0%,100%,.65)`; Origin `var(--origin-color-text-base-subdued)` |
| `.ContactPane-data-title a` | color / white-space / hover | `inherit` / `break-spaces` / underline |
| `.ContactPane-icon + .ContactPane-data-title` | margin-left | `20px` |
| `.ContactPane-data-title ul, ol` / `u` | `padding:revert; margin:unset` / `text-decoration:underline` | |
| `.ContactPane-data-title.crm-contact` | word-break / white-space / margin-bottom | `break-word` / `break-spaces` / `10px`; first-of-type `margin-top:10px`, last-of-type `margin-bottom:4px` |
| `.ContactPane-data-title.edit-crm-contact` | cursor | `pointer`; hover color Legacy `rgba(0,0,0,.85)` / `hsla(0,0%,100%,.85)`, Origin `var(--origin-color-icon-base-default)` |
| `.edit-crm-contact-icon` | visibility / margin-left / top | `hidden` (visible on row hover) / `6px` / `-2px` (legacy `1px; margin-top:-1px`); `svg{display:block}` (legacy inline) |
| `.edit-crm-contact-icon [stroke*=red]` | stroke | Legacy `rgba(0,0,0,.3)` / `hsla(0,0%,100%,.3)`; Origin `var(--origin-color-icon-base-subdued)` |
| `.ContactPane-data-title-name` | display / font-size / weight / line-height / margin-bottom | `flex` / `10px` (11px) / `600` / `12px` / `6px` |
| | color | Legacy `rgba(0,0,0,.35)` / `hsla(0,0%,100%,.55)`; Origin `var(--origin-color-text-base-subdued)` |
| `.ContactPane-data-title-value` | color | Legacy `rgba(0,0,0,.9)` / `hsla(0,0%,100%,.75)`; Origin `var(--origin-color-text-base-subdued)` |
| `.ContactPane-data-timestamp` | float / margin-left / display | `right` / `1rem` / `none`; color Legacy `rgba(0,0,0,.5)` / `hsla(0,0%,100%,.5)`, Origin `var(--origin-color-text-base-subdued)` |
| `.ContactPane-note` | padding-top / white-space / font | `8px` / `pre-wrap` / `12px normal 16px`; color as `.ContactPane-data-title` |
| `.ContactPane-tags` | padding-top | `8px` |
| `.ContactPane-tag` | font-style / margin-right / white-space | `italic` / `2px` / `nowrap`; `12px normal 16px`; color as `.ContactPane-data-title` |

### 3.7 Buttons (CSS 210961–211250, 211690–211760, 211780–212130, 212140–212300)

| Selector | Property | Legacy (snow / carbon) | Origin (light / dark) |
|---|---|---|---|
| `.ContactPane-button-container` | display / direction / margin | `flex` / `row` / `-4px 0 24px 0` | same |
| `.ContactPane-refer-button, .ContactPane-edit-profile-button, .ContactPane-add-crm-contact-button` | font-size / weight / line-height | declared `14px` (15px @1dppx) but the **final legacy override (CSS 212180–212200) forces `font-size:12px`** (also `12px` under `.Platform-windows`) / `normal` → **`bold`, `text-transform:uppercase`** / `20px` → final `line-height:4px` | `14px` / `normal` / `4px` |
| | padding | `13px 8px 10px 8px` (final override of `8px 12px 4px 12px`, CSS 212204) | same |
| | margin-top / top (final rule CSS 212189–212200, shared with `-hubspot-sequence-button`) | `4px` / `2px` | `4px` / `1px` |
| | border-radius | `2px` | `var(--origin-radius-button-small)` |
| | color | `rgba(0,0,0,.4)` (both!) | `var(--origin-color-text-base-subdued)` |
| | transition | `color 150ms ease, background 150ms ease, box-shadow 150ms ease, border-radius 150ms ease` | same |
| | text-align / position | `center` / `relative; top:3px` | same |
| `…:hover` | background / color | `#aeb1dd` / `hsla(0,0%,100%,.98)` | `var(--origin-color-button-primary-fill-hover)` / `hsla(0,0%,100%,.98)` |
| `….isPrimary, .selected, :active, :focus` | background / color | `#aeb1dd` / `hsla(0,0%,100%,.98)` | `var(--origin-color-button-primary-fill-default)` / `var(--origin-color-button-primary-content-default)`; `:active` → `var(--origin-color-button-ghost-fill-active)` |
| carbon only | box-shadow | `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.2)`; hover `…,.7)` | — |
| `.ContactPane-edit-profile-button, -add-crm-contact-button, -hubspot-sequence-button` | margin-bottom | `1px` | same |
| `.ContactPane-hubspot-sequence-button` (CSS 211719–212130) | font / color / padding | `14px normal 20px`→`4px`, `top:3px`→`1px`/`2px`; legacy `radius 2px; uppercase; bold; font-size:12px`; `color: rgba(0,0,0,.4)`; `padding:13px 8px 10px 8px` | `14px`; `color: var(--origin-color-text-base-subdued)` |
| | `.isPrimary/.selected/:active/:focus` | bg `#aeb1dd`, color `hsla(0,0%,100%,.98)`; legacy `.selected/:hover/:focus` box-shadow `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)` | bg `var(--origin-color-button-primary-fill-default)`, color `var(--origin-color-button-primary-content-default)` |
| | `:hover` / `:active` | `#aeb1dd` / `#aeb1dd` | `var(--origin-color-button-primary-fill-hover)` / `var(--origin-color-button-primary-fill-active)` (color `var(--origin-color-button-primary-content-default)`) |
| | `:focus-visible` / `:disabled` | — / rules at CSS 211921–211950 | `outline: 2px solid var(--origin-color-button-primary-fill-default); outline-offset: 2px` |
| `.ContactPane-refer-decline-button` | font / margin | `12px normal 20px`, `top:3px`; margin `8px 0 0 1rem` | `4px 0 0 1rem` |
| | color / hover | `rgba(0,0,0,.3)` / `hsla(0,0%,100%,.3)`; hover `.5` | `var(--origin-color-text-base-subdued)`; hover `var(--origin-color-text-base-default)`; `cursor:pointer; transition: color 150ms ease` |

### 3.8 CRM discoverability toast (CSS 208657–208700)

| Selector | Property | Value |
|---|---|---|
| `.RightPane-crm-toast` | margin | `8px calc(-2rem + 12px) 28px calc(-2rem + 12px)` (bleeds 20px into the 2rem gutter) |
| | padding / position | `8px 12px` / `relative` |
| | color | Legacy `rgba(0,0,0,.9)` / `hsla(0,0%,100%,.85)`; Origin `var(--origin-color-text-base-default)` |
| `.RightPane-crm-toast::before` | gradient border | `inset:0; border-radius:4px; border:1px solid transparent; background-origin:border-box; background-clip:content-box,border-box; z-index:-1` |
| `.RightPane-crm-toast.hubspot::before` | background-image | Light `linear-gradient(#fff,#fff), linear-gradient(to right,#facc69,#ff91a5)`; Carbon `linear-gradient(#27292d,#27292d), linear-gradient(to right,#e1b85e,#e58294)` |
| `.RightPane-crm-toast.salesforce::before`, `.salesforceReauthenticate::before` | background-image | Light `linear-gradient(#fff,#fff), linear-gradient(to right,#5cc3fa,#9e6ee5)`; Carbon `linear-gradient(#27292d,#27292d), linear-gradient(to right,#53afe1,#8e63ce)` (CSS 208702–208713) |
| `.RightPane-crm-toast.generic::before` | background-image | Light `linear-gradient(#fff,#fff), linear-gradient(to right,#aeb1dd,#aeb1dd)`; Carbon `linear-gradient(#27292d,#27292d), linear-gradient(to right,#a0a4d9,#a0a4d9)` (flat brand-purple border) |
| `.RightPane-crm-toast.generic .crm-toast-title-icon` | color | `var(--origin-color-actions-star)` |
| `.RightPane-crm-toast .crm-toast-close` | margin-left / cursor / icon | `auto` / `pointer`; `[fill*=red]`/`[stroke*=red]` Legacy `rgba(0,0,0,.3)` / `hsla(0,0%,100%,.3)`, Origin `var(--origin-color-text-base-subdued)` |
| `.crm-toast-header`, `.crm-toast-title`, `.crm-toast-copy`, `.crm-toast-ctas`, `.divider`, `.cta svg` | | CSS 208775–208940 (12px type scale; divider/cta colouring follows the same legacy/origin token pattern) |

### 3.9 Avatar (CSS 21469–21800)

| Selector | Property | Value |
|---|---|---|
| `.Avatar` | width / height / max | `100%` / `100%` / `max-width:56px; max-height:56px`; `position:relative` |
| `.Avatar-image` | display / size / position / border-radius | `block` / `100%×100%` / `absolute` / `50%`; `background-size:cover; background-position:center center` |
| `.Avatar-image.Avatar-square` | border-radius | `4px` |
| `.Avatar-image.Avatar-comment` | border-radius / background-clip | `2px` / `content-box`; `::after` inset-0 `border:.5px solid` Legacy `rgba(0,0,0,.08)` / carbon `hsla(0,0%,100%,.08)`, Origin `var(--origin-color-border-base-subdued)` |
| `.Avatar-default-image-background[fill*=red]` | fill | Light `#bfc8d2`; Carbon `#363a40`; Origin `var(--origin-color-icon-base-subdued)` |
| `.Avatar-small .Avatar-default-image-background[fill*=red]` | fill | Light `#c9d0d9`; Carbon `#606774`; Origin `var(--origin-color-icon-base-subdued)` |
| `.Avatar-default-image:not(.Avatar-square,.Avatar-comment) svg` | border-radius | `50%` |
| `.Avatar-default-image-body` (white silhouette) | opacity / fill | Legacy snow `.6` (small `.45`); carbon `.07` (small `.2`); Origin `.Avatar-default-image-body [fill] { fill: color-mix(var(--origin-color-icon-base-subdued), #fff 50%) }` |
| `.Avatar-status-badge` | size / position / shape | `21px × 21px; border-radius:50%; box-sizing:content-box; position:absolute; bottom:-1px; right:-1px; display:flex; align-items:center; justify-content:center` |
| `.Avatar-status-badge [stroke*=red]` | stroke (ring matching page bg) | Light `hsl(216,100%,99%)`; Carbon `#18191a`; Origin `var(--origin-color-background-base-default)` |
| `.Avatar-small .Avatar-status-badge` | transform / bottom / right | `scale(0.75)` / `-6px` / `-8px` |
| `.StatusBadgeCircle` (origin member badge) | | `border-radius:6px; width:21px; height:21px; display:flex; center; border:1px solid var(--origin-color-icon-base-inverse); background:var(--origin-color-button-primary-fill-default); color:var(--origin-color-background-base-default)`; contains EnvelopeFill icon 11×11 |
| `.Avatar-status-badge-background[fill*=red]` (legacy member badge) | fill | `#a9a6ca` (both legacy); Origin `var(--origin-color-background-brand-default)` |
| `.Avatar-status-badge-logo[fill*=red]` | fill | Light `#fff`; Carbon `#18191a`; Origin `var(--origin-color-text-base-inverse)` |
| `.crm-badge-salesforce svg, .crm-badge-hubspot svg` | size | `18px × 18px` |
| `.Avatar-rsvp-status` | | `display:flex; center; width:12px; height:12px; position:relative; top:9px; left:12px` |
| `.Avatar-rsvp-status [stroke*=red], [stroke*=blue]` | stroke | Light `#f8f8f8`; Carbon `#383b40`; Origin `var(--origin-color-icon-base-inverse)` |
| `.Avatar-rsvp-status [fill*=red]` | fill | Light `#f8f8f8`; Carbon `#383b40`; Origin `var(--origin-color-icon-base-inverse)` |
| `.Avatar-rsvp-status rect` / `rect~path` | stroke / fill | `var(--origin-color-background-elevated-default)` / `var(--origin-color-background-base-default)` |
| `.Avatar-accepted [fill*=blue]` / `rect` | fill | `#6ac074` / `var(--origin-color-actions-draft)` |
| `.Avatar-declined [fill*=blue]` / `rect` | fill | `#fa7a7a` / `var(--origin-color-actions-reject)` |
| `.Avatar-tentative [fill*=blue]` / `rect` | fill | `#ffd84f` / `var(--origin-color-actions-star)` (CSS 21800–21812) |
| `.ThreadComment-avatar` (container) | size | `16px × 16px; position:relative; bottom:2px; z-index:1` |

**ProfileIconWithInitial SVG** (JS 227693): `<svg class="Profile-icon-with-initial" width=height={width}px viewBox="0 0 w w" style="shape-rendering:geometricPrecision;text-rendering:geometricPrecision;fill-rule:evenodd;clip-rule:evenodd">` → `<g class="Icon-group">` → `circle.Icon-background cx=cy=r=w/2 fill={backgroundColor}` (or `rect rx={borderRadius}` when square; radius 4, or 2 for comments) → `text.Icon-text x=y=w/2 text-anchor=middle dy={fontOffsetY} fill={textColor||#000} font-size={fontSize}px font-family='"Superhuman Adelle", sans-serif'`. Standard small preset: **width 20, fontSize 12, dy ".355em"**; team-row preset width 22 / 12 / ".36em".

**Account colour palette** (JS 61296, 228036):

| Name | `ACCOUNT_COLORS` (initial bg) | `ACCOUNT_COLORS_ORIGIN` |
|---|---|---|
| thistle | `#C4BBD3` | `#714CB6` |
| orchid | `#E4CDE0` | `#733192` |
| bubblegum | `#EFCBE9` | `#8D3D62` |
| sea | `#B2CAE5` | `#1141A8` |
| water | `#AED8EA` | `#1173A8` |
| shell | `#CFDFE1` | `#146A80` |
| woods | `#AEC8CB` | `#148072` |
| grass | `#B4E3CC` | `#148018` |
| leaf | `#D1D6B7` | `#468014` |
| wine | `#D8BABA` | `#C25000` |
| blush | `#EDBCB5` | `#D95972` |
| honey | `#F5D2AA` | `#DB8000` |

### 3.10 ContactName (CSS 17844–17990)

| Selector | Property | Value |
|---|---|---|
| `.ContactName-expanded .ContactName-email` | color | Light `rgba(0,0,0,.5)`; dark (carbon/dark, non-marketing) `hsla(0,0%,100%,.5)` |
| `.ContactName-external` | color | Origin `var(--origin-color-icon-guest)`; Legacy snow `#5f74aa`; carbon `#8da2d8`; dark+marketing message `var(--origin-mail-color-blue-60)` |
| `.ContactName-email, .ContactName-fullName` | white-space | `pre` (PublicThread ≤500px: `pre-wrap; word-break:break-word`) |
| `.ContactName-email-long, .ContactName-fullName-long` | white-space / word-break | `pre-wrap` / `break-all` (applied when string length > 60) |
| `.ContactName-tooltip-detail` | display / font-size / weight / opacity | `block` / `11px` / `normal` / `.7` |
| `.Tooltip-inner .tooltip-email` | opacity | `.7` |
| `.ContactName-copyIcon-clickable` | cursor / padding / margin | `pointer` / `8px 4px 8px 7px` / `-8px 0`; Legacy opacity `.4` → hover `.6` → active `.8` (`transition: opacity 150ms ease`, none on active) |
| `.ContactName-copyIcon` | display / position / top / margin | `inline-block` / `relative` / `-2px` (legacy `2px`) / `-2px 0 0 0; margin-right:-3px`; legacy size `12×14`; `svg{vertical-align:middle}` (legacy baseline) |
| `.ContactName-copyIcon [fill*=red]` | fill | Legacy `#fff` / carbon `#000` (tooltip is inverted); Origin `var(--origin-color-icon-light-subdued)` |
| `.ContactName-copyIcon-clickable:hover svg, :active svg` | `--origin-icon-color` | `var(--origin-color-icon-light-hover) !important` (origin hover recolour) |
| `.ContactName-external` (carbon, marketing message) | color | `.Theme-carbon:not(.Theme-dark) .MessagePane-expanded.isMarketing .ContactName-external` → `#5f74aa` (same as snow) |
| `.ComposeToLink` (CSS 17760) | cursor / hover | `pointer` / `text-decoration: underline`; `.ComposeToLink .ComposeToLink-username { white-space: normal }` (lets the `user@` part wrap before the `<wbr>`) |

### 3.11 ContactSelectorItem / List (CSS 21902–22800)

| Selector | Property | Legacy (snow / carbon) | Origin |
|---|---|---|---|
| `.ContactSelectorItem` | display / position / cursor | `table-row` / `relative` / `pointer` | same |
| | color | `rgba(0,0,0,.5)` (ForceSnow both) | `var(--origin-color-text-base-default)` |
| `.ContactSelectorItem.isSelected` | background | `hsl(220,45%,97%)`; `:not(.ForceSnowTheme)` carbon `#464b53` | `var(--origin-color-fill-active-default)` |
| `.ContactSelectorItem.RenderContentVertically` | | `display:flex; flex-direction:column; padding:5px 0; min-width:275px` | same |
| `.ContactSelectorItem-name .ContactSelectorItem-highlighted` | color | `rgba(0,0,0,.85)`; carbon non-ForceSnow `#fff` | `var(--origin-color-text-base-default)` |
| `.ContactSelectorItem-email .ContactSelectorItem-highlighted` | color | `rgba(0,0,0,.85)`; non-ForceSnow `.75` / `hsla(0,0%,100%,.75)` | `var(--origin-color-text-base-default)` |
| `.ContactSelectorItem-disabled …-highlighted` | color | `rgba(0,0,0,.4)` / `hsla(0,0%,100%,.4)` | `var(--origin-color-text-base-subdued)` |
| `.ContactSelectorItem-avatar` | display / vertical-align / padding-left | `table-cell` / `middle` / `18px`; `.Avatar{margin:0}` | same |
| `.ContactSelectorItem-name` | display / font-size / line-height | `table-cell` / `13px` (14px @1dppx; Windows `14.01px !important`) / `28px` | same |
| | color | `rgba(0,0,0,.5)`; carbon non-ForceSnow `hsla(0,0%,100%,.5)` | `var(--origin-color-text-base-default)` |
| | padding / min-width / max-width / overflow | `4px 16px 0` / `165px` / `450px` / `nowrap; hidden; ellipsis` | same |
| `.ContactSelectorList-dialog .ContactSelectorItem-name` | font-size / line-height / letter-spacing / color | `12px` / `28px` / `0` / `rgba(0,0,0,.7)` (carbon `hsla(0,0%,100%,.7)`) | `var(--origin-color-text-base-default)` |
| `.ContactSelectorItem-name.ComposeAssistant` | max-width | `300px` | |
| `.ContactSelectorItem-name.RenderContentVertically` | line-height / font-size | `16px` / `13px` | |
| `.ContactSelectorItem-email` | display / font-size / line-height | `table-cell` / `13px` / `28px` | |
| | color | `rgba(0,0,0,.45)`; carbon non-ForceSnow `hsla(0,0%,100%,.45)` | `var(--origin-color-text-base-subdued)` |
| | padding / max-width / overflow | `4px 16px 0` / `450px` / `nowrap; hidden; ellipsis` | |
| `.ContactSelectorList-dropdown-selector .ContactSelectorItem-email` | color / padding | `rgba(0,0,0,.7)` / `hsla(0,0%,100%,.7)`; `0 18px` | `var(--origin-color-text-base-default)` |
| `.ContactSelectorList-dialog .ContactSelectorItem-email` | font-size / color | `12px` / `rgba(0,0,0,.7)` | `var(--origin-color-text-base-default)` |
| `.ContactSelectorItem-email.HasAlias` | line-height / padding | `16px` / `4px 0` (top+bottom) | |
| `.ContactSelectorItem-email.RenderContentVertically` | line-height / font-size | `16px` / `12px` | |
| `.ContactSelectorItem-alias` | display / font-size / color | `block` / `11px` / `rgba(0,0,0,.6)` / `hsla(0,0%,100%,.6)` | `var(--origin-color-text-base-subdued)` |
| `.ContactSelectorItem-remove` | display / position / width | `table-cell` / `absolute; right:0` / `42px` (min 42) | |
| | background (fade-in) | `linear-gradient(to right, rgba(243.9075,246.2025,250.7925,0) 0, rgb(243.9075,246.2025,250.7925) 12px)`; carbon `rgba(70,75,83,0) → #464b53` | `linear-gradient(to right, transparent 0, var(--origin-color-fill-active-default) 12px)` |
| `.ContactSelectorItem-remove button` / `svg` / `[fill*=red]` | | `height:32px; padding:0 16px` / `10×10` / `rgba(0,0,0,.3)` hover `.5` (`transition: fill 150ms ease`) | `var(--origin-color-text-base-subdued)` |
| `.ContactSelectorItem.ComposeAssistant .ContactSelectorItem-remove` | visibility | `hidden`; visible on row `:hover` | |
| `.ContactSelectorList` | box-shadow | `0 2px 12px 0 rgba(0,0,0,.05), 0 2px 4px 0 rgba(0,0,0,.1)` | `var(--origin-elevation-base-low)` |
| | background | `#fff` / carbon `#27292d`; `.ForceSnowTheme` always `#fff` | `var(--origin-color-background-base-default)` |
| | position / z-index / padding / border-radius | `absolute` / `2000` / `11px 0` / `2px` | `var(--origin-radius-small)` |
| | border / margin | `0` / `8px 0 0 0` | `1px solid transparent` (light: `var(--origin-color-border-base-default)`) / `7px -1px -1px -1px` |
| | max-height / font-kerning | `100%` / `none` | |
| `.ContactSelectorList.InviteDialog` | width / overflow | `520px` / `hidden` | |
| `.ContactSelectorList-tall .ContactSelectorItem-name` (CSS 179304) | padding-top / `span` | `0` / `height:36px; display:inline-flex; align-items:center` (36px rows, used with `.ContactSelectorList-dialog`) | |
| `.ContactSelectorItem .sensitivity-label-shield-icon` | position / transform | `relative` / `translateY(0.5px)`; `.sensitivity-label-shield-outline` color `rgba(0,0,0,.35)` / `hsla(0,0%,100%,.35)` / `var(--origin-color-text-base-accent)` | |
| `.ContactSelectorScrollBar` / `-content` | | `max-height:calc(100vh - 38px); width:100%` / `width:100%; display:table` | |
| `.ContactSelector-tooltip` | | `display:table !important; animation:none; padding:7px 0; font-kerning:none; background:#fff` (carbon `#27292d`) `; color:#18191b` | `background: var(--origin-color-background-base-default); color: var(--origin-color-text-base-default)` |
| Origin `.Tooltip-inner:has(.ContactSelectorItem)` | border / margin | — | `1px solid var(--origin-color-border-focus-default)` / `-1px` |
| `.ComposeAssistant-contact-onboarding-tooltip` | width | `230px` | |

### 3.12 ContactPicker (CSS 130023–130270)

| Selector | Property | Value |
|---|---|---|
| `.ContactPicker-container` | position / width | `relative` / `100%` |
| `.ContactPicker-addButton` | position | `absolute; right:0; top:50%; transform:translateY(-50%)`; `border:none; background:none; cursor:pointer; padding:0; display:flex; center; z-index:1; border-radius:50%`; `:focus-visible{outline:none}` |
| | legacy hover/focus box-shadow | `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)` (`transition: box-shadow 100ms ease`) |
| `.ContactPicker-addButton svg [fill*=red]` | fill | Legacy `#aeb1dd`; Origin `var(--origin-color-background-brand-default)` |
| `.ContactPicker-hasAddButton` (input) | padding-right | `24px` |
| `.ContactPicker-focus-bar` | | `position:absolute; left:0; top:3px; width:3px; height:100%; z-index:1; border-top-left-radius/bottom-left-radius: var(--origin-radius-small)` (legacy `4px` + `box-shadow: inset 3px 0 0 rgb(190.2,192.6,227.8)`, `background:inherit`); Origin `background: var(--origin-color-background-brand-default)` |
| `.ContactPicker-container input:not(.Dialog-input)` | font | `12px`, weight `500` (legacy `600`), line-height `20px`, `top:3px` |
| | background | Legacy `#fff` (both); Origin `var(--origin-color-background-elevated-default)` |
| | color | Legacy `rgba(0,0,0,.85)`; Origin `var(--origin-color-text-base-default)` |
| | width / padding / border / box-shadow | `100%` / `8px 8px 4px` / `none` / `0 0 8px 0 rgba(0,0,0,.05), 0 2px 5px 0 rgba(0,0,0,.1), 0 0 1px 0 rgba(0,0,0,.1)` |
| `.ContactPicker-selector-list-container .ContactPicker-contact-selector, .ContactPicker-email-selector` | | `display:table; position:absolute; left:0; top:100%; width:100%; margin-top:4px; padding:0; border-radius:0 0 4px 4px` |
| `….x-offset …` | width / margin-left | `calc(100% + 16px)` / `-8px` |
| `… .ContactSelectorItem` | height | `36px` |
| `… .ContactSelectorItem-name > :is(.ContactSelectorItem,.ContactSelectorItem-highlighted)` | height | `32px` |
| `… .ContactSelectorItem-avatar` | | `width:36px; height:20px; padding:8px 0 8px 16px; margin:0` |
| `… .ContactSelectorItem-name` | width / font-size | `172px` (min=max=172) / `12px`; `.email-selector{width:auto}` |
| `… .ContactSelectorItem-email` | padding-left / max-width / font-size | `0` / `150px` / `12px` |
| `.ContactPicker-email-selector .ContactSelectorItem-highlighted` | height / display | `36px` / `block` |

### 3.13 Collaborator (CSS 180699–180830)

| Selector | Property | Legacy | Origin |
|---|---|---|---|
| `.Collaborator-guest-tag` | background / color | `#677eb9` / `#fff` | `var(--bg)` / `var(--fg)` where `--bg: var(--origin-purple-60); --fg: var(--origin-purple-0)`; `.Theme-dark` → both `var(--origin-purple-30)` |
| | font | `10px` (11px, `padding-left:3px` @1dppx) `600` `12px` | same |
| | shape | `border-radius:2px; padding:2px 4px; margin-left:4px; height:16px; display:inline-block` | `border-radius: var(--origin-radius-small)` |
| `.Collaborator-Padlock` | padding-right / stroke | `8px` / `rgba(0,0,0,.3)` | `var(--origin-color-fallback, rgba(0,0,0,0.3))` |
| `.Collaborator-tooltip` | width | `220px` | |

### 3.14 AvatarStack (CSS 115361–115555)

| Selector | Property | Value |
|---|---|---|
| `.AvatarStack-button` | position / min-width / height / radius / transition | `relative` / `82px` / `26px` / `4px` / `background 150ms ease, box-shadow 150ms ease`; `--avatar-stack-button-background: #fff` (carbon `rgb(39,41,45)`; `.ForceSnowTheme` `rgb(245,245,245)`) |
| `.AvatarStack-button:hover, [tabindex]:focus` | box-shadow / background | `0 0 6px 0 rgba(0,0,0,.1), 0 2px 6px 0 rgba(0,0,0,.15), 0 0 .5px 0 rgba(0,0,0,.1)` (carbon `0 0 8px 0 #1b1c1e, 0 1px 8px 0 #141517, 0.15px 0.5px 0 0 rgba(255,255,255,0.1) inset`) / `var(--avatar-stack-button-background)` (carbon hover bg `rgb(54,58,64)`); `[tabindex]:focus` → `0 0 6px 0 #aeb1dd, 0 2px 12px 0 rgba(174,177,221,.5)` |
| `.avatar-count-1/2/3/many` | min-width | `26px` / `44px` / `62px` / `86px`; with `.HasLeadingAvatar` `44/62/80/104px` (default `100px`) |
| `.AvatarStack-container` | | `position:absolute; top:1px; left:1px; display:flex; align-items:center`; `.PreventOverlapping{position:initial}` |
| `.AvatarStack-avatar-stack` | | `display:flex; align-items:center; opacity:.8`; `.PreventOverlapping{gap:2px}` |
| `.AvatarStack-avatar` | size / radius / overlap / border | `24px × 24px` / `6px` / `margin-right:-6px` / `2px solid var(--custom-avatar-stack-button-background, var(--avatar-stack-button-background))`; z-index 3/2/1 for children 1–3; `.PreventOverlapping{margin-right:0; width:20px; height:20px; border:0}` |
| `.AvatarStack-slack-avatar` | | `display:flex; center; width/height:100%; border-radius:4px; background:#481449`; `svg{16×16}` |
| `.AvatarStack-total-avatars` | | `color: rgba(0,0,0,.5)` (carbon non-ForceSnow `hsla(0,0%,100%,.45)`); `padding-left:12px`; `12px 600 16px`, `top:1px`; `.PreventOverlapping{position:relative; right:2px}` |

### 3.15 RightPane nudges (CSS 207856–208420)

| Selector | Property | Value |
|---|---|---|
| `.RightPane-nudge` | display / position / padding / z-index | `flex` / `relative` / `16px calc(2rem - 11px) 0` / `1` |
| `.RightPane-nudge.slide-in` / `.slide-out` | animation | `nudge-slide-in .7s forwards` (0% opacity 0) / `nudge-slide-out .7s forwards` + `animation-delay:.3s` (100% opacity 0) |
| `.RightPane-nudge .Nudge-container` | | `display:flex; line-height:20px; flex:1 1 auto; padding-right:12px; text-wrap:pretty`; `.Nudge-slack-logo` 20px circle `#4a154b` with 12px svg, `margin-right:8px` |
| `.RightPane-nudge-container` | type / radius / bg / color | `12px 400 16px`, `top:1px` / `4px` / Legacy `#fff` / carbon `#27292d`, Origin `var(--origin-color-background-base-default)` / `rgba(0,0,0,.8)` / `hsla(0,0%,100%,.8)` / `var(--origin-color-text-base-default)` |
| | layout | `display:flex; width:100%; padding:9px 12px 7px 12px; position:relative`; `:not(.AI-analyzing-voice,.Autocorrect-ReInitializing,.AI-setup-status-container){justify-content:space-between; cursor:pointer}`; `:has(.Nudge-slack-copy-link){padding:12px; min-width:0}` |
| `.RightPane-nudge-container::before` | shadow layer | `inset 0; z-index:-1; border-radius:inherit; box-shadow: 0 .65px 16px rgba(0,0,0,.06)` (carbon `none`); `::after` reserved (`transition: opacity 200ms ease`) |
| `.RightPane-nudge-container a` | color | Legacy `#54acdc`; Origin `var(--origin-color-link-text-primary)` |

### 3.16 CRM form & settings class inventory (brief — behaviour out of scope)

These classes share the subsystem prefix and layer over / configure the ContactPane. JS refs are into page.js.

| Class | Role (JS) | Key styles (CSS) |
|---|---|---|
| `.CRMCreateContact` (424083) | Root of the create/edit-contact form mounted into `LayerTarget-contact-pane-form`; focus region `CRM_CONTACT_FORM` | `position:relative; display:flex; flex-direction:column; min-height:100vh; background:#fff` / `#18191a` / `var(--origin-color-background-base-default)` (93951) |
| `.CRMCreateContact-ScrollBar` | SimpleBar wrapper; `.isScrolled .CRMCreateContact-header` | `box-shadow: 0 1px 8px 0 rgba(0,0,0,.15)` on scroll (94625) |
| `.CRMCreateContact-header` / `.CRMCreateContact-footer` | sticky title bar / button bar | `position:sticky; z-index:100; background` as root (94242) |
| `.CRMCreateContact-title` | header text (`state.header`, e.g. "Add to HubSpot") | `padding-bottom:24px` (94191) |
| `.CRMCreateContact-MainContent` > `form.CRMCreateContact-form` | body | `display:flex; flex-direction:column; flex:1; padding:0 2rem` (94184) |
| `.CRMFormSection` + `.CRMCreateContact-formSection-header` (424104–424113) | one block per object type; title "Associations" is rendered as **"Associate contact with"** | `.CRMFormSection + .CRMFormSection{margin-top:36px}`; header 12px type scale (94629–94674) |
| `.CRMCreateContact-input-container[.fullWidth]` (424467) | one field row | `margin-bottom:20px`; `.fullWidth{display:block}`; `.CRMFormFieldSearch-highlighted{color:rgba(0,0,0,.85)}` (94542) |
| `.CRMCreateContact-button-container` > `.CRMCreateContact-save-container` > `button.CRMCreateContact-save[.focused]`, `button.CRMCreateContact-cancel`, `button.CRMCreateContact-add-field` (424492–424592) | Save (tooltip `⌘ enter` "Save"; disabled while saving or when no editable fields — tooltip "This opportunity is closed."; spinner label "Saving"), Cancel (`_confirmClose` → "Discard this contact?"), "Add field/property" (HubSpot → `ToggleCommandAction(AddCRMContactFormFields)`) | container `display:flex; align-items:baseline`; save `display:flex; align-items:center; 16px line-height; top:1px; margin-right:auto; color:rgba(0,0,0,.8)`; save-container `width:60px`; cancel/add-field 12px type (94365–94480) |
| `.CRMCreateInput-sidebar-suggestions` (421673, 423717) | picklist/association suggestion dropdown (`SelectorList`) | `width: calc(clamp(260px,423px,24.47vw + 33*(1440px - 100vw)/480) - 20px)` (= pane width − 20px); `.SelectorListItem{white-space:break-spaces; padding:10px calc(2rem - 10px)}` (94030) |
| `.CRMCreateInput-small-font` | 12px text helper on multivalue chips | 12px type scale (213325) |
| `.CRMContactFormMultiSelectContainer[.column]` > `.CRMContactFormMultiSelect` | multi-select field (picklist with `;`-joined values) | container `display:flex; align-items:center; width:100%`; `.column{flex-direction:column}`; `.hidden{opacity:0;width:0;height:0}`; select 12px/16px (94280, 213475) |
| `ul.CRMContactForm-multivalue-list-container` > `li.CRMContactForm-multivalue[.focused][.disabled]` > `span.CRMContactForm-multivalue-content` + `span.CRMContactForm-multivalue-close-icon` (423106–423247) | selected chips; close icon removes value | list `margin:6px 0 2px -6px; width:100%`; chip `display:inline-flex; align-items:center; padding:1px 5px 1px 5px; padding-right:8px; border-radius:2px; border:1px solid transparent; max-width:calc(100% - 17px)`; `.focused{z-index:1}`; `.disabled` content `rgba(0,0,0,.45)`; close icon `visibility:hidden; 9×15px; margin-left:8px; [fill*=red]{fill:#a3a3a3 !important}` (213705–213840) |
| `.CRMContactErrorToggle-wrapper` > `p.CRMContactErrorToggle-message` + `div.CRMContactErrorToggle-seeText[role=button][aria-expanded]` + `div.CRMContactErrorToggle-detail` (421569; reused by dev command 346372) | "View/Hide error details" toggle under failed CRM saves ("Unknown/Unparseable HubSpot|Salesforce contact form error") | wrapper `margin-bottom:8px; color:rgba(0,0,0,.7)` / origin `text-base-default`; seeText `#54acdc` / `var(--origin-color-link-text-primary)`, `margin-bottom:8px; cursor:pointer`; `detail + detail{margin-top:8px}` (212961–213000) |
| `form.CRMFieldSearch` > `label.CRMFieldSearch-input-label` "Add a property/field" + `.CRMFieldSearch-field` > `input#CRMFieldSearchInput.Dialog-input.CRMFieldSearch-input[placeholder="Enter property|field name"][maxLength=5000]` + Tethered `.CRMFieldSearch-results-list` > SimpleBar `.CRMFieldsScrollBar` (content `.CRMFieldsScrollBar-content`) > `.CRMFieldSearch-result-item[.isSelected]` > `span.CRMFieldSearch-result-item-field` (+ `.CRMField-label` "custom") (378200–378260) | field picker inside the per-object settings dialog; `CRMFieldSearch-highlighted` wraps matched substrings | `.Dialog-input{margin-right:24px; width:407px}`; field `display:flex; align-items:baseline; margin-bottom:40px`; results `box-shadow: var(--origin-elevation-base-low)` (legacy `0 2px 12px 0 rgba(0,0,0,.05), 0 2px 4px 0 rgba(0,0,0,.1)`); item `padding:11px 12px 9.5px 17px`, `.isSelected{background:#f2f4fa / var(--origin-color-fill-active-default)}`; highlighted `rgba(0,0,0,.85)`; scrollbar `width:100%`; `.CRMField-label` 10px (175277–175930) |
| `.CRMFieldSettings-fieldSettings` dialog (378339) header "Edit {Object}" > Sortable `.CRMFieldSettings-sortable` > `.Dialog-item.CRMFieldSettings-row.draggable` > `.CRMFieldSettings-row-name` > `.CRMFieldSettings-item-value` + `.CRMFieldSettings-row-actions` > `.CRMFieldSettings-row-action.CRMFieldSettings-dragHandle` ("Reorder field") / `.CRMFieldSettings-item-delete` ("Remove") | per-object field list; drag adds `body.CRMFieldSettings-is-dragging`; `ReorderCRMField` on drop (16 ms defer) | sortable `margin:-10px -32px 6px; max-height:calc(100% - 264px)`; row `display:flex; align-items:start; padding:6px 32px; font-variant-ligatures:none`; `.sortable-ghost{opacity:0}`; `.sortable-fallback` white card `border-radius:4px; box-shadow:1px 1px 4px rgba(0,0,0,.2)` with 3px left bar `#aeb1dd` / `var(--origin-color-border-base-active)`; actions `opacity:0 → 1 on row hover` (hidden while dragging); drag handle `margin-right:16px; top:4px` (legacy `opacity .45 → .65`); delete `opacity .5 → .7`; `.CRMFieldSettings-is-dragging *{cursor:grabbing !important}` (175976–176150) |
| `.CRMSettings` dialog (378460–378580; Salesforce 380838, Pipedrive 382590) > `.CRMSettings-sub-header`, Sortable `.CRMSettings-sortable` > `.CRMSettings-row.CRMSettings-inbox-row.draggable` > `.CRMSettings-description` > `.CRMSettings-row-header` (object name) + `.CRMSettings-row-subheader` > `span.CRMSettings-row-field`… ; `.CRMSettings-row-actions` > `.CRMSettings-row-action.CRMSettings-dragHandle` ("Reorder") / `.CRMSettings-settings` (gear "Settings") + `Checkbox.CRMSettings-checkbox`; `hr.CRMSettings-divider`; sequences row with `.CRMSettings-sequences-signin` and `.CRMSettings-checkbox.CRMSettings-checkbox-sequences` | which CRM objects (and fields) show in the sidebar; drag → `ReorderCRMObject`; body gets `.CRMSettings-is-dragging` | sub-header `padding:24px 0`; sortable `padding:10px; margin:-10px; margin-bottom:6px; max-height:calc(100% - 264px)`; inbox-row `margin:0 -12px; padding:4px 12px; display:flex; align-items:start`; row `padding-bottom:8px; display:flex`; row-field siblings separated by `"·"` (`margin:0 6px`); row-action `color:rgba(0,0,0,.7)` / origin `text-base-default`, `display:inline-block; cursor:pointer`; dragHandle & settings `opacity:0; transition:opacity 150ms ease` → `1` on row hover; checkbox `display:inline-flex; top:1px; margin-left:6px; padding-right:0 !important` (`-sequences{top:6px}`); divider `margin-bottom:19px`; footer links `#54acdc` / `var(--origin-color-link-text-primary)` (176152–176840) |

---

## 4. Behavior & interactions

### 4.1 What opens / changes the ContactPane (`ShowContactAction`, JS 206251)

| Trigger | Where | Notes |
|---|---|---|
| Opening a thread (`ShowThreadAction`) | JS 208332, 208364 | If the right pane has no `contactEmail`/`calendarDate`, shows `metadata.getContactForContactPane(labelId)`; if a specific message is expanded, `getContactFromExpandedMessage(messageId)` (sender if not me, else first recipient that isn't me) |
| Hovering any `ContactName` | JS 209712 | `HoverOverIntent` (7px sensitivity / 100ms) → `ShowContactAction(contact)` unless `disableContactAction` or public account |
| Compose recipient chips: focusing/selecting a chip, backspace-removing one, adding recipients | JS 274193, 274253, 274403 | After backspace shows the previous recipient, or **the user's own contact** (`account.user.cachedContact()`) when none left |
| Compose "From" picker hover/change | JS 238212 | |
| Highlighting a row in a `ContactSelectorList` with `shouldUpdateContactPane` | JS 228290 | |
| Search autocomplete selection of a `contact` item; `me` syntax → own contact; `ask-ai` → clears | JS 359508; `ToggleSearchAction` without `preserveContact` clears (JS 280318) | |
| Message header participant click, @mention hover | JS 316416, 321762, 321876 | |
| Referral/Team actions (`SetReferralActionAction`) re-show current contact | JS 274955 | |
| CRM form close / toast sign-in (`forceRefresh:true`) | JS 420004, 423439, 423746 | |
| `ShowProfileFromUrl(url)` (hovering a non-mailto link with a known profile) | JS 289041 | Sets `contactPane.url`, fetches `GET /~backend/v2/profile?url=` |

**Which participant a thread shows** (`getContactForContactPane`, JS 244976): take messages visible in the current label (all messages if draft); order = unread-or-has-draft messages first, then the rest reversed (newest first); pick the first **sender** that isn't me; else the first recipient that isn't me; else the first sender/recipient.

**Algorithm** (`run`):
1. If no contact/email → `tree.rightPane = {}` (closes pane). Otherwise `tree.rightPane = { contactEmail }` and start profiler `request.contact_pane`.
2. `profile = account.profiles.get(email)` (in-memory, else empty `ProfileModel`) → `_setFromProfile(profile)` immediately (cached render).
3. If `profile.needsRefresh()` (no insights, or `insights.lastUpdatedAt + 60 000 < now`, or no recent threads) or `forceRefresh` → `await profiles.refreshAsync(contact)`; abort if `rightPane.contactEmail` changed meanwhile; `_setFromProfile(fresh)`.
4. If insights contain `externalErrors[domain==="hubspot"]` with reason not in `["rateLimit","upstreamServerError"]` → `hubspotService.showHubspotErrorModal`.
5. Log `_profileInsights` metrics (has_name/avatar/bio/location/twitter/facebook/instagram/angellist/linkedin/github, `is_complete`).

`_setFromProfile` writes `tree.contactPane = { contact, insights, canBeReferred, canBeAddedToTeam, canBeAddedToSalesforce, canBeAddedToHubspot, canJoinTeam, recentThreads, profile }` where:
* `recentThreads = profile.recentThreads().filter(t => t.id !== currentThreadId).slice(0, 4)`
* `canBeReferred = insights.canBeReferred && (no referral action || (action not a sidebar decline && timestamp + 14 days < now))`
* `canBeAddedToTeam = insights.canBeAddedToTeam && settings["billing/canInviteToTeam"] && not declined && domain not popular && not already a team member && same domain as account`
* `canJoinTeam = !insights.canBeAddedToTeam && !canBeAddedToTeam && !bundleCustomer && not declined/joined && domain not popular && same domain as me && some `teamSuggestions` team contains this email`
* `canBeAddedTo{Salesforce,Hubspot} = salesPack && oauth2Providers includes provider && CRM settings have an enabled object with fields && no existing section for provider && contact.isExternal(teamDomains, autoBcc) && not me && no upstreamServerError for provider`

### 4.2 ProfileStore / ProfileModel (JS 268453–268640)

* `ProfileModel { email (lowercased), insights|null, threads[] }`. `threads` capped at **5**, sorted by `date desc`; `addToRecentThreads({id,subject,date})` ignores drafts, updates date if newer, inserts only if <5 or newer than the oldest.
* `refreshAsync(contact)` → `backend.getProfile(email, name)` = `GET /~backend/v2/profile?email={email}[&name={name}]` (endpoint tag `profile.get`); sets `insights.lastUpdatedAt = Date.now()`. 404 with body `{externalErrors:[…]}` → keep old insights, attach `externalErrors`, keep `memberSince`. Offline / request error → keep the cached insights but set `insights.canBeReferred = false` and clear `externalErrors`; the disk write (`putAsync`) is skipped when the fetch 404'd. If no recent threads cached, fetch `gmail.threads.list q="(from:E OR to:E OR cc:E OR bcc:E) AND -in:DRAFT" maxResults=5`, load each thread's metadata and store `forProfileRecentThreads()` = `{ id, subject, date: new Date(sortForSearch()) }`. Microsoft accounts skip recent threads. Persist via `disk.profile.putAsync` → SQLite `profiles`.
* Recent threads are also kept warm as threads sync: `updateInMemoryFromThread` / `updateDiskFromThread` add the thread to every participant's profile.
* `ProfileStore.getName(email)` = `insights.name || ""` — used as the third name fallback (`contact.name || contacts.getName || profiles.getName`).
* `twitterHandle()` = pathname of first `twitter.com` link (legacy; `profiles.twitter` column is never written — see §5).

### 4.3 Header rendering rules

| Element | Rule |
|---|---|
| Name (`_getName`) | `insights.name` → `contact.displayName(user, {format:"fullname-for-all"})` → `account.contacts.getName(email)` → `""`. Click → `ToggleSearchAction({ initialQuery: name, preserveContact:true, autoRun:true })`. Wrapped in `<Wbrise>` for soft breaks. Copy button copies the name. |
| First name (`_getFirstName`) | `Tokenizer.parseFirstName(name, email)` — see §4.11 |
| Email | `_getPrimaryContactEmail()` = team alias resolver `memberEmailFor(email) ?? email`, lower-cased in the compose link. Click → `ComposeAction({to:[{email,name}]})`, **shift-click pops the draft out**; mousedown prevented to avoid text selection. Copy button copies the email and logs `ui.copy_email {source:"contact_pane"}`. Rendering is delegated to `ComposeToLink` (`pI`, JS 209500–209545): `span.ComposeToLink-username{user@}<wbr>{domain}`; `renderEmail()` returns the plain domain when `email.length <= 70 && domain.length < 30`, otherwise the domain is `<Wbrise>`'d. |
| Aliases | `aliasResolver.aliasesFor(email)`: every team alias whose member canonical-equals this email. Shows first **4** as `(alias)`; if more, toggle button "Show more"/"Show less" (`aria-expanded`). Resets to collapsed when the contact email changes. |
| Location | Only if `insights.location`; text is `location.split(",")[0]`, link `https://maps.google.com/maps?q={full location}`. |
| Avatar | `email`, `name`, `memberSince` (shows member badge + tooltip), `crmBadgeType` = provider of the first CRM section, `crmProfileLink` = heading.url of that provider's `objectType==="Contact"` section. |
| URL-only mode | `a.ContactPane-url` with `new URL(url).hostname`; name literal "Contact". |

### 4.4 Action-button priority (exactly one rendered, JS 421192)

```
if _showHubspotSequenceButton()            → "Add to Sequence"
else if canBeAddedToTeam && !bundleRestricted → "Add to Team" + "No thanks"
else if canJoinTeam && !bundleCustomer        → "Join team" / "Joining..." + "No thanks"
else if contact is me                          → "Edit Profile"
else if canBeAddedToHubspot && hubspot.accountID → "Add to HubSpot"
else if canBeAddedToSalesforce                 → "Add to Salesforce"
else if canBeReferred && !bundleCustomer && !signedIntoAnyCRM && !contactHasCRMData → "Refer" + "No thanks"
```
* `_showHubspotSequenceButton` = contact has HubSpot data && no section with `objectType==="Sequence"` && `userSettings.integrations.hubspot.sequences.enabled` && write scope for `Sequence` && `hubspotSequences.results.length` && has email. Click → `ToggleCommandAction(AddHubspotSequence, {email})` (opens command palette flow).
* "Add to Team" → `LaunchAddToTeamModalAction({email})` if admin console enabled else `ShowInviteDialog({email, source:ADD_TO_TEAM})`. Tooltip (on team): "Add {First} to your team." / "Teams on Superhuman Mail move faster and achieve more! ⚡️" / (8px gap) "Your team will be billed for each teammate who joins." Not on team: "Teams who use Superhuman Mail move faster." / "Create your team and add {First} to get started! ⚡️".
* "Join team" → `SetReferralActionAction(email, JOIN_TEAM)` then `backend.joinTeam(email, source)`; online → notification "Join request sent!", offline → queued modifier `TEAM_INVITES` + "Join request will be sent when online!". Button disabled & labelled "Joining..." while pending; errors → `ShowJoinTeamErrorAction`. Tooltip: "Communicate and collaborate more effectively" / "with powerful team features."
* "Refer" → `LaunchReferAction(SIDEBAR, {referContact:{email: profile.email}})`. Tooltip: "Refer {First} to Superhuman Mail and when they join, " / "you'll each get a month free  🎁".
* "No thanks" → `DismissReferralAction(REFER_SIDEBAR_DECLINE | INVITE_SIDEBAR_DECLINE | JOIN_TEAM_DECLINE)`; hides that CTA for this email (14-day window for refer).
* "Edit Profile" → `OpenProfilePageAction({source: CONTACT_PANE})` (opens superhuman.com profile page). The same action is a command (`OPEN_PROFILE_PAGE`, JS 431762): title "Edit Profile", aliases `["Edit Sidebar", "Update Sidebar", "Update Profile", "Edit Contact Pane", "Claim Profile"]`, operativeWord `profile`, defaultScore `.5`, scale `.9`.
* "Add to HubSpot/Salesforce" → logs `ui.{provider}_create_contact_clicked`; offline → `showCRMOfflineModal`; else `ShowCreateCRMContactAction(provider)` (sets `tree.currentCRMCreateContactFormProvider`, RightPane swaps to the CRM create form). Tooltip: "Add {First} as a contact to see related" / " companies and deals! ⚡️" (HubSpot) or " accounts and opportunities! ⚡️" (Salesforce). Requires write scope for `Contact` (HubSpot).
* All CTA tooltips: `HoverTrigger attachment="top middle" targetAttachment="bottom middle" offset="-6 0"`, pinned to window.

### 4.5 Bio, CRM discoverability toast, insight sections

* **Bio** (`ContactBio`): hidden if `!insights.bio`. Collapsed = `truncate([bio], {length:200})`; if truncated, append `span.ContactPane-ellipsis "…"` → click expands (state only, no animation). Text goes through `<Linkify truncateUrls twitterify={bioFrom==="twitter"} angellistify={bioFrom!=="twitter"}>` (links @handles/#hashtags to Twitter when the bio came from Twitter).
* **Toast** (`contact_crm_discoverability_toast`): shown when `features.isSalesPackAvailable()` && not signed into any CRM && contact is external && not me && `userSettings.integrations.crmDiscoverability` has `potentialUserOf[]` or `reauthenticate[]` && `hideToast !== true`. Variant: `reauthenticate[0]==="salesforce"` → `salesforceReauthenticate`; single `potentialUserOf` → that provider; both → `generic`. Close (X "Dismiss") → `settings.set("integrations/crmDiscoverability", {hideToast:true})`. CTA click → `hubspotService/salesforceService.signIn()` then re-run `ShowContactAction(contact, {forceRefresh:true})`.
* **Sections** (`eme`): `_insightSections()` drops sections whose `provider` isn't feature-available (`crm.hubspot`, `crm.salesforce`, `crm.pipedrive`) and, without the `POWERUPS` flag, any heading title matching `/greenhouse|airtable/i`. Section header is a link when `heading.url` (CRM click logs `ui.{provider}_contact_click {object}`). Rows:
  * CRM providers: value = `titleValue || title`; `fieldType==="datetime"` → `"{Mon} {d}, {yyyy} ⸱ {h}:{mm} {TT}"`; Pipedrive `time` → `"{h}:{mm} {TT}"`, `timerange` → `"{h}:{mm} {TT} - {h}:{mm} {TT}"`. Value HTML sanitised via `MailJanitor.sanitizeForPasting({removeStyles, removeFiles})`. Row is editable when the field exists in `{provider}AllFields[objectType]` with `updateable && !calculated` (Salesforce also needs flag `SALESFORCE_EDIT_CONTACT`; HubSpot needs write scope; Pipedrive never). Editable rows are a `HoverTrigger` (`attachment "middle left"`, `targetAttachment "middle right"`, `offset "0 6"`) with tooltip `Hit ⌘ K → Edit to update a field!` ("property" for HubSpot); click (not on an `<a>`) → `ShowEditCRMContactAction({provider, objectType, objectId: metadata.sourceId, fieldName, source: CLICK})` + hint `CRM_CONTACT_EDIT_FIELD/PROPERTY` ("Next time, just hit ⌘ K → Edit to quickly update a field!/property!"). Hover logs `ui.contact_pane_edit_field_hover`.
  * Non-CRM: `title` cleaned with `MailJanitor.clean({linkify:true})` and injected as HTML.
  * Any row with `url` becomes `a.ContactPane-data`; `logo` → leading icon; `timestamp` → relative `DateTime` (visible on hover).
  * `notes[]` → `ContactPaneNote`: collapsed `truncate(text, {whitespace:"preserve", length:140})` + "…" expander.
  * `tags[]` → `#title` (link if `url`).
* **Regional commands** registered while the pane is mounted (GLOBAL region): `Open {Provider} {ObjectType}[: name]` per CRM section with url (`{PROVIDER}_OPEN_{OBJECTTYPE}`; HubSpot follows with `HUBSPOT_ADD_SEQUENCE`), `Edit {ObjectType} ({Provider})` and `Edit {FieldLabel} ({Provider})` per editable field, `Add to HubSpot Sequence: {email}` (score 80 if a draft is focused else 4.45), `Add {email} to Salesforce` / `Add {email} to HubSpot` (score 0). Re-registered on every update; torn down on unmount.
* **Profiler side effects**: on mount logs `ui.show_add_to_team_button | ui.show_refer_button | ui.show_join_team_button`; `ui.{provider}_contact_visible {objects:{Type:count}}`; `log.crm_discoverability_toast_visible`.

### 4.6 Mail (recent threads) & links

* **Mail section** (`eh9`): hidden if no threads. Header "Mail" click → `ToggleSearchAction({initialQuery: email, preserveContact, autoRun})`. Each row: relative date (hover-only) + subject (`"(no subject)"` if empty; with flag `SUPPRESS_EXTERNAL_IN_SUBJECT` the `[EXTERNAL]`-style prefix regex `Ih` is stripped). Click → load metadata then `ShowThreadAction(threadId, {preserveContact:true, hideHint:true})`. Max 4 rows (current thread excluded). Not rendered when the contact is me.
* **Links section** (`_renderLinks`): `insights.links` deep-cloned; if the domain is **not** in the popular-webmail list, append `{ url:"https://{domain}", title: domain, icon: "https://mail.superhuman.com/~backend/v2/profile/icon/homepage.svg" }`. Sort key by icon identity: linkedin 0, wellfound 1, github 2, dribbble 3, behance 4, medium 5, facebook 6, instagram 7, aboutme 9, website 10, mail 11, tel 12, other 13, **twitter 14 (last)**. Keep only links with protocol in `http: https: mailto: superhuman: tel:` and a non-empty title; drop `mailto:{contact email}`. `twitter.com` URLs are rewritten to `https://x.com`. Click logs `ui.contact_pane_powerup_click {link_title, source:"contact_pane"}`. Icon via `Icons.forUrl` (§5.3).

### 4.7 Scrolling, selection, copy

* `.ContactPane-overlay` `onScroll`: toggles `.isScrolled` on the scroll element when `scrollTop > 0` (adds the 1px inset top shadow).
* Elements with `.isSelectable` allow text selection; everything else in the pane is not selectable (inherits app `user-select:none`).
* `CopyButton` → `CopyAction(content, {confirmation: '"{content}" copied to clipboard.'})` → native `copy` event with `text/plain` (CRLF on Windows) + hint tooltip with that confirmation.

### 4.8 Avatar behaviour

1. `getDerivedStateFromProps`: unless `fallback.alwaysRender`, compute `imgSrc = Router.profilePhotoURL(email, name || account.contacts.getName(email))` = `https://mail.superhuman.com/~backend/contact/{encodeURIComponent(email)}/photo` + `?name=` (only if name && name !== email) [+ `fallback=true`] [+ `dark=true`]. If changed → `{ imgLoaded:false, imgSrc }`.
2. A detached `new Image()` loads the URL; `load` → `imgLoaded = true`. **No `error` handler**: on 404 the fallback simply stays visible forever (the photo div has a broken background and is transparent).
3. While `!imgLoaded` (or `alwaysRender`) render fallback: `fallback.initial` → `ProfileIconWithInitial` with `(name ?? email).charAt(0).toUpperCase()` (one letter only); otherwise the grey silhouette `Icons.avatar({isSquare})`.
4. Badge precedence: `crmBadgeType` (provider circle, linkified to `crmProfileLink`) > `memberSince` (Superhuman badge + tooltip `Superhuman Mail member since {Month} {yyyy} 🎉`, `HoverTrigger` top-left/bottom-left offset `-19 9`) > `showStatusBadge` (plain badge). Badge gets `.Avatar-default` until the photo loads.
5. RSVP overlay from `responseStatus`: Accepted/Confirmed → `.Avatar-accepted` check; Tentative → `.Avatar-tentative` "?"; Declined/Canceled → `.Avatar-declined` ×. Origin themes use the 12×12 inline SVGs (`EV/EY/EG`), legacy uses `Icons.DEPRECATED_rsvp*`.
6. Backend photo sources (gravatar / Clearbit / Google profile) are resolved server-side by `/~backend/contact/:email/photo` **(unconfirmed which providers; the client only knows the proxy URL)**. Other callers preload photos with `name=""` and use `onerror` to decide between photo and initial (`loadAvatarBatch`, JS 300270).

**AccountColor.for(key)** (JS 228072): `localStorage["{key}:accountColor"]` if it is one of the 12 names, else `defaultFor(key)` = `EZ[ sum(charCode of each char) % 12 ]` with `EZ = ["thistle","orchid","bubblegum","sea","water","shell","woods","grass","leaf","wine","blush","honey"]`. For contact initials the key is the **display name** (or the first char of the typed email in ContactPicker's raw-email row, or the email in team rows).

### 4.9 ContactName display rules (`Contact.displayName`, JS 129862)

| `format` | Result |
|---|---|
| (default, undefined) | `"Me"` if `user.isMe(contact)`, else first name |
| `"firstname"` | first name (`Tokenizer.parseFirstName(reverseByComma(name||email), email)`) |
| `"lastname"` | remainder after first name, else full |
| `"fullname-for-all"` | full name (or lower-cased email when no name) — used in ContactPane, spam threads, expanded headers |
| `"fullname-excluding-me"` | `"Me"` for me, else full name — used when **Show Sender Full Names** is on |
| `"first-last-initial"` | `"Me"` for me, else `First L` |
| options | `exact` returns raw; `useRawName` uses `rawName`; `shortenEmail` strips `@domain` when there is no name; `handleUnknown` → `"Unknown"` when no email & no name |

`renderDisplayName(expanded, …)`: expanded (message header expanded) → `Name <email>` (email `"Unknown"` when Microsoft and missing); `>60` chars adds the `-long` classes. Collapsed → `displayName` prop (from `contact.renderFullName`) or computed name; for me always the computed value.

`isExternal(teamDomains, autoBccEmails)` → not in team domains and not an auto-BCC address → `.ContactName-external` colouring (only when flag `TEAMS_EXTERNAL_RECIPIENT_BANNER` && `highlightExternalRecipients` && account on a team).

### 4.10 "Show Sender Full Names" setting

| Item | Value |
|---|---|
| Settings key | `showSenderFullNames` (default `false`, JS 259262) |
| Action | `ToggleShowSendersFullNameAction(source)` flips the key; logs `ui.toggle_show_senders_full_name {source, is_shown}` |
| Settings row | `SettingsToggle title="Show Sender Full Names"`; tooltip (right, footerSettings): **"See senders' full names when reading messages."** |
| Command palette | id `TOGGLE_SHOW_SENDERS_FULL_NAME`, title **"Show Sender Full Names"** when off / **"Hide Sender Full Names"** when on, score 0 |
| Effect | `MessageParticipantList` (JS 316313) passes `format = "fullname-excluding-me"` to the sender `ContactName` when on (undefined → first name when off). Spam threads always use `fullname-for-all`. Thread-list participant text is unaffected **(unconfirmed)**. |

### 4.11 Name tokenising (`Tokenizer.parseFirstName(name, email)`, JS 152553)

1. Hard-coded overrides: `"Jon Jon Wesolowski"→"Jon Jon"`, `"Seu Mei Fung"→"Seu Mei"`.
2. If `email` has a role-based username (list of ~300 words like `info`, `support`, `sales`, `hello`, `team`, `jobs`… or regex `^(no[-_]?reply|do[-_]?not[-_]?reply|auto[-_]?(reply|confirm|shipping|email|mated)|expiry[-_]?notice|paper[-_]?free)`) → return the whole name.
3. Strip `Mr|Mrs|Miss|Ms` + `.`/space, leading `to:`; detect titles `Dr|Rev|The Rev|Prof|Capt|Rabbi` + next word.
4. `reverseByComma` ("Last, First" → "First Last").
5. Quoted nickname `"Nick"`/`'Nick'` wins; else the title match; else if the lower-cased tokens include `of|the|&|and|+` return the whole string (company names); else first token split on `[,\s()]`.
6. If the result has fewer than 2 letters (after removing one `.`) return the whole name.

### 4.12 ContactSelectorList / ContactSelectorItem interactions

* Keyboard (`onUp`/`onDown` from parent): wrap-around; `selectHighlighted()` fires `onContactSelected(contact)`. After selection change the `n+1`-th child of `.ContactSelectorScrollBar-content` is `scrollIntoViewIfNeeded(false)`. If `shouldUpdateContactPane`, highlight → `ShowContactAction(contact)`.
* Mouse: `mousedown` selects (prevents default so the input keeps focus); `mouseenter` highlights only if the mouse is actually moving (`viewState.mouseTracker.isMouseMoving`) and `highlightOnMouseMove` is off; with `highlightOnMouseMove`, `mousemove` highlights via a **200 ms leading-edge debounce**.
* `disabledEmailAddresses` → `.ContactSelectorItem-disabled` greyed rows.
* Row text: name falls back to email when empty; `query` is highlighted via `Tokenizer.highlightableParts` (diacritic-insensitive substring; if no match, tries the last whitespace-separated token). Email `"default.snippet.address@superhuman.com"` renders as `"use default"`.
* Debug: `contactScoresVisible` (tree, default false) appends `:{score}` to emails.
* Remove: shown only on the selected row while hovered and when `contact.unstableSource !== "thread"`; tooltip "Remove Suggestion"; `onRemove(contact)` → parent persists `settings.excludedContacts[email]=true` → `contacts.setExcluded(email)` moves the contact from `_orderedContactsTrie` to `_excludedContactsTrie` (never suggested again; still resolvable by exact email).
* Compose/@mention dropdown uses the team alias resolver: shows alias display name and `(member@email)` under the alias.

### 4.13 ContactPicker interactions (JS 328990)

| Key / event | Behaviour |
|---|---|
| typing | `handleInputChange` → async suggestion search (contacts + optional domains); list width = input width |
| `Esc` | clears input if non-empty (stops propagation) |
| `↓` / `↑` | move highlight (when suggestions exist) |
| `Tab` / `Enter` | select highlighted; with no suggestions and a valid raw email (and raw email allowed): `onSelect(Contact.parseContact(text))`, clear; `Space` also commits a raw email |
| `+` button (`aria-label="Add contact"`) | selects highlighted, else adds `{domain}` if domains allowed and valid domain, else parses a valid email |
| focus / blur | toggles `.ContactPicker-focus-bar` |
| empty state | when query non-empty, no suggestions, and an `emptyState` node is supplied |
| domain rows | rendered as `{ name: domain, noAvatar: true }` |
| Auto-Drafts teammate picker | pressing Enter with no suggestions sets `contactPickerError` |

### 4.14 Collaborator row

Click/mousedown toggles sharing unless `notSelectable` (Publisher row or Slack channel). `guest` tag when the collaborator is outside the team; `(Alias name)` label when the email is a team alias; locked rows show padlock and a disabled checked checkbox.

### 4.15 Instant Intro (compose, `RecipientReordererDelegate`, JS 276685–276790)

| Item | Value |
|---|---|
| Shortcut | **`mod+shift+i`** (registered both as a command `INSTANT_INTRO` and a raw shortcut in the compose region) |
| Command | title **"Instant Intro"**, aliases `["To BCC", "Instant Introduction", "Move sender to BCC"]` |
| Settings command | title **"Instant Intro Settings"**, aliases `["Custom Intro", "Intro Settings", "Move sender to BCC"]` → `ShowInstantIntroSettingsModal` |
| Default template (`etU`) | `"Thanks {first_name}! (to BCC)"` |
| Setting key | `customInstantIntro` (default `""` → falls back to `etU`) |

State machine (`cycleForward` + `updateDraftFromCycleState`):
1. Requires a draft with ≥2 recipients (To+CC+BCC). First press snapshots `_startState = {to, cc, bcc}` and sets `_recipientIndex = 0`; each further press increments; when `index >= len(to)+len(cc)` it resets to `null` (original recipients restored) — so pressing cycles through every To then CC recipient and finally back to the start.
2. For index `i < len(to)`: remove `to[i]`, push to BCC; if To becomes empty, promote CC → To (and if that is empty, BCC → To). For `i` in CC range: remove `cc[i-len(to)]`, push to BCC.
3. `_finalize` (retries every 20 ms up to 10× until the editor exists) inserts/updates the intro snippet: if body is empty, prepend `div.Superhuman-Intro-Snippet` = template with `{first_name}` replaced by `<span class='Superhuman-Intro-Name'>` + `<div><br></div>`; the span's text = `movedContact.bestKnownFirstName(account)`. On subsequent cycles the existing snippet's name spans are replaced; on reset (index null) the snippet is removed and remembered (`_lastSnippet`) so it can be re-inserted next cycle.
4. Shows hint `INTRO_TRY_AGAIN`: **"Not quite right? Hit ⌘ shift I again!"**; commits recipients via `commitCycle`; logs `ui.recipients_cycle_bcc {num_contacts}`.
5. Other hints (JS 206492–206497): `INTRO_NEXT_TIME_BCC` "Next time, hit ⌘ shift I to instantly move contacts to BCC!" — fired by `_onRecipientDrop("bcc")` (JS 280833) when the user manually drags/drops a recipient into BCC on a **reply** that has >1 recipients; `INTRO_SINGLE_RECIPIENT` "Next time, hit ⌘ shift I on an intro to instantly start a response." — fired by the thread-pane `_replyAndIntro` handler (JS 326445) when the focused message has <2 recipients (it still starts a Reply-All draft and cycles). The shortcuts-help sheet lists the feature as **"Instant Intro (to BCC)" — `⌘ shift I`** (JS 389454). (`shift+i` in `key_combos.txt` is the thread-list "Important" filter toggle, unrelated.)
6. Thread-pane footer (JS 322075): when the message is the only message in the thread, there is no draft, and `message.isIntro()` → `div.MessageFooterHint`: **"Is this an intro? Hit ⌘ shift I to instantly move {first name} to BCC!"** (logs `ui.instant_intro_hint` once).

Settings dialog (`InstantIntroSettings`, JS 378689): header "Instant Intro"; subheader "Do you get lots of introductions? Use Instant Intro to instantly move senders to BCC!"; `input#CustomInstantIntroInput.Dialog-input[.custom-instant-intro when invalid]` placeholder `Try: Thanks {first_name}! (to BCC)`, `maxLength 5000`, `spellCheck=false`, `data-1p-ignore`; footer "To use Instant Intro, open a message and hit ⌘ shift i." ; buttons `Reset` (tertiary, disabled when value === default) / `Cancel` (secondary) / `Save`. Enter saves, Esc closes. Validation on save: empty → "You can't have an empty Instant Intro. \n \n Please try "Thanks {first_name}! (to BCC)""; missing `{first_name}` → "You must include {first_name} in your Instant Intro. \n \n  For example: “Thanks {first_name}! (to BCC)""; any other `{var}` → "Your Instant Intro can only contain {first_name}. \n \n  For example: “Thanks {first_name}! (to BCC)”" (alert title "Sorry!", OK refocuses input). Reset → confirm "Reset Intro" / "This will reset your Instant Intro to: \n \n "Thanks {first_name}! (to BCC)"" OK/Cancel. Save logs `ui.instant_intro_updated`.

### 4.16 Contact scoring (`ContactScores`, JS 129978–130130; identical copy in background & sqlite workers)

```
score_data = { score, numSent, oldestMostRecentlySentIndex, mostRecentlySentIndex, mostRecentlySent[10],
               numReceived, oldestMostRecentlyReceivedIndex, mostRecentlyReceivedIndex, mostRecentlyReceived[10] }
```
* For every message synced, each email address on it gets `addMessagePerEmailAddress(score_data, {timestamp, isSent})`: a 10-slot ring of the most recent timestamps per direction (replace the oldest when full), plus a running count.
* `scorePerTimestamp(t, newest)`: `0` if none; `1` if `t===newest`; else by age relative to the newest timestamp in the ring, using the time constants of module 73247 (JS 127437–127440: `MAX`=`36e5` 1 h, `CZt`=`864e5` 1 day, `_y8`=`6048e5` 7 days, `y7h`=`2592e6` 30 days): `100` if within **4 h**, `80` ≤1 day, `60` ≤3 days, `40` ≤7 days, `20` ≤30 days, `10` ≤90 days, else `1`.
* `calculateScoreForType(data, sent)`: `count * (Σ scorePerTimestamp over the 10 slots) / min(count,10)`, multiplied by a recency curve `max(((newest − 2010-01-01)^3 / (2028-01-01 − 2010-01-01)^3), 1e-6)`, clamped to `2^32` and normalised to `[0,1]`; **sent gets +1** when > 0 (sent mail always outranks received-only).
* `score = sentScore + receivedScore` (range ≈ 0–3; `getScoreRange() === 3`). Suggestion tries index contacts by `score`.
* `likely_non_person` is set to `1` when the address appears in the message's `json.mailingListEmails` (list-unsubscribe/list-id addresses). `last_interaction_at` = max timestamp in either ring; `daysSinceLastInteraction` used in analytics.
* Consumers: referral/team suggestions SQL (`HAVING MAX(likely_non_person) != 1 …`, ordered by `top_score DESC, is_same_domain DESC, in_directory DESC, recency_tier DESC, ms_relevance DESC, email ASC`, excluding `excludedContacts` and role-based usernames); reply-all candidate filter drops `likelyNonPerson`, role-based and no-reply addresses (JS 280709); draft metrics count `likely_non_person_count`.
* Contact source rank (background.js 67430): `thread|container` 1 < `other|ms-users` 2 < `directory|ms-people` 3 < `personal|ms-contact-folder` 4; a higher-rank record's name wins when merging. Sources come from Google People API `people/me/connections` (personal), `otherContacts` (other), `people:listDirectoryPeople` (directory), Microsoft Graph `/me/people`, `/me/contacts/delta`, plus message headers (thread).

---

## 5. Data & API touched

### 5.1 Local SQLite (sqlite_worker.js 39772 + migrations 39787, 39926, 39932)

```sql
CREATE TABLE contacts (id TEXT NOT NULL, name TEXT, json TEXT, email TEXT NOT NULL, score REAL, score_data TEXT,
                       likely_non_person BOOL DEFAULT 0, UNIQUE(id, email));
ALTER TABLE contacts ADD COLUMN source text;            -- 'personal'|'other'|'directory'|'thread'|'container'|'ms-people'|'ms-users'|'ms-contact-folder'
ALTER TABLE contacts ADD COLUMN ms_relevance REAL;
ALTER TABLE contacts ADD COLUMN last_interaction_at INTEGER;
CREATE INDEX … ON contacts(score);
-- upsert: INSERT OR REPLACE INTO contacts (id,name,email,json,score,score_data,ms_relevance,likely_non_person,source,last_interaction_at)
--   (missing fields are preserved with sub-selects "(SELECT col FROM contacts WHERE id=? AND email=?)")

CREATE TABLE profiles (email TEXT PRIMARY KEY NOT NULL, insights TEXT, threads TEXT, twitter TEXT);
-- written as INSERT OR REPLACE INTO profiles (email, insights, threads); `twitter` column is legacy/unused
```
`contacts.json` holds provider extras (e.g. `mailingListEmails`, Google resource names). Contact model fields: `id, email, name, rawName, raw, json, renderFullName, score, score_data, likelyNonPerson`.

### 5.2 HTTP

| Call | Used by | Notes |
|---|---|---|
| `GET https://mail.superhuman.com/~backend/v2/profile?email={e}[&name={n}]` | `ProfileStore.refreshAsync` | endpoint tag `profile.get`; 404 body may carry `{externalErrors:[{domain,reason}]}` |
| `GET /~backend/v2/profile?url={url}` | `ShowProfileFromUrl` | profile for a hovered link; response `links` may contain a `mailto:` used to derive the email |
| `GET https://mail.superhuman.com/~backend/contact/{email}/photo[?name=][&fallback=true][&dark=true]` | `Avatar` | photo proxy (gravatar/Clearbit/Google resolution server-side, **unconfirmed**) |
| `https://mail.superhuman.com/~backend/v2/profile/icon/{name}.svg` and `…/superhuman/{name}.png` | link/section icons | recognised names: `linkedin facebook instagram wellfound github homepage twitter x dribbble medium aboutme behance angellist mail tel salesforce hubspot pipedrive`; anything else is loaded through `mediaProxyEncode(url)` as `.ContactPane-icon-remote` |
| Gmail `threads.list q="(from:E OR to:E OR cc:E OR bcc:E) AND -in:DRAFT" maxResults=5` | recent threads | not for Microsoft |
| Google People `people/me/connections`, `otherContacts`, `people:listDirectoryPeople` (`pageSize=500`, `personFields/readMask=emailAddresses,names,metadata`, sync tokens); Microsoft Graph `/v1.0/me/people`, `/me/contacts/delta`, `/me/contactFolders/{id}/contacts/delta` | contacts sync (background) | |
| `/~backend/v3/crm/hubspot/contact`, `/~backend/v3/crm/hubspot/company/search`, `/~backend/v3/crm/hubspot/deal/search`, `/~backend/v3/crm/hubspot/automation/sequences`, `/~backend/v3/crm/hubspot/automation/sequences.enroll`, `/~backend/v3/crm.fields/hubspot`, `/~backend/v3/crm.fields/pipedrive`, `/~backend/v3/salesforce.createContact`, `/~backend/v3/salesforce.fields`, `/~backend/v3/salesforce.suggestions`, `/~backend/v3/salesforce.updateProfile`, `/~backend/v3/salesforce.dereferences` | CRM forms / Add-to-CRM / sequences | out of scope beyond the pane buttons |
| `backend.joinTeam(email, source, stripeCustomerId)` | "Join team" | queued offline as `TEAM_INVITES` modifier |

### 5.3 `insights` object (from `/~backend/v2/profile`) — fields actually read

```ts
interface Insights {
  email?: string; name?: string; avatar?: string; bio?: string; bioFrom?: "twitter"|string;
  location?: string;                 // "City, Region, Country" — pane shows split(",")[0]
  memberSince?: string|"";          // ISO date → avatar badge + tooltip
  canBeReferred?: boolean; canBeAddedToTeam?: boolean;
  links?: { url: string; title: string; icon?: string; logo?: string; iconUrl?: string }[];
  sections?: {
    provider?: "salesforce"|"hubspot"|"pipedrive"|string;
    heading: { title: string; url?: string; logo?: string; icon?: string; raw?: { objectType?: string; name?: string } };
    data?: { title: string; titleName?: string; titleValue?: string; url?: string; logo?: string; timestamp?: string|number;
             raw?: { fieldName?: string; fieldType?: "datetime"|"time"|"timerange"|string; fieldValue?: unknown } }[];
    notes?: { text: string }[];
    tags?: { title: string; url?: string }[];
    metadata?: { sourceId?: string };
  }[];
  externalErrors?: { domain: string; reason: "rateLimit"|"upstreamServerError"|string }[];
  lastUpdatedAt: number;             // set client-side
}
```
Job title / company are **not** top-level fields; they arrive as rows inside `sections` (e.g. a LinkedIn/Clearbit-style section) — **(unconfirmed exact section titles)**.

### 5.4 View-state tree & settings keys

| Path | Meaning |
|---|---|
| `rightPane.contactEmail` | which email the pane shows (presence toggles the pane) |
| `contactPane.{contact, url, insights, canBeReferred, canBeAddedToTeam, canBeAddedToSalesforce, canBeAddedToHubspot, canJoinTeam, recentThreads, profile}` | pane data |
| `currentCRMCreateContactFormProvider`, `currentCRMEditContactFormProvider`, `editCRMContactFocusedField` | CRM form layering |
| `userSettings.showSenderFullNames` | §4.10 |
| `userSettings.customInstantIntro` | §4.15 |
| `userSettings.integrations.crmDiscoverability = { hideToast?, potentialUserOf?: string[], reauthenticate?: string[] }` | toast |
| `userSettings.integrations.hubspot.{accountID, scopes[], sequences.enabled}`, `userSettings.oauth2Providers[]`, `userSettings.salesforceFields`, `hubspotAllFields`, `salesforceAllFields`, `pipedriveAllFields`, `hubspotSequences.results[]` | CRM gating |
| `settings.excludedContacts {email: true}` | removed suggestions |
| `settings.referralActions` (via `getReferralAction(email)` → `{action, timestamp}`) | refer/invite/join declines |
| `settings["billing/canInviteToTeam"]`, `["billing/isOnTeam"]`, `teamStatus.isCurrentAccountOnTeam`, `teamSuggestions`, `teamMemberByAlias` | team CTAs & aliases |
| `contactScoresVisible` | debug |

### 5.5 Analytics events (profiler.measure) emitted by this subsystem
`request.contact_pane`, `ui.copy_email {source}`, `ui.compose_to_email {source}`, `ui.contact_pane_powerup_click`, `ui.contact_pane_edit_field_hover`, `ui.{provider}_contact_click`, `ui.{provider}_contact_visible`, `ui.{provider}_contact_pane_edit_field_click`, `ui.{provider}_create_contact_clicked`, `ui.show_refer_button`, `ui.show_add_to_team_button`, `ui.show_join_team_button`, `ui.join_team_button_clicked`, `ui.crm_discoverability_toast_sign_in_clicked`, `ui.crm_discoverability_toast_dismissed`, `log.crm_discoverability_toast_visible`, `ui.recipients_cycle_bcc`, `ui.instant_intro_hint`, `ui.instant_intro_updated`, `ui.toggle_show_senders_full_name`, `ui.comment_mention_suggestion_show`.

---

## 6. Strings (exact UI copy)

| Context | String |
|---|---|
| Pane name placeholder (URL mode) | `Contact` |
| Mail section header | `Mail` |
| Empty subject | `(no subject)` |
| Aliases toggle | `Show more` / `Show less`; `aria-label="Aliases"` |
| Copy confirmation | `"{content}" copied to clipboard.` ; icon label `Copy` |
| Buttons | `Refer`, `No thanks`, `Add to Team`, `Join team`, `Joining...`, `Edit Profile`, `Add to HubSpot`, `Add to Salesforce`, `Add to Sequence` |
| Refer tooltip | `Refer {First} to Superhuman Mail and when they join, ` / `you'll each get a month free  🎁` |
| Add-to-team tooltip (on team) | `Add {First} to your team.` / `Teams on Superhuman Mail move faster and achieve more! ⚡️` / `Your team will be billed for each teammate who joins.` |
| Add-to-team tooltip (no team) | `Teams who use Superhuman Mail move faster.` / `Create your team and add {First} to get started! ⚡️` |
| Join-team tooltip | `Communicate and collaborate more effectively` / `with powerful team features.` |
| Join notifications | `Join request sent!` / `Join request will be sent when online!` |
| Add-to-CRM tooltip | `Add {First} as a contact to see related` + ` companies and deals! ⚡️` (HubSpot) / ` accounts and opportunities! ⚡️` (Salesforce) |
| CRM edit tooltip | `Hit ⌘ K → Edit to update a field!` / `…a property!` |
| CRM edit hints | `Next time, just hit ⌘ K → Edit to quickly update a field!` / `…property!` ; `Edit field` (icon label) |
| CRM toast | title `Connect Your CRM` / `Salesforce Update`; copy `See and update your CRM right from Superhuman.  Reduce context switching, save time, and drive more revenue.` / `You were signed out of Salesforce.`; CTAs `Sign in to Salesforce`, `Sign in to HubSpot`, `HubSpot`, `Salesforce`, `Sign in again`; close label `Dismiss` |
| Commands | `Open {Provider} {ObjectType}[: {name}]`, `Edit {ObjectType} ({Provider})`, `Edit {Field} ({Provider})`, `Add to HubSpot Sequence: {email}`, `Add {email} to Salesforce` / `Add to Salesforce`, `Add {email} to HubSpot` / `Add to HubSpot` |
| Avatar badge tooltip | `Superhuman Mail member since {Month} {yyyy} 🎉` |
| ContactName | `Unknown`, `Me`, ` <{email}>`, `Bcc: `, separators `, ` and ` & ` |
| Selector | `Remove Suggestion`, `"use default"`, `all internal recipients`, `all external recipients`, `all @{domain}`, `({alias})` |
| ContactPicker | placeholder `Enter name, email, or domain`; `Add contact` (aria); `Can't find your teammate?` / `Add them to your contacts` / `and try again.` |
| Collaborator | `guest`, `Publisher`, `Locked`, `Alias of {name}` |
| Instant Intro | command `Instant Intro`; aliases `To BCC`, `Instant Introduction`, `Move sender to BCC`; settings `Instant Intro Settings`, `Custom Intro`, `Intro Settings`; default `Thanks {first_name}! (to BCC)`; dialog copy in §4.15; hints `Not quite right? Hit ⌘ shift I again!`, `Next time, hit ⌘ shift I to instantly move contacts to BCC!`, `Next time, hit ⌘ shift I on an intro to instantly start a response.`; footer `Is this an intro? Hit ⌘ shift I to instantly move {first} to BCC!` |
| Sender names setting | `Show Sender Full Names` / `Hide Sender Full Names`; tooltip `See senders' full names when reading messages.` |
| Edit Profile command aliases | `Edit Sidebar`, `Update Sidebar`, `Update Profile`, `Edit Contact Pane`, `Claim Profile` |
| Shortcuts help | `Instant Intro (to BCC)` — `⌘ shift I` |
| CRM form (brief) | `Associate contact with`, `Discard this contact?`, `Please add an email for your contact.`, `Please add a name for your contact.`, `Please choose an account for your contact.`, `This opportunity is closed.`, `Saving`, `Add a property` / `Add a field`, `Enter property name` / `Enter field name`, `custom`, `Reorder field`, `Reorder`, `Settings`, `Remove`, `Add or remove {properties|fields} from the {Object} section.`, `Edit {Object}`, `Add a contact to a sequence in the HubSpot sidebar, faster than before.`, `Sign in again` + ` to add a contact to a HubSpot sequence right from Superhuman.`, `You don't have permission to use sequences. Please contact your HubSpot admin.`, `Selecting a sequence will immediately add the contact`, `Unknown|Unparseable HubSpot|Salesforce contact form error`, `View error details` / `Hide error details` |
| Misc | `Searching contacts` (Ask-AI tool status label, JS 307156), `Select a contact` (Out-of-office reply-to `DropdownSelector` placeholder, JS 373218), `People in my contacts`, `Only send replies to people in my contacts`, `Addresses and contacts`; Auto-Bcc dialog subheader `Do you use a CRM like HubSpot or Salesforce? Automatically Bcc your sent messages.` (JS 371173) |

---

## 7. Implementation notes for the Ultrahuman clone

1. **State**: model `rightPane.contactEmail` + `contactPane` exactly as above; the pane is purely derived from `contactPane` and user settings. Render twice (cached → refreshed) like `ShowContactAction`; cancel if the email changed mid-flight. Refresh threshold 60 s.
2. **Layout**: the name header lives outside the scroll container; the body scrolls inside a SimpleBar-equivalent with `2rem` side padding and the `.isScrolled` inset shadow. Right pane width = `clamp(260px, 423px, 24.47vw + 33*(1440px - 100vw)/480)`.
3. **Typography**: everything is 12px/16px except name (16/24), buttons (14), CRM field labels (10/12, weight 600), alias detail (11). Use `SuperMailSans` with `Superhuman Adelle` fallback; apply the `+1px @1dppx` bump globally via a helper mixin.
4. **Hover-reveal pattern**: copy icons and timestamps are `opacity:0`/`display:none` until the parent `.ContactPane-name/-header/-section` or `.ContactPane-data` is hovered; copy icons have an invisible 22px disc that fades in on their own hover. Reproduce with CSS only.
5. **Avatar**: implement as `<Avatar>` with a detached `Image()` preload and a never-failing fallback (no error path). Fallback initial = single uppercase char from name-or-email; background = `ACCOUNT_COLORS[hash(name) % 12]` with the per-key `localStorage` override hook. Expose `small`, `isSquare`, `isComment`, `memberSince`, `crmBadgeType`, `responseStatus`. Keep the SVG-with-`fill="red"`/`"blue"` attribute-selector theming trick or replace with CSS vars — the clone's token spec should supply `--origin-color-icon-base-subdued`, `--origin-color-icon-social-default/-hover`, `--origin-color-background-brand-default`, etc.
6. **Photo backend**: the clone needs its own `/contact/:email/photo` resolver. Suggested order **(unconfirmed vs. Superhuman)**: Google People `photos[]` for synced contacts → Gravatar (`md5(lower(email))`, `d=404`) → Clearbit logo for the domain → 404 (client keeps initial). Cache aggressively; honour `?name=` only for the initial-fallback renderer if you implement `fallback=true`.
7. **Profiles**: without Superhuman's backend, build `insights` locally: name/avatar from People API, `links` from signature parsing or Clearbit Enrichment **(unconfirmed)**, `memberSince` omitted, CRM sections omitted unless you integrate HubSpot/Salesforce. Keep the `sections` shape so the pane renderer is unchanged.
8. **Recent threads**: run the Gmail `threads.list` query on first open, then maintain the 5-cap ring from the sync pipeline (`updateInMemoryFromThread`). Exclude the currently open thread and show 4.
9. **ContactName**: one component with `format`, `expanded`, `isExternal`, `tooltipDetail`, `disableTooltips`, `showHover`. Hover-intent (7px/100ms) → open pane; tooltip after 200 ms with compose-link + copy. Keep the 60-char `-long` wrapping switch.
10. **Autocomplete rows**: table-row layout with fixed 28px line-height (36px rows in ContactPicker); highlight matched substrings; 200 ms leading debounce on mouse-move highlighting; "Remove Suggestion" writes `excludedContacts`.
11. **Scoring**: port `ContactScores` verbatim (ring buffers of 10, the time-bucket weights, the cubic recency curve, +1 for sent). Store `score`, `score_data` JSON, `likely_non_person`, `source`, `last_interaction_at`. Index `score`. Rank suggestions by score then source rank.
12. **Instant Intro**: implement `RecipientReordererDelegate` as a small FSM keyed on `_recipientIndex` + `_startState`; the body snippet is a contenteditable block `div.Superhuman-Intro-Snippet > span.Superhuman-Intro-Name`. Shortcut `mod+shift+i` only inside the compose region. Validate the custom template exactly as §4.15.
13. **Sender full names**: single boolean; the only consumer is the message header sender format. Add it to Settings and the command palette with the two titles.
14. **Team/Refer/CRM CTAs**: for a personal clone, keep the slot but gate everything behind feature flags defaulting to off; the renderer should still honour the priority order so later additions slot in.
15. **Accessibility**: keep `aria-label="Aliases"`, `aria-expanded/aria-controls` on the alias toggle, `aria-label="Add contact"` on the picker button, `aria-label="Alias of …"` on collaborator alias, icon `accessibilityLabel`s ("Copy", "Edit field", "Locked", "Dismiss").

---

## 8. Open questions

1. ~~`.RightPane-crm-toast.salesforce::before` / `.generic::before` gradients were not captured.~~ **Resolved (review):** Salesforce/SalesforceReauthenticate = `#5cc3fa → #9e6ee5` (carbon `#53afe1 → #8e63ce`), generic = flat `#aeb1dd` (carbon `#a0a4d9`) — see §3.8. The earlier `#0789CE → #C6EBFF` guess was wrong.
2. ~~`ACCOUNT_COLORS_ORIGIN` for `blush` and `honey` not captured.~~ **Resolved (review):** `blush: #D95972`, `honey: #DB8000` (JS 61321–61322). The origin palette's consumer (account favicons via `faviconForAccountColor`, JS 228060) is outside this spec.
3. Exact server behaviour of `/~backend/contact/:email/photo` (provider order, `fallback=true` / `dark=true` semantics — probably renders an initial-avatar PNG server-side) is unknown.
4. Which insight section titles carry job title / company / Twitter bio (the pane is generic over `sections`); the public product shows "LinkedIn", "Twitter", company website and recent news-style rows **(unconfirmed)**.
5. `profiles.twitter` column exists in the schema but nothing writes it in this build — legacy.
6. `ContactPane-superhumanBioUpgrade` has CSS but no JS — legacy. **Confirmed (review):** 0 occurrences of the class in page.js.
7. Whether "Show Sender Full Names" also affects the thread-list participants column — only the message header usage was found.
8. `Icons.avatar` silhouette: the origin-theme `color-mix(var(--origin-color-icon-base-subdued), #fff 50%)` lacks a colour-space keyword in the shipped CSS (likely a build artefact); use `color-mix(in srgb, …)` in the clone.
9. `ThreadSharingTooltip-collaborator*` uses the same Avatar but is not specced here. `AvatarStack*` is now covered in §2.7/§3.14 (it is the shared-thread collaborator stack and team-preview member stack, not a calendar component in this build).

---

## Review log

Reviewer pass against build `38dcdc18d91b0a52a609` (CSS `pretty/web_style.page.css`, JS `pretty/web_38dcdc18d91b0a52a609.page.js`).

### Claims checked (55)
CSS: `.layout-RightPane` flex clamp / min / max / `.hasForm` border; `.ContactPane-overlay` flex 2 + 2rem padding + `.isScrolled` shadow; `.ContactPane-name` padding `32px 2rem 24px 2rem`, 16/24px; `.ContactPane-header` gap 13px, image 56px + 4px; `.ContactPane-email` 12px bold 16px top 2px; alias colours + toggle `#54acdc`; `.ContactPane-url` 8px/top 5px; `.ContactPane-location` 20px line-height, top 4px, padding-top 4px; copy-icon `::before` 22px/11px radius/offsets/shadows; `.ContactPane-button-container` margin; button padding `13px 8px 10px 8px` + `line-height:4px`; button `:active` ghost-fill token; carbon-only button shadows `.2`/`.7`; decline-button margins; CRM toast margin/padding + HubSpot gradient; `.Avatar` 56px max; status badge 21px/-1px; small badge `scale(.75) -6px -8px`; RSVP 12px top 9 left 12; accepted `#6ac074`; declined `#fa7a7a`; `.ContactName-external` colours; `.ContactName-tooltip-detail`; `.ContactName-copyIcon-clickable` padding/margin/opacity; `.ContactSelectorItem` colours + `.isSelected`; `.ContactSelectorItem-name` 13/28px, `4px 16px 0`, 165/450px; `.ContactSelectorItem-alias` 11px; `.ContactSelectorItem-remove` 42px gradient + 32px button; `.ContactSelectorList` z-index 2000, padding 11px 0, border/margin; all ContactPicker rows; `.Collaborator-guest-tag` + `.Collaborator-tooltip`; `.ContactPane-data-title-name` 10/600/12/6px; `-value` colours; `.ContactPane-data-timestamp`; `.ContactPane-note`.
JS: `ACCOUNT_COLORS` (12 values); `AccountColor.for/defaultFor`; `ProfileIconWithInitial` + 20/12/.355em preset + radius 4/2; `HoverOverIntent` defaults 7/100/0; Instant Intro template, shortcut, aliases, ≥2-recipient guard, 20 ms × 10 retry, hint strings; `showSenderFullNames` default/format/action/command/tooltip; `ContactScores` ring-of-10, weights, cubic recency, +1 sent, range 3; `ProfileModel` cap 5, 60 s refresh, 14-day referral window, Gmail query; bio truncate 200, note 140, alias cap 4 + aria; link sort key; `getContactForContactPane`; `ShowContactAction.run`; `Avatar.getDerivedStateFromProps` + `profilePhotoURL`; badge precedence + `-19 9` offset; `Tokenizer.parseFirstName`; `Contact.displayName` formats; `Icons.isSuperhumanIcon` URL pattern; `ContactPane-superhumanBioUpgrade` has no JS.

### Corrections made (6)
1. §3.7 legacy button font-size: the spec said `14px (15px)`; the final legacy rule (CSS 212180–212200) forces `12px` (origin keeps 14px). Added the missed `margin-top:4px; top:1px/2px` final rule.
2. §3.7 `.ContactPane-hubspot-sequence-button`: "no origin hover rules captured" was wrong — origin hover/active/focus-visible/disabled rules and a legacy `.5` box-shadow exist (CSS 211780–211950); rows added.
3. §3.8 / §8.1: Salesforce toast gradient guess `#0789CE → #C6EBFF` was wrong; actual `#5cc3fa → #9e6ee5` (carbon `#53afe1 → #8e63ce`), generic flat `#aeb1dd`/`#a0a4d9`.
4. §3.9 `.Avatar-default-image-body` origin fill targets the `[fill]` child, not the group.
5. §4.3 the 70/30 e-mail wrapping rule lives in `ComposeToLink.renderEmail` (shared component), not in ContactPane.
6. §4.2 "Offline → keep cached" was incomplete: cached insights are kept but `canBeReferred` is forced false and `externalErrors` cleared; disk write skipped on 404.

### Gaps filled
* §2.7 + §3.14 `AvatarStack*` (6 classes): DOM, props, all styles.
* §2.8 + §3.15 `RightPane-nudge`, `RightPane-nudge-container`: DOM, variants, styles, animations.
* §3.16 CRM class inventory (61 classes: `CRMCreateContact*`, `CRMCreateInput*`, `CRMContactForm*`, `CRMContactFormMultiSelect*`, `CRMContactErrorToggle*`, `CRMField-label`, `CRMFieldSearch*`, `CRMFieldSettings*`, `CRMFieldsScrollBar*`, `CRMFormSection`, `CRMFormFieldSearch-highlighted`, `CRMSettings*`) with roles and key styles.
* §3.10 `.ComposeToLink` / `.ComposeToLink-username` styles; `.ContactName-copyIcon` origin hover recolour; carbon+marketing `.ContactName-external` colour.
* §3.11 `.ContactSelectorList-tall` rules (previously DOM-only) and sensitivity-shield row tweaks.
* §3.9 `.Avatar-tentative` (`#ffd84f` / `--origin-color-actions-star`) and `.Avatar-declined rect` (`--origin-color-actions-reject`); `ACCOUNT_COLORS_ORIGIN` blush/honey.
* §3.8 toast close-icon colours, generic title-icon colour.
* §4.4 "Edit Profile" command aliases (incl. "Edit Contact Pane", "Claim Profile").
* §4.15 hint triggers for `INTRO_NEXT_TIME_BCC` / `INTRO_SINGLE_RECIPIENT`; shortcuts-help entry "Instant Intro (to BCC)"; note that `shift+i` is unrelated.
* §4.16 exact time constants (1 h / 1 d / 7 d / 30 d) replacing "4×MAX (sub-day constant)".
* §6 CRM-form strings, Edit-Profile aliases, provenance for `Searching contacts` / `Select a contact`, Auto-Bcc "Do you use a CRM like…" copy.

### Remaining open questions
* §8.3 server behaviour of `/~backend/contact/:email/photo` (provider order; `fallback=true` / `dark=true`).
* §8.4 which insight section titles carry job title / company / Twitter bio.
* §8.5 `profiles.twitter` column still unused (unchanged).
* §8.7 whether "Show Sender Full Names" affects the thread-list participants column (only the message-header consumer was found; not re-investigated).
* §8.8 `color-mix()` without colour-space keyword (unchanged).
* `ContactName` tooltip `HoverTrigger interval=200` was not re-verified in this pass.
* `.Collaborator-guest-tag.Theme-dark` is a same-element selector (CSS 180703) and can never match a `.Theme-dark` ancestor — probably a build quirk; dark-mode guest tag therefore uses `--origin-purple-60/-0`.
